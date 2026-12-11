import React, { useState } from 'react';
import {
  CheckCircle2,
  Flame,
  FlaskConical,
  Info,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  P_MAX_AMOUNT_G,
  P_O2_REACTION,
  P_O2_SAFETY_NOTE_VI,
  P_QUICK_AMOUNTS_G,
  initialPO2State,
  pO2IsHot,
  pO2ResultInfo,
  pO2StateFromInstance,
  solvePO2Flask,
  type PO2Action,
  type PO2State,
} from '../../phong-lab-3d/photpho-oxy/dong-co';

/**
 * Bảng điều khiển thí nghiệm Đốt phosphor đỏ trong khí oxi
 * (4P + 5O₂ → 2P₂O₅) trong device sheet của viewport (chỉ đọc
 * instanceState + gọi callback — KHÔNG tự ghi instanceState, để việc
 * chạy máy trạng thái do LabViewport3D quản qua pO2Reduce).
 *
 * MÔ HÌNH TỰ DO (Tran chốt 22:51 +07): panel KHÔNG hiện danh sách các
 * bước và KHÔNG khóa bước — học sinh tự do làm, engine tính kết quả
 * từ trạng thái. Chỉ có các nút hành động theo dụng cụ + ô nhập lượng
 * tự do + thẻ kết quả. Hệ cảnh báo 2 mức + các mức chặn đỏ GIỮ NGUYÊN.
 *
 * Các dạng:
 *  - Bình O₂ (o2-flask): toàn bộ bảng điều khiển tự do (đồ bảo hộ,
 *    lượng P, lọ P đỏ, muỗng đốt + bình O₂, thẻ kết quả). Trạng thái
 *    sống trên bình O₂ (dùng chung với bài Al).
 *  - Lọ phosphor đỏ (red-phosphorus-bottle): mở/đậy nắp + lấy P lên muỗng.
 *  - Dụng cụ (tool): giải thích nguyên lý hoạt động thật.
 *
 * Đèn cồn, muỗng đốt, bình tia, quỳ tím DÙNG CHUNG với các thí
 * nghiệm Natri + Clo / Sắt + Clo / Natri + Nước / Đốt bột nhôm — panel
 * này chỉ thêm quy trình đốt phosphor đỏ, không làm lại các panel đã có.
 */

export type PO2ControlsKind = 'flask' | 'p-bottle' | 'tool';

