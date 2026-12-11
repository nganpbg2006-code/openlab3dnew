import {
  LASER_BEAM_OFFSETS,
  LASER_NOZZLE_TIP_X,
  LENS_HALF_H,
  PRISM_SIDE,
  computeLensFocalLength,
} from './truy-vet-tia';
import type {
  FocusDangerAssessment,
  OpticalDeviceType,
  Vec2,
  WorldLaserSource,
  WorldOpticElement,
} from './kieu-du-lieu';

/**
 * Cảnh báo thấu kính nằm trong vùng tiêu điểm / quá sát nguồn laser.
 *
 * Vật lý của mô hình (mọi hằng số đều ghi rõ ở dưới — đây là mô hình
 * MÔ PHỎNG DẠY HỌC, không phải đo đạc an toàn laser thực tế):
 *
 * 1) Tiêu điểm thật F' của thấu kính hội tụ:
 *    - Chỉ thấu kính HỘI TỤ (converging, plano-convex, f > 0 theo công thức
 *      chế tạo thấu kính trong computeLensFocalLength) mới có tiêu điểm thật
 *      phía sau thấu kính. Thấu kính PHÂN KÌ (diverging, plano-concave,
 *      f < 0) chỉ có tiêu điểm ẢO (tia ló loe ra, đường kéo dài mới gặp nhau)
 *      nên chùm tia không bao giờ hội tụ thật — KHÔNG cảnh báo theo tiêu điểm.
 *    - F' = tâm thấu kính + f · û, với û là trục chính của thấu kính đã xoay
 *      về phía tia laser đang truyền tới (hướng chùm tia đi).
 *    - Một thấu kính khác (hoặc lăng kính) đặt đúng vào vùng quanh F' sẽ bị
 *      chùm tia đã hội tụ chiếu vào: tại đó chùm tia hẹp nhất (beam waist)
 *      nên mật độ công suất I = P / (π·w²) lớn nhất. Thủy tinh / lớp phủ hấp
 *      thụ một phần năng lượng → nóng cục bộ → ứng suất nhiệt → nứt, vỡ
 *      lớp phủ, trường hợp nặng có thể nổ tung và văng mảnh.
 *
 * 2) Bán kính chùm tia và mật độ công suất (mô hình chùm hội tụ hình nón):
 *    - Chùm tia tới tại mặt thấu kính có bán kính wL = 1,35 cm (nửa khoảng
 *      cách hai tia ngoài cùng, LASER_BEAM_OFFSETS = ±1,35 cm).
 *    - Cách tiêu điểm một khoảng dọc trục d, bán kính chùm tia theo tam giác
 *      đồng dạng: w(d) = wL · |d| / f, chặn dưới bởi eo tia hiệu dụng
 *      w0 = 0,02 cm (0,2 mm — gồm giới hạn nhiễu xạ λ·f/(π·wL) ≈ vài µm
 *      với λ = 650 nm cộng với quang sai của thấu kính học đường).
 *    - Công suất mô phỏng: mỗi tia laser 5 mW (đèn laser pointer lớp 3R
 *      điển hình, λ = 650 nm — code mô phỏng không lưu công suất thật nên
 *      đây là giả định ghi rõ để tính toán; P = 5 mW × số tia đang chiếu
 *      trúng thấu kính nguồn).
 *    - Ngưỡng an toàn mô phỏng cho kính học đường: I_an_toàn = 100 mW/cm²
 *      (chọn thấp hơn nhiều so với ngưỡng phá hủy thực của thủy tinh BK7
 *      để dạy thói quen an toàn; vượt ngưỡng này là “vùng nguy hiểm”).
 *    - Từ I(d) = P/(π·w(d)²) ≥ I_an_toàn suy ra khoảng dọc trục tối đa còn
 *      nguy hiểm: d_max = f · √(P/(π·I_an_toàn)) / wL.
 *    - Bán kính vùng nguy hiểm quanh F': R = min(0,25 · f ; d_max)
 *      (đồng thời thỏa gợi ý “khoảng cách tới tiêu điểm nhỏ hơn một phần
 *      tiêu cự”). Ví dụ thấu kính hội tụ f ≈ 11,9 cm, 3 tia (P = 15 mW):
 *      d_max ≈ 1,9 cm → R ≈ 1,9 cm.
 *    - Một thấu kính khác được coi là “nằm trong vùng nguy hiểm” khi tiêu
 *      điểm F' rơi vào trong bề rộng mặt kính của nó: |khoảng dọc trục tới
 *      F'| ≤ R và |khoảng ngang trục tới F'| ≤ nửa bề rộng mặt kính
 *      (thấu kính 4,4 cm, lăng kính 4,2 cm).
 *
 * 3) Thấu kính đặt quá sát cửa phát tia laser (ngưỡng riêng, không liên
 *    quan tiêu điểm — áp dụng cho mọi loại thấu kính vì đây là nguy cơ do
 *    sát nguồn, không phải do hội tụ):
 *    - Khoảng cách từ ĐIỂM GẦN NHẤT TRÊN MẶT KÍNH tới đầu vòi phát tia đang
 *      bật gần nhất < 4,0 cm: toàn bộ công suất dồn lên diện tích rất nhỏ
 *      của mặt kính (mỗi tia Ø ≈ 0,24 cm tại cửa phát → I ≈ 110 mW/cm²,
 *      đã vượt ngưỡng an toàn mô phỏng), đồng thời dễ chạm, trầy xước và
 *      tích nhiệt khi thao tác sát đèn.
 *    - Đo từ mặt kính (không phải tâm thấu kính): mặt kính rộng ±4,4 cm
 *      quanh tâm nên một thấu kính dí sát góc trước–bên của đèn, xoay chéo,
 *      có thể có tâm lùi sau mặt phẳng cửa phát hơn 1 cm trong khi mép
 *      kính vẫn cắt đường tia ngay trước cửa phát — đó chính là vị trí
 *      nguy hiểm nhất, không được bỏ sót chỉ vì tâm “không đi qua” theo
 *      hình học (lỗi đợt 3.1: đo từ tâm nên bỏ sót đúng trường hợp này).
 *    - Trường hợp này KHÔNG cần tia phải chiếu trúng mặt kính theo phép
 *      kiểm hình học (một thấu kính dí sát vào mặt trước của đèn, tâm hơi
 *      lùi sau mặt phẳng cửa phát, vẫn kề ngay cửa phát đang phát sáng —
 *      đó chính là vị trí nguy hiểm nhất, không được bỏ sót chỉ vì tia
 *      “không đi qua” mặt kính theo hình học).
 *    - Dung sai lùi sau mặt phẳng cửa phát: ĐIỂM GẦN NHẤT trên mặt kính
 *      được phép lùi sau mặt phẳng cửa phát tối đa 1,0 cm (mặt kính có bề
 *      dày hữu hạn, mặt trước vẫn chạm ngay cửa phát). Lùi xa hơn thì thấu
 *      kính đã nằm hẳn sau lưng đèn, không còn kề cửa phát → không cảnh báo.
 *
 * 4) Điều kiện bắt buộc:
 *    - Trường hợp A (tiêu điểm): laser đang BẬT (ít nhất một tia đang
 *      phát) và chùm tia đó thật sự chiếu trúng thấu kính nguồn (đường
 *      thẳng tia đi qua bề rộng mặt kính, thấu kính nằm phía trước cửa
 *      phát). Không có tia chiếu tới → không cảnh báo theo tiêu điểm.
 *    - Trường hợp B (quá sát đèn): chỉ cần laser đang BẬT và tâm thấu
 *      kính nằm trong 4,0 cm của một đầu vòi phát đang bật (kèm dung sai
 *      lùi sau 1,0 cm ở trên) — không cần tia chiếu trúng mặt kính.
 */

