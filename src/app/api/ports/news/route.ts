import { getCurrentUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import { collectPortNews } from '@/lib/news/collect';
import { monthRange } from '@/lib/news/parse';
import { isPortNewsTab } from '@/lib/news/types';

export const maxDuration = 60;

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store, max-age=0' };
  if (!(await getCurrentUser())) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  }

  const { searchParams } = new URL(request.url);
  const rawTab = searchParams.get('tab') ?? 'industry';
  if (!isPortNewsTab(rawTab)) {
    return Response.json(
      { error: 'Invalid tab. Use industry, php, or cdn.' },
      { status: 400, headers },
    );
  }

  const month = searchParams.get('month') ?? vietnamDay().slice(0, 7);
  try {
    monthRange(month);
  } catch {
    return Response.json({ error: 'Invalid month. Use YYYY-MM.' }, { status: 400, headers });
  }

  try {
    const result = await collectPortNews(rawTab, month, request.signal);
    const allFailed = result.sources.every(source => source.status === 'error');
    return Response.json(result, { status: allFailed ? 503 : 200, headers });
  } catch {
    return Response.json({ error: 'Unable to fetch news. Please try again.' }, { status: 502, headers });
  }
}
