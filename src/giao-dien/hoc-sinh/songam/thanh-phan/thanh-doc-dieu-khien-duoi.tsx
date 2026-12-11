import {
  ChevronDown,
  ChevronUp,
  Gauge,
  Navigation,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SceneMode } from '../kieu-du-lieu/mo-phong';

export type ActivePopover = 'none' | 'speed' | 'params';

const SPEED_PRESETS = [
  { value: 0.1, label: '0,1×' },
  { value: 0.25, label: '0,25×' },
  { value: 0.5, label: '0,5×' },
  { value: 1.0, label: '1×' },
  { value: 1.5, label: '1,5×' },
  { value: 2.0, label: '2×' },
];

interface BottomControlDockProps {
  sceneMode: SceneMode;
  onChangeScene: (mode: SceneMode) => void;
  onEmitWave: () => void;
  playbackSpeed: number;
  onChangePlaybackSpeed: (speed: number) => void;
  shipSpeed: number;
  onChangeShipSpeed: (speed: number) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  onReset: () => void;
  activePopover: ActivePopover;
  onTogglePopover: (target: 'speed' | 'params') => void;
  dockCollapsed: boolean;
  onToggleDockCollapsed: () => void;
  // Scene 1 parameters
  oceanDepth: number;
  onChangeOceanDepth: (depth: number) => void;
  shipX: number;
  onChangeShipX: (x: number) => void;
  autoCruise: boolean;
  onToggleAutoCruise: () => void;
  // Scene 2 parameters
  roomDistance: number;
  onChangeRoomDistance: (dist: number) => void;
}

function formatSpeed(val: number): string {
  const rounded = Number(val.toFixed(2));
  return `${String(rounded).replace('.', ',')}×`;
}

