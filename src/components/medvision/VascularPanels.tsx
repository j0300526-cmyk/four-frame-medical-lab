import { Crosshair, Download, Eye, EyeOff, Focus, Layers, Network, Target } from "lucide-react";
import { useStudio } from "@/lib/medvision/demo";
import {
  algorithms,
  dataLayers,
  exportMetrics,
  mockMetrics,
  vesselDefinitions,
} from "@/lib/medvision/vascular";
import { Range } from "./Panels";
import { VesselModel } from "./MedicalViewport";
export function DataExplorer() {
  const { layer, setLayer, labels, selected, setSelected, updateLabel } = useStudio();
  return (
    <>
      <div className="section-heading">
        DATA EXPLORER<span className="small-tag">SYNTHETIC</span>
      </div>
      <div className="data-layer-list">
        {dataLayers.map((l, i) => (
          <button key={l} className={layer === l ? "active" : ""} onClick={() => setLayer(l)}>
            <Layers size={14} />
            <span>{l}</span>
            <small>{i === 0 ? "CTA" : i === 1 ? "ATLAS" : i === 2 ? "GT" : "PRED"}</small>
          </button>
        ))}
      </div>
      <div className="section-heading vessel-heading">
        VESSEL EXPLORER<span>{labels.length}</span>
      </div>
      <div className="vessel-tree">
        {labels.map((l) => (
          <div key={l.id} className={`vessel-tree-row ${selected === l.id ? "active" : ""}`}>
            <span style={{ background: l.color }} />
            <button aria-label={`Select vessel ${l.name}`} onClick={() => setSelected(l.id)}>
              <b>{l.name}</b>
              <small>{vesselDefinitions.find((v) => v.id === l.id)?.full ?? "Custom label"}</small>
            </button>
            <button
              aria-label={`${l.visible ? "Hide" : "Show"} vessel ${l.name}`}
              onClick={() => updateLabel(l.id, { visible: !l.visible })}
            >
              {l.visible ? <Eye size={12} /> : <EyeOff size={12} />}
            </button>
          </div>
        ))}
      </div>
      <a
        className="topcow-source"
        href="https://topcow24.grand-challenge.org/data/"
        target="_blank"
        rel="noreferrer"
      >
        TopCoW 2024 label definitions ↗
      </a>
    </>
  );
}
export function VesselDetail() {
  const s = useStudio();
  const vessel = s.labels.find((l) => l.id === s.selected);
  const rows = mockMetrics.filter((r) => r.vessel === vessel?.name);
  return (
    <div className="vessel-detail">
      <div className="panel-title">
        <span>
          <Target size={15} />
          Vessel detail
        </span>
        <span className="small-tag">DEMO</span>
      </div>
      <div className="selected-vessel">
        <span style={{ background: vessel?.color }} />
        <div>
          <h2>{vessel?.name ?? "Select a vessel"}</h2>
          <p>
            {vesselDefinitions.find((v) => v.id === s.selected)?.full ?? "Custom research label"}
          </p>
        </div>
        <span className="small-tag">#{s.selected}</span>
      </div>
      <div className="vessel-preview">
        <VesselModel volume selectedOnly />
        <span>Magnified selected vessel · Synthetic</span>
      </div>
      <div className="panel-section">
        <div className="section-heading">COMPARISON LAYERS</div>
        {(
          [
            { key: "gt", name: "Ground Truth", color: "var(--crosshair)" },
            { key: "prediction", name: "Prediction", color: "var(--primary)" },
            { key: "fp", name: "False Positive", color: "var(--error-fp)" },
            { key: "fn", name: "False Negative", color: "var(--error-fn)" },
          ] as const
        ).map((l) => (
          <label className="layer-check" key={l.key}>
            <input type="checkbox" checked={s[l.key]} onChange={() => s.toggleLayer(l.key)} />
            <i style={{ background: l.color }} />
            {l.name}
            <span>{l.key === "gt" ? "GT" : l.key === "prediction" ? "PRED" : "ERROR"}</span>
          </label>
        ))}
        <Range label="Overlay opacity" value={s.opacity} onChange={s.setOpacity} suffix="%" />
        <div className="focus-buttons">
          <button
            className={s.isolated ? "active" : ""}
            aria-pressed={s.isolated}
            onClick={s.setIsolated}
          >
            <Target size={13} />
            Isolate vessel
          </button>
          <button
            className={s.focused ? "active" : ""}
            aria-pressed={s.focused}
            onClick={s.setFocused}
          >
            <Focus size={13} />
            ROI focus
          </button>
        </div>
      </div>
      <div className="panel-section">
        <div className="section-heading">
          VESSEL PERFORMANCE<span className="small-tag">MOCK</span>
        </div>
        <MetricsTable rows={rows} />
        <p className="metric-note">Illustrative values only. Not computed from images.</p>
      </div>
      <div className="panel-section">
        <div className="section-heading">
          <Network size={13} />
          CONNECTIVITY · MOCK
        </div>
        <div className="info-row">
          <span>Reference components</span>
          <b>1</b>
        </div>
        <div className="info-row">
          <span>Current layer</span>
          <b>{s.layer}</b>
        </div>
        <div className="inline-note">
          Error maps and MIP are synthetic visual simulations, not voxel-derived results.
        </div>
      </div>
    </div>
  );
}
export function MetricsTable({ rows }: { rows: typeof mockMetrics }) {
  return (
    <table className="metrics-table">
      <thead>
        <tr>
          <th>Method</th>
          <th>Dice</th>
          <th>clDice</th>
          <th>HD95</th>
          <th title="Connected Components">CC</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.vessel}-${r.algorithm}`}>
            <td>{r.algorithm}</td>
            <td>{r.dice.toFixed(3)}</td>
            <td>{r.clDice.toFixed(3)}</td>
            <td>{r.hd95.toFixed(2)}</td>
            <td>{r.components}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function EvaluationPanel() {
  const { selected } = useStudio();
  const vessel = vesselDefinitions.find((v) => v.id === selected)?.name ?? "R-MCA";
  return (
    <div className="evaluation-workspace">
      <div className="evaluation-heading">
        <div>
          <span className="section-heading">RESEARCH BENCHMARK · SYNTHETIC DATA</span>
          <h2>Vessel-wise evaluation</h2>
          <p>Compare topology, overlap, and connectivity across registration methods.</p>
        </div>
        <button className="outline-button" onClick={exportMetrics}>
          <Download size={14} />
          Export demo CSV
        </button>
      </div>
      <div className="evaluation-chart">
        <div className="section-heading">ALGORITHM COMPARISON · MOCK DICE</div>
        {algorithms.map((a) => {
          const rows = mockMetrics.filter((r) => r.algorithm === a);
          const avg = rows.reduce((n, r) => n + r.dice, 0) / rows.length;
          return (
            <div className="metric-bar" key={a}>
              <span>{a}</span>
              <div>
                <i style={{ width: `${avg * 100}%` }} />
              </div>
              <b>{avg.toFixed(3)}</b>
            </div>
          );
        })}
        <div className="metric-note">
          Illustrative comparison — no algorithms have been evaluated.
        </div>
      </div>
      <div className="evaluation-table-wrap">
        <div className="section-heading">VESSEL-WISE PERFORMANCE · MOCK METRICS</div>
        <table className="metrics-table">
          <thead>
            <tr>
              <th>Vessel</th>
              <th>Method</th>
              <th>Dice</th>
              <th>clDice</th>
              <th>HD95 (mm)</th>
              <th>Connected Components</th>
            </tr>
          </thead>
          <tbody>
            {mockMetrics.map((r) => (
              <tr
                key={`${r.vessel}-${r.algorithm}`}
                className={r.vessel === vessel ? "highlighted" : ""}
              >
                <td>{r.vessel}</td>
                <td>{r.algorithm}</td>
                <td>{r.dice}</td>
                <td>{r.clDice}</td>
                <td>{r.hd95}</td>
                <td>{r.components}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="evaluation-history">
        <h3>Connectivity analysis · Mock</h3>
        <p>
          Reference: one component per vessel. Demonstration prediction counts appear above; no
          topology engine is connected.
        </p>
        <h3>Experiment history</h3>
        <div className="history-item">
          EXP-DEMO-001 · SyN / VoxelMorph / NiftyReg · Synthetic fixture · Not executed
        </div>
      </div>
    </div>
  );
}
