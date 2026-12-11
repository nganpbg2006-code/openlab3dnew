import * as THREE from 'three';
import {
  KIT_LOCAL_TOP_Y,
  PAPER_BOUNDS,
  PAPER_TOP_Y,
  type BeamSlitMode,
} from './du-lieu';

interface ClipVertex {
  x: number;
  z: number;
  u: number;
  v: number;
}

const MAX_PAPER_VERTS = 768;
const MAX_TABLE_VERTS = 512;
const MAX_ARROW_VERTS = 256;

// Pre-allocated polygon clipping scratch buffers (zero per-frame GC)
const polyBufA: ClipVertex[] = Array.from({ length: 16 }, () => ({
  x: 0,
  z: 0,
  u: 0,
  v: 0,
}));
const polyBufB: ClipVertex[] = Array.from({ length: 16 }, () => ({
  x: 0,
  z: 0,
  u: 0,
  v: 0,
}));

function copyVert(dst: ClipVertex, src: ClipVertex) {
  dst.x = src.x;
  dst.z = src.z;
  dst.u = src.u;
  dst.v = src.v;
}

function clipConvexQuadToPaper(
  q0: ClipVertex,
  q1: ClipVertex,
  q2: ClipVertex,
  q3: ClipVertex,
): { verts: ClipVertex[]; count: number } {
  copyVert(polyBufA[0], q0);
  copyVert(polyBufA[1], q1);
  copyVert(polyBufA[2], q2);
  copyVert(polyBufA[3], q3);

  let src = polyBufA;
  let dst = polyBufB;
  let count = 4;

  for (let edge = 0; edge < 4; edge++) {
    if (count === 0) break;
    let outCount = 0;

    for (let i = 0; i < count; i++) {
      const curr = src[i];
      const prev = src[(i + count - 1) % count];

      const currIn =
        edge === 0
          ? curr.x >= PAPER_BOUNDS.minX
          : edge === 1
            ? curr.x <= PAPER_BOUNDS.maxX
            : edge === 2
              ? curr.z >= PAPER_BOUNDS.minZ
              : curr.z <= PAPER_BOUNDS.maxZ;
      const prevIn =
        edge === 0
          ? prev.x >= PAPER_BOUNDS.minX
          : edge === 1
            ? prev.x <= PAPER_BOUNDS.maxX
            : edge === 2
              ? prev.z >= PAPER_BOUNDS.minZ
              : prev.z <= PAPER_BOUNDS.maxZ;

      const intersect = (a: ClipVertex, b: ClipVertex, out: ClipVertex) => {
        let t = 0;
        if (edge === 0) {
          t = (PAPER_BOUNDS.minX - a.x) / (b.x - a.x || 1e-9);
        } else if (edge === 1) {
          t = (PAPER_BOUNDS.maxX - a.x) / (b.x - a.x || 1e-9);
        } else if (edge === 2) {
          t = (PAPER_BOUNDS.minZ - a.z) / (b.z - a.z || 1e-9);
        } else {
          t = (PAPER_BOUNDS.maxZ - a.z) / (b.z - a.z || 1e-9);
        }
        t = THREE.MathUtils.clamp(t, 0, 1);
        out.x = a.x + (b.x - a.x) * t;
        out.z = a.z + (b.z - a.z) * t;
        out.u = a.u + (b.u - a.u) * t;
        out.v = a.v + (b.v - a.v) * t;
      };

      if (currIn) {
        if (!prevIn) {
          intersect(prev, curr, dst[outCount++]);
        }
        copyVert(dst[outCount++], curr);
      } else if (prevIn) {
        intersect(prev, curr, dst[outCount++]);
      }
    }

    const tmp = src;
    src = dst;
    dst = tmp;
    count = outCount;
  }

  return { verts: src, count };
}

