/**
 * Kẹp gắp — Smart Pickup & Release (đặc tả Tran 2026-12-05).
 *
 * Module thuần (không import three/React): định tuyến gắp/thả của kẹp —
 * kẹp đang cầm gì, gần mẫu nào thì gắp được, gần mục tiêu nào thì thả
 * được. Cả đường kéo-thả (slot trong LabViewport3D) và nút "Gắp mẫu" /
 * "Thả mẫu" trong panel kẹp đều dùng chung các quy tắc này.
 *
 * Mẫu gắp được: mẩu Na (lọ đã mở nắp), viên Zn (lọ Zn đã mở nắp),
 * mẩu giấy pH/quỳ (đang nằm trên bàn, chưa đo), dây sắt xoắn (chưa
 * chuẩn bị). Mục tiêu thả: muỗng đốt (Na), đèn cồn (hơ nóng dây),
 * bình Cl₂ (đưa dây vào), cốc/bình nhận (Zn), bình có dung dịch
 * (nhúng giấy), mặt kính đồng hồ / bàn (đặt mẩu giấy xuống).
 * KHÔNG có lá khoai lang trong danh sách này (đính chính Tran 00:03).
 */
import { resolveTongsSodiumGrabTarget } from './kep-gap-gap-natri';

/** Bán kính nhận diện mẫu/mục tiêu của kẹp (m) — cùng ngưỡng các slot. */
export const TONGS_GRAB_RADIUS_M = 0.175;

export type TongsHeldKind = 'none' | 'zinc' | 'ph-strip' | 'iron-wire';

export type TongsGrabKind =
  | 'sodium-na-cl'
  | 'sodium-na-h2o'
  | 'zinc'
  | 'ph-strip'
  | 'iron-wire';

export type TongsNearbyAction = {
  /** 'grab' = gắp mẫu gần kẹp; 'drop' = thả mẫu đang cầm. */
  action: 'grab' | 'drop';
  /** Slot tương ứng trong LabViewport3D (để nút bấm chạy đúng handler). */
  slot: string;
  kind: TongsGrabKind;
  targetInstanceId: string | null;
  /** Nhãn tiếng Việt cho nút bấm. */
  labelVi: string;
  distanceM: number;
};

export interface TongsPeerState {
  naClSodiumCapOpen?: boolean;
  capOpen?: boolean;
  feClTongsHoldingWire?: boolean;
  feClWireInFlask?: boolean;
  naClSpoonLoaded?: boolean;
  phStripState?: 'fresh' | 'measured';
  litmusStripState?: 'fresh' | 'measured';
  attachedToInstanceId?: string | null;
  baseLiquidLevelMl?: number;
  liquidLevelMl?: number;
}

export interface TongsPeer {
  instanceId: string;
  archetype: string;
  positionM: [number, number, number];
  state: TongsPeerState;
}

export interface TongsHeldState {
  naClTongsHolding?: boolean;
  tongsHeldKind?: TongsHeldKind;
  /** Khối lượng chất rắn kẹp đang giữ (g) — hạt kẽm 5,0 g/lần. */
  tongsHeldSolidMassG?: number;
}

/** Kẹp đang cầm mẫu nào đó (mẩu natri NaCl hoặc một tongsHeldKind). */
export function isTongsHolding(st: TongsHeldState): boolean {
  return (
    Boolean(st.naClTongsHolding) ||
    (st.tongsHeldKind !== undefined && st.tongsHeldKind !== 'none')
  );
}

/** Kẹp đang trống (không cầm mẫu nào). */
export function isTongsEmpty(st: TongsHeldState): boolean {
  return !isTongsHolding(st);
}

const RECEIVING_VESSEL_ARCHES = new Set([
  'graduated-cylinder',
  'beaker-250',
  'beaker-bomex-100',
  'thermal-heating-vessel',
  'overflow-can',
  'erlenmeyer-flask',
  'porcelain-dish',
  'evaporating-porcelain-dish',
  'distillation-flask',
  'glass-basin',
  'petri-dish',
  'test-tube',
]);

