import { useEffect, useMemo, useRef, useState } from 'react';
import { Float, Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CAMERA_OCCLUDER, ROAD_WIDTH } from './constants';

export function ParkingLot({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color="#374151" roughness={0.9} />
      </mesh>

      {Array.from({ length: 4 }).map((_, i) => (
        <mesh key={i} position={[-3.5 + i * 2.33, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.1, 7]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
      ))}
    </group>
  );
}

export function Billboard({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  const [news, setNews] = useState('LOADING LATEST NEWS...');

  useEffect(() => {
    fetch('https://dummyjson.com/quotes/random')
      .then((r) => r.json())
      .then((d) => setNews('"' + d.quote + '"  - ' + d.author))
      .catch(() => setNews('BREAKING NEWS: 3D PORTFOLIO IS EXTREMELY COOL!'));
  }, []);

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotation, 0]} colliders="cuboid">
      <mesh position={[0, 3, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 6, 8]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} />
      </mesh>
      <mesh position={[0, 6, 0]} castShadow>
        <boxGeometry args={[8, 3, 0.4]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} />
      </mesh>
      <mesh position={[0, 6, 0.21]}>
        <planeGeometry args={[7.6, 2.6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 6, -0.21]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[7.6, 2.6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <Text
        position={[0, 6, 0.22]}
        fontSize={0.3}
        color="#38bdf8"
        maxWidth={7}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
      >
        {news}
      </Text>
      <Text
        position={[0, 6, -0.22]}
        rotation={[0, Math.PI, 0]}
        fontSize={0.3}
        color="#38bdf8"
        maxWidth={7}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
      >
        {news}
      </Text>
    </RigidBody>
  );
}

export function Building({
  position,
  width,
  height,
  depth,
  color,
  label,
  design = 1,
  simplified = false,
}: {
  position: [number, number, number];
  width: number;
  height: number;
  depth: number;
  color: string;
  label?: string;
  design?: 1 | 2 | 3;
  simplified?: boolean;
}) {
  const isTall = height > 10;
  const roofColor = isTall ? '#1e293b' : '#7f1d1d';
  const trimColor = isTall ? '#475569' : '#7c2d12';
  const windowRows = simplified ? 0 : Math.floor(height / 2.8);
  const windowCols = simplified ? 0 : Math.max(1, Math.floor(width / 1.8));
  const sideWindowCols = simplified ? 0 : Math.max(1, Math.floor(depth / 1.8));

  const windowStates = useMemo(
    () => ({
      front: Array.from({ length: windowRows * windowCols }, () => Math.random() > 0.3),
      back: Array.from({ length: windowRows * windowCols }, () => Math.random() > 0.45),
      side: Array.from({ length: windowRows * sideWindowCols }, () => Math.random() > 0.42),
    }),
    [windowRows, windowCols, sideWindowCols],
  );

  return (
    <RigidBody type="fixed" position={position} colliders="cuboid">
      <group>
        {design === 3 ? (
          <mesh position={[0, height / 2, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
            <cylinderGeometry args={[width / 1.5, width / 1.5, height, 8]} />
            <meshStandardMaterial color={color} roughness={0.58} metalness={0.18} />
          </mesh>
        ) : design === 2 ? (
          <group>
            <mesh position={[0, height / 3, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
              <boxGeometry args={[width, height * 0.66, depth]} />
              <meshStandardMaterial color={color} roughness={0.58} metalness={0.16} />
            </mesh>
            <mesh position={[0, height - height / 6, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
              <boxGeometry args={[width * 0.6, height * 0.33, depth * 0.6]} />
              <meshStandardMaterial color={color} roughness={0.55} metalness={0.2} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, height / 2, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
            <boxGeometry args={[width, height, depth]} />
            <meshStandardMaterial color={color} roughness={0.58} metalness={0.14} />
          </mesh>
        )}

        {design !== 3 && (
          <>
            <mesh position={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[width + 0.15, 0.7, depth + 0.15]} />
              <meshStandardMaterial color="#334155" roughness={0.85} />
            </mesh>
            <mesh position={[0, height - 0.3, depth / 2 + 0.04]} castShadow>
              <boxGeometry args={[width + 0.1, 0.16, 0.08]} />
              <meshStandardMaterial color={trimColor} roughness={0.75} metalness={0.2} />
            </mesh>
            <mesh position={[0, height - 0.3, -depth / 2 - 0.04]} castShadow>
              <boxGeometry args={[width + 0.1, 0.16, 0.08]} />
              <meshStandardMaterial color={trimColor} roughness={0.75} metalness={0.2} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={`corner-${side}`}
                position={[side * (width / 2 - 0.08), height / 2, depth / 2 + 0.05]}
                castShadow
              >
                <boxGeometry args={[0.1, height - 0.4, 0.1]} />
                <meshStandardMaterial color={trimColor} roughness={0.75} metalness={0.25} />
              </mesh>
            ))}
          </>
        )}

        {design !== 3 &&
          Array.from({ length: windowRows }).map((_, floor) =>
            Array.from({ length: windowCols }).map((_, col) => {
              const idx = floor * windowCols + col;
              const lightOn = windowStates.front[idx];
              const isTopLevel = design === 2 && floor >= windowRows * 0.66;
              const wCols = isTopLevel ? Math.max(1, Math.floor(windowCols * 0.6)) : windowCols;
              if (col >= wCols) return null;

              const localDepth = isTopLevel ? depth * 0.6 : depth;
              const x = col * 1.6 - (wCols * 1.6) / 2 + 0.8;
              const y = floor * 2.8 + 2;
              return (
                <group key={`wf-${floor}-${col}`}>
                  <mesh position={[x, y, localDepth / 2 + 0.035]}>
                    <boxGeometry args={[0.78, 1.08, 0.04]} />
                    <meshStandardMaterial color="#0f172a" roughness={0.85} />
                  </mesh>
                  <mesh position={[x, y, localDepth / 2 + 0.07]}>
                    <boxGeometry args={[0.68, 0.98, 0.07]} />
                    <meshStandardMaterial
                      color={lightOn ? '#fde68a' : '#334155'}
                      emissive={lightOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={lightOn ? 0.45 : 0}
                      roughness={0.25}
                      metalness={0.65}
                    />
                  </mesh>
                </group>
              );
            }),
          )}

        {design !== 3 &&
          Array.from({ length: windowRows }).map((_, floor) =>
            Array.from({ length: windowCols }).map((_, col) => {
              const idx = floor * windowCols + col;
              const lightOn = windowStates.back[idx];
              const isTopLevel = design === 2 && floor >= windowRows * 0.66;
              const wCols = isTopLevel ? Math.max(1, Math.floor(windowCols * 0.6)) : windowCols;
              if (col >= wCols) return null;

              const localDepth = isTopLevel ? depth * 0.6 : depth;
              const x = col * 1.6 - (wCols * 1.6) / 2 + 0.8;
              const y = floor * 2.8 + 2;
              return (
                <group key={`wb-${floor}-${col}`}>
                  <mesh position={[x, y, -localDepth / 2 - 0.035]}>
                    <boxGeometry args={[0.78, 1.08, 0.04]} />
                    <meshStandardMaterial color="#0f172a" roughness={0.85} />
                  </mesh>
                  <mesh position={[x, y, -localDepth / 2 - 0.07]}>
                    <boxGeometry args={[0.68, 0.98, 0.07]} />
                    <meshStandardMaterial
                      color={lightOn ? '#fcd34d' : '#334155'}
                      emissive={lightOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={lightOn ? 0.38 : 0}
                      roughness={0.25}
                      metalness={0.65}
                    />
                  </mesh>
                </group>
              );
            }),
          )}

        {isTall &&
          design !== 3 &&
          Array.from({ length: windowRows }).map((_, floor) =>
            Array.from({ length: sideWindowCols }).map((_, col) => {
              const idx = floor * sideWindowCols + col;
              const lightOn = windowStates.side[idx];
              const isTopLevel = design === 2 && floor >= windowRows * 0.66;
              const localWidth = isTopLevel ? width * 0.6 : width;
              const z = col * 1.6 - (sideWindowCols * 1.6) / 2 + 0.8;
              const y = floor * 2.8 + 2;

              return (
                <group key={`ws-${floor}-${col}`}>
                  <mesh position={[localWidth / 2 + 0.035, y, z]}>
                    <boxGeometry args={[0.04, 1.08, 0.78]} />
                    <meshStandardMaterial color="#0f172a" roughness={0.85} />
                  </mesh>
                  <mesh position={[localWidth / 2 + 0.07, y, z]}>
                    <boxGeometry args={[0.07, 0.98, 0.68]} />
                    <meshStandardMaterial
                      color={lightOn ? '#fde68a' : '#334155'}
                      emissive={lightOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={lightOn ? 0.35 : 0}
                      roughness={0.25}
                      metalness={0.65}
                    />
                  </mesh>
                  <mesh position={[-localWidth / 2 - 0.035, y, z]}>
                    <boxGeometry args={[0.04, 1.08, 0.78]} />
                    <meshStandardMaterial color="#0f172a" roughness={0.85} />
                  </mesh>
                  <mesh position={[-localWidth / 2 - 0.07, y, z]}>
                    <boxGeometry args={[0.07, 0.98, 0.68]} />
                    <meshStandardMaterial
                      color={lightOn ? '#fde68a' : '#334155'}
                      emissive={lightOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={lightOn ? 0.35 : 0}
                      roughness={0.25}
                      metalness={0.65}
                    />
                  </mesh>
                </group>
              );
            }),
          )}

        {isTall &&
          design !== 3 &&
          [height * 0.42, height * 0.66].map((level, i) => (
            <group key={`bal-${i}`} position={[0, level, depth / 2 + 0.5]}>
              <mesh castShadow>
                <boxGeometry args={[width * 0.68, 0.08, 0.9]} />
                <meshStandardMaterial color="#334155" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.22, -0.4]}>
                <boxGeometry args={[width * 0.65, 0.32, 0.05]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} />
              </mesh>
            </group>
          ))}

        <mesh position={[0, 0.12, depth / 2 + 0.55]} castShadow>
          <boxGeometry args={[2.2, 0.24, 0.95]} />
          <meshStandardMaterial color="#64748b" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.2, depth / 2 + 0.07]}>
          <boxGeometry args={[1.4, 2.4, 0.1]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.55, depth / 2 + 0.32]} castShadow>
          <boxGeometry args={[1.9, 0.12, 0.52]} />
          <meshStandardMaterial color={trimColor} roughness={0.72} metalness={0.25} />
        </mesh>
        <mesh position={[0.4, 1.1, depth / 2 + 0.14]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.1} />
        </mesh>
        {[-1.05, 1.05].map((x) => (
          <group key={`planter-${x}`} position={[x, 0.14, depth / 2 + 0.54]}>
            <mesh castShadow>
              <boxGeometry args={[0.42, 0.24, 0.36]} />
              <meshStandardMaterial color="#92400e" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.2, 0]} castShadow>
              <sphereGeometry args={[0.16, 8, 8]} />
              <meshStandardMaterial color="#22c55e" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {design === 3 ? (
          <group position={[0, height + 0.5, 0]}>
            <mesh castShadow userData={CAMERA_OCCLUDER}>
              <cylinderGeometry args={[width / 1.4, width / 1.5, 1, 8]} />
              <meshStandardMaterial color={roofColor} roughness={0.65} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.22, 1.2, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.25} />
            </mesh>
          </group>
        ) : isTall ? (
          <group position={[0, height + 0.25, 0]}>
            <mesh castShadow userData={CAMERA_OCCLUDER}>
              <boxGeometry
                args={[
                  design === 2 ? width * 0.7 : width + 0.5,
                  0.5,
                  design === 2 ? depth * 0.7 : depth + 0.5,
                ]}
              />
              <meshStandardMaterial color={roofColor} roughness={0.8} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.6, 0]} castShadow>
              <boxGeometry args={[1.2, 0.8, 0.8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.5} />
            </mesh>
            {[-0.55, 0.55].map((x) => (
              <mesh key={`antenna-${x}`} position={[x, 1.15, 0.2]} castShadow>
                <cylinderGeometry args={[0.04, 0.04, 0.9, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
              </mesh>
            ))}
          </group>
        ) : (
          <mesh position={[0, height + 1.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow userData={CAMERA_OCCLUDER}>
            <coneGeometry args={[Math.max(width, depth) / 1.4, 2.2, 4]} />
            <meshStandardMaterial color={roofColor} roughness={0.9} flatShading />
          </mesh>
        )}

        {!isTall && design === 1 && (
          <mesh position={[0, 2.6, depth / 2 + 0.6]} castShadow>
            <boxGeometry args={[width * 0.9, 0.1, 1.2]} />
            <meshStandardMaterial color="#ef4444" roughness={0.6} metalness={0.1} />
          </mesh>
        )}

        {label && (
          <group position={[0, isTall ? height - 1 : 3.6, depth / 2 + 0.15]}>
            <mesh position={[0, 0, -0.03]}>
              <boxGeometry args={[Math.max(2.8, label.length * 0.26), 0.8, 0.08]} />
              <meshStandardMaterial color="#0f172a" metalness={0.25} roughness={0.55} />
            </mesh>
            <Text
              position={[0, 0.02, 0]}
              fontSize={0.5}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.03}
              outlineColor="#000000"
            >
              {label}
            </Text>
          </group>
        )}
      </group>
    </RigidBody>
  );
}

export function Shop({
  position,
  color,
  label,
  simplified = false,
}: {
  position: [number, number, number];
  color: string;
  label: string;
  simplified?: boolean;
}) {
  return <Building position={position} width={5} height={5} depth={5} color={color} label={label} simplified={simplified} />;
}

export function Streetlight({
  position,
  rotation = 0,
  nightFactorRef,
}: {
  position: [number, number, number];
  rotation?: number;
  nightFactorRef: { current: number };
}) {
  const glowRef = useRef<THREE.Mesh>(null!);
  const coneRef = useRef<THREE.Mesh>(null!);
  const lightRef = useRef<THREE.PointLight>(null!);

  useFrame((state) => {
    const night = THREE.MathUtils.clamp(nightFactorRef.current, 0, 1);

    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = (2.2 + Math.sin(state.clock.elapsedTime * 8) * 0.15) * (0.08 + night * 0.92);
    }

    if (coneRef.current) {
      const coneMat = coneRef.current.material as THREE.MeshBasicMaterial;
      coneMat.opacity = 0.03 + night * 0.32;
    }

    if (lightRef.current) {
      lightRef.current.intensity = night * 4.8;
    }
  });

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotation, 0]} colliders="ball">
      <group>
        <mesh position={[0, 3, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.1, 6, 12]} />
          <meshStandardMaterial color="#111827" metalness={0.9} roughness={0.25} />
        </mesh>

        <mesh position={[0, 0.1, 0]} receiveShadow>
          <cylinderGeometry args={[0.3, 0.4, 0.2, 16]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>

        <mesh position={[0.6, 5.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.5, 8]} />
          <meshStandardMaterial color="#1f2937" metalness={0.8} />
        </mesh>

        <mesh position={[1.3, 5.95, 0]}>
          <boxGeometry args={[1.1, 0.12, 0.35]} />
          <meshStandardMaterial color="#1f2937" metalness={0.85} />
        </mesh>

        <mesh ref={glowRef} position={[1.3, 5.88, 0]}>
          <boxGeometry args={[0.95, 0.03, 0.22]} />
          <meshStandardMaterial color="#ffffff" emissive="#dbeafe" emissiveIntensity={0.2} />
        </mesh>

        <pointLight ref={lightRef} position={[1.3, 5.55, 0]} intensity={0} distance={9} decay={2} color="#bfdbfe" />

        <mesh ref={coneRef} rotation={[-Math.PI / 2, 0, 0]} position={[1.3, 0.01, 0]}>
          <circleGeometry args={[2.5, 32]} />
          <meshBasicMaterial color="#60a5fa" transparent opacity={0.02} />
        </mesh>
      </group>
    </RigidBody>
  );
}

export function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.8, 0.08, 0.5]} />
        <meshStandardMaterial color="#92400e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.8, -0.22]} castShadow>
        <boxGeometry args={[1.8, 0.6, 0.06]} />
        <meshStandardMaterial color="#92400e" roughness={0.9} />
      </mesh>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]} castShadow>
          <boxGeometry args={[0.06, 0.44, 0.5]} />
          <meshStandardMaterial color="#1c1917" />
        </mesh>
      ))}
    </group>
  );
}

