/**
 * Test thí nghiệm Dây sắt + Clo → Sắt(III) chloride (2Fe + 3Cl₂ → 2FeCl₃).
 * Chạy bằng: npx tsx kiem-thu/sat-clo.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 4 tầng:
 *  A. Test thuần logic định lượng: feClStoich — n(Cl₂) trong bình 250 mL,
 *     điểm vừa đủ ~0,38 g Fe, dây chuẩn 1 g → Cl₂ hết / Fe dư 0,62 g /
 *     FeCl₃ 1,09 g, dây 0,2 g → Fe hết / Cl₂ dư 117 mL, 0 g → không phản
 *     ứng, dung dịch FeCl₃ pH ≈ 2–3 (quỳ tím xanh → đỏ).
 *  B. Test quy trình 9 bước bắt buộc đúng thứ tự (sai thứ tự thì không
 *     chạy + gợi ý đúng), tiến trình phản ứng 8 s + nguội 4 s qua tick.
 *  C. Test 8 trường hợp sai/nguy hiểm (mục 3 spec, 5 đỏ + 3 vàng):
 *     đúng mức đỏ/vàng, đúng id cảnh báo, tắt khi sửa lại đúng, mức đỏ
 *     ưu tiên hơn vàng. (Trường hợp mở bình khi tủ hút tắt đã xóa cùng
 *     tủ hút — mở bình giờ mở được luôn + cảnh báo khí 3 giây.)
 *  D. Test tích hợp qua model thật: FeCl3D (dây sắt cuộn lò xo, bình
 *     tia, hiệu ứng trong bình clo) + lọ natri tinh chỉnh + catalog 129
 *     mục + buildProceduralEquipmentGroup + mapping instanceState +
 *     danger store.
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  applyFeClWashBottleState,
  applyFeClWireState,
  buildFeClFlaskVisuals,
  buildIronWireCoilModel,
  buildWashBottleModel,
  stepFeClFlaskAnimation,
} from '../src/phong-lab-3d/sat-clo-3d';
import {
  buildChlorineFlaskModel,
  buildSodiumBottleModel,
} from '../src/phong-lab-3d/natri-clo-3d';
import {
  clearFeClAlerts,
  getFeClDangerSnapshot,
  setFeClAlerts,
} from '../src/phong-lab-3d/sat-clo/nguy-hiem-kho';
import {
  GAS_WARNING_DURATION_MS,
  getGasWarningSnapshot,
} from '../src/phong-lab-3d/canh-bao-khi';
import {
  FE_CL_DANGERS,
  FE_CL_DANGER_PRIORITY,
  FE_CL_REACTION,
  FE_CL_STEPS,
  activeAmberWarning,
  activeRedDanger,
  feClInstancePatchFromState,
  feClReduce,
  feClStateFromInstance,
  feClStoichForStandardWire,
  initialFeClState,
  resolveFeClDangers,
  type FeClAction,
  type FeClState,
} from '../src/phong-lab-3d/sat-clo/dong-co';
import {
  FE_CHARCOAL_MASS_G,
  FE_WASH_BOTTLE_CAPACITY_ML,
  FE_WATER_SPRAY_ML,
  FE_WIRE_MASS_G,
  feCl2MolesInFlask,
  feStoichiometricMassG,
  formatFeClGrams,
  formatFeClMoles,
  solveFeClStoich,
  testFeCl3Solution,
} from '../src/phong-lab-3d/sat-clo/luong-chat';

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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function fakeInstance(state: Record<string, unknown>): SceneInstance {
  return {
    instanceId: 'test-fe-cl',
    instanceState: state,
  } as unknown as SceneInstance;
}

function run(s: FeClState, action: FeClAction): FeClState {
  return feClReduce(s, action).state;
}

/** Đưa máy trạng thái tới lúc vừa đưa dây sắt vào bình (đang cháy). */
function stateAtBurning(): FeClState {
  let s = initialFeClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'prepare-wire', toolsReady: true });
  s = run(s, { type: 'heat-wire', lampLit: true });
  s = run(s, { type: 'open-flask' });
  s = run(s, { type: 'insert-wire' });
  return s;
}

/** Đưa máy trạng thái tới lúc phản ứng xong + bình đã nguội. */
function stateCooled(): FeClState {
  let s = stateAtBurning();
  s = run(s, { type: 'tick', dtSec: FE_CL_REACTION.durationSec });
  s = run(s, { type: 'tick', dtSec: FE_CL_REACTION.coolDownSec });
  return s;
}

/** Đưa máy trạng thái tới lúc đã phun nước hòa tan FeCl₃. */
function stateDissolved(): FeClState {
  let s = stateCooled();
  s = run(s, { type: 'spray-water', washBottleReady: true });
  return s;
}

