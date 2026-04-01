/**
 * lib/api.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Centralised API helpers for Synapse.
 *
 * ARCHITECTURE
 * ────────────
 * The AI Coach feature uses an Expo Router API route (`app/api/chat+api.ts`)
 * as a thin server-side proxy to NVIDIA NIM.  This only works while the Metro
 * dev server is running.  In a production APK (EAS build / standalone) there
 * is NO dev server, so the app calls NVIDIA directly from the client using
 * the `EXPO_PUBLIC_NVIDIA_API_KEY` env var instead.
 *
 * Resolution order for the chat endpoint:
 *   1. Dev build  → use hostUri from expo-constants  (Metro proxy)
 *   2. Prod build → call NVIDIA NIM API directly
 *
 * ENVIRONMENT VARIABLES
 * ─────────────────────
 * EXPO_PUBLIC_SUPABASE_URL        – always required (public)
 * EXPO_PUBLIC_SUPABASE_ANON_KEY   – always required (public)
 * EXPO_PUBLIC_NVIDIA_API_KEY      – required for prod AI features
 *                                   (prefix EXPO_PUBLIC_ so it's inlined at
 *                                    build time by Expo; rotate if leaked)
 * EXPO_PUBLIC_API_BASE_URL        – optional: override the base API URL
 *                                   e.g. https://your-ngrok.ngrok.io
 *                                   or http://192.168.1.42:8081
 *                                   Falls back to auto-detection when empty.
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

// ─── Environment ─────────────────────────────────────────────────────────────

/** The Supabase project URL (HTTPS – always safe to use). */
export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co';

/** The Supabase anon key. */
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder-anon-key';

/**
 * NVIDIA NIM API key – baked into the binary at build time via
 * `EXPO_PUBLIC_NVIDIA_API_KEY`.  Used only in production (direct client calls).
 */
export const NVIDIA_API_KEY =
  process.env.EXPO_PUBLIC_NVIDIA_API_KEY ?? '';

/**
 * NVIDIA chat completions endpoint.
 * Used when calling NVIDIA directly from the client (production builds).
 */
export const NVIDIA_CHAT_URL =
  'https://integrate.api.nvidia.com/v1/chat/completions';

/** The AI model used across the app. */
export const NVIDIA_MODEL = 'meta/llama-3.3-70b-instruct';

// ─── Dev-server base URL detection ───────────────────────────────────────────

/**
 * Returns the Metro dev-server base URL when one is available (development
 * builds running against a live Metro server), or `null` for production APKs.
 *
 * Priority:
 *   1. `EXPO_PUBLIC_API_BASE_URL` env var  (manual override / ngrok)
 *   2. `Constants.expoConfig.hostUri`      (auto-detected by Expo)
 *   3. `null`                              (production – no server)
 */
export function getDevServerBaseUrl(): string | null {
  // 1. Manual override (e.g. ngrok or LAN IP set at build time / .env)
  const override = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (override && override.trim().length > 0) {
    const base = override.trim().replace(/\/$/, '');
    console.log('[API] Using manual API base URL:', base);
    return base;
  }

  // 2. Auto-detected Metro host (only present in dev clients)
  const hostUri = Constants?.expoConfig?.hostUri as string | undefined;
  if (hostUri) {
    const base = `http://${hostUri}`;
    console.log('[API] Using Metro dev-server base URL:', base);
    return base;
  }

  // 3. Production – caller must use direct NVIDIA client call
  console.log('[API] No dev server detected – production mode.');
  return null;
}

/**
 * Returns the full URL for the Expo Router `/api/chat` route if a dev server
 * is available, otherwise returns `null` (caller should use NVIDIA directly).
 */
export function getChatApiUrl(): string | null {
  const base = getDevServerBaseUrl();
  if (base) return `${base}/api/chat`;
  // Web always uses a relative path (SSR / web export)
  if (Platform.OS === 'web') return '/api/chat';
  return null;
}

// ─── isProductionBuild ───────────────────────────────────────────────────────

/**
 * `true` when running in a standalone / EAS-built APK/IPA with no Metro
 * dev server. `false` during `expo start` development sessions.
 */
export function isProductionBuild(): boolean {
  return getChatApiUrl() === null;
}

// ─── Typed fetch wrapper ──────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number | null;
}

/**
 * Minimal fetch wrapper that logs the full request URL, and returns a
 * normalised `{ data, error, status }` object instead of throwing.
 *
 * Pass `signal` from an `AbortController` to support cancellation.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  console.log(`[API] ${options.method ?? 'GET'} ${url}`);

  // 30-second timeout – prevents infinite loading on slow/unresponsive networks
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    const status = res.status;

    let data: T | null = null;
    let error: string | null = null;

    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const json = await res.json();
      if (!res.ok) {
        error = json?.error ?? json?.message ?? `HTTP ${status}`;
        console.warn(`[API] Error response (${status}):`, json);
      } else {
        data = json as T;
        console.log(`[API] Success (${status}):`, json);
      }
    } else {
      const text = await res.text();
      if (!res.ok) {
        error = `HTTP ${status}: ${text.slice(0, 200)}`;
        console.warn(`[API] Non-JSON error response (${status}):`, text.slice(0, 200));
      }
    }

    return { data, error, status };
  } catch (err: any) {
    clearTimeout(timeoutId);
    // Network-level failure (no connectivity, DNS, TLS, AbortError timeout, etc.)
    const isTimeout = err?.name === 'AbortError';
    const message: string = isTimeout
      ? 'The request timed out. Please try again.'
      : (err?.message ?? 'Network request failed – check your connection.');
    console.error('[API] Network error:', {
      message: err?.message,
      name: err?.name,
      url,
    });
    return { data: null, error: message, status: null };
  }
}

// ─── Friendly error messages ──────────────────────────────────────────────────

/**
 * Maps raw network / API error strings to user-friendly messages.
 */
export function friendlyError(raw: string | null | undefined): string {
  if (!raw) return 'Something went wrong. Please try again.';
  const lower = raw.toLowerCase();
  if (lower.includes('network request failed') || lower.includes('failed to fetch')) {
    return 'Unable to reach the server. Check your internet connection and try again.';
  }
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'The request timed out. Please try again.';
  }
  if (lower.includes('unauthorized') || lower.includes('401')) {
    return 'Authentication failed. Please sign in again.';
  }
  if (lower.includes('forbidden') || lower.includes('403')) {
    return "You don't have permission to do that.";
  }
  if (lower.includes('not found') || lower.includes('404')) {
    return 'The requested resource was not found.';
  }
  if (lower.includes('500') || lower.includes('internal server')) {
    return 'Server error. Please try again later.';
  }
  return raw;
}
