import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  CameraPreset,
  SimulationDerived,
  SimulationParams,
} from '../kieu-du-lieu/mo-phong';
import { HydraulicSceneController } from '../canh/thuy-luc';

interface HydraulicViewportProps {
  params: SimulationParams;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  resetTrigger: number;
  onFrameUpdate: (derived: SimulationDerived) => void;
  onLeverDragForceBoost: (newF1: number) => void;
}

export function HydraulicViewport({
  params,
  cameraPreset,
  cameraTrigger,
  resetTrigger,
  onFrameUpdate,
  onLeverDragForceBoost,
}: HydraulicViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HydraulicSceneController | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onFrameUpdate, onLeverDragForceBoost });
  callbacksRef.current = { onFrameUpdate, onLeverDragForceBoost };

  // Mount Three.js scene once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new HydraulicSceneController(el, params, {
      onFrameUpdate: (d) => callbacksRef.current.onFrameUpdate(d),
      onLeverDragForceBoost: (f1) => callbacksRef.current.onLeverDragForceBoost(f1),
      onWebGLContextLost: () => setContextLost(true),
      onWebGLContextRestored: () => setContextLost(false),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync params into live scene without recreating WebGL context
  useEffect(() => {
    controllerRef.current?.setParams(params);
  }, [params]);

  // Camera preset transitions
  useEffect(() => {
    if (cameraTrigger === 0) return;
    controllerRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset, cameraTrigger]);

  // Reset stroke
  useEffect(() => {
    if (resetTrigger === 0) return;
    controllerRef.current?.resetStroke();
  }, [resetTrigger]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0e16]">
      <div
        ref={mountRef}
        className="w-full h-full touch-none"
        aria-label="Không gian mô phỏng 3D máy nén thủy lực"
      />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0a0e16] p-6 text-center">
          <p className="font-display text-lg font-semibold text-slate-100">
            Ngữ cảnh đồ họa 3D tạm thời bị gián đoạn
          </p>
          <p className="mt-1 text-sm text-slate-400 max-w-md">
            Trình duyệt vừa giải phóng bộ nhớ GPU. Bạn có thể tải lại trang để tiếp tục quan sát mô hình.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Tải lại mô phỏng</span>
          </button>
        </div>
      )}
    </div>
  );
}
