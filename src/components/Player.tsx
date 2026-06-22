import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useKeyboardControls } from '@react-three/drei';
import { RigidBody, RapierRigidBody } from '@react-three/rapier';
import { releaseProxy, wrap, type Remote } from 'comlink';
import { useGameStore } from '../store';
import { getTouchInput } from '../utils/touchInput';
import type {
  VehicleSpatialNode,
  VehicleSpatialWorkerApi,
} from '../workers/vehicleSpatial.worker';

interface PlayerProps {
  cameraMode: 'firstPerson' | 'thirdPerson' | 'topDown';
  worldMode: 'city' | 'project-farm';
  spawnPosition?: [number, number, number];
  disableCityBoundary?: boolean;
}

const CITY_BOUNDARY = 56;
const VEHICLE_INTERACT_DISTANCE = 5;
const VEHICLE_DISTANCE_HYSTERESIS = 0.75;
const WHEEL_ORBIT_SENSITIVITY = 0.0022;
const DRAG_ORBIT_SENSITIVITY = 0.004;
const DRAG_PITCH_SENSITIVITY = 0.0025;

// Reusable objects for useFrame (avoids GC lag)
const _playerVec = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _frontVector = new THREE.Vector3();
const _sideVector = new THREE.Vector3();
const _cameraForward = new THREE.Vector3();
const _cameraRight = new THREE.Vector3();
const _upVector = new THREE.Vector3(0, 1, 0);
const _cameraEuler = new THREE.Euler();
const _lookDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _idealOffset = new THREE.Vector3();
const _orbitAxis = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();

type BVHGeometry = THREE.BufferGeometry & {
  computeBoundsTree?: () => void;
  disposeBoundsTree?: () => void;
  boundsTree?: unknown;
};

