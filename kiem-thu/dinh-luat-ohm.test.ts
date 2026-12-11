/**
 * Bộ kiểm thử bài thực hành Định luật Ohm (I = U / R) — KHTN 9 (Kết nối tri thức)
 * Chạy bằng: npx tsx kiem-thu/dinh-luat-ohm.test.ts
 */

import * as THREE from 'three';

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
  const fakeCanvas = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy,
    toDataURL: () => '',
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import {
  MOCK_EQUIPMENT_ASSETS,
  MOCK_EXPERIMENTS,
  MOCK_EQUIPMENT_KITS,
} from '../src/du-lieu/danh-muc-dung-cu';
import { NEURAL_DEVICE_NODES } from '../src/nghiep-vu/mang-no-ron';
import {
  OHMS_LAW_AMMETER_INTERNAL_OHM,
  OHMS_LAW_LEAD_WIRE_OHM,
  OHMS_LAW_VOLTMETER_INTERNAL_OHM,
  computeRealisticOhmsLaw,
  solveDcCircuitGraph,
  type CircuitWireConnection,
} from '../src/nghiep-vu/dong-co-giai-mach-dien';
import {
  applyDcCircuitInstanceStateToObject3D,
  buildDcAnalogMeterModel,
  buildDcPowerSupplyModel,
  buildDcResistorModel,
} from '../src/phong-lab-3d/mo-hinh-mach-dien-3d';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

let checks = 0;
let failures = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function approx(a: number, b: number, eps = 1e-4): boolean {
  return Math.abs(a - b) <= eps;
}

function mkInst(
  id: string,
  arch: string,
  state: Record<string, unknown> = {},
): SceneInstance {
  return {
    instanceId: id,
    assetId: `TEST-${arch}`,
    assetVersion: '1.0.0',
    customLabel: arch,
    parentZone: 'bench-main',
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: state as SceneInstance['instanceState'],
  };
}

console.log('\n=== A. BỘ GIẢI VẬT LÝ THỰC TẾ ĐỊNH LUẬT OHM ===');

check(
  'Nội trở chuẩn: r_A = 0.18 Ω, r_dây = 0.24 Ω, R_V = 10000 Ω',
  approx(OHMS_LAW_AMMETER_INTERNAL_OHM, 0.18) &&
    approx(OHMS_LAW_LEAD_WIRE_OHM, 0.24) &&
    approx(OHMS_LAW_VOLTMETER_INTERNAL_OHM, 10000),
);

const snap10v6 = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  rheostatOhm: 0,
  airTemperatureC: 25,
  isSwitchClosed: true,
});

check(
  'Dung sai chế tạo +1.8%: 10 Ω -> R_gốc = 10.18 Ω',
  approx(snap10v6.baseResistorOhm, 10.18, 1e-3),
  `base=${snap10v6.baseResistorOhm}`,
);

check(
  'Tỏa nhiệt Joule làm dây nóng hơn nhiệt độ phòng (ΔT > 0)',
  snap10v6.deltaTJouleK > 0 &&
    snap10v6.wireTempC > 25 &&
    snap10v6.resistorAtTempOhm > snap10v6.baseResistorOhm,
  `wireTempC=${snap10v6.wireTempC}, R(T)=${snap10v6.resistorAtTempOhm}`,
);

for (const r0 of [5, 10, 20]) {
  const testVoltages = r0 === 5 ? [1.5, 2, 4, 6] : [2, 4, 6, 9];
  for (const u of testVoltages) {
    const res = computeRealisticOhmsLaw({
      sourceVoltageV: u,
      nominalResistorOhm: r0,
      rheostatOhm: 0,
      airTemperatureC: 25,
      isSwitchClosed: true,
    });
    const match = res.accuracyMatchPercent ?? 0;
    check(
      `Độ khớp thực tế ~95% tại R₀=${r0}Ω, U=${u}V (nhận ${match}%)`,
      match >= 93.5 && match <= 98.0 && res.measuredCurrentA > 0,
      `U_đo=${res.measuredVoltageV}, I_đo=${res.measuredCurrentA}, R_đo=${res.measuredResistanceOhm}, match=${match}%`,
    );
  }
}

