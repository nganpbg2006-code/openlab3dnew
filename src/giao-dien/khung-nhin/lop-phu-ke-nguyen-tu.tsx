import React, { useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Atom,
  BookOpen,
  Cpu,
  Eye,
  EyeOff,
  Focus,
  Layers,
  X,
} from 'lucide-react';
import {
  SHELF_ATOMIC_MAP,
  SHELF_ATOMIC_MILESTONES,
  type ShelfAtomicModelId,
} from '../../phong-lab-3d/ke-nguyen-tu/du-lieu-nguyen-tu-ke';

export type ShelfAtomicCameraPreset = 'focus' | 'overview' | 'workbench';

export interface ShelfAtomicCalloutDomRefs {
  dot: HTMLDivElement | null;
  box: HTMLDivElement | null;
  line: SVGLineElement | null;
}

interface ShelfAtomicOverlayProps {
  selectedModelId: ShelfAtomicModelId | null;
  showLabels: boolean;
  calloutDomRefs: React.MutableRefObject<
    Record<string, ShelfAtomicCalloutDomRefs>
  >;
  onSelectModel: (id: ShelfAtomicModelId, focusCam?: boolean) => void;
  onToggleLabels: () => void;
  onCameraPreset: (preset: ShelfAtomicCameraPreset) => void;
  onClose: () => void;
}

