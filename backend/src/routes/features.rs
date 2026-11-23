use axum::{
    extract::{Path, State},
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    models::Feature,
    state::AppState,
};

#[derive(Debug, Deserialize)]
pub struct CreateFeatureRequest {
    pub name: String,
    pub description: Option<String>,
    pub color: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateFeatureRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub color: Option<String>,
}

pub async fn list_features(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<Feature>>> {
    require_member(&state, project_id, user.id).await?;
    let items = sqlx::query_as::<_, Feature>(
        "SELECT id, project_id, name, description, color, created_at
         FROM features WHERE project_id = $1 ORDER BY created_at",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(items))
}

pub async fn create_feature(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateFeatureRequest>,
) -> AppResult<Json<Feature>> {
    require_member(&state, project_id, user.id).await?;
    let name = body.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("name required".into()));
    }
    let color = body.color.unwrap_or_else(|| "#0D9488".into());
    let item = sqlx::query_as::<_, Feature>(
        "INSERT INTO features (project_id, name, description, color)
         VALUES ($1, $2, $3, $4)
         RETURNING id, project_id, name, description, color, created_at",
    )
    .bind(project_id)
    .bind(name)
    .bind(body.description.unwrap_or_default())
    .bind(color)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "feature.created", "feature": item }),
    );
    Ok(Json(item))
}

pub async fn update_feature(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, feature_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateFeatureRequest>,
) -> AppResult<Json<Feature>> {
    require_member(&state, project_id, user.id).await?;
    let item = sqlx::query_as::<_, Feature>(
        "UPDATE features SET
            name = COALESCE($3, name),
            description = COALESCE($4, description),
            color = COALESCE($5, color)
         WHERE id = $1 AND project_id = $2
         RETURNING id, project_id, name, description, color, created_at",
    )
    .bind(feature_id)
    .bind(project_id)
    .bind(body.name)
    .bind(body.description)
    .bind(body.color)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    state.broadcast(
        project_id,
        serde_json::json!({ "type": "feature.updated", "feature": item }),
    );
    Ok(Json(item))
}

pub async fn delete_feature(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, feature_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<serde_json::Value>> {
    require_member(&state, project_id, user.id).await?;
    let res = sqlx::query("DELETE FROM features WHERE id = $1 AND project_id = $2")
        .bind(feature_id)
        .bind(project_id)
        .execute(&state.db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    state.broadcast(
        project_id,
        serde_json::json!({ "type": "feature.deleted", "feature_id": feature_id }),
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}
