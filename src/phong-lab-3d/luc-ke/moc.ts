import * as THREE from 'three';
import { DYNAMOMETER_SPECS, type DynamometerId } from './cau-hinh';

/**
 * Móc vật có móc vào lực kế lò xo STB — logic thuần (không React), dùng chung
 * cho dock kéo-thả trong LabViewport3D, reconcile trong App.tsx và panel điều khiển.
 *
 * Quy ước vật lý (ghi rõ để dạy học trung thực):
 * - Trọng lượng vật: P = m·g với g = 9,81 m/s² — khớp hệ số 0.00981 mà App.tsx
 *   đã dùng cho lực kế 5N cũ và dossier thiết bị ("P = m × 9.81 m/s²").
 *   SGK KHTN THCS thường lấy g ≈ 10 m/s² để tính nhẩm (quả nặng 100 g ≈ 1,0 N);
 *   app dùng 9,81 nên quả nặng 100 g cho P = 0,98 N — panel hiển thị cả hai cách
 *   đọc để học sinh không bối rối.
 * - Lò xo giãn theo định luật Hooke: F = k·Δx. Trong mô hình 3D, độ giãn được
 *   nội suy mượt bằng hệ lò xo – giảm chấn sẵn có của DynamometerInstance
 *   (recoilStiffness / recoilDamping theo từng loại lực kế), kim chỉ dừng đúng
 *   vạch sau khi lò xo ổn định. Module này chỉ tính LỰC, không tự ý đặt độ giãn.
 * - Chỉ móc được khi tổng trọng lượng ≤ giới hạn đo (GHĐ) của lực kế. Vượt GHĐ
 *   thì KHÔNG cho móc (không được cho số đọc sai vượt thang).
 */

export const DYNAMOMETER_GRAVITY_MPS2 = 9.81;

/** Tên slot gắn đã có sẵn trong kiểu SceneInstanceState — dùng chung với lực kế 5N cũ. */
export const DYNAMOMETER_HOOK_SLOT = 'dynamometer-hook' as const;

/** Bán kính bắt dính khi kéo vật lại gần móc dưới của lực kế (m) — khớp dock của lực kế 5N cũ. */
export const DYNAMOMETER_HOOK_SNAP_RADIUS_M = 0.105;

/** Độ chồng lấn (m) giữa khuyên vật và móc để nhìn như đã móc vào nhau trong 3D. */
export const DYNAMOMETER_HOOK_INTERLOCK_M = 0.004;

/** Chiều cao mặc định (m) khi không tra được boundingBox của vật. */
export const DYNAMOMETER_HOOK_DEFAULT_WEIGHT_HEIGHT_M = 0.035;

/** Khối lượng mặc định (g) khi vật không có referenceMass — khớp App.tsx. */
export const DYNAMOMETER_HOOK_DEFAULT_MASS_G = 66.25;

/**
 * Các archetype được coi là "vật có thể móc" — gương của điều kiện
 * `isSpecimenOrWeight` trong LabViewport3D (cộng thêm kind === 'specimen').
 * Quả nặng trong hộp mômen lực (6 × 100 g) và quả cân Roberval KHÔNG nằm ở đây:
 * chúng là vật con bên trong hộp/cân, không phải instance tự do nên chưa kéo
 * ra móc vào lực kế được.
 */
export const DYNAMOMETER_HOOKABLE_ARCHETYPES: readonly string[] = [
  'calibration-weight',
  'pascal-weight-100g',
  'copper-wire-ring-3g',
  'solid-cylinder',
  'solid-sphere',
  'solid-block',
  'hollow-cylinder',
];

/** Ba archetype lực kế lò xo STB có móc treo dưới. */
export const DYNAMOMETER_STB_ARCHETYPES: readonly string[] = [
  'spring-dynamometer-stb-1n',
  'spring-dynamometer-stb-2-5n',
  'spring-dynamometer-stb-5n',
];

export function getDynamometerMaxForceNByArchetype(
  archetype: string,
): number | null {
  if (archetype === 'spring-dynamometer-stb-1n') return 1.0;
  if (archetype === 'spring-dynamometer-stb-2-5n') return 2.5;
  if (archetype === 'spring-dynamometer-stb-5n') return 5.0;
  return null;
}

export function getDynamometerSpecForId(unitId: DynamometerId) {
  return (
    DYNAMOMETER_SPECS.find((s) => s.id === unitId) ?? DYNAMOMETER_SPECS[0]
  );
}

