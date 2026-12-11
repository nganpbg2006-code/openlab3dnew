import React, { useEffect, useState, FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Dna,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CODON_MAP,
  CodonEntry,
  CodonFilterMode,
  Nucleotide,
  NUCLEOTIDE_COLORS,
  NUCLEOTIDES,
} from '../../phong-lab-3d/ma-di-truyen/du-lieu-codon';

export interface CodonHoverTooltipState {
  entry: CodonEntry;
  x: number;
  y: number;
}

export type CodonCameraPreset = 'front' | 'iso' | 'workbench';

interface CodonWallOverlayProps {
  hoveredTooltip: CodonHoverTooltipState | null;
  tooltipRef?: React.Ref<HTMLDivElement>;
  selectedCodon: string | null;
  isControlBarOpen: boolean;
  filterMode: CodonFilterMode;
  soundEnabled: boolean;
  onSelectCodon: (codon: string, focusCam?: boolean) => void;
  onCloseDetail: () => void;
  onToggleControlBar: (open: boolean) => void;
  onChangeFilter: (mode: CodonFilterMode) => void;
  onCameraPreset: (preset: CodonCameraPreset) => void;
  onToggleSound: () => void;
}

const FILTER_OPTIONS: Array<{
  id: CodonFilterMode;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tất cả (64)', shortLabel: 'Tất cả (64)' },
  { id: 'start', label: 'Mã mở đầu (1)', shortLabel: 'Mở đầu (1)' },
  { id: 'stop', label: 'Mã kết thúc (3)', shortLabel: 'Kết thúc (3)' },
];

