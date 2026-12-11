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
  AL_LARGE_AMOUNT_G,
  AL_MAX_AMOUNT_G,
  AL_O2_REACTION,
  AL_O2_SAFETY_NOTE_VI,
  AL_PINCH_G,
  alO2StateFromInstance,
  initialAlO2State,
  solveAlO2Dish,
  type AlO2Action,
  type AlO2State,
} from '../../phong-lab-3d/nhom-oxy/dong-co';

/**
 * Bảng điều khiển thí nghiệm Đốt bột nhôm trong không khí
 * (4Al + 3O₂ → 2Al₂O₃) trong device sheet của viewport (chỉ đọc
 * instanceState + gọi callback — KHÔNG tự ghi instanceState, để việc
 * chạy máy trạng thái do LabViewport3D quản qua alO2Reduce).
 *
 * MÔ HÌNH TỰ DO (Tran chốt 22:51 +07): panel KHÔNG hiện danh sách các
 * bước và KHÔNG khóa bước — học sinh tự do làm, engine tính kết quả
 * từ trạng thái. Chỉ có các nút hành động theo dụng cụ + ô nhập lượng
 * tự do + thẻ kết quả. Hệ cảnh báo 2 mức + các mức chặn đỏ GIỮ NGUYÊN.
 *
 * Các dạng:
 *  - Đĩa kết tinh thủy tinh (crystallizing-dish): toàn bộ bảng điều
 *    khiển tự do (đồ bảo hộ, lượng bột, lọ bột, giấy trắng, đĩa, muỗng
 *    đốt + bình O₂, thẻ kết quả).
 *  - Lọ bột nhôm (al-powder-bottle): mở/đậy nắp + múc bột.
 *  - Tờ giấy trắng (white-paper): rắc / đổ / xúc lên muỗng / làm đổ.
 *  - Bình O₂ (o2-flask): mở nút, đưa muỗng vào, kẹp Keck, nạp lại khí.
 *  - Dụng cụ (tool): giải thích nguyên lý hoạt động thật.
 *
 * Đèn cồn, kẹp gắp, muỗng đốt DÙNG CHUNG với các thí nghiệm
 * Natri + Clo / Sắt + Clo / Natri + Nước — panel này chỉ thêm quy
 * trình đốt bột nhôm, không làm lại các panel đã có.
 */

export type AlO2ControlsKind =
  | 'dish'
  | 'al-bottle'
  | 'paper'
  | 'tool';

