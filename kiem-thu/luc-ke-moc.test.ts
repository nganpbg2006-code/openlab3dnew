/**
 * Unit test logic cho tính năng móc lực kế STB (dynamometerHook.ts).
 * Chạy bằng: npx tsx kiem-thu/luc-ke-moc.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 */
import * as THREE from 'three';
import {
  computeHookedWeightTargetPos,
  computeHookedWeightTargetY,
  DYNAMOMETER_GRAVITY_MPS2,
  DYNAMOMETER_HOOK_INTERLOCK_M,
  evaluateDynamometerHookLoad,
  getDynamometerMaxForceNByArchetype,
  roundToLeastCount,
  weightForceN,
  weightGramForce,
} from '../src/phong-lab-3d/luc-ke/moc';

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

function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

console.log('Móc lực kế STB — kiểm tra logic (g = 9,81 m/s²):');

// 1. Trọng lượng P = m·g
console.log('\n1) weightForceN:');
check('50 g → 0,4905 N', approx(weightForceN(50), 0.4905), `got ${weightForceN(50)}`);
check('100 g → 0,981 N', approx(weightForceN(100), 0.981), `got ${weightForceN(100)}`);
check('500 g → 4,905 N', approx(weightForceN(500), 4.905), `got ${weightForceN(500)}`);
check('510 g → 5,0031 N', approx(weightForceN(510), 5.0031), `got ${weightForceN(510)}`);
check('0 g → 0 N', weightForceN(0) === 0);
check('khối lượng âm → 0 N', weightForceN(-10) === 0);
check('g dùng trong app là 9,81', DYNAMOMETER_GRAVITY_MPS2 === 9.81);

// 2. Gam lực
console.log('\n2) weightGramForce:');
check('100 g → 100 gam lực', weightGramForce(100) === 100);
check('50 g → 50 gam lực', weightGramForce(50) === 50);

// 3. Làm tròn về ĐCNN
console.log('\n3) roundToLeastCount:');
check('0,4905 N về ĐCNN 0,1 → 0,5 N', approx(roundToLeastCount(0.4905, 0.1), 0.5), `got ${roundToLeastCount(0.4905, 0.1)}`);
check('0,981 N về ĐCNN 0,1 → 1,0 N', approx(roundToLeastCount(0.981, 0.1), 1.0), `got ${roundToLeastCount(0.981, 0.1)}`);
check('0,981 N về ĐCNN 0,02 → 0,98 N', approx(roundToLeastCount(0.981, 0.02), 0.98), `got ${roundToLeastCount(0.981, 0.02)}`);
check('1,25 N về ĐCNN 0,05 → 1,25 N', approx(roundToLeastCount(1.25, 0.05), 1.25), `got ${roundToLeastCount(1.25, 0.05)}`);

