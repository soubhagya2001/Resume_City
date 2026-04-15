import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useKeyboardControls } from '@react-three/drei';
import { RigidBody, RapierRigidBody } from '@react-three/rapier';
import { useGameStore } from '../store';

interface PlayerProps {
  cameraMode: 'firstPerson' | 'thirdPerson' | 'topDown';
}

const CITY_BOUNDARY = 56;

export function Player({ cameraMode }: PlayerProps) {
  const { camera, scene } = useThree();
  const [, getKeys] = useKeyboardControls();

  const bodyRef = useRef<RapierRigidBody>(null);
  const characterRef = useRef<THREE.Group>(null);
  const visualBodyRef = useRef<THREE.Group>(null);

  // Animation refs
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  // Smoothed position ref for stable camera (eliminates vibration)
  const smoothedPos = useRef(new THREE.Vector3(0, 2, 0));

  // Raycaster for camera collision
  const raycasterRef = useRef(new THREE.Raycaster());

  const {
    controlMode,
    vehiclePositions,
    activeVehicleId,
    setPlayerPosition,
    setNearestVehicle,
  } = useGameStore();

  useFrame((state, delta) => {
    if (!bodyRef.current) return;

    const pos = bodyRef.current.translation();
    setPlayerPosition([pos.x, pos.y, pos.z]);

    // Find nearest vehicle
    const playerVec = new THREE.Vector3(pos.x, pos.y, pos.z);
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const [vid, vpos] of Object.entries(vehiclePositions)) {
      const d = playerVec.distanceTo(new THREE.Vector3(...vpos));
      if (d < bestDist) {
        bestDist = d;
        bestId = vid;
      }
    }

    const prevNearest = useGameStore.getState().nearestVehicleId;
    const prevDist = useGameStore.getState().nearestVehicleDistance;
    if (bestId !== prevNearest || Math.abs(bestDist - prevDist) > 0.5) {
      const vType = bestId ? bestId.split('-')[0] : null;
      setNearestVehicle(bestId, bestDist, vType);
    }

    // Safety: reset if fallen
    if (pos.y < -10) {
      bodyRef.current.setTranslation({ x: 0, y: 3, z: 0 }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Boundary clamping
    const clampedX = THREE.MathUtils.clamp(pos.x, -CITY_BOUNDARY, CITY_BOUNDARY);
    const clampedZ = THREE.MathUtils.clamp(pos.z, -CITY_BOUNDARY, CITY_BOUNDARY);
    if (Math.abs(pos.x - clampedX) > 0.01 || Math.abs(pos.z - clampedZ) > 0.01) {
      bodyRef.current.setTranslation({ x: clampedX, y: pos.y, z: clampedZ }, true);
      const v = bodyRef.current.linvel();
      bodyRef.current.setLinvel({
        x: Math.abs(pos.x - clampedX) > 0.01 ? 0 : v.x,
        y: v.y,
        z: Math.abs(pos.z - clampedZ) > 0.01 ? 0 : v.z,
      }, true);
    }

    if (controlMode !== 'player') {
      if (characterRef.current) characterRef.current.visible = false;
      // Teleport to active vehicle so exit puts player near it
      if (activeVehicleId && vehiclePositions[activeVehicleId]) {
        const vp = vehiclePositions[activeVehicleId];
        bodyRef.current.setTranslation({ x: vp[0] - 3, y: vp[1] + 1, z: vp[2] }, false);
      }
      return;
    } else {
      if (characterRef.current) characterRef.current.visible = true;
    }

    const { forward, backward, left, right } = getKeys();

    // Movement
    const speed = 8;
    const direction = new THREE.Vector3();

    if (cameraMode === 'firstPerson' || cameraMode === 'thirdPerson') {
      const frontVector = new THREE.Vector3(0, 0, (backward ? 1 : 0) - (forward ? 1 : 0));
      const sideVector = new THREE.Vector3((left ? 1 : 0) - (right ? 1 : 0), 0, 0);
      direction.subVectors(frontVector, sideVector).normalize().multiplyScalar(speed);
      const cameraEuler = new THREE.Euler(0, camera.rotation.y, 0);
      direction.applyEuler(cameraEuler);
    } else {
      // Top-down — absolute directions
      direction.z = (backward ? 1 : 0) - (forward ? 1 : 0);
      direction.x = (left ? 1 : 0) - (right ? 1 : 0);
      direction.normalize().multiplyScalar(speed);
    }

    const currentVel = bodyRef.current.linvel();
    bodyRef.current.setLinvel({ x: direction.x, y: currentVel.y, z: direction.z }, true);

    const isMoving = direction.length() > 0.1;
    const time = state.clock.getElapsedTime();

    if (characterRef.current) {
      if (isMoving) {
        const targetRotation = Math.atan2(direction.x, direction.z);
        const currentRotation = characterRef.current.rotation.y;
        let diff = targetRotation - currentRotation;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        characterRef.current.rotation.y += diff * 10 * delta;

        const walkSpeed = 15;
        const walkAngle = 0.6;
        if (leftLegRef.current) leftLegRef.current.rotation.x = Math.sin(time * walkSpeed) * walkAngle;
        if (rightLegRef.current) rightLegRef.current.rotation.x = Math.sin(time * walkSpeed + Math.PI) * walkAngle;
        if (leftArmRef.current) leftArmRef.current.rotation.x = Math.sin(time * walkSpeed + Math.PI) * walkAngle;
        if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(time * walkSpeed) * walkAngle;
        if (visualBodyRef.current) visualBodyRef.current.position.y = Math.abs(Math.sin(time * walkSpeed)) * 0.1;
      } else {
        const breathe = Math.sin(time * 2) * 0.02;
        if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, 0.1);
        if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, 0.1);
        if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0, 0.1);
        if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0, 0.1);
        if (visualBodyRef.current) visualBodyRef.current.position.y = THREE.MathUtils.lerp(visualBodyRef.current.position.y, breathe, 0.1);
      }
    }

    // ─── CAMERA ── Smooth, delta‑based damping ───
    const playerPos = new THREE.Vector3(pos.x, pos.y, pos.z);

    // Smooth the player position to reduce vibration (frame‑rate independent)
    const posDamp = 1 - Math.pow(0.0001, delta);
    smoothedPos.current.lerp(playerPos, posDamp);

    if (cameraMode === 'firstPerson') {
      camera.position.copy(smoothedPos.current).add(new THREE.Vector3(0, 1.6, 0));
      if (characterRef.current) {
        const lookDir = new THREE.Vector3(0, 0, 1).applyEuler(
          new THREE.Euler(0, characterRef.current.rotation.y, 0)
        );
        camera.lookAt(
          smoothedPos.current.clone().add(new THREE.Vector3(0, 1.6, 0)).add(lookDir)
        );
      }
    } else if (cameraMode === 'thirdPerson') {
      const idealOffset = new THREE.Vector3(0, 10, 14);
      const idealPos = smoothedPos.current.clone().add(idealOffset);

      // Raycast from player to ideal camera position to avoid building occlusion
      const dir = idealPos.clone().sub(smoothedPos.current).normalize();
      const maxDist = idealPos.distanceTo(smoothedPos.current);

      raycasterRef.current.set(
        smoothedPos.current.clone().add(new THREE.Vector3(0, 1.5, 0)),
        dir
      );
      raycasterRef.current.far = maxDist;
      raycasterRef.current.near = 0.5;

      const intersects = raycasterRef.current.intersectObjects(scene.children, true);
      let targetPos = idealPos;

      for (const hit of intersects) {
        // Only consider building‑like meshes (those that cast shadows and are tall)
        if (
          hit.distance < maxDist &&
          hit.distance > 1.5 &&
          hit.object instanceof THREE.Mesh &&
          hit.object.castShadow
        ) {
          // Place camera just before the obstruction
          targetPos = smoothedPos.current
            .clone()
            .add(new THREE.Vector3(0, 1.5, 0))
            .add(dir.clone().multiplyScalar(hit.distance - 0.8));
          // Ensure camera stays above player
          targetPos.y = Math.max(targetPos.y, smoothedPos.current.y + 3);
          break;
        }
      }

      const camDamp = 1 - Math.pow(0.005, delta);
      camera.position.lerp(targetPos, camDamp);
      camera.lookAt(smoothedPos.current.clone().add(new THREE.Vector3(0, 1.5, 0)));
    } else if (cameraMode === 'topDown') {
      const targetPos = smoothedPos.current.clone().add(new THREE.Vector3(0, 30, 0.01));
      const camDamp = 1 - Math.pow(0.005, delta);
      camera.position.lerp(targetPos, camDamp);
      camera.lookAt(smoothedPos.current);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      colliders="cuboid"
      mass={1}
      position={[0, 2, 0]}
      enabledRotations={[false, false, false]}
    >
      <group ref={characterRef}>
        {cameraMode !== 'firstPerson' && (
          <group ref={visualBodyRef}>
            {/* ── Torso ── */}
            <mesh position={[0, 1.0, 0]} castShadow>
              <boxGeometry args={[0.55, 0.75, 0.35]} />
              <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.65, 0]} castShadow>
              <boxGeometry args={[0.56, 0.08, 0.36]} />
              <meshStandardMaterial color="#2d3436" />
            </mesh>

            {/* ── Head ── */}
            <group position={[0, 1.5, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.45, 0.48, 0.45]} />
                <meshStandardMaterial color="#feca57" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.22, -0.02]} castShadow>
                <boxGeometry args={[0.47, 0.12, 0.47]} />
                <meshStandardMaterial color="#2d3436" roughness={0.8} />
              </mesh>
              {/* Eyes */}
              <mesh position={[-0.1, 0.03, 0.24]}>
                <boxGeometry args={[0.07, 0.07, 0.04]} />
                <meshStandardMaterial color="#222f3e" />
              </mesh>
              <mesh position={[0.1, 0.03, 0.24]}>
                <boxGeometry args={[0.07, 0.07, 0.04]} />
                <meshStandardMaterial color="#222f3e" />
              </mesh>
              <mesh position={[-0.1, 0.035, 0.22]}>
                <boxGeometry args={[0.1, 0.09, 0.02]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0.1, 0.035, 0.22]}>
                <boxGeometry args={[0.1, 0.09, 0.02]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0, -0.1, 0.24]}>
                <boxGeometry args={[0.12, 0.03, 0.03]} />
                <meshStandardMaterial color="#e17055" />
              </mesh>
            </group>

            {/* ── Left Arm ── */}
            <group ref={leftArmRef} position={[-0.38, 1.25, 0]}>
              <mesh position={[0, -0.2, 0]} castShadow>
                <boxGeometry args={[0.18, 0.4, 0.18]} />
                <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.45, 0]} castShadow>
                <boxGeometry args={[0.16, 0.2, 0.16]} />
                <meshStandardMaterial color="#feca57" roughness={0.5} />
              </mesh>
            </group>

            {/* ── Right Arm ── */}
            <group ref={rightArmRef} position={[0.38, 1.25, 0]}>
              <mesh position={[0, -0.2, 0]} castShadow>
                <boxGeometry args={[0.18, 0.4, 0.18]} />
                <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.45, 0]} castShadow>
                <boxGeometry args={[0.16, 0.2, 0.16]} />
                <meshStandardMaterial color="#feca57" roughness={0.5} />
              </mesh>
            </group>

            {/* ── Left Leg ── */}
            <group ref={leftLegRef} position={[-0.13, 0.6, 0]}>
              <mesh position={[0, -0.2, 0]} castShadow>
                <boxGeometry args={[0.22, 0.4, 0.22]} />
                <meshStandardMaterial color="#54a0ff" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.45, 0.03]} castShadow>
                <boxGeometry args={[0.23, 0.12, 0.3]} />
                <meshStandardMaterial color="#2d3436" />
              </mesh>
            </group>

            {/* ── Right Leg ── */}
            <group ref={rightLegRef} position={[0.13, 0.6, 0]}>
              <mesh position={[0, -0.2, 0]} castShadow>
                <boxGeometry args={[0.22, 0.4, 0.22]} />
                <meshStandardMaterial color="#54a0ff" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.45, 0.03]} castShadow>
                <boxGeometry args={[0.23, 0.12, 0.3]} />
                <meshStandardMaterial color="#2d3436" />
              </mesh>
            </group>

            {/* ── Direction indicator for top‑down view ── */}
            {cameraMode === 'topDown' && (
              <group position={[0, 0.05, 0]}>
                {/* Arrow pointing forward (local +Z) */}
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -1.0]}>
                  <coneGeometry args={[0.4, 1.0, 3]} />
                  <meshStandardMaterial
                    color="#ff6b6b"
                    emissive="#ff6b6b"
                    emissiveIntensity={0.8}
                  />
                </mesh>
                {/* Ring around player */}
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[1.3, 1.5, 32]} />
                  <meshStandardMaterial
                    color="#ff6b6b"
                    emissive="#ff6b6b"
                    emissiveIntensity={0.5}
                    transparent
                    opacity={0.7}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              </group>
            )}
          </group>
        )}
      </group>
    </RigidBody>
  );
}
