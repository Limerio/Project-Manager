use axum::extract::{Path, State};
use uuid::Uuid;

use crate::{
    auth::{require_member, AuthUser},
    error::{AppError, AppResult},
    events::ProjectEvent,
    http::Json,
    models::{
        CreateObjectiveRequest, CreateSprintRequest, OkResponse, Sprint, SprintDetail,
        SprintObjective, UpdateObjectiveRequest, UpdateSprintRequest,
    },
    state::AppState,
    vocabulary::SprintStatus,
};

const SPRINT_COLS: &str = "id, project_id, name, goal, status, starts_on, ends_on,
                started_at, ended_at, created_at";

async fn load_objectives(state: &AppState, sprint_id: Uuid) -> AppResult<Vec<SprintObjective>> {
    Ok(sqlx::query_as::<_, SprintObjective>(
        "SELECT id, sprint_id, title, done, position, created_at
         FROM sprint_objectives
         WHERE sprint_id = $1
         ORDER BY position, created_at",
    )
    .bind(sprint_id)
    .fetch_all(&state.db)
    .await?)
}

async fn load_detail(
    state: &AppState,
    project_id: Uuid,
    sprint_id: Uuid,
) -> AppResult<SprintDetail> {
    let sprint = sqlx::query_as::<_, Sprint>(&format!(
        "SELECT {SPRINT_COLS} FROM sprints WHERE id = $1 AND project_id = $2"
    ))
    .bind(sprint_id)
    .bind(project_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;
    let objectives = load_objectives(state, sprint_id).await?;
    Ok(SprintDetail { sprint, objectives })
}

#[utoipa::path(get, path = "/api/projects/{project_id}/sprints", tag = "sprints")]
pub async fn list_sprints(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<SprintDetail>>> {
    require_member(&state, project_id, user.id).await?;
    let sprints = sqlx::query_as::<_, Sprint>(&format!(
        "SELECT {SPRINT_COLS} FROM sprints
         WHERE project_id = $1
         ORDER BY
           CASE status WHEN 'active' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END,
           created_at DESC"
    ))
    .bind(project_id)
    .fetch_all(&state.db)
    .await?;

    let mut out = Vec::with_capacity(sprints.len());
    for sprint in sprints {
        let objectives = load_objectives(&state, sprint.id).await?;
        out.push(SprintDetail { sprint, objectives });
    }
    Ok(Json(out))
}

#[utoipa::path(post, path = "/api/projects/{project_id}/sprints", tag = "sprints")]
pub async fn create_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateSprintRequest>,
) -> AppResult<Json<SprintDetail>> {
    require_member(&state, project_id, user.id).await?;
    let name = body.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("name required".into()));
    }
    if let (Some(start), Some(end)) = (body.starts_on, body.ends_on) {
        if end < start {
            return Err(AppError::BadRequest(
                "ends_on must be on or after starts_on".into(),
            ));
        }
    }

    let sprint = sqlx::query_as::<_, Sprint>(&format!(
        "INSERT INTO sprints (project_id, name, goal, starts_on, ends_on)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING {SPRINT_COLS}"
    ))
    .bind(project_id)
    .bind(name)
    .bind(body.goal.unwrap_or_default())
    .bind(body.starts_on)
    .bind(body.ends_on)
    .fetch_one(&state.db)
    .await?;

    if let Some(titles) = body.objectives {
        for (i, title) in titles.into_iter().enumerate() {
            let title = title.trim();
            if title.is_empty() {
                continue;
            }
            sqlx::query(
                "INSERT INTO sprint_objectives (sprint_id, title, position) VALUES ($1, $2, $3)",
            )
            .bind(sprint.id)
            .bind(title)
            .bind(i as f64)
            .execute(&state.db)
            .await?;
        }
    }

    let detail = load_detail(&state, project_id, sprint.id).await?;
    state.broadcast(
        project_id,
        ProjectEvent::SprintCreated {
            sprint: detail.clone(),
        },
    );
    Ok(Json(detail))
}

#[utoipa::path(
    get,
    path = "/api/projects/{project_id}/sprints/{sprint_id}",
    tag = "sprints"
)]
pub async fn get_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<SprintDetail>> {
    require_member(&state, project_id, user.id).await?;
    Ok(Json(load_detail(&state, project_id, sprint_id).await?))
}

