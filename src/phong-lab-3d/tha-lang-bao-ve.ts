import * as THREE from 'three';

/**
 * Đợt sửa 3.7, LỖI 1 — Chặn vòng "smoothly settle" kéo vật ngược về vị trí
 * cũ trong khoảng trống giữa lúc thả chuột và lúc React commit vị trí mới.
 *
 * Gốc rễ (xem kiem-thu/vong-37-sua-loi.test.ts): ở pointerup, handler xóa trạng
 * thái kéo (activeFrictionDrag / ds.isDragging / activeLaserOpticsDrag…)
 * rồi mới commit vị trí qua `onUpdateInstanceTransform` /
 * `onPhysicalDockInteraction` — mà commit là `setScene` của React (bất
 * đồng bộ). Trong khi React chưa render xong, `instancesRef` vẫn giữ vị
 * trí CŨ, còn vòng settle trong render loop đã hết loại trừ vật (vì trạng
 * thái kéo đã xóa) nên mỗi khung hình nó kéo vật ngược về vị trí cũ với
 * damp λ=14, dt kẹp 0,05 s (≈ 50% quãng còn lại / khung). Ở SwiftShader
 * (~4 khung/giây) chỉ cần 1–2 khung là vật tụt lại ~50–75%; khi commit
 * tới nơi thì vòng settle phải kéo vật tiến lại — nhưng render là on-demand
 * (chỉ chạy khi có requestRender / needsMoreFrames) nên không có gì đảm
 * bảo khung hình "kéo tiến" chạy ngay; vật có thể đứng yên ở vị trí tụt
 * lại cho tới lần tương tác sau. Tính "lúc tụt lúc không" chính là cuộc
 * đua giữa khung hình settle và commit React — khớp đúng quan sát Preview
 * đợt 3.6 (khối gỗ lúc tụt lúc không, thấu kính và quả cân tụt lại vị trí
 * cũ sau khi thả dù đợt 3.6 đã loại vật đang kéo khỏi vòng settle).
 *
 * Cách chặn: mỗi lần commit vị trí ở pointerup, ghi lại "vừa thả ở đây"
 * (vị trí thế giới đã commit + thời điểm). Vòng settle bỏ qua instance
 * đó khi (a) vật đang ở đúng vị trí vừa thả (sai số ≤ 2 mm) mà (b) vị trí
 * trong state vẫn còn khác vị trí đã commit (state chưa kịp cập nhật) và
 * (c) bản ghi còn tươi (< 2 giây). Khi state đã bắt kịp vị trí commit thì
 * bản ghi tự hết hiệu lực (vòng settle lại làm việc bình thường — lúc đó
 * vật đã ở đúng vị trí state nên không di chuyển gì thêm). Nếu commit
 * không bao giờ tới (vd: bị hủy), bản ghi hết hạn sau 2 giây và hành vi
 * cũ được khôi phục, không kẹt vĩnh viễn.
 *
 * Dùng kèm với việc vá `instancesRef` đồng bộ lúc commit (xem
 * LabViewport3D.tsx — wrapper quanh `onUpdateTransformRef` /
 * `onPhysicalDockRef`): vá ref giúp vòng settle thấy đích đúng ngay lập
 * tức, còn guard này là lưới an toàn nếu một lần render React chen vào
 * giữa pointerup và commit rồi ghi đè `instancesRef` bằng state cũ.
 */
export const RELEASE_SETTLE_GUARD_TTL_MS = 2000;
/** Sai số coi là "đã ở đúng vị trí" (m). */
export const RELEASE_SETTLE_GUARD_EPS_M = 0.002;

export interface ReleasedTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
  atMs: number;
}

export class ReleaseSettleGuard {
  private released = new Map<string, ReleasedTransform>();

  noteReleased(
    instanceId: string,
    worldPositionM: [number, number, number],
    rotationYRad: number,
    nowMs: number,
  ): void {
    this.released.set(instanceId, {
      x: worldPositionM[0],
      y: worldPositionM[1],
      z: worldPositionM[2],
      rotY: rotationYRad,
      atMs: nowMs,
    });
    this.prune(nowMs);
  }

  /**
   * Vòng settle có nên bỏ qua instance này trong khung hình này không?
   * `objPos` là vị trí hiện tại của vật thể Three.js, `statePos` là đích
   * mà state React đang chỉ tới (cả hai đều theo tọa độ thế giới).
   */
  shouldSkip(
    instanceId: string,
    objPos: { x: number; y: number; z: number },
    statePos: { x: number; y: number; z: number },
    nowMs: number,
  ): boolean {
    const rec = this.released.get(instanceId);
    if (!rec) return false;
    if (nowMs - rec.atMs > RELEASE_SETTLE_GUARD_TTL_MS) {
      this.released.delete(instanceId);
      return false;
    }
    // State đã bắt kịp vị trí commit → không cần giữ nữa (vật đã ở đúng
    // vị trí state nên vòng settle cũng không di chuyển gì thêm).
    if (
      Math.hypot(
        statePos.x - rec.x,
        statePos.y - rec.y,
        statePos.z - rec.z,
      ) <= RELEASE_SETTLE_GUARD_EPS_M
    ) {
      this.released.delete(instanceId);
      return false;
    }
    // Vật đang ở đúng vị trí vừa thả nhưng state vẫn còn cũ → giữ yên,
    // đừng kéo ngược về state cũ.
    return (
      Math.hypot(objPos.x - rec.x, objPos.y - rec.y, objPos.z - rec.z) <=
      RELEASE_SETTLE_GUARD_EPS_M
    );
  }

  /** Số bản ghi đang giữ (dùng cho test). */
  get size(): number {
    return this.released.size;
  }

  private prune(nowMs: number): void {
    for (const [id, rec] of this.released) {
      if (nowMs - rec.atMs > RELEASE_SETTLE_GUARD_TTL_MS) {
        this.released.delete(id);
      }
    }
  }
}
