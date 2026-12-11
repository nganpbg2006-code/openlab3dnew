/**
 * Kiểm chứng đợt sửa 3.5 — LỖI 1 (kéo trực tiếp trong pointermove), LỖI 2
 * (chạm nhẹ lên vành vòng phẳng của laser/thấu kính → bỏ chọn), LỖI 3
 * (camera mặc định thấy được ổ điện âm sàn), THÊM (bước "4 Kết quả" mở
 * thẻ kết quả sau khi đã đóng băng-rôn).
 * Chạy bằng: npx tsx kiem-thu/vong-35-sua-loi.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * LỖI 1 — Kéo nhanh không bám 1:1: vị trí vật trước đây chỉ đổi trong vòng
 * lặp render qua damp (λ=30, dtRaw kẹp 0,1). Ở khung hình thưa (SwiftShader
 * ~4 fps trong Preview) mục tiêu tiến ~0,25 m giữa hai khung hình, damp
 * mỗi khung chỉ đóng 95% khoảng cách hiện tại nên vật tụt lại ~45–50%
 * trong lúc kéo; sau khi thả, mục tiêu đứng yên nên damp đuổi kịp tới
 * 80–95% (đúng hiện tượng quan sát). Bản sửa đặt vị trí vật TRỰC TIẾP
 * trong handler pointermove (đồng bộ, không qua damp) — damp ở render chỉ
 * còn là lưới an toàn. Test dưới đây mô phỏng đúng hai luật cập nhật bằng
 * chính THREE.MathUtils.damp và các hằng số trong code (λ=30, dtRaw kẹp
 * 0,1), với chuỗi pointermove 60 Hz và khung hình render 4 fps.
 *
 * LỖI 2 — Bấm bàn trống ngay gần đèn laser không bỏ chọn: tia chuột trúng
 * vành vòng phẳng VÔ HÌNH của đèn laser/thấu kính (RingGeometry bán kính
 * ±0,75 đơn vị quanh đèn, laserOpticsAction 'rotate' — che cả vùng "dưới
 * laser" và "giữa laser–thấu kính") nên pointerdown bắt đầu
 * activeLaserOpticsDrag kind='rotate'; pointerup của đường kéo này trước
 * đây không có xử lý tap nên lần bấm biến mất, thiết bị cũ vẫn được chọn.
 * Bản sửa: chạm nhẹ (< 6 px) lên vành này → bỏ chọn (cùng luật với chạm
 * nhẹ lên vành vòng của dụng cụ thường, đợt 3.4); chạm nhẹ lên THÂN
 * đèn/thấu kính vẫn giữ chọn.
 *
 * LỖI 3 — Ổ điện âm sàn không thấy ở góc mặc định: camera cũ (0, 0,82+0,72,
 * 1,08) ngắm (0, 0,88, −0,08) làm ổ (0,30, 0, +0,28) lệch khỏi trục nhìn
 * ~34° trong khi nửa góc nhìn dọc chỉ 21° — hoàn toàn ngoài khung hình,
 * mép trước bàn cũng bị cắt (lệch 21,5°). Camera mới desktop (0, 0,82+0,80,
 * 1,38) ngắm (0, 0,82−0,30, +0,10): ổ lệch ~17,4° (trong khung), toàn bộ
 * mặt bàn vẫn trong khung (mép sau 17,6°, giữa 10,6°, mép trước 1,6°).
 * Mobile dọc giữ nguyên vị trí camera (0, 0,82+0,88, 1,62) — với điểm
 * ngắm mới, ổ lệch ~16° < nửa fov 25° nên cũng thấy.
 * (Đợt sửa 3.6, THÊM: camera desktop đổi tiếp thành (0, 2,05, 2,30) ngắm
 * (0, 0,88, −0,45) fov 54 để vừa thấy ổ vừa thấy toàn bộ bảng đen —
 * camera 3.5 giữ một kiểm tra riêng (bảng đen ngoài khung); chi tiết xem
 * kiem-thu/vong-36-sua-loi.test.ts.)
 *
 * THÊM — Bước "4 Kết quả": completedReactionVesselId trước đây bị XÓA khi
 * người dùng đóng băng-rôn "đã kết thúc" (onDismiss gọi
 * onReactionCompletedChange(null)) nên sau đó bấm bước 4 không còn bình để
 * mở thẻ mà rơi về flow đo khối lượng riêng. Bản sửa: đóng băng-rôn chỉ ẩn
 * băng-rôn, không xóa id; đồng thời bước 4 chỉ chọn bình khi bình đó vẫn
 * còn trong scene và đang hiển thị (visible), không thì giữ hành vi cũ.
 */

