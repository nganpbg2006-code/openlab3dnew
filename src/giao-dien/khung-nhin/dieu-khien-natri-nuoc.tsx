import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Droplets,
  FlaskConical,
  Info,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Wind,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  computePostReactionPh,
  formatGrams,
  formatMl,
  formatPhApprox,
  solveStoichiometry,
} from '../../phong-lab-3d/hoa-chat/dinh-luong';
import {
  NA_H2O_BASIN_WATER_ML,
  NA_H2O_BLOCK_LENGTH_MM,
  NA_H2O_DISH_WATER_ML,
  NA_H2O_PP_DROPS_MAX,
  NA_H2O_PP_DROPS_MIN,
  NA_H2O_COOL_TARGET_SEC,
  NA_H2O_REFERENCE_MASSES_G,
  NA_H2O_SAFETY_NOTE_VI,
  NA_H2O_STEPS,
  NA_H2O_VISUAL_LEVEL_LABEL,
  cutMassG,
  cutPositionForMassG,
  initialNaH2OState,
  massDangerLevel,
  naH2OPpeOn,
  naH2OStateFromInstance,
  needsLargePieceConfirm,
  selectedPiece,
  selectedWeighedMassG,
  visualLevelForMass,
  waterReady,
  type NaH2OAction,
  type NaH2OMode,
  type NaH2OState,
} from '../../phong-lab-3d/natri-nuoc/dong-co';

/**
 * Bảng điều khiển thí nghiệm Natri tác dụng với nước
 * (2Na + 2H₂O → 2NaOH + H₂↑) trong device sheet của viewport (chỉ đọc
 * instanceState + gọi callback — KHÔNG tự ghi instanceState, để việc chạy
 * máy trạng thái do LabViewport3D quản qua naH2OReduce).
 *
 * Trạng thái sống trên instance của ĐĨA PETRI (đĩa vừa đựng mẩu natri khô
 * để cắt, vừa là đĩa phản ứng ở chế độ B) — panel mở từ chậu thủy tinh,
 * đĩa Petri hoặc lọ phenolphthalein đều đọc chung trạng thái đó.
 *
 * Các dạng:
 *  - Chậu thủy tinh (glass-basin): toàn bộ quy trình 8 bước, chế độ A.
 *  - Đĩa Petri (petri-dish): toàn bộ quy trình 8 bước, chế độ B + cắt natri.
 *  - Lọ phenolphthalein (phenolphthalein-bottle): nguyên lý chỉ thị + bước dùng.
 *  - Dụng cụ (tool): giải thích nguyên lý hoạt động thật + bước nào dùng.
 *
 * KHÔNG có bảng nhập số gam, KHÔNG có nút chọn cỡ mẩu có sẵn: lượng
 * natri lấy từ VỊ TRÍ CẮT (thanh cắt nhấn-giữ-kéo) rồi CÂN trên cân điện
 * tử — khối lượng cân được là lượng sẽ dùng (Tran quyết 19:24 +07).
 */

export type NaH2OControlsKind =
  | 'glass-basin'
  | 'petri-dish'
  | 'phenolphthalein-bottle'
  | 'tool';

