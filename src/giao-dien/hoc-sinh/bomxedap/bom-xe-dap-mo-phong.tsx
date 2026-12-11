/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  RotateCcw,
  Tag,
  Volume2,
  VolumeX,
  Hand,
} from 'lucide-react';
import {
  SimulationState,
  TireSizeId,
  Y_MAX,
  Y_MIN,
  createInitialState,
  stepPumpSimulation,
} from './mo-phong/vat-ly';
import {
  BicyclePumpScene,
  CameraPresetId,
  ProjectedLabel,
} from './mo-phong/canh-bom';
import { PumpAudioEngine } from './mo-phong/am-thanh';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { KnowledgeModal } from './thanh-phan/hop-thoai-kien-thuc';

export function BomXeDapSimulation() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BicyclePumpScene | null>(null);
  const audioRef = useRef<PumpAudioEngine | null>(null);

  // Mutable simulation refs accessed cleanly by the Three.js render loop without tearing down WebGL
  const simStateRef = useRef<SimulationState>(createInitialState('standard'));
  const desiredYRef = useRef<number>(Y_MIN);
  const autoCycleRef = useRef<{ active: boolean; progress: number }>({
    active: false,
    progress: 0,
  });
  const slowMotionRef = useRef<boolean>(false);
  const lastUiSyncRef = useRef<number>(0);

  // React UI state
  const [uiState, setUiState] = useState<SimulationState>(simStateRef.current);
  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(false);
  const [labelsEnabled, setLabelsEnabled] = useState<boolean>(true);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [knowledgeOpen, setKnowledgeOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [autoCycling, setAutoCycling] = useState<boolean>(false);
  const [slowMotion, setSlowMotion] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('front');
  const [isDragging3D, setIsDragging3D] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Initialize Three.js scene and procedural audio engine once on mount
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const audio = new PumpAudioEngine();
    audioRef.current = audio;

    const scene = new BicyclePumpScene(
      container,
      simStateRef.current,
      {
        onDirectDragPiston: (targetY: number) => {
          if (autoCycleRef.current.active) {
            autoCycleRef.current.active = false;
            setAutoCycling(false);
          }
          desiredYRef.current = targetY;
        },
        onDragStateChange: (dragging: boolean) => {
          setIsDragging3D(dragging);
        },
        onLabelsProjected: (labels: ProjectedLabel[]) => {
          setProjectedLabels(labels);
        },
        onWebGLContextLost: () => {
          setContextLost(true);
        },
      },
      (dt: number) => {
        if (autoCycleRef.current.active) {
          const speed = slowMotionRef.current ? 0.16 : 0.42;
          autoCycleRef.current.progress += dt * speed;
          const p = autoCycleRef.current.progress;

          if (p <= 0.44) {
            const u = p / 0.44;
            const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
            desiredYRef.current = Y_MIN + ease * (Y_MAX - Y_MIN);
          } else if (p <= 0.54) {
            desiredYRef.current = Y_MAX;
          } else if (p <= 0.98) {
            const u = (p - 0.54) / 0.44;
            const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
            desiredYRef.current = Y_MAX - ease * (Y_MAX - Y_MIN);
          } else {
            desiredYRef.current = Y_MIN;
            autoCycleRef.current.active = false;
            setAutoCycling(false);
          }
        }

        const curY = simStateRef.current.yPiston;
        const diff = desiredYRef.current - curY;
        const stepY =
          Math.abs(diff) < 0.0008
            ? desiredYRef.current
            : curY + diff * Math.min(1, dt * 18);

        const nextState = stepPumpSimulation(simStateRef.current, stepY, dt);
        simStateRef.current = nextState;

        if (nextState.overpressured && autoCycleRef.current.active) {
          autoCycleRef.current.active = false;
          setAutoCycling(false);
        }

        audio.update({
          inletValveOpen: nextState.inletValveOpen,
          outletValveOpen: nextState.outletValveOpen,
          inletFlow: nextState.inletFlow,
          outletFlow: nextState.outletFlow,
          pPump: nextState.pPump,
          overpressured: nextState.overpressured,
        });

        const now = performance.now();
        if (now - lastUiSyncRef.current > 42) {
          lastUiSyncRef.current = now;
          setUiState(nextState);
        }

        return nextState;
      }
    );

    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleSliderChange = useCallback((y: number) => {
    if (autoCycleRef.current.active) {
      autoCycleRef.current.active = false;
      setAutoCycling(false);
    }
    desiredYRef.current = y;
  }, []);

  const handleTriggerAutoCycle = useCallback(() => {
    if (autoCycleRef.current.active) {
      autoCycleRef.current.active = false;
      setAutoCycling(false);
      return;
    }
    if (simStateRef.current.overpressured) return;
    const startFrac =
      (simStateRef.current.yPiston - Y_MIN) / (Y_MAX - Y_MIN);
    autoCycleRef.current = {
      active: true,
      progress: startFrac > 0.85 ? 0.54 : startFrac * 0.44,
    };
    setAutoCycling(true);
  }, []);

  const handleToggleSlowMotion = useCallback(() => {
    setSlowMotion((prev) => {
      const next = !prev;
      slowMotionRef.current = next;
      return next;
    });
  }, []);

  const handleSelectTireSize = useCallback((id: TireSizeId) => {
    autoCycleRef.current.active = false;
    setAutoCycling(false);
    const fresh = createInitialState(id);
    simStateRef.current = fresh;
    desiredYRef.current = Y_MIN;
    setUiState(fresh);
  }, []);

  const handleReset = useCallback(() => {
    autoCycleRef.current.active = false;
    setAutoCycling(false);
    const fresh = createInitialState(simStateRef.current.tireSizeId);
    simStateRef.current = fresh;
    desiredYRef.current = Y_MIN;
    setUiState(fresh);
  }, []);

  const handleToggleLabels = useCallback(() => {
    setLabelsEnabled((prev) => {
      const next = !prev;
      sceneRef.current?.setLabelsEnabled(next);
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setPanelCollapsed((prev) => !prev);
      } else if (e.code === 'Space' && !knowledgeOpen) {
        e.preventDefault();
        handleTriggerAutoCycle();
      } else if (e.key === 'Escape' && knowledgeOpen) {
        setKnowledgeOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTriggerAutoCycle, knowledgeOpen]);

  return (
    <div className="relative flex w-full h-full overflow-hidden bg-[#0b0f17] text-slate-100">
      {/* Left/Main Unobstructed 3D Viewport Stage */}
      <main className="relative flex-1 min-w-0 h-full overflow-hidden">
        {/* Isolated WebGL Mount Container */}
        <div
          ref={canvasHostRef}
          className="w-full h-full"
          aria-label="Mô phỏng 3D bơm xe đạp tương tác"
        />

        {/* Graceful WebGL Context Loss Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0f17]/95 p-6">
            <div className="max-w-md bg-[#111622] border border-slate-800 rounded-2xl p-6 text-center shadow-xl">
              <h2 className="text-base font-semibold text-slate-100 mb-2">
                Không thể khởi tạo khung hình WebGL 3D
              </h2>
              <p className="text-sm text-slate-400 mb-4">
                Ngữ cảnh đồ họa 3D tạm thời bị gián đoạn. Vui lòng tải lại trang
                để tiếp tục thí nghiệm.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 text-sm font-semibold hover:bg-sky-400"
              >
                Tải lại mô phỏng
              </button>
            </div>
          </div>
        )}

        {/* Top Bar inside 3D Viewport */}
        <header className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
          {/* Brand Title Lockup */}
          <div className="pointer-events-auto bg-[#111622]/95 border border-slate-800 rounded-xl px-4 py-2.5 shadow-lg max-w-[60%] sm:max-w-none">
            <h1 className="text-sm sm:text-base font-bold text-slate-100 tracking-tight leading-tight whitespace-nowrap truncate">
              Nguyên lý Bơm Xe Đạp 3D
            </h1>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 whitespace-nowrap">
              <span>Vật lí</span>
              <span aria-hidden="true">·</span>
              <span>Áp suất chất khí</span>
              <span aria-hidden="true">·</span>
              <span>Định luật Boyle</span>
            </div>
          </div>

          {/* Utility Action Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleLabels}
              className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shadow-md transition-colors whitespace-nowrap shrink-0 ${
                labelsEnabled
                  ? 'bg-[#161d2d] border-sky-500/50 text-sky-300'
                  : 'bg-[#111622]/95 border-slate-800 text-slate-400 hover:text-slate-100'
              }`}
              title="Bật hoặc tắt nhãn chú thích bộ phận 3D"
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Nhãn 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setKnowledgeOpen(true)}
              className="h-10 px-3 rounded-xl bg-[#111622]/95 border border-slate-800 text-xs font-medium text-slate-200 hover:text-white hover:border-slate-700 inline-flex items-center gap-1.5 shadow-md transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Kiến thức</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              className={`h-10 w-10 rounded-xl border inline-flex items-center justify-center shadow-md transition-colors shrink-0 ${
                soundEnabled
                  ? 'bg-[#161d2d] border-sky-500/50 text-sky-300'
                  : 'bg-[#111622]/95 border-slate-800 text-slate-400 hover:text-slate-100'
              }`}
              aria-label={
                soundEnabled
                  ? 'Tắt âm thanh luồng khí'
                  : 'Bật âm thanh luồng khí'
              }
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh luồng khí'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-10 px-3.5 rounded-xl bg-slate-100 text-slate-950 text-xs font-semibold hover:bg-white inline-flex items-center gap-1.5 shadow-md transition-colors whitespace-nowrap shrink-0"
              title="Xả hết khí và đưa thí nghiệm về trạng thái ban đầu"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đặt lại</span>
            </button>
          </div>
        </header>

        {/* Direct-Manipulation Hint (bottom-left of 3D stage, clears once user interacts) */}
        {uiState.strokeCount === 0 &&
          uiState.yPiston <= 0.08 &&
          !isDragging3D &&
          !autoCycling && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111622]/95 border border-slate-800 text-xs text-slate-300 shadow-lg whitespace-nowrap">
              <Hand className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                Giữ và kéo tay cầm chữ T lên/xuống trực tiếp, hoặc xoay góc nhìn
                3D
              </span>
            </div>
          )}

        {/* Projected 3D Textbook Callout Labels Layer (scoped strictly to the 3D stage) */}
        {labelsEnabled && !knowledgeOpen && (
          <div
            className="absolute inset-0 z-10 pointer-events-none overflow-hidden"
            aria-hidden="true"
          >
            {projectedLabels.map((lbl) => {
              if (!lbl.visible) return null;
              const subColor =
                lbl.tone === 'open'
                  ? 'text-indigo-300 font-semibold'
                  : lbl.tone === 'accent'
                    ? 'text-sky-300 font-semibold'
                    : 'text-slate-400';
              return (
                <div
                  key={lbl.id}
                  style={{
                    transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -50%)`,
                  }}
                  className="absolute top-0 left-0 px-2.5 py-1 rounded-md bg-[#111622]/92 border border-slate-700/90 shadow-md text-[11px] leading-tight whitespace-nowrap"
                >
                  <span className="font-semibold text-slate-100">
                    {lbl.text}
                  </span>
                  {lbl.subtext && (
                    <span className={`ml-1.5 font-mono text-[10px] ${subColor}`}>
                      {lbl.subtext}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Right-Hand Collapsible Dark Control Panel */}
      <ControlDock
        state={uiState}
        collapsed={panelCollapsed}
        onToggleCollapse={() => setPanelCollapsed((prev) => !prev)}
        autoCycling={autoCycling}
        slowMotion={slowMotion}
        onToggleSlowMotion={handleToggleSlowMotion}
        onTriggerAutoCycle={handleTriggerAutoCycle}
        onSliderChange={handleSliderChange}
        onSelectTireSize={handleSelectTireSize}
        cameraPreset={cameraPreset}
        onSelectCameraPreset={handleSelectCameraPreset}
        onReset={handleReset}
      />

      {/* Structured Physics & Glossary Knowledge Modal */}
      <KnowledgeModal
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        currentPhase={uiState.phase}
      />
    </div>
  );
}