export interface PO2ControlsProps {
  instance: SceneInstance;
  kind: PO2ControlsKind;
  /** Tên + nguyên lý hoạt động của dụng cụ (kind === 'tool'). */
  toolTitle?: string;
  toolInfo?: string;
  /** Bình O₂ trên bàn (null = chưa đặt) — giữ trạng thái thí nghiệm. */
  flaskInstance: SceneInstance | null;
  /** Lọ phosphor đỏ trên bàn (null = chưa đặt). */
  bottleInstance: SceneInstance | null;
  /** Có đèn cồn nào trên bàn đang cháy không. */
  litLampOnBench: boolean;
  /** Có muỗng đốt (thìa sắt) trên bàn để đựng P đưa vào bình O₂ không. */
  spoonReady: boolean;
  /** Có bình tia trên bàn để phun nước hòa tan P₂O₅ không. */
  washBottleReady: boolean;
  /** Kẹp Keck trên bình O₂ đang kẹp chặt nút bình. */
  keckClampOn: boolean;
  /** Chạy một hành động của máy trạng thái trên bình O₂. */
  onAction: (action: PO2Action) => void;
  /** Bấm vào kẹp Keck để tháo/lắp (kẹp dùng được như thật). */
  onToggleKeckClamp: () => void;
  /** Đặt các dụng cụ còn thiếu (lọ P + bình O₂ + muỗng đốt + đèn cồn + bình tia) cạnh bình. */
  onEnsureTools: () => void;
  /** Đặt thêm 1 dụng cụ từ catalog cạnh bình (VD: bình tia, muỗng đốt). */
  onSpawnEquipment: (assetId: string) => void;
  onReset: () => void;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_DANGER =
  'w-full rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40';

function formatGrams(g: number): string {
  return `${g.toFixed(2)} g`;
}

export const PO2Controls: React.FC<PO2ControlsProps> = ({
  instance,
  kind,
  toolTitle,
  toolInfo,
  flaskInstance,
  bottleInstance,
  litLampOnBench,
  spoonReady,
  washBottleReady,
  keckClampOn,
  onAction,
  onToggleKeckClamp,
  onEnsureTools,
  onSpawnEquipment,
  onReset,
}) => {
  const expState: PO2State = flaskInstance
    ? pO2StateFromInstance(flaskInstance.instanceState)
    : initialPO2State();
  const hasFlask = flaskInstance !== null;
  const [amountText, setAmountText] = useState<string>(String(expState.amountG));
  const stoich = solvePO2Flask(Math.max(expState.amountG, 0), expState.o2RemainingMl);
  const result = pO2ResultInfo(expState);

  const act = (action: PO2Action) => {
    if (!hasFlask) return;
    onAction(action);
  };

  const confirmAmount = () => {
    const amount = Number.parseFloat(amountText.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    act({ type: 'set-amount', amountG: amount });
  };

  const bottleOnBench = bottleInstance !== null;
  const flaskOnBench = flaskInstance !== null;
  const isHot = pO2IsHot(expState);
  const bottleOpenState = bottleInstance
    ? Boolean(bottleInstance.instanceState.pO2JarOpen) || expState.jarOpen
    : expState.jarOpen;
  const bottleRemainingG = bottleInstance?.instanceState.solidMassG ?? expState.jarRemainingG;

  const sectionBottle = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Lọ phosphor đỏ (Johnson Fine Chemicals)</div>
      <div className="text-xs text-slate-300">
        Lọ phosphor đỏ {bottleOnBench ? (bottleOpenState ? 'đang MỞ nắp' : 'đang đậy nắp') : 'chưa đặt lên bàn'}.
        P còn trong lọ: <b>{bottleRemainingG.toFixed(2)} g</b> — lượng đã chọn:{' '}
        <b>{formatGrams(expState.amountG)}</b>
        {bottleOpenState && expState.jarOpenSec > 0
          ? ` — lọ đã mở ${Math.round(expState.jarOpenSec)} s (mở quá 30 s thì báo vàng; quá 120 s thì P vón cục, cháy yếu hơn).`
          : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !bottleOnBench || expState.jarOpen}
          onClick={() => act({ type: 'open-jar', jarOnBench: bottleOnBench })}
        >
          Mở nắp lọ
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !bottleOnBench || !expState.jarOpen}
          onClick={() => act({ type: 'close-jar', jarOnBench: bottleOnBench })}
        >
          Đậy kín lọ
        </button>
      </div>
      <button
        type="button"
        className={BTN_PRIMARY}
        disabled={!hasFlask || !bottleOnBench || !spoonReady}
        onClick={() =>
          act({
            type: 'scoop-phosphorus',
            amountG: expState.amountG,
            spoonReady,
            bottleOnBench,
          })
        }
      >
        Lấy {formatGrams(expState.amountG)} P lên muỗng đốt (thìa inox)
      </button>
      <button
        type="button"
        className={BTN_DANGER}
        disabled={!hasFlask || !bottleOnBench}
        onClick={() => act({ type: 'scoop-bare-hand' })}
      >
        Thử lấy P bằng tay (con trỏ trực tiếp)
      </button>
      {!spoonReady && (
        <div className="text-xs text-amber-300">
          Cần muỗng đốt (thìa sắt) trên bàn để đựng P — đặt muỗng đốt lên bàn trước.
        </div>
      )}
    </div>
  );