const temp15 = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  rheostatOhm: 0,
  airTemperatureC: 15,
});
const temp25 = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  rheostatOhm: 0,
  airTemperatureC: 25,
});
const temp45 = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  rheostatOhm: 0,
  airTemperatureC: 45,
});
check(
  'Nhiệt độ phòng tăng (15°C -> 25°C -> 45°C) làm R tăng và I giảm',
  temp15.resistorAtTempOhm < temp25.resistorAtTempOhm &&
    temp25.resistorAtTempOhm < temp45.resistorAtTempOhm &&
    temp15.trueAmmeterCurrentA > temp25.trueAmmeterCurrentA &&
    temp25.trueAmmeterCurrentA > temp45.trueAmmeterCurrentA,
  `R=[${temp15.resistorAtTempOhm}, ${temp25.resistorAtTempOhm}, ${temp45.resistorAtTempOhm}]`,
);

const withRheostat = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  rheostatOhm: 10.0,
  airTemperatureC: 25,
});
check(
  'Biến trở con chạy 10Ω nối tiếp làm dòng I giảm xấp xỉ một nửa',
  withRheostat.measuredCurrentA < snap10v6.measuredCurrentA * 0.6 &&
    withRheostat.measuredCurrentA > snap10v6.measuredCurrentA * 0.4,
  `I(0Ω)=${snap10v6.measuredCurrentA}, I(10Ω)=${withRheostat.measuredCurrentA}`,
);

const openSwitch = computeRealisticOhmsLaw({
  sourceVoltageV: 6.0,
  nominalResistorOhm: 10.0,
  isSwitchClosed: false,
});
check(
  'Khi ngắt khóa K: U=0, I=0, R_đo=null',
  openSwitch.measuredVoltageV === 0 &&
    openSwitch.measuredCurrentA === 0 &&
    openSwitch.measuredResistanceOhm === null,
);

console.log('\n=== B. GIẢI MẠCH KÍN 3D VỚI NGUỒN DC + KHÓA K + BIẾN TRỞ + ĐIỆN TRỞ ===');

function buildFullOhmsCircuit(options?: {
  supplyVoltageV?: number;
  psuSwitchClosed?: boolean;
  knifeClosed?: boolean;
  resistanceOhm?: number;
  rheostatOhm?: number;
}) {
  const psu = mkInst('psu', 'dc-power-supply', {
    supplyVoltageV: options?.supplyVoltageV ?? 6.0,
    switchClosed: options?.psuSwitchClosed ?? true,
  });
  const sw = mkInst('sw', 'dc-knife-switch', {
    switchClosed: options?.knifeClosed ?? true,
  });
  const am = mkInst('am', 'dc-ammeter', { ammeterRangeMaxA: 3.0 });
  const res = mkInst('res', 'dc-resistor', {
    resistanceOhm: options?.resistanceOhm ?? 10.0,
  });
  const rheo = mkInst('rheo', 'dc-rheostat-20', {
    rheostatOhm: options?.rheostatOhm ?? 0,
    sliderRatio: (options?.rheostatOhm ?? 0) / 20,
  });
  const vm = mkInst('vm', 'dc-voltmeter', { voltmeterRangeMaxV: 12.0 });

  const wires: CircuitWireConnection[] = [
    { id: 'w1', fromInstanceId: 'psu', fromTerminalId: 'PSU_POS', toInstanceId: 'sw', toTerminalId: 'SW_RED', colorHex: 0xd92626 },
    { id: 'w2', fromInstanceId: 'sw', fromTerminalId: 'SW_GREEN', toInstanceId: 'am', toTerminalId: 'AM_3A', colorHex: 0xd92626 },
    { id: 'w3', fromInstanceId: 'am', fromTerminalId: 'AM_NEG', toInstanceId: 'res', toTerminalId: 'RES_A', colorHex: 0xf59e0b },
    { id: 'w4', fromInstanceId: 'res', fromTerminalId: 'RES_B', toInstanceId: 'rheo', toTerminalId: 'RHEO_IN', colorHex: 0x2563eb },
    { id: 'w5', fromInstanceId: 'rheo', fromTerminalId: 'RHEO_WIPER', toInstanceId: 'psu', toTerminalId: 'PSU_NEG', colorHex: 0x1e293b },
    { id: 'w6', fromInstanceId: 'res', fromTerminalId: 'RES_A', toInstanceId: 'vm', toTerminalId: 'VM_12V', colorHex: 0xd92626 },
    { id: 'w7', fromInstanceId: 'res', fromTerminalId: 'RES_B', toInstanceId: 'vm', toTerminalId: 'VM_NEG', colorHex: 0x1e293b },
  ];

  return { instances: [psu, sw, am, res, rheo, vm], wires };
}

