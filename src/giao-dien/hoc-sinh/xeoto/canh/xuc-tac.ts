import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LabelAnchorConfig, SimulationState, ViewZone } from '../kieu-du-lieu/mo-phong';
import { createCarAndExhaustAssembly } from './mo-hinh-xe-xa-thai';
import { createCatalyticConverterAssembly } from './mo-hinh-bo-chuyen-doi-xuc-tac';
import { createEngineAssembly } from './mo-hinh-dong-co';
import { createGasSimulation } from './mo-phong-khi';
import { createSceneMaterials } from './vat-lieu';

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

// 3 Smoothly Animated Stage Camera Presets:
// 1. overview: Full X-ray car from front engine -> central catalyst -> rear exhaust
// 2. engine: Tight front-bay cutaway close-up of 4-cylinder pistons, spark plugs, flames & CO manifold
// 3. catalyst: Macro cutaway close-up of honeycomb catalytic converter (CO -> CO₂ & NOx -> N₂)
const CAMERA_PRESETS: Record<ViewZone, CameraPreset> = {
  overview: {
    position: new THREE.Vector3(-3.55, 2.25, 3.85),
    target: new THREE.Vector3(0.05, 0.56, 0.0),
  },
  engine: {
    position: new THREE.Vector3(-1.28, 1.02, 1.48),
    target: new THREE.Vector3(-1.46, 0.58, 0.02),
  },
  catalyst: {
    position: new THREE.Vector3(0.14, 0.88, 1.98),
    target: new THREE.Vector3(0.0, 0.4, 0.0),
  },
};

export interface InternalLabelDef extends LabelAnchorConfig {
  anchor: THREE.Vector3;
  clickTarget?: 'engine' | 'catalyst';
  isActive: (state: SimulationState) => boolean;
}