function clipRaySegmentToPaper(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
): { hit: boolean; tMin: number; tMax: number } {
  let tMin = 0;
  let tMax = maxDist;

  if (Math.abs(dx) < 1e-7) {
    if (ox < PAPER_BOUNDS.minX || ox > PAPER_BOUNDS.maxX) {
      return { hit: false, tMin: 0, tMax: 0 };
    }
  } else {
    const invDx = 1 / dx;
    let t1 = (PAPER_BOUNDS.minX - ox) * invDx;
    let t2 = (PAPER_BOUNDS.maxX - ox) * invDx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return { hit: false, tMin: 0, tMax: 0 };
  }

  if (Math.abs(dz) < 1e-7) {
    if (oz < PAPER_BOUNDS.minZ || oz > PAPER_BOUNDS.maxZ) {
      return { hit: false, tMin: 0, tMax: 0 };
    }
  } else {
    const invDz = 1 / dz;
    let t1 = (PAPER_BOUNDS.minZ - oz) * invDz;
    let t2 = (PAPER_BOUNDS.maxZ - oz) * invDz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return { hit: false, tMin: 0, tMax: 0 };
  }

  return { hit: tMax - tMin > 0.015, tMin, tMax };
}

export interface LightBeamSystem {
  group: THREE.Group;
  paperGeo: THREE.BufferGeometry;
  arrowGeo: THREE.BufferGeometry;
  focusSpot: THREE.Mesh;
  update: (
    rayBoxLocal: THREE.Group,
    apertureLocalX: number,
    mode: BeamSlitMode,
    powerLevel: number,
    darkModeLevel: number,
    showRayDiagram: boolean,
  ) => void;
  getArrowVertCount: () => number;
  getPaperVertCount: () => number;
  dispose: () => void;
}

