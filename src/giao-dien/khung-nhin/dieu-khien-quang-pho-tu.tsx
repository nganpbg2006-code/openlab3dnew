import React, { useEffect, useState } from 'react';
import { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  getMagneticSpectrumLiveTelemetry,
  MagneticSpectrumLiveTelemetry,
  MagnetPolarity,
} from '../../phong-lab-3d/quang-pho-tu-3d';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';

interface MagneticControlsProps {
  instance: SceneInstance;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onNotify: (
    msg: string,
    tone?: 'info' | 'success' | 'warning' | 'error',
  ) => void;
}

/**
 * Compact label-only toolbar for standalone Tấm Từ Phổ & Mạt Sắt 3D (`magnetic-spectrum-bar`)
 */
export const MagneticSpectrumControls: React.FC<MagneticControlsProps> = ({
  instance,
  onUpdateState,
  onNotify,
}) => {
  const st = instance.instanceState;
  const showFieldLines = Boolean(st.magneticShowFieldLines);
  const showCompassProbe = Boolean(st.magneticShowCompassProbe);
  const filingCount = st.magneticFilingCount ?? 4200;
  const sheetOpacity = st.magneticSheetOpacity ?? 0.65;

  const [telemetry, setTelemetry] = useState<MagneticSpectrumLiveTelemetry>(
    () =>
      getMagneticSpectrumLiveTelemetry(instance.instanceId) ?? {
        magnetDetected: false,
        magnetOnSheet: false,
        isScattered: false,
        filingCount,
        showCompassProbe,
        showFieldLines,
        probeXMm: 0,
        probeZMm: 42,
        probeBMagnitudeMt: 0,
        probeAngleDeg: 90,
        magnetLiftMm: 0,
      },
  );

  useEffect(() => {
    const sync = () => {
      const live = getMagneticSpectrumLiveTelemetry(instance.instanceId);
      if (live) setTelemetry(live);
    };
    sync();
    const timer = window.setInterval(sync, 120);
    return () => window.clearInterval(timer);
  }, [instance.instanceId]);

  const update = (
    patch: Partial<SceneInstance['instanceState']>,
    msg?: string,
  ) => {
    onUpdateState(instance.instanceId, patch);
    labSoundEngine.play('ui-toggle', 0.75);
    if (msg) onNotify(msg, 'info');
  };

  return (
    <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
      {/* Row 1: Compact Labels & Essential View Toggles */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <button
          type="button"
          onClick={() =>
            update(
              { magneticShowFieldLines: !showFieldLines },
              !showFieldLines
                ? 'Đã bật lớp Đường sức từ B⃗ (hiện khi đặt Nam châm thẳng lên tấm).'
                : 'Đã ẩn Đường sức từ B⃗.',
            )
          }
          className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
            showFieldLines
              ? 'bg-orange-500/25 border-orange-400/70 text-orange-100'
              : 'bg-slate-900 border-white/20 text-slate-300 hover:bg-slate-800'
          }`}
        >
          Đường sức từ B⃗: {showFieldLines ? 'HIỆN' : 'ẨN'}
        </button>

        <button
          type="button"
          onClick={() =>
            update(
              { magneticShowCompassProbe: !showCompassProbe },
              !showCompassProbe
                ? 'Đã bật Kim nam châm thử 3D — kéo trực tiếp trên tấm nhựa để đo từ trường B⃗.'
                : 'Đã ẩn Kim nam châm thử 3D.',
            )
          }
          className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
            showCompassProbe
              ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
              : 'bg-slate-900 border-white/20 text-slate-300 hover:bg-slate-800'
          }`}
        >
          Kim thử 3D: {showCompassProbe ? 'BẬT' : 'TẮT'}
        </button>

        {/* Live Status & Field Readout Labels */}
        <span className="ml-auto flex items-center gap-2 font-mono text-[11px] font-bold text-slate-200 px-2 py-0.5 rounded-[6px] bg-slate-900 border border-white/15">
          <span
            className={
              telemetry.magnetOnSheet ? 'text-emerald-300' : 'text-amber-300'
            }
          >
            {telemetry.magnetOnSheet
              ? 'Đang có nam châm trên tấm'
              : telemetry.magnetDetected
                ? 'Nam châm đang ở ngoài / đã nhấc'
                : 'Chưa đặt nam châm lên tấm'}
          </span>
          {showCompassProbe && (
            <span className="text-sky-300 border-l border-white/15 pl-2">
              |B⃗| = {telemetry.probeBMagnitudeMt.toFixed(1)} mT ·{' '}
              {telemetry.probeAngleDeg}°
            </span>
          )}
        </span>
      </div>

      {/* Row 2: Compact Labeled Sliders */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300 px-0.5">
        <label className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-200 whitespace-nowrap">
            Mạt sắt: <span className="font-mono text-sky-300">{filingCount}</span>
          </span>
          <input
            type="range"
            min={2000}
            max={5000}
            step={200}
            value={filingCount}
            onChange={(e) =>
              onUpdateState(instance.instanceId, {
                magneticFilingCount: Number(e.target.value),
              })
            }
            className="w-20 accent-sky-400 cursor-pointer"
          />
        </label>

        <label className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-200 whitespace-nowrap">
            Độ mờ tấm:{' '}
            <span className="font-mono text-slate-100">
              {Math.round(sheetOpacity * 100)}%
            </span>
          </span>
          <input
            type="range"
            min={0.15}
            max={0.85}
            step={0.05}
            value={sheetOpacity}
            onChange={(e) =>
              onUpdateState(instance.instanceId, {
                magneticSheetOpacity: Number(e.target.value),
              })
            }
            className="w-20 accent-slate-300 cursor-pointer"
          />
        </label>
      </div>

      {/* Row 3: Concise Direct Mouse-Gesture Label */}
      <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
        <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
        Kéo <strong className="text-white">Nam châm thẳng</strong> đặt lên tấm để tạo từ phổ · Lắc{' '}
        <strong className="text-white">tấm nhựa</strong> sang hai bên để tản mạt sắt (nhấp nhẹ để gõ rung) · Kéo{' '}
        <strong className="text-white">lọ rắc</strong> qua tấm để rắc lại · Kéo viền xám để dời tấm.
      </div>
    </div>
  );
};

