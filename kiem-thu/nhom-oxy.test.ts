/**
 * Test thí nghiệm Đốt bột nhôm trong không khí (4Al + 3O₂ → 2Al₂O₃).
 * Chạy bằng: npx tsx kiem-thu/nhom-oxy.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * MÔ HÌNH TỰ DO (Tran chốt 22:51 +07): panel KHÔNG hiện danh sách các
 * bước, KHÔNG khóa bước — engine tính kết quả từ TRẠNG THÁI. Test kiểm
 * tra ma trận M1–M16 (mọi trường hợp sai thứ tự thao tác), 12 trường
 * hợp sai/nguy hiểm (mục 3 spec), ô nhập lượng tự do + chặn đỏ ≥ 5 g,
 * đốt trong bình O₂ tinh khiết + kẹp Keck tháo/lắp.
 *
 * Gồm 6 tầng:
 *  A. Test thuần logic định lượng R17 (qua engine chung solveStoichiometry):
 *     0,5 g → 0,94 g Al₂O₃ / 15,5 kJ; 2 g → 3,78 g / 62,1 kJ; bình O₂
 *     250 mL: điểm vừa đủ 0,36 g Al, Al₂O₃ 0,69 g, nhiệt 11,3 kJ; 0,5 g
 *     trong bình O₂ → O₂ hết, Al dư 0,14 g; 5 L không khí: 1 g Al → O₂
 *     dư 361 mL, Al₂O₃ 1,89 g, 31,0 kJ.
 *  B. Test ma trận tự do M1–M16 (AL-O2-SPEC.md mục 2b).
 *  C. Test 12 trường hợp sai/nguy hiểm (mục 3 spec): đúng mức đỏ/vàng,
 *     đúng id cảnh báo, tắt khi sửa lại đúng, mức đỏ ưu tiên hơn vàng.
 *  D. Test ô nhập lượng tự do + nút chọn nhanh + chặn đỏ ≥ 5 g.
 *  E. Test đốt trong bình O₂ + kẹp Keck (tháo/lắp, mở nút phải tháo kẹp
 *     trước) + nạp lại khí O₂.
 *  F. Test tích hợp qua model thật: AlO2-3D (lọ bột nhôm, đĩa kết tinh,
 *     giấy trắng, bình O₂ + kẹp Keck) + catalog 129 mục (sau khi xóa tủ hút) + buildProceduralEquipmentGroup
 *     + mapping instanceState + danger store + mạng nơ-ron (4 node mới,
 *     cụm EXP-AL-O2, mọi node có ≥ 1 cạnh).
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
import {
  EXPERIMENT_MACRO_CLUSTERS,
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  buildAlPowderBottleModel,
  buildCrystallizingDishModel,
  buildO2FlaskModel,
  buildWhitePaperModel,
  updateAlO2BottleVisuals,
  updateAlO2DishVisuals,
  updateAlO2FlaskVisuals,
  updateAlO2PaperVisuals,
} from '../src/phong-lab-3d/nhom-oxy-3d';
import {
  clearAlO2Alerts,
  getAlO2DangerSnapshot,
  setAlO2Alerts,
} from '../src/phong-lab-3d/nhom-oxy/nguy-hiem-kho';
import {
  AL_COOL_DOWN_SEC,
  AL_DEFAULT_AMOUNT_G,
  AL_JAR_OPEN_WARN_SEC,
  AL_LARGE_AMOUNT_G,
  AL_MAX_AMOUNT_G,
  AL_O2_DANGERS,
  AL_PINCH_G,
  O2_FLASK_VOLUME_ML,
  activeAlO2AmberWarning as activeAmberWarning,
  activeAlO2RedDanger as activeRedDanger,
  alO2InstancePatchFromState,
  alO2Reduce,
  alO2StateFromInstance,
  alStoichiometricMassGInO2Flask,
  initialAlO2State,
  o2MolesInFlask,
  resolveAlO2Dangers,
  solveAlO2Dish,
  solveAlO2FiveLitersAir,
  solveAlO2Flask,
  type AlO2Action,
  type AlO2State,
} from '../src/phong-lab-3d/nhom-oxy/dong-co';
import { solveStoichiometry } from '../src/phong-lab-3d/hoa-chat/dinh-luong';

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

function run(s: AlO2State, action: AlO2Action): AlO2State {
  return alO2Reduce(s, action).state;
}

/** Máy trạng thái đã có bột trên giấy + lửa trong đĩa đang cháy — KHÔNG
 *  bật kính, để test M3/M4/C6/C7/C12 kiểm tra cảnh báo vàng #6/#7/#12. */
function stateAtBurning(): AlO2State {
  let s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: AL_DEFAULT_AMOUNT_G,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  s = run(s, { type: 'sprinkle-powder', tongsReady: true });
  return s;
}

/** Chạy tick cho tới khi cháy trong đĩa xong (tối đa 200 tick × 0,125 s). */
function tickUntilDishBurnDone(s: AlO2State): AlO2State {
  for (let i = 0; i < 200 && s.burning; i++) {
    s = run(s, { type: 'tick', dtSec: 0.125 });
  }
  return s;
}

/** Chạy tick cho tới khi đĩa nguội hẳn (tối đa 200 tick × 0,125 s). */
function tickUntilDishCooled(s: AlO2State): AlO2State {
  for (let i = 0; i < 200 && !s.cooled; i++) {
    s = run(s, { type: 'tick', dtSec: 0.125 });
  }
  return s;
}

