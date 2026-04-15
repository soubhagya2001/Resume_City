import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Lightweight fluffy grass using instanced simple planes with a custom vertex shader
 * for wind animation. No external GLB needed — purely procedural and GPU-friendly.
 */

const grassVertexShader = `
  uniform float uTime;
  uniform float uWindStrength;
  attribute float aOffset;
  attribute float aScale;
  attribute float aAngle;
  varying vec2 vUv;
  varying float vHeight;

  void main() {
    vUv = uv;
    
    // Transform position by instance matrix
    vec4 mvPosition = instanceMatrix * vec4(position, 1.0);
    
    // Calculate height factor (the tip sways more)
    vHeight = clamp(position.y, 0.0, 1.0);
    
    // Wind displacement — sine wave with variation per blade
    float windX = sin(uTime * 1.5 + mvPosition.x * 0.3 + aOffset * 6.28) * uWindStrength * vHeight * vHeight;
    float windZ = cos(uTime * 1.2 + mvPosition.z * 0.4 + aOffset * 3.14) * uWindStrength * 0.5 * vHeight * vHeight;
    
    mvPosition.x += windX;
    mvPosition.z += windZ;
    
    vec4 modelViewPosition = modelViewMatrix * mvPosition;
    gl_Position = projectionMatrix * modelViewPosition;
  }
`;

const grassFragmentShader = `
  varying vec2 vUv;
  varying float vHeight;
  
  void main() {
    // Gradient from dark base to lighter tip
    vec3 baseColor = vec3(0.12, 0.28, 0.08);
    vec3 tipColor = vec3(0.40, 0.75, 0.25);
    vec3 color = mix(baseColor, tipColor, vHeight);
    
    // Slight alpha fade at the very tip for softness
    float alpha = smoothstep(0.0, 0.15, 1.0 - vUv.y * 0.3);
    
    gl_FragColor = vec4(color, alpha);
  }
`;

function createGrassBladeGeometry(): THREE.BufferGeometry {
  // Simple quad-based blade (2 triangles)
  const geometry = new THREE.BufferGeometry();
  
  const vertices = new Float32Array([
    // Triangle 1
    -0.05, 0.0, 0.0,
     0.05, 0.0, 0.0,
    -0.02, 0.5, 0.0,
    // Triangle 2
     0.05, 0.0, 0.0,
     0.02, 0.5, 0.0,
    -0.02, 0.5, 0.0,
    // Triangle 3 (tip)
    -0.02, 0.5, 0.0,
     0.02, 0.5, 0.0,
     0.00, 0.8, 0.0,
  ]);
  
  const uvs = new Float32Array([
    0.0, 0.0,
    1.0, 0.0,
    0.0, 0.6,
    1.0, 0.0,
    1.0, 0.6,
    0.0, 0.6,
    0.0, 0.6,
    1.0, 0.6,
    0.5, 1.0,
  ]);
  
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  
  return geometry;
}

interface FluffyGrassProps {
  areaSize?: number;
  density?: number;
  avoidZones?: { x: number; z: number; radius: number }[];
}

const EMPTY_ZONES: { x: number; z: number; radius: number }[] = [];

export function FluffyGrass({ areaSize = 100, density = 8000, avoidZones = EMPTY_ZONES }: FluffyGrassProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  
  const geometry = useMemo(() => createGrassBladeGeometry(), []);
  
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: grassVertexShader,
      fragmentShader: grassFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 0.3 },
      },
      side: THREE.DoubleSide,
      transparent: true,
    });
  }, []);
  
  // Default avoid zones: roads at x/z = -20, 0, 20 with width ~4, plus building areas
  const defaultAvoidZones = useMemo(() => [
    // Roads (vertical)
    { x: -20, z: 0, radius: 3.5 },
    { x: 0, z: 0, radius: 3.5 },
    { x: 20, z: 0, radius: 3.5 },
    // Buildings
    { x: -15, z: -15, radius: 6 },
    { x: 15, z: -15, radius: 5 },
    { x: 15, z: 15, radius: 7 },
    { x: -15, z: 15, radius: 5 },
    // Park fountain
    { x: -30, z: -30, radius: 5 },
    ...avoidZones,
  ], [avoidZones]);

  const { offsets, scales, angles } = useMemo(() => {
    const o = new Float32Array(density);
    const s = new Float32Array(density);
    const a = new Float32Array(density);
    for (let i = 0; i < density; i++) {
      o[i] = Math.random();
      s[i] = 0.5 + Math.random() * 1.0;
      a[i] = Math.random() * Math.PI * 2;
    }
    return { offsets: o, scales: s, angles: a };
  }, [density]);

  useEffect(() => {
    if (!meshRef.current) return;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const halfArea = areaSize / 2;
    
    let placed = 0;
    let attempts = 0;
    const maxAttempts = density * 3;
    
    while (placed < density && attempts < maxAttempts) {
      attempts++;
      const x = (Math.random() - 0.5) * areaSize;
      const z = (Math.random() - 0.5) * areaSize;
      
      // Check if on a road (horizontal roads at z = -20, 0, 20)
      const onHRoad = [-20, 0, 20].some(rz => Math.abs(z - rz) < 3.5 && Math.abs(x) < 50);
      const onVRoad = [-20, 0, 20].some(rx => Math.abs(x - rx) < 3.5 && Math.abs(z) < 50);
      
      if (onHRoad || onVRoad) continue;
      
      // Check avoid zones
      const inAvoidZone = defaultAvoidZones.some(zone => {
        const dx = x - zone.x;
        const dz = z - zone.z;
        return Math.sqrt(dx * dx + dz * dz) < zone.radius;
      });
      if (inAvoidZone) continue;

      position.set(x, 0, z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angles[placed]);
      const s = scales[placed];
      scale.set(s, s * (0.8 + Math.random() * 0.6), s);
      
      matrix.compose(position, quaternion, scale);
      meshRef.current.setMatrixAt(placed, matrix);
      placed++;
    }
    
    // If we couldn't place all, that's fine
    meshRef.current.count = placed;
    meshRef.current.instanceMatrix.needsUpdate = true;
    
    // Set instance attributes
    geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 1));
    geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    geometry.setAttribute('aAngle', new THREE.InstancedBufferAttribute(angles, 1));
  }, [areaSize, density, defaultAvoidZones, scales, offsets, angles, geometry]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, density]}
      frustumCulled={false}
    />
  );
}
