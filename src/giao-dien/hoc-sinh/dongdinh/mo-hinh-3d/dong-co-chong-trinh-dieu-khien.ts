import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PileDriverAudio } from '../am-thanh/dong-co';
import {
  CameraPreset,
  INITIAL_PILE_TOP_Y,
  LabelProjectionMap,
  PHYSICS,
  ProcessStep,
  SimulationConfig,
  SimulationPhase,
  TelemetryFrame,
} from '../vat-ly/kieu-du-lieu';
import { BuiltSceneHandles, buildPileDriverScene } from './xay-dung-canh';

// Module-scoped scratch objects for zero-GC animation & raycasting loop
const _projVec = new THREE.Vector3();
const _shakeOffset = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dragPlane = new THREE.Plane();
const _dragIntersect = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export interface EngineCallbacks {
  onTelemetry: (frame: TelemetryFrame) => void;
  onLabels: (labels: LabelProjectionMap) => void;
  onStateChange: (state: {
    phase: SimulationPhase;
    activeStep: ProcessStep;
    strikeCount: number;
    pileMaxed: boolean;
  }) => void;
  onHeightDrag: (newHeight: number) => void;
  onAutoDriveChange: (active: boolean) => void;
  onWebGLContextLost?: () => void;
}

export class PileDriverEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private handles: BuiltSceneHandles;
  private audio: PileDriverAudio;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastPerfTime = 0;

  // Configuration state
  private config: SimulationConfig;

  // Physics state
  private phase: SimulationPhase = 'ready';
  private activeStep: ProcessStep = 1;
  private pileTopY = INITIAL_PILE_TOP_Y;
  private currentHeight: number; // meters above pileTopY
  private fallStartHeight = 6.0;
  private velocity = 0; // m/s downward magnitude
  private sunkMeters = 0;
  private lastDeltaCm = 0;
  private strikeCount = 0;

  // Auto-drive cycle timer
  private autoPauseTimer = 0;

  // Impact stroke animation state
  private impactElapsed = 0;
  private impactStartPileY = INITIAL_PILE_TOP_Y;
  private impactTargetDeltaM = 0;
  private impactEnergyJ = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;
  private flashTimer = 0;

  // Camera transition state (smooth exponential damping)
  private camTransitionActive = false;
  private activePreset: CameraPreset = 'overview';

  // Direct 3D Hammer Raycasting & Dragging state
  private hammerHitProxy: THREE.Mesh;
  private isHoveringHammer = false;
  private isDraggingHammer = false;
  private dragPointerId: number | null = null;
  private dragStartClientY = 0;
  private dragStartHammerHeight = 0;
  private dragStartWorldY = 0;
  private didDragMove = false;
  private lastHoverCheckMs = 0;
  private lastUiPushMs = 0;
  private lastUiStateKey = '';

  // Resize observer
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialConfig: SimulationConfig,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.currentHeight = initialConfig.targetHeight;
    this.fallStartHeight = initialConfig.targetHeight;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new PileDriverAudio();
    this.audio.setEnabled(initialConfig.soundEnabled);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // Scene + Studio PBR Environment Reflection
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.84;
    pmrem.dispose();

    // Camera framed cleanly so pile driver, height ruler, and underground cross-section are all visible
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 220);
    this.camera.position.set(8.6, 6.2, 17.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.25, 3.8, -0.35);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minPolarAngle = 0.12;
    this.controls.addEventListener('start', this.handleUserOrbitStart);
    this.controls.update();

    // Build complete procedural 3D construction site & pile driver rig
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.handles = buildPileDriverScene(this.scene, maxAnisotropy, this.isSoftwareGl);
    this.handles.disposables.textures.push(envTex);

    // Invisible simplified proxy collision box on Hammer Head for fast, generous click/drag raycasting
    const proxyGeo = new THREE.BoxGeometry(1.35, 1.65, 1.15);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.hammerHitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.hammerHitProxy.position.set(0, 0.78, 0);
    this.handles.hammerGroup.add(this.hammerHitProxy);
    this.handles.disposables.geometries.push(proxyGeo);
    this.handles.disposables.materials.push(proxyMat);

    // Bind direct 3D pointer interaction listeners on canvas
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handleWindowBlur);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Apply initial config visuals
    this.applyCrossSectionVisibility();
    this.updateHammerBallastVisuals();
    this.syncMeshesToPhysics();

    // Responsive ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Kick off render & physics loop
    this.lastPerfTime = performance.now();
    this.notifyStateChange();
    this.emitTelemetry();
    this.emitLabels();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };

  private handleUserOrbitStart = (): void => {
    this.camTransitionActive = false;
  };

  // --- Direct 3D Hammer Click & Drag Interaction ---

  private raycastHammer(clientX: number, clientY: number): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = _raycaster.intersectObject(this.hammerHitProxy, false);
    return hits.length > 0;
  }

  private updateCursorAndHighlight(): void {
    const dom = this.renderer.domElement;
    if (this.isDraggingHammer) {
      dom.style.cursor = 'ns-resize';
    } else if (this.isHoveringHammer && this.phase !== 'falling' && this.phase !== 'impacting') {
      dom.style.cursor = 'pointer';
    } else {
      dom.style.cursor = 'grab';
    }
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (this.phase === 'falling' || this.phase === 'impacting') return;

    if (this.raycastHammer(e.clientX, e.clientY)) {
      // Stop auto-drive when user directly grabs the hammer
      if (this.config.autoDrive) {
        this.config.autoDrive = false;
        this.callbacks.onAutoDriveChange(false);
      }

      this.isDraggingHammer = true;
      this.dragPointerId = e.pointerId;
      this.dragStartClientY = e.clientY;
      this.dragStartHammerHeight = this.currentHeight;
      this.didDragMove = false;
      this.controls.enabled = false;
      this.audio.stopWinch();

      // Build vertical drag plane facing the camera through the hammer axis (0, hammerY, 0)
      this.camera.getWorldDirection(_camDir);
      _camDir.y = 0;
      if (_camDir.lengthSq() < 0.001) _camDir.set(0, 0, 1);
      _camDir.normalize();
      _dragPlane.setFromNormalAndCoplanarPoint(
        _camDir,
        new THREE.Vector3(0, this.pileTopY + this.currentHeight + 0.7, 0),
      );

      if (_raycaster.ray.intersectPlane(_dragPlane, _dragIntersect)) {
        this.dragStartWorldY = _dragIntersect.y;
      } else {
        this.dragStartWorldY = this.pileTopY + this.currentHeight + 0.7;
      }

      this.updateCursorAndHighlight();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isDraggingHammer && e.pointerId === this.dragPointerId) {
      const pixelDeltaY = Math.abs(e.clientY - this.dragStartClientY);
      if (pixelDeltaY > 6) {
        this.didDragMove = true;
      }

      if (this.didDragMove) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointerNdc, this.camera);

        if (_raycaster.ray.intersectPlane(_dragPlane, _dragIntersect)) {
          const deltaWorldY = _dragIntersect.y - this.dragStartWorldY;
          const rawHeight = this.dragStartHammerHeight + deltaWorldY;
          const clampedHeight = THREE.MathUtils.clamp(
            Math.round(rawHeight * 2) / 2, // crisp 0.5m increments matching slider
            PHYSICS.MIN_HEIGHT,
            PHYSICS.MAX_HEIGHT,
          );

          this.currentHeight = THREE.MathUtils.clamp(
            rawHeight,
            PHYSICS.MIN_HEIGHT,
            PHYSICS.MAX_HEIGHT,
          );
          this.fallStartHeight = this.currentHeight;
          this.velocity = 0;
          this.setPhase('ready');
          this.syncMeshesToPhysics();
          this.emitTelemetry();

          if (clampedHeight !== this.config.targetHeight) {
            this.config.targetHeight = clampedHeight;
            this.callbacks.onHeightDrag(clampedHeight);
          }
        }
      }
      return;
    }

    // Throttled hover raycast (every ~55ms) for smooth cursor affordance
    const now = performance.now();
    if (now - this.lastHoverCheckMs > 55) {
      this.lastHoverCheckMs = now;
      const hovering = this.raycastHammer(e.clientX, e.clientY);
      if (hovering !== this.isHoveringHammer) {
        this.isHoveringHammer = hovering;
        this.updateCursorAndHighlight();
      }
    }
  };

  private handleWindowBlur = (): void => {
    this.isDraggingHammer = false;
    this.dragPointerId = null;
    this.controls.enabled = true;
    this.updateCursorAndHighlight();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isDraggingHammer || e.pointerId !== this.dragPointerId) {
      this.controls.enabled = true;
      return;
    }

    const wasDrag = this.didDragMove;
    this.isDraggingHammer = false;
    this.dragPointerId = null;
    this.controls.enabled = true;
    this.updateCursorAndHighlight();

    if (wasDrag) {
      // Snap cleanly to rounded targetHeight so slider and 3D height match
      const snapped = THREE.MathUtils.clamp(
        Math.round(this.currentHeight * 2) / 2,
        PHYSICS.MIN_HEIGHT,
        PHYSICS.MAX_HEIGHT,
      );
      this.currentHeight = snapped;
      this.fallStartHeight = snapped;
      this.config.targetHeight = snapped;
      this.callbacks.onHeightDrag(snapped);
      this.syncMeshesToPhysics();
      this.emitTelemetry();
    } else {
      // Pure click directly on the 3D Hammer Head!
      if (this.phase === 'ready' || this.currentHeight >= 0.4) {
        this.dropHammer();
      } else if (this.phase === 'rested') {
        this.liftHammer();
      }
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.emitLabels();
  }

  // --- Public Control API ---

  public updateConfig(next: Partial<SimulationConfig>): void {
    const prevHeight = this.config.targetHeight;
    const prevMass = this.config.massKg;
    const prevCross = this.config.showCrossSection;
    const prevSound = this.config.soundEnabled;
    const prevAuto = this.config.autoDrive;

    this.config = { ...this.config, ...next };

    if (this.config.soundEnabled !== prevSound) {
      this.audio.setEnabled(this.config.soundEnabled);
    }

    if (this.config.showCrossSection !== prevCross) {
      this.applyCrossSectionVisibility();
    }

    if (this.config.massKg !== prevMass) {
      this.updateHammerBallastVisuals();
    }

    // Handle Auto-Drive toggle
    if (this.config.autoDrive !== prevAuto) {
      if (this.config.autoDrive) {
        if (this.isPileMaxed()) {
          // Automatically reset pile if already maxed when starting auto-drive
          this.resetPile(true);
        }
        this.autoPauseTimer = 0.25;
        if (this.phase === 'rested') {
          this.liftHammer();
        } else if (this.phase === 'ready') {
          this.dropHammer();
        }
      } else {
        this.autoPauseTimer = 0;
      }
    }

    // If user drags targetHeight slider while ready, lifting, or rested, respond smoothly
    if (this.config.targetHeight !== prevHeight) {
      if (this.phase === 'ready') {
        this.currentHeight = this.config.targetHeight;
        this.fallStartHeight = this.config.targetHeight;
        this.syncMeshesToPhysics();
      } else if (this.phase === 'rested') {
        this.liftHammer();
      }
    }

    this.emitTelemetry();
  }

  public liftHammer(): void {
    if (this.phase === 'falling' || this.phase === 'impacting') return;

    const diff = Math.abs(this.currentHeight - this.config.targetHeight);
    if (diff < 0.02) {
      this.currentHeight = this.config.targetHeight;
      this.fallStartHeight = this.config.targetHeight;
      this.setPhase('ready');
      this.syncMeshesToPhysics();
      this.emitTelemetry();
      return;
    }

    this.velocity = 0;
    this.setPhase('lifting');
    this.audio.startWinch();
    this.emitTelemetry();
  }

  public dropHammer(): void {
    if (this.phase === 'falling' || this.phase === 'impacting') return;
    if (this.currentHeight < 0.05) return;

    this.audio.stopWinch();
    this.audio.playReleaseClick();
    this.fallStartHeight = this.currentHeight;
    this.velocity = 0;
    this.setPhase('falling');
    this.emitTelemetry();
  }

  public resetPile(keepAutoDrive = false): void {
    this.audio.stopWinch();
    if (!keepAutoDrive && this.config.autoDrive) {
      this.config.autoDrive = false;
      this.callbacks.onAutoDriveChange(false);
    }
    this.autoPauseTimer = 0;
    this.pileTopY = INITIAL_PILE_TOP_Y;
    this.sunkMeters = 0;
    this.lastDeltaCm = 0;
    this.strikeCount = 0;
    this.velocity = 0;
    this.currentHeight = this.config.targetHeight;
    this.fallStartHeight = this.config.targetHeight;
    this.shakeTimer = 0;
    this.flashTimer = 0;
    this.setPhase('ready', true);

    for (let i = 0; i < this.handles.dustParticles.length; i++) {
      const p = this.handles.dustParticles[i];
      p.active = false;
      p.sprite.visible = false;
    }
    (this.handles.impactFlashRing.material as THREE.MeshBasicMaterial).opacity = 0;

    this.syncMeshesToPhysics();
    this.emitTelemetry();
    this.emitLabels();
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.activePreset = preset;
    this.computeCameraPresetTargets(preset);
    this.camTransitionActive = true;
  }

  private computeCameraPresetTargets(preset: CameraPreset): void {
    if (preset === 'overview') {
      _targetCamPos.set(8.6, 6.2, 17.6);
      _targetCtrlPos.set(0.25, 3.8, -0.35);
    } else if (preset === 'contact') {
      const focusY = this.pileTopY + 0.55;
      _targetCamPos.set(2.9, focusY + 0.6, 5.2);
      _targetCtrlPos.set(0.15, focusY, 0.0);
    } else if (preset === 'underground') {
      const tipY = this.pileTopY - PHYSICS.PILE_TOTAL_LENGTH;
      const focusY = Math.min(-1.2, Math.max(-3.0, tipY + 0.55));
      _targetCamPos.set(1.8, focusY + 0.75, 7.6);
      _targetCtrlPos.set(-0.2, focusY, 0.0);
    }
  }

  private isPileMaxed(): boolean {
    return this.sunkMeters >= PHYSICS.PILE_MAX_EXTRA_SINK - 0.005;
  }

  private computeActiveStep(phase: SimulationPhase): ProcessStep {
    if (phase === 'falling') return 2;
    if (phase === 'impacting') return 3;
    if (phase === 'rested') return 4;
    if (phase === 'lifting' && this.strikeCount > 0) return 4;
    return 1;
  }

  private notifyStateChange(): void {
    this.callbacks.onStateChange({
      phase: this.phase,
      activeStep: this.activeStep,
      strikeCount: this.strikeCount,
      pileMaxed: this.isPileMaxed(),
    });
  }

  private setPhase(next: SimulationPhase, forceNotify = false): void {
    const nextStep = this.computeActiveStep(next);
    if (this.phase !== next || this.activeStep !== nextStep || forceNotify) {
      this.phase = next;
      this.activeStep = nextStep;
      this.notifyStateChange();
    }
  }

  private applyCrossSectionVisibility(): void {
    const showCut = this.config.showCrossSection;
    this.handles.crossSectionVisuals.visible = showCut;
    this.handles.solidFrontGround.visible = !showCut;
  }

  private updateHammerBallastVisuals(): void {
    const ratio = (this.config.massKg - PHYSICS.MIN_MASS) / (PHYSICS.MAX_MASS - PHYSICS.MIN_MASS);
    const activePlates = Math.max(1, Math.min(5, Math.round(1 + ratio * 4)));
    for (let i = 0; i < this.handles.ballastPlates.length; i++) {
      this.handles.ballastPlates[i].visible = i < activePlates;
    }
  }

  private triggerImpact(): void {
    const m = this.config.massKg;
    const h0 = this.fallStartHeight;
    const vImpact = Math.sqrt(2 * PHYSICS.G * h0);
    const energyJ = 0.5 * m * vImpact * vImpact;

    this.currentHeight = 0;
    this.velocity = vImpact;
    this.impactEnergyJ = energyJ;
    this.impactElapsed = 0;
    this.impactStartPileY = this.pileTopY;

    const rawDeltaM = energyJ / PHYSICS.SOIL_RESISTANCE_N;
    const remainingRoomM = Math.max(0, PHYSICS.PILE_MAX_EXTRA_SINK - this.sunkMeters);
    this.impactTargetDeltaM = Math.min(rawDeltaM, remainingRoomM);
    this.lastDeltaCm = this.impactTargetDeltaM * 100;
    this.strikeCount += 1;

    this.audio.playImpact(energyJ);
    const normIntensity = Math.min(1, Math.max(0.28, energyJ / 220_000));
    this.shakeTimer = 0.34;
    this.shakeStrength = 0.14 * normIntensity;
    this.flashTimer = 0.22;

    this.handles.impactFlashRing.position.set(0, this.pileTopY + 0.03, 0);
    this.handles.impactFlashRing.scale.setScalar(0.6);
    (this.handles.impactFlashRing.material as THREE.MeshBasicMaterial).opacity = 0.9;

    this.spawnDustBurst(normIntensity);
    this.setPhase('impacting', true);
  }

  private spawnDustBurst(intensity: number): void {
    const count = Math.floor(18 + intensity * 18);
    for (let i = 0; i < count && i < this.handles.dustParticles.length; i++) {
      const p = this.handles.dustParticles[i];
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = (1.1 + Math.random() * 2.2) * (0.65 + intensity * 0.7);
      p.active = true;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.55;
      p.baseScale = 0.35 + Math.random() * 0.45 * (0.7 + intensity * 0.5);

      p.sprite.visible = true;
      p.sprite.position.set(
        Math.cos(angle) * (PHYSICS.PILE_RADIUS + 0.08),
        0.08 + Math.random() * 0.14,
        Math.sin(angle) * (PHYSICS.PILE_RADIUS + 0.08),
      );
      if (this.config.showCrossSection && p.sprite.position.z < -0.1) {
        p.sprite.position.z = Math.abs(p.sprite.position.z) * 0.6;
      }
      p.vel.set(
        Math.cos(angle) * speed,
        0.75 + Math.random() * 1.45 * (0.6 + intensity * 0.5),
        Math.sin(angle) * speed * (this.config.showCrossSection ? 0.6 : 1.0),
      );
      p.sprite.scale.setScalar(p.baseScale);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 0.78;
    }
  }

  private syncMeshesToPhysics(): void {
    const hammerBottomY = this.pileTopY + this.currentHeight;
    this.handles.pileGroup.position.y = this.pileTopY;
    this.handles.hammerGroup.position.y = hammerBottomY;

    const crownAnchorY = 16.78;
    const hookTopY = hammerBottomY + 1.42;
    const cableLen = Math.max(0.1, crownAnchorY - hookTopY);
    this.handles.verticalCable.scale.set(1, cableLen, 1);
    this.handles.verticalCable.position.set(0, hookTopY + cableLen / 2, 0);

    const drumAngle = cableLen / 0.32;
    this.handles.winchDrum.rotation.x = drumAngle;
    this.handles.frontPulley.rotation.x = -cableLen / 0.28;
    this.handles.rearPulley.rotation.x = -cableLen / 0.28;

    this.handles.heightRulerGroup.position.y = this.pileTopY;
    const hVis = Math.max(0.02, this.currentHeight);
    this.handles.heightMeasureBar.scale.set(1, hVis, 1);
    this.handles.heightMeasureBar.position.y = hVis / 2;
    this.handles.heightMeasureBar.visible = this.currentHeight > 0.04;
    this.handles.heightTopTick.position.y = this.currentHeight;
    this.handles.heightPointer.position.y = this.currentHeight;

    const currentTipY = this.pileTopY - PHYSICS.PILE_TOTAL_LENGTH;
    this.handles.depthPointerGroup.position.y = currentTipY;
  }

  private stepPhysics(realDt: number): void {
    const simDt = realDt * (this.config.slowMotion ? PHYSICS.SLOW_MO_FACTOR : 1.0);

    if (this.phase === 'lifting') {
      const target = this.config.targetHeight;
      const diff = target - this.currentHeight;
      const step = PHYSICS.LIFT_SPEED_MPS * realDt;
      if (Math.abs(diff) <= step) {
        this.currentHeight = target;
        this.fallStartHeight = target;
        this.velocity = 0;
        this.audio.stopWinch();
        this.autoPauseTimer = 0.42; // short readable beat at top height during auto-drive
        this.setPhase('ready');
      } else {
        this.currentHeight += Math.sign(diff) * step;
        this.velocity = 0;
      }
    } else if (this.phase === 'falling') {
      const nextV = this.velocity + PHYSICS.G * simDt;
      const avgV = 0.5 * (this.velocity + nextV);
      const nextH = this.currentHeight - avgV * simDt;

      if (nextH <= 0) {
        this.triggerImpact();
      } else {
        this.velocity = nextV;
        this.currentHeight = nextH;
      }
    } else if (this.phase === 'impacting') {
      this.impactElapsed += simDt;
      const u = Math.min(1, this.impactElapsed / PHYSICS.IMPACT_DURATION_S);
      const eased = 1 - Math.pow(1 - u, 3);
      const deltaNow = this.impactTargetDeltaM * eased;
      this.pileTopY = this.impactStartPileY - deltaNow;
      this.sunkMeters = INITIAL_PILE_TOP_Y - this.pileTopY;
      this.currentHeight = 0;

      const vPeak = Math.sqrt(2 * PHYSICS.G * this.fallStartHeight);
      this.velocity = vPeak * Math.pow(1 - u, 2);

      if (u >= 1) {
        this.pileTopY = this.impactStartPileY - this.impactTargetDeltaM;
        this.sunkMeters = INITIAL_PILE_TOP_Y - this.pileTopY;
        this.velocity = 0;
        this.autoPauseTimer = 0.55;
        this.setPhase('rested', true);

        // Stop auto-drive cleanly once pile hits full depth
        if (this.config.autoDrive && this.isPileMaxed()) {
          this.config.autoDrive = false;
          this.callbacks.onAutoDriveChange(false);
        }
      }
    } else if (this.config.autoDrive && !this.isDraggingHammer) {
      // Auto-Drive Cycle Automation: Ready -> Drop; Rested -> Lift
      this.autoPauseTimer -= realDt;
      if (this.autoPauseTimer <= 0) {
        if (this.phase === 'ready') {
          this.dropHammer();
        } else if (this.phase === 'rested') {
          if (this.isPileMaxed()) {
            this.config.autoDrive = false;
            this.callbacks.onAutoDriveChange(false);
          } else {
            this.liftHammer();
          }
        }
      }
    }

    // Update impact flash ring
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - realDt);
      const frac = 1 - this.flashTimer / 0.22;
      this.handles.impactFlashRing.scale.setScalar(0.6 + frac * 1.6);
      this.handles.impactFlashRing.position.y = this.pileTopY + 0.03;
      (this.handles.impactFlashRing.material as THREE.MeshBasicMaterial).opacity =
        (1 - frac) * 0.85;
    }

    // Update dust particles (zero allocations)
    for (let i = 0; i < this.handles.dustParticles.length; i++) {
      const p = this.handles.dustParticles[i];
      if (!p.active) continue;
      p.age += realDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const progress = p.age / p.life;
      p.vel.y -= 2.4 * realDt;
      p.vel.multiplyScalar(Math.max(0, 1 - 1.8 * realDt));
      p.sprite.position.addScaledVector(p.vel, realDt);
      if (p.sprite.position.y < 0.08) {
        p.sprite.position.y = 0.08;
        p.vel.y *= -0.15;
      }
      p.sprite.scale.setScalar(p.baseScale * (1 + progress * 2.1));
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - progress) * 0.65;
    }

    this.syncMeshesToPhysics();
  }

  private emitTelemetry(): void {
    const m = this.config.massKg;
    const g = PHYSICS.G;
    const h = this.currentHeight;
    let wt = m * g * h;
    let wd = 0;
    let wTotal = wt;

    if (this.phase === 'falling') {
      wTotal = m * g * this.fallStartHeight;
      wt = m * g * h;
      wd = Math.max(0, wTotal - wt);
    } else if (this.phase === 'impacting') {
      const u = Math.min(1, this.impactElapsed / PHYSICS.IMPACT_DURATION_S);
      const remainingFrac = Math.pow(1 - u, 2);
      wt = 0;
      wd = this.impactEnergyJ * remainingFrac;
      wTotal = wd;
    } else if (this.phase === 'rested') {
      wt = 0;
      wd = 0;
      wTotal = 0;
    } else {
      wt = m * g * h;
      wd = 0;
      wTotal = wt;
    }

    const targetRefJ = m * g * this.config.targetHeight;
    const wScaleMaxJoules = Math.max(30_000, targetRefJ, wTotal, this.impactEnergyJ);

    this.callbacks.onTelemetry({
      phase: this.phase,
      activeStep: this.activeStep,
      currentHeight: h,
      velocity: this.velocity,
      wtJoules: wt,
      wdJoules: wd,
      wTotalJoules: wTotal,
      wScaleMaxJoules,
      sunkCm: this.sunkMeters * 100,
      lastDeltaCm: this.lastDeltaCm,
      strikeCount: this.strikeCount,
      pileMaxed: this.isPileMaxed(),
    });
  }

  private projectWorldPoint(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
  ): { x: number; y: number; visible: boolean } {
    _projVec.set(x, y, z).project(this.camera);
    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    return {
      x: (_projVec.x * 0.5 + 0.5) * width,
      y: (-_projVec.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  private emitLabels(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const hammerMidY = this.pileTopY + this.currentHeight + 0.72;
    const pileLabelY = Math.max(0.45, this.pileTopY - 0.85);
    const heightMidY = this.pileTopY + Math.max(0.35, this.currentHeight * 0.5);

    const hammerPt = this.projectWorldPoint(-0.78, hammerMidY, 0.2, width, height);
    const pilePt = this.projectWorldPoint(-0.48, pileLabelY, 0.25, width, height);
    const groundPt = this.projectWorldPoint(3.4, 0.06, 0.1, width, height);
    const heightPt = this.projectWorldPoint(1.75, heightMidY, 0.1, width, height);

    this.callbacks.onLabels({
      hammer: { id: 'hammer', ...hammerPt },
      pile: { id: 'pile', ...pilePt },
      ground: { id: 'ground', ...groundPt },
      height: {
        id: 'height',
        ...heightPt,
        visible: heightPt.visible && this.currentHeight > 0.15,
        dynamicText: `Độ cao h = ${this.currentHeight.toFixed(2)} m`,
      },
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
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
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const realDt = Math.min(0.05, Math.max(0.001, (now - this.lastPerfTime) / 1000));
    this.lastPerfTime = now;

    this.stepPhysics(realDt);

    if (this.camTransitionActive) {
      this.computeCameraPresetTargets(this.activePreset);
      const lambda = 6.5;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _targetCamPos.x,
        lambda,
        realDt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _targetCamPos.y,
        lambda,
        realDt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _targetCamPos.z,
        lambda,
        realDt,
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        _targetCtrlPos.x,
        lambda,
        realDt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        _targetCtrlPos.y,
        lambda,
        realDt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        _targetCtrlPos.z,
        lambda,
        realDt,
      );

      if (
        this.camera.position.distanceTo(_targetCamPos) < 0.04 &&
        this.controls.target.distanceTo(_targetCtrlPos) < 0.04
      ) {
        this.camTransitionActive = false;
      }
    }

    this.controls.update();

    let appliedShake = false;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - realDt);
      const decay = this.shakeTimer / 0.34;
      const amp = this.shakeStrength * decay * decay;
      _shakeOffset.set(
        Math.sin(now * 0.075) * amp * 0.6,
        Math.cos(now * 0.095) * amp,
        0,
      );
      this.camera.position.add(_shakeOffset);
      appliedShake = true;
    }

    this.renderer.render(this.scene, this.camera);

    if (appliedShake) {
      this.camera.position.sub(_shakeOffset);
    }

    const uiStateKey = `${this.phase}|${this.activeStep}|${this.currentHeight.toFixed(2)}|${this.velocity.toFixed(2)}|${this.sunkMeters.toFixed(3)}|${this.strikeCount}|${this.config.showLabels ? 1 : 0}`;
    const phaseOrStepChanged =
      !this.lastUiStateKey.startsWith(`${this.phase}|${this.activeStep}|`);
    if (
      uiStateKey !== this.lastUiStateKey &&
      (phaseOrStepChanged || now - this.lastUiPushMs >= 105)
    ) {
      this.lastUiPushMs = now;
      this.lastUiStateKey = uiStateKey;
      this.emitTelemetry();
      if (this.config.showLabels) {
        this.emitLabels();
      }
    }

    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.audio.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.removeEventListener('start', this.handleUserOrbitStart);
    this.controls.dispose();

    this.handles.disposables.geometries.forEach((g) => g.dispose());
    this.handles.disposables.materials.forEach((m) => m.dispose());
    this.handles.disposables.textures.forEach((t) => t.dispose());

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
