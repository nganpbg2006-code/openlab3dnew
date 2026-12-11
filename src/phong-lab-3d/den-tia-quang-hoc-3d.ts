import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  OPTICS,
  applyFocalSnap,
  beamEnvelopeRadiusAt,
  clampBulbDistance,
  computeOpticalState,
  rayHeightAt,
  type OpticalState,
} from './den-chieu/vat-ly';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createKnurlingTexture,
  createLabelSpriteTexture,
  createOpticalBenchTexture,
  createPowerSupplyFaceplateTexture,
  createRadialGlowTexture,
  createSlotScaleTexture,
  createStandVernierTexture,
} from './den-chieu/van';

/**
 * Scales the `denchieuquanghoc.git` 1 unit = 1 cm assembly (~56 cm bench width, 26 cm depth)
 * to crisp OpenLab 3D metric lab bench proportions (~0.62 m wide × 0.29 m deep × 0.11 m tall).
 */
export const OPTICAL_LAMP_WORLD_SCALE = 0.011;
const BENCH_SLAB_HEIGHT_CM = 1.6;
const BENCH_CENTER_X_CM = 4.0;

interface RayDef {
  ry: number;
  rz: number;
}

const RAY_DEFS: RayDef[] = [
  { ry: 0, rz: 0 }, // Central optical axis ray
  { ry: 1.44, rz: 0 }, // Top marginal
  { ry: -1.44, rz: 0 }, // Bottom marginal
  { ry: 0, rz: 1.44 }, // Front marginal
  { ry: 0, rz: -1.44 }, // Back marginal
  { ry: 0.76, rz: 0 }, // Upper inner
  { ry: -0.76, rz: 0 }, // Lower inner
  { ry: 0, rz: 0.76 }, // Front inner
  { ry: 0, rz: -0.76 }, // Back inner
];

const BEAM_AXIAL_SEGMENTS = 68;
const BEAM_RADIAL_SEGMENTS = 32;
const ARROWS_PER_EXTERNAL_RAY = 3;

// Zero-GC scratch objects shared across frames
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _localHit = new THREE.Vector3();

export interface OpticalBeamLampRuntime {
  assemblyRoot: THREE.Group;
  bulbCarriageGroup: THREE.Group;
  redKnobHitProxy: THREE.Mesh;
  redKnobMaterial: THREE.MeshPhysicalMaterial;
  powerSwitchPivot: THREE.Group;
  powerSwitchHitProxy: THREE.Mesh;
  powerIndicatorMat: THREE.MeshStandardMaterial;
  bulbCoreMat: THREE.MeshStandardMaterial;
  bulbDomeMat: THREE.MeshPhysicalMaterial;
  bulbGlowSprite: THREE.Sprite;
  bulbPointLight: THREE.PointLight;
  blueShellMaterials: THREE.MeshPhysicalMaterial[];
  ventMaterials: THREE.MeshStandardMaterial[];
  slotDecalMaterial: THREE.MeshBasicMaterial;
  focalMarkerGroup: THREE.Group;
  focalMarkerMaterials: Array<THREE.Material & { opacity: number }>;

  outerBeamGeo: THREE.BufferGeometry;
  innerBeamGeo: THREE.BufferGeometry;
  outerBeamMat: THREE.ShaderMaterial;
  innerBeamMat: THREE.ShaderMaterial;
  internalConeMesh: THREE.Mesh;
  internalConeMat: THREE.ShaderMaterial;
  benchGlowMat: THREE.ShaderMaterial;

  externalRayGeo: THREE.BufferGeometry;
  externalRayMat: THREE.LineBasicMaterial;
  externalRayLines: THREE.LineSegments;
  externalArrowsMesh: THREE.InstancedMesh;
  internalRayGeo: THREE.BufferGeometry;
  internalRayMat: THREE.LineBasicMaterial;
  internalRayLines: THREE.LineSegments;
  internalArrowsMesh: THREE.InstancedMesh;

  convergenceMarkerGroup: THREE.Group;
  convergenceFlareSprite: THREE.Sprite;
  convergenceDropLineMat: THREE.LineBasicMaterial;
  convergenceRingMat: THREE.MeshBasicMaterial;
  convergenceLabelSprite: THREE.Sprite;
  lastConvergenceLabelCm: string;

  // Logical & animated state
  targetD: number;
  currentD: number;
  lastSyncedD: number;
  isPowerOn: boolean;
  isCutaway: boolean;
  showRays: boolean;
  powerLevel: number;
  cutawayLevel: number;
  raysLevel: number;
  isDraggingKnob: boolean;
  isHoveringKnob: boolean;
}

export interface OpticalBeamLampTelemetry {
  d: number;
  isPowerOn: boolean;
  isCutaway: boolean;
  showRays: boolean;
  optical: OpticalState;
}

const telemetryByInstance = new Map<string, OpticalBeamLampTelemetry>();

