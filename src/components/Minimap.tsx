import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { resumeData } from '../data/resumeData';
import { useGameStore } from '../store';

const WORLD_HALF = 56;
const ROAD_GUIDES = [-20, 0, 20] as const;
const ROAD_WIDTH_WORLD = 7;
const EDGE_PADDING = 8;

const CITY_BLOCKS = [
  { id: 'tech-hq', x: -10, z: -10, w: 7, d: 7, color: '#b7c6d8' },
  { id: 'temple', x: 10, z: 10, w: 6.8, d: 6.8, color: '#f6dfb8', outline: '#b45309' },
  { id: 'cafe', x: -34, z: 10, w: 5, d: 5, color: '#fda4af' },
  { id: 'bakery', x: 34, z: -10, w: 5, d: 5, color: '#fcd34d' },
  { id: 'diner', x: -10, z: 34, w: 5, d: 5, color: '#7dd3fc' },
  { id: 'toys', x: 10, z: -34, w: 5, d: 5, color: '#f9a8d4' },
  { id: 'park', x: -34, z: -34, w: 11, d: 11, color: '#86efac', outline: '#16a34a' },
] as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function toMapPercentX(worldX: number) {
  const x = clamp(worldX, -WORLD_HALF, WORLD_HALF);
  return ((x + WORLD_HALF) / (WORLD_HALF * 2)) * 100;
}

function toMapPercentY(worldZ: number) {
  const z = clamp(worldZ, -WORLD_HALF, WORLD_HALF);
  return ((-z + WORLD_HALF) / (WORLD_HALF * 2)) * 100;
}

function toMapPercentSize(worldSize: number) {
  return (worldSize / (WORLD_HALF * 2)) * 100;
}

function sectionShortCode(id: string) {
  switch (id) {
    case 'experience':
      return 'EXP';
    case 'education':
      return 'EDU';
    case 'skills':
      return 'SKL';
    case 'projects':
      return 'PRJ';
    case 'contact':
      return 'CNT';
    default:
      return id.slice(0, 3).toUpperCase();
  }
}

