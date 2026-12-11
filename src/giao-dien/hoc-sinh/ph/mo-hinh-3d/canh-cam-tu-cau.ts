import * as THREE from 'three';
import {
  getAl3Mobility,
  getHydrangeaColor,
  SoilAmendmentType,
} from '../du-lieu/khoa-hoc-ph';
import {
  createBenchTexture,
  createBottleLabelTexture,
  createContactShadowTexture,
  createLeafTexture,
  createPetalTexture,
  createSoilCrossSectionTexture,
  createTerracottaTexture,
  DigitalPhScreen,
} from './van';

export interface HydrangeaSceneHandle {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  setTargetPh: (ph: number) => void;
  setCutawayVisible: (visible: boolean) => void;
  triggerAmendment: (type: SoilAmendmentType) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

// Module-scope reusable scratch objects (zero GC in animation loop)
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();
const _currentColor = new THREE.Color();
const _ionColor = new THREE.Color();
const _solubleIonColor = new THREE.Color('#38bdf8');
const _precipIonColor = new THREE.Color('#d6d3d1');
const _tmpVec = new THREE.Vector3();

/**
 * Creates a single sculpted 4-petal hydrangea floret BufferGeometry
 * (4 cupped ovate-diamond petals + raised botanical sepal curvature)
 */
function createFourPetalFloretGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build 4 distinct cupped diamond-ovate sepals rotated by 90 deg around Y
  const petalLocalVerts: [number, number, number, number, number][] = [
    // x, y, z, u, v
    [0.0, 0.004, 0.0, 0.5, 0.05], // 0: base center
    [-0.042, 0.015, 0.048, 0.15, 0.45], // 1: left mid
    [0.0, 0.022, 0.068, 0.5, 0.55], // 2: mid ridge
    [0.042, 0.015, 0.048, 0.85, 0.45], // 3: right mid
    [-0.032, 0.008, 0.098, 0.25, 0.82], // 4: left upper
    [0.032, 0.008, 0.098, 0.75, 0.82], // 5: right upper
    [0.0, 0.003, 0.118, 0.5, 0.98], // 6: rounded tip
  ];

  const petalTris = [
    0, 1, 2,
    0, 2, 3,
    1, 4, 2,
    2, 4, 5,
    2, 5, 3,
    4, 6, 5,
  ];

  for (let p = 0; p < 4; p++) {
    const angle = (p * Math.PI) / 2 + Math.PI / 4;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const baseOffset = p * petalLocalVerts.length;

    for (const [lx, ly, lz, u, v] of petalLocalVerts) {
      const rx = lx * cos - lz * sin;
      const rz = lx * sin + lz * cos;
      positions.push(rx, ly, rz);
      uvs.push(u, v);
    }

    for (const idx of petalTris) {
      indices.push(baseOffset + idx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a natural curved botanical hydrangea leaf geometry with serrated taper
 */
function createHydrangeaLeafGeometry(): THREE.BufferGeometry {
  const rows = 7;
  const cols = 3; // left, midrib, right
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const t = r / rows; // 0 = base petiole, 1 = pointed tip
    const z = t * 0.76;
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.28;
    const archY = Math.sin(t * Math.PI) * 0.09 - t * t * 0.14;

    for (let c = 0; c < cols; c++) {
      const side = c - 1; // -1, 0, 1
      const x = side * widthProfile;
      // Subtle V-fold along midrib
      const foldY = Math.abs(side) * widthProfile * 0.22;
      positions.push(x, archY + foldY, z);
      uvs.push((side + 1) * 0.5, 1 - t);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface IonParticle {
  pathIndex: number;
  progress: number;
  speed: number;
  soilPos: THREE.Vector3;
  phase: number;
  scale: number;
}

interface SprinkleParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export function createHydrangeaScene(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): HydrangeaSceneHandle {
  const group = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Textures ---
  const terracottaTex = track(createTerracottaTexture(maxAnisotropy));
  const soilCrossTex = track(createSoilCrossSectionTexture(maxAnisotropy));
  const leafTex = track(createLeafTexture(maxAnisotropy));
  const petalTex = track(createPetalTexture(maxAnisotropy));
  const benchTex = track(createBenchTexture('#1c2330', '#334155', maxAnisotropy));
  const shadowTex = track(createContactShadowTexture());
  const sulfurLabelTex = track(
    createBottleLabelTexture('PHÈN CHUA', 'Giảm pH (Acid)', '#d97706', maxAnisotropy)
  );
  const limeLabelTex = track(
    createBottleLabelTexture('VÔI BỘT', 'Tăng pH (Kiềm)', '#0d9488', maxAnisotropy)
  );
  const phScreen = track(new DigitalPhScreen(maxAnisotropy));

  // --- Conservatory Benchtop (y = 0) ---
  const benchGeo = track(new THREE.CylinderGeometry(5.6, 5.8, 0.26, 64));
  const benchMat = track(
    new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.62,
      metalness: 0.14,
    })
  );
  const benchMesh = new THREE.Mesh(benchGeo, benchMat);
  benchMesh.position.y = -0.13;
  benchMesh.receiveShadow = true;
  group.add(benchMesh);

  // Subtle metallic rim trim around circular greenhouse table
  const benchRimGeo = track(new THREE.TorusGeometry(5.6, 0.05, 12, 72));
  const benchRimMat = track(
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.65 })
  );
  const benchRim = new THREE.Mesh(benchRimGeo, benchRimMat);
  benchRim.rotation.x = Math.PI / 2;
  benchRim.position.y = -0.02;
  group.add(benchRim);

  // Ground contact shadow beneath pot and jars
  const addContactShadow = (x: number, z: number, radius: number, opacity = 0.45) => {
    const geo = track(new THREE.PlaneGeometry(radius * 2, radius * 2));
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.008, z);
    group.add(mesh);
  };
  addContactShadow(0, 0, 1.55, 0.5);
  addContactShadow(-2.15, 0.48, 0.62, 0.38);
  addContactShadow(2.15, 0.48, 0.62, 0.38);

  // =========================================================================
  // 1. CUTAWAY TERRACOTTA + GLASS OBSERVATION POT (Composite Multi-Part Model)
  // =========================================================================
  const potGroup = new THREE.Group();
  group.add(potGroup);

  const terracottaMat = track(
    new THREE.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  // Terracotta Saucer resting flush on y = 0
  const saucerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.95, 0.0),
    new THREE.Vector2(1.08, 0.08),
    new THREE.Vector2(1.12, 0.16),
    new THREE.Vector2(1.05, 0.16),
    new THREE.Vector2(0.96, 0.06),
    new THREE.Vector2(0.0, 0.06),
  ];
  const saucerGeo = track(new THREE.LatheGeometry(saucerPts, 48));
  const saucerMesh = new THREE.Mesh(saucerGeo, terracottaMat);
  saucerMesh.castShadow = true;
  saucerMesh.receiveShadow = true;
  potGroup.add(saucerMesh);

