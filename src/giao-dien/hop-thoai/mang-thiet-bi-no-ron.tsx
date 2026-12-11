import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  EXPERIMENT_MACRO_CLUSTERS,
  resolveNodeContextFormulas,
  NeuralDeviceNode,
  NeuralSynapseEdge,
  DeviceCategory,
  SynapseKind,
  ExperimentMacroCluster,
  ThcsGrade
} from '../../nghiep-vu/mang-no-ron';
import {
  computeFocalRadialLayout,
  pushCausalTrail,
  resolveEdgeFlowSemantics,
  resolveFocalEdgeFlow,
  resolveNeuralNode,
} from '../../nghiep-vu/do-thi-nhan-qua-no-ron';
import {
  neuralConnectionEngine,
  PHYSICAL_LAW_MAPPINGS,
  type ComputedCausalInference,
} from '../../nghiep-vu/dong-co-ket-noi-no-ron';
import { MOCK_EQUIPMENT_ASSETS } from '../../du-lieu/danh-muc-dung-cu';
import { latexToUnicode } from '../../tien-ich/latex-sang-unicode';

/** Số mục catalog THÔ (dùng làm giá trị dự phòng khi App không truyền số
 *  đếm live — LUÔN hiện tổng số toàn mạng, không đổi theo lựa chọn bài.
 *  Preview 1521d7b4 bắt lỗi: chân modal từng ghi "130 thiết bị" và số
 *  khớp nối đổi thành 12 khi chọn bài Na+H₂O). Catalog thô 124 mục =
 *  111 thiết bị + 13 mẫu vật; sau khi trừ 13 món Tran xóa vĩnh viễn,
 *  danh mục hiện có là 111 mục = 98 thiết bị + 13 mẫu vật — App truyền
 *  số live này qua props catalogEquipmentCount / catalogSpecimenCount. */
const TOTAL_EQUIPMENT_COUNT = MOCK_EQUIPMENT_ASSETS.filter(
  (a) => a.kind === 'equipment',
).length;
const TOTAL_SPECIMEN_COUNT = MOCK_EQUIPMENT_ASSETS.filter(
  (a) => a.kind === 'specimen',
).length;

export interface NeuralDeviceNetworkModalProps {
  isOpen: boolean;
  isMinimized?: boolean;
  initialDeviceId?: string | null;
  trailNodeIds?: string[];
  onClose: () => void;
  /** Thu nhỏ cửa sổ mạng thành nút nổi không chặn mà vẫn giữ nguyên trọng tâm & trạng thái */
  onMinimize?: () => void;
  onSelectDevice?: (deviceId: string) => void;
  /** Lôi thiết bị ra bàn 3D nhưng vẫn giữ nguyên cửa sổ mạng để tiếp tục khám phá / lôi thêm thiết bị */
  onSpawnDeviceKeepOpen?: (assetId: string, labelVi: string) => void;
  /** Chuyển trực tiếp sang chế độ hiển thị mạng nhân quả trong không gian 3D */
  onSwitchToSpatialMode?: (focalNodeId: string, trail: string[]) => void;
  /** Đồng bộ thiết bị trọng tâm và chuỗi khám phá về App */
  onFocalNodeChange?: (focalNodeId: string, trail: string[]) => void;
  onTriggerMacroCluster?: (cluster: ExperimentMacroCluster) => void;
  activeSceneDeviceIds?: string[];
  /** Số đếm LIVE từ App (sau khi trừ món đã xóa vĩnh viễn). Không truyền
   *  thì dùng số thô từ MOCK_EQUIPMENT_ASSETS. */
  catalogEquipmentCount?: number;
  catalogSpecimenCount?: number;
}

interface NodeSimulationState {
  device: NeuralDeviceNode;
  x: number;
  y: number;
  tx: number;
  ty: number;
  radius: number;
  connections: number;
}

interface SynapseParticle {
  edge: NeuralSynapseEdge;
  sourceNode: NodeSimulationState;
  targetNode: NodeSimulationState;
  progress: number;
  speed: number;
  size: number;
  color: string;
  flowDirection: 'outflow' | 'inflow' | 'bidirectional';
}

const CATEGORY_META: Record<DeviceCategory, { name: string; studentName: string; color: string; icon: string }> = {
  G01_DIMENSION:    { name: 'G01 · Kích thước & Góc', studentName: 'Dụng cụ Đo chiều dài', color: '#f97316', icon: '📏' },
  G02_MASS_FORCE:   { name: 'G02 · Khối lượng & Lực', studentName: 'Cân & Đo lực', color: '#ef4444', icon: '⚖️' },
  G03_TIME_TEMP:    { name: 'G03 · Thời gian & Nhiệt', studentName: 'Nhiệt kế & Bấm giờ', color: '#eab308', icon: '🌡️' },
  G04_VOLUMETRIC:   { name: 'G04 · Đo Thể tích', studentName: 'Ống đong & Bình chứa', color: '#06b6d4', icon: '🧪' },
  G05_CHEM_HEATING: { name: 'G05 · Hóa học & Gia nhiệt', studentName: 'Đèn cồn & Đun nóng', color: '#ec4899', icon: '🔥' },
  G06_OPTICS:       { name: 'G06 · Quang học', studentName: 'Đèn chiếu & Thấu kính', color: '#8b5cf6', icon: '🔦' },
  G07_ELECTRICITY:  { name: 'G07 · Điện & Cảm ứng', studentName: 'Nguồn điện & Nam châm', color: '#10b981', icon: '⚡' },
  G08_MECHANICS:    { name: 'G08 · Cơ học & Cân bằng', studentName: 'Giá đỡ & Thủy lực', color: '#f59e0b', icon: '⚙️' },
  G09_BIOLOGY:      { name: 'G09 · Sinh học & Vi mô', studentName: 'Kính hiển vi & Tế bào', color: '#22c55e', icon: '🔬' },
  G10_FLUID_SUPPLY: { name: 'G10 · Nguồn Lưu chất', studentName: 'Bình cấp nước sạch', color: '#3b82f6', icon: '🚰' },
};

const SYNAPSE_META: Record<SynapseKind, { name: string; studentName: string; color: string; dash?: number[] }> = {
  mechanical_support:        { name: 'Đỡ tải cơ học', studentName: 'Đặt lên đĩa cân', color: '#ef4444' },
  mechanical_clamp:          { name: 'Kẹp ôm khít', studentName: 'Kẹp đo kích thước', color: '#f97316' },
  mechanical_hook:           { name: 'Móc treo đàn hồi', studentName: 'Móc treo lực kế', color: '#fb923c', dash: [6, 4] },
  mechanical_rail:           { name: 'Ray trượt 1D', studentName: 'Gắn trượt trên ray', color: '#eab308' },
  optical_carrier:           { name: 'Đế mang quang', studentName: 'Đế trượt quang học', color: '#a78bfa' },
  optical_alignment:         { name: 'Đồng trục truyền quang', studentName: 'Chiếu tia sáng qua', color: '#c084fc', dash: [5, 5] },
  optical_refraction:        { name: 'Khúc xạ & Tán sắc', studentName: 'Bẻ cong tia sáng / Cầu vồng', color: '#e879f9', dash: [4, 4] },
  electrical_terminal:       { name: 'Cọc cắm điện 4mm', studentName: 'Dây cắm nguồn điện', color: '#10b981' },
  electrical_interlock:      { name: 'Liên động nguồn điện', studentName: 'Cắm điện mới sáng đèn', color: '#06b6d4', dash: [8, 3] },
  fluid_spout:               { name: 'Rót / Xả chất lỏng', studentName: 'Nước chảy từ vòi', color: '#3b82f6' },
  fluid_receptacle:          { name: 'Miệng hứng chất lỏng', studentName: 'Hứng nước chảy vào', color: '#60a5fa', dash: [4, 4] },
  submersion:                { name: 'Thả chìm chiếm chỗ', studentName: 'Thả chìm làm dâng nước', color: '#14b8a6', dash: [8, 4] },
  buoyancy_force:            { name: 'Lực đẩy Archimedes', studentName: 'Lực đẩy nước nâng lên', color: '#2dd4bf', dash: [3, 5] },
  electromagnetic_induction: { name: 'Cảm ứng điện từ', studentName: 'Nam châm tạo ra điện', color: '#facc15', dash: [6, 4] },
  thermal_exchange:          { name: 'Truyền nhiệt đối lưu', studentName: 'Đun nóng truyền nhiệt', color: '#f43f5e', dash: [5, 5] },
  microscopy_dock:           { name: 'Gá vi thể hiển vi', studentName: 'Soi mẫu vật tế bào', color: '#4ade80' }
};

// Hàm chắt lọc diễn giải nhân quả ngắn gọn, súc tích, tránh từ ngữ thừa thãi
const distillCausal = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/^Thả\s+/i, '')
    .replace(/^Nhẹ nhàng\s+/i, '')
    .replace(/^Vặn\s+/i, '')
    .replace(/nhé các em!?/gi, '')
    .replace(/\s*->\s*/g, ' → ')
    .trim();
};

// ĐỘNG CƠ ÂM THANH WEB AUDIO & GIỌNG ĐỌC TIẾNG VIỆT TỰ NHIÊN (ZERO ASSETS, ĐỒNG BỘ TỪ openlab-3d)
class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private cachedViVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    this.initVoiceListener();
  }

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
  }

  private initVoiceListener() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const findVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;
      const naturalVi = voices.find(
        (v) =>
          (v.lang.startsWith('vi') || v.lang.toLowerCase().includes('vi_vn')) &&
          (v.name.includes('Natural') || v.name.includes('Online') || v.name.includes('HoaiMy') || v.name.includes('NamMinh')),
      );
      const anyVi = voices.find(
        (v) =>
          v.lang.startsWith('vi') ||
          v.lang.toLowerCase().includes('vi_vn') ||
          v.name.toLowerCase().includes('vietnam'),
      );
      this.cachedViVoice = naturalVi || anyVi || null;
    };
    findVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = findVoice;
    }
  }

  setMute(mute: boolean) {
    this.isMuted = mute;
    if (mute) this.stopSpeech();
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
  }

  private cleanTextForSpeech(text: string): string {
    return text
      .replace(/D\s*=\s*m\s*\/\s*V/gi, 'khối lượng riêng bằng m chia V')
      .replace(/F_A/g, 'lực đẩy Ác-si-mét')
      .replace(/\$\$[\s\S]+?\$\$/g, '')
      .replace(/\$[^$]+?\$/g, '')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[{}[\]()]/g, ' ')
      .replace(/\s*(?:→|➔|->|-->)\s*/g, ', giúp ')
      .replace(/(\d+(?:\.\d+)?)\s*ml\b/gi, '$1 mi-li-lít')
      .replace(/(\d+(?:\.\d+)?)\s*cm\b/gi, '$1 xen-ti-mét')
      .replace(/(\d+(?:\.\d+)?)\s*g\b/gi, '$1 gam')
      .replace(/(\d+(?:\.\d+)?)\s*V\b/gi, '$1 Vôn')
      .replace(/(\d+(?:\.\d+)?)\s*N\b/gi, '$1 Niu-tơn')
      .replace(/(\d+(?:\.\d+)?)\s*°C/gi, '$1 độ C')
      .replace(/\s+/g, ' ')
      .trim();
  }

  playNodeClick() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch {}
  }

  playSuccessChime() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.15, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.25);
      });
    } catch {}
  }

  playErrorBuzz() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, this.ctx.currentTime);
      osc.frequency.setValueAtTime(140, this.ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.2);
    } catch {}
  }

  playSynapseGuide(synapseKind: SynapseKind, speechText?: string) {
    if (this.isMuted) return;
    this.init();
    if (this.ctx) {
      try {
        const now = this.ctx.currentTime;
        const isFluid =
          synapseKind === 'fluid_spout' ||
          synapseKind === 'fluid_receptacle' ||
          synapseKind === 'submersion' ||
          synapseKind === 'buoyancy_force';
        const isElectric =
          synapseKind === 'electrical_terminal' ||
          synapseKind === 'electrical_interlock' ||
          synapseKind === 'electromagnetic_induction';
        const freqs = isFluid ? [380, 620, 880] : isElectric ? [440, 880] : [480, 640];
        freqs.forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = isElectric ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.04);
          gain.gain.setValueAtTime(0.11, now + i * 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.14);
          osc.connect(gain);
          gain.connect(this.ctx!.destination);
          osc.start(now + i * 0.04);
          osc.stop(now + i * 0.04 + 0.15);
        });
      } catch {}
    }

    if (speechText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const cleaned = this.cleanTextForSpeech(speechText);
      if (!cleaned) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleaned);
        utter.lang = 'vi-VN';
        utter.rate = 1.04;
        if (this.cachedViVoice) utter.voice = this.cachedViVoice;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browser speech restriction errors
      }
    }
  }
}

const audioFX = new ProceduralAudio();

