use axum::extract::{Path, State};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    http::Json,
    models::{ProjectIntegrations, UpdateProjectIntegrations},
    services::secret_box::SecretBox,
    state::AppState,
    vocabulary::MemberRole,
};

const DISCORD_WEBHOOK_PREFIXES: &[&str] = &[
    "https://discord.com/api/webhooks/",
    "https://discordapp.com/api/webhooks/",
];

#[derive(Debug, sqlx::FromRow)]
struct IntegrationRow {
    email_enabled: bool,
    discord_enabled: bool,
    discord_webhook_url: Option<String>,
    stalled_task_days: i32,
}

fn to_response(row: IntegrationRow) -> ProjectIntegrations {
    ProjectIntegrations {
        email_enabled: row.email_enabled,
        discord_enabled: row.discord_enabled,
        discord_webhook_configured: row
            .discord_webhook_url
            .as_ref()
            .is_some_and(|url| !url.is_empty()),
        days_in_column: row.stalled_task_days,
    }
}

fn validate_webhook(url: &str) -> AppResult<()> {
    if url.is_empty() {
        return Ok(());
    }
    if DISCORD_WEBHOOK_PREFIXES
        .iter()
        .any(|prefix| url.starts_with(prefix))
    {
        return Ok(());
    }
    Err(AppError::BadRequest(
        "discord webhook must start with https://discord.com/api/webhooks/ or https://discordapp.com/api/webhooks/"
            .into(),
    ))
}

fn encrypt_webhook(secrets: &SecretBox, plaintext: &str) -> AppResult<String> {
    secrets.encrypt(plaintext)
}

async fn ensure_integrations(state: &AppState, project_id: Uuid) -> AppResult<IntegrationRow> {
    sqlx::query(
        "INSERT INTO project_integrations (project_id) VALUES ($1)
         ON CONFLICT (project_id) DO NOTHING",
    )
    .bind(project_id)
    .execute(&state.db)
    .await?;

    sqlx::query_as::<_, IntegrationRow>(
        "SELECT i.email_enabled, i.discord_enabled, i.discord_webhook_url, p.stalled_task_days
         FROM projects p
         JOIN project_integrations i ON i.project_id = p.id
         WHERE p.id = $1",
    )
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)
}

#[utoipa::path(
    get,
    path = "/api/projects/{project_id}/integrations",
    tag = "notifications"
)]
pub async fn get_integrations(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<ProjectIntegrations>> {
    require_member(&state, project_id, user.id).await?;
    Ok(Json(to_response(
        ensure_integrations(&state, project_id).await?,
    )))
}

#[utoipa::path(
    put,
    path = "/api/projects/{project_id}/integrations",
    tag = "notifications"
)]
pub async fn save_integrations(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<UpdateProjectIntegrations>,
) -> AppResult<Json<ProjectIntegrations>> {
    if require_member(&state, project_id, user.id).await? != MemberRole::Owner {
        return Err(AppError::Forbidden);
    }
    if !(0..=30).contains(&body.days_in_column) {
        return Err(AppError::BadRequest(
            "days_in_column must be between 0 and 30".into(),
        ));
    }

    let webhook_update = match body.discord_webhook_url.as_deref() {
        None => None,
        Some(url) => {
            let trimmed = url.trim();
            validate_webhook(trimmed)?;
            if trimmed.is_empty() {
                Some(None)
            } else {
                let secrets = state.integrations_secrets.as_ref().ok_or_else(|| {
                    AppError::BadRequest(
                        "INTEGRATIONS_ENCRYPTION_KEY is not configured; cannot store Discord webhooks"
                            .into(),
                    )
                })?;
                Some(Some(encrypt_webhook(secrets, trimmed)?))
            }
        }
    };

    ensure_integrations(&state, project_id).await?;

    match webhook_update {
        None => {
            sqlx::query(
                "UPDATE project_integrations
                 SET email_enabled = $2, discord_enabled = $3
                 WHERE project_id = $1",
            )
            .bind(project_id)
            .bind(body.email_enabled)
            .bind(body.discord_enabled)
            .execute(&state.db)
            .await?;
        }
        Some(webhook) => {
            sqlx::query(
                "UPDATE project_integrations
                 SET email_enabled = $2, discord_enabled = $3, discord_webhook_url = $4
                 WHERE project_id = $1",
            )
            .bind(project_id)
            .bind(body.email_enabled)
            .bind(body.discord_enabled)
            .bind(webhook)
            .execute(&state.db)
            .await?;
        }
    }

    sqlx::query("UPDATE projects SET stalled_task_days = $2 WHERE id = $1")
        .bind(project_id)
        .bind(body.days_in_column)
        .execute(&state.db)
        .await?;

    Ok(Json(to_response(
        ensure_integrations(&state, project_id).await?,
    )))
}
