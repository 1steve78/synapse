/**
 * lib/nvidia.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Direct NVIDIA NIM client – used in production builds (EAS APK/IPA) where
 * the Metro dev server is not available to proxy /api/chat requests.
 *
 * In development the Expo Router API route (`app/api/chat+api.ts`) acts as the
 * proxy; this file is the production equivalent that runs on the device.
 */

import { apiFetch, NVIDIA_API_KEY, NVIDIA_CHAT_URL, NVIDIA_MODEL } from './api';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatResult {
  content: string | null;
  error: string | null;
}

/**
 * Calls NVIDIA NIM directly from the client.
 *
 * Returns `{ content, error }` — error is non-null on any failure.
 * Falls back to a mock response when no API key is configured.
 */
export async function callNvidiaDirect(
  messages: ChatMessage[],
  systemPrompt: string,
): Promise<ChatResult> {
  if (!NVIDIA_API_KEY || NVIDIA_API_KEY === 'your-nvidia-api-key') {
    console.log('[NVIDIA] No API key – returning mock response.');
    return {
      content: `[MOCK AI] Syn here. Running in production without an NVIDIA key. Configure EXPO_PUBLIC_NVIDIA_API_KEY to enable real AI coaching.`,
      error: null,
    };
  }

  const { data, error } = await apiFetch<{ choices: { message: ChatMessage }[] }>(
    NVIDIA_CHAT_URL,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${NVIDIA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: NVIDIA_MODEL,
        temperature: 0.7,
        max_tokens: 1024,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
    },
  );

  if (error) {
    return { content: null, error };
  }

  const content = data?.choices?.[0]?.message?.content ?? null;
  if (!content) {
    return { content: null, error: 'Empty response from NVIDIA NIM.' };
  }

  return { content, error: null };
}
