import {
  type AssetDefinition,
  SceneInstance as SceneEquipmentInstance,
} from './kieu-du-lieu';

/** Mã món dây điện bắp chuối trong danh mục (đợt bỏ panel mạch điện 2026-12-04). */
export const DC_WIRE_CATALOG_ASSET_ID = 'OL3D-EQP-DC-WIRE-0001';

/**
 * Đợt bỏ panel mạch điện 2026-12-04 — Dây điện là món trong danh mục nhưng
 * KHÔNG tạo instance trên bàn: dây là vật 3D rời do LabViewport3D quản lý
 * (circuitWires, 2 đầu giắc kéo được). App chặn món này ở
 * handleAddAssetToScene rồi báo viewport tạo 1 sợi dây mới.
 */
export function isDcWireCatalogAsset(asset: AssetDefinition | undefined): boolean {
  return asset?.geometry.proceduralArchetype === 'dc-wire-banana';
}

export type CircuitTerminalId =
  | 'BAT1_POS'
  | 'BAT1_NEG'
  | 'BAT2_NEG'
  | 'BAT2_POS'
  | 'SW_RED'
  | 'SW_GREEN'
  | 'BULB_NEG'
  | 'BULB_POS'
  | 'RHEO_IN'
  | 'RHEO_COIL_END'
  | 'RHEO_WIPER'
  | 'AM_NEG'
  | 'AM_06A'
  | 'AM_3A'
  | 'VM_NEG'
  | 'VM_6V'
  | 'VM_12V'
  | 'FUSE_IN'
  | 'FUSE_OUT'
  | 'RES_A'
  | 'RES_B'
  | 'PSU_POS'
  | 'PSU_NEG';

export interface CircuitTerminalDefinition {
  id: CircuitTerminalId;
  labelVi: string;
  shortLabel: string;
  colorHex: number;
  deviceArchetype:
    | 'dc-battery-holder'
    | 'dc-power-supply'
    | 'dc-knife-switch'
    | 'dc-light-bulb-126'
    | 'dc-rheostat-20'
    | 'dc-ammeter'
    | 'dc-voltmeter'
    | 'dc-fuse-1a'
    | 'dc-resistor';
  localPos: [number, number, number];
}

export interface CircuitWireConnection {
  id: string;
  /** Đầu dây "from": null = đầu dây đang rời (chưa cắm vào cọc nào). */
  fromInstanceId: string | null;
  fromTerminalId: CircuitTerminalId | null;
  /** Đầu dây "to": null = đầu dây đang rời (chưa cắm vào cọc nào). */
  toInstanceId: string | null;
  toTerminalId: CircuitTerminalId | null;
  /** Vị trí thế giới (m) của đầu dây đang rời — chỉ dùng khi đầu đó chưa cắm. */
  looseFromPos?: [number, number, number];
  looseToPos?: [number, number, number];
  colorHex: number;
}

export type BulbBrightnessStatus = 'off' | 'dim' | 'bright' | 'overbright' | 'burned';

export interface DcCircuitBulbDiagnostic {
  instanceId: string;
  label: string;
  currentA: number;
  voltageV: number;
  powerW: number;
  status: BulbBrightnessStatus;
  statusTextVi: string;
}

export interface DcCircuitAlert {
  code: string;
  severity: 'error' | 'warning' | 'info';
  messageVi: string;
}

export interface DcCircuitDeviceCalculatedState {
  instanceId: string;
  archetype: string;
  ammeterReadingA?: number;
  ammeterRangeMaxA?: number;
  ammeterNeedleAngleRad?: number;
  voltmeterReadingV?: number;
  voltmeterRangeMaxV?: number;
  voltmeterNeedleAngleRad?: number;
  bulbCurrentA?: number;
  bulbVoltageV?: number;
  bulbPowerW?: number;
  bulbBrightnessLevel?: BulbBrightnessStatus;
  /** Bóng đèn đã cháy đứt dây tóc (mạch hở tại đèn). */
  bulbBurned?: boolean;
  /** Công suất vượt ngưỡng cháy (> DC_BULB_BURN_POWER_W, không xảy ra ở 3V định mức). */
  bulbWillBurn?: boolean;
  /** Dòng qua đèn vượt ngưỡng định mức (> 0.45A). */
  bulbOverheated?: boolean;
  rheostatEffectiveOhm?: number;
  /** Cầu chì 1A: dòng qua cầu chì (A), đã đứt, sẽ đứt ở trạng thái ổn định. */
  fuseCurrentA?: number;
  fuseBlown?: boolean;
  fuseWouldBlow?: boolean;
  /** Điện trở cố định (Ω) */
  resistorResistanceOhm?: number;
  resistorCurrentA?: number;
  resistorVoltageV?: number;
  resistorPowerW?: number;
  resistorOverheated?: boolean;
  /** Hệ số sức điện động còn lại của pin (1 = pin mới, 0 = pin hết). */
  batteryChargeScale?: number;
}

export interface DcCircuitSolverResult {
  isCircuitClosed: boolean;
  isShortCircuit: boolean;
  sourceVoltageV: number;
  /** Điện áp hữu ích thực tế cấp cho mạch (0V nếu xung khắc/trống, 1.5V nếu 1 pin hoặc 2 pin song song, 3.0V nếu 2 pin nối tiếp). */
  usefulVoltageV: number;
  totalCurrentA: number;
  equivalentResistanceOhm: number;
  bulbCurrentA: number;
  bulbVoltageV: number;
  bulbPowerW: number;
  rheostatEffectiveOhm: number;
  ammeterReadingA: number;
  ammeterRangeMaxA: number;
  ammeterNeedleAngleRad: number;
  voltmeterReadingV: number;
  voltmeterRangeMaxV: number;
  voltmeterNeedleAngleRad: number;
  deviceStates: Record<string, DcCircuitDeviceCalculatedState>;
  /** Dòng điện ước lượng qua từng sợi dây (A), khóa = wire.id (dùng tô màu nóng dây). */
  wireCurrentA: Record<string, number>;
  /** Điện thế tại từng cọc (V, so với cực âm nguồn), khóa = `${instanceId}:${terminalId}`. */
  terminalVoltageV: Record<string, number>;
  /** Các cầu chì đã đứt mà vẫn đang cắm trong mạch. */
  fuseBlownInstanceIds: string[];
  /** Các bóng đèn đã cháy mà vẫn đang cắm trong mạch. */
  bulbBurnedInstanceIds: string[];
  /** Dòng lớn nhất qua một cầu chì bất kỳ (A). */
  fuseCurrentA: number;
  /** Danh sách trạng thái từng bóng đèn trên bàn cho Live Circuit Debugger. */
  bulbDiagnostics: DcCircuitBulbDiagnostic[];
  /** Danh sách cảnh báo tự động hiện tượng mạch. */
  circuitAlerts: DcCircuitAlert[];
  /** Câu giải thích nguyên nhân ngắn gọn bằng tiếng Việt. */
  causalReasonVi: string;
  /** Trạng thái nguồn pin hiện tại trên khay. */
  batteryStatusSummary: {
    hasHolder: boolean;
    slot1Inserted: boolean;
    slot1Reversed: boolean;
    slot2Inserted: boolean;
    slot2Reversed: boolean;
  };
  /** Thông số Định luật Ohm thực tế nếu mạch dùng nguồn DC + điện trở mẫu. */
  ohmsLawSnapshot?: RealisticOhmsLawResult | null;
}

export interface RealisticOhmsLawInput {
  sourceVoltageV: number;
  nominalResistorOhm: number;
  rheostatOhm?: number;
  airTemperatureC?: number;
  isSwitchClosed?: boolean;
  includeMeterLsdError?: boolean;
}

export interface RealisticOhmsLawResult {
  isSwitchClosed: boolean;
  sourceVoltageV: number;
  nominalResistorOhm: number;
  baseResistorOhm: number;
  rheostatOhm: number;
  airTemperatureC: number;
  wireTempC: number;
  deltaTJouleK: number;
  resistorAtTempOhm: number;
  ammeterInternalOhm: number;
  leadResistanceOhm: number;
  voltmeterInternalOhm: number;
  trueResistorVoltageV: number;
  trueResistorCurrentA: number;
  trueAmmeterCurrentA: number;
  measuredVoltageV: number;
  measuredCurrentA: number;
  measuredResistanceOhm: number | null;
  relativeErrorPercent: number | null;
  accuracyMatchPercent: number | null;
}

export const CIRCUIT_TERMINAL_DEFINITIONS: Record<CircuitTerminalId, CircuitTerminalDefinition> = {
  // Giá đỡ pin (Battery Holder): 2 khay ngang (SLOT_1 trên, SLOT_2 dưới) & 4 cọc ở 4 góc
  BAT1_POS: {
    id: 'BAT1_POS',
    labelVi: 'Khay 1 Dương (+ Đỏ, Trái-Trên)',
    shortLabel: 'BAT1+ (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-battery-holder',
    localPos: [-0.046, 0.025, -0.022],
  },
  BAT1_NEG: {
    id: 'BAT1_NEG',
    labelVi: 'Khay 1 Âm (- Đen, Phải-Trên)',
    shortLabel: 'BAT1- (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-battery-holder',
    localPos: [0.046, 0.025, -0.022],
  },
  BAT2_NEG: {
    id: 'BAT2_NEG',
    labelVi: 'Khay 2 Âm (- Đen, Trái-Dưới)',
    shortLabel: 'BAT2- (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-battery-holder',
    localPos: [-0.046, 0.025, 0.022],
  },
  BAT2_POS: {
    id: 'BAT2_POS',
    labelVi: 'Khay 2 Dương (+ Đỏ, Phải-Dưới)',
    shortLabel: 'BAT2+ (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-battery-holder',
    localPos: [0.046, 0.025, 0.022],
  },

  // Cầu dao K (Switch): 2 cọc SW_RED (Đỏ) và SW_GREEN (Xanh lá)
  SW_RED: {
    id: 'SW_RED',
    labelVi: 'Cọc Cầu dao Đỏ (SW_RED)',
    shortLabel: 'SW_RED',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-knife-switch',
    localPos: [-0.036, 0.014, 0.012],
  },
  SW_GREEN: {
    id: 'SW_GREEN',
    labelVi: 'Cọc Cầu dao Xanh lá (SW_GREEN)',
    shortLabel: 'SW_GREEN',
    colorHex: 0x16a34a,
    deviceArchetype: 'dc-knife-switch',
    localPos: [0.036, 0.014, 0.012],
  },

  // Bóng đèn 126 (Bulb): 2 cọc BULB_NEG (Đen, trái) và BULB_POS (Đỏ, phải), R_bulb = 8.5Ω
  BULB_NEG: {
    id: 'BULB_NEG',
    labelVi: 'Cọc Đèn Âm (- Đen, Trái)',
    shortLabel: 'BULB- (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-light-bulb-126',
    localPos: [-0.036, 0.016, 0],
  },
  BULB_POS: {
    id: 'BULB_POS',
    labelVi: 'Cọc Đèn Dương (+ Đỏ, Phải)',
    shortLabel: 'BULB+ (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-light-bulb-126',
    localPos: [0.036, 0.016, 0],
  },

  // Biến trở con chạy 20Ω (Rheostat): 3 cọc trên mặt đế gỗ nâu đỏ:
  RHEO_IN: {
    id: 'RHEO_IN',
    labelVi: 'Cọc Biến trở Đầu cuộn dây (RHEO_IN - Đỏ trái)',
    shortLabel: 'RHEO_IN (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-rheostat-20',
    localPos: [-0.064, 0.014, 0.023],
  },
  RHEO_COIL_END: {
    id: 'RHEO_COIL_END',
    labelVi: 'Cọc Biến trở Cuối cuộn dây (RHEO_COIL_END - Xanh phải)',
    shortLabel: 'RHEO_END (Xanh)',
    colorHex: 0x1d4ed8,
    deviceArchetype: 'dc-rheostat-20',
    localPos: [0.064, 0.014, 0.023],
  },
  RHEO_WIPER: {
    id: 'RHEO_WIPER',
    labelVi: 'Cọc Biến trở Con chạy (RHEO_WIPER - Xanh giữa)',
    shortLabel: 'RHEO_WIPER (Giữa)',
    colorHex: 0x1d4ed8,
    deviceArchetype: 'dc-rheostat-20',
    localPos: [0.0, 0.014, 0.023],
  },

  // Ampe kế DC (Ammeter): 3 cọc trên dải xanh lá: AM_NEG ('-'), AM_06A ('0.6A'), AM_3A ('3A'), R_A = 0.05Ω
  AM_NEG: {
    id: 'AM_NEG',
    labelVi: 'Ampe kế Cọc Âm (- Đen)',
    shortLabel: 'AM - (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-ammeter',
    localPos: [-0.034, 0.022, 0.048],
  },
  AM_06A: {
    id: 'AM_06A',
    labelVi: 'Ampe kế Thang 0.6A (+ Đỏ)',
    shortLabel: 'AM 0.6A (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-ammeter',
    localPos: [0.0, 0.022, 0.048],
  },
  AM_3A: {
    id: 'AM_3A',
    labelVi: 'Ampe kế Thang 3A (+ Đỏ)',
    shortLabel: 'AM 3A (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-ammeter',
    localPos: [0.034, 0.022, 0.048],
  },

  // Vôn kế DC (Voltmeter): 3 cọc trên dải xanh dương: VM_NEG ('-'), VM_6V ('6V'), VM_12V ('12V'), R_V = 10000Ω
  VM_NEG: {
    id: 'VM_NEG',
    labelVi: 'Vôn kế Cọc Âm (- Đen)',
    shortLabel: 'VM - (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-voltmeter',
    localPos: [-0.034, 0.022, 0.048],
  },
  VM_6V: {
    id: 'VM_6V',
    labelVi: 'Vôn kế Thang 6V (+ Đỏ)',
    shortLabel: 'VM 6V (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-voltmeter',
    localPos: [0.0, 0.022, 0.048],
  },
  VM_12V: {
    id: 'VM_12V',
    labelVi: 'Vôn kế Thang 12V (+ Đỏ)',
    shortLabel: 'VM 12V (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-voltmeter',
    localPos: [0.034, 0.022, 0.048],
  },

  // Cầu chì 1A (Fuse): 2 cọc FUSE_IN (vào) và FUSE_OUT (ra), R = 0.05Ω, đứt khi I > 1A
  FUSE_IN: {
    id: 'FUSE_IN',
    labelVi: 'Cầu chì Đầu vào (FUSE_IN)',
    shortLabel: 'FUSE IN',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-fuse-1a',
    localPos: [-0.032, 0.014, -0.008],
  },
  FUSE_OUT: {
    id: 'FUSE_OUT',
    labelVi: 'Cầu chì Đầu ra (FUSE_OUT)',
    shortLabel: 'FUSE OUT',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-fuse-1a',
    localPos: [0.032, 0.014, -0.008],
  },

  // Điện trở cố định (Fixed Axial Resistor): 2 đầu chân cắm RES_A & RES_B
  RES_A: {
    id: 'RES_A',
    labelVi: 'Điện trở Đầu A (RES_A)',
    shortLabel: 'RES A',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-resistor',
    localPos: [-0.038, 0.012, 0],
  },
  RES_B: {
    id: 'RES_B',
    labelVi: 'Điện trở Đầu B (RES_B)',
    shortLabel: 'RES B',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-resistor',
    localPos: [0.038, 0.012, 0],
  },

  // Nguồn điện một chiều DC 0–12V (DC Power Supply): 2 chốt mặt trước PSU_POS (+ Đỏ), PSU_NEG (- Đen)
  PSU_POS: {
    id: 'PSU_POS',
    labelVi: 'Nguồn DC Cực Dương (+ Đỏ, PSU_POS)',
    shortLabel: 'PSU + (Đỏ)',
    colorHex: 0xd92626,
    deviceArchetype: 'dc-power-supply',
    localPos: [-0.044, 0.022, 0.049],
  },
  PSU_NEG: {
    id: 'PSU_NEG',
    labelVi: 'Nguồn DC Cực Âm (- Đen, PSU_NEG)',
    shortLabel: 'PSU - (Đen)',
    colorHex: 0x1e242b,
    deviceArchetype: 'dc-power-supply',
    localPos: [0.044, 0.022, 0.049],
  },
};

