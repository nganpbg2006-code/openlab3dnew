import React from 'react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  LIQUID_REACTIONS,
  NO_REACTION_MESSAGE,
  TUBE_REACTIONS,
  reactionTemperatureAt,
  resolveTubeReaction,
} from '../../phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  buildStoichCardData,
} from '../../phong-lab-3d/hoa-chat/dinh-luong';
import { vesselStoichForCard } from '../../phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import { resolveFeAgNO3Stoichiometry, BENT_IRON_BASE_MASS_G } from '../../phong-lab-3d/fe-agno3-3d';

interface ReactionResultCardProps {
  /** Bình/ống nghiệm đang chọn. */
  instance: SceneInstance;
  /** Tên hiển thị của bình (vd "Cốc thủy tinh 250 ml"). */
  vesselName: string;
  /** Nút "Rửa ống nghiệm đang chọn" gọi về. */
  onWash: () => void;
}

/**
 * Thẻ Kết Quả Phản Ứng — hiển thị rõ 3 trạng thái:
 *   - [Xảy ra phản ứng] (xanh lá)
 *   - [Không xảy ra phản ứng] (xám)
 *   - [Cần thêm điều kiện: Đun nóng / Nước] (vàng)
 * Kèm phương trình cân bằng chuẩn, trạng thái tỉ lệ mol (Fe+AgNO3, Fe+Br2),
 * hiện tượng, nhiệt độ và lịch sử chuỗi phản ứng nối tiếp (Bước 1 -> Bước 2 -> ...).
 */
