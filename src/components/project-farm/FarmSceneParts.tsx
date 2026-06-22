import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GithubProjectInfo } from './types';

type FarmTextureSet = {
  grass: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  bloomSprite: THREE.CanvasTexture;
};

let sharedFarmTextures: FarmTextureSet | null = null;
const FARM_ANIMATIONS_ENABLED = false;

function createCanvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas 2D context is unavailable');
  }

  draw(context);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createFarmTextures(): FarmTextureSet {
  const grass = createCanvasTexture(256, 256, (context) => {
    context.fillStyle = '#5ba84a';
    context.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 12; row += 1) {
      context.fillStyle = row % 2 === 0 ? '#4a9a3a' : '#6cb65a';
      context.fillRect(0, row * 22, 256, 12);
    }
    context.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 37) % 256;
      const y = (i * 71) % 256;
      context.beginPath();
      context.arc(x, y, 1.2 + (i % 4) * 0.3, 0, Math.PI * 2);
      context.fill();
    }
  });
  grass.repeat.set(6, 6);

  const wood = createCanvasTexture(256, 256, (context) => {
    context.fillStyle = '#8b5a2b';
    context.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row += 1) {
      const y = row * 32;
      context.fillStyle = row % 2 === 0 ? '#7a4d22' : '#9a6632';
      context.fillRect(0, y, 256, 28);
      context.strokeStyle = 'rgba(60,35,15,0.35)';
      context.beginPath();
      context.moveTo(0, y + 6);
      context.lineTo(256, y + 4 + (row % 3));
      context.stroke();
    }
  });
  wood.repeat.set(2.2, 2.2);

  const roof = createCanvasTexture(256, 256, (context) => {
    context.fillStyle = '#8f3f24';
    context.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 40) {
        context.fillStyle = (x / 40 + y / 32) % 2 === 0 ? '#a0462a' : '#7d341d';
        context.fillRect(x + (y % 64 === 0 ? 0 : 18), y, 34, 22);
        context.strokeStyle = 'rgba(255,255,255,0.12)';
        context.strokeRect(x + (y % 64 === 0 ? 0 : 18), y, 34, 22);
      }
    }
  });
  roof.repeat.set(2.4, 1.7);

  const bloomSprite = createCanvasTexture(128, 128, (context) => {
    const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 56);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,248,220,0.95)');
    gradient.addColorStop(0.55, 'rgba(255,182,193,0.85)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  });

  return { grass, wood, roof, bloomSprite };
}

