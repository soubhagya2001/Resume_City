import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GithubProjectInfo } from './types';

const INTERNET_TEXTURES = {
  grass: 'https://threejs.org/examples/textures/terrain/grasslight-big.jpg',
  wood: 'https://threejs.org/examples/textures/hardwood2_diffuse.jpg',
  roof: 'https://threejs.org/examples/textures/brick_diffuse.jpg',
  waterNormal: 'https://threejs.org/examples/textures/waternormals.jpg',
  bloomSprite: 'https://threejs.org/examples/textures/sprites/disc.png',
};

function useFarmTextures() {
  const textures = useTexture(INTERNET_TEXTURES);

  useMemo(() => {
    textures.grass.wrapS = THREE.RepeatWrapping;
    textures.grass.wrapT = THREE.RepeatWrapping;
    textures.grass.repeat.set(6, 6);

    textures.wood.wrapS = THREE.RepeatWrapping;
    textures.wood.wrapT = THREE.RepeatWrapping;
    textures.wood.repeat.set(2.2, 2.2);

    textures.roof.wrapS = THREE.RepeatWrapping;
    textures.roof.wrapT = THREE.RepeatWrapping;
    textures.roof.repeat.set(2.4, 1.7);

    textures.waterNormal.wrapS = THREE.RepeatWrapping;
    textures.waterNormal.wrapT = THREE.RepeatWrapping;
    textures.waterNormal.repeat.set(3, 3);

    [textures.grass, textures.wood, textures.roof, textures.waterNormal, textures.bloomSprite].forEach((texture) => {
      texture.needsUpdate = true;
    });
  }, [textures]);

  return textures;
}