// ---------------------------------------------------------------------------
// A. Định lượng: số mol, chất hết/dư, điểm vừa đủ, dung dịch FeCl₃
// ---------------------------------------------------------------------------
function testStoichiometry(): void {
  console.log('A. Định lượng 2Fe + 3Cl₂ → 2FeCl₃ (V_m = 24,79 L/mol):');

  const nCl2 = feCl2MolesInFlask();
  check(
    'A1. n(Cl₂) trong bình 250 mL đầy ≈ 0,0101 mol (0,250 / 24,79)',
    approx(nCl2, 0.0101, 0.0001),
    `n=${nCl2.toFixed(5)}`,
  );

  const exactG = feStoichiometricMassG();
  check(
    'A2. Điểm vừa đủ: dây sắt ≈ 0,38 g cho bình clo 250 mL (hiển thị làm tròn ~0,4 g)',
    approx(exactG, 0.38, 0.01),
    `m=${exactG.toFixed(4)} g`,
  );

  const std = solveFeClStoich(FE_WIRE_MASS_G);
  check(
    'A3. Dây chuẩn ~1 g: Cl₂ là chất hết (n(Fe)/2 > n(Cl₂)/3)',
    std.limitingId === 'cl2' && !std.isExact,
    `limiting=${std.limitingId}`,
  );
  check(
    'A4. Dây chuẩn ~1 g: Fe cháy hết ~0,38 g, còn dư ~0,62 g (dây cháy dở)',
    approx(std.feReactedG, 0.38, 0.01) && approx(std.feRemainingG, 0.62, 0.01),
    `cháy=${std.feReactedG.toFixed(3)} g, dư=${std.feRemainingG.toFixed(3)} g`,
  );
  check(
    'A5. Dây chuẩn ~1 g: FeCl₃ tạo thành ~1,09 g; Cl₂ còn dư 0 mL',
    approx(std.feCl3MassG, 1.09, 0.01) && approx(std.cl2RemainingMl, 0, 0.01),
    `m(FeCl₃)=${std.feCl3MassG.toFixed(3)} g, Cl₂ dư=${std.cl2RemainingMl.toFixed(1)} mL`,
  );

  const small = solveFeClStoich(0.2);
  check(
    'A6. Dây 0,2 g: Fe là chất hết, Cl₂ dư ~117 mL, FeCl₃ ~0,58 g',
    small.limitingId === 'fe' &&
      approx(small.cl2RemainingMl, 117, 1) &&
      approx(small.feCl3MassG, 0.58, 0.01),
    `Cl₂ dư=${small.cl2RemainingMl.toFixed(1)} mL, m(FeCl₃)=${small.feCl3MassG.toFixed(3)} g`,
  );

  const exact = solveFeClStoich(feStoichiometricMassG());
  check(
    'A7. Đúng điểm vừa đủ: không chất nào dư (limiting = exact, Cl₂ dư 0 mL, Fe dư 0 g)',
    exact.limitingId === 'exact' &&
      exact.isExact &&
      approx(exact.cl2RemainingMl, 0, 0.01) &&
      approx(exact.feRemainingG, 0, 0.01),
    `limiting=${exact.limitingId}, Cl₂ dư=${exact.cl2RemainingMl.toFixed(2)} mL`,
  );

  const zero = solveFeClStoich(0);
  check(
    'A8. 0 g Fe: không phản ứng (limiting = none, FeCl₃ = 0 g, Cl₂ còn nguyên 250 mL)',
    zero.limitingId === 'none' &&
      zero.feCl3MassG === 0 &&
      approx(zero.cl2RemainingMl, 250, 0.01),
    `limiting=${zero.limitingId}`,
  );

  const neg = solveFeClStoich(-1);
  check(
    'A9. Lượng âm: kẹp về 0 — không phản ứng, không số âm',
    neg.limitingId === 'none' && neg.feCl3MassG === 0 && neg.feRemainingG === 0,
  );

  const engineStd = feClStoichForStandardWire();
  check(
    'A10. feClStoichForStandardWire() khớp solveFeClStoich(1 g) — engine dùng cùng module định lượng',
    engineStd.limitingId === 'cl2' &&
      approx(engineStd.feCl3MassG, std.feCl3MassG, 1e-9),
  );

  const sol = testFeCl3Solution();
  check(
    'A11. Dung dịch FeCl₃ sau khi hòa tan: pH ≈ 2–3 (Fe³⁺ thủy phân mạnh)',
    sol.ph === 2.5 && sol.phRange === '2–3',
    `pH=${sol.ph}, khoảng=${sol.phRange}`,
  );
  check(
    'A12. Quỳ tím: xanh → ĐỎ (dung dịch có tính acid); đỏ vẫn đỏ',
    sol.blueLitmus === 'red' && sol.redLitmus === 'red',
    `xanh→${sol.blueLitmus}, đỏ→${sol.redLitmus}`,
  );

  check(
    'A13. Hằng số dùng trong spec: dây ~1 g, mẩu than ~0,2 g, phun 10 mL, bình tia 250 mL',
    FE_WIRE_MASS_G === 1 &&
      FE_CHARCOAL_MASS_G === 0.2 &&
      FE_WATER_SPRAY_ML === 10 &&
      FE_WASH_BOTTLE_CAPACITY_ML === 250,
  );
  check(
    'A14. Format hiển thị: mol 4 chữ số, gam 2 chữ số',
    formatFeClMoles(0.010085) === '0.0101 mol' &&
      formatFeClGrams(1.0926) === '1.09 g',
    `${formatFeClMoles(0.010085)} / ${formatFeClGrams(1.0926)}`,
  );
}

