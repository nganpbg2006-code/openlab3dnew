/**
 * Test thí nghiệm Natri + Clo → Muối ăn (2Na + Cl₂ → 2NaCl).
 * Chạy bằng: npx tsx kiem-thu/natri-clo.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 3 tầng:
 *  A. Test thuần logic: naClEngine — quy trình 8 bước bắt buộc đúng thứ
 *     tự (sai thứ tự thì không chạy + gợi ý đúng), ngưỡng khối lượng
 *     natri (chuẩn 0,5 g; > 1 g vàng; ≥ 2 g đỏ, bình nứt ở tiến trình 0,4).
 *  B. Test 11 trường hợp sai/nguy hiểm còn lại (mục 3/3b spec): đúng mức
 *     đỏ/vàng, đúng id cảnh báo, tắt khi sửa lại đúng, mức đỏ ưu tiên
 *     hơn vàng. (Trường hợp mở bình khi tủ hút tắt đã xóa cùng tủ hút —
 *     mở bình giờ mở được luôn + cảnh báo khí 3 giây, xem A14–A16/C5–C6.)
 *  C. Test tích hợp qua model thật: NaCl3D (lọ natri, bình clo, kẹp gắp,
 *     muỗng đốt, nút cao su có thìa sắt, nút bần, dao cắt) + catalog 129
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
  applyNaClToolState,
  buildChlorineFlaskModel,
  buildCombustionSpoonModel,
  buildCorkStopperModel,
  buildMetalTongsModel,
  buildRubberStopperSpoonModel,
  buildSodiumBottleModel,
  buildSodiumKnifeModel,
  stepNaClFlaskAnimation,
  stepNaClSodiumBottleAnimation,
} from '../src/phong-lab-3d/natri-clo-3d';
import {
  clearNaClAlerts,
  getNaClDangerSnapshot,
  setNaClAlerts,
} from '../src/phong-lab-3d/natri-clo/nguy-hiem-kho';
import {
  GAS_WARNING_DURATION_MS,
  getGasWarningSnapshot,
} from '../src/phong-lab-3d/canh-bao-khi';
import {
  NA_CL_DANGER_PRIORITY,
  NA_CL_DANGERS,
  NA_CL_MASS_OPTIONS_G,
  NA_CL_REACTION,
  NA_CL_STEPS,
  activeAmberWarning,
  activeRedDanger,
  initialNaClState,
  massDangerLevel,
  naClInstancePatchFromState,
  naClReduce,
  naClStateFromInstance,
  resolveNaClDangers,
  type NaClAction,
  type NaClState,
} from '../src/phong-lab-3d/natri-clo/dong-co';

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
    instanceId: 'test-na-cl',
    instanceState: state,
  } as unknown as SceneInstance;
}

function run(s: NaClState, action: NaClAction): NaClState {
  return naClReduce(s, action).state;
}

/** Đưa máy trạng thái tới lúc vừa đưa natri vào bình (đang cháy). */
function stateAtBurning(massG = 0.5): NaClState {
  let s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'choose-mass', massG });
  s = run(s, { type: 'take-sodium', toolsReady: true });
  s = run(s, { type: 'heat-sodium', lampLit: true });
  s = run(s, { type: 'open-flask' });
  s = run(s, { type: 'insert-sodium' });
  return s;
}

/** Đưa máy trạng thái tới lúc phản ứng xong + bình đã nguội. */
function stateCooled(massG = 0.5): NaClState {
  let s = stateAtBurning(massG);
  s = run(s, { type: 'tick', dtSec: NA_CL_REACTION.durationSec });
  s = run(s, { type: 'tick', dtSec: NA_CL_REACTION.coolDownSec });
  return s;
}

