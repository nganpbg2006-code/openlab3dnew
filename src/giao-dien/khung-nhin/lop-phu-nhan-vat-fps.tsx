import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  LogOut,
  RotateCw,
  User,
  Zap,
} from 'lucide-react';
import type { CharacterViewMode } from '../../phong-lab-3d/nhan-vat-goc-nhin-thu-nhat';

export interface FirstPersonHudOverlayProps {
  mode: CharacterViewMode;
  isMobilePhone: boolean;
  isPortrait: boolean;
  isPointerLocked: boolean;
  isSprintActive: boolean;
  nearbyLookLabelVi: string | null;
  activeLookLabelVi: string | null;
  onToggleSprint: () => void;
  onJump: () => void;
  onJoystickVector: (x: number, y: number) => void;
  onCrosshairMoveVector: (forward: number, sprint: boolean) => void;
  onTouchLookDelta: (dxPx: number, dyPx: number) => void;
  onEnterBenchLook: () => void;
  onEnterFirstPerson: () => void;
  onTogglePerspective: () => void;
  onExitMode: () => void;
}

export const FirstPersonHudOverlay: React.FC<FirstPersonHudOverlayProps> = React.memo(({
  mode,
  isMobilePhone,
  isPortrait,
  isPointerLocked,
  isSprintActive,
  nearbyLookLabelVi,
  activeLookLabelVi,
  onToggleSprint,
  onJump,
  onJoystickVector,
  onCrosshairMoveVector,
  onTouchLookDelta,
  onEnterBenchLook,
  onEnterFirstPerson,
  onTogglePerspective,
  onExitMode,
}) => {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [crosshairDragOffset, setCrosshairDragOffset] = useState<{
    active: boolean;
    x: number;
    y: number;
    sprint: boolean;
  }>({ active: false, x: 0, y: 0, sprint: false });
  const [landscapeHintDismissed, setLandscapeHintDismissed] = useState(false);

  const joystickTouchIdRef = useRef<number | null>(null);
  const joystickCenterRef = useRef<{ x: number; y: number; maxR: number }>({
    x: 0,
    y: 0,
    maxR: 42,
  });

  const lookTouchIdRef = useRef<number | null>(null);
  const lookPrevRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const crosshairDragRef = useRef<{
    pointerId: number;
    anchorX: number;
    anchorY: number;
    prevX: number;
    prevY: number;
  } | null>(null);

  const updateJoystickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const { x: cx, y: cy, maxR } = joystickCenterRef.current;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const scale = dist > maxR && dist > 1e-4 ? maxR / dist : 1;
      const clampedX = dx * scale;
      const clampedY = dy * scale;
      setKnobOffset({ x: clampedX, y: clampedY });
      onJoystickVector(clampedX / maxR, -clampedY / maxR);
    },
    [onJoystickVector],
  );

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joystickTouchIdRef.current !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joystickTouchIdRef.current = e.pointerId;
    joystickCenterRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
      maxR: Math.max(28, rect.width * 0.34),
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const resetJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joystickTouchIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickVector(0, 0);
  };

  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookTouchIdRef.current !== null) return;
    lookTouchIdRef.current = e.pointerId;
    lookPrevRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lookPrevRef.current.x;
    const dy = e.clientY - lookPrevRef.current.y;
    lookPrevRef.current = { x: e.clientX, y: e.clientY };
    onTouchLookDelta(dx, dy);
  };

  const resetLookTouch = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    lookTouchIdRef.current = null;
  };

  const handleCrosshairPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (crosshairDragRef.current !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    crosshairDragRef.current = {
      pointerId: e.pointerId,
      anchorX: rect.left + rect.width * 0.5,
      anchorY: rect.top + rect.height * 0.5,
      prevX: e.clientX,
      prevY: e.clientY,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    setCrosshairDragOffset({ active: true, x: 0, y: 0, sprint: false });
  };

  const handleCrosshairPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = crosshairDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const stepDx = e.clientX - drag.prevX;
    drag.prevX = e.clientX;
    drag.prevY = e.clientY;
    if (Math.abs(stepDx) > 0.25) {
      onTouchLookDelta(stepDx * 0.85, 0);
    }

    const totalDx = e.clientX - drag.anchorX;
    const totalDy = e.clientY - drag.anchorY;
    const maxR = 46;
    const dist = Math.hypot(totalDx, totalDy);
    const scale = dist > maxR && dist > 1e-4 ? maxR / dist : 1;
    const clampedX = totalDx * scale;
    const clampedY = totalDy * scale;

    // Kéo tâm lên trên (-Y màn hình) -> bước thẳng lên theo hướng tâm ngắm
    const pullUpPx = -totalDy;
    let forward = 0;
    let sprint = false;
    if (pullUpPx > 6) {
      forward = Math.min(1, (pullUpPx - 6) / 42);
      sprint = pullUpPx > 62;
    } else if (pullUpPx < -10) {
      forward = -Math.min(1, (-pullUpPx - 10) / 42);
    }
    onCrosshairMoveVector(forward, sprint);
    setCrosshairDragOffset({ active: true, x: clampedX, y: clampedY, sprint });
  };

  const resetCrosshairDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!crosshairDragRef.current || crosshairDragRef.current.pointerId !== e.pointerId) {
      return;
    }
    e.stopPropagation();
    crosshairDragRef.current = null;
    onCrosshairMoveVector(0, false);
    setCrosshairDragOffset({ active: false, x: 0, y: 0, sprint: false });
  };

  if (mode === 'overview') {
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={onEnterFirstPerson}
            className="px-3.5 py-1.5 rounded-[10px] bg-cyan-600/95 hover:bg-cyan-500 border border-cyan-300/80 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)] cursor-pointer whitespace-nowrap transition-colors"
            title="Vào lại trạng thái điều khiển nhân vật góc nhìn thứ nhất"
          >
            <User className="w-4 h-4 shrink-0" />
            <span>Vào nhân vật</span>
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'bench-look') {
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 rounded-[10px] bg-slate-950/92 border border-sky-400/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-[94vw]"
        >
          <Eye className="w-4 h-4 text-sky-300 shrink-0" />
          <div className="flex items-center gap-1.5 text-[12px] font-semibold min-w-0">
            <span className="text-sky-300 font-bold whitespace-nowrap">
              Chế độ chuyên sâu
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="text-white truncate">
              {activeLookLabelVi || 'Bàn thí nghiệm trung tâm'}
            </span>
          </div>
          <button
            type="button"
            onClick={onEnterFirstPerson}
            className="ml-1 px-2.5 py-1 rounded-[7px] bg-cyan-600 hover:bg-cyan-500 border border-cyan-300/60 text-white text-[11.5px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Quay lại trạng thái có nhân vật (Góc nhìn 1)"
          >
            <User className="w-3.5 h-3.5" />
            <span>Vào nhân vật</span>
          </button>
          <button
            type="button"
            onClick={onExitMode}
            className="px-2.5 py-1 rounded-[7px] bg-rose-600 hover:bg-rose-500 border border-rose-300/60 text-white text-[11.5px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Thoát khỏi nhìn bảng / bàn thí nghiệm (X hoặc Esc)"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Thoát (X)</span>
          </button>
        </div>
      </div>
    );
  }

  const isFirstPerson = mode === 'first-person';

  // mode === 'first-person' | 'third-person'
  return (
    <div className="pointer-events-none absolute inset-0 z-[26] select-none">
      {/* Tâm ngắm chuẩn ở chính giữa màn hình (hiển thị khi ở Góc nhìn thứ nhất) */}
      {isFirstPerson && (
      <div
        onPointerDown={handleCrosshairPointerDown}
        onPointerMove={handleCrosshairPointerMove}
        onPointerUp={resetCrosshairDrag}
        onPointerCancel={resetCrosshairDrag}
        title="Kéo tâm lên để bước tới theo hướng tâm, kéo ngang để xoay hướng nhìn"
        aria-label="Tâm ngắm điều khiển bước tới theo hướng nhìn"
        className={`pointer-events-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 flex items-center justify-center rounded-full touch-none transition-colors ${
          crosshairDragOffset.active
            ? 'cursor-grabbing bg-cyan-400/12 border border-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.35)]'
            : 'cursor-grab hover:bg-white/6 hover:border hover:border-white/25'
        }`}
      >
        {/* Vòng dẫn hướng khi kéo tâm */}
        {crosshairDragOffset.active && (
          <div
            aria-hidden="true"
            className="absolute w-24 h-24 rounded-full border border-cyan-300/45 bg-slate-950/20 pointer-events-none"
          />
        )}

        <div className="relative w-6 h-6 flex items-center justify-center pointer-events-none">
          <span className="absolute w-[18px] h-[2px] bg-white/90 rounded-full shadow-[0_0_3px_rgba(0,0,0,0.95)]" />
          <span className="absolute h-[18px] w-[2px] bg-white/90 rounded-full shadow-[0_0_3px_rgba(0,0,0,0.95)]" />
          <span
            style={
              crosshairDragOffset.active
                ? {
                    transform: `translate3d(${crosshairDragOffset.x}px, ${crosshairDragOffset.y}px, 0)`,
                  }
                : undefined
            }
            className={`w-2 h-2 rounded-full border border-slate-950/90 shadow-[0_0_6px_rgba(34,211,238,0.95)] transition-transform duration-75 ${
              crosshairDragOffset.sprint
                ? 'bg-amber-300 scale-125'
                : 'bg-cyan-300'
            }`}
          />
        </div>

        {crosshairDragOffset.active && (
          <div className="absolute -bottom-6 px-2 py-0.5 rounded bg-slate-950/88 border border-cyan-400/50 text-[10px] font-semibold text-cyan-200 whitespace-nowrap pointer-events-none">
            {crosshairDragOffset.sprint
              ? 'Đang chạy theo tâm'
              : crosshairDragOffset.y < -6
                ? 'Đang bước theo tâm'
                : 'Kéo lên để bước tới'}
          </div>
        )}
      </div>
      )}

      {/* Gợi ý Chế độ chuyên sâu [L] khi đứng gần bàn thí nghiệm hoặc bảng */}
      {nearbyLookLabelVi && !crosshairDragOffset.active && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center ${
            isFirstPerson ? 'top-[calc(50%+30px)]' : 'top-14'
          }`}
        >
          {isMobilePhone ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onEnterBenchLook}
              className="pointer-events-auto px-3 py-1.5 rounded-[9px] bg-slate-950/90 border border-sky-400/75 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-md whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-sky-300" />
              <span>Chế độ chuyên sâu: {nearbyLookLabelVi}</span>
            </button>
          ) : (
            <div className="px-3 py-1 rounded-[8px] bg-slate-950/88 border border-sky-400/65 text-white text-[11.5px] font-semibold whitespace-nowrap shadow-md">
              Bấm <span className="font-mono font-bold text-amber-300">[L]</span>{' '}
              — Chế độ chuyên sâu: {nearbyLookLabelVi}
            </div>
          )}
        </div>
      )}

      {/* Hướng dẫn xoay camera & chuyển đổi Góc nhìn 1 / Góc nhìn 3 trên Máy tính */}
      {!isMobilePhone && !isPointerLocked && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-[8px] bg-slate-950/88 border border-white/25 text-[11.5px] font-medium text-slate-100 whitespace-nowrap shadow-md">
          {isFirstPerson
            ? 'Góc nhìn 1 · Kéo chuột xoay camera · Kéo tâm (+) bước tới · Bấm [V] sang Góc nhìn 3'
            : 'Góc nhìn 3 (Toàn thân) · Kéo chuột xoay quanh nhân vật · Bấm [V] về Góc nhìn 1'}
        </div>
      )}

      {/* Trên Laptop / PC / Máy tính bảng: ẨN HOÀN TOÀN Joystick, chỉ hiện thanh phím tắt + nút chuyển Góc nhìn 1/3 gọn */}
      {!isMobilePhone && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute bottom-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-slate-950/90 border border-white/25 text-slate-100 text-[11.5px] font-medium shadow-[0_6px_18px_rgba(0,0,0,0.45)] max-w-[calc(100vw-24px)]"
        >
          <span className="whitespace-nowrap truncate">
            A / W / ↑ / PgUp: Đi | Shift: Chạy | Space: Nhảy | V: Đổi góc nhìn | L: Chuyên sâu | X: Thoát
          </span>
          <button
            type="button"
            onClick={onTogglePerspective}
            className="px-2 py-0.5 rounded-[6px] bg-cyan-600/95 hover:bg-cyan-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Chuyển nhanh giữa Góc nhìn thứ nhất và Góc nhìn thứ ba (V)"
          >
            {isFirstPerson ? 'Góc nhìn 3 (V)' : 'Góc nhìn 1 (V)'}
          </button>
          <button
            type="button"
            onClick={onExitMode}
            className="px-2 py-0.5 rounded-[6px] bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Thoát góc nhìn nhân vật (X)"
          >
            Thoát (X)
          </button>
        </div>
      )}

      {/* CHỈ HIỂN THỊ TRÊN ĐIỆN THOẠI CẢM ỨNG NHỎ (isMobilePhone === true) */}
      {isMobilePhone && (
        <>
          {/* Gợi ý xoay ngang màn hình khi điện thoại đang dựng dọc */}
          {isPortrait && !landscapeHintDismissed && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute top-14 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-slate-950/92 border border-amber-400/75 text-amber-200 text-[11.5px] font-semibold shadow-md whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5 shrink-0" />
              <span>Xoay ngang điện thoại để điều khiển dễ hơn</span>
              <button
                type="button"
                onClick={() => setLandscapeHintDismissed(true)}
                className="ml-1 px-1.5 py-0.5 rounded bg-white/15 text-white text-[10.5px] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Nửa màn hình bên phải: vùng vuốt cảm ứng xoay góc nhìn 360° */}
          <div
            onPointerDown={handleLookPointerDown}
            onPointerMove={handleLookPointerMove}
            onPointerUp={resetLookTouch}
            onPointerCancel={resetLookTouch}
            aria-label="Vuốt xoay góc nhìn nhân vật"
            className="pointer-events-auto absolute top-16 right-0 bottom-16 left-[42%] touch-none"
          />

          {/* Cụm Joystick ảo 4 hướng + Nút Chạy nhanh góc dưới bên trái */}
          <div className="pointer-events-auto absolute bottom-5 left-4 flex items-start gap-2">
            <div className="relative w-[124px] h-[124px]">
              {/* Nút Chạy nhanh tia sét cam đặt góc trên bên trái vòng Joystick */}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onToggleSprint}
                aria-pressed={isSprintActive}
                aria-label="Bật hoặc tắt chạy nhanh"
                className={`absolute -top-3 -left-1 z-10 w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                  isSprintActive
                    ? 'bg-orange-500 border-amber-200 text-white'
                    : 'bg-slate-950/88 border-orange-400/80 text-orange-300'
                }`}
              >
                <Zap className="w-5 h-5 fill-current" />
              </button>

              {/* Vòng Joystick ảo 4 hướng bán trong suốt */}
              <div
                onPointerDown={handleJoystickPointerDown}
                onPointerMove={handleJoystickPointerMove}
                onPointerUp={resetJoystick}
                onPointerCancel={resetJoystick}
                aria-label="Joystick di chuyển nhân vật"
                className="relative w-full h-full rounded-full bg-slate-950/55 border-2 border-cyan-300/60 flex items-center justify-center touch-none shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
              >
                <ArrowUp className="absolute top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-cyan-200/80" />
                <ArrowDown className="absolute bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-cyan-200/80" />
                <ArrowLeft className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cyan-200/80" />
                <ArrowRight className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cyan-200/80" />

                {/* Tâm Joystick phát sáng xanh cyan */}
                <div
                  style={{
                    transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                  }}
                  className="w-11 h-11 rounded-full bg-cyan-400/90 border-2 border-white shadow-[0_0_16px_rgba(34,211,238,0.9)] pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* Cụm nút hành động gọn góc dưới phải cho điện thoại: Nhảy, Chế độ chuyên sâu & Thoát */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute bottom-5 right-3 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={onTogglePerspective}
              aria-label="Chuyển đổi góc nhìn thứ nhất và thứ ba"
              className="min-h-[44px] px-2.5 rounded-[10px] bg-cyan-600/95 border border-cyan-300/80 text-white text-[12px] font-bold flex items-center gap-1 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <User className="w-4 h-4" />
              <span>{isFirstPerson ? 'Góc 3' : 'Góc 1'}</span>
            </button>
            <button
              type="button"
              onClick={onJump}
              aria-label="Nhảy lên"
              className="min-h-[44px] px-3 rounded-[10px] bg-emerald-600/95 border border-emerald-300/80 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <ArrowUp className="w-4 h-4" />
              <span>Nhảy</span>
            </button>
            <button
              type="button"
              onClick={onEnterBenchLook}
              className="min-h-[44px] px-3 rounded-[10px] bg-sky-600/95 border border-sky-300/80 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4" />
              <span>Chuyên sâu</span>
            </button>
            <button
              type="button"
              onClick={onExitMode}
              className="min-h-[44px] px-3 rounded-[10px] bg-rose-600/95 border border-rose-300/80 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Thoát</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
});
FirstPersonHudOverlay.displayName = 'FirstPersonHudOverlay';
