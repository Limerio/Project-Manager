use axum::{
    body::{Body, Bytes},
    extract::{Multipart, Path, Query, State},
    http::{header, StatusCode},
    response::Response,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    models::{CreateTextDocumentRequest, Document, UpdateDocumentRequest},
    services::files,
    state::AppState,
};

const DOC_COLS: &str =
    "id, project_id, folder_id, name, mime, file_path, kind, pinned, created_at";

#[derive(Debug, Deserialize)]
pub struct ListDocsQuery {
    pub folder_id: Option<Uuid>,
    /// When true, return all docs regardless of folder.
    pub all: Option<bool>,
}

async fn ensure_folder(
    state: &AppState,
    project_id: Uuid,
    folder_id: Option<Uuid>,
) -> AppResult<()> {
    let Some(fid) = folder_id else {
        return Ok(());
    };
    let ok: Option<(Uuid,)> = sqlx::query_as(
        "SELECT id FROM document_folders WHERE id = $1 AND project_id = $2",
    )
    .bind(fid)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?;
    if ok.is_none() {
        return Err(AppError::BadRequest("invalid folder".into()));
    }
    Ok(())
}

pub async fn list_documents(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Query(q): Query<ListDocsQuery>,
) -> AppResult<Json<Vec<Document>>> {
    require_member(&state, project_id, user.id).await?;
    let docs = if q.all.unwrap_or(false) {
        sqlx::query_as::<_, Document>(&format!(
            "SELECT {DOC_COLS} FROM documents WHERE project_id = $1
             ORDER BY pinned DESC, name"
        ))
        .bind(project_id)
        .fetch_all(&state.db)
        .await?
    } else if let Some(folder_id) = q.folder_id {
        sqlx::query_as::<_, Document>(&format!(
            "SELECT {DOC_COLS} FROM documents
             WHERE project_id = $1 AND folder_id = $2
             ORDER BY pinned DESC, name"
        ))
        .bind(project_id)
        .bind(folder_id)
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query_as::<_, Document>(&format!(
            "SELECT {DOC_COLS} FROM documents
             WHERE project_id = $1 AND folder_id IS NULL
             ORDER BY pinned DESC, name"
        ))
        .bind(project_id)
        .fetch_all(&state.db)
        .await?
    };
    Ok(Json(docs))
}

pub async fn upload_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    mut multipart: Multipart,
) -> AppResult<Json<Document>> {
    require_member(&state, project_id, user.id).await?;
    let mut name = String::new();
    let mut filename = String::new();
    let mut data = None;
    let mut pinned = false;
    let mut folder_id: Option<Uuid> = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(e.to_string()))?
    {
        let fname = field.name().unwrap_or("").to_string();
        if fname == "name" {
            name = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
        } else if fname == "pinned" {
            let v = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
            pinned = v == "true" || v == "1";
        } else if fname == "folder_id" {
            let v = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
            if !v.trim().is_empty() {
                folder_id = Some(
                    Uuid::parse_str(v.trim())
                        .map_err(|_| AppError::BadRequest("invalid folder_id".into()))?,
                );
            }
        } else if fname == "file" {
            filename = field.file_name().unwrap_or("document").to_string();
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
    ensure_folder(&state, project_id, folder_id).await?;
    let mime = mime_guess::from_path(&filename)
        .first_or_octet_stream()
        .essence_str()
        .to_string();
    let kind = files::detect_doc_kind(&name, &mime);
    if kind == "readme" {
        pinned = true;
    }
    let key = files::save_upload(&state.store, project_id, &filename, &data, &mime).await?;

    let doc = sqlx::query_as::<_, Document>(&format!(
        "INSERT INTO documents (project_id, folder_id, name, mime, file_path, kind, pinned)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING {DOC_COLS}"
    ))
    .bind(project_id)
    .bind(folder_id)
    .bind(name.trim())
    .bind(&mime)
    .bind(&key)
    .bind(&kind)
    .bind(pinned)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "document.created", "document": doc }),
    );
    Ok(Json(doc))
}

