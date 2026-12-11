import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LabAudioEngine } from '../am-thanh/phong-lab';
import {
  CameraPresetId,
  SimulationState,
  computeDerivedPhysics,
} from '../vat-ly/mo-hinh-mo-phong';
import { buildAlarmClock } from '../canh/xay-dung-dong-ho-bao-thuc';
import { buildBellJar } from '../canh/xay-dung-lo-chuong';
import { buildPressureGauge } from '../canh/xay-dung-dong-ho-do-ap-suat';
import { buildVacuumPump } from '../canh/xay-dung-bom-chan-khong';
import { buildPhysicsEffects } from '../canh/hieu-ung';
import {
  createClockDialTexture,
  createContactShadowTexture,
  createLabBenchTexture,
  createPressureGaugeTexture,
  createPumpNameplateTexture,
} from '../canh/van';

interface PhysicsLabCanvasProps {
  simState: SimulationState;
  cameraRequestToken: number;
  audioEngine: LabAudioEngine;
  onVacuumLevelStep: (nextVacuumLevel: number, stopPump?: boolean, stopRestore?: boolean) => void;
}

interface AnnotationSpec {
  id: string;
  label: string;
  anchor: THREE.Vector3;
  offsetPx: [number, number];
}

const ANNOTATIONS: AnnotationSpec[] = [
  {
    id: 'bell_jar',
    label: 'Chuông thủy tinh',
    anchor: new THREE.Vector3(-2.65, 3.35, 0.25),
    offsetPx: [-92, -34],
  },
  {
    id: 'alarm_clock',
    label: 'Đồng hồ báo thức',
    anchor: new THREE.Vector3(-1.65, 2.02, 0.28),
    offsetPx: [-110, -56],
  },
  {
    id: 'sealed_base',
    label: 'Đế kín & đệm cách âm',
    anchor: new THREE.Vector3(-2.55, 0.28, 1.1),
    offsetPx: [-84, 34],
  },
  {
    id: 'pressure_gauge',
    label: 'Đồng hồ đo áp suất (kPa)',
    anchor: new THREE.Vector3(0.76, 1.82, 0.45),
    offsetPx: [24, -46],
  },
  {
    id: 'hose',
    label: 'Ống dẫn khí',
    anchor: new THREE.Vector3(1.56, 0.72, 0.3),
    offsetPx: [20, 42],
  },
  {
    id: 'vacuum_pump',
    label: 'Máy hút chân không',
    anchor: new THREE.Vector3(3.15, 1.78, -0.05),
    offsetPx: [34, -44],
  },
];

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  overview: {
    pos: new THREE.Vector3(0.45, 3.15, 7.65),
    target: new THREE.Vector3(0.45, 1.48, 0.0),
  },
  front: {
    pos: new THREE.Vector3(0.55, 1.72, 8.15),
    target: new THREE.Vector3(0.55, 1.52, 0.0),
  },
  top: {
    pos: new THREE.Vector3(0.35, 8.6, 2.35),
    target: new THREE.Vector3(0.35, 0.9, 0.0),
  },
  clockClose: {
    pos: new THREE.Vector3(-1.45, 1.76, 2.95),
    target: new THREE.Vector3(-1.65, 1.45, 0.0),
  },
  insideJar: {
    pos: new THREE.Vector3(-1.62, 1.88, 1.32),
    target: new THREE.Vector3(-1.65, 1.52, 0.0),
  },
};

