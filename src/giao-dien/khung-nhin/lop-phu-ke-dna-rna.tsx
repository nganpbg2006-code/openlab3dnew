import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Cpu,
  Dna,
  Eye,
  EyeOff,
  Focus,
  Grid3X3,
  Layers,
  RotateCw,
  X,
} from 'lucide-react';
import {
  CODON_TABLE_64,
  PART_DETAILS,
  RNA_CODONS,
  RNA_THREE_TYPES,
  RNA_VS_DNA_COMPARISON,
  SHELF_MOLECULAR_MAP,
  SHELF_MOLECULAR_ORDER,
  type MolecularPartId,
  type ShelfMolecularKind,
} from '../../phong-lab-3d/ke-dna-rna/du-lieu-dna-rna-ke';

export type ShelfMolecularCameraPreset = 'focus' | 'overview' | 'workbench';

interface ShelfDnaRnaOverlayProps {
  selectedKind: ShelfMolecularKind | null;
  selectedPart: MolecularPartId | null;
  selectedCodonIndex: number | null;
  autoRotate: boolean;
  showCodons: boolean;
  onSelectKind: (kind: ShelfMolecularKind, focusCam?: boolean) => void;
  onSelectPart: (partId: MolecularPartId | null) => void;
  onSelectCodon: (codonIndex: number | null) => void;
  onToggleAutoRotate: () => void;
  onToggleCodons: () => void;
  onCameraPreset: (preset: ShelfMolecularCameraPreset) => void;
  onClose: () => void;
}

