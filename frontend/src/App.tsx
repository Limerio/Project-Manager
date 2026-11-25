import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { BoardPage } from './pages/Board'
import { DocumentsPage } from './pages/Documents'
import { Login, Register } from './pages/Login'
import { ProjectList } from './pages/ProjectList'
import { RoadmapPage } from './pages/Roadmap'
import { SettingsPage } from './pages/Settings'
import { SprintsPage } from './pages/Sprints'
import { SprintTasksPage } from './pages/SprintTasks'

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="muted" style={{ padding: '2rem' }}>Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/"
          element={
            <Protected>
              <ProjectList />
            </Protected>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <Protected>
              <BoardPage />
            </Protected>
          }
        />
        <Route
          path="/projects/:id/documents"
          element={
            <Protected>
              <DocumentsPage />
            </Protected>
          }
        />
        <Route
          path="/projects/:id/sprints"
          element={
            <Protected>
              <SprintsPage />
            </Protected>
          }
        />
        <Route
          path="/projects/:id/sprints/:sprintId/tasks"
          element={
            <Protected>
              <SprintTasksPage />
            </Protected>
          }
        />
        <Route
          path="/projects/:id/roadmap"
          element={
            <Protected>
              <RoadmapPage />
            </Protected>
          }
        />
        <Route
          path="/projects/:id/settings"
          element={
            <Protected>
              <SettingsPage />
            </Protected>
          }
        />
      </Routes>
    </AuthProvider>
  )
}
