import { useMemo, Suspense } from 'react';
import { Sky, Stars, Float, Text } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { FluffyGrass } from './FluffyGrass';

/* ─── CONSTANTS ─── */
const CITY_BOUNDARY = 56;
const ROAD_WIDTH = 7;
const ROAD_LENGTH = 90; // from -45 to 45
const ROAD_POSITIONS = [-20, 0, 20]; // x or z positions for the 3×3 grid

/* ─── BUILDING ─── Stylized with windows, doors, roofs ─── */
function Building({ position, width, height, depth, color, label }: {
  position: [number, number, number]; width: number; height: number; depth: number; color: string; label?: string;
}) {
  const isTall = height > 10;
  const roofColor = isTall ? '#1e293b' : '#7f1d1d';
  const windowRows = Math.floor(height / 2.8);
  const windowCols = Math.max(1, Math.floor(width / 1.8));

  // Memoize window light states so they don't flicker
  const windowStates = useMemo(() => ({
    front: Array.from({ length: windowRows * windowCols }, () => Math.random() > 0.3),
    back: Array.from({ length: windowRows * windowCols }, () => Math.random() > 0.4),
  }), [windowRows, windowCols]);

  return (
    <RigidBody type="fixed" position={position} colliders="cuboid">
      <group>
        {/* Main Structure */}
        <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, height, depth]} />
          <meshStandardMaterial color={color} roughness={0.65} />
        </mesh>

        {/* Windows — front face */}
        {Array.from({ length: windowRows }).map((_, floor) =>
          Array.from({ length: windowCols }).map((_, col) => {
            const idx = floor * windowCols + col;
            const lightOn = windowStates.front[idx];
            return (
              <mesh
                key={`wf-${floor}-${col}`}
                position={[
                  col * 1.6 - (windowCols * 1.6) / 2 + 0.8,
                  floor * 2.8 + 2,
                  depth / 2 + 0.06,
                ]}
              >
                <boxGeometry args={[0.7, 1.0, 0.08]} />
                <meshStandardMaterial
                  color={lightOn ? '#fbbf24' : '#334155'}
                  emissive={lightOn ? '#fbbf24' : '#000000'}
                  emissiveIntensity={lightOn ? 0.5 : 0}
                  roughness={0.3}
                  metalness={0.6}
                />
              </mesh>
            );
          })
        )}

        {/* Windows — back face */}
        {Array.from({ length: windowRows }).map((_, floor) =>
          Array.from({ length: windowCols }).map((_, col) => {
            const idx = floor * windowCols + col;
            const lightOn = windowStates.back[idx];
            return (
              <mesh
                key={`wb-${floor}-${col}`}
                position={[
                  col * 1.6 - (windowCols * 1.6) / 2 + 0.8,
                  floor * 2.8 + 2,
                  -depth / 2 - 0.06,
                ]}
              >
                <boxGeometry args={[0.7, 1.0, 0.08]} />
                <meshStandardMaterial
                  color={lightOn ? '#fbbf24' : '#334155'}
                  emissive={lightOn ? '#fde68a' : '#000000'}
                  emissiveIntensity={lightOn ? 0.4 : 0}
                  roughness={0.3}
                />
              </mesh>
            );
          })
        )}

        {/* Door */}
        <mesh position={[0, 1.2, depth / 2 + 0.07]}>
          <boxGeometry args={[1.4, 2.4, 0.1]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </mesh>
        {/* Door handle */}
        <mesh position={[0.4, 1.1, depth / 2 + 0.14]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.1} />
        </mesh>

        {/* Roof */}
        {isTall ? (
          <group position={[0, height + 0.25, 0]}>
            <mesh castShadow>
              <boxGeometry args={[width + 0.5, 0.5, depth + 0.5]} />
              <meshStandardMaterial color={roofColor} roughness={0.8} />
            </mesh>
            {/* AC unit */}
            <mesh position={[width / 4, 0.6, 0]} castShadow>
              <boxGeometry args={[1.2, 0.8, 0.8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.5} />
            </mesh>
          </group>
        ) : (
          /* Pyramid roof — rotated 45° so faces align with building walls */
          <mesh
            position={[0, height + 1.0, 0]}
            rotation={[0, Math.PI / 4, 0]}
            castShadow
          >
            <coneGeometry args={[Math.max(width, depth) / 1.4, 2.2, 4]} />
            <meshStandardMaterial color={roofColor} roughness={0.9} flatShading />
          </mesh>
        )}

        {/* Awning for short buildings */}
        {!isTall && (
          <mesh position={[0, 2.6, depth / 2 + 0.6]} castShadow>
            <boxGeometry args={[width * 0.9, 0.1, 1.2]} />
            <meshStandardMaterial color="#dc2626" roughness={0.7} />
          </mesh>
        )}

        {/* Sign label */}
        {label && (
          <Text
            position={[0, isTall ? height - 1 : 3.6, depth / 2 + 0.15]}
            fontSize={0.5}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.03}
            outlineColor="#000000"
            font={undefined}
          >
            {label}
          </Text>
        )}
      </group>
    </RigidBody>
  );
}