// 4. GHĐ theo archetype
console.log('\n4) getDynamometerMaxForceNByArchetype:');
check('stb-1n → 1 N', getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-1n') === 1.0);
check('stb-2-5n → 2,5 N', getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-2-5n') === 2.5);
check('stb-5n → 5 N', getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-5n') === 5.0);
check('archetype lạ → null', getDynamometerMaxForceNByArchetype('spring-dynamometer') === null);

// 5. Đánh giá móc được / quá giới hạn
console.log('\n5) evaluateDynamometerHookLoad:');
const t1 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [], candidateMassG: 100 });
check('5N + quả Pascal 100 g → móc được, P = 0,98 N', t1.allowed && approx(t1.totalForceN, 0.981), t1.message);
const t2 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [400], candidateMassG: 100 });
check('5N đang treo 400 g + thêm 100 g → móc được (P = 4,91 N)', t2.allowed && approx(t2.totalForceN, 4.905), t2.message);
const t3 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [400], candidateMassG: 150 });
check('5N đang treo 400 g + thêm 150 g → KHÔNG móc được (P = 5,40 N)', !t3.allowed && approx(t3.overByN, 0.3955, 1e-4), t3.message);
check('thông báo quá giới hạn đúng câu chữ yêu cầu', t3.message.includes('Vật quá nặng, vượt quá giới hạn đo 5 N của lực kế'), t3.message);
const t4 = evaluateDynamometerHookLoad({ maxForceN: 1, existingMassesG: [], candidateMassG: 100 });
check('1N + 100 g → móc được (0,98 N, sát giới hạn)', t4.allowed && approx(t4.totalForceN, 0.981), t4.message);
const t5 = evaluateDynamometerHookLoad({ maxForceN: 1, existingMassesG: [], candidateMassG: 127.5 });
check('1N + hộp đồng thau 127,5 g → KHÔNG móc được (1,25 N)', !t5.allowed, t5.message);
const t6 = evaluateDynamometerHookLoad({ maxForceN: 2.5, existingMassesG: [], candidateMassG: 148 });
check('2,5N + ống trụ rỗng 148 g → móc được (1,45 N)', t6.allowed && approx(t6.totalForceN, 1.45188, 1e-5), t6.message);
const t7 = evaluateDynamometerHookLoad({ maxForceN: 2.5, existingMassesG: [], candidateMassG: 260 });
check('2,5N + 260 g → KHÔNG móc được (2,55 N)', !t7.allowed, t7.message);
const t8 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [], candidateMassG: 520 });
check('5N + 520 g → KHÔNG móc được (5,10 N)', !t8.allowed && approx(t8.overByN, 0.1012, 1e-4), t8.message);
const t9 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [], candidateMassG: 700 });
check('5N + xe mô hình 700 g → KHÔNG móc được (6,87 N)', !t9.allowed && approx(t9.totalForceN, 6.867, 1e-3), t9.message);
const t10 = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [], candidateMassG: 50 });
check('5N + quả cân 50 g → móc được, P = 0,49 N', t10.allowed && approx(t10.totalForceN, 0.4905), t10.message);

// 6. Vị trí treo chồng dưới móc
console.log('\n6) computeHookedWeightTargetY / Pos:');
check(
  '1 vật cao 34 mm dưới móc y=1,0 → y = 0,970',
  approx(computeHookedWeightTargetY(1.0, [0.034], 0), 0.97),
  `got ${computeHookedWeightTargetY(1.0, [0.034], 0)}`,
);
check(
  'vật thứ 2 (32 mm) treo dưới vật 1 → y = 0,942',
  approx(computeHookedWeightTargetY(1.0, [0.034, 0.032], 1), 0.942),
  `got ${computeHookedWeightTargetY(1.0, [0.034, 0.032], 1)}`,
);
check(
  'vật thứ 3 (50 mm) → y = 0,896',
  approx(computeHookedWeightTargetY(1.0, [0.034, 0.032, 0.05], 2), 0.896),
  `got ${computeHookedWeightTargetY(1.0, [0.034, 0.032, 0.05], 2)}`,
);
const hookTip = new THREE.Vector3(0.2, 1.0, -0.1);
const target = computeHookedWeightTargetPos(hookTip, [0.034], 0, new THREE.Vector3());
check(
  'vị trí treo thẳng dưới móc (cùng X/Z)',
  approx(target.x, 0.2) && approx(target.z, -0.1) && approx(target.y, 0.97),
  `got (${target.x}, ${target.y}, ${target.z})`,
);
check(
  'hằng số chồng lấn khuyên-móc là 4 mm',
  DYNAMOMETER_HOOK_INTERLOCK_M === 0.004,
);

// 7. Kịch bản người dùng: lực kế 5N + quả nặng Pascal 100 g
console.log('\n7) Kịch bản mẫu (5N + Pascal 100 g):');
const scenario = evaluateDynamometerHookLoad({ maxForceN: 5, existingMassesG: [], candidateMassG: 100 });
const scaleReading = roundToLeastCount(scenario.totalForceN, 0.1);
check('móc được, F tính = 0,98 N', scenario.allowed && approx(scenario.totalForceN, 0.981));
check('số đọc trên thang (ĐCNN 0,1 N) = 1,0 N', approx(scaleReading, 1.0), `got ${scaleReading}`);
check('lò xo giãn 19,6% hành trình (0,98/5)', approx(scenario.totalForceN / 5, 0.1962, 1e-4));

console.log(`\nKết quả: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  console.error(`THẤT BẠI: ${failures} kiểm tra không đạt.`);
  process.exit(1);
} else {
  console.log('Tất cả kiểm tra logic móc lực kế đều đạt.');
}
