/**
 * Kiểm thử tự động QA toàn bộ danh mục thiết bị & công thức mô phỏng.
 * Chạy bằng: npx tsx kiem-thu/kiem-thu-tu-dong-qa.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 */

function installNodeBrowserShims(): () => void {
  const g = globalThis as unknown as {
    document?: unknown;
    window?: unknown;
    localStorage?: unknown;
  };
  const prevDocument = g.document;
  const prevWindow = g.window;
  const prevLocalStorage = g.localStorage;

  const makeGrad = () => ({ addColorStop: () => {} });
  const ctxProxy: Record<string, unknown> = new Proxy(
    {
      fillStyle: '#ffffff',
      strokeStyle: '#000000',
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      lineWidth: 1,
      globalAlpha: 1,
      shadowColor: 'transparent',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      measureText: (txt: string) => ({ width: String(txt ?? '').length * 7 }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(Math.max(1, w * h * 4)),
      }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(Math.max(1, w * h * 4)),
      }),
      createLinearGradient: makeGrad,
      createRadialGradient: makeGrad,
      createPattern: () => null,
      getLineDash: () => [],
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        if (prop === 'canvas') return undefined;
        return () => undefined;
      },
      set(target, prop: string, val) {
        target[prop] = val;
        return true;
      },
    },
  );

  const storageMap = new Map<string, string>();
  const fakeLocalStorage = {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageMap.set(k, String(v));
    },
    removeItem: (k: string) => {
      storageMap.delete(k);
    },
    clear: () => {
      storageMap.clear();
    },
  };

  g.localStorage = fakeLocalStorage;
  g.document = {
    createElement: (tag: string) => {
      if (tag.toLowerCase() === 'canvas') {
        return {
          width: 256,
          height: 256,
          getContext: () => ctxProxy,
          toDataURL: () => '',
        };
      }
      return { style: {} };
    },
  };
  g.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    devicePixelRatio: 1,
    localStorage: fakeLocalStorage,
  };

  return () => {
    g.document = prevDocument;
    g.window = prevWindow;
    g.localStorage = prevLocalStorage;
  };
}