console.log('A. Định lượng R17 (4Al + 3O₂ → 2Al₂O₃, qua engine chung)');
{
  const r05 = solveAlO2Dish(0.5);
  check('A1a 0,5 g Al trong đĩa: Al là chất hết', r05.limitingId === 'al');
  check('A1b 0,5 g Al → Al₂O₃ 0,94 g', approx(r05.al2o3MassG, 0.944, 0.01), `got ${r05.al2o3MassG}`);
  check('A1c 0,5 g Al → tỏa 15,5 kJ', approx(r05.heatKJ, 15.52, 0.05), `got ${r05.heatKJ}`);
  check('A1d 0,5 g Al trong đĩa: không dư Al', approx(r05.alRemainingG, 0, 1e-9));
  const r2 = solveAlO2Dish(2);
  check('A2a 2 g Al → Al₂O₃ 3,78 g', approx(r2.al2o3MassG, 3.778, 0.01), `got ${r2.al2o3MassG}`);
  check('A2b 2 g Al → tỏa 62,1 kJ', approx(r2.heatKJ, 62.07, 0.05), `got ${r2.heatKJ}`);
  check('A3a O₂ trong bình 250 mL ≈ 0,0101 mol', approx(o2MolesInFlask(), 0.01008, 0.0001), `got ${o2MolesInFlask()}`);
  check('A3b Điểm vừa đủ trong bình O₂ ≈ 0,36 g Al', approx(alStoichiometricMassGInO2Flask(), 0.363, 0.005), `got ${alStoichiometricMassGInO2Flask()}`);
  const rFlaskExact = solveAlO2Flask(0.363, O2_FLASK_VOLUME_ML);
  check('A3c 0,36 g Al + O₂ 250 mL: vừa đủ (isExact)', rFlaskExact.solution.isExact);
  check('A3d Vừa đủ: Al₂O₃ 0,69 g', approx(rFlaskExact.al2o3MassG, 0.687, 0.01), `got ${rFlaskExact.al2o3MassG}`);
  check('A3e Vừa đủ: tỏa 11,3 kJ', approx(rFlaskExact.heatKJ, 11.29, 0.05), `got ${rFlaskExact.heatKJ}`);
  const rFlaskExcess = solveAlO2Flask(0.5, O2_FLASK_VOLUME_ML);
  check('A4a 0,5 g Al trong bình O₂: O₂ là chất hết', rFlaskExcess.limitingId === 'o2');
  check('A4b 0,5 g Al trong bình O₂: Al dư 0,14 g', approx(rFlaskExcess.alRemainingG, 0.137, 0.01), `got ${rFlaskExcess.alRemainingG}`);
  check('A4c 0,5 g Al trong bình O₂: Al₂O₃ 0,69 g', approx(rFlaskExcess.al2o3MassG, 0.687, 0.01), `got ${rFlaskExcess.al2o3MassG}`);
  check('A4d 0,5 g Al trong bình O₂: O₂ dùng hết 250 mL', approx(rFlaskExcess.o2UsedMl, 250, 0.5), `got ${rFlaskExcess.o2UsedMl}`);
  const r5L = solveAlO2FiveLitersAir(1);
  check('A5a 1 g Al trong 5 L không khí: Al là chất hết', r5L.limitingId === 'al');
  check('A5b 1 g Al trong 5 L không khí: O₂ dư 361 mL', approx(r5L.solution.excess['o2']?.ml ?? -1, 361.4, 1), `got ${r5L.solution.excess['o2']?.ml}`);
  check('A5c 1 g Al trong 5 L không khí: Al₂O₃ 1,89 g', approx(r5L.al2o3MassG, 1.889, 0.01), `got ${r5L.al2o3MassG}`);
  check('A5d 1 g Al trong 5 L không khí: tỏa 31,0 kJ', approx(r5L.heatKJ, 31.03, 0.05), `got ${r5L.heatKJ}`);
  const r0 = solveAlO2Dish(0);
  check('A6 0 g Al → chưa phản ứng được (insufficient)', r0.solution.insufficient);
  const direct = solveStoichiometry('al-o2', [
    { speciesId: 'al', amount: 0.5, unit: 'g' },
    { speciesId: 'o2', amount: 21000, unit: 'mL' },
  ]);
  check('A7 R17 có trong STOICH_REACTIONS (solveStoichiometry chạy được)', direct.equation === '4Al + 3O₂ → 2Al₂O₃');
}

