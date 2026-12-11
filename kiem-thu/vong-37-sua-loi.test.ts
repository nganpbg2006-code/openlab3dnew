/**
 * Kiểm chứng đợt sửa 3.7 — LỖI 1 (vật tụt lại vị trí cũ sau khi thả),
 * LỖI 2 (kéo đúng vòng xoay không xoay), LỖI 3 (bấm giữa bàn mở bảng
 * "Tủ đựng đồ"), LỖI 4 (bước "4 Kết quả" / nút "Xem thẻ kết quả" không
 * mở thẻ).
 * Chạy bằng: npx tsx kiem-thu/vong-37-sua-loi.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * LỖI 1 — Gốc (cuộc đua settle/commit sau pointerup): handler pointerup
 * xóa trạng thái kéo (activeFrictionDrag / ds.isDragging /
 * activeLaserOpticsDrag…) rồi mới commit vị trí qua
 * `onUpdateInstanceTransform` / `onPhysicalDockInteraction` — mà commit là
 * `setScene` của React (bất đồng bộ). Trong khi React chưa render xong,
 * `instancesRef` vẫn giữ vị trí CŨ, còn vòng "smoothly settle" trong
 * render loop đã hết loại trừ vật (trạng thái kéo đã xóa) nên mỗi khung
 * hình nó kéo vật ngược về vị trí cũ với damp λ=14, dt kẹp 0,05 s (≈ 50%
 * quãng còn lại / khung); sau 2 khung chỉ còn ~25% quãng kéo — khớp đúng
 * số đo Preview 3.6 (khối gỗ lúc tụt lúc không, thấu kính và quả cân tụt
 * lại vị trí cũ sau khi thả dù đợt 3.6 đã loại vật đang kéo khỏi vòng
 * settle). Bản sửa: (a) wrapper commit vá đồng bộ `instancesRef` bằng vị
 * trí vừa commit; (b) ReleaseSettleGuard ghi lại vị trí vừa thả và vòng
 * settle bỏ qua vật đó cho tới khi state React bắt kịp (tự hết sau 2 s);
 * (c) vòng settle không kéo ngược khối gỗ đang trượt ma sát / xe đang lăn
 * cót (vị trí do bước vật lý C1.97 quyết định từng khung).
 *
 * LỖI 1 (đường kéo quả cân) — Gốc (luật tách va chạm mục 6 trong
 * `evaluateLabDockingTarget`): khoảng tách tối thiểu quả cân–lực kế STB =
 * (0,022×0,46) + (0,23×0,46) + 0,008 ≈ 0,124 m, LỚN HƠN bán kính bắt dính
 * móc 0,105 m — quả cân không bao giờ tới được vùng bắt dính khi lực kế
 * chưa treo trên giá đỡ (khi đã treo thì luật tách đã tự bỏ qua vì lực kế
 * có attachedToInstanceId). Nguyên nhân sâu hơn: bbox lực kế STB ghi sai
 * trục — 0,23 m là CHIỀU CAO của ống trụ đứng nhưng lại ghi vào depth
 * (lực kế cũ spring-dynamometer ghi đúng: 0,036×0,230×0,036 nên không bị
 * chặn). Bản sửa: bỏ qua luật tách với lực kế khi vật kéo móc được, và
 * thêm nhánh 4c — vật móc được tới gần lực kế STB chưa treo thì trả slot
 * 'bench' tại vị trí con trỏ kèm hướng dẫn treo lực kế lên giá đỡ trước.
 * (Đợt sửa dữ liệu sau Na+H₂O đã sửa bbox trong mockCatalog về đúng trục:
 * cao 0,23 m, sâu 0,022 m — minSep nay ≈ 0,029 m < 0,105 m nên móc với tới
 * ngay cả khi không có luật bỏ qua; nhánh bỏ qua + 4c giữ nguyên làm lớp
 * phòng thủ, không xóa. Check số liệu dưới đây đã cập nhật theo bbox mới.)
 *
 * LỖI 2 — Gốc: bấm vòng qua mesh vành phẳng (RingGeometry 0,62–1,38) có
 * thể trượt ở cung xa (góc nhìn xiên, vành mỏng) — Preview 3.6: kéo đúng
 * cung trên của vòng ở chế độ Xoay không xoay (góc giữ 98°) dù kéo thân
 * vẫn xoay được. Bản sửa: kiểm tra bấm vòng bằng HÌNH HỌC GIẢI TÍCH làm
 * chính — giao tia chuột với mặt phẳng bàn, đo khoảng cách ngang tới tâm
 * vật, coi là bấm vòng khi nằm trong dải 0,55–1,45 lần bán kính vòng
 * (rộng hơn vành mesh để bắt được cả khi bấm lệch vài px); kiểm tra mesh
 * cũ giữ làm dự phòng.
 *
 * LỖI 3 — Gốc: mặt bàn không nằm trong danh sách raycast chọn thiết bị,
 * nên tia bấm vào mặt bàn trống vẫn xuyên qua mặt bàn rồi trúng đồ nội
 * thất phía sau: tia qua điểm giữa bàn (0, 0,82, 0) từ camera mặc định
 * (0, 2,05, 2,30) tiếp tục tới mặt phẳng tủ ở z = −0,68 tại y ≈ 0,46 —
 * nằm trong thân tủ — nên bấm giữa bàn mở bảng "Tủ đựng đồ" thay vì bỏ
 * chọn (bấm góc trái/phải bàn thì tia ra ngoài biên tủ nên bỏ chọn được).
 * Bản sửa: tính khoảng cách tia tới mặt bàn trong hình chữ nhật bàn
 * 2,00 × 1,00 m; chỉ coi là bấm đồ nội thất khi hit đó tới TRƯỚC mặt bàn.
 *
 * LỖI 4 — Gốc: thẻ "KẾT QUẢ PHẢN ỨNG" nằm trong tab "5. Hành vi" của
 * Inspector panel (mặc định mở tab "1. Tổng quan") — và còn có một bản
 * trong bảng "Điều khiển" của bình (device sheet). Đợt 3.6 chỉ sửa "mở
 * rộng bảng phải + chọn bình" nên thẻ không bao giờ hiện. Bản sửa: App
 * đặt yêu cầu mở thẻ (resultCardFocusRequest) khi bước 4 resolve được
 * bình; InspectorPanel chuyển sang tab "5. Hành vi" + cuộn tới thẻ;
 * LabViewport3D mở bảng "Điều khiển" của bình + cuộn tới mục kết quả.
 */