const archOf = (inst: SceneInstance): string => inst.assetId.replace(/^TEST-/, '');

const circuit6V = buildFullOhmsCircuit({ supplyVoltageV: 6.0, resistanceOhm: 10.0 });
const solved6V25C = solveDcCircuitGraph(circuit6V.instances, circuit6V.wires, archOf, {
  airTemperatureC: 25,
});
const solved6V45C = solveDcCircuitGraph(circuit6V.instances, circuit6V.wires, archOf, {
  airTemperatureC: 45,
});

check(
  'Mạch Định luật Ohm kín tạo ohmsLawSnapshot hợp lệ ở U=6V, R₀=10Ω',
  solved6V25C.isCircuitClosed &&
    Boolean(solved6V25C.ohmsLawSnapshot) &&
    solved6V25C.ammeterReadingA > 0.5 &&
    solved6V25C.voltmeterReadingV > 5.0,
  `I=${solved6V25C.ammeterReadingA}, U=${solved6V25C.voltmeterReadingV}`,
);

check(
  'Solver đồng bộ nhiệt độ phòng airTemperatureC (25°C vs 45°C)',
  Boolean(solved6V25C.ohmsLawSnapshot && solved6V45C.ohmsLawSnapshot) &&
    solved6V45C.ohmsLawSnapshot!.wireTempC > solved6V25C.ohmsLawSnapshot!.wireTempC &&
    solved6V45C.totalCurrentA < solved6V25C.totalCurrentA,
);

const circuitPsuOff = buildFullOhmsCircuit({ psuSwitchClosed: false });
const solvedPsuOff = solveDcCircuitGraph(circuitPsuOff.instances, circuitPsuOff.wires, archOf);
check(
  'Tắt công tắc trên Nguồn DC ngắt mạch hoàn toàn (I=0, U=0)',
  !solvedPsuOff.isCircuitClosed &&
    solvedPsuOff.totalCurrentA === 0 &&
    solvedPsuOff.ammeterReadingA === 0 &&
    solvedPsuOff.voltmeterReadingV === 0,
);

const circuit20Ohm = buildFullOhmsCircuit({ supplyVoltageV: 6.0, resistanceOhm: 20.0 });
const solved20Ohm = solveDcCircuitGraph(circuit20Ohm.instances, circuit20Ohm.wires, archOf);
check(
  'Đổi điện trở mẫu 10Ω -> 20Ω làm cường độ dòng giảm ~2 lần',
  solved20Ohm.ammeterReadingA < solved6V25C.ammeterReadingA * 0.56 &&
    solved20Ohm.ohmsLawSnapshot?.nominalResistorOhm === 20,
  `I(10Ω)=${solved6V25C.ammeterReadingA}, I(20Ω)=${solved20Ohm.ammeterReadingA}`,
);

console.log('\n=== C. MÔ HÌNH 3D PBR CHUẨN SI & CHỐNG RÒ RỈ TEXTURE ===');

const psuGroup = buildDcPowerSupplyModel();
const psuBox = new THREE.Box3().setFromObject(psuGroup);
check(
  'Nguồn DC 0-12V có gốc đáy y = 0 (EQUIPMENT_MODULE_STANDARD)',
  psuBox.min.y >= -0.002 && psuBox.min.y <= 0.002,
  `yMin=${psuBox.min.y.toFixed(5)}`,
);
check(
  'Nguồn DC có công tắc psu_switch_rocker, đèn LED, núm xoay & LCD 2 mặt',
  Boolean(psuGroup.getObjectByName('psu_switch_rocker')) &&
    Boolean(psuGroup.getObjectByName('psu_power_led')) &&
    Boolean(psuGroup.getObjectByName('handle')) &&
    Boolean(psuGroup.getObjectByName('scale_display')) &&
    Boolean(psuGroup.getObjectByName('scale_display_rear')),
);

