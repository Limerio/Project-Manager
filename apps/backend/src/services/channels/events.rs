use chrono::{DateTime, NaiveDate, Utc};
use uuid::Uuid;

#[derive(Debug, sqlx::FromRow)]
pub struct SprintEndingEvent {
    pub sprint_id: Uuid,
    pub sprint_name: String,
    pub ends_on: NaiveDate,
    pub project_id: Uuid,
    pub project_name: String,
}

#[derive(Debug, sqlx::FromRow)]
pub struct StalledTaskEvent {
    pub task_id: Uuid,
    pub task_number: i32,
    pub title: String,
    pub column_name: String,
    pub column_entered_at: DateTime<Utc>,
    pub project_id: Uuid,
    pub project_name: String,
    pub stalled_task_days: i32,
    pub assignee_name: String,
}

impl StalledTaskEvent {
    pub fn age_days(&self) -> i64 {
        (Utc::now() - self.column_entered_at)
            .num_days()
            .max(i64::from(self.stalled_task_days))
    }

    pub fn entered_day(&self) -> NaiveDate {
        self.column_entered_at.date_naive()
    }
}
