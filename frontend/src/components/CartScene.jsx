import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";

function Wheel({ position }) {
  return (
    <group position={position} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.29, 0.29, 0.15, 32]} />
        <meshStandardMaterial color="#17241f" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.084, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.025, 24]} />
        <meshStandardMaterial color="#c6a363" metalness={0.75} roughness={0.28} />
      </mesh>
    </group>
  );
}

function CartModel({ reducedMotion }) {
  const group = useRef(null);
  useFrame(({ clock, pointer }) => {
    if (!group.current || reducedMotion) return;
    group.current.position.y = Math.sin(clock.elapsedTime * 1.05) * 0.055;
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, pointer.x * 0.18, 0.035);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -pointer.y * 0.06, 0.035);
  });

  return (
    <group ref={group} position={[0, -0.15, 0]} rotation={[0, -0.25, 0]}>
      <mesh castShadow receiveShadow position={[0, 0.55, 0]}>
        <boxGeometry args={[2.45, 0.18, 1.35]} />
        <meshStandardMaterial color="#a56435" roughness={0.62} />
      </mesh>
      {[-1.02, 1.02].map((x) => [-0.56, 0.56].map((z) => <Wheel key={`${x}-${z}`} position={[x, 0.21, z]} />))}
      {[[-1.04, 0.45, -0.54], [1.04, 0.45, -0.54], [-1.04, 0.45, 0.54], [1.04, 0.45, 0.54]].map((p, i) => (
        <mesh key={i} castShadow position={p}>
          <cylinderGeometry args={[0.035, 0.035, 0.72, 10]} />
          <meshStandardMaterial color="#9baaa3" metalness={0.8} roughness={0.26} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 1.03, 0]}>
        <boxGeometry args={[2.26, 0.08, 1.18]} />
        <meshStandardMaterial color="#f4eee2" roughness={0.34} />
      </mesh>
      {[[-0.74, 0.81, -0.59], [0.74, 0.81, -0.59], [-0.74, 0.81, 0.59], [0.74, 0.81, 0.59]].map((p, i) => (
        <mesh key={`glass-${i}`} position={p}>
          <boxGeometry args={[0.025, 0.43, 0.025]} />
          <meshStandardMaterial color="#8bbcaf" metalness={0.5} roughness={0.25} />
        </mesh>
      ))}
      <mesh position={[0, 0.84, -0.59]}>
        <boxGeometry args={[1.5, 0.42, 0.018]} />
        <meshPhysicalMaterial color="#b5e3d6" transparent opacity={0.34} roughness={0.12} />
      </mesh>
      <mesh castShadow position={[0, 1.31, 0]}>
        <boxGeometry args={[2.3, 0.1, 1.26]} />
        <meshStandardMaterial color="#0c7358" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[0, 1.59, 0]}>
        <boxGeometry args={[2.05, 0.48, 1.12]} />
        <meshStandardMaterial color="#e9a23b" roughness={0.58} />
      </mesh>
      <mesh castShadow position={[0, 1.85, 0]}>
        <boxGeometry args={[2.25, 0.08, 1.24]} />
        <meshStandardMaterial color="#0b6049" roughness={0.48} />
      </mesh>
      <mesh castShadow position={[1.42, 0.65, 0]}>
        <boxGeometry args={[0.92, 0.055, 0.055]} />
        <meshStandardMaterial color="#9baaa3" metalness={0.8} roughness={0.26} />
      </mesh>
    </group>
  );
}

export default function CartScene({ compact = false }) {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={reducedMotion ? "demand" : "always"}
      camera={{ position: compact ? [3.3, 2.45, 4.3] : [3.8, 2.65, 4.8], fov: 36 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      fallback={<div className="scene-fallback" role="img" aria-label="Illustration of an Indian pushcart" />}
    >
      <ambientLight intensity={1.6} />
      <directionalLight position={[4, 6, 3]} intensity={3} castShadow />
      <Suspense fallback={null}>
        <CartModel reducedMotion={reducedMotion} />
      </Suspense>
      <ContactShadows position={[0, -0.14, 0]} opacity={0.28} scale={5.8} blur={2.2} far={2.5} />
      <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 2.05} />
    </Canvas>
  );
}
