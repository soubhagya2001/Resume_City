import { useState } from 'react';
import { Text, Float, Html } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import { ResumeSection } from '../data/resumeData';

interface InteractiveObjectProps {
  section: ResumeSection;
  onSelect: (section: ResumeSection) => void;
}

export function InteractiveObject({ section, onSelect }: InteractiveObjectProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={section.position}>
      <RigidBody type="fixed" colliders="hull">
        <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
          <mesh
            onPointerOver={() => setHovered(true)}
            onPointerOut={() => setHovered(false)}
            onClick={() => onSelect(section)}
          >
            {section.type === 'experience' && <boxGeometry args={[3, 5, 3]} />}
            {section.type === 'skills' && <octahedronGeometry args={[2]} />}
            {section.type === 'projects' && <torusKnotGeometry args={[1.5, 0.5, 128, 16]} />}
            {section.type === 'education' && <cylinderGeometry args={[1.5, 1.5, 4, 32]} />}
            {section.type === 'contact' && <sphereGeometry args={[2, 32, 32]} />}
            
            <meshStandardMaterial 
              color={hovered ? '#ffffff' : section.color} 
              emissive={section.color}
              emissiveIntensity={hovered ? 0.5 : 0.2}
            />
          </mesh>
        </Float>
      </RigidBody>

      <Text
        position={[0, 4, 0]}
        fontSize={0.8}
        color="white"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor="#000000"
      >
        {section.title}
      </Text>

      {hovered && (
        <Html position={[0, 2, 0]} center>
          <div className="bg-black/80 text-white px-3 py-1 rounded-full text-xs whitespace-nowrap border border-white/20 backdrop-blur-sm">
            Click to explore
          </div>
        </Html>
      )}
    </group>
  );
}
