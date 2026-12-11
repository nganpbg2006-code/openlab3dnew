import { useCallback, useState } from 'react';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { EducationalModals, type ActiveModal } from './thanh-phan/hop-thoai-giao-duc';
import { ModeSelectionScreen } from './thanh-phan/man-hinh-che-do-lua-chon';
import { SimulationViewport } from './thanh-phan/khung-nhin-mo-phong';
import {
  KNOWLEDGE_DATA,
  type CameraPreset,
  type PlayState,
  type SimulationMode,
  type ViewScreen,
} from './du-lieu/noi-dung-hoa-hoc';

export function Khtn6Bai13Simulation() {
  const [screen, setScreen] = useState<ViewScreen>('home');
  const [activeMode, setActiveMode] = useState<SimulationMode>('lime');
  const [playState, setPlayState] = useState<PlayState>('idle');
  const [speed, setSpeed] = useState<number>(1.0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cutawayMode, setCutawayMode] = useState<boolean>(false);
  const [cameraRequestNonce, setCameraRequestNonce] = useState<number>(0);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [showAnnotations, setShowAnnotations] = useState<boolean>(true);
  const [showEquation, setShowEquation] = useState<boolean>(true);
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [completedModes, setCompletedModes] = useState<Record<SimulationMode, boolean>>({
    lime: false,
    clinker: false,
  });
  const [dismissedDoneBanner, setDismissedDoneBanner] = useState<boolean>(false);

  const openSimulationMode = useCallback((mode: SimulationMode) => {
    setActiveMode(mode);
    setScreen(mode);
    setPlayState('idle');
    setCameraPreset('overview');
    setCutawayMode(false);
    setStageIndex(0);
    setActiveModal('none');
  }, []);

  const handleStart = useCallback(() => {
    setPlayState('running');
  }, []);

  const handlePause = useCallback(() => {
    setPlayState('paused');
  }, []);

  const handleResume = useCallback(() => {
    setPlayState('running');
  }, []);

  const handleReset = useCallback(() => {
    setPlayState('idle');
    setStageIndex(0);
    setCameraPreset('overview');
    setResetNonce((n) => n + 1);
  }, []);

  const handleSpeedUp = useCallback(() => {
    setSpeed((s) => Math.min(2.5, Math.round((s + 0.25) * 100) / 100));
  }, []);

  const handleSpeedDown = useCallback(() => {
    setSpeed((s) => Math.max(0.25, Math.round((s - 0.25) * 100) / 100));
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
    if (preset === 'interior') {
      setCutawayMode(true);
    }
  }, []);

  const handleCycleComplete = useCallback((mode: SimulationMode) => {
    setCompletedModes((prev) => {
      if (prev[mode]) return prev;
      return { ...prev, [mode]: true };
    });
  }, []);

  const bothCompleted = completedModes.lime && completedModes.clinker;
  const activeKnowledge = KNOWLEDGE_DATA[activeMode];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0B1120] text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-[#0F172A] px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => setScreen('home')}
          className="text-base font-bold tracking-tight text-white hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Quy trình Vôi &amp; Clinker
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-300 sm:gap-6 sm:text-sm"
        >
          <button
            type="button"
            onClick={() => setScreen('home')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              screen === 'home'
                ? 'text-white font-semibold underline decoration-orange-500 decoration-2 underline-offset-4'
                : 'hover:text-white'
            }`}
          >
            Chọn quy trình
          </button>
          <button
            type="button"
            onClick={() => openSimulationMode('lime')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              screen === 'lime'
                ? 'text-white font-semibold underline decoration-orange-500 decoration-2 underline-offset-4'
                : 'hover:text-white'
            }`}
          >
            Lò nung vôi
          </button>
          <button
            type="button"
            onClick={() => openSimulationMode('clinker')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              screen === 'clinker'
                ? 'text-white font-semibold underline decoration-orange-500 decoration-2 underline-offset-4'
                : 'hover:text-white'
            }`}
          >
            Lò quay clinker
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('comparison')}
            className="hidden py-1 transition-colors hover:text-white md:inline whitespace-nowrap shrink-0 cursor-pointer"
          >
            So sánh
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('conclusion')}
            className="hidden py-1 transition-colors hover:text-white md:inline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kết luận
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setActiveModal('knowledge')}
            className="flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Kiến thức</span>
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      {screen === 'home' ? (
        <div className="flex-1 overflow-y-auto">
          <ModeSelectionScreen
            completedModes={completedModes}
            onSelectMode={openSimulationMode}
            onOpenComparison={() => setActiveModal('comparison')}
            onOpenConclusion={() => setActiveModal('conclusion')}
          />
        </div>
      ) : (
        <div className="relative flex-1 overflow-hidden">
          {/* Full-Viewport 3D WebGL Canvas */}
          <SimulationViewport
            mode={activeMode}
            playState={playState}
            speed={speed}
            cameraPreset={cameraPreset}
            cutawayMode={cutawayMode}
            cameraRequestNonce={cameraRequestNonce}
            resetNonce={resetNonce}
            showAnnotations={showAnnotations}
            onStageChange={setStageIndex}
            onCycleComplete={handleCycleComplete}
          />

          {/* Compact Top-Left Chemical Equation & Mode Spec Overlay (toggled by "Phương trình" button) */}
          {showEquation && (
            <div className="pointer-events-auto absolute left-3 top-3 z-20 max-w-[340px] rounded-xl border border-slate-700/85 bg-[#0F172A]/92 px-4 py-3 text-slate-100 shadow-lg sm:left-4 sm:top-4">
              <div className="text-[11px] font-medium text-slate-400">
                {activeMode === 'lime'
                  ? 'Hình 13.3 · Sơ đồ lò nung vôi'
                  : 'Hình 13.4 · Sơ đồ lò quay sản xuất clinker'}
              </div>
              <div className="mt-1 font-formula text-base font-semibold text-amber-300">
                {activeKnowledge.equation}
              </div>
              <div className="mt-0.5 text-xs text-slate-300">
                {activeKnowledge.equationCaption}
              </div>
              <div className="mt-2 flex items-center gap-3 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                <span>Kéo chuột xoay 360° · Cuộn để phóng to/thu nhỏ</span>
              </div>
            </div>
          )}

          {/* Completion Prompt Banner once both Mode 1 and Mode 2 simulations have completed */}
          {bothCompleted && !dismissedDoneBanner && (
            <div className="pointer-events-auto absolute right-3 top-3 z-20 flex items-center gap-3 rounded-xl border border-emerald-600/70 bg-[#0F172A]/94 px-3.5 py-2.5 text-slate-100 shadow-lg sm:right-4 sm:top-4">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <div className="text-xs">
                <div className="font-semibold text-white">Đã hoàn thành hai mô phỏng</div>
                <button
                  type="button"
                  onClick={() => {
                    setDismissedDoneBanner(true);
                    setActiveModal('conclusion');
                  }}
                  className="mt-0.5 font-medium text-emerald-300 underline underline-offset-2 hover:text-emerald-200 cursor-pointer"
                >
                  Xem kết luận bài học
                </button>
              </div>
            </div>
          )}

          {/* Unified Collapsible Bottom Control Dock (All 10 Controls) */}
          <ControlDock
            mode={activeMode}
            playState={playState}
            speed={speed}
            cameraPreset={cameraPreset}
            cutawayMode={cutawayMode}
            showAnnotations={showAnnotations}
            showEquation={showEquation}
            stageIndex={stageIndex}
            onStart={handleStart}
            onPause={handlePause}
            onResume={handleResume}
            onReset={handleReset}
            onSpeedUp={handleSpeedUp}
            onSpeedDown={handleSpeedDown}
            onSelectCamera={handleSelectCamera}
            onSetCutaway={setCutawayMode}
            onToggleAnnotations={() => setShowAnnotations((v) => !v)}
            onToggleEquation={() => setShowEquation((v) => !v)}
          />
        </div>
      )}

      {/* Knowledge, Comparison Table & Student Conclusions Modals */}
      <EducationalModals
        activeModal={activeModal}
        currentMode={activeMode}
        completedModes={completedModes}
        onClose={() => setActiveModal('none')}
        onSwitchMode={(mode) => {
          setActiveMode(mode);
          if (screen !== 'home') {
            setScreen(mode);
            setPlayState('idle');
            setCameraPreset('overview');
            setStageIndex(0);
          }
        }}
      />
    </div>
  );
}