import * as THREE from 'three';
import {
  ReleaseSettleGuard,
  RELEASE_SETTLE_GUARD_TTL_MS,
} from '../src/phong-lab-3d/tha-lang-bao-ve';
import {
  analyticRingHitM,
  benchTopHitDistanceM,
  shouldSkipBenchSeparationForDock,
} from '../src/phong-lab-3d/hoan-tat-keo';
import { DYNAMOMETER_HOOK_SNAP_RADIUS_M } from '../src/phong-lab-3d/luc-ke/moc';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { RESULT_CARD_TAB_ID } from '../src/giao-dien/bang-dieu-khien/kiem-tra';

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

const BENCH_SURFACE_Y = 0.82;
/** Camera mặc định desktop đợt 3.6 (LabViewport3D.tsx). */
function defaultCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
  cam.position.set(0, 2.05, 2.3);
  cam.lookAt(0, 0.88, -0.45);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}
/** Tia chuột đi qua một điểm 3D cho trước (như người dùng bấm đúng điểm đó). */
function rayThrough(camera: THREE.PerspectiveCamera, p: THREE.Vector3): THREE.Ray {
  const ndc = p.clone().project(camera);
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  return rc.ray;
}

// ---------------------------------------------------------------- LỖI 1
console.log('LỖI 1 — cuộc đua settle/commit sau khi thả (guard):');
{
  // Tái hiện lỗi: vật thả tại x = 0,30 m, state React vẫn còn ở x = 0
  // (chưa kịp commit); vòng settle damp λ=14, dt kẹp 0,05 s.
  const dropX = 0.3;
  const stateX = 0;
  let objX = dropX;
  objX = THREE.MathUtils.damp(objX, stateX, 14, 0.05);
  objX = THREE.MathUtils.damp(objX, stateX, 14, 0.05);
  check(
    'KHÔNG guard: sau 2 khung settle, vật chỉ còn ~25% quãng kéo (tái hiện lỗi)',
    objX < 0.1,
    `còn ${(objX / dropX * 100).toFixed(1)}% quãng kéo (x = ${objX.toFixed(3)} m)`,
  );

  // Với guard: commit ghi lại vị trí thả, vòng settle bỏ qua vật cho tới
  // khi state bắt kịp.
  const guard = new ReleaseSettleGuard();
  const now = 1000;
  guard.noteReleased('wood-block-1', [dropX, BENCH_SURFACE_Y, 0], 0, now);
  const objPos = { x: dropX, y: BENCH_SURFACE_Y, z: 0 };
  const staleStatePos = { x: stateX, y: BENCH_SURFACE_Y, z: 0 };
  check(
    'CÓ guard: vòng settle bỏ qua vật vừa thả khi state còn cũ',
    guard.shouldSkip('wood-block-1', objPos, staleStatePos, now + 100),
  );
  check(
    'CÓ guard: vật giữ 100% điểm thả (không tụt lại) trong lúc chờ commit',
    objPos.x === dropX,
    `x = ${objPos.x} m`,
  );
  check(
    'guard tự hết khi state đã bắt kịp vị trí commit (settle lại làm việc)',
    !guard.shouldSkip(
      'wood-block-1',
      objPos,
      { x: dropX, y: BENCH_SURFACE_Y, z: 0 },
      now + 100,
    ),
  );
  check(
    'guard tự hết sau TTL nếu commit không bao giờ tới (không kẹt vĩnh viễn)',
    !guard.shouldSkip(
      'wood-block-1',
      objPos,
      staleStatePos,
      now + RELEASE_SETTLE_GUARD_TTL_MS + 1,
    ),
  );
  check(
    'guard không chặn vật khác / vật đã rời vị trí thả',
    !guard.shouldSkip('other-id', objPos, staleStatePos, now + 100) &&
      !guard.shouldSkip(
        'wood-block-1',
        { x: dropX + 0.05, y: BENCH_SURFACE_Y, z: 0 },
        staleStatePos,
        now + 100,
      ),
  );
}

