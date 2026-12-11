import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  ELEMENTS,
  ElementData,
  SHELL_NAMES,
  calculateBohrShellDistribution,
  getShellCapacity,
  isAtomicNucleusStable,
} from '../du-lieu/nguyen-to';

export interface ResolvedAtomicState {
  element: ElementData;
  protons: number;
  neutrons: number;
  totalElectrons: number;
  shells: number[];
  netCharge: number;
  isStable: boolean;
  orbitSpeed: number;
  isPaused: boolean;
  viewMode: '3d' | '2d';
  nucleusSpread: number;
  showTrails: boolean;
  showQuantumCloud: boolean;
}

export function resolveAtomicStateFromInstance(
  instance?: SceneInstance | null,
): ResolvedAtomicState {
  const st = instance?.instanceState;
  const rawZ = typeof st?.atomicZ === 'number' ? Math.round(st.atomicZ) : 11; // Default Na (Z=11, KHTN 7)
  const clampedZ = Math.max(1, Math.min(118, rawZ));
  const element = ELEMENTS.find((e) => e.z === clampedZ) || ELEMENTS[10] || ELEMENTS[0];

  const protons =
    typeof st?.atomicProtons === 'number'
      ? Math.max(1, Math.min(118, Math.round(st.atomicProtons)))
      : element.protons;
  const matchedByProtons = ELEMENTS.find((e) => e.z === protons) || element;
  const neutrons =
    typeof st?.atomicNeutrons === 'number'
      ? Math.max(0, Math.min(176, Math.round(st.atomicNeutrons)))
      : matchedByProtons.neutrons;
  const totalElectrons =
    typeof st?.atomicElectrons === 'number'
      ? Math.max(0, Math.min(126, Math.round(st.atomicElectrons)))
      : matchedByProtons.protons;

  const shells =
    totalElectrons === matchedByProtons.protons
      ? [...matchedByProtons.shells]
      : calculateBohrShellDistribution(totalElectrons);

  return {
    element: matchedByProtons,
    protons,
    neutrons,
    totalElectrons,
    shells,
    netCharge: protons - totalElectrons,
    isStable: isAtomicNucleusStable(protons, neutrons),
    orbitSpeed:
      typeof st?.atomicOrbitSpeed === 'number'
        ? THREE.MathUtils.clamp(st.atomicOrbitSpeed, 0, 3)
        : 1.0,
    isPaused: Boolean(st?.atomicPaused),
    viewMode: st?.atomicViewMode === '2d' ? '2d' : '3d',
    nucleusSpread:
      typeof st?.atomicNucleusSpread === 'number'
        ? THREE.MathUtils.clamp(st.atomicNucleusSpread, 1, 4)
        : 1.0,
    showTrails: st?.atomicShowTrails !== false,
    showQuantumCloud: Boolean(st?.atomicShowQuantumCloud),
  };
}

const SHELL_PALETTE = [
  { ring: 0x38bdf8, glow: 0x0284c7 }, // K: Cyan
  { ring: 0x34d399, glow: 0x059669 }, // L: Emerald
  { ring: 0xfbbf24, glow: 0xd97706 }, // M: Amber
  { ring: 0xa855f7, glow: 0x7e22ce }, // N: Purple
  { ring: 0xf43f5e, glow: 0xbe123c }, // O: Rose
  { ring: 0x06b6d4, glow: 0x0891b2 }, // P: Teal
  { ring: 0xec4899, glow: 0xdb2777 }, // Q: Pink
];

const SHELL_TILT_ANGLES = [
  new THREE.Euler(0.65, 0.25, 0.4),
  new THREE.Euler(-0.7, 0.8, -0.3),
  new THREE.Euler(0.3, -0.6, 0.9),
  new THREE.Euler(-0.8, -0.4, 0.6),
  new THREE.Euler(0.4, 0.7, -0.5),
  new THREE.Euler(-0.5, 0.4, 0.8),
  new THREE.Euler(0.6, -0.3, -0.4),
];