  // Pot profile points (y from 0.06 to 1.48)
  const potProfile = [
    new THREE.Vector2(0.76, 0.06),
    new THREE.Vector2(0.84, 0.1),
    new THREE.Vector2(1.08, 1.24),
    new THREE.Vector2(1.18, 1.28),
    new THREE.Vector2(1.19, 1.44),
    new THREE.Vector2(1.07, 1.46),
    new THREE.Vector2(1.02, 1.42),
    new THREE.Vector2(0.99, 1.22),
    new THREE.Vector2(0.77, 0.14),
  ];

  // Three.js LatheGeometry phi=0 starts on +X, rotates counter-clockwise towards -Z -> -X -> +Z.
  // Front (+Z) corresponds to phi around 1.5 * Math.PI (wait: x = r*sin(phi), z = r*cos(phi) in LatheGeometry!).
  // Let's verify LatheGeometry convention in Three.js:
  // In Three.js LatheGeometry: x = -r * sin(phi) or x = r * sin(phi), z = r * cos(phi).
  // Specifically: vertex.x = -points[j].x * sin(phi); vertex.z = points[j].x * cos(phi);
  // So phi = 0 is +Z (directly facing the camera)!
  // Opening a front window centered on +Z (from -52 deg to +52 deg):
  const cutHalfAngle = THREE.MathUtils.degToRad(52);
  const potBackGeo = track(
    new THREE.LatheGeometry(
      potProfile,
      48,
      cutHalfAngle,
      Math.PI * 2 - cutHalfAngle * 2
    )
  );
  const potBackMesh = new THREE.Mesh(potBackGeo, terracottaMat);
  potBackMesh.castShadow = true;
  potBackMesh.receiveShadow = true;
  potGroup.add(potBackMesh);

  // Cutaway ceramic wall edge caps (left & right vertical cross-section faces so pot looks thick & solid)
  const makeWallCap = (angle: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(0.76, 0.06);
    shape.lineTo(0.84, 0.1);
    shape.lineTo(1.08, 1.24);
    shape.lineTo(1.18, 1.28);
    shape.lineTo(1.19, 1.44);
    shape.lineTo(1.07, 1.46);
    shape.lineTo(1.02, 1.42);
    shape.lineTo(0.99, 1.22);
    shape.lineTo(0.77, 0.14);
    shape.closePath();

    const geo = track(new THREE.ShapeGeometry(shape));
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: '#a94f30',
        roughness: 0.85,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    // Align planar wall cap along radial ray at `angle` where x = -r*sin(a), z = r*cos(a)
    mesh.rotation.y = -Math.PI / 2 - angle;
    potGroup.add(mesh);
  };
  makeWallCap(cutHalfAngle);
  makeWallCap(-cutHalfAngle);

  // Toggleable Front Terracotta Cover (slides down/fades out when cutaway is active)
  const frontCoverGeo = track(
    new THREE.LatheGeometry(potProfile, 24, -cutHalfAngle, cutHalfAngle * 2)
  );
  const frontCoverMat = track(
    new THREE.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );
  const frontCoverMesh = new THREE.Mesh(frontCoverGeo, frontCoverMat);
  frontCoverMesh.castShadow = false;
  potGroup.add(frontCoverMesh);

