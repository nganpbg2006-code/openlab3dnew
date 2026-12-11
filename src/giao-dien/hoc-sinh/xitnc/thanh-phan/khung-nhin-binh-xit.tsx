import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SimulationState, stepSimulation } from '../mo-phong/vat-ly';
import { createSprayerModel, LabelAnchor } from '../mo-phong/mo-hinh-phun-chai';
import { createContactShadowTexture, createLabBenchTexture } from '../mo-phong/van';

interface SprayerViewportProps {
  simStateRef: React.MutableRefObject<SimulationState>;
  showLabelsAndArrows: boolean;
  resetCameraSignal: number;
  onSyncUi: () => void;
}

interface LabelScreenConfig {
  id: LabelAnchor['id'];
  offsetX: number;
  offsetY: number;
  mobileOffsetX: number;
  mobileOffsetY: number;
}

const LABEL_OFFSETS: Record<LabelAnchor['id'], LabelScreenConfig> = {
  tay_bom: { id: 'tay_bom', offsetX: 88, offsetY: -36, mobileOffsetX: 54, mobileOffsetY: -28 },
  van: { id: 'van', offsetX: -94, offsetY: -42, mobileOffsetX: -62, mobileOffsetY: -30 },
  voi_phun: { id: 'voi_phun', offsetX: 88, offsetY: -44, mobileOffsetX: 52, mobileOffsetY: -34 },
  ong_xi_lanh: { id: 'ong_xi_lanh', offsetX: -126, offsetY: 4, mobileOffsetX: -78, mobileOffsetY: 4 },
  pit_tong: { id: 'pit_tong', offsetX: -122, offsetY: -32, mobileOffsetX: -76, mobileOffsetY: -22 },
  ong_nuoc: { id: 'ong_nuoc', offsetX: 112, offsetY: 16, mobileOffsetX: 68, mobileOffsetY: 12 },
};

const DEFAULT_CAM_POS = new THREE.Vector3(0.65, 2.48, 6.35);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0.32, 1.88, 0);

// Pre-allocated scratch vectors for 3D-to-2D label projection
const _projVec = new THREE.Vector3();

