import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FlaskConical,
  Gauge,
  Info,
  Package,
  PackageOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { AssetDefinition, SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  ASSUMED_DEFAULTS,
  BEAM_HOLES,
  BEAM_HOLE_MAP,
  CameraPreset,
  DEFAULT_VISUAL_LAYERS,
  LEARNING_SCENARIOS,
  LearningScenario,
  MODEL_DIMENSIONS,
  MOMENT_WEIGHT_FLAT_REST_OFFSET_M,
  MomentWeightPlacement,
  PhysicsMode,
  SPEC_EVIDENCE_TABLE,
  SimState,
  SystemPhysicsSummary,
  VisualLayers,
  createInitialMomentWeights,
} from '../../phong-lab-3d/mo-men-luc/dac-ta';
import { BENCH_SURFACE_Y } from '../../phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  computeSystemPhysics,
  formatDirectionLabel,
  formatShortDirection,
  normalizeMomentWeights,
} from '../../phong-lab-3d/mo-men-luc/vat-ly';
import {
  MomentStandTelemetry,
  getMomentTorqueTelemetry,
} from '../../phong-lab-3d/mo-men-luc/quan-ly';

interface MomentTorqueControlsProps {
  activeInstance: SceneInstance;
  allInstances: SceneInstance[];
  assetsMap: Map<string, AssetDefinition>;
  isDraggingWeight: boolean;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onFocusStandCamera: (
    standInstanceId: string,
    preset: CameraPreset | 'reset',
  ) => void;
  onSpawnCompanionAsset: (assetId: string, nearInstance: SceneInstance) => void;
  onDeselect: () => void;
  onNotify: (
    msg: string,
    tone?: 'info' | 'success' | 'warning' | 'error',
  ) => void;
}