  // Curved Borosilicate Glass Observation Window over the cutaway opening
  const glassProfile = [
    new THREE.Vector2(0.81, 0.13),
    new THREE.Vector2(1.04, 1.25),
    new THREE.Vector2(1.06, 1.38),
  ];
  const glassGeo = track(
    new THREE.LatheGeometry(glassProfile, 24, -cutHalfAngle, cutHalfAngle * 2)
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0,
      envMapIntensity: 0.8,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const glassWindow = new THREE.Mesh(glassGeo, glassMat);
  glassWindow.castShadow = false;
  glassWindow.renderOrder = 10;
  potGroup.add(glassWindow);

  // --- Interior Layered Soil Cylinder + Cutaway Soil Face ---
  const soilBackGeo = track(
    new THREE.CylinderGeometry(
      1.0,
      0.76,
      1.2,
      36,
      1,
      false,
      cutHalfAngle,
      Math.PI * 2 - cutHalfAngle * 2
    )
  );
  const soilMat = track(
    new THREE.MeshStandardMaterial({
      map: soilCrossTex,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const soilBody = new THREE.Mesh(soilBackGeo, soilMat);
  soilBody.position.y = 0.73;
  soilBody.receiveShadow = true;
  potGroup.add(soilBody);

  // Flat recessed cross-section soil face facing +Z (slightly recessed behind glass so roots stand out)
  const crossShape = new THREE.Shape();
  crossShape.moveTo(-0.60, 0.13);
  crossShape.lineTo(0.60, 0.13);
  crossShape.lineTo(0.85, 1.33);
  crossShape.lineTo(-0.85, 1.33);
  crossShape.closePath();

  const crossGeo = track(new THREE.ShapeGeometry(crossShape));
  // Normalize UVs of the trapezoid cross-section to 0..1
  const posAttr = crossGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvArr[i * 2] = (x + 0.85) / 1.7;
    uvArr[i * 2 + 1] = (y - 0.13) / 1.2;
  }
  crossGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const crossFace = new THREE.Mesh(crossGeo, soilMat);
  crossFace.position.z = 0.46;
  crossFace.receiveShadow = true;
  potGroup.add(crossFace);

  // Rich organic soil mound on top surface
  const soilTopGeo = track(new THREE.CylinderGeometry(0.99, 1.0, 0.06, 36));
  const soilTopMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3c2618',
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const soilTop = new THREE.Mesh(soilTopGeo, soilTopMat);
  soilTop.position.y = 1.31;
  soilTop.receiveShadow = true;
  potGroup.add(soilTop);

  // =========================================================================
  // 2. 3D ROOT SYSTEM VISIBLE IN CUTAWAY SOIL
  // =========================================================================
  const rootMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d6bc96',
      roughness: 0.82,
      metalness: 0.0,
    })
  );

  // Store root->stem->flower transport curves for Al3+ ion animation!
  const ionPaths: THREE.CatmullRomCurve3[] = [];