// All label anchors are elevated generously ABOVE their 3D objects so they never collide with the bottom control dock!
export const SCENE_LABEL_DEFS: InternalLabelDef[] = [
  // Stage 1: Tổng quan hệ thống (Full car X-ray)
  {
    id: 'overview-engine',
    text: 'Động cơ đốt trong (4 xi-lanh)',
    subtext: 'Đốt xăng sinh khí CO · Nhấn để phóng to',
    tone: 'engine',
    clickable: true,
    clickTarget: 'engine',
    anchor: new THREE.Vector3(-1.52, 1.18, 0.05),
    isActive: (s) => s.zone === 'overview',
  },
  {
    id: 'overview-catalyst',
    text: 'Bộ xúc tác lõi tổ ong',
    subtext: 'Chuyển hóa CO → CO₂ & Oxide N → N₂ · Nhấn xem',
    tone: 'catalyst',
    clickable: true,
    clickTarget: 'catalyst',
    anchor: new THREE.Vector3(0.0, 1.28, 0.12),
    isActive: (s) => s.zone === 'overview',
  },
  {
    id: 'overview-fuel-tank',
    text: 'Bình nhiên liệu & đường ống xăng',
    subtext: 'Cấp nhiên liệu lên động cơ phía trước',
    tone: 'co',
    anchor: new THREE.Vector3(1.02, 1.05, -0.45),
    isActive: (s) => s.zone === 'overview' && s.carMode === 'xray',
  },
  {
    id: 'overview-exhaust-out',
    text: 'Cụm 4 ống xả kép (Khí sau xử lí)',
    subtext: 'Thoát khí ít độc: CO₂, N₂ và H₂O',
    tone: 'n2',
    anchor: new THREE.Vector3(2.45, 0.9, 0.08),
    isActive: (s) => s.zone === 'overview',
  },

  // Stage 2: Động cơ đốt nhiên liệu (Sinh CO)
  {
    id: 'engine-spark',
    text: 'Bugi đánh lửa & buồng đốt',
    subtext: 'Đốt hỗn hợp xăng + không khí (O₂)',
    tone: 'engine',
    anchor: new THREE.Vector3(-1.46, 0.98, -0.02),
    isActive: (s) => s.zone === 'engine',
  },
  {
    id: 'engine-pistons',
    text: '4 Pit-tông & thanh truyền',
    subtext: 'Chuyển động tịnh tiến làm quay trục khuỷu',
    tone: 'neutral',
    anchor: new THREE.Vector3(-1.82, 0.78, 0.14),
    isActive: (s) => s.zone === 'engine',
  },
  {
    id: 'engine-co-out',
    text: 'Khí độc CO (vàng cam) qua cổ xả',
    subtext: 'Tăng mạnh khi thiếu O₂ (cháy không hoàn toàn)',
    tone: 'co',
    anchor: new THREE.Vector3(-1.02, 0.76, 0.18),
    isActive: (s) => s.zone === 'engine',
  },

  // Stage 3: Bộ xúc tác tổ ong (Xử lý CO -> CO2)
  {
    id: 'catalyst-honeycomb',
    text: 'Lõi gốm tổ ong phủ xúc tác (Pt, Pd, Rh)',
    subtext: 'Nhiều kênh lục giác song song tăng diện tích tiếp xúc',
    tone: 'catalyst',
    anchor: new THREE.Vector3(0.0, 0.96, 0.0),
    isActive: (s) => s.zone === 'catalyst',
  },
  {
    id: 'catalyst-co-in',
    text: 'Hạt vàng cam + xám: Khí độc CO đi vào',
    subtext: 'Sinh ra từ động cơ đốt nhiên liệu',
    tone: 'co',
    anchor: new THREE.Vector3(-0.96, 0.82, 0.1),
    isActive: (s) =>
      s.zone === 'catalyst' && (s.gasStream === 'all' || s.gasStream === 'co'),
  },
  {
    id: 'catalyst-co2-out',
    text: 'Hạt xanh dương + xám: Khí CO₂ & H₂O đi ra',
    subtext: 'Đã được xúc tác chuyển hóa ít độc hại hơn',
    tone: 'co2',
    anchor: new THREE.Vector3(0.96, 0.82, 0.1),
    isActive: (s) =>
      s.zone === 'catalyst' && (s.gasStream === 'all' || s.gasStream === 'co'),
  },
  {
    id: 'catalyst-nox-in',
    text: 'Hạt đỏ hồng: Oxide của nitrogen (độc)',
    subtext: 'Đi vào vùng chất xúc tác',
    tone: 'nox',
    anchor: new THREE.Vector3(-0.96, 0.56, -0.06),
    isActive: (s) =>
      s.zone === 'catalyst' && (s.gasStream === 'all' || s.gasStream === 'nox'),
  },
  {
    id: 'catalyst-n2-out',
    text: 'Hạt xanh lá đôi: Khí Nitrogen (N₂)',
    subtext: 'Khí không độc hại thoát ra ống xả',
    tone: 'n2',
    anchor: new THREE.Vector3(0.96, 0.56, -0.06),
    isActive: (s) =>
      s.zone === 'catalyst' && (s.gasStream === 'all' || s.gasStream === 'nox'),
  },
];

const _projVec = new THREE.Vector3();
const _ndcMouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface CatalyticSceneOptions {
  container: HTMLElement;
  initialState: SimulationState;
  labelElements: Map<string, HTMLDivElement>;
  onSelectEngine: () => void;
  onSelectConverter: () => void;
  onContextLostChange?: (lost: boolean) => void;
}

