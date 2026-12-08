/* ============================================================
   slot3d.js — 首页老虎机介绍区的 3D 机台（Blender GLB + three.js）
   加载成功后覆盖静态渲染图；CDN 或 WebGL 不可用时自动保留原图
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const host = document.querySelector('.slot-stage');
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
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.className = 'slot3d';
  inner.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(34, 900 / 1100, 0.1, 400);
  camera.position.set(0, 0, 24);

  const key = new THREE.DirectionalLight(0xfff3d6, 1.4);
  key.position.set(9, 12, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.6);
  rim.position.set(-12, -6, 8);
  scene.add(rim);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const state = { rx: 0.06, ry: -0.35, vx: 0, vy: 0, auto: 0, drag: false, px: 0, py: 0, ready: false };

  new GLTFLoader().load('assets/models/slot-machine.glb', (gltf) => {
    const machine = gltf.scene;
    /* 材质为纯色 Principled 导出，glTF 完整携带；仅微调金属反射强度 */
    machine.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('chrome') >= 0) { m.metalness = 0.9; m.roughness = 0.22; m.envMapIntensity = 0.9; }
        else if (n.indexOf('gold') >= 0) { m.metalness = 0.75; m.roughness = 0.32; m.envMapIntensity = 0.9; }
        else { m.envMapIntensity = 0.7; }
        m.needsUpdate = true;
      });
    });
    /* 归一化：机台高约 1.94 单位，缩放到画幅内合适大小 */
    const box = new THREE.Box3().setFromObject(machine);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = 9.8 / size.y;
    machine.scale.setScalar(s);
    box.setFromObject(machine);
    const c = new THREE.Vector3();
    box.getCenter(c);
    machine.position.sub(c);
    pivot.add(machine);

    state.ready = true;
    canvas.classList.add('ready');
    inner.classList.add('has3d');
    resize();
    animate();
  }, undefined, () => {
    canvas.remove();     // 加载失败：保留静态图
  });

  /* 拖拽旋转 + 惯性 + 空闲缓慢自转 */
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
    const w = inner.clientWidth || 450;
    const h = inner.clientHeight || Math.round(w * 1100 / 900);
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
      state.auto += dt * 0.22;                      // 空闲缓慢自转展示各面
    }
    const t = clock.elapsedTime;
    pivot.rotation.y = state.ry + state.auto;
    pivot.rotation.x = state.rx + Math.sin(t * 0.37) * 0.015 * (state.drag ? 0 : 1);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
}