import path from 'node:path'

export const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'] as const
export type Layer = (typeof LAYERS)[number]

const SLICED_LAYERS: ReadonlySet<Layer> = new Set(['pages', 'widgets', 'features', 'entities'])

export const isLayer = (name: string | undefined): name is Layer =>
  name !== undefined && (LAYERS as readonly string[]).includes(name)

export const isSliced = (layer: Layer): boolean => SLICED_LAYERS.has(layer)

export const isAbove = (to: Layer, from: Layer): boolean =>
  LAYERS.indexOf(to) < LAYERS.indexOf(from)

export interface FsdSettings {
  root: string
  alias: string
}

const readString = (source: unknown, key: string, fallback: string): string => {
  if (typeof source !== 'object' || source === null) return fallback
  const value: unknown = Reflect.get(source, key)
  return typeof value === 'string' ? value : fallback
}

export const readSettings = ({ fsd }: Readonly<Record<string, unknown>>): FsdSettings => ({
  root: readString(fsd, 'root', 'src'),
  alias: readString(fsd, 'alias', '@'),
})

export type FsdPath = readonly string[]

const toPosix = (file: string): string => file.replaceAll('\\', '/')

export const findRoot = (file: string, { root }: FsdSettings): string | null => {
  const marker = `/${root}/`
  const index = toPosix(file).lastIndexOf(marker)
  return index === -1 ? null : toPosix(file).slice(0, index + marker.length - 1)
}

export const locateFile = (file: string, settings: FsdSettings): FsdPath | null => {
  const root = findRoot(file, settings)
  return root === null
    ? null
    : toPosix(file)
        .slice(root.length + 1)
        .split('/')
}

export interface ResolvedImport {
  path: FsdPath
  isRelative: boolean
}

export const resolveImport = (
  source: string,
  file: string,
  settings: FsdSettings,
): ResolvedImport | null => {
  const aliasPrefix = `${settings.alias}/`
  if (source.startsWith(aliasPrefix)) {
    return { path: source.slice(aliasPrefix.length).split('/'), isRelative: false }
  }
  if (!source.startsWith('.')) return null
  const target = path.posix.resolve(path.posix.dirname(toPosix(file)), source)
  const located = locateFile(target, settings)
  return located === null ? null : { path: located, isRelative: true }
}

export const layerOf = ([layer]: FsdPath): Layer | null => (isLayer(layer) ? layer : null)

export const unitOf = (location: FsdPath): string | null => {
  const layer = layerOf(location)
  if (layer === null) return null
  return layer === 'app' ? layer : `${layer}/${stripExtension(location[1] ?? '')}`
}

export const stripExtension = (name: string): string => name.replace(/\.(d\.ts|[cm]?[jt]sx?)$/, '')