export const NeuralDeviceNetworkModal: React.FC<NeuralDeviceNetworkModalProps> = ({
  isOpen,
  isMinimized = false,
  initialDeviceId,
  trailNodeIds,
  onClose,
  onMinimize,
  onSelectDevice,
  onSpawnDeviceKeepOpen,
  onSwitchToSpatialMode,
  onFocalNodeChange,
  activeSceneDeviceIds = [],
  catalogEquipmentCount,
  catalogSpecimenCount,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dropZoneRef = useRef<HTMLDivElement | null>(null);
  const edgePopupRef = useRef<HTMLDivElement | null>(null);
  const canvasSizeRef = useRef<{ w: number; h: number }>({ w: 1000, h: 640 });

  const liveEquipmentCount = catalogEquipmentCount ?? TOTAL_EQUIPMENT_COUNT;
  const liveSpecimenCount = catalogSpecimenCount ?? TOTAL_SPECIMEN_COUNT;

  // States
  const [userMode, setUserMode] = useState<'student' | 'expert'>('student');
  const [selectedGrade, setSelectedGrade] = useState<'ALL' | ThcsGrade>('ALL');
  const [selectedNode, setSelectedNode] = useState<NeuralDeviceNode | null>(null);
  const [localTrailIds, setLocalTrailIds] = useState<string[]>([]);
  const [focusDirectOnly, setFocusDirectOnly] = useState<boolean>(false);
  const [spawnToast, setSpawnToast] = useState<string | null>(null);
  const [draggedNodeGhost, setDraggedNodeGhost] = useState<{
    node: NeuralDeviceNode;
    x: number;
    y: number;
    overDropZone: boolean;
  } | null>(null);

  const [hoveredNode, setHoveredNode] = useState<NeuralDeviceNode | null>(null);
  const [selectedExperiment, setSelectedExperiment] = useState<ExperimentMacroCluster | null>(null);
  const [layoutMode, setLayoutMode] = useState<'focal' | 'circular' | 'neural_layers'>(
    initialDeviceId ? 'focal' : 'circular',
  );
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [isFiringSignal, setIsFiringSignal] = useState<boolean>(true);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(false);
  const [challengeMode, setChallengeMode] = useState<boolean>(false);
  const [challengeScore, setChallengeScore] = useState<number>(0);
  const [challengeFeedback, setChallengeFeedback] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(!initialDeviceId);
  const [showDetailDrawer, setShowDetailDrawer] = useState<boolean>(false);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [isDraggingToScene, setIsDraggingToScene] = useState<boolean>(false);
  const [mapTheme, setMapTheme] = useState<'dark' | 'transparent'>(() => {
    if (typeof window === 'undefined') return 'dark';
    try {
      const saved = window.localStorage.getItem('openlab_neural_bg_mode_v1');
      if (saved === 'dark' || saved === 'transparent') return saved;
    } catch {
      // Ignore storage read errors
    }
    return 'dark';
  });
  const handleChangeMapTheme = useCallback((nextTheme: 'dark' | 'transparent') => {
    setMapTheme(nextTheme);
    try {
      window.localStorage.setItem('openlab_neural_bg_mode_v1', nextTheme);
    } catch {
      // Ignore storage write errors
    }
    audioFX.playNodeClick();
  }, []);
  const [viewPresentation, setViewPresentation] = useState<'cosmos_canvas' | 'accessible_table'>('cosmos_canvas');
  const [selectedEdge, setSelectedEdge] = useState<NeuralSynapseEdge | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<NeuralSynapseEdge | null>(null);
  const [edgePopupPos, setEdgePopupPos] = useState<{ x: number; y: number } | null>(null);
  const [leaderLineCoords, setLeaderLineCoords] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [liveInferences, setLiveInferences] = useState<ComputedCausalInference[]>(() =>
    neuralConnectionEngine.computeCausalInferences(),
  );
  const popupDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const selectedEdgeRef = useRef<NeuralSynapseEdge | null>(null);
  selectedEdgeRef.current = selectedEdge;
  const edgePopupPosRef = useRef<{ x: number; y: number } | null>(null);
  edgePopupPosRef.current = edgePopupPos;
  const edgeClickCandidateRef = useRef<{
    edge: NeuralSynapseEdge;
    startX: number;
    startY: number;
    mx: number;
    my: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      audioFX.stopSpeech();
      return;
    }
    return neuralConnectionEngine.subscribeToBus((_sigs, infs) => {
      setLiveInferences(infs);
    });
  }, [isOpen]);

  // Đồng bộ thiết bị trọng tâm & lịch sử khám phá khi mở từ không gian 3D
  useEffect(() => {
    if (!isOpen) return;
    if (initialDeviceId) {
      const match =
        NEURAL_DEVICE_NODES.find(
          (n) => n.assetId === initialDeviceId || n.id === initialDeviceId,
        ) ?? resolveNeuralNode(initialDeviceId);
      if (match) {
        setSelectedNode(match);
        setLayoutMode('focal');
        setFocusDirectOnly(true);
        setViewPresentation('cosmos_canvas');
        setIsSidebarOpen(false);
        setShowDetailDrawer(false);
        setSelectedEdge(null);
        setEdgePopupPos(null);
        setSelectedExperiment(null);
        setSearchKeyword('');
        setSelectedGrade('ALL');
        const initTrail =
          trailNodeIds && trailNodeIds.length > 0
            ? pushCausalTrail(trailNodeIds, match.id)
            : [match.id];
        setLocalTrailIds(initTrail);
        cameraRef.current = { x: 0, y: 0, zoom: 1 };
      }
    } else if (trailNodeIds && trailNodeIds.length > 0) {
      setLocalTrailIds(trailNodeIds);
    }
  }, [isOpen, initialDeviceId]);

  // Camera
  const cameraRef = useRef<{ x: number; y: number; zoom: number }>({ x: 0, y: 0, zoom: 1 });
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cameraStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const emptyCanvasClickRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDownNodeRef = useRef<{
    node: NeuralDeviceNode;
    startX: number;
    startY: number;
    isDraggingNode: boolean;
  } | null>(null);
  const lastClickTimeRef = useRef<number>(0);

  const nodesRef = useRef<NodeSimulationState[]>([]);
  const nodeByIdMapRef = useRef<Map<string, NodeSimulationState>>(new Map());
  const particlesRef = useRef<SynapseParticle[]>([]);
  const animFrameIdRef = useRef<number | null>(null);

  const activeSceneIdSet = useMemo(() => new Set<string>(activeSceneDeviceIds), [activeSceneDeviceIds]);

  const showSpawnFeedback = useCallback((labelVi: string) => {
    setSpawnToast(`Đã đưa "${labelVi}" ra bàn thí nghiệm 3D`);
    window.setTimeout(() => {
      setSpawnToast((cur) => (cur?.includes(labelVi) ? null : cur));
    }, 2400);
  }, []);

  const handleSpawnDeviceOut = useCallback(
    (node: NeuralDeviceNode, closeAfter: boolean) => {
      audioFX.playSuccessChime();
      if (!closeAfter && onSpawnDeviceKeepOpen) {
        onSpawnDeviceKeepOpen(node.assetId, node.nameStudent);
        showSpawnFeedback(node.nameStudent);
        return;
      }
      if (onSelectDevice) {
        onSelectDevice(node.id);
      }
    },
    [onSpawnDeviceKeepOpen, onSelectDevice, showSpawnFeedback],
  );

  // Chuyển trọng tâm sang một thiết bị mới khi nhấp vào nút trên mạng lưới (liên tục khám phá chuỗi nhân quả)
  const focusNodeAndTraverse = useCallback(
    (nextNode: NeuralDeviceNode) => {
      setSelectedNode(nextNode);
      setSelectedExperiment(null);
      setLocalTrailIds((prev) => {
        const nextTrail = pushCausalTrail(prev, nextNode.id);
        onFocalNodeChange?.(nextNode.id, nextTrail);
        return nextTrail;
      });
      if (layoutMode === 'focal') {
        cameraRef.current.x = 0;
        cameraRef.current.y = 0;
      }
    },
    [layoutMode, onFocalNodeChange],
  );

  // Toggle sound
  const handleToggleSound = () => {
    setIsSoundMuted(prev => {
      audioFX.setMute(!prev);
      return !prev;
    });
  };

  // Lọc Node
  const filteredNodes = useMemo(() => {
    return NEURAL_DEVICE_NODES.filter(device => {
      if (selectedGrade !== 'ALL' && !device.grades.includes(selectedGrade)) return false;
      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const matchVi = device.nameVi.toLowerCase().includes(kw);
        const matchStudent = device.nameStudent.toLowerCase().includes(kw);
        const matchId = device.assetId.toLowerCase().includes(kw);
        if (!matchVi && !matchStudent && !matchId) return false;
      }
      return true;
    });
  }, [selectedGrade, searchKeyword]);

  const filteredNodeIds = useMemo(() => new Set(filteredNodes.map(n => n.id)), [filteredNodes]);

  // Lọc danh sách bài thực hành SGK
  const filteredExperiments = useMemo(() => {
    return EXPERIMENT_MACRO_CLUSTERS.filter(cluster => {
      if (selectedGrade !== 'ALL' && cluster.gradeCode !== selectedGrade) return false;
      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const matchTitle = cluster.title.toLowerCase().includes(kw);
        const matchSubject = cluster.subject.toLowerCase().includes(kw);
        const matchGoal = cluster.studentGoal.toLowerCase().includes(kw);
        const matchDevs = cluster.deviceIds.some(id => {
          const dev = NEURAL_DEVICE_NODES.find(d => d.id === id);
          return dev && (dev.nameVi.toLowerCase().includes(kw) || dev.nameStudent.toLowerCase().includes(kw));
        });
        if (!matchTitle && !matchSubject && !matchGoal && !matchDevs) return false;
      }
      return true;
    });
  }, [selectedGrade, searchKeyword]);

  // Lọc Edges
  const filteredEdges = useMemo(() => {
    return NEURAL_SYNAPSE_EDGES.filter(edge => {
      if (!filteredNodeIds.has(edge.source) || !filteredNodeIds.has(edge.target)) return false;
      if (selectedExperiment) {
        return selectedExperiment.deviceIds.includes(edge.source) && selectedExperiment.deviceIds.includes(edge.target);
      }
      return true;
    });
  }, [filteredNodeIds, selectedExperiment]);

  // Vị trí Target: Gốc (0, 0) là tâm World Space - Hỗ trợ 3 bố cục: Trọng tâm nhân quả, Vòng tròn, Đa tầng
  const computeTargetPositions = useCallback(
    (
      _width: number,
      height: number,
      mode: 'focal' | 'circular' | 'neural_layers',
      focalId?: string | null,
    ) => {
      const nodes = nodesRef.current;
      if (nodes.length === 0) return;

      if (mode === 'focal' && focalId) {
        const coords = computeFocalRadialLayout(
          focalId,
          nodes.map((n) => n.device.id),
          _width,
          height,
        );
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const pos = coords.get(n.device.id);
          if (pos) {
            n.tx = pos.tx;
            n.ty = pos.ty;
          }
        }
        return;
      }

      // Tự động mở rộng bán kính theo khung hình thực tế của canvas, tạo không gian thoáng đãng
      const maxR = Math.min((_width - 160) * 0.38, (height - 80) * 0.44);
      const R_orbit = Math.max(260, Math.min(380, maxR));

      if (mode === 'circular' || mode === 'focal') {
        const categories = Object.keys(CATEGORY_META) as DeviceCategory[];
        const activeCats = categories.filter(cat => nodes.some(n => n.device.category === cat));
        const groupCount = activeCats.length;

      activeCats.forEach((cat, gIndex) => {
        const angle = (gIndex / groupCount) * Math.PI * 2 - Math.PI / 2;
        const inCat = nodes.filter(n => n.device.category === cat);

        if (inCat.length === 1) {
          inCat[0].tx = R_orbit * Math.cos(angle);
          inCat[0].ty = R_orbit * Math.sin(angle);
        } else if (inCat.length === 2) {
          // 2 thiết bị: Tách nhẹ theo cung với bán kính so le
          const halfSpan = 0.16;
          inCat[0].tx = (R_orbit * 0.92) * Math.cos(angle - halfSpan);
          inCat[0].ty = (R_orbit * 0.92) * Math.sin(angle - halfSpan);
          inCat[1].tx = (R_orbit * 1.16) * Math.cos(angle + halfSpan);
          inCat[1].ty = (R_orbit * 1.16) * Math.sin(angle + halfSpan);
        } else {
          // BIỆN PHÁP 3: TÁCH TẦNG ĐA BÁN KÍNH (CONCENTRIC TIERING)
          // Tầng Lõi (Core Tier, R * 0.78): 1-2 thiết bị đo trung tâm (nhiều kết nối nhất)
          // Tầng Vệ tinh (Satellite Tier, R * 1.25): Các mẫu vật & phụ kiện xòe rộng ra ngoài
          const sortedInCat = [...inCat].sort((a, b) => b.connections - a.connections);
          const coreCount = sortedInCat.length >= 6 ? 2 : 1;
          const coreNodes = sortedInCat.slice(0, coreCount);
          const satNodes = sortedInCat.slice(coreCount);

          if (coreNodes.length === 1) {
            coreNodes[0].tx = (R_orbit * 0.78) * Math.cos(angle);
            coreNodes[0].ty = (R_orbit * 0.78) * Math.sin(angle);
          } else {
            const coreSpan = 0.32;
            coreNodes.forEach((cn, cIdx) => {
              const ca = angle - coreSpan / 2 + (cIdx / (coreNodes.length - 1)) * coreSpan;
              cn.tx = (R_orbit * 0.78) * Math.cos(ca);
              cn.ty = (R_orbit * 0.78) * Math.sin(ca);
            });
          }

          const satSpan = Math.PI * 0.44; // Cung xòe rộng 79 độ
          satNodes.forEach((sn, sIdx) => {
            const sa = angle - satSpan / 2 + (sIdx / Math.max(1, satNodes.length - 1)) * satSpan;
            const satRadius = R_orbit * (1.20 + (sIdx % 2 === 0 ? 0.14 : -0.04));
            sn.tx = satRadius * Math.cos(sa);
            sn.ty = satRadius * Math.sin(sa);
          });
        }
      });

      // KHỬ TRÙNG LẶP & ĐÈ NHÃN CÂN BẰNG TỶ LỆ HỘP CHỮ NHẬT THỰC TẾ (AABB)
      for (let iter = 0; iter < 50; iter++) {
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            const dx = b.tx - a.tx;
            const dy = b.ty - a.ty;
            const rx = 105;
            const ry = 46;
            const nx = dx / rx;
            const ny = dy / ry;
            const d2 = nx * nx + ny * ny;
            if (d2 < 1 && d2 > 0.0001) {
              const d = Math.sqrt(d2);
              const overlap = (1 - d) * 0.5;
              const pushX = (nx / d) * overlap * rx;
              const pushY = (ny / d) * overlap * ry;
              b.tx += pushX;
              b.ty += pushY;
              a.tx -= pushX;
              a.ty -= pushY;
            }
          }
        }
      }
    } else {
      // BỐ CỤC ĐA TẦNG 6 GIAI ĐOẠN KHÔNG TRÙNG LẶP
      const layerRoles: Record<DeviceCategory, number> = {
        G10_FLUID_SUPPLY: 0,
        G07_ELECTRICITY:  0,
        G01_DIMENSION:    1,
        G02_MASS_FORCE:   2,
        G04_VOLUMETRIC:   2,
        G05_CHEM_HEATING: 3,
        G06_OPTICS:       4,
        G08_MECHANICS:    4,
        G03_TIME_TEMP:    5,
        G09_BIOLOGY:      5
      };

      const layers: NodeSimulationState[][] = [[], [], [], [], [], []];
      nodes.forEach(n => {
        const layerIdx = layerRoles[n.device.category] ?? 3;
        layers[layerIdx].push(n);
      });

      const totalW = Math.min(_width * 0.75, 820);
      const spacingX = totalW / 5;
      const totalH = Math.min(height * 0.70, 520);

      layers.forEach((layerNodes, lIdx) => {
        const lx = -totalW / 2 + lIdx * spacingX;
        const count = layerNodes.length;
        layerNodes.forEach((node, nIdx) => {
          const xStagger = (nIdx % 2 === 0 ? -12 : 12);
          node.tx = lx + xStagger;
          node.ty = -totalH / 2 + ((nIdx + 0.5) / (count || 1)) * totalH;
        });
      });
    }
  }, []);

  // Khởi tạo danh sách nút 1 lần khi mở modal + cập nhật chỉ mục O(1)
  useEffect(() => {
    if (!isOpen) return;

    const countMap: Record<string, number> = {};
    NEURAL_SYNAPSE_EDGES.forEach((e) => {
      countMap[e.source] = (countMap[e.source] || 0) + 1;
      countMap[e.target] = (countMap[e.target] || 0) + 1;
    });

    const list = NEURAL_DEVICE_NODES.map((dev) => ({
      device: dev,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      radius: Math.min(26, 13 + (countMap[dev.id] || 0) * 1.45),
      connections: countMap[dev.id] || 0,
    }));
    nodesRef.current = list;
    const idMap = new Map<string, NodeSimulationState>();
    for (let i = 0; i < list.length; i++) {
      idMap.set(list[i].device.id, list[i]);
    }
    nodeByIdMapRef.current = idMap;

    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width) || canvas.parentElement?.clientWidth || window.innerWidth;
      const h = Math.round(rect.height) || canvas.parentElement?.clientHeight || window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      canvasSizeRef.current = { w, h };

      const startFocalId = initialDeviceId
        ? resolveNeuralNode(initialDeviceId)?.id ?? null
        : null;
      const startLayout = startFocalId ? 'focal' : layoutMode;
      computeTargetPositions(w, h, startLayout, startFocalId);
      list.forEach((n) => {
        n.x = n.tx;
        n.y = n.ty;
      });
    }
  }, [isOpen, computeTargetPositions]);

  // Cập nhật mượt vị trí mục tiêu (tx, ty) và làm mới luồng hạt mỗi khi đổi bố cục hoặc chuyển trọng tâm
  useEffect(() => {
    if (!isOpen || nodesRef.current.length === 0) return;
    particlesRef.current = [];
    const { w, h } = canvasSizeRef.current;
    computeTargetPositions(w, h, layoutMode, selectedNode?.id ?? null);
  }, [isOpen, layoutMode, selectedNode?.id, computeTargetPositions]);

  // Quan sát thay đổi kích thước Canvas bằng ResizeObserver thay vì gọi getBoundingClientRect() mỗi frame
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const curW = Math.round(rect.width);
      const curH = Math.round(rect.height);
      if (curW > 0 && curH > 0) {
        canvas.width = curW;
        canvas.height = curH;
        canvasSizeRef.current = { w: curW, h: curH };
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [isOpen, isMinimized, viewPresentation, mapTheme, isFullScreen]);

  // Xuất ảnh đồ thị PNG để chèn vào báo cáo thực hành
  const handleExportDiagramPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `openlab3d-so-do-thiet-bi-${Date.now()}.png`;
    a.click();
    audioFX.playSuccessChime();
  };

  // Tập hợp lân cận trực tiếp của thiết bị trọng tâm (O(1) lookup cho render 60fps)
  const focalDirectNeighborIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNode) return set;
    set.add(selectedNode.id);
    for (let i = 0; i < filteredEdges.length; i++) {
      const e = filteredEdges[i];
      if (e.source === selectedNode.id) set.add(e.target);
      else if (e.target === selectedNode.id) set.add(e.source);
    }
    return set;
  }, [selectedNode, filteredEdges]);

  const edgesToRender = useMemo(() => {
    if (selectedNode && focusDirectOnly) {
      return filteredEdges.filter(
        (e) => e.source === selectedNode.id || e.target === selectedNode.id,
      );
    }
    return filteredEdges;
  }, [filteredEdges, selectedNode, focusDirectOnly]);

  // Render loop tối ưu 60 FPS (không reflow getBoundingClientRect, không shadowBlur CPU, tra cứu O(1))
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = performance.now();

    const render = (time: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000));
      lastTime = time;

      const w = canvas.width || canvasSizeRef.current.w;
      const h = canvas.height || canvasSizeRef.current.h;
      const cam = cameraRef.current;
      const nodeMap = nodeByIdMapRef.current;

      // Nội suy mượt vị trí nút theo tốc độ khung hình độc lập
      const dampFactor = 1 - Math.exp(-8.5 * dt);
      const nodes = nodesRef.current;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += (n.tx - n.x) * dampFactor;
        n.y += (n.ty - n.y) * dampFactor;
      }

      // Sinh hạt xung tín hiệu theo đúng quy luật:
      // - Đo được / Tác động ra thiết bị khác -> Tím (#a855f7), chạy RA (trọng tâm -> thiết bị kia)
      // - Phụ thuộc vào thiết bị khác -> Xanh (#0ea5e9), chạy VÀO (từ thiết bị kia -> chạy vào trọng tâm)
      if (isFiringSignal && edgesToRender.length > 0) {
        if (particlesRef.current.length < 90 && Math.random() < 0.45) {
          const edge = edgesToRender[Math.floor(Math.random() * edgesToRender.length)];
          let fromId = edge.source;
          let toId = edge.target;
          let color = '#0ea5e9';

          if (selectedNode && (edge.source === selectedNode.id || edge.target === selectedNode.id)) {
            const flow = resolveFocalEdgeFlow(edge, selectedNode.id);
            fromId = flow.flowFromId;
            toId = flow.flowToId;
            color = flow.colorHex;
          } else {
            const sem = resolveEdgeFlowSemantics(edge);
            fromId = sem.actingId;
            toId = sem.dependentId;
            color = sem.isMeasurement ? '#a855f7' : '#0ea5e9';
          }

          const fromNode = nodeMap.get(fromId);
          const toNode = nodeMap.get(toId);
          if (fromNode && toNode) {
            for (let sIdx = 0; sIdx < 2; sIdx++) {
              particlesRef.current.push({
                edge,
                sourceNode: fromNode,
                targetNode: toNode,
                progress: -sIdx * 0.1,
                speed: (0.36 + Math.random() * 0.24) * edge.signalSpeed,
                size: 2.0 + Math.random() * 0.6,
                color,
                flowDirection: 'outflow',
              });
            }
          }
        }
      }

      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.progress += p.speed * dt;
        if (p.progress >= 1) particlesRef.current.splice(i, 1);
      }

      ctx.clearRect(0, 0, w, h);

      if (mapTheme === 'dark') {
        ctx.fillStyle = '#060A15';
        ctx.fillRect(0, 0, w, h);

        // Lưới nền nhẹ (chỉ vẽ ở chế độ Nền đen; chế độ Không nền giữ trong suốt hoàn toàn)
        ctx.save();
        const gridSize = 48 * cam.zoom;
        if (gridSize >= 14) {
          const offX = ((-cam.x * cam.zoom + w / 2) % gridSize + gridSize) % gridSize;
          const offY = ((-cam.y * cam.zoom + h / 2) % gridSize + gridSize) % gridSize;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = offX; x < w; x += gridSize) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          for (let y = offY; y < h; y += gridSize) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Vòng định hướng khi ở chế độ Trọng tâm Nhân quả:
      // Bên TRÁI: Phụ thuộc (Xanh #0ea5e9, chạy VÀO →) · Bên PHẢI: Đo được / Tác động (Tím #a855f7, chạy RA →)
      if (layoutMode === 'focal' && selectedNode) {
        const centerX = (-cam.x) * cam.zoom + w / 2;
        const centerY = (-cam.y) * cam.zoom + h / 2;
        const guideRx = Math.max(210, Math.min(340, w * 0.27)) * cam.zoom;
        const guideRy = Math.max(155, Math.min(245, h * 0.30)) * cam.zoom;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, guideRx, guideRy, 0, 0, Math.PI * 2);
        ctx.strokeStyle =
          mapTheme === 'transparent'
            ? 'rgba(56, 189, 248, 0.28)'
            : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `700 11px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const leftLabel = 'PHỤ THUỘC / CHẠY VÀO →';
        const rightLabel = '→ ĐO ĐƯỢC / CHẠY RA';
        const leftX = centerX - guideRx * 0.92;
        const rightX = centerX + guideRx * 0.92;
        const labelY = centerY - guideRy - 14;
        if (mapTheme === 'transparent') {
          const drawHeadingPill = (txt: string, cxPos: number, borderCol: string) => {
            const tw = ctx.measureText(txt).width + 16;
            const th = 20;
            ctx.fillStyle = 'rgba(6, 10, 21, 0.86)';
            ctx.strokeStyle = borderCol;
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(cxPos - tw / 2, labelY - th / 2, tw, th, 6);
            else ctx.rect(cxPos - tw / 2, labelY - th / 2, tw, th);
            ctx.fill();
            ctx.stroke();
          };
          drawHeadingPill(leftLabel, leftX, 'rgba(56, 189, 248, 0.52)');
          ctx.fillStyle = '#bae6fd';
          ctx.fillText(leftLabel, leftX, labelY);
          drawHeadingPill(rightLabel, rightX, 'rgba(192, 132, 252, 0.5)');
          ctx.fillStyle = '#e9d5ff';
          ctx.fillText(rightLabel, rightX, labelY);
        } else {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.82)';
          ctx.fillText(leftLabel, leftX, labelY);
          ctx.fillStyle = 'rgba(192, 132, 252, 0.82)';
          ctx.fillText(rightLabel, rightX, labelY);
        }
        ctx.restore();
      }

      const halfW = w / 2;
      const halfH = h / 2;

      // Vẽ khớp nối Synapse theo đúng chiều dòng chảy (flowFrom -> flowTo) và màu (Tím ra / Xanh vào)
      for (let ei = 0; ei < edgesToRender.length; ei++) {
        const edge = edgesToRender[ei];
        let fromId = edge.source;
        let toId = edge.target;
        let strokeColor = '#0ea5e9';
        if (selectedNode && (edge.source === selectedNode.id || edge.target === selectedNode.id)) {
          const flow = resolveFocalEdgeFlow(edge, selectedNode.id);
          fromId = flow.flowFromId;
          toId = flow.flowToId;
          strokeColor = flow.colorHex;
        } else {
          const sem = resolveEdgeFlowSemantics(edge);
          fromId = sem.actingId;
          toId = sem.dependentId;
          strokeColor = sem.isMeasurement ? '#a855f7' : '#0ea5e9';
        }

        const src = nodeMap.get(fromId);
        const tgt = nodeMap.get(toId);
        if (!src || !tgt) continue;

        const sx = (src.x - cam.x) * cam.zoom + halfW;
        const sy = (src.y - cam.y) * cam.zoom + halfH;
        const tx = (tgt.x - cam.x) * cam.zoom + halfW;
        const ty = (tgt.y - cam.y) * cam.zoom + halfH;
        const meta = SYNAPSE_META[edge.type];

        const isHighlighted =
          (selectedNode !== null && (selectedNode.id === edge.source || selectedNode.id === edge.target)) ||
          (hoveredNode !== null && (hoveredNode.id === edge.source || hoveredNode.id === edge.target)) ||
          (selectedExperiment !== null &&
            selectedExperiment.deviceIds.includes(edge.source) &&
            selectedExperiment.deviceIds.includes(edge.target));

        const midX = (sx + tx) * 0.5;
        const midY = (sy + ty) * 0.5;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const curvature = Math.min(dist * 0.12, 32);
        const cx = midX - (dy / dist) * curvature;
        const cy = midY + (dx / dist) * curvature;

        const isEdgeSelected = selectedEdge?.id === edge.id;
        const isEdgeHovered = hoveredEdge?.id === edge.id;
        const edgeStroke = isEdgeSelected || isEdgeHovered ? '#facc15' : strokeColor;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        if (meta?.dash && !isEdgeSelected) ctx.setLineDash(meta.dash);

        if (isEdgeSelected || isEdgeHovered) {
          ctx.strokeStyle = '#facc15';
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 8 * cam.zoom;
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.lineWidth = 3 * cam.zoom;
          ctx.stroke();
        } else if (isHighlighted) {
          // Quầng sáng nhẹ 2 lớp (nhanh gấp 8 lần shadowBlur)
          ctx.strokeStyle = edgeStroke;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 6 * cam.zoom;
          ctx.stroke();

          ctx.globalAlpha = 0.95;
          ctx.lineWidth = 2.2 * cam.zoom;
          ctx.stroke();
        } else {
          ctx.strokeStyle = edgeStroke;
          ctx.lineWidth = 1.15 * cam.zoom;
          ctx.globalAlpha = selectedNode || selectedExperiment ? 0.12 : 0.34;
          ctx.stroke();
        }

        // Mũi tên chỉ đúng chiều chảy (Tím chạy RA trọng tâm -> thiết bị kia; Xanh chạy VÀO từ thiết bị kia -> trọng tâm)
        if (isHighlighted || (!selectedNode && !selectedExperiment)) {
          const t = 0.64;
          const omt = 1 - t;
          const ax = omt * omt * sx + 2 * omt * t * cx + t * t * tx;
          const ay = omt * omt * sy + 2 * omt * t * cy + t * t * ty;
          const nt = t + 0.02;
          const omnt = 1 - nt;
          const nax = omnt * omnt * sx + 2 * omnt * nt * cx + nt * nt * tx;
          const nay = omnt * omnt * sy + 2 * omnt * nt * cy + nt * nt * ty;
          const adx = nax - ax;
          const ady = nay - ay;
          const adist = Math.hypot(adx, ady) || 1;
          const arrowL = (isHighlighted ? 6.5 : 5.0) * cam.zoom;

          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(ax + (adx / adist) * arrowL, ay + (ady / adist) * arrowL);
          ctx.lineTo(
            ax - (ady / adist) * (arrowL * 0.58) - (adx / adist) * arrowL,
            ay + (adx / adist) * (arrowL * 0.58) - (ady / adist) * arrowL,
          );
          ctx.lineTo(
            ax + (ady / adist) * (arrowL * 0.58) - (adx / adist) * arrowL,
            ay - (adx / adist) * (arrowL * 0.58) - (ady / adist) * arrowL,
          );
          ctx.closePath();
          ctx.fillStyle = edgeStroke;
          ctx.globalAlpha = isHighlighted ? 0.95 : 0.4;
          ctx.fill();
        }
        ctx.restore();
      }

      // Vẽ hạt photon dòng tín hiệu chạy đúng từ sourceNode (flowFrom) -> targetNode (flowTo)
      for (let pi = 0; pi < particlesRef.current.length; pi++) {
        const p = particlesRef.current[pi];
        if (p.progress < 0 || p.progress > 1) continue;
        const sx = (p.sourceNode.x - cam.x) * cam.zoom + halfW;
        const sy = (p.sourceNode.y - cam.y) * cam.zoom + halfH;
        const tx = (p.targetNode.x - cam.x) * cam.zoom + halfW;
        const ty = (p.targetNode.y - cam.y) * cam.zoom + halfH;

        const midX = (sx + tx) * 0.5;
        const midY = (sy + ty) * 0.5;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const curvature = Math.min(dist * 0.12, 32);
        const cx = midX - (dy / dist) * curvature;
        const cy = midY + (dx / dist) * curvature;

        const pr = p.progress;
        const ompr = 1 - pr;
        const px = ompr * ompr * sx + 2 * ompr * pr * cx + pr * pr * tx;
        const py = ompr * ompr * sy + 2 * ompr * pr * cy + pr * pr * ty;
        const alpha = Math.max(0.2, Math.sin(p.progress * Math.PI));

        ctx.globalAlpha = alpha * 0.35;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 2.2 * cam.zoom, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(px, py, p.size * cam.zoom, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Vẽ từng nút thiết bị Nơ-ron
      for (let ni = 0; ni < nodes.length; ni++) {
        const n = nodes[ni];
        if (!filteredNodeIds.has(n.device.id)) continue;
        if (selectedNode && focusDirectOnly && !focalDirectNeighborIds.has(n.device.id)) continue;

        const posX = (n.x - cam.x) * cam.zoom + halfW;
        const posY = (n.y - cam.y) * cam.zoom + halfH;
        const meta = CATEGORY_META[n.device.category];
        const isSelected = selectedNode?.id === n.device.id;
        const isHovered = hoveredNode?.id === n.device.id;
        const isInActiveScene =
          activeSceneIdSet.has(n.device.assetId) || activeSceneIdSet.has(n.device.id);
        const isInCurrentExperiment = Boolean(
          selectedExperiment && selectedExperiment.deviceIds.includes(n.device.id),
        );
        const r = (isSelected ? Math.max(n.radius + 6, 26) : n.radius) * cam.zoom;

        let alpha = 1.0;
        if (selectedNode && !focalDirectNeighborIds.has(n.device.id)) {
          alpha = 0.16;
        } else if (selectedExperiment && !isInCurrentExperiment) {
          alpha = 0.16;
        }

        ctx.save();
        ctx.globalAlpha = alpha;

        // Vòng sáng ngoài (xanh lá khi đang có trên bàn 3D, xanh dương khi là trọng tâm)
        if (isSelected || isHovered || isInActiveScene || isInCurrentExperiment) {
          const ringColor = isSelected
            ? '#38bdf8'
            : isInActiveScene
              ? '#10b981'
              : isInCurrentExperiment
                ? '#eab308'
                : meta.color;
          ctx.beginPath();
          ctx.arc(posX, posY, r + (isSelected ? 10 : 7) * cam.zoom, 0, Math.PI * 2);
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = isSelected ? 2.8 : 2.1;
          ctx.stroke();

          if (isSelected) {
            ctx.beginPath();
            ctx.arc(posX, posY, r + 16 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        const grad = ctx.createRadialGradient(
          posX - r * 0.3,
          posY - r * 0.3,
          0,
          posX,
          posY,
          r,
        );
        grad.addColorStop(0, meta.color);
        grad.addColorStop(0.72, meta.color + 'bb');
        grad.addColorStop(1, '#0f172a');

        ctx.beginPath();
        ctx.arc(posX, posY, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        if (cam.zoom > 0.45) {
          ctx.font = `${Math.max(12, (isSelected ? 16 : 13) * cam.zoom)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji"`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.device.glyphIcon, posX, posY);
        }

        if (cam.zoom > 0.35) {
          ctx.font = `600 ${Math.max(10, (isSelected ? 12 : 11) * cam.zoom)}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const isExpanded =
            isSelected ||
            isHovered ||
            isInCurrentExperiment ||
            (layoutMode === 'focal' && focalDirectNeighborIds.has(n.device.id));
          const label = isExpanded
            ? userMode === 'student'
              ? n.device.nameStudent
              : n.device.nameVi
            : n.device.shortKeyword || (userMode === 'student' ? n.device.nameStudent : n.device.nameVi);

          const labelWidth = ctx.measureText(label).width;
          const padH = 7 * cam.zoom;
          const bw = labelWidth + padH * 2;
          const bh = Math.max(18, 19 * cam.zoom);

          let bx = posX - bw / 2;
          let by = posY + r + 7 * cam.zoom;

          if (layoutMode === 'circular' && !isSelected) {
            const len = Math.hypot(n.x, n.y) || 1;
            const ux = n.x / len;
            const uy = n.y / len;
            if (uy < -0.42) {
              by = posY - r - bh - 6 * cam.zoom;
              bx = posX - bw / 2 + ux * 10 * cam.zoom;
            } else if (uy > 0.42) {
              by = posY + r + 6 * cam.zoom;
              bx = posX - bw / 2 + ux * 10 * cam.zoom;
            } else if (ux > 0) {
              bx = posX + r + 8 * cam.zoom;
              by = posY - bh / 2 + uy * 8 * cam.zoom;
            } else {
              bx = posX - r - bw - 8 * cam.zoom;
              by = posY - bh / 2 + uy * 8 * cam.zoom;
            }
          } else if (layoutMode === 'focal' && !isSelected) {
            if (n.x < -40) {
              bx = posX - r - bw - 8 * cam.zoom;
              by = posY - bh / 2;
            } else if (n.x > 40) {
              bx = posX + r + 8 * cam.zoom;
              by = posY - bh / 2;
            } else if (n.y < 0) {
              by = posY - r - bh - 7 * cam.zoom;
            }
          }

          ctx.fillStyle = isSelected
            ? 'rgba(15, 23, 42, 0.98)'
            : mapTheme === 'transparent'
              ? 'rgba(6, 10, 21, 0.94)'
              : 'rgba(9, 14, 28, 0.92)';
          ctx.strokeStyle = isSelected
            ? '#38bdf8'
            : isInActiveScene
              ? '#10b981'
              : isHovered
                ? '#e2e8f0'
                : mapTheme === 'transparent'
                  ? 'rgba(148, 163, 184, 0.75)'
                  : 'rgba(100, 116, 139, 0.55)';
          ctx.lineWidth = isSelected || isHovered ? 1.6 : 1.1;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 5);
          else ctx.rect(bx, by, bw, bh);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isSelected || isHovered ? '#ffffff' : '#f1f5f9';
          ctx.fillText(label, bx + bw / 2, by + bh / 2);
        }

        ctx.restore();
      }

      animFrameIdRef.current = requestAnimationFrame(render);
    };

    animFrameIdRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [
    isOpen,
    edgesToRender,
    filteredNodeIds,
    focalDirectNeighborIds,
    focusDirectOnly,
    selectedNode,
    hoveredNode,
    selectedEdge,
    hoveredEdge,
    selectedExperiment,
    activeSceneIdSet,
    isFiringSignal,
    userMode,
    mapTheme,
    layoutMode,
    viewPresentation,
    isMinimized,
  ]);

  // Căn giữa camera mượt mà
  const handleResetCamera = () => {
    cameraRef.current = { x: 0, y: 0, zoom: 1 };
    setChallengeFeedback(null);
    if (canvasRef.current) {
      computeTargetPositions(
        canvasRef.current.width,
        canvasRef.current.height,
        layoutMode,
        selectedNode?.id ?? null,
      );
    }
  };

  // Dò tìm sợi dây liên kết nhân quả tại tọa độ chuột (O(1) tra cứu nút)
  const findEdgeAtScreenPoint = useCallback(
    (mx: number, my: number, width: number, height: number): NeuralSynapseEdge | null => {
      const cam = cameraRef.current;
      const nodeMap = nodeByIdMapRef.current;
      let bestEdge: NeuralSynapseEdge | null = null;
      let bestDistSq = 11 * 11;

      for (let i = 0; i < NEURAL_SYNAPSE_EDGES.length; i++) {
        const edge = NEURAL_SYNAPSE_EDGES[i];
        if (!filteredNodeIds.has(edge.source) || !filteredNodeIds.has(edge.target)) continue;
        if (
          selectedNode &&
          focusDirectOnly &&
          edge.source !== selectedNode.id &&
          edge.target !== selectedNode.id
        ) {
          continue;
        }
        const sem =
          selectedNode && (edge.source === selectedNode.id || edge.target === selectedNode.id)
            ? resolveFocalEdgeFlow(edge, selectedNode.id)
            : null;
        const fallbackSem = sem ? null : resolveEdgeFlowSemantics(edge);
        const src = nodeMap.get(sem ? sem.flowFromId : fallbackSem!.actingId);
        const tgt = nodeMap.get(sem ? sem.flowToId : fallbackSem!.dependentId);
        if (!src || !tgt) continue;

        const sx = (src.x - cam.x) * cam.zoom + width * 0.5;
        const sy = (src.y - cam.y) * cam.zoom + height * 0.5;
        const tx = (tgt.x - cam.x) * cam.zoom + width * 0.5;
        const ty = (tgt.y - cam.y) * cam.zoom + height * 0.5;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const curvature = Math.min(dist * 0.12, 32);
        const cx = (sx + tx) * 0.5 - (dy / dist) * curvature;
        const cy = (sy + ty) * 0.5 + (dx / dist) * curvature;

        // Lấy mẫu nhanh 9 điểm trên đường cong Bezier bậc 2
        for (let step = 1; step <= 9; step++) {
          const t = step / 10;
          const omt = 1 - t;
          const px = omt * omt * sx + 2 * omt * t * cx + t * t * tx;
          const py = omt * omt * sy + 2 * omt * t * cy + t * t * ty;
          const dSq = (px - mx) * (px - mx) + (py - my) * (py - my);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestEdge = edge;
          }
        }
      }
      return bestEdge;
    },
    [filteredNodeIds, focusDirectOnly, selectedNode],
  );

  // Xử lý chuột & chạm cảm ứng: Nhấp thiết bị -> chuyển trọng tâm; Nhấp sợi dây -> mở Popup Định luật + đọc giọng nói; Kéo thiết bị -> lôi ra Bàn 3D!
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const cam = cameraRef.current;
    const wx = (mx - canvas.width / 2) / cam.zoom + cam.x;
    const wy = (my - canvas.height / 2) / cam.zoom + cam.y;

    const clicked = nodesRef.current.find((n) => {
      if (!filteredNodeIds.has(n.device.id)) return false;
      if (selectedNode && focusDirectOnly && !focalDirectNeighborIds.has(n.device.id)) return false;
      const hitR = (selectedNode?.id === n.device.id ? Math.max(n.radius + 6, 26) : n.radius) + 8;
      const dx = n.x - wx;
      const dy = n.y - wy;
      return dx * dx + dy * dy <= hitR * hitR;
    });

    if (clicked) {
      edgeClickCandidateRef.current = null;
      emptyCanvasClickRef.current = null;
      pointerDownNodeRef.current = {
        node: clicked.device,
        startX: e.clientX,
        startY: e.clientY,
        isDraggingNode: false,
      };
      return;
    }

    const hitEdge = findEdgeAtScreenPoint(mx, my, canvas.width, canvas.height);
    edgeClickCandidateRef.current = hitEdge
      ? { edge: hitEdge, startX: e.clientX, startY: e.clientY, mx, my }
      : null;

    // Đánh dấu click ra vùng trống ngoài sơ đồ để khi thả chuột không kéo -> tắt sơ đồ & về không gian mô phỏng 3D
    emptyCanvasClickRef.current =
      !hitEdge && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;

    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    cameraStartRef.current = { x: cam.x, y: cam.y };
  };

  const isClientPointOverDropZone = (clientX: number, clientY: number): boolean => {
    const dz = dropZoneRef.current;
    if (!dz) return false;
    const r = dz.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  };

  const syncLeaderLine = useCallback(
    (edgeArg?: NeuralSynapseEdge | null, posArg?: { x: number; y: number } | null) => {
      const edge = edgeArg !== undefined ? edgeArg : selectedEdgeRef.current;
      const pos = posArg !== undefined ? posArg : edgePopupPosRef.current;
      const canvas = canvasRef.current;
      if (!edge || !pos || !canvas) {
        setLeaderLineCoords(null);
        return;
      }
      const srcSim = nodeByIdMapRef.current.get(edge.source);
      const tgtSim = nodeByIdMapRef.current.get(edge.target);
      if (!srcSim || !tgtSim) {
        setLeaderLineCoords(null);
        return;
      }
      const cam = cameraRef.current;
      const midWx = (srcSim.x + tgtSim.x) * 0.5;
      const midWy = (srcSim.y + tgtSim.y) * 0.5;
      const sx = (midWx - cam.x) * cam.zoom + canvas.width * 0.5;
      const sy = (midWy - cam.y) * cam.zoom + canvas.height * 0.5;
      const boxW = edgePopupRef.current?.offsetWidth ?? 330;
      const boxH = edgePopupRef.current?.offsetHeight ?? 180;
      const anchorX = Math.max(pos.x, Math.min(pos.x + boxW, sx));
      const anchorY = Math.max(pos.y, Math.min(pos.y + boxH, sy));
      setLeaderLineCoords({ x1: sx, y1: sy, x2: anchorX, y2: anchorY });
    },
    [],
  );

  const handlePopupPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!edgePopupPosRef.current) return;
    e.stopPropagation();
    popupDragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: edgePopupPosRef.current.x,
      origY: edgePopupPosRef.current.y,
    };
  };

  useEffect(() => {
    if (!isOpen || isMinimized) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (popupDragRef.current) {
        const canvas = canvasRef.current;
        const cw = canvas?.width ?? 960;
        const ch = canvas?.height ?? 620;
        const boxW = edgePopupRef.current?.offsetWidth ?? 330;
        const boxH = edgePopupRef.current?.offsetHeight ?? 180;
        const nx = Math.max(
          8,
          Math.min(cw - boxW - 8, popupDragRef.current.origX + (e.clientX - popupDragRef.current.startClientX)),
        );
        const ny = Math.max(
          8,
          Math.min(ch - boxH - 8, popupDragRef.current.origY + (e.clientY - popupDragRef.current.startClientY)),
        );
        const nextPos = { x: nx, y: ny };
        edgePopupPosRef.current = nextPos;
        setEdgePopupPos(nextPos);
        syncLeaderLine(selectedEdgeRef.current, nextPos);
        return;
      }

      const downNode = pointerDownNodeRef.current;
      if (!downNode || !downNode.isDraggingNode) return;
      setDraggedNodeGhost({
        node: downNode.node,
        x: e.clientX,
        y: e.clientY,
        overDropZone: true,
      });
      window.dispatchEvent(
        new CustomEvent('openlab:neural-drag-preview', {
          detail: {
            assetId: downNode.node.assetId,
            nodeId: downNode.node.id,
            clientX: e.clientX,
            clientY: e.clientY,
            isDragging: true,
          },
        }),
      );
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      if (popupDragRef.current) {
        popupDragRef.current = null;
        return;
      }
      const downNode = pointerDownNodeRef.current;
      if (downNode && downNode.isDraggingNode) {
        pointerDownNodeRef.current = null;
        isDraggingRef.current = false;
        setDraggedNodeGhost(null);
        setIsDraggingToScene(false);
        window.dispatchEvent(
          new CustomEvent('openlab:neural-drag-preview', {
            detail: {
              assetId: downNode.node.assetId,
              nodeId: downNode.node.id,
              clientX: e.clientX,
              clientY: e.clientY,
              isDragging: false,
            },
          }),
        );
        window.dispatchEvent(
          new CustomEvent('openlab:neural-drag-drop', {
            detail: {
              assetId: downNode.node.assetId,
              nodeId: downNode.node.id,
              clientX: e.clientX,
              clientY: e.clientY,
            },
          }),
        );
        audioFX.playSuccessChime();
        setSpawnToast(`Đã đặt "${downNode.node.nameStudent}" xuống đúng vị trí trên Bàn 3D!`);
        window.setTimeout(() => setSpawnToast(null), 2400);
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
    };
  }, [isOpen, isMinimized, syncLeaderLine]);

  // Phím Escape phân tầng: Hủy kéo thả -> Đóng hộp chú thích cạnh -> Đóng ngăn chi tiết -> Đóng cửa sổ mạng
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isDraggingToScene || pointerDownNodeRef.current?.isDraggingNode) {
        e.preventDefault();
        pointerDownNodeRef.current = null;
        setIsDraggingToScene(false);
        setDraggedNodeGhost(null);
        window.dispatchEvent(
          new CustomEvent('openlab:neural-drag-preview', {
            detail: { isDragging: false },
          }),
        );
      } else if (selectedEdgeRef.current) {
        e.preventDefault();
        selectedEdgeRef.current = null;
        setSelectedEdge(null);
        setEdgePopupPos(null);
        setLeaderLineCoords(null);
        audioFX.stopSpeech();
      } else if (showDetailDrawer) {
        e.preventDefault();
        setShowDetailDrawer(false);
      } else {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isMinimized, isDraggingToScene, showDetailDrawer, onClose]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Nếu đang giữ chuột trên một nút thiết bị và kéo đi >= 10px -> kích hoạt kéo-thả 3D xuyên nền kèm vòng ngắm!
    const downNode = pointerDownNodeRef.current;
    if (downNode) {
      const distMoved = Math.hypot(e.clientX - downNode.startX, e.clientY - downNode.startY);
      if (downNode.isDraggingNode || distMoved >= 10) {
        if (!downNode.isDraggingNode) {
          downNode.isDraggingNode = true;
          setIsDraggingToScene(true);
        }
        setDraggedNodeGhost({
          node: downNode.node,
          x: e.clientX,
          y: e.clientY,
          overDropZone: true,
        });
        window.dispatchEvent(
          new CustomEvent('openlab:neural-drag-preview', {
            detail: {
              assetId: downNode.node.assetId,
              nodeId: downNode.node.id,
              clientX: e.clientX,
              clientY: e.clientY,
              isDragging: true,
            },
          }),
        );
        canvas.style.cursor = 'grabbing';
        return;
      }
      return;
    }

    if (isDraggingRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 6) {
        edgeClickCandidateRef.current = null;
        emptyCanvasClickRef.current = null;
      }
      cameraRef.current.x = cameraStartRef.current.x - dx / cameraRef.current.zoom;
      cameraRef.current.y = cameraStartRef.current.y - dy / cameraRef.current.zoom;
      if (selectedEdgeRef.current) {
        syncLeaderLine();
      }
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cam = cameraRef.current;
    const wx = (mx - canvas.width / 2) / cam.zoom + cam.x;
    const wy = (my - canvas.height / 2) / cam.zoom + cam.y;

    const hov = nodesRef.current.find((n) => {
      if (!filteredNodeIds.has(n.device.id)) return false;
      if (selectedNode && focusDirectOnly && !focalDirectNeighborIds.has(n.device.id)) return false;
      const hitR = (selectedNode?.id === n.device.id ? Math.max(n.radius + 6, 26) : n.radius) + 8;
      const dx = n.x - wx;
      const dy = n.y - wy;
      return dx * dx + dy * dy <= hitR * hitR;
    });

    setHoveredNode(hov ? hov.device : null);
    if (!hov) {
      const hovEdge = findEdgeAtScreenPoint(mx, my, canvas.width, canvas.height);
      setHoveredEdge(hovEdge);
      canvas.style.cursor = hovEdge ? 'pointer' : 'grab';
    } else {
      setHoveredEdge(null);
      canvas.style.cursor = 'pointer';
    }
  };

  const handlePointerLeave = () => {
    emptyCanvasClickRef.current = null;
    handlePointerUp(undefined, true);
  };

  const handlePointerUp = (
    e?: React.PointerEvent<HTMLCanvasElement>,
    isLeave = false,
  ) => {
    const downNode = pointerDownNodeRef.current;
    const edgeCandidate = edgeClickCandidateRef.current;
    const emptyClickStart = emptyCanvasClickRef.current;
    // Nếu đang kéo xuyên nền thì để window pointerup xử lý dứt điểm (tránh rơi sự kiện khi con trỏ rời canvas)
    if (downNode?.isDraggingNode) {
      return;
    }
    pointerDownNodeRef.current = null;
    edgeClickCandidateRef.current = null;
    emptyCanvasClickRef.current = null;
    isDraggingRef.current = false;

    if (downNode) {
      // Nhấp gọn lên nút thiết bị -> đóng popup dây (nếu có) & chuyển trọng tâm nhân quả liên tục!
      setSelectedEdge(null);
      setEdgePopupPos(null);
      setLeaderLineCoords(null);
      audioFX.playNodeClick();
      if (challengeMode && selectedNode && selectedNode.id !== downNode.node.id) {
        const isConnected = NEURAL_SYNAPSE_EDGES.some(
          (edge) =>
            (edge.source === selectedNode.id && edge.target === downNode.node.id) ||
            (edge.target === selectedNode.id && edge.source === downNode.node.id),
        );
        if (isConnected) {
          setChallengeScore((s) => s + 10);
          setChallengeFeedback(
            `CHÍNH XÁC! ${selectedNode.nameStudent} kết nối chuẩn với ${downNode.node.nameStudent}! (+10 điểm)`,
          );
          audioFX.playSuccessChime();
        } else {
          setChallengeFeedback(
            `Chưa đúng! ${selectedNode.nameStudent} và ${downNode.node.nameStudent} không trực tiếp ghép nối.`,
          );
          audioFX.playErrorBuzz();
        }
      }
      focusNodeAndTraverse(downNode.node);
      setDraggedNodeGhost(null);
      return;
    }

    // Nhấp gọn lên sợi dây liên kết nhân quả -> Mở Popup Định luật kéo tự do + Đường chỉ dẫn SVG!
    if (edgeCandidate && canvasRef.current) {
      const edge = edgeCandidate.edge;
      const cw = canvasRef.current.width || 900;
      const ch = canvasRef.current.height || 600;
      const px = Math.max(14, Math.min(cw - 350, edgeCandidate.mx - 165));
      const py = Math.max(14, Math.min(ch - 260, edgeCandidate.my - 110));
      const nextPos = { x: px, y: py };
      setSelectedEdge(edge);
      setEdgePopupPos(nextPos);
      selectedEdgeRef.current = edge;
      edgePopupPosRef.current = nextPos;
      syncLeaderLine(edge, nextPos);
      const law = PHYSICAL_LAW_MAPPINGS[edge.type];
      audioFX.playSynapseGuide(edge.type, edge.studentCausal || law?.actionVerb || edge.causalRule);
      setDraggedNodeGhost(null);
      return;
    }

    // Nhấp ra vùng trống bên ngoài nút & dây -> Tắt sơ đồ nơ-ron & chuyển thẳng về không gian mô phỏng 3D!
    if (
      !isLeave &&
      emptyClickStart &&
      e &&
      Math.hypot(e.clientX - emptyClickStart.x, e.clientY - emptyClickStart.y) <= 6
    ) {
      setDraggedNodeGhost(null);
      onClose();
      return;
    }

    setDraggedNodeGhost(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    cameraRef.current.zoom = Math.max(0.25, Math.min(3.2, cameraRef.current.zoom * factor));
    if (selectedEdgeRef.current) {
      syncLeaderLine();
    }
  };

  const handleZoomIn = () => {
    cameraRef.current.zoom = Math.min(3.2, cameraRef.current.zoom * 1.2);
    audioFX.playNodeClick();
    if (selectedEdgeRef.current) {
      syncLeaderLine();
    }
  };

  const handleZoomOut = () => {
    cameraRef.current.zoom = Math.max(0.25, cameraRef.current.zoom / 1.2);
    audioFX.playNodeClick();
    if (selectedEdgeRef.current) {
      syncLeaderLine();
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cam = cameraRef.current;
    const wx = (mx - canvas.width / 2) / cam.zoom + cam.x;
    const wy = (my - canvas.height / 2) / cam.zoom + cam.y;
    const hit = nodesRef.current.find((n) => {
      if (!filteredNodeIds.has(n.device.id)) return false;
      const dx = n.x - wx;
      const dy = n.y - wy;
      return dx * dx + dy * dy <= (n.radius + 8) * (n.radius + 8);
    });
    if (hit) {
      handleSpawnDeviceOut(hit.device, false);
    } else {
      handleResetCamera();
    }
  };

  const selectedNodeDetails = useMemo(() => {
    if (!selectedNode) return null;
    const measureOut: Array<{ edge: NeuralSynapseEdge; neighborId: string }> = [];
    const dependIn: Array<{ edge: NeuralSynapseEdge; neighborId: string }> = [];
    for (let i = 0; i < NEURAL_SYNAPSE_EDGES.length; i++) {
      const e = NEURAL_SYNAPSE_EDGES[i];
      if (e.source !== selectedNode.id && e.target !== selectedNode.id) continue;
      const neighborId = e.source === selectedNode.id ? e.target : e.source;
      const flow = resolveFocalEdgeFlow(e, selectedNode.id);
      if (flow.role === 'measure_out') {
        measureOut.push({ edge: e, neighborId });
      } else {
        dependIn.push({ edge: e, neighborId });
      }
    }
    return { measureOut, dependIn };
  }, [selectedNode]);

  const trailNodes = useMemo(
    () =>
      localTrailIds
        .map((id) => resolveNeuralNode(id))
        .filter((n): n is NeuralDeviceNode => n !== null),
    [localTrailIds],
  );

  if (!isOpen || isMinimized) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-150 ${
        isDraggingToScene
          ? 'bg-transparent p-0 pointer-events-none'
          : mapTheme === 'transparent'
            ? 'bg-transparent p-0'
            : isFullScreen
              ? 'bg-slate-950/90 p-0'
              : 'bg-slate-950/75 p-2 md:p-4'
      }`}
    >
      <div
        className={`relative flex flex-col overflow-hidden text-slate-200 transition-opacity duration-150 ${
          isDraggingToScene
            ? 'w-full h-full bg-transparent border-transparent shadow-none opacity-0 pointer-events-none'
            : mapTheme === 'transparent'
              ? 'w-screen h-screen rounded-none border-0 bg-transparent shadow-none'
              : isFullScreen
                ? 'w-screen h-screen rounded-none border-0 bg-[#080D1A]/98 shadow-none'
                : 'w-full h-[96vh] max-w-7xl bg-[#080D1A]/96 border border-slate-700/80 rounded-2xl shadow-2xl'
        }`}
      >
        
        {/* HEADER BAR (Tối giản, không dùng backdrop-blur gây giật) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b ${
            mapTheme === 'transparent'
              ? 'border-sky-400/25 bg-[#0B1222]/85'
              : 'border-slate-800 bg-[#0B1222]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-base shrink-0">
              🧠
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white truncate">
                  {selectedNode
                    ? `Mạng Nhân quả: ${userMode === 'student' ? selectedNode.nameStudent : selectedNode.nameVi}`
                    : userMode === 'student'
                      ? 'Mạng lưới liên kết nhân quả thiết bị KHTN'
                      : 'Mạng Nơ-ron Nhân quả OpenLab 3D'}
                </h2>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Nhấp nút để chuyển trọng tâm liên tiếp · Kéo nút thả vào vùng bàn 3D để lôi thiết bị ra thực tế
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Bộ chuyển đổi nền trực tiếp: Nền đen <-> Không nền (trong suốt hoàn toàn trên phòng 3D) */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#060A14] border border-slate-700/80 text-[11px]">
              <button
                type="button"
                onClick={() => handleChangeMapTheme('dark')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  mapTheme === 'dark'
                    ? 'bg-slate-700 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Hiển thị trên nền đen lưới đậm"
              >
                Nền đen
              </button>
              <button
                type="button"
                onClick={() => handleChangeMapTheme('transparent')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  mapTheme === 'transparent'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Chế độ Không nền — hiển thị mạng nơ-ron nổi trực tiếp trên phòng lab 3D"
              >
                Không nền
              </button>
            </div>

            {/* Bộ chuyển đổi 2 chế độ: Trong không gian 3D <-> Nền Mạng Nhân quả */}
            {onSwitchToSpatialMode && (
              <div className="flex items-center p-0.5 rounded-lg bg-[#060A14] border border-slate-700/80 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedNode?.id ?? localTrailIds[localTrailIds.length - 1] ?? NEURAL_DEVICE_NODES[0]?.id ?? '';
                    onSwitchToSpatialMode(targetId, localTrailIds);
                  }}
                  className="px-2.5 py-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Trong không gian 3D
                </button>
                <button
                  type="button"
                  className="px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Nền Mạng Nhân quả
                </button>
              </div>
            )}

            {/* Chế độ bố cục Trọng tâm / Vòng tròn / Đa tầng */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#060A14] border border-slate-800 text-[11px]">
              {([
                { id: 'focal', label: 'Trọng tâm' },
                { id: 'circular', label: 'Toàn mạng' },
                { id: 'neural_layers', label: 'Đa tầng' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLayoutMode(item.id);
                    if (item.id === 'focal' && selectedNode) {
                      cameraRef.current = { x: 0, y: 0, zoom: 1 };
                    }
                  }}
                  className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    layoutMode === item.id
                      ? 'bg-sky-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {selectedNode && (
              <button
                type="button"
                onClick={() => setFocusDirectOnly((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  focusDirectOnly
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Chỉ hiển thị thiết bị liên kết trực tiếp với trọng tâm để dễ quan sát"
              >
                {focusDirectOnly ? 'Đang lọc: Liên kết trực tiếp' : 'Lọc liên kết trực tiếp'}
              </button>
            )}

            {/* Chuyển đổi hiển thị: Bản đồ đồ thị <-> Bảng tra cứu trợ năng */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#060A14] border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setViewPresentation('cosmos_canvas')}
                className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  viewPresentation === 'cosmos_canvas'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Bản đồ
              </button>
              <button
                type="button"
                onClick={() => setViewPresentation('accessible_table')}
                className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  viewPresentation === 'accessible_table'
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Bảng tra cứu
              </button>
            </div>

            {!isSidebarOpen && (
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Bài thực hành
              </button>
            )}

            {/* Dual-Mode Học sinh / Chuyên gia */}
            <div className="flex rounded-lg bg-[#060A14] p-0.5 border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setUserMode('student')}
                className={`px-2 py-1 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  userMode === 'student' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Học sinh
              </button>
              <button
                type="button"
                onClick={() => setUserMode('expert')}
                className={`px-2 py-1 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  userMode === 'expert' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Chuyên gia
              </button>
            </div>

            {/* Bộ lọc khối lớp */}
            <div className="hidden xl:flex rounded-lg bg-[#060A14] p-0.5 border border-slate-800 text-[11px]">
              {(['ALL', 'grade6', 'grade7', 'grade8', 'grade9'] as const).map((gr) => (
                <button
                  key={gr}
                  type="button"
                  onClick={() => setSelectedGrade(gr)}
                  className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedGrade === gr ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {gr === 'ALL' ? 'Tất cả' : `Lớp ${gr.slice(5)}`}
                </button>
              ))}
            </div>

            {/* Mini game thử thách */}
            <button
              type="button"
              onClick={() => {
                setChallengeMode((prev) => !prev);
                setChallengeFeedback(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                challengeMode
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {challengeMode ? `Thử thách: ${challengeScore}đ` : 'Thử thách'}
            </button>

            <button
              type="button"
              onClick={() => setIsFullScreen((v) => !v)}
              className="px-2.5 h-8 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 flex items-center justify-center text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title={isFullScreen ? 'Thu về cửa sổ tiêu chuẩn' : 'Mở rộng toàn màn hình'}
            >
              {isFullScreen ? 'Thu cửa sổ' : 'Toàn màn hình'}
            </button>

            {onMinimize && (
              <button
                type="button"
                onClick={onMinimize}
                className="px-2.5 h-8 rounded-lg bg-slate-900 border border-sky-500/45 hover:bg-sky-600/30 text-sky-200 flex items-center justify-center text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                title="Thu nhỏ xuống góc màn hình để thao tác trên bàn 3D"
              >
                Thu nhỏ
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 hover:bg-rose-600/80 hover:border-rose-500 text-slate-300 hover:text-white flex items-center justify-center transition-colors text-xs cursor-pointer shrink-0"
              title="Đóng và quay về phòng Lab 3D (Esc)"
            >
              ✕
            </button>
          </div>
        </div>

        {/* THANH CHUỖI KHÁM PHÁ NHÂN QUẢ (BREADCRUMB TRAIL) */}
        {trailNodes.length > 0 && (
          <div
            className={`px-5 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto text-[11px] ${
              mapTheme === 'transparent'
                ? 'border-sky-400/20 bg-[#090F1D]/78'
                : 'border-slate-800/80 bg-[#090F1D]'
            }`}
          >
            <span className="text-slate-400 font-medium whitespace-nowrap shrink-0">
              Chuỗi đã duyệt:
            </span>
            {trailNodes.map((node, idx) => {
              const isCurrent = selectedNode?.id === node.id;
              return (
                <React.Fragment key={`${node.id}-${idx}`}>
                  {idx > 0 && <span className="text-slate-600">→</span>}
                  <button
                    type="button"
                    onClick={() => focusNodeAndTraverse(node)}
                    className={`px-2 py-0.5 rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-sky-500/20 text-sky-200 font-semibold border border-sky-400/45'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {node.shortKeyword || node.nameStudent}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* WORKSPACE BODY */}
        <div className="relative flex-1 flex overflow-hidden">
          
          {/* THANH ĐIỀU HƯỚNG TRÁI: DANH SÁCH BÀI THỰC HÀNH SGK */}
          <div
            className={`transition-all duration-200 border-r border-slate-800 bg-[#0A101E] flex flex-col p-3.5 gap-3 overflow-y-auto ${
              isSidebarOpen ? 'w-[265px] flex-shrink-0' : 'w-0 p-0 overflow-hidden border-none opacity-0 pointer-events-none'
            }`}
          >
            {/* Tiêu đề thanh trái & Nút thu gọn */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                <span>🔬</span>
                <span>Bài Thực Hành SGK</span>
              </span>
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="text-[10px] text-slate-400 hover:text-white px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 flex items-center gap-1 transition-all"
                title="Thu gọn bảng để mở rộng sơ đồ nơ-ron"
              >
                <span>◀ Thu gọn</span>
              </button>
            </div>

            {/* Thanh tìm kiếm */}
            <div className="relative">
              <input
                type="text"
                placeholder="🔍 Tìm bài hoặc dụng cụ..."
                value={searchKeyword}
                onChange={e => setSearchKeyword(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-900/90 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              {searchKeyword && (
                <button
                  onClick={() => setSearchKeyword('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Danh sách bài thực hành SGK (Chỉ hiển thị tên bài hoặc tên thí nghiệm, không hiển thị bước làm rối) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Danh Mục Bài Học ({filteredExperiments.length})
                </span>
                {selectedExperiment && (
                  <button
                    onClick={() => setSelectedExperiment(null)}
                    className="text-[10px] text-rose-400 hover:text-rose-300 underline"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                {filteredExperiments.map(cluster => {
                  const isActive = selectedExperiment?.id === cluster.id;
                  return (
                    <div
                      key={cluster.id}
                      onClick={() => {
                        if (isActive) {
                          setSelectedExperiment(null);
                        } else {
                          setSelectedExperiment(cluster);
                          setSelectedNode(null);
                          audioFX.playNodeClick();
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        isActive
                          ? 'bg-indigo-600/30 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.25)] text-white'
                          : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="font-semibold text-[11.5px] leading-snug">
                        {cluster.title}
                      </div>
                      <div className="flex items-center gap-1.5 mt-2">
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-indigo-500/25 border border-indigo-400/30 text-indigo-300 font-medium">
                          {cluster.grade}
                        </span>
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          {cluster.subject}
                        </span>
                        <span className="text-[9.5px] text-slate-500 ml-auto">
                          {cluster.deviceIds.length} dụng cụ
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* KHU VỰC TRUNG TÂM: BẢN ĐỒ ĐỒ THỊ 60 FPS HOẶC BẢNG TRA CỨU TRỢ NĂNG */}
          <div className="relative flex-1 bg-transparent overflow-hidden">
            {viewPresentation === 'accessible_table' ? (
              <div
                className="w-full h-full overflow-y-auto p-4 md:p-6 bg-[#070B14] text-slate-100"
                role="region"
                aria-label="Bảng tra cứu mạng lưới thiết bị và liên kết nhân quả"
              >
                <div className="max-w-5xl mx-auto space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Bảng Tra Cứu Mạng Lưới Thiết Bị ({filteredNodes.length} thiết bị)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Hỗ trợ điều hướng bàn phím — Nhấp chọn thiết bị để đặt làm trọng tâm hoặc lôi trực tiếp ra bàn 3D.
                      </p>
                    </div>
                    <input
                      type="text"
                      placeholder="Lọc nhanh tên thiết bị..."
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      className="w-64 px-3 py-1.5 text-xs rounded-lg bg-[#0F172A] border border-slate-700 text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredNodes.map((dev) => {
                      const catMeta = CATEGORY_META[dev.category];
                      const outCount = NEURAL_SYNAPSE_EDGES.filter((e) => e.source === dev.id).length;
                      const inCount = NEURAL_SYNAPSE_EDGES.filter((e) => e.target === dev.id).length;
                      const isSel = selectedNode?.id === dev.id;
                      const inScene =
                        activeSceneIdSet.has(dev.assetId) || activeSceneIdSet.has(dev.id);
                      return (
                        <div
                          key={dev.id}
                          tabIndex={0}
                          role="button"
                          onClick={() => focusNodeAndTraverse(dev)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              focusNodeAndTraverse(dev);
                            }
                          }}
                          className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-400 ${
                            isSel
                              ? 'bg-sky-950/50 border-sky-400'
                              : 'bg-[#0B1222] border-slate-800 hover:border-sky-500/50'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="text-xl p-1.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                              {dev.glyphIcon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-white">
                                  {userMode === 'student' ? dev.nameStudent : dev.nameVi}
                                </span>
                                {inScene && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                                    Trên bàn 3D
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-slate-400 mt-0.5">
                                {userMode === 'student' ? catMeta.studentName : catMeta.name} ·{' '}
                                {dev.grades.map((g) => g.replace('grade', 'Lớp ')).join(', ')}
                              </div>
                              <div className="flex items-center gap-3 mt-1.5 text-[10.5px] font-mono">
                                <span className="text-sky-400">→ Tác động: {outCount}</span>
                                <span className="text-purple-400">← Đầu vào: {inCount}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSpawnDeviceOut(dev, false);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            + Ra bàn
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerLeave}
                onWheel={handleWheel}
                onContextMenu={handleContextMenu}
                className="w-full h-full block"
              />
            )}

            {/* ĐƯỜNG CHỈ DẪN ĐỘNG SVG NỐI HỘP CHÚ THÍCH VỀ TRUNG ĐIỂM DÂY SYNAPSE */}
            {viewPresentation === 'cosmos_canvas' && selectedEdge && leaderLineCoords && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-30"
                aria-hidden="true"
              >
                <line
                  x1={leaderLineCoords.x1}
                  y1={leaderLineCoords.y1}
                  x2={leaderLineCoords.x2}
                  y2={leaderLineCoords.y2}
                  stroke="#fbbf24"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  strokeOpacity={0.9}
                />
                <circle
                  cx={leaderLineCoords.x1}
                  cy={leaderLineCoords.y1}
                  r={4.5}
                  fill="#fbbf24"
                  stroke="#091122"
                  strokeWidth={1.5}
                />
              </svg>
            )}

            {/* POPUP PHÂN TÍCH ĐỊNH LUẬT & NHÂN QUẢ KHI NHẤP TRỰC TIẾP LÊN SỢI DÂY LIÊN KẾT (KÉO TỰ DO) */}
            {viewPresentation === 'cosmos_canvas' && selectedEdge && edgePopupPos && (() => {
              const src = NEURAL_DEVICE_NODES.find((n) => n.id === selectedEdge.source);
              const tgt = NEURAL_DEVICE_NODES.find((n) => n.id === selectedEdge.target);
              const sMeta = SYNAPSE_META[selectedEdge.type];
              const lawMeta = PHYSICAL_LAW_MAPPINGS[selectedEdge.type];
              return (
                <div
                  ref={edgePopupRef}
                  style={{ left: `${edgePopupPos.x}px`, top: `${edgePopupPos.y}px` }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute z-40 w-[340px] max-w-[calc(100vw-28px)] rounded-xl bg-[#091122] border border-amber-400/70 p-3 shadow-2xl space-y-2 text-xs text-slate-100"
                >
                  <div
                    onPointerDown={handlePopupPointerDown}
                    className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800 cursor-grab active:cursor-grabbing select-none"
                    title="Kéo tiêu đề này để di chuyển hộp chú thích"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wide text-amber-300 truncate">
                      {userMode === 'student' ? sMeta?.studentName : sMeta?.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() =>
                          audioFX.playSynapseGuide(
                            selectedEdge.type,
                            selectedEdge.studentCausal || lawMeta?.actionVerb || selectedEdge.causalRule,
                          )
                        }
                        className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 text-[10.5px] font-semibold cursor-pointer"
                        title="Nghe hướng dẫn bằng giọng đọc tiếng Việt"
                      >
                        🔊 Nghe
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEdge(null);
                          setEdgePopupPos(null);
                          setLeaderLineCoords(null);
                          audioFX.stopSpeech();
                        }}
                        className="w-6 h-6 rounded hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                        title="Đóng (Esc)"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#050A14] border border-slate-800 font-semibold text-white">
                    <button
                      type="button"
                      onClick={() => {
                        if (src) {
                          setSelectedEdge(null);
                          setEdgePopupPos(null);
                          focusNodeAndTraverse(src);
                        }
                      }}
                      className="flex items-center gap-1.5 truncate hover:text-sky-300 cursor-pointer"
                      title="Chuyển trọng tâm sang thiết bị nguồn"
                    >
                      <span>{src?.glyphIcon}</span>
                      <span className="truncate">{src?.nameStudent || src?.nameVi}</span>
                    </button>
                    <span className="text-amber-300 shrink-0">→</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (tgt) {
                          setSelectedEdge(null);
                          setEdgePopupPos(null);
                          focusNodeAndTraverse(tgt);
                        }
                      }}
                      className="flex items-center gap-1.5 truncate hover:text-sky-300 cursor-pointer"
                      title="Chuyển trọng tâm sang thiết bị đích"
                    >
                      <span>{tgt?.glyphIcon}</span>
                      <span className="truncate">{tgt?.nameStudent || tgt?.nameVi}</span>
                    </button>
                  </div>

                  <p className="text-[11.5px] text-slate-200 leading-relaxed">
                    {userMode === 'student' ? selectedEdge.studentCausal : selectedEdge.causalRule}
                  </p>

                  {lawMeta && (
                    <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-[10.5px] font-semibold text-sky-300">
                        {lawMeta.lawName}
                      </div>
                      <div className="text-[11px] font-mono text-amber-200">
                        {latexToUnicode(lawMeta.formula)}
                      </div>
                      <div className="text-[10px] text-slate-400 leading-snug">
                        An toàn: {lawMeta.defaultSafety}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* CHỈ BÁO SUY LUẬN VẬT LÝ TRỰC TIẾP TỪ BUS GIAO TIẾP THIẾT BỊ TRÊN BÀN 3D */}
            {liveInferences.length > 0 && viewPresentation === 'cosmos_canvas' && (
              <div className="absolute top-3 left-3 z-20 max-w-md px-3 py-2 rounded-xl bg-[#091326]/95 border border-emerald-500/45 text-xs shadow-lg space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Suy luận trực tiếp từ Bàn thí nghiệm 3D ({liveInferences.length})
                </div>
                {liveInferences.slice(0, 2).map((inf) => (
                  <div key={inf.id} className="text-[11px] text-slate-200 leading-snug">
                    <span className="font-semibold text-white">{inf.titleVi}:</span>{' '}
                    <span className="font-mono text-emerald-300">{inf.computedValueText}</span>
                  </div>
                ))}
              </div>
            )}

            {/* THÔNG BÁO THỬ THÁCH NỔI TRÊN CANVAS */}
            {challengeMode && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-xl bg-[#0B1222]/95 border border-amber-500/50 text-xs shadow-lg">
                <span className="text-amber-300 font-semibold">
                  Thử thách: <span className="text-white font-normal">Nhấp 2 thiết bị liên kết nhân quả</span>
                </span>
                <span className="text-amber-300 font-mono font-bold tabular-nums">
                  {challengeScore} điểm
                </span>
                {challengeFeedback && (
                  <span className="text-[11px] text-amber-200 pl-2 border-l border-amber-500/40">
                    {challengeFeedback}
                  </span>
                )}
              </div>
            )}

            {/* THÔNG BÁO ĐÃ LÔI THIẾT BỊ RA BÀN 3D THÀNH CÔNG */}
            {spawnToast && (
              <div className="absolute top-3 right-3 z-30 px-3.5 py-2 rounded-lg bg-emerald-950/95 border border-emerald-400/70 text-emerald-100 text-xs font-semibold shadow-lg">
                {spawnToast}
              </div>
            )}

            {/* THANH TÓM TẮT NHANH THIẾT BỊ TRỌNG TÂM (KHÔNG CHE BẢN ĐỒ — MỞ NGĂN CHI TIẾT THEO YÊU CẦU) */}
            {selectedNode && selectedNodeDetails && !showDetailDrawer && viewPresentation === 'cosmos_canvas' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#091224]/95 border border-sky-400/50 shadow-2xl text-xs max-w-[92%] pointer-events-auto">
                <span className="text-base shrink-0">{selectedNode.glyphIcon}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate max-w-[200px]">
                    {userMode === 'student' ? selectedNode.nameStudent : selectedNode.nameVi}
                  </div>
                  <div className="text-[10.5px] whitespace-nowrap flex items-center gap-2">
                    <span className="text-purple-300 font-medium">
                      ● {selectedNodeDetails.measureOut.length} đo / chạy ra
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-sky-300 font-medium">
                      ● {selectedNodeDetails.dependIn.length} phụ thuộc / chạy vào
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailDrawer(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Chi tiết
                </button>
                {(onSpawnDeviceKeepOpen || onSelectDevice) && (
                  <button
                    type="button"
                    onClick={() => handleSpawnDeviceOut(selectedNode, false)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    + Ra bàn 3D
                  </button>
                )}
              </div>
            )}

            {/* CHÚ GIẢI QUY LUẬT DÒNG HẠT (TÍM CHẠY RA · XANH CHẠY VÀO) */}
            {viewPresentation === 'cosmos_canvas' && (
              <div className="absolute bottom-14 left-4 z-20 flex flex-col gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1222]/90 border border-slate-700/75 text-[10.5px] shadow-lg pointer-events-none">
                <div className="flex items-center gap-1.5 text-purple-200 font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#a855f7] shrink-0" />
                  <span>Tím · Chạy ra: Đo được / Tác động cái khác</span>
                </div>
                <div className="flex items-center gap-1.5 text-sky-200 font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#0ea5e9] shrink-0" />
                  <span>Xanh · Chạy vào: Phụ thuộc cái khác</span>
                </div>
              </div>
            )}

            {/* VÙNG THẢ KÉO THIẾT BỊ TỪ MẠNG LƯỚI RA BÀN 3D THỰC TẾ */}
            <div
              ref={dropZoneRef}
              className="absolute bottom-3 right-3 z-20 px-3 py-2 rounded-xl border border-dashed border-slate-700/90 bg-[#0B1222]/90 text-slate-300 text-xs max-w-[235px]"
            >
              <div className="font-semibold text-[11px] text-sky-200">
                Kéo nút ra Bàn 3D · Nhấp vùng trống để quay về phòng
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Nền tự trong suốt kèm vòng ngắm 3D · Nhấn Esc để hủy
              </div>
            </div>

            {/* THANH ĐIỀU KHIỂN DƯỚI ĐÁY */}
            <div className="absolute bottom-3 left-4 z-30 flex items-center gap-1.5 p-1 rounded-xl bg-[#0B1222]/95 border border-slate-700/80 shadow-xl text-xs pointer-events-auto">
              <button
                type="button"
                onClick={handleZoomIn}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/60 flex items-center justify-center text-sm font-bold cursor-pointer"
                title="Phóng to sơ đồ"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/60 flex items-center justify-center text-sm font-bold cursor-pointer"
                title="Thu nhỏ sơ đồ"
              >
                −
              </button>
              <button
                type="button"
                onClick={handleResetCamera}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/60 flex items-center justify-center text-sm cursor-pointer"
                title="Căn giữa sơ đồ"
              >
                🎯
              </button>
              <button
                type="button"
                onClick={() => setIsFiringSignal(prev => !prev)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
                  isFiringSignal
                    ? 'bg-amber-500/20 border border-amber-400 text-amber-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700/60 opacity-60'
                }`}
                title={isFiringSignal ? 'Tạm dừng xung tín hiệu' : 'Bật xung tín hiệu'}
              >
                ⚡
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
                  !isSoundMuted
                    ? 'bg-indigo-600/30 border border-indigo-400 text-indigo-200'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700/60'
                }`}
                title={!isSoundMuted ? 'Tắt âm thanh tương tác' : 'Bật âm thanh tương tác'}
              >
                {!isSoundMuted ? '🔊' : '🔇'}
              </button>
              <button
                type="button"
                onClick={handleExportDiagramPng}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/60 flex items-center justify-center text-sm cursor-pointer"
                title="Lưu ảnh sơ đồ nơ-ron PNG"
              >
                📸
              </button>
              <button
                type="button"
                onClick={() => handleChangeMapTheme(mapTheme === 'dark' ? 'transparent' : 'dark')}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center text-sm cursor-pointer transition-colors ${
                  mapTheme === 'transparent'
                    ? 'bg-sky-600/35 border-sky-400 text-sky-100'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700/60'
                }`}
                title={`Chuyển nền (hiện tại: ${mapTheme === 'dark' ? 'Nền đen' : 'Không nền'})`}
              >
                {mapTheme === 'dark' ? '🌙' : '🪟'}
              </button>
              <button
                type="button"
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 flex items-center justify-center text-xs cursor-help"
                title={`Cuộn hoặc bấm +/- để Thu/Phóng · Nhấp nút để chuyển trọng tâm nhân quả · Kéo nút bất kỳ để đặt trực tiếp lên Bàn 3D (${NEURAL_DEVICE_NODES.length} nút · ${liveEquipmentCount + liveSpecimenCount} mục danh mục · ${NEURAL_SYNAPSE_EDGES.length} liên kết)`}
              >
                ℹ️
              </button>
            </div>
          </div>

          {/* SIDEBAR PHẢI: CHI TIẾT THIẾT BỊ NƠ-RON TRỌNG TÂM (CHỈ MỞ KHI BẤM "CHI TIẾT") */}
          {selectedNode && selectedNodeDetails && showDetailDrawer && (
            <div className="w-[315px] flex-shrink-0 border-l border-slate-800 bg-[#0A101E] flex flex-col p-4 overflow-y-auto">
              {/* Header thiết bị */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl p-1.5 rounded-xl bg-slate-900 border border-slate-800 shadow-inner">
                    {selectedNode.glyphIcon}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white leading-tight">
                      {userMode === 'student' ? selectedNode.nameStudent : selectedNode.nameVi}
                    </h3>
                    <p className="text-[10.5px] text-slate-400">
                      {userMode === 'student' ? selectedNode.nameVi : selectedNode.nameEn}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailDrawer(false)}
                  className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors text-xs cursor-pointer"
                  title="Đóng ngăn chi tiết (Esc)"
                >
                  ✕
                </button>
              </div>

              {/* Tag phân loại & lớp */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-[11px] text-slate-400">
                <span style={{ color: CATEGORY_META[selectedNode.category].color }} className="font-medium">
                  {userMode === 'student' ? CATEGORY_META[selectedNode.category].studentName : CATEGORY_META[selectedNode.category].name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-300">
                  {selectedNode.grades.map(g => g.replace('grade', 'Lớp ')).join(', ')}
                </span>
              </div>

              {/* KHUNG QUY CHUẨN & NGUYÊN LÝ (CHẮT LỌC NGẮN GỌN, SÚC TÍCH) */}
              <div className="mt-3 p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/30 space-y-2 text-[10.5px]">
                <div className="text-slate-200 leading-snug">
                  <span className="text-cyan-300 font-bold">🎯 Thao tác: </span>
                  <span>{selectedNode.description || 'Lắp ráp đúng trục và cắm tiếp điểm tương thích.'}</span>
                </div>

                {selectedNode.studentTip && (
                  <div className="text-amber-200/90 leading-snug">
                    <span className="text-amber-300 font-bold">⚠️ Lưu ý: </span>
                    <span>{selectedNode.studentTip}</span>
                  </div>
                )}

                {/* Phương trình theo NGỮ CẢNH bài đang chọn (sửa lỗi
                    Preview 03/12): một thiết bị dùng chung cho nhiều bài
                    (VD: lọ natri ở cả Na+Cl₂ và Na+H₂O) thì hiện phương
                    trình của bài đang chọn; không chọn bài nào thì liệt kê
                    cả hai kèm tên bài; thiết bị chỉ thuộc một bài hoặc có
                    công thức riêng (định luật, thước cặp, lực kế...) thì
                    hiện công thức riêng như cũ. */}
                {(() => {
                  const contextFormulas = resolveNodeContextFormulas(
                    selectedNode.id,
                    selectedExperiment?.id ?? null,
                  );
                  if (contextFormulas.length > 0) {
                    return (
                      <div className="p-1.5 rounded-lg bg-indigo-950/40 border border-indigo-500/25 text-[10px] text-indigo-200">
                        <span className="text-indigo-300 font-sans font-bold text-[9.5px] block mb-0.5">
                          📐 Phương trình {contextFormulas.length > 1 ? 'các bài dùng thiết bị này' : 'của bài đang chọn'}:
                        </span>
                        {contextFormulas.map((entry) => (
                          <div key={entry.formula} className="mt-0.5">
                            {contextFormulas.length > 1 && (
                              <span className="font-sans text-[9px] text-indigo-300/80 block">
                                • {entry.experimentTitle}:
                              </span>
                            )}
                            <span>{latexToUnicode(entry.formula)}</span>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  const nodeFormula = selectedNode.mathFormula || selectedNode.sgkFormula;
                  return nodeFormula ? (
                    <div className="p-1.5 rounded-lg bg-indigo-950/40 border border-indigo-500/25 text-[10px] text-indigo-200">
                      <span className="text-indigo-300 font-sans font-bold text-[9.5px] block mb-0.5">📐 Định luật / Công thức:</span>
                      <span>{latexToUnicode(nodeFormula)}</span>
                    </div>
                  ) : null;
                })()}
              </div>

              {/* Cổng kết nối */}
              {(selectedNode.studentPorts.length > 0 || selectedNode.ports.length > 0) && (
                <div className="mt-3">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Cổng liên kết:
                  </label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(userMode === 'student' ? selectedNode.studentPorts : selectedNode.ports).map(p => (
                      <span
                        key={p}
                        className="text-[9.5px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-emerald-300"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Dòng chạy ra (Tím — Đo được / Tác động ra thiết bị khác) */}
              <div className="mt-3">
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <span>➔</span>
                  <span>Đo được / Tác động ra (Tím · Chạy ra):</span>
                  <span className="text-[9.5px] opacity-80 font-normal">({selectedNodeDetails.measureOut.length})</span>
                </label>
                <div className="flex flex-col gap-1.5 mt-1">
                  {selectedNodeDetails.measureOut.length === 0 ? (
                    <div className="text-[10px] text-slate-500 italic p-1.5 rounded bg-slate-900/40">
                      Thiết bị này không trực tiếp đo hay cấp tác động ra ngoài
                    </div>
                  ) : (
                    selectedNodeDetails.measureOut.map(({ edge, neighborId }) => {
                      const tgt = NEURAL_DEVICE_NODES.find((n) => n.id === neighborId);
                      const meta = SYNAPSE_META[edge.type];
                      const onBench = tgt ? activeSceneIdSet.has(tgt.assetId) || activeSceneIdSet.has(tgt.id) : false;
                      return (
                        <div
                          key={edge.id}
                          onClick={() => tgt && focusNodeAndTraverse(tgt)}
                          className="p-2 rounded-lg bg-purple-950/30 hover:bg-purple-950/60 border border-purple-500/35 hover:border-purple-400 text-xs cursor-pointer transition-colors"
                          title="Nhấp để chuyển trọng tâm sang thiết bị này và xem tiếp các liên kết của nó"
                        >
                          <div className="flex items-center justify-between gap-1.5 font-semibold text-purple-200 text-[11px]">
                            <span className="truncate">{userMode === 'student' ? tgt?.nameStudent : tgt?.nameVi}</span>
                            {tgt && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSpawnDeviceOut(tgt, false);
                                }}
                                className="px-1.5 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/40 border border-purple-400/40 text-purple-200 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                title="Lôi thiết bị này ra bàn 3D"
                              >
                                {onBench ? '+ Thêm' : '+ Ra bàn'}
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-purple-300/80 mt-0.5">
                            {userMode === 'student' ? meta.studentName : meta.name}
                            {onBench ? ' · Đang trên bàn' : ''}
                          </div>
                          <p className="text-[10px] text-slate-300 mt-0.5 leading-tight">
                            {distillCausal(userMode === 'student' ? edge.studentCausal : edge.causalRule)}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Dòng chạy vào (Xanh — Phụ thuộc vào thiết bị khác) */}
              <div className="mt-3">
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <span>←</span>
                  <span>Phụ thuộc cái khác (Xanh · Chạy vào):</span>
                  <span className="text-[10px] text-slate-400 font-normal">({selectedNodeDetails.dependIn.length})</span>
                </label>
                <div className="flex flex-col gap-1.5 mt-1">
                  {selectedNodeDetails.dependIn.length === 0 ? (
                    <div className="text-[10px] text-slate-500 italic p-1.5 rounded bg-slate-900/40">
                      Không phụ thuộc thiết bị đầu vào khác
                    </div>
                  ) : (
                    selectedNodeDetails.dependIn.map(({ edge, neighborId }) => {
                      const src = NEURAL_DEVICE_NODES.find((n) => n.id === neighborId);
                      const meta = SYNAPSE_META[edge.type];
                      const onBench = src ? activeSceneIdSet.has(src.assetId) || activeSceneIdSet.has(src.id) : false;
                      return (
                        <div
                          key={edge.id}
                          onClick={() => src && focusNodeAndTraverse(src)}
                          className="p-2 rounded-lg bg-sky-950/30 hover:bg-sky-950/60 border border-sky-500/35 hover:border-sky-400 text-xs cursor-pointer transition-colors"
                          title="Nhấp để chuyển trọng tâm sang thiết bị này và xem tiếp các liên kết của nó"
                        >
                          <div className="flex items-center justify-between gap-1.5 font-semibold text-sky-200 text-[11px]">
                            <span className="truncate">{userMode === 'student' ? src?.nameStudent : src?.nameVi}</span>
                            {src && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSpawnDeviceOut(src, false);
                                }}
                                className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/40 border border-sky-400/40 text-sky-200 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                title="Lôi thiết bị này ra bàn 3D"
                              >
                                {onBench ? '+ Thêm' : '+ Ra bàn'}
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-sky-300/80 mt-0.5">
                            {userMode === 'student' ? meta.studentName : meta.name}
                            {onBench ? ' · Đang trên bàn' : ''}
                          </div>
                          <p className="text-[10px] text-slate-300 mt-0.5 leading-tight">
                            {distillCausal(userMode === 'student' ? edge.studentCausal : edge.causalRule)}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Nút lôi thiết bị từ mạng lưới ra bàn thí nghiệm 3D thực tế */}
              {(onSelectDevice || onSpawnDeviceKeepOpen) && (
                <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
                  {onSpawnDeviceKeepOpen && (
                    <button
                      type="button"
                      onClick={() => handleSpawnDeviceOut(selectedNode, false)}
                      className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11.5px] transition-colors cursor-pointer"
                    >
                      + Lôi ra Bàn 3D (Giữ mạng lưới)
                    </button>
                  )}
                  {onSelectDevice && (
                    <button
                      type="button"
                      onClick={() => handleSpawnDeviceOut(selectedNode, true)}
                      className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-medium text-[11px] transition-colors cursor-pointer"
                    >
                      Đưa ra Bàn 3D &amp; Quay về phòng Lab
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* THẺ NỔI THEO CON TRỎ KHI ĐANG KÉO THIẾT BỊ XUYÊN NỀN XUỐNG BÀN 3D */}
      {isDraggingToScene && draggedNodeGhost && (
        <div
          style={{
            transform: `translate3d(${draggedNodeGhost.x + 16}px, ${draggedNodeGhost.y - 18}px, 0)`,
          }}
          className="fixed top-0 left-0 z-[70] pointer-events-none px-3 py-1.5 rounded-lg bg-[#091224]/95 border border-sky-400 text-white text-xs font-semibold shadow-2xl flex items-center gap-2"
        >
          <span>{draggedNodeGhost.node.glyphIcon}</span>
          <span>{draggedNodeGhost.node.nameStudent}</span>
          <span className="text-[10px] font-normal text-sky-300">· Thả đặt bàn · Esc hủy</span>
        </div>
      )}
    </div>
  );
};
