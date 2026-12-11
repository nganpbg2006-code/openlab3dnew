/**
 * Logic nguồn của Dao động kí — đợt sửa 3.8.
 *
 * Yêu cầu của Tran (nguyên văn ý chính): "dao động kí tôi không muốn nó
 * được ghim sẵn mà có chuôi rồi mình tự kéo chuột tự ghim, nếu chưa ghim
 * chưa mở nguồn thì màn hình không sáng".
 *
 * Mô hình mới (thay cho tự cắm theo khoảng cách ở đợt 2/3):
 * - Dây nguồn trắng gắn cố định một đầu vào ổ AC mặt sau của máy, đầu còn
 *   lại là phích cắm 3 chân TỰ DO — người dùng tự kéo phích tới ổ điện âm
 *   sàn để ghim (kéo ra là rút điện).
 * - Màn hình CRT chỉ sáng khi CẢ HAI điều kiện đúng: phích đã ghim VÀ
 *   công tắc nguồn đã bật. Chưa ghim HOẶC chưa bật nguồn → màn hình TỐI
 *   HOÀN TOÀN (không sóng, không sáng nền, không chữ, không đốm sáng),
 *   đèn báo nguồn cũng tắt.
 * - Dây vẽ lại động theo vị trí phích thật; đủ dài cho bố cục mặc định
 *   (máy gần tâm bàn, phích nằm cạnh ổ); máy kéo ra xa quá thì dây căng
 *   hết cỡ và hiện gợi ý — không tự rút phích.
 *
 * File này chỉ chứa logic thuần (không chạm Three.js scene) để unit test
 * kiểm chứng được không cần trình duyệt.
 */
import * as THREE from 'three';

/** Bán kính bắt dính phích cắm vào ổ âm sàn (khoảng cách ngang, mét). */
export const SCOPE_POWER_PLUG_SNAP_RADIUS_M = 0.1;
/** Bán kính hiện vòng sáng gợi ý ghim khi đang kéo phích (mét). */
export const SCOPE_POWER_PLUG_HINT_RADIUS_M = 0.25;
/** Độ dài dây nguồn (tổng độ dài đường đi luồn gầm bàn khi cắm ổ âm sàn, mét). */
export const SCOPE_POWER_CORD_LENGTH_M = 2.6;
/**
 * Chiều dài kéo tối đa vật lí từ ổ AC mặt sau Dao động kí tới phích cắm (mét).
 * Theo tỷ lệ bàn 2.0 × 1.0 m: đủ kéo tới ổ âm sàn (cách ~1.0 m 3D) mà không
 * thể kéo dây đi vô hạn.
 */
export const SCOPE_POWER_MAX_CABLE_LENGTH_M = 1.5;
/** Bán kính tiết diện dây nguồn (mét). */
export const SCOPE_POWER_CABLE_RADIUS_M = 0.0045;
/** Số đốt dọc và vòng tròn cố định của TubeGeometry để cập nhật buffer tại chỗ 60 FPS. */
export const SCOPE_POWER_CABLE_TUBULAR_SEGMENTS = 64;
export const SCOPE_POWER_CABLE_RADIAL_SEGMENTS = 10;
/** Điểm gắn cứng đầu dây tại đuôi cao su (mặt +Z) trong hệ cục bộ của powerPlugGroup. */
export const SCOPE_POWER_PLUG_TAIL_LOCAL = { x: 0, y: 0.015, z: 0.054 };
/** Vị trí nghỉ ban đầu của phích trên sàn, lệch so với tâm ổ âm sàn (mét). */
export const SCOPE_POWER_PLUG_REST_OFFSET_M = { x: 0.16, z: 0.12 };
/**
 * Vị trí nghỉ của phích TRÊN MẶT BÀN — theo đính chính của Tran 15:50 +07
 * ngày 2026-12-04: "BAN ĐẦU DÂY PHẢI Ở TRÊN BÀN" (thiết kế đợt 3.8 cũ để
 * phích trên sàn cạnh ổ — nay phích bắt đầu nằm trên mặt bàn gần dao động
 * kí, dây nằm gọn trên bàn, chưa ghim). Khoảng cách từ tâm máy ra sau (mét).
 */
