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
  FE_CL_REACTION,
  FE_CL_SAFETY_NOTE_VI,
  FE_CL_STEPS,
  feClStateFromInstance,
  feClStoichForStandardWire,
  initialFeClState,
  type FeClAction,
  type FeClState,
} from '../../phong-lab-3d/sat-clo/dong-co';
import {
  FE_WATER_SPRAY_ML,
  FE_WIRE_MASS_G,
  formatFeClGrams,
  formatFeClMoles,
  testFeCl3Solution,
} from '../../phong-lab-3d/sat-clo/luong-chat';

/**
 * Bảng điều khiển thí nghiệm Dây sắt cháy trong khí Clo
 * (2Fe + 3Cl₂ → 2FeCl₃) trong device sheet của viewport (chỉ đọc
 * instanceState + gọi callback — KHÔNG tự ghi instanceState, để việc
 * chạy máy trạng thái do LabViewport3D quản qua feClReduce).
 *
 * Bám mẫu NaClControls.tsx. Các dạng:
 *  - Bình khí clo (chlorine-flask): toàn bộ quy trình 9 bước, bật/tắt
 *    đồ bảo hộ, thử các tình huống sai, thẻ kết quả (kèm các
 *    bước tính định lượng).
 *  - Dây sắt cuộn lò xo (iron-wire-coil): chuẩn bị dây (gắn mẩu than,
 *    lớp cát, kẹp giữ) + đốt nóng đỏ trên đèn cồn.
 *  - Bình tia (wash-bottle): phun nước hòa tan FeCl₃ thành dung dịch
 *    đỏ nâu + thử quỳ tím.
 *  - Dụng cụ (tool): giải thích nguyên lý hoạt động thật + bước nào dùng.
 *
 * Bình khí clo, đèn cồn, kẹp gắp DÙNG CHUNG với thí nghiệm
 * Natri + Clo — panel này chỉ thêm quy trình sắt + clo, không làm lại
 * các panel đã có.
 */

export type FeClControlsKind =
  | 'chlorine-flask'
  | 'iron-wire-coil'
  | 'tool';