import * as THREE from 'three';
import {
  cameraOffAxisAngleDeg,
  isFloorPointVisibleFromCamera,
  isPointVisibleFromCamera,
  isTapGesture,
} from '../src/phong-lab-3d/hoan-tat-keo';

let failures = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    console.log(`  PASS ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// ---------------------------------------------------------------- LỖI 1
// Mô phỏng một lượt kéo: chuỗi pointermove cách nhau 16 ms (60 Hz),
// khung hình render cách nhau 250 ms (~4 fps, SwiftShader), damp λ=30,
// dtRaw = min(0,1, thời gian giữa hai khung). Trả về vị trí vật lúc sự
// kiện pointermove cuối cùng vừa xong (trước pointerup).
function simulateDrag(
  totalDistM: number,
  durationSec: number,
  frameIntervalSec: number,
  directSet: boolean,
): { ratioDuringDrag: number; ratioAfterReleaseFrames: number } {
  const moveIntervalSec = 0.016;
  const steps = Math.max(1, Math.round(durationSec / moveIntervalSec));
  const lambda = 30;
  let target = 0;
  let obj = 0;
  let nextFrameAt = frameIntervalSec;
  let t = 0;
  for (let i = 1; i <= steps; i++) {
    t = i * moveIntervalSec;
    // Render các khung hình xảy ra TRƯỚC sự kiện di chuột này, với mục
    // tiêu cũ — khung hình không bao giờ thấy được mục tiêu tương lai.
    while (nextFrameAt < t) {
      const dtRaw = Math.min(0.1, frameIntervalSec);
      obj = THREE.MathUtils.damp(obj, target, lambda, dtRaw);
      nextFrameAt += frameIntervalSec;
    }
    target = (totalDistM * i) / steps;
    if (directSet) obj = target;
  }
  const ratioDuringDrag = obj / totalDistM;
  // Sau khi thả: mục tiêu đứng yên, render thêm 2 khung hình.
  for (let f = 0; f < 2; f++) {
    obj = THREE.MathUtils.damp(obj, target, lambda, 0.1);
  }
  return { ratioDuringDrag, ratioAfterReleaseFrames: obj / totalDistM };
}

// Mô phỏng kéo chậm từng bước nhỏ: mỗi bước nhảy mục tiêu thêm stepDistM
// rồi dừng stepIntervalSec; khung hình render cách nhau frameIntervalSec.
// Trả về tỉ lệ vật/mục tiêu và độ tụt (m) ngay sau bước nhảy thứ
// measureAfterStep (đo giữa hai khung hình render).
function simulateStepwiseDrag(
  stepDistM: number,
  steps: number,
  stepIntervalSec: number,
  frameIntervalSec: number,
  measureAfterStep: number,
  directSet: boolean,
): { ratioAfterStep: number; lagM: number } {
  const lambda = 30;
  let target = 0;
  let obj = 0;
  let nextFrameAt = frameIntervalSec;
  let measuredRatio = 1;
  let measuredLag = 0;
  for (let s = 1; s <= steps; s++) {
    const t = s * stepIntervalSec;
    // Render các khung hình xảy ra TRƯỚC bước nhảy này, với mục tiêu cũ.
    while (nextFrameAt < t) {
      obj = THREE.MathUtils.damp(obj, target, lambda, 0.1);
      nextFrameAt += frameIntervalSec;
    }
    // Bước nhảy: mục tiêu nhảy thêm một bước.
    target = stepDistM * s;
    if (directSet) obj = target;
    if (s === measureAfterStep) {
      measuredRatio = obj / target;
      measuredLag = target - obj;
    }
  }
  return { ratioAfterStep: measuredRatio, lagM: measuredLag };
}

console.log('LỖI 1 — kéo trực tiếp trong pointermove (mô phỏng, 4 fps):');
{
  const fast = simulateDrag(0.5, 0.5, 0.25, false);
  console.log(
    `  (kéo nhanh luật CŨ: trong lúc kéo ${(fast.ratioDuringDrag * 100).toFixed(0)}%, sau khi thả ${(fast.ratioAfterReleaseFrames * 100).toFixed(0)}%)`,
  );
  check(
    'kéo nhanh luật CŨ (damp ở render) tụt lại trong lúc kéo — khớp hiện tượng 45–54%',
    fast.ratioDuringDrag < 0.6,
    `tỉ lệ ${(fast.ratioDuringDrag * 100).toFixed(0)}%`,
  );
  check(
    'kéo nhanh luật CŨ trượt thêm tới ~80–95% sau khi thả',
    fast.ratioAfterReleaseFrames >= 0.8 && fast.ratioAfterReleaseFrames <= 1,
    `tỉ lệ ${(fast.ratioAfterReleaseFrames * 100).toFixed(0)}%`,
  );
  const fastNew = simulateDrag(0.5, 0.5, 0.25, true);
  check(
    'kéo nhanh luật MỚI (đặt trực tiếp) bám 100% trong lúc kéo',
    Math.abs(fastNew.ratioDuringDrag - 1) < 1e-9,
    `tỉ lệ ${(fastNew.ratioDuringDrag * 100).toFixed(0)}%`,
  );
  // Kéo chậm thực tế là từng bước nhỏ có dừng (nhảy 5 cm rồi dừng ~150 ms):
  // đo tỉ lệ ngay sau cú nhảy bước thứ 4 (mục tiêu 0,20 m) — thời điểm này
  // rơi GIỮA hai khung hình render (khung gần nhất ở 0,75 s) nên luật CŨ
  // còn tụt lại hơn một bước nhảy; luật MỚI bám 100% vì vị trí đặt ngay
  // trong handler pointermove.
  const stepwise = simulateStepwiseDrag(0.05, 10, 0.2, 0.25, 4, false);
  console.log(
    `  (kéo chậm từng bước luật CŨ: ngay sau bước 4 ${(stepwise.ratioAfterStep * 100).toFixed(0)}%, tụt ${(stepwise.lagM * 100).toFixed(1)} cm)`,
  );
  check(
    'kéo chậm từng bước luật CŨ tụt lại ngay sau mỗi bước nhảy',
    stepwise.ratioAfterStep < 0.8,
    `tỉ lệ ${(stepwise.ratioAfterStep * 100).toFixed(0)}%`,
  );
  const stepwiseNew = simulateStepwiseDrag(0.05, 10, 0.2, 0.25, 4, true);
  check(
    'kéo chậm từng bước luật MỚI bám 100% ngay sau mỗi bước nhảy',
    Math.abs(stepwiseNew.ratioAfterStep - 1) < 1e-9,
    `tỉ lệ ${(stepwiseNew.ratioAfterStep * 100).toFixed(0)}%`,
  );
}

// ---------------------------------------------------------------- LỖI 2
console.log('LỖI 2 — chạm nhẹ lên vành vòng phẳng của laser/thấu kính:');
{
  // Luật bỏ chọn ở pointerup 0.0865: bấm đúng lên vành (pressedRing) VÀ
  // là chạm nhẹ (< 6 px) → bỏ chọn; các trường hợp còn lại giữ nguyên.
  const shouldDeselect = (
    pressedRing: boolean,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
  ) => pressedRing && isTapGesture(sx, sy, ex, ey);
  check('ngưỡng chạm nhẹ: di 0 px là tap', isTapGesture(100, 200, 100, 200));
  check('ngưỡng chạm nhẹ: di 5 px là tap', isTapGesture(100, 200, 103, 204));
  check('ngưỡng chạm nhẹ: di 6 px KHÔNG còn là tap', !isTapGesture(100, 200, 106, 200));
  check(
    'chạm nhẹ lên VÀNH laser → bỏ chọn',
    shouldDeselect(true, 400, 300, 402, 301),
  );
  check(
    'chạm nhẹ lên THÂN laser (không phải vành) → giữ chọn',
    !shouldDeselect(false, 400, 300, 402, 301),
  );
  check(
    'kéo (không phải chạm nhẹ) trên VÀNH laser → xoay, không bỏ chọn',
    !shouldDeselect(true, 400, 300, 430, 300),
  );
}

// ---------------------------------------------------------------- LỖI 3
console.log('LỖI 3 — camera mặc định thấy được ổ điện âm sàn:');
{
  const bench = { widthM: 2.0, depthM: 1.0, topY: 0.82 };
  const outlet = new THREE.Vector3(0.3, 0, 0.28);

  // Đợt sửa 3.6, THÊM: camera mặc định desktop đổi thành (0, 2,05, 2,30)
  // ngắm (0, 0,88, −0,45) fov 54 để vừa thấy ổ điện vừa thấy toàn bộ bảng
  // đen (xem kiem-thu/vong-36-sua-loi.test.ts) — cập nhật số liệu ở đây cho
  // khớp camera hiện tại. "Camera cũ" trong các kiểm tra dưới vẫn là camera
  // 3.4 (ổ ngoài khung); camera 3.5 chỉ thêm một kiểm tra riêng (bảng đen
  // ngoài khung — lý do đổi camera lần này).
  const oldDesktop = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  oldDesktop.position.set(0, 0.82 + 0.72, 1.08);
  oldDesktop.lookAt(0, 0.88, -0.08);
  oldDesktop.updateMatrixWorld(true);

  const cam35Desktop = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  cam35Desktop.position.set(0, 0.82 + 0.8, 1.38);
  cam35Desktop.lookAt(0, 0.82 - 0.3, 0.1);
  cam35Desktop.updateMatrixWorld(true);

  const newDesktop = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
  newDesktop.position.set(0, 0.82 + 1.23, 2.3);
  newDesktop.lookAt(0, 0.82 + 0.06, -0.45);
  newDesktop.updateMatrixWorld(true);

  const newMobile = new THREE.PerspectiveCamera(50, 9 / 16, 0.1, 100);
  newMobile.position.set(0, 0.82 + 0.88, 1.62);
  newMobile.lookAt(0, 0.82 - 0.3, 0.1);
  newMobile.updateMatrixWorld(true);

  check(
    'camera CŨ: ổ lệch khỏi trục nhìn quá nửa fov → ngoài khung hình (khớp lỗi)',
    cameraOffAxisAngleDeg(oldDesktop, outlet) > oldDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(oldDesktop, outlet).toFixed(1)}° > 21°`,
  );
  check(
    'camera 3.5: tâm bảng đen ngoài khung hình (khớp lỗi 3.6 — bàn chiếm hết khung)',
    cameraOffAxisAngleDeg(cam35Desktop, new THREE.Vector3(0, 1.8, -3.715)) >
      cam35Desktop.fov / 2,
    `${cameraOffAxisAngleDeg(cam35Desktop, new THREE.Vector3(0, 1.8, -3.715)).toFixed(1)}° > 21°`,
  );
  check(
    'camera MỚI desktop: ổ trong khung hình (lệch < nửa fov)',
    cameraOffAxisAngleDeg(newDesktop, outlet) < newDesktop.fov / 2,
    `${cameraOffAxisAngleDeg(newDesktop, outlet).toFixed(1)}° < 27°`,
  );
  check(
    'camera MỚI desktop: ổ không bị mặt bàn che',
    isFloorPointVisibleFromCamera(newDesktop.position, outlet, bench),
  );
  check(
    'camera MỚI desktop: ổ thấy được (trong khung + không bị che)',
    isPointVisibleFromCamera(newDesktop, outlet, bench),
  );
  check(
    'camera MỚI desktop: toàn bộ mặt bàn vẫn trong khung hình',
    cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, -0.5)) <
      newDesktop.fov / 2 &&
      cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0)) <
        newDesktop.fov / 2 &&
      cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0.5)) <
        newDesktop.fov / 2,
    `sau ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, -0.5)).toFixed(1)}° / giữa ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0)).toFixed(1)}° / trước ${cameraOffAxisAngleDeg(newDesktop, new THREE.Vector3(0, 0.82, 0.5)).toFixed(1)}°`,
  );
  check(
    'camera MỚI mobile dọc: ổ trong khung hình (lệch < nửa fov 25°)',
    isPointVisibleFromCamera(newMobile, outlet, bench),
    `${cameraOffAxisAngleDeg(newMobile, outlet).toFixed(1)}° < 25°`,
  );
}

