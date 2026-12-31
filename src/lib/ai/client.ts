/**
 * Provider-agnostic AI client using OpenAI-compatible API
 * Works with OpenAI, Anthropic (via proxy), Groq, OpenRouter, Gemini, Workers AI, etc.
 * Configured via AI_BASE_URL, AI_API_KEY, AI_MODEL environment variables
 */

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIResponseFormat {
  type: 'json_schema';
  json_schema?: {
    name: string;
    schema: object;
    strict: boolean;
  };
  strict?: boolean;
  schema?: object;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  response_format?: AIResponseFormat;
  temperature?: number;
  max_tokens?: number;
  model?: string;
}

export interface AICompletionResponse {
  choices: Array<{
    message: {
      content: string;
      role: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface AIEnv {
  AI_BASE_URL: string;
  AI_API_KEY: string;
  AI_MODEL: string;
}

// Shape of the Cloudflare Workers AI binding used by callWorkersAI.
export interface WorkersAI {
  run: (model: string, options: Record<string, unknown>) => Promise<unknown>;
}

/**
 * Call AI provider with OpenAI-compatible chat completions API
 * Supports: OpenAI, Groq, OpenRouter, Together, DeepSeek, etc.
 * For Anthropic: use a proxy like anthropic-proxy or configure AI_BASE_URL to a compatible endpoint
 * For Workers AI: use a different client (see callWorkersAI below)
 */
export async function callAI(
  env: AIEnv,
  options: AICompletionOptions
): Promise<AICompletionResponse> {
  // F-05: Enforce HTTPS on AI_BASE_URL to prevent plaintext PII/credential
  // transmission to the AI provider. Refuse to connect over http://.
  const baseUrl = env.AI_BASE_URL.replace(/\/+$/, '');
  if (!/^https:/i.test(baseUrl)) {
    throw new Error('AI_BASE_URL must use https:// to protect PII and credentials in transit.');
  }
  const url = `${baseUrl}/chat/completions`;
  const model = options.model || env.AI_MODEL;
  
  const body = {
    model,
    messages: options.messages,
    temperature: options.temperature ?? 0.1,
    max_tokens: options.max_tokens ?? 3000,
    response_format: options.response_format,
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.AI_API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  
  if (!response.ok) {
    console.error(`AI provider error (${response.status})`);
    throw new Error('AI tailoring service is temporarily unavailable. Please try again.');
  }
  
  return response.json();
}

/**
 * Call Cloudflare Workers AI (different API format)
 */
export async function callWorkersAI(
  env: { AI: WorkersAI },
  options: AICompletionOptions
): Promise<AICompletionResponse> {
  // Workers AI uses a different API format
  const model = options.model || '@cf/meta/llama-3.1-8b-instruct';
  
  const response = await env.AI.run(model, {
    messages: options.messages,
    response_format: options.response_format,
    temperature: options.temperature ?? 0.1,
    max_tokens: options.max_tokens ?? 3000,
  });
  
  // Convert Workers AI response to OpenAI-compatible format
  return {
    choices: [{
      message: {
        content: typeof response === 'string' ? response : JSON.stringify(response),
        role: 'assistant',
      },
      finish_reason: 'stop',
    }],
    usage: {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
    },
  };
}

/**
 * Auto-detect and call the appropriate AI provider
 * Priority: 1. AI_API_KEY set -> OpenAI-compatible
 *          2. Workers AI binding available -> Workers AI
 */
export async function callAIProvider(
  env: AIEnv & { AI?: WorkersAI },
  options: AICompletionOptions
): Promise<AICompletionResponse> {
  // Check if provider-agnostic config is available
  if (env.AI_API_KEY && env.AI_BASE_URL) {
    return callAI(env, options);
  }
  
  // Fall back to Workers AI if available
  if (env.AI) {
    return callWorkersAI({ AI: env.AI }, options);
  }
  
  throw new Error('No AI provider configured. Set AI_BASE_URL and AI_API_KEY, or provide Workers AI binding.');
}

/**
 * Parse and validate AI response against a Zod schema
 */
export async function parseAIResponse<T>(
  response: AICompletionResponse,
  schema: { parse: (data: unknown) => T }
): Promise<T> {
  const content = response.choices[0]?.message?.content;
  
  if (!content) {
    throw new Error('Empty response from AI provider');
  }
  
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Failed to parse AI response as JSON');
  }
  
  return schema.parse(parsed);
}
