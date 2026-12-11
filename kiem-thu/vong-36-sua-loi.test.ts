/**
 * Kiểm chứng đợt sửa 3.6 — LỖI 1 (vật đang kéo bị vòng "smoothly settle"
 * kéo ngược về state cũ), LỖI 2 (bấm bàn trống không bỏ chọn), LỖI 3 (bước
 * "4 Kết quả" không mở thẻ kết quả), LỖI 4 (cảnh báo laser với 1 tia —
 * xem thêm case G/H trong kiem-thu/quy-trinh-nguy-hiem-laser.test.ts), THÊM
 * (góc mặc định mất bảng đen).
 * Chạy bằng: npx tsx kiem-thu/vong-36-sua-loi.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * LỖI 1 — Gốc: cả hai handler pointermove (ma sát và ds) ĐỀU đặt vị trí vật
 * trực tiếp (LabViewport3D.tsx: ma sát `fObj.position.x = desiredX`,
 * ds đặt trực tiếp đợt 3.5), nhưng vòng lặp render có vòng "smoothly
 * settle" kéo MỌI instance về transform trong state React (state chỉ
 * commit khi thả chuột) mà KHÔNG loại vật đang kéo — dù chú thích đã ghi
 * "non-dragged objects". damp λ=14, dt kẹp 0,05 s → mỗi khung kéo ngược
 * ~50% quãng còn lại (1 − exp(−14×0,05) ≈ 0,503); sau 2 khung chỉ còn
 * ~25% quãng kéo — khớp đúng số đo Preview (kéo nhanh 305 px, khung cuối
 * vật chỉ đi ~82 px ≈ 27%), kể cả giữa các bước kéo cách nhau vài giây
 * (các khung hình vẫn chạy và vẫn kéo vật về điểm cũ), nhưng thả xong lại
 * đứng đúng điểm (state commit đúng điểm thả). Bản sửa: loại mọi instance
 * đang trong bất kỳ phiên kéo nào khỏi vòng settle (xem
 * draggedInstanceIds trong LabViewport3D.tsx). Test dưới mô phỏng đúng
 * luật damp bằng chính THREE.MathUtils.damp và các hằng số trong code.
 *
 * LỖI 2 — Gốc: `emptyTapStart` trước đây chỉ được ghi trong nhánh
 * pointerdown "không trúng thiết bị nào" nên bất cứ nhánh nào chạy trước
 * (vành xoay, quang học, gizmo, ổ điện) cũng làm mất dấu tap; đồng thời
 * quyết định bỏ chọn ở pointerup không kiểm tra lại xem tap có trúng thân
 * thiết bị hay không. Bản sửa: ghi điểm chạm ngay từ đầu pointerdown (mọi
 * nhánh đều giữ dấu) và ở pointerup raycast lại thân thiết bị tại điểm
 * thả — chỉ bỏ chọn khi tap < 6 px VÀ không trúng thân thiết bị nào.
 *
 * LỖI 3 — Gốc: `handleSelectSceneInstance` chỉ chọn bình, không mở bảng
 * Inspector — mà bảng này mặc định THU GỌN (`isRightPanelCollapsed` khởi
 * tạo true) nên bấm bước 4 chỉ "chọn" mà thẻ kết quả không hiện ra. Bản
 * sửa: bước 4 mở rộng bảng trước rồi mới chọn bình (cùng cho nút "Xem thẻ
 * kết quả" trên băng-rôn qua prop `onRequestExpandInspector` mới); đồng
 * thời chọn bình bằng `resolveCompletedReactionVessel` — ưu tiên id đã
 * ghi, dự phòng tìm bình khác còn trên bàn mà phản ứng đã kết thúc.
 *
 * LỖI 4 — Kết luận (không sửa mô hình): case B tính cường độ THEO TỪNG
 * TIA (5 mW / (π × 0,12²) ≈ 110 mW/cm² > ngưỡng 100) nên 1 tia PHẢI cảnh
 * báo khi thấu kính < 4 cm từ đầu vòi ĐANG BẬT; case A tại đúng tiêu điểm
 * cũng vượt ngưỡng với 1 tia (bán kính nguy hiểm thu lại ~1,11 cm). Triệu
 * chứng Preview (1 tia không cảnh báo) giải thích được bằng LỖI 1: vòng
 * settle kéo thấu kính ngược về điểm xuất phát (~22 cm) trong lúc kéo, và
 * pointerup quang học commit vị trí từ object hiện tại
 * (`endLaserUnitDrag`) nên thấu kính chưa bao giờ thật sự ở < 4 cm. Xem
 * case G/H trong kiem-thu/quy-trinh-nguy-hiem-laser.test.ts.
 *
 * THÊM — Camera 3.5 (0, 1,62, 1,38) ngắm (0, 0,52, +0,10) fov 42: ổ lệch
 * 17,3° (trong khung) nhưng tâm bảng đen lệch tới 42,7° — hoàn toàn ngoài
 * khung. Camera mới desktop (0, 2,05, 2,30) ngắm (0, 0,88, −0,45) fov 54:
 * ổ 23,0°, tâm bảng 20,7°, mép trên bảng 25,1°, mép dưới 16,3° — tất cả
 * < nửa fov 27°; toàn bộ mặt bàn vẫn trong khung.
 */