export const ShelfAtomicOverlay: React.FC<ShelfAtomicOverlayProps> = ({
  selectedModelId,
  showLabels,
  calloutDomRefs,
  onSelectModel,
  onToggleLabels,
  onCameraPreset,
  onClose,
}) => {
  const milestone = useMemo(
    () => (selectedModelId ? SHELF_ATOMIC_MAP[selectedModelId] : null),
    [selectedModelId],
  );

  useEffect(() => {
    if (!milestone) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [milestone, onClose]);

  // Tuyệt đối chỉ hiển thị thông tin và nhãn khi người dùng đã nhấn trực tiếp vào mô hình trên kệ
  if (!milestone) {
    return null;
  }

  return (
    <>
      {/* 1. Nhãn chú thích không gian 3D gắn vào từng bộ phận của mô hình đang chọn */}
      {showLabels && (
        <div
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          aria-hidden="true"
        >
          <svg className="absolute inset-0 w-full h-full overflow-visible">
            {milestone.callouts.map((c) => (
              <line
                key={`${milestone.id}-${c.id}-line`}
                ref={(el) => {
                  if (!calloutDomRefs.current[c.id]) {
                    calloutDomRefs.current[c.id] = {
                      dot: null,
                      box: null,
                      line: null,
                    };
                  }
                  calloutDomRefs.current[c.id].line = el;
                }}
                x1="0"
                y1="0"
                x2="0"
                y2="0"
                stroke={c.color}
                strokeWidth="1.4"
                strokeOpacity="0.88"
                style={{ opacity: 0 }}
              />
            ))}
          </svg>
          {milestone.callouts.map((c) => {
            const isLeft = c.quadrant === 'tl' || c.quadrant === 'bl';
            return (
              <div key={`${milestone.id}-${c.id}`}>
                <div
                  ref={(el) => {
                    if (!calloutDomRefs.current[c.id]) {
                      calloutDomRefs.current[c.id] = {
                        dot: null,
                        box: null,
                        line: null,
                      };
                    }
                    calloutDomRefs.current[c.id].dot = el;
                  }}
                  className="absolute top-0 left-0 w-2.5 h-2.5 rounded-full border border-white/90 shadow"
                  style={{ backgroundColor: c.color, opacity: 0 }}
                />
                <div
                  ref={(el) => {
                    if (!calloutDomRefs.current[c.id]) {
                      calloutDomRefs.current[c.id] = {
                        dot: null,
                        box: null,
                        line: null,
                      };
                    }
                    calloutDomRefs.current[c.id].box = el;
                  }}
                  className={`absolute top-0 left-0 px-2.5 py-1 rounded-md border shadow-lg whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.9)] ${
                    isLeft ? 'text-right' : 'text-left'
                  }`}
                  style={{
                    backgroundColor: 'rgba(8, 15, 29, 0.48)',
                    borderColor: `${c.color}99`,
                    opacity: 0,
                  }}
                >
                  <div className="text-[11px] font-semibold text-slate-50 leading-tight">
                    {c.label}
                  </div>
                  {c.sublabel && (
                    <div className="text-[10px] text-slate-200 leading-tight mt-0.5">
                      {c.sublabel}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. Bảng Thông tin & Nguyên lý hoạt động trong suốt (chỉ hiện khi đã nhấn vào mô hình) */}
      <aside
        aria-label={`Thông tin ${milestone.modelName}`}
        className="fixed z-40 right-3 sm:right-5 top-24 sm:top-24 w-[calc(100vw-24px)] sm:w-[390px] max-h-[calc(100vh-160px)] flex flex-col rounded-2xl border border-white/25 shadow-[0_8px_32px_rgba(2,6,23,0.35)] overflow-hidden text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.88)]"
        style={{ backgroundColor: 'rgba(8, 15, 29, 0.28)' }}
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Thanh màu nhận diện trên cùng */}
        <div
          className="h-1 w-full shrink-0 opacity-90"
          style={{ backgroundColor: milestone.accentHex }}
        />

        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/15 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-slate-950 [text-shadow:none]"
                style={{ backgroundColor: milestone.accentHex }}
              >
                <Atom className="w-3 h-3" />
                {milestone.year}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-950/30 text-sky-200 border border-white/20">
                <Layers className="w-3 h-3" />
                {milestone.tierLabelVi}
              </span>
            </div>
            <h2 className="text-base font-bold text-white leading-snug">
              {milestone.modelName}
            </h2>
            <p className="text-xs text-slate-100 mt-0.5">
              Nhà khoa học:{' '}
              <span className="font-semibold text-amber-300">
                {milestone.scientist}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông tin mô hình nguyên tử"
            title="Đóng (Esc)"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-950/30 hover:bg-white/20 border border-white/20 text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bộ chuyển nhanh 4 mô hình trên kệ */}
        <div className="px-4 py-2.5 border-b border-white/15">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-200/90 mb-1.5">
            Chuyển nhanh mô hình trên kệ
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SHELF_ATOMIC_MILESTONES.map((item) => {
              const active = item.id === milestone.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectModel(item.id, true)}
                  className={`px-2.5 py-1.5 rounded-lg text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-400/20 border-sky-300/80 text-white'
                      : 'bg-slate-950/20 border-white/15 text-slate-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                    <span className="truncate">{item.shortName}</span>
                    <span style={{ color: item.accentHex }}>{item.year}</span>
                  </div>
                  <div className="text-[10px] text-slate-200/85 truncate">
                    {item.modelName.replace(/^Mô hình\s+/i, '')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nội dung cuộn: Nguyên lý hoạt động & Thông tin khoa học */}
        <div className="px-4 py-3.5 overflow-y-auto space-y-3.5 text-xs">
          {/* Nguyên lý hoạt động */}
          <section
            className="rounded-xl border border-sky-300/35 p-3"
            style={{ backgroundColor: 'rgba(12, 74, 110, 0.22)' }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sky-200 mb-1.5">
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>Nguyên lý hoạt động</span>
            </div>
            <p className="text-white leading-relaxed">
              {milestone.operatingPrinciple}
            </p>
          </section>

          {/* Thành tựu & Thông tin khoa học */}
          <section>
            <div className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-1">
              Thành tựu khoa học
            </div>
            <div className="text-sm font-semibold text-white">
              {milestone.achievementTitle}
            </div>
            <p className="text-slate-100 leading-relaxed mt-1">
              {milestone.achievementDetail}
            </p>
          </section>

          {/* Đặc điểm cấu tạo cốt lõi */}
          <section className="pt-2.5 border-t border-white/15">
            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 mb-2">
              Đặc điểm cấu tạo cốt lõi
            </div>
            <ul className="space-y-1.5">
              {milestone.structurePoints.map((pt, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-slate-50 leading-relaxed"
                >
                  <span
                    className="mt-1.5 w-1.5 h-1.5 rounded-sm shrink-0"
                    style={{ backgroundColor: milestone.accentHex }}
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Tham chiếu SGK */}
          <div className="pt-2.5 border-t border-white/15 flex items-center gap-2 text-[11px] text-slate-200">
            <BookOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>{milestone.textbookRef}</span>
          </div>
        </div>

        {/* Chân trang: Nút bật/tắt nhãn 3D và điều khiển góc nhìn */}
        <div className="px-4 py-3 border-t border-white/15 space-y-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLabels}
            aria-pressed={showLabels}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              showLabels
                ? 'bg-sky-400/20 border-sky-300/70 text-white'
                : 'bg-slate-950/20 border-white/20 text-slate-100 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {showLabels ? (
                <Eye className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-slate-300" />
              )}
              <span>Nhãn chú thích cấu tạo 3D</span>
            </span>
            <span className="text-[11px] font-mono-tabular">
              {showLabels ? 'ĐANG BẬT' : 'ĐANG TẮT'}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onCameraPreset('focus')}
              className="flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-sky-500/75 hover:bg-sky-500/90 border border-sky-300/60 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              title="Phóng to cận cảnh mô hình đang xem"
            >
              <Focus className="w-3.5 h-3.5 shrink-0" />
              <span>Cận cảnh</span>
            </button>
            <button
              type="button"
              onClick={() => onCameraPreset('overview')}
              className="flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-slate-950/25 hover:bg-white/15 border border-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              title="Xem toàn cảnh 4 mô hình trên kệ"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Toàn kệ</span>
            </button>
            <button
              type="button"
              onClick={() => onCameraPreset('workbench')}
              className="flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-slate-950/25 hover:bg-white/15 border border-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              title="Quay lại bàn thí nghiệm"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Về Lab</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
