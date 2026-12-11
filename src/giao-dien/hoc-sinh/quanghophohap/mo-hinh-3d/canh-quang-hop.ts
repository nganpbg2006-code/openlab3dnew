import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeSimulationMetrics,
  type LabelId,
  type SimulationParams,
  type ViewMode,
} from '../kieu-du-lieu/mo-phong';
import { createProceduralTextures } from './van-thu-tuc';
import { buildEnvironment } from './xay-dung-moi-truong';
import { buildPlant } from './xay-dung-cay';
import { buildFlowSystem } from './xay-dung-he-thong-dong-chay';

const _proj = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _sunColorDay = new THREE.Color('#fff5d6');
const _sunColorDusk = new THREE.Color('#ff9d52');
const _hemiSkyDay = new THREE.Color('#a3d8ff');
const _hemiSkyNight = new THREE.Color('#3b5582');
const _hemiGroundDay = new THREE.Color('#6b533b');
const _hemiGroundNight = new THREE.Color('#1a2235');

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PhotosynthesisScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTimestamp = 0;
  private simElapsed = 0;

  private params: SimulationParams;
  private labelElements: Partial<Record<LabelId, HTMLElement | null>> = {};

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.Fog;
  private envMapTexture: THREE.Texture;

  private textures: ReturnType<typeof createProceduralTextures>;
  private envRig: ReturnType<typeof buildEnvironment>;
  private plantRig: ReturnType<typeof buildPlant>;
  private flowRig: ReturnType<typeof buildFlowSystem>;

  // Camera transition state
  private isTransitioningCamera = false;
  private desiredCamPos = new THREE.Vector3();
  private desiredLookAt = new THREE.Vector3();
  private overviewAnchors: Record<LabelId, THREE.Vector3>;
  private leafAnchors: Record<LabelId, THREE.Vector3>;

  private onResizeBound: () => void;
  private resizeObserver: ResizeObserver;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onControlsStartBound: () => void;

  constructor(
    container: HTMLElement,
    initialParams: SimulationParams,
    onContextStatusChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.isSoftwareGl = detectSoftwareWebGL();
    document.documentElement.dataset.hwGl = this.isSoftwareGl ? 'false' : 'true';

    // Renderer setup following Three.js r160+ PBR & Software-WebGL guard standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & horizon-matched fog
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog('#def3ff', 22, 62);
    this.scene.fog = this.fog;

    // Procedural Studio RoomEnvironment for crisp PBR shading on every device
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMapTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envMapTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    this.computeCameraPreset(this.params.viewMode, width, height, _targetCamPos, _targetLookAt);
    this.camera.position.copy(_targetCamPos);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(_targetLookAt);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.minDistance = 1.65;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minPolarAngle = 0.18;
    this.controls.update();

    this.onControlsStartBound = () => {
      this.isTransitioningCamera = false;
    };
    this.controls.addEventListener('start', this.onControlsStartBound);

    // 3-Point Warm/Cool Natural Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa3d8ff, 0x6b533b, 0.92);
    this.hemiLight.position.set(0, 20, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d6, 2.35);
    this.sunLight.position.set(-7.5, 11, 6.5);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 34;
    const d = 9.0;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xcceeff, 0.68);
    this.rimLight.position.set(8.5, 7.2, -7.5);
    this.scene.add(this.rimLight);

    // Build Procedural Textures, Environment, Composite Plant, and Matter/Energy Flow System
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.envRig = buildEnvironment(this.textures);
    this.plantRig = buildPlant(this.textures);
    this.flowRig = buildFlowSystem(this.plantRig);

    this.scene.add(this.envRig.group);
    this.scene.add(this.plantRig.group);
    this.scene.add(this.flowRig.group);

    // 3D Label World Anchors (Carefully positioned to avoid overlap in both Overview & Leaf Zoom)
    const hc = this.plantRig.heroLeafCenter;
    const hm = this.plantRig.heroMitochondriaCenter;
    const hs = this.plantRig.heroStomataPoints;
    const gs = this.plantRig.germinatingSeedPos;
    this.overviewAnchors = {
      sunlight: new THREE.Vector3(-3.65, 5.85, -0.7),
      co2: new THREE.Vector3(4.85, 4.15, 0.9),
      o2: new THREE.Vector3(2.85, 7.05, 0.45),
      organic: new THREE.Vector3(1.65, 1.38, 0.45),
      water: new THREE.Vector3(-2.85, -1.78, 0.2),
      chlorophyll: hc.clone().add(new THREE.Vector3(0, 0.2, 0.1)),
      stomata: hs[0].clone().add(new THREE.Vector3(-0.1, 0.14, 0.1)),
      mitochondria: hm.clone().add(new THREE.Vector3(0.18, 0.2, 0.12)),
      atp: new THREE.Vector3(-1.45, 5.75, 0.55),
      germination: gs.clone().add(new THREE.Vector3(0.42, -0.72, 0.2)),
      respO2: new THREE.Vector3(4.75, 4.78, 0.65),
      respCo2: new THREE.Vector3(1.45, 7.35, 0.45),
    };

    this.leafAnchors = {
      sunlight: hc.clone().add(new THREE.Vector3(-0.72, 0.62, -0.18)),
      co2: hs[1].clone().add(new THREE.Vector3(0.46, 0.18, 0.18)),
      o2: hs[2].clone().add(new THREE.Vector3(0.42, 0.68, 0.22)),
      organic: hc.clone().add(new THREE.Vector3(-0.56, -0.28, -0.45)),
      water: new THREE.Vector3(0.15, -1.2, 0.2),
      chlorophyll: hc.clone().add(new THREE.Vector3(-0.22, 0.12, 0.06)),
      stomata: hs[0].clone().add(new THREE.Vector3(-0.24, 0.1, 0.08)),
      mitochondria: hm.clone().add(new THREE.Vector3(0.22, 0.08, 0.12)),
      atp: hm.clone().add(new THREE.Vector3(0.06, 0.46, 0.12)),
      germination: gs.clone(),
      respO2: hs[1].clone().add(new THREE.Vector3(0.56, 0.24, 0.32)),
      respCo2: hs[2].clone().add(new THREE.Vector3(0.48, 0.72, 0.32)),
    };

    // Pre-compile shaders on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event Listeners
    this.onResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onResizeBound);
    this.resizeObserver = new ResizeObserver(this.onResizeBound);
    this.resizeObserver.observe(this.container);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      onContextStatusChange?.(true);
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      onContextStatusChange?.(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
      false,
    );

    // Start animation loop
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private computeCameraPreset(
    mode: ViewMode,
    width: number,
    height: number,
    outPos: THREE.Vector3,
    outTarget: THREE.Vector3,
  ) {
    const aspect = width / Math.max(1, height);
    const isNarrow = aspect < 0.85;

    if (mode === 'leaf') {
      const hc = this.plantRig.heroLeafCenter;
      const zoomDist = isNarrow ? 2.65 : 2.15;
      outPos.set(hc.x + 0.42, hc.y + 1.08, hc.z + zoomDist);
      outTarget.set(hc.x, hc.y - 0.04, hc.z);
    } else {
      // Overview frames Sun (top-left), full majestic shade tree dome, trunk, and 3-layer soil + root cutaway
      const distZ = isNarrow ? 20.4 : aspect < 1.25 ? 17.2 : 15.2;
      const offsetX = aspect >= 1.25 ? -0.95 : 0.0;
      outPos.set(offsetX + 0.35, 2.55, distZ);
      outTarget.set(offsetX, 1.62, -0.35);
    }
  }

  public setParams(next: SimulationParams) {
    const prevView = this.params.viewMode;
    this.params = { ...next };

    if (next.viewMode !== prevView) {
      this.transitionToView(next.viewMode);
    }
  }

  public transitionToView(mode: ViewMode) {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.computeCameraPreset(mode, w, h, this.desiredCamPos, this.desiredLookAt);
    this.isTransitioningCamera = true;
  }

  public registerLabelElement(id: LabelId, el: HTMLElement | null) {
    this.labelElements[id] = el;
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void) {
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
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateLabelProjections() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const show = this.params.showLabels;
    const anchors =
      this.params.viewMode === 'leaf' ? this.leafAnchors : this.overviewAnchors;

    const keys = Object.keys(this.labelElements) as LabelId[];
    for (const id of keys) {
      const el = this.labelElements[id];
      if (!el) continue;

      if (!show) {
        el.style.opacity = '0';
        continue;
      }

      const worldPt = anchors[id];
      if (!worldPt) continue;

      _proj.copy(worldPt).project(this.camera);
      const inFront = _proj.z > -1 && _proj.z < 1;
      const sx = (_proj.x * 0.5 + 0.5) * width;
      const sy = (-_proj.y * 0.5 + 0.5) * height;

      // Clamp comfortably inside viewport margins so Vietnamese labels never clip off screen
      const padX = 86;
      const padTop = 58;
      const padBottom = 88;
      const onScreen =
        inFront && sx > -40 && sx < width + 40 && sy > -20 && sy < height + 20;

      if (!onScreen) {
        el.style.opacity = '0';
        continue;
      }

      const cx = Math.max(padX, Math.min(width - padX, sx));
      const cy = Math.max(padTop, Math.min(height - padBottom, sy));
      el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = '1';
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = Math.min(0.06, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (!this.contextLost) {
      const speedMult = Math.max(0.1, Math.min(3, this.params.speed));
      const simDelta = this.params.isPlaying ? rawDelta * speedMult : 0;
      if (this.params.isPlaying) {
        this.simElapsed += simDelta;
      }

      const metrics = computeSimulationMetrics(this.params);
      const lightNorm = this.params.lightIntensity / 100;
      const moistureNorm = this.params.soilMoisture / 100;
      const co2Norm = this.params.co2Level / 100;
      const oxygenNorm = this.params.oxygenLevel / 100;
      const photoNorm = metrics.photosynthesis.rate / 100;
      const respNorm = metrics.respiration.rate / 100;
      const atpNorm = metrics.respiration.atpYield / 100;
      const isAnaerobic = metrics.respiration.pathway === 'anaerobic';
      const showPhoto = this.params.processMode === 'photosynthesis';
      const showResp = this.params.processMode === 'respiration';

      // 1. Update Environment (Sky, Sun, Clouds, 3-layer Soil, Floodwater & Grass)
      const { skyHorizonColor, sunPos } = this.envRig.update(
        this.simElapsed,
        simDelta,
        lightNorm,
        moistureNorm,
        metrics.waterlogFactor,
        this.params.isPlaying,
      );
      this.fog.color.copy(skyHorizonColor);

      // 2. Sync 3-point Natural Lighting to Light Intensity (Day -> Dusk -> Night)
      this.sunLight.position.set(sunPos.x * 1.15, Math.max(2.0, sunPos.y * 1.35), 6.2);
      this.sunLight.intensity = 0.08 + Math.pow(lightNorm, 0.8) * 2.45;
      this.sunLight.color.copy(_sunColorDusk).lerp(_sunColorDay, Math.min(1, lightNorm * 1.3));

      this.hemiLight.color.copy(_hemiSkyNight).lerp(_hemiSkyDay, lightNorm);
      this.hemiLight.groundColor.copy(_hemiGroundNight).lerp(_hemiGroundDay, lightNorm);
      this.hemiLight.intensity = 0.48 + lightNorm * 0.64;
      this.rimLight.intensity = 0.32 + lightNorm * 0.52;

      // 3. Update Composite Botanical Plant (Leaves, Wilt, Chloroplasts, Mitochondria, Flowers, Seed)
      this.plantRig.update(
        this.simElapsed,
        lightNorm,
        metrics.wiltFactor,
        photoNorm,
        respNorm,
        atpNorm,
        showPhoto,
        showResp,
        this.params.isPlaying,
      );

      // 4. Update Continuous Matter & Energy Particle Flows (Photosynthesis + Respiration)
      this.flowRig.update(
        simDelta,
        this.simElapsed,
        this.params.processMode,
        lightNorm,
        moistureNorm,
        co2Norm,
        oxygenNorm,
        photoNorm,
        respNorm,
        atpNorm,
        isAnaerobic,
        sunPos,
        this.params.isPlaying,
      );

      // 5. Smooth Damped Camera Preset Transition
      if (this.isTransitioningCamera) {
        const lambda = 5.4;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredCamPos.x,
          lambda,
          rawDelta,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredCamPos.y,
          lambda,
          rawDelta,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredCamPos.z,
          lambda,
          rawDelta,
        );

        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredLookAt.x,
          lambda,
          rawDelta,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredLookAt.y,
          lambda,
          rawDelta,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredLookAt.z,
          lambda,
          rawDelta,
        );

        if (
          this.camera.position.distanceToSquared(this.desiredCamPos) < 0.002 &&
          this.controls.target.distanceToSquared(this.desiredLookAt) < 0.002
        ) {
          this.camera.position.copy(this.desiredCamPos);
          this.controls.target.copy(this.desiredLookAt);
          this.isTransitioningCamera = false;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.updateLabelProjections();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.onControlsStartBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );

    this.controls.dispose();
    this.envRig.dispose();
    this.plantRig.dispose();
    this.flowRig.dispose();
    this.textures.dispose();
    this.envMapTexture.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