export function useFarmTextures() {
  if (!sharedFarmTextures) {
    sharedFarmTextures = createFarmTextures();
  }

  return sharedFarmTextures;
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

function hashRatio(seed: string) {
  return stableHash(seed) / 4294967295;
}

function variantForProject(project: GithubProjectInfo, language: string) {
  return stableHash(`${project.id}-${project.name}-${language}`) % 5;
}

function yawTowardsTarget(fromX: number, fromZ: number, targetX: number, targetZ: number) {
  return Math.atan2(targetX - fromX, targetZ - fromZ);
}

export function FarmBoundary({ size = 120, openingWidth = 0, hideWest = false }: { size?: number; openingWidth?: number; hideWest?: boolean }) {
  const half = size / 2;
  const openingHalfWidth = openingWidth / 2;
  const postCount = Math.max(20, Math.floor(size / 4));
  const postMeshRef = useRef<THREE.InstancedMesh>(null);
  const railMeshRef = useRef<THREE.InstancedMesh>(null);
  const transformHelper = useMemo(() => new THREE.Object3D(), []);
  const postPositions = useMemo(
    () => Array.from({ length: postCount + 1 }, (_, index) => -half + (index * size) / postCount),
    [half, postCount, size],
  );

  const postTransforms = useMemo(() => {
    const transforms: [number, number, number][] = [];
    postPositions.forEach((value) => {
      transforms.push([value, 1.0, -half]);
      transforms.push([value, 1.0, half]);
      if (!hideWest && Math.abs(value) > openingHalfWidth) {
        transforms.push([-half, 1.0, value]);
      }
      transforms.push([half, 1.0, value]);
    });
    return transforms;
  }, [half, openingHalfWidth, hideWest, postPositions]);

  const railTransforms = useMemo(
    () =>
      [0.6, 1.3].flatMap((railY) => {
        const westSegmentLength = Math.max(0, half - openingHalfWidth);

        const rails = [
          { position: [0, railY, -half] as [number, number, number], scale: [size, 0.15, 0.15] as [number, number, number] },
          { position: [0, railY, half] as [number, number, number], scale: [size, 0.15, 0.15] as [number, number, number] },
          { position: [half, railY, 0] as [number, number, number], scale: [0.15, 0.15, size] as [number, number, number] },
        ];
        if (!hideWest) {
          if (openingWidth > 0 && westSegmentLength > 0) {
            rails.push(
              { position: [-half, railY, -(half + openingHalfWidth) / 2] as [number, number, number], scale: [0.15, 0.15, westSegmentLength] as [number, number, number] },
              { position: [-half, railY, (half + openingHalfWidth) / 2] as [number, number, number], scale: [0.15, 0.15, westSegmentLength] as [number, number, number] },
            );
          } else {
            rails.push({ position: [-half, railY, 0] as [number, number, number], scale: [0.15, 0.15, size] as [number, number, number] });
          }
        }
        return rails;
      }),
    [half, openingHalfWidth, openingWidth, size, hideWest],
  );

  useEffect(() => {
    if (!postMeshRef.current) return;

    postTransforms.forEach((position, index) => {
      transformHelper.position.set(position[0], position[1], position[2]);
      transformHelper.rotation.set(0, 0, 0);
      transformHelper.scale.set(1, 1, 1);
      transformHelper.updateMatrix();
      postMeshRef.current?.setMatrixAt(index, transformHelper.matrix);
    });

    postMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [postTransforms, transformHelper]);

  useEffect(() => {
    if (!railMeshRef.current) return;

    railTransforms.forEach((transform, index) => {
      transformHelper.position.set(...transform.position);
      transformHelper.rotation.set(0, 0, 0);
      transformHelper.scale.set(...transform.scale);
      transformHelper.updateMatrix();
      railMeshRef.current?.setMatrixAt(index, transformHelper.matrix);
    });

    railMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [railTransforms, transformHelper]);

  return (
    <group>
      <instancedMesh ref={postMeshRef} args={[undefined, undefined, postTransforms.length]} castShadow receiveShadow>
        <boxGeometry args={[0.22, 2.0, 0.22]} />
        <meshStandardMaterial color="#a16207" roughness={0.76} metalness={0.1} />
      </instancedMesh>

      <instancedMesh ref={railMeshRef} args={[undefined, undefined, railTransforms.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#d97706" roughness={0.7} metalness={0.08} />
      </instancedMesh>

      {[[-half, -half], [half, -half], [-half, half], [half, half]].map(([x, z], index) => (
        <mesh key={`corner-tree-${index}`} position={[x * 0.92, 1.4, z * 0.92]} castShadow receiveShadow>
          <coneGeometry args={[1.6, 2.8, 8]} />
          <meshStandardMaterial color="#15803d" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

interface IrrigationSegment {
  key: string;
  position: [number, number, number];
  size: [number, number, number];
  alongX: boolean;
  flowLength: number;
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
    alongX,
    flowLength: length + 0.55,
  };
}

function IrrigationFlowBand({ segment, phase }: { segment: IrrigationSegment; phase: number }) {
  const bandRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!FARM_ANIMATIONS_ENABLED) return;

    if (!bandRef.current) return;

    const t = state.clock.elapsedTime * 2.1 + phase;
    const travel = Math.sin(t) * segment.flowLength * 0.42;

    if (segment.alongX) {
      bandRef.current.position.set(segment.position[0] + travel, 0.083, segment.position[2]);
    } else {
      bandRef.current.position.set(segment.position[0], 0.083, segment.position[2] + travel);
    }

    const material = bandRef.current.material;
    if (material instanceof THREE.MeshStandardMaterial) {
      material.emissiveIntensity = 0.32 + Math.sin(t * 1.8) * 0.14;
    }
  });

  return (
    <mesh ref={bandRef} castShadow>
      <boxGeometry args={segment.alongX ? [0.48, 0.01, 0.24] : [0.24, 0.01, 0.48]} />
      <meshStandardMaterial
        color="#dbeafe"
        emissive="#38bdf8"
        emissiveIntensity={0.32}
        transparent
        opacity={0.92}
        roughness={0.2}
        metalness={0.06}
      />
    </mesh>
  );
}

export function FarmIrrigationNetwork({
  source,
  targets,
}: {
  source: [number, number, number];
  targets: [number, number, number][];
}) {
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
    if (!FARM_ANIMATIONS_ENABLED) return;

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
              transparent
              opacity={0.88}
              roughness={0.2}
              metalness={0.06}
            />
          </mesh>

          {[0.2].map((phase) => (
            <IrrigationFlowBand key={`${segment.key}-flow-${phase}`} segment={segment} phase={phase + index * 0.45} />
          ))}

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
  rotationY = 0,
}: {
  position: [number, number, number];
  onReturn: () => void;
  rotationY?: number;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const textures = useFarmTextures();

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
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
        FARM ENTRANCE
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
        FARM GATEWAY
      </Text>
    </group>
  );
}

export function WaterFacility({ position }: { position: [number, number, number] }) {
  const waterMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const valveRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!FARM_ANIMATIONS_ENABLED) return;

    if (waterMaterialRef.current) {
      const t = state.clock.elapsedTime * 0.06;
      waterMaterialRef.current.opacity = 0.88 + Math.sin(t * 3.5) * 0.03;
    }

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

export function HayBaleStack({ position }: { position: [number, number, number] }) {
  const balePositions: [number, number, number][] = [
    [0, 0.34, 0],
    [0.9, 0.34, 0.08],
    [-0.88, 0.34, -0.1],
    [0.04, 0.95, 0.02],
  ];

  return (
    <group position={position}>
      {balePositions.map((bale, index) => (
        <group key={`hay-bale-${index}`} position={bale} rotation={[0, index * 0.18, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.72, 18]} />
            <meshStandardMaterial color="#eab308" roughness={0.86} />
          </mesh>
          {[0.16, -0.16].map((offset, stripeIndex) => (
            <mesh key={`hay-band-${index}-${stripeIndex}`} position={[0, 0, offset]}>
              <torusGeometry args={[0.36, 0.018, 8, 24]} />
              <meshStandardMaterial color="#92400e" roughness={0.74} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function Scarecrow({ position }: { position: [number, number, number] }) {
  const hatRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!FARM_ANIMATIONS_ENABLED) return;

    if (!hatRef.current) return;

    hatRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.06;
    hatRef.current.position.y = 2.72 + Math.sin(state.clock.elapsedTime * 1.4) * 0.02;
  });

  return (
    <group position={position}>
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 2.7, 10]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.84} />
      </mesh>

      <mesh position={[0, 2.18, 0]} castShadow>
        <boxGeometry args={[1.75, 0.08, 0.08]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.84} />
      </mesh>

      <mesh position={[0, 1.95, 0.03]} castShadow>
        <boxGeometry args={[0.95, 1.08, 0.1]} />
        <meshStandardMaterial color="#a78bfa" roughness={0.76} />
      </mesh>

      <mesh position={[0, 2.7, 0.02]} castShadow>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshStandardMaterial color="#fcd34d" roughness={0.62} />
      </mesh>

      {[[-0.08, 2.75, 0.22], [0.08, 2.75, 0.22]].map(([x, y, z], index) => (
        <mesh key={`scarecrow-eye-${index}`} position={[x, y, z]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      ))}

      <mesh position={[0, 2.65, 0.24]}>
        <boxGeometry args={[0.12, 0.02, 0.02]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
      </mesh>

      <group ref={hatRef}>
        <mesh position={[0, 2.88, 0.02]} castShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.23, 18]} />
          <meshStandardMaterial color="#1f2937" roughness={0.74} />
        </mesh>
        <mesh position={[0, 2.77, 0.02]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <ringGeometry args={[0.16, 0.42, 22]} />
          <meshStandardMaterial color="#111827" roughness={0.82} />
        </mesh>
      </group>

      {[[-0.9, 2.18, 0], [0.9, 2.18, 0]].map(([x, y, z], index) => (
        <mesh key={`straw-${index}`} position={[x, y, z]} rotation={[0, 0, index === 0 ? -0.2 : 0.2]} castShadow>
          <coneGeometry args={[0.08, 0.28, 6]} />
          <meshStandardMaterial color="#eab308" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

export function Windmill({ position }: { position: [number, number, number] }) {
  const bladeRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!FARM_ANIMATIONS_ENABLED) return;

    if (!bladeRef.current) return;
    bladeRef.current.rotation.z += 0.045;
  });

  return (
    <group position={position}>
      <mesh position={[0, 3.6, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.62, 7.2, 18]} />
        <meshStandardMaterial color="#d1d5db" roughness={0.62} />
      </mesh>

      <mesh position={[0, 7.48, 0]} castShadow>
        <coneGeometry args={[0.9, 1.2, 18]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.56} />
      </mesh>

      <group ref={bladeRef} position={[0, 7.05, 0.68]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.22, 12]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>

        {Array.from({ length: 6 }).map((_, index) => {
          const angle = (index / 6) * Math.PI * 2;
          return (
            <mesh key={`windmill-blade-${index}`} position={[Math.cos(angle) * 0.92, Math.sin(angle) * 0.92, 0]} rotation={[0, 0, angle]} castShadow>
              <boxGeometry args={[1.55, 0.18, 0.05]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.58} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export function VegetablePatch({
  position,
  size = [6.4, 4.2],
}: {
  position: [number, number, number];
  size?: [number, number];
}) {
  const [width, depth] = size;
  const rows = 4;
  const cols = 7;

  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[width, 0.1, depth]} />
        <meshStandardMaterial color="#7c5e3a" roughness={0.96} />
      </mesh>

      {Array.from({ length: rows }).map((_, row) => {
        const z = -depth / 2 + 0.6 + (row * (depth - 1.2)) / (rows - 1);
        return (
          <mesh key={`veg-furrow-${row}`} position={[0, 0.11, z]} receiveShadow>
            <boxGeometry args={[width - 0.65, 0.04, 0.22]} />
            <meshStandardMaterial color="#5b3d23" roughness={1} />
          </mesh>
        );
      })}

      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: cols }).map((_, col) => {
          const x = -width / 2 + 0.68 + (col * (width - 1.36)) / (cols - 1);
          const z = -depth / 2 + 0.6 + (row * (depth - 1.2)) / (rows - 1);
          const hue = 95 + ((row + col) % 3) * 14;

          return (
            <group key={`veg-sprout-${row}-${col}`} position={[x, 0.17, z]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.018, 0.025, 0.12, 8]} />
                <meshStandardMaterial color="#15803d" roughness={0.74} />
              </mesh>
              {[-1, 1].map((side) => (
                <mesh key={`veg-leaf-${row}-${col}-${side}`} position={[side * 0.04, 0.05, 0]} rotation={[0.2, side * 0.72, side * 0.52]} castShadow>
                  <coneGeometry args={[0.035, 0.12, 6]} />
                  <meshStandardMaterial color={`hsl(${hue}, 70%, 42%)`} roughness={0.66} />
                </mesh>
              ))}
            </group>
          );
        }),
      )}
    </group>
  );
}

export function AnimalHut({
  position,
  label,
  color,
  rotationY = 0,
}: {
  position: [number, number, number];
  label: string;
  color: string;
  rotationY?: number;
}) {
  const textures = useFarmTextures();

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main Body */}
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.8, 2.1, 3.1]} />
        <meshStandardMaterial map={textures.wood} color={color} roughness={0.8} />
      </mesh>

      {/* Roof */}
      <mesh position={[0, 2.88, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.4, 1.55, 4]} />
        <meshStandardMaterial map={textures.roof} color="#7c2d12" roughness={0.82} />
      </mesh>

      {/* Roof Trim/Base */}
      <mesh position={[0, 2.11, 0]}>
        <boxGeometry args={[3.85, 0.08, 3.15]} />
        <meshStandardMaterial color="#78350f" roughness={0.88} />
      </mesh>

      {/* Doorway */}
      <mesh position={[0, 0.82, 1.58]}>
        <boxGeometry args={[1.35, 1.45, 0.08]} />
        <meshStandardMaterial color="#111827" roughness={0.9} />
      </mesh>

      {/* Windows */}
      {[-1.35, 1.35].map((x, index) => (
        <mesh key={`hut-window-${index}`} position={[x, 1.15, 1.59]}>
          <boxGeometry args={[0.55, 0.55, 0.08]} />
          <meshStandardMaterial color="#dbeafe" emissive="#1d4ed8" emissiveIntensity={0.12} />
        </mesh>
      ))}

      {/* --- SIGN ASSEMBLY --- */}
      {/* Lowered Y from 2.02 to 1.85 to avoid roof collision */}
      <group position={[0, 1.85, 0]}>
        {/* Outer Sign Plate */}
        <mesh position={[0, 0, 1.62]}>
          <boxGeometry args={[2.1, 0.44, 0.06]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.84} />
        </mesh>

        {/* Inner Sign Plate */}
        <mesh position={[0, 0, 1.655]}>
          <boxGeometry args={[2.02, 0.36, 0.02]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
        </mesh>

        {/* Label Text */}
        <Text
          position={[0, 0, 1.68]}
          fontSize={0.19}
          color="#0f172a"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.012}
          outlineColor="#f8fafc"
          maxWidth={1.86}
        >
          {label}
        </Text>
      </group>
    </group>
  );
}

export function FarmAnimal({
  type,
  position,
  roamRadius = 1.3,
  avoidZones = [],
}: {
  type: 'hen' | 'pig' | 'cow';
  position: [number, number, number];
  roamRadius?: number;
  avoidZones?: { x: number; z: number; radius: number }[];
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const legRefs = useRef<THREE.Group[]>([]);
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);
  const headNodOffset = useMemo(() => Math.random() * Math.PI * 2, []);

  const bodyColor = type === 'hen' ? '#fff7cf' : type === 'pig' ? '#f8b4d4' : '#f4f6f8';
  const accentColor = type === 'hen' ? '#fbbf24' : type === 'pig' ? '#f472b6' : '#1f2937';
  const coatSeed = useMemo(() => `${type}-${phase.toFixed(6)}`, [type, phase]);
  const coatColor = useMemo(() => {
    const tone = new THREE.Color(bodyColor);
    tone.offsetHSL(
      (hashRatio(`${coatSeed}-h`) - 0.5) * 0.03,
      (hashRatio(`${coatSeed}-s`) - 0.5) * 0.05,
      (hashRatio(`${coatSeed}-l`) - 0.5) * 0.07,
    );
    return tone.getStyle();
  }, [bodyColor, coatSeed]);

  const bodyScale: [number, number, number] =
    type === 'hen' ? [0.36, 0.25, 0.5] : type === 'pig' ? [0.66, 0.4, 0.86] : [0.94, 0.56, 1.18];
  const legHeight = type === 'hen' ? 0.2 : type === 'pig' ? 0.24 : 0.36;
  const legRadius = type === 'hen' ? 0.025 : type === 'pig' ? 0.045 : 0.055;
  const legSpreadX = type === 'hen' ? 0.12 : type === 'pig' ? 0.22 : 0.3;
  const legSpreadZ = type === 'hen' ? 0.16 : type === 'pig' ? 0.28 : 0.38;
  const headRadius = type === 'hen' ? 0.16 : type === 'pig' ? 0.24 : 0.29;
  const bodyCenterY = legHeight + bodyScale[1] * 0.55;

  const legOffsets: [number, number, number][] = [
    [-legSpreadX, legHeight / 2, -legSpreadZ],
    [legSpreadX, legHeight / 2, -legSpreadZ],
    [-legSpreadX, legHeight / 2, legSpreadZ],
    [legSpreadX, legHeight / 2, legSpreadZ],
  ];

  useFrame((state) => {
    if (!FARM_ANIMATIONS_ENABLED) return;

    if (!groupRef.current) return;

    const t = state.clock.elapsedTime * 0.55 + phase;
    const gait = Math.sin(t * 4.4);
    const sway = Math.sin(t * 1.3) * 0.08;
    const bob = Math.abs(Math.sin(t * 2.7)) * (type === 'hen' ? 0.03 : 0.04);

    let nextX = position[0] + Math.sin(t) * roamRadius;
    let nextZ = position[2] + Math.cos(t * 0.7) * roamRadius * 0.8;

    const animalPadding = type === 'cow' ? 0.48 : type === 'pig' ? 0.36 : 0.26;
    avoidZones.forEach((zone) => {
      const dx = nextX - zone.x;
      const dz = nextZ - zone.z;
      const distance = Math.hypot(dx, dz) || 0.0001;
      const minDistance = zone.radius + animalPadding;

      if (distance >= minDistance) return;

      const pushRatio = minDistance / distance;
      nextX = zone.x + dx * pushRatio;
      nextZ = zone.z + dz * pushRatio;
    });

    groupRef.current.position.x = nextX;
    groupRef.current.position.z = nextZ;
    groupRef.current.position.y = position[1] + bob;
    groupRef.current.rotation.y = Math.sin(t * 0.95) * 0.35 + sway;

    const strideScale = type === 'hen' ? 0.55 : type === 'pig' ? 0.28 : 0.2;
    legRefs.current.forEach((leg, index) => {
      if (!leg) return;
      const direction = index % 2 === 0 ? 1 : -1;
      leg.rotation.x = gait * strideScale * direction;
    });

    const headNode = groupRef.current.getObjectByName('animal-head');
    if (headNode) {
      headNode.rotation.x = Math.sin(t * 2.4 + headNodOffset) * 0.08;
      headNode.rotation.z = Math.sin(t * 1.4 + headNodOffset) * 0.04;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh position={[0, bodyCenterY, 0]} scale={bodyScale} castShadow>
        <sphereGeometry args={[1, 24, 24]} />
        <meshStandardMaterial color={coatColor} roughness={0.76} metalness={0.02} />
      </mesh>

      <group name="animal-head" position={[0, bodyCenterY + bodyScale[1] * 0.42, bodyScale[2] * 0.6]}>
        <mesh castShadow>
          <sphereGeometry args={[headRadius, 18, 18]} />
          <meshStandardMaterial color={coatColor} roughness={0.7} metalness={0.02} />
        </mesh>

        {[-1, 1].map((x) => (
          <group key={`${type}-eye-group-${x}`} position={[x * headRadius * 0.42, headRadius * 0.15, headRadius * 0.78]}>
            <mesh>
              <sphereGeometry args={[0.028, 10, 10]} />
              <meshStandardMaterial color="#ffffff" roughness={0.2} />
            </mesh>
            <mesh position={[x * -0.002, 0, 0.012]}>
              <sphereGeometry args={[0.014, 10, 10]} />
              <meshStandardMaterial color="#020617" />
            </mesh>
          </group>
        ))}
      </group>

      {legOffsets.map((legOffset, index) => (
        <group
          key={`${type}-leg-${index}`}
          position={legOffset}
          ref={(node) => {
            if (node) legRefs.current[index] = node;
          }}
        >
          <mesh castShadow>
            <cylinderGeometry args={[legRadius, legRadius * 1.15, legHeight, 10]} />
            <meshStandardMaterial color={type === 'hen' ? '#f59e0b' : '#334155'} roughness={0.72} />
          </mesh>
          <mesh position={[0, -legHeight * 0.48, 0]} castShadow>
            <sphereGeometry args={[legRadius * 1.1, 10, 10]} />
            <meshStandardMaterial color={type === 'hen' ? '#d97706' : '#111827'} roughness={0.82} />
          </mesh>
        </group>
      ))}

      {type === 'hen' ? (
        <>
          <mesh position={[0, bodyCenterY + 0.02, bodyScale[2] * 0.9]} castShadow>
            <coneGeometry args={[0.05, 0.16, 4]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.6} />
          </mesh>

          <mesh position={[0, bodyCenterY + bodyScale[1] * 0.72, bodyScale[2] * 0.58]} castShadow>
            <coneGeometry args={[0.07, 0.16, 5]} />
            <meshStandardMaterial color="#ef4444" roughness={0.62} />
          </mesh>

          {[-1, 1].map((x) => (
            <mesh key={`hen-wing-${x}`} position={[x * 0.23, bodyCenterY + 0.02, 0]} rotation={[0, 0, x * 0.45]} scale={[1.15, 0.5, 1.45]} castShadow>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.85} />
            </mesh>
          ))}

          {[-0.08, 0, 0.08].map((x, index) => (
            <mesh key={`hen-tail-${index}`} position={[x, bodyCenterY + 0.06, -bodyScale[2] * 0.72]} rotation={[-0.5, x * 2.2, 0]} castShadow>
              <coneGeometry args={[0.06, 0.24, 6]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.72} />
            </mesh>
          ))}
        </>
      ) : null}

      {type === 'pig' ? (
        <>
          <mesh position={[0, bodyCenterY + 0.05, bodyScale[2] * 0.92]} castShadow>
            <cylinderGeometry args={[0.11, 0.12, 0.1, 16]} />
            <meshStandardMaterial color={accentColor} roughness={0.62} />
          </mesh>

          {[-1, 1].map((x) => (
            <mesh key={`pig-nostril-${x}`} position={[x * 0.04, bodyCenterY + 0.05, bodyScale[2] * 0.98]}>
              <sphereGeometry args={[0.013, 8, 8]} />
              <meshStandardMaterial color="#7f1d1d" roughness={0.5} />
            </mesh>
          ))}

          {[-1, 1].map((x) => (
            <mesh key={`pig-ear-${x}`} position={[x * 0.12, bodyCenterY + 0.24, bodyScale[2] * 0.62]} rotation={[0.2, x * 0.55, x * 0.2]} castShadow>
              <coneGeometry args={[0.07, 0.16, 5]} />
              <meshStandardMaterial color="#f9a8d4" roughness={0.68} />
            </mesh>
          ))}

          <mesh position={[0, bodyCenterY + 0.02, -bodyScale[2] * 0.86]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.08, 0.02, 10, 16]} />
            <meshStandardMaterial color="#ec4899" roughness={0.55} />
          </mesh>
        </>
      ) : null}

      {type === 'cow' ? (
        <>
          <mesh position={[0, bodyCenterY + 0.02, bodyScale[2] * 0.98]} castShadow>
            <boxGeometry args={[0.32, 0.2, 0.14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.72} />
          </mesh>

          {[-1, 1].map((x) => (
            <mesh key={`cow-horn-${x}`} position={[x * 0.13, bodyCenterY + 0.28, bodyScale[2] * 0.56]} rotation={[0.1, x * 0.45, x * 0.25]} castShadow>
              <coneGeometry args={[0.05, 0.16, 6]} />
              <meshStandardMaterial color="#fde68a" roughness={0.58} />
            </mesh>
          ))}

          {[[-0.2, 0.08, -0.05], [0.22, -0.03, 0.14], [0.04, 0.12, -0.28]].map(([x, y, z], index) => (
            <mesh key={`cow-spot-${index}`} position={[x, bodyCenterY + y, z]} scale={[1.1, 0.65, 1.25]} castShadow>
              <sphereGeometry args={[0.14, 12, 12]} />
              <meshStandardMaterial color="#334155" roughness={0.9} />
            </mesh>
          ))}

          <mesh position={[0, bodyCenterY - bodyScale[1] * 0.64, 0.05]} scale={[1.5, 1, 1.25]} castShadow>
            <sphereGeometry args={[0.08, 10, 10]} />
            <meshStandardMaterial color="#fda4af" roughness={0.65} />
          </mesh>

          <mesh position={[0, bodyCenterY + 0.18, -bodyScale[2] * 0.95]} rotation={[0.75, 0, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.028, 0.42, 8]} />
            <meshStandardMaterial color="#374151" roughness={0.78} />
          </mesh>
          <mesh position={[0, bodyCenterY + 0.03, -bodyScale[2] * 1.06]} castShadow>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshStandardMaterial color="#1f2937" roughness={0.88} />
          </mesh>
        </>
      ) : null}

      <mesh position={[0, bodyCenterY + bodyScale[1] * 0.98, bodyScale[2] * 0.48]} castShadow>
        <sphereGeometry args={[headRadius * 0.32, 10, 10]} />
        <meshStandardMaterial color={coatColor} roughness={0.74} />
      </mesh>
    </group>
  );
}

function BlossomCrown({
  plantHeight,
  color,
  bloomTexture,
  petals,
  seed,
}: {
  plantHeight: number;
  color: string;
  bloomTexture: THREE.Texture;
  petals: number;
  seed: string;
}) {
  return (
    <group position={[0, plantHeight + 0.32, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.22, 14, 14]} />
        <meshStandardMaterial color="#fde047" roughness={0.58} />
      </mesh>

      {Array.from({ length: petals }).map((_, index) => {
        const angle = (index / petals) * Math.PI * 2;
        const radius = 0.27 + (hashRatio(`${seed}-blossom-radius-${index}`) - 0.5) * 0.08;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = (hashRatio(`${seed}-blossom-height-${index}`) - 0.5) * 0.05;
        const yaw = angle + (hashRatio(`${seed}-blossom-yaw-${index}`) - 0.5) * 0.9;
        const pitch = 0.12 + hashRatio(`${seed}-blossom-pitch-${index}`) * 0.52;
        const roll = (hashRatio(`${seed}-blossom-roll-${index}`) - 0.5) * 0.6;

        return (
          <mesh key={`petal-${index}`} position={[x, y, z]} rotation={[pitch, yaw, roll]} castShadow>
            <planeGeometry args={[0.23, 0.23]} />
            <meshStandardMaterial
              map={bloomTexture}
              color={color}
              transparent
              alphaTest={0.15}
              roughness={0.48}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function ConeCrown({ plantHeight, color, seed }: { plantHeight: number; color: string; seed: string }) {
  const budOffsets: [number, number, number, number][] = [
    [0, 0.36, 0, 1],
    [0.18, 0.22, 0.12, 0.82],
    [-0.16, 0.24, -0.1, 0.78],
  ];

  return (
    <group position={[0, plantHeight + 0.04, 0]}>
      {budOffsets.map(([x, y, z, scale], budIndex) => (
        <group key={`tulip-bud-${budIndex}`} position={[x, y, z]}>
          <mesh castShadow>
            <sphereGeometry args={[0.09 * scale, 14, 14]} />
            <meshStandardMaterial color="#fef08a" roughness={0.58} />
          </mesh>

          {Array.from({ length: 5 }).map((_, petalIndex) => {
            const angle = (petalIndex / 5) * Math.PI * 2;
            const yaw = angle + (hashRatio(`${seed}-cone-yaw-${budIndex}-${petalIndex}`) - 0.5) * 0.62;
            const pitch = 0.16 + hashRatio(`${seed}-cone-pitch-${budIndex}-${petalIndex}`) * 0.54;
            const roll = (hashRatio(`${seed}-cone-roll-${budIndex}-${petalIndex}`) - 0.5) * 0.38;
            return (
              <mesh
                key={`tulip-petal-${budIndex}-${petalIndex}`}
                position={[Math.cos(angle) * 0.09 * scale, 0.02 * scale, Math.sin(angle) * 0.09 * scale]}
                rotation={[pitch, yaw, roll]}
                castShadow
              >
                <planeGeometry args={[0.14 * scale, 0.22 * scale]} />
                <meshStandardMaterial color={color} transparent opacity={0.96} roughness={0.48} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function ClusterCrown({
  plantHeight,
  color,
  bloomTexture,
  petals,
  seed,
}: {
  plantHeight: number;
  color: string;
  bloomTexture: THREE.Texture;
  petals: number;
  seed: string;
}) {
  const offsets: [number, number, number, string][] = [
    [0, 0.42, 0, color],
    [0.24, 0.28, 0.12, '#f472b6'],
    [-0.2, 0.31, -0.06, '#fb7185'],
    [0.08, 0.54, -0.2, '#f59e0b'],
    [-0.12, 0.48, 0.18, '#a3e635'],
  ];

  return (
    <group position={[0, plantHeight + 0.02, 0]}>
      {offsets.map(([x, y, z, bloomColor], index) => (
        <group key={`meadow-${index}`} position={[x, y, z]}>
          <mesh castShadow>
            <sphereGeometry args={[0.06, 10, 10]} />
            <meshStandardMaterial color="#fef08a" roughness={0.52} />
          </mesh>

          {Array.from({ length: 5 + ((petals + index) % 3) }).map((_, petalIndex, arr) => {
            const angle = (petalIndex / arr.length) * Math.PI * 2;
            const yaw = angle + (hashRatio(`${seed}-cluster-yaw-${index}-${petalIndex}`) - 0.5) * 0.72;
            const pitch = 0.14 + hashRatio(`${seed}-cluster-pitch-${index}-${petalIndex}`) * 0.48;
            const roll = (hashRatio(`${seed}-cluster-roll-${index}-${petalIndex}`) - 0.5) * 0.58;
            return (
              <mesh
                key={`meadow-petal-${index}-${petalIndex}`}
                position={[Math.cos(angle) * 0.12, 0.01, Math.sin(angle) * 0.12]}
                rotation={[pitch, yaw, roll]}
                castShadow
              >
                <planeGeometry args={[0.13, 0.13]} />
                <meshStandardMaterial
                  map={bloomTexture}
                  color={bloomColor}
                  transparent
                  alphaTest={0.16}
                  roughness={0.5}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function DaisyCrown({
  plantHeight,
  bloomTexture,
  seed,
  accentColor,
}: {
  plantHeight: number;
  bloomTexture: THREE.Texture;
  seed: string;
  accentColor: string;
}) {
  const outerPetalCount = 12 + (stableHash(`${seed}-daisy-outer-count`) % 8);
  const innerPetalCount = 8 + (stableHash(`${seed}-daisy-inner-count`) % 6);
  const calyxLeafCount = 5 + (stableHash(`${seed}-daisy-calyx-count`) % 3);

  return (
    <group position={[0, plantHeight + 0.2, 0]}>
      <mesh position={[0, -0.03, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshStandardMaterial color="#166534" roughness={0.72} />
      </mesh>

      {Array.from({ length: calyxLeafCount }).map((_, index) => {
        const angle = (index / calyxLeafCount) * Math.PI * 2;
        const scale = 0.84 + hashRatio(`${seed}-daisy-calyx-scale-${index}`) * 0.45;
        const tipLift = 0.1 + hashRatio(`${seed}-daisy-calyx-lift-${index}`) * 0.06;
        return (
          <group key={`daisy-calyx-${index}`} rotation={[0, angle, 0]}>
            <mesh
              position={[0, -0.01, 0.18 * scale]}
              rotation={[0.8 + tipLift, 0, 0]}
              scale={[1, 1.2, 1]}
              castShadow
            >
              <coneGeometry args={[0.05 * scale, 0.22 * scale, 6]} />
              <meshStandardMaterial color="#15803d" roughness={0.7} />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: outerPetalCount }).map((_, index) => {
        const angle = (index / outerPetalCount) * Math.PI * 2;
        const radius = 0.33 + (hashRatio(`${seed}-daisy-outer-radius-${index}`) - 0.5) * 0.09;
        const lift = 0.02 + (hashRatio(`${seed}-daisy-outer-lift-${index}`) - 0.5) * 0.02;
        const pitch = 0.1 + hashRatio(`${seed}-daisy-outer-pitch-${index}`) * 0.12;
        const roll = (hashRatio(`${seed}-daisy-outer-roll-${index}`) - 0.5) * 0.3;

        return (
          <group key={`daisy-outer-${index}`} rotation={[0, angle, 0]}>
            <mesh position={[0, lift, radius]} rotation={[Math.PI / 2 - pitch, 0, roll]} castShadow>
              <planeGeometry args={[0.12, 0.36]} />
              <meshStandardMaterial
                map={bloomTexture}
                color="#f8fafc"
                transparent
                alphaTest={0.12}
                roughness={0.42}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: innerPetalCount }).map((_, index) => {
        const angle = (index / innerPetalCount) * Math.PI * 2 + Math.PI / innerPetalCount;
        const radius = 0.22 + (hashRatio(`${seed}-daisy-inner-radius-${index}`) - 0.5) * 0.06;
        const lift = 0.055 + (hashRatio(`${seed}-daisy-inner-lift-${index}`) - 0.5) * 0.02;
        const pitch = 0.06 + hashRatio(`${seed}-daisy-inner-pitch-${index}`) * 0.14;

        return (
          <group key={`daisy-inner-${index}`} rotation={[0, angle, 0]}>
            <mesh position={[0, lift, radius]} rotation={[Math.PI / 2 - pitch, 0, 0]} castShadow>
              <planeGeometry args={[0.09, 0.26]} />
              <meshStandardMaterial
                map={bloomTexture}
                color="#fffbeb"
                transparent
                alphaTest={0.12}
                roughness={0.44}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}

      <mesh position={[0, 0.06, 0]} castShadow>
        <sphereGeometry args={[0.17, 18, 16]} />
        <meshStandardMaterial color="#facc15" roughness={0.54} metalness={0.03} />
      </mesh>

      <mesh position={[0, 0.07, 0.01]} castShadow>
        <sphereGeometry args={[0.095, 14, 12]} />
        <meshStandardMaterial color={accentColor} roughness={0.48} metalness={0.04} />
      </mesh>
    </group>
  );
}

function CurvedStem({
  plantHeight,
  seed,
  radiusBottom,
  radiusTop,
  stemColor,
  includeThorns = false,
  thornColor = '#14532d',
}: {
  plantHeight: number;
  seed: string;
  radiusBottom: number;
  radiusTop: number;
  stemColor: string;
  includeThorns?: boolean;
  thornColor?: string;
}) {
  const segments = useMemo(() => {
    const segmentCount = 8;
    const upVector = new THREE.Vector3(0, 1, 0);
    const swayPhase = hashRatio(`${seed}-stem-phase`) * Math.PI * 2;
    const bendBase = THREE.MathUtils.clamp(radiusBottom * 1.05, 0.024, 0.085);
    const swayX = bendBase * (0.7 + hashRatio(`${seed}-stem-x`) * 0.8);
    const swayZ = bendBase * (0.65 + hashRatio(`${seed}-stem-z`) * 0.75);
    const frequency = 1.1 + hashRatio(`${seed}-stem-freq`) * 0.7;

    const pointAt = (t: number) => {
      const growth = 0.22 + t * 0.78;
      const x = Math.sin(t * Math.PI * frequency + swayPhase) * swayX * growth;
      const z = Math.cos(t * Math.PI * (frequency + 0.35) + swayPhase * 0.8) * swayZ * growth;
      const y = t * plantHeight;
      return new THREE.Vector3(x, y, z);
    };

    return Array.from({ length: segmentCount }).map((_, index) => {
      const t0 = index / segmentCount;
      const t1 = (index + 1) / segmentCount;
      const p0 = pointAt(t0);
      const p1 = pointAt(t1);
      const center = p0.clone().add(p1).multiplyScalar(0.5);
      const direction = p1.clone().sub(p0).normalize();
      const quaternion = new THREE.Quaternion().setFromUnitVectors(upVector, direction);
      const length = p0.distanceTo(p1);
      const taper = Math.max(0.0035, (radiusBottom - radiusTop) * 0.9);
      const segmentRadiusBottom = radiusBottom - t0 * taper;
      const segmentRadiusTop = radiusBottom - t1 * taper;

      return {
        key: `${seed}-stem-${index}`,
        position: [center.x, center.y, center.z] as [number, number, number],
        quaternion,
        length,
        radiusBottom: Math.max(radiusTop, segmentRadiusBottom),
        radiusTop: Math.max(radiusTop * 0.95, segmentRadiusTop),
      };
    });
  }, [plantHeight, radiusBottom, radiusTop, seed]);

  const thorns = useMemo(
    () => {
      if (!includeThorns) return [];

      return segments
        .filter((_, index) => index > 1 && index < segments.length - 2 && index % 2 === 0)
        .map((segment, index) => {
          const angle = hashRatio(`${seed}-thorn-angle-${index}`) * Math.PI * 2;
          const localOffset = new THREE.Vector3(Math.cos(angle) * 0.03, 0, Math.sin(angle) * 0.03);
          const worldOffset = localOffset.clone().applyQuaternion(segment.quaternion);
          const direction = worldOffset.clone().normalize();
          const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

          return {
            key: `${seed}-thorn-${index}`,
            position: [
              segment.position[0] + worldOffset.x,
              segment.position[1] + worldOffset.y,
              segment.position[2] + worldOffset.z,
            ] as [number, number, number],
            quaternion,
            size: 0.82 + hashRatio(`${seed}-thorn-size-${index}`) * 0.3,
          };
        });
    },
    [includeThorns, seed, segments],
  );

  return (
    <group>
      {segments.map((segment) => (
        <mesh key={segment.key} position={segment.position} quaternion={segment.quaternion} castShadow>
          <cylinderGeometry args={[segment.radiusTop, segment.radiusBottom, segment.length, 10, 1]} />
          <meshStandardMaterial color={stemColor} roughness={0.78} />
        </mesh>
      ))}

      {thorns.map((thorn) => (
        <mesh key={thorn.key} position={thorn.position} quaternion={thorn.quaternion} scale={thorn.size} castShadow>
          <coneGeometry args={[0.015, 0.075, 6]} />
          <meshStandardMaterial color={thornColor} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function RoseCrown({
  plantHeight,
  color,
  bloomTexture,
  seed,
}: {
  plantHeight: number;
  color: string;
  bloomTexture: THREE.Texture;
  seed: string;
}) {
  const palette = useMemo(() => {
    const base = new THREE.Color(color);
    return {
      inner: base.clone().offsetHSL(-0.02, 0.1, -0.16).getStyle(),
      middle: base.clone().offsetHSL(0, 0.07, -0.04).getStyle(),
      outer: base.clone().offsetHSL(0.02, 0.02, 0.12).getStyle(),
    };
  }, [color]);

  const rings = [
    { key: 'inner', count: 6, radius: 0.09, y: 0.08, width: 0.09, height: 0.2, pitch: 0.36, petalColor: palette.inner },
    { key: 'middle', count: 9, radius: 0.16, y: 0.1, width: 0.11, height: 0.26, pitch: 0.53, petalColor: palette.middle },
    { key: 'outer', count: 13, radius: 0.23, y: 0.08, width: 0.13, height: 0.31, pitch: 0.67, petalColor: palette.outer },
  ];

  return (
    <group position={[0, plantHeight + 0.14, 0]}>
      <mesh position={[0, -0.05, 0]} castShadow>
        <sphereGeometry args={[0.08, 14, 12]} />
        <meshStandardMaterial color="#166534" roughness={0.72} />
      </mesh>

      {rings.map((ring) =>
        Array.from({ length: ring.count }).map((_, index) => {
          const angle = (index / ring.count) * Math.PI * 2 + hashRatio(`${seed}-rose-${ring.key}-angle-${index}`) * 0.18;
          const radial = ring.radius + (hashRatio(`${seed}-rose-${ring.key}-rad-${index}`) - 0.5) * 0.03;
          const y = ring.y + (hashRatio(`${seed}-rose-${ring.key}-y-${index}`) - 0.5) * 0.03;
          const roll = (hashRatio(`${seed}-rose-${ring.key}-roll-${index}`) - 0.5) * 0.34;

          return (
            <group key={`rose-${ring.key}-${index}`} rotation={[0, angle, 0]} position={[0, y, 0]}>
              <mesh rotation={[Math.PI / 2 - ring.pitch, 0, roll]} position={[0, 0, radial]} castShadow>
                <planeGeometry args={[ring.width, ring.height]} />
                <meshStandardMaterial
                  map={bloomTexture}
                  color={ring.petalColor}
                  transparent
                  alphaTest={0.11}
                  roughness={0.42}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          );
        }),
      )}

      <mesh position={[0, 0.13, 0]} castShadow>
        <sphereGeometry args={[0.085, 16, 14]} />
        <meshStandardMaterial color={palette.inner} roughness={0.45} metalness={0.02} />
      </mesh>

      <mesh position={[0, 0.19, 0.005]} castShadow>
        <sphereGeometry args={[0.045, 14, 12]} />
        <meshStandardMaterial color={palette.outer} roughness={0.4} metalness={0.03} />
      </mesh>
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
  const [isHovered, setIsHovered] = useState(false);
  const textures = useFarmTextures();

  const plantHeight = normalizePlantHeight(project.commitCount, minCommit, maxCommit);
  const variant = variantForProject(project, language);
  const isDaisyVariant = variant === 3;
  const isRoseVariant = variant === 4;
  const crownScale = (isRoseVariant ? 0.46 : 0.34) + plantHeight * 0.1;
  const languageColor = colorForLanguage(language);
  const petals = 7 + (stableHash(project.name) % 6);
  const flowerSeed = `${project.id}-${language}-${project.name}`;
  const stemRadiusBottom = isRoseVariant ? 0.032 : isDaisyVariant ? 0.05 : 0.078;
  const stemRadiusTop = isRoseVariant ? 0.018 : isDaisyVariant ? 0.03 : 0.052;
  const stemColor = isRoseVariant ? '#15803d' : isDaisyVariant ? '#16a34a' : '#15803d';
  const plantTilt = useMemo(() => (hashRatio(`${flowerSeed}-tilt`) - 0.5) * 0.08, [flowerSeed]);
  const groundBlossoms = useMemo(
    () =>
      Array.from({ length: 2 }).map((_, index) => {
        const angle = (index / 2) * Math.PI * 2 + hashRatio(`${flowerSeed}-ground-a-${index}`) * 0.6;
        const radius = 0.22 + hashRatio(`${flowerSeed}-ground-r-${index}`) * 0.18;
        const scale = 0.7 + hashRatio(`${flowerSeed}-ground-s-${index}`) * 0.55;
        const hue = hueForLanguage(language) + index * 21;

        return {
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
          scale,
          color: `hsl(${hue % 360}, 72%, 57%)`,
        };
      }),
    [flowerSeed, language],
  );

  return (
    <group
      position={position}
      rotation={[0, 0, plantTilt]}
      scale={isHovered ? 1.08 : 1}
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

      {groundBlossoms.map((bloom, index) => (
        <group key={`ground-bloom-${index}`} position={[bloom.x, 0.02, bloom.z]} scale={bloom.scale}>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.016, 0.13, 8]} />
            <meshStandardMaterial color="#15803d" roughness={0.74} />
          </mesh>

          {Array.from({ length: 4 }).map((_, petalIndex) => {
            const angle = (petalIndex / 4) * Math.PI * 2;
            return (
              <mesh
                key={`ground-bloom-${index}-petal-${petalIndex}`}
                position={[Math.cos(angle) * 0.042, 0.118, Math.sin(angle) * 0.042]}
                rotation={[0.4, angle, 0.1]}
                castShadow
              >
                <planeGeometry args={[0.05, 0.07]} />
                <meshStandardMaterial
                  map={textures.bloomSprite}
                  color={bloom.color}
                  transparent
                  alphaTest={0.15}
                  roughness={0.46}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}

          <mesh position={[0, 0.118, 0]} castShadow>
            <sphereGeometry args={[0.016, 10, 10]} />
            <meshStandardMaterial color="#fef08a" roughness={0.5} />
          </mesh>
        </group>
      ))}

      <CurvedStem
        plantHeight={plantHeight}
        seed={flowerSeed}
        radiusBottom={stemRadiusBottom}
        radiusTop={stemRadiusTop}
        stemColor={stemColor}
        includeThorns={isRoseVariant}
      />

      {isRoseVariant
        ? Array.from({ length: 6 }).map((_, index) => {
            const side = index % 2 === 0 ? 1 : -1;
            const tier = Math.floor(index / 2);
            const y = plantHeight * (0.24 + tier * 0.19);
            const spread = 0.09 + tier * 0.025;
            const yaw = side * (0.68 + tier * 0.06);

            return (
              <group key={`rose-leaf-${index}`} position={[side * spread, y, 0]} rotation={[0, yaw, side * 0.24]}>
                <mesh rotation={[0.34, 0, 0]} scale={[1, 1 + tier * 0.18, 1]} castShadow>
                  <coneGeometry args={[0.055, 0.23, 8]} />
                  <meshStandardMaterial color="#22c55e" roughness={0.68} />
                </mesh>
              </group>
            );
          })
        : isDaisyVariant
        ? Array.from({ length: 6 }).map((_, index) => {
            const angle = (index / 6) * Math.PI * 2 + hashRatio(`${flowerSeed}-daisy-leaf-angle-${index}`) * 0.35;
            const y = plantHeight * (0.22 + (index % 3) * 0.12);
            const radius = 0.12 + hashRatio(`${flowerSeed}-daisy-leaf-radius-${index}`) * 0.04;
            const leafScale = 0.85 + hashRatio(`${flowerSeed}-daisy-leaf-scale-${index}`) * 0.5;

            return (
              <group key={`daisy-leaf-${index}`} position={[Math.cos(angle) * radius, y, Math.sin(angle) * radius]} rotation={[0, angle, 0]}>
                <mesh rotation={[0.48, 0, 0]} scale={[leafScale, 1, leafScale]} castShadow>
                  <coneGeometry args={[0.06, 0.28, 7]} />
                  <meshStandardMaterial color="#22c55e" roughness={0.68} />
                </mesh>
              </group>
            );
          })
        : [-1, 1].map((side, index) => (
            <mesh
              key={`leaf-${index}`}
              position={[side * 0.12, plantHeight * (0.36 + index * 0.16), 0.04 - index * 0.08]}
              rotation={[0.2, side * 0.7, side * (0.9 - index * 0.25)]}
              castShadow
            >
              <coneGeometry args={[0.07, 0.3, 7]} />
              <meshStandardMaterial color="#22c55e" roughness={0.7} />
            </mesh>
          ))}

      {variant === 0 ? (
        <BlossomCrown plantHeight={plantHeight} color={languageColor} bloomTexture={textures.bloomSprite} petals={petals} seed={flowerSeed} />
      ) : null}
      {variant === 1 ? <ConeCrown plantHeight={plantHeight} color={languageColor} seed={flowerSeed} /> : null}
      {variant === 2 ? (
        <ClusterCrown
          plantHeight={plantHeight}
          color={languageColor}
          bloomTexture={textures.bloomSprite}
          petals={petals}
          seed={flowerSeed}
        />
      ) : null}
      {variant === 3 ? (
        <DaisyCrown plantHeight={plantHeight} bloomTexture={textures.bloomSprite} seed={flowerSeed} accentColor={languageColor} />
      ) : null}
      {variant === 4 ? (
        <RoseCrown plantHeight={plantHeight} color={languageColor} bloomTexture={textures.bloomSprite} seed={flowerSeed} />
      ) : null}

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

type PlantInstance = {
  position: [number, number, number];
  stemHeight: number;
  crownScale: number;
  stemColor: string;
  crownColor: string;
};

function InstancedProjectPlants({ instances }: { instances: PlantInstance[] }) {
  const helper = useMemo(() => new THREE.Object3D(), []);
  const soilMeshRef = useRef<THREE.InstancedMesh>(null);
  const stemMeshRef = useRef<THREE.InstancedMesh>(null);
  const crownMeshRef = useRef<THREE.InstancedMesh>(null);
  const petalMeshRef = useRef<THREE.InstancedMesh>(null);
  const centerMeshRef = useRef<THREE.InstancedMesh>(null);
  const petalOffsets = useMemo(
    () => [
      [0.12, 0.14],
      [-0.12, 0.14],
      [0.14, -0.02],
      [-0.14, -0.02],
    ] as const,
    [],
  );

  useEffect(() => {
    if (!soilMeshRef.current || !stemMeshRef.current || !crownMeshRef.current || !petalMeshRef.current || !centerMeshRef.current) return;

    instances.forEach((instance, index) => {
      helper.position.set(instance.position[0], 0.03, instance.position[2]);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(1, 1, 1);
      helper.updateMatrix();
      soilMeshRef.current?.setMatrixAt(index, helper.matrix);

      helper.position.set(instance.position[0], instance.stemHeight / 2, instance.position[2]);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(1, instance.stemHeight, 1);
      helper.updateMatrix();
      stemMeshRef.current?.setMatrixAt(index, helper.matrix);
      stemMeshRef.current?.setColorAt(index, new THREE.Color(instance.stemColor));

      helper.position.set(instance.position[0], instance.stemHeight + instance.crownScale * 0.18, instance.position[2]);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(instance.crownScale, instance.crownScale, instance.crownScale);
      helper.updateMatrix();
      crownMeshRef.current?.setMatrixAt(index, helper.matrix);
      crownMeshRef.current?.setColorAt(index, new THREE.Color(instance.crownColor));

      helper.position.set(instance.position[0], instance.stemHeight + instance.crownScale * 0.28, instance.position[2]);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(instance.crownScale * 0.54, instance.crownScale * 0.86, 1);
      helper.updateMatrix();

      petalOffsets.forEach(([offsetX, offsetY], petalIndex) => {
        const instanceIndex = index * petalOffsets.length + petalIndex;
        helper.position.set(instance.position[0] + offsetX * instance.crownScale, instance.position[1] + instance.stemHeight + instance.crownScale * 0.28 + offsetY * instance.crownScale, instance.position[2]);
        helper.rotation.set(0, 0, (petalIndex / petalOffsets.length) * Math.PI * 0.5);
        helper.scale.set(instance.crownScale * 0.36, instance.crownScale * 0.74, 1);
        helper.updateMatrix();
        petalMeshRef.current?.setMatrixAt(instanceIndex, helper.matrix);
        petalMeshRef.current?.setColorAt(instanceIndex, new THREE.Color(instance.crownColor));
      });

      helper.position.set(instance.position[0], instance.stemHeight + instance.crownScale * 0.3, instance.position[2]);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(instance.crownScale * 0.32, instance.crownScale * 0.32, instance.crownScale * 0.32);
      helper.updateMatrix();
      centerMeshRef.current?.setMatrixAt(index, helper.matrix);
      centerMeshRef.current?.setColorAt(index, new THREE.Color('#fef08a'));
    });

    soilMeshRef.current.instanceMatrix.needsUpdate = true;
    stemMeshRef.current.instanceMatrix.needsUpdate = true;
    crownMeshRef.current.instanceMatrix.needsUpdate = true;
    petalMeshRef.current.instanceMatrix.needsUpdate = true;
    centerMeshRef.current.instanceMatrix.needsUpdate = true;
    stemMeshRef.current.instanceColor!.needsUpdate = true;
    crownMeshRef.current.instanceColor!.needsUpdate = true;
    petalMeshRef.current.instanceColor!.needsUpdate = true;
    centerMeshRef.current.instanceColor!.needsUpdate = true;
  }, [helper, instances]);

  if (instances.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={soilMeshRef} args={[undefined, undefined, instances.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.56, 0.12, 8]} />
        <meshStandardMaterial color="#7c5e3a" roughness={0.96} />
      </instancedMesh>

      <instancedMesh ref={stemMeshRef} args={[undefined, undefined, instances.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.04, 0.06, 1, 6]} />
        <meshStandardMaterial color="#15803d" roughness={0.74} vertexColors />
      </instancedMesh>

      <instancedMesh ref={crownMeshRef} args={[undefined, undefined, instances.length]} castShadow receiveShadow>
        <sphereGeometry args={[0.34, 10, 10]} />
        <meshStandardMaterial color="#f97316" roughness={0.62} emissive="#f97316" emissiveIntensity={0.16} vertexColors />
      </instancedMesh>

      <instancedMesh ref={petalMeshRef} args={[undefined, undefined, instances.length * 4]} castShadow receiveShadow>
        <planeGeometry args={[0.34, 0.88]} />
        <meshStandardMaterial color="#fb7185" roughness={0.48} emissive="#fb7185" emissiveIntensity={0.18} transparent alphaTest={0.08} side={THREE.DoubleSide} vertexColors />
      </instancedMesh>

      <instancedMesh ref={centerMeshRef} args={[undefined, undefined, instances.length]} castShadow receiveShadow>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshStandardMaterial color="#fef08a" roughness={0.36} emissive="#facc15" emissiveIntensity={0.18} vertexColors />
      </instancedMesh>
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
  
  // Increase this value to move the board higher
  const boardVerticalOffset = 1; 

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* --- STATIONARY POSTS/HANDLES --- */}
      <mesh position={[0, -0.72, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.18, 1.52, 12]} />
        <meshStandardMaterial color="#bc7a46" roughness={0.75} />
      </mesh>

      <mesh position={[0, -1.46, 0]} castShadow>
        <boxGeometry args={[0.68, 0.1, 0.2]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.78} />
      </mesh>

      {/* --- MOVABLE BOARD ASSEMBLY --- */}
      {/* We wrap everything that belongs to the "Sign" in a group and apply the offset */}
      <group position={[0, boardVerticalOffset, 0]}>
        
        {/* Top decorative peg */}
        <mesh position={[0, boardHeight / 2 + 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.42, 10]} />
          <meshStandardMaterial color="#d3a273" roughness={0.68} />
        </mesh>

        {/* Main Wood Board */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <boxGeometry args={[boardWidth, boardHeight, 0.14]} />
          <meshStandardMaterial color="#deb58c" roughness={0.72} />
        </mesh>

        {/* Wood Seams */}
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

        {/* Paper Background */}
        <mesh position={[0, -0.05, 0.08]}>
          <planeGeometry args={[boardWidth - 0.5, boardHeight - 0.55]} />
          <meshStandardMaterial color="#f8efe1" roughness={0.94} />
        </mesh>

        {/* Decorative Bolts */}
        {[
          [-boardWidth * 0.34, boardHeight * 0.34],
          [boardWidth * 0.29, -boardHeight * 0.28],
        ].map(([x, y], index) => (
          <mesh key={`board-bolt-${index}`} position={[x, y + 0.02, 0.09]} castShadow>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshStandardMaterial color="#9a5f33" roughness={0.45} metalness={0.22} />
          </mesh>
        ))}

        {/* Text Content */}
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

        <mesh position={[0, -0.05, -0.08]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[boardWidth - 0.5, boardHeight - 0.55]} />
          <meshStandardMaterial color="#f8efe1" roughness={0.94} />
        </mesh>

        <Text
          position={[0, 0.62, -0.1]}
          rotation={[0, Math.PI, 0]}
          fontSize={0.2}
          color="#1f2937"
          anchorX="center"
          anchorY="middle"
          maxWidth={2.8}
        >
          {`${language.toUpperCase()} PROJECTS`}
        </Text>
        <Text
          position={[0, -0.18, -0.1]}
          rotation={[0, Math.PI, 0]}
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
  const MAX_VISIBLE_PROJECTS = 12;
  const [isFieldHovered, setIsFieldHovered] = useState(false);

  const fieldSize = 13.6;
  const visibleProjects = useMemo(() => projects.slice(0, MAX_VISIBLE_PROJECTS), [projects]);
  const rows = Math.ceil(Math.sqrt(visibleProjects.length || 1));
  const cols = Math.ceil((visibleProjects.length || 1) / rows);
  const innerSpan = fieldSize - 3.4;
  const furrowCount = 7;
  const boardOffsetX = fieldSize * 0.35;
  const boardOffsetZ = -fieldSize * 0.36;
  const plantSpan = useMemo(() => {
    if (visibleProjects.length <= 1) return 0;

    const compactFactor = THREE.MathUtils.clamp(Math.sqrt(visibleProjects.length) / 3.2, 0.34, 1);
    return innerSpan * compactFactor;
  }, [visibleProjects.length, innerSpan]);
  const projectBoardText = useMemo(() => {
    const limit = 5;
    const lines = visibleProjects.slice(0, limit).map((project, index) => {
      const name = project.name.length > 22 ? `${project.name.slice(0, 21)}.` : project.name;
      return `${index + 1}. ${name}`;
    });

    if (visibleProjects.length > limit) {
      lines.push(`+${visibleProjects.length - limit} more projects`);
    }

    return lines.join('\n');
  }, [visibleProjects]);

  const billboardRotation = useMemo(() => {
    const boardWorldX = position[0] + boardOffsetX;
    const boardWorldZ = position[2] + boardOffsetZ;

    return yawTowardsTarget(boardWorldX, boardWorldZ, farmHousePosition[0], farmHousePosition[2]);
  }, [position, boardOffsetX, boardOffsetZ, farmHousePosition]);

  const plantInstances = useMemo(
    () =>
      visibleProjects.map((project, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const offsetX = cols <= 1 ? 0 : -plantSpan / 2 + (col * plantSpan) / (cols - 1);
        const offsetZ = rows <= 1 ? 0 : -plantSpan / 2 + (row * plantSpan) / (rows - 1);
        const plantHeight = normalizePlantHeight(project.commitCount, minCommit, maxCommit);
        const variant = variantForProject(project, language);

        return {
          position: [offsetX, 0, offsetZ] as [number, number, number],
          stemHeight: 0.85 + plantHeight * 0.45,
          crownScale: 0.26 + plantHeight * 0.09 + (variant === 4 ? 0.06 : 0),
          stemColor: variant === 4 ? '#166534' : variant === 3 ? '#16a34a' : '#15803d',
          crownColor:
            variant === 0
              ? languageColorForField(language)
              : variant === 1
              ? '#f59e0b'
              : variant === 2
              ? '#a855f7'
              : variant === 3
              ? '#f472b6'
              : '#fb7185',
        };
      }),
    [cols, language, maxCommit, minCommit, plantSpan, rows, visibleProjects],
  );

  const primaryProject = visibleProjects[0] ?? null;

  return (
    <group position={position}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[fieldSize, 0.18, fieldSize]} />
        <meshStandardMaterial map={textures.grass} color="#6cb65a" roughness={0.95} />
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

      <Text position={[0, 0.32, -fieldSize * 0.53]} fontSize={0.26} color="#064e3b" anchorX="center" anchorY="middle">
        {`${language.toUpperCase()} FIELD`}
      </Text>

      <Text position={[0, 0.32, fieldSize * 0.53]} fontSize={0.18} color="#14532d" anchorX="center" anchorY="middle">
        {`${projects.length} project${projects.length === 1 ? '' : 's'}`}
      </Text>

      <mesh
        position={[0, 0.22, 0]}
        onPointerOver={(event) => {
          event.stopPropagation();
          setIsFieldHovered(true);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          setIsFieldHovered(false);
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (primaryProject) {
            window.open(primaryProject.htmlUrl, '_blank', 'noopener,noreferrer');
          }
        }}
      >
        <boxGeometry args={[fieldSize, 0.42, fieldSize]} />
        <meshStandardMaterial transparent opacity={isFieldHovered ? 0.02 : 0.001} color="#ffffff" />
      </mesh>

      <FarmFieldBillboard
        position={[boardOffsetX+2, 1.38, boardOffsetZ-2]}
        rotationY={billboardRotation}
        language={language}
        projectBoardText={projectBoardText}
      />

      {visibleProjects.map((project, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const offsetX = cols <= 1 ? 0 : -plantSpan / 2 + (col * plantSpan) / (cols - 1);
        const offsetZ = rows <= 1 ? 0 : -plantSpan / 2 + (row * plantSpan) / (rows - 1);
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

function languageColorForField(language: string) {
  return colorForLanguage(language);
}