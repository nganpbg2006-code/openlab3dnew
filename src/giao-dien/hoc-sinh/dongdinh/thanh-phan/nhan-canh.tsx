import { forwardRef, useImperativeHandle, useRef } from 'react';
import { LabelProjectionMap } from '../vat-ly/kieu-du-lieu';

export interface SceneLabelsHandle {
  updatePositions: (labels: LabelProjectionMap) => void;
}

interface SceneLabelsProps {
  visible: boolean;
}

export const SceneLabels = forwardRef<SceneLabelsHandle, SceneLabelsProps>(
  function SceneLabels({ visible }, ref) {
    const hammerRef = useRef<HTMLDivElement>(null);
    const pileRef = useRef<HTMLDivElement>(null);
    const groundRef = useRef<HTMLDivElement>(null);
    const heightRef = useRef<HTMLDivElement>(null);
    const heightTextRef = useRef<HTMLSpanElement>(null);

    useImperativeHandle(ref, () => ({
      updatePositions(labels: LabelProjectionMap) {
        const apply = (
          el: HTMLDivElement | null,
          pt: { x: number; y: number; visible: boolean },
          offsetX = 0,
          offsetY = 0,
        ) => {
          if (!el) return;
          if (!pt.visible) {
            el.style.opacity = '0';
            return;
          }
          el.style.opacity = '1';
          el.style.transform = `translate3d(${Math.round(pt.x + offsetX)}px, ${Math.round(
            pt.y + offsetY,
          )}px, 0)`;
        };

        apply(hammerRef.current, labels.hammer, -108, -14);
        apply(pileRef.current, labels.pile, -64, -14);
        apply(groundRef.current, labels.ground, 8, -14);
        apply(heightRef.current, labels.height, 8, -14);

        if (heightTextRef.current && labels.height.dynamicText) {
          heightTextRef.current.textContent = labels.height.dynamicText;
        }
      },
    }));

    if (!visible) return null;

    return (
      <div
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none"
        aria-hidden="true"
      >
        {/* Đầu búa máy */}
        <div
          ref={hammerRef}
          className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/95 px-2.5 py-1 text-xs font-bold text-white shadow-md whitespace-nowrap">
            <span>Đầu búa máy</span>
            <span className="inline-block h-1.5 w-1.5 rounded-xs bg-amber-400" />
          </div>
        </div>

        {/* Cọc */}
        <div
          ref={pileRef}
          className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div className="flex items-center gap-1.5 rounded-md border border-slate-400 bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-900 shadow-md whitespace-nowrap">
            <span>Cọc</span>
            <span className="inline-block h-1.5 w-1.5 rounded-xs bg-slate-700" />
          </div>
        </div>

        {/* Mặt đất */}
        <div
          ref={groundRef}
          className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div className="flex items-center gap-1.5 rounded-md border border-amber-700 bg-amber-800/95 px-2.5 py-1 text-xs font-bold text-white shadow-md whitespace-nowrap">
            <span className="inline-block h-1.5 w-1.5 rounded-xs bg-amber-300" />
            <span>Mặt đất</span>
          </div>
        </div>

        {/* Độ cao h */}
        <div
          ref={heightRef}
          className="absolute top-0 left-0 will-change-transform transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div className="flex items-center gap-1.5 rounded-md border border-blue-700 bg-blue-700/95 px-2.5 py-1 text-xs font-bold text-white shadow-md whitespace-nowrap">
            <span className="inline-block h-1.5 w-1.5 rounded-xs bg-sky-300" />
            <span ref={heightTextRef} className="font-mono tabular-nums">
              Độ cao h
            </span>
          </div>
        </div>
      </div>
    );
  },
);
