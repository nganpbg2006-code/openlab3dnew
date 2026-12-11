import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CabbageBeakerId,
  CabbageExperimentState,
  SceneMode,
  SoilAmendmentType,
} from '../du-lieu/khoa-hoc-ph';
import { createCabbageScene, CabbageSceneHandle } from './canh-bap-cai';
import { createHydrangeaScene, HydrangeaSceneHandle } from './canh-cam-tu-cau';

export interface LabEngineCallbacks {
  onSoilAmendmentClick: (type: SoilAmendmentType) => void;
  onCabbageStateChange: (state: CabbageExperimentState) => void;
  onWebglError?: () => void;
}

const CAMERA_PRESETS: Record<
  SceneMode,
  { pos: THREE.Vector3; target: THREE.Vector3; bgHex: string }
> = {
  hydrangea: {
    pos: new THREE.Vector3(0.15, 2.35, 5.45),
    target: new THREE.Vector3(0.0, 1.48, 0.0),
    bgHex: '#0a0f18',
  },
  cabbage: {
    pos: new THREE.Vector3(-0.02, 2.55, 7.25),
    target: new THREE.Vector3(-0.02, 0.96, 0.2),
    bgHex: '#080c14',
  },
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LabEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: LabEngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly hydrangea: HydrangeaSceneHandle;
  private readonly cabbage: CabbageSceneHandle;
  private readonly resizeObserver: ResizeObserver;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly bgColor = new THREE.Color(CAMERA_PRESETS.hydrangea.bgHex);
  private readonly targetBgColor = new THREE.Color(CAMERA_PRESETS.hydrangea.bgHex);
  private readonly camGoalPos = new THREE.Vector3().copy(CAMERA_PRESETS.hydrangea.pos);
  private readonly camGoalTarget = new THREE.Vector3().copy(CAMERA_PRESETS.hydrangea.target);

  private activeMode: SceneMode = 'hydrangea';
  private cameraGliding = false;
  private hoveredGroup: THREE.Object3D | null = null;
  private lastHoverCheck = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private disposed = false;
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;

  constructor(container: HTMLElement, callbacks: LabEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Studio RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = this.bgColor;
    this.scene.fog = new THREE.Fog(this.bgColor.getHex(), 12, 26);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Camera & OrbitControls
    const initialFov = width < 640 ? 50 : 38;
    this.camera = new THREE.PerspectiveCamera(initialFov, width / height, 0.1, 60);
    this.camera.position.copy(CAMERA_PRESETS.hydrangea.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.hydrangea.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 12.0;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.addEventListener('start', this.onControlsStart);

    // Balanced High-Fidelity 3-Point Dark Studio Lighting Rig + Softbox Specular Reflection
    const hemiLight = new THREE.HemisphereLight('#d8e6f8', '#1e293b', 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff7ea', 2.3);
    keyLight.position.set(4.8, 7.8, 5.4);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6.2;
    keyLight.shadow.camera.right = 6.2;
    keyLight.shadow.camera.top = 6.2;
    keyLight.shadow.camera.bottom = -6.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 1.35);
    rimLight.position.set(-5.4, 4.6, -4.8);
    this.scene.add(rimLight);

    // Overhead studio softbox panel for elongated specular highlights on glass & petals (GPU only)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight('#f8fafc', 1.65, 6.5, 2.2);
      softbox.position.set(0, 5.2, 2.2);
      softbox.lookAt(0, 1.0, 0);
      this.scene.add(softbox);
    }

    // Build both 3D experiment scenes
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.hydrangea = createHydrangeaScene(maxAniso, this.isSoftwareGl);
    this.cabbage = createCabbageScene(maxAniso, this.isSoftwareGl, {
      onStateChange: (state) => this.callbacks.onCabbageStateChange(state),
    });

    this.cabbage.group.visible = false;
    this.scene.add(this.hydrangea.group);
    this.scene.add(this.cabbage.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event Listeners
    window.addEventListener('resize', this.onResize);
    this.resizeObserver = new ResizeObserver(this.onResize);
    this.resizeObserver.observe(this.container);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    this.lastTime = performance.now();
    this.tick();
  }

  private onControlsStart = () => {
    this.cameraGliding = false;
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.callbacks.onWebglError?.();
  };

  private onContextRestored = () => {
    if (!this.disposed) {
      this.lastTime = performance.now();
      this.tick();
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.fov = w < 640 ? 50 : 38;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getActiveClickables(): THREE.Object3D[] {
    return this.activeMode === 'hydrangea'
      ? this.hydrangea.clickables
      : this.cabbage.clickables;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (dx * dx + dy * dy > 36) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getActiveClickables(), false);
    if (hits.length === 0) return;

    const action = hits[0].object.userData.action;
    if (this.activeMode === 'hydrangea' && (action === 'sulfur' || action === 'lime')) {
      this.callbacks.onSoilAmendmentClick(action);
    } else if (this.activeMode === 'cabbage') {
      if (action === 'extract') {
        this.cabbage.startExtraction();
      } else if (action === 'acid' || action === 'neutral' || action === 'base') {
        this.cabbage.testBeaker(action);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 32) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getActiveClickables(), false);

    if (hits.length > 0) {
      this.hoveredGroup = hits[0].object.userData.hoverTarget || null;
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredGroup = null;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  public setSceneMode(mode: SceneMode): void {
    if (this.activeMode === mode) return;
    this.activeMode = mode;
    this.hydrangea.group.visible = mode === 'hydrangea';
    this.cabbage.group.visible = mode === 'cabbage';
    this.hoveredGroup = null;
    this.renderer.domElement.style.cursor = 'grab';

    const preset = CAMERA_PRESETS[mode];
    this.camGoalPos.copy(preset.pos);
    this.camGoalTarget.copy(preset.target);
    this.targetBgColor.set(preset.bgHex);
    this.cameraGliding = true;
  }

  public setHydrangeaPh(ph: number): void {
    this.hydrangea.setTargetPh(ph);
  }

  public setCutawayVisible(visible: boolean): void {
    this.hydrangea.setCutawayVisible(visible);
  }

  public triggerSoilAmendment(type: SoilAmendmentType): void {
    this.hydrangea.triggerAmendment(type);
  }

  public startCabbageExtraction(): void {
    this.cabbage.startExtraction();
  }

  public testCabbageBeaker(id: CabbageBeakerId): void {
    this.cabbage.testBeaker(id);
  }

  public testAllCabbageBeakers(): void {
    this.cabbage.testAllBeakers();
  }

  public resetCabbageExperiment(): void {
    this.cabbage.resetExperiment();
  }

  public resetCamera(): void {
    const preset = CAMERA_PRESETS[this.activeMode];
    this.camGoalPos.copy(preset.pos);
    this.camGoalTarget.copy(preset.target);
    this.cameraGliding = true;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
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
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.08);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.cameraGliding) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 5.5, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 5.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 5.5, dt);

      if (
        this.camera.position.distanceToSquared(this.camGoalPos) < 0.0005 &&
        this.controls.target.distanceToSquared(this.camGoalTarget) < 0.0005
      ) {
        this.cameraGliding = false;
      }
    }

    this.bgColor.lerp(this.targetBgColor, 1 - Math.exp(-5 * dt));
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.bgColor);
    }

    const clickables = this.getActiveClickables();
    for (const c of clickables) {
      const targetGroup = c.userData.hoverTarget as THREE.Object3D | undefined;
      if (!targetGroup) continue;
      const goalScale = targetGroup === this.hoveredGroup ? 1.055 : 1.0;
      const next = THREE.MathUtils.damp(targetGroup.scale.x, goalScale, 10, dt);
      targetGroup.scale.setScalar(next);
    }

    if (this.activeMode === 'hydrangea') {
      this.hydrangea.update(dt, this.elapsed);
    } else {
      this.cabbage.update(dt, this.elapsed);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();
    this.hydrangea.dispose();
    this.cabbage.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
