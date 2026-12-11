/**
 * Test gắp natri bằng kẹp — LỖI CHÍNH Preview vòng 2 (05/12/2026).
 *
 * Tran báo 23:55 2026-12-05: kẹp đã sát lọ natri đã mở nắp, nút "Gắp mẫu"
 * đã mở khóa và đổi nhãn thành "Gắp mẩu natri", nhưng bấm 3 lần thì kẹp
 * vẫn "Kẹp đang trống", bước thí nghiệm vẫn 2/8.
 *
 * Nguyên nhân gốc: đường bấm nút đi qua handleTongsGrabSodium ->
 * dispatchNaClAction({type:'take-sodium', toolsReady: naClToolsReady()})
 * mà naClToolsReady() đòi dao + kẹp + MUỖNG ĐỐT; trong Preview không có
 * muỗng đốt trên bàn nên engine chặn take-sodium, chỉ hiện toast thoáng
 * qua — người dùng tưởng nút hỏng. (Test cũ chỉ kiểm chứng
 * findTongsNearbyAction tìm đúng slot, không mô phỏng đường bấm nút.)
 *
 * Sửa: gắp natri chỉ cần dao + kẹp (isNaClGrabReady); muỗng đốt chỉ cần
 * ở bước sau khi đặt mẩu vào muỗng để đun. Test này mô phỏng đúng đường
 * bấm nút ở trạng thái Preview (không có muỗng đốt trên bàn) + vòng gợi
 * ý + giữ lại khối lượng đã chọn.
 *
 *  A. Đường bấm nút gắp (không có muỗng đốt trên bàn).
 *  B. Vòng sáng gợi ý gắp (màu hổ phách, vành dày, hiện cả khi kẹp trống
 *     ở gần lọ mà không cần chọn/kéo).
 *  C. Khối lượng đã chọn được giữ lại khi mở lại panel (round-trip qua
 *     patch instanceState).
 *
 * Chạy bằng: npx tsx kiem-thu/gap-natri-bang-kep.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 */

import * as THREE from 'three';
import {
  initialNaClState,
  naClInstancePatchFromState,
  naClReduce,
  naClStateFromInstance,
  type NaClState,
} from '../src/phong-lab-3d/natri-clo/dong-co';
import { buildSodiumBottleModel } from '../src/phong-lab-3d/natri-clo-3d';
import {
  isNaClGrabReady,
  resolveTongsSodiumGrabTarget,
  sodiumPickupRingVisible,
} from '../src/nghiep-vu/kep-gap-gap-natri';
import {
  findTongsNearbyAction,
  type TongsHeldState,
  type TongsPeer,
} from '../src/nghiep-vu/kep-gap-mang-mau';

/** Giả lập document tối thiểu để build model 3D (nhãn canvas) trong Node. */
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function approx(a: number, b: number, eps = 0.001): boolean {
  return Math.abs(a - b) <= eps;
}

/** Trạng thái Preview vòng 2: dao + kẹp trên bàn, KHÔNG có muỗng đốt. */
const ARCHS_PREVIEW_NO_SPOON = new Set(['sodium-knife', 'metal-tongs']);

/** State đã bật đồ bảo hộ + mở nắp + chọn mẩu 0,5 g (sẵn sàng gắp). */
function stateReadyToGrab(): NaClState {
  let s = initialNaClState();
  s = naClReduce(s, { type: 'toggle-ppe' }).state;
  s = naClReduce(s, { type: 'open-sodium-cap' }).state;
  s = naClReduce(s, { type: 'choose-mass', massG: 0.5 }).state;
  return s;
}

