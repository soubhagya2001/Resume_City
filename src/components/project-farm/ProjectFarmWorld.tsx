import { Html, Sky, Stars, Text, useTexture } from '@react-three/drei';
import { useMemo, useState, useEffect } from 'react';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { resumeProfile } from '../../data/resumeData';
import { useGameStore } from '../../store';
import { fetchGithubProjects, getCachedGithubProjects } from './githubProjects';
import {
  AnimalHut,
  FarmAnimal,
  FarmBoundary,
  FarmHouseGate,
  FarmIrrigationNetwork,
  HayBaleStack,
  LanguageField,
  Scarecrow,
  VegetablePatch,
  WaterFacility,
  Windmill,
} from './FarmSceneParts';
import type { GithubProjectInfo, LanguageFieldData } from './types';

const FIELD_SPACING = 19;
const FIELD_SIZE = 13.6;
const CHUNK_SIZE = 24;
const CHUNK_RADIUS = 1;
const WATER_SOURCE: [number, number, number] = [-28, 0.02, -8];
const FARMHOUSE_POSITION: [number, number, number] = [0, 0, -14];
const ANIMAL_HUTS = [
  { position: [46, 0, -16] as [number, number, number], label: 'HEN HOUSE', color: '#fde68a' },
  { position: [54, 0, -16] as [number, number, number], label: 'PIG HOUSE', color: '#f9a8d4' },
  { position: [63, 0, -16] as [number, number, number], label: 'COW BARN', color: '#bfdbfe' },
];
const ANIMAL_HOUSE_AVOID_ZONES = ANIMAL_HUTS.map((hut) => ({
  x: hut.position[0],
  z: hut.position[2],
  radius: 2.55,
}));

function getChunkCoord(value: number) {
  return Math.floor(value / CHUNK_SIZE);
}

function getChunkKey(x: number, z: number) {
  return `${x}:${z}`;
}

function isChunkNearPlayer(
  position: [number, number, number],
  playerChunk: { x: number; z: number },
  radius = CHUNK_RADIUS,
) {
  const chunkX = getChunkCoord(position[0]);
  const chunkZ = getChunkCoord(position[2]);
  return Math.abs(chunkX - playerChunk.x) <= radius && Math.abs(chunkZ - playerChunk.z) <= radius;
}

function buildFallbackProjects(): GithubProjectInfo[] {
  return resumeProfile.projects.map((project, index) => ({
    id: index + 1,
    name: project.name,
    description: project.description,
    htmlUrl: project.github,
    languages: ['JavaScript'],
    commitCount: 5 + index * 3,
    defaultBranch: 'main',
    updatedAt: new Date().toISOString(),
    stars: 0,
  }));
}

function groupProjectsByLanguage(projects: GithubProjectInfo[]): LanguageFieldData[] {
  const map = new Map<string, GithubProjectInfo[]>();

  projects.forEach((project) => {
    const langs = project.languages.length > 0 ? project.languages : ['Other'];
    langs.forEach((language) => {
      const existing = map.get(language) ?? [];
      existing.push(project);
      map.set(language, existing);
    });
  });

  return [...map.entries()]
    .map(([language, entries]) => ({
      language,
      projects: entries.sort((a, b) => b.commitCount - a.commitCount),
    }))
    .sort((a, b) => b.projects.length - a.projects.length);
}