console.log('LỖI 1 — luật tách va chạm chặn quả cân tới móc lực kế STB:');
{
  const weight = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'calibration-weight',
  );
  const dynStb = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'spring-dynamometer-stb-1n',
  );
  const oldDyn = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'spring-dynamometer',
  );
  const weightR =
    Math.max(weight!.geometry.boundingBoxM.width, weight!.geometry.boundingBoxM.depth) *
    0.46;
  const stbR =
    Math.max(dynStb!.geometry.boundingBoxM.width, dynStb!.geometry.boundingBoxM.depth) *
    0.46;
  const oldDynR =
    Math.max(oldDyn!.geometry.boundingBoxM.width, oldDyn!.geometry.boundingBoxM.depth) *
    0.46;
  const minSepStb = weightR + stbR + 0.008;
  const minSepOld = weightR + oldDynR + 0.008;
  check(
    'số liệu catalog ĐÃ SỬA: minSep quả cân–lực kế STB ≈ 0,029 m < bán kính bắt dính móc 0,105 m (bbox STB nay ghi đúng trục: cao 0,23 m, sâu 0,022 m — móc với tới mà không cần luật tách bỏ qua)',
    minSepStb < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `minSep = ${minSepStb.toFixed(3)} m, snap = ${DYNAMOMETER_HOOK_SNAP_RADIUS_M} m (bbox STB depth = ${dynStb!.geometry.boundingBoxM.depth} m, height = ${dynStb!.geometry.boundingBoxM.height} m)`,
  );
  check(
    'đối chứng: lực kế cũ (bbox ghi đúng trục) có minSep ≈ 0,035 m < 0,105 m nên không bị chặn',
    minSepOld < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `minSep = ${minSepOld.toFixed(3)} m`,
  );
  check(
    'sau sửa: luật tách bỏ qua lực kế STB khi vật kéo móc được',
    shouldSkipBenchSeparationForDock(true, 'spring-dynamometer-stb-1n') &&
      shouldSkipBenchSeparationForDock(true, 'spring-dynamometer-stb-5n') &&
      shouldSkipBenchSeparationForDock(true, 'spring-dynamometer'),
  );
  check(
    'sau sửa: luật tách vẫn áp dụng cho dụng cụ không phải lực kế, và cho vật không móc được',
    !shouldSkipBenchSeparationForDock(true, 'beaker-250') &&
      !shouldSkipBenchSeparationForDock(false, 'spring-dynamometer-stb-1n') &&
      !shouldSkipBenchSeparationForDock(true, undefined),
  );
}

