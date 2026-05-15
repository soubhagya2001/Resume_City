import { Canvas } from '@react-three/fiber';
import { KeyboardControls } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Player } from './Player';
import { Vehicle } from './Vehicles';
import { City, type EnvironmentMode } from './City.tsx';
import { InteractiveObject } from './InteractiveObject';
import { resumeData, ResumeSection } from '../data/resumeData';
import { ProjectFarmWorld } from './project-farm/ProjectFarmWorld';

export type WorldMode = 'city' | 'project-farm';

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
          <Player key={`player-${worldMode}`} cameraMode={cameraMode} worldMode={worldMode} />

          {worldMode === 'city' ? (
            <>
              {/* Vehicles — cars, motorcycles, bicycles */}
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

              {resumeData.map((section) => (
                <InteractiveObject
                  key={section.id}
                  section={section}
                  onSelect={onSelectSection}
                />
              ))}
            </>
          ) : (
            <ProjectFarmWorld githubUsername={githubUsername} onReturnToCity={onReturnToCity} />
          )}
        </Physics>
      </Canvas>
    </KeyboardControls>
  );
}
