/* =========================================================================
   CutFlow v2.2 — js/diagrams.js
   Species-Tinted Colors & Lightweight Vector SVG Grain/Sheet Textures,
   Interactive Cut Layout Diagrams, Saw + Blade Override Picker,
   Gated Layout Acceptance (Step 2 -> Step 3), Piece-in-Hand SVG with
   Track Rail & Fence/Stop Visuals, Mini Origin Map, Stock Modal Preview,
   and Blade-Batched Cut List with Pull-from-Rack Checklist & Safety Notes
   ========================================================================= */

// =========================================================================
// 1. UNDO / REDO HISTORY FOR INTERACTIVE CUT LAYOUT
// =========================================================================
const layoutUndoStack = [];
const layoutRedoStack = [];
const MAX_UNDO_STEPS = 25;

function clearUndoHistory() {
  layoutUndoStack.length = 0;
  layoutRedoStack.length = 0;
  updateUndoRedoButtons();
}

function invalidateCutListGate(proj) {
  if (!proj || !proj.workflow) return;
  if (proj.production && proj.production.snapshotLocked) return;
  proj.workflow.layoutAccepted = false;
  proj.workflow.cutListFinalized = false;
}

function pushUndoSnapshot() {
  const proj = getActiveProject();
  if (!proj || !proj.layout) return;
  const snap = JSON.stringify({
    boards: proj.layout.boards,
    panelGlueUps: proj.layout.panelGlueUps,
    sawOverrides: proj.sawOverrides || {},
    bladeOverrides: proj.bladeOverrides || {}
  });
  layoutUndoStack.push(snap);
  if (layoutUndoStack.length > MAX_UNDO_STEPS) layoutUndoStack.shift();
  layoutRedoStack.length = 0;
  updateUndoRedoButtons();
}

function undoLayout() {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !layoutUndoStack.length) return;
  if (proj.production && proj.production.snapshotLocked) {
    alert("Production snapshot is locked. Unlock it in Project Planner to edit the layout.");
    return;
  }
  const curSnap = JSON.stringify({
    boards: proj.layout.boards,
    panelGlueUps: proj.layout.panelGlueUps,
    sawOverrides: proj.sawOverrides || {},
    bladeOverrides: proj.bladeOverrides || {}
  });
  layoutRedoStack.push(curSnap);
  const prev = JSON.parse(layoutUndoStack.pop());
  proj.layout.boards = prev.boards;
  proj.layout.panelGlueUps = prev.panelGlueUps;
  proj.sawOverrides = prev.sawOverrides || {};
  proj.bladeOverrides = prev.bladeOverrides || {};
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  updateUndoRedoButtons();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
}

function redoLayout() {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !layoutRedoStack.length) return;
  if (proj.production && proj.production.snapshotLocked) return;
  const curSnap = JSON.stringify({
    boards: proj.layout.boards,
    panelGlueUps: proj.layout.panelGlueUps,
    sawOverrides: proj.sawOverrides || {},
    bladeOverrides: proj.bladeOverrides || {}
  });
  layoutUndoStack.push(curSnap);
  const next = JSON.parse(layoutRedoStack.pop());
  proj.layout.boards = next.boards;
  proj.layout.panelGlueUps = next.panelGlueUps;
  proj.sawOverrides = next.sawOverrides || {};
  proj.bladeOverrides = next.bladeOverrides || {};
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  updateUndoRedoButtons();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
}

function updateUndoRedoButtons() {
  const uBtn = document.getElementById("undoBtn");
  const rBtn = document.getElementById("redoBtn");
  if (uBtn) uBtn.disabled = layoutUndoStack.length === 0;
  if (rBtn) rBtn.disabled = layoutRedoStack.length === 0;
}

document.addEventListener("keydown", (e) => {
  const diagTab = document.getElementById("tab-diagrams");
  if (!diagTab || !diagTab.classList.contains("active")) return;
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undoLayout();
  } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
    e.preventDefault();
    redoLayout();
  }
});

// =========================================================================
// 2. SPECIES-TINTED BOARD COLORS & VECTOR SVG GRAIN / SHEET TEXTURES
// =========================================================================
function buildMaterialSurfaceDefs(patKey, species, stockType, grainLock, printMode = false, grainStyle = "wavy", grainAngle = 0) {
  if (printMode) {
    return { defs: "", fillAttr: "#ffffff", strokeAttr: "#000000" };
  }
  const useTex = !(window.state && state.settings && state.settings.woodTextures === false);
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const meta = typeof getMaterialMeta === "function" ? getMaterialMeta(species, stockType) : null;

  const baseColor = useTex && meta
    ? (isDark ? meta.colorDark : meta.colorLight)
    : "var(--wood-fill)";
  const strokeColor = isDark ? "#a1784d" : "#78350f";

  if (!useTex) {
    return { defs: "", fillAttr: baseColor, strokeAttr: strokeColor };
  }

  let texType = meta ? meta.texture : (stockType === "laminate" ? "laminate" : "wood");
  if (texType === "laminate" && grainLock) texType = "wood";

  const lineCol = isDark ? "rgba(255,235,205,0.14)" : "rgba(75,38,12,0.16)";
  const lineCol2 = isDark ? "rgba(0,0,0,0.22)" : "rgba(75,38,12,0.09)";
  const angle = Number(grainAngle) || 0;
  const rotAttr = angle !== 0 ? ` patternTransform="rotate(${angle})"` : "";

  if (texType === "mdf") {
    const dotCol = isDark ? "rgba(255,255,255,0.08)" : "rgba(60,40,20,0.11)";
    const defs = `
      <pattern id="mat_tex_${patKey}" width="18" height="18" patternUnits="userSpaceOnUse">
        <rect width="18" height="18" fill="${baseColor}" />
        <circle cx="3" cy="4" r="0.8" fill="${dotCol}" />
        <circle cx="11" cy="3" r="0.7" fill="${dotCol}" />
        <circle cx="7" cy="10" r="0.9" fill="${dotCol}" />
        <circle cx="15" cy="12" r="0.7" fill="${dotCol}" />
        <circle cx="4" cy="16" r="0.8" fill="${dotCol}" />
        <circle cx="12" cy="16" r="0.6" fill="${dotCol}" />
      </pattern>
    `;
    return { defs, fillAttr: `url(#mat_tex_${patKey})`, strokeAttr: strokeColor };
  }

  if (texType === "osb") {
    const flk = isDark ? "rgba(255,220,160,0.13)" : "rgba(92,58,18,0.16)";
    const defs = `
      <pattern id="mat_tex_${patKey}" width="32" height="24" patternUnits="userSpaceOnUse">
        <rect width="32" height="24" fill="${baseColor}" />
        <path d="M2,5 L14,2 L16,7 L4,10 Z" fill="${flk}" />
        <path d="M18,10 L30,13 L28,18 L16,15 Z" fill="${flk}" />
        <path d="M5,15 L15,19 L12,23 L2,19 Z" fill="${flk}" />
      </pattern>
    `;
    return { defs, fillAttr: `url(#mat_tex_${patKey})`, strokeAttr: strokeColor };
  }

  if (texType === "laminate") {
    const sheen = isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.35)";
    const defs = `
      <pattern id="mat_tex_${patKey}" width="40" height="40" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="40" height="40" fill="${baseColor}" />
        <line x1="0" y1="20" x2="40" y2="20" stroke="${sheen}" stroke-width="0.6" />
      </pattern>
    `;
    return { defs, fillAttr: `url(#mat_tex_${patKey})`, strokeAttr: isDark ? "#64748b" : "#475569" };
  }

  // Wood Grain Styles (#13): wavy, cathedral, straight, curly, burl, endgrain
  const style = grainStyle || "wavy";
  let defs = "";
  if (style === "cathedral") {
    defs = `
      <pattern id="mat_tex_${patKey}" width="160" height="44" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="160" height="44" fill="${baseColor}" />
        <path d="M0,4 C40,2 120,2 160,4" fill="none" stroke="${lineCol}" stroke-width="1.1" />
        <path d="M0,12 C35,5 70,5 110,12 C135,16 148,14 160,12" fill="none" stroke="${lineCol}" stroke-width="1.2" />
        <path d="M10,22 C45,9 95,9 130,22 C95,34 45,34 10,22 Z" fill="none" stroke="${lineCol}" stroke-width="1.2" />
        <path d="M32,22 C58,15 84,15 108,22 C84,29 58,29 32,22 Z" fill="none" stroke="${lineCol2}" stroke-width="1.0" />
        <path d="M0,36 C45,42 115,42 160,36" fill="none" stroke="${lineCol}" stroke-width="1.1" />
      </pattern>
    `;
  } else if (style === "straight") {
    defs = `
      <pattern id="mat_tex_${patKey}" width="80" height="16" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="80" height="16" fill="${baseColor}" />
        <line x1="0" y1="3" x2="80" y2="3" stroke="${lineCol}" stroke-width="1.0" />
        <line x1="0" y1="7" x2="80" y2="7" stroke="${lineCol2}" stroke-width="0.8" />
        <line x1="0" y1="11" x2="80" y2="11" stroke="${lineCol}" stroke-width="1.1" />
        <line x1="0" y1="15" x2="80" y2="15" stroke="${lineCol2}" stroke-width="0.7" />
      </pattern>
    `;
  } else if (style === "curly") {
    const shimmer = isDark ? "rgba(255,245,220,0.09)" : "rgba(255,255,255,0.28)";
    defs = `
      <pattern id="mat_tex_${patKey}" width="72" height="28" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="72" height="28" fill="${baseColor}" />
        <rect x="6" y="0" width="9" height="28" fill="${shimmer}" />
        <rect x="30" y="0" width="8" height="28" fill="${shimmer}" />
        <rect x="54" y="0" width="10" height="28" fill="${shimmer}" />
        <path d="M0,5 C18,3 36,7 54,5 C63,4 68,5 72,5" fill="none" stroke="${lineCol}" stroke-width="1.1" />
        <path d="M0,14 C18,16 36,12 54,14 C63,15 68,14 72,14" fill="none" stroke="${lineCol2}" stroke-width="1.0" />
        <path d="M0,23 C18,21 36,25 54,23 C63,22 68,23 72,23" fill="none" stroke="${lineCol}" stroke-width="1.1" />
      </pattern>
    `;
  } else if (style === "burl") {
    defs = `
      <pattern id="mat_tex_${patKey}" width="64" height="44" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="64" height="44" fill="${baseColor}" />
        <circle cx="16" cy="14" r="8" fill="none" stroke="${lineCol}" stroke-width="1.1" />
        <circle cx="16" cy="14" r="3.5" fill="none" stroke="${lineCol2}" stroke-width="1.0" />
        <circle cx="46" cy="28" r="10" fill="none" stroke="${lineCol}" stroke-width="1.1" />
        <circle cx="46" cy="28" r="4.5" fill="none" stroke="${lineCol2}" stroke-width="1.0" />
        <path d="M0,34 C14,28 24,38 36,34 C48,30 56,36 64,34" fill="none" stroke="${lineCol}" stroke-width="1.0" />
        <path d="M0,6 C18,10 34,2 50,8 C56,10 60,7 64,6" fill="none" stroke="${lineCol2}" stroke-width="0.9" />
      </pattern>
    `;
  } else if (style === "endgrain") {
    defs = `
      <pattern id="mat_tex_${patKey}" width="48" height="48" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="48" height="48" fill="${baseColor}" />
        <path d="M0,48 A48,48 0 0,1 48,0" fill="none" stroke="${lineCol}" stroke-width="1.2" />
        <path d="M0,36 A36,36 0 0,1 36,0" fill="none" stroke="${lineCol2}" stroke-width="1.1" />
        <path d="M0,24 A24,24 0 0,1 24,0" fill="none" stroke="${lineCol}" stroke-width="1.2" />
        <path d="M0,12 A12,12 0 0,1 12,0" fill="none" stroke="${lineCol2}" stroke-width="1.0" />
      </pattern>
    `;
  } else {
    defs = `
      <pattern id="mat_tex_${patKey}" width="120" height="28" patternUnits="userSpaceOnUse"${rotAttr}>
        <rect width="120" height="28" fill="${baseColor}" />
        <path d="M0,4 C30,2 60,6 90,4 C105,3 114,4 120,4" fill="none" stroke="${lineCol}" stroke-width="1.1" />
        <path d="M0,10 C25,13 55,8 85,11 C102,12 112,10 120,10" fill="none" stroke="${lineCol2}" stroke-width="0.9" />
        <path d="M0,16 C35,14 65,19 95,16 C108,15 115,16 120,16" fill="none" stroke="${lineCol}" stroke-width="1.2" />
        <path d="M0,23 C28,25 62,21 92,24 C106,25 114,23 120,23" fill="none" stroke="${lineCol2}" stroke-width="0.9" />
      </pattern>
    `;
  }
  return { defs, fillAttr: `url(#mat_tex_${patKey})`, strokeAttr: strokeColor };
}

// =========================================================================
// 3. SAW STROKE HELPER & FLOATING SAW + BLADE OVERRIDE PICKER
// =========================================================================
function getSawStroke(saw, printMode = false) {
  const isDark = !printMode && document.documentElement.getAttribute("data-theme") === "dark";
  if (printMode) {
    if (saw === "track") return { color: "#000000", dash: "" };
    if (saw === "table") return { color: "#000000", dash: "7,4" };
    if (saw === "miter") return { color: "#000000", dash: "2,3" };
    if (saw === "band") return { color: "#000000", dash: "9,3,2,3" };
    return { color: "#000000", dash: "4,4" };
  }
  if (saw === "track") return { color: isDark ? "#60a5fa" : "#2563eb", dash: "" };
  if (saw === "table") return { color: isDark ? "#fb923c" : "#ea580c", dash: "7,4" };
  if (saw === "miter") return { color: isDark ? "#4ade80" : "#16a34a", dash: "3,3" };
  if (saw === "band") return { color: isDark ? "#c084fc" : "#9333ea", dash: "8,3,2,3" };
  return { color: "#ef4444", dash: "4,4" };
}

