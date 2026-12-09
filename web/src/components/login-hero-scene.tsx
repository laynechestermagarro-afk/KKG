"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import type { Group, Mesh } from "three";
import * as THREE from "three";

type PointerPosition = { x: number; y: number };

function createNetworkGeometry() {
  const count = 420;
  const radius = 1.52;
  const positions = new Float32Array(count * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const vertices: THREE.Vector3[] = [];

  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const ringRadius = Math.sqrt(1 - y * y);
    const angle = goldenAngle * i;
    const point = new THREE.Vector3(Math.cos(angle) * ringRadius * radius, y * radius, Math.sin(angle) * ringRadius * radius);
    vertices.push(point);
    positions.set([point.x, point.y, point.z], i * 3);
  }

  // Connect each node to a few nearby nodes, storing each edge only once.
  const edges = new Set<string>();
  for (let i = 0; i < count; i += 1) {
    const nearest = vertices
      .map((point, j) => ({ j, distance: vertices[i].distanceToSquared(point) }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    for (const { j } of nearest) edges.add(i < j ? `${i},${j}` : `${j},${i}`);
  }

  const linePositions: number[] = [];
  for (const edge of edges) {
    const [a, b] = edge.split(",").map(Number);
    linePositions.push(...vertices[a].toArray(), ...vertices[b].toArray());
  }

  const pointsGeometry = new THREE.BufferGeometry();
  pointsGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const linesGeometry = new THREE.BufferGeometry();
  linesGeometry.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
  return { pointsGeometry, linesGeometry };
}

function makeRibbon(phase: number, tilt: number, radius: number) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 180; i += 1) {
    const t = (i / 180) * Math.PI * 2;
    const r = radius + Math.sin(t * 3 + phase) * 0.15 + Math.cos(t * 2 - phase) * 0.08;
    points.push(new THREE.Vector3(Math.cos(t) * r, Math.sin(t * 1.45 + phase) * 0.24, Math.sin(t) * r));
  }
  const curve = new THREE.CatmullRomCurve3(points, true, "centripetal");
  const geometry = new THREE.TubeGeometry(curve, 260, 0.009, 5, true);
  geometry.rotateX(tilt);
  return { curve, geometry };
}

function EnergyTrail({
  curve,
  color,
  delay = 0,
  animate,
}: {
  curve: THREE.CatmullRomCurve3;
  color: string;
  delay?: number;
  animate: boolean;
}) {
  const bead = useRef<Mesh>(null);
  const { invalidate } = useThree();

  useEffect(() => {
    if (!animate || !bead.current) return;
    const progress = { value: delay };
    const tween = gsap.to(progress, {
      value: delay + 1,
      duration: 8 + delay * 2,
      ease: "none",
      repeat: -1,
      onUpdate: () => {
        bead.current?.position.copy(curve.getPointAt(progress.value % 1));
        invalidate();
      },
    });
    return () => { tween.kill(); };
  }, [animate, curve, delay, invalidate]);

  return (
    <mesh ref={bead} position={curve.getPointAt(delay % 1)}>
      <sphereGeometry args={[0.035, 12, 10]} />
      <meshBasicMaterial color={color} transparent opacity={0.96} toneMapped={false} />
    </mesh>
  );
}

