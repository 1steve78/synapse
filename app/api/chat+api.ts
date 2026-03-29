import { ExpoRequest } from 'expo-router/server';

export async function POST(req: ExpoRequest) {
  try {
    const body = await req.json();
    const { messages, context } = body;
    
    // Check Nvidia configuration
    const apiKey = process.env.NVIDIA_API_KEY;
    
    if (!apiKey || apiKey === 'your-nvidia-api-key') {
      // Mock Response
      return Response.json({ 
        role: 'assistant', 
        content: `[MOCK AI] Syn here. I've received your stats: you have ${messages.length} message(s). I highly recommend configuring your NVIDIA_API_KEY in the .env file if you want real tracking advice, otherwise keep up the hustle!`
      });
    }

    const nvidiaReq = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'meta/llama-3.3-70b-instruct', // Using NVIDIA's free compute for Llama 3.3 70B
        temperature: 0.7,
        max_tokens: 1024,
        messages: [
          { role: 'system', content: context },
          ...messages
        ]
      })
    });

    const data = await nvidiaReq.json();
    
    if(data.error) {
       return Response.json({ error: data.error.message || "Failed to fetch from NVIDIA NIM" }, { status: 500 });
    }
    
    return Response.json(data.choices[0].message);

  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
