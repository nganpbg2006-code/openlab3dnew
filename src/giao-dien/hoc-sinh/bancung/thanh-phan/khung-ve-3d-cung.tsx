import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bowAudio } from '../am-thanh/cung';
import {
  computeDrawForceN,
  computeElasticPotentialJ,
  computeExitVelocityMs,
  computeKineticEnergyJ,
  computePenetrationCm,
  createGroundOutcome,
  createTargetOutcome,
  LAUNCH_ANGLE_RAD,
  PHYSICS_CONSTANTS,
} from '../vat-ly/cung';
import { createBowRig } from '../canh/hinh-hoc-cung';
import { createRangeEnvironment } from '../canh/moi-truong-truong-ban';
import {
  CameraPreset,
  PhysicsTelemetry,
  SimulationPhase,
  SimulationSettings,
} from '../kieu-du-lieu/mo-phong';

export interface BowSimulationActions {
  setDrawCm: (cm: number) => void;
  setAim: (yawDeg: number, pitchDeg: number) => void;
  startHoldDraw: () => void;
  stopHoldDrawAndShoot: () => void;
  shoot: () => void;
  reset: () => void;
}

interface BowCanvas3DProps {
  stiffnessNm: number;
  settings: SimulationSettings;
  actionsRef: React.MutableRefObject<BowSimulationActions | null>;
  onTelemetryUpdate: (telemetry: PhysicsTelemetry) => void;
  onUserDragStart?: () => void;
}

// Camera presets: [position, target]
const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Side-angled panoramic view: bow on left, full 0-30m lane & parabolic flight path, target on right
  overview: { pos: [-2.85, 2.55, 8.4], target: [7.4, 1.0, 0] },
  // Behind-bow archer sight view
  aim: { pos: [-1.32, 1.59, 0.16], target: [18.0, 1.5, 0.02] },
  // Close-up on bow limbs, ghost reference, 0-60cm ruler & glowing grip
  bow: { pos: [-0.9, 1.55, 2.25], target: [-0.3, 1.15, 0] },
  // Follow mode starts near bow and tracks flying arrow
  follow: { pos: [-2.4, 1.95, 4.0], target: [4.0, 1.1, 0] },
  // Close-up on circular target at 18 m
  target: { pos: [14.3, 1.85, 2.85], target: [18.0, 1.15, 0] },
};

// Pre-allocated math helpers outside render loop (Zero GC)
const _xAxis = new THREE.Vector3(1, 0, 0);
const _dragPlane = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _intersectPt = new THREE.Vector3();
const _localPt = new THREE.Vector3();
const _nockWorld = new THREE.Vector3();
const _arrowPos = new THREE.Vector3();
const _arrowVel = new THREE.Vector3();
const _arrowDir = new THREE.Vector3();
const _arrowQuat = new THREE.Quaternion();
const _launchDir = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _predPos = new THREE.Vector3();
const _predVel = new THREE.Vector3();
const _predDir = new THREE.Vector3();
const PREVIEW_POOL_SIZE = 120;
const _previewPool: THREE.Vector3[] = Array.from(
  { length: PREVIEW_POOL_SIZE },
  () => new THREE.Vector3()
);