const MAX_PROTONS = 120;
const MAX_NEUTRONS = 180;
const TRAIL_POINTS = 18;

interface BenchElectronRuntime {
  group: THREE.Group;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  shellRadius: number;
  speed: number;
  angle: number;
}

interface BenchShellRuntime {
  orbitGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  cloudMesh: THREE.Mesh;
  targetRotation: THREE.Euler;
}

interface AtomicBenchRuntime {
  atomRoot: THREE.Group;
  nucleusGroup: THREE.Group;
  shellsGroup: THREE.Group;
  protonInstanced: THREE.InstancedMesh;
  neutronInstanced: THREE.InstancedMesh;
  nucleusHalo: THREE.Mesh;
  nucleusAuraSprite: THREE.Sprite;
  nucleusBaseHaloScale: number;
  emitterGlowRing: THREE.Mesh;
  lcdCanvas: HTMLCanvasElement;
  lcdTexture: THREE.CanvasTexture;
  electronGeo: THREE.SphereGeometry;
  electronMat: THREE.MeshPhysicalMaterial;
  electronGlowMat: THREE.SpriteMaterial;
  protonBasePositions: THREE.Vector3[];
  neutronBasePositions: THREE.Vector3[];
  currentSpread: number;
  shellRuntimes: BenchShellRuntime[];
  electronRuntimes: BenchElectronRuntime[];
  configSignature: string;
  lcdSignature: string;
  resolved: ResolvedAtomicState;
}

// WeakMap prevents circular references inside Object3D.userData (safe against JSON.stringify / Object3D.clone)
const atomicRuntimeRegistry = new WeakMap<THREE.Object3D, AtomicBenchRuntime>();

// Pre-allocated zero-GC math scratch objects
const _tmpMat4 = new THREE.Matrix4();
const _tmpVec3 = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);

let cachedElectronGlowTex: THREE.CanvasTexture | null = null;
let cachedNucleusGlowTex: THREE.CanvasTexture | null = null;

function getRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.32, midColor);
    grad.addColorStop(0.7, outerColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedCache = true;
  return tex;
}

function getElectronGlowTexture(): THREE.CanvasTexture {
  if (!cachedElectronGlowTex) {
    cachedElectronGlowTex = getRadialGlowTexture(
      'rgba(224, 242, 254, 1)',
      'rgba(56, 189, 248, 0.75)',
      'rgba(2, 132, 199, 0.18)',
    );
  }
  return cachedElectronGlowTex;
}

function getNucleusGlowTexture(): THREE.CanvasTexture {
  if (!cachedNucleusGlowTex) {
    cachedNucleusGlowTex = getRadialGlowTexture(
      'rgba(254, 226, 226, 0.82)',
      'rgba(239, 68, 68, 0.42)',
      'rgba(245, 158, 11, 0.1)',
    );
  }
  return cachedNucleusGlowTex;
}