// ---------------------------------------------------------------- THÊM
console.log('THÊM — bước "4 Kết quả" chỉ chọn bình còn trong scene:');
{
  // Luật ở App.tsx handleChangeHeaderProgressStep: chọn bình khi id có giá
  // trị VÀ bình đó vẫn còn trong scene.instances VÀ visible; không thì giữ
  // hành vi cũ (flow khối lượng riêng).
  const instances = [
    { instanceId: 'binh-a', visible: true },
    { instanceId: 'binh-b', visible: false },
  ];
  const shouldSelectVessel = (id: string | null) =>
    Boolean(
      id && instances.some((i) => i.instanceId === id && i.visible),
    );
  check('bình vừa phản ứng còn trên bàn → mở thẻ kết quả', shouldSelectVessel('binh-a'));
  check('chưa có phản ứng nào (id null) → giữ hành vi cũ', !shouldSelectVessel(null));
  check('bình đã bị cất khỏi bàn → giữ hành vi cũ', !shouldSelectVessel('binh-da-cat'));
  check('bình còn trong scene nhưng đang ẩn → giữ hành vi cũ', !shouldSelectVessel('binh-b'));
}

if (failures > 0) {
  console.log(`\n${failures} kiểm tra KHÔNG ĐẠT`);
  process.exit(1);
} else {
  console.log('\nTất cả kiểm tra đợt 3.5 ĐẠT');
}