function getOrCreateSawOverrideMenu() {
  let menu = document.getElementById("sawOverrideMenu");
  if (!menu) {
    menu = document.createElement("div");
    menu.id = "sawOverrideMenu";
    menu.className = "help-popover";
    menu.style.width = "270px";
    document.body.appendChild(menu);
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#sawOverrideMenu") && !e.target.closest(".cut-circle-btn")) {
        menu.classList.remove("open");
      }
    });
  }
  return menu;
}

function openSawOverrideMenu(evt, cutId) {
  evt.stopPropagation();
  const proj = getActiveProject();
  if (!proj || !proj.layout) return;
  if (proj.production && proj.production.snapshotLocked) {
    alert("Production snapshot is locked. Unlock it in Project Planner before changing saw or blade assignments.");
    return;
  }
  const cut = proj.layout.cuts.find(c => c.id === cutId);
  if (!cut) return;

  const menu = getOrCreateSawOverrideMenu();
  const currentSawOv = (proj.sawOverrides || {})[cutId] || "";
  const currentBladeOv = (proj.bladeOverrides || {})[cutId] || "";
  const s = state.shop;

  const sawChoices = [
    { key: "", label: "Auto-Route Saw (Default)" },
    ...(s.trackSaw.enabled ? [{ key: "track", label: s.trackSaw.name || "Track Saw" }] : []),
    ...(s.tableSaw.enabled ? [{ key: "table", label: s.tableSaw.name || "Table Saw" }] : []),
    ...(s.miterSaw.enabled ? [{ key: "miter", label: s.miterSaw.name || "Miter Saw" }] : []),
    ...(s.bandSaw.enabled ? [{ key: "band", label: s.bandSaw.name || "Bandsaw" }] : [])
  ];

  const rackKey = getSawRackKey(cut.saw);
  const rackBlades = (rackKey && s[rackKey] && Array.isArray(s[rackKey].blades)) ? s[rackKey].blades : [];

  menu.innerHTML = `
    <div class="help-popover-header">
      <strong>Cut #${cut.num} — Saw &amp; Blade Override</strong>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('sawOverrideMenu').classList.remove('open')">✕</button>
    </div>
    <div class="muted-sm" style="margin-bottom:6px;">
      Active: <strong>${esc(cut.sawName)}</strong><br/>
      Blade: <strong>${esc(cut.bladeName || "Standard")}</strong> (${formatFraction(cut.kerf, 32)} kerf)
    </div>
    <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">SAW ROUTING</div>
    <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">
      ${sawChoices.map(ch => `
        <button class="btn btn-sm ${currentSawOv === ch.key ? 'btn-primary' : ''}" style="justify-content:flex-start;" onclick="applySawOverride('${cutId}','${ch.key}')">
          ${esc(ch.label)}
        </button>
      `).join("")}
    </div>
    ${rackBlades.length ? `
      <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">BLADE ON THIS SAW</div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <button class="btn btn-sm ${currentBladeOv === '' ? 'btn-primary' : ''}" style="justify-content:flex-start;" onclick="applyBladeOverride('${cutId}','')">
          Auto-Pick Blade for Material
        </button>
        ${rackBlades.map(bl => `
          <button class="btn btn-sm ${currentBladeOv === bl.id ? 'btn-primary' : ''}" style="justify-content:flex-start;" onclick="applyBladeOverride('${cutId}','${bl.id}')">
            ${esc(bl.name)} (${formatFraction(bl.kerf, 32)})
          </button>
        `).join("")}
      </div>
    ` : ""}
  `;

  menu.classList.add("open");
  const left = Math.max(12, Math.min(window.innerWidth - 285, evt.clientX - 130));
  const top = Math.max(12, Math.min(window.innerHeight - 310, evt.clientY + 12));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function applySawOverride(cutId, sawKey) {
  const proj = getActiveProject();
  if (!proj) return;
  pushUndoSnapshot();
  proj.sawOverrides = proj.sawOverrides || {};
  proj.bladeOverrides = proj.bladeOverrides || {};
  if (!sawKey) delete proj.sawOverrides[cutId];
  else proj.sawOverrides[cutId] = sawKey;
  delete proj.bladeOverrides[cutId];
  invalidateCutListGate(proj);
  document.getElementById("sawOverrideMenu")?.classList.remove("open");
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
}

function applyBladeOverride(cutId, bladeId) {
  const proj = getActiveProject();
  if (!proj) return;
  pushUndoSnapshot();
  proj.bladeOverrides = proj.bladeOverrides || {};
  if (!bladeId) delete proj.bladeOverrides[cutId];
  else proj.bladeOverrides[cutId] = bladeId;
  invalidateCutListGate(proj);
  document.getElementById("sawOverrideMenu")?.classList.remove("open");
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
}

// =========================================================================
// 4. STEP 2: CUT LAYOUT RENDERER & ACCEPT GATE
// =========================================================================
let drawKeepAwayBoardUid = null;
let drawKeepAwayTier = "avoid";

function acceptCutLayout() {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !proj.layout.boards.length) {
    alert("Optimize your project in Project Planner first.");
    return;
  }
  const allConflicts = [];
  proj.layout.boards.forEach(b => (b.conflicts || []).forEach(c => allConflicts.push(c)));
  if (allConflicts.length > 0) {
    alert(`Cannot accept Cut Layout yet — please resolve ${allConflicts.length} red layout conflict(s) first (overlaps, overcuts, or Tier-1/Tier-2 inclusion hits).`);
    return;
  }

  proj.workflow.layoutGenerated = true;
  proj.workflow.layoutAccepted = true;
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-cutlist");
}

function jumpToBoardConflict(boardUid) {
  const card = document.getElementById(`boardCard_${boardUid}`);
  if (!card) return;
  const sticky = document.querySelector(".top-sticky-shell");
  const offset = (sticky ? sticky.getBoundingClientRect().height : 120) + 16;
  const top = window.scrollY + card.getBoundingClientRect().top - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  card.classList.remove("board-flash");
  void card.offsetWidth;
  card.classList.add("board-flash");
}

function toggleRemnantKeeper(remKey) {
  const proj = getActiveProject();
  if (!proj || !proj.layout || proj.production?.snapshotLocked) return;
  let targetRem = null;
  for (const b of proj.layout.boards) {
    const found = (b.remnants || []).find(r => r.remKey === remKey);
    if (found) { targetRem = found; break; }
  }
  if (!targetRem) return;
  pushUndoSnapshot();
  proj.remnantOverrides = proj.remnantOverrides || {};
  proj.remnantOverrides[remKey] = !targetRem.isKeeper;
  if (proj.offcutEdits && proj.offcutEdits[targetRem.offcutId]) {
    proj.offcutEdits[targetRem.offcutId].markedScrap = targetRem.isKeeper;
  }
  recomputeCutsAndOffcuts();
  saveState();
  renderDiagrams();
}

