use axum::extract::{Path, State};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    events::ProjectEvent,
    http::Json,
    models::{
        AddMemberRequest, BoardColumn, CreateColumnRequest, CreateProjectRequest, Feature,
        OkResponse, Project, ProjectBoard, ProjectMemberView, Task, UpdateProjectRequest,
    },
    state::AppState,
    vocabulary::MemberRole,
};

fn slugify(name: &str) -> String {
    let s: String = name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let s = s.trim_matches('-').to_string();
    if s.is_empty() {
        format!("project-{}", &Uuid::new_v4().to_string()[..8])
    } else {
        format!("{}-{}", s, &Uuid::new_v4().to_string()[..6])
    }
}

#[utoipa::path(get, path = "/api/projects", tag = "projects")]
pub async fn list_projects(
    State(state): State<AppState>,
    user: AuthUser,
) -> AppResult<Json<Vec<Project>>> {
    let projects = sqlx::query_as::<_, Project>(
        "SELECT p.id, p.name, p.slug, p.created_at
         FROM projects p
         JOIN project_members m ON m.project_id = p.id
         WHERE m.user_id = $1
         ORDER BY p.created_at DESC",
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(projects))
}

#[utoipa::path(post, path = "/api/projects", tag = "projects")]
pub async fn create_project(
    State(state): State<AppState>,
    user: AuthUser,
    Json(body): Json<CreateProjectRequest>,
) -> AppResult<Json<Project>> {
    let name = body.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("name required".into()));
    }
    let slug = slugify(name);
    let mut tx = state.db.begin().await?;
    let project = sqlx::query_as::<_, Project>(
        "INSERT INTO projects (name, slug) VALUES ($1, $2)
         RETURNING id, name, slug, created_at",
    )
    .bind(name)
    .bind(&slug)
    .fetch_one(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, 'owner')")
        .bind(project.id)
        .bind(user.id)
        .execute(&mut *tx)
        .await?;

    let defaults = ["Todo", "In progress", "Reviewing", "Validating", "Done"];
    for (i, col) in defaults.iter().enumerate() {
        sqlx::query("INSERT INTO board_columns (project_id, name, position) VALUES ($1, $2, $3)")
            .bind(project.id)
            .bind(*col)
            .bind(i as f64)
            .execute(&mut *tx)
            .await?;
    }

    sqlx::query("INSERT INTO project_integrations (project_id) VALUES ($1)")
        .bind(project.id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(Json(project))
}

