export interface StoredCustomImage {
  src: string;
  sourceType: 'upload' | 'url';
  updatedAt: number;
}

export type CustomImageMap = Record<string, StoredCustomImage>;

const STORAGE_KEY = 'openlab_5kingdoms_custom_images_v1';

export function loadCustomImages(): CustomImageMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as CustomImageMap;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveCustomImages(map: CustomImageMap): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Dung lượng lưu trữ trình duyệt đã đầy. Hãy xóa bớt ảnh cũ hoặc dùng đường dẫn URL.',
    };
  }
}

export async function compressImageFile(file: File): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Vui lòng chọn tệp ảnh định dạng .png, .jpg hoặc .webp.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ thiết bị.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không hợp lệ.'));
    image.src = dataUrl;
  });

  const maxDim = 880;
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > maxDim || targetH > maxDim) {
    const scale = maxDim / Math.max(targetW, targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrl;
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);
  const compressedWebp = canvas.toDataURL('image/webp', 0.82);
  if (compressedWebp.startsWith('data:image/webp')) {
    return compressedWebp;
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function isValidImageUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'data:';
  } catch {
    return false;
  }
}