export function Player({
  cameraMode,
  worldMode,
  spawnPosition = [0, 2, 0],
  disableCityBoundary = false,
}: PlayerProps) {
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
  const cameraFocusPos = useRef(new THREE.Vector3(0, 2, 0));
  const lastStableY = useRef(2);
  const wasAirborneRef = useRef(false);

  // Raycaster for camera collision
  const raycasterRef = useRef(new THREE.Raycaster());

  // Reduced-frequency updates to avoid frame-time spikes
  const playerSyncElapsed = useRef(0);
  const nearestVehicleElapsed = useRef(0);
  const occlusionElapsed = useRef(0.12);
  const occludersInitialized = useRef(false);
  const occludedCamTarget = useRef(new THREE.Vector3(0, 10, 14));
  const cameraOccludersRef = useRef<THREE.Mesh[]>([]);
  const orbitYawRef = useRef(0);
  const orbitPitchRef = useRef(-0.14);
  const spatialWorkerRef = useRef<Worker | null>(null);
  const spatialApiRef = useRef<Remote<VehicleSpatialWorkerApi> | null>(null);
  const nearestQueryInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });
  // DEBUG: disable occlusion-based camera adjustments to avoid jitter/occluder bugs
  const DISABLE_OCCLUSION = true;

  const controlMode = useGameStore(state => state.controlMode);
  const activeVehicleId = useGameStore(state => state.activeVehicleId);
  const setPlayerPosition = useGameStore(state => state.setPlayerPosition);
  const setNearestVehicle = useGameStore(state => state.setNearestVehicle);
  const setPlayerFacingYaw = useGameStore(state => state.setPlayerFacingYaw);

  useEffect(() => {
    mountedRef.current = true;

    const worker = new Worker(new URL('../workers/vehicleSpatial.worker.ts', import.meta.url), {
      type: 'module',
    });

    spatialWorkerRef.current = worker;
    spatialApiRef.current = wrap<VehicleSpatialWorkerApi>(worker);

    return () => {
      mountedRef.current = false;
      nearestQueryInFlightRef.current = false;

      if (spatialApiRef.current) {
        spatialApiRef.current[releaseProxy]();
      }

      spatialApiRef.current = null;
      spatialWorkerRef.current?.terminate();
      spatialWorkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      cameraOccludersRef.current.forEach((mesh) => {
        const geometry = mesh.geometry as BVHGeometry;
        geometry.disposeBoundsTree?.();
      });
      cameraOccludersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      orbitYawRef.current += e.deltaY * WHEEL_ORBIT_SENSITIVITY;
      orbitYawRef.current = THREE.MathUtils.euclideanModulo(orbitYawRef.current, Math.PI * 2);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!(e.target instanceof Element) || !e.target.closest('canvas')) return;

      dragStateRef.current.active = true;
      dragStateRef.current.pointerId = e.pointerId;
      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.active || dragStateRef.current.pointerId !== e.pointerId) return;

      const dx = e.clientX - dragStateRef.current.lastX;
      const dy = e.clientY - dragStateRef.current.lastY;

      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.lastY = e.clientY;

      orbitYawRef.current -= dx * DRAG_ORBIT_SENSITIVITY;
      orbitYawRef.current = THREE.MathUtils.euclideanModulo(orbitYawRef.current, Math.PI * 2);

      orbitPitchRef.current = THREE.MathUtils.clamp(
        orbitPitchRef.current + dy * DRAG_PITCH_SENSITIVITY,
        -0.48,
        0.18,
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragStateRef.current.pointerId !== e.pointerId) return;
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = -1;
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useFrame((state, delta) => {
    if (!bodyRef.current) return;

    // Clamp delta so occasional long frames do not cause motion bursts.
    const dt = Math.min(delta, 0.05);
    const playerSyncInterval = worldMode === 'project-farm' ? 1 / 15 : 1 / 30;

    const pos = bodyRef.current.translation();

    // Sync player position at a lower rate to reduce store update pressure.
    playerSyncElapsed.current += dt;
    if (playerSyncElapsed.current >= playerSyncInterval) {
      setPlayerPosition([pos.x, pos.y, pos.z]);
      playerSyncElapsed.current = 0;
    }

    // Find nearest vehicle at a lower frequency (enough for UI prompts).
    nearestVehicleElapsed.current += dt;
    if (nearestVehicleElapsed.current >= 0.18) {
      if (worldMode === 'city') {
        const vehiclePositions = useGameStore.getState().vehiclePositions;
        const commitNearestResult = (bestId: string | null, bestDist: number, bestType: string | null) => {
          const prevNearest = useGameStore.getState().nearestVehicleId;
          const prevDist = useGameStore.getState().nearestVehicleDistance;

          const wasNear = prevDist < VEHICLE_INTERACT_DISTANCE;
          const nowNear = bestDist < VEHICLE_INTERACT_DISTANCE;
          const crossedNearThreshold =
            (wasNear && bestDist > VEHICLE_INTERACT_DISTANCE + VEHICLE_DISTANCE_HYSTERESIS) ||
            (!wasNear && bestDist < VEHICLE_INTERACT_DISTANCE - VEHICLE_DISTANCE_HYSTERESIS);

          const shouldCommitNearest =
            bestId !== prevNearest ||
            crossedNearThreshold ||
            (nowNear && Math.abs(bestDist - prevDist) > 0.9);

          if (shouldCommitNearest) {
            setNearestVehicle(bestId, bestDist, bestType);
          }
        };

        const nodes: VehicleSpatialNode[] = Object.entries(vehiclePositions).map(([id, vehiclePos]) => ({
          id,
          x: vehiclePos[0],
          z: vehiclePos[2],
          type: id.split('-')[0] ?? null,
        }));

        const spatialApi = spatialApiRef.current;
        if (spatialApi && !nearestQueryInFlightRef.current) {
          nearestQueryInFlightRef.current = true;

          void spatialApi
            .findNearest(nodes, pos.x, pos.z, CITY_BOUNDARY * 2)
            .then((result) => {
              if (!mountedRef.current) return;
              commitNearestResult(result.id, result.distance, result.type);
            })
            .catch(() => {
              _playerVec.set(pos.x, pos.y, pos.z);
              let fallbackId: string | null = null;
              let fallbackDist = Infinity;
              for (const [vid, vpos] of Object.entries(vehiclePositions)) {
                _targetPos.set(...vpos);
                const d = _playerVec.distanceTo(_targetPos);
                if (d < fallbackDist) {
                  fallbackDist = d;
                  fallbackId = vid;
                }
              }

              commitNearestResult(fallbackId, fallbackDist, fallbackId ? fallbackId.split('-')[0] ?? null : null);
            })
            .finally(() => {
              nearestQueryInFlightRef.current = false;
            });
        }
      }

      nearestVehicleElapsed.current = 0;
    }

    // Safety: reset if fallen
    if (pos.y < -10) {
      bodyRef.current.setTranslation({ x: spawnPosition[0], y: spawnPosition[1] + 1, z: spawnPosition[2] }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Boundary clamping
    if (!disableCityBoundary && worldMode === 'city') {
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

    const { forward: kF, backward: kB, left: kL, right: kR } = getKeys();
    const touch = getTouchInput();
    const hasTouchInput = Math.abs(touch.moveX) > 0.05 || Math.abs(touch.moveY) > 0.05;

    // Movement
    const speed = pos.x > CITY_BOUNDARY + 8 ? 10 : 8;
    _direction.set(0, 0, 0);

    if (hasTouchInput) {
      if (cameraMode === 'thirdPerson') {
        _cameraForward.set(0, 0, -1).applyAxisAngle(_upVector, orbitYawRef.current);
        _cameraRight.set(1, 0, 0).applyAxisAngle(_upVector, orbitYawRef.current);
      } else {
        camera.getWorldDirection(_cameraForward);
        _cameraForward.y = 0;
        if (_cameraForward.lengthSq() < 0.0001) _cameraForward.set(0, 0, -1);
        _cameraForward.normalize();
        _cameraRight.crossVectors(_cameraForward, _upVector).normalize();
      }

      _direction
        .addScaledVector(_cameraForward, -touch.moveY)
        .addScaledVector(_cameraRight, touch.moveX);

      if (_direction.lengthSq() > 0.0001) {
        _direction.normalize().multiplyScalar(speed);
      }
    } else if (cameraMode === 'firstPerson' || cameraMode === 'thirdPerson') {
      const forwardInput = (kF ? 1 : 0) - (kB ? 1 : 0);
      const sideInput = (kR ? 1 : 0) - (kL ? 1 : 0);

      if (forwardInput !== 0 || sideInput !== 0) {
        if (cameraMode === 'thirdPerson') {
          _cameraForward.set(0, 0, -1).applyAxisAngle(_upVector, orbitYawRef.current);
          _cameraRight.set(1, 0, 0).applyAxisAngle(_upVector, orbitYawRef.current);
        } else {
          camera.getWorldDirection(_cameraForward);
          _cameraForward.y = 0;
          if (_cameraForward.lengthSq() < 0.0001) _cameraForward.set(0, 0, -1);
          _cameraForward.normalize();
          _cameraRight.crossVectors(_cameraForward, _upVector).normalize();
        }

        _direction
          .addScaledVector(_cameraForward, forwardInput)
          .addScaledVector(_cameraRight, sideInput);

        if (_direction.lengthSq() > 0.0001) {
          _direction.normalize().multiplyScalar(speed);
        }
      }
    } else {
      // Top-down — absolute directions (keyboard only)
      _direction.z = (kB ? 1 : 0) - (kF ? 1 : 0);
      _direction.x = (kL ? 1 : 0) - (kR ? 1 : 0);
      if (_direction.lengthSq() > 0.0001) {
        _direction.normalize().multiplyScalar(speed);
      }
    }

    // Preserve Y velocity for gravity and smooth X/Z acceleration.
    const currentVel = bodyRef.current.linvel();
    const isMoving = _direction.lengthSq() > 0.01;
    const velBlend = 1 - Math.exp(-(isMoving ? 50 : 60) * dt);
    _desiredVel.set(_direction.x, currentVel.y, _direction.z);

    bodyRef.current.setLinvel({
      x: THREE.MathUtils.lerp(currentVel.x, _desiredVel.x, velBlend),
      y: currentVel.y,
      z: THREE.MathUtils.lerp(currentVel.z, _desiredVel.z, velBlend),
    }, true);

    const time = state.clock.getElapsedTime();

    if (characterRef.current) {
      if (isMoving) {
        const targetRotation = Math.atan2(_direction.x, _direction.z);
        const currentRotation = characterRef.current.rotation.y;
        let diff = targetRotation - currentRotation;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        characterRef.current.rotation.y += diff * (1 - Math.exp(-18 * dt));

        const walkSpeed = 15;
        const walkAngle = 0.6;
        if (leftLegRef.current) leftLegRef.current.rotation.x = Math.sin(time * walkSpeed) * walkAngle;
        if (rightLegRef.current) rightLegRef.current.rotation.x = Math.sin(time * walkSpeed + Math.PI) * walkAngle;
        if (leftArmRef.current) leftArmRef.current.rotation.x = Math.sin(time * walkSpeed + Math.PI) * walkAngle;
        if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(time * walkSpeed) * walkAngle;
        if (visualBodyRef.current) visualBodyRef.current.position.y = Math.abs(Math.sin(time * walkSpeed)) * 0.05;
      } else {
        const breathe = Math.sin(time * 2) * 0.02;
        if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, 0.1);
        if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, 0.1);
        if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0, 0.1);
        if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0, 0.1);
        if (visualBodyRef.current) visualBodyRef.current.position.y = THREE.MathUtils.lerp(visualBodyRef.current.position.y, breathe, 0.1);
      }

      setPlayerFacingYaw(characterRef.current.rotation.y);
    }

    // ─── CAMERA ── Smooth, delta‑based damping with vertical anti-jitter ───
    cameraFocusPos.current.x = THREE.MathUtils.lerp(
      cameraFocusPos.current.x,
      pos.x,
      1 - Math.exp(-22 * dt),
    );
    cameraFocusPos.current.z = THREE.MathUtils.lerp(
      cameraFocusPos.current.z,
      pos.z,
      1 - Math.exp(-22 * dt),
    );

    // CRITICAL: Industry-standard fix for camera bob - completely lock Y while grounded
    // Only allow Y updates during airborne states (jumping/falling)
    // This is the approach used in Minecraft, Counter-Strike, etc.
    const isGrounded = Math.abs(currentVel.y) < 0.12;
    
    // DEBUG: Throttled logging to analyze vibration issue
    if (isMoving && Math.random() < 0.05) {
      console.log(`[Player Debug] velY: ${currentVel.y.toFixed(3)}, isGrounded: ${isGrounded}, pos.y: ${pos.y.toFixed(3)}, lastStableY: ${lastStableY.current.toFixed(3)}`);
    }

    if (isGrounded) {
      // Just landed - capture stable Y position
      if (wasAirborneRef.current) {
        lastStableY.current = pos.y;
        wasAirborneRef.current = false;
      }
      // LOCK Y: Completely ignore vertical body movements while grounded
      // This prevents any oscillation from physics or walking animation
      cameraFocusPos.current.y = lastStableY.current;
    } else {
      // Airborne: allow Y to update with smooth damping for jump/fall
      if (!wasAirborneRef.current) {
        lastStableY.current = pos.y;
        wasAirborneRef.current = true;
      }
      const yDamp = 1 - Math.exp(-6 * dt);
      cameraFocusPos.current.y = THREE.MathUtils.lerp(cameraFocusPos.current.y, pos.y, yDamp);
    }

    if (cameraMode === 'firstPerson') {
      _targetPos.copy(cameraFocusPos.current).add(_frontVector.set(0, 1.6, 0));
      camera.position.copy(_targetPos);
      if (characterRef.current) {
        _lookDir.set(0, 0, 1).applyEuler(_cameraEuler.set(0, characterRef.current.rotation.y, 0));
        _lookTarget.copy(_targetPos).add(_lookDir);
        camera.lookAt(_lookTarget);
      }
    } else if (cameraMode === 'thirdPerson') {
      _idealOffset.set(0, 10, 14);
      _idealOffset.applyAxisAngle(_upVector, orbitYawRef.current);
      _orbitAxis.crossVectors(_idealOffset, _upVector).normalize();
      _idealOffset.applyAxisAngle(_orbitAxis, orbitPitchRef.current);
      _targetPos.copy(cameraFocusPos.current).add(_idealOffset);

      // Build occluder list once; city geometry is static during gameplay.
      if (!occludersInitialized.current) {
        if (DISABLE_OCCLUSION) {
          cameraOccludersRef.current = [];
          occludersInitialized.current = true;
        } else {
          const nextOccluders: THREE.Mesh[] = [];
          scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.userData?.cameraOccluder) {
              const geometry = obj.geometry as BVHGeometry;
              if (!geometry.boundsTree) {
                geometry.computeBoundsTree?.();
              }
              nextOccluders.push(obj);
            }
          });
          cameraOccludersRef.current = nextOccluders;
          occludersInitialized.current = true;
        }
      }

      let occluded = false;
      // Run expensive occlusion checks at lower frequency to avoid stutter.
      occlusionElapsed.current += dt;
      if (occlusionElapsed.current >= 0.12) {
        const rayTargets = cameraOccludersRef.current;

        if (rayTargets.length > 0) {
          _rayDir.copy(_targetPos).sub(cameraFocusPos.current).normalize();
          const maxDist = _targetPos.distanceTo(cameraFocusPos.current);

          _rayOrigin.copy(cameraFocusPos.current).add(_frontVector.set(0, 1.5, 0));
          raycasterRef.current.set(_rayOrigin, _rayDir);
          raycasterRef.current.far = maxDist;
          raycasterRef.current.near = 0.5;

          const intersects = raycasterRef.current.intersectObjects(rayTargets, false);

          for (const hit of intersects) {
            if (hit.distance < maxDist && hit.distance > 1.5) {
              occludedCamTarget.current
                .copy(cameraFocusPos.current)
                .add(_frontVector.set(0, 1.5, 0))
                .add(_rayDir.multiplyScalar(hit.distance - 0.8));
              occludedCamTarget.current.y = Math.max(occludedCamTarget.current.y, cameraFocusPos.current.y + 3);
              occluded = true;
              break;
            }
          }

          if (!occluded) {
            occludedCamTarget.current.copy(_targetPos);
          }
        } else {
          occludedCamTarget.current.copy(_targetPos);
        }

        occlusionElapsed.current = 0;
      }

      if (DISABLE_OCCLUSION) {
        camera.position.copy(_targetPos);
      } else {
        _targetPos.copy(occludedCamTarget.current);
        const camDamp = 1 - Math.exp(-12 * dt);
        camera.position.lerp(_targetPos, camDamp);
      }
      camera.lookAt(_rayOrigin.copy(cameraFocusPos.current).add(_frontVector.set(0, 1.5, 0)));
    } else if (cameraMode === 'topDown') {
      _targetPos.copy(cameraFocusPos.current).add(_frontVector.set(0, 30, 0.01));
      camera.position.copy(_targetPos);
      camera.lookAt(cameraFocusPos.current);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      colliders="cuboid"
      mass={1}
      position={spawnPosition}
      linearDamping={3.5}
      angularDamping={8}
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