#[utoipa::path(get, path = "/api/projects/{project_id}", tag = "projects")]
pub async fn get_project(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<ProjectBoard>> {
    require_member(&state, project_id, user.id).await?;
    let project = sqlx::query_as::<_, Project>(
        "SELECT id, name, slug, created_at FROM projects WHERE id = $1",
    )
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    let columns = sqlx::query_as::<_, BoardColumn>(
        "SELECT id, project_id, name, position, created_at FROM board_columns
         WHERE project_id = $1 ORDER BY position",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;

    let mut tasks = sqlx::query_as::<_, Task>(
        "SELECT id, project_id, column_id, assignee_id, sprint_id, title, description, spec, position, priority,
                task_number, created_at, updated_at
         FROM tasks WHERE project_id = $1 ORDER BY position",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;
    crate::routes::tasks::attach_feature_ids(&state, &mut tasks).await?;

    let features = sqlx::query_as::<_, Feature>(
        "SELECT id, project_id, name, description, color, created_at
         FROM features WHERE project_id = $1 ORDER BY created_at",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;

    let members = sqlx::query_as::<_, ProjectMemberView>(
        "SELECT u.id as user_id, u.email, u.name, m.role
         FROM project_members m
         JOIN users u ON u.id = m.user_id
         WHERE m.project_id = $1
         ORDER BY u.name",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(ProjectBoard {
        project,
        columns,
        tasks,
        features,
        members,
    }))
}

#[utoipa::path(patch, path = "/api/projects/{project_id}", tag = "projects")]
pub async fn update_project(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<UpdateProjectRequest>,
) -> AppResult<Json<Project>> {
    let role = require_member(&state, project_id, user.id).await?;
    if role != MemberRole::Owner {
        return Err(AppError::Forbidden);
    }
    let project = sqlx::query_as::<_, Project>(
        "UPDATE projects SET name = COALESCE($2, name)
         WHERE id = $1
         RETURNING id, name, slug, created_at",
    )
    .bind(project_id)
    .bind(body.name)
    .fetch_one(&state.db)
    .await?;
    Ok(Json(project))
}

#[utoipa::path(get, path = "/api/projects/{project_id}/members", tag = "projects")]
pub async fn list_members(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<ProjectMemberView>>> {
    require_member(&state, project_id, user.id).await?;
    let members = sqlx::query_as::<_, ProjectMemberView>(
        "SELECT u.id as user_id, u.email, u.name, m.role
         FROM project_members m
         JOIN users u ON u.id = m.user_id
         WHERE m.project_id = $1
         ORDER BY m.role, u.name",
    )
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(Json(members))
}

#[utoipa::path(post, path = "/api/projects/{project_id}/members", tag = "projects")]
pub async fn add_member(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<AddMemberRequest>,
) -> AppResult<Json<ProjectMemberView>> {
    let role = require_member(&state, project_id, user.id).await?;
    if role != MemberRole::Owner {
        return Err(AppError::Forbidden);
    }
    let member_role = body.role.unwrap_or(MemberRole::Member);
    let target = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT id, email, name FROM users WHERE email = $1",
    )
    .bind(body.email.trim().to_lowercase())
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::BadRequest("user not found".into()))?;

    sqlx::query(
        "INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)
         ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role",
    )
    .bind(project_id)
    .bind(target.0)
    .bind(member_role)
    .execute(&state.db)
    .await?;

    Ok(Json(ProjectMemberView {
        user_id: target.0,
        email: target.1,
        name: target.2,
        role: member_role,
    }))
}

#[utoipa::path(post, path = "/api/projects/{project_id}/columns", tag = "projects")]
pub async fn create_column(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateColumnRequest>,
) -> AppResult<Json<BoardColumn>> {
    require_member(&state, project_id, user.id).await?;
    let max: (Option<f64>,) =
        sqlx::query_as("SELECT MAX(position) FROM board_columns WHERE project_id = $1")
            .bind(project_id)
            .fetch_one(&state.db)
            .await?;
    let position = max.0.unwrap_or(-1.0) + 1.0;
    let col = sqlx::query_as::<_, BoardColumn>(
        "INSERT INTO board_columns (project_id, name, position) VALUES ($1, $2, $3)
         RETURNING id, project_id, name, position, created_at",
    )
    .bind(project_id)
    .bind(body.name.trim())
    .bind(position)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        ProjectEvent::ColumnCreated {
            column: col.clone(),
        },
    );
    Ok(Json(col))
}

#[utoipa::path(
    delete,
    path = "/api/projects/{project_id}/columns/{column_id}",
    tag = "projects"
)]
pub async fn delete_column(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, column_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<OkResponse>> {
    require_member(&state, project_id, user.id).await?;
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM tasks WHERE column_id = $1")
        .bind(column_id)
        .fetch_one(&state.db)
        .await?;
    if count.0 > 0 {
        return Err(AppError::BadRequest(
            "move or delete tasks before removing column".into(),
        ));
    }
    let res = sqlx::query("DELETE FROM board_columns WHERE id = $1 AND project_id = $2")
        .bind(column_id)
        .bind(project_id)
        .execute(&state.db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    state.broadcast(project_id, ProjectEvent::ColumnDeleted { column_id });
    Ok(Json(OkResponse { ok: true }))
}
