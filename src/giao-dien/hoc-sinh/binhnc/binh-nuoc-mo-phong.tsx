import { useCallback, useRef, useState } from 'react';
import { ControlPanel } from './thanh-phan/bang-dieu-khien';
import { CameraPreset, LabViewport } from './thanh-phan/khung-nhin-phong-lab';
import { PhysicsReadout } from './thanh-phan/doc-so-vat-ly';
import {
  createInitialPhysicsState,
  PhysicsState,
  setHoleOpenState,
} from './mo-phong/vat-ly';

export function BinhNuocSimulation() {
  const physicsRef = useRef<PhysicsState>(createInitialPhysicsState());
  const [uiState, setUiState] = useState<PhysicsState>(() => physicsRef.current);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [activePreset, setActivePreset] = useState<CameraPreset | null>('overview');

  const handleStateSync = useCallback((next: PhysicsState) => {
    setUiState(next);
  }, []);

  const handleToggleHole = useCallback(() => {
    const next = setHoleOpenState(physicsRef.current, !physicsRef.current.holeOpen);
    physicsRef.current = next;
    setUiState(next);
  }, []);

  const handleToggleTap = useCallback(() => {
    const next: PhysicsState = {
      ...physicsRef.current,
      tapOpen: !physicsRef.current.tapOpen,
    };
    physicsRef.current = next;
    setUiState(next);
  }, []);

  const handleToggleArrows = useCallback(() => {
    const next: PhysicsState = {
      ...physicsRef.current,
      showArrows: !physicsRef.current.showArrows,
    };
    physicsRef.current = next;
    setUiState(next);
  }, []);

  const handleReset = useCallback(() => {
    const fresh = createInitialPhysicsState();
    // Preserve arrow visibility preference across reset
    fresh.showArrows = physicsRef.current.showArrows;
    physicsRef.current = fresh;
    setUiState(fresh);
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setActivePreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  const handleUserCameraControl = useCallback(() => {
    setActivePreset(null);
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0b1120] text-slate-100">
      <LabViewport
        physicsRef={physicsRef}
        onStateSync={handleStateSync}
        onToggleHole={handleToggleHole}
        onToggleTap={handleToggleTap}
        cameraPreset={cameraPreset}
        presetTrigger={presetTrigger}
        onUserCameraControl={handleUserCameraControl}
        onFocusCapPreset={() => handleSelectPreset('cap')}
      />

      {/* Top-Left: Real-Time Physics Parameters & Explanation */}
      <PhysicsReadout state={uiState} />

      {/* Bottom-Right: Experiment Controls */}
      <ControlPanel
        state={uiState}
        onToggleHole={handleToggleHole}
        onToggleTap={handleToggleTap}
        onReset={handleReset}
        onToggleArrows={handleToggleArrows}
        activePreset={activePreset}
        onSelectPreset={handleSelectPreset}
      />

      {/* Bottom-Left (Desktop): Subtle Camera & Interaction Guide */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden items-center gap-2 text-xs font-medium text-slate-400 md:flex">
        <span>Kéo để xoay</span>
        <span aria-hidden="true">·</span>
        <span>Giữ Ctrl + Kéo/Cuộn để thu phóng tại vị trí chuột</span>
        <span aria-hidden="true">·</span>
        <span>Chuột phải để dịch chuyển</span>
      </div>
    </main>
  );
}
