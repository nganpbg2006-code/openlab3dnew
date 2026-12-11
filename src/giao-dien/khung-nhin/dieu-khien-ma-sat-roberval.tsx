import React, { useEffect, useState } from 'react';
import { ProceduralArchetype, SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  FrictionToolTelemetry,
  getFrictionToolTelemetry,
} from '../../phong-lab-3d/dung-cu-ma-sat-3d';
import {
  generateRandomMysteryMassG,
  getAnyRobervalTelemetry,
  getRobervalTelemetry,
  RobervalLiveTelemetry,
} from '../../phong-lab-3d/can-roberval-3d';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';

interface FrictionAndRobervalControlsProps {
  instance: SceneInstance;
  archetype: ProceduralArchetype;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onNotify: (
    msg: string,
    tone?: 'info' | 'success' | 'warning' | 'error',
  ) => void;
  onToggleCarDoors?: (instanceId: string, nextOpen: boolean) => void;
  onTestPushCar?: (instanceId: string) => void;
  onStopCar?: (instanceId: string) => void;
}

/**
 * Compact toolbar for the 2 Friction tools (dungcu.git) and
 * 6 separated Roberval Balance tools (can.git).
 * - Dimensions for dungcu tools are shown strictly as subtle captions (chú thích).
 */
export const FrictionAndRobervalControls: React.FC<
  FrictionAndRobervalControlsProps
