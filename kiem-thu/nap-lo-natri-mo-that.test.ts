/**
 * Test đường mở nắp lọ natri + gắp natri bằng kẹp (lỗi Preview vòng cuối
 * 05/12/2026): bấm "Mở nắp lọ natri" thì nút bấm được nhưng nắp lọ trong
 * khung 3D vẫn đậy nguyên, nút không đổi nhãn thành "Đậy nắp", các nút
 * chọn khối lượng mẫu vẫn mờ, kẹp gắp không hiện vòng sáng gợi ý và
 * không gắp được.
 *
 * Nguyên nhân: máy trạng thái chặn 'open-sodium-cap' khi chưa bật đồ bảo
 * hộ (đúng theo đặc tả: phải bật kính/găng trước khi thao tác hóa chất)
 * nhưng panel lọ natri không hiện lý do — người dùng tưởng nút hỏng.
 * Sửa: panel hiện rõ gợi ý + nút "Bật kính bảo hộ + găng tay" ngay tại
 * chỗ (dieu-khien-natri-clo.tsx); đường trạng thái nắp lọ (lọ là nguồn
 * duy nhất của cờ naClSodiumCapOpen) giữ nguyên.
 *
 * Test này khóa toàn bộ đường đi ở mức state + 3D (không cần trình duyệt):
 *  A. Máy trạng thái NaCl: mở nắp cần đồ bảo hộ; mở được → chọn khối
 *     lượng được → gắp được; patch ghi cờ nắp lên lọ.
 *  B. Vòng sáng gợi ý của kẹp (findTongsNearbyAction): nắp mở → có slot
 *     'tongs-grab-sodium'; nắp đóng → không có slot (đúng như Preview).
 *  C. Hoạt hình nắp 3D: nắp trượt sang cạnh lọ khi mở, về lại miệng lọ
 *     khi đậy.
 *
 * Chạy bằng: npx tsx kiem-thu/nap-lo-natri-mo-that.test.ts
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
import {
  buildSodiumBottleModel,
  stepNaClSodiumBottleAnimation,
} from '../src/phong-lab-3d/natri-clo-3d';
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

/** Mở nắp trong state đã bật đồ bảo hộ. */
function stateWithCapOpen(): NaClState {
  let s = initialNaClState();
  s = naClReduce(s, { type: 'toggle-ppe' }).state;
  s = naClReduce(s, { type: 'open-sodium-cap' }).state;
  return s;
}

function testReducerPath(): void {
  console.log('A. Máy trạng thái NaCl — mở nắp → chọn khối lượng → gắp:');
  const init = initialNaClState();
  check(
    'A1. Ban đầu: chưa bật đồ bảo hộ, nắp lọ đang đóng',
    init.ppeOn === false && init.sodiumCapOpen === false,
  );

  const blocked = naClReduce(init, { type: 'open-sodium-cap' });
  check(
    'A2. Chưa bật đồ bảo hộ → mở nắp BỊ CHẶN (đúng đặc tả), nắp vẫn đóng',
    blocked.ok === false && blocked.state.sodiumCapOpen === false,
    `hint="${blocked.hint ?? ''}"`,
  );

  const ppeOn = naClReduce(init, { type: 'toggle-ppe' }).state;
  check('A3. Bật đồ bảo hộ (toggle-ppe) → ppeOn = true', ppeOn.ppeOn === true);

  const opened = naClReduce(ppeOn, { type: 'open-sodium-cap' });
  check(
    'A4. Đã bật đồ bảo hộ → mở nắp ĐƯỢC, sodiumCapOpen = true',
    opened.ok === true && opened.state.sodiumCapOpen === true,
  );

  const massClosed = naClReduce(ppeOn, { type: 'choose-mass', massG: 0.5 });
  check(
    'A5. Nắp còn đóng → chọn khối lượng BỊ CHẶN',
    massClosed.ok === false && massClosed.state.sodiumMassG === null,
  );

  const massOk = naClReduce(opened.state, { type: 'choose-mass', massG: 0.5 });
  check(
    'A6. Nắp đã mở → chọn mẩu 0,5 g ĐƯỢC',
    massOk.ok === true && massOk.state.sodiumMassG === 0.5,
  );

  const noTools = naClReduce(massOk.state, {
    type: 'take-sodium',
    toolsReady: false,
  });
  check(
    'A7a. Chưa đủ dao + kẹp trên bàn → gắp BỊ CHẶN (muỗng đốt KHÔNG cần ở bước này)',
    noTools.ok === false && noTools.state.sodiumTaken === false,
  );
  const taken = naClReduce(massOk.state, {
    type: 'take-sodium',
    toolsReady: true,
  });
  check(
    'A7b. Đủ dụng cụ → gắp mẩu natri ĐƯỢC (sodiumTaken = true)',
    taken.ok === true && taken.state.sodiumTaken === true,
  );

  const closed = naClReduce(taken.state, { type: 'close-sodium-cap' });
  check(
    'A8. Đậy nắp lại → sodiumCapOpen = false, nút đổi nhãn "Đậy kín"',
    closed.ok === true && closed.state.sodiumCapOpen === false,
  );

  const patch = naClInstancePatchFromState(opened.state);
  check(
    'A9. Patch ghi lên lọ có naClSodiumCapOpen = true (cờ nắp lọ là nguồn duy nhất panel + 3D đọc)',
    patch.naClSodiumCapOpen === true,
  );
  const fromBottle = naClStateFromInstance(
    { naClSodiumCapOpen: true } as Parameters<
      typeof naClStateFromInstance
    >[0],
    0,
    true,
  );
  check(
    'A10. Đọc lại state từ cờ nắp trên lọ → sodiumCapOpen = true (không lệch cờ)',
    fromBottle.sodiumCapOpen === true,
  );
}

