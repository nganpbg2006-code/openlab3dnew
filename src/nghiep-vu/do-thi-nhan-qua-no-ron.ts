/**
 * OPENLAB 3D — CAUSAL EGO-GRAPH & CONTINUOUS TRAVERSAL ENGINE
 *
 * Động cơ phân tích đồ thị nhân quả xoay quanh thiết bị trọng tâm (Focal Device):
 * - Chỉ mục O(1) theo assetId, slug và proceduralArchetype (0 lần duyệt O(N) trong render loop).
 * - Phân tách rõ: Nguyên nhân / Đầu vào (cause), Kết quả / Tác động (effect), Tương tác hai chiều (bidirectional).
 * - Dự phòng thông minh theo nhóm/môn học để MỌI thiết bị trong danh mục khi nhấp đúp đều có liên kết nhân quả hợp lệ.
 * - Hỗ trợ duyệt chuỗi liên kết liên tục (nhấp thiết bị kế tiếp -> chuyển trọng tâm -> ghi chuỗi breadcrumb).
 */

import {
  EXPERIMENT_MACRO_CLUSTERS,
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  resolveNodeContextFormulas,
  type DeviceCategory,
  type ExperimentMacroCluster,
  type NeuralDeviceNode,
  type NeuralSynapseEdge,
  type SynapseKind,
} from './mang-no-ron';
import type { AssetDefinition, SceneInstance } from './kieu-du-lieu';

export type CausalNetworkDisplayMode = 'in-space' | 'network-canvas';

export type CausalDirection = 'cause' | 'effect' | 'bidirectional';

export interface CausalNeighborLink {
  neighbor: NeuralDeviceNode;
  direction: CausalDirection;
  primaryEdge: NeuralSynapseEdge;
  allEdges: NeuralSynapseEdge[];
  synapseType: SynapseKind;
  synapseLabelVi: string;
  synapseColor: string;
  causalSummaryVi: string;
  expertRuleVi: string;
  experimentContext: string;
  isOnBench: boolean;
  benchInstanceId?: string;
  /** Số liên kết sâu hơn mà thiết bị này sẽ mở ra khi nhấp tiếp vào nó */
  nextHopCount: number;
}

export interface CausalEgoGraph {
  focalNode: NeuralDeviceNode;
  focalBenchInstanceId?: string;
  isFocalOnBench: boolean;
  causes: CausalNeighborLink[];
  effects: CausalNeighborLink[];
  bidirectional: CausalNeighborLink[];
  allLinks: CausalNeighborLink[];
  relatedExperiments: ExperimentMacroCluster[];
  contextFormulas: Array<{ experimentTitle: string; formula: string }>;
}

export const CAUSAL_SYNAPSE_STYLE: Record<
  SynapseKind,
  { labelVi: string; expertVi: string; color: string; dashed?: boolean }
