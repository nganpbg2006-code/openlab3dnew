/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BookOpen, Crosshair } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BottomExperimentDock } from './thanh-phan/thanh-doc-thi-nghiem-duoi';
import { BowCanvas3D, BowSimulationActions } from './thanh-phan/khung-ve-3d-cung';
import { KnowledgeHighlightCard } from './thanh-phan/the-kien-thuc-danh-dau';
import {
  computeDrawForceN,
  computeElasticPotentialJ,
  PHYSICS_CONSTANTS,
} from './vat-ly/cung';
import {
  CameraPreset,
  PhysicsTelemetry,
  SimulationSettings,
} from './kieu-du-lieu/mo-phong';

const INITIAL_STIFFNESS = 300;
const INITIAL_DRAW_CM = 35;

export function TheNangDanHoiSimulation() {
  const actionsRef = useRef<BowSimulationActions | null>(null);
  const spaceHoldRef = useRef(false);

  const [isHoldingTrigger, setIsHoldingTrigger] = useState(false);
  const [showKnowledge, setShowKnowledge] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [stiffnessNm, setStiffnessNm] = useState<number>(INITIAL_STIFFNESS);
  const [settings, setSettings] = useState<SimulationSettings>({
    showGhostReference: true,
    slowMotion: false,
    soundEnabled: true,
    cameraPreset: 'overview',
  });

  const [telemetry, setTelemetry] = useState<PhysicsTelemetry>(() => {
    const wt = computeElasticPotentialJ(INITIAL_STIFFNESS, INITIAL_DRAW_CM);
    return {
      phase: 'aiming',
      drawCm: INITIAL_DRAW_CM,
      stiffnessNm: INITIAL_STIFFNESS,
      aimPitchDeg: PHYSICS_CONSTANTS.LAUNCH_ELEVATION_DEG,
      aimYawDeg: 0,
      forceN: computeDrawForceN(INITIAL_STIFFNESS, INITIAL_DRAW_CM),
      potentialEnergyJ: wt,
      kineticEnergyJ: 0,
      initialEnergyJ: wt,
      velocityMs: 0,
      distanceM: 0,
      heightM: PHYSICS_CONSTANTS.BOW_HEIGHT_M,
      outcome: null,
    };
  });

  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const handleTelemetryUpdate = useCallback((next: PhysicsTelemetry) => {
    setTelemetry(next);
    if (next.phase !== 'aiming') {
      setIsHoldingTrigger(false);
    }
  }, []);

  const handleDrawChange = useCallback((cm: number) => {
    actionsRef.current?.setDrawCm(cm);
  }, []);

  const handleAimChange = useCallback((yawDeg: number, pitchDeg: number) => {
    actionsRef.current?.setAim(yawDeg, pitchDeg);
  }, []);

  const handleStiffnessChange = useCallback((nextK: number) => {
    setStiffnessNm(nextK);
    setTelemetry((prev) => {
      if (prev.phase !== 'aiming') return prev;
      const wt = computeElasticPotentialJ(nextK, prev.drawCm);
      return {
        ...prev,
        stiffnessNm: nextK,
        forceN: computeDrawForceN(nextK, prev.drawCm),
        potentialEnergyJ: wt,
        initialEnergyJ: wt,
      };
    });
  }, []);

  const handleShoot = useCallback(() => {
    actionsRef.current?.shoot();
  }, []);

  const handleReset = useCallback(() => {
    setIsHoldingTrigger(false);
    spaceHoldRef.current = false;
    setSettings((prev) => ({
      ...prev,
      cameraPreset: 'overview',
    }));
    actionsRef.current?.reset();
  }, []);

  const handleHoldTriggerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (telemetryRef.current.phase !== 'aiming') return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      setIsHoldingTrigger(true);
      actionsRef.current?.startHoldDraw();
    },
    []
  );

  const handleHoldTriggerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!isHoldingTrigger) return;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      setIsHoldingTrigger(false);
      actionsRef.current?.stopHoldDrawAndShoot();
    },
    [isHoldingTrigger]
  );

  const handleToggleSetting = useCallback(
    (key: 'showGhostReference' | 'slowMotion' | 'soundEnabled') => {
      setSettings((prev) => ({
        ...prev,
        [key]: !prev[key],
      }));
    },
    []
  );

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setSettings((prev) => ({
      ...prev,
      cameraPreset: preset,
    }));
  }, []);

  // Keyboard shortcuts: Space to shoot (or hold Space when drawCm < 2), R to reset
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        const cur = telemetryRef.current;
        if (cur.phase === 'aiming') {
          if (cur.drawCm >= 2) {
            actionsRef.current?.shoot();
          } else {
            spaceHoldRef.current = true;
            setIsHoldingTrigger(true);
            actionsRef.current?.startHoldDraw();
          }
        }
      } else if (e.key === 'r' || e.key === 'R') {
        spaceHoldRef.current = false;
        setIsHoldingTrigger(false);
        setSettings((prev) => ({
          ...prev,
          cameraPreset: 'overview',
        }));
        actionsRef.current?.reset();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceHoldRef.current) {
        e.preventDefault();
        spaceHoldRef.current = false;
        setIsHoldingTrigger(false);
        actionsRef.current?.stopHoldDrawAndShoot();
      }
    };

    const onWindowBlur = () => {
      if (spaceHoldRef.current || isHoldingTrigger) {
        spaceHoldRef.current = false;
        setIsHoldingTrigger(false);
        actionsRef.current?.stopHoldDrawAndShoot();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [isHoldingTrigger]);

  const isAimView = settings.cameraPreset === 'aim';
  const drawRatio = Math.min(
    1,
    Math.max(0, telemetry.drawCm / PHYSICS_CONSTANTS.MAX_DRAW_CM)
  );
  const ringCircumference = 2 * Math.PI * 24;
  const ringDashOffset = ringCircumference * (1 - drawRatio);

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-[#0b1220] text-slate-100">
      {/* Full-viewport 3D WebGL Scene */}
      <BowCanvas3D
        stiffnessNm={stiffnessNm}
        settings={settings}
        actionsRef={actionsRef}
        onTelemetryUpdate={handleTelemetryUpdate}
      />

      {/* Thin Unobstructed Aiming Crosshair in 'Sau cung' Mode (No center dark badge) */}
      {isAimView && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <svg
              className="w-12 h-12 -rotate-90"
              viewBox="0 0 56 56"
              aria-hidden="true"
            >
              <circle
                cx="28"
                cy="28"
                r="24"
                fill="none"
                stroke="rgba(15,23,42,0.45)"
                strokeWidth="2"
              />
              <circle
                cx="28"
                cy="28"
                r="24"
                fill="none"
                stroke={drawRatio > 0.65 ? '#f59e0b' : '#10b981'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
            <span className="absolute w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-slate-950" />
            <span className="absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-px bg-emerald-400/55" />
            <span className="absolute left-2 right-2 top-1/2 -translate-y-1/2 h-px bg-emerald-400/55" />
          </div>
        </div>
      )}

      {/* Top Row: Compact Header Strip (Left) & Compact SGK Knowledge Card (Right) */}
      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 md:top-3 md:inset-x-3 z-10 flex flex-col sm:flex-row items-stretch sm:items-start justify-between gap-2">
        {/* Left: Crisp Minimal Title & Mode Switches */}
        <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl bg-[#0b1220]/95 border border-slate-700 shadow-lg px-3 py-1.5">
          <h1 className="font-display text-xs sm:text-sm font-bold tracking-tight text-white truncate">
            Thế năng đàn hồi — Cây cung
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleSelectCameraPreset(isAimView ? 'overview' : 'aim')
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                isAimView
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-sky-600 hover:bg-sky-500 text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{isAimView ? 'Toàn cảnh' : 'Sau cung'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowKnowledge((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                showKnowledge
                  ? 'bg-amber-950/80 border-amber-500/80 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:text-white'
              }`}
              title="Hiện / Ẩn kiến thức SGK KHTN 9"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>SGK 9</span>
            </button>
          </div>
        </div>

        {/* Right: Highlighted Textbook Knowledge Card (Compact & High-Contrast) */}
        {showKnowledge && (
          <KnowledgeHighlightCard
            potentialEnergyJ={telemetry.potentialEnergyJ}
            drawCm={telemetry.drawCm}
            onClose={() => setShowKnowledge(false)}
          />
        )}
      </div>

      {/* Single Unified Bottom Toolbar */}
      <div className="pointer-events-none absolute bottom-2.5 md:bottom-3 inset-x-2 z-10 flex justify-center">
        <BottomExperimentDock
          telemetry={telemetry}
          stiffnessNm={stiffnessNm}
          settings={settings}
          isHoldingTrigger={isHoldingTrigger}
          onHoldTriggerDown={handleHoldTriggerDown}
          onHoldTriggerUp={handleHoldTriggerUp}
          onDrawChange={handleDrawChange}
          onStiffnessChange={handleStiffnessChange}
          onAimChange={handleAimChange}
          onShoot={handleShoot}
          onReset={handleReset}
          onToggleSetting={handleToggleSetting}
          onSelectPreset={handleSelectCameraPreset}
        />
      </div>
    </main>
  );
}
