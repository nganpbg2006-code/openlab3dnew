/**
 * Góc nhìn camera MẶC ĐỊNH khi mở app: bao quát bàn thí nghiệm, bảng đen
 * và ổ điện âm sàn ngay khi mở phòng lab 3D.
 * - Khoảng cách camera–điểm ngắm < OrbitControls maxDistance 8,5 m.
 */
export interface DefaultCameraView {
  position: [number, number, number];
  target: [number, number, number];
}

export function getDefaultCameraView(isPortraitMobile: boolean): DefaultCameraView {
  if (isPortraitMobile) {
    return { position: [-2.5, 2.2, 4.2], target: [2.5, 0.9, -1.4] };
  }
  return { position: [0.0, 3.2, 5.2], target: [0.8, 0.7, -0.5] };
}
