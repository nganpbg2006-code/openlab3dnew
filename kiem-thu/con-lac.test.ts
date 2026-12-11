/**
 * Test quả lắc con lắc đơn (đo chu kỳ bằng cổng quang điện).
 * Chạy bằng: npx tsx kiem-thu/con-lac.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 3 tầng:
 *  A. Test thuần pendulumEngine.ts: chu kỳ T = 2π√(L/g) theo L, kẹp
 *     chiều dài, góc đu tắt dần, vị trí quả cầu, vận tốc lớn nhất ở đáy.
 *  B. Test tích hợp qua model thật: dựng quả lắc + cổng quang + đồng hồ
 *     đúng mét (quả cầu lúc đứng yên nằm đúng tâm tia, quả lắc xoay 90°
 *     so với cổng để đu vuông góc với tia) → chạy stepPendulumWorld +
 *     stepPhotogateWorld với dt = 1/240 s → kiểm tra chu kỳ đo được
 *     (chế độ T) khớp lý thuyết, thời gian chắn tia + vận tốc (chế độ
 *     A), đổi L thì chu kỳ đổi theo, dừng quả lắc thì hết dao động.
 *  C. Catalog: mục OL3D-EQP-PEN-0001 có trong catalog, build đúng model.
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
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

import { BENCH_SURFACE_Y } from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  buildDigitalTimerMc964Model,
  getDigitalTimerRuntime,
  syncDigitalTimerFromInstanceState,
  type DigitalTimerWorldEntry,
} from '../src/phong-lab-3d/dong-ho-bam-gio-so-3d';
import {
  buildPhotogateModel,
  getPhotogateTelemetry,
  releasePhotogateJack,
  resetPhotogateSessionsForTimer,
  stepPhotogateWorld,
  type PhotogateBlockerEntry,
  type PhotogateTimerPatch,
  type PhotogateWorldEntry,
} from '../src/phong-lab-3d/cong-quang-3d';
import { blockerWidthForArchetype } from '../src/phong-lab-3d/cong-quang/dong-co';
import {
  buildPendulumModel,
  getPendulumBobSphere,
  getPendulumRuntime,
  getPendulumTelemetry,
  releasePendulum,
  setPendulumLength,
  stepPendulumWorld,
  stopPendulum,
  type PendulumWorldEntry,
} from '../src/phong-lab-3d/con-lac-3d';
import {
  PENDULUM_BEAM_HEIGHT_M,
  PENDULUM_BOB_DIAMETER_M,
  PENDULUM_DAMPING_PER_SEC,
  PENDULUM_DEFAULT_AMPLITUDE_RAD,
  clampPendulumLength,
  createPendulumSwingState,
  pendulumAngleAt,
  pendulumBlockedDurationEstimateSec,
  pendulumBobOffset,
  pendulumDampedAngularFreq,
  pendulumMaxSpeedMps,
  pendulumPeriodSec,
} from '../src/phong-lab-3d/con-lac/dong-co';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

function fakeInstance(id: string): SceneInstance {
  return { instanceId: id } as SceneInstance;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// A. Engine thuần
// ---------------------------------------------------------------------------
function testEngine(): void {
  console.log('== A. pendulumEngine: chu kỳ + góc đu + tắt dần ==');

  // A1. Chu kỳ T = 2π√(L/g) theo từng độ dài.
  const expected: Array<[number, number]> = [
    [0.2, 0.897],
    [0.3, 1.099],
    [0.4, 1.269],
    [0.5, 1.419],
    [0.6, 1.554],
  ];
  for (const [L, T] of expected) {
    check(
      `A1. L = ${L.toFixed(1)} m → T = 2π√(L/g) ≈ ${T.toFixed(3)} s`,
      approx(pendulumPeriodSec(L), T, 0.002),
      `got ${pendulumPeriodSec(L).toFixed(4)}`,
    );
  }

  // A2. Kẹp chiều dài vào [0,20 – 0,60] m, làm tròn 0,01 m.
  check(
    'A2a. L = 0,10 m → kẹp lên 0,20 m',
    clampPendulumLength(0.1) === 0.2,
  );
  check(
    'A2b. L = 0,80 m → kẹp xuống 0,60 m',
    clampPendulumLength(0.8) === 0.6,
  );
  check(
    'A2c. L = 0,456 m → làm tròn 0,46 m',
    clampPendulumLength(0.456) === 0.46,
  );
  check(
    'A2d. L không phải số → về mặc định 0,50 m',
    clampPendulumLength(Number.NaN) === 0.5,
  );

  // A3. Góc đu: t = 0 ở biên độ, t = T/4 qua vị trí cân bằng, tắt dần.
  {
    const state = createPendulumSwingState(0.5);
    check(
      'A3a. t = 0: θ = θ₀ = 6°',
      approx(
        pendulumAngleAt(state, 0),
        PENDULUM_DEFAULT_AMPLITUDE_RAD,
        1e-9,
      ),
    );
    const quarter = pendulumPeriodSec(0.5) / 4;
    check(
      'A3b. t = T/4: θ ≈ 0 (qua vị trí cân bằng)',
      Math.abs(pendulumAngleAt(state, quarter)) < 0.001,
      `θ=${pendulumAngleAt(state, quarter).toFixed(4)}`,
    );
    const half = pendulumPeriodSec(0.5) / 2;
    check(
      'A3c. t = T/2: θ ≈ −θ₀ (sang biên độ bên kia)',
      approx(
        pendulumAngleAt(state, half),
        -PENDULUM_DEFAULT_AMPLITUDE_RAD * Math.exp(-PENDULUM_DAMPING_PER_SEC * half),
        0.001,
      ),
      `θ=${pendulumAngleAt(state, half).toFixed(4)}`,
    );
    // Tắt dần: sau 60 s biên độ còn e^(−0,6) ≈ 55% — nhẹ như thật.
    const envelope60 =
      PENDULUM_DEFAULT_AMPLITUDE_RAD *
      Math.exp(-PENDULUM_DAMPING_PER_SEC * 60);
    check(
      'A3d. Tắt dần nhẹ: sau 60 s biên độ còn ≈ 55% (không tắt hẳn)',
      envelope60 > 0.05 && envelope60 < 0.06,
      `envelope=${envelope60.toFixed(4)}`,
    );
    // Tần số tắt dần ≈ tần số không tắt (sai khác < 0,001%).
    const wd = pendulumDampedAngularFreq(0.5);
    const w0 = Math.sqrt(9.81 / 0.5);
    check(
      'A3e. ω_d ≈ ω₀ (tắt dần không làm lệch chu kỳ đáng kể)',
      Math.abs(wd - w0) / w0 < 0.00001,
      `wd=${wd.toFixed(6)} w0=${w0.toFixed(6)}`,
    );
  }

  // A4. Đứng yên thì θ = 0.
  {
    const state = createPendulumSwingState(0.5);
    state.running = false;
    check(
      'A4. Dừng quả lắc → θ = 0 mọi thời điểm',
      pendulumAngleAt(state, 5) === 0,
    );
  }

  // A5. Vị trí quả cầu: θ = 0 → (0, −L); θ = 6° → lệch x = L·sinθ.
  {
    const off0 = pendulumBobOffset(0.5, 0);
    check(
      'A5a. θ = 0: quả cầu ở (0, −L)',
      approx(off0.x, 0) && approx(off0.y, -0.5),
    );
    const off6 = pendulumBobOffset(0.5, PENDULUM_DEFAULT_AMPLITUDE_RAD);
    check(
      'A5b. θ = 6°: x = L·sinθ ≈ 0,052 m, y ≈ −L',
      approx(off6.x, 0.0523, 0.001) && off6.y < -0.49 && off6.y > -0.5,
      `x=${off6.x.toFixed(4)} y=${off6.y.toFixed(4)}`,
    );
  }

  // A6. Vận tốc lớn nhất ở đáy + thời gian chắn tia ước tính.
  {
    const v = pendulumMaxSpeedMps(0.5, PENDULUM_DEFAULT_AMPLITUDE_RAD);
    check(
      'A6a. L = 0,5 m: v_max ở đáy ≈ 0,23 m/s',
      approx(v, 0.232, 0.01),
      `v=${v.toFixed(3)}`,
    );
    const tBlock = pendulumBlockedDurationEstimateSec(
      0.5,
      PENDULUM_DEFAULT_AMPLITUDE_RAD,
    );
    check(
      'A6b. Thời gian chắn tia ước tính ≈ 0,13 s (Ø 30 mm / v_max)',
      approx(tBlock, 0.129, 0.01),
      `t=${tBlock.toFixed(3)}`,
    );
  }

  // A7. Bề rộng chắn tia của quả lắc = đường kính quả cầu 30 mm.
  check(
    'A7. blockerWidthForArchetype("pendulum") = 0,03 m',
    blockerWidthForArchetype('pendulum') === PENDULUM_BOB_DIAMETER_M,
  );

  // A8. Quả cầu lúc đứng yên treo ngang đúng tầm tia (10 cm).
  check(
    'A8. PENDULUM_BEAM_HEIGHT_M = 0,10 m (khớp tia cổng quang)',
    PENDULUM_BEAM_HEIGHT_M === 0.1,
  );
}

// ---------------------------------------------------------------------------
// B. Tích hợp: model thật + cổng quang + đồng hồ
// ---------------------------------------------------------------------------
interface PendulumBench {
  scene: THREE.Scene;
  gate: THREE.Group;
  timer: THREE.Group;
  pendulum: THREE.Group;
  gateEntries: PhotogateWorldEntry[];
  timerEntries: DigitalTimerWorldEntry[];
  pendulumEntries: PendulumWorldEntry[];
  commands: Array<{ timerId: string; patch: PhotogateTimerPatch; atSec: number }>;
}

function buildPendulumBench(timerMode: 'A' | 'T'): PendulumBench {
  const scene = new THREE.Scene();
  const gate = buildPhotogateModel(false);
  gate.position.set(0, BENCH_SURFACE_Y, 0);
  const timer = buildDigitalTimerMc964Model(false);
  timer.position.set(0.25, BENCH_SURFACE_Y, 0);
  // Quả lắc xoay 90° so với cổng (đu vuông góc với tia), đặt sao cho
  // quả cầu lúc đứng yên nằm đúng tâm tia: điểm treo lệch +Z cục bộ
  // 0,07 m → gốc quả lắc đặt tại x = −0,07 m.
  const pendulum = buildPendulumModel(false);
  pendulum.position.set(-0.07, BENCH_SURFACE_Y, 0);
  pendulum.rotation.y = Math.PI / 2;
  scene.add(gate);
  scene.add(timer);
  scene.add(pendulum);
  scene.updateMatrixWorld(true);

  syncDigitalTimerFromInstanceState(timer, {
    timerAcPlugged: true,
    timerPowerOn: true,
    timerMode,
    timerRange: '9.999',
    timerElapsedSec: 0,
    timerRunning: false,
  } as SceneInstance['instanceState']);
  const dtRt = getDigitalTimerRuntime(timer);
  if (dtRt) dtRt.outletPowerOn = true;

  const gateEntries: PhotogateWorldEntry[] = [
    { instanceId: 'gate-1', group: gate, instance: fakeInstance('gate-1') },
  ];
  const timerEntries: DigitalTimerWorldEntry[] = [
    { instanceId: 'timer-1', group: timer, instance: fakeInstance('timer-1') },
  ];
  const pendulumEntries: PendulumWorldEntry[] = [
    {
      instanceId: 'pen-1',
      group: pendulum,
      instance: fakeInstance('pen-1'),
    },
  ];
  const commands: PendulumBench['commands'] = [];
  // Xóa phiên đo chung cũ của đồng hồ (map module-level, còn sót từ
  // test photogate chạy trước trong cùng tiến trình).
  resetPhotogateSessionsForTimer(gateEntries, 'timer-1');
  return { scene, gate, timer, pendulum, gateEntries, timerEntries, pendulumEntries, commands };
}

function plugBenchGate(bench: PendulumBench): boolean {
  const dtRt = getDigitalTimerRuntime(bench.timer);
  if (!dtRt) return false;
  const sockPos = new THREE.Vector3();
  dtRt.timer.socketAnchors.A.getWorldPosition(sockPos);
  const res = releasePhotogateJack(
    bench.gate,
    sockPos,
    bench.timerEntries,
    new Map(),
    'gate-1',
  );
  return res.plugged && res.channel === 'A';
}

/** Một khung hình mô phỏng: đu quả lắc → chắn tia bằng hình cầu quả cầu. */
function stepPendulumFrame(bench: PendulumBench, dt: number, t: number): void {
  stepPendulumWorld(bench.pendulumEntries, dt, t);
  const sphere = getPendulumBobSphere(bench.pendulum);
  const blockers: PhotogateBlockerEntry[] = [];
  if (sphere) {
    const r = sphere.radius;
    blockers.push({
      instanceId: 'pen-1',
      min: V(
        sphere.center.x - r,
        sphere.center.y - r,
        sphere.center.z - r,
      ),
      max: V(
        sphere.center.x + r,
        sphere.center.y + r,
        sphere.center.z + r,
      ),
      widthM: PENDULUM_BOB_DIAMETER_M,
      sphereCenter: sphere.center,
      sphereRadius: r,
    });
  }
  stepPhotogateWorld(
    bench.gateEntries,
    bench.timerEntries,
    blockers,
    dt,
    t,
    (timerId, patch) => {
      bench.commands.push({ timerId, patch, atSec: t });
      const dtRt = getDigitalTimerRuntime(bench.timer);
      if (dtRt && timerId === 'timer-1') {
        dtRt.timerRunning = patch.timerRunning;
        if (patch.timerElapsedSec !== undefined) {
          dtRt.elapsedTime = patch.timerElapsedSec;
        }
      }
    },
  );
}

