import { LASER_NOZZLE_TIP_X } from './truy-vet-tia';
import type { LaserState, OpticalDeviceType, OpticState, PresetId } from './kieu-du-lieu';

export interface PresetConfig {
  id: PresetId;
  label: string;
  laser: LaserState;
  optic: OpticState;
  showAnnotations: boolean;
  whiteDispersion: boolean;
}

export const DEVICE_LABELS: Record<OpticalDeviceType, string> = {
  prism: 'Lăng kính tam giác đều (A = 60°)',
  converging: 'Thấu kính hội tụ (2 mặt lồi)',
  diverging: 'Thấu kính phân kì (2 mặt lõm)',
  'plano-convex': 'Thấu kính phẳng – lồi',
  'plano-concave': 'Thấu kính phẳng – lõm',
};

export const DEVICE_SHORT_LABELS: Record<OpticalDeviceType, string> = {
  prism: 'Lăng kính',
  converging: 'TK Hội tụ',
  diverging: 'TK Phân kì',
  'plano-convex': 'Phẳng – Lồi',
  'plano-concave': 'Phẳng – Lõm',
};

function makeBeamThroughPoint(
  targetX: number,
  targetZ: number,
  angleRad: number,
  beamOffsetZ: number,
  distanceFromTarget: number,
): { x: number; z: number; angle: number } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const perpX = -sin;
  const perpZ = cos;
  const totalBack = distanceFromTarget + LASER_NOZZLE_TIP_X;
  return {
    x: targetX - totalBack * cos - beamOffsetZ * perpX,
    z: targetZ - totalBack * sin - beamOffsetZ * perpZ,
    angle: angleRad,
  };
}

export function getPresetConfig(id: PresetId): PresetConfig {
  if (id === 'hinh-4-4') {
    return {
      id: 'hinh-4-4',
      label: 'Hình 4.4',
      laser: {
        x: -11.5,
        z: -0.9,
        angle: -0.14,
        beams: [true, false, false],
      },
      optic: {
        type: 'prism',
        x: 2.2,
        z: 0.2,
        angle: 0,
        ior: 1.5,
      },
      showAnnotations: true,
      whiteDispersion: false,
    };
  }

  if (id === 'hinh-5-8') {
    const opticX = 1.5;
    const opticZ = 0;
    const pos = makeBeamThroughPoint(opticX, opticZ, 0.34, -1.35, 8.5);
    return {
      id: 'hinh-5-8',
      label: 'Hình 5.8 (Tâm O)',
      laser: {
        x: pos.x,
        z: pos.z,
        angle: pos.angle,
        beams: [true, false, false],
      },
      optic: {
        type: 'converging',
        x: opticX,
        z: opticZ,
        angle: 0,
        ior: 1.5,
      },
      showAnnotations: true,
      whiteDispersion: false,
    };
  }

  // Default: 'song-song' (3 tia song song - Tìm F')
  return {
    id: 'song-song',
    label: '3 tia song song',
    laser: {
      x: -13.5,
      z: 0,
      angle: 0,
      beams: [true, true, true],
    },
    optic: {
      type: 'converging',
      x: -1.0,
      z: 0,
      angle: 0,
      ior: 1.5,
    },
    showAnnotations: true,
    whiteDispersion: false,
  };
}
