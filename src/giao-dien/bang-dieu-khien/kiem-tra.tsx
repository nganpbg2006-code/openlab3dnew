import React, { useEffect, useState } from 'react';
import {
  AssetDefinition,
  DataProvenanceStatus,
  QuantityValue,
  SceneInstance,
  VerificationStatus,
} from '../../nghiep-vu/kieu-du-lieu';
import { BehaviorRegistry } from '../../phong-lab-3d/so-dang-ky-hanh-vi';
import {
  MULTI_SOURCE_EQUIPMENT_DOSSIERS,
  EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS,
} from '../../du-lieu/ho-so-dung-cu-da-nguon';
import {
  computeInstrumentErrorBreakdown,
  getInstrumentMetrologySpec,
  OIML_R111_WEIGHT_TOLERANCE_MG,
  useRealisticErrorSimulation,
} from '../../nghiep-vu/sai-so-do-luong';
import {
  Info,
  Box,
  FlaskConical,
  Gauge,
  Cpu,
  History,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Plus,
  Trash2,
  Code2,
  Globe,
} from 'lucide-react';
import {
  HOACHAT_BY_ARCHETYPE,
  HOACHAT_BY_ID,
  isHoachatBottleArchetype,
} from '../../phong-lab-3d/hoa-chat/du-lieu';
import {
  PIPETTE_MAX_ML,
  PIPETTE_LIQUID_STYLE,
} from '../../phong-lab-3d/hoa-chat/pipet-3d';
import {
  LIQUID_REACTIONS,
  SAMPLE_EXPERIMENTS,
  TUBE_REACTIONS,
  placeSampleEquipmentOnBench,
  resolveLiquidReaction,
  resolveTubeReaction,
} from '../../phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import { pourEquivalents } from '../../phong-lab-3d/giay-ph/dong-co';
import {
  BENT_IRON_BASE_MASS_G,
  type FeAgNO3RatioMode,
  mapQualitativeModeToK,
  resolveFeAgNO3Stoichiometry,
} from '../../phong-lab-3d/fe-agno3-3d';
import { showGasWarning } from '../../phong-lab-3d/canh-bao-khi';
import {
  DISSOLVED_PRODUCT_INFO,
  REUSE_CHAIN_HINTS,
  dissolvedConcentrationM,
  effectiveLiquidForReaction,
  mergeDissolvedMmol,
  pipetteHasTrackedMoles,
  publishLiquidReactionProducts,
  solidSpecFor,
  vesselHasReusableContent,
} from '../../phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import { ReactionResultCard } from './the-ket-qua-phan-ung';
import { VesselCompositionCard } from './the-thanh-phan-binh';
import { applyAddedLiquidToVesselPatch } from '../../phong-lab-3d/hoa-chat/cap-nhat-chuoi-binh';
import {
  cascadeResultToLegacyPatch,
  runVesselCascade,
  syncVesselContentsFromLegacyState,
} from '../../phong-lab-3d/hoa-chat/chuoi-phan-ung';

export type InspectorTabId =
  | 'overview'
  | 'geometry'
  | 'scientific'
  | 'measurement'
  | 'behaviors'
  | 'provenance';

interface InspectorPanelProps {
  selectedInstance: SceneInstance | null;
  selectedAsset: AssetDefinition | null;
  /** Toàn bộ instance trong scene (để tìm pipette / đèn cồn đang cháy). */
  instances?: SceneInstance[];
  /** Map assetId → AssetDefinition (để biết archetype của instance khác). */
  assetsMap?: Map<string, AssetDefinition>;
  onUpdateInstanceTransform: (
    instanceId: string,
    positionM: [number, number, number],
    rotationRad: [number, number, number],
    displayScale?: [number, number, number],
  ) => void;
  onUpdateInstanceState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onAddAssetToScene: (assetId: string) => void;
  onDeleteInstance: (instanceId: string) => void;
  /** Đợt sửa 3.7, LỖI 4: App yêu cầu chuyển tới thẻ Kết Quả Phản Ứng của
      đúng bình — panel mặc định mở tab "1. Tổng quan" trong khi thẻ nằm
      ở tab "5. Hành vi", nên chỉ mở rộng panel + chọn bình thì vẫn không
      thấy thẻ. `version` tăng mỗi lần bấm để effect chạy lại cả khi bấm
      cùng một bình hai lần liên tiếp. */
  resultCardFocusRequest?: { instanceId: string; version: number } | null;
}

/** Đợt sửa 3.7, LỖI 4: tab chứa thẻ "KẾT QUẢ PHẢN ỨNG" trong Inspector
    panel — khóa bằng hằng để test kiểm chứng (thẻ KHÔNG nằm ở tab mặc
    định "1. Tổng quan"). */
export const RESULT_CARD_TAB_ID: InspectorTabId = 'behaviors';

