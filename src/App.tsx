import React, { useState, useMemo, useCallback, useEffect, useRef, Suspense, lazy } from 'react';
import {
  AssetDefinition,
  EquipmentCategoryId,
  EquipmentKit,
  LabScene,
  SceneInstance,
  ScienceSubject,
  TrashedEquipmentItem,
  VerificationStatus,
} from './nghiep-vu/kieu-du-lieu';
import {
  equipmentRepository,
  kitRepository,
  environmentRepository,
  experimentRepository,
  sceneRepository,
  PERMANENTLY_REMOVED_ASSET_IDS,
  registerPermanentlyRemovedAssetIds,
  getPersistedTrashBinItems,
  savePersistedTrashBinItems,
  isAssetInCatalogTrash,
  isInitialInstanceSuppressedByTrash,
} from './kho-luu-tru/kho-danh-muc';
import { isOpticArchetype } from './phong-lab-3d/quang-hoc-laser-3d';
import {
  TopNavBar,
  NavSectionId,
  UserRoleMode,
  StudentScreenId,
  HeaderProgressStep,
} from './giao-dien/dieu-huong/thanh-dieu-huong-tren';
import type { ExplorerTabId } from './giao-dien/bang-dieu-khien/bang-kham-pha-tai-san';
import type {
  PhysicalDockTargetSlot,
  QuickLabActionType,
  TransformToolMode,
  ViewportDisplayMode,
} from './phong-lab-3d/khung-nhin-phong-lab-3d';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3,
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, 400 * (attempt + 1)),
          );
        }
      }
    }
    throw lastError;
  });
}

const AssetExplorerPanel = lazyWithRetry(() =>
  import('./giao-dien/bang-dieu-khien/bang-kham-pha-tai-san').then((m) => ({
    default: m.AssetExplorerPanel,
  })),
);
const SceneHierarchyPanel = lazyWithRetry(() =>
  import('./giao-dien/bang-dieu-khien/bang-phan-cap-canh').then((m) => ({
    default: m.SceneHierarchyPanel,
  })),
);
const InspectorPanel = lazyWithRetry(() =>
  import('./giao-dien/bang-dieu-khien/kiem-tra').then((m) => ({
    default: m.InspectorPanel,
  })),
);
const BottomWorkspaceTray = lazyWithRetry(() =>
  import('./giao-dien/bang-dieu-khien/khay-khong-gian-lam-viec-duoi').then((m) => ({
    default: m.BottomWorkspaceTray,
  })),
);
const LabViewport3D = lazyWithRetry(() =>
  import('./phong-lab-3d/khung-nhin-phong-lab-3d').then((m) => ({
    default: m.LabViewport3D,
  })),
);
import {
  isDcWireCatalogAsset,
  type DcCircuitSolverResult,
} from './nghiep-vu/dong-co-giai-mach-dien';
import {
  pushCausalTrail,
  resolveNeuralNode,
  type CausalNetworkDisplayMode,
} from './nghiep-vu/do-thi-nhan-qua-no-ron';
import { findDippedStripInVessel } from './nghiep-vu/ghep-mau-giay-thu';
import { computePascalSimulationMetrics } from './phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  emptyBenchScene,
  isListableCatalogAsset,
  resolveBenchSpawnPosition,
  resolveSpawnPosition,
} from './phong-lab-3d/tien-ich-tha-len-ban';
import { computeCopperReactionInfo } from './phong-lab-3d/mo-hinh-hoa-chat-3d';
import {
  BENT_IRON_BASE_MASS_G,
  type FeAgNO3RatioMode,
  computeBentIronReactionInfo,
  resolveFeAgNO3Stoichiometry,
} from './phong-lab-3d/fe-agno3-3d';
import { BENCH_SURFACE_Y } from './phong-lab-3d/dong-co-moi-truong-phong-lab';
import { matchWallShelfAtWorldPosition } from './phong-lab-3d/ke-go-treo-tuong-3d';
import { resolveCompletedReactionVessel } from './phong-lab-3d/binh-phan-ung-hoan-thanh';
import { MIC_YOKE_LOCAL_Y_M } from './phong-lab-3d/phong-lab-am-thanh-3d';
import {
  getStandSlotLocalOffsetM,
  parseDynStandSlotIndex,
} from './phong-lab-3d/luc-ke-stb-3d';
import { generateRandomMysteryMassG } from './phong-lab-3d/can-roberval-3d';
import {
  HOACHAT_BY_ARCHETYPE,
  HOACHAT_BY_ID,
  HoachatChemicalId,
  isHoachatBottleArchetype,
  isHoachatLiquidArchetype,
  isHoachatSolidArchetype,
} from './phong-lab-3d/hoa-chat/du-lieu';
import {
  LIQUID_REACTIONS,
  NO_REACTION_MESSAGE,
  TUBE_REACTIONS,
  reactionTemperatureAt,
  resolveLiquidReaction,
  resolveTubeReaction,
  type LiquidReactionId,
  type TubeLiquidId,
  type TubeReactionId,
  type TubeSolidId,
} from './phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  measurePipetteLiquid,
  measureSolutionPh,
  pourEquivalents,
} from './phong-lab-3d/giay-ph/dong-co';
import { PH_PAPER_STRIP_COUNT } from './phong-lab-3d/3d-giay-ph';
import {
  litmusColorForPh,
  solveStoichiometry,
  vesselStoichFromState,
  type LitmusKind,
  type StoichInputAmount,
} from './phong-lab-3d/hoa-chat/dinh-luong';
import {
  effectiveLiquidForReaction,
  feClProducts,
  heatCuoh2ToCuo,
  naClProducts,
  naH2OSolution,
  pipetteDrawFromVessel,
  pipetteHasTrackedMoles,
  pourTargetBlockedReason,
  publishLiquidReactionProducts,
  publishTubeReactionProducts,
  mergeDissolvedMmol,
  scaleDissolvedMmol,
  spoonScoopFromVessel,
  solidSpecFor,
  subtractDissolvedMmol,
  type VesselCompositionLike,
} from './phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import {
  applyAddedLiquidToVesselPatch,
  applyAddedSolidToVesselPatch,
  applyFeoh2AirOxidationPatch,
  applyThermalCascadePatch,
  finalizeCascadeAfterTubeReaction,
} from './phong-lab-3d/hoa-chat/cap-nhat-chuoi-binh';
import { LITMUS_STRIP_COUNT } from './phong-lab-3d/giay-quy-3d';
import {
  NA_CL_REACTION,
  massDangerLevel,
} from './phong-lab-3d/natri-clo/dong-co';
import {
  feClInstancePatchFromState,
  feClReduce,
  feClStateFromInstance,
} from './phong-lab-3d/sat-clo/dong-co';
import {
  naH2OInstancePatchFromState,
  naH2OReduce,
  naH2OStateFromInstance,
} from './phong-lab-3d/natri-nuoc/dong-co';
import {
  alO2InstancePatchFromState,
  alO2Reduce,
  alO2StateFromInstance,
} from './phong-lab-3d/nhom-oxy/dong-co';
import {
  pO2InstancePatchFromState,
  pO2Reduce,
  pO2StateFromInstance,
} from './phong-lab-3d/photpho-oxy/dong-co';
import {
  ASSUMED_DEFAULTS as MOMENLUC_ASSUMED_DEFAULTS,
  DEFAULT_VISUAL_LAYERS as MOMENLUC_DEFAULT_VISUAL_LAYERS,
  createInitialMomentWeights,
} from './phong-lab-3d/mo-men-luc/dac-ta';

import { showGasWarning } from './phong-lab-3d/canh-bao-khi';

function computeVesselChemReaction(
  solidType: TubeSolidId | undefined,
  secondSolidType: TubeSolidId | undefined,
  liquidSubstance: TubeLiquidId,
  liquidLevelMl: number | undefined,
  heated = false,
  options?: { h2so4Concentrated?: boolean },
): TubeReactionId {
  return resolveTubeReaction(
    solidType ?? 'none',
    secondSolidType ?? 'none',
    liquidSubstance,
    liquidLevelMl ?? 0,
    heated,
    options,
  ).reaction;
}

function precipitateForTubeReaction(
  rx: TubeReactionId,
  fallback: NonNullable<SceneInstance['instanceState']['vesselPrecipitate']>,
): NonNullable<SceneInstance['instanceState']['vesselPrecipitate']> {
  if (rx === 'naoh-cuso4' || rx === 'naoh-cuno32') return 'cuoh2';
  if (rx === 'naoh-agno3') return 'ag2o';
  if (rx === 'naoh-feno32') return 'feoh2';
  if (rx === 'naoh-feno33' || rx === 'naoh-fecl3') return 'feoh3';
  if (rx === 'naoh-znno32') return 'znoh2';
  if (rx === 'caco3-h2so4') return 'caso4';
  return fallback;
}

function getSourceLiquidSubstanceForArch(
  arch: string | undefined,
  fallback?: SceneInstance['instanceState']['liquidSubstance'],
): SceneInstance['instanceState']['liquidSubstance'] {
  if (arch === 'reagent-bottle-agno3-400') return 'agno3';
  if (arch === 'chemical-bottle-cuso4') return 'cuso4';
  if (arch === 'chemical-bottle-br2') return 'br2';
  if (arch === 'chemical-bottle-hcl') return 'hcl';
  if (arch === 'chemical-bottle-h2so4') return 'h2so4';
  return fallback ?? 'water';
}
const GovernanceOverviewModal = lazy(() =>
  import('./giao-dien/hop-thoai/tong-quan-quan-tri').then((m) => ({
    default: m.GovernanceOverviewModal,
  })),
);
import {
  StudentHomeDashboardView,
  StudentPersonalProjectsView,
  PersonalLabProject,
  DEFAULT_PERSONAL_LAB_PROJECTS,
  formatExactSaveDateTime,
} from './giao-dien/hoc-sinh/khung-nhin-trang-chu-hoc-sinh';
const ScienceInLifeHubView = lazy(() =>
  import('./giao-dien/hoc-sinh/khung-nhin-trung-tam-khoa-hoc-trong-doi-song').then(
    (m) => ({ default: m.ScienceInLifeHubView }),
  ),
);
import {
  ScienceInLifeProject,
  DEFAULT_SCIENCE_IN_LIFE_PROJECTS,
  SCIENCE_IN_LIFE_STORAGE_KEY,
  SCIENCE_IN_LIFE_DELETED_DEFAULTS_KEY,
  mergeBuiltInScienceInLifeProjects,
} from './dich-vu/kiem-tra-khoa-hoc-doi-song';
import { StudentEquipmentSidebar } from './giao-dien/hoc-sinh/thanh-ben-thiet-bi-hoc-sinh';
import { StudentGuidedStepNumber } from './giao-dien/hoc-sinh/bang-buoc-co-huong-dan-hoc-sinh';
import { StudentBottomPanelsRow } from './giao-dien/hoc-sinh/hang-bang-duoi-hoc-sinh';
const StudentKitsView = lazy(() =>
  import('./giao-dien/hoc-sinh/hop-thoai-va-man-hinh-phu-hoc-sinh').then((m) => ({
    default: m.StudentKitsView,
  })),
);
const StudentHelpModal = lazy(() =>
  import('./giao-dien/hoc-sinh/hop-thoai-va-man-hinh-phu-hoc-sinh').then((m) => ({
    default: m.StudentHelpModal,
  })),
);
const StudentVideoGuideModal = lazy(() =>
  import('./giao-dien/hoc-sinh/hop-thoai-va-man-hinh-phu-hoc-sinh').then((m) => ({
    default: m.StudentVideoGuideModal,
  })),
);
const StudentEquipmentDetailModal = lazy(() =>
  import('./giao-dien/hoc-sinh/hop-thoai-va-man-hinh-phu-hoc-sinh').then((m) => ({
    default: m.StudentEquipmentDetailModal,
  })),
);
const HtmlModuleImporterModal = lazy(() =>
  import('./giao-dien/hop-thoai/bo-nhap-mo-dun-html').then((m) => ({
    default: m.HtmlModuleImporterModal,
  })),
);
import { EquipmentPreviewPanel } from './giao-dien/chung/bang-xem-truoc-thiet-bi';
const EquipmentRealPhotoUpdaterModal = lazy(() =>
  import('./giao-dien/chung/bang-xem-truoc-thiet-bi').then((m) => ({
    default: m.EquipmentRealPhotoUpdaterModal,
  })),
);
import { equipmentImagePreviewController } from './phong-lab-3d/bo-dieu-khien-xem-truoc-anh-dung-cu';
import { htmlEquipmentModuleRegistry } from './phong-lab-3d/so-dang-ky-mo-dun-dung-cu';
import { openLabAssetLoader } from './phong-lab-3d/bo-nap-tai-san-3d';
import { labSoundEngine } from './phong-lab-3d/dong-co-am-thanh-phong-lab';
import {
  LAB_SCENE_FILE_NAME,
  parseLabSceneFile,
  serializeLabScene,
} from './dich-vu/luu-mo-phong-lab';
import { LazyEquipmentThumbnail } from './giao-dien/chung/anh-thu-nho-thiet-bi-svg';
const NeuralDeviceNetworkModal = lazyWithRetry(() =>
  import('./giao-dien/hop-thoai/mang-thiet-bi-no-ron').then((m) => ({
    default: m.NeuralDeviceNetworkModal,
  })),
);
const TrashBinModal = lazyWithRetry(() =>
  import('./giao-dien/hop-thoai/thung-rac').then((m) => ({
    default: m.TrashBinModal,
  })),
);
import { neuralConnectionEngine } from './nghiep-vu/dong-co-ket-noi-no-ron';
import {
  ChevronRight,
  Save,
  Clock,
  FolderOpen,
  Check,
  Home,
  Wrench,
  Plus,
  Search,
  X,
  Sliders,
  Sparkles,
} from 'lucide-react';

interface ToastNotification {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export default function App() {
  // 0. User Role, Theme, Guide Visibility & Student Screen State
  const [userRole, setUserRole] = useState<UserRoleMode>('student');
  const [studentScreen, setStudentScreen] =
    useState<StudentScreenId>('home');
  const [studentGuidedStep, setStudentGuidedStep] =
    useState<StudentGuidedStepNumber>(1);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isStudentGuideOpen, setIsStudentGuideOpen] = useState<boolean>(false);
  const [showStudentHelpModal, setShowStudentHelpModal] = useState<boolean>(false);
  const [showVideoGuideModal, setShowVideoGuideModal] = useState<boolean>(false);
  const [showHtmlModuleImporterModal, setShowHtmlModuleImporterModal] =
    useState<boolean>(false);
  const [htmlUpdaterTargetAsset, setHtmlUpdaterTargetAsset] =
    useState<AssetDefinition | null>(null);
  const [initialImportHtmlData, setInitialImportHtmlData] = useState<{
    content: string;
    fileName: string;
  } | null>(null);
  const [moduleRegistryRevision, setModuleRegistryRevision] = useState<number>(0);
  const [studentDetailModalAsset, setStudentDetailModalAsset] =
    useState<AssetDefinition | null>(null);
  const [detailModalEditMode, setDetailModalEditMode] = useState<boolean>(false);
  const [photoUpdaterTargetAsset, setPhotoUpdaterTargetAsset] =
    useState<AssetDefinition | null>(null);

  // Trạng thái Trợ lý Nơ-ron Thần kinh (Bật/Tắt hướng dẫn thao tác & tia liên kết 3D)
  const [isNeuralGuideEnabled, setIsNeuralGuideEnabled] = useState<boolean>(
    () => neuralConnectionEngine.isGuideEnabled,
  );
  const [showNeuralNetworkModal, setShowNeuralNetworkModal] =
    useState<boolean>(false);
  const [isNeuralModalMinimized, setIsNeuralModalMinimized] =
    useState<boolean>(false);
  const [neuralModalTargetDeviceId, setNeuralModalTargetDeviceId] = useState<
    string | null
  >(null);
  const [causalDisplayMode, setCausalDisplayMode] =
    useState<CausalNetworkDisplayMode>(() => {
      if (typeof window === 'undefined') return 'network-canvas';
      try {
        const saved = window.localStorage.getItem('openlab_causal_display_mode_v1');
        if (saved === 'network-canvas' || saved === 'in-space') return saved;
      } catch {
        // Ignore storage read errors
      }
      return 'network-canvas';
    });
  const [isSpatialCausalOpen, setIsSpatialCausalOpen] = useState<boolean>(false);
  const [causalFocusNodeId, setCausalFocusNodeId] = useState<string | null>(null);
  const [causalTrailNodeIds, setCausalTrailNodeIds] = useState<string[]>([]);

  useEffect(() => {
    const handleOpenNeural = (e?: Event) => {
      const customEv = e as CustomEvent<{ deviceId?: string }>;
      if (customEv?.detail?.deviceId) {
        const resolved = resolveNeuralNode(customEv.detail.deviceId);
        const targetId = resolved?.id ?? customEv.detail.deviceId;
        setNeuralModalTargetDeviceId(targetId);
        setCausalFocusNodeId(targetId);
        setCausalTrailNodeIds([targetId]);
      } else {
        setNeuralModalTargetDeviceId(null);
      }
      setIsSpatialCausalOpen(false);
      setIsNeuralModalMinimized(false);
      setShowNeuralNetworkModal(true);
    };
    const handleSyncGuideToggle = (e?: Event) => {
      const customEv = e as CustomEvent<{ enabled?: boolean }>;
      if (typeof customEv?.detail?.enabled === 'boolean') {
        setIsNeuralGuideEnabled(customEv.detail.enabled);
      }
    };
    window.addEventListener('openlab:open-neural-modal', handleOpenNeural);
    window.addEventListener('openlab:neural-guide-toggle', handleSyncGuideToggle);
    return () => {
      window.removeEventListener('openlab:open-neural-modal', handleOpenNeural);
      window.removeEventListener('openlab:neural-guide-toggle', handleSyncGuideToggle);
    };
  }, []);

  // Danh sách dự án cá nhân bên trong mục "Phòng thí nghiệm 3D" (lưu vào localStorage)
  const [personalProjects, setPersonalProjects] = useState<
    PersonalLabProject[]
  >(() => {
    if (typeof window === 'undefined') return DEFAULT_PERSONAL_LAB_PROJECTS;
    try {
      const raw = window.localStorage.getItem('ol3d_personal_lab_projects_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_PERSONAL_LAB_PROJECTS;
  });
  const [activePersonalProject, setActivePersonalProject] =
    useState<PersonalLabProject | null>(null);
  const [draftProjectName, setDraftProjectName] = useState<string>('');
  const [isProjectNameConfirmed, setIsProjectNameConfirmed] =
    useState<boolean>(false);
  const [lastSavedProjectTime, setLastSavedProjectTime] = useState<string>('');
  const projectNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'ol3d_personal_lab_projects_v2',
        JSON.stringify(personalProjects),
      );
    } catch {
      // Ignore storage quota error
    }
  }, [personalProjects]);

  // Danh sách dự án phân khu "Khoa học trong đời sống" (lưu vào localStorage)
  const [scienceInLifeProjects, setScienceInLifeProjects] = useState<
    ScienceInLifeProject[]
  >(() => {
    if (typeof window === 'undefined') return DEFAULT_SCIENCE_IN_LIFE_PROJECTS;
    try {
      const deletedRaw = window.localStorage.getItem(
        SCIENCE_IN_LIFE_DELETED_DEFAULTS_KEY,
      );
      const deletedDefaultIds: string[] = deletedRaw
        ? JSON.parse(deletedRaw)
        : [];
      const raw = window.localStorage.getItem(SCIENCE_IN_LIFE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return mergeBuiltInScienceInLifeProjects(
            parsed as ScienceInLifeProject[],
            Array.isArray(deletedDefaultIds) ? deletedDefaultIds : [],
          );
        }
      }
    } catch {
      // Ignore storage read error
    }
    return DEFAULT_SCIENCE_IN_LIFE_PROJECTS;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        SCIENCE_IN_LIFE_STORAGE_KEY,
        JSON.stringify(scienceInLifeProjects),
      );
    } catch {
      // Ignore storage quota error
    }
  }, [scienceInLifeProjects]);

  // Tự động đồng bộ khi các module từ thư viện ổ cứng C:\Users\ltlie\Documents\libraries3DLab được nạp/cập nhật
  useEffect(() => {
    const unsub = htmlEquipmentModuleRegistry.subscribe(() => {
      openLabAssetLoader.clearAllCache();
      setModuleRegistryRevision((r) => r + 1);
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
      }));
    });
    return unsub;
  }, []);

  // Student Experiment Measurement Data for "Bảng kết quả"
  const [measuredMassG, setMeasuredMassG] = useState<number | null>(null);
  const [initialVolumeCm3, setInitialVolumeCm3] = useState<number>(50.0);
  const [finalVolumeCm3, setFinalVolumeCm3] = useState<number | null>(null);

  const objectVolumeCm3 = useMemo(() => {
    if (finalVolumeCm3 === null) return null;
    return Number((finalVolumeCm3 - initialVolumeCm3).toFixed(1));
  }, [finalVolumeCm3, initialVolumeCm3]);

  const densityGCm3 = useMemo(() => {
    if (
      measuredMassG !== null &&
      objectVolumeCm3 !== null &&
      objectVolumeCm3 > 0 &&
      studentGuidedStep >= 4
    ) {
      return Number((measuredMassG / objectVolumeCm3).toFixed(2));
    }
    if (measuredMassG !== null && objectVolumeCm3 !== null && objectVolumeCm3 > 0) {
      return Number((measuredMassG / objectVolumeCm3).toFixed(2));
    }
    return null;
  }, [measuredMassG, objectVolumeCm3, studentGuidedStep]);

  // Map 5 right-panel steps to the 4 header progress steps
  const headerProgressStep: HeaderProgressStep = useMemo(() => {
    if (studentGuidedStep === 1) return 1;
    if (studentGuidedStep === 2) return 2;
    if (studentGuidedStep === 3 || studentGuidedStep === 4) return 3;
    return 4;
  }, [studentGuidedStep]);

  // 1. Catalog Filter & Selection State + Recent Searches (5 most recent queries)
  const [activeNavSection, setActiveNavSection] =
    useState<NavSectionId>('lab-workspace');
  const [explorerTab, setExplorerTab] = useState<ExplorerTabId>('equipment');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const defaultRecent = [
      'Bình cấp nước',
      'Cân điện tử',
      'Ống đong 100 ml',
      'Kính hiển vi',
      'Lực kế 5 N',
    ];
    const removedSearchTerms = new Set([
      'đèn laser',
      'lăng kính',
      'thấu kính',
      'đồng hồ đa năng',
      'bát sứ',
      'bộ chưng cất',
    ]);
    if (typeof window === 'undefined') return defaultRecent;
    try {
      const saved = window.localStorage.getItem(
        'ol3d_recent_equipment_searches_v1',
      );
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = parsed
            .filter(
              (item): item is string =>
                typeof item === 'string' &&
                item.trim().length > 0 &&
                !removedSearchTerms.has(item.trim().toLowerCase()),
            )
            .slice(0, 5);
          if (filtered.length > 0) return filtered;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return defaultRecent;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'ol3d_recent_equipment_searches_v1',
        JSON.stringify(recentSearches.slice(0, 5)),
      );
    } catch {
      // Ignore storage errors
    }
  }, [recentSearches]);

  const handleRecordRecentSearch = useCallback((rawTerm: string) => {
    const term = rawTerm.trim();
    if (!term) return;
    setRecentSearches((prev) => {
      const deduplicated = prev.filter(
        (existing) => existing.toLowerCase() !== term.toLowerCase(),
      );
      return [term, ...deduplicated].slice(0, 5);
    });
  }, []);

  const handleSelectRecentSearch = useCallback(
    (term: string) => {
      setSearchQuery(term);
      handleRecordRecentSearch(term);
      setExplorerTab('equipment');
      setIsExplorerCollapsed(false);
      // Nếu khớp chính xác với một thiết bị, ghim luôn thẻ preview để người dùng thấy ảnh & thông số ngay
      const q = term.trim().toLowerCase();
      const matched = equipmentRepository
        .list()
        .find(
          (a) =>
            a.name.vi.toLowerCase().includes(q) ||
            a.assetId.toLowerCase() === q,
        );
      if (matched) {
        setSelectedCatalogAssetId(matched.assetId);
        equipmentImagePreviewController.preview(matched.assetId, 'pinned');
      }
    },
    [handleRecordRecentSearch],
  );

  const handleRemoveRecentSearch = useCallback((termToRemove: string) => {
    setRecentSearches((prev) =>
      prev.filter(
        (item) => item.toLowerCase() !== termToRemove.trim().toLowerCase(),
      ),
    );
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const [selectedSubject, setSelectedSubject] = useState<ScienceSubject | 'all'>(
    'all',
  );
  const [selectedCategory, setSelectedCategory] = useState<
    EquipmentCategoryId | 'all'
  >('all');
  const [selectedVerification, setSelectedVerification] = useState<
    VerificationStatus | 'all'
  >('all');
  const [selectedFormat, setSelectedFormat] = useState<
    'all' | 'GLB' | 'glTF' | 'PROCEDURAL_PBR'
  >('all');
  const [selectedCatalogAssetId, setSelectedCatalogAssetId] = useState<
    string | null
  >('OL3D-EQP-BAL-0001');

  // 2. Scene Workspace State
  const [scene, setScene] = useState<LabScene>(() =>
    sceneRepository.getInitialScene(),
  );
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    null,
  );
  const sceneInstancesRef = useRef(scene.instances);
  sceneInstancesRef.current = scene.instances;
  const selectedInstanceIdRef = useRef(selectedInstanceId);
  selectedInstanceIdRef.current = selectedInstanceId;
  const studentGuidedStepRef = useRef(studentGuidedStep);
  studentGuidedStepRef.current = studentGuidedStep;
  const initialVolumeCm3Ref = useRef(initialVolumeCm3);
  initialVolumeCm3Ref.current = initialVolumeCm3;
  // Đợt sửa 3.4, LỖI 4: bình vừa có phản ứng hóa học kết thúc (LabViewport3D
  // báo lên qua onReactionCompletedChange) — bước "4 Kết quả" trên thanh
  // đầu trang sẽ chọn đúng bình này để mở thẻ Kết Quả Phản Ứng.
  const [completedReactionVesselId, setCompletedReactionVesselId] = useState<
    string | null
  >(null);
  // Đợt sửa 3.7, LỖI 4: yêu cầu mở thẻ Kết Quả Phản Ứng của đúng bình —
  // truyền xuống InspectorPanel (chuyển tab "5. Hành vi" + cuộn tới thẻ)
  // và LabViewport3D (mở bảng "Điều khiển" của bình + cuộn tới mục kết
  // quả). `version` tăng mỗi lần bấm để effect chạy lại cả khi bấm cùng
  // một bình hai lần liên tiếp.
  const [resultCardFocusRequest, setResultCardFocusRequest] = useState<{
    instanceId: string;
    version: number;
  } | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [liveCircuitSolverResult, setLiveCircuitSolverResult] =
    useState<DcCircuitSolverResult | null>(null);
  const [liveAirTemperatureC, setLiveAirTemperatureC] = useState<number>(25);
  const handleCircuitSolverResultChange = useCallback(
    (result: DcCircuitSolverResult | null, airTempC: number) => {
      setLiveCircuitSolverResult(result);
      setLiveAirTemperatureC(airTempC);
    },
    [],
  );

  // 3. 3D Viewport Tool & Layer State
  const [toolMode, setToolMode] = useState<TransformToolMode>('translate');
  const [viewMode, setViewMode] = useState<ViewportDisplayMode>('lab-scene');
  // Đợt bỏ panel mạch điện 2026-12-04 — số lần học sinh lấy món dây điện
  // từ danh mục: LabViewport3D tạo 1 sợi dây rời trên bàn cho mỗi lần tăng.
  const [dcWireSpawnRequests, setDcWireSpawnRequests] = useState(0);
  const [dcWireSpawnColorHex, setDcWireSpawnColorHex] = useState<number | undefined>(undefined);
  const [dcWireSpawnPositionXZ, setDcWireSpawnPositionXZ] = useState<[number, number] | undefined>(undefined);
  const handleSpawnDcWireWithColor = React.useCallback((colorHex?: number) => {
    setDcWireSpawnColorHex(colorHex);
    setDcWireSpawnPositionXZ(undefined);
    setDcWireSpawnRequests((n) => n + 1);
  }, []);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showAxes, setShowAxes] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(false);
  const [showDetailedGuides, setShowDetailedGuides] = useState<boolean>(false);
  const [isExplorerCollapsed, setIsExplorerCollapsed] = useState<boolean>(true);
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] =
    useState<boolean>(true);
  const [isViewportFullscreen, setIsViewportFullscreen] =
    useState<boolean>(false);
  const [isLabInfoBarsVisible, setIsLabInfoBarsVisible] =
    useState<boolean>(false);

  // Mặc định thu gọn các thanh thông tin để ưu tiên không gian phòng thí nghiệm 3D; chỉ mở khi người dùng bấm Hiện
  useEffect(() => {
    const getBand = (w: number): 'phone' | 'narrow' | 'wide' => {
      if (w < 768) return 'phone';
      if (w < 1200) return 'narrow';
      return 'wide';
    };

    let lastBand = getBand(window.innerWidth);

    const applyResponsivePanels = (band: 'phone' | 'narrow' | 'wide') => {
      if (band === 'phone') {
        setIsStudentGuideOpen(false);
        setIsRightPanelCollapsed(true);
        setIsExplorerCollapsed(true);
      } else if (band === 'narrow') {
        setIsStudentGuideOpen(false);
        setIsRightPanelCollapsed(true);
      } else {
        setIsStudentGuideOpen(false);
      }
    };

    applyResponsivePanels(lastBand);

    const handleResize = () => {
      const nextBand = getBand(window.innerWidth);
      if (nextBand !== lastBand) {
        lastBand = nextBand;
        applyResponsivePanels(nextBand);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggleLibrarySidebar = useCallback(() => {
    setIsExplorerCollapsed((prev) => {
      const nextCollapsed = !prev;
      if (
        !nextCollapsed &&
        typeof window !== 'undefined' &&
        window.innerWidth < 768
      ) {
        setIsStudentGuideOpen(false);
      }
      return nextCollapsed;
    });
  }, []);

  const handleToggleStudentGuide = useCallback(() => {
    setIsStudentGuideOpen((prev) => {
      const nextOpen = !prev;
      if (
        nextOpen &&
        typeof window !== 'undefined' &&
        window.innerWidth < 768
      ) {
        setIsExplorerCollapsed(true);
      }
      return nextOpen;
    });
  }, []);

  // 4. Governance / Overview Modal State
  const [governanceModalMode, setGovernanceModalMode] = useState<
    'overview' | 'governance' | null
  >(null);
  const [recentLogs, setRecentLogs] = useState<
    Array<{ id: string; text: string; time: string }>
  >([
    {
      id: 'log-init',
      text: 'Khởi tạo bàn gỗ thí nghiệm: Đo khối lượng riêng của vật rắn (5 thiết bị chuẩn).',
      time: 'Phiên hiện tại',
    },
  ]);

  const notify = useCallback(
    (message: string, _tone: ToastNotification['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setRecentLogs((prev) => [
        {
          id,
          text: message,
          time: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        },
        ...prev.slice(0, 19),
      ]);
    },
    [],
  );

  // Phím tắt Alt + N toàn cục để Bật/Tắt Trợ lý Nơ-ron Thần kinh
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.altKey && (e.key === 'n' || e.key === 'N')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'n' || e.key === 'N'))
      ) {
        e.preventDefault();
        const next = neuralConnectionEngine.toggleGuideEnabled();
        setIsNeuralGuideEnabled(next);
        notify(
          next
            ? '🧠 Trợ lý Nơ-ron: ĐÃ BẬT (Hiện tia liên kết 3D & hướng dẫn thao tác)'
            : '🧠 Trợ lý Nơ-ron: ĐÃ TẮT (Chế độ tự do / Đánh giá thi)',
          next ? 'success' : 'info',
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notify]);

  // Toggle Fullscreen for 3D Experiment Viewport (combines workspace expansion + browser fullscreen if permitted)
  const handleToggleViewportFullscreen = useCallback(() => {
    setIsViewportFullscreen((prev) => {
      const next = !prev;
      if (next) {
        setIsStudentGuideOpen(false);
        setIsExplorerCollapsed(true);
        try {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
          }
        } catch {
          // Ignore iframe fullscreen restrictions
        }
      } else {
        setIsExplorerCollapsed(false);
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        } catch {
          // Ignore
        }
      }
      return next;
    });
  }, []);

  // Danh sách ID thiết bị đã bị người dùng xóa vĩnh viễn khỏi hệ thống (đồng bộ LocalStorage + File máy chủ)
  const [deletedCatalogAssetIds, setDeletedCatalogAssetIds] = useState<
    string[]
  >(() => {
    const merged = new Set<string>(PERMANENTLY_REMOVED_ASSET_IDS);
    if (typeof window !== 'undefined') {
      for (const key of [
        'ol3d_deleted_catalog_assets_v1',
        'ol3d_permanently_deleted_equipment_v1',
      ]) {
        try {
          const raw = window.localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              for (const id of parsed) {
                if (typeof id === 'string' && id.trim()) {
                  merged.add(id.trim());
                }
              }
            }
          }
        } catch {
          // Ignore storage error
        }
      }
    }
    const list = Array.from(merged);
    registerPermanentlyRemovedAssetIds(list);
    return list;
  });

  useEffect(() => {
    registerPermanentlyRemovedAssetIds(deletedCatalogAssetIds);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'ol3d_deleted_catalog_assets_v1',
        JSON.stringify(deletedCatalogAssetIds),
      );
      window.localStorage.setItem(
        'ol3d_permanently_deleted_equipment_v1',
        JSON.stringify(deletedCatalogAssetIds),
      );
    } catch {
      // Ignore storage error
    }
  }, [deletedCatalogAssetIds]);

  // Đồng bộ 2 chiều danh sách thiết bị đã xóa vĩnh viễn với máy chủ (lưu vào src/du-lieu/permanentlyDeletedAssets.json)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    fetch('/api/catalog/deleted-assets')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        if (cancelled || !data) return;
        const serverIds: string[] = Array.isArray(data.deletedAssetIds)
          ? data.deletedAssetIds.filter(
              (id: unknown): id is string =>
                typeof id === 'string' && id.trim() !== '',
            )
          : [];
        let deletedChanged = false;
        setDeletedCatalogAssetIds((prev) => {
          const combined = Array.from(new Set([...prev, ...serverIds]));
          registerPermanentlyRemovedAssetIds(combined);
          if (combined.length > serverIds.length) {
            void fetch('/api/catalog/deleted-assets', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ assetIds: combined }),
            }).catch(() => {});
          }
          if (combined.length === prev.length) return prev;
          deletedChanged = true;
          return combined;
        });
        if (serverIds.length > 0) {
          const serverSet = new Set(serverIds);
          if (deletedChanged) {
            setModuleRegistryRevision((r) => r + 1);
          }
          setScene((prevScene) => {
            const remaining = prevScene.instances.filter(
              (inst) => !serverSet.has(inst.assetId),
            );
            if (remaining.length === prevScene.instances.length) {
              return prevScene;
            }
            return {
              ...prevScene,
              sceneRevision: prevScene.sceneRevision + 1,
              instances: remaining,
            };
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Thùng rác bền vững (Persistent Trash Bin): lưu LocalStorage + đồng bộ File máy chủ
  const [trashedItems, setTrashedItems] = useState<TrashedEquipmentItem[]>(() =>
    getPersistedTrashBinItems(),
  );
  const [showTrashBinModal, setShowTrashBinModal] = useState<boolean>(false);

  // Đồng bộ 2 chiều Thùng rác với máy chủ (src/du-lieu/trashedEquipment.json)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    fetch('/api/catalog/trash-bin')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        const rawList =
          data && Array.isArray(data.trashedItems)
            ? data.trashedItems
            : data && Array.isArray(data.items)
              ? data.items
              : null;
        if (cancelled || !rawList) return;
        const serverItems = rawList.filter(
          (item: unknown): item is TrashedEquipmentItem =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as TrashedEquipmentItem).trashId === 'string' &&
                typeof (item as TrashedEquipmentItem).assetId === 'string' &&
                !PERMANENTLY_REMOVED_ASSET_IDS.has(
                  (item as TrashedEquipmentItem).assetId,
                ),
            ),
        );
        let trashChanged = false;
        setTrashedItems((prev) => {
          const byId = new Map<string, TrashedEquipmentItem>();
          for (const item of [...serverItems, ...prev]) {
            if (!PERMANENTLY_REMOVED_ASSET_IDS.has(item.assetId)) {
              byId.set(item.trashId, item);
            }
          }
          const merged = Array.from(byId.values()).sort((a, b) =>
            b.deletedAt.localeCompare(a.deletedAt),
          );
          if (
            merged.length === prev.length &&
            merged.every((m, idx) => m.trashId === prev[idx]?.trashId)
          ) {
            if (merged.length > serverItems.length) {
              savePersistedTrashBinItems(merged, true);
            }
            return prev;
          }
          trashChanged = true;
          savePersistedTrashBinItems(merged, merged.length > serverItems.length);
          return merged;
        });
        if (trashChanged) {
          setModuleRegistryRevision((r) => r + 1);
        }
        setScene((prevScene) => {
          const remaining = prevScene.instances.filter(
            (inst) =>
              !PERMANENTLY_REMOVED_ASSET_IDS.has(inst.assetId) &&
              !isInitialInstanceSuppressedByTrash(inst.instanceId, inst.assetId),
          );
          if (remaining.length === prevScene.instances.length) return prevScene;
          return {
            ...prevScene,
            sceneRevision: prevScene.sceneRevision + 1,
            instances: remaining,
          };
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const deletedCatalogAssetIdsSet = useMemo(
    () => new Set(deletedCatalogAssetIds),
    [deletedCatalogAssetIds],
  );

  // Repository queries (refreshes automatically when new .html modules are registered or assets are trashed/deleted)
  const allAssets = useMemo(
    () =>
      equipmentRepository
        .list()
        .filter(
          (asset) =>
            !deletedCatalogAssetIdsSet.has(asset.assetId) &&
            !isAssetInCatalogTrash(asset.assetId),
        ),
    [moduleRegistryRevision, deletedCatalogAssetIdsSet, trashedItems],
  );
  // Số đếm danh mục HIỆN CÓ (live, sau khi trừ món đã xóa vĩnh viễn):
  // 111 mục = 98 thiết bị + 13 mẫu vật. Catalog thô MOCK_EQUIPMENT_ASSETS
  // là 124 mục = 111 thiết bị + 13 mẫu vật — cùng con số 111 nhưng đếm
  // 2 thứ khác nhau nên tooltip mạng nơ-ron từng gây nhầm (xem
  // mang-thiet-bi-no-ron.tsx); truyền số live vào modal để nhất quán.
  const liveEquipmentCount = useMemo(
    () => allAssets.filter((a) => a.kind === 'equipment').length,
    [allAssets],
  );
  const liveSpecimenCount = useMemo(
    () => allAssets.filter((a) => a.kind === 'specimen').length,
    [allAssets],
  );
  const assetsMap = useMemo(() => {
    const map = new Map<string, AssetDefinition>();
    for (const a of allAssets) {
      map.set(a.assetId, a);
    }
    return map;
  }, [allAssets]);

  // Hộp thoại xác nhận xóa vĩnh viễn dụng cụ
  const [pendingDeleteAsset, setPendingDeleteAsset] =
    useState<AssetDefinition | null>(null);

  // Cửa sổ Kho Thiết Bị Dùng Chung Toàn Cục (`openlab_global_equipment`) dùng chung cho mọi dự án
  const [showGlobalEquipmentModal, setShowGlobalEquipmentModal] =
    useState<boolean>(false);
  const [globalEquipmentSearch, setGlobalEquipmentSearch] =
    useState<string>('');
  const [globalEquipmentFilterTab, setGlobalEquipmentFilterTab] = useState<
    'custom-only' | 'all'
  >('custom-only');

  const executePermanentDeleteCatalogAsset = useCallback(
    (asset: AssetDefinition) => {
      // 1. Xóa khỏi mảng dữ liệu đang lưu trữ (equipmentRepository + htmlEquipmentModuleRegistry + server disk)
      equipmentRepository.deleteById(asset.assetId);
      openLabAssetLoader.invalidateAssetCache(asset.assetId);
      equipmentImagePreviewController.hide('close');

      // 2. Xóa vĩnh viễn khỏi LocalStorage & đồng bộ lên Server để sau mọi lần Restart/Reset/Update không bao giờ xuất hiện lại
      setDeletedCatalogAssetIds((prev) => {
        const next = prev.includes(asset.assetId)
          ? prev
          : [...prev, asset.assetId];
        registerPermanentlyRemovedAssetIds(next);
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              'ol3d_deleted_catalog_assets_v1',
              JSON.stringify(next),
            );
            window.localStorage.setItem(
              'ol3d_permanently_deleted_equipment_v1',
              JSON.stringify(next),
            );
          } catch {
            // Ignore storage error
          }
          void fetch('/api/catalog/deleted-assets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ assetId: asset.assetId, assetIds: next }),
          }).catch(() => {});
        }
        return next;
      });

      // Đồng thời dọn sạch mọi mục có cùng assetId khỏi Thùng rác
      setTrashedItems((prev) => {
        const remaining = prev.filter((item) => item.assetId !== asset.assetId);
        savePersistedTrashBinItems(remaining, true);
        return remaining;
      });

      // 3. Cập nhật giao diện lập tức (DOM Update) và gỡ khỏi bàn thí nghiệm 3D nếu đang đặt trên bàn
      const removedInstanceIds = new Set(
        sceneInstancesRef.current
          .filter((inst) => inst.assetId === asset.assetId)
          .map((inst) => inst.instanceId),
      );
      setModuleRegistryRevision((r) => r + 1);
      setScene((prev) => {
        const remaining = prev.instances
          .filter((inst) => inst.assetId !== asset.assetId)
          .map((item) =>
            item.instanceState.attachedToInstanceId &&
            removedInstanceIds.has(item.instanceState.attachedToInstanceId)
              ? {
                  ...item,
                  transform: {
                    ...item.transform,
                    positionM: [
                      item.transform.positionM[0],
                      0,
                      item.transform.positionM[2],
                    ] as [number, number, number],
                  },
                  instanceState: {
                    ...item.instanceState,
                    attachedToInstanceId: null,
                    attachmentSlot: 'bench' as const,
                    attachedLocalOffset: null,
                  },
                }
              : item,
          );
        if (remaining.length === prev.instances.length) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: remaining,
        };
      });
      if (
        selectedInstanceIdRef.current &&
        removedInstanceIds.has(selectedInstanceIdRef.current)
      ) {
        setSelectedInstanceId(null);
      }
      if (selectedCatalogAssetId === asset.assetId) {
        const nextRemaining = allAssets.find(
          (a) => a.assetId !== asset.assetId,
        );
        setSelectedCatalogAssetId(nextRemaining?.assetId ?? null);
      }
      setStudentDetailModalAsset((prev) =>
        prev?.assetId === asset.assetId ? null : prev,
      );
      setPhotoUpdaterTargetAsset((prev) =>
        prev?.assetId === asset.assetId ? null : prev,
      );
      setHtmlUpdaterTargetAsset((prev) =>
        prev?.assetId === asset.assetId ? null : prev,
      );
      setPendingDeleteAsset(null);
      labSoundEngine.play('ui-click', 0.8);
      notify(
        `Đã xóa vĩnh viễn dụng cụ "${asset.name.vi}" khỏi hệ thống (không bao giờ xuất hiện lại sau Restart, Reset hay Update).`,
        'info',
      );
    },
    [allAssets, notify, selectedCatalogAssetId],
  );

  // Khi nhấn nút xóa trên thẻ dụng cụ ở danh mục: mở hộp thoại xác nhận xóa vĩnh viễn khỏi hệ thống
  const handleDeleteCatalogAsset = useCallback((asset: AssetDefinition) => {
    equipmentImagePreviewController.hide('close');
    setPendingDeleteAsset(asset);
  }, []);

  // Khôi phục 1 thiết bị từ Thùng rác
  const handleRestoreTrashedItem = useCallback(
    (trashId: string) => {
      const target = trashedItems.find((item) => item.trashId === trashId);
      if (!target) return;
      const nextTrash = trashedItems.filter((item) => item.trashId !== trashId);
      savePersistedTrashBinItems(nextTrash, true);
      setTrashedItems(nextTrash);
      setModuleRegistryRevision((r) => r + 1);

      if (target.instanceSnapshot) {
        const snapshot = JSON.parse(
          JSON.stringify(target.instanceSnapshot),
        ) as SceneInstance;
        setScene((prev) => {
          const idExists = prev.instances.some(
            (i) => i.instanceId === snapshot.instanceId,
          );
          const parentExists = snapshot.instanceState.attachedToInstanceId
            ? prev.instances.some(
                (i) => i.instanceId === snapshot.instanceState.attachedToInstanceId,
              )
            : false;
          const restoredInstance: SceneInstance = {
            ...snapshot,
            instanceId: idExists
              ? `${snapshot.instanceId}-r${Date.now().toString(36).slice(-4)}`
              : snapshot.instanceId,
            visible: true,
            instanceState: {
              ...snapshot.instanceState,
              attachedToInstanceId: parentExists
                ? snapshot.instanceState.attachedToInstanceId
                : null,
              attachmentSlot: parentExists
                ? snapshot.instanceState.attachmentSlot
                : 'bench',
              attachedLocalOffset: parentExists
                ? snapshot.instanceState.attachedLocalOffset ?? null
                : null,
            },
          };
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            updatedAt: new Date().toISOString(),
            instances: [...prev.instances, restoredInstance],
          };
        });
      }

      labSoundEngine.play('ui-toggle', 0.85);
      notify(
        `Đã khôi phục "${target.nameVi}" trở lại phòng thí nghiệm OpenLab.`,
        'success',
      );
    },
    [trashedItems, notify],
  );

  // Khôi phục toàn bộ thiết bị trong Thùng rác
  const handleRestoreAllTrashedItems = useCallback(() => {
    if (trashedItems.length === 0) return;
    const snapshots = trashedItems
      .map((item) => item.instanceSnapshot)
      .filter((s): s is SceneInstance => Boolean(s));
    const count = trashedItems.length;
    savePersistedTrashBinItems([], true);
    setTrashedItems([]);
    setModuleRegistryRevision((r) => r + 1);

    if (snapshots.length > 0) {
      setScene((prev) => {
        const existingIds = new Set(prev.instances.map((i) => i.instanceId));
        const restoredList: SceneInstance[] = [];
        for (const rawSnap of snapshots) {
          const snap = JSON.parse(JSON.stringify(rawSnap)) as SceneInstance;
          const nextId = existingIds.has(snap.instanceId)
            ? `${snap.instanceId}-r${Math.random().toString(36).slice(2, 6)}`
            : snap.instanceId;
          existingIds.add(nextId);
          restoredList.push({
            ...snap,
            instanceId: nextId,
            visible: true,
            instanceState: {
              ...snap.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'bench',
              attachedLocalOffset: null,
            },
          });
        }
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: [...prev.instances, ...restoredList],
        };
      });
    }

    labSoundEngine.play('step-complete', 0.85);
    notify(
      `Đã khôi phục toàn bộ ${count} thiết bị từ Thùng rác trở lại OpenLab.`,
      'success',
    );
  }, [trashedItems, notify]);

  // Xóa vĩnh viễn 1 thiết bị từ Thùng rác (không bao giờ xuất hiện lại kể cả sau Restart, Reset hay Update)
  const handlePermanentDeleteTrashedItem = useCallback(
    (trashId: string) => {
      const target = trashedItems.find((item) => item.trashId === trashId);
      if (!target) return;

      equipmentRepository.deleteById(target.assetId);
      openLabAssetLoader.invalidateAssetCache(target.assetId);
      equipmentImagePreviewController.hide('close');

      setDeletedCatalogAssetIds((prev) => {
        const next = prev.includes(target.assetId)
          ? prev
          : [...prev, target.assetId];
        registerPermanentlyRemovedAssetIds(next);
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              'ol3d_deleted_catalog_assets_v1',
              JSON.stringify(next),
            );
            window.localStorage.setItem(
              'ol3d_permanently_deleted_equipment_v1',
              JSON.stringify(next),
            );
          } catch {
            // Ignore storage error
          }
          void fetch('/api/catalog/deleted-assets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ assetId: target.assetId, assetIds: next }),
          }).catch(() => {});
        }
        return next;
      });

      setTrashedItems((prev) => {
        const remaining = prev.filter(
          (item) =>
            item.trashId !== trashId && item.assetId !== target.assetId,
        );
        savePersistedTrashBinItems(remaining, true);
        return remaining;
      });

      setScene((prev) => {
        const remaining = prev.instances.filter(
          (inst) => inst.assetId !== target.assetId,
        );
        if (remaining.length === prev.instances.length) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: remaining,
        };
      });

      setModuleRegistryRevision((r) => r + 1);
      labSoundEngine.play('ui-click', 0.8);
      notify(
        `Đã xóa vĩnh viễn "${target.nameVi}" khỏi OpenLab và dữ liệu hệ thống.`,
        'info',
      );
    },
    [trashedItems, notify],
  );

  // Đồng bộ metadata ảnh thực tế của toàn bộ thiết bị vào EquipmentImagePreviewController (Mục 5.1)
  useEffect(() => {
    equipmentImagePreviewController.syncLibraryEntries(allAssets, (asset) => {
      const mod = htmlEquipmentModuleRegistry.getModule(asset.assetId);
      const uploadedDataUrl = htmlEquipmentModuleRegistry.getUploadedRealPhoto(
        asset.assetId,
      );
      const customCaption = htmlEquipmentModuleRegistry.getCustomPhotoCaption(
        asset.assetId,
      );
      return {
        uploadedDataUrl,
        rawRealPhotoMeta: mod?.realPhotoMeta
          ? {
              ...mod.realPhotoMeta,
              caption: customCaption || mod.realPhotoMeta.caption,
            }
          : customCaption
            ? { caption: customCaption }
            : undefined,
        fallbackSvgMarkup: mod?.realPhotoMarkup,
      };
    });
  }, [allAssets, moduleRegistryRevision]);

  const filteredAssets = useMemo(
    () =>
      equipmentRepository
        .list({
          search: searchQuery,
          subject: selectedSubject,
          category: selectedCategory,
          verificationStatus: selectedVerification,
          format: selectedFormat,
        })
        .filter(
          (asset) =>
            !deletedCatalogAssetIdsSet.has(asset.assetId) &&
            !isAssetInCatalogTrash(asset.assetId) &&
            // Món chỉ sinh nội bộ (VD: mẩu giấy pH xé từ tập) không liệt
            // kê cho người dùng chọn ở thanh dụng cụ / tìm kiếm /
            // AssetExplorer — entry vẫn tồn tại trong catalog để logic
            // xé giấy sinh instance được.
            isListableCatalogAsset(asset),
        ),
    [
      searchQuery,
      selectedSubject,
      selectedCategory,
      selectedVerification,
      selectedFormat,
      moduleRegistryRevision,
      deletedCatalogAssetIdsSet,
      trashedItems,
    ],
  );

  const categories = useMemo(() => equipmentRepository.listCategories(), []);
  const kits = useMemo(() => kitRepository.list(), []);
  const environments = useMemo(() => environmentRepository.list(), []);
  const experiments = useMemo(() => experimentRepository.list(), []);

  const activeEnvironment = useMemo(
    () => environmentRepository.getById(scene.environmentId) ?? environments[0],
    [scene.environmentId, environments],
  );

  const activeExperiment = useMemo(
    () => experimentRepository.getById(scene.experimentId) ?? experiments[0],
    [scene.experimentId, experiments],
  );

  const selectedInstance = useMemo(
    () =>
      scene.instances.find((i) => i.instanceId === selectedInstanceId) ?? null,
    [scene.instances, selectedInstanceId],
  );

  const activeInspectedAsset = useMemo(() => {
    if (viewMode === 'single-asset') {
      if (selectedCatalogAssetId && assetsMap.has(selectedCatalogAssetId)) {
        return assetsMap.get(selectedCatalogAssetId) ?? null;
      }
      if (selectedInstance) {
        return assetsMap.get(selectedInstance.assetId) ?? null;
      }
      return allAssets[0] ?? null;
    }
    if (selectedInstance) {
      return assetsMap.get(selectedInstance.assetId) ?? null;
    }
    if (selectedCatalogAssetId) {
      return assetsMap.get(selectedCatalogAssetId) ?? null;
    }
    return allAssets[0] ?? null;
  }, [
    viewMode,
    selectedInstance,
    selectedCatalogAssetId,
    assetsMap,
    allAssets,
  ]);

  const presentAssetIdsSet = useMemo(
    () =>
      new Set(scene.instances.filter((i) => i.visible).map((i) => i.assetId)),
    [scene.instances],
  );

  const requiredExperimentAssetIdsSet = useMemo(
    () =>
      new Set(activeExperiment.steps.flatMap((s) => s.requiredAssetIds)),
    [activeExperiment],
  );

  // Synchronized Selection Handlers
  const handleSelectCatalogAsset = useCallback(
    (assetId: string) => {
      setSelectedCatalogAssetId(assetId);
      const matchingInst = sceneInstancesRef.current.find(
        (i) => i.assetId === assetId,
      );
      if (matchingInst) {
        setSelectedInstanceId(matchingInst.instanceId);
      } else {
        setSelectedInstanceId(null);
      }
    },
    [],
  );

  const handleSelectSceneInstance = useCallback(
    (instanceId: string | null) => {
      setSelectedInstanceId(instanceId);
      if (instanceId) {
        const inst = sceneInstancesRef.current.find(
          (i) => i.instanceId === instanceId,
        );
        if (inst) {
          setSelectedCatalogAssetId(inst.assetId);
          if (equipmentImagePreviewController.getState().visible) {
            equipmentImagePreviewController.preview(inst.assetId, 'pinned');
          }
        }
      } else {
        equipmentImagePreviewController.hide('viewport-click');
      }
    },
    [],
  );

  // Add Single Asset to 3D Scene (Full Bundle Spawn: 3D Model + Synchronized Control Panel State)
  const handleAddAssetToScene = useCallback(
    (
      assetId: string,
      customPosM?: [number, number, number],
      directAssetOverride?: AssetDefinition,
      initialStatePatch?: Partial<SceneInstance['instanceState']>,
      options?: { suppressDuplicateNotice?: boolean },
    ) => {
      const asset =
        directAssetOverride ??
        assetsMap.get(assetId) ??
        htmlEquipmentModuleRegistry.getModule(assetId)?.asset;
      if (!asset) {
        // Trước đây return im lặng: kéo/thả món không tìm thấy asset thì
        // không có gì xảy ra, người dùng tưởng "kéo không được". Báo rõ
        // để lỗi không bao giờ im lặng nữa.
        console.warn('[OpenLab] Không tìm thấy dụng cụ để đặt lên bàn:', assetId);
        notify(`Không tìm thấy dụng cụ "${assetId}" — không đặt được lên bàn.`, 'error');
        return;
      }

      // Cảnh báo đặt trùng: món đã có trên bàn thì báo rõ bằng tiếng Việt
      // (vẫn đặt thêm, không chặn) — trước đây bấm "Đặt lên bàn" lần 2
      // lặng lẽ tạo thêm bản sao "(#2)" khiến người dùng tưởng món đầu
      // bị mất. Chỉ các đường đặt tự động của hệ thống mới tắt cảnh báo
      // (suppressDuplicateNotice) vì chúng cố tình tạo thêm instance.
      const duplicateCount = sceneInstancesRef.current.filter(
        (i) => i.assetId === asset.assetId,
      ).length;

      // Dây dẫn / Dây nối mạch độc lập: không giới hạn số lượng, mỗi lần lấy sẽ
      // tạo 1 sợi dây 3D độc lập có ID riêng và tự xoay vòng màu (Đỏ / Đen / Xanh dương).
      if (isDcWireCatalogAsset(asset)) {
        setDcWireSpawnColorHex(undefined);
        setDcWireSpawnPositionXZ(
          customPosM && Number.isFinite(customPosM[0]) && Number.isFinite(customPosM[2])
            ? [customPosM[0], customPosM[2]]
            : undefined,
        );
        setDcWireSpawnRequests((n) => n + 1);
        return;
      }

      const newInstanceId = `inst-${asset.slug.slice(0, 10)}-${Date.now()
        .toString(36)
        .slice(-4)}-${Math.random().toString(36).slice(2, 5)}`;

      setScene((prev) => {
        const existingCount = prev.instances.filter(
          (i) => i.assetId === asset.assetId,
        ).length;
        const archSpawn = asset.geometry.proceduralArchetype;
        let rawPosX = customPosM
          ? Number.isFinite(customPosM[0])
            ? customPosM[0]
            : 0
          : 0;
        let rawPosZ = customPosM
          ? Number.isFinite(customPosM[2])
            ? customPosM[2]
            : 0.08
          : 0.08;
        if (!customPosM && archSpawn === 'laser-3beam-source') {
          rawPosX = -0.24;
          rawPosZ = Number(((existingCount % 3) * 0.12 - (existingCount > 0 ? 0.06 : 0)).toFixed(3));
        } else if (!customPosM && isOpticArchetype(archSpawn)) {
          const activeLaser = prev.instances.find((inst) => {
            if (!inst.visible) return false;
            const a = assetsMap.get(inst.assetId);
            return a?.geometry.proceduralArchetype === 'laser-3beam-source';
          });
          const existingOpticsCount = prev.instances.filter((inst) => {
            if (!inst.visible) return false;
            const a = assetsMap.get(inst.assetId);
            return isOpticArchetype(a?.geometry.proceduralArchetype);
          }).length;
          if (activeLaser) {
            const lx = activeLaser.transform.positionM[0];
            const lz = activeLaser.transform.positionM[2];
            const ry = activeLaser.transform.rotationRad[1] ?? 0;
            const dist = 0.22 + existingOpticsCount * 0.16;
            rawPosX = Number((lx + Math.cos(ry) * dist).toFixed(3));
            rawPosZ = Number((lz - Math.sin(ry) * dist).toFixed(3));
          } else {
            rawPosX = Number((0.02 + existingOpticsCount * 0.16).toFixed(3));
            rawPosZ = 0;
          }
        }
        const isWallShelfSpawn =
          customPosM !== undefined &&
          matchWallShelfAtWorldPosition(
            rawPosX,
            BENCH_SURFACE_Y + (Number.isFinite(customPosM[1]) ? customPosM[1] : 0),
            rawPosZ,
          ) !== null;
        const posX = isWallShelfSpawn
          ? rawPosX
          : Math.max(-1.95, Math.min(1.95, rawPosX));
        const posZ = isWallShelfSpawn
          ? rawPosZ
          : Math.max(-0.72, Math.min(0.72, rawPosZ));

        let finalPosX = posX;
        let finalPosZ = posZ;
        if (customPosM && !isWallShelfSpawn) {
          const occupiedSameAsset = prev.instances
            .filter((i) => i.visible && i.assetId === asset.assetId)
            .map(
              (i) =>
                [
                  i.transform.positionM[0],
                  0,
                  i.transform.positionM[2],
                ] as [number, number, number],
            );
          [finalPosX, , finalPosZ] = resolveSpawnPosition(
            [posX, 0, posZ],
            occupiedSameAsset,
          );
        } else if (!customPosM && archSpawn !== 'laser-3beam-source' && !isOpticArchetype(archSpawn)) {
          // Click-to-spawn: đặt gần tâm bàn có thể nhìn thấy và tự giãn theo xoắn ốc chống đè mọi dụng cụ đang có trên bàn.
          const occupiedAllBench = prev.instances
            .filter((i) => i.visible && !i.instanceState.attachedToInstanceId)
            .map(
              (i) =>
                [
                  i.transform.positionM[0],
                  0,
                  i.transform.positionM[2],
                ] as [number, number, number],
            );
          [finalPosX, , finalPosZ] = resolveBenchSpawnPosition(
            [posX, 0, posZ],
            occupiedAllBench,
          );
        }

        const defaultCap = asset.scientificProperties.capacity
          ? asset.scientificProperties.capacity.value * 0.5
          : undefined;

        const newInstance: SceneInstance = {
          instanceId: newInstanceId,
          assetId: asset.assetId,
          assetVersion: asset.assetVersion || '1.0.0',
          customLabel:
            existingCount === 0
              ? asset.name.vi
              : `${asset.name.vi} (#${existingCount + 1})`,
          parentZone: 'bench-main',
          transform: {
            positionM: [
              finalPosX,
              isWallShelfSpawn && customPosM ? customPosM[1] : 0,
              finalPosZ,
            ],
            rotationRad: [0, 0, 0],
            displayScale: [1, 1, 1],
          },
          visible: true,
          locked: false,
          labelVisible: true,
          instanceState: (() => {
            const customMod = htmlEquipmentModuleRegistry.getModule(
              asset.assetId,
            );
            const arch = asset.geometry.proceduralArchetype;
            const hoachatSpec = arch ? HOACHAT_BY_ARCHETYPE[arch] : undefined;
            const initialLiquidMl =
              arch === 'thermal-heating-vessel' ||
              arch === 'beaker-bomex-100' ||
              arch === 'evaporating-porcelain-dish' ||
              arch === 'porcelain-dish'
                ? 0
                : arch === 'reagent-bottle-agno3-400'
                  ? 300
                  : hoachatSpec?.state === 'liquid'
                    ? hoachatSpec.initialCapacity
                    : hoachatSpec?.state === 'solid'
                      ? undefined
                      : defaultCap;
            const baseState: SceneInstance['instanceState'] = {
              liquidLevelMl: initialLiquidMl,
              baseLiquidLevelMl: initialLiquidMl,
              ...(hoachatSpec?.state === 'liquid'
                ? { liquidSubstance: hoachatSpec.id as 'cuso4' | 'br2' | 'hcl' | 'h2so4' }
                : arch === 'reagent-bottle-agno3-400'
                  ? { liquidSubstance: 'agno3' as const, phAgMmol: 30 }
                  : {}),
              ...(hoachatSpec?.state === 'solid'
                ? { solidMassG: hoachatSpec.initialCapacity }
                : {}),
              ...(arch === 'chemical-lab-spoon'
                ? { spoonSolidType: 'none' as const, spoonSolidMassG: 0 }
                : {}),
              iceMassG: arch === 'ice-cubes-tray' ? 100 : 0,
              thermalPhase: 'liquid-heating',
              measuredMassG: 0,
              tareOffsetG: 0,
              jawOpeningMm: 25,
              springExtensionN: 1.5,
              isPoweredOn: true,
              incidentAngleDeg: 30,
              galvanometerDeflection: 0.6,
              multimeterMode: 'V',
              multimeterValue: 12.0,
              magnification: arch === 'optical-microscope' ? 4 : 40,
              temperatureC:
                arch === 'ice-cubes-tray'
                  ? -5.0
                  : arch === 'alcohol-burner'
                    ? 0.0
                    : arch === 'thermal-heating-vessel' ||
                        arch === 'thermometer' ||
                        arch === 'beaker-250' ||
                        arch === 'beaker-bomex-100' ||
                        arch === 'erlenmeyer-flask' ||
                        arch === 'reagent-bottle-agno3-400'
                      ? 25.0
                      : 78.5,
              isHeating:
                arch === 'alcohol-burner' || arch === 'thermal-heating-vessel'
                  ? false
                  : true,
              switchClosed: arch === 'dc-power-supply',
              ...(arch === 'dc-power-supply' ? { supplyVoltageV: 6.0 } : {}),
              ...(arch === 'dc-resistor' ? { resistanceOhm: 10.0 } : {}),
              slot1Inserted: false,
              slot1Reversed: false,
              slot2Inserted: false,
              slot2Reversed: false,
              sliderRatio: 0.5,
              rheostatOhm: 10.0,
              ammeterReadingA: 0,
              ammeterRangeMaxA: 0.6,
              ...(arch === 'friction-wood-block' ? { woodOnEdge: false } : {}),
              ...(arch === 'rolls-royce-phantom' ? { carDoorsOpen: false } : {}),
              ...(arch === 'roberval-balance' ? { robervalRiderGrams: 0 } : {}),
              ...(arch === 'roberval-mystery-weight'
                ? { robervalMysteryMassG: generateRandomMysteryMassG() }
                : {}),
              ...(arch === 'digital-timer-mc964' || arch === 'stopwatch'
                ? {
                    timerAcPlugged: false,
                    timerConnectedOutletId: null,
                    timerSocketIndex: 1,
                    timerPowerOn: false,
                    timerRange: '9.999' as const,
                    timerMode: 'A' as const,
                    timerElapsedSec: 0,
                    timerRunning: false,
                    timerShowLabels: true,
                    timerActivePart: '1' as const,
                    timerNotice:
                      'Chưa cắm phích điện 220V — Hãy đặt Ổ điện 3 lỗ 220V (Điện Quang) lên bàn rồi kéo phích cắm 2 chân vào ổ điện.',
                  }
                : {}),
              ...(arch === 'ac-power-strip-220v'
                ? {
                    outletPowerOn: true,
                  }
                : {}),
              ...(arch === 'optical-beam-lamp'
                ? {
                    opticalBulbDistanceCm: 4.0,
                    opticalPowerOn: true,
                    opticalCutaway: false,
                    opticalShowRays: true,
                  }
                : {}),
              ...(arch === 'narrow-wide-beam-kit'
                ? {
                    beamKitAcPlugged: false,
                    beamKitConnectedOutletId: null,
                    beamKitSocketIndex: 0,
                    beamKitLampOn: false,
                    beamKitInstalledPlate: 'single' as const,
                    beamKitFanVariant: 'divergent' as const,
                    beamKitDarkMode: false,
                    beamKitShowRayDiagram: false,
                    beamKitBoxAngleDeg: 0,
                    beamKitBoxPosX: -0.185,
                    beamKitBoxPosZ: 0,
                    beamKitCameraPreset: 'default' as const,
                  }
                : {}),
              ...(arch === 'spring-dynamometer-stb-1n' ||
              arch === 'spring-dynamometer-stb-2-5n' ||
              arch === 'spring-dynamometer-stb-5n'
                ? {
                    dynStbHoldForce: false,
                    dynStbTargetForceN: 0,
                    dynStbActionToken: 0,
                    dynStbActionType: null,
                  }
                : {}),
              ...(arch === 'laser-3beam-source'
                ? {
                    laserBeams: [false, false, false] as [boolean, boolean, boolean],
                    laserInteractionMode: 'move' as const,
                  }
                : {}),
              ...(isOpticArchetype(arch)
                ? {
                    laserOpticIor: 1.5,
                    laserShowAnnotations: false,
                    laserWhiteDispersion: false,
                    laserInteractionMode: 'move' as const,
                  }
                : {}),
              ...(arch === 'moment-torque-stand'
                ? {
                    momentPhysicsMode: 'learning_static' as const,
                    momentObserving: true,
                    momentGravityMps2: MOMENLUC_ASSUMED_DEFAULTS.gravityMps2,
                    momentDefaultMassKg: MOMENLUC_ASSUMED_DEFAULTS.weightMassKg,
                    momentVisualLayers: { ...MOMENLUC_DEFAULT_VISUAL_LAYERS },
                    momentActiveScenarioId: null,
                  }
                : {}),
              ...(arch === 'moment-hooked-weight-box'
                ? {
                    momentBoxOpen: true,
                    momentSelectedWeightId: 'W1',
                    momentDefaultMassKg: MOMENLUC_ASSUMED_DEFAULTS.weightMassKg,
                    momentWeights: createInitialMomentWeights(),
                  }
                : {}),
              // Giấy chỉ thị pH vạn năng: tập giấy ban đầu gấp lại, còn đủ
              // 6 mẩu giấy; mẩu giấy rời ban đầu chưa đo.
              ...(arch === 'ph-paper-booklet'
                ? {
                    phPaperOpen: false,
                    phStripsLeft: PH_PAPER_STRIP_COUNT,
                    phMatchCell: null,
                    phMatchHighlight: false,
                  }
                : {}),
              ...(arch === 'ph-paper-strip'
                ? {
                    phStripState: 'fresh' as const,
                    phMeasuredPh: null,
                    phMeasuredColorHex: null,
                    phBleaching: false,
                    phSourceBookletId: null,
                  }
                : {}),
              // Giấy quỳ tím (đợt định lượng): tập quỳ ban đầu còn đủ 6
              // mẩu; mẩu quỳ rời ban đầu chưa đo.
              ...(arch === 'litmus-paper-booklet-blue' ||
              arch === 'litmus-paper-booklet-red'
                ? {
                    litmusStripColor: (arch === 'litmus-paper-booklet-blue'
                      ? 'blue'
                      : 'red') as LitmusKind,
                    litmusStripsLeft: LITMUS_STRIP_COUNT,
                  }
                : {}),
              ...(arch === 'litmus-paper-strip-blue' ||
              arch === 'litmus-paper-strip-red'
                ? {
                    litmusStripColor: (arch === 'litmus-paper-strip-blue'
                      ? 'blue'
                      : 'red') as LitmusKind,
                    litmusStripState: 'fresh' as const,
                    litmusMeasuredPh: null,
                    litmusMeasuredColorHex: null,
                    litmusBleaching: false,
                    litmusSourceBookletId: null,
                  }
                : {}),
              ...(arch === 'chemical-bottle-na-metal'
                ? {
                    naClSodiumCapOpen: false,
                    naClSodiumCapOpenAtSec: undefined,
                  }
                : {}),
              // Thí nghiệm Dây sắt + Clo: dây sắt chưa gắn than, chưa
              // nóng đỏ.
              ...(arch === 'iron-wire-coil'
                ? {
                    feClCharcoalAttached: false,
                    feClTongsHoldingWire: false,
                    feClWireHeated: false,
                    feClWireInFlask: false,
                  }
                : {}),
              // Kẹp gắp / muỗng đốt: ban đầu chưa giữ/đựng mẩu natri.
              ...(arch === 'metal-tongs'
                ? {
                    naClTongsHolding: false,
                  }
                : {}),
              ...(arch === 'combustion-spoon'
                ? {
                    naClSpoonLoaded: false,
                    naClSpoonHeated: false,
                  }
                : {}),
              ...(arch === 'red-phosphorus-bottle'
                ? {
                    solidMassG: 25,
                    pO2JarOpen: false,
                  }
                : {}),
              ammeterNeedleAngleRad: 0.52,
              voltmeterReadingV: 0,
              voltmeterRangeMaxV: 6.0,
              voltmeterNeedleAngleRad: 0.52,
              bulbPowerW: 0,
              bulbCurrentA: 0,
              bulbVoltageV: 0,
              weightsPiston1: 0,
              weightsPiston2: 0,
              showPascalArrows: true,
              showForceVectors: true,
              showRulerGrid: true,
              capOpen: false,
              bottleTilted: false,
              glassOpacity: 0.58,
              chemicalReactionMode:
                arch === 'copper-wire-ring-3g' || arch === 'bent-iron-rod'
                  ? 'pure'
                  : 'none',
              reactionProgress: arch === 'bent-iron-rod' ? 0 : 1.0,
              showIntegratedBalance: false,
            };
            let mergedState: SceneInstance['instanceState'] = baseState;
            if (customMod) {
              const ctrl = customMod.moduleControls;
              const savedDefaultPatch =
                htmlEquipmentModuleRegistry.getDefaultStatePatch(asset.assetId);
              mergedState = {
                ...baseState,
                [ctrl.stateKey]: ctrl.defaultValue,
                ...(ctrl.stateKey === 'liquidLevelMl'
                  ? {
                      liquidLevelMl: ctrl.defaultValue,
                      baseLiquidLevelMl: ctrl.defaultValue,
                    }
                  : {}),
                ...(savedDefaultPatch ?? {}),
              };
            }
            if (initialStatePatch) {
              mergedState = {
                ...mergedState,
                ...initialStatePatch,
                ...(initialStatePatch.liquidLevelMl !== undefined &&
                initialStatePatch.baseLiquidLevelMl === undefined
                  ? { baseLiquidLevelMl: initialStatePatch.liquidLevelMl }
                  : {}),
              };
            }
            return mergedState;
          })(),
        };

        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: [...prev.instances, newInstance],
        };
      });

      setSelectedInstanceId(newInstanceId);
      setSelectedCatalogAssetId(asset.assetId);
      setViewMode('lab-scene');
      labSoundEngine.play(
        asset.materialCategory === 'borosilicate-glass' ? 'glass-clink' : 'wood-place',
        { intensity: 0.9 },
      );
      if (duplicateCount > 0 && !options?.suppressDuplicateNotice) {
        notify(
          `Bàn đã có "${asset.name.vi}" rồi — vừa đặt thêm một cái nữa (tổng ${duplicateCount + 1} cái).`,
          'warning',
        );
      } else {
        notify(
          `Đã đặt "${asset.name.vi}" kèm Bảng điều khiển tương tác vào bàn thí nghiệm 3D.`,
          'success',
        );
      }
    },
    [assetsMap, notify],
  );

  // Giấy chỉ thị pH vạn năng: xé 1 mẩu giấy từ tập giấy — tạo instance
  // mẩu giấy rời cạnh tập giấy và trừ số giấy còn lại trong tập.
  const handlePhPaperTearStrip = useCallback(
    (bookletInstanceId: string) => {
      const booklet = sceneInstancesRef.current.find(
        (i) => i.instanceId === bookletInstanceId,
      );
      if (!booklet) return;
      const stripsLeft =
        booklet.instanceState.phStripsLeft ?? PH_PAPER_STRIP_COUNT;
      if (stripsLeft <= 0) {
        notify(
          '⚠️ Tập giấy đã hết mẩu giấy — lấy tập giấy mới từ tủ thiết bị.',
          'warning',
        );
        return;
      }
      if (!booklet.instanceState.phPaperOpen) {
        notify(
          '📖 Tập giấy đang gấp — bấm vào bìa để mở tập giấy trước rồi mới xé được giấy.',
          'info',
        );
        return;
      }
      const [bx, , bz] = booklet.transform.positionM;
      handleAddAssetToScene(
        'OL3D-EQP-PHP-0002',
        [
          Number(Math.max(-1.95, Math.min(1.95, bx + 0.1)).toFixed(3)),
          0,
          Number(Math.max(-0.72, Math.min(0.72, bz + 0.02)).toFixed(3)),
        ],
        undefined,
        {
          phStripState: 'fresh',
          phMeasuredPh: null,
          phMeasuredColorHex: null,
          phBleaching: false,
          phSourceBookletId: bookletInstanceId,
        },
        { suppressDuplicateNotice: true },
      );
      // Trừ số giấy còn lại trong tập (dùng setScene trực tiếp để tránh
      // phụ thuộc vào handleUpdateInstanceState định nghĩa sau).
      setScene((prev) => ({
        ...prev,
        instances: prev.instances.map((inst) =>
          inst.instanceId === bookletInstanceId
            ? {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  phStripsLeft: stripsLeft - 1,
                },
              }
            : inst,
        ),
      }));
      notify(
        `✂️ Đã xé 1 mẩu giấy pH (còn ${stripsLeft - 1}/${PH_PAPER_STRIP_COUNT} mẩu trong tập) — kéo mẩu giấy nhúng vào ống nghiệm có dung dịch để đo pH.`,
        'success',
      );
    },
    [handleAddAssetToScene, notify],
  );

  // Giấy quỳ tím (đợt định lượng): xé 1 mẩu quỳ từ tập quỳ — tạo
  // instance mẩu quỳ rời cạnh tập quỳ và trừ số quỳ còn lại trong tập.
  const handleLitmusTearStrip = useCallback(
    (bookletInstanceId: string) => {
      const booklet = sceneInstancesRef.current.find(
        (i) => i.instanceId === bookletInstanceId,
      );
      if (!booklet) return;
      const kind: LitmusKind =
        booklet.instanceState.litmusStripColor ?? 'blue';
      const stripsLeft =
        booklet.instanceState.litmusStripsLeft ?? LITMUS_STRIP_COUNT;
      if (stripsLeft <= 0) {
        notify(
          '⚠️ Tập quỳ đã hết mẩu quỳ — lấy tập quỳ mới từ tủ thiết bị.',
          'warning',
        );
        return;
      }
      const stripAssetId =
        kind === 'blue' ? 'OL3D-EQP-LTM-0003' : 'OL3D-EQP-LTM-0004';
      if (!assetsMap.get(stripAssetId)) {
        notify(
          'Mẩu giấy quỳ rời đã bị gỡ khỏi hệ thống — hãy dùng trực tiếp tập giấy quỳ hoặc giấy pH để thử dung dịch.',
          'info',
        );
        return;
      }
      const [bx, , bz] = booklet.transform.positionM;
      handleAddAssetToScene(
        stripAssetId,
        [
          Number(Math.max(-1.95, Math.min(1.95, bx + 0.1)).toFixed(3)),
          0,
          Number(Math.max(-0.72, Math.min(0.72, bz + 0.02)).toFixed(3)),
        ],
        undefined,
        {
          litmusStripColor: kind,
          litmusStripState: 'fresh',
          litmusMeasuredPh: null,
          litmusMeasuredColorHex: null,
          litmusBleaching: false,
          litmusSourceBookletId: bookletInstanceId,
        },
        { suppressDuplicateNotice: true },
      );
      // Trừ số quỳ còn lại trong tập (dùng setScene trực tiếp để tránh
      // phụ thuộc vào handleUpdateInstanceState định nghĩa sau).
      setScene((prev) => ({
        ...prev,
        instances: prev.instances.map((inst) =>
          inst.instanceId === bookletInstanceId
            ? {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  litmusStripsLeft: stripsLeft - 1,
                },
              }
            : inst,
        ),
      }));
      notify(
        `✂️ Đã xé 1 mẩu quỳ ${kind === 'blue' ? 'xanh' : 'đỏ'} (còn ${stripsLeft - 1}/${LITMUS_STRIP_COUNT} mẩu trong tập) — kéo mẩu quỳ nhúng vào ống nghiệm có dung dịch để thử acid / base.`,
        'success',
      );
    },
    [assetsMap, handleAddAssetToScene, notify],
  );

  // Thí nghiệm Natri + Clo: đặt thêm 1 dụng cụ từ catalog cạnh 1
  // instance (VD: dao/kẹp/muỗng cạnh lọ natri, đĩa thủy tinh cạnh bình
  // clo). Không đặt trùng nếu dụng cụ đó đã có trên bàn.
  const handleNaClSpawnEquipment = useCallback(
    (assetId: string, nearInstanceId: string) => {
      const near = sceneInstancesRef.current.find(
        (i) => i.instanceId === nearInstanceId,
      );
      if (!near) return;
      const alreadyThere = sceneInstancesRef.current.some(
        (i) => i.visible && i.assetId === assetId,
      );
      if (alreadyThere) return;
      const asset = assetsMap.get(assetId);
      if (!asset) return;
      const [nx, , nz] = near.transform.positionM;
      const placedCount = sceneInstancesRef.current.filter(
        (i) => i.visible,
      ).length;
      const offsetX = 0.12 + (placedCount % 3) * 0.12;
      const offsetZ = 0.08 + Math.floor((placedCount % 9) / 3) * 0.1;
      handleAddAssetToScene(
        assetId,
        [
          Number(Math.max(-1.95, Math.min(1.95, nx + offsetX)).toFixed(3)),
          0,
          Number(Math.max(-0.72, Math.min(0.72, nz + offsetZ)).toFixed(3)),
        ],
        undefined,
        undefined,
        { suppressDuplicateNotice: true },
      );
      notify(
        `🧰 Đã đặt ${asset?.name.vi ?? assetId} cạnh ${near.assetId === 'OL3D-EQP-CHM-NA' ? 'lọ natri' : 'bình khí clo'}.`,
        'success',
      );
    },
    [assetsMap, handleAddAssetToScene, notify],
  );

  // Batch Add Multiple Selected Assets
  const handleBatchAddAssetsToScene = useCallback(
    (assetIds: string[]) => {
      if (assetIds.length === 0) return;
      assetIds.forEach((id, i) => {
        const offsetX = Number((-0.35 + (i % 5) * 0.17).toFixed(3));
        const offsetZ = Number((0.12 + Math.floor(i / 5) * 0.12).toFixed(3));
        handleAddAssetToScene(id, [offsetX, 0, offsetZ], undefined, undefined, {
          suppressDuplicateNotice: true,
        });
      });
      notify(`Đã thêm ${assetIds.length} thiết bị vào bàn thí nghiệm.`, 'success');
    },
    [handleAddAssetToScene, notify],
  );

  // Place all missing required equipment for the active experiment
  const handlePlaceAllRequiredForExperiment = useCallback(() => {
    const reqIds = Array.from(
      new Set(activeExperiment.steps.flatMap((s) => s.requiredAssetIds)),
    );
    const missing = reqIds.filter((id) => !presentAssetIdsSet.has(id));
    if (missing.length === 0) {
      notify('Bàn thí nghiệm đã có đầy đủ dụng cụ cho bài học này.', 'info');
      return;
    }
    missing.forEach((id, idx) => {
      const offsetX = Number((-0.32 + (idx % 4) * 0.22).toFixed(3));
      const offsetZ = Number((0.08 + Math.floor(idx / 4) * 0.14).toFixed(3));
      handleAddAssetToScene(id, [offsetX, 0, offsetZ], undefined, undefined, {
        suppressDuplicateNotice: true,
      });
    });
    notify(`Đã đặt bổ sung ${missing.length} dụng cụ còn thiếu lên bàn.`, 'success');
  }, [activeExperiment, presentAssetIdsSet, handleAddAssetToScene, notify]);

  // Load an Entire Equipment Kit into Scene
  const handleLoadKitToScene = useCallback(
    (kit: EquipmentKit) => {
      const isOhmLawKit = kit.kitId === 'OL3D-KIT-OHM-LAW-0001';
      const nextInstances: SceneInstance[] = [];
      kit.items.forEach((item, index) => {
        const asset = assetsMap.get(item.assetId);
        if (!asset) return;
        const isPascalPress =
          asset.geometry.proceduralArchetype === 'pascal-hydraulic-press';
        // Nếu bộ kit đã có Bình thông nhau Pascal (đã tích hợp sẵn 8 quả nặng kéo thả trực tiếp trên khay trước),
        // đặt Bình thông nhau ở chính giữa bàn để học sinh thao tác kéo thả từng quả nặng thuận tiện nhất
        if (
          kit.kitId === 'OL3D-KIT-PASCAL-0001' &&
          asset.geometry.proceduralArchetype === 'pascal-weight-100g'
        ) {
          return;
        }
        const kArch = asset.geometry.proceduralArchetype;
        const ohmLawSlotMap: Record<string, [number, number, number]> = {
          'dc-power-supply': [-0.36, 0, -0.06],
          'dc-knife-switch': [-0.12, 0, -0.06],
          'dc-ammeter': [0.12, 0, -0.06],
          'dc-resistor': [-0.26, 0, 0.14],
          'dc-rheostat-20': [0.02, 0, 0.14],
          'dc-voltmeter': [0.28, 0, 0.14],
        };
        const col = index % 4;
        const row = Math.floor(index / 4);
        const posX = isPascalPress
          ? 0
          : isOhmLawKit && kArch && ohmLawSlotMap[kArch]
            ? ohmLawSlotMap[kArch][0]
            : Number((-0.38 + col * 0.25).toFixed(3));
        const posZ = isPascalPress
          ? 0.04
          : isOhmLawKit && kArch && ohmLawSlotMap[kArch]
            ? ohmLawSlotMap[kArch][2]
            : Number((-0.06 + row * 0.2).toFixed(3));
        const kHoachat = kArch ? HOACHAT_BY_ARCHETYPE[kArch] : undefined;
        const defaultCap =
          kArch === 'thermal-heating-vessel' ||
          kArch === 'beaker-bomex-100' ||
          kArch === 'evaporating-porcelain-dish' ||
          kArch === 'porcelain-dish'
            ? 0
            : kArch === 'reagent-bottle-agno3-400'
              ? 300
              : kHoachat?.state === 'liquid'
                ? kHoachat.initialCapacity
                : kHoachat?.state === 'solid'
                  ? undefined
                  : asset.scientificProperties.capacity
                    ? asset.scientificProperties.capacity.value * 0.5
                    : undefined;

        nextInstances.push({
          instanceId: `inst-kit-${index + 1}-${Date.now().toString(36).slice(-3)}`,
          assetId: asset.assetId,
          assetVersion: item.assetVersion,
          customLabel: asset.name.vi,
          parentZone: 'bench-main',
          transform: {
            positionM: [posX, 0, posZ],
            rotationRad: [0, 0, 0],
            displayScale: [1, 1, 1],
          },
          visible: true,
          locked: false,
          labelVisible: true,
          instanceState: {
            liquidLevelMl: defaultCap,
            baseLiquidLevelMl: defaultCap,
            ...(kHoachat?.state === 'liquid'
              ? { liquidSubstance: kHoachat.id as 'cuso4' | 'br2' | 'hcl' | 'h2so4' }
              : {}),
            ...(kHoachat?.state === 'solid'
              ? { solidMassG: kHoachat.initialCapacity }
              : {}),
            ...(kArch === 'chemical-lab-spoon'
              ? { spoonSolidType: 'none' as const, spoonSolidMassG: 0 }
              : {}),
            measuredMassG: 0,
            tareOffsetG: 0,
            jawOpeningMm: 25,
            isPoweredOn: true,
            ...(kArch === 'dc-power-supply'
              ? { supplyVoltageV: 6.0, switchClosed: true }
              : {}),
            ...(kArch === 'dc-knife-switch'
              ? { switchClosed: isOhmLawKit }
              : {}),
            ...(kArch === 'dc-resistor'
              ? { resistanceOhm: 10.0 }
              : {}),
            ...(kArch === 'dc-rheostat-20'
              ? { sliderRatio: isOhmLawKit ? 0 : 0.5, rheostatOhm: isOhmLawKit ? 0 : 10.0 }
              : {}),
            incidentAngleDeg: 30,
            galvanometerDeflection: 0.6,
            multimeterMode: 'V',
            multimeterValue: 12.0,
            magnification: kArch === 'optical-microscope' ? 4 : 40,
            isHeating: true,
            weightsPiston1: 0,
            weightsPiston2: 0,
            capOpen: false,
            bottleTilted: false,
            glassOpacity: 0.58,
            chemicalReactionMode:
              asset.geometry.proceduralArchetype === 'copper-wire-ring-3g' ||
              asset.geometry.proceduralArchetype === 'bent-iron-rod'
                ? 'pure'
                : 'none',
            reactionProgress:
              asset.geometry.proceduralArchetype === 'bent-iron-rod' ? 0 : 1.0,
            ...(kArch === 'reagent-bottle-agno3-400'
              ? { liquidSubstance: 'agno3' as const, phAgMmol: 30 }
              : {}),
            showIntegratedBalance: false,
          },
        });
      });

      if (nextInstances.length > 0) {
        const matchingExp = experiments.find(
          (e) => e.recommendedKitId === kit.kitId,
        );
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          name: `Cảnh theo bộ: ${kit.name.vi}`,
          experimentId: matchingExp ? matchingExp.experimentId : prev.experimentId,
          updatedAt: new Date().toISOString(),
          instances: nextInstances,
        }));
        setSelectedInstanceId(null);
        setViewMode('lab-scene');
        setStudentGuidedStep(2);
        if (isOhmLawKit) {
          setIsLabInfoBarsVisible(true);
        }
        notify(`Đã bày bộ dụng cụ "${kit.name.vi}" lên bàn thí nghiệm.`, 'success');
      }
    },
    [assetsMap, experiments, notify],
  );

  // Pure solver: Reconciles cumulative multi-object mass on Electronic Balance,
  // cumulative volume displacement in Graduated Cylinder / Beaker, and cumulative force on Spring Dynamometer
  const reconcileCumulativeLabMeasurements = useCallback(
    (rawInstances: SceneInstance[]): SceneInstance[] => {
      const computeItemTotalMassG = (item: SceneInstance): number => {
        const itemAsset = assetsMap.get(item.assetId);
        const itemArch = itemAsset?.geometry.proceduralArchetype;
        if (itemArch === 'copper-wire-ring-3g') {
          return computeCopperReactionInfo(
            item.instanceState.chemicalReactionMode || 'pure',
            item.instanceState.reactionProgress ?? 1.0,
          ).currentMassG;
        }
        if (itemArch === 'bent-iron-rod') {
          return computeBentIronReactionInfo(
            item.instanceState.chemicalReactionMode || 'pure',
            item.instanceState.reactionProgress ?? 0,
            Boolean(item.instanceState.ironAgNO3Excess),
            {
              ironMassG: item.instanceState.ironSampleMassG,
              agNO3Mmol: item.instanceState.ironAgNO3AgMmol,
              ratioMode: item.instanceState.ironAgNO3RatioMode,
              molarRatioK: item.instanceState.ironAgNO3MolarRatioK,
            },
          ).currentMassG;
        }
        if (itemArch === 'roberval-mystery-weight') {
          return item.instanceState.robervalMysteryMassG ?? 63.4;
        }
        const dryMass =
          itemAsset?.scientificProperties.referenceMass?.value ?? 66.25;
        const isVessel =
          itemArch === 'beaker-250' ||
          itemArch === 'beaker-bomex-100' ||
          itemArch === 'graduated-cylinder' ||
          itemArch === 'erlenmeyer-flask' ||
          itemArch === 'thermal-heating-vessel' ||
          itemArch === 'porcelain-dish' ||
          itemArch === 'evaporating-porcelain-dish' ||
          itemArch === 'overflow-can' ||
          itemArch === 'distillation-flask' ||
          itemArch === 'reagent-bottle-agno3-400' ||
          isHoachatLiquidArchetype(itemArch);
        const hBottleSpec = itemArch ? HOACHAT_BY_ARCHETYPE[itemArch] : undefined;
        const waterMass =
          hBottleSpec?.state === 'solid'
            ? (item.instanceState.solidMassG ?? hBottleSpec.initialCapacity)
            : itemArch === 'red-phosphorus-bottle'
              ? (item.instanceState.solidMassG ?? 25)
              : isVessel
                ? (item.instanceState.baseLiquidLevelMl ??
                    item.instanceState.liquidLevelMl ??
                    0) * (hBottleSpec?.densityGPerCm3 ?? 1)
                : 0;
        const vesselSolidExtra =
          item.instanceState.vesselSolidType &&
          item.instanceState.vesselSolidType !== 'none'
            ? (item.instanceState.vesselSolidMassG ?? 0)
            : 0;
        const spoonSolidExtra =
          (itemArch === 'chemical-lab-spoon' || itemArch === 'combustion-spoon') &&
          item.instanceState.spoonSolidType &&
          item.instanceState.spoonSolidType !== 'none'
            ? (item.instanceState.spoonSolidMassG ?? 0)
            : 0;
        // Also include any specimens submerged inside this vessel if the vessel itself is on the balance!
        let submergedMass = 0;
        if (isVessel) {
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === item.instanceId &&
              sub.instanceState.attachmentSlot === 'inside-vessel'
            ) {
              const subAsset = assetsMap.get(sub.assetId);
              if (subAsset?.geometry.proceduralArchetype !== 'thermometer') {
                submergedMass +=
                  subAsset?.scientificProperties.referenceMass?.value ?? 66.25;
              }
            }
          }
        }
        return dryMass + waterMass + submergedMass + vesselSolidExtra + spoonSolidExtra;
      };

      // Map balanceId -> list of attached items on pan so we can arrange them without overlap
      const panItemsByBalance = new Map<string, SceneInstance[]>();
      for (const inst of rawInstances) {
        if (
          inst.visible &&
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'balance-pan'
        ) {
          const bId = inst.instanceState.attachedToInstanceId;
          const list = panItemsByBalance.get(bId) ?? [];
          list.push(inst);
          panItemsByBalance.set(bId, list);
        }
      }

      // Pass 1: Sync containers/items sitting on a balance pan or tripod/burner/stand first
      const pass1Instances = rawInstances.map((inst) => {
        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'balance-pan'
        ) {
          const parentBalance = rawInstances.find(
            (b) => b.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentBalance) {
            const rotY = parentBalance.transform.rotationRad[1] ?? 0;
            const panX =
              parentBalance.transform.positionM[0] - Math.sin(rotY) * 0.02;
            const panZ =
              parentBalance.transform.positionM[2] - Math.cos(rotY) * 0.02;
            const siblings =
              panItemsByBalance.get(parentBalance.instanceId) ?? [inst];
            const count = siblings.length;
            const idx = Math.max(
              0,
              siblings.findIndex((s) => s.instanceId === inst.instanceId),
            );
            const radius = count <= 1 ? 0 : 0.026;
            const angle = rotY + (idx * Math.PI * 2) / Math.max(1, count);
            const slotX = Number((panX + Math.cos(angle) * radius).toFixed(3));
            const slotZ = Number((panZ + Math.sin(angle) * radius).toFixed(3));
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [slotX, 0.068, slotZ] as [number, number, number],
              },
            };
          }
        }

        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'tripod-top'
        ) {
          const parentStand = rawInstances.find(
            (s) => s.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentStand && parentStand.visible) {
            const parentArch = assetsMap.get(parentStand.assetId)?.geometry
              .proceduralArchetype;
            const supportY =
              parentArch === 'alcohol-burner'
                ? 0.118
                : parentArch === 'retort-stand'
                  ? 0.016
                  : 0.128;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  parentStand.transform.positionM[0],
                  supportY,
                  parentStand.transform.positionM[2],
                ] as [number, number, number],
              },
            };
          }
        }

        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'mic-stand-yoke'
        ) {
          const parentStand = rawInstances.find(
            (s) => s.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentStand && parentStand.visible) {
            const yokeY = Number(
              ((parentStand.transform.positionM[1] ?? 0) + MIC_YOKE_LOCAL_Y_M).toFixed(4),
            );
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  parentStand.transform.positionM[0],
                  yokeY,
                  parentStand.transform.positionM[2],
                ] as [number, number, number],
                rotationRad: [...parentStand.transform.rotationRad] as [
                  number,
                  number,
                  number,
                ],
              },
            };
          }
        }

        const dynSlotIdx = parseDynStandSlotIndex(
          inst.instanceState.attachmentSlot,
        );
        if (inst.instanceState.attachedToInstanceId && dynSlotIdx !== null) {
          const parentStand = rawInstances.find(
            (s) => s.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentStand && parentStand.visible) {
            const [lx, ly, lz] = getStandSlotLocalOffsetM(dynSlotIdx);
            const pRotY = parentStand.transform.rotationRad[1] ?? 0;
            const cosY = Math.cos(pRotY);
            const sinY = Math.sin(pRotY);
            const wx = Number(
              (parentStand.transform.positionM[0] + lx * cosY + lz * sinY).toFixed(4),
            );
            const wy = Number(
              ((parentStand.transform.positionM[1] ?? 0) + ly).toFixed(4),
            );
            const wz = Number(
              (parentStand.transform.positionM[2] - lx * sinY + lz * cosY).toFixed(4),
            );
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [wx, wy, wz] as [number, number, number],
                rotationRad: [...parentStand.transform.rotationRad] as [
                  number,
                  number,
                  number,
                ],
              },
            };
          }
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [
                inst.transform.positionM[0],
                0,
                inst.transform.positionM[2],
              ] as [number, number, number],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'bench' as const,
            },
          };
        }

        if (
          inst.instanceState.attachedToInstanceId &&
          (inst.instanceState.attachmentSlot === 'roberval-pan-left' ||
            inst.instanceState.attachmentSlot === 'roberval-pan-right')
        ) {
          const parentBal = rawInstances.find(
            (s) => s.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentBal && parentBal.visible) {
            const sideSign =
              inst.instanceState.attachmentSlot === 'roberval-pan-left' ? -1 : 1;
            const rotY = parentBal.transform.rotationRad[1] ?? 0;
            const halfSpanM = 0.114;
            const panX = Number(
              (parentBal.transform.positionM[0] + Math.cos(rotY) * sideSign * halfSpanM).toFixed(4),
            );
            const panZ = Number(
              (parentBal.transform.positionM[2] - Math.sin(rotY) * sideSign * halfSpanM).toFixed(4),
            );
            const panY = Number(
              ((parentBal.transform.positionM[1] ?? 0) + 0.115).toFixed(4),
            );
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [panX, panY, panZ] as [number, number, number],
              },
            };
          }
        }

        return inst;
      });

      // Pass 2: Sync ALL objects attached inside ANY container (`attachmentSlot === 'inside-vessel'`)
      // Preserves exact local relative position when the parent container moves or rotates (including containers on a balance pan or tripod).
      const syncInsideVesselPass = (sourceList: SceneInstance[]): SceneInstance[] =>
        sourceList.map((inst) => {
          if (
            !inst.instanceState.attachedToInstanceId ||
            inst.instanceState.attachmentSlot !== 'inside-vessel'
          ) {
            return inst;
          }
          const parentTarget = sourceList.find(
            (s) => s.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (!parentTarget || !parentTarget.visible) return inst;

          const instAsset = assetsMap.get(inst.assetId);
          const arch = instAsset?.geometry.proceduralArchetype;
          const pArch = assetsMap.get(parentTarget.assetId)?.geometry
            .proceduralArchetype;

          if (arch === 'thermometer') {
            const parentX = parentTarget.transform.positionM[0];
            const parentZ = parentTarget.transform.positionM[2];
            const thermY =
              pArch === 'retort-stand'
                ? 0.146
                : Number(((parentTarget.transform.positionM[1] ?? 0) + 0.018).toFixed(3));
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [parentX, thermY, parentZ] as [number, number, number],
              },
            };
          }

          // Parent-Child synchronous offset for general objects placed inside a vessel/container
          const localOffset = inst.instanceState.attachedLocalOffset ?? [0, 0.014, 0];
          const pRotY = parentTarget.transform.rotationRad[1] ?? 0;
          const cosP = Math.cos(pRotY);
          const sinP = Math.sin(pRotY);
          const worldX = Number(
            (
              parentTarget.transform.positionM[0] +
              localOffset[0] * cosP -
              localOffset[2] * sinP
            ).toFixed(4),
          );
          const worldY = Number(
            (parentTarget.transform.positionM[1] + localOffset[1]).toFixed(4),
          );
          const worldZ = Number(
            (
              parentTarget.transform.positionM[2] +
              localOffset[0] * sinP +
              localOffset[2] * cosP
            ).toFixed(4),
          );
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [worldX, worldY, worldZ] as [number, number, number],
            },
          };
        });

      const syncedInstances = syncInsideVesselPass(
        syncInsideVesselPass(pass1Instances),
      );

      const measuredList = syncedInstances.map((inst) => {
        const instAsset = assetsMap.get(inst.assetId);
        const arch = instAsset?.geometry.proceduralArchetype;

        // 1. Electronic Balance: sum the masses of ALL items on its pan (including hooked weights from moment-hooked-weight-box)
        if (arch === 'electronic-balance') {
          const itemsOnPan = panItemsByBalance.get(inst.instanceId) ?? [];
          let hookedWeightsOnPanG = 0;
          for (const boxInst of rawInstances) {
            if (!boxInst.visible) continue;
            const mWeights = boxInst.instanceState.momentWeights;
            if (!Array.isArray(mWeights)) continue;
            for (const mw of mWeights) {
              if (!mw.isAttached && mw.attachedBalanceInstanceId === inst.instanceId) {
                hookedWeightsOnPanG += Math.max(0, (mw.massKg ?? 0.1) * 1000);
              }
            }
          }
          const totalPanMassG = Number(
            (
              itemsOnPan.reduce((acc, item) => acc + computeItemTotalMassG(item), 0) +
              hookedWeightsOnPanG
            ).toFixed(2),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              measuredMassG: totalPanMassG,
              tareOffsetG:
                totalPanMassG === 0
                  ? 0
                  : inst.instanceState.tareOffsetG ?? 0,
            },
          };
        }

        // 2. Graduated Cylinder / Beaker: base liquid volume + sum of ALL submerged specimens' volumes
        // (Chỉ cộng thể tích chiếm chỗ khi bình thực sự có chất lỏng > 0.2 ml để cốc khô rỗng không hiện nước ảo khi thả dây đồng trước)
        if (
          arch === 'graduated-cylinder' ||
          arch === 'beaker-250' ||
          arch === 'beaker-bomex-100'
        ) {
          const baseMl =
            inst.instanceState.baseLiquidLevelMl ??
            inst.instanceState.liquidLevelMl ??
            (arch === 'graduated-cylinder'
              ? 50
              : arch === 'beaker-bomex-100'
                ? 0
                : 40);
          let displacedVolCm3 = 0;
          if (baseMl > 0.2) {
            for (const sub of rawInstances) {
              if (
                sub.visible &&
                sub.instanceState.attachedToInstanceId === inst.instanceId &&
                sub.instanceState.attachmentSlot === 'inside-vessel'
              ) {
                const subAsset = assetsMap.get(sub.assetId);
                if (subAsset?.geometry.proceduralArchetype !== 'thermometer') {
                  displacedVolCm3 +=
                    subAsset?.scientificProperties.referenceVolume?.value ?? 24.5;
                }
              }
            }
          }
          const clearSubstanceIfEmpty =
            baseMl <= 0.2 && inst.instanceState.liquidSubstance
              ? {
                  liquidSubstance: undefined,
                  solutionReactionProgress: 0,
                  reactionStartedAtMs: null,
                }
              : {};
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...clearSubstanceIfEmpty,
              baseLiquidLevelMl: baseMl,
              liquidLevelMl:
                baseMl <= 0.2
                  ? 0
                  : Number((baseMl + displacedVolCm3).toFixed(1)),
            },
          };
        }

        // 2b. Các bình chứa khác (bình tam giác, bình chịu nhiệt, bát sứ, bình chưng cất): xóa nhãn hóa chất nếu đã đổ cạn
        if (
          arch === 'erlenmeyer-flask' ||
          arch === 'thermal-heating-vessel' ||
          arch === 'porcelain-dish' ||
          arch === 'evaporating-porcelain-dish' ||
          arch === 'distillation-flask'
        ) {
          const baseMl =
            inst.instanceState.baseLiquidLevelMl ??
            inst.instanceState.liquidLevelMl ??
            0;
          if (baseMl <= 0.2 && inst.instanceState.liquidSubstance) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                liquidSubstance: undefined,
                solutionReactionProgress: 0,
                reactionStartedAtMs: null,
              },
            };
          }
        }

        // 3. Overflow Can (Bình tràn Eureka chuẩn 210.0 ml):
        // Mực nước + thể tích vật chìm vượt quá 210.0 ml sẽ chảy tràn qua vòi; nước trong bình không bao giờ dâng vượt 210.0 ml.
        if (arch === 'overflow-can') {
          const curWaterMl = inst.instanceState.baseLiquidLevelMl ?? 210;
          let submergedVolCm3 = 0;
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'inside-vessel' &&
              assetsMap.get(sub.assetId)?.geometry.proceduralArchetype !==
                'thermometer'
            ) {
              const subAsset = assetsMap.get(sub.assetId);
              submergedVolCm3 +=
                subAsset?.scientificProperties.referenceVolume?.value ?? 24.5;
            }
          }
          const combinedMl = curWaterMl + submergedVolCm3;
          const spilledMl = Math.max(0, Number((combinedMl - 210).toFixed(1)));
          const remainingWaterMl = Math.max(
            0,
            Number((curWaterMl - spilledMl).toFixed(1)),
          );
          const displayedLevelMl = Number(
            Math.min(210, remainingWaterMl + submergedVolCm3).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              baseLiquidLevelMl: remainingWaterMl,
              liquidLevelMl: displayedLevelMl,
              overflowingVolumeMl:
                spilledMl > 0
                  ? spilledMl
                  : submergedVolCm3 > 0
                    ? inst.instanceState.overflowingVolumeMl ?? 0
                    : 0,
              isValveOpen: inst.instanceState.isValveOpen ?? false,
            },
          };
        }

        // Helper: sum hooked weights from moment-hooked-weight-box onto a given dynamometer
        const computeHookedMomentMassG = (dynId: string): number => {
          let sumG = 0;
          for (const boxInst of rawInstances) {
            if (!boxInst.visible) continue;
            const mWeights = boxInst.instanceState.momentWeights;
            if (!Array.isArray(mWeights)) continue;
            for (const mw of mWeights) {
              if (!mw.isAttached && mw.attachedDynamometerInstanceId === dynId) {
                sumG += Math.max(0, (mw.massKg ?? 0.1) * 1000);
              }
            }
          }
          return sumG;
        };

        // 4. Spring Dynamometer: sum of forces P = m * g of ALL items hooked onto it
        if (arch === 'spring-dynamometer') {
          let totalHookedMassG = computeHookedMomentMassG(inst.instanceId);
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'dynamometer-hook'
            ) {
              totalHookedMassG += computeItemTotalMassG(sub);
            }
          }
          const totalForceN = Number((totalHookedMassG * 0.00981).toFixed(2));
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              springExtensionN: totalForceN,
            },
          };
        }

        // 4b. Lực kế lò xo STB: lực đo = tổng trọng lượng vật đang móc
        // (P = m·g, g = 9,81 m/s²). Chỉ ghi khi đang treo vật; khi không có
        // vật, giữ nguyên lựa chọn tay của người dùng (slider/kéo thử/giữ
        // lực) — KHÔNG reset ở đây (việc reset nằm ở đoạn H).
        if (
          arch === 'spring-dynamometer-stb-1n' ||
          arch === 'spring-dynamometer-stb-2-5n' ||
          arch === 'spring-dynamometer-stb-5n'
        ) {
          let totalHookedMassG = computeHookedMomentMassG(inst.instanceId);
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'dynamometer-hook'
            ) {
              totalHookedMassG += computeItemTotalMassG(sub);
            }
          }
          if (totalHookedMassG > 0) {
            const maxForceN =
              arch === 'spring-dynamometer-stb-1n'
                ? 1.0
                : arch === 'spring-dynamometer-stb-2-5n'
                  ? 2.5
                  : 5.0;
            const totalForceN = Number(
              Math.min(totalHookedMassG * 0.00981, maxForceN).toFixed(2),
            );
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                dynStbHoldForce: true,
                dynStbTargetForceN: totalForceN,
              },
            };
          }
        }

        return inst;
      });

      // Pass 3: Đồng bộ phản ứng Cu + 2AgNO3 -> Cu(NO3)2 + 2Ag↓ cho cả 2 thứ tự thao tác:
      // Cách 1: Cho dây đồng (Cu) vào cốc đã có sẵn dung dịch AgNO3
      // Cách 2: Rót dung dịch AgNO3 vào cốc đã có sẵn dây đồng (Cu)
      const activeAgNO3VesselIds = new Set<string>();
      const reactingCopperIds = new Set<string>();
      const activeFeAgNO3VesselMeta = new Map<
        string,
        {
          excess: boolean;
          k: number;
          ratioMode: FeAgNO3RatioMode;
          ironMassG: number;
          agMmol: number;
          submergedHeightM: number;
        }
      >();
      const reactingIronMeta = new Map<
        string,
        {
          excess: boolean;
          k: number;
          ratioMode: FeAgNO3RatioMode;
          ironMassG: number;
          agMmol: number;
          submergedHeightM: number;
        }
      >();

      const activeSolidVesselPatch = new Map<
        string,
        {
          solidType: TubeSolidId;
          solidMassG: number;
          reaction: TubeReactionId;
        }
      >();
      const byId = new Map(measuredList.map((i) => [i.instanceId, i]));
      for (const inst of measuredList) {
        if (!inst.visible) continue;
        const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
        if (
          arch === 'copper-wire-ring-3g' &&
          inst.instanceState.attachmentSlot === 'inside-vessel' &&
          inst.instanceState.attachedToInstanceId
        ) {
          const vessel = byId.get(inst.instanceState.attachedToInstanceId);
          if (!vessel || !vessel.visible) continue;
          const vesselSubstance = vessel.instanceState.liquidSubstance;
          const vesselLiquidMl =
            vessel.instanceState.baseLiquidLevelMl ??
            vessel.instanceState.liquidLevelMl ??
            0;
          if (
            (vesselSubstance === 'agno3' || vesselSubstance === 'cu-no3-2') &&
            vesselLiquidMl > 1.0
          ) {
            activeAgNO3VesselIds.add(vessel.instanceId);
            reactingCopperIds.add(inst.instanceId);
          } else if (
            vesselLiquidMl > 1.0 &&
            (vesselSubstance === 'hcl' ||
              vesselSubstance === 'h2so4' ||
              vesselSubstance === 'br2')
          ) {
            const cuRx = resolveTubeReaction(
              'cu',
              vessel.instanceState.vesselSecondSolidType ?? 'none',
              vesselSubstance,
              vesselLiquidMl,
              Boolean(vessel.instanceState.vesselHeating),
              { h2so4Concentrated: Boolean(vessel.instanceState.h2so4Concentrated) },
            ).reaction;
            if (
              (vessel.instanceState.vesselSolidType ?? 'none') === 'none' ||
              vessel.instanceState.vesselSolidType === 'cu'
            ) {
              activeSolidVesselPatch.set(vessel.instanceId, {
                solidType: 'cu',
                solidMassG: 3.0,
                reaction: cuRx,
              });
            }
          }
        }
        if (
          arch === 'bent-iron-rod' &&
          inst.instanceState.attachmentSlot === 'inside-vessel' &&
          inst.instanceState.attachedToInstanceId
        ) {
          const vessel = byId.get(inst.instanceState.attachedToInstanceId);
          if (!vessel || !vessel.visible) continue;
          const vesselAsset = assetsMap.get(vessel.assetId);
          const vArch = vesselAsset?.geometry.proceduralArchetype;
          const vesselSubstance =
            vessel.instanceState.liquidSubstance ??
            (vArch === 'reagent-bottle-agno3-400' ? 'agno3' : undefined);
          const vesselLiquidMl =
            vessel.instanceState.baseLiquidLevelMl ??
            vessel.instanceState.liquidLevelMl ??
            (vArch === 'reagent-bottle-agno3-400' ? 300 : 0);
          const hasAgSol =
            vesselSubstance === 'agno3' ||
            vesselSubstance === 'fe-no3-2' ||
            vesselSubstance === 'fe-no3-3' ||
            (vesselSubstance === 'cu-no3-2' &&
              (vessel.instanceState.phAgMmol ?? 0) > 0.01);
          if (hasAgSol && vesselLiquidMl > 1.0) {
            const vesselCapMl =
              vArch === 'reagent-bottle-agno3-400'
                ? 400
                : vArch === 'beaker-250'
                  ? 250
                  : vArch === 'glass-basin'
                    ? 500
                    : vesselAsset?.scientificProperties.capacity?.value ?? 100;
            const vFillRatio = Math.max(
              0.08,
              Math.min(1, vesselLiquidMl / Math.max(1, vesselCapMl)),
            );
            const maxLiquidH =
              vArch === 'reagent-bottle-agno3-400'
                ? 0.112
                : vArch === 'graduated-cylinder'
                  ? 0.155
                  : vArch === 'beaker-250'
                    ? 0.082
                    : vArch === 'erlenmeyer-flask'
                      ? 0.075
                      : vArch === 'beaker-bomex-100'
                        ? 0.064
                        : Math.min(
                            0.11,
                            (vesselAsset?.geometry.boundingBoxM.height ?? 0.09) *
                              0.78,
                          );
            const rodLocalY =
              inst.instanceState.attachedLocalOffset?.[1] ??
              (vArch === 'reagent-bottle-agno3-400' ? 0.008 : 0.006);
            const submergedHeightM = Number(
              Math.max(
                0.022,
                Math.min(0.135, vFillRatio * maxLiquidH - rodLocalY + 0.008),
              ).toFixed(4),
            );
            const agMmol = Number(
              (
                vessel.instanceState.phAgMmol ??
                vessel.instanceState.ironAgNO3AgMmol ??
                vesselLiquidMl * 0.1
              ).toFixed(3),
            );
            const ironMassG =
              inst.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G;
            const ratioMode: FeAgNO3RatioMode =
              inst.instanceState.ironAgNO3RatioMode ?? 'auto';
            const explicitK =
              ratioMode !== 'auto'
                ? inst.instanceState.ironAgNO3MolarRatioK
                : undefined;
            const stoich = resolveFeAgNO3Stoichiometry({
              ironMassG,
              agNO3Mmol: agMmol,
              ratioMode,
              molarRatioK: explicitK,
            });
            const excess = stoich.caseNumber === 3;
            const meta = {
              excess,
              k: stoich.k,
              ratioMode,
              ironMassG,
              agMmol,
              submergedHeightM,
            };
            activeFeAgNO3VesselMeta.set(vessel.instanceId, meta);
            reactingIronMeta.set(inst.instanceId, meta);
          } else if (
            vArch !== 'reagent-bottle-agno3-400' &&
            vesselLiquidMl > 1.0 &&
            (vesselSubstance === 'hcl' ||
              vesselSubstance === 'h2so4' ||
              vesselSubstance === 'cuso4' ||
              vesselSubstance === 'br2')
          ) {
            const ironMassG =
              inst.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G;
            const feRx = resolveTubeReaction(
              'fe',
              vessel.instanceState.vesselSecondSolidType ?? 'none',
              vesselSubstance,
              vesselLiquidMl,
              Boolean(vessel.instanceState.vesselHeating),
              { h2so4Concentrated: Boolean(vessel.instanceState.h2so4Concentrated) },
            ).reaction;
            if (
              (vessel.instanceState.vesselSolidType ?? 'none') === 'none' ||
              vessel.instanceState.vesselSolidType === 'fe'
            ) {
              activeSolidVesselPatch.set(vessel.instanceId, {
                solidType: 'fe',
                solidMassG: ironMassG,
                reaction: feRx,
              });
            }
          }
        }
      }

      const nowMs = Date.now();
      return measuredList.map((inst) => {
        const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
        // 4c. An toàn: vật đang móc vào lực kế STB đã tháo khỏi giá đỡ
        // thì gỡ xuống bàn (tránh vật lơ lửng giữa không trung).
        if (
          inst.visible &&
          inst.instanceState.attachmentSlot === 'dynamometer-hook' &&
          inst.instanceState.attachedToInstanceId
        ) {
          const dyn = byId.get(inst.instanceState.attachedToInstanceId);
          const dynArch = dyn
            ? assetsMap.get(dyn.assetId)?.geometry.proceduralArchetype
            : undefined;
          const isStbDyn =
            dynArch === 'spring-dynamometer-stb-1n' ||
            dynArch === 'spring-dynamometer-stb-2-5n' ||
            dynArch === 'spring-dynamometer-stb-5n';
          if (isStbDyn && dyn && !dyn.instanceState.attachedToInstanceId) {
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  Number((dyn.transform.positionM[0] + 0.12).toFixed(3)),
                  0,
                  Number((dyn.transform.positionM[2] + 0.16).toFixed(3)),
                ] as [number, number, number],
              },
              instanceState: {
                ...inst.instanceState,
                attachedToInstanceId: null,
                attachmentSlot: 'bench' as const,
              },
            };
          }
        }
        if (
          arch === 'moment-hooked-weight-box' &&
          Array.isArray(inst.instanceState.momentWeights)
        ) {
          let changedBoxAttach = false;
          const cleanedWeights = inst.instanceState.momentWeights.map((mw) => {
            if (mw.isAttached) return mw;
            let nextMw = mw;
            if (mw.attachedDynamometerInstanceId) {
              const dyn = byId.get(mw.attachedDynamometerInstanceId);
              const dynArch = dyn
                ? assetsMap.get(dyn.assetId)?.geometry.proceduralArchetype
                : undefined;
              const isStbDyn =
                dynArch === 'spring-dynamometer-stb-1n' ||
                dynArch === 'spring-dynamometer-stb-2-5n' ||
                dynArch === 'spring-dynamometer-stb-5n';
              const invalidDyn =
                !dyn ||
                !dyn.visible ||
                (isStbDyn && !dyn.instanceState.attachedToInstanceId);
              if (invalidDyn) {
                changedBoxAttach = true;
                nextMw = {
                  ...nextMw,
                  attachedDynamometerInstanceId: null,
                  dynStackIndex: 0,
                };
              }
            }
            if (nextMw.attachedBalanceInstanceId) {
              const bal = byId.get(nextMw.attachedBalanceInstanceId);
              if (!bal || !bal.visible) {
                changedBoxAttach = true;
                nextMw = {
                  ...nextMw,
                  attachedBalanceInstanceId: null,
                };
              }
            }
            if (nextMw.attachedRobervalBalanceId) {
              const rob = byId.get(nextMw.attachedRobervalBalanceId);
              if (!rob || !rob.visible) {
                changedBoxAttach = true;
                nextMw = {
                  ...nextMw,
                  attachedRobervalBalanceId: null,
                  attachedRobervalPanSide: null,
                };
              }
            }
            return nextMw;
          });
          if (changedBoxAttach) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                momentWeights: cleanedWeights,
              },
            };
          }
        }
        if (arch === 'copper-wire-ring-3g') {
          if (reactingCopperIds.has(inst.instanceId)) {
            const wasAgNO3 = inst.instanceState.chemicalReactionMode === 'agno3';
            const curProg = wasAgNO3
              ? Math.max(0.01, inst.instanceState.reactionProgress ?? 0.01)
              : 0.01;
            const needsStart =
              !wasAgNO3 ||
              !inst.instanceState.suppressStandaloneVessel ||
              (curProg < 1 && !inst.instanceState.reactionStartedAtMs);
            if (needsStart) {
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  chemicalReactionMode: 'agno3',
                  reactionProgress: curProg,
                  suppressStandaloneVessel: true,
                  reactionStartedAtMs:
                    curProg < 1
                      ? inst.instanceState.reactionStartedAtMs ?? nowMs
                      : null,
                },
              };
            }
          } else if (inst.instanceState.reactionStartedAtMs) {
            // Dây đồng đã được nhấc ra khỏi dung dịch AgNO3 -> dừng quá trình kết tủa thêm, giữ nguyên lớp bạc đã bám
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                reactionStartedAtMs: null,
              },
            };
          }
        }

        if (arch === 'bent-iron-rod') {
          const feMeta = reactingIronMeta.get(inst.instanceId);
          if (feMeta) {
            const wasFeAg = inst.instanceState.chemicalReactionMode === 'fe-agno3';
            const curProg = wasFeAg
              ? Math.max(0.01, inst.instanceState.reactionProgress ?? 0.01)
              : 0.01;
            const kChanged =
              Math.abs((inst.instanceState.ironAgNO3MolarRatioK ?? -1) - feMeta.k) >
              0.005;
            const agChanged =
              Math.abs((inst.instanceState.ironAgNO3AgMmol ?? -1) - feMeta.agMmol) >
              0.01;
            const needsFeStart =
              !wasFeAg ||
              inst.instanceState.ironDipSubmergedHeightM !==
                feMeta.submergedHeightM ||
              Boolean(inst.instanceState.ironAgNO3Excess) !== feMeta.excess ||
              (inst.instanceState.ironAgNO3RatioMode ?? 'auto') !==
                feMeta.ratioMode ||
              kChanged ||
              agChanged ||
              (curProg < 1 && !inst.instanceState.reactionStartedAtMs);
            if (needsFeStart) {
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  chemicalReactionMode: 'fe-agno3',
                  reactionProgress: curProg,
                  ironDipSubmergedHeightM: feMeta.submergedHeightM,
                  ironAgNO3Excess: feMeta.excess,
                  ironAgNO3MolarRatioK: feMeta.k,
                  ironAgNO3RatioMode: feMeta.ratioMode,
                  ironSampleMassG: feMeta.ironMassG,
                  ironAgNO3AgMmol: feMeta.agMmol,
                  reactionStartedAtMs:
                    curProg < 1
                      ? inst.instanceState.reactionStartedAtMs ?? nowMs
                      : null,
                },
              };
            }
          } else if (inst.instanceState.reactionStartedAtMs) {
            // Thanh sắt đã được nhấc ra khỏi dung dịch AgNO₃ -> dừng phản ứng tiếp nhưng GIỮ NGUYÊN lớp bạc (Ag) bám trên phần đã ngập
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                reactionStartedAtMs: null,
              },
            };
          }
        }

        const feVesselMeta = activeFeAgNO3VesselMeta.get(inst.instanceId);
        if (feVesselMeta) {
          const curSolProg = inst.instanceState.solutionReactionProgress ?? 0;
          const kChanged =
            Math.abs(
              (inst.instanceState.ironAgNO3MolarRatioK ?? -1) - feVesselMeta.k,
            ) > 0.005;
          const massChanged =
            Math.abs(
              (inst.instanceState.ironSampleMassG ?? -1) -
                feVesselMeta.ironMassG,
            ) > 0.005;
          if (
            inst.instanceState.vesselGasReaction !== 'fe-agno3' ||
            Boolean(inst.instanceState.ironAgNO3Excess) !==
              feVesselMeta.excess ||
            (inst.instanceState.ironAgNO3RatioMode ?? 'auto') !==
              feVesselMeta.ratioMode ||
            kChanged ||
            massChanged ||
            (curSolProg < 1 && !inst.instanceState.reactionStartedAtMs)
          ) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                vesselGasReaction: 'fe-agno3',
                ironAgNO3Excess: feVesselMeta.excess,
                ironAgNO3MolarRatioK: feVesselMeta.k,
                ironAgNO3RatioMode: feVesselMeta.ratioMode,
                ironSampleMassG: feVesselMeta.ironMassG,
                ironAgNO3AgMmol: feVesselMeta.agMmol,
                solutionReactionProgress: curSolProg,
                reactionStartedAtMs:
                  curSolProg < 1
                    ? inst.instanceState.reactionStartedAtMs ?? nowMs
                    : null,
              },
            };
          }
        } else if (activeAgNO3VesselIds.has(inst.instanceId)) {
          const curSolProg = inst.instanceState.solutionReactionProgress ?? 0;
          if (curSolProg < 1 && !inst.instanceState.reactionStartedAtMs) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                solutionReactionProgress: curSolProg,
                reactionStartedAtMs: nowMs,
              },
            };
          }
        } else if (
          (inst.instanceState.liquidSubstance === 'agno3' ||
            inst.instanceState.liquidSubstance === 'cu-no3-2' ||
            inst.instanceState.liquidSubstance === 'fe-no3-2' ||
            inst.instanceState.liquidSubstance === 'fe-no3-3' ||
            inst.instanceState.vesselGasReaction === 'fe-agno3') &&
          inst.instanceState.reactionStartedAtMs
        ) {
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              reactionStartedAtMs: null,
            },
          };
        }

        const solidVesselMeta = activeSolidVesselPatch.get(inst.instanceId);
        if (solidVesselMeta) {
          const curRx = inst.instanceState.vesselGasReaction ?? 'none';
          const curSolid = inst.instanceState.vesselSolidType ?? 'none';
          if (curSolid !== solidVesselMeta.solidType || curRx !== solidVesselMeta.reaction) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                vesselSolidType: solidVesselMeta.solidType,
                vesselSolidMassG:
                  curSolid === solidVesselMeta.solidType
                    ? (inst.instanceState.vesselSolidMassG ?? solidVesselMeta.solidMassG)
                    : solidVesselMeta.solidMassG,
                vesselGasReaction: solidVesselMeta.reaction,
                ...(solidVesselMeta.reaction !== 'none' && curRx !== solidVesselMeta.reaction
                  ? {
                      reactionProgress: 0,
                      reactionProductsPublished: false,
                      vesselLastReactionId: undefined,
                      vesselLastReactionInputs: undefined,
                    }
                  : {}),
              },
            };
          }
        }

        return inst;
      });
    },
    [assetsMap],
  );

  // Tiến trình phản ứng Cu + 2AgNO3 -> Cu(NO3)2 + 2Ag↓ diễn ra từ từ theo thời gian sau khi tiếp xúc
  const notifiedAgNO3ReactionPairsRef = useRef<Set<string>>(new Set());
  const notifiedAgNO3CompletePairsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const hasActiveMetalAgNO3 = scene.instances.some((inst) => {
      if (!inst.visible || !inst.instanceState.reactionStartedAtMs) return false;
      const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
      if (arch === 'copper-wire-ring-3g' || arch === 'bent-iron-rod') {
        return (inst.instanceState.reactionProgress ?? 0) < 0.999;
      }
      if (
        inst.instanceState.liquidSubstance === 'agno3' ||
        inst.instanceState.liquidSubstance === 'cu-no3-2' ||
        inst.instanceState.liquidSubstance === 'fe-no3-2' ||
        inst.instanceState.liquidSubstance === 'fe-no3-3' ||
        inst.instanceState.vesselGasReaction === 'fe-agno3'
      ) {
        return (inst.instanceState.solutionReactionProgress ?? 0) < 0.999;
      }
      return false;
    });

    if (!hasActiveMetalAgNO3) return;

    // Thông báo khi phản ứng vừa kích hoạt (cho cả Cách 1 và Cách 2)
    for (const inst of scene.instances) {
      if (
        !inst.visible ||
        !inst.instanceState.reactionStartedAtMs ||
        inst.instanceState.attachmentSlot !== 'inside-vessel' ||
        !inst.instanceState.attachedToInstanceId
      ) {
        continue;
      }
      const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
      if (arch === 'copper-wire-ring-3g') {
        const pairKey = `${inst.instanceId}::${inst.instanceState.attachedToInstanceId}`;
        if (!notifiedAgNO3ReactionPairsRef.current.has(pairKey)) {
          notifiedAgNO3ReactionPairsRef.current.add(pairKey);
          notify(
            '⚗️ Phản ứng Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓ đang diễn ra: Tinh thể bạc trắng (Ag) bắt đầu bám dần lên dây đồng và dung dịch chuyển dần từ không màu sang xanh lam nhạt.',
            'success',
          );
        }
      } else if (arch === 'bent-iron-rod') {
        const pairKey = `fe::${inst.instanceId}::${inst.instanceState.attachedToInstanceId}`;
        if (!notifiedAgNO3ReactionPairsRef.current.has(pairKey)) {
          notifiedAgNO3ReactionPairsRef.current.add(pairKey);
          const stoich = resolveFeAgNO3Stoichiometry({
            ironMassG: inst.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G,
            agNO3Mmol: inst.instanceState.ironAgNO3AgMmol,
            ratioMode: inst.instanceState.ironAgNO3RatioMode ?? 'auto',
            molarRatioK: inst.instanceState.ironAgNO3MolarRatioK,
            excessAgNO3: Boolean(inst.instanceState.ironAgNO3Excess),
          });
          notify(
            `⚗️ Phản ứng ${stoich.equationPrimary} (${stoich.statusLabelVi}) đang diễn ra.`,
            'success',
          );
        }
      }
    }

    const timer = window.setInterval(() => {
      let completedPairToNotify: string | null = null;
      const completedFePairToNotify: {
        current: { pairKey: string; summary: string } | null;
      } = { current: null };
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          if (!inst.visible || !inst.instanceState.reactionStartedAtMs) {
            return inst;
          }
          const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
          if (
            arch === 'copper-wire-ring-3g' &&
            inst.instanceState.chemicalReactionMode === 'agno3'
          ) {
            const cur = inst.instanceState.reactionProgress ?? 0;
            if (cur >= 1) return inst;
            const nextProg = Number(Math.min(1, cur + 0.011).toFixed(3));
            changed = true;
            if (nextProg >= 1 && inst.instanceState.attachedToInstanceId) {
              const pairKey = `${inst.instanceId}::${inst.instanceState.attachedToInstanceId}`;
              if (!notifiedAgNO3CompletePairsRef.current.has(pairKey)) {
                notifiedAgNO3CompletePairsRef.current.add(pairKey);
                completedPairToNotify = pairKey;
              }
            }
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                reactionProgress: nextProg,
                reactionStartedAtMs:
                  nextProg >= 1 ? null : inst.instanceState.reactionStartedAtMs,
              },
            };
          }
          if (
            arch === 'bent-iron-rod' &&
            inst.instanceState.chemicalReactionMode === 'fe-agno3'
          ) {
            const cur = inst.instanceState.reactionProgress ?? 0;
            if (cur >= 1) return inst;
            // ~6.0 giây (125 ms * 48 ticks) cho chuyển biến mượt 4–8 giây
            const nextProg = Number(Math.min(1, cur + 0.021).toFixed(3));
            changed = true;
            if (nextProg >= 1 && inst.instanceState.attachedToInstanceId) {
              const pairKey = `fe::${inst.instanceId}::${inst.instanceState.attachedToInstanceId}`;
              if (!notifiedAgNO3CompletePairsRef.current.has(pairKey)) {
                notifiedAgNO3CompletePairsRef.current.add(pairKey);
                const stoich = resolveFeAgNO3Stoichiometry({
                  ironMassG:
                    inst.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G,
                  agNO3Mmol: inst.instanceState.ironAgNO3AgMmol,
                  ratioMode: inst.instanceState.ironAgNO3RatioMode ?? 'auto',
                  molarRatioK: inst.instanceState.ironAgNO3MolarRatioK,
                  excessAgNO3: Boolean(inst.instanceState.ironAgNO3Excess),
                });
                const summary =
                  stoich.caseNumber === 1
                    ? `✨ Phản ứng ${stoich.equationPrimary} hoàn tất: Lớp bạc (Ag↓) trắng sáng kết tủa và dung dịch chuyển sang màu xanh lục nhạt Fe(NO₃)₂.`
                    : stoich.caseNumber === 2
                      ? '✨ Phản ứng Fe + AgNO₃ (2 < k < 3) hoàn tất: Fe tan hoàn toàn, tạo lượng lớn kết tủa Ag↓ và hỗn hợp dung dịch Fe(NO₃)₂ + Fe(NO₃)₃ màu vàng xanh/vàng nhạt.'
                      : '✨ Phản ứng Fe + 3AgNO₃ → Fe(NO₃)₃ + 3Ag↓ hoàn tất: Fe tan hết, tạo nhiều kết tủa Ag↓ và dung dịch chuyển hẳn sang màu vàng nâu Fe(NO₃)₃.';
                completedFePairToNotify.current = { pairKey, summary };
              }
            }
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                reactionProgress: nextProg,
                reactionStartedAtMs:
                  nextProg >= 1 ? null : inst.instanceState.reactionStartedAtMs,
              },
            };
          }
          if (inst.instanceState.vesselGasReaction === 'fe-agno3') {
            const cur = inst.instanceState.solutionReactionProgress ?? 0;
            if (cur >= 1) return inst;
            const nextProg = Number(Math.min(1, cur + 0.021).toFixed(3));
            changed = true;
            const stoich = resolveFeAgNO3Stoichiometry({
              ironMassG:
                inst.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G,
              agNO3Mmol:
                inst.instanceState.ironAgNO3AgMmol ??
                inst.instanceState.phAgMmol,
              ratioMode: inst.instanceState.ironAgNO3RatioMode ?? 'auto',
              molarRatioK: inst.instanceState.ironAgNO3MolarRatioK,
              excessAgNO3: Boolean(inst.instanceState.ironAgNO3Excess),
            });
            const nextSubstance: SceneInstance['instanceState']['liquidSubstance'] =
              nextProg < 0.25
                ? 'agno3'
                : stoich.caseNumber === 3 && nextProg >= 0.55
                  ? 'fe-no3-3'
                  : stoich.caseNumber === 2 && stoich.k >= 2.5 && nextProg >= 0.72
                    ? 'fe-no3-3'
                    : 'fe-no3-2';
            let fePublish: Partial<SceneInstance['instanceState']> = {};
            if (nextProg >= 1 && !inst.instanceState.reactionProductsPublished) {
              const fe2Mmol = Number((stoich.feNO32Mol * 1000).toFixed(3));
              const fe3Mmol = Number((stoich.feNO33Mol * 1000).toFixed(3));
              const baseFePublish: Partial<SceneInstance['instanceState']> = {
                vesselDissolvedMmol: {
                  ...(inst.instanceState.vesselDissolvedMmol ?? {}),
                  ...(fe2Mmol > 0.0005 ? { 'fe-no3-2': fe2Mmol } : {}),
                  ...(fe3Mmol > 0.0005 ? { 'fe-no3-3': fe3Mmol } : {}),
                },
                reactionProductsPublished: true,
              };
              const cascadeFeTail = finalizeCascadeAfterTubeReaction(
                {
                  ...inst.instanceState,
                  liquidSubstance: nextSubstance,
                  solutionReactionProgress: nextProg,
                  ...baseFePublish,
                },
                'fe-agno3',
                inst.instanceState.vesselContents?.gasesMmol,
              );
              fePublish = {
                ...baseFePublish,
                ...cascadeFeTail,
              };
            }
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                liquidSubstance: nextSubstance,
                solutionReactionProgress: nextProg,
                reactionStartedAtMs:
                  nextProg >= 1 ? null : inst.instanceState.reactionStartedAtMs,
                ...fePublish,
              },
            };
          }
          if (
            inst.instanceState.liquidSubstance === 'agno3' ||
            inst.instanceState.liquidSubstance === 'cu-no3-2'
          ) {
            const cur = inst.instanceState.solutionReactionProgress ?? 0;
            if (cur >= 1) return inst;
            const nextProg = Number(Math.min(1, cur + 0.011).toFixed(3));
            changed = true;
            let wirePublish: Partial<
              Pick<
                SceneInstance['instanceState'],
                | 'vesselDissolvedMmol'
                | 'phAgMmol'
                | 'reactionProductsPublished'
                | 'vesselLastReactionId'
                | 'vesselLastReactionInputs'
              >
            > = {};
            if (
              nextProg >= 1 &&
              !inst.instanceState.reactionProductsPublished
            ) {
              try {
                const agno3Ml = (inst.instanceState.phAgMmol ?? 0) / 0.1;
                const wireSol = solveStoichiometry('cu-agno3', [
                  { speciesId: 'cu', amount: 3, unit: 'g' },
                  { speciesId: 'agno3', amount: agno3Ml, unit: 'mL', concentrationM: 0.1 },
                ]);
                const cuNo3Mmol = Number(
                  ((wireSol.products['cu-no3-2']?.moles ?? 0) * 1000).toFixed(3),
                );
                const agExcessMmol = Number(
                  ((wireSol.excess['agno3']?.moles ?? 0) * 1000).toFixed(3),
                );
                wirePublish = {
                  vesselDissolvedMmol: {
                    ...(inst.instanceState.vesselDissolvedMmol ?? {}),
                    ...(cuNo3Mmol > 0.0005 ? { 'cu-no3-2': cuNo3Mmol } : {}),
                  },
                  phAgMmol: agExcessMmol,
                  reactionProductsPublished: true,
                  vesselLastReactionId: 'cu-agno3',
                  vesselLastReactionInputs: [
                    { speciesId: 'cu', amount: 3, unit: 'g' },
                    { speciesId: 'agno3', amount: agno3Ml, unit: 'mL', concentrationM: 0.1 },
                  ] as StoichInputAmount[],
                };
              } catch {
                wirePublish = {};
              }
            }
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                liquidSubstance: (nextProg >= 0.35
                  ? 'cu-no3-2'
                  : 'agno3') as SceneInstance['instanceState']['liquidSubstance'],
                solutionReactionProgress: nextProg,
                reactionStartedAtMs:
                  nextProg >= 1 ? null : inst.instanceState.reactionStartedAtMs,
                ...wirePublish,
              },
            };
          }
          return inst;
        });

        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });

      if (completedPairToNotify) {
        notify(
          '✨ Phản ứng Cu + 2AgNO₃ hoàn tất: Lớp tinh thể bạc trắng (Ag) đã bám dày quanh sợi dây đồng và dung dịch chuyển sang màu xanh lam nhạt Cu(NO₃)₂.',
          'success',
        );
      }
      if (completedFePairToNotify.current) {
        notify(completedFePairToNotify.current.summary, 'success');
      }
    }, 125);

    return () => window.clearInterval(timer);
  }, [scene.instances, assetsMap, notify]);

  // Tiến trình 5 phản ứng trong ống nghiệm: tiến dần 0 → 1 theo thời gian
  // (mỗi tick 125 ms, bước theo durationSec của từng phản ứng). Chất rắn
  // tan dần (Zn trong HCl/Br2, CaCO3 trong HCl); bọt khí dừng khi xong.
  const tubeReactionStartMassRef = useRef<Map<string, number>>(new Map());
  const notifiedTubeCompleteRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const hasActiveTubeReaction = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.vesselGasReaction ?? 'none') !== 'none' &&
        (inst.instanceState.reactionProgress ?? 0) < 0.999,
    );
    if (!hasActiveTubeReaction) return;
    // Cảnh báo khí độc (SO₂ / NO₂) ngay khi phản ứng sinh khí độc vừa kích hoạt
    for (const inst of scene.instances) {
      const rx = inst.instanceState.vesselGasReaction ?? 'none';
      if (!inst.visible || rx === 'none' || (inst.instanceState.reactionProgress ?? 0) >= 0.999) {
        continue;
      }
      const toxic = TUBE_REACTIONS[rx]?.toxicGas;
      if (toxic && !notifiedTubeCompleteRef.current.has(`gas-warn::${inst.instanceId}::${rx}`)) {
        notifiedTubeCompleteRef.current.add(`gas-warn::${inst.instanceId}::${rx}`);
        showGasWarning(
          toxic === 'SO2'
            ? 'Khí SO₂ mùi hắc rất độc — tránh hít phải, mở cửa thông gió.'
            : 'Khí NO₂ màu nâu đỏ rất độc — tránh hít phải, mở cửa thông gió.',
        );
      }
    }
    const timer = window.setInterval(() => {
      const completed = { rx: null as Exclude<TubeReactionId, 'none'> | null };
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const rx = inst.instanceState.vesselGasReaction ?? 'none';
          if (!inst.visible || rx === 'none') {
            tubeReactionStartMassRef.current.delete(inst.instanceId);
            notifiedTubeCompleteRef.current.delete(inst.instanceId);
            if (inst.instanceState.vesselReactionStartMassG !== undefined) {
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  vesselReactionStartMassG: undefined,
                },
              };
            }
            return inst;
          }
          const spec = TUBE_REACTIONS[rx];
          const cur = inst.instanceState.reactionProgress ?? 0;
          if (cur >= 1) return inst;
          const speedMult =
            rx === 'cu-br2' && inst.instanceState.vesselHeating ? 2.0 : 1.0;
          const step = (1 / (spec.durationSec * 8)) * speedMult;
          const nextProg = Number(Math.min(1, cur + step).toFixed(3));
          if (cur <= 0.001) {
            tubeReactionStartMassRef.current.set(
              inst.instanceId,
              inst.instanceState.vesselSolidMassG ?? 0,
            );
          }
          const startMass =
            tubeReactionStartMassRef.current.get(inst.instanceId) ??
            inst.instanceState.vesselSolidMassG ??
            0;
          const dissolving =
            rx === 'zn-hcl' ||
            rx === 'zn-h2so4' ||
            rx === 'caco3-hcl' ||
            rx === 'zn-br2' ||
            rx === 'naoh-water' ||
            rx === 'naoh-cuso4' ||
            rx === 'naoh-hcl' ||
            rx === 'naoh-h2so4' ||
            rx === 'naoh-br2' ||
            rx === 'naoh-br2-heated' ||
            rx === 'naoh-agno3' ||
            rx === 'naoh-hno3' ||
            rx === 'naoh-fecl3' ||
            rx === 'naoh-cuno32' ||
            rx === 'naoh-feno32' ||
            rx === 'naoh-feno33' ||
            rx === 'naoh-znno32' ||
            rx === 'cu-agno3' ||
            rx === 'fe-agno3' ||
            rx === 'zn-agno3' ||
            rx === 'fe-hcl' ||
            rx === 'fe-h2so4' ||
            rx === 'fe-cuso4' ||
            rx === 'fe-br2' ||
            rx === 'cu-br2' ||
            rx === 'p-br2' ||
            rx === 'cu-h2so4-conc' ||
            rx === 'fe-h2so4-conc' ||
            rx === 'zn-h2so4-conc' ||
            rx === 's-o2' ||
            rx === 'p-o2-air' ||
            rx === 'nacl-water' ||
            rx === 'fecl3-water';
          const nextMass =
            rx === 'caco3-h2so4'
              ? Number((startMass * (1 - 0.22 * Math.min(1, nextProg / 0.55))).toFixed(2))
              : dissolving
                ? Number((startMass * (1 - nextProg)).toFixed(2))
                : inst.instanceState.vesselSolidMassG;
          const nextTempC = Number(reactionTemperatureAt(spec, nextProg).toFixed(1));
          changed = true;
          if (nextProg >= 1) {
            tubeReactionStartMassRef.current.delete(inst.instanceId);
            if (!notifiedTubeCompleteRef.current.has(inst.instanceId)) {
              notifiedTubeCompleteRef.current.add(inst.instanceId);
              completed.rx = rx;
            }
          }
          const exoGlowPatch =
            rx === 'fe-s-heated' && nextProg >= 0.75
              ? { exothermicGlowUntilMs: Date.now() + 4500 }
              : {};
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              reactionProgress: nextProg,
              vesselSolidMassG: nextMass,
              temperatureC: nextTempC,
              ...exoGlowPatch,
              // Lưu khối lượng rắn lúc phản ứng bắt đầu (để đo pH tính
              // lượng acid đã bị Zn/CaCO₃ tiêu thụ, kể cả khi phản ứng xong).
              ...(cur <= 0.001
                ? {
                    vesselReactionStartMassG:
                      inst.instanceState.vesselSolidMassG ?? 0,
                  }
                : {}),
              ...(nextProg >= 1 ? { vesselHeating: false } : {}),
              // TÁI SỬ DỤNG — công bố sản phẩm đúng 1 lần khi phản ứng
              // chạy xong: số dư ph*Mmol, chất tan, chất rắn dư, kết tủa
              // (+ khối lượng) để lần rót/hút/múc sau lấy đúng số mol
              // thực tế (xem productReuse.ts). Tính từ trạng thái lúc
              // hoàn tất (startMass từ ref) — không dùng state đã vơi.
              ...(nextProg >= 1 && !inst.instanceState.reactionProductsPublished
                ? (() => {
                    const completedDraft = {
                      ...inst.instanceState,
                      reactionProgress: 1,
                      vesselSolidMassG: nextMass,
                      vesselReactionStartMassG: startMass,
                    };
                    const pub = publishTubeReactionProducts(completedDraft);
                    const cascadeTail = finalizeCascadeAfterTubeReaction(
                      { ...completedDraft, ...(pub ?? {}) },
                      rx,
                      inst.instanceState.vesselContents?.gasesMmol,
                    );
                    return {
                      ...(pub ?? {}),
                      ...cascadeTail,
                    };
                  })()
                : {}),
            },
          };
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (completed.rx) {
        const spec = TUBE_REACTIONS[completed.rx];
        notify(`✅ Phản ứng hoàn tất: ${spec.equation} — ${spec.observations.join(' ')}`, 'success');
      }
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, assetsMap, notify]);

  // Oxi hóa ngoài không khí kết tủa trắng xanh Fe(OH)₂ → nâu đỏ Fe(OH)₃ sau ~4 giây
  useEffect(() => {
    const hasPendingFeoh2 = scene.instances.some(
      (inst) =>
        inst.visible &&
        inst.instanceState.vesselPrecipitate === 'feoh2' &&
        typeof inst.instanceState.feoh2CreatedAtMs === 'number',
    );
    if (!hasPendingFeoh2) return;
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      let oxidizedMsg: string | null = null;
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const createdAt = inst.instanceState.feoh2CreatedAtMs;
          if (
            !inst.visible ||
            inst.instanceState.vesselPrecipitate !== 'feoh2' ||
            typeof createdAt !== 'number' ||
            nowMs - createdAt < 4000
          ) {
            return inst;
          }
          const res = applyFeoh2AirOxidationPatch(inst.instanceState);
          changed = true;
          if (res.oxidized && res.step) {
            oxidizedMsg = `🧪 ${res.step.equation} — ${res.step.observation}`;
          }
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...res.patch,
            },
          };
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (oxidizedMsg) {
        notify(oxidizedMsg, 'info');
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // Tiến trình phản ứng Natri + Clo (2Na + Cl₂ → 2NaCl) + làm nguội bình:
  // tick 125 ms như phản ứng ống nghiệm (bước theo
  // NA_CL_REACTION.durationSec). Mẩu natri ≥ 2 g thì bình nứt vỡ ở tiến
  // trình 0,4; phản ứng xong thì bắt đầu đếm thời gian nguội (4 s) rồi
  // mới được mở bình lấy tinh thể.
  useEffect(() => {
    const hasActiveNaCl = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.naClReactionRunning ||
          (inst.instanceState.naClReactionDone &&
            !inst.instanceState.naClFlaskCooled)),
    );
    if (!hasActiveNaCl) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      let notifyTone: 'success' | 'error' = 'success';
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (!inst.visible) return inst;
          if (st.naClReactionRunning) {
            const mass = st.naClSodiumMassG ?? 0.5;
            const step = 1 / (NA_CL_REACTION.durationSec * 8);
            const nextProg = Number(
              Math.min(1, (st.naClReactionProgress ?? 0) + step).toFixed(3),
            );
            changed = true;
            if (
              massDangerLevel(mass) === 'red' &&
              nextProg >= NA_CL_REACTION.crackProgress
            ) {
              notifyMsg =
                '💥 BÌNH NỨT VỠ — dùng natri ≥ 2 g: phản ứng quá mạnh, bình nứt. Làm lại với mẩu chuẩn 0,5 g.';
              notifyTone = 'error';
              return {
                ...inst,
                instanceState: {
                  ...st,
                  naClReactionProgress: nextProg,
                  naClReactionRunning: false,
                  naClFlaskCracked: true,
                },
              };
            }
            if (nextProg >= 1) {
              notifyMsg =
                '✅ Phản ứng 2Na + Cl₂ → 2NaCl hoàn tất: natri cháy sáng vàng-trắng, khói trắng, tinh thể NaCl trắng bám thành bình. Đợi bình nguội hẳn rồi mới mở bình.';
              // TÁI SỬ DỤNG — công bố NaCl tạo thành vào bình: tinh thể
              // NaCl (múc bằng thìa) + khí Cl₂ còn lại (dùng chung bình
              // với Fe + Cl₂ — lấy từ cl2RemainingMl, mặc định 250 mL).
              const naClOut = naClProducts(mass, st.cl2RemainingMl ?? 250);
              return {
                ...inst,
                instanceState: {
                  ...st,
                  naClReactionProgress: nextProg,
                  naClReactionRunning: false,
                  naClReactionDone: true,
                  naClCoolStartSec: Date.now() / 1000,
                  vesselSolidType: 'nacl' as const,
                  vesselSolidMassG: naClOut.naclMassG,
                  naclMassG: naClOut.naclMassG,
                  cl2RemainingMl: naClOut.cl2RemainingMl,
                  reactionProductsPublished: true,
                },
              };
            }
            return {
              ...inst,
              instanceState: { ...st, naClReactionProgress: nextProg },
            };
          }
          if (st.naClReactionDone && !st.naClFlaskCooled) {
            const coolStart = st.naClCoolStartSec ?? Date.now() / 1000;
            if (Date.now() / 1000 - coolStart >= NA_CL_REACTION.coolDownSec) {
              changed = true;
              notifyMsg =
                '❄️ Bình đã nguội hẳn — có thể mở bình lấy tinh thể NaCl ra.';
              return {
                ...inst,
                instanceState: { ...st, naClFlaskCooled: true },
              };
            }
          }
          return inst;
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, notifyTone);
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // Tiến trình phản ứng Dây sắt + Clo (2Fe + 3Cl₂ → 2FeCl₃) + làm nguội
  // bình: tick 125 ms như phản ứng Natri + Clo, chạy qua máy trạng thái
  // feClReduce (action 'tick'). Dây sắt ~1 g, clo trong bình 250 mL là
  // chất hết nên dây cháy dở; phản ứng xong thì bắt đầu đếm thời gian
  // nguội (4 s) rồi mới được phun nước hòa tan FeCl₃.
  // Lưu ý: coolSec tích lũy trong FeClState, không lưu vào instanceState
  // nên giữ trong ref map theo instanceId (mỗi tick dựng lại state từ
  // instanceState sẽ reset coolSec về 0 nếu không giữ ở đây).
  const feClCoolSecRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    const hasActiveFeCl = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.feClReactionRunning ||
          (inst.instanceState.feClReactionDone &&
            !inst.instanceState.feClFlaskCooled)),
    );
    if (!hasActiveFeCl) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (!inst.visible) {
            feClCoolSecRef.current.delete(inst.instanceId);
            return inst;
          }
          if (
            st.feClReactionRunning ||
            (st.feClReactionDone && !st.feClFlaskCooled)
          ) {
            const beforeDone = Boolean(st.feClReactionDone);
            const beforeCooled = Boolean(st.feClFlaskCooled);
            const state = {
              ...feClStateFromInstance(st),
              coolSec: feClCoolSecRef.current.get(inst.instanceId) ?? 0,
            };
            const result = feClReduce(state, { type: 'tick', dtSec: 0.125 });
            feClCoolSecRef.current.set(inst.instanceId, result.state.coolSec);
            if (result.state.reactionDone && !beforeDone) {
              notifyMsg =
                '✅ Phản ứng 2Fe + 3Cl₂ → 2FeCl₃ hoàn tất: dây sắt cháy mãnh liệt, khói cam-nâu đỏ, tinh thể FeCl₃ bám thành bình. Đợi bình nguội hẳn rồi mới phun nước hòa tan.';
            } else if (result.state.cooled && !beforeCooled) {
              notifyMsg =
                '❄️ Bình đã nguội hẳn — có thể phun nước hòa tan FeCl₃ thành dung dịch đỏ nâu.';
              feClCoolSecRef.current.delete(inst.instanceId);
            }
            changed = true;
            const patch = feClInstancePatchFromState(result.state);
            // TÁI SỬ DỤNG — công bố FeCl₃ tạo thành vào bình khi phản ứng
            // vừa xong: tinh thể FeCl₃ (múc bằng thìa / phun nước hòa
            // tan) + khí Cl₂ còn lại (dùng chung bình với Na + Cl₂).
            // Dây sắt chuẩn 1 g (FE_WIRE_MASS_G) — không nhập khối lượng.
            const feClPublish =
              result.state.reactionDone && !beforeDone
                ? (() => {
                    const feOut = feClProducts(1, st.cl2RemainingMl ?? 250);
                    return {
                      vesselSolidType: 'fecl3' as const,
                      vesselSolidMassG: feOut.feCl3MassG,
                      feCl3MassG: feOut.feCl3MassG,
                      cl2RemainingMl: feOut.cl2RemainingMl,
                      reactionProductsPublished: true,
                    };
                  })()
                : {};
            return {
              ...inst,
              instanceState: { ...st, ...patch, ...feClPublish },
            };
          }
          feClCoolSecRef.current.delete(inst.instanceId);
          return inst;
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, 'success');
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // naH2OReduce (action 'tick'). Natri + nước: phản ứng chạy theo thời gian
  // (6–18 s theo mức định tính của cỡ mẩu) rồi đếm thời gian nguội (10 s)
  // mới được thu dung dịch. coolSec lưu thẳng vào instanceState (trường
  // naH2OCoolSec) nên tick chỉ cần dựng state từ instanceState, không cần
  // ref riêng như FeCl.
  useEffect(() => {
    const hasActiveNaH2O = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.naH2OReactionRunning ||
          (inst.instanceState.naH2OReactionDone &&
            !inst.instanceState.naH2OFlaskCooled)),
    );
    if (!hasActiveNaH2O) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      setScene((prev) => {
        let changed = false;
        // TÁI SỬ DỤNG — khi phản ứng vừa xong, công bố dung dịch NaOH
        // tạo thành vào bình đang dùng (chậu hoặc đĩa) để lấy ra dùng
        // lại được (pipette/rót). Chậu là instance khác với đĩa (đĩa giữ
        // state NaH2O) nên công bố ở lượt map thứ hai sau đây.
        let naH2OPublish: { massG: number; waterMl: number; vessel: 'basin' | 'dish' } | null = null;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (!inst.visible) return inst;
          if (
            st.naH2OReactionRunning ||
            (st.naH2OReactionDone && !st.naH2OFlaskCooled)
          ) {
            const beforeDone = Boolean(st.naH2OReactionDone);
            const beforeCooled = Boolean(st.naH2OFlaskCooled);
            // Đợt sửa 2026-12-04 việc 1: cờ nắp đọc từ chính lọ natri
            // (nguồn duy nhất) để tick không lệch cờ với viewport/panel.
            const bottle = prev.instances.find(
              (b) =>
                b.visible &&
                assetsMap.get(b.assetId)?.geometry.proceduralArchetype ===
                  'chemical-bottle-na-metal',
            );
            const state = naH2OStateFromInstance(
              st,
              0,
              bottle
                ? Boolean(bottle.instanceState.naClSodiumCapOpen)
                : undefined,
            );
            const result = naH2OReduce(state, { type: 'tick', dtSec: 0.125 });
            if (result.state.reactionDone && !beforeDone) {
              notifyMsg =
                '✅ Phản ứng 2Na + 2H₂O → 2NaOH + H₂↑ hoàn tất: natri tan hết, tạo dung dịch NaOH. Đợi dung dịch nguội hẳn rồi mới thu dung dịch.';
              const massG = result.state.droppedMassG ?? 0;
              const vessel = result.state.sodiumInVessel ?? 'basin';
              const waterMl =
                vessel === 'basin' ? result.state.basinWaterMl : result.state.dishWaterMl;
              if (massG > 0 && waterMl > 0) {
                naH2OPublish = { massG, waterMl, vessel };
              }
            } else if (result.state.cooled && !beforeCooled) {
              notifyMsg =
                '❄️ Dung dịch đã nguội hẳn — có thể lấy dung dịch NaOH ra dùng lại cho phản ứng khác, hoặc dọn dẹp để đặt lại bàn thí nghiệm.';
            }
            changed = true;
            const patch = naH2OInstancePatchFromState(result.state);
            return { ...inst, instanceState: { ...st, ...patch } };
          }
          return inst;
        });
        let outInstances = nextInstances;
        if (naH2OPublish) {
          const pub = naH2OPublish as { massG: number; waterMl: number; vessel: 'basin' | 'dish' };
          const sol = naH2OSolution(pub.massG, pub.waterMl);
          if (sol) {
            outInstances = outInstances.map((inst) => {
              const isTarget =
                pub.vessel === 'basin'
                  ? inst.assetId === 'OL3D-EQP-GBS-0001'
                  : inst.assetId === 'OL3D-EQP-PD-0001' &&
                    Boolean(inst.instanceState.naH2OReactionDone);
              if (!isTarget) return inst;
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  liquidSubstance: 'naoh' as const,
                  liquidLevelMl: pub.waterMl,
                  baseLiquidLevelMl: pub.waterMl,
                  phBaseMmol: sol.naohMmol,
                  phAcidMmol: 0,
                  phCuMmol: 0,
                  phBr2Mmol: 0,
                  phAgMmol: 0,
                  phHno3Mmol: 0,
                  vesselDissolvedMmol: { naoh: sol.naohMmol },
                  naohSourceLabelVi: sol.sourceLabelVi,
                  reactionProductsPublished: true,
                  vesselLastReactionId: 'na-h2o',
                  vesselLastReactionInputs: [
                    { speciesId: 'na', amount: pub.massG, unit: 'g' },
                    { speciesId: 'h2o', amount: pub.waterMl, unit: 'mL' },
                  ],
                },
              };
            });
          }
        }
        // TÁI SỬ DỤNG (Q9): nạp H₂ vào xi-lanh thu khí gắn ở miệng
        // chậu/đĩa — theo tiến trình phản ứng × thể tích H₂ lý thuyết
        // (2Na → H₂, 24,79 L/mol; 0,5 g Na → ~270 mL, kẹp 100 mL).
        // State NaH2O nằm trên đĩa Petri, bình chứa natri có thể là
        // chậu (mode A) hoặc đĩa (mode B) — chỉ nạp khi xi-lanh gắn
        // đúng bình đang chứa natri.
        const naH2ODishState = outInstances.find(
          (i) =>
            i.visible &&
            (i.instanceState.naH2OReactionRunning ||
              i.instanceState.naH2OReactionDone),
        );
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: outInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, 'success');
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // alO2Reduce (action 'tick'). Đốt bột nhôm: bột cháy trong đĩa với tốc
  // độ không đổi (0,15 g/s) rồi đếm thời gian nguội (4 s) mới được chạm
  // vào hay dọn dẹp; cháy trong bình O₂ theo tiến độ thời gian rồi nguội
  // (4 s); lọ bột mở nắp thì tích lũy thời gian để báo vàng #10 (> 30 s).
  // coolSec / jarOpenSec / flaskCoolSec lưu thẳng vào instanceState
  // (trường alO2*) nên tick chỉ cần dựng state từ instanceState, không
  // cần ref riêng như FeCl.
  useEffect(() => {
    const hasActiveAlO2 = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.alO2Burning ||
          inst.instanceState.alO2FlaskBurning ||
          inst.instanceState.alO2JarOpen ||
          (inst.instanceState.alO2BurnDone &&
            !inst.instanceState.alO2Cooled) ||
          (inst.instanceState.alO2FlaskBurnDone &&
            !inst.instanceState.alO2FlaskCooled)),
    );
    if (!hasActiveAlO2) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (!inst.visible) return inst;
          if (
            st.alO2Burning ||
            st.alO2FlaskBurning ||
            st.alO2JarOpen ||
            (st.alO2BurnDone && !st.alO2Cooled) ||
            (st.alO2FlaskBurnDone && !st.alO2FlaskCooled)
          ) {
            const beforeBurning = Boolean(st.alO2Burning);
            const beforeFlaskBurning = Boolean(st.alO2FlaskBurning);
            const beforeCooled = Boolean(st.alO2Cooled);
            const beforeFlaskCooled = Boolean(st.alO2FlaskCooled);
            const state = alO2StateFromInstance(st);
            const result = alO2Reduce(state, { type: 'tick', dtSec: 0.125 });
            if (beforeBurning && !result.state.burning) {
              notifyMsg = `✅ Bột nhôm cháy xong trong đĩa: tạo ${result.state.al2o3MassG.toFixed(2)} g bột trắng Al₂O₃, tỏa ${result.state.heatKJ.toFixed(1)} kJ. Đợi đĩa nguội hẳn rồi mới chạm vào hay dọn dẹp.`;
            } else if (beforeFlaskBurning && !result.state.flaskBurning) {
              notifyMsg = `✅ Bột nhôm cháy xong trong bình O₂: tạo ${result.state.flaskAl2o3MassG.toFixed(2)} g Al₂O₃, O₂ còn ${Math.round(result.state.o2RemainingMl)} mL. Đợi bình nguội hẳn rồi mới mở nút.`;
            } else if (!beforeCooled && result.state.cooled) {
              notifyMsg = '❄️ Đĩa kết tinh đã nguội hẳn — có thể chạm vào và dọn dẹp.';
            } else if (!beforeFlaskCooled && result.state.flaskCooled) {
              notifyMsg = '❄️ Bình O₂ đã nguội hẳn — có thể mở nút bình.';
            }
            changed = true;
            const patch = alO2InstancePatchFromState(result.state);
            return {
              ...inst,
              instanceState: { ...st, ...patch },
            };
          }
          return inst;
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, 'success');
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // pO2Reduce (action 'tick'). Đốt phosphor đỏ trong oxi: P cháy trên
  // muỗng trong không khí (0,05 g/s) rồi cháy bùng trong bình O₂ (~2,5 s);
  // khói trắng tan dần theo thông gió tự nhiên (~20 s, không còn tủ hút);
  // đếm thời gian nguội (4 s) mới được mở bình hay dọn dẹp; lọ P mở nắp
  // thì tích lũy thời gian để báo vàng (> 30 s) và vón cục (> 120 s).
  // Trạng thái sống trên instanceState của bình O₂ (trường pO2*).
  useEffect(() => {
    const hasActivePO2 = scene.instances.some(
      (inst) =>
        inst.visible &&
        (inst.instanceState.pO2Burning ||
          inst.instanceState.pO2SpoonIgnited ||
          inst.instanceState.pO2JarOpen ||
          (inst.instanceState.pO2SmokeLevel ?? 0) > 0.005 ||
          (inst.instanceState.pO2HotSec ?? 0) > 0),
    );
    if (!hasActivePO2) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      let notifyKind: 'success' | 'warning' | 'info' = 'success';
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (!inst.visible) return inst;
          if (
            st.pO2Burning ||
            st.pO2SpoonIgnited ||
            st.pO2JarOpen ||
            (st.pO2SmokeLevel ?? 0) > 0.005 ||
            (st.pO2HotSec ?? 0) > 0
          ) {
            const beforeBurning = Boolean(st.pO2Burning);
            const beforeAirBurnDone = Boolean(st.pO2AirBurnDone);
            const beforeHot = (st.pO2HotSec ?? 0) > 0;
            const beforeSmoke = (st.pO2SmokeLevel ?? 0) > 0.15;
            const state = pO2StateFromInstance(st);
            const result = pO2Reduce(state, { type: 'tick', dtSec: 0.125 });
            if (beforeBurning && !result.state.burning) {
              notifyMsg = `✅ Phosphor cháy xong trong bình O₂: tạo ${result.state.p2o5MassG.toFixed(2)} g bột trắng P₂O₅, tỏa ${(
                result.state.pBurnedG * 24.27
              ).toFixed(1)} kJ. Đợi khói tan và bình nguội hẳn rồi mới mở nút.`;
            } else if (!beforeAirBurnDone && result.state.airBurnDone) {
              notifyMsg =
                '⚠️ P trên muỗng đã cháy hết trong không khí mà chưa đưa vào bình O₂ — lấy thêm P rồi đốt lại nếu muốn so sánh độ cháy trong O₂ tinh khiết.';
              notifyKind = 'warning';
            } else if (beforeHot && result.state.hotSec <= 0) {
              notifyMsg = '❄️ Bình O₂ đã nguội hẳn — có thể mở nút bình và phun nước hòa tan P₂O₅.';
            } else if (beforeSmoke && result.state.smokeLevel <= 0.15) {
              notifyMsg = '🌬️ Khói trắng P₂O₅ trong bình đã tan — có thể mở nút bình (mở bình thì hiện cảnh báo khí 3 giây).';
              notifyKind = 'info';
            }
            changed = true;
            const patch = pO2InstancePatchFromState(result.state);
            return {
              ...inst,
              instanceState: { ...st, ...patch },
            };
          }
          return inst;
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, notifyKind);
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, notify]);

  // TÁI SỬ DỤNG (Q6 — Tran chốt làm luôn) — Đun Cu(OH)₂ → CuO + H₂O:
  // bình có kết tủa Cu(OH)₂ xanh lam đang đun trên đèn cồn đang cháy
  // thì sau ~6 s kết tủa chuyển thành bột đen CuO (m = m_Cu(OH)₂ ×
  // 80/98), nước bay hơi. CuO vào ngăn chất rắn (múc bằng thìa được).
  const cuoh2HeatSecRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    const targets = scene.instances.filter(
      (i) =>
        i.visible &&
        i.instanceState.vesselHeating &&
        i.instanceState.vesselPrecipitate === 'cuoh2' &&
        (i.instanceState.vesselPrecipitateMassG ?? 0) > 0.05,
    );
    if (targets.length === 0) return;
    const burnerLit = scene.instances.some(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'alcohol-burner' &&
        Boolean(i.instanceState.isHeating),
    );
    if (!burnerLit) return;
    const timer = window.setInterval(() => {
      let notifyMsg: string | null = null;
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((inst) => {
          const st = inst.instanceState;
          if (
            !inst.visible ||
            !st.vesselHeating ||
            st.vesselPrecipitate !== 'cuoh2' ||
            (st.vesselPrecipitateMassG ?? 0) <= 0.05
          ) {
            cuoh2HeatSecRef.current.delete(inst.instanceId);
            return inst;
          }
          const sec = (cuoh2HeatSecRef.current.get(inst.instanceId) ?? 0) + 0.125;
          cuoh2HeatSecRef.current.set(inst.instanceId, sec);
          if (sec < 6) return inst;
          cuoh2HeatSecRef.current.delete(inst.instanceId);
          const out = heatCuoh2ToCuo(st.vesselPrecipitateMassG ?? 0);
          notifyMsg = `🔥 Đun nóng Cu(OH)₂ → CuO + H₂O: kết tủa xanh lam chuyển thành bột đen CuO (${out.cuoMassG.toFixed(2).replace('.', ',')} g), nước bay hơi. CuO nằm trong bình — múc ra bằng thìa được.`;
          const s1 = st.vesselSolidType ?? 'none';
          const s2 = st.vesselSecondSolidType ?? 'none';
          const m1 = st.vesselSolidMassG ?? 0;
          const m2 = st.vesselSecondSolidMassG ?? 0;
          let solidPatch: Partial<
            Pick<
              SceneInstance['instanceState'],
              | 'vesselSolidType'
              | 'vesselSolidMassG'
              | 'vesselSecondSolidType'
              | 'vesselSecondSolidMassG'
            >
          > = {};
          if (s1 === 'cuo') {
            solidPatch = { vesselSolidMassG: Number((m1 + out.cuoMassG).toFixed(2)) };
          } else if (s2 === 'cuo') {
            solidPatch = { vesselSecondSolidMassG: Number((m2 + out.cuoMassG).toFixed(2)) };
          } else if (s1 === 'none') {
            solidPatch = { vesselSolidType: 'cuo', vesselSolidMassG: out.cuoMassG };
          } else if (s2 === 'none') {
            solidPatch = { vesselSecondSolidType: 'cuo', vesselSecondSolidMassG: out.cuoMassG };
          } else {
            // Cả 2 ngăn rắn đều đầy (hiếm) — CuO vào ngăn 2 (chất rắn
            // nhẹ hơn thường là sản phẩm phụ, đã ghi trong thẻ kết quả).
            solidPatch = { vesselSecondSolidType: 'cuo', vesselSecondSolidMassG: out.cuoMassG };
          }
          changed = true;
          return {
            ...inst,
            instanceState: {
              ...st,
              vesselPrecipitate: 'none' as const,
              vesselPrecipitateMassG: 0,
              vesselHeating: false,
              ...solidPatch,
            },
          };
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
      if (notifyMsg) notify(notifyMsg, 'success');
    }, 125);
    return () => window.clearInterval(timer);
  }, [scene.instances, assetsMap, notify]);

  // Đun nóng bình / ống nghiệm trên đèn cồn: tự động kích hoạt mọi phản ứng
  // cần nhiệt (rắn+rắn Fe+S, Zn+S, Cu+S; đốt đơn chất S, P, Cu, Fe, Zn;
  // nhiệt phân CaCO₃, AgNO₃; H₂SO₄ đặc nóng với Cu, Fe, S, P).
  const warnedNoBurnerRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const inst of scene.instances) {
      if (!inst.instanceState.vesselHeating) {
        warnedNoBurnerRef.current.delete(inst.instanceId);
      }
    }
    const burnerLit = scene.instances.some(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'alcohol-burner' &&
        Boolean(i.instanceState.isHeating),
    );
    const heatingTargets = scene.instances.filter(
      (i) => i.visible && i.instanceState.vesselHeating,
    );
    if (heatingTargets.length === 0) return;

    const resolvedHeatMap = new Map<string, Exclude<TubeReactionId, 'none'>>();
    const thermalCascadeIds = new Set<string>();
    let changed = false;
    const resetIds = new Set<string>();
    for (const target of heatingTargets) {
      const st = target.instanceState;
      const h2so4Conc = Boolean(st.h2so4Concentrated);
      const heatedRes = resolveTubeReaction(
        st.vesselSolidType ?? 'none',
        st.vesselSecondSolidType ?? 'none',
        st.liquidSubstance,
        st.liquidLevelMl ?? 0,
        true,
        { h2so4Concentrated: h2so4Conc },
      );
      const hasCuoh2ToHeat =
        st.vesselPrecipitate === 'cuoh2' && (st.vesselPrecipitateMassG ?? 0) > 0.05;
      const hasCascadeThermal =
        ['feoh3', 'znoh2', 'ag2o', 'feoh2'].includes(st.vesselPrecipitate ?? 'none') ||
        ['feoh3', 'znoh2', 'ag2o', 'feoh2', 'cuoh2'].includes(st.vesselSolidType ?? 'none') ||
        ((st.vesselContents?.gasesMmol?.['h2'] ?? 0) > 0.005 &&
          ['cuo', 'fe3o4', 'fe2o3'].some(
            (ox) => (st.vesselContents?.solidsG?.[ox] ?? 0) > 0.005,
          ));
      if (heatedRes.reaction === 'none' && !hasCuoh2ToHeat && !hasCascadeThermal) continue;
      if (heatedRes.reaction !== 'none' && st.vesselGasReaction === heatedRes.reaction) continue;
      if (!burnerLit) {
        if (!warnedNoBurnerRef.current.has(target.instanceId)) {
          warnedNoBurnerRef.current.add(target.instanceId);
          notify(
            '🔥 Chưa có đèn cồn đang cháy! Hãy bật đèn cồn trước rồi mới đun nóng chất phản ứng.',
            'warning',
          );
        }
        resetIds.add(target.instanceId);
        changed = true;
        continue;
      }
      if (heatedRes.reaction !== 'none') {
        resolvedHeatMap.set(target.instanceId, heatedRes.reaction);
        changed = true;
      } else if (hasCascadeThermal && !hasCuoh2ToHeat) {
        thermalCascadeIds.add(target.instanceId);
        changed = true;
      }
    }
    if (!changed) return;

    const activatedRxs: Exclude<TubeReactionId, 'none'>[] = [];
    let thermalNotify: string | null = null;
    setScene((prev) => ({
      ...prev,
      sceneRevision: prev.sceneRevision + 1,
      instances: prev.instances.map((inst) => {
        const nextRx = resolvedHeatMap.get(inst.instanceId);
        if (nextRx && burnerLit) {
          activatedRxs.push(nextRx);
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              vesselGasReaction: nextRx,
              reactionProgress: 0,
              reactionProductsPublished: false,
              vesselLastReactionId: undefined,
              vesselLastReactionInputs: undefined,
            },
          };
        }
        if (thermalCascadeIds.has(inst.instanceId) && burnerLit) {
          const thermalRes = applyThermalCascadePatch(inst.instanceState);
          if (thermalRes.reacted && thermalRes.step) {
            thermalNotify = `🔥 ${thermalRes.step.equation} — ${thermalRes.step.observation}`;
          }
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...thermalRes.patch,
            },
          };
        }
        if (resetIds.has(inst.instanceId)) {
          return {
            ...inst,
            instanceState: { ...inst.instanceState, vesselHeating: false },
          };
        }
        return inst;
      }),
    }));
    if (burnerLit && thermalNotify) {
      notify(thermalNotify, 'success');
    }
    if (burnerLit && resolvedHeatMap.size > 0) {
      const firstRx = Array.from(resolvedHeatMap.values())[0];
      const spec = TUBE_REACTIONS[firstRx];
      if (spec) {
        notify(`🔥 Đang đun nóng trên đèn cồn: ${spec.equation} — ${spec.observations[0]}`, 'success');
        if (spec.toxicGas) {
          showGasWarning(
            spec.toxicGas === 'SO2'
              ? 'Khí SO₂ mùi hắc rất độc — tránh hít phải, mở cửa thông gió.'
              : 'Khí NO₂ màu nâu đỏ rất độc — tránh hít phải, mở cửa thông gió.',
          );
        }
      }
    }
  }, [scene.instances, assetsMap, notify]);

  // Update Instance Transform (Preserves attached items on Electronic Balance pan when balance is rotated or moved)
  const handleUpdateInstanceTransform = useCallback(
    (
      instanceId: string,
      positionM: [number, number, number],
      rotationRad: [number, number, number],
      displayScale?: [number, number, number],
    ) => {
      setScene((prev) => {
        const updated = prev.instances.map((inst) =>
          inst.instanceId === instanceId
            ? {
                ...inst,
                transform: {
                  positionM,
                  rotationRad,
                  displayScale: displayScale ?? inst.transform.displayScale,
                },
              }
            : inst,
        );
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: reconcileCumulativeLabMeasurements(updated),
        };
      });
    },
    [reconcileCumulativeLabMeasurements],
  );

  // Real-Life Physical Lab Docking Handler (Cumulative Multi-Object Balance Weighing, Liquid Pouring, Submersion, Dynamometer & Caliper)
  const handlePhysicalDockInteraction = useCallback(
    (
      draggedInstanceId: string,
      targetInstanceId: string | null,
      slot: PhysicalDockTargetSlot,
      finalPositionM: [number, number, number],
      // Đợt sửa 2026-12-04 việc 4: góc nghiêng nhúng giấy (rad, quanh Z).
      dipTiltRadZ?: number,
    ) => {
      const draggedInst = sceneInstancesRef.current.find(
        (i) => i.instanceId === draggedInstanceId,
      );
      if (!draggedInst) return;
      const draggedAsset = assetsMap.get(draggedInst.assetId);
      const dryMassG =
        draggedAsset?.scientificProperties.referenceMass?.value ?? 66.25;
      const draggedArch = draggedAsset?.geometry.proceduralArchetype;
      const isLiquidVessel =
        draggedArch === 'beaker-250' ||
        draggedArch === 'beaker-bomex-100' ||
        draggedArch === 'graduated-cylinder' ||
        draggedArch === 'erlenmeyer-flask' ||
        draggedArch === 'porcelain-dish' ||
        draggedArch === 'evaporating-porcelain-dish';
      const waterMassG = isLiquidVessel
        ? draggedInst.instanceState.baseLiquidLevelMl ??
          draggedInst.instanceState.liquidLevelMl ??
          0
        : 0;
      const singleItemMassG = Number((dryMassG + waterMassG).toFixed(2));
      const specimenVolumeCm3 =
        draggedArch === 'thermometer'
          ? 0
          : draggedAsset?.scientificProperties.referenceVolume?.value ?? 24.5;
      const specimenWidthMm = Number(
        ((draggedAsset?.geometry.boundingBoxM.width ?? 0.025) * 1000).toFixed(1),
      );

      // Khi người dùng quăng hoặc kéo dụng cụ vào Tủ kính 2 tầng hoặc Tủ Vật Phẩm Trái / Phải:
      // Dụng cụ sẽ cất gọn vào trong tủ tương ứng.
      if (
        slot === 'storage-cabinet' ||
        slot === 'under-shelf-cabinet-left' ||
        slot === 'under-shelf-cabinet-right'
      ) {
        setScene((prev) => {
          const remaining = prev.instances
            .filter((i) => i.instanceId !== draggedInstanceId)
            .map((item) =>
              item.instanceState.attachedToInstanceId === draggedInstanceId
                ? {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [
                        item.transform.positionM[0],
                        0,
                        item.transform.positionM[2],
                      ] as [number, number, number],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'bench' as const,
                    },
                  }
                : item,
            );
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            updatedAt: new Date().toISOString(),
            instances: reconcileCumulativeLabMeasurements(remaining),
          };
        });
        if (selectedInstanceIdRef.current === draggedInstanceId) {
          setSelectedInstanceId(null);
        }
        labSoundEngine.play('wood-place', { intensity: 0.9 });
        const cabinetLabel =
          slot === 'under-shelf-cabinet-left'
            ? 'TỦ VẬT PHẨM TRÁI'
            : slot === 'under-shelf-cabinet-right'
              ? 'TỦ VẬT PHẨM PHẢI'
              : 'Tủ Kính 2 Tầng';
        notify(
          `Đã cất "${draggedInst.customLabel || draggedAsset?.name.vi || draggedInst.assetId}" vào ${cabinetLabel}.`,
          'info',
        );
        return;
      }

      const targetInst = targetInstanceId
        ? sceneInstancesRef.current.find((i) => i.instanceId === targetInstanceId)
        : null;
      const targetAsset = targetInst ? assetsMap.get(targetInst.assetId) : null;
      const targetArch = targetAsset?.geometry.proceduralArchetype;

      // TÁI SỬ DỤNG — chặn đỏ R-1/R-2 (mục 7): KHÔNG rót dung dịch vào
      // bình khí clo (clo thoát ra / phản ứng không kiểm soát) và KHÔNG
      // rót vào đèn cồn (cháy). Viewport đã không gợi ý slot này, đây
      // là phòng thủ tầng 2 (xem pourTargetBlockedReason, test T9).
      if (slot === 'pour-liquid' && targetInst) {
        const blockedReason = pourTargetBlockedReason(targetArch);
        if (blockedReason) {
          notify(blockedReason, 'error');
          return;
        }
      }

      // Calculate liquid transfer amount if slot === 'pour-liquid'
      const draggedHoachatSpec = draggedArch
        ? HOACHAT_BY_ARCHETYPE[draggedArch]
        : undefined;
      const sourceAvailMl =
        draggedInst.instanceState.baseLiquidLevelMl ??
        draggedInst.instanceState.liquidLevelMl ??
        (draggedHoachatSpec?.state === 'liquid'
          ? draggedHoachatSpec.initialCapacity
          : draggedArch === 'beaker-bomex-100' ||
              draggedArch === 'thermal-heating-vessel' ||
              draggedArch === 'evaporating-porcelain-dish' ||
              draggedArch === 'porcelain-dish' ||
              // TÁI SỬ DỤNG: chậu / đĩa bắt đầu rỗng.
              draggedArch === 'glass-basin' ||
              draggedArch === 'petri-dish'
            ? 0
            : 40);
      const targetCapMl =
        targetArch === 'overflow-can'
          ? 210
          : // TÁI SỬ DỤNG: chậu 500 mL / đĩa Petri 20 mL (không có
            // trường capacity trong catalog).
            targetArch === 'glass-basin'
            ? 500
            : targetArch === 'petri-dish'
              ? 20
              : targetAsset?.scientificProperties.capacity?.value ?? 100;
      const targetCurBaseMl =
        targetInst?.instanceState.baseLiquidLevelMl ??
        targetInst?.instanceState.liquidLevelMl ??
        (targetArch === 'beaker-bomex-100' ||
        targetArch === 'thermal-heating-vessel' ||
        targetArch === 'evaporating-porcelain-dish' ||
        targetArch === 'porcelain-dish' ||
        targetArch === 'glass-basin' ||
        targetArch === 'petri-dish'
          ? 0
          : targetCapMl * 0.5);
      const defaultPourAmt =
        targetArch === 'overflow-can' && targetCurBaseMl < 210
          ? Math.min(50, 210 - targetCurBaseMl)
          : 20;
      const isSourceCapLocked =
        isHoachatLiquidArchetype(draggedArch) &&
        !Boolean(draggedInst.instanceState.capOpen);
      const pourAmountMl =
        slot === 'pour-liquid' && !isSourceCapLocked
          ? Math.max(
              0,
              Math.min(defaultPourAmt, sourceAvailMl, targetCapMl - targetCurBaseMl),
            )
          : 0;

      // Spoon scooping & dropping 5.0 g per transfer
      const isSpoonScoopDock =
        slot === 'spoon-scoop' &&
        (draggedArch === 'chemical-lab-spoon' || draggedArch === 'combustion-spoon') &&
        Boolean(targetInst) &&
        (isHoachatSolidArchetype(targetArch) || targetArch === 'red-phosphorus-bottle') &&
        Boolean(
          targetArch === 'red-phosphorus-bottle'
            ? (targetInst?.instanceState.pO2JarOpen || targetInst?.instanceState.capOpen)
            : targetInst?.instanceState.capOpen,
        );
      const spoonTargetSolidSpec =
        isSpoonScoopDock && targetArch ? HOACHAT_BY_ARCHETYPE[targetArch] : undefined;
      const jarAvailSolidG =
        targetInst?.instanceState.solidMassG ??
        spoonTargetSolidSpec?.initialCapacity ??
        100;
      const spoonScoopTransferG =
        isSpoonScoopDock && jarAvailSolidG > 0.2
          ? Math.min(5.0, jarAvailSolidG)
          : 0;

      const isSpoonDropDock =
        slot === 'spoon-drop' &&
        (draggedArch === 'chemical-lab-spoon' || draggedArch === 'combustion-spoon') &&
        Boolean(targetInst) &&
        Boolean(draggedInst.instanceState.spoonSolidType) &&
        draggedInst.instanceState.spoonSolidType !== 'none' &&
        (draggedInst.instanceState.spoonSolidMassG ?? 0) > 0.01;
      const spoonDropSolidType =
        (draggedInst.instanceState.spoonSolidType ?? 'none') as TubeSolidId;
      const spoonDropMassG = isSpoonDropDock
        ? (draggedInst.instanceState.spoonSolidMassG ?? 5.0)
        : 0;

      // Kẹp gắp — Smart Pickup & Release (đặc tả Tran 2026-12-05): kẹp
      // múc hạt kẽm từ lọ Zn (mỗi lần 5,0 g như muỗng) và thả hạt kẽm
      // vào cốc/bình nhận (chạy đúng phản ứng ống nghiệm như muỗng thả).
      const isTongsScoopDock =
        slot === 'tongs-grab-zinc' &&
        draggedArch === 'metal-tongs' &&
        Boolean(targetInst) &&
        targetArch === 'chemical-bottle-zn' &&
        Boolean(targetInst?.instanceState.capOpen);
      const tongsScoopTransferG =
        isTongsScoopDock && jarAvailSolidG > 0.2
          ? Math.min(5.0, jarAvailSolidG)
          : 0;
      const isTongsDropDock =
        slot === 'tongs-drop-solid' &&
        draggedArch === 'metal-tongs' &&
        Boolean(targetInst) &&
        draggedInst.instanceState.tongsHeldKind === 'zinc' &&
        (draggedInst.instanceState.tongsHeldSolidMassG ?? 0) > 0.05;
      const tongsDropMassG = isTongsDropDock
        ? (draggedInst.instanceState.tongsHeldSolidMassG ?? 5.0)
        : 0;

      // Calculate automatic water dispensing when docking a vessel with the Water Dispenser ('dispenser-outlet')
      const isDraggingDispenser = draggedArch === 'water-dispenser';
      const dispenserPeer =
        slot === 'dispenser-outlet'
          ? isDraggingDispenser
            ? draggedInst
            : targetInst
          : null;
      const vesselPeer =
        slot === 'dispenser-outlet'
          ? isDraggingDispenser
            ? targetInst
            : draggedInst
          : null;
      const vesselPeerAsset = vesselPeer
        ? assetsMap.get(vesselPeer.assetId)
        : null;
      const vesselPeerArch = vesselPeerAsset?.geometry.proceduralArchetype;
      const vesselPeerCapMl =
        vesselPeerArch === 'overflow-can'
          ? 210
          : vesselPeerAsset?.scientificProperties.capacity?.value ?? 100;
      const vesselPeerCurBaseMl =
        vesselPeer?.instanceState.baseLiquidLevelMl ??
        vesselPeer?.instanceState.liquidLevelMl ??
        (vesselPeerArch === 'beaker-bomex-100' ||
        vesselPeerArch === 'thermal-heating-vessel' ||
        vesselPeerArch === 'evaporating-porcelain-dish' ||
        vesselPeerArch === 'porcelain-dish'
          ? 0
          : vesselPeerCapMl * 0.5);
      const dispenserAvailMl =
        dispenserPeer?.instanceState.liquidLevelMl ?? 850;
      // Khi đặt dụng cụ chứa vào vị trí hứng vòi của Bình cấp nước ('dispenser-outlet'):
      // KHÔNG tự xả ngay — giữ nguyên tư thế đứng thẳng của Bình cấp nước và để hộp thoại chọn ml điều khiển việc rót!
      const autoDispenseMl = 0;

      // Thermal reading if dragging thermometer into a vessel
      const measuredTempC =
        draggedArch === 'thermometer' && slot === 'inside-vessel'
          ? typeof targetInst?.instanceState.temperatureC === 'number'
            ? targetInst.instanceState.temperatureC
            : (targetArch === 'porcelain-dish' ||
                  targetArch === 'distillation-flask') &&
                targetInst?.instanceState.isHeating !== false
              ? 78.5
              : 25.0
          : draggedInst.instanceState.temperatureC;

      const isOverflowCan = targetArch === 'overflow-can';

      const dispenserDockSpoutPos: [number, number, number] | null =
        slot === 'dispenser-outlet' && dispenserPeer && vesselPeer
          ? (() => {
              const dispRotY = dispenserPeer.transform.rotationRad[1] ?? 0;
              const dispPos = isDraggingDispenser
                ? finalPositionM
                : dispenserPeer.transform.positionM;
              return [
                Number(
                  Math.min(
                    1.15,
                    Math.max(-1.15, dispPos[0] + Math.cos(dispRotY) * 0.095),
                  ).toFixed(3),
                ),
                0,
                Number(
                  Math.min(
                    0.325,
                    Math.max(-0.325, dispPos[2] - Math.sin(dispRotY) * 0.095),
                  ).toFixed(3),
                ),
              ] as [number, number, number];
            })()
          : null;

      // Giấy chỉ thị pH vạn năng — Cách 1: nhúng mẩu giấy vào dung dịch
      // trong bình/ống nghiệm. pH tính từ THÀNH PHẦN THẬT của dung dịch
      // (số mol đã theo dõi khi rót/múc + lượng acid đã bị Zn/CaCO₃ tiêu
      // thụ theo tiến trình phản ứng), KHÔNG hard-code theo lọ.
      // Giấy quỳ tím dùng CHUNG phép đo pH này (cùng một dung dịch) —
      // chỉ khác cách hiển thị: màu quỳ theo azolitmin (litmusColorForPh).
      // Đợt sửa 2026-12-04 việc 3 — Kẹp gắp lấy giấy ra khỏi bình: mẩu
      // giấy đang nhúng trong bình đích (nếu có).
      const tongsGrabStrip =
        slot === 'tongs-grab-strip' && targetInst
          ? findDippedStripInVessel(
              sceneInstancesRef.current,
              targetInst,
              (inst) => assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
            )
          : undefined;
      const isLitmusStripDip =
        slot === 'litmus-strip-dip' &&
        (draggedArch === 'litmus-paper-strip-blue' ||
          draggedArch === 'litmus-paper-strip-red');
      // Kẹp gắp — Smart Pickup & Release: mẩu giấy pH/quỳ đang được kẹp
      // giữ (mẩu thật ẩn khỏi bàn, hiện ở đầu kẹp) và phép nhúng khi kẹp
      // thả mẩu giấy vào bình có dung dịch (đo pH như nhúng tay).
      const heldStripInst =
        draggedArch === 'metal-tongs' &&
        draggedInst.instanceState.tongsHeldKind === 'ph-strip' &&
        draggedInst.instanceState.tongsHeldInstanceId
          ? sceneInstancesRef.current.find(
              (i) =>
                i.instanceId ===
                draggedInst.instanceState.tongsHeldInstanceId,
            )
          : undefined;
      const heldStripArch = heldStripInst
        ? assetsMap.get(heldStripInst.assetId)?.geometry.proceduralArchetype
        : undefined;
      const isTongsStripDip =
        slot === 'tongs-drop-strip' &&
        heldStripInst !== undefined &&
        targetInst != null &&
        (targetInst.instanceState.baseLiquidLevelMl ??
          targetInst.instanceState.liquidLevelMl ??
          0) > 0.5;
      const isTongsLitmusStripDip =
        isTongsStripDip &&
        (heldStripArch === 'litmus-paper-strip-blue' ||
          heldStripArch === 'litmus-paper-strip-red');
      // Kẹp đặt mẩu giấy xuống (bàn / mặt kính đồng hồ): mẩu hiện lại
      // tại vị trí kẹp, vẫn dùng được tiếp.
      const isTongsStripPutdown =
        draggedArch === 'metal-tongs' &&
        draggedInst.instanceState.tongsHeldKind === 'ph-strip' &&
        heldStripInst !== undefined &&
        (slot === 'tongs-putdown-strip' ||
          slot === 'bench' ||
          slot === 'side-shelf' ||
          slot === 'wall-shelf');
      const phDipMeasurement =
        ((slot === 'ph-strip-dip' && draggedArch === 'ph-paper-strip') ||
          isLitmusStripDip ||
          isTongsStripDip) &&
        targetInst &&
        (targetInst.instanceState.baseLiquidLevelMl ??
          targetInst.instanceState.liquidLevelMl ??
          0) > 0.5
          ? (() => {
              const v = targetInst.instanceState;
              const prog = v.reactionProgress ?? 0;
              const curMass = v.vesselSolidMassG ?? 0;
              const startMass =
                v.vesselReactionStartMassG ??
                tubeReactionStartMassRef.current.get(targetInst.instanceId) ??
                (prog > 0 && prog < 1 ? curMass / (1 - prog) : curMass);
              return measureSolutionPh({
                liquid: v.liquidSubstance ?? 'water',
                liquidMl: v.baseLiquidLevelMl ?? v.liquidLevelMl ?? 0,
                acidMmol: v.phAcidMmol,
                baseMmol: v.phBaseMmol,
                cuMmol: v.phCuMmol,
                br2Mmol: v.phBr2Mmol,
                agMmol: v.phAgMmol,
                dissolvedMmol: v.vesselDissolvedMmol,
                gasReaction: v.vesselGasReaction,
                reactionProgress: prog,
                solidReactedG: Math.max(0, startMass - curMass),
                solidType: v.vesselSolidType,
                liquidReaction: v.liquidReaction,
              });
            })()
          : null;
      // Giấy quỳ tím — Cách 1: màu quỳ theo pH vừa đo (azolitmin).
      // Kẹp nhúng mẩu quỳ đang cầm: loại quỳ đọc từ mẩu đang giữ.
      const litmusDipMeasurement =
        (isLitmusStripDip || isTongsLitmusStripDip) && phDipMeasurement
          ? litmusColorForPh(
              phDipMeasurement.ph,
              (heldStripArch === 'litmus-paper-strip-red' ||
              draggedArch === 'litmus-paper-strip-red'
                ? 'red'
                : 'blue') as LitmusKind,
              phDipMeasurement.bleaching,
            )
          : null;
      // Cách 2: nhỏ 1 giọt dung dịch từ pipette lên mẩu giấy — pH tính
      // từ dung dịch tinh khiết trong pipette (giấy vạn năng + quỳ tím
      // dùng chung phép đo này). TÁI SỬ DỤNG: pipette hút từ BÌNH thì
      // dùng số mol thực tế đã theo dõi (pipette*Mmol), không tính lại
      // từ nồng độ lọ gốc.
      const isLitmusStripDrop =
        slot === 'litmus-strip-drop' &&
        (targetArch === 'litmus-paper-strip-blue' ||
          targetArch === 'litmus-paper-strip-red');
      const phDropMeasurement =
        ((slot === 'ph-strip-drop' && targetArch === 'ph-paper-strip') ||
          isLitmusStripDrop) &&
        draggedArch === 'glass-dropper-pipette' &&
        targetInst &&
        (draggedInst.instanceState.liquidLevelMl ?? 0) > 0.5
          ? measurePipetteLiquid(
              draggedInst.instanceState.liquidSubstance ?? 'water',
              Math.max(0.5, draggedInst.instanceState.liquidLevelMl ?? 0),
              pipetteHasTrackedMoles(draggedInst.instanceState)
                ? {
                    acidMmol: draggedInst.instanceState.pipetteAcidMmol,
                    baseMmol: draggedInst.instanceState.pipetteBaseMmol,
                    cuMmol: draggedInst.instanceState.pipetteCuMmol,
                    br2Mmol: draggedInst.instanceState.pipetteBr2Mmol,
                    agMmol: draggedInst.instanceState.pipetteAgMmol,
                    dissolvedMmol:
                      draggedInst.instanceState.pipetteDissolvedMmol,
                  }
                : undefined,
            )
          : null;
      // Giấy quỳ tím — Cách 2: màu quỳ theo pH giọt dung dịch.
      const litmusDropMeasurement =
        isLitmusStripDrop && phDropMeasurement
          ? litmusColorForPh(
              phDropMeasurement.ph,
              (targetArch === 'litmus-paper-strip-red'
                ? 'red'
                : 'blue') as LitmusKind,
              phDropMeasurement.bleaching,
            )
          : null;

      const draftInstances = sceneInstancesRef.current.map((inst) => {
        // KẸP GẮP LẤY GIẤY RA KHỎI BÌNH (đợt sửa 2026-12-04 việc 3):
        // mẩu giấy đang nhúng được gắp ra, đặt phẳng lên bàn cạnh bình
        // (vẫn giữ màu đã đo, dùng tiếp được cho dung dịch khác).
        if (
          slot === 'tongs-grab-strip' &&
          tongsGrabStrip &&
          targetInst &&
          inst.instanceId === tongsGrabStrip.instanceId
        ) {
          const vPos = targetInst.transform.positionM;
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [
                Number((vPos[0] + 0.09).toFixed(3)),
                0,
                Number(vPos[2].toFixed(3)),
              ] as [number, number, number],
              rotationRad: [0, inst.transform.rotationRad[1] ?? 0, 0] as [
                number,
                number,
                number,
              ],
            },
            instanceState: { ...inst.instanceState },
          };
        }
        // Case A: Dispenser-Outlet Docking (giữ Bình cấp nước đứng yên, đặt dụng cụ hứng đúng dưới vòi và đẩy nhẹ bình cũ nếu trùng vị trí)
        if (
          slot === 'dispenser-outlet' &&
          dispenserPeer &&
          vesselPeer &&
          dispenserDockSpoutPos
        ) {
          if (inst.instanceId === dispenserPeer.instanceId) {
            const dispRotY = inst.transform.rotationRad[1] ?? 0;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM:
                  inst.instanceId === draggedInstanceId
                    ? finalPositionM
                    : inst.transform.positionM,
                rotationRad: [0, dispRotY, 0] as [number, number, number],
              },
              instanceState: {
                ...inst.instanceState,
                isValveOpen: false,
              },
            };
          }
          if (inst.instanceId === vesselPeer.instanceId) {
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: dispenserDockSpoutPos,
              },
              instanceState: {
                ...inst.instanceState,
                overflowingVolumeMl: 0,
                attachedToInstanceId: dispenserPeer.instanceId,
                attachmentSlot: 'dispenser-outlet' as const,
                attachedLocalOffset: null,
              },
            };
          }
          // Đẩy nhẹ bất kỳ vật chứa khác đang chiếm chỗ ngay dưới vòi sang bên cạnh để không chồng lên nhau
          if (
            inst.visible &&
            inst.instanceId !== dispenserPeer.instanceId &&
            inst.instanceId !== vesselPeer.instanceId &&
            inst.instanceState.attachmentSlot !== 'balance-pan' &&
            inst.instanceState.attachmentSlot !== 'inside-vessel'
          ) {
            const dxSpout = inst.transform.positionM[0] - dispenserDockSpoutPos[0];
            const dzSpout = inst.transform.positionM[2] - dispenserDockSpoutPos[2];
            if (Math.hypot(dxSpout, dzSpout) < 0.08) {
              const shiftDir = dispenserDockSpoutPos[0] >= 0.85 ? -0.13 : 0.13;
              const shiftedX = Number(
                Math.min(
                  1.14,
                  Math.max(-1.14, dispenserDockSpoutPos[0] + shiftDir),
                ).toFixed(3),
              );
              return {
                ...inst,
                transform: {
                  ...inst.transform,
                  positionM: [
                    shiftedX,
                    inst.transform.positionM[1],
                    inst.transform.positionM[2],
                  ] as [number, number, number],
                },
                instanceState: {
                  ...inst.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                  attachedLocalOffset: null,
                },
              };
            }
          }
        }

        const isIceTransferDock =
          draggedArch === 'ice-cubes-tray' &&
          slot === 'inside-vessel' &&
          Boolean(targetInstanceId);
        const trayAvailIceG = draggedInst.instanceState.iceMassG ?? 100;
        const iceTransferG =
          isIceTransferDock && trayAvailIceG > 0.5
            ? Math.min(trayAvailIceG, 100)
            : 0;

        const isPascalWeightDock =
          (slot === 'pascal-piston-1' || slot === 'pascal-piston-2') &&
          Boolean(targetInstanceId);

        if (inst.instanceId === draggedInstanceId) {
          const curBaseMl =
            inst.instanceState.baseLiquidLevelMl ??
            inst.instanceState.liquidLevelMl ??
            (draggedHoachatSpec?.state === 'liquid'
              ? draggedHoachatSpec.initialCapacity
              : draggedArch === 'beaker-bomex-100' ||
                  draggedArch === 'thermal-heating-vessel' ||
                  draggedArch === 'evaporating-porcelain-dish' ||
                  draggedArch === 'porcelain-dish'
                ? 0
                : 40);
          const nextLiquidMl =
            slot === 'pour-liquid'
              ? Math.max(0, curBaseMl - pourAmountMl)
              : slot === 'ph-strip-drop'
                ? Math.max(0, (inst.instanceState.liquidLevelMl ?? 0) - 1)
                : inst.instanceState.liquidLevelMl;

          // Tính tọa độ cục bộ tương đối so với vật chứa cha để vật thể bên trong di chuyển đồng bộ theo vật chứa
          let nextLocalOffset: [number, number, number] | null = null;
          if (
            slot === 'inside-vessel' &&
            targetInst &&
            !isIceTransferDock
          ) {
            const dx = finalPositionM[0] - targetInst.transform.positionM[0];
            const dy = finalPositionM[1] - targetInst.transform.positionM[1];
            const dz = finalPositionM[2] - targetInst.transform.positionM[2];
            const pRotY = targetInst.transform.rotationRad[1] ?? 0;
            const cosInv = Math.cos(-pRotY);
            const sinInv = Math.sin(-pRotY);
            const lx =
              draggedArch === 'bent-iron-rod'
                ? 0
                : Number((dx * cosInv - dz * sinInv).toFixed(4));
            const ly =
              draggedArch === 'bent-iron-rod'
                ? Number(Math.max(0.006, dy).toFixed(4))
                : Number(Math.max(0.008, dy).toFixed(4));
            const lz =
              draggedArch === 'bent-iron-rod'
                ? 0
                : Number((dx * sinInv + dz * cosInv).toFixed(4));
            nextLocalOffset = [lx, ly, lz];
          }

          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: finalPositionM,
              ...((slot === 'mic-stand-yoke' ||
                slot === 'dyn-stand-slot-0' ||
                slot === 'dyn-stand-slot-1' ||
                slot === 'dyn-stand-slot-2') &&
              targetInst
                ? {
                    rotationRad: [...targetInst.transform.rotationRad] as [
                      number,
                      number,
                      number,
                    ],
                  }
                : {}),
              // Đợt sửa 2026-12-04 việc 4: nhúng giấy — ghi góc nghiêng
              // vào state để lần render sau giấy vẫn chúc đầu vào dung
              // dịch (không bật phẳng lại khi F5 / tương tác khác).
              ...((slot === 'ph-strip-dip' || slot === 'litmus-strip-dip') &&
              dipTiltRadZ !== undefined
                ? {
                    rotationRad: [
                      0,
                      inst.transform.rotationRad[1] ?? 0,
                      dipTiltRadZ,
                    ] as [number, number, number],
                  }
                : {}),
              // Mẩu giấy đã nhúng mà kéo ra khỏi bình (thả lên bàn / chỗ
              // khác) thì nằm phẳng lại — không giữ góc nghiêng cũ.
              ...((draggedArch === 'ph-paper-strip' ||
                draggedArch === 'litmus-paper-strip-blue' ||
                draggedArch === 'litmus-paper-strip-red') &&
              slot !== 'ph-strip-dip' &&
              slot !== 'litmus-strip-dip'
                ? {
                    rotationRad: [
                      0,
                      inst.transform.rotationRad[1] ?? 0,
                      0,
                    ] as [number, number, number],
                  }
                : {}),
              ...(draggedArch === 'bent-iron-rod'
                ? {
                    rotationRad: [
                      0,
                      inst.transform.rotationRad[1] ?? 0,
                      0,
                    ] as [number, number, number],
                  }
                : {}),
              displayScale: [1, 1, 1] as [number, number, number],
            },
            instanceState: {
              ...inst.instanceState,
              temperatureC: measuredTempC,
              liquidLevelMl: nextLiquidMl,
              baseLiquidLevelMl:
                slot === 'pour-liquid' || slot === 'ph-strip-drop'
                  ? nextLiquidMl
                  : inst.instanceState.baseLiquidLevelMl,
              ...(isIceTransferDock
                ? {
                    iceMassG: Number(
                      Math.max(0, trayAvailIceG - iceTransferG).toFixed(1),
                    ),
                  }
                : {}),
              ...(isSpoonScoopDock && spoonTargetSolidSpec && spoonScoopTransferG > 0
                ? {
                    spoonSolidType: spoonTargetSolidSpec.id as 'zn' | 's' | 'caco3' | 'naoh',
                    spoonSolidMassG: Number(spoonScoopTransferG.toFixed(1)),
                  }
                : {}),
              ...(isSpoonDropDock
                ? {
                    spoonSolidType: 'none' as const,
                    spoonSolidMassG: 0,
                  }
                : {}),
              // Kẹp gắp — múc hạt kẽm từ lọ Zn: kẹp giữ hạt kẽm (5,0 g).
              ...(isTongsScoopDock && tongsScoopTransferG > 0
                ? {
                    tongsHeldKind: 'zinc' as const,
                    tongsHeldSolidMassG: Number(tongsScoopTransferG.toFixed(1)),
                  }
                : {}),
              // Kẹp gắp — thả hạt kẽm vào bình: kẹp nhả ra trống.
              ...(isTongsDropDock
                ? {
                    tongsHeldKind: 'none' as const,
                    tongsHeldSolidMassG: 0,
                  }
                : {}),
              // Kẹp gắp — gắp mẩu giấy trên bàn: kẹp giữ mẩu (mẩu thật
              // ẩn khỏi bàn, hiện ở đầu kẹp).
              ...(slot === 'tongs-grab-phstrip' && targetInst
                ? {
                    tongsHeldKind: 'ph-strip' as const,
                    tongsHeldInstanceId: targetInst.instanceId,
                  }
                : {}),
              // Kẹp gắp — thả mẩu giấy (nhúng vào bình / đặt xuống bàn):
              // kẹp nhả ra trống.
              ...(isTongsStripDip || isTongsStripPutdown
                ? {
                    tongsHeldKind: 'none' as const,
                    tongsHeldInstanceId: null,
                  }
                : {}),
              // Rót dung dịch ra khỏi bình: số mol trong bình nguồn giảm
              // theo tỉ lệ thể tích còn lại (để đo pH sau này vẫn đúng).
              // TÁI SỬ DỤNG: chất tan cũng vơi theo đúng tỉ lệ.
              ...(slot === 'pour-liquid' &&
              pourAmountMl > 0 &&
              curBaseMl > 0.5
                ? (() => {
                    const remainFrac = Math.max(
                      0,
                      (curBaseMl - pourAmountMl) / curBaseMl,
                    );
                    return {
                      phAcidMmol: Number(
                        (
                          (inst.instanceState.phAcidMmol ?? 0) * remainFrac
                        ).toFixed(3),
                      ),
                      phBaseMmol: Number(
                        (
                          (inst.instanceState.phBaseMmol ?? 0) * remainFrac
                        ).toFixed(3),
                      ),
                      phCuMmol: Number(
                        ((inst.instanceState.phCuMmol ?? 0) * remainFrac).toFixed(
                          3,
                        ),
                      ),
                      phBr2Mmol: Number(
                        ((inst.instanceState.phBr2Mmol ?? 0) * remainFrac).toFixed(
                          3,
                        ),
                      ),
                      phAgMmol: Number(
                        ((inst.instanceState.phAgMmol ?? 0) * remainFrac).toFixed(
                          3,
                        ),
                      ),
                      // HNO₃ riêng vơi theo đúng tỉ lệ (tách khỏi HCl).
                      phHno3Mmol: Number(
                        (
                          (inst.instanceState.phHno3Mmol ?? 0) * remainFrac
                        ).toFixed(3),
                      ),
                      vesselDissolvedMmol: scaleDissolvedMmol(
                        inst.instanceState.vesselDissolvedMmol,
                        remainFrac,
                      ),
                    };
                  })()
                : {}),
              // TÁI SỬ DỤNG: rót dung dịch ra khỏi pipette vào bình —
              // số mol thực tế trong pipette vơi theo tỉ lệ thể tích còn
              // lại (như bình nguồn ở trên, nhưng ở pipette*Mmol).
              ...(slot === 'pour-liquid' &&
              draggedArch === 'glass-dropper-pipette' &&
              pourAmountMl > 0 &&
              curBaseMl > 0.5
                ? (() => {
                    const remainFrac = Math.max(
                      0,
                      (curBaseMl - pourAmountMl) / curBaseMl,
                    );
                    const r3 = (v: number | undefined) =>
                      Number(((v ?? 0) * remainFrac).toFixed(3));
                    return {
                      pipetteAcidMmol: r3(inst.instanceState.pipetteAcidMmol),
                      pipetteBaseMmol: r3(inst.instanceState.pipetteBaseMmol),
                      pipetteCuMmol: r3(inst.instanceState.pipetteCuMmol),
                      pipetteBr2Mmol: r3(inst.instanceState.pipetteBr2Mmol),
                      pipetteAgMmol: r3(inst.instanceState.pipetteAgMmol),
                      pipetteHno3Mmol: r3(inst.instanceState.pipetteHno3Mmol),
                      pipetteDissolvedMmol: scaleDissolvedMmol(
                        inst.instanceState.pipetteDissolvedMmol,
                        remainFrac,
                      ),
                    };
                  })()
                : {}),
              // TÁI SỬ DỤNG: nhỏ 1 giọt từ pipette lên giấy — số mol
              // thực tế trong pipette cũng vơi 1 mL theo tỉ lệ.
              ...(slot === 'ph-strip-drop' &&
              pipetteHasTrackedMoles(inst.instanceState) &&
              (inst.instanceState.liquidLevelMl ?? 0) > 0.5
                ? (() => {
                    const curMl = inst.instanceState.liquidLevelMl ?? 0;
                    const remainFrac = Math.max(0, (curMl - 1) / curMl);
                    const r3 = (v: number | undefined) =>
                      Number(((v ?? 0) * remainFrac).toFixed(3));
                    return {
                      pipetteAcidMmol: r3(inst.instanceState.pipetteAcidMmol),
                      pipetteBaseMmol: r3(inst.instanceState.pipetteBaseMmol),
                      pipetteCuMmol: r3(inst.instanceState.pipetteCuMmol),
                      pipetteBr2Mmol: r3(inst.instanceState.pipetteBr2Mmol),
                      pipetteAgMmol: r3(inst.instanceState.pipetteAgMmol),
                      pipetteHno3Mmol: r3(inst.instanceState.pipetteHno3Mmol),
                      pipetteDissolvedMmol: scaleDissolvedMmol(
                        inst.instanceState.pipetteDissolvedMmol,
                        remainFrac,
                      ),
                    };
                  })()
                : {}),
              // TÁI SỬ DỤNG: bình rót cạn hẳn thì xóa danh tính dung dịch
              // (lần rót sau vào bình trống tính lại từ đầu).
              ...(slot === 'pour-liquid' && (nextLiquidMl ?? 0) <= 0.5
                ? { liquidSubstance: undefined }
                : {}),
              // Mẩu giấy vừa nhúng vào dung dịch: ghi kết quả đo pH (màu
              // loang trong 0,8 giây ở viewport).
              ...(phDipMeasurement && draggedArch === 'ph-paper-strip'
                ? {
                    phStripState: 'measured' as const,
                    phMeasuredPh: phDipMeasurement.ph,
                    phMeasuredColorHex: phDipMeasurement.colorHex,
                    phMeasuredAtSec: performance.now() * 0.001,
                    phBleaching: phDipMeasurement.bleaching,
                    phMeasuredSourceLabel: phDipMeasurement.sourceLabelVi,
                    phMeasuredExplanation: phDipMeasurement.explanation,
                  }
                : {}),
              // Mẩu quỳ vừa nhúng vào dung dịch: ghi kết quả đo quỳ tím
              // (màu loang trong 0,8 giây ở viewport).
              ...(litmusDipMeasurement && phDipMeasurement
                ? {
                    litmusStripState: 'measured' as const,
                    litmusMeasuredPh: phDipMeasurement.ph,
                    litmusMeasuredColorHex: litmusDipMeasurement.colorHex,
                    litmusMeasuredAtSec: performance.now() * 0.001,
                    litmusBleaching:
                      litmusDipMeasurement.state === 'bleached',
                    litmusMeasuredSourceLabel:
                      phDipMeasurement.sourceLabelVi,
                    litmusMeasuredExplanation: litmusDipMeasurement.labelVi,
                  }
                : {}),
              // If pouring liquid, transferring ice, spoon transfer, docking weight to Pascal press, or placing on side-shelf/bench, keep it unattached
              attachedToInstanceId:
                slot === 'pour-liquid' ||
                slot === 'tongs-grab-strip' ||
                slot === 'spoon-scoop' ||
                slot === 'spoon-drop' ||
                slot === 'tongs-grab-zinc' ||
                slot === 'tongs-drop-solid' ||
                slot === 'tongs-grab-phstrip' ||
                slot === 'tongs-drop-strip' ||
                slot === 'tongs-putdown-strip' ||
                slot === 'bench' ||
                slot === 'side-shelf' ||
                slot === 'wall-shelf' ||
                isIceTransferDock ||
                isPascalWeightDock
                  ? null
                  : targetInstanceId,
              attachmentSlot:
                slot === 'pour-liquid' ||
                slot === 'tongs-grab-strip' ||
                slot === 'spoon-scoop' ||
                slot === 'spoon-drop' ||
                slot === 'tongs-grab-zinc' ||
                slot === 'tongs-drop-solid' ||
                slot === 'tongs-grab-phstrip' ||
                slot === 'tongs-drop-strip' ||
                slot === 'tongs-putdown-strip' ||
                slot === 'side-shelf' ||
                slot === 'wall-shelf' ||
                isIceTransferDock ||
                isPascalWeightDock
                  ? 'bench'
                  : slot,
              attachedLocalOffset: nextLocalOffset,
            },
          };
        }

        // Nếu người dùng kéo Quả nặng chuẩn Pascal 100g (hoặc quả cân/vật mẫu) thả lên Pit-tông (1) hoặc Pit-tông (2) của Bình thông nhau Pascal
        if (isPascalWeightDock && inst.instanceId === targetInstanceId) {
          const curN1 = inst.instanceState.weightsPiston1 ?? 0;
          const curN2 = inst.instanceState.weightsPiston2 ?? 0;
          if (curN1 + curN2 < 8) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                weightsPiston1:
                  slot === 'pascal-piston-1' ? curN1 + 1 : curN1,
                weightsPiston2:
                  slot === 'pascal-piston-2' ? curN2 + 1 : curN2,
              },
            };
          }
        }

        // Nếu người dùng kéo Khay Nước Đá Viên (`ice-cubes-tray`) thả vào Bình thủy tinh chịu nhiệt / Cốc đựng -> Đổ đá viên vào bình!
        if (
          isIceTransferDock &&
          inst.instanceId === targetInstanceId &&
          iceTransferG > 0
        ) {
          const prevIceG = inst.instanceState.iceMassG ?? 0;
          const prevLiquidMl = inst.instanceState.liquidLevelMl ?? 0;
          const prevTempC = inst.instanceState.temperatureC ?? 25.0;
          const nextIceG = Number((prevIceG + iceTransferG).toFixed(1));
          const nextTempC =
            prevLiquidMl > 1 && Math.abs(prevTempC) > 0.5
              ? Number(
                  (prevTempC > 0
                    ? Math.max(4.0, prevTempC - 3.0)
                    : prevTempC
                  ).toFixed(1),
                )
              : -4.0;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              iceMassG: nextIceG,
              temperatureC: nextTempC,
              thermalPhase: (nextTempC < 0 ? 'subzero-ice' : 'melting-0c') as
                | 'subzero-ice'
                | 'melting-0c',
            },
          };
        }

        const instAsset = assetsMap.get(inst.assetId);
        const arch = instAsset?.geometry.proceduralArchetype;

        // Vật vừa được kéo rời khỏi móc lực kế STB (thả chỗ khác): trả lực
        // về 0. Reconcile ngay sau map này sẽ tính lại đúng nếu vẫn còn vật
        // khác đang móc, nên reset ở đây là an toàn.
        if (
          (arch === 'spring-dynamometer-stb-1n' ||
            arch === 'spring-dynamometer-stb-2-5n' ||
            arch === 'spring-dynamometer-stb-5n') &&
          draggedInst.instanceState.attachedToInstanceId ===
            inst.instanceId &&
          draggedInst.instanceState.attachmentSlot === 'dynamometer-hook' &&
          slot !== 'dynamometer-hook'
        ) {
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              dynStbHoldForce: false,
              dynStbTargetForceN: 0,
            },
          };
        }

        // Nếu người dùng kéo Đèn cồn (`alcohol-burner`) đặt vào dưới Bình thủy tinh chịu nhiệt / Cốc 250ml -> Tự động nâng Bình lên trên vòng đỡ của Đèn cồn (y = 0.118 m)!
        if (
          draggedArch === 'alcohol-burner' &&
          slot === 'under-tripod' &&
          inst.instanceId === targetInstanceId &&
          (arch === 'thermal-heating-vessel' ||
            arch === 'beaker-250' ||
            arch === 'beaker-bomex-100' ||
            arch === 'erlenmeyer-flask' ||
            arch === 'distillation-flask' ||
            arch === 'porcelain-dish' ||
            arch === 'evaporating-porcelain-dish')
        ) {
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [
                finalPositionM[0],
                0.118,
                finalPositionM[2],
              ] as [number, number, number],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId: draggedInstanceId,
              attachmentSlot: 'tripod-top' as const,
            },
          };
        }

        // Spoon scoops solid from open jar (kẹp gắp múc hạt kẽm cũng
        // trừ đúng 5,0 g như muỗng).
        if (
          (isSpoonScoopDock || isTongsScoopDock) &&
          inst.instanceId === targetInstanceId &&
          (spoonScoopTransferG > 0 || tongsScoopTransferG > 0)
        ) {
          const transferG = isSpoonScoopDock
            ? spoonScoopTransferG
            : tongsScoopTransferG;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              solidMassG: Number(Math.max(0, jarAvailSolidG - transferG).toFixed(1)),
            },
          };
        }

        // Spoon deposits solid into receiving vessel and checks for chemical reactions
        // (Zn/CaCO3 + HCl, Zn + CuSO4, Zn + Br2, Zn + S khi đun nóng).
        // Bình có thể chứa 2 chất rắn cùng lúc (ví dụ Zn + S để đun nóng).

        if (isSpoonDropDock && inst.instanceId === targetInstanceId) {
          if (targetArch === 'combustion-spoon') {
            const prevMass =
              inst.instanceState.spoonSolidType === spoonDropSolidType
                ? (inst.instanceState.spoonSolidMassG ?? 0)
                : 0;
            const nextMass = Number((prevMass + spoonDropMassG).toFixed(2));
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                spoonSolidType: spoonDropSolidType,
                spoonSolidMassG: nextMass,
              },
            };
          }
        }

        // Kẹp gắp thả hạt kẽm dùng chung khối này (chỉ mang Zn, 5,0 g).
        if (
          (isSpoonDropDock || isTongsDropDock) &&
          inst.instanceId === targetInstanceId
        ) {
          const dropSolidType: TubeSolidId = isSpoonDropDock
            ? spoonDropSolidType
            : 'zn';
          const dropMassG = isSpoonDropDock
            ? spoonDropMassG
            : tongsDropMassG;
          const dropLiquidMl = inst.instanceState.liquidLevelMl ?? 0;
          const dropSub = inst.instanceState.liquidSubstance;
          // TÁI SỬ DỤNG — viên NaOH rắn thả vào dung dịch HNO₃ (từ R13
          // vừa đủ) hoặc dung dịch FeCl₃ (từ R16): phản ứng lỏng–lỏng
          // tức thì (R20/R21), không qua phản ứng ống nghiệm. Viên
          // NaOH tan ngay (không nằm lại trong ngăn rắn); kết tủa
          // Fe(OH)₃ (nếu có) được công bố kèm khối lượng.
          if (
            dropSolidType === 'naoh' &&
            (dropSub === 'hno3' || dropSub === 'fecl3') &&
            dropLiquidMl > 0.5
          ) {
            const liqRx: LiquidReactionId =
              dropSub === 'hno3' ? 'hno3-naoh' : 'fecl3-naoh';
            const naohMmol = 25 * dropMassG;
            const postState = {
              ...inst.instanceState,
              phBaseMmol: Number(
                ((inst.instanceState.phBaseMmol ?? 0) + naohMmol).toFixed(3),
              ),
              liquidReaction: liqRx,
            };
            const published = publishLiquidReactionProducts(postState);
            const mergedNaohState = {
              ...inst.instanceState,
              phBaseMmol: postState.phBaseMmol,
              liquidReaction: liqRx,
              ...(published ?? {}),
            };
            const cascadePatch = applyAddedLiquidToVesselPatch(
              inst.instanceState,
              mergedNaohState,
              {
                srcSub: 'naoh',
                pourAmountMl: 0,
                pouredEq: {
                  acid: 0,
                  base: naohMmol,
                  cu: 0,
                  br2: 0,
                  ag: 0,
                  hno3: 0,
                },
                nextReaction: 'none',
                nextLiquidReaction: liqRx,
              },
            );
            return {
              ...inst,
              instanceState: {
                ...mergedNaohState,
                ...cascadePatch,
              },
            };
          }
          const prevSolidType = inst.instanceState.vesselSolidType ?? 'none';
          const prevSolidMass = inst.instanceState.vesselSolidMassG ?? 0;
          const prevSecondType = inst.instanceState.vesselSecondSolidType ?? 'none';
          const prevSecondMass = inst.instanceState.vesselSecondSolidMassG ?? 0;
          let nextSolidType = prevSolidType;
          let nextSolidMass = prevSolidMass;
          let nextSecondType = prevSecondType;
          let nextSecondMass = prevSecondMass;
          if (prevSolidType === 'none') {
            nextSolidType = dropSolidType;
            nextSolidMass = dropMassG;
          } else if (prevSolidType === dropSolidType) {
            nextSolidMass = Number((prevSolidMass + dropMassG).toFixed(1));
          } else if (prevSecondType === 'none') {
            nextSecondType = dropSolidType;
            nextSecondMass = dropMassG;
          } else if (prevSecondType === dropSolidType) {
            nextSecondMass = Number((prevSecondMass + dropMassG).toFixed(1));
          } else {
            nextSolidType = dropSolidType;
            nextSolidMass = dropMassG;
          }
          const curLiquidMl = inst.instanceState.liquidLevelMl ?? 0;
          const curSub = inst.instanceState.liquidSubstance;
          const nextReaction = computeVesselChemReaction(
            nextSolidType,
            nextSecondType,
            curSub,
            curLiquidMl,
            Boolean(inst.instanceState.vesselHeating),
            { h2so4Concentrated: Boolean(inst.instanceState.h2so4Concentrated) },
          );
          const mergedSolidState: SceneInstance['instanceState'] = {
            ...inst.instanceState,
            vesselSolidType: nextSolidType,
            vesselSolidMassG: nextSolidMass,
            vesselSecondSolidType: nextSecondType,
            vesselSecondSolidMassG: nextSecondMass,
            vesselGasReaction: nextReaction,
            ...(dropSolidType === 'naoh'
              ? {
                  phBaseMmol: Number(
                    (
                      (inst.instanceState.phBaseMmol ?? 0) +
                      25 * dropMassG
                    ).toFixed(3),
                  ),
                }
              : {}),
            vesselPrecipitate: precipitateForTubeReaction(
              nextReaction,
              inst.instanceState.vesselPrecipitate ?? 'none',
            ),
            reactionProgress: 0,
            ...(nextReaction !== 'none' &&
            nextReaction !== (inst.instanceState.vesselGasReaction ?? 'none')
              ? {
                  reactionProductsPublished: false,
                  vesselLastReactionId: undefined,
                  vesselLastReactionInputs: undefined,
                }
              : {}),
          };
          const cascadePatch = applyAddedSolidToVesselPatch(
            inst.instanceState,
            mergedSolidState,
            dropSolidType,
            dropMassG,
            nextReaction,
          );
          return {
            ...inst,
            instanceState: {
              ...mergedSolidState,
              ...cascadePatch,
            },
          };
        }

        // Kẹp gắp — mẩu giấy trên bàn: mẩu thật ẩn khỏi bàn (hiện ở đầu
        // kẹp, đồng bộ cùng 1 frame với kẹp khép nhánh).
        if (
          slot === 'tongs-grab-phstrip' &&
          inst.instanceId === targetInstanceId
        ) {
          return { ...inst, visible: false };
        }
        // Kẹp gắp — nhúng mẩu giấy đang cầm vào bình: mẩu hiện lại ở tư
        // thế nhúng (chúc đầu vào dung dịch) + ghi kết quả đo pH/quỳ
        // như nhúng tay (màu loang trong 0,8 giây ở viewport).
        if (
          isTongsStripDip &&
          heldStripInst &&
          inst.instanceId === heldStripInst.instanceId
        ) {
          const tx =
            targetInst?.transform.positionM[0] ?? finalPositionM[0];
          const tz =
            targetInst?.transform.positionM[2] ?? finalPositionM[2];
          const dstH = targetInst
            ? (assetsMap.get(targetInst.assetId)?.geometry.boundingBoxM
                .height ?? 0.09)
            : 0.09;
          return {
            ...inst,
            visible: true,
            transform: {
              ...inst.transform,
              positionM: [
                tx,
                Number((dstH + 0.012).toFixed(3)),
                tz,
              ] as [number, number, number],
              rotationRad: [
                0,
                inst.transform.rotationRad[1] ?? 0,
                dipTiltRadZ ?? 0,
              ] as [number, number, number],
            },
            instanceState: {
              ...inst.instanceState,
              ...(phDipMeasurement && heldStripArch === 'ph-paper-strip'
                ? {
                    phStripState: 'measured' as const,
                    phMeasuredPh: phDipMeasurement.ph,
                    phMeasuredColorHex: phDipMeasurement.colorHex,
                    phMeasuredAtSec: performance.now() * 0.001,
                    phBleaching: phDipMeasurement.bleaching,
                    phMeasuredSourceLabel: phDipMeasurement.sourceLabelVi,
                    phMeasuredExplanation: phDipMeasurement.explanation,
                  }
                : {}),
              ...(litmusDipMeasurement && phDipMeasurement
                ? {
                    litmusStripState: 'measured' as const,
                    litmusMeasuredPh: phDipMeasurement.ph,
                    litmusMeasuredColorHex: litmusDipMeasurement.colorHex,
                    litmusMeasuredAtSec: performance.now() * 0.001,
                    litmusBleaching:
                      litmusDipMeasurement.state === 'bleached',
                    litmusMeasuredSourceLabel:
                      phDipMeasurement.sourceLabelVi,
                    litmusMeasuredExplanation: litmusDipMeasurement.labelVi,
                  }
                : {}),
            },
          };
        }
        // Kẹp gắp — đặt mẩu giấy xuống bàn / mặt kính đồng hồ: mẩu hiện
        // lại tại vị trí kẹp, vẫn dùng được tiếp.
        if (
          isTongsStripPutdown &&
          heldStripInst &&
          inst.instanceId === heldStripInst.instanceId
        ) {
          return {
            ...inst,
            visible: true,
            transform: {
              ...inst.transform,
              positionM: [
                finalPositionM[0],
                0,
                finalPositionM[2],
              ] as [number, number, number],
              rotationRad: [
                0,
                inst.transform.rotationRad[1] ?? 0,
                0,
              ] as [number, number, number],
            },
          };
        }

        // Pouring target vessel receives liquid (updates its baseLiquidLevelMl and chemical substance + reaction)
        if (slot === 'pour-liquid' && inst.instanceId === targetInstanceId) {
          const nextMl = Number((targetCurBaseMl + pourAmountMl).toFixed(1));
          const srcSub = getSourceLiquidSubstanceForArch(
            draggedArch,
            draggedInst.instanceState.liquidSubstance,
          );
          // TÁI SỬ DỤNG: dung dịch hiệu dụng để giải phản ứng — dung
          // dịch đã hết acid/base tự do (chỉ còn muối tan) thì không
          // được giải thành trung hòa giả (xem effectiveLiquidForReaction).
          const srcSubForReaction = effectiveLiquidForReaction(
            srcSub,
            draggedInst.instanceState,
          );
          const isPouringAgNO3 =
            draggedArch === 'reagent-bottle-agno3-400' ||
            srcSubForReaction === 'agno3' ||
            srcSubForReaction === 'cu-no3-2' ||
            srcSubForReaction === 'fe-no3-2' ||
            srcSubForReaction === 'fe-no3-3';
          // Số mol đương lượng rót vào bình: lấy theo tỉ lệ từ số mol đã
          // theo dõi của bình nguồn (nếu có — hỗn hợp đã trung hòa một
          // phần), nếu không tính từ dung dịch tinh khiết của nguồn
          // (HCl 1 mmol/mL, H₂SO₄ 2 mmol/mL, NaOH 0,1 mmol/mL,
          // CuSO₄ 0,69 mmol/mL, Br₂ 0,21 mmol/mL, AgNO₃ 0,1 mmol/mL).
          // Nguồn là pipette thì số mol nằm ở pipette*Mmol (pipette hút
          // từ bình mang đúng số mol thực tế đã theo dõi).
          const isPipettePourSource =
            draggedArch === 'glass-dropper-pipette';
          const pipetteTrackedMoles =
            isPipettePourSource &&
            pipetteHasTrackedMoles(draggedInst.instanceState);
          const pipetteMoleTotal = pipetteTrackedMoles
            ? (draggedInst.instanceState.pipetteAcidMmol ?? 0) +
              (draggedInst.instanceState.pipetteBaseMmol ?? 0) +
              (draggedInst.instanceState.pipetteCuMmol ?? 0) +
              (draggedInst.instanceState.pipetteBr2Mmol ?? 0) +
              (draggedInst.instanceState.pipetteAgMmol ?? 0)
            : 0;
          const srcMoleTotal =
            (draggedInst.instanceState.phAcidMmol ?? 0) +
            (draggedInst.instanceState.phBaseMmol ?? 0) +
            (draggedInst.instanceState.phCuMmol ?? 0) +
            (draggedInst.instanceState.phBr2Mmol ?? 0) +
            (draggedInst.instanceState.phAgMmol ?? 0) +
            pipetteMoleTotal;
          const pourFrac =
            srcMoleTotal > 0 && sourceAvailMl > 0.5
              ? Math.min(1, pourAmountMl / sourceAvailMl)
              : 0;
          // Dung dịch tinh khiết từ lọ (không theo dõi): tính từ nồng độ
          // lọ. Nếu nguồn là HNO₃ thì toàn bộ acid là HNO₃.
          const fallbackEq = {
            ...pourEquivalents(srcSub, pourAmountMl),
            ag: srcSub === 'agno3' ? 0.1 * pourAmountMl : 0,
          };
          const pouredEq =
            srcMoleTotal > 0
              ? pipetteTrackedMoles
                ? {
                    acid:
                      (draggedInst.instanceState.pipetteAcidMmol ?? 0) *
                      pourFrac,
                    base:
                      (draggedInst.instanceState.pipetteBaseMmol ?? 0) *
                      pourFrac,
                    cu:
                      (draggedInst.instanceState.pipetteCuMmol ?? 0) *
                      pourFrac,
                    br2:
                      (draggedInst.instanceState.pipetteBr2Mmol ?? 0) *
                      pourFrac,
                    ag:
                      (draggedInst.instanceState.pipetteAgMmol ?? 0) *
                      pourFrac,
                    // HNO₃ riêng trong acid pipette mang theo (R13).
                    hno3:
                      (draggedInst.instanceState.pipetteHno3Mmol ?? 0) *
                      pourFrac,
                  }
                : {
                    acid:
                      (draggedInst.instanceState.phAcidMmol ?? 0) * pourFrac,
                    base:
                      (draggedInst.instanceState.phBaseMmol ?? 0) * pourFrac,
                    cu: (draggedInst.instanceState.phCuMmol ?? 0) * pourFrac,
                    br2:
                      (draggedInst.instanceState.phBr2Mmol ?? 0) * pourFrac,
                    ag: (draggedInst.instanceState.phAgMmol ?? 0) * pourFrac,
                    // HNO₃ riêng trong acid bình nguồn (R13).
                    hno3:
                      (draggedInst.instanceState.phHno3Mmol ?? 0) * pourFrac,
                  }
              : {
                  ...fallbackEq,
                  hno3: srcSub === 'hno3' ? fallbackEq.acid : 0,
                };
          // TÁI SỬ DỤNG: chất tan rót theo cùng tỉ lệ thể tích.
          const pouredDissolved =
            srcMoleTotal > 0
              ? scaleDissolvedMmol(
                  pipetteTrackedMoles
                    ? draggedInst.instanceState.pipetteDissolvedMmol
                    : draggedInst.instanceState.vesselDissolvedMmol,
                  pourFrac,
                )
              : {};
          const prevSubstance = inst.instanceState.liquidSubstance;
          const nextSubstance = isPouringAgNO3
            ? ('agno3' as const)
            : targetCurBaseMl <= 0.2 ||
                srcSub === 'cuso4' ||
                srcSub === 'br2' ||
                srcSub === 'hcl' ||
                srcSub === 'h2so4' ||
                srcSub === 'naoh'
              ? srcSub
              : inst.instanceState.liquidSubstance;
          const nextH2so4Conc =
            nextSubstance === 'h2so4'
              ? srcSub === 'h2so4'
                ? Boolean(draggedInst.instanceState.h2so4Concentrated)
                : Boolean(inst.instanceState.h2so4Concentrated)
              : false;
          const nextReaction = computeVesselChemReaction(
            inst.instanceState.vesselSolidType,
            inst.instanceState.vesselSecondSolidType,
            nextSubstance,
            nextMl,
            Boolean(inst.instanceState.vesselHeating),
            { h2so4Concentrated: nextH2so4Conc },
          );
          // Phản ứng lỏng – lỏng khi rót trộn 2 dung dịch (AgNO3+HCl → AgCl↓,
          // NaOH+HCl → trung hòa, NaOH+CuSO4 → Cu(OH)2↓). Chỉ xét khi bình
          // đã có sẵn dung dịch thuốc thử. Dùng dung dịch HIỆU DỤNG để
          // không giải nhầm dung dịch đã hết acid/base (chỉ còn muối).
          const prevSubForReaction = effectiveLiquidForReaction(
            prevSubstance,
            inst.instanceState,
          );
          const liqH2so4Conc =
            srcSubForReaction === 'h2so4'
              ? Boolean(draggedInst.instanceState.h2so4Concentrated)
              : prevSubForReaction === 'h2so4'
                ? Boolean(inst.instanceState.h2so4Concentrated)
                : false;
          const nextLiquidReaction =
            targetCurBaseMl > 0.2 && prevSubstance && prevSubstance !== 'water'
              ? resolveLiquidReaction(prevSubForReaction, srcSubForReaction, {
                  h2so4Concentrated: liqH2so4Conc,
                })
              : 'none';
          const nextPrecipitate =
            nextLiquidReaction !== 'none'
              ? LIQUID_REACTIONS[nextLiquidReaction].precipitate
              : precipitateForTubeReaction(
                  nextReaction,
                  inst.instanceState.vesselPrecipitate ?? 'none',
                );
          // Trạng thái bình sau khi rót (trước khi công bố sản phẩm
          // lỏng–lỏng) — để publishLiquidReactionProducts giải từ tổng
          // số mol đã theo dõi.
          const mergedState = {
            ...inst.instanceState,
            liquidLevelMl: nextMl,
            baseLiquidLevelMl: nextMl,
            liquidSubstance: nextSubstance,
            h2so4Concentrated: nextH2so4Conc,
            vesselGasReaction: nextReaction,
            // Cộng số mol đương lượng vừa rót vào (để đo pH sau này).
            phAcidMmol: Number(
              ((inst.instanceState.phAcidMmol ?? 0) + pouredEq.acid).toFixed(
                3,
              ),
            ),
            phBaseMmol: Number(
              ((inst.instanceState.phBaseMmol ?? 0) + pouredEq.base).toFixed(
                3,
              ),
            ),
            phCuMmol: Number(
              ((inst.instanceState.phCuMmol ?? 0) + pouredEq.cu).toFixed(3),
            ),
            phBr2Mmol: Number(
              ((inst.instanceState.phBr2Mmol ?? 0) + pouredEq.br2).toFixed(
                3,
              ),
            ),
            phAgMmol: Number(
              ((inst.instanceState.phAgMmol ?? 0) + pouredEq.ag).toFixed(3),
            ),
            // HNO₃ riêng cộng theo (tách khỏi HCl — lỗi biên R13).
            phHno3Mmol: Number(
              ((inst.instanceState.phHno3Mmol ?? 0) + pouredEq.hno3).toFixed(
                3,
              ),
            ),
            vesselDissolvedMmol: mergeDissolvedMmol(
              inst.instanceState.vesselDissolvedMmol,
              pouredDissolved,
            ),
            // Rót dung dịch NaOH tự điều chế (từ Na + H₂O) sang bình
            // khác thì nhãn nguồn đi theo (Q11).
            ...(srcSub === 'naoh' && draggedInst.instanceState.naohSourceLabelVi
              ? {
                  naohSourceLabelVi:
                    draggedInst.instanceState.naohSourceLabelVi,
                }
              : {}),
            reactionProgress:
              nextReaction !== 'none' &&
              inst.instanceState.vesselGasReaction !== nextReaction
                ? 0
                : (inst.instanceState.reactionProgress ?? 0),
            liquidReaction:
              nextLiquidReaction !== 'none'
                ? nextLiquidReaction
                : (inst.instanceState.liquidReaction ?? 'none'),
            vesselPrecipitate: nextPrecipitate,
            solutionReactionProgress: isPouringAgNO3
              ? inst.instanceState.solutionReactionProgress ?? 0
              : targetCurBaseMl <= 0.2
                ? 0
                : inst.instanceState.solutionReactionProgress,
            // TÁI SỬ DỤNG: phản ứng ống nghiệm mới bắt đầu thì lượng
            // chất GỐC đã lưu cho thẻ Kết Quả không còn đúng nữa — xóa
            // để thẻ suy lại từ trạng thái hiện tại.
            ...(nextReaction !== 'none' &&
            nextReaction !== (inst.instanceState.vesselGasReaction ?? 'none')
              ? {
                  reactionProductsPublished: false,
                  vesselLastReactionId: undefined,
                  vesselLastReactionInputs: undefined,
                }
              : {}),
          };
          // TÁI SỬ DỤNG — công bố sản phẩm lỏng–lỏng ngay khi rót trộn
          // (kết tủa + khối lượng, chất tan, số dư ph*Mmol) để lần
          // rót/hút/múc sau lấy đúng số mol thực tế.
          const published =
            nextLiquidReaction !== 'none'
              ? publishLiquidReactionProducts(mergedState)
              : null;
          const postPourMerged = {
            ...mergedState,
            ...(published ?? {}),
          };
          const cascadePatch = applyAddedLiquidToVesselPatch(
            inst.instanceState,
            postPourMerged,
            {
              srcSub: srcSub ?? 'water',
              pourAmountMl,
              pouredEq,
              pouredDissolved,
              h2so4Concentrated: liqH2so4Conc,
              nextReaction,
              nextLiquidReaction,
            },
          );
          return {
            ...inst,
            instanceState: {
              ...postPourMerged,
              ...cascadePatch,
            },
          };
        }

        // Giấy chỉ thị pH vạn năng — Cách 2: nhỏ 1 giọt dung dịch từ
        // pipette lên mẩu giấy (pipette đã trừ 1 mL ở nhánh dragged).
        if (
          slot === 'ph-strip-drop' &&
          inst.instanceId === targetInstanceId &&
          phDropMeasurement
        ) {
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              phStripState: 'measured' as const,
              phMeasuredPh: phDropMeasurement.ph,
              phMeasuredColorHex: phDropMeasurement.colorHex,
              phMeasuredAtSec: performance.now() * 0.001,
              phBleaching: phDropMeasurement.bleaching,
              phMeasuredSourceLabel: `Nhỏ 1 giọt ${phDropMeasurement.sourceLabelVi} từ pipette`,
              phMeasuredExplanation: phDropMeasurement.explanation,
            },
          };
        }

        // Giấy quỳ tím — Cách 2: nhỏ 1 giọt dung dịch từ pipette lên
        // mẩu quỳ (pipette đã trừ 1 mL ở nhánh dragged).
        if (
          slot === 'litmus-strip-drop' &&
          inst.instanceId === targetInstanceId &&
          phDropMeasurement &&
          litmusDropMeasurement
        ) {
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              litmusStripState: 'measured' as const,
              litmusMeasuredPh: phDropMeasurement.ph,
              litmusMeasuredColorHex: litmusDropMeasurement.colorHex,
              litmusMeasuredAtSec: performance.now() * 0.001,
              litmusBleaching: litmusDropMeasurement.state === 'bleached',
              litmusMeasuredSourceLabel: `Nhỏ 1 giọt ${phDropMeasurement.sourceLabelVi} từ pipette`,
              litmusMeasuredExplanation: litmusDropMeasurement.labelVi,
            },
          };
        }

        // Overflow Can activates transient spout stream ONLY while excess water (> 210.0 ml) is actively spilling
        if (
          arch === 'overflow-can' &&
          slot === 'inside-vessel' &&
          inst.instanceId === targetInstanceId &&
          draggedArch !== 'thermometer' &&
          draggedInst.instanceState.attachedToInstanceId !== targetInstanceId
        ) {
          const canCurLevelMl = inst.instanceState.liquidLevelMl ?? 210;
          const actualSpillMl = Math.max(
            0,
            Number((canCurLevelMl + specimenVolumeCm3 - 210).toFixed(1)),
          );
          if (actualSpillMl > 0.05) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                isValveOpen: true,
              },
            };
          }
        }

        // Beaker catches actual overflow water exceeding 210.0 ml when a specimen is newly dropped into Overflow Can
        if (
          arch === 'beaker-250' &&
          slot === 'inside-vessel' &&
          isOverflowCan &&
          targetInst &&
          draggedArch !== 'thermometer' &&
          draggedInst.instanceState.attachedToInstanceId !== targetInstanceId
        ) {
          const canCurLevelMl = targetInst.instanceState.liquidLevelMl ?? 210;
          const actualSpillMl = Math.max(
            0,
            Number((canCurLevelMl + specimenVolumeCm3 - 210).toFixed(1)),
          );
          const curBeakerBase =
            inst.instanceState.baseLiquidLevelMl ??
            inst.instanceState.liquidLevelMl ??
            40;
          const nextBeakerMl = Number(
            (curBeakerBase + actualSpillMl).toFixed(1),
          );
          // Automatically position beaker right under the overflow spout (+X side of overflow can) if it is on the bench
          const nextBeakerPos: [number, number, number] =
            inst.instanceState.attachmentSlot === 'balance-pan'
              ? inst.transform.positionM
              : [
                  Number(Math.min(1.15, targetInst.transform.positionM[0] + 0.122).toFixed(3)),
                  0,
                  Number(targetInst.transform.positionM[2].toFixed(3)),
                ];
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: nextBeakerPos,
            },
            instanceState: {
              ...inst.instanceState,
              baseLiquidLevelMl: nextBeakerMl,
              liquidLevelMl: nextBeakerMl,
            },
          };
        }

        // Vernier Caliper jaw measurement
        if (arch === 'vernier-caliper') {
          if (slot === 'caliper-jaws' && inst.instanceId === targetInstanceId) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                jawOpeningMm: specimenWidthMm,
              },
            };
          }
        }

        return inst;
      });

      const targetPascalPress =
        (slot === 'pascal-piston-1' || slot === 'pascal-piston-2') &&
        targetInstanceId
          ? sceneInstancesRef.current.find(
              (i) => i.instanceId === targetInstanceId,
            )
          : undefined;
      const canAbsorbIntoPascalPress =
        Boolean(targetPascalPress) &&
        ((targetPascalPress?.instanceState.weightsPiston1 ?? 0) +
          (targetPascalPress?.instanceState.weightsPiston2 ?? 0) <
          8) &&
        (draggedAsset?.geometry.proceduralArchetype === 'pascal-weight-100g' ||
          draggedAsset?.geometry.proceduralArchetype === 'calibration-weight');

      const filteredDraftInstances = canAbsorbIntoPascalPress
        ? draftInstances.filter((i) => i.instanceId !== draggedInstanceId)
        : draftInstances;

      const reconciledInstances =
        reconcileCumulativeLabMeasurements(filteredDraftInstances);

      if (canAbsorbIntoPascalPress && targetInstanceId) {
        setSelectedInstanceId(targetInstanceId);
      }

      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        instances: reconciledInstances,
      }));

      // Sync student data table & toast notifications with the reconciled cumulative values
      const activeBalance = reconciledInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'electronic-balance',
      );
      if (activeBalance) {
        const netMassG = Math.max(
          0,
          (activeBalance.instanceState.measuredMassG ?? 0) -
            (activeBalance.instanceState.tareOffsetG ?? 0),
        );
        if (netMassG > 0) {
          setMeasuredMassG(Number(netMassG.toFixed(2)));
        }
      }

      if (slot === 'balance-pan' && targetInstanceId) {
        const updatedBalance = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        const itemsOnPanCount = reconciledInstances.filter(
          (i) =>
            i.visible &&
            i.instanceState.attachedToInstanceId === targetInstanceId &&
            i.instanceState.attachmentSlot === 'balance-pan',
        ).length;
        const rawTotalG = updatedBalance?.instanceState.measuredMassG ?? singleItemMassG;
        const tareG = updatedBalance?.instanceState.tareOffsetG ?? 0;
        const netDisplayG = Math.max(0, rawTotalG - tareG);

        if (studentGuidedStepRef.current < 2) setStudentGuidedStep(2);
        labSoundEngine.play('scale-place', {
          value: netDisplayG,
          fillRatio: Math.min(1, netDisplayG / 500),
        });
        notify(
          itemsOnPanCount > 1
            ? `Đã đặt thêm "${draggedInst.customLabel || draggedAsset?.name.vi}" (+${singleItemMassG.toFixed(2)} g) lên Cân điện tử → Tổng ${itemsOnPanCount} vật: m = ${netDisplayG.toFixed(2)} g`
            : `Đã đặt "${draggedInst.customLabel || draggedAsset?.name.vi}" lên Cân điện tử: m = ${netDisplayG.toFixed(2)} g`,
          'success',
        );
      } else if (
        draggedInst.instanceState.attachmentSlot === 'balance-pan' &&
        slot !== 'balance-pan'
      ) {
        const prevBalanceId = draggedInst.instanceState.attachedToInstanceId;
        const updatedBalance = reconciledInstances.find(
          (i) => i.instanceId === prevBalanceId,
        );
        const remainingG = Math.max(
          0,
          (updatedBalance?.instanceState.measuredMassG ?? 0) -
            (updatedBalance?.instanceState.tareOffsetG ?? 0),
        );
        labSoundEngine.play('wood-place', { intensity: 0.85 });
        notify(
          `Đã lấy "${draggedInst.customLabel || draggedAsset?.name.vi}" (-${singleItemMassG.toFixed(2)} g) khỏi đĩa cân → Khối lượng còn lại trên cân: ${remainingG.toFixed(2)} g`,
          'info',
        );
      } else if (slot === 'dispenser-outlet' && dispenserPeer && vesselPeer) {
        labSoundEngine.play('glass-clink', { intensity: 0.7 });
        notify(
          `Đã đặt "${vesselPeer.customLabel || vesselPeerAsset?.name.vi}" đúng vị trí hứng vòi Bình cấp nước — Hãy chọn thể tích nước (ml) và nhấn OK để mở vòi rót.`,
          'info',
        );
      } else if (slot === 'spoon-scoop' && targetInstanceId) {
        if (isSpoonScoopDock && spoonTargetSolidSpec && spoonScoopTransferG > 0) {
          labSoundEngine.play('wood-place', { intensity: 0.7 });
          notify(
            `🥄 Đã múc ${spoonScoopTransferG.toFixed(1)} g ${spoonTargetSolidSpec.nameVi} (${spoonTargetSolidSpec.formula}) lên muỗng! Kéo muỗng đến cốc hoặc đĩa để đổ vào.`,
            'success',
          );
        } else {
          labSoundEngine.play('glass-clink', { intensity: 0.7 });
          notify(
            targetInst && !targetInst.instanceState.capOpen
              ? '🔒 Nắp lọ đang đóng! Hãy nhấp chuột vào nắp lọ trước rồi mới dùng muỗng múc.'
              : 'Lọ hóa chất rắn đã hết.',
            'warning',
          );
        }
      } else if (slot === 'spoon-drop' && targetInstanceId) {
        if (isSpoonDropDock) {
          if (targetArch === 'combustion-spoon') {
            const sInfo = solidSpecFor(spoonDropSolidType);
            labSoundEngine.play('wood-place', { intensity: 0.78 });
            notify(
              `🔥 Đã đổ ${spoonDropMassG < 1 ? spoonDropMassG.toFixed(2) : spoonDropMassG.toFixed(1)} g ${sInfo?.nameVi ?? spoonDropSolidType} lên Muỗng đốt (thìa sắt)!`,
              'success',
            );
          } else {
            const updatedTarget = reconciledInstances.find(
              (i) => i.instanceId === targetInstanceId,
            );
            const solidSpec =
              HOACHAT_BY_ID[spoonDropSolidType as HoachatChemicalId] ??
              solidSpecFor(spoonDropSolidType);
            const rx = updatedTarget?.instanceState.vesselGasReaction ?? 'none';
          labSoundEngine.play('glass-clink', { intensity: 0.8 });
          if (rx === 'zn-hcl') {
            notify(
              `⚗️ Phản ứng: Zn + 2HCl → ZnCl₂ + H₂↑ — Quan sát bọt khí hydrogen (H₂) sủi mạnh trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'zn-h2so4') {
            notify(
              `⚗️ Phản ứng: Zn + H₂SO₄ → ZnSO₄ + H₂↑ — Quan sát bọt khí hydrogen (H₂) sủi mạnh trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'caco3-hcl') {
            notify(
              `⚗️ Phản ứng: CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O — Quan sát bọt khí CO₂ sủi mạnh trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'caco3-h2so4') {
            notify(
              `⚗️ Phản ứng: CaCO₃ + H₂SO₄ → CaSO₄ + H₂O + CO₂↑ — Quan sát CaCO₃ tan dần và bọt khí CO₂ sủi lên trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'zn-cuso4') {
            notify(
              `⚗️ Phản ứng: Zn + CuSO₄ → ZnSO₄ + Cu↓ — Đồng (Cu) màu đỏ bám xuống đáy và dung dịch nhạt màu xanh!`,
              'success',
            );
          } else if (rx === 'zn-br2') {
            notify(
              `⚗️ Phản ứng: Zn + Br₂ → ZnBr₂ — Kẽm tan dần, dung dịch bromine vàng cam nhạt dần rồi mất màu!`,
              'success',
            );
          } else if (rx === 'zn-s-heated') {
            notify(
              `⚗️ Phản ứng: Zn + S —(t°)→ ZnS — Hỗn hợp bùng cháy sáng chói, để lại chất rắn trắng xám ZnS!`,
              'success',
            );
          } else if (rx === 'naoh-water') {
            notify(
              `⚗️ Phản ứng: NaOH tan trong nước — Viên NaOH tan nhanh, dung dịch trong suốt, nhiệt độ tăng mạnh lên ~40 °C!`,
              'success',
            );
          } else if (rx === 'naoh-cuso4') {
            notify(
              `⚗️ Phản ứng: 2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄ — Kết tủa keo xanh lam Cu(OH)₂ xuất hiện ngay và lắng xuống đáy trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'naoh-hcl') {
            notify(
              `⚗️ Phản ứng: NaOH + HCl → NaCl + H₂O — Trung hòa acid, viên NaOH tan nhanh, nhiệt độ tăng lên ~38 °C!`,
              'success',
            );
          } else if (rx === 'naoh-h2so4') {
            notify(
              `⚗️ Phản ứng: 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O — Trung hòa acid, viên NaOH tan nhanh, nhiệt độ tăng lên ~38 °C!`,
              'success',
            );
          } else if (rx === 'naoh-br2') {
            notify(
              `⚗️ Phản ứng: 2NaOH + Br₂ → NaBr + NaBrO + H₂O — Dung dịch bromine vàng cam nhạt dần rồi mất màu hoàn toàn!`,
              'success',
            );
          } else if (rx === 'naoh-agno3') {
            notify(
              `⚗️ Phản ứng: 2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O — Kết tủa nâu đen Ag₂O xuất hiện ngay (AgOH không bền, không phải kết tủa trắng)! Viên NaOH tan, nhiệt độ tăng lên ~40 °C!`,
              'success',
            );
          } else if (rx !== 'none') {
            const spec = TUBE_REACTIONS[rx];
            notify(`⚗️ Phản ứng: ${spec.equation} — ${spec.observations[0]}`, 'success');
            if (spec.toxicGas) {
              showGasWarning(
                spec.toxicGas === 'SO2'
                  ? 'Khí SO₂ mùi hắc rất độc — tránh hít phải, mở cửa thông gió.'
                  : 'Khí NO₂ màu nâu đỏ rất độc — tránh hít phải, mở cửa thông gió.',
              );
            }
          } else {
            const noRx = resolveTubeReaction(
              updatedTarget?.instanceState.vesselSolidType ?? 'none',
              updatedTarget?.instanceState.vesselSecondSolidType ?? 'none',
              updatedTarget?.instanceState.liquidSubstance,
              updatedTarget?.instanceState.liquidLevelMl ?? 0,
              Boolean(updatedTarget?.instanceState.vesselHeating),
              { h2so4Concentrated: Boolean(updatedTarget?.instanceState.h2so4Concentrated) },
            ).noReaction;
            if (noRx && ((updatedTarget?.instanceState.liquidLevelMl ?? 0) > 0.3 || noRx.note)) {
              notify(
                `${NO_REACTION_MESSAGE}${noRx.note ? ` ${noRx.note}` : ''}`,
                'warning',
              );
            } else {
              notify(
                `🧪 Đã cho ${spoonDropMassG < 1 ? spoonDropMassG.toFixed(2) : spoonDropMassG.toFixed(1)} g ${solidSpec?.nameVi ?? spoonDropSolidType} vào ${targetAsset?.name.vi}.`,
                'success',
              );
            }
          }
          }
        }
      } else if (slot === 'tongs-grab-zinc' && isTongsScoopDock) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🔧 Kẹp đã gắp 1 hạt kẽm (5,0 g) từ lọ Zn — kéo kẹp tới cốc/ống nghiệm có acid để thả vào.`,
          'success',
        );
      } else if (slot === 'tongs-drop-solid' && targetInstanceId) {
        if (isTongsDropDock) {
          const updatedTarget = reconciledInstances.find(
            (i) => i.instanceId === targetInstanceId,
          );
          const rx = updatedTarget?.instanceState.vesselGasReaction ?? 'none';
          labSoundEngine.play('glass-clink', { intensity: 0.8 });
          if (rx === 'zn-hcl') {
            notify(
              `⚗️ Phản ứng: Zn + 2HCl → ZnCl₂ + H₂↑ — Quan sát bọt khí hydrogen (H₂) sủi mạnh trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'zn-h2so4') {
            notify(
              `⚗️ Phản ứng: Zn + H₂SO₄ → ZnSO₄ + H₂↑ — Quan sát bọt khí hydrogen (H₂) sủi mạnh trong ${targetAsset?.name.vi}!`,
              'success',
            );
          } else if (rx === 'zn-cuso4') {
            notify(
              `⚗️ Phản ứng: Zn + CuSO₄ → ZnSO₄ + Cu↓ — Đồng (Cu) màu đỏ bám xuống đáy và dung dịch nhạt màu xanh!`,
              'success',
            );
          } else if (rx === 'zn-br2') {
            notify(
              `⚗️ Phản ứng: Zn + Br₂ → ZnBr₂ — Kẽm tan dần, dung dịch bromine vàng cam nhạt dần rồi mất màu!`,
              'success',
            );
          } else {
            notify(
              `🧪 Đã cho ${tongsDropMassG.toFixed(1)} g Kẽm (Zn) vào ${targetAsset?.name.vi}.`,
              'success',
            );
          }
        }
      } else if (slot === 'tongs-grab-phstrip') {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🔧 Kẹp đã gắp mẩu giấy lên — kéo kẹp tới bình có dung dịch để nhúng đo pH, hoặc đặt xuống bàn.`,
          'success',
        );
      } else if (
        slot === 'tongs-drop-strip' &&
        phDipMeasurement &&
        litmusDipMeasurement
      ) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🧪 Mẩu quỳ đã nhúng vào ${targetAsset?.name.vi} — ${litmusDipMeasurement.labelVi} (${phDipMeasurement.phLabel}).`,
          'success',
        );
      } else if (slot === 'tongs-drop-strip' && phDipMeasurement) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🧪 Mẩu giấy pH đã nhúng vào ${targetAsset?.name.vi} — ${phDipMeasurement.phLabel} (${phDipMeasurement.envLabelVi}). Bấm "So màu với bảng pH" để khoanh sáng ô pH đúng.`,
          'success',
        );
      } else if (slot === 'tongs-drop-strip') {
        labSoundEngine.play('glass-clink', { intensity: 0.7 });
        notify(
          `⚠️ ${targetAsset?.name.vi ?? 'Bình'} chưa có dung dịch để đo — rót dung dịch vào bình trước rồi mới nhúng giấy.`,
          'warning',
        );
      } else if (slot === 'tongs-putdown-strip') {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🔧 Đã đặt mẩu giấy xuống — mẩu giấy vẫn dùng được tiếp, thử dung dịch khác được.`,
          'success',
        );
      } else if (slot === 'ph-strip-dip' && phDipMeasurement) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🧪 Mẩu giấy pH đã nhúng vào ${targetAsset?.name.vi} — ${phDipMeasurement.phLabel} (${phDipMeasurement.envLabelVi}). Bấm "So màu với bảng pH" để khoanh sáng ô pH đúng.`,
          'success',
        );
      } else if (slot === 'ph-strip-dip') {
        labSoundEngine.play('glass-clink', { intensity: 0.7 });
        notify(
          `⚠️ ${targetAsset?.name.vi ?? 'Bình'} chưa có dung dịch để đo — rót dung dịch vào bình trước rồi mới nhúng giấy.`,
          'warning',
        );
      } else if (slot === 'litmus-strip-dip' && phDipMeasurement && litmusDipMeasurement) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🧪 Mẩu quỳ đã nhúng vào ${targetAsset?.name.vi} — ${litmusDipMeasurement.labelVi} (${phDipMeasurement.phLabel}).`,
          'success',
        );
      } else if (slot === 'litmus-strip-dip') {
        labSoundEngine.play('glass-clink', { intensity: 0.7 });
        notify(
          `⚠️ ${targetAsset?.name.vi ?? 'Bình'} chưa có dung dịch để thử — rót dung dịch vào bình trước rồi mới nhúng quỳ.`,
          'warning',
        );
      } else if (slot === 'tongs-grab-strip' && tongsGrabStrip) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `🔧 Đã gắp mẩu giấy ra khỏi ${targetAsset?.name.vi ?? 'bình'} — giấy vẫn dùng được tiếp, thử dung dịch khác được.`,
          'success',
        );
      } else if (slot === 'ph-strip-drop' && phDropMeasurement) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `💧 Đã nhỏ 1 giọt ${phDropMeasurement.sourceLabelVi} lên mẩu giấy pH — ${phDropMeasurement.phLabel} (${phDropMeasurement.envLabelVi}). Bấm "So màu với bảng pH" để khoanh sáng ô pH đúng.`,
          'success',
        );
      } else if (slot === 'litmus-strip-drop' && phDropMeasurement && litmusDropMeasurement) {
        labSoundEngine.play('dock-hover-snap', 0.9);
        notify(
          `💧 Đã nhỏ 1 giọt ${phDropMeasurement.sourceLabelVi} lên mẩu quỳ — ${litmusDropMeasurement.labelVi} (${phDropMeasurement.phLabel}).`,
          'success',
        );
      } else if (slot === 'pour-liquid') {
        if (isSourceCapLocked) {
          labSoundEngine.play('glass-clink', { intensity: 0.7 });
          notify(
            `🔒 Nắp lọ "${draggedAsset?.name.vi}" đang đóng — Nhấp chuột trực tiếp vào nắp lọ để mở trước khi rót!`,
            'warning',
          );
        } else if (pourAmountMl > 0) {
          const updatedTarget = reconciledInstances.find(
            (i) => i.instanceId === targetInstanceId,
          );
          const newTargetMl =
            updatedTarget?.instanceState.liquidLevelMl ??
            targetCurBaseMl + pourAmountMl;
          if (targetArch === 'graduated-cylinder') {
            setInitialVolumeCm3(Number(newTargetMl.toFixed(1)));
          }
          const capVal =
            targetArch === 'overflow-can'
              ? 210
              : targetAsset?.scientificProperties.capacity?.value ?? 100;
          labSoundEngine.play('water-pour', {
            fillRatio: Math.min(1, newTargetMl / Math.max(10, capVal)),
            intensity: 1,
          });
          const rx = updatedTarget?.instanceState.vesselGasReaction ?? 'none';
          const liqRx = updatedTarget?.instanceState.liquidReaction ?? 'none';
          if (rx === 'zn-hcl') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL HCl vào Zn → Sủi bọt khí H₂↑ (Zn + 2HCl → ZnCl₂ + H₂↑)!`,
              'success',
            );
          } else if (rx === 'zn-h2so4') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL H₂SO₄ vào Zn → Sủi bọt khí H₂↑ (Zn + H₂SO₄ → ZnSO₄ + H₂↑)!`,
              'success',
            );
          } else if (rx === 'caco3-hcl') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL HCl vào CaCO₃ → Sủi bọt khí CO₂↑ (CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O)!`,
              'success',
            );
          } else if (rx === 'caco3-h2so4') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL H₂SO₄ vào CaCO₃ → CaCO₃ tan dần + sủi bọt khí CO₂↑ (CaCO₃ + H₂SO₄ → CaSO₄ + H₂O + CO₂↑)!`,
              'success',
            );
          } else if (rx === 'zn-cuso4') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL CuSO₄ vào Zn → Kết tủa Cu↓ màu đỏ & nhạt màu xanh!`,
              'success',
            );
          } else if (rx === 'zn-br2') {
            notify(
              `⚗️ Rót +${pourAmountMl.toFixed(1)} mL Br₂ vào Zn → Kẽm tan dần, dung dịch vàng cam nhạt dần rồi mất màu!`,
              'success',
            );
          } else if (rx !== 'none') {
            const spec = TUBE_REACTIONS[rx];
            notify(`⚗️ Phản ứng: ${spec.equation} — ${spec.observations[0]}`, 'success');
            if (spec.toxicGas) {
              showGasWarning(
                spec.toxicGas === 'SO2'
                  ? 'Khí SO₂ mùi hắc rất độc — tránh hít phải, mở cửa thông gió.'
                  : 'Khí NO₂ màu nâu đỏ rất độc — tránh hít phải, mở cửa thông gió.',
              );
            }
          } else if (liqRx !== 'none') {
            const spec = LIQUID_REACTIONS[liqRx];
            notify(`⚗️ Phản ứng: ${spec.equation} — ${spec.observations[0]}`, 'success');
          } else {
            const noRx = resolveTubeReaction(
              updatedTarget?.instanceState.vesselSolidType ?? 'none',
              updatedTarget?.instanceState.vesselSecondSolidType ?? 'none',
              updatedTarget?.instanceState.liquidSubstance,
              updatedTarget?.instanceState.liquidLevelMl ?? 0,
              Boolean(updatedTarget?.instanceState.vesselHeating),
              { h2so4Concentrated: Boolean(updatedTarget?.instanceState.h2so4Concentrated) },
            ).noReaction;
            if (noRx) {
              notify(
                `${NO_REACTION_MESSAGE}${noRx.note ? ` ${noRx.note}` : ''}`,
                'warning',
              );
            } else {
              notify(
                `Đã nghiêng rót +${pourAmountMl.toFixed(1)} ml dung dịch từ ${draggedAsset?.name.vi} sang ${targetAsset?.name.vi} (Mực chất lỏng: ${newTargetMl.toFixed(1)} ml).`,
                'success',
              );
            }
          }
        } else {
          labSoundEngine.play('glass-clink', { intensity: 0.7 });
          notify(
            `${targetAsset?.name.vi} đã đầy hoặc bình nguồn đã hết chất lỏng.`,
            'warning',
          );
        }
      } else if (slot === 'inside-vessel') {
        if (draggedArch === 'ice-cubes-tray') {
          const trayHadIce = (draggedInst.instanceState.iceMassG ?? 100) > 0.5;
          if (trayHadIce) {
            const updatedVessel = reconciledInstances.find(
              (i) => i.instanceId === targetInstanceId,
            );
            const totalIceG = updatedVessel?.instanceState.iceMassG ?? 100;
            labSoundEngine.play('dock-hover-snap', 0.95);
            notify(
              `🧊 Đã cho Nước đá viên (-4.0 °C) vào ${targetAsset?.name.vi ?? 'Bình thủy tinh chịu nhiệt'} (Đá trong bình: ${totalIceG.toFixed(0)} g)! Đặt bình lên Đèn cồn đang cháy (100 °C) để quan sát đá tan từ từ và nước sôi lên.`,
              'success',
            );
          } else {
            labSoundEngine.play('glass-clink', { intensity: 0.7 });
            notify(
              'Khay nước đá đã hết (0g)! Chọn khay đá và bấm "❄️ Lấy đầy 100g đá" để tiếp tục cho đá vào bình.',
              'warning',
            );
          }
        } else if (draggedArch === 'thermometer') {
          labSoundEngine.play('probe-measure', {
            value: measuredTempC ?? 25,
          });
          notify(
            `Nhiệt kế rượu đo nhiệt độ tại ${targetAsset?.name.vi}: T = ${(measuredTempC ?? 25).toFixed(1)} °C`,
            'success',
          );
        } else {
          const updatedVessel = reconciledInstances.find(
            (i) => i.instanceId === targetInstanceId,
          );
          const nextV2 =
            updatedVessel?.instanceState.liquidLevelMl ??
            initialVolumeCm3Ref.current + specimenVolumeCm3;
          const baseV1 =
            updatedVessel?.instanceState.baseLiquidLevelMl ??
            initialVolumeCm3Ref.current;
          setFinalVolumeCm3(Number(nextV2.toFixed(1)));
          if (studentGuidedStepRef.current < 3) setStudentGuidedStep(3);
          const isOverflowCan =
            targetAsset?.geometry.proceduralArchetype === 'overflow-can';
          if (isOverflowCan && targetInstanceId) {
            window.setTimeout(() => {
              setScene((prev) => ({
                ...prev,
                instances: prev.instances.map((item) =>
                  item.instanceId === targetInstanceId
                    ? {
                        ...item,
                        instanceState: {
                          ...item.instanceState,
                          isValveOpen: false,
                        },
                      }
                    : item,
                ),
              }));
            }, 1350);
          }
          labSoundEngine.play(
            isOverflowCan ? 'water-overflow' : 'water-splash',
            {
              fillRatio: Math.min(1, nextV2 / 100),
              intensity: 1,
            },
          );
          notify(
            isOverflowCan
              ? `Đã thả ngập vật vào Bình tràn: ${specimenVolumeCm3.toFixed(1)} ml nước tràn qua vòi chảy sang Cốc thủy tinh!`
              : `Đã nhúng ngập vật rắn: Mực nước dâng lên V₂ = ${nextV2.toFixed(1)} cm³ (Tổng ΔV = +${(nextV2 - baseV1).toFixed(1)} cm³)`,
            'success',
          );
        }
      } else if (slot === 'dynamometer-hook') {
        const updatedDyn = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        const isStbDyn =
          targetArch === 'spring-dynamometer-stb-1n' ||
          targetArch === 'spring-dynamometer-stb-2-5n' ||
          targetArch === 'spring-dynamometer-stb-5n';
        if (isStbDyn) {
          const totalForceN =
            updatedDyn?.instanceState.dynStbTargetForceN ?? 0;
          labSoundEngine.play('spring-stretch', { value: totalForceN });
          notify(
            `Đã móc vật vào Lực kế STB: tổng trọng lượng P = ${totalForceN.toFixed(2)} N (g = 9,81 m/s²) — bấm "Phóng to xem số" để đọc thang chia.`,
            'success',
          );
        } else {
          const totalForceN = updatedDyn?.instanceState.springExtensionN ?? 0;
          labSoundEngine.play('spring-stretch', { value: totalForceN });
          notify(
            `Đã treo vật vào Lực kế lò xo: Tổng trọng lượng P = ${totalForceN.toFixed(2)} N`,
            'success',
          );
        }
      } else if (slot === 'pascal-piston-1' || slot === 'pascal-piston-2') {
        const updatedPress = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        const m = computePascalSimulationMetrics(
          updatedPress?.instanceState.weightsPiston1 ?? 0,
          updatedPress?.instanceState.weightsPiston2 ?? 0,
        );
        labSoundEngine.play('dock-hover-snap', { intensity: 0.9 });
        notify(
          `⚖️ Đã đặt Quả nặng 100g (1.0N) lên ${
            slot === 'pascal-piston-1'
              ? 'Đĩa Pit-tông (1) nhánh lớn S₁ = 20 cm²'
              : 'Đĩa Pit-tông (2) nhánh nhỏ S₂ = 10 cm²'
          }: n₁=${m.n1} (${m.p1NCm2.toFixed(2)} N/cm²) | n₂=${m.n2} (${m.p2NCm2.toFixed(2)} N/cm²) · ${
            m.isBalanced
              ? '✓ CÂN BẰNG THỦY TĨNH (p₁ = p₂, Δh₁ = Δh₂ = 0 cm)'
              : `Δh₁ = ${m.deltaH1Cm > 0 ? '+' : ''}${m.deltaH1Cm.toFixed(1)} cm, Δh₂ = ${m.deltaH2Cm > 0 ? '+' : ''}${m.deltaH2Cm.toFixed(1)} cm`
          }`,
          m.isBalanced ? 'success' : 'info',
        );
      } else if (slot === 'caliper-jaws') {
        labSoundEngine.play('caliper-slide', { value: specimenWidthMm });
        notify(
          `Thước cặp đo kích thước ngoài của mẫu vật: d = ${specimenWidthMm.toFixed(1)} mm`,
          'success',
        );
      } else if (slot === 'mic-stand-yoke') {
        labSoundEngine.play('dock-hover-snap', { intensity: 0.95 });
        notify(
          '🎙️ Đã gắn Micro thu âm hít khớp vào ngàm chữ U trên đỉnh Giá đỡ micro!',
          'success',
        );
      } else if (
        slot === 'dyn-stand-slot-0' ||
        slot === 'dyn-stand-slot-1' ||
        slot === 'dyn-stand-slot-2'
      ) {
        const sIdx = (parseDynStandSlotIndex(slot) ?? 0) + 1;
        labSoundEngine.play('spring-stretch', { intensity: 0.72 });
        notify(
          `⚖️ Đã treo ${draggedAsset?.name.vi ?? 'Lực kế lò xo'} lên Móc số ${sIdx} của Giá đỡ lực kế — Kéo móc Inox dưới để đo lực!`,
          'success',
        );
      } else if (slot === 'roberval-pan-left' || slot === 'roberval-pan-right') {
        labSoundEngine.play('dock-hover-snap', { intensity: 0.9 });
        notify(
          `⚖️ Đã đặt ${draggedAsset?.name.vi ?? 'vật mẫu'} lên Đĩa ${
            slot === 'roberval-pan-left' ? 'TRÁI' : 'PHẢI'
          } của Cân Roberval (200g)!`,
          'success',
        );
      } else {
        labSoundEngine.play(
          draggedAsset?.materialCategory === 'borosilicate-glass'
            ? 'glass-clink'
            : 'wood-place',
          { intensity: 0.75 },
        );
      }
    },
    [assetsMap, reconcileCumulativeLabMeasurements, notify],
  );

  // Quick helper: automatically place specimen onto Electronic Balance pan (respects 360° balance rotation)
  const handleQuickWeighSpecimen = useCallback(() => {
    const currentInstances = sceneInstancesRef.current;
    const specimen = currentInstances.find((i) => {
      const a = assetsMap.get(i.assetId);
      return (
        a?.geometry.proceduralArchetype === 'solid-cylinder' ||
        a?.geometry.proceduralArchetype === 'solid-block' ||
        a?.geometry.proceduralArchetype === 'solid-sphere'
      );
    });
    const balance = currentInstances.find(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
        'electronic-balance',
    );
    if (!specimen || !balance) return;

    const rotY = balance.transform.rotationRad[1] ?? 0;
    const targetPos: [number, number, number] = [
      Number((balance.transform.positionM[0] - Math.sin(rotY) * 0.02).toFixed(3)),
      0.068,
      Number((balance.transform.positionM[2] - Math.cos(rotY) * 0.02).toFixed(3)),
    ];
    setSelectedInstanceId(specimen.instanceId);
    handlePhysicalDockInteraction(
      specimen.instanceId,
      balance.instanceId,
      'balance-pan',
      targetPos,
    );
  }, [assetsMap, handlePhysicalDockInteraction]);

  // Quick helper: automatically submerge specimen into the 100 ml Graduated Cylinder
  const handleQuickSubmergeSpecimen = useCallback(() => {
    const currentInstances = sceneInstancesRef.current;
    const specimen = currentInstances.find((i) => {
      const a = assetsMap.get(i.assetId);
      return (
        a?.geometry.proceduralArchetype === 'solid-cylinder' ||
        a?.geometry.proceduralArchetype === 'solid-block' ||
        a?.geometry.proceduralArchetype === 'solid-sphere'
      );
    });
    const cylinder = currentInstances.find(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
        'graduated-cylinder',
    );
    if (!specimen || !cylinder) return;

    const targetPos: [number, number, number] = [
      cylinder.transform.positionM[0],
      0.016,
      cylinder.transform.positionM[2],
    ];
    setSelectedInstanceId(specimen.instanceId);
    handlePhysicalDockInteraction(
      specimen.instanceId,
      cylinder.instanceId,
      'inside-vessel',
      targetPos,
    );
  }, [assetsMap, handlePhysicalDockInteraction]);

  // Guided Step Change Handler
  const handleChangeStudentGuidedStep = useCallback(
    (nextStep: StudentGuidedStepNumber) => {
      setStudentGuidedStep(nextStep);
      labSoundEngine.play('step-complete', 0.85);
      if (nextStep === 2) {
        handleQuickWeighSpecimen();
      } else if (nextStep === 3) {
        if (measuredMassG === null) {
          setMeasuredMassG(66.25);
        }
        handleQuickSubmergeSpecimen();
      } else if (nextStep === 4 || nextStep === 5) {
        if (measuredMassG === null) {
          setMeasuredMassG(66.25);
        }
        if (finalVolumeCm3 === null) {
          handleQuickSubmergeSpecimen();
        }
        notify(
          'Khối lượng riêng của vật rắn: ρ = m / V = 66.25 / 24.5 = 2.70 g/cm³ (Nhôm).',
          'success',
        );
      }
    },
    [
      handleQuickWeighSpecimen,
      handleQuickSubmergeSpecimen,
      measuredMassG,
      finalVolumeCm3,
      notify,
    ],
  );

  // Header 4-step bar click handler
  const handleChangeHeaderProgressStep = useCallback(
    (hStep: HeaderProgressStep) => {
      if (hStep === 1) handleChangeStudentGuidedStep(1);
      else if (hStep === 2) handleChangeStudentGuidedStep(2);
      else if (hStep === 3) handleChangeStudentGuidedStep(3);
      else {
        // Đợt sửa 3.4, LỖI 4: bước "4 Kết quả" sau khi có phản ứng hóa học
        // kết thúc thì mở thẻ Kết Quả Phản Ứng của đúng bình vừa phản ứng
        // (chọn bình → bảng thông tin mở thẻ kết quả với phương trình +
        // hiện tượng + trạng thái tỏa nhiệt); chưa có phản ứng nào thì giữ
        // hành vi cũ (bước 5 của flow đo khối lượng riêng).
        // Đợt sửa 3.5, THÊM: chỉ chọn bình khi bình đó vẫn còn trong scene
        // và đang hiển thị — nếu bình đã bị cất/dọn khỏi bàn thì giữ hành vi
        // cũ (flow khối lượng riêng) thay vì chọn một id không còn tồn tại.
        // (Cùng với việc onDismiss của băng-rôn "đã kết thúc" không còn xóa
        // completedReactionVesselId nữa — xem LabViewport3D.tsx — nên bước
        // này vẫn mở được thẻ kết quả cả sau khi người dùng đã đóng băng-rôn.)
        // Đợt sửa 3.6, LỖI 3: chọn bình bằng resolveCompletedReactionVessel
        // — ưu tiên id đã ghi khi phản ứng kết thúc; nếu id đã cũ/mất hoặc
        // bình đó đã bị cất/ẩn thì dự phòng tìm bình khác còn trên bàn mà
        // phản ứng đã kết thúc (khí: tiến độ ≥ 0,999; lỏng: đã xuất hiện),
        // thay vì rơi thẳng về flow khối lượng riêng. Và PHẢI mở rộng bảng
        // Inspector trước khi chọn bình: bảng mặc định thu gọn và việc chọn
        // bình không tự mở bảng, nên trước đây bấm bước 4 chỉ "chọn" mà
        // thẻ kết quả không hiện ra.
        // Đợt sửa 3.7, LỖI 4: mở rộng Inspector + chọn bình vẫn CHƯA đủ —
        // thẻ kết quả nằm trong bảng "Điều khiển" của bình (device sheet),
        // không nằm trong Inspector panel (Inspector mặc định mở tab
        // "1. Tổng quan", thẻ ở tab "5. Hành vi") — nên phải đặt thêm yêu
        // cầu mở thẻ: LabViewport3D mở device sheet của bình và cuộn tới
        // mục kết quả, InspectorPanel chuyển sang tab "5. Hành vi" và cuộn
        // tới thẻ.
        const completedVessel = resolveCompletedReactionVessel(
          sceneInstancesRef.current,
          completedReactionVesselId,
        );
        if (completedVessel) {
          setIsRightPanelCollapsed(false);
          handleSelectSceneInstance(completedVessel.instanceId);
          setResultCardFocusRequest({
            instanceId: completedVessel.instanceId,
            version: Date.now(),
          });
        } else {
          handleChangeStudentGuidedStep(5);
        }
      }
    },
    [
      handleChangeStudentGuidedStep,
      completedReactionVesselId,
      handleSelectSceneInstance,
    ],
  );

  // Quick Physical Lab Action Handler (Triggered from the contextual 3D bottom bar)
  const handleQuickLabAction = useCallback(
    (action: QuickLabActionType, instanceId: string) => {
      const currentInstances = sceneInstancesRef.current;
      const inst = currentInstances.find((i) => i.instanceId === instanceId);
      const asset = inst ? assetsMap.get(inst.assetId) : null;
      const balance = currentInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'electronic-balance',
      );
      const cylinder = currentInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'graduated-cylinder',
      );
      const overflowCan = currentInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'overflow-can',
      );
      const beaker = currentInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'beaker-250',
      );
      const specimen = currentInstances.find((i) => {
        const a = assetsMap.get(i.assetId);
        return (
          a?.geometry.proceduralArchetype === 'solid-cylinder' ||
          a?.geometry.proceduralArchetype === 'solid-block' ||
          a?.geometry.proceduralArchetype === 'solid-sphere' ||
          a?.geometry.proceduralArchetype === 'calibration-weight'
        );
      });

      if (action === 'tare-balance' && balance) {
        const currentRaw = balance.instanceState.measuredMassG ?? 0;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === balance.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    tareOffsetG: currentRaw > 0 ? currentRaw : 0,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('scale-tare');
        notify(
          currentRaw > 0
            ? `Đã bấm TARE (Trừ bì ${currentRaw.toFixed(2)} g): Màn hình cân điện tử về 0.00 g.`
            : 'Màn hình cân điện tử đã được đặt chuẩn về 0.00 g.',
          'info',
        );
        return;
      }

      if (action === 'clear-balance-pan' && balance) {
        let clearedCount = 0;
        setScene((prev) => {
          const draft = prev.instances.map((item, idx) => {
            if (
              item.instanceState.attachedToInstanceId === balance.instanceId &&
              item.instanceState.attachmentSlot === 'balance-pan'
            ) {
              clearedCount++;
              const benchX = Number(
                Math.min(1.15, balance.transform.positionM[0] + 0.16 + (idx % 3) * 0.06).toFixed(3),
              );
              const benchZ = Number(
                Math.min(0.325, balance.transform.positionM[2] + 0.04 + (clearedCount - 1) * 0.06).toFixed(3),
              );
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [benchX, 0, benchZ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                },
              };
            }
            return item;
          });
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('wood-place', { intensity: 0.9 });
        notify(
          `Đã dọn các vật khỏi đĩa Cân điện tử về mặt bàn gỗ (Màn hình cân về 0.00 g).`,
          'info',
        );
        return;
      }

      if (action === 'weigh-selected') {
        // When clicking "Đặt thêm vật mẫu (+m)" from the balance, pick the next unweighed specimen/weight on the bench!
        const nextUnweighedSpecimen = sceneInstancesRef.current.find((i) => {
          if (
            !i.visible ||
            (balance &&
              i.instanceState.attachedToInstanceId === balance.instanceId &&
              i.instanceState.attachmentSlot === 'balance-pan')
          ) {
            return false;
          }
          const a = assetsMap.get(i.assetId);
          const arch = a?.geometry.proceduralArchetype;
          return (
            a?.kind === 'specimen' ||
            arch === 'solid-cylinder' ||
            arch === 'solid-block' ||
            arch === 'solid-sphere' ||
            arch === 'hollow-cylinder' ||
            arch === 'calibration-weight'
          );
        });

        const itemToWeigh =
          asset?.geometry.proceduralArchetype === 'electronic-balance'
            ? nextUnweighedSpecimen ?? specimen
            : inst ?? nextUnweighedSpecimen ?? specimen;
        if (!itemToWeigh || !balance) return;
        const rotY = balance.transform.rotationRad[1] ?? 0;
        const targetPos: [number, number, number] = [
          Number((balance.transform.positionM[0] - Math.sin(rotY) * 0.02).toFixed(3)),
          0.068,
          Number((balance.transform.positionM[2] - Math.cos(rotY) * 0.02).toFixed(3)),
        ];
        setSelectedInstanceId(itemToWeigh.instanceId);
        handlePhysicalDockInteraction(
          itemToWeigh.instanceId,
          balance.instanceId,
          'balance-pan',
          targetPos,
        );
        return;
      }

      if (action === 'submerge-cylinder') {
        const nextUnsubmergedSpecimen = sceneInstancesRef.current.find((i) => {
          if (
            !i.visible ||
            (cylinder &&
              i.instanceState.attachedToInstanceId === cylinder.instanceId &&
              i.instanceState.attachmentSlot === 'inside-vessel')
          ) {
            return false;
          }
          const a = assetsMap.get(i.assetId);
          const arch = a?.geometry.proceduralArchetype;
          return (
            a?.kind === 'specimen' ||
            arch === 'solid-cylinder' ||
            arch === 'solid-block' ||
            arch === 'solid-sphere' ||
            arch === 'hollow-cylinder' ||
            arch === 'calibration-weight'
          );
        });
        const itemToSubmerge =
          asset?.geometry.proceduralArchetype === 'graduated-cylinder'
            ? nextUnsubmergedSpecimen ?? specimen
            : inst ?? nextUnsubmergedSpecimen ?? specimen;
        if (!itemToSubmerge || !cylinder) return;
        const targetPos: [number, number, number] = [
          cylinder.transform.positionM[0],
          0.016,
          cylinder.transform.positionM[2],
        ];
        setSelectedInstanceId(itemToSubmerge.instanceId);
        handlePhysicalDockInteraction(
          itemToSubmerge.instanceId,
          cylinder.instanceId,
          'inside-vessel',
          targetPos,
        );
        return;
      }

      if (action === 'submerge-overflow') {
        const itemToSubmerge =
          asset?.geometry.proceduralArchetype === 'overflow-can'
            ? specimen
            : inst ?? specimen;
        if (!itemToSubmerge || !overflowCan) return;
        const targetPos: [number, number, number] = [
          overflowCan.transform.positionM[0],
          0.016,
          overflowCan.transform.positionM[2],
        ];
        setSelectedInstanceId(itemToSubmerge.instanceId);
        handlePhysicalDockInteraction(
          itemToSubmerge.instanceId,
          overflowCan.instanceId,
          'inside-vessel',
          targetPos,
        );
        return;
      }

      if (action === 'pour-to-cylinder' && inst && cylinder) {
        const settlePos: [number, number, number] = [
          Number(Math.max(-1.15, cylinder.transform.positionM[0] - 0.105).toFixed(3)),
          0,
          Number(Math.min(0.325, cylinder.transform.positionM[2] + 0.025).toFixed(3)),
        ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          cylinder.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'pour-to-beaker' && inst && beaker) {
        const settlePos: [number, number, number] = [
          Number(Math.max(-1.15, beaker.transform.positionM[0] - 0.105).toFixed(3)),
          0,
          Number(Math.min(0.325, beaker.transform.positionM[2] + 0.025).toFixed(3)),
        ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          beaker.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'pour-to-overflow' && inst && overflowCan) {
        const settlePos: [number, number, number] = [
          Number(Math.max(-1.15, overflowCan.transform.positionM[0] - 0.115).toFixed(3)),
          0,
          Number(Math.min(0.325, overflowCan.transform.positionM[2] + 0.025).toFixed(3)),
        ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          overflowCan.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'dock-to-dispenser' && inst) {
        const dispenser = sceneInstancesRef.current.find(
          (i) =>
            i.visible &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'water-dispenser',
        );
        if (dispenser) {
          const dispRotY = dispenser.transform.rotationRad[1] ?? 0;
          const spoutPos: [number, number, number] = [
            Number(
              (
                dispenser.transform.positionM[0] +
                Math.cos(dispRotY) * 0.095
              ).toFixed(3),
            ),
            0,
            Number(
              (
                dispenser.transform.positionM[2] -
                Math.sin(dispRotY) * 0.095
              ).toFixed(3),
            ),
          ];
          handlePhysicalDockInteraction(
            inst.instanceId,
            dispenser.instanceId,
            'dispenser-outlet',
            spoutPos,
          );
        }
        return;
      }

      if (action === 'refill-water' && inst && asset) {
        const arch = asset.geometry.proceduralArchetype;
        const cap = asset.scientificProperties.capacity?.value ?? 100;
        const nextMl =
          arch === 'graduated-cylinder'
            ? 50
            : arch === 'overflow-can'
              ? 210
              : Math.min(cap, (inst.instanceState.liquidLevelMl ?? 40) + 25);
        setScene((prev) => {
          const draft = prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    liquidLevelMl: nextMl,
                    baseLiquidLevelMl: nextMl,
                  },
                }
              : item,
          );
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('water-pour', {
          fillRatio: Math.min(1, nextMl / Math.max(10, cap)),
        });
        notify(
          `Đã cập nhật lượng nước trong ${asset.name.vi}: ${nextMl.toFixed(1)} ml.`,
          'success',
        );
        return;
      }

      if (action === 'toggle-laser' && inst && asset) {
        const nextOn = inst.instanceState.isPoweredOn === false;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    isPoweredOn: nextOn,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('laser-switch', { value: nextOn ? 1 : 0 });
        notify(
          nextOn
            ? `Đã bật chùm tia sáng trên ${asset.name.vi} (Quan sát đường truyền tia sáng Chương II SGK KHTN 9).`
            : `Đã tắt nguồn sáng trên ${asset.name.vi}.`,
          'info',
        );
        return;
      }

      if (
        (action === 'induce-current-pos' ||
          action === 'induce-current-neg' ||
          action === 'induce-current-zero') &&
        inst
      ) {
        const defl =
          action === 'induce-current-pos'
            ? 0.75
            : action === 'induce-current-neg'
              ? -0.75
              : 0;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) => {
            const itemArch = assetsMap.get(item.assetId)?.geometry
              .proceduralArchetype;
            if (
              item.instanceId === inst.instanceId ||
              itemArch === 'galvanometer' ||
              itemArch === 'induction-coil-led'
            ) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  galvanometerDeflection: defl,
                },
              };
            }
            return item;
          }),
        }));
        labSoundEngine.play('electric-induction', { value: defl });
        notify(
          defl > 0
            ? 'Đưa nam châm lại gần cuộn dây: Số đường sức từ tăng → Xuất hiện dòng điện cảm ứng làm kim điện kế lệch phải / Đèn LED 1 đỏ sáng (Bài 14 SGK KHTN 9)!'
            : defl < 0
              ? 'Kéo nam châm ra xa cuộn dây: Dòng điện cảm ứng đổi chiều làm kim điện kế lệch trái / Đèn LED 2 xanh sáng (Bài 14 SGK KHTN 9)!'
              : 'Nam châm đứng yên: Số đường sức từ xuyên qua tiết diện cuộn dây không đổi → Không có dòng điện cảm ứng (I = 0).',
          defl === 0 ? 'info' : 'success',
        );
        return;
      }

      if (
        (action === 'multimeter-mode-v' ||
          action === 'multimeter-mode-a' ||
          action === 'multimeter-mode-ohm') &&
        inst
      ) {
        const mode =
          action === 'multimeter-mode-v'
            ? 'V'
            : action === 'multimeter-mode-a'
              ? 'A'
              : 'Ω';
        const val = mode === 'V' ? 12.0 : mode === 'A' ? 0.75 : 16.0;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    multimeterMode: mode,
                    multimeterValue: val,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('mechanical-click', { value: val });
        notify(
          mode === 'V'
            ? 'Đồng hồ đo điện đa năng (Thang DCV): Hiệu điện thế U = 12.00 V (Bài 11 SGK KHTN 9).'
            : mode === 'A'
              ? 'Đồng hồ đo điện đa năng (Thang DCA): Cường độ dòng điện I = 0.75 A (Bài 11 SGK KHTN 9).'
              : 'Đồng hồ đo điện đa năng (Thang Ω): Điện trở dây dẫn R = U / I = 16.0 Ω.',
          'success',
        );
        return;
      }

      if (action === 'toggle-burner-flame' && inst && asset) {
        const nextHeat = inst.instanceState.isHeating === false;
        const isAlcoholBurner =
          asset.geometry.proceduralArchetype === 'alcohol-burner';
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    isHeating: nextHeat,
                    ...(isAlcoholBurner
                      ? { temperatureC: nextHeat ? 100.0 : 0.0 }
                      : {}),
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play(nextHeat ? 'burner-ignite' : 'burner-extinguish');
        notify(
          nextHeat
            ? isAlcoholBurner
              ? '🔥 Đã châm lửa Đèn cồn (Nhiệt độ ngọn lửa: 100.0 °C)! Đặt Bình thủy tinh chịu nhiệt lên trên để đun tan đá và đun sôi nước.'
              : `Đã châm ngọn lửa đun nóng trên ${asset.name.vi}.`
            : `Đã đậy nắp dập tắt ngọn lửa đèn cồn an toàn trên ${asset.name.vi}.`,
          nextHeat ? 'warning' : 'info',
        );
        return;
      }

      if (action === 'pour-ice-to-vessel' && inst) {
        const trayIceG = inst.instanceState.iceMassG ?? 100;
        if (trayIceG <= 0.5) {
          notify(
            'Khay nước đá đang trống (0g)! Bấm "❄️ Lấy đầy 100g đá" để lấy thêm đá viên.',
            'warning',
          );
          return;
        }
        const preferredVessel =
          sceneInstancesRef.current.find(
            (item) =>
              item.visible &&
              assetsMap.get(item.assetId)?.geometry.proceduralArchetype ===
                'thermal-heating-vessel',
          ) ??
          sceneInstancesRef.current.find((item) => {
            if (!item.visible) return false;
            const a = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
            return (
              a === 'beaker-250' ||
              a === 'beaker-bomex-100' ||
              a === 'erlenmeyer-flask' ||
              a === 'distillation-flask' ||
              a === 'porcelain-dish' ||
              a === 'evaporating-porcelain-dish'
            );
          });
        if (!preferredVessel) {
          notify(
            'Chưa có Bình thủy tinh chịu nhiệt trên bàn! Hãy lấy Bình thủy tinh chịu nhiệt ra bàn trước để cho đá vào.',
            'warning',
          );
          return;
        }
        const targetAsset = assetsMap.get(preferredVessel.assetId);
        const transferG = Math.min(trayIceG, 100);
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: prev.instances.map((item) => {
            if (item.instanceId === inst.instanceId) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  iceMassG: Number(Math.max(0, trayIceG - transferG).toFixed(1)),
                },
              };
            }
            if (item.instanceId === preferredVessel.instanceId) {
              const prevIceG = item.instanceState.iceMassG ?? 0;
              const prevLiqMl = item.instanceState.liquidLevelMl ?? 0;
              const prevTempC = item.instanceState.temperatureC ?? 25.0;
              const nextTempC =
                prevLiqMl > 5
                  ? Number(Math.max(4.0, prevTempC - 3.0).toFixed(1))
                  : -4.0;
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  iceMassG: Number((prevIceG + transferG).toFixed(1)),
                  temperatureC: nextTempC,
                  thermalPhase: (nextTempC < 0 ? 'subzero-ice' : 'melting-0c') as
                    | 'subzero-ice'
                    | 'melting-0c',
                },
              };
            }
            return item;
          }),
        }));
        setSelectedInstanceId(preferredVessel.instanceId);
        labSoundEngine.play('dock-hover-snap', 0.95);
        notify(
          `🧊 Đã cho ${transferG.toFixed(0)}g Nước đá viên (-4.0 °C) vào ${targetAsset?.name.vi ?? 'Bình thủy tinh chịu nhiệt'}!`,
          'success',
        );
        return;
      }

      if (action === 'refill-ice-tray' && inst) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    iceMassG: 100,
                    temperatureC: -5.0,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('dock-hover-snap', 0.8);
        notify('❄️ Đã lấy đầy 100g Nước đá viên (-5.0 °C) vào khay!', 'info');
        return;
      }

      if (
        (action === 'microscope-4x' ||
          action === 'microscope-10x' ||
          action === 'microscope-40x' ||
          action === 'microscope-100x') &&
        inst
      ) {
        const mag =
          action === 'microscope-4x'
            ? 4
            : action === 'microscope-10x'
              ? 10
              : action === 'microscope-40x'
                ? 40
                : 100;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    magnification: mag,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('mechanical-click', { value: mag });
        notify(
          `Đã xoay mâm vật kính kính hiển vi sang vật kính ${mag}× (tổng ${mag * 10}×) để quan sát tiêu bản.`,
          'success',
        );
        return;
      }

      if (
        (action === 'temp-room-25' ||
          action === 'temp-warm-78' ||
          action === 'temp-boil-100') &&
        inst
      ) {
        const tempC =
          action === 'temp-room-25'
            ? 25.0
            : action === 'temp-warm-78'
              ? 78.5
              : 100.0;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    temperatureC: tempC,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('probe-measure', { value: tempC });
        notify(
          `Nhiệt kế rượu hiển thị: T = ${tempC.toFixed(1)} °C (Cột chất lỏng dâng theo nhiệt độ thực tế).`,
          'success',
        );
        return;
      }

      if (action === 'dynamometer-weigh' && inst && specimen) {
        const targetPos: [number, number, number] = [
          inst.transform.positionM[0],
          0.025,
          inst.transform.positionM[2] + 0.018,
        ];
        handlePhysicalDockInteraction(
          specimen.instanceId,
          inst.instanceId,
          'dynamometer-hook',
          targetPos,
        );
        return;
      }

      if (action === 'dynamometer-zero' && inst) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    springExtensionN: 0,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('spring-stretch', { value: 0 });
        notify('Đã hiệu chỉnh vạch 0 cho Lực kế lò xo (F = 0.00 N).', 'info');
        return;
      }

      if (action === 'caliper-measure' && inst && specimen) {
        const targetPos: [number, number, number] = [
          inst.transform.positionM[0] - 0.045,
          0.008,
          inst.transform.positionM[2] + 0.024,
        ];
        handlePhysicalDockInteraction(
          specimen.instanceId,
          inst.instanceId,
          'caliper-jaws',
          targetPos,
        );
        return;
      }

      if (action === 'caliper-zero' && inst) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    jawOpeningMm: 0,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('caliper-slide', { value: 0 });
        notify('Đã đóng hàm kẹp Thước cặp về vạch 0.0 mm.', 'info');
        return;
      }

      if (action === 'funnel-extract' && inst) {
        const curMl = inst.instanceState.liquidLevelMl ?? 125;
        const extracted = Math.min(30, Math.max(0, curMl - 20));
        const nextMl = Number((curMl - extracted).toFixed(1));
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) => {
            if (item.instanceId === inst.instanceId) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  liquidLevelMl: nextMl,
                  baseLiquidLevelMl: nextMl,
                  isValveOpen: extracted > 0,
                },
              };
            }
            if (beaker && item.instanceId === beaker.instanceId && extracted > 0) {
              const bMl = (item.instanceState.liquidLevelMl ?? 40) + extracted;
              const nextBeakerPos: [number, number, number] =
                item.instanceState.attachmentSlot === 'balance-pan'
                  ? item.transform.positionM
                  : [
                      Number(inst.transform.positionM[0].toFixed(3)),
                      0,
                      Number(inst.transform.positionM[2].toFixed(3)),
                    ];
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: nextBeakerPos,
                },
                instanceState: {
                  ...item.instanceState,
                  liquidLevelMl: bMl,
                  baseLiquidLevelMl: bMl,
                },
              };
            }
            return item;
          }),
        }));
        if (extracted > 0) {
          const funnelId = inst.instanceId;
          window.setTimeout(() => {
            setScene((prev) => ({
              ...prev,
              instances: prev.instances.map((item) =>
                item.instanceId === funnelId
                  ? {
                      ...item,
                      instanceState: {
                        ...item.instanceState,
                        isValveOpen: false,
                      },
                    }
                  : item,
              ),
            }));
          }, 1250);
        }
        labSoundEngine.play('funnel-valve', {
          fillRatio: Math.min(1, nextMl / 150),
        });
        notify(
          extracted > 0
            ? `Đã mở khóa Phễu chiết tách ${extracted.toFixed(0)} ml lớp chất lỏng dưới sang Cốc thủy tinh.`
            : 'Đã chiết hết lớp chất lỏng phía dưới trong Phễu chiết.',
          'success',
        );
        return;
      }

      if (action === 'rotate-90' && inst) {
        const nextRotY = Number(
          ((inst.transform.rotationRad[1] ?? 0) + Math.PI / 2).toFixed(3),
        );
        handleUpdateInstanceTransform(
          inst.instanceId,
          inst.transform.positionM,
          [inst.transform.rotationRad[0], nextRotY, inst.transform.rotationRad[2]],
        );
        labSoundEngine.play('rotate-object', { intensity: 0.85 });
        notify(
          `Đã xoay "${inst.customLabel || asset?.name.vi}" 90° — Màn hình/vạch chia hiển thị đa hướng 360°.`,
          'info',
        );
        return;
      }

      if (action === 'open-sgk-profile' && asset) {
        labSoundEngine.play('ui-toggle', 0.8);
        setDetailModalEditMode(false);
        setStudentDetailModalAsset(asset);
        return;
      }

      if (action === 'edit-product-info' && asset) {
        labSoundEngine.play('ui-toggle', 0.85);
        setDetailModalEditMode(true);
        setStudentDetailModalAsset(asset);
        return;
      }

      if (action === 'open-html-updater' && asset) {
        labSoundEngine.play('ui-toggle', 0.85);
        setHtmlUpdaterTargetAsset(asset);
        setShowHtmlModuleImporterModal(true);
        return;
      }

      if (action === 'delete-instance') {
        const target = sceneInstancesRef.current.find(
          (i) => i.instanceId === instanceId,
        );
        setScene((prev) => {
          const remaining = prev.instances
            .filter((i) => i.instanceId !== instanceId)
            .map((item) =>
              item.instanceState.attachedToInstanceId === instanceId
                ? {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [
                        item.transform.positionM[0],
                        0,
                        item.transform.positionM[2],
                      ] as [number, number, number],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'bench' as const,
                      attachedLocalOffset: null,
                    },
                  }
                : item,
            );
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(remaining),
          };
        });
        if (selectedInstanceIdRef.current === instanceId) {
          setSelectedInstanceId(null);
        }
        labSoundEngine.play('ui-click', 0.8);
        if (target) {
          notify(
            `Đã xóa "${target.customLabel || asset?.name.vi || target.assetId}" khỏi bàn thí nghiệm.`,
            'info',
          );
        }
        return;
      }

      if (action === 'permanently-delete-asset' && asset) {
        labSoundEngine.play('ui-toggle', 0.85);
        setPendingDeleteAsset(asset);
        return;
      }
    },
    [
      assetsMap,
      handlePhysicalDockInteraction,
      handleUpdateInstanceTransform,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );

  // Volumetric Water Dispenser Valve Handler (Mở van lấy nước chính xác theo số ml nhập vào)
  const handleDispenseWaterVolume = useCallback(
    (
      targetInstanceId: string,
      volumeMl: number,
      mode: 'add' | 'set' | 'refill-dispenser',
    ) => {
      if (mode === 'refill-dispenser') {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((inst) =>
            inst.instanceId === targetInstanceId
              ? {
                  ...inst,
                  instanceState: {
                    ...inst.instanceState,
                    baseLiquidLevelMl: 1000,
                    liquidLevelMl: 1000,
                    isValveOpen: false,
                  },
                }
              : inst,
          ),
        }));
        notify(
          'Đã châm đầy 1000.0 ml nước cất vào Bình cấp nước định lượng.',
          'success',
        );
        return;
      }

      const targetInst = sceneInstancesRef.current.find(
        (i) => i.instanceId === targetInstanceId,
      );
      if (!targetInst) return;
      const targetAsset = assetsMap.get(targetInst.assetId);
      const targetArch = targetAsset?.geometry.proceduralArchetype;
      // TÁI SỬ DỤNG (Q2 pha loãng): chậu thủy tinh 500 mL / đĩa Petri
      // 20 mL không có trường capacity trong catalog (mặc định 100) —
      // dùng dung tích thật theo archetype.
      const maxCap =
        targetArch === 'overflow-can'
          ? 210
          : targetArch === 'glass-basin'
            ? 500
            : targetArch === 'petri-dish'
              ? 20
              : targetAsset?.scientificProperties.capacity?.value ?? 100;
      const curBaseMl =
        targetInst.instanceState.baseLiquidLevelMl ??
        targetInst.instanceState.liquidLevelMl ??
        (targetArch === 'beaker-bomex-100' ||
        targetArch === 'thermal-heating-vessel' ||
        targetArch === 'evaporating-porcelain-dish' ||
        targetArch === 'porcelain-dish'
          ? 0
          : maxCap * 0.5);

      const dispenserInst = sceneInstancesRef.current.find(
        (i) =>
          i.visible &&
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
            'water-dispenser',
      );
      const availDispenserMl =
        dispenserInst?.instanceState.liquidLevelMl ?? 850;

      const desiredBaseMl =
        mode === 'set'
          ? Math.max(0, Math.min(maxCap, volumeMl))
          : Math.max(0, Math.min(maxCap, curBaseMl + volumeMl));
      const deltaAddedMl = Math.max(0, desiredBaseMl - curBaseMl);

      if (mode === 'add' && availDispenserMl <= 0.5) {
        notify(
          'Bình cấp nước đã cạn! Hãy nhấn "Đổ đầy 1L" để tiếp thêm nước cất.',
          'warning',
        );
        return;
      }

      const actualAddedMl =
        mode === 'add' ? Math.min(deltaAddedMl, availDispenserMl) : 0;
      const finalBaseMl =
        mode === 'add'
          ? Number((curBaseMl + actualAddedMl).toFixed(1))
          : Number(desiredBaseMl.toFixed(1));

      if (targetArch === 'graduated-cylinder') {
        setInitialVolumeCm3(finalBaseMl);
      }

      const dispenseDurationMs = Math.round(
        Math.min(2200, Math.max(1250, 1150 + actualAddedMl * 5.5)),
      );
      const spoutTargetPos: [number, number, number] | null = dispenserInst
        ? (() => {
            const dispRotY = dispenserInst.transform.rotationRad[1] ?? 0;
            return [
              Number(
                Math.min(
                  1.15,
                  Math.max(
                    -1.15,
                    dispenserInst.transform.positionM[0] +
                      Math.cos(dispRotY) * 0.095,
                  ),
                ).toFixed(3),
              ),
              0,
              Number(
                Math.min(
                  0.325,
                  Math.max(
                    -0.325,
                    dispenserInst.transform.positionM[2] -
                      Math.sin(dispRotY) * 0.095,
                  ),
                ).toFixed(3),
              ),
            ] as [number, number, number];
          })()
        : null;

      setScene((prev) => {
        const draft = prev.instances.map((inst) => {
          if (dispenserInst && inst.instanceId === dispenserInst.instanceId) {
            const nextDispMl = Math.max(
              0,
              Number((availDispenserMl - actualAddedMl).toFixed(1)),
            );
            const dispRotY = inst.transform.rotationRad[1] ?? 0;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                // Giữ tuyệt đối Bình cấp nước đứng yên thẳng đứng, không nghiêng khi rót
                rotationRad: [0, dispRotY, 0] as [number, number, number],
              },
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: nextDispMl,
                liquidLevelMl: nextDispMl,
                isValveOpen: true,
              },
            };
          }
          if (inst.instanceId === targetInstanceId) {
            const nextPosM: [number, number, number] =
              spoutTargetPos &&
              inst.instanceState.attachmentSlot !== 'balance-pan'
                ? spoutTargetPos
                : inst.transform.positionM;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: nextPosM,
              },
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: finalBaseMl,
                liquidLevelMl: finalBaseMl,
                overflowingVolumeMl: 0,
                attachedToInstanceId:
                  dispenserInst &&
                  inst.instanceState.attachmentSlot !== 'balance-pan'
                    ? dispenserInst.instanceId
                    : inst.instanceState.attachedToInstanceId,
                attachmentSlot:
                  dispenserInst &&
                  inst.instanceState.attachmentSlot !== 'balance-pan'
                    ? ('dispenser-outlet' as const)
                    : inst.instanceState.attachmentSlot,
              },
            };
          }
          // Đẩy nhẹ bất kỳ vật chứa khác đang đứng trùng vị trí vòi sang bên cạnh
          if (
            spoutTargetPos &&
            dispenserInst &&
            inst.visible &&
            inst.instanceId !== dispenserInst.instanceId &&
            inst.instanceId !== targetInstanceId &&
            inst.instanceState.attachmentSlot !== 'balance-pan' &&
            inst.instanceState.attachmentSlot !== 'inside-vessel'
          ) {
            const dxSpout = inst.transform.positionM[0] - spoutTargetPos[0];
            const dzSpout = inst.transform.positionM[2] - spoutTargetPos[2];
            if (Math.hypot(dxSpout, dzSpout) < 0.08) {
              const shiftDir = spoutTargetPos[0] >= 0.85 ? -0.13 : 0.13;
              const shiftedX = Number(
                Math.min(1.14, Math.max(-1.14, spoutTargetPos[0] + shiftDir)).toFixed(3),
              );
              return {
                ...inst,
                transform: {
                  ...inst.transform,
                  positionM: [
                    shiftedX,
                    inst.transform.positionM[1],
                    inst.transform.positionM[2],
                  ] as [number, number, number],
                },
                instanceState: {
                  ...inst.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                  attachedLocalOffset: null,
                },
              };
            }
          }
          return inst;
        });
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(draft),
        };
      });

      // Tự động đóng van 3D sau khi dòng nước chảy đủ thể tích đã chọn
      if (dispenserInst) {
        window.setTimeout(() => {
          setScene((prev) => ({
            ...prev,
            instances: prev.instances.map((inst) =>
              inst.instanceId === dispenserInst.instanceId
                ? {
                    ...inst,
                    instanceState: {
                      ...inst.instanceState,
                      isValveOpen: false,
                    },
                  }
                : inst,
            ),
          }));
        }, dispenseDurationMs);
      }

      labSoundEngine.play('water-pour', {
        fillRatio: Math.min(1, finalBaseMl / Math.max(10, maxCap)),
        intensity: 1,
      });

      notify(
        mode === 'add'
          ? `Đã mở van xả +${actualAddedMl.toFixed(1)} ml nước vào "${targetInst.customLabel || targetAsset?.name.vi}" → Mực nước hiện tại: ${finalBaseMl.toFixed(1)} ml.`
          : `Đã điều chỉnh chuẩn lượng nước trong "${targetInst.customLabel || targetAsset?.name.vi}" = ${finalBaseMl.toFixed(1)} ml.`,
        'success',
      );
    },
    [assetsMap, reconcileCumulativeLabMeasurements, notify],
  );

  // Real-time Tilt-Based Pouring Simulation Handler (Cập nhật thể tích thời gian thực khi nghiêng bình >= 45°)
  const handleRealtimeTiltPour = useCallback(
    (
      sourceInstanceId: string,
      targetInstanceId: string | null,
      deltaVolumeMl: number,
      currentTiltDeg: number,
      isFinalSummary = false,
      totalSessionPouredMl = 0,
    ) => {
      if (deltaVolumeMl <= 0.001 && !isFinalSummary) return;

      const srcInst = sceneInstancesRef.current.find(
        (i) => i.instanceId === sourceInstanceId,
      );
      if (!srcInst) return;
      const srcAsset = assetsMap.get(srcInst.assetId);
      const dstInst = targetInstanceId
        ? sceneInstancesRef.current.find(
            (i) => i.instanceId === targetInstanceId,
          )
        : null;
      const dstAsset = dstInst ? assetsMap.get(dstInst.assetId) : null;
      const dstArch = dstAsset?.geometry.proceduralArchetype;
      const dstCap =
        dstArch === 'overflow-can'
          ? 210
          : // TÁI SỬ DỤNG: chậu 500 mL / đĩa Petri 20 mL.
            dstArch === 'glass-basin'
            ? 500
            : dstArch === 'petri-dish'
              ? 20
              : dstAsset?.scientificProperties.capacity?.value ?? 100;

      if (deltaVolumeMl > 0.001) {
        setScene((prev) => {
          const curSrc = prev.instances.find(
            (i) => i.instanceId === sourceInstanceId,
          );
          if (!curSrc) return prev;
          const curSrcAsset = assetsMap.get(curSrc.assetId);
          const curSrcArch = curSrcAsset?.geometry.proceduralArchetype;
          const curSrcHoachat = curSrcArch ? HOACHAT_BY_ARCHETYPE[curSrcArch] : undefined;
          const curSrcCap =
            curSrcArch === 'overflow-can'
              ? 210
              : curSrcArch === 'reagent-bottle-agno3-400'
                ? 400
                : curSrcHoachat?.state === 'liquid'
                  ? curSrcHoachat.initialCapacity
                  : curSrcArch === 'water-dispenser'
                    ? 1000
                    : curSrcAsset?.scientificProperties.capacity?.value ?? 100;
          const defaultSrcAvail =
            curSrcArch === 'beaker-bomex-100' ||
            curSrcArch === 'thermal-heating-vessel' ||
            curSrcArch === 'evaporating-porcelain-dish' ||
            curSrcArch === 'porcelain-dish' ||
            // TÁI SỬ DỤNG: chậu / đĩa bắt đầu rỗng.
            curSrcArch === 'glass-basin' ||
            curSrcArch === 'petri-dish'
              ? 0
              : curSrcArch === 'reagent-bottle-agno3-400'
                ? 300
                : curSrcHoachat?.state === 'liquid'
                  ? curSrcHoachat.initialCapacity
                  : curSrcArch === 'water-dispenser'
                    ? 850
                    : curSrcArch === 'overflow-can'
                      ? 210
                      : curSrcArch === 'graduated-cylinder'
                        ? 50
                        : curSrcArch === 'beaker-250'
                          ? 40
                          : curSrcCap * 0.5;
          const srcAvail =
            curSrc.instanceState.baseLiquidLevelMl ??
            curSrc.instanceState.liquidLevelMl ??
            defaultSrcAvail;
          const actualDrain = Math.max(0, Math.min(srcAvail, deltaVolumeMl));
          if (actualDrain <= 0.0005) return prev;

          const nextSrcMl = Number(Math.max(0, srcAvail - actualDrain).toFixed(2));

          const draft = prev.instances.map((inst) => {
            if (inst.instanceId === sourceInstanceId) {
              const remainFrac =
                srcAvail > 0.5 ? Math.max(0, nextSrcMl / srcAvail) : 1;
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  baseLiquidLevelMl: nextSrcMl,
                  liquidLevelMl: nextSrcMl,
                  // Số mol trong bình nguồn giảm theo tỉ lệ thể tích còn lại
                  // (để đo pH sau này vẫn đúng). TÁI SỬ DỤNG: chất tan
                  // cũng vơi theo đúng tỉ lệ.
                  phAcidMmol: Number(
                    ((inst.instanceState.phAcidMmol ?? 0) * remainFrac).toFixed(
                      3,
                    ),
                  ),
                  phBaseMmol: Number(
                    ((inst.instanceState.phBaseMmol ?? 0) * remainFrac).toFixed(
                      3,
                    ),
                  ),
                  phCuMmol: Number(
                    ((inst.instanceState.phCuMmol ?? 0) * remainFrac).toFixed(
                      3,
                    ),
                  ),
                  phBr2Mmol: Number(
                    ((inst.instanceState.phBr2Mmol ?? 0) * remainFrac).toFixed(
                      3,
                    ),
                  ),
                  phAgMmol: Number(
                    ((inst.instanceState.phAgMmol ?? 0) * remainFrac).toFixed(
                      3,
                    ),
                  ),
                  // HNO₃ riêng vơi theo đúng tỉ lệ (tách khỏi HCl).
                  phHno3Mmol: Number(
                    (
                      (inst.instanceState.phHno3Mmol ?? 0) * remainFrac
                    ).toFixed(3),
                  ),
                  vesselDissolvedMmol: scaleDissolvedMmol(
                    inst.instanceState.vesselDissolvedMmol,
                    remainFrac,
                  ),
                  // TÁI SỬ DỤNG: bình rót cạn hẳn thì xóa danh tính dung dịch.
                  ...(nextSrcMl <= 0.5 ? { liquidSubstance: undefined } : {}),
                },
              };
            }
            if (targetInstanceId && inst.instanceId === targetInstanceId) {
              const curDstBase =
                inst.instanceState.baseLiquidLevelMl ??
                inst.instanceState.liquidLevelMl ??
                (dstArch === 'beaker-bomex-100' ||
                dstArch === 'thermal-heating-vessel' ||
                dstArch === 'evaporating-porcelain-dish' ||
                dstArch === 'porcelain-dish' ||
                dstArch === 'glass-basin' ||
                dstArch === 'petri-dish'
                  ? 0
                  : dstCap * 0.5);
              const nextDstBase = Number(
                Math.min(dstCap, curDstBase + actualDrain).toFixed(2),
              );
              const isPouringAgNO3 =
                curSrcArch === 'reagent-bottle-agno3-400' ||
                effectiveLiquidForReaction(
                  curSrc.instanceState.liquidSubstance,
                  curSrc.instanceState,
                ) === 'agno3' ||
                effectiveLiquidForReaction(
                  curSrc.instanceState.liquidSubstance,
                  curSrc.instanceState,
                ) === 'cu-no3-2' ||
                effectiveLiquidForReaction(
                  curSrc.instanceState.liquidSubstance,
                  curSrc.instanceState,
                ) === 'fe-no3-2' ||
                effectiveLiquidForReaction(
                  curSrc.instanceState.liquidSubstance,
                  curSrc.instanceState,
                ) === 'fe-no3-3';
              const srcSub = getSourceLiquidSubstanceForArch(
                curSrcArch,
                curSrc.instanceState.liquidSubstance,
              );
              const srcSubForReaction = effectiveLiquidForReaction(
                srcSub,
                curSrc.instanceState,
              );
              // Số mol đương lượng rót vào bình đích (theo tỉ lệ từ số mol
              // đã theo dõi của bình nguồn, nếu không tính từ dung dịch
              // tinh khiết của nguồn).
              const srcMoleTotal =
                (curSrc.instanceState.phAcidMmol ?? 0) +
                (curSrc.instanceState.phBaseMmol ?? 0) +
                (curSrc.instanceState.phCuMmol ?? 0) +
                (curSrc.instanceState.phBr2Mmol ?? 0) +
                (curSrc.instanceState.phAgMmol ?? 0);
              const tiltPourFrac =
                srcMoleTotal > 0 && srcAvail > 0.5
                  ? Math.min(1, actualDrain / srcAvail)
                  : 0;
              // Dung dịch tinh khiết từ lọ (không theo dõi): tính từ nồng
              // độ lọ. Nếu nguồn là HNO₃ thì toàn bộ acid là HNO₃.
              const tiltFallbackEq = {
                ...pourEquivalents(srcSub, actualDrain),
                ag: srcSub === 'agno3' ? 0.1 * actualDrain : 0,
              };
              const tiltPouredEq =
                srcMoleTotal > 0
                  ? {
                      acid:
                        (curSrc.instanceState.phAcidMmol ?? 0) * tiltPourFrac,
                      base:
                        (curSrc.instanceState.phBaseMmol ?? 0) * tiltPourFrac,
                      cu:
                        (curSrc.instanceState.phCuMmol ?? 0) * tiltPourFrac,
                      br2:
                        (curSrc.instanceState.phBr2Mmol ?? 0) * tiltPourFrac,
                      ag:
                        (curSrc.instanceState.phAgMmol ?? 0) * tiltPourFrac,
                      // HNO₃ riêng trong acid bình nguồn (R13).
                      hno3:
                        (curSrc.instanceState.phHno3Mmol ?? 0) * tiltPourFrac,
                    }
                  : {
                      ...tiltFallbackEq,
                      hno3: srcSub === 'hno3' ? tiltFallbackEq.acid : 0,
                    };
              const prevSubstance = inst.instanceState.liquidSubstance;
              const nextSubstance = isPouringAgNO3
                ? ('agno3' as const)
                : curDstBase <= 0.2 ||
                    srcSub === 'cuso4' ||
                    srcSub === 'br2' ||
                    srcSub === 'hcl' ||
                    srcSub === 'h2so4' ||
                    srcSub === 'naoh'
                  ? srcSub
                  : inst.instanceState.liquidSubstance;
              const nextH2so4Conc =
                nextSubstance === 'h2so4'
                  ? srcSub === 'h2so4'
                    ? Boolean(curSrc.instanceState.h2so4Concentrated)
                    : Boolean(inst.instanceState.h2so4Concentrated)
                  : false;
              const nextReaction = computeVesselChemReaction(
                inst.instanceState.vesselSolidType,
                inst.instanceState.vesselSecondSolidType,
                nextSubstance,
                nextDstBase,
                Boolean(inst.instanceState.vesselHeating),
                { h2so4Concentrated: nextH2so4Conc },
              );
              // TÁI SỬ DỤNG: dùng dung dịch HIỆU DỤNG để giải phản ứng
              // lỏng–lỏng (không giải nhầm dung dịch đã hết acid/base).
              const prevSubForReaction = effectiveLiquidForReaction(
                prevSubstance,
                inst.instanceState,
              );
              const tiltLiqH2so4Conc =
                srcSubForReaction === 'h2so4'
                  ? Boolean(curSrc.instanceState.h2so4Concentrated)
                  : prevSubForReaction === 'h2so4'
                    ? Boolean(inst.instanceState.h2so4Concentrated)
                    : false;
              const nextLiquidReaction =
                curDstBase > 0.2 && prevSubstance && prevSubstance !== 'water'
                  ? resolveLiquidReaction(prevSubForReaction, srcSubForReaction, {
                      h2so4Concentrated: tiltLiqH2so4Conc,
                    })
                  : 'none';
              const nextPrecipitate =
                nextLiquidReaction !== 'none'
                  ? LIQUID_REACTIONS[nextLiquidReaction].precipitate
                  : precipitateForTubeReaction(
                      nextReaction,
                      inst.instanceState.vesselPrecipitate ?? 'none',
                    );
              // TÁI SỬ DỤNG: chất tan rót theo cùng tỉ lệ thể tích.
              const tiltPouredDissolved =
                srcMoleTotal > 0
                  ? scaleDissolvedMmol(
                      curSrc.instanceState.vesselDissolvedMmol,
                      tiltPourFrac,
                    )
                  : {};
              if (dstArch === 'graduated-cylinder') {
                setInitialVolumeCm3(Number(nextDstBase.toFixed(1)));
              }
              const mergedDstState = {
                ...inst.instanceState,
                baseLiquidLevelMl: nextDstBase,
                liquidLevelMl: nextDstBase,
                liquidSubstance: nextSubstance,
                h2so4Concentrated: nextH2so4Conc,
                vesselGasReaction: nextReaction,
                // Cộng số mol đương lượng vừa rót vào (để đo pH sau này).
                phAcidMmol: Number(
                  (
                    (inst.instanceState.phAcidMmol ?? 0) + tiltPouredEq.acid
                  ).toFixed(3),
                ),
                phBaseMmol: Number(
                  (
                    (inst.instanceState.phBaseMmol ?? 0) + tiltPouredEq.base
                  ).toFixed(3),
                ),
                phCuMmol: Number(
                  (
                    (inst.instanceState.phCuMmol ?? 0) + tiltPouredEq.cu
                  ).toFixed(3),
                ),
                phBr2Mmol: Number(
                  (
                    (inst.instanceState.phBr2Mmol ?? 0) + tiltPouredEq.br2
                  ).toFixed(3),
                ),
                phAgMmol: Number(
                  (
                    (inst.instanceState.phAgMmol ?? 0) + tiltPouredEq.ag
                  ).toFixed(3),
                ),
                // HNO₃ riêng cộng theo (tách khỏi HCl — lỗi biên R13).
                phHno3Mmol: Number(
                  (
                    (inst.instanceState.phHno3Mmol ?? 0) + tiltPouredEq.hno3
                  ).toFixed(3),
                ),
                vesselDissolvedMmol: mergeDissolvedMmol(
                  inst.instanceState.vesselDissolvedMmol,
                  tiltPouredDissolved,
                ),
                ...(srcSub === 'naoh' && curSrc.instanceState.naohSourceLabelVi
                  ? {
                      naohSourceLabelVi:
                        curSrc.instanceState.naohSourceLabelVi,
                    }
                  : {}),
                reactionProgress:
                  nextReaction !== 'none' &&
                  inst.instanceState.vesselGasReaction !== nextReaction
                    ? 0
                    : (inst.instanceState.reactionProgress ?? 0),
                liquidReaction:
                  nextLiquidReaction !== 'none'
                    ? nextLiquidReaction
                    : (inst.instanceState.liquidReaction ?? 'none'),
                vesselPrecipitate: nextPrecipitate,
                solutionReactionProgress: isPouringAgNO3
                  ? inst.instanceState.solutionReactionProgress ?? 0
                  : curDstBase <= 0.2
                    ? 0
                    : inst.instanceState.solutionReactionProgress,
                ...(nextReaction !== 'none' &&
                nextReaction !== (inst.instanceState.vesselGasReaction ?? 'none')
                  ? {
                      reactionProductsPublished: false,
                      vesselLastReactionId: undefined,
                      vesselLastReactionInputs: undefined,
                    }
                  : {}),
              };
              // TÁI SỬ DỤNG — công bố sản phẩm lỏng–lỏng ngay khi rót
              // trộn (tính theo TỔNG số mol đã theo dõi — đúng cả khi
              // rót nghiêng từng chút một).
              const tiltPublished =
                nextLiquidReaction !== 'none'
                  ? publishLiquidReactionProducts(mergedDstState)
                  : null;
              const postTiltMerged = {
                ...mergedDstState,
                ...(tiltPublished ?? {}),
              };
              const cascadePatch = applyAddedLiquidToVesselPatch(
                inst.instanceState,
                postTiltMerged,
                {
                  srcSub: srcSub ?? 'water',
                  pourAmountMl: actualDrain,
                  pouredEq: tiltPouredEq,
                  pouredDissolved: tiltPouredDissolved,
                  h2so4Concentrated: tiltLiqH2so4Conc,
                  nextReaction,
                  nextLiquidReaction,
                },
              );
              return {
                ...inst,
                instanceState: {
                  ...postTiltMerged,
                  ...cascadePatch,
                },
              };
            }
            return inst;
          });

          const reconciled = reconcileCumulativeLabMeasurements(draft);
          const activeBalance = reconciled.find(
            (i) =>
              assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'electronic-balance',
          );
          if (activeBalance) {
            const netG = Math.max(
              0,
              (activeBalance.instanceState.measuredMassG ?? 0) -
                (activeBalance.instanceState.tareOffsetG ?? 0),
            );
            if (netG > 0) {
              setMeasuredMassG(Number(netG.toFixed(2)));
            }
          }

          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconciled,
          };
        });
      }

      if (isFinalSummary && totalSessionPouredMl >= 0.4) {
        if (dstInst && dstAsset) {
          notify(
            `Đã rót chuẩn +${totalSessionPouredMl.toFixed(1)} ml (${totalSessionPouredMl.toFixed(1)} g) dung dịch từ "${srcInst.customLabel || srcAsset?.name.vi}" vào "${dstInst.customLabel || dstAsset.name.vi}".`,
            'success',
          );
        } else {
          notify(
            `Đã nghiêng rót (góc ${Math.round(currentTiltDeg)}°) ${totalSessionPouredMl.toFixed(1)} ml chất lỏng từ ${srcInst.customLabel || srcAsset?.name.vi} ra ngoài mặt bàn.`,
            'info',
          );
        }
      }
    },
    [assetsMap, reconcileCumulativeLabMeasurements, notify],
  );

  const handleUpdateInstanceState = useCallback(
    (
      instanceId: string,
      patch: Partial<SceneInstance['instanceState']>,
      notificationMsg?: string,
    ) => {
      const targetInst = sceneInstancesRef.current.find(
        (i) => i.instanceId === instanceId,
      );
      if (targetInst) {
        const customMod = htmlEquipmentModuleRegistry.getModule(targetInst.assetId);
        if (customMod) {
          const ctrl = customMod.moduleControls;
          const nextVal = Number(
            (patch as Record<string, unknown>)[ctrl.stateKey] ?? ctrl.defaultValue,
          );
          if (customMod.playEquipmentSound && !labSoundEngine.isMuted()) {
            try {
              customMod.playEquipmentSound('change-state', nextVal);
            } catch {
              labSoundEngine.play(ctrl.soundPhenomenon ?? 'probe-measure', {
                value: nextVal,
              });
            }
          } else {
            labSoundEngine.play(ctrl.soundPhenomenon ?? 'probe-measure', {
              value: nextVal,
            });
          }
        }
      }

      setScene((prev) => {
        const draft = prev.instances.map((inst) => {
          if (inst.instanceId !== instanceId) return inst;
          const nextState: SceneInstance['instanceState'] = {
            ...inst.instanceState,
            ...patch,
          };
          // Khi người dùng kéo thanh trượt Thể tích chất lỏng (liquidLevelMl), cập nhật đồng bộ cả baseLiquidLevelMl
          // để hàm reconcileCumulativeLabMeasurements không ghi đè ngược về mức nước cũ!
          if (
            patch.liquidLevelMl !== undefined &&
            patch.baseLiquidLevelMl === undefined
          ) {
            nextState.baseLiquidLevelMl = patch.liquidLevelMl;
          }
          // Khi điều chỉnh nhiệt độ ngọn lửa (temperatureC), đồng bộ trạng thái đang đun (isHeating)
          if (
            patch.temperatureC !== undefined &&
            patch.isHeating === undefined
          ) {
            const customMod = htmlEquipmentModuleRegistry.getModule(inst.assetId);
            const minTemp = customMod?.moduleControls.min ?? 0;
            if (minTemp >= 0) {
              nextState.isHeating = patch.temperatureC > minTemp + 0.5;
            }
          }
          return {
            ...inst,
            instanceState: nextState,
          };
        });
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(draft),
        };
      });
      if (notificationMsg) {
        notify(notificationMsg, 'info');
      }
    },
    [reconcileCumulativeLabMeasurements, notify],
  );

  const handleToggleInstanceVisibility = useCallback(
    (instanceId: string) => {
      setScene((prev) => {
        const target = prev.instances.find((i) => i.instanceId === instanceId);
        const affectedDynIds = new Set<string>();
        if (target && target.visible) {
          if (
            target.instanceState.attachmentSlot === 'dynamometer-hook' &&
            target.instanceState.attachedToInstanceId
          ) {
            affectedDynIds.add(target.instanceState.attachedToInstanceId);
          }
          if (Array.isArray(target.instanceState.momentWeights)) {
            for (const mw of target.instanceState.momentWeights) {
              if (!mw.isAttached && mw.attachedDynamometerInstanceId) {
                affectedDynIds.add(mw.attachedDynamometerInstanceId);
              }
            }
          }
        }
        const draft = prev.instances.map((inst) => {
          if (inst.instanceId === instanceId) {
            return { ...inst, visible: !inst.visible };
          }
          if (affectedDynIds.has(inst.instanceId)) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                dynStbHoldForce: false,
                dynStbTargetForceN: 0,
              },
            };
          }
          return inst;
        });
        return {
          ...prev,
          instances: reconcileCumulativeLabMeasurements(draft),
        };
      });
    },
    [reconcileCumulativeLabMeasurements],
  );

  const handleToggleInstanceLock = useCallback((instanceId: string) => {
    setScene((prev) => ({
      ...prev,
      instances: prev.instances.map((inst) =>
        inst.instanceId === instanceId ? { ...inst, locked: !inst.locked } : inst,
      ),
    }));
  }, []);

  const handleDuplicateInstance = useCallback(
    (instanceId: string) => {
      const source = sceneInstancesRef.current.find(
        (i) => i.instanceId === instanceId,
      );
      if (!source) return;
      handleAddAssetToScene(source.assetId, [
        Number(Math.min(1.15, source.transform.positionM[0] + 0.09).toFixed(3)),
        0,
        Number(Math.min(0.325, source.transform.positionM[2] + 0.06).toFixed(3)),
      ]);
    },
    [handleAddAssetToScene],
  );

  const handleDeleteInstance = useCallback(
    (instanceId: string) => {
      const target = sceneInstancesRef.current.find(
        (i) => i.instanceId === instanceId,
      );
      setScene((prev) => {
        const affectedDynIds = new Set<string>();
        if (target) {
          if (
            target.instanceState.attachmentSlot === 'dynamometer-hook' &&
            target.instanceState.attachedToInstanceId
          ) {
            affectedDynIds.add(target.instanceState.attachedToInstanceId);
          }
          if (Array.isArray(target.instanceState.momentWeights)) {
            for (const mw of target.instanceState.momentWeights) {
              if (!mw.isAttached && mw.attachedDynamometerInstanceId) {
                affectedDynIds.add(mw.attachedDynamometerInstanceId);
              }
            }
          }
        }
        const remaining = prev.instances
          .filter((i) => i.instanceId !== instanceId)
          .map((item) => {
            if (item.instanceState.attachedToInstanceId === instanceId) {
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [
                    item.transform.positionM[0],
                    0,
                    item.transform.positionM[2],
                  ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                  attachedLocalOffset: null,
                },
              };
            }
            if (affectedDynIds.has(item.instanceId)) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  dynStbHoldForce: false,
                  dynStbTargetForceN: 0,
                },
              };
            }
            return item;
          });
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(remaining),
        };
      });
      if (selectedInstanceIdRef.current === instanceId) {
        setSelectedInstanceId(null);
      }
      labSoundEngine.play('ui-click', 0.8);
      if (target) {
        const label =
          target.customLabel ||
          assetsMap.get(target.assetId)?.name.vi ||
          target.assetId;
        notify(`Đã xóa "${label}" khỏi bàn thí nghiệm.`, 'info');
      }
    },
    [
      assetsMap,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );

  // Reset Scene: bàn TRỐNG (không khôi phục món demo của INITIAL_DEMO_SCENE).
  // Các vật mặc định của phòng (ổ điện âm sàn) dựng riêng trong LabViewport3D,
  // không phải instance nên vẫn giữ nguyên.
  const handleResetScene = useCallback(() => {
    const fresh = emptyBenchScene(sceneRepository.cloneInitialScene());
    setScene(fresh);
    setSelectedInstanceId(null);
    setViewMode('lab-scene');
    setStudentGuidedStep(1);
    setMeasuredMassG(null);
    setFinalVolumeCm3(null);
    notify('Đã đặt lại bàn thí nghiệm — bàn đang trống.', 'info');
  }, [notify]);

  // Switch Environment
  const handleSelectEnvironment = useCallback(
    (environmentId: string) => {
      const env = environmentRepository.getById(environmentId);
      if (!env) return;
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        environmentId,
      }));
      notify(`Đã đổi không gian sang "${env.name.vi}".`, 'success');
    },
    [notify],
  );

  // Switch Active Experiment
  const handleSelectExperiment = useCallback(
    (experimentId: string, preloadKit = false) => {
      const exp = experimentRepository.getById(experimentId);
      if (!exp) return;

      if (preloadKit) {
        const kit = kitRepository.getById(exp.recommendedKitId);
        if (kit) {
          handleLoadKitToScene(kit);
        }
      }

      setScene((prev) => ({
        ...prev,
        experimentId,
        environmentId: exp.recommendedEnvironmentId || prev.environmentId,
      }));
      if (experimentId === 'phys_ohms_law') {
        setIsLabInfoBarsVisible(true);
      }
      setCurrentStepIndex(0);
      setStudentGuidedStep(1);
      notify(`Đã chọn bài thực hành: "${exp.title}".`, 'info');
    },
    [handleLoadKitToScene, notify],
  );

  // Student Screen Navigation Handler
  const handleSelectStudentScreen = useCallback((screen: StudentScreenId) => {
    setStudentScreen(screen);
    if (screen === 'lab-room') {
      setViewMode('lab-scene');
    }
  }, []);

  // Xuất file báo cáo (PPT / HTML) — handler dùng chung cho cả thanh
  // thông tin mở rộng và dải thanh công cụ luôn hiện phía trên khung 3D.
  // SỬA (lỗi Preview vòng cuối 05/12/2026): 2 nút này trước đây chỉ nằm
  // trong form thanh thông tin (isLabInfoBarsVisible, mặc định ẩn) nên
  // mở phòng lab lên không thấy nút nào; nay thêm 2 nút gọn vào dải
  // thanh luôn hiện để xuất được ngay cả khi chưa lưu dự án.
  const buildProjectToExport = useCallback((): PersonalLabProject => {
    const cleanedTitle =
      draftProjectName.trim() ||
      activePersonalProject?.title ||
      activeExperiment?.title ||
      'Dự án Thí nghiệm Khoa học 3D';
    const exactSavedAt =
      lastSavedProjectTime || formatExactSaveDateTime(new Date());
    const snapshotJson = JSON.stringify(scene.instances);
    return activePersonalProject
      ? {
          ...activePersonalProject,
          title: cleanedTitle,
          createdAt: exactSavedAt,
          savedInstancesJson: snapshotJson,
        }
      : {
          projectId: `my-prj-${Date.now()}`,
          title: cleanedTitle,
          imageUrl: '',
          experimentId: scene.experimentId,
          createdAt: exactSavedAt,
          savedInstancesJson: snapshotJson,
        };
  }, [
    draftProjectName,
    activePersonalProject,
    activeExperiment,
    lastSavedProjectTime,
    scene,
  ]);

  const handleExportProjectToPptx = useCallback(async () => {
    const projectToExport = buildProjectToExport();
    try {
      const { exportProjectToPptx } = await import('./dich-vu/xuat-bao-cao-ppt');
      const fileName = await exportProjectToPptx({
        project: projectToExport,
        instances: scene.instances,
        assetsMap,
        experiment: activeExperiment,
        measuredMassG,
        initialVolumeCm3,
        finalVolumeCm3,
        objectVolumeCm3,
        densityGCm3,
      });
      labSoundEngine.play('success', { intensity: 0.8 });
      notify(
        `Đã xuất bản dự án "${projectToExport.title}" thành file PowerPoint (${fileName})!`,
        'success',
      );
    } catch {
      notify(
        'Không thể xuất bản file PowerPoint (.pptx). Vui lòng thử lại.',
        'error',
      );
    }
  }, [
    buildProjectToExport,
    scene.instances,
    assetsMap,
    activeExperiment,
    measuredMassG,
    initialVolumeCm3,
    finalVolumeCm3,
    objectVolumeCm3,
    densityGCm3,
    notify,
  ]);

  const handleExportProjectToHtml = useCallback(async () => {
    const projectToExport = buildProjectToExport();
    try {
      const { exportProjectToHtml } = await import('./dich-vu/xuat-bao-cao-html');
      const fileName = await exportProjectToHtml({
        project: projectToExport,
        instances: scene.instances,
        assetsMap,
        experiment: activeExperiment,
        measuredMassG,
        initialVolumeCm3,
        finalVolumeCm3,
        objectVolumeCm3,
        densityGCm3,
      });
      labSoundEngine.play('success', { intensity: 0.8 });
      notify(
        `Đã xuất bản dự án "${projectToExport.title}" thành file HTML (${fileName})!`,
        'success',
      );
    } catch {
      notify(
        'Không thể xuất bản file HTML. Vui lòng thử lại.',
        'error',
      );
    }
  }, [
    buildProjectToExport,
    scene.instances,
    assetsMap,
    activeExperiment,
    measuredMassG,
    initialVolumeCm3,
    finalVolumeCm3,
    objectVolumeCm3,
    densityGCm3,
    notify,
  ]);

  // LƯU / MỞ PHÒNG LAB 3D (file JSON) — Tran 06/12/2026: lưu cảnh lab đang
  // làm (bàn + dụng cụ đã đặt, vị trí, góc xoay, trạng thái bền) để mở lại
  // sau. Khác với "Xuất bản file HTML" (Cách E: báo cáo + trình xem tĩnh):
  // file này chỉ chứa trạng thái cảnh, không chứa trình xem. Nút xuất HTML
  // giữ nguyên y hệt, không đụng tới.
  const labSceneFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveLabScene = useCallback(() => {
    const json = serializeLabScene(scene);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = LAB_SCENE_FILE_NAME;
    link.click();
    URL.revokeObjectURL(downloadUrl);
    labSoundEngine.play('success', { intensity: 0.8 });
    notify(
      `Đã lưu phòng lab "${scene.name}" (${scene.instances.length} dụng cụ) thành file ${LAB_SCENE_FILE_NAME}.`,
      'success',
    );
  }, [scene, notify]);

  const handleOpenLabSceneFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Cho phép chọn lại cùng một file sau này.
      e.target.value = '';
      if (!file) return;
      let text = '';
      try {
        text = await file.text();
      } catch {
        notify('Không đọc được file. Hãy thử chọn lại file.', 'error');
        return;
      }
      const result = parseLabSceneFile(text, assetsMap);
      if (!result.ok) {
        notify(result.error, 'error');
        return;
      }
      const { data } = result;
      const environmentExists =
        data.environmentId !== null &&
        environments.some(
          (env) => env.environmentId === data.environmentId,
        );
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        name: data.name,
        environmentId: environmentExists
          ? (data.environmentId as string)
          : prev.environmentId,
        cameraPreset: data.cameraPreset ?? prev.cameraPreset,
        instances: data.instances,
      }));
      labSoundEngine.play('success', { intensity: 0.8 });
      const skippedNote =
        data.skippedInstanceCount > 0
          ? ` Đã bỏ qua ${data.skippedInstanceCount} món không có trong danh mục${
              data.skippedAssetIds.length > 0
                ? ` (${[...new Set(data.skippedAssetIds)].join(', ')})`
                : ''
            }.`
          : '';
      notify(
        `Đã mở phòng lab "${data.name}" — ${data.instances.length} dụng cụ đã đặt lên bàn.${skippedNote}`,
        'success',
      );
    },
    [assetsMap, environments, notify],
  );

  const handleToggleDetailedGuides = useCallback(
    () => setShowDetailedGuides((v) => !v),
    [],
  );
  const handleRequestExpandInspector = useCallback(
    () => setIsRightPanelCollapsed(false),
    [],
  );
  const handleRequestShowResultCard = useCallback((instanceId: string) => {
    setResultCardFocusRequest({
      instanceId,
      version: Date.now(),
    });
  }, []);
  const handleUpdateInstanceTransformSimple = useCallback(
    (
      id: string,
      pos: [number, number, number],
      rot: [number, number, number],
    ) => handleUpdateInstanceTransform(id, pos, rot),
    [handleUpdateInstanceTransform],
  );
  const handleDropAssetIntoScene = useCallback(
    (assetId: string, posM: [number, number, number]) =>
      handleAddAssetToScene(assetId, posM),
    [handleAddAssetToScene],
  );
  const handleAddAssetToTableDefault = useCallback(
    (assetId: string) => handleAddAssetToScene(assetId),
    [handleAddAssetToScene],
  );

  // =========================================================================
  // MẠNG LƯỚI NƠ-RON NHÂN QUẢ TRỌNG TÂM (NHẤP ĐÚP THIẾT BỊ -> DUYỆT LIÊN TỤC)
  // =========================================================================
  const handleOpenCausalNetworkFromDevice = useCallback(
    (
      assetId: string,
      _instanceId: string,
      forcedMode?: CausalNetworkDisplayMode,
    ) => {
      const asset = assetsMap.get(assetId);
      const node = resolveNeuralNode(assetId, asset);
      const focusId = node?.id ?? assetId;
      const effectiveMode = forcedMode ?? causalDisplayMode;
      if (forcedMode && forcedMode !== causalDisplayMode) {
        setCausalDisplayMode(forcedMode);
        try {
          window.localStorage.setItem('openlab_causal_display_mode_v1', forcedMode);
        } catch {
          // Ignore storage errors
        }
      }
      setCausalFocusNodeId(focusId);
      setCausalTrailNodeIds([focusId]);
      if (effectiveMode === 'network-canvas') {
        setNeuralModalTargetDeviceId(focusId);
        setIsSpatialCausalOpen(false);
        setIsNeuralModalMinimized(false);
        setShowNeuralNetworkModal(true);
      } else {
        setIsNeuralModalMinimized(false);
        setShowNeuralNetworkModal(false);
        setIsSpatialCausalOpen(true);
      }
    },
    [assetsMap, causalDisplayMode],
  );

  const handleTraverseCausalNode = useCallback(
    (nodeIdOrAssetId: string) => {
      const asset = assetsMap.get(nodeIdOrAssetId);
      const node = resolveNeuralNode(nodeIdOrAssetId, asset);
      const focusId = node?.id ?? nodeIdOrAssetId;
      const targetAssetId = node?.assetId ?? nodeIdOrAssetId;
      setCausalFocusNodeId(focusId);
      setCausalTrailNodeIds((prev) => pushCausalTrail(prev, focusId));
      const benchMatch = sceneInstancesRef.current.find(
        (inst) => inst.visible && inst.assetId === targetAssetId,
      );
      if (benchMatch) {
        handleSelectSceneInstance(benchMatch.instanceId);
      }
    },
    [assetsMap, handleSelectSceneInstance],
  );

  const handleJumpCausalTrailIndex = useCallback(
    (index: number) => {
      setCausalTrailNodeIds((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const sliced = prev.slice(0, index + 1);
        const targetId = sliced[sliced.length - 1];
        if (targetId) {
          setCausalFocusNodeId(targetId);
          const node = resolveNeuralNode(targetId);
          const targetAssetId = node?.assetId ?? targetId;
          const benchMatch = sceneInstancesRef.current.find(
            (inst) => inst.visible && inst.assetId === targetAssetId,
          );
          if (benchMatch) {
            handleSelectSceneInstance(benchMatch.instanceId);
          }
        }
        return sliced;
      });
    },
    [handleSelectSceneInstance],
  );

  const handleChangeCausalDisplayMode = useCallback(
    (mode: CausalNetworkDisplayMode) => {
      setCausalDisplayMode(mode);
      try {
        window.localStorage.setItem('openlab_causal_display_mode_v1', mode);
      } catch {
        // Ignore storage errors
      }
      if (mode === 'network-canvas') {
        setIsSpatialCausalOpen(false);
        setNeuralModalTargetDeviceId(causalFocusNodeId);
        setIsNeuralModalMinimized(false);
        setShowNeuralNetworkModal(true);
      } else {
        setIsNeuralModalMinimized(false);
        setShowNeuralNetworkModal(false);
        if (userRole === 'student' && studentScreen !== 'lab-room') {
          setStudentScreen('lab-room');
        }
        if (causalFocusNodeId) {
          setIsSpatialCausalOpen(true);
        }
      }
    },
    [causalFocusNodeId, studentScreen, userRole],
  );

  const handleCloseSpatialCausal = useCallback(() => {
    setIsSpatialCausalOpen(false);
  }, []);

  const handleSpawnDeviceKeepOpen = useCallback(
    (assetId: string, labelVi: string) => {
      if (userRole === 'student' && studentScreen !== 'lab-room') {
        setStudentScreen('lab-room');
      }
      handleAddAssetToScene(assetId);
      notify(
        `Đã lôi "${labelVi}" từ Mạng Nơ-ron ra bàn thí nghiệm 3D!`,
        'success',
      );
    },
    [handleAddAssetToScene, notify, studentScreen, userRole],
  );

  const handleSwitchModalToSpatialMode = useCallback(
    (focalNodeId: string, trail: string[]) => {
      setCausalDisplayMode('in-space');
      try {
        window.localStorage.setItem('openlab_causal_display_mode_v1', 'in-space');
      } catch {
        // Ignore storage errors
      }
      const nextTrail = trail.length > 0 ? trail : [focalNodeId];
      setCausalFocusNodeId(focalNodeId);
      setCausalTrailNodeIds(nextTrail);
      setShowNeuralNetworkModal(false);
      if (userRole === 'student' && studentScreen !== 'lab-room') {
        setStudentScreen('lab-room');
      }
      setIsSpatialCausalOpen(true);
      const node = resolveNeuralNode(focalNodeId);
      const targetAssetId = node?.assetId ?? focalNodeId;
      const benchMatch = sceneInstancesRef.current.find(
        (inst) => inst.visible && inst.assetId === targetAssetId,
      );
      if (benchMatch) {
        handleSelectSceneInstance(benchMatch.instanceId);
      }
    },
    [handleSelectSceneInstance, studentScreen, userRole],
  );

  const handleModalFocalNodeChange = useCallback(
    (focalNodeId: string, trail: string[]) => {
      setCausalFocusNodeId(focalNodeId);
      setCausalTrailNodeIds(trail);
    },
    [],
  );
  const handleToggleGrid = useCallback(() => setShowGrid((v) => !v), []);
  const handleToggleAxes = useCallback(() => setShowAxes((v) => !v), []);
  const handleToggleLabels = useCallback(() => setShowLabels((v) => !v), []);
  const handleToggleDimensions = useCallback(
    () => setShowDimensions((v) => !v),
    [],
  );
  const handleOpenAssetDetailModal = useCallback(
    (asset: AssetDefinition, editMode = false) => {
      setDetailModalEditMode(editMode);
      setStudentDetailModalAsset(asset);
    },
    [],
  );
  const handleOpenGlobalEquipmentLibrary = useCallback(
    () => setShowGlobalEquipmentModal(true),
    [],
  );
  const handleOpenTrashBin = useCallback(() => setShowTrashBinModal(true), []);
  const handleOpenHtmlModuleImporter = useCallback(() => {
    setHtmlUpdaterTargetAsset(null);
    setShowHtmlModuleImporterModal(true);
  }, []);
  const handleOpenHtmlUpdaterForAsset = useCallback(
    (asset: AssetDefinition) => {
      setHtmlUpdaterTargetAsset(asset);
      setShowHtmlModuleImporterModal(true);
    },
    [],
  );
  const handleOpenPhotoUpdaterForAsset = useCallback(
    (asset: AssetDefinition) => {
      setPhotoUpdaterTargetAsset(asset);
    },
    [],
  );
  const handleToggleExplorerCollapse = useCallback(
    () => setIsExplorerCollapsed((v) => !v),
    [],
  );

  // Teacher Section Navigation Handler
  const handleSelectNavSection = useCallback((section: NavSectionId) => {
    setActiveNavSection(section);
    if (section === 'overview') {
      setGovernanceModalMode('overview');
    } else if (section === 'governance') {
      setGovernanceModalMode('governance');
    } else if (section === 'library-3d') {
      setExplorerTab('equipment');
      setIsExplorerCollapsed(false);
    } else if (section === 'kits') {
      setExplorerTab('kits');
      setIsExplorerCollapsed(false);
    } else if (section === 'environments') {
      setExplorerTab('environments');
      setIsExplorerCollapsed(false);
    } else if (section === 'lab-workspace') {
      setGovernanceModalMode(null);
    }
  }, []);

  // Switch between Student and Teacher Roles
  const handleChangeUserRole = useCallback((nextRole: UserRoleMode) => {
    setUserRole(nextRole);
    if (nextRole === 'teacher') {
      setViewMode('lab-scene');
      setShowAxes(true);
    } else {
      setShowAxes(false);
      setShowDimensions(false);
      setGovernanceModalMode(null);
    }
  }, []);

  const handleToggleNeuralGuide = useCallback(() => {
    const next = neuralConnectionEngine.toggleGuideEnabled();
    setIsNeuralGuideEnabled(next);
    notify(
      next
        ? '🧠 Trợ lý Nơ-ron: ĐÃ BẬT (Hiện tia liên kết 3D & chỉ dẫn thao tác)'
        : '🧠 Trợ lý Nơ-ron: ĐÃ TẮT (Chế độ tự do / Đánh giá thi)',
      next ? 'success' : 'info',
    );
  }, [notify]);

  const handleOpenNeuralModal = useCallback(() => {
    setNeuralModalTargetDeviceId(null);
    setShowNeuralNetworkModal(true);
  }, []);

  const handleToggleDarkMode = useCallback(() => setIsDarkMode((v) => !v), []);
  const handleOpenStudentHelp = useCallback(
    () => setShowStudentHelpModal(true),
    [],
  );
  const handleGlobalSearchChange = useCallback((val: string) => {
    setSearchQuery(val);
    setExplorerTab((tab) => (tab !== 'equipment' ? 'equipment' : tab));
    setIsExplorerCollapsed((collapsed) => (collapsed ? false : collapsed));
  }, []);
  const handleQuickAddSelectedAsset = useCallback(() => {
    const targetId = activeInspectedAsset?.assetId ?? 'OL3D-EQP-BAL-0001';
    handleAddAssetToScene(targetId);
  }, [activeInspectedAsset, handleAddAssetToScene]);
  const handleSelectExperimentNoPreload = useCallback(
    (expId: string) => handleSelectExperiment(expId, false),
    [handleSelectExperiment],
  );

  return (
    <div
      className={`ol3d-app-shell w-full overflow-hidden flex flex-col transition-colors ${
        isDarkMode
          ? 'bg-[#0B121E] text-slate-100'
          : 'bg-[#D5E0ED] text-[#123059]'
      }`}
    >
      {/* A. Top Header Bar (~70px) with Library Toggle, Guide Toggle, Fullscreen Toggle & Dark Theme Toggle */}
      <TopNavBar
        userRole={userRole}
        studentScreen={studentScreen}
        activeSection={activeNavSection}
        globalSearch={searchQuery}
        headerProgressStep={headerProgressStep}
        isDarkMode={isDarkMode}
        isLibraryOpen={!isExplorerCollapsed}
        isGuideOpen={isStudentGuideOpen}
        isFullscreen={isViewportFullscreen}
        isNeuralGuideEnabled={isNeuralGuideEnabled}
        onToggleNeuralGuide={handleToggleNeuralGuide}
        onOpenNeuralModal={handleOpenNeuralModal}
        onToggleDarkMode={handleToggleDarkMode}
        onToggleLibraryPanel={handleToggleLibrarySidebar}
        onToggleGuidePanel={handleToggleStudentGuide}
        onToggleFullscreen={handleToggleViewportFullscreen}
        onChangeHeaderProgressStep={handleChangeHeaderProgressStep}
        onResetLab={handleResetScene}
        onChangeUserRole={handleChangeUserRole}
        onSelectStudentScreen={handleSelectStudentScreen}
        onOpenStudentHelp={handleOpenStudentHelp}
        onOpenHtmlModuleImporter={handleOpenHtmlModuleImporter}
        onSelectSection={handleSelectNavSection}
        onGlobalSearchChange={handleGlobalSearchChange}
        recentSearches={recentSearches}
        onCommitSearch={handleRecordRecentSearch}
        onSelectRecentSearch={handleSelectRecentSearch}
        onRemoveRecentSearch={handleRemoveRecentSearch}
        onClearRecentSearches={handleClearRecentSearches}
        onQuickAddSelectedAsset={handleQuickAddSelectedAsset}
        notificationCount={recentLogs.length}
        recentLogs={recentLogs}
      />

      {/* =====================================================================
          MODE 1: STUDENT MODE — Official Reference 6-Region Desktop Layout
         ===================================================================== */}
      {userRole === 'student' ? (
        <div
          className={`flex-1 flex min-h-0 overflow-hidden relative transition-colors ${
            isDarkMode ? 'bg-[#0B121E]' : 'bg-[#D5E0ED]'
          }`}
        >
          {/* SCREEN 0: MÀN HÌNH TRANG CHỦ (HOME DASHBOARD VỚI 2 KHỐI CHỨC NĂNG) */}
          {studentScreen === 'home' && (
            <StudentHomeDashboardView
              projectsCount={personalProjects.length}
              experimentsCount={experiments.length}
              scienceInLifeCount={scienceInLifeProjects.length}
              isDarkMode={isDarkMode}
              onSelectProjectManager={() =>
                handleSelectStudentScreen('lab-projects')
              }
              onSelectScienceInLife={() =>
                handleSelectStudentScreen('science-in-life')
              }
            />
          )}

          {/* SCREEN 0B: KHOA HỌC TRONG ĐỜI SỐNG */}
          {studentScreen === 'science-in-life' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center text-sm font-bold text-slate-400">
                  Đang tải Khoa học trong đời sống...
                </div>
              }
            >
              <ScienceInLifeHubView
              projects={scienceInLifeProjects}
              isDarkMode={isDarkMode}
              onBackToHome={() => handleSelectStudentScreen('home')}
              onAddProject={(newProject) => {
                setScienceInLifeProjects((prev) => [newProject, ...prev]);
                notify(
                  `Đã duyệt (${newProject.validationScore}) và lưu dự án "${newProject.title}"!`,
                  'success',
                );
              }}
              onUpdateProject={(updatedProject) => {
                setScienceInLifeProjects((prev) =>
                  prev.map((item) =>
                    item.projectId === updatedProject.projectId
                      ? updatedProject
                      : item,
                  ),
                );
                notify(
                  `Đã cập nhật thông tin dự án "${updatedProject.title}".`,
                  'success',
                );
              }}
              onDeleteProject={(projectId) => {
                const target = scienceInLifeProjects.find(
                  (item) => item.projectId === projectId,
                );
                if (
                  typeof window !== 'undefined' &&
                  DEFAULT_SCIENCE_IN_LIFE_PROJECTS.some(
                    (def) => def.projectId === projectId,
                  )
                ) {
                  try {
                    const prevRaw = window.localStorage.getItem(
                      SCIENCE_IN_LIFE_DELETED_DEFAULTS_KEY,
                    );
                    const prevIds: string[] = prevRaw
                      ? JSON.parse(prevRaw)
                      : [];
                    if (!prevIds.includes(projectId)) {
                      window.localStorage.setItem(
                        SCIENCE_IN_LIFE_DELETED_DEFAULTS_KEY,
                        JSON.stringify([...prevIds, projectId]),
                      );
                    }
                  } catch {
                    // Ignore storage error
                  }
                }
                setScienceInLifeProjects((prev) =>
                  prev.filter((item) => item.projectId !== projectId),
                );
                notify(
                  target
                    ? `Đã xóa dự án "${target.title}".`
                    : 'Đã xóa dự án ứng dụng.',
                  'info',
                );
              }}
            />
            </Suspense>
          )}

          {/* SCREEN 1: QUẢN LÝ DỰ ÁN THÍ NGHIỆM 3D TOÀN CHIỀU RỘNG */}
          {studentScreen === 'lab-projects' && (
            <StudentPersonalProjectsView
              projects={personalProjects}
              experiments={experiments}
              kits={kits}
              assetsMap={assetsMap}
              isDarkMode={isDarkMode}
              onBackToHomeDashboard={() => handleSelectStudentScreen('home')}
              onCreateProject={(newProj, openImmediately) => {
                setPersonalProjects((prev) => [newProj, ...prev]);
                setActivePersonalProject(newProj);
                setDraftProjectName(newProj.title);
                notify(
                  `Đã lưu dự án "${newProj.title}" (${newProj.createdAt})!`,
                  'success',
                );
                if (openImmediately) {
                  handleSelectStudentScreen('lab-room');
                }
              }}
              onUpdateProjectImage={(projectId, newImageUrl) => {
                setPersonalProjects((prev) =>
                  prev.map((p) =>
                    p.projectId === projectId
                      ? { ...p, imageUrl: newImageUrl }
                      : p,
                  ),
                );
                setActivePersonalProject((prev) =>
                  prev && prev.projectId === projectId
                    ? { ...prev, imageUrl: newImageUrl }
                    : prev,
                );
                notify(
                  'Đã tải lên và cập nhật hình ảnh minh họa cho thẻ dự án!',
                  'success',
                );
              }}
              onDeleteProject={(projectId) => {
                setPersonalProjects((prev) =>
                  prev.filter((p) => p.projectId !== projectId),
                );
                if (activePersonalProject?.projectId === projectId) {
                  setActivePersonalProject(null);
                  setDraftProjectName('');
                }
              }}
              onOpenProjectIn3DWorkbench={(project) => {
                setActivePersonalProject(project);
                setDraftProjectName(project.title);
                setIsProjectNameConfirmed(true);
                setLastSavedProjectTime(project.createdAt);
                if (project.savedInstancesJson) {
                  try {
                    const parsedInstances = JSON.parse(
                      project.savedInstancesJson,
                    );
                    if (Array.isArray(parsedInstances)) {
                      const filteredInstances = (
                        parsedInstances as SceneInstance[]
                      ).filter(
                        (inst) =>
                          inst &&
                          typeof inst.assetId === 'string' &&
                          !PERMANENTLY_REMOVED_ASSET_IDS.has(inst.assetId),
                      );
                      setScene((prev) => ({
                        ...prev,
                        sceneRevision: prev.sceneRevision + 1,
                        instances: filteredInstances,
                      }));
                    }
                  } catch {
                    // Ignore invalid snapshot
                  }
                } else if (project.experimentId) {
                  handleSelectExperiment(project.experimentId, false);
                }
                handleSelectStudentScreen('lab-room');
                notify(
                  `Đang mở dự án "${project.title}" (Lưu lúc: ${project.createdAt}).`,
                  'info',
                );
              }}
              onEnterFree3DWorkbench={() => {
                // Mở Phòng thí nghiệm với bàn trống để tự do kéo thả dụng cụ 3D
                setScene((prev) => emptyBenchScene(prev));
                setSelectedInstanceId(null);
                setMeasuredMassG(null);
                setFinalVolumeCm3(null);
                setActivePersonalProject(null);
                setDraftProjectName('');
                setIsProjectNameConfirmed(false);
                setLastSavedProjectTime('');
                handleSelectStudentScreen('lab-room');
                setTimeout(() => {
                  projectNameInputRef.current?.focus();
                }, 80);
                notify(
                  'Đã mở Phòng thí nghiệm với bàn trống. Nhập Tên dự án, bấm dấu tick xác nhận và Lưu!',
                  'info',
                );
              }}
              onStartExperiment={(expId) => {
                handleSelectExperiment(expId, true);
                handleSelectStudentScreen('lab-room');
              }}
              onOpenMyKits={() => handleSelectStudentScreen('my-kits')}
              onOpenHelp={() => setShowStudentHelpModal(true)}
              onExportProjectPptxSuccess={(fileName, projectTitle) => {
                labSoundEngine.play('success', { intensity: 0.75 });
                notify(
                  `Đã xuất bản dự án "${projectTitle}" thành file PowerPoint (${fileName})!`,
                  'success',
                );
              }}
              onExportProjectHtmlSuccess={(fileName, projectTitle) => {
                labSoundEngine.play('success', { intensity: 0.75 });
                notify(
                  `Đã xuất bản dự án "${projectTitle}" thành file HTML (${fileName})! Mở file bằng trình duyệt để xem 3D xoay được.`,
                  'success',
                );
              }}
            />
          )}

          {/* SCREEN 2: STUDENT MY KITS SCREEN */}
          {studentScreen === 'my-kits' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center text-sm font-bold text-slate-400">
                  Đang tải bộ dụng cụ...
                </div>
              }
            >
              <StudentKitsView
                kits={kits}
                assetsMap={assetsMap}
                onBackHome={() => handleSelectStudentScreen('lab-projects')}
                onSelectKitAndStartLab={(kit) => {
                  handleLoadKitToScene(kit);
                  handleSelectStudentScreen('lab-room');
                }}
              />
            </Suspense>
          )}

          {/* SCREEN 3: REFERENCE 6-REGION LABORATORY WORKSPACE (PHÒNG THÍ NGHIỆM 3D) */}
          {studentScreen === 'lab-room' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center text-sm font-bold text-slate-400">
                  Đang tải không gian phòng thí nghiệm 3D...
                </div>
              }
            >
              <div
                id="lab-3d-workspace"
                className="flex-1 flex gap-1.5 md:gap-2.5 p-1.5 md:p-2.5 min-w-0 min-h-0 overflow-hidden relative"
              >
              {/* B. Left Column: Thư viện (290 px, thu gọn tự động trên điện thoại, mở/ẩn linh hoạt cả trong chế độ Toàn màn hình) */}
              {(!isViewportFullscreen || !isExplorerCollapsed) && (
                <StudentEquipmentSidebar
                  assets={allAssets}
                  presentAssetIds={presentAssetIdsSet}
                  selectedAssetId={activeInspectedAsset?.assetId ?? null}
                  requiredAssetIds={requiredExperimentAssetIdsSet}
                  isExploreOnlyMode={false}
                  isDarkMode={isDarkMode}
                  isCollapsed={isExplorerCollapsed}
                  searchQuery={searchQuery}
                  recentSearches={recentSearches}
                  onSearchChange={setSearchQuery}
                  onCommitSearch={handleRecordRecentSearch}
                  onSelectRecentSearch={handleSelectRecentSearch}
                  onRemoveRecentSearch={handleRemoveRecentSearch}
                  onClearRecentSearches={handleClearRecentSearches}
                  onToggleCollapse={handleToggleLibrarySidebar}
                  onSelectAsset={handleSelectCatalogAsset}
                  onAddAssetToTable={handleAddAssetToTableDefault}
                  onInspectAssetDetail={handleOpenAssetDetailModal}
                  onOpenHtmlModuleImporter={handleOpenHtmlModuleImporter}
                  onOpenHtmlUpdaterForAsset={handleOpenHtmlUpdaterForAsset}
                  onOpenPhotoUpdaterForAsset={handleOpenPhotoUpdaterForAsset}
                  onDeleteAsset={handleDeleteCatalogAsset}
                  onOpenGlobalEquipmentLibrary={handleOpenGlobalEquipmentLibrary}
                  onSpawnDcWire={handleSpawnDcWireWithColor}
                />
              )}

              {/* Host Equipment Real Photo Slide-over Panel (240 × 240, 1:1 contain — Mục 4.3) */}
              <EquipmentPreviewPanel
                assetsMap={assetsMap}
                selectedAsset={activeInspectedAsset}
                isSidebarCollapsed={isExplorerCollapsed}
                isDarkMode={isDarkMode}
                onAddAssetToTable={handleAddAssetToTableDefault}
                onInspectAssetDetail={handleOpenAssetDetailModal}
                onOpenHtmlUpdaterForAsset={handleOpenHtmlUpdaterForAsset}
                onOpenPhotoUpdaterForAsset={handleOpenPhotoUpdaterForAsset}
              />

              {/* Right Main Workspace: Upper Row (3D Viewport) + Optional Top/Bottom Info Bars */}
              <div className="flex-1 flex flex-col gap-1.5 md:gap-2 min-w-0 min-h-0 overflow-hidden relative">
                {/* THANH QUẢN LÝ DỰ ÁN Ở PHÍA TRÊN GIAO DIỆN BÀN THÍ NGHIỆM 3D — Mặc định ẩn, chỉ hiện khi bấm Hiện */}
                {!isViewportFullscreen && !isLabInfoBarsVisible && (
                  <div className="flex items-center justify-between gap-2 px-2 md:px-2.5 py-1 rounded-[10px] bg-[#0B1528]/90 border border-slate-800/80 text-xs text-slate-300 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleSelectStudentScreen('home')}
                        className="hidden md:flex px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Home className="w-3 h-3 text-sky-400" />
                        <span>Trang chủ</span>
                      </button>
                      <span className="text-[11px] text-slate-300 truncate md:hidden">
                        2 ngón: Zoom · Kéo: Di chuyển · Đúp: Nâng/Xoay
                      </span>
                      <span className="text-[11px] text-slate-400 hidden md:inline">
                        Các thanh thông tin đang thu gọn để mở rộng tối đa phòng thí nghiệm 3D
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsLabInfoBarsVisible(true)}
                        className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-[11px] md:text-[11.5px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                      >
                        <span className="md:hidden">Tiện ích</span>
                        <span className="hidden md:inline">
                          Hiện Thanh Thông Tin &amp; Tiện Ích
                        </span>
                      </button>
                    </div>
                  </div>
                )}
                {!isViewportFullscreen && isLabInfoBarsVisible && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanedTitle = draftProjectName.trim();
                      if (!cleanedTitle) {
                        projectNameInputRef.current?.focus();
                        notify(
                          'Vui lòng nhập Tên dự án trước khi bấm nút Lưu!',
                          'warning',
                        );
                        return;
                      }
                      const exactSavedAt = formatExactSaveDateTime(new Date());
                      const snapshotJson = JSON.stringify(scene.instances);
                      setIsProjectNameConfirmed(true);
                      setLastSavedProjectTime(exactSavedAt);

                      if (
                        activePersonalProject &&
                        activePersonalProject.title.toLowerCase() ===
                          cleanedTitle.toLowerCase()
                      ) {
                        const updatedProject: PersonalLabProject = {
                          ...activePersonalProject,
                          title: cleanedTitle,
                          createdAt: exactSavedAt,
                          savedInstancesJson: snapshotJson,
                        };
                        setPersonalProjects((prev) =>
                          prev.map((p) =>
                            p.projectId === updatedProject.projectId
                              ? updatedProject
                              : p,
                          ),
                        );
                        setActivePersonalProject(updatedProject);
                        labSoundEngine.play('success', { intensity: 0.8 });
                        notify(
                          `Đã lưu dự án "${cleanedTitle}" (${exactSavedAt})!`,
                          'success',
                        );
                      } else {
                        const newProject: PersonalLabProject = {
                          projectId: `my-prj-${Date.now()}`,
                          title: cleanedTitle,
                          imageUrl: '',
                          experimentId: scene.experimentId,
                          createdAt: exactSavedAt,
                          savedInstancesJson: snapshotJson,
                        };
                        setPersonalProjects((prev) => [newProject, ...prev]);
                        setActivePersonalProject(newProject);
                        labSoundEngine.play('success', { intensity: 0.8 });
                        notify(
                          `Đã lưu dự án "${cleanedTitle}" (${exactSavedAt})! Vào "Danh sách dự án" để tải ảnh minh họa.`,
                          'success',
                        );
                      }
                    }}
                    className={`rounded-[12px] px-3 py-2 border flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                      isDarkMode
                        ? 'bg-[#0F1E36] border-[#264B82] text-white'
                        : 'bg-white border-[#C5DCFA] text-[#09234C] shadow-2xs'
                    }`}
                  >
                    {lastSavedProjectTime && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-mono font-bold border flex items-center gap-1 ${
                            isDarkMode
                              ? 'bg-[#091528] border-[#2C528C] text-[#6EE7B7]'
                              : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#047857]'
                          }`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>Đã lưu: {lastSavedProjectTime}</span>
                        </span>
                      </div>
                    )}

                    {/* Cụm bên phải: Ô nhập "Tên dự án" + Nút xác nhận (dấu tick) + Nút "Lưu" */}
                    <div className="flex items-center gap-1.5 flex-1 min-w-[260px] justify-end flex-wrap sm:flex-nowrap">
                      <div className="relative flex-1 min-w-[170px] flex items-center">
                        <input
                          ref={projectNameInputRef}
                          type="text"
                          value={draftProjectName}
                          onChange={(e) => {
                            setDraftProjectName(e.target.value);
                            setIsProjectNameConfirmed(false);
                          }}
                          placeholder="Tên dự án (VD: Khúc xạ ánh sáng)..."
                          aria-label="Tên dự án"
                          className={`w-full px-3 py-1.5 rounded-[8px] border text-[13.5px] font-bold focus:outline-none transition-colors ${
                            isProjectNameConfirmed
                              ? isDarkMode
                                ? 'bg-[#091F1B] border-[#34D399] text-white'
                                : 'bg-[#F0FDF4] border-[#059669] text-[#09234C]'
                              : isDarkMode
                                ? 'bg-[#091528] border-[#2C528C] focus:border-[#38BDF8] text-white placeholder:text-slate-400'
                                : 'bg-[#F7FAFF] border-[#9EC5F8] focus:border-[#1E6BFF] text-[#09234C] placeholder:text-slate-400'
                          }`}
                        />
                      </div>

                      {/* NÚT XÁC NHẬN TÊN DỰ ÁN (DẤU TICK ✓) */}
                      <button
                        type="button"
                        onClick={() => {
                          const cleaned = draftProjectName.trim();
                          if (!cleaned) {
                            projectNameInputRef.current?.focus();
                            notify(
                              'Vui lòng nhập Tên dự án trước khi bấm dấu tick xác nhận!',
                              'warning',
                            );
                            return;
                          }
                          setDraftProjectName(cleaned);
                          setIsProjectNameConfirmed(true);
                          labSoundEngine.play('ui-click', { intensity: 0.65 });
                          notify(
                            `Đã xác nhận tên dự án: "${cleaned}". Bấm "Lưu" để ghi nhận thời gian lưu!`,
                            'info',
                          );
                        }}
                        title="Xác nhận Tên dự án (Dấu tick)"
                        aria-label="Xác nhận Tên dự án"
                        className={`p-2 rounded-[8px] border font-extrabold flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          isProjectNameConfirmed
                            ? 'bg-[#059669] border-[#34D399] text-white shadow-2xs'
                            : isDarkMode
                              ? 'bg-[#152A4A] hover:bg-[#1E3B68] border-[#2C528C] text-emerald-300'
                              : 'bg-[#EAF3FF] hover:bg-[#D8E8FF] border-[#9EC5F8] text-[#059669]'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </button>

                      {/* NÚT LƯU DỰ ÁN */}
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-[8px] bg-[#1E6BFF] hover:bg-[#1557D6] text-white text-[13px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
                        title="Lưu dự án kèm Tên dự án và Thời gian (ngày, giờ) lưu cụ thể"
                      >
                        <Save className="w-4 h-4" />
                        <span>Lưu</span>
                      </button>

                      {/* NÚT [📊 Xuất bản file PPT] NGAY TRÊN BÀN THÍ NGHIỆM 3D */}
                      <button
                        type="button"
                        onClick={handleExportProjectToPptx}
                        className={`px-3 py-1.5 rounded-[8px] border text-[12.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs ${
                          isDarkMode
                            ? 'bg-[#13284A] hover:bg-[#1E6BFF] border-[#38BDF8]/70 text-[#7DD3FC] hover:text-white'
                            : 'bg-[#F0F7FF] hover:bg-[#1E6BFF] border-[#1E6BFF] text-[#09234C] hover:text-white'
                        }`}
                        title="Đóng gói cấu hình dự án hiện tại và tải xuống thành file PowerPoint (.pptx) độc lập"
                      >
                        <span role="img" aria-hidden="true">
                          📊
                        </span>
                        <span>Xuất bản file PPT</span>
                      </button>

                      {/* NÚT [🌐 Xuất bản file HTML] NGAY TRÊN BÀN THÍ NGHIỆM 3D — kèm số đo live */}
                      <button
                        type="button"
                        onClick={handleExportProjectToHtml}
                        className={`px-3 py-1.5 rounded-[8px] border text-[12.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs ${
                          isDarkMode
                            ? 'bg-[#13284A] hover:bg-[#1E6BFF] border-[#38BDF8]/70 text-[#7DD3FC] hover:text-white'
                            : 'bg-[#F0F7FF] hover:bg-[#1E6BFF] border-[#1E6BFF] text-[#09234C] hover:text-white'
                        }`}
                        title="Đóng gói cấu hình dự án hiện tại và tải xuống thành file HTML độc lập (kèm số đo đã cân/đo trong buổi làm)"
                      >
                        <span role="img" aria-hidden="true">
                          🌐
                        </span>
                        <span>Xuất bản file HTML</span>
                      </button>

                      {/* NÚT [💾 Lưu phòng lab] — lưu cảnh 3D (bàn + dụng cụ đã đặt) thành file JSON để mở lại sau */}
                      <button
                        type="button"
                        onClick={handleSaveLabScene}
                        className={`px-3 py-1.5 rounded-[8px] border text-[12.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs ${
                          isDarkMode
                            ? 'bg-[#13284A] hover:bg-[#1E6BFF] border-[#38BDF8]/70 text-[#7DD3FC] hover:text-white'
                            : 'bg-[#F0F7FF] hover:bg-[#1E6BFF] border-[#1E6BFF] text-[#09234C] hover:text-white'
                        }`}
                        title="Lưu toàn bộ phòng lab hiện tại (bàn + dụng cụ đã đặt, vị trí, góc xoay, trạng thái) thành file phong-lab-3d.json để mở lại sau"
                      >
                        <span role="img" aria-hidden="true">
                          💾
                        </span>
                        <span>Lưu phòng lab</span>
                      </button>

                      {/* NÚT [📂 Mở phòng lab] — nạp file JSON đã lưu, thay cảnh hiện tại bằng cảnh trong file */}
                      <button
                        type="button"
                        onClick={() => labSceneFileInputRef.current?.click()}
                        className={`px-3 py-1.5 rounded-[8px] border text-[12.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs ${
                          isDarkMode
                            ? 'bg-[#13284A] hover:bg-[#1E6BFF] border-[#38BDF8]/70 text-[#7DD3FC] hover:text-white'
                            : 'bg-[#F0F7FF] hover:bg-[#1E6BFF] border-[#1E6BFF] text-[#09234C] hover:text-white'
                        }`}
                        title="Mở file phong-lab-3d.json đã lưu để nạp lại phòng lab (bàn + dụng cụ đã đặt)"
                      >
                        <span role="img" aria-hidden="true">
                          📂
                        </span>
                        <span>Mở phòng lab</span>
                      </button>
                      <input
                        ref={labSceneFileInputRef}
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        aria-hidden="true"
                        tabIndex={-1}
                        onChange={handleOpenLabSceneFile}
                      />

                      <button
                        type="button"
                        onClick={() => setIsLabInfoBarsVisible(false)}
                        className="px-2.5 py-1.5 rounded-[8px] border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[12px] font-bold cursor-pointer shrink-0"
                        title="Ẩn thanh thông tin dự án và thanh tiện ích bên dưới"
                      >
                        Ẩn thanh thông tin
                      </button>
                    </div>
                  </form>
                )}

                {/* Upper Row: Center 3D Viewport mở rộng toàn bộ chiều rộng (Full-Width, đã gỡ bỏ hoàn toàn Khung Hướng dẫn bên phải) */}
                <div className="flex-1 w-full flex gap-1.5 md:gap-2.5 min-w-0 min-h-0 overflow-hidden relative">
                  <main className="flex-1 w-full flex flex-col min-w-0 min-h-0 overflow-hidden">
                    <LabViewport3D
                      instances={scene.instances}
                      assetsMap={assetsMap}
                      allAssets={allAssets}
                      selectedInstanceId={selectedInstanceId}
                      selectedCatalogAsset={activeInspectedAsset}
                      onSelectCatalogAsset={handleSelectCatalogAsset}
                      environment={activeEnvironment}
                      environments={environments}
                      isStudentMode={true}
                      isNeuralGuideEnabled={isNeuralGuideEnabled}
                      causalFocusNodeId={causalFocusNodeId}
                      causalTrailNodeIds={causalTrailNodeIds}
                      causalDisplayMode={causalDisplayMode}
                      isSpatialCausalOpen={isSpatialCausalOpen}
                      onOpenCausalNetworkFromDevice={handleOpenCausalNetworkFromDevice}
                      onTraverseCausalNode={handleTraverseCausalNode}
                      onJumpCausalTrailIndex={handleJumpCausalTrailIndex}
                      onChangeCausalDisplayMode={handleChangeCausalDisplayMode}
                      onCloseSpatialCausal={handleCloseSpatialCausal}
                      toolMode={toolMode}
                      viewMode={viewMode}
                      showGrid={showGrid}
                      showAxes={showAxes}
                      showLabels={showLabels}
                      showDimensions={showDimensions}
                      showDetailedGuides={showDetailedGuides}
                      onToggleDetailedGuides={handleToggleDetailedGuides}
                      isFullscreen={isViewportFullscreen}
                      isDarkMode={isDarkMode}
                      isGuideOpen={false}
                      onToggleGuide={handleToggleStudentGuide}
                      isLibraryOpen={!isExplorerCollapsed}
                      onToggleLibrary={handleToggleLibrarySidebar}
                      equipmentCount={allAssets.length}
                      onSelectInstance={handleSelectSceneInstance}
                      onReactionCompletedChange={setCompletedReactionVesselId}
                      onRequestExpandInspector={handleRequestExpandInspector}
                      resultCardRequest={resultCardFocusRequest}
                      onRequestShowResultCard={handleRequestShowResultCard}
                      onUpdateInstanceTransform={handleUpdateInstanceTransformSimple}
                      onPhysicalDockInteraction={handlePhysicalDockInteraction}
                      onPhPaperTearStrip={handlePhPaperTearStrip}
                      onLitmusTearStrip={handleLitmusTearStrip}
                      onNaClSpawnEquipment={handleNaClSpawnEquipment}
                      onQuickLabAction={handleQuickLabAction}
                      onUpdateInstanceState={handleUpdateInstanceState}
                      onDispenseWaterVolume={handleDispenseWaterVolume}
                      onRealtimeTiltPour={handleRealtimeTiltPour}
                      onDropAssetIntoScene={handleDropAssetIntoScene}
                      dcWireSpawnRequests={dcWireSpawnRequests}
                      dcWireSpawnColorHex={dcWireSpawnColorHex}
                      dcWireSpawnPositionXZ={dcWireSpawnPositionXZ}
                      onCircuitSolverResultChange={handleCircuitSolverResultChange}
                      onToolModeChange={setToolMode}
                      onViewModeChange={setViewMode}
                      onToggleGrid={handleToggleGrid}
                      onToggleAxes={handleToggleAxes}
                      onToggleLabels={handleToggleLabels}
                      onToggleDimensions={handleToggleDimensions}
                      onToggleFullscreen={handleToggleViewportFullscreen}
                      onResetScene={handleResetScene}
                      onSelectEnvironment={handleSelectEnvironment}
                      onNotify={notify}
                      onOpenAssetDetailModal={handleOpenAssetDetailModal}
                      onAddAssetToTable={handleAddAssetToTableDefault}
                      onOpenGlobalEquipmentLibrary={handleOpenGlobalEquipmentLibrary}
                      trashedCount={trashedItems.length}
                      onOpenTrashBin={handleOpenTrashBin}
                    />
                  </main>
                </div>

                {/* F. Bottom Row: Smart Quick-Utility Toolbar — Chỉ hiển thị khi bấm Hiện Thanh Thông Tin */}
                {viewMode !== 'single-asset' && isLabInfoBarsVisible && (
                    <StudentBottomPanelsRow
                      measuredMassG={measuredMassG}
                      initialVolumeCm3={initialVolumeCm3}
                      finalVolumeCm3={finalVolumeCm3}
                      objectVolumeCm3={objectVolumeCm3}
                      densityGCm3={densityGCm3}
                      isDarkMode={isDarkMode}
                      isFullscreen={isViewportFullscreen}
                      showDetailedGuides={showDetailedGuides}
                      onToggleDetailedGuides={handleToggleDetailedGuides}
                      guidedStep={studentGuidedStep}
                      onChangeGuidedStep={handleChangeStudentGuidedStep}
                      onQuickWeighSpecimen={handleQuickWeighSpecimen}
                      onQuickSubmergeSpecimen={handleQuickSubmergeSpecimen}
                      selectedAsset={activeInspectedAsset}
                      experiments={experiments}
                      activeExperiment={activeExperiment}
                      onSelectExperiment={handleSelectExperimentNoPreload}
                      onAddAssetToTable={handleAddAssetToTableDefault}
                      circuitSolverResult={liveCircuitSolverResult}
                      airTemperatureC={liveAirTemperatureC}
                    />
                  )}
              </div>
              </div>
            </Suspense>
          )}
        </div>
      ) : (
        /* =====================================================================
           MODE 2: TEACHER / ADMIN MODE
           ===================================================================== */
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-sm font-bold text-slate-400 bg-[#0B0F17]">
              Đang tải không gian giáo viên 3D...
            </div>
          }
        >
        <div className="flex-1 flex min-h-0 overflow-hidden relative bg-[#0B0F17] text-slate-100">
          {(!isViewportFullscreen || !isExplorerCollapsed) && (
            <AssetExplorerPanel
              activeTab={explorerTab}
              onTabChange={setExplorerTab}
              assets={filteredAssets}
              categories={categories}
              kits={kits}
              environments={environments}
              selectedCatalogAssetId={activeInspectedAsset?.assetId ?? null}
              activeEnvironmentId={scene.environmentId}
              searchQuery={searchQuery}
              recentSearches={recentSearches}
              selectedSubject={selectedSubject}
              selectedCategory={selectedCategory}
              selectedVerification={selectedVerification}
              selectedFormat={selectedFormat}
              isCollapsed={isExplorerCollapsed}
              onToggleCollapse={handleToggleExplorerCollapse}
              onSearchChange={setSearchQuery}
              onCommitSearch={handleRecordRecentSearch}
              onSelectRecentSearch={handleSelectRecentSearch}
              onRemoveRecentSearch={handleRemoveRecentSearch}
              onClearRecentSearches={handleClearRecentSearches}
              onSubjectChange={setSelectedSubject}
              onCategoryChange={setSelectedCategory}
              onVerificationChange={setSelectedVerification}
              onFormatChange={setSelectedFormat}
              onSelectCatalogAsset={handleSelectCatalogAsset}
              onAddAssetToScene={handleAddAssetToTableDefault}
              onBatchAddAssetsToScene={handleBatchAddAssetsToScene}
              onLoadKitToScene={handleLoadKitToScene}
              onSelectEnvironment={handleSelectEnvironment}
              onDeleteCatalogAsset={handleDeleteCatalogAsset}
            />
          )}

          <EquipmentPreviewPanel
            assetsMap={assetsMap}
            selectedAsset={activeInspectedAsset}
            isSidebarCollapsed={isExplorerCollapsed}
            isDarkMode={true}
            onAddAssetToTable={handleAddAssetToTableDefault}
            onInspectAssetDetail={handleOpenAssetDetailModal}
            onOpenHtmlUpdaterForAsset={handleOpenHtmlUpdaterForAsset}
            onOpenPhotoUpdaterForAsset={handleOpenPhotoUpdaterForAsset}
          />

          <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <LabViewport3D
              instances={scene.instances}
              assetsMap={assetsMap}
              allAssets={allAssets}
              selectedInstanceId={selectedInstanceId}
              selectedCatalogAsset={activeInspectedAsset}
              onSelectCatalogAsset={handleSelectCatalogAsset}
              environment={activeEnvironment}
              environments={environments}
              isStudentMode={false}
              isNeuralGuideEnabled={isNeuralGuideEnabled}
              causalFocusNodeId={causalFocusNodeId}
              causalTrailNodeIds={causalTrailNodeIds}
              causalDisplayMode={causalDisplayMode}
              isSpatialCausalOpen={isSpatialCausalOpen}
              onOpenCausalNetworkFromDevice={handleOpenCausalNetworkFromDevice}
              onTraverseCausalNode={handleTraverseCausalNode}
              onJumpCausalTrailIndex={handleJumpCausalTrailIndex}
              onChangeCausalDisplayMode={handleChangeCausalDisplayMode}
              onCloseSpatialCausal={handleCloseSpatialCausal}
              toolMode={toolMode}
              viewMode={viewMode}
              showGrid={showGrid}
              showAxes={showAxes}
              showLabels={showLabels}
              showDimensions={showDimensions}
              showDetailedGuides={showDetailedGuides}
              onToggleDetailedGuides={handleToggleDetailedGuides}
              isFullscreen={isViewportFullscreen}
              isDarkMode={true}
              isLibraryOpen={!isExplorerCollapsed}
              onToggleLibrary={handleToggleLibrarySidebar}
              equipmentCount={allAssets.length}
              onSelectInstance={handleSelectSceneInstance}
              onReactionCompletedChange={setCompletedReactionVesselId}
              onRequestExpandInspector={handleRequestExpandInspector}
              resultCardRequest={resultCardFocusRequest}
              onRequestShowResultCard={handleRequestShowResultCard}
              onUpdateInstanceTransform={handleUpdateInstanceTransformSimple}
              onPhysicalDockInteraction={handlePhysicalDockInteraction}
              onPhPaperTearStrip={handlePhPaperTearStrip}
              onLitmusTearStrip={handleLitmusTearStrip}
              onNaClSpawnEquipment={handleNaClSpawnEquipment}
              onQuickLabAction={handleQuickLabAction}
              onUpdateInstanceState={handleUpdateInstanceState}
              onDispenseWaterVolume={handleDispenseWaterVolume}
              onRealtimeTiltPour={handleRealtimeTiltPour}
              onDropAssetIntoScene={handleDropAssetIntoScene}
              dcWireSpawnRequests={dcWireSpawnRequests}
              dcWireSpawnColorHex={dcWireSpawnColorHex}
              dcWireSpawnPositionXZ={dcWireSpawnPositionXZ}
              onCircuitSolverResultChange={handleCircuitSolverResultChange}
              onToolModeChange={setToolMode}
              onViewModeChange={setViewMode}
              onToggleGrid={handleToggleGrid}
              onToggleAxes={handleToggleAxes}
              onToggleLabels={handleToggleLabels}
              onToggleDimensions={handleToggleDimensions}
              onToggleFullscreen={handleToggleViewportFullscreen}
              onResetScene={handleResetScene}
              onSelectEnvironment={handleSelectEnvironment}
              onNotify={notify}
              onOpenAssetDetailModal={handleOpenAssetDetailModal}
              onAddAssetToTable={handleAddAssetToTableDefault}
              trashedCount={trashedItems.length}
              onOpenTrashBin={handleOpenTrashBin}
            />

            {!isViewportFullscreen && viewMode !== 'single-asset' && isLabInfoBarsVisible && (
              <BottomWorkspaceTray
                experiments={experiments}
                activeExperiment={activeExperiment}
                currentStepIndex={currentStepIndex}
                environments={environments}
                activeEnvironmentId={scene.environmentId}
                sceneInstances={scene.instances}
                assetsMap={assetsMap}
                onSelectExperiment={handleSelectExperimentNoPreload}
                onStepChange={setCurrentStepIndex}
                onSelectEnvironment={handleSelectEnvironment}
                onAddAssetToScene={handleAddAssetToTableDefault}
                circuitSolverResult={liveCircuitSolverResult}
                airTemperatureC={liveAirTemperatureC}
              />
            )}
          </main>

          {!isViewportFullscreen &&
            (isRightPanelCollapsed ? (
              <aside className="w-10 bg-[#0E1420] border-l border-slate-800/90 flex flex-col items-center py-2.5 gap-3 shrink-0 z-20">
                <button
                  type="button"
                  onClick={() => setIsRightPanelCollapsed(false)}
                  className="w-8 h-8 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white flex items-center justify-center cursor-pointer shadow-xs"
                  title="Mở rộng Scene Hierarchy & Inspector"
                >
                  <ChevronRight className="w-4 h-4 rotate-180 text-white" />
                </button>
              </aside>
            ) : (
              <>
                {/* Lớp nền mờ trên điện thoại: bấm ra ngoài để đóng panel */}
                <div
                  className="fixed inset-0 bg-black/50 z-20 lg:hidden"
                  onClick={() => setIsRightPanelCollapsed(true)}
                  aria-hidden="true"
                />
                <aside className="absolute inset-y-0 right-0 z-30 w-[min(21rem,94vw)] max-w-[94vw] bg-[#0E1420] border-l border-slate-800/90 flex flex-col h-full shrink-0 shadow-2xl lg:static lg:z-20 lg:w-84 lg:max-w-none lg:shadow-none xl:w-92">
                <div className="h-8 px-3 bg-[#090D16] border-b border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
                  <span className="font-mono">
                    Scene Rev #{scene.sceneRevision}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsRightPanelCollapsed(true)}
                    className="h-6 px-2 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer shadow-xs"
                  >
                    <span>Ẩn</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>

                <SceneHierarchyPanel
                  environment={activeEnvironment}
                  instances={scene.instances}
                  assetsMap={assetsMap}
                  selectedInstanceId={selectedInstanceId}
                  onSelectInstance={handleSelectSceneInstance}
                  onToggleInstanceVisibility={handleToggleInstanceVisibility}
                  onToggleInstanceLock={handleToggleInstanceLock}
                  onDuplicateInstance={handleDuplicateInstance}
                  onDeleteInstance={handleDeleteInstance}
                />

                <InspectorPanel
                  selectedInstance={selectedInstance}
                  selectedAsset={activeInspectedAsset}
                  instances={scene.instances}
                  assetsMap={assetsMap}
                  onUpdateInstanceTransform={handleUpdateInstanceTransform}
                  onUpdateInstanceState={handleUpdateInstanceState}
                  onAddAssetToScene={handleAddAssetToTableDefault}
                  onDeleteInstance={handleDeleteInstance}
                  resultCardFocusRequest={resultCardFocusRequest}
                />
              </aside>
              </>
            ))}
        </div>
        </Suspense>
      )}

      {/* Student Help Modal */}
      {showStudentHelpModal && (
        <Suspense fallback={null}>
          <StudentHelpModal onClose={() => setShowStudentHelpModal(false)} />
        </Suspense>
      )}

      {/* Student Video Guide Modal */}
      {showVideoGuideModal && (
        <Suspense fallback={null}>
          <StudentVideoGuideModal
            onClose={() => setShowVideoGuideModal(false)}
            onRunAutoDemo={() => handleChangeStudentGuidedStep(3)}
          />
        </Suspense>
      )}

      {/* Student Equipment Detail Modal (Includes Real Photo, 3-Way Icon/3D/Photo View & Direct Product Parameter Editor) */}
      {studentDetailModalAsset && (
        <Suspense fallback={null}>
        <StudentEquipmentDetailModal
          asset={studentDetailModalAsset}
          initialEditMode={detailModalEditMode}
          onClose={() => {
            setStudentDetailModalAsset(null);
            setDetailModalEditMode(false);
          }}
          onAddToLab={(assetId) => {
            handleAddAssetToScene(assetId);
            if (studentScreen !== 'lab-room') {
              handleSelectStudentScreen('lab-room');
            }
          }}
          onSaveUpdatedAsset={(updatedAsset) => {
            const saved = htmlEquipmentModuleRegistry.updateAssetDefinition(
              updatedAsset.assetId,
              updatedAsset,
            );
            openLabAssetLoader.invalidateAssetCache(saved.assetId);
            setModuleRegistryRevision((r) => r + 1);
            setStudentDetailModalAsset(saved);
            setScene((prev) => {
              const draft = prev.instances.map((inst) =>
                inst.assetId === saved.assetId
                  ? {
                      ...inst,
                      assetVersion: saved.assetVersion,
                      customLabel: saved.name.vi,
                    }
                  : inst,
              );
              return {
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                updatedAt: new Date().toISOString(),
                instances: reconcileCumulativeLabMeasurements(draft),
              };
            });
            labSoundEngine.play('step-complete', 0.9);
            notify(
              `Đã cập nhật trực tiếp thông số sản phẩm "${saved.name.vi}" (${saved.assetId}) trên cả thư viện và bàn 3D!`,
              'success',
            );
          }}
          onOpenHtmlUpdaterForAsset={(targetAsset) => {
            setHtmlUpdaterTargetAsset(targetAsset);
            setShowHtmlModuleImporterModal(true);
          }}
          onOpenPhotoUpdaterForAsset={(targetAsset) => {
            setPhotoUpdaterTargetAsset(targetAsset);
          }}
          onDeleteAsset={handleDeleteCatalogAsset}
        />
        </Suspense>
      )}

      {/* Modal Thùng rác (Quản lý thiết bị đã xóa bền vững — Khôi phục / Xóa vĩnh viễn) */}
      {showTrashBinModal && (
        <Suspense fallback={null}>
          <TrashBinModal
            isOpen={showTrashBinModal}
            items={trashedItems}
            isDarkMode={isDarkMode}
            onClose={() => setShowTrashBinModal(false)}
            onRestoreItem={handleRestoreTrashedItem}
            onRestoreAll={handleRestoreAllTrashedItems}
            onPermanentDeleteItem={handlePermanentDeleteTrashedItem}
          />
        </Suspense>
      )}

      {/* Hộp thoại xác nhận trước khi xóa vĩnh viễn dụng cụ (Confirmation Dialog) */}
      {pendingDeleteAsset && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingDeleteAsset(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-equipment-title"
            className={`w-full max-w-md rounded-[16px] border-2 p-5 shadow-2xl space-y-4 ${
              isDarkMode
                ? 'bg-[#0F1E36] border-rose-500/70 text-white'
                : 'bg-white border-rose-400 text-[#09234C]'
            }`}
          >
            <div className="space-y-1.5">
              <h3
                id="confirm-delete-equipment-title"
                className="text-[16px] font-black text-rose-600 dark:text-rose-400"
              >
                Xác nhận xóa vĩnh viễn dụng cụ
              </h3>
              <p className="text-[14px] font-bold leading-relaxed">
                Bạn có chắc chắn muốn xóa vĩnh viễn dụng cụ này không?
              </p>
              <div
                className={`mt-2 px-3 py-2 rounded-[10px] border text-[12.5px] font-bold ${
                  isDarkMode
                    ? 'bg-[#091528] border-[#264B82] text-slate-200'
                    : 'bg-rose-50/70 border-rose-200 text-[#09234C]'
                }`}
              >
                <div>Tên dụng cụ: {pendingDeleteAsset.name.vi}</div>
                <div className="text-[11.5px] font-mono opacity-80">
                  Mã thiết bị: {pendingDeleteAsset.assetId}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteAsset(null)}
                className={`px-4 py-2 rounded-[10px] border text-[13px] font-extrabold cursor-pointer transition-colors ${
                  isDarkMode
                    ? 'bg-[#152A4A] hover:bg-[#1E3B68] border-[#2C528C] text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                }`}
              >
                Cancel (Hủy)
              </button>
              <button
                type="button"
                onClick={() =>
                  executePermanentDeleteCatalogAsset(pendingDeleteAsset)
                }
                className="px-4 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-extrabold cursor-pointer transition-colors shadow-sm"
              >
                OK (Đồng ý xóa vĩnh viễn)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cập nhật Hình ảnh Thực tế (240×240, 1:1 contain) cho từng Thiết bị */}
      {photoUpdaterTargetAsset && (
        <Suspense fallback={null}>
          <EquipmentRealPhotoUpdaterModal
            asset={photoUpdaterTargetAsset}
            onClose={() => setPhotoUpdaterTargetAsset(null)}
            onPhotoUpdated={(assetId, _dataUrlOrPath, caption) => {
              setModuleRegistryRevision((r) => r + 1);
              labSoundEngine.play('step-complete', 0.9);
              notify(
                `Đã cập nhật ảnh thực tế 240×240 cho "${caption}" (${assetId}) trong thư viện libraries3DLab!`,
                'success',
              );
            }}
            onSwitchToEditParams={(asset) => {
              setDetailModalEditMode(true);
              setStudentDetailModalAsset(asset);
            }}
            onSwitchToHtmlUpdater={(asset) => {
              setHtmlUpdaterTargetAsset(asset);
              setShowHtmlModuleImporterModal(true);
            }}
          />
        </Suspense>
      )}

      {/* HTML Equipment Module Importer Modal (.html child modules with Icon + 3D + Real Photo + In-Place Product Override) */}
      {showHtmlModuleImporterModal && (
        <Suspense fallback={null}>
        <HtmlModuleImporterModal
          targetAsset={htmlUpdaterTargetAsset}
          initialHtmlContent={initialImportHtmlData?.content ?? null}
          initialFileName={initialImportHtmlData?.fileName ?? null}
          onClose={() => {
            setShowHtmlModuleImporterModal(false);
            setHtmlUpdaterTargetAsset(null);
            setInitialImportHtmlData(null);
          }}
          onModuleImportedAndSpawn={(pkg, updatedExistingInPlace) => {
            openLabAssetLoader.invalidateAssetCache(pkg.asset.assetId);
            setModuleRegistryRevision((r) => r + 1);
            setSelectedCatalogAssetId(pkg.asset.assetId);

            if (updatedExistingInPlace) {
              const hasInstanceOnTable = scene.instances.some(
                (i) => i.assetId === pkg.asset.assetId && i.visible,
              );
              setScene((prev) => {
                const pkgArch = pkg.asset.geometry.proceduralArchetype;
                const defaultCap =
                  pkgArch === 'thermal-heating-vessel' ||
                  pkgArch === 'beaker-bomex-100' ||
                  pkgArch === 'evaporating-porcelain-dish' ||
                  pkgArch === 'porcelain-dish'
                    ? 0
                    : pkg.asset.scientificProperties.capacity
                      ? pkg.asset.scientificProperties.capacity.value * 0.5
                      : undefined;
                const ctrl = pkg.moduleControls;
                const draft = prev.instances.map((inst) =>
                  inst.assetId === pkg.asset.assetId
                    ? {
                        ...inst,
                        assetVersion: pkg.asset.assetVersion,
                        customLabel: pkg.asset.name.vi,
                        instanceState: {
                          ...inst.instanceState,
                          ...(defaultCap !== undefined
                            ? {
                                liquidLevelMl: defaultCap,
                                baseLiquidLevelMl: defaultCap,
                              }
                            : {}),
                          [ctrl.stateKey]: ctrl.defaultValue,
                        },
                      }
                    : inst,
                );
                return {
                  ...prev,
                  sceneRevision: prev.sceneRevision + 1,
                  updatedAt: new Date().toISOString(),
                  instances: reconcileCumulativeLabMeasurements(draft),
                };
              });

              if (!hasInstanceOnTable) {
                handleAddAssetToScene(pkg.asset.assetId, undefined, pkg.asset);
              }
              labSoundEngine.play('step-complete', 0.95);
              notify(
                `Đã cập nhật chính sản phẩm "${pkg.asset.name.vi}" (${pkg.asset.assetId}) bằng file .HTML thành công!`,
                'success',
              );
            } else {
              handleAddAssetToScene(pkg.asset.assetId, undefined, pkg.asset);
              labSoundEngine.play('step-complete', 0.95);
              notify(
                `Đã nạp thành công module .HTML "${pkg.asset.name.vi}" (Đầy đủ Icon + Vật 3D + Ảnh thật + Hồ sơ 5 nguồn) lên bàn thí nghiệm!`,
                'success',
              );
            }

            if (userRole === 'student' && studentScreen !== 'lab-room') {
              handleSelectStudentScreen('lab-room');
            }
            setInitialImportHtmlData(null);
          }}
        />
        </Suspense>
      )}

      {/* Cửa sổ Chọn Thiết Bị Từ Kho Thiết Bị Dùng Chung (`openlab_global_equipment`) cho mọi dự án */}
      {showGlobalEquipmentModal && (() => {
        const globalPackages =
          htmlEquipmentModuleRegistry.listGlobalEquipmentPackages();
        const customAiPackages = globalPackages.filter(
          (p) =>
            p.asset.assetId.startsWith('OL3D-AI-') ||
            (p.asset.provenance?.createdBy || '').toLowerCase().includes('ai'),
        );
        const q = globalEquipmentSearch.trim().toLowerCase();
        const displayedAssets: AssetDefinition[] = (
          globalEquipmentFilterTab === 'custom-only'
            ? globalPackages.map((p) => p.asset)
            : allAssets
        ).filter((a) => {
          if (!q) return true;
          return (
            a.name.vi.toLowerCase().includes(q) ||
            a.name.en.toLowerCase().includes(q) ||
            a.assetId.toLowerCase().includes(q) ||
            (a.summary || '').toLowerCase().includes(q)
          );
        });

        const currentProjectLabel =
          draftProjectName.trim() ||
          activePersonalProject?.title ||
          activeExperiment?.title ||
          'Dự án Phòng thí nghiệm 3D hiện tại';

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
            onClick={() => setShowGlobalEquipmentModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Kho Thiết Bị Dùng Chung Toàn Cục (openlab_global_equipment)"
              className={`w-full max-w-5xl max-h-[88vh] rounded-[18px] border-2 flex flex-col overflow-hidden shadow-2xl ${
                isDarkMode
                  ? 'bg-[#0B172A] border-[#38BDF8]/80 text-slate-100'
                  : 'bg-white border-[#1E6BFF] text-[#09234C]'
              }`}
            >
              {/* Header */}
              <div
                className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
                  isDarkMode
                    ? 'bg-[#0F223D] border-[#264B82]'
                    : 'bg-[#F0F7FF] border-[#C5DCFA]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#059669] text-white text-[11px] font-mono font-black uppercase tracking-wider">
                      GLOBAL STORAGE · openlab_global_equipment
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-extrabold border ${
                        isDarkMode
                          ? 'bg-[#152A4A] border-[#38BDF8]/60 text-[#7DD3FC]'
                          : 'bg-white border-[#9EC5F8] text-[#1E6BFF]'
                      }`}
                    >
                      Đích nhận: {currentProjectLabel}
                    </span>
                  </div>
                  <h2 className="text-[18px] sm:text-[20px] font-black tracking-tight">
                    Kho Thiết Bị Dùng Chung Toàn Cục (Tái sử dụng cho mọi dự án)
                  </h2>
                  <p
                    className={`text-[12.5px] font-semibold ${
                      isDarkMode ? 'text-slate-300' : 'text-[#3B5984]'
                    }`}
                  >
                    Các dụng cụ &amp; module dùng chung được lưu độc lập trong{' '}
                    <code className="font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                      openlab_global_equipment
                    </code>
                    . Bấm chọn bất kỳ dụng cụ nào để tự động spawn{' '}
                    <strong>Mô hình 3D + Trọn gói Bảng điều khiển</strong> (Thanh
                    trượt, Nút bật/tắt, Màn hình số) lên bàn thí nghiệm của dự án
                    hiện tại.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowGlobalEquipmentModal(false)}
                    className={`p-2 rounded-[10px] border cursor-pointer transition-colors ${
                      isDarkMode
                        ? 'bg-[#152A4A] hover:bg-rose-950/80 border-[#2C528C] text-slate-200'
                        : 'bg-white hover:bg-rose-50 border-[#C5DCFA] text-[#09234C]'
                    }`}
                    title="Đóng cửa sổ Kho thiết bị chung"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div
                className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
                  isDarkMode
                    ? 'bg-[#091528] border-[#1E3A63]'
                    : 'bg-[#F8FBFF] border-[#D8E8FF]'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setGlobalEquipmentFilterTab('custom-only')}
                    className={`px-3 py-1.5 rounded-[9px] text-[12.5px] font-black border cursor-pointer transition-colors ${
                      globalEquipmentFilterTab === 'custom-only'
                        ? 'bg-[#059669] border-[#34D399] text-white shadow-2xs'
                        : isDarkMode
                          ? 'bg-[#132644] border-[#2C528C] text-slate-300 hover:text-white'
                          : 'bg-white border-[#C5DCFA] text-[#09234C] hover:bg-[#EAF3FF]'
                    }`}
                  >
                    📦 Kho Module &amp; Dụng cụ tự chế ({globalPackages.length}{' '}
                    thiết bị · {customAiPackages.length} AI tự tạo)
                  </button>

                  <button
                    type="button"
                    onClick={() => setGlobalEquipmentFilterTab('all')}
                    className={`px-3 py-1.5 rounded-[9px] text-[12.5px] font-black border cursor-pointer transition-colors ${
                      globalEquipmentFilterTab === 'all'
                        ? 'bg-[#1E6BFF] border-[#60A5FA] text-white shadow-2xs'
                        : isDarkMode
                          ? 'bg-[#132644] border-[#2C528C] text-slate-300 hover:text-white'
                          : 'bg-white border-[#C5DCFA] text-[#09234C] hover:bg-[#EAF3FF]'
                    }`}
                  >
                    🔬 Tất cả thiết bị trong Hệ thống ({allAssets.length})
                  </button>
                </div>

                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    type="text"
                    value={globalEquipmentSearch}
                    onChange={(e) => setGlobalEquipmentSearch(e.target.value)}
                    placeholder="Tìm dụng cụ trong Kho chung (VD: đèn cồn, cốc, lực kế)..."
                    className={`w-full pl-9 pr-8 py-1.5 rounded-[9px] border text-[13px] font-bold focus:outline-none ${
                      isDarkMode
                        ? 'bg-[#0F1E36] border-[#2C528C] text-white placeholder:text-slate-400'
                        : 'bg-white border-[#9EC5F8] text-[#09234C] placeholder:text-slate-400'
                    }`}
                  />
                  {globalEquipmentSearch && (
                    <button
                      type="button"
                      onClick={() => setGlobalEquipmentSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Equipment Grid */}
              <div className="flex-1 overflow-y-auto p-5">
                {displayedAssets.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-[15px] font-black">
                      Chưa tìm thấy dụng cụ phù hợp trong Kho Thiết Bị Chung.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {displayedAssets.map((asset) => {
                      const modPkg = htmlEquipmentModuleRegistry.getModule(
                        asset.assetId,
                      );
                      const customPhoto =
                        htmlEquipmentModuleRegistry.getUploadedRealPhoto(
                          asset.assetId,
                        );
                      const isAiCustom =
                        asset.assetId.startsWith('OL3D-AI-') ||
                        (asset.provenance?.createdBy || '')
                          .toLowerCase()
                          .includes('ai');
                      const countOnCurrentTable = scene.instances.filter(
                        (i) => i.assetId === asset.assetId && i.visible,
                      ).length;

                      return (
                        <article
                          key={asset.assetId}
                          className={`rounded-[14px] border-2 p-3.5 flex flex-col justify-between gap-3 transition-all ${
                            isAiCustom
                              ? isDarkMode
                                ? 'bg-[#0E243B] border-[#34D399]/80 hover:border-[#34D399]'
                                : 'bg-[#F0FDF4]/60 border-[#059669] hover:border-[#047857]'
                              : isDarkMode
                                ? 'bg-[#0F1E36] border-[#264B82] hover:border-[#38BDF8]'
                                : 'bg-white border-[#C5DCFA] hover:border-[#1E6BFF]'
                          }`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start gap-3">
                              <div
                                className={`w-16 h-16 rounded-[11px] border flex items-center justify-center shrink-0 overflow-hidden ${
                                  isDarkMode
                                    ? 'bg-[#081324] border-[#2C528C]'
                                    : 'bg-[#F3F8FF] border-[#C5DCFA]'
                                }`}
                              >
                                {customPhoto ? (
                                  <img
                                    src={customPhoto}
                                    alt={asset.name.vi}
                                    className="w-full h-full object-contain p-1"
                                  />
                                ) : (
                                  <LazyEquipmentThumbnail
                                    assetId={asset.assetId}
                                    archetype={
                                      asset.geometry.proceduralArchetype
                                    }
                                    className="w-12 h-12"
                                  />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
                                      isAiCustom
                                        ? 'bg-[#059669] text-white'
                                        : 'bg-[#1E6BFF]/20 text-[#38BDF8] border border-[#38BDF8]/40'
                                    }`}
                                  >
                                    {isAiCustom
                                      ? '✨ TỰ CHẾ / KHO CHUNG'
                                      : '📦 MODULE KHO CHUNG'}
                                  </span>
                                  {countOnCurrentTable > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-400 text-[10px] font-extrabold">
                                      Đang có {countOnCurrentTable} trên bàn
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-[14.5px] font-black leading-snug">
                                  {asset.name.vi}
                                </h3>
                                <p className="text-[11px] font-mono opacity-75 mt-0.5">
                                  Mã: {asset.assetId} · Cao{' '}
                                  {asset.geometry.dimensions.height.value}{' '}
                                  {asset.geometry.dimensions.height.unit}
                                </p>
                              </div>
                            </div>

                            {/* Thông tin trọn gói Bảng điều khiển (Control Panel Bundle) */}
                            {modPkg ? (
                              <div
                                className={`px-2.5 py-2 rounded-[9px] border text-[11.5px] font-bold flex items-start gap-2 ${
                                  isDarkMode
                                    ? 'bg-[#071526] border-[#00BCEB]/55 text-[#7DD3FC]'
                                    : 'bg-[#EFF6FF] border-[#93C5FD] text-[#0D3B8C]'
                                }`}
                              >
                                <Sliders className="w-3.5 h-3.5 text-[#00BCEB] shrink-0 mt-0.5" />
                                <div>
                                  <div className="font-extrabold">
                                    🎛️ Bảng điều khiển đi kèm:{' '}
                                    {modPkg.moduleControls.label}
                                  </div>
                                  <div className="font-mono text-[11px] opacity-90">
                                    Dải đo: {modPkg.moduleControls.min} →{' '}
                                    {modPkg.moduleControls.max}{' '}
                                    {modPkg.moduleControls.unit} (Mặc định:{' '}
                                    {modPkg.moduleControls.defaultValue}{' '}
                                    {modPkg.moduleControls.unit}) + Nút bật/tắt
                                    &amp; Màn hình số
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div
                                className={`px-2.5 py-1.5 rounded-[9px] border text-[11.5px] font-semibold ${
                                  isDarkMode
                                    ? 'bg-[#091528] border-[#264B82] text-slate-300'
                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                🎛️ Kèm bộ nút điều khiển tương tác 3D chuẩn theo
                                SGK
                              </div>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const savedPatch =
                                  htmlEquipmentModuleRegistry.getDefaultStatePatch(
                                    asset.assetId,
                                  );
                                handleAddAssetToScene(
                                  asset.assetId,
                                  undefined,
                                  asset,
                                  savedPatch,
                                );
                                setShowGlobalEquipmentModal(false);
                              }}
                              className="flex-1 py-2 px-3 rounded-[9px] bg-[#059669] hover:bg-[#047857] text-white text-[12px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                              title="Đưa mô hình 3D kèm trọn gói Bảng điều khiển lên bàn thí nghiệm của dự án này và đóng cửa sổ"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
                              <span>Chọn &amp; Đưa vào bàn 3D</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const savedPatch =
                                  htmlEquipmentModuleRegistry.getDefaultStatePatch(
                                    asset.assetId,
                                  );
                                handleAddAssetToScene(
                                  asset.assetId,
                                  undefined,
                                  asset,
                                  savedPatch,
                                );
                              }}
                              className={`py-2 px-2.5 rounded-[9px] border text-[12px] font-extrabold cursor-pointer transition-colors ${
                                isDarkMode
                                  ? 'bg-[#152A4A] hover:bg-[#1E3B68] border-[#38BDF8]/70 text-[#7DD3FC]'
                                  : 'bg-[#F0F7FF] hover:bg-[#DBEAFE] border-[#1E6BFF] text-[#09234C]'
                              }`}
                              title="Thêm tiếp 1 bản sao nữa của thiết bị này lên bàn thí nghiệm mà không đóng cửa sổ"
                            >
                              + Thêm nữa
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Teacher Overview & Governance Modal */}
      {governanceModalMode && (
        <Suspense fallback={null}>
          <GovernanceOverviewModal
            mode={governanceModalMode}
            assets={allAssets}
            kits={kits}
            environments={environments}
            onClose={() => {
              setGovernanceModalMode(null);
              setActiveNavSection('lab-workspace');
            }}
            onSelectAssetAndInspect={(assetId) => {
              handleSelectCatalogAsset(assetId);
              setIsRightPanelCollapsed(false);
            }}
          />
        </Suspense>
      )}

      {/* Sơ đồ Mạng Nơ-ron Thần kinh Thiết bị KHTN THCS & Causal Studio Modal */}
      {showNeuralNetworkModal && (
        <Suspense fallback={null}>
          <NeuralDeviceNetworkModal
            isOpen={showNeuralNetworkModal}
            isMinimized={isNeuralModalMinimized}
            initialDeviceId={neuralModalTargetDeviceId ?? causalFocusNodeId}
            trailNodeIds={causalTrailNodeIds}
            catalogEquipmentCount={liveEquipmentCount}
            catalogSpecimenCount={liveSpecimenCount}
            onMinimize={() => setIsNeuralModalMinimized(true)}
            onClose={() => {
              setIsNeuralModalMinimized(false);
              setShowNeuralNetworkModal(false);
              setIsSpatialCausalOpen(false);
              setNeuralModalTargetDeviceId(null);
              if (userRole === 'student' && studentScreen !== 'lab-room') {
                setStudentScreen('lab-room');
              }
            }}
            onSpawnDeviceKeepOpen={handleSpawnDeviceKeepOpen}
            onSwitchToSpatialMode={handleSwitchModalToSpatialMode}
            onFocalNodeChange={handleModalFocalNodeChange}
            onSelectDevice={(deviceId) => {
              const node = resolveNeuralNode(deviceId);
              const targetAssetId = node?.assetId || deviceId;
              if (userRole === 'student' && studentScreen !== 'lab-room') {
                setStudentScreen('lab-room');
              }
              handleAddAssetToScene(targetAssetId);
              setShowNeuralNetworkModal(false);
              notify(
                `Đã nạp "${node?.nameVi || targetAssetId}" vào bàn thí nghiệm 3D`,
                'success',
              );
            }}
            onTriggerMacroCluster={(cluster) => {
              if (userRole === 'student' && studentScreen !== 'lab-room') {
                setStudentScreen('lab-room');
              }
              cluster.deviceIds.forEach((devSlug) => {
                const node = neuralConnectionEngine.getNode(devSlug);
                if (node) {
                  handleAddAssetToScene(node.assetId);
                }
              });
              setShowNeuralNetworkModal(false);
              notify(
                `Đã nạp trọn bộ bài thực hành "${cluster.title}" lên bàn 3D`,
                'success',
              );
            }}
            activeSceneDeviceIds={scene.instances.map((i) => i.assetId)}
          />
        </Suspense>
      )}

      {/* Nút khôi phục gọn ở góc màn hình khi thu nhỏ Sơ đồ Mạng Nơ-ron (không chặn bàn 3D) */}
      {showNeuralNetworkModal && isNeuralModalMinimized && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 p-1.5 rounded-xl bg-[#091224]/95 border border-sky-400/60 shadow-2xl text-xs text-slate-100">
          <button
            type="button"
            onClick={() => setIsNeuralModalMinimized(false)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-sky-600/25 hover:bg-sky-600/45 text-sky-100 font-semibold whitespace-nowrap cursor-pointer transition-colors"
            title="Mở lại Sơ đồ Mạng Nơ-ron đúng trạng thái đang xem"
          >
            <span>🧠</span>
            <span className="max-w-[200px] truncate">
              {(() => {
                const focusId = neuralModalTargetDeviceId ?? causalFocusNodeId;
                const node = focusId ? resolveNeuralNode(focusId) : null;
                return node
                  ? `Mạng Nơ-ron · ${node.nameStudent}`
                  : 'Mở lại Mạng Nơ-ron';
              })()}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsNeuralModalMinimized(false);
              setShowNeuralNetworkModal(false);
              setNeuralModalTargetDeviceId(null);
            }}
            className="w-7 h-7 rounded-lg hover:bg-rose-600/70 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            title="Đóng hẳn Sơ đồ Mạng Nơ-ron"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
