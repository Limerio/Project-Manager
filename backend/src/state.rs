use std::sync::Arc;

use dashmap::DashMap;
use sqlx::PgPool;
use tokio::sync::broadcast;
use uuid::Uuid;

use crate::services::files::ObjectStore;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub jwt_secret: String,
    pub store: ObjectStore,
    pub hubs: Arc<DashMap<Uuid, broadcast::Sender<String>>>,
}

impl AppState {
    pub fn project_sender(&self, project_id: Uuid) -> broadcast::Sender<String> {
        self.hubs
            .entry(project_id)
            .or_insert_with(|| {
                let (tx, _) = broadcast::channel(256);
                tx
            })
            .clone()
    }

    pub fn broadcast(&self, project_id: Uuid, event: serde_json::Value) {
        let tx = self.project_sender(project_id);
        let _ = tx.send(event.to_string());
    }
}
