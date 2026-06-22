import { useEffect, useRef, useCallback } from 'react';
import { setTouchMove, triggerView, triggerRide } from '../utils/touchInput';
import type { DeviceType } from '../utils/useDeviceType';

const JOYSTICK_SIZE = 110;
const KNOB_SIZE = 44;
const DEAD_ZONE = 0.15;

export function TouchControls({ device, isNearVehicle }: { device: DeviceType; isNearVehicle: boolean }) {
  const joystickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef(-1);
  const joystickRect = useRef({ x: 0, y: 0, w: JOYSTICK_SIZE, h: JOYSTICK_SIZE });

  const updateKnob = useCallback((dx: number, dy: number) => {
    const k = knobRef.current;
    if (!k) return;
    const maxDist = JOYSTICK_SIZE / 2 - KNOB_SIZE / 2;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clampedDist = Math.min(dist, maxDist);
    const angle = Math.atan2(dy, dx);
    k.style.transform = `translate(-50%, -50%) translate(${Math.cos(angle) * clampedDist}px, ${Math.sin(angle) * clampedDist}px)`;
  }, []);

  const resetJoystick = useCallback(() => {
    activePointerId.current = -1;
    setTouchMove(0, 0);
    const k = knobRef.current;
    if (k) k.style.transform = 'translate(-50%, -50%) translate(0px, 0px)';
  }, []);

  useEffect(() => {
    const joystick = joystickRef.current;
    if (!joystick) return;

    const getPos = (clientX: number, clientY: number) => {
      const rect = joystick.getBoundingClientRect();
      joystickRect.current = { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return { dx: clientX - cx, dy: clientY - cy };
    };

    const normalize = (dx: number, dy: number) => {
      const maxDist = JOYSTICK_SIZE / 2;
      let nx = dx / maxDist;
      let ny = dy / maxDist;
      const mag = Math.sqrt(nx * nx + ny * ny);
      if (mag > 1) { nx /= mag; ny /= mag; }
      if (mag < DEAD_ZONE) { nx = 0; ny = 0; }
      return { x: nx, y: ny };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.target || !(e.target instanceof Element)) return;
      if (!joystick.contains(e.target)) return;
      if (e.button !== 0) return;
      activePointerId.current = e.pointerId;
      joystick.setPointerCapture(e.pointerId);
      const { dx, dy } = getPos(e.clientX, e.clientY);
      const { x, y } = normalize(dx, dy);
      updateKnob(dx, dy);
      setTouchMove(x, y);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId.current !== e.pointerId) return;
      const { dx, dy } = getPos(e.clientX, e.clientY);
      const { x, y } = normalize(dx, dy);
      updateKnob(dx, dy);
      setTouchMove(x, y);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId.current !== e.pointerId) return;
      resetJoystick();
    };

    joystick.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      joystick.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [updateKnob, resetJoystick]);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none" style={{ touchAction: 'none' }}>
      {/* Joystick area - center bottom */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-8 flex items-end gap-4 pointer-events-auto">
        <div
          ref={joystickRef}
          className="rounded-full bg-white/20 backdrop-blur-sm border border-white/30 shadow-lg shrink-0"
          style={{ width: JOYSTICK_SIZE, height: JOYSTICK_SIZE, touchAction: 'none' }}
        >
          <div
            ref={knobRef}
            className="absolute top-1/2 left-1/2 rounded-full bg-white/80 shadow-md border border-white/90"
            style={{
              width: KNOB_SIZE,
              height: KNOB_SIZE,
              transform: 'translate(-50%, -50%) translate(0px, 0px)',
              touchAction: 'none',
            }}
          />
        </div>

        {/* Ride button appears only when near a vehicle */}
        {isNearVehicle && (
          <TouchButton
            label="F"
            sublabel="Ride"
            onTap={triggerRide}
          />
        )}
      </div>

      {device === 'tablet' && (
        <div className="absolute right-6 bottom-28 flex flex-col gap-3 pointer-events-auto" style={{ touchAction: 'none' }}>
          <TouchButton
            label="V"
            sublabel="View"
            onTap={triggerView}
          />
        </div>
      )}
    </div>
  );
}

function TouchButton({ label, sublabel, onTap }: { label: string; sublabel: string; onTap: () => void }) {
  return (
    <button
      type="button"
      onPointerDown={(e) => { e.stopPropagation(); }}
      onClick={(e) => { e.stopPropagation(); onTap(); }}
      className="flex flex-col items-center justify-center w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 shadow-lg active:bg-white/40 active:scale-95 transition-all"
      style={{ touchAction: 'none' }}
    >
      <span className="text-white font-black text-sm leading-none">{label}</span>
      <span className="text-white/60 text-[9px] leading-none mt-0.5">{sublabel}</span>
    </button>
  );
}
