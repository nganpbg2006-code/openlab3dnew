import type { SceneInstance } from './kieu-du-lieu';

/**
 * Đợt sửa 2026-12-04 việc 3 — Lấy mẩu giấy chỉ thị ra khỏi bình/cốc.
 *
 * Vấn đề: mẩu giấy đã nhúng nằm TRONG bình thủy tinh; tia ray chạm thành
 * bình trước nên bấm/kéo chỉ trúng bình, không bao giờ chạm tới giấy.
 * Cách nhận biết giấy "đang nhúng": dải nghiêng (rotationRad[2] =
 * dipTiltRadZ ≠ 0, App ghi khi nhúng); giấy nằm phẳng trên bàn có
 * rotationRad[2] = 0 (App phẳng lại khi kéo giấy ra khỏi bình).
 */

/** Các archetype mẩu giấy chỉ thị (pH vạn năng + quỳ tím đỏ/xanh). */
export const STRIP_ARCHETYPES = [
  'ph-paper-strip',
  'litmus-paper-strip-blue',
  'litmus-paper-strip-red',
] as const;

export function isStripArchetype(
  arch: string | undefined,
): arch is (typeof STRIP_ARCHETYPES)[number] {
  return (
    arch === 'ph-paper-strip' ||
    arch === 'litmus-paper-strip-blue' ||
    arch === 'litmus-paper-strip-red'
  );
}

/** Bình/cốc/đĩa có thể nhận dung dịch (cùng danh sách
 * `otherIsReceivingVessel` trong LabViewport3D.evaluateLabDockingTarget). */
export const RECEIVING_VESSEL_ARCHETYPES = [
  'graduated-cylinder',
  'beaker-250',
  'beaker-bomex-100',
  'thermal-heating-vessel',
  'overflow-can',
  'erlenmeyer-flask',
  'porcelain-dish',
  'evaporating-porcelain-dish',
  'distillation-flask',
  'glass-basin',
  'petri-dish',
] as const;

export function isReceivingVesselArchetype(arch: string | undefined): boolean {
  return (RECEIVING_VESSEL_ARCHETYPES as readonly string[]).includes(arch ?? '');
}

/** Mẩu giấy đang nhúng trong bình (dải nghiêng, đầu ngập trong dung dịch). */
export function isDippedStripInstance(
  inst: SceneInstance,
  arch: string | undefined,
): boolean {
  if (!isStripArchetype(arch)) return false;
  return Math.abs(inst.transform.rotationRad[2] ?? 0) > 0.01;
}

/**
 * Tìm mẩu giấy đang nhúng trong lòng 1 bình (vị trí XZ của giấy nằm trong
 * phạm vi miệng bình). Trả undefined khi bình không có giấy nhúng.
 */
export function findDippedStripInVessel(
  instances: SceneInstance[],
  vessel: SceneInstance,
  archetypeOf: (inst: SceneInstance) => string | undefined,
  maxXZDistM = 0.06,
): SceneInstance | undefined {
  const vp = vessel.transform.positionM;
  return instances.find((inst) => {
    if (inst.instanceId === vessel.instanceId || !inst.visible) return false;
    const arch = archetypeOf(inst);
    if (!isDippedStripInstance(inst, arch)) return false;
    const sp = inst.transform.positionM;
    return Math.hypot(sp[0] - vp[0], sp[2] - vp[2]) <= maxXZDistM;
  });
}