export function ProjectFarmWorld({
  githubUsername,
  onReturnToCity,
}: {
  githubUsername: string;
  onReturnToCity: () => void;
}) {
  const playerPosition = useGameStore((state) => state.playerPosition);
  const initialCachedProjects = getCachedGithubProjects(githubUsername);
  const [projects, setProjects] = useState<GithubProjectInfo[]>(initialCachedProjects ?? []);
  const [isLoading, setIsLoading] = useState(initialCachedProjects === null);
  const [error, setError] = useState<string | null>(null);
  const grassTexture = useTexture('https://threejs.org/examples/textures/terrain/grasslight-big.jpg');

  useEffect(() => {
    let cancelled = false;

    const availableFromPrefetch = getCachedGithubProjects(githubUsername);
    if (availableFromPrefetch !== null) {
      setProjects(availableFromPrefetch);
      setIsLoading(false);
      setError(null);
      return () => {
        cancelled = true;
      };
    }

    async function loadProjects() {
      try {
        setIsLoading(true);
        setError(null);

        const fetched = await fetchGithubProjects(githubUsername);
        if (cancelled) return;

        if (fetched.length === 0) {
          setProjects(buildFallbackProjects());
          setError('No public repositories found. Showing fallback project data.');
        } else {
          setProjects(fetched);
        }
      } catch (fetchError) {
        if (cancelled) return;
        setProjects(buildFallbackProjects());
        const reason = fetchError instanceof Error ? fetchError.message : 'Unknown error';
        setError(`GitHub fetch failed (${reason}). Showing fallback project data.`);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadProjects();
    return () => {
      cancelled = true;
    };
  }, [githubUsername]);

  const languageFields = useMemo(() => {
    if (projects.length === 0 && isLoading) {
      // Show placeholder fields while loading to avoid white screen
      return [
        { language: 'TypeScript', projects: [] },
        { language: 'JavaScript', projects: [] },
        { language: 'Python', projects: [] },
        { language: 'Go', projects: [] },
        { language: 'React', projects: [] },
        { language: 'Rust', projects: [] },
      ];
    }
    return groupProjectsByLanguage(projects);
  }, [projects, isLoading]);

  const { minCommit, maxCommit } = useMemo(() => {
    if (projects.length === 0) {
      return { minCommit: 1, maxCommit: 2 };
    }

    let min = Infinity;
    let max = 0;

    projects.forEach((project) => {
      const count = Math.max(1, project.commitCount);
      min = Math.min(min, count);
      max = Math.max(max, count);
    });

    return {
      minCommit: Number.isFinite(min) ? min : 1,
      maxCommit: Math.max(max, 2),
    };
  }, [projects]);

  const fieldLayouts = useMemo(() => {
    const count = languageFields.length;
    if (count === 0) return [];

    const cols = Math.ceil(Math.sqrt(count));

    return languageFields.map((field, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const x = (col - (cols - 1) / 2) * FIELD_SPACING;
      const z = 12 + row * FIELD_SPACING;

      return {
        ...field,
        position: [x, 0.02, z] as [number, number, number],
      };
    });
  }, [languageFields]);

  const boundaryHalfSize = useMemo(() => {
    const fieldHalf = FIELD_SIZE / 2 + 0.9;
    const maxFieldX = fieldLayouts.reduce((currentMax, field) => {
      return Math.max(currentMax, Math.abs(field.position[0]) + fieldHalf);
    }, 0);
    const maxFieldZ = fieldLayouts.reduce((currentMax, field) => {
      return Math.max(currentMax, Math.abs(field.position[2]) + fieldHalf);
    }, 0);

    const structureExtentX = Math.max(Math.abs(WATER_SOURCE[0]) + 12, 47);
    const structureExtentZ = Math.max(Math.abs(WATER_SOURCE[2]) + 12, 28);

    return Math.ceil(Math.max(74, maxFieldX + 16, maxFieldZ + 20, structureExtentX, structureExtentZ));
  }, [fieldLayouts]);

  const boundarySize = boundaryHalfSize * 2;
  const groundSize = Math.max(260, boundarySize + 30);

  const playerChunk = useMemo(
    () => ({
      x: getChunkCoord(playerPosition[0]),
      z: getChunkCoord(playerPosition[2]),
    }),
    [playerPosition],
  );

  const chunkedFieldLayouts = useMemo(
    () =>
      fieldLayouts.map((field) => ({
        ...field,
        chunkX: getChunkCoord(field.position[0]),
        chunkZ: getChunkCoord(field.position[2]),
        chunkKey: getChunkKey(getChunkCoord(field.position[0]), getChunkCoord(field.position[2])),
      })),
    [fieldLayouts],
  );

  const visibleFieldLayouts = useMemo(
    () => chunkedFieldLayouts.filter((field) => isChunkNearPlayer(field.position, playerChunk)),
    [chunkedFieldLayouts, playerChunk],
  );

  const visibleFieldPositions = useMemo(
    () => visibleFieldLayouts.map((field) => field.position),
    [visibleFieldLayouts],
  );

  const visibleDecorations = useMemo(
    () => ({
      windmill: isChunkNearPlayer([-46, 0, 18], playerChunk),
      scarecrow: isChunkNearPlayer([-12, 0, -28], playerChunk),
      hayBaleA: isChunkNearPlayer([18, 0, -30], playerChunk),
      hayBaleB: isChunkNearPlayer([34, 0, -24], playerChunk),
      vegetableA: isChunkNearPlayer([-40, 0, -24], playerChunk),
      vegetableB: isChunkNearPlayer([8, 0, -32], playerChunk),
      waterFacility: isChunkNearPlayer(WATER_SOURCE, playerChunk),
      huts: ANIMAL_HUTS.map((hut) => ({ ...hut, visible: isChunkNearPlayer(hut.position, playerChunk) })),
      animals: [
        { type: 'hen' as const, position: [49, 0, -16] as [number, number, number], roamRadius: 1.8 },
        { type: 'hen' as const, position: [45, 0, -20] as [number, number, number], roamRadius: 1.5 },
        { type: 'pig' as const, position: [57, 0, -6] as [number, number, number], roamRadius: 1.8 },
        { type: 'pig' as const, position: [52, 0, -2] as [number, number, number], roamRadius: 1.4 },
        { type: 'cow' as const, position: [49, 0, 8] as [number, number, number], roamRadius: 1.9 },
        { type: 'cow' as const, position: [44, 0, 11] as [number, number, number], roamRadius: 1.5 },
      ].map((animal) => ({ ...animal, visible: isChunkNearPlayer(animal.position, playerChunk, 2) })),
    }),
    [playerChunk],
  );

  const visibleProps = useMemo(
    () => ({
      shouldLoadWaterFacility: visibleDecorations.waterFacility,
      shouldLoadWindmill: visibleDecorations.windmill,
      shouldLoadScarecrow: visibleDecorations.scarecrow,
      shouldLoadHayA: visibleDecorations.hayBaleA,
      shouldLoadHayB: visibleDecorations.hayBaleB,
      shouldLoadVegA: visibleDecorations.vegetableA,
      shouldLoadVegB: visibleDecorations.vegetableB,
    }),
    [visibleDecorations],
  );

  const visibleChunks = useMemo(() => {
    const chunkMap = new Map<string, typeof visibleFieldLayouts>();
    visibleFieldLayouts.forEach((field) => {
      const current = chunkMap.get(field.chunkKey) ?? [];
      current.push(field);
      chunkMap.set(field.chunkKey, current);
    });

    return [...chunkMap.entries()].map(([chunkKey, fields]) => ({ chunkKey, fields }));
  }, [visibleFieldLayouts]);

  useEffect(() => {
    grassTexture.wrapS = THREE.RepeatWrapping;
    grassTexture.wrapT = THREE.RepeatWrapping;

    const repeat = Math.max(10, groundSize / 14);
    grassTexture.repeat.set(repeat, repeat);
    grassTexture.needsUpdate = true;
  }, [grassTexture, groundSize]);

  return (
    <>
      <Sky distance={450000} sunPosition={[55, 30, -30]} inclination={0.22} azimuth={0.18} rayleigh={0.46} turbidity={0.55} />
      <Stars radius={130} depth={48} count={500} factor={2.6} saturation={0} fade speed={0.55} />

      <RigidBody type="fixed" colliders="cuboid" position={[0, -0.56, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[groundSize, 1.12, groundSize]} />
          <meshStandardMaterial map={grassTexture} color="#95c769" roughness={1} />
        </mesh>
      </RigidBody>

      <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[groundSize - 2.5, groundSize - 2.5]} />
        <meshStandardMaterial map={grassTexture} color="#9fd77a" roughness={0.96} />
      </mesh>

      <FarmHouseGate position={FARMHOUSE_POSITION} onReturn={onReturnToCity} />
      <FarmBoundary size={boundarySize} />

      {[
        {
          position: [0, 1.8, -boundaryHalfSize] as [number, number, number],
          size: [boundarySize, 3.6, 1.15] as [number, number, number],
        },
        {
          position: [0, 1.8, boundaryHalfSize] as [number, number, number],
          size: [boundarySize, 3.6, 1.15] as [number, number, number],
        },
        {
          position: [-boundaryHalfSize, 1.8, 0] as [number, number, number],
          size: [1.15, 3.6, boundarySize] as [number, number, number],
        },
        {
          position: [boundaryHalfSize, 1.8, 0] as [number, number, number],
          size: [1.15, 3.6, boundarySize] as [number, number, number],
        },
      ].map((wall, index) => (
        <RigidBody key={`farm-boundary-wall-${index}`} type="fixed" colliders="cuboid" position={wall.position}>
          <mesh visible={false}>
            <boxGeometry args={wall.size} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </RigidBody>
      ))}

      {visibleChunks.map((chunk) => (
        <group key={`farm-chunk-${chunk.chunkKey}`}>
          {chunk.fields.map((field) => (
            <LanguageField
              key={`field-${field.language}`}
              position={field.position}
              language={field.language}
              projects={field.projects}
              minCommit={minCommit}
              maxCommit={maxCommit}
              farmHousePosition={FARMHOUSE_POSITION}
            />
          ))}
        </group>
      ))}

      <FarmIrrigationNetwork source={WATER_SOURCE} targets={visibleFieldPositions} />

      {visibleProps.shouldLoadWaterFacility ? <WaterFacility position={WATER_SOURCE} /> : null}

      {visibleProps.shouldLoadWindmill ? <Windmill position={[-46, 0, 18]} /> : null}
      {visibleProps.shouldLoadScarecrow ? <Scarecrow position={[-12, 0, -28]} /> : null}
      {visibleProps.shouldLoadHayA ? <HayBaleStack position={[18, 0, -30]} /> : null}
      {visibleProps.shouldLoadHayB ? <HayBaleStack position={[34, 0, -24]} /> : null}
      {visibleProps.shouldLoadVegA ? <VegetablePatch position={[-40, 0, -24]} size={[7.6, 4.6]} /> : null}
      {visibleProps.shouldLoadVegB ? <VegetablePatch position={[8, 0, -32]} size={[6.4, 4]} /> : null}

      {visibleDecorations.huts.map((hut) =>
        hut.visible ? <AnimalHut key={`hut-${hut.label}`} position={hut.position} label={hut.label} color={hut.color} /> : null,
      )}

      {visibleDecorations.huts.map((hut, index) =>
        hut.visible ? (
          <RigidBody key={`hut-collider-${index}`} type="fixed" colliders="cuboid" position={[hut.position[0], 1.16, hut.position[2]]}>
            <mesh visible={false}>
              <boxGeometry args={[4.35, 2.35, 3.55]} />
              <meshBasicMaterial transparent opacity={0} />
            </mesh>
          </RigidBody>
        ) : null,
      )}

      {visibleDecorations.animals.map((animal, index) =>
        animal.visible ? (
          <FarmAnimal
            key={`${animal.type}-${index}`}
            type={animal.type}
            position={animal.position}
            roamRadius={animal.roamRadius}
            avoidZones={ANIMAL_HOUSE_AVOID_ZONES}
          />
        ) : null,
      )}

      <Text
        position={[0, 7.2, -6.4]}
        fontSize={0.8}
        color="#f8fafc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor="#1f2937"
      >
        PROJECT FARM WORLD
      </Text>

      <Text
        position={[0, 6.3, -6.4]}
        fontSize={0.28}
        color="#dcfce7"
        anchorX="center"
        anchorY="middle"
        maxWidth={17}
      >
        Languages are fields. Projects are plants. More commits grow taller crops.
      </Text>

      {(isLoading || error) && (
        <Html position={[0, 4.8, -2]} center>
          <div className="rounded-2xl border border-white/30 bg-[#0f172a]/86 px-4 py-3 text-center text-white shadow-2xl backdrop-blur-sm">
            {isLoading ? (
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#93c5fd]">Loading GitHub projects...</p>
            ) : null}
            {error ? <p className="mt-1 text-xs text-[#fecaca]">{error}</p> : null}
          </div>
        </Html>
      )}

      <ambientLight intensity={0.48} color="#fef3c7" />
      <directionalLight
        position={[58, 72, 30]}
        intensity={1.65}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-far={240}
        shadow-bias={-0.00018}
      />
      <hemisphereLight intensity={0.34} color="#93c5fd" groundColor="#65a30d" />
    </>
  );
}