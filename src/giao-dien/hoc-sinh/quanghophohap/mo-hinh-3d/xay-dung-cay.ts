import * as THREE from 'three';
import type { ProceduralTextureBundle } from './van-thu-tuc';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vec = new THREE.Vector3();
const _sunDir = new THREE.Vector3(-0.58, 0.72, 0.38).normalize();

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PlantRig {
  group: THREE.Group;
  waterPaths: THREE.CatmullRomCurve3[];
  organicPaths: THREE.CatmullRomCurve3[];
  canopyLeafPoints: THREE.Vector3[];
  flowerPoints: THREE.Vector3[];
  rootRespirationPoints: THREE.Vector3[];
  germinatingSeedPos: THREE.Vector3;
  heroLeafCenter: THREE.Vector3;
  heroLeafNormal: THREE.Vector3;
  heroStomataPoints: THREE.Vector3[];
  heroMitochondriaCenter: THREE.Vector3;
  update: (
    elapsed: number,
    lightNorm: number,
    wiltFactor: number,
    photosynthesisNorm: number,
    respirationNorm: number,
    atpNorm: number,
    showPhotosynthesis: boolean,
    showRespiration: boolean,
    isPlaying: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Tapered organic branch/root tube with optional fluted root-buttress flare near u = 0.
 */
function createTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegments = 10,
  buttressFlute = 0,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    // Natural organic taper + pronounced buttress flare at trunk base when buttressFlute > 0
    let baseRadius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.82));
    const flareFactor = buttressFlute > 0 ? Math.pow(Math.max(0, 1 - u * 3.8), 2.2) : 0;
    baseRadius *= 1 + flareFactor * buttressFlute;

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const flute =
        flareFactor > 0.001
          ? 1 + flareFactor * 0.24 * (0.5 + 0.5 * Math.cos(v * 6 + u * 2.5))
          : 1;
      const r = baseRadius * flute;

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      vertex.x = P.x + r * N.x;
      vertex.y = P.y + r * N.y;
      vertex.z = P.z + r * N.z;

      vertices.push(vertex.x, vertex.y, vertex.z);
      normals.push(N.x, N.y, N.z);
      uvs.push((j / radialSegments) * 1.4, u * 3.6);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted 3-wing crossed & arched botanical foliage bough cluster geometry.
 * Uses outward-biased radial normals so the entire tree canopy shades volumetrically
 * like a real sunlit photograph instead of flat crossing planes.
 */
function createFoliageClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const cards = [
    { yaw: 0.0, pitch: 0.24, roll: 0.06, scaleX: 1.0, scaleY: 1.0, yOff: 0.0 },
    { yaw: Math.PI * 0.34, pitch: 0.36, roll: -0.18, scaleX: 0.94, scaleY: 0.94, yOff: 0.05 },
    { yaw: -Math.PI * 0.34, pitch: -0.22, roll: 0.2, scaleX: 0.92, scaleY: 0.92, yOff: -0.04 },
  ];

  const euler = new THREE.Euler();
  const mat = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (const c of cards) {
    euler.set(c.pitch, c.yaw, c.roll);
    mat.makeRotationFromEuler(euler);

    // 2x2 arched quad grid (9 vertices, 8 triangles) per card for natural botanical curvature
    const seg = 2;
    for (let iy = 0; iy <= seg; iy++) {
      const v = iy / seg;
      for (let ix = 0; ix <= seg; ix++) {
        const u = ix / seg;
        const lx = (u - 0.5) * 1.0 * c.scaleX;
        const ly = (v - 0.5) * 1.0 * c.scaleY;
        // Subtle organic cup & arch
        const lz = -((u - 0.5) * (u - 0.5) * 0.28 + (v - 0.5) * (v - 0.5) * 0.22);

        p.set(lx, ly + c.yOff, lz).applyMatrix4(mat);
        positions.push(p.x, p.y, p.z);

        // Soft volumetric outward normal (blended upward for bright lush canopy shading)
        n.copy(p).add(new THREE.Vector3(0, 0.45, 0)).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < seg; iy++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = vertOffset + iy * (seg + 1) + ix;
        const b = a + 1;
        const cIdx = a + (seg + 1);
        const d = cIdx + 1;
        indices.push(a, b, cIdx, b, d, cIdx);
      }
    }
    vertOffset += (seg + 1) * (seg + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geom;
}

/**
 * Custom sculpted botanical leaf geometry for the close-up Hero Zoom Leaf & baby sprout leaves.
 */
function createSculptedLeafGeometry(width: number, length: number): THREE.BufferGeometry {
  const segX = 10;
  const segY = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const halfWidthProfile =
      Math.sin(Math.pow(v, 0.72) * Math.PI) * (1.0 - 0.14 * Math.pow(v, 2.2));
    const archY = Math.sin(v * Math.PI * 0.85) * length * 0.12 - v * v * length * 0.14;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const s = (u - 0.5) * 2;
      const x = s * halfWidthProfile * (width * 0.5);
      const cupY = Math.abs(s) * halfWidthProfile * width * 0.085;
      const z = v * length;
      positions.push(x, archY + cupY, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

interface FoliageWindUniforms {
  uTime: { value: number };
  uSway: { value: number };
  uWilt: { value: number };
}

function createFoliageMaterial(
  colorMap: THREE.Texture,
  bumpMap: THREE.Texture,
  windUniforms: FoliageWindUniforms,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.024,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.54,
    metalness: 0.0,
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#1a3d12'),
    emissiveIntensity: 0.06,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uSway = windUniforms.uSway;
    shader.uniforms.uWilt = windUniforms.uWilt;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSway;
        uniform float uWilt;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 instWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          instWorld = instanceMatrix * instWorld;
        #endif
        float phase = instWorld.x * 1.4 + instWorld.y * 0.9 + instWorld.z * 1.2;
        float flutter = sin(uTime * 1.65 + phase) * 0.055 * uSway;
        float gust = cos(uTime * 0.92 + instWorld.x * 0.6) * 0.04 * uSway;
        transformed.x += flutter + gust;
        transformed.y += sin(uTime * 1.25 + phase * 1.3) * 0.025 * uSway - uWilt * 0.14;`,
      );
  };

  return mat;
}

export function buildPlant(textures: ProceduralTextureBundle): PlantRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const rand = seededRandom(202605);

  const trunkBaseZ = -0.32;

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.barkColor,
    bumpMap: textures.barkBump,
    bumpScale: 0.048,
    roughness: 0.9,
    metalness: 0.0,
    color: new THREE.Color('#e8dcd0'),
  });

  const darkTwigMat = new THREE.MeshStandardMaterial({
    map: textures.barkColor,
    bumpMap: textures.barkBump,
    bumpScale: 0.03,
    roughness: 0.92,
    metalness: 0.0,
    color: new THREE.Color('#9e836b'),
  });

  const rootMat = new THREE.MeshStandardMaterial({
    map: textures.barkColor,
    bumpMap: textures.barkBump,
    bumpScale: 0.028,
    roughness: 0.84,
    metalness: 0.0,
    color: new THREE.Color('#c9a27b'),
  });

  const leafMatSunlit = new THREE.MeshPhysicalMaterial({
    map: textures.leafColor,
    bumpMap: textures.leafBump,
    bumpScale: 0.022,
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.34,
    side: THREE.DoubleSide,
    color: new THREE.Color('#eefce8'),
    emissive: new THREE.Color('#166534'),
    emissiveIntensity: 0.08,
  });

  const heroLeafMat = new THREE.MeshPhysicalMaterial({
    map: textures.heroLeafColor,
    bumpMap: textures.leafBump,
    bumpScale: 0.024,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
    sheen: 0.35,
    sheenColor: new THREE.Color('#d9f99d'),
    side: THREE.DoubleSide,
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#166534'),
    emissiveIntensity: 0.08,
  });

  const windUniforms: FoliageWindUniforms = {
    uTime: { value: 0 },
    uSway: { value: 1 },
    uWilt: { value: 0 },
  };
  const foliageMatA = createFoliageMaterial(
    textures.foliageSprigColor,
    textures.foliageSprigBump,
    windUniforms,
  );
  const foliageMatB = createFoliageMaterial(
    textures.foliageSprigAltColor,
    textures.foliageSprigBump,
    windUniforms,
  );

  disposables.push(
    barkMat,
    darkTwigMat,
    rootMat,
    leafMatSunlit,
    heroLeafMat,
    foliageMatA,
    foliageMatB,
  );

  // =========================================================================
  // 1. STATELY FLUTED BUTTRESS TRUNK (Matching Reference Shade Tree)
  // =========================================================================
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.06, trunkBaseZ),
    new THREE.Vector3(0.03, 0.95, trunkBaseZ + 0.03),
    new THREE.Vector3(-0.02, 2.05, trunkBaseZ + 0.02),
    new THREE.Vector3(0.04, 3.05, trunkBaseZ - 0.03),
    new THREE.Vector3(-0.04, 4.15, trunkBaseZ - 0.06),
  ]);
  const trunkGeo = createTaperedTubeGeometry(trunkCurve, 34, 0.36, 0.11, 18, 0.56);
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);
  disposables.push(trunkGeo);

  // Sculpted flared surface buttress roots gripping the meadow around the trunk base
  const buttressSpecs: [number, number, number][][] = [
    [
      [-0.14, 0.58, trunkBaseZ + 0.14],
      [-0.36, 0.22, trunkBaseZ + 0.26],
      [-0.64, -0.02, trunkBaseZ + 0.34],
    ],
    [
      [0.16, 0.55, trunkBaseZ + 0.12],
      [0.38, 0.2, trunkBaseZ + 0.22],
      [0.68, -0.02, trunkBaseZ + 0.26],
    ],
    [
      [-0.16, 0.52, trunkBaseZ - 0.12],
      [-0.42, 0.18, trunkBaseZ - 0.28],
      [-0.72, -0.02, trunkBaseZ - 0.44],
    ],
    [
      [0.14, 0.5, trunkBaseZ - 0.14],
      [0.42, 0.16, trunkBaseZ - 0.3],
      [0.7, -0.02, trunkBaseZ - 0.48],
    ],
  ];
  for (const pts of buttressSpecs) {
    const bCurve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const bGeo = createTaperedTubeGeometry(bCurve, 12, 0.13, 0.042, 8);
    const bMesh = new THREE.Mesh(bGeo, barkMat);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);
    disposables.push(bGeo);
  }

  // Subtle front vascular cutaway indicator on mid-trunk (xylem up / phloem down)
  const vascularStripGeo = new THREE.CylinderGeometry(0.11, 0.17, 2.35, 10, 1, true, -0.46, 0.92);
  const vascularStripMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    roughness: 0.4,
    metalness: 0.0,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const vascularStrip = new THREE.Mesh(vascularStripGeo, vascularStripMat);
  vascularStrip.position.set(0.01, 1.52, trunkBaseZ + 0.19);
  group.add(vascularStrip);
  disposables.push(vascularStripGeo, vascularStripMat);

  // =========================================================================
  // 2. EXPOSED BRANCHING ROOT SYSTEM ALONG Z = 0 SOIL CROSS-SECTION
  // =========================================================================
  const rootSpecs: Array<{
    pts: [number, number, number][];
    r0: number;
    r1: number;
    isWaterPath?: boolean;
  }> = [
    {
      pts: [
        [0, 0.02, 0.04],
        [-0.08, -0.95, 0.07],
        [0.08, -2.05, 0.06],
        [-0.05, -3.35, 0.04],
      ],
      r0: 0.17,
      r1: 0.025,
      isWaterPath: true,
    },
    {
      pts: [
        [-0.08, -0.25, 0.04],
        [-0.95, -0.58, 0.07],
        [-2.05, -0.92, 0.06],
        [-3.25, -1.35, 0.04],
      ],
      r0: 0.12,
      r1: 0.02,
      isWaterPath: true,
    },
    {
      pts: [
        [0.08, -0.22, 0.04],
        [1.05, -0.52, 0.07],
        [2.25, -0.88, 0.06],
        [3.35, -1.25, 0.04],
      ],
      r0: 0.12,
      r1: 0.02,
      isWaterPath: true,
    },
    {
      pts: [
        [-0.06, -0.92, 0.06],
        [-0.85, -1.55, 0.07],
        [-1.72, -2.35, 0.05],
        [-2.45, -3.15, 0.04],
      ],
      r0: 0.1,
      r1: 0.02,
      isWaterPath: true,
    },
    {
      pts: [
        [0.06, -1.02, 0.06],
        [0.92, -1.68, 0.07],
        [1.78, -2.45, 0.05],
        [2.52, -3.18, 0.04],
      ],
      r0: 0.1,
      r1: 0.02,
      isWaterPath: true,
    },
    {
      pts: [
        [-1.15, -0.65, 0.06],
        [-1.65, -1.25, 0.06],
        [-2.15, -1.92, 0.05],
      ],
      r0: 0.055,
      r1: 0.014,
    },
    {
      pts: [
        [-2.05, -0.92, 0.06],
        [-2.75, -0.82, 0.05],
        [-3.65, -0.98, 0.04],
      ],
      r0: 0.048,
      r1: 0.012,
    },
    {
      pts: [
        [1.25, -0.58, 0.06],
        [1.82, -1.28, 0.06],
        [2.38, -1.95, 0.05],
      ],
      r0: 0.055,
      r1: 0.014,
    },
    {
      pts: [
        [2.15, -0.86, 0.06],
        [2.95, -0.78, 0.05],
        [3.82, -0.94, 0.04],
      ],
      r0: 0.048,
      r1: 0.012,
    },
    {
      pts: [
        [-0.04, -1.95, 0.06],
        [-0.65, -2.55, 0.06],
        [-1.15, -3.28, 0.04],
      ],
      r0: 0.06,
      r1: 0.014,
    },
    {
      pts: [
        [0.06, -1.85, 0.06],
        [0.72, -2.42, 0.06],
        [1.25, -3.24, 0.04],
      ],
      r0: 0.06,
      r1: 0.014,
    },
    {
      pts: [
        [-1.42, -2.02, 0.06],
        [-2.12, -2.28, 0.05],
        [-2.88, -2.65, 0.04],
      ],
      r0: 0.045,
      r1: 0.012,
    },
    {
      pts: [
        [1.45, -2.08, 0.06],
        [2.18, -2.35, 0.05],
        [2.92, -2.72, 0.04],
      ],
      r0: 0.045,
      r1: 0.012,
    },
    {
      pts: [
        [-2.75, -1.16, 0.05],
        [-3.18, -1.55, 0.05],
        [-3.52, -1.92, 0.04],
      ],
      r0: 0.024,
      r1: 0.008,
    },
    {
      pts: [
        [2.78, -1.08, 0.05],
        [3.22, -1.52, 0.05],
        [3.65, -1.88, 0.04],
      ],
      r0: 0.024,
      r1: 0.008,
    },
    {
      pts: [
        [-0.85, -1.55, 0.06],
        [-0.65, -2.05, 0.06],
        [-0.88, -2.52, 0.05],
      ],
      r0: 0.026,
      r1: 0.009,
    },
    {
      pts: [
        [0.92, -1.68, 0.06],
        [0.68, -2.18, 0.06],
        [0.95, -2.62, 0.05],
      ],
      r0: 0.026,
      r1: 0.009,
    },
    {
      pts: [
        [0, -0.15, trunkBaseZ],
        [-0.6, -0.85, -1.1],
        [-1.2, -1.8, -1.7],
      ],
      r0: 0.09,
      r1: 0.02,
    },
    {
      pts: [
        [0, -0.18, trunkBaseZ],
        [0.7, -0.95, -1.2],
        [1.3, -2.0, -1.8],
      ],
      r0: 0.09,
      r1: 0.02,
    },
  ];

  const rootWaterStartCurves: THREE.Vector3[][] = [];

  for (const r of rootSpecs) {
    const pts = r.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const rGeo = createTaperedTubeGeometry(curve, 20, r.r0, r.r1, 8);
    const rMesh = new THREE.Mesh(rGeo, rootMat);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    group.add(rMesh);
    disposables.push(rGeo);

    if (r.isWaterPath) {
      const tip = pts[pts.length - 1];
      const soilStart = tip.clone().add(new THREE.Vector3(tip.x * 0.18, -0.25, 0.04));
      rootWaterStartCurves.push([soilStart, ...pts.slice().reverse()]);
    }
  }

  // =========================================================================
  // 3. MULTI-TIER ARCHITECTURAL BRANCHING SKELETON (Primary -> Secondary -> Twigs)
  // =========================================================================
  interface LimbSpec {
    pts: [number, number, number][];
    r0: number;
    r1: number;
    isTwig?: boolean;
    isHeroBranch?: boolean;
  }

  // Sculpted spreading primary limbs echoing the majestic umbrella tree in the reference image
  const primaryLimbs: LimbSpec[] = [
    // 0: Lower sweeping left bough
    {
      pts: [
        [-0.04, 2.02, trunkBaseZ + 0.02],
        [-1.12, 2.52, trunkBaseZ + 0.22],
        [-2.35, 2.98, trunkBaseZ + 0.36],
        [-3.08, 3.22, trunkBaseZ + 0.25],
      ],
      r0: 0.155,
      r1: 0.036,
    },
    // 1: Mid-upper sweeping left bough
    {
      pts: [
        [-0.03, 2.75, trunkBaseZ - 0.02],
        [-0.95, 3.55, trunkBaseZ - 0.12],
        [-1.95, 4.48, trunkBaseZ - 0.05],
        [-2.48, 5.02, trunkBaseZ + 0.08],
      ],
      r0: 0.135,
      r1: 0.032,
    },
    // 2: Lower-right foreground hero bough (carries the close-up Hero Zoom Leaf)
    {
      pts: [
        [0.05, 2.12, trunkBaseZ + 0.04],
        [0.98, 2.46, 0.25],
        [1.82, 2.74, 0.88],
      ],
      r0: 0.135,
      r1: 0.038,
      isHeroBranch: true,
    },
    // 3: Wide sweeping right bough
    {
      pts: [
        [0.05, 2.42, trunkBaseZ - 0.02],
        [1.18, 2.98, trunkBaseZ - 0.12],
        [2.32, 3.55, trunkBaseZ - 0.04],
        [3.12, 3.85, trunkBaseZ + 0.12],
      ],
      r0: 0.145,
      r1: 0.035,
    },
    // 4: Upper right crown limb
    {
      pts: [
        [0.04, 3.12, trunkBaseZ - 0.04],
        [0.92, 4.02, trunkBaseZ - 0.18],
        [1.76, 4.88, trunkBaseZ - 0.08],
        [2.18, 5.42, trunkBaseZ + 0.08],
      ],
      r0: 0.125,
      r1: 0.03,
    },
    // 5: Central tall apex leader
    {
      pts: [
        [-0.02, 3.72, trunkBaseZ - 0.05],
        [-0.18, 4.78, trunkBaseZ + 0.04],
        [0.14, 5.75, trunkBaseZ - 0.02],
      ],
      r0: 0.115,
      r1: 0.028,
    },
    // 6: Back-left depth bough
    {
      pts: [
        [-0.03, 2.55, trunkBaseZ - 0.06],
        [-0.95, 3.35, -1.25],
        [-1.85, 4.25, -1.95],
      ],
      r0: 0.12,
      r1: 0.03,
    },
    // 7: Back-right depth bough
    {
      pts: [
        [0.04, 2.68, trunkBaseZ - 0.06],
        [1.02, 3.45, -1.22],
        [1.92, 4.32, -1.88],
      ],
      r0: 0.12,
      r1: 0.03,
    },
    // 8: Front-left sculptural mid bough
    {
      pts: [
        [-0.02, 2.48, trunkBaseZ + 0.05],
        [-0.78, 3.18, 0.52],
        [-1.58, 3.82, 1.08],
      ],
      r0: 0.11,
      r1: 0.028,
    },
    // 9: Front-upper central bough
    {
      pts: [
        [0.02, 3.25, trunkBaseZ + 0.04],
        [0.32, 4.05, 0.65],
        [0.58, 4.75, 1.18],
      ],
      r0: 0.1,
      r1: 0.026,
    },
  ];

  // Secondary structural sub-boughs & fine twigs creating authentic dark silhouette details inside the crown
  const secondaryLimbs: LimbSpec[] = [
    // Lower-left drooping wing twig (signature silhouette on left of reference tree!)
    {
      pts: [
        [-1.35, 2.58, trunkBaseZ + 0.26],
        [-2.25, 2.28, trunkBaseZ + 0.38],
        [-3.22, 2.32, trunkBaseZ + 0.22],
      ],
      r0: 0.072,
      r1: 0.02,
      isTwig: true,
    },
    {
      pts: [
        [-1.12, 2.52, trunkBaseZ + 0.22],
        [-1.55, 1.98, trunkBaseZ + 0.42],
        [-1.98, 1.88, trunkBaseZ + 0.55],
      ],
      r0: 0.058,
      r1: 0.018,
      isTwig: true,
    },
    {
      pts: [
        [-1.78, 2.82, trunkBaseZ + 0.32],
        [-2.35, 3.55, trunkBaseZ + 0.18],
        [-2.88, 4.08, trunkBaseZ + 0.05],
      ],
      r0: 0.068,
      r1: 0.018,
      isTwig: true,
    },
    {
      pts: [
        [-1.08, 3.65, trunkBaseZ - 0.1],
        [-1.48, 4.55, trunkBaseZ - 0.45],
        [-1.65, 5.42, trunkBaseZ - 0.32],
      ],
      r0: 0.068,
      r1: 0.018,
      isTwig: true,
    },
    {
      pts: [
        [-0.85, 3.45, trunkBaseZ - 0.1],
        [-0.45, 4.42, trunkBaseZ + 0.42],
        [-0.88, 5.25, trunkBaseZ + 0.65],
      ],
      r0: 0.062,
      r1: 0.018,
      isTwig: true,
    },
    // Lower-right drooping bough & outer right wing
    {
      pts: [
        [1.38, 3.08, trunkBaseZ - 0.1],
        [2.28, 2.68, trunkBaseZ - 0.15],
        [3.18, 2.65, trunkBaseZ - 0.05],
      ],
      r0: 0.068,
      r1: 0.02,
      isTwig: true,
    },
    {
      pts: [
        [1.68, 3.28, trunkBaseZ - 0.08],
        [2.25, 4.05, trunkBaseZ + 0.28],
        [2.85, 4.58, trunkBaseZ + 0.32],
      ],
      r0: 0.065,
      r1: 0.018,
      isTwig: true,
    },
    {
      pts: [
        [0.95, 4.05, trunkBaseZ - 0.16],
        [1.18, 4.95, trunkBaseZ - 0.55],
        [1.22, 5.72, trunkBaseZ - 0.38],
      ],
      r0: 0.064,
      r1: 0.018,
      isTwig: true,
    },
    // Upper crown arch twigs
    {
      pts: [
        [-0.12, 4.55, trunkBaseZ + 0.02],
        [-0.88, 5.38, trunkBaseZ - 0.08],
        [-1.25, 5.88, trunkBaseZ + 0.12],
      ],
      r0: 0.058,
      r1: 0.016,
      isTwig: true,
    },
    {
      pts: [
        [-0.08, 4.65, trunkBaseZ + 0.02],
        [0.75, 5.45, trunkBaseZ - 0.12],
        [1.18, 5.95, trunkBaseZ + 0.05],
      ],
      r0: 0.058,
      r1: 0.016,
      isTwig: true,
    },
    // Back depth twigs for 360-degree orbit beauty
    {
      pts: [
        [-0.95, 3.35, -1.25],
        [-1.78, 3.15, -1.65],
        [-2.55, 3.38, -1.45],
      ],
      r0: 0.06,
      r1: 0.016,
      isTwig: true,
    },
    {
      pts: [
        [1.02, 3.45, -1.22],
        [1.82, 3.25, -1.62],
        [2.58, 3.48, -1.42],
      ],
      r0: 0.06,
      r1: 0.016,
      isTwig: true,
    },
    {
      pts: [
        [0.0, 3.85, trunkBaseZ - 0.08],
        [0.05, 4.68, -1.15],
        [-0.12, 5.35, -1.72],
      ],
      r0: 0.068,
      r1: 0.018,
      isTwig: true,
    },
  ];

  const primaryCurves: THREE.CatmullRomCurve3[] = [];
  for (const limb of primaryLimbs) {
    const pts = limb.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    primaryCurves.push(curve);
    const geo = createTaperedTubeGeometry(curve, 18, limb.r0, limb.r1, 9);
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  for (const sub of secondaryLimbs) {
    const pts = sub.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = createTaperedTubeGeometry(curve, 12, sub.r0, sub.r1, 7);
    const mesh = new THREE.Mesh(geo, darkTwigMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  // =========================================================================
  // 4. LUSH PHOTOREALISTIC INSTANCED FOLIAGE CANOPY (660 Curved Botanical Clusters)
  // =========================================================================
  // 22 billowing organic foliage sub-domes sculpted to mirror the lush umbrella silhouette
  // of the reference shade tree while leaving realistic open branch-fork windows!
  const canopyDomes: Array<{
    c: [number, number, number];
    rx: number;
    ry: number;
    rz: number;
    count: number;
    scaleRange: [number, number];
  }> = [
    // Grand upper dome crown (tall & full)
    { c: [0.0, 5.82, -0.25], rx: 1.48, ry: 0.85, rz: 1.25, count: 52, scaleRange: [0.76, 1.06] },
    { c: [-1.18, 5.45, -0.22], rx: 1.25, ry: 0.82, rz: 1.15, count: 44, scaleRange: [0.74, 1.04] },
    { c: [1.18, 5.48, -0.2], rx: 1.22, ry: 0.82, rz: 1.12, count: 44, scaleRange: [0.74, 1.04] },

    // Upper-mid billowing side shoulders
    { c: [-2.18, 4.78, -0.15], rx: 1.25, ry: 0.85, rz: 1.15, count: 42, scaleRange: [0.74, 1.04] },
    { c: [2.15, 4.82, -0.1], rx: 1.22, ry: 0.84, rz: 1.12, count: 40, scaleRange: [0.74, 1.02] },
    { c: [-0.25, 4.85, 0.72], rx: 1.25, ry: 0.78, rz: 0.92, count: 38, scaleRange: [0.72, 0.98] },
    { c: [0.85, 4.65, 0.82], rx: 1.08, ry: 0.72, rz: 0.86, count: 34, scaleRange: [0.7, 0.96] },

    // Broad outer left & right shade wings (matching the wide graceful drape of the reference tree!)
    { c: [-2.88, 3.72, 0.08], rx: 1.12, ry: 0.78, rz: 1.05, count: 38, scaleRange: [0.72, 1.02] },
    { c: [-3.12, 2.68, 0.15], rx: 1.05, ry: 0.68, rz: 0.92, count: 32, scaleRange: [0.68, 0.96] },
    { c: [-2.05, 2.08, 0.25], rx: 0.78, ry: 0.52, rz: 0.75, count: 20, scaleRange: [0.62, 0.88] },

    { c: [2.95, 3.92, 0.06], rx: 1.12, ry: 0.78, rz: 1.02, count: 36, scaleRange: [0.72, 1.02] },
    { c: [3.22, 2.88, -0.05], rx: 1.05, ry: 0.68, rz: 0.95, count: 32, scaleRange: [0.68, 0.96] },
    { c: [1.95, 2.25, -0.58], rx: 0.85, ry: 0.54, rz: 0.78, count: 18, scaleRange: [0.64, 0.88] },

    // Front sculptural mid-canopy puffs (keeping trunk fork open below y=3.3)
    { c: [-1.52, 3.88, 0.92], rx: 1.02, ry: 0.72, rz: 0.85, count: 32, scaleRange: [0.68, 0.96] },
    { c: [0.15, 3.88, 0.85], rx: 0.95, ry: 0.62, rz: 0.78, count: 24, scaleRange: [0.65, 0.92] },

    // Back canopy depth volume (so orbiting 360° reveals a full majestic round tree!)
    { c: [0.0, 5.15, -1.48], rx: 1.45, ry: 0.92, rz: 1.05, count: 36, scaleRange: [0.76, 1.08] },
    { c: [-1.72, 4.12, -1.68], rx: 1.28, ry: 0.88, rz: 1.02, count: 32, scaleRange: [0.74, 1.05] },
    { c: [1.75, 4.18, -1.62], rx: 1.28, ry: 0.88, rz: 1.02, count: 32, scaleRange: [0.74, 1.05] },
    { c: [-2.42, 3.15, -1.35], rx: 1.02, ry: 0.72, rz: 0.88, count: 22, scaleRange: [0.7, 0.98] },
    { c: [2.45, 3.22, -1.32], rx: 1.02, ry: 0.72, rz: 0.88, count: 22, scaleRange: [0.7, 0.98] },
  ];

  const clusterGeo = createFoliageClusterGeometry();
  disposables.push(clusterGeo);

  interface FoliagePlacement {
    pos: THREE.Vector3;
    rot: THREE.Euler;
    scale: number;
    color: THREE.Color;
  }
  const placementsA: FoliagePlacement[] = [];
  const placementsB: FoliagePlacement[] = [];
  const canopyLeafPoints: THREE.Vector3[] = [];
  const crownCenter = new THREE.Vector3(0, 3.85, -0.32);

  for (const dome of canopyDomes) {
    for (let i = 0; i < dome.count; i++) {
      // Uniformly biased toward outer surface of each organic sub-dome for billowy silhouette
      const theta = rand() * Math.PI * 2;
      const cosPhi = 2 * rand() - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const rDist = Math.pow(rand(), 0.42);

      const px = dome.c[0] + sinPhi * Math.cos(theta) * dome.rx * rDist;
      const py = dome.c[1] + cosPhi * dome.ry * rDist;
      const pz = dome.c[2] + sinPhi * Math.sin(theta) * dome.rz * rDist;

      // Preserve clean viewing space directly around the foreground Hero Zoom Leaf!
      if (px > 1.35 && px < 3.05 && py > 2.0 && py < 3.35 && pz > 0.65) {
        continue;
      }

      const pos = new THREE.Vector3(px, py, pz);
      const rot = new THREE.Euler(
        (rand() - 0.5) * 0.9,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.85,
      );
      const sc = THREE.MathUtils.lerp(dome.scaleRange[0], dome.scaleRange[1], rand());

      // Rich photorealistic canopy lighting & AO color gradient:
      // inner/lower crown -> deep emerald forest shadow; outer sunlit upper-left -> bright olive-lime
      _vec.subVectors(pos, crownCenter);
      const radialDist = Math.min(1, _vec.length() / 3.4);
      const sunDot = _vec.lengthSq() > 0.001 ? _vec.normalize().dot(_sunDir) : 0;
      const heightFactor = THREE.MathUtils.clamp((py - 2.0) / 4.4, 0, 1);

      const lightScore = THREE.MathUtils.clamp(
        0.18 + heightFactor * 0.42 + radialDist * 0.25 + (sunDot * 0.5 + 0.5) * 0.25 + (rand() - 0.5) * 0.16,
        0.05,
        1.0,
      );

      const col = new THREE.Color().setHSL(
        0.245 + (1 - lightScore) * 0.055 + (rand() - 0.5) * 0.018,
        0.46 + lightScore * 0.18,
        0.34 + lightScore * 0.48,
      );

      const entry: FoliagePlacement = { pos, rot, scale: sc, color: col };
      if ((placementsA.length + placementsB.length) % 2 === 0) {
        placementsA.push(entry);
      } else {
        placementsB.push(entry);
      }

      if (i % 7 === 0) {
        canopyLeafPoints.push(pos);
      }
    }
  }

  const foliageInstA = new THREE.InstancedMesh(clusterGeo, foliageMatA, placementsA.length);
  foliageInstA.castShadow = true;
  foliageInstA.receiveShadow = true;
  placementsA.forEach((p, idx) => {
    _dummy.position.copy(p.pos);
    _dummy.rotation.copy(p.rot);
    _dummy.scale.setScalar(p.scale);
    _dummy.updateMatrix();
    foliageInstA.setMatrixAt(idx, _dummy.matrix);
    foliageInstA.setColorAt(idx, p.color);
  });
  foliageInstA.instanceMatrix.needsUpdate = true;
  if (foliageInstA.instanceColor) foliageInstA.instanceColor.needsUpdate = true;
  foliageInstA.computeBoundingSphere();
  group.add(foliageInstA);

  const foliageInstB = new THREE.InstancedMesh(clusterGeo, foliageMatB, placementsB.length);
  foliageInstB.castShadow = true;
  foliageInstB.receiveShadow = true;
  placementsB.forEach((p, idx) => {
    _dummy.position.copy(p.pos);
    _dummy.rotation.copy(p.rot);
    _dummy.scale.setScalar(p.scale);
    _dummy.updateMatrix();
    foliageInstB.setMatrixAt(idx, _dummy.matrix);
    foliageInstB.setColorAt(idx, p.color);
  });
  foliageInstB.instanceMatrix.needsUpdate = true;
  if (foliageInstB.instanceColor) foliageInstB.instanceColor.needsUpdate = true;
  foliageInstB.computeBoundingSphere();
  group.add(foliageInstB);

  // =========================================================================
  // 5. HERO ZOOM LEAF WITH CHLOROPLASTS, MITOCHONDRIA & STOMATA
  // =========================================================================
  const heroBranchEnd = primaryCurves[2].getPointAt(1.0); // (1.82, 2.74, 0.88)
  const heroLeafPivot = new THREE.Group();
  heroLeafPivot.position.copy(heroBranchEnd);
  const heroBaseRotX = -0.32;
  const heroBaseRotY = 0.36;
  const heroBaseRotZ = -0.12;
  heroLeafPivot.rotation.set(heroBaseRotX, heroBaseRotY, heroBaseRotZ);

  const heroW = 1.24;
  const heroL = 1.98;
  const heroLeafGeo = createSculptedLeafGeometry(heroW, heroL);
  const heroLeafMesh = new THREE.Mesh(heroLeafGeo, heroLeafMat);
  heroLeafMesh.castShadow = true;
  heroLeafMesh.receiveShadow = true;
  heroLeafPivot.add(heroLeafMesh);
  disposables.push(heroLeafGeo);

  // Raised 3D botanical midrib vein along Hero Leaf
  const midribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.01, 0),
    new THREE.Vector3(0, 0.15, heroL * 0.42),
    new THREE.Vector3(0, 0.05, heroL * 0.82),
    new THREE.Vector3(0, -0.14, heroL * 0.98),
  ]);
  const midribGeo = createTaperedTubeGeometry(midribCurve, 18, 0.03, 0.008, 6);
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0xbef264,
    roughness: 0.42,
    metalness: 0.0,
  });
  const midribMesh = new THREE.Mesh(midribGeo, veinMat);
  heroLeafPivot.add(midribMesh);
  disposables.push(midribGeo, veinMat);

  // 56 Glowing 3D Chloroplast Organelles (Hạt Diệp lục / Lục lạp)
  const chloroGeo = new THREE.SphereGeometry(0.044, 16, 12);
  chloroGeo.scale(1.42, 0.62, 1.0);
  const chloroMat = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color('#4ade80'),
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const chloroCount = 56;
  const chloroplasts = new THREE.InstancedMesh(chloroGeo, chloroMat, chloroCount);
  const chloroBaseData: Array<{ pos: THREE.Vector3; rot: THREE.Euler; scale: number; phase: number }> = [];

  for (let i = 0; i < chloroCount; i++) {
    const angle = i * 2.3999632;
    const rad = Math.sqrt((i + 0.5) / chloroCount);
    const localX = Math.cos(angle) * rad * 0.35;
    const localZ = heroL * 0.5 + Math.sin(angle) * rad * 0.43;
    const v = localZ / heroL;
    const halfWidthProfile =
      Math.sin(Math.pow(v, 0.72) * Math.PI) * (1.0 - 0.14 * Math.pow(v, 2.2));
    const s = Math.min(1, Math.abs(localX) / Math.max(0.01, halfWidthProfile * heroW * 0.5));
    const archY = Math.sin(v * Math.PI * 0.85) * heroL * 0.12 - v * v * heroL * 0.14;
    const cupY = s * halfWidthProfile * heroW * 0.085;
    const localY = archY + cupY + 0.036;

    const pos = new THREE.Vector3(localX, localY, localZ);
    const rot = new THREE.Euler(0.15 * Math.sin(i), angle, 0.12 * Math.cos(i));
    const sc = 0.78 + (i % 5) * 0.1;

    chloroBaseData.push({ pos, rot, scale: sc, phase: i * 0.42 });
    _dummy.position.copy(pos);
    _dummy.rotation.copy(rot);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    chloroplasts.setMatrixAt(i, _dummy.matrix);

    _color.setHSL(0.36 + (i % 5) * 0.012, 0.78, 0.42 + (i % 3) * 0.05);
    chloroplasts.setColorAt(i, _color);
  }
  chloroplasts.instanceMatrix.needsUpdate = true;
  if (chloroplasts.instanceColor) chloroplasts.instanceColor.needsUpdate = true;
  chloroplasts.computeBoundingSphere();
  heroLeafPivot.add(chloroplasts);
  disposables.push(chloroGeo, chloroMat);

  // 26 Sculpted 3D Mitochondria Organelles (Ti thể — hô hấp hiếu khí tạo ATP)
  const mitoGeo = new THREE.CapsuleGeometry(0.02, 0.054, 6, 12);
  mitoGeo.rotateZ(Math.PI / 2);
  const mitoMat = new THREE.MeshPhysicalMaterial({
    color: 0xf97316,
    emissive: new THREE.Color('#fb923c'),
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.05,
    clearcoat: 0.58,
    clearcoatRoughness: 0.2,
  });
  const mitoCount = 26;
  const mitochondria = new THREE.InstancedMesh(mitoGeo, mitoMat, mitoCount);
  const mitoBaseData: Array<{ pos: THREE.Vector3; rot: THREE.Euler; scale: number; phase: number }> = [];

  for (let i = 0; i < mitoCount; i++) {
    const angle = i * 2.3999632 + 1.15;
    const rad = Math.sqrt((i + 0.65) / mitoCount) * 0.92;
    const localX = Math.cos(angle) * rad * 0.33;
    const localZ = heroL * 0.5 + Math.sin(angle) * rad * 0.41;
    const v = localZ / heroL;
    const halfWidthProfile =
      Math.sin(Math.pow(v, 0.72) * Math.PI) * (1.0 - 0.14 * Math.pow(v, 2.2));
    const s = Math.min(1, Math.abs(localX) / Math.max(0.01, halfWidthProfile * heroW * 0.5));
    const archY = Math.sin(v * Math.PI * 0.85) * heroL * 0.12 - v * v * heroL * 0.14;
    const cupY = s * halfWidthProfile * heroW * 0.085;
    const localY = archY + cupY + 0.042;

    const pos = new THREE.Vector3(localX, localY, localZ);
    const rot = new THREE.Euler(0.1 * Math.cos(i), angle + 0.6, 0.14 * Math.sin(i));
    const sc = 0.86 + (i % 4) * 0.1;

    mitoBaseData.push({ pos, rot, scale: sc, phase: i * 0.67 });
    _dummy.position.copy(pos);
    _dummy.rotation.copy(rot);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    mitochondria.setMatrixAt(i, _dummy.matrix);

    _color.setHSL(0.055 + (i % 4) * 0.012, 0.9, 0.5 + (i % 3) * 0.05);
    mitochondria.setColorAt(i, _color);
  }
  mitochondria.instanceMatrix.needsUpdate = true;
  if (mitochondria.instanceColor) mitochondria.instanceColor.needsUpdate = true;
  mitochondria.computeBoundingSphere();
  heroLeafPivot.add(mitochondria);
  disposables.push(mitoGeo, mitoMat);

  // Translucent epidermal inspection lens rim hovering over the cellular window
  const lensGeo = new THREE.RingGeometry(0.4, 0.425, 36);
  const lensMat = new THREE.MeshBasicMaterial({
    color: 0xd1fae5,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lensRim = new THREE.Mesh(lensGeo, lensMat);
  lensRim.rotation.x = -Math.PI / 2;
  lensRim.position.set(0, 0.17, heroL * 0.5);
  lensRim.scale.set(0.98, 1.2, 1);
  heroLeafPivot.add(lensRim);
  disposables.push(lensGeo, lensMat);

  // 4 Paired Stomata (Khí khổng) on Hero Leaf
  const guardCellGeo = new THREE.TorusGeometry(0.042, 0.014, 8, 16);
  const guardCellMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    emissive: 0x059669,
    emissiveIntensity: 0.18,
    roughness: 0.4,
  });
  const stomataLocalPositions = [
    new THREE.Vector3(-0.33, 0.165, heroL * 0.34),
    new THREE.Vector3(0.35, 0.165, heroL * 0.42),
    new THREE.Vector3(-0.31, 0.125, heroL * 0.66),
    new THREE.Vector3(0.3, 0.12, heroL * 0.68),
  ];
  const stomataMeshes: THREE.Mesh[] = [];
  for (const sp of stomataLocalPositions) {
    const st = new THREE.Mesh(guardCellGeo, guardCellMat);
    st.position.copy(sp);
    st.rotation.x = Math.PI / 2;
    st.scale.set(1.35, 0.72, 1);
    heroLeafPivot.add(st);
    stomataMeshes.push(st);
  }
  disposables.push(guardCellGeo, guardCellMat);

  group.add(heroLeafPivot);
  heroLeafPivot.updateMatrixWorld(true);

  const heroLeafCenter = new THREE.Vector3(0, 0.14, heroL * 0.5).applyMatrix4(
    heroLeafPivot.matrixWorld,
  );
  const heroMitochondriaCenter = new THREE.Vector3(0.2, 0.15, heroL * 0.58).applyMatrix4(
    heroLeafPivot.matrixWorld,
  );
  const heroLeafNormal = new THREE.Vector3(0, 1, 0)
    .transformDirection(heroLeafPivot.matrixWorld)
    .normalize();
  const heroStomataPoints = stomataLocalPositions.map((sp) =>
    sp.clone().applyMatrix4(heroLeafPivot.matrixWorld),
  );

  // =========================================================================
  // 6. BLOOMING FLOWERS & YOUNG GROWING BUDS ON OUTER SUNLIT CROWN
  // =========================================================================
  const flowerPoints: THREE.Vector3[] = [];
  const petalGeo = new THREE.SphereGeometry(0.105, 10, 8);
  petalGeo.scale(0.68, 0.28, 1.35);
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff1f2,
    emissive: 0xfb7185,
    emissiveIntensity: 0.12,
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.25,
    side: THREE.DoubleSide,
  });
  const stamenGeo = new THREE.SphereGeometry(0.064, 12, 10);
  const stamenMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.32,
    roughness: 0.3,
    metalness: 0.05,
  });
  const calyxGeo = new THREE.ConeGeometry(0.06, 0.11, 6);
  const calyxMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c0f,
    roughness: 0.65,
  });
  const youngFruitGeo = new THREE.SphereGeometry(0.09, 12, 10);
  youngFruitGeo.scale(0.95, 1.12, 0.95);
  const youngFruitMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.16,
    roughness: 0.34,
    clearcoat: 0.45,
  });
  disposables.push(
    petalGeo,
    petalMat,
    stamenGeo,
    stamenMat,
    calyxGeo,
    calyxMat,
    youngFruitGeo,
    youngFruitMat,
  );

  const flowerAnchors: Array<{ pos: THREE.Vector3; rot: [number, number, number]; scale: number; hasFruit?: boolean }> = [
    { pos: new THREE.Vector3(-2.55, 3.85, 0.85), rot: [0.42, -0.5, 0.2], scale: 1.05 },
    { pos: new THREE.Vector3(-1.35, 5.45, 0.65), rot: [0.3, -0.2, 0.15], scale: 1.0 },
    { pos: new THREE.Vector3(2.48, 4.48, 0.72), rot: [0.38, 0.45, -0.18], scale: 1.05, hasFruit: true },
    { pos: new THREE.Vector3(0.18, 6.18, 0.55), rot: [0.22, 0.1, -0.08], scale: 1.08 },
    { pos: new THREE.Vector3(-1.55, 3.65, 1.52), rot: [0.48, -0.35, 0.12], scale: 0.98, hasFruit: true },
  ];

  for (const fa of flowerAnchors) {
    const fGroup = new THREE.Group();
    fGroup.position.copy(fa.pos);
    fGroup.rotation.set(fa.rot[0], fa.rot[1], fa.rot[2]);
    fGroup.scale.setScalar(fa.scale);

    const calyx = new THREE.Mesh(calyxGeo, calyxMat);
    calyx.position.y = -0.05;
    calyx.rotation.x = Math.PI;
    fGroup.add(calyx);

    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.set(Math.sin(a) * 0.1, 0.03, Math.cos(a) * 0.1);
      petal.rotation.y = a;
      petal.rotation.x = -0.28;
      fGroup.add(petal);
    }

    const stamen = new THREE.Mesh(stamenGeo, stamenMat);
    stamen.position.y = 0.05;
    fGroup.add(stamen);

    if (fa.hasFruit) {
      const fruit = new THREE.Mesh(youngFruitGeo, youngFruitMat);
      fruit.position.set(0.15, -0.11, 0.06);
      fGroup.add(fruit);
    }

    group.add(fGroup);
    flowerPoints.push(fa.pos.clone());
  }

  // =========================================================================
  // 7. GERMINATING SEED IN TOPSOIL CUTAWAY (Hạt nảy mầm — hô hấp rất mạnh)
  // =========================================================================
  const germinatingSeedPos = new THREE.Vector3(2.65, -0.38, 0.1);
  const seedGroup = new THREE.Group();
  seedGroup.position.copy(germinatingSeedPos);

  const seedCoatGeo = new THREE.SphereGeometry(0.16, 16, 12);
  seedCoatGeo.scale(1.28, 0.88, 0.72);
  const seedCoatMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.22,
    roughness: 0.56,
    metalness: 0.02,
  });
  const seedCoat = new THREE.Mesh(seedCoatGeo, seedCoatMat);
  seedCoat.rotation.z = -0.25;
  seedGroup.add(seedCoat);

  const radicleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, -0.06, 0.02),
    new THREE.Vector3(-0.12, -0.28, 0.03),
    new THREE.Vector3(-0.05, -0.52, 0.02),
  ]);
  const radicleGeo = createTaperedTubeGeometry(radicleCurve, 12, 0.042, 0.012, 8);
  const radicleMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.14,
    roughness: 0.6,
  });
  seedGroup.add(new THREE.Mesh(radicleGeo, radicleMat));

  const sproutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.05, 0.02),
    new THREE.Vector3(0.12, 0.28, 0.03),
    new THREE.Vector3(0.08, 0.54, 0.02),
  ]);
  const sproutGeo = createTaperedTubeGeometry(sproutCurve, 12, 0.038, 0.018, 8);
  const sproutMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x4d7c0f,
    emissiveIntensity: 0.2,
    roughness: 0.42,
  });
  seedGroup.add(new THREE.Mesh(sproutGeo, sproutMat));

  const babyLeafGeo = createSculptedLeafGeometry(0.18, 0.28);
  const babyLeafL = new THREE.Mesh(babyLeafGeo, leafMatSunlit);
  babyLeafL.position.set(0.08, 0.52, 0.02);
  babyLeafL.rotation.set(-0.4, -1.1, 0.2);
  seedGroup.add(babyLeafL);

  const babyLeafR = new THREE.Mesh(babyLeafGeo, leafMatSunlit);
  babyLeafR.position.set(0.08, 0.52, 0.02);
  babyLeafR.rotation.set(-0.4, 1.1, -0.2);
  seedGroup.add(babyLeafR);

  group.add(seedGroup);
  disposables.push(
    seedCoatGeo,
    seedCoatMat,
    radicleGeo,
    radicleMat,
    sproutGeo,
    sproutMat,
    babyLeafGeo,
  );

  const rootRespirationPoints = [
    new THREE.Vector3(-2.1, -0.95, 0.12),
    new THREE.Vector3(-1.25, -1.88, 0.12),
    new THREE.Vector3(0.02, -1.55, 0.12),
    new THREE.Vector3(1.55, -1.65, 0.12),
    germinatingSeedPos.clone(),
  ];

  // =========================================================================
  // 8. VASCULAR TRANSPORT CURVES (WATER UP & ORGANIC GLUCOSE DOWN)
  // =========================================================================
  const waterPaths: THREE.CatmullRomCurve3[] = [];
  const organicPaths: THREE.CatmullRomCurve3[] = [];

  const branchTargetsForWater = [0, 1, 2, 3, 4, 5];
  for (let i = 0; i < rootWaterStartCurves.length; i++) {
    const rootPts = rootWaterStartCurves[i];
    const targetBranch = primaryCurves[branchTargetsForWater[i % branchTargetsForWater.length]];
    const trunkPts = [
      new THREE.Vector3(-0.04 + (i - 2) * 0.025, 0.45, trunkBaseZ + 0.22),
      new THREE.Vector3(-0.02 + (i - 2) * 0.02, 1.45, trunkBaseZ + 0.24),
      new THREE.Vector3(0.0 + (i - 2) * 0.015, 2.25, trunkBaseZ + 0.18),
    ];
    const branchPts = [
      targetBranch.getPointAt(0.35),
      targetBranch.getPointAt(0.75),
      targetBranch.getPointAt(1.0),
    ];
    waterPaths.push(new THREE.CatmullRomCurve3([...rootPts, ...trunkPts, ...branchPts]));
  }
  // Dedicated water pathway straight into Hero Leaf
  waterPaths.push(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.4, -2.9, 0.08),
      new THREE.Vector3(1.1, -1.5, 0.09),
      new THREE.Vector3(0.12, -0.2, 0.07),
      new THREE.Vector3(0.06, 1.2, trunkBaseZ + 0.25),
      new THREE.Vector3(0.14, 2.15, trunkBaseZ + 0.16),
      primaryCurves[2].getPointAt(0.5),
      heroBranchEnd.clone(),
      heroLeafCenter.clone(),
    ]),
  );

  // Organic Matter (Glucose & Starch): formed in leaves -> phloem down trunk -> roots
  const organicStarts = [
    heroLeafCenter.clone(),
    primaryCurves[0].getPointAt(0.9),
    primaryCurves[1].getPointAt(0.88),
    primaryCurves[3].getPointAt(0.9),
    primaryCurves[5].getPointAt(0.88),
  ];
  const organicRootEnds = [
    new THREE.Vector3(1.9, -1.8, 0.08),
    new THREE.Vector3(-2.1, -1.6, 0.08),
    new THREE.Vector3(-1.3, -2.5, 0.08),
    new THREE.Vector3(2.2, -1.0, 0.08),
    new THREE.Vector3(-0.1, -2.8, 0.08),
  ];
  for (let i = 0; i < organicStarts.length; i++) {
    const start = organicStarts[i];
    const midBranch = start.clone().lerp(new THREE.Vector3(0.04, 2.35, trunkBaseZ + 0.22), 0.55);
    const trunkTop = new THREE.Vector3(0.07 + (i % 2 === 0 ? 0.04 : -0.04), 2.15, trunkBaseZ + 0.26);
    const trunkMid = new THREE.Vector3(0.06 + (i % 2 === 0 ? 0.03 : -0.03), 1.05, trunkBaseZ + 0.27);
    const collar = new THREE.Vector3(0.04, -0.15, 0.08);
    const end = organicRootEnds[i];
    const rootMid = collar.clone().lerp(end, 0.52);
    organicPaths.push(
      new THREE.CatmullRomCurve3([start, midBranch, trunkTop, trunkMid, collar, rootMid, end]),
    );
  }

  const healthyLeafTint = new THREE.Color('#ffffff');
  const wiltedLeafTint = new THREE.Color('#c8be64');

  return {
    group,
    waterPaths,
    organicPaths,
    canopyLeafPoints,
    flowerPoints,
    rootRespirationPoints,
    germinatingSeedPos,
    heroLeafCenter,
    heroLeafNormal,
    heroStomataPoints,
    heroMitochondriaCenter,
    update(
      elapsed,
      lightNorm,
      wiltFactor,
      photosynthesisNorm,
      respirationNorm,
      atpNorm,
      showPhotosynthesis,
      showRespiration,
      isPlaying,
    ) {
      // 1. GPU Foliage Wind Rustle & Drought Wilt Droop + Color Shift
      windUniforms.uTime.value = elapsed;
      windUniforms.uSway.value = isPlaying ? 1.0 : 0.0;
      windUniforms.uWilt.value = wiltFactor;

      foliageMatA.color.copy(healthyLeafTint).lerp(wiltedLeafTint, wiltFactor * 0.65);
      foliageMatB.color.copy(healthyLeafTint).lerp(wiltedLeafTint, wiltFactor * 0.65);
      heroLeafMat.color.copy(healthyLeafTint).lerp(wiltedLeafTint, wiltFactor * 0.42);

      // Gentle breeze & droop on Hero Zoom Leaf
      const breeze = isPlaying ? Math.sin(elapsed * 1.45 + 0.4) * 0.025 : 0;
      heroLeafPivot.rotation.x = heroBaseRotX + wiltFactor * 0.16 + breeze;
      heroLeafPivot.rotation.z =
        heroBaseRotZ + (isPlaying ? Math.cos(elapsed * 1.15 + 0.4) * 0.018 : 0);

      // 2. Chloroplast photon-absorption glow
      const photoVisual = showPhotosynthesis ? photosynthesisNorm : 0;
      const glowEnergy = showPhotosynthesis ? lightNorm * (0.35 + photoVisual * 0.95) : 0;
      chloroMat.emissiveIntensity =
        0.04 + glowEnergy * (0.95 + Math.sin(elapsed * 3.6) * 0.18);
      foliageMatA.emissiveIntensity = 0.03 + glowEnergy * 0.11;
      foliageMatB.emissiveIntensity = 0.04 + glowEnergy * 0.13;
      heroLeafMat.emissiveIntensity = 0.03 + glowEnergy * 0.22;

      // 3. Mitochondria, Flowers, and Germinating Seed warm ATP/thermal glow
      const respGlow = showRespiration ? 0.24 + atpNorm * 1.05 : 0.06;
      mitoMat.emissiveIntensity = respGlow * (0.85 + Math.sin(elapsed * 4.2) * 0.2);
      stamenMat.emissiveIntensity = showRespiration
        ? 0.28 + atpNorm * 0.72 + Math.sin(elapsed * 3.8) * 0.1
        : 0.22;
      seedCoatMat.emissiveIntensity = showRespiration
        ? 0.18 + atpNorm * 0.55 + Math.sin(elapsed * 3.4) * 0.08
        : 0.08;

      if (isPlaying) {
        for (let i = 0; i < chloroCount; i++) {
          const cd = chloroBaseData[i];
          const pulse = 1 + glowEnergy * 0.16 * Math.sin(elapsed * 3.2 + cd.phase);
          _dummy.position.set(
            cd.pos.x + Math.sin(elapsed * 0.7 + cd.phase) * 0.008,
            cd.pos.y,
            cd.pos.z + Math.cos(elapsed * 0.7 + cd.phase) * 0.008,
          );
          _dummy.rotation.copy(cd.rot);
          _dummy.scale.setScalar(cd.scale * pulse);
          _dummy.updateMatrix();
          chloroplasts.setMatrixAt(i, _dummy.matrix);
        }
        chloroplasts.instanceMatrix.needsUpdate = true;

        const mitoPulseAmp = showRespiration ? 0.12 + atpNorm * 0.18 : 0.03;
        for (let i = 0; i < mitoCount; i++) {
          const md = mitoBaseData[i];
          const pulse = 1 + mitoPulseAmp * Math.sin(elapsed * 4.0 + md.phase);
          _dummy.position.set(
            md.pos.x + Math.cos(elapsed * 0.85 + md.phase) * 0.006,
            md.pos.y,
            md.pos.z + Math.sin(elapsed * 0.85 + md.phase) * 0.006,
          );
          _dummy.rotation.copy(md.rot);
          _dummy.scale.setScalar(md.scale * pulse);
          _dummy.updateMatrix();
          mitochondria.setMatrixAt(i, _dummy.matrix);
        }
        mitochondria.instanceMatrix.needsUpdate = true;

        const seedScale =
          1 + (showRespiration ? respirationNorm * 0.045 : 0.01) * Math.sin(elapsed * 2.8);
        seedGroup.scale.setScalar(seedScale);
      }

      // 4. Stomata aperture widens in bright moist conditions or active respiration gas exchange
      const aperture =
        0.35 +
        (1 - wiltFactor * 0.75) *
          (0.22 + Math.max(lightNorm * 0.45, showRespiration ? respirationNorm * 0.3 : 0));
      for (const st of stomataMeshes) {
        st.scale.set(1.35, 0.45 + aperture * 0.48, 1);
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
