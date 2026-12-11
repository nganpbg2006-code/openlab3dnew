/**
 * Chống đè nhãn 2D trên bàn thí nghiệm (module thuần, không phụ thuộc
 * React/three — để test được bằng `npx tsx kiem-thu/nhan-chong-lap.test.ts`).
 *
 * BỐI CẢNH (lỗi Preview 03/12): sau khi đặt bộ Na+H₂O 14 món, các nhãn
 * "Cân điện tử / Vật rắn kim loại / Cốc đong / Bình tia / Lọ
 * phenolphthalein" che nhau, một số nhãn bị cắt ngắn.
 *
 * Cách cũ (trong LabViewport3D.tsx) chỉ so từng cặp một lần với ngưỡng X
 * cố định 118 px (nhãn thật rộng tới 240 px) rồi đẩy nhãn sau lên 32 px —
 * với 3 nhãn trở lên chụm lại thì nhãn bị đẩy vẫn đè nhãn thứ ba, và
 * nhãn dài vẫn chồng theo chiều ngang.
 *
 * Cách mới: đặt nhãn theo thứ tự ưu tiên (đang chọn → có màn hình số →
 * còn lại, giữ nguyên thứ tự chiếu), mỗi nhãn ước lượng hộp theo độ dài
 * chữ rồi dời xuống từng nấc (nhảy qua đáy hộp đang chặn) cho tới khi hết
 * va chạm; hết chỗ phía dưới thì xếp lên trên điểm gốc; nếu cả hai chiều
 * dọc đều hết chỗ (VD: 14 nhãn ở chế độ hướng dẫn, hộp cao hơn) thì dời
 * ngang sang cột bên cạnh; luôn kẹp hộp trong khung viewport.
 */

export interface LabelCollisionInput {
  x: number;
  y: number;
  title: string;
  readoutBadge?: string;
  isSelected?: boolean;
  isDigitalScale?: boolean;
}

/**
 * Ước lượng hộp hiển thị của một nhãn 2D (khớp cách render trong
 * LabViewport3D.tsx: nút neo đáy-giữa `translate(-50%, -100%)`, tiêu đề
 * cắt ở 180 px, toàn nhãn tối đa 240 px; hàng số đo mono 11 px; chế độ
 * hướng dẫn thêm 2 dòng gợi ý). Dùng để chống đè nhãn, không đo DOM thật
 * (nhãn render bằng React nên không đo được trước khi đặt).
 */
export function estimateProjectedLabelBox(
  title: string,
  readoutBadge: string | undefined,
  isGuideMode: boolean,
): { w: number; h: number } {
  const titleW = Math.min(title.length, 26) * 7;
  const badgeW = Math.min((readoutBadge ?? '').length, 34) * 6.6;
  const w = Math.min(240, Math.max(84, 46 + Math.max(titleW, badgeW)));
  const h = isGuideMode ? (readoutBadge ? 78 : 62) : readoutBadge ? 48 : 32;
  return { w, h };
}

/**
 * Xếp lại vị trí các nhãn 2D để không nhãn nào đè nhau (theo hộp ước
 * lượng). Trả về vị trí mới cùng thứ tự đầu vào; mỗi vị trí là điểm neo
 * đáy-giữa của nhãn (giống `x`/`y` của ProjectedLabel).
 */
export function resolveProjectedLabelCollisions(
  labels: LabelCollisionInput[],
  viewportWidth: number,
  viewportHeight: number,
  isGuideMode: boolean,
): { x: number; y: number }[] {
  const GAP = 6;
  const boxes = labels.map((l) => estimateProjectedLabelBox(l.title, l.readoutBadge, isGuideMode));
  const order = labels
    .map((l, i) => i)
    .sort(
      (a, b) =>
        Number(labels[b].isSelected ?? false) - Number(labels[a].isSelected ?? false) ||
        Number(labels[b].isDigitalScale ?? false) - Number(labels[a].isDigitalScale ?? false) ||
        a - b,
    );
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const out: { x: number; y: number }[] = labels.map((l) => ({ x: l.x, y: l.y }));
  for (const idx of order) {
    const { w, h } = boxes[idx];
    const baseX = Math.min(Math.max(labels[idx].x, w / 2 + 4), viewportWidth - w / 2 - 4);
    // Thử đặt ở một cột ngang (cx): dời xuống tới khi hết va chạm, hết
    // chỗ dưới thì xếp lên trên điểm gốc. Trả về ok=false nếu cả hai
    // chiều dọc đều hết chỗ (để cột khác thử tiếp).
    const tryPlaceAt = (cx: number): { x: number; y: number; ok: boolean } => {
      const boxOf = (y: number) => ({ x0: cx - w / 2, x1: cx + w / 2, y0: y - h, y1: y });
      const overlaps = (b: { x0: number; x1: number; y0: number; y1: number }) =>
        placed.some(
          (p) => b.x0 < p.x1 + GAP && b.x1 > p.x0 - GAP && b.y0 < p.y1 + GAP && b.y1 > p.y0 - GAP,
        );
      const blockersOf = (b: { x0: number; x1: number; y0: number; y1: number }) =>
        placed.filter(
          (p) => b.x0 < p.x1 + GAP && b.x1 > p.x0 - GAP && b.y0 < p.y1 + GAP && b.y1 > p.y0 - GAP,
        );
      let y = labels[idx].y;
      let box = boxOf(y);
      let attempts = 0;
      while (overlaps(box) && attempts < 16) {
        const nextY = Math.max(...blockersOf(box).map((p) => p.y1)) + h + GAP;
        if (nextY > viewportHeight - 8) break; // hết chỗ phía dưới → xếp lên trên
        y = nextY;
        box = boxOf(y);
        attempts++;
      }
      if (overlaps(box)) {
        // Hết chỗ phía dưới: xếp lên trên điểm gốc.
        y = labels[idx].y;
        box = boxOf(y);
        attempts = 0;
        while (overlaps(box) && attempts < 16) {
          const nextY = Math.min(...blockersOf(box).map((p) => p.y0)) - GAP;
          if (nextY < h + 4) break; // hết chỗ phía trên → cột này chịu
          y = nextY;
          box = boxOf(y);
          attempts++;
        }
      }
      const finalY = Math.max(h + 4, Math.min(y, viewportHeight - 8));
      const finalBox = boxOf(finalY);
      return { x: Math.round(cx), y: Math.round(finalY), ok: !overlaps(finalBox) };
    };
    // Thử cột gốc trước, rồi các cột bên cạnh (mỗi cột rộng bằng nhãn + khe).
    const stepX = w + 12;
    let best: { x: number; y: number; ok: boolean } | null = null;
    for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      const cx = Math.min(Math.max(baseX + k * stepX, w / 2 + 4), viewportWidth - w / 2 - 4);
      if (k !== 0 && cx === baseX) continue; // hết chỗ ngang
      const placedAt = tryPlaceAt(cx);
      if (placedAt.ok) {
        best = placedAt;
        break;
      }
      if (!best) best = placedAt; // dự phòng: cột đầu tiên (dù còn đè)
    }
    const finalPos = best ?? { x: Math.round(baseX), y: Math.round(labels[idx].y), ok: false };
    out[idx] = { x: finalPos.x, y: finalPos.y };
    placed.push({
      x0: finalPos.x - w / 2,
      x1: finalPos.x + w / 2,
      y0: finalPos.y - h,
      y1: finalPos.y,
    });
  }
  return out;
}