const FreeBodyDiagram2D: React.FC<{
  summary: SystemPhysicsSummary;
  onClose: () => void;
}> = ({ summary, onClose }) => {
  const byHole = new Map<
    string,
    {
      holeId: string;
      displayName: string;
      xFromPivotMeters: number;
      totalForceN: number;
      leverArmMeters: number;
      totalTorqueNm: number;
      count: number;
    }
  >();

  summary.calculations.forEach((c) => {
    const existing = byHole.get(c.holeId);
    if (existing) {
      existing.totalForceN += c.forceN;
      existing.totalTorqueNm += c.torqueNm;
      existing.count += 1;
    } else {
      byHole.set(c.holeId, {
        holeId: c.holeId,
        displayName: c.holeDisplayName,
        xFromPivotMeters: c.xFromPivotMeters,
        totalForceN: c.forceN,
        leverArmMeters: c.leverArmMeters,
        totalTorqueNm: c.torqueNm,
        count: 1,
      });
    }
  });

  const grouped = Array.from(byHole.values());
  const centerX = 240;
  const beamY = 82;
  const pxPerMeter = 460;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="bg-slate-900 border border-slate-700/90 rounded-xl p-3.5 shadow-2xl w-[460px] max-w-[92vw] text-slate-100 pointer-events-auto"
    >
      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
        <div>
          <h3 className="text-xs font-semibold text-slate-100 tracking-tight">
            Sơ đồ biểu diễn lực và cánh tay đòn trong mặt phẳng thẳng đứng
          </h3>
          <p className="text-[11px] text-slate-400 font-mono">
            Quy ước: ↺ Ngược chiều KĐH (+) · ↻ Thuận chiều KĐH (-) · τ_z = -x·F_y
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Đóng sơ đồ"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <svg
        viewBox="0 0 480 185"
        className="w-full h-auto bg-slate-950 rounded-lg border border-slate-800"
      >
        <line
          x1={centerX}
          y1={14}
          x2={centerX}
          y2={170}
          stroke="#334155"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <line
          x1={25}
          y1={beamY}
          x2={455}
          y2={beamY}
          stroke="#1e293b"
          strokeWidth="1"
        />

        <rect
          x={centerX - 0.42 * pxPerMeter}
          y={beamY - 6}
          width={0.84 * pxPerMeter}
          height={12}
          rx={4}
          fill="#e2e8f0"
          stroke="#64748b"
          strokeWidth="1.5"
        />

        {BEAM_HOLES.map((h) => {
          const hx = centerX + h.xFromPivotMeters * pxPerMeter;
          const isPrimary = Boolean(h.primaryLabel);
          return (
            <g key={h.id}>
              <circle
                cx={hx}
                cy={beamY}
                r={isPrimary ? 3.4 : 2.1}
                fill={
                  h.primaryLabel === 'O'
                    ? '#f59e0b'
                    : isPrimary
                      ? '#0f172a'
                      : '#64748b'
                }
              />
              {h.primaryLabel && (
                <text
                  x={hx}
                  y={beamY - 12}
                  textAnchor="middle"
                  fill={
                    h.primaryLabel === 'O'
                      ? '#fbbf24'
                      : h.primaryLabel === 'C'
                        ? '#38bdf8'
                        : '#f8fafc'
                  }
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {h.primaryLabel}
                </text>
              )}
            </g>
          );
        })}

        <polygon
          points={`${centerX},${beamY + 4} ${centerX - 9},${beamY + 20} ${centerX + 9},${beamY + 20}`}
          fill="#f59e0b"
          stroke="#fde68a"
          strokeWidth="1"
        />

        {grouped.map((g, idx) => {
          const hx = centerX + g.xFromPivotMeters * pxPerMeter;
          const arrowLen = Math.min(68, 36 + g.totalForceN * 14);
          const leverY = 44 - idx * 12;
          return (
            <g key={g.holeId}>
              <line
                x1={hx}
                y1={Math.min(leverY - 4, beamY - 8)}
                x2={hx}
                y2={beamY + arrowLen + 14}
                stroke="#94a3b8"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              {Math.abs(g.xFromPivotMeters) > 0.001 && (
                <g>
                  <line
                    x1={centerX}
                    y1={leverY}
                    x2={hx}
                    y2={leverY}
                    stroke="#38bdf8"
                    strokeWidth="2"
                  />
                  <polyline
                    points={`${hx + (hx > centerX ? -6 : 6)},${leverY} ${
                      hx + (hx > centerX ? -6 : 6)
                    },${leverY + 6} ${hx},${leverY + 6}`}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                  />
                  <text
                    x={(centerX + hx) / 2}
                    y={leverY - 4}
                    textAnchor="middle"
                    fill="#7dd3fc"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    d = {Math.abs(g.xFromPivotMeters).toFixed(2)}m
                  </text>
                </g>
              )}
              <line
                x1={hx}
                y1={beamY}
                x2={hx}
                y2={beamY + arrowLen}
                stroke="#f43f5e"
                strokeWidth="2.8"
              />
              <polygon
                points={`${hx},${beamY + arrowLen + 7} ${hx - 4.5},${
                  beamY + arrowLen - 1
                } ${hx + 4.5},${beamY + arrowLen - 1}`}
                fill="#f43f5e"
              />
              <text
                x={hx}
                y={beamY + arrowLen + 19}
                textAnchor="middle"
                fill="#fda4af"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                P = {g.totalForceN.toFixed(2)} N
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex items-center justify-between text-xs font-mono bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
        <span className="text-slate-300">
          Tổng hợp mômen:{' '}
          <strong className="text-white">
            Στ ={' '}
            {summary.netTorqueNm >= 0
              ? `+${summary.netTorqueNm.toFixed(3)}`
              : summary.netTorqueNm.toFixed(3)}{' '}
            N·m
          </strong>
        </span>
        <span
          className={
            summary.isBalanced
              ? 'text-sky-300 font-semibold'
              : summary.overallDirection === 'CCW'
                ? 'text-emerald-300 font-semibold'
                : 'text-amber-300 font-semibold'
          }
        >
          {formatShortDirection(summary.overallDirection)}
        </span>
      </div>
    </div>
  );
};

const SpecVerificationModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onApplyScenario: (scenario: LearningScenario) => void;
}> = ({ isOpen, onClose, onApplyScenario }) => {
  const [activeTab, setActiveTab] = useState<'scenarios' | 'sgk_qa' | 'evidence'>(
    'scenarios',
  );

  if (!isOpen) return null;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/80 p-4"
    >
      <div className="bg-slate-900 border border-slate-700/90 rounded-2xl w-full max-w-4xl max-h-[86vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Hướng dẫn Thí nghiệm Hình 18.1 SGK & Hồ sơ Đặc tả Khoa học
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tìm hiểu tác dụng làm quay của lực quanh trục O · đối chiếu OpenStax
              University Physics Vol. 1
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-6 pt-3 pb-2 bg-slate-950/60 border-b border-slate-800 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('scenarios')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'scenarios'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5" />
              Kịch bản Thử nghiệm (Mục 10)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sgk_qa')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'sgk_qa'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Trả lời Câu hỏi SGK Hình 18.1
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('evidence')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'evidence'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              Bằng chứng & Tham số giả định (ASSUMED DEFAULT)
            </span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm text-slate-200">
          {activeTab === 'scenarios' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {LEARNING_SCENARIOS.map((sc) => (
                <div
                  key={sc.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                      <span className="font-mono text-sky-400 font-semibold">
                        {sc.code}
                      </span>
                      <span className="font-mono">
                        {sc.placements
                          .map((p) => `${p.count} quả → Lỗ ${p.holeId}`)
                          .join(' + ')}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-100">
                      {sc.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">{sc.shortDesc}</p>
                    <p className="text-xs text-slate-300 mt-2.5 leading-relaxed bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                      {sc.scientificNote}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyScenario(sc);
                      onClose();
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500 hover:text-slate-950 text-sky-300 border border-sky-500/40 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Nạp cấu hình này lên bàn thí nghiệm 3D
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'sgk_qa' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-2">
                <div className="text-xs font-mono text-amber-400">
                  Câu hỏi 1 — SGK Hình 18.1 (Mục 1.1)
                </div>
                <h3 className="text-base font-bold text-slate-100">
                  1. Treo quả nặng vào vị trí nào thì thanh quay, vị trí nào thì
                  thanh không quay?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  • <strong>Vị trí làm thanh quay:</strong> Khi treo một quả nặng
                  vào vị trí <strong>A</strong> hoặc <strong>B</strong> (phía
                  bên trái trục O) hoặc vị trí <strong>C</strong> (phía bên phải
                  trục O). Lúc này đường tác dụng của trọng lực không đi qua trục
                  quay O (cánh tay đòn <code className="text-sky-300">d &gt; 0</code>
                  ), nên lực tạo ra mômen lực{' '}
                  <code className="text-sky-300">M = F·d &gt; 0</code> làm quay
                  thanh.
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  • <strong>Vị trí thanh KHÔNG quay:</strong> Khi treo quả nặng
                  ngay tại vị trí <strong>O</strong> (trục quay). Vì giá (đường
                  tác dụng) của trọng lực đi thẳng qua trục quay O nên cánh tay
                  đòn <code className="text-amber-300">d = 0 m</code>, suy ra
                  mômen lực <code className="text-amber-300">M = F·0 = 0 N·m</code>{' '}
                  — lực không có tác dụng làm quay thanh quanh O.
                </p>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-2">
                <div className="text-xs font-mono text-sky-400">
                  Câu hỏi 2 — SGK Hình 18.1 (Mục 1.1)
                </div>
                <h3 className="text-base font-bold text-slate-100">
                  2. Mô tả tác dụng làm quay của lực khi treo quả nặng vào điểm
                  A, điểm C.
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  • <strong>Khi treo quả nặng vào điểm A (bên trái trục O):</strong>{' '}
                  Trọng lực của quả nặng hướng thẳng đứng xuống dưới, kéo phần
                  bên trái của thanh đi xuống và làm thanh quay{' '}
                  <strong className="text-emerald-300">
                    ngược chiều kim đồng hồ (↺, quy ước dấu +)
                  </strong>{' '}
                  quanh trục O.
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  • <strong>Khi treo quả nặng vào điểm C (bên phải trục O):</strong>{' '}
                  Trọng lực của quả nặng kéo phần bên phải của thanh đi xuống và
                  làm thanh quay{' '}
                  <strong className="text-amber-300">
                    thuận chiều kim đồng hồ (↻, quy ước dấu -)
                  </strong>{' '}
                  quanh trục O — ngược chiều với khi treo tại A.
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  • <strong>So sánh điểm A và điểm B:</strong> Cùng một quả nặng
                  nhưng điểm A nằm xa trục O hơn điểm B (
                  <code className="text-sky-300">d_A &gt; d_B</code>) nên mômen
                  lực khi treo tại A lớn hơn tại B (
                  <code className="text-sky-300">M_A &gt; M_B</code>), tác dụng
                  làm quay mạnh hơn.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'evidence' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <h3 className="text-xs font-bold text-slate-200 mb-2">
                  Bảng bằng chứng khoa học (Mục 3.4 SPEC)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3 font-mono">ID</th>
                        <th className="py-2 pr-3">Kết luận khoa học / Quan sát</th>
                        <th className="py-2 pr-3">Nguồn tham chiếu</th>
                        <th className="py-2 font-mono">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {SPEC_EVIDENCE_TABLE.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 pr-3 font-mono text-sky-400">
                            {row.id}
                          </td>
                          <td className="py-2 pr-3 text-slate-200">
                            {row.claim}
                          </td>
                          <td className="py-2 pr-3 text-slate-400">
                            {row.source}
                          </td>
                          <td className="py-2 font-mono text-[11px] text-emerald-300 whitespace-nowrap">
                            {row.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-amber-300 mb-1.5 font-mono">
                    MODEL DIMENSIONS — NOT REAL-WORLD MEASUREMENTS (Mục 6.4)
                  </h4>
                  <ul className="text-xs text-slate-300 space-y-1 font-mono">
                    <li>
                      • Chiều dài thanh: {MODEL_DIMENSIONS.beamLength.toFixed(2)}{' '}
                      đơn vị mô hình
                    </li>
                    <li>
                      • Bề rộng × Độ dày: {MODEL_DIMENSIONS.beamWidth} ×{' '}
                      {MODEL_DIMENSIONS.beamThickness} đơn vị
                    </li>
                    <li>
                      • Khoảng cách lỗ: {MODEL_DIMENSIONS.holeSpacing} đơn vị (17
                      lỗ cách đều)
                    </li>
                    <li>
                      • Đường kính quả nặng: {MODEL_DIMENSIONS.weightDiameter}{' '}
                      đơn vị
                    </li>
                  </ul>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-sky-300 mb-1.5 font-mono">
                    ASSUMED DEFAULTS — THAM SỐ GIẢ ĐỊNH MÔ PHỎNG (Mục 9.1 & 12)
                  </h4>
                  <ul className="text-xs text-slate-300 space-y-1 font-mono">
                    <li>
                      • Gia tốc trọng trường mặc định: g ={' '}
                      {ASSUMED_DEFAULTS.gravityMps2} m/s²
                    </li>
                    <li>
                      • Khối lượng mỗi quả nặng mặc định: m ={' '}
                      {ASSUMED_DEFAULTS.weightMassKg.toFixed(2)} kg (cho phép chỉnh)
                    </li>
                    <li>
                      • Bước lỗ quy đổi: Δx ={' '}
                      {ASSUMED_DEFAULTS.holeSpacingMeters.toFixed(2)} m
                    </li>
                    <li>
                      • An toàn thực hành: Đặt giá trên mặt phẳng ổn định, tránh rơi
                      quả nặng.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MomentTorqueControls: React.FC<MomentTorqueControlsProps> = ({
  activeInstance,
  allInstances,
  assetsMap,
  isDraggingWeight,
  onUpdateState,
  onFocusStandCamera,
  onSpawnCompanionAsset,
  onDeselect,
  onNotify,
}) => {
  // Đợt sửa 2026-12-04 việc 4 (Tran 15:24 +07): bỏ tab "Hộp quả nặng &
  // Lỗ treo" — quả nặng chỉ cần lấy ra được và dùng được bằng kéo-thả 3D,
  // không cần thẻ quả / ô "Đang chọn" / nút "Gắn nhanh" ở dưới khung 3D.
  const [activeDockTab, setActiveDockTab] = useState<'table' | 'params'>(
    'table',
  );
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [isSpecModalOpen, setIsSpecModalOpen] = useState<boolean>(false);
  const [standTelemetry, setStandTelemetry] = useState<MomentStandTelemetry | undefined>(
    undefined,
  );

  // Resolve paired Stand and Hooked Weight Box on the bench
  const { standInstance, boxInstance } = useMemo(() => {
    const activeArch = assetsMap.get(activeInstance.assetId)?.geometry
      .proceduralArchetype;
    const stands = allInstances.filter(
      (i) =>
        i.visible &&
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'moment-torque-stand',
    );
    const boxes = allInstances.filter(
      (i) =>
        i.visible &&
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'moment-hooked-weight-box',
    );
    const s =
      activeArch === 'moment-torque-stand'
        ? activeInstance
        : stands[0] ?? null;
    const b =
      activeArch === 'moment-hooked-weight-box'
        ? activeInstance
        : boxes[0] ?? null;
    return { standInstance: s, boxInstance: b };
  }, [activeInstance, allInstances, assetsMap]);

  useEffect(() => {
    if (!standInstance) {
      setStandTelemetry(undefined);
      return;
    }
    const sync = () => {
      setStandTelemetry(getMomentTorqueTelemetry(standInstance.instanceId));
    };
    sync();
    const id = window.setInterval(sync, 100);
    return () => window.clearInterval(id);
  }, [standInstance?.instanceId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setIsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const weights: MomentWeightPlacement[] = useMemo(() => {
    if (
      boxInstance &&
      Array.isArray(boxInstance.instanceState.momentWeights) &&
      boxInstance.instanceState.momentWeights.length === 6
    ) {
      return normalizeMomentWeights(boxInstance.instanceState.momentWeights);
    }
    return createInitialMomentWeights();
  }, [boxInstance]);

  const physicsMode: PhysicsMode =
    standInstance?.instanceState.momentPhysicsMode === 'dynamic_rotational'
      ? 'dynamic_rotational'
      : 'learning_static';

  const isObserving: boolean =
    standInstance ? standInstance.instanceState.momentObserving !== false : true;

  const isWeightBoxOpen: boolean =
    boxInstance ? boxInstance.instanceState.momentBoxOpen !== false : true;

  const gravityMps2: number =
    standInstance &&
    typeof standInstance.instanceState.momentGravityMps2 === 'number'
      ? standInstance.instanceState.momentGravityMps2
      : ASSUMED_DEFAULTS.gravityMps2;

  const defaultMassKg: number =
    boxInstance &&
    typeof boxInstance.instanceState.momentDefaultMassKg === 'number'
      ? boxInstance.instanceState.momentDefaultMassKg
      : standInstance &&
          typeof standInstance.instanceState.momentDefaultMassKg === 'number'
        ? standInstance.instanceState.momentDefaultMassKg
        : ASSUMED_DEFAULTS.weightMassKg;

  const visualLayers: VisualLayers = {
    showForceVectors:
      standInstance?.instanceState.momentVisualLayers?.showForceVectors ??
      DEFAULT_VISUAL_LAYERS.showForceVectors,
    showLeverArms:
      standInstance?.instanceState.momentVisualLayers?.showLeverArms ??
      DEFAULT_VISUAL_LAYERS.showLeverArms,
    showTorqueArcs:
      standInstance?.instanceState.momentVisualLayers?.showTorqueArcs ??
      DEFAULT_VISUAL_LAYERS.showTorqueArcs,
    show2DDiagram:
      standInstance?.instanceState.momentVisualLayers?.show2DDiagram ??
      DEFAULT_VISUAL_LAYERS.show2DDiagram,
    showAllHoleMarkers:
      standInstance?.instanceState.momentVisualLayers?.showAllHoleMarkers ??
      DEFAULT_VISUAL_LAYERS.showAllHoleMarkers,
  };

  const activeScenarioId: string | null =
    standInstance?.instanceState.momentActiveScenarioId ?? null;

  const activeScenario = useMemo(
    () => LEARNING_SCENARIOS.find((s) => s.id === activeScenarioId) ?? null,
    [activeScenarioId],
  );

  // Match weights specifically attached to this stand (or unpinned fallback)
  const standWeights = useMemo(() => {
    if (!standInstance) return [];
    return weights.filter(
      (w) =>
        w.isAttached &&
        w.holeId &&
        (!w.attachedStandInstanceId ||
          w.attachedStandInstanceId === standInstance.instanceId),
    );
  }, [weights, standInstance]);

  const summary: SystemPhysicsSummary = useMemo(() => {
    if (standTelemetry) return standTelemetry.summary;
    return computeSystemPhysics(standWeights, gravityMps2, 0);
  }, [standTelemetry, standWeights, gravityMps2]);

  const simState: SimState = isDraggingWeight
    ? 'DRAGGING'
    : standWeights.length === 0
      ? 'INITIAL'
      : isObserving
        ? 'OBSERVING'
        : 'UPDATE_CONFIGURATION';

  const handleAssignWeightToHole = (
    weightId: string,
    holeId: string | null,
  ) => {
    if (!boxInstance) {
      onNotify(
        'Hãy đặt "Hộp quả nặng (có móc treo)" lên bàn thí nghiệm để sử dụng các quả nặng!',
        'warning',
      );
      return;
    }
    if (holeId && !standInstance) {
      onNotify(
        'Hãy đặt "Giá đỡ (thí nghiệm momen lực)" lên bàn thí nghiệm trước khi treo quả nặng!',
        'warning',
      );
      return;
    }
    const hole = holeId ? BEAM_HOLE_MAP.get(holeId) : null;
    const targetPrev = weights.find((w) => w.id === weightId);
    if (targetPrev?.attachedDynamometerInstanceId) {
      clearEmptiedDynamometers(boxInstance.instanceId, [targetPrev]);
    }
    const nextWeights = normalizeMomentWeights(
      weights.map((w) =>
        w.id === weightId
          ? {
              ...w,
              holeId: hole ? hole.id : null,
              isAttached: Boolean(hole),
              attachedStandInstanceId:
                hole && standInstance ? standInstance.instanceId : null,
              xFromPivotMeters: hole ? hole.xFromPivotMeters : 0,
              attachedDynamometerInstanceId: null,
              dynStackIndex: 0,
              freeWorldPosition: null,
              attachedBalanceInstanceId: null,
              attachedRobervalBalanceId: null,
              attachedRobervalPanSide: null,
            }
          : w,
      ),
    );
    onUpdateState(boxInstance.instanceId, {
      momentWeights: nextWeights,
      momentSelectedWeightId: weightId,
    });
    if (standInstance) {
      onUpdateState(standInstance.instanceId, {
        momentActiveScenarioId: null,
        momentObserving: true,
      });
    }
  };

  const isWeightInBox = (w: MomentWeightPlacement): boolean =>
    !w.isAttached &&
    !w.attachedDynamometerInstanceId &&
    !w.attachedBalanceInstanceId &&
    !w.attachedRobervalBalanceId &&
    !w.freeWorldPosition;

  const computeBenchSpotForWeight = (
    boxInst: SceneInstance,
    slotIndex: number,
  ): [number, number, number] => {
    const [bx, , bz] = boxInst.transform.positionM;
    const col = slotIndex % 3;
    const row = Math.floor(slotIndex / 3);
    const x = Math.max(-1.08, Math.min(1.08, bx + (col - 1) * 0.068));
    const z = Math.max(-0.3, Math.min(0.34, bz + 0.145 + row * 0.068));
    const y = Number((BENCH_SURFACE_Y + MOMENT_WEIGHT_FLAT_REST_OFFSET_M).toFixed(4));
    return [Number(x.toFixed(4)), y, Number(z.toFixed(4))];
  };

  const handleToggleWeightOutOnBench = (weightId: string) => {
    if (!boxInstance) return;
    const targetIdx = weights.findIndex((w) => w.id === weightId);
    if (targetIdx < 0) return;
    const target = weights[targetIdx];
    const inBox = isWeightInBox(target);
    if (!inBox && target.attachedDynamometerInstanceId) {
      clearEmptiedDynamometers(boxInstance.instanceId, [target]);
    }
    const nextWeights = normalizeMomentWeights(
      weights.map((w, idx) => {
        if (w.id !== weightId) return w;
        if (inBox) {
          return {
            ...w,
            holeId: null,
            isAttached: false,
            attachedStandInstanceId: null,
            xFromPivotMeters: 0,
            stackIndex: 0,
            attachedDynamometerInstanceId: null,
            dynStackIndex: 0,
            attachedBalanceInstanceId: null,
            attachedRobervalBalanceId: null,
            attachedRobervalPanSide: null,
            freeWorldPosition: computeBenchSpotForWeight(boxInstance, idx),
          };
        }
        return {
          ...w,
          holeId: null,
          isAttached: false,
          attachedStandInstanceId: null,
          xFromPivotMeters: 0,
          stackIndex: 0,
          attachedDynamometerInstanceId: null,
          dynStackIndex: 0,
          attachedBalanceInstanceId: null,
          attachedRobervalBalanceId: null,
          attachedRobervalPanSide: null,
          freeWorldPosition: null,
        };
      }),
    );
    onUpdateState(boxInstance.instanceId, {
      momentBoxOpen: true,
      momentWeights: nextWeights,
      momentSelectedWeightId: weightId,
    });
  };

  const handleTakeAllWeightsOut = () => {
    if (!boxInstance) return;
    clearEmptiedDynamometers(boxInstance.instanceId, weights);
    const nextWeights = normalizeMomentWeights(
      weights.map((w, idx) => ({
        ...w,
        holeId: null,
        isAttached: false,
        attachedStandInstanceId: null,
        xFromPivotMeters: 0,
        stackIndex: 0,
        attachedDynamometerInstanceId: null,
        dynStackIndex: 0,
        attachedBalanceInstanceId: null,
        attachedRobervalBalanceId: null,
        attachedRobervalPanSide: null,
        freeWorldPosition: computeBenchSpotForWeight(boxInstance, idx),
      })),
    );
    onUpdateState(boxInstance.instanceId, {
      momentBoxOpen: true,
      momentWeights: nextWeights,
    });
  };

  const clearEmptiedDynamometers = (clearedBoxId: string, prevWeights: MomentWeightPlacement[]) => {
    const affectedDynIds = new Set<string>();
    for (const w of prevWeights) {
      if (w.attachedDynamometerInstanceId) {
        affectedDynIds.add(w.attachedDynamometerInstanceId);
      }
    }
    affectedDynIds.forEach((dynId) => {
      const hasStandalone = allInstances.some(
        (c) =>
          c.visible &&
          c.instanceState.attachedToInstanceId === dynId &&
          c.instanceState.attachmentSlot === 'dynamometer-hook',
      );
      const hasOtherBoxWeights = allInstances.some(
        (c) =>
          c.visible &&
          c.instanceId !== clearedBoxId &&
          Array.isArray(c.instanceState.momentWeights) &&
          c.instanceState.momentWeights.some(
            (mw) => !mw.isAttached && mw.attachedDynamometerInstanceId === dynId,
          ),
      );
      if (!hasStandalone && !hasOtherBoxWeights) {
        const dynInst = allInstances.find((c) => c.instanceId === dynId);
        const dynArch = dynInst
          ? assetsMap.get(dynInst.assetId)?.geometry.proceduralArchetype
          : undefined;
        if (dynArch === 'spring-dynamometer') {
          onUpdateState(dynId, { springExtensionN: 0 });
        } else if (
          dynArch === 'spring-dynamometer-stb-1n' ||
          dynArch === 'spring-dynamometer-stb-2-5n' ||
          dynArch === 'spring-dynamometer-stb-5n'
        ) {
          onUpdateState(dynId, {
            dynStbHoldForce: false,
            dynStbTargetForceN: 0,
          });
        }
      }
    });
  };

  const handleResetAll = () => {
    if (boxInstance) {
      clearEmptiedDynamometers(boxInstance.instanceId, weights);
      onUpdateState(boxInstance.instanceId, {
        momentWeights: createInitialMomentWeights(defaultMassKg),
        momentSelectedWeightId: 'W1',
      });
    }
    if (standInstance) {
      onUpdateState(standInstance.instanceId, {
        momentActiveScenarioId: null,
        momentObserving: true,
      });
    }
  };

  const handleApplyScenario = (scenario: LearningScenario) => {
    if (!boxInstance || !standInstance) {
      onNotify(
        !standInstance
          ? 'Cần có "Giá đỡ (thí nghiệm momen lực)" trên bàn để nạp kịch bản!'
          : 'Cần có "Hộp quả nặng (có móc treo)" trên bàn để nạp kịch bản!',
        'warning',
      );
      return;
    }
    clearEmptiedDynamometers(boxInstance.instanceId, weights);
    let idx = 0;
    const nextWeights = weights.map((w) => ({
      ...w,
      holeId: null as string | null,
      isAttached: false,
      attachedStandInstanceId: null as string | null,
      xFromPivotMeters: 0,
      stackIndex: 0,
      attachedDynamometerInstanceId: null as string | null,
      dynStackIndex: 0,
      freeWorldPosition: null as [number, number, number] | null,
      attachedBalanceInstanceId: null as string | null,
      attachedRobervalBalanceId: null as string | null,
      attachedRobervalPanSide: null as 'left' | 'right' | null,
    }));

    for (const p of scenario.placements) {
      const h = BEAM_HOLE_MAP.get(p.holeId);
      if (!h) continue;
      for (let c = 0; c < p.count; c++) {
        if (idx < nextWeights.length) {
          nextWeights[idx] = {
            ...nextWeights[idx],
            holeId: h.id,
            isAttached: true,
            attachedStandInstanceId: standInstance.instanceId,
            xFromPivotMeters: h.xFromPivotMeters,
          };
          idx++;
        }
      }
    }

    onUpdateState(boxInstance.instanceId, {
      momentBoxOpen: true,
      momentWeights: normalizeMomentWeights(nextWeights),
    });
    onUpdateState(standInstance.instanceId, {
      momentActiveScenarioId: scenario.id,
      momentObserving: true,
    });
  };

  const handleUpdateAllMassKg = (massKg: number) => {
    if (boxInstance) {
      const nextWeights = normalizeMomentWeights(
        weights.map((w) => ({ ...w, massKg })),
      );
      onUpdateState(boxInstance.instanceId, {
        momentDefaultMassKg: massKg,
        momentWeights: nextWeights,
      });
    }
    if (standInstance) {
      onUpdateState(standInstance.instanceId, {
        momentDefaultMassKg: massKg,
      });
    }
  };

  const handleToggleObserving = () => {
    if (!standInstance) {
      onNotify('Hãy đặt "Giá đỡ (thí nghiệm momen lực)" lên bàn trước!', 'warning');
      return;
    }
    onUpdateState(standInstance.instanceId, {
      momentObserving: !isObserving,
    });
  };

  const handleToggleWeightBox = () => {
    if (!boxInstance) {
      onNotify('Hãy đặt "Hộp quả nặng (có móc treo)" lên bàn trước!', 'warning');
      return;
    }
    onUpdateState(boxInstance.instanceId, {
      momentBoxOpen: !isWeightBoxOpen,
    });
  };

  const handleChangePhysicsMode = (mode: PhysicsMode) => {
    if (!standInstance) return;
    onUpdateState(standInstance.instanceId, {
      momentPhysicsMode: mode,
    });
  };

  const handleToggleLayer = (key: keyof VisualLayers) => {
    if (!standInstance) return;
    onUpdateState(standInstance.instanceId, {
      momentVisualLayers: {
        ...visualLayers,
        [key]: !visualLayers[key],
      },
    });
  };

  const handleUpdateGravity = (g: number) => {
    if (!standInstance) return;
    onUpdateState(standInstance.instanceId, {
      momentGravityMps2: g,
    });
  };

  return (
    <>
      {/* Top-Left Scenario Bar & Textbook Guide Button */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="absolute top-12 left-3 z-25 flex flex-col gap-2 max-w-[min(460px,calc(100%-24px))] pointer-events-auto"
      >
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/95 border border-slate-700/90 shadow-xl">
          <select
            aria-label="Chọn kịch bản thử nghiệm SGK"
            value={activeScenarioId ?? ''}
            onChange={(e) => {
              const sc = LEARNING_SCENARIOS.find((s) => s.id === e.target.value);
              if (sc) handleApplyScenario(sc);
              else if (standInstance) {
                onUpdateState(standInstance.instanceId, {
                  momentActiveScenarioId: null,
                });
              }
            }}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-sky-400 max-w-[230px]"
          >
            <option value="">-- Chọn thử nghiệm SGK --</option>
            {LEARNING_SCENARIOS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.code}: {sc.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsSpecModalOpen(true)}
            className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500 hover:text-slate-950 text-sky-300 border border-sky-500/40 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Hướng dẫn & SGK</span>
          </button>

          {!standInstance && (
            <button
              type="button"
              onClick={() =>
                onSpawnCompanionAsset('OL3D-EQP-TRQ-0001', activeInstance)
              }
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 border border-emerald-500/50 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              title="Đặt Giá đỡ thí nghiệm mômen lực lên bàn"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lấy Giá đỡ</span>
            </button>
          )}

          {!boxInstance && assetsMap.has('OL3D-EQP-HWB-0001') && (
            <button
              type="button"
              onClick={() =>
                onSpawnCompanionAsset('OL3D-EQP-HWB-0001', activeInstance)
              }
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/50 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              title="Đặt Hộp quả nặng có móc treo lên bàn"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lấy Hộp quả nặng</span>
            </button>
          )}
        </div>

        {activeScenario && (
          <div className="bg-slate-900/95 border border-sky-500/50 rounded-xl p-2.5 shadow-xl text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-mono font-bold text-sky-400">
                {activeScenario.code} — {activeScenario.title}
              </span>
              <button
                type="button"
                onClick={() =>
                  standInstance &&
                  onUpdateState(standInstance.instanceId, {
                    momentActiveScenarioId: null,
                  })
                }
                className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                title="Đóng ghi chú kịch bản"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-slate-200 leading-relaxed">
              {activeScenario.scientificNote}
            </p>
          </div>
        )}
      </div>

      {/* Top-Right Floating 2D Free-Body Diagram */}
      {visualLayers.show2DDiagram && (
        <div className="absolute top-12 right-3 z-25 pointer-events-none">
          <FreeBodyDiagram2D
            summary={summary}
            onClose={() => handleToggleLayer('show2DDiagram')}
          />
        </div>
      )}

      {/* Bottom Interactive Control Dock */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-2.5 left-1/2 z-30 w-[min(1080px,96%)] transition-transform duration-200 ease-out pointer-events-auto"
        style={{
          transform: isCollapsed
            ? 'translate(-50%, calc(100% - 34px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Top Collapse Handle + Instant Net Torque Readout */}
        <div className="flex items-center justify-between gap-2 px-3">
          <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-t-xl bg-slate-900 border-t border-x border-slate-700/90 text-xs font-mono">
            <span className="text-slate-400">
              Trạng thái: <strong className="text-slate-100">{simState}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              Στ ={' '}
              <strong
                className={
                  summary.isBalanced
                    ? 'text-sky-300'
                    : summary.overallDirection === 'CCW'
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                }
              >
                {summary.netTorqueNm >= 0
                  ? `+${summary.netTorqueNm.toFixed(3)}`
                  : summary.netTorqueNm.toFixed(3)}{' '}
                N·m
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span
              className={
                summary.isBalanced
                  ? 'text-sky-300 font-semibold'
                  : summary.overallDirection === 'CCW'
                    ? 'text-emerald-300 font-semibold'
                    : 'text-amber-300 font-semibold'
              }
            >
              {formatShortDirection(summary.overallDirection)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsCollapsed((p) => !p)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl bg-slate-900 hover:bg-slate-800 border-t border-x border-slate-700/90 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
                  <span>Mở bảng điều khiển (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
                  <span>Thu gọn (H)</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onDeselect}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-t-xl bg-rose-950/90 hover:bg-rose-800 border-t border-x border-rose-700/80 text-xs font-semibold text-rose-100 transition-colors whitespace-nowrap cursor-pointer"
              title="Đóng bảng điều khiển thí nghiệm mômen lực"
            >
              <X className="w-3.5 h-3.5" />
              <span>Đóng</span>
            </button>
          </div>
        </div>

        {/* Main Dock Container */}
        <div className="bg-slate-900/98 border border-slate-700/90 rounded-2xl rounded-tl-none shadow-2xl p-3 text-slate-100">
          {/* Top Row: Playback Controls + Dock Tabs + Visual Layer Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleToggleObserving}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  isObserving
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {isObserving ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Tạm dừng (Giữ ngang)</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Bắt đầu quan sát</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetAll}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>

              <button
                type="button"
                onClick={handleToggleWeightBox}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  isWeightBoxOpen
                    ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
                title="Đóng hoặc mở nắp hộp đựng quả nặng"
              >
                {isWeightBoxOpen ? (
                  <>
                    <PackageOpen className="w-3.5 h-3.5 text-amber-300" />
                    <span>Đóng hộp</span>
                  </>
                ) : (
                  <>
                    <Package className="w-3.5 h-3.5 text-sky-300" />
                    <span>Mở hộp</span>
                  </>
                )}
              </button>

              <div className="hidden md:flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 ml-1">
                <button
                  type="button"
                  onClick={() => handleChangePhysicsMode('learning_static')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    physicsMode === 'learning_static'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Chế độ học (Tĩnh)
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePhysicsMode('dynamic_rotational')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    physicsMode === 'dynamic_rotational'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Chế độ động (τ = Iα)
                </button>
              </div>
            </div>

            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveDockTab('table')}
                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  activeDockTab === 'table'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Gauge className="w-3.5 h-3.5" />
                <span>Bảng thông số ({summary.calculations.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDockTab('params')}
                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  activeDockTab === 'params'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Tham số & Camera</span>
              </button>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => handleToggleLayer('showForceVectors')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  visualLayers.showForceVectors
                    ? 'bg-rose-500/20 text-rose-200 border-rose-500/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Hiện lực P
              </button>
              <button
                type="button"
                onClick={() => handleToggleLayer('showLeverArms')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  visualLayers.showLeverArms
                    ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Hiện cánh tay đòn d
              </button>
              <button
                type="button"
                onClick={() => handleToggleLayer('showTorqueArcs')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  visualLayers.showTorqueArcs
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Hiện mômen M
              </button>
              <button
                type="button"
                onClick={() => handleToggleLayer('show2DDiagram')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  visualLayers.show2DDiagram
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Hiện sơ đồ 2D
              </button>
            </div>
          </div>

          {/* TAB 2: Dynamic Physics Data Table + Quick Hooked Weights Tray */}
          {activeDockTab === 'table' && (
            <div className="space-y-2">
              {boxInstance && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-amber-300 mr-1 whitespace-nowrap">
                      6 Quả nặng ({Math.round(defaultMassKg * 1000)}g):
                    </span>
                    {weights.map((w, idx) => {
                      const inBox = isWeightInBox(w);
                      const statusLabel = w.isAttached && w.holeId
                        ? `Lỗ ${BEAM_HOLE_MAP.get(w.holeId)?.displayName ?? w.holeId}`
                        : w.attachedDynamometerInstanceId
                          ? 'Lực kế'
                          : w.attachedBalanceInstanceId
                            ? 'Cân ĐT'
                            : w.attachedRobervalBalanceId
                              ? `Cân ${w.attachedRobervalPanSide === 'right' ? 'P' : 'T'}`
                              : w.freeWorldPosition
                                ? 'Trên bàn'
                                : 'Trong hộp';
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => handleToggleWeightOutOnBench(w.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            inBox
                              ? 'bg-slate-900 hover:bg-amber-500/20 text-slate-200 border-slate-700 hover:border-amber-400/60'
                              : 'bg-amber-500/20 hover:bg-rose-500/20 text-amber-200 border-amber-400/60 hover:border-rose-400/60'
                          }`}
                          title={
                            inBox
                              ? `Nhấn để lấy Quả #${idx + 1} ra mặt bàn (hoặc kéo trực tiếp trong 3D)`
                              : `Quả #${idx + 1} (${statusLabel}) — nhấn để cất lại vào hộp`
                          }
                        >
                          <span className="font-mono font-bold">#{idx + 1}</span>{' '}
                          <span className="opacity-85">· {statusLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleTakeAllWeightsOut}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-200 border border-amber-500/50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Lấy tất cả ra bàn
                    </button>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Cất vào hộp
                    </button>
                  </div>
                </div>
              )}

              {summary.calculations.length === 0 ? (
                <div className="text-center py-3 text-xs text-slate-400 bg-slate-950 rounded-xl border border-slate-800">
                  Chạm hoặc kéo từng quả nặng từ hộp 3D để đặt tự do lên mặt bàn,
                  kệ gỗ, cân điện tử, lực kế hoặc treo vào lỗ{' '}
                  <strong className="text-slate-200">A, B, O, C</strong> trên thanh.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-36">
                  <table className="w-full text-left text-xs font-mono border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                        <th className="py-1.5 px-2">Quả nặng</th>
                        <th className="py-1.5 px-2">Vị trí lỗ</th>
                        <th className="py-1.5 px-2">Tọa độ x (m)</th>
                        <th className="py-1.5 px-2">Khối lượng m</th>
                        <th className="py-1.5 px-2">Trọng lực P=mg</th>
                        <th className="py-1.5 px-2">Cánh tay đòn d</th>
                        <th className="py-1.5 px-2">Mômen M=F·d</th>
                        <th className="py-1.5 px-2">Chiều tác dụng</th>
                        <th className="py-1.5 px-2 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {summary.calculations.map((calc) => (
                        <tr key={calc.weightId} className="hover:bg-slate-800/40">
                          <td className="py-1.5 px-2 font-sans font-semibold text-slate-200">
                            {calc.weightLabel}
                          </td>
                          <td className="py-1.5 px-2 text-sky-300 font-semibold">
                            Lỗ {calc.holeDisplayName}
                          </td>
                          <td className="py-1.5 px-2">
                            {calc.xFromPivotMeters >= 0
                              ? `+${calc.xFromPivotMeters.toFixed(2)}`
                              : calc.xFromPivotMeters.toFixed(2)}{' '}
                            m
                          </td>
                          <td className="py-1.5 px-2">
                            {calc.massKg.toFixed(2)} kg
                          </td>
                          <td className="py-1.5 px-2 text-rose-300">
                            {calc.forceN.toFixed(2)} N
                          </td>
                          <td className="py-1.5 px-2 text-sky-300">
                            {calc.leverArmMeters.toFixed(3)} m
                          </td>
                          <td
                            className={`py-1.5 px-2 font-semibold ${
                              calc.direction === 'CCW'
                                ? 'text-emerald-300'
                                : calc.direction === 'CW'
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {calc.torqueNm >= 0
                              ? `+${calc.torqueNm.toFixed(3)}`
                              : calc.torqueNm.toFixed(3)}{' '}
                            N·m
                          </td>
                          <td className="py-1.5 px-2 font-sans text-[11px]">
                            {formatDirectionLabel(calc.direction)}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleAssignWeightToHole(calc.weightId, null)
                              }
                              className="text-rose-400 hover:text-rose-300 underline text-[11px] font-sans cursor-pointer"
                            >
                              Tháo
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Simulation Parameters & Camera Presets */}
          {activeDockTab === 'params' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label
                    htmlFor="moment-mass-slider"
                    className="text-slate-300 font-medium"
                  >
                    Khối lượng mỗi quả nặng (ASSUMED DEFAULT):
                  </label>
                  <span className="font-mono font-semibold text-sky-300">
                    {defaultMassKg.toFixed(2)} kg (
                    {(defaultMassKg * 1000).toFixed(0)} g)
                  </span>
                </div>
                <input
                  id="moment-mass-slider"
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  value={defaultMassKg}
                  onChange={(e) =>
                    handleUpdateAllMassKg(parseFloat(e.target.value))
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
                  <span>0.05 kg</span>
                  <span>Mặc định: 0.10 kg</span>
                  <span>0.50 kg</span>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label
                    htmlFor="moment-gravity-slider"
                    className="text-slate-300 font-medium"
                  >
                    Gia tốc trọng trường g (ASSUMED DEFAULT):
                  </label>
                  <span className="font-mono font-semibold text-amber-300">
                    {gravityMps2.toFixed(1)} m/s²
                  </span>
                </div>
                <input
                  id="moment-gravity-slider"
                  type="range"
                  min={1.6}
                  max={20.0}
                  step={0.2}
                  value={gravityMps2}
                  onChange={(e) =>
                    handleUpdateGravity(parseFloat(e.target.value))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
                  <button
                    type="button"
                    onClick={() => handleUpdateGravity(1.6)}
                    className="hover:text-slate-300 cursor-pointer"
                  >
                    Mặt Trăng (1.6)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateGravity(ASSUMED_DEFAULTS.gravityMps2)
                    }
                    className="hover:text-slate-300 text-amber-400/80 cursor-pointer"
                  >
                    Trái Đất (9.8 m/s²)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateGravity(10.0)}
                    className="hover:text-slate-300 cursor-pointer"
                  >
                    Làm tròn (10.0)
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5 text-sky-400" />
                    Góc nhìn Camera 3D:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleLayer('showAllHoleMarkers')}
                    className="text-[11px] font-mono text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    {visualLayers.showAllHoleMarkers
                      ? 'Ẩn lỗ phụ'
                      : 'Hiện 17 nhãn lỗ'}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCameraPreset('overview');
                      if (standInstance) {
                        onFocusStandCamera(standInstance.instanceId, 'overview');
                      }
                    }}
                    className={`flex-1 py-1 px-2 rounded text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === 'overview'
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    Toàn cảnh 3/4
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraPreset('force_closeup');
                      if (standInstance) {
                        onFocusStandCamera(
                          standInstance.instanceId,
                          'force_closeup',
                        );
                      }
                    }}
                    className={`flex-1 py-1 px-2 rounded text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === 'force_closeup'
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    Quan sát lực
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraPreset('front_planar');
                      if (standInstance) {
                        onFocusStandCamera(
                          standInstance.instanceId,
                          'front_planar',
                        );
                      }
                    }}
                    className={`flex-1 py-1 px-2 rounded text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === 'front_planar'
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    Chính diện
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraPreset('overview');
                      if (standInstance) {
                        onFocusStandCamera(standInstance.instanceId, 'reset');
                      }
                    }}
                    className="py-1 px-2 rounded text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 whitespace-nowrap cursor-pointer"
                    title="Đặt lại góc nhìn mặc định"
                  >
                    Reset Cam
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <SpecVerificationModal
        isOpen={isSpecModalOpen}
        onClose={() => setIsSpecModalOpen(false)}
        onApplyScenario={handleApplyScenario}
      />
    </>
  );
};