  const rootSpecs: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-0.46, 0.25, 0.52),
      new THREE.Vector3(-0.34, 0.56, 0.51),
      new THREE.Vector3(-0.18, 0.96, 0.44),
      new THREE.Vector3(-0.06, 1.32, 0.14),
    ],
    [
      new THREE.Vector3(-0.14, 0.22, 0.54),
      new THREE.Vector3(-0.08, 0.62, 0.52),
      new THREE.Vector3(-0.04, 1.02, 0.42),
      new THREE.Vector3(0.0, 1.34, 0.12),
    ],
    [
      new THREE.Vector3(0.24, 0.24, 0.53),
      new THREE.Vector3(0.18, 0.58, 0.51),
      new THREE.Vector3(0.1, 0.98, 0.42),
      new THREE.Vector3(0.04, 1.32, 0.12),
    ],
    [
      new THREE.Vector3(0.48, 0.34, 0.5),
      new THREE.Vector3(0.32, 0.72, 0.5),
      new THREE.Vector3(0.16, 1.08, 0.38),
      new THREE.Vector3(0.06, 1.33, 0.1),
    ],
    [
      new THREE.Vector3(-0.56, 0.48, 0.49),
      new THREE.Vector3(-0.32, 0.82, 0.5),
      new THREE.Vector3(-0.14, 1.12, 0.36),
      new THREE.Vector3(-0.04, 1.34, 0.1),
    ],
  ];

  rootSpecs.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 24, idx === 1 ? 0.036 : 0.024, 8, false));
    const mesh = new THREE.Mesh(tubeGeo, rootMat);
    potGroup.add(mesh);

    // Secondary fine lateral root hairs branching off
    const mid = curve.getPoint(0.45);
    const sideDir = idx % 2 === 0 ? -1 : 1;
    const hairCurve = new THREE.CatmullRomCurve3([
      mid,
      new THREE.Vector3(mid.x + sideDir * 0.14, mid.y - 0.12, mid.z + 0.02),
      new THREE.Vector3(mid.x + sideDir * 0.24, mid.y - 0.26, mid.z + 0.01),
    ]);
    const hairGeo = track(new THREE.TubeGeometry(hairCurve, 12, 0.011, 6, false));
    potGroup.add(new THREE.Mesh(hairGeo, rootMat));
  });

  // =========================================================================
  // 3. LUSH 3D HYDRANGEA BUSH (Stems, Veined Foliage, 6 Spherical Flower Heads)
  // =========================================================================
  const bushGroup = new THREE.Group();
  potGroup.add(bushGroup);

  const stemMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3f6b35',
      roughness: 0.72,
      metalness: 0.0,
    })
  );

  // Define 6 flower cluster centers for a full, rounded, botanically natural silhouette
  const clusterDefs = [
    { pos: new THREE.Vector3(0.0, 2.88, -0.02), radius: 0.52, florets: 64 }, // Center crown
    { pos: new THREE.Vector3(-0.62, 2.52, 0.22), radius: 0.45, florets: 52 }, // Front-left
    { pos: new THREE.Vector3(0.62, 2.48, 0.2), radius: 0.44, florets: 52 }, // Front-right
    { pos: new THREE.Vector3(-0.46, 2.66, -0.46), radius: 0.42, florets: 46 }, // Back-left
    { pos: new THREE.Vector3(0.48, 2.62, -0.44), radius: 0.42, florets: 46 }, // Back-right
    { pos: new THREE.Vector3(0.04, 2.34, 0.54), radius: 0.39, florets: 44 }, // Low front accent
  ];

  // Build woody stems from soil crown to each flower cluster & link full Al3+ transport paths
  clusterDefs.forEach((cl, i) => {
    const startX = cl.pos.x * 0.12;
    const startZ = cl.pos.z * 0.12;
    const mid = new THREE.Vector3(
      cl.pos.x * 0.55,
      1.32 + (cl.pos.y - 1.32) * 0.52,
      cl.pos.z * 0.55
    );
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(startX, 1.28, startZ),
      mid,
      new THREE.Vector3(cl.pos.x, cl.pos.y - cl.radius * 0.35, cl.pos.z),
    ]);
    const stemGeo = track(new THREE.TubeGeometry(stemCurve, 18, 0.032, 8, false));
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemMesh.castShadow = true;
    bushGroup.add(stemMesh);

    // Combine root curve + stem curve for continuous ion transport pathway
    const rootPts = rootSpecs[i % rootSpecs.length];
    ionPaths.push(
      new THREE.CatmullRomCurve3([
        rootPts[0],
        rootPts[1],
        rootPts[2],
        new THREE.Vector3(startX, 1.32, startZ),
        mid,
        cl.pos,
      ])
    );
  });

  // Lush dark-green Hydrangea foliage ring around stems
  const leafGeo = track(createHydrangeaLeafGeometry());
  const leafMat = track(
    new THREE.MeshStandardMaterial({
      map: leafTex,
      roughness: 0.52,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const leafCount = 26;
  const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafInstanced.castShadow = true;
  leafInstanced.receiveShadow = true;
  const leafColor = new THREE.Color();

  for (let i = 0; i < leafCount; i++) {
    const tier = i < 14 ? 0 : 1;
    const idxInTier = tier === 0 ? i : i - 14;
    const totalInTier = tier === 0 ? 14 : 12;
    const angle = (idxInTier / totalInTier) * Math.PI * 2 + tier * 0.28 + Math.sin(i * 3.1) * 0.14;
    const y = tier === 0 ? 1.54 + (i % 3) * 0.12 : 1.98 + (i % 3) * 0.14;
    const rad = tier === 0 ? 0.22 : 0.28;

    _dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    _dummy.rotation.set(
      tier === 0 ? 0.32 + (i % 3) * 0.08 : 0.18 + (i % 2) * 0.1,
      -angle + Math.PI / 2,
      Math.sin(i * 2.3) * 0.12
    );
    const sc = (tier === 0 ? 1.05 : 0.88) * (0.88 + ((i * 37) % 25) / 100);
    _dummy.scale.set(sc, sc, sc);
    _dummy.updateMatrix();
    leafInstanced.setMatrixAt(i, _dummy.matrix);

    // Subtle botanical green variation
    leafColor.setHSL(0.35 + ((i % 5) - 2) * 0.008, 0.48, 0.28 + (i % 4) * 0.03);
    leafInstanced.setColorAt(i, leafColor);
  }
  leafInstanced.instanceMatrix.needsUpdate = true;
  if (leafInstanced.instanceColor) leafInstanced.instanceColor.needsUpdate = true;
  leafInstanced.computeBoundingSphere();
  bushGroup.add(leafInstanced);

  // --- Instanced 4-Petal Hydrangea Florets across all 6 Clusters ---
  const totalFlorets = clusterDefs.reduce((sum, c) => sum + c.florets, 0);
  const floretGeo = track(createFourPetalFloretGeometry());
  const floretMat = track(
    new THREE.MeshStandardMaterial({
      map: petalTex,
      color: '#ffffff',
      roughness: 0.48,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const floretInstanced = new THREE.InstancedMesh(floretGeo, floretMat, totalFlorets);
  floretInstanced.castShadow = true;
  floretInstanced.receiveShadow = true;

  // Tiny botanical pale-cream bud centers for each floret
  const budGeo = track(new THREE.SphereGeometry(0.017, 6, 6));
  const budMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fefce8',
      roughness: 0.6,
      metalness: 0.0,
    })
  );
  const budInstanced = new THREE.InstancedMesh(budGeo, budMat, totalFlorets);

  // Store per-floret lightness/hue variation so updating color is fast & natural
  const floretTintOffsets = new Float32Array(totalFlorets * 3); // [hOff, sOff, lOff]
  const upVec = new THREE.Vector3(0, 1, 0);
  const dirVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const twistQuat = new THREE.Quaternion();

  let fIdx = 0;
  let fSeed = 91827;
  const fRand = () => {
    fSeed = (fSeed * 16807) % 2147483647;
    return (fSeed - 1) / 2147483646;
  };

  for (const cl of clusterDefs) {
    // Inner greenish-tinted core sphere hidden deep inside cluster so there are no hollow gaps
    const coreGeo = track(new THREE.SphereGeometry(cl.radius * 0.62, 14, 12));
    const coreMat = track(
      new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.85, metalness: 0.0 })
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.copy(cl.pos);
    bushGroup.add(coreMesh);

    // Fibonacci sphere distribution for evenly packed lush hydrangea florets
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let j = 0; j < cl.florets; j++) {
      const yNorm = 1 - (j / (cl.florets - 1)) * 1.72; // slightly fuller on top hemisphere
      const rSlice = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * j + fRand() * 0.25;

      dirVec.set(Math.cos(theta) * rSlice, yNorm, Math.sin(theta) * rSlice).normalize();
      const dist = cl.radius * (0.82 + fRand() * 0.22);

      _dummy.position.copy(cl.pos).addScaledVector(dirVec, dist);
      quat.setFromUnitVectors(upVec, dirVec);
      twistQuat.setFromAxisAngle(upVec, fRand() * Math.PI * 2);
      _dummy.quaternion.copy(quat).multiply(twistQuat);

      const scale = 0.85 + fRand() * 0.36;
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      floretInstanced.setMatrixAt(fIdx, _dummy.matrix);

      // Bud sits right in center of the 4 petals
      _dummy.position.copy(cl.pos).addScaledVector(dirVec, dist + 0.015);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      budInstanced.setMatrixAt(fIdx, _dummy.matrix);

      // Subtle natural per-floret variation
      floretTintOffsets[fIdx * 3 + 0] = (fRand() - 0.5) * 0.032; // hue
      floretTintOffsets[fIdx * 3 + 1] = (fRand() - 0.5) * 0.08; // sat
      floretTintOffsets[fIdx * 3 + 2] = (fRand() - 0.5) * 0.11; // light
      fIdx++;
    }
  }
  floretInstanced.instanceMatrix.needsUpdate = true;
  budInstanced.instanceMatrix.needsUpdate = true;
  floretInstanced.computeBoundingSphere();
  budInstanced.computeBoundingSphere();
  bushGroup.add(floretInstanced);
  bushGroup.add(budInstanced);

  // =========================================================================
  // 4. ANIMATED Al³⁺ ION PARTICLES (Soluble -> Up Roots/Stems; Basic -> Precipitate)
  // =========================================================================
  const ION_COUNT = 84;
  const ionGeo = track(new THREE.SphereGeometry(0.032, 10, 10));
  const ionMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.1,
    })
  );
  const ionMesh = new THREE.InstancedMesh(ionGeo, ionMat, ION_COUNT);
  ionMesh.frustumCulled = false;
  ionMesh.renderOrder = 6;
  potGroup.add(ionMesh);

  const ions: IonParticle[] = [];
  for (let i = 0; i < ION_COUNT; i++) {
    const angle = (i / ION_COUNT) * Math.PI * 1.15 - Math.PI * 0.575;
    const rad = 0.2 + ((i * 43) % 52) / 100;
    ions.push({
      pathIndex: i % ionPaths.length,
      progress: (i / ION_COUNT) % 1,
      speed: 0.16 + ((i * 29) % 14) / 100,
      soilPos: new THREE.Vector3(
        Math.sin(angle) * rad * 0.85,
        0.22 + ((i * 19) % 45) / 100,
        0.5 + (i % 3) * 0.02
      ),
      phase: i * 1.7,
      scale: 0.78 + ((i * 17) % 45) / 100,
    });
  }

  // =========================================================================
  // 5. DIGITAL SOIL pH METER (Composite 3D Instrument Plunged Into Soil)
  // =========================================================================
  const meterGroup = new THREE.Group();
  meterGroup.position.set(0.68, 1.32, 0.36);
  meterGroup.rotation.set(-0.08, -0.35, -0.14);
  potGroup.add(meterGroup);

  const probeSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.92,
    })
  );
  // Dual stainless steel probes going straight into the soil
  const probeGeo = track(new THREE.CylinderGeometry(0.014, 0.01, 0.95, 12));
  const probeLeft = new THREE.Mesh(probeGeo, probeSteelMat);
  probeLeft.position.set(-0.045, -0.45, 0);
  meterGroup.add(probeLeft);

  const probeRight = new THREE.Mesh(probeGeo, probeSteelMat);
  probeRight.position.set(0.045, -0.45, 0);
  meterGroup.add(probeRight);

  // Brass sensing tips
  const tipMat = track(
    new THREE.MeshStandardMaterial({ color: '#d4a353', roughness: 0.28, metalness: 0.88 })
  );
  const tipGeo = track(new THREE.ConeGeometry(0.014, 0.05, 10));
  const tipL = new THREE.Mesh(tipGeo, tipMat);
  tipL.rotation.x = Math.PI;
  tipL.position.set(-0.045, -0.95, 0);
  meterGroup.add(tipL);
  const tipR = new THREE.Mesh(tipGeo, tipMat);
  tipR.rotation.x = Math.PI;
  tipR.position.set(0.045, -0.95, 0);
  meterGroup.add(tipR);

  // Meter collar
  const collarGeo = track(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 18));
  const meterBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.36,
      metalness: 0.18,
    })
  );
  const collar = new THREE.Mesh(collarGeo, meterBodyMat);
  collar.position.y = 0.08;
  meterGroup.add(collar);

  // Ergonomic beveled meter head (ExtrudeGeometry)
  const headShape = new THREE.Shape();
  const hw = 0.26;
  const hh = 0.36;
  const cr = 0.055;
  headShape.moveTo(-hw + cr, 0);
  headShape.lineTo(hw - cr, 0);
  headShape.quadraticCurveTo(hw, 0, hw, cr);
  headShape.lineTo(hw, hh - cr);
  headShape.quadraticCurveTo(hw, hh, hw - cr, hh);
  headShape.lineTo(-hw + cr, hh);
  headShape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  headShape.lineTo(-hw, cr);
  headShape.quadraticCurveTo(-hw, 0, -hw + cr, 0);

  const headGeo = track(
    new THREE.ExtrudeGeometry(headShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 4,
    })
  );
  const headMesh = new THREE.Mesh(headGeo, meterBodyMat);
  headMesh.position.set(0, 0.14, -0.045);
  headMesh.castShadow = true;
  meterGroup.add(headMesh);

  // Accent bezel trim
  const bezelGeo = track(new THREE.BoxGeometry(0.45, 0.27, 0.012));
  const bezelMat = track(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.5 })
  );
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.position.set(0, 0.33, 0.068);
  meterGroup.add(bezel);

  // Live glowing LED Screen
  const screenGeo = track(new THREE.PlaneGeometry(0.41, 0.24));
  const screenMat = track(
    new THREE.MeshBasicMaterial({
      map: phScreen.texture,
    })
  );
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 0.33, 0.076);
  meterGroup.add(screenMesh);

  // =========================================================================
  // 6. TWO INTERACTIVE SOIL AMENDMENT JARS (Lưu huỳnh/Phèn chua & Vôi bột)
  // =========================================================================
  const buildAmendmentJar = (
    x: number,
    z: number,
    powderHex: string,
    capHex: string,
    labelTex: THREE.CanvasTexture,
    action: SoilAmendmentType
  ) => {
    const jarGroup = new THREE.Group();
    jarGroup.position.set(x, 0, z);
    jarGroup.userData.basePos = new THREE.Vector3(x, 0, z);
    jarGroup.userData.action = action;
    group.add(jarGroup);

    // Glass jar body (LatheGeometry)
    const jarPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.35, 0.05),
      new THREE.Vector2(0.35, 0.68),
      new THREE.Vector2(0.24, 0.78),
      new THREE.Vector2(0.24, 0.88),
    ];
    const jarGeo = track(new THREE.LatheGeometry(jarPts, 28));
    const jarGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.06,
        metalness: 0.1,
        transmission: 0,
        envMapIntensity: 0.8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const jarMesh = new THREE.Mesh(jarGeo, jarGlassMat);
    jarMesh.renderOrder = 8;
    jarMesh.castShadow = false;
    jarGroup.add(jarMesh);

    // Powder fill inside jar
    const powderGeo = track(new THREE.CylinderGeometry(0.31, 0.31, 0.52, 24));
    const powderMat = track(
      new THREE.MeshStandardMaterial({
        color: powderHex,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    const powderMesh = new THREE.Mesh(powderGeo, powderMat);
    powderMesh.position.y = 0.28;
    jarGroup.add(powderMesh);

    // Wrap-around Vietnamese label
    const labelGeo = track(
      new THREE.CylinderGeometry(0.356, 0.356, 0.36, 32, 1, true, -Math.PI * 0.45, Math.PI * 0.9)
    );
    const labelMat = track(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.65,
        metalness: 0.0,
      })
    );
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = 0.38;
    jarGroup.add(labelMesh);

    // Screw lid with knurled rim
    const lidGeo = track(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 24));
    const lidMat = track(
      new THREE.MeshStandardMaterial({
        color: capHex,
        roughness: 0.4,
        metalness: 0.15,
      })
    );
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.position.y = 0.92;
    lidMesh.castShadow = true;
    jarGroup.add(lidMesh);

    // Invisible simplified hitbox for smooth clicking
    const hitGeo = track(new THREE.CylinderGeometry(0.4, 0.4, 1.05, 12));
    const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.52;
    hitMesh.userData.action = action;
    hitMesh.userData.hoverTarget = jarGroup;
    jarGroup.add(hitMesh);
    clickables.push(hitMesh);

    return jarGroup;
  };

  const sulfurJar = buildAmendmentJar(-2.15, 0.48, '#f4d35e', '#b45309', sulfurLabelTex, 'sulfur');
  const limeJar = buildAmendmentJar(2.15, 0.48, '#f8fafc', '#0f766e', limeLabelTex, 'lime');

  // --- Powder Sprinkle Particle System ---
  const SPRINKLE_COUNT = 70;
  const sprinkleGeo = track(new THREE.DodecahedronGeometry(0.022, 0));
  const sprinkleMat = track(
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.9, metalness: 0.0 })
  );
  const sprinkleInstanced = new THREE.InstancedMesh(sprinkleGeo, sprinkleMat, SPRINKLE_COUNT);
  sprinkleInstanced.frustumCulled = false;
  sprinkleInstanced.visible = false;
  group.add(sprinkleInstanced);

  const sprinkles: SprinkleParticle[] = Array.from({ length: SPRINKLE_COUNT }, () => ({
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    life: 0,
    maxLife: 1,
    active: false,
  }));

  // --- Dynamic Simulation State ---
  let targetPh = 5.0;
  let currentPh = 5.0;
  let cutawayTarget = 1;
  let cutawayCurrent = 1;

  let activePourType: SoilAmendmentType | null = null;
  let pourTimer = 0;
  const POUR_DURATION = 1.45;

  // Apply initial hydrangea color immediately
  const applyHydrangeaColors = (ph: number) => {
    getHydrangeaColor(ph, _currentColor);
    const hsl = { h: 0, s: 0, l: 0 };
    _currentColor.getHSL(hsl);

    for (let i = 0; i < totalFlorets; i++) {
      const h = (hsl.h + floretTintOffsets[i * 3 + 0] + 1) % 1;
      const s = THREE.MathUtils.clamp(hsl.s + floretTintOffsets[i * 3 + 1], 0.2, 0.98);
      const l = THREE.MathUtils.clamp(hsl.l + floretTintOffsets[i * 3 + 2], 0.25, 0.86);
      _targetColor.setHSL(h, s, l);
      floretInstanced.setColorAt(i, _targetColor);
    }
    if (floretInstanced.instanceColor) {
      floretInstanced.instanceColor.needsUpdate = true;
    }
    phScreen.update(ph);
  };
  applyHydrangeaColors(currentPh);

  const triggerAmendment = (type: SoilAmendmentType) => {
    activePourType = type;
    pourTimer = 0.001;
    sprinkleMat.color.set(type === 'sulfur' ? '#facc15' : '#f8fafc');
    sprinkleInstanced.visible = true;
    for (const p of sprinkles) {
      p.active = false;
      p.life = 0;
    }
  };

  let lastColorPh = -1;

  const update = (dt: number, elapsed: number) => {
    const safeDt = Math.min(dt, 0.05);

    // 1. Smoothly damp pH & update flower colors + digital meter LED
    currentPh = THREE.MathUtils.damp(currentPh, targetPh, 5.5, safeDt);
    if (Math.abs(currentPh - lastColorPh) > 0.004) {
      applyHydrangeaColors(currentPh);
      lastColorPh = currentPh;
    }

    // 2. Smoothly animate front terracotta cutaway door
    cutawayCurrent = THREE.MathUtils.damp(cutawayCurrent, cutawayTarget, 7.0, safeDt);
    const coverOpacity = 1 - cutawayCurrent;
    frontCoverMesh.visible = coverOpacity > 0.02;
    frontCoverMat.opacity = coverOpacity;
    frontCoverMesh.position.z = cutawayCurrent * 0.28;
    glassWindow.visible = cutawayCurrent > 0.15;

    // 3. Gentle organic breeze on Hydrangea bush
    bushGroup.rotation.z = Math.sin(elapsed * 1.15) * 0.018;
    bushGroup.rotation.x = Math.cos(elapsed * 0.85) * 0.012;

    // 4. Animate Al³⁺ ions (Dissolved ascending in acid, precipitating in soil in base)
    const showIons = cutawayCurrent > 0.2;
    ionMesh.visible = showIons;
    if (showIons) {
      const mobility = getAl3Mobility(currentPh);
      _ionColor.copy(_precipIonColor).lerp(_solubleIonColor, mobility);
      ionMat.color.copy(_ionColor);
      ionMat.emissive.copy(_ionColor);
      ionMat.emissiveIntensity = 0.18 + mobility * 0.82;

      for (let i = 0; i < ION_COUNT; i++) {
        const p = ions[i];
        if (mobility > 0.12) {
          p.progress = (p.progress + safeDt * p.speed * (0.28 + mobility * 0.85)) % 1;
        }
        // Max vertical ascent along root->stem->flower curve scales with mobility!
        const maxT = 0.05 + mobility * 0.93;
        const t = p.progress * maxT;

        const path = ionPaths[p.pathIndex];
        path.getPoint(t, _tmpVec);

        // Blend between travelling along vascular root-stem path and precipitated cluster in soil
        const settleFactor = 1 - mobility;
        _dummy.position.set(
          THREE.MathUtils.lerp(_tmpVec.x, p.soilPos.x, settleFactor * 0.85) +
            Math.sin(elapsed * 2.4 + p.phase) * 0.022 * mobility,
          THREE.MathUtils.lerp(_tmpVec.y, p.soilPos.y, settleFactor * 0.92),
          THREE.MathUtils.lerp(_tmpVec.z, p.soilPos.z, settleFactor * 0.85) +
            Math.cos(elapsed * 2.1 + p.phase) * 0.018 * mobility
        );

        const pulse = 0.85 + Math.sin(elapsed * 3.5 + p.phase) * 0.15 * mobility;
        const sc = p.scale * pulse * cutawayCurrent * (0.72 + mobility * 0.35);
        _dummy.scale.setScalar(sc);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        ionMesh.setMatrixAt(i, _dummy.matrix);
      }
      ionMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Animate Soil Amendment Jar lifting, tilting & powder sprinkling
    if (activePourType) {
      pourTimer += safeDt;
      const tNorm = pourTimer / POUR_DURATION;
      const jar = activePourType === 'sulfur' ? sulfurJar : limeJar;
      const basePos = jar.userData.basePos as THREE.Vector3;
      const isLeft = activePourType === 'sulfur';
      const targetPosX = isLeft ? -0.92 : 0.92;
      const targetPosY = 1.72;
      const targetPosZ = 0.32;

      if (tNorm < 0.25) {
        const k = THREE.MathUtils.smoothstep(tNorm / 0.25, 0, 1);
        jar.position.set(
          THREE.MathUtils.lerp(basePos.x, targetPosX, k),
          THREE.MathUtils.lerp(basePos.y, targetPosY, k),
          THREE.MathUtils.lerp(basePos.z, targetPosZ, k)
        );
        jar.rotation.z = THREE.MathUtils.lerp(0, isLeft ? -1.15 : 1.15, k);
      } else if (tNorm < 0.75) {
        jar.position.set(targetPosX, targetPosY + Math.sin(pourTimer * 18) * 0.03, targetPosZ);
        jar.rotation.z = (isLeft ? -1.15 : 1.15) + Math.sin(pourTimer * 14) * 0.08;

        // Spawn falling powder grains from jar mouth
        for (let s = 0; s < 3; s++) {
          const inactive = sprinkles.find((sp) => !sp.active);
          if (inactive) {
            inactive.active = true;
            inactive.life = 0;
            inactive.maxLife = 0.55 + Math.random() * 0.28;
            inactive.pos.set(
              targetPosX + (isLeft ? 0.55 : -0.55) + (Math.random() - 0.5) * 0.14,
              targetPosY + 0.15,
              targetPosZ + (Math.random() - 0.5) * 0.14
            );
            inactive.vel.set(
              (isLeft ? 0.45 : -0.45) + (Math.random() - 0.5) * 0.35,
              -0.6 - Math.random() * 0.5,
              (Math.random() - 0.5) * 0.3
            );
          }
        }
      } else if (tNorm < 1.0) {
        const k = THREE.MathUtils.smoothstep((tNorm - 0.75) / 0.25, 0, 1);
        jar.position.set(
          THREE.MathUtils.lerp(targetPosX, basePos.x, k),
          THREE.MathUtils.lerp(targetPosY, basePos.y, k),
          THREE.MathUtils.lerp(targetPosZ, basePos.z, k)
        );
        jar.rotation.z = THREE.MathUtils.lerp(isLeft ? -1.15 : 1.15, 0, k);
      } else {
        jar.position.copy(basePos);
        jar.rotation.set(0, 0, 0);
        activePourType = null;
      }
    }

    // Update falling sprinkle particles
    if (sprinkleInstanced.visible) {
      let anyAlive = false;
      for (let i = 0; i < SPRINKLE_COUNT; i++) {
        const sp = sprinkles[i];
        if (!sp.active) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          sprinkleInstanced.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        sp.life += safeDt;
        if (sp.life >= sp.maxLife || sp.pos.y <= 1.33) {
          sp.active = false;
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          sprinkleInstanced.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        anyAlive = true;
        sp.vel.y -= 4.2 * safeDt;
        sp.pos.addScaledVector(sp.vel, safeDt);
        const fade = 1 - sp.life / sp.maxLife;
        _dummy.position.copy(sp.pos);
        _dummy.rotation.set(sp.life * 6, sp.life * 4, 0);
        _dummy.scale.setScalar(0.6 + fade * 0.65);
        _dummy.updateMatrix();
        sprinkleInstanced.setMatrixAt(i, _dummy.matrix);
      }
      sprinkleInstanced.instanceMatrix.needsUpdate = true;
      if (!anyAlive && !activePourType) {
        sprinkleInstanced.visible = false;
      }
    }
  };

  return {
    group,
    clickables,
    setTargetPh: (ph: number) => {
      targetPh = THREE.MathUtils.clamp(ph, 4.0, 8.5);
    },
    setCutawayVisible: (visible: boolean) => {
      cutawayTarget = visible ? 1 : 0;
    },
    triggerAmendment,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
