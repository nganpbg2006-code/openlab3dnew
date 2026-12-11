import React from 'react';
import { AnchorScreenPos, FurnaceState } from '../kieu-du-lieu/lo';

interface AnchorLabelsOverlayProps {
  anchors: Record<string, AnchorScreenPos>;
  state: FurnaceState;
  onToggleCharge: () => void;
  onToggleBlast: () => void;
  onToggleSlagTap: () => void;
  onToggleIronTap: () => void;
}

export const AnchorLabelsOverlay: React.FC<AnchorLabelsOverlayProps> = ({
  anchors,
  state,
  onToggleCharge,
  onToggleBlast,
  onToggleSlagTap,
  onToggleIronTap,
}) => {
  if (!state.showLabels && !state.showTemperatureZones) return null;

  const rawPos = anchors['raw_materials'];
  const gasPos = anchors['top_gas'];
  const blastLPos = anchors['hot_blast_left'];
  const blastRPos = anchors['hot_blast_right'];
  const slagPos = anchors['slag_tap'];
  const ironPos = anchors['iron_tap'];
  const zTop = anchors['zone_top'];
  const zMid = anchors['zone_mid'];
  const zLow = anchors['zone_low'];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
      {/* 1. Textbook Labels (Hình 13.6) */}
      {state.showLabels && (
        <>
          {/* Đỉnh lò: Quặng sắt, Than cốc, Đá vôi */}
          {rawPos && rawPos.visible && (
            <button
              type="button"
              onClick={onToggleCharge}
              style={{
                transform: `translate3d(${Math.round(rawPos.x)}px, ${Math.round(rawPos.y)}px, 0) translate(-50%, -100%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 -mt-2 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-sky-400/50 text-left shadow-lg transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-sky-400"
              title="Nhấn để Bật/Tắt nạp nguyên liệu"
            >
              <div className="text-[11px] font-semibold text-sky-300 leading-tight whitespace-nowrap">
                ↓ Nạp nguyên liệu {state.isCharging ? '(Đang nạp)' : '(Nhấn để nạp)'}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap">
                <span className={state.hasIronOre ? 'text-[#FCA5A5]' : 'line-through text-slate-500'}>
                  Quặng sắt
                </span>
                <span className="text-slate-500">·</span>
                <span className={state.hasCoke ? 'text-slate-200' : 'line-through text-slate-500'}>
                  Than cốc
                </span>
                <span className="text-slate-500">·</span>
                <span className={state.hasLimestone ? 'text-amber-100' : 'line-through text-slate-500'}>
                  Đá vôi
                </span>
              </div>
            </button>
          )}

          {/* Phần trên bên phải: Khí lò cao */}
          {gasPos && gasPos.visible && (
            <div
              style={{
                transform: `translate3d(${Math.round(gasPos.x)}px, ${Math.round(gasPos.y)}px, 0) translate(8px, -50%)`,
              }}
              className="absolute left-0 top-0 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-slate-500/60 shadow-md"
            >
              <div className="text-xs font-bold text-slate-100 whitespace-nowrap">
                Khí lò cao ↗
              </div>
              <div className="text-[11px] text-slate-400 whitespace-nowrap">
                Thoát ra ở phần trên thân lò
              </div>
            </div>
          )}

          {/* Phần dưới bên trái: Không khí nóng */}
          {blastLPos && blastLPos.visible && (
            <button
              type="button"
              onClick={onToggleBlast}
              style={{
                transform: `translate3d(${Math.round(blastLPos.x)}px, ${Math.round(blastLPos.y)}px, 0) translate(-100%, -50%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 -ml-2 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-orange-500/60 text-right shadow-md transition-transform duration-150 hover:scale-105"
              title="Nhấn để Bật/Tắt thổi không khí nóng"
            >
              <div className="text-xs font-bold text-orange-300 whitespace-nowrap">
                Không khí nóng ↘
              </div>
              <div className="text-[11px] text-slate-300 whitespace-nowrap">
                {state.hotBlastActive ? 'Đang thổi vào lò' : 'Nhấn để thổi gió'}
              </div>
            </button>
          )}

          {/* Phần dưới bên phải: Không khí nóng */}
          {blastRPos && blastRPos.visible && (
            <button
              type="button"
              onClick={onToggleBlast}
              style={{
                transform: `translate3d(${Math.round(blastRPos.x)}px, ${Math.round(blastRPos.y)}px, 0) translate(8px, -50%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-orange-500/60 text-left shadow-md transition-transform duration-150 hover:scale-105"
              title="Nhấn để Bật/Tắt thổi không khí nóng"
            >
              <div className="text-xs font-bold text-orange-300 whitespace-nowrap">
                ↙ Không khí nóng
              </div>
              <div className="text-[11px] text-slate-300 whitespace-nowrap">
                {state.hotBlastActive ? 'Đang thổi vào lò' : 'Nhấn để thổi gió'}
              </div>
            </button>
          )}

          {/* Bên trái nồi lò (cao hơn): Cửa tháo xỉ */}
          {slagPos && slagPos.visible && (
            <button
              type="button"
              onClick={onToggleSlagTap}
              style={{
                transform: `translate3d(${Math.round(slagPos.x)}px, ${Math.round(slagPos.y)}px, 0) translate(-100%, -50%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 -ml-2 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-amber-400/70 text-right shadow-md transition-transform duration-150 hover:scale-105"
              title="Nhấn để Đóng/Mở cửa tháo xỉ"
            >
              <div className="text-xs font-bold text-amber-300 whitespace-nowrap">
                ← Cửa tháo xỉ {state.slagTapOpen ? '(Đang mở)' : '(Đang đóng)'}
              </div>
              <div className="text-[11px] text-slate-300 whitespace-nowrap">
                Vị trí cao · Xỉ lỏng nhẹ nổi lên trên
              </div>
            </button>
          )}

          {/* Bên phải sát đáy nồi lò (thấp hơn): Cửa tháo gang */}
          {ironPos && ironPos.visible && (
            <button
              type="button"
              onClick={onToggleIronTap}
              style={{
                transform: `translate3d(${Math.round(ironPos.x)}px, ${Math.round(ironPos.y)}px, 0) translate(8px, -50%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 px-3 py-1.5 rounded-lg bg-[#0F172A]/95 border border-red-500/70 text-left shadow-md transition-transform duration-150 hover:scale-105"
              title="Nhấn để Đóng/Mở cửa tháo gang"
            >
              <div className="text-xs font-bold text-red-300 whitespace-nowrap">
                Cửa tháo gang → {state.ironTapOpen ? '(Đang mở)' : '(Đang đóng)'}
              </div>
              <div className="text-[11px] text-slate-300 whitespace-nowrap">
                Sát đáy · Gang lỏng (&gt;95% sắt)
              </div>
            </button>
          )}
        </>
      )}

      {/* 2. Temperature Zones Overlay Labels */}
      {state.showTemperatureZones && (
        <>
          {zTop && zTop.visible && (
            <div
              style={{
                transform: `translate3d(${Math.round(zTop.x)}px, ${Math.round(zTop.y)}px, 0) translate(-50%, -50%)`,
              }}
              className="absolute left-0 top-0 px-2.5 py-1 rounded bg-[#0F172A]/90 border border-sky-400/60 text-center"
            >
              <div className="text-xs font-mono font-semibold text-sky-300 whitespace-nowrap tabular-nums">
                200°C – 400°C
              </div>
              <div className="text-[11px] text-slate-200 whitespace-nowrap">
                Vùng sấy khô nguyên liệu
              </div>
            </div>
          )}
          {zMid && zMid.visible && (
            <div
              style={{
                transform: `translate3d(${Math.round(zMid.x)}px, ${Math.round(zMid.y)}px, 0) translate(-50%, -50%)`,
              }}
              className="absolute left-0 top-0 px-2.5 py-1 rounded bg-[#0F172A]/90 border border-amber-400/60 text-center"
            >
              <div className="text-xs font-mono font-semibold text-amber-300 whitespace-nowrap tabular-nums">
                700°C – 1200°C
              </div>
              <div className="text-[11px] text-slate-200 whitespace-nowrap">
                Khí CO khử quặng sắt · Đá vôi phân hủy
              </div>
            </div>
          )}
          {zLow && zLow.visible && (
            <div
              style={{
                transform: `translate3d(${Math.round(zLow.x)}px, ${Math.round(zLow.y)}px, 0) translate(-50%, -50%)`,
              }}
              className="absolute left-0 top-0 px-2.5 py-1 rounded bg-[#0F172A]/90 border border-red-500/60 text-center"
            >
              <div className="text-xs font-mono font-semibold text-red-300 whitespace-nowrap tabular-nums">
                1500°C – 1800°C
              </div>
              <div className="text-[11px] text-slate-200 whitespace-nowrap">
                Than cốc cháy · Nóng chảy Gang &amp; Xỉ
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
