import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { colors, labels } from "./common";

// The XZ plane preserves the schematic. Height is illustrative, never an elevation.
function buildScene(layout, frame, node) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe5f0ef);
  const camera = new THREE.OrthographicCamera(-370, 370, 195, -195, 1, 3000);
  camera.position.set(85, 535, 430);
  const sun = new THREE.DirectionalLight(0xfff9ec, 2.5);
  sun.position.set(-250, 520, 270);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8d2da, 2));
  const moves = [];
  const point = ([x, z], h = 0) => new THREE.Vector3(x - 355, h, z - 183);
  const axis = new THREE.Vector3(0, 1, 0);
  const materials = new Map();
  function mesh(geometry, color, center) {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.13 }),
      );
    const shape = new THREE.Mesh(geometry, materials.get(color));
    shape.position.copy(center);
    scene.add(shape);
    return shape;
  }
  function label(text, pos, color) {
    const canvas = document.createElement("canvas");
    canvas.width = 216;
    canvas.height = 76;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(2, 2, 212, 72, 18);
    ctx.fill();
    ctx.font = "bold 43px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "white";
    ctx.fillText(text, 108, 37);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
    badge.position.copy(pos);
    badge.scale.set(66, 23, 1);
    badge.renderOrder = 2;
    scene.add(badge);
  }
  function cylinder(a, b, r, color, cut = false) {
    const vector = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(
      r,
      r,
      vector.length(),
      24,
      1,
      cut,
      cut ? Math.PI / 2 : 0,
      cut ? Math.PI : Math.PI * 2,
    );
    const object = mesh(geometry, color, a.clone().lerp(b, 0.5));
    object.quaternion.setFromUnitVectors(axis, vector.normalize());
    if (cut) {
      object.material.side = THREE.DoubleSide;
      const normal = axis.clone().applyQuaternion(object.quaternion.clone().invert());
      object.rotateY(Math.atan2(-normal.x, -normal.z) - Math.PI);
    }
    return object;
  }
  mesh(new THREE.BoxGeometry(717, 14, 367), 0xc1d9d2, new THREE.Vector3(0, -30, 0));
  const grid = new THREE.GridHelper(720, 24, 0xa9c7c2, 0xb2cdca);
  grid.scale.z = 0.51;
  grid.position.y = -22;
  scene.add(grid);
  // Above-ground landmarks and a status indicator, separate from the INP topology.
  const xyz = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = (x, y, z, w, h, d, color) =>
    mesh(new THREE.BoxGeometry(w, h, d), color, xyz(x, y, z));
  function house(x, z, scale) {
    const h = scale * 36;
    box(x, -22 + h / 2, z, 58, h, 46, 0xf4f3e9);
    for (const side of [-1, 1]) {
      box(x + side * 15, h - 15, z, 38, 5, 54, 0x24506a).rotation.z = -side * 0.48;
      box(x + side * 17, -22 + 0.56 * h, z + 23, 10, 12, 2, 0x59b4c9);
    }
    box(x, -11, z + 23, 12, 22, 2, 0x3a6973);
    const tree = xyz(x - 48, 4, z + 9);
    cylinder(xyz(tree.x, -22, tree.z), tree, 4, 0x6c644f);
    mesh(new THREE.IcosahedronGeometry(16, 1), 0x3c9280, tree).scale.y = 1.5;
  }
  house(-242, -110, 1);
  house(-124, -110, 1.3);
  const status = frame.nodes[node]?.status || "unknown";
  if (layout.points[node]) {
    const x = 203,
      z = 110;
    const steel = 0x456177;
    cylinder(xyz(x, -21, z), xyz(x, 56, z), 10, steel);
    cylinder(xyz(x, 50, z), xyz(x + 54, 50, z), 10, steel);
    cylinder(xyz(x + 45, 50, z), xyz(x + 45, 29, z), 10, steel);
    cylinder(xyz(x, 56, z), xyz(x, 74, z), 4, steel);
    box(x, 74, z, 38, 6, 9, 0x226d80);
    cylinder(xyz(x + 45, -22, z), xyz(x + 45, -20, z), 28, 0x94b3ba);
    if (["ok", "weak", "short"].includes(status)) {
      const r = status === "ok" ? 5 : 2;
      cylinder(xyz(x + 45, 29, z), xyz(x + 45, -19, z), r, 0x0088df);
      for (let i = 0; i < 3; i++) {
        const ripple = mesh(new THREE.TorusGeometry(11, 1.5, 6, 24), 0x33c4ef, xyz(x + 45, -18, z));
        ripple.rotation.x = Math.PI / 2;
        moves.push((time) => ripple.scale.setScalar(0.5 + 1.7 * ((time + i / 3) % 1)));
      }
    }
    label(node, xyz(x, 9, z + 49), colors[status] || "#486274");
  }
  for (const part of layout.segments) {
    const start = point(part.a),
      end = point(part.b);
    const length = start.distanceTo(end);
    const color = part.closed ? 0x99abb1 : part.direction ? 0x007ebd : 0xbad2d8;
    cylinder(start, end, 11, color);
    cylinder(start, end, 15, 0x42637a, true);
    for (const fraction of [0.045, 0.955]) {
      cylinder(
        start.clone().lerp(end, fraction - 0.016),
        start.clone().lerp(end, fraction + 0.016),
        16,
        0x65869a,
      );
    }
    if (part.direction) {
      const vector = end.clone().sub(start).normalize().multiplyScalar(part.direction);
      const count = Math.max(1, Math.floor(length / 52));
      for (let i = 0; i < count; i++) {
        const arrow = mesh(new THREE.ConeGeometry(5, 14, 12), 0x98ffff, start);
        arrow.quaternion.setFromUnitVectors(axis, vector);
        moves.push((time) => {
          const fraction = ((i + 0.5) / count + (part.direction * time * 48) / length + 1e4) % 1;
          arrow.position.lerpVectors(start, end, fraction);
          arrow.position.y = 12;
        });
      }
    }
  }
  for (const [id, pos] of Object.entries(layout.points)) {
    mesh(
      new THREE.SphereGeometry(16, 18, 14),
      colors[frame.nodes[id]?.status] || 0x596e80,
      point(pos),
    );
    if (id === node) {
      label(
        id,
        point(pos).add(new THREE.Vector3(layout.points.n159 ? 61 : 0, 28, -29)),
        frame.nodes[id]?.status === "out" ? "#9e2431" : "#00655e",
      );
      const ring = mesh(
        new THREE.TorusGeometry(24, 3, 8, 36),
        colors[status] || 0x596e80,
        point(pos, -16),
      );
      ring.rotation.x = Math.PI / 2;
    }
  }
  const repair = layout.segments.filter((p) => ["p123", "p257"].includes(p.link.id));
  if (repair.length) {
    const center = point(repair[0].a).lerp(point(repair.at(-1).b), 0.5);
    label(repair[0].link.id, center.add(new THREE.Vector3(0, 30, 52)), "#9c470e");
  }
  for (const part of layout.segments.filter((p) => p.link.id === "p84" || p.link.id === "p570")) {
    const center = point(part.a).lerp(point(part.b), 0.5);
    label(part.id, center.add(new THREE.Vector3(68, 5, 0)), part.direction ? "#026297" : "#486274");
  }
  for (const valve of layout.valves) {
    const p = valve.point;
    const color = valve.closed ? 0xc22c35 : 0x008568;
    cylinder(point(p, 0), point(p, 23), 10, 0x474f5d);
    cylinder(point(p, 24), point(p, 48), 4, 0x435369);
    const wheel = mesh(new THREE.TorusGeometry(17, 4, 10, 36), color, point(p, 48));
    wheel.rotation.x = Math.PI / 2;
    const handle = mesh(new THREE.BoxGeometry(35, 5, 6), color, point(p, 48));
    handle.rotation.y = valve.vertical !== valve.closed ? Math.PI / 2 : 0;
    if (valve.closed) {
      mesh(
        new THREE.BoxGeometry(valve.vertical ? 31 : 5, 32, valve.vertical ? 5 : 31),
        color,
        point(p, 0),
      );
    }
  }
  if (layout.leak) {
    for (let i = 0; i < 18; i++) {
      const drop = mesh(new THREE.SphereGeometry(2.7, 8, 6), 0x069ded, point(layout.leak));
      moves.push((time) => {
        const t = (time * 1.3 + i / 18) % 1;
        drop.position.copy(point(layout.leak, 15 + 190 * t - 213 * t * t));
        drop.position.x += Math.sin(i * 2.4) * t * 42;
        drop.position.z += Math.cos(i * 2.4) * t * 48;
      });
    }
  }
  return { scene, camera, moves };
}

