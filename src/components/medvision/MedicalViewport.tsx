import { useEffect, useRef, useState } from "react";
import { Box, Layers, Maximize2, RotateCcw } from "lucide-react";
import { useStudio, zoomAt, studies } from "@/lib/medvision/demo";
import { vesselPaths } from "@/lib/medvision/vessel-rendering";
import { drawBrain } from "@/lib/medvision/synthetic-rendering";

export function VesselModel({
  volume = false,
  selectedOnly = false,
}: {
  volume?: boolean;
  selectedOnly?: boolean;
}) {
  const { labels, opacity, selected, isolated, gt, prediction, fp, fn, layer } = useStudio();
  return (
    <svg
      className={volume ? "vessel-model" : "vessel-overlay"}
      viewBox="0 0 420 420"
      aria-label="Synthetic cerebral vascular model"
    >
      {labels
        .filter((l) => l.visible && (!(isolated || selectedOnly) || l.id === selected))
        .map((l) => {
          const path = vesselPaths[l.id] ?? vesselPaths[1];
          const chosen = l.id === selected;
          return (
            <g
              key={l.id}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              data-testid={`vessel-${l.id}`}
              opacity={(volume ? 0.95 : opacity / 100) * (chosen ? 1 : 0.5)}
            >
              {chosen && (
                <path d={path} stroke={l.color} strokeWidth={volume ? 15 : 10} opacity=".2" />
              )}
              {gt && <path d={path} stroke={l.color} strokeWidth={volume ? 6 : 3} />}
              {prediction && (
                <path
                  d={path}
                  stroke={chosen ? "var(--canvas-text)" : "var(--primary)"}
                  strokeWidth={volume ? 2 : 1.6}
                  strokeDasharray={layer === "NiftyReg Result" ? "4 3" : undefined}
                  transform={
                    layer === "SyN Result"
                      ? "translate(2 -1)"
                      : layer === "VoxelMorph Result"
                        ? "translate(-1 2)"
                        : "translate(1 0)"
                  }
                />
              )}
              {chosen && fp && (
                <path d="M147 206 Q121 223 110 243" stroke="var(--error-fp)" strokeWidth="5" />
              )}
              {chosen && fn && (
                <path
                  d="M188 174 L195 151"
                  stroke="var(--error-fn)"
                  strokeWidth="5"
                  strokeDasharray="3 2"
                />
              )}
            </g>
          );
        })}
      {volume && (
        <g stroke="var(--canvas-muted)" opacity=".15" fill="none">
          <ellipse cx="210" cy="212" rx="152" ry="173" />
          <path d="M58 212H362M210 40V385" />
        </g>
      )}
    </svg>
  );
}
export function MedicalViewport({
  axis,
  index,
  maximized,
  onMaximize,
  localImage,
  studyIndex = 0,
}: {
  axis: string;
  index: number;
  maximized: boolean;
  onMaximize: () => void;
  localImage: string | null;
  studyIndex?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    surface = useRef<HTMLDivElement>(null);
  const {
    slices,
    setSlice,
    tool,
    resetVersion,
    window: windowWidth,
    level,
    setWindow,
    setLevel,
    comparison,
    split,
    cross,
    setCross,
    focused,
    mip,
    slab,
    layer,
  } = useStudio();
  const slice = slices[index] ?? 80;
  const [transform, setTransform] = useState({ z: 1, x: 0, y: 0 });
  const [contrast, setContrast] = useState(1);
  const [marks, setMarks] = useState<{ x: number; y: number }[]>([]);
  const [rotation, setRotation] = useState(0);
  const demoDepth = studies[studyIndex]!.dimensions[2];
  const volume = index === 3;
  const drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (canvas.current)
      drawBrain(canvas.current, index, slice + studyIndex * 23, 400 / windowWidth, level);
  }, [index, slice, windowWidth, level, studyIndex]);
  useEffect(() => {
    setTransform({ z: 1, x: 0, y: 0 });
    setContrast(1);
    setMarks([]);
    setRotation(0);
  }, [resetVersion]);
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setTransform((t) =>
        zoomAt(
          t.z,
          t.x,
          t.y,
          e.clientX - r.left,
          e.clientY - r.top,
          e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1),
        ),
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  return (
    <section
      className={`medical-viewport ${maximized ? "is-maximized" : ""}`}
      aria-label={`${axis} viewport`}
    >
      <div className="viewport-title">
        <span className={`axis-dot axis-${index}`} />
        {volume ? <Box size={13} /> : <Layers size={13} />}
        <b>{axis}</b>
        <span className="viewport-sim">{volume ? "DEMO MODEL" : "SYNTHETIC"}</span>
        <button aria-label={`Maximize ${axis}`} title={`Maximize ${axis}`} onClick={onMaximize}>
          <Maximize2 size={13} />
        </button>
      </div>
      <div
        ref={surface}
        className={`imaging-surface tool-${tool.toLowerCase()} ${mip ? "mip-simulated" : ""} source-${layer.toLowerCase().replaceAll(" ", "-")} comparison-${comparison.toLowerCase().replaceAll(" ", "-")}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
          const r = e.currentTarget.getBoundingClientRect();
          const point = {
            x: ((e.clientX - r.left) / r.width) * 100,
            y: ((e.clientY - r.top) / r.height) * 100,
          };
          if (tool === "Crosshair" || tool === "Select") setCross(point);
          if (tool === "Brush") setMarks((m) => [...m, point]);
          if (tool === "Eraser") setMarks([]);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x,
            dy = e.clientY - drag.current.y;
          if (volume) setRotation((r) => r + dx * 0.5);
          else if (tool === "Pan") setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
          else if (tool === "Zoom")
            setTransform((t) => ({
              ...t,
              z: Math.max(0.5, Math.min(5, t.z * Math.exp(-dy * 0.01))),
            }));
          else if (tool === "Window / level") {
            setWindow(Math.max(100, Math.min(900, windowWidth + dx * 2)));
            setLevel(Math.max(0, Math.min(100, level + dy * 0.4)));
          } else if (tool === "Brush") {
            const r = e.currentTarget.getBoundingClientRect();
            setMarks((m) => [
              ...m,
              {
                x: ((e.clientX - r.left) / r.width) * 100,
                y: ((e.clientY - r.top) / r.height) * 100,
              },
            ]);
          }
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {comparison === "Before/after slider" && !volume && (
          <>
            <div className="comparison-after" style={{ left: `${split}%` }} />
            <div className="comparison-divider" style={{ left: `${split}%` }}>
              <span>Before / After · Synthetic</span>
            </div>
          </>
        )}
        <span className="orientation top">{index === 0 ? "A" : "S"}</span>
        <span className="orientation left">{index === 2 ? "A" : "R"}</span>
        <span className="orientation right">{index === 2 ? "P" : "L"}</span>
        <span className="orientation bottom">{index === 0 ? "P" : "I"}</span>
        <div
          className="image-transform"
          style={{
            transform: `translate(${transform.x}px,${transform.y}px) scale(${transform.z * (focused ? 1.7 : 1)})`,
            transformOrigin: focused ? `${cross.x}% ${cross.y}%` : "0 0",
          }}
        >
          {volume ? (
            <div className="volume-rotation" style={{ transform: `rotate(${rotation}deg)` }}>
              <VesselModel volume />
            </div>
          ) : (
            <>
              {localImage ? (
                <img src={localImage} alt="Locally opened research image" />
              ) : (
                <canvas
                  ref={canvas}
                  style={
                    mip ? { filter: `contrast(${1.2 + slab / 50}) brightness(1.12)` } : undefined
                  }
                  aria-label={`Synthetic ${axis.toLowerCase()} brain image`}
                />
              )}
              <VesselModel />
            </>
          )}
        </div>
        {!volume && (
          <>
            <div className="crosshair-h" style={{ top: `${cross.y}%` }} />
            <div className="crosshair-v" style={{ left: `${cross.x}%` }} />
            <div className="crosshair-center" style={{ left: `${cross.x}%`, top: `${cross.y}%` }} />
            {marks.map((m, i) => (
              <i
                key={i}
                className="brush-mark"
                style={{
                  left: `${m.x}%`,
                  top: `${m.y}%`,
                  width: useStudio.getState().brush,
                  height: useStudio.getState().brush,
                  background:
                    useStudio.getState().labels.find((l) => l.id === useStudio.getState().selected)
                      ?.color ?? "var(--primary)",
                }}
              />
            ))}
          </>
        )}
        <div className="image-info">
          {mip && <span>MIP simulation · {slab} mm</span>}
          <span>{volume ? "Circle of Willis · Synthetic" : layer.toUpperCase()}</span>
          <span>{volume ? "Simulated surface preview" : `W: ${windowWidth}  L: ${level}`}</span>
        </div>
        <span className="zoom-info">
          {Math.round(transform.z * 100)}%<br />
          <span className="scale-rule" />
          50 mm
        </span>
        {volume && (
          <div className="orientation-cube">
            S<br />R &nbsp; A
          </div>
        )}
      </div>
      <div className="slice-control">
        {volume ? (
          <>
            <span>Drag to rotate · Scroll to zoom</span>
            <button
              aria-label="Reset 3D camera"
              onClick={() => {
                setRotation(0);
                setTransform({ z: 1, x: 0, y: 0 });
              }}
            >
              <RotateCcw size={13} />
            </button>
          </>
        ) : (
          <>
            <span>Slice</span>
            <input
              aria-label={`${axis} slice`}
              type="range"
              min="1"
              max={demoDepth}
              value={slice}
              onChange={(e) => setSlice(index, Number(e.target.value), demoDepth)}
            />
            <span className="slice-value">
              {slice} <em>/ {demoDepth}</em>
            </span>
          </>
        )}
      </div>
    </section>
  );
}