const ammeterGroup = buildDcAnalogMeterModel('A');
const voltmeterGroup = buildDcAnalogMeterModel('V');
check(
  'Ampe kế & Vôn kế tích hợp LCD 2 mặt + vẫn giữ kim chỉ thị plunger',
  Boolean(ammeterGroup.getObjectByName('scale_display')) &&
    Boolean(ammeterGroup.getObjectByName('scale_display_rear')) &&
    Boolean(ammeterGroup.getObjectByName('plunger')) &&
    Boolean(voltmeterGroup.getObjectByName('scale_display')) &&
    Boolean(voltmeterGroup.getObjectByName('scale_display_rear')) &&
    Boolean(voltmeterGroup.getObjectByName('plunger')),
);

const resGroup = buildDcResistorModel(10);
const resBox = new THREE.Box3().setFromObject(resGroup);
check(
  'Điện trở mẫu 10Ω có gốc đáy y = 0',
  resBox.min.y >= -0.002 && resBox.min.y <= 0.002,
  `yMin=${resBox.min.y.toFixed(5)}`,
);

// Kiểm tra giải phóng CanvasTexture cũ khi cập nhật số đo mới
applyDcCircuitInstanceStateToObject3D(
  psuGroup,
  mkInst('psu', 'dc-power-supply', {
    supplyVoltageV: 4.5,
    switchClosed: true,
  }),
  'dc-power-supply',
);
const frontLcd = psuGroup.getObjectByName('scale_display') as THREE.Mesh | undefined;
const firstTex = (frontLcd?.material as THREE.MeshStandardMaterial | undefined)?.map;
let disposedOldTex = false;
if (firstTex) {
  const origDispose = firstTex.dispose.bind(firstTex);
  firstTex.dispose = () => {
    disposedOldTex = true;
    origDispose();
  };
}
applyDcCircuitInstanceStateToObject3D(
  psuGroup,
  mkInst('psu', 'dc-power-supply', {
    supplyVoltageV: 9.0,
    switchClosed: true,
  }),
  'dc-power-supply',
);
check(
  'applyDcCircuitInstanceStateToObject3D giải phóng CanvasTexture cũ khi cập nhật',
  disposedOldTex,
);

const psuAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-PSU-0001');
const ammAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-AMM-0001');
const builtFromFactory = ammAsset ? buildProceduralEquipmentGroup(ammAsset, false) : null;
check(
  'OL3D-EQP-DC-PSU-0001 đã bị xóa vĩnh viễn khỏi danh mục và buildProceduralEquipmentGroup dựng được thiết bị mạch từ danh mục',
  psuAsset === undefined && Boolean(builtFromFactory),
);

console.log('\n=== D. DANH MỤC, BỘ KIT, KỊCH BẢN 5 BƯỚC & MẠNG NƠ-RON ===');

const ohmKit = MOCK_EQUIPMENT_KITS.find((k) => k.kitId === 'OL3D-KIT-OHM-LAW-0001');
const ohmExp = MOCK_EXPERIMENTS.find((e) => e.experimentId === 'phys_ohms_law');
const psuNode = NEURAL_DEVICE_NODES.find((n) => n.id === 'dc-power-supply');

check(
  'Bộ kit OL3D-KIT-OHM-LAW-0001 đủ 5 thiết bị Định luật Ohm (không còn Nguồn DC đã xóa)',
  Boolean(ohmKit && ohmKit.items.length === 5),
);
check(
  'Bài thực hành phys_ohms_law đủ 5 bước SGK KHTN 9 và liên kết đúng kit',
  Boolean(
    ohmExp &&
      ohmExp.steps.length === 5 &&
      ohmExp.recommendedKitId === 'OL3D-KIT-OHM-LAW-0001' &&
      ohmExp.recommendedEnvironmentId === 'OL3D-ENV-PHYSICS-0001',
  ),
);
check(
  'Mạng nơ-ron đã gỡ node dc-power-supply',
  psuNode === undefined,
);

console.log(`\nTổng kết Định luật Ohm: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  process.exit(1);
}