function renderDiagrams() {
  const proj = getActiveProject();
  const container = document.getElementById("diagramsContainer");
  const statsEl = document.getElementById("summaryStats");
  const alertsEl = document.getElementById("optimizerAlerts");
  const panelPrevEl = document.getElementById("panelGlueUpPreviews");
  const gateBanner = document.getElementById("layoutGateBanner");
  const acceptBtn = document.getElementById("acceptLayoutBtn");

  if (!container) return;
  updateUndoRedoButtons();

  if (!proj.layout || !proj.layout.boards.length) {
    if (statsEl) statsEl.innerHTML = "";
    if (alertsEl) alertsEl.innerHTML = "";
    if (panelPrevEl) panelPrevEl.innerHTML = "";
    if (gateBanner) gateBanner.innerHTML = "";
    if (acceptBtn) acceptBtn.disabled = true;
    container.innerHTML = `<div class="card" style="text-align:center;padding:30px;color:var(--muted);">No Cut Layout generated yet. Go to <strong>1. Project Planner</strong> and click <strong>Optimize &amp; Open Cut Layout →</strong>.</div>`;
    return;
  }

  let totalStockArea = 0, totalPartsArea = 0, totalKeepers = 0;
  const allConflicts = [];
  proj.layout.boards.forEach(b => {
    totalStockArea += b.width * b.length;
    b.placements.forEach(p => totalPartsArea += p.w * p.h);
    totalKeepers += (b.keeperOffcuts || []).length;
    (b.conflicts || []).forEach(cf => allConflicts.push({ text: cf, boardUid: b.instanceUid, stockId: b.stockId }));
  });
  const wastePct = totalStockArea > 0 ? Math.max(0, (1 - totalPartsArea / totalStockArea) * 100).toFixed(1) : "0.0";

  if (acceptBtn) {
    acceptBtn.disabled = allConflicts.length > 0;
    acceptBtn.textContent = proj.workflow?.layoutAccepted
      ? "✓ Layout Accepted — View Cut List →"
      : "✓ Accept Cut Layout & Generate Cut List →";
  }

  if (gateBanner) {
    if (allConflicts.length > 0) {
      gateBanner.innerHTML = `<div class="alert alert-error">⛔ <strong>Resolve ${allConflicts.length} conflict(s)</strong> below before accepting this Cut Layout to unlock your Cut List.</div>`;
    } else if (proj.workflow?.layoutAccepted) {
      gateBanner.innerHTML = `<div class="alert alert-success">✓ <strong>Cut Layout Accepted!</strong> Your Cut List is ready in Step 3. Any layout edits made here will require re-accepting.</div>`;
    } else {
      gateBanner.innerHTML = `<div class="alert alert-info">Step 2 Gate: Inspect your boards, drag parts around inclusions, or click any numbered cut circle to adjust saws/blades. When satisfied, click <strong>Accept Cut Layout &amp; Generate Cut List →</strong>.</div>`;
    }
  }

  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-box"><div class="val">${proj.layout.boards.length}</div><div class="lbl">Boards / Sheets Used</div></div>
      <div class="stat-box"><div class="val">${proj.layout.cuts.length}</div><div class="lbl">Numbered Saw Cuts</div></div>
      <div class="stat-box"><div class="val">${wastePct}%</div><div class="lbl">Est. Waste (incl. kerf)</div></div>
      <div class="stat-box"><div class="val" style="color:var(--success);">${totalKeepers}</div><div class="lbl">Keeper Offcuts Saved</div></div>
    `;
  }

  const alertsHtml = [];
  if (proj.production && proj.production.snapshotLocked) {
    alertsHtml.push(`<div class="alert alert-info">🔒 <strong>Production Snapshot Locked:</strong> Dragging and re-optimizing are paused while Production Mode is active. Unlock in Project Planner if you need to edit the layout.</div>`);
  }
  allConflicts.forEach(cf => alertsHtml.push(`<div class="alert alert-error alert-clickable" onclick="jumpToBoardConflict('${cf.boardUid}')" title="Click to jump straight to ${esc(cf.stockId)}">⛔ <strong>Layout Conflict (${esc(cf.stockId)}):</strong> ${esc(cf.text)} <span style="text-decoration:underline;margin-left:6px;font-weight:700;">Jump to Board →</span></div>`));
  (proj.layout.warnings || []).forEach(w => alertsHtml.push(`<div class="alert alert-warn">⚠ ${esc(w)}</div>`));
  if (alertsEl) alertsEl.innerHTML = alertsHtml.join("");

  renderPanelGlueUpPreviews(proj, panelPrevEl);

  const locked = !!(proj.production && proj.production.snapshotLocked);
  container.innerHTML = proj.layout.boards.map((b, bIdx) => {
    const isDrawing = drawKeepAwayBoardUid === b.instanceUid;
    const partArea = b.placements.reduce((a, p) => a + p.w * p.h, 0);
    const bWaste = ((1 - partArea / (b.width * b.length)) * 100).toFixed(1);
    const svgHTML = buildBoardSVG(b, bIdx, { interactive: !locked, printMode: false });
    const matMeta = getMaterialMeta(b.species, b.stockType);

    const conflictBox = (b.conflicts && b.conflicts.length)
      ? `<div class="board-conflict-list"><strong>⛔ Resolve on ${esc(b.stockId)}:</strong><ul style="margin:4px 0 0 18px;padding:0;">${b.conflicts.map(cf => `<li>${esc(cf)}</li>`).join("")}</ul></div>`
      : "";

    return `
      <div class="diagram-card" id="boardCard_${b.instanceUid}">
        <div class="diagram-toolbar">
          <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
            <span class="species-dot" style="background:${matMeta.colorLight};"></span>
            <strong style="font-size:15px;">${esc(b.stockId)}</strong>
            <span>${esc(b.species)} ${esc(b.grade)}</span>
            <span class="badge">${stockTypeLabel(b.stockType)}</span>
            <span class="badge">${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)}</span>
            <span class="badge">${esc(b.surfacing)}</span>
            ${b.needsPlaning ? `<span class="badge blue">Plane ${formatFraction(b.thickness)} → ${formatFraction(b.targetThickness)}</span>` : ""}
            ${b.conflicts && b.conflicts.length ? `<span class="badge red">${b.conflicts.length} Conflict${b.conflicts.length > 1 ? 's' : ''}</span>` : ""}
            <span class="muted-sm">Waste: ${bWaste}%</span>
          </div>
          ${!locked ? `
          <div class="toolbar-row no-print">
            <button class="btn btn-sm" onclick="editStockFromLayout('${b.sourceUid}')" title="Edit this board's dimensions, grain, edges, or inclusions">✎ Edit Stock</button>
            <button class="btn btn-sm" onclick="openSwapStockModal('${b.instanceUid}')" title="Auto-swap or manually replace this board with another piece from Stock Manager">⇄ Swap Stock</button>
            ${isDrawing ? `
              <select id="drawTierSelect_${bIdx}" style="width:auto;padding:4px 8px;font-size:12px;" onchange="drawKeepAwayTier=this.value">
                <option value="avoid" ${drawKeepAwayTier === "avoid" ? "selected" : ""}>Tier 1: Avoid Completely</option>
                <option value="nocut" ${drawKeepAwayTier === "nocut" ? "selected" : ""}>Tier 2: OK Inside / No Cut</option>
                <option value="ok" ${drawKeepAwayTier === "ok" ? "selected" : ""}>Tier 3: Cosmetic OK</option>
              </select>
            ` : ""}
            <button class="btn btn-sm ${isDrawing ? 'btn-danger' : ''}" onclick="toggleDrawKeepAway('${b.instanceUid}')">
              ${isDrawing ? 'Drawing Mode... Done' : '+ Draw Inclusion'}
            </button>
          </div>
          ` : ""}
        </div>
        ${conflictBox}
        <div class="svg-wrap">${svgHTML}</div>
      </div>
    `;
  }).join("");

  if (!locked) attachSVGInteractions();
}

// =========================================================================
// 5. INTERACTIVE PANEL GLUE-UP PREVIEW (WITH SPECIES GRAIN TEXTURE)
// =========================================================================
function renderPanelGlueUpPreviews(proj, targetEl) {
  if (!targetEl) return;
  const panels = (proj.layout && proj.layout.panelGlueUps) || [];
  if (!panels.length) { targetEl.innerHTML = ""; return; }

  targetEl.innerHTML = panels.map((pnl, pIdx) => {
    const pad = 24;
    const totalW = pnl.strips.reduce((s, st) => s + st.width, 0) || pnl.finalWidth;
    const scale = Math.min(10, Math.max(4.5, 680 / Math.max(12, pnl.roughLength)));
    const svgW = Math.round(pnl.roughLength * scale + pad * 2);
    const svgH = Math.round(totalW * scale + pad * 2);
    const speciesName = (pnl.materialKey || "").split("|")[0];
    const surf = buildMaterialSurfaceDefs(`pnl_${pIdx}`, speciesName, "solid", true, false);

    let yCursor = pad;
    let stripsSvg = `<defs>${surf.defs}</defs>`;
    pnl.strips.forEach((st) => {
      const rh = st.width * scale;
      const rw = st.length * scale;
      stripsSvg += `
        <rect x="${pad}" y="${yCursor}" width="${rw}" height="${rh}" fill="${surf.fillAttr}" stroke="${surf.strokeAttr}" stroke-width="1.5" />
        <text x="${pad + 8}" y="${yCursor + rh / 2 + 4}" font-size="10.5" font-weight="800" fill="var(--text)">
          ${esc(st.stripDesig)} (${st.boardId ? esc(st.boardId) : "Unassigned"} • ${formatFraction(st.width)} wide)
        </text>
      `;
      (st.inclusions || []).forEach(inc => {
        const tm = inclusionTierMeta(inc.tier);
        const ix = pad + inc.relX * scale;
        const iy = yCursor + Math.min(rh - 4, inc.relY * scale);
        const iw = Math.max(8, inc.w * scale);
        const ih = Math.min(rh - 2, Math.max(6, inc.h * scale));
        stripsSvg += `
          <rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="${tm.color}" fill-opacity="0.28" stroke="${tm.color}" stroke-width="1.5" stroke-dasharray="3,2" />
          <text x="${ix + iw / 2}" y="${iy + ih / 2 + 3}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${tm.color}">${esc(inc.label)}</text>
        `;
      });
      yCursor += rh;
    });

    const trimX = pad + ((pnl.roughLength - pnl.finalLength) / 2) * scale;
    const trimY = pad + ((totalW - pnl.finalWidth) / 2) * scale;
    stripsSvg += `
      <rect x="${trimX}" y="${trimY}" width="${pnl.finalLength * scale}" height="${pnl.finalWidth * scale}" fill="none" stroke="var(--track-color)" stroke-width="2" stroke-dasharray="6,4" />
      <text x="${trimX + (pnl.finalLength * scale) / 2}" y="${pad - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--track-color)">
        Final Track-Saw Trim Outline: ${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}
      </text>
    `;

    const subNote = pnl.needsSubPanels
      ? `<span class="badge blue">2-Stage Sub-Panel Planing (Width &gt; ${formatFraction(state.shop.planer.maxWidth)} Planer): ${pnl.subPanels.map(sp => `Sub ${sp.idx} [${sp.strips.join("+")}] ≈ ${formatFraction(sp.totalW)}`).join(" | ")}</span>`
      : `<span class="badge green">Fits Single Planer Width</span>`;

    return `
      <div class="panel-preview-card">
        <div class="diagram-toolbar">
          <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:15px;">Panel Glue-Up Preview: <span class="designator-tag">${esc(pnl.designator)}</span> ${esc(pnl.description)}</strong>
            <span class="badge purple">${pnl.widthMode === "max" ? "Max-Width Staves" : "Equal-Width Staves"}</span>
            <span class="badge">Jointer: ${esc(pnl.jointerRule)}</span>
            ${subNote}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:minmax(0,1fr) 230px;gap:12px;align-items:start;">
          <div class="svg-wrap">
            <svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" style="display:block;">${stripsSvg}</svg>
          </div>
          <div class="sub-panel">
            <div class="sub-panel-title">Reorder Staves (Grain Flow)</div>
            ${pnl.strips.map((st, sIdx) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;padding:4px 0;border-bottom:1px solid var(--border);font-size:12px;">
                <span><strong>${esc(st.stripDesig)}</strong> (${st.boardId ? esc(st.boardId) : "?"})</span>
                <span>
                  <button class="btn btn-ghost btn-sm" ${sIdx === 0 ? "disabled" : ""} onclick="movePanelStave(${pIdx},${sIdx},-1)">↑</button>
                  <button class="btn btn-ghost btn-sm" ${sIdx === pnl.strips.length - 1 ? "disabled" : ""} onclick="movePanelStave(${pIdx},${sIdx},1)">↓</button>
                </span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function movePanelStave(panelIdx, staveIdx, delta) {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !proj.layout.panelGlueUps[panelIdx]) return;
  const strips = proj.layout.panelGlueUps[panelIdx].strips;
  const target = staveIdx + delta;
  if (target < 0 || target >= strips.length) return;
  pushUndoSnapshot();
  const tmp = strips[staveIdx];
  strips[staveIdx] = strips[target];
  strips[target] = tmp;
  saveState();
  renderDiagrams();
}

// =========================================================================
// 6. UNIFIED BOARD SVG GENERATOR (SPECIES TINT + DIRECTIONAL GRAIN TEXTURE)
// =========================================================================
function buildBoardSVG(b, bIdx, opts = {}) {
  const interactive = opts.interactive !== false;
  const printMode = !!opts.printMode;
  const activeCutId = opts.activeCutId || null;
  const proj = getActiveProject();
  const completedSteps = (proj && proj.completedSteps) || {};

  const pad = activeCutId ? 44 : 36;
  const maxW = opts.maxWidth || (printMode ? 680 : 920);
  const scale = Math.min(11, Math.max(4.2, maxW / Math.max(12, b.length)));
  const svgW = Math.round(b.length * scale + pad * 2);
  const svgH = Math.round(b.width * scale + pad * 2);

  const sx = x => pad + x * scale;
  const sy = y => pad + (b.width - y) * scale;
  const patKey = `${printMode ? "pr" : activeCutId ? "pd" : "dg"}_${bIdx}_${(b.instanceUid || "x").slice(-4)}`;
  const surf = buildMaterialSurfaceDefs(patKey, b.species, b.stockType, b.grainLock, printMode, b.grainStyle || "wavy", b.grainAngle || 0);

  let inner = `
    <defs>
      ${surf.defs}
      <pattern id="hatch_avoid_${patKey}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="${printMode ? '#ffffff' : '#fee2e2'}" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="${printMode ? '#000000' : '#dc2626'}" stroke-width="2" />
      </pattern>
      <pattern id="trim_${patKey}" width="6" height="6" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="6" stroke="${printMode ? '#555' : '#b45309'}" stroke-width="1.4" stroke-opacity="0.5" />
      </pattern>
    </defs>
    <rect x="${pad}" y="${pad}" width="${b.length * scale}" height="${b.width * scale}" fill="${surf.fillAttr}" stroke="${surf.strokeAttr}" stroke-width="2" />
  `;

  const tB = getEdgeTrim(b.edges.bottom), tT = getEdgeTrim(b.edges.top), tL = getEdgeTrim(b.edges.left), tR = getEdgeTrim(b.edges.right);
  if (tB > 0) inner += `<rect x="${pad}" y="${sy(tB)}" width="${b.length * scale}" height="${tB * scale}" fill="url(#trim_${patKey})" />`;
  if (tT > 0) inner += `<rect x="${pad}" y="${pad}" width="${b.length * scale}" height="${tT * scale}" fill="url(#trim_${patKey})" />`;
  if (tL > 0) inner += `<rect x="${pad}" y="${pad}" width="${tL * scale}" height="${b.width * scale}" fill="url(#trim_${patKey})" />`;
  if (tR > 0) inner += `<rect x="${sx(b.length - tR)}" y="${pad}" width="${tR * scale}" height="${b.width * scale}" fill="url(#trim_${patKey})" />`;

  const edgeText = (e) => typeof getEdgeProfileLabel === "function" ? getEdgeProfileLabel(e) : (e || "STRAIGHT").toUpperCase();
  const isRoughCol = (e) => typeof isRoughLikeEdge === "function" ? isRoughLikeEdge(e) : e === "rough";
  const clickTop = interactive ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'board','${b.instanceUid}','top')"` : "";
  const clickBot = interactive ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'board','${b.instanceUid}','bottom')"` : "";
  const clickL = interactive ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'board','${b.instanceUid}','left')"` : "";
  const clickR = interactive ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'board','${b.instanceUid}','right')"` : "";

  inner += `
    <g ${clickTop}>
      <rect class="${interactive ? 'edge-hit-band' : ''}" x="${pad}" y="${pad - 5}" width="${b.length * scale}" height="12" />
      <rect x="${pad}" y="${pad - 19}" width="${b.length * scale}" height="17" fill="transparent" />
      <text x="${pad + (b.length * scale) / 2}" y="${pad - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="${isRoughCol(b.edges.top) ? 'var(--accent)' : 'var(--muted)'}">
        Top: ${edgeText(b.edges.top)}${interactive ? ' ▾' : ''} • ⇄ Grain Length: ${formatFraction(b.length)}
      </text>
    </g>
    <g ${clickBot}>
      <rect class="${interactive ? 'edge-hit-band' : ''}" x="${pad}" y="${pad + b.width * scale - 7}" width="${b.length * scale}" height="12" />
      <rect x="${pad}" y="${pad + b.width * scale + 2}" width="${b.length * scale}" height="18" fill="transparent" />
      <text x="${pad + (b.length * scale) / 2}" y="${pad + b.width * scale + 15}" text-anchor="middle" font-size="10" font-weight="700" fill="${isRoughCol(b.edges.bottom) ? 'var(--accent)' : 'var(--success)'}">
        Bottom (Fence Ref): ${edgeText(b.edges.bottom)}${interactive ? ' ▾' : ''}
      </text>
    </g>
    <g ${clickL}>
      <rect class="${interactive ? 'edge-hit-band' : ''}" x="${pad - 5}" y="${pad}" width="12" height="${b.width * scale}" />
      <text x="${pad - 9}" y="${pad + (b.width * scale) / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--muted)" transform="rotate(-90 ${pad - 9} ${pad + (b.width * scale) / 2})">
        ⇅ ${formatFraction(b.width)} (${edgeText(b.edges.left)})${interactive ? ' ▾' : ''}
      </text>
    </g>
    <g ${clickR}>
      <rect class="${interactive ? 'edge-hit-band' : ''}" x="${pad + b.length * scale - 7}" y="${pad}" width="12" height="${b.width * scale}" />
      <text x="${pad + b.length * scale + 11}" y="${pad + (b.width * scale) / 2}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--muted)" transform="rotate(90 ${pad + b.length * scale + 11} ${pad + (b.width * scale) / 2})">
        Right: ${edgeText(b.edges.right)}${interactive ? ' ▾' : ''}
      </text>
    </g>
  `;

  const remList = (b.remnants && b.remnants.length) ? b.remnants : (b.keeperOffcuts || []).map(k => ({ ...k, isKeeper: true, remKey: "" }));
  remList.forEach(rem => {
    const rx = sx(rem.x), ry = sy(rem.y + rem.h), rw = rem.w * scale, rh = rem.h * scale;
    const isKeep = !!rem.isKeeper;
    const fill = isKeep ? "var(--keeper-fill)" : "var(--scrap-fill)";
    const stroke = isKeep ? "var(--keeper-stroke)" : "var(--scrap-stroke)";
    const txt = isKeep ? "var(--keeper-text)" : "var(--scrap-text)";
    const clickAttr = (interactive && rem.remKey) ? `class="remnant-rect" onclick="toggleRemnantKeeper('${rem.remKey}')"` : "";
    const tip = interactive
      ? (isKeep ? `${rem.offcutId} (Keeper Offcut — click to mark as Scrap)` : `Scrap (${formatFraction(rem.w)} × ${formatFraction(rem.h)} — click to save as Keeper Offcut)`)
      : (isKeep ? `${rem.offcutId} (Keeper Offcut)` : "Scrap");
    inner += `
      <g ${clickAttr}>
        <title>${esc(tip)}</title>
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${fill}" fill-opacity="${isKeep ? 0.72 : 0.55}" stroke="${stroke}" stroke-dasharray="${isKeep ? '5,3' : '3,3'}" stroke-width="1.5" />
        <text x="${rx + rw / 2}" y="${ry + rh / 2 - 3}" text-anchor="middle" font-size="10" font-weight="700" fill="${txt}">${isKeep ? esc(rem.offcutId) : 'SCRAP'}</text>
        <text x="${rx + rw / 2}" y="${ry + rh / 2 + 10}" text-anchor="middle" font-size="9" fill="${txt}">${formatFraction(rem.w)} × ${formatFraction(rem.h)}${isKeep ? ` (${formatFraction(rem.thickness || b.targetThickness)})` : ''}</text>
      </g>
    `;
  });

  const conflictParts = new Set(b.partConflictIds || []);
  b.placements.forEach(p => {
    const rx = sx(p.x), ry = sy(p.y + p.h), rw = p.w * scale, rh = p.h * scale;
    const isErr = conflictParts.has(p.uid);
    const partCuts = (b.boardCuts || []).filter(c => c.parts.includes(p.designator));
    const allDone = partCuts.length > 0 && partCuts.every(c => completedSteps[c.id]);

    const fill = isErr ? "var(--part-err-fill)" : allDone ? "var(--part-done-fill)" : "var(--part-fill)";
    const stroke = isErr ? "var(--part-err-stroke)" : allDone ? "var(--part-done-stroke)" : "var(--part-stroke)";

    inner += `
      <g class="${interactive ? 'part-rect' : ''}" data-board="${b.instanceUid}" data-part="${p.uid}">
        <title>[${esc(p.designator)}] ${esc(p.description)} — ${formatFraction(p.w)} × ${formatFraction(p.h)}${p.stripName ? ' (' + p.stripName + ')' : ''}</title>
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${fill}" fill-opacity="0.82" stroke="${stroke}" stroke-width="${isErr ? 2.4 : 1.7}" rx="2" />
        <text x="${rx + rw / 2}" y="${ry + rh / 2 - 4}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--part-text)">
          [${esc(p.designator)}]${p.grainGroup ? ' ' + esc(p.grainGroup) : ''}${isErr ? ' ⚠' : ''}
        </text>
        <text x="${rx + rw / 2}" y="${ry + rh / 2 + 9}" text-anchor="middle" font-size="9.2" fill="var(--part-text)">
          ${formatFraction(p.w)} × ${formatFraction(p.h)}
        </text>
      </g>
    `;
  });

  (b.keepAways || []).forEach(ka => {
    const tier = ka.tier || "avoid";
    const rx = sx(ka.x), ry = sy(ka.y + ka.h), rw = ka.w * scale, rh = ka.h * scale;
    let fill = `url(#hatch_avoid_${patKey})`, stroke = printMode ? "#000" : "#dc2626", dash = "", fillOp = "0.85", txtCol = printMode ? "#000" : "#7f1d1d";
    if (tier === "nocut") { fill = printMode ? "none" : "#f59e0b"; fillOp = "0.26"; stroke = printMode ? "#000" : "#d97706"; dash = "3,3"; txtCol = printMode ? "#000" : "#92400e"; }
    else if (tier === "ok") { fill = printMode ? "none" : "#14b8a6"; fillOp = "0.20"; stroke = printMode ? "#333" : "#0d9488"; dash = "6,3"; txtCol = printMode ? "#000" : "#0f766e"; }

    const kaCls = interactive ? `class="ka-layout-rect" data-board="${b.instanceUid}" data-ka="${ka.id}" style="cursor:move;"` : "";
    const tierBadge = tier === "avoid" ? "T1" : tier === "nocut" ? "T2" : "T3";
    const kaTip = interactive
      ? `${inclusionTierMeta(tier).short}: ${ka.label} (Drag to move, click to edit or delete)`
      : `${inclusionTierMeta(tier).short}: ${ka.label} (Unlock snapshot in Project Planner to edit)`;

    const handles = interactive ? `
      <circle class="ka-resize-handle ka-layout-handle" data-board="${b.instanceUid}" data-ka="${ka.id}" data-corner="nw" cx="${rx}" cy="${ry}" r="4.2" style="cursor:nwse-resize;" />
      <circle class="ka-resize-handle ka-layout-handle" data-board="${b.instanceUid}" data-ka="${ka.id}" data-corner="ne" cx="${rx + rw}" cy="${ry}" r="4.2" style="cursor:nesw-resize;" />
      <circle class="ka-resize-handle ka-layout-handle" data-board="${b.instanceUid}" data-ka="${ka.id}" data-corner="sw" cx="${rx}" cy="${ry + rh}" r="4.2" style="cursor:nesw-resize;" />
      <circle class="ka-resize-handle ka-layout-handle" data-board="${b.instanceUid}" data-ka="${ka.id}" data-corner="se" cx="${rx + rw}" cy="${ry + rh}" r="4.2" style="cursor:nwse-resize;" />
    ` : "";

    inner += `
      <g ${kaCls}>
        <title>${esc(kaTip)}</title>
        <rect class="ka-body-rect" x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${fill}" fill-opacity="${fillOp}" stroke="${stroke}" stroke-width="1.8" ${dash ? `stroke-dasharray="${dash}"` : ""} />
        <text class="ka-body-text" x="${rx + rw / 2}" y="${ry + rh / 2 + 3}" text-anchor="middle" font-size="8.8" font-weight="800" fill="${txtCol}" pointer-events="none">${tierBadge}: ${esc(ka.label)}</text>
        ${handles}
      </g>
    `;
  });

  const conflictCuts = new Set(b.cutConflictIds || []);
  (b.boardCuts || []).forEach(c => {
    const st = getSawStroke(c.saw, printMode);
    const done = !!completedSteps[c.id];
    const isErr = conflictCuts.has(c.id);
    const isActive = activeCutId && c.id === activeCutId;
    const x1 = sx(c.x1), y1 = sy(c.y1), x2 = sx(c.x2), y2 = sy(c.y2);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;

    const lineOpacity = activeCutId ? (isActive ? 1 : 0.22) : (done ? 0.28 : 1);
    const strokeCol = isErr && !printMode ? "#dc2626" : st.color;
    const strokeW = isActive ? 4.2 : isErr ? 3.2 : 2.2;
    const clickCircle = interactive ? `class="cut-circle-btn" onclick="openSawOverrideMenu(event,'${c.id}')"` : "";

    inner += `
      <g opacity="${lineOpacity}">
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeCol}" stroke-width="${strokeW}" ${st.dash ? `stroke-dasharray="${st.dash}"` : ""} />
        <g ${clickCircle}>
          <title>Cut #${c.num}: ${esc(c.sawName)} [${esc(c.bladeName || "Standard")}]${interactive ? ' (Click to change saw or blade)' : ''}</title>
          <circle cx="${mx}" cy="${my}" r="${isActive ? 13 : 10}" fill="${strokeCol}" stroke="#ffffff" stroke-width="1.6" />
          <text x="${mx}" y="${my + 3.5}" text-anchor="middle" font-size="${isActive ? 10 : 9}" font-weight="800" fill="#ffffff">${c.num}</text>
        </g>
      </g>
    `;
  });

  return `<svg class="board-svg" data-board="${b.instanceUid}" data-scale="${scale}" data-pad="${pad}" data-blen="${b.length}" data-bwid="${b.width}" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${inner}</svg>`;
}

