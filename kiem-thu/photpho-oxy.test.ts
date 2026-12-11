/**
 * Test thí nghiệm Đốt phosphor đỏ trong khí oxi (4P + 5O₂ → 2P₂O₅, R18).
 * Chạy bằng: npx tsx kiem-thu/photpho-oxy.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * MÔ HÌNH TỰ DO (Tran chốt 22:51 +07): panel KHÔNG hiện danh sách các
 * bước, KHÔNG khóa bước — engine tính kết quả từ TRẠNG THÁI. Test kiểm
 * tra ma trận N1–N16 (mọi trường hợp sai thứ tự thao tác), 12 trường
 * hợp sai/nguy hiểm, ô nhập lượng tự do + chặn đỏ ≥ 0,5 g, đốt trong
 * bình O₂ tinh khiết + kẹp Keck tháo/lắp, bước phụ hòa tan P₂O₅ → H₃PO₄.
 *
 * Gồm 8 tầng:
 *  A. Test thuần logic định lượng R18 (qua engine chung solveStoichiometry):
 *     0,2 g → P₂O₅ 0,458 g, O₂ dư 50 mL; 0,1 g → 0,229 g, O₂ dư 150 mL;
 *     0,5 g → P dư 0,25 g, P₂O₅ 0,573 g; kiểm chứng chéo SGK Hóa 8
 *     Bài 4/tr.84: 12,4 g P + 17 g O₂ → P hết, O₂ dư 0,03 mol, P₂O₅ 28,4 g.
 *  B. Test bước phụ hòa tan: P₂O₅ + 3H₂O → 2H₃PO₄ (0,458 g trong 10 mL
 *     → H₃PO₄ ≈ 0,65 M → pH ≈ 1,1); quỳ xanh → đỏ (pH < 4,5).
 *  C. Test ma trận tự do N1–N16 (P-O2-SPEC.md mục 2).
 *  D. Test hệ cảnh báo 2 mức: đúng mức đỏ/vàng, đúng id cảnh báo, tắt
 *     khi sửa lại đúng, mức đỏ ưu tiên hơn vàng.
 *  E. Test ô nhập lượng tự do + nút chọn nhanh + chặn đỏ ≥ 0,5 g.
 *  F. Test bình O₂ + kẹp Keck (mở nút phải tháo kẹp trước) + nạp lại
 *     khí O₂ + phun nước (chưa nguội thì chưa phun được).
 *  G. Test mapping instanceState ↔ PO2State round-trip.
 *  H. Test tích hợp qua model thật: PO2-3D (lọ P đỏ, bình O₂ + chớp
 *     sáng/khói/bột P₂O₅/dung dịch, muỗng đốt) + catalog 129 mục +
 *     buildProceduralEquipmentGroup + mạng nơ-ron (node lọ P đỏ, cụm
 *     EXP-P-O2, mọi node có ≥ 1 cạnh).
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
import { buildO2FlaskModel } from '../src/phong-lab-3d/nhom-oxy-3d';
import { buildCombustionSpoonModel } from '../src/phong-lab-3d/natri-clo-3d';
import {
  buildRedPhosphorusBottleModel,
  updatePO2BottleVisuals,
  updatePO2FlaskVisuals,
  updateSpoonPhosphorusVisuals,
} from '../src/phong-lab-3d/photpho-oxy-3d';
import {
  clearPO2Alerts,
  getPO2DangerSnapshot,
  setPO2Alerts,
} from '../src/phong-lab-3d/photpho-oxy/nguy-hiem-kho';
import { getGasWarningSnapshot } from '../src/phong-lab-3d/canh-bao-khi';
import {
  P_COOL_DOWN_SEC,
  P_DEFAULT_AMOUNT_G,
  P_JAR_OPEN_WARN_SEC,
  P_MAX_AMOUNT_G,
  P_SMOKE_OPEN_THRESHOLD,
  PO2_DANGERS as P_O2_DANGERS,
  P_QUICK_AMOUNTS_G,
  PO2_MATRIX_DANGER,
  activePO2AmberWarning as activeAmberWarning,
  activePO2RedDanger as activeRedDanger,
  dissolveP2O5,
  initialPO2State,
  pO2EffectScale,
  pO2InstancePatchFromState,
  pO2Reduce,
  pO2StateFromInstance,
  solvePO2Air,
  solvePO2Flask,
  type PO2Action,
  type PO2State,
} from '../src/phong-lab-3d/photpho-oxy/dong-co';
import {
  LITMUS_PH_LOW,
  STOICH_REACTIONS,
  solveStoichiometry,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import { measureSolutionPh } from '../src/phong-lab-3d/giay-ph/dong-co';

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

function run(s: PO2State, action: PO2Action): PO2State {
  return pO2Reduce(s, action).state;
}

function runFull(s: PO2State, action: PO2Action) {
  return pO2Reduce(s, action);
}

function tick(s: PO2State, seconds: number): PO2State {
  let next = s;
  const steps = Math.ceil(seconds / 0.1);
  for (let i = 0; i < steps; i++) {
    next = run(next, { type: 'tick', dtSec: 0.1 });
  }
  return next;
}

/** Trạng thái đã có P trên muỗng (kính BẬT). */
function stateWithPowder(amountG = P_DEFAULT_AMOUNT_G): PO2State {
  let s = initialPO2State();
  s = run(s, { type: 'toggle-ppe', ppeOn: true });
  s = run(s, { type: 'open-jar', jarOnBench: true });
  s = run(s, {
    type: 'scoop-phosphorus',
    amountG,
    spoonReady: true,
    bottleOnBench: true,
  });
  return s;
}

