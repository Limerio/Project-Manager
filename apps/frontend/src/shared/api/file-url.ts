import { getToken } from '@/shared/auth'

import type { paths } from './generated/schema'

type PathParams = Record<string, string>

interface FileEndpoint<Params extends PathParams> {
  get: {
    parameters: { path: Params }
    responses: { 200: { content: { 'application/octet-stream': Blob } } }
  }
}

type FilePath = {
  [Path in keyof paths]: paths[Path] extends FileEndpoint<infer _Params extends PathParams>
    ? Path
    : never
}[keyof paths]

type FileParams<Path extends FilePath> =
  paths[Path] extends FileEndpoint<infer Params extends PathParams> ? Params : never

export const filePath = <Path extends FilePath>(path: Path, params: FileParams<Path>): string =>
  Object.entries<string>(params).reduce<string>(
    (url, [name, value]) => url.replace(`{${name}}`, encodeURIComponent(value)),
    path,
  )

export const withToken = (path: string): string => {
  if (!path.startsWith('/api/') || path.includes('token=')) return path
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}token=${encodeURIComponent(getToken() ?? '')}`
}
