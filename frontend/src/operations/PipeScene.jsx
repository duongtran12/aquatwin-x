import React, { useEffect, useRef } from "react";
import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  DirectionalLight,
  AmbientLight,
  MeshStandardMaterial,
  CylinderGeometry,
  SphereGeometry,
  InstancedMesh,
  Object3D,
  Vector3,
  Color,
} from "three";

// Positions are in the same orthographic camera coordinates as the interactive overlay.
export default function PipeScene({ width, height, segments, onUnavailable }) {
  const canvas = useRef(null),
    engine = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) {
      onUnavailable();
      return;
    }
    const renderer = new WebGLRenderer({ canvas: element, context, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new Scene();
    const sun = new DirectionalLight(0xffffff, 2.5);
    sun.position.set(-3, 6, 5);
    scene.add(sun, new AmbientLight(0xffffff, 1.5));
    const surface = new MeshStandardMaterial({ roughness: 0.36, metalness: 0.14 });
    const cylinder = new CylinderGeometry(1, 1, 1, 12);
    const sphere = new SphereGeometry(1, 12, 8);
    engine.current = { renderer, scene, surface, cylinder, sphere };
    element.addEventListener("webglcontextlost", onUnavailable);
    return () => {
      element.removeEventListener("webglcontextlost", onUnavailable);
      surface.dispose();
      cylinder.dispose();
      sphere.dispose();
      renderer.dispose();
      engine.current = null;
    };
  }, [onUnavailable]);
  useEffect(() => {
    if (!engine.current || !width || !height) return;
    const { renderer, scene, surface, cylinder, sphere } = engine.current;
    renderer.setSize(width, height, false);
    const camera = new OrthographicCamera(0, width, height, 0, 0.1, 1000000);
    camera.position.z = 500000;
    const pipes = new InstancedMesh(cylinder, surface, segments.length);
    const joints = new InstancedMesh(sphere, surface, segments.length * 2);
    const part = new Object3D(),
      axis = new Vector3(0, 1, 0);
    const point = ([x, y, z]) => new Vector3(x, height - y, z);
    segments.forEach(({ a, b, color, radius }, i) => {
      const start = point(a),
        end = point(b),
        line = end.clone().sub(start);
      part.position.lerpVectors(start, end, 0.5);
      part.scale.set(radius, line.length(), radius);
      part.quaternion.setFromUnitVectors(axis, line.normalize());
      part.updateMatrix();
      pipes.setMatrixAt(i, part.matrix);
      pipes.setColorAt(i, new Color(color));
      part.scale.setScalar(radius * 1.13);
      for (const [side, pos] of [start, end].entries()) {
        part.position.copy(pos);
        part.updateMatrix();
        joints.setMatrixAt(i * 2 + side, part.matrix);
        joints.setColorAt(i * 2 + side, new Color(color));
      }
    });
    scene.add(pipes, joints);
    renderer.render(scene, camera);
    return () => {
      scene.remove(pipes, joints);
      pipes.dispose();
      joints.dispose();
    };
  }, [width, height, segments]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
