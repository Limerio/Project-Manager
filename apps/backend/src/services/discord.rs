use serde::Serialize;

use crate::error::{AppError, AppResult};

#[derive(Clone, Default)]
pub struct DiscordClient {
    http: reqwest::Client,
}

#[derive(Debug, Clone)]
pub struct DiscordMessage {
    pub content: String,
}

#[derive(Serialize)]
struct WebhookPayload<'a> {
    content: &'a str,
}

impl DiscordClient {
    pub fn new() -> Self {
        Self {
            http: reqwest::Client::new(),
        }
    }

    pub async fn send_webhook(&self, webhook_url: &str, message: &DiscordMessage) -> AppResult<()> {
        let response = self
            .http
            .post(webhook_url)
            .json(&WebhookPayload {
                content: &message.content,
            })
            .send()
            .await
            .map_err(|error| {
                AppError::Internal(format!("discord webhook request failed: {error}"))
            })?;

        if response.status().is_success() {
            return Ok(());
        }

        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        Err(AppError::Internal(format!(
            "discord webhook rejected message ({status}): {body}"
        )))
    }
}
