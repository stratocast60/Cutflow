/* =========================================================================
   CutFlow v2.2 — js/app.js
   Gated 4-Step Project Workflow + Separated Background Setup Navigation,
   Built-In Wood & Material Catalog (4/4-8/4 Pills & $/BF Pricing),
   Multi-Blade Rack Editor in My Shop, Projects Modal (Import/Export/Share),
   Finished Parts Tracker, Live Visual Stock Modal Preview & Print Builder
   ========================================================================= */

let modalKeepAways = [];
let activeBoughtShopItem = null;
let lastWorkflowTab = "tab-project";
let currentActiveView = "tab-project";
let activeLocationFilter = "all";
let stockModalDrawMode = false;
let stockModalContext = null; // null | { mode: "bought", shopItem } | { mode: "layout_edit" } | { mode: "offcut_edit", boardUid, offcutId }

// =========================================================================
// 1. SEPARATED BACKGROUND VIEWS & GATED 4-STEP WORKFLOW NAVIGATION
// =========================================================================
function setVisiblePanel(tabId) {
  currentActiveView = tabId;
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
  const target = document.getElementById(tabId);
  if (target) target.classList.add("active");

  document.querySelectorAll(".wf-step").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
  document.querySelectorAll(".bg-nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
}

function openBackgroundView(bgTabId) {
  if (["tab-project", "tab-diagrams", "tab-cutlist", "tab-production", "tab-finished"].includes(currentActiveView)) {
    lastWorkflowTab = currentActiveView;
  }
  setVisiblePanel(bgTabId);
  if (bgTabId === "tab-inventory") renderInventory();
  if (bgTabId === "tab-shop") renderShopTab();
}

function returnToWorkflow() {
  switchWorkflowStep(lastWorkflowTab || "tab-project");
}

function isStepUnlocked(proj, tabId) {
  if (tabId === "tab-project") return true;
  if (!proj || !proj.workflow) return false;
  if (tabId === "tab-diagrams") return !!proj.workflow.layoutGenerated && !!(proj.layout && proj.layout.boards && proj.layout.boards.length);
  if (tabId === "tab-cutlist") return !!proj.workflow.layoutAccepted && isStepUnlocked(proj, "tab-diagrams");
  if (tabId === "tab-production") return !!proj.workflow.cutListFinalized && isStepUnlocked(proj, "tab-cutlist");
  if (tabId === "tab-finished") {
    if (proj.status === "Completed") return true;
    const anyCompleted = Object.values(proj.completedSteps || {}).some(Boolean);
    return anyCompleted || isStepUnlocked(proj, "tab-production");
  }
  return false;
}

function switchWorkflowStep(tabId, bypassGateForTour = false) {
  const proj = getActiveProject();
  if (!bypassGateForTour && !isStepUnlocked(proj, tabId)) {
    if (tabId === "tab-diagrams") {
      alert("Step 2 (Cut Layout) is locked until you add parts in Project Planner and click 'Optimize & Open Cut Layout →'.");
    } else if (tabId === "tab-cutlist") {
      alert("Step 3 (Cut List) is locked until you review and click 'Accept Cut Layout & Generate Cut List →' in Step 2.");
    } else if (tabId === "tab-production") {
      alert("Step 4 (Production Mode) is locked until you review your Cut List and click 'Finalize & Push to Production →' in Step 3.");
    } else if (tabId === "tab-finished") {
      alert("Step 5 (Finished Goods) unlocks once you finalize your Cut List or complete your first cut in Production Mode.");
    }
    return;
  }

  lastWorkflowTab = tabId;
  setVisiblePanel(tabId);
  if (tabId === "tab-diagrams" && typeof renderDiagrams === "function") renderDiagrams();
  if (tabId === "tab-cutlist" && typeof renderBatchedCutList === "function") renderBatchedCutList();
  if (tabId === "tab-production" && typeof renderProductionTab === "function") renderProductionTab();
  if (tabId === "tab-finished" && typeof renderFinishedGoodsTab === "function") renderFinishedGoodsTab();
}

function updateWorkflowBarUI() {
  const proj = getActiveProject();
  const wf = proj.workflow || { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false };

  const layoutUnlocked = isStepUnlocked(proj, "tab-diagrams");
  const cutlistUnlocked = isStepUnlocked(proj, "tab-cutlist");
  const prodUnlocked = isStepUnlocked(proj, "tab-production");

  const setBtnState = (tabId, unlocked, completed, lockId, badgeId, badgeVal) => {
    const btn = document.querySelector(`.wf-step[data-tab="${tabId}"]`);
    const lockEl = document.getElementById(lockId);
    const badgeEl = document.getElementById(badgeId);
    if (btn) {
      btn.classList.toggle("locked", !unlocked);
      btn.classList.toggle("completed", !!completed);
    }
    if (lockEl) lockEl.style.display = unlocked ? "none" : "inline";
    if (badgeEl) {
      badgeEl.style.display = unlocked ? "inline-flex" : "none";
      if (badgeVal !== undefined) badgeEl.textContent = badgeVal;
    }
  };

  const step1Btn = document.querySelector('.wf-step[data-tab="tab-project"]');
  if (step1Btn) step1Btn.classList.toggle("completed", layoutUnlocked);

  setBtnState("tab-diagrams", layoutUnlocked, wf.layoutAccepted, "lockIconLayout", "badgeBoards", proj.layout?.boards?.length || 0);
  setBtnState("tab-cutlist", cutlistUnlocked, wf.cutListFinalized, "lockIconCutlist", "badgeCuts", proj.layout?.cuts?.length || 0);
  setBtnState("tab-production", prodUnlocked, proj.status === "Completed", "lockIconProd", "badgeProdStatus");
  const finUnlocked = isStepUnlocked(proj, "tab-finished");
  const finCutCount = collectFinishedPartsStatus(proj).filter(x => x.isCut).length;
  setBtnState("tab-finished", finUnlocked, proj.status === "Completed", "lockIconFinished", "badgeFinished", finCutCount);
}

// =========================================================================
// 2. GLOBAL RENDER
// =========================================================================
function renderAll() {
  const proj = getActiveProject();
  if (typeof syncUnitAndStepControls === "function") syncUnitAndStepControls();
  updateTestModeUI();
  renderProjectSwitcher();
  updateWorkflowBarUI();

  const welcomeCard = document.getElementById("emptyWelcomeCard");
  if (welcomeCard) {
    const isFreshEmpty = !window.isTestMode && (proj.parts || []).length === 0;
    welcomeCard.style.display = isFreshEmpty ? "block" : "none";

    const enabledToolsCount = ["tableSaw", "trackSaw", "miterSaw", "bandSaw", "planer", "jointer", "handTools"]
      .filter(k => state.shop[k] && state.shop[k].enabled).length;
    const shopBadge = document.getElementById("welcomeShopStatus");
    if (shopBadge) {
      shopBadge.textContent = enabledToolsCount > 0 ? `✓ ${enabledToolsCount} Enabled` : "Not Set";
      shopBadge.className = enabledToolsCount > 0 ? "badge green" : "badge";
    }

    const activeItems = state.inventory.filter(b => b.status !== "Used").length;
    const locCount = (state.locations || []).length;
    const stockBadge = document.getElementById("welcomeStockStatus");
    if (stockBadge) {
      if (activeItems > 0) {
        stockBadge.textContent = `✓ ${activeItems} Stock • ${locCount} Loc`;
        stockBadge.className = "badge green";
      } else if (locCount > 0) {
        stockBadge.textContent = `${locCount} Loc • 0 Stock`;
        stockBadge.className = "badge blue";
      } else {
        stockBadge.textContent = "0 Items";
        stockBadge.className = "badge";
      }
    }
  }

  const nameInp = document.getElementById("projectNameInput");
  if (nameInp) nameInp.value = proj.name || "";
  const srcSel = document.getElementById("sourcingMode");
  if (srcSel) srcSel.value = proj.sourcingMode || "all";
  const specBox = document.getElementById("specificStockSelector");
  if (specBox) specBox.style.display = proj.sourcingMode === "specific" ? "block" : "none";

  const minW = document.getElementById("keeperMinW");
  const minL = document.getElementById("keeperMinL");
  if (minW) minW.value = formatFractionPlain(proj.keeperMinW || 6);
  if (minL) minL.value = formatFractionPlain(proj.keeperMinL || 12);

  const millOv = document.getElementById("millingOversizeEnabled");
  if (millOv) millOv.checked = !!proj.millingOversizeEnabled;
  const offFirst = document.getElementById("useOffcutsFirst");
  if (offFirst) offFirst.checked = !!proj.useOffcutsFirst;
  const trkMargin = document.getElementById("trackRoughMargin");
  if (trkMargin) trkMargin.checked = !!proj.trackRoughMargin;

  const setDefaultDim = (id, inchesVal) => {
    const el = document.getElementById(id);
    if (el && !el.dataset.userEdited) el.value = formatFractionPlain(inchesVal);
  };
  setDefaultDim("partPlannedThick", 0.75);
  setDefaultDim("panelRoughLenExtra", 2.0);
  setDefaultDim("panelTrimWidthExtra", 0.5);
  setDefaultDim("edgeTrimThick", 0.5);
  setDefaultDim("edgeTrimProudThick", 0.0625);
  setDefaultDim("edgeTrimExtraLen", 0.5);
  setDefaultDim("surfaceOverhangPerSide", 0.5);

  const locked = !!(proj.production && proj.production.snapshotLocked);
  const lockBadge = document.getElementById("snapshotLockBadge");
  const unlockBtn = document.getElementById("unlockSnapshotBtn");
  const runBtn = document.getElementById("runOptimizerBtn");
  if (lockBadge) lockBadge.style.display = locked ? "inline-flex" : "none";
  if (unlockBtn) unlockBtn.style.display = locked ? "inline-flex" : "none";
  if (runBtn) runBtn.disabled = locked;

  updateReserveStockButton();

  const desigInp = document.getElementById("partDesig");
  if (desigInp && !desigInp.value.trim()) desigInp.value = getNextDesignator();

  populatePlannedCatalogSelect();
  renderShopTab();
  renderInventory();
  renderPartsTable();
  renderFinishedPartsTracker();
  renderShoppingListAndCost();
  updateProjectProgressBar();

  if (proj.layout) {
    if (typeof renderDiagrams === "function") renderDiagrams();
    if (typeof renderBatchedCutList === "function") renderBatchedCutList();
  }
  if (typeof renderProductionTab === "function") renderProductionTab();
}

// =========================================================================
// 3. CLEAR PROJECT WITH SAVE PROMPT MODAL
// =========================================================================
function openClearProjectModal() {
  const proj = getActiveProject();
  const partCnt = (proj.parts || []).reduce((a, p) => a + (p.qty || 1), 0);
  document.getElementById("clearProjectDesc").innerHTML = `
    <strong>Current Project:</strong> ${esc(proj.name)} (${partCnt} part${partCnt === 1 ? "" : "s"}).<br/>
    <span class="muted-sm">Would you like to save or keep this project before clearing your workspace?</span>
  `;
  document.getElementById("clearProjectModal").classList.add("open");
}

function closeClearProjectModal() { document.getElementById("clearProjectModal").classList.remove("open"); }

function clearProjectAction(mode) {
  const proj = getActiveProject();
  if (mode === "export_clear") { exportProjectOnly(); wipeProjectContents(proj); }
  else if (mode === "keep_new") {
    const fresh = createEmptyProject(`New Project ${state.projects.length + 1}`);
    state.projects.unshift(fresh);
    state.activeProjectId = fresh.id;
    if (typeof releaseWakeLock === "function") releaseWakeLock();
    if (typeof clearUndoHistory === "function") clearUndoHistory();
    saveState();
    switchWorkflowStep("tab-project");
    renderAll();
  } else if (mode === "discard_clear") { wipeProjectContents(proj); }
  closeClearProjectModal();
}

function wipeProjectContents(proj) {
  state.inventory.forEach(b => {
    if (b.reservedForProjectId === proj.id) {
      b.reservedForProjectId = null;
      if (b.status === "Reserved") b.status = "Available";
    }
  });
  proj.parts = [];
  proj.layout = null;
  proj.sawOverrides = {};
  proj.bladeOverrides = {};
  proj.completedSteps = {};
  proj.remakeLog = [];
  proj.status = "Planning";
  proj.completedAt = null;
  proj.workflow = { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false };
  proj.production = { active: false, paused: false, snapshotLocked: false, currentIndex: 0, steps: [], deferredSteps: [], deferredItems: [], salvagedBoards: [] };
  if (typeof releaseWakeLock === "function") releaseWakeLock();
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  saveState();
  switchWorkflowStep("tab-project");
  renderAll();
}

// =========================================================================
// 4. FINISHED PARTS TRACKER (LIVE STATUS + POST-CUT REMAKE / SALVAGE)
// =========================================================================
function collectFinishedPartsStatus(proj) {
  if (!proj || !proj.layout) return [];
  const completed = proj.completedSteps || {};
  const list = [], seen = new Set();

  (proj.layout.boards || []).forEach(b => {
    b.placements.forEach(p => {
      if (p.role === "edge_trim" || p.role === "surface" || p.role === "panel_strip") return;
      if (seen.has(p.designator)) return;
      seen.add(p.designator);

      const partCuts = (b.boardCuts || []).filter(c => c.parts.includes(p.designator));
      const isCut = partCuts.length > 0 ? partCuts.every(c => completed[c.id]) : false;

      const linkedComp = (proj.layout.compositeSteps || []).filter(cs => cs.parentDesignator === p.designator);
      const trimStep = linkedComp.find(cs => cs.stage === "edge_trim" || cs.stage === "banding");
      const surfStep = linkedComp.find(cs => cs.stage === "surface");
      const trimDone = trimStep ? !!completed[trimStep.id] : true;
      const surfDone = surfStep ? !!completed[surfStep.id] : true;

      let stageText = "Pending Cut", statusBadge = "";
      if (isCut && trimDone && surfDone) { stageText = "Ready for Assembly ✓"; statusBadge = "green"; }
      else if (isCut) {
        if (trimStep && !trimDone) stageText = "Cut — Needs Edge Trim";
        else if (surfStep && !surfDone) stageText = "Cut — Needs Laminate/Veneer";
        else stageText = "Cut Complete";
        statusBadge = "blue";
      }

      const remakeCount = (proj.remakeLog || []).filter(r => r.designator === p.designator).length;
      list.push({
        designator: p.designator, description: p.description, stockId: b.stockId,
        material: `${b.species} ${b.grade}`, length: p.w, width: p.h, thickness: b.targetThickness,
        isCut, hasTrim: !!trimStep, trimDone, hasSurface: !!surfStep, surfDone, stageText, statusBadge, remakeCount
      });
    });
  });

  (proj.layout.panelGlueUps || []).forEach(pnl => {
    const idFinal = pnl.needsSubPanels ? `pnl_final_${pnl.id}` : `pnl_glue_${pnl.id}`;
    const isGlued = !!completed[idFinal];
    const staveCuts = (proj.layout.cuts || []).filter(c => c.parts.some(d => d.startsWith(`${pnl.designator}-S`)));
    const stavesCut = staveCuts.length > 0 && staveCuts.every(c => completed[c.id]);
    list.push({
      designator: pnl.designator, description: `${pnl.description} (Glued Panel)`,
      stockId: [...new Set(pnl.strips.map(s => s.boardId).filter(Boolean))].join(", ") || "Multi-Board",
      material: pnl.materialKey.replace("|", " "), length: pnl.finalLength, width: pnl.finalWidth, thickness: pnl.thickness,
      isCut: isGlued || stavesCut, hasTrim: false, trimDone: true, hasSurface: false, surfDone: true,
      stageText: isGlued ? "Panel Glued & Trimmed ✓" : stavesCut ? "Staves Cut — Ready to Glue" : "Pending Staves",
      statusBadge: isGlued ? "green" : stavesCut ? "blue" : "",
      remakeCount: (proj.remakeLog || []).filter(r => r.designator === pnl.designator).length
    });
  });

  return list;
}

function renderFinishedPartsTracker() {
  renderFinishedGoodsTab();
}

function renderFinishedGoodsTab() {
  const proj = getActiveProject();
  const listEl = document.getElementById("finishedGoodsList");
  const statsEl = document.getElementById("finishedGoodsStats");
  const offCard = document.getElementById("finishedOffcutsCard");
  const offList = document.getElementById("finishedOffcutsList");
  if (!listEl) return;

  const all = collectFinishedPartsStatus(proj);
  const cutCount = all.filter(x => x.isCut).length;
  const readyCount = all.filter(x => x.statusBadge === "green").length;
  const remadeCount = all.filter(x => x.remakeCount > 0).length;
  const totalKeepers = (proj.layout?.boards || []).reduce((s, b) => s + (b.keeperOffcuts || []).length, 0);

  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-box"><div class="val">${cutCount} / ${all.length}</div><div class="lbl">Pieces Cut</div></div>
      <div class="stat-box"><div class="val" style="color:var(--success);">${readyCount}</div><div class="lbl">Ready for Assembly</div></div>
      <div class="stat-box"><div class="val" style="color:var(--band-color);">${remadeCount}</div><div class="lbl">Remade Pieces</div></div>
      <div class="stat-box"><div class="val" style="color:var(--primary);">${totalKeepers}</div><div class="lbl">Keeper Offcuts</div></div>
    `;
  }

  const filter = document.getElementById("finishedFilterSelect")?.value || "all";
  const filtered = all.filter(fp => {
    if (filter === "ready") return fp.statusBadge === "green";
    if (filter === "pending") return fp.statusBadge !== "green";
    if (filter === "remade") return fp.remakeCount > 0;
    return true;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="muted-sm" style="padding:14px 0;">No pieces match this filter yet. Complete cuts in Production Mode to populate Finished Goods.</div>`;
  } else {
    listEl.innerHTML = filtered.map(fp => {
      const compBadges = [];
      if (fp.hasTrim) compBadges.push(`<span class="badge ${fp.trimDone ? 'green' : 'amber'}">Trim: ${fp.trimDone ? '✓' : 'Pending'}</span>`);
      if (fp.hasSurface) compBadges.push(`<span class="badge ${fp.surfDone ? 'green' : 'teal'}">Surface: ${fp.surfDone ? '✓' : 'Pending'}</span>`);
      if (fp.remakeCount > 0) compBadges.push(`<span class="badge purple">Remade ×${fp.remakeCount}</span>`);

      return `
        <div class="finished-part-row">
          <div>
            <span class="designator-tag">${esc(fp.designator)}</span>
            <strong>${esc(fp.description)}</strong>
            <span class="muted-sm">— ${formatFraction(fp.length)} × ${formatFraction(fp.width)} × ${formatFraction(fp.thickness)} (${esc(fp.material)} • ${esc(fp.stockId)})</span>
            <div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:5px;">
              <span class="badge ${fp.statusBadge}">${esc(fp.stageText)}</span>
              ${compBadges.join("")}
            </div>
          </div>
          <button class="btn btn-sm ${fp.isCut ? 'btn-warn' : ''}" onclick="openRemakeModal('${esc(fp.designator)}')">↺ Send Back to Workflow</button>
        </div>
      `;
    }).join("");
  }

  // Render Keeper Offcuts review card with optional Edit Offcut Info buttons (#16)
  if (offCard && offList) {
    const offcuts = [];
    (proj.layout?.boards || []).forEach(b => {
      (b.keeperOffcuts || []).forEach(ko => offcuts.push({ board: b, ko }));
    });
    if (!offcuts.length) {
      offCard.style.display = "none";
    } else {
      offCard.style.display = "block";
      offList.innerHTML = offcuts.map(({ board, ko }) => `
        <div class="finished-part-row">
          <div>
            <span class="designator-tag">${esc(ko.offcutId)}</span>
            <strong>${esc(board.species)} ${esc(board.grade)}</strong>
            <span class="muted-sm">— ${formatFraction(ko.thickness || board.targetThickness)} × ${formatFraction(ko.h)} × ${formatFraction(ko.w)}</span>
            <span class="badge blue" style="margin-left:4px;">Rack: ${esc(ko.location || "Offcut Bin")}</span>
            ${ko.notes ? `<div class="muted-sm">${esc(ko.notes)}</div>` : ""}
          </div>
          <button class="btn btn-sm" onclick="openEditOffcutModal('${board.instanceUid}','${esc(ko.offcutId)}',${ko.w},${ko.h})">✎ Edit Offcut Info</button>
        </div>
      `).join("");
    }
  }
}