export interface FeClControlsProps {
  instance: SceneInstance;
  kind: FeClControlsKind;
  /** Tên + nguyên lý hoạt động của dụng cụ (kind === 'tool'). */
  toolTitle?: string;
  toolInfo?: string;
  /** Bình khí clo đang làm thí nghiệm (null = chưa đặt lên bàn). */
  flaskInstance: SceneInstance | null;
  /** Dây sắt cuộn lò xo trên bàn (null = chưa đặt). */
  wireInstance: SceneInstance | null;
  /** Bình tia trên bàn (null = chưa đặt). */
  washBottleInstance: SceneInstance | null;
  /** Có đèn cồn nào trên bàn đang cháy không. */
  litLampOnBench: boolean;
  /** Có kẹp gắp kim loại dài trên bàn để giữ dây sắt không. */
  toolsReady: boolean;
  /** Có bình tia trên bàn để phun nước không. */
  washBottleReady: boolean;
  /** Chạy một hành động của máy trạng thái trên bình clo. */
  onAction: (action: FeClAction) => void;
  /** Đặt các dụng cụ còn thiếu (dây sắt + bình tia + kẹp gắp) cạnh bình clo. */
  onEnsureTools: () => void;
  /** Đặt thêm 1 dụng cụ từ catalog cạnh bình clo (VD: bình clo, bình tia). */
  onSpawnEquipment: (assetId: string) => void;
  onReset: () => void;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_DANGER =
  'w-full rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40';

export const FeClControls: React.FC<FeClControlsProps> = ({
  instance,
  kind,
  toolTitle,
  toolInfo,
  flaskInstance,
  wireInstance,
  washBottleInstance,
  litLampOnBench,
  toolsReady,
  washBottleReady,
  onAction,
  onEnsureTools,
  onSpawnEquipment,
  onReset,
}) => {
  const expState: FeClState = flaskInstance
    ? feClStateFromInstance(flaskInstance.instanceState)
    : initialFeClState();
  const step = expState.stepIndex;
  const hasFlask = flaskInstance !== null;
  const stoich = feClStoichForStandardWire();
  const solutionTest = testFeCl3Solution();

  const stepAction = (action: FeClAction) => {
    if (!hasFlask) return;
    onAction(action);
  };

  return (
    <div className="space-y-3">
      {/* Tiêu đề chung */}
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-orange-300" />
        <span className="text-sm font-semibold text-slate-100">
          {kind === 'chlorine-flask'
            ? 'Thí nghiệm Dây sắt + Clo → Sắt(III) chloride'
            : kind === 'iron-wire-coil'
              ? 'Dây sắt cuộn lò xo'
              : (toolTitle ?? 'Dụng cụ thí nghiệm')}
        </span>
        <span className="ml-auto rounded-full bg-orange-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-orange-200">
          2Fe + 3Cl₂ → 2FeCl₃
        </span>
      </div>

      {/* ---------- Dụng cụ: nguyên lý hoạt động thật ---------- */}
      {kind === 'tool' && (
        <p className="text-xs leading-relaxed text-slate-300">{toolInfo}</p>
      )}

      {/* ---------- Dây sắt cuộn lò xo: chuẩn bị + đốt nóng ---------- */}
      {kind === 'iron-wire-coil' && (
        <>
          <p className="text-xs leading-relaxed text-slate-300">
            Dây sắt mỏng Ø ~1 mm, dài ~15 cm, cuộn thành hình lò xo dài ~3 cm
            (khối lượng ~1 g — ước tính theo SGK + tính toán, SGK không quy
            định số gam). Đầu dây gắn một mẩu than nhỏ (~0,2 g) làm mồi lửa:
            than cháy trước tạo nhiệt độ đủ lớn cho sắt cháy. Dùng kẹp gắp
            kim loại dài giữ đầu trên của dây khi hơ nóng và đưa vào bình.
          </p>
          <div className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2 text-xs leading-relaxed text-slate-200">
            <b>Định lượng (dây chuẩn ~1 g):</b> n(Fe) = 1 / 56 ={' '}
            {formatFeClMoles(stoich.feMoles)}; n(Cl₂) trong bình 250 mL ={' '}
            {formatFeClMoles(stoich.cl2Moles)} → Cl₂ là <b>chất hết</b>, dây
            cháy hết tối đa ~0,38 g (làm tròn ~0,4 g), còn dư{' '}
            {formatFeClGrams(stoich.feRemainingG)} Fe chưa cháy; FeCl₃ tạo
            thành {formatFeClGrams(stoich.feCl3MassG)}.
          </div>
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => stepAction({ type: 'prepare-wire', toolsReady })}
            disabled={!hasFlask || expState.wireReady}
          >
            {expState.wireReady
              ? '✅ Dây sắt đã chuẩn bị xong'
              : '🔧 Gắn mẩu than + lót cát + kẹp giữ dây sắt'}
          </button>
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => stepAction({ type: 'heat-wire', lampLit: litLampOnBench })}
            disabled={!hasFlask || !expState.wireReady || expState.wireHeated}
          >
            {expState.wireHeated
              ? '✅ Dây sắt đã nóng đỏ'
              : '🔥 Đốt nóng đỏ dây sắt trên đèn cồn'}
          </button>
          {!hasFlask && (
            <p className="text-xs text-amber-300">
              Đặt bình khí clo lên bàn trước để bắt đầu thí nghiệm Sắt + Clo.
            </p>
          )}
          <button
            type="button"
            className={BTN_DANGER}
            onClick={() => stepAction({ type: 'grab-wire-bare-cursor' })}
            disabled={!hasFlask}
          >
            ⚠️ Thử cầm trực tiếp dây sắt nóng bằng chuột (SAI — mức đỏ)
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
                  Bước {Math.min(step + 1, 9)} / 9
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-700/60">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${(Math.min(step, 9) / 9) * 100}%` }}
                  />
                </div>
              </div>
              {step >= 9 ? (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/10 px-2 py-1.5 text-xs leading-relaxed text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <b>✅ Đã hoàn thành thí nghiệm — 9/9 bước</b>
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
                    <b>{FE_CL_STEPS[step].title}</b>
                    <span className="block text-amber-200/90">
                      {FE_CL_STEPS[step].hint}
                    </span>
                  </span>
                </div>
              )}

              {/* Nút hành động theo bước hiện tại */}
              <StepActionArea
                state={expState}
                litLampOnBench={litLampOnBench}
                toolsReady={toolsReady}
                washBottleReady={washBottleReady}
                onAction={stepAction}
                onEnsureTools={onEnsureTools}
              />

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
                    2Fe + 3Cl₂ → 2FeCl₃
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-slate-200">
                    {FE_CL_REACTION.observations.map((o) => (
                      <li key={o}>• {o}</li>
                    ))}
                  </ul>
                  {/* Các bước tính định lượng (dây chuẩn ~1 g) */}
                  <div className="mt-2 rounded-lg bg-slate-900/50 px-2.5 py-2 text-[11.5px] leading-relaxed text-slate-200">
                    <b className="text-slate-100">Các bước tính (dây sắt ~1 g):</b>
                    <br />
                    Bước 1 — Đổi ra mol: n(Fe) = 1 / 56 ={' '}
                    {formatFeClMoles(stoich.feMoles)}; n(Cl₂) = 0,250 / 24,79
                    = {formatFeClMoles(stoich.cl2Moles)}
                    <br />
                    Bước 2 — Tìm chất hết: n(Fe)/2 ={' '}
                    {(stoich.feMoles / 2).toFixed(4)} &gt; n(Cl₂)/3 ={' '}
                    {(stoich.cl2Moles / 3).toFixed(4)} → <b>Cl₂ hết, Fe dư</b>
                    <br />
                    Bước 3 — Sản phẩm (tính theo Cl₂): m(FeCl₃) ={' '}
                    {formatFeClMoles(stoich.feCl3Moles)} × 162,5 ={' '}
                    {formatFeClGrams(stoich.feCl3MassG)}
                    <br />
                    Bước 4 — Chất dư: Fe đã cháy{' '}
                    {formatFeClGrams(stoich.feReactedG)}, còn dư{' '}
                    {formatFeClGrams(stoich.feRemainingG)} (dây cháy dở);
                    Cl₂ còn dư {Math.round(stoich.cl2RemainingMl)} mL
                    <br />
                    Điểm vừa đủ: dây sắt <b>0,38 g</b> cho bình clo 250 mL
                    (hiển thị làm tròn ~0,4 g). Cho thêm sắt không làm thêm
                    được FeCl₃ vì clo đã hết.
                  </div>
                  {expState.dissolved ? (
                    <p className="mt-2 text-xs text-emerald-200">
                      ✅ Đã hòa tan FeCl₃ — dung dịch màu đỏ nâu, pH ≈{' '}
                      {solutionTest.phRange} (quỳ tím xanh → đỏ).
                    </p>
                  ) : expState.cooled ? (
                    <p className="mt-2 text-xs text-amber-200">
                      ✅ Bình đã nguội — có thể phun nước hòa tan FeCl₃.
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-amber-200">
                      ⏳ Bình đang nguội dần — đợi nguội hẳn rồi mới phun nước.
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
                    onClick={() => stepAction({ type: 'grab-wire-bare-cursor' })}
                  >
                    Cầm trực tiếp dây sắt nóng bằng chuột (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'leave-flask-open' })}
                  >
                    Để bình mở miệng trong lúc phản ứng (mức đỏ)
                  </button>
                  <button
                    type="button"
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'spray-water', washBottleReady })}
                  >
                    Phun nước khi bình còn nóng (mức đỏ — chỉ thử được khi bình chưa nguội)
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
                    className={BTN_DANGER}
                    onClick={() => stepAction({ type: 'flammables-near' })}
                  >
                    Đặt dây sắt nóng gần vật dễ cháy (mức đỏ)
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
                🔄 Làm lại thí nghiệm Sắt + Clo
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
          {FE_CL_SAFETY_NOTE_VI}
        </p>
      </details>

      {/* Trạng thái dây sắt / bình tia liên quan (để biết đang ở đâu) */}
      {kind !== 'chlorine-flask' && flaskInstance && (
        <p className="text-xs text-slate-400">
          Bình khí clo đang ở bước {Math.min(expState.stepIndex + 1, 9)}/9
          {expState.reactionRunning ? ' — phản ứng đang cháy!' : ''}
          {expState.reactionDone ? ' — phản ứng đã xong.' : ''}
        </p>
      )}
      {kind !== 'iron-wire-coil' && wireInstance && (
        <p className="text-xs text-slate-400">
          Dây sắt: {wireInstance.instanceState.feClCharcoalAttached ? 'đã gắn mẩu than' : 'chưa gắn mẩu than'}
          {wireInstance.instanceState.feClWireHeated ? ' — đã nóng đỏ' : ''}.
        </p>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Nút hành động theo bước hiện tại                                     */
/* ------------------------------------------------------------------ */

function StepActionArea({
  state,
  litLampOnBench,
  toolsReady,
  washBottleReady,
  onAction,
  onEnsureTools,
}: {
  state: FeClState;
  litLampOnBench: boolean;
  toolsReady: boolean;
  washBottleReady: boolean;
  onAction: (a: FeClAction) => void;
  onEnsureTools: () => void;
}) {
  const step = state.stepIndex;
  if (step >= 9) {
    return (
      <p className="rounded-lg border border-emerald-400/60 bg-emerald-500/10 px-3 py-2 text-center text-sm font-bold text-emerald-200">
        ✅ Thí nghiệm hoàn thành! 2Fe + 3Cl₂ → 2FeCl₃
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
          {!toolsReady && (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={onEnsureTools}
            >
              🧰 Đặt dây sắt + bình tia + kẹp gắp lên bàn
            </button>
          )}
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'prepare-wire', toolsReady })}
            disabled={!toolsReady}
          >
            🔧 Gắn mẩu than + lót cát + kẹp giữ dây sắt
          </button>
          {!toolsReady && (
            <p className="text-xs text-amber-300">
              Cần kẹp gắp kim loại dài trên bàn — bấm nút "Đặt dây sắt + bình
              tia + kẹp gắp" ở trên trước.
            </p>
          )}
        </div>
      );
    case 2:
      return (
        <div className="space-y-1.5">
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'heat-wire', lampLit: litLampOnBench })}
          >
            🔥 Đốt nóng đỏ dây sắt trên đèn cồn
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
          onClick={() => onAction({ type: 'insert-wire' })}
        >
          ⚡ Đưa NHANH dây sắt nóng đỏ vào bình clo
        </button>
      );
    case 5: {
      const pct = Math.round((state.reactionProgress ?? 0) * 100);
      return (
        <div className="rounded-lg border border-orange-400/50 bg-orange-500/10 px-3 py-2">
          <p className="text-xs font-bold text-orange-200">
            🔥 Dây sắt đang cháy trong khí clo… {pct}%
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-700">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-red-400"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-orange-200/80">
            Không mở bình khi đang phản ứng — đợi cháy hết rồi bình nguội hẳn.
          </p>
        </div>
      );
    }
    case 6:
      return (
        <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-2">
          <p className="text-xs font-bold text-amber-200">
            ⏳ Bình đang nguội dần — đợi nguội hẳn rồi mới phun nước.
          </p>
          <p className="mt-1 text-[11px] text-amber-200/80">
            Phun nước khi bình còn nóng sẽ gây sốc nhiệt, bình có thể nứt vỡ
            (mức đỏ).
          </p>
        </div>
      );
    case 7:
      return (
        <div className="space-y-1.5">
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={() => onAction({ type: 'spray-water', washBottleReady })}
            disabled={!washBottleReady}
          >
            💦 Phun nước hòa tan FeCl₃ (10 mL)
          </button>
          {!washBottleReady && (
            <p className="text-xs text-amber-300">
              Đặt bình tia (wash bottle) lên bàn trước — bấm nút "Đặt dây sắt
              + bình tia + kẹp gắp" ở bước 2 nếu chưa có.
            </p>
          )}
        </div>
      );
    case 8:
      return (
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => onAction({ type: 'cleanup' })}
        >
          🧹 Đậy kín bình clo + cất dụng cụ (dọn dẹp)
        </button>
      );
    default:
      return null;
  }
}
