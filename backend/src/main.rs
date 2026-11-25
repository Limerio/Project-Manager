mod auth;
mod error;
mod models;
mod routes;
mod services;
mod state;
mod ws;

use std::{net::SocketAddr, sync::Arc};

use axum::{
    routing::{delete, get, patch, post},
    Router,
};
use dashmap::DashMap;
use sqlx::postgres::PgPoolOptions;
use tower_http::cors::{Any, CorsLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::{services::files::ObjectStore, state::AppState};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| {
            "project_manager=debug,tower_http=info,sqlx=warn".into()
        }))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let database_url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgres://pm:pm@localhost:5432/project_manager".into());
    let jwt_secret =
        std::env::var("JWT_SECRET").unwrap_or_else(|_| "dev-secret-change-me".into());
    let bind = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".into());
    let origin = std::env::var("FRONTEND_ORIGIN").unwrap_or_else(|_| "http://localhost:5173".into());
    let github_client_id = std::env::var("GITHUB_CLIENT_ID")
        .ok()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty());
    let github_client_secret = std::env::var("GITHUB_CLIENT_SECRET")
        .ok()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty());
    let github_callback_url = std::env::var("GITHUB_CALLBACK_URL").unwrap_or_else(|_| {
        format!(
            "{}/api/auth/github/callback",
            origin.trim_end_matches('/')
        )
    });
    let github_token = std::env::var("GITHUB_TOKEN")
        .ok()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty());

    let store = ObjectStore::from_env().await?;

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await?;

    run_migration(&db).await?;

    let state = AppState {
        db,
        jwt_secret,
        frontend_origin: origin.clone(),
        github_client_id,
        github_client_secret,
        github_callback_url,
        github_token,
        oauth_states: Arc::new(DashMap::new()),
        store,
        hubs: Arc::new(DashMap::new()),
    };

    let cors = CorsLayer::new()
        .allow_origin(origin.parse::<axum::http::HeaderValue>()?)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(|| async { "ok" }))
        .route("/api/auth/register", post(routes::auth::register))
        .route("/api/auth/login", post(routes::auth::login))
        .route("/api/auth/me", get(routes::auth::me))
        .route(
            "/api/auth/github",
            get(routes::github_oauth::github_status)
                .post(routes::github_oauth::github_start)
                .delete(routes::github_oauth::github_disconnect),
        )
        .route(
            "/api/auth/github/callback",
            get(routes::github_oauth::github_callback),
        )
        .route(
            "/api/projects",
            get(routes::projects::list_projects).post(routes::projects::create_project),
        )
        .route(
            "/api/projects/{id}",
            get(routes::projects::get_project).patch(routes::projects::update_project),
        )
        .route(
            "/api/projects/{id}/members",
            get(routes::projects::list_members).post(routes::projects::add_member),
        )
        .route(
            "/api/projects/{id}/columns",
            post(routes::projects::create_column),
        )
        .route(
            "/api/projects/{id}/columns/{column_id}",
            delete(routes::projects::delete_column),
        )
        .route(
            "/api/projects/{id}/features",
            get(routes::features::list_features).post(routes::features::create_feature),
        )
        .route(
            "/api/projects/{id}/features/{feature_id}",
            patch(routes::features::update_feature).delete(routes::features::delete_feature),
        )
        .route(
            "/api/projects/{id}/roadmap",
            get(routes::roadmap::list_items).post(routes::roadmap::create_item),
        )
        .route(
            "/api/projects/{id}/roadmap/{item_id}",
            patch(routes::roadmap::update_item).delete(routes::roadmap::delete_item),
        )
        .route(
            "/api/projects/{id}/sprints",
            get(routes::sprints::list_sprints).post(routes::sprints::create_sprint),
        )
        .route(
            "/api/projects/{id}/sprints/{sprint_id}",
            get(routes::sprints::get_sprint)
                .patch(routes::sprints::update_sprint)
                .delete(routes::sprints::delete_sprint),
        )
        .route(
            "/api/projects/{id}/sprints/{sprint_id}/start",
            post(routes::sprints::start_sprint),
        )
        .route(
            "/api/projects/{id}/sprints/{sprint_id}/end",
            post(routes::sprints::end_sprint),
        )
        .route(
            "/api/projects/{id}/sprints/{sprint_id}/objectives",
            post(routes::sprints::create_objective),
        )
        .route(
            "/api/projects/{id}/sprints/{sprint_id}/objectives/{objective_id}",
            patch(routes::sprints::update_objective).delete(routes::sprints::delete_objective),
        )
        .route(
            "/api/projects/{id}/tasks",
            post(routes::tasks::create_task),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}",
            get(routes::tasks::get_task)
                .patch(routes::tasks::update_task)
                .delete(routes::tasks::delete_task),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/move",
            patch(routes::tasks::move_task),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/mockups",
            get(routes::mockups::list_mockups).post(routes::mockups::create_iframe_mockup),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/mockups/upload",
            post(routes::mockups::upload_mockup),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/mockups/{mockup_id}",
            delete(routes::mockups::delete_mockup),
        )
        .route(
            "/api/projects/{id}/repos",
            get(routes::repos::list_repos).post(routes::repos::create_repo),
        )
        .route(
            "/api/projects/{id}/repos/{repo_id}",
            patch(routes::repos::update_repo).delete(routes::repos::delete_repo),
        )
        .route(
            "/api/projects/{id}/commits",
            get(routes::commits::list_commits),
        )
        .route(
            "/api/projects/{id}/commits/sync",
            post(routes::commits::sync_commits),
        )
        .route(
            "/api/projects/{id}/commit-counts",
            get(routes::commits::commit_counts),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/commits",
            get(routes::commits::list_task_commits),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/documents",
            get(routes::task_documents::list_task_documents)
                .post(routes::task_documents::link_document),
        )
        .route(
            "/api/projects/{id}/tasks/{task_id}/documents/{document_id}",
            delete(routes::task_documents::unlink_document),
        )
        .route(
            "/api/projects/{id}/folders",
            get(routes::folders::list_folders).post(routes::folders::create_folder),
        )
        .route(
            "/api/projects/{id}/folders/{folder_id}",
            patch(routes::folders::update_folder).delete(routes::folders::delete_folder),
        )
        .route(
            "/api/projects/{id}/documents",
            get(routes::documents::list_documents).post(routes::documents::upload_document),
        )
        .route(
            "/api/projects/{id}/documents/text",
            post(routes::documents::create_text_document),
        )
        .route(
            "/api/projects/{id}/documents/export",
            get(routes::documents::export_documents_zip),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}",
            patch(routes::documents::update_document).delete(routes::documents::delete_document),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}/pin",
            patch(routes::documents::toggle_pin),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}/raw",
            get(routes::documents::raw_document),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}/attachments",
            get(routes::doc_attachments::list_attachments)
                .post(routes::doc_attachments::upload_attachment),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}/attachments/{attachment_id}",
            delete(routes::doc_attachments::delete_attachment),
        )
        .route(
            "/api/projects/{id}/documents/{doc_id}/attachments/{attachment_id}/raw",
            get(routes::doc_attachments::raw_attachment),
        )
        .route(
            "/api/projects/{id}/mockups/{mockup_id}/raw",
            get(routes::documents::raw_mockup),
        )
        .route("/ws/projects/{id}", get(ws::ws_handler))
        .layer(cors)
        .with_state(state);

    let addr: SocketAddr = bind.parse()?;
    tracing::info!("listening on {addr}");
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

