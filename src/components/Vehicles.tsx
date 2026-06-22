import { useFrame, useThree } from '@react-three/fiber';
import { useRef, useEffect } from 'react';
import { RigidBody, RapierRigidBody, CuboidCollider } from '@react-three/rapier';
import { useKeyboardControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../store';
import { getTouchInput } from '../utils/touchInput';

/* ─── Vehicle specs per type ─── */
const VEHICLE_SPECS = {
  car: {
    speed: 15,
    turnSpeed: 2.0,
    mass: 80,
    collider: [1.1, 0.5, 2.25] as [number, number, number],
    colliderY: 0.6,
    linearDamping: 3,
    angularDamping: 5,
    gravityScale: 3,
    cameraOffset: { third: [0, 5, 10], first: [0, 1.4, -0.5], top: [0, 30, 0] },
  },
  motorcycle: {
    speed: 19,
    turnSpeed: 3.0,
    mass: 30,
    collider: [0.4, 0.5, 1.1] as [number, number, number],
    colliderY: 0.5,
    linearDamping: 2.5,
    angularDamping: 4,
    gravityScale: 3,
    cameraOffset: { third: [0, 4, 8], first: [0, 1.6, -0.3], top: [0, 25, 0] },
  },
  bicycle: {
    speed: 9,
    turnSpeed: 2.8,
    mass: 10,
    collider: [0.35, 0.5, 0.9] as [number, number, number],
    colliderY: 0.5,
    linearDamping: 4,
    angularDamping: 6,
    gravityScale: 3,
    cameraOffset: { third: [0, 3.5, 7], first: [0, 1.5, -0.3], top: [0, 22, 0] },
  },
} as const;

/* ═══════════════════════════════════════════════════════════════
   ═══           VISUAL MESHES FOR EACH VEHICLE TYPE          ═══
   ═══════════════════════════════════════════════════════════════ */

function RiderMesh({ type }: { type: 'car' | 'motorcycle' | 'bicycle' }) {
  if (type === 'car') return null; // Hidden inside the car cabin

  const posOffset = type === 'bicycle' ? [0, 1.1, 0.1] : [0, 1.05, 0.2];

  return (
    <group position={posOffset as [number, number, number]}>
      {/* Torso */}
      <mesh position={[0, 0, 0]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.4, 0.6, 0.25]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.45, 0.05]} castShadow>
        <boxGeometry args={[0.35, 0.35, 0.35]} />
        <meshStandardMaterial color="#feca57" />
      </mesh>
      {/* Arms stretching forward to handle bars */}
      <mesh position={[-0.25, 0.15, -0.3]} rotation={[-Math.PI / 4, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.1, 0.6]} />
        <meshStandardMaterial color="#ff6b6b" />
      </mesh>
      <mesh position={[0.25, 0.15, -0.3]} rotation={[-Math.PI / 4, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.1, 0.6]} />
        <meshStandardMaterial color="#ff6b6b" />
      </mesh>
      {/* Legs straddling the bike */}
      <mesh position={[-0.15, -0.4, 0.1]} rotation={[0, 0, Math.PI / 8]} castShadow>
        <boxGeometry args={[0.15, 0.5, 0.15]} />
        <meshStandardMaterial color="#54a0ff" />
      </mesh>
      <mesh position={[0.15, -0.4, 0.1]} rotation={[0, 0, -Math.PI / 8]} castShadow>
        <boxGeometry args={[0.15, 0.5, 0.15]} />
        <meshStandardMaterial color="#54a0ff" />
      </mesh>
    </group>
  );
}