function isReceivingVesselArch(arch: string): boolean {
  return RECEIVING_VESSEL_ARCHES.has(arch);
}

function isStripArch(arch: string): boolean {
  return (
    arch === 'ph-paper-strip' ||
    arch === 'litmus-paper-strip-blue' ||
    arch === 'litmus-paper-strip-red'
  );
}

function isStripFresh(peer: TongsPeer): boolean {
  const st = peer.state;
  if (st.attachedToInstanceId) return false;
  if (peer.archetype === 'ph-paper-strip') {
    return (st.phStripState ?? 'fresh') === 'fresh';
  }
  return (st.litmusStripState ?? 'fresh') === 'fresh';
}

function distXZ(
  a: [number, number, number],
  b: [number, number, number],
): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

export interface TongsNearbyContext {
  naClFlaskPresent: boolean;
  naClSodiumTaken: boolean;
  naH2ODishPresent: boolean;
  naH2OBlockOnDish: boolean;
}

const GRAB_LABELS: Record<TongsGrabKind, string> = {
  'sodium-na-cl': 'Gắp mẩu natri',
  'sodium-na-h2o': 'Gắp khối natri',
  zinc: 'Gắp hạt kẽm',
  'ph-strip': 'Gắp mẩu giấy',
  'iron-wire': 'Gắp dây sắt',
};

const DROP_LABELS: Record<string, string> = {
  'tongs-drop-sodium-spoon': 'Thả mẩu natri vào muỗng đốt',
  'tongs-heat-wire': 'Hơ nóng dây sắt trên đèn cồn',
  'tongs-insert-wire': 'Đưa dây sắt vào bình clo',
  'tongs-drop-solid': 'Thả hạt kẽm vào bình',
  'tongs-drop-strip': 'Nhúng mẩu giấy vào dung dịch',
  'tongs-putdown-strip': 'Đặt mẩu giấy xuống bàn',
};

/**
 * Tìm hành động gắp/thả gần nhất của kẹp tại vị trí cho trước.
 * Kẹp đang trống → tìm mẫu gắp được gần nhất; kẹp đang cầm mẫu → tìm
 * mục tiêu thả đúng cặp gần nhất. Ngoài bán kính 0,175 m → null.
 */
