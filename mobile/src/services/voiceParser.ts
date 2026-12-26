/**
 * voiceParser.ts
 * PRD Section 8 `ParsedEntry` contract + local Roman Urdu/English parser.
 *
 * When the FastAPI AI service (`POST /api/v1/voice/parse`) is ready,
 * replace `parseTranscriptLocally()` calls with the HTTP adapter without
 * changing the Confirm screen UI.
 */
import { ApiConfig } from '@/constants/config';
import type { PlanFrequency } from '@/ledger-engine';
import { AuthStorage } from './authStorage';
import type { Customer } from './customerStorage';

export type VoiceIntent = 'credit_sale' | 'payment_received' | 'installment_plan' | 'unknown';

export interface ParsedField<T> {
  value: T | null;
  confidence: number;
}

export interface ParsedEntry {
  intent: VoiceIntent;
  customer_name: ParsedField<string>;
  total_amount: ParsedField<number>;
  advance_amount: ParsedField<number>;
  installment_count: ParsedField<number>;
  frequency: ParsedField<PlanFrequency>;
  first_due_date: ParsedField<string>;
  item_note: ParsedField<string>;
  transcript: string;
  language: 'roman_urdu' | 'urdu' | 'english';
  matchedCustomerIds: string[];
}

const WORD_NUMBERS: Record<string, number> = {
  ek: 1,
  aik: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  panch: 5,
  paanch: 5,
  five: 5,
  che: 6,
  chay: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  barah: 12,
  twelve: 12,
  pandrah: 15,
  fifteen: 15,
  bees: 20,
  twenty: 20,
  pachis: 25,
  pachees: 25,
  tees: 30,
  chalis: 40,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nawwe: 90,
  dedh: 1.5,
  dhai: 2.5,
};

