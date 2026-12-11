import React, { useState, useEffect, useMemo } from 'react';
import { AssetDefinition } from '../../nghiep-vu/kieu-du-lieu';
import { LazyEquipmentThumbnail } from '../chung/anh-thu-nho-thiet-bi-svg';
import { htmlEquipmentModuleRegistry } from '../../phong-lab-3d/so-dang-ky-mo-dun-dung-cu';
import { localDiskLibraryEngine } from '../../phong-lab-3d/dong-co-thu-vien-dia';
import {
  equipmentImagePreviewController,
  PREINSTALLED_LIBRARY_REAL_PHOTOS,
} from '../../phong-lab-3d/bo-dieu-khien-xem-truoc-anh-dung-cu';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';
import {
  clearActiveDraggedAssetId,
  DROP_ASSET_MIME,
  isListableCatalogAsset,
  setActiveDraggedAssetId,
} from '../../phong-lab-3d/tien-ich-tha-len-ban';
import { STATIC_MODEL_WARNING_VI } from '../../nghiep-vu/kieu-du-lieu';
import {
  Search,
  Plus,
  Check,
  ChevronRight,
  Camera,
  FileCode,
  FolderOpen,
  ExternalLink,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  Box,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Clock,
  X,
  Trash2,
  RotateCcw,
} from 'lucide-react';

export type ReferenceLibraryCategoryId =
  | 'all'
  | 'optical-equipment'
  | 'electrical-equipment'
  | 'chemical-apparatus'
  | 'biology-microscopy'
  | 'mass-measurement'
  | 'volume-measurement'
  | 'force-measurement'
  | 'specimens';

interface StudentEquipmentSidebarProps {
  assets: AssetDefinition[];
  presentAssetIds: Set<string>;
  selectedAssetId: string | null;
  requiredAssetIds: Set<string>;
  isExploreOnlyMode?: boolean;
  isDarkMode?: boolean;
  isCollapsed: boolean;
  searchQuery?: string;
  recentSearches?: string[];
  onSearchChange?: (q: string) => void;
  onCommitSearch?: (term: string) => void;
  onSelectRecentSearch?: (term: string) => void;
  onRemoveRecentSearch?: (term: string) => void;
  onClearRecentSearches?: () => void;
  onToggleCollapse: () => void;
  onSelectAsset: (assetId: string) => void;
  onAddAssetToTable: (assetId: string) => void;
  onInspectAssetDetail?: (asset: AssetDefinition, initialEditMode?: boolean) => void;
  onOpenHtmlModuleImporter?: () => void;
  onOpenHtmlUpdaterForAsset?: (asset: AssetDefinition) => void;
  onOpenPhotoUpdaterForAsset?: (asset: AssetDefinition) => void;
  onDeleteAsset?: (asset: AssetDefinition) => void;
  onOpenGlobalEquipmentLibrary?: () => void;
  onSpawnDcWire?: (colorHex: number) => void;
}

const REFERENCE_CATEGORIES: Array<{
  id: ReferenceLibraryCategoryId;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả (22+)' },
  { id: 'optical-equipment', label: 'Quang học' },
  { id: 'electrical-equipment', label: 'Điện & Điện từ' },
  { id: 'chemical-apparatus', label: 'Hoá học' },
  { id: 'biology-microscopy', label: 'Sinh học' },
  { id: 'mass-measurement', label: 'Đo khối lượng' },
  { id: 'volume-measurement', label: 'Đo thể tích' },
  { id: 'force-measurement', label: 'Cơ & Nhiệt' },
  { id: 'specimens', label: 'Vật mẫu' },
];

