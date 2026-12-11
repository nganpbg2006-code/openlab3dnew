import type {
  AngleArc,
  LaserProjectedLabel,
  LaserState,
  LensMetrics,
  NormalGuide,
  OpticalDeviceType,
  OpticState,
  PrismMetrics,
  RaySegment,
  SimulationResult,
  Vec2,
} from './kieu-du-lieu';
import { computeLensFocusDanger } from './nguy-hiem-lay-net';

export const TABLE_HALF_W = 22.0; // X: -22 to +22 cm
export const TABLE_HALF_D = 14.0; // Z: -14 to +14 cm
export const BEAM_HEIGHT_Y = 0.55;
export const OPTIC_HEIGHT_Y = 1.1;
export const LASER_BODY_LENGTH = 6.0;
export const LASER_BODY_WIDTH = 4.6;
export const LASER_NOZZLE_TIP_X = 3.85; // local X where rays exit nozzles
export const LASER_BEAM_OFFSETS: [number, number, number] = [-1.35, 0, 1.35];
export const PRISM_SIDE = 8.4;
export const LENS_HALF_H = 4.4;

export interface LensSpec {
  halfH: number;
  left:
    | { kind: 'flat'; x: number }
    | { kind: 'arc'; cx: number; r: number; bulgeSign: -1 | 1 };
  right:
    | { kind: 'flat'; x: number }
    | { kind: 'arc'; cx: number; r: number; bulgeSign: -1 | 1 };
  centerThickness: number;
  edgeThickness: number;
  R1: number;
  R2: number;
}

export function getLensSpec(type: Exclude<OpticalDeviceType, 'prism'>): LensSpec {
  const halfH = LENS_HALF_H;
  if (type === 'converging') {
    const r = 11.5;
    const sag = r - Math.sqrt(r * r - halfH * halfH);
    const te = 0.34;
    const tc = te + 2 * sag;
    return {
      halfH,
      left: { kind: 'arc', cx: -tc / 2 + r, r, bulgeSign: -1 },
      right: { kind: 'arc', cx: tc / 2 - r, r, bulgeSign: 1 },
      centerThickness: tc,
      edgeThickness: te,
      R1: r,
      R2: -r,
    };
  }
  if (type === 'diverging') {
    const r = 10.5;
    const sag = r - Math.sqrt(r * r - halfH * halfH);
    const tc = 0.5;
    const te = tc + 2 * sag;
    return {
      halfH,
      left: { kind: 'arc', cx: -tc / 2 - r, r, bulgeSign: 1 },
      right: { kind: 'arc', cx: tc / 2 + r, r, bulgeSign: -1 },
      centerThickness: tc,
      edgeThickness: te,
      R1: -r,
      R2: r,
    };
  }
  if (type === 'plano-convex') {
    const r = 7.0;
    const sag = r - Math.sqrt(r * r - halfH * halfH);
    const te = 0.34;
    const tc = te + sag;
    return {
      halfH,
      left: { kind: 'flat', x: -tc / 2 },
      right: { kind: 'arc', cx: tc / 2 - r, r, bulgeSign: 1 },
      centerThickness: tc,
      edgeThickness: te,
      R1: Infinity,
      R2: -r,
    };
  }
  // plano-concave
  const r = 7.0;
  const sag = r - Math.sqrt(r * r - halfH * halfH);
  const tc = 0.5;
  const te = tc + sag;
  return {
    halfH,
    left: { kind: 'flat', x: -tc / 2 },
    right: { kind: 'arc', cx: tc / 2 + r, r, bulgeSign: -1 },
    centerThickness: tc,
    edgeThickness: te,
    R1: Infinity,
    R2: r,
  };
}

export function computeLensFocalLength(
  type: Exclude<OpticalDeviceType, 'prism'>,
  ior: number,
): number {
  if (!Number.isFinite(ior) || ior <= 1.001) return Infinity;
  const spec = getLensSpec(type);
  const invR1 = Number.isFinite(spec.R1) && spec.R1 !== 0 ? 1 / spec.R1 : 0;
  const invR2 = Number.isFinite(spec.R2) && spec.R2 !== 0 ? 1 / spec.R2 : 0;
  const thickTerm =
    Number.isFinite(spec.R1) && Number.isFinite(spec.R2) && spec.R1 !== 0 && spec.R2 !== 0
      ? ((ior - 1) * spec.centerThickness) / (ior * spec.R1 * spec.R2)
      : 0;
  const power = (ior - 1) * (invR1 - invR2 + thickTerm);
  if (!Number.isFinite(power) || Math.abs(power) < 1e-6) return Infinity;
  return 1 / power;
}

export function getPrismVertices(): [Vec2, Vec2, Vec2] {
  const h = (PRISM_SIDE * Math.sqrt(3)) / 2;
  const A: Vec2 = { x: 0, z: (-2 * h) / 3 }; // Top apex (-Z)
  const B: Vec2 = { x: -PRISM_SIDE / 2, z: h / 3 }; // Bottom-left (+Z)
  const C: Vec2 = { x: PRISM_SIDE / 2, z: h / 3 }; // Bottom-right (+Z)
  return [A, B, C];
}

interface BoundarySegment {
  kind: 'segment';
  a: Vec2;
  b: Vec2;
  normal: Vec2;
  faceIndex: number;
}

interface BoundaryArc {
  kind: 'arc';
  cx: number;
  cz: number;
  r: number;
  bulgeSign: -1 | 1;
  outwardSign: -1 | 1;
  halfH: number;
  faceIndex: number;
}

type BoundaryElement = BoundarySegment | BoundaryArc;

