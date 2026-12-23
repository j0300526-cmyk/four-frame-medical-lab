import { useEffect, useRef, useState } from "react";
import {
  Plus,
  ChevronDown,
  Layers,
  Eye,
  EyeOff,
  Trash2,
  Sparkles,
  Play,
  ArrowRight,
  Info,
  Check,
  Download,
  SlidersHorizontal,
  Clock,
  FileText,
} from "lucide-react";
import { useStudio, studies } from "@/lib/medvision/demo";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (s: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="research-select">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function Range({
  label,
  value,
  min = 0,
  max = 100,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
  suffix?: string;
}) {
  return (
    <div className="range-control">
      <div>
        <span>{label}</span>
        <b>
          {value}
          {suffix}
        </b>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
export function SegmentationPanel({ notice }: { notice: (s: string) => void }) {
  const {
    labels,
    selected,
    setSelected,
    updateLabel,
    deleteLabel,
    addLabel,
    brush,
    setBrush,
    opacity,
    setOpacity,
    setTool,
  } = useStudio();
  const [adding, setAdding] = useState(false),
    [name, setName] = useState(""),
    [mode, setMode] = useState("Manual");
  return (
    <>
      <div className="panel-title">
        <span>
          <Layers size={16} />
          Segmentation
        </span>
        <span className="small-tag">{labels.length} labels</span>
      </div>
      <div className="panel-tabs">
        <button className={mode === "Manual" ? "active" : ""} onClick={() => setMode("Manual")}>
          Manual
        </button>
        <button
          className={mode === "AI-assisted" ? "active" : ""}
          onClick={() => setMode("AI-assisted")}
        >
          <Sparkles size={13} />
          AI-assisted
        </button>
      </div>
      {mode === "AI-assisted" && (
        <div className="inline-note">
          Automatic segmentation is planned. Choose a model in AI Analysis to preview the workflow.
        </div>
      )}
      <div className="section-heading">
        SEGMENTATION LABELS
        <button aria-label="Add label" title="Add label" onClick={() => setAdding(!adding)}>
          <Plus size={15} />
        </button>
      </div>
      {adding && (
        <form
          className="add-label"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              addLabel(name.trim());
              setName("");
              setAdding(false);
            }
          }}
        >
          <input
            autoFocus
            aria-label="New label name"
            placeholder="Label name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button aria-label="Confirm new label">
            <Check size={14} />
          </button>
        </form>
      )}
      <div className="label-list">
        {labels.map((l) => (
          <div key={l.id} className={`label-row ${selected === l.id ? "selected" : ""}`}>
            <input
              type="color"
              value={l.color}
              aria-label={`${l.name} color`}
              onChange={(e) => updateLabel(l.id, { color: e.target.value })}
            />
            <button className="label-name" onClick={() => setSelected(l.id)}>
              {l.name}
            </button>
            <button
              aria-label={`Rename ${l.name}`}
              title="Rename label"
              onClick={() => {
                const next = window.prompt("Label name", l.name);
                if (next?.trim()) updateLabel(l.id, { name: next.trim() });
              }}
              className="rename-label"
            >
              ···
            </button>
            <button
              aria-label={`${l.visible ? "Hide" : "Show"} ${l.name}`}
              onClick={() => updateLabel(l.id, { visible: !l.visible })}
            >
              {l.visible ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
            <button
              className="delete-label"
              aria-label={`Delete ${l.name}`}
              onClick={() => deleteLabel(l.id)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      <button className="add-label-button" onClick={() => setAdding(true)}>
        <Plus size={14} />
        Add label
      </button>
      <div className="panel-section">
        <div className="section-heading">
          BRUSH SETTINGS
          <SlidersHorizontal size={13} />
        </div>
        <Range label="Brush size" value={brush} min={1} max={50} onChange={setBrush} suffix=" px" />
        <div className="brush-preview">
          <span
            style={{
              width: brush,
              height: brush,
              background: labels.find((l) => l.id === selected)?.color ?? "var(--primary)",
            }}
          />
          <div>
            Selected label<b>{labels.find((l) => l.id === selected)?.name ?? "None selected"}</b>
          </div>
          <button onClick={() => setTool("Brush")}>Paint</button>
        </div>
        <Range label="Overlay opacity" value={opacity} onChange={setOpacity} suffix="%" />
      </div>
      <div className="panel-section">
        <div className="section-heading">LABEL INFORMATION</div>
        <div className="info-row">
          <span>Annotation mode</span>
          <b>Manual</b>
        </div>
        <div className="info-row">
          <span>Coordinate space</span>
          <b>RAS</b>
        </div>
        <div className="info-row">
          <span>Mask type</span>
          <b>Demonstration</b>
        </div>
      </div>
      <div className="panel-bottom">
        <button
          className="outline-button full"
          onClick={() =>
            notice("Mask export is planned. The displayed overlays are synthetic, not voxel masks.")
          }
        >
          <Download size={14} />
          Export mask<span className="small-tag">Planned</span>
        </button>
        <p>
          <Info size={12} />
          Edits stay in this browser session.
        </p>
      </div>
    </>
  );
}
export function RegistrationPanel({ large = false }: { large?: boolean }) {
  const { comparison: mode, setComparison: setMode, split, setSplit } = useStudio();
  const [method, setMethod] = useState("Affine"),
    [fixed, setFixed] = useState("Patient CTA"),
    [moving, setMoving] = useState("Reference Atlas"),
    [registered, setRegistered] = useState("SyN Result"),
    [atlas, setAtlas] = useState("MNI152 · Cerebral atlas"),
    [progress, setProgress] = useState(0),
    [running, setRunning] = useState(false),
    [history, setHistory] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  function run() {
    setMode("Overlay comparison");
    setProgress(0);
    setRunning(true);
    timer.current = setInterval(
      () =>
        setProgress((p) => {
          if (p >= 90) {
            if (timer.current) clearInterval(timer.current);
            setRunning(false);
            setHistory((h) => [
              ` ${method} · Simulated · ${new Date().toLocaleTimeString()}`,
              ...h,
            ]);
            return 100;
          }
          return p + 10;
        }),
      180,
    );
  }
  return (
    <div className={large ? "registration-panel large-panel" : "registration-panel"}>
      <div className="panel-title">
        <span>
          <Layers size={16} />
          Registration
        </span>
        <span className="small-tag">SIMULATION</span>
      </div>
      <div className="panel-section">
        <label>Fixed image</label>
        <Choice
          label="Fixed image"
          value={fixed}
          options={["Patient CTA", "Reference Atlas", "Ground Truth"]}
          onChange={setFixed}
        />
        <label>Moving image</label>
        <Choice
          label="Moving image"
          value={moving}
          options={["Patient CTA", "Reference Atlas", "Ground Truth"]}
          onChange={setMoving}
        />
        <label>Registered image</label>
        <Choice
          label="Registered image"
          value={registered}
          options={["SyN Result", "VoxelMorph Result", "NiftyReg Result"]}
          onChange={(v) => {
            setRegistered(v);
            useStudio.getState().setLayer(v);
          }}
        />
        <label>Reference atlas</label>
        <Choice
          label="Reference atlas"
          value={atlas}
          options={["MNI152 · Cerebral atlas", "AAL · Anatomical atlas"]}
          onChange={setAtlas}
        />
        <label>Registration method</label>
        <Choice
          label="Registration method"
          value={method}
          options={["Rigid", "Affine", "SyN", "VoxelMorph", "NiftyReg"]}
          onChange={setMethod}
        />
        <label>Visualization</label>
        <Choice
          label="Visualization"
          value={mode}
          options={[
            "Original image",
            "Moving image",
            "Registered image",
            "Overlay comparison",
            "Checkerboard comparison",
            "Before/after slider",
          ]}
          onChange={setMode}
        />
        {mode === "Before/after slider" && (
          <Range label="Comparison split" value={split} onChange={setSplit} suffix="%" />
        )}
        <button
          className="primary-button full"
          onClick={run}
          disabled={running || fixed === moving}
        >
          <Play size={14} />
          {running ? `Simulating… ${progress}%` : "Run simulated registration"}
        </button>
        {progress > 0 && <progress value={progress} max={100} />}
        <div className="inline-note">
          <Info size={13} />
          Registration execution is planned. This workflow is simulated.
        </div>
      </div>
      {history.length > 0 && (
        <div className="panel-section">
          <div className="section-heading">MOCK RESEARCH METRICS</div>
          <div className="mock-metrics">
            <div>
              Dice<b>0.92</b>
            </div>
            <div>
              Hausdorff<b>2.4 mm</b>
            </div>
            <div>
              TRE<b>1.2 mm</b>
            </div>
          </div>
          <div className="section-heading">HISTORY</div>
          {history.map((h, i) => (
            <p className="history-item" key={i}>
              <Clock size={12} />
              {h}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
export function AIAnalysisPanel() {
  const [model, setModel] = useState("nnU-Net"),
    [status, setStatus] = useState("Ready"),
    [runs, setRuns] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <div className="ai-panel">
      <div className="panel-title">
        <span>
          <Sparkles size={16} />
          AI Analysis
        </span>
        <span className="small-tag">SIMULATION</span>
      </div>
      <div className="panel-section">
        <div className="ai-symbol">
          <Sparkles size={24} />
        </div>
        <h3>Explore AI-assisted workflows</h3>
        <p className="muted-text">Configure a research model and preview the inference process.</p>
        <label>Research model</label>
        <Choice
          label="Research model"
          value={model}
          options={["nnU-Net", "U-Net", "VoxelMorph"]}
          onChange={setModel}
        />
        <label>Input volume</label>
        <div className="input-volume">
          <Layers size={16} />
          TOF · Cerebral angiography
          <Check size={14} />
        </div>
        <div className="info-row">
          <span>Input validation</span>
          <b className="success-text">Demo input ready</b>
        </div>
        <div className="info-row">
          <span>Execution</span>
          <b>Simulated · No engine</b>
        </div>
        <button
          className="primary-button full"
          disabled={status === "Processing"}
          onClick={() => {
            setStatus("Processing");
            timer.current = setTimeout(() => {
              setStatus("Simulation complete");
              setRuns((r) => [`${model} · Simulation complete`, ...r]);
            }, 1400);
          }}
        >
          <Sparkles size={14} />
          {status === "Processing" ? "Simulating inference…" : "Run simulated inference"}
        </button>
        <p role="status">{status}</p>
        <div className="inline-note">
          Synthetic vessel overlays are shown in the viewer. No AI model is run; no diagnostic
          conclusions are produced.
        </div>
      </div>
      <div className="panel-section">
        <div className="section-heading">EXECUTION HISTORY</div>
        {runs.length === 0 ? (
          <p className="muted-text">No simulations in this session.</p>
        ) : (
          runs.map((r, i) => (
            <p className="history-item" key={i}>
              <Check size={12} />
              {r}
            </p>
          ))
        )}
      </div>
    </div>
  );
}
export function ReportPanel() {
  const { labels } = useStudio();
  return (
    <div className="report-panel">
      <div className="panel-title">
        <span>
          <FileText size={16} />
          Research report
        </span>
        <span className="small-tag">DRAFT</span>
      </div>
      <div className="panel-section">
        <h3>Cerebral vasculature study</h3>
        <p className="muted-text">Demonstration study · MV-2024-001</p>
        <div className="report-summary">
          <div className="section-heading">SESSION SUMMARY</div>
          <div className="info-row">
            <span>Segmentation labels</span>
            <b>{labels.length}</b>
          </div>
          <div className="info-row">
            <span>Visible layers</span>
            <b>{labels.filter((l) => l.visible).length}</b>
          </div>
          <div className="info-row">
            <span>Source</span>
            <b>Synthetic data</b>
          </div>
        </div>
        <label>Research notes</label>
        <textarea
          aria-label="Research notes"
          placeholder="Add observations about your research workflow…"
          rows={7}
        />
        <div className="inline-note">
          Not a clinical report. All images and metrics are demonstrations.
        </div>
        <button className="outline-button full" onClick={() => window.print()}>
          <FileText size={14} />
          Print research summary
        </button>
      </div>
    </div>
  );
}
