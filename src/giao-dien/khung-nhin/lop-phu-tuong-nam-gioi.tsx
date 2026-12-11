import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ImagePlus,
  Leaf,
  Link2,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  KINGDOM_PALETTES,
  NODE_MAP,
  searchKingdomNodes,
  type KingdomColorKey,
  type OrganismNode,
} from '../../phong-lab-3d/nam-gioi-sinh-vat/du-lieu-nam-gioi';
import {
  compressImageFile,
  isValidImageUrl,
  loadCustomImages,
  saveCustomImages,
  type CustomImageMap,
  type StoredCustomImage,
} from '../../phong-lab-3d/nam-gioi-sinh-vat/luu-tru-anh-sinh-vat';
import { OrganismIllustration } from './minh-hoa-sinh-vat';

export interface FiveKingdomsHoverTooltipState {
  node: OrganismNode;
  x: number;
  y: number;
}

export type FiveKingdomsCameraPreset = 'front' | 'iso' | 'workbench';

interface FiveKingdomsWallOverlayProps {
  hoveredTooltip: FiveKingdomsHoverTooltipState | null;
  tooltipRef?: React.RefObject<HTMLDivElement | null>;
  selectedNodeId: string | null;
  isControlBarOpen: boolean;
  onSelectNode: (nodeId: string, focusCam?: boolean) => void;
  onCloseDetail: () => void;
  onToggleControlBar: (open: boolean) => void;
  onCameraPreset: (preset: FiveKingdomsCameraPreset) => void;
}

const QUICK_KINGDOM_KEYS: KingdomColorKey[] = [
  'monera',
  'protista',
  'fungi',
  'plantae',
  'animalia',
];

