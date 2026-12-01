use axum::extract::{Path, State};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    events::ProjectEvent,
    http::Json,
    models::{CreateTaskRequest, MoveTaskRequest, OkResponse, Task, UpdateTaskRequest},
    state::AppState,
    vocabulary::TaskPriority,
};

const TASK_COLS: &str = "id, project_id, column_id, assignee_id, sprint_id, title, description, spec, position, priority,
                task_number, created_at, updated_at";

async fn ensure_assignee(
    state: &AppState,
    project_id: Uuid,
    assignee_id: Option<Uuid>,
) -> AppResult<()> {
    let Some(uid) = assignee_id else {
        return Ok(());
    };
    let ok: Option<(Uuid,)> = sqlx::query_as(
        "SELECT user_id FROM project_members WHERE project_id = $1 AND user_id = $2",
    )
    .bind(project_id)
    .bind(uid)
    .fetch_optional(&state.db)
    .await?;
    if ok.is_none() {
        return Err(AppError::BadRequest(
            "assignee must be a project member".into(),
        ));
    }
    Ok(())
}

async fn ensure_features(
    state: &AppState,
    project_id: Uuid,
    feature_ids: &[Uuid],
) -> AppResult<()> {
    if feature_ids.is_empty() {
        return Ok(());
    }
    let count: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM features WHERE project_id = $1 AND id = ANY($2)")
            .bind(project_id)
            .bind(feature_ids)
            .fetch_one(&state.db)
            .await?;
    if count.0 as usize != feature_ids.len() {
        return Err(AppError::BadRequest("invalid feature".into()));
    }
    Ok(())
}

async fn ensure_sprint(
    state: &AppState,
    project_id: Uuid,
    sprint_id: Option<Uuid>,
) -> AppResult<()> {
    let Some(sid) = sprint_id else {
        return Ok(());
    };
    let ok: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM sprints WHERE id = $1 AND project_id = $2")
            .bind(sid)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if ok.is_none() {
        return Err(AppError::BadRequest("invalid sprint".into()));
    }
    Ok(())
}

pub async fn attach_feature_ids(state: &AppState, tasks: &mut [Task]) -> AppResult<()> {
    if tasks.is_empty() {
        return Ok(());
    }
    let ids: Vec<Uuid> = tasks.iter().map(|t| t.id).collect();
    let rows: Vec<(Uuid, Uuid)> = sqlx::query_as(
        "SELECT tf.task_id, tf.feature_id
         FROM task_features tf
         JOIN features f ON f.id = tf.feature_id
         WHERE tf.task_id = ANY($1)
         ORDER BY f.created_at",
    )
    .bind(&ids)
    .fetch_all(&state.db)
    .await?;

    let mut map: std::collections::HashMap<Uuid, Vec<Uuid>> = std::collections::HashMap::new();
    for (task_id, feature_id) in rows {
        map.entry(task_id).or_default().push(feature_id);
    }
    for task in tasks.iter_mut() {
        task.feature_ids = map.remove(&task.id).unwrap_or_default();
    }
    Ok(())
}

