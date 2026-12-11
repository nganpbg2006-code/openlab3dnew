/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  CameraPreset,
  PHYSICS_CONSTANTS,
  SimulationDerived,
  SimulationParams,
} from './kieu-du-lieu/mo-phong';
import { computeDerivedPhysics } from './tien-ich/vat-ly';
import { HydraulicViewport } from './thanh-phan/khung-nhin-thuy-luc';
import { TelemetryHeader } from './thanh-phan/tieu-de-do-tu-xa';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { ConceptModal } from './thanh-phan/hop-thoai-khai-niem';

const DEFAULT_PARAMS: SimulationParams = {
  f1: PHYSICS_CONSTANTS.DEFAULT_F1,
  areaRatio: PHYSICS_CONSTANTS.DEFAULT_AREA_RATIO,
  carMass: PHYSICS_CONSTANTS.DEFAULT_CAR_MASS,
  leverRatio: 2,
  visualMagnify3x: true,
  showPascalArrows: true,
  showForceVectors: true,
  showCutaway: true,
  soundEnabled: false,
};

export function ApSuatRuaXeSimulation() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [derived, setDerived] = useState<SimulationDerived>(() =>
    computeDerivedPhysics(DEFAULT_PARAMS, 0),
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);

  const handleChangeParams = useCallback((patch: Partial<SimulationParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleAutoBalance = useCallback(() => {
    setParams((prev) => {
      const f1Eq = (prev.carMass * PHYSICS_CONSTANTS.G) / prev.areaRatio;
      return {
        ...prev,
        f1: Math.max(0, Math.min(1000, Math.round(f1Eq))),
      };
    });
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_PARAMS);
    setCameraPreset('overview');
    setCameraTrigger((t) => t + 1);
    setResetTrigger((t) => t + 1);
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((t) => t + 1);
  }, []);

  const handleLeverDragForceBoost = useCallback((newF1: number) => {
    setParams((prev) => ({ ...prev, f1: newF1 }));
  }, []);

  // Keyboard shortcuts (H: toggle controls, R: reset, Escape: close guide)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((v) => !v);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === 'Escape' && guideOpen) {
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen, handleReset]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0a0e16] text-slate-100">
      <HydraulicViewport
        params={params}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        resetTrigger={resetTrigger}
        onFrameUpdate={setDerived}
        onLeverDragForceBoost={handleLeverDragForceBoost}
      />

      <TelemetryHeader
        params={params}
        derived={derived}
        onOpenGuide={() => setGuideOpen(true)}
      />

      <ControlDock
        params={params}
        derived={derived}
        collapsed={dockCollapsed}
        cameraPreset={cameraPreset}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        onChangeParams={handleChangeParams}
        onAutoBalance={handleAutoBalance}
        onReset={handleReset}
        onSelectCamera={handleSelectCamera}
      />

      <ConceptModal
        open={guideOpen}
        params={params}
        derived={derived}
        onClose={() => setGuideOpen(false)}
      />
    </main>
  );
}
