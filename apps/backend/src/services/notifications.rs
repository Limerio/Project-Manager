use chrono::{Duration, Utc};

use crate::{
    error::AppResult,
    services::{
        channels::ChannelFactory,
        email::{EmailClient, OutboundEmail},
        template::VerifyEmail,
    },
    state::AppState,
};

const TICK: std::time::Duration = std::time::Duration::from_secs(60 * 15);

pub fn spawn(state: AppState) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(TICK);
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            interval.tick().await;
            if let Err(error) = run_once(&state).await {
                tracing::error!("notification tick failed: {error:#}");
            }
        }
    });
}

async fn run_once(state: &AppState) -> anyhow::Result<()> {
    let channels = ChannelFactory::build(state);
    for channel in &channels {
        if let Err(error) = channel.dispatch_sprint_reminders(&state.db).await {
            tracing::error!("{} sprint reminders failed: {error:#}", channel.name());
        }
        if let Err(error) = channel.dispatch_stalled_tasks(&state.db).await {
            tracing::error!("{} stalled task alerts failed: {error:#}", channel.name());
        }
    }
    Ok(())
}

pub async fn send_verification_email(
    email: &EmailClient,
    frontend_origin: &str,
    to: &str,
    name: &str,
    raw_token: &str,
) -> AppResult<()> {
    let verify_url = format!(
        "{}/verify-email?token={}",
        frontend_origin.trim_end_matches('/'),
        urlencoding_encode(raw_token)
    );
    let (html, text) = VerifyEmail {
        name,
        verify_url: &verify_url,
    }
    .render()?;
    email
        .send(&OutboundEmail {
            to: to.to_string(),
            subject: "Confirm your Project Manager email".into(),
            html,
            text,
            idempotency_key: None,
        })
        .await
}

pub fn new_verify_token() -> (String, String, chrono::DateTime<Utc>) {
    use rand::RngCore;
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    let raw = hex::encode(bytes);
    let hash = hash_token(&raw);
    let expires_at = Utc::now() + Duration::hours(48);
    (raw, hash, expires_at)
}

pub fn hash_token(raw: &str) -> String {
    use sha2::{Digest, Sha256};
    let digest = Sha256::digest(raw.as_bytes());
    hex::encode(digest)
}

fn urlencoding_encode(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}
