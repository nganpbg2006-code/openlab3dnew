/**
 * OPENLAB 3D — 3D SPATIAL CAUSAL SYNAPSE BEAMS (ZERO-GC, LOW-RAM)
 *
 * Dựng các đường liên kết nhân quả 3D phân màu theo chiều dòng chảy & phân môn:
 * - Luồng nhận vào đĩa cân / cơ học - lưu chất đầu vào: Tím neon (#a855f7) + lõi tím sáng
 * - Điện học & Cảm ứng điện từ: Vàng hổ phách (#facc15)
 * - Nhiệt học: Cam sáng (#fb923c)
 * - Quang học: Tím hồng (#e879f9)
 * - Lưu chất chiều ra: Xanh cyan (#38bdf8)
 * - Tác động ra mặc định (Axon): Xanh dương neon (#00bceb) / Cơ học xanh ngọc (#34d399)
 *
 * Tối ưu 60 FPS & RAM thấp:
 * - Dùng chung hình học đệm (__sharedCache) cho hạt photon, vòng halo trọng tâm và vòng halo đích.
 * - Ống dẫn 3D mảnh nhẹ (20 đốt × 6 cạnh) + lõi sáng trung tâm + 4 hạt photon nối đuôi Zero-GC.
 * - Giải phóng sạch tài nguyên GPU ngay lập tức khi đóng chế độ mạng nhân quả.
 */

import * as THREE from 'three';
import {
  resolveFocalEdgeFlow,
  type CausalEgoGraph,
  type CausalNeighborLink,
} from '../nghiep-vu/do-thi-nhan-qua-no-ron';

const _photonPosScratch = new THREE.Vector3();
const _srcTopScratch = new THREE.Vector3();
const _tgtTopScratch = new THREE.Vector3();
const _midArcScratch = new THREE.Vector3();

let sharedPhotonGeometry: THREE.SphereGeometry | null = null;
let sharedFocalHaloGeometry: THREE.RingGeometry | null = null;
let sharedTargetHaloGeometry: THREE.RingGeometry | null = null;

function getSharedPhotonGeometry(): THREE.SphereGeometry {
  if (!sharedPhotonGeometry) {
    sharedPhotonGeometry = new THREE.SphereGeometry(0.0085, 8, 8);
    sharedPhotonGeometry.userData.__sharedCache = true;
  }
  return sharedPhotonGeometry;
}

function getSharedFocalHaloGeometry(): THREE.RingGeometry {
  if (!sharedFocalHaloGeometry) {
    sharedFocalHaloGeometry = new THREE.RingGeometry(0.072, 0.094, 32);
    sharedFocalHaloGeometry.rotateX(-Math.PI / 2);
    sharedFocalHaloGeometry.userData.__sharedCache = true;
  }
  return sharedFocalHaloGeometry;
}

function getSharedTargetHaloGeometry(): THREE.RingGeometry {
  if (!sharedTargetHaloGeometry) {
    sharedTargetHaloGeometry = new THREE.RingGeometry(0.048, 0.068, 32);
    sharedTargetHaloGeometry.rotateX(-Math.PI / 2);
    sharedTargetHaloGeometry.userData.__sharedCache = true;
  }
  return sharedTargetHaloGeometry;
}

export interface SpatialBeamPalette {
  neonColor: number;
  coreColor: number;
  photonColor: number;
  isPurpleStream: boolean;
}

/**
 * Xác định bảng màu Neon 3D theo đúng quy luật dòng chảy hạt:
 * - Thiết bị trọng tâm ĐO ĐƯỢC / TÁC ĐỘNG RA cái khác -> Tím (#a855f7), chạy RA (focal -> neighbor).
 * - Thiết bị trọng tâm PHỤ THUỘC cái khác -> Xanh (#0ea5e9), chạy VÀO (neighbor -> focal).
 */
export function resolveSpatialBeamPalette(
  link: CausalNeighborLink,
  focalNodeIdOrAssetId: string,
): SpatialBeamPalette {
  const flow = resolveFocalEdgeFlow(link.primaryEdge, focalNodeIdOrAssetId);
  const isMeasureOut =
    link.direction === 'effect' ||
    (link.direction !== 'cause' && flow.role === 'measure_out');

  if (isMeasureOut) {
    return {
      neonColor: 0xa855f7,
      coreColor: 0xf5d0fe,
      photonColor: 0xc084fc,
      isPurpleStream: true,
    };
  }
  return {
    neonColor: 0x0ea5e9,
    coreColor: 0xe0f2fe,
    photonColor: 0x38bdf8,
    isPurpleStream: false,
  };
}