> = {
  mechanical_support: { labelVi: 'Đặt đỡ trực tiếp', expertVi: 'Đỡ tải cơ học', color: '#ef4444' },
  mechanical_clamp: { labelVi: 'Kẹp đo chính xác', expertVi: 'Kẹp ôm khít', color: '#f97316' },
  mechanical_hook: { labelVi: 'Móc treo lực kế', expertVi: 'Móc treo đàn hồi', color: '#fb923c', dashed: true },
  mechanical_rail: { labelVi: 'Trượt trên ray', expertVi: 'Ray trượt 1D', color: '#eab308' },
  optical_carrier: { labelVi: 'Gá trên đế quang', expertVi: 'Đế mang quang', color: '#a78bfa' },
  optical_alignment: { labelVi: 'Chiếu tia đồng trục', expertVi: 'Đồng trục quang học', color: '#c084fc', dashed: true },
  optical_refraction: { labelVi: 'Khúc xạ / Tán sắc', expertVi: 'Khúc xạ & Tán sắc', color: '#e879f9', dashed: true },
  electrical_terminal: { labelVi: 'Nối dây mạch điện', expertVi: 'Cọc cắm điện 4mm', color: '#10b981' },
  electrical_interlock: { labelVi: 'Đóng ngắt liên động', expertVi: 'Liên động nguồn điện', color: '#06b6d4', dashed: true },
  fluid_spout: { labelVi: 'Rót / Xả chất lỏng', expertVi: 'Mỏ rót / Vòi xả', color: '#3b82f6' },
  fluid_receptacle: { labelVi: 'Hứng chất lỏng', expertVi: 'Miệng hứng lưu chất', color: '#60a5fa', dashed: true },
  submersion: { labelVi: 'Thả chìm chiếm chỗ', expertVi: 'Chiếm chỗ thể tích', color: '#14b8a6', dashed: true },
  buoyancy_force: { labelVi: 'Lực đẩy Archimedes', expertVi: 'Lực đẩy Archimedes', color: '#2dd4bf', dashed: true },
  electromagnetic_induction: { labelVi: 'Cảm ứng điện từ', expertVi: 'Cảm ứng Faraday', color: '#facc15', dashed: true },
  thermal_exchange: { labelVi: 'Truyền nhiệt đun nóng', expertVi: 'Truyền nhiệt đối lưu', color: '#f43f5e', dashed: true },
  microscopy_dock: { labelVi: 'Đặt mẫu soi hiển vi', expertVi: 'Gá vi thể hiển vi', color: '#4ade80' },
};

export const CAUSAL_DIRECTION_META: Record<
  CausalDirection,
  { labelVi: string; shortVi: string; colorHex: string; threeHex: number }
> = {
  cause: {
    labelVi: 'Phụ thuộc / Chạy vào',
    shortVi: 'Phụ thuộc',
    colorHex: '#0ea5e9',
    threeHex: 0x0ea5e9,
  },
  effect: {
    labelVi: 'Đo được / Chạy ra',
    shortVi: 'Đo / Tác động ra',
    colorHex: '#a855f7',
    threeHex: 0xa855f7,
  },
  bidirectional: {
    labelVi: 'Tương tác hai chiều',
    shortVi: 'Hai chiều',
    colorHex: '#10b981',
    threeHex: 0x10b981,
  },
};

/**
 * Danh sách các dụng cụ đo lường, cảm biến, quan sát & chỉ thị trong phòng thí nghiệm.
 * Quy luật dòng chảy hạt nơ-ron:
 * - Thiết bị ĐO ĐƯỢC / TÁC ĐỘNG RA cái khác -> hạt & mũi tên CHẠY RA màu TÍM (#a855f7).
 * - Thiết bị PHỤ THUỘC vào cái khác (được đo, cần nguồn, giá đỡ, lưu chất...) -> hạt & mũi tên CHẠY VÀO màu XANH (#0ea5e9) từ cái khác chạy vào.
 */
const MEASURING_DEVICE_IDS = new Set<string>([
  'electronic-balance',
  'roberval-balance',
  'spring-dynamometer-stb-1n',
  'spring-dynamometer-stb-2-5n',
  'spring-dynamometer-stb-5n',
  'graduated-cylinder',
  'thermometer',
  'stopwatch',
  'dc-ammeter',
  'dc-voltmeter',
  'galvanometer',
  'compass-needle-stand',
  'magnetic-spectrum-bar',
  'acoustic-oscilloscope',
  'microscope',
  'ph-paper-strip',
  'litmus-paper-booklet-blue',
  'litmus-paper-booklet-red',
]);

const DYNAMOMETER_IDS = new Set<string>([
  'spring-dynamometer-stb-1n',
  'spring-dynamometer-stb-2-5n',
  'spring-dynamometer-stb-5n',
]);

const BALANCE_IDS = new Set<string>(['electronic-balance', 'roberval-balance']);

export interface NeuralEdgeFlowSemantics {
  /** Thiết bị chủ động (đo được hoặc cấp/tác động lên thiết bị kia) */
  actingId: string;
  /** Thiết bị phụ thuộc (được đo hoặc cần nhận từ thiết bị kia) */
  dependentId: string;
  /** True nếu đây là quan hệ đo đạc / quan sát / chỉ thị */
  isMeasurement: boolean;
}

