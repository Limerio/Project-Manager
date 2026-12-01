use sqlx::PgPool;

use crate::services::{
    channels::{board_url, claim, SprintEndingEvent, StalledTaskEvent},
    discord::{DiscordClient, DiscordMessage},
    secret_box::SecretBox,
};

pub struct DiscordChannel {
    client: DiscordClient,
    secrets: SecretBox,
    frontend_origin: String,
}

#[derive(Debug, sqlx::FromRow)]
struct SprintReminder {
    #[sqlx(flatten)]
    event: SprintEndingEvent,
    encrypted_webhook: String,
}

#[derive(Debug, sqlx::FromRow)]
struct StalledTask {
    #[sqlx(flatten)]
    event: StalledTaskEvent,
    encrypted_webhook: String,
}

impl DiscordChannel {
    pub fn new(client: DiscordClient, secrets: SecretBox, frontend_origin: String) -> Self {
        Self {
            client,
            secrets,
            frontend_origin,
        }
    }

    fn webhook_url(&self, encrypted: &str) -> Option<String> {
        match self.secrets.decrypt(encrypted) {
            Ok(url) if !url.is_empty() => Some(url),
            Ok(_) => None,
            Err(error) => {
                tracing::error!("discord webhook decrypt failed: {error}");
                None
            }
        }
    }

    pub async fn dispatch_sprint_reminders(&self, db: &PgPool) -> anyhow::Result<()> {
        let rows: Vec<SprintReminder> = sqlx::query_as(
            "SELECT s.id AS sprint_id, s.name AS sprint_name, s.ends_on, p.id AS project_id,
                    p.name AS project_name, i.discord_webhook_url AS encrypted_webhook
             FROM sprints s
             JOIN projects p ON p.id = s.project_id
             JOIN project_integrations i ON i.project_id = p.id
             WHERE s.status = 'active'
               AND s.ends_on IS NOT NULL
               AND s.ends_on = CURRENT_DATE + 1
               AND i.discord_enabled
               AND i.discord_webhook_url IS NOT NULL
               AND btrim(i.discord_webhook_url) <> ''",
        )
        .fetch_all(db)
        .await?;

        for row in rows {
            let SprintReminder {
                event,
                encrypted_webhook,
            } = row;
            let Some(webhook_url) = self.webhook_url(&encrypted_webhook) else {
                continue;
            };
            let dedupe_key = format!(
                "discord:sprint_ending:{}:{}",
                event.sprint_id, event.ends_on
            );
            if !claim(db, "sprint_ending", &dedupe_key).await? {
                continue;
            }

            let board_url = board_url(&self.frontend_origin, event.project_id);
            let content = format!(
                "**{}** in **{}** ends tomorrow ({}).\n{}",
                event.sprint_name, event.project_name, event.ends_on, board_url
            );
            if let Err(error) = self
                .client
                .send_webhook(&webhook_url, &DiscordMessage { content })
                .await
            {
                tracing::error!("sprint reminder discord failed: {error}");
            }
        }
        Ok(())
    }

    pub async fn dispatch_stalled_tasks(&self, db: &PgPool) -> anyhow::Result<()> {
        let rows: Vec<StalledTask> = sqlx::query_as(
            "SELECT t.id AS task_id, t.task_number, t.title, c.name AS column_name,
                    t.column_entered_at, p.id AS project_id, p.name AS project_name,
                    p.stalled_task_days, a.name AS assignee_name,
                    i.discord_webhook_url AS encrypted_webhook
             FROM tasks t
             JOIN board_columns c ON c.id = t.column_id
             JOIN projects p ON p.id = t.project_id
             JOIN project_integrations i ON i.project_id = p.id
             JOIN users a ON a.id = t.assignee_id
             WHERE p.stalled_task_days > 0
               AND i.discord_enabled
               AND i.discord_webhook_url IS NOT NULL
               AND btrim(i.discord_webhook_url) <> ''
               AND t.assignee_id IS NOT NULL
               AND LOWER(c.name) <> 'done'
               AND t.column_entered_at <= NOW() - make_interval(days => p.stalled_task_days)",
        )
        .fetch_all(db)
        .await?;

        for row in rows {
            let StalledTask {
                event,
                encrypted_webhook,
            } = row;
            let Some(webhook_url) = self.webhook_url(&encrypted_webhook) else {
                continue;
            };
            let entered_day = event.entered_day();
            let dedupe_key = format!(
                "discord:stalled_task:{}:{}:{}",
                event.task_id, entered_day, event.stalled_task_days
            );
            if !claim(db, "stalled_task", &dedupe_key).await? {
                continue;
            }

            let age_days = event.age_days();
            let board_url = board_url(&self.frontend_origin, event.project_id);
            let content = format!(
                "**TASK-{}** ({}) has sat in **{}** for {} days.\nAssignee: {}\nProject: {}\n{}",
                event.task_number,
                event.title,
                event.column_name,
                age_days,
                event.assignee_name,
                event.project_name,
                board_url
            );
            if let Err(error) = self
                .client
                .send_webhook(&webhook_url, &DiscordMessage { content })
                .await
            {
                tracing::error!("stalled task discord failed: {error}");
            }
        }
        Ok(())
    }
}
