/**
 * Đợt sửa 3.6, LỖI 3 — chọn bình để bước "4 Kết quả" mở thẻ kết quả.
 *
 * Luật chọn (theo thứ tự ưu tiên):
 * 1. Bình mà `completedReactionVesselId` đang chỉ tới, nếu nó vẫn còn trong
 *    scene và đang hiển thị.
 * 2. Dự phòng: nếu id đã cũ/mất (hoặc bình đó đã bị cất/ẩn) thì tìm bình
 *    khác còn trên bàn mà phản ứng đã kết thúc — phản ứng khí: tiến độ
 *    ≥ 0,999; phản ứng lỏng–lỏng: đã xuất hiện (phản ứng lỏng hoàn thành
 *    ngay khi trộn xong, không có tiến độ riêng).
 * 3. Không có bình nào như vậy → null (App giữ hành vi cũ: flow đo khối
 *    lượng riêng, bước 5).
 *
 * Tách thành hàm thuần để test được bằng unit test (xem
 * kiem-thu/vong-36-sua-loi.test.ts) thay vì chỉ kiểm tra bằng mắt trong Preview.
 */

import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';

export function resolveCompletedReactionVessel(
  instances: SceneInstance[],
  completedReactionVesselId: string | null,
): SceneInstance | null {
  const byId =
    completedReactionVesselId &&
    instances.find(
      (i) => i.instanceId === completedReactionVesselId && i.visible,
    );
  if (byId) return byId;
  return (
    instances.find((i) => {
      if (!i.visible) return false;
      const st = i.instanceState;
      if (!st) return false;
      const gasDone =
        st.vesselGasReaction !== 'none' &&
        (st.reactionProgress ?? 0) >= 0.999;
      const liquidDone =
        Boolean(st.liquidReaction) && st.liquidReaction !== 'none';
      return gasDone || liquidDone;
    }) ?? null
  );
}
