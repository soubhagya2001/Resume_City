import { Html, Sky, Stars, Text } from '@react-three/drei';
import { useMemo, useState, useEffect, Suspense } from 'react';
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
  useFarmTextures,
} from './FarmSceneParts';
import type { GithubProjectInfo, LanguageFieldData } from './types';

const FARM_HALF_SIZE = 52;
const FIELD_SPACING = 12;
const FIELD_SIZE = 11.4;
const CHUNK_SIZE = 24;
const CHUNK_RADIUS = 1;
const FIELD_RENDER_RADIUS = CHUNK_RADIUS;
const WATER_SOURCE: [number, number, number] = [36, 0.02, 28];
const ANIMAL_HUTS = [
  // Keep the hen house away from the crop fields and bridge opening.
  { position: [-26, 0, -24] as [number, number, number], label: 'HEN HOUSE', color: '#fde68a' },
  { position: [-39, 0, -24] as [number, number, number], label: 'PIG HOUSE', color: '#f9a8d4' },
  { position: [-14, 0, -24] as [number, number, number], label: 'COW BARN', color: '#bfdbfe' },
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
  worldOffsetX = 0,
  embedded = false,
}: {
  githubUsername: string;
  onReturnToCity: () => void;
  worldOffsetX?: number;
  embedded?: boolean;
}) {
  const playerChunkX = useGameStore((state) => getChunkCoord(state.playerPosition[0] - worldOffsetX));
  const playerChunkZ = useGameStore((state) => getChunkCoord(state.playerPosition[2]));
  const initialCachedProjects = getCachedGithubProjects(githubUsername);
  const [projects, setProjects] = useState<GithubProjectInfo[]>(initialCachedProjects ?? []);
  const [isLoading, setIsLoading] = useState(initialCachedProjects === null);
  const [error, setError] = useState<string | null>(null);
  const farmTextures = useFarmTextures();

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
      const z = row * FIELD_SPACING;

      return {
        ...field,
        position: [x, 0.02, z] as [number, number, number],
      };
    });
  }, [languageFields]);

  const cropFieldBoundary = useMemo(() => {
    if (fieldLayouts.length === 0) {
      return {
        position: [0, 0, 12] as [number, number, number],
        size: 24,
      };
    }

    const fieldPadding = FIELD_SIZE / 2 + 1.6;
    const minX = fieldLayouts.reduce((currentMin, field) => Math.min(currentMin, field.position[0] - fieldPadding), Infinity);
    const maxX = fieldLayouts.reduce((currentMax, field) => Math.max(currentMax, field.position[0] + fieldPadding), -Infinity);
    const minZ = fieldLayouts.reduce((currentMin, field) => Math.min(currentMin, field.position[2] - fieldPadding), Infinity);
    const maxZ = fieldLayouts.reduce((currentMax, field) => Math.max(currentMax, field.position[2] + fieldPadding), -Infinity);

    return {
      position: [((minX + maxX) / 2), 0, ((minZ + maxZ) / 2)] as [number, number, number],
      size: Math.ceil(Math.max(maxX - minX, maxZ - minZ) + 8),
    };
  }, [fieldLayouts]);

  const boundaryHalfSize = FARM_HALF_SIZE;

  const boundarySize = boundaryHalfSize * 2;
  const groundSize = Math.max(128, boundarySize + 16);
  const farmEntrancePosition: [number, number, number] = [-boundaryHalfSize, 0, 0];
  const farmYardPosition: [number, number, number] = [-boundaryHalfSize + 18, 0, 0];
  const farmMountains = useMemo(
    () =>
      Array.from({ length: 20 })
        .map((_, index) => {
          const angle = (index / 20) * Math.PI * 2;
          const radialJitter = index % 2 === 0 ? 6 : -4;
          const radius = FARM_HALF_SIZE + 30 + radialJitter;
          return {
            x: Math.cos(angle) * radius,
            z: Math.sin(angle) * radius,
            h: 16 + Math.random() * 10,
            r: 12 + Math.random() * 6,
          };
        })
        .filter((mountain) => !(mountain.x < -14 && Math.abs(mountain.z) < 48)),
    [],
  );

  const playerChunk = useMemo(
    () => ({
      x: playerChunkX,
      z: playerChunkZ,
    }),
    [playerChunkX, playerChunkZ],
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
    () => chunkedFieldLayouts.filter((field) => isChunkNearPlayer(field.position, playerChunk, FIELD_RENDER_RADIUS)),
    [chunkedFieldLayouts, playerChunk],
  );

  const visibleFieldPositions = useMemo(
    () => visibleFieldLayouts.map((field) => field.position),
    [visibleFieldLayouts],
  );

  const visibleDecorations = useMemo(
    () => ({
      windmill: isChunkNearPlayer([-30, 0, 18], playerChunk),
      scarecrow: isChunkNearPlayer([-16, 0, -20], playerChunk),
      hayBaleA: isChunkNearPlayer([-20, 0, -22], playerChunk),
      hayBaleB: isChunkNearPlayer([-18, 0, -18], playerChunk),
      vegetableA: isChunkNearPlayer([-28, 0, -18], playerChunk),
      vegetableB: isChunkNearPlayer([-12, 0, -24], playerChunk),
      waterFacility: isChunkNearPlayer(WATER_SOURCE, playerChunk),
      huts: ANIMAL_HUTS.map((hut) => ({ ...hut, visible: isChunkNearPlayer(hut.position, playerChunk) })),
      animals: [
        { type: 'hen' as const, position: [-27.5, 0, -20.5] as [number, number, number], roamRadius: 1.2 },
        { type: 'hen' as const, position: [-24.5, 0, -19.6] as [number, number, number], roamRadius: 1.0 },
        { type: 'pig' as const, position: [-39.4, 0, -20.2] as [number, number, number], roamRadius: 1.3 },
        { type: 'pig' as const, position: [-36.8, 0, -19.1] as [number, number, number], roamRadius: 1.0 },
        { type: 'cow' as const, position: [-15.1, 0, -20.4] as [number, number, number], roamRadius: 1.4 },
        { type: 'cow' as const, position: [-12.8, 0, -19.2] as [number, number, number], roamRadius: 1.05 },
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

  return (
    <>
      {!embedded ? (
        <>
          <Sky distance={450000} sunPosition={[55, 30, -30]} inclination={0.22} azimuth={0.18} rayleigh={0.46} turbidity={0.55} />
          <Stars radius={130} depth={48} count={500} factor={2.6} saturation={0} fade speed={0.55} />
        </>
      ) : null}

      <Suspense fallback={null}>
        <group position={[worldOffsetX, 0, 0]} frustumCulled={false}>
          <RigidBody type="fixed" colliders="cuboid" position={[0, -0.56, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[groundSize, 1.12, groundSize]} />
              <meshStandardMaterial color="#4a7c3f" roughness={1} />
            </mesh>
          </RigidBody>

          <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[groundSize - 2.5, groundSize - 2.5]} />
            <meshStandardMaterial color="#4a7c3f" roughness={0.96} />
          </mesh>

          {/* <FarmHouseGate position={farmEntrancePosition} onReturn={onReturnToCity} /> */}
          <FarmHouseGate position={[-45,-0.09,22.93]} rotationY={Math.PI / 2} onReturn={onReturnToCity} /> 
          <FarmBoundary size={boundarySize} openingWidth={6} hideWest />

          <group position={farmYardPosition} frustumCulled={false}>
            <VegetablePatch position={[-9, 0, -9]} size={[8.2, 4.8]} />
            <VegetablePatch position={[-9, 0, 9]} size={[8.2, 4.8]} />
            <HayBaleStack position={[-1, 0, -2]} />
            <Scarecrow position={[-5, 0, 2]} />
            <Windmill position={[-15, 0, -18]} />
            {/* Small house near the crop area is hidden to keep the field clearer and reduce scene clutter. */}
            {/* <AnimalHut position={[16, 0, -1]} rotationY={-Math.PI / 2} label="HEN HOUSE" color="#fde68a" /> */}
            <FarmAnimal type="hen" position={[9, 0, -8]} roamRadius={2.1} avoidZones={ANIMAL_HOUSE_AVOID_ZONES} />
            <FarmAnimal type="pig" position={[18, 0, 7]} roamRadius={2.3} avoidZones={ANIMAL_HOUSE_AVOID_ZONES} />
            <FarmAnimal type="cow" position={[3, 0, 13]} roamRadius={2.5} avoidZones={ANIMAL_HOUSE_AVOID_ZONES} />
          </group>

          {[
            { position: [0, 1.8, -boundaryHalfSize] as [number, number, number], size: [boundarySize, 3.6, 1.15] as [number, number, number] },
            { position: [0, 1.8, boundaryHalfSize] as [number, number, number], size: [boundarySize, 3.6, 1.15] as [number, number, number] },
            { position: [boundaryHalfSize, 1.8, 0] as [number, number, number], size: [1.15, 3.6, boundarySize] as [number, number, number] },
            { position: [-boundaryHalfSize, 1.8, -(boundaryHalfSize + 4) / 2] as [number, number, number], size: [1.15, 3.6, boundaryHalfSize - 2] as [number, number, number] },
            { position: [-boundaryHalfSize, 1.8, (boundaryHalfSize + 4) / 2] as [number, number, number], size: [1.15, 3.6, boundaryHalfSize - 2] as [number, number, number] },
          ].map((wall, index) => (
            <RigidBody key={`farm-boundary-wall-${index}`} type="fixed" colliders="cuboid" position={wall.position}>
              <mesh visible={false}>
                <boxGeometry args={wall.size} />
                <meshBasicMaterial transparent opacity={0} />
              </mesh>
            </RigidBody>
          ))}

          {visibleChunks.map((chunk) => (
            <group key={`farm-chunk-${chunk.chunkKey}`} frustumCulled={false}>
              {chunk.fields.map((field) => (
                <LanguageField
                  key={`field-${field.language}`}
                  position={field.position}
                  language={field.language}
                  projects={field.projects}
                  minCommit={minCommit}
                  maxCommit={maxCommit}
                  farmHousePosition={farmEntrancePosition}
                />
              ))}
            </group>
          ))}

          <FarmIrrigationNetwork source={WATER_SOURCE} targets={visibleFieldPositions} />

          {visibleProps.shouldLoadWaterFacility ? <WaterFacility position={WATER_SOURCE} /> : null}

          {visibleProps.shouldLoadWindmill ? <Windmill position={[15, 0, -15]} /> : null}
          {visibleProps.shouldLoadScarecrow ? <Scarecrow position={[-10, 0, -22]} /> : null}
          {visibleProps.shouldLoadHayA ? <HayBaleStack position={[18, 0, -30]} /> : null}
          {visibleProps.shouldLoadHayB ? <HayBaleStack position={[34, 0, -24]} /> : null}
          {visibleProps.shouldLoadVegA ? <VegetablePatch position={[-30, 0, -18]} size={[7.2, 4.2]} /> : null}
          {visibleProps.shouldLoadVegB ? <VegetablePatch position={[8, 0, -22]} size={[6.2, 4]} /> : null}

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

          {farmMountains.map((mountain, index) => (
            <mesh key={`farm-mountain-${index}`} position={[mountain.x, mountain.h / 2 - 10, mountain.z]} receiveShadow>
              <coneGeometry args={[mountain.r, mountain.h, 6]} />
              <meshStandardMaterial color={index % 2 === 0 ? '#6ee7b7' : '#86efac'} flatShading roughness={0.8} />
            </mesh>
          ))}
        </group>
      </Suspense>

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

      {!embedded ? (
        <>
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
      ) : null}
    </>
  );
}