export function Minimap() {
  const playerPosition = useGameStore((state) => state.playerPosition);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef({
    cursorX: 0,
    cursorY: 0,
    panelX: 24,
    panelY: 112,
  });
  const [panelPosition, setPanelPosition] = useState({ x: 24, y: 112 });
  const [isDragging, setIsDragging] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const roadWidthPercent = toMapPercentSize(ROAD_WIDTH_WORLD);
  const intersectionSizePercent = toMapPercentSize(ROAD_WIDTH_WORLD + 1.1);

  const clampPanelPosition = (x: number, y: number) => {
    if (typeof window === 'undefined') {
      return { x, y };
    }

    const rect = panelRef.current?.getBoundingClientRect();
    const panelWidth = rect?.width ?? (isMinimized ? 240 : 310);
    const panelHeight = rect?.height ?? (isMinimized ? 56 : 460);

    return {
      x: clamp(x, EDGE_PADDING, Math.max(EDGE_PADDING, window.innerWidth - panelWidth - EDGE_PADDING)),
      y: clamp(y, EDGE_PADDING, Math.max(EDGE_PADDING, window.innerHeight - panelHeight - EDGE_PADDING)),
    };
  };

  const handleDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();

    dragStartRef.current = {
      cursorX: event.clientX,
      cursorY: event.clientY,
      panelX: panelPosition.x,
      panelY: panelPosition.y,
    };

    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (event: PointerEvent) => {
      const dx = event.clientX - dragStartRef.current.cursorX;
      const dy = event.clientY - dragStartRef.current.cursorY;
      const nextPosition = clampPanelPosition(dragStartRef.current.panelX + dx, dragStartRef.current.panelY + dy);
      setPanelPosition(nextPosition);
    };

    const handlePointerUp = () => setIsDragging(false);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, isMinimized]);

  useEffect(() => {
    const handleResize = () => {
      setPanelPosition((previous) => clampPanelPosition(previous.x, previous.y));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMinimized]);

  useEffect(() => {
    setPanelPosition((previous) => clampPanelPosition(previous.x, previous.y));
  }, [isMinimized]);

  const playerDot = useMemo(
    () => ({
      left: toMapPercentX(playerPosition[0]),
      top: toMapPercentY(playerPosition[2]),
    }),
    [playerPosition],
  );

  const sectionDots = useMemo(
    () =>
      resumeData.map((section) => ({
        ...section,
        left: toMapPercentX(section.position[0]),
        top: toMapPercentY(section.position[2]),
        code: sectionShortCode(section.id),
      })),
    [],
  );

  const mapBlocks = useMemo(
    () =>
      CITY_BLOCKS.map((block) => ({
        ...block,
        left: toMapPercentX(block.x),
        top: toMapPercentY(block.z),
        width: toMapPercentSize(block.w),
        depth: toMapPercentSize(block.d),
      })),
    [],
  );

  const playerGridLabel = `X ${Math.round(playerPosition[0])}  Z ${Math.round(playerPosition[2])}`;

  return (
    <div
      className="absolute z-30 pointer-events-auto select-none"
      style={{ left: panelPosition.x, top: panelPosition.y }}
    >
      <div
        ref={panelRef}
        className={`rounded-2xl border border-[#d8dee8] bg-white/94 backdrop-blur-md shadow-[0_20px_45px_-26px_rgba(15,23,42,0.8)] ${
          isMinimized ? 'w-60' : 'w-[310px]'
        }`}
      >
        <div
          onPointerDown={handleDragStart}
          className={`flex items-center justify-between rounded-t-2xl border-b border-[#e2e8f0] bg-[#f8fafc]/90 px-3 py-2 ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div>
            <p className="text-[11px] font-black tracking-[0.18em] text-[#0f172a]">MINIMAP</p>
            <p className="text-[10px] font-semibold tracking-wide text-[#475569]">NORTH UP | {playerGridLabel}</p>
          </div>
          <button
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setIsMinimized((value) => !value)}
            className="rounded-md border border-[#cbd5e1] bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1e293b] hover:bg-[#f1f5f9]"
          >
            {isMinimized ? 'Expand' : 'Minimize'}
          </button>
        </div>

        {!isMinimized ? (
          <>
            <div className="relative mx-3 mt-3 h-60 overflow-hidden rounded-xl border border-[#94a3b8] bg-[#c7e8ad]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(255,255,255,0.5),transparent_45%),radial-gradient(circle_at_80%_78%,rgba(21,128,61,0.22),transparent_52%),repeating-linear-gradient(28deg,rgba(21,128,61,0.08)_0px,rgba(21,128,61,0.08)_5px,transparent_5px,transparent_14px)]" />

              {ROAD_GUIDES.map((value) => (
                <div
                  key={`map-road-v-${value}`}
                  className="absolute top-0 bottom-0 border-x border-[#475569] bg-[#364152]"
                  style={{
                    left: `calc(${toMapPercentX(value)}% - ${roadWidthPercent / 2}%)`,
                    width: `${roadWidthPercent}%`,
                  }}
                />
              ))}
              {ROAD_GUIDES.map((value) => (
                <div
                  key={`map-road-h-${value}`}
                  className="absolute left-0 right-0 border-y border-[#475569] bg-[#364152]"
                  style={{
                    top: `calc(${toMapPercentY(value)}% - ${roadWidthPercent / 2}%)`,
                    height: `${roadWidthPercent}%`,
                  }}
                />
              ))}

              {ROAD_GUIDES.map((value) => (
                <div
                  key={`map-lane-v-${value}`}
                  className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#fbbf24]/70"
                  style={{ left: `calc(${toMapPercentX(value)}% - 1px)` }}
                />
              ))}
              {ROAD_GUIDES.map((value) => (
                <div
                  key={`map-lane-h-${value}`}
                  className="absolute left-0 right-0 border-t-2 border-dashed border-[#fbbf24]/70"
                  style={{ top: `calc(${toMapPercentY(value)}% - 1px)` }}
                />
              ))}

              {ROAD_GUIDES.flatMap((x) =>
                ROAD_GUIDES.map((z) => (
                  <div
                    key={`map-int-${x}-${z}`}
                    className="absolute border border-[#64748b] bg-[#455364]"
                    style={{
                      left: `calc(${toMapPercentX(x)}% - ${intersectionSizePercent / 2}%)`,
                      top: `calc(${toMapPercentY(z)}% - ${intersectionSizePercent / 2}%)`,
                      width: `${intersectionSizePercent}%`,
                      height: `${intersectionSizePercent}%`,
                    }}
                  />
                )),
              )}

              {mapBlocks.map((block) => (
                <div
                  key={`block-${block.id}`}
                  className={`absolute border shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)] ${
                    block.id === 'park' ? 'rounded-full' : 'rounded-sm'
                  }`}
                  style={{
                    left: `calc(${block.left}% - ${block.width / 2}%)`,
                    top: `calc(${block.top}% - ${block.depth / 2}%)`,
                    width: `${block.width}%`,
                    height: `${block.depth}%`,
                    backgroundColor: block.color,
                    borderColor: 'outline' in block ? block.outline : '#334155',
                  }}
                />
              ))}

              <div
                className="absolute rounded-full border-2 border-[#b45309]/75"
                style={{
                  left: `calc(${toMapPercentX(10)}% - ${toMapPercentSize(4.2) / 2}%)`,
                  top: `calc(${toMapPercentY(10)}% - ${toMapPercentSize(4.2) / 2}%)`,
                  width: `${toMapPercentSize(4.2)}%`,
                  height: `${toMapPercentSize(4.2)}%`,
                }}
              />

              {sectionDots.map((section) => (
                <div
                  key={section.id}
                  className="absolute flex h-5 min-w-5 items-center justify-center rounded-md border border-white/85 px-1 text-[9px] font-black text-white shadow"
                  style={{
                    left: `calc(${section.left}% - 10px)`,
                    top: `calc(${section.top}% - 10px)`,
                    backgroundColor: section.color,
                  }}
                >
                  {section.code}
                </div>
              ))}

              <div
                className="absolute h-3.5 w-3.5 rounded-full border-2 border-[#0f172a] bg-white shadow-[0_0_0_4px_rgba(59,130,246,0.3)] animate-pulse"
                style={{ left: `calc(${playerDot.left}% - 7px)`, top: `calc(${playerDot.top}% - 7px)` }}
              />

              <div
                className="absolute h-0 w-0 border-l-[4px] border-r-[4px] border-b-[8px] border-l-transparent border-r-transparent border-b-[#0f172a]"
                style={{ left: `calc(${playerDot.left}% - 4px)`, top: `calc(${playerDot.top}% - 15px)` }}
              />

              <div className="absolute left-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-[#0f172a]">
                N
              </div>
              <div className="absolute right-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-[#1f2937]">
                YOU
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 px-3 py-3">
              {resumeData.map((section) => (
                <div key={`legend-${section.id}`} className="flex items-center gap-2 text-[10px] font-semibold text-[#334155]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: section.color }} />
                  <span>{section.title}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="px-3 py-2 text-[10px] font-semibold tracking-wide text-[#475569]">
            Drag the header to move. Click Expand to view full map.
          </div>
        )}
      </div>
    </div>
  );
}