export const BowCanvas3D: React.FC<BowCanvas3DProps> = ({
  stiffnessNm,
  settings,
  actionsRef,
  onTelemetryUpdate,
  onUserDragStart,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Keep latest React props in refs so WebGL effect mounts strictly once
  const stiffnessRef = useRef(stiffnessNm);
  const settingsRef = useRef(settings);
  const telemetryCbRef = useRef(onTelemetryUpdate);
  const dragStartCbRef = useRef(onUserDragStart);

  useEffect(() => {
    stiffnessRef.current = stiffnessNm;
  }, [stiffnessNm]);

  useEffect(() => {
    settingsRef.current = settings;
    bowAudio.setEnabled(settings.soundEnabled);
  }, [settings]);

  useEffect(() => {
    telemetryCbRef.current = onTelemetryUpdate;
  }, [onTelemetryUpdate]);

  useEffect(() => {
    dragStartCbRef.current = onUserDragStart;
  }, [onUserDragStart]);

  // Track camera preset changes to trigger smooth damped glide
  const cameraTransitionRef = useRef<{
    active: boolean;
    preset: CameraPreset;
  }>({ active: false, preset: settings.cameraPreset });

  useEffect(() => {
    cameraTransitionRef.current = {
      active: true,
      preset: settings.cameraPreset,
    };
  }, [settings.cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL detection
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    // 3. Scene, Sky Background & Soft Horizon Depth
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#6fb2e6');
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2('#b5d7f2', 0.0045);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      160
    );
    const initialPreset = CAMERA_PRESETS[settingsRef.current.cameraPreset];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.1;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.485; // Prevent going below grass
    controls.minPolarAngle = 0.12;
    controls.update();

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });

    // 5. Crisp Outdoor Sunlight & 3-Point Rig
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#14532d', 0.52);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff8eb', 2.35);
    sunLight.position.set(8, 18, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 55;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 24;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -10;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.65);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    // 6. Build 3D Range Environment & Composite Bow Rig
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const rangeEnv = createRangeEnvironment(maxAniso);
    scene.add(rangeEnv.group);

    const bowRig = createBowRig(maxAniso);
    scene.add(bowRig.rootGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 7. Mutable Physics State (Runs inside animation loop)
    let phase: SimulationPhase = 'aiming';
    let drawCm = 35; // Start slightly drawn at 35 cm so students immediately see elastic bend & Hình 2.4 comparison!
    let aimPitchDeg: number = PHYSICS_CONSTANTS.LAUNCH_ELEVATION_DEG;
    let aimYawDeg: number = 0;
    let releaseDrawCm = 35;
    let releaseStiffness = stiffnessRef.current;
    let storedEnergyJ = computeElasticPotentialJ(releaseStiffness, drawCm);
    let recoilElapsed = 0;
    let stringVibrationTime = -1; // > 0 when string is oscillating after release
    let currentVelocityMs = 0;
    let currentKineticJ = 0;
    let currentDistanceM: number = 0;
    let currentHeightM: number = PHYSICS_CONSTANTS.BOW_HEIGHT_M;
    let currentOutcome: PhysicsTelemetry['outcome'] = null;
    const trailPoints: THREE.Vector3[] = [];
    let lastTrailSampleDist = -1;

    // Pointer drag & aiming state
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1); // Hit gripHitProxy & aimHitProxy
    const pointerNdc = new THREE.Vector2();
    let isHovered = false;
    let isAimTipHovered = false;
    let isDraggingString = false;
    let isDraggingArrowTip = false;
    let isDraggingAim = false;
    let isHoldDrawing = false;
    let lastAimClientX = 0;
    let lastAimClientY = 0;
    let dragPointerId: number | null = null;
    let lastHoverCheck = 0;

    // Keyboard aim keys state
    const pressedKeys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      pressedKeys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTelemetryEmitMs = 0;
    function emitTelemetry(force = true) {
      const nowEmitMs = performance.now();
      if (!force && nowEmitMs - lastTelemetryEmitMs < 105) return;
      lastTelemetryEmitMs = nowEmitMs;
      const k = phase === 'aiming' ? stiffnessRef.current : releaseStiffness;
      const potJ =
        phase === 'aiming' || phase === 'recoiling'
          ? computeElasticPotentialJ(k, drawCm)
          : 0;
      const forceN =
        phase === 'aiming' || phase === 'recoiling'
          ? computeDrawForceN(k, drawCm)
          : 0;

      telemetryCbRef.current({
        phase,
        drawCm,
        stiffnessNm: k,
        aimPitchDeg,
        aimYawDeg,
        forceN,
        potentialEnergyJ: potJ,
        kineticEnergyJ: currentKineticJ,
        initialEnergyJ:
          phase === 'aiming'
            ? potJ
            : storedEnergyJ,
        velocityMs: currentVelocityMs,
        distanceM: currentDistanceM,
        heightM: currentHeightM,
        outcome: currentOutcome,
      });
    }

    function resetExperiment() {
      phase = 'aiming';
      drawCm = 0;
      releaseDrawCm = 0;
      storedEnergyJ = 0;
      recoilElapsed = 0;
      stringVibrationTime = -1;
      currentVelocityMs = 0;
      currentKineticJ = 0;
      currentDistanceM = 0;
      currentHeightM = PHYSICS_CONSTANTS.BOW_HEIGHT_M;
      currentOutcome = null;
      trailPoints.length = 0;
      lastTrailSampleDist = -1;
      rangeEnv.clearTrajectoryTrail();
      cameraTransitionRef.current = { active: true, preset: 'overview' };
      emitTelemetry();
    }

    function shootArrow() {
      if (phase !== 'aiming' || drawCm < 1.5) return;
      releaseDrawCm = drawCm;
      releaseStiffness = stiffnessRef.current;
      storedEnergyJ = computeElasticPotentialJ(releaseStiffness, releaseDrawCm);
      recoilElapsed = 0;
      stringVibrationTime = -1;
      currentVelocityMs = 0;
      currentKineticJ = 0;
      currentDistanceM = 0;
      currentHeightM = PHYSICS_CONSTANTS.BOW_HEIGHT_M;
      currentOutcome = null;
      trailPoints.length = 0;
      lastTrailSampleDist = -1;
      rangeEnv.clearTrajectoryTrail();
      phase = 'recoiling';

      const maxEnergy = computeElasticPotentialJ(
        PHYSICS_CONSTANTS.MAX_STIFFNESS_NM,
        PHYSICS_CONSTANTS.MAX_DRAW_CM
      );
      bowAudio.playRelease(Math.min(1, storedEnergyJ / maxEnergy));
      emitTelemetry();
    }

    actionsRef.current = {
      setDrawCm: (cm: number) => {
        if (phase !== 'aiming') return;
        drawCm = THREE.MathUtils.clamp(cm, 0, PHYSICS_CONSTANTS.MAX_DRAW_CM);
        emitTelemetry();
      },
      setAim: (yawDeg: number, pitchDeg: number) => {
        if (phase !== 'aiming') return;
        aimYawDeg = THREE.MathUtils.clamp(
          yawDeg,
          PHYSICS_CONSTANTS.MIN_YAW_DEG,
          PHYSICS_CONSTANTS.MAX_YAW_DEG
        );
        aimPitchDeg = THREE.MathUtils.clamp(
          pitchDeg,
          PHYSICS_CONSTANTS.MIN_PITCH_DEG,
          PHYSICS_CONSTANTS.MAX_PITCH_DEG
        );
        emitTelemetry();
      },
      startHoldDraw: () => {
        if (phase !== 'aiming') return;
        drawCm = 0;
        isHoldDrawing = true;
        emitTelemetry();
      },
      stopHoldDrawAndShoot: () => {
        if (!isHoldDrawing) return;
        isHoldDrawing = false;
        if (phase === 'aiming' && drawCm >= 2.0) {
          shootArrow();
        } else {
          drawCm = 0;
          emitTelemetry();
        }
      },
      shoot: shootArrow,
      reset: resetExperiment,
    };

    // Emit initial state (35 cm pre-drawn for immediate visual clarity of Hình 2.4)
    emitTelemetry();

    // --- Pointer Raycasting for Direct Bowstring Pull & Free Aiming ---
    function updatePointerNdc(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function computeDragDrawCm(): number {
      raycaster.setFromCamera(pointerNdc, camera);
      if (!raycaster.ray.intersectPlane(_dragPlane, _intersectPt)) {
        return drawCm;
      }
      _localPt.copy(_intersectPt);
      bowRig.bowPivot.worldToLocal(_localPt);
      // Draw displacement x in meters is distance behind BRACE_X_M along -X
      const rawDrawM = PHYSICS_CONSTANTS.BRACE_X_M - _localPt.x;
      return THREE.MathUtils.clamp(
        rawDrawM * 100,
        0,
        PHYSICS_CONSTANTS.MAX_DRAW_CM
      );
    }

    const onPointerDown = (e: PointerEvent) => {
      if (phase !== 'aiming') return;
      updatePointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const gripHits = raycaster.intersectObject(bowRig.gripHitProxy, false);

      if (gripHits.length > 0) {
        isDraggingString = true;
        dragPointerId = e.pointerId;
        controls.enabled = false;
        cameraTransitionRef.current.active = false;
        renderer.domElement.style.cursor = 'grabbing';
        renderer.domElement.setPointerCapture(e.pointerId);

        // Setup stable drag plane passing through current nock point
        bowRig.getNockWorldPosition(_nockWorld);
        camera.getWorldDirection(_camForward);
        _planeNormal.set(_camForward.x, 0, _camForward.z);
        if (Math.abs(_planeNormal.z) > 0.28 || _planeNormal.lengthSq() < 0.01) {
          _planeNormal.set(0, 0, 1);
        } else {
          _planeNormal.normalize();
        }
        _dragPlane.setFromNormalAndCoplanarPoint(_planeNormal, _nockWorld);
        dragStartCbRef.current?.();
        return;
      }

      const tipHits = raycaster.intersectObject(bowRig.aimHitProxy, false);
      if (tipHits.length > 0) {
        // Dragging arrowhead directly tilts arrow up/down (and yaw horizontally)
        isDraggingArrowTip = true;
        dragPointerId = e.pointerId;
        lastAimClientX = e.clientX;
        lastAimClientY = e.clientY;
        controls.enabled = false;
        cameraTransitionRef.current.active = false;
        renderer.domElement.style.cursor = 'ns-resize';
        renderer.domElement.setPointerCapture(e.pointerId);
        return;
      }

      if (settingsRef.current.cameraPreset === 'aim') {
        // In dedicated 'Ngắm bắn' mode, dragging anywhere outside handles aims freely
        isDraggingAim = true;
        dragPointerId = e.pointerId;
        lastAimClientX = e.clientX;
        lastAimClientY = e.clientY;
        controls.enabled = false;
        renderer.domElement.style.cursor = 'crosshair';
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerNdc(e);

      if (isDraggingString && e.pointerId === dragPointerId) {
        const nextCm = computeDragDrawCm();
        if (Math.abs(nextCm - drawCm) > 0.15) {
          drawCm = nextCm;
          bowAudio.playDrawTick(drawCm / PHYSICS_CONSTANTS.MAX_DRAW_CM);
          emitTelemetry();
        }
        return;
      }

      if (isDraggingArrowTip && e.pointerId === dragPointerId) {
        const dx = e.clientX - lastAimClientX;
        const dy = e.clientY - lastAimClientY;
        lastAimClientX = e.clientX;
        lastAimClientY = e.clientY;

        aimPitchDeg = THREE.MathUtils.clamp(
          aimPitchDeg - dy * 0.2,
          PHYSICS_CONSTANTS.MIN_PITCH_DEG,
          PHYSICS_CONSTANTS.MAX_PITCH_DEG
        );
        if (settingsRef.current.cameraPreset === 'aim') {
          aimYawDeg = THREE.MathUtils.clamp(
            aimYawDeg + dx * 0.12,
            PHYSICS_CONSTANTS.MIN_YAW_DEG,
            PHYSICS_CONSTANTS.MAX_YAW_DEG
          );
        }
        emitTelemetry();
        return;
      }

      if (isDraggingAim && e.pointerId === dragPointerId) {
        const dx = e.clientX - lastAimClientX;
        const dy = e.clientY - lastAimClientY;
        lastAimClientX = e.clientX;
        lastAimClientY = e.clientY;

        aimYawDeg = THREE.MathUtils.clamp(
          aimYawDeg + dx * 0.14,
          PHYSICS_CONSTANTS.MIN_YAW_DEG,
          PHYSICS_CONSTANTS.MAX_YAW_DEG
        );
        aimPitchDeg = THREE.MathUtils.clamp(
          aimPitchDeg - dy * 0.14,
          PHYSICS_CONSTANTS.MIN_PITCH_DEG,
          PHYSICS_CONSTANTS.MAX_PITCH_DEG
        );
        emitTelemetry();
        return;
      }

      // Throttle hover raycast
      const now = performance.now();
      if (now - lastHoverCheck < 40) return;
      lastHoverCheck = now;

      if (phase === 'aiming') {
        raycaster.setFromCamera(pointerNdc, camera);
        const gripHits = raycaster.intersectObject(bowRig.gripHitProxy, false);
        const tipHits =
          gripHits.length === 0
            ? raycaster.intersectObject(bowRig.aimHitProxy, false)
            : [];
        isHovered = gripHits.length > 0;
        isAimTipHovered = tipHits.length > 0;

        renderer.domElement.style.cursor = isHovered
          ? 'grab'
          : isAimTipHovered
            ? 'ns-resize'
            : settingsRef.current.cameraPreset === 'aim'
              ? 'crosshair'
              : 'default';
      } else if (isHovered || isAimTipHovered) {
        isHovered = false;
        isAimTipHovered = false;
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingArrowTip && e.pointerId === dragPointerId) {
        isDraggingArrowTip = false;
        dragPointerId = null;
        controls.enabled = settingsRef.current.cameraPreset !== 'aim';
        renderer.domElement.style.cursor = isAimTipHovered
          ? 'ns-resize'
          : settingsRef.current.cameraPreset === 'aim'
            ? 'crosshair'
            : 'default';
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        return;
      }

      if (isDraggingAim && e.pointerId === dragPointerId) {
        isDraggingAim = false;
        dragPointerId = null;
        renderer.domElement.style.cursor =
          settingsRef.current.cameraPreset === 'aim' ? 'crosshair' : 'default';
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        return;
      }

      if (!isDraggingString || e.pointerId !== dragPointerId) return;
      isDraggingString = false;
      dragPointerId = null;
      controls.enabled = settingsRef.current.cameraPreset !== 'aim';
      renderer.domElement.style.cursor = isHovered
        ? 'grab'
        : settingsRef.current.cameraPreset === 'aim'
          ? 'crosshair'
          : 'default';
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }

      if (drawCm >= 2.0) {
        shootArrow();
      } else {
        drawCm = 0;
        emitTelemetry();
      }
    };

    const handleWindowBlur = () => {
      isDraggingArrowTip = false;
      isDraggingAim = false;
      isDraggingString = false;
      dragPointerId = null;
      controls.enabled = settingsRef.current.cameraPreset !== 'aim';
      renderer.domElement.style.cursor =
        settingsRef.current.cameraPreset === 'aim' ? 'crosshair' : 'default';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', handleWindowBlur);

    // --- 8. Resize Handling ---
    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // --- 9. Animation Loop with Software-WebGL Pacing ---
    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepSimulation(rawDt: number) {
      const timeScale = settingsRef.current.slowMotion
        ? PHYSICS_CONSTANTS.SLOW_MOTION_SCALE
        : 1.0;
      const dt = Math.min(rawDt, 0.05) * timeScale;

      if (phase === 'recoiling') {
        recoilElapsed += dt;
        const progress = Math.min(
          1,
          recoilElapsed / PHYSICS_CONSTANTS.RECOIL_DURATION_S
        );
        // Harmonic spring recoil: x(t) = x0 * cos(pi/2 * progress)
        drawCm = releaseDrawCm * Math.cos((Math.PI * 0.5) * progress);

        const remainingPotJ = computeElasticPotentialJ(releaseStiffness, drawCm);
        currentKineticJ = Math.max(0, storedEnergyJ - remainingPotJ);
        currentVelocityMs = Math.sqrt(
          (2 * currentKineticJ) / PHYSICS_CONSTANTS.ARROW_MASS_KG
        );

        if (progress >= 1) {
          drawCm = 0;
          stringVibrationTime = 0;
          const exitV = computeExitVelocityMs(releaseStiffness, releaseDrawCm);
          currentVelocityMs = exitV;
          currentKineticJ = storedEnergyJ;

          // Place arrow at exact brace launch origin & launch along full 3D aim direction
          bowRig.getBraceWorldPosition(_arrowPos);
          bowRig.getLaunchDirection(_launchDir);
          _arrowVel.copy(_launchDir).multiplyScalar(exitV);
          trailPoints.push(_arrowPos.clone());
          lastTrailSampleDist = Math.hypot(_arrowPos.x, _arrowPos.z);
          phase = 'flying';
        }
        emitTelemetry();
      } else if (phase === 'flying') {
        // Sub-step integration for exact 3D target plane & ground collision
        const subSteps = 4;
        const subDt = dt / subSteps;
        let landedThisFrame = false;

        for (let s = 0; s < subSteps; s++) {
          const prevX = _arrowPos.x;
          const prevY = _arrowPos.y;
          const prevZ = _arrowPos.z;

          _arrowDir.copy(_arrowVel).normalize();
          const prevTipX = prevX + _arrowDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const prevTipY = prevY + _arrowDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const prevTipZ = prevZ + _arrowDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M;

          _arrowVel.y -= PHYSICS_CONSTANTS.GRAVITY * subDt;
          _arrowPos.x += _arrowVel.x * subDt;
          _arrowPos.y += _arrowVel.y * subDt;
          _arrowPos.z += _arrowVel.z * subDt;

          _arrowDir.copy(_arrowVel).normalize();
          const tipX = _arrowPos.x + _arrowDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipY = _arrowPos.y + _arrowDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipZ = _arrowPos.z + _arrowDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M;

          // 1) Check Circular Target Collision at X = TARGET_X_M
          if (
            prevTipX < PHYSICS_CONSTANTS.TARGET_X_M &&
            tipX >= PHYSICS_CONSTANTS.TARGET_X_M
          ) {
            const frac =
              (PHYSICS_CONSTANTS.TARGET_X_M - prevTipX) /
              Math.max(0.0001, tipX - prevTipX);
            const hitY = THREE.MathUtils.lerp(prevTipY, tipY, frac);
            const hitZ = THREE.MathUtils.lerp(prevTipZ, tipZ, frac);
            const offsetY = hitY - PHYSICS_CONSTANTS.TARGET_CENTER_Y_M;
            const offsetZ = hitZ;

            if (Math.hypot(offsetY, offsetZ) <= PHYSICS_CONSTANTS.TARGET_RADIUS_M) {
              const speed = _arrowVel.length();
              const ke = computeKineticEnergyJ(speed);
              const penM = computePenetrationCm(ke) / 100;
              const backDist = PHYSICS_CONSTANTS.ARROW_LENGTH_M - penM;

              _arrowPos.set(
                PHYSICS_CONSTANTS.TARGET_X_M - _arrowDir.x * backDist,
                hitY - _arrowDir.y * backDist,
                hitZ - _arrowDir.z * backDist
              );
              bowRig.arrowMesh.position.copy(_arrowPos);
              _arrowQuat.setFromUnitVectors(_xAxis, _arrowDir);
              bowRig.arrowMesh.quaternion.copy(_arrowQuat);

              trailPoints.push(
                new THREE.Vector3(PHYSICS_CONSTANTS.TARGET_X_M, hitY, hitZ)
              );
              rangeEnv.updateTrajectoryTrail(trailPoints);

              const maxEnergy = computeElasticPotentialJ(
                PHYSICS_CONSTANTS.MAX_STIFFNESS_NM,
                PHYSICS_CONSTANTS.MAX_DRAW_CM
              );
              const energyRatio = Math.min(1, storedEnergyJ / maxEnergy);
              rangeEnv.triggerTargetImpact(0.035 + energyRatio * 0.14);
              bowAudio.playImpact(true, energyRatio);

              currentVelocityMs = speed;
              currentKineticJ = ke;
              currentDistanceM = Math.hypot(PHYSICS_CONSTANTS.TARGET_X_M, hitZ);
              currentHeightM = hitY;
              currentOutcome = createTargetOutcome(
                offsetY,
                offsetZ,
                speed,
                storedEnergyJ
              );
              phase = 'landed';
              landedThisFrame = true;
              break;
            }
          }

          // 2) Check Ground Collision (y <= 0.02 m)
          if (tipY <= 0.02) {
            const frac =
              (0.02 - prevTipY) / Math.max(-0.0001, tipY - prevTipY);
            const tClamped = THREE.MathUtils.clamp(frac, 0, 1);
            const hitX = THREE.MathUtils.lerp(prevTipX, tipX, tClamped);
            const hitZ = THREE.MathUtils.lerp(prevTipZ, tipZ, tClamped);
            const speed = _arrowVel.length();
            const ke = computeKineticEnergyJ(speed);
            const backDist = PHYSICS_CONSTANTS.ARROW_LENGTH_M - 0.12;

            _arrowPos.set(
              hitX - _arrowDir.x * backDist,
              0.02 - _arrowDir.y * backDist,
              hitZ - _arrowDir.z * backDist
            );
            bowRig.arrowMesh.position.copy(_arrowPos);
            _arrowQuat.setFromUnitVectors(_xAxis, _arrowDir);
            bowRig.arrowMesh.quaternion.copy(_arrowQuat);

            trailPoints.push(new THREE.Vector3(hitX, 0.03, hitZ));
            rangeEnv.updateTrajectoryTrail(trailPoints);

            bowAudio.playImpact(false, 0.3);

            currentVelocityMs = speed;
            currentKineticJ = ke;
            currentDistanceM = Math.hypot(hitX, hitZ);
            currentHeightM = 0;
            currentOutcome = createGroundOutcome(
              currentDistanceM,
              speed,
              storedEnergyJ
            );
            phase = 'landed';
            landedThisFrame = true;
            break;
          }
        }

        if (!landedThisFrame) {
          _arrowDir.copy(_arrowVel).normalize();
          bowRig.arrowMesh.position.copy(_arrowPos);
          _arrowQuat.setFromUnitVectors(_xAxis, _arrowDir);
          bowRig.arrowMesh.quaternion.copy(_arrowQuat);

          const tipX = _arrowPos.x + _arrowDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipY = _arrowPos.y + _arrowDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipZ = _arrowPos.z + _arrowDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M;

          currentVelocityMs = _arrowVel.length();
          currentKineticJ = computeKineticEnergyJ(currentVelocityMs);
          currentDistanceM = Math.hypot(tipX, tipZ);
          currentHeightM = Math.max(0, tipY);

          const distFromOrigin = Math.hypot(_arrowPos.x, _arrowPos.z);
          if (distFromOrigin - lastTrailSampleDist > 0.25) {
            trailPoints.push(
              new THREE.Vector3(
                _arrowPos.x + _arrowDir.x * 0.4,
                _arrowPos.y + _arrowDir.y * 0.4,
                _arrowPos.z + _arrowDir.z * 0.4
              )
            );
            lastTrailSampleDist = distFromOrigin;
            rangeEnv.updateTrajectoryTrail(trailPoints);
          }
        }
        emitTelemetry();
      } else if (phase === 'aiming') {
        let stateChanged = false;
        if (isHoldDrawing) {
          const nextCm = Math.min(
            PHYSICS_CONSTANTS.MAX_DRAW_CM,
            drawCm + 42 * rawDt
          );
          if (nextCm !== drawCm) {
            drawCm = nextCm;
            bowAudio.playDrawTick(drawCm / PHYSICS_CONSTANTS.MAX_DRAW_CM);
            stateChanged = true;
          }
        }
        // Keyboard aiming (Arrow keys or WASD)
        const aimSpeed = 24 * rawDt;
        if (pressedKeys['ArrowUp'] || pressedKeys['KeyW']) {
          aimPitchDeg = THREE.MathUtils.clamp(
            aimPitchDeg + aimSpeed,
            PHYSICS_CONSTANTS.MIN_PITCH_DEG,
            PHYSICS_CONSTANTS.MAX_PITCH_DEG
          );
          stateChanged = true;
        }
        if (pressedKeys['ArrowDown'] || pressedKeys['KeyS']) {
          aimPitchDeg = THREE.MathUtils.clamp(
            aimPitchDeg - aimSpeed,
            PHYSICS_CONSTANTS.MIN_PITCH_DEG,
            PHYSICS_CONSTANTS.MAX_PITCH_DEG
          );
          stateChanged = true;
        }
        if (pressedKeys['ArrowLeft'] || pressedKeys['KeyA']) {
          aimYawDeg = THREE.MathUtils.clamp(
            aimYawDeg - aimSpeed,
            PHYSICS_CONSTANTS.MIN_YAW_DEG,
            PHYSICS_CONSTANTS.MAX_YAW_DEG
          );
          stateChanged = true;
        }
        if (pressedKeys['ArrowRight'] || pressedKeys['KeyD']) {
          aimYawDeg = THREE.MathUtils.clamp(
            aimYawDeg + aimSpeed,
            PHYSICS_CONSTANTS.MIN_YAW_DEG,
            PHYSICS_CONSTANTS.MAX_YAW_DEG
          );
          stateChanged = true;
        }
        if (stateChanged) emitTelemetry(false);
      }

      // Bowstring post-release damped oscillation
      let vibOffsetX = 0;
      if (stringVibrationTime >= 0) {
        stringVibrationTime += dt;
        const amp = Math.min(0.06, (releaseDrawCm / 60) * 0.055);
        vibOffsetX =
          amp *
          Math.exp(-8.5 * stringVibrationTime) *
          Math.sin(48 * stringVibrationTime);
        if (stringVibrationTime > 0.7) {
          stringVibrationTime = -1;
          vibOffsetX = 0;
        }
      }

      // Update bow visual deformation & glow
      const activeK = phase === 'aiming' ? stiffnessRef.current : releaseStiffness;
      const maxReferenceEnergy = computeElasticPotentialJ(
        PHYSICS_CONSTANTS.MAX_STIFFNESS_NM,
        PHYSICS_CONSTANTS.MAX_DRAW_CM
      );
      const currentWt = computeElasticPotentialJ(activeK, drawCm);
      const energyRatio = THREE.MathUtils.clamp(
        currentWt / maxReferenceEnergy,
        0,
        1
      );
      const forceN = computeDrawForceN(activeK, drawCm);

      bowRig.updateBowState(
        drawCm,
        forceN,
        energyRatio,
        vibOffsetX,
        settingsRef.current.showGhostReference,
        isHovered,
        isDraggingString,
        phase === 'aiming' || phase === 'recoiling',
        aimYawDeg,
        aimPitchDeg,
        isAimTipHovered,
        isDraggingArrowTip
      );

      // Update live ballistic trajectory preview & predicted impact marker while aiming
      if (phase === 'aiming' && drawCm >= 2.0) {
        const predSpeed = computeExitVelocityMs(activeK, drawCm);
        bowRig.getBraceWorldPosition(_predPos);
        bowRig.getLaunchDirection(_predDir);
        _predVel.copy(_predDir).multiplyScalar(predSpeed);

        let ptCount = 0;
        let hitX = _predPos.x;
        let hitY = _predPos.y;
        let hitZ = _predPos.z;
        let hitOnTarget = false;

        // First preview point at arrow tip at brace launch
        _previewPool[ptCount++].set(
          _predPos.x + _predDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M,
          _predPos.y + _predDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M,
          _predPos.z + _predDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M
        );

        const simDt = 0.015;
        for (let step = 0; step < PREVIEW_POOL_SIZE - 1; step++) {
          _predDir.copy(_predVel).normalize();
          const prevTipX = _predPos.x + _predDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const prevTipY = _predPos.y + _predDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const prevTipZ = _predPos.z + _predDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M;

          _predVel.y -= PHYSICS_CONSTANTS.GRAVITY * simDt;
          _predPos.x += _predVel.x * simDt;
          _predPos.y += _predVel.y * simDt;
          _predPos.z += _predVel.z * simDt;

          _predDir.copy(_predVel).normalize();
          const tipX = _predPos.x + _predDir.x * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipY = _predPos.y + _predDir.y * PHYSICS_CONSTANTS.ARROW_LENGTH_M;
          const tipZ = _predPos.z + _predDir.z * PHYSICS_CONSTANTS.ARROW_LENGTH_M;

          if (
            prevTipX < PHYSICS_CONSTANTS.TARGET_X_M &&
            tipX >= PHYSICS_CONSTANTS.TARGET_X_M
          ) {
            const frac =
              (PHYSICS_CONSTANTS.TARGET_X_M - prevTipX) /
              Math.max(0.0001, tipX - prevTipX);
            const tHitY = THREE.MathUtils.lerp(prevTipY, tipY, frac);
            const tHitZ = THREE.MathUtils.lerp(prevTipZ, tipZ, frac);
            if (
              Math.hypot(
                tHitY - PHYSICS_CONSTANTS.TARGET_CENTER_Y_M,
                tHitZ
              ) <= PHYSICS_CONSTANTS.TARGET_RADIUS_M
            ) {
              hitX = PHYSICS_CONSTANTS.TARGET_X_M;
              hitY = tHitY;
              hitZ = tHitZ;
              hitOnTarget = true;
              _previewPool[ptCount++].set(hitX, hitY, hitZ);
              break;
            }
          }

          if (tipY <= 0.02) {
            const frac = THREE.MathUtils.clamp(
              (0.02 - prevTipY) / Math.max(-0.0001, tipY - prevTipY),
              0,
              1
            );
            hitX = THREE.MathUtils.lerp(prevTipX, tipX, frac);
            hitY = 0.02;
            hitZ = THREE.MathUtils.lerp(prevTipZ, tipZ, frac);
            _previewPool[ptCount++].set(hitX, hitY, hitZ);
            break;
          }

          if (tipX > 34) break;
          _previewPool[ptCount++].set(tipX, tipY, tipZ);
        }

        rangeEnv.updateAimPreview(
          _previewPool,
          ptCount,
          hitX,
          hitY,
          hitZ,
          hitOnTarget
        );
      } else {
        rangeEnv.clearAimPreview();
      }

      rangeEnv.update(rawDt);
    }

    function updateCamera(rawDt: number) {
      const presetMode = settingsRef.current.cameraPreset;
      const lockOrbit =
        presetMode === 'aim' ||
        isDraggingString ||
        isDraggingArrowTip ||
        isDraggingAim;
      controls.enabled = !lockOrbit;

      if (presetMode === 'aim') {
        bowRig.getAimCameraPoints(_desiredCamPos, _desiredTarget);
        if (cameraTransitionRef.current.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 14, rawDt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 14, rawDt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 14, rawDt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 14, rawDt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 14, rawDt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 14, rawDt);
          if (
            camera.position.distanceTo(_desiredCamPos) < 0.025 &&
            controls.target.distanceTo(_desiredTarget) < 0.025
          ) {
            cameraTransitionRef.current.active = false;
          }
        } else {
          // 1:1 lockstep between camera view and bow elevation/yaw
          camera.position.copy(_desiredCamPos);
          controls.target.copy(_desiredTarget);
        }
      } else if (presetMode === 'follow' && phase === 'flying') {
        _desiredTarget.set(
          Math.max(1.5, _arrowPos.x + 1.2),
          Math.max(0.8, _arrowPos.y),
          _arrowPos.z
        );
        _desiredCamPos.set(
          _desiredTarget.x - 2.6,
          _desiredTarget.y + 1.1,
          _desiredTarget.z + 4.4
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 6, rawDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 6, rawDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 6, rawDt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 7, rawDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 7, rawDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 7, rawDt);
      } else if (cameraTransitionRef.current.active) {
        const preset = CAMERA_PRESETS[cameraTransitionRef.current.preset];
        _desiredCamPos.set(...preset.pos);
        _desiredTarget.set(...preset.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 6, rawDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 6, rawDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 6, rawDt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 6, rawDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 6, rawDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 6, rawDt);

        if (
          camera.position.distanceTo(_desiredCamPos) < 0.03 &&
          controls.target.distanceTo(_desiredTarget) < 0.03
        ) {
          cameraTransitionRef.current.active = false;
        }
      }
      controls.update();
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;

      stepSimulation(rawDt);
      updateCamera(rawDt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    // Cleanup on unmount
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', handleWindowBlur);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      controls.dispose();
      bowRig.dispose();
      rangeEnv.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/80 text-white p-6">
          <div className="max-w-md rounded-xl bg-slate-800 border border-slate-700 p-5 text-center">
            <h2 className="font-display text-lg font-bold mb-2">
              Ngữ cảnh đồ họa 3D tạm gián đoạn
            </h2>
            <p className="text-sm text-slate-300">
              Trình duyệt đang khôi phục bộ xử lý WebGL. Vui lòng chờ giây lát
              hoặc tải lại trang nếu màn hình không tự cập nhật.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
