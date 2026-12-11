import * as THREE from 'three';

/**
 * Hàm thuần phục vụ đợt sửa 3.4 (kiểm chứng bằng `npx tsx kiem-thu/vong-34-sua-loi.test.ts`).
 *
 * Vấn đề gốc (LỖI 1 — kéo nhanh không bám 1:1): ở khung hình thưa
 * (SwiftShader trong Preview), các sự kiện pointermove được gom/coalesce
 * nên lần di chuột cuối mà handler xử lý có thể cách điểm thả chuột cả
 * chục pixel; nhưng handler pointerup vẫn chốt vị trí bằng tọa độ cũ đó
 * (ds.lastX/lastZ, fObj.position) thay vì dùng tọa độ của chính sự kiện
 * pointerup. Hàm dưới đây tính điểm thả cuối từ tia chuột lúc THẢ.
 */

/**
 * Tính điểm thả cuối trên mặt phẳng kéo từ tia chuột lúc pointerup.
 * Trả về true và ghi vào `out` (đã cộng grabOffset và kẹp trong giới hạn
 * bàn) khi tia cắt được mặt phẳng kéo (hoặc mặt phẳng dự phòng); trả về
 * false khi tia song song cả hai mặt phẳng — khi đó caller giữ nguyên vị
 * trí từ lần di chuột cuối.
 */
export function computePointerupDropXZ(
  ray: THREE.Ray,
  dragPlane: THREE.Plane,
  fallbackPlane: THREE.Plane | null,
  grabOffsetX: number,
  grabOffsetZ: number,
  limitX: number,
  limitZ: number,
  out: THREE.Vector3,
): boolean {
  const hit =
    ray.intersectPlane(dragPlane, out) ??
    (fallbackPlane ? ray.intersectPlane(fallbackPlane, out) : null);
  if (!hit) return false;
  out.x = THREE.MathUtils.clamp(out.x + grabOffsetX, -limitX, limitX);
  out.z = THREE.MathUtils.clamp(out.z + grabOffsetZ, -limitZ, limitZ);
  return true;
}

/**
 * Bấm vòng xoay có bắt được không (đợt sửa 3.4, LỖI 3 + vòng trên vật nhỏ).
 * - Không có tia chạm vành → không bắt.
 * - Không có tia chạm thân vật → bắt vành.
 * - Chế độ Xoay: ưu tiên vành (bấm gần bán kính vòng thì xoay bằng vòng dù
 *   tia chạm thân vật gần hơn — vật nhỏ như khối gỗ 0,10 m trước đây luôn
 *   bị thân vật thắng vành vì tia ngắm vành hay chạm mép thân trước).
 * - Chế độ khác: chỉ bắt vành khi tia chạm vành TRƯỚC thân vật (giữ sửa
 *   3.3, LỖI 1b — tránh kéo thân vật bị nhận thành kéo vòng).
 */
export function shouldGrabRotateRing(
  ringHitDistance: number | null,
  bodyHitDistance: number | null,
  toolMode: string,
): boolean {
  if (ringHitDistance === null) return false;
  if (bodyHitDistance === null) return true;
  if (toolMode === 'rotate') return true;
  return ringHitDistance < bodyHitDistance;
}

/**
 * Đợt sửa 3.7, LỖI 3 — Khoảng cách dọc theo tia chuột tới điểm tia chạm
 * mặt bàn (mặt phẳng ngang y = benchSurfaceY, giới hạn trong hình chữ
 * nhật mặt bàn |x| ≤ halfX, |z| ≤ halfZ). Trả về Infinity khi tia không
 * chạm mặt bàn trong hình chữ nhật đó (vd: tia ngắm lên tường, hoặc tia
 * cắt mặt phẳng ở ngoài mép bàn).
 *
 * Dùng để phân biệt "bấm vào mặt bàn" với "bấm vào đồ nội thất phía
 * sau/dưới bàn": mặt bàn không nằm trong danh sách raycast chọn thiết bị,
 * nên tia bấm giữa bàn vẫn xuyên qua mặt bàn rồi trúng tủ kính / bảng đen
 * / ổ tường phía sau — trước đây nhánh kiểm tra đồ nội thất ở pointerup
 * nhận luôn tia đó là "bấm tủ" và mở bảng tủ thay vì bỏ chọn. Chỉ coi là
 * bấm đồ nội thất khi khoảng cách tới đồ đó NHỎ HƠN khoảng cách tới mặt
 * bàn (tức tia chạm đồ đó trước khi chạm mặt bàn).
 */
