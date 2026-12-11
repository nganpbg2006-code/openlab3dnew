import React from 'react';
import {
  CheckCircle2,
  Circle,
  FlaskConical,
  Info,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  NA_CL_MASS_OPTIONS_G,
  NA_CL_REACTION,
  NA_CL_SAFETY_NOTE_VI,
  NA_CL_STEPS,
  initialNaClState,
  massDangerLevel,
  naClStateFromInstance,
  type NaClAction,
  type NaClContainer,
  type NaClState,
} from '../../phong-lab-3d/natri-clo/dong-co';

/**
 * Bảng điều khiển thí nghiệm Natri + Clo → Muối ăn (2Na + Cl₂ → 2NaCl)
 * trong device sheet của viewport (chỉ đọc instanceState + gọi callback
 * — KHÔNG tự ghi instanceState, để việc chạy máy trạng thái do
 * LabViewport3D quản qua naClReduce).
 *
 * Các dạng:
 *  - Bình khí clo (chlorine-flask): toàn bộ quy trình 8 bước, chọn khối
 *    lượng natri, chọn bình chứa, bật/tắt đồ bảo hộ, thử các
 *    tình huống sai, thẻ kết quả.
 *  - Lọ natri (sodium-bottle): mở/đậy nắp, chọn khối lượng mẩu natri.
 *  - Dụng cụ (tool): giải thích nguyên lý hoạt động thật + bước nào dùng.
 */

export type NaClControlsKind =
  | 'chlorine-flask'
  | 'sodium-bottle'
  | 'tool';