export const CodonWallOverlay: React.FC<CodonWallOverlayProps> = ({
  hoveredTooltip,
  tooltipRef,
  selectedCodon,
  isControlBarOpen,
  filterMode,
  soundEnabled,
  onSelectCodon,
  onCloseDetail,
  onToggleControlBar,
  onChangeFilter,
  onCameraPreset,
  onToggleSound,
}) => {
  const entry = selectedCodon ? CODON_MAP[selectedCodon] ?? null : null;
  const activeBarCodon = selectedCodon ?? 'AUG';
  const [query, setQuery] = useState(activeBarCodon);

  useEffect(() => {
    setQuery(activeBarCodon);
  }, [activeBarCodon]);

  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onCloseDetail]);

  const bases = activeBarCodon.split('') as [Nucleotide, Nucleotide, Nucleotide];

  const handleCycleBase = (pos: 0 | 1 | 2) => {
    const currentIdx = NUCLEOTIDES.indexOf(bases[pos]);
    const nextBase = NUCLEOTIDES[(currentIdx + 1) % NUCLEOTIDES.length];
    const nextBases: [Nucleotide, Nucleotide, Nucleotide] = [...bases];
    nextBases[pos] = nextBase;
    const nextCodon = nextBases.join('');
    if (CODON_MAP[nextCodon]) {
      onSelectCodon(nextCodon, true);
    }
  };

  const handleInputChange = (raw: string) => {
    const cleaned = raw
      .toUpperCase()
      .replace(/T/g, 'U')
      .replace(/[^UCAG]/g, '')
      .slice(0, 3);
    setQuery(cleaned);
    if (cleaned.length === 3 && CODON_MAP[cleaned]) {
      onSelectCodon(cleaned, true);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.length === 3 && CODON_MAP[query]) {
      onSelectCodon(query, true);
    }
  };

  const roleLabel = entry
    ? entry.role === 'start'
      ? 'Mã mở đầu (Start)'
      : entry.role === 'stop'
        ? 'Mã kết thúc (Stop)'
        : 'Mã hóa amino acid'
    : '';
  const roleAccent = entry
    ? entry.role === 'start'
      ? '#581C87'
      : entry.role === 'stop'
        ? '#C2410C'
        : '#1E6B4D'
    : '#1E6B4D';

  return (
    <>
      {/* 1. Lightweight Floating Hover Tooltip over 3D Keycaps */}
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
            )}px, ${Math.max(12, hoveredTooltip.y - 66)}px, 0)`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono font-extrabold text-sm text-emerald-300">
              {hoveredTooltip.entry.codon}
            </span>
            <span className="text-[10px] font-mono text-slate-300">
              {hoveredTooltip.entry.role === 'stop'
                ? 'Stop'
                : `${hoveredTooltip.entry.aminoAcidCode3} (${hoveredTooltip.entry.aminoAcidCode1})`}
            </span>
          </div>
          <div className="font-semibold text-white leading-tight mt-0.5">
            {hoveredTooltip.entry.aminoAcidName}
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            Nu1: {hoveredTooltip.entry.first} · Nu2: {hoveredTooltip.entry.second} · Nu3:{' '}
            {hoveredTooltip.entry.third}
          </div>
        </div>
      )}

      {/* 2. Codon Detail Drawer (Right Side Panel) */}
      {entry && (
        <aside
          aria-label="Thông tin chi tiết Codon"
          className="fixed z-40 right-3 top-14 bottom-16 sm:right-5 sm:top-16 sm:bottom-auto sm:max-h-[calc(100vh-135px)] w-[min(336px,calc(100vw-24px))] rounded-2xl bg-white/95 border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-slate-900"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200/80">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-8 rounded-sm shrink-0"
                style={{ backgroundColor: roleAccent }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                    {entry.codon}
                  </span>
                  <span className="text-sm font-semibold text-slate-700 truncate">
                    {entry.role === 'stop'
                      ? 'Stop'
                      : `${entry.aminoAcidCode3} · ${entry.aminoAcidName}`}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {roleLabel}
                  {hoveredTooltip && hoveredTooltip.entry.codon !== entry.codon
                    ? ` · Đang trỏ: ${hoveredTooltip.entry.codon}`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseDetail}
              aria-label="Đóng thẻ thông tin Codon"
              className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 pb-4 pt-2.5 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Tọa độ tra bảng</span>
              <div className="flex items-center gap-2 font-mono font-semibold tabular-nums">
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block w-2 h-2 rounded-xs"
                    style={{ backgroundColor: NUCLEOTIDE_COLORS[entry.first].hex }}
                  />
                  Nu1: {entry.first}
                </span>
                <span className="text-slate-300">/</span>
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block w-2 h-2 rounded-xs"
                    style={{ backgroundColor: NUCLEOTIDE_COLORS[entry.second].hex }}
                  />
                  Nu2: {entry.second}
                </span>
                <span className="text-slate-300">/</span>
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block w-2 h-2 rounded-xs"
                    style={{ backgroundColor: NUCLEOTIDE_COLORS[entry.third].hex }}
                  />
                  Nu3: {entry.third}
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200 text-xs">
              <div className="flex items-center justify-between py-2 gap-2">
                <span className="text-slate-500 whitespace-nowrap">Codon mARN (5&apos; → 3&apos;)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {entry.mrnaFormatted}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 gap-2">
                <span className="text-slate-500 whitespace-nowrap">Đối mã tARN (3&apos; → 5&apos;)</span>
                <span
                  className={`font-mono font-semibold tabular-nums text-right ${
                    entry.anticodon ? 'text-teal-700' : 'text-orange-700'
                  }`}
                >
                  {entry.anticodonFormatted}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 gap-2">
                <span className="text-slate-500 whitespace-nowrap">Mạch khuôn ADN (3&apos; → 5&apos;)</span>
                <span className="font-mono font-semibold text-indigo-700 tabular-nums whitespace-nowrap">
                  {entry.dnaTemplateFormatted}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Amino acid mã hóa
              </div>
              <div className="text-sm font-semibold text-slate-900 leading-snug">
                {entry.role === 'stop'
                  ? 'Mã kết thúc (Không mã hóa amino acid)'
                  : `${entry.aminoAcidName} (${entry.aminoAcidCode3} / ${entry.aminoAcidCode1})`}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {entry.propertyGroup}
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700">
                  {entry.role === 'stop'
                    ? 'Bộ 3 mã kết thúc'
                    : `Tính thoái hóa (${entry.synonyms.length} bộ ba)`}
                </span>
                {entry.synonyms.length > 1 && (
                  <span className="text-[11px] text-slate-500">
                    Đang sáng liên kết trên bảng
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {entry.roleSummary}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {entry.synonyms.map((syn) => {
                  const isActive = syn === entry.codon;
                  return (
                    <button
                      key={syn}
                      type="button"
                      onClick={() => onSelectCodon(syn, true)}
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-950'
                      }`}
                    >
                      {syn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* 3. Codon Wall Control Dock (active when user focuses Codon wall or toggles dock) */}
      {isControlBarOpen && (
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[calc(100vw-16px)]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl bg-slate-950/95 border border-slate-700/90 shadow-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-white">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300 pr-1">
              <Dna className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Bảng Mã Di Truyền</span>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-1.5 shrink-0"
              aria-label="Tra nhanh 3 nucleotide"
            >
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => handleInputChange(e.target.value)}
                  maxLength={3}
                  aria-label="Nhập mã bộ ba U, C, A, G"
                  placeholder="AUG"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-[70px] h-8 pl-7 pr-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs font-bold tracking-widest text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 uppercase"
                />
              </div>

              <div className="flex items-center gap-1" role="group" aria-label="Chọn từng nucleotide">
                {([0, 1, 2] as const).map((pos) => {
                  const base = bases[pos];
                  const col = NUCLEOTIDE_COLORS[base];
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => handleCycleBase(pos)}
                      title={`Vị trí Nu ${pos + 1}: ${base} (${col.fullName}) — Bấm để đổi U/C/A/G`}
                      style={{ backgroundColor: col.hex }}
                      className="w-7 h-8 rounded-lg font-mono text-xs font-extrabold text-white hover:brightness-110 active:scale-95 transition-transform cursor-pointer flex items-center justify-center"
                    >
                      {base}
                    </button>
                  );
                })}
              </div>
            </form>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
              {FILTER_OPTIONS.map((opt) => {
                const active = filterMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? opt.id === 'start'
                          ? 'bg-[#6B21A8] text-white'
                          : opt.id === 'stop'
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="hidden md:inline">{opt.label}</span>
                    <span className="md:hidden">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onCameraPreset('front')}
                className="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                title="Góc nhìn chính diện Bảng Mã Di Truyền"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Chính diện</span>
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('workbench')}
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Về bàn TN
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                title={soundEnabled ? 'Tắt âm thanh phím bấm' : 'Bật âm thanh phím bấm'}
                className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => onToggleControlBar(false)}
                title="Thu gọn thanh Bảng Mã Di Truyền"
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                {isControlBarOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