export interface AlO2ControlsProps {
  instance: SceneInstance;
  kind: AlO2ControlsKind;
  /** Tên + nguyên lý hoạt động của dụng cụ (kind === 'tool'). */
  toolTitle?: string;
  toolInfo?: string;
  /** Đĩa kết tinh thủy tinh trên bàn (null = chưa đặt) — giữ trạng thái thí nghiệm. */
  dishInstance: SceneInstance | null;
  /** Lọ bột nhôm trên bàn (null = chưa đặt). */
  bottleInstance: SceneInstance | null;
  /** Tờ giấy trắng trên bàn (null = chưa đặt). */
  paperInstance: SceneInstance | null;
  /** Bình O₂ trên bàn (null = chưa đặt). */
  o2FlaskInstance: SceneInstance | null;
  /** Có đèn cồn nào trên bàn đang cháy không. */
  litLampOnBench: boolean;
  /** Có kẹp gắp kim loại dài trên bàn để gắp bột không. */
  tongsReady: boolean;
  /** Có muỗng đốt (thìa sắt) trên bàn để đựng bột đưa vào bình O₂ không. */
  spoonReady: boolean;
  /** Có khối nhôm đặc trên bàn để thử đốt không. */
  solidBlockOnBench: boolean;
  /** Kẹp Keck trên bình O₂ đang kẹp chặt nút bình. */
  keckClampOn: boolean;
  /** Chạy một hành động của máy trạng thái trên đĩa kết tinh. */
  onAction: (action: AlO2Action) => void;
  /** Bấm vào kẹp Keck để tháo/lắp (kẹp dùng được như thật). */
  onToggleKeckClamp: () => void;
  /** Đặt các dụng cụ còn thiếu (lọ bột + đĩa + giấy + kẹp gắp + muỗng đốt + đèn cồn) cạnh đĩa. */
  onEnsureTools: () => void;
  /** Đặt thêm 1 dụng cụ từ catalog cạnh đĩa (VD: bình O₂, lọ bột nhôm). */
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

export const AlO2Controls: React.FC<AlO2ControlsProps> = ({
  instance,
  kind,
  toolTitle,
  toolInfo,
  dishInstance,
  bottleInstance,
  paperInstance,
  o2FlaskInstance,
  litLampOnBench,
  tongsReady,
  spoonReady,
  solidBlockOnBench,
  keckClampOn,
  onAction,
  onToggleKeckClamp,
  onEnsureTools,
  onSpawnEquipment,
  onReset,
}) => {
  const expState: AlO2State = dishInstance
    ? alO2StateFromInstance(dishInstance.instanceState)
    : initialAlO2State();
  const hasDish = dishInstance !== null;
  const [amountText, setAmountText] = useState<string>(String(expState.amountInputG));
  const stoich = solveAlO2Dish(Math.max(expState.amountInputG, 0));

  const act = (action: AlO2Action) => {
    if (!hasDish) return;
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
  const paperOnBench = paperInstance !== null;
  const dishOnBench = dishInstance !== null;
  const flaskOnBench = o2FlaskInstance !== null;

  const sectionBottle = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Lọ bột nhôm (Liberty A01060)</div>
      <div className="text-xs text-slate-300">
        Lọ bột nhôm {bottleOnBench ? (expState.jarOpen ? 'đang MỞ nắp' : 'đang đậy nắp') : 'chưa đặt lên bàn'}.
        Lượng đã chọn: <b>{formatGrams(expState.amountInputG)}</b>
        {expState.jarOpen && expState.jarOpenSec > 0
          ? ` — lọ đã mở ${Math.round(expState.jarOpenSec)} s (mở quá 30 s thì báo vàng).`
          : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !bottleOnBench || expState.jarOpen}
          onClick={() => act({ type: 'open-jar', jarOnBench: bottleOnBench })}
        >
          Mở nắp lọ
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !bottleOnBench || !expState.jarOpen}
          onClick={() => act({ type: 'close-jar' })}
        >
          Đậy kín lọ
        </button>
      </div>
      <button
        type="button"
        className={BTN_PRIMARY}
        disabled={!hasDish || !bottleOnBench || !paperOnBench}
        onClick={() =>
          act({
            type: 'scoop-powder',
            amountG: expState.amountInputG,
            target: 'paper',
            spoonReady,
            bottleOnBench,
            paperOnBench,
            dishOnBench,
          })
        }
      >
        Múc {formatGrams(expState.amountInputG)} bột ra tờ giấy trắng (thìa inox)
      </button>
      <button
        type="button"
        className={BTN_GHOST}
        disabled={!hasDish || !bottleOnBench || !dishOnBench}
        onClick={() =>
          act({
            type: 'scoop-powder',
            amountG: expState.amountInputG,
            target: 'dish',
            spoonReady,
            bottleOnBench,
            paperOnBench,
            dishOnBench,
          })
        }
      >
        Đổ bột trực tiếp vào đĩa
      </button>
      <button
        type="button"
        className={BTN_DANGER}
        disabled={!hasDish || !bottleOnBench}
        onClick={() => act({ type: 'scoop-bare-hand' })}
      >
        Thử múc bột bằng tay (con trỏ trực tiếp)
      </button>
    </div>
  );

