'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/admin';
import { validateDongNaiConfig } from '@/lib/dongnai/config';
import { runDongNaiDaily, saveDongNaiConfig } from '@/lib/dongnai/jobs';

export async function updateDongNaiConfig(
  _state: { ok: boolean; message: string },
  data: FormData,
) {
  const user = await requireAdmin();
  let validated;
  try {
    validated = validateDongNaiConfig({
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
    await saveDongNaiConfig(validated, user.id, revision);
  } catch {
    return {
      ok: false,
      message:
        'Không thể lưu hoặc cấu hình đã được sửa ở phiên khác. Tải lại trang và thử lại.',
    };
  }

  revalidatePath('/admin/pdn');
  revalidatePath('/admin');
  return { ok: true, message: 'Đã lưu cấu hình kế hoạch tàu VMA Đồng Nai (PDN).' };
}

export async function triggerDongNaiSyncNow(_state: { ok: boolean; message: string }) {
  void _state;
  await requireAdmin();
  try {
    const result = await runDongNaiDaily({ force: true });
    if (result.status === 'skipped') {
      return {
        ok: false,
        message: 'Đang có một tiến trình đồng bộ Đồng Nai khác chạy. Vui lòng thử lại sau ít phút.',
      };
    }
    if (result.status === 'failed') {
      return {
        ok: false,
        message: `Đồng bộ ${result.fromDate} → ${result.toDate} thất bại. Dữ liệu tốt trước đó được giữ nguyên.`,
      };
    }

    revalidatePath('/admin/pdn');
    revalidatePath('/vi/ports/PDN');
    revalidatePath('/en/ports/PDN');
    revalidatePath('/vi');
    revalidatePath('/en');

    return {
      ok: true,
      message: `Đã đồng bộ ${result.fromDate} → ${result.toDate}: ${result.arrivalsStored} tàu vùng Đồng Nai (${result.pdnArrivalsStored} tàu Gò Dầu PDN, ${result.papArrivalsStored} tàu Phước An PAP).`,
    };
  } catch {
    return { ok: false, message: 'Không thể chạy đồng bộ VMA Đồng Nai lúc này. Vui lòng thử lại.' };
  }
}