export type FocalEdgeFlowRole = 'measure_out' | 'depend_in';

export interface FocalEdgeFlowVisual {
  role: FocalEdgeFlowRole;
  /** Màu dòng chảy chuẩn: Tím (#a855f7) chạy ra; Xanh (#0ea5e9) chạy vào */
  colorHex: string;
  threeHex: number;
  /** Node xuất phát của mũi tên và dòng hạt */
  flowFromId: string;
  /** Node đích của mũi tên và dòng hạt */
  flowToId: string;
  isMeasurement: boolean;
  labelVi: string;
}

/**
 * Phân tích cặp vai trò Chủ động (đo/tác động) ↔ Phụ thuộc (được đo/cần nguồn) cho mọi cạnh synapse.
 */
export function resolveEdgeFlowSemantics(
  edge: Pick<NeuralSynapseEdge, 'source' | 'target' | 'type'>,
): NeuralEdgeFlowSemantics {
  const { source, target } = edge;

  // 1. Các trường hợp dụng cụ đo PHỤ THUỘC vào giá đỡ, nguồn nước, cáp nối hoặc tập giấy gốc
  if (DYNAMOMETER_IDS.has(source) && target === 'spring-dynamometer-stb-stand') {
    return { actingId: target, dependentId: source, isMeasurement: false };
  }
  if (DYNAMOMETER_IDS.has(target) && source === 'spring-dynamometer-stb-stand') {
    return { actingId: source, dependentId: target, isMeasurement: false };
  }
  if (source === 'water-dispenser' && target === 'graduated-cylinder') {
    return { actingId: source, dependentId: target, isMeasurement: false };
  }
  if (source === 'graduated-cylinder' && BALANCE_IDS.has(target)) {
    return { actingId: target, dependentId: source, isMeasurement: true };
  }
  if (source === 'acoustic-bnc-cable' && target === 'acoustic-oscilloscope') {
    return { actingId: source, dependentId: target, isMeasurement: false };
  }
  if (source === 'ph-paper-booklet' && target === 'ph-paper-strip') {
    return { actingId: source, dependentId: target, isMeasurement: false };
  }

  // 2. Các trường hợp vật đặt lên giá đỡ / kiềng đun / nguồn nhiệt -> vật phụ thuộc vào giá đỡ / đèn cồn
  if (target === 'tripod-wire-gauze' && source !== 'alcohol-lamp') {
    return { actingId: target, dependentId: source, isMeasurement: false };
  }
  if (target === 'alcohol-lamp') {
    return { actingId: target, dependentId: source, isMeasurement: false };
  }
  if (target === 'acoustic-mic-stand' || target === 'acoustic-resonance-box') {
    return { actingId: target, dependentId: source, isMeasurement: false };
  }

  // 3. Dụng cụ đo lường / cảm biến / quan sát luôn là bên CHỦ ĐỘNG (đo được thiết bị kia)
  if (MEASURING_DEVICE_IDS.has(target) && !MEASURING_DEVICE_IDS.has(source)) {
    return { actingId: target, dependentId: source, isMeasurement: true };
  }
  if (MEASURING_DEVICE_IDS.has(source) && !MEASURING_DEVICE_IDS.has(target)) {
    return { actingId: source, dependentId: target, isMeasurement: true };
  }
  if (MEASURING_DEVICE_IDS.has(target) && BALANCE_IDS.has(target)) {
    return { actingId: target, dependentId: source, isMeasurement: true };
  }

  // 4. Mặc định theo chiều nguồn cấp / tác nhân nhân quả (source tác động/cấp -> target phụ thuộc)
  return { actingId: source, dependentId: target, isMeasurement: false };
}