// ---------------------------------------------------------------------------
// B. Quy trình 9 bước bắt buộc đúng thứ tự
// ---------------------------------------------------------------------------
function testHappyPath(): void {
  console.log('B. Quy trình 9 bước đúng thứ tự:');

  check(
    'B1. FE_CL_STEPS có đúng 9 bước, đúng thứ tự id',
    FE_CL_STEPS.length === 9 &&
      FE_CL_STEPS.map((s) => s.id).join(',') ===
        'ppe,prepare-wire,heat,open-flask,insert,observe,cool,dissolve,cleanup',
    `steps=${FE_CL_STEPS.map((s) => s.id).join(',')}`,
  );
  check(
    'B2. Phương trình + thời gian: 2Fe + 3Cl₂ → 2FeCl₃, cháy 8 s, nguội 4 s',
    FE_CL_REACTION.equation === '2Fe + 3Cl₂ → 2FeCl₃' &&
      FE_CL_REACTION.durationSec === 8 &&
      FE_CL_REACTION.coolDownSec === 4,
  );

  let s = initialFeClState();
  check('B3. Trạng thái ban đầu: bước 0, chưa bật gì, nước bình tia 250 mL', s.stepIndex === 0 && !s.ppeOn && !s.wireReady && s.waterRemainingMl === 250);

  s = run(s, { type: 'toggle-ppe' });
  check('B4. Bước 1 — bật đồ bảo hộ: ppeOn=true, sang bước 1', s.ppeOn && s.stepIndex === 1);

  s = run(s, { type: 'prepare-wire', toolsReady: true });
  check(
    'B5. Bước 2 — chuẩn bị dây: gắn mẩu than + lót cát + kẹp giữ, sang bước 2',
    s.wireReady && s.charcoalAttached && s.sandLayer && s.tongsHoldingWire && s.stepIndex === 2,
  );

  s = run(s, { type: 'heat-wire', lampLit: true });
  check('B6. Bước 3 — đốt nóng đỏ dây sắt trên đèn cồn, sang bước 3', s.wireHeated && s.stepIndex === 3);

  s = run(s, { type: 'open-flask' });
  check(
    'B7. Bước 4 — mở bình clo (không còn tủ hút): mở được luôn, sang bước 4, cảnh báo khí hiện 3 giây',
    s.flaskOpen &&
      s.stepIndex === 4 &&
      (getGasWarningSnapshot().message ?? '').includes('Cl₂') &&
      GAS_WARNING_DURATION_MS === 3000,
    `open=${s.flaskOpen}, step=${s.stepIndex}, gas=${getGasWarningSnapshot().message}`,
  );

  s = run(s, { type: 'insert-wire' });
  check(
    'B8. Bước 5 — đưa NHANH dây nóng đỏ vào bình: đậy nút ngay, phản ứng chạy',
    s.inserted && !s.flaskOpen && s.reactionRunning && s.reactionProgress === 0 && s.stepIndex === 5,
  );

  const mid = run(s, { type: 'tick', dtSec: 4 });
  check(
    'B9. Bước 6 — quan sát: tick 4 s → tiến trình 0,5, vẫn đang cháy',
    approx(mid.reactionProgress, 0.5) && mid.reactionRunning && mid.stepIndex === 5,
    `progress=${mid.reactionProgress}`,
  );

  const done = run(mid, { type: 'tick', dtSec: 4 });
  check(
    'B10. Hết 8 s: phản ứng xong, sang bước 7 (để nguội), chưa nguội',
    done.reactionDone && !done.reactionRunning && done.stepIndex === 6 && !done.cooled,
  );

  const cooled = run(done, { type: 'tick', dtSec: FE_CL_REACTION.coolDownSec });
  check(
    'B11. Bước 7 — để nguội 4 s: bình đã nguội, sang bước 8',
    cooled.cooled && cooled.stepIndex === 7,
  );

  const dissolved = run(cooled, { type: 'spray-water', washBottleReady: true });
  check(
    'B12. Bước 8 — phun nước hòa tan FeCl₃: trừ 10 mL, dung dịch đỏ nâu, sang bước 9',
    dissolved.dissolved &&
      dissolved.waterRemainingMl === 240 &&
      dissolved.stepIndex === 8,
    `nước còn=${dissolved.waterRemainingMl} mL`,
  );

  const cleaned = run(dissolved, { type: 'cleanup' });
  check(
    'B13. Bước 9 — dọn dẹp: đậy kín bình, thí nghiệm hoàn thành (bước 9)',
    cleaned.cleanedUp && !cleaned.flaskOpen && cleaned.stepIndex === 9,
  );

  // Sai thứ tự thì không chạy + gợi ý đúng.
  const wrong1 = feClReduce(initialFeClState(), {
    type: 'heat-wire',
    lampLit: true,
  });
  check(
    'B14. Đốt nóng trước khi chuẩn bị dây: KHÔNG chạy, gợi ý chuẩn bị dây trước',
    !wrong1.ok && !wrong1.state.wireHeated && wrong1.state.stepIndex === 0,
    wrong1.hint,
  );

  const noPpe = feClReduce(initialFeClState(), {
    type: 'prepare-wire',
    toolsReady: true,
  });
  check(
    'B15. Chuẩn bị dây khi chưa bật đồ bảo hộ: KHÔNG chạy',
    !noPpe.ok && !noPpe.state.wireReady,
    noPpe.hint,
  );

  const noTongs = feClReduce(run(initialFeClState(), { type: 'toggle-ppe' }), {
    type: 'prepare-wire',
    toolsReady: false,
  });
  check(
    'B16. Chuẩn bị dây khi chưa có kẹp gắp trên bàn: KHÔNG chạy',
    !noTongs.ok && !noTongs.state.wireReady,
    noTongs.hint,
  );

  const noLamp = feClReduce(
    run(run(initialFeClState(), { type: 'toggle-ppe' }), {
      type: 'prepare-wire',
      toolsReady: true,
    }),
    { type: 'heat-wire', lampLit: false },
  );
  check(
    'B17. Đốt nóng khi đèn cồn đang tắt: KHÔNG chạy, gợi ý châm đèn cồn',
    !noLamp.ok && !noLamp.state.wireHeated,
    noLamp.hint,
  );

  const resetResult = feClReduce(stateAtBurning(), { type: 'reset' });
  check(
    'B18. Làm lại (reset): về trạng thái ban đầu, hết cảnh báo',
    resetResult.state.stepIndex === 0 &&
      !resetResult.state.ppeOn &&
      activeRedDanger(resetResult.state) === null &&
      activeAmberWarning(resetResult.state) === null,
  );
}

