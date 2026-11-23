use axum::{
    body::Body,
    extract::{Multipart, Path, State},
    http::{header, StatusCode},
    response::Response,
    Json,
};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    models::DocumentAttachment,
    services::files,
    state::AppState,
};

const ATT_COLS: &str = "id, document_id, name, mime, file_path, created_at";

async fn ensure_document(
    state: &AppState,
    project_id: Uuid,
    doc_id: Uuid,
) -> AppResult<()> {
    let found: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM documents WHERE id = $1 AND project_id = $2")
            .bind(doc_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if found.is_none() {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn list_attachments(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Vec<DocumentAttachment>>> {
    require_member(&state, project_id, user.id).await?;
    ensure_document(&state, project_id, doc_id).await?;
    let items = sqlx::query_as::<_, DocumentAttachment>(&format!(
        "SELECT {ATT_COLS} FROM document_attachments
         WHERE document_id = $1 ORDER BY created_at"
    ))
    .bind(doc_id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(items))
}

pub async fn upload_attachment(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
    mut multipart: Multipart,
) -> AppResult<Json<DocumentAttachment>> {
    require_member(&state, project_id, user.id).await?;
    ensure_document(&state, project_id, doc_id).await?;

    let mut name = String::new();
    let mut filename = String::new();
    let mut data = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(e.to_string()))?
    {
        let field_name = field.name().unwrap_or("").to_string();
        if field_name == "name" {
            name = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
        } else if field_name == "file" {
            filename = field.file_name().unwrap_or("upload.bin").to_string();
            data = Some(
                field
                    .bytes()
                    .await
                    .map_err(|e| AppError::BadRequest(e.to_string()))?,
            );
        }
    }

    let data = data.ok_or(AppError::BadRequest("file required".into()))?;
    if name.trim().is_empty() {
        name = filename.clone();
    }
    let mime = mime_guess::from_path(&filename)
        .first_or_octet_stream()
        .essence_str()
        .to_string();
    let key = files::save_upload(&state.store, project_id, &filename, &data, &mime).await?;

    let item = sqlx::query_as::<_, DocumentAttachment>(&format!(
        "INSERT INTO document_attachments (document_id, name, mime, file_path)
         VALUES ($1, $2, $3, $4)
         RETURNING {ATT_COLS}"
    ))
    .bind(doc_id)
    .bind(name.trim())
    .bind(&mime)
    .bind(&key)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({
            "type": "document.attachment.created",
            "document_id": doc_id,
            "attachment": item
        }),
    );
    Ok(Json(item))
}

pub async fn delete_attachment(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id, attachment_id)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<Json<serde_json::Value>> {
    require_member(&state, project_id, user.id).await?;
    ensure_document(&state, project_id, doc_id).await?;

    let row: Option<(String,)> = sqlx::query_as(
        "SELECT file_path FROM document_attachments
         WHERE id = $1 AND document_id = $2",
    )
    .bind(attachment_id)
    .bind(doc_id)
    .fetch_optional(&state.db)
    .await?;
    let Some((path,)) = row else {
        return Err(AppError::NotFound);
    };

    sqlx::query("DELETE FROM document_attachments WHERE id = $1")
        .bind(attachment_id)
        .execute(&state.db)
        .await?;
    let _ = state.store.delete(&path).await;

    state.broadcast(
        project_id,
        serde_json::json!({
            "type": "document.attachment.deleted",
            "document_id": doc_id,
            "attachment_id": attachment_id
        }),
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}

pub async fn raw_attachment(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id, attachment_id)): Path<(Uuid, Uuid, Uuid)>,
) -> Result<Response, AppError> {
    require_member(&state, project_id, user.id).await?;
    let row: Option<(String, String, String)> = sqlx::query_as(
        "SELECT a.file_path, a.mime, a.name
         FROM document_attachments a
         JOIN documents d ON d.id = a.document_id
         WHERE a.id = $1 AND a.document_id = $2 AND d.project_id = $3",
    )
    .bind(attachment_id)
    .bind(doc_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?;
    let Some((path, mime, name)) = row else {
        return Err(AppError::NotFound);
    };
    let (bytes, stored_mime) = state.store.get(&path).await?;
    let content_type = stored_mime.unwrap_or(mime);
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, content_type)
        .header(
            header::CONTENT_DISPOSITION,
            format!("inline; filename=\"{name}\""),
        )
        .body(Body::from(bytes))
        .map_err(|e| AppError::Internal(e.to_string()))
}