export function Dog({
  startPos,
  minX,
  maxX,
}: {
  startPos: [number, number, number];
  minX: number;
  maxX: number;
}) {
  const ref = useRef<THREE.Group>(null!);
  const tailRef = useRef<THREE.Mesh>(null!);
  const speed = useMemo(() => 1.0 + Math.random() * 1.5, []);
  const dir = useRef(1);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.position.x += speed * delta * dir.current;
    ref.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * speed * 4)) * 0.08;
    if (tailRef.current) {
      tailRef.current.rotation.y = 0.8 + Math.sin(state.clock.elapsedTime * 12) * 0.35 * dir.current;
    }

    if (ref.current.position.x > maxX) {
      dir.current = -1;
      ref.current.rotation.y = -Math.PI / 2;
    } else if (ref.current.position.x < minX) {
      dir.current = 1;
      ref.current.rotation.y = Math.PI / 2;
    }
  });

  return (
    <group ref={ref} position={startPos} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 0.17, 0]} castShadow>
        <boxGeometry args={[0.2, 0.24, 0.42]} />
        <meshStandardMaterial color="#8b4513" />
      </mesh>
      <mesh position={[0, 0.33, 0.19]} castShadow>
        <boxGeometry args={[0.16, 0.16, 0.18]} />
        <meshStandardMaterial color="#8b4513" />
      </mesh>
      <mesh position={[-0.06, 0.43, 0.18]} castShadow>
        <boxGeometry args={[0.05, 0.07, 0.03]} />
        <meshStandardMaterial color="#5b3211" />
      </mesh>
      <mesh position={[0.06, 0.43, 0.18]} castShadow>
        <boxGeometry args={[0.05, 0.07, 0.03]} />
        <meshStandardMaterial color="#5b3211" />
      </mesh>
      <mesh position={[0, 0.28, 0.31]} castShadow>
        <boxGeometry args={[0.09, 0.08, 0.1]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      {[-0.07, 0.07].map((x) =>
        [-0.12, 0.12].map((z) => (
          <mesh key={`dog-leg-${x}-${z}`} position={[x, 0.04, z]} castShadow>
            <boxGeometry args={[0.05, 0.12, 0.05]} />
            <meshStandardMaterial color="#4b2a10" />
          </mesh>
        )),
      )}
      <mesh ref={tailRef} position={[0, 0.25, -0.25]} rotation={[0.2, 0.8, 0]} castShadow>
        <boxGeometry args={[0.04, 0.04, 0.24]} />
        <meshStandardMaterial color="#6b3b13" />
      </mesh>
    </group>
  );
}