// ---------------------------------------------------------------------------
// C. 8 trường hợp sai/nguy hiểm — 5 đỏ + 3 vàng
// ---------------------------------------------------------------------------
function testDangers(): void {
  console.log('C. 8 trường hợp sai/nguy hiểm (5 đỏ + 3 vàng):');

  check(
    'C0. Đủ 8 trường hợp sai trong FE_CL_DANGERS, đúng phân tầng 5 đỏ / 3 vàng',
    Object.keys(FE_CL_DANGERS).length === 8 &&
      FE_CL_DANGER_PRIORITY.length === 8 &&
      Object.values(FE_CL_DANGERS).filter((d) => d.level === 'red').length === 5 &&
      Object.values(FE_CL_DANGERS).filter((d) => d.level === 'amber').length === 3,
    `red=${Object.values(FE_CL_DANGERS).filter((d) => d.level === 'red').length}, amber=${Object.values(FE_CL_DANGERS).filter((d) => d.level === 'amber').length}`,
  );

  // (Trường hợp cũ #1 ĐỎ "mở bình khi tủ hút tắt" đã xóa cùng tủ hút —
  // mở bình giờ mở được luôn, chỉ hiện cảnh báo khí 3 giây, không chặn.)
  const opened = feClReduce(
    run(run(run(initialFeClState(), { type: 'toggle-ppe' }), {
      type: 'prepare-wire',
      toolsReady: true,
    }), { type: 'heat-wire', lampLit: true }),
    { type: 'open-flask' },
  );
  check(
    'C1. Mở bình clo (không còn tủ hút): mở được luôn, KHÔNG chặn, không mức đỏ',
    opened.ok &&
      opened.state.flaskOpen &&
      opened.danger == null &&
      activeRedDanger(opened.state) === null,
    opened.hint,
  );
  check(
    'C1b. Mở bình clo → cảnh báo khí hiện (khí clo độc, tự tắt sau 3 giây)',
    (getGasWarningSnapshot().message ?? '').includes('Cl₂') &&
      GAS_WARNING_DURATION_MS === 3000,
    getGasWarningSnapshot().message ?? '',
  );

  // #1 ĐỎ — cầm trực tiếp dây sắt nóng bằng con trỏ chuột.
  const bare = feClReduce(initialFeClState(), { type: 'grab-wire-bare-cursor' });
  check(
    'C2. Cầm trực tiếp dây sắt bằng chuột: MỨC ĐỎ grab-wire-bare-cursor',
    !bare.ok &&
      bare.danger?.id === 'grab-wire-bare-cursor' &&
      bare.danger.level === 'red',
    bare.hint,
  );
  const bareFixed = run(bare.state, { type: 'toggle-ppe' });
  const bareFixed2 = run(bareFixed, { type: 'prepare-wire', toolsReady: true });
  check(
    'C2b. Chuẩn bị đúng bằng kẹp gắp thì cảnh báo đỏ #1 tắt',
    activeRedDanger(bareFixed2) === null,
  );

  // #2 ĐỎ — để bình mở miệng trong lúc phản ứng.
  const burning = stateAtBurning();
  const leftOpen = feClReduce(burning, { type: 'leave-flask-open' });
  check(
    'C3. Để bình mở miệng khi đang phản ứng: MỨC ĐỎ flask-left-open',
    !leftOpen.ok &&
      leftOpen.danger?.id === 'flask-left-open' &&
      leftOpen.danger.level === 'red' &&
      leftOpen.state.flaskOpen,
    leftOpen.hint,
  );
  const closedAgain = run(leftOpen.state, { type: 'close-flask' });
  check(
    'C3b. Đậy nút lại thì cảnh báo đỏ #2 tắt',
    activeRedDanger(closedAgain) === null && !closedAgain.flaskOpen,
  );

  // #3 ĐỎ — mở bình khi phản ứng đang chạy.
  const openBurning = feClReduce(burning, { type: 'open-flask' });
  check(
    'C4. Mở bình khi đang phản ứng: MỨC ĐỎ open-while-burning',
    !openBurning.ok &&
      openBurning.danger?.id === 'open-while-burning' &&
      openBurning.danger.level === 'red',
    openBurning.hint,
  );
  const afterReaction = run(openBurning.state, {
    type: 'tick',
    dtSec: FE_CL_REACTION.durationSec,
  });
  check(
    'C4b. Phản ứng xong thì cảnh báo đỏ #3 tắt',
    activeRedDanger(afterReaction) === null,
  );

  // #4 ĐỎ — phun nước khi bình còn nóng.
  const hot = run(stateAtBurning(), {
    type: 'tick',
    dtSec: FE_CL_REACTION.durationSec,
  });
  const sprayHot = feClReduce(hot, { type: 'spray-water', washBottleReady: true });
  check(
    'C5. Phun nước khi bình còn nóng: MỨC ĐỎ spray-while-hot, chưa hòa tan',
    !sprayHot.ok &&
      sprayHot.danger?.id === 'spray-while-hot' &&
      sprayHot.danger.level === 'red' &&
      !sprayHot.state.dissolved,
    sprayHot.hint,
  );
  const cooledAfter = run(sprayHot.state, {
    type: 'tick',
    dtSec: FE_CL_REACTION.coolDownSec,
  });
  check(
    'C5b. Bình nguội hẳn thì cảnh báo đỏ #4 tắt',
    activeRedDanger(cooledAfter) === null && cooledAfter.cooled,
  );

  // #5 ĐỎ — dây sắt nóng gần vật dễ cháy.
  const flam = feClReduce(initialFeClState(), { type: 'flammables-near' });
  check(
    'C6. Dây sắt nóng gần vật dễ cháy: MỨC ĐỎ flammables-near',
    !flam.ok &&
      flam.danger?.id === 'flammables-near' &&
      flam.danger.level === 'red',
    flam.hint,
  );
  const flamFixed = run(flam.state, { type: 'acknowledge-fix' });
  check(
    'C6b. Đã dọn vật dễ cháy (acknowledge-fix) thì cảnh báo đỏ #5 tắt',
    activeRedDanger(flamFixed) === null,
  );

  // #6 VÀNG — đưa dây sắt chưa đốt nóng vào bình.
  const notHeated = feClReduce(
    run(run(initialFeClState(), { type: 'toggle-ppe' }), {
      type: 'prepare-wire',
      toolsReady: true,
    }),
    { type: 'insert-wire' },
  );
  check(
    'C7. Đưa dây chưa đốt nóng vào bình: MỨC VÀNG wire-not-heated (kèm bíp), không cháy',
    !notHeated.ok &&
      notHeated.warning?.id === 'wire-not-heated' &&
      notHeated.warning.level === 'amber' &&
      !notHeated.state.reactionRunning,
    notHeated.hint,
  );
  const heatedAfter = run(notHeated.state, { type: 'heat-wire', lampLit: true });
  check(
    'C7b. Đun nóng đỏ xong thì cảnh báo vàng #6 tắt',
    activeAmberWarning(heatedAfter) === null && heatedAfter.wireHeated,
  );

  // #7 VÀNG — hít phải khói cam-nâu đỏ (phản ứng đang chạy).
  check(
    'C8. Phản ứng đang chạy: MỨC VÀNG smoke-inhale (khói FeCl₃ + clo dư, không còn điều kiện tủ hút)',
    activeAmberWarning(burning)?.id === 'smoke-inhale' &&
      activeAmberWarning(burning)?.level === 'amber',
  );
  const reactionOver = run(burning, {
    type: 'tick',
    dtSec: FE_CL_REACTION.durationSec,
  });
  check(
    'C8b. Phản ứng xong thì cảnh báo vàng #7 tắt',
    activeAmberWarning(reactionOver) === null,
  );

  // #8 VÀNG — dụng cụ ướt vào bình clo.
  const wet = feClReduce(initialFeClState(), { type: 'wet-tool-in-flask' });
  check(
    'C9. Đưa dụng cụ ướt vào bình clo: MỨC VÀNG wet-tool-cl2',
    !wet.ok &&
      wet.warning?.id === 'wet-tool-cl2' &&
      wet.warning.level === 'amber',
    wet.hint,
  );
  const wetFixed = run(wet.state, { type: 'acknowledge-fix' });
  check(
    'C9b. Lau khô dụng cụ (acknowledge-fix) thì cảnh báo vàng #8 tắt',
    activeAmberWarning(wetFixed) === null,
  );

  // Ưu tiên: đỏ trước vàng; trong đỏ thì grab-wire-bare-cursor trước.
  const both = run(
    run(initialFeClState(), { type: 'grab-wire-bare-cursor' }),
    { type: 'wet-tool-in-flask' },
  );
  check(
    'C10. Cùng lúc đỏ + vàng: activeRedDanger = grab-wire-bare-cursor, activeAmberWarning = wet-tool-cl2',
    activeRedDanger(both)?.id === 'grab-wire-bare-cursor' &&
      activeAmberWarning(both)?.id === 'wet-tool-cl2',
  );
  const dangers = resolveFeClDangers(both);
  check(
    'C11. resolveFeClDangers: đỏ xếp trước vàng theo FE_CL_DANGER_PRIORITY',
    dangers.length === 2 &&
      dangers[0].level === 'red' &&
      dangers[1].level === 'amber',
    `order=${dangers.map((d) => d.id).join(', ')}`,
  );
}