function HudPanel({
  kind,
  position,
  scale,
  phase,
  animate,
}: {
  kind: "people" | "analytics" | "performance";
  position: [number, number, number];
  scale: number;
  phase: number;
  animate: boolean;
}) {
  const panel = useRef<Group>(null);
  const { invalidate } = useThree();
  const hexGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 3) * i;
      const x = Math.cos(angle) * 0.67;
      const y = Math.sin(angle) * 0.67;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  const frameGeometry = useMemo(() => new THREE.EdgesGeometry(hexGeometry), [hexGeometry]);

  useEffect(() => {
    if (!animate || !panel.current) return;
    const target = panel.current;
    const intro = gsap.fromTo(target.scale, { x: 0.01, y: 0.01, z: 0.01 }, {
      x: scale, y: scale, z: scale, duration: 0.7, delay: phase * 0.12, ease: "back.out(1.5)",
      onUpdate: invalidate,
    });
    return () => { intro.kill(); };
  }, [animate, invalidate, phase, scale]);

  useFrame((state) => {
    if (!animate || !panel.current) return;
    const t = state.clock.elapsedTime + phase;
    panel.current.position.y = position[1] + Math.sin(t * 0.6) * 0.055;
    panel.current.rotation.z = Math.sin(t * 0.28) * 0.025;
  });

  const iconLines = useMemo(() => {
    if (kind === "analytics") return [
      [-0.32, -0.24, -0.32, 0.24], [-0.32, -0.24, 0.32, -0.24],
      [-0.2, -0.12, -0.06, 0.02], [-0.06, 0.02, 0.08, -0.06], [0.08, -0.06, 0.29, 0.2],
      [-0.23, -0.17, -0.23, -0.04], [-0.02, -0.17, -0.02, 0.12], [0.19, -0.17, 0.19, 0.04],
    ];
    if (kind === "performance") return [
      [-0.3, -0.25, -0.3, 0.02], [-0.12, -0.25, -0.12, 0.15], [0.06, -0.25, 0.06, 0.28], [0.24, -0.25, 0.24, 0.42],
      [-0.36, -0.25, 0.34, -0.25],
    ];
    return [
      [0, 0.3, 0.1, 0.28], [0.1, 0.28, 0.17, 0.2], [0.17, 0.2, 0.17, 0.08], [0.17, 0.08, 0.1, 0.02], [0.1, 0.02, -0.03, 0.02], [-0.03, 0.02, -0.1, 0.08], [-0.1, 0.08, -0.1, 0.2], [-0.1, 0.2, 0, 0.3],
      [-0.31, -0.23, -0.23, -0.12], [-0.23, -0.12, -0.1, -0.08], [0.18, -0.08, 0.31, -0.12], [0.31, -0.12, 0.36, -0.23],
    ];
  }, [kind]);

  const iconGeometry = useMemo(() => {
    const coords: number[] = [];
    for (const line of iconLines) coords.push(line[0], line[1], 0.018, line[2], line[3], 0.018);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    return geometry;
  }, [iconLines]);

  return (
    <group ref={panel} position={position} scale={animate ? 1 : scale}>
      <mesh geometry={hexGeometry} position={[0, 0, -0.025]}>
        <meshBasicMaterial color="#071a38" transparent opacity={0.43} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <lineSegments geometry={frameGeometry}>
        <lineBasicMaterial color="#75ddff" transparent opacity={0.8} toneMapped={false} />
      </lineSegments>
      <lineSegments geometry={iconGeometry}>
        <lineBasicMaterial color="#c8f5ff" transparent opacity={0.95} toneMapped={false} />
      </lineSegments>
      <mesh position={[-0.47, 0.43, 0.025]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#f2fdff" toneMapped={false} />
      </mesh>
      <mesh position={[0.47, -0.43, 0.025]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#65d7ff" toneMapped={false} />
      </mesh>
    </group>
  );
}

function AccentObject({
  kind,
  position,
  scale,
  color,
  phase,
  animate,
}: {
  kind: "sphere" | "glass-sphere" | "cube" | "torus" | "octahedron" | "icosahedron" | "dodecahedron";
  position: [number, number, number];
  scale: number;
  color: string;
  phase: number;
  animate: boolean;
}) {
  const object = useRef<Mesh>(null);
  const { viewport } = useThree();
  const baseScale = useMemo(() => new THREE.Vector3(scale, scale, scale), [scale]);
  useFrame((state) => {
    if (!animate || !object.current) return;
    const time = state.clock.elapsedTime + phase;
    object.current.rotation.x = 0.4 + Math.sin(time * 0.34) * 0.1;
    object.current.rotation.y = time * 0.12;
    object.current.position.y = position[1] + Math.sin(time * 0.55) * 0.09;
  });

  return (
    <mesh
      ref={object}
      position={position}
      scale={baseScale}
      visible={Math.abs(position[0]) < viewport.width / 2 - 0.15}
      onPointerOver={(event) => {
        event.stopPropagation();
        if (animate && object.current) gsap.to(object.current.scale, { x: scale * 1.16, y: scale * 1.16, z: scale * 1.16, duration: 0.35, ease: "power2.out" });
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        if (animate && object.current) gsap.to(object.current.scale, { x: scale, y: scale, z: scale, duration: 0.45, ease: "power2.out" });
      }}
    >
      {kind === "sphere" && <sphereGeometry args={[0.48, 20, 16]} />}
      {kind === "glass-sphere" && <sphereGeometry args={[0.58, 28, 20]} />}
      {kind === "cube" && <boxGeometry args={[0.82, 0.82, 0.82, 1, 1, 1]} />}
      {kind === "torus" && <torusGeometry args={[0.62, 0.035, 8, 40]} />}
      {kind === "octahedron" && <octahedronGeometry args={[0.62, 0]} />}
      {kind === "icosahedron" && <icosahedronGeometry args={[0.62, 0]} />}
      {kind === "dodecahedron" && <dodecahedronGeometry args={[0.62, 0]} />}
      <meshPhysicalMaterial
        color={color}
        roughness={kind === "glass-sphere" ? 0.08 : 0.25}
        metalness={0.14}
        clearcoat={0.9}
        clearcoatRoughness={0.16}
        transparent
        opacity={kind === "glass-sphere" ? 0.27 : 0.72}
        transmission={kind === "glass-sphere" ? 0.74 : 0}
        thickness={kind === "glass-sphere" ? 0.8 : 0}
        emissive={color}
        emissiveIntensity={0.16}
      />
    </mesh>
  );
}

function AnalyticsPanel({
  label,
  metric,
  position,
  phase,
  animate,
}: {
  label: string;
  metric: string;
  position: [number, number, number];
  phase: number;
  animate: boolean;
}) {
  const panel = useRef<Group>(null);
  const { viewport, invalidate } = useThree();
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 320;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "rgba(8, 23, 48, .82)";
    context.fillRect(0, 0, 512, 320);
    context.fillStyle = "rgba(189, 229, 255, .72)";
    context.font = "600 23px Inter, Arial, sans-serif";
    context.fillText(label.toUpperCase(), 32, 48);
    context.fillStyle = "#f3fbff";
    context.font = "600 34px Inter, Arial, sans-serif";
    context.fillText(metric.toUpperCase(), 32, 108);
    context.fillStyle = "rgba(114, 211, 255, .22)";
    context.fillRect(32, 135, 448, 1);
    const bars = [0.28, 0.42, 0.35, 0.58, 0.5, 0.7, 0.62, 0.86, 0.76, 1];
    bars.forEach((value, index) => {
      const x = 42 + index * 43;
      const height = value * 90;
      context.fillStyle = index > 7 ? "rgba(88, 221, 255, .95)" : "rgba(82, 159, 255, .64)";
      context.fillRect(x, 258 - height, 18, height);
    });
    context.strokeStyle = "rgba(197, 248, 255, .9)";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(42, 235);
    context.bezierCurveTo(100, 214, 125, 242, 173, 210);
    context.bezierCurveTo(220, 180, 249, 222, 296, 186);
    context.bezierCurveTo(346, 152, 391, 194, 468, 158);
    context.stroke();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [label, metric]);

  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => {
    if (!animate || !panel.current) return;
    const intro = gsap.fromTo(panel.current.position, { y: position[1] - 0.18, z: position[2] - 0.12 }, {
      y: position[1], z: position[2], duration: 0.9, delay: phase * 0.18,
      ease: "power3.out", onUpdate: invalidate,
    });
    return () => { intro.kill(); };
  }, [animate, invalidate, phase, position]);

  useFrame((state) => {
    if (!animate || !panel.current) return;
    panel.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.43 + phase) * 0.08;
    panel.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.24 + phase) * 0.035;
  });

  const visible = viewport.width > 9.2;
  return (
    <group ref={panel} position={position} visible={visible}>
      <mesh>
        <boxGeometry args={[1.55, 0.98, 0.075]} />
        <meshPhysicalMaterial color="#112b50" roughness={0.12} metalness={0.3} clearcoat={1} transparent opacity={0.48} transmission={0.24} thickness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.041]}>
        <planeGeometry args={[1.48, 0.91]} />
        <meshBasicMaterial map={texture ?? undefined} transparent opacity={0.95} toneMapped={false} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(1.55, 0.98, 0.075)]} />
        <lineBasicMaterial color="#70ddff" transparent opacity={0.64} toneMapped={false} />
      </lineSegments>
    </group>
  );
}

