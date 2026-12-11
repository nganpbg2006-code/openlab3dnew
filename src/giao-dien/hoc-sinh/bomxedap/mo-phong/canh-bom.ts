import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBrushedMetalRoughnessMap,
  createContactShadowTexture,
  createCylinderScaleTexture,
  createLabBenchTexture,
  createPressureDialTexture,
} from './van';
import { AirParticleSystem, PumpSceneGeometryConstants } from './hat';
import { P0_ATM, P_MAX_SAFE, SimulationState, clampPistonY } from './vat-ly';
import {
  TIRE_GROUND_PAD_Y,
  TIRE_INNER_SEAT_R,
  TIRE_RIM_RADIUS,
  TIRE_WALL_THICKNESS,
  computeTireProfileAtAngle,
  computeWheelCenterY,
  getInflationLabel,
} from './bien-dang-lop-xe';

export type CameraPresetId = 'front' | 'valves' | 'overview';

export interface ProjectedLabel {
  id: string;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  visible: boolean;
  tone?: 'default' | 'open' | 'closed' | 'accent';
}

export interface PumpSceneCallbacks {
  onDirectDragPiston: (targetY: number) => void;
  onDragStateChange: (isDragging: boolean) => void;
  onLabelsProjected: (labels: ProjectedLabel[]) => void;
  onWebGLContextLost: () => void;
}

const PUMP_X = -2.25;
const R_INNER = 1.0;
const R_OUTER = 1.15;
const CHAMBER_FLOOR_Y = 0.4;
const PISTON_MIN_UNDERSIDE_Y = 0.72;
const PISTON_STROKE_SPAN = 3.42; // underside goes from 0.72 to 4.14
const PISTON_THICKNESS = 0.24;
const TOP_CAP_Y = 4.62;
const PISTON_HOLE_LOCAL_X = -0.46;
const OUTLET_PORT_Y = 0.56;

const TIRE_CENTER_X = 2.65;
const TIRE_CENTER_Y = computeWheelCenterY(0, 0);
const TIRE_MAJOR_RADIUS = 1.38;
const TIRE_INNER_TUBE_R = 0.34;
const TIRE_VALVE_ANGLE = Math.PI * 1.15; // Bottom-left ~8 o'clock
const TIRE_TUBULAR_SEGS = 64;
const TIRE_RADIAL_SEGS = 18;
const TIRE_LUG_COUNT = 32;

// Pre-allocated zero-GC scratch math objects for deformable tire updates
const _lugMat = new THREE.Matrix4();
const _lugQuat = new THREE.Quaternion();
const _lugPos = new THREE.Vector3();
const _lugScale = new THREE.Vector3(1, 1, 1);
const _zAxis = new THREE.Vector3(0, 0, 1);

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  front: {
    pos: new THREE.Vector3(0.35, 3.05, 11.1),
    target: new THREE.Vector3(0.25, 2.55, 0),
  },
  valves: {
    pos: new THREE.Vector3(-1.35, 1.95, 5.15),
    target: new THREE.Vector3(-1.85, 1.55, 0),
  },
  overview: {
    pos: new THREE.Vector3(2.8, 4.45, 10.8),
    target: new THREE.Vector3(0.22, 2.45, 0),
  },
};

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

/**
 * Creates a clean 180-degree (or partial arc) hollow cylinder wall extruded vertically
 * so the +Z front side is cleanly sliced open for museum-grade cross-section inspection.
 */
function createCutawayBarrelGeometry(
  innerR: number,
  outerR: number,
  height: number,
  startAngle = 0,
  endAngle = Math.PI
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startAngle, endAngle, false);
  shape.lineTo(Math.cos(endAngle) * innerR, Math.sin(endAngle) * innerR);
  shape.absarc(0, 0, innerR, endAngle, startAngle, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 40,
  });
  // Rotate so 2D +Y maps to -Z (back half) and extrude +Z maps to +Y (upward)
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Creates the piston disc with an authentic through-hole cut out at x = PISTON_HOLE_LOCAL_X
 * sliced open cleanly at Z = 0 so the air passage and hinged flap valve are directly visible.
 */
