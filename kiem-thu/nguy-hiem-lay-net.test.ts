/**
 * Unit test logic cho cảnh báo vỡ kính laser (focusDanger + simulateOpticsWorld).
 * Chạy bằng: npx tsx kiem-thu/nguy-hiem-lay-net.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * Đi qua ĐÚNG pipeline thật của app:
 *   vị trí mét trên bàn → / LASER_OPTICS_WORLD_SCALE (0,0155)
 *   → simulateOpticsWorld → focusDanger
 * giống hệt cách stepLaserOpticsWorld (LaserOptics3D.ts) dựng
 * WorldLaserSource / WorldOpticElement (angle = -rotation.y).
 *
 * 1 đơn vị raytracer = 0,0155 m = 1,55 cm.
 * Đầu vòi phát ở local +X, cách tâm đèn LASER_NOZZLE_TIP_X = 3,85 đơn vị.
 * Thấu kính hội tụ: mặt kính rộng ±LENS_HALF_H = ±4,4 đơn vị quanh tâm.
 */
import { simulateOpticsWorld } from '../src/phong-lab-3d/laser/truy-vet-tia';
import { LASER_OPTICS_WORLD_SCALE } from '../src/phong-lab-3d/quang-hoc-laser-3d';
import type {
  WorldLaserSource,
  WorldOpticElement,
} from '../src/phong-lab-3d/laser/kieu-du-lieu';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** Dựng nguồn laser đúng như stepLaserOpticsWorld: mét → đơn vị, angle = -rotY. */
function laserAt(
  xM: number,
  zM: number,
  rotYRad: number,
  beams: [boolean, boolean, boolean],
): WorldLaserSource {
  return {
    id: 'laser-1',
    x: xM / LASER_OPTICS_WORLD_SCALE,
    z: zM / LASER_OPTICS_WORLD_SCALE,
    angle: -rotYRad,
    beams,
  };
}

/** Dựng thấu kính đúng như stepLaserOpticsWorld. */
function opticAt(
  id: string,
  type: WorldOpticElement['type'],
  xM: number,
  zM: number,
  rotYRad: number,
): WorldOpticElement {
  return {
    id,
    type,
    x: xM / LASER_OPTICS_WORLD_SCALE,
    z: zM / LASER_OPTICS_WORLD_SCALE,
    angle: -rotYRad,
    ior: 1.5,
    showAnnotations: false,
    whiteDispersion: false,
  };
}

/** Chuyển khoảng cách cm sang mét trên bàn (để đặt vật theo mét như trong app). */
const cm = (v: number): number => v / 100;

const BOUNDS = { halfW: 1.17 / LASER_OPTICS_WORLD_SCALE, halfD: 0.36 / LASER_OPTICS_WORLD_SCALE };

function dangerFor(lasers: WorldLaserSource[], optics: WorldOpticElement[]) {
  return simulateOpticsWorld(lasers, optics, BOUNDS).focusDanger;
}

console.log('Cảnh báo vỡ kính laser — đi qua pipeline thật (mét → /0,0155 → simulateOpticsWorld):');
console.log(`  (1 đơn vị = ${LASER_OPTICS_WORLD_SCALE * 100} cm; đầu vòi cách tâm đèn 3,85 đơn vị ≈ 6,0 cm)`);

// Đèn laser đặt tại gốc bàn, tia chiếu dọc +X (rotY = 0), chỉ bật tia giữa.
const laserMid: WorldLaserSource = laserAt(0, 0, 0, [false, true, false]);
const laserOff: WorldLaserSource = laserAt(0, 0, 0, [false, false, false]);
const laserBeam1: WorldLaserSource = laserAt(0, 0, 0, [true, false, false]);

console.log('\n1) Trường hợp cơ bản — thấu kính hội tụ ngay trước cửa phát, trên trục tia:');
{
  // Tâm thấu kính cách đầu vòi 2,5 cm dọc trục tia (x = 6,0 + 2,5 cm).
  const lens = opticAt('lens-1', 'converging', cm(6.0 + 2.5), 0, 0);
  const d = dangerFor([laserMid], [lens]);
  check('tia giữa ON, kính cách cửa phát 2,5 cm → cảnh báo', d !== null, d ? `kind=${d.kind}` : 'null');
  check('loại cảnh báo là near-laser', d?.kind === 'near-laser', d ? `kind=${d.kind}` : 'null');
}
{
  // Từng tia riêng lẻ đều phải kích hoạt cảnh báo khi kính sát đèn.
  const lens = opticAt('lens-1', 'converging', cm(6.0 + 2.5), 0, 0);
  const d = dangerFor([laserBeam1], [lens]);
  check('chỉ bật tia 1, kính cách cửa phát 2,5 cm → cảnh báo', d !== null, 'null');
}
{
  // Đèn tắt thì không cảnh báo dù kính dí sát.
  const lens = opticAt('lens-1', 'converging', cm(6.0 + 2.5), 0, 0);
  const d = dangerFor([laserOff], [lens]);
  check('đèn tắt, kính sát đèn → không cảnh báo', d === null, d ? `kind=${d.kind}` : 'ok');
}