export function Duck({
  startPos,
  minZ,
  maxZ,
}: {
  startPos: [number, number, number];
  minZ: number;
  maxZ: number;
}) {
  const ref = useRef<THREE.Group>(null!);
  const leftWingRef = useRef<THREE.Group>(null!);
  const rightWingRef = useRef<THREE.Group>(null!);
  const speed = useMemo(() => 0.5 + Math.random() * 0.5, []);
  const dir = useRef(1);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.position.z += speed * delta * dir.current;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 5) * 0.03;
    const flap = Math.sin(state.clock.elapsedTime * 9) * 0.35;
    if (leftWingRef.current) leftWingRef.current.rotation.z = 0.4 + flap;
    if (rightWingRef.current) rightWingRef.current.rotation.z = -0.4 - flap;

    if (ref.current.position.z > maxZ) {
      dir.current = -1;
      ref.current.rotation.y = Math.PI;
    } else if (ref.current.position.z < minZ) {
      dir.current = 1;
      ref.current.rotation.y = 0;
    }
  });

  return (
    <group ref={ref} position={startPos}>
      <mesh position={[0, 0.1, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#fcd34d" />
      </mesh>
      <mesh position={[0, 0.26, 0.12]} castShadow>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#fcd34d" />
      </mesh>
      <group ref={leftWingRef} position={[-0.14, 0.12, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.05, 0.1, 0.18]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      </group>
      <group ref={rightWingRef} position={[0.14, 0.12, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.05, 0.1, 0.18]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      </group>
      <mesh position={[0, 0.22, 0.22]} castShadow>
        <boxGeometry args={[0.06, 0.03, 0.08]} />
        <meshStandardMaterial color="#f97316" />
      </mesh>
      <mesh position={[-0.04, 0.29, 0.18]}>
        <sphereGeometry args={[0.014, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.04, 0.29, 0.18]}>
        <sphereGeometry args={[0.014, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

export function Person({
  position,
  rotation = 0,
  color = '#ff6b6b',
  chatting = false,
}: {
  position: [number, number, number];
  rotation?: number;
  color?: string;
  chatting?: boolean;
}) {
  const ref = useRef<THREE.Group>(null!);
  const headRef = useRef<THREE.Group>(null!);
  const leftArmRef = useRef<THREE.Group>(null!);
  const rightArmRef = useRef<THREE.Group>(null!);
  const phase = useMemo(() => (position[0] + position[2]) * 0.35, [position]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.y = position[1] + Math.sin(t * 1.8 + phase) * 0.025;

    if (headRef.current) {
      const look = chatting ? Math.sin(t * 2.3 + phase) * 0.25 : Math.sin(t * 0.8 + phase) * 0.08;
      headRef.current.rotation.y = look;
    }

    if (chatting) {
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.35 + Math.sin(t * 4.2 + phase) * 0.35;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.25 - Math.sin(t * 3.8 + phase) * 0.45;
    } else {
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.08 + Math.sin(t * 1.6 + phase) * 0.06;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.08 - Math.sin(t * 1.6 + phase) * 0.06;
    }
  });

  return (
    <group ref={ref} position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.86, 0]} castShadow>
        <boxGeometry args={[0.44, 0.68, 0.32]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.78, 0.17]} castShadow>
        <boxGeometry args={[0.3, 0.22, 0.03]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.7} />
      </mesh>

      <group ref={headRef} position={[0, 1.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.31, 0.33, 0.3]} />
          <meshStandardMaterial color="#fbc4ab" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.19, -0.02]} castShadow>
          <boxGeometry args={[0.32, 0.12, 0.31]} />
          <meshStandardMaterial color="#1f2937" roughness={0.85} />
        </mesh>
        <mesh position={[-0.07, 0.03, 0.16]}>
          <boxGeometry args={[0.05, 0.05, 0.03]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.07, 0.03, 0.16]}>
          <boxGeometry args={[0.05, 0.05, 0.03]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, -0.08, 0.16]}>
          <boxGeometry args={[0.09, 0.03, 0.03]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </group>

      <group ref={leftArmRef} position={[-0.3, 1.0, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.16, 0.4, 0.16]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.45, 0]} castShadow>
          <boxGeometry args={[0.14, 0.2, 0.14]} />
          <meshStandardMaterial color="#fbc4ab" roughness={0.5} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.3, 1.0, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.16, 0.4, 0.16]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.45, 0]} castShadow>
          <boxGeometry args={[0.14, 0.2, 0.14]} />
          <meshStandardMaterial color="#fbc4ab" roughness={0.5} />
        </mesh>
      </group>

      <mesh position={[-0.1, 0.28, 0]} castShadow>
        <boxGeometry args={[0.15, 0.56, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} />
      </mesh>
      <mesh position={[0.1, 0.28, 0]} castShadow>
        <boxGeometry args={[0.15, 0.56, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} />
      </mesh>
      <mesh position={[-0.1, 0.02, 0.05]} castShadow>
        <boxGeometry args={[0.17, 0.05, 0.26]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0.1, 0.02, 0.05]} castShadow>
        <boxGeometry args={[0.17, 0.05, 0.26]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
    </group>
  );
}