export function findTongsNearbyAction(
  tongsPos: [number, number, number],
  held: TongsHeldState,
  peers: TongsPeer[],
  ctx: TongsNearbyContext,
): TongsNearbyAction | null {
  let best: TongsNearbyAction | null = null;
  const consider = (candidate: TongsNearbyAction | null) => {
    if (!candidate) return;
    if (!best || candidate.distanceM < best.distanceM) best = candidate;
  };

  if (isTongsEmpty(held)) {
    for (const peer of peers) {
      const d = distXZ(tongsPos, peer.positionM);
      if (d >= TONGS_GRAB_RADIUS_M) continue;
      if (
        peer.archetype === 'chemical-bottle-na-metal' &&
        Boolean(peer.state.naClSodiumCapOpen)
      ) {
        const target = resolveTongsSodiumGrabTarget(
          ctx.naClFlaskPresent,
          ctx.naClSodiumTaken,
          ctx.naH2ODishPresent,
          ctx.naH2OBlockOnDish,
        );
        if (target === null) continue;
        const kind: TongsGrabKind =
          target === 'na-cl' ? 'sodium-na-cl' : 'sodium-na-h2o';
        consider({
          action: 'grab',
          slot: 'tongs-grab-sodium',
          kind,
          targetInstanceId: peer.instanceId,
          labelVi: GRAB_LABELS[kind],
          distanceM: d,
        });
      } else if (
        peer.archetype === 'chemical-bottle-zn' &&
        Boolean(peer.state.capOpen)
      ) {
        consider({
          action: 'grab',
          slot: 'tongs-grab-zinc',
          kind: 'zinc',
          targetInstanceId: peer.instanceId,
          labelVi: GRAB_LABELS.zinc,
          distanceM: d,
        });
      } else if (
        peer.archetype === 'iron-wire-coil' &&
        !peer.state.feClTongsHoldingWire &&
        !peer.state.feClWireInFlask
      ) {
        consider({
          action: 'grab',
          slot: 'tongs-grab-wire',
          kind: 'iron-wire',
          targetInstanceId: peer.instanceId,
          labelVi: GRAB_LABELS['iron-wire'],
          distanceM: d,
        });
      } else if (isStripArch(peer.archetype) && isStripFresh(peer)) {
        consider({
          action: 'grab',
          slot: 'tongs-grab-phstrip',
          kind: 'ph-strip',
          targetInstanceId: peer.instanceId,
          labelVi: GRAB_LABELS['ph-strip'],
          distanceM: d,
        });
      }
    }
    return best;
  }

  // Kẹp đang cầm mẫu — tìm mục tiêu thả đúng cặp.
  const kind: TongsGrabKind = held.naClTongsHolding
    ? 'sodium-na-cl'
    : held.tongsHeldKind === 'zinc'
      ? 'zinc'
      : held.tongsHeldKind === 'ph-strip'
        ? 'ph-strip'
        : 'iron-wire';
  for (const peer of peers) {
    const d = distXZ(tongsPos, peer.positionM);
    if (d >= TONGS_GRAB_RADIUS_M) continue;
    if (
      held.naClTongsHolding &&
      peer.archetype === 'combustion-spoon' &&
      !peer.state.naClSpoonLoaded
    ) {
      consider({
        action: 'drop',
        slot: 'tongs-drop-sodium-spoon',
        kind,
        targetInstanceId: peer.instanceId,
        labelVi: DROP_LABELS['tongs-drop-sodium-spoon'],
        distanceM: d,
      });
    } else if (
      held.tongsHeldKind === 'iron-wire' &&
      peer.archetype === 'alcohol-burner'
    ) {
      consider({
        action: 'drop',
        slot: 'tongs-heat-wire',
        kind,
        targetInstanceId: peer.instanceId,
        labelVi: DROP_LABELS['tongs-heat-wire'],
        distanceM: d,
      });
    } else if (
      held.tongsHeldKind === 'zinc' &&
      (isReceivingVesselArch(peer.archetype) ||
        peer.archetype === 'watch-glass-dish')
    ) {
      consider({
        action: 'drop',
        slot: 'tongs-drop-solid',
        kind,
        targetInstanceId: peer.instanceId,
        labelVi: DROP_LABELS['tongs-drop-solid'],
        distanceM: d,
      });
    } else if (held.tongsHeldKind === 'ph-strip') {
      const liquidMl =
        peer.state.baseLiquidLevelMl ?? peer.state.liquidLevelMl ?? 0;
      if (isReceivingVesselArch(peer.archetype) && liquidMl > 0.5) {
        consider({
          action: 'drop',
          slot: 'tongs-drop-strip',
          kind,
          targetInstanceId: peer.instanceId,
          labelVi: DROP_LABELS['tongs-drop-strip'],
          distanceM: d,
        });
      } else if (peer.archetype === 'watch-glass-dish') {
        consider({
          action: 'drop',
          slot: 'tongs-putdown-strip',
          kind,
          targetInstanceId: peer.instanceId,
          labelVi: DROP_LABELS['tongs-putdown-strip'],
          distanceM: d,
        });
      }
    }
  }
  // Mẩu giấy đang cầm mà không có bình/mặt kính gần kẹp → đặt xuống bàn
  // ngay tại chỗ kẹp (target null = vị trí kẹp hiện tại).
  if (best === null && held.tongsHeldKind === 'ph-strip') {
    return {
      action: 'drop',
      slot: 'tongs-putdown-strip',
      kind,
      targetInstanceId: null,
      labelVi: DROP_LABELS['tongs-putdown-strip'],
      distanceM: 0,
    };
  }
  return best;
}
