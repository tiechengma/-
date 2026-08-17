import Anthropic, { APIError, AuthenticationError } from '@anthropic-ai/sdk';
import { translate, getLang } from '../i18n';
import type { ReceiptResult, Category } from '../types';
import type { Base64Input } from './files';

const KEY_STORAGE = 'huaxiao_api_key';
const MODEL_STORAGE = 'huaxiao_model';

export const DEFAULT_MODEL = 'claude-opus-5';
export const CHEAP_MODEL = 'claude-haiku-4-5';

export function getApiKey(): string {
  return localStorage.getItem(KEY_STORAGE) ?? '';
}

export function setApiKey(key: string): void {
  if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
  else localStorage.removeItem(KEY_STORAGE);
}

export function hasApiKey(): boolean {
  return !!getApiKey();
}

export function getModel(): string {
  return localStorage.getItem(MODEL_STORAGE) || DEFAULT_MODEL;
}

export function setModel(model: string): void {
  localStorage.setItem(MODEL_STORAGE, model);
}

const JSON_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['expense', 'income'] },
    amount: { type: 'number', description: 'total amount as a positive number' },
    date: { type: 'string', description: 'transaction date in YYYY-MM-DD format' },
    merchant: { type: 'string' },
    categoryId: { type: 'string', description: 'must match one of the category ids listed' },
    notes: { type: 'string' },
  },
  required: ['kind', 'amount', 'merchant', 'categoryId'],
  additionalProperties: false,
} as const;

export async function analyzeReceipt(input: Base64Input, categories: Category[]): Promise<ReceiptResult> {
  const key = getApiKey();
  if (!key) throw new Error(translate(getLang(), 'err.noKey'));

  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });

  const isPdf = input.mime === 'application/pdf';
  const block = isPdf
    ? ({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: input.base64 },
      } as const)
    : ({
        type: 'image',
        source: {
          type: 'base64',
          media_type: input.mime as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
          data: input.base64,
        },
      } as const);

  const catList = categories
    .map((c) => `- ${c.id}（${c.emoji} ${c.name} / ${c.nameEn}，kind: ${c.kind}）`)
    .join('\n');

  const system = [
    '你是一个收据分析助手。请阅读用户上传的收据，判断它是支出还是收入，并提取金额、日期、商家与分类。',
    '可用分类 id 列表（categoryId 必须从下面选一个）：',
    catList,
    '规则：金额提取为纯数字（正数）；日期格式为 YYYY-MM-DD；若无法确定日期则用空字符串。',
  ].join('\n');

  const response = await client.messages.create({
    model: getModel(),
    max_tokens: 4096,
    system,
    messages: [
      {
        role: 'user',
        content: [block, { type: 'text', text: '请分析这张收据。' }],
      },
    ],
    output_config: {
      format: {
        type: 'json_schema',
        schema: JSON_SCHEMA,
      },
    },
  }).catch((e) => {
    if (e instanceof AuthenticationError) {
      throw new Error(translate(getLang(), 'err.invalidKey'));
    }
    if (e instanceof APIError) {
      throw new Error(translate(getLang(), 'err.apiFail'));
    }
    throw e;
  });

  if (response.stop_reason === 'refusal') {
    throw new Error(translate(getLang(), 'err.unrecognized'));
  }

  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { text: string }).text)
    .join('')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(translate(getLang(), 'err.unrecognized'));
  }

  const obj = parsed as Partial<ReceiptResult>;
  if (!obj || typeof obj.amount !== 'number' || (obj.kind !== 'expense' && obj.kind !== 'income')) {
    throw new Error(translate(getLang(), 'err.unrecognized'));
  }

  const kind = obj.kind;
  const categoryExists = categories.some((c) => c.id === obj.categoryId);

  return {
    kind,
    amount: obj.amount,
    date: obj.date && /^\d{4}-\d{2}-\d{2}$/.test(obj.date) ? obj.date : new Date().toISOString().slice(0, 10),
    merchant: obj.merchant ?? '',
    categoryId: categoryExists ? (obj.categoryId as string) : kind === 'income' ? 'other_income' : 'other',
    notes: obj.notes ?? '',
  };
}