// =========================================================================
// 7. PRODUCTION MODE: ZOOMED PIECE-IN-HAND SVG & MINI ORIGIN MAP SVG
// =========================================================================
function buildPieceInHandSVG(piece, board, activeCut, opts = {}) {
  const pad = 48;
  const maxW = opts.maxWidth || 780;
  const scale = Math.min(14, Math.max(4.5, maxW / Math.max(8, piece.w)));
  const svgW = Math.round(piece.w * scale + pad * 2);
  const svgH = Math.round(Math.max(130, piece.h * scale + pad * 2 + 12));
  const boardPxH = piece.h * scale;
  const topOffset = Math.max(pad, Math.round((svgH - boardPxH) / 2));

  const sx = lx => pad + lx * scale;
  const sy = ly => topOffset + (piece.h - ly) * scale;
  const patKey = `pih_${(piece.pieceId || "p").replace(/[^a-zA-Z0-9]/g, "")}`;
  const surf = buildMaterialSurfaceDefs(patKey, board.species, board.stockType, board.grainLock, false, board.grainStyle || "wavy", board.grainAngle || 0);

  let inner = `
    <defs>
      ${surf.defs}
      <pattern id="hatch_pih_${patKey}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#fee2e2" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#dc2626" stroke-width="2" />
      </pattern>
    </defs>
    <rect x="${pad}" y="${topOffset}" width="${piece.w * scale}" height="${boardPxH}" fill="${surf.fillAttr}" stroke="${surf.strokeAttr}" stroke-width="2.2" />
  `;

  inner += `
    <text x="${pad + (piece.w * scale) / 2}" y="${topOffset - 12}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">
      Piece in Hand: ${esc(piece.pieceId)} — ${formatFraction(piece.w)} (⇄ Grain Length) × ${formatFraction(piece.h)} (⇅ Width)
    </text>
    <text x="${pad - 12}" y="${topOffset + boardPxH / 2}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--muted)" transform="rotate(-90 ${pad - 12} ${topOffset + boardPxH / 2})">
      ${formatFraction(piece.h)}
    </text>
  `;

  (board.placements || []).forEach(p => {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if (cx >= piece.x - 0.05 && cx <= piece.x + piece.w + 0.05 && cy >= piece.y - 0.05 && cy <= piece.y + piece.h + 0.05) {
      const lx = Math.max(0, p.x - piece.x), ly = Math.max(0, p.y - piece.y);
      const lw = Math.min(piece.w - lx, p.w), lh = Math.min(piece.h - ly, p.h);
      const rx = sx(lx), ry = sy(ly + lh), rw = lw * scale, rh = lh * scale;
      inner += `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="var(--part-fill)" fill-opacity="0.78" stroke="var(--part-stroke)" stroke-width="1.6" rx="2" />
        <text x="${rx + rw / 2}" y="${ry + rh / 2 - 3}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--part-text)">[${esc(p.designator)}]</text>
        <text x="${rx + rw / 2}" y="${ry + rh / 2 + 10}" text-anchor="middle" font-size="9.5" fill="var(--part-text)">${formatFraction(p.w)} × ${formatFraction(p.h)}</text>
      `;
    }
  });

  (board.keepAways || []).forEach(ka => {
    if (!rectsOverlap(ka, piece)) return;
    const lx = Math.max(0, ka.x - piece.x), ly = Math.max(0, ka.y - piece.y);
    const lw = Math.min(piece.w - lx, ka.x + ka.w - Math.max(piece.x, ka.x));
    const lh = Math.min(piece.h - ly, ka.y + ka.h - Math.max(piece.y, ka.y));
    if (lw <= 0.05 || lh <= 0.05) return;
    const tier = ka.tier || "avoid", tm = inclusionTierMeta(tier);
    const rx = sx(lx), ry = sy(ly + lh), rw = lw * scale, rh = lh * scale;
    inner += `
      <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${tier === 'avoid' ? `url(#hatch_pih_${patKey})` : tm.color}" fill-opacity="${tier === 'avoid' ? 0.85 : 0.25}" stroke="${tm.color}" stroke-width="1.8" stroke-dasharray="${tier === 'avoid' ? '' : '4,3'}" />
      <text x="${rx + rw / 2}" y="${ry + rh / 2 + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="${tm.color}">${esc(ka.label)}</text>
    `;
  });

  if (activeCut) {
    const st = getSawStroke(activeCut.saw, false);
    const isTrack = activeCut.saw === "track";

    if (activeCut.type === "rip") {
      const localY = Math.max(0.05, Math.min(piece.h - 0.05, activeCut.y1 - piece.y));
      const dropHVal = Math.max(0, piece.h - localY - (activeCut.kerf || 0.125));
      const cutPy = sy(localY);
      const keeperH = localY * scale;
      const dropH = (piece.h - localY) * scale;
      const railInfo = isTrack ? analyzeTrackRailPlacement(localY, dropHVal, activeCut.kerf || 0.09375) : null;

      inner += `
        <rect x="${pad}" y="${cutPy}" width="${piece.w * scale}" height="${keeperH}" fill="#22c55e" fill-opacity="0.16" pointer-events="none" />
        <rect x="${pad}" y="${topOffset}" width="${piece.w * scale}" height="${dropH}" fill="#f59e0b" fill-opacity="0.14" pointer-events="none" />
        <text x="${pad + 8}" y="${cutPy + Math.min(18, keeperH / 2 + 4)}" font-size="10.5" font-weight="900" fill="#15803d">KEEPER (${isTrack && railInfo?.side === 'keeper' ? 'RAIL ON THIS SIDE' : 'FENCE SIDE'}): ${formatFraction(localY)}</text>
        <text x="${pad + 8}" y="${topOffset + Math.min(16, dropH / 2 + 4)}" font-size="10" font-weight="800" fill="#b45309">DROP (${isTrack && railInfo?.side === 'offcut' ? 'RAIL HERE +1 KERF' : 'WASTE/KERF SIDE'}): ${formatFraction(dropHVal)}</text>

        <line x1="${pad - 6}" y1="${cutPy}" x2="${pad + piece.w * scale + 6}" y2="${cutPy}" stroke="${st.color}" stroke-width="4.2" ${st.dash ? `stroke-dasharray="${st.dash}"` : ""} />
        <circle cx="${pad + (piece.w * scale) / 2}" cy="${cutPy}" r="13" fill="${st.color}" stroke="#ffffff" stroke-width="2" />
        <text x="${pad + (piece.w * scale) / 2}" y="${cutPy + 4}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffffff">#${activeCut.num}</text>

        <rect x="${pad}" y="${topOffset + boardPxH + 10}" width="${piece.w * scale}" height="20" rx="3" fill="${isTrack ? '#1d4ed8' : '#ea580c'}" />
        <text x="${pad + (piece.w * scale) / 2}" y="${topOffset + boardPxH + 24}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffffff">
          ${isTrack ? `◄ HOOK TAPE HERE (LONG EDGE) — MEASURE ${formatFraction(localY)} UP ►` : `◄ AGAINST FENCE (LONG ${formatFraction(piece.w)} EDGE) — SET FENCE TO ${formatFraction(localY)} ►`}
        </text>
      `;
    } else {
      const localX = Math.max(0.05, Math.min(piece.w - 0.05, activeCut.x1 - piece.x));
      const dropWVal = Math.max(0, piece.w - localX - (activeCut.kerf || 0.125));
      const cutPx = sx(localX);
      const leftW = localX * scale;
      const rightW = (piece.w - localX) * scale;
      const railInfo = isTrack ? analyzeTrackRailPlacement(localX, dropWVal, activeCut.kerf || 0.09375) : null;

      inner += `
        <rect x="${pad}" y="${topOffset}" width="${leftW}" height="${boardPxH}" fill="#22c55e" fill-opacity="0.16" pointer-events="none" />
        <rect x="${cutPx}" y="${topOffset}" width="${rightW}" height="${boardPxH}" fill="#f59e0b" fill-opacity="0.14" pointer-events="none" />
        <rect x="${pad - 9}" y="${topOffset}" width="9" height="${boardPxH}" fill="${isTrack ? '#1d4ed8' : '#16a34a'}" rx="2" />
        <text x="${pad + leftW / 2}" y="${topOffset + boardPxH + 20}" text-anchor="middle" font-size="10.5" font-weight="900" fill="${isTrack ? '#1d4ed8' : '#15803d'}">
          ${isTrack ? `HOOK TAPE AT LEFT END → ${formatFraction(localX)} (${railInfo?.side === 'keeper' ? 'RAIL ON KEEPER' : 'RAIL ON OFFCUT +1 KERF'})` : `STOP BLOCK AT LEFT END → ${formatFraction(localX)} (CUT ACROSS SHORT ${formatFraction(piece.h)} WIDTH)`}
        </text>

        <line x1="${cutPx}" y1="${topOffset - 6}" x2="${cutPx}" y2="${topOffset + boardPxH + 6}" stroke="${st.color}" stroke-width="4.2" ${st.dash ? `stroke-dasharray="${st.dash}"` : ""} />
        <circle cx="${cutPx}" cy="${topOffset + boardPxH / 2}" r="13" fill="${st.color}" stroke="#ffffff" stroke-width="2" />
        <text x="${cutPx}" y="${topOffset + boardPxH / 2 + 4}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffffff">#${activeCut.num}</text>
      `;
    }
  }

  return `<svg class="board-svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${inner}</svg>`;
}

function buildOriginMapSVG(board, activePiece, livePieces) {
  const pad = 10, maxW = 280;
  const scale = Math.min(4.5, Math.max(1.8, maxW / Math.max(12, board.length)));
  const svgW = Math.round(board.length * scale + pad * 2);
  const svgH = Math.round(board.width * scale + pad * 2);
  const sx = x => pad + x * scale;
  const sy = y => pad + (board.width - y) * scale;

  let inner = `<rect x="${pad}" y="${pad}" width="${board.length * scale}" height="${board.width * scale}" fill="var(--surface-alt)" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="4,2" />`;
  (livePieces || []).forEach(lp => {
    if (lp.boardUid !== board.instanceUid || lp.pieceId === activePiece.pieceId) return;
    inner += `<rect x="${sx(lp.x)}" y="${sy(lp.y + lp.h)}" width="${lp.w * scale}" height="${lp.h * scale}" fill="#f59e0b" fill-opacity="0.22" stroke="#d97706" stroke-width="1.2" />`;
  });
  inner += `
    <rect x="${sx(activePiece.x)}" y="${sy(activePiece.y + activePiece.h)}" width="${activePiece.w * scale}" height="${activePiece.h * scale}" fill="#2563eb" fill-opacity="0.45" stroke="#2563eb" stroke-width="2.2" />
    <text x="${sx(activePiece.x) + (activePiece.w * scale) / 2}" y="${sy(activePiece.y + activePiece.h) + (activePiece.h * scale) / 2 + 3}" text-anchor="middle" font-size="9" font-weight="900" fill="#ffffff">${esc(activePiece.pieceId)}</text>
  `;
  return `
    <div class="muted-sm" style="margin-bottom:4px;">Original: <strong>${esc(board.stockId)}</strong> (${formatFraction(board.length)} × ${formatFraction(board.width)})</div>
    <svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" style="display:block;max-width:100%;height:auto;border-radius:4px;background:var(--svg-bg);">${inner}</svg>
  `;
}

// =========================================================================
// 8. VISUAL STOCK MODAL PREVIEW SVG (SPECIES TINT + GRAIN + DRAG INCLUSIONS)
// =========================================================================
function buildStockModalSVG(draft, keepAways) {
  const bLen = Math.max(4, draft.length || 60);
  const bWid = Math.max(1, draft.width || 6);
  const pad = 32, maxW = 820;
  const scale = Math.min(11, Math.max(4, maxW / bLen));
  const svgW = Math.round(bLen * scale + pad * 2);
  const svgH = Math.round(Math.max(110, bWid * scale + pad * 2));
  const boardPxH = bWid * scale;
  const topY = Math.max(pad, Math.round((svgH - boardPxH) / 2));

  const sx = x => pad + x * scale;
  const sy = y => topY + (bWid - y) * scale;
  const surf = buildMaterialSurfaceDefs("stockmodal", draft.species || "Wood", draft.stockType || "solid", draft.grainLock, false, draft.grainStyle || "wavy", draft.grainAngle || 0);

  let inner = `
    <defs>
      ${surf.defs}
      <pattern id="sm_hatch_avoid" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#fee2e2" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#dc2626" stroke-width="2" />
      </pattern>
      <pattern id="sm_trim" width="6" height="6" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="6" stroke="#b45309" stroke-width="1.4" stroke-opacity="0.55" />
      </pattern>
    </defs>
    <rect x="${pad}" y="${topY}" width="${bLen * scale}" height="${boardPxH}" fill="${surf.fillAttr}" stroke="${surf.strokeAttr}" stroke-width="2" />
  `;

  const e = draft.edges || { bottom: "straight", top: "straight", left: "straight", right: "straight" };
  const tB = getEdgeTrim(e.bottom), tT = getEdgeTrim(e.top), tL = getEdgeTrim(e.left), tR = getEdgeTrim(e.right);
  if (tB > 0) inner += `<rect x="${pad}" y="${sy(tB)}" width="${bLen * scale}" height="${tB * scale}" fill="url(#sm_trim)" pointer-events="none" />`;
  if (tT > 0) inner += `<rect x="${pad}" y="${topY}" width="${bLen * scale}" height="${tT * scale}" fill="url(#sm_trim)" pointer-events="none" />`;
  if (tL > 0) inner += `<rect x="${pad}" y="${topY}" width="${tL * scale}" height="${boardPxH}" fill="url(#sm_trim)" pointer-events="none" />`;
  if (tR > 0) inner += `<rect x="${sx(bLen - tR)}" y="${topY}" width="${tR * scale}" height="${boardPxH}" fill="url(#sm_trim)" pointer-events="none" />`;

  const eLbl = v => typeof getEdgeProfileLabel === "function" ? getEdgeProfileLabel(v) : (v || "STRAIGHT").toUpperCase();
  const isRoughM = v => typeof isRoughLikeEdge === "function" ? isRoughLikeEdge(v) : v === "rough";
  const isSolidDraft = (draft.stockType || "solid") === "solid";
  const clickTopM = isSolidDraft ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'modal','','top')"` : "";
  const clickBotM = isSolidDraft ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'modal','','bottom')"` : "";
  const clickLeftM = isSolidDraft ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'modal','','left')"` : "";
  const clickRightM = isSolidDraft ? `class="edge-zone" onclick="openEdgeProfilePicker(event,'modal','','right')"` : "";

  inner += `
    <g ${clickTopM}>
      ${isSolidDraft ? `<rect class="edge-hit-band" x="${pad}" y="${topY - 5}" width="${bLen * scale}" height="12"><title>Click to change Top Edge profile</title></rect>` : ""}
      <rect x="${pad}" y="${topY - 20}" width="${bLen * scale}" height="18" fill="transparent" />
      <text x="${pad + (bLen * scale) / 2}" y="${topY - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="${isRoughM(e.top) ? 'var(--accent)' : 'var(--muted)'}">
        Top: ${eLbl(e.top)}${isSolidDraft ? ' ▾' : ''} • ⇄ Grain Length: ${formatFraction(bLen)}
      </text>
    </g>
    <g ${clickBotM}>
      ${isSolidDraft ? `<rect class="edge-hit-band" x="${pad}" y="${topY + boardPxH - 7}" width="${bLen * scale}" height="12"><title>Click to change Bottom Edge profile</title></rect>` : ""}
      <rect x="${pad}" y="${topY + boardPxH + 2}" width="${bLen * scale}" height="18" fill="transparent" />
      <text x="${pad + (bLen * scale) / 2}" y="${topY + boardPxH + 15}" text-anchor="middle" font-size="10" font-weight="700" fill="${isRoughM(e.bottom) ? 'var(--accent)' : 'var(--success)'}">
        Bottom (Fence Ref): ${eLbl(e.bottom)}${isSolidDraft ? ' ▾' : ''} • X = 0 at Left, Y = 0 at Bottom
      </text>
    </g>
    <g ${clickLeftM}>
      ${isSolidDraft ? `<rect class="edge-hit-band" x="${pad - 5}" y="${topY}" width="12" height="${boardPxH}"><title>Click to change Left End profile</title></rect>` : ""}
      <text x="${pad - 10}" y="${topY + boardPxH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--muted)" transform="rotate(-90 ${pad - 10} ${topY + boardPxH / 2})">
        ⇅ ${formatFraction(bWid)} (${eLbl(e.left)})${isSolidDraft ? ' ▾' : ''}
      </text>
    </g>
    <g ${clickRightM}>
      ${isSolidDraft ? `<rect class="edge-hit-band" x="${pad + bLen * scale - 7}" y="${topY}" width="12" height="${boardPxH}"><title>Click to change Right End profile</title></rect>` : ""}
      <text x="${pad + bLen * scale + 11}" y="${topY + boardPxH / 2}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--muted)" transform="rotate(90 ${pad + bLen * scale + 11} ${topY + boardPxH / 2})">
        Right: ${eLbl(e.right)}${isSolidDraft ? ' ▾' : ''}
      </text>
    </g>
  `;

  (keepAways || []).forEach((ka, idx) => {
    const tier = ka.tier || "avoid", tm = inclusionTierMeta(tier);
    const rx = sx(ka.x), ry = sy(ka.y + ka.h), rw = Math.max(6, ka.w * scale), rh = Math.max(6, ka.h * scale);
    const fill = tier === "avoid" ? "url(#sm_hatch_avoid)" : tm.color;
    const fillOp = tier === "avoid" ? "0.85" : "0.26";
    const dash = tier === "avoid" ? "" : tier === "nocut" ? "3,3" : "6,3";
    const badge = tier === "avoid" ? "T1" : tier === "nocut" ? "T2" : "T3";
    inner += `
      <g class="ka-drag-rect" data-ka-idx="${idx}">
        <title>${esc(tm.short)}: ${esc(ka.label)} — Drag center to move, drag corners to resize</title>
        <rect class="ka-body-rect" x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${fill}" fill-opacity="${fillOp}" stroke="${tm.color}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}"` : ""} />
        <text class="ka-body-text" x="${rx + rw / 2}" y="${ry + rh / 2 + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="${tier === 'avoid' ? '#7f1d1d' : tm.color}" pointer-events="none">${badge}: ${esc(ka.label)}</text>
        <circle class="ka-resize-handle ka-modal-handle" data-ka-idx="${idx}" data-corner="nw" cx="${rx}" cy="${ry}" r="4.5" style="cursor:nwse-resize;" />
        <circle class="ka-resize-handle ka-modal-handle" data-ka-idx="${idx}" data-corner="ne" cx="${rx + rw}" cy="${ry}" r="4.5" style="cursor:nesw-resize;" />
        <circle class="ka-resize-handle ka-modal-handle" data-ka-idx="${idx}" data-corner="sw" cx="${rx}" cy="${ry + rh}" r="4.5" style="cursor:nesw-resize;" />
        <circle class="ka-resize-handle ka-modal-handle" data-ka-idx="${idx}" data-corner="se" cx="${rx + rw}" cy="${ry + rh}" r="4.5" style="cursor:nwse-resize;" />
      </g>
    `;
  });

  const curStyle = (typeof stockModalDrawMode !== "undefined" && stockModalDrawMode) ? "cursor:crosshair;" : "cursor:default;";
  return `<svg id="stockPreviewBoardSvg" class="board-svg" style="${curStyle}" data-scale="${scale}" data-pad="${pad}" data-topy="${topY}" data-blen="${bLen}" data-bwid="${bWid}" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${inner}</svg>`;
}

// =========================================================================
// 9. SVG POINTER INTERACTIONS ON CUT LAYOUT (DRAG, ROTATE, DRAW INCLUSION)
// =========================================================================
function attachSVGInteractions() {
  const proj = getActiveProject();
  if (!proj || !proj.layout) return;

  document.querySelectorAll("#diagramsContainer svg.board-svg").forEach(svg => {
    const bUid = svg.dataset.board;
    const scale = parseFloat(svg.dataset.scale);
    const pad = parseFloat(svg.dataset.pad);
    const bLen = parseFloat(svg.dataset.blen);
    const bWid = parseFloat(svg.dataset.bwid);

    const toBoardCoords = (evt) => {
      const rect = svg.getBoundingClientRect();
      return { x: (evt.clientX - rect.left - pad) / scale, y: bWid - (evt.clientY - rect.top - pad) / scale };
    };

    if (drawKeepAwayBoardUid === bUid) {
      let startPt = null, previewRect = null;
      svg.style.cursor = "crosshair";
      svg.onpointerdown = (e) => {
        startPt = toBoardCoords(e);
        previewRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        const tm = inclusionTierMeta(drawKeepAwayTier);
        previewRect.setAttribute("fill", tm.color); previewRect.setAttribute("fill-opacity", "0.28");
        previewRect.setAttribute("stroke", tm.color); previewRect.setAttribute("stroke-width", "1.8");
        svg.appendChild(previewRect);
      };
      svg.onpointermove = (e) => {
        if (!startPt || !previewRect) return;
        const cur = toBoardCoords(e);
        const x0 = Math.max(0, Math.min(startPt.x, cur.x)), y0 = Math.max(0, Math.min(startPt.y, cur.y));
        const w = Math.abs(cur.x - startPt.x), h = Math.abs(cur.y - startPt.y);
        previewRect.setAttribute("x", pad + x0 * scale);
        previewRect.setAttribute("y", pad + (bWid - (y0 + h)) * scale);
        previewRect.setAttribute("width", w * scale); previewRect.setAttribute("height", h * scale);
      };
      svg.onpointerup = (e) => {
        if (!startPt) return;
        const cur = toBoardCoords(e);
        const x0 = snapVal(Math.max(0, Math.min(startPt.x, cur.x))), y0 = snapVal(Math.max(0, Math.min(startPt.y, cur.y)));
        const w = snapVal(Math.abs(cur.x - startPt.x)), h = snapVal(Math.abs(cur.y - startPt.y));
        startPt = null;
        if (w >= 0.4 && h >= 0.4) {
          const defLbl = drawKeepAwayTier === "avoid" ? "Bark Pocket" : drawKeepAwayTier === "nocut" ? "Epoxy Knot" : "Sapwood";
          const label = prompt(`Label for ${inclusionTierMeta(drawKeepAwayTier).short}:`, defLbl);
          if (label !== null) {
            const b = proj.layout.boards.find(x => x.instanceUid === bUid);
            if (b) {
              pushUndoSnapshot();
              const ka = { id: uid("ka"), label: label.trim() || defLbl, tier: drawKeepAwayTier, x: x0, y: y0, w, h };
              b.keepAways.push(ka);
              const invB = state.inventory.find(x => x.uid === b.sourceUid);
              if (invB) { invB.keepAways = invB.keepAways || []; invB.keepAways.push({ ...ka }); }
              invalidateCutListGate(proj);
              recomputeCutsAndOffcuts();
              saveState();
              if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
              renderDiagrams();
              if (typeof renderInventory === "function") renderInventory();
            }
          }
        } else if (previewRect) previewRect.remove();
      };
      return;
    }

    svg.querySelectorAll(".part-rect").forEach(g => {
      const pUid = g.dataset.part;
      let dragging = false, moved = false, offsetX = 0, offsetY = 0;

      g.ondblclick = (e) => {
        e.stopPropagation();
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const p = b?.placements.find(x => x.uid === pUid);
        if (!b || !p) return;
        if (b.grainLock) { alert("Grain Lock is ON for this board. Edit the board in Stock Manager to unlock 90° rotation."); return; }
        pushUndoSnapshot();
        const tmp = p.w; p.w = p.h; p.h = tmp;
        p.rotated = !p.rotated;
        p.x = snapVal(Math.max(0, Math.min(bLen - p.w, p.x)));
        p.y = snapVal(Math.max(0, Math.min(bWid - p.h, p.y)));
        invalidateCutListGate(proj);
        recomputeCutsAndOffcuts();
        saveState();
        if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
        renderDiagrams();
        renderBatchedCutList();
      };

      g.onpointerdown = (e) => {
        e.stopPropagation();
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const p = b?.placements.find(x => x.uid === pUid);
        if (!b || !p) return;
        pushUndoSnapshot();
        dragging = true; moved = false;
        const pt = toBoardCoords(e);
        offsetX = pt.x - p.x; offsetY = pt.y - p.y;
        g.setPointerCapture(e.pointerId);
      };

      const clearSnapGuides = () => {
        svg.querySelectorAll(".snap-guide-line").forEach(el => el.remove());
      };
      const drawSnapGuide = (x1, y1, x2, y2) => {
        const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
        ln.setAttribute("class", "snap-guide-line");
        ln.setAttribute("x1", x1); ln.setAttribute("y1", y1);
        ln.setAttribute("x2", x2); ln.setAttribute("y2", y2);
        ln.setAttribute("stroke", "#2563eb"); ln.setAttribute("stroke-width", "1.4");
        ln.setAttribute("stroke-dasharray", "4,3"); ln.setAttribute("pointer-events", "none");
        svg.appendChild(ln);
      };

      g.onpointermove = (e) => {
        if (!dragging) return;
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const p = b?.placements.find(x => x.uid === pUid);
        if (!b || !p) return;
        const pt = toBoardCoords(e);
        let nx = Math.max(0, Math.min(bLen - p.w, pt.x - offsetX));
        let ny = Math.max(0, Math.min(bWid - p.h, pt.y - offsetY));

        // Magnetic Snapping (#8): usable edges, neighbor edges, and +1 blade kerf
        const kerf = typeof getPackingKerfForBoard === "function" ? getPackingKerfForBoard(b) : 0.125;
        const tol = Math.max(0.35, 7 / scale);
        const tL = getEdgeTrim(b.edges.left), tR = getEdgeTrim(b.edges.right);
        const tB = getEdgeTrim(b.edges.bottom), tT = getEdgeTrim(b.edges.top);

        const xCandidates = [tL, bLen - tR - p.w];
        const yCandidates = [tB, bWid - tT - p.h];
        b.placements.forEach(o => {
          if (o.uid === p.uid) return;
          xCandidates.push(o.x, o.x + o.w - p.w, o.x + o.w + kerf, o.x - p.w - kerf);
          yCandidates.push(o.y, o.y + o.h - p.h, o.y + o.h + kerf, o.y - p.h - kerf);
        });

        clearSnapGuides();
        let snappedX = null, snappedY = null;
        for (const cx of xCandidates) {
          if (cx >= 0 && cx <= bLen - p.w && Math.abs(nx - cx) <= tol) {
            nx = cx; snappedX = cx; break;
          }
        }
        for (const cy of yCandidates) {
          if (cy >= 0 && cy <= bWid - p.h && Math.abs(ny - cy) <= tol) {
            ny = cy; snappedY = cy; break;
          }
        }

        nx = snapVal(nx); ny = snapVal(ny);
        if (nx !== p.x || ny !== p.y) moved = true;
        p.x = nx; p.y = ny;

        if (snappedX !== null) {
          const px = pad + p.x * scale;
          drawSnapGuide(px, pad, px, pad + bWid * scale);
        }
        if (snappedY !== null) {
          const py = pad + (bWid - p.y) * scale;
          drawSnapGuide(pad, py, pad + bLen * scale, py);
        }

        const rx = pad + p.x * scale, ry = pad + (bWid - (p.y + p.h)) * scale;
        const rectEl = g.querySelector("rect");
        const texts = g.querySelectorAll("text");
        if (rectEl) { rectEl.setAttribute("x", rx); rectEl.setAttribute("y", ry); }
        if (texts[0]) { texts[0].setAttribute("x", rx + (p.w * scale) / 2); texts[0].setAttribute("y", ry + (p.h * scale) / 2 - 4); }
        if (texts[1]) { texts[1].setAttribute("x", rx + (p.w * scale) / 2); texts[1].setAttribute("y", ry + (p.h * scale) / 2 + 9); }
      };

      g.onpointerup = () => {
        if (!dragging) return;
        dragging = false;
        clearSnapGuides();
        if (!moved) { layoutUndoStack.pop(); updateUndoRedoButtons(); return; }
        invalidateCutListGate(proj);
        recomputeCutsAndOffcuts();
        saveState();
        if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
        renderDiagrams();
        renderBatchedCutList();
      };
    });

    // Drag-to-Move, Corner-Resize & Click-to-Edit Inclusions Directly on Cut Layout (#7 + Resizable)
    svg.querySelectorAll(".ka-layout-rect").forEach(g => {
      const kaId = g.dataset.ka;
      let mode = null; // "move" | "nw" | "ne" | "sw" | "se"
      let moved = false, startClientX = 0, startClientY = 0, offX = 0, offY = 0;

      const updateKaVisual = (ka) => {
        const rx = pad + ka.x * scale, ry = pad + (bWid - (ka.y + ka.h)) * scale;
        const rw = Math.max(4, ka.w * scale), rh = Math.max(4, ka.h * scale);
        const rEl = g.querySelector(".ka-body-rect"), tEl = g.querySelector(".ka-body-text");
        if (rEl) { rEl.setAttribute("x", rx); rEl.setAttribute("y", ry); rEl.setAttribute("width", rw); rEl.setAttribute("height", rh); }
        if (tEl) { tEl.setAttribute("x", rx + rw / 2); tEl.setAttribute("y", ry + rh / 2 + 3); }
        const hNW = g.querySelector('[data-corner="nw"]'), hNE = g.querySelector('[data-corner="ne"]');
        const hSW = g.querySelector('[data-corner="sw"]'), hSE = g.querySelector('[data-corner="se"]');
        if (hNW) { hNW.setAttribute("cx", rx); hNW.setAttribute("cy", ry); }
        if (hNE) { hNE.setAttribute("cx", rx + rw); hNE.setAttribute("cy", ry); }
        if (hSW) { hSW.setAttribute("cx", rx); hSW.setAttribute("cy", ry + rh); }
        if (hSE) { hSE.setAttribute("cx", rx + rw); hSE.setAttribute("cy", ry + rh); }
      };

      g.onpointerdown = (e) => {
        e.stopPropagation();
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const ka = b?.keepAways.find(k => k.id === kaId);
        if (!b || !ka) return;
        pushUndoSnapshot();
        const handleEl = e.target.closest(".ka-layout-handle");
        mode = handleEl ? handleEl.dataset.corner : "move";
        moved = false;
        startClientX = e.clientX; startClientY = e.clientY;
        const pt = toBoardCoords(e);
        offX = pt.x - ka.x; offY = pt.y - ka.y;
        g.setPointerCapture(e.pointerId);
      };

      g.onpointermove = (e) => {
        if (!mode) return;
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const ka = b?.keepAways.find(k => k.id === kaId);
        if (!b || !ka) return;
        if (Math.hypot(e.clientX - startClientX, e.clientY - startClientY) > 3) moved = true;
        if (!moved) return;
        const pt = toBoardCoords(e);
        const minSz = 0.25;

        if (mode === "move") {
          ka.x = snapVal(Math.max(0, Math.min(bLen - ka.w, pt.x - offX)));
          ka.y = snapVal(Math.max(0, Math.min(bWid - ka.h, pt.y - offY)));
        } else {
          let x1 = ka.x, x2 = ka.x + ka.w, y1 = ka.y, y2 = ka.y + ka.h;
          const cx = Math.max(0, Math.min(bLen, pt.x));
          const cy = Math.max(0, Math.min(bWid, pt.y));
          if (mode === "nw" || mode === "sw") x1 = Math.min(x2 - minSz, cx);
          if (mode === "ne" || mode === "se") x2 = Math.max(x1 + minSz, cx);
          if (mode === "nw" || mode === "ne") y2 = Math.max(y1 + minSz, cy);
          if (mode === "sw" || mode === "se") y1 = Math.min(y2 - minSz, cy);
          ka.x = snapVal(x1); ka.y = snapVal(y1);
          ka.w = Math.max(minSz, snapVal(x2 - x1));
          ka.h = Math.max(minSz, snapVal(y2 - y1));
        }
        updateKaVisual(ka);
      };

      g.onpointerup = (e) => {
        if (!mode) return;
        const wasMove = mode === "move";
        mode = null;
        if (!moved) {
          layoutUndoStack.pop(); updateUndoRedoButtons();
          if (wasMove) openInclusionEditMenu(e, bUid, kaId);
          return;
        }
        const b = proj.layout.boards.find(x => x.instanceUid === bUid);
        const ka = b?.keepAways.find(k => k.id === kaId);
        const invB = b ? state.inventory.find(x => x.uid === b.sourceUid) : null;
        if (ka && invB) {
          const invKa = (invB.keepAways || []).find(k => k.id === kaId);
          if (invKa) { invKa.x = ka.x; invKa.y = ka.y; invKa.w = ka.w; invKa.h = ka.h; }
        }
        invalidateCutListGate(proj);
        recomputeCutsAndOffcuts();
        saveState();
        if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
        renderDiagrams();
        if (typeof renderInventory === "function") renderInventory();
      };
    });
  });
}

// =========================================================================
// FLOATING EDGE PROFILE PICKER (WORKS IN EDIT STOCK MODAL & CUT LAYOUT)
// =========================================================================
function getOrCreateEdgePickerMenu() {
  let menu = document.getElementById("edgeProfilePickerMenu");
  if (!menu) {
    menu = document.createElement("div");
    menu.id = "edgeProfilePickerMenu";
    menu.className = "help-popover";
    menu.style.width = "250px";
    document.body.appendChild(menu);
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#edgeProfilePickerMenu") && !e.target.closest(".edge-zone")) {
        menu.classList.remove("open");
      }
    });
  }
  return menu;
}

function openEdgeProfilePicker(evt, mode, boardUid, side) {
  evt.stopPropagation();
  if (mode === "modal" && typeof stockModalDrawMode !== "undefined" && stockModalDrawMode) return;
  if (mode === "board") {
    const proj = getActiveProject();
    if (!proj || !proj.layout || proj.production?.snapshotLocked) return;
  }

  const isEnd = side === "left" || side === "right";
  const sideLabel = side === "top" ? "Top Edge" : side === "bottom" ? "Bottom Edge (Fence Ref)" : side === "left" ? "Left End" : "Right End";
  const options = isEnd
    ? [
        { val: "straight", label: 'Square (0" trim)' },
        { val: "endtrim", label: 'Light End-Trim (1/2")' },
        { val: "checked", label: 'Checked / Snipe End (1")' },
        { val: "checked_heavy", label: 'Heavy End Checks (2")' }
      ]
    : [
        { val: "straight", label: 'Straight / Factory (0")' },
        { val: "jointed", label: 'Jointed / Glue-Ready (0")' },
        { val: "trim", label: 'Factory Trim (1/4")' },
        { val: "rough", label: 'Rough / Sawn (1/2")' },
        { val: "live", label: 'Live Edge / Wane (1")' },
        { val: "live_heavy", label: 'Heavy Live Edge / Bark (1 1/2")' }
      ];

  let currentVal = "straight";
  if (mode === "modal") {
    const idMap = { top: "edgeTop", bottom: "edgeBottom", left: "edgeLeft", right: "edgeRight" };
    currentVal = document.getElementById(idMap[side])?.value || "straight";
  } else {
    const b = getActiveProject()?.layout?.boards.find(x => x.instanceUid === boardUid);
    currentVal = b?.edges?.[side] || "straight";
  }

  const menu = getOrCreateEdgePickerMenu();
  menu.innerHTML = `
    <div class="help-popover-header">
      <strong>${esc(sideLabel)} Profile</strong>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('edgeProfilePickerMenu').classList.remove('open')">✕</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;">
      ${options.map(opt => `
        <button type="button" class="btn btn-sm ${currentVal === opt.val ? 'btn-primary' : ''}" style="justify-content:flex-start;" onclick="applyEdgeProfileChoice('${mode}','${boardUid}','${side}','${opt.val}')">
          ${esc(opt.label)}
        </button>
      `).join("")}
    </div>
  `;
  menu.classList.add("open");
  const left = Math.max(12, Math.min(window.innerWidth - 265, evt.clientX - 115));
  const top = Math.max(12, Math.min(window.innerHeight - 280, evt.clientY + 10));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function applyEdgeProfileChoice(mode, boardUid, side, val) {
  document.getElementById("edgeProfilePickerMenu")?.classList.remove("open");
  if (mode === "modal") {
    const idMap = { top: "edgeTop", bottom: "edgeBottom", left: "edgeLeft", right: "edgeRight" };
    const el = document.getElementById(idMap[side]);
    if (el) el.value = val;
    if (typeof renderStockModalPreview === "function") renderStockModalPreview();
    return;
  }
  const proj = getActiveProject();
  const b = proj?.layout?.boards.find(x => x.instanceUid === boardUid);
  if (!b) return;
  pushUndoSnapshot();
  b.edges[side] = val;
  const invB = state.inventory.find(x => x.uid === b.sourceUid);
  if (invB) invB.edges[side] = val;
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
  if (typeof renderInventory === "function") renderInventory();
}

function getOrCreateInclusionEditMenu() {
  let menu = document.getElementById("inclusionEditMenu");
  if (!menu) {
    menu = document.createElement("div");
    menu.id = "inclusionEditMenu";
    menu.className = "help-popover";
    menu.style.width = "290px";
    document.body.appendChild(menu);
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#inclusionEditMenu") && !e.target.closest(".ka-layout-rect")) {
        menu.classList.remove("open");
      }
    });
  }
  return menu;
}

function openInclusionEditMenu(evt, bUid, kaId) {
  const proj = getActiveProject();
  if (!proj || !proj.layout || proj.production?.snapshotLocked) return;
  const b = proj.layout.boards.find(x => x.instanceUid === bUid);
  const ka = b?.keepAways.find(k => k.id === kaId);
  if (!b || !ka) return;

  const menu = getOrCreateInclusionEditMenu();
  menu.innerHTML = `
    <div class="help-popover-header">
      <strong>Edit Inclusion Zone</strong>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('inclusionEditMenu').classList.remove('open')">✕</button>
    </div>
    <div style="margin-bottom:6px;">
      <label>Label</label>
      <input type="text" id="kaEditLbl" value="${esc(ka.label)}" />
    </div>
    <div style="margin-bottom:6px;">
      <label>Inclusion Tier</label>
      <select id="kaEditTier">
        <option value="avoid" ${(ka.tier || "avoid") === "avoid" ? "selected" : ""}>Tier 1: Avoid Completely</option>
        <option value="nocut" ${ka.tier === "nocut" ? "selected" : ""}>Tier 2: OK Inside / No Cut</option>
        <option value="ok" ${ka.tier === "ok" ? "selected" : ""}>Tier 3: Cosmetic OK</option>
      </select>
    </div>
    <div class="grid-2" style="gap:6px;margin-bottom:6px;">
      <div><label>X (Left)</label><input type="text" class="dim-input" data-allow-zero="true" id="kaEditX" value="${formatFractionPlain(ka.x)}" /></div>
      <div><label>Y (Bottom)</label><input type="text" class="dim-input" data-allow-zero="true" id="kaEditY" value="${formatFractionPlain(ka.y)}" /></div>
    </div>
    <div class="grid-2" style="gap:6px;margin-bottom:10px;">
      <div><label>Length</label><input type="text" class="dim-input" id="kaEditW" value="${formatFractionPlain(ka.w)}" /></div>
      <div><label>Width</label><input type="text" class="dim-input" id="kaEditH" value="${formatFractionPlain(ka.h)}" /></div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:6px;">
      <button class="btn btn-danger btn-sm" onclick="deleteInclusionFromMenu('${bUid}','${kaId}')">Delete</button>
      <button class="btn btn-primary btn-sm" onclick="saveInclusionFromMenu('${bUid}','${kaId}')">Save</button>
    </div>
  `;
  menu.classList.add("open");
  const left = Math.max(12, Math.min(window.innerWidth - 305, evt.clientX - 140));
  const top = Math.max(12, Math.min(window.innerHeight - 310, evt.clientY + 12));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function saveInclusionFromMenu(bUid, kaId) {
  const proj = getActiveProject();
  const b = proj?.layout?.boards.find(x => x.instanceUid === bUid);
  const ka = b?.keepAways.find(k => k.id === kaId);
  if (!b || !ka) return;
  const xEl = document.getElementById("kaEditX"), yEl = document.getElementById("kaEditY");
  const wEl = document.getElementById("kaEditW"), hEl = document.getElementById("kaEditH");
  if (!validateDimField(xEl, true) || !validateDimField(yEl, true) || !validateDimField(wEl, true) || !validateDimField(hEl, true)) return;

  pushUndoSnapshot();
  ka.label = document.getElementById("kaEditLbl").value.trim() || "Inclusion";
  ka.tier = document.getElementById("kaEditTier").value;
  ka.x = parseFraction(xEl.value); ka.y = parseFraction(yEl.value);
  ka.w = parseFraction(wEl.value); ka.h = parseFraction(hEl.value);

  const invB = state.inventory.find(x => x.uid === b.sourceUid);
  if (invB) {
    const invKa = (invB.keepAways || []).find(k => k.id === kaId);
    if (invKa) Object.assign(invKa, { label: ka.label, tier: ka.tier, x: ka.x, y: ka.y, w: ka.w, h: ka.h });
  }
  document.getElementById("inclusionEditMenu")?.classList.remove("open");
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  if (typeof renderInventory === "function") renderInventory();
}

function deleteInclusionFromMenu(bUid, kaId) {
  const proj = getActiveProject();
  const b = proj?.layout?.boards.find(x => x.instanceUid === bUid);
  if (!b) return;
  pushUndoSnapshot();
  b.keepAways = b.keepAways.filter(k => k.id !== kaId);
  const invB = state.inventory.find(x => x.uid === b.sourceUid);
  if (invB) invB.keepAways = (invB.keepAways || []).filter(k => k.id !== kaId);
  document.getElementById("inclusionEditMenu")?.classList.remove("open");
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  if (typeof renderInventory === "function") renderInventory();
}

function toggleDrawKeepAway(bUid) {
  drawKeepAwayBoardUid = drawKeepAwayBoardUid === bUid ? null : bUid;
  renderDiagrams();
}

function manageInclusionOnBoard(bUid, kaId) {
  const proj = getActiveProject();
  if (!proj || !proj.layout || proj.production?.snapshotLocked) return;
  const b = proj.layout.boards.find(x => x.instanceUid === bUid);
  const ka = b?.keepAways.find(k => k.id === kaId);
  if (!b || !ka) return;

  const action = prompt(
    `Inclusion "${ka.label}" (${inclusionTierMeta(ka.tier).short})\n\n` +
    `Type:\n  1 = Tier 1 (Avoid Completely)\n  2 = Tier 2 (OK Inside Part, Do Not Cut Through)\n  3 = Tier 3 (OK & Cut Through OK)\n  D = Delete Inclusion Zone`,
    ka.tier === "avoid" ? "2" : ka.tier === "nocut" ? "3" : "1"
  );
  if (action === null) return;
  const clean = action.trim().toUpperCase();

  pushUndoSnapshot();
  const invB = state.inventory.find(x => x.uid === b.sourceUid);
  if (clean === "D") {
    b.keepAways = b.keepAways.filter(k => k.id !== kaId);
    if (invB) invB.keepAways = (invB.keepAways || []).filter(k => k.id !== kaId);
  } else {
    const map = { "1": "avoid", "2": "nocut", "3": "ok" };
    if (map[clean]) {
      ka.tier = map[clean];
      if (invB) {
        const invKa = (invB.keepAways || []).find(k => k.id === kaId);
        if (invKa) invKa.tier = map[clean];
      }
    }
  }
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  if (typeof renderInventory === "function") renderInventory();
}

function cycleBoardEdge(bUid, side) {
  const proj = getActiveProject();
  if (!proj || !proj.layout || proj.production?.snapshotLocked) return;
  const b = proj.layout.boards.find(x => x.instanceUid === bUid);
  if (!b) return;

  pushUndoSnapshot();
  const order = (side === "left" || side === "right") ? ["straight", "endtrim"] : ["straight", "rough", "trim"];
  const cur = b.edges[side] || "straight";
  b.edges[side] = order[(order.indexOf(cur) + 1) % order.length];
  const invB = state.inventory.find(x => x.uid === b.sourceUid);
  if (invB) invB.edges[side] = b.edges[side];

  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  saveState();
  if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
  renderDiagrams();
  renderBatchedCutList();
  if (typeof renderInventory === "function") renderInventory();
}

// =========================================================================
// 10. COMMIT USED BOARDS & SAVE KEEPER OFFCUTS BACK TO STOCK MANAGER
// =========================================================================
function commitProjectToInventory() {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !proj.layout.boards.length) return;
  if (!confirm("Mark all stock used in this project as 'Used', release reservations, archive this build as Completed, and save all green Keeper Offcuts back into Stock Manager?")) return;

  let addedOffcuts = 0;
  proj.layout.boards.forEach(b => {
    const invB = state.inventory.find(x => x.uid === b.sourceUid);
    if (invB) {
      if ((invB.qty || 1) > 1) invB.qty -= 1;
      else { invB.status = "Used"; invB.reservedForProjectId = null; }
    }
    (b.keeperOffcuts || []).forEach(ko => {
      const survivingKA = (b.keepAways || [])
        .filter(ka => rectsOverlap(ka, ko))
        .map(ka => ({ id: uid("ka"), label: ka.label, tier: ka.tier || "avoid", x: Math.max(0, snapVal(ka.x - ko.x)), y: Math.max(0, snapVal(ka.y - ko.y)), w: ka.w, h: ka.h }));

      state.inventory.unshift({
        uid: uid("st"), stockId: ko.offcutId, stockType: b.stockType || "solid",
        species: b.species, grade: b.grade, thickness: ko.thickness || b.targetThickness,
        width: ko.h, length: ko.w, qty: 1, surfacing: b.stockType === "solid" ? "S4S" : "Sheet",
        grainLock: b.grainLock, grainStyle: b.grainStyle || "wavy", grainAngle: b.grainAngle || 0,
        status: "Offcut", reservedForProjectId: null,
        location: ko.location || "Offcut Bin", cost: 0,
        notes: ko.notes || `Keeper offcut from ${b.stockId} (${proj.name})`,
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
        keepAways: ko.customKeepAways || survivingKA
      });
      addedOffcuts++;
    });
  });

  (proj.layout.bandingUsage || []).forEach(bu => {
    let rem = bu.neededIn || 0;
    state.inventory.filter(x => x.stockType === "banding" && `${x.species}|${x.grade}` === bu.materialKey && x.status !== "Used").forEach(roll => {
      if (rem <= 0) return;
      if (roll.length > rem) { roll.length = snapVal(roll.length - rem); rem = 0; }
      else { rem -= roll.length; roll.status = "Used"; }
    });
  });

  proj.status = "Completed";
  proj.completedAt = Date.now();
  saveState();
  if (typeof renderAll === "function") renderAll();
  alert(`Stock Manager updated! "${proj.name}" archived to Completed Builds and ${addedOffcuts} Keeper Offcut(s) saved.`);
}

// =========================================================================
// 11. STEP 3: BLADE-BATCHED CUT LIST WITH PULL-FROM-RACK & SAFETY NOTES
// =========================================================================
function renderBatchedCutList() {
  const proj = getActiveProject();
  const c = document.getElementById("batchedCutListContainer");
  const titleEl = document.getElementById("cutlistProjectTitle");
  const pushBtn = document.getElementById("pushToProdBtn");
  if (titleEl) titleEl.textContent = `${proj.name} — Step 3: Cut List`;
  if (!c) return;

  if (!proj.layout || !proj.workflow?.layoutAccepted) {
    if (pushBtn) pushBtn.disabled = true;
    c.innerHTML = `<div class="card" style="text-align:center;padding:30px;color:var(--muted);">Cut List is locked until you accept your Cut Layout in <strong>Step 2 (Cut Layout)</strong>.</div>`;
    return;
  }

  if (pushBtn) {
    pushBtn.disabled = false;
    pushBtn.textContent = proj.workflow?.cutListFinalized
      ? "▶ Open Production Mode →"
      : "🔒 Finalize & Push to Production →";
  }

  c.innerHTML = buildBatchedCutListHTML(proj, false);
}

function buildBatchedCutListHTML(proj, printMode = false) {
  const completed = proj.completedSteps || {};
  let html = "";

  // PREP: Pull from Rack Checklist
  if (proj.layout.pullList && proj.layout.pullList.length) {
    html += `<div class="stage-card"><div class="stage-header pull"><span>Prep — Pull Stock from Rack (${proj.layout.pullList.length} items)</span><span>Gather before turning on machines</span></div><div class="batch-group">`;
    proj.layout.pullList.forEach(item => {
      const done = !!completed[item.id];
      html += `
        <label class="cut-row ${done ? 'done' : ''}">
          ${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${item.id}', this.checked)" />`}
          <span>
            <strong>${esc(item.stockId)}</strong> — ${esc(item.species)} ${esc(item.grade)} (${esc(item.dims)})
            <span class="badge blue" style="margin-left:4px;">Rack: ${esc(item.location)}</span>
          </span>
        </label>
      `;
    });
    html += `</div></div>`;
  }

  // STAGE 0: Milling
  if (proj.layout.millingSteps && proj.layout.millingSteps.length) {
    const planerGroups = {}, otherMilling = [];
    proj.layout.millingSteps.forEach(m => {
      if (m.stage === "planer") {
        const key = formatFraction(m.targetThickness);
        if (!planerGroups[key]) planerGroups[key] = [];
        planerGroups[key].push(m);
      } else otherMilling.push(m);
    });

    html += `<div class="stage-card"><div class="stage-header milling"><span>Stage 0 — Milling &amp; Stock Prep (Jointer / Whole-Board Planer)</span><span>${proj.layout.millingSteps.length} steps</span></div>`;
    if (otherMilling.length) {
      html += `<div class="batch-group"><div class="batch-title">Edge Jointing &amp; Long-Board Prep</div>`;
      otherMilling.forEach(m => {
        const done = !!completed[m.id];
        html += `<label class="cut-row ${done ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${m.id}', this.checked)" />`}<span><strong>${esc(m.tool)}:</strong> ${esc(m.desc)}</span></label>`;
      });
      html += `</div>`;
    }
    Object.entries(planerGroups).forEach(([thickLbl, items]) => {
      html += `<div class="batch-group"><div class="batch-title">Planer Batch — Mill Full Boards Together to: <span class="badge blue">${thickLbl}</span></div>`;
      items.forEach(m => {
        const done = !!completed[m.id];
        html += `<label class="cut-row ${done ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${m.id}', this.checked)" />`}<span>${esc(m.desc)}</span></label>`;
      });
      html += `</div>`;
    });
    html += `</div>`;
  }

  // Helper: Build a Saw Stage grouped by BLADE first, then FENCE/STOP SETTING
  const buildSawStageByBucket = (bucket, sawColorKey, title, cssCls, settingLabel) => {
    const sawCuts = (proj.layout.cuts || []).filter(cut => cut.stageBucket === bucket);
    if (!sawCuts.length) return "";

    const bladeMap = new Map();
    sawCuts.forEach(cut => {
      const bKey = cut.bladeId || "std";
      if (!bladeMap.has(bKey)) bladeMap.set(bKey, { bladeName: cut.bladeName || "Standard Blade", kerf: cut.kerf, items: [] });
      bladeMap.get(bKey).items.push(cut);
    });

    const bladeGroups = [...bladeMap.values()];
    let sHtml = `<div class="stage-card"><div class="stage-header ${cssCls}"><span>${esc(title)}</span><span>${bladeGroups.length} blade${bladeGroups.length > 1 ? 's' : ''} • ${sawCuts.length} cut${sawCuts.length > 1 ? 's' : ''}</span></div>`;

    bladeGroups.forEach((bGrp, bIdx) => {
      sHtml += `
        <div class="blade-swap-banner">
          <span>${bIdx === 0 ? '🔧 Mount Blade:' : '🔧 BLADE CHANGE — Swap To:'}</span>
          <span class="badge amber">${esc(bGrp.bladeName)} (${formatFraction(bGrp.kerf, 32)} kerf)</span>
          <span class="muted-sm">(${bGrp.items.length} cut${bGrp.items.length > 1 ? 's' : ''})</span>
        </div>
      `;

      const settingMap = new Map();
      bGrp.items.forEach(cut => {
        const k = formatFraction(cut.setting);
        if (!settingMap.has(k)) settingMap.set(k, { settingVal: cut.setting, label: k, items: [] });
        settingMap.get(k).items.push(cut);
      });
      const sortedSettings = [...settingMap.values()].sort((a, b) => b.settingVal - a.settingVal);

      sortedSettings.forEach((grp, idx) => {
        sHtml += `<div class="batch-group"><div class="batch-title">Setup ${idx + 1}: ${settingLabel} <span class="badge amber">${grp.label}</span> <span class="muted-sm">(${grp.items.length} cut${grp.items.length > 1 ? 's' : ''})</span></div>`;
        grp.items.forEach(cut => {
          const done = !!completed[cut.id];
          const tapePrompt = (cut.finishesParts || []).map(fp => `Label Piece (back/end grain): <span class="designator-tag">${esc(fp.designator)}</span>`).join(" ");
          const safetyHtml = (cut.safetyNotes || []).map(sn => `<div class="safety-note">⚠ ${esc(sn)}</div>`).join("");
          sHtml += `
            <label class="cut-row ${done ? 'done' : ''}">
              ${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${cut.id}', this.checked)" />`}
              <span class="cut-num" style="background:var(--${sawColorKey}-color);">#${cut.num}</span>
              <span>
                <strong>${esc(cut.boardId)}</strong>${cut.stripName ? ` (${esc(cut.stripName)})` : ""} — ${esc(cut.desc)}
                ${cut.overridden || cut.bladeOverridden ? '<span class="badge purple">Manual Override</span>' : ""}
                ${safetyHtml}
                ${tapePrompt ? `<div style="margin-top:3px;font-size:12px;">${tapePrompt}</div>` : ""}
              </span>
            </label>
          `;
        });
        sHtml += `</div>`;
      });
    });

    sHtml += `</div>`;
    return sHtml;
  };

  // Properly ordered shop stages: All RIPS before CROSSCUTS!
  html += buildSawStageByBucket("track_rip", "track", `Stage 1 — ${state.shop.trackSaw.name || "Track Saw"} (Sheet Breakdown Rips)`, "track", "Measure & Clamp Rail At");
  html += buildSawStageByBucket("band", "band", `Stage 2 — ${state.shop.bandSaw.name || "Bandsaw"} (Thick Stock & Thin Rips)`, "band", "Set Bandsaw Fence To");
  html += buildSawStageByBucket("table", "table", `Stage 3 — ${state.shop.tableSaw.name || "Table Saw"} (Batched Rips — Widest to Narrowest)`, "table", "Set Table Saw Fence To");
  html += buildSawStageByBucket("miter", "miter", `Stage 4A — ${state.shop.miterSaw.name || "Miter Saw"} (Batched Crosscuts — Stop Block)`, "miter", "Set Stop Block To");
  html += buildSawStageByBucket("track_crosscut", "track", `Stage 4B — ${state.shop.trackSaw.name || "Track Saw"} (Wide Crosscuts > Miter Saw Limit)`, "track", "Measure & Clamp Rail Square At");
  html += buildSawStageByBucket("post_cc_rip", "table", `Stage 4C — ${state.shop.tableSaw.name || "Table Saw"} (Post-Crosscut Sub-Blank Rips)`, "table", "Set Table Saw Fence To");

  if (proj.layout.panelGlueUps && proj.layout.panelGlueUps.length) {
    html += `<div class="stage-card"><div class="stage-header joinery"><span>Stage 5 — Multi-Board Panel Glue-Ups &amp; Final Track-Saw Trim</span></div><div class="batch-group">`;
    proj.layout.panelGlueUps.forEach(pnl => {
      const id1 = `pnl_glue_${pnl.id}`, done1 = !!completed[id1];
      if (pnl.needsSubPanels) {
        html += `<label class="cut-row ${done1 ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done1 ? 'checked' : ''} onchange="toggleCutDone('${id1}', this.checked)" />`}<span><span class="designator-tag">${esc(pnl.designator)}</span> <strong>${esc(pnl.description)} (Sub-Panel Stage A):</strong> Glue into ${pnl.subPanels.length} sub-panels (${pnl.subPanels.map(sp => sp.strips.join("+")).join(" and ")}) so each stays ≤ ${formatFraction(state.shop.planer.maxWidth)}, cure, then plane both to ${formatFraction(pnl.thickness)}.</span></label>`;
        const id2 = `pnl_final_${pnl.id}`, done2 = !!completed[id2];
        html += `<label class="cut-row ${done2 ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done2 ? 'checked' : ''} onchange="toggleCutDone('${id2}', this.checked)" />`}<span><span class="designator-tag">${esc(pnl.designator)}</span> <strong>Final Seam Glue-Up &amp; Trim:</strong> Glue sub-panels together, cure, then trim final slab to <strong>${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}</strong> on ${esc(state.shop.trackSaw.name || "Track Saw")}.</span></label>`;
      } else {
        html += `<label class="cut-row ${done1 ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done1 ? 'checked' : ''} onchange="toggleCutDone('${id1}', this.checked)" />`}<span><span class="designator-tag">${esc(pnl.designator)}</span> <strong>${esc(pnl.description)}:</strong> Glue ${pnl.strips.length} staves (${pnl.strips.map(s => s.stripDesig).join(", ")}) at ${formatFraction(pnl.thickness)} thick, cure, then trim final panel to <strong>${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}</strong> on ${esc(state.shop.trackSaw.name || "Track Saw")}.</span></label>`;
      }
    });
    html += `</div></div>`;
  }

  if (proj.layout.compositeSteps && proj.layout.compositeSteps.length) {
    const beforeLamTrim = proj.layout.compositeSteps.filter(s => s.stage === "edge_trim" && s.sequence === "before_laminate");
    const surfaces = proj.layout.compositeSteps.filter(s => s.stage === "surface");
    const afterLamTrim = proj.layout.compositeSteps.filter(s => (s.stage === "edge_trim" && s.sequence !== "before_laminate") || s.stage === "banding");

    html += `<div class="stage-card"><div class="stage-header hand"><span>Stage 6 — Solid Edge Trim Hand Flush-Cuts &amp; Laminate / Veneer Finishing</span></div>`;
    if (beforeLamTrim.length) {
      html += `<div class="batch-group"><div class="batch-title">6A. Glue Solid Edge Trim &amp; Hand Flush-Cut (Before Laminate)</div>`;
      beforeLamTrim.forEach(cs => {
        const done = !!completed[cs.id];
        html += `<label class="cut-row ${done ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${cs.id}', this.checked)" />`}<span><span class="designator-tag">${esc(cs.parentDesignator)}</span> <strong>${esc(cs.description)}:</strong> Glue proud ${formatFraction(cs.trimThick)} solid trim to <strong>${cs.edges.join(", ")}</strong> edge(s). After glue cures, flush-cut ends &amp; faces clean with <strong>${esc(cs.tool)}</strong>.</span></label>`;
      });
      html += `</div>`;
    }
    if (surfaces.length) {
      html += `<div class="batch-group"><div class="batch-title">6B. Adhere Laminate / Veneer &amp; Flush-Trim Router Pass</div>`;
      surfaces.forEach(cs => {
        const done = !!completed[cs.id];
        html += `<label class="cut-row ${done ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${cs.id}', this.checked)" />`}<span><span class="designator-tag">${esc(cs.parentDesignator)}</span> <strong>${esc(cs.description)}:</strong> Adhere oversized ${esc(cs.materialKey.replace("|", " "))} (+${formatFraction(cs.overhangPerSide)}/side) to <strong>${cs.faces.join(" & ")}</strong> face(s). Flush-trim cleanly using <strong>${esc(cs.tool)}</strong>.</span></label>`;
      });
      html += `</div>`;
    }
    if (afterLamTrim.length) {
      html += `<div class="batch-group"><div class="batch-title">6C. Post-Laminate Solid Trim &amp; Edge Banding Application</div>`;
      afterLamTrim.forEach(cs => {
        const done = !!completed[cs.id];
        const msg = cs.stage === "banding"
          ? `Apply ${esc(cs.materialKey.replace("|", " "))} (~${formatLinearLength(cs.totalIn)}) to <strong>${cs.edges.join(", ")}</strong> edge(s) and trim flush with ${esc(cs.tool)}.`
          : `Glue proud solid trim to <strong>${cs.edges.join(", ")}</strong> edge(s), cure, then hand flush-cut with <strong>${esc(cs.tool)}</strong>.`;
        html += `<label class="cut-row ${done ? 'done' : ''}">${printMode ? '☐ ' : `<input type="checkbox" ${done ? 'checked' : ''} onchange="toggleCutDone('${cs.id}', this.checked)" />`}<span><span class="designator-tag">${esc(cs.parentDesignator)}</span> <strong>${esc(cs.description)}:</strong> ${msg}</span></label>`;
      });
      html += `</div>`;
    }
    html += `</div>`;
  }

  return html;
}

function toggleCutDone(id, checked) {
  const proj = getActiveProject();
  if (!proj) return;
  proj.completedSteps = proj.completedSteps || {};
  if (checked) proj.completedSteps[id] = true;
  else delete proj.completedSteps[id];
  saveState();
  renderBatchedCutList();
  if (typeof renderFinishedPartsTracker === "function") renderFinishedPartsTracker();
  if (typeof updateProjectProgressBar === "function") updateProjectProgressBar();
}

function resetCompletedCuts() {
  const proj = getActiveProject();
  if (!proj) return;
  if (!confirm("Uncheck all completed steps for this project?")) return;
  proj.completedSteps = {};
  saveState();
  renderBatchedCutList();
  renderDiagrams();
  if (typeof renderFinishedPartsTracker === "function") renderFinishedPartsTracker();
  if (typeof updateProjectProgressBar === "function") updateProjectProgressBar();
}