const TABS: Array<{ id: InspectorTabId; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: '1. Tổng quan', icon: <Info className="w-3.5 h-3.5" /> },
  { id: 'geometry', label: '2. Hình học 3D', icon: <Box className="w-3.5 h-3.5" /> },
  { id: 'scientific', label: '3. Khoa học', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'measurement', label: '4. Đo lường', icon: <Gauge className="w-3.5 h-3.5" /> },
  { id: 'behaviors', label: '5. Hành vi', icon: <Cpu className="w-3.5 h-3.5" /> },
  { id: 'provenance', label: '6. Phiên bản', icon: <History className="w-3.5 h-3.5" /> },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = React.memo(({
  selectedInstance,
  selectedAsset,
  instances = [],
  assetsMap = new Map(),
  onUpdateInstanceTransform,
  onUpdateInstanceState,
  onAddAssetToScene,
  onDeleteInstance,
  resultCardFocusRequest,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTabId>('overview');
  const [showRawManifest, setShowRawManifest] = useState<boolean>(false);
  const [inspectorRangeKey, setInspectorRangeKey] = useState<string>('');
  const [inspectorProbeValStr, setInspectorProbeValStr] = useState<string>('10');
  const { settings: realisticErrSettings, toggleEnabled: toggleRealisticErrSim } =
    useRealisticErrorSimulation();

  useEffect(() => {
    const spec = getInstrumentMetrologySpec(selectedAsset);
    setInspectorRangeKey(spec?.rangeOptions?.[0]?.key ?? '');
    if (selectedAsset?.geometry.proceduralArchetype === 'dc-ammeter') {
      setInspectorProbeValStr('0.3');
    } else if (selectedAsset?.geometry.proceduralArchetype === 'dc-voltmeter') {
      setInspectorProbeValStr('3.0');
    } else if (selectedAsset?.geometry.proceduralArchetype === 'spring-dynamometer-stb-1n') {
      setInspectorProbeValStr('0.5');
    } else if (selectedAsset?.geometry.proceduralArchetype === 'digital-timer-mc964') {
      setInspectorProbeValStr('1.25');
    } else {
      setInspectorProbeValStr('10');
    }
  }, [selectedAsset?.assetId]);
  // Đợt sửa 3.7, LỖI 4: khi App yêu cầu mở thẻ kết quả (bước "4 Kết quả"
  // / nút "Xem thẻ kết quả"), chuyển sang tab "5. Hành vi" — nơi thẻ
  // "KẾT QUẢ PHẢN ỨNG" nằm — rồi cuộn tới thẻ. Chỉ chạy khi yêu cầu đúng
  // bình đang chọn (App chọn bình trước khi đặt yêu cầu).
  useEffect(() => {
    if (!resultCardFocusRequest) return;
    if (selectedInstance?.instanceId !== resultCardFocusRequest.instanceId) {
      return;
    }
    setActiveTab(RESULT_CARD_TAB_ID);
    const timer = window.setTimeout(() => {
      document
        .getElementById('reaction-result-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [resultCardFocusRequest, selectedInstance?.instanceId]);

  const renderProvenanceStatusText = (status: DataProvenanceStatus) => {
    switch (status) {
      case 'verified':
        return (
          <span className="text-emerald-400 font-medium">
            Đã kiểm chứng thực nghiệm
          </span>
        );
      case 'measured':
        return (
          <span className="text-cyan-400 font-medium">
            Đã đo mẫu (Chờ hội đồng duyệt)
          </span>
        );
      case 'reported':
        return (
          <span className="text-amber-300 font-medium">
            Do người tạo cung cấp
          </span>
        );
      case 'illustrative':
      default:
        return (
          <span className="text-amber-400 font-semibold">
            DỮ LIỆU MINH HỌA (Mẫu)
          </span>
        );
    }
  };

  const renderVerificationStatusLine = (status: VerificationStatus) => {
    switch (status) {
      case 'verified':
        return (
          <span className="text-emerald-400 flex items-center gap-1 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Đã xác minh</span>
          </span>
        );
      case 'partially-verified':
        return (
          <span className="text-amber-400 flex items-center gap-1 font-medium">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Xác minh một phần</span>
          </span>
        );
      case 'not-verified':
      default:
        return (
          <span className="text-slate-400 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Chưa kiểm chứng đo lường</span>
          </span>
        );
    }
  };

  const renderQuantityRow = (label: string, q?: QuantityValue) => {
    if (!q) {
      return (
        <div className="py-1.5 border-b border-slate-800/70 flex items-center justify-between text-xs">
          <span className="text-slate-400">{label}</span>
          <span className="text-slate-500 font-mono">Chưa xác định</span>
        </div>
      );
    }
    return (
      <div className="py-2 border-b border-slate-800/70 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-slate-300">{label}</span>
          <div className="font-mono tabular-nums text-right">
            <span className="text-sm font-semibold text-slate-100">{q.value}</span>
            <span className="text-xs text-cyan-400 ml-1">{q.unit}</span>
            {q.uncertainty !== undefined && (
              <span className="text-[11px] text-slate-400 ml-1">
                (±{q.uncertainty} {q.uncertaintyUnit || q.unit})
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500">Nguồn dữ liệu:</span>
          {renderProvenanceStatusText(q.status)}
        </div>
        {q.notes && <p className="text-[11px] text-slate-400 italic">{q.notes}</p>}
      </div>
    );
  };

  // Đợt sửa 3.2 (menu mẫu khó tìm): menu "Chạy nhanh thí nghiệm mẫu" trước
  // đây chỉ nằm trong mục ống nghiệm của InspectorPanel, chỉ hiện khi đang
  // chọn đúng một bình chứa — người kiểm tra đã tìm nhiều nơi không thấy.
  // Thêm menu này vào cả trạng thái chưa chọn gì (panel phải mặc định):
  // bấm mẫu sẽ chạy ngay trên bình chứa đầu tiên đang có trên bàn; nếu chưa
  // có bình nào thì hiện hướng dẫn đặt bình lên bàn.
  // Bấm bài mẫu: CHỈ đặt đủ bộ dụng cụ của bài lên bàn (còn trống, dùng
  // được thật) — KHÔNG đặt sẵn hóa chất, KHÔNG chạy sẵn phản ứng (quyết
  // của Tran 13:00 +07 ngày 2026-12-04). Học sinh tự làm bài từ đầu.
  const runSampleOnBench = (sample: (typeof SAMPLE_EXPERIMENTS)[number]) => {
    placeSampleEquipmentOnBench(sample, (assetId) => onAddAssetToScene(assetId));
  };

  if (!selectedAsset) {
    return (
      <div className="flex-1 p-4 flex flex-col items-center justify-center text-center bg-[#0E1420]">
        <p className="text-xs font-semibold text-slate-300">
          Chưa chọn tài sản hoặc đối tượng
        </p>
        <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
          Hãy nhấp vào một thiết bị trong Viewport 3D, cây đối tượng hoặc danh sách Asset Explorer để kiểm tra 6 lớp thông số.
        </p>
        <div className="mt-4 w-full max-w-xs p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px] text-left">
          <div className="font-semibold text-slate-200">
            ⚡ Chạy nhanh thí nghiệm mẫu (9 phản ứng)
          </div>
          <div className="text-[10px] text-slate-400">
            Bấm một bài để đặt đủ dụng cụ của bài đó lên bàn (cốc, lọ hóa
            chất, muỗng, đèn cồn nếu cần đun) — dụng cụ còn trống, dùng được
            thật. Tự làm bài từ đầu nhé.
          </div>
          <div className="grid grid-cols-1 gap-1">
            {SAMPLE_EXPERIMENTS.map((sample) => (
              <button
                key={sample.index}
                type="button"
                onClick={() => runSampleOnBench(sample)}
                className="w-full text-left px-2 py-1.5 rounded bg-emerald-900/50 hover:bg-emerald-800/60 border border-emerald-500/30 text-emerald-100 font-mono cursor-pointer"
              >
                {sample.index}. {sample.title}
                {sample.heated ? ' (cần đun bằng đèn cồn)' : ''}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#0E1420] select-none">
      {/* Inspector Header */}
      <div className="p-3 border-b border-slate-800/90 bg-[#0B0F17]/60 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-cyan-400 flex items-center gap-1.5">
              <span>{selectedAsset.assetId}</span>
              <span aria-hidden="true">·</span>
              <span>v{selectedAsset.assetVersion}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedInstance ? 'Instance trong cảnh' : 'Tài sản thư viện'}</span>
            </div>
            <h3 className="text-sm font-bold text-slate-100 mt-0.5 truncate">
              {selectedInstance?.customLabel || selectedAsset.name.vi}
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {selectedAsset.name.en}
            </p>
          </div>

          {selectedInstance ? (
            <button
              type="button"
              onClick={() => onDeleteInstance(selectedInstance.instanceId)}
              className="px-2 py-1 text-[11px] font-medium text-rose-200 bg-rose-950/70 hover:bg-rose-600 hover:text-white border border-rose-500/50 rounded flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              title="Xóa dụng cụ này khỏi bàn thí nghiệm"
            >
              <Trash2 className="w-3 h-3" />
              <span>Xóa khỏi bàn</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAddAssetToScene(selectedAsset.assetId)}
              className="px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>Thêm vào cảnh</span>
            </button>
          )}
        </div>

        {/* 6 Inspector Tabs Grid */}
        <div className="grid grid-cols-3 gap-1 mt-2.5 bg-[#090D16] p-1 rounded border border-slate-800">
          {TABS.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded flex items-center gap-1 transition-colors whitespace-nowrap truncate ${
                  isActive
                    ? 'bg-slate-800 text-cyan-300 font-semibold border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {t.icon}
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* TAB 1: TỔNG QUAN */}
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Mô tả công dụng khoa học
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {selectedAsset.summary}
              </p>
              <div className="pt-1.5 border-t border-slate-800/80 flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400 font-mono">
                <span>Loại: {selectedAsset.kind === 'equipment' ? 'Thiết bị' : 'Vật mẫu'}</span>
                <span>·</span>
                <span>Môn: {selectedAsset.subject.toUpperCase()}</span>
                <span>·</span>
                <span>Tags: {selectedAsset.tags.join(', ')}</span>
              </div>
            </div>

            {MULTI_SOURCE_EQUIPMENT_DOSSIERS[selectedAsset.assetId] && (
              <div className="p-2.5 rounded bg-[#0B0F17] border border-cyan-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Tổng hợp Kích thước & 5 Nguồn Web Kiểm chứng</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-mono text-emerald-300">
                    5/5 Nguồn
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-200 bg-slate-900/80 p-2 rounded border border-slate-800">
                  <div>
                    <span className="text-slate-400">Kích thước: </span>
                    {MULTI_SOURCE_EQUIPMENT_DOSSIERS[selectedAsset.assetId].exactDimensionsSpec}
                  </div>
                  <div className="mt-1 text-cyan-300">
                    <span className="text-slate-400">Thông số: </span>
                    {MULTI_SOURCE_EQUIPMENT_DOSSIERS[selectedAsset.assetId].weightOrCapacitySpec}
                  </div>
                </div>
                <div className="space-y-1">
                  {MULTI_SOURCE_EQUIPMENT_DOSSIERS[
                    selectedAsset.assetId
                  ].fiveWebSources.map((src, i) => (
                    <div
                      key={i}
                      className="p-1.5 rounded bg-slate-900/60 border border-slate-800/90 text-[11px]"
                    >
                      <div className="font-semibold text-slate-200 flex items-center justify-between gap-1">
                        <span className="truncate">
                          {i + 1}. {src.siteName}
                        </span>
                        <span className="font-mono text-[10px] text-cyan-400 shrink-0">
                          {src.domain}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-400 mt-0.5 leading-snug">
                        {src.verifiedSpecSummary}
                      </p>
                    </div>
                  ))}
                </div>

                {EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS[selectedAsset.assetId] && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-400">
                      Kiểm chứng Hiển thị 360° & Tương tác Vật lý:
                    </div>
                    <div className="p-2 rounded bg-slate-900/90 border border-cyan-500/30 text-[11px] text-slate-200 leading-snug">
                      <span className="text-cyan-400 font-semibold">360° Readout: </span>
                      {
                        EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS[selectedAsset.assetId]
                          .omnidirectionalReadout360
                      }
                    </div>
                    <div className="space-y-1 text-[10.5px] text-slate-300">
                      {EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS[
                        selectedAsset.assetId
                      ].environmentalAndCrossToolInteractions.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-1.5">
                          <span className="text-emerald-400 font-bold">•</span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Instance Transform Controls (Separated from Master Asset) */}
            {selectedInstance ? (
              <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">
                    Bố trí SceneInstance ({selectedInstance.instanceId})
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    Độc lập với tài sản gốc
                  </span>
                </div>

                {/* Position X (m) */}
                <div>
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-slate-400">Tọa độ X (Trái / Phải bàn):</span>
                    <span className="text-slate-200 tabular-nums">
                      {selectedInstance.transform.positionM[0].toFixed(3)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.6}
                    max={0.6}
                    step={0.01}
                    disabled={selectedInstance.locked}
                    value={selectedInstance.transform.positionM[0]}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onUpdateInstanceTransform(
                        selectedInstance.instanceId,
                        [
                          val,
                          selectedInstance.transform.positionM[1],
                          selectedInstance.transform.positionM[2],
                        ],
                        selectedInstance.transform.rotationRad,
                      );
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>

                {/* Position Z (m) */}
                <div>
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-slate-400">Tọa độ Z (Trước / Sau bàn):</span>
                    <span className="text-slate-200 tabular-nums">
                      {selectedInstance.transform.positionM[2].toFixed(3)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.3}
                    max={0.3}
                    step={0.01}
                    disabled={selectedInstance.locked}
                    value={selectedInstance.transform.positionM[2]}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onUpdateInstanceTransform(
                        selectedInstance.instanceId,
                        [
                          selectedInstance.transform.positionM[0],
                          selectedInstance.transform.positionM[1],
                          val,
                        ],
                        selectedInstance.transform.rotationRad,
                      );
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>

                {/* Rotation Y (deg) */}
                <div>
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-slate-400">Góc xoay trục Y:</span>
                    <span className="text-slate-200 tabular-nums">
                      {Math.round(
                        (selectedInstance.transform.rotationRad[1] * 180) / Math.PI,
                      )}
                      °
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    disabled={selectedInstance.locked}
                    value={Math.round(
                      (selectedInstance.transform.rotationRad[1] * 180) / Math.PI,
                    )}
                    onChange={(e) => {
                      const deg = parseFloat(e.target.value);
                      const rad = Number(((deg * Math.PI) / 180).toFixed(3));
                      onUpdateInstanceTransform(
                        selectedInstance.instanceId,
                        selectedInstance.transform.positionM,
                        [0, rad, 0],
                      );
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>

                {/* Display Scale (View-only magnification) */}
                <div className="pt-2 border-t border-slate-800/80">
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-slate-400">Tỷ lệ hiển thị (displayScale):</span>
                    <span className="text-amber-300 tabular-nums">
                      {selectedInstance.transform.displayScale[0].toFixed(2)}×{' '}
                      {selectedInstance.transform.displayScale[0] !== 1
                        ? '(Phóng đại thị giác)'
                        : '(Kích thước thực 1:1)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1.0, 1.25, 1.5].map((scaleVal) => (
                      <button
                        key={scaleVal}
                        type="button"
                        onClick={() =>
                          onUpdateInstanceTransform(
                            selectedInstance.instanceId,
                            selectedInstance.transform.positionM,
                            selectedInstance.transform.rotationRad,
                            [scaleVal, scaleVal, scaleVal],
                          )
                        }
                        className={`flex-1 py-1 text-[11px] font-mono rounded border ${
                          selectedInstance.transform.displayScale[0] === scaleVal
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {scaleVal}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded bg-slate-900/80 border border-slate-800 text-slate-400 text-[11px]">
                Bạn đang xem thông tin tài sản gốc trong thư viện. Nhấn <strong>"Thêm vào cảnh"</strong> để tạo một instance riêng trên bàn thí nghiệm 3D.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: HÌNH HỌC 3D */}
        {activeTab === 'geometry' && (
          <div className="space-y-3">
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Thông số Hình học & Tệp 3D (Lớp 1)
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Định dạng mô hình</span>
                  <span className="font-mono text-slate-200">
                    {selectedAsset.geometry.modelFormat}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Phiên bản tệp 3D</span>
                  <span className="font-mono text-slate-200">
                    v{selectedAsset.geometry.modelFileVersion}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Trục hướng lên / Điểm gốc</span>
                  <span className="font-mono text-slate-200">
                    {selectedAsset.geometry.upAxis}-Up · {selectedAsset.geometry.anchor}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Số đa giác / Vật liệu</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {selectedAsset.geometry.triangleCount.toLocaleString()} tris ·{' '}
                    {selectedAsset.geometry.materialCount} PBR
                  </span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-800/80 text-[11px]">
                <span className="text-slate-500 block">Đường dẫn gói mô hình (modelUri):</span>
                <code className="text-cyan-300 break-all">
                  {selectedAsset.geometry.modelUri}
                </code>
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-slate-200 mb-1">
                Kích thước tham chiếu & Bounding Box
              </div>
              {renderQuantityRow('Chiều cao (Height)', selectedAsset.geometry.dimensions.height)}
              {renderQuantityRow(
                'Chiều rộng / Đường kính ngoài',
                selectedAsset.geometry.dimensions.widthOrDiameter,
              )}
              {selectedAsset.geometry.dimensions.depth &&
                renderQuantityRow('Chiều sâu (Depth)', selectedAsset.geometry.dimensions.depth)}
            </div>

            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-200">
                Quy ước các Node đặt tên trong mô hình ({selectedAsset.geometry.namedNodes.length})
              </div>
              <div className="space-y-1">
                {selectedAsset.geometry.namedNodes.map((node) => (
                  <div
                    key={node.nodeName}
                    className="p-1.5 rounded bg-[#090D16] border border-slate-800/80 text-[11px]"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-cyan-300 font-semibold">{node.nodeName}</span>
                      <span className="text-slate-500">{node.role}</span>
                    </div>
                    <p className="text-slate-400 mt-0.5">{node.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: THUỘC TÍNH KHOA HỌC */}
        {activeTab === 'scientific' && (
          <div className="space-y-3">
            {/* Explicit Scientific Disclaimer Banner */}
            <div className="p-2.5 rounded bg-amber-950/35 border border-amber-500/40 text-[11px] text-amber-200 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-amber-300">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Nguyên tắc minh bạch dữ liệu khoa học</span>
              </div>
              <p className="text-amber-200/90 leading-relaxed">
                Mô hình 3D hiển thị trực quan không đồng nghĩa thông số vật lý đã được hiệu chuẩn. Mọi đại lượng dưới đây đều ghi rõ trạng thái: <strong>Dữ liệu minh họa</strong>, <strong>Do người tạo cung cấp</strong> hoặc <strong>Đã kiểm chứng</strong>.
              </p>
            </div>

            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-slate-200 mb-1">
                Vật liệu & Đặc tính Vật lý (Lớp 2)
              </div>
              <div className="py-2 border-b border-slate-800/70 space-y-1">
                <span className="text-slate-400 block text-[11px]">Vật liệu chế tạo:</span>
                <span className="text-slate-100 font-medium block">
                  {selectedAsset.scientificProperties.material.value}
                </span>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Độ tin cậy:</span>
                  {renderProvenanceStatusText(selectedAsset.scientificProperties.material.status)}
                </div>
              </div>

              {renderQuantityRow(
                'Khối lượng tham chiếu (m)',
                selectedAsset.scientificProperties.referenceMass,
              )}
              {renderQuantityRow(
                'Thể tích tham chiếu (V)',
                selectedAsset.scientificProperties.referenceVolume,
              )}
              {renderQuantityRow(
                'Khối lượng riêng tham chiếu (ρ)',
                selectedAsset.scientificProperties.referenceDensity,
              )}
              {renderQuantityRow(
                'Dung tích danh định',
                selectedAsset.scientificProperties.capacity,
              )}
              {selectedAsset.scientificProperties.focalLength &&
                renderQuantityRow(
                  'Tiêu cự danh định (f)',
                  selectedAsset.scientificProperties.focalLength,
                )}
            </div>

            {/* Hollow / Internal Cavity Inspection */}
            {selectedAsset.scientificProperties.internalCavity && (
              <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold text-slate-200">
                  Cấu trúc đặc / Khoang rỗng bên trong
                </div>
                <div className="text-[11px] text-slate-300">
                  Trạng thái:{' '}
                  <strong
                    className={
                      selectedAsset.scientificProperties.internalCavity.isHollow
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }
                  >
                    {selectedAsset.scientificProperties.internalCavity.isHollow
                      ? 'Vật rỗng (Có khoang chứa khí bên trong)'
                      : 'Vật rắn đặc đồng nhất'}
                  </strong>
                </div>
                {selectedAsset.scientificProperties.internalCavity.cavityVolume &&
                  renderQuantityRow(
                    'Thể tích khoang rỗng',
                    selectedAsset.scientificProperties.internalCavity.cavityVolume,
                  )}
                {selectedAsset.scientificProperties.internalCavity.wallThickness &&
                  renderQuantityRow(
                    'Bề dày thành vật',
                    selectedAsset.scientificProperties.internalCavity.wallThickness,
                  )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: DỮ LIỆU ĐO LƯỜNG */}
        {activeTab === 'measurement' && (
          <div className="space-y-3">
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Hồ sơ Đo lường & Hiệu chuẩn
                </span>
                <span className="text-[11px] font-mono text-cyan-400">
                  {selectedAsset.measurementMetadata.isMeasuringInstrument
                    ? 'Thiết bị đo'
                    : 'Dụng cụ / Vật mẫu'}
                </span>
              </div>

              {renderQuantityRow(
                'Giới hạn đo dưới (Min)',
                selectedAsset.measurementMetadata.rangeMin,
              )}
              {renderQuantityRow(
                'Giới hạn đo trên (GHĐ / Max)',
                selectedAsset.measurementMetadata.rangeMax,
              )}
              {renderQuantityRow(
                'Độ chia nhỏ nhất (ĐCNN — không phải sai số)',
                selectedAsset.measurementMetadata.leastCount,
              )}

              <div className="py-1.5 border-b border-slate-800/70 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Hỗ trợ chỉnh số 0 / Trừ bì (Tare):</span>
                <span className="font-mono text-slate-200">
                  {selectedAsset.measurementMetadata.zeroOffsetSupported ? 'Có' : 'Không'}
                </span>
              </div>

              {selectedAsset.measurementMetadata.referenceStandard && (
                <div className="py-1.5 border-b border-slate-800/70 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Tiêu chuẩn tham chiếu:</span>
                  <span className="font-mono text-cyan-300">
                    {selectedAsset.measurementMetadata.referenceStandard}
                  </span>
                </div>
              )}

              {selectedAsset.measurementMetadata.calibrationMethod && (
                <div className="pt-1.5 text-[11px] space-y-1">
                  <span className="text-slate-400 block">Phương pháp đo & quy tắc đọc:</span>
                  <p className="text-slate-200 leading-relaxed bg-[#090D16] p-2 rounded border border-slate-800">
                    {selectedAsset.measurementMetadata.calibrationMethod}
                  </p>
                </div>
              )}
            </div>

            {(() => {
              const probeVal = Number(inspectorProbeValStr);
              const breakdown = computeInstrumentErrorBreakdown(
                selectedAsset,
                Number.isFinite(probeVal) ? probeVal : null,
                { rangeKey: inspectorRangeKey || undefined },
              );
              if (!breakdown) return null;
              return (
                <div className="p-2.5 rounded bg-[#0B0F17] border border-sky-500/35 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-sky-300">
                      Sai số SGK vs Dung sai chuẩn thực tế
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-semibold">
                      {breakdown.statusBadgeText}
                    </span>
                  </div>

                  {breakdown.spec.rangeOptions && breakdown.spec.rangeOptions.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                        Chọn thang đo / cấp chính xác đối chiếu:
                      </span>
                      <select
                        value={inspectorRangeKey}
                        onChange={(e) => setInspectorRangeKey(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 focus:border-sky-400 focus:outline-none"
                      >
                        {breakdown.spec.rangeOptions.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-slate-400">ĐCNN / Bước hiển thị:</span>
                      <span className="font-mono font-bold text-amber-300 text-right">
                        {breakdown.leastCountText}
                      </span>
                    </div>
                    <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-slate-400">Sai số dụng cụ theo SGK:</span>
                      <span className="font-mono font-bold text-sky-300 text-right">
                        {breakdown.sgkAbsErrorText}
                      </span>
                    </div>
                    <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-0.5">
                      <span className="text-slate-400 block">Dung sai chuẩn / Nhà sản xuất:</span>
                      <span className="font-mono font-semibold text-emerald-300 block leading-snug">
                        {breakdown.spec.realWorldToleranceLabel}
                      </span>
                    </div>
                  </div>

                  {/* Bộ tính sai số tương đối δ = Δx / x */}
                  {breakdown.toleranceCategory === 'measurement-error' && (
                    <div className="p-2 rounded bg-[#090D16] border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[10.5px] font-semibold text-slate-300">
                          Thử giá trị đo x ({breakdown.unit}) để tính δ = Δx/x:
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={inspectorProbeValStr}
                          onChange={(e) => setInspectorProbeValStr(e.target.value)}
                          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-right font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <div className="rounded bg-slate-900 px-2 py-1">
                          <span className="text-[10px] text-slate-400 block">δ theo SGK</span>
                          <span className="font-mono font-bold text-sky-300">
                            {breakdown.sgkRelativeErrorText}
                          </span>
                        </div>
                        <div className="rounded bg-slate-900 px-2 py-1">
                          <span className="text-[10px] text-slate-400 block">δ thực tế</span>
                          <span
                            className={`font-mono font-bold ${
                              (breakdown.realRelativeErrorPercent ?? 0) > 10
                                ? 'text-rose-400'
                                : 'text-emerald-300'
                            }`}
                          >
                            {breakdown.realRelativeErrorText}
                          </span>
                        </div>
                      </div>
                      <p className="text-[10.5px] text-slate-300 leading-snug">
                        {breakdown.relativeErrorInsightVi}
                      </p>
                    </div>
                  )}

                  {breakdown.spec.id === 'calibration-weights-oiml-r111' && (
                    <div className="overflow-x-auto rounded border border-slate-800 bg-[#090D16]">
                      <table className="w-full text-[10.5px] font-mono">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="px-2 py-1 text-left">OIML R111 (±mg)</th>
                            <th className="px-1.5 py-1 text-right">5g</th>
                            <th className="px-1.5 py-1 text-right">10g</th>
                            <th className="px-1.5 py-1 text-right">20g</th>
                            <th className="px-1.5 py-1 text-right">50g</th>
                            <th className="px-1.5 py-1 text-right">100g</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {(['F2', 'M1', 'M2'] as const).map((cls) => (
                            <tr key={cls}>
                              <td className="px-2 py-1 font-bold text-amber-300">Cấp {cls}</td>
                              {([5, 10, 20, 50, 100] as const).map((g) => (
                                <td key={g} className="px-1.5 py-1 text-right text-slate-200">
                                  ±{OIML_R111_WEIGHT_TOLERANCE_MG[cls][g]}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="text-[10.5px] text-slate-400">
                      Mô phỏng sai số trên 3D:
                    </span>
                    <button
                      type="button"
                      onClick={toggleRealisticErrSim}
                      className={`px-2 py-1 rounded text-[11px] font-bold border transition cursor-pointer ${
                        realisticErrSettings.enabled
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {realisticErrSettings.enabled ? 'Đang BẬT (sát thực tế)' : 'Đang TẮT (chuẩn gốc)'}
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    {breakdown.provenanceNote}
                  </p>
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 5: HÀNH VI TƯƠNG TÁC (BEHAVIOR MODULES) */}
        {activeTab === 'behaviors' && (
          <div className="space-y-3">
            {/* Interactive Instance Controls for Demo Capabilities */}
            {selectedInstance && (
              <div className="p-2.5 rounded bg-[#0B0F17] border border-cyan-500/40 space-y-2.5">
                <div className="text-xs font-semibold text-cyan-300">
                  Điều khiển Hành vi Instance trong Cảnh 3D (UI Demo)
                </div>

                {selectedAsset.geometry.proceduralArchetype === 'electronic-balance' && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-300">
                      Thử nghiệm thao tác <strong>Trừ bì (Tare / Zero)</strong> trực tiếp trên màn hình LCD 3D của Cân điện tử:
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            tareOffsetG: 66.25,
                          })
                        }
                        className="flex-1 py-1.5 px-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 rounded text-xs font-medium"
                      >
                        Nhấn TARE (Về 0.00 g)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            tareOffsetG: 0,
                          })
                        }
                        className="flex-1 py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-medium"
                      >
                        Đặt mẫu nhôm (66.25 g)
                      </button>
                    </div>
                  </div>
                )}

                {(selectedAsset.geometry.proceduralArchetype === 'graduated-cylinder' ||
                  selectedAsset.geometry.proceduralArchetype === 'beaker-250') && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-300">Mực chất lỏng minh họa (V):</span>
                      <span className="text-cyan-300 font-semibold tabular-nums">
                        {(selectedInstance.instanceState.liquidLevelMl ?? 50).toFixed(1)} ml
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={selectedAsset.scientificProperties.capacity?.value ?? 100}
                      step={0.5}
                      value={selectedInstance.instanceState.liquidLevelMl ?? 50}
                      onChange={(e) =>
                        onUpdateInstanceState(selectedInstance.instanceId, {
                          liquidLevelMl: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400"
                    />
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            liquidLevelMl: 50.0,
                          })
                        }
                        className="flex-1 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                      >
                        Mực V₁ = 50.0 ml
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            liquidLevelMl: 74.5,
                          })
                        }
                        className="flex-1 py-1 text-[11px] bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 rounded text-cyan-200 font-mono"
                      >
                        Thả vật V₂ = 74.5 ml
                      </button>
                    </div>
                  </div>
                )}

                {selectedAsset.geometry.proceduralArchetype === 'vernier-caliper' && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-300">Độ mở mỏ kẹp thước cặp:</span>
                      <span className="text-cyan-300 font-semibold tabular-nums">
                        {(selectedInstance.instanceState.jawOpeningMm ?? 25).toFixed(2)} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      step={1}
                      value={selectedInstance.instanceState.jawOpeningMm ?? 25}
                      onChange={(e) =>
                        onUpdateInstanceState(selectedInstance.instanceId, {
                          jawOpeningMm: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                )}

                {/* Đợt sửa 2026-12-04 việc 3: lọ NaOH lỏng đã xóa — chỉ còn lọ AgNO₃ dùng chung khối này. */}
                {selectedAsset.geometry.proceduralArchetype === 'reagent-bottle-agno3-400' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-300">Thể tích dung dịch (V):</span>
                      <span className="text-cyan-300 font-semibold tabular-nums">
                        {Math.round(selectedInstance.instanceState.liquidLevelMl ?? 300)} ml
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={400}
                      step={5}
                      value={selectedInstance.instanceState.liquidLevelMl ?? 300}
                      onChange={(e) =>
                        onUpdateInstanceState(selectedInstance.instanceId, {
                          liquidLevelMl: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            capOpen: !selectedInstance.instanceState.capOpen,
                          })
                        }
                        className="flex-1 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                      >
                        {selectedInstance.instanceState.capOpen ? 'Đóng nắp GL45' : 'Mở nắp GL45'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            bottleTilted: !selectedInstance.instanceState.bottleTilted,
                          })
                        }
                        className="flex-1 py-1 text-[11px] bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 rounded text-cyan-200 font-mono"
                      >
                        {selectedInstance.instanceState.bottleTilted ? 'Đặt thẳng lọ' : 'Nghiêng lọ (38°)'}
                      </button>
                    </div>
                  </div>
                )}

                {selectedAsset.geometry.proceduralArchetype === 'copper-wire-ring-3g' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-300">Tiến trình phản ứng hóa học:</span>
                      <span className="text-amber-300 font-semibold tabular-nums">
                        {Math.round(selectedInstance.instanceState.reactionProgress ?? 0)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={selectedInstance.instanceState.reactionProgress ?? 0}
                      onChange={(e) =>
                        onUpdateInstanceState(selectedInstance.instanceId, {
                          reactionProgress: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            chemicalReactionMode: 'pure',
                            reactionProgress: 0,
                          })
                        }
                        className="py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                      >
                        Cu nguyên chất (3,00 g)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            chemicalReactionMode: 'agno3',
                            reactionProgress: 100,
                          })
                        }
                        className="py-1 text-[11px] bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded text-amber-200 font-mono"
                      >
                        + AgNO₃ (m = 10,13 g)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            chemicalReactionMode: 'o2',
                            reactionProgress: 100,
                          })
                        }
                        className="py-1 text-[11px] bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 rounded text-orange-200 font-mono"
                      >
                        🔥 Đốt O₂ → CuO (đen)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            chemicalReactionMode: 'cus',
                            reactionProgress: 100,
                          })
                        }
                        className="py-1 text-[11px] bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded text-slate-200 font-mono"
                      >
                        🔥 + S (t°) → CuS (đen)
                      </button>
                    </div>
                  </div>
                )}

                {selectedAsset.geometry.proceduralArchetype === 'bent-iron-rod' && (() => {
                  const ratioMode: FeAgNO3RatioMode =
                    selectedInstance.instanceState.ironAgNO3RatioMode ?? 'auto';
                  const ironMassG =
                    selectedInstance.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G;
                  const agMmol = selectedInstance.instanceState.ironAgNO3AgMmol ?? 30;
                  const stoich = resolveFeAgNO3Stoichiometry({
                    ironMassG,
                    agNO3Mmol: agMmol,
                    ratioMode,
                    molarRatioK:
                      ratioMode !== 'auto'
                        ? selectedInstance.instanceState.ironAgNO3MolarRatioK
                        : undefined,
                    excessAgNO3: Boolean(selectedInstance.instanceState.ironAgNO3Excess),
                  });
                  return (
                    <div className="space-y-2">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-slate-300">Tiến trình Fe + AgNO₃:</span>
                        <span className="text-emerald-300 font-semibold tabular-nums">
                          {Math.round((selectedInstance.instanceState.reactionProgress ?? 0) * 100)}% · k={stoich.k.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round((selectedInstance.instanceState.reactionProgress ?? 0) * 100)}
                        onChange={(e) => {
                          const p = Number((parseFloat(e.target.value) / 100).toFixed(2));
                          onUpdateInstanceState(selectedInstance.instanceId, {
                            chemicalReactionMode: p > 0.01 ? 'fe-agno3' : 'pure',
                            reactionProgress: p,
                            reactionStartedAtMs: null,
                          });
                        }}
                        className="w-full accent-emerald-400"
                      />
                      <div className="text-[10.5px] text-slate-300 font-medium">
                        Tỉ lệ lượng chất ({stoich.statusLabelVi}):
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            ['auto', 'Tự động (mol)'],
                            ['deficient', 'Thiếu (k < 2)'],
                            ['exact-fe2', 'Vừa đủ Fe(II) (k = 2)'],
                            ['intermediate', 'Trung gian (2 < k < 3)'],
                            ['excess-fe3', 'Dư Fe(III) (k ≥ 3)'],
                          ] as Array<[FeAgNO3RatioMode, string]>
                        ).map(([modeId, label]) => (
                          <button
                            key={modeId}
                            type="button"
                            onClick={() => {
                              const computedK =
                                ironMassG > 0 ? (agMmol / 1000) / (ironMassG / 56) : 0;
                              const nextK = mapQualitativeModeToK(modeId, computedK);
                              onUpdateInstanceState(selectedInstance.instanceId, {
                                ironAgNO3RatioMode: modeId,
                                ironAgNO3MolarRatioK: modeId === 'auto' ? undefined : nextK,
                                ironAgNO3Excess: nextK >= 3 - 0.015,
                              });
                            }}
                            className={`py-1 px-1.5 rounded text-[10px] font-mono border cursor-pointer ${
                              ratioMode === modeId
                                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateInstanceState(selectedInstance.instanceId, {
                              chemicalReactionMode: 'pure',
                              reactionProgress: 0,
                              reactionStartedAtMs: null,
                              ironAgNO3Excess: false,
                            })
                          }
                          className="flex-1 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                        >
                          ↺ Rửa sạch Fe ({ironMassG.toFixed(2)} g)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateInstanceState(selectedInstance.instanceId, {
                              chemicalReactionMode: 'o2',
                              reactionProgress: 1,
                              reactionStartedAtMs: null,
                            })
                          }
                          className="flex-1 py-1 text-[11px] bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 rounded text-orange-200 font-mono"
                        >
                          🔥 Đốt O₂ → Fe₃O₄
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const arch = selectedAsset.geometry.proceduralArchetype;
                  if (!arch || !isHoachatBottleArchetype(arch)) return null;
                  const spec = HOACHAT_BY_ARCHETYPE[arch];
                  const capOpen = Boolean(selectedInstance.instanceState.capOpen);
                  const curVal =
                    spec.state === 'liquid'
                      ? (selectedInstance.instanceState.liquidLevelMl ?? spec.initialCapacity)
                      : (selectedInstance.instanceState.solidMassG ?? spec.initialCapacity);
                  return (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: spec.swatchHex }}
                          />
                          <div>
                            <div className="text-[11px] font-semibold text-slate-100">
                              {spec.nameVi} ({spec.formula})
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {spec.stateLabelVi} · M = {spec.molarMass}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateInstanceState(selectedInstance.instanceId, {
                              capOpen: !capOpen,
                            })
                          }
                          className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
                            capOpen
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/30'
                              : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                          }`}
                        >
                          {capOpen ? 'Đang mở nắp · Đóng lại' : 'Đang đóng · Mở nắp'}
                        </button>
                      </div>

                      {capOpen && spec.openWarning && (
                        <div className="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-[10px] text-rose-200 font-medium">
                          ⚠ {spec.openWarning}
                        </div>
                      )}

                      {arch === 'chemical-bottle-h2so4' && (
                        <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5">
                          <div className="text-[10.5px] font-semibold text-amber-200">
                            Nồng độ dung dịch H₂SO₄ trong lọ:
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  h2so4Concentrated: false,
                                })
                              }
                              className={`py-1 rounded text-[10.5px] font-mono border cursor-pointer ${
                                !selectedInstance.instanceState.h2so4Concentrated
                                  ? 'bg-sky-600/30 border-sky-400 text-sky-100 font-bold'
                                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Loãng (1 M)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  h2so4Concentrated: true,
                                })
                              }
                              className={`py-1 rounded text-[10.5px] font-mono border cursor-pointer ${
                                selectedInstance.instanceState.h2so4Concentrated
                                  ? 'bg-orange-500/30 border-orange-400 text-orange-100 font-bold'
                                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Đặc (98%)
                            </button>
                          </div>
                          <div className="text-[9.5px] text-slate-400">
                            {selectedInstance.instanceState.h2so4Concentrated
                              ? 'Chế độ ĐẶC: oxi hóa Cu, Fe (t°), Zn, S, P tạo khí độc SO₂↑.'
                              : 'Chế độ LOÃNG (mặc định): tác dụng với Fe, Zn tạo khí H₂↑ (không tác dụng với Cu, S, P).'}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-slate-300">
                            {spec.state === 'liquid' ? 'Thể tích còn lại:' : 'Khối lượng còn lại:'}
                          </span>
                          <span className="text-cyan-300 font-semibold tabular-nums">
                            {curVal.toFixed(1)} {spec.state === 'liquid' ? 'mL' : 'g'} / {spec.initialCapacity}{' '}
                            {spec.state === 'liquid' ? 'mL' : 'g'}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={spec.initialCapacity}
                          step={spec.state === 'liquid' ? 5 : 5}
                          value={curVal}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateInstanceState(
                              selectedInstance.instanceId,
                              spec.state === 'liquid'
                                ? { liquidLevelMl: val }
                                : { solidMassG: val },
                            );
                          }}
                          className="w-full accent-cyan-400"
                        />
                        <div className="text-[10px] text-slate-400">
                          {spec.state === 'liquid'
                            ? 'Mẹo: Nhấp chuột trực tiếp vào nắp lọ để mở, sau đó kéo lọ lại gần cốc thí nghiệm để rót.'
                            : 'Mẹo: Mở nắp lọ bằng cách nhấp vào nắp, rồi kéo Muỗng lấy hóa chất Inox lại gần miệng lọ để múc.'}
                        </div>
                      </div>

                      <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                        <div className="font-semibold text-cyan-300">Tính chất vật lý</div>
                        <ul className="list-disc pl-3.5 space-y-0.5 text-slate-300 text-[10px] leading-relaxed">
                          {spec.physicalProperties.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ul>
                        <div className="font-semibold text-indigo-300 pt-1">Tính chất hóa học</div>
                        <ul className="list-disc pl-3.5 space-y-0.5 text-slate-300 text-[10px] leading-relaxed">
                          {spec.chemicalProperties.map((c, idx) => (
                            <li key={idx}>{c}</li>
                          ))}
                        </ul>
                        <div className="font-semibold text-emerald-300 pt-1">Phương trình phản ứng</div>
                        <div className="space-y-1">
                          {spec.reactions.map((rx, idx) => (
                            <div
                              key={idx}
                              className="p-1.5 rounded bg-slate-950/70 border border-slate-800/80"
                            >
                              <div className="font-mono text-[10px] text-amber-200">{rx.equation}</div>
                              <div className="text-[9.5px] text-slate-400">{rx.description}</div>
                            </div>
                          ))}
                        </div>
                        <div className="font-semibold text-slate-200 pt-1">Bảo quản &amp; An toàn</div>
                        <ul className="list-disc pl-3.5 space-y-0.5 text-slate-400 text-[10px] leading-relaxed">
                          {spec.storageNotes.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                        <div className="p-1.5 rounded bg-amber-950/40 border border-amber-500/30 text-[10px] text-amber-200">
                          {spec.safetyWarning}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {selectedAsset.geometry.proceduralArchetype === 'chemical-lab-spoon' && (
                  <div className="space-y-2 pt-1">
                    {(() => {
                      const sType = selectedInstance.instanceState.spoonSolidType ?? 'none';
                      const sMass = selectedInstance.instanceState.spoonSolidMassG ?? 0;
                      const solidSpec = solidSpecFor(sType);
                      return (
                        <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-300">Chất rắn trên muỗng:</span>
                            <span className="font-mono font-semibold text-amber-300">
                              {solidSpec ? `${solidSpec.formula} (${sMass.toFixed(1)} g)` : 'Đang trống'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {solidSpec
                              ? 'Kéo muỗng lại gần cốc, bình tam giác hoặc đĩa thủy tinh để đổ hóa chất rắn vào.'
                              : 'Mở nắp lọ Zn, S hoặc CaCO₃ rồi kéo muỗng lại gần miệng lọ để múc — hoặc kéo muỗng trống lại gần bình đã phản ứng xong để múc chất rắn/kết tủa thu hồi (Cu, AgCl↓, Cu(OH)₂↓, NaCl…).'}
                          </div>
                          {solidSpec && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  spoonSolidType: 'none',
                                  spoonSolidMassG: 0,
                                })
                              }
                              className="w-full py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                            >
                              Rửa sạch muỗng
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {selectedAsset.geometry.proceduralArchetype === 'glass-dropper-pipette' && (
                  <div className="space-y-2 pt-1">
                    {(() => {
                      const st = selectedInstance.instanceState;
                      const sub = st.liquidSubstance;
                      const ml = st.liquidLevelMl ?? 0;
                      const style =
                        sub && sub !== 'water'
                          ? PIPETTE_LIQUID_STYLE[sub]
                          : undefined;
                      const subLabel =
                        sub === 'hcl' ? 'HCl' : sub === 'h2so4' ? 'H₂SO₄' : sub === 'cuso4' ? 'CuSO₄' : sub === 'br2' ? 'Br₂' : sub === 'naoh' ? 'NaOH' : sub === 'agno3' ? 'AgNO₃' : sub === 'hno3' ? 'HNO₃' : sub === 'fecl3' ? 'FeCl₃' : sub === 'cu-no3-2' ? 'Cu(NO₃)₂' : '';
                      const cssColor = style
                        ? `#${style.color.toString(16).padStart(6, '0')}`
                        : '#94a3b8';
                      // TÁI SỬ DỤNG (quy tắc vàng 1.2): pipette mang ĐÚNG
                      // số mol thực tế — hút từ lọ thì tính theo nồng độ
                      // lọ (NaOH/AgNO₃ 0,1 M), hút từ bình thì lấy theo
                      // tỉ lệ từ trạng thái bình (xem khung hút ở viewport).
                      const tracked = pipetteHasTrackedMoles(st);
                      const mmolParts: string[] = [];
                      if ((st.pipetteAcidMmol ?? 0) > 0.0005) mmolParts.push(`${(st.pipetteAcidMmol ?? 0).toFixed(3)} mmol H⁺`);
                      if ((st.pipetteBaseMmol ?? 0) > 0.0005) mmolParts.push(`${(st.pipetteBaseMmol ?? 0).toFixed(3)} mmol OH⁻`);
                      if ((st.pipetteCuMmol ?? 0) > 0.0005) mmolParts.push(`${(st.pipetteCuMmol ?? 0).toFixed(3)} mmol Cu²⁺`);
                      if ((st.pipetteBr2Mmol ?? 0) > 0.0005) mmolParts.push(`${(st.pipetteBr2Mmol ?? 0).toFixed(3)} mmol Br₂`);
                      if ((st.pipetteAgMmol ?? 0) > 0.0005) mmolParts.push(`${(st.pipetteAgMmol ?? 0).toFixed(3)} mmol Ag⁺`);
                      const dissolvedParts = Object.entries(
                        st.pipetteDissolvedMmol ?? {},
                      )
                        .filter(([, v]) => (v ?? 0) > 0.0005)
                        .map(
                          ([id, v]) =>
                            `${(v ?? 0).toFixed(2)} mmol ${DISSOLVED_PRODUCT_INFO[id as keyof typeof DISSOLVED_PRODUCT_INFO]?.formula ?? id}`,
                        );
                      const fillFromBottle = (
                        key: 'hcl' | 'h2so4' | 'cuso4' | 'br2' | 'naoh' | 'agno3',
                      ) => {
                        // Hút Br₂: hơi brom rất độc — cảnh báo khí 3 giây
                        // (thay chặn đỏ "phải bật tủ hút" đã xóa theo quyết
                        // của Tran 13:00 +07 ngày 2026-12-04).
                        if (key === 'br2') {
                          showGasWarning('Hơi Br₂ rất độc — tránh hít phải, mở cửa thông gió.');
                        }
                        const h2so4Bottle = instances.find(
                          (i) =>
                            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
                            'chemical-bottle-h2so4',
                        );
                        const h2so4Conc =
                          key === 'h2so4' && Boolean(h2so4Bottle?.instanceState.h2so4Concentrated);
                        const eq = pourEquivalents(key, PIPETTE_MAX_ML);
                        onUpdateInstanceState(selectedInstance.instanceId, {
                          liquidSubstance: key,
                          liquidLevelMl: PIPETTE_MAX_ML,
                          h2so4Concentrated: h2so4Conc,
                          pipetteAcidMmol: Number(
                            (h2so4Conc ? 18 * 2 * PIPETTE_MAX_ML : eq.acid).toFixed(3),
                          ),
                          pipetteBaseMmol: Number(eq.base.toFixed(3)),
                          pipetteCuMmol: Number(eq.cu.toFixed(3)),
                          pipetteBr2Mmol: Number(eq.br2.toFixed(3)),
                          // AgNO₃ 0,1 M ≈ 0,1 mmol/mL.
                          pipetteAgMmol:
                            key === 'agno3'
                              ? Number((0.1 * PIPETTE_MAX_ML).toFixed(3))
                              : 0,
                          // Không có lọ HNO₃ riêng — pipette nạp từ lọ
                          // không bao giờ mang HNO₃.
                          pipetteHno3Mmol: 0,
                          pipetteDissolvedMmol: {},
                          pipetteSourceLabelVi:
                            key === 'naoh'
                              ? 'NaOH (lọ 0,1 M)'
                              : key === 'agno3'
                                ? 'AgNO₃ (lọ 0,1 M)'
                                : key === 'h2so4' && h2so4Conc
                                  ? 'H₂SO₄ đặc (98%)'
                                  : undefined,
                        });
                      };
                      return (
                        <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-300">Dung dịch trong pipette:</span>
                            <span className="font-mono font-semibold" style={{ color: cssColor }}>
                              {style ? `${subLabel} — ${ml.toFixed(1)} mL / ${PIPETTE_MAX_ML} mL` : 'Đang trống'}
                            </span>
                          </div>
                          {tracked && (
                            <div className="text-[10px] text-cyan-300 font-mono">
                              Mang đúng: {[...mmolParts, ...dissolvedParts].join(' · ') || '—'}
                              {st.pipetteSourceLabelVi ? ` (${st.pipetteSourceLabelVi})` : ''}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400">
                            Chọn dung dịch để hút (tối đa {PIPETTE_MAX_ML} mL). Sau đó chọn bình
                            thí nghiệm rồi bấm “Nhỏ … từ pipette vào bình này” trong panel của
                            bình, hoặc dùng pipette để nhỏ trực tiếp. Muốn hút dung dịch đã
                            phản ứng trong bình: kéo pipette lại gần miệng bình để hút.
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                ['hcl', 'HCl'],
                                ['h2so4', 'H₂SO₄'],
                                ['cuso4', 'CuSO₄'],
                                ['br2', 'Br₂'],
                                ['naoh', 'NaOH'],
                                ['agno3', 'AgNO₃'],
                              ] as const
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => fillFromBottle(key)}
                                className="py-1.5 rounded bg-sky-700/70 hover:bg-sky-600 text-white font-mono font-bold cursor-pointer"
                              >
                                Hút {label}
                              </button>
                            ))}
                          </div>
                          {ml > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  liquidLevelMl: 0,
                                  liquidSubstance: 'water',
                                  pipetteAcidMmol: 0,
                                  pipetteBaseMmol: 0,
                                  pipetteCuMmol: 0,
                                  pipetteBr2Mmol: 0,
                                  pipetteAgMmol: 0,
                                  pipetteHno3Mmol: 0,
                                  pipetteDissolvedMmol: {},
                                  pipetteSourceLabelVi: undefined,
                                })
                              }
                              className="w-full py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                            >
                              Đổ bỏ dung dịch trong pipette
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {selectedInstance.instanceState.vesselSolidType &&
                  selectedInstance.instanceState.vesselSolidType !== 'none' && (
                    <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                      {(() => {
                        const sType = selectedInstance.instanceState.vesselSolidType!;
                        const solidSpec = solidSpecFor(sType);
                        const rx = selectedInstance.instanceState.vesselGasReaction ?? 'none';
                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300">Chất rắn trong bình:</span>
                              <span className="font-mono font-semibold text-amber-300">
                                {solidSpec ? `${solidSpec.nameVi} (${(selectedInstance.instanceState.vesselSolidMassG ?? 0).toFixed(1)} g)` : sType}
                              </span>
                            </div>
                            {rx !== 'none' && TUBE_REACTIONS[rx] && (
                              <div className="text-[10px] text-emerald-300 font-mono">
                                Phản ứng: {TUBE_REACTIONS[rx].equation} ({TUBE_REACTIONS[rx].observations[0]})
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  vesselSolidType: 'none',
                                  vesselSolidMassG: 0,
                                  vesselSecondSolidType: 'none',
                                  vesselSecondSolidMassG: 0,
                                  vesselGasReaction: 'none',
                                  exothermicGlowUntilMs: undefined,
                                })
                              }
                              className="w-full py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-mono"
                            >
                              Xả bỏ chất rắn trong bình
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  )}

                {/* Thí nghiệm ống nghiệm — Thẻ kết quả, đun nóng, chạy nhanh, pipette */}
                {[
                  'beaker-250',
                  'beaker-bomex-100',
                  'graduated-cylinder',
                  'erlenmeyer-flask',
                  'thermal-heating-vessel',
                  'porcelain-dish',
                  'evaporating-porcelain-dish',
                  'overflow-can',
                  'distillation-flask',
                  'watch-glass-dish',
                ].includes(selectedAsset.geometry.proceduralArchetype) &&
                  (() => {
                    const st = selectedInstance.instanceState;
                    const heating = Boolean(st.vesselHeating);
                    const burnerLit = instances.some(
                      (i) =>
                        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
                          'alcohol-burner' && Boolean(i.instanceState.isHeating),
                    );
                    const filledPipette = instances.find(
                      (i) =>
                        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
                          'glass-dropper-pipette' &&
                        (i.instanceState.liquidLevelMl ?? 0) > 0.05,
                    );
                    const pipetteSub = filledPipette?.instanceState.liquidSubstance;
                    const pipetteMl = filledPipette?.instanceState.liquidLevelMl ?? 0;
                    const vesselCap =
                      selectedAsset.scientificProperties.capacity?.value ?? 100;
                    const washVessel = () =>
                      onUpdateInstanceState(selectedInstance.instanceId, {
                        vesselSolidType: 'none',
                        vesselSolidMassG: 0,
                        vesselSecondSolidType: 'none',
                        vesselSecondSolidMassG: 0,
                        vesselGasReaction: 'none',
                        reactionProgress: 0,
                        liquidLevelMl: 0,
                        baseLiquidLevelMl: 0,
                        liquidSubstance: 'water',
                        h2so4Concentrated: false,
                        exothermicGlowUntilMs: undefined,
                        vesselPrecipitate: 'none',
                        liquidReaction: 'none',
                        vesselHeating: false,
                        // Rửa sạch bình → xóa luôn số mol đã theo dõi (pH
                        // về nước cất).
                        phAcidMmol: 0,
                        phBaseMmol: 0,
                        phCuMmol: 0,
                        phBr2Mmol: 0,
                        phAgMmol: 0,
                        phHno3Mmol: 0,
                        // TÁI SỬ DỤNG: rửa sạch thì xóa luôn sổ chất tan,
                        // kết tủa, nhãn nguồn, cờ/lượng gốc đã công bố.
                        vesselDissolvedMmol: {},
                        vesselPrecipitateMassG: 0,
                        naohSourceLabelVi: undefined,
                        reactionProductsPublished: false,
                        vesselLastReactionId: undefined,
                        vesselLastReactionInputs: undefined,
                        vesselContents: undefined,
                        vesselCascadeHistory: [],
                        vesselReactionStatus: undefined,
                        vesselConditionHint: undefined,
                        vesselNoReactionReason: undefined,
                        vesselCascadeColorHex: null,
                        vesselCascadeGasFx: 'none',
                        vesselCascadeGasUntilMs: undefined,
                        feoh2CreatedAtMs: undefined,
                      });
                    // Bấm bài mẫu: CHỈ đặt đủ bộ dụng cụ của bài lên bàn
                    // (còn trống, dùng được thật) — KHÔNG đặt sẵn hóa chất,
                    // KHÔNG chạy sẵn phản ứng (quyết của Tran 13:00 +07
                    // ngày 2026-12-04). Học sinh tự làm bài từ đầu.
                    const runSample = (sample: (typeof SAMPLE_EXPERIMENTS)[number]) => {
                      placeSampleEquipmentOnBench(sample, (assetId) => onAddAssetToScene(assetId));
                    };
                    const dropFromPipette = () => {
                      if (!filledPipette || !pipetteSub) return;
                      const curMl = st.liquidLevelMl ?? 0;
                      const newMl = Number(Math.min(vesselCap, curMl + pipetteMl).toFixed(1));
                      const prevSub = st.liquidSubstance;
                      // TÁI SỬ DỤNG: dùng dung dịch HIỆU DỤNG để giải
                      // phản ứng lỏng–lỏng (không giải nhầm dung dịch đã
                      // hết acid/base — chỉ còn muối tan).
                      const prevSubForReaction = effectiveLiquidForReaction(
                        prevSub,
                        st,
                      );
                      const pipSubForReaction = effectiveLiquidForReaction(
                        pipetteSub,
                        filledPipette.instanceState,
                      );
                      const liqH2so4Conc =
                        pipSubForReaction === 'h2so4'
                          ? Boolean(filledPipette.instanceState.h2so4Concentrated)
                          : prevSubForReaction === 'h2so4'
                            ? Boolean(st.h2so4Concentrated)
                            : false;
                      const liqRx =
                        curMl > 0.2 && prevSub && prevSub !== 'water'
                          ? resolveLiquidReaction(prevSubForReaction, pipSubForReaction, {
                              h2so4Concentrated: liqH2so4Conc,
                            })
                          : 'none';
                      const nextH2so4Conc =
                        pipetteSub === 'h2so4'
                          ? Boolean(filledPipette.instanceState.h2so4Concentrated)
                          : st.liquidSubstance === 'h2so4'
                            ? Boolean(st.h2so4Concentrated)
                            : false;
                      const rx = resolveTubeReaction(
                        st.vesselSolidType ?? 'none',
                        st.vesselSecondSolidType ?? 'none',
                        pipetteSub,
                        newMl,
                        heating,
                        { h2so4Concentrated: nextH2so4Conc },
                      ).reaction;
                      // TÁI SỬ DỤNG (quy tắc vàng 1.2): dùng số mol THỰC
                      // TẾ pipette đang mang khi đã theo dõi (hút từ
                      // bình tái sử dụng); nếu không tính từ nồng độ lọ
                      // (HCl 1 mmol/mL, H₂SO₄ 2, NaOH 0,1, CuSO₄ 0,69,
                      // Br₂ 0,21, AgNO₃ 0,1). Chất tan trong pipette
                      // chuyển hết sang bình.
                      const pipSt = filledPipette.instanceState;
                      const tracked = pipetteHasTrackedMoles(pipSt);
                      const dropFallbackEq = {
                        ...pourEquivalents(pipetteSub, pipetteMl),
                        ag:
                          pipetteSub === 'agno3' ? 0.1 * pipetteMl : 0,
                      };
                      const dropEq = tracked
                        ? {
                            acid: pipSt.pipetteAcidMmol ?? 0,
                            base: pipSt.pipetteBaseMmol ?? 0,
                            cu: pipSt.pipetteCuMmol ?? 0,
                            br2: pipSt.pipetteBr2Mmol ?? 0,
                            ag: pipSt.pipetteAgMmol ?? 0,
                            // HNO₃ riêng pipette mang theo (R13).
                            hno3: pipSt.pipetteHno3Mmol ?? 0,
                          }
                        : {
                            ...dropFallbackEq,
                            hno3:
                              pipetteSub === 'hno3'
                                ? dropFallbackEq.acid
                                : 0,
                          };
                      const dropDissolved = tracked
                        ? (pipSt.pipetteDissolvedMmol ?? {})
                        : {};
                      // Trạng thái bình sau khi nhỏ (trước khi công bố
                      // sản phẩm lỏng–lỏng) — để publish* giải từ tổng
                      // số mol đã theo dõi.
                      const mergedState = {
                        ...st,
                        liquidLevelMl: newMl,
                        baseLiquidLevelMl: newMl,
                        // Khi có phản ứng lỏng–lỏng thì giữ danh tính
                        // dung dịch cũ (publish có thể đổi lại, VD: R13
                        // vừa đủ → 'hno3'); không thì nhận danh tính
                        // dung dịch vừa nhỏ vào.
                        liquidSubstance:
                          liqRx !== 'none'
                            ? (prevSub ?? pipetteSub)
                            : pipetteSub,
                        h2so4Concentrated: nextH2so4Conc,
                        vesselGasReaction: rx,
                        phAcidMmol: Number(
                          ((st.phAcidMmol ?? 0) + dropEq.acid).toFixed(3),
                        ),
                        phBaseMmol: Number(
                          ((st.phBaseMmol ?? 0) + dropEq.base).toFixed(3),
                        ),
                        phCuMmol: Number(
                          ((st.phCuMmol ?? 0) + dropEq.cu).toFixed(3),
                        ),
                        phBr2Mmol: Number(
                          ((st.phBr2Mmol ?? 0) + dropEq.br2).toFixed(3),
                        ),
                        phAgMmol: Number(
                          ((st.phAgMmol ?? 0) + dropEq.ag).toFixed(3),
                        ),
                        // HNO₃ riêng cộng theo (tách khỏi HCl — lỗi biên R13).
                        phHno3Mmol: Number(
                          ((st.phHno3Mmol ?? 0) + dropEq.hno3).toFixed(3),
                        ),
                        vesselDissolvedMmol: mergeDissolvedMmol(
                          st.vesselDissolvedMmol,
                          dropDissolved,
                        ),
                        reactionProgress:
                          rx !== 'none' && st.vesselGasReaction !== rx
                            ? 0
                            : (st.reactionProgress ?? 0),
                        liquidReaction: liqRx,
                        vesselPrecipitate:
                          liqRx !== 'none'
                            ? LIQUID_REACTIONS[liqRx].precipitate
                            : rx === 'naoh-cuso4' || rx === 'naoh-cuno32'
                              ? ('cuoh2' as const)
                              : rx === 'naoh-agno3'
                                ? ('ag2o' as const)
                                : rx === 'naoh-feno32'
                                  ? ('feoh2' as const)
                                  : rx === 'naoh-feno33' || rx === 'naoh-fecl3'
                                    ? ('feoh3' as const)
                                    : rx === 'naoh-znno32'
                                      ? ('znoh2' as const)
                                      : rx === 'caco3-h2so4'
                                        ? ('caso4' as const)
                                        : (st.vesselPrecipitate ?? 'none'),
                        ...(pipetteSub === 'naoh' && pipSt.pipetteSourceLabelVi
                          ? {
                              naohSourceLabelVi:
                                pipSt.pipetteSourceLabelVi,
                            }
                          : {}),
                        ...(rx !== 'none' &&
                        rx !== (st.vesselGasReaction ?? 'none')
                          ? {
                              reactionProductsPublished: false,
                              vesselLastReactionId: undefined,
                              vesselLastReactionInputs: undefined,
                            }
                          : {}),
                      };
                      // TÁI SỬ DỤNG — công bố sản phẩm lỏng–lỏng ngay khi
                      // nhỏ (R20/R21: kết tủa Fe(OH)₃ + khối lượng, chất
                      // tan, số dư ph*Mmol).
                      const published =
                        liqRx !== 'none'
                          ? publishLiquidReactionProducts(mergedState)
                          : null;
                      const postDropMerged = {
                        ...mergedState,
                        ...(published ?? {}),
                      };
                      const cascadePatch = applyAddedLiquidToVesselPatch(
                        st,
                        postDropMerged,
                        {
                          srcSub: pipetteSub,
                          pourAmountMl: pipetteMl,
                          pouredEq: dropEq,
                          pouredDissolved: dropDissolved,
                          h2so4Concentrated: liqH2so4Conc,
                          nextReaction: rx,
                          nextLiquidReaction: liqRx,
                        },
                      );
                      const lastToxic = cascadePatch.vesselCascadeHistory?.find((s) => s.toxicGas)?.toxicGas;
                      if (lastToxic) {
                        showGasWarning(
                          lastToxic === 'SO2'
                            ? 'Khí SO₂ mùi hắc rất độc — tránh hít phải, mở cửa thông gió.'
                            : lastToxic === 'H2S'
                              ? 'Khí H₂S mùi trứng thối rất độc — tránh hít phải, mở cửa thông gió.'
                              : 'Khí NO / NO₂ màu nâu đỏ rất độc — tránh hít phải, mở cửa thông gió.',
                        );
                      }
                      onUpdateInstanceState(selectedInstance.instanceId, {
                        ...postDropMerged,
                        ...cascadePatch,
                      });
                      onUpdateInstanceState(filledPipette.instanceId, {
                        liquidLevelMl: 0,
                        pipetteAcidMmol: 0,
                        pipetteBaseMmol: 0,
                        pipetteCuMmol: 0,
                        pipetteBr2Mmol: 0,
                        pipetteAgMmol: 0,
                        pipetteHno3Mmol: 0,
                        pipetteDissolvedMmol: {},
                        pipetteSourceLabelVi: undefined,
                      });
                    };
                    return (
                      <div className="space-y-2 pt-1">
                        {/* Đợt sửa 3.7, LỖI 4: neo để bước "4 Kết quả" /
                            nút "Xem thẻ kết quả" cuộn thẳng tới thẻ. */}
                        <div id="reaction-result-card">
                          <ReactionResultCard
                            instance={selectedInstance}
                            vesselName={selectedAsset.name.vi}
                            onWash={washVessel}
                          />
                        </div>
                        {/* TÁI SỬ DỤNG (mục 1.4): thành phần còn trong
                            bình + gợi ý dùng tiếp cho phản ứng nào. */}
                        <VesselCompositionCard
                          state={st}
                          vesselName={selectedAsset.name.vi}
                        />
                        <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="font-semibold text-slate-200">
                            🧪 Ống nghiệm mục tiêu — {selectedAsset.name.vi}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Bình đang chọn là ống nghiệm mục tiêu. Cho chất rắn bằng muỗng,
                            nhỏ dung dịch bằng pipette hoặc kéo lọ lại gần để rót.
                            {heating
                              ? ' Đang đun trên đèn cồn (kẹp gỗ giữ nghiêng 45°).'
                              : ''}
                          </div>
                          {st.liquidSubstance === 'h2so4' && (st.liquidLevelMl ?? 0) > 0.2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextConc = !Boolean(st.h2so4Concentrated);
                                const nextRx = resolveTubeReaction(
                                  st.vesselSolidType ?? 'none',
                                  st.vesselSecondSolidType ?? 'none',
                                  st.liquidSubstance,
                                  st.liquidLevelMl ?? 0,
                                  heating,
                                  { h2so4Concentrated: nextConc },
                                ).reaction;
                                const canTriggerAgSo4 =
                                  nextConc &&
                                  (st.liquidReaction ?? 'none') === 'none' &&
                                  (st.phAgMmol ?? 0) > 0.01 &&
                                  (st.phAcidMmol ?? 0) > 0.01;
                                const nextLiqRx = canTriggerAgSo4
                                  ? resolveLiquidReaction('agno3', 'h2so4', {
                                      h2so4Concentrated: true,
                                    })
                                  : (st.liquidReaction ?? 'none');
                                const merged = {
                                  ...st,
                                  h2so4Concentrated: nextConc,
                                  vesselGasReaction: nextRx,
                                  liquidReaction: nextLiqRx,
                                };
                                const published =
                                  canTriggerAgSo4 && nextLiqRx === 'agno3-h2so4-conc'
                                    ? publishLiquidReactionProducts(merged)
                                    : null;
                                const concContents = syncVesselContentsFromLegacyState({
                                  ...st,
                                  h2so4Concentrated: nextConc,
                                });
                                concContents.h2so4Concentrated = nextConc;
                                const concCascadePatch =
                                  nextRx === 'none' && (!canTriggerAgSo4 || nextLiqRx === 'none')
                                    ? cascadeResultToLegacyPatch(
                                        runVesselCascade(concContents, {
                                          heated: heating,
                                          triggerLabel: nextConc ? 'Chuyển H₂SO₄ đặc' : 'Chuyển H₂SO₄ loãng',
                                        }),
                                      )
                                    : { vesselContents: concContents };
                                onUpdateInstanceState(selectedInstance.instanceId, {
                                  ...concCascadePatch,
                                  h2so4Concentrated: nextConc,
                                  vesselGasReaction: nextRx,
                                  ...(canTriggerAgSo4 && nextLiqRx !== 'none'
                                    ? {
                                        liquidReaction: nextLiqRx,
                                        vesselPrecipitate:
                                          LIQUID_REACTIONS[nextLiqRx]?.precipitate ??
                                          st.vesselPrecipitate,
                                        ...(published ?? {}),
                                      }
                                    : {}),
                                  ...(nextRx !== 'none' && nextRx !== (st.vesselGasReaction ?? 'none')
                                    ? {
                                        reactionProgress: 0,
                                        reactionProductsPublished: false,
                                        vesselLastReactionId: undefined,
                                        vesselLastReactionInputs: undefined,
                                        vesselReactionStatus: 'reacted' as const,
                                        vesselConditionHint: undefined,
                                        vesselNoReactionReason: undefined,
                                      }
                                    : {}),
                                });
                              }}
                              className={`w-full py-1.5 text-[11px] font-bold rounded cursor-pointer border ${
                                st.h2so4Concentrated
                                  ? 'bg-orange-500/25 border-orange-400 text-orange-100'
                                  : 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                              }`}
                            >
                              {st.h2so4Concentrated
                                ? '⚗️ H₂SO₄: Đang chọn ĐẶC (98%) — Chuyển sang Loãng (1 M)'
                                : '⚗️ H₂SO₄: Đang chọn LOÃNG (1 M) — Chuyển sang Đặc (98%)'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateInstanceState(selectedInstance.instanceId, {
                                vesselHeating: !heating,
                              })
                            }
                            className={`w-full py-1.5 text-[11px] font-bold rounded cursor-pointer ${
                              heating
                                ? 'bg-orange-500 text-slate-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-orange-200'
                            }`}
                          >
                            {heating
                              ? '⬇️ Hạ ống nghiệm xuống khỏi đèn cồn'
                              : '🔥 Đưa ống nghiệm lên đèn cồn'}
                          </button>
                          {!burnerLit && !heating && (
                            <div className="text-[10px] text-amber-300">
                              Lưu ý: chưa có đèn cồn đang cháy. Hãy bật đèn cồn trước khi đun
                              (nhấp vào đèn cồn để châm lửa).
                            </div>
                          )}
                          {filledPipette && pipetteSub ? (
                            <button
                              type="button"
                              onClick={dropFromPipette}
                              className="w-full py-1.5 text-[11px] font-bold rounded bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                            >
                              💧 Nhỏ {pipetteMl.toFixed(0)} ml{' '}
                              {pipetteSub.toUpperCase()} từ pipette vào bình này
                            </button>
                          ) : (
                            <div className="text-[10px] text-slate-400">
                              Pipette đang trống. Chọn ống hút nhỏ giọt trên bàn rồi bấm
                              “Hút dung dịch” để hút HCl / H₂SO₄ / CuSO₄ / Br₂.
                            </div>
                          )}
                        </div>
                        <div className="p-2 rounded bg-slate-900/70 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="font-semibold text-slate-200">
                            ⚡ Chạy nhanh thí nghiệm mẫu (9 phản ứng)
                          </div>
                          <div className="grid grid-cols-1 gap-1">
                            {SAMPLE_EXPERIMENTS.map((sample) => (
                              <button
                                key={sample.index}
                                type="button"
                                onClick={() => runSample(sample)}
                                className="w-full text-left px-2 py-1.5 rounded bg-emerald-900/50 hover:bg-emerald-800/60 border border-emerald-500/30 text-emerald-100 font-mono cursor-pointer"
                              >
                                {sample.index}. {sample.title}
                                {sample.heated ? ' (cần đèn cồn đang cháy)' : ''}
                              </button>
                            ))}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Chỉ đặt dụng cụ — không đặt sẵn hóa chất, không chạy sẵn
                            phản ứng. Mẫu Zn + S cần đun bằng đèn cồn.
                          </div>
                        </div>
                      </div>
                    );
                  })()}
              </div>
            )}

            {/* Capabilities List */}
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Danh sách Capability đã đăng ký (Lớp 3)
              </div>
              <div className="space-y-1.5">
                {selectedAsset.capabilities.map((cap) => {
                  const badge = BehaviorRegistry.getCapabilityBadgeMeta(cap.state);
                  return (
                    <div
                      key={cap.id}
                      className="p-2 rounded bg-[#090D16] border border-slate-800/80 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-200">
                          {BehaviorRegistry.describeCapabilityName(cap.id)}
                        </span>
                        <span className={`text-[11px] font-mono ${badge.toneClass}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        id: {cap.id} · module: {cap.behaviorModuleId || 'core'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: NGUỒN GỐC & PHIÊN BẢN */}
        {activeTab === 'provenance' && (
          <div className="space-y-3">
            {/* Multi-dimensional SemVer Table */}
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-200">
                Quản lý Phiên bản Độc lập (SemVer)
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div className="p-1.5 rounded bg-[#090D16] border border-slate-800/80">
                  <span className="text-slate-500 block">assetVersion</span>
                  <span className="font-mono text-cyan-300 font-semibold">
                    {selectedAsset.assetVersion}
                  </span>
                </div>
                <div className="p-1.5 rounded bg-[#090D16] border border-slate-800/80">
                  <span className="text-slate-500 block">modelFileVersion</span>
                  <span className="font-mono text-slate-200">
                    {selectedAsset.geometry.modelFileVersion}
                  </span>
                </div>
                <div className="p-1.5 rounded bg-[#090D16] border border-slate-800/80">
                  <span className="text-slate-500 block">manifestSchemaVersion</span>
                  <span className="font-mono text-slate-200">
                    {selectedAsset.manifestSchemaVersion}
                  </span>
                </div>
                <div className="p-1.5 rounded bg-[#090D16] border border-slate-800/80">
                  <span className="text-slate-500 block">moduleApiVersion</span>
                  <span className="font-mono text-slate-200">
                    {selectedAsset.moduleApiVersion}
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Independent Verification Statuses */}
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Ba lớp Kiểm chứng Độc lập
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">1. Trạng thái xuất bản tài sản:</span>
                  <span className="font-mono text-emerald-400 uppercase">
                    {selectedAsset.validation.assetReviewStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">2. Kiểm chứng hình học 3D:</span>
                  {renderVerificationStatusLine(selectedAsset.validation.geometryStatus)}
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">3. Kiểm chứng đo lường khoa học:</span>
                  {renderVerificationStatusLine(selectedAsset.validation.metrologyStatus)}
                </div>
              </div>
              {selectedAsset.validation.reviewerNotes && (
                <p className="text-[11px] text-slate-300 bg-[#090D16] p-2 rounded border border-slate-800">
                  {selectedAsset.validation.reviewerNotes}
                </p>
              )}
            </div>

            {/* Provenance & License */}
            <div className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 space-y-1.5 text-[11px]">
              <div className="text-xs font-semibold text-slate-200">
                Nguồn gốc & Bản quyền
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Tác giả / Nhóm tạo:</span>
                <span className="text-slate-200 font-medium">
                  {selectedAsset.provenance.createdBy}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Đơn vị:</span>
                <span className="text-slate-200">{selectedAsset.provenance.organization}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/70">
                <span className="text-slate-400">Giấy phép:</span>
                <span className="font-mono text-cyan-300">
                  {selectedAsset.provenance.license}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Cập nhật lần cuối:</span>
                <span className="font-mono text-slate-300">
                  {selectedAsset.provenance.updatedAt}
                </span>
              </div>
            </div>

            {/* Raw Manifest JSON Preview Toggle */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowRawManifest((v) => !v)}
                className="w-full py-1.5 px-3 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded text-xs text-slate-200 flex items-center justify-center gap-1.5"
              >
                <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  {showRawManifest ? 'Ẩn Manifest JSON' : 'Xem hợp đồng Manifest JSON'}
                </span>
              </button>
              {showRawManifest && (
                <pre className="mt-2 p-2.5 rounded bg-[#090D16] border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto max-h-60">
                  {JSON.stringify(selectedAsset, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
