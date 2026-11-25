use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Project {
    pub id: Uuid,
    pub name: String,
    pub slug: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ProjectRepo {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub kind: String,
    pub github_repo: Option<String>,
    pub local_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub has_token: bool,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct BoardColumn {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub position: f64,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskSpec {
    #[serde(default)]
    pub goal: String,
    #[serde(default)]
    pub criteria: Vec<SpecCriterion>,
    #[serde(default)]
    pub details: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpecCriterion {
    pub id: String,
    pub text: String,
    pub done: bool,
}

impl Default for TaskSpec {
    fn default() -> Self {
        Self {
            goal: String::new(),
            criteria: vec![],
            details: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Feature {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub description: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Task {
    pub id: Uuid,
    pub project_id: Uuid,
    pub column_id: Uuid,
    pub assignee_id: Option<Uuid>,
    pub sprint_id: Option<Uuid>,
    pub title: String,
    pub description: String,
    pub spec: sqlx::types::Json<TaskSpec>,
    pub position: f64,
    pub priority: String,
    pub task_number: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    #[sqlx(default)]
    pub feature_ids: Vec<Uuid>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Sprint {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub goal: String,
    pub status: String,
    pub starts_on: Option<NaiveDate>,
    pub ends_on: Option<NaiveDate>,
    pub started_at: Option<DateTime<Utc>>,
    pub ended_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SprintObjective {
    pub id: Uuid,
    pub sprint_id: Uuid,
    pub title: String,
    pub done: bool,
    pub position: f64,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct RoadmapItem {
    pub id: Uuid,
    pub project_id: Uuid,
    pub title: String,
    pub description: String,
    pub status: String,
    pub starts_on: Option<NaiveDate>,
    pub ends_on: Option<NaiveDate>,
    pub color: String,
    pub position: f64,
    pub sprint_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SprintDetail {
    #[serde(flatten)]
    pub sprint: Sprint,
    pub objectives: Vec<SprintObjective>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TaskMockup {
    pub id: Uuid,
    pub task_id: Uuid,
    pub kind: String,
    pub title: String,
    pub url: Option<String>,
    pub file_path: Option<String>,
    pub mime: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Commit {
    pub id: Uuid,
    pub project_id: Uuid,
    pub repo_id: Uuid,
    pub sha: String,
    pub message: String,
    pub author: String,
    pub committed_at: Option<DateTime<Utc>>,
    pub source: String,
    pub html_url: Option<String>,
    pub repo_name: String,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DocFolder {
    pub id: Uuid,
    pub project_id: Uuid,
    pub parent_id: Option<Uuid>,
    pub name: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Document {
    pub id: Uuid,
    pub project_id: Uuid,
    pub folder_id: Option<Uuid>,
    pub name: String,
    pub mime: String,
    pub file_path: String,
    pub kind: String,
    pub pinned: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DocumentAttachment {
    pub id: Uuid,
    pub document_id: Uuid,
    pub name: String,
    pub mime: String,
    pub file_path: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct RegisterRequest {
    pub email: String,
    pub password: String,
    pub name: String,
}

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct AuthResponse {
    pub token: String,
    pub user: User,
}

#[derive(Debug, Deserialize)]
pub struct CreateProjectRequest {
    pub name: String,
}

#[derive(Debug, Deserialize)]
pub struct UpdateProjectRequest {
    pub name: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateRepoRequest {
    pub name: String,
    pub kind: String,
    pub github_repo: Option<String>,
    pub github_token: Option<String>,
    pub local_path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRepoRequest {
    pub name: Option<String>,
    pub github_repo: Option<String>,
    pub github_token: Option<String>,
    pub clear_token: Option<bool>,
    pub local_path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AddMemberRequest {
    pub email: String,
    pub role: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateColumnRequest {
    pub name: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateTaskRequest {
    pub title: String,
    pub column_id: Uuid,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub feature_ids: Option<Vec<Uuid>>,
    pub assignee_id: Option<Uuid>,
    pub sprint_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateTaskRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub spec: Option<TaskSpec>,
    pub column_id: Option<Uuid>,
    pub feature_ids: Option<Vec<Uuid>>,
    pub assignee_id: Option<Option<Uuid>>,
    pub sprint_id: Option<Option<Uuid>>,
}

#[derive(Debug, Deserialize)]
pub struct CreateSprintRequest {
    pub name: String,
    pub goal: Option<String>,
    pub starts_on: Option<NaiveDate>,
    pub ends_on: Option<NaiveDate>,
    pub objectives: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSprintRequest {
    pub name: Option<String>,
    pub goal: Option<String>,
    pub starts_on: Option<Option<NaiveDate>>,
    pub ends_on: Option<Option<NaiveDate>>,
}

#[derive(Debug, Deserialize)]
pub struct CreateObjectiveRequest {
    pub title: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateRoadmapItemRequest {
    pub title: String,
    pub description: Option<String>,
    pub status: Option<String>,
    pub starts_on: Option<NaiveDate>,
    pub ends_on: Option<NaiveDate>,
    pub color: Option<String>,
    pub sprint_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRoadmapItemRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub status: Option<String>,
    pub starts_on: Option<Option<NaiveDate>>,
    pub ends_on: Option<Option<NaiveDate>>,
    pub color: Option<String>,
    pub position: Option<f64>,
    pub sprint_id: Option<Option<Uuid>>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateObjectiveRequest {
    pub title: Option<String>,
    pub done: Option<bool>,
    pub position: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct CreateTextDocumentRequest {
    pub name: String,
    pub content: Option<String>,
    pub pinned: Option<bool>,
    pub folder_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateDocumentRequest {
    pub name: Option<String>,
    pub content: Option<String>,
    pub pinned: Option<bool>,
    pub folder_id: Option<Option<Uuid>>,
}

#[derive(Debug, Deserialize)]
pub struct MoveTaskRequest {
    pub column_id: Uuid,
    pub position: f64,
}

#[derive(Debug, Deserialize)]
pub struct CreateIframeMockupRequest {
    pub title: Option<String>,
    pub url: String,
}

#[derive(Debug, Serialize)]
pub struct ProjectBoard {
    pub project: Project,
    pub columns: Vec<BoardColumn>,
    pub tasks: Vec<Task>,
    pub features: Vec<Feature>,
    pub members: Vec<ProjectMemberView>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct ProjectMemberView {
    pub user_id: Uuid,
    pub email: String,
    pub name: String,
    pub role: String,
}
