/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraPreset, EclipseMode, Scene3DLabels } from '../kieu-du-lieu/mo-phong';
import { createProceduralTextures, ProceduralTextureBundle } from './van-thu-tuc';

export interface EclipseSceneConfig {
  mode: EclipseMode;
  isPlaying: boolean;
  speed: number;
  moonAngle: number;
  moonInclination: number; // 0 or 5.14
  showRays: boolean;
  showUmbraPenumbra: boolean;
  showOrbitPath: boolean;
}

export interface EclipseSceneCallbacks {
  onMoonAngleChange: (angle: number) => void;
  onLabelsUpdate: (labels: Scene3DLabels) => void;
  onHoverBody: (body: 'sun' | 'earth' | 'moon' | null, x: number, y: number) => void;
  onContextLostChange?: (lost: boolean) => void;
}

// Pre-allocated math helpers at module scope (zero GC in render loop)
const _vSun = new THREE.Vector3();
const _vEarth = new THREE.Vector3();
const _vMoon = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _vPerp1 = new THREE.Vector3();
const _vPerp2 = new THREE.Vector3();
const _vTmp = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _vRayHit = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _planeOrbit = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _colorTmp = new THREE.Color();
const _colorNormalMoon = new THREE.Color(0xffffff);
const _colorPenumbraMoon = new THREE.Color(0x94a3b8);
const _colorBloodMoon = new THREE.Color(0xdc3820);
const _colorBloodEmissive = new THREE.Color(0x7c1708);
const _colorBlack = new THREE.Color(0x000000);

// Constants in 3D world units
const SUN_POS = new THREE.Vector3(-15.5, 0, 0);
const SUN_RADIUS = 3.4;

const EARTH_POS = new THREE.Vector3(5.5, 0, 0);
const EARTH_RADIUS = 1.65;

const MOON_ORBIT_RADIUS = 6.2;
const MOON_RADIUS = 0.56;

// Visual inclination angle when 5.14° is enabled (slightly amplified in 3D schematic space
// so the Moon clearly clears Earth's umbra cone & Moon's shadow clearly misses Earth)
const VISUAL_TILT_DEG = 18;

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  overview: {
    pos: new THREE.Vector3(-1.5, 9.5, 23.5),
    target: new THREE.Vector3(-1.8, 0, 0),
  },
  top: {
    pos: new THREE.Vector3(-1.5, 27.0, 0.8),
    target: new THREE.Vector3(-1.5, 0, 0),
  },
  side: {
    pos: new THREE.Vector3(4.5, 1.2, 19.5),
    target: new THREE.Vector3(3.2, 0, 0),
  },
  earth_focus: {
    pos: new THREE.Vector3(1.5, 3.6, 10.2),
    target: new THREE.Vector3(5.2, 0, 0),
  },
};

