import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGuitarScene, GuitarSceneAssembly } from './mo-hinh-dan-ghi-ta';

export type CameraViewMode = 'closeup' | 'full';

export interface GuitarViewportHandle {
  pluckVisualString: (stringId: number, force: number) => void;
}

interface GuitarViewportProps {
  viewMode: CameraViewMode;
  onStringPluck: (stringId: number) => void;
}

const CAMERA_PRESETS: Record<
  CameraViewMode,
  { pos: THREE.Vector3; target: THREE.Vector3; fov: number }
> = {
  closeup: {
    pos: new THREE.Vector3(0.05, 0.96, 1.02),
    target: new THREE.Vector3(0.0, 0.93, 0.09),
    fov: 38,
  },
  full: {
    pos: new THREE.Vector3(0.46, 1.54, 4.15),
    target: new THREE.Vector3(0.0, 1.36, -0.02),
    fov: 38,
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

export const GuitarViewport = forwardRef<GuitarViewportHandle, GuitarViewportProps>(
  function GuitarViewport({ viewMode, onStringPluck }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const assemblyRef = useRef<GuitarSceneAssembly | null>(null);
    const onStringPluckRef = useRef(onStringPluck);
    onStringPluckRef.current = onStringPluck;

    const desiredViewRef = useRef<CameraViewMode>(viewMode);
    const isTransitioningRef = useRef<boolean>(false);
    const requestWakeRef = useRef<(() => void) | null>(null);

    const [webglUnavailable, setWebglUnavailable] = useState(false);

    // Trigger smooth damped camera transition whenever viewMode prop changes
    useEffect(() => {
      desiredViewRef.current = viewMode;
      isTransitioningRef.current = true;
      requestWakeRef.current?.();
    }, [viewMode]);

    useImperativeHandle(ref, () => ({
      pluckVisualString(stringId: number, force: number) {
        assemblyRef.current?.pluckString(stringId, force);
        requestWakeRef.current?.();
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.88;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Calm warm-neutral studio atmosphere (no washed-out glare)
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xd5d2cb);
      scene.fog = new THREE.Fog(0xd5d2cb, 6.2, 14.5);

      // Studio environment reflections calibrated to 0.55 so metals gleam without washing out wood
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.55;
      pmremGenerator.dispose();

      // Perspective camera initialized to default close-up preset
      const initialPreset = CAMERA_PRESETS[desiredViewRef.current];
      const camera = new THREE.PerspectiveCamera(initialPreset.fov, width / height, 0.05, 40);
      camera.position.copy(initialPreset.pos);

      // Non-glare angled 3-point studio lighting for crisp wood grain & string separation
      const hemiLight = new THREE.HemisphereLight(0xf2efe9, 0x6b5642, 0.56);
      hemiLight.position.set(0, 8, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.18);
      keyLight.position.set(-2.9, 3.8, 2.3);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -1.0;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd9e4f0, 0.36);
      fillLight.position.set(3.2, 2.0, 2.2);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffe6c4, 0.46);
      rimLight.position.set(0.7, 3.3, -2.6);
      scene.add(rimLight);

      // Build procedural composite PBR acoustic guitar + stand + classroom
      const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const assembly = buildGuitarScene(maxAnisotropy);
      assemblyRef.current = assembly;
      scene.add(assembly.root);

      // OrbitControls for smooth mouse/touch rotate & zoom
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.55;
      controls.maxDistance = 6.2;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minAzimuthAngle = -Math.PI * 0.45;
      controls.maxAzimuthAngle = Math.PI * 0.45;
      controls.enablePan = true;
      controls.update();

      // Cancel scripted camera preset transition immediately if user starts orbiting manually
      const onControlStart = () => {
        isTransitioningRef.current = false;
      };
      const onControlChange = () => {
        requestWakeRef.current?.();
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', onControlChange);

      // Pre-warm shaders on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Dedicated Layer-1 Raycaster for zero-overhead string clicking & hovering
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();

      const updatePointerNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const findHitStringId = (clientX: number, clientY: number): number | null => {
        updatePointerNdc(clientX, clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(assembly.hitboxes, false);
        if (hits.length > 0) {
          const id = hits[0].object.userData.stringId;
          return typeof id === 'number' ? id : null;
        }
        return null;
      };

      // Interactive plucking: direct click/tap plucks immediately; dragging across strings strums smoothly!
      let activePluckGesture = false;
      let lastStrummedId: number | null = null;
      let lastHoverCheck = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const hitId = findHitStringId(e.clientX, e.clientY);
        if (hitId !== null) {
          activePluckGesture = true;
          lastStrummedId = hitId;
          // Temporarily hold orbit controls during a string pluck/strum gesture so the camera stays steady
          controls.enabled = false;
          onStringPluckRef.current(hitId);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (activePluckGesture) {
          const hitId = findHitStringId(e.clientX, e.clientY);
          if (hitId !== null && hitId !== lastStrummedId) {
            lastStrummedId = hitId;
            onStringPluckRef.current(hitId);
          }
          return;
        }

        // Throttle hover raycasting to ~20Hz so pointer moves never hurt framerate
        const now = performance.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;

        const hitId = findHitStringId(e.clientX, e.clientY);
        assembly.setHoveredString(hitId);
        renderer.domElement.style.cursor = hitId !== null ? 'pointer' : 'grab';
        if (hitId !== null) {
          requestWakeRef.current?.();
        }
      };

      const endPluckGesture = () => {
        if (activePluckGesture) {
          activePluckGesture = false;
          lastStrummedId = null;
          controls.enabled = true;
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', endPluckGesture);
      window.addEventListener('pointercancel', endPluckGesture);
      window.addEventListener('blur', endPluckGesture);

      // WebGL context loss safety
      const onContextLost = (e: Event) => {
        e.preventDefault();
      };
      const onContextRestored = () => {
        requestWakeRef.current?.();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // Responsive ResizeObserver
      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestWakeRef.current?.();
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      // Animation loop with software-WebGL afterDraw(tick) pacing & smart on-demand sleep
      let frameId = 0;
      let disposed = false;
      let isLoopRunning = false;
      let lastTime = performance.now();
      let idleFrames = 0;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        // Smooth damped camera preset transition
        let cameraMoving = false;
        if (isTransitioningRef.current) {
          const preset = CAMERA_PRESETS[desiredViewRef.current];
          const lambda = 5.2;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, preset.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, preset.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, preset.pos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, preset.target.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, preset.target.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, preset.target.z, lambda, dt);

          const posDist = camera.position.distanceTo(preset.pos);
          const tgtDist = controls.target.distanceTo(preset.target);
          if (posDist < 0.004 && tgtDist < 0.004) {
            camera.position.copy(preset.pos);
            controls.target.copy(preset.target);
            isTransitioningRef.current = false;
          } else {
            cameraMoving = true;
          }
        }

        const controlsChanged = controls.update();
        const stringsActive = assembly.updateStrings(dt);

        renderer.render(scene, camera);

        if (cameraMoving || stringsActive || controlsChanged) {
          idleFrames = 0;
        } else {
          idleFrames++;
        }

        // Continue rendering while active, then rest cleanly to save CPU/GPU until next interaction
        const keepRunning = idleFrames < (isSoftwareGl ? 2 : 18);
        if (keepRunning) {
          if (isSoftwareGl) {
            afterDraw(tick);
          } else {
            frameId = requestAnimationFrame(tick);
          }
        } else {
          isLoopRunning = false;
        }
      };

      const wakeLoop = () => {
        if (disposed) return;
        idleFrames = 0;
        if (!isLoopRunning) {
          isLoopRunning = true;
          lastTime = performance.now();
          frameId = requestAnimationFrame(tick);
        }
      };

      requestWakeRef.current = wakeLoop;
      wakeLoop();

      return () => {
        disposed = true;
        requestWakeRef.current = null;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', onControlChange);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', endPluckGesture);
        window.removeEventListener('pointercancel', endPluckGesture);
        window.removeEventListener('blur', endPluckGesture);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        assembly.dispose();
        envRT.dispose();
        renderer.dispose();
        assemblyRef.current = null;
      };
    }, []);

    if (webglUnavailable) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#edf1f5] p-6 text-center">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Không thể khởi tạo đồ họa 3D WebGL
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Trình duyệt hiện tại chưa bật tăng tốc đồ họa WebGL. Bạn vẫn có thể bấm phím số 1–6
              hoặc nút So sánh để nghe âm thanh đàn ghita và xem dao động kí.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div
        ref={mountRef}
        className="h-full w-full select-none outline-none"
        aria-label="Mô hình 3D cây đàn Ghita 6 dây tương tác"
      />
    );
  },
);