/** Bước sóng laser mô phỏng (nm) — khớp ghi chú 650 nm trong LabViewport3D. */
export const LASER_WAVELENGTH_NM = 650;
/** Công suất mô phỏng của MỖI tia laser (mW). Giả định dạy học, xem ghi chú trên. */
export const LASER_POWER_PER_BEAM_MW = 5;
/** Ngưỡng mật độ công suất an toàn mô phỏng cho kính/lớp phủ học đường (mW/cm²). */
export const GLASS_SAFE_INTENSITY_MW_PER_CM2 = 100;
/** Bán kính eo tia hiệu dụng tại tiêu điểm (cm) — chặn dưới của w(d). */
export const EFFECTIVE_BEAM_WAIST_CM = 0.02;
/** Bán kính chùm tia tới tại mặt thấu kính (cm) = |offset tia ngoài cùng|. */
export const INCIDENT_BEAM_RADIUS_CM = 1.35;
/** Bán kính cửa phát của một tia laser (cm) — dùng cho mật độ công suất sát nguồn. */
export const LASER_APERTURE_RADIUS_CM = 0.12;
/** Vùng nguy hiểm quanh tiêu điểm tối đa bằng một phần tiêu cự. */
export const FOCUS_DANGER_FRACTION_OF_F = 0.25;
/** Ngưỡng “quá sát đèn laser”: tâm thấu kính cách đầu vòi phát gần nhất (cm). */
export const NEAR_LASER_DISTANCE_CM = 4.0;
/**
 * Dung sai lùi sau mặt phẳng cửa phát cho trường hợp quá sát đèn (cm):
 * tâm thấu kính được phép lùi sau mặt phẳng cửa phát tối đa chừng này —
 * mặt kính có bề dày hữu hạn nên mặt trước vẫn chạm ngay cửa phát khi tâm
 * hơi lùi; lùi xa hơn thì thấu kính đã nằm hẳn sau lưng đèn.
 */
