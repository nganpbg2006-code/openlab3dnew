/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Gauge } from 'lucide-react';
import { LabAudioEngine } from './am-thanh/phong-lab';
import { ControlDeck } from './thanh-phan/boong-dieu-khien';
import { PhysicsLabCanvas } from './thanh-phan/khung-ve-vat-ly-phong-lab';
import {
  DrawerMode,
  ResultsAndKnowledgePanel,
} from './thanh-phan/bang-ket-qua-va-kien-thuc';
import {
  CameraPresetId,
  INITIAL_SIMULATION_STATE,
  SimulationState,
  computeDerivedPhysics,
} from './vat-ly/mo-hinh-mo-phong';

export function AmThanhKhtnSimulation() {
  const [simState, setSimState] = useState<SimulationState>(
    INITIAL_SIMULATION_STATE,
  );
  const [cameraRequestToken, setCameraRequestToken] = useState(0);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('closed');

  const audioEngine = useMemo(() => new LabAudioEngine(), []);

  useEffect(() => {
    return () => {
      audioEngine.dispose();
    };
  }, [audioEngine]);

  useEffect(() => {
    audioEngine.setEnabled(simState.soundEnabled);
  }, [audioEngine, simState.soundEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setDrawerMode('closed');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const derived = useMemo(() => computeDerivedPhysics(simState), [simState]);

  const handleVacuumLevelStep = useCallback(
    (nextVacuumLevel: number, stopPump?: boolean, stopRestore?: boolean) => {
      setSimState((prev) => ({
        ...prev,
        vacuumLevel: nextVacuumLevel,
        pumpRunning: stopPump ? false : prev.pumpRunning,
        restoringAir: stopRestore ? false : prev.restoringAir,
      }));
    },
    [],
  );

  const handleSelectModeAir = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({
      ...prev,
      clockRunning: true,
      pumpRunning: false,
      restoringAir: false,
      vacuumLevel: 0,
    }));
  }, [audioEngine]);

  const handleSelectModeVacuum = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({
      ...prev,
      clockRunning: true,
      pumpRunning: true,
      restoringAir: false,
      vacuumLevel: prev.vacuumLevel >= 0.99 ? 0 : prev.vacuumLevel,
    }));
  }, [audioEngine]);

  const handleToggleClock = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({ ...prev, clockRunning: !prev.clockRunning }));
  }, [audioEngine]);

  const handleTogglePump = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => {
      if (prev.pumpRunning) {
        return { ...prev, pumpRunning: false };
      }
      return {
        ...prev,
        pumpRunning: true,
        restoringAir: false,
        vacuumLevel: prev.vacuumLevel >= 0.999 ? 0 : prev.vacuumLevel,
      };
    });
  }, [audioEngine]);

  const handleRestoreAir = useCallback(() => {
    audioEngine.unlock();
    audioEngine.triggerAirIntakeHiss();
    setSimState((prev) => ({
      ...prev,
      pumpRunning: false,
      restoringAir: prev.vacuumLevel > 0.002,
      vacuumLevel: prev.vacuumLevel <= 0.002 ? 0 : prev.vacuumLevel,
    }));
  }, [audioEngine]);

  const handleReset = useCallback(() => {
    audioEngine.unlock();
    setSimState({
      ...INITIAL_SIMULATION_STATE,
      soundEnabled: simState.soundEnabled,
    });
    setCameraRequestToken((t) => t + 1);
  }, [audioEngine, simState.soundEnabled]);

  const handleSliderChange = useCallback(
    (vacuumLevel: number) => {
      audioEngine.unlock();
      setSimState((prev) => ({
        ...prev,
        vacuumLevel: Math.max(0, Math.min(1, vacuumLevel)),
        pumpRunning: false,
        restoringAir: false,
      }));
    },
    [audioEngine],
  );

  const handleJumpToPracticalVacuum = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({
      ...prev,
      clockRunning: true,
      pumpRunning: false,
      restoringAir: false,
      vacuumLevel: 0.95,
    }));
  }, [audioEngine]);

  const handleJumpToIdealVacuum = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({
      ...prev,
      clockRunning: true,
      pumpRunning: false,
      restoringAir: false,
      vacuumLevel: 1.0,
    }));
  }, [audioEngine]);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setSimState((prev) => ({ ...prev, cameraPreset: preset }));
    setCameraRequestToken((t) => t + 1);
  }, []);

  const handleToggleGlassFade = useCallback(() => {
    setSimState((prev) => ({ ...prev, glassFaded: !prev.glassFaded }));
  }, []);

  const handleToggleAnnotations = useCallback(() => {
    setSimState((prev) => ({ ...prev, showAnnotations: !prev.showAnnotations }));
  }, []);

  const handleToggleSound = useCallback(() => {
    audioEngine.unlock();
    setSimState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, [audioEngine]);

  const statusTone =
    derived.regime === 'ideal_vacuum'
      ? 'text-red-400'
      : derived.regime === 'practical_vacuum'
        ? 'text-amber-300'
        : derived.regime === 'low_pressure'
          ? 'text-sky-300'
          : 'text-emerald-300';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090B0F] text-slate-100">
      {/* 100% Unobstructed Full-Viewport 3D Studio Canvas */}
      <div className="absolute inset-0">
        <PhysicsLabCanvas
          simState={simState}
          cameraRequestToken={cameraRequestToken}
          audioEngine={audioEngine}
          onVacuumLevelStep={handleVacuumLevelStep}
        />
      </div>

      {/* Minimal Floating Top Strip (slim, non-blocking) */}
      <header className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-3">
        {/* Compact Title + Live Physics Status */}
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#10131A]/92 border border-white/10 shadow-lg max-w-[calc(100%-190px)]">
          <h1 className="text-xs sm:text-sm font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Âm Thanh Trong Chân Không
          </h1>
          <span className="hidden md:inline-block w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />
          <div className="hidden md:flex items-center gap-2 text-xs truncate">
            <span className="font-mono-tabular font-semibold text-slate-200 shrink-0">
              {derived.pressureKpa.toFixed(1)} kPa
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={`font-semibold shrink-0 ${statusTone}`}>
              {derived.statusLabel}
            </span>
            <span className="hidden xl:inline text-slate-600" aria-hidden="true">·</span>
            <span className="hidden xl:inline text-slate-400 truncate">
              {derived.resultLabel}
            </span>
          </div>
        </div>

        {/* 2 Compact Drawer Toggles */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setDrawerMode((m) => (m === 'results' ? 'closed' : 'results'))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              drawerMode === 'results'
                ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                : 'bg-[#10131A]/92 border-white/10 text-slate-200 hover:bg-[#171B24] hover:text-white'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>Kết quả</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDrawerMode((m) => (m === 'knowledge' ? 'closed' : 'knowledge'))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              drawerMode === 'knowledge'
                ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                : 'bg-[#10131A]/92 border-white/10 text-slate-200 hover:bg-[#171B24] hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Kiến thức</span>
          </button>
        </div>
      </header>

      {/* On-Demand Right Results & Knowledge Drawer */}
      <ResultsAndKnowledgePanel
        drawerMode={drawerMode}
        simState={simState}
        derived={derived}
        onChangeMode={setDrawerMode}
        onSelectModeAir={handleSelectModeAir}
        onSelectModeVacuum={handleSelectModeVacuum}
        onJumpToPracticalVacuum={handleJumpToPracticalVacuum}
        onJumpToIdealVacuum={handleJumpToIdealVacuum}
      />

      {/* Condensed Collapsible Bottom Dock */}
      <ControlDeck
        simState={simState}
        derived={derived}
        collapsed={controlsCollapsed}
        onToggleCollapsed={() => setControlsCollapsed((prev) => !prev)}
        onToggleClock={handleToggleClock}
        onTogglePump={handleTogglePump}
        onRestoreAir={handleRestoreAir}
        onReset={handleReset}
        onSliderChange={handleSliderChange}
        onSelectCamera={handleSelectCamera}
        onToggleGlassFade={handleToggleGlassFade}
        onToggleAnnotations={handleToggleAnnotations}
        onToggleSound={handleToggleSound}
      />
    </div>
  );
}
