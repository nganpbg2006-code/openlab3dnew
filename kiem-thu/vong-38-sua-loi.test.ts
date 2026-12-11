/**
 * Kiểm chứng đợt sửa 3.8 — PHÍCH CẮM NGUỒN DAO ĐỘNG KÍ (Tran: "dao động
 * kí tôi không muốn nó được ghim sẵn mà có chuôi rồi mình tự kéo chuột
 * tự ghim, nếu chưa ghim chưa mở nguồn thì màn hình không sáng").
 * Chạy bằng: npx tsx kiem-thu/vong-38-sua-loi.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * Hành vi cũ (đợt 2/3): dây nguồn TỰ cắm khi máy đủ gần ổ âm sàn
 * (isScopePowerCordConnected, tầm 0,9 m) — đặt dao động kí lên bàn là
 * dây trắng tự cắm xuống ổ. Hành vi mới: phích cắm 3 chân là vật kéo
 * được, ban đầu nằm trên sàn cạnh ổ (chưa ghim); người dùng tự kéo tới
 * ổ để ghim (bán kính bắt dính 0,10 m, vòng sáng gợi ý trong 0,25 m,
 * nắp ổ phải mở); màn hình CRT chỉ sáng khi phích đã ghim VÀ nguồn đã
 * bật; chưa ghim hoặc chưa bật thì màn hình TỐI HOÀN TOÀN (đen tuyền,
 * không sóng/chữ/đốm sáng), đèn báo nguồn cũng tắt; rút phích hoặc tắt
 * nguồn thì màn hình tắt ngay; dây vẽ lại động theo vị trí phích thật,
 * đủ dài cho bố cục mặc định, kéo máy ra xa quá thì dây căng và hiện
 * gợi ý — không tự rút phích.
 * Đính chính của Tran 15:50 +07 ngày 2026-12-04: "BAN ĐẦU DÂY PHẢI Ở
 * TRÊN BÀN" — phích bắt đầu nằm TRÊN MẶT BÀN phía sau máy (dây nằm gọn
 * trên bàn, chưa ghim), thay cho vị trí nghỉ trên sàn cạnh ổ của đợt 3.8.
 */
import * as THREE from 'three';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  buildScopePowerBenchCurvePoints,
  clampScopePowerPlugPosition,
  computeScopePowerCableSagFactor,
  isScopePowerPlugOnBench,
  isScopeScreenLit,
  polylineLengthM,
  scopePowerPlugDistanceM,
  scopePowerPlugRestOnBenchWorld,
  scopePowerPlugRestWorld,
  scopePowerSocketWorld,
  shouldShowScopePowerPlugHint,
  shouldSnapScopePowerPlug,
  SCOPE_POWER_CABLE_RADIAL_SEGMENTS,
  SCOPE_POWER_CABLE_RADIUS_M,
  SCOPE_POWER_CABLE_TUBULAR_SEGMENTS,
  SCOPE_POWER_CORD_LENGTH_M,
  SCOPE_POWER_MAX_CABLE_LENGTH_M,
  SCOPE_POWER_PLUG_BENCH_REST_DIST_M,
  SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M,
  SCOPE_POWER_PLUG_FLOOR_Y_M,
  SCOPE_POWER_PLUG_HINT_RADIUS_M,
  SCOPE_POWER_PLUG_SNAP_RADIUS_M,
  SCOPE_POWER_PLUG_TAIL_LOCAL,
  SCOPE_POWER_SOCKET_LOCAL,
} from '../src/phong-lab-3d/pham-vi-nguon';
import { updateScopeCableTubeGeometryInPlace } from '../src/phong-lab-3d/phong-lab-am-thanh-3d';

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

const OUTLET_X = 0.3;
const OUTLET_Z = 0.28;
/** Ổ 3 chấu phải trên mô-đun ổ âm sàn đã bật lên (hệ cục bộ của nhóm ổ).
 * Đợt phản hồi mới 04/12 làm lại ổ âm sàn theo ảnh SINOAMIGO: mặt trên
 * mô-đun là y = 0.034, ổ 3 chấu phải ở (x = 0.02, z = -0.022). */