export function SeatedPerson({
  position,
  rotation = 0,
  color = '#3b82f6',
}: {
  position: [number, number, number];
  rotation?: number;
  color?: string;
}) {
  const ref = useRef<THREE.Group>(null!);
  const headRef = useRef<THREE.Group>(null!);
  const phase = useMemo(() => (position[0] * 0.21 + position[2] * 0.13) % (Math.PI * 2), [position]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.y = position[1] + 0.01 + Math.sin(t * 1.25 + phase) * 0.005;

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.9 + phase) * 0.2;
      headRef.current.rotation.x = Math.sin(t * 1.7 + phase) * 0.04;
    }
  });

  return (
    <group ref={ref} position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.76, -0.02]} castShadow>
        <boxGeometry args={[0.42, 0.56, 0.28]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>

      <mesh position={[0, 0.56, -0.01]} castShadow>
        <boxGeometry args={[0.32, 0.08, 0.24]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.55} />
      </mesh>

      <group ref={headRef} position={[0, 1.09, -0.05]}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 20, 20]} />
          <meshStandardMaterial color="#fbc4ab" roughness={0.45} />
        </mesh>

        <mesh position={[0, 0.1, -0.02]} castShadow>
          <sphereGeometry args={[0.17, 20, 20]} />
          <meshStandardMaterial color="#1f2937" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.03, -0.16]} castShadow>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial color="#111827" roughness={0.8} />
        </mesh>

        <mesh position={[-0.055, 0.02, 0.12]}>
          <sphereGeometry args={[0.024, 12, 12]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0.055, 0.02, 0.12]}>
          <sphereGeometry args={[0.024, 12, 12]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[-0.056, 0.018, 0.142]}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.056, 0.018, 0.142]}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        <mesh position={[-0.055, 0.07, 0.127]}>
          <boxGeometry args={[0.05, 0.011, 0.01]} />
          <meshStandardMaterial color="#374151" roughness={0.8} />
        </mesh>
        <mesh position={[0.055, 0.07, 0.127]}>
          <boxGeometry args={[0.05, 0.011, 0.01]} />
          <meshStandardMaterial color="#374151" roughness={0.8} />
        </mesh>

        <mesh position={[0, -0.005, 0.145]}>
          <sphereGeometry args={[0.015, 10, 10]} />
          <meshStandardMaterial color="#f7a98f" roughness={0.6} />
        </mesh>
        <mesh position={[-0.075, -0.035, 0.13]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial color="#fda4af" transparent opacity={0.5} roughness={0.7} />
        </mesh>
        <mesh position={[0.075, -0.035, 0.13]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial color="#fda4af" transparent opacity={0.5} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.07, 0.138]}>
          <boxGeometry args={[0.07, 0.012, 0.01]} />
          <meshStandardMaterial color="#ef4444" roughness={0.5} />
        </mesh>
      </group>

      <mesh position={[-0.1, 0.46, 0.12]} rotation={[-1.02, 0, 0]} castShadow>
        <boxGeometry args={[0.16, 0.34, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.8} />
      </mesh>
      <mesh position={[0.1, 0.46, 0.12]} rotation={[-1.02, 0, 0]} castShadow>
        <boxGeometry args={[0.16, 0.34, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.8} />
      </mesh>

      <mesh position={[-0.1, 0.21, 0.28]} castShadow>
        <boxGeometry args={[0.12, 0.24, 0.12]} />
        <meshStandardMaterial color="#1f2937" roughness={0.85} />
      </mesh>
      <mesh position={[0.1, 0.21, 0.28]} castShadow>
        <boxGeometry args={[0.12, 0.24, 0.12]} />
        <meshStandardMaterial color="#1f2937" roughness={0.85} />
      </mesh>

      <mesh position={[-0.1, 0.03, 0.35]} castShadow>
        <boxGeometry args={[0.15, 0.05, 0.2]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.1, 0.03, 0.35]} castShadow>
        <boxGeometry args={[0.15, 0.05, 0.2]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      <mesh position={[-0.25, 0.64, 0.08]} rotation={[-0.45, 0, -0.52]} castShadow>
        <boxGeometry args={[0.12, 0.36, 0.12]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[0.25, 0.66, 0.02]} rotation={[0.05, 0, 0.45]} castShadow>
        <boxGeometry args={[0.12, 0.36, 0.12]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
    </group>
  );
}

export function Cow({
  startPos,
  roamRadius = 2.6,
}: {
  startPos: [number, number, number];
  roamRadius?: number;
}) {
  const ref = useRef<THREE.Group>(null!);
  const headRef = useRef<THREE.Group>(null!);
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime * 0.22 + phase;

    const px = startPos[0] + Math.sin(t) * roamRadius * 0.62;
    const pz = startPos[2] + Math.cos(t * 0.78) * roamRadius * 0.46;

    ref.current.position.x = px;
    ref.current.position.z = pz;
    ref.current.rotation.y = Math.atan2(Math.cos(t) * 0.62, -Math.sin(t * 0.78) * 0.46 * 0.78);

    if (headRef.current) {
      headRef.current.rotation.x = -0.18 + Math.sin(state.clock.elapsedTime * 3.1 + phase) * 0.16;
      headRef.current.position.y = 0.66 + Math.abs(Math.sin(state.clock.elapsedTime * 1.8 + phase)) * 0.04;
    }
  });

  return (
    <group ref={ref} position={startPos}>
      <mesh position={[0, 0.56, 0]} castShadow>
        <boxGeometry args={[1.3, 0.72, 0.58]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.68} />
      </mesh>

      <mesh position={[-0.15, 0.68, 0.17]} castShadow>
        <boxGeometry args={[0.35, 0.2, 0.2]} />
        <meshStandardMaterial color="#111827" roughness={0.82} />
      </mesh>
      <mesh position={[0.22, 0.48, -0.16]} castShadow>
        <boxGeometry args={[0.32, 0.2, 0.18]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} />
      </mesh>

      <group ref={headRef} position={[0.76, 0.66, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.44, 0.36, 0.34]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.65} />
        </mesh>
        <mesh position={[0.22, -0.08, 0]} castShadow>
          <boxGeometry args={[0.24, 0.18, 0.2]} />
          <meshStandardMaterial color="#d6d3d1" roughness={0.65} />
        </mesh>
        <mesh position={[0.04, 0.18, -0.1]} castShadow>
          <coneGeometry args={[0.05, 0.14, 6]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
        </mesh>
        <mesh position={[0.04, 0.18, 0.1]} castShadow>
          <coneGeometry args={[0.05, 0.14, 6]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
        </mesh>
      </group>

      {[
        [-0.38, 0.2, -0.2],
        [-0.38, 0.2, 0.2],
        [0.35, 0.2, -0.2],
        [0.35, 0.2, 0.2],
      ].map((leg, index) => (
        <mesh key={`cow-leg-${index}`} position={leg as [number, number, number]} castShadow>
          <boxGeometry args={[0.14, 0.4, 0.14]} />
          <meshStandardMaterial color="#111827" roughness={0.85} />
        </mesh>
      ))}

      <mesh position={[-0.68, 0.68, 0]} rotation={[0.2, 0, 0.8]} castShadow>
        <boxGeometry args={[0.05, 0.05, 0.3]} />
        <meshStandardMaterial color="#1f2937" roughness={0.75} />
      </mesh>
    </group>
  );
}

export function TalkingGroup({ position }: { position: [number, number, number] }) {
  const centerGlowRef = useRef<THREE.Mesh>(null!);

  useFrame((state) => {
    if (!centerGlowRef.current) return;
    const mat = centerGlowRef.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = 0.35 + Math.sin(state.clock.elapsedTime * 2.8) * 0.12;
  });

  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <ringGeometry args={[2.2, 2.8, 40]} />
        <meshStandardMaterial color="#fde68a" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>

      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.75, 0.84, 10]} />
        <meshStandardMaterial color="#92400e" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.86, 0]} castShadow>
        <cylinderGeometry args={[1.12, 1.12, 0.08, 16]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.5} metalness={0.1} />
      </mesh>

      <Person position={[-1.35, 0, 0.5]} rotation={Math.PI / 8} color="#f97316" chatting />
      <Person position={[1.25, 0, 0.55]} rotation={Math.PI - Math.PI / 8} color="#22c55e" chatting />
      <Person position={[-0.2, 0, -1.5]} rotation={0} color="#38bdf8" chatting />
      <Person position={[0.85, 0, -1.15]} rotation={-Math.PI / 4} color="#a78bfa" chatting />

      <mesh ref={centerGlowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.9, 24]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={0.35}
          transparent
          opacity={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      <Float speed={1.6} rotationIntensity={0.2} floatIntensity={0.2}>
        <Text
          position={[0, 2.6, 0]}
          fontSize={0.28}
          color="#0f172a"
          outlineWidth={0.02}
          outlineColor="#fffbeb"
          anchorX="center"
          anchorY="middle"
        >
          PARK CHAT
        </Text>
      </Float>
    </group>
  );
}