export const NEAR_LASER_BEHIND_TOLERANCE_CM = 1.0;

/** Nửa bề rộng mặt kính theo phương ngang trục chính (cm). */
export function opticHalfSpanCm(type: OpticalDeviceType): number {
  return type === 'prism' ? PRISM_SIDE / 2 : LENS_HALF_H;
}

function isConvergingLens(
  type: OpticalDeviceType,
): type is 'converging' | 'plano-convex' {
  return type === 'converging' || type === 'plano-convex';
}

function isLens(type: OpticalDeviceType): boolean {
  return type !== 'prism';
}

interface BeamHit {
  /** Có tia đang bật nào chiếu trúng thấu kính không. */
  hits: boolean;
  /** Số tia đang bật chiếu trúng thấu kính (để tính tổng công suất). */
  hitBeamCount: number;
}

/**
 * Kiểm tra hình học: có tia laser đang bật nào đi qua bề rộng mặt kính
 * của thấu kính không (tia thẳng, thấu kính nằm phía trước cửa phát).
 * Đơn giản hóa: chưa xét thấu kính khác chắn giữa (tia bị chặn vẫn tính
 * là trúng) — xem phần hạn chế trong báo cáo.
 */
function beamLineHitsOptic(laser: WorldLaserSource, optic: WorldOpticElement): BeamHit {
  const dir: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };
  const perp: Vec2 = { x: -Math.sin(laser.angle), z: Math.cos(laser.angle) };
  const halfSpan = opticHalfSpanCm(optic.type);
  let hitBeamCount = 0;
  LASER_BEAM_OFFSETS.forEach((offset, beamIndex) => {
    if (!laser.beams[beamIndex]) return;
    const nozzle: Vec2 = {
      x: laser.x + LASER_NOZZLE_TIP_X * dir.x + offset * perp.x,
      z: laser.z + LASER_NOZZLE_TIP_X * dir.z + offset * perp.z,
    };
    const dx = optic.x - nozzle.x;
    const dz = optic.z - nozzle.z;
    const along = dx * dir.x + dz * dir.z; // khoảng dọc tia từ cửa phát tới thấu kính
    if (along <= 0) return; // thấu kính nằm sau lưng đèn laser
    const across = Math.abs(dx * perp.x + dz * perp.z); // khoảng ngang trục tia
    if (across < halfSpan) hitBeamCount += 1;
  });
  return { hits: hitBeamCount > 0, hitBeamCount };
}