interface DetailCardProps {
  node: OrganismNode;
  customImage?: StoredCustomImage;
  onSaveCustomImage: (
    nodeId: string,
    image: StoredCustomImage,
  ) => { ok: boolean; error?: string };
  onRemoveCustomImage: (nodeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onClose: () => void;
}

const FiveKingdomsDetailCard: React.FC<DetailCardProps> = ({
  node,
  customImage,
  onSaveCustomImage,
  onRemoveCustomImage,
  onSelectNode,
  onClose,
}) => {
  const palette = KINGDOM_PALETTES[node.kingdom];
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [urlLoadFailed, setUrlLoadFailed] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setIsEditingImage(false);
    setUrlInput(customImage?.sourceType === 'url' ? customImage.src : '');
    setImageError(null);
    setUrlLoadFailed(false);
  }, [node.id, customImage?.src, customImage?.sourceType]);

  const ancestors: OrganismNode[] = [];
  let cursor: OrganismNode | undefined = node.parentId
    ? NODE_MAP[node.parentId]
    : undefined;
  while (cursor) {
    ancestors.unshift(cursor);
    cursor = cursor.parentId ? NODE_MAP[cursor.parentId] : undefined;
  }

  const childrenNodes = (node.childIds || [])
    .map((id) => NODE_MAP[id])
    .filter((item): item is OrganismNode => Boolean(item));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    setIsCompressing(true);
    try {
      const compressedDataUrl = await compressImageFile(file);
      const res = onSaveCustomImage(node.id, {
        src: compressedDataUrl,
        sourceType: 'upload',
        updatedAt: Date.now(),
      });
      if (!res.ok) {
        setImageError(res.error || 'Không thể lưu ảnh vào trình duyệt.');
      } else {
        setUrlLoadFailed(false);
        setIsEditingImage(false);
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Lỗi xử lý tệp ảnh.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setImageError(null);
    const trimmed = urlInput.trim();
    if (!isValidImageUrl(trimmed)) {
      setImageError(
        'Đường dẫn ảnh không hợp lệ (cần bắt đầu bằng https:// hoặc http://).',
      );
      return;
    }
    const res = onSaveCustomImage(node.id, {
      src: trimmed,
      sourceType: 'url',
      updatedAt: Date.now(),
    });
    if (!res.ok) {
      setImageError(res.error || 'Không thể lưu đường dẫn ảnh.');
      return;
    }
    setUrlLoadFailed(false);
    setIsEditingImage(false);
  };

  const handleResetDefault = () => {
    setImageError(null);
    setUrlLoadFailed(false);
    setIsEditingImage(false);
    onRemoveCustomImage(node.id);
  };

  const showCustomImg = Boolean(customImage?.src) && !urlLoadFailed;

  return (
    <aside
      aria-label={`Thông tin chi tiết: ${node.title}`}
      className="fixed z-40 right-3 top-14 bottom-16 sm:right-5 sm:top-16 sm:bottom-auto sm:max-h-[calc(100vh-145px)] w-[min(410px,calc(100vw-24px))] flex flex-col rounded-2xl border border-white/15 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className="h-1 w-full shrink-0"
        style={{ backgroundColor: palette.primary }}
      />

      <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-white/10">
        <div className="min-w-0 flex-1">
          {ancestors.length > 0 && (
            <nav
              aria-label="Phân cấp"
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 mb-1"
            >
              {ancestors.map((anc, idx) => (
                <span key={anc.id} className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectNode(anc.id)}
                    className="hover:text-slate-100 underline-offset-2 hover:underline transition-colors rounded cursor-pointer"
                  >
                    {anc.title}
                  </button>
                  {idx < ancestors.length - 1 && <span aria-hidden="true">/</span>}
                </span>
              ))}
            </nav>
          )}
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50 leading-snug">
            {node.title}
          </h2>
          <p
            className="text-xs font-mono-tabular mt-0.5 truncate"
            style={{ color: palette.light }}
          >
            {node.latinName}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thẻ thông tin Hệ thống 5 Giới"
          className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto lab-scroll px-4 py-3.5 space-y-4">
        <section aria-label="Hình ảnh minh họa">
          <div className="relative aspect-[16/10] w-full rounded-lg border border-white/12 bg-slate-900 overflow-hidden">
            {showCustomImg ? (
              <img
                src={customImage!.src}
                alt={`Hình ảnh minh họa cho ${node.title}`}
                referrerPolicy="no-referrer"
                onError={() => {
                  setUrlLoadFailed(true);
                  setImageError(
                    'Không tải được ảnh từ đường dẫn này. Đang hiển thị hình mặc định.',
                  );
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <OrganismIllustration
                kind={node.illustration}
                kingdom={node.kingdom}
                title={node.title}
              />
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setImageError(null);
                setIsEditingImage((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/8 hover:bg-white/14 text-slate-100 border border-white/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{customImage ? 'Đổi hình ảnh' : 'Thêm / Đổi hình ảnh'}</span>
            </button>

            {customImage && (
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-transparent hover:bg-rose-500/15 text-slate-300 hover:text-rose-200 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa ảnh / Khôi phục mặc định</span>
              </button>
            )}
          </div>

          {imageError && (
            <p className="mt-2 text-xs text-rose-300 leading-relaxed" role="alert">
              {imageError}
            </p>
          )}

          {isEditingImage && (
            <div className="mt-2.5 p-3 rounded-lg border border-white/12 bg-slate-900/90 space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-200 mb-1.5">
                  Cách 1: Tải ảnh từ máy tính (.png, .jpg, .webp)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {isCompressing
                      ? 'Đang nén gọn ảnh...'
                      : 'Chọn tệp ảnh từ thiết bị'}
                  </span>
                </button>
              </div>

              <div className="h-px bg-white/10" />

              <form onSubmit={handleApplyUrl} className="space-y-2">
                <label
                  htmlFor={`img-url-${node.id}`}
                  className="block text-xs font-semibold text-slate-200"
                >
                  Cách 2: Dán đường dẫn ảnh (URL)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`img-url-${node.id}`}
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/sinh-vat.jpg"
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/12 hover:bg-white/20 text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lưu URL
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>

        <div className="space-y-3.5 text-[13px] leading-relaxed">
          <div className="pt-2.5 border-t border-white/10">
            <h3 className="text-xs font-bold text-slate-300 mb-1">
              01. Đặc điểm cấu tạo tế bào &amp; cơ thể
            </h3>
            <p className="text-slate-200">{node.structure}</p>
          </div>

          <div className="pt-2.5 border-t border-white/10">
            <h3 className="text-xs font-bold text-slate-300 mb-1">
              02. Hình thức dinh dưỡng
            </h3>
            <p className="text-slate-200">{node.nutrition}</p>
          </div>

          <div className="pt-2.5 border-t border-white/10">
            <h3 className="text-xs font-bold text-slate-300 mb-1">
              03. Đại diện tiêu biểu
            </h3>
            <p className="text-slate-200">{node.representatives}</p>
          </div>

          <div className="pt-2.5 border-t border-white/10">
            <h3 className="text-xs font-bold text-slate-300 mb-1">
              04. Vai trò trong tự nhiên &amp; đời sống
            </h3>
            <p className="text-slate-200">{node.role}</p>
          </div>

          <div className="pt-2.5 border-t border-white/10">
            <h3
              className="text-xs font-bold mb-1"
              style={{ color: palette.light }}
            >
              05. Đối chiếu Chương trình cũ (2006) vs Mới (2018)
            </h3>
            <p className="text-slate-200">{node.curriculumNote}</p>
          </div>
        </div>

        {(childrenNodes.length > 0 || node.parentId) && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            {childrenNodes.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">
                  Các nhánh trực thuộc ({childrenNodes.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {childrenNodes.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => onSelectNode(child.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/6 hover:bg-white/14 text-slate-100 border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{child.title}</span>
                      <ArrowUpRight className="w-3 h-3 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {node.parentId && NODE_MAP[node.parentId] && (
              <div>
                <button
                  type="button"
                  onClick={() => onSelectNode(node.parentId!)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-300 hover:text-teal-200 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Quay lên: {NODE_MAP[node.parentId].title}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

export const FiveKingdomsWallOverlay: React.FC<FiveKingdomsWallOverlayProps> = React.memo(({
  hoveredTooltip,
  tooltipRef,
  selectedNodeId,
  isControlBarOpen,
  onSelectNode,
  onCloseDetail,
  onToggleControlBar,
  onCameraPreset,
}) => {
  const selectedNode = selectedNodeId ? NODE_MAP[selectedNodeId] ?? null : null;
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [customImages, setCustomImages] = useState<CustomImageMap>(() =>
    typeof window !== 'undefined' ? loadCustomImages() : {},
  );

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchKingdomNodes(searchQuery).slice(0, 7);
  }, [searchQuery]);

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  useEffect(() => {
    if (!selectedNode && !isSearchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSearchOpen) {
          setIsSearchOpen(false);
          searchInputRef.current?.blur();
        } else if (selectedNode) {
          onCloseDetail();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNode, isSearchOpen, onCloseDetail]);

  const handleSaveCustomImage = (
    nodeId: string,
    image: StoredCustomImage,
  ): { ok: boolean; error?: string } => {
    const nextMap: CustomImageMap = { ...customImages, [nodeId]: image };
    const res = saveCustomImages(nextMap);
    if (res.ok) {
      setCustomImages(nextMap);
    }
    return res;
  };

  const handleRemoveCustomImage = (nodeId: string) => {
    const nextMap = { ...customImages };
    delete nextMap[nodeId];
    saveCustomImages(nextMap);
    setCustomImages(nextMap);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      onSelectNode(searchResults[0].id, true);
      setSearchQuery(searchResults[0].title);
      setIsSearchOpen(false);
    }
  };

  return (
    <>
      {/* 1. Lightweight Floating Hover Tooltip over 3D Left-Wall Nodes */}
      {hoveredTooltip && (
        <div
          ref={tooltipRef}
          className="pointer-events-none fixed z-40 rounded-xl bg-slate-950/95 border border-white/18 text-white px-3 py-2 text-xs shadow-2xl max-w-[260px]"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 270 : 800,
              hoveredTooltip.x + 16,
            )}px, ${Math.max(12, hoveredTooltip.y - 68)}px, 0)`,
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{
                backgroundColor: KINGDOM_PALETTES[hoveredTooltip.node.kingdom].primary,
              }}
            />
            <span className="font-bold text-slate-100 leading-tight truncate">
              {hoveredTooltip.node.title}
            </span>
          </div>
          <div
            className="text-[11px] font-mono-tabular mt-0.5 truncate"
            style={{
              color: KINGDOM_PALETTES[hoveredTooltip.node.kingdom].light,
            }}
          >
            {hoveredTooltip.node.subtitle || hoveredTooltip.node.latinName}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {KINGDOM_PALETTES[hoveredTooltip.node.kingdom].label} · Nhấp để tra cứu
          </div>
        </div>
      )}

      {/* 2. Right-Side Taxonomy & Specimen Detail Card */}
      {selectedNode && (
        <FiveKingdomsDetailCard
          node={selectedNode}
          customImage={customImages[selectedNode.id]}
          onSaveCustomImage={handleSaveCustomImage}
          onRemoveCustomImage={handleRemoveCustomImage}
          onSelectNode={(id) => onSelectNode(id, true)}
          onClose={onCloseDetail}
        />
      )}

      {/* 3. Five Kingdoms Wall Control Dock */}
      {isControlBarOpen && (
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[calc(100vw-16px)]"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl bg-slate-950/95 border border-slate-700/90 shadow-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-white">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-300 pr-1">
              <Leaf className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Bảng 5 Giới Sinh Vật</span>
            </div>

            {/* Quick Search with upward dropdown */}
            <div ref={searchContainerRef} className="relative">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  placeholder="Tìm: ếch, nấm, dương xỉ..."
                  aria-label="Tìm nhanh sinh vật hoặc ngành trong 5 giới"
                  className="w-[175px] sm:w-[210px] h-8 pl-8 pr-7 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-1.5 p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </form>

              {isSearchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute bottom-full left-0 mb-2 w-[260px] rounded-xl border border-white/15 bg-slate-950/98 shadow-2xl overflow-hidden z-50">
                  {searchResults.length > 0 ? (
                    <ul className="divide-y divide-white/8 max-h-60 overflow-y-auto lab-scroll">
                      {searchResults.map((item) => {
                        const pal = KINGDOM_PALETTES[item.kingdom];
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectNode(item.id, true);
                                setSearchQuery(item.title);
                                setIsSearchOpen(false);
                              }}
                              className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left hover:bg-white/8 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-100 truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {pal.label} · {item.subtitle || item.latinName}
                                </p>
                              </div>
                              <span
                                className="shrink-0 w-2.5 h-2.5 rounded-sm"
                                style={{ backgroundColor: pal.primary }}
                                aria-hidden="true"
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="px-3 py-2.5 text-xs text-slate-400">
                      Không tìm thấy "{searchQuery}".
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Quick Jump to 5 Kingdoms */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
              {QUICK_KINGDOM_KEYS.map((kKey) => {
                const pal = KINGDOM_PALETTES[kKey];
                const isActive = selectedNode?.kingdom === kKey;
                return (
                  <button
                    key={kKey}
                    type="button"
                    onClick={() => onSelectNode(kKey, true)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: pal.primary }}
                      aria-hidden="true"
                    />
                    <span>{pal.label.replace('Giới ', '')}</span>
                  </button>
                );
              })}
            </div>

            {/* Camera Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onCameraPreset('front')}
                className="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                title="Góc nhìn chính diện Bảng 5 Giới trên tường trái"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Chính diện</span>
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('iso')}
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
                title="Góc nhìn nghiêng 3D trên tường trái"
              >
                Góc 3D
              </button>
              <button
                type="button"
                onClick={() => onCameraPreset('workbench')}
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Về bàn TN
              </button>
              <button
                type="button"
                onClick={() => onToggleControlBar(false)}
                title="Thu gọn thanh Bảng 5 Giới"
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