/* ─── CAR MESH ─── Sedan‑style, detailed ─── */
function CarMesh({ color = '#e74c3c', isActive }: { color?: string, isActive?: boolean }) {
  return (
    <group>
      {/* Lower chassis */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.5, 4.6]} />
        <meshStandardMaterial color={color} roughness={0.25} metalness={0.75} />
      </mesh>
      {/* Upper body */}
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.15, 0.3, 4.4]} />
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.7} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 1.15, -0.15]} castShadow>
        <boxGeometry args={[1.7, 0.6, 2.0]} />
        <meshStandardMaterial color="#0c0c0c" roughness={0.05} metalness={0.95} transparent opacity={0.8} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.05, -1.2]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[1.6, 0.5, 0.05]} />
        <meshStandardMaterial color="#7dd3fc" transparent opacity={0.4} metalness={0.9} />
      </mesh>
      {/* Headlights */}
      {[-0.8, 0.8].map((x) => (
        <mesh key={`hl-${x}`} position={[x, 0.5, -2.31]}>
          <boxGeometry args={[0.45, 0.2, 0.05]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={2} />
        </mesh>
      ))}
      {/* Taillights */}
      {[-0.8, 0.8].map((x) => (
        <mesh key={`tl-${x}`} position={[x, 0.5, 2.31]}>
          <boxGeometry args={[0.45, 0.15, 0.05]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} />
        </mesh>
      ))}
      {/* Side mirrors */}
      {[-1.2, 1.2].map((x) => (
        <mesh key={`sm-${x}`} position={[x, 0.9, -0.8]} castShadow>
          <boxGeometry args={[0.15, 0.12, 0.2]} />
          <meshStandardMaterial color={color} metalness={0.8} />
        </mesh>
      ))}
      {/* Bumpers */}
      {[-2.35, 2.35].map((z) => (
        <mesh key={`bump-${z}`} position={[0, 0.25, z]}>
          <boxGeometry args={[2.0, 0.18, 0.1]} />
          <meshStandardMaterial color="#374151" metalness={0.7} />
        </mesh>
      ))}
      {/* Wheels */}
      {[
        [-1.15, 0.3, -1.4],
        [1.15, 0.3, -1.4],
        [-1.15, 0.3, 1.4],
        [1.15, 0.3, 1.4],
      ].map((pos, i) => (
        <group key={`wheel-${i}`}>
          <mesh position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.35, 0.35, 0.25, 16]} />
            <meshStandardMaterial color="#1a1a2e" roughness={0.95} />
          </mesh>
          <mesh
            position={[pos[0] + (pos[0] > 0 ? 0.14 : -0.14), pos[1], pos[2]]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.18, 0.18, 0.02, 8]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.1} />
          </mesh>
        </group>
      ))}
      {isActive && <RiderMesh type="car" />}
    </group>
  );
}