export class CatalyticScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private state: SimulationState;
  private labelElements: Map<string, HTMLDivElement>;
  private onSelectEngine: () => void;
  private onSelectConverter: () => void;
  private onContextLostChange?: (lost: boolean) => void;

  private materials: ReturnType<typeof createSceneMaterials>;
  private carAndExhaust: ReturnType<typeof createCarAndExhaustAssembly>;
  private engine: ReturnType<typeof createEngineAssembly>;
  private converter: ReturnType<typeof createCatalyticConverterAssembly>;
  private gasSim: ReturnType<typeof createGasSimulation>;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private floorGeo: THREE.PlaneGeometry;
  private shadowGeo: THREE.PlaneGeometry;

  private raycaster = new THREE.Raycaster();
  private hoveredTarget: 'engine' | 'catalyst' | null = null;
  private hoverAmount = 0;
  private lastHoverCheck = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Smooth damped animation values
  private currentCutaway = 0;
  private currentShellVis = 1;
  private currentCarVis = 1;
  private currentCarXray = 1;
  private currentProcessGlow = 0;

  // Camera transition state
  private cameraTransitionActive = false;
  private targetCamPos = new THREE.Vector3();
  private targetCamLook = new THREE.Vector3();

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private width = 1;
  private height = 1;
  private resizeObserver: ResizeObserver;

  constructor(options: CatalyticSceneOptions) {
    this.container = options.container;
    this.state = { ...options.initialState };
    this.labelElements = options.labelElements;
    this.onSelectEngine = options.onSelectEngine;
    this.onSelectConverter = options.onSelectConverter;
    this.onContextLostChange = options.onContextLostChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.width = Math.max(1, this.container.clientWidth);
    this.height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1e2839);
    this.scene.fog = new THREE.FogExp2(0x1e2839, 0.028);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(38, this.width / this.height, 0.1, 80);
    const initPreset = CAMERA_PRESETS[this.state.zone];
    this.camera.position.copy(initPreset.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(initPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.95;
    this.controls.maxDistance = 10.5;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    // Silky Softbox Automotive Studio Lighting Rig (smooth diffused reflections & gentle contrast)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3b4960, 1.38);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.05);
    keyLight.position.set(-4.0, 7.2, 5.4);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    const d = 4.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.45);
    rimLight.position.set(5.0, 4.6, -4.8);
    this.scene.add(rimLight);

    const sideFill = new THREE.DirectionalLight(0xf1f5f9, 1.05);
    sideFill.position.set(0.6, 2.6, 5.6);
    this.scene.add(sideFill);

    const softBackFill = new THREE.DirectionalLight(0xdbeafe, 0.65);
    softBackFill.position.set(-3.2, 2.8, -5.0);
    this.scene.add(softBackFill);

    this.materials = createSceneMaterials(this.renderer);

    this.floorGeo = new THREE.PlaneGeometry(36, 36);
    this.floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(this.floorGeo, this.materials.floorMat);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    this.shadowGeo = new THREE.PlaneGeometry(6.2, 3.2);
    this.shadowGeo.rotateX(-Math.PI / 2);
    const contactShadow = new THREE.Mesh(this.shadowGeo, this.materials.contactShadowMat);
    contactShadow.position.set(0.0, 0.005, 0.0);
    this.scene.add(contactShadow);

    // Composite 3D Assemblies
    this.carAndExhaust = createCarAndExhaustAssembly(this.materials);
    this.scene.add(this.carAndExhaust.exhaustGroup);
    this.scene.add(this.carAndExhaust.carGroup);

    this.engine = createEngineAssembly(this.materials);
    this.scene.add(this.engine.rootGroup);

    this.converter = createCatalyticConverterAssembly(this.materials);
    this.scene.add(this.converter.rootGroup);

    this.gasSim = createGasSimulation();
    this.scene.add(this.gasSim.group);
    this.scene.add(this.gasSim.arrowsGroup);

    // Initialize visual damping states directly on load
    this.currentCutaway = this.state.showCutaway ? 1 : 0;
    this.currentShellVis = this.state.showShell ? 1 : 0;
    this.currentCarVis = this.state.carMode === 'hidden' ? 0 : 1;
    this.currentCarXray = this.state.carMode === 'xray' ? 1 : 0;
    this.currentProcessGlow = this.state.zone === 'catalyst' ? 1 : 0;
    this.carAndExhaust.updateCarVisuals(this.currentCarVis, this.currentCarXray);
    this.converter.updateVisualState({
      cutawayProgress: this.currentCutaway,
      shellVisibility: this.currentShellVis,
      hoverAmount: 0,
      processGlow: this.currentProcessGlow,
    });

    this.raycaster.layers.set(1);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  public updateState(nextState: SimulationState, moveCameraToZone = false): void {
    const zoneChanged = nextState.zone !== this.state.zone;
    this.state = { ...nextState };
    if (zoneChanged || moveCameraToZone) {
      this.focusZone(nextState.zone);
    }
  }

  public focusZone(zone: ViewZone): void {
    const preset = CAMERA_PRESETS[zone];
    this.targetCamPos.copy(preset.position);
    this.targetCamLook.copy(preset.target);
    if (this.width < 640) {
      const dir = this.targetCamPos.clone().sub(this.targetCamLook);
      dir.multiplyScalar(1.3);
      this.targetCamPos.copy(this.targetCamLook).add(dir);
    }
    this.cameraTransitionActive = true;
  }

  public resetSimulation(): void {
    this.gasSim.reset();
    this.engine.reset();
  }

  public resetCamera(): void {
    this.focusZone(this.state.zone);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateNormalizedPointer(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndcMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    _ndcMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.state.zone !== 'overview') {
      if (this.hoveredTarget !== null) {
        this.hoveredTarget = null;
        this.renderer.domElement.style.cursor = 'grab';
      }
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.updateNormalizedPointer(event);
    this.raycaster.setFromCamera(_ndcMouse, this.camera);
    const hits = this.raycaster.intersectObjects(
      [this.engine.hitProxy, this.converter.hitProxy],
      false
    );
    if (hits.length > 0) {
      this.hoveredTarget = hits[0].object === this.engine.hitProxy ? 'engine' : 'catalyst';
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredTarget = null;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.pointerDownPos.x = event.clientX;
    this.pointerDownPos.y = event.clientY;
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (this.state.zone !== 'overview') return;
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    this.updateNormalizedPointer(event);
    this.raycaster.setFromCamera(_ndcMouse, this.camera);
    const hits = this.raycaster.intersectObjects(
      [this.engine.hitProxy, this.converter.hitProxy],
      false
    );
    if (hits.length > 0) {
      if (hits[0].object === this.engine.hitProxy) {
        this.onSelectEngine();
      } else {
        this.onSelectConverter();
      }
    }
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLostChange?.(false);
  };

  private updateProjectedLabels(): void {
    if (!this.state.showLabels) {
      this.labelElements.forEach((el) => {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      });
      return;
    }

    const activeProjected: {
      el: HTMLDivElement;
      x: number;
      y: number;
      w: number;
      h: number;
      clickable: boolean;
    }[] = [];

    const padX = 16;
    const topSafe = 86;
    // Generous bottom safe clearance so 3D projected labels stay well above the bottom dock!
    const bottomSafe = Math.max(topSafe + 60, this.height - 248);

    for (let i = 0; i < SCENE_LABEL_DEFS.length; i++) {
      const def = SCENE_LABEL_DEFS[i];
      const el = this.labelElements.get(def.id);
      if (!el) continue;

      if (!def.isActive(this.state)) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      _projVec.copy(def.anchor).project(this.camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const rawX = (_projVec.x * 0.5 + 0.5) * this.width;
      // Nudge labels upward by 22px in screen space so they always float cleanly above the 3D object
      const rawY = (-_projVec.y * 0.5 + 0.5) * this.height - 22;
      const w = el.offsetWidth || 160;
      const h = el.offsetHeight || 38;

      const clampedX = THREE.MathUtils.clamp(rawX, padX + w * 0.5, this.width - padX - w * 0.5);
      const clampedY = THREE.MathUtils.clamp(rawY, topSafe, bottomSafe);

      activeProjected.push({
        el,
        x: clampedX,
        y: clampedY,
        w,
        h,
        clickable: Boolean(def.clickable),
      });
    }

    // 2D Anti-overlap relaxation pass
    activeProjected.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < activeProjected.length; i++) {
        for (let j = i + 1; j < activeProjected.length; j++) {
          const a = activeProjected[i];
          const b = activeProjected[j];
          const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + 10;
          const minDy = (a.h + b.h) * 0.5 + 8;
          const dy = b.y - a.y;
          if (overlapX && Math.abs(dy) < minDy) {
            const push = (minDy - Math.abs(dy)) * 0.52;
            a.y = Math.max(topSafe, a.y - push);
            b.y = Math.min(bottomSafe, b.y + push);
          }
        }
      }
    }

    for (let i = 0; i < activeProjected.length; i++) {
      const item = activeProjected[i];
      item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      item.el.style.opacity = '1';
      item.el.style.pointerEvents = item.clickable ? 'auto' : 'none';
    }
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
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Chặn dt ở 0,05 s (và chặn giá trị âm): tab chạy nền lâu rồi quay lại thì
    // bánh xe / pit-tông / khí thải không nhảy vọt một bước lớn.
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.cameraTransitionActive) {
      const dampLambda = 6.5;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.targetCamPos.x,
        dampLambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.targetCamPos.y,
        dampLambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.targetCamPos.z,
        dampLambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.targetCamLook.x,
        dampLambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.targetCamLook.y,
        dampLambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.targetCamLook.z,
        dampLambda,
        dt
      );

      if (
        this.camera.position.distanceToSquared(this.targetCamPos) < 0.0004 &&
        this.controls.target.distanceToSquared(this.targetCamLook) < 0.0004
      ) {
        this.camera.position.copy(this.targetCamPos);
        this.controls.target.copy(this.targetCamLook);
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();

    const targetCutaway = this.state.showCutaway ? 1 : 0;
    const targetShell = this.state.showShell ? 1 : 0;
    const targetCarVis = this.state.carMode === 'hidden' ? 0 : 1;
    const targetCarXray = this.state.carMode === 'xray' ? 1 : 0;
    const targetHover =
      this.hoveredTarget === 'catalyst' && this.state.zone === 'overview' ? 1 : 0;
    const targetGlow = this.state.zone === 'catalyst' ? 1 : 0;

    this.currentCutaway = THREE.MathUtils.damp(this.currentCutaway, targetCutaway, 7.5, dt);
    this.currentShellVis = THREE.MathUtils.damp(this.currentShellVis, targetShell, 7.5, dt);
    this.currentCarVis = THREE.MathUtils.damp(this.currentCarVis, targetCarVis, 7.0, dt);
    this.currentCarXray = THREE.MathUtils.damp(this.currentCarXray, targetCarXray, 7.0, dt);
    this.hoverAmount = THREE.MathUtils.damp(this.hoverAmount, targetHover, 9.0, dt);
    this.currentProcessGlow = THREE.MathUtils.damp(this.currentProcessGlow, targetGlow, 5.0, dt);

    this.carAndExhaust.updateCarVisuals(this.currentCarVis, this.currentCarXray);
    this.converter.updateVisualState({
      cutawayProgress: this.currentCutaway,
      shellVisibility: this.currentShellVis,
      hoverAmount: this.hoverAmount,
      processGlow: this.currentProcessGlow,
    });

    const isPlaying = this.state.playbackStatus === 'playing';

    // Synchronized animation: 4-cylinder engine, 4 wheels & driveshaft, and exhaust gas flow
    this.engine.update(dt, isPlaying, this.state.engineRpm, this.state.oxygenLevel);
    this.carAndExhaust.spinWheels(dt, isPlaying, this.state.engineRpm);
    this.gasSim.update(
      dt,
      isPlaying,
      this.state.gasStream,
      this.state.showArrows,
      this.state.zone === 'catalyst',
      this.state.engineRpm,
      this.state.oxygenLevel
    );

    this.renderer.render(this.scene, this.camera);
    this.updateProjectedLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.carAndExhaust.dispose();
    this.engine.dispose();
    this.converter.dispose();
    this.gasSim.dispose();
    this.materials.dispose();
    this.floorGeo.dispose();
    this.shadowGeo.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
