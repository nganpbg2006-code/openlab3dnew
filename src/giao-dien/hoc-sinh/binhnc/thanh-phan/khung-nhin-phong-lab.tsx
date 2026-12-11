import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, EyeOff, Search } from 'lucide-react';
import { buildLabSceneRig, CAP_TOP_Y } from '../mo-phong/mo-hinh-chai';
import { createMaterials } from '../mo-phong/vat-lieu';
import { PhysicsState, stepPhysics } from '../mo-phong/vat-ly';

export type CameraPreset = 'overview' | 'cap' | 'spigot';

interface LabViewportProps {
  physicsRef: React.MutableRefObject<PhysicsState>;
  onStateSync: (state: PhysicsState) => void;
  onToggleHole: () => void;
  onToggleTap: () => void;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  onUserCameraControl: () => void;
  onFocusCapPreset: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  overview: {
    pos: new THREE.Vector3(3.85, 3.65, 6.35),
    target: new THREE.Vector3(0, 2.55, 0.4),
  },
  cap: {
    pos: new THREE.Vector3(1.35, 6.15, 1.85),
    target: new THREE.Vector3(0, 5.18, 0.05),
  },
  spigot: {
    pos: new THREE.Vector3(1.85, 1.75, 3.55),
    target: new THREE.Vector3(0, 0.95, 1.65),
  },
};