function createBeamBufferGeometry(): THREE.BufferGeometry {
  const ringCount = BEAM_AXIAL_SEGMENTS + 1;
  const vertPerRing = BEAM_RADIAL_SEGMENTS + 1;
  const vertCount = ringCount * vertPerRing;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const radiusScale = new Float32Array(vertCount);
  const indices: number[] = [];

  for (let i = 0; i < BEAM_AXIAL_SEGMENTS; i++) {
    for (let j = 0; j < BEAM_RADIAL_SEGMENTS; j++) {
      const a = i * vertPerRing + j;
      const b = (i + 1) * vertPerRing + j;
      const c = (i + 1) * vertPerRing + (j + 1);
      const d = i * vertPerRing + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aRadiusNorm', new THREE.BufferAttribute(radiusScale, 1));
  geo.setIndex(indices);
  return geo;
}

function createVolumetricBeamShader(isInnerCore: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPower: { value: 1.0 },
      uColorCore: { value: new THREE.Color(isInnerCore ? '#fff6cc' : '#ffd866') },
      uColorEdge: { value: new THREE.Color(isInnerCore ? '#fbbf24' : '#f59e0b') },
      uOpacityScale: { value: isInnerCore ? 0.34 : 0.24 },
      uFresnelPower: { value: isInnerCore ? 1.15 : 1.55 },
    },
    vertexShader: `
      attribute float aRadiusNorm;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vRadiusNorm;

      void main() {
        vUv = uv;
        vRadiusNorm = aRadiusNorm;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uPower;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      uniform float uOpacityScale;
      uniform float uFresnelPower;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vRadiusNorm;

      void main() {
        if (uPower <= 0.005) discard;
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float softEdge = pow(clamp(ndotv, 0.0, 1.0), uFresnelPower);
        float startFade = smoothstep(0.0, 0.025, vUv.x);
        float endFade = 1.0 - smoothstep(0.76, 1.0, vUv.x);
        float distanceFalloff = mix(1.0, 0.42, vUv.x);
        float focusBoost = clamp(1.0 / max(vRadiusNorm, 0.22), 0.42, 3.2);
        float focusTint = smoothstep(1.1, 2.4, focusBoost);
        vec3 col = mix(uColorEdge, uColorCore, clamp(softEdge * 0.72 + focusTint * 0.48, 0.0, 1.0));
        float alpha = softEdge * startFade * endFade * distanceFalloff * focusBoost * uOpacityScale * uPower;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function updateBeamShell(
  geo: THREE.BufferGeometry,
  radiusFactor: number,
  slopeFactor: number,
  dPrime: number | null,
): void {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const radAttr = geo.attributes.aRadiusNorm as THREE.BufferAttribute;

  const L = OPTICS.BEAM_LENGTH_CM;
  const R0 = OPTICS.LENS_APERTURE_RADIUS_CM;
  const vertPerRing = BEAM_RADIAL_SEGMENTS + 1;
  const hasFocus = dPrime !== null && dPrime > 0.5 && dPrime < L - 0.5;

  for (let i = 0; i <= BEAM_AXIAL_SEGMENTS; i++) {
    const t = i / BEAM_AXIAL_SEGMENTS;
    let x = t * L;
    if (hasFocus && dPrime !== null) {
      const uFocus = dPrime / L;
      const delta = t - uFocus;
      const warped = uFocus + delta * (0.45 + 0.55 * Math.min(1, Math.abs(delta) * 2.5));
      x = THREE.MathUtils.clamp(warped, 0, 1) * L;
    }

    const rEnv = beamEnvelopeRadiusAt(x, slopeFactor) * radiusFactor;
    const rNext = beamEnvelopeRadiusAt(x + 0.05, slopeFactor) * radiusFactor;
    const drdx = (rNext - rEnv) / 0.05;
    const invLen = 1 / Math.sqrt(1 + drdx * drdx);
    const nx = -drdx * invLen;
    const nr = invLen;
    const rNorm = rEnv / (R0 * radiusFactor);
    const u = x / L;

    for (let j = 0; j <= BEAM_RADIAL_SEGMENTS; j++) {
      const v = j / BEAM_RADIAL_SEGMENTS;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const idx = i * vertPerRing + j;
      posAttr.setXYZ(idx, x, rEnv * cosT, rEnv * sinT);
      normAttr.setXYZ(idx, nx, nr * cosT, nr * sinT);
      uvAttr.setXY(idx, u, v);
      radAttr.setX(idx, rNorm);
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  radAttr.needsUpdate = true;
}

function updateBeamGeometry(rt: OpticalBeamLampRuntime, d: number, force = false): void {
  if (!force && Math.abs(d - rt.lastSyncedD) < 0.0005) return;
  rt.lastSyncedD = d;

  const optical = computeOpticalState(d);
  const L = OPTICS.BEAM_LENGTH_CM;

  // 1. Move sliding LED bulb carriage & red knob
  rt.bulbCarriageGroup.position.x = -d;

  // 2. Update internal light cone (bulb at -d -> lens at 0)
  rt.internalConeMesh.position.x = -d * 0.5;
  rt.internalConeMesh.scale.x = d;

  // 3. Update dual-shell volumetric external beam
  updateBeamShell(rt.outerBeamGeo, 1.0, optical.slopeFactor, optical.convergenceDistance);
  updateBeamShell(rt.innerBeamGeo, 0.56, optical.slopeFactor, optical.convergenceDistance);

  // 4. Update bench reflection uniform
  rt.benchGlowMat.uniforms.uSlopeFactor.value = optical.slopeFactor;

  // 5. Update external & internal ray line vertices and instanced arrowheads
  const extPos = rt.externalRayGeo.attributes.position as THREE.BufferAttribute;
  const intPos = rt.internalRayGeo.attributes.position as THREE.BufferAttribute;
  let extArrowIdx = 0;
  const arrowFractions = [0.22, 0.52, 0.82];

  for (let i = 0; i < RAY_DEFS.length; i++) {
    const { ry, rz } = RAY_DEFS[i];

    const endY = rayHeightAt(L, ry, optical.slopeFactor);
    const endZ = rayHeightAt(L, rz, optical.slopeFactor);

    extPos.setXYZ(i * 2, 0.08, ry, rz);
    extPos.setXYZ(i * 2 + 1, L, endY, endZ);

    _vec3A.set(0.08, ry, rz);
    _vec3B.set(L, endY, endZ);
    _dir.subVectors(_vec3B, _vec3A).normalize();
    _quat.setFromUnitVectors(_up, _dir);

    for (let k = 0; k < ARROWS_PER_EXTERNAL_RAY; k++) {
      const t = arrowFractions[k];
      const ax = THREE.MathUtils.lerp(0.08, L, t);
      const ay = THREE.MathUtils.lerp(ry, endY, t);
      const az = THREE.MathUtils.lerp(rz, endZ, t);
      _mat4.compose(_vec3A.set(ax, ay, az), _quat, _scale);
      rt.externalArrowsMesh.setMatrixAt(extArrowIdx++, _mat4);
    }

    intPos.setXYZ(i * 2, -d, 0, 0);
    intPos.setXYZ(i * 2 + 1, -0.05, ry, rz);

    _vec3A.set(-d, 0, 0);
    _vec3B.set(-0.05, ry, rz);
    _dir.subVectors(_vec3B, _vec3A).normalize();
    _quat.setFromUnitVectors(_up, _dir);

    const mx = THREE.MathUtils.lerp(-d, -0.05, 0.56);
    const my = ry * 0.56;
    const mz = rz * 0.56;
    _mat4.compose(_vec3A.set(mx, my, mz), _quat, _scale);
    rt.internalArrowsMesh.setMatrixAt(i, _mat4);
  }

  extPos.needsUpdate = true;
  intPos.needsUpdate = true;
  rt.externalArrowsMesh.instanceMatrix.needsUpdate = true;
  rt.internalArrowsMesh.instanceMatrix.needsUpdate = true;

  // 6. Position convergence hotspot marker when converging within bench bounds
  const dPrime = optical.convergenceDistance;
  if (optical.beamType === 'converging' && dPrime !== null && dPrime > 1.0 && dPrime <= L) {
    rt.convergenceMarkerGroup.visible = true;
    rt.convergenceMarkerGroup.position.x = dPrime;
    const cmText = dPrime.toFixed(1);
    if (cmText !== rt.lastConvergenceLabelCm) {
      rt.lastConvergenceLabelCm = cmText;
      const mat = rt.convergenceLabelSprite.material as THREE.SpriteMaterial;
      const oldMap = mat.map;
      mat.map = createLabelSpriteTexture(`Điểm hội tụ (${cmText} cm)`, '#fbbf24');
      mat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    }
  } else {
    rt.convergenceMarkerGroup.visible = false;
  }
}

export function buildOpticalBeamLampModel(isSoftwareGl = false): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'optical_beam_lamp_root';

  const assemblyRoot = new THREE.Group();
  assemblyRoot.name = 'optical_beam_lamp_assembly';
  assemblyRoot.scale.setScalar(OPTICAL_LAMP_WORLD_SCALE);
  // Center the 56 cm bench symmetrically around wrapper x=0 and sit bottom flush at y=0
  assemblyRoot.position.set(
    -BENCH_CENTER_X_CM * OPTICAL_LAMP_WORLD_SCALE,
    BENCH_SLAB_HEIGHT_CM * OPTICAL_LAMP_WORLD_SCALE,
    0,
  );
  wrapper.add(assemblyRoot);

  const maxAniso = isSoftwareGl ? 1 : 8;
  const axisY = OPTICS.OPTICAL_AXIS_Y_CM;
  const R = OPTICS.BARREL_RADIUS_CM;
  const initialD = OPTICS.FOCAL_LENGTH_CM;

  // 1. Dark Anodized Optical Bench Slab (X in [-24, +32], Z in [-13, +13], top flush at local y=0)
  const benchWidth = 56;
  const benchDepth = 26;
  const benchGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#111722',
    roughness: 0.72,
    metalness: 0.28,
  });
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(benchWidth, BENCH_SLAB_HEIGHT_CM, benchDepth),
    bodyMat,
  );
  bodyMesh.position.set(BENCH_CENTER_X_CM, -BENCH_SLAB_HEIGHT_CM / 2 - 0.01, 0);
  bodyMesh.receiveShadow = true;
  bodyMesh.castShadow = true;
  benchGroup.add(bodyMesh);

  const trimGeo = new THREE.BoxGeometry(benchWidth + 0.16, 0.26, 0.22);
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.32,
    metalness: 0.78,
  });
  const frontTrim = new THREE.Mesh(trimGeo, trimMat);
  frontTrim.position.set(BENCH_CENTER_X_CM, -0.14, benchDepth / 2 + 0.04);
  benchGroup.add(frontTrim);
  const backTrim = new THREE.Mesh(trimGeo, trimMat);
  backTrim.position.set(BENCH_CENTER_X_CM, -0.14, -benchDepth / 2 - 0.04);
  benchGroup.add(backTrim);

  const gridTex = createOpticalBenchTexture(maxAniso);
  const topMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(benchWidth, benchDepth),
    new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  topMesh.rotation.x = -Math.PI / 2;
  topMesh.position.set(BENCH_CENTER_X_CM, 0, 0);
  topMesh.receiveShadow = true;
  benchGroup.add(topMesh);
  assemblyRoot.add(benchGroup);

  // 2. Composite Procedural 3D Optical Lamp (Hình 15.3 KHTN 7)
  const lampRoot = new THREE.Group();
  const brushedBump = createBrushedMetalTexture(maxAniso);
  const knurlBump = createKnurlingTexture(maxAniso);
  const vernierTex = createStandVernierTexture(maxAniso);
  const shadowTex = createContactShadowTexture();

  const blueShellMaterials: THREE.MeshPhysicalMaterial[] = [];
  const ventMaterials: THREE.MeshStandardMaterial[] = [];
  const focalMarkerMaterials: Array<THREE.Material & { opacity: number }> = [];

  const blueOuterMat = new THREE.MeshPhysicalMaterial({
    color: '#4379b2',
    metalness: 0.62,
    roughness: 0.34,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    bumpMap: brushedBump,
    bumpScale: 0.012,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
  });
  blueShellMaterials.push(blueOuterMat);

  const blueInnerMat = new THREE.MeshPhysicalMaterial({
    color: '#1b2636',
    metalness: 0.45,
    roughness: 0.65,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
  });
  blueShellMaterials.push(blueInnerMat);

  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: '#1c2028',
    metalness: 0.42,
    roughness: 0.46,
  });
  const matteRubberMat = new THREE.MeshStandardMaterial({
    color: '#15181e',
    metalness: 0.08,
    roughness: 0.85,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#dbe3ec',
    metalness: 0.94,
    roughness: 0.16,
  });

  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, axisY, 0);

  // Section 1: Front chamfered barrel lip (x in [-1.6, +0.46])
  const frontProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.82, -1.6),
    new THREE.Vector2(R, -1.6),
    new THREE.Vector2(R, 0.34),
    new THREE.Vector2(R - 0.1, 0.46),
    new THREE.Vector2(1.76, 0.46),
    new THREE.Vector2(1.72, 0.34),
    new THREE.Vector2(1.72, -1.6),
  ];
  const frontCollarGeo = new THREE.LatheGeometry(frontProfile, 56);
  frontCollarGeo.rotateZ(-Math.PI / 2);
  const frontCollarMesh = new THREE.Mesh(frontCollarGeo, blueOuterMat);
  frontCollarMesh.castShadow = true;
  frontCollarMesh.receiveShadow = true;
  barrelGroup.add(frontCollarMesh);

  // Section 2: Middle slotted barrel (x in [-8.2, -1.6]) with open top slot
  const slotHalfAngle = 0.22;
  const slotLen = 6.6;
  const slotCenterX = -4.9;
  const thetaStart = Math.PI * 1.5 + slotHalfAngle;
  const thetaLength = Math.PI * 2 - slotHalfAngle * 2;

  const midOuterGeo = new THREE.CylinderGeometry(R, R, slotLen, 56, 1, true, thetaStart, thetaLength);
  midOuterGeo.rotateZ(-Math.PI / 2);
  const midOuterMesh = new THREE.Mesh(midOuterGeo, blueOuterMat);
  midOuterMesh.position.x = slotCenterX;
  midOuterMesh.castShadow = true;
  midOuterMesh.receiveShadow = true;
  barrelGroup.add(midOuterMesh);

  const midInnerGeo = new THREE.CylinderGeometry(1.82, 1.82, slotLen, 48, 1, true, thetaStart, thetaLength);
  midInnerGeo.rotateZ(-Math.PI / 2);
  const midInnerMesh = new THREE.Mesh(midInnerGeo, blueInnerMat);
  midInnerMesh.position.x = slotCenterX;
  barrelGroup.add(midInnerMesh);

  const wallWidth = R - 1.82;
  const wallGeo = new THREE.BoxGeometry(slotLen, wallWidth + 0.04, 0.08);
  const slotZ = Math.sin(slotHalfAngle) * (R - 0.08);
  const slotY = Math.cos(slotHalfAngle) * (R - 0.08);
  const leftWall = new THREE.Mesh(wallGeo, darkAnodizedMat);
  leftWall.position.set(slotCenterX, slotY, slotZ);
  leftWall.rotation.x = slotHalfAngle;
  barrelGroup.add(leftWall);
  const rightWall = new THREE.Mesh(wallGeo, darkAnodizedMat);
  rightWall.position.set(slotCenterX, slotY, -slotZ);
  rightWall.rotation.x = -slotHalfAngle;
  barrelGroup.add(rightWall);

  // Curved engraved scale decal right beside the top slot
  const slotScaleTex = createSlotScaleTexture(maxAniso);
  const slotDecalMaterial = new THREE.MeshBasicMaterial({
    map: slotScaleTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const decalGeo = new THREE.CylinderGeometry(
    R + 0.018,
    R + 0.018,
    6.4,
    24,
    1,
    true,
    Math.PI * 1.5 + slotHalfAngle + 0.04,
    0.54,
  );
  decalGeo.rotateZ(-Math.PI / 2);
  const decalMesh = new THREE.Mesh(decalGeo, slotDecalMaterial);
  decalMesh.position.x = -4.8;
  barrelGroup.add(decalMesh);

  // Section 3: Rear vented barrel (x in [-15.0, -8.2]) with chamfered back cap
  const rearProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -15.0),
    new THREE.Vector2(R - 0.14, -15.0),
    new THREE.Vector2(R, -14.86),
    new THREE.Vector2(R, -8.2),
    new THREE.Vector2(1.82, -8.2),
    new THREE.Vector2(1.82, -14.8),
    new THREE.Vector2(0.0, -14.8),
  ];
  const rearGeo = new THREE.LatheGeometry(rearProfile, 56);
  rearGeo.rotateZ(-Math.PI / 2);
  const rearMesh = new THREE.Mesh(rearGeo, blueOuterMat);
  rearMesh.castShadow = true;
  rearMesh.receiveShadow = true;
  barrelGroup.add(rearMesh);

  // Rear recessed cooling ventilation slots
  const ventMat = new THREE.MeshStandardMaterial({
    color: '#0a0e14',
    roughness: 0.9,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  ventMaterials.push(ventMat);
  const ventArcGeo = new THREE.CylinderGeometry(R + 0.014, R + 0.014, 0.28, 16, 1, true, -0.36, 0.72);
  ventArcGeo.rotateZ(-Math.PI / 2);
  for (const vx of [-9.4, -10.4, -11.4, -12.4]) {
    for (const rotX of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const vent = new THREE.Mesh(ventArcGeo, ventMat);
      vent.position.x = vx;
      vent.rotation.x = rotX;
      barrelGroup.add(vent);
    }
  }

  // Phillips housing screws on sides
  const screwHeadGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.07, 16);
  const screwSlotGeo = new THREE.BoxGeometry(0.18, 0.03, 0.035);
  const screwPositions: Array<[number, number, number]> = [
    [-0.65, 0, R + 0.01],
    [-0.65, 0, -(R + 0.01)],
    [-14.3, 0, R + 0.01],
    [-14.3, 0, -(R + 0.01)],
  ];
  for (const [sx, sy, sz] of screwPositions) {
    const screwGrp = new THREE.Group();
    screwGrp.position.set(sx, sy, sz);
    screwGrp.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
    const head = new THREE.Mesh(screwHeadGeo, chromeMat);
    const slot1 = new THREE.Mesh(screwSlotGeo, matteRubberMat);
    slot1.position.y = 0.01;
    const slot2 = new THREE.Mesh(screwSlotGeo, matteRubberMat);
    slot2.position.y = 0.01;
    slot2.rotation.y = Math.PI / 2;
    screwGrp.add(head, slot1, slot2);
    barrelGroup.add(screwGrp);
  }

  // Front matte-black bezel & biconvex converging glass lens (f = 4 cm, x = 0.0)
  const bezelProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.56, -0.45),
    new THREE.Vector2(1.75, -0.45),
    new THREE.Vector2(1.75, 0.36),
    new THREE.Vector2(1.58, 0.36),
    new THREE.Vector2(1.52, 0.16),
    new THREE.Vector2(1.52, -0.25),
    new THREE.Vector2(1.56, -0.45),
  ];
  const bezelGeo = new THREE.LatheGeometry(bezelProfile, 48);
  bezelGeo.rotateZ(-Math.PI / 2);
  barrelGroup.add(new THREE.Mesh(bezelGeo, darkAnodizedMat));

  const lensPoints: THREE.Vector2[] = [];
  const lensR = 1.6;
  const lensEdgeHalfT = 0.09;
  const lensBulge = 0.27;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    lensPoints.push(new THREE.Vector2(t * lensR, lensEdgeHalfT + lensBulge * (1 - t * t)));
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    lensPoints.push(new THREE.Vector2(t * lensR, -(lensEdgeHalfT + lensBulge * (1 - t * t))));
  }
  const lensGeo = new THREE.LatheGeometry(lensPoints, 48);
  lensGeo.rotateZ(-Math.PI / 2);
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#eff8ff',
    metalness: 0.1,
    roughness: 0.06,
    transmission: 0,
    envMapIntensity: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const lensMesh = new THREE.Mesh(lensGeo, lensMat);
  lensMesh.renderOrder = 6;
  barrelGroup.add(lensMesh);

  const lensRimGeo = new THREE.TorusGeometry(1.55, 0.028, 12, 48);
  lensRimGeo.rotateY(Math.PI / 2);
  barrelGroup.add(
    new THREE.Mesh(
      lensRimGeo,
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.45 }),
    ),
  );

  // Internal chrome guide rails & Focal Point F marker (visible in Cutaway mode)
  const railGeo = new THREE.CylinderGeometry(0.09, 0.09, 12.2, 16);
  railGeo.rotateZ(Math.PI / 2);
  for (const rz of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(railGeo, chromeMat);
    rail.position.set(-7.4, -0.95, rz);
    barrelGroup.add(rail);
  }
  const topRailGeo = new THREE.CylinderGeometry(0.11, 0.11, 7.6, 16);
  topRailGeo.rotateZ(Math.PI / 2);
  const topRail = new THREE.Mesh(topRailGeo, chromeMat);
  topRail.position.set(-4.9, 1.52, 0);
  barrelGroup.add(topRail);

  const focalMarkerGroup = new THREE.Group();
  focalMarkerGroup.position.set(-OPTICS.FOCAL_LENGTH_CM, 0, 0);
  const fRingGeo = new THREE.TorusGeometry(0.42, 0.03, 12, 32);
  fRingGeo.rotateY(Math.PI / 2);
  const fRingMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0 });
  focalMarkerMaterials.push(fRingMat);
  focalMarkerGroup.add(new THREE.Mesh(fRingGeo, fRingMat));

  const fDotMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0 });
  focalMarkerMaterials.push(fDotMat);
  focalMarkerGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), fDotMat));

  const fStemMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0 });
  focalMarkerMaterials.push(fStemMat);
  const fStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.35, 8), fStemMat);
  fStem.position.y = -1.18;
  focalMarkerGroup.add(fStem);

  const fLabelMat = new THREE.SpriteMaterial({
    map: createLabelSpriteTexture('Tiêu điểm F (f = 4 cm)', '#38bdf8'),
    transparent: true,
    opacity: 0,
    depthTest: false,
  });
  focalMarkerMaterials.push(fLabelMat);
  const fLabelSprite = new THREE.Sprite(fLabelMat);
  fLabelSprite.scale.set(4.5, 1.12, 1);
  fLabelSprite.position.set(0, -2.75, 0);
  fLabelSprite.renderOrder = 15;
  focalMarkerGroup.add(fLabelSprite);
  focalMarkerGroup.visible = false;
  barrelGroup.add(focalMarkerGroup);

  // Sliding LED Bulb Carriage + Knurled Crimson-Red Thumb Knob
  const bulbCarriageGroup = new THREE.Group();
  bulbCarriageGroup.position.set(-initialD, 0, 0);

  const sledMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.25, 1.68),
    new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.78, roughness: 0.32 }),
  );
  sledMesh.position.set(-0.65, -0.55, 0);
  bulbCarriageGroup.add(sledMesh);

  const socketGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.72, 24);
  socketGeo.rotateZ(-Math.PI / 2);
  const socketMesh = new THREE.Mesh(
    socketGeo,
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.1 }),
  );
  socketMesh.position.set(-0.52, 0, 0);
  bulbCarriageGroup.add(socketMesh);

  const bulbCoreMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: new THREE.Color('#ffcf4a'),
    emissiveIntensity: 3.4,
    roughness: 0.15,
    metalness: 0.0,
  });
  bulbCarriageGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), bulbCoreMat));

  const bulbDomeMat = new THREE.MeshPhysicalMaterial({
    color: '#fef3c7',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 0.6,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 24), bulbDomeMat);
  domeMesh.position.set(0.06, 0, 0);
  bulbCarriageGroup.add(domeMesh);

  const bulbGlowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 253, 230, 0.95)',
        'rgba(255, 212, 82, 0.55)',
        'rgba(245, 158, 11, 0.08)',
      ),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  bulbGlowSprite.scale.set(2.4, 2.4, 1);
  bulbGlowSprite.renderOrder = 8;
  bulbCarriageGroup.add(bulbGlowSprite);

  const bulbPointLight = new THREE.PointLight('#ffdf80', 1.8, 0.45, 2.0);
  bulbPointLight.position.set(0.2, 0, 0);
  bulbCarriageGroup.add(bulbPointLight);

  const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.25, 20), chromeMat);
  stemMesh.position.set(0, 1.15, 0);
  bulbCarriageGroup.add(stemMesh);

  const knobGroup = new THREE.Group();
  knobGroup.position.set(0, R + 0.36, 0);
  const redKnobMaterial = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    emissive: new THREE.Color('#7f1d1d'),
    emissiveIntensity: 0.08,
    metalness: 0.52,
    roughness: 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    bumpMap: knurlBump,
    bumpScale: 0.04,
  });
  const redKnobMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.52, 40), redKnobMaterial);
  redKnobMesh.castShadow = true;
  redKnobMesh.userData.opticalLampAction = 'dragKnob';
  knobGroup.add(redKnobMesh);

  const knobCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.67, 0.1, 40),
    new THREE.MeshPhysicalMaterial({
      color: '#ef4444',
      metalness: 0.45,
      roughness: 0.26,
      clearcoat: 0.45,
    }),
  );
  knobCap.position.y = 0.31;
  knobCap.userData.opticalLampAction = 'dragKnob';
  knobGroup.add(knobCap);

  const indexMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.04, 0.65),
    new THREE.MeshBasicMaterial({ color: '#fef2f2' }),
  );
  indexMark.position.y = 0.36;
  indexMark.userData.opticalLampAction = 'dragKnob';
  knobGroup.add(indexMark);

  // Invisible hit proxy for smooth dragging (visible=true, colorWrite=false so Three.js raycaster hits it reliably)
  const redKnobHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.9, 2.3),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    }),
  );
  redKnobHitProxy.position.y = 0.15;
  redKnobHitProxy.userData.opticalLampAction = 'dragKnob';
  knobGroup.add(redKnobHitProxy);

  bulbCarriageGroup.add(knobGroup);
  barrelGroup.add(bulbCarriageGroup);
  lampRoot.add(barrelGroup);

  // Machined Black Anodized Vernier Pedestal Stand (grounded flush at y = 0)
  const standGroup = new THREE.Group();
  standGroup.position.set(-6.8, 0, 0);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  standGroup.add(shadowPlane);

  const baseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(2.38, 0.0),
    new THREE.Vector2(2.38, 0.62),
    new THREE.Vector2(2.22, 0.78),
    new THREE.Vector2(1.42, 0.78),
    new THREE.Vector2(1.42, 1.05),
    new THREE.Vector2(0.0, 1.05),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 48), darkAnodizedMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  standGroup.add(baseMesh);

  const collarMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.48, 1.48, 0.92, 48),
    new THREE.MeshStandardMaterial({
      color: '#1b2028',
      metalness: 0.48,
      roughness: 0.42,
      bumpMap: knurlBump,
      bumpScale: 0.045,
    }),
  );
  collarMesh.position.y = 1.52;
  collarMesh.castShadow = true;
  standGroup.add(collarMesh);

  const vernierMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.12, 1.05, 48),
    new THREE.MeshStandardMaterial({ map: vernierTex, metalness: 0.45, roughness: 0.38 }),
  );
  vernierMesh.position.y = 2.5;
  vernierMesh.castShadow = true;
  standGroup.add(vernierMesh);

  const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.35, 32), chromeMat);
  postMesh.position.y = 3.55;
  postMesh.castShadow = true;
  standGroup.add(postMesh);

  const cradleMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 1.85), darkAnodizedMat);
  cradleMesh.position.y = axisY - R - 0.04;
  standGroup.add(cradleMesh);

  lampRoot.add(standGroup);
  assemblyRoot.add(lampRoot);

  // 3. 6V/12V DC Laboratory Transformer Box + Clickable Red Rocker Switch + Banana Cables
  const faceplateTex = createPowerSupplyFaceplateTexture(maxAniso);
  const psuGroup = new THREE.Group();
  const psuPos = new THREE.Vector3(-18.8, 0, -7.2);
  const psuRotY = 0.36;
  psuGroup.position.copy(psuPos);
  psuGroup.rotation.y = psuRotY;

  const psuShadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(11.0, 8.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  psuShadowPlane.rotation.x = -Math.PI / 2;
  psuShadowPlane.position.y = 0.015;
  psuGroup.add(psuShadowPlane);

  const footGeo = new THREE.CylinderGeometry(0.45, 0.52, 0.28, 16);
  const footMat = new THREE.MeshStandardMaterial({ color: '#0f131a', roughness: 0.88, metalness: 0.08 });
  for (const [fx, fz] of [
    [-3.1, -2.0],
    [3.1, -2.0],
    [-3.1, 2.0],
    [3.1, 2.0],
  ]) {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.14, fz);
    psuGroup.add(foot);
  }

  const boxW = 7.6;
  const boxH = 4.6;
  const boxD = 5.2;
  const chassisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, boxH, boxD),
    new THREE.MeshStandardMaterial({ color: '#252f3e', metalness: 0.52, roughness: 0.44 }),
  );
  chassisMesh.position.y = 0.28 + boxH / 2;
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  psuGroup.add(chassisMesh);

  const topLipMat = new THREE.MeshStandardMaterial({ color: '#141a24', metalness: 0.35, roughness: 0.55 });
  const topLip = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.14, 0.24, boxD + 0.14), topLipMat);
  topLip.position.y = 0.28 + boxH;
  psuGroup.add(topLip);

  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(boxW - 0.35, boxH - 0.35),
    new THREE.MeshStandardMaterial({ map: faceplateTex, roughness: 0.52, metalness: 0.2 }),
  );
  faceMesh.position.set(0, 0.28 + boxH / 2, boxD / 2 + 0.015);
  psuGroup.add(faceMesh);

  const switchFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.22), footMat);
  switchFrame.position.set(-1.82, 2.38, boxD / 2 + 0.08);
  psuGroup.add(switchFrame);

  const powerSwitchPivot = new THREE.Group();
  powerSwitchPivot.position.set(-1.82, 2.38, boxD / 2 + 0.18);
  const rockerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.12, 0.32),
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: new THREE.Color('#991b1b'),
      emissiveIntensity: 0.32,
      roughness: 0.32,
      metalness: 0.15,
    }),
  );
  rockerMesh.userData.opticalLampAction = 'togglePower';
  powerSwitchPivot.add(rockerMesh);
  psuGroup.add(powerSwitchPivot);

  const powerSwitchHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.6, 1.8),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    }),
  );
  powerSwitchHitProxy.position.set(-1.82, 2.38, boxD / 2 + 0.4);
  powerSwitchHitProxy.userData.opticalLampAction = 'togglePower';
  psuGroup.add(powerSwitchHitProxy);

  const jewelRingGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.14, 20);
  jewelRingGeo.rotateX(Math.PI / 2);
  const jewelRing = new THREE.Mesh(jewelRingGeo, topLipMat);
  jewelRing.position.set(-0.62, 2.38, boxD / 2 + 0.06);
  psuGroup.add(jewelRing);

  const powerIndicatorMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const jewelMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), powerIndicatorMat);
  jewelMesh.position.set(-0.62, 2.38, boxD / 2 + 0.12);
  psuGroup.add(jewelMesh);

  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.12 });
  const greenMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.42, metalness: 0.12 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e2c26b', roughness: 0.25, metalness: 0.9 });

  const plugLocalTips: THREE.Vector3[] = [];
  for (const cfg of [
    { localX: 0.72, mat: redMat },
    { localX: 2.24, mat: greenMat },
  ]) {
    const socketCollarGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.34, 20);
    socketCollarGeo.rotateX(Math.PI / 2);
    const socketCollar = new THREE.Mesh(socketCollarGeo, cfg.mat);
    socketCollar.position.set(cfg.localX, 2.38, boxD / 2 + 0.16);
    psuGroup.add(socketCollar);

    const brassGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16);
    brassGeo.rotateX(Math.PI / 2);
    const brassRing = new THREE.Mesh(brassGeo, brassMat);
    brassRing.position.set(cfg.localX, 2.38, boxD / 2 + 0.34);
    psuGroup.add(brassRing);

    const plugGeo = new THREE.CylinderGeometry(0.26, 0.32, 0.85, 16);
    plugGeo.rotateX(Math.PI / 2);
    const plugMesh = new THREE.Mesh(plugGeo, cfg.mat);
    plugMesh.position.set(cfg.localX, 2.38, boxD / 2 + 0.82);
    psuGroup.add(plugMesh);

    const tip = new THREE.Vector3(cfg.localX, 2.38, boxD / 2 + 1.2);
    tip.applyAxisAngle(_up, psuRotY).add(psuPos);
    plugLocalTips.push(tip);
  }
  assemblyRoot.add(psuGroup);

  const grommetGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.55, 16);
  grommetGeo.rotateZ(Math.PI / 2);
  const redGrommetPos = new THREE.Vector3(-15.05, axisY + 0.58, -0.35);
  const greenGrommetPos = new THREE.Vector3(-15.05, axisY - 0.58, -0.35);
  const redGrommet = new THREE.Mesh(grommetGeo, footMat);
  redGrommet.position.copy(redGrommetPos);
  const greenGrommet = new THREE.Mesh(grommetGeo, footMat);
  greenGrommet.position.copy(greenGrommetPos);
  assemblyRoot.add(redGrommet, greenGrommet);

  const redCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(redGrommetPos.x - 0.15, redGrommetPos.y, redGrommetPos.z),
    new THREE.Vector3(-17.8, axisY - 0.6, -0.9),
    new THREE.Vector3(-19.4, 2.2, -1.6),
    new THREE.Vector3(-18.1, 1.35, -2.5),
    plugLocalTips[0],
  ]);
  const redCableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(redCableCurve, 44, 0.16, 12, false),
    new THREE.MeshStandardMaterial({ color: '#c82828', roughness: 0.52, metalness: 0.05 }),
  );
  redCableMesh.castShadow = true;
  assemblyRoot.add(redCableMesh);

  const greenCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(greenGrommetPos.x - 0.15, greenGrommetPos.y, greenGrommetPos.z),
    new THREE.Vector3(-17.3, axisY - 2.3, -1.3),
    new THREE.Vector3(-17.6, 1.25, -2.3),
    new THREE.Vector3(-16.2, 1.5, -3.5),
    plugLocalTips[1],
  ]);
  const greenCableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(greenCableCurve, 44, 0.16, 12, false),
    new THREE.MeshStandardMaterial({ color: '#1a8f45', roughness: 0.52, metalness: 0.05 }),
  );
  greenCableMesh.castShadow = true;
  assemblyRoot.add(greenCableMesh);

  const rearLocal = new THREE.Vector3(0, 1.2, -boxD / 2 - 0.2)
    .applyAxisAngle(_up, psuRotY)
    .add(psuPos);
  const mainsCurve = new THREE.CatmullRomCurve3([
    rearLocal,
    new THREE.Vector3(rearLocal.x - 1.2, 0.7, rearLocal.z - 1.6),
    new THREE.Vector3(-22.2, 0.2, -11.4),
    new THREE.Vector3(-23.6, 0.18, -12.4),
  ]);
  assemblyRoot.add(new THREE.Mesh(new THREE.TubeGeometry(mainsCurve, 24, 0.17, 10, false), footMat));

  // 4. Dual-Shell GLSL Volumetric Light Beam + Internal Cone + Local-Space Bench Reflection
  const outerBeamGeo = createBeamBufferGeometry();
  const innerBeamGeo = createBeamBufferGeometry();
  const outerBeamMat = createVolumetricBeamShader(false);
  const innerBeamMat = createVolumetricBeamShader(true);

  const outerBeamMesh = new THREE.Mesh(outerBeamGeo, outerBeamMat);
  outerBeamMesh.position.set(0, axisY, 0);
  outerBeamMesh.renderOrder = 10;
  outerBeamMesh.frustumCulled = false;
  outerBeamMesh.raycast = () => {}; // Never intercept raycasts meant for the bench or knob
  assemblyRoot.add(outerBeamMesh);

  const innerBeamMesh = new THREE.Mesh(innerBeamGeo, innerBeamMat);
  innerBeamMesh.position.set(0, axisY, 0);
  innerBeamMesh.renderOrder = 11;
  innerBeamMesh.frustumCulled = false;
  innerBeamMesh.raycast = () => {};
  assemblyRoot.add(innerBeamMesh);

  const internalConeGeo = new THREE.CylinderGeometry(1.54, 0.22, 1.0, 32, 1, true);
  internalConeGeo.rotateZ(-Math.PI / 2);
  const internalConeMat = new THREE.ShaderMaterial({
    uniforms: { uIntensity: { value: 0.15 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        if (uIntensity <= 0.005) discard;
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float soft = pow(clamp(ndotv, 0.0, 1.0), 1.2);
        float axial = mix(1.0, 0.45, vUv.y);
        vec3 col = mix(vec3(1.0, 0.78, 0.25), vec3(1.0, 0.96, 0.78), 1.0 - vUv.y);
        gl_FragColor = vec4(col, soft * axial * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const internalConeMesh = new THREE.Mesh(internalConeGeo, internalConeMat);
  internalConeMesh.position.set(-initialD / 2, axisY, 0);
  internalConeMesh.scale.x = initialD;
  internalConeMesh.renderOrder = 4;
  internalConeMesh.raycast = () => {};
  assemblyRoot.add(internalConeMesh);

  // Local-space bench reflection shader (works at ANY position & rotation on OpenLab 3D workbench!)
  const benchGlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uPower: { value: 1.0 },
      uSlopeFactor: { value: 0.0 },
      uLensRadius: { value: OPTICS.LENS_APERTURE_RADIUS_CM },
    },
    vertexShader: `
      varying vec2 vBenchXZ;
      void main() {
        // PlaneGeometry(31, 22) rotated -PI/2 around X and centered at (14.5, 0.025, 0)
        vBenchXZ = vec2(position.x + 14.5, -position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uPower;
      uniform float uSlopeFactor;
      uniform float uLensRadius;
      varying vec2 vBenchXZ;

      void main() {
        if (uPower <= 0.005) discard;
        float x = vBenchXZ.x;
        if (x < -0.5) discard;
        float rawR = abs(uLensRadius * (1.0 + uSlopeFactor * max(x, 0.0)));
        float waistR = sqrt(rawR * rawR + 0.04) + 1.15;
        float radial = exp(-pow(abs(vBenchXZ.y) / max(waistR, 0.65), 2.0));
        float startFade = smoothstep(-0.3, 1.2, x);
        float endFade = 1.0 - smoothstep(21.0, 29.5, x);
        float focusBoost = clamp(1.35 / max(rawR + 0.35, 0.35), 0.55, 2.2);
        float intensity = radial * startFade * endFade * focusBoost * 0.24 * uPower;
        vec3 col = mix(vec3(0.96, 0.62, 0.08), vec3(1.0, 0.88, 0.45), clamp(intensity * 2.4, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.55));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const benchGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(31, 22), benchGlowMat);
  benchGlowMesh.rotation.x = -Math.PI / 2;
  benchGlowMesh.position.set(14.5, 0.025, 0);
  benchGlowMesh.renderOrder = 3;
  benchGlowMesh.raycast = () => {};
  assemblyRoot.add(benchGlowMesh);

  // 5. Focal Convergence Hotspot Flare + Drop Line + Bench Ring + Label
  const convergenceMarkerGroup = new THREE.Group();
  const convergenceFlareSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 255, 245, 1.0)',
        'rgba(255, 224, 110, 0.72)',
        'rgba(245, 158, 11, 0.12)',
      ),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  convergenceFlareSprite.position.set(0, axisY, 0);
  convergenceFlareSprite.scale.set(3.4, 3.4, 1);
  convergenceFlareSprite.renderOrder = 14;
  convergenceFlareSprite.raycast = () => {};
  convergenceMarkerGroup.add(convergenceFlareSprite);

  const convergenceDropLineMat = new THREE.LineBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0,
  });
  convergenceMarkerGroup.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, axisY - 0.35, 0),
        new THREE.Vector3(0, 0.06, 0),
      ]),
      convergenceDropLineMat,
    ),
  );

  const ringGeo = new THREE.RingGeometry(0.28, 0.44, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const convergenceRingMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, convergenceRingMat);
  ringMesh.position.set(0, 0.04, 0);
  ringMesh.raycast = () => {};
  convergenceMarkerGroup.add(ringMesh);

  const convergenceLabelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createLabelSpriteTexture('Điểm hội tụ (14.0 cm)', '#fbbf24'),
      transparent: true,
      opacity: 0,
      depthTest: false,
    }),
  );
  convergenceLabelSprite.scale.set(4.9, 1.22, 1);
  convergenceLabelSprite.position.set(0, 1.35, 2.3);
  convergenceLabelSprite.renderOrder = 16;
  convergenceLabelSprite.raycast = () => {};
  convergenceMarkerGroup.add(convergenceLabelSprite);
  convergenceMarkerGroup.visible = false;
  assemblyRoot.add(convergenceMarkerGroup);

  // 6. Optical Ray Lines & Instanced Directional Arrowheads
  const externalRaysGroup = new THREE.Group();
  externalRaysGroup.position.set(0, axisY, 0);

  const externalRayGeo = new THREE.BufferGeometry();
  externalRayGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(RAY_DEFS.length * 2 * 3), 3),
  );
  const externalRayMat = new THREE.LineBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const externalRayLines = new THREE.LineSegments(externalRayGeo, externalRayMat);
  externalRayLines.renderOrder = 12;
  externalRayLines.frustumCulled = false;
  externalRayLines.raycast = () => {};
  externalRaysGroup.add(externalRayLines);

  const arrowGeo = new THREE.ConeGeometry(0.16, 0.56, 12);
  const externalArrowsMesh = new THREE.InstancedMesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({ color: '#fef9c3', transparent: true, opacity: 0.92 }),
    RAY_DEFS.length * ARROWS_PER_EXTERNAL_RAY,
  );
  externalArrowsMesh.renderOrder = 13;
  externalArrowsMesh.frustumCulled = false;
  externalArrowsMesh.raycast = () => {};
  externalRaysGroup.add(externalArrowsMesh);

  const internalRayGeo = new THREE.BufferGeometry();
  internalRayGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(RAY_DEFS.length * 2 * 3), 3),
  );
  const internalRayMat = new THREE.LineBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const internalRayLines = new THREE.LineSegments(internalRayGeo, internalRayMat);
  internalRayLines.renderOrder = 12;
  internalRayLines.frustumCulled = false;
  internalRayLines.raycast = () => {};
  externalRaysGroup.add(internalRayLines);

  const internalArrowsMesh = new THREE.InstancedMesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0 }),
    RAY_DEFS.length,
  );
  internalArrowsMesh.renderOrder = 13;
  internalArrowsMesh.frustumCulled = false;
  internalArrowsMesh.raycast = () => {};
  externalRaysGroup.add(internalArrowsMesh);
  assemblyRoot.add(externalRaysGroup);

  const runtime: OpticalBeamLampRuntime = {
    assemblyRoot,
    bulbCarriageGroup,
    redKnobHitProxy,
    redKnobMaterial,
    powerSwitchPivot,
    powerSwitchHitProxy,
    powerIndicatorMat,
    bulbCoreMat,
    bulbDomeMat,
    bulbGlowSprite,
    bulbPointLight,
    blueShellMaterials,
    ventMaterials,
    slotDecalMaterial,
    focalMarkerGroup,
    focalMarkerMaterials,
    outerBeamGeo,
    innerBeamGeo,
    outerBeamMat,
    innerBeamMat,
    internalConeMesh,
    internalConeMat,
    benchGlowMat,
    externalRayGeo,
    externalRayMat,
    externalRayLines,
    externalArrowsMesh,
    internalRayGeo,
    internalRayMat,
    internalRayLines,
    internalArrowsMesh,
    convergenceMarkerGroup,
    convergenceFlareSprite,
    convergenceDropLineMat,
    convergenceRingMat,
    convergenceLabelSprite,
    lastConvergenceLabelCm: '14.0',
    targetD: initialD,
    currentD: initialD,
    lastSyncedD: -1,
    isPowerOn: true,
    isCutaway: false,
    showRays: true,
    powerLevel: 1.0,
    cutawayLevel: 0.0,
    raysLevel: 1.0,
    isDraggingKnob: false,
    isHoveringKnob: false,
  };

  updateBeamGeometry(runtime, initialD, true);
  wrapper.userData.opticalBeamLampRuntime = runtime;
  return wrapper;
}