> = ({
  instance,
  archetype,
  onUpdateState,
  onNotify,
  onToggleCarDoors,
  onTestPushCar,
  onStopCar,
}) => {
  const st = instance.instanceState;

  const [frictionTel, setFrictionTel] = useState<
    FrictionToolTelemetry | undefined
  >(() => getFrictionToolTelemetry(instance.instanceId));
  const [robervalTel, setRobervalTel] = useState<
    RobervalLiveTelemetry | undefined
  >(() =>
    archetype === 'roberval-balance'
      ? getRobervalTelemetry(instance.instanceId)
      : getAnyRobervalTelemetry(),
  );
  const [guessInput, setGuessInput] = useState('');
  const [guessFeedback, setGuessFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    const sync = () => {
      if (
        archetype === 'friction-wood-block' ||
        archetype === 'rolls-royce-phantom'
      ) {
        setFrictionTel(getFrictionToolTelemetry(instance.instanceId));
      } else {
        setRobervalTel(
          archetype === 'roberval-balance'
            ? getRobervalTelemetry(instance.instanceId)
            : getAnyRobervalTelemetry(),
        );
      }
    };
    sync();
    const timer = window.setInterval(sync, 120);
    return () => window.clearInterval(timer);
  }, [instance.instanceId, archetype]);

  if (archetype === 'friction-wood-block') {
    const onEdge = frictionTel?.woodOnEdge ?? Boolean(st.woodOnEdge);
    const areaCm2 = onEdge ? 36 : 72;
    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-amber-300">
            Mặt tiếp xúc: {onEdge ? '12 × 3 cm (36 cm²)' : '12 × 6 cm (72 cm²)'}
          </span>
          <span className="px-2 py-0.5 rounded-[6px] font-mono bg-slate-900/90 border border-white/10 text-slate-300">
            Chú thích kích thước: Dài 12 cm · Rộng 6 cm · Cao 3 cm · S = {areaCm2} cm²
          </span>
          {frictionTel && frictionTel.distanceCm > 0.2 && (
            <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-sky-300">
              Quãng đường trượt: {frictionTel.distanceCm.toFixed(1)} cm
            </span>
          )}
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          <strong className="text-white">Nhấp vào khối gỗ</strong> để lật 90° đổi mặt tiếp xúc ·{' '}
          <strong className="text-white">Kéo nhanh rồi thả</strong> để đẩy trượt đo ma sát trượt.
        </div>
      </div>
    );
  }

  if (archetype === 'rolls-royce-phantom') {
    const doorsOpen = frictionTel?.doorsOpen ?? Boolean(st.carDoorsOpen);
    const pullbackPct = frictionTel?.pullbackPct ?? 0;
    const isMoving = Boolean(frictionTel?.isMoving);
    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !doorsOpen;
              if (onToggleCarDoors) {
                onToggleCarDoors(instance.instanceId, nextOpen);
              } else {
                onUpdateState(instance.instanceId, { carDoorsOpen: nextOpen });
                labSoundEngine.play('ui-toggle', 0.8);
              }
            }}
            className={`px-2.5 py-1 rounded-[7px] font-bold border transition-colors cursor-pointer ${
              doorsOpen
                ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/70 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border-white/20 text-slate-100'
            }`}
            title="Mở hoặc đóng êm 2 cửa trước của xe (góc mở tối đa 60°)"
          >
            Mở / Đóng cửa ({doorsOpen ? 'Đang mở' : 'Đang đóng'})
          </button>
          <button
            type="button"
            onClick={() => {
              onTestPushCar?.(instance.instanceId);
            }}
            className="px-2.5 py-1 rounded-[7px] font-bold bg-sky-600 hover:bg-sky-500 border border-sky-400/70 text-white transition-colors cursor-pointer"
            title="Cấp vận tốc ban đầu cho xe tự lăn thẳng một đoạn đẹp trên mặt bàn rồi dừng êm"
          >
            Đẩy chạy thử
          </button>
          {isMoving && onStopCar && (
            <button
              type="button"
              onClick={() => onStopCar(instance.instanceId)}
              className="px-2 py-1 rounded-[7px] font-bold bg-rose-700/90 hover:bg-rose-600 border border-rose-400/60 text-white transition-colors cursor-pointer"
            >
              Dừng xe
            </button>
          )}
          {pullbackPct > 2 && (
            <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-amber-950 border border-amber-400/50 text-amber-200">
              Lên cót: {pullbackPct}%
            </span>
          )}
          {frictionTel && frictionTel.distanceCm > 0.2 && (
            <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-sky-300">
              Quãng đường lăn: {frictionTel.distanceCm.toFixed(1)} cm
            </span>
          )}
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Chế độ di chuyển:</span>{' '}
          <strong className="text-white">Kéo lùi thân xe rồi thả</strong> để nạp cót phóng thẳng ·{' '}
          <strong className="text-white">Đẩy chạy thử</strong> để xe tự lăn êm ·{' '}
          <strong className="text-white">Mở / Đóng cửa</strong> (hoặc nhấp cửa) ·{' '}
          <strong className="text-white">27 × 10 × 8 cm</strong>
        </div>
      </div>
    );
  }

  if (archetype === 'roberval-balance') {
    const statusLabel =
      robervalTel?.status === 'overload'
        ? 'QUÁ TẢI (> 200 g)'
        : robervalTel?.status === 'balanced'
          ? 'CÂN BẰNG (Kim = 0)'
          : robervalTel?.status === 'left-heavy'
            ? 'NGHIÊNG TRÁI'
            : 'NGHIÊNG PHẢI';
    const statusColor =
      robervalTel?.status === 'overload'
        ? 'text-red-300 border-red-400/50'
        : robervalTel?.status === 'balanced'
          ? 'text-emerald-300 border-emerald-400/50'
          : 'text-amber-300 border-amber-400/50';

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span
            className={`px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border ${statusColor}`}
          >
            {statusLabel}
          </span>
          <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-sky-300">
            Quả cân: {(robervalTel?.rightWeightsG ?? 0).toFixed(1)} g · Con mã:{' '}
            {(robervalTel?.riderGrams ?? 0).toFixed(1)} g · Tổng phải:{' '}
            {(robervalTel?.rightTotalG ?? 0).toFixed(1)} g
          </span>
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">Con mã màu xanh</strong> trượt dọc thước 0–5 g (vạch chia 0,2 g) · Kéo{' '}
          <strong className="text-white">vật mẫu & quả nặng</strong> thả trực tiếp lên đĩa trái/phải.
        </div>
      </div>
    );
  }

  if (archetype === 'roberval-weight-box') {
    const placedText =
      robervalTel && robervalTel.placedWeightLabels.length > 0
        ? `Đang trên đĩa phải: ${robervalTel.placedWeightLabels.join(' + ')} = ${robervalTel.rightWeightsG.toFixed(0)} g`
        : 'Chưa đặt quả nặng nào lên đĩa cân';
    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-amber-300">
            Bộ 6 quả: 100g · 50g · 20g · 20g · 10g · 5g (205g)
          </span>
          <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-sky-300">
            {placedText}
          </span>
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          <strong className="text-white">Kéo từng quả nặng</strong> từ hộp thả vào đĩa{' '}
          <strong className="text-white">Cân Roberval (200g)</strong> (hoặc nhấp nhanh lên quả để đặt/thu về hộp) · Kéo vỏ hộp gỗ để dời hộp.
        </div>
      </div>
    );
  }

  if (archetype === 'roberval-mystery-weight') {
    const targetMass = st.robervalMysteryMassG ?? 63.4;
    const handleCheck = () => {
      const parsed = Number.parseFloat(guessInput.replace(',', '.'));
      if (!Number.isFinite(parsed)) {
        setGuessFeedback({ tone: 'err', text: 'Nhập giá trị số (gam).' });
        return;
      }
      if (Math.abs(parsed - targetMass) <= 0.25) {
        setGuessFeedback({
          tone: 'ok',
          text: `Chính xác! m = ${targetMass.toFixed(1)} g`,
        });
        labSoundEngine.play('dock-hover-snap', 0.9);
        onNotify(
          `Chính xác! Khối lượng vật bí ẩn là ${targetMass.toFixed(1)} g.`,
          'success',
        );
      } else {
        setGuessFeedback({
          tone: 'err',
          text: `Chưa đúng (${parsed.toFixed(1)} g) — cân lại bằng quả cân & con mã!`,
        });
        labSoundEngine.play('ui-toggle', 0.7);
      }
    };

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-amber-300">
            Vật bí ẩn: ? g
          </span>
          <input
            type="text"
            value={guessInput}
            onChange={(e) => {
              setGuessInput(e.target.value);
              setGuessFeedback(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCheck();
            }}
            placeholder="Nhập kết quả (g)"
            className="w-28 px-2 py-0.5 rounded-[6px] bg-slate-900 border border-white/20 text-white text-[11px] font-mono outline-none focus:border-sky-400"
          />
          <button
            type="button"
            onClick={handleCheck}
            className="px-2 py-0.5 rounded-[6px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition-colors"
          >
            Kiểm tra
          </button>
          <button
            type="button"
            onClick={() => {
              const nextMass = generateRandomMysteryMassG();
              onUpdateState(instance.instanceId, {
                robervalMysteryMassG: nextMass,
              });
              setGuessInput('');
              setGuessFeedback(null);
              labSoundEngine.play('ui-toggle', 0.75);
              onNotify('Đã đổi khối lượng ngẫu nhiên mới cho Vật bí ẩn.', 'info');
            }}
            className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-800 hover:bg-slate-700 border border-white/20 text-slate-200 cursor-pointer transition-colors"
          >
            Đổi mẫu ?
          </button>
          {guessFeedback && (
            <span
              className={`px-2 py-0.5 rounded-[6px] font-bold ${
                guessFeedback.tone === 'ok'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-400/50'
                  : 'bg-red-950 text-red-300 border border-red-400/50'
              }`}
            >
              {guessFeedback.text}
            </span>
          )}
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">Vật bí ẩn</strong> đặt lên đĩa trái{' '}
          <strong className="text-white">Cân Roberval (200g)</strong>, đặt quả nặng lên đĩa phải & kéo Con mã cho kim chỉ vạch 0.
        </div>
      </div>
    );
  }

  // roberval-eraser | roberval-chalk-box | roberval-wood-block
  const specLabel =
    archetype === 'roberval-eraser'
      ? 'Cục tẩy · Khối lượng chuẩn 18,4 g'
      : archetype === 'roberval-chalk-box'
        ? 'Hộp phấn HADA (10 viên · 8 × 5 × 2 cm) · 42,6 g'
        : 'Khối gỗ chuẩn · 65,0 g';

  return (
    <div className="flex flex-col gap-1 w-full mt-1 pt-1.5 border-t border-white/15">
      <div className="flex items-center gap-2 text-[11px] font-mono">
        <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-sky-300">
          {specLabel}
        </span>
      </div>
      <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
        <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
        Kéo thả trực tiếp lên đĩa trái/phải của{' '}
        <strong className="text-white">Cân Roberval (200g)</strong> hoặc đĩa{' '}
        <strong className="text-white">Cân điện tử</strong> để cân đo khối lượng.
      </div>
    </div>
  );
};