/* ─── SHOP ─── */
function Shop({ position, color, label }: {
  position: [number, number, number]; color: string; label: string;
}) {
  return (
    <Building position={position} width={5} height={5} depth={5} color={color} label={label} />
  );
}

/* ─── STREETLIGHT ─── */
function Streetlight({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 3, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 6, 8]} />
        <meshStandardMaterial color="#4b5563" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0.6, 5.8, 0]} rotation={[0, 0, Math.PI / 6]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 1.4, 6]} />
        <meshStandardMaterial color="#4b5563" metalness={0.8} />
      </mesh>
      <mesh position={[1.0, 5.9, 0]}>
        <sphereGeometry args={[0.2, 8, 8]} />
        <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={1.5} />
      </mesh>
      <pointLight position={[1.0, 5.6, 0]} color="#fef08a" intensity={8} distance={15} decay={2} />
    </group>
  );
}

/* ─── BENCH ─── */
function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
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
      {[-0.7, 0.7].map(x => (
        <mesh key={x} position={[x, 0.22, 0]} castShadow>
          <boxGeometry args={[0.06, 0.44, 0.5]} />
          <meshStandardMaterial color="#1c1917" />
        </mesh>
      ))}
    </group>
  );
}

/* ─── TREE ─── */
function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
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

/* ─── ROUND TREE ─── */
function RoundTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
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