// ---------------------------------------------------------------------------
// A. Quy trình 8 bước bắt buộc đúng thứ tự
// ---------------------------------------------------------------------------
function testHappyPath(): void {
  console.log('A. Quy trình 8 bước (naClEngine):');
  check(
    'A1. Có đúng 8 bước theo spec (PPE → lấy natri → đun → mở bình → đưa nhanh → quan sát → nguội/lấy ra → dọn dẹp)',
    NA_CL_STEPS.length === 8 &&
      NA_CL_STEPS[0].id === 'ppe' &&
      NA_CL_STEPS[4].id === 'insert' &&
      NA_CL_STEPS[7].id === 'cleanup',
    `steps=${NA_CL_STEPS.map((s) => s.id).join(',')}`,
  );

  let s = initialNaClState();
  check('A2. Trạng thái ban đầu: bước 0, chưa PPE, chưa chọn mẩu, bình đậy nút bần', s.stepIndex === 0 && !s.ppeOn && s.sodiumMassG === null && !s.flaskOpen);

  // Sai thứ tự: lấy natri khi chưa bật đồ bảo hộ.
  const noPpe = naClReduce(s, { type: 'take-sodium', toolsReady: true });
  check('A3. Lấy natri khi chưa bật kính + găng → KHÔNG chạy, gợi ý bật đồ bảo hộ', !noPpe.ok && !noPpe.state.sodiumTaken && (noPpe.hint ?? '').includes('bảo hộ'), `hint=${noPpe.hint}`);

  // Sai thứ tự: đun nóng khi chưa lấy natri.
  const noSodium = naClReduce(s, { type: 'heat-sodium', lampLit: true });
  check('A4. Đun nóng khi chưa lấy natri → KHÔNG chạy', !noSodium.ok && !noSodium.state.sodiumHeated);

  // Bước 0 → 1: bật đồ bảo hộ.
  s = run(s, { type: 'toggle-ppe' });
  check('A5. Bật kính bảo hộ + găng tay → sang bước 1', s.ppeOn && s.stepIndex === 1);

  // Bước 1: mở nắp, chọn mẩu, lấy natri (cần đủ dụng cụ).
  const noTools = naClReduce(s, { type: 'take-sodium', toolsReady: true });
  check('A6. Lấy natri khi chưa mở nắp lọ → KHÔNG chạy, gợi ý mở nắp', !noTools.ok && (noTools.hint ?? '').includes('Mở nắp'));
  s = run(s, { type: 'open-sodium-cap' });
  check('A7. Mở nắp lọ natri → nắp mở (để ngoài không khí bắt đầu tính giờ)', s.sodiumCapOpen);
  const noMass = naClReduce(s, { type: 'take-sodium', toolsReady: true });
  check('A8. Lấy natri khi chưa chọn khối lượng → KHÔNG chạy', !noMass.ok && !noMass.state.sodiumTaken);
  s = run(s, { type: 'choose-mass', massG: 0.5 });
  check('A9. Chọn mẩu chuẩn 0,5 g → không cảnh báo khối lượng', s.sodiumMassG === 0.5 && activeRedDanger(s) === null && activeAmberWarning(s) === null);
  const toolsMissing = naClReduce(s, { type: 'take-sodium', toolsReady: false });
  check('A10. Lấy natri khi thiếu dao/kẹp/muỗng trên bàn → KHÔNG chạy', !toolsMissing.ok && !toolsMissing.state.sodiumTaken);
  s = run(s, { type: 'take-sodium', toolsReady: true });
  check('A11. Cắt + gắp bằng kẹp khi đủ dụng cụ → sang bước 2', s.sodiumTaken && s.stepIndex === 2);

  // Bước 2: đun trên đèn cồn.
  const lampOff = naClReduce(s, { type: 'heat-sodium', lampLit: false });
  check('A12. Đun natri khi đèn cồn đang tắt → KHÔNG chạy, gợi ý châm đèn cồn', !lampOff.ok && (lampOff.hint ?? '').includes('đèn cồn'));
  s = run(s, { type: 'heat-sodium', lampLit: true });
  check('A13. Đun trên đèn cồn đang cháy → natri nóng chảy, sang bước 3', s.sodiumHeated && s.stepIndex === 3);

  // Bước 3: mở bình clo (không còn tủ hút — mở được luôn + cảnh báo khí 3 giây).
  const opened = naClReduce(s, { type: 'open-flask' });
  check('A14. Mở bình clo (không còn tủ hút) → mở được luôn, KHÔNG chặn, không mức đỏ', opened.ok && opened.state.flaskOpen && opened.danger == null && activeRedDanger(opened.state) === null);
  check('A15. Mở bình clo → cảnh báo khí hiện (khí clo độc, tự tắt sau 3 giây)', (getGasWarningSnapshot().message ?? '').includes('Cl₂') && GAS_WARNING_DURATION_MS === 3000, getGasWarningSnapshot().message ?? '');
  s = opened.state;
  check('A16. Mở bình clo → sang bước 4, vẫn không có mức đỏ nào', s.flaskOpen && s.stepIndex === 4 && activeRedDanger(s) === null);

  // Bước 4: đưa NHANH vào bình.
  s = run(s, { type: 'insert-sodium' });
  check('A17. Đưa NHANH muỗng đốt vào bình → bình đậy ngay bằng nút cao su, phản ứng chạy, sang bước 5', s.inserted && !s.flaskOpen && s.reactionRunning && s.reactionProgress === 0 && s.stepIndex === 5);

  // Bước 5: phản ứng chạy 6 s.
  s = run(s, { type: 'tick', dtSec: 3 });
  check('A18. Phản ứng đang chạy: tick 3 s → tiến trình 0,5, chưa xong', s.reactionRunning && approx(s.reactionProgress, 0.5) && !s.reactionDone, `progress=${s.reactionProgress}`);
  s = run(s, { type: 'tick', dtSec: 3 });
  check('A19. Tick đủ 6 s → phản ứng xong, bắt đầu đếm thời gian nguội', !s.reactionRunning && s.reactionDone && s.reactionProgress === 1 && s.stepIndex === 6);

  // Bước 6: đợi nguội 4 s rồi mở bình, bày lên đĩa.
  const hotOpen = naClReduce(s, { type: 'open-flask' });
  check('A20. Mở bình khi còn nóng → KHÔNG chạy', !hotOpen.ok && !hotOpen.state.flaskOpen);
  s = run(s, { type: 'tick', dtSec: 2 });
  check('A21. Mới nguội 2/4 s → chưa nguội hẳn', !s.cooled);
  s = run(s, { type: 'tick', dtSec: 2 });
  check('A22. Nguội đủ 4 s → bình đã nguội', s.cooled);
  s = run(s, { type: 'open-flask' });
  check('A23. Mở bình đã nguội → mở được', s.flaskOpen);
  s = run(s, { type: 'show-crystals-on-dish' });
  check('A24. Bày tinh thể NaCl lên đĩa thủy tinh → sang bước 7', s.crystalsOnDish && s.stepIndex === 7);

  // Bước 7: dọn dẹp.
  s = run(s, { type: 'cleanup' });
  check('A25. Đậy kín lọ natri + bình clo → hoàn thành 8/8 bước', s.cleanedUp && s.stepIndex === 8 && !s.sodiumCapOpen && !s.flaskOpen);

  // Làm lại.
  s = run(s, { type: 'reset' });
  check('A26. Làm lại thí nghiệm → về trạng thái ban đầu', s.stepIndex === 0 && !s.ppeOn && s.sodiumMassG === null && !s.reactionDone);
}

