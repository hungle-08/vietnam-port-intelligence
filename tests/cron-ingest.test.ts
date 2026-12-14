import { describe, expect, it } from 'vitest';
import {
  CronPayloadError,
  formatCronErrorReason,
  readCronIngestPayload,
} from '../src/lib/cron/ingest';

async function gzipBytes(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

describe('readCronIngestPayload', () => {
  it('parses plain JSON with pages and fetchErrors', async () => {
    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        pages: [{ day: '2026-12-11', html: '<html>ok</html>' }],
        fetchErrors: [{ day: '2026-12-10', error: 'TimeoutError' }],
      }),
    });

    const parsed = await readCronIngestPayload(req);
    expect(parsed).toEqual({
      pages: [{ day: '2026-12-11', html: '<html>ok</html>' }],
      fetchErrors: [{ day: '2026-12-10', error: 'TimeoutError' }],
    });
  });

  it('decompresses Content-Encoding: gzip payloads', async () => {
    const payload = {
      pages: [
        { day: '2026-12-11', html: '<html>day-11</html>' },
        { day: '2026-12-10', html: '<html>day-10</html>' },
      ],
      fetchErrors: [{ day: '2026-12-09', error: 'HTTP 503' }],
    };
    const compressed = await gzipBytes(JSON.stringify(payload));
    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-encoding': 'gzip',
      },
      body: compressed,
    });

    const parsed = await readCronIngestPayload(req);
    expect(parsed).toEqual(payload);
  });

  it('deduplicates duplicate day entries keeping the last occurrence', async () => {
    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      body: JSON.stringify({
        pages: [
          { day: '2026-12-11', html: '<html>first</html>' },
          { day: '2026-12-11', html: '<html>second</html>' },
        ],
      }),
    });

    const parsed = await readCronIngestPayload(req);
    expect(parsed.pages).toEqual([{ day: '2026-12-11', html: '<html>second</html>' }]);
    expect(parsed.fetchErrors).toEqual([]);
  });

  it('rejects gzipped payloads that expand past 12 MB with status 413', async () => {
    // Highly compressible 12.5 MB string compresses to ~15 KB gzipped
    const huge = JSON.stringify({
      pages: [{ day: '2026-12-11', html: 'a'.repeat(12_500_000) }],
    });
    const compressed = await gzipBytes(huge);
    expect(compressed.byteLength).toBeLessThan(100_000);

    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      headers: { 'content-encoding': 'gzip' },
      body: compressed,
    });

    await expect(readCronIngestPayload(req)).rejects.toSatisfy(
      (err: unknown) => err instanceof CronPayloadError && err.status === 413,
    );
  });

  it('rejects a single HTML page larger than 3 MB with status 413', async () => {
    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      body: JSON.stringify({
        pages: [{ day: '2026-12-11', html: 'x'.repeat(3_000_001) }],
      }),
    });

    await expect(readCronIngestPayload(req)).rejects.toSatisfy(
      (err: unknown) => err instanceof CronPayloadError && err.status === 413,
    );
  });

  it('rejects malformed payloads with status 400', async () => {
    const badBodies = [
      'not-json{',
      JSON.stringify({ pages: 'nope' }),
      JSON.stringify({
        pages: Array.from({ length: 8 }, (_, i) => ({
          day: `2026-12-0${i + 1}`,
          html: '<p>x</p>',
        })),
      }),
      JSON.stringify({ pages: [{ day: '2026-02-30', html: '<p>bad-date</p>' }] }),
      JSON.stringify({ pages: [{ day: '2026-12-11', html: 12345 }] }),
    ];

    for (const body of badBodies) {
      const req = new Request('https://example.test/api/cron/php-vessel-plans', {
        method: 'POST',
        body,
      });
      await expect(readCronIngestPayload(req)).rejects.toSatisfy(
        (err: unknown) => err instanceof CronPayloadError && err.status === 400,
      );
    }
  });

  it('sanitizes and truncates fetchErrors[].error to <= 200 chars', async () => {
    const noisy = `HTTP 502\n\r\tBearer secret-token-123 ${'z'.repeat(300)}`;
    const req = new Request('https://example.test/api/cron/php-vessel-plans', {
      method: 'POST',
      body: JSON.stringify({
        pages: [],
        fetchErrors: [{ day: '2026-12-11', error: noisy }],
      }),
    });

    const parsed = await readCronIngestPayload(req);
    expect(parsed.fetchErrors).toHaveLength(1);
    expect(parsed.fetchErrors[0].error.length).toBeLessThanOrEqual(200);
    expect(parsed.fetchErrors[0].error).not.toMatch(/[\r\n\t]/);
    expect(parsed.fetchErrors[0].error).not.toContain('secret-token-123');
  });
});

describe('formatCronErrorReason', () => {
  it('returns concise, sanitized diagnostic reasons', () => {
    const timeoutErr = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    expect(formatCronErrorReason(timeoutErr)).toBe('TimeoutError');

    expect(formatCronErrorReason(new Error('HTTP 503 Service Unavailable'))).toBe(
      'HTTP 503 Service Unavailable',
    );
    expect(formatCronErrorReason(new Error('Source date mismatch'))).toBe('Source date mismatch');

    const leaky = new Error(
      'Failed connecting to postgres://user:pass@host/db with Bearer supersecret123 ' +
        'x'.repeat(250),
    );
    const cleaned = formatCronErrorReason(leaky);
    expect(cleaned.length).toBeLessThanOrEqual(180);
    expect(cleaned).not.toContain('pass@host');
    expect(cleaned).not.toContain('supersecret123');
  });
});