export function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.35, 2.4, 6]} />
          <meshStandardMaterial color="#78350f" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.0, 0]} castShadow>
          <coneGeometry args={[1.8, 2.5, 6]} />
          <meshStandardMaterial color="#15803d" flatShading />
        </mesh>
        <mesh position={[0, 4.0, 0]} castShadow>
          <coneGeometry args={[1.3, 2.0, 6]} />
          <meshStandardMaterial color="#22c55e" flatShading />
        </mesh>
        <mesh position={[0, 4.8, 0]} castShadow>
          <coneGeometry args={[0.8, 1.5, 6]} />
          <meshStandardMaterial color="#4ade80" flatShading />
        </mesh>
      </RigidBody>
    </group>
  );
}

export function RoundTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.25, 2.0, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.0, 0]} castShadow>
        <icosahedronGeometry args={[1.8, 1]} />
        <meshStandardMaterial color="#16a34a" flatShading />
      </mesh>
    </group>
  );
}

export function Fence({
  start,
  end,
}: {
  start: [number, number, number];
  end: [number, number, number];
}) {
  const dx = end[0] - start[0];
  const dz = end[2] - start[2];
  const length = Math.sqrt(dx * dx + dz * dz);
  const angle = Math.atan2(dx, dz);
  const midX = (start[0] + end[0]) / 2;
  const midZ = (start[2] + end[2]) / 2;
  const numPosts = Math.floor(length / 2);

  return (
    <group>
      <mesh position={[midX, 0.6, midZ]} rotation={[0, angle, 0]} castShadow>
        <boxGeometry args={[0.06, 0.06, length]} />
        <meshStandardMaterial color="#f5f5dc" />
      </mesh>
      <mesh position={[midX, 0.3, midZ]} rotation={[0, angle, 0]} castShadow>
        <boxGeometry args={[0.06, 0.06, length]} />
        <meshStandardMaterial color="#f5f5dc" />
      </mesh>
      {Array.from({ length: numPosts + 1 }).map((_, i) => {
        const t = numPosts > 0 ? i / numPosts : 0;
        return (
          <mesh key={i} position={[start[0] + dx * t, 0.4, start[2] + dz * t]} castShadow>
            <boxGeometry args={[0.08, 0.8, 0.08]} />
            <meshStandardMaterial color="#f5f5dc" />
          </mesh>
        );
      })}
    </group>
  );
}