function getOpticBoundaries(type: OpticalDeviceType): BoundaryElement[] {
  if (type === 'prism') {
    const [A, B, C] = getPrismVertices();
    const edges: [Vec2, Vec2, number][] = [
      [A, B, 0],
      [A, C, 1],
      [B, C, 2],
    ];
    return edges.map(([p1, p2, faceIndex]) => {
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const len = Math.hypot(dx, dz);
      let nx = -dz / len;
      let nz = dx / len;
      const midX = (p1.x + p2.x) * 0.5;
      const midZ = (p1.z + p2.z) * 0.5;
      if (nx * midX + nz * midZ < 0) {
        nx = -nx;
        nz = -nz;
      }
      return { kind: 'segment', a: p1, b: p2, normal: { x: nx, z: nz }, faceIndex };
    });
  }

  const spec = getLensSpec(type);
  const elements: BoundaryElement[] = [];

  const leftEdgeX =
    spec.left.kind === 'flat'
      ? spec.left.x
      : spec.left.cx +
        spec.left.bulgeSign * Math.sqrt(spec.left.r * spec.left.r - spec.halfH * spec.halfH);
  const rightEdgeX =
    spec.right.kind === 'flat'
      ? spec.right.x
      : spec.right.cx +
        spec.right.bulgeSign * Math.sqrt(spec.right.r * spec.right.r - spec.halfH * spec.halfH);

  if (spec.left.kind === 'flat') {
    elements.push({
      kind: 'segment',
      a: { x: spec.left.x, z: -spec.halfH },
      b: { x: spec.left.x, z: spec.halfH },
      normal: { x: -1, z: 0 },
      faceIndex: 0,
    });
  } else {
    const isConvex = spec.left.bulgeSign === -1;
    elements.push({
      kind: 'arc',
      cx: spec.left.cx,
      cz: 0,
      r: spec.left.r,
      bulgeSign: spec.left.bulgeSign,
      outwardSign: isConvex ? 1 : -1,
      halfH: spec.halfH,
      faceIndex: 0,
    });
  }

  if (spec.right.kind === 'flat') {
    elements.push({
      kind: 'segment',
      a: { x: spec.right.x, z: -spec.halfH },
      b: { x: spec.right.x, z: spec.halfH },
      normal: { x: 1, z: 0 },
      faceIndex: 1,
    });
  } else {
    const isConvex = spec.right.bulgeSign === 1;
    elements.push({
      kind: 'arc',
      cx: spec.right.cx,
      cz: 0,
      r: spec.right.r,
      bulgeSign: spec.right.bulgeSign,
      outwardSign: isConvex ? 1 : -1,
      halfH: spec.halfH,
      faceIndex: 1,
    });
  }

  elements.push({
    kind: 'segment',
    a: { x: leftEdgeX, z: -spec.halfH },
    b: { x: rightEdgeX, z: -spec.halfH },
    normal: { x: 0, z: -1 },
    faceIndex: 2,
  });
  elements.push({
    kind: 'segment',
    a: { x: leftEdgeX, z: spec.halfH },
    b: { x: rightEdgeX, z: spec.halfH },
    normal: { x: 0, z: 1 },
    faceIndex: 3,
  });

  return elements;
}

function worldToLocal(p: Vec2, center: Vec2, angle: number): Vec2 {
  const dx = p.x - center.x;
  const dz = p.z - center.z;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: dx * c + dz * s,
    z: -dx * s + dz * c,
  };
}

function localToWorld(p: Vec2, center: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: center.x + p.x * c - p.z * s,
    z: center.z + p.x * s + p.z * c,
  };
}

function rotateDir(d: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: d.x * c - d.z * s,
    z: d.x * s + d.z * c,
  };
}

interface HitResult {
  t: number;
  point: Vec2;
  normal: Vec2;
  faceIndex: number;
}

const EPS = 1e-4;

function intersectRaySegment(origin: Vec2, dir: Vec2, seg: BoundarySegment): HitResult | null {
  const vx = seg.b.x - seg.a.x;
  const vz = seg.b.z - seg.a.z;
  const denom = dir.x * vz - dir.z * vx;
  if (Math.abs(denom) < 1e-9) return null;
  const wx = seg.a.x - origin.x;
  const wz = seg.a.z - origin.z;
  const t = (wx * vz - wz * vx) / denom;
  const u = (wx * dir.z - wz * dir.x) / denom;
  if (t > EPS && u >= -1e-6 && u <= 1 + 1e-6) {
    return {
      t,
      point: { x: origin.x + t * dir.x, z: origin.z + t * dir.z },
      normal: seg.normal,
      faceIndex: seg.faceIndex,
    };
  }
  return null;
}

function intersectRayArc(origin: Vec2, dir: Vec2, arc: BoundaryArc): HitResult | null {
  const ox = origin.x - arc.cx;
  const oz = origin.z - arc.cz;
  const b = ox * dir.x + oz * dir.z;
  const c = ox * ox + oz * oz - arc.r * arc.r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtDisc = Math.sqrt(disc);
  const candidates = [-b - sqrtDisc, -b + sqrtDisc];
  let best: HitResult | null = null;
  for (const t of candidates) {
    if (t <= EPS) continue;
    const hx = origin.x + t * dir.x;
    const hz = origin.z + t * dir.z;
    if (Math.abs(hz) > arc.halfH + 1e-6) continue;
    if ((hx - arc.cx) * arc.bulgeSign < -1e-6) continue;
    const nx = ((hx - arc.cx) / arc.r) * arc.outwardSign;
    const nz = ((hz - arc.cz) / arc.r) * arc.outwardSign;
    if (!best || t < best.t) {
      best = {
        t,
        point: { x: hx, z: hz },
        normal: { x: nx, z: nz },
        faceIndex: arc.faceIndex,
      };
    }
  }
  return best;
}

function intersectTableBounds(origin: Vec2, dir: Vec2): number {
  const maxX = TABLE_HALF_W - 0.15;
  const maxZ = TABLE_HALF_D - 0.15;
  let tMin = 60;
  if (Math.abs(dir.x) > 1e-8) {
    const tx = (dir.x > 0 ? maxX - origin.x : -maxX - origin.x) / dir.x;
    if (tx > 0 && tx < tMin) tMin = tx;
  }
  if (Math.abs(dir.z) > 1e-8) {
    const tz = (dir.z > 0 ? maxZ - origin.z : -maxZ - origin.z) / dir.z;
    if (tz > 0 && tz < tMin) tMin = tz;
  }
  return Math.max(0.01, tMin);
}

