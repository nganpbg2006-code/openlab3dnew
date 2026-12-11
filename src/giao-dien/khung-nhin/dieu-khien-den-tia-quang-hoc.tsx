import React from 'react';
import {
  Camera,
  Eye,
  MoveRight,
  Power,
  PowerOff,
  RotateCcw,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  BEAM_PRESETS,
  OPTICS,
  applyFocalSnap,
  computeOpticalState,
  type BeamType,
} from '../../phong-lab-3d/den-chieu/vat-ly';

export interface OpticalBeamLampControlsProps {
  instance: SceneInstance;
  onUpdateState: (instanceId: string, patch: Partial<SceneInstance['instanceState']>) => void;
  onFocusView?: (view: 'overview' | 'lens') => void;
}

const PRESET_ORDER: BeamType[] = ['parallel', 'converging', 'diverging'];

function BeamGlyph({ type, dimmed }: { type: BeamType; dimmed: boolean }) {
  const stroke = dimmed
    ? '#64748b'
    : type === 'parallel'
      ? '#fbbf24'
      : type === 'converging'
        ? '#f59e0b'
        : '#38bdf8';

  return (
    <svg width="22" height="16" viewBox="0 0 22 16" fill="none" aria-hidden="true" className="shrink-0">
      {type === 'parallel' && (
        <>
          <path d="M1 3.5H19M1 8H19M1 12.5H19" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16.5 1.5L19.5 3.5L16.5 5.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16.5 10.5L19.5 12.5L16.5 14.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {type === 'converging' && (
        <>
          <path d="M1 2.5L19 8L1 13.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M1 8H19" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="19" cy="8" r="2" fill={stroke} />
        </>
      )}
      {type === 'diverging' && (
        <>
          <path d="M1 6L19 2M1 8H19M1 10L19 14" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16.5 1L19.5 2L17.5 4.4" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17.5 11.6L19.5 14L16.5 15" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export const OpticalBeamLampControls: React.FC<OpticalBeamLampControlsProps> = ({
  instance,
  onUpdateState,
  onFocusView,
}) => {
  const st = instance.instanceState || {};
  const bulbDistanceCm =
    typeof st.opticalBulbDistanceCm === 'number'
      ? st.opticalBulbDistanceCm
      : OPTICS.FOCAL_LENGTH_CM;
  const isPowerOn = st.opticalPowerOn !== false;
  const isCutaway = Boolean(st.opticalCutaway);
  const showRays = st.opticalShowRays !== false;

  const optical = computeOpticalState(bulbDistanceCm);
  const showConvergence =
    isPowerOn &&
    optical.beamType === 'converging' &&
    optical.convergenceDistance !== null &&
    optical.convergenceDistance <= OPTICS.BEAM_LENGTH_CM;

  const handleSelectPreset = (type: BeamType) => {
    onUpdateState(instance.instanceId, {
      opticalBulbDistanceCm: BEAM_PRESETS[type].d,
      opticalPowerOn: true,
    });
  };

  const handleSliderChange = (rawValue: number) => {
    const snapped = applyFocalSnap(rawValue);
    onUpdateState(instance.instanceId, {
      opticalBulbDistanceCm: snapped,
    });
  };

  const handleReset = () => {
    onUpdateState(instance.instanceId, {
      opticalBulbDistanceCm: OPTICS.FOCAL_LENGTH_CM,
      opticalPowerOn: true,
      opticalCutaway: false,
      opticalShowRays: true,
    });
    onFocusView?.('overview');
  };

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/85 bg-[#0d1524]/96 p-3 text-slate-100 shadow-2xl max-w-[820px]">
      {/* Header Row: Title, Optical Regime Badge, d/f Readout & Camera Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15">
            {isPowerOn ? (
              <BeamGlyph type={optical.beamType} dimmed={false} />
            ) : (
              <PowerOff className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Đèn chiếu chùm sáng (Hình 15.3 · KHTN 7)
              </h4>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                  !isPowerOn
                    ? 'border-slate-700 bg-slate-800/80 text-slate-400'
                    : optical.beamType === 'parallel'
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                      : optical.beamType === 'converging'
                        ? 'border-orange-400/50 bg-orange-500/20 text-orange-200'
                        : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                }`}
              >
                {isPowerOn ? optical.title : 'Đèn đang tắt'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Kéo nút đỏ trên thân đèn hoặc bấm công tắc nguồn 3D để thay đổi chùm tia sáng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-2.5 py-1 text-xs font-mono tabular-nums">
            <span className="font-bold text-amber-300">{optical.comparison}</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-200">d = {optical.d.toFixed(1)} cm</span>
            <span className="text-slate-600">·</span>
            <span className="text-sky-300">f = {OPTICS.FOCAL_LENGTH_CM.toFixed(0)} cm</span>
            {showConvergence && optical.convergenceDistance !== null && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-orange-300">
                  Hội tụ: {optical.convergenceDistance.toFixed(1)} cm
                </span>
              </>
            )}
          </div>

          {onFocusView && (
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => onFocusView('overview')}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors"
                title="Góc nhìn toàn cảnh chùm sáng"
              >
                <Camera className="h-3.5 w-3.5" />
                Toàn cảnh
              </button>
              <button
                type="button"
                onClick={() => onFocusView('lens')}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
                title="Soi cận cảnh thấu kính & nút trượt đỏ"
              >
                <Camera className="h-3.5 w-3.5" />
                Cận đèn
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Controls Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* 1. Power Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateState(instance.instanceId, { opticalPowerOn: !isPowerOn })
          }
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            isPowerOn
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Power className="h-3.5 w-3.5 shrink-0" />
          <span>{isPowerOn ? 'Tắt đèn (12V)' : 'Bật đèn (12V)'}</span>
        </button>

        {/* 2. 3 Textbook Beam Presets */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
          {PRESET_ORDER.map((type) => {
            const preset = BEAM_PRESETS[type];
            const active = isPowerOn && optical.beamType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleSelectPreset(type)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        {/* 3. Continuous Bulb Distance Slider */}
        <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs">
          <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
            Trượt bóng (d):
          </span>
          <input
            type="range"
            min={OPTICS.D_MIN_CM}
            max={OPTICS.D_MAX_CM}
            step={0.05}
            value={bulbDistanceCm}
            onChange={(e) => handleSliderChange(parseFloat(e.target.value))}
            className="w-28 sm:w-32 accent-amber-400 cursor-pointer"
          />
          <span className="w-12 text-right font-mono text-[11px] font-bold text-amber-300 tabular-nums">
            {bulbDistanceCm.toFixed(1)} cm
          </span>
        </label>

        {/* 4. Cutaway X-Ray Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateState(instance.instanceId, { opticalCutaway: !isCutaway })
          }
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            isCutaway
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
          title="Nhìn xuyên vỏ kim loại xanh để thấy bóng LED, thanh trượt và tiêu điểm F"
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span>Nhìn thấu vỏ đèn</span>
        </button>

        {/* 5. Ray Arrows Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateState(instance.instanceId, { opticalShowRays: !showRays })
          }
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            showRays
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <MoveRight className="h-3.5 w-3.5 shrink-0" />
          <span>Mũi tên tia sáng</span>
        </button>

        {/* 6. Reset Button */}
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
          title="Đặt lại d = f = 4.0 cm"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Đặt lại</span>
        </button>
      </div>

      {/* Live Physics Explanation Footer */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-3 py-1.5 text-[11.5px] leading-relaxed text-slate-300">
        {isPowerOn
          ? optical.explanation
          : 'Nguồn điện thí nghiệm 12V DC đang ngắt. Bấm công tắc đỏ trên bộ nguồn 3D hoặc nút “Bật đèn (12V)” để quan sát chùm tia sáng.'}
      </div>
    </div>
  );
};