/** Trạng thái P trên muỗng đang cháy vàng cam trong không khí. */
function stateIgnited(amountG = P_DEFAULT_AMOUNT_G): PO2State {
  let s = stateWithPowder(amountG);
  s = run(s, { type: 'ignite-spoon', lampLit: true, spoonReady: true });
  return s;
}

/** Trạng thái vừa cháy xong trong bình O₂ (khói đầy bình, bình còn nóng). */
function stateBurned(amountG = P_DEFAULT_AMOUNT_G): PO2State {
  let s = stateIgnited(amountG);
  s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
  s = run(s, { type: 'insert-spoon-o2', flaskOnBench: true });
  s = tick(s, 3); // cháy bùng ~2,5 s
  return s;
}

/** Trạng thái sau khi cháy xong + khói tan + bình nguội hẳn (~30 s). */
function stateCooled(amountG = P_DEFAULT_AMOUNT_G): PO2State {
  return tick(stateBurned(amountG), 30);
}

function testStoichiometry(): void {
  console.log('A. Định lượng R18 (4P + 5O₂ → 2P₂O₅)');
  const r02 = solvePO2Flask(0.2, 250);
  check(
    'A1. Chuẩn 0,2 g P + bình O₂ 250 mL → P₂O₅ 0,458 g, O₂ dư 50 mL, P hết',
    approx(r02.pBurnedG, 0.2, 0.005) &&
      approx(r02.p2o5MassG, 0.458, 0.005) &&
      approx(r02.o2RemainingMl, 50, 1) &&
      approx(r02.pExcessG, 0, 0.005),
    `p2o5=${r02.p2o5MassG.toFixed(3)} o2Left=${r02.o2RemainingMl.toFixed(1)}`,
  );
  check(
    'A2. 0,1 g P → P₂O₅ 0,229 g, O₂ dư 150 mL',
    approx(solvePO2Flask(0.1, 250).p2o5MassG, 0.229, 0.005) &&
      approx(solvePO2Flask(0.1, 250).o2RemainingMl, 150, 1),
  );
  const r05 = solvePO2Flask(0.5, 250);
  check(
    'A3. 0,5 g P → O₂ hết, P dư 0,25 g, P₂O₅ 0,573 g',
    approx(r05.pBurnedG, 0.25, 0.005) &&
      approx(r05.pExcessG, 0.25, 0.005) &&
      approx(r05.p2o5MassG, 0.573, 0.005) &&
      approx(r05.o2RemainingMl, 0, 1),
    `burned=${r05.pBurnedG.toFixed(3)} p2o5=${r05.p2o5MassG.toFixed(3)}`,
  );
  // Kiểm chứng chéo SGK Hóa 8 Bài 4/tr.84: 12,4 g P + 17 g O₂ → P hết,
  // O₂ dư 0,03 mol, P₂O₅ 28,4 g.
  const sgk = solveStoichiometry('p-o2', [
    { speciesId: 'p', amount: 12.4, unit: 'g' },
    { speciesId: 'o2', amount: 17, unit: 'g' },
  ]);
  check(
    'A4. Kiểm chứng chéo SGK: 12,4 g P + 17 g O₂ → P hết, O₂ dư 0,03 mol, P₂O₅ 28,4 g',
    sgk.limitingId === 'p' &&
      approx(sgk.excess['o2']?.moles ?? 0, 0.03, 0.005) &&
      approx(sgk.products['p2o5']?.grams ?? 0, 28.4, 0.1),
    `limiting=${sgk.limitingId} o2Excess=${(sgk.excess['o2']?.moles ?? 0).toFixed(4)} p2o5=${(sgk.products['p2o5']?.grams ?? 0).toFixed(1)}`,
  );
  check(
    'A5. Nhiệt tỏa ra: 0,2 g P → 4,85 kJ (24,27 kJ/g P)',
    approx(r02.heatKj, 4.85, 0.05),
    `heat=${r02.heatKj.toFixed(2)}`,
  );
  check(
    'A6. Đốt trong không khí mở (O₂ dư vô hạn): 0,2 g P → P₂O₅ 0,458 g',
    approx(solvePO2Air(0.2).p2o5MassG, 0.458, 0.005),
  );
  check(
    'A7. Tỉ lệ hiệu ứng: 0,2 g = 1,0; 0,1 g = 0,5; P ẩm × 0,6',
    approx(pO2EffectScale(0.2, false), 1) &&
      approx(pO2EffectScale(0.1, false), 0.5) &&
      approx(pO2EffectScale(0.2, true), 0.6),
  );
  check(
    'A8. Engine có đủ 24 phản ứng (R1–R22 + R17 + R18 + R19 + R20 + R21 + hòa tan)',
    Object.keys(STOICH_REACTIONS).length === 24 &&
      STOICH_REACTIONS['p-o2']?.equation === '4P + 5O₂ → 2P₂O₅',
    `count=${Object.keys(STOICH_REACTIONS).length}`,
  );
}