const SPECTRUM_BANDS: { name: string; color: string; deltaIor: number }[] = [
  { name: 'Đỏ', color: '#EF4444', deltaIor: -0.024 },
  { name: 'Cam', color: '#F97316', deltaIor: -0.015 },
  { name: 'Vàng', color: '#EAB308', deltaIor: -0.006 },
  { name: 'Lục', color: '#22C55E', deltaIor: 0.002 },
  { name: 'Lam', color: '#0EA5E9', deltaIor: 0.012 },
  { name: 'Chàm', color: '#4F46E5', deltaIor: 0.022 },
  { name: 'Tím', color: '#9333EA', deltaIor: 0.034 },
];

interface TraceOutcome {
  segments: RaySegment[];
  exitRay: { origin: Vec2; dir: Vec2 } | null;
  entryHit: { point: Vec2; normal: Vec2; dirIn: Vec2; dirOut: Vec2; faceIndex: number } | null;
  secondHit: {
    point: Vec2;
    normal: Vec2;
    dirIn: Vec2;
    dirOut: Vec2;
    faceIndex: number;
    isTir: boolean;
  } | null;
}

function traceSingleMonochromaticRay(
  worldOrigin: Vec2,
  worldDir: Vec2,
  optic: OpticState,
  boundaries: BoundaryElement[],
  ior: number,
  color: string,
  beamIndex: number,
  intensity: number,
): TraceOutcome {
  let localOrigin = worldToLocal(worldOrigin, { x: optic.x, z: optic.z }, optic.angle);
  let localDir = rotateDir(worldDir, -optic.angle);
  const dLen = Math.hypot(localDir.x, localDir.z);
  if (!Number.isFinite(dLen) || dLen < 1e-9) {
    return {
      segments: [],
      entryHit: null,
      secondHit: null,
      exitRay: null,
    };
  }
  localDir = { x: localDir.x / dLen, z: localDir.z / dLen };

  const segments: RaySegment[] = [];
  let inside = false;
  let entryHit: TraceOutcome['entryHit'] = null;
  let secondHit: TraceOutcome['secondHit'] = null;
  let exitRay: TraceOutcome['exitRay'] = null;

  const MAX_BOUNCES = 8;
  for (let bounce = 0; bounce < MAX_BOUNCES; bounce++) {
    let closest: HitResult | null = null;
    for (const el of boundaries) {
      const hit =
        el.kind === 'segment'
          ? intersectRaySegment(localOrigin, localDir, el)
          : intersectRayArc(localOrigin, localDir, el);
      if (hit && (!closest || hit.t < closest.t)) {
        closest = hit;
      }
    }

    if (!closest) {
      const wStart = localToWorld(localOrigin, { x: optic.x, z: optic.z }, optic.angle);
      const wDir = rotateDir(localDir, optic.angle);
      const tEdge = intersectTableBounds(wStart, wDir);
      const wEnd = { x: wStart.x + wDir.x * tEdge, z: wStart.z + wDir.z * tEdge };
      segments.push({
        start: wStart,
        end: wEnd,
        color,
        intensity,
        isInside: inside,
        beamIndex,
      });
      if (!inside && entryHit) {
        exitRay = { origin: wStart, dir: wDir };
      }
      break;
    }

    const wStart = localToWorld(localOrigin, { x: optic.x, z: optic.z }, optic.angle);
    const wEnd = localToWorld(closest.point, { x: optic.x, z: optic.z }, optic.angle);
    segments.push({
      start: wStart,
      end: wEnd,
      color,
      intensity: inside ? intensity * 0.92 : intensity,
      isInside: inside,
      beamIndex,
    });

    const dotOut = localDir.x * closest.normal.x + localDir.z * closest.normal.z;
    const entering = dotOut < 0;
    const n1 = entering ? 1.0 : ior;
    const n2 = entering ? ior : 1.0;
    const nx = entering ? closest.normal.x : -closest.normal.x;
    const nz = entering ? closest.normal.z : -closest.normal.z;
    const cosI = Math.min(1, Math.max(0, -(localDir.x * nx + localDir.z * nz)));
    const eta = n1 / n2;
    const sin2T = eta * eta * (1 - cosI * cosI);

    let nextDir: Vec2;
    let isTir = false;
    if (sin2T >= 1.0 - 1e-8) {
      isTir = true;
      nextDir = {
        x: localDir.x + 2 * cosI * nx,
        z: localDir.z + 2 * cosI * nz,
      };
    } else {
      const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
      nextDir = {
        x: eta * localDir.x + (eta * cosI - cosT) * nx,
        z: eta * localDir.z + (eta * cosI - cosT) * nz,
      };
      inside = entering;
    }

    const nLen = Math.hypot(nextDir.x, nextDir.z);
    nextDir =
      Number.isFinite(nLen) && nLen >= 1e-9
        ? { x: nextDir.x / nLen, z: nextDir.z / nLen }
        : { x: localDir.x, z: localDir.z };

    const wPoint = wEnd;
    const wOutNormal = rotateDir(closest.normal, optic.angle);
    const wDirIn = rotateDir(localDir, optic.angle);
    const wDirOut = rotateDir(nextDir, optic.angle);

    if (bounce === 0 && entering) {
      entryHit = {
        point: wPoint,
        normal: wOutNormal,
        dirIn: wDirIn,
        dirOut: wDirOut,
        faceIndex: closest.faceIndex,
      };
    } else if (bounce === 1) {
      secondHit = {
        point: wPoint,
        normal: wOutNormal,
        dirIn: wDirIn,
        dirOut: wDirOut,
        faceIndex: closest.faceIndex,
        isTir,
      };
    }

    localOrigin = {
      x: closest.point.x + nextDir.x * 1e-3,
      z: closest.point.z + nextDir.z * 1e-3,
    };
    localDir = nextDir;
  }

  return { segments, exitRay, entryHit, secondHit };
}