// =========================================================================
// 5. MULTI-PROJECT MANAGER (IMPORT, EXPORT, SHARE & COMPLETED BUILDS)
// =========================================================================
function getProjectProgressStats(proj) {
  if (!proj || !proj.layout) return { done: 0, total: 0, pct: 0 };
  const steps = (proj.production && proj.production.steps && proj.production.steps.length)
    ? proj.production.steps
    : [
        ...(proj.layout.millingSteps || []),
        ...(proj.layout.cuts || []),
        ...(proj.layout.panelGlueUps || []).map(p => ({ id: `pnl_glue_${p.id}` })),
        ...(proj.layout.compositeSteps || [])
      ];
  const total = steps.length, completed = proj.completedSteps || {};
  const done = steps.filter(s => completed[s.id]).length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

function updateProjectProgressBar() {
  const proj = getActiveProject();
  const { done, total, pct } = getProjectProgressStats(proj);
  const fill = document.getElementById("projectProgressFill");
  const txt = document.getElementById("projectProgressText");
  const badge = document.getElementById("projectStatusBadge");

  if (fill) fill.style.width = `${pct}%`;
  if (txt) txt.textContent = `${pct}% complete (${done} / ${total} steps)`;

  if (badge) {
    let status = proj.status || "Planning", cls = "blue";
    if (proj.production?.paused && done >= total && ((proj.production.deferredItems || []).length > 0 || (proj.layout?.unplaced || []).length > 0)) {
      status = "Waiting on Stock"; cls = "amber";
    } else if (status === "Completed" || (total > 0 && done >= total && !(proj.layout?.unplaced || []).length)) {
      status = "Completed"; cls = "green";
    } else if (done > 0 || proj.production?.active || proj.production?.paused) {
      status = proj.production?.paused ? "Paused" : "In Progress"; cls = "purple";
    }
    badge.textContent = status;
    badge.className = `badge ${cls}`;
  }
}

function renderProjectSwitcher() {
  const sel = document.getElementById("projectSwitcher");
  if (!sel) return;
  sel.innerHTML = state.projects.map(p => {
    const st = getProjectProgressStats(p);
    const pctStr = p.status === "Completed" ? " ✓" : st.total > 0 ? ` (${st.pct}%)` : "";
    return `<option value="${esc(p.id)}" ${p.id === state.activeProjectId ? "selected" : ""}>${esc(p.name)}${pctStr}</option>`;
  }).join("");
}

function switchActiveProject(projectId) {
  if (!projectId || projectId === state.activeProjectId) return;
  if (typeof releaseWakeLock === "function") releaseWakeLock();
  state.activeProjectId = projectId;
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  saveState();
  switchWorkflowStep("tab-project");
  renderAll();
}

function openProjectsModal() {
  renderProjectsManagerList();
  document.getElementById("projectsModal").classList.add("open");
}
function closeProjectsModal() { document.getElementById("projectsModal").classList.remove("open"); }

function renderProjectsManagerList() {
  const activeEl = document.getElementById("projectsManagerList");
  const compEl = document.getElementById("projectsCompletedList");
  if (!activeEl) return;

  const activeProjs = state.projects.filter(p => p.status !== "Completed");
  const completedProjs = state.projects.filter(p => p.status === "Completed");

  const renderCard = (p) => {
    const { done, total, pct } = getProjectProgressStats(p);
    const isActive = p.id === state.activeProjectId;
    const reservedCount = state.inventory.filter(b => b.reservedForProjectId === p.id && b.status !== "Used").length;
    const cs = p.layout?.costSummary;
    const remakes = (p.remakeLog || []).length;

    return `
      <div class="sub-panel" style="margin-bottom:10px;border-left:4px solid ${isActive ? 'var(--primary)' : p.status === 'Completed' ? 'var(--success)' : 'var(--border-strong)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
          <div>
            <strong style="font-size:15px;">${esc(p.name)}</strong>
            ${isActive ? '<span class="badge blue">Active</span>' : ''}
            ${p.status === "Completed" ? '<span class="badge green">Completed ✓</span>' : ''}
            <span class="badge">${(p.parts || []).reduce((a, x) => a + (x.qty || 1), 0)} parts</span>
            ${cs ? `<span class="badge">${cs.totalBF.toFixed(1)} BF • $${cs.totalCost.toFixed(0)}</span>` : ""}
            ${remakes ? `<span class="badge purple">${remakes} remake${remakes > 1 ? "s" : ""}</span>` : ""}
            ${reservedCount ? `<span class="badge amber">${reservedCount} stock reserved</span>` : ''}
          </div>
          <div class="toolbar-row">
            ${!isActive ? `<button class="btn btn-primary btn-sm" onclick="switchActiveProject('${p.id}');closeProjectsModal()">Open</button>` : ''}
            <button class="btn btn-sm" onclick="exportProjectById('${p.id}')">Export</button>
            <button class="btn btn-sm" onclick="shareProjectById('${p.id}')">Share</button>
            <button class="btn btn-sm" onclick="duplicateProject('${p.id}')">Duplicate</button>
            ${state.projects.length > 1 ? `<button class="btn btn-ghost btn-sm" onclick="deleteProject('${p.id}')">Delete</button>` : ''}
          </div>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <span class="progress-text">${pct}% (${done}/${total})${p.completedAt ? ` • Finished ${new Date(p.completedAt).toLocaleDateString()}` : ""}</span>
        </div>
      </div>
    `;
  };

  activeEl.innerHTML = activeProjs.length
    ? activeProjs.map(renderCard).join("")
    : `<div class="muted-sm" style="padding:6px 0;">No active projects — create a new project above.</div>`;

  if (compEl) {
    compEl.innerHTML = completedProjs.length
      ? completedProjs.map(renderCard).join("")
      : `<div class="muted-sm" style="padding:6px 0;">Completed builds archive here with their final parts list, board feet, cost, and remake history.</div>`;
  }
}

function createNewProject() {
  const inp = document.getElementById("newProjectName");
  const name = (inp.value || "").trim() || `Project ${state.projects.length + 1}`;
  const proj = createEmptyProject(name);
  state.projects.unshift(proj);
  state.activeProjectId = proj.id;
  inp.value = "";
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  saveState();
  switchWorkflowStep("tab-project");
  renderAll();
  closeProjectsModal();
}

function duplicateProject(projId) {
  const src = state.projects.find(p => p.id === projId);
  if (!src) return;
  const copy = ensureProjectShape(JSON.parse(JSON.stringify(src)));
  copy.id = uid("proj");
  copy.name = `${src.name} (Copy)`;
  copy.status = "Planning";
  copy.completedAt = null;
  copy.createdAt = Date.now();
  copy.updatedAt = Date.now();
  copy.layout = null;
  copy.completedSteps = {};
  copy.remakeLog = [];
  copy.workflow = { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false };
  copy.production = { active: false, paused: false, snapshotLocked: false, currentIndex: 0, steps: [], deferredSteps: [], deferredItems: [], salvagedBoards: [] };
  state.projects.unshift(copy);
  state.activeProjectId = copy.id;
  saveState();
  renderAll();
  renderProjectsManagerList();
}

function deleteProject(projId) {
  if (state.projects.length <= 1) return;
  const target = state.projects.find(p => p.id === projId);
  if (!target || !confirm(`Delete project "${target.name}" and release any reserved stock?`)) return;
  state.inventory.forEach(b => {
    if (b.reservedForProjectId === projId) {
      b.reservedForProjectId = null;
      if (b.status === "Reserved") b.status = "Available";
    }
  });
  state.projects = state.projects.filter(p => p.id !== projId);
  if (state.activeProjectId === projId) state.activeProjectId = state.projects[0].id;
  saveState();
  renderAll();
  renderProjectsManagerList();
}

function updateReserveStockButton() {
  const proj = getActiveProject();
  const btn = document.getElementById("reserveStockBtn");
  if (!btn) return;
  const reservedHere = state.inventory.filter(b => b.reservedForProjectId === proj.id && b.status !== "Used").length;
  btn.textContent = reservedHere > 0 ? `Release Reserved Stock (${reservedHere})` : "Reserve Assigned Stock";
  btn.classList.toggle("btn-warn", reservedHere > 0);
}

function toggleReserveProjectStock() {
  const proj = getActiveProject();
  const reservedHere = state.inventory.filter(b => b.reservedForProjectId === proj.id && b.status !== "Used");
  if (reservedHere.length > 0) {
    reservedHere.forEach(b => { b.reservedForProjectId = null; if (b.status === "Reserved") b.status = "Available"; });
    saveState(); renderAll();
    alert(`Released ${reservedHere.length} reserved stock item(s) back to Available.`);
    return;
  }
  if (!proj.layout || !proj.layout.boards.length) {
    alert("Optimize the project first so CutFlow knows which stock items to reserve.");
    return;
  }
  const sourceIds = new Set(proj.layout.boards.map(b => b.sourceUid));
  let count = 0;
  state.inventory.forEach(b => {
    if (sourceIds.has(b.uid) && b.status !== "Used") {
      b.reservedForProjectId = proj.id;
      if (b.status === "Available") b.status = "Reserved";
      count++;
    }
  });
  saveState(); renderAll();
  alert(`Reserved ${count} stock item(s) exclusively for "${proj.name}".`);
}

// =========================================================================
// 6. PROJECT PLANNER FORM & CATALOG-POWERED PLANNED MATERIALS
// =========================================================================
function buildGroupedCatalogOptionsHTML(filterStockType = null, includeCustom = true) {
  const cat = getFullMaterialCatalog().filter(m => !filterStockType || m.stockType === filterStockType);
  const byGroup = new Map();
  cat.forEach(m => {
    const grp = m.category || "Other";
    if (!byGroup.has(grp)) byGroup.set(grp, []);
    byGroup.get(grp).push(m);
  });
  let html = "";
  byGroup.forEach((items, grpName) => {
    html += `<optgroup label="${esc(grpName)}">${items.map(m => `<option value="${esc(m.name)}" data-type="${esc(m.stockType)}">${esc(m.name)}</option>`).join("")}</optgroup>`;
  });
  if (includeCustom) {
    html += `<optgroup label="Custom"><option value="__custom__">+ Custom Material...</option></optgroup>`;
  }
  return html;
}

function populatePlannedCatalogSelect() {
  const sel = document.getElementById("partPlannedCatalog");
  if (!sel) return;
  const prev = sel.value;
  const solidAndSheet = getFullMaterialCatalog().filter(m => m.stockType === "solid" || m.stockType === "sheet");
  const byGroup = new Map();
  solidAndSheet.forEach(m => {
    if (!byGroup.has(m.category)) byGroup.set(m.category, []);
    byGroup.get(m.category).push(m);
  });
  let html = "";
  byGroup.forEach((items, grp) => {
    html += `<optgroup label="${esc(grp)}">${items.map(m => `<option value="${esc(m.name)}">${esc(m.name)}</option>`).join("")}</optgroup>`;
  });
  html += `<optgroup label="Custom"><option value="__custom__">+ Custom Material...</option></optgroup>`;
  sel.innerHTML = html;
  if (prev) sel.value = prev;
  onPlannedCatalogChange();
}

function onPlannedCatalogChange() {
  const sel = document.getElementById("partPlannedCatalog");
  const customWrap = document.getElementById("partPlannedCustomWrap");
  const gradeInp = document.getElementById("partPlannedGrade");
  const typeInp = document.getElementById("partPlannedStockType");
  if (!sel) return;

  if (sel.value === "__custom__") {
    if (customWrap) customWrap.style.display = "block";
    if (typeInp) typeInp.value = "solid";
    return;
  }
  if (customWrap) customWrap.style.display = "none";
  const meta = getMaterialMeta(sel.value);
  if (meta) {
    if (typeInp) typeInp.value = meta.stockType || "solid";
    if (gradeInp && (!gradeInp.value.trim() || gradeInp.dataset.autoFilled === "true")) {
      gradeInp.value = (meta.defaultGrades && meta.defaultGrades[0]) || "Standard";
      gradeInp.dataset.autoFilled = "true";
    }
  }
}

function updateProjectMeta() {
  const proj = getActiveProject();
  const minWEl = document.getElementById("keeperMinW");
  const minLEl = document.getElementById("keeperMinL");
  if (minWEl && minWEl.value.trim() && !validateDimField(minWEl, true)) return;
  if (minLEl && minLEl.value.trim() && !validateDimField(minLEl, true)) return;

  proj.name = document.getElementById("projectNameInput").value.trim() || "Untitled Project";
  proj.keeperMinW = parseFraction(minWEl.value) || 6;
  proj.keeperMinL = parseFraction(minLEl.value) || 12;
  proj.millingOversizeEnabled = document.getElementById("millingOversizeEnabled").checked;
  proj.useOffcutsFirst = document.getElementById("useOffcutsFirst").checked;
  proj.trackRoughMargin = document.getElementById("trackRoughMargin").checked;
  renderProjectSwitcher();
  renderPartsTable();
  saveState();
}

function updateSourcingUI() {
  const proj = getActiveProject();
  proj.sourcingMode = document.getElementById("sourcingMode").value;
  document.getElementById("specificStockSelector").style.display = proj.sourcingMode === "specific" ? "block" : "none";
  saveState();
  renderSpecificStockList();
  populateMaterialDropdowns();
}

function renderSpecificStockList() {
  const proj = getActiveProject();
  const c = document.getElementById("specificStockList");
  if (!c) return;
  const q = (document.getElementById("specificFilter")?.value || "").toLowerCase();
  const avail = state.inventory.filter(b => b.status !== "Used" && (b.qty || 0) > 0 && (!b.reservedForProjectId || b.reservedForProjectId === proj.id));
  const filtered = avail.filter(b => `${b.stockId} ${b.species} ${b.grade} ${stockTypeLabel(b.stockType)}`.toLowerCase().includes(q));

  if (!filtered.length) {
    c.innerHTML = `<div class="muted-sm" style="padding:6px;">No available stock matches filter. Add stock in <strong>Stock Manager</strong> first.</div>`;
    return;
  }
  c.innerHTML = filtered.map(b => {
    const checked = (proj.selectedStockUids || []).includes(b.uid);
    const dimText = b.stockType === "banding" ? `${formatFraction(b.width)} × ${formatLinearLength(b.length)} roll` : `${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)}`;
    return `
      <label class="inline-check" style="display:flex;padding:5px 6px;border-bottom:1px solid var(--border);">
        <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleSpecificStock('${b.uid}', this.checked)" />
        <strong>${esc(b.stockId)}</strong> — ${esc(b.species)} ${esc(b.grade)} (${dimText})
        <span class="badge">${stockTypeLabel(b.stockType)}</span>
        ${b.status === "Offcut" ? '<span class="badge blue">Offcut</span>' : ""}
      </label>
    `;
  }).join("");
}

function toggleSpecificStock(stockUid, isChecked) {
  const proj = getActiveProject();
  proj.selectedStockUids = proj.selectedStockUids || [];
  if (isChecked) { if (!proj.selectedStockUids.includes(stockUid)) proj.selectedStockUids.push(stockUid); }
  else proj.selectedStockUids = proj.selectedStockUids.filter(id => id !== stockUid);
  saveState();
  populateMaterialDropdowns();
}

function selectAllSpecific(val) {
  const proj = getActiveProject();
  proj.selectedStockUids = val ? state.inventory.filter(b => b.status !== "Used" && (!b.reservedForProjectId || b.reservedForProjectId === proj.id)).map(b => b.uid) : [];
  saveState();
  renderSpecificStockList();
  populateMaterialDropdowns();
}

function togglePartMaterialMode() {
  const isPlanned = document.getElementById("partMaterialMode").value === "planned";
  document.getElementById("partInvMatWrap").style.display = isPlanned ? "none" : "block";
  document.getElementById("partInvThickWrap").style.display = isPlanned ? "none" : "block";
  document.getElementById("partPlannedMatWrap").style.display = isPlanned ? "block" : "none";
}

function populateMaterialDropdowns() {
  const proj = getActiveProject();
  const stockPool = getActiveSourceStock(proj);
  const matSel = document.getElementById("partMaterial");
  if (!matSel) return;
  const prevMat = matSel.value;

  const matMap = new Map();
  stockPool.filter(b => b.stockType === "solid" || b.stockType === "sheet").forEach(b => {
    const key = `${b.species}|${b.grade}`;
    if (!matMap.has(key)) matMap.set(key, `${b.species} — ${b.grade} (${stockTypeLabel(b.stockType)})`);
  });

  if (matMap.size === 0) {
    matSel.innerHTML = `<option value="">No stock in Stock Manager (add stock or pick Planned Material)</option>`;
  } else {
    matSel.innerHTML = [...matMap.entries()].map(([k, lbl]) => `<option value="${esc(k)}">${esc(lbl)}</option>`).join("");
    if (prevMat && matMap.has(prevMat)) matSel.value = prevMat;
  }

  populateThicknessOptions();
  populateEdgeTrimMaterials();
  populateSurfaceMaterials();
}

function populateThicknessOptions() {
  const proj = getActiveProject();
  const matKey = document.getElementById("partMaterial")?.value || "";
  const thickSel = document.getElementById("partThickness");
  const pinSel = document.getElementById("partPinBoard");
  if (!thickSel || !pinSel) return;

  const stockPool = getActiveSourceStock(proj).filter(b => `${b.species}|${b.grade}` === matKey && (b.stockType === "solid" || b.stockType === "sheet"));
  pinSel.innerHTML = `<option value="">Auto</option>` +
    stockPool.map(b => `<option value="${b.uid}">${esc(b.stockId)} (${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)})</option>`).join("");

  if (!stockPool.length) { thickSel.innerHTML = `<option value="">—</option>`; return; }

  const exactThicks = [...new Set(stockPool.map(b => b.thickness))].sort((a, b) => b - a);
  const maxSolidThick = Math.max(0, ...stockPool.filter(b => b.stockType === "solid").map(b => b.thickness));
  const options = [], added = new Set();

  exactThicks.forEach(t => { added.add(t.toFixed(4)); options.push({ val: t, label: `${formatFraction(t)} (Exact Stock)` }); });

  if (state.shop.planer.enabled && maxSolidThick > 0) {
    [0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0, 1.25, 1.5, 1.75, 2.0].forEach(t => {
      if (t < maxSolidThick - 0.01 && t >= state.shop.planer.minThick && !added.has(t.toFixed(4))) {
        added.add(t.toFixed(4));
        options.push({ val: t, label: `${formatFraction(t)} (Plane from ${formatFraction(maxSolidThick)})` });
      }
    });
  }

  options.sort((a, b) => b.val - a.val);
  thickSel.innerHTML = options.map(o => `<option value="${o.val}">${o.label}</option>`).join("");
}

function populateEdgeTrimMaterials() {
  const typeSel = document.getElementById("edgeTrimType");
  const matSel = document.getElementById("edgeTrimMaterial");
  const dimsRow = document.getElementById("solidTrimDimsRow");
  if (!typeSel || !matSel) return;

  const trimType = typeSel.value;
  if (dimsRow) dimsRow.style.display = trimType === "solid" ? "grid" : "none";

  const pool = state.inventory.filter(b => b.status !== "Used" && (trimType === "solid" ? b.stockType === "solid" : b.stockType === "banding"));
  const map = new Map();
  pool.forEach(b => { const k = `${b.species}|${b.grade}`; if (!map.has(k)) map.set(k, `${b.species} — ${b.grade}`); });

  if (map.size === 0) {
    matSel.innerHTML = trimType === "solid"
      ? `<option value="Black Walnut|Rustic">Black Walnut — Rustic (Planned / Buy)</option>`
      : `<option value="Black Walnut Banding|Pre-Glued 3/4&quot;">Black Walnut Banding Roll (Planned / Buy)</option>`;
  } else {
    matSel.innerHTML = [...map.entries()].map(([k, lbl]) => `<option value="${esc(k)}">${esc(lbl)}</option>`).join("");
  }
}

function populateSurfaceMaterials() {
  const matSel = document.getElementById("surfaceMaterial");
  if (!matSel) return;
  const pool = state.inventory.filter(b => b.status !== "Used" && (b.stockType === "laminate" || b.stockType === "veneer"));
  const map = new Map();
  pool.forEach(b => { const k = `${b.species}|${b.grade}`; if (!map.has(k)) map.set(k, `${b.species} — ${b.grade} (${stockTypeLabel(b.stockType)})`); });

  if (map.size === 0) {
    matSel.innerHTML = `<option value="High-Pressure Laminate (HPL)|Matte Charcoal">High-Pressure Laminate (HPL) — Planned</option><option value="Walnut Veneer|Paper-Backed">Walnut Veneer — Planned</option>`;
  } else {
    matSel.innerHTML = [...map.entries()].map(([k, lbl]) => `<option value="${esc(k)}">${esc(lbl)}</option>`).join("");
  }
}

function togglePanelOptions() {
  const on = document.getElementById("partGluedPanel").checked;
  document.getElementById("gluedPanelOptions").style.display = on ? "block" : "none";
  if (on && state.shop.jointer) document.getElementById("panelJointerRule").value = state.shop.jointer.defaultGlueEdgeRule || "auto";
}
function toggleEdgeTrimOptions() {
  const on = document.getElementById("partEdgeTrimEnabled").checked;
  document.getElementById("edgeTrimOptions").style.display = on ? "block" : "none";
  if (on) populateEdgeTrimMaterials();
}
function toggleSurfaceOptions() {
  const on = document.getElementById("partSurfaceEnabled").checked;
  document.getElementById("surfaceOptions").style.display = on ? "block" : "none";
  if (on) { populateSurfaceMaterials(); checkSurfaceBalanceWarning(); }
}
function checkSurfaceBalanceWarning() {
  document.getElementById("surfaceBalanceWarn").style.display = document.getElementById("surfaceFaces").value === "both" ? "none" : "block";
}

function getNextDesignator() {
  const proj = getActiveProject();
  const existing = (proj.parts || []).map(p => p.designator);
  if (!existing.length) return "A1";
  const last = existing[existing.length - 1];
  const m = last.match(/^([A-Za-z]+)(\d+)$/);
  return m ? `${m[1]}${parseInt(m[2], 10) + 1}` : `P${existing.length + 1}`;
}

function resetPartForm() {
  document.getElementById("partDesig").value = getNextDesignator();
  document.getElementById("partDesc").value = "";
  const lenEl = document.getElementById("partLength"), widEl = document.getElementById("partWidth");
  lenEl.value = ""; lenEl.classList.remove("input-invalid");
  widEl.value = ""; widEl.classList.remove("input-invalid");
  document.getElementById("partQty").value = 1;
  document.getElementById("partPinBoard").value = "";
  document.getElementById("partGrainGroup").value = "";
  document.getElementById("partNotes").value = "";
  document.getElementById("partGluedPanel").checked = false;
  document.getElementById("partEdgeTrimEnabled").checked = false;
  document.getElementById("partSurfaceEnabled").checked = false;
  document.getElementById("gluedPanelOptions").style.display = "none";
  document.getElementById("edgeTrimOptions").style.display = "none";
  document.getElementById("surfaceOptions").style.display = "none";
}

function addPart() {
  const proj = getActiveProject();
  if (proj.production?.snapshotLocked) { alert("Production snapshot is locked. Click 'Unlock & Edit Project' before adding new parts."); return; }

  const lenEl = document.getElementById("partLength"), widEl = document.getElementById("partWidth");
  if (!validateDimField(lenEl, true) || !validateDimField(widEl, true)) return;

  const matMode = document.getElementById("partMaterialMode").value;
  let materialKey = "", thickness = 0, plannedStockType = "solid";

  if (matMode === "planned") {
    const ptEl = document.getElementById("partPlannedThick");
    if (!validateDimField(ptEl, true)) return;
    const catVal = document.getElementById("partPlannedCatalog").value;
    let sp = catVal === "__custom__" ? (document.getElementById("partPlannedSpecies").value.trim() || "Custom Wood") : catVal;
    const gr = document.getElementById("partPlannedGrade").value.trim() || "Standard";
    plannedStockType = document.getElementById("partPlannedStockType").value || "solid";
    if (catVal === "__custom__") registerCustomMaterial(sp, plannedStockType, true);
    materialKey = `${sp}|${gr}`;
    thickness = parseFraction(ptEl.value);
  } else {
    materialKey = document.getElementById("partMaterial").value;
    thickness = parseFloat(document.getElementById("partThickness").value);
  }

  const gluedOn = document.getElementById("partGluedPanel").checked;
  if (gluedOn) {
    if (!validateDimField(document.getElementById("panelRoughLenExtra"), true)) return;
    if (!validateDimField(document.getElementById("panelTrimWidthExtra"), true)) return;
  }
  const trimOn = document.getElementById("partEdgeTrimEnabled").checked;
  if (trimOn && document.getElementById("edgeTrimType").value === "solid") {
    if (!validateDimField(document.getElementById("edgeTrimThick"), true)) return;
    if (!validateDimField(document.getElementById("edgeTrimProudThick"), true)) return;
    if (!validateDimField(document.getElementById("edgeTrimExtraLen"), true)) return;
  }
  const surfOn = document.getElementById("partSurfaceEnabled").checked;
  if (surfOn && !validateDimField(document.getElementById("surfaceOverhangPerSide"), true)) return;

  const length = parseFraction(lenEl.value), width = parseFraction(widEl.value);
  const qty = Math.max(1, parseInt(document.getElementById("partQty").value, 10) || 1);

  if (!materialKey || !thickness || length <= 0 || width <= 0) {
    alert("Pick a valid Material & Thickness (or switch Material Source to 'Planned Material') and enter positive Length and Width.");
    return;
  }

  const designator = document.getElementById("partDesig").value.trim().toUpperCase() || getNextDesignator();
  const description = document.getElementById("partDesc").value.trim() || `Part ${designator}`;

  proj.parts.push({
    uid: uid("pt"), designator, description, materialMode: matMode, materialKey, plannedStockType,
    thickness, length, width, qty,
    pinBoard: matMode === "inventory" ? document.getElementById("partPinBoard").value : "",
    grainGroup: document.getElementById("partGrainGroup").value,
    grainMatchDir: document.getElementById("partGrainMatchDir").value,
    notes: document.getElementById("partNotes").value.trim(),
    gluedPanel: gluedOn,
    panelOptions: {
      widthMode: document.getElementById("panelWidthMode").value,
      jointerRule: document.getElementById("panelJointerRule").value,
      roughLenExtra: parseFraction(document.getElementById("panelRoughLenExtra").value) || 0,
      trimWidthExtra: parseFraction(document.getElementById("panelTrimWidthExtra").value) || 0.5
    },
    edgeTrim: {
      enabled: trimOn,
      edges: { front: document.getElementById("edgeFront").checked, back: document.getElementById("edgeBack").checked, left: document.getElementById("edgeLeft").checked, right: document.getElementById("edgeRight").checked },
      type: document.getElementById("edgeTrimType").value,
      materialKey: document.getElementById("edgeTrimMaterial").value,
      sequence: document.getElementById("edgeTrimSequence").value,
      thickness: parseFraction(document.getElementById("edgeTrimThick").value) || 0.5,
      proudThick: parseFraction(document.getElementById("edgeTrimProudThick").value) || 0.0625,
      extraLen: parseFraction(document.getElementById("edgeTrimExtraLen").value) || 0.5,
      deductCore: document.getElementById("edgeTrimDeductCore").checked
    },
    surface: {
      enabled: surfOn,
      faces: document.getElementById("surfaceFaces").value,
      materialKey: document.getElementById("surfaceMaterial").value,
      overhangPerSide: parseFraction(document.getElementById("surfaceOverhangPerSide").value) || 0.5
    }
  });

  // Changing parts invalidates downstream workflow gates so Cut List cannot go stale
  proj.workflow = { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false };
  resetPartForm();
  saveState();
  renderAll();
}

function renderPartsTable() {
  const proj = getActiveProject();
  const tbody = document.getElementById("partsTableBody");
  if (!tbody) return;
  const totalQty = (proj.parts || []).reduce((a, p) => a + (p.qty || 1), 0);
  const badge = document.getElementById("badgeParts");
  if (badge) badge.textContent = totalQty;

  if (!proj.parts || !proj.parts.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:20px;">No parts added to "${esc(proj.name)}" yet. Add your first part above (or click <strong>Tutorial Mode</strong> in the header).</td></tr>`;
    return;
  }

  tbody.innerHTML = proj.parts.map(p => {
    const [sp, gr] = (p.materialKey || "").split("|");
    const core = computeCoreCutDimensions(p, proj);
    const pinB = p.pinBoard ? state.inventory.find(b => b.uid === p.pinBoard) : null;
    const matMeta = getMaterialMeta(sp, p.plannedStockType);

    const tags = [];
    if (p.materialMode === "planned") tags.push(`<span class="badge red">Planned (Buy)</span>`);
    if (p.gluedPanel) tags.push(`<span class="badge purple">Glued Panel (${p.panelOptions?.widthMode === "equal" ? "Equal" : "Max-W"})</span>`);
    if (p.grainGroup) tags.push(`<span class="badge blue">${esc(p.grainGroup)} (${p.grainMatchDir === "side" ? "Side" : "End"})</span>`);
    if (pinB) tags.push(`<span class="badge amber">Pin: ${esc(pinB.stockId)}</span>`);
    if (p.edgeTrim?.enabled) {
      const ed = [];
      if (p.edgeTrim.edges.front) ed.push("F"); if (p.edgeTrim.edges.back) ed.push("B"); if (p.edgeTrim.edges.left) ed.push("L"); if (p.edgeTrim.edges.right) ed.push("R");
      tags.push(`<span class="badge amber">${esc(p.edgeTrim.type === "solid" ? `Solid Trim [${ed.join("+")}]: ${formatFraction(p.edgeTrim.thickness)} ${(p.edgeTrim.materialKey || "").split("|")[0]}` : `Banding [${ed.join("+")}]`)}</span>`);
    }
    if (p.surface?.enabled) tags.push(`<span class="badge teal">${p.surface.faces.toUpperCase()}: ${esc((p.surface.materialKey || "").split("|")[0])} (+${formatFraction(p.surface.overhangPerSide)}/side)</span>`);

    const coreDiffers = Math.abs(core.coreLen - p.length) > 0.01 || Math.abs(core.coreWid - p.width) > 0.01;
    return `
      <tr>
        <td><span class="designator-tag">${esc(p.designator)}</span></td>
        <td><strong>${esc(p.description)}</strong>${p.notes ? `<div class="muted-sm">${esc(p.notes)}</div>` : ""}</td>
        <td><span class="species-dot" style="background:${matMeta.colorLight};"></span><strong>${esc(sp)}</strong> <span class="muted-sm">${esc(gr || "")}</span></td>
        <td>${formatFraction(p.thickness)} × ${formatFraction(p.length)} × ${formatFraction(p.width)}</td>
        <td><strong>${formatFraction(core.coreLen)} × ${formatFraction(core.coreWid)}</strong>${coreDiffers ? `<div class="muted-sm">${core.roughAdded ? "incl. rough oversize" : "deducted for solid trim"}</div>` : ""}</td>
        <td>${p.qty}</td>
        <td><div style="display:flex;flex-wrap:wrap;gap:4px;">${tags.join("")}</div></td>
        <td><button class="btn btn-ghost btn-sm" onclick="deletePart('${p.uid}')">✕</button></td>
      </tr>
    `;
  }).join("");
}

function deletePart(id) {
  const proj = getActiveProject();
  if (proj.production?.snapshotLocked) { alert("Production snapshot is locked. Unlock it first to edit parts."); return; }
  proj.parts = proj.parts.filter(p => p.uid !== id);
  proj.workflow = { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false };
  saveState();
  renderAll();
}

// =========================================================================
// 7. SHOPPING LIST, "BOUGHT IT" MODAL & BOARD-FOOT COST SUMMARY
// =========================================================================
function renderShoppingListAndCost() {
  const proj = getActiveProject();
  const shopEl = document.getElementById("shoppingListContainer");
  const shopBadge = document.getElementById("shoppingStatusBadge");
  const navShortBadge = document.getElementById("badgeShortage");
  const costEl = document.getElementById("projectCostSummary");
  if (!shopEl || !costEl) return;

  const list = (proj.layout && proj.layout.shoppingList) || [];
  if (navShortBadge) { navShortBadge.style.display = list.length ? "inline-flex" : "none"; navShortBadge.textContent = `${list.length} Short`; }

  if (!proj.layout) {
    shopBadge.textContent = "Not Checked"; shopBadge.className = "badge";
    shopEl.innerHTML = `<div class="muted-sm">Click <strong>Optimize &amp; Open Cut Layout →</strong> to check stock availability.</div>`;
    costEl.innerHTML = `<div class="muted-sm">Run optimizer to calculate Board Feet (BF) and material costs.</div>`;
    return;
  }

  const actBar = document.getElementById("shoppingListActions");
  if (actBar) actBar.style.display = list.length ? "flex" : "none";
  if (!list.length) {
    shopBadge.textContent = "All In Stock ✓"; shopBadge.className = "badge green";
    shopEl.innerHTML = `<div class="alert alert-success" style="margin:0;">Every part, solid edge trim, laminate/veneer sheet, and banding strip is covered by your Stock Manager.</div>`;
  } else {
    shopBadge.textContent = `${list.length} Item${list.length > 1 ? "s" : ""} Needed`; shopBadge.className = "badge red";
    shopEl.innerHTML = list.map(item => `
      <div class="sub-panel" style="margin-bottom:8px;border-left:4px solid var(--danger);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div>
            <strong>${esc(item.species)} ${esc(item.grade)}</strong> <span class="badge">${stockTypeLabel(item.stockType)}</span>
            <div style="font-size:13px;font-weight:700;margin:3px 0;color:var(--danger);">Buy: ${esc(item.summary)}</div>
            <div class="muted-sm">Needed for: ${item.partCodes.map(c => esc(c)).join(", ")}</div>
          </div>
          <button class="btn btn-success btn-sm" onclick="openBoughtModal('${item.id}')">✓ Bought It — Add to Stock</button>
        </div>
      </div>
    `).join("");
  }

  const cs = proj.layout.costSummary;
  if (!cs) { costEl.innerHTML = `<div class="muted-sm">No stock used yet.</div>`; return; }
  const rows = Object.entries(cs.bySpecies).map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${v.count}</td><td>${v.stockType === "solid" ? `${v.bf.toFixed(1)} BF` : "—"}</td><td>$${v.cost.toFixed(2)}</td></tr>`).join("");
  costEl.innerHTML = `
    <div class="grid-3" style="margin-bottom:10px;">
      <div class="stat-box"><div class="val">${cs.totalBF.toFixed(1)} BF</div><div class="lbl">Solid Hardwood</div></div>
      <div class="stat-box"><div class="val">${cs.sheetCount}</div><div class="lbl">Sheets (Ply/Lam/Ven)</div></div>
      <div class="stat-box"><div class="val" style="color:var(--primary);">$${cs.totalCost.toFixed(2)}</div><div class="lbl">Est. Material Cost</div></div>
    </div>
    ${(cs.bandingIn || 0) > 0 ? `<div class="muted-sm" style="margin-bottom:8px;">Edge Banding Used: <strong>${formatLinearLength(cs.bandingIn)}</strong></div>` : ""}
    ${rows ? `<table><thead><tr><th>Material</th><th>Boards/Sheets</th><th>Board Feet</th><th>Cost</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
  `;
}

function openBoughtModal(shopItemId) {
  const proj = getActiveProject();
  const item = (proj.layout?.shoppingList || []).find(x => x.id === shopItemId);
  if (!item) return;
  // Item #4: Open the FULL Add Stock modal pre-filled with all details so user can set Location, $/BF, S3S edges, grain & inclusions!
  openStockModal(null, "", { mode: "bought", shopItem: item });
}

// =========================================================================
// SHOPPING LIST: ONE-CLICK PRINT & SEND TO PHONE (QR / COPY / SHARE / EMAIL / SMS) (#18)
// =========================================================================
function buildShoppingListPlainText() {
  const proj = getActiveProject();
  const list = (proj.layout && proj.layout.shoppingList) || [];
  if (!list.length) return `CutFlow Shopping List — ${proj.name}: All items in stock!`;
  const lines = [`CutFlow Shopping List — ${proj.name}`, ""];
  list.forEach(sh => {
    lines.push(`[ ] ${sh.species} ${sh.grade} (${stockTypeLabel(sh.stockType)})`);
    lines.push(`    Buy: ${sh.summary}`);
    lines.push(`    For: ${sh.partCodes.join(", ")}`);
  });
  return lines.join("\n");
}

function printShoppingListOnly() {
  renderPrintDocument({ masterKey: false, diagrams: false, cutList: false, shopping: true, labels: false });
  window.print();
}

function openSendToPhoneModal() {
  const txt = buildShoppingListPlainText();
  const ta = document.getElementById("shoppingPhoneText");
  if (ta) ta.value = txt;

  const qrWrap = document.getElementById("shoppingQrWrap");
  if (qrWrap) {
    const encoded = encodeURIComponent(txt.slice(0, 700));
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=6&data=${encoded}`;
    qrWrap.innerHTML = `<img src="${qrUrl}" alt="Shopping List QR Code" width="150" height="150" style="display:block;margin:0 auto;border-radius:4px;" onerror="this.outerHTML='<div style=\'font-size:11px;color:#64748b;padding:18px 6px;\'>Offline — use Copy, Email, or Text below.</div>'" />`;
  }
  document.getElementById("sendPhoneModal").classList.add("open");
}

function closeSendToPhoneModal() {
  document.getElementById("sendPhoneModal").classList.remove("open");
}

async function copyShoppingListText() {
  const txt = buildShoppingListPlainText();
  try {
    await navigator.clipboard.writeText(txt);
    alert("Shopping list copied to clipboard!");
  } catch (e) {
    const ta = document.getElementById("shoppingPhoneText");
    if (ta) { ta.select(); document.execCommand("copy"); alert("Shopping list copied!"); }
  }
}

async function nativeShareShoppingList() {
  const proj = getActiveProject();
  const txt = buildShoppingListPlainText();
  if (navigator.share) {
    try { await navigator.share({ title: `Shopping List: ${proj.name}`, text: txt }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  copyShoppingListText();
}

function emailShoppingList() {
  const proj = getActiveProject();
  const subj = encodeURIComponent(`CutFlow Shopping List — ${proj.name}`);
  const body = encodeURIComponent(buildShoppingListPlainText());
  window.location.href = `mailto:?subject=${subj}&body=${body}`;
}

function smsShoppingList() {
  const body = encodeURIComponent(buildShoppingListPlainText());
  window.location.href = `sms:?&body=${body}`;
}

// =========================================================================
// CUT LAYOUT: EDIT STOCK & SWAP STOCK (AUTO / MANUAL) (#11)
// =========================================================================
function editStockFromLayout(sourceUid) {
  if (!sourceUid) return;
  openStockModal(sourceUid, "", { mode: "layout_edit" });
}

function openSwapStockModal(boardInstanceUid) {
  const proj = getActiveProject();
  const b = proj?.layout?.boards.find(x => x.instanceUid === boardInstanceUid);
  if (!b) return;

  document.getElementById("swapBoardInstanceUid").value = boardInstanceUid;
  document.getElementById("swapStockContext").innerHTML = `
    <strong>Current Stock:</strong> ${esc(b.stockId)} — ${esc(b.species)} ${esc(b.grade)} (${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)})<br/>
    <span class="muted-sm">Parts on this board: ${b.placements.map(p => `[${esc(p.designator)}]`).join(", ")}</span>
  `;

  const usedSourceUids = new Set(proj.layout.boards.map(x => x.sourceUid));
  const candidates = state.inventory.filter(s =>
    s.uid !== b.sourceUid && s.status !== "Used" && (s.qty || 0) > 0 &&
    s.stockType === b.stockType &&
    `${s.species}|${s.grade}` === b.materialKey &&
    (!s.reservedForProjectId || s.reservedForProjectId === proj.id)
  );

  const listEl = document.getElementById("swapManualList");
  if (!candidates.length) {
    listEl.innerHTML = `<div class="muted-sm" style="padding:8px;">No other matching ${esc(b.species)} ${esc(b.grade)} stock available in Stock Manager. Add stock first or use Auto-Swap to check shortage.</div>`;
  } else {
    listEl.innerHTML = candidates.map(c => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;border-bottom:1px solid var(--border);gap:8px;">
        <div>
          <strong>${esc(c.stockId)}</strong> — ${formatFraction(c.thickness)} × ${formatFraction(c.width)} × ${formatFraction(c.length)}
          ${c.status === "Offcut" ? '<span class="badge blue">Offcut</span>' : ""}
          ${usedSourceUids.has(c.uid) ? '<span class="badge amber">In Use</span>' : ""}
          ${c.location ? `<span class="muted-sm"> @ ${esc(c.location)}</span>` : ""}
        </div>
        <button class="btn btn-primary btn-sm" onclick="executeManualSwapStock('${boardInstanceUid}','${c.uid}')">Use This</button>
      </div>
    `).join("");
  }
  document.getElementById("swapStockModal").classList.add("open");
}

