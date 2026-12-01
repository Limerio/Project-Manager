use axum::extract::{Path, State};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    http::Json,
    models::StalledTaskAlerts,
    state::AppState,
    vocabulary::MemberRole,
};

#[utoipa::path(
    get,
    path = "/api/projects/{project_id}/stalled-task-alerts",
    tag = "notifications"
)]
pub async fn get_stalled_task_alerts(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<StalledTaskAlerts>> {
    require_member(&state, project_id, user.id).await?;
    let days_in_column = sqlx::query_scalar("SELECT stalled_task_days FROM projects WHERE id = $1")
        .bind(project_id)
        .fetch_one(&state.db)
        .await?;
    Ok(Json(StalledTaskAlerts { days_in_column }))
}

#[utoipa::path(
    put,
    path = "/api/projects/{project_id}/stalled-task-alerts",
    tag = "notifications"
)]
pub async fn save_stalled_task_alerts(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(settings): Json<StalledTaskAlerts>,
) -> AppResult<Json<StalledTaskAlerts>> {
    if require_member(&state, project_id, user.id).await? != MemberRole::Owner {
        return Err(AppError::Forbidden);
    }
    if !(0..=30).contains(&settings.days_in_column) {
        return Err(AppError::BadRequest(
            "Stalled task threshold must be between 0 and 30 days".into(),
        ));
    }

    sqlx::query("UPDATE projects SET stalled_task_days = $2 WHERE id = $1")
        .bind(project_id)
        .bind(settings.days_in_column)
        .execute(&state.db)
        .await?;
    Ok(Json(settings))
}