function parseAmountToken(rawNum: string, unit?: string): number | null {
  const lower = rawNum.toLowerCase().trim();
  const base = /^\d+$/.test(lower) ? parseInt(lower, 10) : WORD_NUMBERS[lower];
  if (base === undefined || !Number.isFinite(base) || base <= 0) return null;

  const u = (unit ?? '').toLowerCase();
  let multiplier = 1;
  if (u === 'hazar' || u === 'hazaar' || u === 'thousand' || u === 'k') multiplier = 1000;
  else if (u === 'lakh' || u === 'lac') multiplier = 100000;
  else if (u === 'sau' || u === 'hundred') multiplier = 100;

  const value = Math.round(base * multiplier);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

const AMOUNT_REGEX =
  /\b(\d+|ek|aik|one|do|two|teen|three|char|chaar|four|panch|paanch|five|che|chay|six|saat|seven|aath|eight|nau|nine|das|ten|barah|twelve|pandrah|fifteen|bees|twenty|pachis|pachees|tees|chalis|pachas|saath|sattar|assi|nawwe|dedh|dhai)\s*(hazar|hazaar|thousand|lakh|lac|sau|hundred|k)?\b/gi;

const KNOWN_ITEMS = [
  'phone',
  'mobile',
  'fridge',
  'ac',
  'bike',
  'motor',
  'tv',
  'led',
  'washing machine',
  'kapra',
  'kapray',
  'saman',
  'saaman',
  'rashan',
  'dawai',
  'laptop',
  'battery',
  'solar',
];

function detectLanguage(text: string): 'roman_urdu' | 'urdu' | 'english' {
  if (/[\u0600-\u06FF]/.test(text)) return 'urdu';
  if (/\b(ko|ka|ki|ke|diya|diye|baqi|kist|kiston|wasool|udhaar|mahine|hafte)\b/i.test(text)) {
    return 'roman_urdu';
  }
  return 'english';
}

function matchCustomers(transcript: string, customers: readonly Customer[]): string[] {
  const lower = transcript.toLowerCase();
  const exactWordMatches: string[] = [];
  const partialMatches: string[] = [];

  for (const c of customers) {
    const full = c.name.trim().toLowerCase();
    if (!full) continue;
    if (lower.includes(full)) {
      exactWordMatches.push(c.id);
      continue;
    }
    const firstWord = full.split(/\s+/)[0];
    if (firstWord && firstWord.length >= 2) {
      const re = new RegExp(`\\b${firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(lower)) {
        partialMatches.push(c.id);
      }
    }
  }

  return exactWordMatches.length > 0 ? exactWordMatches : partialMatches;
}

/**
 * Pure local parser following PRD Section 8 rules:
 * - Converts number words ("bees hazar", "dhai lakh") to integer rupees
 * - Never invents missing fields (missing => { value: null, confidence: 0 })
 * - Flags ambiguous customer matches (< 0.7 confidence)
 */
export function parseTranscriptLocally(
  rawTranscript: string,
  customers: readonly Customer[],
): ParsedEntry {
  const transcript = rawTranscript.trim();
  const lower = transcript.toLowerCase();
  const language = detectLanguage(transcript);

  // 1. Intent
  const hasKist = /\b(kist|kiston|kistein|qist|installment|installments)\b/i.test(lower);
  const hasPayment = /\b(wasool|wasooli|ada|paid|payment|wapas|mile|jama|recieved|received)\b/i.test(lower);
  const hasSale = /\b(udhaar|udhar|diya|de diya|becha|credit|saman|saaman|phone|mobile|bike|fridge)\b/i.test(lower);

  let intent: VoiceIntent = 'unknown';
  if (hasKist) intent = 'installment_plan';
  else if (hasPayment && !hasSale) intent = 'payment_received';
  else if (hasSale) intent = 'credit_sale';

  // 2. Customer matching against real shop list
  const matchedCustomerIds = matchCustomers(transcript, customers);
  let customer_name: ParsedField<string> = { value: null, confidence: 0 };
  if (matchedCustomerIds.length === 1) {
    const found = customers.find((c) => c.id === matchedCustomerIds[0]);
    if (found) {
      customer_name = { value: found.name, confidence: 0.93 };
    }
  } else if (matchedCustomerIds.length >= 2) {
    const first = customers.find((c) => c.id === matchedCustomerIds[0]);
    customer_name = { value: first?.name ?? null, confidence: 0.45 };
  }

  // 3. Installment count ("5 kiston mein", "3 installments")
  let installment_count: ParsedField<number> = { value: null, confidence: 0 };
  const countMatch = lower.match(
    /\b(\d+|ek|do|teen|char|chaar|panch|paanch|che|chay|saat|aath|nau|das|barah)\s*(?:kist|kiston|kistein|qist|installment|installments)\b/i,
  );
  if (countMatch) {
    const countVal = parseAmountToken(countMatch[1]);
    if (countVal && countVal >= 1 && countVal <= 60) {
      installment_count = { value: countVal, confidence: 0.9 };
    }
  }

  // 4. Advance amount ("5 hazar advance")
  let advance_amount: ParsedField<number> = { value: null, confidence: 0 };
  const advMatch = lower.match(
    /\b(\d+|ek|do|teen|char|chaar|panch|paanch|che|saat|aath|nau|das|pandrah|bees|pachis|tees|chalis|pachas|dedh|dhai)\s*(hazar|hazaar|thousand|lakh|lac|sau|hundred|k)?\s*(?:ka\s+)?advance\b/i,
  );
  if (advMatch) {
    const advVal = parseAmountToken(advMatch[1], advMatch[2]);
    if (advVal) advance_amount = { value: advVal, confidence: 0.94 };
  }

  // 5. Total amount (first large monetary token that isn't the advance or kist count)
  let total_amount: ParsedField<number> = { value: null, confidence: 0 };
  const candidates: Array<{ value: number; hasUnit: boolean }> = [];
  let match: RegExpExecArray | null;
  AMOUNT_REGEX.lastIndex = 0;
  while ((match = AMOUNT_REGEX.exec(lower)) !== null) {
    const rawNum = match[1];
    const unit = match[2];
    const val = parseAmountToken(rawNum, unit);
    if (!val) continue;
    if (unit || val >= 50) {
      candidates.push({ value: val, hasUnit: Boolean(unit) });
    }
  }

  const nonAdvanceCandidate = candidates.find(
    (c) => advance_amount.value === null || c.value !== advance_amount.value || candidates.length === 1,
  );
  if (nonAdvanceCandidate) {
    total_amount = {
      value: nonAdvanceCandidate.value,
      confidence: nonAdvanceCandidate.hasUnit ? 0.96 : 0.8,
    };
  } else if (advance_amount.value !== null && candidates.length > 0) {
    total_amount = { value: candidates[0].value, confidence: 0.65 };
  }

  // 6. Frequency
  let frequency: ParsedField<PlanFrequency> = { value: null, confidence: 0 };
  if (/\b(hafta|hafte|weekly|week)\b/i.test(lower)) {
    frequency = { value: 'weekly', confidence: 0.92 };
  } else if (/\b(mahina|mahine|mahana|monthly|month)\b/i.test(lower)) {
    frequency = { value: 'monthly', confidence: 0.9 };
  } else if (intent === 'installment_plan') {
    frequency = { value: 'monthly', confidence: 0.6 };
  }

  // 7. First due date — never invented when not spoken (PRD Section 8)
  const first_due_date: ParsedField<string> = { value: null, confidence: 0 };

  // 8. Item note
  let item_note: ParsedField<string> = { value: null, confidence: 0 };
  const matchedItem = KNOWN_ITEMS.find((item) => lower.includes(item));
  if (matchedItem) {
    item_note = {
      value: matchedItem.charAt(0).toUpperCase() + matchedItem.slice(1),
      confidence: 0.88,
    };
  }

  return {
    intent,
    customer_name,
    total_amount,
    advance_amount,
    installment_count,
    frequency,
    first_due_date,
    item_note,
    transcript,
    language,
    matchedCustomerIds,
  };
}

/**
 * Calls FastAPI `POST /api/v1/voice/parse` with recorded audio (or transcript)
 * and maps the backend response into `ParsedEntry`.
 * Returns null if `EXPO_PUBLIC_API_BASE_URL` is unset or the request fails/times out.
 */
export async function parseVoiceWithBackend(params: {
  audioUri?: string | null;
  audioBlob?: Blob | null;
  filename?: string;
  transcript?: string;
  customers: readonly Customer[];
  currentDate: string;
}): Promise<ParsedEntry | null> {
  if (!ApiConfig.BASE_URL) return null;

  const form = new FormData();
  if (params.audioBlob) {
    form.append('audio', params.audioBlob, params.filename || 'voice.webm');
  } else if (params.audioUri) {
    const ext = params.audioUri.split('.').pop()?.toLowerCase() || 'm4a';
    const mime = ext === 'wav' ? 'audio/wav' : ext === 'webm' ? 'audio/webm' : 'audio/mp4';
    form.append('audio', {
      uri: params.audioUri,
      name: params.filename || `voice.${ext}`,
      type: mime,
    } as unknown as Blob);
  }
  if (params.transcript?.trim()) {
    form.append('transcript', params.transcript.trim());
  }
  form.append(
    'shop_customers',
    JSON.stringify(params.customers.map((c) => ({ id: c.id, name: c.name }))),
  );
  form.append('current_date', params.currentDate);
  form.append('language_hint', 'ur');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ApiConfig.VOICE_TIMEOUT_MS);

  try {
    const session = await AuthStorage.getSession();
    const headers: Record<string, string> = {};
    if (session?.accessToken) {
      headers.Authorization = `Bearer ${session.accessToken}`;
    }
    const resp = await fetch(`${ApiConfig.BASE_URL}/api/v1/voice/parse`, {
      method: 'POST',
      headers,
      body: form,
      signal: controller.signal,
    });
    if (!resp.ok) return null;

    const json = (await resp.json()) as {
      parsed?: {
        intent?: VoiceIntent;
        customer_name?: ParsedField<string>;
        total_amount?: ParsedField<number>;
        advance_amount?: ParsedField<number>;
        installment_count?: ParsedField<number>;
        frequency?: ParsedField<PlanFrequency>;
        first_due_date?: ParsedField<string>;
        item_note?: ParsedField<string>;
        transcript?: string;
        language?: 'roman_urdu' | 'urdu' | 'english';
        matched_customer_ids?: string[];
      };
    };

    const p = json.parsed;
    if (!p) return null;

    return {
      intent: p.intent ?? 'unknown',
      customer_name: p.customer_name ?? { value: null, confidence: 0 },
      total_amount: p.total_amount ?? { value: null, confidence: 0 },
      advance_amount: p.advance_amount ?? { value: null, confidence: 0 },
      installment_count: p.installment_count ?? { value: null, confidence: 0 },
      frequency: p.frequency ?? { value: null, confidence: 0 },
      first_due_date: p.first_due_date ?? { value: null, confidence: 0 },
      item_note: p.item_note ?? { value: null, confidence: 0 },
      transcript: p.transcript || params.transcript || '',
      language: p.language ?? 'roman_urdu',
      matchedCustomerIds: p.matched_customer_ids ?? [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
