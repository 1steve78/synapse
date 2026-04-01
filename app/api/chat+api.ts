import { ExpoRequest } from 'expo-router/server';

const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODEL = 'meta/llama-3.3-70b-instruct';

export async function POST(req: ExpoRequest) {
  try {
    const body = await req.json();
    const { messages, context } = body;

    if (!Array.isArray(messages) || !context) {
      return Response.json({ error: 'Invalid request body. Expected { messages, context }.' }, { status: 400 });
    }

    const apiKey = process.env.NVIDIA_API_KEY;

    if (!apiKey || apiKey === 'your-nvidia-api-key') {
      // Mock response when no key is configured (dev convenience)
      console.log('[chat+api] No NVIDIA_API_KEY – returning mock response.');
      return Response.json({
        role: 'assistant',
        content: `[MOCK AI] Syn here. I've received your stats: you have ${messages.length} message(s). Configure NVIDIA_API_KEY in your .env to enable real AI coaching.`,
      });
    }

    console.log(`[chat+api] Proxying ${messages.length} message(s) to NVIDIA NIM.`);

    const nvidiaRes = await fetch(NVIDIA_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: NVIDIA_MODEL,
        temperature: 0.7,
        max_tokens: 1024,
        messages: [{ role: 'system', content: context }, ...messages],
      }),
    });

    if (!nvidiaRes.ok) {
      const errText = await nvidiaRes.text();
      console.error(`[chat+api] NVIDIA error ${nvidiaRes.status}:`, errText.slice(0, 300));
      return Response.json(
        { error: `NVIDIA NIM returned ${nvidiaRes.status}. Please try again.` },
        { status: 502 },
      );
    }

    const data = await nvidiaRes.json();

    if (data.error) {
      console.error('[chat+api] NVIDIA payload error:', data.error);
      return Response.json({ error: data.error.message ?? 'Failed to get response from NVIDIA NIM.' }, { status: 500 });
    }

    const message = data.choices?.[0]?.message;
    if (!message) {
      return Response.json({ error: 'Empty response from NVIDIA NIM.' }, { status: 500 });
    }

    return Response.json(message);
  } catch (err: any) {
    console.error('[chat+api] Unhandled error:', err?.message ?? err);
    return Response.json({ error: err?.message ?? 'Internal server error.' }, { status: 500 });
  }
}
