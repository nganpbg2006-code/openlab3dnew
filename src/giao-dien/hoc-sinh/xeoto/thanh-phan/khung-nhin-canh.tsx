import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { CatalyticScene, SCENE_LABEL_DEFS } from '../canh/xuc-tac';
import { SimulationState } from '../kieu-du-lieu/mo-phong';

export interface SceneViewportHandle {
  resetSimulation: () => void;
  resetCamera: () => void;
}

interface SceneViewportProps {
  simState: SimulationState;
  onSelectEngine: () => void;
  onSelectConverter: () => void;
}

const TONE_STYLES: Record<string, string> = {
  neutral: 'border-slate-500/50 bg-[#0f172a]/92 text-slate-100',
  engine: 'border-orange-400/75 bg-[#2a1508]/95 text-orange-100',
  catalyst: 'border-teal-400/70 bg-[#0d2428]/95 text-teal-100',
  co: 'border-amber-400/70 bg-[#261a0a]/95 text-amber-100',
  co2: 'border-sky-400/70 bg-[#0c2132]/95 text-sky-100',
  nox: 'border-rose-400/70 bg-[#2a1019]/95 text-rose-100',
  n2: 'border-emerald-400/70 bg-[#0b261e]/95 text-emerald-100',
};

const TONE_SWATCH: Record<string, string> = {
  neutral: 'bg-slate-400',
  engine: 'bg-orange-400',
  catalyst: 'bg-teal-400',
  co: 'bg-amber-400',
  co2: 'bg-sky-400',
  nox: 'bg-rose-400',
  n2: 'bg-emerald-400',
};

export const SceneViewport = forwardRef<SceneViewportHandle, SceneViewportProps>(
  function SceneViewport({ simState, onSelectEngine, onSelectConverter }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<CatalyticScene | null>(null);
    const labelMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const onSelectEngineRef = useRef(onSelectEngine);
    const onSelectConverterRef = useRef(onSelectConverter);
    const initialStateRef = useRef(simState);
    const [contextLost, setContextLost] = useState(false);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    onSelectEngineRef.current = onSelectEngine;
    onSelectConverterRef.current = onSelectConverter;

    useImperativeHandle(ref, () => ({
      resetSimulation: () => sceneRef.current?.resetSimulation(),
      resetCamera: () => sceneRef.current?.resetCamera(),
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      try {
        const instance = new CatalyticScene({
          container,
          initialState: initialStateRef.current,
          labelElements: labelMapRef.current,
          onSelectEngine: () => onSelectEngineRef.current(),
          onSelectConverter: () => onSelectConverterRef.current(),
          onContextLostChange: (lost) => setContextLost(lost),
        });
        sceneRef.current = instance;
      } catch {
        setWebglUnavailable(true);
      }

      return () => {
        sceneRef.current?.dispose();
        sceneRef.current = null;
      };
    }, []);

    useEffect(() => {
      sceneRef.current?.updateState(simState);
    }, [simState]);

    return (
      <div className="relative w-full h-full overflow-hidden select-none bg-[#0f1726]">
        {/* Dedicated empty container exclusively owned by Three.js WebGLRenderer */}
        <div
          ref={mountRef}
          className="w-full h-full touch-none"
          aria-label="Khung mô phỏng 3D động cơ và bộ xúc tác xử lí khí thải ô tô"
        />

        {/* Projected 3D Labels Layer (DOM-transformed directly at 60fps, zero React re-renders) */}
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {SCENE_LABEL_DEFS.map((def) => {
            const toneClass = TONE_STYLES[def.tone] ?? TONE_STYLES.neutral;
            const swatchClass = TONE_SWATCH[def.tone] ?? TONE_SWATCH.neutral;

            const triggerClick = () => {
              if (def.clickTarget === 'engine') {
                onSelectEngineRef.current();
              } else {
                onSelectConverterRef.current();
              }
            };

            return (
              <div
                key={def.id}
                ref={(el) => {
                  if (el) {
                    labelMapRef.current.set(def.id, el);
                  } else {
                    labelMapRef.current.delete(def.id);
                  }
                }}
                onClick={def.clickable ? triggerClick : undefined}
                role={def.clickable ? 'button' : undefined}
                tabIndex={def.clickable ? 0 : undefined}
                onKeyDown={
                  def.clickable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerClick();
                        }
                      }
                    : undefined
                }
                style={{ opacity: 0, willChange: 'transform, opacity' }}
                className={`absolute top-0 left-0 rounded-md border px-2.5 py-1 shadow-lg transition-opacity duration-150 ${toneClass} ${
                  def.clickable ? 'cursor-pointer hover:border-white/70' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-xs ${swatchClass}`}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-semibold leading-tight tracking-normal">
                    {def.text}
                  </span>
                </div>
                {def.subtext && (
                  <div className="mt-0.5 pl-3.5 text-[10px] text-slate-300/90 leading-tight whitespace-nowrap">
                    {def.subtext}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* WebGL Fallback / Context Lost Notice */}
        {(webglUnavailable || contextLost) && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f1726]/95 p-6">
            <div className="max-w-md rounded-xl border border-slate-700 bg-[#152033] p-6 text-center shadow-2xl">
              <h2 className="text-lg font-semibold text-slate-100">
                {contextLost
                  ? 'Đang khôi phục khung hình 3D...'
                  : 'Trình duyệt chưa bật đồ họa 3D (WebGL)'}
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Vui lòng bật tăng tốc phần cứng hoặc tải lại trang để quan sát mô hình 3D động cơ và bộ xúc tác xử lí khí thải ô tô. Bạn vẫn có thể mở mục Nghiên cứu SGK và Kiểm tra ở góc trên.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