export function getOpticalBeamLampRuntime(
  obj: THREE.Object3D | null | undefined,
): OpticalBeamLampRuntime | null {
  if (!obj) return null;
  if (obj.userData?.opticalBeamLampRuntime) {
    return obj.userData.opticalBeamLampRuntime as OpticalBeamLampRuntime;
  }
  for (const child of obj.children) {
    if (child.userData?.opticalBeamLampRuntime) {
      return child.userData.opticalBeamLampRuntime as OpticalBeamLampRuntime;
    }
  }
  return null;
}

export function getOpticalBeamLampTelemetry(
  instanceId: string,
): OpticalBeamLampTelemetry | null {
  return telemetryByInstance.get(instanceId) ?? null;
}

export function syncOpticalBeamLampFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const rt = getOpticalBeamLampRuntime(obj);
  if (!rt || !state) return;

  if (typeof state.opticalBulbDistanceCm === 'number' && !rt.isDraggingKnob) {
    rt.targetD = clampBulbDistance(state.opticalBulbDistanceCm);
  }
  if (typeof state.opticalPowerOn === 'boolean') {
    rt.isPowerOn = state.opticalPowerOn;
  }
  if (typeof state.opticalCutaway === 'boolean') {
    rt.isCutaway = state.opticalCutaway;
  }
  if (typeof state.opticalShowRays === 'boolean') {
    rt.showRays = state.opticalShowRays;
  }
}