function closeSwapStockModal() {
  document.getElementById("swapStockModal").classList.remove("open");
}

function executeAutoSwapStock() {
  const proj = getActiveProject();
  const bUid = document.getElementById("swapBoardInstanceUid").value;
  const b = proj?.layout?.boards.find(x => x.instanceUid === bUid);
  if (!b) return;

  proj.excludedStockUids = proj.excludedStockUids || [];
  if (!proj.excludedStockUids.includes(b.sourceUid)) proj.excludedStockUids.push(b.sourceUid);
  closeSwapStockModal();
  runOptimizer(true, true);
}

function executeManualSwapStock(boardInstanceUid, replacementStockUid) {
  const proj = getActiveProject();
  const bIdx = proj?.layout?.boards.findIndex(x => x.instanceUid === boardInstanceUid);
  if (bIdx < 0) return;
  const oldB = proj.layout.boards[bIdx];
  const repInv = state.inventory.find(x => x.uid === replacementStockUid);
  if (!repInv) return;

  const newBoard = createBoardInstance(repInv, 1, 1);
  const itemsToMove = oldB.placements.map(p => ({ ...p, pinBoard: "" }));
  const unplaced = packItemsOntoBoards(itemsToMove, [newBoard], { useOffcutsFirst: false });

  if (unplaced.length > 0) {
    if (!confirm(`${unplaced.length} part(s) (${unplaced.map(u => `[${u.designator}]`).join(", ")}) did not fit on ${repInv.stockId}. Continue anyway and move unplaced parts to the Shopping List?`)) {
      return;
    }
    proj.layout.unplaced = [...(proj.layout.unplaced || []), ...unplaced];
    proj.layout.shoppingList = computeShoppingList(proj.layout.unplaced, []);
  }

  pushUndoSnapshot();
  proj.layout.boards[bIdx] = newBoard;
  invalidateCutListGate(proj);
  recomputeCutsAndOffcuts();
  closeSwapStockModal();
  saveState();
  renderAll();
  switchWorkflowStep("tab-diagrams");
}

