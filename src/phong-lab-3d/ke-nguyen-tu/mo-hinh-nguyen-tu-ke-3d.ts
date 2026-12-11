import * as THREE from 'three';
import { WALL_SHELF_SURFACE_CLEARANCE_M } from '../ke-go-treo-tuong-3d';
import {
  SHELF_ATOMIC_MILESTONES,
  type ShelfAtomicMilestone,
  type ShelfAtomicModelId,
} from './du-lieu-nguyen-tu-ke';

export interface ShelfAtomicHitUserData {
  shelfAtomicModelId: ShelfAtomicModelId;
}

export interface ShelfAtomicGalleryHandle {
  group: THREE.Group;
  hitProxies: THREE.Mesh[];
  interactiveMeshes: THREE.Mesh[];
  stationRoots: Record<ShelfAtomicModelId, THREE.Group>;
  anchors: Record<string, THREE.Object3D>;
  getStationWorldCenter: (id: ShelfAtomicModelId, out: THREE.Vector3) => boolean;
  getAnchorWorldPosition: (anchorKey: string, out: THREE.Vector3) => boolean;
  setHoveredId: (id: ShelfAtomicModelId | null) => boolean;
  setSelectedId: (id: ShelfAtomicModelId | null) => boolean;
  update: (
    elapsedSec: number,
    dt: number,
    selectedId: ShelfAtomicModelId | null,
    hoveredId: ShelfAtomicModelId | null,
  ) => void;
  dispose: () => void;
}

export const SHELF_STATION_SCALE = 0.175;
const HOLOGRAM_LOCAL_CENTER_Y = 0.88;
const ATOM_LOCAL_SCALE = 1.12;
const BEAM_HEIGHT_LOCAL = 1.24;

// Pre-allocated scratch helpers (zero GC inside frame loop)
const _v3 = new THREE.Vector3();
const _beamColorScratch = new THREE.Color();
const _cyanMixScratch = new THREE.Color('#38BDF8');

function createProceduralCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  if (typeof document === 'undefined') {
    const stub = {
      width,
      height,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;
    return { canvas: stub, ctx: null };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(512, 512);
  if (ctx) {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const shade = 115 + ((y * 37) % 60);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 360; i++) {
      const x = (i * 97 + 13) % 512;
      const y = (i * 53 + 29) % 512;
      const len = 18 + ((i * 19) % 85);
      const alpha = 0.06 + (i % 5) * 0.02;
      ctx.strokeStyle =
        i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(30,30,30,${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo((x + len) % 512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(256, 256);
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 16, 0.78)');
    grad.addColorStop(0.55, 'rgba(2, 6, 16, 0.36)');
    grad.addColorStop(1, 'rgba(2, 6, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHologramBeamTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(256, 512);
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);
    const vGrad = ctx.createLinearGradient(0, 512, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.42)');
    vGrad.addColorStop(0.24, 'rgba(56, 189, 248, 0.16)');
    vGrad.addColorStop(0.62, 'rgba(56, 189, 248, 0.045)');
    vGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 256, 512);

    for (let x = 0; x < 256; x += 14) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.03)';
      ctx.fillRect(x, 0, 2, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createChargeSignTexture(
  symbol: '+' | '−',
  fillHex: string,
  borderHex: string,
  textHex = '#FFFFFF',
): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(128, 128);
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fillStyle = fillHex;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textHex;
    ctx.font = '800 66px system-ui, -apple-system, sans-serif';
    ctx.fillText(symbol, 64, symbol === '−' ? 62 : 65);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmitterLensTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(512, 512);
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 248);
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(0.25, '#38BDF8');
    grad.addColorStop(0.65, '#0284C7');
    grad.addColorStop(0.9, '#0C4A6E');
    grad.addColorStop(1, '#082F49');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 3;
    [70, 128, 185, 230].forEach((r) => {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 145, 256 + Math.sin(a) * 145);
      ctx.lineTo(256 + Math.cos(a) * 175, 256 + Math.sin(a) * 175);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createProceduralCanvas(128, 128);
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(125, 211, 252, 0.85)');
    grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.25)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMiniOledController(maxAnisotropy: number) {
  const { canvas, ctx } = createProceduralCanvas(1024, 384);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(16, maxAnisotropy);

  function update(
    milestone: ShelfAtomicMilestone,
    state: 'idle' | 'hovered' | 'selected',
  ) {
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, 0, 384);
    bg.addColorStop(0, '#020612');
    bg.addColorStop(0.5, state === 'selected' ? '#0b1e3b' : '#071327');
    bg.addColorStop(1, '#020612');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 384);

    ctx.strokeStyle =
      state === 'selected'
        ? '#7DD3FC'
        : state === 'hovered'
          ? '#FDE047'
          : 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = state === 'idle' ? 5 : 9;
    ctx.strokeRect(12, 12, 1000, 360);

    ctx.fillStyle = milestone.accentHex;
    ctx.fillRect(16, 16, 992, 14);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const topLine = `${milestone.year} • ${milestone.shortName.toUpperCase()}`;
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 76px system-ui, -apple-system, sans-serif';
    ctx.fillText(topLine, 512, 124);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.fillRect(110, 194, 804, 3);

    const modelLabel = milestone.modelName.replace(/^Mô hình\s+/i, '');
    const formattedModel =
      modelLabel.charAt(0).toUpperCase() + modelLabel.slice(1);
    let fontSize = 60;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    while (ctx.measureText(formattedModel).width > 910 && fontSize > 36) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(formattedModel, 512, 282);

    texture.needsUpdate = true;
  }

  return { texture, update };
}

interface StationHandle {
  milestone: ShelfAtomicMilestone;
  root: THREE.Group;
  atomPivot: THREE.Group;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  scanRing: THREE.Mesh;
  scanRingMat: THREE.MeshBasicMaterial;
  hitProxy: THREE.Mesh;
  oledController: ReturnType<typeof createMiniOledController>;
  oledMat: THREE.MeshStandardMaterial;
  oledState: 'idle' | 'hovered' | 'selected';
}

interface OrbitElectronEntry {
  mesh: THREE.Mesh;
  a: number;
  b: number;
  speed: number;
  phase: number;
  quat: THREE.Quaternion;
}

interface BohrElectronEntry {
  mesh: THREE.Mesh;
  radius: number;
  speed: number;
  phase: number;
}

export function buildShelfAtomicGallery3D(
  maxAnisotropy = 4,
  isSoftwareGl = false,
): ShelfAtomicGalleryHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'shelf_atomic_gallery_group';
  root.userData = { isShelfAtomicGallery: true };

  // Shared procedural textures
  const brushedMap = createBrushedMetalTexture();
  const emitterTex = createEmitterLensTexture(maxAnisotropy);
  const beamTex = createHologramBeamTexture();
  const contactShadowTex = createContactShadowTexture();
  const glowTex = createGlowSpriteTexture();
  disposables.push(brushedMap, emitterTex, beamTex, contactShadowTex, glowTex);

  // Shared chassis materials
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#111827'),
    roughness: 0.78,
    metalness: 0.2,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D8E1EC'),
    metalness: 0.85,
    roughness: 0.25,
    roughnessMap: brushedMap,
    bumpMap: brushedMap,
    bumpScale: 0.002,
  });
  const darkSilverMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#64748B'),
    metalness: 0.82,
    roughness: 0.32,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#EAB308'),
    metalness: 0.92,
    roughness: 0.2,
  });
  const emitterMat = new THREE.MeshStandardMaterial({
    map: emitterTex,
    emissive: new THREE.Color('#38BDF8'),
    emissiveMap: emitterTex,
    emissiveIntensity: 0.78,
    roughness: 0.2,
    metalness: 0.1,
  });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#BAE6FD'),
    transparent: true,
    opacity: 0.35,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });
  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  disposables.push(
    matteBlackMat,
    silverMetalMat,
    darkSilverMat,
    goldTrimMat,
    emitterMat,
    lensGlassMat,
    shadowPlaneMat,
    hitProxyMat,
  );

  // Shared chassis geometries
  const radialSegs = isSoftwareGl ? 32 : 56;
  const lathePoints = [
    new THREE.Vector2(0.0, 0.045),
    new THREE.Vector2(0.61, 0.045),
    new THREE.Vector2(0.62, 0.075),
    new THREE.Vector2(0.56, 0.135),
    new THREE.Vector2(0.51, 0.145),
    new THREE.Vector2(0.47, 0.215),
    new THREE.Vector2(0.41, 0.242),
    new THREE.Vector2(0.32, 0.242),
    new THREE.Vector2(0.3, 0.218),
    new THREE.Vector2(0.0, 0.218),
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePoints, radialSegs);
  const blackBaseGeo = new THREE.CylinderGeometry(0.635, 0.655, 0.046, radialSegs);
  const lowerGoldRingGeo = new THREE.TorusGeometry(0.618, 0.011, 14, radialSegs);
  lowerGoldRingGeo.rotateX(Math.PI / 2);
  const midGoldRingGeo = new THREE.TorusGeometry(0.512, 0.0085, 14, radialSegs);
  midGoldRingGeo.rotateX(Math.PI / 2);
  const topGoldBezelGeo = new THREE.TorusGeometry(0.325, 0.009, 14, radialSegs);
  topGoldBezelGeo.rotateX(Math.PI / 2);
  const finGeo = new THREE.BoxGeometry(0.026, 0.058, 0.085);
  const emitterDiscGeo = new THREE.CylinderGeometry(0.295, 0.295, 0.012, radialSegs);
  const glassCoverGeo = new THREE.CylinderGeometry(0.305, 0.305, 0.01, radialSegs);
  const neckGeo = new THREE.BoxGeometry(0.22, 0.065, 0.14);
  const bezelGeo = new THREE.BoxGeometry(0.92, 0.34, 0.032);
  const screenTrimGeo = new THREE.BoxGeometry(0.885, 0.308, 0.035);
  const oledGeo = new THREE.PlaneGeometry(0.855, 0.285);
  const beamGeo = new THREE.CylinderGeometry(
    0.66,
    0.285,
    BEAM_HEIGHT_LOCAL,
    isSoftwareGl ? 32 : 48,
    1,
    true,
  );
  const scanRingGeo = new THREE.RingGeometry(0.32, 0.338, isSoftwareGl ? 32 : 48);
  scanRingGeo.rotateX(-Math.PI / 2);
  const shadowPlaneGeo = new THREE.PlaneGeometry(1.52, 1.52);
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const hitProxyGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.54, 18);

  disposables.push(
    bodyGeo,
    blackBaseGeo,
    lowerGoldRingGeo,
    midGoldRingGeo,
    topGoldBezelGeo,
    finGeo,
    emitterDiscGeo,
    glassCoverGeo,
    neckGeo,
    bezelGeo,
    screenTrimGeo,
    oledGeo,
    beamGeo,
    scanRingGeo,
    shadowPlaneGeo,
    hitProxyGeo,
  );

  const stations = {} as Record<ShelfAtomicModelId, StationHandle>;
  const stationRoots = {} as Record<ShelfAtomicModelId, THREE.Group>;
  const hitProxies: THREE.Mesh[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];
  const anchors: Record<string, THREE.Object3D> = {};

  const createAnchor = (
    parent: THREE.Object3D,
    key: string,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    parent.add(obj);
    anchors[key] = obj;
    return obj;
  };

  SHELF_ATOMIC_MILESTONES.forEach((milestone) => {
    const stationRoot = new THREE.Group();
    stationRoot.name = `shelf_atom_station_${milestone.id}`;
    stationRoot.position.set(milestone.posX, milestone.shelfTopY, milestone.posZ);
    stationRoot.scale.setScalar(SHELF_STATION_SCALE);
    stationRoot.userData = { shelfAtomicModelId: milestone.id } satisfies ShelfAtomicHitUserData;

    const chassis = new THREE.Group();
    chassis.name = `ProjectorChassis_${milestone.id}`;

    const bodyMesh = new THREE.Mesh(bodyGeo, silverMetalMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassis.add(bodyMesh);

    const blackBaseMesh = new THREE.Mesh(blackBaseGeo, matteBlackMat);
    blackBaseMesh.position.y = 0.023;
    blackBaseMesh.castShadow = true;
    blackBaseMesh.receiveShadow = true;
    chassis.add(blackBaseMesh);

    const lowerGoldRing = new THREE.Mesh(lowerGoldRingGeo, goldTrimMat);
    lowerGoldRing.position.y = 0.052;
    chassis.add(lowerGoldRing);

    const midGoldRing = new THREE.Mesh(midGoldRingGeo, goldTrimMat);
    midGoldRing.position.y = 0.146;
    chassis.add(midGoldRing);

    const topGoldBezel = new THREE.Mesh(topGoldBezelGeo, goldTrimMat);
    topGoldBezel.position.y = 0.244;
    chassis.add(topGoldBezel);

    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI * 2) / 8 + Math.PI / 8;
      if (Math.cos(angle) > 0.45) continue;
      const fin = new THREE.Mesh(finGeo, darkSilverMat);
      const radius = 0.525;
      fin.position.set(Math.sin(angle) * radius, 0.125, Math.cos(angle) * radius);
      fin.rotation.y = angle;
      fin.rotation.x = -0.35;
      fin.castShadow = true;
      chassis.add(fin);
    }

    const emitterDisc = new THREE.Mesh(emitterDiscGeo, emitterMat);
    emitterDisc.position.y = 0.224;
    chassis.add(emitterDisc);

    const glassCover = new THREE.Mesh(glassCoverGeo, lensGlassMat);
    glassCover.position.y = 0.236;
    glassCover.renderOrder = 2;
    chassis.add(glassCover);

    // Compact tilted front OLED caption board pulled slightly closer so plinth + screen stay well inside 28 cm shelf depth
    const screenAssembly = new THREE.Group();
    screenAssembly.name = `MiniOledAssembly_${milestone.id}`;
    screenAssembly.position.set(0, 0.165, 0.56);
    screenAssembly.rotation.x = -0.58;

    const neckMesh = new THREE.Mesh(neckGeo, darkSilverMat);
    neckMesh.position.set(0, -0.022, -0.068);
    screenAssembly.add(neckMesh);

    const bezelMesh = new THREE.Mesh(bezelGeo, silverMetalMat);
    bezelMesh.castShadow = true;
    screenAssembly.add(bezelMesh);

    const screenTrimMesh = new THREE.Mesh(screenTrimGeo, matteBlackMat);
    screenAssembly.add(screenTrimMesh);

    const oledController = createMiniOledController(maxAnisotropy);
    oledController.update(milestone, 'idle');
    const oledMat = new THREE.MeshStandardMaterial({
      map: oledController.texture,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: oledController.texture,
      emissiveIntensity: 1.08,
      roughness: 0.45,
      metalness: 0.0,
    });
    const oledMesh = new THREE.Mesh(oledGeo, oledMat);
    oledMesh.position.z = 0.019;
    screenAssembly.add(oledMesh);
    disposables.push(oledController.texture, oledMat);

    chassis.add(screenAssembly);
    stationRoot.add(chassis);

    // Grounding strictly via Box3().setFromObject(chassis) so box.min.y === shelfTopY + 0.002
    stationRoot.updateMatrixWorld(true);
    const chassisWorldBox = new THREE.Box3().setFromObject(chassis);
    const groundDelta =
      milestone.shelfTopY + WALL_SHELF_SURFACE_CLEARANCE_M - chassisWorldBox.min.y;
    stationRoot.position.y += groundDelta;
    stationRoot.updateMatrixWorld(true);

    // Projection light beam (yếu nhạt, trong suốt để nhìn rõ mô hình)
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38BDF8'),
      map: beamTex,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.y = 0.238 + BEAM_HEIGHT_LOCAL * 0.5;
    beamMesh.renderOrder = 3;
    stationRoot.add(beamMesh);
    disposables.push(beamMat);

    // Ascending scan ring (nhẹ nhàng, không che mô hình)
    const scanRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7DD3FC'),
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
    scanRing.position.y = 0.44;
    scanRing.renderOrder = 4;
    stationRoot.add(scanRing);
    disposables.push(scanRingMat);

    // Contact shadow right above the wood plank (safe margin inside ground)
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y =
      (milestone.shelfTopY + 0.0012 - stationRoot.position.y) / SHELF_STATION_SCALE;
    shadowPlane.raycast = () => {};
    stationRoot.add(shadowPlane);

    // Invisible raycast hit column covering both base + hologram for reliable clicking
    const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    hitProxy.position.y = 0.77;
    hitProxy.name = `shelf_atom_hit_${milestone.id}`;
    hitProxy.userData = {
      shelfAtomicModelId: milestone.id,
    } satisfies ShelfAtomicHitUserData;
    stationRoot.add(hitProxy);
    hitProxies.push(hitProxy);

    // Tag physical meshes so direct mesh raycasts also carry shelfAtomicModelId
    const physicalMeshes = [
      bodyMesh,
      blackBaseMesh,
      bezelMesh,
      oledMesh,
    ];
    physicalMeshes.forEach((m) => {
      m.userData = {
        shelfAtomicModelId: milestone.id,
      } satisfies ShelfAtomicHitUserData;
      interactiveMeshes.push(m);
    });

    const atomPivot = new THREE.Group();
    atomPivot.name = `shelf_atom_pivot_${milestone.id}`;
    atomPivot.position.set(0, HOLOGRAM_LOCAL_CENTER_Y, 0);
    atomPivot.scale.setScalar(ATOM_LOCAL_SCALE);
    stationRoot.add(atomPivot);

    root.add(stationRoot);
    stationRoots[milestone.id] = stationRoot;
    stations[milestone.id] = {
      milestone,
      root: stationRoot,
      atomPivot,
      beamMesh,
      beamMat,
      scanRing,
      scanRingMat,
      hitProxy,
      oledController,
      oledMat,
      oledState: 'idle',
    };
  });

  // ============================================================================
  // Shared Atom Geometries
  // ============================================================================
  const electronGeo = new THREE.SphereGeometry(0.022, 16, 16);
  const smallElectronGeo = new THREE.SphereGeometry(0.018, 16, 16);
  const nucleusCoreGeo = new THREE.SphereGeometry(0.052, 24, 24);
  const nucleonGeo = new THREE.SphereGeometry(0.024, 14, 14);
  disposables.push(electronGeo, smallElectronGeo, nucleusCoreGeo, nucleonGeo);

  // ============================================================================
  // 1. DALTON (1803)
  // ============================================================================
  const daltonGroup = new THREE.Group();
  const daltonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F59E0B'),
    metalness: 0.72,
    roughness: 0.24,
    emissive: new THREE.Color('#D97706'),
    emissiveIntensity: 0.42,
  });
  const daltonSphereGeo = new THREE.SphereGeometry(0.285, 42, 42);
  const daltonSphere = new THREE.Mesh(daltonSphereGeo, daltonMat);
  daltonGroup.add(daltonSphere);

  const daltonWireGeo = new THREE.SphereGeometry(0.292, 20, 14);
  const daltonWireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FDE68A'),
    wireframe: true,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const daltonWire = new THREE.Mesh(daltonWireGeo, daltonWireMat);
  daltonGroup.add(daltonWire);
  createAnchor(stations.dalton.atomPivot, 'daltonSphere', 0.21, 0.18, 0.05);
  stations.dalton.atomPivot.add(daltonGroup);
  disposables.push(daltonMat, daltonSphereGeo, daltonWireGeo, daltonWireMat);

  // ============================================================================
  // 2. THOMSON (1897) — Mẫu nguyên tử Thomson rõ nét: khối cầu dương (+) có lưới kinh vĩ + các hạt electron (−) nổi bật
  // ============================================================================
  const thomsonGroup = new THREE.Group();
  const thomsonShellGeo = new THREE.SphereGeometry(0.295, 42, 42);
  const thomsonShellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2563EB'),
    emissive: new THREE.Color('#1E40AF'),
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });
  const thomsonShell = new THREE.Mesh(thomsonShellGeo, thomsonShellMat);
  thomsonShell.renderOrder = 5;
  thomsonGroup.add(thomsonShell);

  const thomsonWireGeo = new THREE.SphereGeometry(0.297, 18, 12);
  const thomsonWireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#93C5FD'),
    wireframe: true,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const thomsonWire = new THREE.Mesh(thomsonWireGeo, thomsonWireMat);
  thomsonGroup.add(thomsonWire);

  const plusTex = createChargeSignTexture('+', 'rgba(37, 99, 235, 0.78)', '#93C5FD');
  const minusTex = createChargeSignTexture('−', '#0891B2', '#BAE6FD');
  const plusSpriteMat = new THREE.SpriteMaterial({
    map: plusTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const minusSpriteMat = new THREE.SpriteMaterial({
    map: minusTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const thomsonPlusCore = new THREE.Sprite(plusSpriteMat);
  thomsonPlusCore.scale.set(0.115, 0.115, 1);
  thomsonPlusCore.renderOrder = 6;
  thomsonGroup.add(thomsonPlusCore);

  const thomsonElectronGeo = new THREE.SphereGeometry(0.025, 20, 20);
  const thomsonElectronMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#06B6D4'),
    emissive: new THREE.Color('#0E7490'),
    emissiveIntensity: 0.68,
    roughness: 0.18,
    metalness: 0.15,
  });
  disposables.push(
    thomsonShellGeo,
    thomsonShellMat,
    thomsonWireGeo,
    thomsonWireMat,
    plusTex,
    minusTex,
    plusSpriteMat,
    minusSpriteMat,
    thomsonElectronGeo,
    thomsonElectronMat,
  );

  const thomsonElectrons: Array<{
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    phase: number;
  }> = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const electronCount = 14;
  for (let i = 0; i < electronCount; i++) {
    const yNorm = 1 - (i / (electronCount - 1)) * 2;
    const rSlice = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const theta = goldenAngle * i;
    const radius = i % 3 === 0 ? 0.155 : i % 2 === 0 ? 0.225 : 0.272;
    const basePos = new THREE.Vector3(
      Math.cos(theta) * rSlice * radius,
      yNorm * radius,
      Math.sin(theta) * rSlice * radius,
    );
    const eMesh = new THREE.Mesh(thomsonElectronGeo, thomsonElectronMat);
    eMesh.position.copy(basePos);
    eMesh.renderOrder = 7;

    const eSign = new THREE.Sprite(minusSpriteMat);
    eSign.scale.set(0.044, 0.044, 1);
    eSign.position.set(0, 0, 0);
    eSign.renderOrder = 8;
    eMesh.add(eSign);

    thomsonGroup.add(eMesh);
    thomsonElectrons.push({ mesh: eMesh, basePos, phase: i * 0.9 });
  }
  createAnchor(stations.thomson.atomPivot, 'thomsonPositive', -0.22, 0.18, 0.06);
  createAnchor(stations.thomson.atomPivot, 'thomsonElectron', 0.23, 0.17, 0.07);
  stations.thomson.atomPivot.add(thomsonGroup);

  // ============================================================================
  // 3. RUTHERFORD (1911)
  // ============================================================================
  const rutherfordGroup = new THREE.Group();
  const redNucleusMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#EF4444'),
    emissive: new THREE.Color('#DC2626'),
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.2,
  });
  const protonTintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FB7185'),
    emissive: new THREE.Color('#EF4444'),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const ruthNucleusGroup = new THREE.Group();
  const ruthCore = new THREE.Mesh(nucleusCoreGeo, redNucleusMat);
  ruthNucleusGroup.add(ruthCore);

  const nucleonOffsets = [
    [0.024, 0.015, 0.012],
    [-0.022, -0.014, 0.018],
    [0.012, -0.024, -0.016],
    [-0.016, 0.022, -0.014],
  ];
  nucleonOffsets.forEach(([ox, oy, oz], idx) => {
    const nMesh = new THREE.Mesh(
      nucleonGeo,
      idx % 2 === 0 ? redNucleusMat : protonTintMat,
    );
    nMesh.position.set(ox, oy, oz);
    ruthNucleusGroup.add(nMesh);
  });

  const ruthHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#EF4444'),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ruthHalo = new THREE.Sprite(ruthHaloMat);
  ruthHalo.scale.set(0.24, 0.24, 1);
  ruthNucleusGroup.add(ruthHalo);
  rutherfordGroup.add(ruthNucleusGroup);

  const ruthOrbitMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38BDF8'),
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ruthElectronMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#BAE6FD'),
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });
  disposables.push(
    redNucleusMat,
    protonTintMat,
    ruthHaloMat,
    ruthOrbitMat,
    ruthElectronMat,
  );

  const orbitConfigs = [
    { a: 0.36, b: 0.17, euler: new THREE.Euler(0.35, 0.25, 0.48), speed: 2.8, phase: 0.2 },
    { a: 0.36, b: 0.17, euler: new THREE.Euler(0.45, -0.35, -0.58), speed: 3.1, phase: 1.9 },
    { a: 0.36, b: 0.18, euler: new THREE.Euler(1.18, 0.38, 0.12), speed: 2.5, phase: 3.7 },
    { a: 0.35, b: 0.16, euler: new THREE.Euler(-0.92, -0.45, 0.95), speed: 3.35, phase: 5.0 },
  ];
  const rutherfordOrbitEntries: OrbitElectronEntry[] = [];
  orbitConfigs.forEach((cfg) => {
    const curve = new THREE.EllipseCurve(0, 0, cfg.a, cfg.b, 0, Math.PI * 2, false, 0);
    const pts = curve.getPoints(72).map((p) => new THREE.Vector3(p.x, p.y, 0));
    const closedPath = new THREE.CatmullRomCurve3(pts, true);
    const tubeGeo = new THREE.TubeGeometry(closedPath, 72, 0.0055, 8, true);
    const orbitMesh = new THREE.Mesh(tubeGeo, ruthOrbitMat);
    orbitMesh.rotation.copy(cfg.euler);
    rutherfordGroup.add(orbitMesh);
    disposables.push(tubeGeo);

    const quat = new THREE.Quaternion().setFromEuler(cfg.euler);
    const eMesh = new THREE.Mesh(smallElectronGeo, ruthElectronMat);
    rutherfordGroup.add(eMesh);
    rutherfordOrbitEntries.push({
      mesh: eMesh,
      a: cfg.a,
      b: cfg.b,
      speed: cfg.speed,
      phase: cfg.phase,
      quat,
    });
  });

  createAnchor(stations.rutherford.atomPivot, 'rutherfordNucleus', 0, 0, 0);
  const ruthUpperOrbitPoint = new THREE.Vector3(
    orbitConfigs[0].a * 0.72,
    orbitConfigs[0].b * 0.69,
    0,
  ).applyEuler(orbitConfigs[0].euler);
  createAnchor(
    stations.rutherford.atomPivot,
    'rutherfordElectron',
    Math.abs(ruthUpperOrbitPoint.x),
    Math.abs(ruthUpperOrbitPoint.y),
    ruthUpperOrbitPoint.z,
  );
  const ruthLowerOrbitPoint = new THREE.Vector3(
    orbitConfigs[1].a * 0.76,
    -orbitConfigs[1].b * 0.65,
    0,
  ).applyEuler(orbitConfigs[1].euler);
  createAnchor(
    stations.rutherford.atomPivot,
    'rutherfordOrbit',
    Math.abs(ruthLowerOrbitPoint.x),
    -Math.abs(ruthLowerOrbitPoint.y),
    ruthLowerOrbitPoint.z,
  );
  stations.rutherford.atomPivot.add(rutherfordGroup);

  // ============================================================================
  // 4. BOHR (1913)
  // ============================================================================
  const bohrGroup = new THREE.Group();
  const bohrPlaneGroup = new THREE.Group();
  bohrPlaneGroup.rotation.set(0.38, 0.14, 0);

  const bohrNucleusMat = redNucleusMat.clone();
  const bohrHaloMat = ruthHaloMat.clone();
  const bohrNucleusMesh = new THREE.Mesh(nucleusCoreGeo, bohrNucleusMat);
  bohrPlaneGroup.add(bohrNucleusMesh);

  const bohrHalo = new THREE.Sprite(bohrHaloMat);
  bohrHalo.scale.set(0.24, 0.24, 1);
  bohrPlaneGroup.add(bohrHalo);
  disposables.push(bohrNucleusMat, bohrHaloMat);

  const shellInnerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#2DD4BF'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shellOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38BDF8'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bohrElectronMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E0F2FE'),
    emissive: new THREE.Color('#22D3EE'),
    emissiveIntensity: 1.95,
    roughness: 0.15,
  });
  disposables.push(shellInnerMat, shellOuterMat, bohrElectronMat);

  const innerRadius = 0.185;
  const outerRadius = 0.34;
  const innerRingGeo = new THREE.TorusGeometry(innerRadius, 0.0068, 12, 72);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, shellInnerMat);
  bohrPlaneGroup.add(innerRingMesh);

  const outerRingGeo = new THREE.TorusGeometry(outerRadius, 0.0072, 12, 88);
  const outerRingMesh = new THREE.Mesh(outerRingGeo, shellOuterMat);
  bohrPlaneGroup.add(outerRingMesh);
  disposables.push(innerRingGeo, outerRingGeo);

  const bohrElectrons: BohrElectronEntry[] = [];
  for (let i = 0; i < 2; i++) {
    const eMesh = new THREE.Mesh(electronGeo, bohrElectronMat);
    bohrPlaneGroup.add(eMesh);
    bohrElectrons.push({
      mesh: eMesh,
      radius: innerRadius,
      speed: 1.6,
      phase: i * Math.PI,
    });
  }
  for (let i = 0; i < 6; i++) {
    const eMesh = new THREE.Mesh(electronGeo, bohrElectronMat);
    bohrPlaneGroup.add(eMesh);
    bohrElectrons.push({
      mesh: eMesh,
      radius: outerRadius,
      speed: -1.05,
      phase: (i * Math.PI * 2) / 6,
    });
  }

  createAnchor(bohrPlaneGroup, 'bohrNucleus', 0, 0, 0);
  createAnchor(
    bohrPlaneGroup,
    'bohrShellInner',
    -innerRadius * 0.85,
    -innerRadius * 0.52,
    0,
  );
  createAnchor(
    bohrPlaneGroup,
    'bohrElectron',
    outerRadius * 0.72,
    outerRadius * 0.69,
    0,
  );
  createAnchor(
    bohrPlaneGroup,
    'bohrShellOuter',
    outerRadius * 0.82,
    -outerRadius * 0.57,
    0,
  );

  bohrGroup.add(bohrPlaneGroup);
  stations.bohr.atomPivot.add(bohrGroup);

  // Initial pose at elapsed = 0 so initial frame & Box3 checks are consistent
  let currentHoveredId: ShelfAtomicModelId | null = null;
  let currentSelectedId: ShelfAtomicModelId | null = null;

  function syncStationStates(
    hoveredId: ShelfAtomicModelId | null,
    selectedId: ShelfAtomicModelId | null,
  ): boolean {
    let changed = false;
    (Object.keys(stations) as ShelfAtomicModelId[]).forEach((id) => {
      const st = stations[id];
      const nextState: 'idle' | 'hovered' | 'selected' =
        selectedId === id ? 'selected' : hoveredId === id ? 'hovered' : 'idle';
      if (st.oledState !== nextState) {
        st.oledState = nextState;
        st.oledController.update(st.milestone, nextState);
        st.oledMat.emissiveIntensity =
          nextState === 'selected' ? 1.32 : nextState === 'hovered' ? 1.22 : 1.08;
        changed = true;
      }
    });
    return changed;
  }

  function stepKinematics(
    elapsedSec: number,
    dt: number,
    selectedId: ShelfAtomicModelId | null,
    hoveredId: ShelfAtomicModelId | null,
  ) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    beamTex.offset.y = -(elapsedSec * 0.12) % 1;

    (Object.keys(stations) as ShelfAtomicModelId[]).forEach((id, idx) => {
      const st = stations[id];
      const isSelected = selectedId === id;
      const isHovered = hoveredId === id;
      const emphasized = isSelected || isHovered;

      st.atomPivot.position.y =
        HOLOGRAM_LOCAL_CENTER_Y + Math.sin(elapsedSec * 1.7 + idx * 0.9) * 0.02;
      const targetScale = isSelected
        ? ATOM_LOCAL_SCALE * 1.1
        : isHovered
          ? ATOM_LOCAL_SCALE * 1.05
          : ATOM_LOCAL_SCALE;
      const nextScale = THREE.MathUtils.damp(
        st.atomPivot.scale.x,
        targetScale,
        8,
        safeDt,
      );
      st.atomPivot.scale.setScalar(nextScale);

      const baseOpacity = isSelected ? 0.075 : isHovered ? 0.062 : 0.042;
      st.beamMat.opacity = baseOpacity + Math.sin(elapsedSec * 2.2 + idx) * 0.008;

      const cycle = (elapsedSec * 0.36 + idx * 0.22) % 1;
      const ringY = 0.26 + cycle * 1.04;
      const ringScale = 0.88 + cycle * 1.18;
      st.scanRing.position.y = ringY;
      st.scanRing.scale.set(ringScale, 1, ringScale);
      st.scanRingMat.opacity =
        Math.sin(cycle * Math.PI) * (emphasized ? 0.1 : 0.065);
      _beamColorScratch
        .set(st.milestone.accentHex)
        .lerp(_cyanMixScratch, 0.45);
      st.scanRingMat.color.copy(_beamColorScratch);
    });

    // 1. Dalton
    daltonSphere.rotation.y = elapsedSec * 0.45;
    daltonWire.rotation.y = -elapsedSec * 0.28;
    daltonWire.rotation.x = Math.sin(elapsedSec * 0.4) * 0.12;

    // 2. Thomson
    thomsonGroup.rotation.y = elapsedSec * 0.32;
    thomsonGroup.rotation.z = Math.sin(elapsedSec * 0.5) * 0.08;
    for (let i = 0; i < thomsonElectrons.length; i++) {
      const item = thomsonElectrons[i];
      const jitter = Math.sin(elapsedSec * 3.1 + item.phase) * 0.01;
      item.mesh.position.set(
        item.basePos.x + jitter,
        item.basePos.y + Math.cos(elapsedSec * 2.6 + item.phase) * 0.01,
        item.basePos.z,
      );
    }

    // 3. Rutherford
    ruthNucleusGroup.rotation.y = elapsedSec * 0.9;
    ruthNucleusGroup.rotation.x = elapsedSec * 0.55;
    rutherfordGroup.rotation.y = Math.sin(elapsedSec * 0.35) * 0.22;
    for (let i = 0; i < rutherfordOrbitEntries.length; i++) {
      const entry = rutherfordOrbitEntries[i];
      const t = elapsedSec * entry.speed + entry.phase;
      _v3
        .set(Math.cos(t) * entry.a, Math.sin(t) * entry.b, 0)
        .applyQuaternion(entry.quat);
      entry.mesh.position.copy(_v3);
    }

    // 4. Bohr
    bohrPlaneGroup.rotation.y = Math.sin(elapsedSec * 0.45) * 0.28;
    bohrNucleusMesh.rotation.y = elapsedSec * 0.8;
    for (let i = 0; i < bohrElectrons.length; i++) {
      const entry = bohrElectrons[i];
      const angle = elapsedSec * entry.speed + entry.phase;
      entry.mesh.position.set(
        Math.cos(angle) * entry.radius,
        Math.sin(angle) * entry.radius,
        0,
      );
    }
  }

  // Place electrons on their initial orbits at t=0 before returning
  stepKinematics(0, 0.016, null, null);
  root.updateMatrixWorld(true);

  return {
    group: root,
    hitProxies,
    interactiveMeshes,
    stationRoots,
    anchors,
    getStationWorldCenter(id, out) {
      const st = stations[id];
      if (!st) return false;
      st.atomPivot.updateMatrixWorld(true);
      st.atomPivot.getWorldPosition(out);
      return true;
    },
    getAnchorWorldPosition(anchorKey, out) {
      const anchor = anchors[anchorKey];
      if (!anchor) return false;
      anchor.updateMatrixWorld(true);
      anchor.getWorldPosition(out);
      return true;
    },
    setHoveredId(id) {
      if (currentHoveredId === id) return false;
      currentHoveredId = id;
      return syncStationStates(currentHoveredId, currentSelectedId);
    },
    setSelectedId(id) {
      if (currentSelectedId === id) return false;
      currentSelectedId = id;
      return syncStationStates(currentHoveredId, currentSelectedId);
    },
    update(elapsedSec, dt, selectedId, hoveredId) {
      currentSelectedId = selectedId;
      currentHoveredId = hoveredId;
      syncStationStates(hoveredId, selectedId);
      stepKinematics(elapsedSec, dt, selectedId, hoveredId);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
