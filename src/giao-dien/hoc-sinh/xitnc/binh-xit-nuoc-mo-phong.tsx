/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import { ControlPanel } from './thanh-phan/bang-dieu-khien';
import { SprayerViewport } from './thanh-phan/khung-nhin-binh-xit';
import { TelemetryPanel } from './thanh-phan/bang-do-tu-xa';
import {
  createInitialSimulationState,
  resetSimulationState,
  SimulationState,
} from './mo-phong/vat-ly';

export function BinhXitNuocSimulation() {
  const simStateRef = useRef<SimulationState>(createInitialSimulationState());
  const [snapshot, setSnapshot] = useState<SimulationState>(() => ({
    ...simStateRef.current,
  }));
  const [showLabelsAndArrows, setShowLabelsAndArrows] = useState(true);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);

  const syncUi = useCallback(() => {
    setSnapshot({ ...simStateRef.current });
  }, []);

  const handleSinglePump = useCallback(() => {
    const s = simStateRef.current;
    if (s.continuousPump) return;
    if (s.autoPumpPhase === 'idle') {
      s.autoPumpPhase = s.pistonNorm > 0.78 ? 'pushing' : 'lifting';
    }
    syncUi();
  }, [syncUi]);

  const handleToggleContinuousPump = useCallback(() => {
    const s = simStateRef.current;
    s.continuousPump = !s.continuousPump;
    if (s.continuousPump && s.autoPumpPhase === 'idle') {
      s.autoPumpPhase = s.pistonNorm > 0.85 ? 'pushing' : 'lifting';
    }
    syncUi();
  }, [syncUi]);

  const handleValveHoldStart = useCallback(() => {
    simStateRef.current.isValveButtonHeld = true;
    syncUi();
  }, [syncUi]);

  const handleValveHoldEnd = useCallback(() => {
    if (simStateRef.current.isValveButtonHeld) {
      simStateRef.current.isValveButtonHeld = false;
      syncUi();
    }
  }, [syncUi]);

  const handleToggleValveLock = useCallback(() => {
    simStateRef.current.isValveLockedOpen = !simStateRef.current.isValveLockedOpen;
    syncUi();
  }, [syncUi]);

  const handleReset = useCallback(() => {
    resetSimulationState(simStateRef.current);
    syncUi();
  }, [syncUi]);

  const handleToggleLabels = useCallback(() => {
    setShowLabelsAndArrows((prev) => !prev);
  }, []);

  const handleResetCamera = useCallback(() => {
    setResetCameraSignal((n) => n + 1);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1120] text-slate-100 select-none">
      {/* Full-Viewport 3D Physics Stage */}
      <div className="absolute inset-0">
        <SprayerViewport
          simStateRef={simStateRef}
          showLabelsAndArrows={showLabelsAndArrows}
          resetCameraSignal={resetCameraSignal}
          onSyncUi={syncUi}
        />
      </div>

      {/* Responsive Non-Overlapping HUD Layer */}
      <div className="pointer-events-none absolute inset-0 z-20 p-2.5 sm:p-4 flex flex-col justify-between gap-2 sm:block">
        {/* Top-Left: Real-Time Telemetry & Physics Explanation */}
        <div className="sm:absolute sm:top-4 sm:left-4">
          <TelemetryPanel snapshot={snapshot} />
        </div>

        {/* Right Corner (Desktop) / Bottom Dock (Mobile): Interactive Controls */}
        <div className="sm:absolute sm:top-4 sm:right-4">
          <ControlPanel
            snapshot={snapshot}
            showLabelsAndArrows={showLabelsAndArrows}
            onSinglePump={handleSinglePump}
            onToggleContinuousPump={handleToggleContinuousPump}
            onValveHoldStart={handleValveHoldStart}
            onValveHoldEnd={handleValveHoldEnd}
            onToggleValveLock={handleToggleValveLock}
            onReset={handleReset}
            onToggleLabels={handleToggleLabels}
            onResetCamera={handleResetCamera}
          />
        </div>

        {/* Desktop 3D Direct Interaction Hint */}
        <div className="hidden md:block sm:absolute sm:bottom-3.5 sm:left-1/2 sm:-translate-x-1/2">
          <p className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 shadow-sm text-[11px] font-medium text-slate-300 whitespace-nowrap">
            Kéo hoặc bấm tay bơm vàng để nén khí · Bấm hoặc giữ cò xanh / van để phun · Kéo nền để xoay góc nhìn
          </p>
        </div>
      </div>
    </main>
  );
}
