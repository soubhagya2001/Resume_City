import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Sky, Stars, Text } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { FluffyGrass } from './FluffyGrass';
import { resumeData, type ResumeSectionId } from '../data/resumeData';
import { useGameStore } from '../store';
import {
  CITY_BOUNDARY,
  ROAD_CURVE_RADIUS,
  ROAD_HALF_SPAN,
  ROAD_LENGTH,
  ROAD_POSITIONS,
} from './city/constants';
import {
  Cow,
  Building,
  Crosswalk,
  CurvedRoad,
  DirectionSignboard,
  Dog,
  Duck,
  Fence,
  FenceWall,
  IntersectionPatch,
  ParkingLot,
  Person,
  Road,
  RoundTree,
  SeatedPerson,
  Shop,
  Sidewalk,
  TalkingGroup,
  TrafficLight,
  Tree,
} from './city/CitySceneParts';

export type EnvironmentMode = 'auto' | 'day' | 'evening' | 'night';

type TreeInstance = {
  position: [number, number, number];
  scale: number;
  round: boolean;
};

type SkillCategory = 'Backend' | 'Frontend' | 'Database' | 'Languages' | 'AI / ML' | 'Tools';

type ConstellationStarData = {
  skill: string;
  dx: number;
  dz: number;
  color: string;
  description: string;
};

type ConstellationClusterData = {
  title: SkillCategory;
  centerAngle: number;
  centerRadius: number;
  color: string;
  stars: ConstellationStarData[];
};

const constellationData: ConstellationClusterData[] = [
  {
    title: 'Backend',
    centerAngle: 0,
    centerRadius: 3.0,
    color: '#22c55e',
    stars: [
      { skill: 'Node.js', dx: 0.8, dz: 0.3, color: '#16a34a', description: 'Backend services & REST APIs' },
      { skill: 'REST API', dx: 0.0, dz: 0.9, color: '#4ade80', description: 'API design & integration' },
      { skill: 'n8n', dx: -0.7, dz: 0.2, color: '#86efac', description: 'Workflow automation' },
      { skill: 'RAG', dx: -0.2, dz: -0.6, color: '#2dd4bf', description: 'Retrieval Augmented Generation' },
    ],
  },
  {
    title: 'Frontend',
    centerAngle: Math.PI / 3,
    centerRadius: 3.0,
    color: '#facc15',
    stars: [
      { skill: 'JavaScript', dx: 0.7, dz: 0.2, color: '#fde047', description: 'Full-stack web development' },
      { skill: 'Tailwind CSS', dx: -0.3, dz: 0.8, color: '#fbbf24', description: 'Utility-first CSS framework' },
      { skill: 'VS Code Ext', dx: -0.6, dz: -0.3, color: '#f59e0b', description: 'Extension development' },
    ],
  },
  {
    title: 'Database',
    centerAngle: 2 * Math.PI / 3,
    centerRadius: 3.0,
    color: '#60a5fa',
    stars: [
      { skill: 'MySQL', dx: 0.5, dz: 0.6, color: '#93c5fd', description: 'Relational data management' },
      { skill: 'MsSQL', dx: -0.6, dz: 0.4, color: '#cbd5e1', description: 'Enterprise database' },
      { skill: 'SQL', dx: 0.1, dz: -0.7, color: '#7dd3fc', description: 'Query optimization & design' },
    ],
  },
  {
    title: 'Languages',
    centerAngle: Math.PI,
    centerRadius: 3.0,
    color: '#a78bfa',
    stars: [
      { skill: 'JavaScript', dx: 0.6, dz: 0.5, color: '#c4b5fd', description: 'Scripting & web apps' },
      { skill: 'TypeScript', dx: -0.4, dz: 0.7, color: '#7c3aed', description: 'Type-safe JavaScript' },
      { skill: 'Python', dx: -0.3, dz: -0.6, color: '#a5b4fc', description: 'Automation & ML' },
    ],
  },
  {
    title: 'AI / ML',
    centerAngle: 4 * Math.PI / 3,
    centerRadius: 3.0,
    color: '#f472b6',
    stars: [
      { skill: 'AI', dx: 0.8, dz: 0.2, color: '#f9a8d4', description: 'AI-powered solutions' },
      { skill: 'Gen AI', dx: -0.2, dz: 0.9, color: '#e879f9', description: 'LLM integration & prompting' },
      { skill: 'OpenCV', dx: -0.7, dz: -0.3, color: '#d8b4fe', description: 'Computer vision' },
      { skill: 'MediaPipe', dx: 0.2, dz: -0.7, color: '#c084fc', description: 'Gesture recognition' },
    ],
  },
  {
    title: 'Tools',
    centerAngle: 5 * Math.PI / 3,
    centerRadius: 3.0,
    color: '#fb923c',
    stars: [
      { skill: 'Postman', dx: 0.5, dz: 0.5, color: '#fdba74', description: 'API testing & debugging' },
      { skill: 'Ignition', dx: -0.6, dz: 0.3, color: '#fb923c', description: 'Industrial dashboards' },
      { skill: 'Pygame', dx: -0.1, dz: -0.7, color: '#fed7aa', description: 'Game development' },
    ],
  },
];

const skillDescriptions: Record<string, string> = {};
constellationData.forEach((c) => c.stars.forEach((s) => { skillDescriptions[s.skill] = s.description; }));