async fn run_migration(db: &sqlx::PgPool) -> anyhow::Result<()> {
    let exists: (bool,) = sqlx::query_as(
        "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users')",
    )
    .fetch_one(db)
    .await?;
    if !exists.0 {
        sqlx::raw_sql(include_str!("../migrations/001_init.sql"))
            .execute(db)
            .await?;
        tracing::info!("applied 001_init");
    }
    sqlx::raw_sql(include_str!("../migrations/002_features_and_storage.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 002_features_and_storage");
    sqlx::raw_sql(include_str!("../migrations/003_assignees.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 003_assignees");
    sqlx::raw_sql(include_str!("../migrations/004_doc_folders.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 004_doc_folders");
    sqlx::raw_sql(include_str!("../migrations/005_project_repos.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 005_project_repos");
    sqlx::raw_sql(include_str!("../migrations/006_task_features.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 006_task_features");
    sqlx::raw_sql(include_str!("../migrations/007_sprints.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 007_sprints");
    sqlx::raw_sql(include_str!("../migrations/008_board_columns.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 008_board_columns");
    sqlx::raw_sql(include_str!("../migrations/009_todo_column.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 009_todo_column");
    sqlx::raw_sql(include_str!("../migrations/010_github_oauth.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 010_github_oauth");
    sqlx::raw_sql(include_str!("../migrations/011_document_attachments.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 011_document_attachments");
    sqlx::raw_sql(include_str!("../migrations/012_task_documents.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 012_task_documents");
    sqlx::raw_sql(include_str!("../migrations/013_dedupe_reviewing_columns.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 013_dedupe_reviewing_columns");
    sqlx::raw_sql(include_str!("../migrations/014_roadmap_items.sql"))
        .execute(db)
        .await?;
    tracing::info!("applied 014_roadmap_items");
    Ok(())
}
