/* ------------------------------------------------------------------ */
/*  hero3d.js — the generated sunglasses PHOTO rendered as a real 3D    */
/*  object: a subtly-curved, textured mesh that floats, tilts in true   */
/*  perspective toward the cursor, catches a sweeping sheen, and that    */
/*  the camera dives into (toward one lens) on scroll. Fully reversible. */
/* ------------------------------------------------------------------ */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group,
  PlaneGeometry, Mesh, MeshBasicMaterial,
  TextureLoader, SRGBColorSpace, Sprite, SpriteMaterial,
  CanvasTexture, AdditiveBlending,
} from 'three';

export function initHero3D({ mount, src, reduce }) {
  if (!mount) return null;

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  mount.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  const CAM_Z = 9;
  camera.position.set(0, 0, CAM_Z);

  const glasses = new Group();
  scene.add(glasses);

  /* ---- textured, gently-curved plane built once the image loads ---- */
  const W = 6;                 // world width of the plane
  let H = W * 768 / 1376;      // updated to the real texture aspect on load
  let LENS_X = 0.12 * W;       // right-lens centre ≈ 62% of width → world X
  let mesh = null;

  new TextureLoader().load(src, (tex) => {
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy?.() || 1;
    H = W * (tex.image.height / tex.image.width);

    // a plane with a shallow cylindrical bend so rotation reveals real depth
    const geo = new PlaneGeometry(W, H, 48, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, -0.5 * (x / (W / 2)) * (x / (W / 2)));   // bend toward camera at edges
    }
    geo.computeVertexNormals();

    mesh = new Mesh(geo, new MeshBasicMaterial({ map: tex, transparent: true }));
    glasses.add(mesh);
  });

  /* ---- sweeping sheen (a soft additive glint that rakes across) ---- */
  const glintCanvas = document.createElement('canvas');
  glintCanvas.width = glintCanvas.height = 128;
  const gc = glintCanvas.getContext('2d');
  const grad = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = grad; gc.fillRect(0, 0, 128, 128);
  const glint = new Sprite(new SpriteMaterial({
    map: new CanvasTexture(glintCanvas), blending: AdditiveBlending,
    transparent: true, opacity: 0, depthWrite: false,
  }));
  glint.scale.set(2.2, 1.6, 1);
  glint.position.z = 0.4;
  glasses.add(glint);

  /* ---- sizing ---- */
  function resize() {
    const w = mount.clientWidth, h = mount.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  /* ---- interaction ---- */
  let dive = 0;
  let tmx = 0, tmy = 0, mx = 0, my = 0;
  if (!reduce) {
    addEventListener('pointermove', (e) => {
      tmx = (e.clientX / innerWidth - 0.5) * 2;
      tmy = (e.clientY / innerHeight - 0.5) * 2;
    });
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);   // smootherstep

  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = now * 0.001;
    mx += (tmx - mx) * 0.05;
    my += (tmy - my) * 0.05;

    const calm = 1 - dive;
    const pe = ease(Math.min(dive / 0.9, 1));

    // idle float + perspective tilt (true 3D rotation of the mesh)
    glasses.position.set(0, Math.sin(t * 0.6) * 0.08 * calm, 0);
    glasses.rotation.y = (Math.sin(t * 0.4) * 0.12 + mx * 0.35) * calm;
    glasses.rotation.x = (Math.sin(t * 0.3) * 0.05 - my * 0.22) * calm;

    // sheen rakes across the lenses, strongest near the top
    const c = (t * 0.45) % 1;
    glint.position.x = lerp(-W * 0.4, W * 0.4, c);
    glint.position.y = H * 0.06;
    glint.material.opacity = Math.max(0, Math.sin(c * Math.PI)) ** 2 * 0.5 * (0.4 + calm * 0.6);

    // CAMERA DIVE toward the right lens
    camera.position.x = lerp(0, LENS_X, pe);
    camera.position.y = lerp(0, 0.02, pe);
    camera.position.z = lerp(CAM_Z, 0.62, pe);
    camera.lookAt(lerp(0, LENS_X, pe), 0, 0.1);

    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    setDive(v) { dive = Math.max(0, Math.min(1, v)); },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    },
  };
}
