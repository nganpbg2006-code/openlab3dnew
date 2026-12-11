/**
 * Test cổng quang điện (đợt 3.9).
 * Chạy bằng: npx tsx kiem-thu/cong-quang.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 2 tầng:
 *  A. Test thuần photogateEngine.ts: tia hồng ngoại cắt hộp bao / hình
 *     cầu, máy trạng thái đo theo 5 chế độ (A, B, A+B, A<->B, T),
 *     tính vận tốc v = d / t, tìm ổ A/B còn trống để ghim giắc.
 *  B. Test tích hợp qua model thật: buildPhotogateModel +
 *     buildDigitalTimerMc964Model → đặt lên bàn đúng mét → ghim giắc
 *     DIN-5 vào ổ A bằng releasePhotogateJack → stepPhotogateWorld
 *     (đúng hàm frame loop sẽ gọi) → kiểm tra telemetry + lệnh gửi
 *     sang đồng hồ (timerRunning / timerElapsedSec).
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
  buildPhotogateFlagCardModel,
  buildPhotogateModel,
  getPhotogateRuntime,
  getPhotogateTelemetry,
  releasePhotogateJack,
  resetPhotogateSessionsForTimer,
  stepPhotogateWorld,
  unplugPhotogateJack,
  type PhotogateBlockerEntry,
  type PhotogateTimerPatch,
  type PhotogateWorldEntry,
} from '../src/phong-lab-3d/cong-quang-3d';
import {
  PHOTOGATE_FLAG_WIDTH_M,
  beamBlockedByBoxes,
  blockerWidthForArchetype,
  computePhotogateSpeed,
  createPhotogateSession,
  findNearestFreeTimerSocket,
  photogateSessionOnEdge,
  segmentIntersectsAABB,
  segmentIntersectsSphere,
  type TimerSocketTarget,
} from '../src/phong-lab-3d/cong-quang/dong-co';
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
  console.log('== A. photogateEngine: tia + máy trạng thái đo ==');

  // A1. Tia cắt hộp bao.
  const beamP0 = V(-0.023, 0.1, 0);
  const beamP1 = V(0.023, 0.1, 0);
  check(
    'A1a. Hộp bao chắn ngang tia → chắn',
    segmentIntersectsAABB(beamP0, beamP1, V(-0.01, 0.09, -0.01), V(0.01, 0.11, 0.01)),
  );
  check(
    'A1b. Hộp bao cách tia 20 cm → không chắn',
    !segmentIntersectsAABB(beamP0, beamP1, V(0.19, 0.09, -0.01), V(0.21, 0.11, 0.01)),
  );
  check(
    'A1c. Hộp bao cao hơn tia 5 cm → không chắn',
    !segmentIntersectsAABB(beamP0, beamP1, V(-0.01, 0.14, -0.01), V(0.01, 0.16, 0.01)),
  );
  check(
    'A1d. Hộp bao chạm đúng đầu mút tia → chắn',
    segmentIntersectsAABB(beamP0, beamP1, V(0.02, 0.09, -0.01), V(0.04, 0.11, 0.01)),
  );
  check(
    'A1e. Hộp bao nằm sau đầu thu (ngoài đoạn tia) → không chắn',
    !segmentIntersectsAABB(beamP0, beamP1, V(0.03, 0.09, -0.01), V(0.05, 0.11, 0.01)),
  );

  // A2. Tia cắt hình cầu (quả lắc / viên bi).
  check(
    'A2a. Quả cầu tâm trên tia, r = 1 cm → chắn',
    segmentIntersectsSphere(beamP0, beamP1, V(0, 0.1, 0), 0.01),
  );
  check(
    'A2b. Quả cầu lệch tia 5 cm → không chắn',
    !segmentIntersectsSphere(beamP0, beamP1, V(0, 0.15, 0), 0.01),
  );

  // A3. beamBlockedByBoxes với nhiều vật.
  const boxes = [
    { min: V(0.3, 0.09, -0.01), max: V(0.32, 0.11, 0.01) },
    { min: V(-0.01, 0.09, -0.01), max: V(0.01, 0.11, 0.01) },
  ];
  check('A3a. Có một vật chắn trong danh sách → chắn', beamBlockedByBoxes(beamP0, beamP1, boxes));
  check(
    'A3b. Không vật nào chắn → không chắn',
    !beamBlockedByBoxes(beamP0, beamP1, [boxes[0]]),
  );

  // A4. Chế độ A: chắn bắt đầu, hết chắn dừng + tính vận tốc.
  {
    const s = createPhotogateSession();
    const c1 = photogateSessionOnEdge(s, 'A', 'blocked', 1.0, 'A', {
      blockerWidthM: 0.05,
    });
    check(
      'A4a. Chế độ A: chắn tia → bắt đầu đếm + reset về 0',
      c1.running && c1.resetElapsed,
    );
    const c2 = photogateSessionOnEdge(s, 'A', 'cleared', 1.25, 'A', {
      blockerWidthM: 0.05,
    });
    check(
      'A4b. Chế độ A: hết chắn sau 0,25 s → dừng, đo được 0,25 s',
      !c2.running &&
        c2.measurementComplete &&
        c2.measurementSec !== null &&
        approx(c2.measurementSec, 0.25),
      c2.measurementSec !== null ? `t=${c2.measurementSec}` : 'measurementSec=null',
    );
    check(
      'A4c. Chế độ A: v = 5 cm / 0,25 s = 0,20 m/s',
      c2.speedMps !== null && approx(c2.speedMps, 0.2),
      c2.speedMps !== null ? `v=${c2.speedMps}` : 'speedMps=null',
    );
  }

  // A5. Chế độ B: tín hiệu cổng A bị bỏ qua.
  {
    const s = createPhotogateSession();
    const c = photogateSessionOnEdge(s, 'A', 'blocked', 1.0, 'B');
    check(
      'A5. Chế độ B: cổng A chắn tia → bị bỏ qua, không đếm, không gửi lệnh',
      !c.hasCommand && !c.running && !c.resetElapsed && !c.measurementComplete,
    );
  }

  // A6. Chế độ A+B: cộng dồn khi còn ít nhất một cổng chắn.
  // (Hàm engine nhận CẠNH GỘP theo đồng hồ — stepPhotogateWorld gộp
  // trạng thái hai cổng rồi mới gọi; trường hợp "cổng A hết chắn nhưng
  // cổng B còn chắn" được kiểm chứng ở tích hợp B6.)
  {
    const s = createPhotogateSession();
    const c1 = photogateSessionOnEdge(s, 'A', 'blocked', 1.0, 'A+B');
    check('A6a. A+B: cổng A chắn → bắt đầu đếm', c1.running && c1.resetElapsed);
    const c2 = photogateSessionOnEdge(s, 'B', 'blocked', 1.1, 'A+B');
    check(
      'A6b. A+B: cổng B chắn thêm → vẫn đếm, KHÔNG reset, KHÔNG gửi lại lệnh',
      !c2.hasCommand && !c2.resetElapsed && !c2.measurementComplete && s.active,
    );
    const c3 = photogateSessionOnEdge(s, 'B', 'cleared', 1.5, 'A+B');
    check(
      'A6c. A+B: không còn cổng nào chắn → tổng 0,50 s rồi kết thúc',
      !c3.running &&
        c3.measurementComplete &&
        c3.measurementSec !== null &&
        approx(c3.measurementSec, 0.5),
      c3.measurementSec !== null ? `t=${c3.measurementSec}` : 'measurementSec=null',
    );
    const c4 = photogateSessionOnEdge(s, 'A', 'cleared', 1.6, 'A+B');
    check(
      'A6d. A+B: hết chắn lần nữa sau khi đã kết thúc → không đo thêm',
      !c4.measurementComplete && !c4.running,
    );
  }

  // A7. Chế độ A<->B: chắn A bắt đầu, chắn B dừng.
  {
    const s = createPhotogateSession();
    const c1 = photogateSessionOnEdge(s, 'A', 'blocked', 1.0, 'A<->B');
    check('A7a. A<->B: chắn cổng A → bắt đầu đếm', c1.running && c1.resetElapsed);
    const c2 = photogateSessionOnEdge(s, 'A', 'cleared', 1.1, 'A<->B');
    check(
      'A7b. A<->B: hết chắn A → vẫn đếm (chờ cổng B), KHÔNG gửi lệnh dừng',
      !c2.hasCommand && !c2.measurementComplete && s.active,
    );
    const c3 = photogateSessionOnEdge(s, 'B', 'blocked', 1.4, 'A<->B', {
      gateSeparationM: 0.2,
    });
    check(
      'A7c. A<->B: chắn cổng B sau 0,40 s → đo 0,40 s, v trung bình 0,50 m/s',
      !c3.running &&
        c3.measurementComplete &&
        c3.measurementSec !== null &&
        approx(c3.measurementSec, 0.4) &&
        c3.speedMps !== null &&
        approx(c3.speedMps, 0.5),
      `t=${c3.measurementSec} v=${c3.speedMps}`,
    );
  }

  // A8. Chế độ T: hai lần chắn liên tiếp → chu kỳ con lắc gấp đôi.
  {
    const s = createPhotogateSession();
    const c1 = photogateSessionOnEdge(s, 'A', 'blocked', 1.0, 'T');
    check('A8a. T: chắn lần 1 → bắt đầu đếm', c1.running && c1.resetElapsed);
    const c2 = photogateSessionOnEdge(s, 'A', 'cleared', 1.1, 'T');
    check(
      'A8b. T: hết chắn lần 1 → vẫn đếm (chờ lần 2), KHÔNG gửi lệnh dừng',
      !c2.measurementComplete && !c2.hasCommand && s.active,
    );
    const c3 = photogateSessionOnEdge(s, 'A', 'blocked', 2.0, 'T');
    check(
      'A8c. T: chắn lần 2 sau 1,00 s → số đo 1,00 s, chu kỳ con lắc T = 2,00 s',
      !c3.running &&
        c3.measurementComplete &&
        c3.measurementSec !== null &&
        approx(c3.measurementSec, 1.0) &&
        c3.pendulumPeriodSec !== null &&
        approx(c3.pendulumPeriodSec, 2.0),
      `t=${c3.measurementSec} T=${c3.pendulumPeriodSec}`,
    );
  }

  // A9. Tính vận tốc + bề rộng vật chắn theo archetype.
  check(
    'A9a. v = d / t: 0,05 m / 0,25 s = 0,20 m/s',
    computePhotogateSpeed(0.05, 0.25) !== null &&
      approx(computePhotogateSpeed(0.05, 0.25) as number, 0.2),
  );
  check('A9b. Không có bề rộng vật → không tính được vận tốc', computePhotogateSpeed(null, 0.25) === null);
  check('A9c. Thời gian chắn = 0 → không tính được vận tốc', computePhotogateSpeed(0.05, 0) === null);
  check(
    'A9d. Thanh chắn sáng có bề rộng đúng 5 cm',
    PHOTOGATE_FLAG_WIDTH_M === 0.05 &&
      blockerWidthForArchetype('photogate-flag-card') === 0.05,
  );
  check(
    'A9e. Vật lạ (không rõ bề rộng) → null',
    blockerWidthForArchetype('wooden-block') === null &&
      blockerWidthForArchetype(undefined) === null,
  );

  // A10. Tìm ổ A/B còn trống để ghim giắc.
  {
    const q = new THREE.Quaternion();
    const sockets: TimerSocketTarget[] = [
      { timerInstanceId: 'timer-1', channel: 'A', worldPos: V(0.3, 0.9, 0), worldQuat: q, occupiedByGateId: null },
      { timerInstanceId: 'timer-1', channel: 'B', worldPos: V(0.32, 0.9, 0), worldQuat: q, occupiedByGateId: 'gate-khac' },
    ];
    const near = findNearestFreeTimerSocket(V(0.305, 0.9, 0), sockets, 'gate-1');
    check(
      'A10a. Giắc kề ổ A trống (0,5 cm) → bắt dính ổ A',
      near !== null && near.channel === 'A',
      near ? `channel=${near.channel}` : 'null',
    );
    const far = findNearestFreeTimerSocket(V(0.5, 0.9, 0), sockets, 'gate-1');
    check('A10b. Giắc cách ổ 20 cm (> 6,8 cm) → không bắt dính', far === null);
    const occupied = findNearestFreeTimerSocket(V(0.32, 0.9, 0), sockets, 'gate-1');
    check(
      'A10c. Giắc kề ổ B đã có cổng khác cắm nhưng ổ A trống ở gần → bắt dính ổ A',
      occupied !== null && occupied.channel === 'A',
      occupied ? `channel=${occupied.channel}` : 'null',
    );
    const sockets2: TimerSocketTarget[] = [
      { timerInstanceId: 'timer-1', channel: 'A', worldPos: V(0.5, 0.9, 0), worldQuat: q, occupiedByGateId: null },
      { timerInstanceId: 'timer-1', channel: 'B', worldPos: V(0.32, 0.9, 0), worldQuat: q, occupiedByGateId: 'gate-khac' },
    ];
    const occupied2 = findNearestFreeTimerSocket(V(0.32, 0.9, 0), sockets2, 'gate-1');
    check(
      'A10d. Ổ B đã có cổng khác cắm, ổ A xa 18 cm → không bắt dính ổ nào',
      occupied2 === null,
    );
  }
}

// ---------------------------------------------------------------------------
// B. Tích hợp qua model thật
// ---------------------------------------------------------------------------
interface Bench {
  scene: THREE.Scene;
  gate: THREE.Group;
  timer: THREE.Group;
  gateEntries: PhotogateWorldEntry[];
  timerEntries: DigitalTimerWorldEntry[];
  commands: Array<{ timerId: string; patch: PhotogateTimerPatch; atSec: number }>;
}

function buildBench(timerMode: 'A' | 'B' | 'A+B' | 'A<->B' | 'T'): Bench {
  const scene = new THREE.Scene();
  const gate = buildPhotogateModel(false);
  gate.position.set(0, BENCH_SURFACE_Y, 0);
  const timer = buildDigitalTimerMc964Model(false);
  timer.position.set(0.25, BENCH_SURFACE_Y, 0);
  scene.add(gate);
  scene.add(timer);
  scene.updateMatrixWorld(true);

  syncDigitalTimerFromInstanceState(timer, {
    timerAcPlugged: true,
    timerPowerOn: true,
    timerMode,
    timerRange: '9.999',
    timerElapsedSec: 0,
    timerRunning: false,
  } as SceneInstance['instanceState']);
  // Đồng hồ lấy điện từ ổ 220 V: trong test đặt trực tiếp (app đặt qua
  // stepDigitalTimerWorld từ các ổ điện trong cảnh).
  const dtRt = getDigitalTimerRuntime(timer);
  if (dtRt) dtRt.outletPowerOn = true;

  const gateEntries: PhotogateWorldEntry[] = [
    { instanceId: 'gate-1', group: gate, instance: fakeInstance('gate-1') },
  ];
  const timerEntries: DigitalTimerWorldEntry[] = [
    { instanceId: 'timer-1', group: timer, instance: fakeInstance('timer-1') },
  ];
  const commands: Bench['commands'] = [];
  return { scene, gate, timer, gateEntries, timerEntries, commands };
}

function plugGateIntoSocketA(bench: Bench): boolean {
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

function stepBench(
  bench: Bench,
  blockers: PhotogateBlockerEntry[],
  dt: number,
  simTimeSec: number,
): void {
  stepPhotogateWorld(
    bench.gateEntries,
    bench.timerEntries,
    blockers,
    dt,
    simTimeSec,
    (timerId, patch) => {
      bench.commands.push({ timerId, patch, atSec: simTimeSec });
      // Áp lệnh vào runtime đồng hồ như app áp patch vào instanceState.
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

function beamBlocker(bench: Bench, widthM: number | null): PhotogateBlockerEntry {
  const y = BENCH_SURFACE_Y + 0.1;
  return {
    instanceId: 'flag-1',
    min: V(-0.01, y - 0.01, -0.01),
    max: V(0.01, y + 0.01, 0.01),
    widthM,
  };
}

function testIntegration(): void {
  console.log('== B. Tích hợp: model thật + stepPhotogateWorld ==');

  // B1. Ghim giắc DIN-5 vào ổ A của đồng hồ.
  {
    const bench = buildBench('A');
    check('B1a. Model cổng quang + đồng hồ dựng được', Boolean(getPhotogateRuntime(bench.gate)) && Boolean(getDigitalTimerRuntime(bench.timer)));
    const plugged = plugGateIntoSocketA(bench);
    check('B1b. Thả giắc đúng ổ A → ghim vào ổ A', plugged);
    const rt = getPhotogateRuntime(bench.gate);
    check(
      'B1c. Runtime ghi nhận đã cắm, kênh A, đúng đồng hồ',
      rt !== null && rt.jackPlugged && rt.channel === 'A' && rt.connectedTimerId === 'timer-1',
    );
  }

  // B2. Chế độ A: thanh chắn sáng đi qua khe → đo 0,25 s, v = 0,20 m/s.
  {
    const bench = buildBench('A');
    plugGateIntoSocketA(bench);
    const blocker = beamBlocker(bench, 0.05);
    stepBench(bench, [], 0.016, 0.9);
    let tel = getPhotogateTelemetry('gate-1');
    check(
      'B2a. Chưa có vật → cổng có điện, tia thông, chưa đo',
      tel !== undefined && tel.gatePowered && !tel.blocked,
    );
    stepBench(bench, [blocker], 0.016, 1.0);
    tel = getPhotogateTelemetry('gate-1');
    check('B2b. Thanh chắn vào khe → tia bị chắn, LED đỏ', tel !== undefined && tel.blocked);
    const startCmd = bench.commands[bench.commands.length - 1];
    check(
      'B2c. Chắn tia → lệnh bắt đầu đếm + reset đồng hồ về 0',
      startCmd !== undefined && startCmd.patch.timerRunning && startCmd.patch.timerElapsedSec === 0,
    );
    stepBench(bench, [blocker], 0.016, 1.1);
    stepBench(bench, [], 0.016, 1.25);
    tel = getPhotogateTelemetry('gate-1');
    const stopCmd = bench.commands[bench.commands.length - 1];
    check(
      'B2d. Thanh chắn ra khỏi khe sau 0,25 s → dừng đếm',
      tel !== undefined && !tel.blocked && stopCmd !== undefined && !stopCmd.patch.timerRunning,
    );
    check(
      'B2e. Số đo 0,25 s + vận tốc 0,20 m/s (d = 5 cm)',
      tel !== undefined &&
        tel.lastMeasurementSec !== null &&
        approx(tel.lastMeasurementSec, 0.25, 0.01) &&
        tel.lastSpeedMps !== null &&
        approx(tel.lastSpeedMps, 0.2, 0.01),
      tel !== undefined
        ? `t=${tel.lastMeasurementSec} v=${tel.lastSpeedMps}`
        : 'telemetry=undefined',
    );
  }

  // B3. Đồng hồ chưa bật nguồn → cổng không đo (lấy nguồn từ đồng hồ).
  {
    const bench = buildBench('A');
    plugGateIntoSocketA(bench);
    const dtRt = getDigitalTimerRuntime(bench.timer);
    if (dtRt) dtRt.powerOn = false;
    const blocker = beamBlocker(bench, 0.05);
    stepBench(bench, [blocker], 0.016, 1.0);
    const tel = getPhotogateTelemetry('gate-1');
    check(
      'B3. Đồng hồ tắt nguồn → cổng mất điện, vật chắn cũng không đo',
      tel !== undefined && !tel.gatePowered && !tel.blocked && bench.commands.length === 0,
    );
  }

  // B4. Rút giắc → cổng ngắt nối, không đo nữa.
  {
    const bench = buildBench('A');
    plugGateIntoSocketA(bench);
    unplugPhotogateJack(bench.gate);
    const blocker = beamBlocker(bench, 0.05);
    stepBench(bench, [blocker], 0.016, 1.0);
    const tel = getPhotogateTelemetry('gate-1');
    check(
      'B4. Rút giắc → cổng ngắt nối, vật chắn cũng không đo',
      tel !== undefined && !tel.plugged && !tel.blocked && bench.commands.length === 0,
    );
  }

  // B5. Chế độ T: quả lắc chắn tia 2 lần cách nhau 1,00 s → chu kỳ 2,00 s.
  {
    const bench = buildBench('T');
    plugGateIntoSocketA(bench);
    const blocker = beamBlocker(bench, null); // quả lắc: không rõ bề rộng
    stepBench(bench, [blocker], 0.016, 2.0); // chắn lần 1
    const commandsAfterFirstBlock = bench.commands.length;
    stepBench(bench, [], 0.016, 2.1); // hết chắn lần 1
    check(
      'B5a. Chế độ T: hết chắn lần 1 → KHÔNG gửi lệnh dừng (đồng hồ vẫn đếm)',
      bench.commands.length === commandsAfterFirstBlock,
      `commands=${bench.commands.length} (sau lần chắn 1: ${commandsAfterFirstBlock})`,
    );
    stepBench(bench, [blocker], 0.016, 3.0); // chắn lần 2
    const tel = getPhotogateTelemetry('gate-1');
    check(
      'B5. Chế độ T: hai lần chắn cách nhau 1,00 s → chu kỳ con lắc T = 2,00 s',
      tel !== undefined &&
        tel.lastMeasurementSec !== null &&
        approx(tel.lastMeasurementSec, 1.0, 0.01) &&
        tel.pendulumPeriodSec !== null &&
        approx(tel.pendulumPeriodSec, 2.0, 0.01),
      tel !== undefined
        ? `t=${tel.lastMeasurementSec} T=${tel.pendulumPeriodSec}`
        : 'telemetry=undefined',
    );
    // Reset phiên khi đổi chế độ (như app gọi resetPhotogateSessionsForTimer).
    resetPhotogateSessionsForTimer(bench.gateEntries, 'timer-1');
    stepBench(bench, [], 0.016, 3.1);
    const tel2 = getPhotogateTelemetry('gate-1');
    check(
      'B5b. Reset phiên khi đổi chế độ → số đo cũ bị xóa',
      tel2 !== undefined && tel2.lastMeasurementSec === null && tel2.pendulumPeriodSec === null,
    );
  }

  // B6. Chế độ A+B với HAI cổng: đồng hồ chạy khi còn ít nhất một cổng chắn.
  {
    const scene = new THREE.Scene();
    const gate1 = buildPhotogateModel(false);
    gate1.position.set(-0.15, BENCH_SURFACE_Y, 0);
    const gate2 = buildPhotogateModel(false);
    gate2.position.set(0.15, BENCH_SURFACE_Y, 0);
    const timer = buildDigitalTimerMc964Model(false);
    timer.position.set(0.25, BENCH_SURFACE_Y, 0);
    scene.add(gate1);
    scene.add(gate2);
    scene.add(timer);
    scene.updateMatrixWorld(true);
    syncDigitalTimerFromInstanceState(timer, {
      timerAcPlugged: true,
      timerPowerOn: true,
      timerMode: 'A+B',
      timerRange: '9.999',
      timerElapsedSec: 0,
      timerRunning: false,
    } as SceneInstance['instanceState']);
    const dtRt = getDigitalTimerRuntime(timer);
    if (dtRt) dtRt.outletPowerOn = true;
    const timerEntries: DigitalTimerWorldEntry[] = [
      { instanceId: 'timer-1', group: timer, instance: fakeInstance('timer-1') },
    ];
    const gateEntries: PhotogateWorldEntry[] = [
      { instanceId: 'gate-1', group: gate1, instance: fakeInstance('gate-1') },
      { instanceId: 'gate-2', group: gate2, instance: fakeInstance('gate-2') },
    ];
    const occupied = new Map<string, string>();
    const sockA = new THREE.Vector3();
    const sockB = new THREE.Vector3();
    if (dtRt) {
      dtRt.timer.socketAnchors.A.getWorldPosition(sockA);
      dtRt.timer.socketAnchors.B.getWorldPosition(sockB);
    }
    const r1 = releasePhotogateJack(gate1, sockA, timerEntries, occupied, 'gate-1');
    if (r1.plugged && r1.channel) occupied.set(`timer-1:${r1.channel}`, 'gate-1');
    const r2 = releasePhotogateJack(gate2, sockB, timerEntries, occupied, 'gate-2');
    check(
      'B6a. Hai cổng ghim vào hai ổ A và B',
      r1.plugged && r1.channel === 'A' && r2.plugged && r2.channel === 'B',
      `r1=${r1.channel} r2=${r2.channel}`,
    );
    const commands: Array<{ patch: PhotogateTimerPatch; atSec: number }> = [];
    const stepBoth = (blockers: PhotogateBlockerEntry[], t: number) => {
      stepPhotogateWorld(gateEntries, timerEntries, blockers, 0.016, t, (_id, patch) => {
        commands.push({ patch, atSec: t });
        if (dtRt) {
          dtRt.timerRunning = patch.timerRunning;
          if (patch.timerElapsedSec !== undefined) dtRt.elapsedTime = patch.timerElapsedSec;
        }
      });
    };
    const y = BENCH_SURFACE_Y + 0.1;
    const blocker1: PhotogateBlockerEntry = {
      instanceId: 'flag-1',
      min: V(-0.16, y - 0.01, -0.01),
      max: V(-0.14, y + 0.01, 0.01),
      widthM: 0.05,
    };
    const blocker2: PhotogateBlockerEntry = {
      instanceId: 'flag-2',
      min: V(0.14, y - 0.01, -0.01),
      max: V(0.16, y + 0.01, 0.01),
      widthM: 0.05,
    };
    stepBoth([blocker1], 1.0); // chỉ cổng A chắn
    stepBoth([blocker1, blocker2], 1.1); // cả hai chắn
    const cmdsBeforeClear = commands.length;
    stepBoth([blocker2], 1.2); // cổng A hết chắn, cổng B còn chắn
    check(
      'B6b. A+B: cổng A hết chắn nhưng cổng B còn chắn → đồng hồ VẪN chạy, chưa kết thúc',
      commands.length === cmdsBeforeClear && dtRt !== null && dtRt.timerRunning,
      `commands=${commands.length} running=${dtRt?.timerRunning}`,
    );
    stepBoth([], 1.5); // cả hai hết chắn
    const last = commands[commands.length - 1];
    const tel1 = getPhotogateTelemetry('gate-1');
    check(
      'B6c. A+B: cả hai hết chắn → tổng thời gian chắn 0,50 s',
      last !== undefined &&
        !last.patch.timerRunning &&
        tel1 !== undefined &&
        tel1.lastMeasurementSec !== null &&
        approx(tel1.lastMeasurementSec, 0.5, 0.01),
      tel1 !== undefined ? `t=${tel1.lastMeasurementSec}` : 'telemetry=undefined',
    );
  }

  // B7. Thanh chắn sáng dựng được, đúng bề rộng 5 cm.
  {
    const card = buildPhotogateFlagCardModel();
    check(
      'B7. Thanh chắn sáng (thẻ chắn tia) dựng được, bề rộng 5 cm',
      card.name === 'photogate_flag_card_root' &&
        blockerWidthForArchetype('photogate-flag-card') === PHOTOGATE_FLAG_WIDTH_M,
    );
  }

  // B8. Chế độ A<->B với hai cổng cách nhau 30 cm: vật chắn A lúc
  // 1,0 s, chắn B lúc 1,6 s → đi hết 0,60 s, v trung bình 0,50 m/s.
  {
    const scene = new THREE.Scene();
    const gate1 = buildPhotogateModel(false);
    gate1.position.set(-0.15, BENCH_SURFACE_Y, 0);
    const gate2 = buildPhotogateModel(false);
    gate2.position.set(0.15, BENCH_SURFACE_Y, 0);
    const timer = buildDigitalTimerMc964Model(false);
    timer.position.set(0.25, BENCH_SURFACE_Y, 0);
    scene.add(gate1);
    scene.add(gate2);
    scene.add(timer);
    scene.updateMatrixWorld(true);
    syncDigitalTimerFromInstanceState(timer, {
      timerAcPlugged: true,
      timerPowerOn: true,
      timerMode: 'A<->B',
      timerRange: '9.999',
      timerElapsedSec: 0,
      timerRunning: false,
    } as SceneInstance['instanceState']);
    const dtRt = getDigitalTimerRuntime(timer);
    if (dtRt) dtRt.outletPowerOn = true;
    const timerEntries: DigitalTimerWorldEntry[] = [
      { instanceId: 'timer-1', group: timer, instance: fakeInstance('timer-1') },
    ];
    const gateEntries: PhotogateWorldEntry[] = [
      { instanceId: 'gate-1', group: gate1, instance: fakeInstance('gate-1') },
      { instanceId: 'gate-2', group: gate2, instance: fakeInstance('gate-2') },
    ];
    const occupied = new Map<string, string>();
    const sockA = new THREE.Vector3();
    const sockB = new THREE.Vector3();
    if (dtRt) {
      dtRt.timer.socketAnchors.A.getWorldPosition(sockA);
      dtRt.timer.socketAnchors.B.getWorldPosition(sockB);
    }
    const r1 = releasePhotogateJack(gate1, sockA, timerEntries, occupied, 'gate-1');
    if (r1.plugged && r1.channel) occupied.set(`timer-1:${r1.channel}`, 'gate-1');
    const r2 = releasePhotogateJack(gate2, sockB, timerEntries, occupied, 'gate-2');
    check(
      'B8a. Hai cổng ghim vào ổ A và ổ B (chế độ A<->B)',
      r1.plugged && r1.channel === 'A' && r2.plugged && r2.channel === 'B',
    );
    const commands: Array<{ patch: PhotogateTimerPatch; atSec: number }> = [];
    const stepBoth = (blockers: PhotogateBlockerEntry[], t: number) => {
      stepPhotogateWorld(gateEntries, timerEntries, blockers, 0.016, t, (_id, patch) => {
        commands.push({ patch, atSec: t });
        if (dtRt) {
          dtRt.timerRunning = patch.timerRunning;
          if (patch.timerElapsedSec !== undefined) dtRt.elapsedTime = patch.timerElapsedSec;
        }
      });
    };
    const y = BENCH_SURFACE_Y + 0.1;
    const blocker1: PhotogateBlockerEntry = {
      instanceId: 'flag-1',
      min: V(-0.16, y - 0.01, -0.01),
      max: V(-0.14, y + 0.01, 0.01),
      widthM: 0.05,
    };
    const blocker2: PhotogateBlockerEntry = {
      instanceId: 'flag-2',
      min: V(0.14, y - 0.01, -0.01),
      max: V(0.16, y + 0.01, 0.01),
      widthM: 0.05,
    };
    stepBoth([blocker1], 1.0); // chắn cổng A → bắt đầu đếm
    const cmdsAfterBlockA = commands.length;
    stepBoth([], 1.1); // hết chắn A → vẫn đếm (chờ cổng B)
    check(
      'B8b. A<->B: hết chắn A không dừng đồng hồ, không gửi thêm lệnh',
      commands.length === cmdsAfterBlockA,
      `commands=${commands.length} (sau chắn A: ${cmdsAfterBlockA})`,
    );
    stepBoth([blocker2], 1.6); // chắn cổng B → dừng, đo 0,60 s
    const last = commands[commands.length - 1];
    const tel1 = getPhotogateTelemetry('gate-1');
    check(
      'B8c. A<->B: chắn B sau 0,60 s → đo 0,60 s, v trung bình = 30 cm / 0,60 s = 0,50 m/s',
      last !== undefined &&
        !last.patch.timerRunning &&
        tel1 !== undefined &&
        tel1.lastMeasurementSec !== null &&
        approx(tel1.lastMeasurementSec, 0.6, 0.01) &&
        tel1.lastSpeedMps !== null &&
        approx(tel1.lastSpeedMps, 0.5, 0.01),
      tel1 !== undefined
        ? `t=${tel1.lastMeasurementSec} v=${tel1.lastSpeedMps}`
        : 'telemetry=undefined',
    );
  }

  // B9. Đường đăng ký thật: catalog → buildProceduralEquipmentGroup.
  {
    const gateAsset = MOCK_EQUIPMENT_ASSETS.find(
      (a) => a.assetId === 'OL3D-EQP-PHG-0001',
    );
    const cardAsset = MOCK_EQUIPMENT_ASSETS.find(
      (a) => a.assetId === 'OL3D-EQP-PHG-0002',
    );
    check(
      'B9a. Catalog có 2 mục cổng quang (OL3D-EQP-PHG-0001/0002)',
      gateAsset !== undefined && cardAsset !== undefined,
    );
    if (gateAsset && cardAsset) {
      const gateGroup = buildProceduralEquipmentGroup(gateAsset, false);
      const cardGroup = buildProceduralEquipmentGroup(cardAsset, false);
      // (getPhotogateRuntime leo lên từ nút được truyền vào nên phải
      // truyền nút photogate_root bên trong, không phải root ngoài.)
      const gateInner = gateGroup.getObjectByName('photogate_root');
      check(
        'B9b. Catalog → buildProceduralEquipmentGroup dựng đúng model cổng quang (không rơi vào default nhiệt kế)',
        gateInner !== undefined && getPhotogateRuntime(gateInner) !== null,
      );
      check(
        'B9c. Catalog → buildProceduralEquipmentGroup dựng đúng thanh chắn sáng',
        cardGroup.getObjectByName('photogate_flag_card_root') !== undefined,
      );
    }
  }
}

async function main(): Promise<void> {
  testEngine();
  testIntegration();
  console.log(`\nphotogate: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
