const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

/**
 * Resolve an API path against VITE_API_BASE_URL in production builds
 * while preserving relative /api paths for the Vite dev proxy locally.
 */
export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return RAW_API_BASE_URL ? `${RAW_API_BASE_URL}${normalizedPath}` : normalizedPath
}