const SHORT_VI_NAMES: Record<string, string> = {
  'OL3D-EQP-BAL-0001': 'Cân điện tử',
  'OL3D-EQP-CYL-0001': 'Ống đong 100 ml',
  'OL3D-EQP-OVF-0001': 'Bình tràn',
  'OL3D-EQP-BKR-0001': 'Cốc 250 ml',
  'OL3D-EQP-SLD-0001': 'Trụ kim loại',
  'OL3D-EQP-WGT-0001': 'Quả cân 50 g',
  'OL3D-EQP-SPH-0001': 'Bi thép',
  'OL3D-EQP-BLK-0001': 'Khối đồng',
  'OL3D-EQP-HLW-0001': 'Trụ rỗng',
  'OL3D-EQP-FLK-0001': 'Bình tam giác',
  'OL3D-EQP-STD-0001': 'Giá đỡ',
  'OL3D-EQP-THM-0001': 'Nhiệt kế',
  'OL3D-EQP-GLV-0001': 'Điện kế',
  'OL3D-EQP-COIL-0001': 'Cuộn cảm ứng',
  'OL3D-EQP-MIC-0001': 'Kính hiển vi',
  'OL3D-EQP-WDP-1000': 'Bình cấp nước',
  'OL3D-EQP-PAS-0001': 'Bình thông nhau Pascal',
  'OL3D-EQP-PWT-0001': 'Quả nặng 100g (1N)',
  'OL3D-EQP-CU-RING-0001': 'Vòng dây đồng Cu (3g)',
  'OL3D-EQP-AGNO3-0001': 'Lọ nâu AgNO₃ 0,1M (400ml)',
  'OL3D-EQP-BKR-100': 'Cốc đong 100ml BOMEX',
  'asset-bohr-atomic-model': 'Mô hình Nguyên tử 3D',
  'OL3D-EQP-MST-0001': 'Tấm từ phổ (mạt sắt)',
  'OL3D-EQP-MGB-0001': 'Nam châm thẳng',
  'OL3D-EQP-CMP-0001': 'Kim nam châm (La bàn)',
  'OL3D-EQP-TFK-0001': 'Giá 4 âm thoa (C3 → C6)',
  'OL3D-EQP-RSB-0001': 'Hộp cộng hưởng (1 lỗ)',
  'OL3D-EQP-MLT-0001': 'Búa cao su',
  'OL3D-EQP-ACM-0001': 'Micro thu âm',
  'OL3D-EQP-MST-0002': 'Giá đỡ micro',
  'OL3D-EQP-OSC-0001': 'Dao động kí',
  'OL3D-EQP-BNC-0001': 'Cáp BNC → CH1 INPUT',
  'OL3D-EQP-WDB-0001': 'Khối gỗ (12×6×3 cm)',
  'OL3D-EQP-RRC-0001': 'Xe mô hình',
  'OL3D-EQP-RBL-0001': 'Cân Roberval (200g)',
  'OL3D-EQP-ERS-0001': 'Cục tẩy',
  'OL3D-EQP-CHK-0001': 'Hộp phấn',
  'OL3D-EQP-SMW-0001': 'Khối gỗ',
  'OL3D-EQP-MYS-0001': 'Vật bí ẩn',
  'OL3D-EQP-OPL-0001': 'Đèn chiếu chùm sáng (Hình 15.3)',
  'OL3D-EQP-DYN-1N': 'Lực kế lò xo 1N',
  'OL3D-EQP-DYN-2V5N': 'Lực kế lò xo 2.5N',
  'OL3D-EQP-DYN-5N': 'Lực kế lò xo 5N',
  'OL3D-EQP-DYN-STAND': 'Giá đỡ lực kế (3 móc)',
  'OL3D-EQP-LSR-3BEAM': 'Đèn Laser 3 tia',
  'OL3D-EQP-OPT-PRISM': 'Lăng kính tam giác (60°)',
  'OL3D-EQP-OPT-CONV': 'Thấu kính hội tụ',
  'OL3D-EQP-OPT-DIV': 'Thấu kính phân kì',
  'OL3D-EQP-OPT-PCONV': 'Thấu kính phẳng – lồi',
  'OL3D-EQP-OPT-PCONC': 'Thấu kính phẳng – lõm',
  'OL3D-EQP-TRQ-0001': 'Giá đỡ (thí nghiệm momen lực)',
  'OL3D-EQP-DC-HOLDER-0001': 'Giá đỡ 2 pin',
  'OL3D-EQP-DC-BAT-0001': 'Pin đại Con Ó',
  'OL3D-EQP-DC-SWITCH-0001': 'Công tắc cầu dao K',
  'OL3D-EQP-DC-BULB-0001': 'Bóng đèn 126',
  'OL3D-EQP-DC-RHEO-0001': 'Biến trở con chạy 20Ω',
  'OL3D-EQP-DC-AMM-0001': 'Ampe kế DC',
  'OL3D-EQP-DC-VOLT-0001': 'Vôn kế DC',
  'OL3D-EQP-DC-FUSE-0001': 'Cầu chì 1A',
  'OL3D-EQP-DC-RES-0001': 'Điện trở cố định',
};

const STUDENT_SIDEBAR_PRIORITY_ORDER = [
  'OL3D-EQP-LSR-3BEAM',
  'OL3D-EQP-OPT-CONV',
  'OL3D-EQP-OPT-DIV',
  'OL3D-EQP-OPT-PRISM',
  'OL3D-EQP-OPT-PCONV',
  'OL3D-EQP-OPT-PCONC',
  'OL3D-EQP-DYN-1N',
  'OL3D-EQP-DYN-2V5N',
  'OL3D-EQP-DYN-5N',
  'OL3D-EQP-DYN-STAND',
  'OL3D-EQP-TRQ-0001',
  'OL3D-EQP-NWB-0001',
  'OL3D-EQP-OPL-0001',
  'OL3D-EQP-BKR-100',
  'OL3D-EQP-CU-RING-0001',
  'OL3D-EQP-AGNO3-0001',
  'OL3D-EQP-PAS-0001',
  'OL3D-EQP-PWT-0001',
  'OL3D-EQP-BAL-0001',
  'OL3D-EQP-CYL-0001',
  'OL3D-EQP-OVF-0001',
  'OL3D-EQP-WDP-1000',
  'OL3D-EQP-BKR-0001',
  'OL3D-EQP-SLD-0001',
  'OL3D-EQP-GLV-0001',
  'OL3D-EQP-COIL-0001',
  'OL3D-EQP-MIC-0001',
] as const;

const STUDENT_SIDEBAR_PRIORITY_INDEX = new Map<string, number>(
  STUDENT_SIDEBAR_PRIORITY_ORDER.map((id, idx) => [id, idx]),
);