  const sectionSpoon = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Muỗng đốt (thìa sắt)</div>
      <div className="text-xs text-slate-300">
        {expState.spoonInFlask
          ? 'Muỗng đang ở TRONG bình O₂.'
          : expState.spoonIgnited
            ? `🔥 P trên muỗng ĐANG CHÁY vàng cam trong không khí — còn ${formatGrams(expState.spoonAirBurnRemainingG)} — đưa nhanh vào bình O₂ để so sánh!`
            : expState.powderOnSpoonG > 0
              ? `Muỗng có ${formatGrams(expState.powderOnSpoonG)} P chưa cháy — hơ trên đèn cồn cho P cháy rồi đưa vào bình O₂.`
              : 'Muỗng đang trống — lấy P lên muỗng trước.'}
        {expState.airBurnDone ? ' P đã cháy hết trong không khí mà chưa đưa vào bình — lấy thêm P rồi đốt lại.' : ''}
        {expState.residueG > 0 ? ` P còn dư trên muỗng sau khi O₂ hết: ${formatGrams(expState.residueG)}.` : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasFlask || !spoonReady || expState.powderOnSpoonG <= 0 || expState.spoonIgnited}
          onClick={() => act({ type: 'ignite-spoon', lampLit: litLampOnBench, spoonReady })}
        >
          Hơ muỗng trên đèn cồn cho P cháy
        </button>
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasFlask || !flaskOnBench || !expState.spoonIgnited || !expState.flaskOpen}
          onClick={() => act({ type: 'insert-spoon-o2', flaskOnBench })}
        >
          Đưa muỗng đang cháy vào bình O₂
        </button>
      </div>
      {!litLampOnBench && (
        <div className="text-xs text-amber-300">
          Cần đèn cồn đang cháy trên bàn để hơ muỗng (đặt đèn cồn lên bàn rồi bấm vào đèn để châm lửa).
        </div>
      )}
      <div className="text-xs text-slate-400">
        Trong không khí P cháy vàng cam, yếu hơn — trong O₂ tinh khiết cháy sáng chói, mạnh hơn, khói dày hơn.
      </div>
    </div>
  );

  const sectionFlask = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Bình O₂ 250 mL (nạp sẵn)</div>
      <div className="text-xs text-slate-300">
        {flaskOnBench
          ? `Bình O₂: ${expState.flaskOpen ? 'đang MỞ nút' : expState.flaskSealed ? 'đang ĐẬY KÍN hoàn toàn' : 'đang đậy nút (có khe thoát khói)'} — khí O₂ còn ${Math.round(expState.o2RemainingMl)} mL. Kẹp Keck: ${keckClampOn ? 'ĐANG kẹp chặt nút bình' : 'đã tháo ra'}.`
          : 'Chưa đặt bình O₂ lên bàn.'}{' '}
        {expState.burning ? `🔥 Đang cháy bùng trong bình (tiến độ ${Math.round(expState.burnProgress * 100)}%) — chớp sáng trắng-vàng chói lòa!` : ''}
        {expState.smokeLevel > 0.02 ? ` Khói trắng P₂O₅ trong bình: ${Math.round(expState.smokeLevel * 100)}% (khói tan chậm, rất độc).` : ''}
        {expState.hotSec > 0 ? ` Bình còn nóng — nguội sau ${Math.ceil(expState.hotSec)} s.` : expState.finished ? ' Bình đã nguội.' : ''}
        {expState.p2o5MassG > 0 ? ` Bột trắng P₂O₅ trong bình: ${formatGrams(expState.p2o5MassG)}.` : ''}
        {expState.dissolvedMl > 0 ? ` Đã hòa tan thành ${expState.dissolvedMl} mL dung dịch H₃PO₄ (pH ≈ ${expState.solutionPh?.toFixed(1)}).` : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !flaskOnBench || expState.flaskOpen}
          onClick={() => act({ type: 'open-o2-flask', flaskOnBench, keckClampOn })}
        >
          Mở nút bình O₂
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !flaskOnBench || !expState.flaskOpen}
          onClick={() => act({ type: 'close-o2-flask', flaskOnBench, keckClampOn })}
        >
          Đậy nút bình (khe thoát khói)
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !flaskOnBench || expState.flaskOpen || expState.flaskSealed}
          onClick={() => act({ type: 'seal-flask', flaskOnBench })}
        >
          Đậy kín hoàn toàn
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !flaskOnBench}
          onClick={onToggleKeckClamp}
        >
          {keckClampOn ? 'Tháo kẹp Keck ra' : 'Lắp kẹp Keck vào'}
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasFlask || !flaskOnBench || expState.burning}
          onClick={() => act({ type: 'refill-o2', flaskOnBench })}
        >
          Nạp lại khí O₂ (250 mL)
        </button>
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasFlask || !flaskOnBench || !washBottleReady || expState.p2o5MassG <= 0}
          onClick={() => act({ type: 'spray-water', washBottleReady, flaskOnBench })}
        >
          Phun nước hòa tan P₂O₅ (10 mL)
        </button>
      </div>
      {!washBottleReady && (
        <div className="text-xs text-amber-300">
          Cần bình tia trên bàn để phun nước hòa tan P₂O₅ sau khi cháy xong.
        </div>
      )}
      <div className="text-xs text-slate-400">
        Mở bình O₂ thì hiện cảnh báo khí 3 giây (khói P₂O₅ độc). Đậy kín hoàn toàn khi đang cháy thì bị chặn đỏ
        (áp suất tăng, bình có thể nổ) — chỉ đậy nút có khe thoát khói.
      </div>
    </div>
  );

  const resultCard = result ? (
    <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
        <CheckCircle2 className="h-4 w-4" />
        Thẻ kết quả — {result.equation}
      </div>
      <div className="text-xs text-slate-200">
        Đã cháy {formatGrams(result.pBurnedG)} P trong bình O₂ →{' '}
        <b>{formatGrams(result.p2o5MassG)} P₂O₅</b> (bột trắng), tỏa{' '}
        <b>{result.heatKj.toFixed(1)} kJ</b>. O₂ đã dùng {Math.round(result.o2UsedMl)} mL, còn lại{' '}
        {Math.round(result.o2RemainingMl)} mL.
        {result.residueG > 0 ? ` P còn dư trên muỗng: ${formatGrams(result.residueG)} (O₂ hết trước).` : ''}
      </div>
      {result.solutionPh !== null && (
        <div className="text-xs text-slate-200">
          Hòa tan: P₂O₅ + 3H₂O → 2H₃PO₄ — dung dịch H₃PO₄{' '}
          {result.dissolvedMl} mL, <b>pH ≈ {result.solutionPh.toFixed(1)}</b> (pH ≈ 1–2, quỳ xanh → đỏ).
        </div>
      )}
      <div className="text-xs text-slate-400">{result.comparison}</div>
      {expState.dampPowder && (
        <div className="text-xs text-amber-300">
          Lưu ý: P bị ẩm do lọ mở nắp quá lâu nên cháy yếu hơn (hiệu ứng × 0,6).
        </div>
      )}
    </div>
  ) : null;

  if (kind === 'tool') {
    return (
      <div className="space-y-3">
        <div className="text-sm font-semibold text-slate-100">{toolTitle ?? instance.assetId}</div>
        <div className="text-xs leading-relaxed text-slate-300">{toolInfo}</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Tiêu đề chung */}
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-orange-300" />
        <div>
          <div className="text-sm font-semibold text-slate-100">
            Đốt phosphor đỏ trong khí oxi
          </div>
          <div className="text-xs text-slate-400">4P + 5O₂ → 2P₂O₅ — Bài 21 (KHTN 9), theo SGK Hóa 8 Bài 24</div>
        </div>
      </div>

      {/* Dòng cảnh báo an toàn phía trên panel (CHỈ LÀ DÒNG CHỮ — không có bàn tay). */}
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="text-xs leading-relaxed text-amber-100">
          {P_O2_SAFETY_NOTE_VI}
        </div>
      </div>

      {/* Trạng thái nhanh */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
            expState.ppeOn ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-500/20 text-slate-300'
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          {expState.ppeOn ? 'Kính + găng: BẬT' : 'Kính + găng: TẮT'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2 py-0.5 text-slate-300">
          <Flame className="h-3 w-3" />
          {expState.burning
            ? 'Đang cháy bùng trong bình O₂'
            : expState.spoonIgnited
              ? 'P đang cháy vàng cam trên muỗng'
              : expState.finished
                ? 'Đã cháy xong'
                : 'Chưa cháy'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2 py-0.5 text-slate-300">
          O₂ còn {Math.round(expState.o2RemainingMl)} mL
        </span>
      </div>

      {!hasFlask && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2 text-xs text-sky-100">
          Đặt bình O₂ 250 mL lên bàn để bắt đầu thí nghiệm đốt phosphor đỏ trong oxi.
          <button type="button" className={`${BTN_PRIMARY} mt-2`} onClick={onEnsureTools}>
            Đặt đủ dụng cụ lên bàn
          </button>
        </div>
      )}

      {hasFlask && kind === 'flask' && (
        <>
          {/* Đồ bảo hộ */}
          <button
            type="button"
            className={BTN_GHOST}
            onClick={() => act({ type: 'toggle-ppe', ppeOn: !expState.ppeOn })}
          >
            {expState.ppeOn ? 'Tắt kính + găng' : 'Bật kính + găng'}
          </button>

          {/* Lượng P: ô nhập số tự do + nút chọn nhanh (Q2). */}
          <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
            <div className="text-sm font-semibold text-slate-100">Lượng phosphor đỏ mỗi lần lấy</div>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={0.05}
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmAmount();
                }}
                className="w-24 rounded-lg border border-slate-500/40 bg-slate-900 px-2 py-2 text-sm text-slate-100"
                aria-label="Lượng phosphor đỏ (gam)"
              />
              <span className="self-center text-sm text-slate-300">g</span>
              <button type="button" className={BTN_PRIMARY} onClick={confirmAmount}>
                OK
              </button>
            </div>
            <div className="flex gap-2">
              {P_QUICK_AMOUNTS_G.map((q) => (
                <button
                  key={q}
                  type="button"
                  className={BTN_GHOST}
                  onClick={() => {
                    setAmountText(String(q));
                    act({ type: 'set-amount', amountG: q });
                  }}
                >
                  {q.toFixed(2)} g
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-400">
              Nhập số gam tự do rồi nhấn OK (kiểu như lọ hóa chất). Từ {P_MAX_AMOUNT_G} g trở lên thì bị chặn đỏ.
              {expState.amountG > 0 && (
                <>
                  {' '}Với {formatGrams(expState.amountG)} trong bình O₂: tạo{' '}
                  <b>{stoich.p2o5MassG.toFixed(2)} g P₂O₅</b>, O₂ còn{' '}
                  <b>{Math.round(stoich.o2RemainingMl)} mL</b>
                  {stoich.pExcessG > 0 ? `, P dư ${formatGrams(stoich.pExcessG)}` : ''}.
                </>
              )}
            </div>
          </div>

          {sectionBottle}
          {sectionSpoon}
          {sectionFlask}
          {resultCard}

          {/* Thử tình huống sai (học bằng cách thử — engine dự trù kết quả). */}
          <div className="space-y-2 rounded-lg border border-red-500/30 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-200">
              <ShieldAlert className="h-4 w-4" />
              Thử tình huống sai (để học — có chặn đỏ)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={BTN_DANGER}
                disabled={!hasFlask || !bottleOnBench}
                onClick={() => act({ type: 'scoop-bare-hand' })}
              >
                Lấy P bằng tay trần
              </button>
              <button
                type="button"
                className={BTN_DANGER}
                disabled={!hasFlask || (!expState.spoonIgnited && !expState.burning)}
                onClick={() => act({ type: 'flammables-near' })}
              >
                Để vật dễ cháy gần lửa
              </button>
              <button
                type="button"
                className={BTN_DANGER}
                disabled={!hasFlask || !isHot}
                onClick={() => act({ type: 'touch-hot', flaskOnBench })}
              >
                Thử chạm bình/muỗng đang nóng
              </button>
              <button
                type="button"
                className={BTN_GHOST}
                disabled={!hasFlask}
                onClick={() => act({ type: 'acknowledge-fix' })}
              >
                Đã sửa lại đúng — tắt cảnh báo
              </button>
            </div>
            <div className="text-xs text-slate-400">
              Học sinh tự do làm, sai thứ tự cũng được — engine dự trù kết quả theo từng thao tác.
              Các mức chặn đỏ (lượng ≥ 0,5 g, đậy kín khi đang cháy, chạm bình nóng, mở bình khi khói chưa tan) vẫn giữ nguyên.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={BTN_GHOST}
              disabled={!hasFlask || isHot}
              onClick={() => act({ type: 'cleanup', flaskOnBench })}
            >
              Dọn dẹp (đợi bình nguội)
            </button>
            <button type="button" className={BTN_GHOST} onClick={onReset}>
              Làm lại từ đầu
            </button>
          </div>
        </>
      )}

      {hasFlask && kind === 'p-bottle' && sectionBottle}

      {!hasFlask && kind !== 'flask' && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2 text-xs text-sky-100">
          Đặt bình O₂ 250 mL lên bàn trước để bắt đầu thí nghiệm đốt phosphor đỏ trong oxi.
          <button type="button" className={`${BTN_PRIMARY} mt-2`} onClick={onEnsureTools}>
            Đặt đủ dụng cụ lên bàn
          </button>
        </div>
      )}

      <div className="flex items-start gap-2 text-xs text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Phosphor đỏ cháy trong không khí với ngọn lửa vàng cam, yếu hơn — đưa vào bình O₂ tinh khiết thì chớp sáng
          trắng-vàng chói lòa, khói trắng dày đặc (P₂O₅). Phun nước vào bình: P₂O₅ tan thành acid H₃PO₄ (pH ≈ 1–2),
          quỳ xanh → đỏ.
        </span>
      </div>
    </div>
  );
};