console.log('\n2) LỖI 3 — thấu kính dí sát góc trước-bên của đèn, xoay chéo, tia xuyên qua mặt kính:');
{
  // Hình học thật khi kéo kính sát đèn từ phía bên: tâm kính ở (x ≈ 3,1 cm,
  // z ≈ 4,7 cm) so với tâm đèn, xoay 45° (rotY = -45° → angle = +45°).
  // Tâm kính lùi sau mặt phẳng cửa phát 1,85 đơn vị (≈ 2,9 cm) nhưng mặt
  // kính (rộng ±4,4 đơn vị, chéo 45°) vẫn cắt đường tia giữa tại x ≈ 7,8 cm
  // — tức tia đỏ đi xuyên qua kính ngay trước cửa phát. Phải cảnh báo.
  const lens = opticAt('lens-1', 'converging', cm(3.1), cm(4.7), -Math.PI / 4);
  const d = dangerFor([laserMid], [lens]);
  check(
    'kính xoay 45° dí sát góc đèn, tia xuyên qua mặt kính → cảnh báo',
    d !== null,
    d ? `kind=${d.kind} d=${d.distanceCm.toFixed(2)}` : 'null (ĐÂY LÀ LỖI 3)',
  );
}
{
  // Biến thể: tâm kính lùi sau mặt phẳng cửa phát 1,2 đơn vị, kính xoay 30°.
  const lens = opticAt('lens-1', 'converging', cm(4.1), cm(4.0), -Math.PI / 6);
  const d = dangerFor([laserMid], [lens]);
  check(
    'kính xoay 30°, tâm lùi sau cửa phát ~1,2 đơn vị, tia xuyên kính → cảnh báo',
    d !== null,
    d ? `kind=${d.kind} d=${d.distanceCm.toFixed(2)}` : 'null (ĐÂY LÀ LỖI 3)',
  );
}
{
  // Thấu kính phân kì dí sát đèn cũng phải cảnh báo (trường hợp B áp dụng
  // cho mọi loại thấu kính, không chỉ hội tụ).
  const lens = opticAt('lens-1', 'diverging', cm(6.0 + 2.5), 0, 0);
  const d = dangerFor([laserMid], [lens]);
  check('thấu kính phân kì sát đèn → cảnh báo', d !== null, 'null');
}

console.log('\n3) Không được cảnh báo sai — kính ở sau lưng đèn / xa đèn:');
{
  // Kính đặt sau lưng đèn (tâm lùi sau cửa phát ~8 đơn vị), mặt kính
  // không chạm tới đường tia → không cảnh báo.
  const lens = opticAt('lens-1', 'converging', cm(-6.0), 0, 0);
  const d = dangerFor([laserMid], [lens]);
  check('kính sau lưng đèn → không cảnh báo', d === null, d ? `kind=${d.kind}` : 'ok');
}
{
  // Kính đặt lệch bên hông đèn, mặt kính không cắt đường tia, tâm cách
  // đầu vòi > 4 đơn vị → không cảnh báo.
  const lens = opticAt('lens-1', 'converging', cm(0), cm(10.0), 0);
  const d = dangerFor([laserMid], [lens]);
  check('kính bên hông đèn, xa đầu vòi → không cảnh báo', d === null, d ? `kind=${d.kind}` : 'ok');
}
{
  // Kính trên trục tia nhưng cách cửa phát 10 cm (> ngưỡng 4 đơn vị ≈ 6,2 cm),
  // không có thấu kính thứ hai ở tiêu điểm → không cảnh báo.
  const lens = opticAt('lens-1', 'converging', cm(6.0 + 10.0), 0, 0);
  const d = dangerFor([laserMid], [lens]);
  check('kính cách cửa phát 10 cm, một mình → không cảnh báo', d === null, d ? `kind=${d.kind}` : 'ok');
}

console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  console.log(`THẤT BẠI: ${failures} kiểm tra.`);
  process.exit(1);
} else {
  console.log('Tất cả kiểm tra đạt.');
}