// ---------------------------------------------------------------------------
// D. Tích hợp: model 3D + catalog + animation + mapping + danger store
// ---------------------------------------------------------------------------
const FE_CL_CATALOG: { assetId: string; archetype: string; rootName: string }[] = [
  { assetId: 'OL3D-EQP-WIR-0001', archetype: 'iron-wire-coil', rootName: 'iron-wire-coil' },
];

function testIntegration(): void {
  console.log('D. Model 3D + catalog + animation Sắt + Clo:');

  check(
    'D1. Catalog có đúng 119 mục (106 thiết bị + 13 mẫu vật)',
    MOCK_EQUIPMENT_ASSETS.length === 119 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 106 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length === 13,
    `count=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  for (const item of FE_CL_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `D2. Catalog có ${item.assetId} (archetype ${item.archetype})`,
      asset?.geometry.proceduralArchetype === item.archetype,
      `arch=${asset?.geometry.proceduralArchetype}`,
    );
  }
  check(
    'D3. Dùng chung đồ cũ còn lại: đèn cồn, kẹp gắp kim loại dài, đĩa thủy tinh (bình khí clo & bình tia đã gỡ)',
    MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-ALC-0001') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-TON-0001') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-WGL-0001') &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-CL2') &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-WSB-0001'),
  );
  check(
    'D4. Mẩu than + lớp cát KHÔNG phải món catalog riêng (than là node trên dây sắt, cát là node trong bình clo)',
    !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId.includes('CHARCOAL')) &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId.includes('SAND')),
  );

  // Từng model dựng được qua buildProceduralEquipmentGroup (đường đi thật của app).
  for (const item of FE_CL_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    if (!asset) continue;
    const group = buildProceduralEquipmentGroup(asset, false);
    check(
      `D5. Catalog → buildProceduralEquipmentGroup dựng đúng ${item.assetId}`,
      group.getObjectByName(item.rootName) !== undefined,
    );
  }

  // Dây sắt cuộn lò xo: cuộn dây + đuôi thẳng + mẩu than + đầu nóng đỏ.
  const wire = buildIronWireCoilModel();
  check(
    'D6. Dây sắt: root + cuộn lò xo (wire_coil) + đuôi thẳng (wire_tail) + mẩu than (wire_charcoal) + đầu nóng đỏ (wire_hot_glow)',
    wire.getObjectByName('wire_coil') !== undefined &&
      wire.getObjectByName('wire_tail') !== undefined &&
      wire.getObjectByName('wire_charcoal') !== undefined &&
      wire.getObjectByName('wire_hot_glow') !== undefined,
  );
  const wireInst = fakeInstance({
    feClCharcoalAttached: true,
    feClWireHeated: false,
    feClWireInFlask: false,
  });
  applyFeClWireState(wire, wireInst);
  const hotGlow = wire.getObjectByName('wire_hot_glow');
  check(
    'D7. Dây chưa đốt nóng: đầu nóng đỏ ẩn, cuộn dây + mẩu than hiện trên bàn',
    hotGlow !== undefined &&
      !hotGlow.visible &&
      wire.getObjectByName('wire_coil')?.visible === true &&
      wire.getObjectByName('wire_charcoal')?.visible === true,
  );
  const heatedInst = fakeInstance({
    feClCharcoalAttached: true,
    feClWireHeated: true,
    feClWireInFlask: false,
  });
  applyFeClWireState(wire, heatedInst);
  const hotGlowMesh = hotGlow as THREE.Mesh | undefined;
  check(
    'D8. Dây đã đốt nóng đỏ: đầu dây phát sáng cam-đỏ, vẫn hiện trên bàn',
    hotGlowMesh !== undefined &&
      hotGlowMesh.visible &&
      (hotGlowMesh.material as THREE.MeshStandardMaterial).emissive.getHex() === 0xff4400,
  );
  const inFlaskInst = fakeInstance({
    feClCharcoalAttached: true,
    feClWireHeated: true,
    feClWireInFlask: true,
  });
  applyFeClWireState(wire, inFlaskInst);
  check(
    'D9. Dây đã đưa vào bình: cuộn dây + mẩu than ẩn trên bàn (dây đang ở trong bình)',
    wire.getObjectByName('wire_coil')?.visible === false &&
      wire.getObjectByName('wire_charcoal')?.visible === false,
  );

  // Bình tia: thân + nước + vòi + đầu vòi đỏ + nhãn H₂O.
  const bottle = buildWashBottleModel();
  check(
    'D10. Bình tia: root + thân (wash_body) + nước (wash_water) + vòi (wash_nozzle) + đầu vòi đỏ (wash_nozzle_tip) + nhãn (wash_label)',
    bottle.getObjectByName('wash_body') !== undefined &&
      bottle.getObjectByName('wash_water') !== undefined &&
      bottle.getObjectByName('wash_nozzle') !== undefined &&
      bottle.getObjectByName('wash_nozzle_tip') !== undefined &&
      bottle.getObjectByName('wash_label') !== undefined,
  );
  const fullBottle = fakeInstance({ feClWaterRemainingMl: 250 });
  applyFeClWashBottleState(bottle, fullBottle);
  const water = bottle.getObjectByName('wash_water') as THREE.Mesh | undefined;
  const fullScaleY = water?.scale.y ?? 0;
  const sprayedBottle = fakeInstance({ feClWaterRemainingMl: 240 });
  applyFeClWashBottleState(bottle, sprayedBottle);
  check(
    'D11. Phun 10 mL: mực nước trong bình tia hạ xuống theo lượng còn lại',
    water !== undefined &&
      water.visible &&
      (water.scale.y ?? 0) < fullScaleY &&
      approx(water.scale.y, 0.96, 0.01),
    `scaleY=${water?.scale.y.toFixed(3)}`,
  );

  // Hiệu ứng trong bình clo: lớp cát, dây sắt trong bình, khói, tia sáng,
  // tinh thể FeCl₃, dung dịch đỏ nâu.
  const visuals = buildFeClFlaskVisuals();
  check(
    'D12. Hiệu ứng trong bình clo: fecl_sand + fecl_wire_inside + fecl_smoke + fecl_sparks + fecl_crystals + fecl_solution',
    visuals.getObjectByName('fecl_sand') !== undefined &&
      visuals.getObjectByName('fecl_wire_inside') !== undefined &&
      visuals.getObjectByName('fecl_smoke') !== undefined &&
      visuals.getObjectByName('fecl_sparks') !== undefined &&
      visuals.getObjectByName('fecl_crystals') !== undefined &&
      visuals.getObjectByName('fecl_solution') !== undefined,
  );
  const flask = buildChlorineFlaskModel();
  check(
    'D13. Bình khí clo chứa sẵn nhóm hiệu ứng FeCl (fecl_visuals) — dùng chung bình với Natri + Clo',
    flask.getObjectByName('fecl_visuals') !== undefined &&
      flask.getObjectByName('cl2_gas') !== undefined &&
      flask.getObjectByName('cl2_glass_stopper') !== undefined &&
      flask.getObjectByName('cl2_cork_stopper') !== undefined,
  );

  // Hoạt hình bình clo theo trạng thái FeCl.
  const idleInst = fakeInstance({ feClSandLayer: false });
  stepFeClFlaskAnimation(flask, idleInst, 0.016, 0);
  check(
    'D14. Chưa chuẩn bị: lớp cát ẩn, dây trong bình ẩn, khói/tinh thể/dung dịch ẩn',
    flask.getObjectByName('fecl_sand')?.visible === false &&
      flask.getObjectByName('fecl_wire_inside')?.visible === false &&
      flask.getObjectByName('fecl_smoke')?.visible === false &&
      flask.getObjectByName('fecl_crystals')?.visible === false &&
      flask.getObjectByName('fecl_solution')?.visible === false,
  );
  const burningInst = fakeInstance({
    feClSandLayer: true,
    feClInserted: true,
    feClReactionRunning: true,
    feClReactionProgress: 0.4,
  });
  stepFeClFlaskAnimation(flask, burningInst, 0.016, 1);
  check(
    'D15. Đang cháy (tiến trình 0,4): cát + dây trong bình + khói cam-nâu đỏ + tia sáng hiện',
    flask.getObjectByName('fecl_sand')?.visible === true &&
      flask.getObjectByName('fecl_wire_inside')?.visible === true &&
      flask.getObjectByName('fecl_smoke')?.visible === true &&
      flask.getObjectByName('fecl_sparks')?.visible === true,
  );
  const doneInst = fakeInstance({
    feClSandLayer: true,
    feClInserted: true,
    feClReactionRunning: false,
    feClReactionProgress: 1,
    feClReactionDone: true,
  });
  stepFeClFlaskAnimation(flask, doneInst, 0.016, 2);
  check(
    'D16. Phản ứng xong: tinh thể FeCl₃ hiện, khói + tia sáng tắt',
    flask.getObjectByName('fecl_crystals')?.visible === true &&
      flask.getObjectByName('fecl_smoke')?.visible === false &&
      flask.getObjectByName('fecl_sparks')?.visible === false,
  );
  const dissolvedInst = fakeInstance({
    feClSandLayer: true,
    feClInserted: true,
    feClReactionRunning: false,
    feClReactionProgress: 1,
    feClReactionDone: true,
    feClDissolved: true,
  });
  stepFeClFlaskAnimation(flask, dissolvedInst, 0.016, 3);
  check(
    'D17. Đã phun nước: dung dịch đỏ nâu hiện ở đáy bình',
    flask.getObjectByName('fecl_solution')?.visible === true,
  );

  // Tinh chỉnh natri thật: thân xỉn xám oxi hóa + mặt cắt sáng bóng có vết dao.
  const naBottle = buildSodiumBottleModel();
  const body0 = naBottle.getObjectByName('na_chunk_0_body') as THREE.Mesh | undefined;
  const face0 = naBottle.getObjectByName('na_chunk_0_cut_face') as THREE.Mesh | undefined;
  const mark0 = naBottle.getObjectByName('na_chunk_0_knife_mark_0');
  check(
    'D18. Natri tinh chỉnh: mỗi khối có thân oxi hóa + mặt cắt mới + vết dao (na_chunk_0_body / _cut_face / _knife_mark_0)',
    body0 !== undefined && face0 !== undefined && mark0 !== undefined,
  );
  check(
    'D19. Natri thật: thân xỉn xám (0x9aa0a6, roughness cao) + mặt cắt sáng bóng bạc (0xf2f5f7, roughness thấp)',
    body0 !== undefined &&
      (body0.material as THREE.MeshStandardMaterial).color.getHex() === 0x9aa0a6 &&
      (body0.material as THREE.MeshStandardMaterial).roughness > 0.5 &&
      face0 !== undefined &&
      (face0.material as THREE.MeshStandardMaterial).color.getHex() === 0xf2f5f7 &&
      (face0.material as THREE.MeshStandardMaterial).roughness < 0.2,
  );
  check(
    'D20. Khối natri không còn là hộp chữ nhật đều nhau (Dodecahedron biến dạng) + vẫn ngâm một nửa trong dầu',
    naBottle.getObjectByName('na_chunk_1') !== undefined &&
      naBottle.getObjectByName('na_chunk_2') !== undefined &&
      naBottle.getObjectByName('na_oil') !== undefined,
  );

  // Mapping instanceState <-> engine + danger store riêng.
  const dissolvedState = stateDissolved();
  const patch = feClInstancePatchFromState(dissolvedState);
  check(
    'D21. feClInstancePatchFromState: bước 8, đã xong, đã nguội, đã hòa tan, nước còn 240 mL',
    patch.feClStepIndex === 8 &&
      patch.feClReactionDone === true &&
      patch.feClFlaskCooled === true &&
      patch.feClDissolved === true &&
      patch.feClWaterRemainingMl === 240,
    `patch=${JSON.stringify(patch)}`,
  );
  const back = feClStateFromInstance(patch);
  check(
    'D22. feClStateFromInstance(patch): khôi phục đúng trạng thái (bước 8, đã xong, đã nguội, đã hòa tan)',
    back.stepIndex === 8 && back.reactionDone && back.cooled && back.dissolved,
  );
  const fresh = feClStateFromInstance({});
  check(
    'D23. feClStateFromInstance({}): trạng thái ban đầu khi chưa có field nào',
    fresh.stepIndex === 0 && !fresh.ppeOn && fresh.waterRemainingMl === 250,
  );

  clearFeClAlerts();
  check(
    'D24. Danger store ban đầu: không cảnh báo đỏ/vàng',
    getFeClDangerSnapshot().danger === null &&
      getFeClDangerSnapshot().warning === null,
  );
  const s = initialFeClState();
  const red = activeRedDanger(run(s, { type: 'grab-wire-bare-cursor' }));
  const amber = activeAmberWarning(run(s, { type: 'wet-tool-in-flask' }));
  setFeClAlerts(red, amber);
  check(
    'D25. setFeClAlerts: store giữ đúng cảnh báo đỏ + vàng',
    getFeClDangerSnapshot().danger?.id === 'grab-wire-bare-cursor' &&
      getFeClDangerSnapshot().warning?.id === 'wet-tool-cl2',
  );
  clearFeClAlerts();
  check(
    'D26. clearFeClAlerts: store sạch',
    getFeClDangerSnapshot().danger === null &&
      getFeClDangerSnapshot().warning === null,
  );
}

testStoichiometry();
testHappyPath();
testDangers();
testIntegration();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
