# Project-manager

Multi-user project manager with Kanban, feature specs, playable mockups, git commit linking, and a document library.

**Stack:** React (Vite) + Rust (Axum) + PostgreSQL + WebSockets

## Quick start

```bash
# 1. Postgres + RustFS
docker compose up -d

# 2. Backend
cp .env.example .env   # already fine for local
cd backend && cargo run

# 3. Frontend (another terminal)
cd frontend && npm install && npm run dev
```

Uploads go to **RustFS** (S3-compatible) on `:9000` (console `:9001`).

Open http://localhost:5173 — register an account, create a project, drag tasks on the board.

## Features

- **Kanban** — drag tasks between columns; live sync via WebSockets
- **Specs** — goal, acceptance criteria checklist, Markdown details per task
- **Mockups** — HTML previews, Figma/iframe embeds, image/PDF uploads
- **Git** — connect GitHub via OAuth; link repos/local paths; sync commits; auto-link `TASK-123` / `#123`
- **Documents** — store PDFs, Markdown, READMEs; pin and preview in-app
- **Multi-user** — invite members by email; shared realtime board

## API

Backend listens on `:8080`. Vite proxies `/api` and `/ws`.

## Environment

See [.env.example](.env.example).
