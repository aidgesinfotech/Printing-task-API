const axios = require('axios');
const {
  DESIGN_GENERATE_SYSTEM_PROMPT,
  extractJsonFromModelText
} = require('./aiDesignSchemaService');

const DEFAULT_ENDPOINTS = {
  openai: 'https://api.openai.com/v1/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
  google_gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions'
};

const DEFAULT_MODELS = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-haiku-latest',
  google_gemini: 'gemini-2.0-flash',
  mistral: 'mistral-small-latest',
  groq: 'llama-3.3-70b-versatile'
};

function buildUserPrompt({ prompt, canvas }) {
  return `Canvas: ${canvas.widthPx}x${canvas.heightPx}px, bleed ${canvas.bleedPx}px, safe margin ${canvas.safeMarginPx}px.
Category: ${canvas.categoryName || 'print design'}.
Customer request: ${prompt}`;
}

async function callOpenAiCompatible({
  credential,
  messages,
  maxTokens = 2500,
  temperature = 0.4,
  jsonMode = false
}) {
  const url =
    credential.baseUrl ||
    DEFAULT_ENDPOINTS[credential.providerCode] ||
    DEFAULT_ENDPOINTS.openai;

  const model = credential.model || DEFAULT_MODELS[credential.providerCode] || DEFAULT_MODELS.openai;

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${credential.apiKey}`
  };
  if (credential.orgId) headers['OpenAI-Organization'] = credential.orgId;

  const body = {
    model,
    temperature,
    max_tokens: maxTokens,
    messages
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const started = Date.now();
  const res = await axios.post(url, body, { headers, timeout: 90000 });

  const choice = res.data?.choices?.[0];
  const content = choice?.message?.content || '';
  const usage = res.data?.usage || {};

  return {
    content,
    latencyMs: Date.now() - started,
    tokensIn: usage.prompt_tokens || null,
    tokensOut: usage.completion_tokens || null
  };
}

async function callAnthropic({ credential, systemPrompt, userPrompt, maxTokens = 2500 }) {
  const url = credential.baseUrl || DEFAULT_ENDPOINTS.anthropic;
  const model = credential.model || DEFAULT_MODELS.anthropic;
  const started = Date.now();
  const res = await axios.post(
    url,
    {
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': credential.apiKey,
        'anthropic-version': '2023-06-01'
      },
      timeout: 90000
    }
  );
  const block = res.data?.content?.find((b) => b.type === 'text');
  const usage = res.data?.usage || {};
  return {
    content: block?.text || '',
    latencyMs: Date.now() - started,
    tokensIn: usage.input_tokens || null,
    tokensOut: usage.output_tokens || null
  };
}

async function callProvider(credential, messages, jsonMode = false) {
  if (credential.providerCode === 'anthropic') {
    const system = messages.find((m) => m.role === 'system')?.content || DESIGN_GENERATE_SYSTEM_PROMPT;
    const userParts = messages.filter((m) => m.role === 'user').map((m) => m.content);
    return callAnthropic({
      credential,
      systemPrompt: system,
      userPrompt: userParts.join('\n\n')
    });
  }
  return callOpenAiCompatible({ credential, messages, jsonMode });
}

const CHAT_SYSTEM_PROMPT = `You are PRINTINGTASK AI — a professional print-design assistant inside a canvas editor.
Help with layout ideas, colors, fonts, copy, print DPI/bleed/safe margins, and product mockups.
Keep answers concise and actionable. When the user wants a full canvas layout generated, tell them to describe the design clearly (e.g. "create a modern bakery flyer with orange theme").`;

async function chatCompletion(credential, { messages, canvas }) {
  const context = canvas
    ? `Current canvas: ${canvas.widthPx}x${canvas.heightPx}px, category "${canvas.categoryName || 'print'}", bleed ${canvas.bleedPx}px, safe margin ${canvas.safeMarginPx}px.`
    : '';
  const systemContent = context ? `${CHAT_SYSTEM_PROMPT}\n\n${context}` : CHAT_SYSTEM_PROMPT;
  const apiMessages = [
    { role: 'system', content: systemContent },
    ...messages.filter((m) => m.role === 'user' || m.role === 'assistant')
  ];
  if (credential.providerCode === 'anthropic') {
    const userParts = apiMessages.filter((m) => m.role !== 'system').map((m) => `${m.role}: ${m.content}`);
    return callAnthropic({
      credential,
      systemPrompt: systemContent,
      userPrompt: userParts.join('\n\n'),
      maxTokens: 1200
    });
  }
  return callOpenAiCompatible({
    credential,
    messages: apiMessages,
    maxTokens: 1200,
    temperature: 0.55,
    jsonMode: false
  });
}

async function generateDesignJson(credential, { prompt, canvas }) {
  const messages = [
    { role: 'system', content: DESIGN_GENERATE_SYSTEM_PROMPT },
    { role: 'user', content: buildUserPrompt({ prompt, canvas }) }
  ];

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await callProvider(credential, messages, true);
      const parsed = extractJsonFromModelText(result.content);
      return { ...result, design: parsed };
    } catch (e) {
      lastError = e;
      if (attempt === 0) {
        messages.push({
          role: 'user',
          content: 'Your last reply was invalid. Return ONLY minified valid JSON matching the schema.'
        });
      }
    }
  }
  throw lastError;
}

function buildModelsUrl(credential) {
  const base = credential.baseUrl || DEFAULT_ENDPOINTS[credential.providerCode] || DEFAULT_ENDPOINTS.openai;
  if (/\/chat\/completions\/?$/i.test(base)) {
    return base.replace(/\/chat\/completions\/?$/i, '/models');
  }
  return String(base).replace(/\/$/, '') + '/models';
}

function mapProviderTestError(e) {
  const status = e?.response?.status;
  const apiMsg = e?.response?.data?.error?.message || e?.response?.data?.message;
  if (status === 401) return 'Invalid API key (unauthorized)';
  if (status === 403) return apiMsg || 'API key rejected or insufficient permissions';
  if (status === 429) return null;
  if (apiMsg) return apiMsg;
  return e?.message || 'Connection test failed';
}

async function testOpenAiCompatible(credential) {
  const headers = {
    Authorization: `Bearer ${credential.apiKey}`,
    'Content-Type': 'application/json'
  };
  if (credential.orgId) headers['OpenAI-Organization'] = credential.orgId;

  const modelsUrl = buildModelsUrl(credential);
  const started = Date.now();
  try {
    await axios.get(modelsUrl, { headers, timeout: 20000 });
    return {
      ok: true,
      method: 'models',
      latencyMs: Date.now() - started,
      message: 'API key is valid'
    };
  } catch (e) {
    if (e?.response?.status === 429) {
      return {
        ok: true,
        method: 'models',
        latencyMs: Date.now() - started,
        message: 'API key is valid (rate limited right now)'
      };
    }
    const mapped = mapProviderTestError(e);
    if (mapped && e?.response?.status !== 404) {
      throw new Error(mapped);
    }
  }

  const result = await callOpenAiCompatible({
    credential,
    messages: [{ role: 'user', content: 'Reply with OK only.' }],
    maxTokens: 5,
    temperature: 0
  });
  return {
    ok: true,
    method: 'chat',
    latencyMs: result.latencyMs,
    message: 'API key is valid and can complete requests',
    model: credential.model
  };
}

async function testAnthropicCredential(credential) {
  const started = Date.now();
  await callAnthropic({
    credential,
    systemPrompt: 'You are a test assistant.',
    userPrompt: 'Reply OK',
    maxTokens: 5
  });
  return {
    ok: true,
    method: 'message',
    latencyMs: Date.now() - started,
    message: 'API key is valid',
    model: credential.model
  };
}

async function testCredentialConnection(credential) {
  if (!credential?.apiKey) {
    throw new Error('API key is empty or could not be decrypted');
  }
  if (credential.providerCode === 'anthropic') {
    return testAnthropicCredential(credential);
  }
  return testOpenAiCompatible(credential);
}

module.exports = {
  generateDesignJson,
  chatCompletion,
  testCredentialConnection,
  CHAT_SYSTEM_PROMPT,
  DEFAULT_ENDPOINTS,
  DEFAULT_MODELS
};
