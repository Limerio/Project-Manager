export interface User {
  id: string
  email: string
  name: string
  created_at: string
}

export interface Project {
  id: string
  name: string
  slug: string
  created_at: string
}

export interface ProjectRepo {
  id: string
  project_id: string
  name: string
  kind: 'github' | 'local' | string
  github_repo: string | null
  local_path: string | null
  created_at: string
  has_token: boolean
}

export interface BoardColumn {
  id: string
  project_id: string
  name: string
  position: number
  created_at: string
}

export interface Feature {
  id: string
  project_id: string
  name: string
  description: string
  color: string
  created_at: string
}

export interface SpecCriterion {
  id: string
  text: string
  done: boolean
}

export interface TaskSpec {
  goal: string
  criteria: SpecCriterion[]
  details: string
}

export interface Task {
  id: string
  project_id: string
  column_id: string
  feature_ids: string[]
  assignee_id: string | null
  sprint_id: string | null
  title: string
  description: string
  spec: TaskSpec
  position: number
  priority: string
  task_number: number
  created_at: string
  updated_at: string
}

export interface SprintObjective {
  id: string
  sprint_id: string
  title: string
  done: boolean
  position: number
  created_at: string
}

export interface SprintDetail {
  id: string
  project_id: string
  name: string
  goal: string
  status: 'planned' | 'active' | 'completed' | string
  starts_on: string | null
  ends_on: string | null
  started_at: string | null
  ended_at: string | null
  created_at: string
  objectives: SprintObjective[]
}

export interface RoadmapItem {
  id: string
  project_id: string
  title: string
  description: string
  status: 'planned' | 'in_progress' | 'done' | string
  starts_on: string | null
  ends_on: string | null
  color: string
  position: number
  sprint_id: string | null
  created_at: string
}

export interface ProjectMember {
  user_id: string
  email: string
  name: string
  role: string
}

export interface ProjectBoard {
  project: Project
  columns: BoardColumn[]
  tasks: Task[]
  features: Feature[]
  members: ProjectMember[]
}

export interface TaskMockup {
  id: string
  task_id: string
  kind: 'html' | 'iframe' | 'file'
  title: string
  url: string | null
  file_path: string | null
  mime: string | null
  created_at: string
}

export interface Commit {
  id: string
  project_id: string
  repo_id: string
  sha: string
  message: string
  author: string
  committed_at: string | null
  source: string
  html_url: string | null
  repo_name: string
}

export interface DocFolder {
  id: string
  project_id: string
  parent_id: string | null
  name: string
  created_at: string
}

export interface Document {
  id: string
  project_id: string
  folder_id: string | null
  name: string
  mime: string
  file_path: string
  kind: string
  pinned: boolean
  created_at: string
}

export interface DocumentAttachment {
  id: string
  document_id: string
  name: string
  mime: string
  file_path: string
  created_at: string
}

export type WsEvent = {
  type: string
  [key: string]: unknown
}
