import { Eye, EyeOff, Plus, Target, X } from "lucide-react";
import {
  baseOf,
  overlayOf,
  blocked,
  labelFor,
  roles,
  roleKeys,
  useViewer,
  type Role,
} from "@/lib/medvision/store";
import { Range } from "./Panels";

export function ImportRoles({ choose }: { choose: (r: Role) => void }) {
  return (
    <div className="local-import" aria-label="Import destination">
      <div className="section-heading">OPEN LOCAL FILE</div>
      {roleKeys.map((r) => (
        <button key={r} onClick={() => choose(r)}>
          <Plus size={14} />
          {roles[r]}
        </button>
      ))}
      <small>NIfTI · .nii / .nii.gz</small>
    </div>
  );
}

export function LocalExplorer({ choose, clear }: { choose: (r: Role) => void; clear: () => void }) {
  const s = useViewer(),
    base = baseOf(s),
    mask = overlayOf(s);
  const ids = Object.keys(mask?.regions ?? {}).map(Number);
  return (
    <>
      <div className="section-heading">
        LOCAL FILES<span className="small-tag">NIfTI</span>
      </div>
      <div className="local-files">
        {roleKeys.map((r) => {
          const v = s.files[r],
            reason = blocked(s, r),
            active = r === s.base || r === s.overlay;
          return (
            <div key={r}>
              <div className={active ? "current" : ""}>
                <button
                  disabled={!!reason}
                  aria-pressed={active}
                  onClick={() => (v ? s.show(r) : choose(r))}
                >
                  {v ? active ? <Eye size={13} /> : <EyeOff size={13} /> : <Plus size={13} />}
                  {roles[r]}
                </button>
                {v && (
                  <button aria-label={"Remove " + roles[r]} onClick={() => s.put(r, null)}>
                    <X size={13} />
                  </button>
                )}
              </div>
              {v && (
                <small>
                  {v.grid.dims.join(" × ")} · {v.grid.orientation}
                </small>
              )}
              {reason && <p role="alert">{reason} · overlay blocked</p>}
            </div>
          );
        })}
      </div>
      {base && (
        <div className="inline-note">
          Voxel spacing · {base.grid.spacing.map((n) => +n.toPrecision(4)).join(" × ")} mm
        </div>
      )}
      <button className="outline-button full" onClick={clear}>
        Clear files &amp; return to demo
      </button>
      <div className="section-heading vessel-heading">
        VESSEL EXPLORER<span>{ids.length}</span>
      </div>
      {mask ? (
        <label className="layer-check">
          <input
            type="checkbox"
            checked={s.topcow}
            onChange={(e) => useViewer.setState({ topcow: e.target.checked })}
          />
          Use TopCoW 2024 names
        </label>
      ) : (
        <div className="inline-note">Select a compatible mask to explore its labels.</div>
      )}
      {mask && !ids.length && <div className="inline-note">No foreground labels in this mask.</div>}
      <div className="vessel-tree">
        {ids.map((id) => {
          const l = labelFor(s, id),
            hidden = s.hidden.includes(id);
          return (
            <div key={id} className={"vessel-tree-row " + (s.selected === id ? "active" : "")}>
              <input
                type="color"
                aria-label={"Color " + l.name}
                value={l.color}
                onChange={(e) =>
                  useViewer.setState({ colors: { ...s.colors, [id]: e.target.value } })
                }
              />
              <button aria-label={"Select vessel " + l.name} onClick={() => s.focus(id)}>
                <b>{l.name}</b>
                <small>{l.full}</small>
              </button>
              <button
                aria-label={(hidden ? "Show " : "Hide ") + l.name}
                onClick={() =>
                  useViewer.setState({
                    hidden: hidden ? s.hidden.filter((k) => k !== id) : [...s.hidden, id],
                  })
                }
              >
                {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function LocalAnalysis({ panel }: { panel: string }) {
  const s = useViewer(),
    mask = overlayOf(s);
  const region = s.selected ? mask?.regions?.[s.selected] : null;
  if (panel !== "Vessel Detail" && panel !== "Segmentation")
    return (
      <div className="panel-section">
        <h3>{panel} · Planned</h3>
        <p className="inline-note">
          Registration, automatic segmentation, evaluation and reporting are unavailable for local
          volumes. Import existing results in Data explorer.
        </p>
      </div>
    );
  return (
    <>
      <div className="panel-title">
        <span>
          <Target size={15} />
          {panel}
        </span>
        <span className="small-tag">LOCAL</span>
      </div>
      <div className="panel-section">
        <div className="section-heading">COMPARE MASKS</div>
        {(["gt", "prediction", "registeredMask"] as const).map((r) => (
          <label key={r} className="layer-check">
            <input
              type="checkbox"
              disabled={!s.files[r] || !!blocked(s, r)}
              checked={s.overlay === r}
              onChange={() => s.show(r)}
            />
            {roles[r]}
          </label>
        ))}
        <p className="metric-note">
          Switch masks at the same RAS position. One overlay is visible at a time.
        </p>
        <Range
          label="Overlay opacity"
          value={s.opacity}
          onChange={(opacity) => useViewer.setState({ opacity })}
          suffix="%"
        />
      </div>
      <div className="panel-section">
        {region && s.selected ? (
          <>
            <h3>
              {labelFor(s, s.selected).name} · #{s.selected}
            </h3>
            <div className="info-row">
              <span>Voxels</span>
              <b>{region.count.toLocaleString()}</b>
            </div>
            <div className="section-heading">NATIVE VOXELS · ZERO-BASED</div>
            {Object.entries({
              Minimum: region.min,
              Maximum: region.max,
              Target: region.target,
            }).map(([label, p]) => (
              <div className="info-row" key={label}>
                <span>{label}</span>
                <b>{p.join(" / ")}</b>
              </div>
            ))}
            <div className="focus-buttons">
              <button
                className={s.isolated ? "active" : ""}
                aria-pressed={s.isolated}
                onClick={() => useViewer.setState({ isolated: !s.isolated })}
              >
                Isolate vessel
              </button>
              <button onClick={() => s.focus(s.selected)}>Refocus</button>
            </div>
            <button className="outline-button full" onClick={() => s.focus(null)}>
              Clear selection
            </button>
          </>
        ) : (
          <p className="inline-note">
            Select a label in Vessel explorer to focus an occupied voxel. Only labels present in the
            active mask are listed.
          </p>
        )}
      </div>
      <p className="inline-note">
        Read-only masks · Editing, AI segmentation and measurement tools are planned.
      </p>
    </>
  );
}