function NetworkGlobe({ animate, pointer }: { animate: boolean; pointer: React.RefObject<PointerPosition> }) {
  const group = useRef<Group>(null);
  const network = useMemo(() => createNetworkGeometry(), []);
  const ribbonA = useMemo(() => makeRibbon(0.2, 0.48, 1.9), []);
  const ribbonB = useMemo(() => makeRibbon(2.1, -0.64, 2.02), []);
  const ribbonC = useMemo(() => makeRibbon(1.1, 1.18, 2.16), []);
  const { invalidate } = useThree();

  useEffect(() => {
    const object = group.current;
    if (!object) return;
    if (!animate) {
      object.rotation.set(0.08, -0.16, 0);
      invalidate();
      return;
    }
    const tween = gsap.fromTo(object.rotation, { y: -0.5, z: 0.12 }, {
      y: -0.16, z: 0, duration: 1.25, ease: "power3.out", onUpdate: invalidate,
    });
    return () => { tween.kill(); };
  }, [animate, invalidate]);

  useFrame((state, delta) => {
    if (!animate || !group.current) return;
    group.current.rotation.y += delta * 0.045;
    group.current.rotation.x = 0.08 + Math.sin(state.clock.elapsedTime * 0.2) * 0.025 + pointer.current.y * 0.07;
    group.current.rotation.z = pointer.current.x * 0.035;
  });

  return (
    <group ref={group} rotation={[0.08, -0.16, 0]}>
      <mesh>
        <sphereGeometry args={[1.52, 40, 32]} />
        <meshBasicMaterial color="#45c8ff" wireframe transparent opacity={0.095} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.5, 36, 28]} />
        <meshBasicMaterial color="#49bfff" wireframe transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <points geometry={network.pointsGeometry}>
        <pointsMaterial color="#a4edff" size={0.022} sizeAttenuation transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <lineSegments geometry={network.linesGeometry}>
        <lineBasicMaterial color="#54caff" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </lineSegments>
      <mesh geometry={ribbonA.geometry}>
        <meshBasicMaterial color="#80e9ff" transparent opacity={0.62} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh geometry={ribbonB.geometry}>
        <meshBasicMaterial color="#4cbfff" transparent opacity={0.48} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh geometry={ribbonC.geometry}>
        <meshBasicMaterial color="#d8fbff" transparent opacity={0.31} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <EnergyTrail curve={ribbonA.curve} color="#d9fbff" delay={0.05} animate={animate} />
      <EnergyTrail curve={ribbonB.curve} color="#7ce8ff" delay={0.52} animate={animate} />
      <EnergyTrail curve={ribbonC.curve} color="#a6caff" delay={0.25} animate={animate} />
      <HudPanel kind="people" position={[-1.42, -0.66, 0.75]} scale={0.56} phase={0} animate={animate} />
      <HudPanel kind="analytics" position={[1.4, -0.58, 0.75]} scale={0.56} phase={1.1} animate={animate} />
      <HudPanel kind="performance" position={[2.05, 0.18, -0.12]} scale={0.48} phase={2.1} animate={animate} />
      <mesh position={[1.22, 0.84, 0.65]}>
        <sphereGeometry args={[0.035, 10, 8]} />
        <meshBasicMaterial color="#effdff" toneMapped={false} />
      </mesh>
      <mesh position={[-1.28, 0.44, 0.7]}>
        <sphereGeometry args={[0.026, 10, 8]} />
        <meshBasicMaterial color="#7de5ff" toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function LoginHeroScene() {
  const [wideScreen, setWideScreen] = useState(false);
  const [inView, setInView] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 });

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 900px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreferences = () => {
      setWideScreen(desktop.matches);
      setMotionAllowed(!reducedMotion.matches);
    };
    const updatePointer = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    syncPreferences();
    desktop.addEventListener("change", syncPreferences);
    reducedMotion.addEventListener("change", syncPreferences);
    window.addEventListener("pointermove", updatePointer, { passive: true });
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    const element = sceneRef.current;
    if (element) observer.observe(element);
    let scrollFrame = 0;
    const updateSceneDepth = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        if (!element) return;
        const progress = Math.min(1, window.scrollY / (window.innerHeight * 0.72));
        const opacity = 0.8 - progress * 0.42;
        if (reducedMotion.matches) gsap.set(element, { opacity });
        else gsap.to(element, { opacity, duration: 0.32, ease: "power2.out", overwrite: true });
      });
    };
    window.addEventListener("scroll", updateSceneDepth, { passive: true });
    return () => {
      observer.disconnect();
      desktop.removeEventListener("change", syncPreferences);
      reducedMotion.removeEventListener("change", syncPreferences);
      window.removeEventListener("pointermove", updatePointer);
      window.removeEventListener("scroll", updateSceneDepth);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      if (element) gsap.killTweensOf(element);
    };
  }, []);

  const animate = wideScreen && inView && motionAllowed;

  return (
    <div ref={sceneRef} className="login-3d-scene" aria-hidden="true">
      <div className="login-3d-glow" />
      {wideScreen && (
        <Canvas
          tabIndex={-1}
          dpr={[1, 1.25]}
          frameloop={animate ? "always" : "demand"}
          camera={{ position: [0, 0, 5.8], fov: 44 }}
          gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
          fallback={<div className="login-3d-fallback" />}
          onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); }}
        >
          <ambientLight intensity={0.5} />
          <pointLight position={[-3.2, 2.7, 4]} intensity={9} color="#8fbdff" />
          <pointLight position={[3.4, 0.5, 3]} intensity={7} color="#75dcff" />
          <pointLight position={[0, -3, 2]} intensity={5} color="#b578ff" />
          <AccentObject kind="torus" position={[-4.05, 0.16, -0.65]} scale={0.64} color="#65dfff" phase={0.2} animate={animate} />
          <AccentObject kind="sphere" position={[-3.25, 1.15, 0.1]} scale={0.25} color="#a5eaff" phase={1.2} animate={animate} />
          <AccentObject kind="icosahedron" position={[-3.2, -1.05, -0.2]} scale={0.38} color="#8fcfff" phase={2.5} animate={animate} />
          <AccentObject kind="octahedron" position={[3.45, 1.05, -0.1]} scale={0.41} color="#8bdfff" phase={3.4} animate={animate} />
          <AccentObject kind="torus" position={[4.05, -0.62, -0.65]} scale={0.52} color="#84d8e6" phase={4.7} animate={animate} />
          <AccentObject kind="dodecahedron" position={[-5.15, 1.18, -0.7]} scale={0.43} color="#4aaeff" phase={1.8} animate={animate} />
          <AccentObject kind="torus" position={[5.05, 1.55, -0.85]} scale={0.52} color="#56ddf5" phase={2.8} animate={animate} />
          <AccentObject kind="icosahedron" position={[-5.2, -1.2, -0.55]} scale={0.35} color="#8b9fff" phase={3.8} animate={animate} />
          <AccentObject kind="octahedron" position={[5.2, -1.15, -0.7]} scale={0.42} color="#52b8e9" phase={4.9} animate={animate} />
          <AccentObject kind="glass-sphere" position={[-5.95, 0.05, -1.2]} scale={0.76} color="#53cfff" phase={0.9} animate={animate} />
          <AccentObject kind="cube" position={[5.9, 0.08, -1.25]} scale={0.72} color="#6c9dff" phase={2.4} animate={animate} />
          <AccentObject kind="torus" position={[-4.8, 1.98, -0.9]} scale={0.44} color="#a6aaff" phase={3.2} animate={animate} />
          <AccentObject kind="dodecahedron" position={[4.75, -1.92, -1]} scale={0.34} color="#7b9cff" phase={5.1} animate={animate} />
          <AnalyticsPanel label="Operations" metric="Activity overview" position={[-3.15, 0.35, -0.24]} phase={0.4} animate={animate} />
          <AnalyticsPanel label="Performance" metric="Workflow trends" position={[3.15, 0.35, -0.24]} phase={1.3} animate={animate} />
          <NetworkGlobe animate={animate} pointer={pointer} />
        </Canvas>
      )}
    </div>
  );
}
