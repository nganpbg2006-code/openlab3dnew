import * as THREE from 'three';
import type { PlantRig } from './xay-dung-cay';
import type { ProcessMode } from '../kieu-du-lieu/mo-phong';

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

export interface FlowSystemRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    processMode: ProcessMode,
    lightNorm: number,
    moistureNorm: number,
    co2Norm: number,
    oxygenNorm: number,
    photosynthesisNorm: number,
    respirationNorm: number,
    atpNorm: number,
    isAnaerobic: boolean,
    sunPos: THREE.Vector3,
    isPlaying: boolean,
  ) => void;
  dispose: () => void;
}

interface StreamArrowEntry {
  group: THREE.Group;
  shaftMat: THREE.ShaderMaterial;
  headMat: THREE.MeshPhysicalMaterial;
}

/**
 * Sleek aerodynamic curved 3D directional arrow with a luminous flowing energy-pulse shader
 * along the shaft (soft Fresnel edge fade, animated travel wave, crisp glossy arrowhead).
 */
function createStreamArrow(
  curve: THREE.CatmullRomCurve3,
  baseColorHex: number,
  pulseColorHex: number,
  tubeRadius: number,
  headRadius: number,
  headLength: number,
  disposables: Array<{ dispose: () => void }>,
): StreamArrowEntry {
  const arrowGroup = new THREE.Group();

  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.85 },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uPulseColor: { value: new THREE.Color(pulseColorHex) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uBaseColor;
      uniform vec3 uPulseColor;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;

      void main() {
        // Taper tail transparency smoothly and keep arrowhead end crisp
        float tailFade = smoothstep(0.0, 0.24, vUv.x);
        // Smooth flowing light pulse traveling along the arrow toward tip
        float wave = 0.5 + 0.5 * sin(vUv.x * 14.0 - uTime * 4.2);
        float pulse = pow(wave, 3.0);
        // Subtle cylindrical Fresnel core brightness
        float core = pow(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.65);
        vec3 col = mix(uBaseColor, uPulseColor, pulse * 0.72 + (1.0 - core) * 0.18);
        float alpha = tailFade * (0.42 + pulse * 0.5) * core * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const shaftGeo = new THREE.TubeGeometry(curve, 32, tubeRadius, 12, false);
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.renderOrder = 2;
  arrowGroup.add(shaft);

  const headMat = new THREE.MeshPhysicalMaterial({
    color: baseColorHex,
    emissive: baseColorHex,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.55,
    transparent: true,
    opacity: 0.9,
  });
  const headGeo = new THREE.ConeGeometry(headRadius, headLength, 16);
  const head = new THREE.Mesh(headGeo, headMat);
  const tip = curve.getPointAt(1.0);
  const tangent = curve.getTangentAt(1.0).normalize();
  head.position.copy(tip);
  head.quaternion.setFromUnitVectors(_up, tangent);
  head.renderOrder = 3;
  arrowGroup.add(head);

  disposables.push(shaftGeo, headGeo, shaftMat, headMat);
  return { group: arrowGroup, shaftMat, headMat };
}

/**
 * Creates a soft Volumetric Fresnel God-Ray ShaderMaterial with zero hard edges.
 * Fades smoothly at both top (near Sun) and bottom (before leaf surface) and dissolves
 * sideways via view-dependent normal falloff so beams look like natural golden sunlight shafts.
 */
function createVolumetricRayMaterial(phase: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.25 },
      uPhase: { value: phase },
      uColorTop: { value: new THREE.Color('#fff5cc') },
      uColorBottom: { value: new THREE.Color('#fbbf24') },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uPhase;
      uniform vec3 uColorTop;
      uniform vec3 uColorBottom;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;

      void main() {
        // vUv.y = 1 near sun (top of cylinder), vUv.y = 0 near leaves (bottom)
        float topFade = smoothstep(1.0, 0.72, vUv.y);
        float bottomFade = smoothstep(0.0, 0.34, vUv.y);
        // Ultra-soft Fresnel edge dissolution — eliminates hard geometric cylinder edges completely!
        float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float edgeSoft = pow(ndv, 2.5);
        // Gentle downward-flowing solar shimmer & subtle longitudinal streaks
        float shimmer = 0.78 + 0.22 * sin(vUv.y * 16.0 + uTime * 2.4 + uPhase);
        float streak = 0.85 + 0.15 * sin(vUv.x * 18.84955 + uPhase * 2.0);
        vec3 col = mix(uColorBottom, uColorTop, smoothstep(0.0, 1.0, vUv.y));
        float alpha = topFade * bottomFade * edgeSoft * shimmer * streak * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function buildFlowSystem(plant: PlantRig): FlowSystemRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // =========================================================================
  // 1. VOLUMETRIC GOD-RAY SUNBEAMS & LUMINOUS PHOTONS (Ánh sáng mặt trời)
  // =========================================================================
  const beamGeo = new THREE.CylinderGeometry(0.14, 0.72, 1, 24, 1, true);
  disposables.push(beamGeo);

  const beamConfigs = [
    { target: new THREE.Vector3(-1.85, 4.65, 0.25), widthScale: 1.08, strength: 0.24, phase: 0.0 },
    { target: new THREE.Vector3(-0.15, 5.55, 0.1), widthScale: 1.25, strength: 0.26, phase: 1.7 },
    { target: new THREE.Vector3(1.35, 4.85, 0.28), widthScale: 1.02, strength: 0.21, phase: 3.1 },
    { target: plant.heroLeafCenter.clone(), widthScale: 0.88, strength: 0.22, phase: 4.5 },
  ];

  const sunBeamEntries = beamConfigs.map((cfg) => {
    const mat = createVolumetricRayMaterial(cfg.phase);
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.renderOrder = 4;
    group.add(mesh);
    disposables.push(mat);
    return {
      mesh,
      mat,
      target: cfg.target,
      widthScale: cfg.widthScale,
      strength: cfg.strength,
    };
  });

  // Delicate luminous photon glints drifting softly inside the sunbeams onto leaves
  const photonCount = 84;
  const photonGeo = new THREE.SphereGeometry(0.048, 12, 10);
  const photonMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const photonInst = new THREE.InstancedMesh(photonGeo, photonMat, photonCount);
  photonInst.frustumCulled = false;
  photonInst.renderOrder = 5;
  group.add(photonInst);
  disposables.push(photonGeo, photonMat);

  interface PhotonSeed {
    progress: number;
    speed: number;
    target: THREE.Vector3;
    lateralOffset: THREE.Vector3;
    scale: number;
  }
  const photonSeeds: PhotonSeed[] = [];
  for (let i = 0; i < photonCount; i++) {
    const isHero = i % 4 === 0;
    const target = isHero
      ? plant.heroLeafCenter.clone().add(
          new THREE.Vector3(Math.sin(i * 3.1) * 0.34, 0.04, Math.cos(i * 2.7) * 0.34),
        )
      : plant.canopyLeafPoints[i % plant.canopyLeafPoints.length].clone();

    photonSeeds.push({
      progress: i / photonCount,
      speed: 0.28 + (i % 5) * 0.04,
      target,
      lateralOffset: new THREE.Vector3(
        Math.sin(i * 7.3) * 0.42,
        Math.cos(i * 5.1) * 0.3,
        Math.sin(i * 4.2) * 0.22,
      ),
      scale: isHero ? 0.78 : 0.85 + (i % 4) * 0.14,
    });
    _color.setHex(i % 3 === 0 ? 0xfffbeb : i % 2 === 0 ? 0xfde047 : 0xfb923c);
    photonInst.setColorAt(i, _color);
  }
  if (photonInst.instanceColor) photonInst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 2. WATER & MINERALS (Nước và chất khoáng: đất -> rễ -> thân -> lá)
  // =========================================================================
  const waterCount = 152;
  const waterGeo = new THREE.SphereGeometry(0.066, 14, 10);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.5,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  });
  const waterInst = new THREE.InstancedMesh(waterGeo, waterMat, waterCount);
  waterInst.frustumCulled = false;
  group.add(waterInst);
  disposables.push(waterGeo, waterMat);

  interface PathParticle {
    pathIdx: number;
    t: number;
    speed: number;
    scale: number;
    radialJitter: number;
    phase: number;
  }

  const waterParticles: PathParticle[] = [];
  for (let i = 0; i < waterCount; i++) {
    waterParticles.push({
      pathIdx: i % plant.waterPaths.length,
      t: (i / waterCount + (i % 7) * 0.03) % 1,
      speed: 0.14 + (i % 5) * 0.018,
      scale: 0.74 + (i % 4) * 0.13,
      radialJitter: 0.028 + (i % 3) * 0.014,
      phase: i * 1.15,
    });
    _color.setHex(i % 5 === 0 ? 0x60a5fa : i % 2 === 0 ? 0x1d4ed8 : 0x2563eb);
    waterInst.setColorAt(i, _color);
  }
  if (waterInst.instanceColor) waterInst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 3. CARBON DIOXIDE (CO2) — High-Contrast Vivid Violet Stream Arrows & Molecules
  // =========================================================================
  const co2Curves: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.35, 4.25, 0.72),
      new THREE.Vector3(4.25, 4.02, 0.88),
      new THREE.Vector3(3.25, 3.85, 0.88),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.85, 2.38, 1.42),
      new THREE.Vector3(3.85, 2.6, 1.48),
      plant.heroStomataPoints[1].clone().add(new THREE.Vector3(0.18, 0.08, 0.14)),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.65, 5.75, 0.05),
      new THREE.Vector3(3.55, 5.42, 0.12),
      new THREE.Vector3(2.45, 5.1, 0.18),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.05, 2.92, 0.95),
      new THREE.Vector3(-4.05, 3.18, 0.88),
      new THREE.Vector3(-3.05, 3.42, 0.72),
    ]),
    // Micro curve right into Hero Leaf left stoma (Leaf Zoom)
    new THREE.CatmullRomCurve3([
      plant.heroStomataPoints[0].clone().add(new THREE.Vector3(0.55, 0.65, 0.72)),
      plant.heroStomataPoints[0].clone().add(new THREE.Vector3(0.22, 0.36, 0.32)),
      plant.heroStomataPoints[0].clone().add(new THREE.Vector3(0.0, 0.04, 0.0)),
    ]),
  ];

  const co2Arrows: StreamArrowEntry[] = co2Curves.slice(0, 4).map((c) => {
    const entry = createStreamArrow(c, 0x8b5cf6, 0xf3e8ff, 0.026, 0.088, 0.22, disposables);
    group.add(entry.group);
    return entry;
  });

  const co2Count = 86;
  const co2Geo = new THREE.SphereGeometry(0.06, 12, 10);
  const co2Mat = new THREE.MeshPhysicalMaterial({
    color: 0xc4b5fd,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.48,
    roughness: 0.2,
    metalness: 0.03,
    clearcoat: 0.55,
    transparent: true,
    opacity: 0.94,
  });
  const co2Inst = new THREE.InstancedMesh(co2Geo, co2Mat, co2Count);
  co2Inst.frustumCulled = false;
  group.add(co2Inst);
  disposables.push(co2Geo, co2Mat);

  const co2Particles: PathParticle[] = [];
  for (let i = 0; i < co2Count; i++) {
    co2Particles.push({
      pathIdx: i % co2Curves.length,
      t: (i / co2Count) % 1,
      speed: 0.28 + (i % 5) * 0.04,
      scale: i % co2Curves.length === 4 ? 0.64 : 0.8 + (i % 3) * 0.14,
      radialJitter: 0.085,
      phase: i * 1.4,
    });
    _color.setHex(i % 2 === 0 ? 0xa78bfa : 0xe9d5ff);
    co2Inst.setColorAt(i, _color);
  }
  if (co2Inst.instanceColor) co2Inst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 4. OXYGEN (O2) — Sleek Flowing Coral-Red & White Stream Arrows & Bubbles
  // =========================================================================
  const o2Curves: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.95, 5.55, 0.35),
      new THREE.Vector3(-2.65, 6.45, 0.45),
      new THREE.Vector3(-3.25, 7.35, 0.55),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.25, 6.32, 0.25),
      new THREE.Vector3(0.68, 7.1, 0.35),
      new THREE.Vector3(1.18, 7.92, 0.45),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.35, 5.38, 0.32),
      new THREE.Vector3(3.15, 6.22, 0.45),
      new THREE.Vector3(3.85, 7.12, 0.55),
    ]),
    new THREE.CatmullRomCurve3([
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(0, 0.05, 0)),
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(0.42, 0.72, 0.35)),
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(1.12, 1.55, 0.65)),
    ]),
    new THREE.CatmullRomCurve3([
      plant.heroStomataPoints[3].clone().add(new THREE.Vector3(0, 0.04, 0)),
      plant.heroStomataPoints[3].clone().add(new THREE.Vector3(0.18, 0.48, 0.26)),
      plant.heroStomataPoints[3].clone().add(new THREE.Vector3(0.32, 1.05, 0.48)),
    ]),
  ];

  const o2Arrows: StreamArrowEntry[] = o2Curves.slice(0, 4).map((c) => {
    const entry = createStreamArrow(c, 0xf43f5e, 0xfff1f2, 0.025, 0.085, 0.22, disposables);
    group.add(entry.group);
    return entry;
  });

  const o2Count = 88;
  const o2Geo = new THREE.SphereGeometry(0.062, 12, 10);
  const o2Mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.4,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.7,
    transparent: true,
    opacity: 0.94,
  });
  const o2Inst = new THREE.InstancedMesh(o2Geo, o2Mat, o2Count);
  o2Inst.frustumCulled = false;
  group.add(o2Inst);
  disposables.push(o2Geo, o2Mat);

  const o2Particles: PathParticle[] = [];
  for (let i = 0; i < o2Count; i++) {
    o2Particles.push({
      pathIdx: i % o2Curves.length,
      t: (i / o2Count) % 1,
      speed: 0.26 + (i % 5) * 0.045,
      scale: i % o2Curves.length === 4 ? 0.64 : 0.8 + (i % 3) * 0.14,
      radialJitter: 0.075,
      phase: i * 1.9,
    });
    _color.setHex(i % 2 === 0 ? 0xfb7185 : 0xfff1f2);
    o2Inst.setColorAt(i, _color);
  }
  if (o2Inst.instanceColor) o2Inst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 5. ORGANIC MATTER — GLUCOSE & STARCH (Chất hữu cơ: lá -> thân -> rễ)
  // =========================================================================
  const orgCount = 96;
  const orgGeo = new THREE.OctahedronGeometry(0.068, 0);
  const orgMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xca8a04,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.55,
  });
  const orgInst = new THREE.InstancedMesh(orgGeo, orgMat, orgCount);
  orgInst.frustumCulled = false;
  group.add(orgInst);
  disposables.push(orgGeo, orgMat);

  const orgParticles: PathParticle[] = [];
  for (let i = 0; i < orgCount; i++) {
    orgParticles.push({
      pathIdx: i % plant.organicPaths.length,
      t: (i / orgCount) % 1,
      speed: 0.13 + (i % 5) * 0.018,
      scale: 0.76 + (i % 4) * 0.13,
      radialJitter: 0.032,
      phase: i * 2.1,
    });
    _color.setHex(i % 3 === 0 ? 0x16a34a : 0xfacc15);
    orgInst.setColorAt(i, _color);
  }
  if (orgInst.instanceColor) orgInst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 6. RESPIRATION OXYGEN INTAKE (Hấp thụ O2 -> Lá, Hoa, Hạt nảy mầm & Rễ)
  // =========================================================================
  const respO2CanopyCurves: THREE.CatmullRomCurve3[] = [
    // Right canopy flower/leaf O2 intake
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.15, 4.85, 0.65),
      new THREE.Vector3(4.02, 4.68, 0.58),
      new THREE.Vector3(2.85, 4.55, 0.52),
    ]),
    // Left canopy flower/leaf O2 intake
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.15, 4.05, 0.92),
      new THREE.Vector3(-4.02, 3.92, 0.78),
      new THREE.Vector3(-2.85, 3.78, 0.65),
    ]),
    // Hero Leaf stoma O2 intake (Leaf Zoom & Overview)
    new THREE.CatmullRomCurve3([
      plant.heroStomataPoints[1].clone().add(new THREE.Vector3(0.88, 0.42, 0.62)),
      plant.heroStomataPoints[1].clone().add(new THREE.Vector3(0.38, 0.22, 0.28)),
      plant.heroStomataPoints[1].clone().add(new THREE.Vector3(0.0, 0.04, 0.0)),
    ]),
  ];

  const respO2RootCurves: THREE.CatmullRomCurve3[] = [
    // Aerated soil O2 entering germinating seed
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.25, 0.45, 0.35),
      new THREE.Vector3(3.48, -0.02, 0.24),
      plant.germinatingSeedPos.clone().add(new THREE.Vector3(0.16, 0.08, 0.08)),
    ]),
    // Aerated soil O2 entering left roots
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.95, 0.35, 0.35),
      new THREE.Vector3(-3.08, -0.45, 0.22),
      new THREE.Vector3(-2.1, -0.95, 0.14),
    ]),
  ];

  const respO2AllCurves = [...respO2CanopyCurves, ...respO2RootCurves];
  const respO2CanopyArrows: StreamArrowEntry[] = respO2CanopyCurves.map((c) => {
    const entry = createStreamArrow(c, 0x0ea5e9, 0xe0f2fe, 0.024, 0.082, 0.21, disposables);
    group.add(entry.group);
    return entry;
  });
  const respO2RootArrows: StreamArrowEntry[] = respO2RootCurves.map((c) => {
    const entry = createStreamArrow(c, 0x0284c7, 0xbae6fd, 0.022, 0.074, 0.19, disposables);
    group.add(entry.group);
    return entry;
  });

  const respO2Count = 72;
  const respO2Geo = new THREE.SphereGeometry(0.056, 12, 10);
  const respO2Mat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x0284c7,
    emissiveIntensity: 0.48,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.72,
    transparent: true,
    opacity: 0.92,
  });
  const respO2Inst = new THREE.InstancedMesh(respO2Geo, respO2Mat, respO2Count);
  respO2Inst.frustumCulled = false;
  group.add(respO2Inst);
  disposables.push(respO2Geo, respO2Mat);

  const respO2Particles: PathParticle[] = [];
  for (let i = 0; i < respO2Count; i++) {
    respO2Particles.push({
      pathIdx: i % respO2AllCurves.length,
      t: (i / respO2Count) % 1,
      speed: 0.27 + (i % 5) * 0.038,
      scale: i % respO2AllCurves.length === 2 ? 0.62 : 0.78 + (i % 3) * 0.12,
      radialJitter: 0.068,
      phase: i * 1.63,
    });
    _color.setHex(i % 2 === 0 ? 0x38bdf8 : 0xe0f2fe);
    respO2Inst.setColorAt(i, _color);
  }
  if (respO2Inst.instanceColor) respO2Inst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 7. RESPIRATION CO2 & H2O VAPOR RELEASE (Thải CO2 & Hơi nước H2O)
  // =========================================================================
  const respCo2CanopyCurves: THREE.CatmullRomCurve3[] = [
    // Left crown flower/leaf CO2 release
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.95, 5.58, 0.35),
      new THREE.Vector3(-2.65, 6.48, 0.45),
      new THREE.Vector3(-3.22, 7.38, 0.55),
    ]),
    // Top crown flower CO2 release
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, 6.32, 0.32),
      new THREE.Vector3(0.65, 7.12, 0.42),
      new THREE.Vector3(1.12, 7.92, 0.52),
    ]),
    // Hero Leaf stoma CO2 release
    new THREE.CatmullRomCurve3([
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(0, 0.05, 0)),
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(0.35, 0.68, 0.3)),
      plant.heroStomataPoints[2].clone().add(new THREE.Vector3(0.95, 1.45, 0.58)),
    ]),
  ];

  const respCo2RootCurves: THREE.CatmullRomCurve3[] = [
    // Germinating seed CO2 rising out of soil
    new THREE.CatmullRomCurve3([
      plant.germinatingSeedPos.clone().add(new THREE.Vector3(0.06, 0.16, 0.08)),
      plant.germinatingSeedPos.clone().add(new THREE.Vector3(0.45, 0.92, 0.2)),
      plant.germinatingSeedPos.clone().add(new THREE.Vector3(0.82, 1.78, 0.35)),
    ]),
    // Root respiration / anaerobic fermentation CO2 bubbling up
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.25, -1.78, 0.12),
      new THREE.Vector3(-1.68, -0.78, 0.2),
      new THREE.Vector3(-2.05, 0.65, 0.32),
    ]),
  ];

  const respCo2AllCurves = [...respCo2CanopyCurves, ...respCo2RootCurves];
  const respCo2CanopyArrows: StreamArrowEntry[] = respCo2CanopyCurves.map((c) => {
    const entry = createStreamArrow(c, 0xa855f7, 0xf5d0fe, 0.024, 0.082, 0.21, disposables);
    group.add(entry.group);
    return entry;
  });
  const respCo2RootArrows: StreamArrowEntry[] = respCo2RootCurves.map((c) => {
    const entry = createStreamArrow(c, 0x9333ea, 0xe9d5ff, 0.021, 0.072, 0.18, disposables);
    group.add(entry.group);
    return entry;
  });

  const respCo2Count = 78;
  const respCo2Geo = new THREE.SphereGeometry(0.058, 12, 10);
  const respCo2Mat = new THREE.MeshPhysicalMaterial({
    color: 0xe9d5ff,
    emissive: 0x9333ea,
    emissiveIntensity: 0.46,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.65,
    transparent: true,
    opacity: 0.9,
  });
  const respCo2Inst = new THREE.InstancedMesh(respCo2Geo, respCo2Mat, respCo2Count);
  respCo2Inst.frustumCulled = false;
  group.add(respCo2Inst);
  disposables.push(respCo2Geo, respCo2Mat);

  const respCo2Particles: PathParticle[] = [];
  for (let i = 0; i < respCo2Count; i++) {
    respCo2Particles.push({
      pathIdx: i % respCo2AllCurves.length,
      t: (i / respCo2Count) % 1,
      speed: 0.24 + (i % 5) * 0.04,
      scale: i % respCo2AllCurves.length === 2 ? 0.62 : 0.78 + (i % 3) * 0.14,
      radialJitter: 0.075,
      phase: i * 1.77,
    });
    // Mix purple CO2 and soft mist-cyan H2O vapor droplets
    _color.setHex(i % 3 === 0 ? 0x99f6e4 : i % 2 === 0 ? 0xc084fc : 0xf3e8ff);
    respCo2Inst.setColorAt(i, _color);
  }
  if (respCo2Inst.instanceColor) respCo2Inst.instanceColor.needsUpdate = true;

  // =========================================================================
  // 8. ATP & THERMAL ENERGY RADIANCE (Năng lượng ATP & Nhiệt năng)
  // =========================================================================
  const atpCount = 88;
  const atpGeo = new THREE.OctahedronGeometry(0.054, 0);
  const atpMat = new THREE.MeshBasicMaterial({
    color: 0xffedd5,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const atpInst = new THREE.InstancedMesh(atpGeo, atpMat, atpCount);
  atpInst.frustumCulled = false;
  atpInst.renderOrder = 6;
  group.add(atpInst);
  disposables.push(atpGeo, atpMat);

  interface AtpSpark {
    origin: THREE.Vector3;
    progress: number;
    speed: number;
    driftX: number;
    driftZ: number;
    riseY: number;
    scale: number;
    phase: number;
    isLeafMicro: boolean;
  }

  const atpOrigins: Array<{ pos: THREE.Vector3; isMicro: boolean }> = [
    // Strongest respiration: Flowers, young fruits, germinating seed, mitochondria, roots
    ...plant.flowerPoints.map((p) => ({ pos: p, isMicro: false })),
    ...plant.flowerPoints.map((p) => ({ pos: p, isMicro: false })), // double weight for flowers
    { pos: plant.germinatingSeedPos, isMicro: false },
    { pos: plant.germinatingSeedPos, isMicro: false },
    { pos: plant.germinatingSeedPos, isMicro: false },
    ...plant.rootRespirationPoints.map((p) => ({ pos: p, isMicro: false })),
    { pos: plant.heroMitochondriaCenter, isMicro: true },
    { pos: plant.heroLeafCenter, isMicro: true },
    { pos: plant.heroMitochondriaCenter.clone().add(new THREE.Vector3(-0.18, 0.02, -0.14)), isMicro: true },
    { pos: plant.heroLeafCenter.clone().add(new THREE.Vector3(0.14, 0.02, -0.18)), isMicro: true },
  ];

  const atpSparks: AtpSpark[] = [];
  for (let i = 0; i < atpCount; i++) {
    const src = atpOrigins[i % atpOrigins.length];
    const angle = i * 2.39996;
    const spread = src.isMicro ? 0.24 : 0.42;
    atpSparks.push({
      origin: src.pos.clone(),
      progress: (i / atpCount) % 1,
      speed: (src.isMicro ? 0.34 : 0.28) + (i % 5) * 0.045,
      driftX: Math.cos(angle) * spread,
      driftZ: Math.sin(angle) * spread * 0.65,
      riseY: src.isMicro ? 0.42 + (i % 4) * 0.08 : 0.72 + (i % 4) * 0.14,
      scale: src.isMicro ? 0.56 + (i % 3) * 0.1 : 0.78 + (i % 4) * 0.14,
      phase: i * 1.35,
      isLeafMicro: src.isMicro,
    });
    _color.setHex(i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? 0xfb923c : 0xf97316);
    atpInst.setColorAt(i, _color);
  }
  if (atpInst.instanceColor) atpInst.instanceColor.needsUpdate = true;

  return {
    group,
    update(
      delta,
      elapsed,
      processMode,
      lightNorm,
      moistureNorm,
      co2Norm,
      oxygenNorm,
      photosynthesisNorm,
      respirationNorm,
      atpNorm,
      isAnaerobic,
      sunPos,
      isPlaying,
    ) {
      const dt = isPlaying ? delta : 0;
      const showPhoto = processMode === 'photosynthesis';
      const showResp = processMode === 'respiration';
      const showCanopyRespGas = showResp;

      // -------------------------------------------------------------------
      // 1. Update Volumetric Soft God-Rays & Luminous Photons (Photosynthesis)
      // -------------------------------------------------------------------
      const activeLight = showPhoto && lightNorm > 0.01;
      for (const b of sunBeamEntries) {
        b.mesh.visible = activeLight;
        if (!activeLight) continue;
        _vecA.copy(sunPos);
        _vecB.copy(b.target);
        _dir.subVectors(_vecB, _vecA);
        const len = _dir.length();
        b.mesh.position.copy(_vecA).addScaledVector(_dir, 0.5);
        const w = b.widthScale * (0.75 + lightNorm * 0.45);
        b.mesh.scale.set(w, len, w);
        _dir.normalize().negate();
        _quat.setFromUnitVectors(_up, _dir);
        b.mesh.quaternion.copy(_quat);

        b.mat.uniforms.uTime.value = elapsed;
        b.mat.uniforms.uIntensity.value = b.strength * Math.pow(lightNorm, 0.85);
      }

      const activePhotonCount = activeLight
        ? Math.max(8, Math.round(photonCount * Math.pow(lightNorm, 0.75)))
        : 0;
      photonInst.visible = activePhotonCount > 0;
      photonMat.opacity = 0.35 + lightNorm * 0.6;

      for (let i = 0; i < photonCount; i++) {
        if (i >= activePhotonCount) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          photonInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const p = photonSeeds[i];
        p.progress = (p.progress + dt * p.speed * (0.55 + lightNorm * 0.75)) % 1;
        _vecA.copy(sunPos).lerp(p.target, p.progress);
        const spread = (1 - p.progress * 0.72) * 0.55;
        _vecA.addScaledVector(p.lateralOffset, spread);
        const fade =
          THREE.MathUtils.smoothstep(p.progress, 0.06, 0.24) *
          THREE.MathUtils.smoothstep(1.0, 0.82, p.progress);
        _dummy.position.copy(_vecA);
        _dir.subVectors(p.target, sunPos).normalize();
        _quat.setFromUnitVectors(_up, _dir);
        _dummy.quaternion.copy(_quat);
        const sc = p.scale * fade;
        _dummy.scale.set(sc * 0.78, sc * 1.95, sc * 0.78);
        _dummy.updateMatrix();
        photonInst.setMatrixAt(i, _dummy.matrix);
      }
      photonInst.instanceMatrix.needsUpdate = true;

      // -------------------------------------------------------------------
      // 2. Update Water & Minerals (Soil -> Roots -> Trunk -> Leaves)
      // -------------------------------------------------------------------
      const activeWaterCount =
        showPhoto && moistureNorm > 0.04
          ? Math.round(waterCount * Math.pow(moistureNorm, 0.85))
          : 0;
      waterInst.visible = activeWaterCount > 0;
      const waterSpeedMult = 0.25 + moistureNorm * 1.15;

      for (let i = 0; i < waterCount; i++) {
        if (i >= activeWaterCount) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          waterInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const p = waterParticles[i];
        p.t = (p.t + dt * p.speed * waterSpeedMult) % 1;
        plant.waterPaths[p.pathIdx].getPointAt(p.t, _vecA);
        const wobble = Math.sin(elapsed * 3.0 + p.phase) * p.radialJitter;
        _vecA.x += wobble;
        _vecA.z += Math.cos(elapsed * 2.4 + p.phase) * p.radialJitter * 0.5;
        const fade = Math.min(1, p.t * 8) * Math.min(1, (1 - p.t) * 6);
        _dummy.position.copy(_vecA);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(p.scale * (0.2 + fade * 0.85));
        _dummy.updateMatrix();
        waterInst.setMatrixAt(i, _dummy.matrix);
      }
      waterInst.instanceMatrix.needsUpdate = true;

      // -------------------------------------------------------------------
      // 3. Update Photosynthesis CO2 Stream Arrows & Gas Particles
      // -------------------------------------------------------------------
      const co2Active = showPhoto && co2Norm > 0.02 && photosynthesisNorm > 0.01;
      const co2Opacity = co2Active ? 0.25 + co2Norm * 0.72 : 0;
      for (const arr of co2Arrows) {
        arr.group.visible = co2Active;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = co2Opacity;
        arr.headMat.opacity = co2Opacity;
      }

      const activeCo2Count = co2Active ? Math.round(co2Count * Math.pow(co2Norm, 0.8)) : 0;
      co2Inst.visible = activeCo2Count > 0;
      const co2SpeedMult = 0.35 + co2Norm * 0.95;

      for (let i = 0; i < co2Count; i++) {
        if (i >= activeCo2Count) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          co2Inst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const p = co2Particles[i];
        p.t = (p.t + dt * p.speed * co2SpeedMult) % 1;
        co2Curves[p.pathIdx].getPointAt(p.t, _vecA);
        _vecA.y += Math.sin(elapsed * 2.8 + p.phase) * p.radialJitter;
        _vecA.z += Math.cos(elapsed * 2.2 + p.phase) * p.radialJitter;
        const fade = Math.sin(p.t * Math.PI);
        _dummy.position.copy(_vecA);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(p.scale * (0.3 + fade * 0.85));
        _dummy.updateMatrix();
        co2Inst.setMatrixAt(i, _dummy.matrix);
      }
      co2Inst.instanceMatrix.needsUpdate = true;

      // -------------------------------------------------------------------
      // 4. Update Photosynthesis Oxygen (O2) Stream Arrows & Bubbles
      // -------------------------------------------------------------------
      const prodActive = showPhoto && photosynthesisNorm > 0.01;
      const o2Opacity = prodActive ? 0.24 + photosynthesisNorm * 0.74 : 0;
      for (const arr of o2Arrows) {
        arr.group.visible = prodActive;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = o2Opacity;
        arr.headMat.opacity = o2Opacity;
      }

      const activeO2Count = prodActive
        ? Math.max(4, Math.round(o2Count * Math.pow(photosynthesisNorm, 0.78)))
        : 0;
      o2Inst.visible = activeO2Count > 0;
      const prodSpeedMult = 0.35 + photosynthesisNorm * 1.1;

      for (let i = 0; i < o2Count; i++) {
        if (i >= activeO2Count) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          o2Inst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const p = o2Particles[i];
        p.t = (p.t + dt * p.speed * prodSpeedMult) % 1;
        o2Curves[p.pathIdx].getPointAt(p.t, _vecA);
        _vecA.x += Math.sin(elapsed * 3.1 + p.phase) * p.radialJitter;
        _vecA.z += Math.cos(elapsed * 2.6 + p.phase) * p.radialJitter;
        const fade = Math.sin(p.t * Math.PI);
        _dummy.position.copy(_vecA);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(p.scale * (0.32 + fade * 0.88));
        _dummy.updateMatrix();
        o2Inst.setMatrixAt(i, _dummy.matrix);
      }
      o2Inst.instanceMatrix.needsUpdate = true;

      // -------------------------------------------------------------------
      // 5. Update Organic Matter (Glucose & Starch: produced or mobilized for respiration)
      // -------------------------------------------------------------------
      const orgNorm = showPhoto
        ? Math.max(photosynthesisNorm, showResp ? respirationNorm * 0.35 : 0)
        : showResp
          ? respirationNorm * 0.6
          : 0;
      const activeOrgCount =
        orgNorm > 0.01 ? Math.max(5, Math.round(orgCount * Math.pow(orgNorm, 0.78))) : 0;
      orgInst.visible = activeOrgCount > 0;
      const orgSpeedMult = 0.32 + orgNorm * 1.05;

      for (let i = 0; i < orgCount; i++) {
        if (i >= activeOrgCount) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          orgInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const p = orgParticles[i];
        p.t = (p.t + dt * p.speed * orgSpeedMult) % 1;
        plant.organicPaths[p.pathIdx].getPointAt(p.t, _vecA);
        _vecA.x += Math.cos(elapsed * 2.5 + p.phase) * p.radialJitter;
        _vecA.z += 0.04;
        const fade = Math.min(1, p.t * 7) * Math.min(1, (1 - p.t) * 6);
        _dummy.position.copy(_vecA);
        _dummy.rotation.set(elapsed * 1.4 + p.phase, elapsed * 1.8 + p.phase, 0);
        _dummy.scale.setScalar(p.scale * (0.25 + fade * 0.9));
        _dummy.updateMatrix();
        orgInst.setMatrixAt(i, _dummy.matrix);
      }
      orgInst.instanceMatrix.needsUpdate = true;

      // -------------------------------------------------------------------
      // 6. Update Respiration O2 Intake (Active when aerobic / sufficient O2)
      // -------------------------------------------------------------------
      const aerobicO2Active = showResp && !isAnaerobic && oxygenNorm > 0.08;
      const respO2Opacity = aerobicO2Active ? 0.25 + oxygenNorm * 0.7 : 0;
      for (const arr of respO2CanopyArrows) {
        arr.group.visible = aerobicO2Active && showCanopyRespGas;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = respO2Opacity;
        arr.headMat.opacity = respO2Opacity;
      }
      for (const arr of respO2RootArrows) {
        arr.group.visible = aerobicO2Active;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = respO2Opacity * 0.92;
        arr.headMat.opacity = respO2Opacity * 0.92;
      }

      respO2Inst.visible = aerobicO2Active;
      if (aerobicO2Active) {
        const respO2Speed = 0.35 + respirationNorm * 0.95;
        const canopyCurveCount = respO2CanopyCurves.length;
        for (let i = 0; i < respO2Count; i++) {
          const p = respO2Particles[i];
          const isCanopy = p.pathIdx < canopyCurveCount;
          if (isCanopy && !showCanopyRespGas) {
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            respO2Inst.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          p.t = (p.t + dt * p.speed * respO2Speed) % 1;
          respO2AllCurves[p.pathIdx].getPointAt(p.t, _vecA);
          _vecA.y += Math.sin(elapsed * 2.7 + p.phase) * p.radialJitter;
          _vecA.z += Math.cos(elapsed * 2.3 + p.phase) * p.radialJitter;
          const fade = Math.sin(p.t * Math.PI);
          _dummy.position.copy(_vecA);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(p.scale * (0.28 + fade * 0.85));
          _dummy.updateMatrix();
          respO2Inst.setMatrixAt(i, _dummy.matrix);
        }
        respO2Inst.instanceMatrix.needsUpdate = true;
      }

      // -------------------------------------------------------------------
      // 7. Update Respiration CO2 & H2O Release (Both Aerobic & Anaerobic!)
      // -------------------------------------------------------------------
      const respCo2Active = showResp && respirationNorm > 0.05;
      const respCo2Opacity = respCo2Active ? 0.26 + respirationNorm * 0.68 : 0;
      for (const arr of respCo2CanopyArrows) {
        arr.group.visible = respCo2Active && showCanopyRespGas;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = respCo2Opacity;
        arr.headMat.opacity = respCo2Opacity;
      }
      for (const arr of respCo2RootArrows) {
        arr.group.visible = respCo2Active;
        arr.shaftMat.uniforms.uTime.value = elapsed;
        arr.shaftMat.uniforms.uOpacity.value = respCo2Opacity * 0.92;
        arr.headMat.opacity = respCo2Opacity * 0.92;
      }

      respCo2Inst.visible = respCo2Active;
      if (respCo2Active) {
        const respCo2Speed = 0.3 + respirationNorm * 0.9;
        const canopyCurveCount = respCo2CanopyCurves.length;
        for (let i = 0; i < respCo2Count; i++) {
          const p = respCo2Particles[i];
          const isCanopy = p.pathIdx < canopyCurveCount;
          if (isCanopy && !showCanopyRespGas) {
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            respCo2Inst.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          p.t = (p.t + dt * p.speed * respCo2Speed) % 1;
          respCo2AllCurves[p.pathIdx].getPointAt(p.t, _vecA);
          _vecA.x += Math.sin(elapsed * 2.9 + p.phase) * p.radialJitter;
          _vecA.z += Math.cos(elapsed * 2.4 + p.phase) * p.radialJitter;
          const fade = Math.sin(p.t * Math.PI);
          _dummy.position.copy(_vecA);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(p.scale * (0.28 + fade * 0.86));
          _dummy.updateMatrix();
          respCo2Inst.setMatrixAt(i, _dummy.matrix);
        }
        respCo2Inst.instanceMatrix.needsUpdate = true;
      }

      // -------------------------------------------------------------------
      // 8. Update ATP & Thermal Energy Sparks (Strong in Aerobic, Weak in Anaerobic)
      // -------------------------------------------------------------------
      const activeAtpCount = showResp
        ? Math.max(8, Math.round(atpCount * (0.14 + atpNorm * 0.86)))
        : 0;
      atpInst.visible = activeAtpCount > 0;
      atpMat.opacity = isAnaerobic ? 0.48 : 0.65 + atpNorm * 0.33;
      const atpSpeedMult = 0.42 + atpNorm * 0.95;

      for (let i = 0; i < atpCount; i++) {
        if (i >= activeAtpCount) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          atpInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const s = atpSparks[i];
        s.progress = (s.progress + dt * s.speed * atpSpeedMult) % 1;
        const p = s.progress;
        const swirl = Math.sin(elapsed * 3.4 + s.phase) * (s.isLeafMicro ? 0.04 : 0.08);
        _dummy.position.set(
          s.origin.x + s.driftX * p + swirl,
          s.origin.y + s.riseY * p,
          s.origin.z + s.driftZ * p + (s.isLeafMicro ? 0.04 : 0.08),
        );
        _dummy.rotation.set(elapsed * 2.2 + s.phase, elapsed * 2.6 + s.phase, 0);
        const fade =
          THREE.MathUtils.smoothstep(p, 0.0, 0.18) * THREE.MathUtils.smoothstep(1.0, 0.68, p);
        const energyScale = isAnaerobic ? 0.62 : 0.8 + atpNorm * 0.45;
        _dummy.scale.setScalar(s.scale * energyScale * fade);
        _dummy.updateMatrix();
        atpInst.setMatrixAt(i, _dummy.matrix);
      }
      atpInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
