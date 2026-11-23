use aws_config::BehaviorVersion;
use aws_sdk_s3::{
    config::{Credentials, Region},
    primitives::ByteStream,
    Client,
};
use axum::body::Bytes;
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Clone)]
pub struct ObjectStore {
    client: Client,
    bucket: String,
}

impl ObjectStore {
    pub async fn from_env() -> AppResult<Self> {
        let endpoint = std::env::var("RUSTFS_ENDPOINT_URL")
            .unwrap_or_else(|_| "http://localhost:9000".into());
        let region = std::env::var("RUSTFS_REGION");
        let access_key = std::env::var("RUSTFS_ACCESS_KEY_ID")
            .unwrap_or_else(|_| "rustfsadmin".into());
        let secret_key = std::env::var("RUSTFS_SECRET_ACCESS_KEY")
            .unwrap_or_else(|_| "rustfsadmin".into());
        let bucket =
            std::env::var("RUSTFS_BUCKET");

        let credentials = Credentials::new(access_key, secret_key, None, None, "rustfs");
        let shared = aws_config::defaults(BehaviorVersion::latest())
            .region(Region::new(region))
            .credentials_provider(credentials)
            .endpoint_url(endpoint)
            .load()
            .await;
        let conf = aws_sdk_s3::config::Builder::from(&shared)
            .force_path_style(true)
            .build();
        let client = Client::from_conf(conf);
        let store = Self { client, bucket };
        store.ensure_bucket().await?;
        Ok(store)
    }

    async fn ensure_bucket(&self) -> AppResult<()> {
        match self.client.head_bucket().bucket(&self.bucket).send().await {
            Ok(_) => Ok(()),
            Err(_) => {
                self.client
                    .create_bucket()
                    .bucket(&self.bucket)
                    .send()
                    .await
                    .map_err(|e| AppError::Internal(format!("create bucket: {e}")))?;
                tracing::info!("created RustFS bucket {}", self.bucket);
                Ok(())
            }
        }
    }

    pub async fn put(
        &self,
        key: &str,
        data: Bytes,
        content_type: &str,
    ) -> AppResult<()> {
        self.client
            .put_object()
            .bucket(&self.bucket)
            .key(key)
            .content_type(content_type)
            .body(ByteStream::from(data.to_vec()))
            .send()
            .await
            .map_err(|e| AppError::Internal(format!("rustfs put: {e}")))?;
        Ok(())
    }

    pub async fn get(&self, key: &str) -> AppResult<(Vec<u8>, Option<String>)> {
        let res = self
            .client
            .get_object()
            .bucket(&self.bucket)
            .key(key)
            .send()
            .await
            .map_err(|_| AppError::NotFound)?;
        let content_type = res.content_type().map(|s| s.to_string());
        let data = res
            .body
            .collect()
            .await
            .map_err(|e| AppError::Internal(e.to_string()))?
            .into_bytes()
            .to_vec();
        Ok((data, content_type))
    }

    pub async fn delete(&self, key: &str) -> AppResult<()> {
        self.client
            .delete_object()
            .bucket(&self.bucket)
            .key(key)
            .send()
            .await
            .map_err(|e| AppError::Internal(format!("rustfs delete: {e}")))?;
        Ok(())
    }
}

pub fn detect_doc_kind(filename: &str, mime: &str) -> String {
    let lower = filename.to_lowercase();
    if lower == "readme" || lower == "readme.md" || lower.starts_with("readme.") {
        "readme".into()
    } else if mime == "application/pdf" || lower.ends_with(".pdf") {
        "pdf".into()
    } else if mime.starts_with("text/") || lower.ends_with(".md") || lower.ends_with(".markdown") {
        "md".into()
    } else {
        "other".into()
    }
}

pub async fn save_upload(
    store: &ObjectStore,
    project_id: Uuid,
    original_name: &str,
    data: &Bytes,
    mime: &str,
) -> AppResult<String> {
    let ext = std::path::Path::new(original_name)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("bin");
    let key = format!("{}/{}.{}", project_id, Uuid::new_v4(), ext);
    store.put(&key, data.clone(), mime).await?;
    Ok(key)
}