// ---------------------------------------------------------------------------
// B. Ngưỡng khối lượng natri (chuẩn 0,5 g; > 1 g vàng; ≥ 2 g đỏ)
// ---------------------------------------------------------------------------
function testMassThresholds(): void {
  console.log('B. Ngưỡng khối lượng mẩu natri:');
  check(
    'B1. Ngưỡng: 0,2/0,5/1 g = ok; 1,5 g = vàng; 2 g = đỏ',
    massDangerLevel(0.2) === 'ok' &&
      massDangerLevel(0.5) === 'ok' &&
      massDangerLevel(1) === 'ok' &&
      massDangerLevel(1.5) === 'amber' &&
      massDangerLevel(2) === 'red',
  );
  check(
    'B2. Lựa chọn khối lượng trong giao diện: 0,2 / 0,5 / 1 / 1,5 / 2 g',
    JSON.stringify(NA_CL_MASS_OPTIONS_G) === JSON.stringify([0.2, 0.5, 1, 1.5, 2]),
  );

  let s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'choose-mass', massG: 1.5 });
  check('B3. Chọn mẩu 1,5 g → cảnh báo vàng na-too-much-amber (chưa tới đỏ)', activeAmberWarning(s)?.id === 'na-too-much-amber' && activeRedDanger(s) === null);
  const amberTake = naClReduce(s, { type: 'take-sodium', toolsReady: true });
  check('B4. Mẩu 1,5 g (vàng) vẫn lấy được — chỉ cảnh báo, không chặn', amberTake.ok && amberTake.state.sodiumTaken);

  s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'choose-mass', massG: 2 });
  check('B5. Chọn mẩu 2 g → MỨC ĐỎ na-too-much-red ngay khi chọn', activeRedDanger(s)?.id === 'na-too-much-red' && activeRedDanger(s)?.level === 'red');
  const redTake = naClReduce(s, { type: 'take-sodium', toolsReady: true });
  check('B6. Mẩu 2 g (đỏ) → KHÔNG cho gắp, bắt chọn lại mẩu 0,5 g', !redTake.ok && !redTake.state.sodiumTaken);

  // Bình nứt khi phản ứng với mẩu ≥ 2 g (đổi mẩu sau khi đã lấy 0,5 g).
  s = stateAtBurning(0.5);
  s = run(s, { type: 'choose-mass', massG: 2 });
  check('B7. Đổi sang mẩu 2 g sau khi đã lấy → mức đỏ kích hoạt', activeRedDanger(s)?.id === 'na-too-much-red');
  s = run(s, { type: 'tick', dtSec: 2 });
  check('B8. Phản ứng 2 g: tiến trình 1/3 (~0,33) chưa tới 0,4 → bình chưa nứt', !s.flaskCracked && s.reactionRunning, `progress=${s.reactionProgress}`);
  s = run(s, { type: 'tick', dtSec: 0.5 });
  check('B9. Phản ứng 2 g: tiến trình ≥ 0,4 → BÌNH NỨT VỠ, phản ứng dừng', s.flaskCracked && !s.reactionRunning && !s.reactionDone, `progress=${s.reactionProgress}`);
  check('B10. Phản ứng 0,5 g chuẩn: chạy hết 6 s không nứt, xong bình thường', (() => {
    let ok = stateCooled(0.5);
    return ok.reactionDone && !ok.flaskCracked;
  })());
}

