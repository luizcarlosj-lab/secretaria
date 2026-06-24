const { useState, useEffect, useCallback, useMemo, useRef } = React;

function Icon({ name, size = 14, color = "currentColor", style = {} }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", style };
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    x: <path d="M18 6 6 18M6 6l12 12" />,
    check: <path d="M20 6 9 17l-5-5" />,
    trash: <><path d="M3 6h18" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l4 2" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>,
    home: <><path d="M3 9.5 12 3l9 6.5" /><path d="M5 10v10h14V10" /></>,
    cpu: <><rect x="6" y="6" width="12" height="12" rx="1.5" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    briefcase: <><rect x="2" y="7" width="20" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
    pencil: <><path d="M17 3a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    eraser: <><path d="M20 20H8l-6-6 10-10 8 8z" /><path d="M6 14l5 5" /></>,
    rotate: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const CATEGORIES = [
  { id: "academico", label: "Acadêmico", icon: "briefcase", ink: "#3D5A73" },
  { id: "estudos", label: "Estudos", icon: "book", ink: "#6B7A4A" },
  { id: "pessoal", label: "Pessoal", icon: "home", ink: "#B83227" },
  { id: "agenda", label: "Agenda", icon: "calendar", ink: "#8A6D3B" },
  { id: "projetos", label: "Projetos", icon: "cpu", ink: "#5B4A8A" },
];

const QUADRANTS = [
  { id: "UI", label: "Urgente e importante", sub: "fazer agora", accent: "#B83227", bg: "#F7E9E6" },
  { id: "NUI", label: "Importante, não urgente", sub: "planejar", accent: "#3D5A73", bg: "#E9EEF1" },
  { id: "UNI", label: "Urgente, não importante", sub: "delegar ou encurtar", accent: "#8A6D3B", bg: "#F3EBDC" },
  { id: "NUNI", label: "Nem urgente, nem importante", sub: "depois, se houver tempo", accent: "#6B7A4A", bg: "#EEF1E6" },
];

const STORAGE_KEY = "secretaria:tasks";

const PEN_COLORS = [
  { id: "preta", hex: "#2B2A26" },
  { id: "vermelha", hex: "#B83227" },
  { id: "azul", hex: "#3D5A73" },
];

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function isOverdue(iso) {
  if (!iso) return false;
  const d = new Date(iso + "T23:59:59");
  return d.getTime() < Date.now();
}

function SketchPad({ initialDataUrl, onSave, onClose }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const [color, setColor] = useState(PEN_COLORS[0].hex);
  const [erasing, setErasing] = useState(false);
  const [hasContent, setHasContent] = useState(!!initialDataUrl);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.fillStyle = "#FCFAF3";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctxRef.current = ctx;

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = initialDataUrl;
    }
  }, []);

  const getPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    canvasRef.current.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = getPoint(e);
    setHasContent(true);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const ctx = ctxRef.current;
    const pt = getPoint(e);
    const last = lastPointRef.current;
    const width = erasing ? 16 : Math.max(1.2, pt.pressure * 4.5);
    ctx.strokeStyle = erasing ? "#FCFAF3" : color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e) => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const ctx = ctxRef.current;
    ctx.fillStyle = "#FCFAF3";
    ctx.fillRect(0, 0, rect.width, rect.height);
    setHasContent(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    onSave(hasContent ? canvas.toDataURL("image/png") : null);
  };

  return (
    <div
      style={{
        position: "static",
        minHeight: 480,
        background: "rgba(43,42,38,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 4,
        padding: 16,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          background: "#F2EEE3",
          border: "1px solid #2B2A2633",
          borderRadius: 4,
          padding: 14,
          width: "100%",
          maxWidth: 640,
          boxShadow: "3px 3px 0 #2B2A2622",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span
            style={{
              fontFamily: "'Courier New', monospace",
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#8A8775",
            }}
          >
            rascunho à mão livre
          </span>
          <button
            onClick={onClose}
            aria-label="fechar sem salvar"
            style={{ background: "transparent", border: "none", cursor: "pointer", color: "#8A8775", padding: 4 }}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: "100%",
            height: 320,
            background: "#FCFAF3",
            border: "1px solid #2B2A2633",
            borderRadius: 2,
            display: "block",
            touchAction: "none",
            cursor: "crosshair",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {PEN_COLORS.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setColor(c.hex);
                  setErasing(false);
                }}
                aria-label={"caneta " + c.id}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: c.hex,
                  border: !erasing && color === c.hex ? "2px solid #2B2A26" : "1px solid #2B2A2633",
                  cursor: "pointer",
                  padding: 0,
                }}
              />
            ))}
            <button
              onClick={() => setErasing(true)}
              aria-label="borracha"
              style={{
                width: 28,
                height: 28,
                borderRadius: 3,
                background: erasing ? "#2B2A26" : "transparent",
                color: erasing ? "#F2EEE3" : "#5C5A50",
                border: "1px solid #2B2A2633",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginLeft: 4,
              }}
            >
              <Icon name="eraser" size={14} />
            </button>
            <button
              onClick={clearCanvas}
              aria-label="limpar tudo"
              style={{
                width: 28,
                height: 28,
                borderRadius: 3,
                background: "transparent",
                color: "#5C5A50",
                border: "1px solid #2B2A2633",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="rotate" size={13} />
            </button>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "1px solid transparent",
                color: "#8A8775",
                fontFamily: "'Courier New', monospace",
                fontSize: 11,
                textTransform: "uppercase",
                padding: "8px 12px",
                cursor: "pointer",
              }}
            >
              cancelar
            </button>
            <button
              onClick={handleSave}
              style={{
                background: "#2B2A26",
                color: "#F2EEE3",
                border: "none",
                borderRadius: 2,
                fontFamily: "'Courier New', monospace",
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                padding: "9px 16px",
                cursor: "pointer",
              }}
            >
              <Icon name="check" size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              salvar rascunho
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Secretaria() {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [filterCat, setFilterCat] = useState("todas");
  const [showDone, setShowDone] = useState(false);

  const [draft, setDraft] = useState({
    title: "",
    category: "academico",
    quadrant: "NUI",
    due: "",
    sketch: null,
  });

  // null = fechado. "draft" = editando rascunho do formulário novo. um id = editando rascunho de tarefa existente.
  const [sketchTarget, setSketchTarget] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setTasks(raw ? JSON.parse(raw) : []);
    } catch (e) {
      setTasks([]);
    }
    setLoaded(true);
  }, []);

  const persist = useCallback((next) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setLoadError(false);
    } catch (e) {
      setLoadError(true);
    }
  }, []);

  const addTask = () => {
    if (!draft.title.trim()) return;
    const next = [
      ...tasks,
      {
        id: uid(),
        title: draft.title.trim(),
        category: draft.category,
        quadrant: draft.quadrant,
        due: draft.due || null,
        sketch: draft.sketch || null,
        done: false,
        createdAt: new Date().toISOString(),
      },
    ];
    setTasks(next);
    persist(next);
    setDraft({ title: "", category: "academico", quadrant: "NUI", due: "", sketch: null });
    setShowForm(false);
  };

  const toggleDone = (id) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    setTasks(next);
    persist(next);
  };

  const removeTask = (id) => {
    const next = tasks.filter((t) => t.id !== id);
    setTasks(next);
    persist(next);
  };

  const updateTaskSketch = (id, dataUrl) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, sketch: dataUrl } : t));
    setTasks(next);
    persist(next);
  };

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!showDone && t.done) return false;
      if (filterCat !== "todas" && t.category !== filterCat) return false;
      return true;
    });
  }, [tasks, filterCat, showDone]);

  const grouped = useMemo(() => {
    const g = { UI: [], NUI: [], UNI: [], NUNI: [] };
    visibleTasks.forEach((t) => {
      (g[t.quadrant] || g.NUI).push(t);
    });
    Object.keys(g).forEach((k) => {
      g[k].sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.due && b.due) return a.due.localeCompare(b.due);
        if (a.due) return -1;
        if (b.due) return 1;
        return 0;
      });
    });
    return g;
  }, [visibleTasks]);

  const counts = useMemo(() => {
    const open = tasks.filter((t) => !t.done);
    return {
      total: open.length,
      overdue: open.filter((t) => isOverdue(t.due)).length,
    };
  }, [tasks]);

  const catMeta = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

  if (!loaded) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingNote}>abrindo o caderno…</div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes pinFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .seca-card:hover .seca-trash { opacity: 1; }
        .seca-trash { opacity: 0; transition: opacity 120ms ease; }
        .seca-add-btn:hover { background: #2B2A26 !important; color: #F2EEE3 !important; }
        .seca-chip { cursor: pointer; }
        input.seca-input, select.seca-input {
          font-family: 'Georgia', 'Iowan Old Style', serif;
        }
        .seca-grid { grid-template-columns: 1fr 1fr; }
        @media (max-width: 560px) {
          .seca-grid { grid-template-columns: 1fr !important; }
          .seca-header { flex-direction: column; align-items: flex-start !important; gap: 10px; }
          .seca-header-stats { align-self: flex-start; }
        }
      `}</style>

      <header style={styles.header} className="seca-header">
        <div>
          <div style={styles.kicker}>caderno de bancada</div>
          <h1 style={styles.h1}>Secretária</h1>
        </div>
        <div style={styles.headerStats} className="seca-header-stats">
          <div style={styles.statBlock}>
            <span style={styles.statNum}>{counts.total}</span>
            <span style={styles.statLabel}>em aberto</span>
          </div>
          {counts.overdue > 0 && (
            <div style={{ ...styles.statBlock, color: "#B83227" }}>
              <span style={{ ...styles.statNum, color: "#B83227" }}>{counts.overdue}</span>
              <span style={{ ...styles.statLabel, color: "#B83227" }}>atrasada{counts.overdue > 1 ? "s" : ""}</span>
            </div>
          )}
        </div>
      </header>

      {loadError && (
        <div style={styles.errorBanner}>
          não consegui salvar agora — suas alterações podem não persistir. tente novamente em um instante.
        </div>
      )}

      <div style={styles.toolbar}>
        <div style={styles.chipRow}>
          <button
            className="seca-chip"
            onClick={() => setFilterCat("todas")}
            style={{ ...styles.chip, ...(filterCat === "todas" ? styles.chipActive : {}) }}
          >
            todas
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className="seca-chip"
              onClick={() => setFilterCat(c.id)}
              style={{
                ...styles.chip,
                ...(filterCat === c.id ? { ...styles.chipActive, borderColor: c.ink, color: c.ink } : {}),
              }}
            >
              {c.label.toLowerCase()}
            </button>
          ))}
        </div>
        <label style={styles.showDoneLabel}>
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} style={{ marginRight: 6 }} />
          mostrar concluídas
        </label>
      </div>

      {!showForm ? (
        <button className="seca-add-btn" onClick={() => setShowForm(true)} style={styles.addBtn}>
          <Icon name="plus" size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
          nova anotação
        </button>
      ) : (
        <div style={styles.formCard}>
          <input
            className="seca-input"
            autoFocus
            placeholder="o que precisa ser feito?"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && addTask()}
            style={styles.titleInput}
          />
          <div style={styles.formRow}>
            <select
              className="seca-input"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              style={styles.select}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              className="seca-input"
              value={draft.quadrant}
              onChange={(e) => setDraft({ ...draft, quadrant: e.target.value })}
              style={styles.select}
            >
              {QUADRANTS.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label}
                </option>
              ))}
            </select>
            <input
              className="seca-input"
              type="date"
              value={draft.due}
              onChange={(e) => setDraft({ ...draft, due: e.target.value })}
              style={styles.dateInput}
            />
          </div>

          {draft.sketch && (
            <div style={{ marginBottom: 12 }}>
              <img
                src={draft.sketch}
                alt="rascunho anexado"
                style={{ maxWidth: 160, border: "1px solid #2B2A2633", borderRadius: 2, display: "block" }}
              />
            </div>
          )}

          <div style={styles.formActions}>
            <button
              type="button"
              onClick={() => setSketchTarget("draft")}
              style={{ ...styles.cancelBtn, border: "1px solid #2B2A2633", marginRight: "auto" }}
            >
              <Icon name="pencil" size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              {draft.sketch ? "editar rascunho" : "anexar rascunho"}
            </button>
            <button onClick={() => setShowForm(false)} style={styles.cancelBtn}>
              cancelar
            </button>
            <button onClick={addTask} style={styles.saveBtn} disabled={!draft.title.trim()}>
              <Icon name="check" size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              arquivar anotação
            </button>
          </div>
        </div>
      )}

      {sketchTarget && (
        <SketchPad
          initialDataUrl={sketchTarget === "draft" ? draft.sketch : (tasks.find((t) => t.id === sketchTarget) || {}).sketch}
          onClose={() => setSketchTarget(null)}
          onSave={(dataUrl) => {
            if (sketchTarget === "draft") {
              setDraft({ ...draft, sketch: dataUrl });
            } else {
              updateTaskSketch(sketchTarget, dataUrl);
            }
            setSketchTarget(null);
          }}
        />
      )}

      <div style={styles.grid} className="seca-grid">
        {QUADRANTS.map((q) => (
          <div key={q.id} style={{ ...styles.quadrant, background: q.bg, borderColor: q.accent + "55" }}>
            <div style={styles.quadrantHeader}>
              <div>
                <div style={{ ...styles.quadrantLabel, color: q.accent }}>{q.label}</div>
                <div style={styles.quadrantSub}>{q.sub}</div>
              </div>
              <span style={{ ...styles.quadrantCount, color: q.accent, borderColor: q.accent + "66" }}>
                {grouped[q.id].length}
              </span>
            </div>

            <div style={styles.cardStack}>
              {grouped[q.id].length === 0 && (
                <div style={styles.emptyNote}>nada arquivado aqui</div>
              )}
              {grouped[q.id].map((t) => {
                const cm = catMeta(t.category);
                const catIconName = cm.icon;
                const overdue = !t.done && isOverdue(t.due);
                return (
                  <div
                    key={t.id}
                    className="seca-card"
                    style={{
                      ...styles.card,
                      opacity: t.done ? 0.55 : 1,
                      borderLeftColor: cm.ink,
                    }}
                  >
                    <button
                      onClick={() => toggleDone(t.id)}
                      aria-label={t.done ? "marcar como pendente" : "marcar como concluída"}
                      style={{
                        ...styles.checkBtn,
                        background: t.done ? cm.ink : "transparent",
                        borderColor: cm.ink,
                      }}
                    >
                      {t.done && <Icon name="check" size={11} color="#F2EEE3" />}
                    </button>
                    <div style={styles.cardBody}>
                      <div style={{ ...styles.cardTitle, textDecoration: t.done ? "line-through" : "none" }}>
                        {t.title}
                      </div>
                      <div style={styles.cardMeta}>
                        <Icon name={catIconName} size={12} style={{ verticalAlign: "-2px" }} color={cm.ink} />
                        <span style={{ color: cm.ink }}>{cm.label.toLowerCase()}</span>
                        {t.due && (
                          <span style={{ color: overdue ? "#B83227" : "#8A8775", marginLeft: 8 }}>
                            <Icon name="clock" size={11} style={{ verticalAlign: "-2px", marginRight: 2 }} />
                            {formatDate(t.due)}
                            {overdue ? " · atrasada" : ""}
                          </span>
                        )}
                      </div>
                      {t.sketch ? (
                        <img
                          src={t.sketch}
                          alt="rascunho da tarefa, clique para editar"
                          onClick={() => setSketchTarget(t.id)}
                          style={{
                            marginTop: 6,
                            maxWidth: 120,
                            maxHeight: 60,
                            border: "1px solid #2B2A2633",
                            borderRadius: 2,
                            cursor: "pointer",
                            display: "block",
                          }}
                        />
                      ) : (
                        <button
                          onClick={() => setSketchTarget(t.id)}
                          style={styles.sketchAddBtn}
                          aria-label="anexar rascunho à mão livre"
                        >
                          <Icon name="pencil" size={11} style={{ verticalAlign: "-2px", marginRight: 3 }} />
                          rascunho
                        </button>
                      )}
                    </div>
                    <button
                      className="seca-trash"
                      onClick={() => removeTask(t.id)}
                      aria-label="excluir anotação"
                      style={styles.trashBtn}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  page: {
    fontFamily: "Georgia, 'Iowan Old Style', serif",
    background: "#F2EEE3",
    color: "#2B2A26",
    minHeight: "100%",
    padding: "28px 28px 40px",
    boxSizing: "border-box",
  },
  loadingNote: {
    fontFamily: "Georgia, serif",
    fontStyle: "italic",
    color: "#8A8775",
    padding: "40px 0",
    textAlign: "center",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottom: "2px solid #2B2A26",
    paddingBottom: 14,
    marginBottom: 20,
  },
  kicker: {
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: "#8A8775",
    marginBottom: 2,
  },
  h1: {
    fontSize: 30,
    fontWeight: 400,
    margin: 0,
    letterSpacing: "0.01em",
  },
  headerStats: {
    display: "flex",
    gap: 20,
  },
  statBlock: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
  },
  statNum: {
    fontSize: 22,
    fontWeight: 400,
    lineHeight: 1,
  },
  statLabel: {
    fontFamily: "'Courier New', monospace",
    fontSize: 10,
    color: "#8A8775",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  errorBanner: {
    background: "#F7E9E6",
    border: "1px solid #B8322755",
    color: "#7A2419",
    fontSize: 13,
    fontFamily: "'Courier New', monospace",
    padding: "8px 12px",
    borderRadius: 2,
    marginBottom: 16,
  },
  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  chipRow: {
    display: "flex",
    gap: 6,
    flexWrap: "wrap",
  },
  chip: {
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    background: "transparent",
    border: "1px solid #2B2A2633",
    borderRadius: 2,
    padding: "5px 10px",
    color: "#5C5A50",
  },
  chipActive: {
    borderColor: "#2B2A26",
    color: "#2B2A26",
    fontWeight: 700,
  },
  showDoneLabel: {
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    color: "#5C5A50",
    display: "flex",
    alignItems: "center",
  },
  addBtn: {
    width: "100%",
    background: "transparent",
    border: "1.5px dashed #2B2A2655",
    borderRadius: 3,
    padding: "11px 0",
    color: "#5C5A50",
    fontFamily: "'Courier New', monospace",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    cursor: "pointer",
    marginBottom: 22,
    transition: "background 120ms, color 120ms",
  },
  formCard: {
    background: "#FCFAF3",
    border: "1px solid #2B2A2633",
    borderRadius: 3,
    padding: 16,
    marginBottom: 22,
    boxShadow: "2px 2px 0 #2B2A2611",
  },
  titleInput: {
    width: "100%",
    boxSizing: "border-box",
    fontSize: 16,
    border: "none",
    borderBottom: "1px solid #2B2A2633",
    background: "transparent",
    padding: "4px 2px 8px",
    outline: "none",
    color: "#2B2A26",
    marginBottom: 12,
  },
  formRow: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 12,
  },
  select: {
    fontFamily: "Georgia, serif",
    fontSize: 12,
    border: "1px solid #2B2A2633",
    borderRadius: 2,
    padding: "6px 8px",
    background: "#F2EEE3",
    color: "#2B2A26",
  },
  dateInput: {
    fontFamily: "Georgia, serif",
    fontSize: 12,
    border: "1px solid #2B2A2633",
    borderRadius: 2,
    padding: "6px 8px",
    background: "#F2EEE3",
    color: "#2B2A26",
  },
  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 8,
  },
  cancelBtn: {
    background: "transparent",
    border: "1px solid transparent",
    color: "#8A8775",
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    textTransform: "uppercase",
    padding: "8px 12px",
    cursor: "pointer",
  },
  saveBtn: {
    background: "#2B2A26",
    color: "#F2EEE3",
    border: "none",
    borderRadius: 2,
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    padding: "9px 16px",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
  },
  quadrant: {
    border: "1.5px solid",
    borderRadius: 4,
    padding: 14,
    minHeight: 160,
  },
  quadrantHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
    paddingBottom: 8,
    borderBottom: "1px solid #2B2A2622",
  },
  quadrantLabel: {
    fontSize: 13,
    fontWeight: 700,
  },
  quadrantSub: {
    fontFamily: "'Courier New', monospace",
    fontSize: 10,
    color: "#8A8775",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    marginTop: 2,
  },
  quadrantCount: {
    fontFamily: "'Courier New', monospace",
    fontSize: 11,
    border: "1px solid",
    borderRadius: 20,
    width: 22,
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardStack: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  emptyNote: {
    fontFamily: "Georgia, serif",
    fontStyle: "italic",
    fontSize: 12,
    color: "#A8A595",
    padding: "10px 2px",
  },
  card: {
    display: "flex",
    alignItems: "flex-start",
    gap: 9,
    background: "#FCFAF3",
    border: "1px solid #2B2A2622",
    borderLeftWidth: 3,
    borderLeftStyle: "solid",
    borderRadius: 2,
    padding: "9px 10px",
    animation: "pinFade 180ms ease",
  },
  checkBtn: {
    width: 17,
    height: 17,
    borderRadius: 3,
    border: "1.5px solid",
    flexShrink: 0,
    marginTop: 2,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    padding: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 14,
    lineHeight: 1.35,
    marginBottom: 3,
    wordBreak: "break-word",
  },
  cardMeta: {
    fontFamily: "'Courier New', monospace",
    fontSize: 10.5,
    color: "#8A8775",
    textTransform: "uppercase",
    letterSpacing: "0.02em",
    display: "flex",
    alignItems: "center",
    gap: 4,
  },
  trashBtn: {
    background: "transparent",
    border: "none",
    color: "#B0AC9C",
    cursor: "pointer",
    flexShrink: 0,
    padding: 2,
  },
  sketchAddBtn: {
    marginTop: 6,
    background: "transparent",
    border: "1px dashed #2B2A2640",
    borderRadius: 2,
    color: "#A8A595",
    fontFamily: "'Courier New', monospace",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: "0.03em",
    padding: "3px 8px",
    cursor: "pointer",
  },
};

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<Secretaria />);