function ConstellationLines({
  positions,
  color,
}: {
  positions: [number, number, number][];
  color: string;
}) {
  const points = useMemo(() => {
    const pts: number[] = [];
    const n = positions.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      pts.push(positions[i][0], positions[i][1], positions[i][2]);
      pts.push(positions[next][0], positions[next][1], positions[next][2]);
    }
    return new Float32Array(pts);
  }, [positions]);

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length * 2}
          array={points}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.3} />
    </lineSegments>
  );
}

function ConstellationStar({
  position,
  color,
  skill,
  description,
  index,
}: {
  position: [number, number, number];
  color: string;
  skill: string;
  description: string;
  index: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime() + index * 1.2;
    const pulse = hovered
      ? 0.7 + Math.sin(t * 5) * 0.3
      : 0.3 + Math.sin(t * 2 + index) * 0.15;
    (meshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
    if (glowRef.current) {
      (glowRef.current.material as THREE.MeshBasicMaterial).opacity = pulse * 0.3;
    }
  });

  return (
    <group>
      <mesh ref={glowRef} position={position}>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.1} />
      </mesh>
      <mesh
        ref={meshRef}
        position={position}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[0.12, 12, 12]} />
        <meshStandardMaterial
          color={color}
          roughness={0.2}
          metalness={0.1}
          emissive={color}
          emissiveIntensity={0.3}
        />
      </mesh>
      <Text
        position={[position[0], position[1] + 0.28, position[2]]}
        fontSize={0.07}
        color="#f8fafc"
        anchorX="center"
        anchorY="bottom"
        outlineWidth={0.006}
        outlineColor="#0f172a"
      >
        {skill}
      </Text>
      {hovered && (
        <Text
          position={[position[0], position[1] + 0.42, position[2]]}
          fontSize={0.045}
          color="#94a3b8"
          anchorX="center"
          anchorY="top"
          maxWidth={0.7}
        >
          {description}
        </Text>
      )}
    </group>
  );
}

function ConstellationCluster({
  cluster,
}: {
  cluster: ConstellationClusterData;
}) {
  const y = 0.25;
  const centerX = cluster.centerRadius * Math.cos(cluster.centerAngle);
  const centerZ = cluster.centerRadius * Math.sin(cluster.centerAngle);

  const positions = useMemo(
    () =>
      cluster.stars.map(
        (star) => [centerX + star.dx, y, centerZ + star.dz] as [number, number, number]
      ),
    [cluster, centerX, centerZ]
  );

  return (
    <group>
      <ConstellationLines positions={positions} color={cluster.color} />
      {cluster.stars.map((star, i) => (
        <ConstellationStar
          key={star.skill}
          position={positions[i]}
          color={star.color}
          skill={star.skill}
          description={star.description}
          index={i}
        />
      ))}
      <Text
        position={[centerX, y + 0.55, centerZ]}
        fontSize={0.16}
        color={cluster.color}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.012}
        outlineColor="#0f172a"
      >
        {cluster.title}
      </Text>
    </group>
  );
}

function FloatingParticles({ count = 20 }: { count?: number }) {
  const positions = useMemo(() => {
    const pos: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2 + Math.random() * 3;
      const y = 1 + Math.random() * 4.5;
      pos.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius]);
    }
    return pos;
  }, [count]);

  return (
    <group>
      {positions.map((p, i) => (
        <Float key={i} speed={0.5 + Math.random() * 0.5} rotationIntensity={0.2} floatIntensity={0.4}>
          <mesh position={p}>
            <sphereGeometry args={[0.03, 6, 6]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.3 + Math.random() * 0.3} />
          </mesh>
        </Float>
      ))}
    </group>
  );
}

function AnimatedParticles({ count = 12 }: { count?: number }) {
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const radius = 4.5;
        return (
          <Float key={i} speed={0.3 + (i % 3) * 0.15} floatIntensity={0.6}>
            <mesh position={[Math.cos(angle) * radius, 1.5 + Math.sin(i * 1.7) * 1.5, Math.sin(angle) * radius]}>
              <boxGeometry args={[0.04, 0.04, 0.04]} />
              <meshBasicMaterial color="#0ea5e9" transparent opacity={0.25} />
            </mesh>
          </Float>
        );
      })}
    </group>
  );
}

function SkillsPark({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Glowing ground platform */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[6.0, 6.0, 0.12, 48]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[5.5, 5.5, 0.2, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.75} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[4.8, 4.8, 0.18, 48]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>

      {/* Ground glow ring */}
      <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.4, 4.8, 48]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.08} side={THREE.DoubleSide} />
      </mesh>

      {/* Center marker */}
      <mesh position={[0, 0.22, 0]}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.4} />
      </mesh>

      {/* Constellation clusters */}
      {constellationData.map((cluster) => (
        <ConstellationCluster key={cluster.title} cluster={cluster} />
      ))}

      {/* Particles */}
      <FloatingParticles count={24} />
      <AnimatedParticles count={14} />

      {/* Title */}
      <Text position={[0, 5.8, 0]} fontSize={0.45} color="#f8fafc" anchorX="center" anchorY="middle" outlineWidth={0.04} outlineColor="#0f172a">
        SKILL CONSTELLATION
      </Text>
    </group>
  );
}

type CityPropInstance = {
  position: [number, number, number];
  rotation?: number;
};

