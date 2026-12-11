import React, { useEffect, useState } from 'react';
import { ProceduralArchetype, SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  ACOUSTIC_FORK_SPECS,
  ACOUSTIC_STRIKE_FORCE_DEFAULT_N,
  ACOUSTIC_STRIKE_FORCE_MAX_N,
  ACOUSTIC_STRIKE_FORCE_MIN_N,
  AcousticLiveTelemetry,
  getAcousticLiveTelemetry,
  getAcousticScopeRearPartInfo,
  LOCKED_TIMEBASE_MS,
  validateAcousticStrikeForce,
} from '../../phong-lab-3d/phong-lab-am-thanh-3d';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';

interface AcousticControlsProps {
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
}

/**
 * Compact label-only toolbar for the 7 separated Acoustic & Oscilloscope tools.
 * All physical actions (mounting forks, striking mallet, turning Time/div & Volts/div knobs,
 * freezing CRT, plugging/unplugging BNC cable, mounting mic on stand) are performed directly
 * via 3D mouse drag-and-drop / click on the bench.
 */
export const AcousticEquipmentControls: React.FC<AcousticControlsProps> = ({
  instance,
  archetype,
  onUpdateState,
  onNotify,
}) => {
  const st = instance.instanceState;

  const [telemetry, setTelemetry] = useState<AcousticLiveTelemetry | undefined>(
    () => getAcousticLiveTelemetry(instance.instanceId),
  );

  // Ô nhập lực gõ búa (đợt sửa 2, việc 4): null = đang hiển thị lực hiện tại.
  const [forceText, setForceText] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setTelemetry(getAcousticLiveTelemetry(instance.instanceId));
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

  if (archetype === 'acoustic-fork-rack') {
    const decayEnabled = st.acousticDecayEnabled ?? true;
    const muted = Boolean(st.acousticMuted);
    const fId = telemetry?.mountedForkId;
    const mountedSpec = fId ? ACOUSTIC_FORK_SPECS[fId] : null;

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-sky-300">
            {mountedSpec
              ? `Đang lắp: ${mountedSpec.code} · ${mountedSpec.frequencyHz} Hz (T = ${(1000 / mountedSpec.frequencyHz).toFixed(2)} ms)`
              : 'Chưa lắp âm thoa vào Hộp cộng hưởng'}
          </span>

          <button
            type="button"
            onClick={() =>
              update(
                { acousticDecayEnabled: !decayEnabled },
                !decayEnabled
                  ? 'Đã bật tắt dần tự nhiên theo thời gian.'
                  : 'Đã giữ biên độ dao động không tắt dần để dễ quan sát.',
              )
            }
            className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
              decayEnabled
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                : 'bg-slate-900 border-white/20 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Tắt dần: {decayEnabled ? 'BẬT' : 'TẮT'}
          </button>

          <button
            type="button"
            onClick={() =>
              update(
                { acousticMuted: !muted },
                !muted ? 'Đã tắt loa phát âm.' : 'Đã bật loa phát âm Web Audio.',
              )
            }
            className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
              !muted
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                : 'bg-red-500/20 border-red-400/60 text-red-100'
            }`}
          >
            {muted ? 'Loa: TẮT' : 'Loa: BẬT'}
          </button>
        </div>

        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Giữ chuột kéo từng <strong className="text-white">âm thoa (C3/C4/C5/C6)</strong> sang lỗ giữa{' '}
          <strong className="text-white">Hộp cộng hưởng (1 lỗ)</strong> hoặc kéo trả lại giá · Kéo phần giá gỗ để di chuyển giá.
        </div>
      </div>
    );
  }

  if (archetype === 'acoustic-resonance-box') {
    const showWaves = st.acousticShowSoundWaves ?? true;
    const fId = telemetry?.mountedForkId;
    const mountedSpec = fId ? ACOUSTIC_FORK_SPECS[fId] : null;

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-emerald-300">
            {mountedSpec
              ? `${mountedSpec.code} · ${mountedSpec.frequencyHz} Hz${telemetry?.isVibrating ? ` · Biên độ ${Math.round((telemetry.envelope ?? 0) * 100)}%` : ' · Chờ gõ búa'}`
              : 'Lỗ cắm trống (Chờ lắp âm thoa)'}
          </span>

          <button
            type="button"
            onClick={() =>
              update(
                { acousticShowSoundWaves: !showWaves },
                !showWaves
                  ? 'Đã hiện lớp sóng âm 3D lan truyền.'
                  : 'Đã ẩn lớp sóng âm 3D.',
              )
            }
            className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
              showWaves
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                : 'bg-slate-900 border-white/20 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Sóng âm 3D: {showWaves ? 'HIỆN' : 'ẨN'}
          </button>
        </div>

        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">âm thoa</strong> từ Giá 4 âm thoa thả vào lỗ giữa hộp · Kéo{' '}
          <strong className="text-white">Búa cao su</strong> chạm vào nhánh âm thoa để phát âm.
        </div>
      </div>
    );
  }

  if (archetype === 'acoustic-rubber-mallet') {
    // Lực gõ đang chọn (N) + kết quả lần gõ gần nhất — đợt sửa 2, việc 4.
    const currentForce =
      telemetry?.strikeForceN ??
      st.acousticStrikeForceN ??
      ACOUSTIC_STRIKE_FORCE_DEFAULT_N;
    const lastStrike =
      telemetry?.lastStrikeForceN !== undefined &&
      telemetry?.lastStrikeForceN !== null
        ? {
            forceN: telemetry.lastStrikeForceN,
            forkCode: telemetry.lastStrikeForkCode,
            frequencyHz: telemetry.frequencyHz,
            amplitudePct: telemetry.lastStrikeAmplitudePct,
            loudnessDb: telemetry.lastStrikeLoudnessDb,
            decaySec: telemetry.lastStrikeDecaySec,
            ringTimeSec: telemetry.lastStrikeRingTimeSec,
          }
        : null;

    const commitForce = () => {
      const raw = (forceText ?? '').trim();
      if (raw === '') {
        setForceText(null);
        return;
      }
      const value = Number(raw);
      const err = validateAcousticStrikeForce(value);
      if (err) {
        onNotify(err, 'warning');
        setForceText(null);
        return;
      }
      setForceText(null);
      update(
        { acousticStrikeForceN: value },
        `Đã đặt lực gõ búa: ${value} N — biên độ và độ to của âm thoa sẽ thay đổi theo lực.`,
      );
    };

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <label
            htmlFor="acoustic-strike-force"
            className="font-bold text-white"
          >
            Lực gõ búa:
          </label>
          <input
            id="acoustic-strike-force"
            type="number"
            min={ACOUSTIC_STRIKE_FORCE_MIN_N}
            max={ACOUSTIC_STRIKE_FORCE_MAX_N}
            step={1}
            value={forceText ?? String(currentForce)}
            onChange={(e) => setForceText(e.target.value)}
            onBlur={commitForce}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            className="w-16 rounded-[6px] border border-white/20 bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-sky-300 outline-none focus:border-sky-400"
          />
          <span className="font-mono font-bold text-slate-300">N</span>
          <span className="text-slate-400">
            ({ACOUSTIC_STRIKE_FORCE_MIN_N}–{ACOUSTIC_STRIKE_FORCE_MAX_N} N · lực
            càng lớn, âm càng to và ngân càng lâu)
          </span>
        </div>

        {lastStrike && (
          <div className="rounded-[6px] border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 text-[11px] leading-snug text-emerald-100">
            <strong>Lần gõ gần nhất:</strong> {lastStrike.forkCode ?? 'Âm thoa'}
            {lastStrike.frequencyHz > 0 ? ` · ${lastStrike.frequencyHz} Hz` : ''}{' '}
            · Lực {lastStrike.forceN} N · Biên độ {lastStrike.amplitudePct ?? '—'}
            % · Độ to {lastStrike.loudnessDb ?? '—'} dB
            {lastStrike.ringTimeSec !== undefined &&
            lastStrike.ringTimeSec !== null
              ? ` · Ngân ${lastStrike.ringTimeSec.toFixed(1)} s`
              : ''}
            {lastStrike.decaySec !== undefined && lastStrike.decaySec !== null
              ? ` (τ = ${lastStrike.decaySec.toFixed(1)} s)`
              : ''}
          </div>
        )}

        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">cán/đầu búa cao su</strong> vung chạm trực tiếp vào nhánh âm thoa đang lắp trên hộp (hoặc nhấp nhanh vào búa để vung gõ tự động) · Kéo đế đen để dời giá búa.
        </div>
      </div>
    );
  }

  if (archetype === 'acoustic-oscilloscope') {
    const timebaseLocked = st.acousticTimebaseLocked ?? true;
    const tbMs = telemetry?.timebaseMs ?? st.acousticTimebaseMs ?? LOCKED_TIMEBASE_MS;
    const gainV = telemetry?.verticalGainV ?? st.acousticVerticalGainV ?? 1.0;
    // Bộ phận mặt sau vừa bấm (đợt sửa 2, việc 2) — hiện bảng thông tin nhỏ.
    const rearInfo = st.acousticSelectedRearPart
      ? getAcousticScopeRearPartInfo(st.acousticSelectedRearPart)
      : null;

    return (
      <div className="flex flex-col gap-1.5 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-emerald-300">
            {telemetry?.cableConnected && telemetry.mountedForkId
              ? `f = ${telemetry.frequencyHz} Hz | T = ${telemetry.periodMs.toFixed(2)} ms · ${telemetry.cyclesVisible.toFixed(1)} chu kì`
              : telemetry?.cableConnected
                ? 'CH1: Đã nối BNC · 0 V'
                : 'CH1: Chưa nối Cáp BNC'}
          </span>

          <span className="px-2 py-0.5 rounded-[6px] font-mono font-bold bg-slate-900 border border-white/15 text-sky-300">
            Time/div: {tbMs.toFixed(2)} ms · Gain: {gainV} V/div
          </span>

          <button
            type="button"
            onClick={() =>
              update(
                {
                  acousticTimebaseLocked: !timebaseLocked,
                  acousticTimebaseMs: !timebaseLocked ? LOCKED_TIMEBASE_MS : tbMs,
                },
                !timebaseLocked
                  ? 'Đã khóa Time/div = 1.56 ms/ô (2 / 4 / 8 / 16 chu kì chuẩn).'
                  : 'Đã mở khóa Time/div — kéo xoay núm xanh trên máy để chỉnh.',
              )
            }
            className={`px-2 py-0.5 rounded-[6px] font-bold border cursor-pointer transition-colors ${
              timebaseLocked
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                : 'bg-amber-500/20 border-amber-400/60 text-amber-100'
            }`}
          >
            Time/div: {timebaseLocked ? 'KHÓA 1.56ms' : 'MỞ KHÓA'}
          </button>
        </div>

        {rearInfo && (
          <div className="rounded-[6px] border border-sky-400/40 bg-sky-500/10 px-2 py-1 text-[11px] leading-snug text-sky-100">
            <strong>{rearInfo.title}</strong> — {rearInfo.detail}
          </div>
        )}

        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo xoay <strong className="text-white">núm đỏ VOLTS/DIV</strong> &{' '}
          <strong className="text-white">núm xanh TIME/DIV</strong> trực tiếp trên mặt máy · Nhấp{' '}
          <strong className="text-white">màn hình CRT</strong> để giữ sóng & đo T · Nhấp nút{' '}
          <strong className="text-white">POWER đỏ</strong> để bật/tắt nguồn · Bấm vào từng bộ phận{' '}
          <strong className="text-white">mặt sau máy</strong> (ổ cắm AC, cầu chì, cổng BNC, cọc
          GND…) để xem giải thích · Bấm{' '}
          <strong className="text-white">nắp ổ điện âm sàn</strong> dưới gầm bàn để mở/đậy.
        </div>
      </div>
    );
  }

  if (archetype === 'acoustic-microphone') {
    return (
      <div className="flex flex-col gap-1 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-emerald-300">
            {telemetry?.cableConnected ? 'Cáp BNC: ĐÃ NỐI' : 'Cáp BNC: CHƯA NỐI'}
          </span>
          {telemetry && telemetry.micDistanceCm > 0 && (
            <span className="px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 text-sky-300">
              Khoảng cách: {telemetry.micDistanceCm} cm · Độ thu {telemetry.signalStrengthPct}%
            </span>
          )}
        </div>
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">Micro thu âm</strong> gắn lên ngàm chữ U của{' '}
          <strong className="text-white">Giá đỡ micro</strong>, hoặc dời gần/xa Hộp cộng hưởng để quan sát biên độ sóng thay đổi.
        </div>
      </div>
    );
  }

  if (archetype === 'acoustic-mic-stand') {
    return (
      <div className="flex flex-col gap-1 w-full mt-1 pt-1.5 border-t border-white/15">
        <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
          <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
          Kéo <strong className="text-white">Micro thu âm</strong> thả vào ngàm chữ U trên đỉnh trụ để cố định · Di chuyển chân đế sẽ mang theo micro gắn trên giá.
        </div>
      </div>
    );
  }

  // acoustic-bnc-cable
  return (
    <div className="flex flex-col gap-1 w-full mt-1 pt-1.5 border-t border-white/15">
      <div className="flex items-center gap-2 text-[11px] font-mono">
        <span
          className={`px-2 py-0.5 rounded-[6px] font-bold bg-slate-900 border border-white/15 ${
            telemetry?.cableConnected ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {telemetry?.cableConnected
            ? 'Trạng thái: Đã nối Micro thu âm → CH1 INPUT'
            : 'Trạng thái: Chưa nối (cần có Micro thu âm & Dao động kí)'}
        </span>
      </div>
      <div className="text-[10.5px] text-slate-300/90 px-0.5 leading-snug">
        <span className="font-semibold text-sky-300">Thao tác chuột 3D:</span>{' '}
        Cáp tự nối khi có <strong className="text-white">Micro thu âm</strong> &{' '}
        <strong className="text-white">Dao động kí</strong> · Kéo <strong className="text-white">đầu giắc xanh/lục</strong> để rút cáp ra hoặc cắm lại vào cổng.
      </div>
    </div>
  );
};