const SOCKET_LOCAL = SCOPE_POWER_SOCKET_LOCAL;
const socketWorld = new THREE.Vector3(
  OUTLET_X + SOCKET_LOCAL.x,
  SOCKET_LOCAL.y,
  OUTLET_Z + SOCKET_LOCAL.z,
);

// ---------------------------------------------------------------- MÀN HÌNH
console.log('MÀN HÌNH CRT — chỉ sáng khi ghim phích VÀ bật nguồn:');
{
  check(
    'đã ghim + đã bật nguồn → màn hình SÁNG',
    isScopeScreenLit(true, true),
  );
  check(
    'đã ghim + chưa bật nguồn → màn hình TỐI',
    !isScopeScreenLit(false, true),
  );
  check(
    'chưa ghim + đã bật nguồn → màn hình TỐI (đây là lỗi cũ: đặt máy lên bàn là sáng)',
    !isScopeScreenLit(true, false),
  );
  check(
    'chưa ghim + chưa bật nguồn → màn hình TỐI',
    !isScopeScreenLit(false, false),
  );
}

// ---------------------------------------------------------------- GHIM / GỢI Ý
console.log('BẮT DÍNH + VÒNG SÁNG GỢI Ý GHIM:');
{
  check(
    `thả trong ${SCOPE_POWER_PLUG_SNAP_RADIUS_M * 100} cm thì ghim`,
    shouldSnapScopePowerPlug(0.05) && shouldSnapScopePowerPlug(0.1),
  );
  check(
    'thả ngoài 10 cm thì KHÔNG ghim (phích nằm yên tại điểm thả)',
    !shouldSnapScopePowerPlug(0.11) && !shouldSnapScopePowerPlug(0.25),
  );
  check(
    `kéo tới trong ${SCOPE_POWER_PLUG_HINT_RADIUS_M * 100} cm thì hiện vòng sáng gợi ý`,
    shouldShowScopePowerPlugHint(0.24) && shouldShowScopePowerPlugHint(0.25),
  );
  check(
    'kéo ngoài 25 cm thì không hiện vòng sáng',
    !shouldShowScopePowerPlugHint(0.26),
  );
  check(
    'bán kính gợi ý lớn hơn bán kính bắt dính (vòng sáng hiện trước khi tới tầm ghim)',
    SCOPE_POWER_PLUG_HINT_RADIUS_M > SCOPE_POWER_PLUG_SNAP_RADIUS_M,
  );
  check(
    'khoảng cách phích → ổ tính đúng (tam giác 3-4-5)',
    Math.abs(scopePowerPlugDistanceM(0, 0, 0.03, 0.04) - 0.05) < 1e-9,
    `tính được ${scopePowerPlugDistanceM(0, 0, 0.03, 0.04)} m`,
  );
}

// ------------------------------------------------------- VỊ TRÍ NGHỈ + Ổ CẮM
console.log('VỊ TRÍ NGHỈ BAN ĐẦU + VỊ TRÍ Ổ 3 CHÂN:');
{
  const rest = scopePowerPlugRestWorld(OUTLET_X, OUTLET_Z);
  check(
    'phích nghỉ nằm trên sàn (không lơ lửng, không chìm)',
    Math.abs(rest.y - SCOPE_POWER_PLUG_FLOOR_Y_M) < 1e-9,
    `y = ${rest.y} m`,
  );
  check(
    'phích nghỉ nằm cạnh ổ (nhìn thấy ngay khi mở lab, kéo ngắn là tới)',
    rest.x > OUTLET_X && rest.z > OUTLET_Z,
    `(${rest.x.toFixed(2)}, ${rest.z.toFixed(2)}) so với tâm ổ (${OUTLET_X}, ${OUTLET_Z})`,
  );
  const restToSocket = scopePowerPlugDistanceM(
    rest.x,
    rest.z,
    socketWorld.x,
    socketWorld.z,
  );
  check(
    'phích nghỉ KHÔNG tự ghim (cách ổ xa hơn bán kính bắt dính)',
    restToSocket > SCOPE_POWER_PLUG_SNAP_RADIUS_M,
    `cách ổ ${restToSocket.toFixed(3)} m > ${SCOPE_POWER_PLUG_SNAP_RADIUS_M} m`,
  );

  const outletGroup = new THREE.Group();
  outletGroup.position.set(OUTLET_X, 0, OUTLET_Z);
  const socket = scopePowerSocketWorld(outletGroup);
  check(
    'vị trí miệng ổ 3 chân trong tọa độ thế giới đúng',
    socket.distanceTo(socketWorld) < 1e-6,
    `(${socket.x.toFixed(3)}, ${socket.y.toFixed(3)}, ${socket.z.toFixed(3)})`,
  );
}

