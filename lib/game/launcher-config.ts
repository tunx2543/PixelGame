export const DEFAULT_LOCAL_ORIGIN = 'http://localhost:3000'

export type LauncherTargetMode = 'aistudio'

export function normalizeAppOrigin(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return ''
    }
    return parsed.origin
  } catch {
    return ''
  }
}

export function getConfiguredAppUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const browserOrigin = normalizeAppOrigin(window.location.origin)
    if (browserOrigin) return browserOrigin
  }
  const envUrl =
    (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_APP_URL) ||
    (typeof process !== 'undefined' && process.env?.APP_URL) ||
    ''
  return normalizeAppOrigin(envUrl) || DEFAULT_LOCAL_ORIGIN
}

export function getAppHostLabel(targetUrl: string = getConfiguredAppUrl()): string {
  const normalized = normalizeAppOrigin(targetUrl)
  if (!normalized) return 'localhost:3000'
  try {
    return new URL(normalized).host
  } catch {
    return 'localhost:3000'
  }
}

export function resolveAppTargetUrl(
  baseUrl: string = getConfiguredAppUrl(),
  options?: { autostart?: boolean },
): string {
  const origin = normalizeAppOrigin(baseUrl) || DEFAULT_LOCAL_ORIGIN
  if (options?.autostart) {
    return `${origin}/?autostart=1`
  }
  return origin
}
