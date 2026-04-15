import { useState } from 'react';
import { Text, Html } from '@react-three/drei';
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
      <RigidBody type="fixed" colliders="cuboid">
        <group
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onClick={(e) => { e.stopPropagation(); onSelect(section); }}
        >
          {/* Post/Stand */}
          <mesh position={[0, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 1.5, 8]} />
            <meshStandardMaterial color="#4b5563" />
          </mesh>
          
          {/* Board */}
          <mesh position={[0, 1.8, 0]} castShadow>
            <boxGeometry args={[2.5, 1.2, 0.15]} />
            <meshStandardMaterial 
              color={hovered ? '#ffffff' : section.color} 
              emissive={section.color}
              emissiveIntensity={hovered ? 0.4 : 0.1}
            />
          </mesh>

          {/* Inner Display Area */}
          <mesh position={[0, 1.8, 0.08]}>
            <planeGeometry args={[2.3, 1.0]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>

          <Text
            position={[0, 1.8, 0.09]}
            fontSize={0.25}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
            maxWidth={2.2}
            textAlign="center"
          >
            {section.title}
          </Text>
        </group>
      </RigidBody>

      {hovered && (
        <Html position={[0, 2.7, 0]} center>
          <div className="bg-black/90 text-white px-3 py-1.5 rounded-md text-sm whitespace-nowrap border border-white/20 shadow-lg backdrop-blur-sm pointer-events-none transition-all duration-200">
            Click to read {section.title}
          </div>
        </Html>
      )}
    </group>
  );
}