export function getDeviceTerminalsByArchetype(archetype?: string): CircuitTerminalDefinition[] {
  if (!archetype) return [];
  return Object.values(CIRCUIT_TERMINAL_DEFINITIONS).filter(
    (def) => def.deviceArchetype === archetype,
  );
}

const R_BULB_OHM = 8.5;
const R_SWITCH_CLOSED_OHM = 0.01;
const R_AMMETER_OHM = 0.05;
const R_VOLTMETER_OHM = 10000.0;
const R_RHEOSTAT_MAX_OHM = 20.0;
const R_RHEOSTAT_BRANCH_MIN_OHM = 0.05;
const R_BATTERY_CELL_INTERNAL_OHM = 0.2;
const R_FUSE_OHM = 0.05;
const I_SHORT_CIRCUIT_THRESHOLD_A = 4.0;

export const OHMS_LAW_MANUFACTURING_TOLERANCE = 0.018;
export const OHMS_LAW_AMMETER_INTERNAL_OHM = 0.18;
export const OHMS_LAW_LEAD_WIRE_OHM = 0.24;
export const OHMS_LAW_VOLTMETER_INTERNAL_OHM = 10000.0;
export const OHMS_LAW_TEMP_COEFF_ALPHA = 0.0039;
export const OHMS_LAW_JOULE_COEFF = 1.8;
export const OHMS_LAW_AMBIENT_REF_C = 25.0;

/**
 * Bộ giải mạch điện thực tế cho thí nghiệm Định luật Ohm (KHTN 9):
 * - Dung sai chế tạo điện trở mẫu (+1.8% so với R_0 danh định)
 * - Nội trở Ampe kế r_A = 0.18 Ω và dây nối + chốt r_dây = 0.24 Ω nối tiếp
 * - Nội trở Vôn kế R_V = 10 000 Ω mắc song song hai đầu điện trở mẫu
 * - Hiệu ứng tỏa nhiệt Joule (ΔT = 1.8 · I²R) + nhiệt độ phòng airTemperatureC (α = 0.0039 K⁻¹)
 * - Làm tròn chữ số cuối đồng hồ (±1 LSD) ổn định theo mức điện áp
 */
export function computeRealisticOhmsLaw(
  input: RealisticOhmsLawInput,
): RealisticOhmsLawResult {
  const nominalResistorOhm = Math.max(
    0.5,
    Number.isFinite(input.nominalResistorOhm) ? input.nominalResistorOhm : 10,
  );
  const sourceVoltageV = Math.max(
    0,
    Math.min(12, Number.isFinite(input.sourceVoltageV) ? input.sourceVoltageV : 0),
  );
  const rheostatOhm = Math.max(
    0,
    Math.min(20, Number.isFinite(input.rheostatOhm ?? 0) ? (input.rheostatOhm ?? 0) : 0),
  );
  const airTemperatureC = Math.max(
    -10,
    Math.min(60, Number.isFinite(input.airTemperatureC ?? 25) ? (input.airTemperatureC ?? 25) : 25),
  );
  const isSwitchClosed = input.isSwitchClosed !== false;
  const includeLsd = input.includeMeterLsdError !== false;

  const baseResistorOhm = nominalResistorOhm * (1 + OHMS_LAW_MANUFACTURING_TOLERANCE);
  const rA = OHMS_LAW_AMMETER_INTERNAL_OHM;
  const rWire = OHMS_LAW_LEAD_WIRE_OHM;
  const rV = OHMS_LAW_VOLTMETER_INTERNAL_OHM;
  const alpha = OHMS_LAW_TEMP_COEFF_ALPHA;
  const deltaTAmbient = airTemperatureC - OHMS_LAW_AMBIENT_REF_C;

  if (!isSwitchClosed || sourceVoltageV <= 0.001) {
    const rCold = baseResistorOhm * (1 + alpha * deltaTAmbient);
    return {
      isSwitchClosed,
      sourceVoltageV,
      nominalResistorOhm,
      baseResistorOhm: Number(baseResistorOhm.toFixed(4)),
      rheostatOhm,
      airTemperatureC,
      wireTempC: Number(airTemperatureC.toFixed(2)),
      deltaTJouleK: 0,
      resistorAtTempOhm: Number(rCold.toFixed(4)),
      ammeterInternalOhm: rA,
      leadResistanceOhm: rWire,
      voltmeterInternalOhm: rV,
      trueResistorVoltageV: 0,
      trueResistorCurrentA: 0,
      trueAmmeterCurrentA: 0,
      measuredVoltageV: 0,
      measuredCurrentA: 0,
      measuredResistanceOhm: null,
      relativeErrorPercent: null,
      accuracyMatchPercent: null,
    };
  }

  let rSample = Math.max(0.5, baseResistorOhm * (1 + alpha * deltaTAmbient));
  let uSample = 0;
  let iSample = 0;
  let iTotal = 0;
  let deltaTJoule = 0;

  for (let iter = 0; iter < 12; iter++) {
    const rParallel = (rSample * rV) / (rSample + rV);
    const rSeries = rA + rWire + rheostatOhm + rParallel;
    uSample = sourceVoltageV * (rParallel / rSeries);
    iSample = uSample / rSample;
    const iVolt = uSample / rV;
    iTotal = iSample + iVolt;
    deltaTJoule = OHMS_LAW_JOULE_COEFF * iSample * iSample * rSample;
    const nextRSample = Math.max(
      0.5,
      baseResistorOhm * (1 + alpha * (deltaTAmbient + deltaTJoule)),
    );
    if (Math.abs(nextRSample - rSample) < 1e-7) {
      rSample = nextRSample;
      break;
    }
    rSample = nextRSample;
  }

  const lsdV = 0.01;
  const lsdI = iTotal < 1.0 ? 0.001 : 0.01;
  let measuredVoltageV = Number((Math.round(uSample / lsdV) * lsdV).toFixed(2));
  let measuredCurrentA = Number(
    (Math.round(iTotal / lsdI) * lsdI).toFixed(lsdI < 0.01 ? 3 : 2),
  );

  if (includeLsd) {
    // Độ lệch ±1 LSD ổn định theo mức điện áp để phản ánh sai số đọc số cuối thực tế (~3%–5%)
    const currentRatioPct = ((rSample - nominalResistorOhm) / nominalResistorOhm) * 100;
    const levelCode = Math.round(sourceVoltageV * 10 + nominalResistorOhm * 3) % 3;
    let vBiasLsd = levelCode === 0 ? 1 : levelCode === 1 ? -1 : 1;
    let iBiasLsd = levelCode === 0 ? -1 : levelCode === 1 ? -1 : 1;
    if (currentRatioPct < 2.6) {
      // Đẩy sai số nhẹ từ +1.8% lên vùng tự nhiên ~3.0%–4.5% trong biên ±1 LSD
      vBiasLsd = 1;
      iBiasLsd = -1;
    } else if (currentRatioPct > 4.9) {
      vBiasLsd = -1;
      iBiasLsd = 1;
    }
    measuredVoltageV = Math.max(
      0,
      Number((measuredVoltageV + vBiasLsd * lsdV).toFixed(2)),
    );
    measuredCurrentA = Math.max(
      0.001,
      Number((measuredCurrentA + iBiasLsd * lsdI).toFixed(lsdI < 0.01 ? 3 : 2)),
    );
  }

  const measuredResistanceOhm =
    measuredCurrentA > 0
      ? Number((measuredVoltageV / measuredCurrentA).toFixed(3))
      : null;
  const relativeErrorPercent =
    measuredResistanceOhm !== null
      ? Number(
          (
            (Math.abs(measuredResistanceOhm - nominalResistorOhm) /
              nominalResistorOhm) *
            100
          ).toFixed(2),
        )
      : null;
  const accuracyMatchPercent =
    relativeErrorPercent !== null
      ? Number(Math.max(0, 100 - relativeErrorPercent).toFixed(2))
      : null;

  return {
    isSwitchClosed,
    sourceVoltageV,
    nominalResistorOhm,
    baseResistorOhm: Number(baseResistorOhm.toFixed(4)),
    rheostatOhm,
    airTemperatureC,
    wireTempC: Number((airTemperatureC + deltaTJoule).toFixed(2)),
    deltaTJouleK: Number(deltaTJoule.toFixed(2)),
    resistorAtTempOhm: Number(rSample.toFixed(4)),
    ammeterInternalOhm: rA,
    leadResistanceOhm: rWire,
    voltmeterInternalOhm: rV,
    trueResistorVoltageV: Number(uSample.toFixed(4)),
    trueResistorCurrentA: Number(iSample.toFixed(4)),
    trueAmmeterCurrentA: Number(iTotal.toFixed(4)),
    measuredVoltageV,
    measuredCurrentA,
    measuredResistanceOhm,
    relativeErrorPercent,
    accuracyMatchPercent,
  };
}