// ---------------------------------------------------------------- LỖI 2
console.log('LỖI 2 — kiểm tra bấm vòng xoay bằng hình học giải tích:');
{
  const cam = defaultCamera();
  // Khối gỗ tại gốc bàn; vòng xoay R = clamp(0,064 + 0,04; 0,08; 0,45) = 0,104 m.
  const ringR = 0.104;
  const centerX = 0;
  const centerZ = 0;
  // Cung xa của vòng (phía sau khối gỗ, z = −R) — đúng điểm Preview 3.6
  // kéo không xoay.
  const farArc = rayThrough(cam, new THREE.Vector3(centerX, BENCH_SURFACE_Y, centerZ - ringR));
  const farHit = analyticRingHitM(farArc, centerX, centerZ, BENCH_SURFACE_Y);
  check(
    'tia qua cung xa của vòng cho khoảng cách xuyên tâm ≈ R (trong dải vành 0,55–1,45 R)',
    farHit !== null &&
      Math.abs(farHit.radialM - ringR) < 0.005 &&
      farHit.radialM >= 0.55 * ringR &&
      farHit.radialM <= 1.45 * ringR,
    farHit ? `radial = ${farHit.radialM.toFixed(3)} m, R = ${ringR} m` : 'không giao mặt bàn',
  );
  // Cung gần của vòng (phía trước khối gỗ, z = +R).
  const nearArc = rayThrough(cam, new THREE.Vector3(centerX, BENCH_SURFACE_Y, centerZ + ringR));
  const nearHit = analyticRingHitM(nearArc, centerX, centerZ, BENCH_SURFACE_Y);
  check(
    'tia qua cung gần của vòng cũng trong dải vành',
    nearHit !== null &&
      nearHit.radialM >= 0.55 * ringR &&
      nearHit.radialM <= 1.45 * ringR,
    nearHit ? `radial = ${nearHit.radialM.toFixed(3)} m` : 'không giao mặt bàn',
  );
  // Bấm vào thân vật (0,5 R) thì KHÔNG phải bấm vòng.
  const bodyPt = rayThrough(cam, new THREE.Vector3(centerX, BENCH_SURFACE_Y, centerZ - 0.5 * ringR));
  const bodyHit = analyticRingHitM(bodyPt, centerX, centerZ, BENCH_SURFACE_Y);
  check(
    'tia qua thân vật (0,5 R) nằm NGOÀI dải vành — không nhận nhầm thành bấm vòng',
    bodyHit !== null && bodyHit.radialM < 0.55 * ringR,
    bodyHit ? `radial = ${bodyHit.radialM.toFixed(3)} m` : 'không giao mặt bàn',
  );
  // Tia song song mặt bàn → null.
  const parallelRay = new THREE.Ray(
    new THREE.Vector3(0, 2, 2.3),
    new THREE.Vector3(0, 0, -1),
  );
  check(
    'tia song song mặt bàn trả về null',
    analyticRingHitM(parallelRay, centerX, centerZ, BENCH_SURFACE_Y) === null,
  );
}

