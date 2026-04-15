import { create } from 'zustand';

interface GameState {
  controlMode: 'player' | 'vehicle';
  setControlMode: (mode: 'player' | 'vehicle') => void;

  activeVehicleId: string | null;
  setActiveVehicleId: (id: string | null) => void;

  vehiclePositions: Record<string, [number, number, number]>;
  updateVehiclePosition: (id: string, pos: [number, number, number]) => void;

  nearestVehicleId: string | null;
  nearestVehicleDistance: number;
  nearestVehicleType: string | null;
  setNearestVehicle: (id: string | null, distance: number, type?: string | null) => void;

  playerPosition: [number, number, number];
  setPlayerPosition: (pos: [number, number, number]) => void;
}

export const useGameStore = create<GameState>((set) => ({
  controlMode: 'player',
  setControlMode: (mode) => set({ controlMode: mode }),

  activeVehicleId: null,
  setActiveVehicleId: (id) => set({ activeVehicleId: id }),

  vehiclePositions: {},
  updateVehiclePosition: (id, pos) =>
    set((state) => ({
      vehiclePositions: { ...state.vehiclePositions, [id]: pos },
    })),

  nearestVehicleId: null,
  nearestVehicleDistance: Infinity,
  nearestVehicleType: null,
  setNearestVehicle: (id, distance, type = null) =>
    set({ nearestVehicleId: id, nearestVehicleDistance: distance, nearestVehicleType: type }),

  playerPosition: [0, 2, 0],
  setPlayerPosition: (pos) => set({ playerPosition: pos }),
}));