export const StudentEquipmentSidebar = React.memo<StudentEquipmentSidebarProps>(({
  assets,
  presentAssetIds,
  selectedAssetId,
  isExploreOnlyMode: _isExploreOnlyMode = false,
  isDarkMode = false,
  isCollapsed,
  searchQuery,
  recentSearches = [],
  onSearchChange,
  onCommitSearch,
  onSelectRecentSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onToggleCollapse,
  onSelectAsset,
  onAddAssetToTable,
  onInspectAssetDetail,
  onOpenHtmlModuleImporter,
  onOpenHtmlUpdaterForAsset,
  onOpenPhotoUpdaterForAsset,
  onDeleteAsset,
  onOpenGlobalEquipmentLibrary: _onOpenGlobalEquipmentLibrary,
  onSpawnDcWire,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const search = searchQuery !== undefined ? searchQuery : localSearch;
  const setSearch = (val: string) => {
    if (onSearchChange) onSearchChange(val);
    else setLocalSearch(val);
  };

  const [activeCategory, setActiveCategory] =
    useState<ReferenceLibraryCategoryId>('all');
  const [isCategoryListOpen, setIsCategoryListOpen] = useState<boolean>(true);
  const [isEquipmentListVisible, setIsEquipmentListVisible] =
    useState<boolean>(true);

  // Trạng thái hộp "Thư viện" (libraries3DLab) cùng hàng với Nạp .HTML
  const [libraryDiskStatus, setLibraryDiskStatus] = useState(() =>
    localDiskLibraryEngine.getStatus(),
  );
  const [showLibraryPathBox, setShowLibraryPathBox] = useState<boolean>(false);
  const [libraryPathDraft, setLibraryPathDraft] = useState<string>(
    () => localDiskLibraryEngine.getStatus().configuredBasePath,
  );
  const [libraryPathNotice, setLibraryPathNotice] = useState<string | null>(null);
  const libraryFolderInputRef = React.useRef<HTMLInputElement | null>(null);
  const libraryPathBoxRef = React.useRef<HTMLDivElement | null>(null);
  const sidebarSearchRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = localDiskLibraryEngine.subscribe(() => {
      const next = localDiskLibraryEngine.getStatus();
      setLibraryDiskStatus(next);
      setLibraryPathDraft(next.configuredBasePath);
    });
    return unsub;
  }, []);

  const handleApplyLibraryPath = () => {
    localDiskLibraryEngine.setConfiguredBasePath(libraryPathDraft);
    setLibraryPathNotice(
      `Đã áp dụng: ${localDiskLibraryEngine.getStatus().configuredBasePath}`,
    );
    window.setTimeout(() => {
      setShowLibraryPathBox(false);
      setLibraryPathNotice(null);
    }, 900);
  };

  const handleSelectFolderFromDisk = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const firstRel = (files[0] as File & { webkitRelativePath?: string })
      .webkitRelativePath;
    const pickedFolderName = firstRel ? firstRel.split('/')[0] : 'libraries3DLab';
    const resolvedPath = libraryPathDraft.includes('\\')
      ? libraryPathDraft.replace(/[^\\]+$/, pickedFolderName)
      : `C:\\Users\\ltlie\\Documents\\${pickedFolderName}`;

    const htmlStrings: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (
        f.name.toLowerCase().endsWith('.html') ||
        f.name.toLowerCase().endsWith('.htm')
      ) {
        try {
          htmlStrings.push(await f.text());
        } catch {
          // Ignore unreadable file
        }
      }
    }
    e.target.value = '';
    setLibraryPathDraft(resolvedPath);
    localDiskLibraryEngine.setConfiguredBasePath(resolvedPath);
    if (htmlStrings.length > 0) {
      await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
        htmlStrings,
      );
    }
    setLibraryPathNotice(
      `Đã áp dụng thư mục "${pickedFolderName}" (${htmlStrings.length} module .HTML)`,
    );
    window.setTimeout(() => {
      setShowLibraryPathBox(false);
      setLibraryPathNotice(null);
    }, 1100);
  };

  useEffect(() => {
    if (!showLibraryPathBox && !isSearchFocused) return;
    const handleGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        showLibraryPathBox &&
        libraryPathBoxRef.current &&
        !libraryPathBoxRef.current.contains(target)
      ) {
        setShowLibraryPathBox(false);
      }
      if (
        isSearchFocused &&
        sidebarSearchRef.current &&
        !sidebarSearchRef.current.contains(target)
      ) {
        setIsSearchFocused(false);
      }
    };
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLibraryPathBox(false);
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('pointerdown', handleGlobalPointerDown, true);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleGlobalPointerDown, true);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [showLibraryPathBox, isSearchFocused]);

  const sortedAssets = useMemo(() => {
    return [...assets].sort((a, b) => {
      const idxA = STUDENT_SIDEBAR_PRIORITY_INDEX.get(a.assetId);
      const idxB = STUDENT_SIDEBAR_PRIORITY_INDEX.get(b.assetId);
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;
      return 0;
    });
  }, [assets]);

  const filtered = useMemo(() => {
    const trimmedSearch = search.trim();
    const q = trimmedSearch.toLowerCase();
    return sortedAssets.filter((asset) => {
      // Món chỉ sinh nội bộ (VD: mẩu giấy pH xé từ tập) không liệt kê cho
      // người dùng chọn — entry vẫn tồn tại trong catalog để xé giấy được.
      if (!isListableCatalogAsset(asset)) return false;
      if (q !== '') {
        const shortName = (SHORT_VI_NAMES[asset.assetId] || '').toLowerCase();
        const inTextbook =
          asset.textbookRef?.lesson.toLowerCase().includes(q) ||
          asset.textbookRef?.chapter.toLowerCase().includes(q) ||
          asset.textbookRef?.standardFunction.toLowerCase().includes(q);
        if (
          !asset.name.vi.toLowerCase().includes(q) &&
          !shortName.includes(q) &&
          !inTextbook &&
          !asset.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          return false;
        }
      }

      if (activeCategory === 'all') return true;
      if (activeCategory === 'specimens') {
        return (
          asset.kind === 'specimen' ||
          asset.category === 'solid-specimens' ||
          asset.category === 'hollow-specimens'
        );
      }
      if (activeCategory === 'volume-measurement') {
        return (
          asset.category === 'volume-measurement' ||
          asset.category === 'laboratory-glassware' ||
          asset.categoryIds.includes('volume-measurement') ||
          asset.categoryIds.includes('laboratory-glassware')
        );
      }
      if (activeCategory === 'force-measurement') {
        return (
          asset.category === 'force-measurement' ||
          asset.category === 'length-measurement' ||
          asset.category === 'thermal-equipment' ||
          asset.category === 'support-hardware' ||
          asset.categoryIds.includes('force-measurement') ||
          asset.categoryIds.includes('length-measurement') ||
          asset.categoryIds.includes('thermal-equipment')
        );
      }
      return (
        asset.category === activeCategory ||
        asset.categoryIds.includes(activeCategory)
      );
    });
  }, [sortedAssets, search, activeCategory]);

  /** Số hiện trên nút thư viện: khi không tìm/lọc thì hiện tổng số thiết
   *  bị của danh mục (117 — khớp số trang chủ) thay vì số món đang liệt
   *  kê (116 — thiếu mẩu giấy pH chỉ sinh nội bộ, không liệt kê). Khi
   *  đang tìm/lọc thì hiện số món khớp bộ lọc để người dùng biết kết quả.
   *  Preview 1521d7b4 bắt lỗi: nút thư viện ghi 116 trong khi trang chủ
   *  ghi 117. */
  const isFiltering = search.trim() !== '' || activeCategory !== 'all';
  const libraryCount = isFiltering ? filtered.length : assets.length;

  const effectiveSelectedId =
    selectedAssetId || filtered[0]?.assetId || 'OL3D-EQP-BAL-0001';
  const effectiveSelectedAsset =
    assets.find((a) => a.assetId === effectiveSelectedId) || filtered[0] || assets[0];

  const handlePlaceAssetOnTable = (assetId: string) => {
    equipmentImagePreviewController.hide('close');
    onAddAssetToTable(assetId);
    if (typeof window !== 'undefined' && window.innerWidth < 768 && !isCollapsed) {
      onToggleCollapse();
    }
  };

  if (isCollapsed) {
    return (
      <aside
        className={`hidden md:flex w-10 border rounded-[10px] py-2 flex-col items-center justify-start gap-2 h-full shrink-0 select-none transition-colors z-20 ${
          isDarkMode
            ? 'bg-[#131E30] border-[#263854] text-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.3)]'
            : 'bg-[#F2F6FB] border-[#C4D5E8] text-[#123059] shadow-[0_2px_10px_rgba(18,52,107,0.06)]'
        }`}
      >
        {/* Nút màu đỏ trên cùng: Hiện / Mở thanh danh sách thiết bị */}
        <button
          type="button"
          onClick={() => {
            setIsEquipmentListVisible(true);
            onToggleCollapse();
          }}
          className="w-8 h-8 rounded-[7px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white flex flex-col items-center justify-center transition-colors cursor-pointer shadow-xs"
          title={`Hiện thanh công cụ danh sách thiết bị (${assets.length})`}
          aria-label="Hiện danh sách thiết bị"
        >
          <PanelLeftOpen className="w-3.5 h-3.5 text-white" />
          <span className="text-[9px] font-extrabold leading-none mt-0.5">
            {assets.length}
          </span>
        </button>

        {/* Ngay dưới nút màu đỏ: Nút mở thư viện dụng cụ & Nạp .HTML */}
        <div className="flex flex-col items-center gap-1.5 pt-1 border-t border-current/15">
          <button
            type="button"
            onClick={() => {
              setIsEquipmentListVisible(true);
              onToggleCollapse();
            }}
            className="w-8 h-8 rounded-[7px] bg-[#0284C7] hover:bg-[#0369A1] border border-[#38BDF8] text-white flex flex-col items-center justify-center transition-colors cursor-pointer shadow-xs"
            title="Mở thư viện dụng cụ thí nghiệm (Danh sách thiết bị 3D)"
            aria-label="Mở thư viện dụng cụ"
          >
            <Box className="w-3.5 h-3.5 text-white" />
            <span className="text-[8px] font-extrabold leading-none mt-0.5">
              Dụng cụ
            </span>
          </button>
        </div>
      </aside>
    );
  }

  const currentCategoryLabel =
    REFERENCE_CATEGORIES.find((c) => c.id === activeCategory)?.label ||
    'Tất cả';

  return (
    <aside
      aria-label="Danh mục thiết bị thí nghiệm"
      className={`fixed inset-0 z-40 w-full md:static md:z-20 md:w-[274px] lg:w-[292px] md:border md:rounded-[12px] p-3 safe-top safe-bottom flex flex-col h-full shrink-0 select-none transition-colors ${
        isDarkMode
          ? 'bg-[#131E30] md:border-[#263854] text-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.3)]'
          : 'bg-[#F2F6FB] md:border-[#C4D5E8] text-[#123059] shadow-[0_2px_10px_rgba(18,52,107,0.06)]'
      }`}
    >
      {/* 1. Nút Ẩn (màu đỏ) + Hộp “Thư viện” (libraries3D) + “Nạp .HTML” trên cùng 1 hàng */}
      <div className="flex items-center justify-between mb-2 md:mb-1.5 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="h-9 md:h-7 px-3 md:px-2.5 rounded-[8px] md:rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[13px] md:text-[12px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shrink-0 shadow-xs"
          title="Ẩn thanh công cụ danh mục thiết bị"
          aria-label="Ẩn danh mục thiết bị"
        >
          <PanelLeftClose className="w-4 h-4 md:w-3.5 md:h-3.5 text-white shrink-0" />
          <span className="md:hidden">Đóng</span>
          <span className="hidden md:inline">Ẩn</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Hộp "Thư viện": Nếu đã chỉ định -> mở luôn thư mục ra tab mới; Nếu chưa có -> bật hộp chỉ định áp dụng */}
          {libraryDiskStatus.hasConfiguredLibraryPath ? (
            <a
              href="/libraries3DLab/index.html"
              target="_blank"
              rel="noopener noreferrer"
              onContextMenu={(e) => {
                e.preventDefault();
                setShowLibraryPathBox((v) => !v);
              }}
              className="h-7 px-2.5 rounded-[6px] bg-[#1E6BFF] hover:bg-[#1557DB] border border-[#60A5FA] text-white text-[12px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shadow-xs whitespace-nowrap no-underline"
              title={`Đường dẫn libraries3D: ${libraryDiskStatus.configuredBasePath}\n• Bấm chuột trái: Mở luôn thư mục ra Tab mới\n• Nhấp chuột phải: Chỉ định lại đường dẫn`}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Thư viện</span>
              <ExternalLink className="w-3 h-3 opacity-85 shrink-0" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowLibraryPathBox((v) => !v)}
              className="h-7 px-2.5 rounded-[6px] bg-[#1E6BFF] hover:bg-[#1557DB] border border-[#60A5FA] text-white text-[12px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
              title="Chưa chỉ định đường dẫn thư mục libraries3D — Bấm để chỉ định & áp dụng"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Thư viện</span>
            </button>
          )}

          {onOpenHtmlModuleImporter && (
            <button
              type="button"
              onClick={onOpenHtmlModuleImporter}
              className="h-7 px-2.5 rounded-[6px] bg-[#047857] hover:bg-[#065F46] border border-[#34D399]/60 text-white text-[12px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
              title="Nạp thiết bị mới (.HTML)"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Nạp .HTML</span>
            </button>
          )}
        </div>
      </div>

      {/* 1B. Hàng nút ngay dưới nút màu đỏ: Mở thư viện dụng cụ & Ẩn/Hiện danh sách thiết bị */}
      <div className="flex items-center justify-between gap-1.5 mb-2 shrink-0">
        {libraryDiskStatus.hasConfiguredLibraryPath ? (
          <a
            href="/libraries3DLab/index.html"
            target="_blank"
            rel="noopener noreferrer"
            className={`h-7 px-2.5 rounded-[6px] border text-[11.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs no-underline ${
              isDarkMode
                ? 'bg-[#162642] hover:bg-[#1E345B] border-[#38BDF8]/70 text-[#7DD3FC]'
                : 'bg-[#E6F0FF] hover:bg-[#D4E6FF] border-[#60A5FA] text-[#0B3A7D]'
            }`}
            title="Mở kho thư viện dụng cụ 3D (libraries3DLab)"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#1E6BFF] shrink-0" />
            <span>Mở thư viện dụng cụ</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => setShowLibraryPathBox((v) => !v)}
            className={`h-7 px-2.5 rounded-[6px] border text-[11.5px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${
              isDarkMode
                ? 'bg-[#162642] hover:bg-[#1E345B] border-[#38BDF8]/70 text-[#7DD3FC]'
                : 'bg-[#E6F0FF] hover:bg-[#D4E6FF] border-[#60A5FA] text-[#0B3A7D]'
            }`}
            title="Mở hoặc chỉ định thư viện dụng cụ (libraries3DLab)"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#1E6BFF] shrink-0" />
            <span>Mở thư viện dụng cụ</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsEquipmentListVisible((v) => !v)}
          className={`h-7 px-2 rounded-[6px] border text-[11.5px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
            isEquipmentListVisible
              ? isDarkMode
                ? 'bg-[#1A273D] hover:bg-[#243552] border-[#3B5984] text-slate-200'
                : 'bg-white hover:bg-[#E6EEF8] border-[#88ADD8] text-[#123059]'
              : 'bg-[#0284C7] hover:bg-[#0369A1] border-[#38BDF8] text-white shadow-xs'
          }`}
          title={
            isEquipmentListVisible
              ? 'Ẩn danh sách thiết bị bên dưới'
              : `Hiện danh sách thiết bị (${libraryCount} dụng cụ)`
          }
        >
          {isEquipmentListVisible ? (
            <>
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span>Ẩn DS ({libraryCount})</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Hiện DS ({libraryCount})</span>
            </>
          )}
        </button>
      </div>

      {/* Hộp Chỉ định & Áp dụng đường dẫn đến thư mục libraries3D (Hiện khi chưa có hoặc khi cần đổi đường dẫn) */}
      {showLibraryPathBox && (
        <div
          ref={libraryPathBoxRef}
          onClick={(e) => e.stopPropagation()}
          className={`mb-2.5 p-2.5 rounded-[10px] border-[1.5px] space-y-2 shrink-0 relative z-40 ${
            isDarkMode
              ? 'bg-[#0D1829] border-[#38BDF8] text-white'
              : 'bg-white border-[#1D63E8] text-[#051630] shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-[#1E6BFF] shrink-0" />
              <span>Chỉ định thư mục libraries3D</span>
            </span>
            <button
              type="button"
              onClick={() => setShowLibraryPathBox(false)}
              className="p-0.5 rounded hover:bg-slate-500/20 cursor-pointer"
              title="Đóng"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="text"
            value={libraryPathDraft}
            onChange={(e) => setLibraryPathDraft(e.target.value)}
            placeholder="C:\Users\ltlie\Documents\libraries3DLab"
            className={`w-full px-2.5 py-1.5 rounded-[7px] border font-mono text-[11.5px] font-bold focus:outline-none ${
              isDarkMode
                ? 'bg-[#07101E] border-[#2E476B] text-sky-200 focus:border-[#00BCEB]'
                : 'bg-slate-50 border-[#88ADD8] text-[#051630] focus:border-[#1D63E8]'
            }`}
          />

          <input
            ref={libraryFolderInputRef}
            type="file"
            {...({
              webkitdirectory: '',
              directory: '',
            } as React.InputHTMLAttributes<HTMLInputElement>)}
            multiple
            onChange={handleSelectFolderFromDisk}
            className="hidden"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => libraryFolderInputRef.current?.click()}
              className={`px-2.5 py-1.5 rounded-[7px] border text-[11.5px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                isDarkMode
                  ? 'bg-[#162338] hover:bg-[#1E2E48] border-[#3B5984] text-sky-200'
                  : 'bg-[#E6EEF8] hover:bg-[#D5E3F5] border-[#88ADD8] text-[#051630]'
              }`}
              title="Duyệt chọn thư mục libraries3DLab trên máy tính"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#1E6BFF]" />
              <span>Chọn thư mục...</span>
            </button>

            <button
              type="button"
              onClick={handleApplyLibraryPath}
              className="flex-1 py-1.5 px-2.5 rounded-[7px] bg-[#1E6BFF] hover:bg-[#1557DB] text-white text-[11.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
              <span>Áp dụng</span>
            </button>
          </div>

          {libraryDiskStatus.hasConfiguredLibraryPath && (
            <div className="pt-1 border-t border-current/10 flex items-center justify-between text-[11px]">
              <a
                href="/libraries3DLab/index.html"
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-[#1E6BFF] hover:underline flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Mở thư mục ra Tab mới</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  localDiskLibraryEngine.resetLibraryPathConfiguration();
                  setLibraryPathNotice('Đã đặt lại trạng thái chưa chỉ định.');
                }}
                className="text-rose-500 font-bold hover:underline cursor-pointer"
              >
                Đặt lại
              </button>
            </div>
          )}

          {libraryPathNotice && (
            <div className="text-[11px] font-bold text-emerald-500">
              {libraryPathNotice}
            </div>
          )}
        </div>
      )}

      {/* 2. Ô tìm kiếm ngắn gọn, chữ đậm + Recent Searches (5 từ khóa gần đây) */}
      <div ref={sidebarSearchRef} className="relative mb-2 shrink-0 z-30">
        <Search
          className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
            isDarkMode ? 'text-[#38BDF8]' : 'text-[#1D63E8]'
          }`}
        />
        <input
          type="text"
          value={search}
          onFocus={() => setIsSearchFocused(true)}
          onBlur={() => {
            window.setTimeout(() => setIsSearchFocused(false), 180);
          }}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && search.trim()) {
              onCommitSearch?.(search.trim());
              setIsSearchFocused(false);
            }
          }}
          placeholder="Tìm dụng cụ, bài học..."
          className={`w-full border-[1.5px] rounded-[9px] pl-9 pr-8 py-2 md:py-1.5 text-[15px] md:text-[14.5px] font-extrabold focus:outline-none transition-colors ${
            isDarkMode
              ? 'bg-[#162338] border-[#3B5984] focus:border-[#00BCEB] text-white placeholder:text-slate-300'
              : 'bg-white border-[#88ADD8] focus:border-[#1D63E8] text-[#051630] placeholder:text-[#2B476B]'
          }`}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer ${
              isDarkMode
                ? 'bg-slate-700 text-white hover:bg-slate-600'
                : 'bg-slate-200 text-[#051630] hover:bg-slate-300'
            }`}
            title="Xóa tìm kiếm"
          >
            <X className="w-3 h-3 stroke-[2.6]" />
          </button>
        )}

        {/* Popover Glassmorphism: 5 Tìm kiếm gần đây khi focus ô tìm kiếm sidebar */}
        {isSearchFocused && recentSearches.length > 0 && (
          <div
            className={`absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-[11px] border-[1.5px] p-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-2xl ${
              isDarkMode
                ? 'bg-[#081528]/78 border-[#38BDF8]/80 text-white'
                : 'bg-white/82 border-[#1D63E8]/80 text-[#051630]'
            }`}
          >
            <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1 border-b border-current/15">
              <span className="text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#0284C7]" />
                Tìm kiếm gần đây ({recentSearches.slice(0, 5).length})
              </span>
              {onClearRecentSearches && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onClearRecentSearches();
                  }}
                  className="text-[11px] font-extrabold text-rose-500 hover:underline cursor-pointer"
                >
                  Xóa hết
                </button>
              )}
            </div>
            <div className="space-y-1">
              {recentSearches.slice(0, 5).map((term) => (
                <div
                  key={term}
                  className={`flex items-center justify-between rounded-[7px] px-2 py-1 text-[13px] font-extrabold transition-colors ${
                    isDarkMode
                      ? 'hover:bg-[#1E6BFF]/40 text-white'
                      : 'hover:bg-[#DCE8F8] text-[#051630]'
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (onSelectRecentSearch) onSelectRecentSearch(term);
                      else setSearch(term);
                      setIsSearchFocused(false);
                    }}
                    className="flex-1 text-left truncate cursor-pointer flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{term}</span>
                  </button>
                  {onRemoveRecentSearch && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemoveRecentSearch(term);
                      }}
                      className="p-0.5 rounded hover:bg-rose-500/20 text-rose-500 cursor-pointer ml-1"
                      title="Xóa từ khóa này"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3A. Thanh chọn nhóm thiết bị cuộn ngang trên Mobile (< 768px) để tiết kiệm chiều cao */}
      <div
        className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-2 mb-1.5 shrink-0 no-scrollbar"
        role="listbox"
        aria-label="Danh mục dụng cụ trên điện thoại"
      >
        {REFERENCE_CATEGORIES.map((cat) => {
          const isSelected = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                isSelected
                  ? 'bg-[#1D63E8] text-white border-[#00BCEB] font-extrabold shadow-xs'
                  : isDarkMode
                    ? 'bg-[#162234] text-white border-[#3B5984] font-bold'
                    : 'bg-[#DCE8F8] text-[#051630] border-[#88ADD8] font-bold'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 3B. Danh mục dọc chuẩn trên Desktop (md+ >= 768px) — Có thanh tiêu đề Ẩn/Hiện gọn gàng */}
      <div className="hidden md:flex flex-col mb-2 shrink-0">
        <div className="flex items-center justify-between mb-1 px-0.5">
          <button
            type="button"
            onClick={() => setIsCategoryListOpen((v) => !v)}
            className={`text-[12px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
              isDarkMode
                ? 'text-sky-300 hover:text-white'
                : 'text-[#0B3A7D] hover:text-[#1E6BFF]'
            }`}
            title={
              isCategoryListOpen
                ? 'Thu gọn hộp phân loại nhóm dụng cụ để mở rộng danh sách thiết bị'
                : 'Hiện hộp phân loại nhóm dụng cụ'
            }
          >
            {isCategoryListOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Nhóm: {currentCategoryLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCategoryListOpen((v) => !v)}
            className={`px-2 py-0.5 rounded-[5px] text-[11px] font-extrabold border cursor-pointer transition-colors ${
              isDarkMode
                ? 'bg-[#162234] hover:bg-[#1E2E48] border-[#3B5984] text-sky-300'
                : 'bg-[#DCE8F8] hover:bg-[#C9DDF6] border-[#88ADD8] text-[#0B3A7D]'
            }`}
          >
            {isCategoryListOpen ? 'Thu gọn nhóm' : 'Chọn nhóm'}
          </button>
        </div>

        {isCategoryListOpen && (
          <div
            className={`border-[1.5px] rounded-[10px] p-1.5 space-y-0.5 max-h-[148px] overflow-y-auto ${
              isDarkMode
                ? 'bg-[#162234] border-[#3B5984]'
                : 'bg-[#E2ECF8] border-[#88ADD8]'
            }`}
            role="listbox"
            aria-label="Danh mục dụng cụ"
          >
            {REFERENCE_CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full px-2.5 py-1.5 rounded-[7px] text-left text-[13.5px] flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1D63E8] text-white font-extrabold shadow-xs'
                      : isDarkMode
                        ? 'text-white hover:bg-[#1E2E48] font-bold'
                        : 'text-[#051630] hover:bg-[#C9DDF6] font-bold'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      isSelected
                        ? 'text-white'
                        : isDarkMode
                          ? 'text-slate-300'
                          : 'text-[#1E3A5F]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Lưới thẻ thiết bị cảm ứng (Có hỗ trợ Ẩn/Hiện danh sách thiết bị mượt mà) */}
      {!isEquipmentListVisible ? (
        <div
          className={`flex-1 rounded-[10px] border border-dashed p-4 flex flex-col items-center justify-center text-center gap-2.5 ${
            isDarkMode
              ? 'bg-[#0F1826]/70 border-[#2E476B] text-slate-300'
              : 'bg-white/70 border-[#88ADD8] text-[#123059]'
          }`}
        >
          <Box className="w-7 h-7 text-[#1E6BFF] opacity-85" />
          <p className="text-[13px] font-extrabold leading-snug">
            Danh sách thiết bị đang tạm ẩn ({libraryCount} dụng cụ)
          </p>
          <button
            type="button"
            onClick={() => setIsEquipmentListVisible(true)}
            className="px-3.5 py-1.5 rounded-[8px] bg-[#1E6BFF] hover:bg-[#1557DB] border border-[#60A5FA] text-white text-[12.5px] font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Hiện danh sách thiết bị ({libraryCount})</span>
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-0.5 min-h-0">
          {filtered.length === 0 ? (
            <div className="py-8 px-3 text-center space-y-2">
              <p
                className={`text-[15px] font-medium ${
                  isDarkMode ? 'text-slate-400' : 'text-[#4B6280]'
                }`}
              >
                Không tìm thấy dụng cụ.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCategory('all');
                }}
                className={`min-h-[42px] px-4 py-1.5 rounded-[8px] text-[14px] font-bold ${
                  isDarkMode
                    ? 'bg-[#1A273D] text-[#00BCEB] hover:bg-[#243552]'
                    : 'bg-[#DCE8F8] text-[#1D63E8] hover:bg-[#C4D5E8]'
                }`}
              >
                Xem tất cả
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-2 pb-2">
              {onSpawnDcWire &&
                (activeCategory === 'electrical-equipment' ||
                  (search.trim() !== '' &&
                    /dây|day|đỏ|do|xanh|mạch|mach|chuối|chuoi|điện|dien/i.test(
                      search.trim(),
                    ))) &&
                [
                  {
                    id: 'virtual-dc-wire-red',
                    label: 'Dây điện đỏ (+)',
                    colorHex: 0xef4444,
                    stroke: '#dc2626',
                    photo: '/assets/aistudio/day-dien-mau-do_5df4515d.jpg',
                  },
                  {
                    id: 'virtual-dc-wire-blue',
                    label: 'Dây điện xanh (-)',
                    colorHex: 0x2563eb,
                    stroke: '#1d63b8',
                    photo: '/assets/aistudio/day-dien-mau-xanh_7d3ad33f.jpg',
                  },
                ].map((wireCard) => (
                  <div
                    key={wireCard.id}
                    onClick={() => {
                      try {
                        labSoundEngine.play('ui-toggle', 0.75);
                      } catch {
                        // ignore
                      }
                      onSpawnDcWire(wireCard.colorHex);
                    }}
                    title={`Lấy 1 sợi ${wireCard.label} đặt ra bàn thí nghiệm 3D`}
                    className={`group p-2.5 rounded-[10px] transition-all cursor-pointer flex flex-col items-center justify-between text-center relative border ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#263854] hover:border-[#00BCEB]'
                        : 'bg-[#E6EEF8] border-[#C4D5E8] hover:border-[#00BCEB]'
                    }`}
                  >
                    <div className="w-full aspect-square max-w-[74px] rounded-[8px] overflow-hidden bg-white/95 flex items-center justify-center p-1 mb-1.5 border border-slate-300/60">
                      <img
                        src={wireCard.photo}
                        alt={wireCard.label}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[11.5px] font-extrabold leading-tight line-clamp-2">
                      {wireCard.label}
                    </span>
                    <span
                      className="mt-1.5 w-full py-1 rounded-[6px] text-[11px] font-extrabold text-white flex items-center justify-center gap-1 shadow-2xs"
                      style={{ backgroundColor: wireCard.stroke }}
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>Lấy dây</span>
                    </span>
                  </div>
                ))}
              {filtered.map((asset) => {
                const isSelected = asset.assetId === effectiveSelectedId;
                const isOnTable = presentAssetIds.has(asset.assetId);
                const isOverridden = Boolean(
                  htmlEquipmentModuleRegistry.getAssetOverride(asset.assetId),
                );
                const hasRealPhotoInLibrary = Boolean(
                  htmlEquipmentModuleRegistry.getUploadedRealPhoto(
                    asset.assetId,
                  ) || PREINSTALLED_LIBRARY_REAL_PHOTOS[asset.assetId],
                );
                const displayName = isOverridden
                  ? asset.name.vi
                  : SHORT_VI_NAMES[asset.assetId] || asset.name.vi;

                return (
                  <div
                    key={asset.assetId}
                    data-module-id={asset.assetId}
                    data-preview-trigger="true"
                    draggable
                    onDragStart={(e) => {
                      setActiveDraggedAssetId(asset.assetId);
                      try {
                        e.dataTransfer.setData(DROP_ASSET_MIME, asset.assetId);
                        e.dataTransfer.setData('text/plain', asset.assetId);
                        e.dataTransfer.effectAllowed = 'copy';
                      } catch {
                        // Một số trình duyệt/thiết bị cảm ứng giới hạn dataTransfer — đã có activeDraggedAssetId dự phòng.
                      }
                      try {
                        labSoundEngine.play('grab-pickup', 0.8);
                      } catch {
                        // Bỏ qua lỗi âm thanh — không được phá thao tác kéo.
                      }
                      try {
                        equipmentImagePreviewController.hide('close');
                      } catch {
                        // Bỏ qua — không được phá thao tác kéo.
                      }
                    }}
                    onDragEnd={() => {
                      clearActiveDraggedAssetId();
                    }}
                    onClick={() => {
                      labSoundEngine.play('ui-toggle', 0.65);
                      onSelectAsset(asset.assetId);
                      equipmentImagePreviewController.preview(
                        asset.assetId,
                        'pinned',
                      );
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      labSoundEngine.play('ui-toggle', 0.65);
                      onSelectAsset(asset.assetId);
                      equipmentImagePreviewController.preview(
                        asset.assetId,
                        'pinned',
                      );
                    }}
                    title={`${asset.name.vi} — Nhấp chuột trái để xem bảng chi tiết; kéo thả vào khung 3D để đặt lên bàn`}
                    className={`group p-2.5 rounded-[10px] transition-all cursor-pointer flex flex-col items-center justify-between text-center relative border ${
                      isSelected
                        ? isDarkMode
                          ? 'border-2 border-[#00BCEB] bg-[#1D63E8]/25 shadow-xs'
                          : 'border-2 border-[#1D63E8] bg-[#DCE8F8] shadow-xs'
                        : isDarkMode
                          ? 'bg-[#1A273D] border-[#263854] hover:border-[#00BCEB]'
                          : 'bg-[#E6EEF8] border-[#C4D5E8] hover:border-[#00BCEB]'
                    }`}
                  >
                    {/* Nút gọi Ảnh thật & Cài đặt hình ảnh góc trái trên */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        labSoundEngine.play('ui-toggle', 0.75);
                        onSelectAsset(asset.assetId);
                        equipmentImagePreviewController.preview(
                          asset.assetId,
                          'pinned',
                        );
                      }}
                      title={
                        hasRealPhotoInLibrary
                          ? `Có ảnh thực tế 240×240 trong thư viện: ${asset.name.vi}`
                          : `Mặc định (Chưa có ảnh thật) — Bấm để xem / cập nhật: ${asset.name.vi}`
                      }
                      className={`absolute top-1.5 left-1.5 w-7 h-7 md:w-5.5 md:h-5.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        hasRealPhotoInLibrary
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/50 hover:bg-emerald-500 hover:text-slate-950'
                          : isDarkMode
                            ? 'bg-[#131E30]/90 text-slate-400 hover:bg-amber-400 hover:text-[#0B121E]'
                            : 'bg-white/95 text-[#4B6280] hover:bg-[#1D63E8] hover:text-white border border-[#C4D5E8]'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>

                    {/* Dấu tick xanh báo hiệu thiết bị đang được đặt trên bàn (đặt cạnh nút camera hoặc góc dưới) */}
                    {isOnTable && (
                      <span
                        className="absolute top-1.5 left-8 md:left-7.5 w-5 h-5 md:w-4.5 md:h-4.5 rounded-full bg-[#22C55E] text-white flex items-center justify-center shadow-xs"
                        title="Đã đặt trên bàn"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}

                    {/* NÚT XÓA VĨNH VIỄN THIẾT BỊ (GÓC PHẢI TRÊN CỦA THẺ) */}
                    {onDeleteAsset && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          labSoundEngine.play('ui-click', 0.75);
                          onDeleteAsset(asset);
                        }}
                        title={`Xóa vĩnh viễn dụng cụ "${displayName}"`}
                        aria-label={`Xóa vĩnh viễn ${displayName}`}
                        className={`absolute top-1.5 right-1.5 w-7 h-7 md:w-5.5 md:h-5.5 rounded-full flex items-center justify-center transition-colors cursor-pointer border ${
                          isDarkMode
                            ? 'bg-rose-950/75 text-rose-300 border-rose-500/50 hover:bg-rose-600 hover:text-white hover:border-rose-400'
                            : 'bg-white/95 text-rose-600 border-rose-300 hover:bg-rose-600 hover:text-white hover:border-rose-600'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div className="w-full h-[62px] flex items-center justify-center mt-1">
                      <LazyEquipmentThumbnail
                        archetype={asset.geometry.proceduralArchetype}
                        assetId={asset.assetId}
                        className="w-[56px] h-[56px]"
                      />
                    </div>

                    <span
                      className={`text-[14px] font-extrabold leading-snug line-clamp-2 mt-1.5 ${
                        isDarkMode ? 'text-white' : 'text-[#051630]'
                      }`}
                    >
                      {displayName}
                    </span>

                    {/* FIX 5 — Dụng cụ "mô hình tĩnh" hiện rõ nhãn cảnh báo trong thư viện. */}
                    {asset.operatingPrinciple === 'static-model' && (
                      <span
                        className="mt-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-black leading-tight"
                        title={STATIC_MODEL_WARNING_VI}
                      >
                        {STATIC_MODEL_WARNING_VI}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Đã bỏ menu nổi bên trái theo yêu cầu: nhấp chuột trái sẽ mở trực tiếp bảng trong suốt bên phải */}

      {/* 5. Cụm nút “+ Đặt lên bàn” nổi bật (trên Mobile có thêm nút Xem thông tin; trên máy tính xem chi tiết bằng nhấp đúp trực tiếp vào dụng cụ) */}
      <div
        className={`pt-2.5 mt-2 border-t shrink-0 flex items-center gap-2 ${
          isDarkMode ? 'border-[#263854]' : 'border-[#C4D5E8]'
        }`}
      >
        {effectiveSelectedAsset && (
          <button
            type="button"
            data-preview-trigger="true"
            onClick={() => {
              labSoundEngine.play('ui-toggle', 0.7);
              if (onInspectAssetDetail) {
                onInspectAssetDetail(effectiveSelectedAsset, false);
              }
            }}
            className={`md:hidden min-h-[44px] py-2 px-3.5 rounded-[9px] font-bold text-[14px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border shrink-0 ${
              isDarkMode
                ? 'bg-[#1A273D] hover:bg-[#243552] border-[#2E476B] text-slate-100'
                : 'bg-white hover:bg-[#E6EEF8] border-[#C4D5E8] text-[#123059]'
            }`}
            title="Xem thông tin chi tiết thiết bị"
          >
            <Info className="w-4 h-4 shrink-0 text-[#00BCEB]" />
            <span>Xem thông tin</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handlePlaceAssetOnTable(effectiveSelectedId)}
          className="flex-1 min-h-[44px] md:min-h-0 py-2.5 md:py-2 px-3.5 rounded-[9px] bg-[#1D63E8] hover:bg-[#1552C7] active:scale-[0.99] text-white font-extrabold text-[15.5px] md:text-[15px] flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4.5 h-4.5 stroke-[2.6]" />
          <span className="truncate">
            Đặt lên bàn
            {effectiveSelectedAsset
              ? ` (${SHORT_VI_NAMES[effectiveSelectedAsset.assetId] || effectiveSelectedAsset.name.vi})`
              : ''}
          </span>
        </button>
      </div>
    </aside>
  );
});