// ---------------------------------------------------------------- ĐỘ DÀI DÂY
console.log('ĐỘ DÀI DÂY NGUỒN (đủ cho bố cục mặc định, căng ở góc xa):');
{
  check(
    'polylineLengthM tính đúng (3 + 4 = 7)',
    Math.abs(
      polylineLengthM([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(3, 0, 0),
        new THREE.Vector3(3, 4, 0),
      ]) - 7,
    ) < 1e-9,
  );
  // Lộ trình dây (cùng cấu trúc với updateScopePowerCable): ổ AC sau máy
  // → mép bàn → dưới gầm bàn → trên phích → phích. Máy ở vị trí spawn
  // mặc định (quanh tâm bàn), ổ AC sau ở (0,11; 0,90; −0,02).
  const rearAnchor = new THREE.Vector3(0.11, 0.9, -0.02);
  const edgeTop = new THREE.Vector3(0.11, 0.826, -0.5);
  const under = new THREE.Vector3(0.11, 0.71, -0.5);
  const mid = new THREE.Vector3(0.3, 0.71, -0.05);
  const aboveSocket = new THREE.Vector3(socketWorld.x, 0.71, socketWorld.z);
  const socketTop = new THREE.Vector3(socketWorld.x, 0.061, socketWorld.z);
  const routeToSocket = polylineLengthM([
    rearAnchor,
    edgeTop,
    under,
    mid,
    aboveSocket,
    socketTop,
  ]);
  check(
    'dây đủ dài để ghim khi máy ở vị trí mặc định (còn võng)',
    routeToSocket < SCOPE_POWER_CORD_LENGTH_M,
    `đường đi ${routeToSocket.toFixed(2)} m < dây ${SCOPE_POWER_CORD_LENGTH_M} m`,
  );
  const rest = scopePowerPlugRestWorld(OUTLET_X, OUTLET_Z);
  const aboveRest = new THREE.Vector3(rest.x, 0.71, rest.z);
  const restTop = new THREE.Vector3(rest.x, 0.017, rest.z);
  const routeToRest = polylineLengthM([
    rearAnchor,
    edgeTop,
    under,
    new THREE.Vector3(0.35, 0.71, 0),
    aboveRest,
    restTop,
  ]);
  check(
    'dây đủ dài tới vị trí nghỉ ban đầu của phích (còn võng)',
    routeToRest < SCOPE_POWER_CORD_LENGTH_M,
    `đường đi ${routeToRest.toFixed(2)} m < dây ${SCOPE_POWER_CORD_LENGTH_M} m`,
  );
  // Máy kéo ra góc xa trước-trái của bàn (−1,05; 0,90; 0,38) thì đường đi
  // dài hơn dây → dây căng (báo gợi ý, không tự rút phích).
  const farAnchor = new THREE.Vector3(-1.05, 0.9, 0.38);
  const farEdgeTop = new THREE.Vector3(-1.05, 0.826, -0.5);
  const farUnder = new THREE.Vector3(-1.05, 0.71, -0.5);
  const farMid = new THREE.Vector3(-0.36, 0.71, -0.12);
  const routeFar = polylineLengthM([
    farAnchor,
    farEdgeTop,
    farUnder,
    farMid,
    aboveSocket,
    socketTop,
  ]);
  check(
    'máy kéo ra góc xa thì dây CĂNG (đường đi dài hơn dây → hiện gợi ý)',
    routeFar > SCOPE_POWER_CORD_LENGTH_M,
    `đường đi ${routeFar.toFixed(2)} m > dây ${SCOPE_POWER_CORD_LENGTH_M} m`,
  );
}

