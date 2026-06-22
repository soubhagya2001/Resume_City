/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Experience, type WorldMode } from './components/Experience';

import { type EnvironmentMode } from './components/City.tsx';
import { ResumeSection, resumeProfile, type WorkExperienceEntry, type EducationEntry, type CertificationEntry, type LanguageEntry, type ProjectEntry } from './data/resumeData';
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
import { TouchControls } from './components/TouchControls';
import { onTouchRide, onTouchView } from './utils/touchInput';
import { useDeviceType } from './utils/useDeviceType';

const RIDE_DISTANCE = 6;
const FARM_GITHUB_USERNAME = 'soubhagya2001';
const SHOW_POSITION_BUTTON = false;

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const device = useDeviceType();

  useEffect(() => {
    if (selectedSection) {
      setDialogOpen(true);
    }
  }, [selectedSection]);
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

  // Touch action callbacks
  useEffect(() => {
    const unsubView = onTouchView(() => {
      if (isWorldTransitioning) return;
      setCameraMode((prev) => {
        if (prev === 'firstPerson') return 'thirdPerson';
        if (prev === 'thirdPerson') return 'topDown';
        return 'firstPerson';
      });
    });

    const unsubRide = onTouchRide(() => {
      if (isWorldTransitioning) return;
      const game = useGameStore.getState();

      if (game.controlMode === 'player') {
        let targetVehicleId = game.nearestVehicleId;
        let targetDistance = game.nearestVehicleDistance;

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
    });

    return () => { unsubView(); unsubRide(); };
  }, [isWorldTransitioning]);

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

  // Education carousel arrow key navigation
  useEffect(() => {
    if (selectedSection?.id !== 'education') return;

    const handleEduKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveEducationSlide(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveEducationSlide(1);
      }
    };
    window.addEventListener('keydown', handleEduKey);
    return () => window.removeEventListener('keydown', handleEduKey);
  }, [selectedSection, educationSlideIndex, canSlideEducation]);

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
  };

  const handleReturnToCity = () => {
    setSelectedSection(null);
  };

  const handleSelectSection = (section: ResumeSection) => {
    if (worldMode !== 'city') return;

    if (section.id === 'education') {
      setEducationSlideIndex(0);
      setEducationSlideDirection(1);
    }

    setDialogOpen(true);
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

      {/* Touch controls for mobile */}
      {device !== 'desktop' && !showInstructions && isLoaded ? <TouchControls device={device} isNearVehicle={isNearVehicle} /> : null}

      {/* Minimal Playful UI Overlay */}
      <div className="absolute top-8 left-8 z-10 pointer-events-none">
        <h1 className="text-4xl font-black tracking-tighter text-[#2d3436] drop-shadow-sm">
          SOUBHAGYA PRUSTY
        </h1>
        <p className="text-[#636e72] font-medium tracking-wide text-sm mt-1">
          INTERACTIVE PORTFOLIO
        </p>
      </div>

      {worldMode === 'project-farm' ? (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="rounded-full border border-white/40 bg-[#0f172a]/70 px-5 py-2 text-xs font-black uppercase tracking-[0.18em] text-[#dcfce7] backdrop-blur-sm">
            Project Farm World | Use the farmhouse gate to return
          </div>
        </div>
      ) : null}

      <SettingsMenu
        cameraMode={cameraMode}
        setCameraMode={setCameraMode}
        environmentMode={environmentMode}
        setEnvironmentMode={setEnvironmentMode}
      />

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
        {device === 'desktop' && controlMode === 'player' && isNearVehicle && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 pointer-events-auto"
          >
            <div className="bg-white/90 backdrop-blur-sm px-6 py-3 rounded-full shadow-lg border-2 border-[#f1f2f6] flex items-center gap-3">
              <kbd className="w-8 h-8 bg-[#ff6b6b] text-white rounded-lg flex items-center justify-center font-bold shadow-sm">F</kbd>
              <span className="text-[#2d3436] font-bold tracking-wide">Ride {vehicleLabel}</span>
            </div>
          </motion.div>
        )}
        {device === 'desktop' && controlMode === 'vehicle' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 pointer-events-auto"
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
            <div className="bg-white p-8 sm:p-10 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] flex flex-col items-center gap-6 max-w-xs sm:max-w-md text-center border-4 border-[#f1f2f6]">
              <div>
                <h2 className="text-3xl font-black text-[#2d3436] mb-2">Ready to explore?</h2>
                <p className="text-[#636e72] font-medium text-sm sm:text-base">
                  {device === 'phone'
                    ? 'Use the on-screen controls to walk around and discover my experience.'
                    : device === 'tablet'
                      ? 'Use touch or keyboard to walk around and discover my experience.'
                      : 'Use your keyboard to walk around and discover my experience.'}
                </p>
              </div>

              {device === 'desktop' || device === 'tablet' ? (
                <div className="flex gap-4 sm:gap-6 flex-wrap justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex flex-col items-center gap-1">
                      <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">W</kbd>
                      <div className="flex gap-1">
                        <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">A</kbd>
                        <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">S</kbd>
                        <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">D</kbd>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest">Move</span>
                  </div>
                  <div className="flex flex-col items-center gap-2 justify-end">
                    <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">F</kbd>
                    <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest">Ride</span>
                  </div>
                  <div className="flex flex-col items-center gap-2 justify-end">
                    <kbd className="w-10 h-10 sm:w-12 sm:h-12 bg-[#f1f2f6] rounded-xl flex items-center justify-center font-bold text-[#2d3436] border-b-4 border-[#dfe6e9]">V</kbd>
                    <span className="text-xs font-bold text-[#b2bec3] uppercase tracking-widest">View</span>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-[#636e72] space-y-2">
                  <p><span className="text-[#2d3436] font-bold">Left joystick</span> — Move around</p>
                  <p><span className="text-[#2d3436] font-bold">V button</span> — Cycle camera view</p>
                  <p><span className="text-[#2d3436] font-bold">F button</span> — Enter / Exit vehicle</p>
                  <p className="text-[#b2bec3] text-xs pt-2">Drag on the right side of screen to orbit the camera</p>
                </div>
              )}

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
        open={worldMode === 'city' && dialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDialogOpen(false);
            setTimeout(() => setSelectedSection(null), 150);
          }
        }}
      >
        <DialogContent className="sm:max-w-[640px] bg-white border-0 rounded-[2rem] shadow-2xl p-0 overflow-hidden">
          {selectedSection && (
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedSection.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {/* --- Header --- */}
                <div className="h-28 w-full relative overflow-hidden flex items-end px-8 pb-4" style={{ backgroundColor: selectedSection.color }}>
                  <div className="absolute inset-0 opacity-[0.08]">
                    <div className="absolute -top-8 -right-8 w-40 h-40 bg-white rounded-full" />
                    <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-white rounded-full" />
                  </div>
                  <span className="absolute top-3 right-5 rounded-full bg-white/25 px-3.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-white backdrop-blur-sm shadow-sm">
                    {selectedSection.id === 'education' ? 'EDUCATION' : selectedSection.id === 'experience' ? 'EXPERIENCE' : selectedSection.id === 'skills' ? 'SKILLS' : selectedSection.id === 'projects' ? 'PROJECTS' : 'CONTACT'}
                  </span>
                </div>

                <div className="p-6 pt-5">
                  <DialogHeader>
                    <DialogTitle className="text-2xl font-black text-[#2d3436] leading-tight">
                      {selectedSection.title}
                    </DialogTitle>
                  </DialogHeader>

                  {/* --- Experience --- */}
                  {selectedSection.id === 'experience' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 space-y-4"
                    >
                      <p className="text-sm text-[#636e72] leading-relaxed">{resumeProfile.experienceSummary}</p>
                      <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                        {resumeProfile.workExperience.map((exp, i) => (
                          <div key={i} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-[#1e293b] text-base">{exp.role}</h4>
                                <p className="text-sm font-semibold text-[#0f766e]">{exp.company}</p>
                              </div>
                              <span className="shrink-0 rounded-full bg-white border border-[#d1d5db] px-2.5 py-0.5 text-[10px] font-bold text-[#636e72]">
                                {exp.duration}
                              </span>
                            </div>
                            <p className="text-xs text-[#94a3b8]">{exp.location}</p>
                            <ul className="space-y-1">
                              {exp.responsibilities.map((r, j) => (
                                <li key={j} className="flex gap-2 text-sm text-[#334155] leading-relaxed">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#94a3b8]" />
                                  {r}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* --- Education --- */}
                  {selectedSection.id === 'education' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4"
                    >
                      <div className="rounded-xl border border-[#e2e8f0] bg-gradient-to-br from-[#f8fbff] via-white to-[#f1f5f9] p-5 shadow-sm min-h-[220px]">
                        <AnimatePresence mode="wait" initial={false}>
                          {activeEducation ? (
                            <motion.div
                              key={`edu-${educationSlideIndex}`}
                              initial={{ opacity: 0, x: educationSlideDirection > 0 ? 40 : -40 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: educationSlideDirection > 0 ? -40 : 40 }}
                              transition={{ duration: 0.12, ease: 'easeOut' }}
                              className="space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <h3 className="text-lg font-black text-[#1e293b] leading-tight">{activeEducation.degree}</h3>
                                <span className="shrink-0 rounded-full bg-[#ff6b6b] px-2.5 py-0.5 text-[10px] font-black text-white">
                                  {educationSlideIndex + 1}/{educationItems.length}
                                </span>
                              </div>
                              <p className="text-base font-semibold text-[#0f766e]">{activeEducation.institution}</p>
                              <div className="flex flex-wrap gap-2">
                                <span className="rounded-full border border-[#d1d5db] bg-white px-3 py-0.5 text-xs font-semibold text-[#636e72]">{activeEducation.duration}</span>
                                {activeEducation.cgpa && (
                                  <span className="rounded-full border border-[#facc15]/45 bg-[#fef9c3] px-3 py-0.5 text-xs font-semibold text-[#92400e]">CGPA {activeEducation.cgpa}</span>
                                )}
                              </div>
                              <p className="text-sm leading-relaxed text-[#475569]">{activeEducation.details}</p>
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <button onClick={() => moveEducationSlide(-1)} disabled={!canSlideEducation}
                          className="rounded-lg border border-[#d1d5db] bg-white px-3.5 py-2 text-xs font-bold text-[#1f2937] transition hover:bg-[#f8fafc] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        >← Prev</button>
                        <div className="flex items-center gap-1.5">
                          {educationItems.map((_, i) => (
                            <button key={i} onClick={() => { if (i === educationSlideIndex) return; setEducationSlideDirection(i > educationSlideIndex ? 1 : -1); setEducationSlideIndex(i); }}
                              className={`h-2 rounded-full transition-all ${educationSlideIndex === i ? 'w-7 bg-[#ff6b6b]' : 'w-2 bg-[#d1d5db] hover:bg-[#94a3b8]'}`}
                              aria-label={`Slide ${i + 1}`}
                            />
                          ))}
                        </div>
                        <button onClick={() => moveEducationSlide(1)} disabled={!canSlideEducation}
                          className="rounded-lg border border-[#d1d5db] bg-white px-3.5 py-2 text-xs font-bold text-[#1f2937] transition hover:bg-[#f8fafc] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        >Next →</button>
                      </div>
                    </motion.div>
                  )}

                  {/* --- Skills --- */}
                  {selectedSection.id === 'skills' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 space-y-5"
                    >
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-[0.12em] text-[#94a3b8] mb-2">Core Skills</h4>
                        <div className="flex flex-wrap gap-2">
                          {resumeProfile.skills.map((skill) => (
                            <span key={skill} className="rounded-lg border border-[#d1d5db] bg-white px-3 py-1.5 text-xs font-semibold text-[#1e293b] shadow-sm">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-[0.12em] text-[#94a3b8] mb-2">Certifications</h4>
                        <div className="space-y-2">
                          {resumeProfile.certifications.map((cert, i) => (
                            <a key={i} href={cert.link} target="_blank" rel="noopener noreferrer"
                              className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-sm font-medium text-[#0f766e] transition hover:bg-[#f0fdf4] hover:border-[#bbf7d0]"
                            >
                              <span className="text-[#22c55e] text-xs">🔗</span>
                              {cert.name}
                            </a>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-[0.12em] text-[#94a3b8] mb-2">Languages</h4>
                        <div className="flex flex-wrap gap-2">
                          {resumeProfile.languages.map((lang, i) => (
                            <span key={i} className="rounded-full bg-[#f1f5f9] px-3 py-1 text-xs font-semibold text-[#475569]">
                              {lang.language} — {lang.proficiency}
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* --- Projects --- */}
                  {selectedSection.id === 'projects' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 space-y-3 max-h-[55vh] overflow-y-auto pr-1"
                    >
                      {resumeProfile.projects.map((proj, i) => (
                        <div key={i} className="rounded-xl border border-[#e2e8f0] bg-[#fafafa] p-4 space-y-2">
                          <h4 className="font-bold text-[#1e293b] text-base">{proj.name}</h4>
                          <p className="text-sm text-[#475569] leading-relaxed">{proj.description}</p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <a href={proj.github} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1f2937] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#374151] active:scale-95"
                            >
                              <span>🐙</span> GitHub
                            </a>
                            {proj.marketplace && (
                              <a href={proj.marketplace} target="_blank" rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-white px-3.5 py-1.5 text-xs font-bold text-[#1f2937] transition hover:bg-[#f8fafc] active:scale-95"
                              >
                                <span>🏪</span> Marketplace
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {/* --- Contact --- */}
                  {selectedSection.id === 'contact' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 space-y-3"
                    >
                      <div className="rounded-xl border border-[#e2e8f0] bg-[#fafafa] p-5 space-y-3">
                        <div className="flex items-center gap-3 pb-3 border-b border-[#e2e8f0]">
                          <div className="h-12 w-12 rounded-full bg-[#ef4444] flex items-center justify-center text-white font-black text-lg">
                            {resumeProfile.name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-bold text-[#1e293b]">{resumeProfile.name}</h4>
                            <p className="text-sm text-[#636e72]">{resumeProfile.title}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-[#475569]">
                          <span className="text-base">📍</span> {resumeProfile.contact.location}
                        </div>
                        <a href={`mailto:${resumeProfile.contact.email}`}
                          className="flex items-center gap-3 rounded-lg bg-[#f1f5f9] px-4 py-2.5 text-sm font-medium text-[#0f766e] transition hover:bg-[#e2e8f0]"
                        >
                          <span className="text-base">📧</span> {resumeProfile.contact.email}
                        </a>
                        <a href={`tel:${resumeProfile.contact.phone}`}
                          className="flex items-center gap-3 rounded-lg bg-[#f1f5f9] px-4 py-2.5 text-sm font-medium text-[#0f766e] transition hover:bg-[#e2e8f0]"
                        >
                          <span className="text-base">📞</span> {resumeProfile.contact.phone}
                        </a>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <a href={resumeProfile.contact.linkedin} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-lg bg-[#0a66c2] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004182] active:scale-95"
                          >💼 LinkedIn</a>
                          <a href={resumeProfile.contact.github} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-lg bg-[#1f2937] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#374151] active:scale-95"
                          >🐙 GitHub</a>
                          <a href={resumeProfile.contact.medium} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-lg bg-[#292929] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#404040] active:scale-95"
                          >✍️ Medium</a>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingsMenu({
  cameraMode,
  setCameraMode,
  environmentMode,
  setEnvironmentMode,
}: {
  cameraMode: 'firstPerson' | 'thirdPerson' | 'topDown';
  setCameraMode: (mode: 'firstPerson' | 'thirdPerson' | 'topDown') => void;
  environmentMode: EnvironmentMode;
  setEnvironmentMode: (mode: EnvironmentMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={menuRef} className="absolute top-8 right-8 z-20">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-10 h-10 rounded-full bg-[#2d3436] text-white shadow-lg flex items-center justify-center hover:bg-[#1f2426] active:scale-95 transition-all"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            className="absolute top-12 right-0 bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-[#e5e7eb] p-3 w-56 flex flex-col gap-2"
          >
            <p className="text-[#2d3436] font-black text-[10px] uppercase tracking-wider px-1">Camera View</p>
            <div className="flex gap-1.5">
              {(['firstPerson', 'thirdPerson', 'topDown'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => { setCameraMode(mode); setOpen(false); }}
                  className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                    cameraMode === mode
                      ? 'bg-[#ff6b6b] text-white'
                      : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'
                  }`}
                >
                  {mode.replace(/([A-Z])/g, ' $1')}
                </button>
              ))}
            </div>

            <hr className="border-[#e5e7eb] my-1" />

            <p className="text-[#2d3436] font-black text-[10px] uppercase tracking-wider px-1">Environment</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(['auto', 'day', 'evening', 'night'] as EnvironmentMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setEnvironmentMode(mode)}
                  className={`px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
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
  );
}