function drawAtomicPedestalLcd(
  canvas: HTMLCanvasElement,
  state: ResolvedAtomicState,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#050d1d');
  grad.addColorStop(1, '#0c1f3d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle =
    state.netCharge === 0 ? '#38bdf8' : state.netCharge > 0 ? '#f87171' : '#34d399';
  ctx.fillRect(0, 0, w, 6);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  const chargeText =
    state.netCharge === 0
      ? ''
      : state.netCharge > 0
        ? state.netCharge === 1
          ? '⁺'
          : `${state.netCharge}⁺`
        : state.netCharge === -1
          ? '⁻'
          : `${Math.abs(state.netCharge)}⁻`;

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.element.symbol}${chargeText}`, 18, 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(state.element.nameVi, 146, 38);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(
    `Z=${state.protons}  A=${state.protons + state.neutrons}  e⁻=${state.totalElectrons}`,
    146,
    72,
  );

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(14, 96, w - 28, 46);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 96, w - 28, 46);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(`Lớp: ${state.shells.join('-')}`, 24, 120);

  const statusLabel =
    state.netCharge === 0
      ? 'TRUNG HÒA'
      : state.netCharge > 0
        ? `ION +${state.netCharge}`
        : `ION ${state.netCharge}`;
  ctx.fillStyle =
    state.netCharge === 0 ? '#34d399' : state.netCharge > 0 ? '#fb7185' : '#38bdf8';
  ctx.textAlign = 'right';
  ctx.font = 'bold 19px "JetBrains Mono", monospace';
  ctx.fillText(statusLabel, w - 24, 120);
}

function rebuildAtomicStructure(runtime: AtomicBenchRuntime, state: ResolvedAtomicState): void {
  const {
    protonInstanced,
    neutronInstanced,
    shellsGroup,
    nucleusHalo,
    nucleusAuraSprite,
    electronGeo,
    electronMat,
    electronGlowMat,
  } = runtime;

  // 1. Dispose & clear old shell visuals cleanly
  for (const sr of runtime.shellRuntimes) {
    sr.ringMesh.geometry.dispose();
    (sr.ringMesh.material as THREE.Material).dispose();
    sr.cloudMesh.geometry.dispose();
    (sr.cloudMesh.material as THREE.Material).dispose();
    shellsGroup.remove(sr.orbitGroup);
  }
  for (const er of runtime.electronRuntimes) {
    er.trailLine.geometry.dispose();
    (er.trailLine.material as THREE.Material).dispose();
  }
  runtime.shellRuntimes = [];
  runtime.electronRuntimes = [];

  // 2. Fibonacci close-packed nucleon positions (interleaved p+ & n0)
  const totalNucleons = state.protons + state.neutrons;
  const nucleonTypes: ('proton' | 'neutron')[] = [];
  let pCount = 0;
  let nCount = 0;
  for (let i = 0; i < totalNucleons; i++) {
    if (pCount < state.protons && (nCount >= state.neutrons || i % 2 === 0)) {
      nucleonTypes.push('proton');
      pCount++;
    } else if (nCount < state.neutrons) {
      nucleonTypes.push('neutron');
      nCount++;
    } else {
      nucleonTypes.push('proton');
      pCount++;
    }
  }

  const protonBasePositions: THREE.Vector3[] = [];
  const neutronBasePositions: THREE.Vector3[] = [];
  const nucleonRadius = 0.48;
  const goldenRatio = (1 + Math.sqrt(5)) / 2;

  for (let i = 0; i < totalNucleons; i++) {
    const type = nucleonTypes[i];
    if (totalNucleons === 1) {
      const pos = new THREE.Vector3(0, 0, 0);
      if (type === 'proton') protonBasePositions.push(pos);
      else neutronBasePositions.push(pos);
      continue;
    }
    const layer = Math.floor(i / 12);
    const indexInLayer = i % 12;
    const countInLayer = Math.min(12, totalNucleons - layer * 12);
    const phi = Math.acos(1 - (2 * (indexInLayer + 0.5)) / countInLayer);
    const theta = (2 * Math.PI * (indexInLayer + 0.5)) / goldenRatio;
    const layerRadius = Math.max(
      0.3,
      (layer + 0.88) * (nucleonRadius * 1.44) * Math.pow(Math.max(1, totalNucleons), 0.12),
    );
    const pos = new THREE.Vector3(
      layerRadius * Math.sin(phi) * Math.cos(theta),
      layerRadius * Math.sin(phi) * Math.sin(theta),
      layerRadius * Math.cos(phi),
    );
    if (type === 'proton') protonBasePositions.push(pos);
    else neutronBasePositions.push(pos);
  }

  runtime.protonBasePositions = protonBasePositions;
  runtime.neutronBasePositions = neutronBasePositions;
  protonInstanced.count = Math.min(MAX_PROTONS, protonBasePositions.length);
  neutronInstanced.count = Math.min(MAX_NEUTRONS, neutronBasePositions.length);

  const spread = runtime.currentSpread;
  for (let i = 0; i < protonInstanced.count; i++) {
    const p = protonBasePositions[i];
    _tmpVec3.set(p.x * spread, p.y * spread, p.z * spread);
    _tmpMat4.compose(_tmpVec3, _tmpQuat, _tmpScale);
    protonInstanced.setMatrixAt(i, _tmpMat4);
  }
  protonInstanced.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < neutronInstanced.count; i++) {
    const n = neutronBasePositions[i];
    _tmpVec3.set(n.x * spread, n.y * spread, n.z * spread);
    _tmpMat4.compose(_tmpVec3, _tmpQuat, _tmpScale);
    neutronInstanced.setMatrixAt(i, _tmpMat4);
  }
  neutronInstanced.instanceMatrix.needsUpdate = true;

  const nucleusOuterRadius =
    totalNucleons <= 1
      ? 1.1
      : 1.15 + Math.floor((totalNucleons - 1) / 12) * 0.72 + Math.pow(totalNucleons, 0.25) * 0.36;
  runtime.nucleusBaseHaloScale = Math.min(2.8, Math.max(0.72, nucleusOuterRadius * 0.62));
  nucleusHalo.scale.setScalar(runtime.nucleusBaseHaloScale * spread);
  nucleusAuraSprite.scale.setScalar(Math.max(3.6, nucleusOuterRadius * 3.1));

  // 3. Build Electron Shells (K..Q) & Radiant Electrons matching MoHinhNguyenTu
  const baseShellRadius = Math.max(4.0, nucleusOuterRadius + 2.05);
  const shellStep = state.shells.length > 4 ? 2.65 : 3.25;

  state.shells.forEach((eCount, sIdx) => {
    const radius = baseShellRadius + sIdx * shellStep;
    const palette = SHELL_PALETTE[sIdx % SHELL_PALETTE.length];
    const targetRotation = SHELL_TILT_ANGLES[sIdx % SHELL_TILT_ANGLES.length];

    const orbitGroup = new THREE.Group();
    orbitGroup.name = `shell_orbit_${sIdx + 1}`;
    if (state.viewMode === '2d') {
      orbitGroup.rotation.set(Math.PI / 2, 0, 0);
    } else {
      orbitGroup.rotation.copy(targetRotation);
    }
    shellsGroup.add(orbitGroup);

    const ringGeo = new THREE.TorusGeometry(radius, 0.095, 10, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: palette.ring,
      emissive: palette.glow,
      emissiveIntensity: 1.05,
      metalness: 0.45,
      roughness: 0.2,
      transparent: true,
      opacity: 0.9,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.userData = {
      atomPartType: 'shell',
      shellName: SHELL_NAMES[sIdx] || `Lớp ${sIdx + 1}`,
      shellIndex: sIdx + 1,
      electronCount: eCount,
      maxCapacity: getShellCapacity(sIdx),
    };
    orbitGroup.add(ringMesh);

    const cloudGeo = new THREE.SphereGeometry(radius * 0.96, 22, 14);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: palette.ring,
      transparent: true,
      opacity: 0.075,
      wireframe: true,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.visible = state.showQuantumCloud;
    orbitGroup.add(cloudMesh);

    runtime.shellRuntimes.push({
      orbitGroup,
      ringMesh,
      cloudMesh,
      targetRotation,
    });

    const angularSpeed = 1.65 / Math.sqrt(sIdx + 1);
    for (let eIdx = 0; eIdx < eCount; eIdx++) {
      const startAngle = (eIdx / Math.max(1, eCount)) * Math.PI * 2;
      const eGroup = new THREE.Group();
      eGroup.position.set(
        Math.cos(startAngle) * radius,
        0,
        Math.sin(startAngle) * radius,
      );

      const eMesh = new THREE.Mesh(electronGeo, electronMat);
      eMesh.userData = {
        atomPartType: 'electron',
        shellName: SHELL_NAMES[sIdx] || `Lớp ${sIdx + 1}`,
      };
      eGroup.add(eMesh);

      const glowSprite = new THREE.Sprite(electronGlowMat);
      glowSprite.scale.setScalar(1.55);
      eGroup.add(glowSprite);

      orbitGroup.add(eGroup);

      const trailPositions = new Float32Array(TRAIL_POINTS * 3);
      for (let t = 0; t < TRAIL_POINTS; t++) {
        const ta = startAngle - (t / TRAIL_POINTS) * 0.75;
        trailPositions[t * 3] = Math.cos(ta) * radius;
        trailPositions[t * 3 + 1] = 0;
        trailPositions[t * 3 + 2] = Math.sin(ta) * radius;
      }
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trailMat = new THREE.LineBasicMaterial({
        color: palette.ring,
        transparent: true,
        opacity: 0.85,
      });
      const trailLine = new THREE.Line(trailGeo, trailMat);
      trailLine.visible = state.showTrails;
      orbitGroup.add(trailLine);

      runtime.electronRuntimes.push({
        group: eGroup,
        trailLine,
        trailPositions,
        shellRadius: radius,
        speed: angularSpeed,
        angle: startAngle,
      });
    }
  });

  // 4. Auto-fit scale so both 1-shell H and 7-shell Og have commanding, crisp clarity above the lab bench pedestal
  const maxOuterRadius =
    baseShellRadius + Math.max(0, state.shells.length - 1) * shellStep + 0.6;
  const targetBenchRadiusM = 0.138;
  const atomScale = THREE.MathUtils.clamp(
    targetBenchRadiusM / maxOuterRadius,
    0.0052,
    0.025,
  );
  runtime.atomRoot.scale.setScalar(atomScale);
  runtime.atomRoot.position.set(0, 0.205, 0);
}

/**
 * Xây dựng mô hình 3D "Mô hình Nguyên tử Rutherford - Bohr" đặt trên bàn thí nghiệm OpenLab 3D.
 * Gốc tọa độ nằm chính giữa mặt đáy bệ chiếu (y = 0) để tiếp xúc khít hoàn toàn với mặt bàn gỗ.
 */
export function buildBohrAtomicModel3D(isSoftwareGl = false): THREE.Group {
  const root = new THREE.Group();
  root.name = 'bohr_atomic_model_root';

  // 1. Primary Silhouette: Sleek Machined Anodized Holographic Projector Base (flush at y = 0)
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';
  root.add(bodyGroup);

  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x111c30,
    metalness: 0.65,
    roughness: 0.34,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.22,
  });
  const brassTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    metalness: 0.88,
    roughness: 0.2,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    metalness: 0.08,
    roughness: 0.88,
  });

  // Rubber anti-slip pad (y: 0..0.004)
  const rubberFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.084, 0.087, 0.004, 24),
    rubberMat,
  );
  rubberFoot.position.y = 0.002;
  rubberFoot.receiveShadow = true;
  bodyGroup.add(rubberFoot);

  // Main stepped circular projector plinth (y: 0.004..0.024)
  const lowerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.083, 0.02, 24),
    darkAnodizedMat,
  );
  lowerPlinth.position.y = 0.014;
  lowerPlinth.castShadow = !isSoftwareGl;
  lowerPlinth.receiveShadow = true;
  bodyGroup.add(lowerPlinth);

  // Brushed brass chamfer collar
  const brassCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.0022, 8, 24),
    brassTrimMat,
  );
  brassCollar.rotation.x = Math.PI / 2;
  brassCollar.position.y = 0.024;
  bodyGroup.add(brassCollar);

  // Upper emitter turret
  const upperTurret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.066, 0.014, 24),
    brushedSteelMat,
  );
  upperTurret.position.y = 0.031;
  upperTurret.castShadow = !isSoftwareGl;
  bodyGroup.add(upperTurret);

  // Glowing cyan optical emitter ring
  const emitterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.14,
    metalness: 0.2,
  });
  const emitterGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.003, 10, 24),
    emitterGlowMat,
  );
  emitterGlowRing.rotation.x = Math.PI / 2;
  emitterGlowRing.position.y = 0.039;
  bodyGroup.add(emitterGlowRing);

  // Subtle holographic projection beam cone (transparent, depthWrite false)
  const holoConeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.09,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const holoCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.04, 0.145, 24, 1, true),
    holoConeMat,
  );
  holoCone.position.y = 0.112;
  bodyGroup.add(holoCone);

  // Angled Instrument LCD Nameplate mounted on front (+Z) of base
  const lcdBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.092, 0.036, 0.008),
    darkAnodizedMat,
  );
  lcdBezel.position.set(0, 0.02, 0.075);
  lcdBezel.rotation.x = -0.48;
  bodyGroup.add(lcdBezel);

  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 440;
  lcdCanvas.height = 156;
  const lcdTexture = new THREE.CanvasTexture(lcdCanvas);
  lcdTexture.colorSpace = THREE.SRGBColorSpace;
  lcdTexture.anisotropy = 4;

  const lcdMat = new THREE.MeshBasicMaterial({ map: lcdTexture });
  lcdMat.userData.ownsTexture = true;
  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.084, 0.029),
    lcdMat,
  );
  lcdScreen.position.set(0, 0.022, 0.08);
  lcdScreen.rotation.x = -0.48;
  bodyGroup.add(lcdScreen);

  // 2. Floating 3D Rutherford-Bohr Atom Group (faithful to MoHinhNguyenTu)
  const atomRoot = new THREE.Group();
  atomRoot.name = 'atom_hologram_root';
  root.add(atomRoot);

  const nucleusGroup = new THREE.Group();
  nucleusGroup.name = 'nucleus_group';
  atomRoot.add(nucleusGroup);

  const shellsGroup = new THREE.Group();
  shellsGroup.name = 'shells_group';
  atomRoot.add(shellsGroup);

  const protonGeo = new THREE.SphereGeometry(0.48, 18, 16);
  const neutronGeo = new THREE.SphereGeometry(0.47, 18, 16);
  const electronGeo = new THREE.SphereGeometry(0.35, 16, 14);

  const protonMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.55,
    metalness: 0.22,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
  const neutronMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    emissive: 0x334155,
    emissiveIntensity: 0.3,
    metalness: 0.45,
    roughness: 0.34,
    clearcoat: 0.55,
  });
  const electronMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    metalness: 0.08,
    roughness: 0.1,
    clearcoat: 1.0,
  });

  const electronGlowMat = new THREE.SpriteMaterial({
    map: getElectronGlowTexture(),
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const protonInstanced = new THREE.InstancedMesh(protonGeo, protonMat, MAX_PROTONS);
  protonInstanced.frustumCulled = false;
  protonInstanced.name = 'protons_instanced';
  nucleusGroup.add(protonInstanced);

  const neutronInstanced = new THREE.InstancedMesh(neutronGeo, neutronMat, MAX_NEUTRONS);
  neutronInstanced.frustumCulled = false;
  neutronInstanced.name = 'neutrons_instanced';
  nucleusGroup.add(neutronInstanced);

  const nucleusHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.11,
      wireframe: true,
      depthWrite: false,
    }),
  );
  nucleusGroup.add(nucleusHalo);

  const nucleusAuraSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getNucleusGlowTexture(),
      color: 0xfb7185,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  nucleusGroup.add(nucleusAuraSprite);

  const defaultResolved = resolveAtomicStateFromInstance(undefined);
  const runtime: AtomicBenchRuntime = {
    atomRoot,
    nucleusGroup,
    shellsGroup,
    protonInstanced,
    neutronInstanced,
    nucleusHalo,
    nucleusAuraSprite,
    nucleusBaseHaloScale: 1.0,
    emitterGlowRing,
    lcdCanvas,
    lcdTexture,
    electronGeo,
    electronMat,
    electronGlowMat,
    protonBasePositions: [],
    neutronBasePositions: [],
    currentSpread: defaultResolved.nucleusSpread,
    shellRuntimes: [],
    electronRuntimes: [],
    configSignature: '',
    lcdSignature: '',
    resolved: defaultResolved,
  };

  atomicRuntimeRegistry.set(root, runtime);
  applyBohrAtomicModelState(root, undefined);
  return root;
}

export function applyBohrAtomicModelState(
  instanceRoot: THREE.Object3D,
  instance?: SceneInstance,
): void {
  const modelRoot =
    instanceRoot.name === 'bohr_atomic_model_root'
      ? instanceRoot
      : instanceRoot.getObjectByName('bohr_atomic_model_root');
  if (!modelRoot) return;
  const runtime = atomicRuntimeRegistry.get(modelRoot);
  if (!runtime) return;

  const resolved = resolveAtomicStateFromInstance(instance);
  runtime.resolved = resolved;

  const configSig = `${resolved.protons}|${resolved.neutrons}|${resolved.shells.join(',')}`;
  if (runtime.configSignature !== configSig) {
    runtime.configSignature = configSig;
    rebuildAtomicStructure(runtime, resolved);
  }

  for (const sr of runtime.shellRuntimes) {
    sr.cloudMesh.visible = resolved.showQuantumCloud;
  }
  for (const er of runtime.electronRuntimes) {
    er.trailLine.visible = resolved.showTrails;
  }

  const lcdSig = `${resolved.element.symbol}|${resolved.protons}|${resolved.neutrons}|${resolved.totalElectrons}|${resolved.shells.join('-')}`;
  if (runtime.lcdSignature !== lcdSig) {
    runtime.lcdSignature = lcdSig;
    drawAtomicPedestalLcd(runtime.lcdCanvas, resolved);
    runtime.lcdTexture.needsUpdate = true;
  }
}

export function stepBohrAtomicModelAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance | undefined,
  dt: number,
  elapsedSec: number,
): boolean {
  const modelRoot =
    instanceRoot.name === 'bohr_atomic_model_root'
      ? instanceRoot
      : instanceRoot.getObjectByName('bohr_atomic_model_root');
  if (!modelRoot) return false;
  const runtime = atomicRuntimeRegistry.get(modelRoot);
  if (!runtime) return false;

  const st = runtime.resolved;
  const clampedDt = Math.min(dt, 0.05);
  let active = false;

  // 1. Smoothly damp nucleusSpread for nucleon close-packing expansion
  if (Math.abs(runtime.currentSpread - st.nucleusSpread) > 0.002) {
    runtime.currentSpread = THREE.MathUtils.damp(
      runtime.currentSpread,
      st.nucleusSpread,
      8,
      clampedDt,
    );
    const sp = runtime.currentSpread;
    for (let i = 0; i < runtime.protonInstanced.count; i++) {
      const p = runtime.protonBasePositions[i];
      _tmpVec3.set(p.x * sp, p.y * sp, p.z * sp);
      _tmpMat4.compose(_tmpVec3, _tmpQuat, _tmpScale);
      runtime.protonInstanced.setMatrixAt(i, _tmpMat4);
    }
    runtime.protonInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < runtime.neutronInstanced.count; i++) {
      const n = runtime.neutronBasePositions[i];
      _tmpVec3.set(n.x * sp, n.y * sp, n.z * sp);
      _tmpMat4.compose(_tmpVec3, _tmpQuat, _tmpScale);
      runtime.neutronInstanced.setMatrixAt(i, _tmpMat4);
    }
    runtime.neutronInstanced.instanceMatrix.needsUpdate = true;
    active = true;
  }

  // 2. Smooth 3D Spatial <-> 2D Textbook Flat Diagram transition
  for (const sr of runtime.shellRuntimes) {
    const goalX = st.viewMode === '2d' ? Math.PI / 2 : sr.targetRotation.x;
    const goalY = st.viewMode === '2d' ? 0 : sr.targetRotation.y;
    const goalZ = st.viewMode === '2d' ? 0 : sr.targetRotation.z;
    if (
      Math.abs(sr.orbitGroup.rotation.x - goalX) > 0.002 ||
      Math.abs(sr.orbitGroup.rotation.y - goalY) > 0.002 ||
      Math.abs(sr.orbitGroup.rotation.z - goalZ) > 0.002
    ) {
      sr.orbitGroup.rotation.x = THREE.MathUtils.damp(sr.orbitGroup.rotation.x, goalX, 7, clampedDt);
      sr.orbitGroup.rotation.y = THREE.MathUtils.damp(sr.orbitGroup.rotation.y, goalY, 7, clampedDt);
      sr.orbitGroup.rotation.z = THREE.MathUtils.damp(sr.orbitGroup.rotation.z, goalZ, 7, clampedDt);
      active = true;
    }
  }

  // Keep whole atom facing forward cleanly in 2D textbook mode; gently rotate in 3D mode
  if (st.viewMode === '2d') {
    if (Math.abs(runtime.atomRoot.rotation.y) > 0.002) {
      runtime.atomRoot.rotation.y = THREE.MathUtils.damp(
        runtime.atomRoot.rotation.y,
        0,
        7,
        clampedDt,
      );
      active = true;
    }
  } else if (!st.isPaused) {
    runtime.atomRoot.rotation.y += clampedDt * 0.16 * Math.max(0.25, st.orbitSpeed);
    active = true;
  }

  // 3. Orbiting electrons & zero-GC luminous orbital trails
  if (!st.isPaused && st.orbitSpeed > 0.001) {
    const trailArc = 0.75;
    for (const er of runtime.electronRuntimes) {
      er.angle += clampedDt * st.orbitSpeed * er.speed * 1.55;
      er.group.position.set(
        Math.cos(er.angle) * er.shellRadius,
        0,
        Math.sin(er.angle) * er.shellRadius,
      );

      if (st.showTrails) {
        const pts = er.trailPositions;
        for (let i = 0; i < TRAIL_POINTS; i++) {
          const ta = er.angle - (i / TRAIL_POINTS) * trailArc;
          pts[i * 3] = Math.cos(ta) * er.shellRadius;
          pts[i * 3 + 1] = 0;
          pts[i * 3 + 2] = Math.sin(ta) * er.shellRadius;
        }
        (er.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
          true;
      }
    }
    active = true;
  }

  // Subtle breathing pulse on nuclear halo & projector glow
  const haloBase = runtime.nucleusBaseHaloScale * runtime.currentSpread;
  const pulse = haloBase * (1 + Math.sin(elapsedSec * 3.0) * 0.045);
  runtime.nucleusHalo.scale.setScalar(pulse);
  if (
    runtime.emitterGlowRing.material instanceof THREE.MeshStandardMaterial
  ) {
    runtime.emitterGlowRing.material.emissiveIntensity =
      1.25 + Math.sin(elapsedSec * 2.4) * 0.3;
  }

  if ((instance ? instance.visible : true) && !st.isPaused) {
    active = true;
  }
  return active;
}

export function getBohrAtomicModelLabelInfo(instance: SceneInstance): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const st = resolveAtomicStateFromInstance(instance);
  const chargeTag =
    st.netCharge === 0
      ? 'Trung hòa'
      : st.netCharge > 0
        ? `Ion +${st.netCharge}`
        : `Ion ${st.netCharge}`;
  return {
    readoutBadge: `${st.element.symbol} (Z=${st.protons}) · [${st.shells.join('-')}] · ${chargeTag}`,
    isDigitalScale: true,
    interactionHint:
      'Chọn nhanh 118 nguyên tố, chuyển 3D/2D SGK, giãn cách hạt nhân hoặc mở Mô phỏng Nguyên tử Chi tiết (Tự tạo nguyên tử & Ôn tập KHTN 7)',
  };
}
