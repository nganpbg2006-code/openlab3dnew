/**
 * OPENLAB 3D — 3D SPATIAL CAUSAL NEURAL CONSTELLATION OVERLAY
 *
 * Hiển thị mạng lưới nhân quả trực tiếp trong không gian phòng thí nghiệm 3D
 * xoay quanh thiết bị trọng tâm vừa nhấp đúp chuột:
 * - Không đặt hộp chú thích đè lên đầu thiết bị 3D; toàn bộ thông số & chuỗi khám phá
 *   được thu gọn trong thanh nền trong suốt ở cạnh trên cùng màn hình.
 * - Nhấp vào bất kỳ thiết bị liên kết nào -> chuyển trọng tâm sang thiết bị đó & tiếp tục mở rộng chuỗi nhân quả.
 * - Kéo thả trực tiếp thẻ thiết bị từ mạng lưới xuống mặt bàn 3D (hoặc bấm "+ Ra bàn") để lôi ra thực tế.
 * - Chuyển đổi tức thì 2 chế độ: "Trong không gian 3D" <-> "Nền Mạng Nhân quả".
 * - Thiết kế tối ưu 60 FPS: không dùng backdrop-blur lên WebGL, chỉ dùng transform/opacity.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  GripVertical,
  Layers,
  Network,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CAUSAL_DIRECTION_META,
  resolveNeuralNode,
  type CausalEgoGraph,
  type CausalNeighborLink,
  type CausalNetworkDisplayMode,
} from '../../nghiep-vu/do-thi-nhan-qua-no-ron';
import {
  clearActiveDraggedAssetId,
  DROP_ASSET_MIME,
  setActiveDraggedAssetId,
} from '../../phong-lab-3d/tien-ich-tha-len-ban';
import {
  neuralConnectionEngine,
  PHYSICAL_LAW_MAPPINGS,
  type ComputedCausalInference,
} from '../../nghiep-vu/dong-co-ket-noi-no-ron';
import { latexToUnicode } from '../../tien-ich/latex-sang-unicode';

export interface SpatialCausalOverlayProps {
  egoGraph: CausalEgoGraph;
  focalScreenPos: { x: number; y: number } | null;
  viewportSize: { width: number; height: number };
  trailNodeIds: string[];
  displayMode: CausalNetworkDisplayMode;
  onChangeDisplayMode: (mode: CausalNetworkDisplayMode) => void;
  onTraverseToNode: (nodeIdOrAssetId: string) => void;
  onJumpToTrailIndex: (index: number) => void;
  onSpawnDeviceToBench: (assetId: string, labelVi: string) => void;
  onOpenEquipmentDetails?: (instanceId: string) => void;
  onClose: () => void;
}

interface PositionedSatellite {
  link: CausalNeighborLink;
  x: number;
  y: number;
  side: 'left' | 'right' | 'top' | 'bottom';
}

const MAX_ORBIT_CARDS = 8;

export const SpatialCausalNeuralOverlay: React.FC<SpatialCausalOverlayProps> = React.memo(
  ({
    egoGraph,
    focalScreenPos,
    viewportSize,
    trailNodeIds,
    displayMode,
    onChangeDisplayMode,
    onTraverseToNode,
    onJumpToTrailIndex,
    onSpawnDeviceToBench,
    onOpenEquipmentDetails,
    onClose,
  }) => {
    const [hoveredLink, setHoveredLink] = useState<CausalNeighborLink | null>(null);
    const [isDraggingOut, setIsDraggingOut] = useState<boolean>(false);
    const [pageIndex, setPageIndex] = useState<number>(0);
    const [liveInferences, setLiveInferences] = useState<ComputedCausalInference[]>(() =>
      neuralConnectionEngine.computeCausalInferences(),
    );

    useEffect(() => {
      return neuralConnectionEngine.subscribeToBus((_sigs, infs) => {
        setLiveInferences(infs);
      });
    }, []);

    // Đổi thiết bị trọng tâm -> đưa trang vệ tinh về 0 & xóa hover cũ
    useEffect(() => {
      setPageIndex(0);
      setHoveredLink(null);
    }, [egoGraph.focalNode.id]);

    // Phím Esc đóng nhanh lớp mạng nơ-ron không gian
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const vw = Math.max(360, viewportSize.width || 1100);
    const vh = Math.max(380, viewportSize.height || 680);
    const isCompactViewport = vw < 720;

    // Điểm neo trọng tâm (kẹp trong vùng an toàn để các nút vệ tinh không bao giờ bị cắt ra ngoài màn hình)
    const anchor = useMemo(() => {
      const safePadX = Math.min(isCompactViewport ? 120 : 240, vw * 0.28);
      const safeTopY = 128;
      const safeBottomY = Math.max(safeTopY + 110, vh - 132);
      if (!focalScreenPos) {
        return { x: vw * 0.5, y: Math.min(safeBottomY, vh * 0.48) };
      }
      return {
        x: Math.max(safePadX, Math.min(vw - safePadX, focalScreenPos.x)),
        y: Math.max(safeTopY, Math.min(safeBottomY, focalScreenPos.y)),
      };
    }, [focalScreenPos, vw, vh, isCompactViewport]);

    const totalPages = Math.max(1, Math.ceil(egoGraph.allLinks.length / MAX_ORBIT_CARDS));
    const safePage = Math.min(pageIndex, totalPages - 1);

    const visibleLinks = useMemo(() => {
      const start = safePage * MAX_ORBIT_CARDS;
      return egoGraph.allLinks.slice(start, start + MAX_ORBIT_CARDS);
    }, [egoGraph.allLinks, safePage]);

    // Tính vị trí vệ tinh theo hướng nhân quả: Nguyên nhân bên TRÁI, Kết quả bên PHẢI, Hai chiều TRÊN/DƯỚI
    const satellites = useMemo<PositionedSatellite[]>(() => {
      const leftList: CausalNeighborLink[] = [];
      const rightList: CausalNeighborLink[] = [];
      const bidirList: CausalNeighborLink[] = [];

      for (const link of visibleLinks) {
        if (link.direction === 'cause') leftList.push(link);
        else if (link.direction === 'effect') rightList.push(link);
        else bidirList.push(link);
      }

      while (bidirList.length > 2) {
        const extra = bidirList.pop()!;
        if (leftList.length <= rightList.length) leftList.push(extra);
        else rightList.push(extra);
      }

      const out: PositionedSatellite[] = [];
      const cardHalfW = isCompactViewport ? 82 : 98;
      const cardHalfH = 34;
      const radiusX = Math.max(
        isCompactViewport ? 112 : 176,
        Math.min(268, vw * (isCompactViewport ? 0.31 : 0.23)),
      );
      const radiusY = Math.max(106, Math.min(174, vh * 0.24));

      const clampX = (x: number) => Math.max(cardHalfW + 10, Math.min(vw - cardHalfW - 10, x));
      const clampY = (y: number) => Math.max(104, Math.min(vh - 96 - cardHalfH, y));

      leftList.forEach((link, idx) => {
        const count = leftList.length;
        const spread = Math.min(Math.PI * 0.66, Math.max(0.42, (count - 1) * 0.4));
        const t = count === 1 ? 0 : idx / (count - 1) - 0.5;
        const angle = Math.PI + t * spread;
        out.push({
          link,
          x: clampX(anchor.x + Math.cos(angle) * radiusX),
          y: clampY(anchor.y + Math.sin(angle) * radiusY),
          side: 'left',
        });
      });

      rightList.forEach((link, idx) => {
        const count = rightList.length;
        const spread = Math.min(Math.PI * 0.66, Math.max(0.42, (count - 1) * 0.4));
        const t = count === 1 ? 0 : idx / (count - 1) - 0.5;
        const angle = t * spread;
        out.push({
          link,
          x: clampX(anchor.x + Math.cos(angle) * radiusX),
          y: clampY(anchor.y + Math.sin(angle) * radiusY),
          side: 'right',
        });
      });

      bidirList.forEach((link, idx) => {
        const isTop = idx % 2 === 0;
        const offsetX = bidirList.length > 1 ? (idx === 0 ? -44 : 44) : 0;
        out.push({
          link,
          x: clampX(anchor.x + offsetX),
          y: clampY(anchor.y + (isTop ? -radiusY * 0.84 : radiusY * 0.82)),
          side: isTop ? 'top' : 'bottom',
        });
      });

      return out;
    }, [visibleLinks, anchor.x, anchor.y, vw, vh, isCompactViewport]);

    const activeDetailLink = hoveredLink ?? visibleLinks[0] ?? null;
    const missingDirectCount = useMemo(
      () => egoGraph.allLinks.filter((l) => !l.isOnBench).length,
      [egoGraph.allLinks],
    );

    const trailItems = useMemo(
      () =>
        trailNodeIds
          .map((id) => resolveNeuralNode(id))
          .filter((n): n is NonNullable<typeof n> => n !== null),
      [trailNodeIds],
    );

    const handleCardDragStart = (
      e: React.DragEvent<HTMLDivElement>,
      assetId: string,
    ) => {
      setActiveDraggedAssetId(assetId);
      setIsDraggingOut(true);
      try {
        e.dataTransfer.setData(DROP_ASSET_MIME, assetId);
        e.dataTransfer.setData('text/plain', assetId);
        e.dataTransfer.effectAllowed = 'copy';
      } catch {
        // Đã có activeDraggedAssetId dự phòng
      }
    };

    const handleCardDragEnd = () => {
      clearActiveDraggedAssetId();
      setIsDraggingOut(false);
    };

    const formulaPreview = useMemo(() => {
      if (egoGraph.contextFormulas.length > 0) {
        return latexToUnicode(egoGraph.contextFormulas[0].formula);
      }
      const raw = egoGraph.focalNode.mathFormula || egoGraph.focalNode.sgkFormula;
      return raw ? latexToUnicode(raw) : null;
    }, [egoGraph]);

    return (
      <div
        className={`absolute inset-0 z-[48] select-none overflow-hidden transition-opacity duration-150 ${
          isDraggingOut ? 'pointer-events-none opacity-45' : 'pointer-events-none'
        }`}
        aria-label="Mạng lưới nhân quả trong không gian 3D"
      >
        {/* Nhắc thao tác khi đang kéo thiết bị ra mặt bàn 3D */}
        {isDraggingOut && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-slate-950/65 border border-sky-400/65 text-xs font-semibold text-sky-100 shadow-lg whitespace-nowrap">
            Thả chuột trực tiếp lên mặt bàn 3D để đặt thiết bị vào phòng thí nghiệm
          </div>
        )}

        {/* Đường cung SVG nối trọng tâm tới các thiết bị liên kết (KHÔNG đặt hộp chữ che đầu thiết bị) */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="none"
        >
          <defs>
            <marker
              id="ol3d-arrow-cause"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#a855f7" />
            </marker>
            <marker
              id="ol3d-arrow-effect"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0ea5e9" />
            </marker>
            <marker
              id="ol3d-arrow-bidir"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
            </marker>
          </defs>

          {/* Vòng định vị mảnh quanh thiết bị trọng tâm trong không gian 3D */}
          <circle
            cx={anchor.x}
            cy={anchor.y}
            r={24}
            fill="rgba(14, 165, 233, 0.06)"
            stroke="rgba(56, 189, 248, 0.72)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <circle
            cx={anchor.x}
            cy={anchor.y}
            r={4.5}
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth={1.5}
          />

          {satellites.map((sat) => {
            const dirMeta = CAUSAL_DIRECTION_META[sat.link.direction];
            const isHovered = hoveredLink?.neighbor.id === sat.link.neighbor.id;
            const startX = sat.link.direction === 'cause' ? sat.x : anchor.x;
            const startY = sat.link.direction === 'cause' ? sat.y : anchor.y;
            const endX = sat.link.direction === 'cause' ? anchor.x : sat.x;
            const endY = sat.link.direction === 'cause' ? anchor.y : sat.y;

            const midX = (startX + endX) * 0.5;
            const midY = (startY + endY) * 0.5;
            const dx = endX - startX;
            const dy = endY - startY;
            const len = Math.hypot(dx, dy) || 1;
            const bend = Math.min(26, len * 0.14) * (sat.side === 'left' ? -1 : 1);
            const ctrlX = midX - (dy / len) * bend;
            const ctrlY = midY + (dx / len) * bend;

            const markerEnd =
              sat.link.direction === 'cause'
                ? 'url(#ol3d-arrow-cause)'
                : sat.link.direction === 'effect'
                  ? 'url(#ol3d-arrow-effect)'
                  : 'url(#ol3d-arrow-bidir)';

            return (
              <g key={sat.link.neighbor.id}>
                <path
                  d={`M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`}
                  fill="none"
                  stroke={dirMeta.colorHex}
                  strokeWidth={isHovered ? 2.5 : sat.link.isOnBench ? 1.9 : 1.4}
                  strokeOpacity={isHovered ? 0.95 : sat.link.isOnBench ? 0.82 : 0.62}
                  strokeDasharray={sat.link.isOnBench ? undefined : '5 4'}
                  markerEnd={markerEnd}
                />
              </g>
            );
          })}
        </svg>

        {/* THANH THÔNG SỐ & ĐIỀU HƯỚNG THU GỌN TRÊN NỀN TRONG SUỐT Ở ĐẦU MÀN HÌNH */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-11 md:top-10 left-1/2 -translate-x-1/2 w-[min(920px,96vw)] rounded-xl bg-slate-950/38 border border-white/18 px-3 py-1.5 text-white shadow-[0_6px_22px_rgba(0,0,0,0.24)] ${
            isDraggingOut ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Trọng tâm + Chuỗi khám phá nhân quả gọn trên 1 dòng */}
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar">
              <span className="text-sm leading-none shrink-0" aria-hidden="true">
                {egoGraph.focalNode.glyphIcon}
              </span>
              <span className="text-xs font-bold text-white whitespace-nowrap shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {egoGraph.focalNode.nameStudent}
              </span>
              <span className="text-[11px] text-sky-200/90 tabular-nums whitespace-nowrap shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                · {egoGraph.allLinks.length} liên kết
              </span>

              {trailItems.length > 1 && (
                <div className="flex items-center gap-1 pl-2 ml-1 border-l border-white/15 shrink-0">
                  {trailItems.map((item, idx) => {
                    const isLast = idx === trailItems.length - 1;
                    return (
                      <React.Fragment key={`${item.id}-${idx}`}>
                        {idx > 0 && (
                          <ArrowRight
                            className="w-3 h-3 text-slate-300/70 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToTrailIndex(idx)}
                          className={`px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            isLast
                              ? 'bg-sky-500/35 text-sky-100 font-semibold border border-sky-300/45'
                              : 'text-slate-200 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {item.shortKeyword || item.nameStudent}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bộ chuyển đổi 2 chế độ hiển thị + Đóng */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className="flex items-center p-0.5 rounded-lg bg-slate-950/45 border border-white/15"
                role="tablist"
                aria-label="Chế độ hiển thị mạng nhân quả"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={displayMode === 'in-space'}
                  onClick={() => onChangeDisplayMode('in-space')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-colors ${
                    displayMode === 'in-space'
                      ? 'bg-sky-600/90 text-white'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Không gian 3D</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={displayMode === 'network-canvas'}
                  onClick={() => onChangeDisplayMode('network-canvas')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-colors ${
                    displayMode === 'network-canvas'
                      ? 'bg-indigo-600/90 text-white'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Network className="w-3 h-3" />
                  <span>Nền Mạng</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-6.5 h-6.5 rounded-lg bg-slate-950/45 hover:bg-rose-600/85 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                title="Đóng mạng nhân quả (Esc)"
                aria-label="Đóng mạng nhân quả"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Hàng thông số ngắn gọn: diễn giải nhân quả + suy luận định luật trực tiếp */}
          {(activeDetailLink || liveInferences.length > 0) && (
            <div className="mt-1 pt-1 border-t border-white/12 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0 flex-1 truncate text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {activeDetailLink ? (
                  <>
                    <span
                      style={{ color: CAUSAL_DIRECTION_META[activeDetailLink.direction].colorHex }}
                      className="font-semibold"
                    >
                      {activeDetailLink.direction === 'cause'
                        ? `${activeDetailLink.neighbor.shortKeyword} → ${egoGraph.focalNode.shortKeyword}`
                        : activeDetailLink.direction === 'effect'
                          ? `${egoGraph.focalNode.shortKeyword} → ${activeDetailLink.neighbor.shortKeyword}`
                          : `${egoGraph.focalNode.shortKeyword} ↔ ${activeDetailLink.neighbor.shortKeyword}`}
                    </span>
                    <span className="text-white/40 mx-1.5" aria-hidden="true">·</span>
                    <span>{activeDetailLink.causalSummaryVi}</span>
                    {(() => {
                      const law = PHYSICAL_LAW_MAPPINGS[activeDetailLink.synapseType];
                      if (law) {
                        return (
                          <span className="text-sky-200 font-mono">
                            {' '}· {law.lawName} ({latexToUnicode(law.formula)})
                          </span>
                        );
                      }
                      return formulaPreview ? (
                        <span className="text-sky-200 font-mono"> · {formulaPreview}</span>
                      ) : null;
                    })()}
                  </>
                ) : (
                  <span>{egoGraph.focalNode.description}</span>
                )}
              </div>

              {liveInferences.length > 0 && (
                <span className="text-emerald-300 font-mono tabular-nums whitespace-nowrap shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {liveInferences[0].computedValueText}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Các nút thiết bị vệ tinh trong suốt nhẹ: Nhấp để duyệt sâu hơn, Kéo để lôi thẳng ra bàn 3D */}
        {satellites.map((sat) => {
          const { link } = sat;
          const dirMeta = CAUSAL_DIRECTION_META[link.direction];
          const isHovered = hoveredLink?.neighbor.id === link.neighbor.id;
          return (
            <div
              key={link.neighbor.id}
              draggable
              onDragStart={(e) => handleCardDragStart(e, link.neighbor.assetId)}
              onDragEnd={handleCardDragEnd}
              onMouseEnter={() => setHoveredLink(link)}
              onMouseLeave={() =>
                setHoveredLink((prev) => (prev?.neighbor.id === link.neighbor.id ? null : prev))
              }
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onTraverseToNode(link.neighbor.id);
              }}
              style={{
                transform: `translate3d(${sat.x.toFixed(1)}px, ${sat.y.toFixed(1)}px, 0) translate(-50%, -50%)`,
              }}
              className={`absolute top-0 left-0 ${
                isCompactViewport ? 'w-[164px]' : 'w-[196px]'
              } rounded-lg border px-2.5 py-2 transition-transform duration-150 cursor-pointer shadow-md ${
                isDraggingOut ? 'pointer-events-none' : 'pointer-events-auto'
              } ${
                isHovered
                  ? 'bg-slate-950/72 border-sky-300/85 scale-[1.03] z-20'
                  : 'bg-slate-950/48 border-white/20 hover:border-sky-300/65 z-10'
              }`}
              title={`Nhấp để xem liên kết của "${link.neighbor.nameStudent}" · Kéo thả xuống mặt bàn 3D để lôi ra thực tế`}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <GripVertical
                    className="w-3 h-3 text-slate-300/70 shrink-0 cursor-grab"
                    aria-hidden="true"
                  />
                  <span className="text-sm leading-none shrink-0" aria-hidden="true">
                    {link.neighbor.glyphIcon}
                  </span>
                  <span className="text-[11.5px] font-semibold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {link.neighbor.nameStudent}
                  </span>
                </div>
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-1 flex items-center gap-1 text-[10.5px] text-slate-200 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                <span style={{ color: dirMeta.colorHex }} className="font-semibold shrink-0">
                  {dirMeta.shortVi}
                </span>
                <span className="text-white/40" aria-hidden="true">·</span>
                <span className="truncate">{link.synapseLabelVi}</span>
              </div>

              <div className="mt-1.5 pt-1 border-t border-white/12 flex items-center justify-between gap-1.5 text-[10.5px]">
                <span
                  className={`truncate tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] ${
                    link.isOnBench ? 'text-emerald-300 font-medium' : 'text-slate-200/85'
                  }`}
                >
                  {link.isOnBench ? 'Trên bàn' : `+${link.nextHopCount} nhánh`}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSpawnDeviceToBench(link.neighbor.assetId, link.neighbor.nameStudent);
                  }}
                  className="px-1.5 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/45 border border-sky-300/45 text-white font-semibold whitespace-nowrap shrink-0 flex items-center gap-0.5 cursor-pointer transition-colors"
                  title="Đưa ngay thiết bị này ra bàn thí nghiệm 3D"
                >
                  <Plus className="w-3 h-3" />
                  <span>{link.isOnBench ? 'Thêm' : 'Ra bàn'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {/* THANH THAO TÁC PHỤ SIÊU GỌN Ở ĐÁY (NỀN TRONG SUỐT) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-xl bg-slate-950/38 border border-white/16 px-2.5 py-1.5 flex items-center gap-1.5 flex-wrap justify-center max-w-[94vw] text-white ${
            isDraggingOut ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          {totalPages > 1 && (
            <div className="flex items-center gap-1 pr-1.5 border-r border-white/15">
              <button
                type="button"
                onClick={() => setPageIndex((p) => (p - 1 + totalPages) % totalPages)}
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                title="Nhóm liên kết trước"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono text-slate-200 tabular-nums px-0.5">
                {safePage + 1}/{totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPageIndex((p) => (p + 1) % totalPages)}
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                title="Nhóm liên kết tiếp theo"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!egoGraph.isFocalOnBench && (
            <button
              type="button"
              onClick={() =>
                onSpawnDeviceToBench(
                  egoGraph.focalNode.assetId,
                  egoGraph.focalNode.nameStudent,
                )
              }
              className="px-2.5 py-1 rounded-lg bg-sky-600/85 hover:bg-sky-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lôi {egoGraph.focalNode.shortKeyword} ra bàn</span>
            </button>
          )}

          {missingDirectCount > 0 && (
            <button
              type="button"
              onClick={() => {
                const batch = egoGraph.allLinks.filter((l) => !l.isOnBench).slice(0, 3);
                batch.forEach((l) =>
                  onSpawnDeviceToBench(l.neighbor.assetId, l.neighbor.nameStudent),
                );
              }}
              className="px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
              title="Đưa nhanh tối đa 3 thiết bị liên kết trực tiếp chưa có lên bàn 3D"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Nạp thiết bị liên kết</span>
            </button>
          )}

          {egoGraph.focalBenchInstanceId && onOpenEquipmentDetails && (
            <button
              type="button"
              onClick={() => {
                const id = egoGraph.focalBenchInstanceId!;
                onClose();
                onOpenEquipmentDetails(id);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/18 text-slate-100 hover:text-white text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Điều khiển thiết bị
            </button>
          )}
        </div>
      </div>
    );
  },
);