export const LabViewport: React.FC<LabViewportProps> = ({
  physicsRef,
  onStateSync,
  onToggleHole,
  onToggleTap,
  cameraPreset,
  presetTrigger,
  onUserCameraControl,
  onFocusCapPreset,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const loupeBoxRef = useRef<HTMLDivElement | null>(null);

  const [hoveredPart, setHoveredPart] = useState<'hole' | 'tap' | null>(null);
  const [showLoupe, setShowLoupe] = useState(true);
  const [ctrlZoomActive, setCtrlZoomActive] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const showLoupeRef = useRef(showLoupe);
  showLoupeRef.current = showLoupe;

  const hoveredRef = useRef<'hole' | 'tap' | null>(null);

  // Keep latest callbacks in refs so WebGL scene never re-initializes
  const callbacksRef = useRef({
    onStateSync,
    onToggleHole,
    onToggleTap,
    onUserCameraControl,
  });
  callbacksRef.current = {
    onStateSync,
    onToggleHole,
    onToggleTap,
    onUserCameraControl,
  };

  // Camera transition target ref
  const cameraTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: CAMERA_PRESETS.overview.pos.clone(),
    target: CAMERA_PRESETS.overview.target.clone(),
  });

  useEffect(() => {
    if (presetTrigger === 0) return;
    const preset = CAMERA_PRESETS[cameraPreset];
    cameraTransitionRef.current.pos.copy(preset.pos);
    cameraTransitionRef.current.target.copy(preset.target);
    cameraTransitionRef.current.active = true;
  }, [cameraPreset, presetTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader, llvmpipe, WARP) for rendering cost pacing
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Scene & Studio Atmosphere (Dark obsidian laboratory)
    const scene = new THREE.Scene();
    const bgHex = 0x0b1120;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 14, 34);

    // Mandatory procedural RoomEnvironment for glass/plastic & metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 1.25;
    pmremGenerator.dispose();

    // Main Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.copy(CAMERA_PRESETS.overview.pos);

    // Magnifier Loupe Camera (tightly zoomed onto the cap & small vent hole)
    const loupeCamera = new THREE.PerspectiveCamera(32, 1, 0.05, 25);
    loupeCamera.position.set(0.82, CAP_TOP_Y + 0.72, 1.08);
    loupeCamera.lookAt(0.04, CAP_TOP_Y - 0.06, 0.02);

    // OrbitControls with cursor-targeted zoom
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.zoomToCursor = true;
    controls.zoomSpeed = 1.25;
    controls.minDistance = 0.75;
    controls.maxDistance = 14.0;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.enablePan = true;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };

    controls.addEventListener('start', () => {
      if (cameraTransitionRef.current.active) {
        cameraTransitionRef.current.active = false;
        callbacksRef.current.onUserCameraControl();
      }
    });

    // Balanced 3-Point Studio Lab Lighting (warm key + cool hemisphere + crisp rim)
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(5.5, 9.5, 6.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.78);
    fillLight.position.set(-6, 5, 3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    rimLight.position.set(-2, 6, -7);
    scene.add(rimLight);

    // Build procedural materials & multi-part 3D rig
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const materials = createMaterials(maxAnisotropy);
    const rig = buildLabSceneRig(materials, maxAnisotropy);
    scene.add(rig.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting setup (restricted to layer 1 proxy hitboxes)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    const interactiveMeshes = [rig.hitHoleMesh, rig.hitTapMesh];

    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastMoveCheck = 0;
    let ctrlHeld = false;

    const applyCtrlZoomMode = (active: boolean) => {
      if (ctrlHeld === active) return;
      ctrlHeld = active;
      controls.mouseButtons.LEFT = active ? THREE.MOUSE.DOLLY : THREE.MOUSE.ROTATE;
      setCtrlZoomActive(active);
      if (active) {
        renderer.domElement.style.cursor = 'zoom-in';
      } else {
        renderer.domElement.style.cursor = hoveredRef.current ? 'pointer' : 'grab';
      }
    };

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.ctrlKey || e.metaKey) {
        applyCtrlZoomMode(true);
      }
    };

    const onWindowKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' || (!e.ctrlKey && !e.metaKey)) {
        applyCtrlZoomMode(false);
      }
    };

    const onWindowBlur = () => {
      applyCtrlZoomMode(false);
    };

    const onContainerWheel = (e: WheelEvent) => {
      // Prevent browser page zoom when holding Ctrl + scrolling over the 3D scene
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickTarget = (): 'hole' | 'tap' | null => {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length === 0) return null;
      const tag = hits[0].object.userData.interactive;
      return tag === 'hole' || tag === 'tap' ? tag : null;
    };

    const onPointerDownCapture = (e: PointerEvent) => {
      // Ensure OrbitControls sees MOUSE.DOLLY before its own pointerdown handler runs
      applyCtrlZoomMode(e.ctrlKey || e.metaKey);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.ctrlKey || e.metaKey) {
        applyCtrlZoomMode(true);
      } else if (ctrlHeld) {
        applyCtrlZoomMode(false);
      }

      const now = performance.now();
      if (now - lastMoveCheck < 32) return;
      lastMoveCheck = now;

      updateNdc(e.clientX, e.clientY);
      const target = pickTarget();
      if (target !== hoveredRef.current) {
        hoveredRef.current = target;
        setHoveredPart(target);
        if (!ctrlHeld) {
          renderer.domElement.style.cursor = target ? 'pointer' : 'grab';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownX;
      const dy = e.clientY - pointerDownY;
      if (dx * dx + dy * dy > 64) return; // Was an orbit/zoom drag, not a tap/click

      updateNdc(e.clientX, e.clientY);
      const target = pickTarget();
      if (target === 'hole') {
        callbacksRef.current.onToggleHole();
      } else if (target === 'tap') {
        callbacksRef.current.onToggleTap();
      }
    };

    window.addEventListener('keydown', onWindowKeyDown);
    window.addEventListener('keyup', onWindowKeyUp);
    window.addEventListener('blur', onWindowBlur);
    container.addEventListener('wheel', onContainerWheel, { passive: false });
    renderer.domElement.addEventListener('pointerdown', onPointerDownCapture, { capture: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);

    // Animation loop (paced via afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastUiSyncTime = 0;
    const startTime = lastTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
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

    let lastSyncedWater = physicsRef.current.waterFill;
    let lastSyncedAirP = physicsRef.current.airPressureKpa;
    let lastSyncedStatus = physicsRef.current.status;
    let lastSyncedHole = physicsRef.current.holeOpen;
    let lastSyncedTap = physicsRef.current.tapOpen;
    let lastSyncedArrows = physicsRef.current.showArrows;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      const elapsed = (now - startTime) / 1000;
      lastTime = now;

      // Step physics
      const nextState = stepPhysics(physicsRef.current, dt);
      physicsRef.current = nextState;

      // Sync React HUD only when values meaningfully change (zero idle re-renders)
      const stateChanged =
        nextState.status !== lastSyncedStatus ||
        nextState.holeOpen !== lastSyncedHole ||
        nextState.tapOpen !== lastSyncedTap ||
        nextState.showArrows !== lastSyncedArrows ||
        Math.abs(nextState.waterFill - lastSyncedWater) > 0.0008 ||
        Math.abs(nextState.airPressureKpa - lastSyncedAirP) > 0.005;

      if (stateChanged && now - lastUiSyncTime >= 105) {
        lastUiSyncTime = now;
        lastSyncedWater = nextState.waterFill;
        lastSyncedAirP = nextState.airPressureKpa;
        lastSyncedStatus = nextState.status;
        lastSyncedHole = nextState.holeOpen;
        lastSyncedTap = nextState.tapOpen;
        lastSyncedArrows = nextState.showArrows;
        callbacksRef.current.onStateSync(nextState);
      }

      // Smooth scripted camera preset transition
      if (cameraTransitionRef.current.active) {
        const destPos = cameraTransitionRef.current.pos;
        const destTarget = cameraTransitionRef.current.target;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, destPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, destPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, destPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, destTarget.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, destTarget.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, destTarget.z, 7, dt);

        if (
          camera.position.distanceTo(destPos) < 0.025 &&
          controls.target.distanceTo(destTarget) < 0.025
        ) {
          camera.position.copy(destPos);
          controls.target.copy(destTarget);
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      rig.update(nextState, dt, elapsed, hoveredRef.current);

      // Render main viewport
      const cw = container!.clientWidth || window.innerWidth;
      const ch = container!.clientHeight || window.innerHeight;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cw, ch);
      renderer.render(scene, camera);

      // Render live Optical Magnifier Loupe in scissor inset (zero extra context)
      const loupeEl = loupeBoxRef.current;
      if (showLoupeRef.current && loupeEl) {
        const canvasRect = renderer.domElement.getBoundingClientRect();
        const boxRect = loupeEl.getBoundingClientRect();
        const lx = Math.round(boxRect.left - canvasRect.left);
        const ly = Math.round(canvasRect.bottom - boxRect.bottom);
        const lw = Math.round(boxRect.width);
        const lh = Math.round(boxRect.height);

        if (lw > 12 && lh > 12) {
          loupeCamera.aspect = lw / lh;
          loupeCamera.updateProjectionMatrix();

          renderer.autoClear = false;
          renderer.setScissorTest(true);
          renderer.setViewport(lx, ly, lw, lh);
          renderer.setScissor(lx, ly, lw, lh);
          renderer.clear(true, true, true);
          renderer.render(scene, loupeCamera);
          renderer.setScissorTest(false);
          renderer.autoClear = true;
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onWindowKeyDown);
      window.removeEventListener('keyup', onWindowKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      container.removeEventListener('wheel', onContainerWheel);
      renderer.domElement.removeEventListener('pointerdown', onPointerDownCapture, { capture: true });
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      rig.dispose();
      materials.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full select-none overflow-hidden bg-[#0b1120]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Graceful fallback if WebGL context drops */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b1120] p-6">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-lg">
            <h2 className="text-base font-semibold text-slate-100">
              Ngữ cảnh đồ họa 3D tạm thời bị gián đoạn
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Trình duyệt đang khôi phục WebGL. Nếu không tự tải lại, hãy làm mới trang.
            </p>
          </div>
        </div>
      )}

      {/* Optical Magnifier Loupe (Góc phóng to lỗ nhỏ trên nắp bình) */}
      <div className="pointer-events-auto absolute top-4 right-4 z-20 flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => setShowLoupe((v) => !v)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-xs font-semibold text-slate-200 shadow-md transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-500"
          title={showLoupe ? 'Ẩn kính lúp phóng to nắp bình' : 'Hiện kính lúp phóng to nắp bình'}
        >
          {showLoupe ? <EyeOff className="h-3.5 w-3.5 text-slate-400" /> : <Eye className="h-3.5 w-3.5 text-sky-400" />}
          <span className="whitespace-nowrap">
            {showLoupe ? 'Ẩn kính lúp nắp bình' : 'Hiện kính lúp nắp bình'}
          </span>
        </button>

        {showLoupe && (
          <div className="w-[152px] rounded-xl border border-slate-700/80 bg-slate-900/95 p-2 shadow-lg sm:w-[176px]">
            <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-100 whitespace-nowrap">
                <Search className="h-3 w-3 text-sky-400" />
                Phóng to nắp bình
              </span>
              <button
                type="button"
                onClick={onFocusCapPreset}
                className="text-[11px] font-medium text-sky-400 hover:text-sky-300 hover:underline whitespace-nowrap"
              >
                Soi gần
              </button>
            </div>
            {/* Inner square box synchronized pixel-for-pixel with WebGL scissor viewport */}
            <div
              onClick={onToggleHole}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleHole();
                }
              }}
              title="Bấm để Đóng / Mở lỗ nhỏ trên nắp bình"
              className="relative aspect-square w-full cursor-pointer overflow-hidden rounded-lg border border-sky-700/70 bg-transparent focus-visible:outline-2 focus-visible:outline-sky-500"
            >
              <div ref={loupeBoxRef} className="h-full w-full" />
              {/* Subtle optical crosshair overlay */}
              <svg
                viewBox="0 0 100 100"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
                />
                <line x1="50" y1="10" x2="50" y2="24" stroke="#38bdf8" strokeWidth="0.8" />
                <line x1="50" y1="76" x2="50" y2="90" stroke="#38bdf8" strokeWidth="0.8" />
                <line x1="10" y1="50" x2="24" y2="50" stroke="#38bdf8" strokeWidth="0.8" />
                <line x1="76" y1="50" x2="90" y2="50" stroke="#38bdf8" strokeWidth="0.8" />
              </svg>
            </div>
            <p className="mt-1.5 text-center text-[11px] leading-tight text-slate-400">
              Bấm vào kính lúp hoặc nắp để Bịt/Mở lỗ nhỏ
            </p>
          </div>
        )}
      </div>

      {/* Active Ctrl-Zoom or Hover Action Hint */}
      {ctrlZoomActive ? (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-sky-700/80 bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-sky-200 shadow-md">
          Đang giữ Ctrl: Kéo lên/xuống hoặc Cuộn chuột để phóng to/thu nhỏ tại con trỏ
        </div>
      ) : (
        hoveredPart && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-slate-100 shadow-md">
            {hoveredPart === 'hole'
              ? 'Bấm để Bịt / Mở lỗ nhỏ trên nắp bình'
              : 'Bấm để Mở / Đóng vòi nước'}
          </div>
        )
      )}
    </div>
  );
};
