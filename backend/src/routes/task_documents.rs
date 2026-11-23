use axum::{
    extract::{Path, State},
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    models::Document,
    state::AppState,
};

const DOC_COLS: &str =
    "d.id, d.project_id, d.folder_id, d.name, d.mime, d.file_path, d.kind, d.pinned, d.created_at";

async fn ensure_task(state: &AppState, project_id: Uuid, task_id: Uuid) -> AppResult<()> {
    let found: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM tasks WHERE id = $1 AND project_id = $2")
            .bind(task_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if found.is_none() {
        return Err(AppError::NotFound);
    }
    Ok(())
}

async fn ensure_document(state: &AppState, project_id: Uuid, document_id: Uuid) -> AppResult<()> {
    let found: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM documents WHERE id = $1 AND project_id = $2")
            .bind(document_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if found.is_none() {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn list_task_documents(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Vec<Document>>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;
    let docs = sqlx::query_as::<_, Document>(&format!(
        "SELECT {DOC_COLS}
         FROM documents d
         JOIN task_documents td ON td.document_id = d.id
         WHERE td.task_id = $1 AND d.project_id = $2
         ORDER BY d.pinned DESC, d.name"
    ))
    .bind(task_id)
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(docs))
}

#[derive(Debug, Deserialize)]
pub struct LinkDocumentRequest {
    pub document_id: Uuid,
}

pub async fn link_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<LinkDocumentRequest>,
) -> AppResult<Json<Document>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;
    ensure_document(&state, project_id, body.document_id).await?;

    sqlx::query(
        "INSERT INTO task_documents (task_id, document_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING",
    )
    .bind(task_id)
    .bind(body.document_id)
    .execute(&state.db)
    .await?;

    let doc = sqlx::query_as::<_, Document>(&format!(
        "SELECT {DOC_COLS} FROM documents d WHERE d.id = $1"
    ))
    .bind(body.document_id)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({
            "type": "task.document.linked",
            "task_id": task_id,
            "document": doc
        }),
    );
    Ok(Json(doc))
}

pub async fn unlink_document(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id, document_id)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<Json<serde_json::Value>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;

    let res = sqlx::query(
        "DELETE FROM task_documents WHERE task_id = $1 AND document_id = $2",
    )
    .bind(task_id)
    .bind(document_id)
    .execute(&state.db)
    .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }

    state.broadcast(
        project_id,
        serde_json::json!({
            "type": "task.document.unlinked",
            "task_id": task_id,
            "document_id": document_id
        }),
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}