async fn fetch_task(state: &AppState, project_id: Uuid, task_id: Uuid) -> AppResult<Task> {
    let mut task = sqlx::query_as::<_, Task>(&format!(
        "SELECT {TASK_COLS} FROM tasks WHERE id = $1 AND project_id = $2"
    ))
    .bind(task_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;
    attach_feature_ids(state, std::slice::from_mut(&mut task)).await?;
    Ok(task)
}

async fn replace_task_features(
    state: &AppState,
    task_id: Uuid,
    feature_ids: &[Uuid],
) -> AppResult<()> {
    sqlx::query("DELETE FROM task_features WHERE task_id = $1")
        .bind(task_id)
        .execute(&state.db)
        .await?;
    for fid in feature_ids {
        sqlx::query(
            "INSERT INTO task_features (task_id, feature_id) VALUES ($1, $2)
             ON CONFLICT DO NOTHING",
        )
        .bind(task_id)
        .bind(fid)
        .execute(&state.db)
        .await?;
    }
    Ok(())
}

#[utoipa::path(post, path = "/api/projects/{project_id}/tasks", tag = "tasks")]
pub async fn create_task(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateTaskRequest>,
) -> AppResult<Json<Task>> {
    require_member(&state, project_id, user.id).await?;
    let title = body.title.trim();
    if title.is_empty() {
        return Err(AppError::BadRequest("title required".into()));
    }
    let col: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM board_columns WHERE id = $1 AND project_id = $2")
            .bind(body.column_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if col.is_none() {
        return Err(AppError::BadRequest("invalid column".into()));
    }
    let feature_ids = body.feature_ids.unwrap_or_default();
    ensure_features(&state, project_id, &feature_ids).await?;
    ensure_assignee(&state, project_id, body.assignee_id).await?;
    ensure_sprint(&state, project_id, body.sprint_id).await?;
    let max: (Option<f64>,) =
        sqlx::query_as("SELECT MAX(position) FROM tasks WHERE column_id = $1")
            .bind(body.column_id)
            .fetch_one(&state.db)
            .await?;
    let position = max.0.unwrap_or(-1.0) + 1.0;
    let priority = body.priority.unwrap_or(TaskPriority::Medium);
    let inserted = sqlx::query_as::<_, Task>(&format!(
        "INSERT INTO tasks (project_id, column_id, assignee_id, sprint_id, title, description, position, priority)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING {TASK_COLS}"
    ))
    .bind(project_id)
    .bind(body.column_id)
    .bind(body.assignee_id)
    .bind(body.sprint_id)
    .bind(title)
    .bind(body.description.unwrap_or_default())
    .bind(position)
    .bind(priority)
    .fetch_one(&state.db)
    .await?;

    replace_task_features(&state, inserted.id, &feature_ids).await?;
    let task = fetch_task(&state, project_id, inserted.id).await?;

    state.broadcast(project_id, ProjectEvent::TaskCreated { task: task.clone() });
    Ok(Json(task))
}

#[utoipa::path(
    get,
    path = "/api/projects/{project_id}/tasks/{task_id}",
    tag = "tasks"
)]
pub async fn get_task(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Task>> {
    require_member(&state, project_id, user.id).await?;
    Ok(Json(fetch_task(&state, project_id, task_id).await?))
}

#[utoipa::path(
    patch,
    path = "/api/projects/{project_id}/tasks/{task_id}",
    tag = "tasks"
)]
pub async fn update_task(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateTaskRequest>,
) -> AppResult<Json<Task>> {
    require_member(&state, project_id, user.id).await?;
    let mut existing = fetch_task(&state, project_id, task_id).await?;

    let title = body.title.unwrap_or(existing.title.clone());
    let description = body.description.unwrap_or(existing.description.clone());
    let priority = body.priority.unwrap_or(existing.priority);
    let column_id = body.column_id.unwrap_or(existing.column_id);
    let spec = body.spec.unwrap_or_else(|| existing.spec.clone());
    let assignee_id = match body.assignee_id {
        Some(v) => v,
        None => existing.assignee_id,
    };
    let sprint_id = match body.sprint_id {
        Some(v) => v,
        None => existing.sprint_id,
    };
    ensure_assignee(&state, project_id, assignee_id).await?;
    ensure_sprint(&state, project_id, sprint_id).await?;

    let column_changed = column_id != existing.column_id;
    sqlx::query(
        "UPDATE tasks SET title = $3, description = $4, priority = $5, column_id = $6,
            spec = $7, assignee_id = $8, sprint_id = $9, updated_at = NOW(),
            column_entered_at = CASE WHEN $10 THEN NOW() ELSE column_entered_at END
         WHERE id = $1 AND project_id = $2",
    )
    .bind(task_id)
    .bind(project_id)
    .bind(title)
    .bind(description)
    .bind(priority)
    .bind(column_id)
    .bind(sqlx::types::Json(spec))
    .bind(assignee_id)
    .bind(sprint_id)
    .bind(column_changed)
    .execute(&state.db)
    .await?;

    if let Some(feature_ids) = body.feature_ids {
        ensure_features(&state, project_id, &feature_ids).await?;
        replace_task_features(&state, task_id, &feature_ids).await?;
        existing.feature_ids = feature_ids;
    }

    let task = fetch_task(&state, project_id, task_id).await?;
    state.broadcast(project_id, ProjectEvent::TaskUpdated { task: task.clone() });
    Ok(Json(task))
}

#[utoipa::path(
    patch,
    path = "/api/projects/{project_id}/tasks/{task_id}/move",
    tag = "tasks"
)]
pub async fn move_task(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<MoveTaskRequest>,
) -> AppResult<Json<Task>> {
    require_member(&state, project_id, user.id).await?;
    let col: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM board_columns WHERE id = $1 AND project_id = $2")
            .bind(body.column_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if col.is_none() {
        return Err(AppError::BadRequest("invalid column".into()));
    }
    sqlx::query(
        "UPDATE tasks SET column_id = $3, position = $4, updated_at = NOW(),
            column_entered_at = CASE WHEN column_id IS DISTINCT FROM $3 THEN NOW() ELSE column_entered_at END
         WHERE id = $1 AND project_id = $2",
    )
    .bind(task_id)
    .bind(project_id)
    .bind(body.column_id)
    .bind(body.position)
    .execute(&state.db)
    .await?;

    let task = fetch_task(&state, project_id, task_id).await?;
    state.broadcast(project_id, ProjectEvent::TaskMoved { task: task.clone() });
    Ok(Json(task))
}

#[utoipa::path(
    delete,
    path = "/api/projects/{project_id}/tasks/{task_id}",
    tag = "tasks"
)]
pub async fn delete_task(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, task_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<OkResponse>> {
    require_member(&state, project_id, user.id).await?;
    let res = sqlx::query("DELETE FROM tasks WHERE id = $1 AND project_id = $2")
        .bind(task_id)
        .bind(project_id)
        .execute(&state.db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    state.broadcast(project_id, ProjectEvent::TaskDeleted { task_id });
    Ok(Json(OkResponse { ok: true }))
}