/** Chạy mô phỏng liên tục từ t = 0 tới t = endSec với bước dt. */
function runPendulumSim(bench: PendulumBench, dt: number, endSec: number): void {
  for (let t = 0; t <= endSec + 1e-9; t += dt) {
    stepPendulumFrame(bench, dt, t);
  }
}

function testIntegration(): void {
  console.log('== B. Tích hợp: quả lắc thật + cổng quang + đồng hồ ==');
  const dt = 1 / 240;

  // B1. Vị trí quả cầu lúc đứng yên: đúng tâm tia (y = mặt bàn + 0,10 m).
  // (Tại t = 0 quả lắc vừa buông từ biên độ 6° nên quả cầu lệch cực
  // đại; kiểm tra ở t = T/4 — lần đầu quả cầu qua vị trí cân bằng.)
  {
    const bench = buildPendulumBench('T');
    const quarter = pendulumPeriodSec(0.5) / 4;
    stepPendulumWorld(bench.pendulumEntries, dt, quarter);
    const tel = getPendulumTelemetry('pen-1');
    const c = tel?.bobWorldCenter;
    check(
      'B1a. Quả cầu qua vị trí cân bằng treo ngang đúng tầm tia (y = mặt bàn + 0,10 m, đúng tâm tia)',
      c !== undefined &&
        approx(c.y, BENCH_SURFACE_Y + 0.1, 0.002) &&
        approx(c.x, 0, 0.002) &&
        approx(c.z, 0, 0.002),
      c ? `(${c.x.toFixed(3)}, ${c.y.toFixed(3)}, ${c.z.toFixed(3)})` : 'no telemetry',
    );
    const rt = getPendulumRuntime(bench.pendulum);
    check(
      'B1b. Runtime ghi L = 0,50 m, điểm treo cao 0,60 m (0,10 + L)',
      rt !== null &&
        approx(rt.lengthM, 0.5) &&
        approx(rt.pivotHeightM, 0.6, 0.001),
      rt ? `L=${rt.lengthM} pivot=${rt.pivotHeightM}` : 'no runtime',
    );
    check(
      'B1c. Cổng quang ghim được vào ổ A của đồng hồ',
      plugBenchGate(bench),
    );
  }

  // B2. Chế độ T: chu kỳ đo được khớp lý thuyết T = 2π√(L/g).
  {
    const bench = buildPendulumBench('T');
    plugBenchGate(bench);
    runPendulumSim(bench, dt, 6);
    const tel = getPhotogateTelemetry('gate-1');
    const theory = pendulumPeriodSec(0.5);
    check(
      'B2a. Chế độ T: quả lắc chắn tia 2 lần/chu kỳ → T đo được ≈ 1,42 s',
      tel !== undefined &&
        tel.pendulumPeriodSec !== null &&
        approx(tel.pendulumPeriodSec, theory, 0.03),
      tel !== undefined
        ? `T đo=${tel.pendulumPeriodSec} lý thuyết=${theory.toFixed(3)}`
        : 'telemetry=undefined',
    );
    check(
      'B2b. Khoảng giữa hai lần chắn = T/2 ≈ 0,71 s',
      tel !== undefined &&
        tel.lastMeasurementSec !== null &&
        approx(tel.lastMeasurementSec, theory / 2, 0.02),
      tel !== undefined ? `t=${tel.lastMeasurementSec}` : 'telemetry=undefined',
    );
  }

  // B3. Chế độ A: thời gian chắn tia + vận tốc quả cầu ở đáy.
  {
    const bench = buildPendulumBench('A');
    plugBenchGate(bench);
    runPendulumSim(bench, dt, 3);
    const tel = getPhotogateTelemetry('gate-1');
    const tEst = pendulumBlockedDurationEstimateSec(
      0.5,
      PENDULUM_DEFAULT_AMPLITUDE_RAD,
    );
    check(
      'B3a. Chế độ A: thời gian chắn tia ≈ 0,13 s (quả cầu Ø 30 mm đu qua tia)',
      tel !== undefined &&
        tel.lastMeasurementSec !== null &&
        approx(tel.lastMeasurementSec, tEst, 0.02),
      tel !== undefined
        ? `t=${tel.lastMeasurementSec} ước tính=${tEst.toFixed(3)}`
        : 'telemetry=undefined',
    );
    check(
      'B3b. Vận tốc quả cầu ở đáy v = d/t ≈ 0,23 m/s',
      tel !== undefined &&
        tel.lastSpeedMps !== null &&
        approx(tel.lastSpeedMps, 0.232, 0.03),
      tel !== undefined ? `v=${tel.lastSpeedMps}` : 'telemetry=undefined',
    );
  }

  // B4. Đổi L = 0,30 m → chu kỳ đổi theo, cột tự cao lên giữ quả cầu ngang tia.
  {
    const bench = buildPendulumBench('T');
    plugBenchGate(bench);
    const rt = getPendulumRuntime(bench.pendulum);
    if (rt) setPendulumLength(rt, 0.3, 0);
    runPendulumSim(bench, dt, 6);
    const tel = getPhotogateTelemetry('gate-1');
    const theory = pendulumPeriodSec(0.3);
    check(
      'B4a. Đổi L = 0,30 m → T đo được ≈ 1,10 s (theo 2π√(L/g))',
      tel !== undefined &&
        tel.pendulumPeriodSec !== null &&
        approx(tel.pendulumPeriodSec, theory, 0.03),
      tel !== undefined
        ? `T đo=${tel.pendulumPeriodSec} lý thuyết=${theory.toFixed(3)}`
        : 'telemetry=undefined',
    );
    const rt2 = getPendulumRuntime(bench.pendulum);
    check(
      'B4b. Đổi L → điểm treo hạ xuống 0,40 m (quả cầu vẫn ngang tia 0,10 m)',
      rt2 !== null && approx(rt2.pivotHeightM, 0.4, 0.001),
      rt2 ? `pivot=${rt2.pivotHeightM}` : 'no runtime',
    );
    stepPendulumWorld(bench.pendulumEntries, dt, 0.001);
    const telPen = getPendulumTelemetry('pen-1');
    check(
      'B4c. Quả cầu sau khi đổi L vẫn treo ngang tia',
      telPen !== undefined &&
        approx(telPen.bobWorldCenter.y, BENCH_SURFACE_Y + 0.1, 0.01),
      telPen
        ? `y=${telPen.bobWorldCenter.y.toFixed(3)}`
        : 'no telemetry',
    );
  }

  // B5. Dừng quả lắc → đứng yên, không dao động nữa.
  {
    const bench = buildPendulumBench('T');
    const rt = getPendulumRuntime(bench.pendulum);
    if (rt) stopPendulum(rt);
    stepPendulumWorld(bench.pendulumEntries, dt, 1);
    const tel = getPendulumTelemetry('pen-1');
    check(
      'B5. Dừng quả lắc → góc đu = 0, trạng thái đứng yên',
      tel !== undefined && !tel.swinging && Math.abs(tel.angleRad) < 1e-9,
      tel ? `swinging=${tel.swinging} angle=${tel.angleRad}` : 'no telemetry',
    );
  }

  // B6. Buông lại từ biên độ ban đầu sau khi dừng.
  {
    const bench = buildPendulumBench('T');
    const rt = getPendulumRuntime(bench.pendulum);
    if (rt) {
      stopPendulum(rt);
      releasePendulum(rt, 2);
    }
    stepPendulumWorld(bench.pendulumEntries, dt, 2);
    const tel = getPendulumTelemetry('pen-1');
    check(
      'B6. Buông lại → quả lắc dao động từ biên độ 6°',
      tel !== undefined &&
        tel.swinging &&
        approx(Math.abs(tel.angleRad), PENDULUM_DEFAULT_AMPLITUDE_RAD, 0.001),
      tel ? `angle=${tel.angleRad.toFixed(4)}` : 'no telemetry',
    );
  }
}