export function Crosswalk({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[i * 0.9 - 2.25, 0.025, 0]}>
          <planeGeometry args={[0.5, 3]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      ))}
    </group>
  );
}

export function IntersectionPatch({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.031, 0]} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH + 1.0, ROAD_WIDTH + 1.0]} />
        <meshStandardMaterial color="#2f3b46" roughness={0.96} />
      </mesh>

      {[-1, 1].map((side) => (
        <mesh
          key={`stop-a-${side}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (ROAD_WIDTH / 2 - 0.45), 0.033, 0]}
        >
          <planeGeometry args={[0.16, ROAD_WIDTH - 1.4]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={`stop-b-${side}`}
          rotation={[-Math.PI / 2, Math.PI / 2, 0]}
          position={[0, 0.033, side * (ROAD_WIDTH / 2 - 0.45)]}
        >
          <planeGeometry args={[0.16, ROAD_WIDTH - 1.4]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
      ))}
    </group>
  );
}

export function Sidewalk({
  position,
  width,
  depth,
}: {
  position: [number, number, number];
  width: number;
  depth: number;
}) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial color="#d1d5db" roughness={0.95} />
    </mesh>
  );
}

export function Hydrant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.15, 0.7, 8]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>
    </group>
  );
}

export function Mailbox({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 1.0, 6]} />
        <meshStandardMaterial color="#4b5563" />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[0.4, 0.3, 0.25]} />
        <meshStandardMaterial color="#1d4ed8" />
      </mesh>
    </group>
  );
}

export function TrashCan({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.26, 0.85, 14]} />
        <meshStandardMaterial color="#374151" metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.08, 16]} />
        <meshStandardMaterial color="#1f2937" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.43, 0.21]}>
        <boxGeometry args={[0.22, 0.18, 0.02]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.4} />
      </mesh>
    </group>
  );
}

export function TrafficLight({
  position,
  rotation = 0,
  nightFactorRef,
}: {
  position: [number, number, number];
  rotation?: number;
  nightFactorRef: { current: number };
}) {
  const redRef = useRef<THREE.Mesh>(null!);
  const yellowRef = useRef<THREE.Mesh>(null!);
  const greenRef = useRef<THREE.Mesh>(null!);
  const auraRef = useRef<THREE.PointLight>(null!);
  const phaseOffset = useMemo(
    () => (Math.abs(position[0]) * 0.23 + Math.abs(position[2]) * 0.17) % 6,
    [position],
  );

  useFrame((state) => {
    const t = (state.clock.elapsedTime * 0.7 + phaseOffset) % 12;
    const redOn = t < 5;
    const yellowOn = t >= 5 && t < 6.5;
    const greenOn = t >= 6.5 && t < 11;
    const night = THREE.MathUtils.clamp(nightFactorRef.current, 0, 1);

    const applyLamp = (ref: { current: THREE.Mesh | null }, active: boolean, color: string) => {
      if (!ref.current) return;
      const mat = ref.current.material as THREE.MeshStandardMaterial;
      mat.color.set(color);
      mat.emissive.set(color);
      mat.emissiveIntensity = active ? 0.9 + night * 1.6 : 0.03 + night * 0.12;
    };

    applyLamp(redRef, redOn, '#ef4444');
    applyLamp(yellowRef, yellowOn, '#facc15');
    applyLamp(greenRef, greenOn, '#22c55e');

    if (auraRef.current) {
      auraRef.current.color.set(redOn ? '#ef4444' : yellowOn ? '#facc15' : '#22c55e');
      auraRef.current.intensity = (redOn || yellowOn || greenOn ? 0.25 : 0.1) + night * 1.8;
    }
  });

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotation, 0]} colliders="ball">
      <group>
        <mesh position={[0, 1.6, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 3.2, 10]} />
          <meshStandardMaterial color="#111827" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3.2, 0]} castShadow>
          <boxGeometry args={[0.34, 0.9, 0.34]} />
          <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.35} />
        </mesh>

        <mesh ref={redRef} position={[0, 3.45, 0.18]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#7f1d1d" emissive="#7f1d1d" emissiveIntensity={0.1} />
        </mesh>
        <mesh ref={yellowRef} position={[0, 3.2, 0.18]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#713f12" emissive="#713f12" emissiveIntensity={0.1} />
        </mesh>
        <mesh ref={greenRef} position={[0, 2.95, 0.18]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#14532d" emissive="#14532d" emissiveIntensity={0.1} />
        </mesh>

        <pointLight ref={auraRef} position={[0, 3.2, 0.32]} intensity={0} distance={4} decay={2} color="#ef4444" />
      </group>
    </RigidBody>
  );
}

export function Road({
  position,
  width,
  length,
  rotation = 0,
}: {
  position: [number, number, number];
  width: number;
  length: number;
  rotation?: number;
}) {
  const dashCount = Math.floor(length / 4);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#313d49" roughness={0.95} />
      </mesh>

      {[-1, 1].map((side) => (
        <mesh
          key={`shoulder-${side}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (width / 2 - 0.55), 0.002, 0]}
        >
          <planeGeometry args={[0.8, length]} />
          <meshStandardMaterial color="#27313b" roughness={0.98} />
        </mesh>
      ))}

      {Array.from({ length: dashCount }).map((_, i) => (
        <mesh key={`dash-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, i * 4 - length / 2 + 2]}>
          <planeGeometry args={[0.18, 1.55]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      ))}

      {[-1, 1].map((side) => (
        <mesh
          key={`edge-${side}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (width / 2 - 0.3), 0.005, 0]}
        >
          <planeGeometry args={[0.12, length]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
      ))}

      {[-1, 1].map((lane) => (
        <mesh key={`wear-${lane}`} rotation={[-Math.PI / 2, 0, 0]} position={[lane * 1.2, 0.001, 0]}>
          <planeGeometry args={[0.35, length]} />
          <meshStandardMaterial color="#4b5563" transparent opacity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

export function CurvedRoad({
  center,
  radius,
  startAngle,
  endAngle,
  width = ROAD_WIDTH,
  segments = 14,
}: {
  center: [number, number, number];
  radius: number;
  startAngle: number;
  endAngle: number;
  width?: number;
  segments?: number;
}) {
  const segData = useMemo(() => {
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const angle = startAngle + (endAngle - startAngle) * t;
      pts.push({
        x: center[0] + Math.cos(angle) * radius,
        z: center[2] + Math.sin(angle) * radius,
      });
    }
    return pts.slice(0, -1).map((p, i) => {
      const next = pts[i + 1];
      const midX = (p.x + next.x) / 2;
      const midZ = (p.z + next.z) / 2;
      const dx = next.x - p.x;
      const dz = next.z - p.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      const angle = Math.atan2(dx, dz);
      return { midX, midZ, len, angle };
    });
  }, [center, radius, startAngle, endAngle, segments]);

  return (
    <group>
      {segData.map((s, i) => (
        <group key={i} position={[s.midX, center[1], s.midZ]} rotation={[0, s.angle, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[width, s.len * 1.12]} />
            <meshStandardMaterial color="#313d49" roughness={0.95} />
          </mesh>

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <planeGeometry args={[0.18, s.len * 0.65]} />
            <meshStandardMaterial color="#fbbf24" transparent opacity={0.7} />
          </mesh>

          {[-1, 1].map((side) => (
            <mesh
              key={side}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[side * (width / 2 - 0.3), 0.005, 0]}
            >
              <planeGeometry args={[0.12, s.len * 1.12]} />
              <meshStandardMaterial color="#e5e7eb" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function FenceWall({
  position,
  rotY,
  length,
}: {
  position: [number, number, number];
  rotY: number;
  length: number;
}) {
  const numPosts = Math.floor(length / 4);
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotY, 0]} colliders="cuboid">
      <mesh position={[0, 10, 0]}>
        <boxGeometry args={[length, 20, 1]} />
        <meshStandardMaterial transparent opacity={0} />
      </mesh>

      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[length, 0.8, 0.6]} />
        <meshStandardMaterial color="#6b7280" roughness={0.9} />
      </mesh>

      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[length, 0.05, 0.05]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} />
      </mesh>
      <mesh position={[0, 2.0, 0]}>
        <boxGeometry args={[length, 0.05, 0.05]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} />
      </mesh>

      {Array.from({ length: numPosts + 1 }).map((_, i) => (
        <mesh key={i} position={[-length / 2 + i * 4, 1.4, 0]} castShadow>
          <boxGeometry args={[0.1, 2.0, 0.1]} />
          <meshStandardMaterial color="#1f2937" metalness={0.8} />
        </mesh>
      ))}
    </RigidBody>
  );
}

export function Temple({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotation, 0]} colliders="cuboid">
      <group>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.2, 0.5, 8.2]} />
          <meshStandardMaterial color="#c8b79a" roughness={0.9} />
        </mesh>

        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[7.2, 0.28, 7.2]} />
          <meshStandardMaterial color="#bfa57f" roughness={0.85} />
        </mesh>

        <mesh position={[0, 1.4, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
          <boxGeometry args={[6.1, 1.2, 6.1]} />
          <meshStandardMaterial color="#e2d1b0" roughness={0.76} />
        </mesh>

        <mesh position={[0, 1.2, 3.1]}>
          <boxGeometry args={[1.5, 1.55, 0.14]} />
          <meshStandardMaterial color="#4b5563" roughness={0.7} />
        </mesh>

        {[-2.1, 0, 2.1].map((x) =>
          [-2.1, 2.1].map((z) => (
            <mesh key={`temple-pillar-${x}-${z}`} position={[x, 1.45, z]} castShadow>
              <cylinderGeometry args={[0.22, 0.26, 1.38, 10]} />
              <meshStandardMaterial color="#f3e8d2" roughness={0.65} />
            </mesh>
          )),
        )}

        <mesh position={[0, 2.15, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
          <cylinderGeometry args={[2.65, 3.15, 0.6, 12]} />
          <meshStandardMaterial color="#c4903c" roughness={0.62} metalness={0.12} />
        </mesh>

        <mesh position={[0, 3.45, 0]} castShadow receiveShadow userData={CAMERA_OCCLUDER}>
          <coneGeometry args={[2.15, 2.6, 8]} />
          <meshStandardMaterial color="#b9772c" roughness={0.6} metalness={0.12} />
        </mesh>

        {[
          [-2.3, 2.45, -2.3],
          [2.3, 2.45, -2.3],
          [-2.3, 2.45, 2.3],
          [2.3, 2.45, 2.3],
        ].map((entry, index) => (
          <mesh key={`temple-side-spire-${index}`} position={entry as [number, number, number]} castShadow>
            <coneGeometry args={[0.45, 1.0, 6]} />
            <meshStandardMaterial color="#ca8a2c" roughness={0.62} />
          </mesh>
        ))}

        <mesh position={[0, 4.85, 0]} castShadow>
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.22} />
        </mesh>

        {[0, 1, 2].map((step) => (
          <mesh key={`temple-step-${step}`} position={[0, 0.13 + step * 0.11, 4.08 + step * 0.26]} castShadow>
            <boxGeometry args={[2.6 - step * 0.35, 0.1, 0.36]} />
            <meshStandardMaterial color="#d6c1a1" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </RigidBody>
  );
}

export function DirectionSignboard({
  position,
  rotation = 0,
  title,
  lines,
}: {
  position: [number, number, number];
  rotation?: number;
  title: string;
  lines: string[];
}) {
  const visibleLines = lines.slice(0, 4).map((line) => {
    const parts = line.split('|').map((item) => item.trim());
    const hasColumns = parts.length >= 2;
    const arrow = hasColumns ? parts[0] : '->';
    const label = hasColumns ? parts[1] : line;
    const distance = hasColumns ? parts[2] ?? '' : '';
    return {
      arrow: arrow || '->',
      label: label || line,
      distance: distance || '',
    };
  });

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotation, 0]} colliders="ball">
      <group>
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 3.0, 12]} />
          <meshStandardMaterial color="#6b7280" roughness={0.55} metalness={0.42} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.34, 0.4, 0.24, 14]} />
          <meshStandardMaterial color="#4b5563" metalness={0.3} roughness={0.65} />
        </mesh>

        <mesh position={[0, 4.6, 0]} castShadow>
          <boxGeometry args={[6.6, 3.1, 0.28]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.58} metalness={0.08} />
        </mesh>
        <mesh position={[0, 4.6, 0.15]}>
          <planeGeometry args={[6.2, 2.7]} />
          <meshStandardMaterial color="#1d4ed8" />
        </mesh>
        <mesh position={[0, 5.78, 0.16]}>
          <planeGeometry args={[6.0, 0.36]} />
          <meshStandardMaterial color="#1e40af" />
        </mesh>

        <Text
          position={[0, 5.78, 0.17]}
          fontSize={0.22}
          color="#f8fafc"
          anchorX="center"
          anchorY="middle"
          maxWidth={5.9}
        >
          {title}
        </Text>

        {visibleLines.map((line, index) => (
          <group key={`sign-row-${index}`}>
            <Text
              position={[-2.84, 5.18 - index * 0.62, 0.17]}
              fontSize={0.34}
              color="#ffffff"
              anchorX="left"
              anchorY="middle"
            >
              {line.arrow}
            </Text>

            <Text
              position={[-2.2, 5.16 - index * 0.62, 0.17]}
              fontSize={0.23}
              color="#f8fafc"
              anchorX="left"
              anchorY="middle"
              maxWidth={3.55}
            >
              {line.label}
            </Text>

            {line.distance ? (
              <Text
                position={[2.82, 5.16 - index * 0.62, 0.17]}
                fontSize={0.2}
                color="#f8fafc"
                anchorX="right"
                anchorY="middle"
              >
                {line.distance}
              </Text>
            ) : null}

            {index < visibleLines.length - 1 ? (
              <mesh position={[0, 4.88 - index * 0.62, 0.165]}>
                <planeGeometry args={[5.72, 0.02]} />
                <meshStandardMaterial color="#bfdbfe" />
              </mesh>
            ) : null}
          </group>
        ))}

        <group rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 4.6, 0.15]}>
            <planeGeometry args={[6.2, 2.7]} />
            <meshStandardMaterial color="#1d4ed8" />
          </mesh>
          <mesh position={[0, 5.78, 0.16]}>
            <planeGeometry args={[6.0, 0.36]} />
            <meshStandardMaterial color="#1e40af" />
          </mesh>

          <Text
            position={[0, 5.78, 0.17]}
            fontSize={0.22}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
            maxWidth={5.9}
          >
            {title}
          </Text>

          {visibleLines.map((line, index) => (
            <group key={`sign-row-back-${index}`}>
              <Text
                position={[-2.84, 5.18 - index * 0.62, 0.17]}
                fontSize={0.34}
                color="#ffffff"
                anchorX="left"
                anchorY="middle"
              >
                {line.arrow}
              </Text>

              <Text
                position={[-2.2, 5.16 - index * 0.62, 0.17]}
                fontSize={0.23}
                color="#f8fafc"
                anchorX="left"
                anchorY="middle"
                maxWidth={3.55}
              >
                {line.label}
              </Text>

              {line.distance ? (
                <Text
                  position={[2.82, 5.16 - index * 0.62, 0.17]}
                  fontSize={0.2}
                  color="#f8fafc"
                  anchorX="right"
                  anchorY="middle"
                >
                  {line.distance}
                </Text>
              ) : null}

              {index < visibleLines.length - 1 ? (
                <mesh position={[0, 4.88 - index * 0.62, 0.165]}>
                  <planeGeometry args={[5.72, 0.02]} />
                  <meshStandardMaterial color="#bfdbfe" />
                </mesh>
              ) : null}
            </group>
          ))}
        </group>
      </group>
    </RigidBody>
  );
}
