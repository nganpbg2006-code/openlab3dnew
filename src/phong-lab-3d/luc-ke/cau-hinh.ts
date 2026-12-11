export type DynamometerId = '1N' | '2.5N' | '5N';

export interface DynamometerSpec {
  id: DynamometerId;
  label: string;
  maxForce: number;
  division: number;
  totalTicks: number;
  majorEveryTicks: number;
  mediumEveryTicks: number;
  formatTickLabel: (value: number) => string;
  xPosition: number;
  coils: number;
  wireRadius: number;
  helixRadius: number;
  recoilStiffness: number;
  recoilDamping: number;
}

export const DYNAMO_DIM = {
  TUBE_HEIGHT: 1.65, // 16.5 cm (1 unit = 10 cm)
  TUBE_RADIUS: 0.10, // diameter = 2.0 cm
  CORE_RADIUS: 0.082, // yellow core inside clear acrylic tube
  FACE_Z: 0.036, // flat front scale plate Z position (facing +Z)
  FACE_HALF_W: 0.0735, // exact chord half-width at FACE_Z
  FACE_WIDTH: 0.147,
  HEADER_TOP: 0.77,
  HEADER_BOTTOM: 0.36,
  SCALE_TOP: 0.36,
  SCALE_BOTTOM: -0.77,
  FACE_HEIGHT: 1.54, // HEADER_TOP - SCALE_BOTTOM
  SLOT_HALF_W: 0.0185, // 3.7 mm central viewing slot width = 0.037
  SLOT_TOP: 0.355, // reveals upper spring coils even at 0 N
  SLOT_BOTTOM: -0.705, // leaves room below max force
  Y_ZERO: 0.28, // 0 N datum line in local body coords
  Y_MAX: -0.67, // GHĐ datum line in local body coords
  L_SCALE: 0.95, // 9.5 cm total travel
  SPRING_TOP_Y: 0.56, // top anchor inside upper yellow header
  BODY_CENTER_Y: 2.26, // Keeps bottom hook above y=0 floor even at max pull
} as const;

export const LAB_STAND_DIM = {
  // Retort stand (1 unit = 10 cm)
  POLE_X: -1.55,
  POLE_Z: -0.35,
  BASE_W: 1.5, // 15 cm
  BASE_D: 2.2, // 22 cm
  BASE_H: 0.09,
  POLE_HEIGHT: 4.86, // 48.6 cm tall pole
  CLAMP_Y: 4.6,
  CROSSBAR_Z: -0.25,
  CROSSBAR_START_X: -1.78,
  CROSSBAR_END_X: 1.24,
  RING_CENTER_Y: 4.46,
  RING_HANG_Y: 4.42, // exact inner bottom rim contact point for top hook
  HOOK_PIVOT_Y: 1.132, // exact local Y of dynamometer top hook inner bend
  HANG_SLOTS_X: [-0.45, 0.23, 0.91] as readonly [number, number, number],
  SNAP_RADIUS: 0.72,
  // Lab benchtop resting coordinates (dynamometers lying flat, scale facing +Y)
  TABLE_WIDTH: 5.2,
  TABLE_DEPTH: 3.4,
  TABLE_THICKNESS: 0.14,
  TABLE_REST_Y: 0.105, // TUBE_RADIUS + 0.005 flush on y=0 tabletop
  TABLE_REST_Z: 0.68, // Open front space clear of stand base
} as const;

export const DYNAMOMETER_SPECS: readonly DynamometerSpec[] = [
  {
    id: '1N',
    label: '1N',
    maxForce: 1.0,
    division: 0.02,
    totalTicks: 50,
    majorEveryTicks: 5, // 0, 0.1, 0.2 ... 1.0
    mediumEveryTicks: 0,
    formatTickLabel: (v: number) => (v === 0 ? '0' : v.toFixed(1)),
    xPosition: -0.45,
    coils: 24,
    wireRadius: 0.0026,
    helixRadius: 0.0132,
    recoilStiffness: 240,
    recoilDamping: 11.5,
  },
  {
    id: '2.5N',
    label: '2.5N',
    maxForce: 2.5,
    division: 0.05,
    totalTicks: 50,
    majorEveryTicks: 10, // 0, 0.5, 1.0, 1.5, 2.0, 2.5
    mediumEveryTicks: 5, // 0.25, 0.75, 1.25, 1.75, 2.25
    formatTickLabel: (v: number) => (v === 0 ? '0' : v.toFixed(1)),
    xPosition: 0.23,
    coils: 20,
    wireRadius: 0.0033,
    helixRadius: 0.0136,
    recoilStiffness: 340,
    recoilDamping: 14.0,
  },
  {
    id: '5N',
    label: '5N',
    maxForce: 5.0,
    division: 0.1,
    totalTicks: 50,
    majorEveryTicks: 5, // 0, 0.5, 1.0 ... 5.0
    mediumEveryTicks: 0,
    formatTickLabel: (v: number) => (v === 0 ? '0' : v.toFixed(1)),
    xPosition: 0.91,
    coils: 17,
    wireRadius: 0.004,
    helixRadius: 0.014,
    recoilStiffness: 460,
    recoilDamping: 16.5,
  },
] as const;
