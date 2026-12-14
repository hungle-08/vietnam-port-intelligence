import { authorizedCron } from '@/lib/cron/config';
import { CronPayloadError, readCronIngestPayload } from '@/lib/cron/ingest';
import { probeGmdDaily, runGmdDaily } from '@/lib/gmd/jobs';

export const maxDuration = 60;

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!authorizedCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  }
  try {
    if (new URL(request.url).searchParams.get('probe') === '1') {
      return Response.json(await probeGmdDaily(), { headers });
    }
    const result = await runGmdDaily();
    return Response.json(result, {
      status: result.status === 'failed' ? 502 : 200,
      headers,
    });
  } catch {
    return Response.json(
      { error: 'Không thể đồng bộ kế hoạch tàu GMD (Gemalink).' },
      { status: 500, headers },
    );
  }
}

export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!authorizedCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  }
  let prefetched;
  try {
    prefetched = await readCronIngestPayload(request);
  } catch (err) {
    if (err instanceof CronPayloadError) {
      return Response.json({ error: err.message }, { status: err.status, headers });
    }
    return Response.json({ error: 'Invalid payload' }, { status: 400, headers });
  }
  try {
    const result = await runGmdDaily({ prefetched });
    return Response.json(result, {
      status: result.status === 'failed' ? 502 : 200,
      headers,
    });
  } catch {
    return Response.json(
      { error: 'Không thể đồng bộ kế hoạch tàu GMD (Gemalink).' },
      { status: 500, headers },
    );
  }
}
