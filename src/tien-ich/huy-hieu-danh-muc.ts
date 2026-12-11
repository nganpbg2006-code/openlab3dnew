import type { AssetDefinition } from '../nghiep-vu/kieu-du-lieu';

/**
 * Dòng số liệu khối lượng / thể tích cho nhãn dụng cụ trên bàn 3D — CHỈ
 * dùng số liệu thật của món này (referenceMass / referenceVolume trong
 * catalog). Món có cả hai thì hiện đủ cả hai ("66.3 g · 24.5 cm³"); chỉ
 * có khối lượng thì chỉ hiện khối lượng ("45.0 g"); không có số liệu thật
 * thì trả '' (nhãn không hiện dòng số liệu — KHÔNG hiện số mặc định của
 * món khác; Preview 1521d7b4 bắt lỗi các món mới hiện "66.3 g · 24.5 cm³"
 * chép từ Vật rắn kim loại).
 */
export function massVolumeBadge(asset: AssetDefinition): string {
  const massG = asset.scientificProperties.referenceMass?.value;
  const volCm3 = asset.scientificProperties.referenceVolume?.value;
  const parts: string[] = [];
  if (massG !== undefined) parts.push(`${massG.toFixed(1)} g`);
  if (volCm3 !== undefined) parts.push(`${volCm3.toFixed(1)} cm³`);
  return parts.join(' · ');
}
