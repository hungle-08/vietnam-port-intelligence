type Env = { APP_URL: string; CRON_SECRET: string };

type PhpProbeResponse =
  | { due: false }
  | { due: true; today: string; days: string[]; sourceUrl: string };

type GmdProbeResponse =
  | { due: false }
  | { due: true; today: string; fromDate: string; toDate: string; days: string[]; sourceUrl: string };

type PrefetchedPayload = {
  pages: Array<{ day: string; html: string }>;
  fetchErrors: Array<{ day: string; error: string }>;
};

const PHP_UPSTREAM = 'https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx';
const USER_AGENT = 'Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)';
const UPSTREAM_TIMEOUT_MS = 15_000;
const APP_TIMEOUT_MS = 70_000;
const MAX_PAGE_BYTES = 3_000_000;

function decodeHtmlEntities(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function readTagAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const raw = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeHtmlEntities(raw);
  }
  return attrs;
}

export function extractHiddenInputs(html: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const inputRegex = /<input\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = inputRegex.exec(html)) !== null) {
    const attrs = readTagAttributes(match[0]);
    if (attrs.type?.toLowerCase() === 'hidden' && attrs.name) {
      fields[attrs.name] = attrs.value ?? '';
    }
  }
  return fields;
}

export function parseHcmInputDate(html: string): string | null {
  const inputRegex = /<input\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  let dmyFallback: string | null = null;
  while ((match = inputRegex.exec(html)) !== null) {
    const attrs = readTagAttributes(match[0]);
    const id = attrs.id?.trim();
    const val = attrs.value?.trim() ?? '';
    if (id === 'ctl22_txtDate' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return val;
    }
    if (id === 'ctl22_txtDate_dateInput') {
      const m = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (m) dmyFallback = `${m[3]}-${m[2]}-${m[1]}`;
    }
  }
  return dmyFallback;
}

function formatError(err: unknown): string {
  if (err && typeof err === 'object') {
    const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
    const message = 'message' in err && typeof err.message === 'string' ? err.message : '';
    if (name === 'TimeoutError' || name === 'AbortError' || /\btimed?\s*out\b/i.test(message)) {
      return 'TimeoutError';
    }
    return (message || name || 'Fetch failed').slice(0, 180);
  }
  return String(err ?? 'Fetch failed').slice(0, 180);
}

function dayOffset(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

async function readResponseTextCapped(response: Response): Promise<string> {
  if (!response.body) return await response.text();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PAGE_BYTES) throw new Error('Source too large');
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

async function fetchUpstreamTextWithRetry(
  url: string,
  init: RequestInit,
  retries = 1,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: {
          'User-Agent': USER_AGENT,
          ...(init.headers ?? {}),
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (!response.ok) {
        const statusErr = new Error(`HTTP ${response.status}`);
        if (response.status >= 500 && attempt < retries) {
          lastError = statusErr;
          await new Promise(resolve => setTimeout(resolve, 500));
          continue;
        }
        throw statusErr;
      }
      return await readResponseTextCapped(response);
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 500));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function encodePayload(payload: PrefetchedPayload): Promise<{ body: BodyInit; contentEncoding?: string }> {
  const json = JSON.stringify(payload);
  if (typeof CompressionStream === 'function') {
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    return { body: new Uint8Array(buffer), contentEncoding: 'gzip' };
  }
  return { body: json };
}

async function callAppGet(origin: string, path: string, secret: string): Promise<unknown> {
  const endpoint = new URL(path, origin);
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Authorization: `Bearer ${secret}` },
    redirect: 'manual',
    signal: AbortSignal.timeout(APP_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${path} returned HTTP ${response.status}`);
  }
  return await response.json();
}

async function callAppPostPayload(
  origin: string,
  path: string,
  secret: string,
  payload: PrefetchedPayload,
): Promise<unknown> {
  const endpoint = new URL(path, origin);
  const encoded = await encodePayload(payload);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    'Content-Type': 'application/json',
  };
  if (encoded.contentEncoding) {
    headers['Content-Encoding'] = encoded.contentEncoding;
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: encoded.body,
    redirect: 'manual',
    signal: AbortSignal.timeout(APP_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${path} returned HTTP ${response.status}`);
  }
  return await response.json();
}

function assertCronStatus(jobName: string, data: unknown): string {
  if (!data || typeof data !== 'object' || !('status' in data)) {
    throw new Error(`${jobName} returned an invalid response`);
  }
  const status = String((data as { status: unknown }).status);
  if (!['success', 'skipped'].includes(status)) {
    throw new Error(`${jobName} returned status=${status}`);
  }
  return status;
}

async function runDirectJob(origin: string, secret: string, jobName: string, path: string): Promise<string> {
  const data = await callAppGet(origin, path, secret);
  return assertCronStatus(jobName, data);
}