export const SCOPE_POWER_PLUG_BENCH_REST_DIST_M = 0.3;
/** Cao độ phích khi nằm trên mặt bàn (mét trên mặt bàn). */
export const SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M = 0.002;
/** Giới hạn mặt bàn để phích nghỉ không rơi khỏi mép bàn (mét). */
export const SCOPE_POWER_PLUG_BENCH_LIMIT_M = { x: 1.22, z: 0.56 };
/** Cao độ gốc phích khi nằm nghiêng / kéo trên sàn (mét) — thân phích
 * (đáy ở y cục bộ = 0) ngồi sát sàn, chỉ nhích 2 mm để tránh z-fighting
 * với mặt sàn. */
export const SCOPE_POWER_PLUG_FLOOR_Y_M = 0.002;
/** Vị trí ổ 3 chấu phải (hàng trên) trên mô-đun ổ âm sàn đã bật lên
 * (hệ cục bộ của nhóm ổ, mét) — mặt trên mô-đun y = 0.034. */
export const SCOPE_POWER_SOCKET_LOCAL = { x: 0.02, y: 0.034, z: -0.022 };

/** Màn hình CRT chỉ sáng khi phích đã ghim VÀ nguồn đã bật. */
export function isScopeScreenLit(
  powerOn: boolean,
  pluggedIn: boolean,
): boolean {
  return powerOn && pluggedIn;
}

/** Khoảng cách ngang phích → tâm ổ cắm 3 chân (mét). */
export function scopePowerPlugDistanceM(
  plugX: number,
  plugZ: number,
  socketX: number,
  socketZ: number,
): number {
  return Math.hypot(plugX - socketX, plugZ - socketZ);
}

/** Thả phích trong bán kính này thì ghim vào ổ. */
export function shouldSnapScopePowerPlug(distM: number): boolean {
  return distM <= SCOPE_POWER_PLUG_SNAP_RADIUS_M;
}

/** Đang kéo phích trong bán kính này thì hiện vòng sáng gợi ý ghim. */
export function shouldShowScopePowerPlugHint(distM: number): boolean {
  return distM <= SCOPE_POWER_PLUG_HINT_RADIUS_M;
}

/** Vị trí nghỉ ban đầu của phích trên sàn (tọa độ thế giới), cạnh ổ âm sàn. */
export function scopePowerPlugRestWorld(
  outletWorldX: number,
  outletWorldZ: number,
): THREE.Vector3 {
  return new THREE.Vector3(
    outletWorldX + SCOPE_POWER_PLUG_REST_OFFSET_M.x,
    SCOPE_POWER_PLUG_FLOOR_Y_M,
    outletWorldZ + SCOPE_POWER_PLUG_REST_OFFSET_M.z,
  );
}

/**
 * Vị trí nghỉ của phích TRÊN MẶT BÀN, phía sau dao động kí (theo hướng
 * ổ AC mặt sau của máy), kẹp trong mép bàn để phích không rơi khỏi bàn.
 */
export function scopePowerPlugRestOnBenchWorld(
  scopeX: number,
  scopeZ: number,
  yaw: number,
  benchSurfaceY: number,
): THREE.Vector3 {
  const rearX = -Math.sin(yaw);
  const rearZ = -Math.cos(yaw);
  const x = THREE.MathUtils.clamp(
    scopeX + rearX * SCOPE_POWER_PLUG_BENCH_REST_DIST_M,
    -SCOPE_POWER_PLUG_BENCH_LIMIT_M.x,
    SCOPE_POWER_PLUG_BENCH_LIMIT_M.x,
  );
  const z = THREE.MathUtils.clamp(
    scopeZ + rearZ * SCOPE_POWER_PLUG_BENCH_REST_DIST_M,
    -SCOPE_POWER_PLUG_BENCH_LIMIT_M.z,
    SCOPE_POWER_PLUG_BENCH_LIMIT_M.z,
  );
  return new THREE.Vector3(
    x,
    benchSurfaceY + SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M,
    z,
  );
}

/** Phích có đang nằm trên mặt bàn không (để dây đi trên bàn thay vì luồn gầm bàn). */
export function isScopePowerPlugOnBench(
  plugY: number,
  benchSurfaceY: number,
): boolean {
  return plugY > benchSurfaceY - 0.05;
}

/**
 * Giới hạn vật lí vị trí phích cắm trong bán kính tối đa `maxLengthM` tính từ
 * cổng nguồn mặt sau `anchorPos`, giữ cao độ `>= minY` (không xuyên mặt bàn)
 * và trượt mượt dọc theo biên tròn khi kéo vượt tầm.
 */
