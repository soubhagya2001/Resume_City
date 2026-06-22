import { Canvas } from '@react-three/fiber';
import { KeyboardControls, Text } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Player } from './Player';
import { Vehicle } from './Vehicles';
import { City, type EnvironmentMode } from './City.tsx';
import { InteractiveObject } from './InteractiveObject';
import { resumeData, ResumeSection } from '../data/resumeData';
import { ProjectFarmWorld } from './project-farm/ProjectFarmWorld';
import { CITY_BOUNDARY } from './city/constants';

export type WorldMode = 'city' | 'project-farm';

const FARM_WORLD_OFFSET_X = 108;
const CITY_GATE_X = CITY_BOUNDARY - 1.5;

interface ExperienceProps {
  onSelectSection: (section: ResumeSection) => void;
  cameraMode: 'firstPerson' | 'thirdPerson' | 'topDown';
  environmentMode: EnvironmentMode;
  worldMode: WorldMode;
  githubUsername: string;
  onEnterProjectFarm: () => void;
  onReturnToCity: () => void;
}

/* ─── Vehicle layout around the city ─── */
const VEHICLES = [
  { id: 'car-sedan',       type: 'car' as const,        position: [11, 2, -26] as [number, number, number],   rotation: 1.55,          color: '#e74c3c' },
  { id: 'car-blue',        type: 'car' as const,        position: [-13, 2, 25] as [number, number, number],  rotation: Math.PI / 2, color: '#3498db' },
  { id: 'motorcycle-red',  type: 'motorcycle' as const, position: [-25, 0.5, -8] as [number, number, number],  rotation: Math.PI,     color: '#e74c3c' },
  { id: 'motorcycle-black',type: 'motorcycle' as const, position: [25, 0.5, 15] as [number, number, number],   rotation: 0,           color: '#2d3436' },
  { id: 'bicycle-blue',    type: 'bicycle' as const,    position: [25, 0.4, -5] as [number, number, number],   rotation: Math.PI / 4, color: '#3498db' },
  { id: 'bicycle-green',   type: 'bicycle' as const,    position: [-6, 0.4, 15] as [number, number, number],   rotation: -Math.PI / 3,color: '#27ae60' },
];

export function Experience({
  onSelectSection,
  cameraMode,
  environmentMode,
  worldMode,
  githubUsername,
  onEnterProjectFarm,
  onReturnToCity,
}: ExperienceProps) {
  return (
    <KeyboardControls
      map={[
        { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
        { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
        { name: 'left', keys: ['ArrowLeft', 'KeyA'] },
        { name: 'right', keys: ['ArrowRight', 'KeyD'] },
        { name: 'jump', keys: ['Space'] },
        { name: 'view', keys: ['KeyV'] },
      ]}
    >
      <Canvas shadows camera={{ fov: 45 }}>
        <Physics>
          <Player
            key={`player-${worldMode}`}
            cameraMode={cameraMode}
            worldMode={worldMode}
            spawnPosition={[52, 2, 0]}
            disableCityBoundary
          />

          {VEHICLES.map((v) => (
            <Vehicle
              key={v.id}
              id={v.id}
              type={v.type}
              position={v.position}
              rotation={v.rotation}
              color={v.color}
              cameraMode={cameraMode}
            />
          ))}

          <City environmentMode={environmentMode} onEnterProjectFarm={onEnterProjectFarm} />

          {/* City Gate arch */}
          <group position={[CITY_GATE_X, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh position={[-3.6, 2.8, 0]} castShadow>
              <boxGeometry args={[0.8, 5.6, 0.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh position={[-3.6, 5.8, 0]} castShadow>
              <boxGeometry args={[1.0, 0.3, 1.0]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <mesh position={[-3.6, 6.1, 0]} castShadow>
              <boxGeometry args={[0.7, 0.3, 0.7]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <mesh position={[3.6, 2.8, 0]} castShadow>
              <boxGeometry args={[0.8, 5.6, 0.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh position={[3.6, 5.8, 0]} castShadow>
              <boxGeometry args={[1.0, 0.3, 1.0]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <mesh position={[3.6, 6.1, 0]} castShadow>
              <boxGeometry args={[0.7, 0.3, 0.7]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <mesh position={[0, 5.6, 0]} rotation={[0, 0, 0]} castShadow>
              <torusGeometry args={[3.6, 0.3, 8, 24, Math.PI]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh position={[0, 9.2, 0]} castShadow>
              <boxGeometry args={[0.5, 0.5, 0.6]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <Text position={[0, 10.1, 0.5]} fontSize={0.3} color="#f1f5f9" anchorX="center" anchorY="middle" font={undefined}>
              CITY GATE
            </Text>
          </group>

          <ProjectFarmWorld
            githubUsername={githubUsername}
            onReturnToCity={onReturnToCity}
            worldOffsetX={FARM_WORLD_OFFSET_X}
            embedded
          />

          {resumeData.map((section) => (
            <InteractiveObject key={section.id} section={section} onSelect={onSelectSection} />
          ))}
        </Physics>
      </Canvas>
    </KeyboardControls>
  );
}
