/**
 * Góc xoay Y -> số độ hiển thị trong panel (module thuần, không phụ thuộc
 * React/three — test được trực tiếp bằng tsx).
 *
 * Quy ước dấu: góc quay Y trong Three.js tăng ngược chiều kim đồng hồ khi
 * nhìn từ trên xuống; số độ hiển thị dùng dấu trừ để 0° = hướng mặc định
 * và tăng theo chiều xoay phải của người dùng.
 */

/** Góc xoay Y (rad) -> số độ 0–359 để hiển thị trong panel. */
export function rotYToDeg360(rotY: number): number {
  let d = Math.round((-rotY * 180) / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}