// ---------------------------------------------------------------------------
// C. Catalog
// ---------------------------------------------------------------------------
function testCatalog(): void {
  console.log('== C. Catalog: mục quả lắc con lắc đơn ==');
  const asset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-PEN-0001',
  );
  check(
    'C1. Catalog có quả lắc con lắc đơn (OL3D-EQP-PEN-0001, archetype pendulum)',
    asset !== undefined &&
      asset.geometry.proceduralArchetype === 'pendulum',
    `arch=${asset?.geometry.proceduralArchetype}`,
  );
  check(
    'C2. Catalog có 119 mục (106 thiết bị + 13 mẫu vật)',
    MOCK_EQUIPMENT_ASSETS.length === 119 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length ===
        106 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length ===
        13,
    `count=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  if (asset) {
    const group = buildProceduralEquipmentGroup(asset, false);
    const inner = group.getObjectByName('pendulum_root');
    check(
      'C3. Catalog → buildProceduralEquipmentGroup dựng đúng model quả lắc',
      inner !== undefined && getPendulumRuntime(inner) !== null,
    );
    const rt = inner ? getPendulumRuntime(inner) : null;
    check(
      'C4. Model mới dựng có runtime L = 0,50 m, đang dao động',
      rt !== null && rt.lengthM === 0.5 && rt.state.running,
    );
  }
}

async function main(): Promise<void> {
  testEngine();
  testIntegration();
  testCatalog();
  console.log(`\npendulum: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