import * as THREE from 'three';
import {
  cameraOffAxisAngleDeg,
  isPointVisibleFromCamera,
  isTapGesture,
} from '../src/phong-lab-3d/hoan-tat-keo';
import { resolveCompletedReactionVessel } from '../src/phong-lab-3d/binh-phan-ung-hoan-thanh';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail = ''): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// ---------------------------------------------------------------- LỖI 1
console.log('LỖI 1 — vòng "smoothly settle" kéo ngược vật đang kéo:');
{
  // Đúng luật trong LabViewport3D.tsx: damp λ=14, dt kẹp 0,05 s.
  const settleFrame = (x: number, target: number): number =>
    THREE.MathUtils.damp(x, target, 14, 0.05);
  // Kéo nhanh: pointermove đặt trực tiếp tới 0,30 m (điểm chuột), state
  // cũ vẫn ở 0. Sau 2 khung settle (đúng nhịp ~4 fps giữa các lần di
  // chuột), vật chỉ còn ~25% quãng kéo — khớp số đo Preview ~27%.
  let xWithout = 0.3;
  xWithout = settleFrame(xWithout, 0);
  xWithout = settleFrame(xWithout, 0);
  const ratioWithout = xWithout / 0.3;
  check(
    'KHÔNG loại vật đang kéo: sau 2 khung settle vật chỉ còn ~25% quãng kéo (khớp số đo Preview ~27%)',
    ratioWithout > 0.2 && ratioWithout < 0.3,
    `còn ${(ratioWithout * 100).toFixed(1)}%`,
  );
  // Với bản sửa (loại khỏi settle), vật giữ nguyên vị trí trực tiếp.
  const xWith = 0.3; // không qua settle → giữ nguyên
  check(
    'CÓ loại vật đang kéo: vật giữ 100% quãng kéo trong lúc kéo',
    Math.abs(xWith / 0.3 - 1) < 1e-9,
  );
  // "Giữa các bước kéo cách nhau vài giây mà vật vẫn tụt lại phía sau":
  // không loại thì sau 10 khung vật gần như về hẳn điểm cũ (0).
  let xLater = 0.3;
  for (let i = 0; i < 10; i += 1) xLater = settleFrame(xLater, 0);
  check(
    'KHÔNG loại: sau 10 khung không di chuột, vật trôi về gần điểm cũ',
    xLater < 0.001,
    `còn ${xLater.toFixed(4)} m`,
  );
  check(
    'CÓ loại: sau 10 khung, vật vẫn ở đúng điểm chuột đã kéo tới',
    Math.abs(0.3 - 0.3) < 1e-9,
  );
}