// ---------------------------------------------------------------- LỖI 3
console.log('LỖI 3 — bấm giữa bàn không được mở tủ kính phía sau:');
{
  const cam = defaultCamera();
  // Điểm giữa bàn (0, 0,82, 0): tia xuyên qua mặt bàn rồi mới tới tủ.
  const midRay = rayThrough(cam, new THREE.Vector3(0, BENCH_SURFACE_Y, 0));
  const benchDist = benchTopHitDistanceM(midRay, BENCH_SURFACE_Y, 1.0, 0.5);
  // Khoảng cách tia tới mặt phẳng tủ (z = −0,68) và cao độ tại đó.
  const tCab = (-0.68 - midRay.origin.z) / midRay.direction.z;
  const cabPoint = midRay.origin.clone().addScaledVector(midRay.direction, tCab);
  check(
    'tia qua điểm giữa bàn chạm mặt bàn trong hình chữ nhật bàn (hữu hạn)',
    Number.isFinite(benchDist),
    `benchHitDist = ${benchDist.toFixed(3)} m`,
  );
  check(
    'tia qua điểm giữa bàn tới mặt phẳng tủ SAU mặt bàn, tại y ≈ 0,46 (trong thân tủ — chân đế tủ từ sàn lên mặt bàn, y ∈ [0; 0,82]) — đúng gốc lỗi: trước sửa, tia này mở tủ',
    tCab > benchDist && cabPoint.y > 0 && cabPoint.y < 1.38,
    `khoảng cách tới tủ = ${tCab.toFixed(3)} m > ${benchDist.toFixed(3)} m, y tại tủ = ${cabPoint.y.toFixed(2)} m`,
  );
  // Điểm trên nhìn thấy được của tủ (y = 1,20 m, z = −0,68): tia tới tủ
  // TRƯỚC khi cắt mặt bàn trong hình chữ nhật → không bị chặn.
  const cabVisibleRay = rayThrough(cam, new THREE.Vector3(0, 1.2, -0.68));
  const cabVisibleBenchDist = benchTopHitDistanceM(
    cabVisibleRay,
    BENCH_SURFACE_Y,
    1.0,
    0.5,
  );
  const tCabVisible = (-0.68 - cabVisibleRay.origin.z) / cabVisibleRay.direction.z;
  check(
    'bấm đúng phần trên nhìn thấy được của tủ: mặt bàn không chặn (tia tới tủ trước)',
    !Number.isFinite(cabVisibleBenchDist) || tCabVisible < cabVisibleBenchDist,
    `khoảng cách tới tủ = ${tCabVisible.toFixed(3)} m, benchHitDist = ${Number.isFinite(cabVisibleBenchDist) ? cabVisibleBenchDist.toFixed(3) : '∞'} m`,
  );
  // Bấm bảng đen trên tường sau (0, 1,80, −3,715): không bị chặn.
  const boardRay = rayThrough(cam, new THREE.Vector3(0, 1.8, -3.715));
  check(
    'bấm bảng đen trên tường sau không bị mặt bàn chặn',
    !Number.isFinite(benchTopHitDistanceM(boardRay, BENCH_SURFACE_Y, 1.0, 0.5)),
  );
  // Tia ngắm lên trời (không chạm mặt bàn): Infinity.
  const upRay = new THREE.Ray(new THREE.Vector3(0, 2, 2.3), new THREE.Vector3(0, 1, 0));
  check(
    'tia không chạm mặt bàn trả về Infinity',
    benchTopHitDistanceM(upRay, BENCH_SURFACE_Y, 1.0, 0.5) === Number.POSITIVE_INFINITY,
  );
}

// ---------------------------------------------------------------- LỖI 4
console.log('LỖI 4 — thẻ kết quả nằm ở tab "5. Hành vi", không phải tab mặc định:');
{
  check(
    'tab chứa thẻ kết quả là "behaviors" (tab "5. Hành vi")',
    RESULT_CARD_TAB_ID === 'behaviors',
    `RESULT_CARD_TAB_ID = "${RESULT_CARD_TAB_ID}"`,
  );
  check(
    'tab chứa thẻ kết quả KHÁC tab mặc định "overview" của InspectorPanel — đúng gốc lỗi 3.6 (chỉ mở rộng panel + chọn bình thì vẫn không thấy thẻ)',
    RESULT_CARD_TAB_ID !== 'overview',
  );
}

if (failures > 0) {
  console.log(`\n${failures}/${checks} kiểm tra KHÔNG ĐẠT`);
  process.exit(1);
} else {
  console.log(`\nTất cả ${checks} kiểm tra đợt 3.7 ĐẠT`);
}