export function BottomControlDock({
  sceneMode,
  onChangeScene,
  onEmitWave,
  playbackSpeed,
  onChangePlaybackSpeed,
  shipSpeed,
  onChangeShipSpeed,
  soundEnabled,
  onToggleSound,
  showLabels,
  onToggleLabels,
  onReset,
  activePopover,
  onTogglePopover,
  dockCollapsed,
  onToggleDockCollapsed,
  oceanDepth,
  onChangeOceanDepth,
  shipX,
  onChangeShipX,
  autoCruise,
  onToggleAutoCruise,
  roomDistance,
  onChangeRoomDistance,
}: BottomControlDockProps) {
  const isOcean = sceneMode === 'ocean';

  return (
    <div className="pointer-events-none absolute bottom-3 sm:bottom-4 inset-x-2 z-20 flex flex-col items-center gap-2">
      {/* Dedicated Speed Control Popover */}
      {!dockCollapsed && activePopover === 'speed' && (
        <div
          className="pointer-events-auto w-[min(420px,100%)] rounded-2xl hud-surface-dark px-4 py-3 text-slate-100 space-y-3"
          role="dialog"
          aria-label="Điều chỉnh tốc độ mô phỏng"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="playback-speed-slider" className="font-semibold text-slate-100">
                Tốc độ mô phỏng sóng
              </label>
              <span className="font-mono-tabular font-bold text-amber-300">
                {formatSpeed(playbackSpeed)}
                {playbackSpeed < 0.7 ? ' (Quay chậm)' : playbackSpeed > 1.25 ? ' (Nhanh)' : ' (Chuẩn)'}
              </span>
            </div>

            {/* Quick speed preset buttons */}
            <div className="grid grid-cols-6 gap-1.5">
              {SPEED_PRESETS.map((p) => {
                const active = Math.abs(playbackSpeed - p.value) < 0.03;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => onChangePlaybackSpeed(p.value)}
                    className={`py-1.5 rounded-lg font-mono-tabular text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'bg-white/10 text-slate-200 hover:bg-white/18'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Fine-tune continuous speed slider */}
            <input
              id="playback-speed-slider"
              type="range"
              min={0.1}
              max={2.5}
              step={0.05}
              value={playbackSpeed}
              onChange={(e) => onChangePlaybackSpeed(Number(e.target.value))}
              className="sonar-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>0,1× (Siêu chậm)</span>
              <span>1× (Thực tế)</span>
              <span>2,5× (Rất nhanh)</span>
            </div>
          </div>

          {isOcean && (
            <div className="pt-2.5 border-t border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ship-speed-slider" className="font-medium text-slate-200">
                  Tốc độ tàu chạy khảo sát
                </label>
                <span className="font-mono-tabular font-semibold text-sky-300">
                  {formatSpeed(shipSpeed)}
                </span>
              </div>
              <input
                id="ship-speed-slider"
                type="range"
                min={0.3}
                max={2.5}
                step={0.1}
                value={shipSpeed}
                onChange={(e) => onChangeShipSpeed(Number(e.target.value))}
                className="sonar-slider w-full"
              />
            </div>
          )}
        </div>
      )}

      {/* Compact Collapsible Parameter Popover above the Pill Bar */}
      {!dockCollapsed && activePopover === 'params' && (
        <div
          className="pointer-events-auto w-[min(430px,100%)] rounded-2xl hud-surface-dark px-4 py-3 text-slate-100 space-y-3"
          role="dialog"
          aria-label="Điều chỉnh thông số mô phỏng"
        >
          {isOcean ? (
            <>
              {/* Depth slider h (150m - 3000m) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="depth-slider" className="font-medium text-slate-200">
                    Độ sâu đáy biển h (m)
                  </label>
                  <span className="font-mono-tabular font-bold text-sky-300">
                    {Math.round(oceanDepth)} m
                  </span>
                </div>
                <input
                  id="depth-slider"
                  type="range"
                  min={150}
                  max={3000}
                  step={10}
                  value={oceanDepth}
                  onChange={(e) => onChangeOceanDepth(Number(e.target.value))}
                  className="sonar-slider w-full"
                />
                <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                  <span>150 m (Nông)</span>
                  <span>1500 m</span>
                  <span>3000 m (Rất sâu)</span>
                </div>
              </div>

              {/* Ship horizontal position + auto-cruise toggle */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="ship-x-slider" className="font-medium text-slate-200">
                    Vị trí tàu khảo sát trên địa hình đáy
                  </label>
                  <button
                    type="button"
                    onClick={onToggleAutoCruise}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoCruise
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{autoCruise ? 'Đang chạy khảo sát' : 'Cho tàu chạy'}</span>
                  </button>
                </div>
                <input
                  id="ship-x-slider"
                  type="range"
                  min={-5.4}
                  max={5.4}
                  step={0.1}
                  value={shipX}
                  disabled={autoCruise}
                  onChange={(e) => onChangeShipX(Number(e.target.value))}
                  className="sonar-slider w-full disabled:opacity-45"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Thềm san hô nông</span>
                  <span>Giữa vịnh</span>
                  <span>Rãnh biển sâu</span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Wall distance slider d (3m - 30m) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="room-dist-slider" className="font-medium text-slate-200">
                    Khoảng cách đến tường phản xạ d (m)
                  </label>
                  <span className="font-mono-tabular font-bold text-amber-300">
                    {roomDistance.toFixed(1).replace('.0', '')} m
                  </span>
                </div>
                <input
                  id="room-dist-slider"
                  type="range"
                  min={3}
                  max={30}
                  step={0.5}
                  value={roomDistance}
                  onChange={(e) => onChangeRoomDistance(Number(e.target.value))}
                  className="sonar-slider w-full"
                />
                <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                  <span>3 m</span>
                  <span className="text-amber-300/90">Ngưỡng 11,35 m</span>
                  <span>30 m</span>
                </div>
              </div>

              {/* Quick preset buttons: Phòng nhỏ (5m) vs Phòng lớn (20m) */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onChangeRoomDistance(5)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    Math.abs(roomDistance - 5) < 0.25
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-white/10 text-slate-100 hover:bg-white/15'
                  }`}
                >
                  Phòng nhỏ (d = 5 m)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRoomDistance(20)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    Math.abs(roomDistance - 20) < 0.25
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-slate-100 hover:bg-white/15'
                  }`}
                >
                  Phòng lớn (d = 20 m)
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Collapse / Expand Zen Toggle Handle */}
      <button
        type="button"
        onClick={onToggleDockCollapsed}
        className="pointer-events-auto inline-flex items-center gap-1 rounded-full hud-surface-dark px-3 py-1 text-[11px] font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
        aria-label={dockCollapsed ? 'Hiện thanh điều khiển' : 'Ẩn thanh điều khiển'}
      >
        {dockCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Mở điều khiển</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Thu gọn</span>
          </>
        )}
      </button>

      {/* Main Floating Pill Control Bar */}
      {!dockCollapsed && (
        <div
          className="pointer-events-auto max-w-full hud-surface-dark rounded-2xl sm:rounded-full px-2 py-2 sm:px-2.5 sm:py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2"
          role="toolbar"
          aria-label="Thanh điều khiển mô phỏng"
        >
          {/* Scene Switcher Segmented Control */}
          <div className="flex items-center rounded-full bg-slate-950/60 p-0.5 border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => onChangeScene('ocean')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isOcean
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Đo độ sâu biển (H14.2)
            </button>
            <button
              type="button"
              onClick={() => onChangeScene('room')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isOcean
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Phòng lớn vs nhỏ
            </button>
          </div>

          {/* Primary Action CTA */}
          <button
            type="button"
            onClick={onEmitWave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-slate-950 hover:bg-sky-100 active:scale-[0.98] text-xs font-bold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span>{isOcean ? 'Phát sóng siêu âm' : 'Nói to / Phát âm'}</span>
          </button>

          {/* Dedicated Speed Control Button (shows live speed multiplier) */}
          <button
            type="button"
            onClick={() => onTogglePopover('speed')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePopover === 'speed' || Math.abs(playbackSpeed - 1.0) > 0.02
                ? 'bg-amber-400/22 text-amber-300 border border-amber-400/50'
                : 'bg-white/8 text-slate-200 hover:bg-white/14 border border-transparent'
            }`}
            title="Chỉnh tốc độ sóng và tốc độ tàu (0,1× – 2,5×)"
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>Tốc độ</span>
            <span className="font-mono-tabular font-bold text-[11px] opacity-95">
              {formatSpeed(playbackSpeed)}
            </span>
          </button>

          {/* Parameters Drawer Toggle */}
          <button
            type="button"
            onClick={() => onTogglePopover('params')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePopover === 'params'
                ? 'bg-sky-400/22 text-sky-200 border border-sky-400/45'
                : 'bg-white/8 text-slate-200 hover:bg-white/14 border border-transparent'
            }`}
            title="Chỉnh độ sâu đáy biển hoặc khoảng cách đến tường"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Thông số</span>
          </button>

          {/* Compact Utility Icon Group: 3D Labels | Audio | Reset */}
          <div className="flex items-center gap-1 pl-0.5 border-l border-white/10 shrink-0">
            <button
              type="button"
              onClick={onToggleLabels}
              className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
                showLabels
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                  : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/12'
              }`}
              title={showLabels ? 'Ẩn nhãn chú thích 3D' : 'Hiện nhãn chú thích 3D'}
              aria-label={showLabels ? 'Ẩn nhãn chú thích 3D' : 'Hiện nhãn chú thích 3D'}
            >
              <Tag className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                  : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/12'
              }`}
              title={soundEnabled ? 'Tắt âm thanh mô phỏng' : 'Bật âm thanh mô phỏng'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onReset}
              className="flex items-center justify-center w-9 h-9 rounded-full bg-white/5 text-slate-300 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
              title="Đặt lại mô phỏng và góc nhìn"
              aria-label="Đặt lại mô phỏng"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
