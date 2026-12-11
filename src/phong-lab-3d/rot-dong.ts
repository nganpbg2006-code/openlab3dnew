/**
 * Đặt đoạn tia rót (pour stream) — đợt làm lại hiệu ứng rót 2026-12-04,
 * việc 6 (Tran: hiệu ứng rót "như tách vậy", không giống rót thật).
 *
 * CylinderGeometry của tia: đầu mỏng (+Y, radiusTop) / đầu dày (-Y,
 * radiusBottom). Chất lỏng thật DÀY ở miệng bình và MỎNG DẦN khi rơi
 * (tăng tốc theo trọng lực), nên +Y phải hướng XUỐNG DƯỚI (từ miệng tới
 * mặt chất lỏng đích). Dùng quaternion nên tia cong đúng cả khi miệng và
 * đích lệch nhau theo trục Z — cách cũ (rotation.z) chỉ xử lý lệch X và
 * đặt ngược chiều dày/mỏng, lại chỉ đặt đoạn trên ở đường rót nghiêng
 * (đoạn dưới nằm trơ ở gốc tọa độ thành cây gậy đứng giữa bàn).
 */
import * as THREE from 'three';

const _pourSegDir = new THREE.Vector3();
const _pourSegUp = new THREE.Vector3(0, 1, 0);
const _pourSegQuat = new THREE.Quaternion();
const _pourSegMid = new THREE.Vector3();

/**
 * Đặt một đoạn tia rót (hình trụ cao 0,14 m gốc) nối 2 điểm 3D: vị trí =
 * điểm giữa, hướng +Y = hướng rơi (from → to), tỉ lệ dọc = độ dài / 0,14,
 * tỉ lệ ngang = radialScale (tia mỏng dần về phía dưới: đoạn dưới dùng
 * radialScale nhỏ hơn đoạn trên).
 */
export function placePourStreamSegment(
  mesh: THREE.Mesh,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radialScale: number,
): void {
  const len = Math.max(0.01, from.distanceTo(to));
  _pourSegMid.copy(from).add(to).multiplyScalar(0.5);
  mesh.position.copy(_pourSegMid);
  _pourSegDir.copy(to).sub(from).normalize();
  _pourSegQuat.setFromUnitVectors(_pourSegUp, _pourSegDir);
  mesh.quaternion.copy(_pourSegQuat);
  mesh.scale.set(radialScale, len / 0.14, radialScale);
}