export class EclipseScene3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureBundle;
  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private isDisposed = false;

  // Dynamic state mirror (no React re-mount needed)
  private config: EclipseSceneConfig;
  private callbacks: EclipseSceneCallbacks;
  private internalAngle: number;
  private currentTiltRad = 0;

  // Smooth camera transition state
  private cameraTransitionActive = false;
  private targetCamPos = new THREE.Vector3();
  private targetLookAt = new THREE.Vector3();

  // Scene hierarchy groups
  private sunGroup = new THREE.Group();
  private sunMesh!: THREE.Mesh;
  private sunCoronaOuter!: THREE.Sprite;
  private sunCoronaInner!: THREE.Sprite;

  private earthGroup = new THREE.Group();
  private earthMesh!: THREE.Mesh;
  private earthCloudsMesh!: THREE.Mesh;
  private earthShadowUniforms = {
    uMoonPos: { value: new THREE.Vector3() },
    uSunPos: { value: SUN_POS.clone() },
    uMoonRadius: { value: MOON_RADIUS },
    uSunRadius: { value: SUN_RADIUS },
    uEclipseEnabled: { value: 1.0 },
  };

  private moonGroup = new THREE.Group();
  private moonMesh!: THREE.Mesh;
  private moonMat!: THREE.MeshStandardMaterial;
  private moonDragRing!: THREE.Mesh;
  private moonHitProxy!: THREE.Mesh;
  private moonBloodHalo!: THREE.Sprite;

  // Orbital rings & ecliptic plane
  private orbitGroup = new THREE.Group();
  private eclipticPlaneMesh!: THREE.Mesh;
  private moonOrbitTiltGroup = new THREE.Group();
  private moonOrbitRing!: THREE.LineLoop;
  private nodeMarkersGroup = new THREE.Group();

  // 3D Shadow Cones (Umbra & Penumbra)
  private earthUmbraCone!: THREE.Mesh;
  private earthPenumbraCone!: THREE.Mesh;
  private moonUmbraCone!: THREE.Mesh;
  private moonPenumbraCone!: THREE.Mesh;

  // 3D Optical Tangent Rays
  private raysLineSegments!: THREE.LineSegments;
  private raysPosAttr!: THREE.BufferAttribute;
  private raysColorAttr!: THREE.BufferAttribute;

  // Raycasting & Interaction
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private isDraggingMoon = false;
  private lastHoverRaycast = 0;
  private lastReportedAngle = 0;
  private resizeObserver: ResizeObserver;

  // Bound event listeners
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWindowBlur: () => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    initialConfig: EclipseSceneConfig,
    callbacks: EclipseSceneCallbacks
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.callbacks = callbacks;
    this.internalAngle = initialConfig.moonAngle;
    this.lastReportedAngle = initialConfig.moonAngle;
    this.currentTiltRad = initialConfig.moonInclination > 0
      ? THREE.MathUtils.degToRad(VISUAL_TILT_DEG)
      : 0;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // 1. Renderer setup (Modern PBR & Headless-Safe)
    const isHeadless =
      navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      isHeadless ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !isHeadless;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Subtle Studio PMREM Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03060f);
    this.scene.fog = new THREE.FogExp2(0x03060f, 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    this.scene.environmentIntensity = 0.22;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 450);
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 62;
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Cancel preset animation if user manually interacts
      this.cameraTransitionActive = false;
    });

    // 4. Procedural Textures
    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    // 5. Build Scene Elements
    this.buildStarfield();
    this.buildLighting();
    this.buildSun();
    this.buildEarth();
    this.buildMoon();
    this.buildOrbits();
    this.buildShadowCones();
    this.buildLightRays();

    // Pre-warm shaders
    this.renderer.compile(this.scene, this.camera);

    // 6. Events & ResizeObserver
    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundPointerMove = this.onPointerMove.bind(this);
    this.boundPointerUp = this.onPointerUp.bind(this);
    this.boundWindowBlur = () => {
      this.isDraggingMoon = false;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'move';
      (this.moonDragRing.material as THREE.MeshBasicMaterial).color.setHex(0x94a3b8);
      (this.moonDragRing.material as THREE.MeshBasicMaterial).opacity = 0.38;
    };
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLostChange?.(true);
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextLostChange?.(false);
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    window.addEventListener('blur', this.boundWindowBlur);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Initial position sync
    this.updateCelestialKinematics(0);
    this.startLoop();
  }

  public updateConfig(next: Partial<EclipseSceneConfig>) {
    const prevAngle = this.config.moonAngle;
    this.config = { ...this.config, ...next };
    if (
      next.moonAngle !== undefined &&
      Math.abs(next.moonAngle - prevAngle) > 0.001 &&
      !this.isDraggingMoon
    ) {
      this.internalAngle = next.moonAngle;
      this.lastReportedAngle = next.moonAngle;
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const target = CAMERA_PRESETS[preset];
    this.targetCamPos.copy(target.pos);
    this.targetLookAt.copy(target.target);
    this.cameraTransitionActive = true;
  }

  public zoomBy(factor: number) {
    this.cameraTransitionActive = false;
    _vTmp.copy(this.camera.position).sub(this.controls.target);
    const dist = _vTmp.length();
    const newDist = THREE.MathUtils.clamp(
      dist * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    _vTmp.normalize().multiplyScalar(newDist);
    this.targetCamPos.copy(this.controls.target).add(_vTmp);
    this.targetLookAt.copy(this.controls.target);
    this.cameraTransitionActive = true;
  }

  public resetView() {
    this.setCameraPreset('overview');
  }

  private buildStarfield() {
    const starCount = 1600;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xdbeafe),
      new THREE.Color(0xfef3c7),
      new THREE.Color(0xbfdbfe),
    ];

    for (let i = 0; i < starCount; i++) {
      // Deterministic Fibonacci-like spherical distribution
      const u = ((i * 0.61803398875) % 1);
      const v = (i + 0.5) / starCount;
      const theta = u * Math.PI * 2 * 37;
      const phi = Math.acos(1 - 2 * v);
      const r = 120 + (i % 7) * 14;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      const brightness = 0.5 + ((i * 19) % 50) / 100;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.35,
      map: this.textures.starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const stars = new THREE.Points(geo, mat);
    this.scene.add(stars);
  }

  private buildLighting() {
    // Primary Solar PointLight originating at the Sun's center
    const sunLight = new THREE.PointLight(0xfff6e5, 4.2, 0, 0.15);
    sunLight.position.copy(SUN_POS);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    this.scene.add(sunLight);

    // Cool cosmic rim/hemisphere fill so dark sides of Earth & Moon remain subtly legible
    const hemiLight = new THREE.HemisphereLight(0x385898, 0x0b1224, 0.38);
    this.scene.add(hemiLight);

    // Subtle cool backlight rim to separate night-side silhouettes from deep space
    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.32);
    rimLight.position.set(18, 8, -14);
    this.scene.add(rimLight);
  }

  private buildSun() {
    this.sunGroup.position.copy(SUN_POS);

    // 1. Photosphere Core
    const coreGeo = new THREE.SphereGeometry(SUN_RADIUS, 64, 48);
    const coreMat = new THREE.MeshBasicMaterial({
      map: this.textures.sunColor,
      color: 0xffffff,
    });
    this.sunMesh = new THREE.Mesh(coreGeo, coreMat);
    this.sunMesh.userData.body = 'sun';
    this.sunGroup.add(this.sunMesh);

    // 2. Chromosphere Fresnel Rim Shell
    const chromoGeo = new THREE.SphereGeometry(SUN_RADIUS * 1.07, 48, 32);
    const chromoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: {
        uColorInner: { value: new THREE.Color(0xfef08a) },
        uColorOuter: { value: new THREE.Color(0xea580c) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.2);
          vec3 col = mix(uColorOuter, uColorInner, fresnel);
          gl_FragColor = vec4(col, fresnel * 0.85);
        }
      `,
    });
    const chromoMesh = new THREE.Mesh(chromoGeo, chromoMat);
    this.sunGroup.add(chromoMesh);

    // 3. Inner & Outer Volumetric Corona Sprites
    const innerGlowMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sunCoronaInner = new THREE.Sprite(innerGlowMat);
    this.sunCoronaInner.scale.set(SUN_RADIUS * 4.4, SUN_RADIUS * 4.4, 1);
    this.sunGroup.add(this.sunCoronaInner);

    const outerGlowMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xf97316,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sunCoronaOuter = new THREE.Sprite(outerGlowMat);
    this.sunCoronaOuter.scale.set(SUN_RADIUS * 7.5, SUN_RADIUS * 7.5, 1);
    this.sunGroup.add(this.sunCoronaOuter);

    this.scene.add(this.sunGroup);
  }

  private buildEarth() {
    this.earthGroup.position.copy(EARTH_POS);

    // Tilt container for Earth's 23.4° axial obliquity
    const axialTiltGroup = new THREE.Group();
    axialTiltGroup.rotation.z = THREE.MathUtils.degToRad(23.4);
    this.earthGroup.add(axialTiltGroup);

    // 1. Earth Planet Mesh with PBR material + Analytical Solar Eclipse Shadow injection
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: this.textures.earthColor,
      bumpMap: this.textures.earthBump,
      bumpScale: 0.045,
      roughnessMap: this.textures.earthRoughness,
      roughness: 0.85,
      metalness: 0.08,
    });

    // Inject physically accurate analytical Moon Umbra & Penumbra shadow projection
    // onto Earth's dayside surface so the eclipse shadow spot is razor-sharp & works on all GPUs
    earthMat.onBeforeCompile = (shader) => {
      shader.uniforms.uMoonPos = this.earthShadowUniforms.uMoonPos;
      shader.uniforms.uSunPos = this.earthShadowUniforms.uSunPos;
      shader.uniforms.uMoonRadius = this.earthShadowUniforms.uMoonRadius;
      shader.uniforms.uSunRadius = this.earthShadowUniforms.uSunRadius;
      shader.uniforms.uEclipseEnabled = this.earthShadowUniforms.uEclipseEnabled;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPosEclipse;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWorldPosEclipse = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uMoonPos;
           uniform vec3 uSunPos;
           uniform float uMoonRadius;
           uniform float uSunRadius;
           uniform float uEclipseEnabled;
           varying vec3 vWorldPosEclipse;`
        )
        .replace(
          '#include <dithering_fragment>',
          `
          if (uEclipseEnabled > 0.5) {
            vec3 toSun = uSunPos - vWorldPosEclipse;
            float distToSun = length(toSun);
            vec3 rayDir = toSun / distToSun;

            vec3 toMoon = uMoonPos - vWorldPosEclipse;
            float proj = dot(toMoon, rayDir);

            // Only shadow if Moon is strictly between surface fragment and Sun
            if (proj > 0.0 && proj < distToSun) {
              vec3 closestPt = vWorldPosEclipse + rayDir * proj;
              float perpDist = length(uMoonPos - closestPt);

              // Apparent angular radii scaled for crisp educational visibility
              float moonAng = uMoonRadius / proj;
              float sunAng = (uSunRadius * 0.42) / distToSun;
              float sepAng = perpDist / proj;

              // Penumbra outer edge = moonAng + sunAng; Umbra inner core = max(0, moonAng - sunAng * 0.55)
              float outerEdge = moonAng + sunAng * 1.15;
              float innerEdge = max(0.002, moonAng * 0.48);

              if (sepAng < outerEdge) {
                float penumbraFactor = smoothstep(innerEdge, outerEdge, sepAng);
                // Darken heavily in Umbra (0.06), partially in Penumbra
                float shadowMult = mix(0.05, 1.0, penumbraFactor);
                gl_FragColor.rgb *= shadowMult;

                // Subtle red-amber totality ring cue around umbra core
                float ringMask = smoothstep(innerEdge * 0.7, innerEdge, sepAng) * (1.0 - smoothstep(innerEdge, innerEdge * 1.35, sepAng));
                gl_FragColor.rgb += vec3(0.45, 0.14, 0.05) * ringMask * 0.65;
              }
            }
          }
          #include <dithering_fragment>
          `
        );
    };

    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.earthMesh.castShadow = true;
    this.earthMesh.receiveShadow = true;
    this.earthMesh.userData.body = 'earth';
    axialTiltGroup.add(this.earthMesh);

    // 2. Rotating Cloud Sphere
    const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.018, 48, 36);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: this.textures.earthClouds,
      transparent: true,
      opacity: 0.72,
      roughness: 0.95,
      metalness: 0.0,
      depthWrite: false,
    });
    this.earthCloudsMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.earthCloudsMesh.renderOrder = 2;
    axialTiltGroup.add(this.earthCloudsMesh);

    // 3. Fresnel Atmospheric Scattering Rim Shell
    const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.12, 48, 36);
    const atmosMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: {
        uSunPos: { value: SUN_POS.clone() },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunPos;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 sunDir = normalize(uSunPos - vWorldPos);
          float rim = pow(clamp(0.68 - dot(vNormalWorld, -viewDir), 0.0, 1.0), 3.0);
          float daySide = smoothstep(-0.35, 0.55, dot(vNormalWorld, sunDir));
          vec3 dayCol = vec3(0.22, 0.68, 1.0);
          vec3 twilightCol = vec3(0.15, 0.35, 0.72);
          vec3 col = mix(twilightCol, dayCol, daySide);
          gl_FragColor = vec4(col, rim * (0.28 + daySide * 0.75));
        }
      `,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    atmosMesh.renderOrder = 3;
    this.earthGroup.add(atmosMesh);

    // 4. Subtle Polar Axis Indicator (North-South spin axis)
    const axisGeo = new THREE.CylinderGeometry(0.018, 0.018, EARTH_RADIUS * 2.55, 8);
    const axisMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
    });
    const axisRod = new THREE.Mesh(axisGeo, axisMat);
    axialTiltGroup.add(axisRod);

    this.scene.add(this.earthGroup);
  }

  private buildMoon() {
    // 1. Cratered Moon Mesh
    const moonGeo = new THREE.SphereGeometry(MOON_RADIUS, 48, 36);
    this.moonMat = new THREE.MeshStandardMaterial({
      map: this.textures.moonColor,
      bumpMap: this.textures.moonBump,
      bumpScale: 0.035,
      roughness: 0.92,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0.0,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, this.moonMat);
    this.moonMesh.castShadow = true;
    this.moonMesh.receiveShadow = true;
    this.moonMesh.userData.body = 'moon';
    this.moonGroup.add(this.moonMesh);

    // 2. Subtle Interactive Ring around Moon (signals draggability)
    const ringGeo = new THREE.RingGeometry(MOON_RADIUS * 1.32, MOON_RADIUS * 1.44, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.moonDragRing = new THREE.Mesh(ringGeo, ringMat);
    this.moonGroup.add(this.moonDragRing);

    // 3. Invisible Larger Proxy Sphere for Effortless Mouse/Touch Grabbing
    const proxyGeo = new THREE.SphereGeometry(MOON_RADIUS * 2.2, 16, 12);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.moonHitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.moonHitProxy.userData.body = 'moon';
    this.moonGroup.add(this.moonHitProxy);

    // 4. Blood Moon Crimson Atmospheric Scattering Halo (visible during Lunar Totality)
    const bloodHaloMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xef4444,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.moonBloodHalo = new THREE.Sprite(bloodHaloMat);
    this.moonBloodHalo.scale.set(MOON_RADIUS * 4.2, MOON_RADIUS * 4.2, 1);
    this.moonGroup.add(this.moonBloodHalo);

    this.scene.add(this.moonGroup);
  }

  private buildOrbits() {
    this.orbitGroup.position.copy(EARTH_POS);

    // 1. Ecliptic Reference Plane (Hoàng đạo - subtle translucent cyan disc + rings)
    const discGeo = new THREE.RingGeometry(EARTH_RADIUS * 1.3, MOON_ORBIT_RADIUS * 1.12, 72);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.eclipticPlaneMesh = new THREE.Mesh(discGeo, discMat);
    this.eclipticPlaneMesh.rotation.x = -Math.PI / 2;
    this.orbitGroup.add(this.eclipticPlaneMesh);

    // Ecliptic outer border ring
    const eclipticPts: THREE.Vector3[] = [];
    const segs = 96;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      eclipticPts.push(new THREE.Vector3(Math.cos(a) * MOON_ORBIT_RADIUS, 0, Math.sin(a) * MOON_ORBIT_RADIUS));
    }
    const eclipticRingGeo = new THREE.BufferGeometry().setFromPoints(eclipticPts);
    const eclipticRingMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
    });
    const eclipticRing = new THREE.LineLoop(eclipticRingGeo, eclipticRingMat);
    this.orbitGroup.add(eclipticRing);

    // 2. Tilted Moon Orbital Plane (Bạch đạo)
    const moonOrbitGeo = new THREE.BufferGeometry().setFromPoints(eclipticPts);
    const moonOrbitMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
    });
    this.moonOrbitRing = new THREE.LineLoop(moonOrbitGeo, moonOrbitMat);
    this.moonOrbitTiltGroup.add(this.moonOrbitRing);

    // Subtle fill disc inside Moon's tilted plane when inclination > 0
    const lunarDiscGeo = new THREE.RingGeometry(MOON_ORBIT_RADIUS - 0.12, MOON_ORBIT_RADIUS + 0.12, 72);
    const lunarDiscMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lunarRibbon = new THREE.Mesh(lunarDiscGeo, lunarDiscMat);
    lunarRibbon.rotation.x = -Math.PI / 2;
    this.moonOrbitTiltGroup.add(lunarRibbon);

    this.orbitGroup.add(this.moonOrbitTiltGroup);

    // 3. Ascending & Descending Node Markers (on the Z-axis intersection line when tilted around Z)
    const nodeGeo = new THREE.SphereGeometry(0.18, 16, 12);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const node1 = new THREE.Mesh(nodeGeo, nodeMat);
    node1.position.set(0, 0, MOON_ORBIT_RADIUS);
    const node2 = new THREE.Mesh(nodeGeo, nodeMat);
    node2.position.set(0, 0, -MOON_ORBIT_RADIUS);

    const nodeLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -MOON_ORBIT_RADIUS * 1.08),
      new THREE.Vector3(0, 0, MOON_ORBIT_RADIUS * 1.08),
    ]);
    const nodeLineMat = new THREE.LineDashedMaterial({
      color: 0xf43f5e,
      dashSize: 0.35,
      gapSize: 0.25,
      transparent: true,
      opacity: 0.5,
    });
    const nodeLine = new THREE.Line(nodeLineGeo, nodeLineMat);
    nodeLine.computeLineDistances();

    this.nodeMarkersGroup.add(node1, node2, nodeLine);
    this.orbitGroup.add(this.nodeMarkersGroup);

    this.scene.add(this.orbitGroup);
  }

  private createShadowConeMaterial(
    colorHex: number,
    baseOpacity: number,
    fadeStart: number
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: baseOpacity },
        uFadeStart: { value: fadeStart },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uFadeStart;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // vUv.y = 1 at base near planet, 0 at far apex/end
          float lengthFade = smoothstep(0.0, uFadeStart, vUv.y);
          float edgeSoft = pow(abs(dot(vNormal, vViewDir)), 0.55);
          float alpha = uOpacity * lengthFade * (0.45 + 0.55 * edgeSoft);
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }

  private buildShadowCones() {
    // 1. EARTH SHADOW CONES (Umbra converges, Penumbra diverges along +X behind Earth)
    const dxEarth = EARTH_POS.x - SUN_POS.x; // 21.0
    const earthUmbraLen = (EARTH_RADIUS * dxEarth) / (SUN_RADIUS - EARTH_RADIUS); // ~19.8

    // CylinderGeometry(radiusTop, radiusBottom, height, radialSegs, heightSegs, openEnded)
    // Oriented along +Y by default: top = +h/2 (near planet), bottom = -h/2 (apex/far)
    const earthUmbraGeo = new THREE.CylinderGeometry(
      EARTH_RADIUS * 0.99,
      0.02,
      earthUmbraLen,
      48,
      1,
      true
    );
    earthUmbraGeo.translate(0, -earthUmbraLen / 2, 0);
    this.earthUmbraCone = new THREE.Mesh(
      earthUmbraGeo,
      this.createShadowConeMaterial(0x040711, 0.72, 0.25)
    );
    this.earthUmbraCone.renderOrder = 4;
    this.scene.add(this.earthUmbraCone);

    const earthPenumbraLen = 18.0;
    const earthPenumbraFarR =
      EARTH_RADIUS + ((SUN_RADIUS + EARTH_RADIUS) / dxEarth) * earthPenumbraLen;
    const earthPenumbraGeo = new THREE.CylinderGeometry(
      EARTH_RADIUS,
      earthPenumbraFarR,
      earthPenumbraLen,
      48,
      1,
      true
    );
    earthPenumbraGeo.translate(0, -earthPenumbraLen / 2, 0);
    this.earthPenumbraCone = new THREE.Mesh(
      earthPenumbraGeo,
      this.createShadowConeMaterial(0x334155, 0.24, 0.55)
    );
    this.earthPenumbraCone.renderOrder = 3;
    this.scene.add(this.earthPenumbraCone);

    // 2. MOON SHADOW CONES (compact, neatly reaching Earth's surface during Solar Eclipse)
    const moonUmbraLen = 5.9;
    const moonUmbraGeo = new THREE.CylinderGeometry(
      MOON_RADIUS * 0.98,
      0.04,
      moonUmbraLen,
      36,
      1,
      true
    );
    moonUmbraGeo.translate(0, -moonUmbraLen / 2, 0);
    this.moonUmbraCone = new THREE.Mesh(
      moonUmbraGeo,
      this.createShadowConeMaterial(0x02040a, 0.8, 0.22)
    );
    this.moonUmbraCone.renderOrder = 5;
    this.scene.add(this.moonUmbraCone);

    const moonPenumbraLen = 6.2;
    const moonPenumbraFarR = MOON_RADIUS + 1.45;
    const moonPenumbraGeo = new THREE.CylinderGeometry(
      MOON_RADIUS,
      moonPenumbraFarR,
      moonPenumbraLen,
      36,
      1,
      true
    );
    moonPenumbraGeo.translate(0, -moonPenumbraLen / 2, 0);
    this.moonPenumbraCone = new THREE.Mesh(
      moonPenumbraGeo,
      this.createShadowConeMaterial(0x475569, 0.22, 0.55)
    );
    this.moonPenumbraCone.renderOrder = 4;
    this.scene.add(this.moonPenumbraCone);
  }

  private buildLightRays() {
    // 4 clean optical rays in camera-aligned cross-section (2 umbra + 2 penumbra) => 8 vertices
    const maxVertices = 8;
    const positions = new Float32Array(maxVertices * 3);
    const colors = new Float32Array(maxVertices * 3);

    const geo = new THREE.BufferGeometry();
    this.raysPosAttr = new THREE.BufferAttribute(positions, 3);
    this.raysColorAttr = new THREE.BufferAttribute(colors, 3);
    geo.setAttribute('position', this.raysPosAttr);
    geo.setAttribute('color', this.raysColorAttr);

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.raysLineSegments = new THREE.LineSegments(geo, mat);
    this.raysLineSegments.frustumCulled = false;
    this.raysLineSegments.renderOrder = 6;
    this.scene.add(this.raysLineSegments);
  }

  private orientConeAlongDirection(
    cone: THREE.Mesh,
    origin: THREE.Vector3,
    dirNormalized: THREE.Vector3
  ) {
    // Cone extends along local -Y, so align local -Y with dirNormalized => local +Y with -dirNormalized
    cone.position.copy(origin);
    _vTmp.copy(dirNormalized).negate();
    _quat.setFromUnitVectors(_vUp, _vTmp);
    cone.quaternion.copy(_quat);
  }

  private updateLightRays(
    occluderPos: THREE.Vector3,
    occluderRadius: number,
    extendLength: number,
    sunAnchorScale = 1.0
  ) {
    _vDir.copy(occluderPos).sub(SUN_POS);
    const dist = _vDir.length();
    if (dist < 0.1) return;
    _vDir.divideScalar(dist);

    // Align the 2D ray cross-section perpendicular to both the Sun->Occluder axis
    // and the camera view vector so the 4 rays always stay crisp and tidy from any 3D angle
    _vTmp.copy(this.camera.position).sub(occluderPos);
    _vPerp1.crossVectors(_vDir, _vTmp);
    if (_vPerp1.lengthSq() < 0.001) {
      _vPerp1.crossVectors(_vDir, _vUp);
      if (_vPerp1.lengthSq() < 0.001) _vPerp1.set(0, 0, 1);
    }
    _vPerp1.normalize();

    const sunEffectiveR = SUN_RADIUS * sunAnchorScale;
    const posArr = this.raysPosAttr.array as Float32Array;
    const colArr = this.raysColorAttr.array as Float32Array;

    let vIdx = 0;

    // 2 Primary Umbra Tangent Rays (top/bottom silhouette limbs)
    for (let s = -1; s <= 1; s += 2) {
      const sx = SUN_POS.x + _vPerp1.x * sunEffectiveR * s + _vDir.x * (SUN_RADIUS * 0.25);
      const sy = SUN_POS.y + _vPerp1.y * sunEffectiveR * s + _vDir.y * (SUN_RADIUS * 0.25);
      const sz = SUN_POS.z + _vPerp1.z * sunEffectiveR * s + _vDir.z * (SUN_RADIUS * 0.25);

      const ox = occluderPos.x + _vPerp1.x * occluderRadius * s;
      const oy = occluderPos.y + _vPerp1.y * occluderRadius * s;
      const oz = occluderPos.z + _vPerp1.z * occluderRadius * s;

      const rdx = ox - sx;
      const rdy = oy - sy;
      const rdz = oz - sz;
      const rLen = Math.hypot(rdx, rdy, rdz) || 1;
      const totalLen = rLen + extendLength;

      const ex = sx + (rdx / rLen) * totalLen;
      const ey = sy + (rdy / rLen) * totalLen;
      const ez = sz + (rdz / rLen) * totalLen;

      // Vertex A (Sun limb)
      posArr[vIdx * 3] = sx;
      posArr[vIdx * 3 + 1] = sy;
      posArr[vIdx * 3 + 2] = sz;
      colArr[vIdx * 3] = 0.98;
      colArr[vIdx * 3 + 1] = 0.82;
      colArr[vIdx * 3 + 2] = 0.28;
      vIdx++;

      // Vertex B (Shadow tip)
      posArr[vIdx * 3] = ex;
      posArr[vIdx * 3 + 1] = ey;
      posArr[vIdx * 3 + 2] = ez;
      colArr[vIdx * 3] = 0.82;
      colArr[vIdx * 3 + 1] = 0.48;
      colArr[vIdx * 3 + 2] = 0.1;
      vIdx++;
    }

    // 2 Subtle Penumbra Crossing Rays (narrower, softer, stopping neatly)
    const penumbraSunR = sunEffectiveR * 0.72;
    for (let s = -1; s <= 1; s += 2) {
      const sx = SUN_POS.x + _vPerp1.x * penumbraSunR * s + _vDir.x * (SUN_RADIUS * 0.35);
      const sy = SUN_POS.y + _vPerp1.y * penumbraSunR * s + _vDir.y * (SUN_RADIUS * 0.35);
      const sz = SUN_POS.z + _vPerp1.z * penumbraSunR * s + _vDir.z * (SUN_RADIUS * 0.35);

      const ox = occluderPos.x - _vPerp1.x * occluderRadius * s;
      const oy = occluderPos.y - _vPerp1.y * occluderRadius * s;
      const oz = occluderPos.z - _vPerp1.z * occluderRadius * s;

      const rdx = ox - sx;
      const rdy = oy - sy;
      const rdz = oz - sz;
      const rLen = Math.hypot(rdx, rdy, rdz) || 1;
      const totalLen = rLen + extendLength * 0.82;

      const ex = sx + (rdx / rLen) * totalLen;
      const ey = sy + (rdy / rLen) * totalLen;
      const ez = sz + (rdz / rLen) * totalLen;

      posArr[vIdx * 3] = sx;
      posArr[vIdx * 3 + 1] = sy;
      posArr[vIdx * 3 + 2] = sz;
      colArr[vIdx * 3] = 0.72;
      colArr[vIdx * 3 + 1] = 0.62;
      colArr[vIdx * 3 + 2] = 0.3;
      vIdx++;

      posArr[vIdx * 3] = ex;
      posArr[vIdx * 3 + 1] = ey;
      posArr[vIdx * 3 + 2] = ez;
      colArr[vIdx * 3] = 0.28;
      colArr[vIdx * 3 + 1] = 0.36;
      colArr[vIdx * 3 + 2] = 0.5;
      vIdx++;
    }

    this.raysPosAttr.needsUpdate = true;
    this.raysColorAttr.needsUpdate = true;
  }

  private updateCelestialKinematics(delta: number) {
    // 1. Advance Moon orbital angle when playing
    if (this.config.isPlaying && !this.isDraggingMoon && delta > 0) {
      this.internalAngle = (this.internalAngle + delta * 18 * this.config.speed) % 360;
      if (Math.abs(this.internalAngle - this.lastReportedAngle) > 0.35) {
        this.lastReportedAngle = this.internalAngle;
        this.callbacks.onMoonAngleChange(this.internalAngle);
      }
    }

    // 2. Smoothly damp orbital inclination tilt (0° vs 5.14°)
    const targetTilt =
      this.config.moonInclination > 0
        ? THREE.MathUtils.degToRad(VISUAL_TILT_DEG)
        : 0;
    this.currentTiltRad =
      delta > 0
        ? THREE.MathUtils.damp(this.currentTiltRad, targetTilt, 6.5, delta)
        : targetTilt;

    // Tilt orbital plane around Z-axis so at 0° (New Moon, -X) Moon rises up (+Y)
    // and at 180° (Full Moon, +X) Moon dips down (-Y), visibly missing the shadow axis!
    this.moonOrbitTiltGroup.rotation.z = -this.currentTiltRad;
    this.nodeMarkersGroup.visible =
      this.config.showOrbitPath && this.currentTiltRad > 0.02;
    this.orbitGroup.visible = this.config.showOrbitPath;

    // 3. Compute 3D Moon world coordinates
    const angleRad = THREE.MathUtils.degToRad(this.internalAngle);
    const localX = -Math.cos(angleRad) * MOON_ORBIT_RADIUS;
    const localZ = Math.sin(angleRad) * MOON_ORBIT_RADIUS;
    // Apply tilt around Z-axis
    const tiltedX = localX * Math.cos(this.currentTiltRad);
    const tiltedY = -localX * Math.sin(this.currentTiltRad);

    _vMoon.set(EARTH_POS.x + tiltedX, EARTH_POS.y + tiltedY, EARTH_POS.z + localZ);
    this.moonGroup.position.copy(_vMoon);

    // Tidally lock Moon face towards Earth & billboard Moon drag ring toward camera
    this.moonMesh.lookAt(EARTH_POS);
    this.moonDragRing.lookAt(this.camera.position);

    // Animate planet & sun rotations
    const rotDelta = Math.min(delta, 0.05);
    this.earthMesh.rotation.y += rotDelta * 0.22;
    this.earthCloudsMesh.rotation.y += rotDelta * 0.29;
    this.sunMesh.rotation.y += rotDelta * 0.05;
    this.textures.sunColor.offset.x = (this.textures.sunColor.offset.x + rotDelta * 0.008) % 1;

    // Update Earth's analytical solar eclipse shadow uniform
    this.earthShadowUniforms.uMoonPos.value.copy(_vMoon);
    this.earthShadowUniforms.uEclipseEnabled.value =
      this.config.showUmbraPenumbra ? 1.0 : 0.0;

    // 4. Update 3D Volumetric Shadow Cones
    // Earth's shadow cone always points away from Sun (+X)
    _vDir.copy(EARTH_POS).sub(SUN_POS).normalize();
    this.orientConeAlongDirection(this.earthUmbraCone, EARTH_POS, _vDir);
    this.orientConeAlongDirection(this.earthPenumbraCone, EARTH_POS, _vDir);

    // Moon's shadow cone points away from Sun through Moon
    _vDir.copy(_vMoon).sub(SUN_POS).normalize();
    this.orientConeAlongDirection(this.moonUmbraCone, _vMoon, _vDir);
    this.orientConeAlongDirection(this.moonPenumbraCone, _vMoon, _vDir);

    const isSolarSide =
      Math.abs(this.internalAngle) < 35 || Math.abs(this.internalAngle - 360) < 35;
    const isLunarSide = Math.abs(this.internalAngle - 180) < 35;

    this.earthUmbraCone.visible = this.config.showUmbraPenumbra;
    this.earthPenumbraCone.visible = this.config.showUmbraPenumbra;

    // Show Moon shadow cones whenever Moon is on Solar side or in solar_eclipse mode
    const showMoonShadow =
      this.config.showUmbraPenumbra &&
      (this.config.mode === 'solar_eclipse' || isSolarSide);
    this.moonUmbraCone.visible = showMoonShadow;
    this.moonPenumbraCone.visible = showMoonShadow;

    // 5. Blood Moon Calculation (when Moon enters Earth's 3D Umbra cone!)
    // Compute perpendicular distance of Moon center from Earth's shadow axis (+X from EARTH_POS)
    const behindEarth = _vMoon.x - EARTH_POS.x;
    let umbraFactor = 0;
    let penumbraFactor = 0;
    if (behindEarth > 1.2) {
      const radialDist = Math.hypot(_vMoon.y - EARTH_POS.y, _vMoon.z - EARTH_POS.z);
      // Tapered Earth umbra radius at Moon's distance behind Earth
      const earthUmbraLen = 19.8;
      const umbraRadiusAtMoon = Math.max(
        0.15,
        EARTH_RADIUS * (1 - behindEarth / earthUmbraLen)
      );
      const penumbraRadiusAtMoon = EARTH_RADIUS * 1.65;

      if (radialDist < umbraRadiusAtMoon + MOON_RADIUS * 0.45) {
        umbraFactor = THREE.MathUtils.clamp(
          1 - (radialDist - umbraRadiusAtMoon * 0.4) / (umbraRadiusAtMoon * 0.9),
          0,
          1
        );
      } else if (radialDist < penumbraRadiusAtMoon) {
        penumbraFactor = THREE.MathUtils.clamp(
          1 - (radialDist - umbraRadiusAtMoon) / (penumbraRadiusAtMoon - umbraRadiusAtMoon),
          0,
          1
        );
      }
    }

    if (umbraFactor > 0.01) {
      _colorTmp.copy(_colorNormalMoon).lerp(_colorBloodMoon, umbraFactor);
      this.moonMat.color.copy(_colorTmp);
      this.moonMat.emissive.copy(_colorBlack).lerp(_colorBloodEmissive, umbraFactor);
      this.moonMat.emissiveIntensity = umbraFactor * 0.85;
      (this.moonBloodHalo.material as THREE.SpriteMaterial).opacity = umbraFactor * 0.55;
    } else if (penumbraFactor > 0.01) {
      _colorTmp.copy(_colorNormalMoon).lerp(_colorPenumbraMoon, penumbraFactor * 0.65);
      this.moonMat.color.copy(_colorTmp);
      this.moonMat.emissive.copy(_colorBlack);
      this.moonMat.emissiveIntensity = 0;
      (this.moonBloodHalo.material as THREE.SpriteMaterial).opacity = 0;
    } else {
      this.moonMat.color.copy(_colorNormalMoon);
      this.moonMat.emissive.copy(_colorBlack);
      this.moonMat.emissiveIntensity = 0;
      (this.moonBloodHalo.material as THREE.SpriteMaterial).opacity = 0;
    }

    // 6. Update 3D Optical Light Rays (compact & neat, stopping cleanly at target planet)
    this.raysLineSegments.visible = this.config.showRays;
    if (this.config.showRays) {
      if (this.config.mode === 'solar_eclipse' && !isLunarSide) {
        this.updateLightRays(_vMoon, MOON_RADIUS, 5.1, 0.78);
      } else {
        this.updateLightRays(EARTH_POS, EARTH_RADIUS, 8.6, 0.92);
      }
    }
  }

  private projectToScreen(worldPos: THREE.Vector3, out: { x: number; y: number; visible: boolean }) {
    _vTmp.copy(worldPos).project(this.camera);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    out.visible = _vTmp.z > -1 && _vTmp.z < 1;
    out.x = ((_vTmp.x + 1) * 0.5) * width;
    out.y = ((-_vTmp.y + 1) * 0.5) * height;
  }

  private emitProjectedLabels() {
    const sunLabel = { id: 'sun', x: 0, y: 0, visible: false };
    const earthLabel = { id: 'earth', x: 0, y: 0, visible: false };
    const moonLabel = { id: 'moon', x: 0, y: 0, visible: false };
    const umbraLabel = { id: 'umbra', x: 0, y: 0, visible: false };
    const penumbraLabel = { id: 'penumbra', x: 0, y: 0, visible: false };

    _vSun.copy(SUN_POS).add(_vTmp2.set(0, -(SUN_RADIUS + 0.9), 0));
    this.projectToScreen(_vSun, sunLabel);

    _vEarth.copy(EARTH_POS).add(_vTmp2.set(0, -(EARTH_RADIUS + 0.75), 0));
    this.projectToScreen(_vEarth, earthLabel);

    _vTmp2.copy(this.moonGroup.position);
    _vTmp2.y += MOON_RADIUS + 0.6;
    this.projectToScreen(_vTmp2, moonLabel);

    // Position Umbra & Penumbra labels dynamically based on active mode
    const isSolarMode = this.config.mode === 'solar_eclipse';
    if (isSolarMode) {
      const isNearSolar =
        Math.abs(this.internalAngle) < 20 || Math.abs(this.internalAngle - 360) < 20;
      if (isNearSolar && this.config.showUmbraPenumbra) {
        _vTmp2.copy(this.moonGroup.position).lerp(EARTH_POS, 0.52);
        _vTmp2.y += 0.55;
        this.projectToScreen(_vTmp2, umbraLabel);

        _vTmp2.copy(this.moonGroup.position).lerp(EARTH_POS, 0.52);
        _vTmp2.y -= 1.65;
        this.projectToScreen(_vTmp2, penumbraLabel);
      }
    } else {
      const isNearLunar = Math.abs(this.internalAngle - 180) < 24;
      if (isNearLunar && this.config.showUmbraPenumbra) {
        _vTmp2.set(EARTH_POS.x + 4.4, EARTH_POS.y + 0.6, EARTH_POS.z);
        this.projectToScreen(_vTmp2, umbraLabel);

        _vTmp2.set(EARTH_POS.x + 6.8, EARTH_POS.y - 2.9, EARTH_POS.z);
        this.projectToScreen(_vTmp2, penumbraLabel);
      }
    }

    this.callbacks.onLabelsUpdate({
      sun: sunLabel,
      earth: earthLabel,
      moon: moonLabel,
      umbra: umbraLabel,
      penumbra: penumbraLabel,
    });
  }

  private updatePointerNDC(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const moonHits = this.raycaster.intersectObject(this.moonHitProxy, false);
    if (moonHits.length > 0) {
      this.isDraggingMoon = true;
      this.controls.enabled = false;
      this.cameraTransitionActive = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      (this.moonDragRing.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
      (this.moonDragRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
      this.renderer.domElement.setPointerCapture(e.pointerId);
    }
  }

  private onPointerMove(e: PointerEvent) {
    this.updatePointerNDC(e);

    if (this.isDraggingMoon) {
      // Intersect pointer ray with the Moon's tilted orbital plane through EARTH_POS
      _planeNormal.set(Math.sin(this.currentTiltRad), Math.cos(this.currentTiltRad), 0).normalize();
      _planeOrbit.setFromNormalAndCoplanarPoint(_planeNormal, EARTH_POS);

      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(_planeOrbit, _vRayHit)) {
        const dx = EARTH_POS.x - _vRayHit.x;
        const dz = _vRayHit.z - EARTH_POS.z;
        let newAngle = THREE.MathUtils.radToDeg(Math.atan2(dz, dx));
        if (newAngle < 0) newAngle += 360;
        this.internalAngle = newAngle;
        this.lastReportedAngle = newAngle;
        this.callbacks.onMoonAngleChange(newAngle);
      }
      return;
    }

    // Throttled hover raycast (20fps max)
    const now = performance.now();
    if (now - this.lastHoverRaycast < 48) return;
    this.lastHoverRaycast = now;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      [this.moonHitProxy, this.earthMesh, this.sunMesh],
      false
    );

    const rect = this.renderer.domElement.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    if (hits.length > 0) {
      const body = hits[0].object.userData.body as 'sun' | 'earth' | 'moon';
      this.renderer.domElement.style.cursor = body === 'moon' ? 'grab' : 'pointer';
      this.callbacks.onHoverBody(body, relX, relY);
    } else {
      this.renderer.domElement.style.cursor = 'move';
      this.callbacks.onHoverBody(null, relX, relY);
    }
  }

  private onPointerUp(e: PointerEvent) {
    if (this.isDraggingMoon) {
      this.isDraggingMoon = false;
      this.renderer.domElement.style.cursor = 'move';
      (this.moonDragRing.material as THREE.MeshBasicMaterial).color.setHex(0x94a3b8);
      (this.moonDragRing.material as THREE.MeshBasicMaterial).opacity = 0.38;
      try {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    this.controls.enabled = true;
  }

  private handleResize() {
    if (this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop() {
    this.clock.start();
    const animate = () => {
      if (this.isDisposed) return;
      this.rafId = requestAnimationFrame(animate);

      const delta = Math.min(this.clock.getDelta(), 0.1);

      // Smooth damped camera preset transitions
      if (this.cameraTransitionActive) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.targetCamPos.x,
          5.5,
          delta
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.targetCamPos.y,
          5.5,
          delta
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.targetCamPos.z,
          5.5,
          delta
        );

        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.targetLookAt.x,
          5.5,
          delta
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.targetLookAt.y,
          5.5,
          delta
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.targetLookAt.z,
          5.5,
          delta
        );

        if (
          this.camera.position.distanceTo(this.targetCamPos) < 0.04 &&
          this.controls.target.distanceTo(this.targetLookAt) < 0.04
        ) {
          this.cameraTransitionActive = false;
        }
      }

      this.controls.update();
      this.updateCelestialKinematics(delta);
      this.renderer.render(this.scene, this.camera);
      this.emitProjectedLabels();
    };
    this.rafId = requestAnimationFrame(animate);
  }

  public dispose() {
    this.isDisposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);
    window.removeEventListener('blur', this.boundWindowBlur);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.controls.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