// ---------------------------------------------------------------------------
// C. 11 trường hợp sai/nguy hiểm còn lại (mục 3/3b spec) — đúng mức, tắt khi sửa đúng
// ---------------------------------------------------------------------------
function testDangers(): void {
  console.log('C. 11 trường hợp sai/nguy hiểm (mức đỏ / mức vàng):');

  // #1 (đỏ) Cầm trực tiếp natri bằng con trỏ chuột (không dùng kẹp gắp).
  let s = initialNaClState();
  const grab = naClReduce(s, { type: 'grab-sodium-bare-cursor' });
  check('C1. Cầm trực tiếp natri bằng chuột → MỨC ĐỎ na-grab-bare-cursor, chặn', !grab.ok && grab.danger?.id === 'na-grab-bare-cursor' && grab.danger.level === 'red');
  s = grab.state;
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'choose-mass', massG: 0.5 });
  s = run(s, { type: 'take-sodium', toolsReady: true });
  check('C2. Lấy đúng bằng kẹp gắp sau đó → cảnh báo cầm trực tiếp tắt', s.grabbedBare === false && activeRedDanger(s) === null);

  // #2 (đỏ) Natri vào nước → nổ.
  s = initialNaClState();
  const boom = naClReduce(s, { type: 'drop-sodium-in-water' });
  check('C3. Thả natri vào nước → MỨC ĐỎ na-in-water, natri NỔ (khóa tới khi làm lại)', !boom.ok && boom.danger?.id === 'na-in-water' && boom.state.exploded && boom.state.droppedInWater);
  check('C4. Nổ xong → mức đỏ na-in-water vẫn ở lại (ưu tiên cao nhất)', activeRedDanger(boom.state)?.id === 'na-in-water');

  // (Trường hợp cũ #3 đỏ "mở bình khi tủ hút tắt" đã xóa cùng tủ hút —
  // mở bình giờ mở được luôn + cảnh báo khí 3 giây, xem thêm A14–A16.)
  s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'choose-mass', massG: 0.5 });
  const cl2 = naClReduce(s, { type: 'open-flask' });
  check('C5. Mở bình clo (không còn tủ hút) → mở được luôn, KHÔNG chặn, không mức đỏ', cl2.ok && cl2.state.flaskOpen && cl2.danger == null && activeRedDanger(cl2.state) === null, cl2.hint);
  check('C6. Mở bình clo → cảnh báo khí hiện (khí clo độc, tự tắt sau 3 giây)', (getGasWarningSnapshot().message ?? '').includes('Cl₂') && GAS_WARNING_DURATION_MS === 3000, getGasWarningSnapshot().message ?? '');

  // #7 (đỏ) Mở bình khi đang phản ứng.
  s = stateAtBurning();
  const openBurning = naClReduce(s, { type: 'open-flask' });
  check('C7. Mở bình khi phản ứng đang chạy → MỨC ĐỎ open-while-burning, bình vẫn đóng', !openBurning.ok && openBurning.danger?.id === 'open-while-burning' && !openBurning.state.flaskOpen);
  s = run(openBurning.state, { type: 'tick', dtSec: NA_CL_REACTION.durationSec });
  check('C8. Phản ứng xong → cảnh báo mở-bình-khi-cháy tắt', activeRedDanger(s) === null);

  // #5/#6 (đỏ) Bình chứa sai: bình nhựa / bình kín không thoát khí.
  s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  const plastic = naClReduce(s, { type: 'choose-container', container: 'plastic' });
  check('C9. Chọn bình nhựa chứa clo → MỨC ĐỎ wrong-container', !plastic.ok && plastic.danger?.id === 'wrong-container' && plastic.state.flaskContainer === 'plastic');
  const openPlastic = naClReduce(plastic.state, { type: 'open-flask' });
  check('C10. Mở bình nhựa (không còn tủ hút) → vẫn chặn vì bình sai chuẩn', !openPlastic.ok && openPlastic.danger?.id === 'wrong-container');
  s = run(openPlastic.state, { type: 'choose-container', container: 'erlenmeyer-glass' });
  check('C11. Đổi lại bình nón Erlenmeyer thủy tinh → cảnh báo bình sai tắt, mở được', activeRedDanger(s) === null && naClReduce(s, { type: 'open-flask' }).ok);

  // #8 (đỏ) Natri cháy gần vật dễ cháy.
  s = initialNaClState();
  const fire = naClReduce(s, { type: 'flammables-near' });
  check('C12. Natri cháy gần vật dễ cháy → MỨC ĐỎ flammables-near', !fire.ok && fire.danger?.id === 'flammables-near' && fire.danger.level === 'red');
  s = run(fire.state, { type: 'acknowledge-fix' });
  check('C13. Dọn vật dễ cháy ra xa (sửa lại đúng) → cảnh báo tắt', activeRedDanger(s) === null);

  // #4 (vàng) Không đốt nóng natri trước khi đưa vào bình.
  s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'choose-mass', massG: 0.5 });
  s = run(s, { type: 'take-sodium', toolsReady: true });
  s = run(s, { type: 'open-flask' });
  const coldInsert = naClReduce(s, { type: 'insert-sodium' });
  check('C14. Đưa natri chưa đốt nóng vào bình → MỨC VÀNG na-not-heated, chặn', !coldInsert.ok && coldInsert.warning?.id === 'na-not-heated' && coldInsert.warning.level === 'amber');
  s = run(coldInsert.state, { type: 'heat-sodium', lampLit: true });
  check('C15. Đun nóng xong → cảnh báo chưa-đốt-nóng tắt', activeAmberWarning(s) === null);

  // #9 (vàng) Natri để ngoài không khí lâu (> 20 s mở nắp).
  s = initialNaClState();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, { type: 'tick', dtSec: 19 });
  check('C16. Nắp lọ mở 19 s → chưa cảnh báo (ngưỡng 20 s)', activeAmberWarning(s) === null);
  s = run(s, { type: 'tick', dtSec: 2 });
  check('C17. Nắp lọ mở 21 s → MỨC VÀNG na-exposed-air (natri oxi hóa ngoài không khí)', activeAmberWarning(s)?.id === 'na-exposed-air');
  s = run(s, { type: 'close-sodium-cap' });
  check('C18. Đậy kín nắp lọ → cảnh báo để-ngoài-không-khí tắt', activeAmberWarning(s) === null);

  // #10 (vàng) Nước / dụng cụ ướt vào bình clo.
  s = initialNaClState();
  const wet = naClReduce(s, { type: 'wet-tool-in-flask' });
  check('C19. Đưa dụng cụ ướt vào bình clo → MỨC VÀNG wet-tool-cl2', !wet.ok && wet.warning?.id === 'wet-tool-cl2' && wet.warning.level === 'amber');
  s = run(wet.state, { type: 'acknowledge-fix' });
  check('C20. Lau khô dụng cụ (sửa lại đúng) → cảnh báo ướt tắt', activeAmberWarning(s) === null);

  // #11 (vàng) Clo gần hóa chất không tương thích.
  s = initialNaClState();
  const incompat = naClReduce(s, { type: 'incompatible-near' });
  check('C21. Đặt lọ acid/amoniac cạnh bình clo → MỨC VÀNG incompatible-near', !incompat.ok && incompat.warning?.id === 'incompatible-near');
  s = run(incompat.state, { type: 'acknowledge-fix' });
  check('C22. Dời hóa chất không tương thích đi → cảnh báo tắt', activeAmberWarning(s) === null);

  // #12 (vàng) Hít khói trắng — phản ứng đang chạy (không còn điều kiện tủ hút).
  s = stateAtBurning();
  check('C23. Phản ứng đang chạy → MỨC VÀNG smoke-inhale (khói trắng + clo dư)', activeAmberWarning(s)?.id === 'smoke-inhale' && activeAmberWarning(s)?.level === 'amber');
  s = run(s, { type: 'tick', dtSec: NA_CL_REACTION.durationSec });
  check('C24. Phản ứng xong → cảnh báo hít khói tắt', activeAmberWarning(s) === null);
  check('C25. smoke-inhale vẫn là mức vàng trong NA_CL_DANGERS (khói báo theo phản ứng, không theo tủ hút)', NA_CL_DANGERS['smoke-inhale'].level === 'amber' && NA_CL_DANGER_PRIORITY.includes('smoke-inhale'));

  // Ưu tiên: đỏ + vàng cùng lúc → đỏ hiện trước, vàng vẫn tính riêng.
  s = initialNaClState();
  s = run(s, { type: 'grab-sodium-bare-cursor' });
  s = run(s, { type: 'wet-tool-in-flask' });
  check('C26. Đỏ + vàng cùng lúc → activeRedDanger trả đỏ, activeAmberWarning trả vàng', activeRedDanger(s)?.id === 'na-grab-bare-cursor' && activeAmberWarning(s)?.id === 'wet-tool-cl2');
  check('C27. resolveNaClDangers trả đủ cả 2 cảnh báo theo thứ tự ưu tiên (đỏ trước)', (() => {
    const all = resolveNaClDangers(s);
    return all.length === 2 && all[0].level === 'red' && all[1].level === 'amber';
  })());

  // Phương trình + thời gian phản ứng đúng SGK.
  check('C28. Phương trình 2Na + Cl₂ → 2NaCl, cháy 6 s, nguội 4 s, nứt ở tiến trình 0,4', NA_CL_REACTION.equation === '2Na + Cl₂ → 2NaCl' && NA_CL_REACTION.durationSec === 6 && NA_CL_REACTION.coolDownSec === 4 && NA_CL_REACTION.crackProgress === 0.4, `eq=${NA_CL_REACTION.equation}`);
}