const restoreShims = installNodeBrowserShims();

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { runCatalogEquipmentSelfTest } from '../src/phong-lab-3d/kiem-thu-thiet-bi-qa';
import { computeLensFocalLength } from '../src/phong-lab-3d/laser/truy-vet-tia';
import { computeSystemPhysics } from '../src/phong-lab-3d/mo-men-luc/vat-ly';
import {
  pendulumPeriodSec,
  pendulumAngleAt,
  pendulumBlockedDurationEstimateSec,
  createPendulumSwingState,
} from '../src/phong-lab-3d/con-lac/dong-co';
import {
  STOICH_REACTIONS,
  inputToMoles,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import { measureSolutionPh } from '../src/phong-lab-3d/giay-ph/dong-co';
import { solveDcCircuitGraph } from '../src/nghiep-vu/dong-co-giai-mach-dien';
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

async function testAllCatalogEquipment(): Promise<void> {
  console.log('1. Kiểm thử toàn bộ danh mục thiết bị 3D (khởi tạo -> bounding box -> tiếp đất -> giải phóng):');
  const report = await runCatalogEquipmentSelfTest(MOCK_EQUIPMENT_ASSETS, {
    yieldEvery: 0,
  });

  const failedItems = report.items.filter((it) => !it.passed);
  if (failedItems.length > 0) {
    for (const item of failedItems) {
      console.log(`    [LỖI] ${item.assetId} (${item.nameVi}): ${item.errorReasonVi}`);
    }
  }

  check(
    `1a. Toàn bộ thiết bị đạt (${report.passed}/${report.total})`,
    report.failed === 0 && report.passed === MOCK_EQUIPMENT_ASSETS.length,
    `failed=${report.failed}, summary=${report.summaryVi}`,
  );
}

function testFormulaSafetyGuards(): void {
  console.log('2. Kiểm tra phòng vệ NaN / Infinity / chia 0 cho công thức mô phỏng:');

  // Optics / Laser
  const focalNaN = computeLensFocalLength('converging', Number.NaN);
  const focalIor1 = computeLensFocalLength('converging', 1.0);
  check(
    '2a. computeLensFocalLength không trả NaN với ior=NaN hoặc ior=1',
    !Number.isNaN(focalNaN) && !Number.isNaN(focalIor1) && focalIor1 === Infinity,
  );

  // Mô-men lực
  const torqueEdge = computeSystemPhysics(
    [
      {
        id: 'w1',
        holeId: 'L1',
        massKg: Number.NaN,
        label: '50g',
        isAttached: true,
        xFromPivotMeters: -0.05,
        attachedStandInstanceId: null,
        stackIndex: 0,
      },
      {
        id: 'w2',
        holeId: 'R2',
        massKg: -5,
        label: '100g',
        isAttached: true,
        xFromPivotMeters: 0.1,
        attachedStandInstanceId: null,
        stackIndex: 0,
      },
    ],
    0,
    Number.NaN,
  );
  check(
    '2c. computeSystemPhysics phòng vệ gravity=0, beamAngle=NaN, mass=NaN/âm',
    Number.isFinite(torqueEdge.netTorqueNm) &&
      Number.isFinite(torqueEdge.ccwTorqueNm) &&
      Number.isFinite(torqueEdge.cwTorqueNm),
  );

  // Con lắc
  const pPeriod = pendulumPeriodSec(0, -9.8);
  const swing = createPendulumSwingState(Number.NaN, Number.NaN);
  const pAngle = pendulumAngleAt(swing, Number.POSITIVE_INFINITY);
  const pBlock = pendulumBlockedDurationEstimateSec(0, 0);
  check(
    '2d. Động cơ con lắc trả kết quả hữu hạn khi length=0/NaN, g<=0, simTime=Infinity',
    Number.isFinite(pPeriod) &&
      Number.isFinite(pAngle) &&
      Number.isFinite(pBlock),
  );

  // Định lượng hóa chất & giấy pH
  const firstReaction = Object.values(STOICH_REACTIONS)[0];
  if (firstReaction && firstReaction.reactants.length > 0) {
    const sp = firstReaction.reactants[0];
    const molesNaN = inputToMoles(firstReaction, {
      speciesId: sp.id,
      amount: Number.NaN,
      unit: 'g',
    });
    const molesNeg = inputToMoles(firstReaction, {
      speciesId: sp.id,
      amount: -10,
      unit: 'mL',
      molarVolumeL: 0,
      concentrationM: Number.NaN,
    });
    check(
      '2e. inputToMoles trả 0 an toàn khi amount=NaN/âm hoặc Vm=0',
      molesNaN === 0 && molesNeg === 0,
    );
  }

  const phRes = measureSolutionPh({
    liquid: 'water',
    liquidMl: Number.NaN,
  });
  check(
    '2f. measureSolutionPh trả pH hữu hạn khi liquidMl=NaN',
    Number.isFinite(phRes.ph) && Number.isFinite(phRes.phTheoretical),
  );

  // Giải mạch điện DC với điện trở nhỏ/cấu hình biên
  const psuInst: SceneInstance = {
    instanceId: 'psu-1',
    assetId: 'OL3D-EQP-DC-PSU-0001',
    assetVersion: '1.0.0',
    customLabel: 'Nguồn DC',
    parentZone: 'bench-main',
    transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { isPoweredOn: true, supplyVoltageV: 6 },
  };
  const resInst: SceneInstance = {
    instanceId: 'res-1',
    assetId: 'OL3D-EQP-DC-RES-0001',
    assetVersion: '1.0.0',
    customLabel: 'Điện trở 0Ω',
    parentZone: 'bench-main',
    transform: { positionM: [0.2, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { resistanceOhm: 0 },
  };
  const circuitResult = solveDcCircuitGraph(
    [psuInst, resInst],
    [
      {
        id: 'w1',
        fromInstanceId: 'psu-1',
        fromTerminalId: 'PSU_POS',
        toInstanceId: 'res-1',
        toTerminalId: 'RES_A',
        colorHex: 0xef4444,
      },
      {
        id: 'w2',
        fromInstanceId: 'res-1',
        fromTerminalId: 'RES_B',
        toInstanceId: 'psu-1',
        toTerminalId: 'PSU_NEG',
        colorHex: 0x3b82f6,
      },
    ],
    (inst) => (inst.instanceId === 'psu-1' ? 'dc-power-supply' : 'dc-resistor'),
  );
  const resState = circuitResult.deviceStates['res-1'];
  check(
    '2g. solveDcCircuitGraph không sinh NaN/Infinity khi điện trở = 0 Ω',
    resState !== undefined &&
      Number.isFinite(resState.resistorCurrentA ?? 0) &&
      Number.isFinite(resState.resistorVoltageV ?? 0) &&
      Number.isFinite(resState.resistorPowerW ?? 0) &&
      (resState.resistorCurrentA ?? 0) > 0,
  );
}

async function main(): Promise<void> {
  try {
    await testAllCatalogEquipment();
    testFormulaSafetyGuards();
    console.log(`\nkiem-thu-tu-dong-qa: ${checks - failures}/${checks} kiểm tra đạt.`);
    if (failures > 0) {
      process.exitCode = 1;
    }
  } finally {
    restoreShims();
  }
}

void main();