async function runPhpEdgeJob(origin: string, secret: string): Promise<string> {
  const probe = (await callAppGet(
    origin,
    '/api/cron/php-vessel-plans?probe=1',
    secret,
  )) as PhpProbeResponse;
  if (!probe || typeof probe !== 'object' || probe.due !== true) {
    return 'skipped';
  }

  const pages: Array<{ day: string; html: string }> = [];
  const fetchErrors: Array<{ day: string; error: string }> = [];

  await Promise.all(
    probe.days.map(async day => {
      const url = new URL(PHP_UPSTREAM);
      url.searchParams.set('d', String(dayOffset(day, probe.today)));
      try {
        const html = await fetchUpstreamTextWithRetry(url.toString(), {
          method: 'GET',
          headers: { 'Cache-Control': 'no-cache' },
          redirect: 'manual',
        });
        pages.push({ day, html });
      } catch (err) {
        fetchErrors.push({ day, error: formatError(err) });
      }
    }),
  );

  // Preserve probe day order for deterministic logging & tests
  const dayOrder = new Map(probe.days.map((d, i) => [d, i]));
  pages.sort((a, b) => (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0));
  fetchErrors.sort((a, b) => (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0));

  const data = await callAppPostPayload(origin, '/api/cron/php-vessel-plans', secret, {
    pages,
    fetchErrors,
  });
  return assertCronStatus('php', data);
}

async function runGmdEdgeJob(origin: string, secret: string): Promise<string> {
  const probe = (await callAppGet(
    origin,
    '/api/cron/gmd-vessel-plans?probe=1',
    secret,
  )) as GmdProbeResponse;
  if (!probe || typeof probe !== 'object' || probe.due !== true) {
    return 'skipped';
  }

  const pages: Array<{ day: string; html: string }> = [];
  const fetchErrors: Array<{ day: string; error: string }> = [];

  let initHtml: string;
  try {
    initHtml = await fetchUpstreamTextWithRetry(probe.sourceUrl, { method: 'GET' });
  } catch (err) {
    const reason = formatError(err);
    for (const day of probe.days) {
      fetchErrors.push({ day, error: reason });
    }
    const data = await callAppPostPayload(origin, '/api/cron/gmd-vessel-plans', secret, {
      pages,
      fetchErrors,
    });
    return assertCronStatus('gmd', data);
  }

  const initDate = parseHcmInputDate(initHtml);
  const hiddenFields = extractHiddenInputs(initHtml);

  await Promise.all(
    probe.days.map(async day => {
      if (initDate === day) {
        pages.push({ day, html: initHtml });
        return;
      }
      const [y, m, d] = day.split('-');
      const dmy = `${d}/${m}/${y}`;
      const form = new URLSearchParams();
      for (const [k, v] of Object.entries(hiddenFields)) {
        form.set(k, v);
      }
      form.set('ctl22$txtDate', day);
      form.set('ctl22$txtDate$dateInput', dmy);
      form.set(
        'ctl22_txtDate_dateInput_ClientState',
        JSON.stringify({
          enabled: true,
          emptyMessage: '',
          validationText: `${day}-00-00-00`,
          valueAsString: `${day}-00-00-00`,
          minDateStr: '1980-01-01-00-00-00',
          maxDateStr: '2099-12-30-00-00-00',
          lastSetTextBoxValue: dmy,
        }),
      );
      form.set('ctl22$btnSearch', 'Tìm kiếm');

      try {
        const html = await fetchUpstreamTextWithRetry(probe.sourceUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
        pages.push({ day, html });
      } catch (err) {
        fetchErrors.push({ day, error: formatError(err) });
      }
    }),
  );

  pages.sort((a, b) => a.day.localeCompare(b.day));
  fetchErrors.sort((a, b) => a.day.localeCompare(b.day));

  const data = await callAppPostPayload(origin, '/api/cron/gmd-vessel-plans', secret, {
    pages,
    fetchErrors,
  });
  return assertCronStatus('gmd', data);
}

const worker = {
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    if (!env.APP_URL || !env.CRON_SECRET) {
      throw new Error('Missing APP_URL or CRON_SECRET');
    }
    const base = new URL(env.APP_URL);
    if (base.protocol !== 'https:' || base.username || base.password) {
      throw new Error('APP_URL must be an HTTPS origin');
    }

    const jobs: Array<{ name: string; run: () => Promise<string> }> = [
      { name: 'php', run: () => runPhpEdgeJob(base.origin, env.CRON_SECRET) },
      { name: 'gmd', run: () => runGmdEdgeJob(base.origin, env.CRON_SECRET) },
      { name: 'cdn', run: () => runDirectJob(base.origin, env.CRON_SECRET, 'cdn', '/api/cron/cdn-vessel-plans') },
      {
        name: 'dongnai',
        run: () => runDirectJob(base.origin, env.CRON_SECRET, 'dongnai', '/api/cron/dongnai-vessel-plans'),
      },
    ];

    const settled = await Promise.allSettled(jobs.map(job => job.run()));
    const summary: string[] = [];
    const failed: string[] = [];

    settled.forEach((outcome, index) => {
      const name = jobs[index].name;
      if (outcome.status === 'fulfilled') {
        summary.push(`${name}=${outcome.value}`);
      } else {
        const reason = formatError(outcome.reason);
        summary.push(`${name}=failed(${reason})`);
        failed.push(`${name}: ${reason}`);
      }
    });

    console.log(`Vessel plans cron: ${summary.join(', ')}`);
    if (failed.length > 0) {
      throw new Error(`Vessel plans cron failed (${failed.join('; ')})`);
    }
  },
};

export default worker;