/**
 * Quy luật hiển thị dòng hạt & màu sắc theo góc nhìn của thiết bị trọng tâm (focalNodeId):
 * - Thiết bị trọng tâm ĐO ĐƯỢC / TÁC ĐỘNG RA cái khác -> màu TÍM (#a855f7), dòng hạt & mũi tên CHẠY RA (focal -> neighbor).
 * - Thiết bị trọng tâm PHỤ THUỘC cái khác -> màu XANH (#0ea5e9), dòng hạt & mũi tên CHẠY VÀO (neighbor -> focal).
 */
export function resolveFocalEdgeFlow(
  edge: Pick<NeuralSynapseEdge, 'source' | 'target' | 'type'>,
  focalNodeId: string,
): FocalEdgeFlowVisual {
  const sem = resolveEdgeFlowSemantics(edge);
  if (focalNodeId === sem.actingId) {
    return {
      role: 'measure_out',
      colorHex: '#a855f7',
      threeHex: 0xa855f7,
      flowFromId: sem.actingId,
      flowToId: sem.dependentId,
      isMeasurement: sem.isMeasurement,
      labelVi: sem.isMeasurement
        ? 'Đo được thiết bị này (Tím · Chạy ra)'
        : 'Tác động / Cấp cho thiết bị này (Tím · Chạy ra)',
    };
  }
  return {
    role: 'depend_in',
    colorHex: '#0ea5e9',
    threeHex: 0x0ea5e9,
    flowFromId: sem.actingId,
    flowToId: sem.dependentId,
    isMeasurement: sem.isMeasurement,
    labelVi: sem.isMeasurement
      ? 'Phụ thuộc / Được đo bởi thiết bị này (Xanh · Chạy vào)'
      : 'Phụ thuộc / Nhận từ thiết bị này (Xanh · Chạy vào)',
  };
}

// Chỉ mục O(1) khởi tạo một lần duy nhất ở module scope
const NODE_BY_ID = new Map<string, NeuralDeviceNode>();
const NODE_BY_ASSET_ID = new Map<string, NeuralDeviceNode>();
const OUTGOING_BY_ID = new Map<string, NeuralSynapseEdge[]>();
const INCOMING_BY_ID = new Map<string, NeuralSynapseEdge[]>();
const DEGREE_BY_ID = new Map<string, number>();
const EXPERIMENTS_BY_NODE_ID = new Map<string, ExperimentMacroCluster[]>();

for (const node of NEURAL_DEVICE_NODES) {
  NODE_BY_ID.set(node.id, node);
  NODE_BY_ASSET_ID.set(node.assetId, node);
  OUTGOING_BY_ID.set(node.id, []);
  INCOMING_BY_ID.set(node.id, []);
  DEGREE_BY_ID.set(node.id, 0);
  EXPERIMENTS_BY_NODE_ID.set(node.id, []);
}

for (const edge of NEURAL_SYNAPSE_EDGES) {
  const outList = OUTGOING_BY_ID.get(edge.source);
  if (outList) outList.push(edge);
  const inList = INCOMING_BY_ID.get(edge.target);
  if (inList) inList.push(edge);
}

for (const node of NEURAL_DEVICE_NODES) {
  const neighbors = new Set<string>();
  for (const e of OUTGOING_BY_ID.get(node.id) ?? []) {
    if (e.target !== node.id) neighbors.add(e.target);
  }
  for (const e of INCOMING_BY_ID.get(node.id) ?? []) {
    if (e.source !== node.id) neighbors.add(e.source);
  }
  DEGREE_BY_ID.set(node.id, neighbors.size);
}

for (const cluster of EXPERIMENT_MACRO_CLUSTERS) {
  for (const devId of cluster.deviceIds) {
    const list = EXPERIMENTS_BY_NODE_ID.get(devId);
    if (list) list.push(cluster);
  }
}

/** Rút gọn câu diễn giải nhân quả để hiển thị sắc nét ngay trên nhãn không gian */
export function shortenCausalText(text: string): string {
  if (!text) return 'Tương tác thí nghiệm trực tiếp';
  return text
    .replace(/^Thả\s+/i, 'Thả ')
    .replace(/^Nhẹ nhàng\s+/i, '')
    .replace(/nhé các em!?/gi, '')
    .replace(/\s*->\s*/g, ' → ')
    .trim();
}

