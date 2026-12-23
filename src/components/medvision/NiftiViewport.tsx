import { useEffect, useRef, useState } from "react";
import { Box, Layers, Maximize2, RotateCcw } from "lucide-react";
import { useViewer, baseOf, roles, windowFor } from "@/lib/medvision/store";
import { sliceAt } from "@/lib/medvision/spatial";

const planes = ["Axial", "Coronal", "Sagittal", "3D volume"];

export function NiftiViewport({
  indexes,
  maximized,
  onMaximize,
}: {
  indexes: number[];
  maximized: number | null;
  onMaximize: (i: number | null) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const s = useViewer();
  const base = baseOf(s)!;
  const [status, setStatus] = useState("Starting WebGL2…");
  const [error, setError] = useState("");

  useEffect(() => {
    if (import.meta.env.SSR || error) return;
    let alive = true,
      dispose: () => void = () => {};
    setStatus("Starting WebGL2…");
    void import("@/lib/medvision/niivue")
      .then(({ mountViewer }) => {
        if (alive && host.current)
          dispose = mountViewer(
            host.current,
            () => {
              if (alive) setStatus("");
            },
            (reason) => {
              if (alive) setError(reason);
            },
          );
      })
      .catch(() => {
        if (alive) setError("Could not load the local NiiVue renderer.");
      });
    return () => {
      alive = false;
      dispose();
    };
  }, [error]);
  return (
    <>
      <div className={"viewport-grid local-grid panels-" + indexes.length}>
        <div ref={host} className="local-canvas" />
        {indexes.map((i) => {
          const name = planes[i]!;
          const slice = i === 3 ? null : sliceAt(base.grid, s.world, i);
          return (
            <section key={i} aria-label={name + " viewport"} className="medical-viewport">
              <div className="viewport-title">
                <span className={"axis-dot axis-" + i} />
                {i === 3 ? <Box size={13} /> : <Layers size={13} />}
                <b>{name}</b>
                <span className="viewport-sim">NIfTI</span>
                <button
                  aria-label={(maximized === i ? "Restore " : "Maximize ") + name}
                  onClick={() => onMaximize(maximized === i ? null : i)}
                >
                  <Maximize2 size={13} />
                </button>
              </div>
              <div data-plane={i} />
              <div className="slice-control">
                {slice ? (
                  <>
                    <span>Slice</span>
                    <input
                      aria-label={name + " slice"}
                      type="range"
                      min={1}
                      max={slice.max}
                      value={slice.value}
                      onChange={(e) => s.slice(i, Number(e.target.value))}
                    />
                    <span>
                      {slice.value} / {slice.max}
                    </span>
                  </>
                ) : (
                  <span>Drag to rotate · Scroll to zoom</span>
                )}
              </div>
            </section>
          );
        })}
        {(status || error) && (
          <div className="local-status" role="status">
            {error || status}
            {error && (
              <button
                className="outline-button"
                onClick={() => {
                  setError("");
                }}
              >
                Retry viewer
              </button>
            )}
          </div>
        )}
      </div>
      <div className="viewer-bottom-bar">
        <span>RAS · {s.world.map((x) => x.toFixed(2)).join(" / ")} mm</span>
        <span>
          {roles[s.base!]}
          {s.overlay && " + " + roles[s.overlay]}
        </span>
      </div>
      <div className="window-panel local-window">
        <div>
          <b>Window / Level</b>
          <span>Scroll for slices · Z + scroll to zoom</span>
        </div>
        {(["width", "level"] as const).map((k) => {
          const span = base.range[1] - base.range[0];
          const name = k === "width" ? "Window" : "Level";
          return (
            <div className="range-control" key={k}>
              <div>
                <span>{name}</span>
                <b>{+s[k].toPrecision(5)}</b>
              </div>
              <input
                type="range"
                aria-label={name}
                step="any"
                min={k === "width" ? span / 10000 : base.range[0]}
                max={k === "width" ? span * 2 : base.range[1]}
                value={s[k]}
                onChange={(e) => useViewer.setState({ [k]: Number(e.target.value) })}
              />
            </div>
          );
        })}
        <button
          aria-label="Reset window and level"
          onClick={() => useViewer.setState(windowFor(base))}
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </>
  );
}