console.log('B. Ma trận tự do M1–M16 (không có biến bước)');
{
  // M1: rắc bột vào đĩa lạnh → bột nằm yên, không cháy; châm lửa sau → cháy ngay.
  let s = initialAlO2State();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'sprinkle-powder', tongsReady: true });
  check('M1a Rắc bột vào đĩa lạnh: bột nằm yên trong đĩa', approx(s.powderInDishG, AL_PINCH_G) && !s.burning);
  check('M1b Rắc bột vào đĩa lạnh: báo vàng #9 (powder-no-fire)', activeAmberWarning(s)?.id === 'powder-no-fire');
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  check('M1c Châm lửa sau: bột đã rắc cháy ngay', s.burning && approx(s.powderInDishG, 0));
  check('M1d Châm lửa sau: cảnh báo #9 tắt', activeAmberWarning(s)?.id !== 'powder-no-fire');

  // M2: châm lửa trước rồi rắc → cháy ngay.
  s = initialAlO2State();
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'sprinkle-powder', tongsReady: true });
  check('M2 Châm lửa trước rồi rắc: cháy ngay', s.burning && approx(s.burnRemainingG, AL_PINCH_G));

  // M3/M4: đang cháy thì báo vàng #6 (khói/bụi Al₂O₃ thoát ra phòng —
  // không còn tủ hút để bật, #6 chỉ tắt khi lửa tắt); bật kính giữa
  // chừng khi đang cháy → cảnh báo #7 tắt.
  s = stateAtBurning();
  check('M3a Đang cháy: báo vàng #6 (smoke-burning)', activeAmberWarning(s)?.id === 'smoke-burning');
  check('M4a Đang cháy mà kính tắt: báo vàng #7 sau #6', resolveAlO2Dangers(s).some((d) => d.id === 'goggles-off-burning'));
  s = run(s, { type: 'toggle-ppe' });
  check('M4b Bật kính giữa chừng: cảnh báo #7 tắt', !resolveAlO2Dangers(s).some((d) => d.id === 'goggles-off-burning'));
  check('M3b Không còn tủ hút: #6 vẫn báo khi lửa còn cháy', resolveAlO2Dangers(s).some((d) => d.id === 'smoke-burning'));
  s = tickUntilDishBurnDone(s);
  check('M3c Lửa tắt: cảnh báo #6 tắt', !resolveAlO2Dangers(s).some((d) => d.id === 'smoke-burning'));

  // M5: rắc khi hết bột → không chạy.
  s = initialAlO2State();
  const r5 = alO2Reduce(s, { type: 'sprinkle-powder', tongsReady: true });
  check('M5 Rắc khi hết bột: không chạy (ok=false)', !r5.ok && r5.state.powderOnPaperG === 0);

  // M6: đổ cả đống bột vào lửa một lần → cháy, lửa mạnh hơn (đợt cháy lớn).
  s = initialAlO2State();
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 2,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'dump-powder', tongsReady: true });
  check('M6 Đổ cả 2 g bột vào lửa: cháy với đợt cháy 2 g', s.burning && approx(s.burnEpisodeTotalG, 2));

  // M7: chọn lượng ≥ 5 g → chặn đỏ.
  s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  const r7 = alO2Reduce(s, {
    type: 'scoop-powder',
    amountG: 5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('M7a Múc 5 g bột: bị chặn (ok=false)', !r7.ok);
  check('M7b Múc 5 g bột: báo đỏ #4 (too-much-powder)', r7.danger?.id === 'too-much-powder');
  check('M7c Múc 5 g bột: không có bột nào được lấy', r7.state.powderOnPaperG === 0);

  // M8: đổ bột trực tiếp vào đĩa (không qua giấy trắng) → được.
  s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'dish',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('M8 Đổ bột trực tiếp vào đĩa: bột vào đĩa (không qua giấy)', approx(s.powderInDishG, 0.5) && approx(s.powderOnPaperG, 0));

  // M9: làm đổ bột ra bàn → hao hụt, phải múc thêm.
  s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'spill-powder' });
  check('M9a Làm đổ bột: bột trên giấy hết, ghi hao hụt 0,5 g', approx(s.powderOnPaperG, 0) && approx(s.spilledG, 0.5));
  const r9 = alO2Reduce(s, { type: 'sprinkle-powder', tongsReady: true });
  check('M9b Sau khi làm đổ: rắc không được — phải múc thêm', !r9.ok);

  // M10: chạm đĩa đang nóng → chặn đỏ.
  s = stateAtBurning();
  s = tickUntilDishBurnDone(s);
  check('M10a Cháy xong: đĩa còn nóng', s.dishHot && !s.cooled);
  const r10 = alO2Reduce(s, { type: 'touch-hot-dish' });
  check('M10b Chạm đĩa đang nóng: bị chặn (ok=false)', !r10.ok);
  check('M10c Chạm đĩa đang nóng: báo đỏ #3 (touch-hot-dish)', r10.danger?.id === 'touch-hot-dish');

  // M11: đợi nguội → chạm được + dọn được.
  s = tickUntilDishCooled(s);
  check('M11a Sau 4 s: đĩa đã nguội hẳn', s.cooled && !s.dishHot && approx(s.dishTempC, 25));
  const r11 = alO2Reduce(s, { type: 'touch-hot-dish' });
  check('M11b Đĩa nguội: chạm được (ok=true)', r11.ok);
  const r11c = alO2Reduce(s, { type: 'cleanup' });
  check('M11c Đĩa nguội: dọn dẹp được', r11c.ok && r11c.state.cleanedUp);

  // M12: đốt nhôm trong O₂ (xem tầng E).
  // M13: dọn dẹp khi đĩa còn nóng → chặn.
  s = stateAtBurning();
  s = tickUntilDishBurnDone(s);
  const r13 = alO2Reduce(s, { type: 'cleanup' });
  check('M13 Dọn dẹp khi đĩa còn nóng: bị chặn (ok=false)', !r13.ok && r13.danger?.id === 'touch-hot-dish');

  // M14: châm lửa khi chưa đặt đĩa → không chạy.
  s = initialAlO2State();
  const r14 = alO2Reduce(s, { type: 'light-dish-fire', dishOnBench: false, lampLit: true });
  check('M14 Châm lửa khi chưa đặt đĩa: không chạy', !r14.ok && !r14.state.dishFireLit);

  // M15: rắc bột khi chưa múc bột → không chạy.
  s = initialAlO2State();
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  const r15 = alO2Reduce(s, { type: 'sprinkle-powder', tongsReady: true });
  check('M15 Rắc bột khi chưa múc: không chạy', !r15.ok && !r15.state.burning);

  // M16: đốt khối nhôm đặc → không cháy, cảnh báo vàng #8.
  s = initialAlO2State();
  const r16 = alO2Reduce(s, { type: 'burn-solid-block', blockOnBench: true });
  check('M16a Đốt khối nhôm đặc: không có phản ứng (ok=false)', !r16.ok && !r16.state.burning);
  check('M16b Đốt khối nhôm đặc: báo vàng #8 (solid-block)', r16.warning?.id === 'solid-block');
}

