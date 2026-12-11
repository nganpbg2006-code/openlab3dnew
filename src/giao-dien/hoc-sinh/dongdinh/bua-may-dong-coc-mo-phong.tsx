import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomControlDock } from './thanh-phan/thanh-doc-dieu-khien-duoi';
import { SceneLabels, SceneLabelsHandle } from './thanh-phan/nhan-canh';
import { TelemetryPanel, TelemetryPanelHandle } from './thanh-phan/bang-do-tu-xa';
import { CameraPreset, ProcessStep, SimulationConfig, SimulationPhase } from './vat-ly/kieu-du-lieu';
import { PileDriverEngine } from './mo-hinh-3d/dong-co-chong-trinh-dieu-khien';

const INITIAL_CONFIG: SimulationConfig = {
  targetHeight: 6.0,
  massKg: 1500,
  slowMotion: false,
  autoDrive: false,
  showCrossSection: true,
  showLabels: true,
  soundEnabled: true,
};

export function BuaMayDongCocSimulation() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PileDriverEngine | null>(null);
  const telemetryRef = useRef<TelemetryPanelHandle>(null);
  const labelsRef = useRef<SceneLabelsHandle>(null);
  const dockSunkCmRef = useRef<HTMLSpanElement>(null);

  const [config, setConfig] = useState<SimulationConfig>(INITIAL_CONFIG);
  const [phase, setPhase] = useState<SimulationPhase>('ready');
  const [activeStep, setActiveStep] = useState<ProcessStep>(1);
  const [strikeCount, setStrikeCount] = useState(0);
  const [pileMaxed, setPileMaxed] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [webglLost, setWebglLost] = useState(false);

  // Mount Three.js engine once in isolated z-0 container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new PileDriverEngine(mount, INITIAL_CONFIG, {
      onTelemetry: (frame) => {
        telemetryRef.current?.updateFrame(frame);
        if (dockSunkCmRef.current) {
          dockSunkCmRef.current.textContent = frame.sunkCm.toFixed(1);
        }
      },
      onLabels: (labels) => {
        labelsRef.current?.updatePositions(labels);
      },
      onStateChange: (state) => {
        setPhase(state.phase);
        setActiveStep(state.activeStep);
        setStrikeCount(state.strikeCount);
        setPileMaxed(state.pileMaxed);
      },
      onHeightDrag: (newHeight) => {
        setConfig((prev) =>
          prev.targetHeight === newHeight ? prev : { ...prev, targetHeight: newHeight },
        );
      },
      onAutoDriveChange: (active) => {
        setConfig((prev) =>
          prev.autoDrive === active ? prev : { ...prev, autoDrive: active },
        );
      },
      onWebGLContextLost: () => {
        setWebglLost(true);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateConfig = useCallback((partial: Partial<SimulationConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateConfig(partial);
      return next;
    });
  }, []);

  const handleLift = useCallback(() => {
    if (config.autoDrive) {
      handleUpdateConfig({ autoDrive: false });
    }
    engineRef.current?.liftHammer();
  }, [config.autoDrive, handleUpdateConfig]);

  const handleDrop = useCallback(() => {
    engineRef.current?.dropHammer();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetPile();
  }, []);

  const handleToggleAutoDrive = useCallback(() => {
    setConfig((prev) => {
      const nextAuto = !prev.autoDrive;
      engineRef.current?.updateConfig({ autoDrive: nextAuto });
      return { ...prev, autoDrive: nextAuto };
    });
  }, []);

  const handleToggleSlowMotion = useCallback(() => {
    setConfig((prev) => {
      const nextSlow = !prev.slowMotion;
      engineRef.current?.updateConfig({ slowMotion: nextSlow });
      return { ...prev, slowMotion: nextSlow };
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setConfig((prev) => {
      const nextSound = !prev.soundEnabled;
      engineRef.current?.updateConfig({ soundEnabled: nextSound });
      return { ...prev, soundEnabled: nextSound };
    });
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    if (preset === 'underground') {
      setConfig((prev) => {
        if (!prev.showCrossSection) {
          engineRef.current?.updateConfig({ showCrossSection: true });
          return { ...prev, showCrossSection: true };
        }
        return prev;
      });
    }
    engineRef.current?.setCameraPreset(preset);
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#dbe8f4] text-slate-900">
      {/* Isolated WebGL Canvas Mount at z-0 so HUD buttons at z-20/z-30 are never obstructed */}
      <div
        ref={canvasMountRef}
        className="relative z-0 h-full w-full"
        aria-label="Không gian mô phỏng 3D búa máy đóng cọc"
      />

      {/* Graceful WebGL fallback overlay if graphics context is lost */}
      {webglLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-6">
          <div className="max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              Ngữ cảnh đồ họa 3D bị gián đoạn
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Trình duyệt vừa tạm ngắt WebGL. Hãy tải lại trang để tiếp tục thí nghiệm mô phỏng.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Tải lại mô phỏng
            </button>
          </div>
        </div>
      )}

      {/* 3D Projected Vietnamese Annotations */}
      <SceneLabels ref={labelsRef} visible={config.showLabels} />

      {/* Unified Left-Side HUD Column (Telemetry + Sliders + 4-Step Process + Action Buttons) */}
      <div className="pointer-events-none absolute top-2.5 bottom-2.5 left-2.5 z-30 flex w-[258px] sm:w-[274px] max-w-[calc(100%-20px)] flex-col justify-between gap-2">
        <TelemetryPanel
          ref={telemetryRef}
          config={config}
          phase={phase}
          strikeCount={strikeCount}
          activePreset={activePreset}
          onUpdateConfig={handleUpdateConfig}
          onSelectCamera={handleSelectCamera}
        />

        <BottomControlDock
          config={config}
          phase={phase}
          activeStep={activeStep}
          strikeCount={strikeCount}
          pileMaxed={pileMaxed}
          sunkCmRef={dockSunkCmRef}
          onLift={handleLift}
          onDrop={handleDrop}
          onToggleAutoDrive={handleToggleAutoDrive}
          onToggleSlowMotion={handleToggleSlowMotion}
          onReset={handleReset}
          onToggleSound={handleToggleSound}
        />
      </div>
    </main>
  );
}