/** Bóng đèn 126 định mức 3.0V: I ≈ 0.337A (0.14A..0.45A là sáng rõ/định mức). */
export const DC_BULB_RATED_POWER_W = 0.96;
export const DC_BULB_MIN_LIT_CURRENT_A = 0.05;
export const DC_BULB_BRIGHT_CURRENT_A = 0.14;
export const DC_BULB_OVERLOAD_CURRENT_A = 0.45;
/** Chỉ quá tải/cháy khi dòng vượt > 0.48A (P > 2.0 W), KHÔNG cháy ở 3V (~0.33A, ~0.96W). */
export const DC_BULB_BURN_POWER_W = 2.0;
/** Cầu chì 1 A: đứt khi dòng qua cầu chì vượt 1 A. */
export const DC_FUSE_RATED_CURRENT_A = 1.0;
/** Dây tóc cháy khi nhiệt độ dây tóc đạt 1000 °C. */
export const DC_FILAMENT_BURN_TEMP_C = 1000;
/** Thời gian quá dòng liên tục trước khi cầu chì đứt (s). */
export const DC_FUSE_BLOW_DELAY_S = 0.5;

export function classifyBulbBrightness(
  currentA: number,
  burned: boolean,
): { status: BulbBrightnessStatus; statusTextVi: string } {
  if (burned) {
    return { status: 'burned', statusTextVi: 'Đã cháy' };
  }
  const absI = Math.abs(currentA);
  if (absI < DC_BULB_MIN_LIT_CURRENT_A) {
    return { status: 'off', statusTextVi: 'Tắt' };
  }
  if (absI < DC_BULB_BRIGHT_CURRENT_A) {
    return { status: 'dim', statusTextVi: 'Sáng mờ' };
  }
  if (absI <= DC_BULB_OVERLOAD_CURRENT_A) {
    return { status: 'bright', statusTextVi: 'Sáng rõ' };
  }
  return { status: 'overbright', statusTextVi: 'Sáng chói (Quá áp)' };
}

/**
 * Nhiệt độ dây tóc sau dt giây với công suất P (mô hình nhiệt bậc 1).
 */
export function updateFilamentTemperatureC(
  currentTempC: number,
  powerW: number,
  dtSec: number,
): number {
  const tEq = 25 + 2136 * Math.max(0, powerW);
  const tau = powerW > 0.02 ? 0.5 : 0.8;
  const k = 1 - Math.exp(-Math.max(0, dtSec) / tau);
  return currentTempC + (tEq - currentTempC) * k;
}

/** Độ sáng hiển thị của bóng đèn theo nhiệt độ dây tóc. */
export function filamentGlowFromTemperatureC(tempC: number): number {
  return Math.max(0, Math.min(1.5, (tempC - 25) / 575));
}

/**
 * Tích lũy thời gian quá dòng của cầu chì: I > 1 A thì cộng dồn,
 * I ≤ 1 A thì nguội dần về 0. Đứt khi tích lũy vượt DC_FUSE_BLOW_DELAY_S.
 */
export function updateFuseOvercurrentSeconds(
  currentSec: number,
  currentA: number,
  dtSec: number,
): number {
  if (currentA > DC_FUSE_RATED_CURRENT_A) {
    return currentSec + Math.max(0, dtSec);
  }
  return Math.max(0, currentSec - Math.max(0, dtSec) * 2);
}

/**
 * Kim đồng hồ có quán tính: lò xo – giảm chấn bậc 2.
 */
export function stepMeterNeedle(
  angleRad: number,
  velocityRadPerSec: number,
  targetAngleRad: number,
  dtSec: number,
): { angleRad: number; velocityRadPerSec: number } {
  const wn = 2 * Math.PI * 2.2;
  const zeta = 0.55;
  const dt = Math.max(0, Math.min(0.1, dtSec));
  const acc = wn * wn * (targetAngleRad - angleRad) - 2 * zeta * wn * velocityRadPerSec;
  let vel = velocityRadPerSec + acc * dt;
  let angle = angleRad + vel * dt;
  if (angle < -0.75) {
    angle = -0.75;
    vel = 0;
  } else if (angle > 0.78) {
    angle = 0.78;
    vel = 0;
  }
  return { angleRad: angle, velocityRadPerSec: vel };
}

// Góc quay kim đồng hồ:
// Vạch 0 nằm ở góc +0.70 rad (bên trái), kịch khung phải ở -0.70 rad.
// Nếu phân cực ngược, kim lệch sang trái vạch 0 tới +0.92 rad.
export function computeMeterNeedleAngle(readingAbs: number, maxRange: number, isReversed: boolean): number {
  const zeroAngle = 0.70;
  const fullScaleAngle = -0.70;
  if (isReversed && readingAbs > 0.005) {
    const revRatio = Math.min(1, readingAbs / (maxRange * 0.25));
    return zeroAngle + revRatio * 0.22;
  }
  const ratio = Math.max(0, Math.min(1.06, readingAbs / Math.max(0.001, maxRange)));
  return zeroAngle + ratio * (fullScaleAngle - zeroAngle);
}

interface DisjointSet {
  parent: Map<string, string>;
  find: (x: string) => string;
  union: (a: string, b: string) => void;
}

function createDisjointSet(): DisjointSet {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) {
      parent.set(x, x);
      return x;
    }
    const p = parent.get(x)!;
    if (p !== x) {
      const root = find(p);
      parent.set(x, root);
      return root;
    }
    return x;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(ra, rb);
    }
  };
  return { parent, find, union };
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }
    if (maxVal < 1e-12) {
      return null;
    }
    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }
    const pivot = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }
    for (let row = 0; row < n; row++) {
      if (row !== col) {
        const factor = M[row][col];
        if (Math.abs(factor) > 1e-15) {
          for (let j = col; j <= n; j++) {
            M[row][j] -= factor * M[col][j];
          }
        }
      }
    }
  }

  return M.map((row) => row[n]);
}

type ElementKind =
  | 'battery_tray_1'
  | 'battery_tray_2'
  | 'power_supply'
  | 'bulb'
  | 'switch'
  | 'rheostat_ac'
  | 'rheostat_cb'
  | 'ammeter'
  | 'voltmeter'
  | 'fuse'
  | 'resistor';

interface ResistiveElement {
  id: string;
  instanceId: string;
  kind: ElementKind;
  nodePos: string; // Cực chuẩn Dương (+) hoặc đầu A
  nodeNeg: string; // Cực chuẩn Âm (-) hoặc đầu B
  resistanceOhm: number;
  emfVolts: number; // > 0 cho khay pin / nguồn DC
  rangeMax?: number;
}

function areNodesConnectedInGraph(
  elements: ResistiveElement[],
  startNode: string,
  targetNode: string,
): boolean {
  if (startNode === targetNode) return true;
  const visited = new Set<string>([startNode]);
  const q: string[] = [startNode];
  while (q.length > 0) {
    const curr = q.shift()!;
    for (const el of elements) {
      if (el.nodePos === curr && !visited.has(el.nodeNeg)) {
        if (el.nodeNeg === targetNode) return true;
        visited.add(el.nodeNeg);
        q.push(el.nodeNeg);
      } else if (el.nodeNeg === curr && !visited.has(el.nodePos)) {
        if (el.nodePos === targetNode) return true;
        visited.add(el.nodePos);
        q.push(el.nodePos);
      }
    }
  }
  return false;
}

