use sqlx::PgPool;

use crate::state::AppState;

mod discord;
mod email;
mod events;

pub use discord::DiscordChannel;
pub use email::EmailChannel;
pub(crate) use events::{SprintEndingEvent, StalledTaskEvent};

pub enum Channel {
    Email(EmailChannel),
    Discord(Box<DiscordChannel>),
}

impl Channel {
    pub fn name(&self) -> &'static str {
        match self {
            Self::Email(_) => "email",
            Self::Discord(_) => "discord",
        }
    }

    pub async fn dispatch_sprint_reminders(&self, db: &PgPool) -> anyhow::Result<()> {
        match self {
            Self::Email(channel) => channel.dispatch_sprint_reminders(db).await,
            Self::Discord(channel) => channel.dispatch_sprint_reminders(db).await,
        }
    }

    pub async fn dispatch_stalled_tasks(&self, db: &PgPool) -> anyhow::Result<()> {
        match self {
            Self::Email(channel) => channel.dispatch_stalled_tasks(db).await,
            Self::Discord(channel) => channel.dispatch_stalled_tasks(db).await,
        }
    }
}

pub struct ChannelFactory;

impl ChannelFactory {
    pub fn build(state: &AppState) -> Vec<Channel> {
        let mut channels = Vec::new();

        if let Some(email) = state.email.clone() {
            channels.push(Channel::Email(EmailChannel::new(
                email,
                state.frontend_origin.clone(),
            )));
        }

        if let (Some(bot), Some(secrets)) =
            (state.discord.clone(), state.integrations_secrets.clone())
        {
            channels.push(Channel::Discord(Box::new(DiscordChannel::new(
                bot,
                secrets,
                state.frontend_origin.clone(),
            ))));
        }

        channels
    }
}

pub(crate) async fn claim(db: &PgPool, kind: &str, dedupe_key: &str) -> anyhow::Result<bool> {
    let inserted = sqlx::query(
        "INSERT INTO email_dispatches (kind, dedupe_key) VALUES ($1, $2)
         ON CONFLICT (dedupe_key) DO NOTHING",
    )
    .bind(kind)
    .bind(dedupe_key)
    .execute(db)
    .await?
    .rows_affected();
    Ok(inserted > 0)
}

pub(crate) fn board_url(frontend_origin: &str, project_id: uuid::Uuid) -> String {
    format!(
        "{}/projects/{}/sprints",
        frontend_origin.trim_end_matches('/'),
        project_id
    )
}