export function createLightBeamSystem(lightBeamMap: THREE.Texture): LightBeamSystem {
  const group = new THREE.Group();
  group.name = 'LightBeamSystem';

  // 1. Primary bright light streaks clipped cleanly to the A3 white paper
  const paperPosArr = new Float32Array(MAX_PAPER_VERTS * 3);
  for (let i = 0; i < MAX_PAPER_VERTS; i++) {
    paperPosArr[i * 3 + 1] = PAPER_TOP_Y + 0.0005;
  }
  const paperUvArr = new Float32Array(MAX_PAPER_VERTS * 2);
  const paperGeo = new THREE.BufferGeometry();
  paperGeo.setAttribute('position', new THREE.BufferAttribute(paperPosArr, 3));
  paperGeo.setAttribute('uv', new THREE.BufferAttribute(paperUvArr, 2));
  paperGeo.setDrawRange(0, 0);

  const paperBeamMat = new THREE.MeshBasicMaterial({
    map: lightBeamMap,
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const paperBeamMesh = new THREE.Mesh(paperGeo, paperBeamMat);
  paperBeamMesh.renderOrder = 3;
  paperBeamMesh.frustumCulled = false;
  paperBeamMesh.userData.nonPickable = true;
  group.add(paperBeamMesh);

  const paperGlowMat = new THREE.MeshBasicMaterial({
    map: lightBeamMap,
    color: 0xfef08a,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const paperGlowMesh = new THREE.Mesh(paperGeo, paperGlowMat);
  paperGlowMesh.renderOrder = 4;
  paperGlowMesh.frustumCulled = false;
  paperGlowMesh.userData.nonPickable = true;
  group.add(paperGlowMesh);

  // 2. Subtle residual spill light on the bench beyond the A3 paper
  const tablePosArr = new Float32Array(MAX_TABLE_VERTS * 3);
  for (let i = 0; i < MAX_TABLE_VERTS; i++) {
    tablePosArr[i * 3 + 1] = KIT_LOCAL_TOP_Y + 0.0008;
  }
  const tableUvArr = new Float32Array(MAX_TABLE_VERTS * 2);
  const tableGeo = new THREE.BufferGeometry();
  tableGeo.setAttribute('position', new THREE.BufferAttribute(tablePosArr, 3));
  tableGeo.setAttribute('uv', new THREE.BufferAttribute(tableUvArr, 2));
  tableGeo.setDrawRange(0, 0);

  const tableBeamMat = new THREE.MeshBasicMaterial({
    map: lightBeamMap,
    color: 0xfde047,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const tableBeamMesh = new THREE.Mesh(tableGeo, tableBeamMat);
  tableBeamMesh.renderOrder = 1;
  tableBeamMesh.frustumCulled = false;
  tableBeamMesh.userData.nonPickable = true;
  group.add(tableBeamMesh);

  // 3. Soft volumetric beam haze right in front of the slit aperture in mid-air
  const airBeamMat = new THREE.MeshBasicMaterial({
    map: lightBeamMap,
    color: 0xfef08a,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const airGeo = new THREE.PlaneGeometry(0.18, 0.042);
  airGeo.rotateZ(-Math.PI / 2);
  airGeo.rotateX(Math.PI / 2);
  const airMesh = new THREE.Mesh(airGeo, airBeamMat);
  airMesh.position.y = 0.035;
  airMesh.visible = false;
  airMesh.renderOrder = 5;
  airMesh.userData.nonPickable = true;
  group.add(airMesh);

  // 4. Crisp luminous focal spot for 'convergent' mode
  const focusSpotMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const focusSpot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 24), focusSpotMat);
  focusSpot.rotation.x = -Math.PI / 2;
  focusSpot.position.y = PAPER_TOP_Y + 0.0005;
  focusSpot.visible = false;
  focusSpot.renderOrder = 6;
  focusSpot.userData.nonPickable = true;
  group.add(focusSpot);

  // 5. Textbook Ray Diagram Overlay (Red straight lines + directional arrows for Hình 15.4)
  const arrowPosArr = new Float32Array(MAX_ARROW_VERTS * 3);
  for (let i = 0; i < MAX_ARROW_VERTS; i++) {
    arrowPosArr[i * 3 + 1] = PAPER_TOP_Y + 0.0006;
  }
  const arrowGeo = new THREE.BufferGeometry();
  arrowGeo.setAttribute('position', new THREE.BufferAttribute(arrowPosArr, 3));
  arrowGeo.setDrawRange(0, 0);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
  arrowMesh.renderOrder = 7;
  arrowMesh.frustumCulled = false;
  arrowMesh.userData.nonPickable = true;
  group.add(arrowMesh);

  let paperVertCount = 0;
  let tableVertCount = 0;
  let arrowVertCount = 0;

  const _apertureLocal = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _q0: ClipVertex = { x: 0, z: 0, u: 0, v: 0 };
  const _q1: ClipVertex = { x: 0, z: 0, u: 0, v: 0 };
  const _q2: ClipVertex = { x: 0, z: 0, u: 0, v: 0 };
  const _q3: ClipVertex = { x: 0, z: 0, u: 0, v: 0 };

  const pushPaperTri = (a: ClipVertex, b: ClipVertex, c: ClipVertex, y: number) => {
    if (paperVertCount + 3 > MAX_PAPER_VERTS) return;
    const pIdx = paperVertCount * 3;
    const uIdx = paperVertCount * 2;
    paperPosArr[pIdx] = a.x;
    paperPosArr[pIdx + 1] = y;
    paperPosArr[pIdx + 2] = a.z;
    paperPosArr[pIdx + 3] = b.x;
    paperPosArr[pIdx + 4] = y;
    paperPosArr[pIdx + 5] = b.z;
    paperPosArr[pIdx + 6] = c.x;
    paperPosArr[pIdx + 7] = y;
    paperPosArr[pIdx + 8] = c.z;
    paperUvArr[uIdx] = a.u;
    paperUvArr[uIdx + 1] = a.v;
    paperUvArr[uIdx + 2] = b.u;
    paperUvArr[uIdx + 3] = b.v;
    paperUvArr[uIdx + 4] = c.u;
    paperUvArr[uIdx + 5] = c.v;
    paperVertCount += 3;
  };

  const pushTableQuad = (
    a: ClipVertex,
    b: ClipVertex,
    c: ClipVertex,
    d: ClipVertex,
    y: number,
  ) => {
    if (tableVertCount + 6 > MAX_TABLE_VERTS) return;
    const tris = [a, b, c, a, c, d];
    for (let i = 0; i < 6; i++) {
      const pIdx = (tableVertCount + i) * 3;
      const uIdx = (tableVertCount + i) * 2;
      tablePosArr[pIdx] = tris[i].x;
      tablePosArr[pIdx + 1] = y;
      tablePosArr[pIdx + 2] = tris[i].z;
      tableUvArr[uIdx] = tris[i].u;
      tableUvArr[uIdx + 1] = tris[i].v;
    }
    tableVertCount += 6;
  };

  const pushArrowTri = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
  ) => {
    if (arrowVertCount + 3 > MAX_ARROW_VERTS) return;
    const y = PAPER_TOP_Y + 0.0006;
    const idx = arrowVertCount * 3;
    arrowPosArr[idx] = ax;
    arrowPosArr[idx + 1] = y;
    arrowPosArr[idx + 2] = az;
    arrowPosArr[idx + 3] = bx;
    arrowPosArr[idx + 4] = y;
    arrowPosArr[idx + 5] = bz;
    arrowPosArr[idx + 6] = cx;
    arrowPosArr[idx + 7] = y;
    arrowPosArr[idx + 8] = cz;
    arrowVertCount += 3;
  };

  const emitQuadToPaperAndTable = (
    ax: number,
    az: number,
    fx: number,
    fz: number,
    rx: number,
    rz: number,
    d0: number,
    d1: number,
    lat0: number,
    hw0: number,
    lat1: number,
    hw1: number,
    v0: number,
    v1: number,
    emitTableSpill: boolean,
  ) => {
    _q0.x = ax + fx * d0 + rx * (lat0 - hw0);
    _q0.z = az + fz * d0 + rz * (lat0 - hw0);
    _q0.u = 0;
    _q0.v = v0;

    _q1.x = ax + fx * d0 + rx * (lat0 + hw0);
    _q1.z = az + fz * d0 + rz * (lat0 + hw0);
    _q1.u = 1;
    _q1.v = v0;

    _q2.x = ax + fx * d1 + rx * (lat1 + hw1);
    _q2.z = az + fz * d1 + rz * (lat1 + hw1);
    _q2.u = 1;
    _q2.v = v1;

    _q3.x = ax + fx * d1 + rx * (lat1 - hw1);
    _q3.z = az + fz * d1 + rz * (lat1 - hw1);
    _q3.u = 0;
    _q3.v = v1;

    const clipped = clipConvexQuadToPaper(_q0, _q1, _q2, _q3);
    if (clipped.count >= 3) {
      const yPaper = PAPER_TOP_Y + 0.00035;
      for (let i = 1; i < clipped.count - 1; i++) {
        pushPaperTri(clipped.verts[0], clipped.verts[i], clipped.verts[i + 1], yPaper);
      }
    }

    if (emitTableSpill) {
      pushTableQuad(_q0, _q1, _q2, _q3, KIT_LOCAL_TOP_Y + 0.0008);
    }
  };

  const emitRayArrowOnPaper = (
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    maxDist: number,
    minSegStart = 0.01,
  ) => {
    const seg = clipRaySegmentToPaper(ox, oz, dx, dz, maxDist);
    if (!seg.hit) return;
    const t0 = Math.max(seg.tMin, minSegStart);
    const t1 = seg.tMax;
    if (t1 - t0 < 0.025) return;

    const px = -dz;
    const pz = dx;
    const halfLineW = 0.0011;
    const sx = ox + dx * t0;
    const sz = oz + dz * t0;
    const ex = ox + dx * t1;
    const ez = oz + dz * t1;

    pushArrowTri(
      sx - px * halfLineW,
      sz - pz * halfLineW,
      sx + px * halfLineW,
      sz + pz * halfLineW,
      ex + px * halfLineW,
      ez + pz * halfLineW,
    );
    pushArrowTri(
      sx - px * halfLineW,
      sz - pz * halfLineW,
      ex + px * halfLineW,
      ez + pz * halfLineW,
      ex - px * halfLineW,
      ez - pz * halfLineW,
    );

    const tArrow = t0 + (t1 - t0) * 0.52;
    const arrowLen = 0.014;
    const arrowHalfW = 0.0055;
    const tipX = ox + dx * (tArrow + arrowLen * 0.55);
    const tipZ = oz + dz * (tArrow + arrowLen * 0.55);
    const baseX = ox + dx * (tArrow - arrowLen * 0.45);
    const baseZ = oz + dz * (tArrow - arrowLen * 0.45);

    pushArrowTri(
      tipX,
      tipZ,
      baseX - px * arrowHalfW,
      baseZ - pz * arrowHalfW,
      baseX + px * arrowHalfW,
      baseZ + pz * arrowHalfW,
    );
  };

  const update = (
    rayBoxLocal: THREE.Group,
    apertureLocalX: number,
    mode: BeamSlitMode,
    powerLevel: number,
    darkModeLevel: number,
    showRayDiagram: boolean,
  ) => {
    // Work completely in kit-local coordinates (rayBoxLocal is direct child of kitRoot)
    rayBoxLocal.updateMatrix();
    if (powerLevel <= 0.01) {
      paperVertCount = 0;
      tableVertCount = 0;
      arrowVertCount = 0;
      paperGeo.setDrawRange(0, 0);
      tableGeo.setDrawRange(0, 0);
      arrowGeo.setDrawRange(0, 0);
      airMesh.visible = false;
      focusSpot.visible = false;
      return;
    }

    _apertureLocal.set(apertureLocalX, 0, 0).applyMatrix4(rayBoxLocal.matrix);
    _fwd.set(1, 0, 0).applyQuaternion(rayBoxLocal.quaternion).normalize();
    _right.set(0, 0, 1).applyQuaternion(rayBoxLocal.quaternion).normalize();

    const ax = _apertureLocal.x;
    const az = _apertureLocal.z;
    const fx = _fwd.x;
    const fz = _fwd.z;
    const rx = _right.x;
    const rz = _right.z;

    paperVertCount = 0;
    tableVertCount = 0;
    arrowVertCount = 0;
    focusSpot.visible = false;

    const beamRange = 0.72;

    paperBeamMat.opacity = powerLevel * (mode === 'none' ? 0.62 : 0.98);
    paperGlowMat.opacity =
      powerLevel *
      THREE.MathUtils.lerp(0.28, 0.58, darkModeLevel) *
      (mode === 'none' ? 0.65 : 1.0);
    tableBeamMat.opacity = powerLevel * THREE.MathUtils.lerp(0.18, 0.34, darkModeLevel);

    if (mode === 'single') {
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        beamRange,
        0,
        0.011,
        0,
        0.013,
        0,
        1,
        true,
      );
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        beamRange,
        0,
        0.0046,
        0,
        0.0052,
        0,
        1,
        false,
      );
      if (showRayDiagram) {
        emitRayArrowOnPaper(ax, az, fx, fz, beamRange);
      }
    } else if (mode === 'parallel') {
      const offsets = [-0.014, 0, 0.014];
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        beamRange,
        0,
        0.024,
        0,
        0.027,
        0,
        1,
        true,
      );
      for (const lat of offsets) {
        emitQuadToPaperAndTable(
          ax,
          az,
          fx,
          fz,
          rx,
          rz,
          0,
          beamRange,
          lat,
          0.0038,
          lat,
          0.0044,
          0,
          1,
          false,
        );
        if (showRayDiagram) {
          emitRayArrowOnPaper(ax + rx * lat, az + rz * lat, fx, fz, beamRange);
        }
      }
    } else if (mode === 'divergent') {
      const spreadEnd = 0.015 + beamRange * Math.tan(THREE.MathUtils.degToRad(17.5));
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        beamRange,
        0,
        0.016,
        0,
        spreadEnd,
        0,
        1,
        true,
      );
      for (const angDeg of [-11, 0, 11]) {
        const rad = THREE.MathUtils.degToRad(angDeg);
        const dirX = fx * Math.cos(rad) + rx * Math.sin(rad);
        const dirZ = fz * Math.cos(rad) + rz * Math.sin(rad);
        const latStart = (angDeg / 11) * 0.009;
        const latEnd = latStart + beamRange * Math.sin(rad);
        emitQuadToPaperAndTable(
          ax,
          az,
          fx,
          fz,
          rx,
          rz,
          0,
          beamRange,
          latStart,
          0.0032,
          latEnd,
          0.0075,
          0,
          1,
          false,
        );
        if (showRayDiagram) {
          emitRayArrowOnPaper(ax + rx * latStart, az + rz * latStart, dirX, dirZ, beamRange);
        }
      }
    } else if (mode === 'convergent') {
      const focalDist = 0.21;
      const startHW = 0.018;
      const waistHW = 0.0032;
      const postEndHW = ((beamRange - focalDist) / focalDist) * startHW;

      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        focalDist,
        0,
        startHW,
        0,
        waistHW,
        0,
        0.35,
        true,
      );
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        focalDist,
        beamRange,
        0,
        waistHW,
        0,
        postEndHW,
        0.35,
        1,
        true,
      );

      for (const lat0 of [-0.012, 0, 0.012]) {
        const slope = -lat0 / focalDist;
        const latEnd = lat0 + slope * beamRange;
        emitQuadToPaperAndTable(
          ax,
          az,
          fx,
          fz,
          rx,
          rz,
          0,
          focalDist,
          lat0,
          0.0028,
          0,
          0.0024,
          0,
          0.35,
          false,
        );
        emitQuadToPaperAndTable(
          ax,
          az,
          fx,
          fz,
          rx,
          rz,
          focalDist,
          beamRange,
          0,
          0.0024,
          latEnd,
          0.0042,
          0.35,
          1,
          false,
        );
        if (showRayDiagram) {
          const len = Math.hypot(1, slope);
          const dirX = (fx + rx * slope) / len;
          const dirZ = (fz + rz * slope) / len;
          emitRayArrowOnPaper(ax + rx * lat0, az + rz * lat0, dirX, dirZ, beamRange);
        }
      }

      const focX = ax + fx * focalDist;
      const focZ = az + fz * focalDist;
      const onPaper =
        focX >= PAPER_BOUNDS.minX &&
        focX <= PAPER_BOUNDS.maxX &&
        focZ >= PAPER_BOUNDS.minZ &&
        focZ <= PAPER_BOUNDS.maxZ;
      if (onPaper) {
        focusSpot.visible = true;
        focusSpot.position.set(focX, PAPER_TOP_Y + 0.0005, focZ);
        focusSpotMat.opacity = powerLevel * 0.85;
      }
    } else {
      const floodEnd = 0.026 + beamRange * Math.tan(THREE.MathUtils.degToRad(30));
      emitQuadToPaperAndTable(
        ax,
        az,
        fx,
        fz,
        rx,
        rz,
        0,
        beamRange,
        0,
        0.028,
        0,
        floodEnd,
        0,
        1,
        true,
      );
      if (showRayDiagram) {
        emitRayArrowOnPaper(ax, az, fx, fz, beamRange);
      }
    }

    airMesh.visible = true;
    airMesh.position.set(ax + fx * 0.09, 0.025, az + fz * 0.09);
    airMesh.rotation.set(0, Math.atan2(-fz, fx), 0);
    airBeamMat.opacity = powerLevel * THREE.MathUtils.lerp(0.06, 0.16, darkModeLevel);

    (paperGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (paperGeo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
    paperGeo.setDrawRange(0, paperVertCount);

    (tableGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (tableGeo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
    tableGeo.setDrawRange(0, tableVertCount);

    (arrowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    arrowGeo.setDrawRange(0, arrowVertCount);
  };

  return {
    group,
    paperGeo,
    arrowGeo,
    focusSpot,
    update,
    getArrowVertCount: () => arrowVertCount,
    getPaperVertCount: () => paperVertCount,
    dispose: () => {
      paperGeo.dispose();
      paperBeamMat.dispose();
      paperGlowMat.dispose();
      tableGeo.dispose();
      tableBeamMat.dispose();
      airGeo.dispose();
      airBeamMat.dispose();
      focusSpot.geometry.dispose();
      focusSpotMat.dispose();
      arrowGeo.dispose();
      arrowMat.dispose();
    },
  };
}