  const sectionPaper = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Tờ giấy trắng A4</div>
      <div className="text-xs text-slate-300">
        Bột nhôm trên giấy: <b>{formatGrams(expState.powderOnPaperG)}</b>
        {expState.spilledG > 0 ? ` — đã làm đổ ${formatGrams(expState.spilledG)} (hao hụt).` : ''}
        {expState.powderOnSpoonG > 0 ? ` — trên muỗng đốt: ${formatGrams(expState.powderOnSpoonG)}.` : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasDish || !paperOnBench || expState.powderOnPaperG <= 0 || !tongsReady}
          onClick={() => act({ type: 'sprinkle-powder', tongsReady })}
        >
          Rắc 1 nhúm ({AL_PINCH_G} g) vào lửa
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !paperOnBench || expState.powderOnPaperG <= 0 || !tongsReady}
          onClick={() => act({ type: 'dump-powder', tongsReady })}
        >
          Đổ cả đống bột vào lửa
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !paperOnBench || expState.powderOnPaperG <= 0 || !spoonReady}
          onClick={() => act({ type: 'load-spoon', spoonReady })}
        >
          Xúc 1 nhúm lên muỗng đốt
        </button>
        <button
          type="button"
          className={BTN_DANGER}
          disabled={!hasDish || !paperOnBench || expState.powderOnPaperG <= 0}
          onClick={() => act({ type: 'spill-powder' })}
        >
          Làm đổ bột ra bàn
        </button>
      </div>
      {!tongsReady && (
        <div className="text-xs text-amber-300">
          Cần kẹp gắp kim loại dài trên bàn để gắp từng nhúm bột thả vào lửa.
        </div>
      )}
    </div>
  );

  const sectionDish = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Đĩa kết tinh thủy tinh 1000 mL</div>
      <div className="text-xs text-slate-300">
        {expState.burning
          ? `🔥 Đang cháy — bột còn ${formatGrams(expState.burnRemainingG)} (tiến độ ${Math.round(expState.burnProgress * 100)}%).`
          : expState.dishFireLit
            ? 'Lửa trong đĩa đang cháy (đốt bằng đèn cồn) — rắc từng nhúm bột vào lửa.'
            : expState.powderInDishG > 0
              ? `Đĩa có ${formatGrams(expState.powderInDishG)} bột chưa cháy — châm lửa trong đĩa thì bột cháy ngay.`
              : 'Đĩa chưa có lửa.'}{' '}
        Nhiệt độ đĩa: <b>{Math.round(expState.dishTempC)} °C</b>
        {expState.dishHot
          ? ' — ĐĨA ĐANG NÓNG, không chạm vào!'
          : expState.dishFireLit
            ? ' — lửa trong đĩa đang cháy, đĩa đang nóng dần.'
            : ' — đĩa đã nguội.'}
        {expState.al2o3MassG > 0 ? ` Bột trắng Al₂O₃ trong đĩa: ${formatGrams(expState.al2o3MassG)}.` : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasDish || !dishOnBench || expState.dishFireLit}
          onClick={() => act({ type: 'light-dish-fire', dishOnBench, lampLit: litLampOnBench })}
        >
          Đốt lửa trong đĩa (đèn cồn)
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !dishOnBench || !expState.dishFireLit || expState.burning}
          onClick={() => act({ type: 'extinguish-dish-fire' })}
        >
          Dập lửa trong đĩa
        </button>
        <button
          type="button"
          className={BTN_DANGER}
          disabled={!hasDish || !dishOnBench || !expState.dishHot}
          onClick={() => act({ type: 'touch-hot-dish' })}
        >
          Thử chạm đĩa đang nóng
        </button>
        <button
          type="button"
          className={BTN_DANGER}
          disabled={!hasDish || !solidBlockOnBench}
          onClick={() => act({ type: 'burn-solid-block', blockOnBench: solidBlockOnBench })}
        >
          Thử đốt khối nhôm đặc
        </button>
      </div>
      {!litLampOnBench && (
        <div className="text-xs text-amber-300">
          Cần đèn cồn đang cháy trên bàn để châm lửa trong đĩa (đặt đèn cồn lên bàn rồi bấm vào đèn để châm lửa).
        </div>
      )}
    </div>
  );

  const sectionO2 = (
    <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
      <div className="text-sm font-semibold text-slate-100">Muỗng đốt + bình O₂ 250 mL</div>
      <div className="text-xs text-slate-300">
        {flaskOnBench
          ? `Bình O₂: ${expState.o2FlaskOpen ? 'đang MỞ nút' : 'đang đậy nút'} — khí O₂ còn ${Math.round(expState.o2RemainingMl)} mL. Kẹp Keck: ${keckClampOn ? 'ĐANG kẹp chặt nút bình' : 'đã tháo ra'}.`
          : 'Chưa đặt bình O₂ lên bàn.'}{' '}
        {expState.spoonIgnited ? 'Bột trên muỗng đốt ĐANG CHÁY — đưa nhanh vào bình O₂!' : ''}
        {expState.flaskBurning ? ` Đang cháy trong bình O₂ (tiến độ ${Math.round(expState.flaskBurnProgress * 100)}%).` : ''}
        {expState.flaskBurnDone ? ` Đã cháy xong trong bình — Al₂O₃: ${formatGrams(expState.flaskAl2o3MassG)}.` : ''}
        {expState.spoonAlRemainingG > 0 ? ` Al còn dư trên muỗng: ${formatGrams(expState.spoonAlRemainingG)} (O₂ đã hết trước).` : ''}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasDish || expState.powderOnSpoonG <= 0 || expState.spoonIgnited}
          onClick={() => act({ type: 'ignite-spoon', lampLit: litLampOnBench })}
        >
          Châm lửa bột trên muỗng (đèn cồn)
        </button>
        <button
          type="button"
          className={BTN_PRIMARY}
          disabled={!hasDish || !flaskOnBench || !expState.spoonIgnited || !expState.o2FlaskOpen}
          onClick={() => act({ type: 'insert-spoon-o2', flaskOnBench })}
        >
          Đưa muỗng vào bình O₂
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !flaskOnBench || expState.o2FlaskOpen}
          onClick={() => act({ type: 'open-o2-flask', flaskOnBench, keckClampOn })}
        >
          Mở nút bình O₂
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !flaskOnBench || !expState.o2FlaskOpen}
          onClick={() => act({ type: 'close-o2-flask' })}
        >
          Đậy nút bình O₂
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !flaskOnBench}
          onClick={onToggleKeckClamp}
        >
          {keckClampOn ? 'Tháo kẹp Keck ra' : 'Lắp kẹp Keck vào'}
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={!hasDish || !flaskOnBench || expState.flaskBurning}
          onClick={() => act({ type: 'refill-o2' })}
        >
          Nạp lại khí O₂ (250 mL)
        </button>
      </div>
      <div className="text-xs text-slate-400">
        Trong O₂ tinh khiết, bột nhôm cháy sáng chói hơn hẳn trong không khí — tự làm tự quan sát, không có nút chế độ.
      </div>
    </div>
  );

  const resultCard =
    expState.burnDone || expState.flaskBurnDone ? (
      <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          Thẻ kết quả — {AL_O2_REACTION.equation}
        </div>
        {expState.burnDone && (
          <div className="text-xs text-slate-200">
            Đốt trong không khí (đĩa): đã cháy {formatGrams(expState.totalBurnedG)} Al →{' '}
            <b>{formatGrams(expState.al2o3MassG)} Al₂O₃</b> (bột trắng), tỏa{' '}
            <b>{expState.heatKJ.toFixed(1)} kJ</b>. Lửa vàng cam sáng chói, gốc hơi xanh, tia lửa trắng bắn tung.
          </div>
        )}
        {expState.flaskBurnDone && (
          <div className="text-xs text-slate-200">
            Đốt trong bình O₂: tạo <b>{formatGrams(expState.flaskAl2o3MassG)} Al₂O₃</b>, tỏa{' '}
            <b>{expState.flaskHeatKJ.toFixed(1)} kJ</b> — cháy sáng chói hơn hẳn trong không khí.
            O₂ còn lại: {Math.round(expState.o2RemainingMl)} mL.
          </div>
        )}
        <div className="text-xs text-slate-400">
          Lưu ý: một ít nhôm cháy với nitơ trong không khí tạo AlN — nhôm nitrua, cũng là bột trắng lẫn trong Al₂O₃.
          Khối nhôm đặc không cháy (màng Al₂O₃ bảo vệ) — chỉ bột nhôm mịn mới cháy được.
        </div>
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
            Đốt bột nhôm trong không khí
          </div>
          <div className="text-xs text-slate-400">4Al + 3O₂ → 2Al₂O₃ — SGK Hóa 9 Bài 18</div>
        </div>
      </div>

      {/* Dòng cảnh báo an toàn phía trên panel (CHỈ LÀ DÒNG CHỮ — không có bàn tay). */}
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="text-xs leading-relaxed text-amber-100">
          {AL_O2_SAFETY_NOTE_VI}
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
            ? 'Đang cháy trong đĩa'
            : expState.dishFireLit
              ? 'Lửa trong đĩa đang cháy'
              : 'Đĩa chưa có lửa'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2 py-0.5 text-slate-300">
          Đĩa {Math.round(expState.dishTempC)} °C
        </span>
      </div>

      {!hasDish && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2 text-xs text-sky-100">
          Đặt đĩa kết tinh thủy tinh lên bàn để bắt đầu thí nghiệm đốt bột nhôm.
          <button type="button" className={`${BTN_PRIMARY} mt-2`} onClick={onEnsureTools}>
            Đặt đủ dụng cụ lên bàn
          </button>
        </div>
      )}

      {/* Đặt đủ dụng cụ còn thiếu khi đĩa đã có trên bàn — nút này trước
          đây chỉ hiện khi chưa có đĩa, nên đặt đĩa rồi thì không còn nút
          đặt bộ (Preview 1521d7b4 xác nhận 2 lần). Chỉ hiện khi còn thiếu
          món (lọ bột / giấy / kẹp gắp / muỗng / đèn cồn); onEnsureTools
          chỉ đặt món thiếu, không đặt trùng. */}
      {hasDish && kind === 'dish' &&
        (!bottleOnBench || !paperOnBench || !tongsReady || !spoonReady || !litLampOnBench) && (
          <button type="button" className={BTN_PRIMARY} onClick={onEnsureTools}>
            Đặt đủ dụng cụ lên bàn
          </button>
        )}

      {hasDish && kind === 'dish' && (
        <>
          {/* Đồ bảo hộ */}
          <button
            type="button"
            className={BTN_GHOST}
            onClick={() => act({ type: 'toggle-ppe' })}
          >
            {expState.ppeOn ? 'Tắt kính + găng' : 'Bật kính + găng'}
          </button>

          {/* Lượng bột: ô nhập số tự do + nút chọn nhanh (Q2). */}
          <div className="space-y-2 rounded-lg border border-slate-500/30 p-3">
            <div className="text-sm font-semibold text-slate-100">Lượng bột nhôm mỗi lần lấy</div>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={0.1}
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmAmount();
                }}
                className="w-24 rounded-lg border border-slate-500/40 bg-slate-900 px-2 py-2 text-sm text-slate-100"
                aria-label="Lượng bột nhôm (gam)"
              />
              <span className="self-center text-sm text-slate-300">g</span>
              <button type="button" className={BTN_PRIMARY} onClick={confirmAmount}>
                OK
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className={BTN_GHOST}
                onClick={() => {
                  setAmountText('0.5');
                  act({ type: 'set-amount', amountG: 0.5 });
                }}
              >
                Lượng nhỏ 0,5 g
              </button>
              <button
                type="button"
                className={BTN_GHOST}
                onClick={() => {
                  setAmountText('2');
                  act({ type: 'set-amount', amountG: AL_LARGE_AMOUNT_G });
                }}
              >
                Lượng lớn 2 g
              </button>
            </div>
            <div className="text-xs text-slate-400">
              Nhập số gam tự do rồi nhấn OK (kiểu như lọ hóa chất). Từ {AL_MAX_AMOUNT_G} g trở lên thì bị chặn đỏ.
              {expState.amountInputG > 0 && (
                <>
                  {' '}Với {formatGrams(expState.amountInputG)}: tạo{' '}
                  <b>{stoich.al2o3MassG.toFixed(2)} g Al₂O₃</b>, tỏa{' '}
                  <b>{stoich.heatKJ.toFixed(1)} kJ</b>.
                </>
              )}
            </div>
          </div>

          {sectionBottle}
          {sectionPaper}
          {sectionDish}
          {sectionO2}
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
                disabled={!hasDish || expState.powderOnPaperG <= 0}
                onClick={() => act({ type: 'blow-dust' })}
              >
                Thổi bột vào lửa (nguy cơ nổ bụi)
              </button>
              <button
                type="button"
                className={BTN_DANGER}
                disabled={!hasDish || (!expState.burning && !expState.dishFireLit)}
                onClick={() => act({ type: 'pour-water-on-fire' })}
              >
                Đổ nước lên lửa đang cháy
              </button>
              <button
                type="button"
                className={BTN_DANGER}
                disabled={!hasDish || !expState.flammablesNear}
                onClick={() => act({ type: 'flammables-near' })}
              >
                Để vật dễ cháy gần lửa
              </button>
              <button
                type="button"
                className={BTN_GHOST}
                disabled={!hasDish}
                onClick={() => act({ type: 'acknowledge-fix' })}
              >
                Đã sửa lại đúng — tắt cảnh báo
              </button>
            </div>
            <div className="text-xs text-slate-400">
              Học sinh tự do làm, sai thứ tự cũng được — engine dự trù kết quả theo từng thao tác.
              Các mức chặn đỏ (lượng ≥ 5 g, chạm đĩa nóng, đổ nước lên lửa, nổ bụi) vẫn giữ nguyên.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={BTN_GHOST}
              disabled={!hasDish}
              onClick={() => act({ type: 'cleanup' })}
            >
              Dọn dẹp (đợi đĩa nguội)
            </button>
            <button type="button" className={BTN_GHOST} onClick={onReset}>
              Làm lại từ đầu
            </button>
          </div>
        </>
      )}

      {hasDish && kind === 'al-bottle' && sectionBottle}
      {hasDish && kind === 'paper' && sectionPaper}

      {!hasDish && kind !== 'dish' && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2 text-xs text-sky-100">
          Đặt đĩa kết tinh thủy tinh lên bàn trước để bắt đầu thí nghiệm đốt bột nhôm.
          <button type="button" className={`${BTN_PRIMARY} mt-2`} onClick={onEnsureTools}>
            Đặt đủ dụng cụ lên bàn
          </button>
        </div>
      )}

      <div className="flex items-start gap-2 text-xs text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Bột nhôm cháy với ngọn lửa vàng cam sáng chói, gốc hơi xanh, tia lửa trắng bắn tung — càng nhiều bột thì lửa
          càng cao, càng sáng, càng nhiều tia lửa (đúng tỉ lệ lượng bột). Sản phẩm là bột trắng Al₂O₃.
        </span>
      </div>
    </div>
  );
};
