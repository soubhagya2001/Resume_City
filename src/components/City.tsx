import { Suspense, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Sky, Stars, Text } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { FluffyGrass } from './FluffyGrass';
import { resumeData, type ResumeSectionId } from '../data/resumeData';
import {
  CITY_BOUNDARY,
  ROAD_CURVE_RADIUS,
  ROAD_HALF_SPAN,
  ROAD_LENGTH,
  ROAD_POSITIONS,
} from './city/constants';
import {
  Bench,
  Cow,
  Building,
  Crosswalk,
  CurvedRoad,
  DirectionSignboard,
  Dog,
  Duck,
  Fence,
  FenceWall,
  Hydrant,
  IntersectionPatch,
  Mailbox,
  ParkingLot,
  Person,
  Road,
  RoundTree,
  SeatedPerson,
  Shop,
  Sidewalk,
  Streetlight,
  TalkingGroup,
  TrafficLight,
  TrashCan,
  Tree,
} from './city/CitySceneParts';

export type EnvironmentMode = 'auto' | 'day' | 'evening' | 'night';

interface CityProps {
  environmentMode?: EnvironmentMode;
  onEnterProjectFarm?: () => void;
}

const EDUCATION_GUIDE_POSITION: [number, number, number] = [13.4, 0, 17.02];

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
      Array.from({ length: 20 }).map((_, i) => ({
        x: Math.cos((i / 20) * Math.PI * 2) * 90,
        z: Math.sin((i / 20) * Math.PI * 2) * 90,
        h: 25 + Math.random() * 20,
        r: 15 + Math.random() * 10,
      })),
    [],
  );

  const scatteredTrees = useMemo(() => {
    const list: { x: number; z: number; s: number; round: boolean }[] = [];
    let attempts = 0;

    const southDistrictSign = { x: -4, z: 30 };
    const movedTree = { x: -4, z: 42, s: 1.05, round: false };

    // Keep one tree for the open land in front of SOUTH DISTRICT and avoid trees crowding the sign.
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

      const overlaps = list.some((t) => Math.pow(x - t.x, 2) + Math.pow(z - t.z, 2) < 9);

      if (!onRoad && !nearBuilding && !nearSouthDistrictSign && !overlaps) {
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
          <boxGeometry args={[200, 1, 200]} />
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
      <ProjectFarmBillboard position={[16, 0, 14]} rotation={-Math.PI / 4} onTeleport={onEnterProjectFarm} />
      <Shop position={[-34, 0, 10]} color="#f87171" label="CAFE" />
      <ParkingLot position={[-25, 0, 10]} rotation={Math.PI / 2} />
      <Shop position={[34, 0, -10]} color="#fbbf24" label="BAKERY" />
      <ParkingLot position={[25, 0, -10]} rotation={Math.PI / 2} />
      <Shop position={[-10, 0, 34]} color="#38bdf8" label="DINER" />
      <ParkingLot position={[-10, 0, 25]} />
      <Building position={[10, 0, -34]} width={5} height={7} depth={5} color="#f472b6" label="TOYS" design={2} />
      <ParkingLot position={[10, 0, -25]} />

      {/* Wayfinding boards around the center: west board is near TECH HQ lane, east board near HOME lane. */}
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

      {/* Streetlights ring every major junction and outer curved connectors. */}
      {[
        { position: [-24, 0, -32] as [number, number, number], rotation: 0 },
        { position: [24, 0, -32] as [number, number, number], rotation: Math.PI },
        { position: [-24, 0, 32] as [number, number, number], rotation: 0 },
        { position: [24, 0, 32] as [number, number, number], rotation: Math.PI },
        { position: [-32, 0, -24] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [-32, 0, 24] as [number, number, number], rotation: Math.PI / 2 },
        { position: [32, 0, -24] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [32, 0, 24] as [number, number, number], rotation: Math.PI / 2 },
        { position: [-24, 0, -8] as [number, number, number], rotation: 0 },
        { position: [24, 0, -8] as [number, number, number], rotation: Math.PI },
        { position: [-24, 0, 8] as [number, number, number], rotation: 0 },
        { position: [24, 0, 8] as [number, number, number], rotation: Math.PI },
        { position: [-8, 0, -24] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [8, 0, -24] as [number, number, number], rotation: -Math.PI / 2 },
        { position: [-8, 0, 24] as [number, number, number], rotation: Math.PI / 2 },
        { position: [8, 0, 24] as [number, number, number], rotation: Math.PI / 2 },
      ].map((sl, i) => (
        <Streetlight key={`streetlight-${i}`} position={sl.position} rotation={sl.rotation} nightFactorRef={nightFactorRef} />
      ))}

      {/* Street furniture cluster near homes/shops and beside central signboards. */}
      <Bench position={[-13.2, 0, -2.8]} rotation={0} />
      <Bench position={[13.4, 0, 17]} rotation={0} />
      <SeatedPerson position={EDUCATION_GUIDE_POSITION} rotation={0} color="#0ea5e9" />
      <Bench position={[-28, 0, 10]} rotation={Math.PI / 2} />
      <Bench position={[28, 0, -10]} rotation={-Math.PI / 2} />
      <Hydrant position={[-16, 0, -8]} />
      <Hydrant position={[16, 0, 8]} />
      <Mailbox position={[-25, 0, -5]} />
      <Mailbox position={[25, 0, 5]} />

      <TrashCan position={[-23, 0, -17]} />
      <TrashCan position={[-3, 0, -17]} />
      <TrashCan position={[15, 0, -11]} />
      <TrashCan position={[-23, 0, 17]} rotation={Math.PI / 3} />
      <TrashCan position={[-3, 0, 17]} />
      <TrashCan position={[17, 0, 17]} rotation={-Math.PI / 4} />
      <TrashCan position={[-36, 0, -4]} />
      <TrashCan position={[36, 0, 4]} />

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

      {/* South-west corner park landmark with fountain, benches, ducks, and fences. */}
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

        <Bench position={[6, 0, 0]} rotation={-Math.PI / 2} />
        <Bench position={[-6, 0, 0]} rotation={Math.PI / 2} />
        <Bench position={[0, 0, 6]} rotation={0} />
        <Fence start={[-12, 0, 8]} end={[-8, 0, 12]} />
        <Fence start={[8, 0, 12]} end={[12, 0, 8]} />
        <TalkingGroup position={[8, 0, -7]} />

        <Duck startPos={[-1, 0.8, 0]} minZ={-2.2} maxZ={2.2} />
        <Duck startPos={[1.5, 0.8, 1]} minZ={-2.2} maxZ={2.2} />
        <Duck startPos={[0, 0.8, -1.5]} minZ={-2.2} maxZ={2.2} />
      </group>

      {/* Animal roaming zones: dogs near roads, cows in wide outer grass fields. */}
      <Dog startPos={[-15, 0, -4]} minX={-18} maxX={-11} />
      <Dog startPos={[15, 0, 16]} minX={12} maxX={18} />
      <Dog startPos={[-6, 0, 30]} minX={-15} maxX={-5} />

      <Cow startPos={[40, 0, 34]} roamRadius={2.8} />
      <Cow startPos={[46, 0, 27]} roamRadius={2.3} />
      <Cow startPos={[34, 0, 40]} roamRadius={2.5} />
      <Cow startPos={[-44, 0, 36]} roamRadius={2.2} />

      {/* Pedestrians are concentrated near block entries and around the park edges. */}
      <Person position={[32, 0, -6]} rotation={-Math.PI / 4} color="#34d399" chatting />
      <Person position={[31, 0, -5]} rotation={(3 * Math.PI) / 4} color="#60a5fa" chatting />
      <Person position={[-12, 0, 30]} rotation={Math.PI / 2} color="#f472b6" />
      <Person position={[-34, 0, -30]} rotation={Math.PI} color="#fbbf24" chatting />
      <Person position={[-36, 0, -38]} rotation={Math.PI / 4} color="#e0f2fe" />
      <Person position={[-11, 0, -4.5]} rotation={Math.PI / 6} color="#818cf8" />

      {/* Scatter trees avoid roads/signboards and leave the south district sign area open. */}
      {scatteredTrees.map((t, i) =>
        t.round ? (
          <RoundTree key={`st-${i}`} position={[t.x, 0, t.z]} scale={t.s} />
        ) : (
          <Tree key={`st-${i}`} position={[t.x, 0, t.z]} scale={t.s} />
        ),
      )}

      {/* Perimeter walls define the playable city boundary. */}
      <FenceWall position={[0, 0, -CITY_BOUNDARY]} rotY={0} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[0, 0, CITY_BOUNDARY]} rotY={0} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[-CITY_BOUNDARY, 0, 0]} rotY={Math.PI / 2} length={CITY_BOUNDARY * 2 + 2} />
      <FenceWall position={[CITY_BOUNDARY, 0, 0]} rotY={Math.PI / 2} length={CITY_BOUNDARY * 2 + 2} />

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

function ProjectFarmBillboard({
  position,
  rotation = 0,
  onTeleport,
}: {
  position: [number, number, number];
  rotation?: number;
  onTeleport?: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.14, 3.2, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.35} roughness={0.55} />
      </mesh>

      <group
        position={[0, 3.4, 0]}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={(event) => {
          event.stopPropagation();
          onTeleport?.();
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[4.8, 2.2, 0.2]} />
          <meshStandardMaterial color={hovered ? '#0ea5e9' : '#1e3a8a'} roughness={0.5} metalness={0.1} />
        </mesh>

        <mesh position={[0, 0, 0.12]}>
          <planeGeometry args={[4.5, 1.9]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        <Text position={[0, 0.35, 0.13]} fontSize={0.34} color="#f8fafc" anchorX="center" anchorY="middle">
          PROJECT FARM
        </Text>
        <Text position={[0, -0.35, 0.13]} fontSize={0.2} color="#bae6fd" anchorX="center" anchorY="middle" maxWidth={4.2}>
          Click to teleport and explore GitHub projects
        </Text>
      </group>
    </group>
  );
}