function mapAssetCategoryToNeuralCategory(asset: AssetDefinition): DeviceCategory {
  const arch = asset.geometry.proceduralArchetype;
  if (arch.startsWith('dc-') || arch.includes('magnet') || arch.includes('coil')) return 'G07_ELECTRICITY';
  if (arch.startsWith('laser-') || arch.startsWith('optic-')) return 'G06_OPTICS';
  if (arch.includes('microscope') || asset.subject === 'biology') return 'G09_BIOLOGY';
  if (arch.includes('balance') || arch.includes('dynamometer') || arch.includes('weight')) return 'G02_MASS_FORCE';
  if (arch.includes('beaker') || arch.includes('cylinder') || arch.includes('flask')) return 'G04_VOLUMETRIC';
  if (arch.includes('thermometer') || arch.includes('stopwatch') || arch.includes('timer')) return 'G03_TIME_TEMP';
  if (asset.subject === 'chemistry') return 'G05_CHEM_HEATING';
  return 'G08_MECHANICS';
}

/**
 * Tra cứu chính xác một NeuralDeviceNode từ assetId, slug hoặc AssetDefinition.
 * Nếu thiết bị mới (chưa có trong NEURAL_DEVICE_NODES) -> tổng hợp node tương ứng theo ngữ cảnh
 * để không bao giờ trả về màn hình rỗng khi người dùng nhấp đúp chuột.
 */
export function resolveNeuralNode(
  keyOrAssetId: string,
  asset?: AssetDefinition,
): NeuralDeviceNode | null {
  const direct = NODE_BY_ID.get(keyOrAssetId) ?? NODE_BY_ASSET_ID.get(keyOrAssetId);
  if (direct) return direct;

  if (asset) {
    const byAssetId = NODE_BY_ASSET_ID.get(asset.assetId);
    if (byAssetId) return byAssetId;
    const byArch = NODE_BY_ID.get(asset.geometry.proceduralArchetype);
    if (byArch) return byArch;

    const category = mapAssetCategoryToNeuralCategory(asset);
    const subj =
      asset.subject === 'physics' || asset.subject === 'chemistry' || asset.subject === 'biology'
        ? asset.subject
        : 'general';
    return {
      id: asset.geometry.proceduralArchetype || asset.assetId,
      assetId: asset.assetId,
      nameVi: asset.name.vi,
      nameStudent: asset.name.vi,
      shortKeyword:
        asset.name.vi.length > 16 ? `${asset.name.vi.slice(0, 15)}…` : asset.name.vi,
      nameEn: asset.name.en,
      category,
      subject: subj,
      grades: ['grade8'],
      ports: [],
      studentPorts: ['Vùng tương tác chính'],
      description: asset.summary || 'Thiết bị thí nghiệm tương tác trong phòng Lab 3D.',
      studentTip:
        asset.summary ||
        'Kết hợp thiết bị này với các dụng cụ đo và nguồn cấp tương thích.',
      glyphIcon: subj === 'chemistry' ? '⚗️' : subj === 'biology' ? '🔬' : '⚙️',
    };
  }

  return null;
}

/**
 * Xây dựng Đồ thị Nhân quả Trọng tâm (Causal Ego-Graph) cho thiết bị đang chọn,
 * đồng bộ trạng thái thiết bị nào đang có sẵn trên bàn 3D thực tế.
 */
