import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OceanSonarScene } from './canh-dai-duong';
import { RoomEchoScene } from './canh-phong';
import {
  ECHO_DISTANCE_THRESHOLD,
  SceneMode,
  SimulationTelemetry,
  SOUND_SPEED_AIR,
  SOUND_SPEED_SEA,
} from '../kieu-du-lieu/mo-phong';
import { soundEngine } from '../am-thanh/dong-co';

export interface ThreeViewportHandle {
  emitWave: () => void;
  resetSimulation: () => void;
  resetCamera: () => void;
  setOceanDepth: (depthMeters: number) => void;
  setShipPosition: (x: number) => void;
  setRoomDistance: (distanceMeters: number) => void;
}

interface ThreeViewportProps {
  sceneMode: SceneMode;
  playbackSpeed: number;
  shipSpeed: number;
  soundEnabled: boolean;
  showLabels: boolean;
  autoCruise: boolean;
  oceanDepth: number;
  roomDistance: number;
  onTelemetryUpdate: (data: SimulationTelemetry) => void;
  onLiveDepthChange: (depthMeters: number) => void;
}

// Pre-allocated math helpers at module scope (zero GC in animation loop)
const _projVec = new THREE.Vector3();
const _targetBgColor = new THREE.Color();
const _currentBgColor = new THREE.Color(0x7cc2f2);
const _oceanBgColor = new THREE.Color(0x7cc2f2);
const _roomBgColor = new THREE.Color(0xc2d3e6);

const OCEAN_CAM_POS = new THREE.Vector3(0.4, 2.3, 18.2);
const OCEAN_CAM_TARGET = new THREE.Vector3(0.0, -0.35, 0.0);

const ROOM_CAM_POS = new THREE.Vector3(0.6, 2.3, 16.4);
const ROOM_CAM_TARGET = new THREE.Vector3(0.3, 0.35, -0.3);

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