function buildPrismMetricsAndGuides(
  primaryOutcome: TraceOutcome | null,
  showAnnotations: boolean,
): {
  metrics: PrismMetrics;
  normals: NormalGuide[];
  angleArcs: AngleArc[];
  labels: LaserProjectedLabel[];
  conclusion: string;
} {
  const normals: NormalGuide[] = [];
  const angleArcs: AngleArc[] = [];
  const labels: LaserProjectedLabel[] = [];

  if (!primaryOutcome || !primaryOutcome.entryHit) {
    return {
      metrics: {
        kind: 'prism',
        hasHit: false,
        i1Deg: null,
        r1Deg: null,
        r2Deg: null,
        i2Deg: null,
        deviationDeg: null,
        totalInternalReflection: false,
      },
      normals,
      angleArcs,
      labels,
      conclusion: 'Di chuyển đèn laser để tia sáng chiếu vào mặt bên của lăng kính.',
    };
  }

  const h1 = primaryOutcome.entryHit;
  const h2 = primaryOutcome.secondHit;
  const angleBetween = (u: Vec2, v: Vec2) => {
    const dot = Math.max(-1, Math.min(1, u.x * v.x + u.z * v.z));
    return (Math.acos(dot) * 180) / Math.PI;
  };

  const i1Deg = angleBetween({ x: -h1.dirIn.x, z: -h1.dirIn.z }, h1.normal);
  const r1Deg = angleBetween(h1.dirOut, { x: -h1.normal.x, z: -h1.normal.z });
  let r2Deg: number | null = null;
  let i2Deg: number | null = null;
  let deviationDeg: number | null = null;
  let tir = false;

  if (h2) {
    r2Deg = angleBetween({ x: -h2.dirIn.x, z: -h2.dirIn.z }, { x: -h2.normal.x, z: -h2.normal.z });
    tir = h2.isTir;
    if (!h2.isTir) {
      i2Deg = angleBetween(h2.dirOut, h2.normal);
      deviationDeg = angleBetween(h1.dirIn, h2.dirOut);
    }
  }

  if (showAnnotations) {
    normals.push({ point: h1.point, normal: h1.normal, length: 2.8 });
    normals.push({
      point: h1.point,
      normal: { x: -h1.normal.x, z: -h1.normal.z },
      length: 2.2,
    });

    const n1OutAng = Math.atan2(h1.normal.z, h1.normal.x);
    const inRevAng = Math.atan2(-h1.dirIn.z, -h1.dirIn.x);
    angleArcs.push({
      center: h1.point,
      startAngle: n1OutAng,
      endAngle: inRevAng,
      radius: 1.35,
      label: 'i₁',
      color: '#38BDF8',
    });
    labels.push({
      id: 'i1',
      text: `i₁=${i1Deg.toFixed(0)}°`,
      x: h1.point.x + Math.cos((n1OutAng + inRevAng) * 0.5) * 1.9,
      z: h1.point.z + Math.sin((n1OutAng + inRevAng) * 0.5) * 1.9,
      color: '#38BDF8',
    });

    if (h2) {
      normals.push({ point: h2.point, normal: h2.normal, length: 2.8 });
      normals.push({
        point: h2.point,
        normal: { x: -h2.normal.x, z: -h2.normal.z },
        length: 2.2,
      });

      if (!h2.isTir && i2Deg !== null) {
        const n2OutAng = Math.atan2(h2.normal.z, h2.normal.x);
        const outAng = Math.atan2(h2.dirOut.z, h2.dirOut.x);
        angleArcs.push({
          center: h2.point,
          startAngle: n2OutAng,
          endAngle: outAng,
          radius: 1.35,
          label: 'i₂',
          color: '#FB7185',
        });
        labels.push({
          id: 'i2',
          text: `i₂=${i2Deg.toFixed(0)}°`,
          x: h2.point.x + Math.cos((n2OutAng + outAng) * 0.5) * 1.95,
          z: h2.point.z + Math.sin((n2OutAng + outAng) * 0.5) * 1.95,
          color: '#FB7185',
        });
      }
    }
  }

  let conclusion = 'Tia ló qua lăng kính luôn bị lệch về phía đáy lăng kính.';
  if (tir) {
    conclusion = 'Xảy ra phản xạ toàn phần tại mặt bên thứ hai do góc tới vượt quá góc giới hạn.';
  }

  return {
    metrics: {
      kind: 'prism',
      hasHit: true,
      i1Deg,
      r1Deg,
      r2Deg,
      i2Deg,
      deviationDeg,
      totalInternalReflection: tir,
    },
    normals,
    angleArcs,
    labels,
    conclusion,
  };
}

