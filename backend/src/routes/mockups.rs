use axum::{
    extract::{Multipart, Path, State},
    Json,
};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    models::{CreateIframeMockupRequest, TaskMockup},
    services::files,
    state::AppState,
};

async fn ensure_task(
    state: &AppState,
    project_id: Uuid,
    task_id: Uuid,
) -> AppResult<()> {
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

pub async fn list_mockups(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Vec<TaskMockup>>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;
    let items = sqlx::query_as::<_, TaskMockup>(
        "SELECT id, task_id, kind, title, url, file_path, mime, created_at
         FROM task_mockups WHERE task_id = $1 ORDER BY created_at",
    )
    .bind(task_id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(items))
}

pub async fn create_iframe_mockup(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<CreateIframeMockupRequest>,
) -> AppResult<Json<TaskMockup>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;
    if body.url.trim().is_empty() {
        return Err(AppError::BadRequest("url required".into()));
    }
    let title = body
        .title
        .unwrap_or_else(|| "Embed".into())
        .trim()
        .to_string();
    let item = sqlx::query_as::<_, TaskMockup>(
        "INSERT INTO task_mockups (task_id, kind, title, url) VALUES ($1, 'iframe', $2, $3)
         RETURNING id, task_id, kind, title, url, file_path, mime, created_at",
    )
    .bind(task_id)
    .bind(title)
    .bind(body.url.trim())
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "mockup.created", "task_id": task_id, "mockup": item }),
    );
    Ok(Json(item))
}

pub async fn upload_mockup(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
    mut multipart: Multipart,
) -> AppResult<Json<TaskMockup>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;

    let mut title = String::from("Mockup");
    let mut kind = String::from("file");
    let mut filename = String::new();
    let mut data = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(e.to_string()))?
    {
        let name = field.name().unwrap_or("").to_string();
        if name == "title" {
            title = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
        } else if name == "kind" {
            kind = field
                .text()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
        } else if name == "file" {
            filename = field
                .file_name()
                .unwrap_or("upload.bin")
                .to_string();
            data = Some(
                field
                    .bytes()
                    .await
                    .map_err(|e| AppError::BadRequest(e.to_string()))?,
            );
        }
    }

    let data = data.ok_or(AppError::BadRequest("file required".into()))?;
    if kind != "html" && kind != "file" {
        kind = if filename.to_lowercase().ends_with(".html")
            || filename.to_lowercase().ends_with(".htm")
        {
            "html".into()
        } else {
            "file".into()
        };
    }
    let mime = mime_guess::from_path(&filename)
        .first_or_octet_stream()
        .essence_str()
        .to_string();
    let key = files::save_upload(&state.store, project_id, &filename, &data, &mime).await?;

    let item = sqlx::query_as::<_, TaskMockup>(
        "INSERT INTO task_mockups (task_id, kind, title, file_path, mime)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, task_id, kind, title, url, file_path, mime, created_at",
    )
    .bind(task_id)
    .bind(&kind)
    .bind(title.trim())
    .bind(&key)
    .bind(&mime)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "mockup.created", "task_id": task_id, "mockup": item }),
    );
    Ok(Json(item))
}

pub async fn delete_mockup(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id, mockup_id)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<Json<serde_json::Value>> {
    require_member(&state, project_id, user.id).await?;
    ensure_task(&state, project_id, task_id).await?;
    let res = sqlx::query("DELETE FROM task_mockups WHERE id = $1 AND task_id = $2")
        .bind(mockup_id)
        .bind(task_id)
        .execute(&state.db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    state.broadcast(
        project_id,
        serde_json::json!({
            "type": "mockup.deleted",
            "task_id": task_id,
            "mockup_id": mockup_id
        }),
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}
