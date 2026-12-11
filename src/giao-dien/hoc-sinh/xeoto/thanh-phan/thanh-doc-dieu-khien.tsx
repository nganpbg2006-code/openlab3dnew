import {
  ArrowRight,
  Car,
  ChevronDown,
  ChevronUp,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Square,
  Tag,
  Video,
  Volume2,
} from 'lucide-react';
import {
  NARRATION_CHAPTERS,
  STREAM_NOTES,
  ZONE_DESCRIPTIONS,
} from '../du-lieu/noi-dung-giao-duc';
import {
  CarDisplayMode,
  GasStreamFilter,
  NarrationChapterId,
  SimulationState,
} from '../kieu-du-lieu/mo-phong';
import { NarratorStatus } from '../tien-ich/thuyet-minh';

interface ControlDockProps {
  state: SimulationState;
  collapsed: boolean;
  narrationOpen: boolean;
  activeChapterId: NarrationChapterId;
  narratorStatus: NarratorStatus;
  narratorError: string | null;
  onToggleCollapse: () => void;
  onToggleNarrationBar: () => void;
  onSelectChapter: (chapterId: NarrationChapterId, autoPlayVoice: boolean) => void;
  onToggleNarratorPlayPause: () => void;
  onStopNarrator: () => void;
  onTogglePlay: () => void;
  onResetSim: () => void;
  onResetCamera: () => void;
  onSelectStream: (stream: GasStreamFilter) => void;
  onSelectCarMode: (mode: CarDisplayMode) => void;
  onChangeRpm: (rpm: number) => void;
  onChangeOxygen: (oxygen: number) => void;
  onToggleOption: (key: 'showCutaway' | 'showShell' | 'showLabels' | 'showArrows') => void;
}