/** Vị trí đầu vòi phát của một tia (cm, hệ raytracer). */
function nozzleTip(laser: WorldLaserSource, beamIndex: number): Vec2 {
  const dir: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };
  const perp: Vec2 = { x: -Math.sin(laser.angle), z: Math.cos(laser.angle) };
  const offset = LASER_BEAM_OFFSETS[beamIndex];
  return {
    x: laser.x + LASER_NOZZLE_TIP_X * dir.x + offset * perp.x,
    z: laser.z + LASER_NOZZLE_TIP_X * dir.z + offset * perp.z,
  };
}

/**
 * Đánh giá vùng nguy hiểm cho toàn bộ bàn quang học. Trả về trường hợp
 * nguy hiểm nhất (mật độ công suất / ngưỡng lớn nhất), hoặc null khi an toàn.
 * Trường hợp B (quá sát đèn) chỉ cần kề cửa phát đang bật, không cần tia
 * chiếu trúng mặt kính; trường hợp A (tiêu điểm) vẫn cần tia chiếu trúng
 * thấu kính nguồn.
 */
export function computeLensFocusDanger(
  lasers: WorldLaserSource[],
  optics: WorldOpticElement[],
): FocusDangerAssessment | null {
  let worst: FocusDangerAssessment | null = null;
  const consider = (candidate: FocusDangerAssessment) => {
    const ratio = candidate.intensityMwPerCm2 / candidate.safeIntensityMwPerCm2;
    const worstRatio = worst
      ? worst.intensityMwPerCm2 / worst.safeIntensityMwPerCm2
      : -Infinity;
    if (ratio > worstRatio) worst = candidate;
  };

  for (const source of optics) {
    for (const laser of lasers) {
      if (!laser.beams.some(Boolean)) continue;
      const activeBeamCount = laser.beams.filter(Boolean).length;
      const beamDir: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };

      // --- Trường hợp B: thấu kính đặt quá sát cửa phát tia laser ---
      // Đánh giá TRƯỚC và ĐỘC LẬP với phép kiểm “tia chiếu trúng mặt kính”:
      // đo từ ĐIỂM GẦN NHẤT TRÊN MẶT KÍNH tới đầu vòi (không đo từ tâm) —
      // mặt kính rộng ±4,4 cm quanh tâm nên một thấu kính dí sát góc
      // trước–bên của đèn, xoay chéo, có thể có tâm lùi sau mặt phẳng cửa
      // phát hơn 1 cm trong khi mép kính vẫn cắt đường tia ngay trước cửa
      // phát và kề sát đầu vòi đang phát sáng. Đo từ tâm sẽ bỏ sót đúng
      // vị trí nguy hiểm nhất này (lỗi đợt 3.1).
      if (isLens(source.type)) {
        // Hướng mặt kính: vuông góc với trục chính của thấu kính.
        const axis: Vec2 = { x: Math.cos(source.angle), z: Math.sin(source.angle) };
        const faceDir: Vec2 = { x: -axis.z, z: axis.x };
        const halfSpan = opticHalfSpanCm(source.type);
        let nearest = Infinity;
        LASER_BEAM_OFFSETS.forEach((_, beamIndex) => {
          if (!laser.beams[beamIndex]) return;
          const tip = nozzleTip(laser, beamIndex);
          // Điểm trên mặt kính gần đầu vòi nhất: chiếu (đầu vòi − tâm)
          // lên hướng mặt kính, kẹp trong ±nửa bề rộng mặt kính.
          const relX = tip.x - source.x;
          const relZ = tip.z - source.z;
          const t = Math.min(
            halfSpan,
            Math.max(-halfSpan, relX * faceDir.x + relZ * faceDir.z),
          );
          const px = source.x + faceDir.x * t;
          const pz = source.z + faceDir.z * t;
          const dx = px - tip.x;
          const dz = pz - tip.z;
          // Khoảng dọc tia từ cửa phát tới điểm kính gần nhất: điểm kính
          // nằm phía trước cửa phát thì along > 0; dí sát đèn thì along
          // ≈ 0 hoặc hơi âm (mặt kính hơi lùi sau mặt phẳng cửa phát).
          const along = dx * beamDir.x + dz * beamDir.z;
          if (along < -NEAR_LASER_BEHIND_TOLERANCE_CM) return;
          const d = Math.hypot(dx, dz);
          if (d < nearest) nearest = d;
        });
        if (nearest < NEAR_LASER_DISTANCE_CM) {
          const intensity =
            LASER_POWER_PER_BEAM_MW /
            (Math.PI * LASER_APERTURE_RADIUS_CM * LASER_APERTURE_RADIUS_CM);
          consider({
            kind: 'near-laser',
            sourceLensId: source.id,
            sourceLensType: source.type,
            victimOpticId: null,
            victimOpticType: null,
            focalLengthCm: isConvergingLens(source.type)
              ? computeLensFocalLength(source.type, source.ior)
              : null,
            focusX: null,
            focusZ: null,
            distanceCm: nearest,
            dangerRadiusCm: NEAR_LASER_DISTANCE_CM,
            intensityMwPerCm2: intensity,
            safeIntensityMwPerCm2: GLASS_SAFE_INTENSITY_MW_PER_CM2,
            activeBeamCount,
          });
        }
      }

      // --- Trường hợp A: thấu kính khác nằm trong vùng tiêu điểm thật F' ---
      // Cần tia thật sự chiếu trúng thấu kính nguồn thì mới có chùm hội tụ.
      const hit = beamLineHitsOptic(laser, source);
      if (!hit.hits) continue;
      const powerMw = LASER_POWER_PER_BEAM_MW * hit.hitBeamCount;

      if (isConvergingLens(source.type)) {
        const f = computeLensFocalLength(source.type, source.ior);
        if (Number.isFinite(f) && f > 0) {
          // Trục chính xoay về phía tia đang truyền tới (tiêu điểm ảnh ở phía sau thấu kính).
          let axis: Vec2 = { x: Math.cos(source.angle), z: Math.sin(source.angle) };
          if (axis.x * beamDir.x + axis.z * beamDir.z < 0) {
            axis = { x: -axis.x, z: -axis.z };
          }
          const focus: Vec2 = {
            x: source.x + axis.x * f,
            z: source.z + axis.z * f,
          };
          // d_max từ I(d) ≥ I_an_toàn; R = min(0,25·f ; d_max).
          const wSafe = Math.sqrt(powerMw / (Math.PI * GLASS_SAFE_INTENSITY_MW_PER_CM2));
          const dMax = (f * wSafe) / INCIDENT_BEAM_RADIUS_CM;
          const dangerRadius = Math.min(FOCUS_DANGER_FRACTION_OF_F * f, dMax);
          for (const victim of optics) {
            if (victim.id === source.id) continue;
            const vx = victim.x - focus.x;
            const vz = victim.z - focus.z;
            const axial = vx * beamDir.x + vz * beamDir.z;
            const perpDist = Math.abs(vx * beamDir.z - vz * beamDir.x);
            if (Math.abs(axial) > dangerRadius) continue;
            if (perpDist > opticHalfSpanCm(victim.type)) continue;
            // Mật độ công suất tại vị trí thấu kính bị chiếu.
            const w = Math.max(
              EFFECTIVE_BEAM_WAIST_CM,
              (INCIDENT_BEAM_RADIUS_CM * Math.abs(axial)) / f,
            );
            const intensity = powerMw / (Math.PI * w * w);
            consider({
              kind: 'focus',
              sourceLensId: source.id,
              sourceLensType: source.type,
              victimOpticId: victim.id,
              victimOpticType: victim.type,
              focalLengthCm: f,
              focusX: focus.x,
              focusZ: focus.z,
              distanceCm: Math.hypot(vx, vz),
              dangerRadiusCm: dangerRadius,
              intensityMwPerCm2: intensity,
              safeIntensityMwPerCm2: GLASS_SAFE_INTENSITY_MW_PER_CM2,
              activeBeamCount: hit.hitBeamCount,
            });
          }
        }
      }

    }
  }
  return worst;
}
