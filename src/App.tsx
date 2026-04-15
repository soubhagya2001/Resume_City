/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Experience } from './components/Experience';
import { Minimap } from './components/Minimap';
import { type EnvironmentMode } from './components/City.tsx';
import { ResumeSection } from './data/resumeData';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';
import { ScrollArea } from './components/ui/scroll-area';
import { motion, AnimatePresence } from 'motion/react';
import { useGameStore } from './store';

const RIDE_DISTANCE = 6;

export default function App() {
  const [selectedSection, setSelectedSection] = useState<ResumeSection | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [cameraMode, setCameraMode] = useState<'firstPerson' | 'thirdPerson' | 'topDown'>('thirdPerson');
  const [environmentMode, setEnvironmentMode] = useState<EnvironmentMode>('day');
  const [showSettings, setShowSettings] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement | null>(null);
  const settingsPanelRef = useRef<HTMLDivElement | null>(null);
  
  const [progress, setProgress] = useState(0);
  
  useEffect(() => {
    const duration = 1800; // 1.8 seconds loading screen
    const interval = 30;
    const steps = duration / interval;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const nextProgress = Math.min((currentStep / steps) * 100, 100);
      setProgress(nextProgress);
      
      if (currentStep >= steps) {
        clearInterval(timer);
        setTimeout(() => {
          setIsLoaded(true);
          setShowInstructions(true);
        }, 400);
      }
    }, interval);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showSettings) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;

      if (settingsPanelRef.current?.contains(target)) return;
      if (settingsButtonRef.current?.contains(target)) return;

      setShowSettings(false);
    };

    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [showSettings]);

  const controlMode = useGameStore((state) => state.controlMode);
  const nearestVehicleDistance = useGameStore((state) => state.nearestVehicleDistance);
  const nearestVehicleType = useGameStore((state) => state.nearestVehicleType);
  const isNearVehicle = nearestVehicleDistance < RIDE_DISTANCE;

  // Cycle camera modes and handle vehicle interaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'v') {
        setCameraMode((prev) => {
          if (prev === 'firstPerson') return 'thirdPerson';
          if (prev === 'thirdPerson') return 'topDown';
          return 'firstPerson';
        });
      }
      if (e.key.toLowerCase() === 'f') {
        const game = useGameStore.getState();

        if (game.controlMode === 'player') {
          let targetVehicleId = game.nearestVehicleId;
          let targetDistance = game.nearestVehicleDistance;

          // Recompute nearest vehicle on key press for reliable bike/cycle boarding.
          if (!targetVehicleId || targetDistance > RIDE_DISTANCE) {
            const [px, py, pz] = game.playerPosition;
            for (const [vid, vpos] of Object.entries(game.vehiclePositions)) {
              const dx = vpos[0] - px;
              const dy = vpos[1] - py;
              const dz = vpos[2] - pz;
              const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
              if (dist < targetDistance) {
                targetDistance = dist;
                targetVehicleId = vid;
              }
            }
          }

          if (targetVehicleId && targetDistance < RIDE_DISTANCE) {
            const targetType = targetVehicleId.split('-')[0] ?? null;
            game.setNearestVehicle(targetVehicleId, targetDistance, targetType);
            game.setActiveVehicleId(targetVehicleId);
            game.setControlMode('vehicle');
          }
        } else if (game.controlMode === 'vehicle') {
          game.setActiveVehicleId(null);
          game.setControlMode('player');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Human-friendly vehicle name
  const vehicleLabel = nearestVehicleType
    ? nearestVehicleType.charAt(0).toUpperCase() + nearestVehicleType.slice(1)
    : 'Vehicle';

  return (
    <div className="relative w-full h-screen bg-[#f5f5f5] overflow-hidden font-sans selection:bg-[#ff6b6b] selection:text-white">
      {/* 3D Scene */}
      <Experience
        onSelectSection={setSelectedSection}
        cameraMode={cameraMode}
        environmentMode={environmentMode}
      />

      {/* Minimal Playful UI Overlay */}
      <div className="absolute top-8 left-8 z-10 pointer-events-none">
        <h1 className="text-4xl font-black tracking-tighter text-[#2d3436] drop-shadow-sm">
          JOHN DOE
        </h1>
        <p className="text-[#636e72] font-medium tracking-wide text-sm mt-1">
          INTERACTIVE PORTFOLIO
        </p>
      </div>

      <Minimap />

      <div className="absolute top-8 right-8 z-20 flex flex-col items-end gap-2">
        <div className="flex gap-2">
          {(['firstPerson', 'thirdPerson', 'topDown'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setCameraMode(mode)}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all shadow-sm ${
                cameraMode === mode
                  ? 'bg-[#ff6b6b] text-white scale-105'
                  : 'bg-white text-[#2d3436] hover:bg-[#f1f2f6]'
              }`}
            >
              {mode.replace(/([A-Z])/g, ' $1')}
            </button>
          ))}

          <button
            ref={settingsButtonRef}
            onClick={() => setShowSettings((v) => !v)}
            className="px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all shadow-sm bg-[#2d3436] text-white hover:bg-[#1f2426]"
          >
            Settings
          </button>
        </div>

        <AnimatePresence>
          {showSettings && (
            <motion.div
              ref={settingsPanelRef}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-[#e5e7eb] p-4 w-64"
            >
              <p className="text-[#2d3436] font-black text-xs uppercase tracking-wider mb-2">Environment</p>
              <div className="grid grid-cols-2 gap-2">
                {(['auto', 'day', 'evening', 'night'] as EnvironmentMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setEnvironmentMode(mode)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                      environmentMode === mode
                        ? 'bg-[#ff6b6b] text-white'
                        : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Vehicle Interaction Prompt */}
      <AnimatePresence>
        {controlMode === 'player' && isNearVehicle && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          >
            <div className="bg-white/90 backdrop-blur-sm px-6 py-3 rounded-full shadow-lg border-2 border-[#f1f2f6] flex items-center gap-3">
              <kbd className="w-8 h-8 bg-[#ff6b6b] text-white rounded-lg flex items-center justify-center font-bold shadow-sm">F</kbd>
              <span className="text-[#2d3436] font-bold tracking-wide">Ride {vehicleLabel}</span>
            </div>
          </motion.div>
        )}
        {controlMode === 'vehicle' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          >
            <div className="bg-white/90 backdrop-blur-sm px-6 py-3 rounded-full shadow-lg border-2 border-[#f1f2f6] flex items-center gap-3">
              <kbd className="w-8 h-8 bg-[#ff6b6b] text-white rounded-lg flex items-center justify-center font-bold shadow-sm">F</kbd>
              <span className="text-[#2d3436] font-bold tracking-wide">Exit Vehicle</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      <AnimatePresence>
        {!isLoaded && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.9, filter: 'blur(10px)' }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-white/80 backdrop-blur-md"
          >
            <div className="bg-white p-10 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] flex flex-col items-center gap-6 max-w-md text-center border-4 border-[#f1f2f6]">
              <h2 className="text-3xl font-black text-[#2d3436]">Building the City...</h2>
              <div className="w-full bg-gray-200 rounded-full h-4 mt-2">
                <div 
                  className="bg-[#ff6b6b] h-4 rounded-full transition-all duration-300" 
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[#636e72] font-medium font-mono border bg-gray-50 px-3 py-1 rounded">
                [{Math.round(progress)}%] Loading Assets
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instructions Overlay */}
      <AnimatePresence>
        {isLoaded && showInstructions && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, filter: 'blur(10px)' }}
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/20 backdrop-blur-sm"
          >
            <div className="bg-white p-10 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] flex flex-col items-center gap-8 max-w-md text-center border-4 border-[#f1f2f6]">
              <div>
                <h2 className="text-3xl font-black text-[#2d3436] mb-2">Ready to explore?</h2>
                <p className="text-[#636e72] font-medium">Use your keyboard to walk around and discover my experience.</p>
              </div>

              <div className="flex gap-6">
                <div className="flex flex-col items-center gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">W</kbd>
                    <div className="flex gap-1">
                      <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">A</kbd>
                      <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">S</kbd>
                      <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">D</kbd>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest mt-2">Move</span>
                </div>
                <div className="flex flex-col items-center gap-2 justify-end">
                  <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">F</kbd>
                  <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest mt-2">Ride</span>
                </div>
                <div className="flex flex-col items-center gap-2 justify-end">
                  <kbd className="w-12 h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">V</kbd>
                  <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest mt-2">View</span>
                </div>
              </div>

              <button
                onClick={() => setShowInstructions(false)}
                className="w-full py-4 bg-[#ff6b6b] hover:bg-[#ff5252] text-white rounded-2xl font-black text-lg tracking-wide transition-all hover:scale-[1.02] active:scale-[0.98] shadow-[0_8px_0_0_#ee5253]"
              >
                START
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resume Details Dialog */}
      <Dialog open={!!selectedSection} onOpenChange={(open) => !open && setSelectedSection(null)}>
        <DialogContent className="sm:max-w-[600px] bg-white border-0 rounded-[2rem] shadow-2xl p-0 overflow-hidden">
          <div className="h-32 w-full relative" style={{ backgroundColor: selectedSection?.color || '#ff6b6b' }}>
            <div className="absolute -bottom-10 left-8 w-20 h-20 bg-white rounded-2xl flex items-center justify-center shadow-lg rotate-3">
              <div className="w-12 h-12 rounded-full" style={{ backgroundColor: selectedSection?.color || '#ff6b6b' }} />
            </div>
          </div>

          <div className="p-8 pt-14">
            <DialogHeader>
              <DialogTitle className="text-3xl font-black text-[#2d3436]">
                {selectedSection?.title}
              </DialogTitle>
              <DialogDescription className="text-[#636e72] font-medium text-base mt-2">
                Exploring the {selectedSection?.type} section of my professional journey.
              </DialogDescription>
            </DialogHeader>

            <ScrollArea className="mt-6 max-h-[40vh] pr-4">
              <div className="whitespace-pre-wrap text-[#2d3436] leading-relaxed font-medium text-lg">
                {selectedSection?.content}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
