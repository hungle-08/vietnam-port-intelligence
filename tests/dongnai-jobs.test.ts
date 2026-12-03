import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sql: vi.fn(),
  transaction: vi.fn(),
  collectDongNaiVmaRange: vi.fn(),
  loadKnownDongNaiShips: vi.fn(),
  saveDongNaiVmaRange: vi.fn(),
  requireAdmin: vi.fn(),
  revalidatePath: vi.fn(),
}));

const sqlFn = Object.assign(
  (...args: unknown[]) => mocks.sql(...args),
  { transaction: (...args: unknown[]) => mocks.transaction(...args) },
);

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../src/lib/db', () => ({ getDb: () => sqlFn }));
vi.mock('../src/lib/auth/admin', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('../src/lib/dongnai/collect', () => ({
  collectDongNaiVmaRange: mocks.collectDongNaiVmaRange,
}));
vi.mock('../src/lib/dongnai/repository', () => ({
  loadKnownDongNaiShips: mocks.loadKnownDongNaiShips,
  saveDongNaiVmaRange: mocks.saveDongNaiVmaRange,
}));

import { runDongNaiDaily, saveDongNaiConfig } from '../src/lib/dongnai/jobs';
import { triggerDongNaiSyncNow, updateDongNaiConfig } from '../src/lib/pdn/actions';

beforeEach(() => {
  mocks.sql.mockReset();
  mocks.transaction.mockReset();
  mocks.collectDongNaiVmaRange.mockReset();
  mocks.loadKnownDongNaiShips.mockReset();
  mocks.saveDongNaiVmaRange.mockReset();
  mocks.requireAdmin.mockReset();
  mocks.revalidatePath.mockReset();
});

describe('Dong Nai VMA jobs (optimistic lock & lease lifecycle)', () => {
  it('enforces optimistic revision lock in saveDongNaiConfig', async () => {
    mocks.sql.mockResolvedValueOnce([{ id: 'dongnai-vessel-dwt' }]);
    await expect(
      saveDongNaiConfig(
        {
          enabled: true,
          intervalDays: 1,
          runHour: 8,
          sourceUrl: 'http://123.25.204.166',
        },
        'user-1',
        2,
      ),
    ).resolves.toBeUndefined();

    mocks.sql.mockResolvedValueOnce([]);
    await expect(
      saveDongNaiConfig(
        {
          enabled: true,
          intervalDays: 1,
          runHour: 8,
          sourceUrl: 'http://123.25.204.166',
        },
        'user-1',
        2,
      ),
    ).rejects.toThrow('Config changed');
  });

  it('claims lease, runs daily collection with maxPages >= 20, and releases lease on error', async () => {
    mocks.sql.mockResolvedValueOnce([]);
    expect(await runDongNaiDaily()).toEqual({ status: 'skipped' });

    mocks.sql
      .mockResolvedValueOnce([
        {
          id: 'dongnai-vessel-dwt',
          interval_days: 1,
          revision: 3,
          source_url: 'http://123.25.204.166',
        },
      ])
      .mockResolvedValueOnce([{ id: 'run-ok' }]);
    mocks.loadKnownDongNaiShips.mockResolvedValueOnce(new Map());
    mocks.collectDongNaiVmaRange.mockResolvedValueOnce({
      fromDate: '2026-11-30',
      toDate: '2026-12-03',
      arrivals: [],
      shiftings: [],
      cargos: [],
      ships: [],
      telemetry: {
        httpRequests: 4,
        httpErrors: 0,
        latenciesMs: [50],
        avgLatencyMs: 50,
        maxLatencyMs: 50,
        pagesScanned: 1,
        outliersSkipped: 0,
        itinerariesEnriched: 0,
        shipsEnriched: 0,
      },
    });
    mocks.saveDongNaiVmaRange.mockResolvedValueOnce({
      runId: 'r1',
      arrivalsStored: 12,
      pdnArrivalsStored: 4,
      papArrivalsStored: 5,
      shiftingsStored: 1,
      cargosStored: 8,
    });

    const ok = await runDongNaiDaily({ force: true });
    expect(ok).toMatchObject({ status: 'success', pdnArrivalsStored: 4, papArrivalsStored: 5 });
    expect(mocks.collectDongNaiVmaRange.mock.calls[0][2].maxPages).toBeGreaterThanOrEqual(20);

    // Error path releases lease via transaction
    mocks.sql.mockResolvedValueOnce([
      {
        id: 'dongnai-vessel-dwt',
        interval_days: 1,
        revision: 3,
        source_url: 'http://123.25.204.166',
      },
    ]);
    mocks.loadKnownDongNaiShips.mockRejectedValueOnce(new Error('network down'));
    mocks.transaction.mockResolvedValueOnce([]);
    const failed = await runDongNaiDaily({ force: true });
    expect(failed.status).toBe('failed');
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });
});

describe('PDN admin server actions', () => {
  it('validates config, saves with admin auth, revalidates paths, and handles force sync', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-1' });
    const badForm = new FormData();
    badForm.set('enabled', 'on');
    badForm.set('intervalDays', '1');
    badForm.set('runHour', '8');
    badForm.set('sourceUrl', 'https://evil.test');
    badForm.set('revision', '1');
    const badRes = await updateDongNaiConfig({ ok: false, message: '' }, badForm);
    expect(badRes.ok).toBe(false);

    mocks.sql.mockResolvedValueOnce([{ id: 'dongnai-vessel-dwt' }]);
    const goodForm = new FormData();
    goodForm.set('enabled', 'on');
    goodForm.set('intervalDays', '1');
    goodForm.set('runHour', '8');
    goodForm.set('sourceUrl', 'http://123.25.204.166');
    goodForm.set('revision', '1');
    const goodRes = await updateDongNaiConfig({ ok: false, message: '' }, goodForm);
    expect(goodRes.ok).toBe(true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/pdn');

    mocks.sql.mockResolvedValueOnce([]);
    const skippedSync = await triggerDongNaiSyncNow({ ok: false, message: '' });
    expect(skippedSync.ok).toBe(false);
    expect(skippedSync.message).toContain('tiến trình đồng bộ');
  });
});
