import React, { useEffect, useMemo, useRef } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PERIODIC_CATEGORY_LABELS,
  PERIODIC_ELEMENT_BY_Z,
  PeriodicElementData,
  PeriodicFilterKey,
  ROMAN_NUMERALS,
  getElectronShells,
} from '../../phong-lab-3d/bang-tuan-hoan/du-lieu-bang-tuan-hoan';
import {
  drawBohrAtomCanvas,
  drawElementIllustration,
} from '../../phong-lab-3d/bang-tuan-hoan/minh-hoa-bang-tuan-hoan';

export interface PeriodicHoverTooltipState {
  element: PeriodicElementData;
  x: number;
  y: number;
}

export type PeriodicCameraPreset = 'front' | 'iso' | 'workbench';

interface PeriodicTableOverlayProps {
  hoveredTooltip: PeriodicHoverTooltipState | null;
  tooltipRef?: React.RefObject<HTMLDivElement | null>;
  selectedZ: number | null;
  isControlBarOpen: boolean;
  activeCategory: PeriodicFilterKey;
  searchQuery: string;
  onSelectElement: (z: number, focusCam?: boolean) => void;
  onCloseDetail: () => void;
  onToggleControlBar: (open: boolean) => void;
  onCategoryChange: (cat: PeriodicFilterKey) => void;
  onSearchChange: (q: string) => void;
  onCameraPreset: (preset: PeriodicCameraPreset) => void;
}

