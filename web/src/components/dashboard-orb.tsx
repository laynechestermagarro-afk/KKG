"use client";

import { Canvas } from "@react-three/fiber";
import { useSyncExternalStore } from "react";
import * as THREE from "three";

function subscribeToDisplayPreferences(onChange: () => void) {
  const desktop = window.matchMedia("(min-width: 768px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  desktop.addEventListener("change", onChange);
  reducedMotion.addEventListener("change", onChange);
  return () => {
    desktop.removeEventListener("change", onChange);
    reducedMotion.removeEventListener("change", onChange);
  };
}

function isOrbEnabled() {
  return window.matchMedia("(min-width: 768px)").matches
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Orb() {
  return (
    <group rotation={[0.18, -0.38, -0.12]}>
      <mesh>
        <sphereGeometry args={[0.82, 40, 32]} />
        <meshPhysicalMaterial color="#8dc5e8" roughness={0.34} metalness={0.08} clearcoat={0.8} clearcoatRoughness={0.22} />
      </mesh>
      <mesh rotation={[0.6, 0, 0]}>
        <torusGeometry args={[1.12, 0.035, 12, 96]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.88} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-0.72, 0.45, 0.2]}>
        <torusGeometry args={[1.28, 0.012, 8, 96]} />
        <meshBasicMaterial color="#4a87bf" transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.92, 0.3, 0.4]}>
        <sphereGeometry args={[0.11, 20, 16]} />
        <meshBasicMaterial color="#0f766e" />
      </mesh>
    </group>
  );
}

export default function DashboardOrb() {
  const enabled = useSyncExternalStore(subscribeToDisplayPreferences, isOrbEnabled, () => false);

  if (!enabled) return <div className="dashboard-orb-fallback" aria-hidden="true" />;

  return (
    <Canvas
      aria-hidden="true"
      tabIndex={-1}
      dpr={[1, 1.25]}
      frameloop="demand"
      camera={{ position: [0, 0, 4], fov: 38 }}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); }}
    >
      <ambientLight intensity={1.6} />
      <directionalLight position={[3, 4, 5]} intensity={2.4} />
      <Orb />
    </Canvas>
  );
}
