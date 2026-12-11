import React from 'react';
import {
  Play,
  Pause,
  Atom,
  Grid,
  Wrench,
  HelpCircle,
  Sparkles,
  Cloud,
} from 'lucide-react';
import { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  ELEMENTS,
  QUICK_PICK_ATOMIC_Z,
} from '../../du-lieu/nguyen-to';
import { resolveAtomicStateFromInstance } from '../../phong-lab-3d/mo-hinh-nguyen-tu-3d';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';

export type AtomicStudioInitialTab =
  | 'viewer'
  | 'periodic-table'
  | 'build-atom'
  | 'quiz';

interface BohrAtomicModelControlsProps {
  instance: SceneInstance;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onOpenAtomicStudio: (
    instanceId: string,
    initialTab: AtomicStudioInitialTab,
  ) => void;
  onNotify?: (
    message: string,
    tone?: 'info' | 'success' | 'warning' | 'error',
  ) => void;
}

export const BohrAtomicModelControls: React.FC<BohrAtomicModelControlsProps> = ({
  instance,
  onUpdateState,
  onOpenAtomicStudio,
  onNotify,
}) => {
  const resolved = resolveAtomicStateFromInstance(instance);

  const selectQuickElement = (z: number) => {
    const elem = ELEMENTS.find((e) => e.z === z);
    if (!elem) return;
    labSoundEngine.play('ui-toggle', 0.75);
    onUpdateState(instance.instanceId, {
      atomicZ: elem.z,
      atomicProtons: elem.protons,
      atomicNeutrons: elem.neutrons,
      atomicElectrons: elem.protons,
    });
    onNotify?.(
      `Mô hình nguyên tử: ${elem.nameVi} (${elem.symbol}, Z=${elem.z}) — Cấu hình lớp: [${elem.shells.join(', ')}]`,
      'info',
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 w-full">
      {/* Nút mở Studio mô phỏng đầy đủ 4 chế độ từ MoHinhNguyenTu */}
      <button
        type="button"
        onClick={() => {
          labSoundEngine.play('ui-click', 0.8);
          onOpenAtomicStudio(instance.instanceId, 'viewer');
        }}
        className="px-2.5 py-1 rounded-[7px] bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-[11.5px] flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs whitespace-nowrap"
        title="Mở giao diện mô phỏng nguyên tử 3D chi tiết (nhấp vào từng proton, neutron, electron & lớp vỏ)"
      >
        <Atom className="w-3.5 h-3.5 shrink-0" />
        <span>Mô phỏng 3D Chi tiết</span>
      </button>

      <button
        type="button"
        onClick={() => {
          labSoundEngine.play('ui-click', 0.8);
          onOpenAtomicStudio(instance.instanceId, 'periodic-table');
        }}
        className="px-2.5 py-1 rounded-[7px] bg-indigo-600/80 hover:bg-indigo-500 border border-indigo-300/40 text-white font-bold text-[11.5px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        title="Mở Bảng tuần hoàn 118 nguyên tố kèm cấu hình electron & ứng dụng thực tế"
      >
        <Grid className="w-3.5 h-3.5 shrink-0" />
        <span>Bảng tuần hoàn (118)</span>
      </button>

      <button
        type="button"
        onClick={() => {
          labSoundEngine.play('ui-click', 0.8);
          onOpenAtomicStudio(instance.instanceId, 'build-atom');
        }}
        className="px-2.5 py-1 rounded-[7px] bg-emerald-600/80 hover:bg-emerald-500 border border-emerald-300/40 text-white font-bold text-[11.5px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        title="Tự thêm/bớt Proton, Neutron, Electron để tạo nguyên tử & ion"
      >
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        <span>Tự tạo nguyên tử</span>
      </button>

      <button
        type="button"
        onClick={() => {
          labSoundEngine.play('ui-click', 0.8);
          onOpenAtomicStudio(instance.instanceId, 'quiz');
        }}
        className="px-2.5 py-1 rounded-[7px] bg-amber-600/80 hover:bg-amber-500 border border-amber-300/40 text-white font-bold text-[11.5px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        title="Bài tập trắc nghiệm ôn tập KHTN 7: Mô hình Rutherford - Bohr"
      >
        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Ôn tập KHTN 7</span>
      </button>

      {/* Điều khiển trực tiếp mô hình trên bàn 3D */}
      <div className="flex items-center gap-1 bg-slate-950/60 border border-white/15 rounded-[7px] px-1.5 py-0.5">
        <button
          type="button"
          onClick={() => {
            labSoundEngine.play('ui-toggle', 0.7);
            onUpdateState(instance.instanceId, {
              atomicPaused: !resolved.isPaused,
            });
          }}
          className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
            resolved.isPaused
              ? 'bg-emerald-500/80 text-slate-950'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
          }`}
          title={resolved.isPaused ? 'Tiếp tục quay electron' : 'Tạm dừng electron'}
        >
          {resolved.isPaused ? (
            <Play className="w-3 h-3" />
          ) : (
            <Pause className="w-3 h-3" />
          )}
          <span>{resolved.isPaused ? 'Chạy' : 'Dừng'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            labSoundEngine.play('ui-toggle', 0.7);
            onUpdateState(instance.instanceId, {
              atomicViewMode: resolved.viewMode === '3d' ? '2d' : '3d',
            });
          }}
          className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold cursor-pointer transition-colors ${
            resolved.viewMode === '2d'
              ? 'bg-amber-400 text-slate-950'
              : 'bg-cyan-600/75 text-white hover:bg-cyan-500'
          }`}
          title="Chuyển đổi giữa Không gian 3D và Sơ đồ lớp 2D (SGK)"
        >
          {resolved.viewMode === '3d' ? '3D' : '2D SGK'}
        </button>

        <button
          type="button"
          onClick={() => {
            labSoundEngine.play('ui-toggle', 0.7);
            onUpdateState(instance.instanceId, {
              atomicShowTrails: !resolved.showTrails,
            });
          }}
          className={`px-1.5 py-0.5 rounded-[5px] text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors ${
            resolved.showTrails
              ? 'bg-sky-500/70 text-white'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
          title="Bật/Tắt vệt sáng quỹ đạo electron"
        >
          <Sparkles className="w-3 h-3" />
          <span>Vệt sáng</span>
        </button>

        <button
          type="button"
          onClick={() => {
            labSoundEngine.play('ui-toggle', 0.7);
            onUpdateState(instance.instanceId, {
              atomicShowQuantumCloud: !resolved.showQuantumCloud,
            });
          }}
          className={`px-1.5 py-0.5 rounded-[5px] text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors ${
            resolved.showQuantumCloud
              ? 'bg-purple-500/80 text-white'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
          title="Bật/Tắt đám mây xác suất electron"
        >
          <Cloud className="w-3 h-3" />
          <span>Đám mây</span>
        </button>
      </div>

      {/* Thanh kéo nhanh Tốc độ & Giãn cách hạt nhân */}
      <label className="flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] bg-slate-950/60 border border-white/15 text-[11px] font-semibold text-slate-200">
        <span>Tốc độ</span>
        <input
          type="range"
          min={0}
          max={3}
          step={0.1}
          value={resolved.orbitSpeed}
          onChange={(e) =>
            onUpdateState(instance.instanceId, {
              atomicOrbitSpeed: parseFloat(e.target.value),
            })
          }
          className="w-16 accent-cyan-400 cursor-pointer"
        />
        <span className="font-mono text-cyan-300 w-7 text-right tabular-nums">
          {resolved.orbitSpeed.toFixed(1)}x
        </span>
      </label>

      <label className="flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] bg-slate-950/60 border border-white/15 text-[11px] font-semibold text-slate-200">
        <span>Hạt nhân</span>
        <input
          type="range"
          min={1}
          max={4}
          step={0.1}
          value={resolved.nucleusSpread}
          onChange={(e) =>
            onUpdateState(instance.instanceId, {
              atomicNucleusSpread: parseFloat(e.target.value),
            })
          }
          className="w-16 accent-rose-400 cursor-pointer"
        />
        <span className="font-mono text-rose-300 w-7 text-right tabular-nums">
          {resolved.nucleusSpread.toFixed(1)}x
        </span>
      </label>

      {/* Chọn nhanh nguyên tố tiêu biểu KHTN 7 */}
      <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
        {QUICK_PICK_ATOMIC_Z.slice(0, 9).map((z) => {
          const el = ELEMENTS.find((item) => item.z === z);
          if (!el) return null;
          const active =
            resolved.protons === el.z &&
            resolved.totalElectrons === el.protons &&
            resolved.neutrons === el.neutrons;
          return (
            <button
              key={el.z}
              type="button"
              onClick={() => selectQuickElement(el.z)}
              className={`px-2 py-0.5 rounded-[6px] font-mono text-[11px] font-extrabold cursor-pointer transition-colors border ${
                active
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-xs'
                  : 'bg-slate-900/80 text-slate-200 border-white/15 hover:border-cyan-400/60 hover:text-cyan-200'
              }`}
              title={`${el.nameVi} (Z=${el.z}) · Lớp [${el.shells.join('-')}]`}
            >
              {el.symbol}
            </button>
          );
        })}
      </div>
    </div>
  );
};
