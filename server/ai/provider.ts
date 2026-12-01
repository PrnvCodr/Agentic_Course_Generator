import OpenAI from 'openai';
import { get_encoding } from 'tiktoken';
import type { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';
import type { ZodType } from 'zod';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function limit(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export const models = () => ({
  main: process.env.LLM_MODEL || 'openai/gpt-4.1-mini',
  fast: process.env.FAST_LLM_MODEL || 'openai/gpt-4o-mini',
});

export const aiEnabled = () => Boolean(process.env.AICREDITS_API_KEY?.trim());
let encoder: ReturnType<typeof get_encoding> | undefined;
export const tokenCount = (text: string) => (encoder ??= get_encoding('o200k_base')).encode(text, [], []).length;

export class RunBudget {
  remaining = limit('MAX_TOKENS_PER_RUN', 10000, 512, 32000);
  step = 0;
  usage = { input: 0, output: 0, estimated: false };

  next() {
    if (++this.step > limit('MAX_AGENT_STEPS', 8, 4, 16)) {
      throw new ApiError(422, 'step_budget', 'The agent reached its execution limit.');
    }
  }

  reserve(payload: unknown, requested: number, attempts: number) {
    const input = tokenCount(JSON.stringify(payload)) + 32;
    const output = Math.min(requested, Math.floor(this.remaining / attempts) - input);
    if (output < 64) throw new ApiError(422, 'token_budget', 'This request exceeds the AI token budget.');
    this.remaining -= attempts * (input + output);
    return { input, output };
  }
}

function upstreamError(error: unknown) {
  if (error instanceof ApiError) return error;
  if (error instanceof OpenAI.APIError) {
    if (error.status === 402) return new ApiError(503, 'insufficient_credits', 'Live AI credits are exhausted. The demo is still available.');
    if (error.status === 429) return new ApiError(429, 'ai_rate_limit', 'The AI provider is busy. Try again shortly.');
  }
  return new ApiError(502, 'ai_unavailable', 'The AI provider could not complete this request.');
}

type Options = {
  budget?: RunBudget;
  fast?: boolean;
  max?: number;
  signal?: AbortSignal;
  json?: boolean;
  stream?: boolean;
  tools?: ChatCompletionTool[];
  onDelta?: (text: string) => void;
};

let activeCalls = 0;

export function createProvider(client?: OpenAI) {
  return async function complete(messages: ChatCompletionMessageParam[], options: Options = {}) {
    if (!client && !aiEnabled()) throw new ApiError(503, 'ai_disabled', 'Live AI is currently unavailable.');
    const baseURL = process.env.AICREDITS_BASE_URL || 'https://api.aicredits.in/v1';
    if (!client && new URL(baseURL).origin !== 'https://api.aicredits.in') {
      throw new ApiError(503, 'ai_configuration', 'The AI gateway configuration is invalid.');
    }
    const retries = limit('AI_RETRIES', 0, 0, 1);
    const sdk = client ?? new OpenAI({
      apiKey: process.env.AICREDITS_API_KEY,
      baseURL,
      maxRetries: retries,
      timeout: limit('AI_TIMEOUT_MS', 25000, 1000, 60000),
    });
    const budget = options.budget ?? new RunBudget();
    const { input, output } = budget.reserve({ messages, tools: options.tools }, options.max ?? 1800, retries + 1);
    const body = {
      model: options.fast ? models().fast : models().main,
      messages,
      max_tokens: output,
      ...(options.json ? { response_format: { type: 'json_object' as const } } : {}),
      ...(options.tools ? { tools: options.tools } : {}),
    };
    if (activeCalls >= limit('AI_CONCURRENT_CALLS', 2, 1, 8)) {
      throw new ApiError(429, 'ai_busy', 'The AI is busy. Try again shortly.');
    }
    activeCalls++;
    try {
      if (options.onDelta || options.stream) {
        const stream = await sdk.chat.completions.create({ ...body, stream: true, stream_options: { include_usage: true } }, { signal: options.signal });
        let text = '';
        let reported = false;
        for await (const chunk of stream) {
          const finish = chunk.choices[0]?.finish_reason;
          if (finish === 'length' || finish === 'content_filter') throw new ApiError(502, 'ai_incomplete', 'The AI response was incomplete. Try a narrower request.');
          if (chunk.usage) {
            budget.usage.input += chunk.usage.prompt_tokens;
            budget.usage.output += chunk.usage.completion_tokens;
            reported = true;
          }
          const delta = chunk.choices[0]?.delta.content;
          if (delta) {
            text += delta;
            options.onDelta?.(delta);
          }
        }
        if (!reported) {
          budget.usage.input += input;
          budget.usage.output += tokenCount(text);
          budget.usage.estimated = true;
        }
        return { text, toolCalls: [] };
      }
      const result = await sdk.chat.completions.create(body, { signal: options.signal });
      const choice = result.choices[0];
      if (!choice || choice.finish_reason === 'length' || choice.finish_reason === 'content_filter') {
        throw new ApiError(502, 'ai_incomplete', 'The AI response was incomplete. Try a narrower request.');
      }
      const text = choice.message.content?.trim() || '';
      budget.usage.input += result.usage?.prompt_tokens ?? input;
      budget.usage.output += result.usage?.completion_tokens ?? tokenCount(text);
      budget.usage.estimated ||= !result.usage;
      return { text, toolCalls: choice.message.tool_calls ?? [] };
    } catch (error) {
      throw upstreamError(error);
    } finally {
      activeCalls--;
    }
  };
}

export const complete = createProvider();

export async function structured<T>(
  schema: ZodType<T>,
  messages: ChatCompletionMessageParam[],
  options: Options = {},
) {
  const { text } = await complete(messages, { ...options, json: true });
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    throw new ApiError(502, 'ai_invalid_output', 'The AI returned an invalid response. Try again.');
  }
}