#[utoipa::path(
    patch,
    path = "/api/projects/{project_id}/sprints/{sprint_id}",
    tag = "sprints"
)]
pub async fn update_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateSprintRequest>,
) -> AppResult<Json<SprintDetail>> {
    require_member(&state, project_id, user.id).await?;
    let existing = load_detail(&state, project_id, sprint_id).await?;
    if existing.sprint.status == SprintStatus::Completed {
        return Err(AppError::BadRequest(
            "completed sprints are read-only".into(),
        ));
    }

    let name = body
        .name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or(existing.sprint.name);
    let goal = body.goal.unwrap_or(existing.sprint.goal);
    let starts_on = match body.starts_on {
        Some(v) => v,
        None => existing.sprint.starts_on,
    };
    let ends_on = match body.ends_on {
        Some(v) => v,
        None => existing.sprint.ends_on,
    };
    if let (Some(start), Some(end)) = (starts_on, ends_on) {
        if end < start {
            return Err(AppError::BadRequest(
                "ends_on must be on or after starts_on".into(),
            ));
        }
    }

    sqlx::query(
        "UPDATE sprints SET name = $3, goal = $4, starts_on = $5, ends_on = $6
         WHERE id = $1 AND project_id = $2",
    )
    .bind(sprint_id)
    .bind(project_id)
    .bind(name)
    .bind(goal)
    .bind(starts_on)
    .bind(ends_on)
    .execute(&state.db)
    .await?;

    let detail = load_detail(&state, project_id, sprint_id).await?;
    state.broadcast(
        project_id,
        ProjectEvent::SprintUpdated {
            sprint: detail.clone(),
        },
    );
    Ok(Json(detail))
}

#[utoipa::path(
    delete,
    path = "/api/projects/{project_id}/sprints/{sprint_id}",
    tag = "sprints"
)]
pub async fn delete_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<OkResponse>> {
    require_member(&state, project_id, user.id).await?;
    let status: Option<(SprintStatus,)> =
        sqlx::query_as("SELECT status FROM sprints WHERE id = $1 AND project_id = $2")
            .bind(sprint_id)
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    let Some((status,)) = status else {
        return Err(AppError::NotFound);
    };
    if status == SprintStatus::Active {
        return Err(AppError::BadRequest(
            "end the active sprint before deleting".into(),
        ));
    }
    sqlx::query("DELETE FROM sprints WHERE id = $1 AND project_id = $2")
        .bind(sprint_id)
        .bind(project_id)
        .execute(&state.db)
        .await?;
    state.broadcast(project_id, ProjectEvent::SprintDeleted { sprint_id });
    Ok(Json(OkResponse { ok: true }))
}

#[utoipa::path(
    post,
    path = "/api/projects/{project_id}/sprints/{sprint_id}/start",
    tag = "sprints"
)]
pub async fn start_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<SprintDetail>> {
    require_member(&state, project_id, user.id).await?;
    let existing = load_detail(&state, project_id, sprint_id).await?;
    if existing.sprint.status != SprintStatus::Planned {
        return Err(AppError::BadRequest(
            "only planned sprints can be started".into(),
        ));
    }
    let active: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM sprints WHERE project_id = $1 AND status = 'active'")
            .bind(project_id)
            .fetch_optional(&state.db)
            .await?;
    if active.is_some() {
        return Err(AppError::BadRequest(
            "another sprint is already active — end it first".into(),
        ));
    }

    sqlx::query(
        "UPDATE sprints SET status = 'active', started_at = NOW(),
            starts_on = COALESCE(starts_on, CURRENT_DATE)
         WHERE id = $1 AND project_id = $2",
    )
    .bind(sprint_id)
    .bind(project_id)
    .execute(&state.db)
    .await?;

    let detail = load_detail(&state, project_id, sprint_id).await?;
    state.broadcast(
        project_id,
        ProjectEvent::SprintStarted {
            sprint: detail.clone(),
        },
    );
    Ok(Json(detail))
}

