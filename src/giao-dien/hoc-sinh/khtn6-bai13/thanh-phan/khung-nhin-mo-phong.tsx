import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CLINKER_ANNOTATIONS,
  LIME_ANNOTATIONS,
  type AnnotationAnchor,
  type CameraPreset,
  type PlayState,
  type SimulationMode,
} from '../du-lieu/noi-dung-hoa-hoc';
import { detectSoftwareWebGL, setupStudioEnvironment } from '../mo-hinh-3d/moi-truong';
import { createClinkerKilnScene } from '../mo-hinh-3d/canh-clanh-ke-lo-nung';
import { createLimeKilnScene, type IndustrialSceneController } from '../mo-hinh-3d/canh-voi-lo-nung';
import { createProceduralTexturePack } from '../mo-hinh-3d/van';

interface SimulationViewportProps {
  mode: SimulationMode;
  playState: PlayState;
  speed: number;
  cameraPreset: CameraPreset;
  cutawayMode: boolean;
  cameraRequestNonce: number;
  resetNonce: number;
  showAnnotations: boolean;
  onStageChange: (stageIndex: number) => void;
  onCycleComplete: (mode: SimulationMode) => void;
}

const _projVec = new THREE.Vector3();

function getCategoryAccent(cat: AnnotationAnchor['category']): string {
  switch (cat) {
    case 'input':
      return '#0284C7';
    case 'reaction':
      return '#EA580C';
    case 'output':
      return '#059669';
    case 'gas':
      return '#64748B';
    default:
      return '#334155';
  }
}

