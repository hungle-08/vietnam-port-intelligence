import { validateDay } from '@/lib/php/config';

export type PrefetchedHtmlPage = { day: string; html: string };
export type PrefetchedFetchError = { day: string; error: string };
export type PrefetchedPagesPayload = {
  pages: PrefetchedHtmlPage[];
  fetchErrors: PrefetchedFetchError[];
};

const MAX_BODY_BYTES = 12_000_000;
const MAX_PAGE_BYTES = 3_000_000;
const MAX_PAGES = 7;
const MAX_FETCH_ERRORS = 14;
const MAX_ERROR_LEN = 200;
const MAX_REASON_LEN = 180;

export class CronPayloadError extends Error {
  readonly status: 400 | 413;

  constructor(message: string, status: 400 | 413) {
    super(message);
    this.name = 'CronPayloadError';
    this.status = status;
  }
}

function sanitizeText(input: string, maxLen: number): string {
  const cleaned = input
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgres://[redacted]')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function formatCronErrorReason(err: unknown): string {
  if (err && typeof err === 'object') {
    const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
    const message = 'message' in err && typeof err.message === 'string' ? err.message : '';
    if (name === 'TimeoutError' || name === 'AbortError' || /\btimed?\s*out\b/i.test(message)) {
      return 'TimeoutError';
    }
    const base = message || name || 'Unknown error';
    return sanitizeText(base, MAX_REASON_LEN) || 'Unknown error';
  }
  if (typeof err === 'string' && err.trim()) {
    return sanitizeText(err, MAX_REASON_LEN) || 'Unknown error';
  }
  return 'Unknown error';
}

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new CronPayloadError('Payload too large', 413);
      }
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore stream cancel errors
    }
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function readCronIngestPayload(request: Request): Promise<PrefetchedPagesPayload> {
  if (!request.body) {
    throw new CronPayloadError('Empty request body', 400);
  }
  const encoding = request.headers.get('content-encoding')?.trim().toLowerCase() ?? '';
  let stream: ReadableStream<Uint8Array> = request.body;
  if (encoding === 'gzip') {
    stream = request.body.pipeThrough(new DecompressionStream('gzip'));
  } else if (encoding && encoding !== 'identity') {
    throw new CronPayloadError('Unsupported content encoding', 400);
  }

  let rawBytes: Uint8Array;
  try {
    rawBytes = await readStreamWithLimit(stream, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof CronPayloadError) throw err;
    throw new CronPayloadError('Invalid compressed payload', 400);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8').decode(rawBytes));
  } catch {
    throw new CronPayloadError('Invalid JSON payload', 400);
  }

  if (!parsed || typeof parsed !== 'object' || !('pages' in parsed)) {
    throw new CronPayloadError('Missing pages array', 400);
  }
  const rawPages = (parsed as { pages: unknown }).pages;
  if (!Array.isArray(rawPages) || rawPages.length > MAX_PAGES) {
    throw new CronPayloadError('Invalid pages array', 400);
  }

  const dedupPages = new Map<string, PrefetchedHtmlPage>();
  for (const item of rawPages) {
    if (!item || typeof item !== 'object') {
      throw new CronPayloadError('Invalid page entry', 400);
    }
    const { day, html } = item as { day: unknown; html: unknown };
    if (typeof day !== 'string' || typeof html !== 'string') {
      throw new CronPayloadError('Invalid page day or html', 400);
    }
    let validDay: string;
    try {
      validDay = validateDay(day);
    } catch {
      throw new CronPayloadError('Invalid calendar date', 400);
    }
    if (Buffer.byteLength(html, 'utf8') > MAX_PAGE_BYTES) {
      throw new CronPayloadError('HTML page exceeds 3 MB limit', 413);
    }
    dedupPages.set(validDay, { day: validDay, html });
  }

  const fetchErrors: PrefetchedFetchError[] = [];
  const rawErrors = (parsed as { fetchErrors?: unknown }).fetchErrors;
  if (rawErrors !== undefined) {
    if (!Array.isArray(rawErrors) || rawErrors.length > MAX_FETCH_ERRORS) {
      throw new CronPayloadError('Invalid fetchErrors array', 400);
    }
    for (const item of rawErrors) {
      if (!item || typeof item !== 'object') continue;
      const { day, error } = item as { day: unknown; error: unknown };
      if (typeof day !== 'string' || typeof error !== 'string') continue;
      try {
        const validDay = validateDay(day);
        const cleanError = sanitizeText(error, MAX_ERROR_LEN) || 'Fetch error';
        fetchErrors.push({ day: validDay, error: cleanError });
      } catch {
        // ignore invalid error date entries
      }
    }
  }

  return {
    pages: [...dedupPages.values()],
    fetchErrors,
  };
}