/** Trọng lượng P = m·g (N), m tính bằng gam. */
export function weightForceN(
  massG: number,
  gravityMps2: number = DYNAMOMETER_GRAVITY_MPS2,
): number {
  if (!Number.isFinite(massG) || massG <= 0) return 0;
  return (massG / 1000) * gravityMps2;
}

/**
 * Trọng lượng theo đơn vị gam lực (gf): 1 gam lực là trọng lượng của khối
 * lượng 1 g nên số gam lực bằng đúng số gam. Thang chia của lực kế hiển thị
 * song song Newton và gam lực.
 */
export function weightGramForce(massG: number): number {
  return Math.max(0, Number.isFinite(massG) ? massG : 0);
}

/** Làm tròn số đọc về đúng độ chia nhỏ nhất (ĐCNN) của thang chia. */
export function roundToLeastCount(forceN: number, leastCountN: number): number {
  if (!Number.isFinite(forceN) || forceN <= 0) return 0;
  if (!Number.isFinite(leastCountN) || leastCountN <= 0) return forceN;
  return Math.round(forceN / leastCountN) * leastCountN;
}

export interface DynamometerHookLoadEvaluation {
  allowed: boolean;
  candidateMassG: number;
  candidateForceN: number;
  existingMassG: number;
  totalMassG: number;
  totalForceN: number;
  maxForceN: number;
  overByN: number;
  message: string;
}

/**
 * Đánh giá xem có móc thêm được một vật lên lực kế không. Tổng trọng lượng
 * tính trên TẤT CẢ vật đang móc cộng vật sắp móc (lực kế chịu tổng tải).
 */
export function evaluateDynamometerHookLoad(args: {
  maxForceN: number;
  existingMassesG: readonly number[];
  candidateMassG: number;
  gravityMps2?: number;
}): DynamometerHookLoadEvaluation {
  const gravityMps2 = args.gravityMps2 ?? DYNAMOMETER_GRAVITY_MPS2;
  const existingMassG = args.existingMassesG.reduce(
    (acc, m) => acc + (Number.isFinite(m) ? Math.max(0, m) : 0),
    0,
  );
  const candidateMassG = Number.isFinite(args.candidateMassG)
    ? Math.max(0, args.candidateMassG)
    : 0;
  const totalMassG = existingMassG + candidateMassG;
  const candidateForceN = weightForceN(candidateMassG, gravityMps2);
  const totalForceN = weightForceN(totalMassG, gravityMps2);
  const allowed = totalForceN <= args.maxForceN + 1e-9;
  const overByN = Math.max(0, totalForceN - args.maxForceN);
  const message = allowed
    ? `Móc được: tổng trọng lượng P = ${totalForceN.toFixed(2)} N (≤ giới hạn đo ${args.maxForceN} N).`
    : `Vật quá nặng, vượt quá giới hạn đo ${args.maxForceN} N của lực kế — hãy chọn quả cân nhẹ hơn hoặc dùng lực kế có giới hạn lớn hơn (tổng trọng lượng P = ${totalForceN.toFixed(2)} N).`;
  return {
    allowed,
    candidateMassG,
    candidateForceN,
    existingMassG,
    totalMassG,
    totalForceN,
    maxForceN: args.maxForceN,
    overByN,
    message,
  };
}

/**
 * Tọa độ Y của vật thứ `index` khi treo chồng dưới móc (neo 'base-center':
 * gốc tọa độ ở tâm đáy vật). Vật 0 móc trực tiếp vào móc, các vật sau treo
 * nối tiếp bên dưới vật trước, mỗi mối nối chồng lên nhau một đoạn
 * DYNAMOMETER_HOOK_INTERLOCK_M cho giống như khuyên móc vào nhau.
 */
export function computeHookedWeightTargetY(
  hookTipWorldY: number,
  heightsM: readonly number[],
  index: number,
): number {
  const clampedIndex = Math.max(0, Math.min(index, heightsM.length - 1));
  let prefixM = 0;
  for (let i = 0; i < clampedIndex; i++) {
    prefixM += heightsM[i];
  }
  const heightM =
    heightsM[clampedIndex] ?? DYNAMOMETER_HOOK_DEFAULT_WEIGHT_HEIGHT_M;
  return (
    hookTipWorldY -
    prefixM -
    heightM +
    DYNAMOMETER_HOOK_INTERLOCK_M * (clampedIndex + 1)
  );
}