export const PeriodicTableOverlay: React.FC<PeriodicTableOverlayProps> = React.memo(({
  hoveredTooltip,
  tooltipRef,
  selectedZ,
  isControlBarOpen,
  activeCategory,
  searchQuery,
  onSelectElement,
  onCloseDetail,
  onToggleControlBar,
  onCategoryChange,
  onSearchChange,
  onCameraPreset,
}) => {
  const iconCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bohrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedElement = useMemo(
    () => (selectedZ !== null ? PERIODIC_ELEMENT_BY_Z.get(selectedZ) ?? null : null),
    [selectedZ],
  );

  const electronShells = useMemo(
    () => (selectedElement ? getElectronShells(selectedElement.z) : []),
    [selectedElement],
  );

  // Close detail card on Escape key
  useEffect(() => {
    if (!selectedElement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseDetail();
      } else if (e.key === 'ArrowLeft') {
        onSelectElement(selectedElement.z > 1 ? selectedElement.z - 1 : 118, true);
      } else if (e.key === 'ArrowRight') {
        onSelectElement(selectedElement.z < 118 ? selectedElement.z + 1 : 1, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedElement, onCloseDetail, onSelectElement]);

  // Draw crisp enlarged Canvas2D illustration inside Detail Card
  useEffect(() => {
    if (!selectedElement || !iconCanvasRef.current) return;
    const canvas = iconCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = selectedElement.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawElementIllustration(ctx, selectedElement.z, 80, 80, 68);
  }, [selectedElement]);

  // Run smooth animated Bohr Electron Shell canvas while Detail Card is visible
  useEffect(() => {
    if (!selectedElement || !bohrCanvasRef.current) return;
    const canvas = bohrCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const renderLoop = (now: number) => {
      drawBohrAtomCanvas(
        ctx,
        canvas.width,
        canvas.height,
        electronShells,
        selectedElement.symbol,
        now * 0.001,
      );
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [selectedElement, electronShells]);

  const categoryEntries = useMemo(
    () =>
      Object.entries(PERIODIC_CATEGORY_LABELS) as Array<
        [PeriodicFilterKey, (typeof PERIODIC_CATEGORY_LABELS)[PeriodicFilterKey]]
      >,
    [],
  );

  return (
    <>
      {/* 1. Lightweight Floating Hover Tooltip (follows pointer over 3D tiles) */}
      {hoveredTooltip && (
        <div
          ref={tooltipRef}
          className="pointer-events-none fixed z-40 rounded-xl bg-slate-900/95 border border-slate-700/90 text-white px-3 py-2 text-xs shadow-xl max-w-[235px]"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 245 : 800,
              hoveredTooltip.x + 16,
            )}px, ${Math.max(12, hoveredTooltip.y - 62)}px, 0)`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-extrabold text-sm text-sky-300">
              {hoveredTooltip.element.symbol}
            </span>
            <span className="text-[10px] font-mono text-slate-300">
              #{hoveredTooltip.element.z}
            </span>
          </div>
          <div className="font-semibold text-white leading-tight mt-0.5">
            {hoveredTooltip.element.name}
          </div>
          <div className="text-[11px] text-amber-200/95 mt-0.5 leading-snug">
            {hoveredTooltip.element.use}
          </div>
        </div>
      )}

      {/* 2. Element Detail Card (Right Drawer / Mobile Bottom Sheet) */}
      {selectedElement && (
        <aside
          className="fixed z-40 right-3 top-14 bottom-16 sm:right-5 sm:top-16 sm:bottom-auto sm:max-h-[calc(100vh-120px)] w-[calc(100vw-24px)] sm:w-[365px] rounded-3xl bg-white/95 border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-slate-900"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          {/* Top Header Band */}
          <div className="px-5 pt-4 pb-3 border-b border-slate-200/80 flex items-start justify-between gap-2 bg-slate-50/90">
            <div className="flex items-center gap-3">
              <div
                className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center shadow-inner border border-black/15 shrink-0"
                style={{ backgroundColor: selectedElement.color }}
              >
                <span className="text-[10px] font-bold leading-none text-slate-900/75">
                  {selectedElement.z}
                </span>
                <span className="text-2xl font-extrabold leading-tight text-slate-900">
                  {selectedElement.symbol}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-slate-900 leading-tight truncate">
                  {selectedElement.name}
                </h2>
                <p className="text-xs font-semibold text-[#0c6e9e] mt-0.5">
                  {PERIODIC_CATEGORY_LABELS[selectedElement.cat]?.label} •{' '}
                  {PERIODIC_CATEGORY_LABELS[selectedElement.cat]?.labelVi}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Khối lượng: {selectedElement.mass} u • Nhóm{' '}
                  {ROMAN_NUMERALS[selectedElement.group]} • Chu kỳ{' '}
                  {selectedElement.period}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseDetail}
              className="p-1.5 rounded-xl hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 transition cursor-pointer"
              aria-label="Đóng chi tiết nguyên tố"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
            {/* Enlarged Illustration + Real-World Use */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/80 flex items-center gap-3.5">
              <canvas
                ref={iconCanvasRef}
                width={160}
                height={160}
                className="w-20 h-20 rounded-xl shrink-0 border border-slate-300/70"
              />
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                  Ứng dụng thực tế (In Pictures)
                </div>
                <div className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                  {selectedElement.use}
                </div>
                <div className="text-xs text-slate-600 mt-1 leading-snug">
                  {selectedElement.isSuperheavy
                    ? 'Nguyên tố siêu nặng phóng xạ nhân tạo, chỉ dùng trong nghiên cứu nguyên tử.'
                    : `Ứng dụng tiêu biểu của ${selectedElement.name} (${selectedElement.symbol}) trong đời sống & khoa học.`}
                </div>
              </div>
            </div>

            {/* Animated Bohr Electron Shell Visualizer */}
            <div className="bg-slate-900 rounded-2xl p-3.5 text-white relative overflow-hidden border border-slate-800">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-sky-300">
                  Mô hình Lớp Electron (Bohr)
                </span>
                <span className="text-[10px] font-mono text-slate-300">
                  {electronShells.join(', ')}
                </span>
              </div>
              <div className="flex items-center justify-center">
                <canvas
                  ref={bohrCanvasRef}
                  width={240}
                  height={190}
                  className="w-[220px] h-[175px]"
                />
              </div>
            </div>

            {/* Prev / Next Navigation */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onSelectElement(
                    selectedElement.z > 1 ? selectedElement.z - 1 : 118,
                    true,
                  )
                }
                className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-800 transition active:scale-95 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Nguyên tố trước</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectElement(
                    selectedElement.z < 118 ? selectedElement.z + 1 : 1,
                    true,
                  )
                }
                className="flex-1 py-2 px-3 rounded-xl bg-[#0c6e9e] hover:bg-[#095a82] text-xs font-semibold text-white transition active:scale-95 flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Nguyên tố tiếp</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 3. Collapsible Bottom Control Drawer for the Wall-Mounted Periodic Table */}
      {isControlBarOpen && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-24px)] max-w-[940px] rounded-2xl bg-slate-900/95 border border-slate-700/90 shadow-2xl p-3 sm:p-3.5 space-y-2.5 text-slate-100"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          {/* Row 1: Title + Search + Camera Presets + Collapse */}
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#0c6e9e] flex items-center justify-center text-white shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="leading-tight hidden md:block">
                <div className="text-xs font-bold text-white">
                  Bảng Tuần Hoàn 3D (Tường Phải)
                </div>
                <div className="text-[10px] text-slate-400">
                  Nhấp vào bất kỳ ô nguyên tố nào trên tường để xem chi tiết
                </div>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[180px] max-w-[340px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm ký hiệu, tên, Z, ứng dụng (vd: Au, Batteries, 29)..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Camera Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onCameraPreset('front')}
                className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-[11px] font-semibold text-white transition active:scale-95 flex items-center gap-1 cursor-pointer"
                title="Nhìn chính diện Bảng Tuần Hoàn trên tường phải"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Chính diện</span>
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('iso')}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition active:scale-95 cursor-pointer"
                title="Góc nghiêng 3D nổi khối của 118 ô nguyên tố"
              >
                Góc 3D
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseDetail();
                  onCameraPreset('workbench');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-amber-300 transition active:scale-95 flex items-center gap-1 cursor-pointer"
                title="Quay camera về bàn thí nghiệm trung tâm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Về bàn TN</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleControlBar(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                title="Thu gọn thanh điều khiển Bảng Tuần Hoàn"
                aria-label="Thu gọn"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2: 12 Color-Coded Group Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categoryEntries.map(([key, cfg]) => {
              const isAct = activeCategory === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onCategoryChange(key)}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition active:scale-95 border border-black/15 cursor-pointer"
                  style={{
                    backgroundColor: cfg.color,
                    color: cfg.textDark ? '#0f172a' : '#ffffff',
                    outline: isAct ? '2px solid #38bdf8' : 'none',
                    outlineOffset: '1px',
                    opacity: activeCategory === 'all' || isAct ? 1 : 0.62,
                  }}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle expand pill when detail card is open or filter active while drawer is collapsed */}
      {!isControlBarOpen && (selectedElement || activeCategory !== 'all' || searchQuery) && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => onToggleControlBar(true)}
            className="px-3.5 py-1.5 rounded-full bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-sky-300 shadow-lg flex items-center gap-1.5 cursor-pointer transition"
          >
            <ChevronUp className="w-4 h-4" />
            <span>Bộ lọc &amp; Tìm kiếm Bảng Tuần Hoàn</span>
          </button>
        </div>
      )}
    </>
  );
});