export function clampScopePowerPlugPosition(
  anchorPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  maxLengthM = SCOPE_POWER_MAX_CABLE_LENGTH_M,
  minY = SCOPE_POWER_PLUG_FLOOR_Y_M,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const clampedY = Math.max(minY, targetPos.y);
  const dy = clampedY - anchorPos.y;
  const dx = targetPos.x - anchorPos.x;
  const dz = targetPos.z - anchorPos.z;
  const dist3D = Math.hypot(dx, dy, dz);
  if (dist3D <= maxLengthM || dist3D < 1e-9) {
    return out.set(targetPos.x, clampedY, targetPos.z);
  }

  // Giữ nguyên mặt phẳng ngang của phích (y = clampedY) bằng cách kẹp theo
  // giao tuyến hình cầu bán kính maxLengthM với mặt phẳng y = clampedY để
  // trượt mượt dọc biên tròn mà không nhấc bổng hay đâm xuyên bàn.
  if (Math.abs(dy) < maxLengthM - 1e-4) {
    const maxHoriz = Math.sqrt(Math.max(0, maxLengthM * maxLengthM - dy * dy));
    const horizLen = Math.hypot(dx, dz);
    const dirX = horizLen > 1e-6 ? dx / horizLen : 0;
    const dirZ = horizLen > 1e-6 ? dz / horizLen : -1;
    return out.set(
      anchorPos.x + dirX * maxHoriz,
      clampedY,
      anchorPos.z + dirZ * maxHoriz,
    );
  }

  // Dự phòng nếu khoảng lệch dọc đã chạm ngưỡng maxLengthM.
  const scale = maxLengthM / dist3D;
  return out.set(
    anchorPos.x + dx * scale,
    Math.max(minY, anchorPos.y + dy * scale),
    anchorPos.z + dz * scale,
  );
}

/**
 * Hệ số độ võng tự nhiên (1 khi dây chùng gần máy → giảm mượt về 0 khi
 * kéo sát tới giới hạn SCOPE_POWER_MAX_CABLE_LENGTH_M).
 */
export function computeScopePowerCableSagFactor(
  anchorPos: THREE.Vector3,
  endPos: THREE.Vector3,
  maxLengthM = SCOPE_POWER_MAX_CABLE_LENGTH_M,
): number {
  const dist = anchorPos.distanceTo(endPos);
  const stretch = THREE.MathUtils.clamp(dist / Math.max(1e-4, maxLengthM), 0, 1);
  return Math.pow(1 - stretch, 1.5);
}

/**
 * Tạo 5 điểm điều khiển CatmullRomCurve3 cho dây nguồn trên mặt bàn (~1.50 m):
 * - Điểm đầu gắn cứng tuyệt đối vào cổng nguồn mặt sau (`startPos`)
 * - Điểm cuối gắn cứng tuyệt đối vào đuôi phích (`tailPos`)
 * - Khi chùng/nằm trên bàn: dây uốn vòng tự nhiên tựa lên mặt bàn dài ~1.50 m
 *   (không xuyên mặt bàn, không cắt qua thân máy, không văng khỏi mép bàn),
 *   và duỗi thẳng mượt về 0 khi kéo căng tới `maxLengthM` (1.50 m).
 */
