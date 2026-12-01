import type { QueryClient } from '@tanstack/react-query'

import { projectQueries, type ProjectBoard, type Task } from '@/shared/api'

export const updateBoard = (
  queryClient: QueryClient,
  projectId: string,
  update: (board: ProjectBoard) => ProjectBoard,
): void => {
  queryClient.setQueryData<ProjectBoard>(projectQueries.board(projectId).queryKey, (board) =>
    board === undefined ? board : update(board),
  )
}

export const upsertTask = (queryClient: QueryClient, projectId: string, task: Task): void =>
  updateBoard(queryClient, projectId, (board) => ({
    ...board,
    tasks: board.tasks.some(({ id }) => id === task.id)
      ? board.tasks.map((current) => (current.id === task.id ? task : current))
      : [...board.tasks, task],
  }))

export const removeTask = (queryClient: QueryClient, projectId: string, taskId: string): void =>
  updateBoard(queryClient, projectId, (board) => ({
    ...board,
    tasks: board.tasks.filter(({ id }) => id !== taskId),
  }))