function testGrabButtonPath(): void {
  console.log('A. Đường bấm nút "Gắp mẩu natri" (trạng thái Preview: không muỗng đốt):');
  check(
    'A1. Chỉ dao + kẹp (không muỗng đốt) → ĐỦ điều kiện gắp',
    isNaClGrabReady(ARCHS_PREVIEW_NO_SPOON) === true,
  );
  check(
    'A2. Chỉ có kẹp (thiếu dao) → CHƯA đủ điều kiện gắp',
    isNaClGrabReady(new Set(['metal-tongs'])) === false,
  );
  check(
    'A3. Dao + kẹp + muỗng đốt → vẫn đủ điều kiện gắp',
    isNaClGrabReady(
      new Set(['sodium-knife', 'metal-tongs', 'combustion-spoon']),
    ) === true,
  );
  check(
    'A4. Chỉ dao + muỗng (thiếu kẹp) → CHƯA đủ điều kiện gắp',
    isNaClGrabReady(new Set(['sodium-knife', 'combustion-spoon'])) === false,
  );

  // Nút "Gắp mẫu" mở khóa đúng như Preview: kẹp sát lọ đã mở nắp.
  const bottlePeer = (capOpen: boolean): TongsPeer => ({
    instanceId: 'inst-sodium-bottle',
    archetype: 'chemical-bottle-na-metal',
    positionM: [0.3, 0, 0.2],
    state: { naClSodiumCapOpen: capOpen },
  });
  const emptyHeld: TongsHeldState = {};
  const ctx = {
    naClFlaskPresent: true,
    naClSodiumTaken: false,
    naH2ODishPresent: false,
    naH2OBlockOnDish: false,
  };
  const slot = findTongsNearbyAction([0.3, 0, 0.2], emptyHeld, [bottlePeer(true)], ctx);
  check(
    'A5. Kẹp sát lọ đã mở nắp + có bình clo → slot tongs-grab-sodium (nút mở khóa)',
    slot !== null && slot.slot === 'tongs-grab-sodium',
    slot ? `slot=${slot.slot}` : 'null',
  );
  check(
    'A6. Mục tiêu gắp của kẹp là bình Na + Cl₂ (chưa lấy natri)',
    resolveTongsSodiumGrabTarget(true, false, false, false) === 'na-cl',
  );

  // ĐƯỜNG BẤM NÚT ĐẦY ĐỦ: nút gọi take-sodium với điều kiện GẮP
  // (isNaClGrabReady), không phải điều kiện cũ (dao + kẹp + muỗng).
  const ready = stateReadyToGrab();
  check(
    'A7. Trước khi gắp: bước 1/8, chưa lấy natri',
    ready.stepIndex === 1 && ready.sodiumTaken === false,
    `step=${ready.stepIndex}`,
  );
  const grabbed = naClReduce(ready, {
    type: 'take-sodium',
    toolsReady: isNaClGrabReady(ARCHS_PREVIEW_NO_SPOON),
  });
  check(
    'A8. Bấm nút gắp khi KHÔNG có muỗng đốt → gắp ĐƯỢC (sodiumTaken, bước lên 2/8)',
    grabbed.ok === true &&
      grabbed.state.sodiumTaken === true &&
      grabbed.state.stepIndex === 2,
    `ok=${grabbed.ok} taken=${grabbed.state.sodiumTaken} step=${grabbed.state.stepIndex}`,
  );
  // Đối chứng: điều kiện cũ (đòi muỗng) chặn đúng trạng thái này.
  const blockedOld = naClReduce(ready, {
    type: 'take-sodium',
    toolsReady: false,
  });
  check(
    'A9. Đối chứng lỗi cũ: cùng trạng thái mà toolsReady=false (thiếu muỗng) → gắp BỊ CHẶN',
    blockedOld.ok === false && blockedOld.state.sodiumTaken === false,
  );
  // An toàn không bị phá: mẩu đỏ vẫn chặn dù đủ dao + kẹp.
  let redMass = initialNaClState();
  redMass = naClReduce(redMass, { type: 'toggle-ppe' }).state;
  redMass = naClReduce(redMass, { type: 'open-sodium-cap' }).state;
  redMass = naClReduce(redMass, { type: 'choose-mass', massG: 2 }).state;
  const redGrab = naClReduce(redMass, {
    type: 'take-sodium',
    toolsReady: isNaClGrabReady(ARCHS_PREVIEW_NO_SPOON),
  });
  check(
    'A10. Mẩu 2 g (mức đỏ) → vẫn BỊ CHẶN dù đủ dao + kẹp',
    redGrab.ok === false && redGrab.state.sodiumTaken === false,
  );
}

function testPickupRing(): void {
  console.log('B. Vòng sáng gợi ý gắp trên miệng lọ natri:');
  check(
    'B1. Nắp mở + kẹp trống Ở GẦN lọ (không chọn, không kéo) → vòng HIỆN',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: true,
    }) === true,
  );
  check(
    'B2. Nắp mở + kẹp trống ĐƯỢC CHỌN → vòng HIỆN',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: true,
      tongsNear: false,
    }) === true,
  );
  check(
    'B3. Nắp mở + đang KÉO kẹp vào slot gắp → vòng HIỆN',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: true,
      tongsSelectedEmpty: false,
      tongsNear: false,
    }) === true,
  );
  check(
    'B4. Nắp CÒN ĐÓNG + kẹp ở gần → vòng ẨN (chưa gắp được)',
    sodiumPickupRingVisible({
      capOpen: false,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: true,
    }) === false,
  );
  check(
    'B5. Nắp mở nhưng kẹp ở xa, không chọn, không kéo → vòng ẨN',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: false,
    }) === false,
  );
  const bottle = buildSodiumBottleModel();
  const ring = bottle.getObjectByName('na_pickup_ring') as THREE.Mesh | undefined;
  const geo = ring?.geometry as THREE.RingGeometry | undefined;
  check(
    'B6. Vòng gợi ý là vành dày RingGeometry(0,026 – 0,05) để nhìn rõ ở tỉ lệ bàn',
    geo !== undefined &&
      approx(geo.parameters.innerRadius, 0.026, 0.001) &&
      approx(geo.parameters.outerRadius, 0.05, 0.001),
    geo
      ? `trong=${geo.parameters.innerRadius} ngoài=${geo.parameters.outerRadius}`
      : 'không có vòng',
  );
}

function testMassRoundTrip(): void {
  console.log('C. Khối lượng đã chọn được giữ lại (round-trip qua patch):');
  let s = stateReadyToGrab();
  s = naClReduce(s, { type: 'choose-mass', massG: 1 }).state;
  const patch = naClInstancePatchFromState(s);
  check(
    'C1. Chọn 1 g → patch ghi naClSodiumMassG = 1',
    patch.naClSodiumMassG === 1,
    `patch=${patch.naClSodiumMassG}`,
  );
  const back = naClStateFromInstance(patch, 0, true);
  check(
    'C2. Đọc lại state từ patch → vẫn 1 g (không về 0,5 g mặc định)',
    back.sodiumMassG === 1,
    `mass=${back.sodiumMassG}`,
  );
  // Đổi 0,5 g → 1 g → mở lại panel vẫn 1 g.
  let s2 = stateReadyToGrab();
  s2 = naClReduce(s2, { type: 'choose-mass', massG: 1 }).state;
  const back2 = naClStateFromInstance(naClInstancePatchFromState(s2), 0, true);
  check(
    'C3. Chọn lại 1 g sau 0,5 g → đọc lại vẫn 1 g',
    back2.sodiumMassG === 1,
    `mass=${back2.sodiumMassG}`,
  );
}

function main(): void {
  testGrabButtonPath();
  testPickupRing();
  testMassRoundTrip();
  console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) process.exit(1);
}

main();