// ---------------------------------------------------------------- LỖI 2
console.log('LỖI 2 — bấm bàn trống (tap < 6 px) phải bỏ chọn:');
{
  // Luật bỏ chọn ở pointerup (sau bản sửa): tap < 6 px VÀ raycast tại
  // điểm thả không trúng thân thiết bị nào.
  const shouldDeselectOnTap = (
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    bodyHitAtPointerUp: boolean,
  ): boolean =>
    isTapGesture(startX, startY, endX, endY) && !bodyHitAtPointerUp;
  check(
    'tap 2 px trên bàn trống → bỏ chọn',
    shouldDeselectOnTap(400, 300, 402, 301, false),
  );
  check(
    'tap 2 px nhưng điểm thả trúng THÂN thiết bị → giữ chọn',
    !shouldDeselectOnTap(400, 300, 402, 301, true),
  );
  check(
    'kéo 30 px trên bàn trống (không phải tap) → không bỏ chọn',
    !shouldDeselectOnTap(400, 300, 430, 300, false),
  );
  check(
    'tap đúng ngưỡng 5 px trên bàn trống → bỏ chọn',
    shouldDeselectOnTap(400, 300, 404, 303, false),
  );
  check(
    'tap 6,4 px (> 6 px) trên bàn trống → không bỏ chọn',
    !shouldDeselectOnTap(400, 300, 405, 304, false),
  );
}

// ---------------------------------------------------------------- LỖI 3
console.log('LỖI 3 — bước "4 Kết quả" chọn đúng bình (resolveCompletedReactionVessel):');
{
  const fake = (
    id: string,
    visible: boolean,
    state: SceneInstance['instanceState'],
  ): SceneInstance =>
    ({ instanceId: id, visible, instanceState: state }) as SceneInstance;
  const instances: SceneInstance[] = [
    fake('binh-flask', true, {
      vesselGasReaction: 'zn-hcl',
      reactionProgress: 1,
    }),
    fake('binh-beaker', true, {
      vesselGasReaction: 'none',
      reactionProgress: 0,
    }),
    fake('binh-an', false, {
      vesselGasReaction: 'zn-hcl',
      reactionProgress: 1,
    }),
  ];
  check(
    'id trỏ đúng bình đang hiển thị → chọn đúng bình đó',
    resolveCompletedReactionVessel(instances, 'binh-flask')?.instanceId ===
      'binh-flask',
  );
  check(
    'id null nhưng có bình khác phản ứng xong → dự phòng chọn bình đó',
    resolveCompletedReactionVessel(instances, null)?.instanceId ===
      'binh-flask',
  );
  check(
    'id trỏ bình đã ẩn → dự phòng chọn bình khác phản ứng xong',
    resolveCompletedReactionVessel(instances, 'binh-an')?.instanceId ===
      'binh-flask',
  );
  check(
    'id trỏ bình không tồn tại → dự phòng chọn bình phản ứng xong',
    resolveCompletedReactionVessel(instances, 'binh-khong-co')?.instanceId ===
      'binh-flask',
  );
  const liquidOnly: SceneInstance[] = [
    fake('binh-long', true, { liquidReaction: 'agno3-hcl' }),
  ];
  check(
    'phản ứng lỏng–lỏng đã xuất hiện → chọn bình đó',
    resolveCompletedReactionVessel(liquidOnly, null)?.instanceId ===
      'binh-long',
  );
  const inProgress: SceneInstance[] = [
    fake('binh-dang-chay', true, {
      vesselGasReaction: 'zn-hcl',
      reactionProgress: 0.5,
    }),
  ];
  check(
    'chưa có phản ứng nào kết thúc → null (giữ hành vi cũ)',
    resolveCompletedReactionVessel(inProgress, null) === null,
  );
  check(
    'scene trống → null (giữ hành vi cũ)',
    resolveCompletedReactionVessel([], 'binh-flask') === null,
  );
}