function closeBoughtModal() { document.getElementById("boughtModal").classList.remove("open"); activeBoughtShopItem = null; }

function confirmBoughtStock() {
  if (!activeBoughtShopItem) return;
  if (!validateDimField(document.getElementById("boughtThick"), true) || !validateDimField(document.getElementById("boughtWidth"), true) || !validateDimField(document.getElementById("boughtLength"), true)) return;

  const proj = getActiveProject();
  const surf = document.getElementById("boughtSurfacing").value;
  const meta = getMaterialMeta(activeBoughtShopItem.species, activeBoughtShopItem.stockType);
  const edges = surf === "S3S" ? { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" } : { bottom: "straight", top: "straight", left: "straight", right: "straight" };

  const newStock = {
    uid: uid("st"), stockId: document.getElementById("boughtId").value.trim() || `ST-${state.inventory.length + 1}`,
    stockType: activeBoughtShopItem.stockType || "solid", species: activeBoughtShopItem.species, grade: activeBoughtShopItem.grade,
    thickness: parseFraction(document.getElementById("boughtThick").value),
    width: parseFraction(document.getElementById("boughtWidth").value),
    length: parseFraction(document.getElementById("boughtLength").value),
    qty: Math.max(1, parseInt(document.getElementById("boughtQty").value, 10) || 1),
    surfacing: surf, grainLock: meta ? !!meta.grainLock : true, status: "Available", reservedForProjectId: null,
    location: "New Purchase", cost: parseFloat(document.getElementById("boughtCost").value) || 0,
    notes: `Purchased for ${proj.name}`, edges, keepAways: []
  };

  state.inventory.unshift(newStock);
  if (proj.sourcingMode === "specific") { proj.selectedStockUids = proj.selectedStockUids || []; proj.selectedStockUids.push(newStock.uid); }

  let resumedDeferred = false;
  if (proj.production?.snapshotLocked && newStock.stockType !== "banding") {
    resumedDeferred = resumeDeferredPartsWithNewStock(newStock);
  }
  closeBoughtModal();
  saveState();

  if (proj.production?.snapshotLocked) {
    renderAll();
    alert(resumedDeferred ? `Added ${newStock.stockId} to Stock Manager and injected deferred cuts into Production Mode!` : `Added ${newStock.stockId} to Stock Manager.`);
  } else {
    runOptimizer(false);
    alert(`Added ${newStock.stockId} to Stock Manager and updated your Cut Layout!`);
  }
}

// =========================================================================
// 8. STOCK MANAGER (STORAGE LOCATIONS + WOOD CATALOG + 4/4-8/4 + $/BF + PREVIEW)
// =========================================================================
function ensureLocationExists(locName, notes = "") {
  const clean = String(locName || "").trim();
  if (!clean) return;
  state.locations = state.locations || [];
  if (!state.locations.some(l => l.name.toLowerCase() === clean.toLowerCase())) {
    state.locations.push({ id: uid("loc"), name: clean, notes: (notes || "").trim() });
  }
}

function addStockLocation() {
  const nameEl = document.getElementById("newLocationName");
  const noteEl = document.getElementById("newLocationNotes");
  const name = (nameEl?.value || "").trim();
  const notes = (noteEl?.value || "").trim();
  if (!name) {
    alert("Enter a storage location name (e.g. Hardwood Rack A, Sheet Cart, Offcut Bin).");
    nameEl?.focus();
    return;
  }
  state.locations = state.locations || [];
  if (state.locations.some(l => l.name.toLowerCase() === name.toLowerCase())) {
    alert(`Storage location "${name}" already exists.`);
    return;
  }
  state.locations.push({ id: uid("loc"), name, notes });
  if (nameEl) nameEl.value = "";
  if (noteEl) noteEl.value = "";
  saveState();
  renderInventory();
}

function deleteStockLocation(locId, evt) {
  if (evt) evt.stopPropagation();
  const loc = (state.locations || []).find(l => l.id === locId);
  if (!loc) return;
  const countHere = state.inventory.filter(b => (b.location || "").trim().toLowerCase() === loc.name.toLowerCase() && b.status !== "Used").length;
  const msg = countHere > 0
    ? `Delete location "${loc.name}"? The ${countHere} stock item(s) stored here will remain in Stock Manager as Unassigned.`
    : `Delete empty storage location "${loc.name}"?`;
  if (!confirm(msg)) return;

  state.inventory.forEach(b => {
    if ((b.location || "").trim().toLowerCase() === loc.name.toLowerCase()) b.location = "";
  });
  state.locations = (state.locations || []).filter(l => l.id !== locId);
  if (activeLocationFilter.toLowerCase() === loc.name.toLowerCase()) activeLocationFilter = "all";
  saveState();
  renderInventory();
}

function selectLocationFilter(locVal) {
  activeLocationFilter = locVal || "all";
  const sel = document.getElementById("invLocationFilter");
  if (sel) sel.value = activeLocationFilter;
  renderInventory();
}

function populateLocationDropdowns(selectedForModal = null) {
  state.locations = state.locations || [];
  // Sync any stock locations that aren't yet in state.locations
  state.inventory.forEach(b => {
    if (b.location && b.location.trim()) ensureLocationExists(b.location.trim());
  });

  const filterSel = document.getElementById("invLocationFilter");
  if (filterSel) {
    const unassignedCount = state.inventory.filter(b => b.status !== "Used" && !(b.location || "").trim()).length;
    filterSel.innerHTML = `<option value="all">All Storage Locations</option>` +
      state.locations.map(l => `<option value="${esc(l.name)}">${esc(l.name)}</option>`).join("") +
      (unassignedCount > 0 ? `<option value="__unassigned__">Unassigned (${unassignedCount})</option>` : "");
    filterSel.value = activeLocationFilter;
    if (filterSel.value !== activeLocationFilter) {
      activeLocationFilter = "all";
      filterSel.value = "all";
    }
  }

  const modalSel = document.getElementById("stLocation");
  if (modalSel) {
    const curVal = selectedForModal !== null ? selectedForModal : modalSel.value;
    modalSel.innerHTML = `<option value="">— Unassigned —</option>` +
      state.locations.map(l => `<option value="${esc(l.name)}">${esc(l.name)}</option>`).join("");
    if (curVal) {
      const match = [...modalSel.options].find(o => o.value.toLowerCase() === curVal.toLowerCase());
      if (match) modalSel.value = match.value;
    }
  }
}

function addLocationInlineFromStockModal() {
  const name = prompt("New storage location name (e.g. Hardwood Rack B, Sheet Cart, Overhead Loft):");
  if (!name || !name.trim()) return;
  const clean = name.trim();
  ensureLocationExists(clean);
  saveState();
  populateLocationDropdowns(clean);
  renderLocationsPanel();
}

function renderLocationsPanel() {
  const grid = document.getElementById("locationsBrowserGrid");
  const banner = document.getElementById("activeLocationBanner");
  if (!grid) return;

  const activeStock = state.inventory.filter(b => b.status !== "Used" && (b.qty || 0) > 0);
  const locs = state.locations || [];

  const calcStats = (items) => {
    let totalPieces = 0, solidBF = 0, sheets = 0, rolls = 0;
    items.forEach(b => {
      const q = b.qty || 1;
      totalPieces += q;
      if (b.stockType === "solid") solidBF += ((b.thickness * b.width * b.length) / 144) * q;
      else if (b.stockType === "banding") rolls += q;
      else sheets += q;
    });
    const parts = [];
    if (solidBF > 0) parts.push(`${solidBF.toFixed(1)} BF`);
    if (sheets > 0) parts.push(`${sheets} sheet${sheets > 1 ? "s" : ""}`);
    if (rolls > 0) parts.push(`${rolls} roll${rolls > 1 ? "s" : ""}`);
    return { totalPieces, summary: parts.join(" • ") || "Empty" };
  };

  const allStats = calcStats(activeStock);
  let cardsHtml = `
    <div class="location-card ${activeLocationFilter === "all" ? "active" : ""}" onclick="selectLocationFilter('all')">
      <div class="location-card-top">
        <strong>All Locations</strong>
        <span class="badge blue">${allStats.totalPieces}</span>
      </div>
      <div class="muted-sm">${esc(allStats.summary)}</div>
    </div>
  `;

  locs.forEach(loc => {
    const itemsHere = activeStock.filter(b => (b.location || "").trim().toLowerCase() === loc.name.toLowerCase());
    const st = calcStats(itemsHere);
    const isSel = activeLocationFilter.toLowerCase() === loc.name.toLowerCase();
    cardsHtml += `
      <div class="location-card ${isSel ? "active" : ""}" onclick="selectLocationFilter('${esc(loc.name).replace(/'/g, "\'")}')">
        <div class="location-card-top">
          <strong>${esc(loc.name)}</strong>
          <div style="display:flex;align-items:center;gap:4px;">
            <span class="badge ${st.totalPieces > 0 ? 'green' : ''}">${st.totalPieces}</span>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:0 4px;line-height:1;" title="Delete location" onclick="deleteStockLocation('${loc.id}', event)">✕</button>
          </div>
        </div>
        <div class="muted-sm">${esc(st.summary)}</div>
        ${loc.notes ? `<div class="muted-sm" style="font-size:11px;opacity:0.85;">${esc(loc.notes)}</div>` : ""}
      </div>
    `;
  });

  const unassignedItems = activeStock.filter(b => !(b.location || "").trim());
  if (unassignedItems.length > 0) {
    const uSt = calcStats(unassignedItems);
    cardsHtml += `
      <div class="location-card ${activeLocationFilter === "__unassigned__" ? "active" : ""}" onclick="selectLocationFilter('__unassigned__')">
        <div class="location-card-top">
          <strong>Unassigned</strong>
          <span class="badge amber">${uSt.totalPieces}</span>
        </div>
        <div class="muted-sm">${esc(uSt.summary)}</div>
      </div>
    `;
  }

  grid.innerHTML = cardsHtml;

  // Render active location inspector banner when viewing a specific location
  if (banner) {
    if (activeLocationFilter === "all") {
      banner.style.display = "none";
    } else {
      const isUn = activeLocationFilter === "__unassigned__";
      const locObj = locs.find(l => l.name.toLowerCase() === activeLocationFilter.toLowerCase());
      const itemsHere = isUn
        ? unassignedItems
        : activeStock.filter(b => (b.location || "").trim().toLowerCase() === activeLocationFilter.toLowerCase());
      const st = calcStats(itemsHere);
      const dispName = isUn ? "Unassigned Stock" : (locObj ? locObj.name : activeLocationFilter);

      banner.style.display = "flex";
      banner.innerHTML = `
        <div>
          <span class="badge blue">INSPECTING LOCATION</span>
          <strong style="font-size:15px;margin-left:6px;">${esc(dispName)}</strong>
          ${locObj && locObj.notes ? `<span class="muted-sm" style="margin-left:6px;">(${esc(locObj.notes)})</span>` : ""}
          <div class="muted-sm" style="margin-top:3px;">
            Showing <strong>${st.totalPieces} active item${st.totalPieces === 1 ? "" : "s"}</strong> stored here — ${esc(st.summary)}
          </div>
        </div>
        <div class="toolbar-row">
          ${!isUn ? `<button class="btn btn-primary btn-sm" onclick="openStockModal(null, '${esc(dispName).replace(/'/g, "\'")}')">+ Add Stock Here</button>` : ""}
          <button class="btn btn-sm" onclick="selectLocationFilter('all')">Show All Locations</button>
        </div>
      `;
    }
  }
}

function renderInventory() {
  populateLocationDropdowns();
  renderLocationsPanel();
  const q = (document.getElementById("invSearch")?.value || "").toLowerCase();
  const typeF = document.getElementById("invTypeFilter")?.value || "all";
  const statusF = document.getElementById("invStatusFilter")?.value || "active";
  const tbody = document.getElementById("inventoryTableBody");
  if (!tbody) return;

  const filtered = state.inventory.filter(b => {
    if (statusF === "active" && b.status === "Used") return false;
    if (statusF !== "All" && statusF !== "active" && b.status !== statusF) return false;
    if (typeF !== "all" && (b.stockType || "solid") !== typeF) return false;
    if (activeLocationFilter === "__unassigned__") {
      if ((b.location || "").trim() !== "") return false;
    } else if (activeLocationFilter !== "all") {
      if ((b.location || "").trim().toLowerCase() !== activeLocationFilter.toLowerCase()) return false;
    }
    if (q) {
      const hay = `${b.stockId} ${b.species} ${b.grade} ${b.location || ""} ${b.notes || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCount = state.inventory.filter(b => b.status !== "Used").reduce((a, b) => a + (b.qty || 1), 0);
  const badgeStock = document.getElementById("badgeStock");
  if (badgeStock) badgeStock.textContent = activeCount;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:20px;">No stock items in Stock Manager yet. Click <strong>+ Add Stock Item</strong> or use the Quick-Add buttons above.</td></tr>`;
    populateMaterialDropdowns();
    renderSpecificStockList();
    return;
  }

  tbody.innerHTML = filtered.map(b => {
    const statusCls = b.status === "Available" ? "green" : b.status === "Offcut" ? "blue" : b.status === "Reserved" ? "amber" : "";
    const resProj = b.reservedForProjectId ? state.projects.find(p => p.id === b.reservedForProjectId) : null;
    const matMeta = getMaterialMeta(b.species, b.stockType);
    const edgeDesc = [];
    if (isRoughLikeEdge(b.edges?.top) || isRoughLikeEdge(b.edges?.bottom)) {
      const isLive = b.edges?.top === "live" || b.edges?.bottom === "live" || b.edges?.top === "live_heavy" || b.edges?.bottom === "live_heavy";
      edgeDesc.push(isLive ? "Live Edge" : "Rough Edge");
    }
    if (getEdgeTrim(b.edges?.left) > 0 || getEdgeTrim(b.edges?.right) > 0) edgeDesc.push("End-Trim");

    const dimHtml = b.stockType === "banding"
      ? `${formatFraction(b.width)} wide × <strong>${formatLinearLength(b.length)}</strong>`
      : `${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)}`;

    const kaBadges = (b.keepAways || []).length
      ? (b.keepAways || []).map(ka => { const tm = inclusionTierMeta(ka.tier); return `<span class="badge ${tm.badge}">${tm.code === "avoid" ? "T1" : tm.code === "nocut" ? "T2" : "T3"}: ${esc(ka.label)}</span>`; }).join(" ")
      : `<span class="muted-sm">None</span>`;

    const canResaw = b.stockType === "solid" && b.status !== "Used" && b.thickness >= 1.0;

    return `
      <tr>
        <td><strong>${esc(b.stockId)}</strong></td>
        <td>
          <span class="badge">${stockTypeLabel(b.stockType)}</span>
          <div style="margin-top:2px;"><span class="species-dot" style="background:${matMeta.colorLight};"></span><strong>${esc(b.species)}</strong> <span class="muted-sm">${esc(b.grade)}</span></div>
        </td>
        <td>${dimHtml}</td>
        <td>${b.stockType === "banding" ? formatLinearLength(b.length * (b.qty || 1)) : b.qty}</td>
        <td>
          <span class="badge">${esc(b.surfacing)}</span>
          ${b.grainLock ? '<span class="badge">Grain Lock</span>' : ''}
          ${edgeDesc.length ? `<div style="font-size:11px;color:var(--accent);">${edgeDesc.join(", ")}</div>` : ''}
        </td>
        <td><div style="display:flex;flex-wrap:wrap;gap:3px;">${kaBadges}</div></td>
        <td><span class="badge ${statusCls}">${esc(b.status)}</span>${resProj ? `<div class="muted-sm">For: ${esc(resProj.name)}</div>` : ""}</td>
        <td><div style="font-size:12px;">${esc(b.location || "")}${b.cost ? ` • $${Number(b.cost).toFixed(2)}` : ""}</div><div class="muted-sm">${esc(b.notes || "")}</div></td>
        <td style="white-space:nowrap;">
          ${canResaw ? `<button class="btn btn-sm" onclick="openResawModal('${b.uid}')">Resaw</button>` : ""}
          <button class="btn btn-sm" onclick="openStockModal('${b.uid}')">Edit</button>
          <button class="btn btn-ghost btn-sm" onclick="deleteStock('${b.uid}')">✕</button>
        </td>
      </tr>
    `;
  }).join("");

  populateMaterialDropdowns();
  renderSpecificStockList();
}

function quickAddStock(stockType, species, grade, thickStr, width, length, surfacing, grainLock) {
  const prefix = species.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "ST";
  const num = state.inventory.filter(b => b.stockId.startsWith(prefix)).length + 1;
  const stockId = `${prefix}-${String(num).padStart(2, "0")}`;
  const edges = surfacing === "S3S" ? { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" }
    : surfacing === "Rough" ? { bottom: "rough", top: "rough", left: "endtrim", right: "endtrim" }
    : { bottom: "straight", top: "straight", left: "straight", right: "straight" };

  const prevUnit = state.settings.unitSystem;
  state.settings.unitSystem = "imperial_16";
  const thickIn = parseFraction(thickStr);
  state.settings.unitSystem = prevUnit;

  state.inventory.unshift({
    uid: uid("st"), stockId, stockType, species, grade,
    thickness: thickIn, width, length, qty: 1, surfacing, grainLock,
    status: "Available", reservedForProjectId: null, location: "", cost: 0, notes: "", edges, keepAways: []
  });
  saveState();
  renderAll();
}

function populateStockCatalogSelect(stockType, selectedSpecies = "") {
  const sel = document.getElementById("stCatalogSelect");
  const customInp = document.getElementById("stSpeciesCustom");
  if (!sel) return;
  sel.innerHTML = buildGroupedCatalogOptionsHTML(stockType, true);

  if (selectedSpecies) {
    const match = [...sel.options].find(o => o.value.toLowerCase() === selectedSpecies.toLowerCase());
    if (match) {
      sel.value = match.value;
      if (customInp) customInp.style.display = "none";
    } else {
      sel.value = "__custom__";
      if (customInp) { customInp.style.display = "block"; customInp.value = selectedSpecies; }
    }
  } else {
    if (customInp) { customInp.style.display = "none"; customInp.value = ""; }
  }
}

function onStockCatalogChange(applyDefaults = true) {
  const sel = document.getElementById("stCatalogSelect");
  const customInp = document.getElementById("stSpeciesCustom");
  const gradeList = document.getElementById("gradeList");
  const gradeInp = document.getElementById("stGrade");
  if (!sel) return;

  if (sel.value === "__custom__") {
    if (customInp) { customInp.style.display = "block"; customInp.focus(); }
    renderStockModalPreview();
    return;
  }
  if (customInp) customInp.style.display = "none";
  const meta = getMaterialMeta(sel.value, document.getElementById("stType").value);
  if (meta) {
    if (gradeList) {
      const merged = [...new Set([...(meta.defaultGrades || []), ...state.inventory.map(b => b.grade)])];
      gradeList.innerHTML = merged.map(g => `<option value="${esc(g)}">`).join("");
    }
    if (applyDefaults && !document.getElementById("editStockUid").value) {
      document.getElementById("stGrainLock").checked = !!meta.grainLock;
      document.getElementById("stThick").value = formatFractionPlain(meta.defaultThick, 32);
      document.getElementById("stWidth").value = formatFractionPlain(meta.defaultW);
      document.getElementById("stLength").value = formatFractionPlain(meta.defaultL);
      document.getElementById("stSurfacing").value = meta.defaultSurfacing || "S3S";
      applySurfacingEdgeDefaults();
      if (gradeInp && meta.defaultGrades?.length) gradeInp.value = meta.defaultGrades[0];
      const prefix = meta.name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "ST";
      const num = state.inventory.filter(b => b.stockId.startsWith(prefix)).length + 1;
      document.getElementById("stId").value = `${prefix}-${String(num).padStart(2, "0")}`;
    }
  }
  updateCostPreview();
  renderStockModalPreview();
}

function setQuarterThick(inchesVal) {
  const el = document.getElementById("stThick");
  if (el) {
    el.value = formatFractionPlain(inchesVal);
    el.classList.remove("input-invalid");
  }
  updateCostPreview();
  renderStockModalPreview();
}

function updateCostPreview() {
  const mode = document.getElementById("stCostMode")?.value || "unit";
  const costVal = parseFloat(document.getElementById("stCost")?.value) || 0;
  const lbl = document.getElementById("stCostModeLabel");
  const hint = document.getElementById("stCostCalcHint");
  if (lbl) lbl.textContent = mode === "bf" ? "$ per Board Foot (BF)" : "$ per board/sheet";
  if (!hint) return;

  if (mode === "bf") {
    const t = parseFraction(document.getElementById("stThick")?.value) || 0;
    const w = parseFraction(document.getElementById("stWidth")?.value) || 0;
    const l = parseFraction(document.getElementById("stLength")?.value) || 0;
    const bf = (t * w * l) / 144;
    hint.textContent = bf > 0 ? `${bf.toFixed(2)} BF → $${(bf * costVal).toFixed(2)} per board` : "";
  } else {
    hint.textContent = "";
  }
}

function updateStockModalTypeFields(preserveSelection = false) {
  const stType = document.getElementById("stType").value;
  const isBanding = stType === "banding";
  const isSheetLike = stType === "sheet" || stType === "laminate" || stType === "veneer";
  const isSolid = stType === "solid";

  document.getElementById("stWidthLabel").textContent = isBanding ? "Roll Width" : "Width (Across Grain)";
  document.getElementById("stLengthLabel").textContent = isBanding ? (isMetric() ? "Roll Length (mm or cm)" : "Roll Length in Inches (600 = 50')") : "Length (With Grain)";
  document.getElementById("stEdgesWrap").style.display = (isBanding || isSheetLike) ? "none" : "block";
  document.getElementById("stInclusionsWrap").style.display = isBanding ? "none" : "block";
  document.getElementById("quarterThickPills").style.display = isSolid ? "flex" : "none";
  document.getElementById("stCostMode").style.display = isSolid ? "block" : "none";
  if (!isSolid) document.getElementById("stCostMode").value = "unit";

  if (!preserveSelection) {
    populateStockCatalogSelect(stType, "");
    onStockCatalogChange(true);
  }
  updateCostPreview();
  renderStockModalPreview();
}

function setStockModalDrawModeUI(on) {
  stockModalDrawMode = !!on;
  const btn = document.getElementById("stockModalDrawToggleBtn");
  const hint = document.getElementById("stockModalPreviewHint");
  if (btn) {
    btn.textContent = stockModalDrawMode ? "✓ Drawing Mode Active (Done)" : "+ Draw Inclusion on Board";
    btn.classList.toggle("btn-danger", stockModalDrawMode);
  }
  if (hint) {
    hint.innerHTML = stockModalDrawMode
      ? `<strong>Draw Mode Active:</strong> Click and drag directly on the board image to draw a new inclusion zone. Click <strong>Done</strong> when finished to return to Select Mode.`
      : `<strong>Select / Edit Mode:</strong> Click any of the 4 board edges to pick its Edge Profile, drag an inclusion center to move it, or drag its corner handles to resize it. Click <strong>+ Draw Inclusion on Board</strong> to draw a new one.`;
  }
}

function toggleStockModalDrawMode() {
  setStockModalDrawModeUI(!stockModalDrawMode);
  renderStockModalPreview();
}

function cycleModalEdge(side) {
  if (stockModalDrawMode) return;
  const idMap = { top: "edgeTop", bottom: "edgeBottom", left: "edgeLeft", right: "edgeRight" };
  const el = document.getElementById(idMap[side]);
  if (!el) return;
  const order = (side === "left" || side === "right") ? ["straight", "endtrim"] : ["straight", "rough", "trim"];
  el.value = order[(order.indexOf(el.value) + 1) % order.length];
  renderStockModalPreview();
}

function openEditOffcutModal(boardInstanceUid, offcutId, defaultW, defaultH) {
  const proj = getActiveProject();
  const b = proj?.layout?.boards.find(x => x.instanceUid === boardInstanceUid);
  if (!b) return;
  const existing = (proj.offcutEdits && proj.offcutEdits[offcutId]) || {};
  const matchedRem = (b.remnants || []).find(r => r.offcutId === offcutId);
  openStockModal(null, existing.location || (matchedRem && matchedRem.location) || "Offcut Bin", {
    mode: "offcut_edit",
    boardUid: boardInstanceUid,
    board: b,
    offcutId,
    w: existing.length || (matchedRem ? matchedRem.w : defaultW),
    h: existing.width || (matchedRem ? matchedRem.h : defaultH),
    thickness: existing.thickness || (matchedRem ? matchedRem.thickness : b.targetThickness),
    notes: existing.notes || (matchedRem && matchedRem.notes) || `Keeper offcut from ${b.stockId}`,
    keepAways: existing.keepAways || []
  });
}

function markEditingOffcutAsScrap() {
  if (!stockModalContext || stockModalContext.mode !== "offcut_edit") return;
  const proj = getActiveProject();
  proj.offcutEdits = proj.offcutEdits || {};
  proj.offcutEdits[stockModalContext.offcutId] = { markedScrap: true };
  recomputeCutsAndOffcuts();
  saveState();
  closeStockModal();
  renderAll();
}

function openStockModal(editUid, defaultLocation = "", context = null) {
  stockModalContext = context || null;
  setStockModalDrawModeUI(false);

  const ctxBanner = document.getElementById("stockModalContextBanner");
  const scrapBtn = document.getElementById("stockModalMarkScrapBtn");
  const saveBtn = document.getElementById("stockModalSaveBtn");
  if (ctxBanner) ctxBanner.style.display = "none";
  if (scrapBtn) scrapBtn.style.display = "none";
  if (saveBtn) saveBtn.textContent = "Save to Stock Manager";

  if (context && context.mode === "offcut_edit") {
    const b = context.board;
    document.getElementById("stockModalTitle").textContent = `Edit Keeper Offcut: ${context.offcutId}`;
    document.getElementById("editStockUid").value = "";
    document.getElementById("stType").value = b.stockType || "solid";
    populateStockCatalogSelect(b.stockType || "solid", b.species);
    document.getElementById("stId").value = context.offcutId;
    document.getElementById("stGrade").value = b.grade;
    document.getElementById("stThick").value = formatFractionPlain(context.thickness, 32);
    document.getElementById("stWidth").value = formatFractionPlain(context.h);
    document.getElementById("stLength").value = formatFractionPlain(context.w);
    document.getElementById("stQty").value = 1;
    document.getElementById("stSurfacing").value = b.stockType === "solid" ? "S4S" : "Sheet";
    document.getElementById("stStatus").value = "Offcut";
    document.getElementById("stGrainLock").checked = !!b.grainLock;
    document.getElementById("stGrainStyle").value = b.grainStyle || "wavy";
    document.getElementById("stGrainAngle").value = b.grainAngle || 0;
    document.getElementById("stGrainAngleVal").textContent = `${b.grainAngle || 0}°`;
    document.getElementById("edgeBottom").value = "straight";
    document.getElementById("edgeTop").value = "straight";
    document.getElementById("edgeLeft").value = "straight";
    document.getElementById("edgeRight").value = "straight";
    populateLocationDropdowns(defaultLocation || "Offcut Bin");
    document.getElementById("stCostMode").value = "unit";
    document.getElementById("stCost").value = 0;
    document.getElementById("stNotes").value = context.notes || "";
    modalKeepAways = JSON.parse(JSON.stringify(context.keepAways || []));
    updateStockModalTypeFields(true);
    if (ctxBanner) {
      ctxBanner.style.display = "block";
      ctxBanner.innerHTML = `<strong>Optional Offcut Edit:</strong> Adjust actual dimensions, draw newly exposed inclusions, or change rack location for <strong>${esc(context.offcutId)}</strong> before committing to Stock Manager.`;
    }
    if (scrapBtn) scrapBtn.style.display = "inline-flex";
    if (saveBtn) saveBtn.textContent = "Save Offcut Info";
  } else if (context && context.mode === "bought") {
    const item = context.shopItem;
    const prefix = (item.species || "ST").replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "ST";
    const num = state.inventory.filter(b => b.stockId.startsWith(prefix)).length + 1;
    const meta = getMaterialMeta(item.species, item.stockType);
    const surf = item.surfacing || (item.stockType === "solid" ? "S3S" : "Sheet");

    document.getElementById("stockModalTitle").textContent = `Log Purchased Stock: ${item.species}`;
    document.getElementById("editStockUid").value = "";
    document.getElementById("stType").value = item.stockType || "solid";
    populateStockCatalogSelect(item.stockType || "solid", item.species);
    document.getElementById("stId").value = `${prefix}-${String(num).padStart(2, "0")}`;
    document.getElementById("stGrade").value = item.grade || "Standard";
    document.getElementById("stThick").value = formatFractionPlain(item.recThick || item.thickness, 32);
    document.getElementById("stWidth").value = formatFractionPlain(item.recW || 6);
    document.getElementById("stLength").value = formatFractionPlain(item.recL || 96);
    document.getElementById("stQty").value = item.qty || 1;
    document.getElementById("stSurfacing").value = surf;
    applySurfacingEdgeDefaults();
    document.getElementById("stStatus").value = "Available";
    document.getElementById("stGrainLock").checked = meta ? !!meta.grainLock : true;
    document.getElementById("stGrainStyle").value = "wavy";
    document.getElementById("stGrainAngle").value = 0;
    document.getElementById("stGrainAngleVal").textContent = "0°";
    populateLocationDropdowns(defaultLocation || "");
    document.getElementById("stCostMode").value = "unit";
    document.getElementById("stCost").value = "";
    document.getElementById("stNotes").value = `Purchased for ${getActiveProject().name}`;
    modalKeepAways = [];
    updateStockModalTypeFields(true);
    if (ctxBanner) {
      ctxBanner.style.display = "block";
      ctxBanner.innerHTML = `<strong>Logging Store Purchase:</strong> Recommended <strong>${esc(item.summary)}</strong>. Enter actual dimensions, Storage Location, cost, edges, and inclusions — saving will automatically clear your Shopping List shortage.`;
    }
    if (saveBtn) saveBtn.textContent = "✓ Save Stock & Clear Shortage";
  } else if (editUid) {
    const b = state.inventory.find(x => x.uid === editUid);
    if (!b) return;
    document.getElementById("stockModalTitle").textContent = `Edit Stock: ${b.stockId}`;
    document.getElementById("editStockUid").value = b.uid;
    document.getElementById("stType").value = b.stockType || "solid";
    populateStockCatalogSelect(b.stockType || "solid", b.species);
    document.getElementById("stId").value = b.stockId;
    document.getElementById("stGrade").value = b.grade;
    document.getElementById("stThick").value = formatFractionPlain(b.thickness, 32);
    document.getElementById("stWidth").value = formatFractionPlain(b.width);
    document.getElementById("stLength").value = formatFractionPlain(b.length);
    document.getElementById("stQty").value = b.qty;
    document.getElementById("stSurfacing").value = b.surfacing;
    document.getElementById("stStatus").value = b.status;
    document.getElementById("stGrainLock").checked = !!b.grainLock;
    document.getElementById("stGrainStyle").value = b.grainStyle || "wavy";
    document.getElementById("stGrainAngle").value = b.grainAngle || 0;
    document.getElementById("stGrainAngleVal").textContent = `${b.grainAngle || 0}°`;
    document.getElementById("edgeBottom").value = b.edges?.bottom || "straight";
    document.getElementById("edgeTop").value = b.edges?.top || "straight";
    document.getElementById("edgeLeft").value = b.edges?.left || "straight";
    document.getElementById("edgeRight").value = b.edges?.right || "straight";
    populateLocationDropdowns(b.location || "");
    document.getElementById("stCostMode").value = "unit";
    document.getElementById("stCost").value = b.cost || "";
    document.getElementById("stNotes").value = b.notes || "";
    modalKeepAways = JSON.parse(JSON.stringify(b.keepAways || []));
    updateStockModalTypeFields(true);
    if (context && context.mode === "layout_edit") {
      if (ctxBanner) {
        ctxBanner.style.display = "block";
        ctxBanner.innerHTML = `<strong>Editing Stock from Cut Layout:</strong> Saving updates this board in Stock Manager and immediately regenerates your Cut Layout.`;
      }
      if (saveBtn) saveBtn.textContent = "Save & Regenerate Cut Layout";
    }
  } else {
    document.getElementById("stockModalTitle").textContent = "Add Stock Item (Built-In Wood & Sheet Catalog)";
    document.getElementById("editStockUid").value = "";
    document.getElementById("stType").value = "solid";
    document.getElementById("stQty").value = 1;
    document.getElementById("stStatus").value = "Available";
    document.getElementById("stGrainStyle").value = "wavy";
    document.getElementById("stGrainAngle").value = 0;
    document.getElementById("stGrainAngleVal").textContent = "0°";
    const preLoc = defaultLocation || (activeLocationFilter !== "all" && activeLocationFilter !== "__unassigned__" ? activeLocationFilter : "");
    populateLocationDropdowns(preLoc);
    document.getElementById("stCostMode").value = "unit";
    document.getElementById("stCost").value = "";
    document.getElementById("stNotes").value = "";
    modalKeepAways = [];
    updateStockModalTypeFields(false);
  }

  document.querySelectorAll("#stockModal .input-invalid").forEach(el => el.classList.remove("input-invalid"));
  renderModalKeepAways();
  renderStockModalPreview();
  document.getElementById("stockModal").classList.add("open");
}

function closeStockModal() { document.getElementById("stockModal").classList.remove("open"); }

function applySurfacingEdgeDefaults() {
  const surf = document.getElementById("stSurfacing").value;
  if (surf === "S3S") {
    document.getElementById("edgeBottom").value = "straight"; document.getElementById("edgeTop").value = "rough";
    document.getElementById("edgeLeft").value = "endtrim"; document.getElementById("edgeRight").value = "endtrim";
  } else if (surf === "Rough") {
    document.getElementById("edgeBottom").value = "rough"; document.getElementById("edgeTop").value = "rough";
    document.getElementById("edgeLeft").value = "endtrim"; document.getElementById("edgeRight").value = "endtrim";
  } else {
    document.getElementById("edgeBottom").value = "straight"; document.getElementById("edgeTop").value = "straight";
    document.getElementById("edgeLeft").value = "straight"; document.getElementById("edgeRight").value = "straight";
  }
}

function getModalSelectedSpecies() {
  const selVal = document.getElementById("stCatalogSelect")?.value || "";
  if (selVal === "__custom__") return document.getElementById("stSpeciesCustom")?.value.trim() || "Custom Wood";
  return selVal || "Wood";
}

function renderStockModalPreview() {
  const wrap = document.getElementById("stockModalPreviewSvg");
  if (!wrap) return;
  const stType = document.getElementById("stType").value;
  if (stType === "banding") { wrap.innerHTML = ""; return; }

  const draft = {
    stockType: stType,
    species: getModalSelectedSpecies(),
    length: Math.max(4, parseFraction(document.getElementById("stLength").value) || 60),
    width: Math.max(1, parseFraction(document.getElementById("stWidth").value) || 6.5),
    grainLock: document.getElementById("stGrainLock").checked,
    grainStyle: document.getElementById("stGrainStyle")?.value || "wavy",
    grainAngle: Number(document.getElementById("stGrainAngle")?.value) || 0,
    edges: stType === "solid"
      ? { bottom: document.getElementById("edgeBottom").value, top: document.getElementById("edgeTop").value, left: document.getElementById("edgeLeft").value, right: document.getElementById("edgeRight").value }
      : { bottom: "straight", top: "straight", left: "straight", right: "straight" }
  };

  wrap.innerHTML = buildStockModalSVG(draft, modalKeepAways);
  attachStockModalSvgEvents();
}

function attachStockModalSvgEvents() {
  const svg = document.getElementById("stockPreviewBoardSvg");
  if (!svg) return;
  const scale = parseFloat(svg.dataset.scale), pad = parseFloat(svg.dataset.pad), topY = parseFloat(svg.dataset.topy);
  const bLen = parseFloat(svg.dataset.blen), bWid = parseFloat(svg.dataset.bwid);

  const toCoords = (evt) => {
    const rect = svg.getBoundingClientRect();
    return { x: (evt.clientX - rect.left - pad) / scale, y: bWid - (evt.clientY - rect.top - topY) / scale };
  };

  svg.querySelectorAll(".ka-drag-rect").forEach(g => {
    const idx = parseInt(g.dataset.kaIdx, 10);
    let mode = null, offX = 0, offY = 0;

    const updateModalKaVisual = (ka) => {
      const rx = pad + ka.x * scale, ry = topY + (bWid - (ka.y + ka.h)) * scale;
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
      const ka = modalKeepAways[idx]; if (!ka) return;
      const handleEl = e.target.closest(".ka-modal-handle");
      mode = handleEl ? handleEl.dataset.corner : "move";
      const pt = toCoords(e); offX = pt.x - ka.x; offY = pt.y - ka.y;
      g.setPointerCapture(e.pointerId);
    };
    g.onpointermove = (e) => {
      if (!mode) return;
      const ka = modalKeepAways[idx]; if (!ka) return;
      const pt = toCoords(e);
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
      updateModalKaVisual(ka);
    };
    g.onpointerup = () => { if (!mode) return; mode = null; renderModalKeepAways(); renderStockModalPreview(); };
  });

  let startPt = null, previewRect = null;
  svg.onpointerdown = (e) => {
    if (!stockModalDrawMode) return;
    if (e.target.closest(".ka-drag-rect") || e.target.closest(".edge-zone")) return;
    startPt = toCoords(e);
    if (startPt.x < 0 || startPt.x > bLen || startPt.y < 0 || startPt.y > bWid) { startPt = null; return; }
    const tier = document.getElementById("stockModalDrawTier")?.value || "avoid";
    const tm = inclusionTierMeta(tier);
    previewRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    previewRect.setAttribute("fill", tm.color); previewRect.setAttribute("fill-opacity", "0.28");
    previewRect.setAttribute("stroke", tm.color); previewRect.setAttribute("stroke-width", "1.8");
    svg.appendChild(previewRect);
  };
  svg.onpointermove = (e) => {
    if (!startPt || !previewRect) return;
    const cur = toCoords(e);
    const x0 = Math.max(0, Math.min(bLen, Math.min(startPt.x, cur.x))), y0 = Math.max(0, Math.min(bWid, Math.min(startPt.y, cur.y)));
    const x1 = Math.max(0, Math.min(bLen, Math.max(startPt.x, cur.x))), y1 = Math.max(0, Math.min(bWid, Math.max(startPt.y, cur.y)));
    previewRect.setAttribute("x", pad + x0 * scale); previewRect.setAttribute("y", topY + (bWid - y1) * scale);
    previewRect.setAttribute("width", (x1 - x0) * scale); previewRect.setAttribute("height", (y1 - y0) * scale);
  };
  svg.onpointerup = (e) => {
    if (!startPt) return;
    const cur = toCoords(e);
    const x0 = snapVal(Math.max(0, Math.min(bLen, Math.min(startPt.x, cur.x)))), y0 = snapVal(Math.max(0, Math.min(bWid, Math.min(startPt.y, cur.y))));
    const x1 = snapVal(Math.max(0, Math.min(bLen, Math.max(startPt.x, cur.x)))), y1 = snapVal(Math.max(0, Math.min(bWid, Math.max(startPt.y, cur.y))));
    const w = snapVal(x1 - x0), h = snapVal(y1 - y0);
    startPt = null;
    if (w >= 0.3 && h >= 0.3) {
      const tier = document.getElementById("stockModalDrawTier")?.value || "avoid";
      const defLbl = tier === "avoid" ? "Bark Pocket" : tier === "nocut" ? "Epoxy Knot" : "Sapwood";
      modalKeepAways.push({ id: uid("ka"), label: defLbl, tier, x: x0, y: y0, w, h });
      renderModalKeepAways(); renderStockModalPreview();
    } else if (previewRect) previewRect.remove();
  };
}

function renderModalKeepAways() {
  const c = document.getElementById("modalKeepAways");
  if (!c) return;
  if (!modalKeepAways.length) {
    c.innerHTML = `<div class="muted-sm">No inclusions mapped yet — drag on the board preview above or click "+ Add Row Manually".</div>`;
    return;
  }
  const uLbl = typeof getUnitShortLabel === "function" ? getUnitShortLabel() : "in";
  const headerHtml = `
    <div class="ka-cols-header">
      <span>Label</span>
      <span>Inclusion Tier</span>
      <span>X Left (${uLbl})</span>
      <span>Y Bot (${uLbl})</span>
      <span>Len (${uLbl})</span>
      <span>Wid (${uLbl})</span>
      <span></span>
    </div>
  `;
  c.innerHTML = headerHtml + modalKeepAways.map((k, idx) => `
    <div style="display:grid;grid-template-columns:1.1fr 1.6fr 0.7fr 0.7fr 0.7fr 0.7fr auto;gap:6px;margin-bottom:6px;align-items:center;">
      <input type="text" value="${esc(k.label)}" placeholder="Label" oninput="modalKeepAways[${idx}].label=this.value;renderStockModalPreview()" />
      <select onchange="modalKeepAways[${idx}].tier=this.value;renderStockModalPreview()">
        <option value="avoid" ${(k.tier || "avoid") === "avoid" ? "selected" : ""}>Tier 1: Avoid Completely</option>
        <option value="nocut" ${k.tier === "nocut" ? "selected" : ""}>Tier 2: OK Inside / No Cut</option>
        <option value="ok" ${k.tier === "ok" ? "selected" : ""}>Tier 3: OK &amp; Cut OK</option>
      </select>
      <input type="text" class="dim-input" data-allow-zero="true" value="${formatFractionPlain(k.x)}" placeholder="X" onchange="if(validateDimField(this,true)){modalKeepAways[${idx}].x=parseFraction(this.value);renderStockModalPreview();}" />
      <input type="text" class="dim-input" data-allow-zero="true" value="${formatFractionPlain(k.y)}" placeholder="Y" onchange="if(validateDimField(this,true)){modalKeepAways[${idx}].y=parseFraction(this.value);renderStockModalPreview();}" />
      <input type="text" class="dim-input" value="${formatFractionPlain(k.w)}" placeholder="Len" onchange="if(validateDimField(this,true)){modalKeepAways[${idx}].w=parseFraction(this.value);renderStockModalPreview();}" />
      <input type="text" class="dim-input" value="${formatFractionPlain(k.h)}" placeholder="Wid" onchange="if(validateDimField(this,true)){modalKeepAways[${idx}].h=parseFraction(this.value);renderStockModalPreview();}" />
      <button class="btn btn-ghost btn-sm" onclick="modalKeepAways.splice(${idx},1);renderModalKeepAways();renderStockModalPreview()">✕</button>
    </div>
  `).join("");
}

function addKeepAwayRow() {
  const tier = document.getElementById("stockModalDrawTier")?.value || "avoid";
  modalKeepAways.push({ id: uid("ka"), label: "Inclusion", tier, x: 10, y: 1, w: 4, h: 2 });
  renderModalKeepAways(); renderStockModalPreview();
}

function saveStockFromModal() {
  if (!validateDimField(document.getElementById("stThick"), true) || !validateDimField(document.getElementById("stWidth"), true) || !validateDimField(document.getElementById("stLength"), true)) return;

  const editUid = document.getElementById("editStockUid").value;
  const stType = document.getElementById("stType").value;
  const existing = editUid ? state.inventory.find(x => x.uid === editUid) : null;

  const selVal = document.getElementById("stCatalogSelect").value;
  const species = getModalSelectedSpecies();
  const grainLock = document.getElementById("stGrainLock").checked;
  if (selVal === "__custom__") registerCustomMaterial(species, stType, grainLock);

  const thick = parseFraction(document.getElementById("stThick").value);
  const wid = parseFraction(document.getElementById("stWidth").value);
  const len = parseFraction(document.getElementById("stLength").value);
  const rawCost = parseFloat(document.getElementById("stCost").value) || 0;
  const costMode = document.getElementById("stCostMode").value;
  const finalCost = (stType === "solid" && costMode === "bf") ? +(((thick * wid * len) / 144) * rawCost).toFixed(2) : rawCost;

  const item = {
    uid: editUid || uid("st"),
    stockId: document.getElementById("stId").value.trim() || `ST-${state.inventory.length + 1}`,
    stockType: stType, species, grade: document.getElementById("stGrade").value.trim() || "Standard",
    thickness: thick, width: wid, length: len,
    qty: Math.max(1, parseInt(document.getElementById("stQty").value, 10) || 1),
    surfacing: document.getElementById("stSurfacing").value,
    status: document.getElementById("stStatus").value,
    reservedForProjectId: existing ? existing.reservedForProjectId : null,
    grainLock,
    grainStyle: document.getElementById("stGrainStyle")?.value || "wavy",
    grainAngle: Number(document.getElementById("stGrainAngle")?.value) || 0,
    edges: stType === "solid"
      ? { bottom: document.getElementById("edgeBottom").value, top: document.getElementById("edgeTop").value, left: document.getElementById("edgeLeft").value, right: document.getElementById("edgeRight").value }
      : { bottom: "straight", top: "straight", left: "straight", right: "straight" },
    keepAways: stType === "banding" ? [] : modalKeepAways,
    location: (document.getElementById("stLocation").value || "").trim(),
    cost: finalCost, notes: document.getElementById("stNotes").value.trim()
  };

  const ctx = stockModalContext;
  stockModalContext = null;

  if (ctx && ctx.mode === "offcut_edit") {
    const proj = getActiveProject();
    proj.offcutEdits = proj.offcutEdits || {};
    proj.offcutEdits[ctx.offcutId] = {
      length: item.length,
      width: item.width,
      thickness: item.thickness,
      location: item.location || "Offcut Bin",
      notes: item.notes,
      keepAways: item.keepAways,
      markedScrap: false
    };
    recomputeCutsAndOffcuts();
    saveState(); closeStockModal(); renderAll();
    return;
  }

  if (editUid) {
    const idx = state.inventory.findIndex(x => x.uid === editUid);
    if (idx >= 0) state.inventory[idx] = item;
  } else {
    state.inventory.unshift(item);
  }

  if (ctx && ctx.mode === "bought") {
    const proj = getActiveProject();
    if (proj.sourcingMode === "specific") {
      proj.selectedStockUids = proj.selectedStockUids || [];
      proj.selectedStockUids.push(item.uid);
    }
    let resumedDeferred = false;
    if (proj.production?.snapshotLocked && item.stockType !== "banding") {
      resumedDeferred = resumeDeferredPartsWithNewStock(item);
    }
    saveState(); closeStockModal();
    if (proj.production?.snapshotLocked) {
      renderAll();
      alert(resumedDeferred ? `Added ${item.stockId} to Stock Manager and injected deferred cuts into Production Mode!` : `Added ${item.stockId} to Stock Manager.`);
    } else {
      runOptimizer(false, true);
      alert(`Added ${item.stockId} to Stock Manager and cleared the Shopping List shortage!`);
    }
    return;
  }

  if (ctx && ctx.mode === "layout_edit") {
    saveState(); closeStockModal();
    runOptimizer(true, true);
    return;
  }

  saveState(); closeStockModal(); renderAll();
}

function deleteStock(id) {
  if (!confirm("Remove this stock item from Stock Manager?")) return;
  state.inventory = state.inventory.filter(b => b.uid !== id);
  saveState(); renderAll();
}

function clearUsedStock() {
  state.inventory = state.inventory.filter(b => b.status !== "Used");
  saveState(); renderAll();
}

// --- BANDSAW RESAW HELPER ---
function openResawModal(stockUid) {
  const b = state.inventory.find(x => x.uid === stockUid);
  if (!b) return;
  document.getElementById("resawStockUid").value = b.uid;
  document.getElementById("resawKerf").value = formatFractionPlain(state.shop.bandSaw.kerf || 0.03125, 32);
  document.getElementById("resawPlanerLoss").value = formatFractionPlain(0.0625, 32);
  document.getElementById("resawSlices").value = "2";
  const heightWarn = b.width > state.shop.bandSaw.maxDepth ? `<div style="color:var(--danger);font-weight:700;margin-top:4px;">⚠ Board width (${formatFraction(b.width)}) exceeds Bandsaw max resaw height (${formatFraction(state.shop.bandSaw.maxDepth)}).</div>` : "";
  document.getElementById("resawSourceInfo").innerHTML = `<strong>Source Board:</strong> ${esc(b.stockId)} — ${esc(b.species)} ${esc(b.grade)} (${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)})${heightWarn}`;
  updateResawPreview();
  document.getElementById("resawModal").classList.add("open");
}
function closeResawModal() { document.getElementById("resawModal").classList.remove("open"); }

function updateResawPreview() {
  const b = state.inventory.find(x => x.uid === document.getElementById("resawStockUid").value);
  if (!b) return;
  const slices = parseInt(document.getElementById("resawSlices").value, 10) || 2;
  const kerf = parseFraction(document.getElementById("resawKerf").value) || 0.03125;
  const planerLoss = parseFraction(document.getElementById("resawPlanerLoss").value) || 0;
  const totalKerf = kerf * (slices - 1);
  const rawSliceT = (b.thickness - totalKerf) / slices;
  const cleanSliceT = Math.max(0, snapVal(rawSliceT - planerLoss, 32));
  document.getElementById("resawResultPreview").innerHTML = `
    <div style="font-size:13px;">
      <strong>Result:</strong> Creates <strong>${slices} bookmatched boards</strong> (${esc(b.stockId)}-RS1 … -RS${slices})<br/>
      • Raw off bandsaw: <strong>${formatFraction(rawSliceT, 32)}</strong> each • After Planer cleanup: <strong>${formatFraction(cleanSliceT, 16)}</strong> thick × ${formatFraction(b.width)} × ${formatFraction(b.length)}
    </div>
  `;
}

function executeResaw() {
  if (!validateDimField(document.getElementById("resawKerf"), true) || !validateDimField(document.getElementById("resawPlanerLoss"), true)) return;
  const b = state.inventory.find(x => x.uid === document.getElementById("resawStockUid").value);
  if (!b) return;
  const slices = parseInt(document.getElementById("resawSlices").value, 10) || 2;
  const kerf = parseFraction(document.getElementById("resawKerf").value) || 0.03125;
  const planerLoss = parseFraction(document.getElementById("resawPlanerLoss").value) || 0;
  const cleanSliceT = snapVal((b.thickness - kerf * (slices - 1)) / slices - planerLoss, 16);
  if (cleanSliceT < 0.125) { alert("Resulting slice thickness is too thin."); return; }

  if ((b.qty || 1) > 1) b.qty -= 1; else b.status = "Used";
  for (let i = 1; i <= slices; i++) {
    state.inventory.unshift({
      uid: uid("st"), stockId: `${b.stockId}-RS${i}`, stockType: "solid", species: b.species, grade: b.grade,
      thickness: cleanSliceT, width: b.width, length: b.length, qty: 1, surfacing: b.surfacing, grainLock: b.grainLock,
      status: "Available", reservedForProjectId: null, location: b.location || "Resawn Stack",
      cost: b.cost ? +(b.cost / slices).toFixed(2) : 0, notes: `Bookmatched slice ${i}/${slices} resawn from ${b.stockId}`,
      edges: JSON.parse(JSON.stringify(b.edges)), keepAways: JSON.parse(JSON.stringify(b.keepAways || []))
    });
  }
  closeResawModal(); saveState(); renderInventory();
  alert(`Created ${slices} resawn boards (${formatFraction(cleanSliceT)} thick) in Stock Manager!`);
}

// =========================================================================
// 9. MY SHOP (MULTI-BLADE RACKS + TRACK RAIL WIDTH + GENERIC PRESETS)
// =========================================================================
function renderBladeRackHTML(sawKey, blades) {
  const rows = (blades || []).map((bl, idx) => `
    <div class="blade-row">
      <input type="text" value="${esc(bl.name)}" placeholder="Blade name (e.g. 80T Fine)" onchange="updateSawBlade('${sawKey}',${idx},'name',this.value)" />
      <input type="text" class="dim-input" value="${formatFractionPlain(bl.kerf, 32)}" title="Blade Kerf" onchange="updateSawBladeKerf('${sawKey}',${idx},this)" />
      <select onchange="updateSawBlade('${sawKey}',${idx},'specialty',this.value)">
        <option value="rip" ${bl.specialty === "rip" ? "selected" : ""}>Solid Rip</option>
        <option value="combo" ${bl.specialty === "combo" ? "selected" : ""}>General / Combo</option>
        <option value="finish" ${bl.specialty === "finish" ? "selected" : ""}>Fine Finish / Ply</option>
        <option value="laminate" ${bl.specialty === "laminate" ? "selected" : ""}>Laminate / Melamine</option>
        <option value="resaw" ${bl.specialty === "resaw" ? "selected" : ""}>Resaw / Curve</option>
      </select>
      <button class="btn btn-ghost btn-sm" onclick="deleteSawBlade('${sawKey}',${idx})" ${(blades || []).length <= 1 ? "disabled" : ""}>✕</button>
    </div>
  `).join("");

  return `
    <div class="blade-rack-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:11.5px;font-weight:800;color:var(--muted);text-transform:uppercase;">Blade Rack (Auto-Selected by Material) <span class="help-q" data-help="sawBlades">?</span></span>
        <button class="btn btn-sm" onclick="addSawBlade('${sawKey}')">+ Add Blade</button>
      </div>
      ${rows}
    </div>
  `;
}

function flagShopChangedIfNeeded() {
  const proj = getActiveProject();
  if (proj && proj.layout && proj.workflow?.layoutGenerated && !proj.production?.snapshotLocked) {
    const b = document.getElementById("shopChangedBanner");
    if (b) b.style.display = "block";
    proj.workflow.layoutAccepted = false;
    proj.workflow.cutListFinalized = false;
    recomputeCutsAndOffcuts();
    updateWorkflowBarUI();
  }
}

function addSawBlade(sawKey) {
  state.shop[sawKey].blades = state.shop[sawKey].blades || [];
  state.shop[sawKey].blades.push({ id: uid("bl"), name: "New Blade", kerf: state.shop[sawKey].kerf || 0.125, specialty: "combo" });
  flagShopChangedIfNeeded();
  saveState();
  renderShopTab();
}

function updateSawBlade(sawKey, idx, field, val) {
  if (!state.shop[sawKey]?.blades?.[idx]) return;
  state.shop[sawKey].blades[idx][field] = val;
  flagShopChangedIfNeeded();
  saveState();
}

function updateSawBladeKerf(sawKey, idx, inputEl) {
  if (!validateDimField(inputEl, true)) { renderShopTab(); return; }
  if (!state.shop[sawKey]?.blades?.[idx]) return;
  state.shop[sawKey].blades[idx].kerf = parseFraction(inputEl.value) || 0.125;
  flagShopChangedIfNeeded();
  saveState();
  renderShopTab();
}

function deleteSawBlade(sawKey, idx) {
  const arr = state.shop[sawKey]?.blades;
  if (!arr || arr.length <= 1) return;
  arr.splice(idx, 1);
  flagShopChangedIfNeeded();
  saveState();
  renderShopTab();
}

function renderRouterBitRackHTML(bits) {
  const u = getUnitShortLabel();
  const rows = (bits || []).map((bt, idx) => `
    <div class="blade-row">
      <input type="text" value="${esc(bt.name)}" placeholder='Bit name (e.g. 1/2" Spiral Flush-Trim)' onchange="updateRouterBit(${idx},'name',this.value)" />
      <input type="text" class="dim-input" value="${formatFractionPlain(bt.diameter, 32)}" title="Bit Diameter (${u})" onchange="updateRouterBitDiam(${idx},this)" />
      <select onchange="updateRouterBit(${idx},'profile',this.value)">
        <option value="Flush-Trim" ${bt.profile === "Flush-Trim" ? "selected" : ""}>Flush-Trim</option>
        <option value="Edge Profile" ${bt.profile === "Edge Profile" ? "selected" : ""}>Edge Profile</option>
        <option value="Dado / Groove" ${bt.profile === "Dado / Groove" ? "selected" : ""}>Dado / Groove</option>
        <option value="Chamfer" ${bt.profile === "Chamfer" ? "selected" : ""}>Chamfer / Bevel</option>
        <option value="Rabbet / Joinery" ${bt.profile === "Rabbet / Joinery" ? "selected" : ""}>Rabbet / Joinery</option>
      </select>
      <button class="btn btn-ghost btn-sm" onclick="deleteRouterBit(${idx})" ${(bits || []).length <= 1 ? "disabled" : ""}>✕</button>
    </div>
  `).join("");

  return `
    <div class="blade-rack-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:11.5px;font-weight:800;color:var(--muted);text-transform:uppercase;">Router Bit Rack (Diam in ${u})</span>
        <button class="btn btn-sm" onclick="addRouterBit()">+ Add Bit</button>
      </div>
      ${rows}
    </div>
  `;
}

function addRouterBit() {
  state.shop.optional.router.bits = state.shop.optional.router.bits || [];
  state.shop.optional.router.bits.push({ id: uid("rb"), name: "New Router Bit", diameter: 0.25, profile: "Edge Profile" });
  saveState(); renderShopTab();
}
function updateRouterBit(idx, field, val) {
  if (!state.shop.optional.router.bits?.[idx]) return;
  state.shop.optional.router.bits[idx][field] = val;
  saveState();
}
function updateRouterBitDiam(idx, inputEl) {
  if (!validateDimField(inputEl, true)) { renderShopTab(); return; }
  if (!state.shop.optional.router.bits?.[idx]) return;
  state.shop.optional.router.bits[idx].diameter = parseFraction(inputEl.value) || 0.25;
  saveState(); renderShopTab();
}
function deleteRouterBit(idx) {
  const arr = state.shop.optional.router.bits;
  if (!arr || arr.length <= 1) return;
  arr.splice(idx, 1);
  saveState(); renderShopTab();
}

function renderShopTab() {
  const s = state.shop;
  const u = getUnitShortLabel();
  const uTag = `<span class="unit-tag">(${u})</span>`;
  const coreGrid = document.getElementById("shopCoreToolsGrid");
  const optGrid = document.getElementById("shopOptionalToolsGrid");
  if (!coreGrid) return;

  coreGrid.innerHTML = `
    <div class="saw-card table">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Table Saw</strong>
        <label class="inline-check"><input type="checkbox" ${s.tableSaw.enabled ? "checked" : ""} onchange="updateShop('tableSaw','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.tableSaw.name)}" placeholder='10" Table Saw' onchange="updateShop('tableSaw','name',this.value)" /></div>
      <div class="grid-2" style="margin-bottom:8px;">
        <div><label>Max Rip Width ${uTag} <span class="help-q" data-help="tableMaxRip">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.tableSaw.maxRip)}" onchange="updateShopFrac('tableSaw','maxRip',this)" /></div>
        <div><label>Max Depth (90°) ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.tableSaw.maxDepth)}" onchange="updateShopFrac('tableSaw','maxDepth',this)" /></div>
      </div>
      <div class="grid-2">
        <div><label>Min Safe Rip Width ${uTag} <span class="help-q" data-help="tableMinSafeRip">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.tableSaw.minSafeRip)}" onchange="updateShopFrac('tableSaw','minSafeRip',this)" /></div>
        <div><label>Max Safe Rip Length ${uTag} <span class="help-q" data-help="tableMaxSafeLen">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.tableSaw.maxSafeBoardLen)}" onchange="updateShopFrac('tableSaw','maxSafeBoardLen',this)" /></div>
      </div>
      ${renderBladeRackHTML("tableSaw", s.tableSaw.blades)}
    </div>

    <div class="saw-card track">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Track Saw</strong>
        <label class="inline-check"><input type="checkbox" ${s.trackSaw.enabled ? "checked" : ""} onchange="updateShop('trackSaw','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.trackSaw.name)}" placeholder="Plunge Track Saw" onchange="updateShop('trackSaw','name',this.value)" /></div>
      <div class="grid-3">
        <div><label>Track Length ${uTag} <span class="help-q" data-help="trackLength">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.trackSaw.maxLength)}" onchange="updateShopFrac('trackSaw','maxLength',this)" /></div>
        <div><label>Track Rail Width ${uTag} <span class="help-q" data-help="trackRailWidth">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.trackSaw.railWidth || 7.25)}" onchange="updateShopFrac('trackSaw','railWidth',this)" /></div>
        <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.trackSaw.maxDepth)}" onchange="updateShopFrac('trackSaw','maxDepth',this)" /></div>
      </div>
      ${renderBladeRackHTML("trackSaw", s.trackSaw.blades)}
    </div>

    <div class="saw-card miter">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Sliding Miter Saw</strong>
        <label class="inline-check"><input type="checkbox" ${s.miterSaw.enabled ? "checked" : ""} onchange="updateShop('miterSaw','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.miterSaw.name)}" placeholder='10" Sliding Miter Saw' onchange="updateShop('miterSaw','name',this.value)" /></div>
      <div class="grid-2">
        <div><label>Max Crosscut Width ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.miterSaw.maxWidth)}" onchange="updateShopFrac('miterSaw','maxWidth',this)" /></div>
        <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.miterSaw.maxDepth)}" onchange="updateShopFrac('miterSaw','maxDepth',this)" /></div>
      </div>
      ${renderBladeRackHTML("miterSaw", s.miterSaw.blades)}
    </div>

    <div class="saw-card band">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Bandsaw</strong>
        <label class="inline-check"><input type="checkbox" ${s.bandSaw.enabled ? "checked" : ""} onchange="updateShop('bandSaw','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.bandSaw.name)}" placeholder='10" Bandsaw' onchange="updateShop('bandSaw','name',this.value)" /></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div><label>Max Throat Width ${uTag} <span class="help-q" data-help="bandThroat">?</span></label><input type="text" class="dim-input" value="${formatFractionPlain(s.bandSaw.maxThroat)}" onchange="updateShopFrac('bandSaw','maxThroat',this)" /></div>
        <div><label>Max Cut / Resaw Height ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.bandSaw.maxDepth)}" onchange="updateShopFrac('bandSaw','maxDepth',this)" /></div>
      </div>
      ${renderBladeRackHTML("bandSaw", s.bandSaw.blades)}
    </div>

    <div class="saw-card planer">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Thickness Planer</strong>
        <label class="inline-check"><input type="checkbox" ${s.planer.enabled ? "checked" : ""} onchange="updateShop('planer','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.planer.name)}" placeholder='12-1/2" Thickness Planer' onchange="updateShop('planer','name',this.value)" /></div>
      <div class="grid-4">
        <div><label>Max Width ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.planer.maxWidth)}" onchange="updateShopFrac('planer','maxWidth',this)" /></div>
        <div><label>Min Length ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.planer.minLength)}" onchange="updateShopFrac('planer','minLength',this)" /></div>
        <div><label>Max Thick ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.planer.maxThick)}" onchange="updateShopFrac('planer','maxThick',this)" /></div>
        <div><label>Snipe ${uTag} <span class="help-q" data-help="planerSnipe">?</span></label><input type="text" class="dim-input" data-allow-zero="true" value="${formatFractionPlain(s.planer.snipeMargin)}" onchange="updateShopFrac('planer','snipeMargin',this)" /></div>
      </div>
      <div style="margin-top:8px;">
        <label class="inline-check">
          <input type="checkbox" ${s.planer.millWholeBoardFirst ? "checked" : ""} onchange="updateShop('planer','millWholeBoardFirst',this.checked)" />
          Mill Entire Board Before Cutting (Prevents Snipe &amp; Logs Planed Offcuts) <span class="help-q" data-help="planerWholeBoard">?</span>
        </label>
      </div>
    </div>

    <div class="saw-card jointer">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Jointer (Dedicated Milling Profile)</strong>
        <label class="inline-check"><input type="checkbox" ${s.jointer.enabled ? "checked" : ""} onchange="updateShop('jointer','enabled',this.checked)" /> Enabled</label>
      </div>
      <div style="margin-bottom:8px;"><label>Machine Name</label><input type="text" value="${esc(s.jointer.name)}" placeholder='4" Jointer' onchange="updateShop('jointer','name',this.value)" /></div>
      <div class="grid-4" style="margin-bottom:8px;">
        <div><label>Max Bed W ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.jointer.maxWidth)}" onchange="updateShopFrac('jointer','maxWidth',this)" /></div>
        <div><label>Max Pass ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.jointer.maxPass, 32)}" onchange="updateShopFrac('jointer','maxPass',this)" /></div>
        <div><label>Min Len ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.jointer.minLength)}" onchange="updateShopFrac('jointer','minLength',this)" /></div>
        <div><label>Max Safe L ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.jointer.maxSafeLength)}" onchange="updateShopFrac('jointer','maxSafeLength',this)" /></div>
      </div>
      <div class="grid-2">
        <div><label>Edge-Jointing Allowance ${uTag} <span class="help-q" data-help="jointerEdgeAllow">?</span></label><input type="text" class="dim-input" data-allow-zero="true" value="${formatFractionPlain(s.jointer.edgeAllowance, 32)}" onchange="updateShopFrac('jointer','edgeAllowance',this)" /></div>
        <div>
          <label>Default Glue-Edge Policy <span class="help-q" data-help="jointerGlueRule">?</span></label>
          <select onchange="updateShop('jointer','defaultGlueEdgeRule',this.value)">
            <option value="auto" ${s.jointer.defaultGlueEdgeRule === "auto" ? "selected" : ""}>Auto by Saw (Table/Track Ready; Bandsaw Jointed)</option>
            <option value="always" ${s.jointer.defaultGlueEdgeRule === "always" ? "selected" : ""}>Always Joint Glue Edges</option>
            <option value="skip" ${s.jointer.defaultGlueEdgeRule === "skip" ? "selected" : ""}>Skip Jointing</option>
          </select>
        </div>
      </div>
    </div>
  `;

  if (optGrid) {
    const o = s.optional;
    optGrid.innerHTML = `
      <div class="saw-card hand">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <strong>Router &amp; Multi-Bit Rack <span class="help-q" data-help="handFlushTrim">?</span></strong>
          <label class="inline-check"><input type="checkbox" ${o.router.enabled ? "checked" : ""} onchange="updateOptShop('router','enabled',this.checked)" /> Enable</label>
        </div>
        <div class="grid-2" style="margin-bottom:6px;">
          <div><label>Router / Table Name</label><input type="text" value="${esc(o.router.name)}" onchange="updateOptShop('router','name',this.value)" /></div>
          <div><label>Collet Size(s)</label><input type="text" value="${esc(o.router.colletSize || '')}" placeholder='1/4" &amp; 1/2"' onchange="updateOptShop('router','colletSize',this.value)" /></div>
        </div>
        ${renderRouterBitRackHTML(o.router.bits)}
      </div>

      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <strong>Hand Finish Saws (Optional Reference)</strong>
          <label class="inline-check"><input type="checkbox" ${s.handTools.enabled ? "checked" : ""} onchange="updateShop('handTools','enabled',this.checked)" /> Enable</label>
        </div>
        <div class="grid-3">
          <div><label>Flush-Cut Pull Saw</label><input type="text" value="${esc(s.handTools.pullSawName)}" onchange="updateShop('handTools','pullSawName',this.value)" /></div>
          <div><label>Finish Saw</label><input type="text" value="${esc(s.handTools.finishSawName)}" onchange="updateShop('handTools','finishSawName',this.value)" /></div>
          <div><label>Pull Saw Kerf ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(s.handTools.pullSawKerf, 32)}" onchange="updateShopFrac('handTools','pullSawKerf',this)" /></div>
        </div>
      </div>

      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Table Saw Crosscut Sled</strong><label class="inline-check"><input type="checkbox" ${o.crosscutSled.enabled ? "checked" : ""} onchange="updateOptShop('crosscutSled','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-2">
          <div><label>Max Crosscut Width ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.crosscutSled.maxWidth)}" onchange="updateOptShopFrac('crosscutSled','maxWidth',this)" /></div>
          <div><label>Max Cut Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.crosscutSled.maxDepth)}" onchange="updateOptShopFrac('crosscutSled','maxDepth',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Handheld Circular Saw + Guide</strong><label class="inline-check"><input type="checkbox" ${o.circularSaw.enabled ? "checked" : ""} onchange="updateOptShop('circularSaw','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-3">
          <div><label>Guide Length ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.circularSaw.maxLength)}" onchange="updateOptShopFrac('circularSaw','maxLength',this)" /></div>
          <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.circularSaw.maxDepth)}" onchange="updateOptShopFrac('circularSaw','maxDepth',this)" /></div>
          <div><label>Kerf ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.circularSaw.kerf, 32)}" onchange="updateOptShopFrac('circularSaw','kerf',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Vertical Panel Saw</strong><label class="inline-check"><input type="checkbox" ${o.panelSaw.enabled ? "checked" : ""} onchange="updateOptShop('panelSaw','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-3">
          <div><label>Max Sheet W ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.panelSaw.maxWidth)}" onchange="updateOptShopFrac('panelSaw','maxWidth',this)" /></div>
          <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.panelSaw.maxDepth)}" onchange="updateOptShopFrac('panelSaw','maxDepth',this)" /></div>
          <div><label>Kerf ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.panelSaw.kerf, 32)}" onchange="updateOptShopFrac('panelSaw','kerf',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Radial Arm Saw</strong><label class="inline-check"><input type="checkbox" ${o.radialArmSaw.enabled ? "checked" : ""} onchange="updateOptShop('radialArmSaw','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-3">
          <div><label>Max Crosscut W ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.radialArmSaw.maxWidth)}" onchange="updateOptShopFrac('radialArmSaw','maxWidth',this)" /></div>
          <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.radialArmSaw.maxDepth)}" onchange="updateOptShopFrac('radialArmSaw','maxDepth',this)" /></div>
          <div><label>Kerf ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.radialArmSaw.kerf, 32)}" onchange="updateOptShopFrac('radialArmSaw','kerf',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Drum / Wide-Belt Sander</strong><label class="inline-check"><input type="checkbox" ${o.drumSander.enabled ? "checked" : ""} onchange="updateOptShop('drumSander','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-2">
          <div><label>Max Sanding W ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.drumSander.maxWidth)}" onchange="updateOptShopFrac('drumSander','maxWidth',this)" /></div>
          <div><label>Min Thick ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.drumSander.minThick, 32)}" onchange="updateOptShopFrac('drumSander','minThick',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Router Flattening Sled</strong><label class="inline-check"><input type="checkbox" ${o.routerSled.enabled ? "checked" : ""} onchange="updateOptShop('routerSled','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-2">
          <div><label>Max Slab W ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.routerSled.maxWidth)}" onchange="updateOptShopFrac('routerSled','maxWidth',this)" /></div>
          <div><label>Max Slab L ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.routerSled.maxLength)}" onchange="updateOptShopFrac('routerSled','maxLength',this)" /></div>
        </div>
      </div>
      <div class="saw-card optional" style="grid-column:1 / -1;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Custom Saw / Specialty Machine</strong><label class="inline-check"><input type="checkbox" ${o.customTool.enabled ? "checked" : ""} onchange="updateOptShop('customTool','enabled',this.checked)" /> Enable</label></div>
        <div class="grid-4">
          <div><label>Tool Name</label><input type="text" value="${esc(o.customTool.name)}" onchange="updateOptShop('customTool','name',this.value)" /></div>
          <div><label>Max Width ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.customTool.maxWidth)}" onchange="updateOptShopFrac('customTool','maxWidth',this)" /></div>
          <div><label>Max Depth ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.customTool.maxDepth)}" onchange="updateOptShopFrac('customTool','maxDepth',this)" /></div>
          <div><label>Kerf ${uTag}</label><input type="text" class="dim-input" value="${formatFractionPlain(o.customTool.kerf, 32)}" onchange="updateOptShopFrac('customTool','kerf',this)" /></div>
        </div>
      </div>
    `;
  }
}

function toggleOptionalToolsDrawer() {
  const wrap = document.getElementById("shopOptionalToolsWrap");
  if (wrap) wrap.style.display = wrap.style.display === "none" ? "block" : "none";
}

function updateShop(tool, key, val) {
  state.shop[tool][key] = val;
  flagShopChangedIfNeeded();
  saveState();
  populateThicknessOptions();
}
function updateShopFrac(tool, key, inputEl) {
  if (!validateDimField(inputEl, true)) { renderShopTab(); return; }
  state.shop[tool][key] = parseFraction(inputEl.value);
  flagShopChangedIfNeeded();
  saveState();
  renderShopTab();
  populateThicknessOptions();
}
function updateOptShop(tool, key, val) { state.shop.optional[tool][key] = val; flagShopChangedIfNeeded(); saveState(); }
function updateOptShopFrac(tool, key, inputEl) {
  if (!validateDimField(inputEl, true)) { renderShopTab(); return; }
  state.shop.optional[tool][key] = parseFraction(inputEl.value);
  flagShopChangedIfNeeded();
  saveState();
  renderShopTab();
}
function loadFullGenericShopPreset() {
  state.shop = getFullGenericShopPreset();
  flagShopChangedIfNeeded(); saveState(); renderShopTab(); populateThicknessOptions();
}
function loadBasicGenericShopPreset() {
  state.shop = getBasicGenericShopPreset();
  flagShopChangedIfNeeded(); saveState(); renderShopTab(); populateThicknessOptions();
}
function resetBlankShop() {
  if (!confirm("Disable all shop tools?")) return;
  state.shop = getBlankShopPreset();
  flagShopChangedIfNeeded(); saveState(); renderShopTab(); populateThicknessOptions();
}

// =========================================================================
// 10. CUSTOM PRINT BUILDER (MONOCHROME CUTFLOW SHOP SHEETS)
// =========================================================================
function openPrintModal() { document.getElementById("printModal").classList.add("open"); }
function closePrintModal() { document.getElementById("printModal").classList.remove("open"); }
function printMasterPartsKeyOnly() { renderPrintDocument({ masterKey: true, diagrams: false, cutList: false, shopping: false, labels: false }); window.print(); }
function printPartLabelsOnly() { renderPrintDocument({ masterKey: false, diagrams: false, cutList: false, shopping: false, labels: true }); window.print(); }

function executeCustomPrint() {
  const opts = {
    masterKey: document.getElementById("prMasterKey").checked,
    diagrams: document.getElementById("prDiagrams").checked,
    cutList: document.getElementById("prCutList").checked,
    shopping: document.getElementById("prShopping").checked,
    labels: document.getElementById("prLabels").checked
  };
  closePrintModal();
  renderPrintDocument(opts);
  window.print();
}

function renderPrintDocument(opts) {
  const proj = getActiveProject();
  const area = document.getElementById("printArea");
  if (!area) return;

  const dateStr = new Date().toLocaleDateString();
  const unitLabel = isMetric() ? (getUnitSystem() === "metric_cm" ? "Metric (cm)" : "Metric (mm)") : `Imperial (1/${getImperialDenom()}")`;

  let html = `
    <div class="print-header">
      <div>
        <h1 style="margin:0;font-size:18pt;">${esc(proj.name)}</h1>
        <div style="font-size:9.5pt;">CutFlow v2.2 Shop Sheet • Units: ${unitLabel}</div>
      </div>
      <div style="font-size:9.5pt;text-align:right;">Printed: ${dateStr}</div>
    </div>
  `;

  if (opts.masterKey) {
    const rows = (proj.parts || []).map(p => {
      const core = computeCoreCutDimensions(p, proj);
      const [sp, gr] = (p.materialKey || "").split("|");
      const extras = [];
      if (p.gluedPanel) extras.push(`Glued Panel (${p.panelOptions?.widthMode === "equal" ? "Equal" : "Max-W"})`);
      if (p.edgeTrim?.enabled) {
        const ed = [];
        if (p.edgeTrim.edges.front) ed.push("Front"); if (p.edgeTrim.edges.back) ed.push("Back"); if (p.edgeTrim.edges.left) ed.push("Left"); if (p.edgeTrim.edges.right) ed.push("Right");
        extras.push(`${p.edgeTrim.type === "solid" ? `${formatFraction(p.edgeTrim.thickness)} Solid` : "Banding"} (${ed.join(", ")})`);
      }
      if (p.surface?.enabled) extras.push(`${p.surface.faces.toUpperCase()}: ${(p.surface.materialKey || "").replace("|", " ")} (+${formatFraction(p.surface.overhangPerSide)}/side)`);
      const srcIds = new Set();
      (proj.layout?.boards || []).forEach(b => b.placements.forEach(pl => { if (pl.parentPartUid === p.uid || pl.parentDesignator === p.designator || pl.designator === p.designator) srcIds.add(b.stockId); }));

      return `
        <tr>
          <td style="text-align:center;">☐</td><td><strong>${esc(p.designator)}</strong></td>
          <td><strong>${esc(p.description)}</strong>${p.notes ? `<br/><em>${esc(p.notes)}</em>` : ""}</td>
          <td>${esc(sp)} ${esc(gr || "")}${p.grainGroup ? ` (${esc(p.grainGroup)})` : ""}</td>
          <td>${formatFraction(p.thickness)} × ${formatFraction(p.length)} × ${formatFraction(p.width)}</td>
          <td>${formatFraction(core.coreLen)} × ${formatFraction(core.coreWid)}</td>
          <td style="text-align:center;">${p.qty}</td><td>${esc(extras.join(" • ") || "—")}</td><td>${[...srcIds].join(", ") || "TBD"}</td>
        </tr>
      `;
    }).join("");

    html += `<div class="print-section"><h2 style="margin:0 0 8px;">Master Parts Key (Tape Designator Decoder)</h2><table class="print-table"><thead><tr><th>Done</th><th>Desig.</th><th>Description &amp; Notes</th><th>Material</th><th>Finished (T × L × W)</th><th>Core Cut (L × W)</th><th>Qty</th><th>Trim / Surface / Panel</th><th>Stock IDs</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  if (opts.shopping && proj.layout && (proj.layout.shoppingList || []).length) {
    html += `<div class="print-section"><h2 style="margin:0 0 8px;">Store Shopping List (Missing Stock)</h2><table class="print-table"><thead><tr><th>Bought</th><th>Material</th><th>Type</th><th>Buy Quantity &amp; Min Size</th><th>For Parts</th><th>Actual Size Bought</th><th>Price Paid</th></tr></thead><tbody>${proj.layout.shoppingList.map(sh => `<tr><td style="text-align:center;">☐</td><td><strong>${esc(sh.species)} ${esc(sh.grade)}</strong></td><td>${stockTypeLabel(sh.stockType)}</td><td>${esc(sh.summary)}</td><td>${esc(sh.partCodes.join(", "))}</td><td style="min-width:90px;"></td><td style="min-width:65px;">$</td></tr>`).join("")}</tbody></table></div>`;
  }

  if (opts.diagrams && proj.layout && (proj.layout.boards || []).length) {
    html += `<div class="print-section print-page-break"><h2 style="margin:0 0 6px;">Scale Cut Layouts</h2><div style="font-size:8.5pt;margin-bottom:10px;">Line Key: Solid = Track Saw • Dashed = Table Saw • Dotted = Miter Saw • Dash-Dot = Bandsaw • T1 Hatch = Avoid • T2 Dotted = OK Inside / No Cut • T3 Dashed = OK Anywhere</div>${proj.layout.boards.map((b, idx) => `<div class="print-diagram-box"><div style="font-weight:700;margin-bottom:6px;">${esc(b.stockId)} — ${esc(b.species)} ${esc(b.grade)} (${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)}) [${esc(b.surfacing)}]</div>${buildBoardSVG(b, idx, { interactive: false, printMode: true, maxWidth: 660 })}</div>`).join("")}</div>`;
  }

  if (opts.cutList && proj.layout) {
    html += `<div class="print-section print-page-break"><h2 style="margin:0 0 8px;">Cut List &amp; Pull-from-Rack Checklist</h2>${buildBatchedCutListHTML(proj, true)}</div>`;
  }

  if (opts.labels) {
    const cards = [];
    (proj.parts || []).forEach(p => {
      for (let q = 0; q < (p.qty || 1); q++) {
        const desig = p.qty > 1 ? `${p.designator}.${q + 1}` : p.designator;
        const extras = [];
        if (p.edgeTrim?.enabled) extras.push(`Trim: ${(p.edgeTrim.materialKey || "").split("|")[0]}`);
        if (p.surface?.enabled) extras.push(`${p.surface.faces.toUpperCase()}: ${(p.surface.materialKey || "").split("|")[0]}`);
        cards.push(`<div class="print-label-card"><div class="print-label-desig">${esc(desig)}</div><div style="font-weight:700;font-size:10pt;">${esc(p.description)}</div><div style="font-size:9pt;">${formatFraction(p.thickness)} × ${formatFraction(p.length)} × ${formatFraction(p.width)}</div><div style="font-size:8.5pt;">${esc((p.materialKey || "").replace("|", " "))}</div>${extras.length ? `<div style="font-size:8pt;margin-top:2px;">${esc(extras.join(" | "))}</div>` : ""}</div>`);
      }
    });
    html += `<div class="print-section print-page-break"><h2 style="margin:0 0 8px;">Printable Part Cut Labels</h2><div class="print-label-grid">${cards.join("")}</div></div>`;
  }

  area.innerHTML = html;
}

// =========================================================================
// 11. INITIALIZATION & BOOT (CLEAN EMPTY FIRST LAUNCH)
// =========================================================================
document.querySelectorAll(".modal-backdrop").forEach(bd => {
  bd.addEventListener("click", (e) => { if (e.target === bd) bd.classList.remove("open"); });
});

document.addEventListener("input", (e) => {
  if (e.target && e.target.classList && e.target.classList.contains("dim-input")) e.target.dataset.userEdited = "true";
});

loadState();
renderAll();
