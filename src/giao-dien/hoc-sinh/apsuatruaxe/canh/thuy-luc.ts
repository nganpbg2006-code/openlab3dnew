import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CameraPreset,
  PHYSICS_CONSTANTS,
  SimulationDerived,
  SimulationParams,
} from '../kieu-du-lieu/mo-phong';
import { computeDerivedPhysics, stepPistonStroke } from '../tien-ich/vat-ly';
import { hydraulicAudio } from '../tien-ich/am-thanh';
import { createSportSedanModel } from './mo-hinh-xe';
import {
  createContactShadowTexture,
  createCutawayConcreteTexture,
  createGarageFloorTexture,
  createRulerTexture,
} from './van';

export interface HydraulicSceneCallbacks {
  onFrameUpdate: (derived: SimulationDerived) => void;
  onLeverDragForceBoost: (newF1: number) => void;
  onWebGLContextLost: () => void;
  onWebGLContextRestored: () => void;
}

// Coplanar Z = 0 Mechanical Constants (Model Units)
const X_PIVOT = -4.0;
const Y_PIVOT = 2.2;
const L_ARM = 3.2;
const L_ROD = 0.4 * L_ARM; // 1.28
const THETA_MAX = (25 * Math.PI) / 180; // +25 deg (top) to -25 deg (bottom)
const TAN_THETA_MAX = Math.tan(THETA_MAX);

// Align small cylinder center directly beneath the lever's X_PIVOT + L_ROD vertical line
const X1 = X_PIVOT + L_ROD; // -2.72
const X2 = 3.5;

const R1_VIS = 0.30;
const BORE_CLEARANCE = 0.05;
const R_PIPE = 0.24;
const Y_FLUID_EQUIL = -1.35;
const Y_PIPE_CENTER = -4.8;
const Y_CAVITY_BOT = Y_PIPE_CENTER - R_PIPE; // -5.04
const Y_PIPE_TOP = Y_PIPE_CENTER + R_PIPE; // -4.56
const Y_PIPE_FLUID_BOT = Y_PIPE_CENTER - (R_PIPE - 0.015); // -5.025
const Y_PIPE_FLUID_TOP = Y_PIPE_CENTER + (R_PIPE - 0.015); // -4.575

// Vertical stroke of small piston joint along X = X1 between +25 deg and -25 deg
const H1_VIS_MAX = 2 * L_ROD * TAN_THETA_MAX; // ~1.1937 units
const VIS_PER_METER = H1_VIS_MAX / PHYSICS_CONSTANTS.H1_MAX_M; // ~2.6528 units/m

const CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  // Default: Front-Isometric Elevation View splitting Y > 0 garage and Y < 0 cross-section
  overview: {
    pos: new THREE.Vector3(0, 0.5, 13.0),
    target: new THREE.Vector3(0, -1.2, 0),
  },
  // 25-degree 3D oblique perspective to inspect spatial depth
  perspective25: {
    pos: new THREE.Vector3(5.58, 2.65, 11.96),
    target: new THREE.Vector3(0, -1.0, 0),
  },
};

const REALISTIC_CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  // Realistic garage bay elevation focused cleanly above Y = 0
  overview: {
    pos: new THREE.Vector3(0.3, 2.15, 11.8),
    target: new THREE.Vector3(0.3, 0.72, 0),
  },
  // 25-degree 3D oblique perspective across the car-wash bay
  perspective25: {
    pos: new THREE.Vector3(5.65, 3.15, 11.2),
    target: new THREE.Vector3(0.35, 0.72, 0),
  },
};