export interface NaClControlsProps {
  instance: SceneInstance;
  kind: NaClControlsKind;
  /** Tên + nguyên lý hoạt động của dụng cụ (kind === 'tool'). */
  toolTitle?: string;
  toolInfo?: string;
  /** Bình khí clo đang làm thí nghiệm (null = chưa đặt lên bàn). */
  flaskInstance: SceneInstance | null;
  /** Lọ natri trên bàn (null = chưa đặt). */
  sodiumInstance: SceneInstance | null;
  /** Có đèn cồn nào trên bàn đang cháy không. */
  litLampOnBench: boolean;
  /** Có đủ dao + kẹp gắp + muỗng đốt trên bàn để lấy natri không. */
  toolsReady: boolean;
  /** Chỉ cần dao + kẹp trên bàn để GẮP natri (muỗng đốt chỉ cần ở
      bước sau, khi đặt mẩu vào muỗng để đun). SỬA (lỗi Preview vòng 2,
      05/12/2026): trước đây nút lấy natri đòi cả muỗng đốt nên khi
      chưa có muỗng trên bàn thì bấm nút cũng bị engine chặn. */
  grabToolsReady?: boolean;
  /** Kẹp có đang giữ mẩu natri không. */
  tongsHoldingSodium?: boolean;
  /** Muỗng đốt đã đựng mẩu natri chưa. */
  spoonLoaded?: boolean;
  /** Muỗng đốt có trên bàn không. */
  spoonOnBench?: boolean;
  /** Chạy một hành động của máy trạng thái trên bình clo. */
  onAction: (action: NaClAction) => void;
  /** Đặt các dụng cụ còn thiếu (dao/kẹp/muỗng) cạnh lọ natri. */
  onEnsureTools: () => void;
  /** Đặt thêm 1 dụng cụ từ catalog cạnh bình clo (VD: bình clo, đĩa thủy tinh). */
  onSpawnEquipment: (assetId: string) => void;
  onReset: () => void;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_DANGER =
  'w-full rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40';

const CONTAINER_OPTIONS: { id: NaClContainer; label: string; ok: boolean }[] = [
  { id: 'erlenmeyer-glass', label: 'Bình nón Erlenmeyer thủy tinh ✓', ok: true },
  { id: 'plastic', label: 'Bình nhựa (SAI — clo ăn mòn)', ok: false },
  { id: 'sealed-no-vent', label: 'Bình kín không thoát khí (SAI — nổ)', ok: false },
];

export const NaClControls: React.FC<NaClControlsProps> = ({
  instance,
  kind,
  toolTitle,
  toolInfo,
  flaskInstance,
  sodiumInstance,
  litLampOnBench,
  toolsReady,
  grabToolsReady = false,
  tongsHoldingSodium = false,
  spoonLoaded = false,
  spoonOnBench = false,
  onAction,
  onEnsureTools,
  onSpawnEquipment,
  onReset,
}) => {
  const expState: NaClState = flaskInstance
    ? naClStateFromInstance(
        flaskInstance.instanceState,
        0,
        // Đợt sửa 2026-12-04 việc 1: cờ nắp đọc từ chính lọ natri
        // (nguồn duy nhất) để panel không lệch cờ với lọ.
        sodiumInstance
          ? Boolean(sodiumInstance.instanceState.naClSodiumCapOpen)
          : undefined,
      )
    : initialNaClState();
  const step = expState.stepIndex;
  const hasFlask = flaskInstance !== null;
  const mass = expState.sodiumMassG;
  const massLevel = mass === null ? 'ok' : massDangerLevel(mass);

  const stepAction = (action: NaClAction) => {
    if (!hasFlask) return;
    onAction(action);
  };

  return (
    <div className="space-y-3">
      {/* Tiêu đề chung */}
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-sky-300" />
        <span className="text-sm font-semibold text-slate-100">
          {kind === 'chlorine-flask'
            ? 'Thí nghiệm Natri + Clo → Muối ăn'
            : kind === 'sodium-bottle'
              ? 'Lọ kim loại Natri (Na)'
                : (toolTitle ?? 'Dụng cụ thí nghiệm')}
        </span>
        <span className="ml-auto rounded-full bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
          2Na + Cl₂ → 2NaCl
        </span>
      </div>

      {/* ---------- Dụng cụ: nguyên lý hoạt động thật ---------- */}
      {kind === 'tool' && (
        <p className="text-xs leading-relaxed text-slate-300">{toolInfo}</p>
      )}

      {/* ---------- Lọ natri: mở/đậy nắp + chọn khối lượng ---------- */}
      {kind === 'sodium-bottle' && (
        <>
          <p className="text-xs leading-relaxed text-slate-300">
            Lọ thủy tinh miệng rộng, natri ngâm trong dầu (chỉ ghi "ngâm trong
            dầu" — video không nêu tên dầu). Mở nắp rồi dùng dao cắt 1 mẩu
            chuẩn 0,5 g, gắp bằng kẹp kim loại dài. Đậy kín nắp ngay sau khi
            lấy để natri không bị oxi hóa ngoài không khí.
          </p>
          {/* SỬA (lỗi Preview vòng cuối 05/12/2026): bấm "Mở nắp" khi chưa
              bật đồ bảo hộ thì máy trạng thái chặn lại (đúng theo đặc tả:
              phải bật kính/găng trước khi thao tác hóa chất) nhưng panel
              không hiện lý do gì — người dùng tưởng nút hỏng, nắp vẫn đậy,
              nút chọn khối lượng vẫn mờ, kẹp cũng không gắp được (kẹp chỉ
              gắp khi nắp đã mở). Hiện rõ gợi ý + nút bật đồ bảo hộ ngay
              trong panel này để sửa được trong 1 lần bấm. */}
          {!expState.ppeOn && (
            <div className="space-y-1.5 rounded-lg border border-amber-400/60 bg-amber-500/10 px-2.5 py-2">
              <p className="text-xs leading-relaxed text-amber-200">
                ⚠️ Chưa bật đồ bảo hộ — phải bật kính bảo hộ + găng tay
                trước khi mở lọ natri (nếu không bấm "Mở nắp" sẽ không mở
                được).
              </p>
              <button
                type="button"
                className={BTN_PRIMARY}
                onClick={() => stepAction({ type: 'toggle-ppe' })}
                disabled={!hasFlask}
              >
                🥽 Bật kính bảo hộ + găng tay
              </button>
            </div>
          )}
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() =>
              stepAction(
                instance.instanceState.naClSodiumCapOpen
                  ? { type: 'close-sodium-cap' }
                  : { type: 'open-sodium-cap' },
              )
            }
            disabled={!hasFlask}
          >
            {instance.instanceState.naClSodiumCapOpen
              ? '🔒 Đậy kín nắp lọ natri'
              : '🔓 Mở nắp lọ natri'}
          </button>
          {!hasFlask && (
            <p className="text-xs text-amber-300">
              Đặt bình khí clo lên bàn trước để bắt đầu thí nghiệm Natri + Clo.
            </p>
          )}
          <MassSelector
            mass={mass}
            onChoose={(m) => stepAction({ type: 'choose-mass', massG: m })}
            disabled={!hasFlask || !instance.instanceState.naClSodiumCapOpen}
          />
          {/* Lấy natri bằng kẹp ngay trong panel lọ — SỬA (lỗi Preview
              vòng 2, 05/12/2026): trước đây nút "Cắt mẩu natri + gắp bằng
              kẹp" chỉ có trong panel bình clo; khi học sinh đang mở panel
              lọ natri (sau khi mở nắp) thì không thấy nút lấy natri đâu —
              tưởng nút biến mất sau lần mở đầu. Giờ panel lọ cũng có nút
              lấy natri ngay khi nắp đã mở; chỉ cần dao + kẹp (không cần
              muỗng ở bước này). */}
          {hasFlask &&
            instance.instanceState.naClSodiumCapOpen &&
            !expState.sodiumTaken && (
              <div className="space-y-1.5">
                {!grabToolsReady && (
                  <button
                    type="button"
                    className={BTN_PRIMARY}
                    onClick={onEnsureTools}
                  >
                    🧰 Đặt dao + kẹp gắp + muỗng đốt lên bàn
                  </button>
                )}
                <button
                  type="button"
                  className={BTN_PRIMARY}
                  onClick={() =>
                    stepAction({ type: 'take-sodium', toolsReady: grabToolsReady })
                  }
                  disabled={mass === null || !grabToolsReady}
                >
                  🔪 Cắt mẩu natri + gắp bằng kẹp kim loại dài
                </button>
                {!grabToolsReady && (
                  <p className="text-xs text-amber-300">
                    Cần dao cắt natri + kẹp gắp kim loại dài trên bàn để lấy
                    natri (muỗng đốt chỉ cần ở bước sau, khi đặt mẩu vào
                    muỗng để đun).
                  </p>
                )}
                {mass === null && (
                  <p className="text-xs text-amber-300">
                    Chọn khối lượng mẩu natri ở trên trước (chuẩn 0,5 g).
                  </p>
                )}
              </div>
            )}
          {hasFlask && tongsHoldingSodium && (
            <p className="rounded-lg border border-emerald-400/60 bg-emerald-500/10 px-2.5 py-2 text-xs leading-relaxed text-emerald-100">
              ✅ Kẹp đang giữ mẩu natri
              {mass !== null ? ` ${mass} g` : ''} — kéo kẹp tới muỗng đốt để
              đặt mẩu vào muỗng rồi đun trên đèn cồn.
            </p>
          )}
          {hasFlask &&
            expState.ppeOn &&
            !instance.instanceState.naClSodiumCapOpen && (
              <p className="text-xs text-amber-300">
                Mở nắp lọ trước rồi mới chọn khối lượng mẩu natri.
              </p>
            )}
          <button
            type="button"
            className={BTN_DANGER}
            onClick={() => stepAction({ type: 'grab-sodium-bare-cursor' })}
            disabled={!hasFlask}
          >
            ⚠️ Thử cầm trực tiếp natri bằng chuột (SAI — mức đỏ)
          </button>
        </>
      )}

      {/* ---------- Bình khí clo: toàn bộ quy trình ---------- */}
      {kind === 'chlorine-flask' && (
        <>
          {!hasFlask ? (
            <p className="text-xs text-slate-300">
              Đặt bình khí clo lên bàn để bắt đầu thí nghiệm.
            </p>
          ) : (
            <>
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
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <b>✅ Đã hoàn thành thí nghiệm — 8/8 bước</b>
                    <span className="block text-emerald-200/90">
                      Đã dọn dẹp, đậy kín các lọ. Bấm “Làm lại” để chạy lại
                      từ đầu.
                    </span>
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-amber-400/60 bg-amber-500/10 px-2 py-1.5 text-xs leading-relaxed text-amber-100">
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <b>{NA_CL_STEPS[step].title}</b>
                    <span className="block text-amber-200/90">
                      {NA_CL_STEPS[step].hint}
                    </span>
                  </span>
                </div>
              )}

              {/* Nút hành động theo bước hiện tại */}
              <StepActionArea
                state={expState}
                litLampOnBench={litLampOnBench}
                toolsReady={toolsReady}
                grabToolsReady={grabToolsReady}
                tongsHoldingSodium={tongsHoldingSodium}
                spoonLoaded={spoonLoaded}
                spoonOnBench={spoonOnBench}
                onAction={stepAction}
                onEnsureTools={onEnsureTools}
              />

              {/* Chọn khối lượng mẩu natri */}
              <MassSelector
                mass={mass}
                onChoose={(m) => stepAction({ type: 'choose-mass', massG: m })}
                disabled={expState.sodiumTaken}
              />
              {mass !== null && massLevel !== 'ok' && (
                <p
                  className={`text-xs ${massLevel === 'red' ? 'text-red-300' : 'text-amber-300'}`}
                >
                  {massLevel === 'red'
                    ? `Mẩu ${mass} g là MỨC ĐỎ — bình sẽ nứt vỡ. Chọn lại mẩu 0,5 g.`
                    : `Mẩu ${mass} g hơi nhiều (cảnh báo vàng). Mẩu chuẩn là 0,5 g.`}
                </p>
              )}

              {/* Chọn bình chứa khí clo */}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-200">
                  Bình chứa khí clo:
                </p>
                {CONTAINER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`w-full rounded-lg border px-3 py-1.5 text-left text-xs font-semibold ${
                      expState.flaskContainer === opt.id
                        ? opt.ok
                          ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
                          : 'border-red-400/60 bg-red-500/10 text-red-200'
                        : 'border-slate-500/40 bg-slate-500/10 text-slate-200 hover:bg-slate-500/20'
                    }`}
                    onClick={() =>
                      stepAction({ type: 'choose-container', container: opt.id })
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Đồ bảo hộ */}
              <button
                type="button"
                className={`w-full rounded-lg border px-2 py-2 text-xs font-semibold ${
                  expState.ppeOn
                    ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-500/40 bg-slate-500/10 text-slate-100 hover:bg-slate-500/20'
                }`}
                onClick={() => stepAction({ type: 'toggle-ppe' })}
              >
                {expState.ppeOn ? (
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" /> Kính + găng: BẬT
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5" /> Kính + găng: TẮT
                  </span>
                )}
              </button>

              {/* Thẻ kết quả khi phản ứng xong */}
              {expState.reactionDone && (
                <div className="rounded-xl border border-white/20 bg-slate-900/90 p-3 shadow-lg">
                  <div className="text-sm font-black text-white">
                    2Na + Cl₂ → 2NaCl
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-slate-200">
                    {NA_CL_REACTION.observations.map((o) => (
                      <li key={o}>• {o}</li>
                    ))}
                  </ul>
                  {expState.cooled ? (
                    <p className="mt-2 text-xs text-emerald-200">
                      ✅ Bình đã nguội — có thể mở bình lấy tinh thể NaCl ra.
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-amber-200">
                      ⏳ Bình đang nguội dần — đợi nguội hẳn rồi mới mở bình.
                    </p>
                  )}
                  {expState.flaskCracked && (
                    <p className="mt-2 rounded-lg bg-red-500/15 px-2 py-1 text-xs text-red-200">
                      ⚠️ Bình đã nứt do dùng natri quá nhiều (≥ 2 g) — bấm
                      "Làm lại" để thử lại với mẩu 0,5 g.
                    </p>
                  )}
                </div>
              )}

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
                    onClick={() => stepAction({ type: 'drop-sodium-in-water' })}
                  >
                    Thả natri vào nước — NỔ (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'wet-tool-in-flask' })}
                  >
                    Đưa dụng cụ ướt vào bình clo (cảnh báo vàng)
                  </button>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'incompatible-near' })}
                  >
                    Đặt lọ acid / amoniac cạnh bình clo (cảnh báo vàng)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'flammables-near' })}
                  >
                    Đặt natri cháy gần vật dễ cháy (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => stepAction({ type: 'acknowledge-fix' })}
                  >
                    Tôi đã hiểu — sửa lại đúng (tắt cảnh báo vàng/đỏ demo)
                  </button>
                </div>
              </details>

              <button type="button" className={BTN_GHOST} onClick={onReset}>
                🔄 Làm lại thí nghiệm Natri + Clo
              </button>
            </>
          )}
        </>
      )}

      {/* Ghi chú an toàn ngoài đời thật */}
      <details className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
        <summary className="cursor-pointer text-xs font-semibold text-sky-200">
          <Info className="mr-1 inline h-3.5 w-3.5" />
          An toàn ngoài đời thật (SGK)
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {NA_CL_SAFETY_NOTE_VI}
        </p>
      </details>

      {/* Trạng thái lọ natri / bình clo liên quan (để biết đang ở đâu) */}
      {kind !== 'chlorine-flask' && flaskInstance && (
        <p className="text-xs text-slate-400">
          Bình khí clo đang ở bước {Math.min(expState.stepIndex + 1, 8)}/8
          {expState.reactionRunning ? ' — phản ứng đang cháy!' : ''}
          {expState.reactionDone ? ' — phản ứng đã xong.' : ''}
        </p>
      )}
      {kind !== 'sodium-bottle' && sodiumInstance && (
        <p className="text-xs text-slate-400">
          Lọ natri: {sodiumInstance.instanceState.naClSodiumCapOpen ? 'đang mở nắp' : 'đang đậy kín'}
          {expState.sodiumMassG !== null ? ` — mẩu đã chọn ${expState.sodiumMassG} g` : ''}.
        </p>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Chọn khối lượng mẩu natri                                           */
/* ------------------------------------------------------------------ */

function MassSelector({
  mass,
  onChoose,
  disabled,
}: {
  mass: number | null;
  onChoose: (m: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-slate-200">
        Khối lượng mẩu natri (chuẩn 0,5 g — cỡ hạt đậu):
      </p>
      <div className="flex flex-wrap gap-1.5">
        {NA_CL_MASS_OPTIONS_G.map((m) => {
          const level = massDangerLevel(m);
          const selected = mass === m;
          return (
            <button
              key={m}
              type="button"
              disabled={disabled}
              onClick={() => onChoose(m)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40 ${
                selected
                  ? level === 'red'
                    ? 'border-red-400 bg-red-500/25 text-red-100'
                    : level === 'amber'
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                  : 'border-slate-500/40 bg-slate-500/10 text-slate-100 hover:bg-slate-500/20'
              }`}
            >
              {m} g{selected ? ' ✓' : ''}
              {m === 0.5 ? ' (chuẩn)' : ''}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">
        Trên 1 g → cảnh báo vàng + tít tít. Từ 2 g trở lên → mức đỏ, bình nứt vỡ.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Nút hành động theo bước hiện tại                                     */
/* ------------------------------------------------------------------ */

function StepActionArea({
  state,
  litLampOnBench,
  toolsReady,
  grabToolsReady,
  tongsHoldingSodium,
  spoonLoaded,
  spoonOnBench,
  onAction,
  onEnsureTools,
}: {
  state: NaClState;
  litLampOnBench: boolean;
  /** Đủ dao + kẹp + muỗng — chỉ để ghi chú (muỗng sẽ cần ở bước 2),
      KHÔNG dùng làm điều kiện khóa nút lấy natri nữa. */
  toolsReady: boolean;
  /** Chỉ cần dao + kẹp để gắp natri (điều kiện mới cho bước 1). */
  grabToolsReady: boolean;
  /** Kẹp có đang giữ mẩu natri không (gợi ý ở bước 2). */
  tongsHoldingSodium: boolean;
  /** Muỗng đốt đã đựng mẩu natri chưa. */
  spoonLoaded: boolean;
  /** Muỗng đốt có trên bàn không. */
  spoonOnBench: boolean;
  onAction: (a: NaClAction) => void;
  onEnsureTools: () => void;
}) {
  const step = state.stepIndex;
  if (step >= 8) {
    return (
      <p className="rounded-lg border border-emerald-400/60 bg-emerald-500/10 px-3 py-2 text-center text-sm font-bold text-emerald-200">
        ✅ Thí nghiệm hoàn thành! 2Na + Cl₂ → 2NaCl
      </p>
    );
  }
  switch (step) {
    case 0:
      return (
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => onAction({ type: 'toggle-ppe' })}
        >
          🥽 Bật kính bảo hộ + găng tay nitrile
        </button>
      );
    case 1:
      return (
        <div className="space-y-1.5">
          {/* SỬA (lỗi Preview vòng 2, 05/12/2026): bước lấy natri chỉ cần
              dao + kẹp (grabToolsReady), không cần muỗng đốt — trước đây
              nút bị khóa khi chưa có muỗng trên bàn, và engine chặn
              take-sodium vì toolsReady đòi cả muỗng, nên bấm nút mà kẹp
              vẫn trống. */}
          {!grabToolsReady && (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={onEnsureTools}
            >
              🧰 Đặt dao + kẹp gắp + muỗng đốt lên bàn
            </button>
          )}
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'take-sodium', toolsReady: grabToolsReady })}
            disabled={state.sodiumMassG === null || !grabToolsReady}
          >
            🔪 Cắt mẩu natri + gắp bằng kẹp kim loại dài
          </button>
          {!grabToolsReady && (
            <p className="text-xs text-amber-300">
              Cần dao cắt natri + kẹp gắp trên bàn — bấm nút "Đặt dao + kẹp
              gắp + muỗng đốt" ở trên trước. (Muỗng đốt chỉ cần ở bước sau,
              khi đặt mẩu vào muỗng để đun.)
            </p>
          )}
          {state.sodiumMassG === null && (
            <p className="text-xs text-amber-300">
              Chọn khối lượng mẩu natri ở dưới trước (chuẩn 0,5 g).
            </p>
          )}
          {grabToolsReady && !toolsReady && (
            <p className="text-xs text-slate-400">
              Muỗng đốt chưa có trên bàn — sẽ cần ở bước 2 để đặt mẩu vào
              muỗng rồi đun (bấm nút đặt dụng cụ ở trên để đặt thêm).
            </p>
          )}
        </div>
      );
    case 2:
      return (
        <div className="space-y-1.5">
          {/* SỬA (lỗi Preview vòng 2, 05/12/2026): sau khi gắp được natri,
              gợi ý rõ phải đặt mẩu lên muỗng đốt trước khi đun; nếu chưa
              có muỗng trên bàn thì hiện nút đặt muỗng. Không khóa nút đun
              (engine vẫn cho đun mẩu đang giữ bằng kẹp — như ngoài đời). */}
          {tongsHoldingSodium && !spoonLoaded && (
            <p className="rounded-lg border border-amber-400/60 bg-amber-500/10 px-2.5 py-2 text-xs leading-relaxed text-amber-100">
              🔧 Kẹp đang giữ mẩu natri — kéo kẹp tới muỗng đốt (hoặc bấm
              nút "Thả mẫu Na" trong panel kẹp) để đặt mẩu vào muỗng rồi
              mới đun.
            </p>
          )}
          {!spoonOnBench && (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={onEnsureTools}
            >
              🥄 Đặt muỗng đốt lên bàn
            </button>
          )}
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'heat-sodium', lampLit: litLampOnBench })}
          >
            🔥 Đun mẩu natri trên đèn cồn cho nóng chảy
          </button>
          {!litLampOnBench && (
            <p className="text-xs text-amber-300">
              Đèn cồn đang tắt — đặt đèn cồn (OL3D-EQP-ALC-0001) lên bàn và
              bấm vào đèn để châm lửa trước.
            </p>
          )}
        </div>
      );
    case 3:
      return (
        <div className="space-y-1.5">
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'open-flask' })}
          >
            🔓 Mở nút bình clo
          </button>
          <p className="text-xs text-amber-300">
            Mở bình thì hiện cảnh báo khí 3 giây — khí clo độc, tránh hít
            phải, mở cửa thông gió.
          </p>
        </div>
      );
    case 4:
      return (
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => onAction({ type: 'insert-sodium' })}
        >
          ⚡ Đưa NHANH muỗng đốt vào bình clo
        </button>
      );
    case 5: {
      const pct = Math.round((state.reactionProgress ?? 0) * 100);
      return (
        <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-2">
          <p className="text-xs font-bold text-amber-200">
            🔥 Natri đang cháy trong khí clo… {pct}%
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-700">
            <div
              className="h-full bg-gradient-to-r from-orange-400 to-yellow-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-amber-200/80">
            Không mở bình khi đang phản ứng — đợi cháy hết rồi bình nguội hẳn.
          </p>
        </div>
      );
    }
    case 6:
      return (
        <div className="space-y-1.5">
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'open-flask' })}
            disabled={!state.cooled}
          >
            🔓 Mở bình (đã nguội)
          </button>
          {!state.cooled && (
            <p className="text-xs text-amber-300">
              Bình còn nóng — đợi nguội hẳn rồi mới mở bình.
            </p>
          )}
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'show-crystals-on-dish' })}
            disabled={!state.cooled || !state.flaskOpen}
          >
            🍽️ Bày tinh thể NaCl lên đĩa thủy tinh
          </button>
        </div>
      );
    case 7:
      return (
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => onAction({ type: 'cleanup' })}
        >
          🧹 Đậy kín lọ natri + bình clo (dọn dẹp)
        </button>
      );
    default:
      return null;
  }
}
