# Project Manager

Project Manager is a multi-user Kanban app with task specs, mockups, GitHub commit links, and a document library. The pnpm workspace contains a React/Vite frontend, a Rust/Axum backend backed by PostgreSQL, and a package that generates TypeScript types from the backend’s OpenAPI contract.

## Start development

Use Node.js 24 or later and Docker. From the repository root, run:

```sh
pnpm install
cp -n .env.example .env
pnpm db:up
pnpm dev
```

Open http://localhost:5173. For service port conflicts and API contract details, see [README.md](README.md).

## Verify changes

Run `pnpm check` from the repository root to check formatting, lint, types, and tests. Oxlint reports frontend TypeScript diagnostics during linting. After changing the API contract, run `pnpm openapi` and include the updated contract and generated types.