// Reusable math temporaries (zero GC in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecDir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scaleVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _colorTmp = new THREE.Color();
const _colLow = new THREE.Color('#38bdf8');
const _colMid = new THREE.Color('#0284c7');
const _colHigh = new THREE.Color('#f59e0b');
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _rayHit = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class HydraulicSceneController {
  private container: HTMLElement;
  private callbacks: HydraulicSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private lastUiEmit = 0;

  // Simulation state
  private params: SimulationParams;
  private h1M = 0;
  private visRatio = 25;
  private lastBuiltBoreRatio = -1;
  private currentVelocityH1 = 0;

  // Camera transition state
  private currentCameraPreset: CameraPreset = 'overview';
  private cameraAnimating = false;
  private targetCamPos = new THREE.Vector3();
  private targetCamLook = new THREE.Vector3();

  // Dragging lever state
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private isDraggingLever = false;
  private isHoveringLever = false;

  // Cutaway vs Realistic Floor Architecture
  private cutawayGroup!: THREE.Group;
  private garageFloorMesh!: THREE.Mesh;
  private realisticFloorMesh!: THREE.Mesh;
  private cutawayOuterMesh!: THREE.Mesh;
  private cutawayIslandMesh!: THREE.Mesh;
  private cutawayGlassMesh!: THREE.Mesh;
  private cutawayTopBorderMidMesh!: THREE.Mesh;
  private cutawayTopBorderRightMesh!: THREE.Mesh;
  private cutawayConcreteMat!: THREE.MeshStandardMaterial;
  private garageFloorMat!: THREE.MeshStandardMaterial;

  // Left Pump Station & Right Floor Flange Assemblies
  private pumpBaseCutawayGroup!: THREE.Group;
  private pumpBaseRealisticGroup!: THREE.Group;
  private rightBoltedFlangeGroup!: THREE.Group;

  // Dynamic Scene References
  private leverArmGroup!: THREE.Group;
  private midPinMesh!: THREE.Mesh;
  private leverHandleMesh!: THREE.Mesh;
  private leverHandleGlowMat!: THREE.MeshStandardMaterial;
  private leverHandleHitMesh!: THREE.Mesh;
  private smallPistonGroup!: THREE.Group;
  private smallPistonUndergroundGroup!: THREE.Group;

  private smallFluidBackMesh!: THREE.Mesh;
  private smallFluidFrontMesh!: THREE.Mesh;
  private smallMeniscusMesh!: THREE.Mesh;
  private pipeFluidFrontMesh!: THREE.Mesh;

  private largeCylLinerGroup!: THREE.Group;
  private largeFloorCollarMesh!: THREE.Mesh;
  private largeFluidBackMesh!: THREE.Mesh;
  private largeFluidFrontMesh!: THREE.Mesh;
  private largeMeniscusMesh!: THREE.Mesh;
  private largePistonGroup!: THREE.Group;
  private largePistonHalfGroup!: THREE.Group;
  private liftPlatformGroup!: THREE.Group;
  private liftGapMarkerMesh!: THREE.Mesh;

  private vectorF1Group!: THREE.Group;
  private vectorF2Group!: THREE.Group;
  private vectorLoadGroup!: THREE.Group;

  private pascalInstanced!: THREE.InstancedMesh;
  private pascalBaseDirs: {
    pos: THREE.Vector3;
    dir: THREE.Vector3;
    zone: 'left' | 'pipe' | 'right';
  }[] = [];

  private h1MarkerMesh!: THREE.Mesh;
  private h2MarkerMesh!: THREE.Mesh;

  private disposables: { dispose: () => void }[] = [];

  constructor(
    container: HTMLElement,
    initialParams: SimulationParams,
    callbacks: HydraulicSceneCallbacks,
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.visRatio = initialParams.areaRatio;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0a0e16');
    this.scene.fog = new THREE.Fog('#0a0e16', 26, 62);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.copy(CAMERA_TARGETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_TARGETS.overview.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 24;
    // Smart camera locks per v2 spec: +/-65 deg azimuth, 0..45 deg elevation (never behind Z=0)
    this.controls.minAzimuthAngle = (-65 * Math.PI) / 180;
    this.controls.maxAzimuthAngle = (65 * Math.PI) / 180;
    this.controls.minPolarAngle = (45 * Math.PI) / 180;
    this.controls.maxPolarAngle = (90 * Math.PI) / 180;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraAnimating = false;
    });

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.setupLighting();
    this.buildSceneObjects();
    this.rebuildCutawayArchitecture(this.params.areaRatio);
    this.applyCutawayVisibility();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateVisuals(0.016);
    this.emitUiState(true);
    this.startLoop();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#dbeafe', '#1e293b', 0.9);
    hemi.position.set(0, 14, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 2.4);
    keyLight.position.set(7.5, 13, 10);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -11;
    keyLight.shadow.camera.right = 11;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Crisp cool rim backlight separating the obsidian-black sedan silhouette from the dark backdrop
    const rimLight = new THREE.DirectionalLight('#bae6fd', 1.45);
    rimLight.position.set(-8, 7.5, -8.5);
    this.scene.add(rimLight);

    // Subtle front-right fill so the cream interior behind the front windshield & chrome grille read clearly
    const frontFill = new THREE.DirectionalLight('#f8fafc', 0.85);
    frontFill.position.set(10, 4.5, 5.5);
    this.scene.add(frontFill);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight('#ffffff', 2.6, 12, 3.8);
      softbox.position.set(0.8, 7.6, 4.5);
      softbox.lookAt(0.8, 0, 0);
      this.scene.add(softbox);

      // Dedicated showroom accent softbox so the obsidian-black Maybach, front windshield & chrome grille gleam crisply
      const carSoftbox = new THREE.RectAreaLight('#f8fafc', 3.0, 5.8, 2.4);
      carSoftbox.position.set(X2 + 3.0, 4.4, 5.4);
      carSoftbox.lookAt(X2 + 0.5, 0.95, 0);
      this.scene.add(carSoftbox);
    }
  }

  private buildSceneObjects(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Materials for Dark Showroom Floor & Underground Concrete Cutaway
    const floorTex = this.track(createGarageFloorTexture(maxAniso));
    this.garageFloorMat = this.track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.44,
        metalness: 0.14,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    const concreteTex = this.track(createCutawayConcreteTexture(maxAniso));
    this.cutawayConcreteMat = this.track(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        color: '#8091a8',
        roughness: 0.88,
        metalness: 0.06,
      }),
    );

    const darkLinerMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.45,
        metalness: 0.65,
        side: THREE.DoubleSide,
      }),
    );

    const trimMetalMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.34,
        metalness: 0.82,
      }),
    );

    const darkSteelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.42,
        metalness: 0.78,
      }),
    );

    const chromeMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        metalness: 0.96,
        roughness: 0.09,
        anisotropy: 0.75,
        clearcoat: 0.5,
      }),
    );

    const bluePostMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#0369a1',
        roughness: 0.38,
        metalness: 0.35,
      }),
    );

    const redLiftMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: '#dc2626',
        roughness: 0.28,
        metalness: 0.38,
        clearcoat: 0.65,
      }),
    );

    // Dedicated high-gloss mirror-chrome material for the 1-post hydraulic lift ram
    const ramChromeMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        metalness: 0.95,
        roughness: 0.1,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      }),
    );

    const boltSteelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.28,
        metalness: 0.88,
      }),
    );

    // Master group for all underground cutaway geometry (hidden when showCutaway === false)
    this.cutawayGroup = new THREE.Group();
    this.scene.add(this.cutawayGroup);

    // Garage floor solid 0.04 slab for Cutaway Mode (Z <= 0 with cylinder notches)
    this.garageFloorMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      this.garageFloorMat,
    );
    this.garageFloorMesh.rotation.x = -Math.PI / 2;
    this.garageFloorMesh.position.set(0, -0.04, 0);
    this.garageFloorMesh.receiveShadow = true;
    this.scene.add(this.garageFloorMesh);

    // Solid full-coverage garage floor for Realistic Mode (covers front-to-back Y = 0 seamlessly)
    const fullFloorShape = new THREE.Shape();
    fullFloorShape.moveTo(-24, -20);
    fullFloorShape.lineTo(24, -20);
    fullFloorShape.lineTo(24, 20);
    fullFloorShape.lineTo(-24, 20);
    fullFloorShape.closePath();

    const realisticFloorGeo = this.track(
      new THREE.ExtrudeGeometry(fullFloorShape, {
        depth: 0.04,
        bevelEnabled: false,
      }),
    );
    this.realisticFloorMesh = new THREE.Mesh(
      realisticFloorGeo,
      this.garageFloorMat,
    );
    this.realisticFloorMesh.rotation.x = -Math.PI / 2;
    this.realisticFloorMesh.position.set(0, -0.04, 0);
    this.realisticFloorMesh.receiveShadow = true;
    this.scene.add(this.realisticFloorMesh);

    // Cutaway concrete front section meshes (extruded at Z = -2.6 to Z = 0, top strictly at Y = -0.05)
    this.cutawayOuterMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      this.cutawayConcreteMat,
    );
    this.cutawayOuterMesh.position.set(0, 0, -2.6);
    this.cutawayOuterMesh.receiveShadow = true;
    this.cutawayGroup.add(this.cutawayOuterMesh);

    this.cutawayIslandMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      this.cutawayConcreteMat,
    );
    this.cutawayIslandMesh.position.set(0, 0, -2.6);
    this.cutawayIslandMesh.receiveShadow = true;
    this.cutawayGroup.add(this.cutawayIslandMesh);

    // Deep concrete backing strictly below floor slab (Y <= -0.05) and behind cutaway back face (Z <= -2.65)
    const deepBacking = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(40, 5.95, 17.35)),
      this.cutawayConcreteMat,
    );
    deepBacking.position.set(0, -3.025, -11.325);
    deepBacking.receiveShadow = true;
    this.cutawayGroup.add(deepBacking);

    // Crisp subtle slate border frame along Z = 0 (strictly tucked below floor surface)
    const cutawayBorderMat = this.track(
      new THREE.MeshBasicMaterial({ color: '#334155' }),
    );
    const smallBoreR = R1_VIS + BORE_CLEARANCE;
    const leftBorderWidth = 20 + (X1 - smallBoreR);
    const topGroundLineLeft = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(leftBorderWidth, 0.036, 0.04)),
      cutawayBorderMat,
    );
    topGroundLineLeft.position.set(-20 + leftBorderWidth / 2, -0.046, -0.012);
    this.cutawayGroup.add(topGroundLineLeft);

    this.cutawayTopBorderMidMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1, 0.036, 0.04)),
      cutawayBorderMat,
    );
    this.cutawayGroup.add(this.cutawayTopBorderMidMesh);

    this.cutawayTopBorderRightMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1, 0.036, 0.04)),
      cutawayBorderMat,
    );
    this.cutawayGroup.add(this.cutawayTopBorderRightMesh);

    const bottomCutBorder = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(40, 0.08, 0.06)),
      cutawayBorderMat,
    );
    bottomCutBorder.position.set(0, -5.96, 0.01);
    this.cutawayGroup.add(bottomCutBorder);

    // Single-pass Transparent Flush Cutaway Glass Material across the U-shaped cross-section at Z = 0
    const frontGlassMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        metalness: 0.1,
        roughness: 0.06,
        transmission: 0,
        envMapIntensity: 0.8,
        transparent: true,
        opacity: 0.25,
        clearcoat: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    this.cutawayGlassMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      frontGlassMat,
    );
    this.cutawayGlassMesh.position.set(0, 0, 0.014);
    this.cutawayGlassMesh.renderOrder = 4;
    this.cutawayGroup.add(this.cutawayGlassMesh);

    // 2. Cutaway Steel Cylinder Liners & Open Horizontal Pipe Liner (Z <= 0)
    const vertCylHeight = -Y_PIPE_TOP; // 4.56 (stops cleanly above horizontal pipe opening)
    const elbowHeight = Y_PIPE_TOP - Y_CAVITY_BOT; // 0.48

    const smallLiner = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          smallBoreR,
          smallBoreR,
          vertCylHeight,
          32,
          1,
          true,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      darkLinerMat,
    );
    smallLiner.position.set(X1, -vertCylHeight / 2, 0);
    this.cutawayGroup.add(smallLiner);

    // Left bottom elbow liner (back & outer-left only, leaving +X open to the pipe)
    const smallElbowLiner = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          smallBoreR,
          smallBoreR,
          elbowHeight,
          20,
          1,
          true,
          Math.PI,
          Math.PI / 2,
        ),
      ),
      darkLinerMat,
    );
    smallElbowLiner.position.set(X1, Y_PIPE_CENTER, 0);
    this.cutawayGroup.add(smallElbowLiner);

    // Small floor bushing ring collar at (X1, 0, 0) in cutaway mode
    const smallFloorCollar = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(smallBoreR + 0.04, 0.042, 12, 32)),
      trimMetalMat,
    );
    smallFloorCollar.rotation.x = Math.PI / 2;
    smallFloorCollar.position.set(X1, 0.02, 0);
    this.cutawayGroup.add(smallFloorCollar);

    // Connecting horizontal pipe half-liner (back Z <= 0, open face at Z = 0)
    const pipeSpan = X2 - X1;
    const pipeLiner = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          R_PIPE + 0.03,
          R_PIPE + 0.03,
          pipeSpan,
          20,
          1,
          true,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      darkLinerMat,
    );
    pipeLiner.rotation.z = Math.PI / 2;
    pipeLiner.position.set((X1 + X2) / 2, Y_PIPE_CENTER, 0);
    this.cutawayGroup.add(pipeLiner);

    // Dark steel trough floor beneath the entire U-channel at Y_CAVITY_BOT
    const pipeFloorPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(pipeSpan + 4.8, 0.04, 2.5)),
      darkLinerMat,
    );
    pipeFloorPlate.position.set((X1 + X2) / 2, Y_CAVITY_BOT - 0.02, -1.25);
    this.cutawayGroup.add(pipeFloorPlate);

    // Large cylinder half-liner + bottom elbow liner (scales dynamically with R2)
    this.largeCylLinerGroup = new THREE.Group();
    this.largeCylLinerGroup.position.set(X2, 0, 0);
    this.cutawayGroup.add(this.largeCylLinerGroup);

    const largeLiner = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          1.0,
          1.0,
          vertCylHeight,
          44,
          1,
          true,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      darkLinerMat,
    );
    largeLiner.position.set(0, -vertCylHeight / 2, 0);
    this.largeCylLinerGroup.add(largeLiner);

    const largeElbowLiner = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          1.0,
          1.0,
          elbowHeight,
          24,
          1,
          true,
          Math.PI / 2,
          Math.PI / 2,
        ),
      ),
      darkLinerMat,
    );
    largeElbowLiner.position.set(0, Y_PIPE_CENTER, 0);
    this.largeCylLinerGroup.add(largeElbowLiner);

    this.largeFloorCollarMesh = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(1.02, 0.032, 12, 44)),
      trimMetalMat,
    );
    this.largeFloorCollarMesh.rotation.x = Math.PI / 2;
    this.largeFloorCollarMesh.position.set(0, 0.02, 0);
    this.largeCylLinerGroup.add(this.largeFloorCollarMesh);

    // 3. Hydraulic Fluid Volume (Seamless continuous U-shaped cutaway at Z = 0)
    const fluidBackMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: '#0284c7',
        emissive: '#0369a1',
        emissiveIntensity: 0.2,
        roughness: 0.16,
        metalness: 0.05,
        transparent: true,
        opacity: 0.9,
      }),
    );

    const fluidFrontMat = this.track(
      new THREE.MeshBasicMaterial({
        color: '#0ea5e9',
        transparent: true,
        opacity: 0.68,
      }),
    );

    const meniscusMat = this.track(
      new THREE.MeshBasicMaterial({
        color: '#7dd3fc',
      }),
    );

    // Unit half-cylinder (Z <= 0, y = 0..1)
    const unitHalfCylGeo = this.track(
      new THREE.CylinderGeometry(1, 1, 1, 36, 1, false, Math.PI / 2, Math.PI),
    );
    unitHalfCylGeo.translate(0, 0.5, 0);

    const unitFrontPlaneGeo = this.track(new THREE.PlaneGeometry(2, 1));
    unitFrontPlaneGeo.translate(0, 0.5, 0);

    // Left fluid column (front slice meets horizontal pipe flush at Y_PIPE_FLUID_TOP)
    this.smallFluidBackMesh = new THREE.Mesh(unitHalfCylGeo, fluidBackMat);
    this.smallFluidBackMesh.position.set(X1, Y_CAVITY_BOT, 0);
    this.cutawayGroup.add(this.smallFluidBackMesh);

    this.smallFluidFrontMesh = new THREE.Mesh(unitFrontPlaneGeo, fluidFrontMat);
    this.smallFluidFrontMesh.position.set(X1, Y_PIPE_FLUID_TOP, 0.006);
    this.smallFluidFrontMesh.renderOrder = 1;
    this.cutawayGroup.add(this.smallFluidFrontMesh);

    this.smallMeniscusMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(R1_VIS * 2, 0.03, 0.04)),
      meniscusMat,
    );
    this.smallMeniscusMesh.position.set(X1, Y_FLUID_EQUIL, 0.01);
    this.cutawayGroup.add(this.smallMeniscusMesh);

    // Horizontal pipe fluid (back half + seamless full-width front U-bottom slice)
    const pipeFluidBack = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          R_PIPE - 0.015,
          R_PIPE - 0.015,
          pipeSpan,
          20,
          1,
          false,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      fluidBackMat,
    );
    pipeFluidBack.rotation.z = Math.PI / 2;
    pipeFluidBack.position.set((X1 + X2) / 2, Y_PIPE_CENTER, 0);
    this.cutawayGroup.add(pipeFluidBack);

    const pipeFluidFrontGeo = this.track(
      new THREE.PlaneGeometry(1, Y_PIPE_FLUID_TOP - Y_PIPE_FLUID_BOT),
    );
    this.pipeFluidFrontMesh = new THREE.Mesh(pipeFluidFrontGeo, fluidFrontMat);
    this.pipeFluidFrontMesh.position.set(
      (X1 + X2) / 2,
      (Y_PIPE_FLUID_TOP + Y_PIPE_FLUID_BOT) / 2,
      0.006,
    );
    this.pipeFluidFrontMesh.renderOrder = 1;
    this.cutawayGroup.add(this.pipeFluidFrontMesh);

    // Right fluid column (front slice meets horizontal pipe flush at Y_PIPE_FLUID_TOP)
    this.largeFluidBackMesh = new THREE.Mesh(unitHalfCylGeo, fluidBackMat);
    this.largeFluidBackMesh.position.set(X2, Y_CAVITY_BOT, 0);
    this.cutawayGroup.add(this.largeFluidBackMesh);

    this.largeFluidFrontMesh = new THREE.Mesh(unitFrontPlaneGeo, fluidFrontMat);
    this.largeFluidFrontMesh.position.set(X2, Y_PIPE_FLUID_TOP, 0.006);
    this.largeFluidFrontMesh.renderOrder = 1;
    this.cutawayGroup.add(this.largeFluidFrontMesh);

    this.largeMeniscusMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2, 0.032, 0.04)),
      meniscusMat,
    );
    this.largeMeniscusMesh.position.set(X2, Y_FLUID_EQUIL, 0.01);
    this.cutawayGroup.add(this.largeMeniscusMesh);

    // 4. Coplanar Small Piston, Fixed Vertical Rod & Bolted Left Pump Station (strictly on Z = 0)
    this.smallPistonGroup = new THREE.Group();
    this.scene.add(this.smallPistonGroup);

    this.smallPistonUndergroundGroup = new THREE.Group();
    this.smallPistonGroup.add(this.smallPistonUndergroundGroup);

    const rubberSealMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.9,
        metalness: 0.05,
      }),
    );

    // Cutaway half-cylinder small piston head (hidden when showCutaway === false)
    const smallPistonHead = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          R1_VIS,
          R1_VIS,
          0.42,
          28,
          1,
          false,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      darkSteelMat,
    );
    smallPistonHead.position.y = 0.21;
    this.smallPistonUndergroundGroup.add(smallPistonHead);

    const smallPistonFrontFace = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(R1_VIS * 2, 0.42, 0.03)),
      darkSteelMat,
    );
    smallPistonFrontFace.position.set(0, 0.21, 0);
    this.smallPistonUndergroundGroup.add(smallPistonFrontFace);

    [0.09, 0.33].forEach((ySeal) => {
      const sealStrip = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(R1_VIS * 2 + 0.015, 0.04, 0.05)),
        rubberSealMat,
      );
      sealStrip.position.set(0, ySeal, 0);
      this.smallPistonUndergroundGroup.add(sealStrip);
    });

    // Flanged steel collar bolted firmly to center top face of small piston (y = 0.42)
    const pistonTopCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.105, 0.125, 0.07, 20)),
      darkSteelMat,
    );
    pistonTopCollar.position.set(0, 0.455, 0);
    this.smallPistonUndergroundGroup.add(pistonTopCollar);

    // Strictly vertical chrome connecting rod fixed from small piston straight through floor gland to lever mid-joint
    const yJointMax = Y_PIVOT + L_ROD * TAN_THETA_MAX;
    const verticalRodLength = yJointMax - (Y_FLUID_EQUIL + 0.42);
    const smallVerticalRod = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.055, 0.055, verticalRodLength, 20)),
      chromeMat,
    );
    smallVerticalRod.position.set(0, 0.42 + verticalRodLength / 2, 0);
    smallVerticalRod.castShadow = true;
    this.smallPistonGroup.add(smallVerticalRod);

    // Top clevis yoke locked directly around the lever mid-joint pin at (X1, yJoint, 0)
    const smallClevis = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.16, 0.18, 0.16)),
      darkSteelMat,
    );
    smallClevis.position.set(0, 0.42 + verticalRodLength, 0);
    this.smallPistonGroup.add(smallClevis);

    // Shared hex anchor bolt geometry for bolted steel baseplates & floor flanges
    const anchorBoltGeo = this.track(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 6));
    const smallBoltGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.024, 6));

    // 4A. Left Pump Station Bolted Steel Baseplate — Cutaway Mode (flush behind Z <= 0, notched cleanly around small bore)
    this.pumpBaseCutawayGroup = new THREE.Group();
    this.scene.add(this.pumpBaseCutawayGroup);

    const cutawaySkidShape = new THREE.Shape();
    const skidNotchR = smallBoreR + 0.035;
    cutawaySkidShape.moveTo(-4.48, 0.01);
    cutawaySkidShape.lineTo(X1 - skidNotchR, 0.01);
    cutawaySkidShape.absarc(X1, 0, skidNotchR, Math.PI, 0, true);
    cutawaySkidShape.lineTo(-2.22, 0.01);
    cutawaySkidShape.lineTo(-2.22, 0.54);
    cutawaySkidShape.lineTo(-4.48, 0.54);
    cutawaySkidShape.closePath();

    const cutawaySkidMesh = new THREE.Mesh(
      this.track(
        new THREE.ExtrudeGeometry(cutawaySkidShape, {
          depth: 0.058,
          bevelEnabled: false,
          curveSegments: 24,
        }),
      ),
      darkSteelMat,
    );
    cutawaySkidMesh.rotation.x = -Math.PI / 2;
    cutawaySkidMesh.position.set(0, 0.002, 0);
    cutawaySkidMesh.castShadow = true;
    cutawaySkidMesh.receiveShadow = true;
    this.pumpBaseCutawayGroup.add(cutawaySkidMesh);

    // Bolted steel pedestal flange for blue pivot post (cutaway mode)
    const cutawayPivotFlange = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.24, 0.28, 0.056, 24)),
      trimMetalMat,
    );
    cutawayPivotFlange.position.set(X_PIVOT, 0.088, 0);
    cutawayPivotFlange.castShadow = true;
    this.pumpBaseCutawayGroup.add(cutawayPivotFlange);

    // Half-gland steel collar around small cylinder mouth on skid plate (Z <= 0)
    const cutawaySmallGland = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          smallBoreR + 0.07,
          smallBoreR + 0.09,
          0.052,
          28,
          1,
          false,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      trimMetalMat,
    );
    cutawaySmallGland.position.set(X1, 0.086, 0);
    this.pumpBaseCutawayGroup.add(cutawaySmallGland);

    // Anchor bolts fastening the cutaway steel skid plate to the garage floor
    [
      [-4.34, -0.14],
      [-4.34, -0.44],
      [-3.45, -0.14],
      [-3.45, -0.44],
      [-2.36, -0.14],
      [-2.36, -0.44],
    ].forEach(([bx, bz]) => {
      const bolt = new THREE.Mesh(anchorBoltGeo, boltSteelMat);
      bolt.position.set(bx, 0.072, bz);
      this.pumpBaseCutawayGroup.add(bolt);
    });

    // 4B. Left Pump Station Bolted Steel Baseplate — Realistic Mode (full floor-mounted skid + sealed pump gland)
    this.pumpBaseRealisticGroup = new THREE.Group();
    this.scene.add(this.pumpBaseRealisticGroup);

    const realisticSkidPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.32, 0.06, 0.9)),
      darkSteelMat,
    );
    realisticSkidPlate.position.set((X_PIVOT + X1) / 2, 0.032, 0);
    realisticSkidPlate.castShadow = true;
    realisticSkidPlate.receiveShadow = true;
    this.pumpBaseRealisticGroup.add(realisticSkidPlate);

    // Chamfered top stiffening plate rim on skid
    const realisticSkidTrim = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.16, 0.016, 0.74)),
      trimMetalMat,
    );
    realisticSkidTrim.position.set((X_PIVOT + X1) / 2, 0.068, 0);
    realisticSkidTrim.receiveShadow = true;
    this.pumpBaseRealisticGroup.add(realisticSkidTrim);

    // 8 floor anchor bolts fastening the unified pump skid to the garage floor
    [
      [-4.4, -0.35],
      [-4.4, 0.35],
      [-3.36, -0.35],
      [-3.36, 0.35],
      [-2.32, -0.35],
      [-2.32, 0.35],
      [-4.4, 0],
      [-2.32, 0],
    ].forEach(([bx, bz]) => {
      const bolt = new THREE.Mesh(anchorBoltGeo, boltSteelMat);
      bolt.position.set(bx, 0.074, bz);
      this.pumpBaseRealisticGroup.add(bolt);
    });

    // Bolted pedestal collar around blue pivot post
    const realisticPivotFlange = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.24, 0.29, 0.06, 24)),
      trimMetalMat,
    );
    realisticPivotFlange.position.set(X_PIVOT, 0.1, 0);
    realisticPivotFlange.castShadow = true;
    this.pumpBaseRealisticGroup.add(realisticPivotFlange);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pBolt = new THREE.Mesh(smallBoltGeo, boltSteelMat);
      pBolt.position.set(
        X_PIVOT + Math.cos(ang) * 0.22,
        0.136,
        Math.sin(ang) * 0.22,
      );
      this.pumpBaseRealisticGroup.add(pBolt);
    }

    // Sealed floor-mounted hydraulic pump gland housing at (X1, 0, 0) wrapping the chrome vertical rod tightly
    const pumpFlangeBase = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 28)),
      darkSteelMat,
    );
    pumpFlangeBase.position.set(X1, 0.1, 0);
    pumpFlangeBase.castShadow = true;
    this.pumpBaseRealisticGroup.add(pumpFlangeBase);

    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const gBolt = new THREE.Mesh(smallBoltGeo, boltSteelMat);
      gBolt.position.set(
        X1 + Math.cos(ang) * 0.26,
        0.138,
        Math.sin(ang) * 0.26,
      );
      this.pumpBaseRealisticGroup.add(gBolt);
    }

    const pumpGlandCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.145, 0.185, 0.085, 24)),
      trimMetalMat,
    );
    pumpGlandCollar.position.set(X1, 0.17, 0);
    pumpGlandCollar.castShadow = true;
    this.pumpBaseRealisticGroup.add(pumpGlandCollar);

    // Rubber hydraulic wiper seal ring hugging the chrome rod (r = 0.055) at floor gland top
    const pumpRodWiper = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.066, 0.018, 12, 24)),
      rubberSealMat,
    );
    pumpRodWiper.rotation.x = Math.PI / 2;
    pumpRodWiper.position.set(X1, 0.214, 0);
    this.pumpBaseRealisticGroup.add(pumpRodWiper);

    // Blue Pivot Post rising from the bolted steel pedestal
    const pivotPost = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.11, 0.14, Y_PIVOT - 0.1, 22)),
      bluePostMat,
    );
    pivotPost.position.set(X_PIVOT, 0.1 + (Y_PIVOT - 0.1) / 2, 0);
    pivotPost.castShadow = true;
    this.scene.add(pivotPost);

    const pivotAxle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 20)),
      darkSteelMat,
    );
    pivotAxle.rotation.x = Math.PI / 2;
    pivotAxle.position.set(X_PIVOT, Y_PIVOT, 0);
    this.scene.add(pivotAxle);

    // Coplanar Lever Arm (pivots at (X_PIVOT, Y_PIVOT, 0) in Z = 0 plane)
    this.leverArmGroup = new THREE.Group();
    this.leverArmGroup.position.set(X_PIVOT, Y_PIVOT, 0);
    this.scene.add(this.leverArmGroup);

    const leverBeam = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(L_ARM + 0.08, 0.11, 0.11)),
      chromeMat,
    );
    leverBeam.position.set(L_ARM / 2, 0, 0);
    leverBeam.castShadow = true;
    this.leverArmGroup.add(leverBeam);

    // Machined slot guide along beam for the sliding vertical-rod joint pin
    const leverSlotGuide = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.28, 0.045, 0.125)),
      darkSteelMat,
    );
    leverSlotGuide.position.set(L_ROD + 0.07, 0, 0);
    this.leverArmGroup.add(leverSlotGuide);

    // Mid-span joint pin tracking exact vertical line X = X1 (local x = L_ROD / cos(theta))
    this.midPinMesh = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 16)),
      darkSteelMat,
    );
    this.midPinMesh.rotation.x = Math.PI / 2;
    this.midPinMesh.position.set(L_ROD, 0, 0);
    this.leverArmGroup.add(this.midPinMesh);

    // Glowing Orange/Amber Tactile Handle Grip at free end (L_ARM = 3.2)
    this.leverHandleGlowMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#f59e0b',
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.18,
      }),
    );

    this.leverHandleMesh = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.095, 0.095, 0.44, 20)),
      this.leverHandleGlowMat,
    );
    this.leverHandleMesh.rotation.z = Math.PI / 2;
    this.leverHandleMesh.position.set(L_ARM - 0.12, 0, 0);
    this.leverHandleMesh.castShadow = true;
    this.leverArmGroup.add(this.leverHandleMesh);

    const handleEndCap = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.115, 16, 12)),
      this.leverHandleGlowMat,
    );
    handleEndCap.position.set(L_ARM + 0.1, 0, 0);
    this.leverArmGroup.add(handleEndCap);

    // Invisible generous hit target around handle for pointer dragging
    this.leverHandleHitMesh = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.65, 12, 10)),
      this.track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    this.leverHandleHitMesh.position.set(L_ARM - 0.05, 0, 0);
    this.leverArmGroup.add(this.leverHandleHitMesh);

    // 5. Large Piston, Mirror-Chrome 1-Post Hydraulic Ram, Bolted Floor Flange & Red 2-Beam Lift with 4 Ramps
    this.largePistonGroup = new THREE.Group();
    this.largePistonGroup.position.set(X2, Y_FLUID_EQUIL, 0);
    this.scene.add(this.largePistonGroup);

    // Underground cutaway half-piston head (hidden when showCutaway === false)
    this.largePistonHalfGroup = new THREE.Group();
    this.largePistonGroup.add(this.largePistonHalfGroup);

    const largeHeadBack = new THREE.Mesh(
      this.track(
        new THREE.CylinderGeometry(
          0.98,
          0.98,
          0.45,
          44,
          1,
          false,
          Math.PI / 2,
          Math.PI,
        ),
      ),
      darkSteelMat,
    );
    largeHeadBack.position.y = 0.225;
    this.largePistonHalfGroup.add(largeHeadBack);

    const largeHeadFront = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.96, 0.45, 0.03)),
      darkSteelMat,
    );
    largeHeadFront.position.y = 0.225;
    this.largePistonHalfGroup.add(largeHeadFront);

    [0.1, 0.34].forEach((ySeal) => {
      const sealStrip = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(1.98, 0.04, 0.05)),
        rubberSealMat,
      );
      sealStrip.position.y = ySeal;
      this.largePistonHalfGroup.add(sealStrip);
    });

    // Mirror-Chrome Hydraulic 1-Post Ram Column rising vertically from the floor flange
    const ramShaft = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 36)),
      ramChromeMat,
    );
    ramShaft.position.y = 0.45 + 0.525; // bottom 0.45 -> top 1.50 (meets lift saddle at Y = 0.15 + h2VisDisplay)
    ramShaft.castShadow = true;
    this.largePistonGroup.add(ramShaft);

    // Machined top chrome ram mounting collar directly beneath the red lift saddle
    const ramTopCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.31, 0.28, 0.036, 28)),
      trimMetalMat,
    );
    ramTopCollar.position.y = 1.482;
    this.largePistonGroup.add(ramTopCollar);

    // Bolted Metallic Floor Flange Collar for the 1-Post Ram at (X2, 0, 0) (visible in Realistic Mode)
    this.rightBoltedFlangeGroup = new THREE.Group();
    this.rightBoltedFlangeGroup.position.set(X2, 0, 0);
    this.scene.add(this.rightBoltedFlangeGroup);

    const flangePlate = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.56, 0.59, 0.036, 36)),
      darkSteelMat,
    );
    flangePlate.position.y = 0.02;
    flangePlate.receiveShadow = true;
    flangePlate.castShadow = true;
    this.rightBoltedFlangeGroup.add(flangePlate);

    const flangeGlandCollar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.33, 0.37, 0.072, 32)),
      trimMetalMat,
    );
    flangeGlandCollar.position.y = 0.074;
    flangeGlandCollar.castShadow = true;
    this.rightBoltedFlangeGroup.add(flangeGlandCollar);

    // Hydraulic rubber wiper seal ring hugging the chrome ram tightly at the floor collar
    const ramFloorWiper = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.248, 0.022, 12, 32)),
      rubberSealMat,
    );
    ramFloorWiper.rotation.x = Math.PI / 2;
    ramFloorWiper.position.y = 0.112;
    this.rightBoltedFlangeGroup.add(ramFloorWiper);

    // 8 hex anchor bolts fastening the right 1-post flange collar to the garage floor
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8 + Math.PI / 8;
      const bolt = new THREE.Mesh(anchorBoltGeo, boltSteelMat);
      bolt.position.set(Math.cos(ang) * 0.46, 0.048, Math.sin(ang) * 0.46);
      this.rightBoltedFlangeGroup.add(bolt);
    }

    // Lift platform + Upgraded Red 2-Beam Wash-Bay Frame with 4 Inclined Drive-On Ramps + Sedan
    this.liftPlatformGroup = new THREE.Group();
    this.scene.add(this.liftPlatformGroup);

    // Heavy central red crossbeam saddle bolted onto the chrome ram top (local y = 0..0.155)
    const saddle = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.76, 0.15, 2.04)),
      redLiftMat,
    );
    saddle.position.set(0, 0.078, 0);
    saddle.castShadow = true;
    saddle.receiveShadow = true;
    this.liftPlatformGroup.add(saddle);

    // Structural underside gusset beam + center ram mounting hub
    const saddleHub = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 28)),
      darkSteelMat,
    );
    saddleHub.position.set(0, 0.02, 0);
    this.liftPlatformGroup.add(saddleHub);

    // Shared geometries for the 4 inclined red drive-on ramps (front & rear of both rails)
    const rampPlateGeo = this.track(new THREE.BoxGeometry(0.62, 0.055, 0.38));
    const rampBevelTipGeo = this.track(new THREE.BoxGeometry(0.075, 0.024, 0.38));
    const rampTreadRibGeo = this.track(new THREE.BoxGeometry(0.024, 0.012, 0.31));
    const rampHingePinGeo = this.track(new THREE.CylinderGeometry(0.024, 0.024, 0.41, 12));
    const rampAngleRad = (21 * Math.PI) / 180;

    // Two parallel red lift beams under wheel tracks (Z = +/- 0.84) + front/rear inclined drive-on ramps
    [-0.84, 0.84].forEach((zRail) => {
      const rail = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(4.56, 0.12, 0.38)),
        redLiftMat,
      );
      rail.position.set(0, 0.12, zRail);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.liftPlatformGroup.add(rail);

      // Subtle raised outer safety wheel-guide lip along each red beam
      const sideLip = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(4.52, 0.036, 0.028)),
        redLiftMat,
      );
      sideLip.position.set(0, 0.198, zRail + (zRail > 0 ? 0.176 : -0.176));
      sideLip.castShadow = true;
      this.liftPlatformGroup.add(sideLip);

      // Front & rear rubber tire stoppers on lift rails
      [-2.18, 2.18].forEach((xStop) => {
        const stopper = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.09, 0.055, 0.31)),
          rubberSealMat,
        );
        stopper.position.set(xStop, 0.205, zRail);
        this.liftPlatformGroup.add(stopper);
      });

      // Front (+1) and Rear (-1) inclined red steel drive-on ramps hinged cleanly to each rail end
      [-1, 1].forEach((endSign) => {
        const rampGroup = new THREE.Group();
        rampGroup.position.set(endSign * 2.28, 0.18, zRail);
        rampGroup.rotation.z = -endSign * rampAngleRad;
        this.liftPlatformGroup.add(rampGroup);

        const rampPlate = new THREE.Mesh(rampPlateGeo, redLiftMat);
        rampPlate.position.set(endSign * 0.31, -0.0275, 0);
        rampPlate.castShadow = true;
        rampPlate.receiveShadow = true;
        rampGroup.add(rampPlate);

        // Tapered approach tip lip at outer end of ramp
        const rampTip = new THREE.Mesh(rampBevelTipGeo, darkSteelMat);
        rampTip.position.set(endSign * 0.635, -0.042, 0);
        rampGroup.add(rampTip);

        // 4 anti-slip steel tread ribs across the inclined ramp surface
        [0.12, 0.25, 0.38, 0.51].forEach((dist) => {
          const rib = new THREE.Mesh(rampTreadRibGeo, darkSteelMat);
          rib.position.set(endSign * dist, 0.005, 0);
          rampGroup.add(rib);
        });

        // Hinge pin connecting ramp to red lift rail
        const hingePin = new THREE.Mesh(rampHingePinGeo, darkSteelMat);
        hingePin.rotation.x = Math.PI / 2;
        hingePin.position.set(0, -0.032, 0);
        rampGroup.add(hingePin);
      });
    });

    // Soft contact shadow directly on rails under sedan
    const contactShadowTex = this.track(createContactShadowTexture());
    const contactShadow = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(4.4, 1.9)),
      this.track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.45,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      ),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.188, 0);
    this.liftPlatformGroup.add(contactShadow);

    // Composite Luxury Black Mercedes-Maybach S-Class Sedan resting flush on rails (local y = 0.18)
    const sedanModel = createSportSedanModel();
    sedanModel.position.set(0, 0.18, 0);
    this.liftPlatformGroup.add(sedanModel);
    // Track car geometries, materials & textures for clean GPU disposal
    const trackedCarResources = new Set<{ dispose: () => void }>();
    sedanModel.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        trackedCarResources.add(obj.geometry);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          trackedCarResources.add(m);
          if ('map' in m && m.map instanceof THREE.Texture) {
            trackedCarResources.add(m.map);
          }
        });
      }
    });
    trackedCarResources.forEach((res) => this.track(res));

    // Lift Elevation Bar Indicator on floor beside lift (shifted cleanly past front ramps)
    const gapGeo = this.track(new THREE.BoxGeometry(0.14, 1, 0.14));
    gapGeo.translate(0, 0.5, 0);
    this.liftGapMarkerMesh = new THREE.Mesh(
      gapGeo,
      this.track(
        new THREE.MeshBasicMaterial({
          color: '#10b981',
          transparent: true,
          opacity: 0.8,
        }),
      ),
    );
    this.liftGapMarkerMesh.position.set(X2 + 3.12, 0, 0.32);
    this.scene.add(this.liftGapMarkerMesh);

    // 6. Precision Vertical Rulers (h1 downward inside cutaway on left, h2 upward on right)
    const h1RulerH = H1_VIS_MAX / (432 / 512);
    const h1RulerCenterY = Y_FLUID_EQUIL + (56 / 512) * h1RulerH - h1RulerH / 2;
    const h1RulerTex = this.track(
      createRulerTexture(45, 5, 'h₁ (cm)', '#0284c7', maxAniso, false),
    );
    const h1Ruler = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(0.4, h1RulerH)),
      this.track(new THREE.MeshBasicMaterial({ map: h1RulerTex })),
    );
    h1Ruler.position.set(X1 + 0.74, h1RulerCenterY, 0.04);
    this.cutawayGroup.add(h1Ruler);

    this.h1MarkerMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.28, 0.035, 0.05)),
      this.track(new THREE.MeshBasicMaterial({ color: '#ef4444' })),
    );
    this.h1MarkerMesh.position.set(X1 + 0.54, Y_FLUID_EQUIL, 0.06);
    this.cutawayGroup.add(this.h1MarkerMesh);

    const h2Span = 0.1 * VIS_PER_METER;
    const h2ScaleVisual = 3.0; // Matches 3x visual magnification mode
    const h2RulerH = (h2Span * h2ScaleVisual) / (432 / 512);
    const h2RulerCenterY = 0.15 + h2RulerH / 2 - (24 / 512) * h2RulerH;
    const h2RulerTex = this.track(
      createRulerTexture(10, 1, 'h₂ (cm)', '#059669', maxAniso, true),
    );
    const h2Ruler = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(0.36, h2RulerH)),
      this.track(new THREE.MeshBasicMaterial({ map: h2RulerTex })),
    );
    h2Ruler.position.set(X2 + 3.48, h2RulerCenterY, 0.04);
    this.scene.add(h2Ruler);

    this.h2MarkerMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.28, 0.035, 0.05)),
      this.track(new THREE.MeshBasicMaterial({ color: '#10b981' })),
    );
    this.h2MarkerMesh.position.set(X2 + 3.3, 0.15, 0.06);
    this.scene.add(this.h2MarkerMesh);

    // 7. Force Vector Arrows (F1, F2, P_load)
    this.vectorF1Group = this.createForceArrow('#ef4444', 'down');
    this.scene.add(this.vectorF1Group);

    this.vectorF2Group = this.createForceArrow('#10b981', 'up');
    this.scene.add(this.vectorF2Group);

    this.vectorLoadGroup = this.createForceArrow('#f59e0b', 'down');
    this.scene.add(this.vectorLoadGroup);

    // 8. Isotropic Pascal Pressure Arrows inside cutaway fluid
    this.buildPascalPressureArrows();
  }

  private rebuildCutawayArchitecture(areaRatio: number): void {
    const roundedRatio = Math.round(areaRatio);
    if (roundedRatio === this.lastBuiltBoreRatio) return;
    this.lastBuiltBoreRatio = roundedRatio;

    const r1Bore = R1_VIS + BORE_CLEARANCE;
    const r2Bore = R1_VIS * Math.sqrt(roundedRatio) + BORE_CLEARANCE;

    // 1. Rebuild Garage Floor as a solid 0.04-thick slab with two semicircular notches along Z = 0
    const floorShape = new THREE.Shape();
    floorShape.moveTo(-20, 0);
    floorShape.lineTo(X1 - r1Bore, 0);
    floorShape.absarc(X1, 0, r1Bore, Math.PI, 0, true);
    floorShape.lineTo(X2 - r2Bore, 0);
    floorShape.absarc(X2, 0, r2Bore, Math.PI, 0, true);
    floorShape.lineTo(20, 0);
    floorShape.lineTo(20, 20);
    floorShape.lineTo(-20, 20);
    floorShape.closePath();

    const newFloorGeo = new THREE.ExtrudeGeometry(floorShape, {
      depth: 0.04,
      bevelEnabled: false,
      curveSegments: 28,
    });
    this.garageFloorMesh.geometry.dispose();
    this.garageFloorMesh.geometry = newFloorGeo;

    // 2. Rebuild Outer Underground Cutaway Concrete Frame (top strictly at Y = -0.05 to prevent Z-fighting)
    const yConcreteTop = -0.05;
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-20, yConcreteTop);
    outerShape.lineTo(X1 - r1Bore, yConcreteTop);
    outerShape.lineTo(X1 - r1Bore, Y_CAVITY_BOT);
    outerShape.lineTo(X2 + r2Bore, Y_CAVITY_BOT);
    outerShape.lineTo(X2 + r2Bore, yConcreteTop);
    outerShape.lineTo(20, yConcreteTop);
    outerShape.lineTo(20, -6.0);
    outerShape.lineTo(-20, -6.0);
    outerShape.closePath();

    const newOuterGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 2.6,
      bevelEnabled: false,
    });
    this.cutawayOuterMesh.geometry.dispose();
    this.cutawayOuterMesh.geometry = newOuterGeo;

    // 3. Rebuild Central Concrete Island between left and right cylinders (top strictly at Y = -0.05)
    const islandShape = new THREE.Shape();
    islandShape.moveTo(X1 + r1Bore, yConcreteTop);
    islandShape.lineTo(X2 - r2Bore, yConcreteTop);
    islandShape.lineTo(X2 - r2Bore, Y_PIPE_TOP);
    islandShape.lineTo(X1 + r1Bore, Y_PIPE_TOP);
    islandShape.closePath();

    const newIslandGeo = new THREE.ExtrudeGeometry(islandShape, {
      depth: 2.6,
      bevelEnabled: false,
    });
    this.cutawayIslandMesh.geometry.dispose();
    this.cutawayIslandMesh.geometry = newIslandGeo;

    // 4. Rebuild Seamless Flush U-Shaped Cutaway Front Glass Pane
    const glassShape = new THREE.Shape();
    glassShape.moveTo(X1 - r1Bore, 0);
    glassShape.lineTo(X1 - r1Bore, Y_CAVITY_BOT);
    glassShape.lineTo(X2 + r2Bore, Y_CAVITY_BOT);
    glassShape.lineTo(X2 + r2Bore, 0);
    glassShape.lineTo(X2 - r2Bore, 0);
    glassShape.lineTo(X2 - r2Bore, Y_PIPE_TOP);
    glassShape.lineTo(X1 + r1Bore, Y_PIPE_TOP);
    glassShape.lineTo(X1 + r1Bore, 0);
    glassShape.closePath();

    const newGlassGeo = new THREE.ShapeGeometry(glassShape);
    this.cutawayGlassMesh.geometry.dispose();
    this.cutawayGlassMesh.geometry = newGlassGeo;

    // 5. Resize middle & right top ground border bars around open cylinder mouths (below floor surface)
    const midSpan = Math.max(0.05, X2 - r2Bore - (X1 + r1Bore));
    this.cutawayTopBorderMidMesh.scale.set(midSpan, 1, 1);
    this.cutawayTopBorderMidMesh.position.set(
      (X1 + r1Bore + X2 - r2Bore) / 2,
      -0.046,
      -0.012,
    );

    const rightSpan = Math.max(0.05, 20 - (X2 + r2Bore));
    this.cutawayTopBorderRightMesh.scale.set(rightSpan, 1, 1);
    this.cutawayTopBorderRightMesh.position.set(
      X2 + r2Bore + rightSpan / 2,
      -0.046,
      -0.012,
    );
  }

  private createForceArrow(
    colorHex: string,
    direction: 'up' | 'down',
  ): THREE.Group {
    const group = new THREE.Group();
    const mat = this.track(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.28,
        roughness: 0.3,
        metalness: 0.2,
      }),
    );

    const shaftGeo = this.track(
      new THREE.CylinderGeometry(0.048, 0.048, 0.72, 16),
    );
    shaftGeo.translate(0, 0.36, 0);
    const shaftMesh = new THREE.Mesh(shaftGeo, mat);
    shaftMesh.renderOrder = 5;
    group.add(shaftMesh);

    const headGeo = this.track(new THREE.ConeGeometry(0.12, 0.3, 18));
    headGeo.translate(0, 0.87, 0);
    const headMesh = new THREE.Mesh(headGeo, mat);
    headMesh.renderOrder = 5;
    group.add(headMesh);

    if (direction === 'down') {
      group.rotation.z = Math.PI;
    }

    return group;
  }

  private buildPascalPressureArrows(): void {
    const shaft = new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8);
    shaft.translate(0, 0.1, 0);
    const cone = new THREE.ConeGeometry(0.052, 0.11, 10);
    cone.translate(0, 0.24, 0);

    const merged = mergeGeometries([shaft, cone]);
    shaft.dispose();
    cone.dispose();
    this.track(merged);

    const mat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.1,
      }),
    );

    const dirs4 = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, -1, 0),
    ];

    // Left small cylinder interior
    [-3.1, -3.95].forEach((y) => {
      dirs4.forEach((d) => {
        this.pascalBaseDirs.push({
          pos: new THREE.Vector3(X1, y, 0.04),
          dir: d.clone(),
          zone: 'left',
        });
      });
    });

    // Horizontal connecting pipe at Y = -4.80
    [-1.5, -0.3, 0.9].forEach((x) => {
      [
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, -1, 0),
      ].forEach((d) => {
        this.pascalBaseDirs.push({
          pos: new THREE.Vector3(x, Y_PIPE_CENTER, 0.04),
          dir: d.clone(),
          zone: 'pipe',
        });
      });
    });

    // Right large cylinder interior & upward pressure against piston face
    [-2.8, -3.8].forEach((y) => {
      dirs4.forEach((d) => {
        this.pascalBaseDirs.push({
          pos: new THREE.Vector3(X2, y, 0.04),
          dir: d.clone(),
          zone: 'right',
        });
      });
    });

    [-0.65, -0.28, 0.28, 0.65].forEach((xFactor) => {
      this.pascalBaseDirs.push({
        pos: new THREE.Vector3(xFactor, -1.0, 0.04),
        dir: new THREE.Vector3(0, 1, 0),
        zone: 'right',
      });
    });

    this.pascalInstanced = new THREE.InstancedMesh(
      merged,
      mat,
      this.pascalBaseDirs.length,
    );
    this.pascalInstanced.frustumCulled = false;
    this.pascalInstanced.renderOrder = 3;
    this.pascalInstanced.computeBoundingSphere();
    this.scene.add(this.pascalInstanced);
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const handleResize = () => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(this.container);

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.leverHandleHitMesh, false);
      if (hits.length > 0) {
        this.isDraggingLever = true;
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
        this.applyLeverDragFromPointer();
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      if (this.isDraggingLever) {
        this.applyLeverDragFromPointer();
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 32) return;
      lastHoverCheck = now;

      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.leverHandleHitMesh, false);
      const hovering = hits.length > 0;
      if (hovering !== this.isHoveringLever) {
        this.isHoveringLever = hovering;
        canvas.style.cursor = hovering ? 'grab' : 'default';
        this.leverHandleGlowMat.emissiveIntensity = hovering ? 0.9 : 0.42;
      }
    };

    const onPointerUp = (e?: PointerEvent) => {
      if (this.isDraggingLever) {
        this.isDraggingLever = false;
        if (e) {
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        canvas.style.cursor = this.isHoveringLever ? 'grab' : 'default';
      }
      this.controls.enabled = true;
    };

    const onWindowBlur = () => {
      onPointerUp();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebGLContextLost();
    };

    const onContextRestored = () => {
      this.callbacks.onWebGLContextRestored();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.disposables.push({
      dispose: () => {
        resizeObserver.disconnect();
        window.removeEventListener('resize', handleResize);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('blur', onWindowBlur);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
      },
    });
  }

  private applyLeverDragFromPointer(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (!this.raycaster.ray.intersectPlane(_dragPlane, _rayHit)) return;

    // Exact angle theta = atan2(y_mouse - y0, x_mouse - x0) clamped to [-25 deg, +25 deg]
    const dx = Math.max(0.4, _rayHit.x - X_PIVOT);
    const dy = _rayHit.y - Y_PIVOT;
    const rawTheta = Math.atan2(dy, dx);
    const theta = THREE.MathUtils.clamp(rawTheta, -THETA_MAX, THETA_MAX);

    const yJointMax = Y_PIVOT + L_ROD * TAN_THETA_MAX;
    const yJoint = Y_PIVOT + L_ROD * Math.tan(theta);
    const h1Vis = Math.max(0, yJointMax - yJoint);
    const nextH1M = THREE.MathUtils.clamp(
      h1Vis / VIS_PER_METER,
      0,
      PHYSICS_CONSTANTS.H1_MAX_M,
    );

    const prevH1 = this.h1M;
    this.h1M = nextH1M;
    const deltaH1 = nextH1M - prevH1;
    this.currentVelocityH1 = Math.abs(deltaH1) * 20;

    // Synchronize F1 slider & pressure gauges smoothly with lever drag direction
    const f1Min =
      (this.params.carMass * PHYSICS_CONSTANTS.G) / this.params.areaRatio;
    if (deltaH1 > 0.001) {
      const speedBoost = Math.min(120, deltaH1 * 2400);
      const targetForce = Math.min(
        1000,
        Math.max(this.params.f1, Math.ceil(f1Min + 25 + speedBoost)),
      );
      if (Math.abs(targetForce - this.params.f1) >= 1) {
        this.params.f1 = targetForce;
        this.callbacks.onLeverDragForceBoost(targetForce);
      }
    } else if (deltaH1 < -0.002) {
      const lowerForce = Math.max(0, Math.floor(f1Min * 0.75));
      if (this.params.f1 > lowerForce) {
        this.params.f1 = lowerForce;
        this.callbacks.onLeverDragForceBoost(lowerForce);
      }
    }

    this.emitUiState(true);
  }

  private applyCutawayVisibility(): void {
    const showCut = this.params.showCutaway;
    this.cutawayGroup.visible = showCut;
    this.garageFloorMesh.visible = showCut;
    this.realisticFloorMesh.visible = !showCut;
    this.smallPistonUndergroundGroup.visible = showCut;
    this.largePistonHalfGroup.visible = showCut;
    this.pumpBaseCutawayGroup.visible = showCut;
    this.pumpBaseRealisticGroup.visible = !showCut;
    this.rightBoltedFlangeGroup.visible = !showCut;
    this.controls.maxPolarAngle = showCut
      ? (90 * Math.PI) / 180
      : (86 * Math.PI) / 180;
  }

  public setParams(nextParams: SimulationParams): void {
    const ratioChanged = nextParams.areaRatio !== this.params.areaRatio;
    const cutawayChanged = nextParams.showCutaway !== this.params.showCutaway;
    this.params = { ...nextParams };
    if (ratioChanged) {
      this.rebuildCutawayArchitecture(nextParams.areaRatio);
    }
    if (cutawayChanged) {
      this.applyCutawayVisibility();
      this.setCameraPreset(this.currentCameraPreset);
    }
    hydraulicAudio.setEnabled(nextParams.soundEnabled);
    this.emitUiState(true);
  }

  public resetStroke(): void {
    this.h1M = 0;
    this.currentVelocityH1 = 0;
    this.emitUiState(true);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.currentCameraPreset = preset;
    const targetMap = this.params.showCutaway
      ? CAMERA_TARGETS
      : REALISTIC_CAMERA_TARGETS;
    const cfg = targetMap[preset];
    this.targetCamPos.copy(cfg.pos);
    this.targetCamLook.copy(cfg.target);
    this.cameraAnimating = true;
  }

  private emitUiState(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastUiEmit < 105) return;
    this.lastUiEmit = now;
    const derived = computeDerivedPhysics(this.params, this.h1M);
    this.callbacks.onFrameUpdate(derived);
  }

  private updateVisuals(dt: number): void {
    this.visRatio = THREE.MathUtils.damp(
      this.visRatio,
      this.params.areaRatio,
      12,
      dt,
    );
    const r2Vis = R1_VIS * Math.sqrt(this.visRatio);
    const r2Bore = r2Vis + BORE_CLEARANCE;

    // 1. Physical h1 & h2 (plus optional 3x visual magnification for readability)
    const h1Vis = this.h1M * VIS_PER_METER;
    const h2VisReal = h1Vis / this.visRatio;
    const h2VisDisplay = this.params.visualMagnify3x
      ? h2VisReal * 3.0
      : h2VisReal;

    const y1Surface = Y_FLUID_EQUIL - h1Vis;
    const y2Surface = Y_FLUID_EQUIL + h2VisDisplay;

    // 2. Fluid Columns & Seamless U-Shaped Cutaway Front Slice
    const leftBackH = Math.max(0.2, y1Surface - Y_CAVITY_BOT);
    const leftFrontH = Math.max(0.05, y1Surface - Y_PIPE_FLUID_TOP);
    this.smallFluidBackMesh.scale.set(R1_VIS, leftBackH, R1_VIS);
    this.smallFluidFrontMesh.scale.set(R1_VIS, leftFrontH, 1);
    this.smallMeniscusMesh.position.set(X1, y1Surface, 0.01);

    const rightBackH = Math.max(0.2, y2Surface - Y_CAVITY_BOT);
    const rightFrontH = Math.max(0.05, y2Surface - Y_PIPE_FLUID_TOP);
    this.largeFluidBackMesh.scale.set(r2Vis, rightBackH, r2Vis);
    this.largeFluidFrontMesh.scale.set(r2Vis, rightFrontH, 1);
    this.largeMeniscusMesh.scale.set(r2Vis, 1, 1);
    this.largeMeniscusMesh.position.set(X2, y2Surface, 0.01);

    const uLeftEdge = X1 - R1_VIS;
    const uRightEdge = X2 + r2Vis;
    this.pipeFluidFrontMesh.scale.set(uRightEdge - uLeftEdge, 1, 1);
    this.pipeFluidFrontMesh.position.x = (uLeftEdge + uRightEdge) / 2;

    // 3. Large Cylinder Liner & Piston Scale
    this.largeCylLinerGroup.scale.set(r2Bore, 1, r2Bore);
    this.largePistonHalfGroup.scale.set(r2Vis, 1, r2Vis);

    // 4. Coplanar Small Piston & Lever Kinematics (strictly Z = 0, locked vertical rod)
    this.smallPistonGroup.position.set(X1, y1Surface, 0);

    const yJointMax = Y_PIVOT + L_ROD * TAN_THETA_MAX;
    const yJointTarget = yJointMax - h1Vis;
    const tanTheta = THREE.MathUtils.clamp(
      (yJointTarget - Y_PIVOT) / L_ROD,
      -TAN_THETA_MAX,
      TAN_THETA_MAX,
    );
    const theta = Math.atan(tanTheta);
    this.leverArmGroup.rotation.z = theta;
    this.midPinMesh.position.x = L_ROD / Math.cos(theta);

    // 5. Large Piston, Chrome Lift Ram & Red 2-Beam Lift + White Sport Sedan
    this.largePistonGroup.position.set(X2, y2Surface, 0);
    // Ram shaft top is at y2Surface + 1.50; at h2 = 0 (y2Surface = -1.35) -> Y = 0.15
    this.liftPlatformGroup.position.set(X2, 0.15 + h2VisDisplay, 0);

    // Lift elevation bar
    this.liftGapMarkerMesh.visible = h2VisDisplay > 0.004;
    this.liftGapMarkerMesh.scale.set(1, Math.max(0.004, h2VisDisplay), 1);

    const pressureKpa = this.params.f1 / PHYSICS_CONSTANTS.S1_M2 / 1000;

    // 6. Force Vector Arrows (F1, F2, P_xe — clean separation in both Cutaway & Realistic modes)
    const showVecs = this.params.showForceVectors;
    const showCut = this.params.showCutaway;
    this.vectorF1Group.visible = showVecs && this.params.f1 > 5;
    this.vectorF2Group.visible = showVecs && this.params.f1 > 5;
    this.vectorLoadGroup.visible = showVecs;

    if (showVecs) {
      const f1Scale = THREE.MathUtils.clamp(
        0.52 + (this.params.f1 / 1000) * 0.85,
        0.42,
        1.35,
      );
      const f2N = this.params.f1 * this.params.areaRatio;
      const f2Scale = THREE.MathUtils.clamp(
        0.62 + (f2N / 25000) * 1.25,
        0.55,
        1.85,
      );

      if (showCut) {
        // Cutaway mode: F1 (red) directly under small piston pointing DOWN
        this.vectorF1Group.position.set(X1, y1Surface - 0.01, 0.14);
        this.vectorF1Group.scale.setScalar(f1Scale);

        // Cutaway mode: F2 (green) centered directly beneath bottom face of large piston pointing UP
        this.vectorF2Group.position.set(
          X2,
          y2Surface - 0.03 - 1.02 * f2Scale,
          0.14,
        );
        this.vectorF2Group.scale.setScalar(f2Scale);
      } else {
        // Realistic garage mode: F1 (red) pointing DOWN directly onto lever push-rod clevis above floor
        const f1RealScale = THREE.MathUtils.clamp(f1Scale * 0.8, 0.4, 1.02);
        this.vectorF1Group.position.set(
          X1,
          yJointTarget + 0.16 + 1.02 * f1RealScale,
          0.16,
        );
        this.vectorF1Group.scale.setScalar(f1RealScale);

        // Realistic garage mode: F2 (green) centered on lift ram axis directly beneath the red lift platform/saddle
        const saddleBottomY = 0.15 + h2VisDisplay;
        if (saddleBottomY >= 0.48) {
          const f2RealScale = THREE.MathUtils.clamp(
            (saddleBottomY - 0.08) / 1.02,
            0.4,
            Math.min(f2Scale, 1.35),
          );
          this.vectorF2Group.position.set(
            X2,
            saddleBottomY - 0.02 - 1.02 * f2RealScale,
            0.36,
          );
          this.vectorF2Group.scale.setScalar(f2RealScale);
        } else {
          const f2CompactScale = 0.42;
          this.vectorF2Group.position.set(X2, 0.04, 0.36);
          this.vectorF2Group.scale.setScalar(f2CompactScale);
        }
      }

      // P_xe (amber/yellow): always above car roof pointing DOWN, cleanly separated from F2 below
      const loadN = this.params.carMass * PHYSICS_CONSTANTS.G;
      const loadScale = THREE.MathUtils.clamp(
        0.55 + (loadN / 25000) * 1.15,
        0.48,
        1.7,
      );
      const yCarRoof = 0.15 + h2VisDisplay + 0.18 + 1.45;
      this.vectorLoadGroup.position.set(
        X2 - 0.12,
        yCarRoof + 0.08 + 1.02 * loadScale,
        0,
      );
      this.vectorLoadGroup.scale.setScalar(loadScale);
    }

    // 8. Pascal Isotropic Pressure Arrows (InstancedMesh inside cutaway fluid — hidden in Realistic Mode)
    this.pascalInstanced.visible =
      showCut && this.params.showPascalArrows && pressureKpa > 1;
    if (this.pascalInstanced.visible) {
      const arrowScale = THREE.MathUtils.clamp(
        0.48 + (pressureKpa / 500) * 0.85,
        0.35,
        1.35,
      );
      if (pressureKpa < 200) {
        _colorTmp.lerpColors(_colLow, _colMid, pressureKpa / 200);
      } else {
        _colorTmp.lerpColors(
          _colMid,
          _colHigh,
          Math.min(1, (pressureKpa - 200) / 300),
        );
      }

      for (let i = 0; i < this.pascalBaseDirs.length; i++) {
        const item = this.pascalBaseDirs[i];
        _vecA.copy(item.pos);
        if (item.zone === 'right') {
          if (item.pos.y > -1.2) {
            _vecA.x = X2 + item.pos.x * r2Vis * 0.72;
            _vecA.y = y2Surface - 0.34;
          } else {
            _vecA.x = X2;
          }
        }
        _quat.setFromUnitVectors(_upAxis, item.dir);
        _scaleVec.setScalar(arrowScale);
        _mat4.compose(_vecA, _quat, _scaleVec);
        this.pascalInstanced.setMatrixAt(i, _mat4);
        this.pascalInstanced.setColorAt(i, _colorTmp);
      }
      this.pascalInstanced.instanceMatrix.needsUpdate = true;
      if (this.pascalInstanced.instanceColor) {
        this.pascalInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 9. Height Ruler Indicator Markers
    this.h1MarkerMesh.position.set(X1 + 0.54, y1Surface, 0.06);
    const h2MarkerOffset = this.params.visualMagnify3x
      ? h2VisDisplay
      : h2VisReal * 3.0;
    this.h2MarkerMesh.position.set(
      X2 + 3.3,
      0.15 + Math.min(0.1 * VIS_PER_METER * 3.0, h2MarkerOffset),
      0.06,
    );
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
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

      const dt = Math.min(this.clock.getDelta(), 0.05);

      if (!this.isDraggingLever) {
        const { nextH1, velocityH1 } = stepPistonStroke(
          this.h1M,
          this.params,
          dt,
        );
        if (Math.abs(nextH1 - this.h1M) > 1e-6) {
          this.h1M = nextH1;
          this.currentVelocityH1 = Math.abs(velocityH1);
          this.emitUiState(false);
        } else {
          this.currentVelocityH1 = THREE.MathUtils.damp(
            this.currentVelocityH1,
            0,
            12,
            dt,
          );
        }
      }

      const pressureKpa = this.params.f1 / PHYSICS_CONSTANTS.S1_M2 / 1000;
      hydraulicAudio.update(this.currentVelocityH1, pressureKpa);

      if (this.cameraAnimating) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.targetCamPos.x,
          7,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.targetCamPos.y,
          7,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.targetCamPos.z,
          7,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.targetCamLook.x,
          7,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.targetCamLook.y,
          7,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.targetCamLook.z,
          7,
          dt,
        );

        if (
          this.camera.position.distanceTo(this.targetCamPos) < 0.02 &&
          this.controls.target.distanceTo(this.targetCamLook) < 0.02
        ) {
          this.cameraAnimating = false;
        }
      }

      this.controls.update();
      this.updateVisuals(dt);
      this.renderer.render(this.scene, this.camera);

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
    hydraulicAudio.update(0, 0);
    hydraulicAudio.setEnabled(false);

    this.garageFloorMesh.geometry.dispose();
    this.cutawayOuterMesh.geometry.dispose();
    this.cutawayIslandMesh.geometry.dispose();
    this.cutawayGlassMesh.geometry.dispose();

    this.controls.dispose();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