function createCutawayPistonHeadGeometry(): THREE.ExtrudeGeometry {
  const r = R_INNER - 0.025;
  const holeX = PISTON_HOLE_LOCAL_X;
  const holeR = 0.21;

  // Build semicircular disc (back half +Y in 2D -> -Z in 3D) with semicircular notch cut at holeX
  const shape = new THREE.Shape();
  // Start at rightmost front edge (+r, 0), sweep back arc to (-r, 0)
  shape.absarc(0, 0, r, 0, Math.PI, false);
  // Move right along Z=0 cut line to left edge of air hole
  shape.lineTo(holeX - holeR, 0);
  // Arc around the back of the air passage hole (clockwise in 2D = curving into +Y/-Z)
  shape.absarc(holeX, 0, holeR, Math.PI, 0, true);
  // Continue along Z=0 cut line back to (+r, 0)
  shape.lineTo(r, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: PISTON_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 36,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Builds an indexed cutaway bicycle tire shell geometry whose vertices can be deformed
 * in-place as air pressure inflates the tire from flat/sagged to plump/round.
 */
function createDeformableTireShellGeometry(
  radialSegs: number,
  tubularSegs: number,
  isInnerWall: boolean
): THREE.BufferGeometry {
  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let uvIdx = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    for (let j = 0; j <= radialSegs; j++) {
      uvs[uvIdx++] = u;
      uvs[uvIdx++] = j / radialSegs;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);

      if (isInnerWall) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  updateDeformableTireShell(geo, radialSegs, tubularSegs, isInnerWall, 0, 0);
  return geo;
}

function updateDeformableTireShell(
  geo: THREE.BufferGeometry,
  radialSegs: number,
  tubularSegs: number,
  isInnerWall: boolean,
  inflation: number,
  pulse: number
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const normArr = normAttr.array as Float32Array;
  const nSign = isInnerWall ? -1 : 1;

  let vIdx = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const phi = (i / tubularSegs) * Math.PI * 2;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const slice = computeTireProfileAtAngle(phi, inflation, pulse);

    const radHalf = isInnerWall
      ? Math.max(0.035, slice.halfRadial - TIRE_WALL_THICKNESS)
      : slice.halfRadial;
    const depthZ = isInnerWall
      ? Math.max(0.055, slice.halfDepthZ - TIRE_WALL_THICKNESS)
      : slice.halfDepthZ;

    for (let j = 0; j <= radialSegs; j++) {
      // alpha in [PI, 2*PI] spans from inner bead (cosA = -1, z = 0) around back (-Z) to outer tread (cosA = +1, z = 0)
      const alpha = Math.PI + (j / radialSegs) * Math.PI;
      const cosA = Math.cos(alpha);
      const sinA = Math.sin(alpha);

      const curR = slice.rMid + cosA * radHalf;
      const x = cosPhi * curR;
      const y = sinPhi * curR;
      const z = sinA * depthZ;

      posArr[vIdx] = x;
      posArr[vIdx + 1] = y;
      posArr[vIdx + 2] = z;

      // Approximate smooth outward/inward normal for ellipsoidal cross-section
      const nr = cosA / Math.max(0.04, radHalf);
      const nz = sinA / Math.max(0.04, depthZ);
      const len = Math.hypot(nr, nz) || 1;
      const unR = (nr / len) * nSign;
      const unZ = (nz / len) * nSign;

      normArr[vIdx] = cosPhi * unR;
      normArr[vIdx + 1] = sinPhi * unR;
      normArr[vIdx + 2] = unZ;
      vIdx += 3;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
}

/**
 * Builds a deformable Z=0 cross-section rubber wall ribbon matching the exact outer tire contour.
 */
function createDeformableCutRingGeometry(tubularSegs: number): THREE.BufferGeometry {
  const vertCount = (tubularSegs + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < vertCount; i++) {
    normals[i * 3] = 0;
    normals[i * 3 + 1] = 0;
    normals[i * 3 + 2] = 1;
  }

  for (let i = 0; i < tubularSegs; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2 + 1;
    const d = (i + 1) * 2;
    indices.push(a, b, c, a, c, d);
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);

  updateDeformableCutRing(geo, tubularSegs, 0, 0);
  return geo;
}

function updateDeformableCutRing(
  geo: THREE.BufferGeometry,
  tubularSegs: number,
  inflation: number,
  pulse: number
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  let ptr = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const phi = (i / tubularSegs) * Math.PI * 2;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const slice = computeTireProfileAtAngle(phi, inflation, pulse);
    const rInnerEdge = Math.max(slice.rInner + 0.02, slice.rOuter - TIRE_WALL_THICKNESS);
    const rOuterEdge = slice.rOuter;

    arr[ptr++] = cosPhi * rInnerEdge;
    arr[ptr++] = sinPhi * rInnerEdge;
    arr[ptr++] = 0.004;

    arr[ptr++] = cosPhi * rOuterEdge;
    arr[ptr++] = sinPhi * rOuterEdge;
    arr[ptr++] = 0.004;
  }
  posAttr.needsUpdate = true;
}

/**
 * Creates a crisp 3D extruded arrow mesh used for the pink force/motion vector indicator.
 */
function createArrowGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, -0.52);
  shape.lineTo(0.08, -0.52);
  shape.lineTo(0.08, 0.14);
  shape.lineTo(0.24, 0.14);
  shape.lineTo(0, 0.56);
  shape.lineTo(-0.24, 0.14);
  shape.lineTo(-0.08, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export class BicyclePumpScene {
  private readonly container: HTMLElement;
  private readonly callbacks: PumpSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2();
  private readonly dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly dragHitPoint = new THREE.Vector3();
  private readonly projectVec = new THREE.Vector3();

  // Dynamic mechanical sub-groups
  private readonly pistonGroup = new THREE.Group();
  private readonly inletValvePivot = new THREE.Group();
  private readonly outletValvePivot = new THREE.Group();
  private readonly tireValveCore = new THREE.Group();
  private readonly gaugeNeedlePivot = new THREE.Group();
  private readonly forceArrowMesh: THREE.Mesh;
  private readonly tireGroup = new THREE.Group();
  private readonly axleCarrierGroup = new THREE.Group();
  private outerTireGeo!: THREE.BufferGeometry;
  private innerTireGeo!: THREE.BufferGeometry;
  private outerCutRingGeo!: THREE.BufferGeometry;
  private treadLugsMesh!: THREE.InstancedMesh;
  private tireLabelAnchor!: THREE.Object3D;
  private hoseMesh!: THREE.Mesh;
  private hoseCurve!: THREE.CatmullRomCurve3;
  private readonly tireInnerGlowMat: THREE.MeshStandardMaterial;
  private readonly handleHighlightMat: THREE.MeshStandardMaterial;
  private readonly chamberTintMesh: THREE.Mesh;
  private readonly chamberTintMat: THREE.MeshBasicMaterial;
  private readonly dragColliders: THREE.Object3D[] = [];
  private readonly particleSystem: AirParticleSystem;

  // Anchor points for 3D-to-DOM textbook labels
  private readonly labelAnchors: {
    id: string;
    object: THREE.Object3D;
    offset: THREE.Vector3;
  }[] = [];

  // Smooth animation state
  private inletValveAngle = 0;
  private outletValveAngle = 0;
  private gaugeNeedleAngle = 0;
  private arrowOpacity = 0;
  private arrowDirection = 1; // +1 up, -1 down
  private tireInflation = 0; // [0, 1] damped visual inflation
  private tirePulse = 0; // elastic subtle thump when air enters tire
  private lastDeformedInflation = -1;
  private lastDeformedPulse = -1;
  private lastHoseWheelY = -1;

  // Camera transition state
  private cameraTargetPos: THREE.Vector3 | null = null;
  private cameraTargetLook: THREE.Vector3 | null = null;

  // Dragging state
  private isDraggingHandle = false;
  private dragOffsetY = 0;
  private isHoveringHandle = false;
  private lastHoverCheck = 0;
  private labelsEnabled = true;

  // Latest physics snapshot for rendering
  private currentState: SimulationState;
  private onBeforeRenderStep: ((dt: number) => SimulationState) | null = null;

  // Render loop management
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private lastLabelEmit = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposables: { dispose: () => void }[] = [];

  constructor(
    container: HTMLElement,
    initialState: SimulationState,
    callbacks: PumpSceneCallbacks,
    onBeforeRenderStep: (dt: number) => SimulationState
  ) {
    this.container = container;
    this.currentState = initialState;
    this.callbacks = callbacks;
    this.onBeforeRenderStep = onBeforeRenderStep;
    this.isSoftwareGl = detectSoftwareWebGL();

    // 1. Renderer setup with Software WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Dark Studio Atmosphere
    this.scene = new THREE.Scene();
    const bgColor = new THREE.Color('#0b0f17');
    this.scene.background = bgColor;
    this.scene.fog = new THREE.Fog(bgColor, 18, 42);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls
    const aspect =
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.front.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.front.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 19.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minAzimuthAngle = -Math.PI * 0.48;
    this.controls.maxAzimuthAngle = Math.PI * 0.48;
    this.controls.addEventListener('start', () => {
      // Cancel scripted camera transition when user interacts manually
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
    });
    this.controls.update();

    // 4. Studio 3-Point Warm/Cool Lighting Rig (calibrated for dark studio contrast)
    const hemiLight = new THREE.HemisphereLight('#cbd5e1', '#1e293b', 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff7ed', 1.95);
    keyLight.position.set(6.5, 11.5, 8.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 7.5;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 1.25);
    rimLight.position.set(-7.5, 6.5, -6.5);
    this.scene.add(rimLight);

    // 5. Shared PBR Materials & Procedural Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const benchTex = createLabBenchTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();
    const dialTex = createPressureDialTexture(maxAniso);
    const scaleTex = createCylinderScaleTexture(maxAniso);
    const brushedRoughness = createBrushedMetalRoughnessMap();
    this.disposables.push(
      benchTex,
      contactShadowTex,
      dialTex,
      scaleTex,
      brushedRoughness
    );

    const darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: '#2c384d',
      roughness: 0.44,
      metalness: 0.52,
    });
    const machinedAluminumMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.28,
      metalness: 0.82,
      roughnessMap: brushedRoughness,
    });
    const cutawaySectionMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.4,
      metalness: 0.65,
    });
    const chromeSteelMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.14,
      metalness: 0.94,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e5a934',
      roughness: 0.25,
      metalness: 0.88,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: '#2d3544',
      roughness: 0.78,
      metalness: 0.08,
    });
    const rubberCutMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.72,
      metalness: 0.1,
    });
    const valveFlapMat = new THREE.MeshStandardMaterial({
      color: '#6366f1', // Bright indigo for crisp legibility on dark studio backdrop
      roughness: 0.34,
      metalness: 0.2,
    });
    const glassOuterMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      metalness: 0.02,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.14 : 0.16,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    this.handleHighlightMat = new THREE.MeshStandardMaterial({
      color: '#273449',
      roughness: 0.54,
      metalness: 0.22,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.05,
    });
    this.tireInnerGlowMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.72,
      metalness: 0.06,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.08,
    });
    this.chamberTintMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.disposables.push(
      darkAnodizedMat,
      machinedAluminumMat,
      cutawaySectionMat,
      chromeSteelMat,
      brassMat,
      rubberMat,
      rubberCutMat,
      valveFlapMat,
      glassOuterMat,
      this.handleHighlightMat,
      this.tireInnerGlowMat,
      this.chamberTintMat
    );

    // 6. Build Lab Workbench & Contact Shadows
    this.buildWorkbench(benchTex, contactShadowTex);

    // 7. Build Pump Housing (Cutaway Cylinder + Base + Top Cap + Ruler)
    this.buildPumpHousing(
      darkAnodizedMat,
      machinedAluminumMat,
      cutawaySectionMat,
      brassMat,
      rubberMat,
      glassOuterMat,
      scaleTex
    );

    // Subtle interior compression pressure tint column
    const tintGeo = new THREE.CylinderGeometry(
      R_INNER - 0.04,
      R_INNER - 0.04,
      1.0,
      28,
      1,
      true,
      Math.PI * 0.5,
      Math.PI
    );
    this.chamberTintMesh = new THREE.Mesh(tintGeo, this.chamberTintMat);
    this.chamberTintMesh.position.set(PUMP_X, CHAMBER_FLOOR_Y + 0.5, 0);
    this.scene.add(this.chamberTintMesh);
    this.disposables.push(tintGeo);

    // 8. Build Interactive Piston Assembly + Hinged Inlet Valve
    this.buildPistonAssembly(
      machinedAluminumMat,
      chromeSteelMat,
      brassMat,
      rubberMat,
      valveFlapMat
    );

    // 9. Build Outlet Port + Hinged Outlet Valve + Hose + 3D Analog Gauge
    const hoseCurve = this.buildOutletAndHoseAssembly(
      machinedAluminumMat,
      brassMat,
      darkAnodizedMat,
      valveFlapMat,
      glassOuterMat,
      dialTex
    );

    // 10. Build Cutaway Bicycle Tire & Rim + Tire Valve Stem + Stand
    this.buildTireAssembly(
      darkAnodizedMat,
      machinedAluminumMat,
      chromeSteelMat,
      brassMat,
      rubberMat,
      rubberCutMat
    );

    // 11. Build Pink 3D Force/Motion Arrow (matching Screenshot 1)
    const arrowGeo = createArrowGeometry();
    const arrowMat = new THREE.MeshStandardMaterial({
      color: '#ec4899',
      roughness: 0.32,
      metalness: 0.1,
      transparent: true,
      opacity: 0,
      emissive: new THREE.Color('#db2777'),
      emissiveIntensity: 0.2,
    });
    this.forceArrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
    this.forceArrowMesh.position.set(PUMP_X - 1.55, 3.8, 0.25);
    this.scene.add(this.forceArrowMesh);
    this.disposables.push(arrowGeo, arrowMat);

    // 12. Build Instanced Air Particle System
    const particleCfg: PumpSceneGeometryConstants = {
      pumpX: PUMP_X,
      cylinderInnerRadius: R_INNER,
      chamberFloorY: CHAMBER_FLOOR_Y,
      pistonMinUndersideY: PISTON_MIN_UNDERSIDE_Y,
      pistonStrokeSpan: PISTON_STROKE_SPAN,
      topCapY: TOP_CAP_Y,
      topVentLocalX: PISTON_HOLE_LOCAL_X,
      pistonHoleLocalX: PISTON_HOLE_LOCAL_X,
      outletPortY: OUTLET_PORT_Y,
      hoseCurve,
      tireCenterX: TIRE_CENTER_X,
      tireCenterY: TIRE_CENTER_Y,
      tireMajorRadius: TIRE_MAJOR_RADIUS,
      tireInnerTubeRadius: TIRE_INNER_TUBE_R,
      tireValveAngle: TIRE_VALVE_ANGLE,
    };
    this.particleSystem = new AirParticleSystem(particleCfg);
    this.scene.add(this.particleSystem.mesh);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Apply initial visual transforms
    this.syncVisualsFromState(this.currentState, 0.016);

    // Attach DOM pointer, resize, and context-loss listeners
    this.bindEvents();

    // Start paced render loop
    this.startLoop();
  }

  private buildWorkbench(
    benchTex: THREE.CanvasTexture,
    contactShadowTex: THREE.CanvasTexture
  ): void {
    const benchGeo = new THREE.BoxGeometry(28, 0.36, 18);
    const benchMat = new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.82,
      metalness: 0.04,
    });
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(0.3, -0.18, 0);
    bench.receiveShadow = !this.isSoftwareGl;
    this.scene.add(bench);
    this.disposables.push(benchGeo, benchMat);

    // Radial contact shadow decals (slightly above Y=0 to prevent Z-fighting)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const shadowGeo = new THREE.PlaneGeometry(4.2, 3.2);
    const pumpShadow = new THREE.Mesh(shadowGeo, shadowMat);
    pumpShadow.rotation.x = -Math.PI / 2;
    pumpShadow.position.set(PUMP_X, 0.008, 0);
    this.scene.add(pumpShadow);

    const tireShadowGeo = new THREE.PlaneGeometry(4.4, 2.8);
    const tireShadow = new THREE.Mesh(tireShadowGeo, shadowMat);
    tireShadow.rotation.x = -Math.PI / 2;
    tireShadow.position.set(TIRE_CENTER_X, 0.008, 0);
    this.scene.add(tireShadow);

    this.disposables.push(shadowMat, shadowGeo, tireShadowGeo);
  }

  private buildPumpHousing(
    darkMat: THREE.MeshStandardMaterial,
    aluminumMat: THREE.MeshStandardMaterial,
    cutawayMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    rubberMat: THREE.MeshStandardMaterial,
    glassOuterMat: THREE.MeshPhysicalMaterial,
    scaleTex: THREE.CanvasTexture
  ): void {
    const housing = new THREE.Group();
    housing.position.set(PUMP_X, 0, 0);
    this.scene.add(housing);

    // 1. Footplate & Base Pedestal (grounded flush at Y=0)
    const footGeo = new THREE.BoxGeometry(3.15, 0.14, 1.85);
    const footplate = new THREE.Mesh(footGeo, darkMat);
    footplate.position.set(0, 0.07, 0);
    footplate.castShadow = !this.isSoftwareGl;
    footplate.receiveShadow = !this.isSoftwareGl;
    housing.add(footplate);

    // Rubber footpad strips on left & right wings
    const padGeo = new THREE.BoxGeometry(0.62, 0.04, 1.45);
    [-1.12, 1.12].forEach((xPos) => {
      const pad = new THREE.Mesh(padGeo, rubberMat);
      pad.position.set(xPos, 0.15, 0);
      housing.add(pad);
    });

    // Machined cylindrical base pedestal (Y = 0.14 to 0.40 -> top is CHAMBER_FLOOR_Y)
    const baseCollarGeo = new THREE.CylinderGeometry(
      R_OUTER + 0.14,
      R_OUTER + 0.22,
      CHAMBER_FLOOR_Y - 0.14,
      40
    );
    const baseCollar = new THREE.Mesh(baseCollarGeo, aluminumMat);
    baseCollar.position.set(0, 0.14 + (CHAMBER_FLOOR_Y - 0.14) / 2, 0);
    baseCollar.castShadow = !this.isSoftwareGl;
    baseCollar.receiveShadow = !this.isSoftwareGl;
    housing.add(baseCollar);

    // 2. Lower barrel ring at outlet port level (arc from 0.36 rad to PI so right exit port is cleanly open!)
    const portLevelHeight = 0.34;
    const lowerWallGeo = createCutawayBarrelGeometry(
      R_INNER,
      R_OUTER,
      portLevelHeight,
      0.34,
      Math.PI
    );
    const lowerWall = new THREE.Mesh(lowerWallGeo, [aluminumMat, cutawayMat]);
    lowerWall.position.set(0, CHAMBER_FLOOR_Y, 0);
    lowerWall.castShadow = !this.isSoftwareGl;
    lowerWall.receiveShadow = !this.isSoftwareGl;
    housing.add(lowerWall);

    // 3. Main upper 180-degree cutaway cylinder barrel (from Y = 0.74 to TOP_CAP_Y)
    const upperBarrelY = CHAMBER_FLOOR_Y + portLevelHeight;
    const upperBarrelH = TOP_CAP_Y - upperBarrelY;
    const upperWallGeo = createCutawayBarrelGeometry(
      R_INNER,
      R_OUTER,
      upperBarrelH,
      0,
      Math.PI
    );
    const upperWall = new THREE.Mesh(upperWallGeo, [aluminumMat, cutawayMat]);
    upperWall.position.set(0, upperBarrelY, 0);
    upperWall.castShadow = !this.isSoftwareGl;
    upperWall.receiveShadow = !this.isSoftwareGl;
    housing.add(upperWall);

    // 4. Subtle transparent glass front half shell so the cylindrical form reads cleanly without blocking interior
    const frontGlassGeo = new THREE.CylinderGeometry(
      R_OUTER - 0.01,
      R_OUTER - 0.01,
      TOP_CAP_Y - CHAMBER_FLOOR_Y,
      36,
      1,
      true,
      -Math.PI * 0.5,
      Math.PI
    );
    const frontGlass = new THREE.Mesh(frontGlassGeo, glassOuterMat);
    frontGlass.position.set(
      0,
      CHAMBER_FLOOR_Y + (TOP_CAP_Y - CHAMBER_FLOOR_Y) / 2,
      0
    );
    frontGlass.renderOrder = 5;
    housing.add(frontGlass);

    // 5. Cutaway Top Cap with Air Intake Vent Hole on left side (x = PISTON_HOLE_LOCAL_X)
    const capShape = new THREE.Shape();
    capShape.absarc(0, 0, R_OUTER + 0.08, 0, Math.PI, false);
    capShape.lineTo(PISTON_HOLE_LOCAL_X - 0.2, 0);
    capShape.absarc(PISTON_HOLE_LOCAL_X, 0, 0.2, Math.PI, 0, true);
    capShape.lineTo(-0.18, 0);
    capShape.absarc(0, 0, 0.18, Math.PI, 0, true);
    capShape.lineTo(R_OUTER + 0.08, 0);
    capShape.closePath();

    const capGeo = new THREE.ExtrudeGeometry(capShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 36,
    });
    capGeo.rotateX(-Math.PI / 2);
    const topCap = new THREE.Mesh(capGeo, darkMat);
    topCap.position.set(0, TOP_CAP_Y, 0);
    topCap.castShadow = !this.isSoftwareGl;
    housing.add(topCap);

    // Brass rod guide bushing at center of top cap
    const bushingGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.28, 24);
    const bushing = new THREE.Mesh(bushingGeo, brassMat);
    bushing.position.set(0, TOP_CAP_Y + 0.14, -0.02);
    housing.add(bushing);

    // Brass collar ring highlighting the top air intake vent
    const ventRingGeo = new THREE.TorusGeometry(0.21, 0.032, 10, 24, Math.PI);
    const ventRing = new THREE.Mesh(ventRingGeo, brassMat);
    ventRing.rotation.x = -Math.PI / 2;
    ventRing.position.set(PISTON_HOLE_LOCAL_X, TOP_CAP_Y + 0.23, 0);
    housing.add(ventRing);

    // Instanced mounting bolts around base collar
    const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 6);
    const bolts = new THREE.InstancedMesh(boltGeo, brassMat, 8);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m.makeTranslation(
        Math.cos(a) * (R_OUTER + 0.08),
        CHAMBER_FLOOR_Y + 0.01,
        Math.sin(a) * (R_OUTER + 0.08)
      );
      bolts.setMatrixAt(i, m);
    }
    bolts.instanceMatrix.needsUpdate = true;
    housing.add(bolts);

    // Etched volume ruler along left inner back wall
    const rulerMat = new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const rulerGeo = new THREE.PlaneGeometry(0.75, PISTON_STROKE_SPAN + 0.4);
    const rulerMesh = new THREE.Mesh(rulerGeo, rulerMat);
    rulerMesh.position.set(-0.56, CHAMBER_FLOOR_Y + 2.0, -0.84);
    rulerMesh.rotation.y = 0.25;
    housing.add(rulerMesh);

    // Chamber anchor for 3D label
    const chamberAnchor = new THREE.Object3D();
    chamberAnchor.position.set(0.35, CHAMBER_FLOOR_Y + 1.05, 0.15);
    housing.add(chamberAnchor);
    this.labelAnchors.push({
      id: 'chamber',
      object: chamberAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    this.disposables.push(
      footGeo,
      padGeo,
      baseCollarGeo,
      lowerWallGeo,
      upperWallGeo,
      frontGlassGeo,
      capGeo,
      bushingGeo,
      ventRingGeo,
      boltGeo,
      rulerMat,
      rulerGeo
    );
  }

  private buildPistonAssembly(
    aluminumMat: THREE.MeshStandardMaterial,
    chromeMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    rubberMat: THREE.MeshStandardMaterial,
    valveFlapMat: THREE.MeshStandardMaterial
  ): void {
    this.pistonGroup.position.set(PUMP_X, PISTON_MIN_UNDERSIDE_Y, 0);
    this.scene.add(this.pistonGroup);

    // 1. Cutaway Piston Head with real left air passage hole
    const headGeo = createCutawayPistonHeadGeometry();
    const headMesh = new THREE.Mesh(headGeo, aluminumMat);
    headMesh.castShadow = !this.isSoftwareGl;
    headMesh.receiveShadow = !this.isSoftwareGl;
    this.pistonGroup.add(headMesh);

    // Rubber O-ring gasket around the back rim of the piston disc
    const oringGeo = new THREE.TorusGeometry(
      R_INNER - 0.025,
      0.042,
      12,
      36,
      Math.PI
    );
    const oring = new THREE.Mesh(oringGeo, rubberMat);
    oring.rotation.x = -Math.PI / 2;
    oring.position.set(0, PISTON_THICKNESS * 0.5, 0);
    this.pistonGroup.add(oring);

    // 2. Hinged Inlet Valve Flap mounted underneath the left air passage hole
    // Hinge sits at right edge of hole (x = PISTON_HOLE_LOCAL_X + 0.22) so flap extends in -X and swings DOWNWARD (+Z rotation)
    this.inletValvePivot.position.set(PISTON_HOLE_LOCAL_X + 0.22, -0.018, -0.04);
    this.pistonGroup.add(this.inletValvePivot);

    const hingePinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.44, 12);
    hingePinGeo.rotateX(Math.PI / 2);
    const inletHinge = new THREE.Mesh(hingePinGeo, brassMat);
    this.inletValvePivot.add(inletHinge);

    const inletFlapGeo = new THREE.BoxGeometry(0.48, 0.045, 0.42);
    const inletFlap = new THREE.Mesh(inletFlapGeo, valveFlapMat);
    // Offset so right edge sits on hinge pivot (0, 0, 0) and body covers the hole to the left
    inletFlap.position.set(-0.24, -0.022, -0.14);
    inletFlap.castShadow = !this.isSoftwareGl;
    this.inletValvePivot.add(inletFlap);

    // 3. Chrome Piston Rod extending upward through top cap
    const rodHeight = 4.45;
    const rodGeo = new THREE.CylinderGeometry(0.11, 0.11, rodHeight, 24);
    const rod = new THREE.Mesh(rodGeo, chromeMat);
    rod.position.set(0, PISTON_THICKNESS + rodHeight / 2, -0.02);
    rod.castShadow = !this.isSoftwareGl;
    this.pistonGroup.add(rod);

    // 4. Ergonomic T-Handle Bar at top of rod (draggable!)
    const handleY = PISTON_THICKNESS + rodHeight;
    const handleGroup = new THREE.Group();
    handleGroup.position.set(0, handleY, -0.02);
    this.pistonGroup.add(handleGroup);

    // Center collar boss
    const bossGeo = new THREE.CylinderGeometry(0.22, 0.2, 0.34, 24);
    const boss = new THREE.Mesh(bossGeo, aluminumMat);
    boss.castShadow = !this.isSoftwareGl;
    handleGroup.add(boss);

    // Horizontal steel bar
    const barGeo = new THREE.CylinderGeometry(0.12, 0.12, 2.35, 24);
    barGeo.rotateZ(Math.PI / 2);
    const bar = new THREE.Mesh(barGeo, chromeMat);
    bar.position.set(0, 0.08, 0);
    bar.castShadow = !this.isSoftwareGl;
    handleGroup.add(bar);

    // Left & Right knurled grip sleeves (highlighted on hover/drag)
    const gripGeo = new THREE.CylinderGeometry(0.175, 0.165, 0.92, 24);
    gripGeo.rotateZ(Math.PI / 2);
    [-0.78, 0.78].forEach((xOff) => {
      const grip = new THREE.Mesh(gripGeo, this.handleHighlightMat);
      grip.position.set(xOff, 0.08, 0);
      grip.castShadow = !this.isSoftwareGl;
      handleGroup.add(grip);

      // End cap accent ring
      const capGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(xOff + Math.sign(xOff) * 0.47, 0.08, 0);
      handleGroup.add(cap);
      this.disposables.push(capGeo);
    });

    // Invisible generous hit-box collider covering handle + rod + piston head for effortless dragging
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const handleProxyGeo = new THREE.BoxGeometry(2.85, 0.95, 0.95);
    const handleProxy = new THREE.Mesh(handleProxyGeo, proxyMat);
    handleProxy.position.set(0, handleY + 0.08, 0);
    handleProxy.layers.set(1);
    this.pistonGroup.add(handleProxy);
    this.dragColliders.push(handleProxy);

    const headProxyGeo = new THREE.BoxGeometry(2.0, 0.8, 1.2);
    const headProxy = new THREE.Mesh(headProxyGeo, proxyMat);
    headProxy.position.set(0, 0.15, 0);
    headProxy.layers.set(1);
    this.pistonGroup.add(headProxy);
    this.dragColliders.push(headProxy);

    // 3D Label anchors for Piston & Inlet Valve
    const pistonAnchor = new THREE.Object3D();
    pistonAnchor.position.set(0.62, 0.16, 0.1);
    this.pistonGroup.add(pistonAnchor);
    this.labelAnchors.push({
      id: 'piston',
      object: pistonAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    const inletAnchor = new THREE.Object3D();
    inletAnchor.position.set(PISTON_HOLE_LOCAL_X - 0.15, -0.18, 0.12);
    this.pistonGroup.add(inletAnchor);
    this.labelAnchors.push({
      id: 'inlet_valve',
      object: inletAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    this.disposables.push(
      headGeo,
      oringGeo,
      hingePinGeo,
      inletFlapGeo,
      rodGeo,
      bossGeo,
      barGeo,
      gripGeo,
      proxyMat,
      handleProxyGeo,
      headProxyGeo
    );
  }

  private buildOutletAndHoseAssembly(
    aluminumMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    darkMat: THREE.MeshStandardMaterial,
    valveFlapMat: THREE.MeshStandardMaterial,
    glassOuterMat: THREE.MeshPhysicalMaterial,
    dialTex: THREE.CanvasTexture
  ): THREE.CatmullRomCurve3 {
    const portStartX = PUMP_X + R_INNER - 0.04;
    const portEndX = portStartX + 0.96;

    // 1. Cutaway Brass Outlet Nozzle (back half open toward +Z so OutletValveFlap is completely visible!)
    const pipeLen = portEndX - portStartX;
    const outerHalfGeo = new THREE.CylinderGeometry(
      0.23,
      0.23,
      pipeLen,
      24,
      1,
      true,
      Math.PI * 0.5,
      Math.PI
    );
    outerHalfGeo.rotateZ(-Math.PI / 2);
    const outerHalf = new THREE.Mesh(outerHalfGeo, brassMat);
    outerHalf.position.set(portStartX + pipeLen / 2, OUTLET_PORT_Y, 0);
    outerHalf.material.side = THREE.DoubleSide;
    this.scene.add(outerHalf);

    // Front glass cover over outlet port
    const portGlassGeo = new THREE.CylinderGeometry(
      0.235,
      0.235,
      pipeLen,
      20,
      1,
      true,
      -Math.PI * 0.5,
      Math.PI
    );
    portGlassGeo.rotateZ(-Math.PI / 2);
    const portGlass = new THREE.Mesh(portGlassGeo, glassOuterMat);
    portGlass.position.set(portStartX + pipeLen / 2, OUTLET_PORT_Y, 0);
    portGlass.renderOrder = 5;
    this.scene.add(portGlass);

    // Brass compression collar where hose joins outlet port
    const collarGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 20);
    collarGeo.rotateZ(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(portEndX, OUTLET_PORT_Y, 0);
    this.scene.add(collar);

    // 2. Hinged Outlet Valve Flap at cylinder exit (hinge at top edge, hangs down, swings RIGHT +X when open!)
    this.outletValvePivot.position.set(portStartX + 0.08, OUTLET_PORT_Y + 0.18, -0.02);
    this.scene.add(this.outletValvePivot);

    const outHingeGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 12);
    outHingeGeo.rotateX(Math.PI / 2);
    const outHinge = new THREE.Mesh(outHingeGeo, brassMat);
    this.outletValvePivot.add(outHinge);

    const outFlapGeo = new THREE.BoxGeometry(0.045, 0.35, 0.32);
    const outFlap = new THREE.Mesh(outFlapGeo, valveFlapMat);
    outFlap.position.set(0.02, -0.175, -0.08);
    outFlap.castShadow = !this.isSoftwareGl;
    this.outletValvePivot.add(outFlap);

    const outletAnchor = new THREE.Object3D();
    outletAnchor.position.set(portStartX + 0.24, OUTLET_PORT_Y - 0.24, 0.15);
    this.scene.add(outletAnchor);
    this.labelAnchors.push({
      id: 'outlet_valve',
      object: outletAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    // 3. Flexible Sight-Hose Curve from Outlet Port -> Gauge T-Junction -> Tire Valve Stem
    const valveWorldX =
      TIRE_CENTER_X + Math.cos(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R - 0.02);
    const valveWorldY =
      TIRE_CENTER_Y + Math.sin(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R - 0.02);
    const valveInnerX =
      TIRE_CENTER_X + Math.cos(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R + 0.16);
    const valveInnerY =
      TIRE_CENTER_Y + Math.sin(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R + 0.16);

    const gaugeJunctionX = 0.22;
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(portStartX + 0.12, OUTLET_PORT_Y, -0.04),
      new THREE.Vector3(portEndX + 0.08, OUTLET_PORT_Y, -0.04),
      new THREE.Vector3(gaugeJunctionX, OUTLET_PORT_Y, -0.04),
      new THREE.Vector3(0.95, 0.62, -0.04),
      new THREE.Vector3(valveWorldX - 0.18, valveWorldY - 0.1, -0.04),
      new THREE.Vector3(valveInnerX, valveInnerY, -0.04),
    ]);
    this.hoseCurve = hoseCurve;

    // Transparent sight-hose wall so air stream particles are visible traveling to the tire
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 36, 0.135, 14, false);
    const hoseMat = new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.34 : 0.36,
      depthWrite: false,
    });
    const hoseMesh = new THREE.Mesh(hoseGeo, hoseMat);
    hoseMesh.renderOrder = 4;
    this.hoseMesh = hoseMesh;
    this.scene.add(hoseMesh);

    // 4. Physical 3D Analog Pressure Gauge mounted on T-junction at X = gaugeJunctionX
    const gaugeGroup = new THREE.Group();
    gaugeGroup.position.set(gaugeJunctionX, OUTLET_PORT_Y, -0.04);
    this.scene.add(gaugeGroup);

    // Brass T-block + support pedestal down to workbench
    const teeGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.44, 18);
    teeGeo.rotateZ(Math.PI / 2);
    const tee = new THREE.Mesh(teeGeo, brassMat);
    gaugeGroup.add(tee);

    const standStemGeo = new THREE.CylinderGeometry(0.11, 0.16, OUTLET_PORT_Y, 18);
    const standStem = new THREE.Mesh(standStemGeo, darkMat);
    standStem.position.set(0, -OUTLET_PORT_Y / 2, 0);
    gaugeGroup.add(standStem);

    const riserGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.78, 16);
    const riser = new THREE.Mesh(riserGeo, brassMat);
    riser.position.set(0, 0.42, 0);
    gaugeGroup.add(riser);

    // Gauge circular casing (center at local Y = 1.24)
    const dialY = 1.24;
    const caseGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.24, 36);
    caseGeo.rotateX(Math.PI / 2);
    const gaugeCase = new THREE.Mesh(caseGeo, darkMat);
    gaugeCase.position.set(0, dialY, -0.02);
    gaugeCase.castShadow = !this.isSoftwareGl;
    gaugeGroup.add(gaugeCase);

    // Brass bezel ring
    const bezelGeo = new THREE.TorusGeometry(0.55, 0.048, 12, 36);
    const bezel = new THREE.Mesh(bezelGeo, brassMat);
    bezel.position.set(0, dialY, 0.095);
    gaugeGroup.add(bezel);

    // Procedural dial face
    const faceGeo = new THREE.CircleGeometry(0.51, 36);
    const faceMat = new THREE.MeshStandardMaterial({
      map: dialTex,
      roughness: 0.45,
      metalness: 0.02,
    });
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, dialY, 0.105);
    gaugeGroup.add(face);

    // Rotating 3D Needle
    this.gaugeNeedlePivot.position.set(0, dialY, 0.125);
    gaugeGroup.add(this.gaugeNeedlePivot);

    const needleGeo = new THREE.BoxGeometry(0.38, 0.036, 0.018);
    const needleMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.3,
      metalness: 0.2,
    });
    const needle = new THREE.Mesh(needleGeo, needleMat);
    needle.position.set(0.14, 0, 0);
    this.gaugeNeedlePivot.add(needle);

    const hubCapGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16);
    hubCapGeo.rotateX(Math.PI / 2);
    const hubCap = new THREE.Mesh(hubCapGeo, aluminumMat);
    this.gaugeNeedlePivot.add(hubCap);

    // Clean glass lens over dial
    const lensGeo = new THREE.CircleGeometry(0.515, 32);
    const lens = new THREE.Mesh(lensGeo, glassOuterMat);
    lens.position.set(0, dialY, 0.145);
    lens.renderOrder = 6;
    gaugeGroup.add(lens);

    this.disposables.push(
      outerHalfGeo,
      portGlassGeo,
      collarGeo,
      outHingeGeo,
      outFlapGeo,
      hoseGeo,
      hoseMat,
      teeGeo,
      standStemGeo,
      riserGeo,
      caseGeo,
      bezelGeo,
      faceGeo,
      faceMat,
      needleGeo,
      needleMat,
      hubCapGeo,
      lensGeo
    );

    return hoseCurve;
  }

  private buildTireAssembly(
    darkMat: THREE.MeshStandardMaterial,
    aluminumMat: THREE.MeshStandardMaterial,
    chromeMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    rubberMat: THREE.MeshStandardMaterial,
    rubberCutMat: THREE.MeshStandardMaterial
  ): void {
    // 1. Grounded Laboratory Contact Pad & Vertical Guide-Rail Stand (flush at Y = 0)
    const standGroup = new THREE.Group();
    standGroup.position.set(TIRE_CENTER_X, 0, 0);
    this.scene.add(standGroup);

    // Wide dark base plate + tactile rubber ground contact pad (top at Y = TIRE_GROUND_PAD_Y = 0.16)
    const standBaseGeo = new THREE.BoxGeometry(2.85, 0.12, 1.65);
    const standBase = new THREE.Mesh(standBaseGeo, darkMat);
    standBase.position.set(0, 0.06, 0);
    standBase.castShadow = !this.isSoftwareGl;
    standBase.receiveShadow = !this.isSoftwareGl;
    standGroup.add(standBase);

    const contactPadGeo = new THREE.BoxGeometry(2.1, 0.04, 1.08);
    const contactPad = new THREE.Mesh(contactPadGeo, rubberCutMat);
    contactPad.position.set(0, TIRE_GROUND_PAD_Y - 0.02, -0.14);
    contactPad.receiveShadow = !this.isSoftwareGl;
    standGroup.add(contactPad);

    // Rear vertical guide-rail column (tall enough to guide the lifting hub from flat to full!)
    const railHeight = 2.45;
    const postGeo = new THREE.BoxGeometry(0.28, railHeight, 0.22);
    const post = new THREE.Mesh(postGeo, darkMat);
    post.position.set(0, 0.12 + railHeight / 2, -0.66);
    post.castShadow = !this.isSoftwareGl;
    standGroup.add(post);

    // Twin chrome linear guide rods on the front face of the rear column
    const railRodGeo = new THREE.CylinderGeometry(0.028, 0.028, railHeight - 0.2, 12);
    [-0.08, 0.08].forEach((xOff) => {
      const rod = new THREE.Mesh(railRodGeo, chromeMat);
      rod.position.set(xOff, 0.12 + railHeight / 2, -0.54);
      standGroup.add(rod);
    });

    // Reference height markers on guide column (flat axle height vs fully inflated axle height)
    const tickGeo = new THREE.BoxGeometry(0.56, 0.032, 0.04);
    const flatTickMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const fullTickMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
    const flatTick = new THREE.Mesh(tickGeo, flatTickMat);
    flatTick.position.set(0, computeWheelCenterY(0, 0), -0.54);
    standGroup.add(flatTick);

    const fullTick = new THREE.Mesh(tickGeo, fullTickMat);
    fullTick.position.set(0, computeWheelCenterY(1, 0), -0.54);
    standGroup.add(fullTick);
    this.disposables.push(tickGeo, flatTickMat, fullTickMat);

    // Sliding brass axle carriage that glides up/down as the tire inflates & lifts the wheel!
    this.axleCarrierGroup.position.set(0, TIRE_CENTER_Y, 0);
    standGroup.add(this.axleCarrierGroup);

    const carriageGeo = new THREE.BoxGeometry(0.36, 0.28, 0.24);
    const carriage = new THREE.Mesh(carriageGeo, brassMat);
    carriage.position.set(0, 0, -0.54);
    this.axleCarrierGroup.add(carriage);

    const axleArmGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.46, 18);
    axleArmGeo.rotateX(Math.PI / 2);
    const axleArm = new THREE.Mesh(axleArmGeo, aluminumMat);
    axleArm.position.set(0, 0, -0.34);
    this.axleCarrierGroup.add(axleArm);

    // 2. Cutaway Bicycle Wheel & Real-Time Deformable Tire Group
    this.tireGroup.position.set(TIRE_CENTER_X, TIRE_CENTER_Y, 0);
    this.scene.add(this.tireGroup);

    // Outer thick black rubber tire shell (deforms smoothly from flat/sagged -> plump/round!)
    this.outerTireGeo = createDeformableTireShellGeometry(
      TIRE_RADIAL_SEGS,
      TIRE_TUBULAR_SEGS,
      false
    );
    const outerTire = new THREE.Mesh(this.outerTireGeo, rubberMat);
    outerTire.castShadow = !this.isSoftwareGl;
    outerTire.receiveShadow = !this.isSoftwareGl;
    this.tireGroup.add(outerTire);

    // Inner pressurized chamber liner (expands visibly as tire fills!)
    this.innerTireGeo = createDeformableTireShellGeometry(
      TIRE_RADIAL_SEGS,
      TIRE_TUBULAR_SEGS,
      true
    );
    const innerTire = new THREE.Mesh(this.innerTireGeo, this.tireInnerGlowMat);
    this.tireGroup.add(innerTire);

    // Dynamic Z=0 outer cutaway rubber wall cross-section (tracks outer tire profile with zero gap)
    this.outerCutRingGeo = createDeformableCutRingGeometry(TIRE_TUBULAR_SEGS);
    const outerCutRing = new THREE.Mesh(this.outerCutRingGeo, rubberCutMat);
    this.tireGroup.add(outerCutRing);

    // Inner bead ring seated snugly against the fixed aluminum bicycle rim
    const innerCutRingGeo = new THREE.RingGeometry(
      TIRE_INNER_SEAT_R - 0.02,
      TIRE_INNER_SEAT_R + 0.055,
      TIRE_TUBULAR_SEGS
    );
    const innerCutRing = new THREE.Mesh(innerCutRingGeo, rubberCutMat);
    innerCutRing.position.z = 0.004;
    this.tireGroup.add(innerCutRing);

    // 32 Sculpted Rubber Tread Lugs around the outer perimeter (update dynamically with tire swell!)
    const lugGeo = new THREE.BoxGeometry(0.145, 0.075, 0.28);
    this.treadLugsMesh = new THREE.InstancedMesh(
      lugGeo,
      rubberMat,
      TIRE_LUG_COUNT
    );
    this.treadLugsMesh.frustumCulled = false;
    this.treadLugsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tireGroup.add(this.treadLugsMesh);

    // Brushed Aluminum Bicycle Rim Ring (fixed radius)
    const rimGeo = new THREE.TorusGeometry(TIRE_RIM_RADIUS, 0.072, 14, 56);
    const rim = new THREE.Mesh(rimGeo, aluminumMat);
    rim.position.z = -0.14;
    this.tireGroup.add(rim);

    // Center Wheel Hub & Wire Spokes
    const hubGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.28, 24);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, aluminumMat);
    hub.position.z = -0.14;
    this.tireGroup.add(hub);

    const spokeCount = 12;
    const spokeLen = TIRE_RIM_RADIUS - 0.16;
    const spokeGeo = new THREE.CylinderGeometry(0.015, 0.015, spokeLen, 8);
    const spokes = new THREE.InstancedMesh(spokeGeo, chromeMat, spokeCount);
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const midR = 0.16 + spokeLen / 2;
      _lugPos.set(Math.cos(a) * midR, Math.sin(a) * midR, -0.14);
      _lugQuat.setFromAxisAngle(_zAxis, a - Math.PI / 2);
      _lugMat.compose(_lugPos, _lugQuat, _lugScale);
      spokes.setMatrixAt(i, _lugMat);
    }
    spokes.instanceMatrix.needsUpdate = true;
    this.tireGroup.add(spokes);

    // 3. Brass Bicycle Tire Valve Stem (at TIRE_VALVE_ANGLE on the fixed rim)
    const valveGroup = new THREE.Group();
    const vx = Math.cos(TIRE_VALVE_ANGLE) * TIRE_INNER_SEAT_R;
    const vy = Math.sin(TIRE_VALVE_ANGLE) * TIRE_INNER_SEAT_R;
    valveGroup.position.set(vx, vy, -0.05);
    valveGroup.rotation.z = TIRE_VALVE_ANGLE - Math.PI / 2;
    this.tireGroup.add(valveGroup);

    const stemGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.48, 16);
    const stem = new THREE.Mesh(stemGeo, brassMat);
    stem.position.set(0, -0.12, 0);
    valveGroup.add(stem);

    // Animated one-way tire valve stopper inside tube cavity
    this.tireValveCore.position.set(0, 0.14, 0);
    valveGroup.add(this.tireValveCore);

    const corePinGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.11, 14);
    const corePinMat = new THREE.MeshStandardMaterial({
      color: '#6366f1',
      roughness: 0.35,
      metalness: 0.2,
    });
    const corePin = new THREE.Mesh(corePinGeo, corePinMat);
    this.tireValveCore.add(corePin);

    // 3D Label anchors for Tire Valve & Tire Chamber
    const valveAnchor = new THREE.Object3D();
    valveAnchor.position.set(vx - 0.15, vy - 0.26, 0.15);
    this.tireGroup.add(valveAnchor);
    this.labelAnchors.push({
      id: 'tire_valve',
      object: valveAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    this.tireLabelAnchor = new THREE.Object3D();
    this.tireLabelAnchor.position.set(0.0, 1.55, 0.08);
    this.tireGroup.add(this.tireLabelAnchor);
    this.labelAnchors.push({
      id: 'tire',
      object: this.tireLabelAnchor,
      offset: new THREE.Vector3(0, 0, 0),
    });

    // Apply initial flat tire deformation
    this.updateDeformableTire(0, 0);

    this.disposables.push(
      standBaseGeo,
      contactPadGeo,
      postGeo,
      railRodGeo,
      carriageGeo,
      axleArmGeo,
      this.outerTireGeo,
      this.innerTireGeo,
      this.outerCutRingGeo,
      innerCutRingGeo,
      lugGeo,
      rimGeo,
      hubGeo,
      spokeGeo,
      stemGeo,
      corePinGeo,
      corePinMat
    );
  }

  private updateDeformableTire(inflation: number, pulse: number): void {
    updateDeformableTireShell(
      this.outerTireGeo,
      TIRE_RADIAL_SEGS,
      TIRE_TUBULAR_SEGS,
      false,
      inflation,
      pulse
    );
    updateDeformableTireShell(
      this.innerTireGeo,
      TIRE_RADIAL_SEGS,
      TIRE_TUBULAR_SEGS,
      true,
      inflation,
      pulse
    );
    updateDeformableCutRing(
      this.outerCutRingGeo,
      TIRE_TUBULAR_SEGS,
      inflation,
      pulse
    );

    // Reposition all 32 sculpted rubber tread lugs snugly around the deformed outer contour
    for (let i = 0; i < TIRE_LUG_COUNT; i++) {
      const phi = (i / TIRE_LUG_COUNT) * Math.PI * 2;
      const slice = computeTireProfileAtAngle(phi, inflation, pulse);
      const rLug = slice.rOuter + 0.014;
      const depthZ = -Math.min(0.24, slice.halfDepthZ * 0.56);

      _lugPos.set(Math.cos(phi) * rLug, Math.sin(phi) * rLug, depthZ);
      _lugQuat.setFromAxisAngle(_zAxis, phi + Math.PI / 2);
      // Scale tread width subtly with sidewall depth
      _lugScale.set(1, 1, 0.72 + inflation * 0.45);
      _lugMat.compose(_lugPos, _lugQuat, _lugScale);
      this.treadLugsMesh.setMatrixAt(i, _lugMat);
    }
    this.treadLugsMesh.instanceMatrix.needsUpdate = true;

    // Lift wheel hub & sliding axle carriage cleanly so tire bottom rests flush on ground contact pad
    const wheelCenterY = computeWheelCenterY(inflation, pulse);
    this.tireGroup.position.y = wheelCenterY;
    this.axleCarrierGroup.position.y = wheelCenterY;

    // Keep top tire label hovering cleanly above the swelling crown of the tire
    const topSlice = computeTireProfileAtAngle(Math.PI / 2, inflation, pulse);
    this.tireLabelAnchor.position.y = topSlice.rOuter + 0.26;

    // Keep flexible hose smoothly connected to the rising tire valve stem
    if (Math.abs(wheelCenterY - this.lastHoseWheelY) > 0.008) {
      this.lastHoseWheelY = wheelCenterY;
      const valveWorldX =
        TIRE_CENTER_X + Math.cos(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R - 0.02);
      const valveWorldY =
        wheelCenterY + Math.sin(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R - 0.02);
      const valveInnerX =
        TIRE_CENTER_X + Math.cos(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R + 0.16);
      const valveInnerY =
        wheelCenterY + Math.sin(TIRE_VALVE_ANGLE) * (TIRE_INNER_SEAT_R + 0.16);

      this.hoseCurve.points[3].set(0.95, 0.54 + inflation * 0.22, -0.04);
      this.hoseCurve.points[4].set(valveWorldX - 0.18, valveWorldY - 0.1, -0.04);
      this.hoseCurve.points[5].set(valveInnerX, valveInnerY, -0.04);

      const oldGeo = this.hoseMesh.geometry;
      this.hoseMesh.geometry = new THREE.TubeGeometry(
        this.hoseCurve,
        36,
        0.135,
        14,
        false
      );
      oldGeo.dispose();
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private updateNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.updateNDC(e);
    this.raycaster.layers.set(1);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.dragColliders, false);
    if (hits.length > 0) {
      e.preventDefault();
      this.isDraggingHandle = true;
      this.controls.enabled = false;
      this.callbacks.onDragStateChange(true);

      // Intersect ray with vertical plane Z=0 through pump axis
      this.dragPlane.setFromNormalAndCoplanarPoint(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(PUMP_X, 0, 0)
      );
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPoint)) {
        const currentWorldY = this.pistonGroup.position.y;
        this.dragOffsetY = currentWorldY - this.dragHitPoint.y;
      }
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.updateNDC(e);

    if (this.isDraggingHandle) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPoint)) {
        const targetWorldY = this.dragHitPoint.y + this.dragOffsetY;
        const normalized =
          0.05 +
          ((targetWorldY - PISTON_MIN_UNDERSIDE_Y) / PISTON_STROKE_SPAN) * 0.95;
        this.callbacks.onDirectDragPiston(clampPistonY(normalized));
      }
      return;
    }

    // Throttled hover raycast on layer 1 for handle affordance
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.raycaster.layers.set(1);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.dragColliders, false);
    const hovering = hits.length > 0;
    if (hovering !== this.isHoveringHandle) {
      this.isHoveringHandle = hovering;
      this.renderer.domElement.style.cursor = hovering ? 'grab' : 'default';
    }
  };

  private handlePointerUp = (): void => {
    this.controls.enabled = true;
    if (!this.isDraggingHandle) return;
    this.isDraggingHandle = false;
    this.callbacks.onDragStateChange(false);
    this.renderer.domElement.style.cursor = this.isHoveringHandle
      ? 'grab'
      : 'default';
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost();
  };

  public setCameraPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS[presetId];
    this.cameraTargetPos = preset.pos.clone();
    this.cameraTargetLook = preset.target.clone();
  }

  public setLabelsEnabled(enabled: boolean): void {
    this.labelsEnabled = enabled;
    if (!enabled) {
      this.callbacks.onLabelsProjected([]);
    }
  }

  private syncVisualsFromState(state: SimulationState, dt: number): void {
    // 1. Piston vertical translation
    const pistonWorldY =
      PISTON_MIN_UNDERSIDE_Y +
      ((state.yPiston - 0.05) / 0.95) * PISTON_STROKE_SPAN;
    this.pistonGroup.position.y = pistonWorldY;

    // 2. Smooth handle highlight emissive when hovering or dragging
    const targetEmissive = this.isDraggingHandle
      ? 0.42
      : this.isHoveringHandle
        ? 0.24
        : 0.0;
    this.handleHighlightMat.emissiveIntensity = THREE.MathUtils.damp(
      this.handleHighlightMat.emissiveIntensity,
      targetEmissive,
      14,
      dt
    );

    // 3. Hinged Inlet Valve flap angle (0 rad closed -> +0.96 rad open downward)
    const targetInletAngle = state.inletValveOpen ? 0.96 : 0;
    this.inletValveAngle = THREE.MathUtils.damp(
      this.inletValveAngle,
      targetInletAngle,
      18,
      dt
    );
    this.inletValvePivot.rotation.z = this.inletValveAngle;

    // 4. Hinged Outlet Valve flap angle (0 rad closed -> +0.98 rad swung right into pipe)
    const targetOutletAngle = state.outletValveOpen ? 0.98 : 0;
    this.outletValveAngle = THREE.MathUtils.damp(
      this.outletValveAngle,
      targetOutletAngle,
      18,
      dt
    );
    this.outletValvePivot.rotation.z = this.outletValveAngle;

    // 5. Tire inner valve stopper lifts into tire chamber when air injects
    const targetCoreY = state.outletValveOpen ? 0.28 : 0.16;
    this.tireValveCore.position.y = THREE.MathUtils.damp(
      this.tireValveCore.position.y,
      targetCoreY,
      16,
      dt
    );

    // 6. Chamber subtle blue-to-amber compression tint
    const chamberH = Math.max(0.15, pistonWorldY - CHAMBER_FLOOR_Y);
    this.chamberTintMesh.scale.y = chamberH;
    this.chamberTintMesh.position.y = CHAMBER_FLOOR_Y + chamberH / 2;
    const compFrac = THREE.MathUtils.clamp(
      (state.pPump - P0_ATM) / (P_MAX_SAFE - P0_ATM),
      0,
      1
    );
    this.chamberTintMat.opacity = 0.08 + compFrac * 0.24;
    if (state.pPump > 3.5) {
      this.chamberTintMat.color.set('#f97316');
    } else {
      this.chamberTintMat.color.set('#0ea5e9');
    }

    // 7. 3D Analog Gauge Needle (0 atm at +225 deg = 5*PI/4 -> 5 atm at -45 deg = -PI/4 in XY right-handed)
    // Dial canvas drew 0 atm at lower-left (135 deg canvas = -135 deg Three.js = 225 deg CCW from +X)
    // Increasing atm sweeps clockwise (-angle in Three.js Z rotation)
    const clampedAtm = THREE.MathUtils.clamp(state.pTire, 0, 5);
    const targetNeedleAngle = Math.PI * 1.25 - (clampedAtm / 5) * Math.PI * 1.5;
    this.gaugeNeedleAngle = THREE.MathUtils.damp(
      this.gaugeNeedleAngle,
      targetNeedleAngle,
      10,
      dt
    );
    this.gaugeNeedlePivot.rotation.z = this.gaugeNeedleAngle;

    // 8. Real-time Deformable Tire Inflation (flat & squashed at 1.0 atm -> plump, round & lifted at 3.8+ atm!)
    const targetInflation = THREE.MathUtils.clamp(
      (state.pTire - P0_ATM) / (P_MAX_SAFE - 0.15 - P0_ATM),
      0,
      1
    );
    this.tireInflation = THREE.MathUtils.damp(
      this.tireInflation,
      targetInflation,
      6.5,
      dt
    );

    // Elastic micro-pulse when pressurized air jets into the tire
    const targetPulse = state.outletValveOpen
      ? Math.min(1.0, state.outletFlow * 0.9)
      : 0;
    this.tirePulse = THREE.MathUtils.damp(this.tirePulse, targetPulse, 14, dt);

    if (
      Math.abs(this.tireInflation - this.lastDeformedInflation) > 0.0012 ||
      Math.abs(this.tirePulse - this.lastDeformedPulse) > 0.004
    ) {
      this.lastDeformedInflation = this.tireInflation;
      this.lastDeformedPulse = this.tirePulse;
      this.updateDeformableTire(this.tireInflation, this.tirePulse);
    }

    if (state.pTire >= P_MAX_SAFE - 0.02) {
      this.tireInnerGlowMat.emissive.set('#ef4444');
      this.tireInnerGlowMat.emissiveIntensity = 0.36;
    } else if (state.pTire >= 3.2) {
      this.tireInnerGlowMat.emissive.set('#f59e0b');
      this.tireInnerGlowMat.emissiveIntensity = 0.24;
    } else {
      this.tireInnerGlowMat.emissive.set('#0ea5e9');
      this.tireInnerGlowMat.emissiveIntensity = 0.08 + this.tireInflation * 0.18;
    }

    // 9. Pink 3D Motion/Force Arrow beside the piston
    const moving = Math.abs(state.vPiston) > 0.04;
    if (moving) {
      this.arrowDirection = state.vPiston > 0 ? 1 : -1;
    }
    this.arrowOpacity = THREE.MathUtils.damp(
      this.arrowOpacity,
      moving ? 0.94 : 0.0,
      12,
      dt
    );
    const arrowMat = this.forceArrowMesh.material as THREE.MeshStandardMaterial;
    arrowMat.opacity = this.arrowOpacity;
    this.forceArrowMesh.visible = this.arrowOpacity > 0.02;
    this.forceArrowMesh.position.y = pistonWorldY + 1.85;
    this.forceArrowMesh.rotation.z = this.arrowDirection > 0 ? 0 : Math.PI;

    // 10. Update Air Particle System synchronized with the expanding & lifting tire cavity
    const currentWheelY = computeWheelCenterY(this.tireInflation, this.tirePulse);
    this.particleSystem.update(
      state,
      dt,
      currentWheelY,
      this.tireInflation,
      this.tirePulse
    );
  }

  private emitProjectedLabels(state: SimulationState): void {
    if (!this.labelsEnabled) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width < 10 || height < 10) return;

    const results: ProjectedLabel[] = this.labelAnchors.map((anchor) => {
      anchor.object.getWorldPosition(this.projectVec);
      this.projectVec.add(anchor.offset);
      this.projectVec.project(this.camera);

      const x = ((this.projectVec.x + 1) / 2) * width;
      const y = (-(this.projectVec.y - 1) / 2) * height;
      const inBounds =
        this.projectVec.z < 1 &&
        x > 36 &&
        x < width - 36 &&
        y > 68 &&
        y < height - 28;

      if (anchor.id === 'piston') {
        return {
          id: anchor.id,
          text: 'Pít-tông',
          subtext: `${(state.vPump * 100).toFixed(0)}% V₀`,
          x,
          y,
          visible: inBounds,
          tone: 'default',
        };
      }
      if (anchor.id === 'inlet_valve') {
        return {
          id: anchor.id,
          text: 'Van nạp',
          subtext: state.inletValveOpen ? 'ĐANG MỞ' : 'ĐÓNG',
          x,
          y,
          visible: inBounds,
          tone: state.inletValveOpen ? 'open' : 'closed',
        };
      }
      if (anchor.id === 'outlet_valve') {
        return {
          id: anchor.id,
          text: 'Van xả',
          subtext: state.outletValveOpen ? 'ĐANG MỞ' : 'ĐÓNG',
          x,
          y,
          visible: inBounds,
          tone: state.outletValveOpen ? 'open' : 'closed',
        };
      }
      if (anchor.id === 'chamber') {
        return {
          id: anchor.id,
          text: 'Xi-lanh',
          subtext: `${state.pPump.toFixed(2)} atm`,
          x,
          y,
          visible: inBounds && state.yPiston > 0.3,
          tone: 'accent',
        };
      }
      if (anchor.id === 'tire_valve') {
        return {
          id: anchor.id,
          text: 'Van xe',
          subtext: state.outletValveOpen ? 'KHÍ VÀO' : 'GIỮ KHÍ',
          x,
          y,
          visible: inBounds,
          tone: state.outletValveOpen ? 'open' : 'closed',
        };
      }
      const statusLabel = getInflationLabel(
        this.tireInflation,
        state.overpressured
      );
      return {
        id: anchor.id,
        text: `Lốp xe (${statusLabel})`,
        subtext: `${state.pTire.toFixed(2)} atm`,
        x,
        y,
        visible: inBounds,
        tone: state.overpressured ? 'open' : 'accent',
      };
    });

    this.callbacks.onLabelsProjected(results);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      // Advance simulation step via callback
      if (this.onBeforeRenderStep) {
        this.currentState = this.onBeforeRenderStep(dt);
      }

      // Smooth camera preset damping
      if (this.cameraTargetPos && this.cameraTargetLook) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.cameraTargetPos.x,
          6,
          dt
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.cameraTargetPos.y,
          6,
          dt
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.cameraTargetPos.z,
          6,
          dt
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.cameraTargetLook.x,
          6,
          dt
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.cameraTargetLook.y,
          6,
          dt
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.cameraTargetLook.z,
          6,
          dt
        );
        if (
          this.camera.position.distanceTo(this.cameraTargetPos) < 0.02 &&
          this.controls.target.distanceTo(this.cameraTargetLook) < 0.02
        ) {
          this.cameraTargetPos = null;
          this.cameraTargetLook = null;
        }
      }

      this.controls.update();
      this.syncVisualsFromState(this.currentState, dt);
      this.renderer.render(this.scene, this.camera);

      // Update projected DOM callouts at ~30 Hz (smooth and zero-jank)
      if (this.labelsEnabled && now - this.lastLabelEmit > 33) {
        this.lastLabelEmit = now;
        this.emitProjectedLabels(this.currentState);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls.dispose();
    this.particleSystem.dispose();
    this.hoseMesh?.geometry.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