export function simulateOptics(
  laser: LaserState,
  optic: OpticState,
  options: {
    showAnnotations: boolean;
    whiteDispersion: boolean;
  },
): SimulationResult {
  const boundaries = getOpticBoundaries(optic.type);
  const segments: RaySegment[] = [];
  const virtualSegments: RaySegment[] = [];

  const laserForward: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };
  const laserPerp: Vec2 = { x: -Math.sin(laser.angle), z: Math.cos(laser.angle) };

  const outcomes: TraceOutcome[] = [];
  const isDispersion = optic.type === 'prism' && options.whiteDispersion;

  LASER_BEAM_OFFSETS.forEach((offsetZ, beamIndex) => {
    if (!laser.beams[beamIndex]) return;

    const nozzleWorld: Vec2 = {
      x: laser.x + LASER_NOZZLE_TIP_X * laserForward.x + offsetZ * laserPerp.x,
      z: laser.z + LASER_NOZZLE_TIP_X * laserForward.z + offsetZ * laserPerp.z,
    };

    if (isDispersion) {
      const centerOutcome = traceSingleMonochromaticRay(
        nozzleWorld,
        laserForward,
        optic,
        boundaries,
        optic.ior,
        '#FFFFFF',
        beamIndex,
        1.0,
      );

      if (centerOutcome.segments.length > 0 && centerOutcome.entryHit) {
        segments.push({
          ...centerOutcome.segments[0],
          color: '#F8FAFC',
          intensity: 1.0,
        });

        const preHit: Vec2 = {
          x: centerOutcome.entryHit.point.x - laserForward.x * 0.02,
          z: centerOutcome.entryHit.point.z - laserForward.z * 0.02,
        };
        SPECTRUM_BANDS.forEach((band) => {
          const bandOutcome = traceSingleMonochromaticRay(
            preHit,
            laserForward,
            optic,
            boundaries,
            Math.max(1.05, optic.ior + band.deltaIor),
            band.color,
            beamIndex,
            0.9,
          );
          bandOutcome.segments.forEach((seg, idx) => {
            if (idx === 0 && Math.hypot(seg.end.x - seg.start.x, seg.end.z - seg.start.z) < 0.05) {
              return;
            }
            segments.push(seg);
          });
        });
      } else {
        segments.push(...centerOutcome.segments);
      }
      outcomes.push(centerOutcome);
    } else {
      const outcome = traceSingleMonochromaticRay(
        nozzleWorld,
        laserForward,
        optic,
        boundaries,
        optic.ior,
        '#FF1E56',
        beamIndex,
        1.0,
      );
      segments.push(...outcome.segments);
      outcomes.push(outcome);

      if (
        (optic.type === 'diverging' || optic.type === 'plano-concave') &&
        outcome.exitRay
      ) {
        const backOrigin = outcome.exitRay.origin;
        const backDir = { x: -outcome.exitRay.dir.x, z: -outcome.exitRay.dir.z };
        const fLen = Math.abs(computeLensFocalLength(optic.type, optic.ior));
        const extLen = Math.min(20, Math.max(12, fLen + 3));
        virtualSegments.push({
          start: backOrigin,
          end: {
            x: backOrigin.x + backDir.x * extLen,
            z: backOrigin.z + backDir.z * extLen,
          },
          color: '#F472B6',
          intensity: 0.7,
          isVirtual: true,
          beamIndex,
        });
      }
    }
  });

  if (optic.type === 'prism') {
    const firstHitOutcome = outcomes.find((o) => o.entryHit !== null) ?? outcomes[0] ?? null;
    const { metrics, normals, angleArcs, labels, conclusion } = buildPrismMetricsAndGuides(
      firstHitOutcome,
      options.showAnnotations,
    );
    if (isDispersion && firstHitOutcome?.entryHit) {
      return {
        segments,
        virtualSegments,
        normals,
        angleArcs,
        labels,
        metrics,
        conclusion:
          'Ánh sáng trắng bị tán sắc qua lăng kính thành dải màu cầu vồng (Đỏ lệch ít nhất, Tím lệch nhiều nhất).',
      };
    }
    return {
      segments,
      virtualSegments,
      normals,
      angleArcs,
      labels,
      metrics,
      conclusion,
    };
  }

  const focalLengthCm = computeLensFocalLength(optic.type, optic.ior);
  const isConverging = focalLengthCm > 0;
  const absF = Math.abs(focalLengthCm);

  const angleDiff = Math.abs(Math.sin(laser.angle - optic.angle));
  const parallelAxis = angleDiff < 0.035;

  let passesThroughO = false;
  LASER_BEAM_OFFSETS.forEach((offsetZ, idx) => {
    if (!laser.beams[idx]) return;
    const nozzleWorld: Vec2 = {
      x: laser.x + LASER_NOZZLE_TIP_X * laserForward.x + offsetZ * laserPerp.x,
      z: laser.z + LASER_NOZZLE_TIP_X * laserForward.z + offsetZ * laserPerp.z,
    };
    const dx = optic.x - nozzleWorld.x;
    const dz = optic.z - nozzleWorld.z;
    const distPerp = Math.abs(dx * laserForward.z - dz * laserForward.x);
    if (distPerp < 0.28) {
      passesThroughO = true;
    }
  });

  const normals: NormalGuide[] = [];
  const labels: LaserProjectedLabel[] = [];

  if (options.showAnnotations) {
    const axisDir = { x: Math.cos(optic.angle), z: Math.sin(optic.angle) };
    const fObjPos = {
      x: optic.x - axisDir.x * absF,
      z: optic.z - axisDir.z * absF,
    };
    const fImgPos = {
      x: optic.x + axisDir.x * absF,
      z: optic.z + axisDir.z * absF,
    };

    const leftLabel = isConverging ? 'F' : "F'";
    const rightLabel = isConverging ? "F'" : 'F';

    labels.push({ id: 'O', text: 'O', x: optic.x, z: optic.z + 0.55, color: '#F8FAFC' });
    if (Math.abs(fObjPos.x) < TABLE_HALF_W && Math.abs(fObjPos.z) < TABLE_HALF_D) {
      labels.push({
        id: 'F_left',
        text: `${leftLabel} (${absF.toFixed(1)} cm)`,
        x: fObjPos.x,
        z: fObjPos.z + 0.85,
        color: isConverging ? '#38BDF8' : '#F472B6',
      });
    }
    if (Math.abs(fImgPos.x) < TABLE_HALF_W && Math.abs(fImgPos.z) < TABLE_HALF_D) {
      labels.push({
        id: 'F_right',
        text: `${rightLabel} (${absF.toFixed(1)} cm)`,
        x: fImgPos.x,
        z: fImgPos.z + 0.85,
        color: isConverging ? '#FB7185' : '#38BDF8',
      });
    }

    const deltaPos = {
      x: optic.x + axisDir.x * Math.min(16, absF + 4),
      z: optic.z + axisDir.z * Math.min(16, absF + 4),
    };
    if (Math.abs(deltaPos.x) < TABLE_HALF_W - 0.5 && Math.abs(deltaPos.z) < TABLE_HALF_D - 0.5) {
      labels.push({ id: 'Delta', text: 'Δ', x: deltaPos.x, z: deltaPos.z - 0.65, color: '#CBD5E1' });
    }
  }

  let conclusion = isConverging
    ? 'Chùm tia tới song song với trục chính cho chùm tia ló hội tụ tại tiêu điểm ảnh F\'.'
    : 'Chùm tia tới song song với trục chính cho chùm tia ló loe rộng (đường kéo dài cắt tại F\' ảo).';

  if (passesThroughO && !parallelAxis) {
    conclusion = 'Tia sáng đi qua quang tâm O của thấu kính truyền thẳng, không đổi hướng.';
  } else if (!parallelAxis && isConverging) {
    conclusion = 'Tia sáng chiếu xiên qua thấu kính hội tụ bị bẻ cong về phía trục chính.';
  } else if (!parallelAxis && !isConverging) {
    conclusion = 'Tia sáng chiếu xiên qua thấu kính phân kì bị bẻ lệch ra xa trục chính.';
  }

  const metrics: LensMetrics = {
    kind: 'lens',
    focalLengthCm,
    isConverging,
    passesThroughO,
    parallelAxis,
  };

  return {
    segments,
    virtualSegments,
    normals,
    angleArcs: [],
    labels,
    metrics,
    conclusion,
  };
}

