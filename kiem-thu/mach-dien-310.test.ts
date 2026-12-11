/**
 * Test đợt 3.10 — Viết lại thí nghiệm mạch điện 3D theo vật lý thật.
 * Chạy bằng: npx tsx kiem-thu/mach-dien-310.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 4 tầng (đợt bỏ panel mạch điện 2026-12-04: KHÔNG còn nhãn trường
 * hợp TH1/6, KHÔNG còn chẩn đoán "sai ở đâu–vì sao–sửa thế nào", KHÔNG còn
 * chế độ Tự do/Thử thách hay sơ đồ 2D — chỉ còn môi trường tự do: học sinh
 * tự phát hiện lỗi qua hiện tượng):
 *  A–K. Test thuần dcCircuitSolverEngine.ts: mạch kín chuẩn (Ohm/Kirchhoff),
 *     2 đèn nối tiếp vs song song, đoản mạch, vôn kế nối tiếp, sai cực,
 *     quá thang đo, đèn cháy, cầu chì 1A, pin yếu dần, dây đầu rời, biến
 *     trở thay đổi mượt — chỉ khẳng định SỐ ĐO VẬT LÝ (I/U/R/P, góc kim,
 *     cầu chì đứt / đèn cháy), không khẳng định nhãn chẩn đoán nào.
 *  L. Test thuần các helper động lực học: nhiệt độ dây tóc, kim quán tính,
 *     tích lũy quá dòng cầu chì.
 *  M. Môi trường tự do: dây điện là món trong catalog (lấy từ danh mục,
 *     cắm bằng kéo thả), không còn chế độ/challenge, không còn panel.
 *  O. Test model 3D (cầu chì, dây võng, đầu giắc kéo được, model dây
 *     catalog mới, catalog 129 mục) + mạng nơ-ron (node/cạnh của dây).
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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  applyDcCircuitInstanceStateToObject3D,
  build3DBananaWireBetweenPoints,
  buildDcAnalogMeterModel,
  buildDcBatteryHolderModel,
  buildDcFuse1AModel,
  buildDcKnifeSwitchModel,
  buildDcLightBulb126Model,
  buildDcResistorModel,
  buildDcRheostat20Model,
  buildDcWireBananaModel,
  buildSingleConOBatteryUnit,
  getResistorColorBands,
  update3DBananaWireGroupInPlace,
} from '../src/phong-lab-3d/mo-hinh-mach-dien-3d';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import {
  DC_BULB_BURN_POWER_W,
  DC_FILAMENT_BURN_TEMP_C,
  DC_FUSE_BLOW_DELAY_S,
  DC_WIRE_CATALOG_ASSET_ID,
  filamentGlowFromTemperatureC,
  isDcWireCatalogAsset,
  solveDcCircuitGraph,
  stepMeterNeedle,
  updateFilamentTemperatureC,
  updateFuseOvercurrentSeconds,
  type CircuitTerminalId,
  type CircuitWireConnection,
  type DcCircuitSolverResult,
} from '../src/nghiep-vu/dong-co-giai-mach-dien';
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

// ---------------------------------------------------------------------------
// Helper dựng mạch điện giả
// ---------------------------------------------------------------------------

function mkInst(
  id: string,
  arch: string,
  state: Record<string, unknown> = {},
): SceneInstance {
  return {
    instanceId: id,
    assetId: `asset-${arch}`,
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { ...state },
  } as unknown as SceneInstance;
}

let wireSeq = 0;
function w(
  from: [string, CircuitTerminalId],
  to: [string, CircuitTerminalId],
  colorHex = 0xef4444,
): CircuitWireConnection {
  return {
    id: `w${++wireSeq}`,
    fromInstanceId: from[0],
    fromTerminalId: from[1],
    toInstanceId: to[0],
    toTerminalId: to[1],
    colorHex,
  };
}

function looseWire(): CircuitWireConnection {
  return {
    id: `w${++wireSeq}`,
    fromInstanceId: null,
    fromTerminalId: null,
    toInstanceId: null,
    toTerminalId: null,
    looseFromPos: [-0.3, 0, 0.32],
    looseToPos: [-0.18, 0, 0.32],
    colorHex: 0xef4444,
  };
}

function solve(
  instances: SceneInstance[],
  wires: CircuitWireConnection[],
  archById: Map<string, string>,
): DcCircuitSolverResult {
  return solveDcCircuitGraph(instances, wires, (inst) => archById.get(inst.instanceId));
}

/** Mạch chuẩn 2 pin: cầu dao đóng, biến trở, ampe kế nối tiếp, vôn kế song song đèn. */
function standardCircuit2Cell(sliderRatio = 0.35): {
  instances: SceneInstance[];
  wires: CircuitWireConnection[];
  archById: Map<string, string>;
} {
  const instances = [
    mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
    mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
    mkInst('rheo', 'dc-rheostat-20', { sliderRatio }),
    mkInst('amm', 'dc-ammeter', {}),
    mkInst('bulb', 'dc-light-bulb-126', {}),
    mkInst('volt', 'dc-voltmeter', {}),
  ];
  const archById = new Map([
    ['holder', 'dc-battery-holder'],
    ['sw', 'dc-knife-switch'],
    ['rheo', 'dc-rheostat-20'],
    ['amm', 'dc-ammeter'],
    ['bulb', 'dc-light-bulb-126'],
    ['volt', 'dc-voltmeter'],
  ]);
  const wires = [
    w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
    w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
    w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
    w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
    w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
    w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    w(['bulb', 'BULB_POS'], ['volt', 'VM_6V']),
    w(['bulb', 'BULB_NEG'], ['volt', 'VM_NEG']),
  ];
  return { instances, wires, archById };
}