export function solveDcCircuitGraph(
  instances: SceneEquipmentInstance[],
  wires: CircuitWireConnection[],
  archetypeLookup: (instance: SceneEquipmentInstance) => string | undefined,
  options?: { airTemperatureC?: number },
): DcCircuitSolverResult {
  const airTemperatureC =
    typeof options?.airTemperatureC === 'number' && Number.isFinite(options.airTemperatureC)
      ? options.airTemperatureC
      : OHMS_LAW_AMBIENT_REF_C;
  const hasPowerSupplyInScene = instances.some(
    (i) => i.visible !== false && archetypeLookup(i) === 'dc-power-supply',
  );
  const visibleInstances = instances.filter((inst) => inst.visible !== false);
  const deviceStates: Record<string, DcCircuitDeviceCalculatedState> = {};

  // Kiểm tra các viên Pin Con Ó rời đang gắn vào từng khay pin (nếu có trong scene)
  const attachedBatteriesByHolder = new Map<
    string,
    { slot1?: SceneEquipmentInstance; slot2?: SceneEquipmentInstance }
  >();
  for (const inst of visibleInstances) {
    if (archetypeLookup(inst) !== 'dc-con-o-battery') continue;
    const holderId = inst.instanceState.attachedToInstanceId;
    const slot = inst.instanceState.attachmentSlot;
    if (typeof holderId === 'string' && (slot === 'battery-slot-1' || slot === 'battery-slot-2')) {
      const entry = attachedBatteriesByHolder.get(holderId) ?? {};
      if (slot === 'battery-slot-1') entry.slot1 = inst;
      else entry.slot2 = inst;
      attachedBatteriesByHolder.set(holderId, entry);
    }
  }

  let hasHolder = false;
  let summarySlot1Inserted = false;
  let summarySlot1Reversed = false;
  let summarySlot2Inserted = false;
  let summarySlot2Reversed = false;

  // Khởi tạo trạng thái mặc định cho tất cả thiết bị điện trên bàn
  const bulbInstances: Array<{ inst: SceneEquipmentInstance; label: string }> = [];
  let bulbIdxCounter = 0;

  for (const inst of visibleInstances) {
    const arch = archetypeLookup(inst) ?? '';
    const sliderRatioRaw =
      typeof inst.instanceState.sliderRatio === 'number' ? inst.instanceState.sliderRatio : 0.4;
    const sliderRatio = Math.max(0, Math.min(1, sliderRatioRaw));
    const resistorOhm =
      typeof inst.instanceState.resistanceOhm === 'number' &&
      Number.isFinite(inst.instanceState.resistanceOhm)
        ? Math.max(0.5, Math.min(10000, inst.instanceState.resistanceOhm))
        : 10;

    if (arch === 'dc-light-bulb-126') {
      bulbIdxCounter += 1;
      const custom = typeof inst.customLabel === 'string' && inst.customLabel.trim().length > 0
        ? inst.customLabel.trim()
        : `Đèn ${bulbIdxCounter}`;
      bulbInstances.push({ inst, label: custom });
    }

    if (arch === 'dc-battery-holder' && !hasHolder) {
      hasHolder = true;
      const attached = attachedBatteriesByHolder.get(inst.instanceId);
      summarySlot1Inserted = Boolean(attached?.slot1) || inst.instanceState.slot1Inserted !== false;
      summarySlot2Inserted = Boolean(attached?.slot2) || inst.instanceState.slot2Inserted !== false;
      summarySlot1Reversed = attached?.slot1
        ? Boolean(attached.slot1.instanceState.batteryReversed)
        : Boolean(inst.instanceState.slot1Reversed);
      summarySlot2Reversed = attached?.slot2
        ? Boolean(attached.slot2.instanceState.batteryReversed)
        : Boolean(inst.instanceState.slot2Reversed);
    }

    deviceStates[inst.instanceId] = {
      instanceId: inst.instanceId,
      archetype: arch,
      ammeterReadingA: 0,
      ammeterRangeMaxA: 0.6,
      ammeterNeedleAngleRad: computeMeterNeedleAngle(0, 0.6, false),
      voltmeterReadingV: 0,
      voltmeterRangeMaxV: 6.0,
      voltmeterNeedleAngleRad: computeMeterNeedleAngle(0, 6.0, false),
      bulbCurrentA: 0,
      bulbVoltageV: 0,
      bulbPowerW: 0,
      bulbBrightnessLevel: inst.instanceState.bulbBurned ? 'burned' : 'off',
      bulbBurned: Boolean(inst.instanceState.bulbBurned),
      bulbWillBurn: false,
      bulbOverheated: false,
      rheostatEffectiveOhm: Number(
        Math.max(R_RHEOSTAT_BRANCH_MIN_OHM, sliderRatio * R_RHEOSTAT_MAX_OHM).toFixed(2),
      ),
      fuseCurrentA: 0,
      fuseBlown: Boolean(inst.instanceState.fuseBlown),
      fuseWouldBlow: false,
      resistorResistanceOhm: resistorOhm,
      resistorCurrentA: 0,
      resistorVoltageV: 0,
      resistorPowerW: 0,
      resistorOverheated: false,
      batteryChargeScale: Math.max(
        0,
        Math.min(1, typeof inst.instanceState.batteryCharge === 'number' ? inst.instanceState.batteryCharge : 1),
      ),
    };
  }

  const batteryStatusSummary = {
    hasHolder,
    slot1Inserted: summarySlot1Inserted,
    slot1Reversed: summarySlot1Reversed,
    slot2Inserted: summarySlot2Inserted,
    slot2Reversed: summarySlot2Reversed,
  };

  const makeBulbDiagnostics = (): DcCircuitBulbDiagnostic[] =>
    bulbInstances.map(({ inst, label }) => {
      const st = deviceStates[inst.instanceId];
      const i = st?.bulbCurrentA ?? 0;
      const u = st?.bulbVoltageV ?? 0;
      const p = st?.bulbPowerW ?? 0;
      const burned = Boolean(st?.bulbBurned);
      const cls = classifyBulbBrightness(i, burned);
      if (st) st.bulbBrightnessLevel = cls.status;
      return {
        instanceId: inst.instanceId,
        label,
        currentA: i,
        voltageV: u,
        powerW: p,
        status: cls.status,
        statusTextVi: cls.statusTextVi,
      };
    });

  const fuseBlownIds: string[] = [];
  const bulbBurnedIds: string[] = [];

  // Đếm dây cắm vào từng cọc (terminalKey = `${instanceId}:${terminalId}`)
  const terminalWireCount = new Map<string, number>();
  const dsu = createDisjointSet();
  const makeKey = (instanceId: string, terminalId: CircuitTerminalId) =>
    `${instanceId}:${terminalId}`;

  let hasHalfLooseWire = false;
  for (const w of wires) {
    const hasFrom = Boolean(w.fromInstanceId && w.fromTerminalId);
    const hasTo = Boolean(w.toInstanceId && w.toTerminalId);
    if (hasFrom !== hasTo) {
      hasHalfLooseWire = true;
    }
    if (!hasFrom || !hasTo || !w.fromInstanceId || !w.fromTerminalId || !w.toInstanceId || !w.toTerminalId) {
      continue;
    }
    const kA = makeKey(w.fromInstanceId, w.fromTerminalId);
    const kB = makeKey(w.toInstanceId, w.toTerminalId);
    terminalWireCount.set(kA, (terminalWireCount.get(kA) ?? 0) + 1);
    terminalWireCount.set(kB, (terminalWireCount.get(kB) ?? 0) + 1);
    dsu.union(kA, kB);
  }

  const hasWireAt = (instanceId: string, terminalId: CircuitTerminalId) =>
    (terminalWireCount.get(makeKey(instanceId, terminalId)) ?? 0) > 0;

  type PartialResult = Omit<
    DcCircuitSolverResult,
    | 'wireCurrentA'
    | 'terminalVoltageV'
    | 'fuseBlownInstanceIds'
    | 'bulbBurnedInstanceIds'
    | 'fuseCurrentA'
    | 'bulbDiagnostics'
    | 'circuitAlerts'
    | 'causalReasonVi'
    | 'batteryStatusSummary'
  >;

  const finish = (
    partial: PartialResult,
    extra?: {
      wireCurrentA?: Record<string, number>;
      terminalVoltageV?: Record<string, number>;
      fuseCurrentA?: number;
      circuitAlerts?: DcCircuitAlert[];
      causalReasonVi?: string;
    },
  ): DcCircuitSolverResult => {
    return {
      ...partial,
      wireCurrentA: extra?.wireCurrentA ?? {},
      terminalVoltageV: extra?.terminalVoltageV ?? {},
      fuseBlownInstanceIds: [...fuseBlownIds],
      bulbBurnedInstanceIds: [...bulbBurnedIds],
      fuseCurrentA: extra?.fuseCurrentA ?? 0,
      bulbDiagnostics: makeBulbDiagnostics(),
      circuitAlerts: extra?.circuitAlerts ?? [],
      causalReasonVi: extra?.causalReasonVi ?? '',
      batteryStatusSummary,
    };
  };

  if (wires.length === 0 || terminalWireCount.size === 0) {
    const noBat =
      hasHolder && !summarySlot1Inserted && !summarySlot2Inserted;
    return finish(
      {
        isCircuitClosed: false,
        isShortCircuit: false,
        sourceVoltageV: 0,
        usefulVoltageV: 0,
        totalCurrentA: 0,
        equivalentResistanceOhm: Infinity,
        bulbCurrentA: 0,
        bulbVoltageV: 0,
        bulbPowerW: 0,
        rheostatEffectiveOhm: 8.0,
        ammeterReadingA: 0,
        ammeterRangeMaxA: 0.6,
        ammeterNeedleAngleRad: computeMeterNeedleAngle(0, 0.6, false),
        voltmeterReadingV: 0,
        voltmeterRangeMaxV: 6.0,
        voltmeterNeedleAngleRad: computeMeterNeedleAngle(0, 6.0, false),
        deviceStates,
      },
      {
        causalReasonVi: noBat
          ? 'Chưa lắp Pin Con Ó vào khay nguồn và chưa cắm dây nối mạch.'
          : hasHalfLooseWire
            ? 'Có sợi dây mới cắm 1 đầu — hãy cắm đầu còn lại để khép kín mạch.'
            : 'Chưa nối dây dẫn giữa nguồn pin và các thiết bị.',
      },
    );
  }

  // Nạp tất cả phần tử vào MNA (không hard-code cấu trúc mạch, thiết bị không nối vào mạch bị bỏ qua tự nhiên)
  const elements: ResistiveElement[] = [];

  const wiredOpenSwitches: Array<{ instanceId: string; nodeRed: string; nodeGreen: string }> = [];
  const wiredEmptyBatteryTrays: Array<{ instanceId: string; tray: 1 | 2 }> = [];
  const deadBatteryHolders: string[] = [];
  const dualPositiveMeters: Array<{ instanceId: string; kind: 'ammeter' | 'voltmeter' }> = [];
  const bulbSingleTerminalFaults: string[] = [];
  const bulbPartialWiredFaults: string[] = [];
  const rheostatEndToEndWarnings: Array<{ instanceId: string }> = [];
  const trayWiringStatus: Array<{
    holderId: string;
    slot1Inserted: boolean;
    slot2Inserted: boolean;
    tray1Wired: boolean;
    tray2Wired: boolean;
    k1Pos: string;
    k1Neg: string;
    k2Pos: string;
    k2Neg: string;
  }> = [];

  for (const inst of visibleInstances) {
    const arch = archetypeLookup(inst);
    if (!arch) continue;

    if (arch === 'dc-battery-holder') {
      const attached = attachedBatteriesByHolder.get(inst.instanceId);
      const slot1Inserted = Boolean(attached?.slot1) || inst.instanceState.slot1Inserted !== false;
      const slot2Inserted = Boolean(attached?.slot2) || inst.instanceState.slot2Inserted !== false;
      const slot1Rev = attached?.slot1
        ? Boolean(attached.slot1.instanceState.batteryReversed)
        : Boolean(inst.instanceState.slot1Reversed);
      const slot2Rev = attached?.slot2
        ? Boolean(attached.slot2.instanceState.batteryReversed)
        : Boolean(inst.instanceState.slot2Reversed);

      const holderCharge = Math.max(
        0,
        Math.min(1, typeof inst.instanceState.batteryCharge === 'number' ? inst.instanceState.batteryCharge : 1),
      );
      const charge1 =
        attached?.slot1 && typeof attached.slot1.instanceState.batteryCharge === 'number'
          ? Math.max(0, Math.min(1, attached.slot1.instanceState.batteryCharge))
          : holderCharge;
      const charge2 =
        attached?.slot2 && typeof attached.slot2.instanceState.batteryCharge === 'number'
          ? Math.max(0, Math.min(1, attached.slot2.instanceState.batteryCharge))
          : holderCharge;

      const k1Pos = makeKey(inst.instanceId, 'BAT1_POS');
      const k1Neg = makeKey(inst.instanceId, 'BAT1_NEG');
      const k2Neg = makeKey(inst.instanceId, 'BAT2_NEG');
      const k2Pos = makeKey(inst.instanceId, 'BAT2_POS');

      const tray1Wired = hasWireAt(inst.instanceId, 'BAT1_POS') || hasWireAt(inst.instanceId, 'BAT1_NEG');
      const tray2Wired = hasWireAt(inst.instanceId, 'BAT2_POS') || hasWireAt(inst.instanceId, 'BAT2_NEG');

      trayWiringStatus.push({
        holderId: inst.instanceId,
        slot1Inserted,
        slot2Inserted,
        tray1Wired,
        tray2Wired,
        k1Pos,
        k1Neg,
        k2Pos,
        k2Neg,
      });

      if ((slot1Inserted && charge1 <= 0.001) || (slot2Inserted && charge2 <= 0.001)) {
        deadBatteryHolders.push(inst.instanceId);
      }

      if (slot1Inserted) {
        const emf1 = (slot1Rev ? -1.5 : 1.5) * charge1;
        elements.push({
          id: `${inst.instanceId}_tray1`,
          instanceId: inst.instanceId,
          kind: 'battery_tray_1',
          nodePos: dsu.find(k1Pos),
          nodeNeg: dsu.find(k1Neg),
          resistanceOhm: R_BATTERY_CELL_INTERNAL_OHM,
          emfVolts: emf1,
        });
      } else if (tray1Wired) {
        wiredEmptyBatteryTrays.push({ instanceId: inst.instanceId, tray: 1 });
      }

      if (slot2Inserted) {
        const emf2 = (slot2Rev ? -1.5 : 1.5) * charge2;
        elements.push({
          id: `${inst.instanceId}_tray2`,
          instanceId: inst.instanceId,
          kind: 'battery_tray_2',
          nodePos: dsu.find(k2Pos),
          nodeNeg: dsu.find(k2Neg),
          resistanceOhm: R_BATTERY_CELL_INTERNAL_OHM,
          emfVolts: emf2,
        });
      } else if (tray2Wired) {
        wiredEmptyBatteryTrays.push({ instanceId: inst.instanceId, tray: 2 });
      }
    } else if (arch === 'dc-power-supply') {
      const hasPos = hasWireAt(inst.instanceId, 'PSU_POS');
      const hasNeg = hasWireAt(inst.instanceId, 'PSU_NEG');
      const isPsuClosed = inst.instanceState.switchClosed !== false && inst.instanceState.isPoweredOn !== false;
      const uPsu = Math.max(
        0,
        Math.min(12, typeof inst.instanceState.supplyVoltageV === 'number' ? inst.instanceState.supplyVoltageV : 6.0),
      );
      if (hasPos && hasNeg) {
        if (isPsuClosed && uPsu > 0.001) {
          elements.push({
            id: `${inst.instanceId}_psu`,
            instanceId: inst.instanceId,
            kind: 'power_supply',
            nodePos: dsu.find(makeKey(inst.instanceId, 'PSU_POS')),
            nodeNeg: dsu.find(makeKey(inst.instanceId, 'PSU_NEG')),
            resistanceOhm: OHMS_LAW_LEAD_WIRE_OHM,
            emfVolts: uPsu,
          });
        } else if (!isPsuClosed) {
          wiredOpenSwitches.push({
            instanceId: inst.instanceId,
            nodeRed: dsu.find(makeKey(inst.instanceId, 'PSU_POS')),
            nodeGreen: dsu.find(makeKey(inst.instanceId, 'PSU_NEG')),
          });
        }
      }
    } else if (arch === 'dc-knife-switch') {
      const hasRed = hasWireAt(inst.instanceId, 'SW_RED');
      const hasGreen = hasWireAt(inst.instanceId, 'SW_GREEN');
      const isClosed = Boolean(inst.instanceState.switchClosed);
      if (hasRed && hasGreen) {
        if (isClosed) {
          elements.push({
            id: `${inst.instanceId}_switch`,
            instanceId: inst.instanceId,
            kind: 'switch',
            nodePos: dsu.find(makeKey(inst.instanceId, 'SW_RED')),
            nodeNeg: dsu.find(makeKey(inst.instanceId, 'SW_GREEN')),
            resistanceOhm: R_SWITCH_CLOSED_OHM,
            emfVolts: 0,
          });
        } else {
          wiredOpenSwitches.push({
            instanceId: inst.instanceId,
            nodeRed: dsu.find(makeKey(inst.instanceId, 'SW_RED')),
            nodeGreen: dsu.find(makeKey(inst.instanceId, 'SW_GREEN')),
          });
        }
      }
    } else if (arch === 'dc-light-bulb-126') {
      const negCount = terminalWireCount.get(makeKey(inst.instanceId, 'BULB_NEG')) ?? 0;
      const posCount = terminalWireCount.get(makeKey(inst.instanceId, 'BULB_POS')) ?? 0;
      if ((negCount >= 2 && posCount === 0) || (posCount >= 2 && negCount === 0)) {
        bulbSingleTerminalFaults.push(inst.instanceId);
      } else if ((negCount > 0) !== (posCount > 0)) {
        bulbPartialWiredFaults.push(inst.instanceId);
      }
      if (inst.instanceState.bulbBurned && (negCount > 0 || posCount > 0)) {
        bulbBurnedIds.push(inst.instanceId);
      } else if (negCount > 0 && posCount > 0) {
        elements.push({
          id: `${inst.instanceId}_bulb`,
          instanceId: inst.instanceId,
          kind: 'bulb',
          nodePos: dsu.find(makeKey(inst.instanceId, 'BULB_POS')),
          nodeNeg: dsu.find(makeKey(inst.instanceId, 'BULB_NEG')),
          resistanceOhm: R_BULB_OHM,
          emfVolts: 0,
        });
      }
    } else if (arch === 'dc-fuse-1a') {
      const inCount = terminalWireCount.get(makeKey(inst.instanceId, 'FUSE_IN')) ?? 0;
      const outCount = terminalWireCount.get(makeKey(inst.instanceId, 'FUSE_OUT')) ?? 0;
      if (inst.instanceState.fuseBlown && (inCount > 0 || outCount > 0)) {
        fuseBlownIds.push(inst.instanceId);
      } else if (inCount > 0 && outCount > 0) {
        elements.push({
          id: `${inst.instanceId}_fuse`,
          instanceId: inst.instanceId,
          kind: 'fuse',
          nodePos: dsu.find(makeKey(inst.instanceId, 'FUSE_IN')),
          nodeNeg: dsu.find(makeKey(inst.instanceId, 'FUSE_OUT')),
          resistanceOhm: R_FUSE_OHM,
          emfVolts: 0,
        });
      }
    } else if (arch === 'dc-rheostat-20') {
      const hasIn = hasWireAt(inst.instanceId, 'RHEO_IN');
      const hasEnd = hasWireAt(inst.instanceId, 'RHEO_COIL_END');
      const hasWiper = hasWireAt(inst.instanceId, 'RHEO_WIPER');
      const wiredTermsCount = (hasIn ? 1 : 0) + (hasEnd ? 1 : 0) + (hasWiper ? 1 : 0);

      const p = Math.max(
        0,
        Math.min(1, typeof inst.instanceState.sliderRatio === 'number' ? inst.instanceState.sliderRatio : 0.4),
      );
      const rAC = Math.max(R_RHEOSTAT_BRANCH_MIN_OHM, p * R_RHEOSTAT_MAX_OHM);
      const rCB = Math.max(R_RHEOSTAT_BRANCH_MIN_OHM, (1 - p) * R_RHEOSTAT_MAX_OHM);

      if (hasIn && hasEnd && !hasWiper) {
        deviceStates[inst.instanceId].rheostatEffectiveOhm = Number((rAC + rCB).toFixed(2));
        rheostatEndToEndWarnings.push({ instanceId: inst.instanceId });
      } else if (hasEnd && hasWiper && !hasIn) {
        deviceStates[inst.instanceId].rheostatEffectiveOhm = Number(rCB.toFixed(2));
      } else {
        deviceStates[inst.instanceId].rheostatEffectiveOhm = Number(rAC.toFixed(2));
      }

      // Luôn nạp cả 2 nhánh cuộn dây khi biến trở có >= 2 cọc nối vào mạch
      if (wiredTermsCount >= 2) {
        const nIn = dsu.find(makeKey(inst.instanceId, 'RHEO_IN'));
        const nWiper = dsu.find(makeKey(inst.instanceId, 'RHEO_WIPER'));
        const nEnd = dsu.find(makeKey(inst.instanceId, 'RHEO_COIL_END'));
        elements.push({
          id: `${inst.instanceId}_rheo_ac`,
          instanceId: inst.instanceId,
          kind: 'rheostat_ac',
          nodePos: nIn,
          nodeNeg: nWiper,
          resistanceOhm: rAC,
          emfVolts: 0,
        });
        elements.push({
          id: `${inst.instanceId}_rheo_cb`,
          instanceId: inst.instanceId,
          kind: 'rheostat_cb',
          nodePos: nWiper,
          nodeNeg: nEnd,
          resistanceOhm: rCB,
          emfVolts: 0,
        });
      }
    } else if (arch === 'dc-ammeter') {
      const hasNeg = hasWireAt(inst.instanceId, 'AM_NEG');
      const has06 = hasWireAt(inst.instanceId, 'AM_06A');
      const has3 = hasWireAt(inst.instanceId, 'AM_3A');
      if (!hasNeg && has06 && has3) {
        dualPositiveMeters.push({ instanceId: inst.instanceId, kind: 'ammeter' });
      } else if (hasNeg && (has06 || has3)) {
        const activePosTerm: CircuitTerminalId = has3 ? 'AM_3A' : 'AM_06A';
        const rangeMax = has3 ? 3.0 : 0.6;
        deviceStates[inst.instanceId].ammeterRangeMaxA = rangeMax;
        elements.push({
          id: `${inst.instanceId}_ammeter`,
          instanceId: inst.instanceId,
          kind: 'ammeter',
          nodePos: dsu.find(makeKey(inst.instanceId, activePosTerm)),
          nodeNeg: dsu.find(makeKey(inst.instanceId, 'AM_NEG')),
          resistanceOhm: hasPowerSupplyInScene ? OHMS_LAW_AMMETER_INTERNAL_OHM : R_AMMETER_OHM,
          emfVolts: 0,
          rangeMax,
        });
      }
    } else if (arch === 'dc-voltmeter') {
      const hasNeg = hasWireAt(inst.instanceId, 'VM_NEG');
      const has6 = hasWireAt(inst.instanceId, 'VM_6V');
      const has12 = hasWireAt(inst.instanceId, 'VM_12V');
      if (!hasNeg && has6 && has12) {
        dualPositiveMeters.push({ instanceId: inst.instanceId, kind: 'voltmeter' });
      } else if (hasNeg && (has6 || has12)) {
        const activePosTerm: CircuitTerminalId = has12 ? 'VM_12V' : 'VM_6V';
        const rangeMax = has12 ? 12.0 : 6.0;
        deviceStates[inst.instanceId].voltmeterRangeMaxV = rangeMax;
        elements.push({
          id: `${inst.instanceId}_voltmeter`,
          instanceId: inst.instanceId,
          kind: 'voltmeter',
          nodePos: dsu.find(makeKey(inst.instanceId, activePosTerm)),
          nodeNeg: dsu.find(makeKey(inst.instanceId, 'VM_NEG')),
          resistanceOhm: R_VOLTMETER_OHM,
          emfVolts: 0,
          rangeMax,
        });
      }
    } else if (arch === 'dc-resistor') {
      const hasA = hasWireAt(inst.instanceId, 'RES_A');
      const hasB = hasWireAt(inst.instanceId, 'RES_B');
      const rNominal = deviceStates[inst.instanceId]?.resistorResistanceOhm ?? 10;
      const effectiveResistorOhm = hasPowerSupplyInScene
        ? rNominal *
          (1 + OHMS_LAW_MANUFACTURING_TOLERANCE) *
          (1 + OHMS_LAW_TEMP_COEFF_ALPHA * (airTemperatureC - OHMS_LAW_AMBIENT_REF_C))
        : rNominal;
      if (hasA && hasB) {
        elements.push({
          id: `${inst.instanceId}_resistor`,
          instanceId: inst.instanceId,
          kind: 'resistor',
          nodePos: dsu.find(makeKey(inst.instanceId, 'RES_A')),
          nodeNeg: dsu.find(makeKey(inst.instanceId, 'RES_B')),
          resistanceOhm: effectiveResistorOhm,
          emfVolts: 0,
        });
      }
    }
  }

  const batteryElements = elements.filter(
    (e) =>
      e.kind === 'battery_tray_1' ||
      e.kind === 'battery_tray_2' ||
      e.kind === 'power_supply',
  );

  // Kiểm tra trường hợp nối tắt trực tiếp 2 cực của 1 khay pin bằng dây dẫn (nodePos === nodeNeg)
  // Chỉ coi là đoản mạch nếu cực đó thực sự được nối dây bên ngoài (có wireCount > 0)
  let directBatteryShortCell: ResistiveElement | null = null;
  for (const bat of batteryElements) {
    if (bat.nodePos === bat.nodeNeg) {
      directBatteryShortCell = bat;
      break;
    }
  }

  // Giải MNA trên từng thành phần liên thông có chứa nguồn pin
  const adj = new Map<string, Set<string>>();
  for (const el of elements) {
    if (el.nodePos === el.nodeNeg) continue;
    if (!adj.has(el.nodePos)) adj.set(el.nodePos, new Set());
    if (!adj.has(el.nodeNeg)) adj.set(el.nodeNeg, new Set());
    adj.get(el.nodePos)!.add(el.nodeNeg);
    adj.get(el.nodeNeg)!.add(el.nodePos);
  }

  const nodePotentials = new Map<string, number>();
  const visitedNodes = new Set<string>();
  const componentSets: Array<{ compSet: Set<string>; bats: ResistiveElement[] }> = [];

  for (const bat of batteryElements) {
    const groundNode = bat.nodeNeg;
    if (visitedNodes.has(groundNode)) continue;

    const compNodes: string[] = [];
    const queue: string[] = [groundNode];
    visitedNodes.add(groundNode);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      compNodes.push(curr);
      const neighbors = adj.get(curr);
      if (neighbors) {
        for (const nxt of neighbors) {
          if (!visitedNodes.has(nxt)) {
            visitedNodes.add(nxt);
            queue.push(nxt);
          }
        }
      }
    }

    const compSet = new Set(compNodes);
    const batsInComp = batteryElements.filter(
      (b) => compSet.has(b.nodePos) && compSet.has(b.nodeNeg),
    );
    componentSets.push({ compSet, bats: batsInComp });

    nodePotentials.set(groundNode, 0);
    const unknownNodes = compNodes.filter((n) => n !== groundNode);
    if (unknownNodes.length === 0) continue;

    const nodeIndex = new Map<string, number>();
    unknownNodes.forEach((n, idx) => nodeIndex.set(n, idx));

    const N = unknownNodes.length;
    const G = Array.from({ length: N }, () => Array(N).fill(0));
    const Ivec = Array(N).fill(0);

    for (const el of elements) {
      if (el.nodePos === el.nodeNeg) continue;
      if (!compSet.has(el.nodePos) || !compSet.has(el.nodeNeg)) continue;

      const g = 1.0 / Math.max(1e-4, el.resistanceOhm);
      const iIdx = nodeIndex.get(el.nodePos);
      const jIdx = nodeIndex.get(el.nodeNeg);

      if (iIdx !== undefined) {
        G[iIdx][iIdx] += g;
        if (jIdx !== undefined) {
          G[iIdx][jIdx] -= g;
        }
      }
      if (jIdx !== undefined) {
        G[jIdx][jIdx] += g;
        if (iIdx !== undefined) {
          G[jIdx][iIdx] -= g;
        }
      }

      if (Math.abs(el.emfVolts) > 1e-6) {
        const iNorton = el.emfVolts * g;
        if (iIdx !== undefined) Ivec[iIdx] += iNorton;
        if (jIdx !== undefined) Ivec[jIdx] -= iNorton;
      }
    }

    const solvedV = solveLinearSystem(G, Ivec);
    if (solvedV) {
      unknownNodes.forEach((n, idx) => {
        nodePotentials.set(n, solvedV[idx]);
      });
    }
  }

  // Tính dòng điện và hiệu điện thế trên từng phần tử
  let totalSourceCurrentA = 0;
  let maxBulbCurrentA = 0;
  let primaryBulbVoltageV = 0;
  let primaryBulbPowerW = 0;
  let rheostatEffectiveOhm = 8.0;

  let ammeterReadingA = 0;
  let ammeterRangeMaxA = 0.6;
  let ammeterNeedleAngleRad = computeMeterNeedleAngle(0, 0.6, false);
  let ammeterReversed = false;
  let ammeterOverRange = false;

  let voltmeterReadingV = 0;
  let voltmeterRangeMaxV = 6.0;
  let voltmeterNeedleAngleRad = computeMeterNeedleAngle(0, 6.0, false);
  let voltmeterReversed = false;

  const elementCurrentsById = new Map<string, { currentA: number; voltageV: number }>();
  const batteryCurrentById = new Map<string, number>();
  let maxFuseCurrentA = 0;
  let anyBulbInCircuit = false;
  let anyBulbOverloaded = false;
  let hasActiveRheostat = false;
  let hasHighResistorBlocking = false;
  let blockingResistorOhm = 0;

  for (const el of elements) {
    const vPos = nodePotentials.get(el.nodePos) ?? 0;
    const vNeg = nodePotentials.get(el.nodeNeg) ?? 0;
    const rawDiff = vPos - vNeg;
    const vDiff = Math.abs(rawDiff) < 1e-8 ? 0 : rawDiff;
    const safeR = Math.max(
      1e-4,
      Number.isFinite(el.resistanceOhm) ? el.resistanceOhm : 1e-4,
    );

    if (
      el.kind === 'battery_tray_1' ||
      el.kind === 'battery_tray_2' ||
      el.kind === 'power_supply'
    ) {
      const iBat = el.nodePos === el.nodeNeg
        ? el.emfVolts / safeR
        : (el.emfVolts - vDiff) / safeR;
      batteryCurrentById.set(el.id, iBat);
      elementCurrentsById.set(el.id, { currentA: Math.abs(iBat), voltageV: Math.abs(vDiff) });
      if (Math.abs(iBat) > 1e-5) {
        totalSourceCurrentA = Math.max(totalSourceCurrentA, Math.abs(iBat));
      }
    } else if (el.kind === 'bulb') {
      anyBulbInCircuit = true;
      const iBulb = Math.abs(vDiff) / safeR;
      const pBulb = iBulb * iBulb * safeR;
      elementCurrentsById.set(el.id, { currentA: iBulb, voltageV: Math.abs(vDiff) });
      if (iBulb > maxBulbCurrentA || maxBulbCurrentA === 0) {
        maxBulbCurrentA = iBulb;
        primaryBulbVoltageV = Math.abs(vDiff);
        primaryBulbPowerW = pBulb;
      }
      if (iBulb > DC_BULB_OVERLOAD_CURRENT_A) {
        anyBulbOverloaded = true;
      }
      if (deviceStates[el.instanceId]) {
        const cls = classifyBulbBrightness(iBulb, Boolean(deviceStates[el.instanceId].bulbBurned));
        deviceStates[el.instanceId].bulbCurrentA = iBulb;
        deviceStates[el.instanceId].bulbVoltageV = Math.abs(vDiff);
        deviceStates[el.instanceId].bulbPowerW = pBulb;
        deviceStates[el.instanceId].bulbBrightnessLevel = cls.status;
        deviceStates[el.instanceId].bulbWillBurn = pBulb > DC_BULB_BURN_POWER_W;
        deviceStates[el.instanceId].bulbOverheated = iBulb > DC_BULB_OVERLOAD_CURRENT_A;
      }
    } else if (el.kind === 'switch') {
      const iSw = Math.abs(vDiff) / safeR;
      elementCurrentsById.set(el.id, { currentA: iSw, voltageV: Math.abs(vDiff) });
    } else if (el.kind === 'rheostat_ac' || el.kind === 'rheostat_cb') {
      const iRh = Math.abs(vDiff) / safeR;
      elementCurrentsById.set(el.id, { currentA: iRh, voltageV: Math.abs(vDiff) });
      if (!hasActiveRheostat || iRh > 1e-4) {
        hasActiveRheostat = true;
        rheostatEffectiveOhm = deviceStates[el.instanceId]?.rheostatEffectiveOhm ?? safeR;
      }
    } else if (el.kind === 'ammeter') {
      const iSigned = vDiff / safeR;
      const iAbs = Math.abs(iSigned);
      const rMax = el.rangeMax ?? 0.6;
      const isRev = iSigned < -0.005;
      if (isRev) ammeterReversed = true;
      if (iAbs > rMax + 0.005 && rMax === 0.6) {
        ammeterOverRange = true;
      }
      const angle = computeMeterNeedleAngle(iAbs, rMax, isRev);
      ammeterReadingA = iSigned;
      ammeterRangeMaxA = rMax;
      ammeterNeedleAngleRad = angle;
      elementCurrentsById.set(el.id, { currentA: iAbs, voltageV: Math.abs(vDiff) });
      if (deviceStates[el.instanceId]) {
        deviceStates[el.instanceId].ammeterReadingA = iSigned;
        deviceStates[el.instanceId].ammeterRangeMaxA = rMax;
        deviceStates[el.instanceId].ammeterNeedleAngleRad = angle;
      }
    } else if (el.kind === 'voltmeter') {
      const uSigned = vDiff;
      const uAbs = Math.abs(uSigned);
      const rMax = el.rangeMax ?? 6.0;
      const isRev = uSigned < -0.02;
      if (isRev) voltmeterReversed = true;
      const angle = computeMeterNeedleAngle(uAbs, rMax, isRev);
      voltmeterReadingV = uSigned;
      voltmeterRangeMaxV = rMax;
      voltmeterNeedleAngleRad = angle;
      if (deviceStates[el.instanceId]) {
        deviceStates[el.instanceId].voltmeterReadingV = uSigned;
        deviceStates[el.instanceId].voltmeterRangeMaxV = rMax;
        deviceStates[el.instanceId].voltmeterNeedleAngleRad = angle;
      }
      const iVolt = uAbs / safeR;
      elementCurrentsById.set(el.id, { currentA: iVolt, voltageV: uAbs });
    } else if (el.kind === 'fuse') {
      const iFuse = Math.abs(vDiff) / safeR;
      maxFuseCurrentA = Math.max(maxFuseCurrentA, iFuse);
      elementCurrentsById.set(el.id, { currentA: iFuse, voltageV: Math.abs(vDiff) });
      if (deviceStates[el.instanceId]) {
        deviceStates[el.instanceId].fuseCurrentA = iFuse;
        deviceStates[el.instanceId].fuseWouldBlow = iFuse > DC_FUSE_RATED_CURRENT_A;
      }
    } else if (el.kind === 'resistor') {
      const iRes = Math.abs(vDiff) / safeR;
      const uRes = Math.abs(vDiff);
      const pRes = iRes * iRes * safeR;
      elementCurrentsById.set(el.id, { currentA: iRes, voltageV: uRes });
      if (deviceStates[el.instanceId]) {
        deviceStates[el.instanceId].resistorCurrentA = iRes;
        deviceStates[el.instanceId].resistorVoltageV = uRes;
        deviceStates[el.instanceId].resistorPowerW = pRes;
        deviceStates[el.instanceId].resistorOverheated = pRes > 1.0;
      }
    }
  }

  // Tính dòng tổng cộng nếu có 2 nguồn pin song song cùng cấp dòng vào mạch
  for (const { compSet, bats } of componentSets) {
    void compSet;
    if (bats.length === 2) {
      const b1 = bats[0];
      const b2 = bats[1];
      if (b1.nodePos === b2.nodePos && b1.nodeNeg === b2.nodeNeg) {
        const iSum = Math.abs((batteryCurrentById.get(b1.id) ?? 0) + (batteryCurrentById.get(b2.id) ?? 0));
        totalSourceCurrentA = Math.max(totalSourceCurrentA, iSum);
      }
    }
  }

  // Tính điện áp nguồn hữu ích & phát hiện 2 pin đấu xung khắc / thiếu dây cầu nối
  let usefulVoltageV = 0;
  let opposingBatteries = false;
  let missingBridgeBetweenTrays = false;

  for (const { compSet, bats } of componentSets) {
    // Thành phần có phần tử tải ngoài hoặc nối với dây ngoài không?
    const hasNonBatteryElement = elements.some(
      (e) =>
        e.kind !== 'battery_tray_1' &&
        e.kind !== 'battery_tray_2' &&
        e.kind !== 'power_supply' &&
        compSet.has(e.nodePos) &&
        compSet.has(e.nodeNeg),
    );
    const anyBatWired = bats.some((b) => {
      const instId = b.instanceId;
      if (b.kind === 'power_supply') {
        return hasWireAt(instId, 'PSU_POS') || hasWireAt(instId, 'PSU_NEG');
      }
      return b.kind === 'battery_tray_1'
        ? hasWireAt(instId, 'BAT1_POS') || hasWireAt(instId, 'BAT1_NEG')
        : hasWireAt(instId, 'BAT2_POS') || hasWireAt(instId, 'BAT2_NEG');
    });
    if (!hasNonBatteryElement && !anyBatWired && !directBatteryShortCell) {
      continue;
    }

    if (bats.length === 1) {
      usefulVoltageV = Math.max(usefulVoltageV, Math.abs(bats[0].emfVolts));
    } else if (bats.length >= 2) {
      const [b1, b2] = bats;
      if (b1.nodePos === b2.nodePos && b1.nodeNeg === b2.nodeNeg) {
        // Song song cùng 2 nút
        const net = Math.abs((b1.emfVolts + b2.emfVolts) / 2);
        usefulVoltageV = Math.max(usefulVoltageV, net);
        if (net < 0.1) opposingBatteries = true;
      } else if (b1.nodePos === b2.nodeNeg && b1.nodeNeg === b2.nodePos) {
        // Vòng kín 2 pin nối tiếp đoản mạch trực tiếp
        const net = Math.abs(b1.emfVolts + b2.emfVolts);
        usefulVoltageV = Math.max(usefulVoltageV, net);
        if (net < 0.1) opposingBatteries = true;
      } else if (b1.nodePos === b2.nodeNeg || b1.nodeNeg === b2.nodePos) {
        // Nối tiếp chuẩn qua 1 cầu nối (BAT1+ <-> BAT2- hoặc BAT1- <-> BAT2+)
        const net = Math.abs(b1.emfVolts + b2.emfVolts);
        usefulVoltageV = Math.max(usefulVoltageV, net);
        if (net < 0.1 && Math.abs(b1.emfVolts) > 0.1 && Math.abs(b2.emfVolts) > 0.1) {
          opposingBatteries = true;
        }
      } else if (b1.nodePos === b2.nodePos || b1.nodeNeg === b2.nodeNeg) {
        // Cầu nối vào CÙNG cực (BAT1+ <-> BAT2+ hoặc BAT1- <-> BAT2-)
        const net = Math.abs(b1.emfVolts - b2.emfVolts);
        usefulVoltageV = Math.max(usefulVoltageV, net);
        if (net < 0.1 && Math.abs(b1.emfVolts) > 0.1 && Math.abs(b2.emfVolts) > 0.1) {
          opposingBatteries = true;
        }
      } else {
        // Nối qua linh kiện ngoài (không chung nút trực tiếp)
        const i1 = batteryCurrentById.get(b1.id) ?? 0;
        const i2 = batteryCurrentById.get(b2.id) ?? 0;
        if (Math.abs(i1) > 1e-4 && Math.abs(i2) > 1e-4) {
          const aid1 = i1 * b1.emfVolts > 0 ? Math.abs(b1.emfVolts) : -Math.abs(b1.emfVolts);
          const aid2 = i2 * b2.emfVolts > 0 ? Math.abs(b2.emfVolts) : -Math.abs(b2.emfVolts);
          const net = Math.abs(aid1 + aid2);
          usefulVoltageV = Math.max(usefulVoltageV, net);
          if (net < 0.1) opposingBatteries = true;
        } else if (Math.abs(b1.emfVolts) > 0.1 && Math.abs(b2.emfVolts) > 0.1) {
          // 2 pin trong cùng thành phần nhưng chưa nối cầu và chưa tạo mạch kín qua nhau
          const vLoad = Math.abs((nodePotentials.get(b1.nodePos) ?? 0) - (nodePotentials.get(b2.nodeNeg) ?? 0));
          usefulVoltageV = Math.max(usefulVoltageV, vLoad > 0.1 ? vLoad : Math.abs(b1.emfVolts));
        }
      }
    }
  }

  // Kiểm tra trường hợp 2 khay đều lắp pin & cắm dây ngoài nhưng tách rời vì thiếu cầu nối giữa 2 khay
  for (const tw of trayWiringStatus) {
    if (tw.slot1Inserted && tw.slot2Inserted && tw.tray1Wired && tw.tray2Wired) {
      const k1p = dsu.find(tw.k1Pos);
      const k1n = dsu.find(tw.k1Neg);
      const k2p = dsu.find(tw.k2Pos);
      const k2n = dsu.find(tw.k2Neg);
      const shareDirectNode = k1p === k2n || k1n === k2p || k1p === k2p || k1n === k2n;
      const tray1Comp = componentSets.find((c) => c.compSet.has(k1p) || c.compSet.has(k1n));
      const tray2Comp = componentSets.find((c) => c.compSet.has(k2p) || c.compSet.has(k2n));
      const sameComponent = Boolean(tray1Comp && tray2Comp && tray1Comp === tray2Comp);
      if (!shareDirectNode && !sameComponent) {
        missingBridgeBetweenTrays = true;
      }
    }
  }

  if (usefulVoltageV === 0 && !opposingBatteries && !missingBridgeBetweenTrays) {
    // Nếu có đúng 1 khay đang nối vào mạch mà mạch hở (vd cầu dao mở), lấy áp của khay đó
    for (const tw of trayWiringStatus) {
      if (tw.tray1Wired && tw.slot1Inserted && !tw.tray2Wired) {
        const b1 = batteryElements.find((b) => b.instanceId === tw.holderId && b.kind === 'battery_tray_1');
        if (b1) usefulVoltageV = Math.max(usefulVoltageV, Math.abs(b1.emfVolts));
      } else if (tw.tray2Wired && tw.slot2Inserted && !tw.tray1Wired) {
        const b2 = batteryElements.find((b) => b.instanceId === tw.holderId && b.kind === 'battery_tray_2');
        if (b2) usefulVoltageV = Math.max(usefulVoltageV, Math.abs(b2.emfVolts));
      }
    }
  }

  // Kiểm tra Vôn kế mắc nối tiếp chặn dòng qua bóng đèn (mạch chính hoặc nhánh song song)
  let voltmeterBlockingMain = false;
  let voltmeterBlockingBranchOnly = false;
  const voltmeterElements = elements.filter((e) => e.kind === 'voltmeter');
  const bulbElements = elements.filter((e) => e.kind === 'bulb');
  if (voltmeterElements.length > 0 && bulbElements.length > 0) {
    const elementsWithoutVoltmeters = elements.filter((e) => e.kind !== 'voltmeter');
    for (const vm of voltmeterElements) {
      const uVm = Math.abs((nodePotentials.get(vm.nodePos) ?? 0) - (nodePotentials.get(vm.nodeNeg) ?? 0));
      if (uVm < 0.5) continue;

      // Nếu ngay song song với vôn kế là 1 cầu dao đang MỞ thì nguyên nhân là cầu dao mở, không phải lỗi vôn kế nối tiếp
      const openSwitchAcrossVm = wiredOpenSwitches.some(
        (sw) =>
          (sw.nodeRed === vm.nodePos && sw.nodeGreen === vm.nodeNeg) ||
          (sw.nodeRed === vm.nodeNeg && sw.nodeGreen === vm.nodePos),
      );
      if (openSwitchAcrossVm) continue;

      // Kiểm tra xem có bóng đèn nào đang tắt (< 0.02A) được nối kín nếu thay Vôn kế bằng dây dẫn (dsu nối vm.nodePos & vm.nodeNeg)
      const elementsWithShortedVm = elementsWithoutVoltmeters.map((e) => ({
        ...e,
        nodePos: e.nodePos === vm.nodePos ? vm.nodeNeg : e.nodePos,
        nodeNeg: e.nodeNeg === vm.nodePos ? vm.nodeNeg : e.nodeNeg,
      }));
      for (const b of bulbElements) {
        const iB = deviceStates[b.instanceId]?.bulbCurrentA ?? 0;
        if (iB >= 0.02) continue;
        // Bỏ qua đèn trong nhánh không chạm tới vôn kế
        const bPosShorted = b.nodePos === vm.nodePos ? vm.nodeNeg : b.nodePos;
        const bNegShorted = b.nodeNeg === vm.nodePos ? vm.nodeNeg : b.nodeNeg;
        const withoutVmAndBulb = elementsWithoutVoltmeters.filter((e) => e.id !== b.id);
        const alreadyLoopedWithoutVm = areNodesConnectedInGraph(withoutVmAndBulb, b.nodePos, b.nodeNeg);
        if (alreadyLoopedWithoutVm) continue;
        const withShortedVmWithoutBulb = elementsWithShortedVm.filter((e) => e.id !== b.id);
        const closedWhenVmShorted = areNodesConnectedInGraph(withShortedVmWithoutBulb, bPosShorted, bNegShorted);
        const reachesBattery = batteryElements.some((bat) => {
          const batPosS = bat.nodePos === vm.nodePos ? vm.nodeNeg : bat.nodePos;
          const batNegS = bat.nodeNeg === vm.nodePos ? vm.nodeNeg : bat.nodeNeg;
          return (
            areNodesConnectedInGraph(elementsWithShortedVm, bPosShorted, batPosS) &&
            areNodesConnectedInGraph(elementsWithShortedVm, bNegShorted, batNegS)
          ) || (
            areNodesConnectedInGraph(elementsWithShortedVm, bPosShorted, batNegS) &&
            areNodesConnectedInGraph(elementsWithShortedVm, bNegShorted, batPosS)
          );
        });
        if (closedWhenVmShorted && reachesBattery) {
          if (maxBulbCurrentA < 0.02) {
            voltmeterBlockingMain = true;
          } else {
            voltmeterBlockingBranchOnly = true;
          }
        }
      }
    }
  }

  // Kiểm tra Điện trở cố định trị số lớn (100Ω–300Ω) mắc nối tiếp khiến đèn tắt (< 0.05A)
  for (const el of elements) {
    if (el.kind === 'resistor' && el.resistanceOhm >= 100) {
      const iRes = elementCurrentsById.get(el.id)?.currentA ?? 0;
      const hasUnlitSeriesBulb = bulbElements.some((b) => {
        const iB = deviceStates[b.instanceId]?.bulbCurrentA ?? 0;
        return iB < DC_BULB_MIN_LIT_CURRENT_A && iRes > 0.002 && Math.abs(iB - iRes) < 0.015;
      });
      if (hasUnlitSeriesBulb) {
        hasHighResistorBlocking = true;
        blockingResistorOhm = Math.max(blockingResistorOhm, el.resistanceOhm);
      }
    }
  }

  // Kiểm tra dòng qua từng sợi dây và điện thế tại từng cọc
  const wireCurrentA: Record<string, number> = {};
  const terminalVoltageV: Record<string, number> = {};
  const terminalsByInstance = new Map<string, string[]>();
  for (const terminalKey of terminalWireCount.keys()) {
    const iid = terminalKey.slice(0, terminalKey.lastIndexOf(':'));
    const list = terminalsByInstance.get(iid) ?? [];
    list.push(terminalKey);
    terminalsByInstance.set(iid, list);
  }
  const currentByTerminalKey = new Map<string, number>();
  for (const el of elements) {
    const c = elementCurrentsById.get(el.id);
    if (!c) continue;
    for (const key of terminalsByInstance.get(el.instanceId) ?? []) {
      const root = dsu.find(key);
      if (root === el.nodePos || root === el.nodeNeg) {
        currentByTerminalKey.set(key, Math.max(currentByTerminalKey.get(key) ?? 0, c.currentA));
      }
    }
  }
  for (const w of wires) {
    if (!w.fromInstanceId || !w.fromTerminalId || !w.toInstanceId || !w.toTerminalId) continue;
    const cFrom = currentByTerminalKey.get(makeKey(w.fromInstanceId, w.fromTerminalId));
    const cTo = currentByTerminalKey.get(makeKey(w.toInstanceId, w.toTerminalId));
    if (cFrom === undefined && cTo === undefined) {
      wireCurrentA[w.id] = 0;
    } else {
      wireCurrentA[w.id] = Math.min(cFrom ?? Infinity, cTo ?? Infinity);
    }
  }
  for (const terminalKey of terminalWireCount.keys()) {
    terminalVoltageV[terminalKey] = nodePotentials.get(dsu.find(terminalKey)) ?? 0;
  }

  // Kiểm tra ĐOẢN MẠCH:
  // 1) Dòng tổng nguồn hoặc dòng Ampe kế vượt 4.0A (kể cả đoản mạch 1 nhánh trong mạch song song)
  // 2) Nối tắt trực tiếp 2 cực của 1 pin (directBatteryShortCell)
  const isShortCircuit =
    Boolean(directBatteryShortCell) ||
    totalSourceCurrentA > I_SHORT_CIRCUIT_THRESHOLD_A ||
    Math.abs(ammeterReadingA) > I_SHORT_CIRCUIT_THRESHOLD_A;

  // Xây dựng danh sách cảnh báo & giải thích nguyên nhân
  const circuitAlerts: DcCircuitAlert[] = [];

  if (isShortCircuit) {
    const shortTotalI = directBatteryShortCell
      ? Math.max(totalSourceCurrentA, Math.abs(directBatteryShortCell.emfVolts) / R_BATTERY_CELL_INTERNAL_OHM)
      : totalSourceCurrentA;

    for (const inst of visibleInstances) {
      const arch = archetypeLookup(inst);
      if (arch === 'dc-ammeter') {
        const st = deviceStates[inst.instanceId];
        const rMax = st?.ammeterRangeMaxA ?? 0.6;
        const amEl = elements.find((e) => e.instanceId === inst.instanceId && e.kind === 'ammeter');
        if (amEl || directBatteryShortCell) {
          const slamAngle = computeMeterNeedleAngle(rMax * 1.1, rMax, false);
          if (st) {
            st.ammeterReadingA = Number(shortTotalI.toFixed(2));
            st.ammeterNeedleAngleRad = slamAngle;
          }
          ammeterNeedleAngleRad = slamAngle;
          ammeterReadingA = Number(shortTotalI.toFixed(2));
        }
      }
      if (arch === 'dc-light-bulb-126') {
        const st = deviceStates[inst.instanceId];
        if (st) {
          st.bulbCurrentA = 0;
          st.bulbVoltageV = 0;
          st.bulbPowerW = 0;
          st.bulbWillBurn = false;
          st.bulbOverheated = false;
          st.bulbBrightnessLevel = st.bulbBurned ? 'burned' : 'off';
        }
      }
    }

    circuitAlerts.push({
      code: 'SHORT_CIRCUIT',
      severity: 'error',
      messageVi:
        'NGUY HIỂM: ĐOẢN MẠCH! Dòng điện tăng vọt (> 4A) — toàn bộ đèn đã tắt và cầu chì 1A (nếu có) sẽ đứt để bảo vệ mạch.',
    });

    return finish(
      {
        isCircuitClosed: true,
        isShortCircuit: true,
        sourceVoltageV: usefulVoltageV || Math.abs(directBatteryShortCell?.emfVolts ?? 1.5),
        usefulVoltageV: usefulVoltageV || Math.abs(directBatteryShortCell?.emfVolts ?? 1.5),
        totalCurrentA: shortTotalI,
        equivalentResistanceOhm: 0.05,
        bulbCurrentA: 0,
        bulbVoltageV: 0,
        bulbPowerW: 0,
        rheostatEffectiveOhm,
        ammeterReadingA,
        ammeterRangeMaxA,
        ammeterNeedleAngleRad,
        voltmeterReadingV,
        voltmeterRangeMaxV,
        voltmeterNeedleAngleRad,
        deviceStates,
      },
      {
        wireCurrentA,
        terminalVoltageV,
        fuseCurrentA: maxFuseCurrentA,
        circuitAlerts,
        causalReasonVi:
          'NGUY HIỂM: ĐOẢN MẠCH (nối tắt 2 cực nguồn hoặc đặt Ampe kế / cầu dao đóng song song tải)! Toàn bộ đèn tắt ngay.',
      },
    );
  }

  // Cảnh báo các sự cố không gây đoản mạch
  if (fuseBlownIds.length > 0) {
    circuitAlerts.push({
      code: 'FUSE_BLOWN',
      severity: 'error',
      messageVi: 'Cầu chì 1A đã đứt! Hãy bấm thay cầu chì mới.',
    });
  }

  if (opposingBatteries) {
    circuitAlerts.push({
      code: 'OPPOSING_BATTERIES',
      severity: 'error',
      messageVi: 'Lắp xung khắc 2 pin (triệt tiêu điện áp)!',
    });
  }

  if (voltmeterBlockingMain || voltmeterBlockingBranchOnly) {
    circuitAlerts.push({
      code: 'VOLTMETER_IN_SERIES',
      severity: 'error',
      messageVi: 'SAI: Vôn kế đang mắc nối tiếp làm chặn dòng điện!',
    });
  }

  if (ammeterReversed || voltmeterReversed) {
    circuitAlerts.push({
      code: 'REVERSED_POLARITY',
      severity: 'error',
      messageVi: 'Cắm ngược cực! Kim đồng hồ bị lệch trái vạch 0 — hãy đảo lại dây (+) và (-).',
    });
  }

  if (ammeterOverRange) {
    circuitAlerts.push({
      code: 'AMMETER_OVER_RANGE',
      severity: 'warning',
      messageVi: 'QUÁ THANG ĐO 0.6A: Hãy chuyển sang cọc 3A!',
    });
  }

  if (anyBulbOverloaded) {
    circuitAlerts.push({
      code: 'BULB_OVERLOAD',
      severity: 'warning',
      messageVi: 'CẢNH BÁO QUÁ TẢI: Dòng qua bóng đèn vượt 0.45A (sáng chói quá áp)!',
    });
  }

  if (rheostatEndToEndWarnings.length > 0) {
    const activeEndToEnd = rheostatEndToEndWarnings.some((rw) => {
      const iAc = elementCurrentsById.get(`${rw.instanceId}_rheo_ac`)?.currentA ?? 0;
      return iAc > 0.01;
    });
    if (activeEndToEnd) {
      circuitAlerts.push({
        code: 'RHEOSTAT_NO_WIPER',
        severity: 'warning',
        messageVi:
          'Đang nối qua 2 đầu cố định 20Ω của biến trở nên con chạy không có tác dụng — hãy chuyển 1 dây sang cọc giữa (WIPER).',
      });
    }
  }

  if (hasHighResistorBlocking) {
    circuitAlerts.push({
      code: 'HIGH_RESISTOR',
      severity: 'info',
      messageVi: `Điện trở ${blockingResistorOhm}Ω quá lớn làm dòng qua đèn < 0.05A. Hãy hạ trị số xuống 10–20Ω để đèn sáng.`,
    });
  }

  // Xác định câu giải thích nguyên nhân (causalReasonVi) cho trạng thái hiện tại
  let causalReasonVi = '';
  const anyBulbLit = bulbInstances.some(
    ({ inst }) => (deviceStates[inst.instanceId]?.bulbCurrentA ?? 0) >= DC_BULB_MIN_LIT_CURRENT_A,
  );

  if (opposingBatteries) {
    causalReasonVi = 'Lắp xung khắc 2 pin (nối cùng cực hoặc ngược chiều) khiến điện áp triệt tiêu về 0V.';
  } else if (fuseBlownIds.length > 0 && !anyBulbLit) {
    causalReasonVi = 'Cầu chì 1A đã đứt làm hở mạch — hãy bấm "Thay cầu chì mới".';
  } else if (bulbBurnedIds.length > 0 && !anyBulbLit) {
    causalReasonVi = 'Bóng đèn đã cháy dây tóc — hãy bấm "Thay bóng đèn mới".';
  } else if (voltmeterBlockingMain) {
    causalReasonVi = 'Vôn kế (10 000Ω) đang mắc nối tiếp vào mạch chính làm chặn dòng điện, toàn bộ đèn tắt.';
  } else if (voltmeterBlockingBranchOnly) {
    causalReasonVi = 'Nhánh có Vôn kế mắc nối tiếp bị chặn dòng (đèn nhánh đó tắt), nhánh song song còn lại vẫn sáng bình thường.';
  } else if (hasHighResistorBlocking) {
    causalReasonVi = `Điện trở ${blockingResistorOhm}Ω mắc nối tiếp quá lớn khiến dòng < 0.05A — hãy hạ xuống 10–20Ω.`;
  } else if (anyBulbLit) {
    if (anyBulbOverloaded) {
      causalReasonVi = 'Mạch kín nhưng dòng > 0.45A — bóng đèn đang sáng chói quá áp!';
    } else if (ammeterOverRange) {
      causalReasonVi = 'Mạch hoạt động bình thường nhưng dòng vượt 0.6A — hãy chuyển sang cọc 3A trên Ampe kế.';
    } else if (ammeterReversed || voltmeterReversed) {
      causalReasonVi = 'Đèn sáng bình thường nhưng đồng hồ đo đang bị cắm ngược cực (+)/(-).';
    } else if (rheostatEndToEndWarnings.length > 0) {
      causalReasonVi = 'Đang nối qua 2 đầu cố định 20Ω của biến trở (con chạy chưa cắm nên không chỉnh được độ sáng).';
    } else if (bulbInstances.some(({ inst }) => (deviceStates[inst.instanceId]?.bulbCurrentA ?? 0) < DC_BULB_MIN_LIT_CURRENT_A)) {
      causalReasonVi = 'Nhánh có cầu dao mở hoặc đứt dây đã tắt; nhánh kín còn lại vẫn sáng bình thường.';
    } else {
      causalReasonVi = `Mạch điện kín hoạt động ổn định với nguồn hữu ích U = ${usefulVoltageV.toFixed(1)}V.`;
    }
  } else {
    // Mạch không có đèn sáng (< 0.05A) — chẩn đoán chính xác nguyên nhân mạch hở / 0V
    if (hasHolder && !summarySlot1Inserted && !summarySlot2Inserted) {
      causalReasonVi = 'Chưa lắp Pin Con Ó vào khay nguồn (0V)!';
    } else if (deadBatteryHolders.length > 0) {
      causalReasonVi = 'Pin đã hết điện (0V) — hãy bấm "Thay pin mới".';
    } else if (wiredEmptyBatteryTrays.length > 0) {
      const t = wiredEmptyBatteryTrays[0];
      causalReasonVi = `Đang cắm dây vào Khay ${t.tray} chưa có pin — hãy lắp Pin Con Ó vào Khay ${t.tray} hoặc chuyển dây sang khay có pin.`;
    } else if (missingBridgeBetweenTrays) {
      causalReasonVi = 'Thiếu dây cầu nối giữa Khay 1 và Khay 2 (ví dụ nối BAT1+ ↔ BAT2-)!';
    } else if (wiredOpenSwitches.length > 0) {
      causalReasonVi = 'Cầu dao K đang MỞ — hãy gạt đóng lưỡi cầu dao để khép kín mạch.';
    } else if (bulbSingleTerminalFaults.length > 0) {
      causalReasonVi = 'Đang cắm 2 dây vào cùng 1 cọc của bóng đèn (cọc còn lại bỏ trống)!';
    } else if (dualPositiveMeters.length > 0) {
      causalReasonVi = 'Đồng hồ đo đang cắm vào 2 cọc dương mà bỏ trống cọc âm (-)!';
    } else if (hasHalfLooseWire || bulbPartialWiredFaults.length > 0) {
      causalReasonVi = 'Mạch đang HỞ (có đầu dây chưa cắm hoặc cọc đèn mới nối 1 bên).';
    } else if (!anyBulbInCircuit && totalSourceCurrentA >= 0.005) {
      causalReasonVi = 'Mạch kín đang chạy qua tải điện trở/biến trở (bóng đèn chưa nối vào mạch).';
    } else {
      causalReasonVi = 'Mạch đang HỞ hoặc chưa khép vòng kín về 2 cực nguồn pin.';
    }
  }

  // Xác định isCircuitClosed và equivalentResistanceOhm tổng quát
  const isCircuitClosed = totalSourceCurrentA >= 0.005;
  const equivalentResistanceOhm = isCircuitClosed && totalSourceCurrentA > 1e-4
    ? (usefulVoltageV > 0 ? usefulVoltageV / totalSourceCurrentA : 0)
    : totalSourceCurrentA > 1e-5
      ? R_VOLTMETER_OHM
      : Infinity;

  // Nếu là mạch Định luật Ohm (dc-power-supply + dc-resistor, không có bóng đèn), đồng bộ kết quả thực nghiệm (Joule heating + airTemperatureC + ±1 LSD)
  let ohmsLawSnapshot: RealisticOhmsLawResult | null = null;
  if (hasPowerSupplyInScene && !anyBulbInCircuit && !isShortCircuit) {
    const psuInst = visibleInstances.find(
      (i) => archetypeLookup(i) === 'dc-power-supply',
    );
    const resInst = visibleInstances.find(
      (i) => archetypeLookup(i) === 'dc-resistor',
    );
    const swInst = visibleInstances.find(
      (i) => archetypeLookup(i) === 'dc-knife-switch',
    );
    const rheoInst = visibleInstances.find(
      (i) => archetypeLookup(i) === 'dc-rheostat-20',
    );
    if (psuInst && resInst) {
      const psuClosed =
        psuInst.instanceState.switchClosed !== false &&
        psuInst.instanceState.isPoweredOn !== false;
      const knifeClosed = swInst ? Boolean(swInst.instanceState.switchClosed) : true;
      const isClosedCircuit = isCircuitClosed && psuClosed && knifeClosed;
      const uSet = Math.max(
        0,
        Math.min(12, psuInst.instanceState.supplyVoltageV ?? 6.0),
      );
      const rNominal = resInst.instanceState.resistanceOhm ?? 10;
      const rheoEl = rheoInst
        ? elements.find((e) => e.instanceId === rheoInst.instanceId && e.kind === 'rheostat_ac')
        : undefined;
      const rRheo = rheoEl
        ? deviceStates[rheoInst!.instanceId]?.rheostatEffectiveOhm ?? 0
        : 0;
      ohmsLawSnapshot = computeRealisticOhmsLaw({
        sourceVoltageV: uSet,
        nominalResistorOhm: rNominal,
        rheostatOhm: rRheo,
        airTemperatureC,
        isSwitchClosed: isClosedCircuit,
        includeMeterLsdError: true,
      });

      if (isClosedCircuit && !ammeterReversed && !voltmeterReversed) {
        ammeterReadingA = ohmsLawSnapshot.measuredCurrentA;
        ammeterNeedleAngleRad = computeMeterNeedleAngle(
          ammeterReadingA,
          ammeterRangeMaxA,
          false,
        );
        voltmeterReadingV = ohmsLawSnapshot.measuredVoltageV;
        voltmeterNeedleAngleRad = computeMeterNeedleAngle(
          voltmeterReadingV,
          voltmeterRangeMaxV,
          false,
        );
        totalSourceCurrentA = ohmsLawSnapshot.trueAmmeterCurrentA;
        for (const inst of visibleInstances) {
          const a = archetypeLookup(inst);
          const st = deviceStates[inst.instanceId];
          if (!st) continue;
          if (a === 'dc-ammeter') {
            st.ammeterReadingA = ohmsLawSnapshot.measuredCurrentA;
            st.ammeterNeedleAngleRad = computeMeterNeedleAngle(
              ohmsLawSnapshot.measuredCurrentA,
              st.ammeterRangeMaxA ?? 0.6,
              false,
            );
          } else if (a === 'dc-voltmeter') {
            st.voltmeterReadingV = ohmsLawSnapshot.measuredVoltageV;
            st.voltmeterNeedleAngleRad = computeMeterNeedleAngle(
              ohmsLawSnapshot.measuredVoltageV,
              st.voltmeterRangeMaxV ?? 6.0,
              false,
            );
          } else if (a === 'dc-resistor') {
            st.resistorVoltageV = ohmsLawSnapshot.measuredVoltageV;
            st.resistorCurrentA = ohmsLawSnapshot.measuredCurrentA;
            st.resistorPowerW = Number(
              (ohmsLawSnapshot.trueResistorCurrentA ** 2 * ohmsLawSnapshot.resistorAtTempOhm).toFixed(3),
            );
          }
        }
      }
    }
  }

  return {
    ...finish(
      {
        isCircuitClosed,
        isShortCircuit: false,
        sourceVoltageV: usefulVoltageV,
        usefulVoltageV,
        totalCurrentA: isCircuitClosed ? totalSourceCurrentA : totalSourceCurrentA > 1e-5 ? totalSourceCurrentA : 0,
        equivalentResistanceOhm,
        bulbCurrentA: maxBulbCurrentA,
        bulbVoltageV: primaryBulbVoltageV,
        bulbPowerW: primaryBulbPowerW,
        rheostatEffectiveOhm,
        ammeterReadingA: isCircuitClosed || ammeterReversed ? ammeterReadingA : 0,
        ammeterRangeMaxA,
        ammeterNeedleAngleRad: isCircuitClosed || ammeterReversed
          ? ammeterNeedleAngleRad
          : computeMeterNeedleAngle(0, ammeterRangeMaxA, false),
        voltmeterReadingV,
        voltmeterRangeMaxV,
        voltmeterNeedleAngleRad,
        deviceStates,
      },
      {
        wireCurrentA,
        terminalVoltageV,
        fuseCurrentA: maxFuseCurrentA,
        circuitAlerts,
        causalReasonVi,
      },
    ),
    ohmsLawSnapshot,
  };
}

