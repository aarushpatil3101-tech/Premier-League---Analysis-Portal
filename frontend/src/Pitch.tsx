import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";

export type Mover = { id: number; name: string; team: string; liveEur: number; changeEur: number };

export default function Pitch({ movers, onSelect }: { movers: Mover[]; onSelect: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    box.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const world = new THREE.Group();
    scene.add(world);

    const line = (points: [number, number][]) => world.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, 0, z))),
      new THREE.LineBasicMaterial({ color: 0xff8a6e, transparent: true, opacity: 0.6 })));
    const rect = (x1: number, z1: number, x2: number, z2: number) =>
      line([[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, z1]]);
    rect(-8, -5, 8, 5); rect(-8, -2.5, -5.5, 2.5); rect(5.5, -2.5, 8, 2.5);
    line([[0, -5], [0, 5]]);
    line(Array.from({ length: 49 }, (_, i) => [1.5 * Math.cos(i / 7.64), 1.5 * Math.sin(i / 7.64)]));

    const biggest = Math.max(...movers.map((m) => Math.abs(m.changeEur)), 1);
    const bars = movers.map((m, i) => {
      const up = m.changeEur > 0;
      const height = 0.4 + (Math.abs(m.changeEur) / biggest) * 2.6;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, height, 24).translate(0, height / 2, 0),
        new THREE.MeshBasicMaterial({ color: up ? 0x3ddc97 : 0xff5a36, transparent: true, opacity: 0.85 }));
      bar.position.set((up ? -1 : 1) * (1.6 + (i % 5) * 1.3), 0, ((i * 2) % 5) * 1.8 - 3.6);
      bar.userData.id = m.id;
      const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 64 });
      const ctx = canvas.getContext("2d")!;
      ctx.font = "600 30px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText(m.name.split(" ").at(-1)!, 128, 42);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
      label.scale.set(2.4, 0.6, 1); label.position.y = height + 0.35;
      bar.add(label); world.add(bar);
      gsap.from(bar.scale, { y: 0.01, duration: 1.4, delay: i * 0.08, ease: "elastic.out(1,0.6)" });
      return bar;
    });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = box;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const d = Math.max(1, 1.9 / camera.aspect);
      camera.position.set(0, 9 * d, 13 * d);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    const watcher = new ResizeObserver(resize);
    watcher.observe(box);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setAnimationLoop((t) => {
      world.rotation.y = still ? 0 : Math.sin(t / 4000) * 0.22;
      renderer.render(scene, camera);
    });
    const click = (e: MouseEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObjects(bars, false)[0];
      if (hit) onSelect(hit.object.userData.id);
    };
    renderer.domElement.addEventListener("click", click);
    return () => { watcher.disconnect(); renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  }, [movers]);
  return <div ref={ref} className="pitch" />;
}