/**
 * Converts a world-space ray intersection point on the lamp's knob drag plane
 * into a snapped bulb distance `d` (cm) in `[2.2, 7.2]` with magnetic snap at `f = 4.0 cm`.
 */
export function dragOpticalLampKnobAtWorldPoint(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  localDragOffsetX: number,
): number | null {
  const rt = getOpticalBeamLampRuntime(obj);
  if (!rt) return null;
  rt.assemblyRoot.updateWorldMatrix(true, false);
  _localHit.copy(worldPoint);
  rt.assemblyRoot.worldToLocal(_localHit);
  const rawLocalX = _localHit.x + localDragOffsetX;
  const snappedD = applyFocalSnap(-rawLocalX);
  rt.targetD = snappedD;
  rt.currentD = snappedD;
  updateBeamGeometry(rt, snappedD);
  return snappedD;
}

export function computeOpticalLampKnobDragOffset(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
): number {
  const rt = getOpticalBeamLampRuntime(obj);
  if (!rt) return 0;
  rt.assemblyRoot.updateWorldMatrix(true, false);
  _localHit.copy(worldPoint);
  rt.assemblyRoot.worldToLocal(_localHit);
  return -rt.currentD - _localHit.x;
}

export function stepOpticalBeamLampWorld(
  entries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  dt: number,
): boolean {
  let needsRender = false;
  const clampedDt = Math.min(dt, 0.05);

  for (const { instance, object } of entries) {
    const rt = getOpticalBeamLampRuntime(object);
    if (!rt) continue;

    // 1. Damp bulb distance when moving via presets or slider
    if (!rt.isDraggingKnob) {
      const prevD = rt.currentD;
      rt.currentD = THREE.MathUtils.damp(rt.currentD, rt.targetD, 11, clampedDt);
      if (Math.abs(rt.currentD - rt.targetD) < 0.001) {
        rt.currentD = rt.targetD;
      }
      if (Math.abs(rt.currentD - prevD) > 0.0005) {
        needsRender = true;
      }
    }

    // 2. Smoothly damp power, cutaway, and ray visibility levels
    const targetPower = rt.isPowerOn ? 1.0 : 0.0;
    const prevPower = rt.powerLevel;
    rt.powerLevel = THREE.MathUtils.damp(rt.powerLevel, targetPower, 10, clampedDt);
    if (Math.abs(rt.powerLevel - targetPower) < 0.001) rt.powerLevel = targetPower;

    const targetCutaway = rt.isCutaway ? 1.0 : 0.0;
    const prevCutaway = rt.cutawayLevel;
    rt.cutawayLevel = THREE.MathUtils.damp(rt.cutawayLevel, targetCutaway, 8.5, clampedDt);
    if (Math.abs(rt.cutawayLevel - targetCutaway) < 0.001) rt.cutawayLevel = targetCutaway;

    const targetRays = rt.showRays ? 1.0 : 0.0;
    const prevRays = rt.raysLevel;
    rt.raysLevel = THREE.MathUtils.damp(rt.raysLevel, targetRays, 10, clampedDt);
    if (Math.abs(rt.raysLevel - targetRays) < 0.001) rt.raysLevel = targetRays;

    if (
      Math.abs(rt.powerLevel - prevPower) > 0.0004 ||
      Math.abs(rt.cutawayLevel - prevCutaway) > 0.0004 ||
      Math.abs(rt.raysLevel - prevRays) > 0.0004
    ) {
      needsRender = true;
    }

    // 3. Apply cutaway transparency to outer blue metallic shell & focal marker F
    const shellOpacity = THREE.MathUtils.lerp(1.0, 0.16, rt.cutawayLevel);
    const isTransparentShell = rt.cutawayLevel > 0.02;
    for (const mat of rt.blueShellMaterials) {
      if (mat.transparent !== isTransparentShell) {
        mat.transparent = isTransparentShell;
        mat.depthWrite = !isTransparentShell;
        mat.needsUpdate = true;
      }
      mat.opacity = shellOpacity;
    }
    for (const vMat of rt.ventMaterials) {
      if (vMat.transparent !== isTransparentShell) {
        vMat.transparent = isTransparentShell;
        vMat.depthWrite = !isTransparentShell;
        vMat.needsUpdate = true;
      }
      vMat.opacity = THREE.MathUtils.lerp(1.0, 0.12, rt.cutawayLevel);
    }
    rt.slotDecalMaterial.opacity = THREE.MathUtils.lerp(0.92, 0.25, rt.cutawayLevel);

    rt.focalMarkerGroup.visible = rt.cutawayLevel > 0.04;
    for (const fMat of rt.focalMarkerMaterials) {
      fMat.opacity = rt.cutawayLevel * 0.94;
    }

    // 4. Apply power state to LED bulb, rocker switch, indicator jewel, beam & rays
    const targetSwitchAngle = rt.isPowerOn ? -0.26 : 0.26;
    const prevSwitch = rt.powerSwitchPivot.rotation.x;
    rt.powerSwitchPivot.rotation.x = THREE.MathUtils.damp(
      rt.powerSwitchPivot.rotation.x,
      targetSwitchAngle,
      14,
      clampedDt,
    );
    if (Math.abs(rt.powerSwitchPivot.rotation.x - prevSwitch) > 0.0005) {
      needsRender = true;
    }

    rt.powerIndicatorMat.emissiveIntensity = 0.08 + rt.powerLevel * 2.4;
    rt.bulbCoreMat.emissiveIntensity = 0.04 + rt.powerLevel * 3.6;
    rt.bulbDomeMat.emissiveIntensity = rt.powerLevel * 0.7;
    rt.bulbPointLight.intensity = rt.powerLevel * 1.8;
    (rt.bulbGlowSprite.material as THREE.SpriteMaterial).opacity = rt.powerLevel * 0.92;

    const knobGlowTarget = rt.isDraggingKnob ? 0.5 : rt.isHoveringKnob ? 0.28 : 0.08;
    const prevKnobGlow = rt.redKnobMaterial.emissiveIntensity;
    rt.redKnobMaterial.emissiveIntensity = THREE.MathUtils.damp(
      rt.redKnobMaterial.emissiveIntensity,
      knobGlowTarget,
      12,
      clampedDt,
    );
    if (Math.abs(rt.redKnobMaterial.emissiveIntensity - prevKnobGlow) > 0.001) {
      needsRender = true;
    }

    rt.outerBeamMat.uniforms.uPower.value = rt.powerLevel;
    rt.innerBeamMat.uniforms.uPower.value = rt.powerLevel;
    rt.benchGlowMat.uniforms.uPower.value = rt.powerLevel;
    rt.internalConeMat.uniforms.uIntensity.value =
      rt.powerLevel * THREE.MathUtils.lerp(0.14, 0.42, rt.cutawayLevel);

    const extRayOpacity = rt.powerLevel * rt.raysLevel;
    rt.externalRayLines.visible = extRayOpacity > 0.01;
    rt.externalArrowsMesh.visible = extRayOpacity > 0.01;
    rt.externalRayMat.opacity = extRayOpacity * 0.85;
    (rt.externalArrowsMesh.material as THREE.MeshBasicMaterial).opacity = extRayOpacity * 0.92;

    const intRayOpacity = rt.powerLevel * rt.raysLevel * rt.cutawayLevel;
    rt.internalRayLines.visible = intRayOpacity > 0.01;
    rt.internalArrowsMesh.visible = intRayOpacity > 0.01;
    rt.internalRayMat.opacity = intRayOpacity * 0.85;
    (rt.internalArrowsMesh.material as THREE.MeshBasicMaterial).opacity = intRayOpacity * 0.92;

    if (rt.convergenceMarkerGroup.visible) {
      (rt.convergenceFlareSprite.material as THREE.SpriteMaterial).opacity = rt.powerLevel * 0.95;
      rt.convergenceDropLineMat.opacity = rt.powerLevel * 0.48;
      rt.convergenceRingMat.opacity = rt.powerLevel * 0.72;
      (rt.convergenceLabelSprite.material as THREE.SpriteMaterial).opacity = rt.powerLevel * 0.94;
    }

    // 5. Update beam & ray geometry whenever bulb moved
    updateBeamGeometry(rt, rt.currentD);

    // 6. Publish telemetry
    telemetryByInstance.set(instance.instanceId, {
      d: rt.currentD,
      isPowerOn: rt.isPowerOn,
      isCutaway: rt.isCutaway,
      showRays: rt.showRays,
      optical: computeOpticalState(rt.currentD),
    });
  }

  return needsRender;
}