export const ThreeViewport = forwardRef<ThreeViewportHandle, ThreeViewportProps>(
  function ThreeViewport(
    {
      sceneMode,
      playbackSpeed,
      shipSpeed,
      soundEnabled,
      showLabels,
      autoCruise,
      oceanDepth,
      roomDistance,
      onTelemetryUpdate,
      onLiveDepthChange,
    },
    ref,
  ) {
    const canvasMountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Direct DOM refs for 3D projected Vietnamese annotation labels (zero React re-renders per frame)
    const labelDeviceRef = useRef<HTMLDivElement | null>(null);
    const labelDeviceTextRef = useRef<HTMLSpanElement | null>(null);
    const labelOutgoingRef = useRef<HTMLDivElement | null>(null);
    const labelOutgoingTextRef = useRef<HTMLSpanElement | null>(null);
    const labelReflectedRef = useRef<HTMLDivElement | null>(null);
    const labelReflectedTextRef = useRef<HTMLSpanElement | null>(null);
    const labelTargetRef = useRef<HTMLDivElement | null>(null);
    const labelTargetTextRef = useRef<HTMLSpanElement | null>(null);

    // Mutable refs so React prop changes never tear down WebGL
    const stateRef = useRef({
      sceneMode,
      playbackSpeed,
      shipSpeed,
      soundEnabled,
      showLabels,
      autoCruise,
      oceanDepth,
      roomDistance,
    });
    stateRef.current = {
      sceneMode,
      playbackSpeed,
      shipSpeed,
      soundEnabled,
      showLabels,
      autoCruise,
      oceanDepth,
      roomDistance,
    };

    const callbacksRef = useRef({ onTelemetryUpdate, onLiveDepthChange });
    callbacksRef.current = { onTelemetryUpdate, onLiveDepthChange };

    // Internal Three.js scene controller refs
    const engineRef = useRef<{
      oceanScene: OceanSonarScene | null;
      roomScene: RoomEchoScene | null;
      requestCamTransition: (mode: SceneMode) => void;
    }>({
      oceanScene: null,
      roomScene: null,
      requestCamTransition: () => {},
    });

    // Sync autoCruise toggle
    useEffect(() => {
      engineRef.current.oceanScene?.setAutoCruise(autoCruise);
    }, [autoCruise]);

    // Trigger smooth camera & visibility transition on scene switch
    useEffect(() => {
      const { oceanScene, roomScene, requestCamTransition } = engineRef.current;
      if (oceanScene && roomScene) {
        oceanScene.root.visible = sceneMode === 'ocean';
        roomScene.root.visible = sceneMode === 'room';
        requestCamTransition(sceneMode);
      }
    }, [sceneMode]);

    useImperativeHandle(
      ref,
      () => ({
        emitWave: () => {
          const { sceneMode: mode, soundEnabled: audio, playbackSpeed: speed } = stateRef.current;
          if (mode === 'ocean') {
            if (audio) soundEngine.playSonarPing();
            engineRef.current.oceanScene?.triggerSonarPulse(() => {
              if (stateRef.current.soundEnabled) {
                soundEngine.playSonarReturn();
              }
            });
          } else {
            const dist = stateRef.current.roomDistance;
            if (audio) soundEngine.playRoomSoundAndEcho(dist, speed);
            engineRef.current.roomScene?.triggerVoicePulse();
          }
        },
        resetSimulation: () => {
          engineRef.current.oceanScene?.reset(1500);
          engineRef.current.roomScene?.reset(20);
          engineRef.current.requestCamTransition(stateRef.current.sceneMode);
        },
        resetCamera: () => {
          engineRef.current.requestCamTransition(stateRef.current.sceneMode);
        },
        setOceanDepth: (depthMeters: number) => {
          engineRef.current.oceanScene?.setTargetDepthMeters(depthMeters, false);
        },
        setShipPosition: (x: number) => {
          engineRef.current.oceanScene?.setTargetShipX(x);
        },
        setRoomDistance: (distanceMeters: number) => {
          engineRef.current.roomScene?.setTargetDistanceMeters(distanceMeters, false);
        },
      }),
      [],
    );

    useEffect(() => {
      const container = canvasMountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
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

      // Scene, Environment Map (calibrated intensity so colors stay rich & saturated), and distant horizon Fog
      const scene = new THREE.Scene();
      scene.background = _currentBgColor.clone();
      scene.fog = new THREE.Fog(_currentBgColor.getHex(), 36, 92);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.62;
      pmrem.dispose();
      roomEnv.dispose();

      // Warm directional key light for crisp specular highlights and deep contrast
      const keyLight = new THREE.DirectionalLight(0xfff3d9, 2.35);
      keyLight.position.set(11, 18, 13);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 2;
        keyLight.shadow.camera.far = 48;
        keyLight.shadow.camera.left = -14;
        keyLight.shadow.camera.right = 14;
        keyLight.shadow.camera.top = 14;
        keyLight.shadow.camera.bottom = -14;
        keyLight.shadow.bias = -0.0002;
        keyLight.shadow.normalBias = 0.045;
      }
      scene.add(keyLight);

      // Deep ocean-blue ground bounce vs crisp sunlit sky hemisphere fill
      const hemiLight = new THREE.HemisphereLight(0xa3dcff, 0x0b2847, 0.68);
      hemiLight.position.set(0, 24, 0);
      scene.add(hemiLight);

      // Crisp cool cyan-blue rim light for razor-sharp edge separation
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
      rimLight.position.set(-12, 8, -12);
      scene.add(rimLight);

      // Camera & OrbitControls (near = 0.5 for high depth-buffer precision & zero Z-fighting)
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 160);
      camera.position.copy(OCEAN_CAM_POS);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(OCEAN_CAM_TARGET);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 8.5;
      controls.maxDistance = 32;
      controls.maxPolarAngle = Math.PI * 0.68;
      controls.minPolarAngle = Math.PI * 0.14;
      controls.update();

      // Smooth camera transition state (cancelled immediately when user orbits!)
      let camTransitionActive = false;
      const desiredCamPos = OCEAN_CAM_POS.clone();
      const desiredCamTarget = OCEAN_CAM_TARGET.clone();

      const onControlStart = () => {
        camTransitionActive = false;
      };
      controls.addEventListener('start', onControlStart);

      const requestCamTransition = (mode: SceneMode) => {
        const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
        // Pull camera slightly back on narrow portrait mobile screens so full cross-section fits cleanly
        const mobileZoomBoost = aspect < 0.85 ? 1.48 : aspect < 1.15 ? 1.18 : 1.0;

        if (mode === 'ocean') {
          desiredCamPos.copy(OCEAN_CAM_POS);
          desiredCamPos.z *= mobileZoomBoost;
          desiredCamTarget.copy(OCEAN_CAM_TARGET);
        } else {
          desiredCamPos.copy(ROOM_CAM_POS);
          desiredCamPos.z *= mobileZoomBoost;
          desiredCamTarget.copy(ROOM_CAM_TARGET);
        }
        camTransitionActive = true;
      };

      // Build both 3D scenes
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const oceanScene = new OceanSonarScene(maxAniso, isSoftwareGl);
      const roomScene = new RoomEchoScene(maxAniso);

      oceanScene.setTargetDepthMeters(stateRef.current.oceanDepth, true);
      roomScene.setTargetDistanceMeters(stateRef.current.roomDistance, true);

      oceanScene.root.visible = stateRef.current.sceneMode === 'ocean';
      roomScene.root.visible = stateRef.current.sceneMode === 'room';

      scene.add(oceanScene.root);
      scene.add(roomScene.root);

      engineRef.current = { oceanScene, roomScene, requestCamTransition };
      requestCamTransition(stateRef.current.sceneMode);
      // Apply initial camera distance immediately on first frame
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredCamTarget);
      controls.update();
      camTransitionActive = false;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Helper to project a 3D world point to a DOM label element with zero React re-renders
      const projectPin = (
        el: HTMLDivElement | null,
        textEl: HTMLSpanElement | null,
        worldPos: THREE.Vector3,
        visible: boolean,
        text: string,
        viewW: number,
        viewH: number,
      ) => {
        if (!el) return;
        if (!visible || !stateRef.current.showLabels) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        _projVec.copy(worldPos).project(camera);
        if (_projVec.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * viewW;
        const sy = (-_projVec.y * 0.5 + 0.5) * viewH;
        // Clamp slightly inside viewport margins so labels never clip off screen edges
        const cx = THREE.MathUtils.clamp(sx, 84, viewW - 84);
        const cy = THREE.MathUtils.clamp(sy, 54, viewH - 96);
        el.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
        el.style.opacity = '1';
        if (textEl && textEl.textContent !== text) {
          textEl.textContent = text;
        }
      };

      // Handle window & container resize
      let viewW = width;
      let viewH = height;
      const onResize = () => {
        if (!container) return;
        viewW = container.clientWidth || window.innerWidth;
        viewH = container.clientHeight || window.innerHeight;
        camera.aspect = viewW / viewH;
        camera.updateProjectionMatrix();
        renderer.setSize(viewW, viewH);
      };
      window.addEventListener('resize', onResize);
      const resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container);

      // Render loop with mandatory software-WebGL afterDraw(tick) pacing
      let disposed = false;
      let frameId = 0;
      let lastTime = performance.now();
      let totalElapsed = 0;
      let lastTelemetryPush = 0;
      let lastReportedDepth = stateRef.current.oceanDepth;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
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

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;
        totalElapsed += dt;

        const { sceneMode: mode, playbackSpeed: speed, shipSpeed: vesselSpeed } = stateRef.current;

        // Smooth background & fog color transition
        _targetBgColor.copy(mode === 'ocean' ? _oceanBgColor : _roomBgColor);
        _currentBgColor.lerp(_targetBgColor, 1 - Math.exp(-5 * dt));
        (scene.background as THREE.Color).copy(_currentBgColor);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.copy(_currentBgColor);
        }

        // Smooth camera preset glide
        if (camTransitionActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 5.2, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 5.2, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 5.2, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredCamTarget.x, 5.2, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredCamTarget.y, 5.2, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredCamTarget.z, 5.2, dt);
          if (
            camera.position.distanceTo(desiredCamPos) < 0.04 &&
            controls.target.distanceTo(desiredCamTarget) < 0.04
          ) {
            camTransitionActive = false;
          }
        }
        controls.update();

        // Advance active scene & project 3D Vietnamese labels
        if (mode === 'ocean') {
          const st = oceanScene.update(dt, totalElapsed, speed, vesselSpeed);
          const lbl = oceanScene.getLabelPositions();

          projectPin(
            labelDeviceRef.current,
            labelDeviceTextRef.current,
            lbl.sonar,
            true,
            'Thiết bị phát sóng siêu âm',
            viewW,
            viewH,
          );
          projectPin(
            labelOutgoingRef.current,
            labelOutgoingTextRef.current,
            lbl.outgoing,
            lbl.showOutgoing,
            'Sóng truyền xuống (v = 1500 m/s)',
            viewW,
            viewH,
          );
          projectPin(
            labelReflectedRef.current,
            labelReflectedTextRef.current,
            lbl.reflected,
            lbl.showReflected,
            'Sóng phản xạ đi lên',
            viewW,
            viewH,
          );
          projectPin(
            labelTargetRef.current,
            labelTargetTextRef.current,
            lbl.seabed,
            true,
            `Đáy biển (h = ${st.pulseDepthMeters} m)`,
            viewW,
            viewH,
          );

          if (now - lastTelemetryPush >= 105) {
            lastTelemetryPush = now;
            callbacksRef.current.onTelemetryUpdate({
              phase: st.phase,
              elapsedTime: st.elapsedPhysical,
              totalTime: st.totalPhysical,
              measuredDepth: st.pulseDepthMeters,
              measuredDistance: stateRef.current.roomDistance,
              hasEcho: stateRef.current.roomDistance >= ECHO_DISTANCE_THRESHOLD,
            });
            if (Math.abs(st.currentDepthMeters - lastReportedDepth) >= 5 && stateRef.current.autoCruise) {
              lastReportedDepth = st.currentDepthMeters;
              callbacksRef.current.onLiveDepthChange(st.currentDepthMeters);
            }
          }
        } else {
          const st = roomScene.update(dt, totalElapsed, speed);
          const lbl = roomScene.getLabelPositions();

          projectPin(
            labelDeviceRef.current,
            labelDeviceTextRef.current,
            lbl.source,
            true,
            'Nguồn phát âm & Tai nghe',
            viewW,
            viewH,
          );
          projectPin(
            labelOutgoingRef.current,
            labelOutgoingTextRef.current,
            lbl.outgoing,
            lbl.showOutgoing,
            'Âm truyền tới tường',
            viewW,
            viewH,
          );
          projectPin(
            labelReflectedRef.current,
            labelReflectedTextRef.current,
            lbl.reflected,
            lbl.showReflected,
            'Âm phản xạ quay lại',
            viewW,
            viewH,
          );
          projectPin(
            labelTargetRef.current,
            labelTargetTextRef.current,
            lbl.wall,
            true,
            `Bức tường phản xạ (d = ${st.distanceMeters.toFixed(1).replace('.0', '')} m)`,
            viewW,
            viewH,
          );

          if (now - lastTelemetryPush >= 105) {
            lastTelemetryPush = now;
            callbacksRef.current.onTelemetryUpdate({
              phase: st.phase,
              elapsedTime: st.elapsedPhysical,
              totalTime: st.totalPhysical,
              measuredDepth: stateRef.current.oceanDepth,
              measuredDistance: st.distanceMeters,
              hasEcho: st.hasEcho,
            });
          }
        }

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      // Emit initial telemetry once
      callbacksRef.current.onTelemetryUpdate({
        phase: 'idle',
        elapsedTime: 0,
        totalTime:
          stateRef.current.sceneMode === 'ocean'
            ? (2 * stateRef.current.oceanDepth) / SOUND_SPEED_SEA
            : (2 * stateRef.current.roomDistance) / SOUND_SPEED_AIR,
        measuredDepth: stateRef.current.oceanDepth,
        measuredDistance: stateRef.current.roomDistance,
        hasEcho: stateRef.current.roomDistance >= ECHO_DISTANCE_THRESHOLD,
      });

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        oceanScene.dispose();
        roomScene.dispose();
        envRT.dispose();
        renderer.dispose();
        engineRef.current = {
          oceanScene: null,
          roomScene: null,
          requestCamTransition: () => {},
        };
      };
    }, []);

    return (
      <div className="relative w-full h-full overflow-hidden bg-sky-200">
        {/* Dedicated isolated WebGL mount container */}
        <div
          ref={canvasMountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Không gian mô phỏng Vật lí 3D tương tác"
        />

        {/* Projected 3D Vietnamese annotation overlays (updated directly via refs at 60fps) */}
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <div
            ref={labelDeviceRef}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          >
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/86 border border-sky-300/45 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-white shadow-md whitespace-nowrap">
              <span className="inline-block w-2 h-2 rounded-full bg-sky-400 shrink-0" />
              <span ref={labelDeviceTextRef}>Thiết bị phát sóng siêu âm</span>
            </div>
          </div>

          <div
            ref={labelOutgoingRef}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          >
            <div className="flex items-center gap-1.5 rounded-lg bg-sky-950/90 border border-sky-400/60 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-sky-100 shadow-md whitespace-nowrap">
              <span className="inline-block w-2 h-2 rounded-full bg-sky-300 shrink-0" />
              <span ref={labelOutgoingTextRef}>Sóng truyền xuống</span>
            </div>
          </div>

          <div
            ref={labelReflectedRef}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          >
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-950/92 border border-amber-400/65 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-amber-100 shadow-md whitespace-nowrap">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <span ref={labelReflectedTextRef}>Sóng phản xạ đi lên</span>
            </div>
          </div>

          <div
            ref={labelTargetRef}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          >
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/86 border border-white/25 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-slate-50 shadow-md whitespace-nowrap">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span ref={labelTargetTextRef}>Đáy biển</span>
            </div>
          </div>
        </div>

        {/* Graceful WebGL context-lost fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/85 p-6 text-center">
            <div className="max-w-sm rounded-2xl bg-slate-800 border border-white/15 p-5 text-white shadow-xl">
              <p className="text-base font-semibold">Ngữ cảnh đồ họa 3D tạm gián đoạn</p>
              <p className="mt-1.5 text-sm text-slate-300">
                Đang tự động khôi phục không gian mô phỏng 3D. Vui lòng đợi trong giây lát hoặc tải lại trang.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