#[utoipa::path(
    post,
    path = "/api/projects/{project_id}/sprints/{sprint_id}/end",
    tag = "sprints"
)]
pub async fn end_sprint(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<SprintDetail>> {
    require_member(&state, project_id, user.id).await?;
    let existing = load_detail(&state, project_id, sprint_id).await?;
    if existing.sprint.status != SprintStatus::Active {
        return Err(AppError::BadRequest(
            "only the active sprint can be ended".into(),
        ));
    }

    sqlx::query(
        "UPDATE sprints SET status = 'completed', ended_at = NOW(),
            ends_on = COALESCE(ends_on, CURRENT_DATE)
         WHERE id = $1 AND project_id = $2",
    )
    .bind(sprint_id)
    .bind(project_id)
    .execute(&state.db)
    .await?;

    let detail = load_detail(&state, project_id, sprint_id).await?;
    state.broadcast(
        project_id,
        ProjectEvent::SprintEnded {
            sprint: detail.clone(),
        },
    );
    Ok(Json(detail))
}

#[utoipa::path(
    post,
    path = "/api/projects/{project_id}/sprints/{sprint_id}/objectives",
    tag = "sprints"
)]
pub async fn create_objective(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<CreateObjectiveRequest>,
) -> AppResult<Json<SprintObjective>> {
    require_member(&state, project_id, user.id).await?;
    let sprint = load_detail(&state, project_id, sprint_id).await?;
    if sprint.sprint.status == SprintStatus::Completed {
        return Err(AppError::BadRequest(
            "completed sprints are read-only".into(),
        ));
    }
    let title = body.title.trim();
    if title.is_empty() {
        return Err(AppError::BadRequest("title required".into()));
    }
    let max: (Option<f64>,) =
        sqlx::query_as("SELECT MAX(position) FROM sprint_objectives WHERE sprint_id = $1")
            .bind(sprint_id)
            .fetch_one(&state.db)
            .await?;
    let position = max.0.unwrap_or(-1.0) + 1.0;
    let obj = sqlx::query_as::<_, SprintObjective>(
        "INSERT INTO sprint_objectives (sprint_id, title, position)
         VALUES ($1, $2, $3)
         RETURNING id, sprint_id, title, done, position, created_at",
    )
    .bind(sprint_id)
    .bind(title)
    .bind(position)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        ProjectEvent::SprintObjectiveCreated {
            sprint_id,
            objective: obj.clone(),
        },
    );
    Ok(Json(obj))
}

#[utoipa::path(
    patch,
    path = "/api/projects/{project_id}/sprints/{sprint_id}/objectives/{objective_id}",
    tag = "sprints"
)]
pub async fn update_objective(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id, objective_id)): Path<(Uuid, Uuid, Uuid)>,
    Json(body): Json<UpdateObjectiveRequest>,
) -> AppResult<Json<SprintObjective>> {
    require_member(&state, project_id, user.id).await?;
    let sprint = load_detail(&state, project_id, sprint_id).await?;
    if sprint.sprint.status == SprintStatus::Completed && body.title.is_some() {
        return Err(AppError::BadRequest(
            "completed sprints are read-only".into(),
        ));
    }

    let existing = sqlx::query_as::<_, SprintObjective>(
        "SELECT id, sprint_id, title, done, position, created_at
         FROM sprint_objectives WHERE id = $1 AND sprint_id = $2",
    )
    .bind(objective_id)
    .bind(sprint_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    let title = body
        .title
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or(existing.title);
    let done = body.done.unwrap_or(existing.done);
    let position = body.position.unwrap_or(existing.position);

    let obj = sqlx::query_as::<_, SprintObjective>(
        "UPDATE sprint_objectives SET title = $3, done = $4, position = $5
         WHERE id = $1 AND sprint_id = $2
         RETURNING id, sprint_id, title, done, position, created_at",
    )
    .bind(objective_id)
    .bind(sprint_id)
    .bind(title)
    .bind(done)
    .bind(position)
    .fetch_one(&state.db)
    .await?;

    state.broadcast(
        project_id,
        ProjectEvent::SprintObjectiveUpdated {
            sprint_id,
            objective: obj.clone(),
        },
    );
    Ok(Json(obj))
}

#[utoipa::path(
    delete,
    path = "/api/projects/{project_id}/sprints/{sprint_id}/objectives/{objective_id}",
    tag = "sprints"
)]
pub async fn delete_objective(
    State(state): State<AppState>,
    user: AuthUser,
    Path((project_id, sprint_id, objective_id)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<Json<OkResponse>> {
    require_member(&state, project_id, user.id).await?;
    let sprint = load_detail(&state, project_id, sprint_id).await?;
    if sprint.sprint.status == SprintStatus::Completed {
        return Err(AppError::BadRequest(
            "completed sprints are read-only".into(),
        ));
    }
    let res = sqlx::query("DELETE FROM sprint_objectives WHERE id = $1 AND sprint_id = $2")
        .bind(objective_id)
        .bind(sprint_id)
        .execute(&state.db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    state.broadcast(
        project_id,
        ProjectEvent::SprintObjectiveDeleted {
            sprint_id,
            objective_id,
        },
    );
    Ok(Json(OkResponse { ok: true }))
}
