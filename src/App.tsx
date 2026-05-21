/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Experience, type WorldMode } from './components/Experience';
import { Minimap } from './components/Minimap';
import { type EnvironmentMode } from './components/City.tsx';
import { ResumeSection, resumeProfile } from './data/resumeData';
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
import { prefetchGithubProjects } from './components/project-farm/githubProjects';

const RIDE_DISTANCE = 6;
const FARM_GITHUB_USERNAME = 'soubhagya2001';
const SHOW_POSITION_BUTTON = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SHOW_POSITION_BUTTON === 'true';

function facingLabelFromYaw(yaw: number) {
  const normalized = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sectors = [
    'South',
    'South-West',
    'West',
    'North-West',
    'North',
    'North-East',
    'East',
    'South-East',
  ];
  const sectorIndex = Math.round((normalized / (Math.PI * 2)) * 8) % 8;
  return sectors[sectorIndex];
}

export default function App() {
  const [selectedSection, setSelectedSection] = useState<ResumeSection | null>(null);
  const [worldMode, setWorldMode] = useState<WorldMode>('city');
  const [isWorldTransitioning, setIsWorldTransitioning] = useState(false);
  const [worldTransitionTarget, setWorldTransitionTarget] = useState<WorldMode | null>(null);
  const [educationSlideIndex, setEducationSlideIndex] = useState(0);
  const [educationSlideDirection, setEducationSlideDirection] = useState<1 | -1>(1);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [cameraMode, setCameraMode] = useState<'firstPerson' | 'thirdPerson' | 'topDown'>('thirdPerson');
  const [environmentMode, setEnvironmentMode] = useState<EnvironmentMode>('day');
  const [showSettings, setShowSettings] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement | null>(null);
  const settingsPanelRef = useRef<HTMLDivElement | null>(null);
  const worldSwitchStartTimerRef = useRef<number | null>(null);
  const worldSwitchEndTimerRef = useRef<number | null>(null);
  const worldTransitionTokenRef = useRef(0);
  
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
    // Prefetch GitHub projects on app start to avoid delays when entering farm
    prefetchGithubProjects(FARM_GITHUB_USERNAME).catch((err) => {
      console.warn('GitHub projects prefetch failed (will retry on farm entry):', err);
    });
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

  const clearWorldTransitionTimers = () => {
    if (worldSwitchStartTimerRef.current !== null) {
      window.clearTimeout(worldSwitchStartTimerRef.current);
      worldSwitchStartTimerRef.current = null;
    }

    if (worldSwitchEndTimerRef.current !== null) {
      window.clearTimeout(worldSwitchEndTimerRef.current);
      worldSwitchEndTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearWorldTransitionTimers();
    };
  }, []);

  const controlMode = useGameStore((state) => state.controlMode);
  const nearestVehicleDistance = useGameStore((state) => state.nearestVehicleDistance);
  const nearestVehicleType = useGameStore((state) => state.nearestVehicleType);
  const isNearVehicle = worldMode === 'city' && !isWorldTransitioning && nearestVehicleDistance < RIDE_DISTANCE;

  const handleLogPlayerPosition = () => {
    const { playerPosition, playerFacingYaw } = useGameStore.getState();
    const [x, y, z] = playerPosition;

    console.log('[Player Position]', {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      z: Number(z.toFixed(2)),
      facing: facingLabelFromYaw(playerFacingYaw),
      yaw: Number(playerFacingYaw.toFixed(3)),
    });
  };

  useEffect(() => {
    if (worldMode === 'city') return;

    const game = useGameStore.getState();
    game.setActiveVehicleId(null);
    game.setControlMode('player');
    game.setNearestVehicle(null, Infinity, null);
  }, [worldMode]);

  // Cycle camera modes and handle vehicle interaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isWorldTransitioning) return;

      if (e.key.toLowerCase() === 'v') {
        setCameraMode((prev) => {
          if (prev === 'firstPerson') return 'thirdPerson';
          if (prev === 'thirdPerson') return 'topDown';
          return 'firstPerson';
        });
      }
      if (e.key.toLowerCase() === 'f') {
        if (worldMode !== 'city') return;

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
  }, [worldMode, isWorldTransitioning]);

  // Human-friendly vehicle name
  const vehicleLabel = nearestVehicleType
    ? nearestVehicleType.charAt(0).toUpperCase() + nearestVehicleType.slice(1)
    : 'Vehicle';

  const educationItems = resumeProfile.education;
  const activeEducation = educationItems[educationSlideIndex] ?? null;
  const canSlideEducation = educationItems.length > 1;

  const moveEducationSlide = (direction: 1 | -1) => {
    if (!canSlideEducation) return;
    setEducationSlideDirection(direction);
    setEducationSlideIndex((prev) => (prev + direction + educationItems.length) % educationItems.length);
  };

  const startWorldTransition = (targetMode: WorldMode) => {
    if (targetMode === worldMode) return;

    clearWorldTransitionTimers();
    const transitionToken = worldTransitionTokenRef.current + 1;
    worldTransitionTokenRef.current = transitionToken;
    setIsWorldTransitioning(true);
    setWorldTransitionTarget(targetMode);

    if (targetMode === 'project-farm') {
      void prefetchGithubProjects(FARM_GITHUB_USERNAME).catch((err) => {
        console.warn('GitHub projects prefetch failed during farm transition:', err);
      });
    }

    worldSwitchStartTimerRef.current = window.setTimeout(() => {
      worldSwitchStartTimerRef.current = null;

      if (worldTransitionTokenRef.current !== transitionToken) return;

      setWorldMode(targetMode);

      worldSwitchEndTimerRef.current = window.setTimeout(() => {
        if (worldTransitionTokenRef.current !== transitionToken) return;

        setIsWorldTransitioning(false);
        setWorldTransitionTarget(null);
        worldSwitchEndTimerRef.current = null;
      }, 950);
    }, 120);
  };

  const handleEnterProjectFarm = () => {
    setSelectedSection(null);
    setShowSettings(false);
    startWorldTransition('project-farm');
  };

  const handleReturnToCity = () => {
    setSelectedSection(null);
    setShowSettings(false);
    startWorldTransition('city');
  };

  const handleSelectSection = (section: ResumeSection) => {
    if (worldMode !== 'city') return;

    if (section.id === 'education') {
      setEducationSlideIndex(0);
      setEducationSlideDirection(1);
    }

    setSelectedSection(section);
  };

  return (
    <div className="relative w-full h-screen bg-[#f5f5f5] overflow-hidden font-sans selection:bg-[#ff6b6b] selection:text-white">
      {/* 3D Scene */}
      <Experience
        onSelectSection={handleSelectSection}
        cameraMode={cameraMode}
        environmentMode={environmentMode}
        worldMode={worldMode}
        githubUsername={FARM_GITHUB_USERNAME}
        onEnterProjectFarm={handleEnterProjectFarm}
        onReturnToCity={handleReturnToCity}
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

      {worldMode === 'city' ? <Minimap /> : null}

      {worldMode === 'project-farm' ? (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="rounded-full border border-white/40 bg-[#0f172a]/70 px-5 py-2 text-xs font-black uppercase tracking-[0.18em] text-[#dcfce7] backdrop-blur-sm">
            Project Farm World | Use the farmhouse gate to return
          </div>
        </div>
      ) : null}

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

      {SHOW_POSITION_BUTTON ? (
        <button
          type="button"
          onClick={handleLogPlayerPosition}
          aria-label="Log player position"
          title="Log player position"
          className="absolute right-6 bottom-6 z-20 h-11 w-11 rounded-full border border-white/70 bg-[#0f172a]/90 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          <span className="block text-lg leading-none">⌖</span>
        </button>
      ) : null}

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

      <AnimatePresence>
        {isWorldTransitioning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f172a]/62 backdrop-blur-sm"
          >
            <div className="rounded-3xl border border-white/30 bg-[#0b1220]/90 px-8 py-7 text-center shadow-2xl">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#7dd3fc]">
                {worldTransitionTarget === 'project-farm' ? 'Traveling to Project Farm' : 'Returning to City'}
              </p>
              <p className="mt-2 text-sm font-semibold text-[#e2e8f0]">Preparing the next land...</p>

              <div className="mt-4 h-2.5 w-64 overflow-hidden rounded-full bg-white/20">
                <motion.div
                  className="h-full w-24 rounded-full bg-[#67e8f9]"
                  animate={{ x: ['-35%', '240%'] }}
                  transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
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
      <Dialog
        open={worldMode === 'city' && !!selectedSection}
        onOpenChange={(open) => !open && setSelectedSection(null)}
      >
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
                {selectedSection?.id === 'education'
                  ? 'Browse my education journey through a sliding carousel.'
                  : `Exploring the ${selectedSection?.type} section of my professional journey.`}
              </DialogDescription>
            </DialogHeader>

            {selectedSection?.id === 'education' ? (
              <div className="mt-6">
                <div className="relative min-h-[240px] overflow-hidden rounded-2xl border border-[#e2e8f0] bg-gradient-to-br from-[#f8fbff] via-white to-[#f1f5f9] p-5 shadow-inner">
                  <AnimatePresence mode="wait" initial={false}>
                    {activeEducation ? (
                      <motion.div
                        key={`edu-${educationSlideIndex}`}
                        initial={{ opacity: 0, x: educationSlideDirection > 0 ? 56 : -56 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: educationSlideDirection > 0 ? -56 : 56 }}
                        transition={{ duration: 0.24, ease: 'easeOut' }}
                        className="space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="max-w-[76%] text-2xl font-black leading-tight text-[#1e293b]">
                            {activeEducation.degree}
                          </h3>
                          <span className="rounded-full bg-[#ff6b6b] px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">
                            Card {educationSlideIndex + 1}
                          </span>
                        </div>

                        <p className="text-lg font-semibold text-[#0f766e]">{activeEducation.institution}</p>

                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full border border-[#cbd5e1] bg-white px-3 py-1 text-xs font-semibold text-[#334155]">
                            {activeEducation.duration}
                          </span>
                          {activeEducation.cgpa ? (
                            <span className="rounded-full border border-[#facc15]/45 bg-[#fef9c3] px-3 py-1 text-xs font-semibold text-[#92400e]">
                              CGPA {activeEducation.cgpa}
                            </span>
                          ) : null}
                        </div>

                        <p className="text-[15px] leading-relaxed text-[#334155]">{activeEducation.details}</p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <button
                    onClick={() => moveEducationSlide(-1)}
                    disabled={!canSlideEducation}
                    className="rounded-xl border border-[#d1d5db] bg-white px-4 py-2 text-xs font-black uppercase tracking-[0.12em] text-[#1f2937] transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Prev
                  </button>

                  <div className="flex items-center gap-2">
                    {educationItems.map((entry, index) => (
                      <button
                        key={`${entry.degree}-${index}`}
                        onClick={() => {
                          if (index === educationSlideIndex) return;
                          setEducationSlideDirection(index > educationSlideIndex ? 1 : -1);
                          setEducationSlideIndex(index);
                        }}
                        className={`h-2.5 rounded-full transition-all ${
                          educationSlideIndex === index
                            ? 'w-8 bg-[#ff6b6b]'
                            : 'w-2.5 bg-[#cbd5e1] hover:bg-[#94a3b8]'
                        }`}
                        aria-label={`Go to education slide ${index + 1}`}
                      />
                    ))}
                  </div>

                  <button
                    onClick={() => moveEducationSlide(1)}
                    disabled={!canSlideEducation}
                    className="rounded-xl border border-[#d1d5db] bg-white px-4 py-2 text-xs font-black uppercase tracking-[0.12em] text-[#1f2937] transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : (
              <ScrollArea className="mt-6 max-h-[40vh] pr-4">
                <div className="whitespace-pre-wrap text-[#2d3436] leading-relaxed font-medium text-lg">
                  {selectedSection?.content}
                </div>
              </ScrollArea>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