export const SprayerViewport: React.FC<SprayerViewportProps> = ({
  simStateRef,
  showLabelsAndArrows,
  resetCameraSignal,
  onSyncUi,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lineRefs = useRef<Record<string, SVGLineElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});

  const showLabelsRef = useRef(showLabelsAndArrows);
  showLabelsRef.current = showLabelsAndArrows;

  const onSyncUiRef = useRef(onSyncUi);
  onSyncUiRef.current = onSyncUi;

  const cameraResettingRef = useRef(false);
  const [labelItems, setLabelItems] = useState<
    Array<{ id: LabelAnchor['id']; label: string; description: string }>
  >([]);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (resetCameraSignal > 0) {
      cameraResettingRef.current = true;
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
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
    })();

    // 2. Renderer setup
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
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // 3. Scene & Studio Environment
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x0b1120);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(0x0b1120, 12, 26);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.copy(DEFAULT_CAM_POS);
    // Adjust camera distance slightly on narrow portrait screens so full bottle & nozzle fit
    if (width < 640) {
      camera.position.set(0.55, 2.55, 7.9);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 12.0;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.485; // Keep camera above the lab tabletop
    controls.enablePan = true;
    controls.update();

    const handleControlsStart = () => {
      cameraResettingRef.current = false;
    };
    controls.addEventListener('start', handleControlsStart);

    // 5. Three-Point Studio Lighting (Warm Key, Cool Hemisphere Fill, Rim Backlight)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.7);
    hemiLight.position.set(0, 12, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.7);
    keyLight.position.set(4.5, 8.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -3.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    rimLight.position.set(-4.0, 5.0, -5.0);
    scene.add(rimLight);

    // 6. Clean Laboratory Bench Surface & Contact Grounding
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const benchTexture = createLabBenchTexture(maxAniso);
    const benchGeo = new THREE.PlaneGeometry(28, 28);
    benchGeo.rotateX(-Math.PI / 2);
    const benchMat = new THREE.MeshStandardMaterial({
      map: benchTexture,
      roughness: 0.78,
      metalness: 0.02,
    });
    const benchMesh = new THREE.Mesh(benchGeo, benchMat);
    benchMesh.position.y = 0;
    benchMesh.receiveShadow = true;
    scene.add(benchMesh);

    const contactShadowTex = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(2.6, 2.6);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.position.y = 0.006;
    scene.add(contactMesh);

    // Subtle bench edge riser / lab mat under bottle for visual framing
    const matGeo = new THREE.CylinderGeometry(2.1, 2.15, 0.02, 64);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.82,
      metalness: 0.08,
    });
    const labMat = new THREE.Mesh(matGeo, matMaterial);
    labMat.position.set(0.3, -0.009, 0);
    labMat.receiveShadow = true;
    scene.add(labMat);

    // 7. Build Composite 3D Sprayer Model
    const sprayer = createSprayerModel(isSoftwareGl, maxAniso);
    scene.add(sprayer.root);

    setLabelItems(
      sprayer.labelAnchors.map((a) => ({
        id: a.id,
        label: a.label,
        description: a.description,
      }))
    );

    // Pre-compile shaders on hardware WebGL
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. Raycasting for Direct 3D Drag/Click (Tay bơm) & Hold/Toggle (Cò / Van)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const pumpTargetSet = new Set<THREE.Object3D>(sprayer.pumpHitTargets);
    const hitTargets: THREE.Object3D[] = [
      ...sprayer.pumpHitTargets,
      ...sprayer.valveHitTargets,
    ];

    let activeInteraction: 'pump' | 'trigger' | null = null;
    let activePointerId: number | null = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartTime = 0;
    let maxDragDistSq = 0;
    let dragStartPistonNorm = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pick3DControl = (clientX: number, clientY: number): 'pump' | 'trigger' | null => {
      updatePointerNdc(clientX, clientY);
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length === 0) return null;
      return pumpTargetSet.has(hits[0].object) ? 'pump' : 'trigger';
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (activeInteraction === 'pump') {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        maxDragDistSq = Math.max(maxDragDistSq, dx * dx + dy * dy);
        const rect = renderer.domElement.getBoundingClientRect();
        const strokePixels = Math.max(90, rect.height * 0.22);
        const deltaY = dragStartY - e.clientY; // positive when dragging UP
        const nextNorm = THREE.MathUtils.clamp(dragStartPistonNorm + deltaY / strokePixels, 0, 1);
        simStateRef.current.pistonNorm = nextNorm;
        simStateRef.current.pistonTargetNorm = nextNorm;
        return;
      }
      if (activeInteraction === 'trigger') return;

      const now = performance.now();
      if (now - lastHoverCheck < 32) return;
      lastHoverCheck = now;

      const hovered = pick3DControl(e.clientX, e.clientY);
      sprayer.setHighlight(hovered);
      if (hovered === 'pump') {
        renderer.domElement.style.cursor = 'grab';
      } else if (hovered === 'trigger') {
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = pick3DControl(e.clientX, e.clientY);
      if (!target) return;

      // Capture before OrbitControls can start orbiting or steal pointer capture
      e.stopPropagation();
      controls.enabled = false;
      activeInteraction = target;
      activePointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartTime = performance.now();
      maxDragDistSq = 0;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      sprayer.setHighlight(target);

      if (target === 'pump') {
        dragStartPistonNorm = simStateRef.current.pistonNorm;
        simStateRef.current.isDraggingPump = true;
        simStateRef.current.autoPumpPhase = 'idle';
        renderer.domElement.style.cursor = 'grabbing';
      } else {
        simStateRef.current.isTriggerHeld3D = true;
        renderer.domElement.style.cursor = 'pointer';
      }
      onSyncUiRef.current();
    };

    const endInteraction = (e?: PointerEvent) => {
      if (!activeInteraction) return;
      if (e && activePointerId !== null && e.pointerId !== activePointerId) return;

      const elapsedPress = performance.now() - dragStartTime;
      const s = simStateRef.current;

      if (activeInteraction === 'pump') {
        s.isDraggingPump = false;
        // Quick click on pump handle -> perform 1 smooth pump stroke
        if (maxDragDistSq < 36 && !s.continuousPump) {
          s.autoPumpPhase = s.pistonNorm > 0.78 ? 'pushing' : 'lifting';
        }
      } else if (activeInteraction === 'trigger') {
        s.isTriggerHeld3D = false;
        // Quick click on 3D trigger/valve -> toggle valve lock open/closed
        if (elapsedPress < 220) {
          s.isValveLockedOpen = !s.isValveLockedOpen;
        }
      }

      if (activePointerId !== null) {
        try {
          renderer.domElement.releasePointerCapture(activePointerId);
        } catch {
          // Ignore if already released
        }
      }
      activeInteraction = null;
      activePointerId = null;
      controls.enabled = true;
      sprayer.setHighlight(null);
      renderer.domElement.style.cursor = 'default';
      onSyncUiRef.current();
    };

    const handleWindowBlur = () => endInteraction();
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('pointerup', endInteraction);
    window.addEventListener('pointercancel', endInteraction);
    window.addEventListener('blur', handleWindowBlur);

    // 9. Resize handling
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

    // 10. Animation loop (clock-based, software WebGL paced with afterDraw)
    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;
    let uiSyncAccum = 0;
    let lastSyncedP = -1;
    let lastSyncedW = -1;
    let lastSyncedStatus = '';
    let lastSyncedPiston = -1;
    let lastSyncedValve = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateProjectedLabels(viewportW: number, viewportH: number) {
      const visible = showLabelsRef.current;
      const isMobile = viewportW < 640;

      for (const item of sprayer.labelAnchors) {
        const el = labelRefs.current[item.id];
        const line = lineRefs.current[item.id];
        const dot = dotRefs.current[item.id];
        if (!el || !line || !dot) continue;

        if (!visible) {
          el.style.opacity = '0';
          line.style.opacity = '0';
          dot.style.opacity = '0';
          continue;
        }

        item.anchor.getWorldPosition(_projVec);
        _projVec.project(camera);

        if (_projVec.z > 1) {
          el.style.opacity = '0';
          line.style.opacity = '0';
          dot.style.opacity = '0';
          continue;
        }

        const ax = (_projVec.x * 0.5 + 0.5) * viewportW;
        const ay = (-_projVec.y * 0.5 + 0.5) * viewportH;

        const cfg = LABEL_OFFSETS[item.id];
        const ox = isMobile ? cfg.mobileOffsetX : cfg.offsetX;
        const oy = isMobile ? cfg.mobileOffsetY : cfg.offsetY;
        const lx = THREE.MathUtils.clamp(ax + ox, 48, viewportW - 48);
        const ly = THREE.MathUtils.clamp(ay + oy, 32, viewportH - 32);

        el.style.opacity = '1';
        el.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(-50%, -50%)`;

        dot.setAttribute('cx', ax.toFixed(1));
        dot.setAttribute('cy', ay.toFixed(1));
        dot.style.opacity = '1';

        line.setAttribute('x1', ax.toFixed(1));
        line.setAttribute('y1', ay.toFixed(1));
        line.setAttribute('x2', lx.toFixed(1));
        line.setAttribute('y2', ly.toFixed(1));
        line.style.opacity = '1';
      }
    }

    function tick() {
      if (isDisposed) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth camera reset damping
      if (cameraResettingRef.current) {
        const vw = container?.clientWidth || window.innerWidth;
        const targetZ = vw < 640 ? 7.9 : DEFAULT_CAM_POS.z;
        const targetX = vw < 640 ? 0.55 : DEFAULT_CAM_POS.x;
        const targetY = vw < 640 ? 2.55 : DEFAULT_CAM_POS.y;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_CAM_TARGET.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_CAM_TARGET.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_CAM_TARGET.z, 6, dt);

        if (
          Math.abs(camera.position.x - targetX) < 0.01 &&
          Math.abs(camera.position.y - targetY) < 0.01 &&
          Math.abs(camera.position.z - targetZ) < 0.01
        ) {
          cameraResettingRef.current = false;
        }
      }

      controls.update();

      // Step physics & 3D visuals
      const s = simStateRef.current;
      stepSimulation(s, dt);
      sprayer.update(s, dt, elapsed, showLabelsRef.current);

      renderer.render(scene, camera);

      const cw = container?.clientWidth || window.innerWidth;
      const ch = container?.clientHeight || window.innerHeight;
      updateProjectedLabels(cw, ch);

      // Sync React HUD only when displayed state actually changes (throttled ~9 Hz)
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.11) {
        uiSyncAccum = 0;
        const valveOpen = s.isTriggerHeld3D || s.isValveButtonHeld || s.isValveLockedOpen;
        if (
          Math.abs(s.pressureKpa - lastSyncedP) > 0.05 ||
          Math.abs(s.waterRatio - lastSyncedW) > 0.002 ||
          s.nozzleStatus !== lastSyncedStatus ||
          Math.abs(s.pistonNorm - lastSyncedPiston) > 0.01 ||
          valveOpen !== lastSyncedValve
        ) {
          lastSyncedP = s.pressureKpa;
          lastSyncedW = s.waterRatio;
          lastSyncedStatus = s.nozzleStatus;
          lastSyncedPiston = s.pistonNorm;
          lastSyncedValve = valveOpen;
          onSyncUiRef.current();
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerup', endInteraction);
      window.removeEventListener('pointercancel', endInteraction);
      window.removeEventListener('blur', handleWindowBlur);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, { capture: true });
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.removeEventListener('start', handleControlsStart);

      controls.dispose();
      sprayer.dispose();
      benchTexture.dispose();
      benchGeo.dispose();
      benchMat.dispose();
      contactShadowTex.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      matGeo.dispose();
      matMaterial.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [simStateRef]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1120]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* 3D Leader Lines SVG Layer */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
        aria-hidden="true"
      >
        {labelItems.map((item) => (
          <g key={item.id}>
            <line
              ref={(el) => {
                lineRefs.current[item.id] = el;
              }}
              stroke="#94a3b8"
              strokeWidth="1.25"
              strokeDasharray="3 2"
              style={{ opacity: 0, transition: 'opacity 150ms ease' }}
            />
            <circle
              ref={(el) => {
                dotRefs.current[item.id] = el;
              }}
              r="3.2"
              fill="#38bdf8"
              stroke="#0f172a"
              strokeWidth="1.5"
              style={{ opacity: 0, transition: 'opacity 150ms ease' }}
            />
          </g>
        ))}
      </svg>

      {/* Semantic 3D Part Annotation Cards */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {labelItems.map((item) => (
          <div
            key={item.id}
            ref={(el) => {
              labelRefs.current[item.id] = el;
            }}
            title={item.description}
            style={{
              opacity: 0,
              willChange: 'transform',
              transition: 'opacity 150ms ease',
            }}
            className="absolute top-0 left-0 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-slate-900/95 border border-slate-600/80 shadow-sm text-[11px] sm:text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-100">
              Đang khôi phục khung hình 3D
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Kết nối đồ họa WebGL tạm thời bị gián đoạn. Vui lòng đợi trong giây lát hoặc tải lại trang.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