/** Vị trí 3D đầy đủ của vật đang treo (thẳng dưới móc, cùng X/Z với móc). */
export function computeHookedWeightTargetPos(
  hookTipWorld: THREE.Vector3,
  heightsM: readonly number[],
  index: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  out.set(
    hookTipWorld.x,
    computeHookedWeightTargetY(hookTipWorld.y, heightsM, index),
    hookTipWorld.z,
  );
  return out;
}

/**
 * Khoảng cách bắt dính móc lực kế, tính ĐÚNG THỊ SAI (đợt sửa 3.3, LỖI 3).
 *
 * Người dùng ngắm thẳng vào MÓC treo lơ lửng trên cao (móc dưới của lực kế
 * STB đang treo trên giá cao hơn mặt bàn ~20 cm), nhưng vị trí kéo-thả
 * (worldX/worldZ) là giao của tia chuột với MẶT BÀN — tia này chiếu xuống
 * mặt bàn bị lệch ngang khoảng `chiều cao móc / tan(góc tia)` so với tâm
 * lực kế. Ở góc nhìn phối cảnh mặc định, độ lệch ~0,2 m, gấp đôi bán kính
 * snap 0,105 m, nên ngắm đúng móc vẫn không bao giờ dock (đây là lý do
 * móc quả cân 50 g vào lực kế STB 1 N thất bại sau ~10 lần kéo, trong khi
 * dock lực kế 5N cũ vẫn đạt — dock cũ đặt vật NGAY MẶT BÀN cạnh lực kế
 * nên đo mặt bàn là đúng, không bị thị sai).
 *
 * Cách tính: lấy min của (a) khoảng cách mặt bàn từ điểm kéo tới tâm móc
 * và (b) khoảng cách trên mặt phẳng ngang qua móc (giao tia chuột với mặt
 * phẳng y = hookWorld.y) tới tâm móc. Cùng cách khối 2.96b (treo lực kế
 * lên giá đỡ) đã làm trong LabViewport3D. `elevatedX/Z = null` khi tia
 * song song mặt phẳng (không có giao điểm) thì chỉ dùng khoảng cách mặt bàn.
 * Độ lệch đo được bằng test hình học (kiem-thu/vong-33-keo-moc.test.ts):
 * ngắm thẳng vào móc cao 20 cm, đo mặt bàn lệch tới 45,7 cm — gấp 4 lần
 * bán kính snap 0,105 m.
 */
export function hookSnapDistanceM(
  groundX: number,
  groundZ: number,
  hookX: number,
  hookZ: number,
  elevatedX: number | null,
  elevatedZ: number | null,
): number {
  const groundDist = Math.hypot(groundX - hookX, groundZ - hookZ);
  if (elevatedX === null || elevatedZ === null) return groundDist;
  return Math.min(groundDist, Math.hypot(elevatedX - hookX, elevatedZ - hookZ));
}

/**
 * Khoảng hở (m) để móc chữ S của quả nặng móc lực kế ôm đúng vào lưng móc
 * dưới của lực kế STB, và bước xếp chồng (m) giữa các quả nặng nối tiếp nhau.
 */
export const MOMENT_WEIGHT_DYN_HOOK_GAP_M = 0.0045;
export const MOMENT_WEIGHT_DYN_STACK_PITCH_M = 0.078 * 0.65;

/**
 * Tổng chiều dài thẳng đứng (m) chiếm bởi các vật độc lập đang móc trước
 * trên cùng một lực kế (nếu có), để quả nặng móc nối tiếp treo ngay bên dưới.
 */
export function computeStandaloneHookStackSpanM(
  heightsM: readonly number[],
): number {
  if (heightsM.length === 0) return 0;
  let sumH = 0;
  for (let i = 0; i < heightsM.length; i++) {
    sumH += heightsM[i];
  }
  return Math.max(0, sumH - DYNAMOMETER_HOOK_INTERLOCK_M * heightsM.length + 0.004);
}

/**
 * Vị trí thế giới của quả nặng từ hộp quả nặng móc treo (gốc ở đỉnh móc S)
 * khi đang treo thẳng đứng dưới móc lực kế.
 */
export function computeMomentWeightDynamometerTargetPos(
  hookTipWorld: THREE.Vector3,
  standaloneBottomOffsetM: number,
  dynStackIndex: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const idx = Math.max(0, dynStackIndex);
  out.set(
    hookTipWorld.x,
    hookTipWorld.y -
      MOMENT_WEIGHT_DYN_HOOK_GAP_M -
      Math.max(0, standaloneBottomOffsetM) -
      idx * MOMENT_WEIGHT_DYN_STACK_PITCH_M,
    hookTipWorld.z,
  );
  return out;
}