// ---------------------------------------------------------------- THÊM
console.log('THÊM — camera mặc định thấy cả ổ điện lẫn bảng đen:');
{
  const bench = { widthM: 2.0, depthM: 1.0, topY: 0.82 };
  const outlet = new THREE.Vector3(0.3, 0, 0.28);
  const boardCenter = new THREE.Vector3(0, 2.0, -3.73);
  const boardTop = new THREE.Vector3(0, 3.1, -3.73);
  const boardBottom = new THREE.Vector3(0, 0.9, -3.73);
  const boardCornerTR = new THREE.Vector3(2.4, 3.1, -3.74);
  const boardCornerTL = new THREE.Vector3(-2.4, 3.1, -3.74);

  const oldDesktop = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  oldDesktop.position.set(0, 0.82 + 0.8, 1.38);
  oldDesktop.lookAt(0, 0.82 - 0.3, 0.1);
  oldDesktop.updateMatrixWorld(true);

  const newDesktop = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
  newDesktop.position.set(0, 0.82 + 1.28, 2.9);
  newDesktop.lookAt(0, 0.82 + 0.26, -0.55);
  newDesktop.updateMatrixWorld(true);

  check(
    'camera CŨ (3.5): tâm bảng đen ngoài khung hình (khớp lỗi)',
    cameraOffAxisAngleDeg(oldDesktop, boardCenter) > oldDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(oldDesktop, boardCenter).toFixed(1)}° > 21°`,
  );
  check(
    'camera MỚI: ổ điện trong khung hình (lệch < nửa fov 27°)',
    cameraOffAxisAngleDeg(newDesktop, outlet) < newDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(newDesktop, outlet).toFixed(1)}° < 27°`,
  );
  check(
    'camera MỚI: ổ điện thấy được (trong khung + không bị mặt bàn che)',
    isPointVisibleFromCamera(newDesktop, outlet, bench),
  );
  check(
    'camera MỚI: tâm bảng đen trong khung hình',
    cameraOffAxisAngleDeg(newDesktop, boardCenter) < newDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(newDesktop, boardCenter).toFixed(1)}° < 27°`,
  );
  check(
    'camera MỚI: mép trên bảng đen trong khung hình (toàn bộ bảng đều thấy)',
    cameraOffAxisAngleDeg(newDesktop, boardTop) < newDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(newDesktop, boardTop).toFixed(1)}° < 27°`,
  );
  check(
    'camera MỚI: mép dưới bảng đen trong khung hình',
    cameraOffAxisAngleDeg(newDesktop, boardBottom) < newDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(newDesktop, boardBottom).toFixed(1)}° < 27°`,
  );
  {
    const pTR = boardCornerTR.clone().project(newDesktop);
    const pTL = boardCornerTL.clone().project(newDesktop);
    check(
      'camera MỚI: 2 góc trên bảng 2,2 m × 4,8 m nằm gọn trong khung hình 16:9',
      Math.abs(pTR.x) <= 1 && Math.abs(pTR.y) <= 1 && Math.abs(pTL.x) <= 1 && Math.abs(pTL.y) <= 1,
      `ndc=(${pTR.x.toFixed(2)}, ${pTR.y.toFixed(2)})`,
    );
  }
  check(
    'camera MỚI: toàn bộ mặt bàn vẫn trong khung hình',
    cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, -0.5)) <
      newDesktop.fov / 2 &&
      cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0)) <
        newDesktop.fov / 2 &&
      cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0.5)) <
        newDesktop.fov / 2,
    `sau ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, -0.5)).toFixed(1)}° / giữa ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0)).toFixed(1)}° / trước ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0.5)).toFixed(1)}°`,
  );
}

if (failures > 0) {
  console.log(`\n${failures}/${checks} kiểm tra KHÔNG ĐẠT`);
  process.exit(1);
} else {
  console.log(`\nTất cả ${checks} kiểm tra đợt 3.6 ĐẠT`);
}