export function buildCausalEgoGraph(
  focalKeyOrAssetId: string,
  sceneInstances: readonly SceneInstance[],
  assetsMap?: ReadonlyMap<string, AssetDefinition>,
  focalAssetOverride?: AssetDefinition,
): CausalEgoGraph | null {
  const assetHint = focalAssetOverride ?? assetsMap?.get(focalKeyOrAssetId);
  const focalNode = resolveNeuralNode(focalKeyOrAssetId, assetHint);
  if (!focalNode) return null;

  // Bản đồ các thiết bị đang hiện hữu trên bàn thí nghiệm 3D (theo assetId & archetype slug)
  const benchByAssetId = new Map<string, string>();
  const benchBySlug = new Map<string, string>();
  for (let i = 0; i < sceneInstances.length; i++) {
    const inst = sceneInstances[i];
    if (!inst.visible) continue;
    if (!benchByAssetId.has(inst.assetId)) {
      benchByAssetId.set(inst.assetId, inst.instanceId);
    }
    const instAsset = assetsMap?.get(inst.assetId);
    const slug = instAsset?.geometry.proceduralArchetype;
    if (slug && !benchBySlug.has(slug)) {
      benchBySlug.set(slug, inst.instanceId);
    }
  }

  const focalBenchInstanceId =
    benchByAssetId.get(focalNode.assetId) ?? benchBySlug.get(focalNode.id);

  // Gom toàn bộ cạnh đi vào (cause) & đi ra (effect) của focalNode theo từng neighborId
  const incomingEdges = INCOMING_BY_ID.get(focalNode.id) ?? [];
  const outgoingEdges = OUTGOING_BY_ID.get(focalNode.id) ?? [];

  const grouped = new Map<
    string,
    { incoming: NeuralSynapseEdge[]; outgoing: NeuralSynapseEdge[] }
  >();

  for (let i = 0; i < incomingEdges.length; i++) {
    const edge = incomingEdges[i];
    if (edge.source === focalNode.id) continue;
    let bucket = grouped.get(edge.source);
    if (!bucket) {
      bucket = { incoming: [], outgoing: [] };
      grouped.set(edge.source, bucket);
    }
    bucket.incoming.push(edge);
  }

  for (let i = 0; i < outgoingEdges.length; i++) {
    const edge = outgoingEdges[i];
    if (edge.target === focalNode.id) continue;
    let bucket = grouped.get(edge.target);
    if (!bucket) {
      bucket = { incoming: [], outgoing: [] };
      grouped.set(edge.target, bucket);
    }
    bucket.outgoing.push(edge);
  }

  // Nếu thiết bị là node tổng hợp chưa có cạnh tường minh -> gợi ý tối đa 6 thiết bị liên kết cùng nhóm/môn học
  if (grouped.size === 0) {
    const fallbackPeers = NEURAL_DEVICE_NODES.filter(
      (n) => n.id !== focalNode.id && (n.category === focalNode.category || n.subject === focalNode.subject),
    )
      .sort((a, b) => (DEGREE_BY_ID.get(b.id) ?? 0) - (DEGREE_BY_ID.get(a.id) ?? 0))
      .slice(0, 6);

    for (let i = 0; i < fallbackPeers.length; i++) {
      const peer = fallbackPeers[i];
      const syntheticEdge: NeuralSynapseEdge = {
        id: `syn-fallback-${focalNode.id}-${peer.id}`,
        source: i % 2 === 0 ? peer.id : focalNode.id,
        target: i % 2 === 0 ? focalNode.id : peer.id,
        type:
          focalNode.subject === 'chemistry'
            ? 'fluid_receptacle'
            : focalNode.subject === 'biology'
              ? 'microscopy_dock'
              : 'mechanical_support',
        weight: 0.72,
        signalSpeed: 1,
        causalRule: `Phối hợp cùng ${peer.nameVi} trong cùng hệ thí nghiệm ${focalNode.subject}.`,
        studentCausal: `Kết hợp ${peer.nameStudent} với ${focalNode.nameStudent} để đo đạc và quan sát hiện tượng.`,
        experimentContext: 'Thực hành KHTN THCS',
      };
      grouped.set(
        peer.id,
        i % 2 === 0
          ? { incoming: [syntheticEdge], outgoing: [] }
          : { incoming: [], outgoing: [syntheticEdge] },
      );
    }
  }

  const causes: CausalNeighborLink[] = [];
  const effects: CausalNeighborLink[] = [];
  const bidirectional: CausalNeighborLink[] = [];

  for (const [neighborId, bucket] of grouped.entries()) {
    const neighbor = NODE_BY_ID.get(neighborId);
    if (!neighbor) continue;

    const allEdges = [...bucket.outgoing, ...bucket.incoming];
    const primaryEdge = allEdges.reduce((best, cur) =>
      cur.weight > best.weight ? cur : best,
    );

    let hasDependIn = false;
    let hasMeasureOut = false;
    for (let ei = 0; ei < allEdges.length; ei++) {
      const flow = resolveFocalEdgeFlow(allEdges[ei], focalNode.id);
      if (flow.role === 'depend_in') hasDependIn = true;
      else hasMeasureOut = true;
    }
    const direction: CausalDirection =
      hasDependIn && hasMeasureOut
        ? 'bidirectional'
        : hasDependIn
          ? 'cause'
          : 'effect';
    const style = CAUSAL_SYNAPSE_STYLE[primaryEdge.type] ?? {
      labelVi: 'Liên kết nhân quả',
      expertVi: 'Liên kết tương tác',
      color: '#6366f1',
    };
    const benchInstanceId =
      benchByAssetId.get(neighbor.assetId) ?? benchBySlug.get(neighbor.id);

    const link: CausalNeighborLink = {
      neighbor,
      direction,
      primaryEdge,
      allEdges,
      synapseType: primaryEdge.type,
      synapseLabelVi: style.labelVi,
      synapseColor: style.color,
      causalSummaryVi: shortenCausalText(primaryEdge.studentCausal || primaryEdge.causalRule),
      expertRuleVi: shortenCausalText(primaryEdge.causalRule),
      experimentContext: primaryEdge.experimentContext,
      isOnBench: Boolean(benchInstanceId),
      benchInstanceId,
      nextHopCount: Math.max(0, (DEGREE_BY_ID.get(neighbor.id) ?? 1) - 1),
    };

    if (direction === 'cause') causes.push(link);
    else if (direction === 'effect') effects.push(link);
    else bidirectional.push(link);
  }

  // Ưu tiên thiết bị đang có sẵn trên bàn 3D + trọng số nhân quả cao lên trước
  const sortLinks = (a: CausalNeighborLink, b: CausalNeighborLink) => {
    if (a.isOnBench !== b.isOnBench) return a.isOnBench ? -1 : 1;
    if (b.primaryEdge.weight !== a.primaryEdge.weight) {
      return b.primaryEdge.weight - a.primaryEdge.weight;
    }
    return b.nextHopCount - a.nextHopCount;
  };
  causes.sort(sortLinks);
  effects.sort(sortLinks);
  bidirectional.sort(sortLinks);

  const allLinks = [...causes, ...bidirectional, ...effects];
  const relatedExperiments = EXPERIMENTS_BY_NODE_ID.get(focalNode.id) ?? [];
  const contextFormulas = resolveNodeContextFormulas(focalNode.id, null);

  return {
    focalNode,
    focalBenchInstanceId,
    isFocalOnBench: Boolean(focalBenchInstanceId),
    causes,
    effects,
    bidirectional,
    allLinks,
    relatedExperiments,
    contextFormulas,
  };
}

