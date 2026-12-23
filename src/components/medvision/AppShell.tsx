import { useViewer, baseOf, roles, type Role } from "@/lib/medvision/store";
import { loadLocal } from "@/lib/medvision/local-volume";
import { NiftiViewport } from "./NiftiViewport";
import { LocalExplorer, LocalAnalysis, ImportRoles } from "./LocalPanels";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Box,
  Brain,
  Brush,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Crosshair,
  Eraser,
  FileText,
  Filter,
  FolderOpen,
  Grid2X2,
  Hand,
  Layers,
  LayoutDashboard,
  Link2,
  Maximize,
  Monitor,
  Moon,
  MousePointer2,
  PanelLeftClose,
  PanelRightClose,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Undo2,
  Upload,
  WandSparkles,
  ZoomIn,
  Ruler,
  Pentagon,
} from "lucide-react";
import { MedicalViewport } from "./MedicalViewport";
import {
  AIAnalysisPanel,
  Choice,
  Range,
  RegistrationPanel,
  ReportPanel,
  SegmentationPanel,
} from "./Panels";
import { studies, useStudio } from "@/lib/medvision/demo";
import { formatSupport } from "@/lib/medvision/adapters";
import { Link } from "@tanstack/react-router";
import { DataExplorer, VesselDetail, EvaluationPanel } from "./VascularPanels";
const realTools = ["Crosshair", "Pan", "Zoom", "Window / level"];
const modules = [
  { name: "Studies", icon: FolderOpen },
  { name: "Viewer", icon: Monitor },
  { name: "Segmentation", icon: Layers },
  { name: "Registration", icon: Link2 },
  { name: "Evaluation", icon: Activity },
];
const tools = [
  { name: "Select", icon: MousePointer2, key: "V" },
  { name: "Pan", icon: Hand, key: "H" },
  { name: "Zoom", icon: ZoomIn, key: "Z" },
  { name: "Crosshair", icon: Crosshair, key: "C" },
  { name: "Window / level", icon: SlidersHorizontal, key: "W" },
  { name: "Brush", icon: Brush, key: "B" },
  { name: "Eraser", icon: Eraser, key: "E" },
  { name: "Polygon", icon: Pentagon, key: "P" },
  { name: "ROI", icon: Square, key: "R" },
  { name: "Distance", icon: Ruler, key: "D" },
];
export function AppShell({ module }: { module: string }) {
  const [hydrated, setHydrated] = useState(false),
    [dark, setDark] = useState(true),
    [left, setLeft] = useState(true),
    [right, setRight] = useState(true),
    [study, setStudy] = useState(2),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState(false),
    [layout, setLayout] = useState("4 panels"),
    [maximized, setMaximized] = useState<number | null>(null),
    [tab, setTab] = useState("Vessel Detail"),
    [message, setMessage] = useState(""),
    [localImage, setLocalImage] = useState<string | null>(null),
    [localName, setLocalName] = useState(""),
    [leftWidth, setLeftWidth] = useState(235),
    [rightWidth, setRightWidth] = useState(278),
    [showHelp, setShowHelp] = useState(false);
  const viewer = useViewer(),
    real = Object.keys(viewer.files).length > 0;
  const [picker, setPicker] = useState(false),
    [busy, setBusy] = useState<Role | null>(null);
  const role = useRef<Role>("patient"),
    pending = useRef<AbortController | null>(null);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(null);
  }
  function clear() {
    cancel();
    viewer.clear();
    demoReset();
    setMaximized(null);
    setMessage("");
    setPicker(false);
  }
  function choose(r: Role) {
    role.current = r;
    setPicker(false);
    input.current?.click();
  }
  useEffect(
    () => () => {
      pending.current?.abort();
      useViewer.getState().clear();
    },
    [],
  );
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const {
    tool: demoTool,
    setTool: setDemoTool,
    sync,
    setSync,
    undo,
    redo,
    history,
    future,
    reset: demoReset,
    opacity,
    setOpacity,
    window: contrast,
    level,
    setWindow: setContrast,
    setLevel,
    setComparison,
    mip,
    setMip,
    slab,
    setSlab,
  } = useStudio();
  const tool = real ? viewer.tool : demoTool;
  const setTool = useCallback(
    (tool: string) => {
      if (real) useViewer.setState({ tool });
      else setDemoTool(tool);
    },
    [real, setDemoTool],
  );
  const reset = real ? viewer.reset : demoReset;
  const active = studies[study] ?? studies[0]!;
  useEffect(() => {
    setHydrated(true);
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);
  useEffect(
    () => () => {
      if (localImage) URL.revokeObjectURL(localImage);
    },
    [localImage],
  );
  function notice(text: string) {
    setMessage(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setMessage(""), 6500);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const t = tools.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (t) {
        if (real && !realTools.includes(t.name)) return;
        if (["Polygon", "ROI", "Distance"].includes(t.name)) {
          notice(`${t.name} measurement is planned. Brush and crosshair are available.`);
          return;
        }
        setTool(t.name);
      }
      if (e.key === "Escape") {
        setMaximized(null);
        setPicker(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [setTool, real]);
  async function openFile(file: File | undefined, r: Role = "patient") {
    if (!file) return;
    cancel();
    const request = new AbortController();
    pending.current = request;
    setBusy(r);
    setMessage("");
    setPicker(false);
    try {
      if (!real && r === "patient" && /\.(png|jpe?g)$/i.test(file.name)) {
        const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
        if (!(
          [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n) ||
          (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
        ))
          throw Error("Invalid PNG or JPEG.");
        if (request.signal.aborted) return;
        setLocalImage(URL.createObjectURL(file));
        setLocalName("Local image");
        return;
      }
      const v = await loadLocal(file, r, request.signal);
      if (request.signal.aborted) return;
      setLocalImage(null);
      setLocalName("");
      setLeft(true);
      viewer.put(r, v);
    } catch (error) {
      if (!request.signal.aborted)
        notice(
          roles[r] +
            " · " +
            (error instanceof Error ? error.message : "Unable to open the volume."),
        );
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setBusy(null);
      }
    }
  }
  function resize(side: "left" | "right", event: React.PointerEvent) {
    const start = event.clientX,
      initial = side === "left" ? leftWidth : rightWidth;
    const move = (e: PointerEvent) => {
      const w = Math.max(
        190,
        Math.min(370, initial + (e.clientX - start) * (side === "left" ? 1 : -1)),
      );
      if (side === "left") setLeftWidth(w);
      else setRightWidth(w);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }
  const axes = ["Axial CTA", "Coronal CTA", "Sagittal CTA", "3D Circle of Willis"];
  const indexes =
    maximized !== null
      ? [maximized]
      : module === "3D Visualization"
        ? [3]
        : layout === "1 panel"
          ? [0]
          : layout === "2 panels"
            ? [0, 1]
            : [0, 1, 2, 3];
  useEffect(() => {
    setTab(
      module === "Registration"
        ? "Registration"
        : module === "AI Analysis"
          ? "AI Analysis"
          : module === "Reports"
            ? "Report"
            : module === "Segmentation"
              ? "Segmentation"
              : "Vessel Detail",
    );
    if (module === "Registration") setComparison("Overlay comparison");
    else setComparison("Original image");
  }, [module, setComparison]);
  const panel = tab;
  return (
    <div
      ref={root}
      className={`studio-app ${dark ? "dark" : ""}`}
      data-testid={hydrated ? "studio-ready" : "studio-loading"}
    >
      <header className="app-header">
        <Link to="/" search={{ module: "Viewer" }} className="brand">
          <span className="brand-mark">
            <Box size={23} />
          </span>
          <span>
            Vascular <b>Studio</b>
          </span>
          <span className="version-tag">BETA</span>
        </Link>
        <div className="header-center">
          <span className="workspace-dot" />
          Cerebral vascular research
          <ChevronDown size={13} />
        </div>
        <div className="header-actions">
          <span className="local-badge">
            <span />
            Local session
          </span>
          <button title="Switch theme" aria-label="Switch theme" onClick={() => setDark(!dark)}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button aria-label="Help" onClick={() => setShowHelp(!showHelp)}>
            <CircleHelp size={18} />
          </button>
          <div className="avatar">RK</div>
        </div>
      </header>
      <nav className="module-nav" aria-label="Application modules">
        {modules.map((m) => (
          <Link
            key={m.name}
            to="/"
            search={{ module: m.name }}
            className={module === m.name ? "active" : ""}
          >
            <m.icon size={15} />
            {m.name}
          </Link>
        ))}
        <Link
          to="/"
          search={{ module: "Settings" }}
          className={`settings-link ${module === "Settings" ? "active" : ""}`}
        >
          <Settings size={15} />
          Settings
        </Link>
      </nav>
      <div className="workspace-heading">
        <div>
          <span className="workspace-path">
            Workspace <ChevronRight size={12} />
            {module}
          </span>
          <h1>
            {module === "Viewer" ? "Circle of Willis" : module}
            <span className="study-type">
              {real ? "LOCAL NIfTI" : active.modality + " · SYNTHETIC"}
            </span>
          </h1>
        </div>
        <div className="workspace-heading-actions">
          <span className="demo-badge">{real ? "Local volume" : "Demonstration study"}</span>
          {busy ? (
            <button className="outline-button" onClick={cancel}>
              Loading {roles[busy]} · Cancel
            </button>
          ) : (
            <div className="import-anchor">
              <button
                className="outline-button"
                aria-expanded={picker}
                onClick={() => setPicker(!picker)}
              >
                <Upload size={14} />
                Import files
              </button>
              {picker && <ImportRoles choose={choose} />}
            </div>
          )}
        </div>
      </div>
      <div className="workspace-body">
        <aside
          className={`study-explorer ${left ? "" : "collapsed"}`}
          style={{ width: left ? leftWidth : 45 }}
        >
          <div className="panel-title">
            <span>
              {left && (
                <>
                  <FolderOpen size={15} />
                  Data explorer
                </>
              )}
            </span>
            <button aria-label="Toggle study explorer" onClick={() => setLeft(!left)}>
              <PanelLeftClose size={16} />
            </button>
          </div>
          {left && (
            <>
              <div className="explorer-content">
                {real ? (
                  <LocalExplorer choose={choose} clear={clear} />
                ) : (
                  <>
                    <button className="new-study" onClick={() => choose("patient")}>
                      <Plus size={15} />
                      New study<span>⌘ N</span>
                    </button>
                    <div className="search-row">
                      <Search size={14} />
                      <input
                        aria-label="Search studies"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search studies…"
                      />
                      <button
                        aria-label="Filter MR studies"
                        aria-pressed={filter}
                        onClick={() => setFilter(!filter)}
                      >
                        <Filter size={13} />
                      </button>
                    </div>
                    <div className="section-heading">
                      STUDIES{" "}
                      <span>
                        {
                          studies.filter(
                            (s) =>
                              (!filter || s.modality === "MR") &&
                              `${s.name} ${s.id}`.toLowerCase().includes(search.toLowerCase()),
                          ).length
                        }
                      </span>
                    </div>
                    <DataExplorer />
                    <details className="study-details-list" open={module === "Studies"}>
                      <summary>Demonstration studies</summary>
                      <div className="study-list">
                        {studies.map(
                          (s, i) =>
                            (!filter || s.modality === "MR") &&
                            `${s.name} ${s.id}`.toLowerCase().includes(search.toLowerCase()) && (
                              <button
                                key={s.id}
                                className={`study-card ${study === i ? "active" : ""}`}
                                onClick={() => {
                                  setStudy(i);
                                  setLocalImage(null);
                                  setLocalName("");
                                  reset();
                                }}
                              >
                                <div className="study-icon">
                                  <Brain size={19} />
                                </div>
                                <div>
                                  <b>{s.name}</b>
                                  <span>{s.id}</span>
                                  <small>
                                    {s.date}
                                    <em>{s.modality}</em>
                                  </small>
                                </div>
                                {study === i && <span className="study-active-dot" />}
                              </button>
                            ),
                        )}
                      </div>
                    </details>
                    <details className="legacy-series">
                      <summary>Series & study details</summary>
                      <div className="section-heading series-heading">
                        IMAGE SERIES <ChevronDown size={13} />
                      </div>
                      {[
                        {
                          name: active.series,
                          detail: active.dimensions.join(" × "),
                          type: "volume",
                        },
                        {
                          name: "T1 · Structural",
                          detail: "256 × 256 · 192 slices",
                          type: "brain",
                        },
                        {
                          name: "Cerebral arteries",
                          detail: "7 labels · Segmentation",
                          type: "mask",
                        },
                        {
                          name: "MNI152 atlas",
                          detail: "Reference · 1 mm isotropic",
                          type: "atlas",
                        },
                      ].map((s, i) => (
                        <button
                          className={`series-card ${i === 0 ? "active" : ""}`}
                          key={s.name}
                          onClick={() =>
                            i === 0
                              ? notice("Primary demonstration series selected.")
                              : i === 2
                                ? setTab("Segmentation")
                                : i === 3
                                  ? setTab("Registration")
                                  : notice(
                                      "Structural series preview selected. Choose Brain structural MRI in Studies.",
                                    )
                          }
                        >
                          <div className={`series-thumbnail ${s.type}`}>
                            <Brain size={31} />
                          </div>
                          <div>
                            <b>{s.name}</b>
                            <small>{s.detail}</small>
                            <span>
                              {i === 0 ? "NIfTI" : i === 2 ? "MASK" : i === 3 ? "ATLAS" : "NIfTI"}
                            </span>
                          </div>
                        </button>
                      ))}
                      <div className="study-metadata">
                        <div className="section-heading">STUDY DETAILS</div>
                        <div className="info-row">
                          <span>Modality</span>
                          <b>{active.modality}</b>
                        </div>
                        <div className="info-row">
                          <span>Spacing</span>
                          <b>0.5 × 0.5 × 0.8 mm</b>
                        </div>
                        <div className="info-row">
                          <span>Orientation</span>
                          <b>RAS</b>
                        </div>
                        <div className="info-row">
                          <span>Data source</span>
                          <b>Synthetic demo</b>
                        </div>
                      </div>
                    </details>
                  </>
                )}
              </div>
              <div
                className="drop-zone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  openFile(e.dataTransfer.files[0]);
                }}
                onClick={() => choose("patient")}
                role="button"
                tabIndex={0}
                aria-label="Drop or open files"
                onKeyDown={(e) => {
                  if (e.key === "Enter") choose("patient");
                }}
              >
                <Upload size={19} />
                <b>Drop patient CTA / MRA</b>
                <span>NIfTI · .nii / .nii.gz</span>
                <small>{real ? "Import files for other layers" : "PNG / JPEG demo preview"}</small>
              </div>
              <div className="explorer-footer">
                <span className="workspace-dot" />
                All data stays on your device
              </div>
            </>
          )}
        </aside>
        {left && (
          <div
            className="resize-handle"
            role="separator"
            aria-label="Resize study explorer"
            onPointerDown={(e) => resize("left", e)}
          />
        )}
        <main className="viewer-main">
          <div className="viewer-toolbar">
            <div className="tool-group">
              {tools.map((t) => (
                <button
                  key={t.name}
                  disabled={real && !realTools.includes(t.name)}
                  title={
                    real && !realTools.includes(t.name)
                      ? t.name + " · Planned"
                      : `${t.name} (${t.key})${["Polygon", "ROI", "Distance"].includes(t.name) ? " · Planned" : ""}`
                  }
                  aria-label={t.name}
                  aria-pressed={tool === t.name}
                  className={tool === t.name ? "active" : ""}
                  onClick={() => {
                    if (["Polygon", "ROI", "Distance"].includes(t.name)) {
                      notice(`${t.name} is planned. Use Brush to paint demonstration annotations.`);
                      return;
                    }
                    setTool(t.name);
                  }}
                >
                  <t.icon size={17} />
                </button>
              ))}
            </div>
            <div className="tool-group history-tools">
              <button
                title="Undo label edit"
                aria-label="Undo"
                disabled={real || !history.length}
                onClick={undo}
              >
                <Undo2 size={16} />
              </button>
              <button
                title="Redo label edit"
                aria-label="Redo"
                disabled={real || !future.length}
                onClick={redo}
              >
                <Redo2 size={16} />
              </button>
              <button title="Reset view" aria-label="Reset view" onClick={reset}>
                <RotateCcw size={16} />
              </button>
              <button
                title="Screenshot · Planned"
                aria-label="Screenshot"
                onClick={() =>
                  notice("Screenshot export is planned. You can use your browser’s capture tool.")
                }
              >
                <Camera size={16} />
              </button>
            </div>
            <div className="toolbar-end">
              <button
                className={`sync-button ${real || sync ? "active" : ""}`}
                aria-label="Toggle synchronized slices"
                disabled={real}
                aria-pressed={real || sync}
                onClick={setSync}
              >
                <Link2 size={13} />
                Sync
              </button>
              <Choice
                label="Viewer layout"
                value={layout}
                options={["4 panels", "2 panels", "1 panel"]}
                onChange={(v) => {
                  setLayout(v);
                  setMaximized(null);
                }}
              />
              <button
                aria-label="Fullscreen workspace"
                title="Fullscreen workspace"
                onClick={() => {
                  if (document.fullscreenElement) void document.exitFullscreen();
                  else
                    void root.current
                      ?.requestFullscreen()
                      .catch(() => notice("Fullscreen is unavailable in this preview."));
                }}
              >
                <Maximize size={16} />
              </button>
              <button aria-label="Toggle analysis panel" onClick={() => setRight(!right)}>
                <PanelRightClose size={16} />
              </button>
            </div>
          </div>
          {showHelp && (
            <div className="help-bar">
              {real
                ? "Click for crosshair · Scroll through slices · H to pan · Z to zoom with wheel · W to window · Esc to restore"
                : "Crosshair: click · Pan: H + drag · Zoom: scroll · Brush: B + drag · Window/level: W + drag · Escape: exit maximized view"}
              <button onClick={() => setShowHelp(false)}>Dismiss</button>
            </div>
          )}
          {module === "Evaluation" && !real ? (
            <EvaluationPanel />
          ) : module === "Settings" ? (
            <div className="settings-page">
              <h2>Workspace settings</h2>
              <p>Browser-local research environment</p>
              <div className="panel-section">
                <button className="outline-button" onClick={() => setDark(!dark)}>
                  {dark ? <Sun size={16} /> : <Moon size={16} />}Switch to {dark ? "light" : "dark"}{" "}
                  theme
                </button>
                <h3>File format support</h3>
                {formatSupport.map((f) => (
                  <div className="info-row" key={f.format}>
                    <b>{f.format}</b>
                    <span>{f.status}</span>
                  </div>
                ))}
                <div className="inline-note">
                  NiiVue runs locally with WebGL2. Registration and AI inference are planned.
                </div>
              </div>
            </div>
          ) : real ? (
            <>
              {["Evaluation", "Registration", "AI Analysis", "Reports", "Annotation"].includes(
                module,
              ) && <div className="module-summary">{module} · Planned for local images</div>}
              {baseOf(viewer) ? (
                <NiftiViewport indexes={indexes} maximized={maximized} onMaximize={setMaximized} />
              ) : (
                <div className="local-empty">
                  <p>Mask loaded. Open a background image to verify alignment.</p>
                  <button className="outline-button" onClick={() => choose("patient")}>
                    Open patient CTA / MRA
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {(module === "Dashboard" || module === "Studies") && (
                <div className="module-summary">
                  <span>
                    <Activity size={15} />
                    {module === "Dashboard"
                      ? "3 demonstration studies · 13 vessel labels · Browser-local workspace"
                      : "Select a study in the explorer or import a local NIfTI file."}
                  </span>
                  <span className="small-tag">RESEARCH</span>
                </div>
              )}
              {module === "Annotation" && (
                <div className="module-summary">
                  Use Brush (B) to paint demonstration marks. Eraser (E) clears marks. Measurements
                  and polygon tools are planned.
                </div>
              )}
              {module === "Registration" && (
                <div className="module-summary">
                  <Link2 size={15} />
                  Registration comparison · Synthetic image previews · No engine connected
                </div>
              )}
              <div
                className={`viewport-grid panels-${indexes.length} ${module === "Registration" ? "registration-view" : ""}`}
              >
                {indexes.map((i) => (
                  <MedicalViewport
                    key={i}
                    axis={axes[i] ?? "Axial"}
                    index={i}
                    maximized={maximized === i}
                    onMaximize={() => setMaximized(maximized === i ? null : i)}
                    localImage={localImage}
                    studyIndex={study}
                  />
                ))}
              </div>
              <div className="viewer-bottom-bar">
                <span>
                  <Crosshair size={13} />
                  RAS <i />
                  x: 0.0 &nbsp; y: 0.0 &nbsp; z: 0.0 mm
                </span>
                <span>
                  {localName || active.dimensions.join(" × ")}
                  <i />
                  Synthetic preview
                </span>
              </div>
              <div className="mip-controls">
                <button
                  aria-label="Toggle MIP simulation"
                  aria-pressed={mip}
                  className={mip ? "active" : ""}
                  onClick={setMip}
                >
                  MIP · Simulated
                </button>
                <Range
                  label="MIP slab"
                  value={slab}
                  min={1}
                  max={40}
                  onChange={setSlab}
                  suffix=" mm"
                />
                <span>Selected vessel highlighted across all views</span>
              </div>
              <div className="window-panel">
                <div>
                  <SlidersHorizontal size={15} />
                  <b>Window / Level</b>
                  <span>Drag with W to adjust image</span>
                </div>
                <Range
                  label="Window"
                  value={contrast}
                  min={100}
                  max={900}
                  onChange={(n) => {
                    setContrast(n);
                    setTool("Window / level");
                  }}
                />
                <Range label="Level" value={level} min={0} max={100} onChange={setLevel} />
                <Choice
                  label="Display preset"
                  value="CTA Vascular"
                  options={["CTA Vascular"]}
                  onChange={() => {}}
                />
                <button
                  aria-label="Reset window and level"
                  onClick={() => {
                    setContrast(400);
                    setLevel(40);
                    reset();
                  }}
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </>
          )}
        </main>
        {right && (
          <>
            <div
              className="resize-handle"
              role="separator"
              aria-label="Resize analysis panel"
              onPointerDown={(e) => resize("right", e)}
            />
            <aside className="analysis-panel" style={{ width: rightWidth }}>
              <div className="analysis-tabs">
                {["Vessel Detail", "Segmentation", "Registration", "AI Analysis", "Report"].map(
                  (t) => (
                    <button
                      key={t}
                      className={panel === t ? "active" : ""}
                      title={t}
                      onClick={() => setTab(t)}
                    >
                      {t === "Vessel Detail"
                        ? "Vessel"
                        : t === "Segmentation"
                          ? "Labels"
                          : t === "Registration"
                            ? "Register"
                            : t === "AI Analysis"
                              ? "AI Analysis"
                              : "Report"}
                    </button>
                  ),
                )}
              </div>
              <div className="analysis-content">
                {real ? (
                  <LocalAnalysis panel={panel} />
                ) : panel === "Vessel Detail" ? (
                  <VesselDetail />
                ) : panel === "Segmentation" ? (
                  <SegmentationPanel notice={notice} />
                ) : panel === "Registration" ? (
                  <RegistrationPanel />
                ) : panel === "AI Analysis" ? (
                  <AIAnalysisPanel />
                ) : (
                  <ReportPanel />
                )}
              </div>
              <div className="research-tip">
                <Sparkles size={15} />
                <div>
                  <b>Circle of Willis research</b>
                  <span>Compare vessels, topology, and registration.</span>
                </div>
              </div>
            </aside>
          </>
        )}
      </div>
      <footer className="app-footer">
        <span>
          <span className="research-indicator" />
          Research Prototype — Not for Clinical Use
        </span>
        <span>
          {real ? "Local NIfTI · Memory only" : "Synthetic demonstration data"} <i />
          Vascular Studio v0.3<span className="footer-shortcut">? Help</span>
        </span>
      </footer>
      <input
        ref={input}
        type="file"
        className="hidden"
        accept=".nii,.nii.gz,.gz,.png,.jpg,.jpeg"
        aria-label="Import research file"
        onChange={(e) => {
          void openFile(e.target.files?.[0], role.current);
          e.target.value = "";
        }}
      />
      {message && (
        <div className="toast-message" role="status">
          <InfoIcon />
          {message}
          <button aria-label="Dismiss notification" onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
function InfoIcon() {
  return <CircleHelp size={17} />;
}