// ------------------------------------------- VỊ TRÍ NGHỈ TRÊN MẶT BÀN
// Đính chính của Tran 15:50 +07 ngày 2026-12-04: ban đầu dây + phích
// phải Ở TRÊN BÀN (không nằm dưới sàn, không cắm sẵn vào ổ).
console.log('VỊ TRÍ NGHỈ TRÊN MẶT BÀN (đính chính 15:50 +07):');
{
  const BENCH_Y = 0.82;
  const rest = scopePowerPlugRestOnBenchWorld(0.2, 0.1, 0, BENCH_Y);
  check(
    'phích nghỉ TRÊN MẶT BÀN (y = mặt bàn + 2 mm, không lơ lửng)',
    Math.abs(rest.y - (BENCH_Y + 0.002)) < 1e-9,
    `y = ${rest.y} m`,
  );
  check(
    'phích nghỉ phía SAU máy (hướng ổ AC mặt sau, cách tâm máy 0,30 m)',
    Math.abs(rest.x - 0.2) < 1e-9 &&
      Math.abs(rest.z - (0.1 - SCOPE_POWER_PLUG_BENCH_REST_DIST_M)) < 1e-9,
    `(${rest.x.toFixed(2)}, ${rest.z.toFixed(2)})`,
  );
  check(
    'phích nghỉ KHÔNG tự ghim (cách ổ âm sàn xa hơn bán kính bắt dính)',
    scopePowerPlugDistanceM(rest.x, rest.z, socketWorld.x, socketWorld.z) >
      SCOPE_POWER_PLUG_SNAP_RADIUS_M,
    `cách ổ ${scopePowerPlugDistanceM(rest.x, rest.z, socketWorld.x, socketWorld.z).toFixed(2)} m`,
  );
  check(
    'màn hình vẫn TỐI khi phích nằm trên bàn chưa ghim (dù nguồn đã bật)',
    !isScopeScreenLit(true, false),
  );
  // Máy xoay 90° thì phích vẫn nằm sau máy theo hướng mới.
  const rotated = scopePowerPlugRestOnBenchWorld(0, 0, Math.PI / 2, BENCH_Y);
  check(
    'máy xoay 90° thì phích nghỉ vẫn nằm sau máy theo hướng xoay',
    Math.abs(rotated.x - -SCOPE_POWER_PLUG_BENCH_REST_DIST_M) < 1e-9 &&
      Math.abs(rotated.z) < 1e-9,
    `(${rotated.x.toFixed(2)}, ${rotated.z.toFixed(2)})`,
  );
  // Máy ở sát mép bàn thì phích kẹp trong mép, không rơi khỏi bàn.
  const edge = scopePowerPlugRestOnBenchWorld(1.3, -0.6, 0, BENCH_Y);
  check(
    'máy sát mép bàn thì phích nghỉ kẹp trong mép bàn (không rơi xuống sàn)',
    Math.abs(edge.x) <= 1.22 && Math.abs(edge.z) <= 0.56,
    `(${edge.x.toFixed(2)}, ${edge.z.toFixed(2)})`,
  );
  check(
    'isScopePowerPlugOnBench: phích trên bàn → true, phích dưới sàn → false',
    isScopePowerPlugOnBench(BENCH_Y + 0.002, BENCH_Y) &&
      !isScopePowerPlugOnBench(SCOPE_POWER_PLUG_FLOOR_Y_M, BENCH_Y),
  );
  // Dây trên bàn: từ ổ AC sau máy tới phích trên bàn ngắn hơn dây 2,6 m.
  const anchor = new THREE.Vector3(0.2, 0.9, 0.1);
  check(
    'dây đủ dài cho phích nằm trên bàn sau máy (đường đi < 2,6 m)',
    polylineLengthM([anchor, rest]) < SCOPE_POWER_CORD_LENGTH_M,
    `đường đi ${polylineLengthM([anchor, rest]).toFixed(2)} m`,
  );
  // Nối dây trong code: vị trí nghỉ ban đầu + kéo phích theo cao độ hiện tại.
  const acoustic = fs.readFileSync(
    path.join(process.cwd(), 'src/phong-lab-3d/phong-lab-am-thanh-3d.ts'),
    'utf-8',
  );
  check(
    'AcousticLab3D đặt phích ban đầu ở vị trí nghỉ TRÊN BÀN sau máy',
    acoustic.includes('scopePowerPlugRestOnBenchWorld(scopeX, scopeZ, yaw, benchSurfaceY)'),
  );
  const viewport = fs.readFileSync(
    path.join(process.cwd(), 'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx'),
    'utf-8',
  );
  check(
    'LabViewport3D kéo phích trên mặt phẳng ở cao độ hiện tại của phích (bàn/sàn)',
    viewport.includes('_acHitWorld.y = activeAcousticDrag.dragPlaneY') &&
      viewport.includes('scopePowerPlugRestOnBenchWorld('),
  );
}