/**
 * Cập nhật chuỗi breadcrumb lịch sử duyệt nhân quả (giữ tối đa 8 bước, tránh lặp liền kề).
 */
export function pushCausalTrail(trail: readonly string[], nextNodeId: string): string[] {
  if (!nextNodeId) return [...trail];
  const existingIdx = trail.indexOf(nextNodeId);
  if (existingIdx >= 0) {
    return trail.slice(0, existingIdx + 1);
  }
  const next = [...trail, nextNodeId];
  return next.length > 8 ? next.slice(next.length - 8) : next;
}

/**
 * Tính tọa độ mục tiêu (tx, ty) cho bố cục "Trọng tâm Nhân quả" trên Canvas 2D:
 * - Thiết bị trọng tâm nằm chính giữa (0, 0)
 * - Nguyên nhân / Đầu vào xếp hình cánh cung bên TRÁI
 * - Kết quả / Tác động xếp hình cánh cung bên PHẢI
 * - Tương tác hai chiều xếp phía TRÊN / DƯỚI
 * - Các nút ngoài vòng 1 xếp vòng ngoài thoáng, không đè chữ.
 */
export function computeFocalRadialLayout(
  focalNodeId: string,
  allNodeIds: readonly string[],
  viewportW: number,
  viewportH: number,
): Map<string, { tx: number; ty: number; ring: 0 | 1 | 2 }> {
  const result = new Map<string, { tx: number; ty: number; ring: 0 | 1 | 2 }>();
  const ego = buildCausalEgoGraph(focalNodeId, []);
  const rx = Math.max(210, Math.min(340, viewportW * 0.27));
  const ry = Math.max(155, Math.min(245, viewportH * 0.30));

  result.set(focalNodeId, { tx: 0, ty: 0, ring: 0 });

  const placedDirect = new Set<string>([focalNodeId]);
  if (ego) {
    // 1. Nguyên nhân / Đầu vào -> nửa cung TRÁI (từ -145° đến +145° quanh π)
    const causes = ego.causes;
    causes.forEach((link, idx) => {
      const span = Math.min(Math.PI * 0.72, Math.max(0.45, (causes.length - 1) * 0.32));
      const t = causes.length === 1 ? 0 : idx / (causes.length - 1) - 0.5;
      const angle = Math.PI + t * span;
      const stagger = idx % 2 === 0 ? 1 : 1.15;
      result.set(link.neighbor.id, {
        tx: Math.cos(angle) * rx * stagger,
        ty: Math.sin(angle) * ry * stagger,
        ring: 1,
      });
      placedDirect.add(link.neighbor.id);
    });

    // 2. Kết quả / Tác động -> nửa cung PHẢI (quanh 0 rad)
    const effects = ego.effects;
    effects.forEach((link, idx) => {
      const span = Math.min(Math.PI * 0.72, Math.max(0.45, (effects.length - 1) * 0.32));
      const t = effects.length === 1 ? 0 : idx / (effects.length - 1) - 0.5;
      const angle = t * span;
      const stagger = idx % 2 === 0 ? 1 : 1.15;
      result.set(link.neighbor.id, {
        tx: Math.cos(angle) * rx * stagger,
        ty: Math.sin(angle) * ry * stagger,
        ring: 1,
      });
      placedDirect.add(link.neighbor.id);
    });

    // 3. Tương tác hai chiều -> cung TRÊN & DƯỚI
    const bidir = ego.bidirectional;
    bidir.forEach((link, idx) => {
      const isTop = idx % 2 === 0;
      const rank = Math.floor(idx / 2);
      const sideSign = rank % 2 === 0 ? 1 : -1;
      const offsetAngle = Math.ceil(rank / 2) * 0.34 * sideSign;
      const baseAngle = isTop ? -Math.PI / 2 : Math.PI / 2;
      result.set(link.neighbor.id, {
        tx: Math.cos(baseAngle + offsetAngle) * (rx * 0.88),
        ty: Math.sin(baseAngle + offsetAngle) * (ry * 1.02),
        ring: 1,
      });
      placedDirect.add(link.neighbor.id);
    });
  }

  // 4. Các nút còn lại (vòng 2 - ngữ cảnh mở rộng) xếp gọn ở vành ngoài
  const outerIds = allNodeIds.filter((id) => !placedDirect.has(id));
  const outerRx = rx * 1.95;
  const outerRy = ry * 1.85;
  outerIds.forEach((id, idx) => {
    const angle = (idx / Math.max(1, outerIds.length)) * Math.PI * 2 - Math.PI / 2;
    const alt = idx % 2 === 0 ? 1 : 1.12;
    result.set(id, {
      tx: Math.cos(angle) * outerRx * alt,
      ty: Math.sin(angle) * outerRy * alt,
      ring: 2,
    });
  });

  return result;
}