/* ─── MOTORCYCLE MESH ─── Sporty bike ─── */
function MotorcycleMesh({ color = '#e74c3c', isActive }: { color?: string, isActive?: boolean }) {
  return (
    <group>
      {/* Main body / frame */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.45, 0.32, 1.7]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Fuel tank */}
      <mesh position={[0, 0.78, -0.2]} castShadow>
        <boxGeometry args={[0.42, 0.28, 0.65]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Tank stripe */}
      <mesh position={[0, 0.93, -0.2]}>
        <boxGeometry args={[0.1, 0.01, 0.6]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Seat */}
      <mesh position={[0, 0.73, 0.35]} castShadow>
        <boxGeometry args={[0.3, 0.12, 0.55]} />
        <meshStandardMaterial color="#2d3436" roughness={0.9} />
      </mesh>
      {/* Engine block */}
      <mesh position={[0, 0.35, 0.05]} castShadow>
        <boxGeometry args={[0.38, 0.22, 0.45]} />
        <meshStandardMaterial color="#636e72" metalness={0.7} />
      </mesh>
      {/* Engine fins */}
      {[-0.22, 0.22].map((x) => (
        <group key={`fin-${x}`}>
          {[0, 0.08, 0.16].map((dz) => (
            <mesh key={dz} position={[x, 0.35, -0.1 + dz]}>
              <boxGeometry args={[0.02, 0.18, 0.04]} />
              <meshStandardMaterial color="#4a4a5a" metalness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Exhaust pipe */}
      <mesh position={[0.22, 0.28, 0.6]} rotation={[0.1, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.055, 0.7, 8]} />
        <meshStandardMaterial color="#95a5a6" metalness={0.9} roughness={0.1} />
      </mesh>
      {/* Exhaust tip */}
      <mesh position={[0.22, 0.24, 0.95]}>
        <cylinderGeometry args={[0.06, 0.06, 0.08, 8]} />
        <meshStandardMaterial color="#2d3436" metalness={0.9} />
      </mesh>
      {/* Front fork (two tubes) */}
      {[-0.08, 0.08].map((x) => (
        <mesh key={`fork-${x}`} position={[x, 0.5, -0.82]} rotation={[0.25, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.65, 6]} />
          <meshStandardMaterial color="#b0b0b0" metalness={0.85} roughness={0.15} />
        </mesh>
      ))}
      {/* Handlebars */}
      <mesh position={[0, 0.88, -0.8]} castShadow>
        <boxGeometry args={[0.6, 0.04, 0.04]} />
        <meshStandardMaterial color="#2d3436" metalness={0.6} />
      </mesh>
      {/* Handlebar grips */}
      {[-0.32, 0.32].map((x) => (
        <mesh key={`grip-${x}`} position={[x, 0.88, -0.8]}>
          <cylinderGeometry args={[0.035, 0.035, 0.06, 8]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
        </mesh>
      ))}
      {/* Headlight */}
      <mesh position={[0, 0.65, -0.98]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={1.5} />
      </mesh>
      {/* Tail light */}
      <mesh position={[0, 0.58, 0.88]}>
        <boxGeometry args={[0.16, 0.06, 0.04]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1} />
      </mesh>
      {/* Front wheel */}
      <mesh position={[0, 0.28, -0.85]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.28, 0.28, 0.1, 16]} />
        <meshStandardMaterial color="#1a1a2e" roughness={0.95} />
      </mesh>
      {/* Rear wheel */}
      <mesh position={[0, 0.28, 0.65]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.28, 0.28, 0.14, 16]} />
        <meshStandardMaterial color="#1a1a2e" roughness={0.95} />
      </mesh>
      {/* Front fender */}
      <mesh position={[0, 0.52, -0.85]} castShadow>
        <boxGeometry args={[0.16, 0.04, 0.35]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* Rear fender */}
      <mesh position={[0, 0.5, 0.65]} castShadow>
        <boxGeometry args={[0.18, 0.04, 0.35]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      {/* Foot pegs */}
      {[-0.25, 0.25].map((x) => (
        <mesh key={`peg-${x}`} position={[x, 0.28, 0.15]}>
          <boxGeometry args={[0.06, 0.02, 0.12]} />
          <meshStandardMaterial color="#636e72" metalness={0.7} />
        </mesh>
      ))}
      {isActive && <RiderMesh type="motorcycle" />}
    </group>
  );
}

/* ─── BICYCLE MESH ─── City‑style bicycle ─── */
function BicycleMesh({ color = '#3498db', isActive }: { color?: string, isActive?: boolean }) {
  return (
    <group>
      {/* Frame — main triangle */}
      {/* Top tube */}
      <mesh position={[0, 0.72, -0.05]} rotation={[0, 0, 0]} castShadow>
        <boxGeometry args={[0.035, 0.035, 0.55]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Down tube */}
      <mesh position={[0, 0.52, -0.2]} rotation={[0.55, 0, 0]} castShadow>
        <boxGeometry args={[0.035, 0.5, 0.035]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Seat tube */}
      <mesh position={[0, 0.55, 0.2]} rotation={[-0.15, 0, 0]} castShadow>
        <boxGeometry args={[0.035, 0.45, 0.035]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Seat stays */}
      <mesh position={[0, 0.5, 0.25]} rotation={[-0.6, 0, 0]} castShadow>
        <boxGeometry args={[0.025, 0.42, 0.025]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Chain stay */}
      <mesh position={[0, 0.3, 0.22]} rotation={[-0.15, 0, 0]} castShadow>
        <boxGeometry args={[0.025, 0.025, 0.35]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Head tube */}
      <mesh position={[0, 0.68, -0.4]} rotation={[0.2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.18, 6]} />
        <meshStandardMaterial color={color} metalness={0.6} />
      </mesh>
      {/* Fork */}
      <mesh position={[0, 0.45, -0.45]} rotation={[0.15, 0, 0]} castShadow>
        <boxGeometry args={[0.03, 0.35, 0.03]} />
        <meshStandardMaterial color="#636e72" metalness={0.7} />
      </mesh>
      {/* Saddle */}
      <mesh position={[0, 0.82, 0.22]} castShadow>
        <boxGeometry args={[0.14, 0.035, 0.22]} />
        <meshStandardMaterial color="#2d3436" roughness={0.9} />
      </mesh>
      {/* Saddle post */}
      <mesh position={[0, 0.78, 0.22]}>
        <cylinderGeometry args={[0.015, 0.015, 0.1, 6]} />
        <meshStandardMaterial color="#636e72" metalness={0.7} />
      </mesh>
      {/* Handlebars */}
      <mesh position={[0, 0.82, -0.42]} castShadow>
        <boxGeometry args={[0.4, 0.03, 0.03]} />
        <meshStandardMaterial color="#2d3436" metalness={0.5} />
      </mesh>
      {/* Handlebar stem */}
      <mesh position={[0, 0.77, -0.42]}>
        <cylinderGeometry args={[0.015, 0.015, 0.12, 6]} />
        <meshStandardMaterial color="#636e72" metalness={0.7} />
      </mesh>
      {/* Grips */}
      {[-0.22, 0.22].map((x) => (
        <mesh key={`grip-${x}`} position={[x, 0.82, -0.42]}>
          <cylinderGeometry args={[0.02, 0.02, 0.06, 6]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.95} />
        </mesh>
      ))}
      {/* Front wheel */}
      <mesh position={[0, 0.3, -0.5]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.25, 0.02, 8, 24]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      {/* Front hub */}
      <mesh position={[0, 0.3, -0.5]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.04, 8]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} />
      </mesh>
      {/* Rear wheel */}
      <mesh position={[0, 0.3, 0.4]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.25, 0.02, 8, 24]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      {/* Rear hub */}
      <mesh position={[0, 0.3, 0.4]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.04, 8]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} />
      </mesh>
      {/* Crank / bottom bracket */}
      <mesh position={[0, 0.3, 0.08]}>
        <cylinderGeometry args={[0.025, 0.025, 0.04, 8]} />
        <meshStandardMaterial color="#636e72" metalness={0.8} />
      </mesh>
      {/* Pedals */}
      {[-0.15, 0.15].map((x) => (
        <group key={`pedal-${x}`}>
          {/* Crank arm */}
          <mesh position={[x * 0.5, 0.3, 0.08]} rotation={[0, 0, x > 0 ? 0.3 : -0.3]}>
            <boxGeometry args={[0.13, 0.015, 0.03]} />
            <meshStandardMaterial color="#636e72" metalness={0.7} />
          </mesh>
          {/* Pedal platform */}
          <mesh position={[x, 0.28, 0.08]}>
            <boxGeometry args={[0.08, 0.015, 0.05]} />
            <meshStandardMaterial color="#4a4a4a" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Chain (simplified) */}
      <mesh position={[0.0, 0.28, 0.24]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.01, 0.01, 0.28]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.5} />
      </mesh>
      {/* Kickstand */}
      <mesh position={[0.1, 0.15, 0.1]} rotation={[0, 0, 0.3]} castShadow>
        <boxGeometry args={[0.02, 0.28, 0.02]} />
        <meshStandardMaterial color="#636e72" metalness={0.6} />
      </mesh>
      {isActive && <RiderMesh type="bicycle" />}
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ═══                  VEHICLE COMPONENT                     ═══
   ═══════════════════════════════════════════════════════════════ */

interface VehicleProps {
  id: string;
  type: 'car' | 'motorcycle' | 'bicycle';
  position: [number, number, number];
  rotation?: number;
  color?: string;
  cameraMode: 'firstPerson' | 'thirdPerson' | 'topDown';
}

const CITY_BOUNDARY = 56;
const FARM_BOUNDARY_EXTEND = 165;

export function Vehicle({ id, type, position, rotation = 0, color, cameraMode }: VehicleProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const [, getKeys] = useKeyboardControls();
  const { controlMode, activeVehicleId, updateVehiclePosition } = useGameStore();
  const { camera } = useThree();
  const specs = VEHICLE_SPECS[type];
  const isActive = controlMode === 'vehicle' && activeVehicleId === id;

  // Register vehicle position
  useEffect(() => {
    updateVehiclePosition(id, position);
  }, []);

  useFrame((state, delta) => {
    if (!bodyRef.current) return;

    const pos = bodyRef.current.translation();
    updateVehiclePosition(id, [pos.x, pos.y, pos.z]);

    // Safety reset
    if (pos.y < -5 || pos.y > 50) {
      bodyRef.current.setTranslation({ x: position[0], y: 2, z: position[2] }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      bodyRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }

    // Clamp vertical velocity
    const vel = bodyRef.current.linvel();
    if (vel.y > 5) {
      bodyRef.current.setLinvel({ x: vel.x, y: 5, z: vel.z }, true);
    }

    // Prevent tipping
    const angvel = bodyRef.current.angvel();
    bodyRef.current.setAngvel({
      x: angvel.x * 0.8,
      y: angvel.y,
      z: angvel.z * 0.8,
    }, true);

    // Boundary clamping - allow vehicles to enter farm (+X direction, up to farm offset)
    const maxX = FARM_BOUNDARY_EXTEND;
    const clampedX = THREE.MathUtils.clamp(pos.x, -CITY_BOUNDARY, maxX);
    const clampedZ = THREE.MathUtils.clamp(pos.z, -CITY_BOUNDARY, CITY_BOUNDARY);
    if (pos.x !== clampedX || pos.z !== clampedZ) {
      bodyRef.current.setTranslation({ x: clampedX, y: pos.y, z: clampedZ }, true);
      const v = bodyRef.current.linvel();
      bodyRef.current.setLinvel({
        x: pos.x !== clampedX ? 0 : v.x,
        y: v.y,
        z: pos.z !== clampedZ ? 0 : v.z,
      }, true);
    }

    if (!isActive) return;

    // Drive controls (keyboard + touch)
    const { forward, backward, left, right } = getKeys();
    const touch = getTouchInput();
    const hasTouch = Math.abs(touch.moveX) > 0.05 || Math.abs(touch.moveY) > 0.05;

    const tForward = hasTouch && touch.moveY < -0.05;
    const tBackward = hasTouch && touch.moveY > 0.05;
    const tLeft = hasTouch && touch.moveX < -0.3;
    const tRight = hasTouch && touch.moveX > 0.3;

    const effForward = forward || tForward;
    const effBackward = backward || tBackward;
    const effLeft = left || tLeft;
    const effRight = right || tRight;

    const rot = bodyRef.current.rotation();
    const euler = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w)
    );

    const direction = new THREE.Vector3(0, 0, (effForward ? -1 : 0) + (effBackward ? 1 : 0));
    direction.applyEuler(euler);

    const currentVel = bodyRef.current.linvel();

    if (effForward || effBackward) {
      bodyRef.current.setLinvel({
        x: direction.x * specs.speed,
        y: currentVel.y,
        z: direction.z * specs.speed,
      }, true);
    } else {
      bodyRef.current.setLinvel({
        x: currentVel.x * 0.92,
        y: currentVel.y,
        z: currentVel.z * 0.92,
      }, true);
    }

    const currentSpeed = new THREE.Vector3(currentVel.x, 0, currentVel.z).length();

    if (currentSpeed > 1 && (effLeft || effRight)) {
      const turnDir = (effLeft ? 1 : 0) + (effRight ? -1 : 0);
      const isReversing = effBackward && !effForward;
      const finalTurnDir = isReversing ? -turnDir : turnDir;
      bodyRef.current.setAngvel({
        x: 0,
        y: finalTurnDir * specs.turnSpeed,
        z: 0,
      }, true);
    } else {
      const curAngvel = bodyRef.current.angvel();
      bodyRef.current.setAngvel({ x: 0, y: curAngvel.y * 0.85, z: 0 }, true);
    }

    // Camera follow (smooth, delta‑based)
    const vehPos = new THREE.Vector3(pos.x, pos.y, pos.z);
    const smoothFactor = 1 - Math.pow(0.02, delta);

    if (cameraMode === 'thirdPerson') {
      const off = new THREE.Vector3(...specs.cameraOffset.third);
      off.applyEuler(euler);
      const target = vehPos.clone().add(off);
      camera.position.lerp(target, smoothFactor);
      camera.lookAt(vehPos.clone().add(new THREE.Vector3(0, 1, 0)));
    } else if (cameraMode === 'firstPerson') {
      const off = new THREE.Vector3(...specs.cameraOffset.first);
      off.applyEuler(euler);
      camera.position.copy(vehPos.clone().add(off));
      const look = vehPos.clone().add(new THREE.Vector3(0, 1.2, -10).applyEuler(euler));
      camera.lookAt(look);
    } else if (cameraMode === 'topDown') {
      const target = vehPos.clone().add(new THREE.Vector3(...specs.cameraOffset.top));
      camera.position.lerp(target, smoothFactor);
      camera.lookAt(vehPos);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      mass={specs.mass}
      position={position}
      rotation={[0, rotation, 0]}
      linearDamping={specs.linearDamping}
      angularDamping={specs.angularDamping}
      gravityScale={specs.gravityScale}
      enabledRotations={[false, true, false]}
    >
      <CuboidCollider args={specs.collider} position={[0, specs.colliderY, 0]} />
      <group>
        {type === 'car' && <CarMesh color={color} isActive={isActive} />}
        {type === 'motorcycle' && <MotorcycleMesh color={color} isActive={isActive} />}
        {type === 'bicycle' && <BicycleMesh color={color} isActive={isActive} />}
      </group>
    </RigidBody>
  );
}