export function buildScopePowerBenchCurvePoints(
  startPos: THREE.Vector3,
  tailPos: THREE.Vector3,
  rearDirX: number,
  rearDirZ: number,
  benchSurfaceY: number,
  maxLengthM = SCOPE_POWER_MAX_CABLE_LENGTH_M,
  cableRadius = SCOPE_POWER_CABLE_RADIUS_M,
): THREE.Vector3[] {
  const dist = startPos.distanceTo(tailPos);
  const stretch = THREE.MathUtils.clamp(dist / Math.max(1e-4, maxLengthM), 0, 1);
  // Hệ số vòng cung sqrt(1 - stretch^2) bảo toàn độ dài dây ~1.50 m ở mọi khoảng kéo
  // và tiến về đúng 0 khi kéo căng hết tầm `maxLengthM`.
  const bow = Math.sqrt(Math.max(0, 1 - stretch * stretch));
  const sag = Math.pow(1 - stretch, 1.3);

  const sideX = -rearDirZ;
  const sideZ = rearDirX;

  const b1 = new THREE.Vector3().lerpVectors(startPos, tailPos, 0.24);
  const b2 = new THREE.Vector3().lerpVectors(startPos, tailPos, 0.5);
  const b3 = new THREE.Vector3().lerpVectors(startPos, tailPos, 0.78);

  const relTailX = tailPos.x - startPos.x;
  const relTailZ = tailPos.z - startPos.z;
  const relRear = relTailX * rearDirX + relTailZ * rearDirZ;
  const relSide = relTailX * sideX + relTailZ * sideZ;

  // Khi phích ở phía sau máy → vòng dây uốn gọn phía sau máy;
  // khi kéo vòng ra phía trước máy → dây lượn né thân máy sang bên kéo.
  const frontFactor = THREE.MathUtils.smoothstep(-relRear, 0.02, 0.28);
  const wrapSign = relSide >= 0 ? 1 : -1;

  const r1 = THREE.MathUtils.lerp(0.22, 0.28, frontFactor) * bow;
  const s1 = THREE.MathUtils.lerp(-0.35, 0.36 * wrapSign, frontFactor) * bow;
  const r2 = THREE.MathUtils.lerp(0.33, 0.26, frontFactor) * bow;
  const s2 = THREE.MathUtils.lerp(0.06, 0.64 * wrapSign, frontFactor) * bow;
  const r3 = THREE.MathUtils.lerp(0.0, -0.02, frontFactor) * bow;
  const s3 = THREE.MathUtils.lerp(0.3, 0.32 * wrapSign, frontFactor) * bow;

  let o1x = rearDirX * r1 + sideX * s1;
  let o1z = rearDirZ * r1 + sideZ * s1;
  let o2x = rearDirX * r2 + sideX * s2;
  let o2z = rearDirZ * r2 + sideZ * s2;
  let o3x = rearDirX * r3 + sideX * s3;
  let o3z = rearDirZ * r3 + sideZ * s3;

  // Giữ phần dây chùng nằm gọn trong mặt bàn (chỉ nén phần độ lệch dư, không bẻ dây khi căng).
  const dampAxis = (base: number, offset: number, minB: number, maxB: number): number => {
    const target = base + offset;
    if (target > maxB && offset > 1e-6) return Math.max(0, maxB - base);
    if (target < minB && offset < -1e-6) return Math.min(0, minB - base);
    return offset;
  };
  o1x = dampAxis(b1.x, o1x, -1.24, 1.24);
  o1z = dampAxis(b1.z, o1z, -0.58, 0.58);
  o2x = dampAxis(b2.x, o2x, -1.24, 1.24);
  o2z = dampAxis(b2.z, o2z, -0.58, 0.58);
  o3x = dampAxis(b3.x, o3x, -1.24, 1.24);
  o3z = dampAxis(b3.z, o3z, -0.58, 0.58);

  const clampPointAboveBench = (x: number, y: number, z: number): number => {
    const overBench = Math.abs(x) <= 1.31 && Math.abs(z) <= 0.64;
    return overBench ? Math.max(benchSurfaceY + cableRadius, y) : y;
  };

  const p1x = b1.x + o1x;
  const p1z = b1.z + o1z;
  const p1y = clampPointAboveBench(p1x, b1.y - 0.11 * sag, p1z);

  const p2x = b2.x + o2x;
  const p2z = b2.z + o2z;
  const p2y = clampPointAboveBench(p2x, b2.y - 0.12 * sag, p2z);

  const p3x = b3.x + o3x;
  const p3z = b3.z + o3z;
  const p3y = clampPointAboveBench(p3x, b3.y - 0.08 * sag, p3z);

  return [
    startPos.clone(),
    new THREE.Vector3(p1x, p1y, p1z),
    new THREE.Vector3(p2x, p2y, p2z),
    new THREE.Vector3(p3x, p3y, p3z),
    tailPos.clone(),
  ];
}

/** Vị trí miệng ổ 3 chân tròn trong tọa độ thế giới. */
export function scopePowerSocketWorld(
  outletGroup: THREE.Object3D,
): THREE.Vector3 {
  return outletGroup.localToWorld(
    new THREE.Vector3(
      SCOPE_POWER_SOCKET_LOCAL.x,
      SCOPE_POWER_SOCKET_LOCAL.y,
      SCOPE_POWER_SOCKET_LOCAL.z,
    ),
  );
}

/** Độ dài đường gấp khúc qua các điểm (mét) — dùng để biết dây đã căng chưa. */
export function polylineLengthM(points: THREE.Vector3[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += points[i].distanceTo(points[i - 1]);
  }
  return total;
}