export const ReactionResultCard: React.FC<ReactionResultCardProps> = ({
  instance,
  vesselName,
  onWash,
}) => {
  const st = instance.instanceState;
  const reaction = st.vesselGasReaction ?? 'none';
  const liquidReaction = st.liquidReaction ?? 'none';
  const progress = Math.max(0, Math.min(1, st.reactionProgress ?? 0));
  const cascadeHistory = st.vesselCascadeHistory ?? [];
  const hasSolid =
    (st.vesselSolidType ?? 'none') !== 'none' ||
    (st.vesselSecondSolidType ?? 'none') !== 'none' ||
    (st.vesselPrecipitate ?? 'none') !== 'none';
  const hasLiquid = (st.liquidLevelMl ?? 0) > 0.3;

  const noRx =
    reaction === 'none' &&
    liquidReaction === 'none' &&
    cascadeHistory.length === 0 &&
    (hasSolid || hasLiquid)
      ? resolveTubeReaction(
          st.vesselSolidType ?? 'none',
          st.vesselSecondSolidType ?? 'none',
          st.liquidSubstance,
          st.liquidLevelMl ?? 0,
          Boolean(st.vesselHeating),
          { h2so4Concentrated: Boolean(st.h2so4Concentrated) },
        ).noReaction
      : undefined;

  if (
    reaction === 'none' &&
    liquidReaction === 'none' &&
    cascadeHistory.length === 0 &&
    !st.vesselReactionStatus &&
    !noRx &&
    !hasSolid &&
    !hasLiquid
  ) {
    return null;
  }

  const spec = reaction !== 'none' ? TUBE_REACTIONS[reaction] : null;
  const liqSpec = !spec && liquidReaction !== 'none' ? LIQUID_REACTIONS[liquidReaction] : null;
  const tempC = spec
    ? reactionTemperatureAt(spec, progress)
    : (st.temperatureC ?? liqSpec?.tempEndC ?? 25);
  const done = progress >= 0.999;

  // Xác định 3 trạng thái UI rõ ràng
  const uiStatus: 'reacted' | 'needs-condition' | 'no-reaction' | 'idle' =
    reaction !== 'none' || liquidReaction !== 'none' || cascadeHistory.length > 0 || st.vesselReactionStatus === 'reacted'
      ? 'reacted'
      : st.vesselReactionStatus === 'needs-condition' || noRx?.statusType === 'needs-condition'
        ? 'needs-condition'
        : st.vesselReactionStatus === 'no-reaction' || Boolean(noRx)
          ? 'no-reaction'
          : 'idle';

  const conditionHint = st.vesselConditionHint ?? noRx?.conditionNeeded;
  const noReactionReason = st.vesselNoReactionReason ?? noRx?.note ?? noRx?.reason;

  // Trạng thái tỉ lệ mol cho Fe + AgNO3 hoặc Fe + Br2
  const feStoich =
    reaction === 'fe-agno3'
      ? resolveFeAgNO3Stoichiometry({
          ironMassG:
            st.ironSampleMassG ??
            st.vesselReactionStartMassG ??
            st.vesselSolidMassG ??
            BENT_IRON_BASE_MASS_G,
          agNO3Mmol: st.ironAgNO3AgMmol ?? st.phAgMmol,
          ratioMode: st.ironAgNO3RatioMode ?? 'auto',
          molarRatioK: st.ironAgNO3MolarRatioK,
          excessAgNO3: Boolean(st.ironAgNO3Excess),
        })
      : null;

  let ratioBadge: string | null = null;
  if (feStoich) {
    ratioBadge = feStoich.statusLabelVi;
  } else if (reaction === 'fe-br2') {
    const mFe = st.vesselReactionStartMassG ?? st.vesselSolidMassG ?? 0;
    const nFe = mFe > 0 ? (mFe / 56) * 1000 : 0;
    const nBr2 = st.phBr2Mmol ?? 0;
    if (nFe > 0 && nBr2 > 0) {
      const k = nBr2 / nFe;
      ratioBadge =
        k < 1
          ? `Thiếu Br₂ / Fe dư (k = ${k.toFixed(2)})`
          : k > 1.55
            ? `Br₂ dư tạo FeBr₃ (k = ${k.toFixed(2)})`
            : `Vừa đủ tạo FeBr₃ (k = ${k.toFixed(2)})`;
    }
  } else if (cascadeHistory.length > 0) {
    ratioBadge = cascadeHistory.find((s) => s.ratioStatus)?.ratioStatus ?? null;
  }

  const stoich = vesselStoichForCard(st);
  const stoichCard = stoich ? buildStoichCardData(stoich) : null;

  return (
    <div className="rounded-2xl border border-white/25 bg-slate-900/90 shadow-xl p-3 space-y-2 text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold tracking-wide">🧪 KẾT QUẢ PHẢN ỨNG</span>
        <span className="text-[10px] text-slate-300 truncate max-w-[45%]" title={vesselName}>
          {vesselName}
        </span>
      </div>

      {/* Thẻ trạng thái 3 mức: Xảy ra / Không xảy ra / Cần thêm điều kiện */}
      {uiStatus !== 'idle' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {uiStatus === 'reacted' && (
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40">
              ✅ Xảy ra phản ứng
            </span>
          )}
          {uiStatus === 'no-reaction' && (
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-600/50 text-slate-200 border border-slate-400/40">
              ⛔ Không xảy ra phản ứng
            </span>
          )}
          {uiStatus === 'needs-condition' && (
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/40">
              ⚠️ Cần thêm điều kiện{conditionHint ? `: ${conditionHint}` : ''}
            </span>
          )}
          {ratioBadge && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/20 text-cyan-200 border border-cyan-400/35">
              ⚖️ {ratioBadge}
            </span>
          )}
        </div>
      )}

      {spec && (
        <>
          <div className="font-mono text-[13px] font-bold text-emerald-200 leading-snug">
            {feStoich ? feStoich.equationDisplay : (stoich?.solution.equation ?? spec.equation)}
          </div>
          {feStoich?.equationSecondary && (
            <div className="font-mono text-[11px] text-emerald-300/90 leading-snug">
              Giai đoạn 2: {feStoich.equationSecondary}
            </div>
          )}
          <div className="text-[11px] text-slate-200">{spec.nameVi}</div>
          {feStoich ? (
            <div className="space-y-1 text-[11px] text-slate-200">
              <div>{feStoich.phenomenonVi}</div>
              <div className="text-[10.5px] text-slate-300 italic">
                {feStoich.explanationVi}
              </div>
              <div className="text-[10.5px] text-cyan-200">
                <span className="font-semibold">Sản phẩm:</span>{' '}
                {feStoich.productsListVi.join('; ')}
              </div>
            </div>
          ) : (
            <ul className="text-[11px] text-slate-200 space-y-0.5 list-disc pl-4">
              {spec.observations.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`px-1.5 py-0.5 rounded-full font-bold ${
                spec.thermal === 'tỏa nhiệt'
                  ? 'bg-orange-500/30 text-orange-200'
                  : spec.thermal === 'thu nhiệt'
                    ? 'bg-amber-500/30 text-amber-200'
                    : 'bg-sky-500/30 text-sky-200'
              }`}
            >
              {spec.thermal === 'tỏa nhiệt'
                ? '🔥 Tỏa nhiệt'
                : spec.thermal === 'thu nhiệt'
                  ? '🔥 Cần đun nóng (thu nhiệt)'
                  : '🌡️ Nhiệt độ gần như không đổi'}
            </span>
            {spec.toxicGas && (
              <span className="px-1.5 py-0.5 rounded-full font-bold bg-rose-500/30 text-rose-200 border border-rose-400/40">
                ⚠️ Khí độc {spec.toxicGas}
              </span>
            )}
            <span className="font-mono">
              {tempC.toFixed(0)} °C
              <span className="text-slate-300">
                {' '}
                ({spec.tempStartC} → {spec.tempEndC} °C)
              </span>
            </span>
          </div>
          {spec.note && (
            <div className="text-[10.5px] text-amber-200 bg-amber-500/15 border border-amber-300/30 rounded-lg px-2 py-1">
              ℹ️ {spec.note}
            </div>
          )}
          {reaction === 'naoh-cuso4' &&
            (st.vesselSolidType === 'cuo' || st.vesselSecondSolidType === 'cuo') && (
              <div className="text-[10.5px] text-emerald-200 bg-emerald-500/15 border border-emerald-300/30 rounded-lg px-2 py-1">
                🔥 Nhiệt phân nối tiếp hoàn tất: Cu(OH)₂ —(t°)→ CuO↓ (đen) + H₂O
              </div>
            )}
          <div>
            <div className="flex justify-between text-[10px] text-slate-300">
              <span>Tiến trình phản ứng</span>
              <span>{done ? 'Đã hoàn tất' : `Đang diễn ra — ${Math.round(progress * 100)}%`}</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/20 overflow-hidden mt-0.5">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        </>
      )}

      {liqSpec && !spec && (
        <>
          <div className="font-mono text-[13px] font-bold text-sky-200 leading-snug">
            {liqSpec.equation}
          </div>
          <div className="text-[11px] text-slate-200">{liqSpec.nameVi}</div>
          <ul className="text-[11px] text-slate-200 space-y-0.5 list-disc pl-4">
            {liqSpec.observations.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="px-1.5 py-0.5 rounded-full font-bold bg-sky-500/30 text-sky-200">
              {liqSpec.thermal === 'tỏa nhiệt' ? '🔥 Tỏa nhiệt nhẹ' : '🌡️ Nhiệt độ gần như không đổi'}
            </span>
            <span className="font-mono">{liqSpec.tempEndC} °C</span>
          </div>
        </>
      )}

      {/* Chuỗi phản ứng nối tiếp (Bước 1 -> Bước 2 -> ...) */}
      {cascadeHistory.length > 0 && (
        <div className="rounded-xl border border-emerald-300/30 bg-emerald-950/35 p-2 space-y-1.5">
          <div className="text-[10.5px] font-bold text-emerald-200 flex items-center justify-between">
            <span>🔗 CHUỖI PHẢN ỨNG ({cascadeHistory.length} bước)</span>
            {!spec && !liqSpec && (
              <span className="font-mono text-[10px] text-slate-300">{tempC.toFixed(0)} °C</span>
            )}
          </div>
          <div className="space-y-1.5">
            {cascadeHistory.map((step) => (
              <div
                key={`${step.stepNumber}-${step.reactionId}`}
                className="rounded-lg bg-slate-900/55 border border-white/10 px-2 py-1.5 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-emerald-300">
                    Bước {step.stepNumber} · {step.triggerLabel}
                  </span>
                  {step.toxicGas && (
                    <span className="px-1.5 py-0.2 rounded bg-rose-500/30 text-rose-200 font-bold">
                      ⚠️ Khí độc {step.toxicGas}
                    </span>
                  )}
                </div>
                <div className="font-mono text-[12px] font-bold text-emerald-100 leading-snug">
                  {step.equation}
                </div>
                <div className="text-[10.5px] text-slate-200">{step.observation}</div>
                {step.explanation && (
                  <div className="text-[10px] text-slate-300 italic">{step.explanation}</div>
                )}
                <div className="text-[10px] text-cyan-200">
                  Sản phẩm: {step.productsSummary}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(uiStatus === 'no-reaction' || uiStatus === 'needs-condition') && (
        <div
          className={`text-[11px] rounded-lg px-2 py-1.5 border ${
            uiStatus === 'needs-condition'
              ? 'text-amber-100 bg-amber-500/15 border-amber-300/35'
              : 'text-slate-200 bg-slate-800/70 border-slate-500/40'
          }`}
        >
          <div className="font-bold">
            {uiStatus === 'needs-condition'
              ? `Chưa đủ điều kiện${conditionHint ? ` (cần thêm: ${conditionHint})` : ''}`
              : NO_REACTION_MESSAGE}
          </div>
          {noReactionReason && (
            <div className="mt-0.5 opacity-95">{noReactionReason}</div>
          )}
        </div>
      )}

      {/* Định lượng — 4 bước tính (SGK) */}
      {stoichCard && (
        <div className="rounded-xl border border-amber-300/30 bg-amber-500/10 p-2.5 space-y-1.5">
          <div className="text-[11px] font-bold text-amber-200">
            📐 ĐỊNH LƯỢNG — 4 BƯỚC TÍNH
          </div>
          <div className="text-[11px] text-slate-200">{stoichCard.inputLine}</div>
          {stoichCard.insufficientNote ? (
            <div className="text-[11px] text-amber-200">
              {stoichCard.insufficientNote}
            </div>
          ) : (
            <>
              <ol className="text-[11px] text-slate-200 space-y-1 list-decimal pl-4">
                <li>
                  <span className="font-semibold text-slate-100">
                    Đổi ra mol:{' '}
                  </span>
                  {stoichCard.step1Lines.join('; ')}
                </li>
                <li>
                  <span className="font-semibold text-slate-100">
                    Chất hết / chất dư:{' '}
                  </span>
                  {stoichCard.step2Line}
                </li>
                <li>
                  <span className="font-semibold text-slate-100">
                    Sản phẩm (theo chất hết):{' '}
                  </span>
                  {stoichCard.step3Lines.join('; ')}
                </li>
                <li>
                  <span className="font-semibold text-slate-100">
                    Chất dư:{' '}
                  </span>
                  {stoichCard.step4Lines.join('; ')}
                </li>
              </ol>
              <div className="text-[11px] text-slate-200">
                {stoichCard.phLine}
              </div>
              <div className="text-[11px] text-slate-200">
                {stoichCard.litmusLine}
              </div>
              {stoichCard.hints.map((h) => (
                <div
                  key={h}
                  className="text-[11px] text-amber-200 bg-amber-500/15 rounded-lg px-2 py-1"
                >
                  💡 {h}
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {uiStatus === 'idle' && (
        <div className="text-[11px] text-slate-300">
          Chưa có phản ứng. Hãy cho chất rắn (Cu, Fe, Zn, S, CaCO₃, NaOH, P đỏ) hoặc dung dịch
          (AgNO₃, CuSO₄, Br₂, HCl, H₂SO₄) vào bình, hoặc đun nóng trên đèn cồn.
        </div>
      )}

      <button
        type="button"
        onClick={onWash}
        className="w-full py-1.5 text-[11px] font-bold rounded-lg bg-cyan-500/80 hover:bg-cyan-400 text-slate-950 cursor-pointer"
      >
        🧼 Rửa ống nghiệm đang chọn
      </button>
    </div>
  );
};