/* ─── FENCE SEGMENT ─── */
function Fence({ start, end }: { start: [number, number, number]; end: [number, number, number] }) {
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

/* ─── CROSSWALK ─── */
function Crosswalk({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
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

/* ─── SIDEWALK ─── */
function Sidewalk({ position, width, depth }: { position: [number, number, number]; width: number; depth: number }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial color="#d1d5db" roughness={0.95} />
    </mesh>
  );
}

/* ─── HYDRANT ─── */
function Hydrant({ position }: { position: [number, number, number] }) {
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

/* ─── MAILBOX ─── */
function Mailbox({ position }: { position: [number, number, number] }) {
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

/* ─── ROAD with lane markings ─── */
function Road({ position, width, length, rotation = 0 }: {
  position: [number, number, number]; width: number; length: number; rotation?: number;
}) {
  const dashCount = Math.floor(length / 4);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#374151" roughness={0.95} />
      </mesh>
      {Array.from({ length: dashCount }).map((_, i) => (
        <mesh
          key={`dash-${i}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.005, i * 4 - length / 2 + 2]}
        >
          <planeGeometry args={[0.15, 1.5]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      ))}
      {[-1, 1].map(side => (
        <mesh
          key={`edge-${side}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (width / 2 - 0.3), 0.005, 0]}
        >
          <planeGeometry args={[0.1, length]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
      ))}
    </group>
  );
}

/* ─── CURVED ROAD ─── Semicircle connecting two parallel roads ─── */
function CurvedRoad({ center, radius, startAngle, endAngle, width = ROAD_WIDTH, segments = 14 }: {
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
          {/* Asphalt */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[width, s.len * 1.12]} />
            <meshStandardMaterial color="#374151" roughness={0.95} />
          </mesh>
          {/* Edge lines */}
          {[-1, 1].map(side => (
            <mesh
              key={side}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[side * (width / 2 - 0.3), 0.005, 0]}
            >
              <planeGeometry args={[0.1, s.len * 1.12]} />
              <meshStandardMaterial color="#e5e7eb" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ─── BOUNDARY WALL (invisible physics + visible barrier) ─── */
function BoundaryWall({ position, width, depth }: {
  position: [number, number, number]; width: number; depth: number;
}) {
  return (
    <RigidBody type="fixed" position={position} colliders="cuboid">
      {/* Tall invisible wall for physics */}
      <mesh position={[0, 10, 0]}>
        <boxGeometry args={[width, 20, depth]} />
        <meshStandardMaterial transparent opacity={0} />
      </mesh>
      {/* Visible concrete barrier at base */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[width, 0.8, depth]} />
        <meshStandardMaterial color="#6b7280" roughness={0.9} />
      </mesh>
      {/* Metal railing */}
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[width, 0.06, depth]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.2} />
      </mesh>
    </RigidBody>
  );
}

/* ══════════════════════════════════════════════════════════════════
   ═══                    MAIN CITY                            ═══
   ══════════════════════════════════════════════════════════════════ */

export function City() {
  const mountains = useMemo(() =>
    Array.from({ length: 20 }).map((_, i) => ({
      x: Math.cos((i / 20) * Math.PI * 2) * 90,
      z: Math.sin((i / 20) * Math.PI * 2) * 90,
      h: 25 + Math.random() * 20,
      r: 15 + Math.random() * 10,
    })), []);

  const scatteredTrees = useMemo(() =>
    Array.from({ length: 30 }).map(() => ({
      x: (Math.random() - 0.5) * 100,
      z: (Math.random() - 0.5) * 100,
      s: 0.7 + Math.random() * 0.6,
      round: Math.random() > 0.5,
    })).filter(t => {
      // Avoid roads and buildings
      const onRoad = ROAD_POSITIONS.some(r => Math.abs(t.x - r) < 5 || Math.abs(t.z - r) < 5);
      const nearBuilding = [
        [-10, -10], [10, -10], [10, 10], [-10, 10],
        [-34, 10], [34, -10], [-10, -34], [10, 34],
        [-34, -10], [34, 10], [-10, 34], [10, -34],
      ].some(([bx, bz]) => Math.abs(t.x - bx) < 6 && Math.abs(t.z - bz) < 6);
      return !onRoad && !nearBuilding;
    }), []);

  return (
    <>
      {/* ─── SKY ─── */}
      <Sky distance={450000} sunPosition={[50, 25, 50]} inclination={0.2} azimuth={0.25} rayleigh={0.5} turbidity={0.4} />
      <Stars radius={100} depth={50} count={1500} factor={4} saturation={0} fade speed={1} />

      {/* ─── GROUND ─── */}
      <RigidBody type="fixed" colliders="cuboid" position={[0, -0.5, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[200, 1, 200]} />
          <meshStandardMaterial color="#4a7c3f" roughness={1} />
        </mesh>
      </RigidBody>

      {/* ═══════════════════════════════════════════════════════════
          ═══             STRAIGHT ROADS (90 long)               ═══
          ═══════════════════════════════════════════════════════════ */}

      {/* Vertical roads */}
      {ROAD_POSITIONS.map(x => (
        <Road key={`rv-${x}`} position={[x, 0.03, 0]} width={ROAD_WIDTH} length={ROAD_LENGTH} />
      ))}

      {/* Horizontal roads */}
      {ROAD_POSITIONS.map(z => (
        <Road key={`rh-${z}`} position={[0, 0.03, z]} width={ROAD_WIDTH} length={ROAD_LENGTH} rotation={Math.PI / 2} />
      ))}

      {/* ═══════════════════════════════════════════════════════════
          ═══       CURVED ROAD CONNECTIONS AT BORDERS           ═══
          ═══════════════════════════════════════════════════════════ */}

      {/* North edge (z = -45): semicircles curving north */}
      <CurvedRoad center={[-10, 0.03, -45]} radius={10} startAngle={Math.PI} endAngle={2 * Math.PI} />
      <CurvedRoad center={[10, 0.03, -45]} radius={10} startAngle={Math.PI} endAngle={2 * Math.PI} />

      {/* South edge (z = 45): semicircles curving south */}
      <CurvedRoad center={[-10, 0.03, 45]} radius={10} startAngle={0} endAngle={Math.PI} />
      <CurvedRoad center={[10, 0.03, 45]} radius={10} startAngle={0} endAngle={Math.PI} />

      {/* West edge (x = -45): semicircles curving west */}
      <CurvedRoad center={[-45, 0.03, -10]} radius={10} startAngle={3 * Math.PI / 2} endAngle={Math.PI / 2} />
      <CurvedRoad center={[-45, 0.03, 10]} radius={10} startAngle={3 * Math.PI / 2} endAngle={Math.PI / 2} />

      {/* East edge (x = 45): semicircles curving east */}
      <CurvedRoad center={[45, 0.03, -10]} radius={10} startAngle={-Math.PI / 2} endAngle={Math.PI / 2} />
      <CurvedRoad center={[45, 0.03, 10]} radius={10} startAngle={-Math.PI / 2} endAngle={Math.PI / 2} />

      {/* ═══════════════════════════════════════════════════════════
          ═══                  CROSSWALKS                        ═══
          ═══════════════════════════════════════════════════════════ */}
      {ROAD_POSITIONS.map(x =>
        ROAD_POSITIONS.map(z => (
          <Crosswalk key={`cw-${x}-${z}`} position={[x, 0.04, z]} />
        ))
      )}

      {/* ═══════════════════════════════════════════════════════════
          ═══                  SIDEWALKS                         ═══
          ═══════════════════════════════════════════════════════════ */}
      {ROAD_POSITIONS.map(x => (
        <group key={`sw-v-${x}`}>
          <Sidewalk position={[x + 4.2, 0.04, 0]} width={1.4} depth={ROAD_LENGTH} />
          <Sidewalk position={[x - 4.2, 0.04, 0]} width={1.4} depth={ROAD_LENGTH} />
        </group>
      ))}

      {/* ═══════════════════════════════════════════════════════════
          ═══       BUILDINGS — positioned WITHIN blocks         ═══
          ═══════════════════════════════════════════════════════════ */}

      {/* Downtown tall buildings — one per inner block */}
      <Building position={[-10, 0, -10]} width={7} height={18} depth={7} color="#94a3b8" label="TECH HQ" />
      <Building position={[10, 0, -10]}  width={6} height={14} depth={6} color="#7dd3fc" label="SKYLINE" />
      <Building position={[10, 0, 10]}   width={8} height={22} depth={8} color="#fcd34d" label="TOWER" />
      <Building position={[-10, 0, 10]}  width={7} height={16} depth={7} color="#c4b5fd" label="PLAZA" />

      {/* Shops — in outer blocks, safely away from roads */}
      <Shop position={[-34, 0, 10]}  color="#f87171" label="CAFÉ" />
      <Shop position={[-34, 0, -10]} color="#60a5fa" label="BOOKS" />
      <Shop position={[34, 0, 10]}   color="#34d399" label="MARKET" />
      <Shop position={[34, 0, -10]}  color="#fbbf24" label="BAKERY" />
      <Shop position={[-10, 0, -34]} color="#a78bfa" label="MUSIC" />
      <Shop position={[10, 0, -34]}  color="#f472b6" label="TOYS" />
      <Shop position={[-10, 0, 34]}  color="#38bdf8" label="DINER" />
      <Shop position={[10, 0, 34]}   color="#fb923c" label="PIZZA" />

      {/* ═══════════════════════════════════════════════════════════
          ═══                 STREETLIGHTS                       ═══
          ═══════════════════════════════════════════════════════════ */}
      {ROAD_POSITIONS.map(x =>
        [-40, -25, -10, 10, 25, 40].map(z => (
          <Streetlight key={`sl-${x}-${z}`} position={[x + 4, 0, z]} />
        ))
      )}

      {/* ═══════════════════════════════════════════════════════════
          ═══                 STREET FURNITURE                   ═══
          ═══════════════════════════════════════════════════════════ */}
      <Bench position={[-25, 0, -25]} rotation={Math.PI / 4} />
      <Bench position={[25, 0, -25]} rotation={-Math.PI / 4} />
      <Bench position={[-25, 0, 25]} rotation={-Math.PI / 4} />
      <Bench position={[25, 0, 25]} rotation={Math.PI / 4} />
      <Bench position={[-8, 0, 0]} rotation={Math.PI / 2} />
      <Bench position={[8, 0, 0]} rotation={-Math.PI / 2} />

      <Hydrant position={[-16, 0, -8]} />
      <Hydrant position={[16, 0, 8]} />
      <Hydrant position={[-25, 0, 14]} />
      <Hydrant position={[25, 0, -14]} />

      <Mailbox position={[-25, 0, -5]} />
      <Mailbox position={[25, 0, 5]} />

      {/* ═══════════════════════════════════════════════════════════
          ═══                    PARK                            ═══
          ═══════════════════════════════════════════════════════════ */}
      <group position={[-34, 0, -34]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
          <circleGeometry args={[14, 32]} />
          <meshStandardMaterial color="#22c55e" />
        </mesh>
        {/* Fountain */}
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
        {/* Park trees */}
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
      </group>

      {/* ═══════════════════════════════════════════════════════════
          ═══               SCATTERED TREES                      ═══
          ═══════════════════════════════════════════════════════════ */}
      {scatteredTrees.map((t, i) =>
        t.round ? (
          <RoundTree key={`st-${i}`} position={[t.x, 0, t.z]} scale={t.s} />
        ) : (
          <Tree key={`st-${i}`} position={[t.x, 0, t.z]} scale={t.s} />
        )
      )}

      {/* ═══════════════════════════════════════════════════════════
          ═══              BOUNDARY WALLS                        ═══
          ═══════════════════════════════════════════════════════════ */}
      {/* North & South walls */}
      <BoundaryWall position={[0, 0, -CITY_BOUNDARY]} width={CITY_BOUNDARY * 2 + 2} depth={1} />
      <BoundaryWall position={[0, 0, CITY_BOUNDARY]}  width={CITY_BOUNDARY * 2 + 2} depth={1} />
      {/* East & West walls */}
      <BoundaryWall position={[-CITY_BOUNDARY, 0, 0]} width={1} depth={CITY_BOUNDARY * 2 + 2} />
      <BoundaryWall position={[CITY_BOUNDARY, 0, 0]}  width={1} depth={CITY_BOUNDARY * 2 + 2} />

      {/* ═══════════════════════════════════════════════════════════
          ═══                MOUNTAINS                           ═══
          ═══════════════════════════════════════════════════════════ */}
      {mountains.map((m, i) => (
        <mesh key={`mt-${i}`} position={[m.x, m.h / 2 - 5, m.z]} receiveShadow>
          <coneGeometry args={[m.r, m.h, 6]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#6ee7b7' : '#86efac'}
            flatShading
            roughness={0.8}
          />
        </mesh>
      ))}

      {/* ─── FLUFFY GRASS ─── */}
      <Suspense fallback={null}>
        <FluffyGrass areaSize={140} density={6000} />
      </Suspense>

      {/* ═══════════════════════════════════════════════════════════
          ═══                  LIGHTING                          ═══
          ═══════════════════════════════════════════════════════════ */}
      <ambientLight intensity={0.5} color="#fef3c7" />
      <directionalLight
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
      <directionalLight position={[-40, 50, -40]} intensity={0.4} color="#c4b5fd" />
      <hemisphereLight intensity={0.3} color="#87ceeb" groundColor="#4a7c3f" />
    </>
  );
}