export default function Cutaway({ layout, frame, node, t, paused, fallback, cameraState }) {
  const canvas = useRef(null);
  const view = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const context = el.getContext("webgl2", { antialias: true });
    if (!context) {
      fallback();
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas: el, context, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const { scene, camera, moves } = buildScene(layout, frame, node);
    const saved = cameraState?.current || view.current;
    if (saved) {
      camera.position.copy(saved.position);
      camera.zoom = saved.zoom;
    }
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.minZoom = 0.7;
    controls.maxZoom = 3;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.update();
    const draw = () => renderer.render(scene, camera);
    const sync = () => {
      if (cameraState)
        cameraState.current = { position: camera.position.clone(), zoom: camera.zoom };
      draw();
    };
    controls.addEventListener("change", sync);
    el.addEventListener("webglcontextlost", fallback);
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const half = Math.max(211, (405 * h) / w);
      Object.assign(camera, {
        left: (-half * w) / h,
        right: (half * w) / h,
        top: half,
        bottom: -half,
      });
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      draw();
    });
    observer.observe(el);
    const render = (time) => {
      if (cameraState?.current) {
        const { position, zoom } = cameraState.current;
        if (!position.equals(camera.position) || zoom !== camera.zoom) {
          camera.position.copy(position);
          camera.zoom = zoom;
          camera.lookAt(0, 0, 0);
          camera.updateProjectionMatrix();
        }
      }
      for (const move of moves) move(time * 0.001);
      draw();
    };
    render(0);
    if (cameraState || (!paused && moves.length))
      renderer.setAnimationLoop((time) => render(paused ? 0 : time));
    return () => {
      view.current = { position: camera.position.clone(), zoom: camera.zoom };
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      el.removeEventListener("webglcontextlost", fallback);
      const materials = new Set();
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material) materials.add(obj.material);
      });
      materials.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      });
      renderer.dispose();
    };
  }, [layout, frame, node, paused, fallback, cameraState]);
  return (
    <div className="mh-model">
      <canvas ref={canvas} aria-label={t("Cắt lớp 3D đường ống", "3D pipe cutaway")} />
      <small>
        {t("Kéo để xoay · Cuộn để phóng to", "Drag to orbit · Scroll to zoom")} · {node} ·{" "}
        {labels(t)[frame.nodes[node]?.status || "unknown"]}
      </small>
    </div>
  );
}