function StaticTreeBatch({ trees }: { trees: TreeInstance[] }) {
  const coneTrees = trees.filter((tree) => !tree.round);
  const roundTrees = trees.filter((tree) => tree.round);
  const coneTrunksRef = useRef<THREE.InstancedMesh>(null);
  const coneCrownRef = useRef<THREE.InstancedMesh>(null);
  const roundTrunksRef = useRef<THREE.InstancedMesh>(null);
  const roundCrownRef = useRef<THREE.InstancedMesh>(null);
  const helper = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (coneTrunksRef.current && coneCrownRef.current) {
      coneTrees.forEach((tree, index) => {
        const scale = tree.scale;
        helper.position.set(tree.position[0], tree.position[1] + 1.2 * scale, tree.position[2]);
        helper.rotation.set(0, 0, 0);
        helper.scale.set(scale, scale, scale);
        helper.updateMatrix();
        coneTrunksRef.current?.setMatrixAt(index, helper.matrix);

        helper.position.set(tree.position[0], tree.position[1] + 3.0 * scale, tree.position[2]);
        helper.rotation.set(0, 0, 0);
        helper.scale.set(scale, scale, scale);
        helper.updateMatrix();
        coneCrownRef.current?.setMatrixAt(index, helper.matrix);
      });

      coneTrunksRef.current.instanceMatrix.needsUpdate = true;
      coneCrownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (roundTrunksRef.current && roundCrownRef.current) {
      roundTrees.forEach((tree, index) => {
        const scale = tree.scale;
        helper.position.set(tree.position[0], tree.position[1] + 1.0 * scale, tree.position[2]);
        helper.rotation.set(0, 0, 0);
        helper.scale.set(scale, scale, scale);
        helper.updateMatrix();
        roundTrunksRef.current?.setMatrixAt(index, helper.matrix);

        helper.position.set(tree.position[0], tree.position[1] + 3.0 * scale, tree.position[2]);
        helper.rotation.set(0, 0, 0);
        helper.scale.set(scale, scale, scale);
        helper.updateMatrix();
        roundCrownRef.current?.setMatrixAt(index, helper.matrix);
      });

      roundTrunksRef.current.instanceMatrix.needsUpdate = true;
      roundCrownRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [coneTrees, helper, roundTrees]);

  return (
    <group>
      {coneTrees.length > 0 ? (
        <group>
          <instancedMesh ref={coneTrunksRef} args={[undefined, undefined, coneTrees.length]} castShadow frustumCulled={false}>
            <cylinderGeometry args={[0.2, 0.35, 2.4, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={coneCrownRef} args={[undefined, undefined, coneTrees.length]} castShadow frustumCulled={false}>
            <coneGeometry args={[1.8, 2.5, 6]} />
            <meshStandardMaterial color="#16a34a" flatShading />
          </instancedMesh>
        </group>
      ) : null}

      {roundTrees.length > 0 ? (
        <group>
          <instancedMesh ref={roundTrunksRef} args={[undefined, undefined, roundTrees.length]} castShadow frustumCulled={false}>
            <cylinderGeometry args={[0.15, 0.25, 2.0, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={roundCrownRef} args={[undefined, undefined, roundTrees.length]} castShadow frustumCulled={false}>
            <icosahedronGeometry args={[1.8, 1]} />
            <meshStandardMaterial color="#16a34a" flatShading />
          </instancedMesh>
        </group>
      ) : null}
    </group>
  );
}

function StaticCityFurnitureBatch({
  benches,
}: {
  benches: CityPropInstance[];
}) {
  const helper = useMemo(() => new THREE.Object3D(), []);
  const benchSeatRef = useRef<THREE.InstancedMesh>(null);
  const benchBackRef = useRef<THREE.InstancedMesh>(null);
  const benchLegRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const writeInstances = (
      mesh: THREE.InstancedMesh | null,
      instances: CityPropInstance[],
      scale: [number, number, number],
      offset: [number, number, number] = [0, 0, 0],
    ) => {
      if (!mesh) return;

      instances.forEach((instance, index) => {
        const rot = instance.rotation ?? 0;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        helper.position.set(
          instance.position[0] + offset[0] * cosR - offset[2] * sinR,
          instance.position[1] + offset[1],
          instance.position[2] + offset[0] * sinR + offset[2] * cosR,
        );
        helper.rotation.set(0, rot, 0);
        helper.scale.set(scale[0], scale[1], scale[2]);
        helper.updateMatrix();
        mesh.setMatrixAt(index, helper.matrix);
      });

      mesh.instanceMatrix.needsUpdate = true;
    };

    writeInstances(benchSeatRef.current, benches, [1, 1, 1], [0, 0.45, 0]);
    writeInstances(benchBackRef.current, benches, [1, 1, 1], [0, 0.8, -0.22]);

    if (benchLegRef.current) {
      benches.forEach((bench, index) => {
        const rot = bench.rotation ?? 0;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        const legOffset = 0.7;

        helper.position.set(
          bench.position[0] - legOffset * cosR,
          bench.position[1] + 0.22,
          bench.position[2] - legOffset * sinR,
        );
        helper.rotation.set(0, rot, 0);
        helper.scale.set(1, 1, 1);
        helper.updateMatrix();
        benchLegRef.current.setMatrixAt(index * 2, helper.matrix);

        helper.position.set(
          bench.position[0] + legOffset * cosR,
          bench.position[1] + 0.22,
          bench.position[2] + legOffset * sinR,
        );
        helper.rotation.set(0, rot, 0);
        helper.scale.set(1, 1, 1);
        helper.updateMatrix();
        benchLegRef.current.setMatrixAt(index * 2 + 1, helper.matrix);
      });

      benchLegRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [benches, helper]);

  return (
    <group>
      {benches.length > 0 ? (
        <>
          <instancedMesh ref={benchSeatRef} args={[undefined, undefined, benches.length]} castShadow frustumCulled={false}>
            <boxGeometry args={[1.8, 0.08, 0.5]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={benchBackRef} args={[undefined, undefined, benches.length]} castShadow frustumCulled={false}>
            <boxGeometry args={[1.8, 0.6, 0.06]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={benchLegRef} args={[undefined, undefined, benches.length * 2]} castShadow frustumCulled={false}>
            <boxGeometry args={[0.06, 0.44, 0.5]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </instancedMesh>
        </>
      ) : null}
    </group>
  );
}

interface CityProps {
  environmentMode?: EnvironmentMode;
  onEnterProjectFarm?: () => void;
}

const EDUCATION_GUIDE_POSITION: [number, number, number] = [13.4, 0, 17.02];
const CITY_CHUNK_SIZE = 24;
const CITY_CHUNK_RADIUS = 1;

function getChunkCoord(value: number) {
  return Math.floor(value / CITY_CHUNK_SIZE);
}

function isNearPlayer(position: [number, number, number], playerChunk: { x: number; z: number }, radius = CITY_CHUNK_RADIUS) {
  const chunkX = getChunkCoord(position[0]);
  const chunkZ = getChunkCoord(position[2]);
  return Math.abs(chunkX - playerChunk.x) <= radius && Math.abs(chunkZ - playerChunk.z) <= radius;
}

export function City({ environmentMode = 'auto', onEnterProjectFarm }: CityProps) {
  const ambientRef = useRef<THREE.AmbientLight>(null!);
  const sunLightRef = useRef<THREE.DirectionalLight>(null!);
  const moonLightRef = useRef<THREE.DirectionalLight>(null!);
  const fillLightRef = useRef<THREE.DirectionalLight>(null!);
  const hemiRef = useRef<THREE.HemisphereLight>(null!);
  const starsWrapRef = useRef<THREE.Group>(null!);
  const nightFactorRef = useRef(0);

  const startHour = useMemo(() => {
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  }, []);
  const virtualHourRef = useRef(startHour);

  const mountains = useMemo(
    () =>
      Array.from({ length: 20 })
        .map((_, i) => ({
          x: Math.cos((i / 20) * Math.PI * 2) * 90,
          z: Math.sin((i / 20) * Math.PI * 2) * 90,
          h: 25 + Math.random() * 20,
          r: 15 + Math.random() * 10,
        }))
        .filter((mountain) => !(mountain.x > 18 && Math.abs(mountain.z) < 56)),
    [],
  );

  const scatteredTrees = useMemo(() => {
    const list: { x: number; z: number; s: number; round: boolean }[] = [];
    let attempts = 0;

    const southDistrictSign = { x: -4, z: 30 };
    const constellationArea = { x: 42, z: 30, radius: 8 };
    const movedTree = { x: -4, z: 42, s: 1.05, round: false };

    while (list.length < 29 && attempts < 220) {
      attempts += 1;
      const x = (Math.random() - 0.5) * 100;
      const z = (Math.random() - 0.5) * 100;

      const onRoad = ROAD_POSITIONS.some((r) => Math.abs(x - r) < 5 || Math.abs(z - r) < 5);
      const nearBuilding = [
        [-10, -10],
        [10, -10],
        [10, 10],
        [-10, 10],
        [-34, 10],
        [34, -10],
        [-10, -34],
        [10, 34],
        [-34, -10],
        [34, 10],
        [-10, 34],
        [10, -34],
      ].some(([bx, bz]) => Math.abs(x - bx) < 8 && Math.abs(z - bz) < 8);

      const nearSouthDistrictSign =
        Math.abs(x - southDistrictSign.x) < 6 && Math.abs(z - southDistrictSign.z) < 6;

      const nearConstellation =
        Math.abs(x - constellationArea.x) < constellationArea.radius &&
        Math.abs(z - constellationArea.z) < constellationArea.radius;

      const overlaps = list.some((t) => Math.pow(x - t.x, 2) + Math.pow(z - t.z, 2) < 9);

      if (!onRoad && !nearBuilding && !nearSouthDistrictSign && !nearConstellation && !overlaps) {
        list.push({ x, z, s: 0.7 + Math.random() * 0.6, round: Math.random() > 0.5 });
      }
    }

    list.push(movedTree);

    return list;
  }, []);

  const sectionTitles = useMemo(() => {
    const titleById = new Map<ResumeSectionId, string>();

    resumeData.forEach((section) => {
      titleById.set(section.id, section.title.toUpperCase());
    });

    const getSectionLabel = (id: ResumeSectionId, fallback: string) => titleById.get(id) ?? fallback;

    return {
      experience: getSectionLabel('experience', 'WORK EXPERIENCE'),
      education: getSectionLabel('education', 'EDUCATION'),
      skills: getSectionLabel('skills', 'TECHNICAL SKILLS'),
      projects: getSectionLabel('projects', 'FEATURED PROJECTS'),
      contact: getSectionLabel('contact', 'CONTACT'),
    };
  }, []);

  // Optimize store subscription: Only re-render City when the chunk changes.
  const playerChunkX = useGameStore((state) => getChunkCoord(state.playerPosition[0]));
  const playerChunkZ = useGameStore((state) => getChunkCoord(state.playerPosition[2]));
  
  const playerChunk = useMemo(
    () => ({
      x: playerChunkX,
      z: playerChunkZ,
    }),
    [playerChunkX, playerChunkZ],
  );

  const chunkVisibility = useMemo(
    () => ({
      westBlock: isNearPlayer([-30, 0, 6], playerChunk),
      eastBlock: isNearPlayer([30, 0, -13], playerChunk),
      southDistrict: isNearPlayer([-4, 0, 30], playerChunk),
      centerPark: isNearPlayer([-34, 0, -34], playerChunk),
      outerDogs: isNearPlayer([-15, 0, -4], playerChunk, 2) || isNearPlayer([15, 0, 16], playerChunk, 2),
      outerCows: isNearPlayer([42, 0, 30], playerChunk, 2),
      pedestrians: isNearPlayer([32, 0, -6], playerChunk, 2) || isNearPlayer([-34, 0, -30], playerChunk, 2),
      scenicTrees: isNearPlayer([0, 0, 0], playerChunk, 2),
      cityFurniture: isNearPlayer([0, 0, 0], playerChunk, 2),
      skillsMonuments: isNearPlayer([30, 0, 24], playerChunk, 2),
    }),
    [playerChunk],
  );

  const cityFurniture = useMemo(
    () => ({
      benches: [
        { position: [-13.2, 0, -2.8] as [number, number, number], rotation: 0 },
        { position: [13.4, 0, 17] as [number, number, number], rotation: 0 },
        { position: [-28, 0, 10] as [number, number, number], rotation: Math.PI / 2 },
        { position: [28, 0, -10] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [8, 0, 4] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [-8, 0, 4] as [number, number, number], rotation: Math.PI / 2 },
        { position: [4, 0, 8] as [number, number, number], rotation: 0 },
      ],
    }),
    [],
  );

  useFrame((_, delta) => {
    if (environmentMode === 'auto') {
      virtualHourRef.current = (virtualHourRef.current + delta * 0.035) % 24;
    }

    const hour =
      environmentMode === 'auto'
        ? virtualHourRef.current
        : environmentMode === 'day'
          ? 11.5
          : environmentMode === 'evening'
            ? 18.3
            : 22.0;

    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunHeight = Math.sin(sunAngle);
    const daylight = THREE.MathUtils.clamp((sunHeight + 0.35) / 1.25, 0, 1);
    const night = 1 - daylight;
    nightFactorRef.current = night;

    const morningGlow = THREE.MathUtils.clamp(1 - Math.abs(hour - 8) / 2.8, 0, 1);
    const eveningGlow = THREE.MathUtils.clamp(1 - Math.abs(hour - 18) / 3.0, 0, 1);
    const warmBlend = THREE.MathUtils.clamp(morningGlow + eveningGlow, 0, 1);

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.24, 0.62, daylight);
      ambientRef.current.color.setHSL(
        0.11,
        0.42 - warmBlend * 0.13,
        0.25 + daylight * 0.32 + warmBlend * 0.08,
      );
    }

    if (sunLightRef.current) {
      sunLightRef.current.intensity = THREE.MathUtils.lerp(0.22, 1.9, daylight);
      sunLightRef.current.position.set(Math.cos(sunAngle) * 72, 10 + sunHeight * 82, Math.sin(sunAngle) * 56);
      sunLightRef.current.color.setHSL(0.09, 0.7 - warmBlend * 0.25, 0.45 + daylight * 0.35);
    }

    if (moonLightRef.current) {
      moonLightRef.current.intensity = 0.25 + night * 1.25;
      moonLightRef.current.position.set(
        Math.cos(sunAngle + Math.PI) * 68,
        18 + night * 44,
        Math.sin(sunAngle + Math.PI) * 52,
      );
      moonLightRef.current.color.setHSL(0.63, 0.45, 0.78);
    }

    if (fillLightRef.current) {
      fillLightRef.current.intensity = THREE.MathUtils.lerp(0.32, 0.52, daylight);
      fillLightRef.current.color.setHSL(0.62, 0.42, 0.48 + daylight * 0.18);
    }

    if (hemiRef.current) {
      hemiRef.current.intensity = THREE.MathUtils.lerp(0.2, 0.4, daylight);
      hemiRef.current.color.setHSL(0.56, 0.46, 0.34 + daylight * 0.38);
      hemiRef.current.groundColor.setHSL(0.28, 0.4, 0.2 + daylight * 0.16);
    }

    if (starsWrapRef.current) {
      starsWrapRef.current.visible = night > 0.1;
    }
  });

  return (
    <>
      <Sky
        distance={450000}
        sunPosition={[50, 25, 50]}
        inclination={0.2}
        azimuth={0.25}
        rayleigh={0.5}
        turbidity={0.4}
      />
      <group ref={starsWrapRef}>
        <Stars radius={100} depth={50} count={700} factor={4} saturation={0} fade speed={1} />
      </group>

      <RigidBody type="fixed" colliders="cuboid" position={[0, -0.5, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[112, 1, 200]} />
          <meshStandardMaterial color="#4a7c3f" roughness={1} />
        </mesh>
      </RigidBody>

      {/* Main 3x3 road grid crossing the city core at x/z = -20, 0, 20. */}
      {ROAD_POSITIONS.map((x) => (
        <Road key={`rv-${x}`} position={[x, 0.03, 0]} width={7} length={ROAD_LENGTH} />
      ))}
      {ROAD_POSITIONS.map((z) => (
        <Road key={`rh-${z}`} position={[0, 0.03, z]} width={7} length={ROAD_LENGTH} rotation={Math.PI / 2} />
      ))}

      <CurvedRoad center={[-10, 0.03, -ROAD_HALF_SPAN]} radius={ROAD_CURVE_RADIUS} startAngle={Math.PI} endAngle={2 * Math.PI} />
      <CurvedRoad center={[10, 0.03, -ROAD_HALF_SPAN]} radius={ROAD_CURVE_RADIUS} startAngle={Math.PI} endAngle={2 * Math.PI} />
      <CurvedRoad center={[-10, 0.03, ROAD_HALF_SPAN]} radius={ROAD_CURVE_RADIUS} startAngle={0} endAngle={Math.PI} />
      <CurvedRoad center={[10, 0.03, ROAD_HALF_SPAN]} radius={ROAD_CURVE_RADIUS} startAngle={0} endAngle={Math.PI} />
      <CurvedRoad center={[-ROAD_HALF_SPAN, 0.03, -10]} radius={ROAD_CURVE_RADIUS} startAngle={1.5 * Math.PI} endAngle={Math.PI / 2} />
      <CurvedRoad center={[-ROAD_HALF_SPAN, 0.03, 10]} radius={ROAD_CURVE_RADIUS} startAngle={1.5 * Math.PI} endAngle={Math.PI / 2} />
      <CurvedRoad center={[ROAD_HALF_SPAN, 0.03, -10]} radius={ROAD_CURVE_RADIUS} startAngle={-Math.PI / 2} endAngle={Math.PI / 2} />
      <CurvedRoad center={[ROAD_HALF_SPAN, 0.03, 10]} radius={ROAD_CURVE_RADIUS} startAngle={-Math.PI / 2} endAngle={Math.PI / 2} />

      {ROAD_POSITIONS.map((x) =>
        ROAD_POSITIONS.map((z) => <Crosswalk key={`cw-${x}-${z}`} position={[x, 0.04, z]} />),
      )}
      {ROAD_POSITIONS.map((x) =>
        ROAD_POSITIONS.map((z) => <IntersectionPatch key={`ix-${x}-${z}`} position={[x, 0, z]} />),
      )}

      {ROAD_POSITIONS.map((x) => (
        <group key={`sw-v-${x}`}>
          <Sidewalk position={[x + 4.2, 0.04, 0]} width={1.4} depth={ROAD_LENGTH} />
          <Sidewalk position={[x - 4.2, 0.04, 0]} width={1.4} depth={ROAD_LENGTH} />
        </group>
      ))}

      {/* Landmark blocks: TECH HQ and HOME in the middle, shops spread on outer spokes. */}
      <Building position={[-10, 0, -10]} width={7} height={18} depth={7} color="#94a3b8" label="TECH HQ" design={2} />
      <ParkingLot position={[-10, 0, -20]} />
      <Building position={[10, 0, 10]} width={6.4} height={5.8} depth={6.4} color="#fde68a" label="HOME" design={1} />
      <Shop position={[-34, 0, 10]} color="#f87171" label="CAFE" simplified />
      <ParkingLot position={[-25, 0, 10]} rotation={Math.PI / 2} />
      <Shop position={[34, 0, -10]} color="#fbbf24" label="BAKERY" simplified />
      <ParkingLot position={[25, 0, -10]} rotation={Math.PI / 2} />
      <Shop position={[-10, 0, 34]} color="#38bdf8" label="DINER" simplified />
      <ParkingLot position={[-10, 0, 25]} />
      <Building position={[10, 0, -34]} width={5} height={7} depth={5} color="#f472b6" label="TOYS" design={2} simplified />
      <ParkingLot position={[10, 0, -25]} />

      {/* Wayfinding boards around the center: west board is near TECH HQ lane, east board near HOME lane. */}
      {chunkVisibility.westBlock ? (
        <DirectionSignboard
          position={[-24, 0, -4]}
          rotation={Math.PI / 2}
          title="CITY ROUTE"
          lines={[
            `^|${sectionTitles.experience}|0.12 Km`,
            `^|${sectionTitles.projects}|0.34 Km`,
            `> |${sectionTitles.skills}|0.19 Km`,
            `< |${sectionTitles.contact}|0.52 Km`,
          ]}
        />
      ) : null}
      {chunkVisibility.eastBlock ? (
        <DirectionSignboard
          position={[24, 0, 4]}
          rotation={-Math.PI / 2}
          title="RING ROAD GUIDE"
          lines={[
            `^|${sectionTitles.education}|0.18 Km`,
            '^|CITY CENTER|0.09 Km',
            `< |${sectionTitles.experience}|0.26 Km`,
            `> |HOME / ${sectionTitles.skills}|0.15 Km`,
          ]}
        />
      ) : null}

      {chunkVisibility.cityFurniture ? (
        <StaticCityFurnitureBatch
          benches={cityFurniture.benches}
        />
      ) : null}

      {/* Street furniture cluster near homes/shops and beside central signboards. */}
      <SeatedPerson position={EDUCATION_GUIDE_POSITION} rotation={0} color="#0ea5e9" />

      {/* Traffic lights placed at the center and two diagonal four-way intersections. */}
      <TrafficLight position={[-20 + 4.4, 0, -20 + 4.4]} rotation={Math.PI} nightFactorRef={nightFactorRef} />
      <TrafficLight position={[-20 - 4.4, 0, -20 - 4.4]} rotation={0} nightFactorRef={nightFactorRef} />
      <TrafficLight position={[20 + 4.4, 0, 20 + 4.4]} rotation={Math.PI} nightFactorRef={nightFactorRef} />
      <TrafficLight position={[20 - 4.4, 0, 20 - 4.4]} rotation={0} nightFactorRef={nightFactorRef} />
      <TrafficLight position={[4.4, 0, -4.4]} rotation={Math.PI / 2} nightFactorRef={nightFactorRef} />
      <TrafficLight position={[-4.4, 0, 4.4]} rotation={-Math.PI / 2} nightFactorRef={nightFactorRef} />

      {/* District boards: central, south district, west block, and east block guides. */}
      <DirectionSignboard
        position={[-4, 0, -15]}
        rotation={Math.PI}
        title="RESUME DIRECTIONS"
        lines={[
          `WEST -> ${sectionTitles.experience}`,
          `EAST -> ${sectionTitles.education}`,
          `SW -> ${sectionTitles.projects}`,
          `SE -> ${sectionTitles.skills}`,
        ]}
      />
      <DirectionSignboard
        position={[-4, 0, 30]}
        rotation={0}
        title="SOUTH DISTRICT"
        lines={[
          `YOU ARE NEAR ${sectionTitles.contact}`,
          'NORTH -> City Core',
          `WEST -> ${sectionTitles.projects}`,
          `EAST -> ${sectionTitles.skills} / ${sectionTitles.education}`,
        ]}
      />
      <DirectionSignboard
        position={[-30, 0, 6]}
        rotation={Math.PI / 2}
        title="WEST BLOCK"
        lines={[
          `NORTH WEST -> ${sectionTitles.projects}`,
          `EAST -> ${sectionTitles.experience}`,
          `SE -> ${sectionTitles.contact}`,
          'CENTER -> Main Roads',
        ]}
      />
      <DirectionSignboard
        position={[30, 0, -13]}
        rotation={-Math.PI / 2}
        title="EAST BLOCK"
        lines={[
          `NE -> ${sectionTitles.education}`,
          `SOUTH -> ${sectionTitles.skills}`,
          `WEST -> ${sectionTitles.experience}`,
          `SW -> ${sectionTitles.contact}`,
        ]}
      />

      {/* Technical Skills Representation Area */}
      {chunkVisibility.skillsMonuments ? (
        <SkillsPark position={[42, 0, 30]} rotationY={Math.PI} />
      ) : null}

      {/* South-west corner park landmark with fountain, benches, ducks, and fences. */}
      {chunkVisibility.centerPark ? (
        <group position={[-34, 0, -34]}>
        <group>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[3, 3, 0.8, 24]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[2.8, 2.8, 0.1, 24]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.7} />
          </mesh>
          <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
            <mesh position={[0, 2.5, 0]} castShadow>
              <dodecahedronGeometry args={[0.8]} />
              <meshStandardMaterial color="#7dd3fc" flatShading />
            </mesh>
          </Float>
        </group>

        {Array.from({ length: 8 }).map((_, i) => {
          const angle = (i / 8) * Math.PI * 2;
          return (
            <RoundTree
              key={`park-tree-${i}`}
              position={[Math.cos(angle) * 10, 0, Math.sin(angle) * 10]}
              scale={0.8 + (i * 0.37) % 0.4}
            />
          );
        })}

        {[
          { position: [6, 0, 0] as [number, number, number], rotation: -Math.PI / 2 },
          { position: [-6, 0, 0] as [number, number, number], rotation: Math.PI / 2 },
          { position: [0, 0, 6] as [number, number, number], rotation: 0 },
        ].map((bench, index) => (
          <group key={`park-bench-${index}`} position={bench.position} rotation={[0, bench.rotation, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[1.8, 0.08, 0.5]} />
              <meshStandardMaterial color="#92400e" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.8, -0.22]} castShadow>
              <boxGeometry args={[1.8, 0.6, 0.06]} />
              <meshStandardMaterial color="#92400e" roughness={0.9} />
            </mesh>
            {[-0.7, 0.7].map((x) => (
              <mesh key={`park-bench-leg-${index}-${x}`} position={[x, 0.22, 0]} castShadow>
                <boxGeometry args={[0.06, 0.44, 0.5]} />
                <meshStandardMaterial color="#1c1917" />
              </mesh>
            ))}
          </group>
        ))}
        <Fence start={[-12, 0, 8]} end={[-8, 0, 12]} />
        <Fence start={[8, 0, 12]} end={[12, 0, 8]} />
        <TalkingGroup position={[8, 0, -7]} />

        <Duck startPos={[-1, 0.8, 0]} minZ={-2.2} maxZ={2.2} />
        <Duck startPos={[1.5, 0.8, 1]} minZ={-2.2} maxZ={2.2} />
        <Duck startPos={[0, 0.8, -1.5]} minZ={-2.2} maxZ={2.2} />
      </group>
      ) : null}

      {/* Animal roaming zones: dogs near roads, cows in wide outer grass fields. */}
      {chunkVisibility.outerDogs ? <Dog startPos={[-15, 0, -4]} minX={-18} maxX={-11} /> : null}
      {chunkVisibility.outerDogs ? <Dog startPos={[15, 0, 16]} minX={12} maxX={18} /> : null}
      {chunkVisibility.outerDogs ? <Dog startPos={[-6, 0, 30]} minX={-15} maxX={-5} /> : null}

      {chunkVisibility.outerCows ? <Cow startPos={[34, 0, 14]} roamRadius={2.5} /> : null}
      {chunkVisibility.outerCows ? <Cow startPos={[50, 0, 14]} roamRadius={2.3} /> : null}
      {chunkVisibility.outerCows ? <Cow startPos={[30, 0, 42]} roamRadius={2.8} /> : null}
      {chunkVisibility.outerCows ? <Cow startPos={[-44, 0, 36]} roamRadius={2.2} /> : null}

      {/* Pedestrians are concentrated near block entries and around the park edges. */}
      {chunkVisibility.pedestrians ? <Person position={[32, 0, -6]} rotation={-Math.PI / 4} color="#34d399" chatting /> : null}
      {chunkVisibility.pedestrians ? <Person position={[31, 0, -5]} rotation={(3 * Math.PI) / 4} color="#60a5fa" chatting /> : null}
      {chunkVisibility.pedestrians ? <Person position={[-12, 0, 30]} rotation={Math.PI / 2} color="#f472b6" /> : null}
      {chunkVisibility.pedestrians ? <Person position={[-34, 0, -30]} rotation={Math.PI} color="#fbbf24" chatting /> : null}
      {chunkVisibility.pedestrians ? <Person position={[-36, 0, -38]} rotation={Math.PI / 4} color="#e0f2fe" /> : null}
      {chunkVisibility.pedestrians ? <Person position={[-11, 0, -4.5]} rotation={Math.PI / 6} color="#818cf8" /> : null}

      {/* Scatter trees avoid roads/signboards and leave the south district sign area open. */}
      {chunkVisibility.scenicTrees ? (
        <StaticTreeBatch
          trees={[
            ...scatteredTrees.map((tree) => ({ position: [tree.x, 0, tree.z] as [number, number, number], scale: tree.s, round: tree.round })),
          ]}
        />
      ) : null}

      {/* Perimeter walls define the playable city boundary. */}
      <FenceWall position={[0, 0, -CITY_BOUNDARY]} rotY={0} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[0, 0, CITY_BOUNDARY]} rotY={0} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[-CITY_BOUNDARY, 0, 0]} rotY={Math.PI / 2} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[CITY_BOUNDARY, 0, -(CITY_BOUNDARY + 4) / 2]} rotY={Math.PI / 2} length={CITY_BOUNDARY - 2} />
      <FenceWall position={[CITY_BOUNDARY, 0, (CITY_BOUNDARY + 4) / 2]} rotY={Math.PI / 2} length={CITY_BOUNDARY - 2} />

      {/* Mountain ring outside the fence creates a horizon backdrop around the city. */}
      {mountains.map((m, i) => (
        <mesh key={`mt-${i}`} position={[m.x, m.h / 2 - 5, m.z]} receiveShadow>
          <coneGeometry args={[m.r, m.h, 6]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#6ee7b7' : '#86efac'} flatShading roughness={0.8} />
        </mesh>
      ))}

      <Suspense fallback={null}>
        <FluffyGrass areaSize={140} density={1000} />
      </Suspense>

      <ambientLight ref={ambientRef} intensity={0.5} color="#fef3c7" />
      <directionalLight
        ref={sunLightRef}
        position={[60, 80, 40]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-far={200}
        shadow-bias={-0.0002}
        color="#fff7ed"
      />
      <directionalLight ref={moonLightRef} position={[-60, 56, -44]} intensity={0.4} color="#c7d2fe" />
      <directionalLight ref={fillLightRef} position={[-40, 50, -40]} intensity={0.4} color="#c4b5fd" />
      <hemisphereLight ref={hemiRef} intensity={0.3} color="#87ceeb" groundColor="#4a7c3f" />
    </>
  );
}

// function ProjectFarmBillboard({
//   position,
//   rotation = 0,
//   onTeleport,
// }: {
//   position: [number, number, number];
//   rotation?: number;
//   onTeleport?: () => void;
// }) {
//   const [hovered, setHovered] = useState(false);

//   return (
//     <group position={position} rotation={[0, rotation, 0]}>
//       <mesh position={[0, 1.6, 0]} castShadow>
//         <cylinderGeometry args={[0.12, 0.14, 3.2, 10]} />
//         <meshStandardMaterial color="#334155" metalness={0.35} roughness={0.55} />
//       </mesh>

//       <group
//         position={[0, 3.4, 0]}
//         onPointerOver={() => setHovered(true)}
//         onPointerOut={() => setHovered(false)}
//         onClick={(event) => {
//           event.stopPropagation();
//           onTeleport?.();
//         }}
//       >
//         <mesh castShadow>
//           <boxGeometry args={[4.8, 2.2, 0.2]} />
//           <meshStandardMaterial color={hovered ? '#0ea5e9' : '#1e3a8a'} roughness={0.5} metalness={0.1} />
//         </mesh>

//         <mesh position={[0, 0, 0.12]}>
//           <planeGeometry args={[4.5, 1.9]} />
//           <meshStandardMaterial color="#0f172a" />
//         </mesh>

//         <Text position={[0, 0.35, 0.13]} fontSize={0.34} color="#f8fafc" anchorX="center" anchorY="middle">
//           PROJECT FARM
//         </Text>
//         <Text position={[0, -0.35, 0.13]} fontSize={0.2} color="#bae6fd" anchorX="center" anchorY="middle" maxWidth={4.2}>
//           Explore GitHub projects beyond the gate
//         </Text>
//       </group>
//     </group>
//   );
// }
