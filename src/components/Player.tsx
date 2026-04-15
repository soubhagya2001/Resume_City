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

// Reusable objects for useFrame (avoids GC lag)
const _playerVec = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _frontVector = new THREE.Vector3();
const _sideVector = new THREE.Vector3();
const _cameraEuler = new THREE.Euler();
const _lookDir = new THREE.Vector3();
const _idealOffset = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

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

  const controlMode = useGameStore(state => state.controlMode);
  const activeVehicleId = useGameStore(state => state.activeVehicleId);
  const setPlayerPosition = useGameStore(state => state.setPlayerPosition);
  const setNearestVehicle = useGameStore(state => state.setNearestVehicle);

  useFrame((state, delta) => {
    if (!bodyRef.current) return;

    const pos = bodyRef.current.translation();
    setPlayerPosition([pos.x, pos.y, pos.z]);

    // Find nearest vehicle
    _playerVec.set(pos.x, pos.y, pos.z);
    let bestId: string | null = null;
    let bestDist = Infinity;
    const vehiclePositions = useGameStore.getState().vehiclePositions;
    for (const [vid, vpos] of Object.entries(vehiclePositions)) {
      _targetPos.set(...vpos);
      const d = _playerVec.distanceTo(_targetPos);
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
      if (activeVehicleId) {
        const vehiclePositions = useGameStore.getState().vehiclePositions;
        const vp = vehiclePositions[activeVehicleId];
        if (vp) {
          bodyRef.current.setTranslation({ x: vp[0] - 3, y: vp[1] + 1, z: vp[2] }, false);
        }
      }
      return;
    } else {
      if (characterRef.current) characterRef.current.visible = true;
    }

    const { forward, backward, left, right } = getKeys();

    // Movement
    const speed = 8;
    _direction.set(0, 0, 0);

    if (cameraMode === 'firstPerson' || cameraMode === 'thirdPerson') {
      _frontVector.set(0, 0, (backward ? 1 : 0) - (forward ? 1 : 0));
      _sideVector.set((left ? 1 : 0) - (right ? 1 : 0), 0, 0);
      _direction.subVectors(_frontVector, _sideVector).normalize().multiplyScalar(speed);
      _cameraEuler.set(0, camera.rotation.y, 0);
      _direction.applyEuler(_cameraEuler);
    } else {
      // Top-down — absolute directions
      _direction.z = (backward ? 1 : 0) - (forward ? 1 : 0);
      _direction.x = (left ? 1 : 0) - (right ? 1 : 0);
      _direction.normalize().multiplyScalar(speed);
    }

    // Preserve Y velocity for gravity
    const currentVel = bodyRef.current.linvel();
    bodyRef.current.setLinvel({ x: _direction.x, y: currentVel.y, z: _direction.z }, true);

    const isMoving = _direction.lengthSq() > 0.01;
    const time = state.clock.getElapsedTime();

    if (characterRef.current) {
      if (isMoving) {
        const targetRotation = Math.atan2(_direction.x, _direction.z);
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
    _playerVec.set(pos.x, pos.y, pos.z);

    // Smooth the player position to reduce vibration (frame‑rate independent)
    const posDamp = 1 - Math.pow(0.0001, delta);
    smoothedPos.current.lerp(_playerVec, posDamp);

    if (cameraMode === 'firstPerson') {
      _targetPos.copy(smoothedPos.current).add(_frontVector.set(0, 1.6, 0));
      camera.position.copy(_targetPos);
      if (characterRef.current) {
        _lookDir.set(0, 0, 1).applyEuler(_cameraEuler.set(0, characterRef.current.rotation.y, 0));
        camera.lookAt(_targetPos.clone().add(_lookDir));
      }
    } else if (cameraMode === 'thirdPerson') {
      _idealOffset.set(0, 10, 14);
      _targetPos.copy(smoothedPos.current).add(_idealOffset);

      // Raycast from player to ideal camera position to avoid building occlusion
      _rayDir.copy(_targetPos).sub(smoothedPos.current).normalize();
      const maxDist = _targetPos.distanceTo(smoothedPos.current);

      _rayOrigin.copy(smoothedPos.current).add(_frontVector.set(0, 1.5, 0));
      raycasterRef.current.set(_rayOrigin, _rayDir);
      raycasterRef.current.far = maxDist;
      raycasterRef.current.near = 0.5;

      const intersects = raycasterRef.current.intersectObjects(scene.children, true);
      let hitBuilding = false;

      for (const hit of intersects) {
        // Only consider building‑like meshes (those that cast shadows and are tall)
        if (
          hit.distance < maxDist &&
          hit.distance > 1.5 &&
          hit.object instanceof THREE.Mesh &&
          hit.object.castShadow
        ) {
          // Place camera just before the obstruction
          _targetPos.copy(smoothedPos.current)
            .add(_frontVector.set(0, 1.5, 0))
            .add(_rayDir.multiplyScalar(hit.distance - 0.8));
          // Ensure camera stays above player
          _targetPos.y = Math.max(_targetPos.y, smoothedPos.current.y + 3);
          hitBuilding = true;
          break;
        }
      }

      const camDamp = 1 - Math.pow(0.005, delta);
      camera.position.lerp(_targetPos, camDamp);
      camera.lookAt(_rayOrigin.copy(smoothedPos.current).add(_frontVector.set(0, 1.5, 0)));
    } else if (cameraMode === 'topDown') {
      _targetPos.copy(smoothedPos.current).add(_frontVector.set(0, 30, 0.01));
      const camDamp = 1 - Math.pow(0.005, delta);
      camera.position.lerp(_targetPos, camDamp);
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