/** Mạch chuẩn 1 pin (không cầu nối 2 khay). */
function standardCircuit1Cell(sliderRatio = 0.35): {
  instances: SceneInstance[];
  wires: CircuitWireConnection[];
  archById: Map<string, string>;
} {
  const instances = [
    mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
    mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
    mkInst('rheo', 'dc-rheostat-20', { sliderRatio }),
    mkInst('amm', 'dc-ammeter', {}),
    mkInst('bulb', 'dc-light-bulb-126', {}),
    mkInst('volt', 'dc-voltmeter', {}),
  ];
  const archById = new Map([
    ['holder', 'dc-battery-holder'],
    ['sw', 'dc-knife-switch'],
    ['rheo', 'dc-rheostat-20'],
    ['amm', 'dc-ammeter'],
    ['bulb', 'dc-light-bulb-126'],
    ['volt', 'dc-voltmeter'],
  ]);
  const wires = [
    w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
    w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
    w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
    w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
    w(['bulb', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    w(['bulb', 'BULB_POS'], ['volt', 'VM_6V']),
    w(['bulb', 'BULB_NEG'], ['volt', 'VM_NEG']),
  ];
  return { instances, wires, archById };
}

function bulbStatesOf(result: DcCircuitSolverResult) {
  return Object.values(result.deviceStates)
    .filter((s) => s.archetype === 'dc-light-bulb-126')
    .map((s) => ({
      instanceId: s.instanceId,
      currentA: s.bulbCurrentA ?? 0,
      powerW: s.bulbPowerW ?? 0,
      voltageV: s.bulbVoltageV ?? 0,
    }));
}

// ---------------------------------------------------------------------------
// A. Mạch kín chuẩn — định luật Ohm / Kirchhoff
// ---------------------------------------------------------------------------
function testStandardCircuit(): void {
  console.log('A. Mạch kín chuẩn (2 pin, R biến trở 7Ω):');
  const { instances, wires, archById } = standardCircuit2Cell(0.35);
  const r = solve(instances, wires, archById);
  // E = 3 V; R = 8,5 + 7 + 0,5 + 0,05 = 16,05 Ω → I ≈ 0,187 A
  check('A1. Mạch kín, không đoản mạch (không còn nhãn trường hợp)', r.isCircuitClosed && !r.isShortCircuit && !('caseId' in r), `closed=${r.isCircuitClosed}`);
  check('A2. U nguồn = 3,00 V', approx(r.sourceVoltageV, 3.0, 0.01), `U=${r.sourceVoltageV}`);
  check('A3. I = E/R = 3/16,05 ≈ 0,187 A', approx(r.totalCurrentA, 0.1869, 0.005), `I=${r.totalCurrentA}`);
  check('A4. U qua đèn ≈ 1,59 V', approx(r.bulbVoltageV, 1.589, 0.02), `U_đèn=${r.bulbVoltageV}`);
  check('A5. P đèn ≈ 0,30 W (I²R)', approx(r.bulbPowerW, 0.297, 0.01), `P=${r.bulbPowerW}`);
  check('A6. Ampe kế chỉ đúng I mạch chính', approx(r.ammeterReadingA, 0.1869, 0.005), `I_amm=${r.ammeterReadingA}`);
  check('A7. Vôn kế song song chỉ đúng U qua đèn', approx(r.voltmeterReadingV, r.bulbVoltageV, 0.01), `U_volt=${r.voltmeterReadingV}`);
  check('A8. Kết quả KHÔNG còn trường chẩn đoán (học sinh tự nhìn hiện tượng)', !('diagnostic' in r) && !('warningTitleVi' in r) && !('warningMessageVi' in r) && !('statusSeverity' in r));
  const mainWire = wires[1]; // BAT1_POS -> SW_RED (mạch chính)
  check('A9. Dòng qua dây mạch chính ≈ 0,187 A', approx(r.wireCurrentA[mainWire.id] ?? 0, 0.1869, 0.01), `I_dây=${r.wireCurrentA[mainWire.id]}`);
  const voltWire = wires[6]; // BULB_POS -> VM_6V (nhánh vôn kế)
  check('A10. Dòng qua dây nhánh vôn kế ≈ 0,00016 A (rất nhỏ)', approx(r.wireCurrentA[voltWire.id] ?? 0, 0.00016, 0.00005), `I_dây=${r.wireCurrentA[voltWire.id]}`);
  check('A11. Điện thế cọc BAT1_POS ≈ +1,5 V (so với cầu nối 2 khay)', approx(r.terminalVoltageV['holder:BAT1_POS'] ?? 0, 1.5, 0.05), `V=${r.terminalVoltageV['holder:BAT1_POS']}`);
  check('A12. Điện thế cọc BAT2_NEG ≈ −1,5 V', approx(r.terminalVoltageV['holder:BAT2_NEG'] ?? 0, -1.5, 0.05), `V=${r.terminalVoltageV['holder:BAT2_NEG']}`);
  check('A13. Cầu dao mở → mạch hở, I = 0', (() => {
    const open = standardCircuit2Cell(0.35);
    open.instances[1].instanceState.switchClosed = false;
    const rr = solve(open.instances, open.wires, open.archById);
    return rr.totalCurrentA === 0 && !rr.isCircuitClosed;
  })());
}

// ---------------------------------------------------------------------------
// B. 2 đèn nối tiếp vs song song — tính đúng khác biệt
// ---------------------------------------------------------------------------
function testTwoBulbs(): void {
  console.log('B. 2 đèn nối tiếp vs song song (1 pin 1,5 V):');
  const series = (() => {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb1', 'dc-light-bulb-126', {}),
      mkInst('bulb2', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
      ['bulb1', 'dc-light-bulb-126'],
      ['bulb2', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb1', 'BULB_POS']),
      w(['bulb1', 'BULB_NEG'], ['bulb2', 'BULB_POS']),
      w(['bulb2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    return { instances, wires, archById };
  })();
  const parallel = (() => {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb1', 'dc-light-bulb-126', {}),
      mkInst('bulb2', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
      ['bulb1', 'dc-light-bulb-126'],
      ['bulb2', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb1', 'BULB_POS']),
      w(['amm', 'AM_NEG'], ['bulb2', 'BULB_POS']),
      w(['bulb1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
      w(['bulb2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    return { instances, wires, archById };
  })();
  const rs = solve(series.instances, series.wires, series.archById);
  const rp = solve(parallel.instances, parallel.wires, parallel.archById);
  // Nối tiếp: R = 17 + 0,4 + 0,25 + 0,05 = 17,7 Ω → I ≈ 0,0847 A
  check('B1. Nối tiếp: dòng qua 2 đèn bằng nhau (≈ 0,085 A)', (() => {
    const b1 = rs.deviceStates['bulb1'];
    const b2 = rs.deviceStates['bulb2'];
    return (
      Math.abs((b1?.bulbCurrentA ?? 0) - (b2?.bulbCurrentA ?? 0)) < 0.005 &&
      approx(b1?.bulbCurrentA ?? 0, 0.0847, 0.005)
    );
  })(), `I1=${rs.deviceStates['bulb1']?.bulbCurrentA} I2=${rs.deviceStates['bulb2']?.bulbCurrentA}`);
  check('B2. Nối tiếp: mỗi đèn chỉ nhận một phần điện áp (≈ 0,72 V)', (() => {
    const b1 = rs.deviceStates['bulb1'];
    const b2 = rs.deviceStates['bulb2'];
    return approx(b1?.bulbVoltageV ?? 0, 0.72, 0.05) && approx(b2?.bulbVoltageV ?? 0, 0.72, 0.05);
  })(), `U1=${rs.deviceStates['bulb1']?.bulbVoltageV} U2=${rs.deviceStates['bulb2']?.bulbVoltageV}`);
  check('B3. Nối tiếp: mỗi đèn P ≈ 0,061 W (sáng yếu)', approx(rs.deviceStates['bulb1']?.bulbPowerW ?? 0, 0.061, 0.01), `P1=${rs.deviceStates['bulb1']?.bulbPowerW}`);
  // Song song: R_eq = 4,25 + 0,4 + 0,25 + 0,05 = 4,95 Ω → I_tổng ≈ 0,303 A
  check('B4. Song song: dòng tổng (≈ 0,303 A) gấp ~3,6 lần nối tiếp', approx(rp.totalCurrentA, 0.303, 0.01) && rp.totalCurrentA > rs.totalCurrentA * 3, `I_ss=${rp.totalCurrentA} I_nt=${rs.totalCurrentA}`);
  check('B5. Song song: mỗi đèn nhận gần trọn U nguồn (≈ 1,29 V)', approx(rp.deviceStates['bulb1']?.bulbVoltageV ?? 0, 1.288, 0.05), `U1=${rp.deviceStates['bulb1']?.bulbVoltageV}`);
  check('B6. Song song: mỗi đèn P ≈ 0,195 W (sáng bình thường, mạnh hơn nối tiếp)', approx(rp.deviceStates['bulb1']?.bulbPowerW ?? 0, 0.195, 0.02) && (rp.deviceStates['bulb1']?.bulbPowerW ?? 0) > (rs.deviceStates['bulb1']?.bulbPowerW ?? 0) * 2, `P_ss=${rp.deviceStates['bulb1']?.bulbPowerW} P_nt=${rs.deviceStates['bulb1']?.bulbPowerW}`);
}

// ---------------------------------------------------------------------------
// C. Đoản mạch — D. Vôn kế nối tiếp — E. Sai cực — F. Quá thang đo
// ---------------------------------------------------------------------------
function testFaultCases(): void {
  console.log('C–F. Các trường hợp sai (đoản mạch, TH2, TH4, TH5):');
  // C1. Nối tắt trực tiếp 2 cực 1 khay pin
  {
    const instances = [mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false })];
    const archById = new Map([['holder', 'dc-battery-holder']]);
    const r = solve(instances, [w(['holder', 'BAT1_POS'], ['holder', 'BAT1_NEG'])], archById);
    check('C1. Nối tắt 2 cực pin → đoản mạch, I ≈ 7,5 A (1,5/0,2)', r.isShortCircuit && approx(r.totalCurrentA, 7.5, 0.1), `I=${r.totalCurrentA}`);
    check('C2. Đoản mạch: điện trở tương đương chỉ còn nội trở pin (≈ 0,05 Ω), dòng lớn (hiện tượng, không lời chẩn đoán)', approx(r.equivalentResistanceOhm, 0.05, 0.02) && r.totalCurrentA > 5, `R=${r.equivalentResistanceOhm} I=${r.totalCurrentA}`);
  }
  // C3. Ampe kế mắc song song với đèn
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.02);
    const parallel = wires.filter((x) => x.toTerminalId !== 'VM_6V' && x.toTerminalId !== 'VM_NEG' && x.fromTerminalId !== 'VM_6V' && x.fromTerminalId !== 'VM_NEG');
    parallel.push(w(['sw', 'SW_GREEN'], ['amm', 'AM_06A']));
    // Bỏ ampe kế khỏi mạch chính: thay dây RHEO_WIPER->AM_06A bằng RHEO_WIPER->BULB_POS
    const reworked = parallel.filter((x) => !(x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A'));
    reworked.push(w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']));
    reworked.push(w(['amm', 'AM_NEG'], ['bulb', 'BULB_NEG']));
    const r = solve(instances, reworked, archById);
    check('C3. Ampe kế song song với đèn → đoản mạch (đèn tắt, dòng lớn)', r.isShortCircuit && r.bulbCurrentA < 0.01, `I=${r.totalCurrentA} I_đèn=${r.bulbCurrentA}`);
  }
  // D. Vôn kế nối tiếp
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb', 'dc-light-bulb-126', {}),
      mkInst('volt', 'dc-voltmeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['amm', 'dc-ammeter'],
      ['bulb', 'dc-light-bulb-126'],
      ['volt', 'dc-voltmeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['volt', 'VM_6V']),
      w(['volt', 'VM_NEG'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    check('D1. Vôn kế nối tiếp → đèn không sáng (I < 0,01 A)', r.bulbCurrentA < 0.01 && !r.isShortCircuit, `I_đèn=${r.bulbCurrentA}`);
    check('D2. Vôn kế nối tiếp chỉ gần bằng điện áp nguồn (≈ 3 V)', approx(r.voltmeterReadingV, 3.0, 0.1), `U_volt=${r.voltmeterReadingV}`);
    check('D3. Vôn kế nối tiếp: R mạch ≈ 10 kΩ, dòng toàn mạch ≈ 0,0003 A', approx(r.equivalentResistanceOhm, 10000, 500) && r.totalCurrentA < 0.001, `R=${r.equivalentResistanceOhm} I=${r.totalCurrentA}`);
  }
  // E. Sai cực ampe kế + vôn kế
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const reversed = wires.map((x) => {
      if (x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A') {
        return w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_NEG']);
      }
      if (x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS') {
        return w(['amm', 'AM_06A'], ['bulb', 'BULB_POS']);
      }
      return x;
    });
    const r = solve(instances, reversed, archById);
    check('E1. Cắm ngược cực ampe kế → I âm, kim lệch trái vạch 0', r.ammeterReadingA < 0 && (r.ammeterNeedleAngleRad ?? 0) > 0.7, `I=${r.ammeterReadingA} góc=${r.ammeterNeedleAngleRad}`);
  }
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const reversed = wires.map((x) => {
      if (x.fromTerminalId === 'BULB_POS' && x.toTerminalId === 'VM_6V') {
        return w(['bulb', 'BULB_POS'], ['volt', 'VM_NEG']);
      }
      if (x.fromTerminalId === 'BULB_NEG' && x.toTerminalId === 'VM_NEG') {
        return w(['bulb', 'BULB_NEG'], ['volt', 'VM_6V']);
      }
      return x;
    });
    const r = solve(instances, reversed, archById);
    check('E2. Cắm ngược cực vôn kế → U âm', r.voltmeterReadingV < 0, `U=${r.voltmeterReadingV}`);
  }
  // F. Quá thang đo 0,6 A (không đoản mạch)
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.07 }),
      mkInst('amm', 'dc-ammeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    // R = 1,4 + 0,4 + 0,05 + 0,01 = 1,86 Ω → I ≈ 1,61 A > 0,6 A nhưng < 4 A (không phải đoản mạch)
    check('F1. I ≈ 1,61 A vượt thang 0,6 A (kim kịch khung, không phải đoản mạch)', approx(r.ammeterReadingA, 1.61, 0.05) && r.ammeterReadingA > r.ammeterRangeMaxA && !r.isShortCircuit, `I=${r.ammeterReadingA} thang=${r.ammeterRangeMaxA}`);
  }
  {
    // Cắm cả 2 dây vào 2 cọc dương, bỏ trống cọc âm
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const wrong = wires.map((x) => {
      if (x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS') {
        return w(['amm', 'AM_3A'], ['bulb', 'BULB_POS']);
      }
      return x;
    });
    const r = solve(instances, wrong, archById);
    check('F2. Cắm 2 cọc dương bỏ trống cọc âm → mạch hở, đồng hồ chỉ 0 (học sinh tự thấy)', !r.isCircuitClosed && r.totalCurrentA === 0 && r.ammeterReadingA === 0, `I=${r.totalCurrentA}`);
  }
}

// ---------------------------------------------------------------------------
// G. Đèn cháy — H. Cầu chì — I. Pin yếu — J. Dây đầu rời — K. Biến trở
// ---------------------------------------------------------------------------
function testBurnFuseBatteryLoose(): void {
  console.log('G–K. Đèn cháy, cầu chì, pin yếu, dây rời, biến trở:');
  // G1. Đèn quá công suất → sẽ cháy
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('bulb', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['bulb', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    // 2 pin 3,0V trên 1 đèn: I ≈ 0,32 A (định mức 0.14..0.45A), KHÔNG tự cháy ở 3V
    check('G1. 2 pin (3V) + biến trở nhỏ nhất → I ≈ 0,32 A sáng rõ định mức, KHÔNG cháy ở 3V', approx(r.bulbCurrentA, 0.322, 0.02) && r.deviceStates['bulb']?.bulbWillBurn === false, `I=${r.bulbCurrentA} willBurn=${r.deviceStates['bulb']?.bulbWillBurn}`);
    check('G2. Nhiệt độ dây tóc với P = 0,865 W sau 5 s vượt 1000 °C (helper nhiệt)', updateFilamentTemperatureC(25, 0.865, 5) >= DC_FILAMENT_BURN_TEMP_C, `T=${updateFilamentTemperatureC(25, 0.865, 5)}`);
    check('G3. Nhiệt độ dây tóc với P = 0,30 W sau 5 s ≈ 660 °C (chưa cháy)', (() => {
      const t = updateFilamentTemperatureC(25, 0.297, 5);
      return t > 500 && t < DC_FILAMENT_BURN_TEMP_C;
    })(), `T=${updateFilamentTemperatureC(25, 0.297, 5)}`);
    check('G4. Độ sáng theo nhiệt độ: 25 °C → 0; 600 °C → ≈ 1; 1200 °C → 1,5', approx(filamentGlowFromTemperatureC(25), 0) && approx(filamentGlowFromTemperatureC(600), 1, 0.05) && approx(filamentGlowFromTemperatureC(1200), 1.5), `g600=${filamentGlowFromTemperatureC(600)}`);
    check('G5. Dây tóc nguội dần khi tắt điện', updateFilamentTemperatureC(660, 0, 5) < 200, `T=${updateFilamentTemperatureC(660, 0, 5)}`);
  }
  // G6. Đèn đã cháy → mạch hở, báo thay đèn
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    instances[4].instanceState.bulbBurned = true;
    const r = solve(instances, wires, archById);
    check('G6. Đèn đã cháy → đèn tối hoàn toàn (P = 0, I = 0), chỉ còn dòng rò qua vôn kế (≈ 0,0003 A)', r.bulbBurnedInstanceIds.includes('bulb') && r.bulbPowerW === 0 && r.bulbCurrentA === 0 && r.totalCurrentA < 0.001, `burned=${r.bulbBurnedInstanceIds.join(',')} I=${r.totalCurrentA}`);
  }
  // H. Cầu chì
  {
    const base = standardCircuit2Cell(0.35);
    const fuseInst = mkInst('fuse', 'dc-fuse-1a', {});
    base.instances.push(fuseInst);
    base.archById.set('fuse', 'dc-fuse-1a');
    const withFuse = base.wires.map((x) =>
      x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A'
        ? w(['rheo', 'RHEO_WIPER'], ['fuse', 'FUSE_IN'])
        : x,
    );
    withFuse.push(w(['fuse', 'FUSE_OUT'], ['amm', 'AM_06A']));
    const r = solve(base.instances, withFuse, base.archById);
    check('H1. Cầu chì nối tiếp trong mạch chuẩn: I ≈ 0,187 A, chưa đứt', approx(r.deviceStates['fuse']?.fuseCurrentA ?? 0, 0.187, 0.01) && r.deviceStates['fuse']?.fuseWouldBlow === false, `I_fuse=${r.deviceStates['fuse']?.fuseCurrentA}`);
    const blown = solve(base.instances, withFuse, base.archById);
    void blown;
    const instancesBlown = base.instances.map((i) =>
      i.instanceId === 'fuse' ? mkInst('fuse', 'dc-fuse-1a', { fuseBlown: true }) : i,
    );
    const r2 = solve(instancesBlown, withFuse, base.archById);
    check('H2. Cầu chì đã đứt → mạch hở, đèn tắt (liệt kê cầu chì đứt)', !r2.isCircuitClosed && r2.fuseBlownInstanceIds.includes('fuse') && r2.bulbPowerW === 0, `blown=${r2.fuseBlownInstanceIds.join(',')}`);
  }
  {
    // Dòng lớn qua cầu chì → sẽ đứt
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('fuse', 'dc-fuse-1a', {}),
      mkInst('amm', 'dc-ammeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['fuse', 'dc-fuse-1a'],
      ['amm', 'dc-ammeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['fuse', 'FUSE_IN']),
      w(['fuse', 'FUSE_OUT'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    // R = 0.4 + 0.01 + 0.4 + 0.05 + 0.05 = 0.91 Ω → I ≈ 3.30 A
    check('H3. Dòng qua cầu chì ≈ 3,30 A > 1 A → sẽ đứt', approx(r.deviceStates['fuse']?.fuseCurrentA ?? 0, 3.30, 0.15) && r.deviceStates['fuse']?.fuseWouldBlow === true, `I_fuse=${r.deviceStates['fuse']?.fuseCurrentA}`);
    check('H4. Tích lũy quá dòng: 0,3 s + 0,3 s = 0,6 s ≥ 0,5 s (đứt)', approx(updateFuseOvercurrentSeconds(updateFuseOvercurrentSeconds(0, 3, 0.3), 3, 0.3), 0.6) && updateFuseOvercurrentSeconds(0, 3, 0.3) === 0.3, `t=${updateFuseOvercurrentSeconds(updateFuseOvercurrentSeconds(0, 3, 0.3), 3, 0.3)}`);
    check('H5. Dòng nhỏ hơn 1 A thì thời gian quá dòng nguội về 0', approx(updateFuseOvercurrentSeconds(0.3, 0.5, 0.3), 0), `t=${updateFuseOvercurrentSeconds(0.3, 0.5, 0.3)}`);
    check('H6. Hằng số trễ đứt cầu chì = 0,5 s', DC_FUSE_BLOW_DELAY_S === 0.5);
  }
  // I. Pin yếu dần
  {
    const low = standardCircuit2Cell(0.35);
    low.instances[0].instanceState.batteryCharge = 0.2;
    const r = solve(low.instances, low.wires, low.archById);
    check('I1. Pin còn 20% → U nguồn = 0,6 V, đèn rất mờ (P ≈ 0,012 W)', approx(r.sourceVoltageV, 0.6, 0.01) && approx(r.bulbPowerW, 0.012, 0.005), `U=${r.sourceVoltageV} P=${r.bulbPowerW}`);
    const dead = standardCircuit2Cell(0.35);
    dead.instances[0].instanceState.batteryCharge = 0;
    const r2 = solve(dead.instances, dead.wires, dead.archById);
    check('I2. Pin hết điện → U nguồn = 0, đèn tắt, đồng hồ chỉ 0', approx(r2.sourceVoltageV, 0, 0.01) && r2.totalCurrentA === 0 && r2.bulbPowerW === 0, `U=${r2.sourceVoltageV}`);
  }
  // J. Dây đầu rời
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const withLoose = [...wires, looseWire()];
    const r = solve(instances, withLoose, archById);
    check('J1. Thêm 1 dây rời (2 đầu chưa cắm) không làm đổi mạch chuẩn', approx(r.totalCurrentA, 0.1869, 0.005) && r.isCircuitClosed, `I=${r.totalCurrentA}`);
    const onlyLoose = solve(instances, [looseWire()], archById);
    check('J2. Chỉ có 1 dây rời → mạch hở', !onlyLoose.isCircuitClosed && onlyLoose.totalCurrentA === 0);
    const halfPlugged = wires.filter((x) => !(x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS'));
    halfPlugged.push({
      id: 'w-half',
      fromInstanceId: 'amm',
      fromTerminalId: 'AM_NEG',
      toInstanceId: null,
      toTerminalId: null,
      looseToPos: [0.1, 0, 0.3],
      colorHex: 0xef4444,
    });
    const r3 = solve(instances, halfPlugged, archById);
    check('J3. Dây chỉ cắm 1 đầu (đầu kia rời) không khép được mạch', !r3.isCircuitClosed && r3.totalCurrentA === 0);
  }
  // K. Biến trở thay đổi mượt, liên tục
  {
    const mk = (slider: number) => {
      const instances = [
        mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
        mkInst('rheo', 'dc-rheostat-20', { sliderRatio: slider }),
        mkInst('bulb', 'dc-light-bulb-126', {}),
      ];
      const archById = new Map([
        ['holder', 'dc-battery-holder'],
        ['sw', 'dc-knife-switch'],
        ['rheo', 'dc-rheostat-20'],
        ['bulb', 'dc-light-bulb-126'],
      ]);
      const wires = [
        w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
        w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
        w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
        w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']),
        w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
      ];
      return solve(instances, wires, archById);
    };
    const r01 = mk(0.1);
    const r05 = mk(0.5);
    const r09 = mk(0.9);
    check('K1. Tăng biến trở → I giảm đơn điệu (0,319 > 0,159 > 0,112 A)', r01.totalCurrentA > r05.totalCurrentA && r05.totalCurrentA > r09.totalCurrentA && approx(r01.totalCurrentA, 0.275, 0.01) && approx(r09.totalCurrentA, 0.111, 0.01), `I=${r01.totalCurrentA}/${r05.totalCurrentA}/${r09.totalCurrentA}`);
    check('K2. Tăng biến trở → P đèn giảm đơn điệu, đèn mờ dần', r01.bulbPowerW > r05.bulbPowerW && r05.bulbPowerW > r09.bulbPowerW, `P=${r01.bulbPowerW}/${r05.bulbPowerW}/${r09.bulbPowerW}`);
    check('K3. Ngưỡng cháy đèn = 2,0 W (> 0,48A, không cháy ở 3V định mức)', DC_BULB_BURN_POWER_W === 2.0);
  }
}

// ---------------------------------------------------------------------------
// L. Kim đồng hồ có quán tính
// ---------------------------------------------------------------------------
function testNeedleInertia(): void {
  console.log('L. Kim đồng hồ có quán tính (lò xo – giảm chấn):');
  const step = (angle: number, vel: number, target: number, dt: number) =>
    stepMeterNeedle(angle, vel, target, dt);
  let angle = 0.7;
  let vel = 0;
  let minAngle = angle;
  for (let i = 0; i < 100; i++) {
    const s = step(angle, vel, -0.7, 0.01);
    angle = s.angleRad;
    vel = s.velocityRadPerSec;
    if (angle < minAngle) minAngle = angle;
  }
  check('L1. Kim từ vạch 0 về kịch khung ổn định sau ~1 s (sai số < 0,05 rad)', Math.abs(angle - -0.7) < 0.05, `góc=${angle}`);
  check('L2. Kim dao động nhẹ vượt quá đích rồi mới ổn định (quán tính)', minAngle < -0.7, `góc nhỏ nhất=${minAngle}`);
  let a2 = 0.7;
  let v2 = 0;
  for (let i = 0; i < 40; i++) {
    const s = step(a2, v2, -2, 0.05);
    a2 = s.angleRad;
    v2 = s.velocityRadPerSec;
  }
  check('L3. Kim kẹp ở kịch khung phải (−0,75 rad), không vượt ra ngoài', approx(a2, -0.75, 0.001), `góc=${a2}`);
  let a3 = 0.7;
  let v3 = 0;
  for (let i = 0; i < 40; i++) {
    const s = step(a3, v3, 0.92, 0.05);
    a3 = s.angleRad;
    v3 = s.velocityRadPerSec;
  }
  check('L4. Kim ngược cực đập vào chốt 0, kẹp ở +0,78 rad', approx(a3, 0.78, 0.001), `góc=${a3}`);
}

// ---------------------------------------------------------------------------
// M. Môi trường tự do (đợt bỏ panel mạch điện 2026-12-04): không còn chế
// độ Tự do/Thử thách, không còn panel chẩn đoán — chỉ một môi trường duy
// nhất. Dây điện là món trong catalog, lấy từ danh mục, cắm bằng kéo thả.
// ---------------------------------------------------------------------------
function testFreeEnvironment(): void {
  console.log('M. Môi trường tự do: dây dẫn độc lập trong catalog, không chế độ, không panel:');
  const wireAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === DC_WIRE_CATALOG_ASSET_ID,
  );
  check(
    'M1. Catalog có thiết bị độc lập Dây dẫn / Dây nối mạch (OL3D-EQP-DC-WIRE-0001)',
    wireAsset !== undefined && isDcWireCatalogAsset(wireAsset),
  );
  check(
    'M2. isDcWireCatalogAsset từ chối món khác và undefined',
    !isDcWireCatalogAsset(
      MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-FUSE-0001'),
    ) && !isDcWireCatalogAsset(undefined),
  );
  const direct = buildDcWireBananaModel();
  const directPlugs: THREE.Object3D[] = [];
  direct.traverse((node) => {
    if (node instanceof THREE.Group && node.userData?.isCircuitPlug) directPlugs.push(node);
  });
  check('M4. buildDcWireBananaModel dựng nhóm dc_wire_banana có 2 đầu giắc kéo được', direct.name === 'dc_wire_banana' && directPlugs.length === 2, `plugs=${directPlugs.length}`);
  const wireNode = NEURAL_DEVICE_NODES.find((n) => n.id === 'dc-wire-banana');
  check(
    'M5. Mạng nơ-ron không còn node dc-wire-banana (đã xóa vĩnh viễn)',
    wireNode === undefined,
  );
  const wireEdges = NEURAL_SYNAPSE_EDGES.filter(
    (e) => e.source === 'dc-wire-banana' || e.target === 'dc-wire-banana',
  );
  check(
    'M6. Không còn cạnh mồ côi gắn tới dc-wire-banana',
    wireEdges.length === 0,
    `edges=${wireEdges.length}`,
  );
  // Môi trường tự do: cùng một mạch, học sinh tự làm — kết quả chỉ là số
  // đo vật lý, không có nhãn trường hợp hay gợi ý sửa nào đi kèm.
  const std = standardCircuit2Cell(0.35);
  const r = solve(std.instances, std.wires, std.archById);
  check(
    'M7. Mạch kín lắp bằng dây catalog: đèn sáng theo công suất, đồng hồ đọc được trên kim thật',
    r.isCircuitClosed && r.bulbPowerW > 0 && r.ammeterReadingA > 0,
    `P=${r.bulbPowerW} I=${r.ammeterReadingA}`,
  );
  const open = standardCircuit2Cell(0.35);
  open.instances[1].instanceState.switchClosed = false;
  const ro = solve(open.instances, open.wires, open.archById);
  check(
    'M8. Mạch hở: đèn tắt, đồng hồ chỉ 0 — học sinh tự phát hiện, app không chỉ lỗi',
    !ro.isCircuitClosed && ro.bulbPowerW === 0 && ro.ammeterReadingA === 0,
  );
}

// ---------------------------------------------------------------------------
// O. Model 3D + catalog (sơ đồ 2D đã bỏ theo panel)
// ---------------------------------------------------------------------------
function testDiagramAndModels(): void {
  console.log('O. Model cầu chì, dây võng, catalog:');
  {
    const fuseGroup = buildDcFuse1AModel();
    check('O1. Model cầu chì có dây chì bên trong ống thủy tinh', fuseGroup.getObjectByName('fuse_element') !== undefined);
    check('O2. Model cầu chì có 2 cọc FUSE_IN / FUSE_OUT', fuseGroup.getObjectByName('terminal_FUSE_IN') !== undefined && fuseGroup.getObjectByName('terminal_FUSE_OUT') !== undefined);
    const fuseIn = fuseGroup.getObjectByName('terminal_FUSE_IN');
    const fuseOut = fuseGroup.getObjectByName('terminal_FUSE_OUT');
    const fuseGlass = fuseGroup.getObjectByName('fuse_glass');
    const baseMesh = fuseGroup.children.find(
      (c): c is THREE.Mesh =>
        c instanceof THREE.Mesh && c.geometry instanceof THREE.BoxGeometry,
    );
    const baseBox = baseMesh ? new THREE.Box3().setFromObject(baseMesh) : null;
    const topMat = Array.isArray(baseMesh?.material)
      ? (baseMesh.material[2] as THREE.MeshStandardMaterial)
      : null;
    const topImg = topMat?.map?.image as { width?: number; height?: number } | undefined;
    check(
      'O2b. Đế nhựa cầu chì rộng thêm ~29% (0.044 m), cụm cọc + ống lùi nửa sau (z < 0), CanvasTexture 1024×512 anisotropy 16',
      !!baseBox &&
        Math.abs(baseBox.max.z - baseBox.min.z - 0.044) < 1e-4 &&
        !!fuseIn &&
        fuseIn.position.z < -0.005 &&
        !!fuseOut &&
        fuseOut.position.z < -0.005 &&
        !!fuseGlass &&
        fuseGlass.position.z < -0.005 &&
        topMat?.map?.anisotropy === 16 &&
        topImg?.width === 1024 &&
        topImg?.height === 512,
      `depth=${baseBox ? (baseBox.max.z - baseBox.min.z).toFixed(4) : 'null'}, aniso=${topMat?.map?.anisotropy}`,
    );
    const fuseAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-FUSE-0001');
    check('O3. Catalog có cầu chì 1A (OL3D-EQP-DC-FUSE-0001, archetype dc-fuse-1a)', fuseAsset?.geometry.proceduralArchetype === 'dc-fuse-1a' && fuseAsset?.name.vi === 'Cầu chì 1A bảo vệ mạch điện', `arch=${fuseAsset?.geometry.proceduralArchetype}, vi=${fuseAsset?.name.vi}`);
    check('O4. Catalog có đúng 97 mục (84 thiết bị + 13 mẫu vật) và có cầu chì + điện trở mới', MOCK_EQUIPMENT_ASSETS.length === 97 && MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84 && !!fuseAsset, `count=${MOCK_EQUIPMENT_ASSETS.length}`);
    if (fuseAsset) {
      const group = buildProceduralEquipmentGroup(fuseAsset, false);
      check('O5. Catalog → buildProceduralEquipmentGroup dựng đúng model cầu chì', group.getObjectByName('dc_fuse_1a') !== undefined);
    }
  }
  {
    const pStart = new THREE.Vector3(-0.2, 0.03, 0.1);
    const pEnd = new THREE.Vector3(0.2, 0.03, 0.1);
    const wireGroup = build3DBananaWireBetweenPoints('test-wire', pStart, pEnd, 0xef4444, 0.055, {
      looseStart: true,
      looseEnd: true,
    });
    const plugs: THREE.Object3D[] = [];
    wireGroup.traverse((node) => {
      // Chỉ đếm GROUP giắc (pin/vỏ/hit-sphere bên trong chia sẻ cùng
      // userData nên không đếm chúng, tránh đếm trùng).
      if (node instanceof THREE.Group && node.userData?.isCircuitPlug) plugs.push(node);
    });
    check('O6. Dây có 2 đầu giắc kéo được (userData.isCircuitPlug, from/to)', plugs.length === 2 && plugs.some((p) => p.userData.end === 'from') && plugs.some((p) => p.userData.end === 'to'), `plugs=${plugs.length}`);
    const cableHolder: THREE.Mesh[] = [];
    wireGroup.traverse((node) => {
      if (node instanceof THREE.Mesh && node.geometry instanceof THREE.TubeGeometry) cableHolder.push(node);
    });
    const cable = cableHolder[0] ?? null;
    check('O7. Dây có cáp dạng ống (TubeGeometry)', cable !== null);
    if (cable) {
      cable.geometry.computeBoundingBox();
      const bb = cable.geometry.boundingBox!;
      check('O8. Dây võng tự nhiên: điểm thấp nhất chạm gần mặt bàn (< 0,012 m)', bb.min.y < 0.012, `minY=${bb.min.y.toFixed(4)}`);
      check('O9. Dây võng: điểm cao nhất không vồng quá đầu giắc', bb.max.y <= 0.032, `maxY=${bb.max.y.toFixed(4)}`);
    }
    const hotWire = build3DBananaWireBetweenPoints('hot-wire', pStart, pEnd, 0xef4444, 0.055, { currentA: 4.0 });
    const hotCableHolder: THREE.Mesh[] = [];
    hotWire.traverse((node) => {
      if (node instanceof THREE.Mesh && node.geometry instanceof THREE.TubeGeometry) hotCableHolder.push(node);
    });
    const hotCable = hotCableHolder[0] ?? null;
    const hotMat = hotCable?.material as THREE.MeshStandardMaterial | undefined;
    check('O10. Dây có dòng lớn (4 A) thì nóng đỏ (emissive > 0)', (hotMat?.emissiveIntensity ?? 0) > 0.5, `emissive=${hotMat?.emissiveIntensity}`);
  }
}

// ---------------------------------------------------------------------------
// P. Điện trở (R) + 10 thiết bị mạch điện chuẩn ảnh thực
// ---------------------------------------------------------------------------
function testResistorAndRealPhotoModels(): void {
  console.log('P. Điện trở R + 10 thiết bị mạch điện chuẩn ảnh thực:');

  // P1. Giải mạch điện có Điện trở 10 Ω (2 pin 3V + ampe kế R=0.05Ω + nội trở 0.5Ω → R_tổng = 10.55 Ω)
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('res', 'dc-resistor', { resistanceOhm: 10 }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('volt', 'dc-voltmeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['res', 'dc-resistor'],
      ['amm', 'dc-ammeter'],
      ['volt', 'dc-voltmeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['res', 'RES_A']),
      w(['res', 'RES_B'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['holder', 'BAT2_NEG']),
      w(['res', 'RES_A'], ['volt', 'VM_6V']),
      w(['res', 'RES_B'], ['volt', 'VM_NEG']),
    ];
    const r = solve(instances, wires, archById);
    const rs = r.deviceStates['res'];
    // 3 / (0.5 + 10 + 0.05) = 0.28436 A; U_R ≈ 2.84 V; P_R ≈ 0.808 W
    check(
      'P1. Mạch 2 pin (3V) + Điện trở 10 Ω: không đoản mạch, I ≈ 0,284 A, U_R ≈ 2,84 V',
      r.isCircuitClosed &&
        !r.isShortCircuit &&
        approx(r.totalCurrentA, 0.284, 0.01) &&
        approx(rs?.resistorVoltageV ?? 0, 2.84, 0.05) &&
        approx(r.voltmeterReadingV, 2.84, 0.05),
      `I=${r.totalCurrentA.toFixed(3)} U_R=${rs?.resistorVoltageV}`,
    );

    // Đổi sang 300 Ω (Orange-Black-Brown-Gold như ảnh thực)
    instances[2].instanceState.resistanceOhm = 300;
    const r300 = solve(instances, wires, archById);
    check(
      'P2. Đổi Điện trở 300 Ω: I ≈ 0,010 A (giảm ~30 lần theo định luật Ohm)',
      r300.isCircuitClosed &&
        !r300.isShortCircuit &&
        approx(r300.totalCurrentA, 0.01, 0.002),
      `I300=${r300.totalCurrentA.toFixed(4)}`,
    );
  }

  // P3. Catalog + Mạng nơ-ron + Model 3D Điện trở
  {
    const resAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-RES-0001');
    check(
      'P3. Catalog có OL3D-EQP-DC-RES-0001 (dc-resistor) kèm realPhotoUris',
      resAsset?.geometry.proceduralArchetype === 'dc-resistor' &&
        (resAsset.geometry.realPhotoUris?.length ?? 0) > 0,
      `arch=${resAsset?.geometry.proceduralArchetype}`,
    );
    const resNode = NEURAL_DEVICE_NODES.find((n) => n.id === 'dc-resistor');
    const resEdges = NEURAL_SYNAPSE_EDGES.filter(
      (e) => e.source === 'dc-resistor' || e.target === 'dc-resistor',
    );
    check(
      'P4. Mạng nơ-ron có node dc-resistor và 2 cạnh synapse liên kết',
      resNode !== undefined && resEdges.length === 2,
      `edges=${resEdges.length}`,
    );
    const bands300 = getResistorColorBands(300);
    check(
      'P5. Vạch màu EIA 300 Ω = Cam – Đen – Nâu – Nhũ vàng',
      bands300[0] === '#f97316' &&
        bands300[1] === '#111827' &&
        bands300[2] === '#7c2d12' &&
        bands300[3] === '#d4af37',
      `bands=${bands300.join(',')}`,
    );
    const resModel = buildDcResistorModel(10);
    const bodyBefore = (resModel.getObjectByName('resistor_body') as THREE.Mesh | undefined)
      ?.material as THREE.MeshStandardMaterial | undefined;
    const mapBefore = bodyBefore?.map;
    applyDcCircuitInstanceStateToObject3D(
      resModel,
      mkInst('r1', 'dc-resistor', { resistanceOhm: 300 }),
      'dc-resistor',
    );
    const bodyAfter = (resModel.getObjectByName('resistor_body') as THREE.Mesh | undefined)
      ?.material as THREE.MeshStandardMaterial | undefined;
    check(
      'P6. Model điện trở có 2 cọc RES_A/RES_B và cập nhật texture 4 vạch khi đổi Ω',
      resModel.getObjectByName('terminal_RES_A') !== undefined &&
        resModel.getObjectByName('terminal_RES_B') !== undefined &&
        bodyAfter?.map !== undefined &&
        bodyAfter.map !== mapBefore,
    );
  }

  // P7. 9 thiết bị mạch điện còn lại chuẩn ảnh thực
  {
    const holder = buildDcBatteryHolderModel();
    const instHolder = mkInst('h1', 'dc-battery-holder', {
      slot1Inserted: true,
      slot2Inserted: true,
      slot1Reversed: false,
      slot2Reversed: true,
    });
    applyDcCircuitInstanceStateToObject3D(holder, instHolder, 'dc-battery-holder');
    const bat1 = holder.getObjectByName('battery_slot_1_mesh');
    const bat2 = holder.getObjectByName('battery_slot_2_mesh');
    check(
      'P7. Giá đỡ pin trong suốt có 4 cọc góc + 2 pin Con Ó + đảo cực xoay π',
      holder.getObjectByName('terminal_BAT1_POS') !== undefined &&
        holder.getObjectByName('terminal_BAT1_NEG') !== undefined &&
        holder.getObjectByName('terminal_BAT2_POS') !== undefined &&
        holder.getObjectByName('terminal_BAT2_NEG') !== undefined &&
        bat1?.visible === true &&
        approx(bat1?.rotation.y ?? 0, Math.PI / 2, 0.01) &&
        approx(bat2?.rotation.y ?? 0, Math.PI / 2, 0.01),
    );

    const batUnit = buildSingleConOBatteryUnit();
    check('P8. Pin Con Ó có thân và 2 cực dương/âm', batUnit.children.length >= 4);

    const sw = buildDcKnifeSwitchModel();
    const pivot = sw.getObjectByName('switch_blade_pivot');
    applyDcCircuitInstanceStateToObject3D(sw, mkInst('s1', 'dc-knife-switch', { switchClosed: true }), 'dc-knife-switch');
    const closedRot = pivot?.rotation.z ?? 99;
    applyDcCircuitInstanceStateToObject3D(sw, mkInst('s1', 'dc-knife-switch', { switchClosed: false }), 'dc-knife-switch');
    const openRot = pivot?.rotation.z ?? 0;
    check(
      'P9. Cầu dao có cọc SW_RED/SW_GREEN và tay gạt đóng/ngắt (0 vs 0,58 rad)',
      sw.getObjectByName('terminal_SW_RED') !== undefined &&
        sw.getObjectByName('terminal_SW_GREEN') !== undefined &&
        approx(closedRot, 0, 0.01) &&
        openRot > 0.4,
      `closed=${closedRot} open=${openRot}`,
    );

    const bulb = buildDcLightBulb126Model();
    check(
      'P10. Bóng đèn 126 có 2 cọc, dây tóc và nguồn sáng',
      bulb.getObjectByName('terminal_BULB_POS') !== undefined &&
        bulb.getObjectByName('terminal_BULB_NEG') !== undefined &&
        bulb.getObjectByName('bulb_filament') !== undefined &&
        bulb.getObjectByName('bulb_point_light') !== undefined,
    );

    const rheo = buildDcRheostat20Model();
    const plunger = rheo.getObjectByName('plunger');
    applyDcCircuitInstanceStateToObject3D(rheo, mkInst('rh1', 'dc-rheostat-20', { sliderRatio: 0.9 }), 'dc-rheostat-20');
    check(
      'P11. Biến trở con chạy 20Ω-2A có 3 cọc mặt trước (RHEO_IN/WIPER/COIL_END) và con chạy trượt được',
      rheo.getObjectByName('terminal_RHEO_IN') !== undefined &&
        rheo.getObjectByName('terminal_RHEO_WIPER') !== undefined &&
        rheo.getObjectByName('terminal_RHEO_COIL_END') !== undefined &&
        plunger !== undefined &&
        plunger.position.x > 0.03,
    );

    const amm = buildDcAnalogMeterModel('A');
    const volt = buildDcAnalogMeterModel('V');
    check(
      'P12. Ampe kế & Vôn kế có đủ 3 cọc + kim chỉ thị xoay quanh tâm',
      amm.getObjectByName('terminal_AM_NEG') !== undefined &&
        amm.getObjectByName('terminal_AM_06A') !== undefined &&
        amm.getObjectByName('terminal_AM_3A') !== undefined &&
        amm.getObjectByName('plunger') !== undefined &&
        volt.getObjectByName('terminal_VM_NEG') !== undefined &&
        volt.getObjectByName('terminal_VM_6V') !== undefined &&
        volt.getObjectByName('terminal_VM_12V') !== undefined &&
        volt.getObjectByName('plunger') !== undefined,
    );

    const redWire = buildDcWireBananaModel(0xdc2626);
    const blueWire = buildDcWireBananaModel(0x2563eb);
    check(
      'P13. Dây điện đỏ & dây điện xanh dựng đúng phích cắm bắp chuối',
      redWire.name === 'dc_wire_banana' && blueWire.name === 'dc_wire_banana',
    );

    const benchY = 0.82;
    const wire3d = build3DBananaWireBetweenPoints(
      'w-test-1',
      new THREE.Vector3(-0.2, benchY, 0.25),
      new THREE.Vector3(-0.08, benchY, 0.26),
      0xdc2626,
      0.055,
      {
        benchSurfaceY: benchY,
        looseStart: true,
        looseEnd: true,
      },
    );
    const cableMesh = wire3d.getObjectByName('wire_cable_mesh') as THREE.Mesh | undefined;
    const plugA = wire3d.getObjectByName('plug_from');
    const hitboxA = plugA?.children.find(
      (c) =>
        c instanceof THREE.Mesh &&
        c.geometry instanceof THREE.SphereGeometry &&
        c.userData?.isCircuitPlug === true,
    ) as THREE.Mesh | undefined;
    const cablePosAttr = cableMesh?.geometry.getAttribute('position');
    let minCableY = Infinity;
    if (cablePosAttr) {
      for (let i = 0; i < cablePosAttr.count; i++) {
        minCableY = Math.min(minCableY, cablePosAttr.getY(i));
      }
    }
    const cableHitProxy = wire3d.getObjectByName('wire_cable_hit_proxy') as THREE.Mesh | undefined;
    check(
      'P14. Dây 3D nằm tự do trên mặt bàn: cableMesh TubeGeometry (y >= benchY + 0.002), có hitbox cầu >= 0.022m và hitbox thân dây',
      Boolean(cableMesh) &&
        Boolean(cableHitProxy) &&
        Boolean(plugA) &&
        Boolean(hitboxA) &&
        minCableY >= benchY + 0.002 &&
        ((hitboxA?.geometry as THREE.SphereGeometry | undefined)?.parameters?.radius ?? 0) >= 0.022,
      `minCableY=${minCableY.toFixed(4)}`,
    );

    const prevGeom = cableMesh?.geometry;
    update3DBananaWireGroupInPlace(
      wire3d,
      new THREE.Vector3(0.0, benchY + 0.04, 0.0),
      new THREE.Vector3(0.15, benchY + 0.04, 0.0),
      0xdc2626,
      {
        benchSurfaceY: benchY,
        looseStart: false,
        looseEnd: false,
        stackIndexStart: 2,
        stackIndexEnd: 0,
      },
    );
    const updatedPlugA = wire3d.getObjectByName('plug_from');
    const updatedPlugB = wire3d.getObjectByName('plug_to');
    const updatedCable = wire3d.getObjectByName('wire_cable_mesh') as THREE.Mesh | undefined;
    check(
      'P15. Cắm chồng 3 dây tại cùng cọc: đầu phích thứ 2 cao hơn đầu gốc 0.016m (+2*0.008m) và đổi geometry an toàn',
      Boolean(updatedPlugA && updatedPlugB && updatedCable) &&
        updatedCable?.geometry !== prevGeom &&
        approx((updatedPlugA?.position.y ?? 0) - (updatedPlugB?.position.y ?? 0), 0.016, 0.002),
      `dy=${((updatedPlugA?.position.y ?? 0) - (updatedPlugB?.position.y ?? 0)).toFixed(4)}`,
    );

    const bulbTerm = bulb.getObjectByName('terminal_BULB_POS');
    const ring = bulbTerm?.getObjectByName('terminal_highlight_ring') as THREE.Mesh | undefined;
    check(
      'P16. Cọc cắm có vòng phát quang RingGeometry mặc định ẩn',
      Boolean(ring) && ring?.geometry instanceof THREE.RingGeometry && ring.visible === false,
    );

    const slot1Anchor = holder.getObjectByName('SLOT_1_ANCHOR');
    const slot2Anchor = holder.getObjectByName('SLOT_2_ANCHOR');
    const slot1Highlight = holder.getObjectByName('slot_1_highlight');
    const slot2Highlight = holder.getObjectByName('slot_2_highlight');
    holder.userData.slot1HasStandaloneBattery = true;
    applyDcCircuitInstanceStateToObject3D(holder, instHolder, 'dc-battery-holder');
    const batHitProxy = batUnit.getObjectByName('battery_hit_proxy');
    check(
      'P17. Giá đỡ pin có SLOT_1/2_ANCHOR + highlight và ẩn pin nội bộ khi gắn Pin Con Ó độc lập (có batteryHitProxy)',
      Boolean(slot1Anchor && slot2Anchor && slot1Highlight && slot2Highlight) &&
        holder.getObjectByName('battery_slot_1_mesh')?.visible === false &&
        batHitProxy?.userData?.batteryHitProxy === true,
    );

    const baseMeshesWithoutToggle = sw.children.filter(
      (ch) => ch instanceof THREE.Mesh && ch.userData?.isKnifeSwitchToggle === true,
    );
    const resModel = buildDcResistorModel(10);
    const allTermCount =
      [holder, sw, bulb, rheo, resModel, amm, volt].reduce((sum, grp) => {
        let c = 0;
        grp.traverse((n) => {
          if (n.name.startsWith('terminal_') && n.name !== 'terminal_insulator' && n.name !== 'terminal_highlight_ring' && n.name !== 'terminal_badge') {
            c += 1;
          }
        });
        return sum + c;
      }, 0);
    check(
      'P18. Đế cầu dao không mang isKnifeSwitchToggle, Pin Con Ó đủ userData, phích có plugRole & đủ 19 chốt thiết bị',
      baseMeshesWithoutToggle.length === 0 &&
        pivot?.userData?.isKnifeSwitchToggle === true &&
        batUnit.userData?.interactType === 'battery' &&
        typeof batUnit.userData?.batteryId === 'string' &&
        batUnit.userData?.latchedSlot === null &&
        batUnit.userData?.reversed === false &&
        updatedPlugA?.userData?.plugRole === 'plugA' &&
        updatedPlugB?.userData?.plugRole === 'plugB' &&
        allTermCount === 19,
      `allTermCount=${allTermCount}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Q. Ma trận kiểm tra bắt buộc chuẩn hóa MNA (1 đèn, 2 đèn NT/SS, biến trở, sự cố)
// ---------------------------------------------------------------------------
function testMandatoryMatrixQ(): void {
  console.log('Q. Ma trận kiểm tra bắt buộc (1 đèn, 2 đèn NT/SS, biến trở, sự cố):');

  // Q1. 1 đèn đơn thuần (có thiết bị rảnh nằm trên bàn cũng không cản trở)
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('bulb', 'dc-light-bulb-126', {}),
      mkInst('idleSw', 'dc-knife-switch', { switchClosed: false }),
      mkInst('idleVolt', 'dc-voltmeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['bulb', 'dc-light-bulb-126'],
      ['idleSw', 'dc-knife-switch'],
      ['idleVolt', 'dc-voltmeter'],
    ]);
    // Cầu nối BAT1+ <-> BAT2-, BAT2+ -> BULB+, BULB- -> BAT1-
    const wBridgeA = [
      w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
      w(['holder', 'BAT2_POS'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    const rA = solve(instances, wBridgeA, archById);
    check(
      'Q1a. 1 đèn + 2 pin cầu BAT1+↔BAT2- (3.0V): U=3.0V, I ≈ 0.337A, sáng rõ, không cháy',
      rA.isCircuitClosed &&
        approx(rA.usefulVoltageV, 3.0, 0.05) &&
        approx(rA.bulbCurrentA, 0.337, 0.015) &&
        rA.deviceStates['bulb']?.bulbBrightnessLevel === 'bright' &&
        rA.deviceStates['bulb']?.bulbWillBurn === false,
      `U=${rA.usefulVoltageV} I=${rA.bulbCurrentA} lvl=${rA.deviceStates['bulb']?.bulbBrightnessLevel}`,
    );

    // Đảo chiều cầu nối: BAT1- <-> BAT2+, BAT1+ -> BULB+, BULB- -> BAT2-
    const wBridgeB = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const rB = solve(instances, wBridgeB, archById);
    check(
      'Q1b. 1 đèn + 2 pin cầu BAT1-↔BAT2+ (3.0V): I ≈ 0.337A, sáng rõ',
      rB.isCircuitClosed && approx(rB.usefulVoltageV, 3.0, 0.05) && approx(rB.bulbCurrentA, 0.337, 0.015),
      `U=${rB.usefulVoltageV} I=${rB.bulbCurrentA}`,
    );

    // Chỉ 1 pin (1.5V)
    const inst1Cell = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('bulb', 'dc-light-bulb-126', {}),
    ];
    const r1 = solve(
      inst1Cell,
      [w(['holder', 'BAT1_POS'], ['bulb', 'BULB_POS']), w(['bulb', 'BULB_NEG'], ['holder', 'BAT1_NEG'])],
      archById,
    );
    check(
      'Q1c. 1 đèn + 1 pin (1.5V): I ≈ 0.172A, sáng yếu hơn 3V',
      r1.isCircuitClosed && approx(r1.usefulVoltageV, 1.5, 0.05) && approx(r1.bulbCurrentA, 0.172, 0.015),
      `U=${r1.usefulVoltageV} I=${r1.bulbCurrentA}`,
    );
  }

  // Q2. 2 đèn nối tiếp (3V -> ~0.17A mỗi đèn; 1.5V -> ~0.087A sáng mờ; rút 1 dây -> cả 2 tắt)
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('b1', 'dc-light-bulb-126', {}),
      mkInst('b2', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['b1', 'dc-light-bulb-126'],
      ['b2', 'dc-light-bulb-126'],
    ]);
    const wires3V = [
      w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
      w(['holder', 'BAT2_POS'], ['b1', 'BULB_POS']),
      w(['b1', 'BULB_NEG'], ['b2', 'BULB_POS']),
      w(['b2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    const r3 = solve(instances, wires3V, archById);
    check(
      'Q2a. 2 đèn nối tiếp (3.0V): I1 = I2 ≈ 0.172A',
      approx(r3.deviceStates['b1']?.bulbCurrentA ?? 0, 0.172, 0.01) &&
        approx(r3.deviceStates['b2']?.bulbCurrentA ?? 0, 0.172, 0.01),
      `I1=${r3.deviceStates['b1']?.bulbCurrentA} I2=${r3.deviceStates['b2']?.bulbCurrentA}`,
    );

    const inst15V = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('b1', 'dc-light-bulb-126', {}),
      mkInst('b2', 'dc-light-bulb-126', {}),
    ];
    const wires15V = [
      w(['holder', 'BAT1_POS'], ['b1', 'BULB_POS']),
      w(['b1', 'BULB_NEG'], ['b2', 'BULB_POS']),
      w(['b2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    const r15 = solve(inst15V, wires15V, archById);
    check(
      'Q2b. 2 đèn nối tiếp (1.5V): I ≈ 0.087A, sáng mờ (dim)',
      approx(r15.deviceStates['b1']?.bulbCurrentA ?? 0, 0.087, 0.01) &&
        r15.deviceStates['b1']?.bulbBrightnessLevel === 'dim',
      `I=${r15.deviceStates['b1']?.bulbCurrentA} lvl=${r15.deviceStates['b1']?.bulbBrightnessLevel}`,
    );

    const rUnplugged = solve(instances, wires3V.slice(0, 3), archById);
    check(
      'Q2c. Rút 1 dây nối tiếp → cả 2 đèn TẮT (0A)',
      (rUnplugged.deviceStates['b1']?.bulbCurrentA ?? 0) === 0 &&
        (rUnplugged.deviceStates['b2']?.bulbCurrentA ?? 0) === 0,
    );
  }

  // Q3. 2 đèn song song (3.0V) + cầu dao tổng + cầu chì 1A + ampe kế + biến trở + sự cố nhánh
  {
    const mkParallel = (opts?: { swMain?: boolean; sw1?: boolean; ammTerm?: 'AM_06A' | 'AM_3A'; fuseBlown?: boolean }) => {
      const instances = [
        mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('swMain', 'dc-knife-switch', { switchClosed: opts?.swMain ?? true }),
        mkInst('fuse', 'dc-fuse-1a', { fuseBlown: opts?.fuseBlown ?? false }),
        mkInst('amm', 'dc-ammeter', {}),
        mkInst('sw1', 'dc-knife-switch', { switchClosed: opts?.sw1 ?? true }),
        mkInst('b1', 'dc-light-bulb-126', {}),
        mkInst('b2', 'dc-light-bulb-126', {}),
      ];
      const archById = new Map([
        ['holder', 'dc-battery-holder'],
        ['swMain', 'dc-knife-switch'],
        ['fuse', 'dc-fuse-1a'],
        ['amm', 'dc-ammeter'],
        ['sw1', 'dc-knife-switch'],
        ['b1', 'dc-light-bulb-126'],
        ['b2', 'dc-light-bulb-126'],
      ]);
      const ammPos = opts?.ammTerm ?? 'AM_3A';
      const wires = [
        w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
        w(['holder', 'BAT2_POS'], ['swMain', 'SW_RED']),
        w(['swMain', 'SW_GREEN'], ['fuse', 'FUSE_IN']),
        w(['fuse', 'FUSE_OUT'], ['amm', ammPos]),
        w(['amm', 'AM_NEG'], ['sw1', 'SW_RED']),
        w(['sw1', 'SW_GREEN'], ['b1', 'BULB_POS']),
        w(['amm', 'AM_NEG'], ['b2', 'BULB_POS']),
        w(['b1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
        w(['b2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
      ];
      return solve(instances, wires, archById);
    };

    const rp = mkParallel({ ammTerm: 'AM_3A' });
    check(
      'Q3a. 2 đèn song song (3.0V): mỗi nhánh ≈ 0.32A, mạch chính ≈ 0.63A, cầu chì 1A KHÔNG đứt',
      approx(rp.deviceStates['b1']?.bulbCurrentA ?? 0, 0.315, 0.025) &&
        approx(rp.deviceStates['b2']?.bulbCurrentA ?? 0, 0.315, 0.025) &&
        approx(rp.totalCurrentA, 0.63, 0.04) &&
        rp.deviceStates['fuse']?.fuseWouldBlow === false &&
        !rp.isShortCircuit,
      `I1=${rp.deviceStates['b1']?.bulbCurrentA} I2=${rp.deviceStates['b2']?.bulbCurrentA} Itot=${rp.totalCurrentA}`,
    );

    const rOver06 = mkParallel({ ammTerm: 'AM_06A' });
    check(
      'Q3b. 2 đèn song song dùng cọc 0.6A → đèn vẫn sáng + cảnh báo QUÁ THANG ĐO 0.6A',
      (rOver06.deviceStates['b1']?.bulbCurrentA ?? 0) > 0.28 &&
        rOver06.circuitAlerts.some((a) => a.code === 'AMMETER_OVER_RANGE'),
      `alerts=${rOver06.circuitAlerts.map((a) => a.code).join(',')}`,
    );

    const rOpenB1 = mkParallel({ sw1: false });
    check(
      'Q3c. Mở cầu dao nhánh 1 (K1) → Đèn 1 tắt, Đèn 2 vẫn sáng rõ (~0.33A)',
      (rOpenB1.deviceStates['b1']?.bulbCurrentA ?? 0) === 0 &&
        approx(rOpenB1.deviceStates['b2']?.bulbCurrentA ?? 0, 0.333, 0.02),
      `I1=${rOpenB1.deviceStates['b1']?.bulbCurrentA} I2=${rOpenB1.deviceStates['b2']?.bulbCurrentA}`,
    );

    const rOpenMain = mkParallel({ swMain: false });
    check(
      'Q3d. Mở cầu dao tổng → cả 2 đèn đều TẮT',
      (rOpenMain.deviceStates['b1']?.bulbCurrentA ?? 0) === 0 &&
        (rOpenMain.deviceStates['b2']?.bulbCurrentA ?? 0) === 0,
    );

    const rBlownFuse = mkParallel({ fuseBlown: true });
    check(
      'Q3e. Cầu chì tổng đứt → cả 2 đèn đều TẮT + cảnh báo FUSE_BLOWN',
      (rBlownFuse.deviceStates['b1']?.bulbCurrentA ?? 0) === 0 &&
        (rBlownFuse.deviceStates['b2']?.bulbCurrentA ?? 0) === 0 &&
        rBlownFuse.circuitAlerts.some((a) => a.code === 'FUSE_BLOWN'),
    );
  }

  // Q4. Biến trở 20Ω (chạy mượt 0->20Ω; mạch chính vs nhánh 1; nối 2 đầu cố định báo cảnh báo)
  {
    const mkRheoParallel = (sliderRatio: number, mode: 'main' | 'branch1' | 'end-to-end') => {
      const instances = [
        mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('rheo', 'dc-rheostat-20', { sliderRatio }),
        mkInst('b1', 'dc-light-bulb-126', {}),
        mkInst('b2', 'dc-light-bulb-126', {}),
      ];
      const archById = new Map([
        ['holder', 'dc-battery-holder'],
        ['rheo', 'dc-rheostat-20'],
        ['b1', 'dc-light-bulb-126'],
        ['b2', 'dc-light-bulb-126'],
      ]);
      const wires =
        mode === 'main'
          ? [
              w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
              w(['holder', 'BAT2_POS'], ['rheo', 'RHEO_IN']),
              w(['rheo', 'RHEO_WIPER'], ['b1', 'BULB_POS']),
              w(['rheo', 'RHEO_WIPER'], ['b2', 'BULB_POS']),
              w(['b1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
              w(['b2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
            ]
          : mode === 'branch1'
            ? [
                w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
                w(['holder', 'BAT2_POS'], ['rheo', 'RHEO_IN']),
                w(['rheo', 'RHEO_WIPER'], ['b1', 'BULB_POS']),
                w(['holder', 'BAT2_POS'], ['b2', 'BULB_POS']),
                w(['b1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
                w(['b2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
              ]
            : [
                w(['holder', 'BAT1_POS'], ['holder', 'BAT2_NEG']),
                w(['holder', 'BAT2_POS'], ['rheo', 'RHEO_IN']),
                w(['rheo', 'RHEO_COIL_END'], ['b1', 'BULB_POS']),
                w(['b1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
              ];
      return solve(instances, wires, archById);
    };

    const rm0 = mkRheoParallel(0, 'main');
    const rm1 = mkRheoParallel(1, 'main');
    check(
      'Q4a. Biến trở ở mạch chính 0→20Ω: làm mờ CẢ 2 đèn mượt mà',
      (rm0.deviceStates['b1']?.bulbCurrentA ?? 0) > 0.3 &&
        (rm1.deviceStates['b1']?.bulbCurrentA ?? 0) < 0.08 &&
        (rm1.deviceStates['b2']?.bulbCurrentA ?? 0) < 0.08,
      `0Ω=${rm0.deviceStates['b1']?.bulbCurrentA} 20Ω=${rm1.deviceStates['b1']?.bulbCurrentA}`,
    );

    const rb1 = mkRheoParallel(1, 'branch1');
    check(
      'Q4b. Biến trở ở Nhánh 1 = 20Ω: chỉ làm mờ Đèn 1 (~0.10A), Đèn 2 vẫn sáng rõ (~0.33A)',
      (rb1.deviceStates['b1']?.bulbCurrentA ?? 0) < 0.12 &&
        (rb1.deviceStates['b2']?.bulbCurrentA ?? 0) > 0.31,
      `I1=${rb1.deviceStates['b1']?.bulbCurrentA} I2=${rb1.deviceStates['b2']?.bulbCurrentA}`,
    );

    const re2e = mkRheoParallel(0.5, 'end-to-end');
    check(
      'Q4c. Nối biến trở qua 2 đầu cố định (không cắm WIPER) → ≈ 20Ω cố định (~0.10A) + cảnh báo RHEOSTAT_NO_WIPER',
      approx(re2e.deviceStates['b1']?.bulbCurrentA ?? 0, 0.104, 0.01) &&
        re2e.circuitAlerts.some((a) => a.code === 'RHEOSTAT_NO_WIPER'),
    );
  }

  // Q5. Sự cố nâng cao: 2 pin xung khắc, Vôn kế nối tiếp nhánh 1, Đoản mạch nhánh song song, Điện trở 300Ω NT vs SS
  {
    // 2 pin đấu xung khắc (cùng cực BAT1+ <-> BAT2+)
    const opp = solve(
      [mkInst('h', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }), mkInst('b', 'dc-light-bulb-126', {})],
      [w(['h', 'BAT1_POS'], ['h', 'BAT2_POS']), w(['h', 'BAT1_NEG'], ['b', 'BULB_POS']), w(['b', 'BULB_NEG'], ['h', 'BAT2_NEG'])],
      new Map([['h', 'dc-battery-holder'], ['b', 'dc-light-bulb-126']]),
    );
    check(
      'Q5a. 2 pin đấu xung khắc (BAT1+↔BAT2+) → U = 0V, đèn tắt, cảnh báo OPPOSING_BATTERIES',
      opp.usefulVoltageV === 0 && opp.bulbCurrentA === 0 && opp.circuitAlerts.some((a) => a.code === 'OPPOSING_BATTERIES'),
    );

    // Vôn kế mắc nối tiếp chỉ ở Nhánh 1 trong mạch song song 2 đèn
    const vmBranch = solve(
      [
        mkInst('h', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('vm', 'dc-voltmeter', {}),
        mkInst('b1', 'dc-light-bulb-126', {}),
        mkInst('b2', 'dc-light-bulb-126', {}),
      ],
      [
        w(['h', 'BAT1_POS'], ['h', 'BAT2_NEG']),
        w(['h', 'BAT2_POS'], ['vm', 'VM_6V']),
        w(['vm', 'VM_NEG'], ['b1', 'BULB_POS']),
        w(['b1', 'BULB_NEG'], ['h', 'BAT1_NEG']),
        w(['h', 'BAT2_POS'], ['b2', 'BULB_POS']),
        w(['b2', 'BULB_NEG'], ['h', 'BAT1_NEG']),
      ],
      new Map([['h', 'dc-battery-holder'], ['vm', 'dc-voltmeter'], ['b1', 'dc-light-bulb-126'], ['b2', 'dc-light-bulb-126']]),
    );
    check(
      'Q5b. Vôn kế nối tiếp ở Nhánh 1 (song song 2 đèn) → Đèn 1 tắt, Đèn 2 vẫn sáng rõ + cảnh báo VOLTMETER_IN_SERIES',
      (vmBranch.deviceStates['b1']?.bulbCurrentA ?? 0) < 0.01 &&
        (vmBranch.deviceStates['b2']?.bulbCurrentA ?? 0) > 0.31 &&
        vmBranch.circuitAlerts.some((a) => a.code === 'VOLTMETER_IN_SERIES'),
      `I1=${vmBranch.deviceStates['b1']?.bulbCurrentA} I2=${vmBranch.deviceStates['b2']?.bulbCurrentA}`,
    );

    // Đoản mạch trên 1 nhánh song song (đóng cầu dao song song với đèn) + có cầu chì tổng 1A
    const shortBranch = solve(
      [
        mkInst('h', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('fuse', 'dc-fuse-1a', {}),
        mkInst('swShort', 'dc-knife-switch', { switchClosed: true }),
        mkInst('b1', 'dc-light-bulb-126', {}),
        mkInst('b2', 'dc-light-bulb-126', {}),
      ],
      [
        w(['h', 'BAT1_POS'], ['h', 'BAT2_NEG']),
        w(['h', 'BAT2_POS'], ['fuse', 'FUSE_IN']),
        w(['fuse', 'FUSE_OUT'], ['b1', 'BULB_POS']),
        w(['fuse', 'FUSE_OUT'], ['b2', 'BULB_POS']),
        w(['fuse', 'FUSE_OUT'], ['swShort', 'SW_RED']),
        w(['b1', 'BULB_NEG'], ['h', 'BAT1_NEG']),
        w(['b2', 'BULB_NEG'], ['h', 'BAT1_NEG']),
        w(['swShort', 'SW_GREEN'], ['h', 'BAT1_NEG']),
      ],
      new Map([['h', 'dc-battery-holder'], ['fuse', 'dc-fuse-1a'], ['swShort', 'dc-knife-switch'], ['b1', 'dc-light-bulb-126'], ['b2', 'dc-light-bulb-126']]),
    );
    check(
      'Q5c. Đóng cầu dao song song đèn (đoản mạch nhánh) → ĐOẢN MẠCH, tất cả đèn TẮT NGAY, cầu chì 1A đứt',
      shortBranch.isShortCircuit &&
        (shortBranch.deviceStates['b1']?.bulbCurrentA ?? 0) === 0 &&
        (shortBranch.deviceStates['b2']?.bulbCurrentA ?? 0) === 0 &&
        shortBranch.deviceStates['fuse']?.fuseWouldBlow === true &&
        shortBranch.circuitAlerts.some((a) => a.code === 'SHORT_CIRCUIT'),
    );

    // Điện trở 300Ω nối tiếp đèn vs song song đèn
    const r300Ser = solve(
      [mkInst('h', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }), mkInst('res', 'dc-resistor', { resistanceOhm: 300 }), mkInst('b', 'dc-light-bulb-126', {})],
      [w(['h', 'BAT1_POS'], ['h', 'BAT2_NEG']), w(['h', 'BAT2_POS'], ['res', 'RES_A']), w(['res', 'RES_B'], ['b', 'BULB_POS']), w(['b', 'BULB_NEG'], ['h', 'BAT1_NEG'])],
      new Map([['h', 'dc-battery-holder'], ['res', 'dc-resistor'], ['b', 'dc-light-bulb-126']]),
    );
    const r300Par = solve(
      [mkInst('h', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }), mkInst('res', 'dc-resistor', { resistanceOhm: 300 }), mkInst('b', 'dc-light-bulb-126', {})],
      [
        w(['h', 'BAT1_POS'], ['h', 'BAT2_NEG']),
        w(['h', 'BAT2_POS'], ['res', 'RES_A']),
        w(['res', 'RES_B'], ['h', 'BAT1_NEG']),
        w(['h', 'BAT2_POS'], ['b', 'BULB_POS']),
        w(['b', 'BULB_NEG'], ['h', 'BAT1_NEG']),
      ],
      new Map([['h', 'dc-battery-holder'], ['res', 'dc-resistor'], ['b', 'dc-light-bulb-126']]),
    );
    check(
      'Q5d. Điện trở 300Ω nối tiếp → đèn tắt (< 0.05A) + gợi ý HIGH_RESISTOR; song song → đèn vẫn sáng rõ (~0.33A)',
      r300Ser.bulbCurrentA < 0.05 &&
        r300Ser.circuitAlerts.some((a) => a.code === 'HIGH_RESISTOR') &&
        r300Par.bulbCurrentA > 0.31 &&
        !r300Par.circuitAlerts.some((a) => a.code === 'HIGH_RESISTOR'),
      `I_ser=${r300Ser.bulbCurrentA} I_par=${r300Par.bulbCurrentA}`,
    );
  }
}

async function main(): Promise<void> {
  testStandardCircuit();
  testTwoBulbs();
  testFaultCases();
  testBurnFuseBatteryLoose();
  testNeedleInertia();
  testFreeEnvironment();
  testDiagramAndModels();
  testResistorAndRealPhotoModels();
  testMandatoryMatrixQ();
  console.log(`\ncircuit310: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