/* ------------------------------------------------------------------ */
/* Cầu nối cho dụng cụ AI: kim đồng hồ đo theo dòng/áp mạch thật      */
/* ------------------------------------------------------------------ */

export function resolveAiMeterCircuitValue(
  archetype: string | undefined,
  controlStateKey: string | undefined,
  controlMin: number,
  controlMax: number,
  deviceState: DcCircuitDeviceCalculatedState | undefined,
  isWired: boolean,
): number | null {
  if (!isWired || controlStateKey !== 'multimeterValue' || !deviceState) {
    return null;
  }
  let reading: number | undefined;
  if (archetype === 'dc-ammeter') {
    reading = deviceState.ammeterReadingA;
  } else if (archetype === 'dc-voltmeter') {
    reading = deviceState.voltmeterReadingV;
  } else {
    return null;
  }
  if (typeof reading !== 'number' || !Number.isFinite(reading)) return null;
  const lo = Number.isFinite(controlMin) ? controlMin : 0;
  const hi =
    Number.isFinite(controlMax) && controlMax > lo ? controlMax : lo + 1;
  return Math.max(lo, Math.min(hi, reading));
}

export function resolveAiRheostatSliderRatio(
  multimeterValue: number | undefined,
  maxOhm: number,
): number {
  const max = Number.isFinite(maxOhm) && maxOhm > 0 ? maxOhm : 20;
  const ohm =
    typeof multimeterValue === 'number' && Number.isFinite(multimeterValue)
      ? multimeterValue
      : max * 0.4;
  return Math.max(0, Math.min(1, ohm / max));
}
