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

  playerFacingYaw: number;
  setPlayerFacingYaw: (yaw: number) => void;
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
    set((state) => {
      const sameId = state.nearestVehicleId === id;
      const sameType = state.nearestVehicleType === type;

      const currentDistance = state.nearestVehicleDistance;
      const distChanged = Number.isFinite(currentDistance) && Number.isFinite(distance)
        ? Math.abs(currentDistance - distance) > 0.25
        : currentDistance !== distance;

      if (sameId && sameType && !distChanged) return state;

      return {
        nearestVehicleId: id,
        nearestVehicleDistance: distance,
        nearestVehicleType: type,
      };
    }),

  playerPosition: [52, 2, 0],
  setPlayerPosition: (pos) =>
    set((state) => {
      const dx = state.playerPosition[0] - pos[0];
      const dy = state.playerPosition[1] - pos[1];
      const dz = state.playerPosition[2] - pos[2];

      // Ignore tiny deltas to avoid unnecessary global store churn.
      if (dx * dx + dy * dy + dz * dz < 0.04) return state;

      return { playerPosition: pos };
    }),

  playerFacingYaw: 0,
  setPlayerFacingYaw: (yaw) =>
    set((state) => {
      const delta = Math.atan2(Math.sin(state.playerFacingYaw - yaw), Math.cos(state.playerFacingYaw - yaw));
      if (Math.abs(delta) < 0.01) return state;
      return { playerFacingYaw: yaw };
    }),
}));