export function SimulationViewport({
  mode,
  playState,
  speed,
  cameraPreset,
  cutawayMode,
  cameraRequestNonce,
  resetNonce,
  showAnnotations,
  onStageChange,
  onCycleComplete,
}: SimulationViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const [contextLost, setContextLost] = useState(false);

  // Mutable live refs so React state changes never rebuild the WebGL context
  const stateRef = useRef({
    mode,
    playState,
    speed,
    cameraPreset,
    cutawayMode,
    showAnnotations,
    onStageChange,
    onCycleComplete,
  });
  stateRef.current = {
    mode,
    playState,
    speed,
    cameraPreset,
    cutawayMode,
    showAnnotations,
    onStageChange,
    onCycleComplete,
  };

  // Camera transition target ref (cancelled on arrival or user OrbitControls drag)
  const camTransitionRef = useRef<{
    active: boolean;
    position: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });

  const controllerRef = useRef<IndustrialSceneController | null>(null);
  const lastReportedStageRef = useRef<number>(-1);
  const reportedCompleteRef = useRef<Record<SimulationMode, boolean>>({
    lime: false,
    clinker: false,
  });

  // Trigger smooth camera transition when user selects any camera preset
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const preset =
      ctrl.cameraPresets?.[cameraPreset] ??
      (cameraPreset === 'interior' ? ctrl.interiorCamera : ctrl.overviewCamera);
    camTransitionRef.current.position.copy(preset.position);
    camTransitionRef.current.target.copy(preset.target);
    camTransitionRef.current.active = true;
  }, [cameraPreset, cameraRequestNonce]);

  // Trigger scene reset when user clicks Reset
  useEffect(() => {
    if (resetNonce === 0) return;
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.reset();
    lastReportedStageRef.current = 0;
    stateRef.current.onStageChange(0);
    camTransitionRef.current.position.copy(ctrl.overviewCamera.position);
    camTransitionRef.current.target.copy(ctrl.overviewCamera.target);
    camTransitionRef.current.active = true;
  }, [resetNonce]);

  // Initialize WebGLRenderer & active 3D scene for the chosen mode
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const textures = createProceduralTexturePack(renderer);

    const yardW = mode === 'clinker' ? 50 : 28;
    const yardD = mode === 'clinker' ? 20 : 20;
    const envHandles = setupStudioEnvironment(scene, renderer, textures, isSoftwareGl, yardW, yardD);

    const controller =
      mode === 'lime'
        ? createLimeKilnScene(renderer, textures, isSoftwareGl)
        : createClinkerKilnScene(renderer, textures, isSoftwareGl);
    controllerRef.current = controller;
    scene.add(controller.root);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.25, 240);

    const initCam =
      controller.cameraPresets?.[stateRef.current.cameraPreset] ??
      (stateRef.current.cameraPreset === 'interior'
        ? controller.interiorCamera
        : controller.overviewCamera);
    camera.position.copy(initCam.position);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(initCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 5.5;
    controls.maxDistance = mode === 'clinker' ? 62 : 42;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.update();

    // Cancel any scripted camera transition immediately when user manually drags/zooms
    const onControlStart = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Pre-warm shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    lastReportedStageRef.current = 0;
    stateRef.current.onStageChange(0);

    // Handle responsive resize
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop with software WebGL fenceSync pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const activeAnnotations = mode === 'lime' ? LIME_ANNOTATIONS : CLINKER_ANNOTATIONS;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function projectAnnotations() {
      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;
      const show = stateRef.current.showAnnotations;
      for (let i = 0; i < activeAnnotations.length; i++) {
        const ann = activeAnnotations[i];
        const el = labelElsRef.current[ann.id];
        if (!el) continue;
        if (!show) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        _projVec.set(ann.position[0], ann.position[1], ann.position[2]);
        _projVec.project(camera);
        const visible = _projVec.z < 1 && _projVec.z > -1;
        if (!visible) {
          el.style.opacity = '0';
          continue;
        }
        const x = (_projVec.x * 0.5 + 0.5) * w;
        const y = (-_projVec.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = '1';
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cur = stateRef.current;

      // Smooth damped camera preset transitions
      if (camTransitionRef.current.active) {
        const destPos = camTransitionRef.current.position;
        const destTgt = camTransitionRef.current.target;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, destPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, destPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, destPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, destTgt.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, destTgt.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, destTgt.z, 5.5, dt);
        if (
          camera.position.distanceToSquared(destPos) < 0.01 &&
          controls.target.distanceToSquared(destTgt) < 0.01
        ) {
          camera.position.copy(destPos);
          controls.target.copy(destTgt);
          camTransitionRef.current.active = false;
        }
      }

      controls.update();

      const result = controller.update(
        dt,
        cur.playState === 'running',
        cur.speed,
        cur.mode === 'clinker' ? cur.cutawayMode : cur.cameraPreset === 'interior'
      );

      if (result.stageIndex !== lastReportedStageRef.current) {
        lastReportedStageRef.current = result.stageIndex;
        cur.onStageChange(result.stageIndex);
      }

      if (result.cycleCompleted && !reportedCompleteRef.current[cur.mode]) {
        reportedCompleteRef.current[cur.mode] = true;
        cur.onCycleComplete(cur.mode);
      }

      renderer.render(scene, camera);
      projectAnnotations();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controller.dispose();
      controllerRef.current = null;
      envHandles.dispose();
      textures.dispose();
      renderer.dispose();
    };
  }, [mode]);

  const annotations = mode === 'lime' ? LIME_ANNOTATIONS : CLINKER_ANNOTATIONS;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1120]">
      {/* Dedicated isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* 3D-to-2D Projected Equipment Callouts (zero React re-renders per frame) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {annotations.map((ann) => {
          const accent = getCategoryAccent(ann.category);
          return (
            <div
              key={ann.id}
              ref={(el) => {
                labelElsRef.current[ann.id] = el;
              }}
              className="absolute left-0 top-0 transition-opacity duration-200 will-change-transform"
              style={{ opacity: showAnnotations ? 1 : 0 }}
            >
              <div className="flex flex-col items-center">
                <div
                  className="rounded-md bg-[#0F172A]/92 px-2.5 py-1.5 text-left shadow-md border border-slate-700/80"
                  style={{ maxWidth: 210 }}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-xs"
                      style={{ backgroundColor: accent }}
                    />
                    <span className="text-[11px] font-semibold leading-tight text-slate-50 whitespace-nowrap">
                      {ann.label}
                    </span>
                  </div>
                  {ann.sublabel && (
                    <div className="mt-0.5 pl-3.5 text-[10px] leading-tight text-slate-300">
                      {ann.sublabel}
                    </div>
                  )}
                </div>
                <div className="h-3 w-px bg-slate-700/85" />
                <div
                  className="h-2 w-2 rounded-full border border-white"
                  style={{ backgroundColor: accent }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/90 p-6 text-center text-white">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6">
            <h3 className="text-lg font-semibold">Ngữ cảnh đồ họa 3D tạm gián đoạn</h3>
            <p className="mt-2 text-sm text-slate-300">
              Trình duyệt vừa tạm ngắt WebGL. Vui lòng tải lại trang hoặc chọn lại chế độ mô phỏng.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
