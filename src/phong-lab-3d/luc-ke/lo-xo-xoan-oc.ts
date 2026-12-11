import * as THREE from 'three';

/**
 * High-performance procedural 3D helical spring mesh.
 * Pre-allocates typed buffers once and updates vertex positions/normals in-place
 * with zero per-frame allocations for locked 60 FPS interaction.
 */
export class HelicalSpring {
  public readonly geometry: THREE.BufferGeometry;
  public readonly mesh: THREE.Mesh;

  private readonly coils: number;
  private readonly helixRadius: number;
  private readonly wireRadius: number;
  private readonly tubularSegments: number;
  private readonly radialSegments: number;
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly normAttr: THREE.BufferAttribute;
  private lastTopY = Number.NaN;
  private lastBottomY = Number.NaN;

  constructor(
    coils: number,
    helixRadius: number,
    wireRadius: number,
    material: THREE.Material,
    tubularSegmentsPerCoil = 10,
    radialSegments = 8,
  ) {
    this.coils = coils;
    this.helixRadius = helixRadius;
    this.wireRadius = wireRadius;
    this.tubularSegments = Math.max(40, coils * tubularSegmentsPerCoil);
    this.radialSegments = radialSegments;

    const ringCount = this.tubularSegments + 1;
    const radialVerts = this.radialSegments + 1;
    const totalVerts = ringCount * radialVerts;

    this.positions = new Float32Array(totalVerts * 3);
    this.normals = new Float32Array(totalVerts * 3);

    const indices: number[] = [];
    for (let i = 0; i < this.tubularSegments; i++) {
      for (let j = 0; j < this.radialSegments; j++) {
        const a = i * radialVerts + j;
        const b = (i + 1) * radialVerts + j;
        const c = (i + 1) * radialVerts + (j + 1);
        const d = i * radialVerts + (j + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.normAttr = new THREE.BufferAttribute(this.normals, 3);
    this.normAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('normal', this.normAttr);
    this.geometry.setIndex(indices);

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
  }

  /**
   * Updates helical spring vertex positions & normals in-place between topY and bottomY.
   * Zero object allocations inside this method.
   */
  public update(topY: number, bottomY: number): void {
    if (
      Math.abs(topY - this.lastTopY) < 1e-5 &&
      Math.abs(bottomY - this.lastBottomY) < 1e-5
    ) {
      return;
    }
    this.lastTopY = topY;
    this.lastBottomY = bottomY;

    const totalLen = bottomY - topY;
    const totalAngle = this.coils * Math.PI * 2;
    const R = this.helixRadius;
    const r = this.wireRadius;
    const segs = this.tubularSegments;
    const radSegs = this.radialSegments;
    const radialVerts = radSegs + 1;
    const positions = this.positions;
    const normals = this.normals;

    const endBlend = 0.04;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const theta = t * totalAngle;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let radScale = 1.0;
      if (t < endBlend) {
        radScale = t / endBlend;
      } else if (t > 1 - endBlend) {
        radScale = (1 - t) / endBlend;
      }

      const curR = R * radScale;
      const cx = curR * cosT;
      const cy = topY + t * totalLen;
      const cz = curR * sinT;

      const tx = -curR * totalAngle * sinT;
      const ty = totalLen;
      const tz = curR * totalAngle * cosT;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      const tux = tx / tLen;
      const tuy = ty / tLen;
      const tuz = tz / tLen;

      let nx = radScale > 0.01 ? cosT : 1;
      const ny = 0;
      let nz = radScale > 0.01 ? sinT : 0;

      const dotNT = nx * tux + ny * tuy + nz * tuz;
      nx -= dotNT * tux;
      let nyOrth = ny - dotNT * tuy;
      nz -= dotNT * tuz;

      const nLen = Math.hypot(nx, nyOrth, nz) || 1;
      nx /= nLen;
      nyOrth /= nLen;
      nz /= nLen;

      const bx = tuy * nz - tuz * nyOrth;
      const by = tuz * nx - tux * nz;
      const bz = tux * nyOrth - tuy * nx;

      const ringOffset = i * radialVerts;
      for (let j = 0; j <= radSegs; j++) {
        const phi = (j / radSegs) * Math.PI * 2;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);

        const vnx = cosP * nx + sinP * bx;
        const vny = cosP * nyOrth + sinP * by;
        const vnz = cosP * nz + sinP * bz;

        const idx3 = (ringOffset + j) * 3;
        positions[idx3] = cx + r * vnx;
        positions[idx3 + 1] = cy + r * vny;
        positions[idx3 + 2] = cz + r * vnz;

        normals[idx3] = vnx;
        normals[idx3 + 1] = vny;
        normals[idx3 + 2] = vnz;
      }
    }

    this.posAttr.needsUpdate = true;
    this.normAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
  }
}
