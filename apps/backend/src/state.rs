use std::sync::Arc;

use chrono::{DateTime, Utc};
use dashmap::DashMap;
use sqlx::PgPool;
use tokio::sync::broadcast;
use uuid::Uuid;

use crate::{
    error::AppError,
    events::ProjectEvent,
    services::{email::EmailClient, files::ObjectStore, secret_box::SecretBox},
};

#[derive(Clone)]
pub struct OAuthPending {
    pub user_id: Uuid,
    pub return_to: String,
    pub expires_at: DateTime<Utc>,
}

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub jwt_secret: String,
    pub frontend_origin: String,
    pub github_client_id: Option<String>,
    pub github_client_secret: Option<String>,
    pub github_callback_url: String,
    /// Optional bot/PAT fallback when the user has not connected GitHub OAuth.
    pub github_token: Option<String>,
    pub email: Option<EmailClient>,
    pub integrations_secrets: Option<SecretBox>,
    pub oauth_states: Arc<DashMap<String, OAuthPending>>,
    pub store: ObjectStore,
    pub hubs: Arc<DashMap<Uuid, broadcast::Sender<String>>>,
}

impl AppState {
    pub fn project_sender(&self, project_id: Uuid) -> broadcast::Sender<String> {
        self.hubs
            .entry(project_id)
            .or_insert_with(|| {
                let (tx, _) = broadcast::channel(256);
                tx
            })
            .clone()
    }

    pub fn broadcast(&self, project_id: Uuid, event: ProjectEvent) {
        let tx = self.project_sender(project_id);
        match serde_json::to_string(&event) {
            Ok(payload) => {
                let _ = tx.send(payload);
            }
            Err(error) => tracing::error!("event serialization failed: {error}"),
        }
    }

    pub fn github_oauth_configured(&self) -> bool {
        self.github_client_id
            .as_ref()
            .is_some_and(|s| !s.is_empty())
            && self
                .github_client_secret
                .as_ref()
                .is_some_and(|s| !s.is_empty())
    }

    pub fn github_oauth_creds(&self) -> Result<(String, String), AppError> {
        let id = self
            .github_client_id
            .as_ref()
            .filter(|s| !s.is_empty())
            .cloned()
            .ok_or_else(|| {
                AppError::BadRequest(
                    "GitHub OAuth is not configured (set GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET)"
                        .into(),
                )
            })?;
        let secret = self
            .github_client_secret
            .as_ref()
            .filter(|s| !s.is_empty())
            .cloned()
            .ok_or_else(|| {
                AppError::BadRequest(
                    "GitHub OAuth is not configured (set GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET)"
                        .into(),
                )
            })?;
        Ok((id, secret))
    }
}
