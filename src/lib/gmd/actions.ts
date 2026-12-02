'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/admin';
import { validateGmdConfig } from './config';
import { runGmdDaily, saveGmdConfig } from './jobs';

export async function updateGmdConfig(
  _state: { ok: boolean; message: string },
  data: FormData,
) {
  void _state;
  const user = await requireAdmin();
  let validated;
  try {
    validated = validateGmdConfig({
      enabled: data.get('enabled') === 'on',
      intervalDays: Number(data.get('intervalDays')),
      runHour: Number(data.get('runHour')),
      sourceUrl: String(data.get('sourceUrl') ?? '').trim(),
    });
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Cấu hình không hợp lệ.',
    };
  }

  const revision = Number(data.get('revision'));
  if (!Number.isInteger(revision) || revision < 1) {
    return { ok: false, message: 'Tải lại trang để lấy cấu hình mới nhất.' };
  }

  try {
    await saveGmdConfig(validated, user.id, revision);
  } catch {
    return {
      ok: false,
      message:
        'Không thể lưu hoặc cấu hình đã được sửa ở phiên khác. Tải lại trang và thử lại.',
    };
  }

  revalidatePath('/admin/gmd');
  revalidatePath('/admin/sgp');
  revalidatePath('/admin');
  return { ok: true, message: 'Đã lưu cấu hình kế hoạch tàu GMD (Gemalink).' };
}

export async function triggerGmdSyncNow(_state: { ok: boolean; message: string }) {
  void _state;
  await requireAdmin();
  try {
    const result = await runGmdDaily({ force: true });
    if (result.status === 'skipped') {
      return {
        ok: false,
        message: 'Đang có một tiến trình đồng bộ GMD khác chạy. Vui lòng thử lại sau ít phút.',
      };
    }
    if (result.status === 'failed') {
      return {
        ok: false,
        message: `Đồng bộ ${result.fromDate} → ${result.toDate} thất bại. Dữ liệu tốt trước đó được giữ nguyên.`,
      };
    }

    revalidatePath('/admin/gmd');
    revalidatePath('/admin/sgp');
    revalidatePath('/vi/ports/GMD');
    revalidatePath('/en/ports/GMD');
    revalidatePath('/vi/ports/SGP');
    revalidatePath('/en/ports/SGP');
    revalidatePath('/vi');
    revalidatePath('/en');

    return {
      ok: true,
      message: `Đã đồng bộ ${result.fromDate} → ${result.toDate}: ${result.arrivalsStored} tàu vùng TP.HCM/Vũng Tàu (${result.gemalinkStored} tàu Gemalink).`,
    };
  } catch {
    return { ok: false, message: 'Không thể chạy đồng bộ GMD lúc này. Vui lòng thử lại.' };
  }
}