export function benchTopHitDistanceM(
  ray: THREE.Ray,
  benchSurfaceY: number,
  halfX: number,
  halfZ: number,
): number {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -benchSurfaceY);
  const hit = new THREE.Vector3();
  if (!ray.intersectPlane(plane, hit)) return Number.POSITIVE_INFINITY;
  if (Math.abs(hit.x) > halfX || Math.abs(hit.z) > halfZ) {
    return Number.POSITIVE_INFINITY;
  }
  return ray.origin.distanceTo(hit);
}

/**
 * Đợt sửa 3.7, LỖI 1 (đường kéo quả cân) — Luật tách va chạm ở mục 6 của
 * `evaluateLabDockingTarget` có được phép đẩy vật đang kéo ra xa dụng cụ
 * `other` không. KHÔNG được đẩy khi vật đang kéo là vật mẫu/quả cân có
 * thể móc (`draggedIsHookable`) và `other` là lực kế (lò xo cũ hoặc STB):
 * nhánh bắt dính móc (4 / 4b) mới là nơi quyết định việc móc, còn luật
 * tách va chạm dùng bán kính = max(width, depth) × 0,46 — với lực kế STB
 * thì `depth` trong catalog là 0,23 m (thật ra đó là CHIỀU CAO của ống
 * lực kế đứng, không phải vết chân trên mặt bàn) nên bán kính tách lên tới
 * ~0,106 m và khoảng tách tối thiểu với quả cân 50 g là ~0,124 m, LỚN HƠN
 * bán kính bắt dính móc 0,105 m — quả cân không bao giờ tới được vùng
 * bắt dính khi lực kế chưa treo trên giá đỡ (khi đã treo thì luật tách đã
 * tự bỏ qua vì lực kế có attachedToInstanceId). Bỏ qua luật tách với lực
 * kế để quả cân tới được móc; nhánh 4c sẽ hướng dẫn người dùng treo lực
 * kế lên giá đỡ trước khi móc.
 */
export function shouldSkipBenchSeparationForDock(
  draggedIsHookable: boolean,
  otherArchetype: string | undefined,
): boolean {
  if (!draggedIsHookable || !otherArchetype) return false;
  return (
    otherArchetype === 'spring-dynamometer' ||
    otherArchetype.startsWith('spring-dynamometer-stb')
  );
}

/**
 * Đợt sửa 3.7, LỖI 2 — Kiểm tra bấm vòng xoay bằng HÌNH HỌC GIẢI TÍCH
 * thay vì chỉ raycast mesh vành vô hình: giao tia chuột với mặt phẳng
 * ngang qua mặt bàn, rồi đo khoảng cách ngang từ giao điểm tới tâm vật.
 * Trả về `{ radialM, rayDistM }` (khoảng cách ngang tới tâm vật và khoảng
 * cách dọc tia tới giao điểm — dùng `rayDistM` để so với khoảng cách tia
 * chạm thân vật trong `shouldGrabRotateRing`), hoặc null khi tia song
 * song với mặt bàn. Caller coi là bấm vòng khi `radialM` nằm trong dải
 * vành bấm (0,55–1,45 lần bán kính vòng — rộng hơn vành mesh 0,62–1,38 để
 * bắt được cả khi bấm lệch vài px).
 *
 * Vì sao cần: ở Preview đợt 3.6, kéo đúng cung trên của vòng xoay ở chế
 * độ Xoay không xoay (góc giữ 98°) dù kéo thân vật vẫn xoay được — bấm
 * vòng qua mesh vành phẳng có thể trượt ở cung xa (góc nhìn xiên, vành
 * mỏng). Kiểm tra giải tích không phụ thuộc mesh/matrix của vành nên bắt
 * được vòng ở mọi vị trí trên vòng, kể cả cung trên.
 */