function intersectTableBoundsCustom(
  origin: Vec2,
  dir: Vec2,
  halfW: number,
  halfD: number,
): number {
  const maxX = halfW - 0.15;
  const maxZ = halfD - 0.15;
  let tMin = 140;
  if (Math.abs(dir.x) > 1e-8) {
    const tx = (dir.x > 0 ? maxX - origin.x : -maxX - origin.x) / dir.x;
    if (tx > 0 && tx < tMin) tMin = tx;
  }
  if (Math.abs(dir.z) > 1e-8) {
    const tz = (dir.z > 0 ? maxZ - origin.z : -maxZ - origin.z) / dir.z;
    if (tz > 0 && tz < tMin) tMin = tz;
  }
  return Math.max(0.01, tMin);
}

interface PrismHitTracker {
  entryHit: TraceOutcome['entryHit'];
  secondHit: TraceOutcome['secondHit'];
  dispersed: boolean;
}

export function simulateOpticsWorld(
  lasers: import('./kieu-du-lieu').WorldLaserSource[],
  optics: import('./kieu-du-lieu').WorldOpticElement[],
  bounds: import('./kieu-du-lieu').WorldRayBounds,
): import('./kieu-du-lieu').WorldSimulationResult {
  const segments: RaySegment[] = [];
  const virtualSegments: RaySegment[] = [];
  const normals: NormalGuide[] = [];
  const angleArcs: AngleArc[] = [];
  const labels: LaserProjectedLabel[] = [];
  const axisLines: import('./kieu-du-lieu').AxisLineSegment[] = [];
  const focusMarkers: import('./kieu-du-lieu').FocusMarker[] = [];

  const opticMap = new Map<
    string,
    {
      optic: import('./kieu-du-lieu').WorldOpticElement;
      boundaries: BoundaryElement[];
    }
  >();
  const prismTrackers = new Map<string, PrismHitTracker>();

  for (const opt of optics) {
    opticMap.set(opt.id, { optic: opt, boundaries: getOpticBoundaries(opt.type) });
    if (opt.type === 'prism') {
      prismTrackers.set(opt.id, { entryHit: null, secondHit: null, dispersed: false });
    }
  }

  let anyBeamHitOptic = false;

  const traceWorldRay = (
    origin: Vec2,
    dir: Vec2,
    insideOpticId: string | null,
    iorOverride: number | null,
    color: string,
    beamIndex: number,
    depth: number,
    allowDispersion: boolean,
    isCenterBandForMetrics: boolean,
  ): void => {
    if (depth >= 12) return;
    const dLen = Math.hypot(dir.x, dir.z);
    if (dLen < 1e-8) return;
    const normDir: Vec2 = { x: dir.x / dLen, z: dir.z / dLen };

    if (insideOpticId !== null) {
      const entry = opticMap.get(insideOpticId);
      if (!entry) return;
      const opt = entry.optic;
      const localOrigin = worldToLocal(origin, { x: opt.x, z: opt.z }, opt.angle);
      const localDir = rotateDir(normDir, -opt.angle);

      let closest: HitResult | null = null;
      for (const el of entry.boundaries) {
        const hit =
          el.kind === 'segment'
            ? intersectRaySegment(localOrigin, localDir, el)
            : intersectRayArc(localOrigin, localDir, el);
        if (hit && hit.t > 2e-3 && (!closest || hit.t < closest.t)) {
          closest = hit;
        }
      }

      if (!closest) {
        const tEdge = intersectTableBoundsCustom(origin, normDir, bounds.halfW, bounds.halfD);
        segments.push({
          start: origin,
          end: { x: origin.x + normDir.x * tEdge, z: origin.z + normDir.z * tEdge },
          color,
          intensity: 0.9,
          isInside: true,
          beamIndex,
        });
        return;
      }

      const wEnd = localToWorld(closest.point, { x: opt.x, z: opt.z }, opt.angle);
      segments.push({
        start: origin,
        end: wEnd,
        color,
        intensity: 0.92,
        isInside: true,
        beamIndex,
      });

      const dotOut = localDir.x * closest.normal.x + localDir.z * closest.normal.z;
      const entering = dotOut < 0;
      const activeIor = iorOverride ?? opt.ior;
      const n1 = entering ? 1.0 : activeIor;
      const n2 = entering ? activeIor : 1.0;
      const nx = entering ? closest.normal.x : -closest.normal.x;
      const nz = entering ? closest.normal.z : -closest.normal.z;
      const cosI = Math.min(1, Math.max(0, -(localDir.x * nx + localDir.z * nz)));
      const eta = n1 / n2;
      const sin2T = eta * eta * (1 - cosI * cosI);

      let nextLocalDir: Vec2;
      let isTir = false;
      if (sin2T >= 1.0 - 1e-8) {
        isTir = true;
        nextLocalDir = {
          x: localDir.x + 2 * cosI * nx,
          z: localDir.z + 2 * cosI * nz,
        };
      } else {
        const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
        nextLocalDir = {
          x: eta * localDir.x + (eta * cosI - cosT) * nx,
          z: eta * localDir.z + (eta * cosI - cosT) * nz,
        };
      }
      const nl = Math.hypot(nextLocalDir.x, nextLocalDir.z);
      nextLocalDir =
        Number.isFinite(nl) && nl >= 1e-9
          ? { x: nextLocalDir.x / nl, z: nextLocalDir.z / nl }
          : { x: localDir.x, z: localDir.z };

      const wOutNormal = rotateDir(closest.normal, opt.angle);
      const wNextDir = rotateDir(nextLocalDir, opt.angle);

      if (opt.type === 'prism' && isCenterBandForMetrics) {
        const tracker = prismTrackers.get(opt.id);
        if (tracker && !tracker.secondHit) {
          tracker.secondHit = {
            point: wEnd,
            normal: wOutNormal,
            dirIn: normDir,
            dirOut: wNextDir,
            faceIndex: closest.faceIndex,
            isTir,
          };
        }
      }

      if (
        !isTir &&
        !entering &&
        (opt.type === 'diverging' || opt.type === 'plano-concave') &&
        isCenterBandForMetrics
      ) {
        const fLen = Math.abs(computeLensFocalLength(opt.type, activeIor));
        const extLen = Math.min(24, Math.max(12, fLen + 3));
        virtualSegments.push({
          start: wEnd,
          end: {
            x: wEnd.x - wNextDir.x * extLen,
            z: wEnd.z - wNextDir.z * extLen,
          },
          color: '#F472B6',
          intensity: 0.7,
          isVirtual: true,
          beamIndex,
        });
      }

      const nextInsideId = isTir ? opt.id : entering ? opt.id : null;
      traceWorldRay(
        { x: wEnd.x + wNextDir.x * 1e-3, z: wEnd.z + wNextDir.z * 1e-3 },
        wNextDir,
        nextInsideId,
        iorOverride,
        color,
        beamIndex,
        depth + 1,
        allowDispersion,
        isCenterBandForMetrics,
      );
      return;
    }

    // Ray is in air: find closest intersection across all optics on the benchtop
    let bestOpt: import('./kieu-du-lieu').WorldOpticElement | null = null;
    let bestHit: HitResult | null = null;
    let bestLocalDir: Vec2 = normDir;

    for (const { optic: opt, boundaries } of opticMap.values()) {
      const localOrigin = worldToLocal(origin, { x: opt.x, z: opt.z }, opt.angle);
      const localDir = rotateDir(normDir, -opt.angle);
      for (const el of boundaries) {
        const hit =
          el.kind === 'segment'
            ? intersectRaySegment(localOrigin, localDir, el)
            : intersectRayArc(localOrigin, localDir, el);
        if (hit && hit.t > 2e-3 && (!bestHit || hit.t < bestHit.t)) {
          bestHit = hit;
          bestOpt = opt;
          bestLocalDir = localDir;
        }
      }
    }

    if (!bestHit || !bestOpt) {
      const tEdge = intersectTableBoundsCustom(origin, normDir, bounds.halfW, bounds.halfD);
      segments.push({
        start: origin,
        end: { x: origin.x + normDir.x * tEdge, z: origin.z + normDir.z * tEdge },
        color,
        intensity: 1.0,
        isInside: false,
        beamIndex,
      });
      return;
    }

    anyBeamHitOptic = true;
    const wEnd = localToWorld(bestHit.point, { x: bestOpt.x, z: bestOpt.z }, bestOpt.angle);
    const wOutNormal = rotateDir(bestHit.normal, bestOpt.angle);
    const dotOut = bestLocalDir.x * bestHit.normal.x + bestLocalDir.z * bestHit.normal.z;
    const entering = dotOut < 0;

    if (bestOpt.type === 'prism' && bestOpt.whiteDispersion && allowDispersion && entering) {
      segments.push({
        start: origin,
        end: wEnd,
        color: '#F8FAFC',
        intensity: 1.0,
        isInside: false,
        beamIndex,
      });

      const tracker = prismTrackers.get(bestOpt.id);
      if (tracker) {
        tracker.dispersed = true;
      }

      SPECTRUM_BANDS.forEach((band, bandIdx) => {
        const bandIor = Math.max(1.05, bestOpt!.ior + band.deltaIor);
        const nx = bestHit!.normal.x;
        const nz = bestHit!.normal.z;
        const cosI = Math.min(1, Math.max(0, -(bestLocalDir.x * nx + bestLocalDir.z * nz)));
        const eta = 1.0 / bandIor;
        const sin2T = eta * eta * (1 - cosI * cosI);
        const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
        let nextLocalDir: Vec2 = {
          x: eta * bestLocalDir.x + (eta * cosI - cosT) * nx,
          z: eta * bestLocalDir.z + (eta * cosI - cosT) * nz,
        };
        const nl = Math.hypot(nextLocalDir.x, nextLocalDir.z);
        nextLocalDir =
          Number.isFinite(nl) && nl >= 1e-9
            ? { x: nextLocalDir.x / nl, z: nextLocalDir.z / nl }
            : { x: bestLocalDir.x, z: bestLocalDir.z };
        const wNextDir = rotateDir(nextLocalDir, bestOpt!.angle);

        if (bandIdx === 3 && tracker && !tracker.entryHit) {
          tracker.entryHit = {
            point: wEnd,
            normal: wOutNormal,
            dirIn: normDir,
            dirOut: wNextDir,
            faceIndex: bestHit!.faceIndex,
          };
        }

        traceWorldRay(
          { x: wEnd.x + wNextDir.x * 1e-3, z: wEnd.z + wNextDir.z * 1e-3 },
          wNextDir,
          bestOpt!.id,
          bandIor,
          band.color,
          beamIndex,
          depth + 1,
          false,
          bandIdx === 3,
        );
      });
      return;
    }

    segments.push({
      start: origin,
      end: wEnd,
      color,
      intensity: 1.0,
      isInside: false,
      beamIndex,
    });

    const activeIor = iorOverride ?? bestOpt.ior;
    const n1 = entering ? 1.0 : activeIor;
    const n2 = entering ? activeIor : 1.0;
    const nx = entering ? bestHit.normal.x : -bestHit.normal.x;
    const nz = entering ? bestHit.normal.z : -bestHit.normal.z;
    const cosI = Math.min(1, Math.max(0, -(bestLocalDir.x * nx + bestLocalDir.z * nz)));
    const eta = n1 / n2;
    const sin2T = eta * eta * (1 - cosI * cosI);

    let nextLocalDir: Vec2;
    if (sin2T >= 1.0 - 1e-8) {
      nextLocalDir = {
        x: bestLocalDir.x + 2 * cosI * nx,
        z: bestLocalDir.z + 2 * cosI * nz,
      };
    } else {
      const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
      nextLocalDir = {
        x: eta * bestLocalDir.x + (eta * cosI - cosT) * nx,
        z: eta * bestLocalDir.z + (eta * cosI - cosT) * nz,
      };
    }
    const nl = Math.hypot(nextLocalDir.x, nextLocalDir.z);
    nextLocalDir =
      Number.isFinite(nl) && nl >= 1e-9
        ? { x: nextLocalDir.x / nl, z: nextLocalDir.z / nl }
        : { x: bestLocalDir.x, z: bestLocalDir.z };
    const wNextDir = rotateDir(nextLocalDir, bestOpt.angle);

    if (bestOpt.type === 'prism' && isCenterBandForMetrics && entering) {
      const tracker = prismTrackers.get(bestOpt.id);
      if (tracker && !tracker.entryHit) {
        tracker.entryHit = {
          point: wEnd,
          normal: wOutNormal,
          dirIn: normDir,
          dirOut: wNextDir,
          faceIndex: bestHit.faceIndex,
        };
      }
    }

    traceWorldRay(
      { x: wEnd.x + wNextDir.x * 1e-3, z: wEnd.z + wNextDir.z * 1e-3 },
      wNextDir,
      entering ? bestOpt.id : null,
      iorOverride,
      color,
      beamIndex,
      depth + 1,
      allowDispersion,
      isCenterBandForMetrics,
    );
  };

  for (const laser of lasers) {
    const laserForward: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };
    const laserPerp: Vec2 = { x: -Math.sin(laser.angle), z: Math.cos(laser.angle) };

    LASER_BEAM_OFFSETS.forEach((offsetZ, beamIndex) => {
      if (!laser.beams[beamIndex]) return;
      const nozzleWorld: Vec2 = {
        x: laser.x + LASER_NOZZLE_TIP_X * laserForward.x + offsetZ * laserPerp.x,
        z: laser.z + LASER_NOZZLE_TIP_X * laserForward.z + offsetZ * laserPerp.z,
      };
      traceWorldRay(nozzleWorld, laserForward, null, null, '#FF1E56', beamIndex, 0, true, true);
    });
  }

  const perOptic: Record<string, import('./kieu-du-lieu').OpticInstanceSimulation> = {};

  for (const opt of optics) {
    if (opt.type === 'prism') {
      const tracker = prismTrackers.get(opt.id);
      const outcome: TraceOutcome | null = tracker
        ? {
            segments: [],
            exitRay: null,
            entryHit: tracker.entryHit,
            secondHit: tracker.secondHit,
          }
        : null;
      const built = buildPrismMetricsAndGuides(outcome, false);
      perOptic[opt.id] = {
        opticId: opt.id,
        type: opt.type,
        ior: opt.ior,
        metrics: built.metrics,
        conclusion:
          opt.whiteDispersion && tracker?.entryHit
            ? 'Ánh sáng trắng bị tán sắc qua lăng kính thành dải màu cầu vồng (Đỏ lệch ít nhất, Tím lệch nhiều nhất).'
            : built.conclusion,
        showAnnotations: false,
        whiteDispersion: opt.whiteDispersion,
      };
    } else {
      const focalLengthCm = computeLensFocalLength(opt.type, opt.ior);
      const isConverging = focalLengthCm > 0;
      const absF = Math.abs(focalLengthCm);

      let parallelAxis = false;
      let passesThroughO = false;
      for (const laser of lasers) {
        const laserForward: Vec2 = { x: Math.cos(laser.angle), z: Math.sin(laser.angle) };
        const laserPerp: Vec2 = { x: -Math.sin(laser.angle), z: Math.cos(laser.angle) };
        const angleDiff = Math.abs(Math.sin(laser.angle - opt.angle));
        if (laser.beams.some(Boolean) && angleDiff < 0.035) {
          parallelAxis = true;
        }
        LASER_BEAM_OFFSETS.forEach((offsetZ, idx) => {
          if (!laser.beams[idx]) return;
          const nozzleWorld: Vec2 = {
            x: laser.x + LASER_NOZZLE_TIP_X * laserForward.x + offsetZ * laserPerp.x,
            z: laser.z + LASER_NOZZLE_TIP_X * laserForward.z + offsetZ * laserPerp.z,
          };
          const dx = opt.x - nozzleWorld.x;
          const dz = opt.z - nozzleWorld.z;
          const distPerp = Math.abs(dx * laserForward.z - dz * laserForward.x);
          if (distPerp < 0.32) {
            passesThroughO = true;
          }
        });
      }

      let conclusion = isConverging
        ? "Chùm tia tới song song với trục chính cho chùm tia ló hội tụ tại tiêu điểm ảnh F'."
        : "Chùm tia tới song song với trục chính cho chùm tia ló loe rộng (đường kéo dài cắt tại F' ảo).";
      if (lasers.length === 0 || !lasers.some((l) => l.beams.some(Boolean))) {
        conclusion = isConverging
          ? `Thấu kính hội tụ (f = +${absF.toFixed(1)} cm). Đặt Đèn Laser 3 tia phía trước và bấm công tắc đỏ để quan sát chùm tia hội tụ.`
          : `Thấu kính phân kì (f = -${absF.toFixed(1)} cm). Đặt Đèn Laser 3 tia phía trước và bấm công tắc đỏ để quan sát chùm tia phân kì.`;
      } else if (passesThroughO && !parallelAxis) {
        conclusion = 'Tia sáng đi qua quang tâm O của thấu kính truyền thẳng, không đổi hướng.';
      } else if (!parallelAxis && isConverging) {
        conclusion = 'Tia sáng chiếu xiên qua thấu kính hội tụ bị bẻ cong về phía trục chính.';
      } else if (!parallelAxis && !isConverging) {
        conclusion = 'Tia sáng chiếu xiên qua thấu kính phân kì bị bẻ lệch ra xa trục chính.';
      }

      perOptic[opt.id] = {
        opticId: opt.id,
        type: opt.type,
        ior: opt.ior,
        metrics: {
          kind: 'lens',
          focalLengthCm,
          isConverging,
          passesThroughO,
          parallelAxis,
        },
        conclusion,
        showAnnotations: opt.showAnnotations,
        whiteDispersion: false,
      };
    }
  }

  return {
    segments,
    virtualSegments,
    normals,
    angleArcs,
    labels,
    axisLines,
    focusMarkers,
    perOptic,
    anyBeamHitOptic,
    // Cảnh báo thấu kính nằm trong vùng tiêu điểm thật / quá sát đèn laser
    // (chỉ có giá trị khi laser đang bật và tia thật sự chiếu trúng thấu kính).
    focusDanger: computeLensFocusDanger(lasers, optics),
  };
}