export const ShelfDnaRnaOverlay: React.FC<ShelfDnaRnaOverlayProps> = ({
  selectedKind,
  selectedPart,
  selectedCodonIndex,
  autoRotate,
  showCodons,
  onSelectKind,
  onSelectPart,
  onSelectCodon,
  onToggleAutoRotate,
  onToggleCodons,
  onCameraPreset,
  onClose,
}) => {
  const [show64Codons, setShow64Codons] = useState(false);

  const milestone = useMemo(
    () => (selectedKind ? SHELF_MOLECULAR_MAP[selectedKind] : null),
    [selectedKind],
  );

  useEffect(() => {
    if (!milestone) {
      setShow64Codons(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [milestone, onClose]);

  // Tuyệt đối chỉ hiển thị thông tin & nguyên lý hoạt động khi người dùng nhấn trực tiếp vào DNA hoặc RNA trên kệ trên
  if (!milestone) {
    return null;
  }

  const partInfo = selectedPart ? PART_DETAILS[selectedPart] : null;
  const codonInfo =
    milestone.id === 'rna' && selectedCodonIndex !== null
      ? RNA_CODONS[selectedCodonIndex] ?? null
      : null;

  return (
    <aside
      aria-label={`Thông tin ${milestone.title}`}
      className="fixed z-40 right-3 sm:right-5 top-24 sm:top-24 w-[calc(100vw-24px)] sm:w-[404px] max-h-[calc(100vh-160px)] flex flex-col rounded-2xl border border-white/25 shadow-[0_8px_32px_rgba(2,6,23,0.35)] overflow-hidden text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.88)]"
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
      <div className="px-4 pt-3.5 pb-3 border-b border-white/15 flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-slate-950 [text-shadow:none]"
              style={{ backgroundColor: milestone.accentHex }}
            >
              <Dna className="w-3 h-3" />
              {milestone.id.toUpperCase()}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-950/30 text-sky-200 border border-white/20">
              <Layers className="w-3 h-3" />
              {milestone.tierLabelVi}
            </span>
          </div>
          <h2 className="text-base font-bold text-white leading-snug">
            {partInfo
              ? partInfo.name
              : codonInfo
                ? `Bộ ba mã sao #${codonInfo.index + 1}: ${codonInfo.triplet}`
                : milestone.title}
          </h2>
          <p className="text-xs text-slate-100 mt-0.5">{milestone.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông tin mô hình DNA/RNA"
          title="Đóng (Esc)"
          className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-950/30 hover:bg-white/20 border border-white/20 text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Bộ chuyển nhanh DNA & RNA trên kệ trên */}
      <div className="px-4 py-2.5 border-b border-white/15 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-200/90">
            Mô hình sinh học trên kệ trên (Tầng 2)
          </span>
          {(partInfo || codonInfo || show64Codons) && (
            <button
              type="button"
              onClick={() => {
                onSelectPart(null);
                onSelectCodon(null);
                setShow64Codons(false);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-200 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Tổng thể &amp; NLHĐ</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SHELF_MOLECULAR_ORDER.map((k) => {
            const item = SHELF_MOLECULAR_MAP[k];
            const active = item.id === milestone.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShow64Codons(false);
                  onSelectKind(item.id, true);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-left border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-400/20 border-sky-300/80 text-white'
                    : 'bg-slate-950/20 border-white/15 text-slate-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <span className="truncate">{item.shortTitle}</span>
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: item.accentHex }}
                  />
                </div>
                <div className="text-[10px] text-slate-200/85 truncate">
                  {item.id === 'dna' ? '2 mạch A–T, G–C' : '1 mạch A–U, G–C'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Nội dung cuộn */}
      <div className="px-4 py-3.5 overflow-y-auto space-y-3.5 text-xs">
        {show64Codons ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wide text-cyan-200">
                Bảng mã di truyền 64 bộ ba (mRNA)
              </div>
              <button
                type="button"
                onClick={() => setShow64Codons(false)}
                className="text-[11px] text-sky-200 hover:text-white cursor-pointer"
              >
                Đóng bảng mã
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {CODON_TABLE_64.map((entry) => {
                const badgeColor =
                  entry.role === 'start'
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                    : entry.role === 'stop'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-slate-950/30 text-slate-100';
                return (
                  <div
                    key={entry.codon}
                    className={`px-1.5 py-1 rounded border text-center ${badgeColor}`}
                    title={`${entry.codon}: ${entry.aminoAcid}`}
                  >
                    <div className="font-mono font-bold text-[11px]">
                      {entry.codon}
                    </div>
                    <div className="text-[9px] text-slate-200 truncate">
                      {entry.shortName}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : partInfo ? (
          /* Chi tiết đơn phân / thành phần khi nhấn trực tiếp trên mô hình 3D */
          <div className="space-y-3">
            <div
              className="flex items-center gap-3 p-3 rounded-xl border border-white/20"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.32)' }}
            >
              <span
                className="w-7 h-7 rounded-md shrink-0 border border-white/30"
                style={{ backgroundColor: partInfo.colorHex }}
              />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-200">
                  {partInfo.categoryLabel}
                </div>
                <div className="font-bold text-white flex items-center gap-2 text-sm">
                  <span>{partInfo.name}</span>
                  <span className="font-mono text-xs text-cyan-200">
                    {partInfo.symbol}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-white font-medium leading-relaxed">
              {partInfo.summary}
            </p>
            <ul className="space-y-1.5 text-slate-100">
              {partInfo.details.map((line, i) => (
                <li key={i} className="flex items-start gap-2 leading-relaxed">
                  <span
                    className="mt-1.5 w-1.5 h-1.5 rounded-sm shrink-0"
                    style={{ backgroundColor: partInfo.colorHex }}
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {partInfo.note && (
              <div
                className="p-2.5 rounded-xl border border-amber-300/40 text-amber-100 text-[11px] leading-relaxed"
                style={{ backgroundColor: 'rgba(120, 53, 15, 0.25)' }}
              >
                {partInfo.note}
              </div>
            )}

            <div className="pt-2.5 border-t border-white/15">
              <div className="text-[11px] font-semibold text-slate-200 mb-1.5">
                Tra cứu nhanh thành phần của {milestone.id.toUpperCase()}:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {milestone.quickParts.map((pid) => {
                  const item = PART_DETAILS[pid];
                  const active = pid === selectedPart;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectPart(pid)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left transition-colors cursor-pointer border ${
                        active
                          ? 'bg-sky-400/25 border-sky-300/80 text-white'
                          : 'bg-slate-950/25 border-white/15 text-slate-100 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : codonInfo ? (
          /* Chi tiết Bộ ba mã sao (Codon) trên mRNA */
          <div className="space-y-3">
            <div
              className="p-3 rounded-xl border border-cyan-300/35 space-y-1.5"
              style={{ backgroundColor: 'rgba(12, 74, 110, 0.24)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-200">
                  Bộ ba trên mạch mRNA (vị trí {codonInfo.index + 1}/5)
                </span>
                <span className="font-mono text-base font-bold text-cyan-200">
                  {codonInfo.triplet}
                </span>
              </div>
              <div className="text-sm font-bold text-white">
                {codonInfo.aminoAcid}
              </div>
              <p className="text-slate-100 leading-relaxed">{codonInfo.note}</p>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-200 mb-1.5">
                Các đơn phân tạo nên bộ ba {codonInfo.triplet}:
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {codonInfo.bases.map((base, idx) => {
                  const pid: MolecularPartId =
                    base === 'A'
                      ? 'adenine'
                      : base === 'U'
                        ? 'uracil'
                        : base === 'G'
                          ? 'guanine'
                          : 'cytosine';
                  const p = PART_DETAILS[pid];
                  return (
                    <button
                      key={`${codonInfo.index}-${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectCodon(null);
                        onSelectPart(pid);
                      }}
                      className="flex flex-col items-center gap-1 p-2 rounded-lg bg-slate-950/30 border border-white/20 hover:border-white/45 transition-colors cursor-pointer"
                    >
                      <span
                        className="w-4 h-4 rounded-sm"
                        style={{ backgroundColor: p.colorHex }}
                      />
                      <span className="font-mono font-bold text-white text-sm">
                        {base}
                      </span>
                      <span className="text-[10px] text-slate-200 truncate w-full text-center">
                        {p.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Tổng thể & Nguyên lý hoạt động */
          <>
            {/* Nguyên lý hoạt động */}
            <section
              className="rounded-xl border border-sky-300/35 p-3"
              style={{
                backgroundColor:
                  milestone.id === 'rna'
                    ? 'rgba(131, 24, 67, 0.22)'
                    : 'rgba(12, 74, 110, 0.22)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sky-200 mb-1.5">
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>Nguyên lý hoạt động</span>
              </div>
              <p className="text-white leading-relaxed">
                {milestone.operatingPrinciple}
              </p>
              <ul className="mt-2 space-y-1.5 pt-2 border-t border-white/15">
                {milestone.principleSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-slate-100 leading-relaxed"
                  >
                    <span
                      className="mt-1.5 w-1.5 h-1.5 rounded-sm shrink-0"
                      style={{ backgroundColor: milestone.accentHex }}
                    />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Cấu tạo chung */}
            <section>
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-1">
                Cấu trúc đại phân tử
              </div>
              <p className="text-slate-100 leading-relaxed">
                {milestone.overviewSummary}
              </p>
            </section>

            {/* Thành phần cấu tạo */}
            <section className="pt-2.5 border-t border-white/15">
              <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 mb-2">
                Thành phần cấu tạo (Bấm trên mô hình 3D hoặc chọn nhanh)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {milestone.quickParts.map((pid) => {
                  const item = PART_DETAILS[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectPart(pid)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/25 border border-white/20 hover:bg-white/15 text-[11px] font-semibold text-white transition-colors cursor-pointer text-left"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Đặc trưng riêng của RNA: 5 Codon minh họa + 3 loại RNA */}
            {milestone.id === 'rna' && (
              <>
                <section className="pt-2.5 border-t border-white/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-pink-200">
                      5 bộ ba mã sao (Codon) trên mô hình
                    </span>
                    <button
                      type="button"
                      onClick={() => setShow64Codons(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-200 hover:text-white cursor-pointer"
                    >
                      <Grid3X3 className="w-3 h-3" />
                      <span>64 Codon</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {RNA_CODONS.map((c) => (
                      <button
                        key={c.index}
                        type="button"
                        onClick={() => onSelectCodon(c.index)}
                        className="px-1.5 py-1.5 rounded-lg bg-slate-950/30 border border-white/20 hover:border-pink-300/80 text-center transition-colors cursor-pointer"
                      >
                        <div className="font-mono font-bold text-[11px] text-white">
                          {c.triplet}
                        </div>
                        <div className="text-[9px] text-slate-200 truncate">
                          {c.role === 'start'
                            ? 'Mở đầu'
                            : c.role === 'stop'
                              ? 'Kết thúc'
                              : c.aminoAcid.split(' ')[0]}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="pt-2.5 border-t border-white/15 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-cyan-200">
                    3 loại RNA chính &amp; chức năng
                  </div>
                  <div className="space-y-1.5">
                    {RNA_THREE_TYPES.map((t, idx) => (
                      <div
                        key={t.code}
                        className="p-2 rounded-lg border border-white/15"
                        style={{ backgroundColor: 'rgba(15, 23, 42, 0.26)' }}
                      >
                        <div className="font-bold text-white">
                          <span className="font-mono text-cyan-200 mr-1">
                            {idx + 1}.
                          </span>
                          {t.code} ({t.name})
                        </div>
                        <p className="text-slate-100 mt-0.5 leading-relaxed">
                          {t.role}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* Bảng so sánh nhanh DNA & RNA */}
            <section className="pt-2.5 border-t border-white/15 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-sky-200">
                So sánh nhanh DNA &amp; RNA
              </div>
              <div className="overflow-hidden rounded-lg border border-white/20">
                <table className="w-full text-left text-[11px] border-collapse">
                  <thead>
                    <tr
                      className="text-slate-100 border-b border-white/15"
                      style={{ backgroundColor: 'rgba(15, 23, 42, 0.42)' }}
                    >
                      <th className="py-1.5 px-2 font-semibold">Đặc điểm</th>
                      <th className="py-1.5 px-2 font-semibold text-sky-200">
                        DNA
                      </th>
                      <th className="py-1.5 px-2 font-semibold text-pink-200">
                        RNA
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {RNA_VS_DNA_COMPARISON.map((row) => (
                      <tr key={row.criterion}>
                        <td className="py-1.5 px-2 text-slate-200 font-medium">
                          {row.criterion}
                        </td>
                        <td className="py-1.5 px-2 text-slate-100">{row.dna}</td>
                        <td className="py-1.5 px-2 text-slate-100">{row.rna}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Tham chiếu SGK */}
            <div className="pt-2.5 border-t border-white/15 flex items-center gap-2 text-[11px] text-slate-100">
              <BookOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>{milestone.textbookRef}</span>
            </div>
          </>
        )}
      </div>

      {/* Chân trang: Điều khiển xoay, Codon & Góc nhìn camera */}
      <div className="px-4 py-3 border-t border-white/15 space-y-2 shrink-0">
        <div
          className={`grid gap-1.5 ${
            milestone.id === 'rna' ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <button
            type="button"
            onClick={onToggleAutoRotate}
            aria-pressed={autoRotate}
            className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-sky-400/20 border-sky-300/70 text-white'
                : 'bg-slate-950/20 border-white/20 text-slate-100 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Tự xoay</span>
            </span>
            <span className="font-mono text-[10px]">
              {autoRotate ? 'BẬT' : 'TẮT'}
            </span>
          </button>

          {milestone.id === 'rna' && (
            <button
              type="button"
              onClick={onToggleCodons}
              aria-pressed={showCodons}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                showCodons
                  ? 'bg-pink-400/20 border-pink-300/70 text-white'
                  : 'bg-slate-950/20 border-white/20 text-slate-100 hover:bg-white/10'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {showCodons ? (
                  <Eye className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
                <span>5 Codon</span>
              </span>
              <span className="font-mono text-[10px]">
                {showCodons ? 'HIỆN' : 'ẨN'}
              </span>
            </button>
          )}
        </div>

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
            title="Xem toàn cảnh DNA & RNA trên kệ trên (Tầng 2)"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Kệ trên</span>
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
  );
};