// ---------------------------------------------------------------------------
// D. Model 3D + catalog + animation (tích hợp qua model thật)
// ---------------------------------------------------------------------------
const NA_CL_CATALOG: { assetId: string; archetype: string; rootName: string }[] = [
  { assetId: 'OL3D-EQP-CHM-NA', archetype: 'chemical-bottle-na-metal', rootName: 'chemical-bottle-na-metal' },
  { assetId: 'OL3D-EQP-TON-0001', archetype: 'metal-tongs', rootName: 'metal-tongs' },
  { assetId: 'OL3D-EQP-CSP-0001', archetype: 'combustion-spoon', rootName: 'combustion-spoon' },
  { assetId: 'OL3D-EQP-KNF-0001', archetype: 'sodium-knife', rootName: 'sodium-knife' },
];

function testIntegration(): void {
  console.log('D. Model 3D + catalog + animation Natri + Clo:');

  check(
    'D1. Catalog có đúng 119 mục (106 thiết bị + 13 mẫu vật)',
    MOCK_EQUIPMENT_ASSETS.length === 119 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 106 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length === 13,
    `count=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  for (const item of NA_CL_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `D2. Catalog có ${item.assetId} (archetype ${item.archetype})`,
      asset?.geometry.proceduralArchetype === item.archetype,
      `arch=${asset?.geometry.proceduralArchetype}`,
    );
  }
  check(
    'D2b. Bình khí clo (OL3D-EQP-CHM-CL2) và nút bần (OL3D-EQP-CRK-0001) đã gỡ khỏi catalog',
    !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-CL2') &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CRK-0001'),
  );
  check(
    'D3. Đồ cũ vẫn còn: đèn cồn, bình nón Erlenmeyer, đĩa thủy tinh, lọ NaOH rắn, lọ H₂SO₄',
    MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-ALC-0001') &&
      MOCK_EQUIPMENT_ASSETS.some(
        (a) => a.geometry.proceduralArchetype === 'erlenmeyer-flask',
      ) &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-WGL-0001') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-NAOH') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-H2SO4'),
  );

  // Từng model dựng được qua buildProceduralEquipmentGroup (đường đi thật của app).
  for (const item of NA_CL_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    if (!asset) continue;
    const group = buildProceduralEquipmentGroup(asset, false);
    check(
      `D4. Catalog → buildProceduralEquipmentGroup dựng đúng ${item.assetId}`,
      group.getObjectByName(item.rootName) !== undefined,
    );
  }

  // Lọ natri: có nắp (na_cap), nhãn Na, natri trong dầu.
  const bottle = buildSodiumBottleModel();
  check(
    'D5. Lọ natri: root + nắp na_cap + nhãn (na_bottle_label) + natri trong dầu (na_oil)',
    bottle.getObjectByName('chemical-bottle-na-metal') !== undefined &&
      bottle.getObjectByName('na_cap') !== undefined &&
      bottle.getObjectByName('na_bottle_label') !== undefined &&
      bottle.getObjectByName('na_oil') !== undefined,
  );
  const cap = bottle.getObjectByName('na_cap');
  const closedInst = fakeInstance({ naClSodiumCapOpen: false });
  for (let i = 0; i < 60; i++) {
    stepNaClSodiumBottleAnimation(bottle, closedInst, 0.016);
  }
  check(
    // Đợt sửa 2026-12-05 (lọ natri, Tran báo nắp xuyên thấu): nắp đậy kín
    // phải chạm đúng miệng lọ — thân lọ cao 0,11 m nên nhóm nắp ở y = 0,11
    // (trước đây lơ lửng ở 0,12, hở 1 cm so với miệng lọ).
    'D6. Nắp lọ natri đậy kín: nắp ở đỉnh lọ (y ≈ 0,11, chạm miệng lọ), không xoay',
    cap !== undefined && approx(cap.position.y, 0.11, 0.005) && approx(cap.rotation.z, 0, 0.05),
    `pos=(${cap?.position.x.toFixed(3)}, ${cap?.position.y.toFixed(3)}, ${cap?.position.z.toFixed(3)}) rotZ=${cap?.rotation.z.toFixed(3)}`,
  );
  const openInst = fakeInstance({ naClSodiumCapOpen: true });
  for (let i = 0; i < 120; i++) {
    stepNaClSodiumBottleAnimation(bottle, openInst, 0.016);
  }
  check(
    'D7. Mở nắp lọ natri: nắp trượt hẳn sang cạnh lọ (x ≈ 0,085, y ≈ 0,012) và nghiêng gần nằm',
    cap !== undefined &&
      approx(cap.position.x, 0.085, 0.005) &&
      approx(cap.position.y, 0.012, 0.005) &&
      Math.abs(cap.rotation.z - 1.5) < 0.1,
    `pos=(${cap?.position.x.toFixed(3)}, ${cap?.position.y.toFixed(3)}) rotZ=${cap?.rotation.z.toFixed(3)}`,
  );

  // Bình khí clo: khí vàng lục, 2 loại nút, lửa/khói/tinh thể/nứt.
  const flask = buildChlorineFlaskModel();
  const gas = flask.getObjectByName('cl2_gas') as THREE.Mesh | undefined;
  check(
    'D8. Bình khí clo: root + khí clo vàng lục (cl2_gas) + nút thủy tinh mài giọt nước + nút bần + nút cao su có thìa sắt + nhãn Cl₂ dán cổ + vạch chia + lửa + khói + tinh thể + vết nứt',
    flask.getObjectByName('chlorine-flask-erlenmeyer') !== undefined &&
      gas !== undefined &&
      flask.getObjectByName('cl2_glass_stopper') !== undefined &&
      flask.getObjectByName('cl2_cork_stopper') !== undefined &&
      flask.getObjectByName('cl2_rubber_stopper_spoon') !== undefined &&
      flask.getObjectByName('cl2_flask_label') !== undefined &&
      flask.getObjectByName('cl2_flask_graduations') !== undefined &&
      flask.getObjectByName('cl2_flame') !== undefined &&
      flask.getObjectByName('cl2_smoke') !== undefined &&
      flask.getObjectByName('cl2_crystals') !== undefined &&
      flask.getObjectByName('cl2_cracks') !== undefined,
  );
  const idleInst = fakeInstance({
    naClReactionRunning: false,
    naClReactionProgress: 0,
    naClInserted: false,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: false,
  });
  stepNaClFlaskAnimation(flask, idleInst, 0.016, 1);
  check(
    'D9. Bình chưa làm: đậy nút thủy tinh mài giọt nước (nút bần ẩn), không lửa/khói/tinh thể, khí clo đầy (opacity 0,5)',
    flask.getObjectByName('cl2_glass_stopper')?.visible === true &&
      flask.getObjectByName('cl2_cork_stopper')?.visible === false &&
      flask.getObjectByName('cl2_rubber_stopper_spoon')?.visible === false &&
      flask.getObjectByName('cl2_flame')?.visible === false &&
      flask.getObjectByName('cl2_smoke')?.visible === false &&
      flask.getObjectByName('cl2_crystals')?.visible === false &&
      gas !== undefined &&
      approx((gas.material as THREE.MeshPhysicalMaterial).opacity, 0.5, 0.01),
  );
  const openFlaskInst = fakeInstance({
    naClReactionRunning: false,
    naClReactionProgress: 0,
    naClInserted: false,
    naClFlaskOpen: true,
    naClReactionDone: false,
    naClFlaskCracked: false,
  });
  for (let i = 0; i < 60; i++) {
    stepNaClFlaskAnimation(flask, openFlaskInst, 0.033, 1 + i * 0.033);
  }
  const glassStopper = flask.getObjectByName('cl2_glass_stopper');
  check(
    'D10. Mở bình clo: nắp thủy tinh vẫn hiện và được đặt sang bên trái lọ trên mặt bàn',
    glassStopper !== undefined &&
      glassStopper.visible === true &&
      glassStopper.position.x <= -0.07 &&
      glassStopper.position.y <= 0.005 &&
      flask.getObjectByName('cl2_cork_stopper')?.visible === false &&
      flask.getObjectByName('cl2_rubber_stopper_spoon')?.visible === false,
  );
  for (let i = 0; i < 60; i++) {
    stepNaClFlaskAnimation(flask, idleInst, 0.033, 3 + i * 0.033);
  }
  check(
    'D10b. Đậy lại bình clo: nắp thủy tinh quay về cổ lọ',
    glassStopper !== undefined &&
      glassStopper.visible === true &&
      Math.abs(glassStopper.position.x) < 0.002 &&
      approx(glassStopper.position.y, 0.104, 0.003),
  );
  const flameInst = fakeInstance({
    naClReactionRunning: true,
    naClReactionProgress: 0.1,
    naClInserted: true,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: false,
  });
  stepNaClFlaskAnimation(flask, flameInst, 0.016, 1);
  check(
    'D11. Pha lửa cam (tiến trình 0,1): lửa cam hiện, chưa có khói/tinh thể, đậy nút cao su có thìa sắt',
    flask.getObjectByName('cl2_flame')?.visible === true &&
      flask.getObjectByName('cl2_glow')?.visible === false &&
      flask.getObjectByName('cl2_smoke')?.visible === false &&
      flask.getObjectByName('cl2_crystals')?.visible === false &&
      flask.getObjectByName('cl2_rubber_stopper_spoon')?.visible === true &&
      flask.getObjectByName('cl2_glass_stopper')?.visible === false &&
      flask.getObjectByName('cl2_cork_stopper')?.visible === false,
  );
  const feInsertedInst = fakeInstance({
    naClReactionRunning: false,
    naClReactionProgress: 0,
    naClInserted: false,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: false,
    feClInserted: true,
    feClFlaskOpen: false,
  });
  stepNaClFlaskAnimation(flask, feInsertedInst, 0.016, 1);
  check(
    'D11b. Đã đưa dây sắt vào: đậy lại bằng nút bần gốc, nút thủy tinh ẩn',
    flask.getObjectByName('cl2_cork_stopper')?.visible === true &&
      flask.getObjectByName('cl2_glass_stopper')?.visible === false &&
      flask.getObjectByName('cl2_rubber_stopper_spoon')?.visible === false,
  );
  const glowInst = fakeInstance({
    naClReactionRunning: true,
    naClReactionProgress: 0.4,
    naClInserted: true,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: false,
  });
  stepNaClFlaskAnimation(flask, glowInst, 0.016, 1);
  check(
    'D12. Pha sáng vàng-trắng (tiến trình 0,4): hết lửa cam, ánh sáng vàng-trắng hiện, khói bắt đầu',
    flask.getObjectByName('cl2_flame')?.visible === false &&
      flask.getObjectByName('cl2_glow')?.visible === true &&
      flask.getObjectByName('cl2_smoke')?.visible === true &&
      flask.getObjectByName('cl2_crystals')?.visible === false,
  );
  const smokeInst = fakeInstance({
    naClReactionRunning: true,
    naClReactionProgress: 0.8,
    naClInserted: true,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: false,
  });
  stepNaClFlaskAnimation(flask, smokeInst, 0.016, 1);
  check(
    'D13. Pha khói + tinh thể (tiến trình 0,8): khói trắng + tinh thể NaCl hiện, khí clo vơi dần',
    flask.getObjectByName('cl2_smoke')?.visible === true &&
      flask.getObjectByName('cl2_crystals')?.visible === true &&
      gas !== undefined &&
      approx((gas.material as THREE.MeshPhysicalMaterial).opacity, 0.34, 0.01),
  );
  const doneInst = fakeInstance({
    naClReactionRunning: false,
    naClReactionProgress: 1,
    naClInserted: true,
    naClFlaskOpen: false,
    naClReactionDone: true,
    naClFlaskCracked: false,
  });
  stepNaClFlaskAnimation(flask, doneInst, 0.016, 1);
  check(
    'D14. Phản ứng xong: tinh thể NaCl bám thành bình (scale 1), ánh sáng dịu lại, không còn lửa',
    flask.getObjectByName('cl2_crystals')?.visible === true &&
      approx(flask.getObjectByName('cl2_crystals')?.scale.x ?? 0, 1, 0.01) &&
      flask.getObjectByName('cl2_flame')?.visible === false,
  );
  const crackedInst = fakeInstance({
    naClReactionRunning: false,
    naClReactionProgress: 0.4,
    naClInserted: true,
    naClFlaskOpen: false,
    naClReactionDone: false,
    naClFlaskCracked: true,
  });
  stepNaClFlaskAnimation(flask, crackedInst, 0.016, 1);
  check('D15. Mẩu natri ≥ 2 g: vết nứt trên bình hiện rõ', flask.getObjectByName('cl2_cracks')?.visible === true);

  // (Tủ hút đã XÓA khỏi app — thay bằng cảnh báo khí 3 giây khi mở bình
  // khí. Kiểm chứng tích hợp: mở bình qua engine gọi showGasWarning, và
  // catalog không còn món tủ hút.)
  let gasState = initialNaClState();
  gasState = run(gasState, { type: 'toggle-ppe' });
  gasState = run(gasState, { type: 'open-sodium-cap' });
  gasState = run(gasState, { type: 'choose-mass', massG: 0.5 });
  gasState = run(gasState, { type: 'take-sodium', toolsReady: true });
  gasState = run(gasState, { type: 'heat-sodium', lampLit: true });
  const gasOpened = naClReduce(gasState, { type: 'open-flask' });
  check(
    'D16. Mở bình clo qua engine → cảnh báo khí hiện (thay tủ hút): nội dung nhắc khí clo độc',
    gasOpened.ok &&
      gasOpened.state.flaskOpen &&
      (getGasWarningSnapshot().message ?? '').includes('Cl₂'),
    getGasWarningSnapshot().message ?? '',
  );
  check(
    'D17. Cảnh báo khí tự tắt sau 3 giây (GAS_WARNING_DURATION_MS = 3000)',
    GAS_WARNING_DURATION_MS === 3000,
  );
  check(
    'D18. Catalog không còn tủ hút (OL3D-EQP-FHD-0001) và nút cao su thìa sắt (OL3D-EQP-RSS-0001)',
    !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-FHD-0001') &&
      !MOCK_EQUIPMENT_ASSETS.some(
        (a) => (a.geometry.proceduralArchetype as string) === 'fume-hood',
      ) &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-RSS-0001'),
  );

  // Kẹp gắp / muỗng đốt: đồng bộ trạng thái cầm natri.
  const tongs = buildMetalTongsModel();
  applyNaClToolState(tongs, fakeInstance({ naClTongsHolding: false }));
  check('D19. Kẹp gắp chưa giữ gì: mẩu natri trên kẹp ẩn', tongs.getObjectByName('tongs_sodium')?.visible === false);
  applyNaClToolState(tongs, fakeInstance({ naClTongsHolding: true }));
  check('D20. Kẹp gắp đang giữ mẩu natri: mẩu natri hiện', tongs.getObjectByName('tongs_sodium')?.visible === true);
  const spoon = buildCombustionSpoonModel();
  applyNaClToolState(spoon, fakeInstance({ naClSpoonLoaded: false, naClSpoonHeated: false }));
  check('D21. Muỗng đốt trống: mẩu natri trong muỗng ẩn', spoon.getObjectByName('spoon_sodium')?.visible === false);
  applyNaClToolState(spoon, fakeInstance({ naClSpoonLoaded: true, naClSpoonHeated: true }));
  const spoonPiece = spoon.getObjectByName('spoon_sodium') as THREE.Mesh | undefined;
  check(
    'D22. Muỗng đốt đã đun nóng: mẩu natri hiện + phát sáng cam (emissive 0xFF6A00)',
    spoonPiece?.visible === true &&
      (spoonPiece.material as THREE.MeshStandardMaterial).emissive.getHex() === 0xff6a00,
  );

  // Các model còn lại dựng được, có node gốc đúng tên.
  check('D23. Nút cao su có thìa sắt xuyên qua dựng được', buildRubberStopperSpoonModel().getObjectByName('rubber-stopper-spoon') !== undefined);
  check('D24. Nút bần dựng được', buildCorkStopperModel().getObjectByName('cork-stopper') !== undefined);
  check('D25. Dao cắt natri dựng được', buildSodiumKnifeModel().getObjectByName('sodium-knife') !== undefined);
}

// ---------------------------------------------------------------------------
// E. Mapping instanceState <-> NaClState + danger store
// ---------------------------------------------------------------------------
function testMappingAndStore(): void {
  console.log('E. Mapping instanceState + danger store:');

  const done = stateCooled();
  const patch = naClInstancePatchFromState(done);
  check(
    'E1. naClInstancePatchFromState: patch giữ đủ cờ (bước 6, đã xong, đã nguội, mẩu 0,5 g)',
    patch.naClStepIndex === 6 &&
      patch.naClReactionDone === true &&
      patch.naClFlaskCooled === true &&
      patch.naClSodiumMassG === 0.5 &&
      patch.naClPpeOn === true,
    `patch=${JSON.stringify(patch)}`,
  );
  const back = naClStateFromInstance(patch, 0);
  check(
    'E2. naClStateFromInstance(patch, 0): khôi phục đúng trạng thái (bước 6, đã xong, đã nguội, mẩu 0,5 g)',
    back.stepIndex === 6 && back.reactionDone && back.cooled && back.sodiumMassG === 0.5,
  );
  const fresh = naClStateFromInstance({}, 0);
  check('E3. naClStateFromInstance({}): trạng thái ban đầu khi chưa có field nào', fresh.stepIndex === 0 && !fresh.ppeOn && fresh.sodiumMassG === null);

  clearNaClAlerts();
  check('E4. Danger store ban đầu: không cảnh báo (snapshot không còn field hoodOn)', getNaClDangerSnapshot().danger === null && getNaClDangerSnapshot().warning === null && !('hoodOn' in getNaClDangerSnapshot()));
  const s = initialNaClState();
  const red = activeRedDanger(run(s, { type: 'grab-sodium-bare-cursor' }));
  const amber = activeAmberWarning(run(s, { type: 'wet-tool-in-flask' }));
  setNaClAlerts(red, amber);
  check('E5. setNaClAlerts: store giữ đúng cảnh báo đỏ + vàng', getNaClDangerSnapshot().danger?.id === 'na-grab-bare-cursor' && getNaClDangerSnapshot().warning?.id === 'wet-tool-cl2');
  check('E6. Snapshot cảnh báo chỉ còn 2 field danger/warning (không còn hoodOn)', Object.keys(getNaClDangerSnapshot()).sort().join(',') === 'danger,warning');
  clearNaClAlerts();
  check('E7. clearNaClAlerts: store sạch', getNaClDangerSnapshot().danger === null && getNaClDangerSnapshot().warning === null);
}

testHappyPath();
testMassThresholds();
testDangers();
testIntegration();
testMappingAndStore();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
