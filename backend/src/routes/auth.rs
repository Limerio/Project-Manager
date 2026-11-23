use axum::{extract::State, Json};
use sqlx::Row;

use crate::{
    auth::{create_token, hash_password, verify_password, AuthUser},
    error::{AppError, AppResult},
    models::{AuthResponse, LoginRequest, RegisterRequest, User},
    state::AppState,
};

pub async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterRequest>,
) -> AppResult<Json<AuthResponse>> {
    if body.email.trim().is_empty() || body.password.len() < 6 {
        return Err(AppError::BadRequest(
            "email required and password must be at least 6 characters".into(),
        ));
    }
    let hash = hash_password(&body.password)?;
    let row = sqlx::query(
        "INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3)
         RETURNING id, email, name, created_at",
    )
    .bind(body.email.trim().to_lowercase())
    .bind(&hash)
    .bind(body.name.trim())
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::Database(db) if db.constraint().is_some() => {
            AppError::BadRequest("email already registered".into())
        }
        other => other.into(),
    })?;

    let user = User {
        id: row.get("id"),
        email: row.get("email"),
        name: row.get("name"),
        created_at: row.get("created_at"),
    };
    let token = create_token(user.id, &state.jwt_secret)?;
    Ok(Json(AuthResponse { token, user }))
}

pub async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginRequest>,
) -> AppResult<Json<AuthResponse>> {
    let row = sqlx::query(
        "SELECT id, email, name, password_hash, created_at FROM users WHERE email = $1",
    )
    .bind(body.email.trim().to_lowercase())
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::Unauthorized)?;

    let hash: String = row.get("password_hash");
    if !verify_password(&body.password, &hash)? {
        return Err(AppError::Unauthorized);
    }
    let user = User {
        id: row.get("id"),
        email: row.get("email"),
        name: row.get("name"),
        created_at: row.get("created_at"),
    };
    let token = create_token(user.id, &state.jwt_secret)?;
    Ok(Json(AuthResponse { token, user }))
}

pub async fn me(
    State(state): State<AppState>,
    user: AuthUser,
) -> AppResult<Json<User>> {
    let u = sqlx::query_as::<_, User>(
        "SELECT id, email, name, created_at FROM users WHERE id = $1",
    )
    .bind(user.id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::Unauthorized)?;
    Ok(Json(u))
}