export function analyticRingHitM(
  ray: THREE.Ray,
  centerX: number,
  centerZ: number,
  benchSurfaceY: number,
): { radialM: number; rayDistM: number } | null {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -benchSurfaceY);
  const hit = new THREE.Vector3();
  if (!ray.intersectPlane(plane, hit)) return null;
  return {
    radialM: Math.hypot(hit.x - centerX, hit.z - centerZ),
    rayDistM: ray.origin.distanceTo(hit),
  };
}
export function isTapGesture(
  startClientX: number,
  startClientY: number,
  endClientX: number,
  endClientY: number,
  maxPx = 6,
): boolean {
  return (
    Math.hypot(endClientX - startClientX, endClientY - startClientY) < maxPx
  );
}

export interface BenchTopSpec {
  widthM: number;
  depthM: number;
  topY: number;
}

/**
 * Một điểm trên sàn có nhìn thấy được từ camera không, hay bị mặt bàn che
 * (đợt sửa 3.4, LỖI 5 — ổ điện âm sàn). Tia từ camera tới điểm cắt mặt
 * phẳng y = topY; nếu giao điểm nằm trong hình chữ nhật mặt bàn thì điểm
 * bị mặt bàn che khuất từ góc nhìn đó.
 */
export function isFloorPointVisibleFromCamera(
  cameraPos: THREE.Vector3,
  point: THREE.Vector3,
  bench: BenchTopSpec,
): boolean {
  const dir = new THREE.Vector3().subVectors(point, cameraPos);
  if (Math.abs(dir.y) < 1e-9) return true;
  const t = (bench.topY - cameraPos.y) / dir.y;
  if (t <= 0 || t >= 1) return true;
  const ix = cameraPos.x + dir.x * t;
  const iz = cameraPos.z + dir.z * t;
  const inside =
    Math.abs(ix) <= bench.widthM / 2 && Math.abs(iz) <= bench.depthM / 2;
  return !inside;
}

/**
 * Góc lệch (độ) giữa trục nhìn của camera và hướng từ camera tới một điểm
 * (đợt sửa 3.5, LỖI 3 — ổ điện âm sàn ở góc mặc định). Một điểm chỉ nằm
 * trong khung hình khi góc lệch này nhỏ hơn nửa góc nhìn dọc (fov / 2) —
 * kiểm tra này BỔ SUNG cho isFloorPointVisibleFromCamera (chỉ kiểm tra che
 * khuất bởi mặt bàn, không kiểm tra khung hình). Dùng camera đã lookAt
 * (updateMatrixWorld) để getWorldDirection đúng.
 */
export function cameraOffAxisAngleDeg(
  camera: THREE.PerspectiveCamera,
  point: THREE.Vector3,
): number {
  const viewDir = new THREE.Vector3();
  camera.getWorldDirection(viewDir);
  const toPoint = new THREE.Vector3().subVectors(point, camera.position);
  if (toPoint.lengthSq() < 1e-12) return 0;
  toPoint.normalize();
  return (
    (Math.acos(THREE.MathUtils.clamp(viewDir.dot(toPoint), -1, 1)) * 180) /
    Math.PI
  );
}

/**
 * Một điểm có nằm trong khung hình + không bị mặt bàn che từ camera mặc
 * định không (đợt sửa 3.5, LỖI 3). Kết hợp góc lệch khỏi trục nhìn
 * (< nửa fov) với kiểm tra che khuất bởi mặt bàn.
 */
export function isPointVisibleFromCamera(
  camera: THREE.PerspectiveCamera,
  point: THREE.Vector3,
  bench: BenchTopSpec,
): boolean {
  return (
    cameraOffAxisAngleDeg(camera, point) < camera.fov / 2 &&
    isFloorPointVisibleFromCamera(camera.position, point, bench)
  );
}