export interface NaH2OControlsProps {
  instance: SceneInstance;
  kind: NaH2OControlsKind;
  /** Tên + nguyên lý hoạt động của dụng cụ (kind === 'tool'). */
  toolTitle?: string;
  toolInfo?: string;
  /** Đĩa Petri đang làm thí nghiệm (null = chưa đặt lên bàn). */
  dishInstance: SceneInstance | null;
  /** Chậu thủy tinh trên bàn (null = chưa đặt). */
  basinInstance: SceneInstance | null;
  /** Lọ natri trên bàn (null = chưa đặt). */
  sodiumInstance: SceneInstance | null;
  /** Có đèn cồn nào trên bàn đang cháy không. */
  litLampOnBench: boolean;
  /** Có đủ dao cắt natri + kẹp gắp dài trên bàn để lấy/cắt natri không. */
  toolsReady: boolean;
  /** Có cân điện tử trên bàn không. */
  balanceReady: boolean;
  /** Có bình tia trên bàn không (để thêm nước vào đĩa Petri). */
  washBottleReady: boolean;
  /** Có lọ phenolphthalein trên bàn không. */
  ppBottleReady: boolean;
  /** Có chậu thủy tinh trên bàn không. */
  basinReady: boolean;
  /** Có đĩa Petri trên bàn không. */
  dishReady: boolean;
  /** Chạy một hành động của máy trạng thái trên đĩa Petri. */
  onAction: (action: NaH2OAction) => void;
  /** Đặt các dụng cụ còn thiếu (chậu, đĩa, dao, kẹp, cân, bình tia, lọ pp) lên bàn. */
  onEnsureTools: () => void;
  /** Đặt thêm 1 dụng cụ từ catalog cạnh đĩa Petri. */
  onSpawnEquipment: (assetId: string) => void;
  onReset: () => void;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_DANGER =
  'w-full rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_AMBER =
  'w-full rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40';

/* ------------------------------------------------------------------ */
/* Thanh cắt natri — nhấn giữ dao và kéo qua khối natri (Tran 19:24)   */
/* ------------------------------------------------------------------ */

/**
 * Thanh cắt: học sinh NHẤN GIỮ trên thanh rồi KÉO — vị trí thả quyết
 * định vị trí cắt trên thỏi natri (tính từ đầu thỏi), từ đó tính khối
 * lượng mẩu. Không có ô nhập số gam, không có nút chọn cỡ có sẵn; các
 * vạch tham chiếu (~0,2 / ~0,5 / ~1,0 / 2,0 g) chỉ là chú thích trên
 * thước để học sinh nhắm cắt.
 */
function CutStrip({
  blockRemainingMm,
  disabled,
  onCut,
}: {
  blockRemainingMm: number;
  disabled: boolean;
  onCut: (cutPositionMm: number) => void;
}): React.ReactElement {
  const stripRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [previewMm, setPreviewMm] = useState<number | null>(null);

  const mmFromClientX = (clientX: number): number => {
    const el = stripRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return frac * blockRemainingMm;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPreviewMm(mmFromClientX(e.clientX));
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled) return;
    setPreviewMm(mmFromClientX(e.clientX));
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled) return;
    draggingRef.current = false;
    const mm = mmFromClientX(e.clientX);
    setPreviewMm(null);
    if (mm >= 0.5) onCut(mm);
  };

  const previewMass = previewMm !== null ? cutMassG(previewMm) : null;
  return (
    <div>
      <p className="text-xs font-semibold text-slate-200">
        Nhấn giữ dao và kéo qua khối natri để cắt — vị trí cắt quyết định
        kích thước mẩu:
      </p>
      <div
        ref={stripRef}
        role="slider"
        aria-label="Thanh cắt natri: nhấn giữ và kéo để chọn vị trí cắt"
        aria-valuemin={0}
        aria-valuemax={Math.round(blockRemainingMm)}
        aria-valuenow={previewMm !== null ? Math.round(previewMm * 10) / 10 : undefined}
        className={`relative mt-2 h-14 touch-none select-none rounded-lg border ${
          disabled
            ? 'cursor-not-allowed border-slate-600 bg-slate-800/40 opacity-50'
            : 'cursor-crosshair border-slate-400/60 bg-slate-700/50'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          draggingRef.current = false;
          setPreviewMm(null);
        }}
      >
        {/* Thỏi natri còn lại (xám xỉn) + vạch chia mm. */}
        <div className="absolute inset-y-3 left-2 right-2 rounded bg-slate-500/80" />
        {Array.from({ length: 9 }, (_, i) => (
          <div
            key={i}
            className="absolute top-2 h-10 w-px bg-slate-300/50"
            style={{ left: `${8 + (i / 8) * 84}%` }}
          />
        ))}
        {/* Vạch tham chiếu các cỡ mẩu (chỉ là chú thích, không phải nút bấm). */}
        {NA_H2O_REFERENCE_MASSES_G.map((m) => {
          const posMm = cutPositionForMassG(m);
          if (posMm > blockRemainingMm) return null;
          const leftPct = 8 + (posMm / blockRemainingMm) * 84;
          return (
            <div
              key={m}
              className="absolute top-0 flex h-full flex-col items-center"
              style={{ left: `${leftPct}%` }}
            >
              <span className="whitespace-nowrap text-[9px] font-bold text-amber-200">
                ~{m.toString().replace('.', ',')} g
              </span>
              <div className="h-full w-px bg-amber-300/80" />
            </div>
          );
        })}
        {/* Vị trí dao đang kéo tới. */}
        {previewMm !== null && (
          <div
            className="absolute top-0 h-full w-1 -translate-x-1/2 rounded bg-red-400"
            style={{
              left: `${8 + (previewMm / blockRemainingMm) * 84}%`,
            }}
          >
            <span className="absolute -top-0 left-1 whitespace-nowrap rounded bg-red-500 px-1 text-[9px] font-bold text-white">
              Dao
            </span>
          </div>
        )}
      </div>
      {/* Chú thích cắt: tách dòng "thỏi còn lại" khỏi các mốc khối lượng
          mẫu và xếp 4 mốc thành chip tự xuống dòng (flex-wrap) — đoạn văn
          dài một dòng cũ bị cắt ngang ở mép phải panel ("…16 mm →" rồi
          hết, lỗi Preview 03/12). */}
      <p className="mt-1 break-words text-[11px] text-slate-400">
        Thỏi còn lại {blockRemainingMm.toFixed(0)} mm / {NA_H2O_BLOCK_LENGTH_MM} mm
        (~{(blockRemainingMm * 0.0625).toFixed(2).replace('.', ',')} g).
      </p>
      <div className="mt-1 flex flex-wrap gap-1">
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
          3,2 mm → ~0,2 g
        </span>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
          8 mm → ~0,5 g (chuẩn, cỡ hạt đậu)
        </span>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
          16 mm → ~1,0 g
        </span>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
          32 mm → 2,0 g
        </span>
      </div>
      {previewMass !== null && (
        <p className="mt-1 break-words rounded bg-sky-500/15 px-2 py-1 text-xs font-bold text-sky-200">
          Đang cắt ở {previewMm !== null ? previewMm.toFixed(1).replace('.', ',') : ''} mm
          → ước tính ~{previewMass.toFixed(2).replace('.', ',')} g. Thả chuột
          để cắt xong mẩu này.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Thẻ kết quả định lượng R19 (tính trực tiếp bằng engine chung)       */
/* ------------------------------------------------------------------ */

function ResultCard({ state }: { state: NaH2OState }): React.ReactElement | null {
  const massG = state.droppedMassG;
  if (massG === null) return null;
  const waterMl =
    state.sodiumInVessel === 'dish' ? NA_H2O_DISH_WATER_ML : NA_H2O_BASIN_WATER_ML;
  const sol = solveStoichiometry('na-h2o', [
    { speciesId: 'na', amount: massG, unit: 'g' },
    { speciesId: 'h2o', amount: waterMl, unit: 'mL' },
  ]);
  const ph = computePostReactionPh(sol, waterMl);
  // Nước đã phản ứng hết (nước là chất giới hạn và hết hoàn toàn) thì
  // KHÔNG hiển thị pH dung dịch (tránh kẹp pH về 14 một cách vô nghĩa).
  const waterLeftMl = (sol.excess['h2o']?.moles ?? 0) * 18;
  const waterGone = waterLeftMl <= 0.01 && (sol.inputMoles['h2o'] ?? 0) > 0;
  const h2 = sol.products['h2'];
  const naoh = sol.products['naoh'];
  const naExcess = sol.excess['na'];
  const level = visualLevelForMass(massG);
  return (
    <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-3 py-2">
      <p className="text-xs font-black text-emerald-200">
        🧪 Kết quả định lượng — 2Na + 2H₂O → 2NaOH + H₂↑
      </p>
      <p className="mt-1 text-xs leading-relaxed text-emerald-100/90">
        Mẩu natri {formatGrams(massG)} trong{' '}
        {state.sodiumInVessel === 'dish' ? 'đĩa Petri ~20 mL' : 'chậu 500 mL'} nước
        — {NA_H2O_VISUAL_LEVEL_LABEL[level]}.
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-emerald-100/90">
        <li>
          Khí H₂ sinh ra: <b>{h2?.ml !== undefined ? formatMl(h2.ml) : '—'}</b>
        </li>
        <li>
          NaOH tạo thành: <b>{naoh ? formatGrams(naoh.grams) : '—'}</b>
        </li>
        <li>
          Chất hết:{' '}
          <b>
            {sol.limitingId === 'na'
              ? 'Natri (nước dư)'
              : sol.limitingId === 'h2o'
                ? 'Nước (natri dư — nguy hiểm: gặp thêm nước sẽ phản ứng tiếp)'
                : '—'}
          </b>
          {naExcess ? ` — natri dư ${formatGrams(naExcess.grams)}` : ''}
        </li>
        <li>
          pH dung dịch (ước tính, 25 °C, dung dịch lý tưởng):{' '}
          {waterGone ? (
            <b>Không còn dung dịch để đo pH (nước đã phản ứng hết)</b>
          ) : (
            <b>
              pH ≈ {formatPhApprox(ph.phDisplay)} — quỳ đỏ → xanh, quỳ xanh giữ
              nguyên xanh; giấy pH ở pH 13–14 chỉ đọc gần đúng
            </b>
          )}
        </li>
      </ul>
      <p className="mt-1 text-[11px] leading-relaxed text-emerald-200/70">
        pH là ước tính theo mô hình đơn giản (làm tròn 1 chữ số thập phân),
        không phải giá trị đo chính xác. Nhiệt độ nước ấm lên tính với giả
        thiết toàn bộ nhiệt ở lại trong nước — thực tế thấp hơn do thất thoát
        nhiệt ra không khí.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Thẻ cảnh báo toàn màn hình — mẩu natri ≥ 2 g (mục 3.1)              */
/* ------------------------------------------------------------------ */

export function LargePieceWarningCard({
  massG,
  onConfirm,
  onCancel,
}: {
  massG: number;
  onConfirm: () => void;
  onCancel: () => void;
}): React.ReactElement {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-3xl border-4 border-red-500 bg-red-950/95 px-6 py-6 shadow-2xl">
        <p className="text-center text-2xl font-black text-red-100">
          ⛔ CẢNH BÁO: Mẩu natri RẤT TO ({massG.toFixed(2).replace('.', ',')} g)
        </p>
        <p className="mt-3 text-sm leading-relaxed text-red-200">
          Mẩu natri to gây lửa lớn, khói dày, nước đục, nguy cơ nổ nhỏ do khí
          H₂ cháy nhanh, dung dịch kiềm nóng bắn ra ngoài. Tác giả video dặn:
          làm lượng ít cỡ hạt đậu xanh là an toàn nhất. Phản ứng này CHỈ giáo
          viên được làm demo với đầy đủ bảo hộ — học sinh tuyệt đối không tự
          làm ở nhà.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-red-200">
          Trong OpenLab 3D (môi trường ảo), bạn vẫn được chạy mẩu này sau khi
          xác nhận. Trong lúc phản ứng dữ dội, banner đỏ sẽ ở lại trên màn
          hình — đứng xa ra và không bấm &quot;Xem gần&quot;.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white hover:bg-red-500"
            onClick={onConfirm}
          >
            Tôi đã hiểu — chạy mẩu này
          </button>
          <button
            type="button"
            className="flex-1 rounded-lg border border-slate-400 bg-slate-700/60 px-3 py-2 text-sm font-bold text-slate-100 hover:bg-slate-600/60"
            onClick={onCancel}
          >
            Hủy — cắt mẩu nhỏ hơn
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Thẻ gợi ý chế độ tự do (§2b.4) — thả natri vào nước khi chưa mở      */
/* thí nghiệm nào: KHÔNG nổ, chỉ gợi ý mở thí nghiệm Natri + Nước.     */
/* ------------------------------------------------------------------ */

export function SodiumDropSuggestionCard({
  onOpenExperiment,
  onClose,
}: {
  onOpenExperiment: () => void;
  onClose: () => void;
}): React.ReactElement {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-3xl border-2 border-sky-400 bg-slate-900/95 px-6 py-5 shadow-2xl">
        <p className="text-lg font-black text-sky-100">
          💧 Bạn đang thả natri vào nước
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          Đây là thí nghiệm <b>Natri + Nước</b> (2Na + 2H₂O → 2NaOH + H₂↑) —
          natri nổi, chạy trên mặt nước, nóng chảy thành viên cầu bạc sáng
          bóng, có thể bắt lửa vàng cam. Mở thí nghiệm để làm đúng quy trình
          (bảo hộ, cắt + cân mẩu natri, thả từ khoảng cách an toàn).
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="flex-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-bold text-white hover:bg-sky-500"
            onClick={onOpenExperiment}
          >
            Mở thí nghiệm Natri + Nước
          </button>
          <button
            type="button"
            className="flex-1 rounded-lg border border-slate-400 bg-slate-700/60 px-3 py-2 text-sm font-bold text-slate-100 hover:bg-slate-600/60"
            onClick={onClose}
          >
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel chính                                                         */
/* ------------------------------------------------------------------ */

export const NaH2OControls: React.FC<NaH2OControlsProps> = ({
  kind,
  toolTitle,
  toolInfo,
  dishInstance,
  basinInstance,
  sodiumInstance,
  litLampOnBench,
  toolsReady,
  balanceReady,
  washBottleReady,
  ppBottleReady,
  basinReady,
  dishReady,
  onAction,
  onEnsureTools,
  onReset,
}) => {
  const expState: NaH2OState = dishInstance
    ? naH2OStateFromInstance(
        dishInstance.instanceState,
        0,
        // Đợt sửa 2026-12-04 việc 1: cờ nắp đọc từ chính lọ natri
        // (nguồn duy nhất) để panel không lệch cờ với lọ.
        sodiumInstance
          ? Boolean(sodiumInstance.instanceState.naClSodiumCapOpen)
          : undefined,
      )
    : initialNaH2OState();
  const step = expState.stepIndex;
  const hasDish = dishInstance !== null;
  const ppeOn = naH2OPpeOn(expState);
  const piece = selectedPiece(expState);
  const weighedMass = selectedWeighedMassG(expState);
  const needConfirm = needsLargePieceConfirm(expState);
  const [showLargeCard, setShowLargeCard] = useState(false);
  const [showLog, setShowLog] = useState(false);

  // Mở lại thẻ cảnh báo khi đổi sang mẩu khác (mẩu mới chưa xác nhận).
  useEffect(() => {
    setShowLargeCard(false);
  }, [expState.selectedPieceId]);

  const stepAction = (action: NaH2OAction) => {
    if (!hasDish) return;
    onAction(action);
  };

  const handleDrop = () => {
    if (needConfirm) {
      setShowLargeCard(true);
      return;
    }
    stepAction({
      type: 'drop-sodium',
      target: expState.mode === 'basin' ? 'basin' : 'dish',
      lampLit: litLampOnBench,
    });
  };

  const modeReady = waterReady(expState);
  const canDrop =
    ppeOn && expState.sodiumWeighed && modeReady && !expState.sodiumDropped;

  return (
    <div className="space-y-3">
      {/* Tiêu đề chung */}
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-sky-300" />
        <span className="text-sm font-semibold text-slate-100">
          {/* Tiêu đề theo CHẾ ĐỘ đang chọn (expState.mode), không theo panel
              đang mở: chuyển sang đĩa Petri mà tiêu đề vẫn ghi "— Chậu
              nước" là sai (lỗi Preview 03/12). */}
          {kind === 'glass-basin' || kind === 'petri-dish'
            ? expState.mode === 'dish'
              ? 'Thí nghiệm Natri + Nước — Đĩa Petri + phenolphthalein'
              : 'Thí nghiệm Natri + Nước — Chậu nước'
            : kind === 'phenolphthalein-bottle'
              ? 'Lọ phenolphthalein (chất chỉ thị base)'
              : (toolTitle ?? 'Dụng cụ thí nghiệm')}
        </span>
        <span className="ml-auto rounded-full bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
          2Na + 2H₂O → 2NaOH + H₂↑
        </span>
      </div>

      {/* Dòng cảnh báo an toàn phía trên panel (không vẽ tay). */}
      {!ppeOn && (
        <p className="rounded-lg bg-amber-500/15 px-2 py-1.5 text-xs font-semibold text-amber-200">
          ⚠️ Đeo kính bảo hộ và găng tay — natri phản ứng mạnh với nước, dung
          dịch kiềm nóng có thể bắn vào mắt/da. App khóa nút bắt đầu cho đến
          khi cả kính và găng đều bật.
        </p>
      )}
      {expState.paused && (
        <p className="rounded-lg bg-amber-500/15 px-2 py-1.5 text-xs font-semibold text-amber-200">
          ⏸️ Mô phỏng đang TẠM DỪNG vì đã tắt đồ bảo hộ giữa chừng — bật lại
          kính bảo hộ + găng tay để tiếp tục.
        </p>
      )}
      {litLampOnBench && step <= 3 && (
        <p className="rounded-lg bg-red-500/15 px-2 py-1.5 text-xs font-semibold text-red-200">
          🔥 Đèn cồn đang cháy trên bàn — tắt đèn / dời đèn ra xa trước khi thả
          natri (khí H₂ sinh ra sẽ bắt lửa ngay).
        </p>
      )}

      {/* Natri rơi ra ngoài — khóa thí nghiệm, chỉ còn nút báo giáo viên. */}
      {expState.sodiumFellOut && (
        <div className="rounded-xl border-2 border-red-500 bg-red-950/60 px-3 py-2">
          <p className="text-sm font-black text-red-100">
            ⛔ Natri rơi ra ngoài chậu — DỪNG thí nghiệm, GỌI GIÁO VIÊN xử lý.
            Không tự nhặt natri bằng tay hay kẹp gắp.
          </p>
          <button
            type="button"
            className={`${BTN_DANGER} mt-2`}
            onClick={() => stepAction({ type: 'report-teacher' })}
          >
            Đã báo giáo viên — làm lại từ đầu
          </button>
        </div>
      )}

      {/* ---------- Lọ phenolphthalein: nguyên lý chỉ thị ---------- */}
      {kind === 'phenolphthalein-bottle' && (
        <>
          <p className="text-xs leading-relaxed text-slate-300">
            Phenolphthalein là chất chỉ thị acid–base TỔNG QUÁT, vùng chuyển
            màu khoảng pH 8,2–10: dưới 8,2 không màu, trên 8,2 chuyển hồng. Nó
            cho biết dung dịch có tính base nhưng KHÔNG cho biết đó là base
            nào (không kết luận được là NaOH, KOH hay NH₃). Dùng lại cho mọi
            phép thử acid–base (chuẩn độ, trung hòa, thử dung dịch base bất
            kỳ). Ở kiềm rất mạnh (pH &gt; ~13), màu hồng có thể nhạt dần theo
            thời gian. Dung dịch trong cồn nên dễ cháy (dải cam FLAMMABLE) —
            để xa nguồn lửa.
          </p>
          {!hasDish && (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={onEnsureTools}
            >
              Đặt đĩa Petri + chậu nước lên bàn để bắt đầu thí nghiệm
            </button>
          )}
        </>
      )}

      {/* ---------- Dụng cụ: nguyên lý hoạt động thật ---------- */}
      {kind === 'tool' && (
        <>
          <p className="text-xs leading-relaxed text-slate-300">{toolInfo}</p>
          {!hasDish && (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={onEnsureTools}
            >
              Đặt đĩa Petri + chậu nước lên bàn để bắt đầu thí nghiệm
            </button>
          )}
        </>
      )}

      {/* ---------- Quy trình 8 bước ---------- */}
      {(kind === 'glass-basin' || kind === 'petri-dish') && (
        <>
          {!hasDish && (
            <div className="rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-2">
              <p className="text-xs leading-relaxed text-amber-100">
                Chưa có đĩa Petri trên bàn — đĩa Petri là dụng cụ trung tâm của
                thí nghiệm này (vừa đựng mẩu natri khô để cắt, vừa là đĩa phản
                ứng ở chế độ B). Đặt đĩa Petri lên bàn để bắt đầu.
              </p>
              <button
                type="button"
                className={`${BTN_PRIMARY} mt-2`}
                onClick={onEnsureTools}
              >
                Đặt đĩa Petri + chậu nước + dụng cụ lên bàn
              </button>
            </div>
          )}

          {hasDish && (
            <>
              {/* Trạng thái dụng cụ trên bàn */}
              <p className="text-[11px] text-slate-400">
                Trên bàn:{' '}
                {dishInstance ? 'đĩa Petri ✓' : 'đĩa Petri ✗'} ·{' '}
                {basinInstance ? 'chậu thủy tinh ✓' : 'chậu thủy tinh ✗'} ·{' '}
                {sodiumInstance ? 'lọ natri ✓' : 'lọ natri ✗'}
              </p>

              {/* Chuyển chế độ A / B */}
              <div className="flex gap-1 rounded-lg border border-slate-500/30 bg-slate-800/40 p-1">
                <button
                  type="button"
                  disabled={expState.sodiumDropped || expState.reactionDone}
                  className={`flex-1 rounded-md px-2 py-1.5 text-xs font-bold disabled:opacity-40 ${
                    expState.mode === 'basin'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-slate-700/60'
                  }`}
                  onClick={() => stepAction({ type: 'set-mode', mode: 'basin' })}
                >
                  A — Chậu nước 500 mL
                </button>
                <button
                  type="button"
                  disabled={expState.sodiumDropped || expState.reactionDone}
                  className={`flex-1 rounded-md px-2 py-1.5 text-xs font-bold disabled:opacity-40 ${
                    expState.mode === 'dish'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-slate-700/60'
                  }`}
                  onClick={() => stepAction({ type: 'set-mode', mode: 'dish' })}
                >
                  B — Đĩa Petri + phenolphthalein
                </button>
              </div>

              {/* Đồ bảo hộ */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                    expState.gogglesOn
                      ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-500/40 bg-slate-500/10 text-slate-100 hover:bg-slate-500/20'
                  }`}
                  onClick={() => stepAction({ type: 'toggle-goggles' })}
                >
                  {expState.gogglesOn ? (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Kính bảo hộ: BẬT
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5" /> Kính bảo hộ: TẮT
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                    expState.glovesOn
                      ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-500/40 bg-slate-500/10 text-slate-100 hover:bg-slate-500/20'
                  }`}
                  onClick={() => stepAction({ type: 'toggle-gloves' })}
                >
                  {expState.glovesOn ? (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Găng tay: BẬT
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5" /> Găng tay: TẮT
                    </span>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
                <Wind className="h-4 w-4 text-sky-300" />
                <span className="text-xs text-slate-100">
                  Phòng cần thông gió tốt — chạy mẩu to thì khói trắng dày,
                  đứng lùi ra xa, mở cửa thông gió.
                </span>
              </div>

              {/* Chỉ bước đang làm + chỉ báo tiến độ (Tran: ẩn các bước còn lại) */}
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span className="shrink-0 font-semibold text-slate-100">
                  Bước {Math.min(step + 1, 8)} / 8
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-700/60">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${(Math.min(step, 8) / 8) * 100}%` }}
                  />
                </div>
              </div>
              {step >= 8 ? (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/10 px-2 py-1.5 text-xs leading-relaxed text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold">
                      ✅ Đã hoàn thành thí nghiệm — 8/8 bước
                    </p>
                    <p className="mt-0.5 font-normal leading-relaxed text-emerald-200/90">
                      Đã dọn dẹp, đậy kín lọ natri. Bấm “Làm lại” để chạy
                      lại từ đầu.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg bg-sky-500/15 px-2 py-1.5 text-xs font-semibold text-sky-100">
                  <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div>
                    <p>{NA_H2O_STEPS[step].title}</p>
                    <p className="mt-0.5 font-normal leading-relaxed text-slate-300">
                      {NA_H2O_STEPS[step].hint}
                    </p>
                  </div>
                </div>
              )}

              {/* ---------- Bước 2: chuẩn bị nước ---------- */}
              {step === 1 && (
                <div className="space-y-2">
                  {/* Giữ tiến độ khi đổi chế độ A↔B (lỗi Preview 03/12: đổi
                      sang B thấy bước lùi về 2 mà không biết mẩu đã cắt/cân
                      vẫn còn). Engine không reset khi set-mode — chỉ nước
                      của chế độ mới là chưa chuẩn bị — nên báo rõ cho học
                      sinh: mẩu đã cắt + cân vẫn còn, nước chế độ kia vẫn
                      còn, không cần làm lại. */}
                  {expState.sodiumWeighed && weighedMass !== null && (
                    <p className="rounded-lg bg-emerald-500/10 px-2 py-1.5 text-xs font-semibold text-emerald-200">
                      ✓ Mẩu natri đã cắt + cân (
                      {weighedMass.toFixed(2).replace('.', ',')} g) vẫn còn —
                      chỉ cần chuẩn bị nước cho{' '}
                      {expState.mode === 'basin' ? 'chậu' : 'đĩa Petri'},
                      không cần cắt/cân lại.
                    </p>
                  )}
                  {expState.mode === 'dish' &&
                    expState.basinWaterMl >= NA_H2O_BASIN_WATER_ML && (
                      <p className="rounded-lg bg-emerald-500/10 px-2 py-1.5 text-xs font-semibold text-emerald-200">
                        ✓ Nước chậu 500 mL đã chuẩn bị xong từ trước — đổi
                        lại chế độ A là dùng được ngay.
                      </p>
                    )}
                  {expState.mode === 'basin' &&
                    expState.dishWaterMl >= NA_H2O_DISH_WATER_ML &&
                    expState.ppDrops >= NA_H2O_PP_DROPS_MIN && (
                      <p className="rounded-lg bg-emerald-500/10 px-2 py-1.5 text-xs font-semibold text-emerald-200">
                        ✓ Nước đĩa Petri + phenolphthalein đã chuẩn bị xong
                        từ trước — đổi lại chế độ B là dùng được ngay.
                      </p>
                    )}
                  {expState.mode === 'basin' ? (
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      disabled={!ppeOn || !basinReady}
                      onClick={() =>
                        stepAction({ type: 'add-water-basin', basinReady })
                      }
                    >
                      <Droplets className="mr-1 inline h-4 w-4" />
                      Đổ nước vào chậu (500 mL)
                      {!basinReady ? ' — cần đặt chậu thủy tinh lên bàn' : ''}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={BTN_PRIMARY}
                        disabled={!ppeOn || !dishReady || !washBottleReady}
                        onClick={() =>
                          stepAction({
                            type: 'add-water-dish',
                            dishReady,
                            washBottleReady,
                          })
                        }
                      >
                        <Droplets className="mr-1 inline h-4 w-4" />
                        Thêm ~20 mL nước vào đĩa Petri (bằng bình tia)
                      </button>
                      <button
                        type="button"
                        className={BTN_PRIMARY}
                        disabled={
                          !ppeOn ||
                          expState.dishWaterMl < NA_H2O_DISH_WATER_ML ||
                          !ppBottleReady ||
                          expState.ppDrops >= NA_H2O_PP_DROPS_MAX
                        }
                        onClick={() =>
                          stepAction({ type: 'add-phenolphthalein', ppBottleReady })
                        }
                      >
                        Nhỏ phenolphthalein ({expState.ppDrops}/{NA_H2O_PP_DROPS_MAX} giọt
                        — cần {NA_H2O_PP_DROPS_MIN}–{NA_H2O_PP_DROPS_MAX} giọt)
                      </button>
                      {expState.ppDrops >= NA_H2O_PP_DROPS_MIN && (
                        <p className="text-xs text-slate-300">
                          Nước trong đĩa vẫn không màu (phenolphthalein không màu
                          ở pH &lt; 8,2).
                        </p>
                      )}
                    </>
                  )}
                  {!dishReady || !basinReady ? (
                    <button
                      type="button"
                      className={BTN_GHOST}
                      onClick={onEnsureTools}
                    >
                      Đặt dụng cụ còn thiếu lên bàn
                    </button>
                  ) : null}
                </div>
              )}

              {/* ---------- Bước 3: cắt + cân natri ---------- */}
              {step === 2 && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={BTN_GHOST}
                      disabled={!ppeOn}
                      onClick={() => stepAction({ type: 'open-sodium-cap' })}
                    >
                      {expState.sodiumCapOpen ? '🔓 Lọ natri đang mở' : 'Mở nắp lọ natri'}
                    </button>
                    <button
                      type="button"
                      className={BTN_GHOST}
                      disabled={!expState.sodiumCapOpen}
                      onClick={() => stepAction({ type: 'close-sodium-cap' })}
                    >
                      Đậy kín nắp lọ natri
                    </button>
                  </div>
                  {!expState.blockOnDish ? (
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      // Đợt sửa 2026-12-04 việc 1: KHÔNG khóa nút khi nắp
                      // lọ đang đóng — bấm vào thì engine trả hint "Mở nắp
                      // lọ natri trước..." hiện toast cảnh báo rõ ràng,
                      // thay vì nút xám im lặng không biết vì sao.
                      disabled={!ppeOn || !dishReady || !toolsReady}
                      onClick={() =>
                        stepAction({
                          type: 'place-block-on-dish',
                          dishReady,
                          toolsReady,
                        })
                      }
                    >
                      Lấy khối natri ra đặt lên đĩa Petri nhỏ (cần dao cắt natri)
                    </button>
                  ) : (
                    <>
                      <CutStrip
                        blockRemainingMm={expState.blockRemainingMm}
                        disabled={!ppeOn}
                        onCut={(mm) => stepAction({ type: 'cut-sodium', cutPositionMm: mm })}
                      />
                      {/* Các mẩu đã cắt — bấm chọn mẩu để dùng. */}
                      {expState.cutPieces.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-slate-200">
                            Mẩu đã cắt trên đĩa Petri — bấm chọn mẩu để dùng:
                          </p>
                          {expState.cutPieces.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                stepAction({ type: 'select-piece', pieceId: p.id })
                              }
                              className={`w-full rounded-lg border px-2 py-1.5 text-left text-xs ${
                                p.id === expState.selectedPieceId
                                  ? 'border-sky-400 bg-sky-500/15 font-bold text-sky-100'
                                  : 'border-slate-500/40 bg-slate-800/40 text-slate-200 hover:bg-slate-700/50'
                              }`}
                            >
                              Mẩu {p.id.replace('piece-', '')} — cắt ở{' '}
                              {p.cutPositionMm.toFixed(1).replace('.', ',')} mm ·{' '}
                              {p.weighedMassG !== null
                                ? `đã cân ${p.weighedMassG.toFixed(2).replace('.', ',')} g`
                                : `ước tính ~${p.massG.toFixed(2).replace('.', ',')} g (chưa cân)`}
                              {p.oilBlotted ? ' · đã thấm dầu' : ' · chưa thấm dầu'}
                              {p.id === expState.selectedPieceId ? ' ✓ đang chọn' : ''}
                            </button>
                          ))}
                        </div>
                      )}
                      {piece && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={BTN_GHOST}
                            disabled={!toolsReady}
                            onClick={() => stepAction({ type: 'blot-oil', toolsReady })}
                          >
                            Thấm sạch dầu trên giấy thấm
                          </button>
                          <button
                            type="button"
                            className={BTN_PRIMARY}
                            disabled={!ppeOn || !balanceReady}
                            onClick={() => stepAction({ type: 'weigh-sodium', balanceReady })}
                          >
                            <Scale className="mr-1 inline h-4 w-4" />
                            Cân trên cân điện tử
                          </button>
                        </div>
                      )}
                      {expState.sodiumOnBalance && weighedMass !== null && (
                        <p className="rounded-lg bg-emerald-500/15 px-2 py-1.5 text-xs font-bold text-emerald-200">
                          ⚖️ Cân điện tử hiển thị: {weighedMass.toFixed(2).replace('.', ',')} g
                          {massDangerLevel(weighedMass) === 'amber'
                            ? ' — mẩu hơi nhiều so với chuẩn 0,5 g (cảnh báo vàng).'
                            : massDangerLevel(weighedMass) === 'red'
                              ? ' — mẩu RẤT TO, cần xác nhận thẻ cảnh báo toàn màn hình trước khi chạy.'
                              : ' — dùng lượng này cho phản ứng.'}
                        </p>
                      )}
                      {!balanceReady && (
                        <button
                          type="button"
                          className={BTN_GHOST}
                          onClick={onEnsureTools}
                        >
                          Đặt cân điện tử lên bàn
                        </button>
                      )}
                    </>
                  )}
                  {!toolsReady && (
                    <p className="text-xs text-slate-400">
                      Cần dao cắt natri + kẹp gắp kim loại dài trên bàn để lấy/cắt
                      natri.
                      <button
                        type="button"
                        className="ml-1 font-bold text-sky-300 underline"
                        onClick={onEnsureTools}
                      >
                        Đặt lên bàn
                      </button>
                    </p>
                  )}
                </div>
              )}

              {/* ---------- Bước 4: thả natri ---------- */}
              {step === 3 && (
                <div className="space-y-2">
                  <p className="rounded-lg bg-sky-500/10 px-2 py-1.5 text-xs text-sky-200">
                    Giữ khoảng cách an toàn — không cúi mặt sát chậu, không bấm
                    &quot;Xem gần&quot; trong lúc phản ứng đang chạy.
                  </p>
                  <button
                    type="button"
                    className={needConfirm ? BTN_AMBER : BTN_PRIMARY}
                    disabled={!canDrop}
                    onClick={handleDrop}
                  >
                    {needConfirm
                      ? `⚠️ Mẩu ${weighedMass !== null ? weighedMass.toFixed(2).replace('.', ',') : ''} g — xem thẻ cảnh báo trước khi thả`
                      : `Thả mẩu natri ${weighedMass !== null ? weighedMass.toFixed(2).replace('.', ',') : ''} g vào ${
                          expState.mode === 'basin' ? 'chậu nước' : 'đĩa Petri'
                        } (bằng kẹp dài)`}
                  </button>
                  {!modeReady && (
                    <p className="text-xs text-amber-200">
                      Chưa chuẩn bị xong nước — quay lại bước 2.
                    </p>
                  )}
                </div>
              )}

              {/* ---------- Bước 5: phản ứng đang chạy ---------- */}
              {step === 4 && (
                <div className="space-y-2">
                  <div className="rounded-lg border border-orange-400/40 bg-orange-950/30 px-3 py-2">
                    <p className="text-xs font-bold text-orange-200">
                      🔥 Đang có phản ứng hóa học! 2Na + 2H₂O → 2NaOH + H₂↑
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700">
                      <div
                        className="h-full bg-orange-400 transition-all"
                        style={{ width: `${Math.round(expState.reactionProgress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-orange-100/80">
                      {expState.droppedMassG !== null
                        ? NA_H2O_VISUAL_LEVEL_LABEL[visualLevelForMass(expState.droppedMassG)]
                        : ''}
                      {expState.paused ? ' — ĐANG TẠM DỪNG (tắt đồ bảo hộ).' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'zoom-close' })}
                  >
                    🔍 Xem gần phản ứng
                    {expState.droppedMassG !== null && expState.droppedMassG >= 1
                      ? ' (khóa khi mẩu to đang cháy)'
                      : ''}
                  </button>
                </div>
              )}

              {/* ---------- Bước 6: thử dung dịch ---------- */}
              {step === 5 && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-300">
                    {expState.mode === 'dish'
                      ? 'Chế độ B: đã thấy vệt hồng phenolphthalein — bước này tùy chọn, vẫn có thể thử thêm quỳ tím / giấy pH.'
                      : 'Nhỏ phenolphthalein vào chậu, hoặc thử bằng quỳ tím / giấy pH:'}
                  </p>
                  {expState.mode === 'basin' && (
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      disabled={!ppBottleReady || expState.ppAddedAfter}
                      onClick={() =>
                        stepAction({ type: 'add-phenolphthalein-after', ppBottleReady })
                      }
                    >
                      Nhỏ vài giọt phenolphthalein vào chậu
                    </button>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={BTN_GHOST}
                      disabled={expState.litmusTested}
                      onClick={() => stepAction({ type: 'test-litmus', color: 'red' })}
                    >
                      Nhúng quỳ đỏ
                    </button>
                    <button
                      type="button"
                      className={BTN_GHOST}
                      disabled={expState.litmusTested}
                      onClick={() => stepAction({ type: 'test-litmus', color: 'blue' })}
                    >
                      Nhúng quỳ xanh
                    </button>
                    <button
                      type="button"
                      className={BTN_GHOST}
                      disabled={expState.phTested}
                      onClick={() => stepAction({ type: 'test-ph-paper' })}
                    >
                      Nhúng giấy pH
                    </button>
                  </div>
                  {expState.ppAddedAfter && (
                    <p className="text-xs text-pink-300">
                      Nước trong chậu chuyển hồng đậm — dung dịch có tính base
                      (NaOH). Phenolphthalein chỉ cho biết dung dịch có tính base,
                      không cho biết đó là base nào.
                    </p>
                  )}
                  {expState.litmusTested && (
                    <p className="text-xs text-slate-300">
                      Quỳ đỏ → xanh, quỳ xanh giữ nguyên xanh — dung dịch có tính
                      base mạnh (NaOH).
                    </p>
                  )}
                </div>
              )}

              {/* ---------- Bước 7: để nguội ---------- */}
              {step === 6 && (
                <div className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
                  <p className="text-xs text-slate-200">
                    ❄️ Đang để nguội — đợi dung dịch nguội hẳn rồi mới chạm vào
                    chậu/đĩa (dung dịch NaOH nóng, ăn mòn).
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((expState.coolSec / NA_H2O_COOL_TARGET_SEC) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Đã nguội {Math.min(NA_H2O_COOL_TARGET_SEC, Math.round(expState.coolSec))}/
                    {NA_H2O_COOL_TARGET_SEC} giây.
                  </p>
                </div>
              )}

              {/* ---------- Bước 8: dọn dẹp ---------- */}
              {step === 7 && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-300">
                    Thu dung dịch NaOH vào bình chứa chất thải (không đổ bừa ra
                    bàn hay vào bồn rửa):
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      disabled={expState.solutionDisposed}
                      onClick={() =>
                        stepAction({ type: 'dispose-solution', destination: 'waste-container' })
                      }
                    >
                      Thu vào bình chứa chất thải
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={BTN_DANGER}
                      onClick={() =>
                        stepAction({ type: 'dispose-solution', destination: 'bench' })
                      }
                    >
                      Đổ ra bàn (thử — mức đỏ)
                    </button>
                    <button
                      type="button"
                      className={BTN_DANGER}
                      onClick={() =>
                        stepAction({ type: 'dispose-solution', destination: 'sink' })
                      }
                    >
                      Đổ vào bồn rửa (thử — mức đỏ)
                    </button>
                  </div>
                  <button
                    type="button"
                    className={BTN_PRIMARY}
                    disabled={!expState.solutionDisposed || !expState.sodiumCapOpen}
                    onClick={() => stepAction({ type: 'cleanup' })}
                  >
                    Dọn dẹp xong — rửa chậu/đĩa, cất dụng cụ
                    {expState.sodiumCapOpen ? ' (cần đậy kín nắp lọ natri trước)' : ''}
                  </button>
                  {expState.sodiumCapOpen && (
                    <button
                      type="button"
                      className={BTN_GHOST}
                      onClick={() => stepAction({ type: 'close-sodium-cap' })}
                    >
                      Đậy kín nắp lọ natri
                    </button>
                  )}
                </div>
              )}

              {/* Thẻ kết quả định lượng R19 */}
              {(expState.reactionDone || expState.droppedMassG !== null) && (
                <ResultCard state={expState} />
              )}

              {/* Làm mẩu tiếp theo (so sánh 3 cỡ) / Làm lại */}
              <div className="flex gap-2">
                {expState.reactionDone && !expState.cleanedUp && (
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'next-piece' })}
                  >
                    Thay nước mới — làm mẩu tiếp theo
                  </button>
                )}
                <button type="button" className={BTN_GHOST} onClick={onReset}>
                  Làm lại thí nghiệm
                </button>
              </div>

              {/* Nhật ký sự kiện */}
              <div className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
                <button
                  type="button"
                  className="w-full text-left text-xs font-bold text-slate-200"
                  onClick={() => setShowLog((v) => !v)}
                >
                  📋 Nhật ký sự kiện ({expState.eventLog.length}) —{' '}
                  {showLog ? 'ẩn đi' : 'xem lại các tình huống đã xảy ra'}
                </button>
                {showLog && (
                  <ul className="mt-1 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-4 text-[11px] leading-relaxed text-slate-300">
                    {expState.eventLog.length === 0 && (
                      <li>Chưa có sự kiện nào.</li>
                    )}
                    {[...expState.eventLog].reverse().map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Thử các tình huống sai (để học an toàn) */}
              <details className="rounded-lg border border-red-500/30 bg-red-950/30 px-3 py-2">
                <summary className="cursor-pointer text-xs font-semibold text-red-200">
                  <TriangleAlert className="mr-1 inline h-3.5 w-3.5" />
                  Thử các tình huống sai (để học an toàn)
                </summary>
                <div className="mt-2 space-y-1.5">
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'grab-sodium-bare-cursor' })}
                  >
                    Cầm trực tiếp natri bằng chuột (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() =>
                      stepAction({ type: 'drop-sodium', target: 'closed', lampLit: false })
                    }
                  >
                    Thả natri vào dụng cụ đậy kín (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'drop-sodium-outside' })}
                  >
                    Thả natri rơi ra ngoài chậu (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'zoom-close' })}
                  >
                    Bấm &quot;Xem gần&quot; khi mẩu to đang cháy (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'select-piece', pieceId: 'block' })}
                  >
                    Dùng thỏi natri chưa cắt lớp oxit (cảnh báo vàng)
                  </button>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'acknowledge-fix' })}
                  >
                    Tôi đã hiểu — sửa lại đúng (tắt cảnh báo demo)
                  </button>
                </div>
              </details>

              {/* Thẻ thông tin */}
              <details className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
                <summary className="cursor-pointer text-xs font-semibold text-slate-200">
                  <Info className="mr-1 inline h-3.5 w-3.5" />
                  Thông tin an toàn + SGK
                </summary>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {NA_H2O_SAFETY_NOTE_VI}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  SGK Hóa 8, Bài thực hành 6: trên giấy lọc thấm nước, mẩu natri
                  bằng đầu que diêm phản ứng với vài giọt nước — natri còn thừa
                  sau phản ứng gặp thêm nước sẽ phản ứng tiếp (nguy hiểm), nên
                  phiên bản này chỉ ghi chú, không làm chế độ giấy lọc tương tác.
                  Phenolphthalein: vùng chuyển màu pH 8,2–10; màu trong mô phỏng
                  chỉ theo vùng định tính (không màu / hồng / hồng đậm) — không
                  dùng màu để suy ra pH chính xác.
                </p>
              </details>
            </>
          )}
        </>
      )}

      {/* Thẻ cảnh báo toàn màn hình cho mẩu ≥ 2 g */}
      {showLargeCard && needConfirm && weighedMass !== null && (
        <LargePieceWarningCard
          massG={weighedMass}
          onConfirm={() => {
            stepAction({ type: 'confirm-large-piece' });
            setShowLargeCard(false);
          }}
          onCancel={() => setShowLargeCard(false)}
        />
      )}
    </div>
  );
};