pub async fn create_text_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateTextDocumentRequest>,
) -> AppResult<Json<Document>> {
    require_member(&state, project_id, user.id).await?;
    let name = body.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("name required".into()));
    }
    ensure_folder(&state, project_id, body.folder_id).await?;
    let content = body.content.unwrap_or_default();
    let mime = "text/markdown".to_string();
    let kind = files::detect_doc_kind(name, &mime);
    let pinned = body.pinned.unwrap_or(kind == "readme");
    let filename = if name.to_lowercase().ends_with(".md") {
        name.to_string()
    } else {
        format!("{name}.md")
    };
    let data = Bytes::from(content.into_bytes());
    let key = files::save_upload(&state.store, project_id, &filename, &data, &mime).await?;

    let doc = sqlx::query_as::<_, Document>(&format!(
        "INSERT INTO documents (project_id, folder_id, name, mime, file_path, kind, pinned)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING {DOC_COLS}"
    ))
    .bind(project_id)
    .bind(body.folder_id)
    .bind(name)
    .bind(&mime)
    .bind(&key)
    .bind(&kind)
    .bind(pinned)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "document.created", "document": doc }),
    );
    Ok(Json(doc))
}

pub async fn update_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateDocumentRequest>,
) -> AppResult<Json<Document>> {
    require_member(&state, project_id, user.id).await?;
    let existing = sqlx::query_as::<_, Document>(&format!(
        "SELECT {DOC_COLS} FROM documents WHERE id = $1 AND project_id = $2"
    ))
    .bind(doc_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    if let Some(content) = body.content {
        let data = Bytes::from(content.into_bytes());
        state
            .store
            .put(&existing.file_path, data, &existing.mime)
            .await?;
    }

    let name = body
        .name
        .map(|n| n.trim().to_string())
        .filter(|n| !n.is_empty())
        .unwrap_or(existing.name);
    let kind = files::detect_doc_kind(&name, &existing.mime);
    let pinned = body.pinned.unwrap_or(existing.pinned);
    let folder_id = match body.folder_id {
        Some(v) => v,
        None => existing.folder_id,
    };
    ensure_folder(&state, project_id, folder_id).await?;

    let doc = sqlx::query_as::<_, Document>(&format!(
        "UPDATE documents SET name = $3, kind = $4, pinned = $5, folder_id = $6
         WHERE id = $1 AND project_id = $2
         RETURNING {DOC_COLS}"
    ))
    .bind(doc_id)
    .bind(project_id)
    .bind(name)
    .bind(kind)
    .bind(pinned)
    .bind(folder_id)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "document.updated", "document": doc }),
    );
    Ok(Json(doc))
}

pub async fn toggle_pin(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Document>> {
    require_member(&state, project_id, user.id).await?;
    let doc = sqlx::query_as::<_, Document>(&format!(
        "UPDATE documents SET pinned = NOT pinned
         WHERE id = $1 AND project_id = $2
         RETURNING {DOC_COLS}"
    ))
    .bind(doc_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "document.updated", "document": doc }),
    );
    Ok(Json(doc))
}

pub async fn delete_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<serde_json::Value>> {
    require_member(&state, project_id, user.id).await?;
    let doc: Option<(String,)> =
        sqlx::query_as("SELECT file_path FROM documents WHERE id = $1 AND project_id = $2")
            .bind(doc_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    let Some((path,)) = doc else {
        return Err(AppError::NotFound);
    };
    sqlx::query("DELETE FROM documents WHERE id = $1")
        .bind(doc_id)
        .execute(&state.db)
        .await?;
    let _ = state.store.delete(&path).await;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "document.deleted", "document_id": doc_id }),
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}

pub async fn raw_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, doc_id)): Path<(Uuid, Uuid)>,
) -> Result<Response, AppError> {
    require_member(&state, project_id, user.id).await?;
    let doc: Option<(String, String, String)> = sqlx::query_as(
        "SELECT file_path, mime, name FROM documents WHERE id = $1 AND project_id = $2",
    )
    .bind(doc_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?;
    let Some((path, mime, name)) = doc else {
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

pub async fn raw_mockup(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, mockup_id)): Path<(Uuid, Uuid)>,
) -> Result<Response, AppError> {
    require_member(&state, project_id, user.id).await?;
    let row: Option<(String, Option<String>)> = sqlx::query_as(
        "SELECT m.file_path, m.mime FROM task_mockups m
         JOIN tasks t ON t.id = m.task_id
         WHERE m.id = $1 AND t.project_id = $2 AND m.file_path IS NOT NULL",
    )
    .bind(mockup_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?;
    let Some((path, mime)) = row else {
        return Err(AppError::NotFound);
    };
    let (bytes, stored_mime) = state.store.get(&path).await?;
    let content_type = stored_mime
        .or(mime)
        .unwrap_or_else(|| "application/octet-stream".into());
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, content_type)
        .body(Body::from(bytes))
        .map_err(|e| AppError::Internal(e.to_string()))
}