console.log('C. 12 trường hợp sai/nguy hiểm (mức đỏ/vàng, tự tắt khi sửa đúng)');
{
  // #1: thổi bột → đỏ, phản ứng dừng.
  let s = stateAtBurning();
  const c1 = alO2Reduce(s, { type: 'blow-dust' });
  check('C1a Thổi bột: báo đỏ #1 (dust-explosion)', c1.danger?.id === 'dust-explosion');
  check('C1b Thổi bột: phản ứng dừng ngay', !c1.state.burning);
  check('C1c Sửa đúng (acknowledge-fix): cảnh báo #1 tắt', !alO2Reduce(c1.state, { type: 'acknowledge-fix' }).state.dustBlown);

  // #2: đổ nước lên lửa → đỏ, lửa tắt.
  s = stateAtBurning();
  const c2 = alO2Reduce(s, { type: 'pour-water-on-fire' });
  check('C2a Đổ nước lên lửa: báo đỏ #2 (water-on-fire)', c2.danger?.id === 'water-on-fire');
  check('C2b Đổ nước lên lửa: lửa tắt', !c2.state.burning && !c2.state.dishFireLit);

  // #3: chạm đĩa nóng → đỏ (đã kiểm ở M10).
  s = stateAtBurning();
  s = tickUntilDishBurnDone(s);
  check('C3 Chạm đĩa nóng: báo đỏ #3', activeRedDanger(s) === null && alO2Reduce(s, { type: 'touch-hot-dish' }).danger?.id === 'touch-hot-dish');

  // #4: lượng ≥ 5 g → đỏ (đã kiểm ở M7).
  check('C4 Mức chặn đỏ ≥ 5 g đúng hằng số', AL_MAX_AMOUNT_G === 5);

  // #5: vật dễ cháy gần → đỏ.
  s = initialAlO2State();
  const c5 = alO2Reduce(s, { type: 'flammables-near' });
  check('C5 Vật dễ cháy gần lửa: báo đỏ #5 (flammables-near)', c5.danger?.id === 'flammables-near');

  // #6/#7: đang cháy → vàng #6 khói/bụi + #7 kính tắt (đã kiểm ở M3/M4).
  s = stateAtBurning();
  check('C6 Đang cháy: báo vàng #6 (smoke-burning)', resolveAlO2Dangers(s).some((d) => d.id === 'smoke-burning'));
  check('C7 Kính tắt khi đang cháy: báo vàng #7', resolveAlO2Dangers(s).some((d) => d.id === 'goggles-off-burning'));

  // #8: khối đặc → vàng (đã kiểm ở M16).
  check('C8 Khối nhôm đặc: báo vàng #8', AL_O2_DANGERS['solid-block'].level === 'amber');

  // #9: bột chưa cháy → vàng (đã kiểm ở M1).
  check('C9 Bột chưa cháy: báo vàng #9', AL_O2_DANGERS['powder-no-fire'].level === 'amber');

  // #10: lọ mở nắp quá 30 s → vàng.
  s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  for (let i = 0; i < 31 / 0.125; i++) s = run(s, { type: 'tick', dtSec: 0.125 });
  check('C10a Lọ mở nắp 31 s: báo vàng #10 (jar-left-open)', resolveAlO2Dangers(s).some((d) => d.id === 'jar-left-open'));
  check('C10b Ngưỡng báo vàng lọ mở nắp = 30 s', AL_JAR_OPEN_WARN_SEC === 30);
  s = run(s, { type: 'close-jar' });
  check('C10c Đậy nắp: cảnh báo #10 tắt', !resolveAlO2Dangers(s).some((d) => d.id === 'jar-left-open'));

  // #11: múc bột bằng tay → đỏ; múc bằng thìa thì tắt.
  s = initialAlO2State();
  const c11 = alO2Reduce(s, { type: 'scoop-bare-hand' });
  check('C11a Múc bột bằng tay: báo đỏ #11 (bare-hand-scoop)', c11.danger?.id === 'bare-hand-scoop');
  s = run(c11.state, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('C11b Múc bằng thìa inox: cảnh báo #11 tắt', !s.bareHandScoop);

  // #12: hít khói khi cháy quá nửa → vàng.
  s = stateAtBurning();
  // Đang cháy, tiến độ > 50%: tick tới khi burnProgress > 0,5.
  for (let i = 0; i < 100 && s.burnProgress <= 0.5; i++) s = run(s, { type: 'tick', dtSec: 0.125 });
  check('C12 Cháy quá nửa: báo vàng #12 (smoke-inhale)', resolveAlO2Dangers(s).some((d) => d.id === 'smoke-inhale'));

  // Đỏ ưu tiên hơn vàng; sửa đúng thì tắt. Dùng trạng thái có cả đỏ
  // (#4 lượng ≥ 5 g) và vàng (#10 lọ mở nắp quá 30 s) cùng lúc.
  s = initialAlO2State();
  s = run(s, { type: 'open-jar', jarOnBench: true });
  for (let i = 0; i < 31 / 0.125; i++) s = run(s, { type: 'tick', dtSec: 0.125 });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('C13a Có cả đỏ + vàng: đỏ hiển thị trước', activeRedDanger(s)?.id === 'too-much-powder' && activeAmberWarning(s)?.id === 'jar-left-open');
  s = run(s, { type: 'acknowledge-fix' });
  check('C13b Sửa đúng: đỏ tắt (vàng #10 còn tới khi đậy nắp)', activeRedDanger(s) === null && activeAmberWarning(s)?.id === 'jar-left-open');
}

console.log('D. Ô nhập lượng tự do + nút chọn nhanh + chặn đỏ');
{
  let s = initialAlO2State();
  check('D1 Lượng mặc định 0,5 g', approx(s.amountInputG, AL_DEFAULT_AMOUNT_G));
  s = run(s, { type: 'set-amount', amountG: 2 });
  check('D2a Nút chọn nhanh "Lượng lớn" 2 g', approx(s.amountInputG, AL_LARGE_AMOUNT_G));
  s = run(s, { type: 'set-amount', amountG: 0.75 });
  check('D2b Nhập số tự do 0,75 g (số thập phân)', approx(s.amountInputG, 0.75));
  s = run(s, { type: 'set-amount', amountG: 5 });
  check('D3a Nhập 5 g: ô nhập chấp nhận số (chặn ở lúc múc)', approx(s.amountInputG, 5));
  const r = alO2Reduce(s, {
    type: 'scoop-powder',
    amountG: 5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('D3b Múc 5 g: chặn đỏ #4', !r.ok && r.danger?.id === 'too-much-powder');
  s = run(r.state, { type: 'set-amount', amountG: 0.5 });
  check('D3c Nhập lại 0,5 g: cảnh báo #4 tắt', !s.amountBlocked);
  s = run(s, { type: 'set-amount', amountG: 4.9 });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  const r2 = alO2Reduce(s, {
    type: 'scoop-powder',
    amountG: 4.9,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  check('D4 4,9 g (< 5 g): múc được (không chặn)', r2.ok && approx(r2.state.powderOnPaperG, 4.9));
}

console.log('E. Đốt trong bình O₂ + kẹp Keck + nạp lại khí');
{
  // Chuẩn bị: bột trên giấy → xúc lên muỗng → châm lửa muỗng.
  let s = initialAlO2State();
  s = run(s, { type: 'toggle-ppe' });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s = run(s, { type: 'load-spoon', spoonReady: true });
  check('E1 Xúc 1 nhúm (0,1 g) lên muỗng đốt', approx(s.powderOnSpoonG, AL_PINCH_G) && approx(s.powderOnPaperG, 0.4));
  const noLamp = alO2Reduce(s, { type: 'ignite-spoon', lampLit: false });
  check('E2 Châm lửa muỗng khi đèn cồn tắt: không chạy', !noLamp.ok && !noLamp.state.spoonIgnited);
  s = run(s, { type: 'ignite-spoon', lampLit: true });
  check('E3 Châm lửa muỗng trên đèn cồn: bột trên muỗng cháy', s.spoonIgnited);
  // Mở nút bình khi kẹp Keck còn kẹp → chặn.
  const keckBlocked = alO2Reduce(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: true });
  check('E4a Mở nút bình khi kẹp Keck còn kẹp: bị chặn', !keckBlocked.ok && !keckBlocked.state.o2FlaskOpen);
  s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
  check('E4b Tháo kẹp Keck rồi mở nút: mở được', s.o2FlaskOpen);
  // Đưa muỗng vào bình khi chưa mở nút → không chạy.
  let s2 = initialAlO2State();
  s2 = run(s2, { type: 'open-jar', jarOnBench: true });
  s2 = run(s2, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s2 = run(s2, { type: 'load-spoon', spoonReady: true });
  s2 = run(s2, { type: 'ignite-spoon', lampLit: true });
  const closed = alO2Reduce(s2, { type: 'insert-spoon-o2', flaskOnBench: true });
  check('E5 Đưa muỗng vào bình khi chưa mở nút: không chạy', !closed.ok && !closed.state.flaskBurning);
  // Đưa muỗng vào bình O₂: 0,1 g Al cháy hết (O₂ dư).
  const ins = alO2Reduce(s, { type: 'insert-spoon-o2', flaskOnBench: true });
  check('E6a Đưa muỗng vào bình O₂: cháy trong bình', ins.ok && ins.state.flaskBurning);
  check('E6b 0,1 g Al trong bình O₂: Al cháy hết (O₂ dư)', approx(ins.state.spoonAlRemainingG, 0, 1e-9));
  check('E6c 0,1 g Al trong bình O₂: Al₂O₃ 0,19 g', approx(ins.state.flaskAl2o3MassG, 0.189, 0.01), `got ${ins.state.flaskAl2o3MassG}`);
  check('E6d Đưa muỗng vào bình: nút bình đậy lại ngay', !ins.state.o2FlaskOpen);
  check('E6e Đưa muỗng vào bình: O₂ còn 181 mL (dùng 69 mL cho 0,1 g Al)', approx(ins.state.o2RemainingMl, 181.1, 0.5), `got ${ins.state.o2RemainingMl}`);
  // Tick tới khi cháy trong bình xong → nguội.
  s = ins.state;
  for (let i = 0; i < 200 && s.flaskBurning; i++) s = run(s, { type: 'tick', dtSec: 0.125 });
  check('E7a Cháy trong bình O₂ xong: flaskBurnDone', s.flaskBurnDone && !s.flaskBurning);
  for (let i = 0; i < 200 && !s.flaskCooled; i++) s = run(s, { type: 'tick', dtSec: 0.125 });
  check('E7b Sau 4 s: bình O₂ đã nguội', s.flaskCooled);
  // Nạp lại khí O₂.
  s = run(s, { type: 'refill-o2' });
  check('E8 Nạp lại khí O₂: đầy 250 mL', approx(s.o2RemainingMl, O2_FLASK_VOLUME_ML));
  // Bình O₂ hết khí thì không đốt được nữa.
  let s3 = initialAlO2State();
  s3 = run(s3, { type: 'open-jar', jarOnBench: true });
  s3 = run(s3, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'paper',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  s3 = run(s3, { type: 'load-spoon', spoonReady: true });
  s3 = run(s3, { type: 'ignite-spoon', lampLit: true });
  s3 = run(s3, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
  s3 = { ...s3, o2RemainingMl: 0 };
  const empty = alO2Reduce(s3, { type: 'insert-spoon-o2', flaskOnBench: true });
  check('E9 Bình O₂ hết khí: không đốt được', !empty.ok && !empty.state.flaskBurning);
}

console.log('F. Tích hợp qua model thật + catalog + mạng nơ-ron');
{
  // F1: 4 model mới build được, có đủ node đặt tên + userData tap.
  const bottle = buildAlPowderBottleModel();
  check('F1a Lọ bột nhôm build được', bottle.children.length > 0);
  check('F1b Lọ bột nhôm: nắp có userData.isAlO2JarCap', Boolean(bottle.getObjectByName('al_cap')?.userData.isAlO2JarCap));
  check('F1c Lọ bột nhôm: có nhãn + bề mặt bột', Boolean(bottle.getObjectByName('al_label')) && Boolean(bottle.getObjectByName('al_powder_surface')));
  const dish = buildCrystallizingDishModel();
  check('F1d Đĩa kết tinh build được (có mỏ rót)', Boolean(dish.getObjectByName('dish_spout')));
  check('F1e Đĩa kết tinh: có lửa mồi + lửa cháy + tia lửa + Al₂O₃', Boolean(dish.getObjectByName('dish_fire')) && Boolean(dish.getObjectByName('burn_flame')) && Boolean(dish.getObjectByName('burn_sparks')) && Boolean(dish.getObjectByName('al2o3_powder')));
  const paper = buildWhitePaperModel();
  check('F1f Tờ giấy trắng build được (có đống bột)', Boolean(paper.getObjectByName('powder_pile')));
  const flask = buildO2FlaskModel();
  check('F1g Bình O₂ build được', flask.children.length > 0);
  check('F1h Bình O₂: nút có userData.isO2FlaskStopper', Boolean(flask.getObjectByName('o2_stopper')?.userData.isO2FlaskStopper));
  check('F1i Bình O₂: không còn vòng kẹp cổ màu đỏ (keck_clamp)', flask.getObjectByName('keck_clamp') === undefined);
  check(
    'F1j Bình O₂: dáng bình tam giác cổ mài + nút cầu + nhãn O₂ + vạch chia + hitbox + lửa + khói',
    Boolean(flask.getObjectByName('o2_body')) &&
      Boolean(flask.getObjectByName('o2_body_inner')) &&
      Boolean(flask.getObjectByName('o2_neck')) &&
      Boolean(flask.getObjectByName('o2_stopper_ball')) &&
      Boolean(flask.getObjectByName('o2_body_hitbox')) &&
      Boolean(flask.getObjectByName('o2_label')) &&
      Boolean(flask.getObjectByName('o2_graduation_0')) &&
      Boolean(flask.getObjectByName('flask_burn_flame')) &&
      Boolean(flask.getObjectByName('flask_smoke')),
  );
  flask.updateMatrixWorld(true);
  const flaskBox = new THREE.Box3().setFromObject(flask);
  check(
    'F1k Bình O₂: đáy chạm mặt bàn chuẩn xác (min.y ≈ 0,002) & chiều cao khi đậy nút ≈ 17,2 cm',
    approx(flaskBox.min.y, 0.002, 0.002) && approx(flaskBox.max.y - flaskBox.min.y, 0.172, 0.015),
    `minY=${flaskBox.min.y.toFixed(4)} height=${(flaskBox.max.y - flaskBox.min.y).toFixed(4)}`,
  );

  // F2: cập nhật visual đĩa theo trạng thái.
  const st = stateAtBurning();
  updateAlO2DishVisuals(dish, st);
  check('F2a Đang cháy: lửa cháy hiện, lửa mồi ẩn', Boolean(dish.getObjectByName('burn_flame')?.visible) && !dish.getObjectByName('dish_fire')?.visible);
  const stDone = tickUntilDishCooled(tickUntilDishBurnDone(st));
  updateAlO2DishVisuals(dish, stDone);
  check('F2b Cháy xong + nguội: lửa tắt, bột trắng Al₂O₃ hiện', !dish.getObjectByName('burn_flame')?.visible && Boolean(dish.getObjectByName('al2o3_powder')?.visible));
  const stCold = initialAlO2State();
  const stColdPowder = run(stCold, { type: 'open-jar', jarOnBench: true });
  const stColdPowder2 = run(stColdPowder, {
    type: 'scoop-powder',
    amountG: 0.5,
    target: 'dish',
    spoonReady: true,
    bottleOnBench: true,
    paperOnBench: true,
    dishOnBench: true,
  });
  updateAlO2DishVisuals(dish, stColdPowder2);
  check('F2c Bột trong đĩa lạnh: đống bột xám hiện, không cháy', Boolean(dish.getObjectByName('powder_pile')?.visible) && !dish.getObjectByName('burn_flame')?.visible);

  // F3: cập nhật visual lọ + giấy + bình O₂.
  updateAlO2BottleVisuals(bottle, true);
  check('F3a Mở nắp lọ: thấy bề mặt bột, nắp lệch sang bên', Boolean(bottle.getObjectByName('al_powder_surface')?.visible) && (bottle.getObjectByName('al_cap')?.position.x ?? 0) > 0);
  updateAlO2BottleVisuals(bottle, false);
  check('F3b Đậy nắp lọ: không thấy bột, nắp về chỗ cũ', !bottle.getObjectByName('al_powder_surface')?.visible && approx(bottle.getObjectByName('al_cap')?.position.x ?? -1, 0));
  updateAlO2PaperVisuals(paper, 0.5);
  check('F3c Giấy có 0,5 g bột: đống bột hiện', Boolean(paper.getObjectByName('powder_pile')?.visible));
  updateAlO2PaperVisuals(paper, 0);
  check('F3d Giấy hết bột: đống bột ẩn', !paper.getObjectByName('powder_pile')?.visible);
  updateAlO2FlaskVisuals(flask, initialAlO2State(), false);
  check(
    'F3e Đậy nút cầu bình O₂: nút cắm khít vào cổ mài (y ≈ 0,144 m)',
    approx(flask.getObjectByName('o2_stopper')?.position.y ?? 0, 0.144, 0.002) &&
      approx(flask.getObjectByName('o2_stopper')?.rotation.z ?? 1, 0, 0.001),
  );
  const stOpen = { ...initialAlO2State(), o2FlaskOpen: true };
  updateAlO2FlaskVisuals(flask, stOpen, false);
  check(
    'F3f Mở nút bình O₂: nút cầu nhấc lên khỏi miệng 14,2 cm + nghiêng sang bên',
    (flask.getObjectByName('o2_stopper')?.position.y ?? 0) > 0.144 &&
      Math.abs(flask.getObjectByName('o2_stopper')?.rotation.z ?? 0) > 0.3,
  );

  // F4: catalog 119 mục, 3 assetId mới còn lại đúng archetype (bình O₂ đã gỡ).
  check('F4a Catalog có 97 mục', MOCK_EQUIPMENT_ASSETS.length === 97, `got ${MOCK_EQUIPMENT_ASSETS.length}`);
  const byId = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
  const newItems: Array<[string, string]> = [
    ['OL3D-EQP-ALP-0001', 'al-powder-bottle'],
    ['OL3D-EQP-CRD-0001', 'crystallizing-dish'],
    ['OL3D-EQP-WHP-0001', 'white-paper'],
  ];
  for (const [assetId, arch] of newItems) {
    const item = byId.get(assetId);
    check(`F4b Catalog có ${assetId} (${arch})`, item?.geometry.proceduralArchetype === arch);
  }
  check('F4c Bình O₂ (OL3D-EQP-O2F-0001) đã gỡ khỏi catalog', !byId.has('OL3D-EQP-O2F-0001'));
  // F5: buildProceduralEquipmentGroup chạy được cho 3 archetype còn lại.
  for (const [assetId, arch] of newItems) {
    try {
      const group = buildProceduralEquipmentGroup(byId.get(assetId)!, false);
      check(`F5a buildProceduralEquipmentGroup(${arch}) không lỗi`, group instanceof THREE.Group);
    } catch (e) {
      check(`F5a buildProceduralEquipmentGroup(${arch}) không lỗi`, false, String(e));
    }
  }

  // F6: mapping instanceState ↔ AlO2State round-trip.
  const full = stateAtBurning();
  const patch = alO2InstancePatchFromState(full);
  const back = alO2StateFromInstance(patch);
  check('F6a Round-trip instanceState: burning + ppeOn giữ nguyên', back.burning === full.burning && back.ppeOn === full.ppeOn);
  check('F6b Round-trip instanceState: lượng bột + tiến độ giữ nguyên', approx(back.powderOnPaperG, full.powderOnPaperG) && approx(back.burnProgress, full.burnProgress));
  check('F6c Thời gian nguội đĩa = 4 s', AL_COOL_DOWN_SEC === 4);

  // F7: mạng nơ-ron — 3 node còn lại + cụm EXP-AL-O2, mọi node có ≥ 1 cạnh.
  const nodeIds = new Set(NEURAL_DEVICE_NODES.map((n) => n.id));
  for (const id of ['al-powder-bottle', 'crystallizing-dish', 'white-paper']) {
    check(`F7a Mạng nơ-ron có node ${id}`, nodeIds.has(id));
  }
  check('F7b Mạng nơ-ron có 97 node (và không còn o2-flask)', NEURAL_DEVICE_NODES.length === 97 && !nodeIds.has('o2-flask'), `got ${NEURAL_DEVICE_NODES.length}`);
  const cluster = EXPERIMENT_MACRO_CLUSTERS.find((c) => c.id === 'EXP-AL-O2');
  check('F7c Mạng nơ-ron có cụm EXP-AL-O2 (KHTN 9 Bài 18)', cluster?.title.includes('KHTN 9, Bài 18') === true);
  check('F7d Cụm EXP-AL-O2 có đủ 3 món mới còn lại + muỗng đốt + đèn cồn', ['al-powder-bottle', 'crystallizing-dish', 'white-paper', 'combustion-spoon', 'alcohol-lamp'].every((d) => cluster?.deviceIds.includes(d)));
  const edgeTargets = new Set<string>();
  for (const e of NEURAL_SYNAPSE_EDGES) {
    edgeTargets.add(e.source);
    edgeTargets.add(e.target);
  }
  let orphanCount = 0;
  for (const n of NEURAL_DEVICE_NODES) {
    if (!edgeTargets.has(n.id) && n.id !== 'bohr-atomic-model') orphanCount += 1;
  }
  check('F7e Mọi node (trừ bohr-atomic-model theo quyết của Tran) có ≥ 1 cạnh', orphanCount === 0, `orphan: ${orphanCount}`);
  const NEW_EDGE_IDS = [
    'SYN-ALP-WHP',
    'SYN-ALP-CRD',
    'SYN-WHP-CRD',
    'SYN-ALC-CRD',
  ];
  const newEdges = NEURAL_SYNAPSE_EDGES.filter((e) => NEW_EDGE_IDS.includes(e.id));
  check('F7f Có 4 cạnh còn lại cho bài Al+O₂', newEdges.length === 4, `got ${newEdges.length}`);
  check('F7g Tổng số cạnh = 122', NEURAL_SYNAPSE_EDGES.length === 122, `got ${NEURAL_SYNAPSE_EDGES.length}`);
  check('F7h Tổng số cụm = 10', EXPERIMENT_MACRO_CLUSTERS.length === 10, `got ${EXPERIMENT_MACRO_CLUSTERS.length}`);

  // F8: danger store subscribe/set/clear.
  clearAlO2Alerts();
  check('F8a Danger store ban đầu trống', getAlO2DangerSnapshot().danger === null && getAlO2DangerSnapshot().warning === null);
  setAlO2Alerts(AL_O2_DANGERS['too-much-powder'], AL_O2_DANGERS['powder-no-fire']);
  const snap = getAlO2DangerSnapshot();
  check('F8b Danger store set đỏ + vàng', snap.danger?.id === 'too-much-powder' && snap.warning?.id === 'powder-no-fire');
  clearAlO2Alerts();
  check('F8c Danger store clear', getAlO2DangerSnapshot().danger === null && getAlO2DangerSnapshot().warning === null);
}

console.log('G. Nhiệt độ đĩa đồng bộ với lửa (sửa Preview 1521d7b4 — lỗi 5)');
{
  // G1: châm lửa trong đĩa, chưa rắc bột → đĩa nóng dần, không còn 25 °C "đã nguội".
  let s = initialAlO2State();
  s = run(s, { type: 'light-dish-fire', dishOnBench: true, lampLit: true });
  check('G1a Châm lửa trong đĩa: lửa cháy', s.dishFireLit);
  for (let i = 0; i < 16; i++) s = run(s, { type: 'tick', dtSec: 0.125 }); // 2 s
  check('G1b Sau 2 s lửa cháy: đĩa nóng lên (>100 °C)', s.dishTempC > 100, `got ${s.dishTempC}`);
  check('G1c Sau 2 s lửa cháy: đĩa đang nóng (dishHot)', s.dishHot);
  // G2: dập lửa khi chưa rắc bột → đĩa nguội hẳn, không kẹt nóng.
  const rExt = alO2Reduce(s, { type: 'extinguish-dish-fire' });
  check('G2a Dập lửa khi chưa cháy bột: được', rExt.ok && !rExt.state.dishFireLit);
  s = rExt.state;
  for (let i = 0; i < 40; i++) s = run(s, { type: 'tick', dtSec: 0.125 }); // 5 s
  check('G2b Dập lửa rồi đợi 5 s: đĩa nguội hẳn', s.cooled && !s.dishHot && approx(s.dishTempC, 25), `got ${s.dishTempC}`);
  // G3: cháy xong mà lửa trong đĩa vẫn cháy → đĩa vẫn nguội sau 4 s (M11).
  s = stateAtBurning();
  s = tickUntilDishBurnDone(s);
  check('G3a Cháy xong (lửa đĩa vẫn cháy): đĩa còn nóng', s.dishHot && s.dishFireLit);
  s = tickUntilDishCooled(s);
  check('G3b Cháy xong + đợi: đĩa nguội hẳn sau 4 s', s.cooled && !s.dishHot && approx(s.dishTempC, 25));
}

console.log(`\nAl+O₂: ${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