function testTongsGrabRing(): void {
  console.log('B. Vòng sáng gợi ý của kẹp gần lọ natri:');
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

  const open = findTongsNearbyAction(
    [0.3, 0, 0.2],
    emptyHeld,
    [bottlePeer(true)],
    ctx,
  );
  check(
    'B1. Nắp đã mở + bình clo trên bàn → có slot gắp natri (vòng sáng + nút "Gắp mẩu natri")',
    open !== null &&
      open.slot === 'tongs-grab-sodium' &&
      open.kind === 'sodium-na-cl' &&
      open.labelVi === 'Gắp mẩu natri',
    open ? `slot=${open.slot}` : 'null',
  );

  const closed = findTongsNearbyAction(
    [0.3, 0, 0.2],
    emptyHeld,
    [bottlePeer(false)],
    ctx,
  );
  check(
    'B2. Nắp còn đóng → KHÔNG có slot gắp (đúng như Preview: không vòng sáng, không gắp được)',
    closed === null,
  );

  const noFlask = findTongsNearbyAction([0.3, 0, 0.2], emptyHeld, [bottlePeer(true)], {
    ...ctx,
    naClFlaskPresent: false,
  });
  check(
    'B3. Nắp mở nhưng chưa có bình clo / đĩa Petri → không có gì để gắp',
    noFlask === null,
  );

  const holding = findTongsNearbyAction(
    [0.3, 0, 0.2],
    { naClTongsHolding: true },
    [bottlePeer(true)],
    ctx,
  );
  check(
    'B4. Kẹp đang cầm mẩu natri → không gắp thêm (không trả slot gắp)',
    holding === null || holding.action !== 'grab',
  );
}

function testLidAnimation(): void {
  console.log('C. Hoạt hình nắp lọ natri 3D:');
  const bottle = buildSodiumBottleModel();
  const cap = bottle.getObjectByName('na_cap');
  check('C0. Model lọ có nắp na_cap', cap !== undefined);
  if (!cap) return;

  const closedInst = {
    instanceState: { naClSodiumCapOpen: false },
  } as unknown as Parameters<typeof stepNaClSodiumBottleAnimation>[1];
  const openInst = {
    instanceState: { naClSodiumCapOpen: true },
  } as unknown as Parameters<typeof stepNaClSodiumBottleAnimation>[1];

  for (let i = 0; i < 200; i += 1) {
    stepNaClSodiumBottleAnimation(bottle, closedInst, 0.016);
  }
  check(
    'C1. Nắp đóng: nắp ở miệng lọ (y ≈ 0,11, không xoay)',
    approx(cap.position.y, 0.11, 0.005) && approx(cap.rotation.z, 0, 0.05),
    `pos=(${cap.position.x.toFixed(3)}, ${cap.position.y.toFixed(3)}, ${cap.position.z.toFixed(3)})`,
  );

  for (let i = 0; i < 200; i += 1) {
    stepNaClSodiumBottleAnimation(bottle, openInst, 0.016);
  }
  check(
    'C2. Nắp mở: nắp trượt sang cạnh lọ (x ≈ 0,085, y ≈ 0,012) và nghiêng',
    approx(cap.position.x, 0.085, 0.005) &&
      approx(cap.position.y, 0.012, 0.005) &&
      cap.rotation.z > 1,
    `pos=(${cap.position.x.toFixed(3)}, ${cap.position.y.toFixed(3)}, ${cap.position.z.toFixed(3)}) rot.z=${cap.rotation.z.toFixed(2)}`,
  );

  for (let i = 0; i < 200; i += 1) {
    stepNaClSodiumBottleAnimation(bottle, closedInst, 0.016);
  }
  check(
    'C3. Đậy lại: nắp về miệng lọ (y ≈ 0,11)',
    approx(cap.position.y, 0.11, 0.005),
    `y=${cap.position.y.toFixed(3)}`,
  );
}

function main(): void {
  testReducerPath();
  testTongsGrabRing();
  testLidAnimation();
  console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) process.exit(1);
}

main();
