/* ============================================================
   card3d.js — 首页会籍视图的 3D 会员卡（Blender GLB + three.js）
   加载成功后覆盖静态卡面；CDN 或 WebGL 不可用时自动保留原图
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const host = document.querySelector('.vault-card');
if (host && host.querySelector('.inner')) init(host);

function init(host) {
  const inner = host.querySelector('.inner');
  const img = inner.querySelector('img');
  if (!img) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  } catch (e) {
    return;           // 无 WebGL：保留静态图
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.className = 'card3d';
  inner.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.15;

  const camera = new THREE.PerspectiveCamera(34, 496 / 314, 0.1, 400);
  camera.position.set(0, 0, 21);

  const key = new THREE.DirectionalLight(0xfff3d6, 1.5);
  key.position.set(9, 12, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.7);
  rim.position.set(-12, -6, 8);
  scene.add(rim);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const state = { rx: 0.16, ry: -0.12, vx: 0, vy: 0, drag: false, px: 0, py: 0, ready: false };

  const loader = new GLTFLoader();
  loader.load('assets/models/member-card.glb', (gltf) => {
    const card = gltf.scene;
    /* glTF 不携带 Blender 程序化渐变，导出后底色会变白：
       这里按材质名重新赋金色与金属参数，避免卡面发白 */
    card.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('goldcard') >= 0) {
          m.color.setHex(0xC7A02A); m.metalness = 0.72; m.roughness = 0.36; m.envMapIntensity = 0.95;
        } else if (n.indexOf('frame') >= 0) {
          m.color.setHex(0xF1E1A6); m.metalness = 0.9; m.roughness = 0.24; m.envMapIntensity = 0.9;
        } else if (n.indexOf('chip') >= 0) {
          m.color.setHex(0xE4CB7C); m.metalness = 0.9; m.roughness = 0.22; m.envMapIntensity = 0.9;
        } else if (n.indexOf('brand') >= 0) {
          m.color.setHex(0x241906); m.metalness = 0.45; m.roughness = 0.44; m.envMapIntensity = 0.7;
        } else if (n.indexOf('emboss') >= 0) {
          m.color.setHex(0x4A3310); m.metalness = 0.5; m.roughness = 0.42; m.envMapIntensity = 0.75;
        } else {
          m.color.setHex(0x8E6E18); m.metalness = 0.6; m.roughness = 0.44; m.envMapIntensity = 0.8;
        }
        m.needsUpdate = true;
      });
    });
    /* 归一化到画幅：卡宽 8.56 单位，缩放到视野内合适大小 */
    const box = new THREE.Box3().setFromObject(card);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = 15.4 / size.x;
    card.scale.setScalar(s);
    box.setFromObject(card);
    const c = new THREE.Vector3();
    box.getCenter(c);
    card.position.sub(c);
    pivot.add(card);

    state.ready = true;
    canvas.classList.add('ready');
    inner.classList.add('has3d');
    resize();
    animate();
  }, undefined, () => {
    canvas.remove();     // 加载失败：保留静态图
  });

  /* 拖拽旋转 + 惯性 + 空闲自转 */
  canvas.addEventListener('pointerdown', (e) => {
    state.drag = true;
    state.px = e.clientX;
    state.py = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    state.vx = state.vy = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.drag) return;
    const dx = e.clientX - state.px;
    const dy = e.clientY - state.py;
    state.px = e.clientX;
    state.py = e.clientY;
    /* 全向自由旋转：不做角度钳制，可连续拖出画布转过 360° */
    state.ry += dx * 0.012;
    state.rx += dy * 0.010;
    state.vy = dx * 0.012;
    state.vx = dy * 0.010;
  });
  const endDrag = () => {
    state.drag = false;
    canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  function resize() {
    const w = inner.clientWidth || 496;
    const h = inner.clientHeight || Math.round(w * 314 / 496);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(inner);
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function animate() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!inner.offsetParent || document.hidden) {   // 视图隐藏时跳过渲染
      requestAnimationFrame(animate);
      return;
    }
    if (!state.drag) {
      state.ry += state.vy;
      state.rx += state.vx;
      state.vy *= 0.965;
      state.vx *= 0.965;
    }
    const t = clock.elapsedTime;
    const idle = state.drag ? 0 : 1;   // 空闲才轻微摆动，不干扰用户旋转
    pivot.rotation.y = state.ry + Math.sin(t * 0.5) * 0.12 * idle;
    pivot.rotation.x = state.rx + Math.sin(t * 0.37) * 0.02 * idle;
    pivot.position.y = Math.sin(t * 0.9) * 0.05;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
}
