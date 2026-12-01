use chrono::{Duration, Utc};
use sqlx::PgPool;
use uuid::Uuid;

use crate::{
    error::AppResult,
    services::email::{EmailClient, OutboundEmail},
    state::AppState,
};

const TICK: std::time::Duration = std::time::Duration::from_secs(60 * 15);

#[derive(Debug, sqlx::FromRow)]
struct SprintReminder {
    sprint_id: Uuid,
    sprint_name: String,
    ends_on: chrono::NaiveDate,
    project_id: Uuid,
    project_name: String,
    user_id: Uuid,
    email: String,
    name: String,
}

#[derive(Debug, sqlx::FromRow)]
struct StalledTask {
    task_id: Uuid,
    task_number: i32,
    title: String,
    column_name: String,
    column_entered_at: chrono::DateTime<Utc>,
    project_id: Uuid,
    project_name: String,
    stalled_task_days: i32,
    assignee_name: String,
    recipient_id: Uuid,
    recipient_email: String,
    recipient_name: String,
}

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
    let Some(email) = state.email.as_ref() else {
        return Ok(());
    };
    send_sprint_reminders(&state.db, email, &state.frontend_origin).await?;
    send_stalled_task_alerts(&state.db, email, &state.frontend_origin).await?;
    Ok(())
}

async fn claim(db: &PgPool, kind: &str, dedupe_key: &str) -> anyhow::Result<bool> {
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

async fn send_sprint_reminders(
    db: &PgPool,
    email: &EmailClient,
    frontend_origin: &str,
) -> anyhow::Result<()> {
    let rows: Vec<SprintReminder> = sqlx::query_as(
        "SELECT s.id AS sprint_id, s.name AS sprint_name, s.ends_on, p.id AS project_id,
                p.name AS project_name, u.id AS user_id, u.email, u.name
         FROM sprints s
         JOIN projects p ON p.id = s.project_id
         JOIN project_members m ON m.project_id = p.id
         JOIN users u ON u.id = m.user_id
         WHERE s.status = 'active'
           AND s.ends_on IS NOT NULL
           AND s.ends_on = CURRENT_DATE + 1
           AND u.email_verified_at IS NOT NULL",
    )
    .fetch_all(db)
    .await?;

    for row in rows {
        let dedupe_key = format!(
            "sprint_ending:{}:{}:{}",
            row.sprint_id, row.ends_on, row.user_id
        );
        if !claim(db, "sprint_ending", &dedupe_key).await? {
            continue;
        }

        let board_url = format!(
            "{}/projects/{}/sprints",
            frontend_origin.trim_end_matches('/'),
            row.project_id
        );
        let subject = format!("{} ends tomorrow", row.sprint_name);
        let text = format!(
            "Hi {name},\n\nSprint \"{sprint}\" in {project} ends on {ends_on}.\nOpen the board: {board_url}\n",
            name = row.name,
            sprint = row.sprint_name,
            project = row.project_name,
            ends_on = row.ends_on,
            board_url = board_url,
        );
        let html = format!(
            "<p>Hi {name},</p><p>Sprint <strong>{sprint}</strong> in <strong>{project}</strong> ends on <strong>{ends_on}</strong>.</p><p><a href=\"{board_url}\">Open the board</a></p>",
            name = escape(&row.name),
            sprint = escape(&row.sprint_name),
            project = escape(&row.project_name),
            ends_on = row.ends_on,
            board_url = board_url,
        );
        if let Err(error) = email
            .send(&OutboundEmail {
                to: row.email,
                subject,
                html,
                text,
                idempotency_key: Some(dedupe_key),
            })
            .await
        {
            tracing::error!("sprint reminder email failed: {error}");
        }
    }
    Ok(())
}

async fn send_stalled_task_alerts(
    db: &PgPool,
    email: &EmailClient,
    frontend_origin: &str,
) -> anyhow::Result<()> {
    let rows: Vec<StalledTask> = sqlx::query_as(
        "SELECT t.id AS task_id, t.task_number, t.title, c.name AS column_name,
                t.column_entered_at, p.id AS project_id, p.name AS project_name,
                p.stalled_task_days, a.name AS assignee_name, u.id AS recipient_id,
                u.email AS recipient_email, u.name AS recipient_name
         FROM tasks t
         JOIN board_columns c ON c.id = t.column_id
         JOIN projects p ON p.id = t.project_id
         JOIN users a ON a.id = t.assignee_id
         JOIN project_members m ON m.project_id = p.id
         JOIN users u ON u.id = m.user_id
         WHERE p.stalled_task_days > 0
           AND t.assignee_id IS NOT NULL
           AND t.assignee_id <> u.id
           AND LOWER(c.name) <> 'done'
           AND t.column_entered_at <= NOW() - make_interval(days => p.stalled_task_days)
           AND u.email_verified_at IS NOT NULL",
    )
    .fetch_all(db)
    .await?;

    for row in rows {
        let entered_day = row.column_entered_at.date_naive();
        let dedupe_key = format!(
            "stalled_task:{}:{}:{}:{}",
            row.task_id, entered_day, row.stalled_task_days, row.recipient_id
        );
        if !claim(db, "stalled_task", &dedupe_key).await? {
            continue;
        }

        let age_days = (Utc::now() - row.column_entered_at)
            .num_days()
            .max(i64::from(row.stalled_task_days));
        let board_url = format!(
            "{}/projects/{}/sprints",
            frontend_origin.trim_end_matches('/'),
            row.project_id
        );
        let subject = format!(
            "TASK-{} has sat in {} for {} days",
            row.task_number, row.column_name, age_days
        );
        let text = format!(
            "Hi {recipient},\n\nTASK-{number} \"{title}\" assigned to {assignee} has been in \"{column}\" for {days} days in {project}.\nOpen the board: {board_url}\n",
            recipient = row.recipient_name,
            number = row.task_number,
            title = row.title,
            assignee = row.assignee_name,
            column = row.column_name,
            days = age_days,
            project = row.project_name,
            board_url = board_url,
        );
        let html = format!(
            "<p>Hi {recipient},</p><p><strong>TASK-{number}</strong> \"{title}\" assigned to <strong>{assignee}</strong> has been in <strong>{column}</strong> for {days} days in <strong>{project}</strong>.</p><p><a href=\"{board_url}\">Open the board</a></p>",
            recipient = escape(&row.recipient_name),
            number = row.task_number,
            title = escape(&row.title),
            assignee = escape(&row.assignee_name),
            column = escape(&row.column_name),
            days = age_days,
            project = escape(&row.project_name),
            board_url = board_url,
        );
        if let Err(error) = email
            .send(&OutboundEmail {
                to: row.recipient_email,
                subject,
                html,
                text,
                idempotency_key: Some(dedupe_key),
            })
            .await
        {
            tracing::error!("stalled task email failed: {error}");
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
    let subject = "Confirm your Project Manager email".into();
    let text = format!(
        "Hi {name},\n\nConfirm your email by opening this link:\n{verify_url}\n\nThis link expires in 48 hours.\n"
    );
    let html = format!(
        "<p>Hi {name},</p><p>Confirm your email by opening this link:</p><p><a href=\"{verify_url}\">{verify_url}</a></p><p>This link expires in 48 hours.</p>",
        name = escape(name),
        verify_url = verify_url,
    );
    email
        .send(&OutboundEmail {
            to: to.to_string(),
            subject,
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

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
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