// ------------------------- ĐỒNG BỘ 60 FPS + GIỚI HẠN DÂY + ĐỘ VÕNG TỰ NHIÊN
console.log('ĐỒNG BỘ 60 FPS + GIỚI HẠN VẬT LÍ + CẬP NHẬT BUFFER TẠI CHỖ:');
{
  const BENCH_Y = 0.82;
  const plugPlaneY = BENCH_Y + SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M;
  const anchor = new THREE.Vector3(0, 0.9, -0.14);

  check(
    'MAX_CABLE_LENGTH đúng 1.5 m (150 cm) và kéo tới được ổ âm sàn',
    Math.abs(SCOPE_POWER_MAX_CABLE_LENGTH_M - 1.5) < 1e-9 &&
      anchor.distanceTo(socketWorld) < SCOPE_POWER_MAX_CABLE_LENGTH_M,
    `MAX=${SCOPE_POWER_MAX_CABLE_LENGTH_M} m, tới ổ=${anchor.distanceTo(socketWorld).toFixed(3)} m`,
  );

  // Kéo trong giới hạn → giữ nguyên tọa độ chuột trên mặt bàn
  const insideCursor = new THREE.Vector3(0.45, plugPlaneY, 0.25);
  const clampedInside = clampScopePowerPlugPosition(
    anchor,
    insideCursor,
    SCOPE_POWER_MAX_CABLE_LENGTH_M,
    plugPlaneY,
  );
  check(
    'kéo trong tầm MAX_CABLE_LENGTH → di chuyển tự do đúng tọa độ chuột',
    clampedInside.distanceTo(insideCursor) < 1e-6,
  );

  // Kéo vượt tầm (ví dụ 4 m) → kẹp mượt đúng bán kính MAX_CABLE_LENGTH, không xuyên mặt bàn
  const farCursor = new THREE.Vector3(3.2, BENCH_Y - 0.5, 2.4);
  const clampedOutside = clampScopePowerPlugPosition(
    anchor,
    farCursor,
    SCOPE_POWER_MAX_CABLE_LENGTH_M,
    plugPlaneY,
  );
  check(
    'kéo vượt tầm → kẹp mượt đúng bán kính MAX_CABLE_LENGTH và giữ Y >= mặt bàn',
    Math.abs(anchor.distanceTo(clampedOutside) - SCOPE_POWER_MAX_CABLE_LENGTH_M) < 1e-5 &&
      clampedOutside.y >= plugPlaneY - 1e-9,
    `dist=${anchor.distanceTo(clampedOutside).toFixed(4)} m, y=${clampedOutside.y.toFixed(4)} m`,
  );

  // Đường cong 5 điểm: gắn cứng 2 đầu, độ dài dây ~1.50 m trên mặt bàn, sag về 0 khi căng
  const tailClose = new THREE.Vector3(0.05, BENCH_Y + 0.015, -0.25);
  const ptsClose = buildScopePowerBenchCurvePoints(
    anchor,
    tailClose,
    0,
    -1,
    BENCH_Y,
  );
  const tautEnd = new THREE.Vector3(
    anchor.x + SCOPE_POWER_MAX_CABLE_LENGTH_M,
    anchor.y,
    anchor.z,
  );
  const ptsTaut = buildScopePowerBenchCurvePoints(
    anchor,
    tautEnd,
    0,
    -1,
    BENCH_Y,
  );
  const closeCurveLen = new THREE.CatmullRomCurve3(ptsClose).getLength();
  const tautCurveLen = new THREE.CatmullRomCurve3(ptsTaut).getLength();
  const sagClose = computeScopePowerCableSagFactor(anchor, tailClose);
  const sagTaut = computeScopePowerCableSagFactor(anchor, tautEnd);
  check(
    'đường cong 5 điểm: đầu/cuối khớp tuyệt đối và không xuyên xuống dưới mặt bàn',
    ptsClose.length === 5 &&
      ptsClose[0].distanceTo(anchor) < 1e-9 &&
      ptsClose[4].distanceTo(tailClose) < 1e-9 &&
      ptsClose.every((p) => p.y >= BENCH_Y + SCOPE_POWER_CABLE_RADIUS_M - 1e-9),
  );
  check(
    'dây nguồn trên mặt bàn dài thực tế ~1,5 m (135–165 cm) và duỗi thẳng đúng 1,50 m khi căng',
    closeCurveLen >= 1.35 &&
      closeCurveLen <= 1.65 &&
      Math.abs(tautCurveLen - 1.5) < 1e-4,
    `restLen=${closeCurveLen.toFixed(3)} m, tautLen=${tautCurveLen.toFixed(4)} m`,
  );
  check(
    'độ võng giảm mượt về 0 khi kéo căng tới MAX_CABLE_LENGTH',
    sagClose > 0.5 && sagTaut === 0,
    `sagClose=${sagClose.toFixed(3)}, sagTaut=${sagTaut}`,
  );

  // Kiểm tra cập nhật buffer TubeGeometry tại chỗ (không new/dispose geometry mỗi frame)
  const initialCurve = new THREE.CatmullRomCurve3(ptsClose);
  const tubeGeo = new THREE.TubeGeometry(
    initialCurve,
    SCOPE_POWER_CABLE_TUBULAR_SEGMENTS,
    SCOPE_POWER_CABLE_RADIUS_M,
    SCOPE_POWER_CABLE_RADIAL_SEGMENTS,
    false,
  );
  const tubeMesh = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial());
  const nextTail = new THREE.Vector3(-0.6, BENCH_Y + 0.015, 0.3);
  const nextCurve = new THREE.CatmullRomCurve3(
    buildScopePowerBenchCurvePoints(anchor, nextTail, 0, -1, BENCH_Y),
  );
  updateScopeCableTubeGeometryInPlace(tubeMesh, nextCurve);
  const posAttr = tubeMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const ringVerts = SCOPE_POWER_CABLE_RADIAL_SEGMENTS + 1;
  const startCenter = new THREE.Vector3();
  const endCenter = new THREE.Vector3();
  for (let j = 0; j < SCOPE_POWER_CABLE_RADIAL_SEGMENTS; j++) {
    startCenter.x += posAttr.getX(j);
    startCenter.y += posAttr.getY(j);
    startCenter.z += posAttr.getZ(j);
    const endIdx = SCOPE_POWER_CABLE_TUBULAR_SEGMENTS * ringVerts + j;
    endCenter.x += posAttr.getX(endIdx);
    endCenter.y += posAttr.getY(endIdx);
    endCenter.z += posAttr.getZ(endIdx);
  }
  startCenter.divideScalar(SCOPE_POWER_CABLE_RADIAL_SEGMENTS);
  endCenter.divideScalar(SCOPE_POWER_CABLE_RADIAL_SEGMENTS);
  check(
    'updateScopeCableTubeGeometryInPlace giữ nguyên BufferGeometry, gắn khít 2 đầu không hở',
    tubeMesh.geometry === tubeGeo &&
      startCenter.distanceTo(anchor) < 1e-3 &&
      endCenter.distanceTo(nextTail) < 1e-3 &&
      Number.isFinite(posAttr.getX(0)),
    `startErr=${startCenter.distanceTo(anchor).toFixed(5)}, endErr=${endCenter.distanceTo(nextTail).toFixed(5)}`,
  );

  // Kiểm tra code sync trong LabViewport3D (OrbitControls lock/unlock + syncScopePowerCableNow)
  const viewportSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx'),
    'utf-8',
  );
  check(
    'LabViewport3D cập nhật đồng bộ phích + dây ngay trong pointermove và khóa/mở OrbitControls',
    viewportSrc.includes('syncScopePowerCableNow(') &&
      viewportSrc.includes('clampScopePowerPlugPosition(') &&
      viewportSrc.includes('orbit.enabled = false') &&
      viewportSrc.includes('orbit.enabled = true') &&
      SCOPE_POWER_PLUG_TAIL_LOCAL.z > 0.05,
  );
}

console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  console.log(`${failures} kiểm tra THẤT BẠI.`);
  process.exit(1);
}
