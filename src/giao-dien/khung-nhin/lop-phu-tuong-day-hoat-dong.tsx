import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, ChevronDown, FlaskConical, RotateCcw } from 'lucide-react';
import {
  ACTIVITY_GROUPS,
  type ActivityGroupId,
  REACTIVITY_ELEMENTS,
} from '../../phong-lab-3d/day-hoat-dong/du-lieu-day-hoat-dong';
import { type BoardHitRegion } from '../../phong-lab-3d/day-hoat-dong/van-day-hoat-dong';
import { ReactivityElementInfoCard } from './the-thong-tin-day-hoat-dong';

export interface ReactivityHoverTooltipState {
  region: BoardHitRegion;
  x: number;
  y: number;
}

export type ReactivityCameraPreset = 'front' | 'iso' | 'workbench';

interface ReactivityWallOverlayProps {
  hoveredTooltip: ReactivityHoverTooltipState | null;
  tooltipRef?: React.RefObject<HTMLDivElement | null>;
  selectedElementId: string | null;
  activeGroupId: Exclude<ActivityGroupId, 'reference'> | null;
  isControlBarOpen: boolean;
  onSelectElement: (elementId: string, focusCam?: boolean) => void;
  onCloseDetail: () => void;
  onToggleGroup: (
    groupId: Exclude<ActivityGroupId, 'reference'> | null,
  ) => void;
  onToggleControlBar: (open: boolean) => void;
  onCameraPreset: (preset: ReactivityCameraPreset) => void;
}

export const ReactivityWallOverlay: React.FC<ReactivityWallOverlayProps> = React.memo(({
  hoveredTooltip,
  tooltipRef,
  selectedElementId,
  activeGroupId,
  isControlBarOpen,
  onSelectElement,
  onCloseDetail,
  onToggleGroup,
  onToggleControlBar,
  onCameraPreset,
}) => {
  const selectedElement = useMemo(
    () =>
      selectedElementId
        ? REACTIVITY_ELEMENTS.find((el) => el.id === selectedElementId) ?? null
        : null,
    [selectedElementId],
  );

  const hoveredElement = useMemo(() => {
    if (hoveredTooltip?.region.kind !== 'element') return null;
    return (
      REACTIVITY_ELEMENTS.find((el) => el.id === hoveredTooltip.region.id) ??
      null
    );
  }, [hoveredTooltip]);

  const hoveredGroup = useMemo(() => {
    if (hoveredTooltip?.region.kind !== 'group') return null;
    return (
      ACTIVITY_GROUPS.find((g) => g.id === hoveredTooltip.region.id) ?? null
    );
  }, [hoveredTooltip]);

  useEffect(() => {
    if (!selectedElement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedElement, onCloseDetail]);

  const tooltipLeft =
    hoveredTooltip && typeof window !== 'undefined'
      ? Math.min(hoveredTooltip.x + 14, window.innerWidth - 262)
      : (hoveredTooltip?.x ?? 0) + 14;
  const tooltipTop =
    hoveredTooltip && typeof window !== 'undefined'
      ? Math.min(hoveredTooltip.y + 20, window.innerHeight - 120)
      : (hoveredTooltip?.y ?? 0) + 20;

  return (
    <>
      {/* 1. Hover Tooltip for Elements & Activity Groups */}
      {hoveredTooltip && hoveredElement && (
        <div
          ref={tooltipRef}
          role="tooltip"
          className="pointer-events-none fixed z-40 w-[240px] rounded-xl border border-white/20 bg-slate-950/95 px-3.5 py-2.5 shadow-2xl"
          style={{ left: 0, top: 0, transform: `translate3d(${tooltipLeft}px, ${tooltipTop}px, 0)` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold text-white shrink-0"
                style={{ backgroundColor: hoveredElement.colorHex }}
              >
                {hoveredElement.symbol}
              </span>
              <div>
                <div className="text-xs font-bold text-white leading-tight">
                  {hoveredElement.viName}
                </div>
                <div className="text-[11px] text-slate-400 leading-tight">
                  {hoveredElement.iupacName}
                </div>
              </div>
            </div>
            <span className="font-mono-tabular text-[11px] font-semibold text-slate-300">
              M={hoveredElement.atomicMass}
            </span>
          </div>
          <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px]">
            <span
              className="font-semibold"
              style={{ color: hoveredElement.gradientTopHex }}
            >
              {hoveredElement.groupLabel}
            </span>
            <span className="text-slate-400">Nhấp xem chi tiết</span>
          </div>
        </div>
      )}

      {hoveredTooltip && !hoveredElement && hoveredGroup && (
        <div
          ref={tooltipRef}
          role="tooltip"
          className="pointer-events-none fixed z-40 w-[248px] rounded-xl border border-white/20 bg-slate-950/95 px-3.5 py-2.5 shadow-2xl"
          style={{ left: 0, top: 0, transform: `translate3d(${tooltipLeft}px, ${tooltipTop}px, 0)` }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: hoveredGroup.accentHex }}
            />
            <span className="text-xs font-bold text-white">
              {hoveredGroup.title}
            </span>
          </div>
          <div className="mt-1 font-mono-tabular text-[11px] text-slate-300">
            {hoveredGroup.memberIds.join(' · ')}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Nhấp để làm nổi bật nhóm kim loại này
          </div>
        </div>
      )}

      {/* 2. Right-Side Chemical Info Card */}
      {selectedElement && (
        <ReactivityElementInfoCard
          element={selectedElement}
          onClose={onCloseDetail}
        />
      )}

      {/* 3. Reactivity Series Wall Control Dock */}
      {isControlBarOpen && (
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[calc(100vw-16px)]"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl bg-slate-950/95 border border-slate-700/90 shadow-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-white">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 pr-1">
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Dãy Hoạt Động Hóa Học</span>
            </div>

            {/* Group Highlight Filter Bar */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => onToggleGroup(null)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeGroupId === null
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Tất cả (12)
              </button>
              {ACTIVITY_GROUPS.map((group) => {
                const isActive = activeGroupId === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onToggleGroup(isActive ? null : group.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-slate-700 text-white ring-1 ring-white/25'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: group.accentHex }}
                    />
                    <span>{group.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Metal Selector */}
            <div className="hidden xl:flex items-center gap-0.5 p-1 rounded-lg bg-slate-900 border border-slate-800">
              {REACTIVITY_ELEMENTS.map((el) => {
                const isSelected = selectedElementId === el.id;
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => onSelectElement(el.id, false)}
                    className={`px-1.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                    style={
                      isSelected
                        ? { backgroundColor: el.gradientTopHex }
                        : undefined
                    }
                    title={`${el.viName} (${el.symbol})`}
                  >
                    {el.symbol}
                  </button>
                );
              })}
            </div>

            {/* Camera Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onCameraPreset('front')}
                className="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                title="Góc nhìn chính diện Bảng Dãy Hoạt Động trên tường sau"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Chính diện</span>
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('iso')}
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
                title="Góc nhìn nghiêng 3D"
              >
                Góc 3D
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('workbench')}
                className="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                <span>Quay lại Lab</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleControlBar(false)}
                title="Thu gọn thanh Bảng Dãy Hoạt Động"
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