function testDissolve(): void {
  console.log('B. Bước phụ hòa tan P₂O₅ → H₃PO₄');
  const d = dissolveP2O5(0.458, 10);
  check(
    'B1. 0,458 g P₂O₅ trong 10 mL nước → H₃PO₄ 6,45 mmol, pH ≈ 1,1',
    approx(d.h3po4Mmol, 6.45, 0.05) && d.ph > 1.0 && d.ph < 1.3,
    `mmol=${d.h3po4Mmol.toFixed(2)} ph=${d.ph.toFixed(2)}`,
  );
  const d2 = dissolveP2O5(0.458, 20);
  check(
    'B2. Pha loãng gấp đôi (20 mL) → pH tăng nhưng vẫn < 2',
    d2.ph > d.ph && d2.ph < 2,
    `ph10=${d.ph.toFixed(2)} ph20=${d2.ph.toFixed(2)}`,
  );
  const m = measureSolutionPh({
    dissolvedMmol: { h3po4: 6.45 },
    liquidMl: 10,
    liquid: 'h3po4',
  });
  check(
    'B3. Quỳ/giấy pH đo dung dịch H₃PO₄ 0,65 M → pH ≈ 1,1, ô 1 (vùng acid mạnh)',
    m.ph > 1.0 && m.ph < 1.3 && m.nearestCell === 1,
    `ph=${m.ph.toFixed(2)} cell=${m.nearestCell} label=${m.phLabel}`,
  );
  check(
    'B4. pH ≈ 1,1 < 4,5 → quỳ tím XANH chuyển ĐỎ',
    m.ph < LITMUS_PH_LOW,
    `ph=${m.ph.toFixed(2)} litmusLow=${LITMUS_PH_LOW}`,
  );
  // B5: luồng phun nước đầy đủ qua engine.
  let s = stateCooled();
  s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
  s = run(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
  check(
    'B5. Phun nước lần 1: 10 mL, pH ≈ 1,1, công bố liquidSubstance h3po4',
    s.dissolvedMl === 10 &&
      (s.solutionPh ?? 99) > 1.0 &&
      (s.solutionPh ?? 99) < 1.3,
    `ml=${s.dissolvedMl} ph=${s.solutionPh?.toFixed(2)}`,
  );
  const patch = pO2InstancePatchFromState(s);
  check(
    'B6. Patch instance công bố dung dịch H₃PO₄ để quỳ/giấy pH đo được',
    patch['liquidSubstance'] === 'h3po4' &&
      patch['liquidLevelMl'] === 10 &&
      (patch['vesselDissolvedMmol'] as Record<string, number>)?.['h3po4'] !== undefined,
  );
  const ph1 = s.solutionPh ?? 0;
  s = run(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
  check(
    'B7. Phun nước lần 2: 20 mL, pH tăng (pha loãng)',
    s.dissolvedMl === 20 && (s.solutionPh ?? 0) > ph1,
    `ml=${s.dissolvedMl} ph1=${ph1.toFixed(2)} ph2=${s.solutionPh?.toFixed(2)}`,
  );
}

function testMatrix(): void {
  console.log('C. Ma trận tự do N1–N16');
  // N1: P CHƯA đốt mà đưa vào bình O₂ → không phản ứng (vàng, chỉ cảnh báo).
  {
    let s = stateWithPowder();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    const r = runFull(s, { type: 'insert-spoon-o2', flaskOnBench: true });
    check(
      'N1. P chưa đốt đưa vào bình O₂ → không phản ứng, cảnh báo vàng powder-no-fire',
      r.state.burning === false &&
        r.state.spoonInFlask === true &&
        r.warning?.id === 'powder-no-fire',
      `burning=${r.state.burning} warning=${r.warning?.id}`,
    );
  }
  // N2: đốt P trên đèn cồn TRƯỚC khi mở bình O₂ → cháy vàng cam, không cảnh báo.
  {
    const s = stateIgnited();
    check(
      'N2. Đốt P trên đèn cồn trước khi mở bình → cháy vàng cam, không cảnh báo',
      s.spoonIgnited === true &&
        activeRedDanger(s) === null &&
        activeAmberWarning(s) === null,
    );
  }
  // N3: mở bình O₂ — không còn tủ hút, mở được luôn (không chặn).
  // Mở thành công mà khói còn (0,001 < smokeLevel ≤ ngưỡng chặn 0,15)
  // thì hiện cảnh báo khí 3 giây, không chặn thao tác.
  {
    let s = initialPO2State();
    const r = runFull(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    check(
      'N3. Mở bình O₂ (không còn tủ hút): mở được luôn, không chặn đỏ',
      r.state.flaskOpen === true && r.danger == null,
      `danger=${r.danger?.id}`,
    );
    // Khói còn ít trong bình → mở được + hiện cảnh báo khí 3 giây.
    let smoky = stateBurned();
    smoky = tick(smoky, 18); // khói tan còn ~0,1 (dưới ngưỡng chặn 0,15), bình đã nguội
    const r2 = runFull(smoky, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    check(
      'N3b. Mở bình khi khói còn ít: mở được + cảnh báo khí 3 giây hiện',
      r2.state.flaskOpen === true &&
        r2.danger == null &&
        (getGasWarningSnapshot().message ?? '').includes('P₂O₅'),
      `smoke=${smoky.smokeLevel.toFixed(3)} hotSec=${smoky.hotSec} msg=${getGasWarningSnapshot().message}`,
    );
  }
  // N4: khói độc (toxic-smoke) chỉ theo mức khói — không còn tủ hút.
  {
    let s = stateIgnited();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    s = run(s, { type: 'insert-spoon-o2', flaskOnBench: true });
    check('N4a. P đang cháy trong bình', s.burning === true);
    check(
      'N4b. Đang cháy, khói đầy bình → phản ứng chạy bình thường, bảng đỏ toxic-smoke',
      s.burning === true && activeRedDanger(s)?.id === 'toxic-smoke',
      `danger=${activeRedDanger(s)?.id}`,
    );
    s = tick(s, 30); // cháy xong + khói tan hết (~20 s, 1 hằng số duy nhất)
    check(
      'N4c. Khói tan hết → bảng đỏ khói độc tắt',
      s.smokeLevel <= P_SMOKE_OPEN_THRESHOLD && activeRedDanger(s) === null,
      `smoke=${s.smokeLevel.toFixed(3)} danger=${activeRedDanger(s)?.id}`,
    );
  }
  // N5: đưa muỗng đang cháy vào bình khi kính CHƯA BẬT → cảnh báo vàng ánh sáng chói.
  {
    let s = initialPO2State();
    s = run(s, { type: 'open-jar', jarOnBench: true });
    s = run(s, {
      type: 'scoop-phosphorus',
      amountG: 0.2,
      spoonReady: true,
      bottleOnBench: true,
    });
    s = run(s, { type: 'ignite-spoon', lampLit: true, spoonReady: true });
    check(
      'N5. P đang cháy mà kính chưa bật → cảnh báo vàng goggles-off, phản ứng vẫn chạy',
      s.spoonIgnited === true && activeAmberWarning(s)?.id === 'goggles-off',
      `warning=${activeAmberWarning(s)?.id}`,
    );
    s = run(s, { type: 'toggle-ppe', ppeOn: true });
    check('N5b. Bật kính rồi → cảnh báo vàng tắt', activeAmberWarning(s) === null);
  }
  // N6: chọn lượng P ≥ 0,5 g → KHÔNG cho chọn (đỏ, chặn).
  {
    let s = initialPO2State();
    const r = runFull(s, { type: 'set-amount', amountG: 0.5 });
    check(
      'N6. Chọn 0,5 g P → chặn đỏ amount-too-much, lượng cũ giữ nguyên 0,2 g',
      r.state.amountBlocked === true &&
        r.danger?.id === 'amount-too-much' &&
        r.state.amountG === 0.2,
      `blocked=${r.state.amountBlocked} amount=${r.state.amountG}`,
    );
    const r5 = runFull(s, { type: 'set-amount', amountG: 5 });
    check('N6b. Chọn 5 g P → cũng chặn đỏ', r5.danger?.id === 'amount-too-much');
    s = run(r.state, { type: 'set-amount', amountG: 0.25 });
    check(
      'N6c. Giảm xuống 0,25 g → chọn được, chặn đỏ tắt',
      s.amountG === 0.25 && s.amountBlocked === false && activeRedDanger(s) === null,
    );
  }
  // N7: đậy kín hoàn toàn bình khi đang cháy → KHÔNG cho đậy kín (đỏ, chặn).
  {
    let s = stateIgnited();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    s = run(s, { type: 'insert-spoon-o2', flaskOnBench: true });
    const r = runFull(s, { type: 'seal-flask', flaskOnBench: true });
    check(
      'N7. Đậy kín khi đang cháy → chặn đỏ seal-blocked, bình vẫn chỉ đậy khe thoát khói',
      r.danger?.id === 'seal-blocked' &&
        r.state.flaskSealed === false &&
        r.state.flaskVented === true,
      `danger=${r.danger?.id}`,
    );
  }
  // N8: lấy P bằng con trỏ trực tiếp (không dùng thìa inox) → chặn đỏ.
  {
    const r = runFull(initialPO2State(), { type: 'scoop-bare-hand' });
    check(
      'N8. Lấy P bằng tay trần → chặn đỏ bare-hand, không lấy được gì',
      r.danger?.id === 'bare-hand' &&
        r.state.bareHandUsed === true &&
        r.state.powderOnSpoonG === 0,
      `danger=${r.danger?.id}`,
    );
  }
  // N9: chạm bình/muỗng đang nóng khi chưa nguội → chặn đỏ.
  {
    const s = stateBurned();
    const r = runFull(s, { type: 'touch-hot', flaskOnBench: true });
    check(
      'N9. Chạm bình đang nóng → chặn đỏ touch-hot',
      r.danger?.id === 'touch-hot' && r.state.touchedHot === true,
      `danger=${r.danger?.id} hotSec=${s.hotSec.toFixed(1)}`,
    );
  }
  // N10: mở bình khi khói trắng chưa tan → chặn mở đến khi khói tan (đỏ).
  {
    const s = stateBurned();
    const r = runFull(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    check(
      'N10. Mở bình khi khói chưa tan → chặn đỏ smoke-remains',
      r.danger?.id === 'smoke-remains' && r.state.flaskOpen === false,
      `danger=${r.danger?.id} smoke=${s.smokeLevel.toFixed(2)}`,
    );
    const cooled = stateCooled();
    const r2 = runFull(cooled, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    check(
      'N10b. Khói tan + bình nguội → mở bình được',
      r2.state.flaskOpen === true,
      `smoke=${cooled.smokeLevel.toFixed(2)} hot=${cooled.hotSec.toFixed(1)}`,
    );
  }
  // N11: phun nước vào bình khi bình còn nóng → chưa phun được (vàng).
  {
    const s = stateBurned();
    const r = runFull(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
    check(
      'N11. Phun nước khi bình còn nóng → cảnh báo vàng spray-hot, chưa phun được',
      r.warning?.id === 'spray-hot' && r.state.dissolvedMl === 0,
      `warning=${r.warning?.id}`,
    );
  }
  // N12: đặt muỗng đang cháy gần vật dễ cháy/dung môi → chặn đỏ.
  {
    const r = runFull(stateIgnited(), { type: 'flammables-near' });
    check(
      'N12. Muỗng đang cháy gần vật dễ cháy → chặn đỏ flammables-near',
      r.danger?.id === 'flammables-near' && r.state.flammablesNear === true,
      `danger=${r.danger?.id}`,
    );
  }
  // N13: lọ P đỏ để mở nắp lâu → cảnh báo vàng; để ẩm lâu thì vón cục, cháy yếu hơn.
  {
    let s = initialPO2State();
    s = run(s, { type: 'open-jar', jarOnBench: true });
    s = tick(s, 35);
    check(
      'N13a. Lọ mở nắp 35 s → cảnh báo vàng jar-open-long',
      activeAmberWarning(s)?.id === 'jar-open-long',
      `warning=${activeAmberWarning(s)?.id} sec=${s.jarOpenSec.toFixed(0)}`,
    );
    s = tick(s, 100);
    check(
      'N13b. Lọ mở nắp 135 s → P vón cục (dampPowder), hiệu ứng cháy × 0,6',
      s.dampPowder === true && approx(pO2EffectScale(0.2, true), 0.6),
    );
    s = run(s, { type: 'close-jar', jarOnBench: true });
    check('N13c. Đậy kín lọ → cảnh báo vàng tắt', activeAmberWarning(s) === null);
  }
  // N14: lấy P khi lọ đã hết/muỗng đang trống → no-op + gợi ý (không cảnh báo).
  {
    const emptyJar: PO2State = { ...initialPO2State(), jarRemainingG: 0 };
    let s = run(emptyJar, { type: 'open-jar', jarOnBench: true });
    const r = runFull(s, {
      type: 'scoop-phosphorus',
      amountG: 0.2,
      spoonReady: true,
      bottleOnBench: true,
    });
    check(
      'N14a. Lọ đã hết → thìa không lấy được gì, gợi ý mở lọ mới (không cảnh báo)',
      r.state.powderOnSpoonG === 0 && r.danger === undefined && r.warning === undefined,
    );
    const r2 = runFull(initialPO2State(), {
      type: 'ignite-spoon',
      lampLit: true,
      spoonReady: true,
    });
    check(
      'N14b. Muỗng đang trống mà đốt → no-op + gợi ý lấy P trước',
      r2.state.spoonIgnited === false && r2.notify !== undefined,
    );
  }
  // N15: đốt P trong không khí rồi KHÔNG đưa vào bình O₂ → cháy vàng cam yếu hơn, hết P thì tắt.
  {
    let s = stateIgnited();
    s = tick(s, 5); // 0,2 g cháy ~4 s trong không khí
    check(
      'N15. P cháy hết trong không khí mà chưa đưa vào bình → tắt, gợi ý đưa vào bình O₂',
      s.spoonIgnited === false &&
        s.airBurnDone === true &&
        s.powderOnSpoonG === 0 &&
        activeRedDanger(s) === null,
      `airBurnDone=${s.airBurnDone}`,
    );
  }
  // N16: dọn dẹp/cất bình khi bình còn nóng → như N9 (đỏ, chặn đến khi nguội).
  {
    const s = stateBurned();
    const r = runFull(s, { type: 'cleanup', flaskOnBench: true });
    check(
      'N16. Dọn dẹp khi bình còn nóng → chặn đỏ touch-hot',
      r.danger?.id === 'touch-hot' && r.state.finished === true,
      `danger=${r.danger?.id}`,
    );
    const cooled = stateCooled();
    const r2 = runFull(cooled, { type: 'cleanup', flaskOnBench: true });
    check(
      'N16b. Bình nguội rồi → dọn dẹp được (trạng thái đặt lại)',
      r2.state.finished === false && r2.state.p2o5MassG === 0,
    );
  }
}

function testDangers(): void {
  console.log('D. Hệ cảnh báo 2 mức');
  // D1: mức đỏ ưu tiên hơn vàng.
  {
    let s = stateBurned();
    s = run(s, { type: 'scoop-bare-hand' });
    check(
      'D1. Khói độc (đỏ) ưu tiên hơn tay trần (đỏ khác) — danger là smoke-remains/toxic-smoke',
      activeRedDanger(s)?.id === 'smoke-remains' || activeRedDanger(s)?.id === 'toxic-smoke',
      `danger=${activeRedDanger(s)?.id}`,
    );
  }
  // D2: acknowledge-fix tắt các cờ dính.
  {
    let s = initialPO2State();
    s = run(s, { type: 'scoop-bare-hand' });
    s = run(s, { type: 'flammables-near' });
    s = run(s, { type: 'acknowledge-fix' });
    check(
      'D2. Đã sửa lại đúng → các cờ dính tắt, banner đỏ tắt',
      s.bareHandUsed === false &&
        s.flammablesNear === false &&
        activeRedDanger(s) === null,
    );
  }
  // D3: danger store subscribe/set/clear.
  clearPO2Alerts();
  check(
    'D3a Danger store ban đầu trống',
    getPO2DangerSnapshot().danger === null && getPO2DangerSnapshot().warning === null,
  );
  setPO2Alerts(P_O2_DANGERS['amount-too-much'], P_O2_DANGERS['goggles-off']);
  const snap = getPO2DangerSnapshot();
  check(
    'D3b Danger store set đỏ + vàng',
    snap.danger?.id === 'amount-too-much' && snap.warning?.id === 'goggles-off',
  );
  clearPO2Alerts();
  check(
    'D3c Danger store clear',
    getPO2DangerSnapshot().danger === null && getPO2DangerSnapshot().warning === null,
  );
  // D4: ma trận N1–N16 khóa đủ 16 dòng.
  const keys = Object.keys(PO2_MATRIX_DANGER);
  check('D4. Ma trận N1–N16 có đủ 16 dòng', keys.length === 16, `got ${keys.length}`);
}

function testAmount(): void {
  console.log('E. Ô nhập lượng tự do + chặn đỏ ≥ 0,5 g');
  check(
    'E1. Mặc định 0,2 g; nút chọn nhanh 0,1 / 0,25 g',
    P_DEFAULT_AMOUNT_G === 0.2 &&
      P_QUICK_AMOUNTS_G.length === 2 &&
      P_QUICK_AMOUNTS_G[0] === 0.1 &&
      P_QUICK_AMOUNTS_G[1] === 0.25,
  );
  let s = run(initialPO2State(), { type: 'set-amount', amountG: 0.1 });
  check('E2. Nhập 0,1 g → chọn được', s.amountG === 0.1);
  s = run(s, { type: 'set-amount', amountG: 0.25 });
  check('E3. Nhập 0,25 g (điểm vừa đủ) → chọn được', s.amountG === 0.25);
  const r = runFull(s, { type: 'set-amount', amountG: 0.49 });
  check('E4. Nhập 0,49 g → chọn được (dưới ngưỡng chặn)', r.state.amountG === 0.49);
  const r2 = runFull(s, { type: 'set-amount', amountG: 0.5 });
  check('E5. Nhập đúng 0,5 g → chặn đỏ (ngưỡng ≥ 0,5 g)', r2.danger?.id === 'amount-too-much');
  check('E6. Ngưỡng chặn đỏ P_MAX_AMOUNT_G = 0,5 g', P_MAX_AMOUNT_G === 0.5);
}

function testFlask(): void {
  console.log('F. Bình O₂ + kẹp Keck + nạp lại khí + phun nước');
  // F1: mở nút khi kẹp Keck còn kẹp → bị chặn (phải tháo kẹp trước).
  {
    const r = runFull(initialPO2State(), {
      type: 'open-o2-flask',
      flaskOnBench: true,
      keckClampOn: true,
    });
    check(
      'F1. Mở nút khi kẹp Keck còn kẹp → không mở được',
      r.state.flaskOpen === false,
    );
  }
  // F2: nạp lại khí O₂ sau khi cháy.
  {
    let s = stateBurned();
    check('F2a. Sau khi cháy 0,2 g P, O₂ còn 50 mL', approx(s.o2RemainingMl, 50, 1));
    s = run(s, { type: 'refill-o2', flaskOnBench: true });
    check('F2b. Nạp lại → O₂ đầy 250 mL', s.o2RemainingMl === 250);
  }
  // F3: đậy nút có khe thoát khói + đậy kín hoàn toàn sau khi nguội.
  {
    let s = stateCooled();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    s = run(s, { type: 'close-o2-flask', flaskOnBench: true, keckClampOn: false });
    check(
      'F3a. Đậy nút → đậy có khe thoát khói (vented), không đậy kín hoàn toàn',
      s.flaskOpen === false && s.flaskVented === true && s.flaskSealed === false,
    );
    s = run(s, { type: 'seal-flask', flaskOnBench: true });
    check(
      'F3b. Đã nguội → đậy kín hoàn toàn được',
      s.flaskSealed === true && s.flaskVented === false,
    );
  }
  // F4: phun nước khi bình chưa mở nút → phải mở nút trước.
  {
    let s = stateCooled();
    const r = runFull(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
    check(
      'F4. Phun nước khi bình chưa mở nút → chưa phun được, gợi ý mở nút trước',
      r.state.dissolvedMl === 0,
    );
  }
  // F5: phun nước khi chưa có P₂O₅ → không có gì để hòa tan.
  {
    let s = initialPO2State();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    const r = runFull(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
    check('F5. Phun nước khi chưa có P₂O₅ → không hòa tan gì', r.state.dissolvedMl === 0);
  }
  // F6: reset đặt lại toàn bộ.
  {
    let s = stateBurned();
    s = run(s, { type: 'reset' });
    check(
      'F6. Reset → trạng thái ban đầu (P₂O₅ = 0, O₂ đầy 250 mL)',
      s.p2o5MassG === 0 && s.o2RemainingMl === 250,
    );
  }
}

function testRoundTrip(): void {
  console.log('G. Mapping instanceState ↔ PO2State round-trip');
  const full = stateBurned();
  const patch = pO2InstancePatchFromState(full);
  const back = pO2StateFromInstance(patch);
  check(
    'G1. Round-trip: cháy xong + khói giữ nguyên',
    back.finished === full.finished &&
      approx(back.smokeLevel, full.smokeLevel) &&
      approx(back.p2o5MassG, full.p2o5MassG),
  );
  check(
    'G2. Round-trip: lượng P + tiến độ + O₂ còn lại giữ nguyên',
    approx(back.powderOnSpoonG, full.powderOnSpoonG) &&
      approx(back.o2RemainingMl, full.o2RemainingMl) &&
      approx(back.burnProgress, full.burnProgress),
  );
  check('G3. Thời gian nguội bình = 4 s', P_COOL_DOWN_SEC === 4);
  check('G4. Lọ mở nắp > 30 s thì báo vàng', P_JAR_OPEN_WARN_SEC === 30);
}

function testIntegration(): void {
  console.log('H. Tích hợp: catalog + model 3D + mạng nơ-ron');
  // H1: catalog 119 mục.
  check(
    'H1a Catalog có 97 mục (84 thiết bị + 13 mẫu vật)',
    MOCK_EQUIPMENT_ASSETS.length === 97 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84,
    `got ${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  const byId = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
  const pItem = byId.get('OL3D-EQP-PRP-0001');
  check(
    'H1b Catalog có OL3D-EQP-PRP-0001 (red-phosphorus-bottle)',
    pItem?.geometry.proceduralArchetype === 'red-phosphorus-bottle',
  );
  // H2: buildProceduralEquipmentGroup chạy được cho lọ P đỏ.
  try {
    const group = buildProceduralEquipmentGroup(pItem!, false);
    check('H2a buildProceduralEquipmentGroup(red-phosphorus-bottle) không lỗi', group instanceof THREE.Group);
    check(
      'H2b Lọ P đỏ có nắp đỏ + bề mặt bột + nhãn',
      group.getObjectByName('p_cap') !== undefined &&
        group.getObjectByName('p_powder_surface') !== undefined &&
        group.getObjectByName('p_label') !== undefined,
    );
  } catch (e) {
    check('H2a buildProceduralEquipmentGroup(red-phosphorus-bottle) không lỗi', false, String(e));
  }
  // H3: bình O₂ có node chớp sáng / bột P₂O₅ / dung dịch.
  const flask = buildO2FlaskModel();
  check(
    'H3a Bình O₂ có node flask_flash + flask_p2o5 + flask_solution',
    flask.getObjectByName('flask_flash') !== undefined &&
      flask.getObjectByName('flask_p2o5') !== undefined &&
      flask.getObjectByName('flask_solution') !== undefined,
  );
  // H4: muỗng đốt có node bột P.
  const spoon = buildCombustionSpoonModel();
  check(
    'H4a Muỗng đốt có node spoon_phosphorus',
    spoon.getObjectByName('spoon_phosphorus') !== undefined,
  );
  // H5: visual lọ P đỏ theo trạng thái nắp.
  const bottle = buildRedPhosphorusBottleModel();
  updatePO2BottleVisuals(bottle, true);
  check(
    'H5a Mở nắp lọ P → thấy bề mặt bột đỏ',
    (bottle.getObjectByName('p_powder_surface')?.visible ?? false) === true,
  );
  updatePO2BottleVisuals(bottle, false);
  check(
    'H5b Đậy nắp lọ P → không thấy bề mặt bột',
    (bottle.getObjectByName('p_powder_surface')?.visible ?? true) === false,
  );
  // H6: visual bình O₂ theo trạng thái P.
  const pBurning = stateIgnited();
  const pBurning2 = run(
    run(pBurning, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false }),
    { type: 'insert-spoon-o2', flaskOnBench: true },
  );
  updatePO2FlaskVisuals(flask, pBurning2, null, false);
  check(
    'H6a P đang cháy trong bình → chớp sáng trắng-vàng hiện',
    (flask.getObjectByName('flask_flash')?.visible ?? false) === true,
  );
  const burned = stateBurned();
  updatePO2FlaskVisuals(flask, burned, null, false);
  check(
    'H6b Cháy xong → chớp sáng tắt, bột trắng P₂O₅ hiện ở đáy bình',
    (flask.getObjectByName('flask_flash')?.visible ?? true) === false &&
      (flask.getObjectByName('flask_p2o5')?.visible ?? false) === true,
  );
  const dissolved = (() => {
    let s = stateCooled();
    s = run(s, { type: 'open-o2-flask', flaskOnBench: true, keckClampOn: false });
    s = run(s, { type: 'spray-water', washBottleReady: true, flaskOnBench: true });
    return s;
  })();
  updatePO2FlaskVisuals(flask, dissolved, null, false);
  check(
    'H6c Phun nước → dung dịch H₃PO₄ hiện ở đáy bình',
    (flask.getObjectByName('flask_solution')?.visible ?? false) === true,
  );
  // H7: visual muỗng đốt theo trạng thái P.
  updateSpoonPhosphorusVisuals(spoon, stateWithPowder(), 0);
  check(
    'H7a Muỗng có P → bột đỏ nâu hiện trên muỗng',
    (spoon.getObjectByName('spoon_phosphorus')?.visible ?? false) === true,
  );
  updateSpoonPhosphorusVisuals(spoon, initialPO2State(), 0);
  check(
    'H7b Muỗng trống → không có bột P trên muỗng',
    (spoon.getObjectByName('spoon_phosphorus')?.visible ?? true) === false,
  );
  // H8: mạng nơ-ron — node lọ P đỏ + cụm EXP-P-O2, mọi node có ≥ 1 cạnh.
  const nodeIds = new Set(NEURAL_DEVICE_NODES.map((n) => n.id));
  check('H8a Mạng nơ-ron có node red-phosphorus-bottle', nodeIds.has('red-phosphorus-bottle'));
  check('H8b Mạng nơ-ron có 97 node (bình O₂ & bình tia đã gỡ)', NEURAL_DEVICE_NODES.length === 97 && !nodeIds.has('o2-flask') && !nodeIds.has('wash-bottle'), `got ${NEURAL_DEVICE_NODES.length}`);
  const cluster = EXPERIMENT_MACRO_CLUSTERS.find((c) => c.id === 'EXP-P-O2');
  check(
    'H8c Mạng nơ-ron có cụm EXP-P-O2 (Bài 21 — KHTN 9)',
    cluster?.title === 'Đốt phosphor đỏ trong khí oxi — Bài 21 (KHTN 9)',
    `got: ${cluster?.title}`,
  );
  check(
    'H8d Cụm EXP-P-O2 có 4 gợi ý còn lại + 4 món còn lại (lọ P, muỗng, đèn cồn, quỳ xanh)',
    cluster?.steps.length === 4 &&
      ['red-phosphorus-bottle', 'combustion-spoon', 'alcohol-lamp', 'litmus-paper-booklet-blue'].every((d) => cluster?.deviceIds.includes(d)),
    `steps=${cluster?.steps.length}`,
  );
  const NEW_EDGE_IDS = [
    'SYN-PRP-SPN',
  ];
  const newEdges = NEURAL_SYNAPSE_EDGES.filter((e) => NEW_EDGE_IDS.includes(e.id));
  check('H8e Có 1 cạnh còn lại cho bài P+O₂', newEdges.length === 1, `got ${newEdges.length}`);
  check('H8f Tổng số cạnh = 122', NEURAL_SYNAPSE_EDGES.length === 122, `got ${NEURAL_SYNAPSE_EDGES.length}`);
  check('H8g Tổng số cụm = 10', EXPERIMENT_MACRO_CLUSTERS.length === 10, `got ${EXPERIMENT_MACRO_CLUSTERS.length}`);
  const edgeTargets = new Set<string>();
  for (const e of NEURAL_SYNAPSE_EDGES) {
    edgeTargets.add(e.source);
    edgeTargets.add(e.target);
  }
  let orphanCount = 0;
  for (const n of NEURAL_DEVICE_NODES) {
    if (!edgeTargets.has(n.id) && n.id !== 'bohr-atomic-model') orphanCount += 1;
  }
  check(
    'H8h Mọi node (trừ bohr-atomic-model theo quyết của Tran) có ≥ 1 cạnh',
    orphanCount === 0,
    `orphan: ${orphanCount}`,
  );
}

testStoichiometry();
testDissolve();
testMatrix();
testDangers();
testAmount();
testFlask();
testRoundTrip();
testIntegration();

console.log(`\nP+O₂: ${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
