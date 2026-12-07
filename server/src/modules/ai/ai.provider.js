import { getEnv } from '../../config/env.js';

export async function callAiProvider({
  systemPrompt,
  messages,
  maxTokens,
  temperature = 0.25,
  fetchImpl = fetch,
  configOverride = null,
}) {
  const env = getEnv();
  const provider = (configOverride?.provider || env.aiProvider || 'openai_compatible').toLowerCase();
  const model = configOverride?.model || env.aiModel;
  const apiKey = configOverride?.apiKey ?? env.aiApiKey;
  const baseUrl = configOverride?.baseUrl || env.aiBaseUrl;
  const tokenCap = Math.min(maxTokens || env.aiMaxTokens, env.aiMaxTokens);

  if (!apiKey && provider !== 'ollama') {
    const err = new Error('AI_PROVIDER_UNCONFIGURED');
    err.code = 'AI_PROVIDER_UNCONFIGURED';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs);

  try {
    if (provider === 'anthropic') {
      const endpoint = `${baseUrl || 'https://api.anthropic.com/v1'}/messages`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: model || 'claude-3-5-haiku-latest',
          system: systemPrompt,
          max_tokens: tokenCap,
          temperature,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!res.ok) {
        throw new Error(`Anthropic HTTP ${res.status}`);
      }
      const data = await res.json();
      const text = data?.content?.[0]?.text?.trim();
      if (!text) throw new Error('Empty Anthropic response');
      return {
        content: text,
        provider: 'anthropic',
        model: data.model || model,
        usage: data.usage,
      };
    }

    if (provider === 'gemini') {
      const targetModel = model || 'gemini-2.0-flash';
      const root = baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
      const endpoint = `${root}/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          generationConfig: {
            maxOutputTokens: tokenCap,
            temperature,
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) throw new Error('Empty Gemini response');
      return {
        content: text,
        provider: 'gemini',
        model: targetModel,
        usage: data.usageMetadata,
      };
    }

    // Default: OpenAI-compatible (OpenAI, OpenRouter, Groq, Ollama, vLLM)
    const root = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const endpoint = `${root}/chat/completions`;
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        max_tokens: tokenCap,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Provider HTTP ${res.status}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Empty OpenAI-compatible response');
    return {
      content: text,
      provider,
      model: data.model || model,
      usage: data.usage,
    };
  } finally {
    clearTimeout(timer);
  }
}