export function ControlDock({
  state,
  collapsed,
  narrationOpen,
  activeChapterId,
  narratorStatus,
  narratorError,
  onToggleCollapse,
  onToggleNarrationBar,
  onSelectChapter,
  onToggleNarratorPlayPause,
  onStopNarrator,
  onTogglePlay,
  onResetSim,
  onResetCamera,
  onSelectStream,
  onSelectCarMode,
  onChangeRpm,
  onChangeOxygen,
  onToggleOption,
}: ControlDockProps) {
  const playLabel =
    state.playbackStatus === 'playing'
      ? 'Đang mô phỏng (Tạm dừng)'
      : state.playbackStatus === 'paused'
        ? 'Tiếp tục mô phỏng'
        : 'Bắt đầu mô phỏng';

  const zoneInfo = ZONE_DESCRIPTIONS[state.zone];
  const streamNote = STREAM_NOTES[state.gasStream];
  const activeChapter =
    NARRATION_CHAPTERS.find((c) => c.id === activeChapterId) ?? NARRATION_CHAPTERS[0];

  const isNarrating =
    narratorStatus === 'speaking' || narratorStatus === 'loading' || narratorStatus === 'paused';

  // Oxygen combustion state description
  const oxygenStatus =
    state.oxygenLevel <= 38
      ? {
          label: 'Thiếu O₂ (Cháy không hoàn toàn — Nhiều CO)',
          colorClass: 'text-amber-300',
        }
      : state.oxygenLevel >= 68
        ? {
            label: 'Đủ O₂ (Cháy hoàn toàn — Ít CO)',
            colorClass: 'text-sky-300',
          }
        : {
            label: 'Mức O₂ trung bình (CO vừa phải)',
            colorClass: 'text-teal-200',
          };

  const headlineText =
    state.zone === 'catalyst' ? streamNote.title : zoneInfo.title;
  const bodyText =
    state.zone === 'catalyst' ? streamNote.text : zoneInfo.summary;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex flex-col items-center px-2.5 sm:bottom-3">
      {/* Compact Edge Tabs: Voice Guide + Collapse */}
      <div className="pointer-events-auto mb-1 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleNarrationBar}
          aria-expanded={narrationOpen}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold shadow-md transition-colors whitespace-nowrap cursor-pointer ${
            narrationOpen || isNarrating
              ? 'border-teal-400/70 bg-[#0d262b]/95 text-teal-200 hover:bg-[#113239]'
              : 'border-slate-700/80 bg-[#101929]/95 text-slate-200 hover:border-teal-500/60 hover:text-white'
          }`}
        >
          <Volume2 className="h-3.5 w-3.5 text-teal-400" />
          <span>
            {narratorStatus === 'speaking'
              ? 'Đang thuyết minh'
              : narratorStatus === 'loading'
                ? 'Đang tải giọng nói...'
                : 'Giọng nữ giải thích (5 phần)'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#101929]/95 px-2.5 py-1 text-[11px] font-medium text-slate-200 shadow-md transition-colors hover:border-teal-500/60 hover:text-white whitespace-nowrap cursor-pointer"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-teal-400" />
              <span>Hiện bảng điều khiển</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              <span>Thu gọn</span>
            </>
          )}
        </button>
      </div>

      {/* Compact Unified Bottom Dock (solid/rgba surface — zero backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-auto w-full max-w-[1080px] rounded-xl border border-slate-700/80 bg-[#101929]/96 shadow-2xl transition-all duration-200 ${
          collapsed
            ? 'pointer-events-none translate-y-6 opacity-0 max-h-0 overflow-hidden border-transparent'
            : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Expandable 5-Chapter Voice Narration Panel */}
        {narrationOpen && (
          <div className="border-b border-slate-800 bg-[#0c1422] px-3 py-2 rounded-t-xl">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {NARRATION_CHAPTERS.map((chap) => {
                  const isActive = chap.id === activeChapterId;
                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => onSelectChapter(chap.id, true)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-teal-500 text-slate-950 font-semibold'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      {chap.shortTitle}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleNarratorPlayPause}
                  disabled={narratorStatus === 'loading'}
                  className="inline-flex items-center gap-1.5 rounded-md border border-teal-500/60 bg-teal-500/20 px-2.5 py-1 text-[11px] font-semibold text-teal-200 transition-colors hover:bg-teal-500/30 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {narratorStatus === 'loading' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Đang tạo giọng...</span>
                    </>
                  ) : narratorStatus === 'speaking' ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Tạm dừng đọc</span>
                    </>
                  ) : narratorStatus === 'paused' ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Đọc tiếp</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe phần này</span>
                    </>
                  )}
                </button>

                {isNarrating && (
                  <button
                    type="button"
                    onClick={onStopNarrator}
                    title="Dừng thuyết minh"
                    className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                  >
                    <Square className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-1.5 text-xs leading-relaxed vi-prose whitespace-normal tracking-normal [word-spacing:normal]">
              <p className="text-slate-100 whitespace-normal tracking-normal [word-spacing:normal]">
                <span className="font-semibold text-teal-300">
                  {activeChapter.title}:
                </span>{' '}
                <span>{activeChapter.subtitle}</span>
              </p>
              {narratorError && (
                <p className="mt-0.5 text-[11px] text-amber-300 whitespace-normal">{narratorError}</p>
              )}
            </div>
          </div>
        )}

        {/* Compact Explanation Row with explicit normal Vietnamese spacing */}
        {!narrationOpen && (
          <div className="border-b border-slate-800 px-3.5 py-1.5">
            <p className="text-xs text-slate-200 leading-relaxed vi-prose whitespace-normal tracking-normal [word-spacing:normal]">
              <span className="font-semibold text-teal-300">
                {headlineText}:
              </span>{' '}
              <span>{bodyText}</span>
            </p>
          </div>
        )}

        {/* Interactive Engine RPM + Combustion Oxygen (O₂) Sliders Row */}
        <div className="grid grid-cols-1 gap-2 border-b border-slate-800/90 bg-[#0d1626] px-3.5 py-2 md:grid-cols-2 md:gap-5">
          {/* Slider 1: Engine RPM (Vòng tua động cơ) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label
                htmlFor="rpm-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-200 vi-prose"
              >
                <Gauge className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                <span>Tốc độ động cơ (Vòng tua)</span>
              </label>
              <span className="font-formula font-semibold text-teal-300 tabular-nums whitespace-nowrap">
                {state.engineRpm} vòng/phút
              </span>
            </div>
            <input
              id="rpm-slider"
              type="range"
              min={1000}
              max={4500}
              step={100}
              value={state.engineRpm}
              onChange={(e) => onChangeRpm(Number(e.target.value))}
              className="sim-slider w-full"
            />
          </div>

          {/* Slider 2: Combustion Oxygen Level (Lượng không khí O₂) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label
                htmlFor="oxygen-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-200 vi-prose"
              >
                <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Lượng không khí (O₂) cấp vào động cơ</span>
              </label>
              <span className={`font-semibold text-[11px] vi-prose ${oxygenStatus.colorClass}`}>
                {oxygenStatus.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-amber-300/90 whitespace-nowrap">
                Thiếu O₂
              </span>
              <input
                id="oxygen-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={state.oxygenLevel}
                onChange={(e) => onChangeOxygen(Number(e.target.value))}
                className={`sim-slider w-full ${state.oxygenLevel <= 38 ? 'sim-slider-amber' : ''}`}
              />
              <span className="text-[10px] font-medium text-sky-300/90 whitespace-nowrap">
                Đủ O₂
              </span>
            </div>
          </div>
        </div>

        {/* Main Interactive Controls Bar + Inline Compact Particle Key */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 sm:px-3.5">
          {/* Group 1: Start / Pause / Reset */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.playbackStatus === 'playing'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50 hover:bg-amber-500/30'
                  : 'bg-teal-500 text-slate-950 hover:bg-teal-400'
              }`}
            >
              {state.playbackStatus === 'playing' ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{playLabel}</span>
            </button>

            <button
              type="button"
              onClick={onResetSim}
              title="Đặt lại mô phỏng"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại</span>
            </button>
          </div>

          {/* Group 2: Car Body Mode */}
          <div
            className="flex items-center gap-0.5 rounded-lg border border-slate-700/80 bg-[#0b1220] p-0.5"
            role="group"
            aria-label="Chế độ hiển thị thân xe ô tô"
          >
            <span className="hidden items-center px-1.5 text-slate-400 xl:inline-flex" aria-hidden="true">
              <Car className="h-3.5 w-3.5" />
            </span>
            {(
              [
                { id: 'solid', label: 'Xe đầy đủ' },
                { id: 'xray', label: 'X-quang' },
                { id: 'hidden', label: 'Ẩn xe' },
              ] as const
            ).map((item) => {
              const active = state.carMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectCarMode(item.id)}
                  aria-pressed={active}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-teal-500/25 text-teal-200 border border-teal-500/50'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Group 3: Gas Stream Filter */}
          <div
            className="flex items-center gap-0.5 rounded-lg border border-slate-700/80 bg-[#0b1220] p-0.5"
            role="group"
            aria-label="Chọn luồng khí chuyển hóa"
          >
            {(
              [
                { id: 'all', label: 'Cả hai' },
                { id: 'co', label: 'CO → CO₂' },
                { id: 'nox', label: 'Oxide N → N₂' },
              ] as const
            ).map((item) => {
              const active = state.gasStream === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectStream(item.id)}
                  aria-pressed={active}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-teal-500/25 text-teal-200 border border-teal-500/50'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Group 4: Visibility Toggles */}
          <div className="flex flex-wrap items-center gap-1">
            <ToggleButton
              active={state.showCutaway}
              onClick={() => onToggleOption('showCutaway')}
              icon={<Scissors className="h-3 w-3" />}
              label="Mặt cắt"
            />
            <ToggleButton
              active={state.showShell}
              onClick={() => onToggleOption('showShell')}
              icon={<Layers className="h-3 w-3" />}
              label="Vỏ hộp"
            />
            <ToggleButton
              active={state.showLabels}
              onClick={() => onToggleOption('showLabels')}
              icon={<Tag className="h-3 w-3" />}
              label="Nhãn"
            />
            <ToggleButton
              active={state.showArrows}
              onClick={() => onToggleOption('showArrows')}
              icon={<ArrowRight className="h-3 w-3" />}
              label="Mũi tên"
            />
            <button
              type="button"
              onClick={onResetCamera}
              title="Đặt lại góc nhìn camera (R)"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Video className="h-3 w-3 text-slate-300" />
              <span className="hidden xl:inline">Camera</span>
            </button>
          </div>
        </div>

        {/* Ultra-Compact Particle Color Legend Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-slate-800/80 bg-[#0b1322] px-3.5 py-1 rounded-b-xl text-[11px] text-slate-300">
          <span className="font-semibold text-slate-400 whitespace-nowrap">Màu hạt:</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
            <span>
              <strong className="text-amber-300 font-semibold">Vàng cam:</strong> CO (độc)
            </span>
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
            <span>
              <strong className="text-sky-300 font-semibold">Xanh dương:</strong> CO₂
            </span>
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
            <span>
              <strong className="text-rose-300 font-semibold">Đỏ hồng:</strong> Oxide N (độc)
            </span>
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>
              <strong className="text-emerald-300 font-semibold">Xanh lá:</strong> N₂
            </span>
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-cyan-200" aria-hidden="true" />
            <span>
              <strong className="text-cyan-200 font-semibold">Xanh nhạt:</strong> H₂O
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

interface ToggleButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

function ToggleButton({ active, onClick, icon, label }: ToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'border-teal-500/60 bg-teal-500/18 text-teal-200'
          : 'border-slate-700/80 bg-slate-800/50 text-slate-400 hover:border-slate-600 hover:text-slate-200'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