export interface BuildSpatialBeamsOptions {
  targetGroup: THREE.Group;
  egoGraph: CausalEgoGraph;
  instanceObjects: ReadonlyMap<string, THREE.Group>;
  benchSurfaceY: number;
  maxBeams?: number;
}

/**
 * Dựng lại các tia liên kết nhân quả 3D phân màu dòng chảy & vòng halo đích trong không gian mô phỏng.
 * Trả về số lượng tia 3D đã nối giữa các thiết bị đang có mặt trên bàn.
 */
export function rebuildSpatialCausalBeams3D(options: BuildSpatialBeamsOptions): number {
  const { targetGroup, egoGraph, instanceObjects, benchSurfaceY, maxBeams = 10 } = options;

  // Dọn sạch tia cũ (giữ nguyên hình học có cờ __sharedCache)
  while (targetGroup.children.length > 0) {
    const child = targetGroup.children[0];
    targetGroup.remove(child);
    child.traverse((node) => {
      const meshLike = node as THREE.Object3D & {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if (
        meshLike.geometry &&
        (meshLike.geometry.userData as Record<string, unknown> | undefined)?.__sharedCache !== true
      ) {
        meshLike.geometry.dispose();
      }
      if (meshLike.material) {
        const mats = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
        for (let i = 0; i < mats.length; i++) {
          mats[i]?.dispose();
        }
      }
    });
  }

  if (!egoGraph.focalBenchInstanceId) return 0;
  const focalObj = instanceObjects.get(egoGraph.focalBenchInstanceId);
  if (!focalObj || !focalObj.visible) return 0;

  const focalH = Number(focalObj.userData.bboxHeight) || 0.14;
  _srcTopScratch.set(
    focalObj.position.x,
    Math.max(benchSurfaceY + 0.08, focalObj.position.y + focalH * 0.72),
    focalObj.position.z,
  );

  // Vòng hào quang chủ đạo dưới chân thiết bị trọng tâm
  const focalHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const focalHaloMesh = new THREE.Mesh(getSharedFocalHaloGeometry(), focalHaloMat);
  focalHaloMesh.name = 'neural_focal_halo';
  focalHaloMesh.position.set(focalObj.position.x, benchSurfaceY + 0.005, focalObj.position.z);
  focalHaloMesh.renderOrder = 5;
  focalHaloMesh.userData = { pulsePhase: 0 };
  targetGroup.add(focalHaloMesh);

  let beamCount = 0;
  const photonGeo = getSharedPhotonGeometry();
  const targetHaloGeo = getSharedTargetHaloGeometry();
  const focalNodeId = egoGraph.focalNode.id;

  for (let i = 0; i < egoGraph.allLinks.length && beamCount < maxBeams; i++) {
    const link = egoGraph.allLinks[i];
    if (!link.isOnBench || !link.benchInstanceId) continue;
    const neighborObj = instanceObjects.get(link.benchInstanceId);
    if (!neighborObj || !neighborObj.visible || neighborObj === focalObj) continue;

    const neighborH = Number(neighborObj.userData.bboxHeight) || 0.14;
    _tgtTopScratch.set(
      neighborObj.position.x,
      Math.max(benchSurfaceY + 0.08, neighborObj.position.y + neighborH * 0.72),
      neighborObj.position.z,
    );

    const dist = _srcTopScratch.distanceTo(_tgtTopScratch);
    const arcLift = Math.min(0.42, Math.max(0.14, dist * 0.34));
    _midArcScratch
      .addVectors(_srcTopScratch, _tgtTopScratch)
      .multiplyScalar(0.5);
    _midArcScratch.y += arcLift;

    const palette = resolveSpatialBeamPalette(link, focalNodeId);
    // Quy luật chiều chạy: đo được/tác động ra (Tím) chạy RA (focal -> neighbor); phụ thuộc (Xanh) chạy VÀO (neighbor -> focal)
    const startPt = palette.isPurpleStream ? _srcTopScratch.clone() : _tgtTopScratch.clone();
    const endPt = palette.isPurpleStream ? _tgtTopScratch.clone() : _srcTopScratch.clone();
    const curve = new THREE.QuadraticBezierCurve3(startPt, _midArcScratch.clone(), endPt);

    // 1. Ống dẫn 3D phát sáng mảnh nhẹ (20 đốt × 6 cạnh -> rõ sắc nét ở mọi góc cam, chi phí GPU cực thấp)
    const tubeGeo = new THREE.TubeGeometry(
      curve,
      20,
      palette.isPurpleStream ? 0.0023 : 0.0018,
      6,
      false,
    );
    const tubeMat = new THREE.MeshBasicMaterial({
      color: palette.neonColor,
      transparent: true,
      opacity: palette.isPurpleStream ? 0.86 : 0.74,
      depthWrite: false,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tubeMesh.name = 'neural_synapse_beams';
    tubeMesh.renderOrder = 6;
    tubeMesh.userData = { beamColorHex: palette.neonColor, synapseType: link.primaryEdge.type };
    targetGroup.add(tubeMesh);

    // 2. Lõi sáng trung tâm mảnh tăng độ sắc nét trên nền phòng lab sáng/tối
    const corePoints = curve.getPoints(20);
    const coreGeo = new THREE.BufferGeometry().setFromPoints(corePoints);
    const coreMat = new THREE.LineBasicMaterial({
      color: palette.coreColor,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const coreLine = new THREE.Line(coreGeo, coreMat);
    coreLine.name = 'neural_synapse_core';
    coreLine.renderOrder = 7;
    targetGroup.add(coreLine);

    // 3. Chuỗi 4 hạt photon nối đuôi chạy liên tục theo đúng chiều dòng chảy (Zero-GC)
    const beadsPerBeam = 4;
    const baseSpeed = 0.56 * (link.primaryEdge.signalSpeed || 1);
    for (let b = 0; b < beadsPerBeam; b++) {
      const beadMat = new THREE.MeshBasicMaterial({
        color: palette.photonColor,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const bead = new THREE.Mesh(photonGeo, beadMat);
      bead.name = 'neural_photon_particle';
      bead.renderOrder = 8;
      const initialProgress = (beamCount * 0.12 + b / beadsPerBeam) % 1;
      bead.userData = {
        curve,
        progress: initialProgress,
        speed: baseSpeed,
        bidirectional: link.direction === 'bidirectional',
      };
      curve.getPoint(initialProgress, _photonPosScratch);
      bead.position.copy(_photonPosScratch);
      targetGroup.add(bead);
    }

    // 4. Vòng Halo định vị phát sáng đồng màu ngay dưới chân từng thiết bị đích
    const targetHaloMat = new THREE.MeshBasicMaterial({
      color: palette.neonColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const targetHalo = new THREE.Mesh(targetHaloGeo, targetHaloMat);
    targetHalo.name = 'neural_target_halo';
    targetHalo.position.set(neighborObj.position.x, benchSurfaceY + 0.004, neighborObj.position.z);
    targetHalo.renderOrder = 5;
    targetHalo.userData = {
      pulsePhase: beamCount * 0.85,
      targetInstanceId: link.benchInstanceId,
      haloColorHex: palette.neonColor,
    };
    targetGroup.add(targetHalo);

    beamCount += 1;
  }

  targetGroup.visible = true;
  return beamCount;
}

/**
 * Cập nhật vị trí hạt photon chạy dọc tia 3D & nhịp thở nhẹ của vòng halo (Zero-GC).
 */
export function stepSpatialCausalPhotons(targetGroup: THREE.Group, dtSec: number): void {
  const clampedDt = Math.min(0.05, Math.max(0.001, dtSec));
  for (let i = 0; i < targetGroup.children.length; i++) {
    const ch = targetGroup.children[i];
    if (ch.name === 'neural_photon_particle' && ch.userData?.curve) {
      const curve = ch.userData.curve as THREE.QuadraticBezierCurve3;
      const speed = (ch.userData.speed as number) || 0.56;
      let progress = ((ch.userData.progress as number) || 0) + clampedDt * speed;
      if (progress >= 1) progress -= 1;
      ch.userData.progress = progress;
      const t = ch.userData.bidirectional
        ? 0.5 + 0.48 * Math.sin(progress * Math.PI * 2)
        : progress;
      curve.getPoint(t, _photonPosScratch);
      ch.position.copy(_photonPosScratch);
    } else if (ch.name === 'neural_target_halo' || ch.name === 'neural_focal_halo') {
      const nextPhase = ((ch.userData.pulsePhase as number) || 0) + clampedDt * 2.6;
      ch.userData.pulsePhase = nextPhase;
      const s = 1 + 0.06 * Math.sin(nextPhase);
      ch.scale.set(s, 1, s);
    }
  }
}