const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export const PhysicsLabCanvas: React.FC<PhysicsLabCanvasProps> = ({
  simState,
  cameraRequestToken,
  audioEngine,
  onVacuumLevelStep,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs synced with latest React state so WebGL mounts once and never resets
  const simStateRef = useRef<SimulationState>(simState);
  simStateRef.current = simState;

  const onVacuumStepRef = useRef(onVacuumLevelStep);
  onVacuumStepRef.current = onVacuumLevelStep;

  const cameraTransitionRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: CAMERA_PRESETS.overview.pos.clone(),
    targetLook: CAMERA_PRESETS.overview.target.clone(),
  });

  // Annotation DOM refs updated directly in animation loop (0 React re-renders)
  const labelElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const lineElsRef = useRef<Record<string, SVGLineElement | null>>({});
  const dotElsRef = useRef<Record<string, SVGCircleElement | null>>({});

  // Trigger smooth camera preset transition whenever preset or token changes
  useEffect(() => {
    const preset = CAMERA_PRESETS[simState.cameraPreset] ?? CAMERA_PRESETS.overview;
    cameraTransitionRef.current.active = true;
    cameraTransitionRef.current.targetPos.copy(preset.pos);
    cameraTransitionRef.current.targetLook.copy(preset.target);
  }, [simState.cameraPreset, cameraRequestToken]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = canvasMountRef.current;
    if (!container || !mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    // 1. Renderer setup with modern color pipeline & software-WebGL guard
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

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
      handleContextRestored,
    );

    // 2. Scene, Dark Studio Lab Backdrop, Horizon Fog & RoomEnvironment IBL
    const scene = new THREE.Scene();
    const bgHex = 0x0a0d13;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 13, 30);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.copy(CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.65;
    controls.maxDistance = 14.5;
    controls.maxPolarAngle = Math.PI * 0.485; // Keep camera above workbench surface
    controls.minPolarAngle = 0.08;
    controls.update();

    // Cancel scripted camera transition immediately when user interacts
    const handleControlStart = () => {
      cameraTransitionRef.current.active = false;
      audioEngine.unlock();
    };
    controls.addEventListener('start', handleControlStart);

    // 4. Three-Point Dark Studio Physics Lab Lighting Rig (Warm key + Cool hemi fill + Crisp rim)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    hemiLight.position.set(0, 14, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.05);
    keyLight.position.set(6.5, 10.5, 7.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 3.5;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.78);
    fillLight.position.set(-7.5, 5.2, 4.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    rimLight.position.set(-2.0, 6.2, -7.5);
    scene.add(rimLight);

    // 5. Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const clockDialTex = createClockDialTexture(maxAniso);
    const pressureGaugeTex = createPressureGaugeTexture(maxAniso);
    const benchTextures = createLabBenchTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();
    const pumpNameplateTex = createPumpNameplateTexture(maxAniso);

    // 6. Realistic Physics Lab Workbench Surface (top plane flush at y = 0)
    const benchGroup = new THREE.Group();
    benchGroup.name = 'LabWorkbench';

    const tabletopMat = new THREE.MeshStandardMaterial({
      map: benchTextures.map,
      roughnessMap: benchTextures.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
    });
    const tabletop = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.34, 8.4),
      tabletopMat,
    );
    tabletop.position.set(0.4, -0.17, 0);
    tabletop.receiveShadow = true;
    benchGroup.add(tabletop);

    // Dark rubberized lab edge molding along front of bench
    const edgeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(16.06, 0.36, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x0f131a,
        roughness: 0.45,
        metalness: 0.35,
      }),
    );
    edgeTrim.position.set(0.4, -0.17, 4.22);
    benchGroup.add(edgeTrim);

    // Steel workbench frame apron underneath
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.52, 7.2),
      new THREE.MeshStandardMaterial({
        color: 0x111620,
        roughness: 0.55,
        metalness: 0.5,
      }),
    );
    apron.position.set(0.4, -0.6, 0);
    benchGroup.add(apron);

    // Subtle dark studio backdrop plane
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0c1017,
        roughness: 0.95,
        metalness: 0.0,
      }),
    );
    backWall.position.set(0.4, 5.2, -5.6);
    backWall.receiveShadow = true;
    benchGroup.add(backWall);

    scene.add(benchGroup);

    // Contact shadow planes directly on tabletop (y = 0.004 to prevent Z-fighting)
    const addContactShadow = (x: number, z: number, sx: number, sz: number, opacity = 0.42) => {
      const mat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, 0.004, z);
      scene.add(plane);
    };

    // 7. Assemble All 4 Apparatus Groups at Grounded Bench Coordinates
    // A. Bell Jar Assembly
    const bellJarPos = new THREE.Vector3(-1.65, 0, 0);
    const bellJar = buildBellJar(isSoftwareGl);
    bellJar.group.position.copy(bellJarPos);
    scene.add(bellJar.group);
    addContactShadow(bellJarPos.x, bellJarPos.z, 4.4, 4.4, 0.44);

    // B. Twin-Bell Alarm Clock resting squarely on the acoustic foam pad (y = 0.44)
    const alarmClock = buildAlarmClock(clockDialTex);
    alarmClock.group.position.set(bellJarPos.x, 0.44, bellJarPos.z);
    scene.add(alarmClock.group);

    // C. Analog Pressure Gauge on T-Manifold Pedestal
    const gaugePos = new THREE.Vector3(0.76, 0, 0.42);
    const pressureGauge = buildPressureGauge(pressureGaugeTex);
    pressureGauge.group.position.copy(gaugePos);
    pressureGauge.group.rotation.y = -0.14;
    scene.add(pressureGauge.group);
    addContactShadow(gaugePos.x, gaugePos.z, 1.45, 1.45, 0.36);

    // D. Rotary-Vane Vacuum Pump
    const pumpPos = new THREE.Vector3(3.12, 0, -0.18);
    const vacuumPump = buildVacuumPump(pumpNameplateTex);
    vacuumPump.group.position.copy(pumpPos);
    vacuumPump.group.rotation.y = -0.12;
    scene.add(vacuumPump.group);
    addContactShadow(pumpPos.x, pumpPos.z, 2.9, 2.0, 0.46);

    // Update world matrices once so barb connection points are exact
    scene.updateMatrixWorld(true);

    // 8. Reinforced Translucent Vacuum Tubing Connecting Bell Jar -> Gauge -> Vacuum Pump
    const jarOutletWorld = bellJar.hoseOutletWorldLocal
      .clone()
      .applyMatrix4(bellJar.group.matrixWorld);
    const gaugeLeftWorld = pressureGauge.leftBarbLocal
      .clone()
      .applyMatrix4(pressureGauge.group.matrixWorld);
    const gaugeRightWorld = pressureGauge.rightBarbLocal
      .clone()
      .applyMatrix4(pressureGauge.group.matrixWorld);
    const pumpIntakeWorld = vacuumPump.intakeBarbLocal
      .clone()
      .applyMatrix4(vacuumPump.group.matrixWorld);

    const hoseCurve1 = new THREE.CatmullRomCurve3([
      jarOutletWorld,
      new THREE.Vector3(jarOutletWorld.x + 0.16, 0.14, 0.15),
      new THREE.Vector3(gaugeLeftWorld.x - 0.16, 0.2, 0.38),
      gaugeLeftWorld,
    ]);

    const hoseCurve2 = new THREE.CatmullRomCurve3([
      gaugeRightWorld,
      new THREE.Vector3(gaugeRightWorld.x + 0.32, 0.3, 0.42),
      new THREE.Vector3(1.62, 0.84, 0.24),
      new THREE.Vector3(pumpIntakeWorld.x - 0.22, pumpIntakeWorld.y - 0.04, pumpIntakeWorld.z + 0.05),
      pumpIntakeWorld,
    ]);

    const hoseOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4d63,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 0.56,
      clearcoat: 0.65,
      depthWrite: false,
    });

    const hoseGroup = new THREE.Group();
    hoseGroup.name = 'VacuumHoses';
    const hose1Mesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve1, 28, 0.072, 14, false),
      hoseOuterMat,
    );
    hose1Mesh.renderOrder = 7;
    hoseGroup.add(hose1Mesh);

    const hose2Mesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve2, 40, 0.072, 14, false),
      hoseOuterMat,
    );
    hose2Mesh.renderOrder = 7;
    hoseGroup.add(hose2Mesh);

    // Brass clamp collars at hose ends
    const clampMat = new THREE.MeshStandardMaterial({
      color: 0xd4a442,
      metalness: 0.9,
      roughness: 0.25,
    });
    const addClamp = (pos: THREE.Vector3) => {
      const clamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.084, 0.084, 0.08, 16),
        clampMat,
      );
      clamp.rotation.z = Math.PI / 2;
      clamp.position.copy(pos);
      hoseGroup.add(clamp);
    };
    addClamp(jarOutletWorld);
    addClamp(gaugeLeftWorld);
    addClamp(gaugeRightWorld);
    addClamp(pumpIntakeWorld);
    scene.add(hoseGroup);

    // 9. Physics Particle & Sound Wave Effects
    const alarmBellCenterWorld = alarmClock.bellCenterLocal
      .clone()
      .applyMatrix4(alarmClock.group.matrixWorld);

    const effects = buildPhysicsEffects(
      bellJarPos,
      bellJar.interiorRadius,
      bellJar.interiorBottomY,
      bellJar.interiorCylTopY,
      alarmBellCenterWorld,
      hoseCurve1,
      hoseCurve2,
    );
    scene.add(effects.group);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 10. Animation Loop State Variables
    let lastTime = performance.now();
    let frameId = 0;
    let disposed = false;

    let hammerClockPhase = 0;
    let lastHalfCycle = -1;
    let displayedPressureKpa = 101.3;
    let pumpSpinSpeed = 0;
    let glassFadeFactor = 0;
    let stopcockAngle = 0;
    let localVacuum = simStateRef.current.vacuumLevel;
    let syncAccumulator = 0;

    const baseGlassOpacity = 0.3;
    const fadedGlassOpacity = 0.07;

    const updateAnnotationsDOM = (w: number, h: number) => {
      const show = simStateRef.current.showAnnotations;
      for (const spec of ANNOTATIONS) {
        const labelEl = labelElsRef.current[spec.id];
        const lineEl = lineElsRef.current[spec.id];
        const dotEl = dotElsRef.current[spec.id];
        if (!labelEl || !lineEl || !dotEl) continue;

        if (!show) {
          labelEl.style.opacity = '0';
          lineEl.style.opacity = '0';
          dotEl.style.opacity = '0';
          continue;
        }

        _projVec.copy(spec.anchor).project(camera);
        // Hide if behind camera
        if (_projVec.z > 1) {
          labelEl.style.opacity = '0';
          lineEl.style.opacity = '0';
          dotEl.style.opacity = '0';
          continue;
        }

        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;

        // Clamp label inside viewport edges cleanly
        const lx = Math.max(76, Math.min(w - 76, sx + spec.offsetPx[0]));
        const ly = Math.max(24, Math.min(h - 24, sy + spec.offsetPx[1]));

        labelEl.style.opacity = '1';
        labelEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(-50%, -50%)`;

        lineEl.style.opacity = '1';
        lineEl.setAttribute('x1', sx.toFixed(1));
        lineEl.setAttribute('y1', sy.toFixed(1));
        lineEl.setAttribute('x2', lx.toFixed(1));
        lineEl.setAttribute('y2', ly.toFixed(1));

        dotEl.style.opacity = '1';
        dotEl.setAttribute('cx', sx.toFixed(1));
        dotEl.setAttribute('cy', sy.toFixed(1));
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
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
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const state = simStateRef.current;

      // Sync manual slider changes into localVacuum when neither auto-pumping nor auto-restoring
      if (!state.pumpRunning && !state.restoringAir) {
        localVacuum = state.vacuumLevel;
      } else if (Math.abs(localVacuum - state.vacuumLevel) > 0.08) {
        // User manually dragged slider while pump/restore was running
        localVacuum = state.vacuumLevel;
      }

      // Advance evacuation or air restoration smoothly
      let shouldStopPump = false;
      let shouldStopRestore = false;
      let vacuumChanged = false;

      if (state.pumpRunning) {
        // Realistic smooth evacuation: takes ~9.5s from 0 -> 1.0 (ideal vacuum)
        const rate = localVacuum < 0.85 ? 0.115 : 0.075;
        localVacuum = Math.min(1, localVacuum + rate * dt);
        vacuumChanged = true;
        if (localVacuum >= 0.999) {
          localVacuum = 1;
          shouldStopPump = true;
        }
      } else if (state.restoringAir) {
        // Opening stopcock valve rapidly restores atmospheric air in ~2.4s
        localVacuum = Math.max(0, localVacuum - 0.44 * dt);
        vacuumChanged = true;
        if (localVacuum <= 0.001) {
          localVacuum = 0;
          shouldStopRestore = true;
        }
      }

      // Push updates to React UI at ~9Hz (and immediately on completion) so gauges & readouts feel smooth without React churn
      if (vacuumChanged) {
        syncAccumulator += dt;
        if (syncAccumulator >= 0.11 || shouldStopPump || shouldStopRestore) {
          syncAccumulator = 0;
          onVacuumStepRef.current(localVacuum, shouldStopPump, shouldStopRestore);
        }
      }

      const derived = computeDerivedPhysics({
        ...state,
        vacuumLevel: localVacuum,
      });

      // Update continuous Web Audio parameters
      audioEngine.updateContinuous(
        derived.audibleLevel,
        state.pumpRunning,
        derived.airDensity,
      );

      // A. Alarm Clock Kinematics (CRITICAL: ALWAYS keeps ringing when clockRunning === true, even in 0.0 kPa vacuum!)
      if (state.clockRunning) {
        // Sweep second hand
        alarmClock.secondHandPivot.rotation.z -= dt * ((Math.PI * 2) / 60) * 1.4;
        alarmClock.minuteHandPivot.rotation.z -= dt * 0.005;

        // High-frequency alternating hammer strikes (~13 Hz)
        hammerClockPhase += dt * 42.0;
        const swing = Math.sin(hammerClockPhase);

        // Both hammers strike symmetrically outward toward their respective chrome bells
        alarmClock.leftHammerPivot.rotation.z = 0.24 + swing * 0.26;
        alarmClock.rightHammerPivot.rotation.z = -0.24 + swing * 0.26;

        // Detect half-cycle impact peaks to trigger procedural metallic bell sound
        const halfCycle = Math.floor((hammerClockPhase + Math.PI / 2) / Math.PI);
        if (halfCycle !== lastHalfCycle) {
          lastHalfCycle = halfCycle;
          audioEngine.triggerBellStrike(derived.audibleLevel);
        }

        // High-frequency mechanical bell vibration & slight body shudder
        const vibL = Math.sin(now * 0.095) * 0.018;
        const vibR = Math.cos(now * 0.098) * 0.018;
        alarmClock.leftBellGroup.position.x = vibL;
        alarmClock.leftBellGroup.rotation.z = vibL * 2.2;
        alarmClock.rightBellGroup.position.x = vibR;
        alarmClock.rightBellGroup.rotation.z = -vibR * 2.2;
        alarmClock.group.position.x = bellJarPos.x + Math.sin(now * 0.075) * 0.006;
      } else {
        // Smoothly return hammers & bells to rest
        alarmClock.leftHammerPivot.rotation.z = THREE.MathUtils.damp(
          alarmClock.leftHammerPivot.rotation.z,
          0.24,
          10,
          dt,
        );
        alarmClock.rightHammerPivot.rotation.z = THREE.MathUtils.damp(
          alarmClock.rightHammerPivot.rotation.z,
          -0.24,
          10,
          dt,
        );
        alarmClock.leftBellGroup.position.x = THREE.MathUtils.damp(
          alarmClock.leftBellGroup.position.x,
          0,
          12,
          dt,
        );
        alarmClock.leftBellGroup.rotation.z = THREE.MathUtils.damp(
          alarmClock.leftBellGroup.rotation.z,
          0,
          12,
          dt,
        );
        alarmClock.rightBellGroup.position.x = THREE.MathUtils.damp(
          alarmClock.rightBellGroup.position.x,
          0,
          12,
          dt,
        );
        alarmClock.rightBellGroup.rotation.z = THREE.MathUtils.damp(
          alarmClock.rightBellGroup.rotation.z,
          0,
          12,
          dt,
        );
        alarmClock.group.position.x = THREE.MathUtils.damp(
          alarmClock.group.position.x,
          bellJarPos.x,
          12,
          dt,
        );
      }

      // B. Analog Pressure Gauge Needle (smooth physical Bourdon damping)
      displayedPressureKpa = THREE.MathUtils.damp(
        displayedPressureKpa,
        derived.pressureKpa,
        8,
        dt,
      );
      pressureGauge.setPressureKpa(displayedPressureKpa);

      // C. Vacuum Pump Motor, Cooling Fan, Switch & LED
      const targetSpin = state.pumpRunning ? 26.0 : 0;
      pumpSpinSpeed = THREE.MathUtils.damp(pumpSpinSpeed, targetSpin, 5, dt);
      vacuumPump.fanBladeGroup.rotation.x += pumpSpinSpeed * dt;

      const targetSwitchTilt = state.pumpRunning ? 0.24 : -0.22;
      vacuumPump.powerSwitchPivot.rotation.x = THREE.MathUtils.damp(
        vacuumPump.powerSwitchPivot.rotation.x,
        targetSwitchTilt,
        14,
        dt,
      );
      vacuumPump.powerLedMaterial.emissiveIntensity = THREE.MathUtils.damp(
        vacuumPump.powerLedMaterial.emissiveIntensity,
        state.pumpRunning ? 2.2 : 0.0,
        10,
        dt,
      );
      vacuumPump.powerLedMaterial.color.setHex(
        state.pumpRunning ? 0x10b981 : 0x334155,
      );

      if (state.pumpRunning) {
        vacuumPump.pumpBodyGroup.position.x = Math.sin(now * 0.11) * 0.008;
        vacuumPump.pumpBodyGroup.position.y = Math.cos(now * 0.13) * 0.005;
      } else {
        vacuumPump.pumpBodyGroup.position.x = THREE.MathUtils.damp(
          vacuumPump.pumpBodyGroup.position.x,
          0,
          12,
          dt,
        );
        vacuumPump.pumpBodyGroup.position.y = THREE.MathUtils.damp(
          vacuumPump.pumpBodyGroup.position.y,
          0,
          12,
          dt,
        );
      }

      // D. Glass Bell Jar Fade Mode ("Làm mờ chuông thủy tinh") & Stopcock Valve
      glassFadeFactor = THREE.MathUtils.damp(
        glassFadeFactor,
        state.glassFaded ? 1 : 0,
        8,
        dt,
      );
      bellJar.glassMaterial.opacity = THREE.MathUtils.lerp(
        baseGlassOpacity,
        fadedGlassOpacity,
        glassFadeFactor,
      );
      bellJar.innerGlassMaterial.opacity = THREE.MathUtils.lerp(
        isSoftwareGl ? 0.14 : 0.16,
        0.025,
        glassFadeFactor,
      );

      const targetValveAngle = state.restoringAir ? Math.PI / 2 : 0;
      stopcockAngle = THREE.MathUtils.damp(stopcockAngle, targetValveAngle, 9, dt);
      bellJar.stopcockHandle.rotation.y = stopcockAngle;

      // E. Update Air Molecules, Hose Suction Stream & Acoustic Wavefronts
      effects.update(
        dt,
        derived.airDensity,
        derived.waveStrength,
        state.pumpRunning,
        state.restoringAir,
      );

      // F. Smooth Damped Camera Presets (auto-cancel upon arrival)
      if (cameraTransitionRef.current.active) {
        const tPos = cameraTransitionRef.current.targetPos;
        const tLook = cameraTransitionRef.current.targetLook;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, tPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, tPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, tPos.z, 6.5, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, tLook.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, tLook.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, tLook.z, 6.5, dt);

        if (
          camera.position.distanceTo(tPos) < 0.015 &&
          controls.target.distanceTo(tLook) < 0.015
        ) {
          camera.position.copy(tPos);
          controls.target.copy(tLook);
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Update projected SVG leader lines & callout labels
      updateAnnotationsDOM(container.clientWidth, container.clientHeight);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    // 11. Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
      );

      // Dispose scene GPU resources cleanly
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      clockDialTex.dispose();
      pressureGaugeTex.dispose();
      benchTextures.map.dispose();
      benchTextures.roughnessMap.dispose();
      contactShadowTex.dispose();
      pumpNameplateTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [audioEngine]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#0A0D13] select-none"
      onPointerDown={() => audioEngine.unlock()}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Precision SVG leader lines anchored to exact 3D apparatus coordinates */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
        aria-hidden="true"
      >
        {ANNOTATIONS.map((spec) => (
          <g key={spec.id}>
            <line
              ref={(el) => {
                lineElsRef.current[spec.id] = el;
              }}
              stroke="#94A3B8"
              strokeWidth="1.2"
              strokeDasharray="3 2.5"
              style={{ opacity: 0, transition: 'opacity 180ms ease' }}
            />
            <circle
              ref={(el) => {
                dotElsRef.current[spec.id] = el;
              }}
              r="3.2"
              fill="#38BDF8"
              stroke="#090B0F"
              strokeWidth="1.5"
              style={{ opacity: 0, transition: 'opacity 180ms ease' }}
            />
          </g>
        ))}
      </svg>

      {/* Semantic DOM callout labels (solid crisp dark surfaces — zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {ANNOTATIONS.map((spec) => (
          <div
            key={spec.id}
            ref={(el) => {
              labelElsRef.current[spec.id] = el;
            }}
            className="absolute top-0 left-0 px-2.5 py-1 rounded bg-[#11151E]/95 border border-white/15 shadow-md text-[11px] font-medium text-slate-100 whitespace-nowrap"
            style={{
              opacity: 0,
              willChange: 'transform, opacity',
              transition: 'opacity 180ms ease',
            }}
          >
            {spec.label}
          </div>
        ))}
      </div>

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0A0D13] p-6 text-center">
          <p className="text-base font-semibold text-slate-100">
            Ngữ cảnh đồ họa 3D tạm gián đoạn
          </p>
          <p className="mt-1 text-sm text-slate-400 max-w-md">
            Đang khôi phục trình kết xuất WebGL. Vui lòng chờ giây lát hoặc tải lại trang nếu cần.
          </p>
        </div>
      )}
    </div>
  );
};