interface BarMagnetControlsProps extends MagneticControlsProps {
  showFieldLines?: boolean;
  onToggleFieldLines?: () => void;
}

/**
 * Compact label-only toolbar for standalone Thanh Nam Châm Thẳng 3D (`bar-magnet-3d`)
 */
export const BarMagnetControls: React.FC<BarMagnetControlsProps> = ({
  instance,
  onUpdateState,
  onNotify,
  showFieldLines = false,
  onToggleFieldLines,
}) => {
  const st = instance.instanceState;
  const polarity: MagnetPolarity =
    st.magneticPolarity === 'N-S' ? 'N-S' : 'S-N';
  const magnetStrength = st.magneticStrength ?? 1.0;

  return (
    <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => {
            const nextPol: MagnetPolarity = polarity === 'S-N' ? 'N-S' : 'S-N';
            onUpdateState(instance.instanceId, { magneticPolarity: nextPol });
            labSoundEngine.play('ui-toggle', 0.75);
            onNotify(`Đã đảo cực thanh nam châm sang chiều ${nextPol}.`, 'info');
          }}
          className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 hover:bg-slate-800 border border-white/20 text-slate-100 cursor-pointer transition-colors"
        >
          Chiều cực:{' '}
          <span className="text-sky-300">
            {polarity === 'S-N' ? 'S' : 'N'}
          </span>
          –
          <span className="text-red-400">
            {polarity === 'S-N' ? 'N' : 'S'}
          </span>
        </button>

        {onToggleFieldLines && (
          <button
            type="button"
            role="switch"
            aria-checked={showFieldLines}
            onClick={() => {
              const next = !showFieldLines;
              onToggleFieldLines();
              labSoundEngine.play('ui-toggle', 0.75);
              onNotify(
                next
                  ? 'Đã bật Đường sức từ 3D (chiều N → S, biến dạng động theo từ trường tổng hợp).'
                  : 'Đã ẩn Đường sức từ 3D.',
                'info',
              );
            }}
            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] font-semibold border cursor-pointer transition-colors ${
              showFieldLines
                ? 'bg-cyan-600/35 border-cyan-400/75 text-cyan-100 hover:bg-cyan-600/45'
                : 'bg-slate-900 border-white/20 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <span>Hiện đường sức từ</span>
            <span
              className={`inline-flex items-center w-6 h-3 rounded-full p-0.5 transition-colors ${
                showFieldLines ? 'bg-cyan-400' : 'bg-slate-600'
              }`}
            >
              <span
                className={`block w-2 h-2 rounded-full bg-white transition-transform ${
                  showFieldLines ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        )}

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="font-semibold text-slate-200 whitespace-nowrap">
            Từ trường B₀:{' '}
            <span className="font-mono text-amber-300">
              {magnetStrength.toFixed(1)}×
            </span>
          </span>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.1}
            value={magnetStrength}
            onChange={(e) =>
              onUpdateState(instance.instanceId, {
                magneticStrength: Number(e.target.value),
              })
            }
            className="w-24 accent-amber-400 cursor-pointer"
          />
        </label>
      </div>

      <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
        <span className="font-semibold text-sky-300">Tương tác từ 3D:</span>{' '}
        Đưa 2 thanh nam châm gần nhau để xem <strong className="text-red-300">cùng cực đẩy lùi</strong> /{' '}
        <strong className="text-sky-300">khác cực hút dính</strong> · Bật{' '}
        <strong className="text-cyan-200">Hiện đường sức từ</strong> để quan sát đường sức biến dạng theo thời gian thực · Nhấp đúp để đảo cực S–N.
      </div>
    </div>
  );
};

/**
 * Compact toolbar for standalone Kim nam châm trên trục thẳng đứng (`compass-needle-stand`)
 * with toggle switch for the N–S–E–W degree dial ring beneath the base.
 */
export const CompassNeedleStandControls: React.FC<MagneticControlsProps> = ({
  instance,
  onUpdateState,
  onNotify,
}) => {
  const showDial = Boolean(instance.instanceState.compassShowDial);

  return (
    <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <button
          type="button"
          role="switch"
          aria-checked={showDial}
          onClick={() => {
            const nextVal = !showDial;
            onUpdateState(instance.instanceId, { compassShowDial: nextVal });
            labSoundEngine.play('ui-toggle', 0.75);
            onNotify(
              nextVal
                ? 'Đã bật vòng chia độ Bắc – Nam – Đông – Tây (N – S – E – W) dưới chân đế.'
                : 'Đã tắt vòng chia độ dưới chân đế kim nam châm.',
              'info',
            );
          }}
          className={`flex items-center gap-2 px-2.5 py-1 rounded-[6px] font-semibold border cursor-pointer transition-colors ${
            showDial
              ? 'bg-sky-600/35 border-sky-400/70 text-sky-100 hover:bg-sky-600/45'
              : 'bg-slate-900 border-white/20 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <span>Vòng chia độ N–S–E–W</span>
          <span
            className={`inline-flex items-center w-7 h-3.5 rounded-full p-0.5 transition-colors ${
              showDial ? 'bg-sky-400' : 'bg-slate-600'
            }`}
          >
            <span
              className={`block w-2.5 h-2.5 rounded-full bg-white transition-transform ${
                showDial ? 'translate-x-3.5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        <span className="text-[10.5px] text-slate-300/90">
          <span className="text-red-400 font-bold">Đỏ (N)</span> chỉ Bắc ·{' '}
          <span className="text-blue-400 font-bold">Xanh (S)</span> chỉ Nam
        </span>
      </div>

      <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
        <span className="font-semibold text-sky-300">Tương tác vật lí:</span>{' '}
        Kéo đặt tự do trên bàn hoặc kệ gỗ · Đưa lại gần <strong className="text-white">Nam châm thẳng</strong> hoặc{' '}
        <strong className="text-white">mạch điện có dòng chạy</strong> để kim dao động tắt dần và xoay theo từ trường tổng hợp.
      </div>
    </div>
  );
};