function hueForLanguage(language: string) {
  let hash = 0;
  for (let i = 0; i < language.length; i += 1) {
    hash = (hash * 31 + language.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

function colorForLanguage(language: string) {
  const hue = hueForLanguage(language);
  return `hsl(${hue}, 58%, 46%)`;
}

function normalizePlantHeight(commitCount: number, minCommit: number, maxCommit: number) {
  const safeMin = Math.max(1, minCommit);
  const safeMax = Math.max(safeMin + 1, maxCommit);

  const minLog = Math.log(safeMin + 1);
  const maxLog = Math.log(safeMax + 1);
  const currentLog = Math.log(Math.max(1, commitCount) + 1);

  const ratio = THREE.MathUtils.clamp((currentLog - minLog) / (maxLog - minLog), 0, 1);
  return 0.8 + ratio * 3.2;
}

function stableHash(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function variantForProject(project: GithubProjectInfo, language: string) {
  return stableHash(`${project.id}-${project.name}-${language}`) % 3;
}

function yawTowardsTarget(fromX: number, fromZ: number, targetX: number, targetZ: number) {
  return Math.atan2(targetX - fromX, targetZ - fromZ);
}

export function FarmBoundary({ size = 120 }: { size?: number }) {
  const half = size / 2;
  const postCount = Math.max(20, Math.floor(size / 4));
  const postPositions = useMemo(
    () => Array.from({ length: postCount + 1 }, (_, index) => -half + (index * size) / postCount),
    [half, postCount, size],
  );

  return (
    <group>
      {postPositions.map((value, index) => (
        <group key={`post-z-${index}`}>
          <mesh position={[value, 0.8, -half]} castShadow>
            <boxGeometry args={[0.18, 1.6, 0.18]} />
            <meshStandardMaterial color="#92400e" roughness={0.88} />
          </mesh>
          <mesh position={[value, 0.8, half]} castShadow>
            <boxGeometry args={[0.18, 1.6, 0.18]} />
            <meshStandardMaterial color="#92400e" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {postPositions.map((value, index) => (
        <group key={`post-x-${index}`}>
          <mesh position={[-half, 0.8, value]} castShadow>
            <boxGeometry args={[0.18, 1.6, 0.18]} />
            <meshStandardMaterial color="#92400e" roughness={0.88} />
          </mesh>
          <mesh position={[half, 0.8, value]} castShadow>
            <boxGeometry args={[0.18, 1.6, 0.18]} />
            <meshStandardMaterial color="#92400e" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {[0.5, 1.05].map((railY) => (
        <group key={`rail-${railY}`}>
          <mesh position={[0, railY, -half]} castShadow>
            <boxGeometry args={[size, 0.11, 0.11]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
          <mesh position={[0, railY, half]} castShadow>
            <boxGeometry args={[size, 0.11, 0.11]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
          <mesh position={[-half, railY, 0]} castShadow>
            <boxGeometry args={[0.11, 0.11, size]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
          <mesh position={[half, railY, 0]} castShadow>
            <boxGeometry args={[0.11, 0.11, size]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {[[-half, -half], [half, -half], [-half, half], [half, half]].map(([x, z], index) => (
        <mesh key={`corner-tree-${index}`} position={[x * 0.92, 1.1, z * 0.92]} castShadow>
          <coneGeometry args={[1.4, 2.2, 8]} />
          <meshStandardMaterial color="#166534" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

interface IrrigationSegment {
  key: string;
  position: [number, number, number];
  size: [number, number, number];
}

function buildIrrigationSegment(
  key: string,
  start: [number, number],
  end: [number, number],
): IrrigationSegment | null {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.max(Math.abs(dx), Math.abs(dz));

  if (length < 0.5) return null;

  const alongX = Math.abs(dx) >= Math.abs(dz);
  return {
    key,
    position: [(start[0] + end[0]) / 2, 0.04, (start[1] + end[1]) / 2],
    size: alongX ? [length + 0.55, 0.06, 0.62] : [0.62, 0.06, length + 0.55],
  };
}

export function FarmIrrigationNetwork({
  source,
  targets,
}: {
  source: [number, number, number];
  targets: [number, number, number][];
}) {
  const textures = useFarmTextures();
  const normalScale = useMemo(() => new THREE.Vector2(0.32, 0.32), []);
  const flowHighlightsRef = useRef<THREE.Mesh[]>([]);

  const segments = useMemo(() => {
    const sourcePoint: [number, number] = [source[0], source[2]];
    const seen = new Set<string>();
    const result: IrrigationSegment[] = [];

    const addSegment = (start: [number, number], end: [number, number], index: number, suffix: string) => {
      const idParts = [
        Math.min(start[0], end[0]).toFixed(2),
        Math.min(start[1], end[1]).toFixed(2),
        Math.max(start[0], end[0]).toFixed(2),
        Math.max(start[1], end[1]).toFixed(2),
      ];
      const id = idParts.join(':');
      if (seen.has(id)) return;

      const segment = buildIrrigationSegment(`irrigation-${suffix}-${index}`, start, end);
      if (!segment) return;

      seen.add(id);
      result.push(segment);
    };

    targets.forEach((target, index) => {
      const targetPoint: [number, number] = [target[0], target[2]];
      const horizontalEnd: [number, number] = [targetPoint[0], sourcePoint[1]];

      addSegment(sourcePoint, horizontalEnd, index, 'h');
      addSegment(horizontalEnd, targetPoint, index, 'v');
    });

    return result;
  }, [source, targets]);

  useEffect(() => {
    flowHighlightsRef.current = flowHighlightsRef.current.slice(0, segments.length);
  }, [segments.length]);

  useFrame((state) => {
    const pulse = 0.28 + Math.sin(state.clock.elapsedTime * 3.6) * 0.08;
    flowHighlightsRef.current.forEach((mesh, index) => {
      if (!mesh.material || !(mesh.material instanceof THREE.MeshStandardMaterial)) return;
      const material = mesh.material;
      const wave = 0.2 + Math.sin(state.clock.elapsedTime * 2.2 + index * 0.5) * 0.09;
      material.emissiveIntensity = pulse + wave;
    });
  });

  return (
    <group>
      {segments.map((segment, index) => (
        <group key={segment.key}>
          <mesh position={[segment.position[0], 0.02, segment.position[2]]} receiveShadow>
            <boxGeometry args={[segment.size[0], 0.04, segment.size[2]]} />
            <meshStandardMaterial color="#7c5e3a" roughness={1} />
          </mesh>

          <mesh position={[segment.position[0], 0.054, segment.position[2]]} receiveShadow>
            <boxGeometry args={[segment.size[0] * 0.82, 0.024, segment.size[2] * 0.82]} />
            <meshStandardMaterial
              color="#60a5fa"
              normalMap={textures.waterNormal}
              normalScale={normalScale}
              transparent
              opacity={0.88}
              roughness={0.2}
              metalness={0.06}
            />
          </mesh>

          <mesh
            ref={(node) => {
              if (node) {
                flowHighlightsRef.current[index] = node;
              }
            }}
            position={[segment.position[0], 0.071, segment.position[2]]}
            receiveShadow
          >
            <boxGeometry args={[segment.size[0] * 0.38, 0.012, segment.size[2] * 0.38]} />
            <meshStandardMaterial color="#bfdbfe" emissive="#93c5fd" emissiveIntensity={0.24} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {targets.map((target, index) => (
        <mesh key={`irrigation-node-${index}`} position={[target[0], 0.08, target[2]]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.09, 16]} />
          <meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={0.18} roughness={0.38} />
        </mesh>
      ))}
    </group>
  );
}

export function FarmHouseGate({
  position,
  onReturn,
}: {
  position: [number, number, number];
  onReturn: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const textures = useFarmTextures();

  return (
    <group position={position}>
      <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.2, 4.7, 6.8]} />
        <meshStandardMaterial map={textures.wood} color="#d6b68e" roughness={0.84} />
      </mesh>

      <mesh position={[0, 5.98, 0]} castShadow>
        <coneGeometry args={[5.35, 2.55, 4]} />
        <meshStandardMaterial map={textures.roof} color="#8b5a2b" roughness={0.78} />
      </mesh>

      <mesh position={[3.1, 5.96, -1.6]} castShadow>
        <boxGeometry args={[0.75, 1.7, 0.75]} />
        <meshStandardMaterial color="#6b7280" roughness={0.72} />
      </mesh>

      <mesh position={[0, 4.72, 0]}>
        <boxGeometry args={[9.3, 0.1, 6.9]} />
        <meshStandardMaterial color="#7c2d12" roughness={0.9} />
      </mesh>

      <mesh position={[0, 0.22, 2.6]} receiveShadow>
        <boxGeometry args={[6.2, 0.28, 2.4]} />
        <meshStandardMaterial color="#92400e" roughness={0.9} />
      </mesh>

      <mesh
        position={[0, 1.45, 3.42]}
        castShadow
        onPointerOver={() => setIsHovered(true)}
        onPointerOut={() => setIsHovered(false)}
        onClick={(event) => {
          event.stopPropagation();
          onReturn();
        }}
      >
        <boxGeometry args={[2.8, 2.9, 0.16]} />
        <meshStandardMaterial
          color={isHovered ? '#2563eb' : '#1d4ed8'}
          emissive={isHovered ? '#1d4ed8' : '#1e40af'}
          emissiveIntensity={isHovered ? 0.7 : 0.35}
          roughness={0.5}
        />
      </mesh>

      {[-2.6, 2.6].map((x, index) => (
        <group key={`farmhouse-window-${index}`} position={[x, 2.3, 3.45]}>
          <mesh>
            <boxGeometry args={[1.2, 1.2, 0.13]} />
            <meshStandardMaterial color="#0f172a" emissive="#1d4ed8" emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.08, 1.15, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[1.15, 0.08, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
        </group>
      ))}

      <Text
        position={[0, 1.45, 3.56]}
        fontSize={0.28}
        color="#f8fafc"
        anchorX="center"
        anchorY="middle"
        maxWidth={2.5}
      >
        BACK TO CITY
      </Text>

      <Text
        position={[0, 6.15, 2.9]}
        fontSize={0.42}
        color="#f8fafc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#1f2937"
      >
        FARMHOUSE GATEWAY
      </Text>
    </group>
  );
}

export function WaterFacility({ position }: { position: [number, number, number] }) {
  const textures = useFarmTextures();
  const waterMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const valveRef = useRef<THREE.Group>(null);
  const normalScale = useMemo(() => new THREE.Vector2(0.35, 0.35), []);

  useFrame((state) => {
    if (!waterMaterialRef.current?.normalMap) return;

    const t = state.clock.elapsedTime * 0.06;
    waterMaterialRef.current.normalMap.offset.set(t, -t * 0.72);

    if (valveRef.current) {
      valveRef.current.rotation.y += 0.01;
      valveRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 2.2) * 0.04;
    }
  });

  return (
    <group position={position}>
      {/* Primary reservoir */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6.2, 52]} />
        <meshStandardMaterial
          ref={waterMaterialRef}
          color="#60a5fa"
          normalMap={textures.waterNormal}
          normalScale={normalScale}
          transparent
          opacity={0.9}
          metalness={0.1}
          roughness={0.25}
        />
      </mesh>

      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.9, 6.4, 52]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.74} />
      </mesh>

      {/* Elevated water tank for visual hierarchy */}
      {[[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]].map(([x, z], index) => (
        <mesh key={`tank-leg-${index}`} position={[x, 1.35, z]} castShadow>
          <boxGeometry args={[0.2, 2.4, 0.2]} />
          <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.45} />
        </mesh>
      ))}

      <mesh position={[0, 2.8, 0]} castShadow>
        <cylinderGeometry args={[1.9, 2.15, 1.7, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.32} />
      </mesh>

      <mesh position={[0, 3.76, 0]} castShadow>
        <coneGeometry args={[2.05, 0.62, 20]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.45} roughness={0.42} />
      </mesh>

      <mesh position={[0, 2.25, 1.96]} castShadow>
        <boxGeometry args={[0.34, 1.5, 0.28]} />
        <meshStandardMaterial color="#64748b" metalness={0.62} roughness={0.35} />
      </mesh>

      <mesh position={[-3.9, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 2.2, 14]} />
        <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[-2.5, 1.2, 0]} castShadow>
        <boxGeometry args={[3, 0.18, 0.18]} />
        <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} />
      </mesh>

      <mesh position={[2.6, 0.28, 0.2]} castShadow>
        <boxGeometry args={[1.3, 0.48, 1.3]} />
        <meshStandardMaterial color="#475569" roughness={0.55} />
      </mesh>

      <group ref={valveRef} position={[2.6, 0.62, 0.2]}>
        <mesh>
          <torusGeometry args={[0.38, 0.05, 10, 18]} />
          <meshStandardMaterial color="#f97316" metalness={0.2} roughness={0.5} />
        </mesh>
        {Array.from({ length: 4 }).map((_, index) => {
          const angle = (index / 4) * Math.PI * 2;
          return (
            <mesh key={`valve-spoke-${index}`} position={[Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2]}>
              <boxGeometry args={[0.05, 0.05, 0.28]} />
              <meshStandardMaterial color="#fb923c" roughness={0.45} />
            </mesh>
          );
        })}
      </group>

      <mesh position={[5.1, 0.14, 0]} castShadow>
        <boxGeometry args={[3.2, 0.22, 0.7]} />
        <meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={0.22} roughness={0.35} />
      </mesh>

      <mesh position={[6.6, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 0.3, 10]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={0.5} roughness={0.25} />
      </mesh>

      <Text position={[0, 0.5, -6.9]} fontSize={0.26} color="#1e3a8a" anchorX="center" anchorY="middle">
        WATER FACILITY
      </Text>
      <Text position={[0, 0.15, -7.45]} fontSize={0.14} color="#0f172a" anchorX="center" anchorY="middle">
        Pressure-regulated irrigation hub
      </Text>
    </group>
  );
}

export function AnimalHut({
  position,
  label,
  color,
}: {
  position: [number, number, number];
  label: string;
  color: string;
}) {
  const textures = useFarmTextures();

  return (
    <group position={position}>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.8, 2.1, 3.1]} />
        <meshStandardMaterial map={textures.wood} color={color} roughness={0.8} />
      </mesh>

      <mesh position={[0, 2.88, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.4, 1.55, 4]} />
        <meshStandardMaterial map={textures.roof} color="#7c2d12" roughness={0.82} />
      </mesh>

      <mesh position={[0, 2.11, 0]}>
        <boxGeometry args={[3.85, 0.08, 3.15]} />
        <meshStandardMaterial color="#78350f" roughness={0.88} />
      </mesh>

      <mesh position={[0, 0.82, 1.58]}>
        <boxGeometry args={[1.35, 1.45, 0.08]} />
        <meshStandardMaterial color="#111827" roughness={0.9} />
      </mesh>

      {[-1.35, 1.35].map((x, index) => (
        <mesh key={`hut-window-${index}`} position={[x, 1.15, 1.59]}>
          <boxGeometry args={[0.55, 0.55, 0.08]} />
          <meshStandardMaterial color="#dbeafe" emissive="#1d4ed8" emissiveIntensity={0.12} />
        </mesh>
      ))}

      <mesh position={[0, 3.67, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[2.95, 0.22, 0.22]} />
        <meshStandardMaterial color="#78350f" roughness={0.76} />
      </mesh>

      <Text position={[0, 4.02, 0]} fontSize={0.24} color="#f8fafc" anchorX="center" anchorY="middle" outlineWidth={0.02} outlineColor="#111827">
        {label}
      </Text>
    </group>
  );
}

export function FarmAnimal({
  type,
  position,
  roamRadius = 1.3,
}: {
  type: 'hen' | 'pig' | 'cow';
  position: [number, number, number];
  roamRadius?: number;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime * 0.45 + phase;

    groupRef.current.position.x = position[0] + Math.sin(t) * roamRadius;
    groupRef.current.position.z = position[2] + Math.cos(t * 0.7) * roamRadius * 0.8;
    groupRef.current.position.y = position[1] + Math.abs(Math.sin(t * 2.6)) * 0.04;
    groupRef.current.rotation.y = Math.sin(t) * 0.35;
  });

  const bodyColor = type === 'hen' ? '#fef3c7' : type === 'pig' ? '#f9a8d4' : '#e2e8f0';
  const headScale = type === 'hen' ? 0.18 : type === 'pig' ? 0.24 : 0.28;
  const bodySize: [number, number, number] =
    type === 'hen' ? [0.34, 0.3, 0.45] : type === 'pig' ? [0.6, 0.42, 0.72] : [0.82, 0.52, 1.05];

  return (
    <group ref={groupRef} position={position}>
      <mesh position={[0, bodySize[1] / 2, 0]} castShadow>
        <boxGeometry args={bodySize} />
        <meshStandardMaterial color={bodyColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, bodySize[1] * 0.95, bodySize[2] * 0.3]} castShadow>
        <sphereGeometry args={[headScale, 16, 16]} />
        <meshStandardMaterial color={bodyColor} roughness={0.75} />
      </mesh>

      {type === 'pig' ? (
        <mesh position={[0, bodySize[1] * 0.9, bodySize[2] * 0.46]} castShadow>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshStandardMaterial color="#f472b6" roughness={0.75} />
        </mesh>
      ) : null}

      {type === 'hen' ? (
        <mesh position={[0, bodySize[1] * 0.9, bodySize[2] * 0.51]} castShadow>
          <coneGeometry args={[0.06, 0.16, 4]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.65} />
        </mesh>
      ) : null}

      {[-1, 1].map((x) => (
        <mesh key={`${type}-eye-${x}`} position={[x * headScale * 0.4, bodySize[1] * 1.02, bodySize[2] * 0.43]}>
          <sphereGeometry args={[0.02, 10, 10]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      ))}

      {[-1, 1].map((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${type}-leg-${x}-${z}`} position={[x * bodySize[0] * 0.32, 0.14, z * bodySize[2] * 0.28]} castShadow>
            <boxGeometry args={[0.08, 0.28, 0.08]} />
            <meshStandardMaterial color="#1f2937" roughness={0.8} />
          </mesh>
        )),
      )}
    </group>
  );
}

function BlossomCrown({
  plantHeight,
  color,
  bloomTexture,
  petals,
}: {
  plantHeight: number;
  color: string;
  bloomTexture: THREE.Texture;
  petals: number;
}) {
  return (
    <group position={[0, plantHeight + 0.32, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.22, 14, 14]} />
        <meshStandardMaterial color="#fde047" roughness={0.58} />
      </mesh>

      {Array.from({ length: petals }).map((_, index) => {
        const angle = (index / petals) * Math.PI * 2;
        const x = Math.cos(angle) * 0.29;
        const z = Math.sin(angle) * 0.29;

        return (
          <mesh key={`petal-${index}`} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, -angle]} castShadow>
            <planeGeometry args={[0.23, 0.23]} />
            <meshStandardMaterial map={bloomTexture} color={color} transparent alphaTest={0.15} roughness={0.48} />
          </mesh>
        );
      })}
    </group>
  );
}

function ConeCrown({ plantHeight, color }: { plantHeight: number; color: string }) {
  return (
    <group position={[0, plantHeight, 0]}>
      {[0, 1, 2].map((layer) => (
        <mesh key={`cone-layer-${layer}`} position={[0, 0.32 + layer * 0.38, 0]} castShadow>
          <coneGeometry args={[0.44 - layer * 0.1, 0.66, 10]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
      ))}
    </group>
  );
}

function ClusterCrown({ plantHeight, color }: { plantHeight: number; color: string }) {
  const offsets: [number, number, number][] = [
    [0, 0.42, 0],
    [0.24, 0.3, 0.1],
    [-0.22, 0.33, -0.08],
    [0.06, 0.56, -0.2],
  ];

  return (
    <group position={[0, plantHeight, 0]}>
      {offsets.map((offset, index) => (
        <mesh key={`cluster-${index}`} position={offset} castShadow>
          <sphereGeometry args={[0.22 + index * 0.02, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.68} />
        </mesh>
      ))}
    </group>
  );
}

function ProjectPlant({
  position,
  project,
  language,
  minCommit,
  maxCommit,
}: {
  position: [number, number, number];
  project: GithubProjectInfo;
  language: string;
  minCommit: number;
  maxCommit: number;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const [isHovered, setIsHovered] = useState(false);
  const textures = useFarmTextures();

  const plantHeight = normalizePlantHeight(project.commitCount, minCommit, maxCommit);
  const crownScale = 0.34 + plantHeight * 0.1;
  const languageColor = colorForLanguage(language);
  const variant = variantForProject(project, language);
  const petals = 7 + (stableHash(project.name) % 6);
  const fruitCount = Math.min(5, 1 + Math.floor(Math.max(0, project.stars) / 3));

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.4 + project.id * 0.03) * 0.03;
    const targetScale = isHovered ? 1.08 : 1;
    const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, delta * 7);
    groupRef.current.scale.set(nextScale, nextScale, nextScale);
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={(event) => {
        event.stopPropagation();
        setIsHovered(true);
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        setIsHovered(false);
      }}
      onClick={(event) => {
        event.stopPropagation();
        window.open(project.htmlUrl, '_blank', 'noopener,noreferrer');
      }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[0.52, 16]} />
        <meshStandardMaterial color="#7c5e3a" roughness={0.96} />
      </mesh>

      <mesh position={[0, plantHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, plantHeight, 10]} />
        <meshStandardMaterial color="#15803d" roughness={0.85} />
      </mesh>

      {variant === 0 ? <BlossomCrown plantHeight={plantHeight} color={languageColor} bloomTexture={textures.bloomSprite} petals={petals} /> : null}
      {variant === 1 ? <ConeCrown plantHeight={plantHeight} color={languageColor} /> : null}
      {variant === 2 ? <ClusterCrown plantHeight={plantHeight} color={languageColor} /> : null}

      {Array.from({ length: fruitCount }).map((_, index) => {
        const angle = (index / fruitCount) * Math.PI * 2;
        const radius = 0.14 + crownScale * 0.28;
        return (
          <mesh
            key={`fruit-${index}`}
            position={[Math.cos(angle) * radius, plantHeight + 0.22 + (index % 2) * 0.12, Math.sin(angle) * radius]}
            castShadow
          >
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial color="#f97316" roughness={0.52} />
          </mesh>
        );
      })}

      {isHovered ? (
        <group position={[0, plantHeight + crownScale + 0.62, 0]}>
          <mesh>
            <planeGeometry args={[2.7, 0.8]} />
            <meshStandardMaterial color="#0f172a" transparent opacity={0.86} />
          </mesh>

          <Text position={[0, 0.12, 0.01]} fontSize={0.14} color="#f8fafc" anchorX="center" anchorY="middle" maxWidth={2.4}>
            {project.name}
          </Text>
          <Text position={[0, -0.16, 0.01]} fontSize={0.11} color="#93c5fd" anchorX="center" anchorY="middle" maxWidth={2.3}>
            {`${project.commitCount} commits`}
          </Text>
        </group>
      ) : null}
    </group>
  );
}

function FarmFieldBillboard({
  position,
  rotationY,
  language,
  projectBoardText,
}: {
  position: [number, number, number];
  rotationY: number;
  language: string;
  projectBoardText: string;
}) {
  const plankCount = 5;
  const boardWidth = 3.4;
  const boardHeight = 2.15;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, -0.72, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.18, 1.52, 12]} />
        <meshStandardMaterial color="#bc7a46" roughness={0.75} />
      </mesh>

      <mesh position={[0, -1.46, 0]} castShadow>
        <boxGeometry args={[0.68, 0.1, 0.2]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.78} />
      </mesh>

      <mesh position={[0, boardHeight / 2 + 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 0.42, 10]} />
        <meshStandardMaterial color="#d3a273" roughness={0.68} />
      </mesh>

      <mesh position={[0, 0.02, 0]} castShadow>
        <boxGeometry args={[boardWidth, boardHeight, 0.14]} />
        <meshStandardMaterial color="#deb58c" roughness={0.72} />
      </mesh>

      {Array.from({ length: plankCount - 1 }).map((_, index) => {
        const y = 0.02 - boardHeight / 2 + ((index + 1) * boardHeight) / plankCount;

        return (
          <group key={`board-seam-${index}`}>
            <mesh position={[0, y, 0.075]}>
              <boxGeometry args={[boardWidth - 0.14, 0.02, 0.01]} />
              <meshStandardMaterial color="#a66b3d" roughness={0.84} />
            </mesh>
            <mesh position={[0, y, -0.075]}>
              <boxGeometry args={[boardWidth - 0.14, 0.02, 0.01]} />
              <meshStandardMaterial color="#a66b3d" roughness={0.84} />
            </mesh>
          </group>
        );
      })}

      <mesh position={[0, -0.05, 0.08]}>
        <planeGeometry args={[boardWidth - 0.5, boardHeight - 0.55]} />
        <meshStandardMaterial color="#f8efe1" roughness={0.94} />
      </mesh>

      {[
        [-boardWidth * 0.34, boardHeight * 0.34],
        [boardWidth * 0.29, -boardHeight * 0.28],
      ].map(([x, y], index) => (
        <mesh key={`board-bolt-${index}`} position={[x, y + 0.02, 0.09]} castShadow>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#9a5f33" roughness={0.45} metalness={0.22} />
        </mesh>
      ))}

      <Text position={[0, 0.62, 0.1]} fontSize={0.2} color="#1f2937" anchorX="center" anchorY="middle" maxWidth={2.8}>
        {`${language.toUpperCase()} PROJECTS`}
      </Text>
      <Text
        position={[0, -0.18, 0.1]}
        fontSize={0.11}
        color="#334155"
        anchorX="center"
        anchorY="middle"
        maxWidth={2.66}
        lineHeight={1.2}
        textAlign="left"
      >
        {projectBoardText}
      </Text>
    </group>
  );
}

export function LanguageField({
  position,
  language,
  projects,
  minCommit,
  maxCommit,
  farmHousePosition,
}: {
  position: [number, number, number];
  language: string;
  projects: GithubProjectInfo[];
  minCommit: number;
  maxCommit: number;
  farmHousePosition: [number, number, number];
}) {
  const textures = useFarmTextures();

  const fieldSize = 13.6;
  const rows = Math.ceil(Math.sqrt(projects.length || 1));
  const cols = Math.ceil((projects.length || 1) / rows);
  const innerSpan = fieldSize - 3.4;
  const furrowCount = 7;
  const boardOffsetX = fieldSize * 0.35;
  const boardOffsetZ = -fieldSize * 0.36;
  const projectBoardText = useMemo(() => {
    const limit = 5;
    const lines = projects.slice(0, limit).map((project, index) => {
      const name = project.name.length > 22 ? `${project.name.slice(0, 21)}.` : project.name;
      return `${index + 1}. ${name}`;
    });

    if (projects.length > limit) {
      lines.push(`+${projects.length - limit} more projects`);
    }

    return lines.join('\n');
  }, [projects]);

  const billboardRotation = useMemo(() => {
    const boardWorldX = position[0] + boardOffsetX;
    const boardWorldZ = position[2] + boardOffsetZ;

    return yawTowardsTarget(boardWorldX, boardWorldZ, farmHousePosition[0], farmHousePosition[2]);
  }, [position, boardOffsetX, boardOffsetZ, farmHousePosition]);

  return (
    <group position={position}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[fieldSize, 0.18, fieldSize]} />
        <meshStandardMaterial map={textures.grass} color="#9fd77a" roughness={0.95} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <planeGeometry args={[fieldSize - 1.4, fieldSize - 1.4]} />
        <meshStandardMaterial color="#b08968" roughness={0.98} />
      </mesh>

      {Array.from({ length: furrowCount }).map((_, index) => {
        const z = -innerSpan / 2 + (index * innerSpan) / (furrowCount - 1);
        return (
          <mesh key={`furrow-${language}-${index}`} position={[0, 0.03, z]} receiveShadow>
            <boxGeometry args={[innerSpan, 0.03, 0.24]} />
            <meshStandardMaterial color="#7c5e3a" roughness={1} />
          </mesh>
        );
      })}

      {[0.62, -0.62].map((x, index) => (
        <mesh key={`field-wood-edge-x-${index}`} position={[x * (fieldSize / 2), 0.14, 0]} castShadow>
          <boxGeometry args={[0.25, 0.36, fieldSize - 0.6]} />
          <meshStandardMaterial map={textures.wood} color="#8b5a2b" roughness={0.86} />
        </mesh>
      ))}

      {[0.62, -0.62].map((z, index) => (
        <mesh key={`field-wood-edge-z-${index}`} position={[0, 0.14, z * (fieldSize / 2)]} castShadow>
          <boxGeometry args={[fieldSize - 0.6, 0.36, 0.25]} />
          <meshStandardMaterial map={textures.wood} color="#8b5a2b" roughness={0.86} />
        </mesh>
      ))}

      <Text position={[0, 0.32, -fieldSize * 0.53]} fontSize={0.26} color="#064e3b" anchorX="center" anchorY="middle">
        {`${language.toUpperCase()} FIELD`}
      </Text>

      <Text position={[0, 0.32, fieldSize * 0.53]} fontSize={0.18} color="#14532d" anchorX="center" anchorY="middle">
        {`${projects.length} project${projects.length === 1 ? '' : 's'}`}
      </Text>

      <FarmFieldBillboard
        position={[boardOffsetX, 1.18, boardOffsetZ]}
        rotationY={billboardRotation}
        language={language}
        projectBoardText={projectBoardText}
      />

      {projects.map((project, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const offsetX = cols <= 1 ? 0 : -innerSpan / 2 + (col * innerSpan) / (cols - 1);
        const offsetZ = rows <= 1 ? 0 : -innerSpan / 2 + (row * innerSpan) / (rows - 1);

        return (
          <ProjectPlant
            key={`${language}-${project.id}`}
            position={[offsetX, 0, offsetZ]}
            project={project}
            language={language}
            minCommit={minCommit}
            maxCommit={maxCommit}
          />
        );
      })}
    </group>
  );
}