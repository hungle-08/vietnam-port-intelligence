import { authorizedCron } from '@/lib/cron/config';
import { runGmdDaily } from '@/lib/gmd/jobs';

export const maxDuration = 60;

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!authorizedCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  }
  try {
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
