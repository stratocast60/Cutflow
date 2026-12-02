/* =========================================================================
   CutFlow v2.2 — js/production.js
   Gated Production Push (Step 3 -> Step 4), Pull-from-Rack Prep Step,
   Split Track Saw Rips/Crosscuts, Blade-Change Detection & Safety Banner,
   Physical Piece-in-Hand Splitting, Mini Origin Map, Workbench Tray,
   Imperial & Metric Tape-Measure Ruler, Mistake Salvage & Post-Cut Remake
   ========================================================================= */

let wakeLockSentinel = null;
let pendingRecoveryPlan = null;
let recutTargetDesignator = "";

let activeRemakeDesignator = "";
let pendingRemakePlan = null;
let activeRemakeSourceMeta = null;

// =========================================================================
// 1. SCREEN WAKE LOCK API
// =========================================================================
async function toggleWakeLock() {
  if (wakeLockSentinel) { await releaseWakeLock(); return; }
  if (!("wakeLock" in navigator)) {
    alert("Screen Wake Lock is not supported in this browser (requires HTTPS in Chrome, Edge, or Safari 16.4+).");
    return;
  }
  try {
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => { wakeLockSentinel = null; updateWakeLockBtn(); });
    updateWakeLockBtn();
  } catch (e) {
    alert("Could not enable Keep Screen Awake: " + e.message);
  }
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    try { await wakeLockSentinel.release(); } catch (e) {}
    wakeLockSentinel = null;
  }
  updateWakeLockBtn();
}

function updateWakeLockBtn() {
  const btn = document.getElementById("prodWakeLockBtn");
  if (!btn) return;
  btn.textContent = wakeLockSentinel ? "Keep Screen Awake: ON" : "Keep Screen Awake: OFF";
  btn.classList.toggle("btn-success", !!wakeLockSentinel);
}

// =========================================================================
// 2. VISUAL TAPE-MEASURE RULER (IMPERIAL 1/16"-1/32" & METRIC mm/cm)
// =========================================================================
function buildTapeMeasureRulerSVG(val) {
  if (val === null || val === undefined || isNaN(val) || val <= 0) {
    return `<div class="muted-sm">No linear fence/stop setting for this step.</div>`;
  }

  const w = 310, h = 74, padL = 22, padR = 22, usableW = w - padL - padR;

  if (isMetric()) {
    const totalMm = Math.round((val * MM_PER_INCH) * 2) / 2;
    const baseCmMm = Math.floor(totalMm / 10) * 10;
    const spanMm = 20;
    const relMm = Math.max(0, Math.min(spanMm, totalMm - baseCmMm));

    let ticks = "";
    for (let m = 0; m <= spanMm; m++) {
      const x = padL + (m / spanMm) * usableW;
      let tickH = 14, strokeW = 1, label = "";
      if (m % 10 === 0) {
        tickH = 34; strokeW = 2.2;
        label = getUnitSystem() === "metric_cm" ? `${((baseCmMm + m) / 10).toFixed(0)} cm` : `${baseCmMm + m}`;
      } else if (m % 5 === 0) {
        tickH = 24; strokeW = 1.6; label = "5";
      }
      ticks += `<line x1="${x}" y1="0" x2="${x}" y2="${tickH}" stroke="#1c1917" stroke-width="${strokeW}" />`;
      if (label) ticks += `<text x="${x}" y="${tickH + 13}" text-anchor="middle" font-size="${tickH > 30 ? 11 : 9}" font-weight="800" fill="#1c1917">${label}</text>`;
    }

    const needleX = padL + (relMm / spanMm) * usableW;
    return `
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
        <strong style="font-size:19px;">${esc(formatFraction(val))}</strong>
        <span class="muted-sm">${relMm === 0 ? `Exact ${baseCmMm} mm mark` : `+${relMm} mm past ${baseCmMm} mm`}</span>
      </div>
      <svg class="tape-ruler-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#fef08a" />
        ${ticks}
        <line x1="${needleX}" y1="0" x2="${needleX}" y2="${h}" stroke="#dc2626" stroke-width="2.4" />
        <polygon points="${needleX - 6},${h} ${needleX + 6},${h} ${needleX},${h - 11}" fill="#dc2626" />
      </svg>
    `;
  }

  const denom = getImperialDenom();
  const snapped = snapVal(val, denom);
  const whole = Math.floor(snapped + 0.0001);
  const frac = Math.max(0, snapped - whole);

  let ticks = "";
  for (let i = 0; i <= denom; i++) {
    const x = padL + (i / denom) * usableW;
    let tickH = 12, strokeW = 1, label = "";
    if (i === 0 || i === denom) { tickH = 34; strokeW = 2.2; label = `${whole + Math.round(i / denom)}"`; }
    else if (i * 2 === denom) { tickH = 28; strokeW = 1.8; label = "1/2"; }
    else if (i * 4 === denom || i * 4 === denom * 3) { tickH = 22; strokeW = 1.5; label = i * 4 === denom ? "1/4" : "3/4"; }
    else if (i % (denom / 8) === 0) { tickH = 17; strokeW = 1.2; }
    ticks += `<line x1="${x}" y1="0" x2="${x}" y2="${tickH}" stroke="#1c1917" stroke-width="${strokeW}" />`;
    if (label) ticks += `<text x="${x}" y="${tickH + 13}" text-anchor="middle" font-size="${tickH > 30 ? 12 : 9.5}" font-weight="800" fill="#1c1917">${label}</text>`;
  }

  const needleX = padL + frac * usableW;
  const tickCount = Math.round(frac * denom);
  return `
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
      <strong style="font-size:19px;">${esc(formatFraction(snapped, denom))}</strong>
      <span class="muted-sm">${tickCount === 0 ? `Exact ${whole}" mark` : `${tickCount} tick${tickCount > 1 ? 's' : ''} (${tickCount}/${denom}") past ${whole}"`}</span>
    </div>
    <svg class="tape-ruler-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="0" y="0" width="${w}" height="${h}" fill="#fef08a" />
      ${ticks}
      <line x1="${needleX}" y1="0" x2="${needleX}" y2="${h}" stroke="#dc2626" stroke-width="2.4" />
      <polygon points="${needleX - 6},${h} ${needleX + 6},${h} ${needleX},${h - 11}" fill="#dc2626" />
    </svg>
  `;
}

// =========================================================================
// 3. PHYSICAL PIECE-IN-HAND SPLIT SIMULATOR & WORKBENCH PIECE TRACKER
// =========================================================================
function cutIntersectsPiece(cut, piece) {
  if (!cut || !piece) return false;
  if (cut.type === "rip") {
    const y = cut.y1, minX = Math.min(cut.x1, cut.x2), maxX = Math.max(cut.x1, cut.x2);
    return y > piece.y + 0.04 && y < piece.y + piece.h - 0.04 && maxX > piece.x + 0.05 && minX < piece.x + piece.w - 0.05;
  } else {
    const x = cut.x1, minY = Math.min(cut.y1, cut.y2), maxY = Math.max(cut.y1, cut.y2);
    return x > piece.x + 0.04 && x < piece.x + piece.w - 0.04 && maxY > piece.y + 0.05 && minY < piece.y + piece.h - 0.05;
  }
}

function classifyChildPiece(piece, board, futureCutSteps, proj) {
  let nextStepIdx = -1, futureCount = 0;
  for (let i = 0; i < futureCutSteps.length; i++) {
    const st = futureCutSteps[i];
    if (st.step.boardUid !== board.instanceUid) continue;
    const c = (board.boardCuts || []).find(x => x.id === st.step.cutId);
    if (c && cutIntersectsPiece(c, piece)) {
      if (nextStepIdx === -1) nextStepIdx = st.stepNum;
      futureCount++;
    }
  }

  const partsInside = (board.placements || []).filter(p => {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    return cx >= piece.x - 0.05 && cx <= piece.x + piece.w + 0.05 && cy >= piece.y - 0.05 && cy <= piece.y + piece.h + 0.05;
  });

  if (futureCount > 0) {
    return { status: "workbench", nextStepNum: nextStepIdx, remainingCuts: futureCount, partsInside: partsInside.map(p => p.designator), summary: `Waiting for Step ${nextStepIdx} (${futureCount} cut${futureCount > 1 ? "s" : ""} left)` };
  }
  if (partsInside.length > 0) {
    return { status: "finished", partsInside: partsInside.map(p => `[${p.designator}] ${p.description}`), summary: `Finished Part: ${partsInside.map(p => `[${p.designator}] ${p.description}`).join(", ")}` };
  }

  const minW = (proj && proj.keeperMinW) || 6, minL = (proj && proj.keeperMinL) || 12;
  if ((piece.w >= minL && piece.h >= minW) || (piece.w >= minW && piece.h >= minL)) {
    return { status: "keeper", summary: `Keeper Offcut (${formatFraction(piece.w)} × ${formatFraction(piece.h)}) — Save to Stock Manager` };
  }
  return { status: "scrap", summary: `Scrap Drop (${formatFraction(piece.w)} × ${formatFraction(piece.h)})` };
}

function simulateWorkbenchAtStep(proj, activeStepIdx) {
  if (!proj || !proj.layout || !proj.production) return { activePiece: null, activeSplit: null, workbenchPieces: [], livePieces: [] };
  const steps = proj.production.steps || [];
  const completed = proj.completedSteps || {};
  const livePieces = [];

  (proj.layout.boards || []).forEach(b => {
    livePieces.push({
      pieceId: b.stockId, boardUid: b.instanceUid, sourceUid: b.sourceUid,
      stockType: b.stockType, species: b.species, grade: b.grade,
      thickness: b.targetThickness, grainLock: b.grainLock,
      x: 0, y: 0, w: b.length, h: b.width, depth: 0,
      freshBottom: false, freshTop: false, freshLeft: false, freshRight: false
    });
  });

  const makeChildIds = (parentId, depth) => {
    if (depth === 0) return [`${parentId}A`, `${parentId}B`];
    if (depth === 1) return [`${parentId}1`, `${parentId}2`];
    return [`${parentId}-a`, `${parentId}-b`];
  };

  const applySplit = (pieceIdx, cut) => {
    const parent = livePieces[pieceIdx];
    const kerf = cut.kerf || 0.125;
    const [idA, idB] = makeChildIds(parent.pieceId, parent.depth);
    let childA, childB;

    if (cut.type === "rip") {
      const localY = Math.max(0.1, Math.min(parent.h - 0.1, cut.y1 - parent.y));
      const remH = Math.max(0.1, snapVal(parent.h - localY - kerf));
      childA = { ...parent, pieceId: idA, y: parent.y, h: snapVal(localY), depth: parent.depth + 1, freshTop: true };
      childB = { ...parent, pieceId: idB, y: snapVal(cut.y1 + kerf), h: remH, depth: parent.depth + 1, freshBottom: true };
    } else {
      const localX = Math.max(0.1, Math.min(parent.w - 0.1, cut.x1 - parent.x));
      const remW = Math.max(0.1, snapVal(parent.w - localX - kerf));
      childA = { ...parent, pieceId: idA, x: parent.x, w: snapVal(localX), depth: parent.depth + 1, freshRight: true };
      childB = { ...parent, pieceId: idB, x: snapVal(cut.x1 + kerf), w: remW, depth: parent.depth + 1, freshLeft: true };
    }
    livePieces.splice(pieceIdx, 1, childA, childB);
  };

  for (let i = 0; i < steps.length; i++) {
    if (i === activeStepIdx) break;
    const st = steps[i];
    if (st.kind !== "cut") continue;
    if (i >= activeStepIdx && !completed[st.id]) continue;
    const board = proj.layout.boards.find(b => b.instanceUid === st.boardUid);
    const cut = board?.boardCuts.find(c => c.id === st.cutId);
    if (!board || !cut) continue;
    const pIdx = livePieces.findIndex(lp => lp.boardUid === board.instanceUid && cutIntersectsPiece(cut, lp));
    if (pIdx >= 0) applySplit(pIdx, cut);
  }

  const curStep = steps[activeStepIdx];
  let activePiece = null, activeSplit = null;

  if (curStep && curStep.boardUid) {
    const board = proj.layout.boards.find(b => b.instanceUid === curStep.boardUid);
    if (board) {
      if (curStep.kind === "cut") {
        const cut = board.boardCuts.find(c => c.id === curStep.cutId);
        const pIdx = cut ? livePieces.findIndex(lp => lp.boardUid === board.instanceUid && cutIntersectsPiece(cut, lp)) : -1;
        if (pIdx >= 0) {
          activePiece = { ...livePieces[pIdx] };
          const kerf = cut.kerf || 0.125;
          const [idA, idB] = makeChildIds(activePiece.pieceId, activePiece.depth);
          let childA, childB;
          if (cut.type === "rip") {
            const localY = Math.max(0.1, Math.min(activePiece.h - 0.1, cut.y1 - activePiece.y));
            childA = { ...activePiece, pieceId: idA, y: activePiece.y, h: snapVal(localY), depth: activePiece.depth + 1, freshTop: true };
            childB = { ...activePiece, pieceId: idB, y: snapVal(cut.y1 + kerf), h: Math.max(0.1, snapVal(activePiece.h - localY - kerf)), depth: activePiece.depth + 1, freshBottom: true };
          } else {
            const localX = Math.max(0.1, Math.min(activePiece.w - 0.1, cut.x1 - activePiece.x));
            childA = { ...activePiece, pieceId: idA, x: activePiece.x, w: snapVal(localX), depth: activePiece.depth + 1, freshRight: true };
            childB = { ...activePiece, pieceId: idB, x: snapVal(cut.x1 + kerf), w: Math.max(0.1, snapVal(activePiece.w - localX - kerf)), depth: activePiece.depth + 1, freshLeft: true };
          }

          const futureCutSteps = steps.map((s, idx) => ({ step: s, stepNum: idx + 1 })).filter(o => o.stepNum - 1 > activeStepIdx && o.step.kind === "cut" && !completed[o.step.id]);
          activeSplit = {
            cutType: cut.type,
            sideA: { piece: childA, info: classifyChildPiece(childA, board, futureCutSteps, proj) },
            sideB: { piece: childB, info: classifyChildPiece(childB, board, futureCutSteps, proj) }
          };
        }
      } else {
        activePiece = livePieces.find(lp => lp.boardUid === board.instanceUid) || null;
      }
    }
  }

  const allFutureCutSteps = steps.map((s, idx) => ({ step: s, stepNum: idx + 1 })).filter(o => o.stepNum - 1 >= activeStepIdx && o.step.kind === "cut" && !completed[o.step.id]);
  const workbenchPieces = [];
  livePieces.forEach(lp => {
    const board = proj.layout.boards.find(b => b.instanceUid === lp.boardUid);
    if (!board) return;
    const info = classifyChildPiece(lp, board, allFutureCutSteps, proj);
    if (lp.depth > 0 && info.status === "workbench") {
      workbenchPieces.push({ ...lp, ...info, isCurrentActive: activePiece && activePiece.pieceId === lp.pieceId });
    }
  });
  workbenchPieces.sort((a, b) => (a.nextStepNum || 999) - (b.nextStepNum || 999));

  return { activePiece, activeSplit, workbenchPieces, livePieces };
}

// =========================================================================
// 4. BUILD ORDERED, BLADE-BATCHED & SETUP-MINIMIZED PRODUCTION QUEUE
// =========================================================================
function buildProductionQueue(proj) {
  if (!proj || !proj.layout) return { steps: [], deferredSteps: [] };
  const steps = [];
  const deferredSteps = [];
  const unplacedDesigs = new Set((proj.layout.unplaced || []).map(u => u.designator));

  // Prep Step: Pull Stock from Rack
  if (proj.layout.pullList && proj.layout.pullList.length) {
    const listText = proj.layout.pullList.map(p => `${p.stockId} (${p.species} ${p.grade} — ${p.dims} @ ${p.location})`).join(" • ");
    steps.push({
      id: "prep_pull_stock",
      kind: "pull",
      bannerCls: "pull",
      stageLabel: "Prep — Pull Stock from Rack",
      tool: `Gather ${proj.layout.pullList.length} Stock Item${proj.layout.pullList.length > 1 ? "s" : ""}`,
      setupKey: "pull_stock",
      settingLabel: "",
      setting: 0,
      pullItems: proj.layout.pullList,
      title: `Pull ${proj.layout.pullList.length} Stock Item(s) from Rack`,
      instructions: listText,
      safetyNotes: [],
      finishesParts: [],
      isCureCheckpoint: false
    });
  }

  // Stage 0: Milling
  const milling = proj.layout.millingSteps || [];
  const jointerAndOther = milling.filter(m => m.stage !== "planer");
  const planerSteps = milling.filter(m => m.stage === "planer").sort((a, b) => (b.targetThickness || 0) - (a.targetThickness || 0));

  jointerAndOther.forEach(m => {
    steps.push({
      id: m.id, kind: "milling", bannerCls: "milling", stageLabel: "Stage 0 — Stock Prep & Edge Jointing",
      tool: m.tool, setupKey: `mill_${m.stage}_${formatFraction(m.setting || 0)}`,
      settingLabel: m.stage === "jointer" ? "Pass Depth" : "Rough Length", setting: m.setting || 0,
      boardUid: m.boardUid, boardId: m.boardId, title: `${m.boardId}: ${m.desc}`, instructions: m.desc,
      safetyNotes: [], finishesParts: [], isCureCheckpoint: false
    });
  });

  planerSteps.forEach(m => {
    steps.push({
      id: m.id, kind: "milling", bannerCls: "milling", stageLabel: "Stage 0 — Whole-Board Thickness Planing",
      tool: m.tool, setupKey: `planer_${formatFraction(m.targetThickness || 0)}`,
      settingLabel: "Target Thickness", setting: m.targetThickness || 0,
      boardUid: m.boardUid, boardId: m.boardId, title: `Plane ${m.boardId} → ${formatFraction(m.targetThickness)}`, instructions: m.desc,
      safetyNotes: [], finishesParts: [], isCureCheckpoint: false
    });
  });

  // Saw Stages: All RIPS before CROSSCUTS (Stage 1 Track Rips -> Stage 2 Bandsaw -> Stage 3 Table Saw -> Stage 4A Miter -> Stage 4B Track Crosscuts)
  const sawStages = [
    { bucket: "track_rip", saw: "track", label: "Stage 1 — Track Saw Sheet Breakdown Rips", settingLbl: "Measure & Clamp Rail" },
    { bucket: "band", saw: "band", label: "Stage 2 — Bandsaw (Thick / Thin Rips)", settingLbl: "Set Bandsaw Fence" },
    { bucket: "table", saw: "table", label: "Stage 3 — Table Saw Batched Rips", settingLbl: "Set Table Fence" },
    { bucket: "miter", saw: "miter", label: "Stage 4A — Miter Saw Batched Crosscuts", settingLbl: "Set Stop Block" },
    { bucket: "track_crosscut", saw: "track", label: "Stage 4B — Track Saw Wide Crosscuts", settingLbl: "Clamp Rail Square" },
    { bucket: "post_cc_rip", saw: "table", label: "Stage 4C — Table Saw Post-Crosscut Sub-Blank Rips", settingLbl: "Set Table Fence" }
  ];

  sawStages.forEach(stg => {
    const sawCuts = (proj.layout.cuts || []).filter(c => c.stageBucket === stg.bucket);
    if (!sawCuts.length) return;

    // Group by BLADE first to minimize blade swaps
    const bladeMap = new Map();
    sawCuts.forEach(cut => {
      const bKey = cut.bladeId || "std";
      if (!bladeMap.has(bKey)) bladeMap.set(bKey, { bladeId: bKey, bladeName: cut.bladeName || "Standard Blade", kerf: cut.kerf, items: [] });
      bladeMap.get(bKey).items.push(cut);
    });

    const bladeGroups = [...bladeMap.values()];
    bladeGroups.forEach((bGrp, bIdx) => {
      const settingMap = new Map();
      bGrp.items.forEach(cut => {
        const k = formatFraction(cut.setting);
        if (!settingMap.has(k)) settingMap.set(k, { settingVal: cut.setting, label: k, items: [] });
        settingMap.get(k).items.push(cut);
      });
      const sortedGroups = [...settingMap.values()].sort((a, b) => b.settingVal - a.settingVal);

      sortedGroups.forEach((grp, gIdx) => {
        grp.items.forEach((cut, itemIdx) => {
          const finishedAnnotated = (cut.finishesParts || []).map(fp => {
            const missingSub = [...unplacedDesigs].filter(d => d.startsWith(`${fp.designator}-`));
            return { ...fp, holdNote: missingSub.length ? `Hold for missing stock (${missingSub.join(", ")})` : "" };
          });

          steps.push({
            id: cut.id, cutId: cut.id, cutNum: cut.num, kind: "cut",
            saw: stg.saw, stageBucket: stg.bucket, bannerCls: stg.saw,
            bladeId: bGrp.bladeId, bladeName: bGrp.bladeName, kerf: cut.kerf,
            bladeSwapRequired: bIdx > 0 && gIdx === 0 && itemIdx === 0,
            stageLabel: `${stg.label} • ${bGrp.bladeName} • Setup ${gIdx + 1}/${sortedGroups.length}`,
            tool: `${cut.sawName} — ${bGrp.bladeName}`,
            setupKey: `${stg.bucket}_${bGrp.bladeId}_${grp.label}`,
            settingLabel: stg.settingLbl, setting: cut.setting,
            boardUid: cut.boardUid, boardId: cut.boardId, stripName: cut.stripName || "",
            material: cut.material, parts: cut.parts || [],
            title: `Cut #${cut.num} on ${cut.boardId}${cut.stripName ? ` (${cut.stripName})` : ""}`,
            instructions: cut.desc,
            safetyNotes: cut.safetyNotes || [],
            finishesParts: finishedAnnotated,
            isCureCheckpoint: false
          });
        });
      });
    });
  });

  // Stage 5: Panel Glue-Ups
  (proj.layout.panelGlueUps || []).forEach(pnl => {
    const missingAnyStave = pnl.strips.some(st => unplacedDesigs.has(st.stripDesig));
    const targetArr = missingAnyStave ? deferredSteps : steps;

    if (pnl.needsSubPanels) {
      targetArr.push({
        id: `pnl_glue_${pnl.id}`, kind: "panel_glue", bannerCls: "checkpoint",
        stageLabel: "Stage 5 — Sub-Panel Glue-Up & Cure Checkpoint", tool: "Glue-Up Bench & Planer",
        setupKey: `panel_sub_${pnl.id}`, settingLabel: "Sub-Panel Thickness", setting: pnl.thickness,
        panelId: pnl.id, title: `Glue Sub-Panels for [${pnl.designator}] ${pnl.description}`,
        instructions: `Glue staves into ${pnl.subPanels.length} sub-panels (${pnl.subPanels.map(sp => sp.strips.join("+")).join(" & ")}) so each fits ≤ ${formatFraction(state.shop.planer.maxWidth)}. PAUSE while glue cures, then plane both sub-panels together to ${formatFraction(pnl.thickness)}.`,
        safetyNotes: [], finishesParts: [], isCureCheckpoint: true,
        waitingReason: missingAnyStave ? `Waiting on missing ${pnl.materialKey.replace("|", " ")} staves` : ""
      });
      targetArr.push({
        id: `pnl_final_${pnl.id}`, kind: "panel_trim", bannerCls: "track",
        stageLabel: "Stage 5B — Final Panel Seam Glue-Up & Track-Saw Trim", tool: state.shop.trackSaw.name || "Track Saw",
        setupKey: `panel_final_${pnl.id}`, settingLabel: "Final Panel Width", setting: pnl.finalWidth,
        panelId: pnl.id, title: `Final Glue-Up & Trim [${pnl.designator}] to ${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}`,
        instructions: `Glue the two planed sub-panels together, allow glue to cure, then trim final slab to ${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}.`,
        safetyNotes: [], finishesParts: [{ designator: pnl.designator, description: pnl.description, size: `${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}` }],
        isCureCheckpoint: true, waitingReason: missingAnyStave ? `Waiting on missing ${pnl.materialKey.replace("|", " ")} staves` : ""
      });
    } else {
      targetArr.push({
        id: `pnl_glue_${pnl.id}`, kind: "panel_trim", bannerCls: "checkpoint",
        stageLabel: "Stage 5 — Panel Glue-Up, Cure Checkpoint & Track-Saw Trim", tool: `Glue-Up + ${state.shop.trackSaw.name || "Track Saw"}`,
        setupKey: `panel_${pnl.id}`, settingLabel: "Final Panel Width", setting: pnl.finalWidth,
        panelId: pnl.id, title: `Glue & Trim [${pnl.designator}] ${pnl.description}`,
        instructions: `Glue staves (${pnl.strips.map(s => s.stripDesig).join(", ")}) together. PAUSE while glue cures, then trim panel to ${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}.`,
        safetyNotes: [], finishesParts: [{ designator: pnl.designator, description: pnl.description, size: `${formatFraction(pnl.finalLength)} × ${formatFraction(pnl.finalWidth)}` }],
        isCureCheckpoint: true, waitingReason: missingAnyStave ? `Waiting on missing ${pnl.materialKey.replace("|", " ")} staves` : ""
      });
    }
  });

  // Stage 6: Composite Hand Flush-Cuts & Surface Coverings
  const compSteps = proj.layout.compositeSteps || [];
  const orderedComp = [
    ...compSteps.filter(s => s.stage === "edge_trim" && s.sequence === "before_laminate"),
    ...compSteps.filter(s => s.stage === "surface"),
    ...compSteps.filter(s => (s.stage === "edge_trim" && s.sequence !== "before_laminate") || s.stage === "banding")
  ];

  orderedComp.forEach(cs => {
    const coreMissing = unplacedDesigs.has(cs.parentDesignator);
    const subMissing = [...unplacedDesigs].some(d =>
      (cs.stage === "edge_trim" && d.startsWith(`${cs.parentDesignator}-E`)) ||
      (cs.stage === "surface" && (d === `${cs.parentDesignator}-TOP` || d === `${cs.parentDesignator}-BOT`))
    );
    const isDeferred = coreMissing || subMissing;
    const targetArr = isDeferred ? deferredSteps : steps;

    if (cs.stage === "edge_trim") {
      targetArr.push({
        id: cs.id, kind: "hand_trim", bannerCls: "hand", stageLabel: "Stage 6 — Glue Solid Edge Trim, Cure & Hand Flush-Cut",
        tool: cs.tool, setupKey: `hand_trim_${cs.parentDesignator}`, settingLabel: "Trim Depth", setting: cs.trimThick || 0,
        parentDesignator: cs.parentDesignator, title: `Edge Trim & Hand Flush-Cut [${cs.parentDesignator}] ${cs.description}`,
        instructions: `Glue proud ${formatFraction(cs.trimThick)} ${cs.materialKey.replace("|", " ")} strip(s) to ${cs.edges.join(", ")} edge(s) of [${cs.parentDesignator}]. PAUSE to let glue cure, then flush-cut ends and faces cleanly using ${cs.tool}.`,
        safetyNotes: [], finishesParts: [], isCureCheckpoint: true,
        waitingReason: isDeferred ? `Waiting on missing stock for [${cs.parentDesignator}] or its solid trim` : ""
      });
    } else if (cs.stage === "surface") {
      targetArr.push({
        id: cs.id, kind: "surface_finish", bannerCls: "surface", stageLabel: "Stage 6 — Adhere Laminate / Veneer & Flush-Trim Router",
        tool: cs.tool, setupKey: `surf_${cs.parentDesignator}`, settingLabel: "Overhang / Side", setting: cs.overhangPerSide || 0.5,
        parentDesignator: cs.parentDesignator, title: `Apply & Flush-Trim ${cs.materialKey.replace("|", " ")} on [${cs.parentDesignator}]`,
        instructions: `Adhere oversized ${cs.materialKey.replace("|", " ")} (+${formatFraction(cs.overhangPerSide)} per side) to ${cs.faces.join(" & ")} face(s) of [${cs.parentDesignator}] ${cs.description}. Flush-trim cleanly around edges with ${cs.tool}.`,
        safetyNotes: [], finishesParts: [{ designator: cs.parentDesignator, description: `${cs.description} (Laminated/Finished)`, size: "" }],
        isCureCheckpoint: true, waitingReason: isDeferred ? `Waiting on missing ${cs.materialKey.replace("|", " ")} or core for [${cs.parentDesignator}]` : ""
      });
    } else if (cs.stage === "banding") {
      targetArr.push({
        id: cs.id, kind: "hand_trim", bannerCls: "hand", stageLabel: "Stage 6 — Apply Edge Banding Roll & Trim Flush",
        tool: cs.tool, setupKey: `band_${cs.parentDesignator}`, settingLabel: "Est. Banding", setting: 0,
        parentDesignator: cs.parentDesignator, title: `Apply Edge Banding to [${cs.parentDesignator}] ${cs.description}`,
        instructions: `Apply ${cs.materialKey.replace("|", " ")} (~${formatLinearLength(cs.totalIn)}) to ${cs.edges.join(", ")} edge(s) of [${cs.parentDesignator}] and trim flush with ${cs.tool}.`,
        safetyNotes: [], finishesParts: [], isCureCheckpoint: false,
        waitingReason: isDeferred ? `Waiting on core [${cs.parentDesignator}]` : ""
      });
    }
  });

  for (let i = 1; i < steps.length; i++) {
    if (steps[i].kind === "cut" && steps[i - 1].kind === "cut" && steps[i].setupKey === steps[i - 1].setupKey) {
      steps[i].sameSetupAsPrev = true;
    }
  }

  return { steps, deferredSteps };
}

// =========================================================================
// 5. GATED STEP 3 -> STEP 4 FINALIZATION & PRODUCTION TAB RENDERING
// =========================================================================
function finalizeAndPushToProduction() {
  const proj = getActiveProject();
  if (!proj || !proj.layout || !proj.workflow?.layoutAccepted) {
    alert("Accept your Cut Layout in Step 2 before pushing to Production Mode.");
    return;
  }
  if (!proj.workflow.cutListFinalized) {
    if (!confirm("Finalize this Cut List and push to Production Mode? This locks your layout snapshot so your Piece-in-Hand progress stays synced.")) return;
    proj.workflow.cutListFinalized = true;
    startProduction(false);
  }
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-production");
}

function renderProductionTab() {
  const proj = getActiveProject();
  const launchView = document.getElementById("prodLaunchView");
  const runnerView = document.getElementById("prodRunnerView");
  const launchBody = document.getElementById("prodLaunchBody");
  const launchBadge = document.getElementById("prodLaunchStatusBadge");
  const navBadge = document.getElementById("badgeProdStatus");
  if (!launchView || !runnerView) return;

  if (!proj.layout || !proj.workflow?.cutListFinalized) {
    launchView.style.display = "block";
    runnerView.style.display = "none";
    if (launchBadge) launchBadge.textContent = "Locked";
    if (navBadge) navBadge.textContent = "Locked";
    launchBody.innerHTML = `<p class="muted-sm">Production Mode unlocks after you accept your <strong>Cut Layout (Step 2)</strong> and click <strong>Finalize &amp; Push to Production →</strong> in <strong>Cut List (Step 3)</strong>.</p>`;
    return;
  }

  const prod = proj.production;
  const completed = proj.completedSteps || {};
  const hasSteps = prod.steps && prod.steps.length > 0;
  const doneCount = hasSteps ? prod.steps.filter(s => completed[s.id]).length : 0;
  const totalCount = hasSteps ? prod.steps.length : 0;
  const deferredCount = (prod.deferredSteps || []).length + (proj.layout.unplaced || []).length;

  if (navBadge) {
    if (prod.active) navBadge.textContent = `Running (${doneCount}/${totalCount})`;
    else if (prod.paused && doneCount === totalCount && deferredCount > 0) navBadge.textContent = "Waiting Stock";
    else if (prod.paused) navBadge.textContent = `Paused (${doneCount}/${totalCount})`;
    else if (hasSteps && doneCount === totalCount && deferredCount === 0) navBadge.textContent = "Done ✓";
    else navBadge.textContent = "Ready";
  }

  if (prod.active && hasSteps) {
    launchView.style.display = "none";
    runnerView.style.display = "block";
    renderActiveProdStep(proj);
    return;
  }

  launchView.style.display = "block";
  runnerView.style.display = "none";

  const hasShortages = (proj.layout.shoppingList || []).length > 0;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  if (prod.paused) {
    const waitingOnly = doneCount >= totalCount && deferredCount > 0;
    launchBadge.textContent = waitingOnly ? "Paused — Waiting on Stock" : `Paused (${pct}%)`;
    launchBadge.className = waitingOnly ? "badge amber" : "badge purple";

    launchBody.innerHTML = `
      <div class="alert ${waitingOnly ? 'alert-warn' : 'alert-info'}">
        ${waitingOnly
          ? `<strong>All in-stock cuts are complete!</strong> ${deferredCount} deferred item(s) are waiting on store-bought stock. Log your purchase via <strong>Bought It</strong> on the Shopping List to automatically inject the final cuts.`
          : `<strong>Production Paused:</strong> ${doneCount} of ${totalCount} active steps complete (${pct}%). Your snapshot is safely locked so your Piece-in-Hand progress stays aligned.`
        }
      </div>
      <div class="progress-bar-wrap" style="margin-bottom:16px;">
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <span class="progress-text">${doneCount} / ${totalCount} steps (${pct}%)</span>
      </div>
      <div class="toolbar-row">
        ${!waitingOnly ? `<button class="btn btn-primary btn-lg" onclick="resumeProduction()">▶ Resume Production (Step ${Math.min(totalCount, prod.currentIndex + 1)})</button>` : ""}
        ${hasShortages ? `<button class="btn btn-warn" onclick="switchWorkflowStep('tab-project')">🛒 View Shopping List &amp; Log Stock</button>` : ""}
        ${doneCount >= totalCount && deferredCount === 0 ? `<button class="btn btn-success btn-lg" onclick="commitProjectToInventory()">✓ Commit Used Stock &amp; Archive Build</button>` : ""}
        <button class="btn btn-sm" onclick="unlockProductionSnapshot()">Unlock Layout Snapshot</button>
      </div>
    `;
  } else {
    launchBadge.textContent = hasShortages ? "Partial Stock Ready" : "Ready to Start";
    launchBadge.className = hasShortages ? "badge amber" : "badge green";

    launchBody.innerHTML = `
      <p style="margin-top:0;">
        Production Mode is finalized for <strong>${esc(proj.name)}</strong>. Starts with your <strong>Pull-from-Rack</strong> checklist, then walks you cut-by-cut with zoomed <strong>Piece-in-Hand</strong> previews, Track Rail placement cues, a mini <strong>Origin Map</strong>, and the <strong>Workbench Tray</strong>.
      </p>
      <div class="toolbar-row">
        <button class="btn btn-primary btn-lg" onclick="startProduction(true)">▶ Start Step-by-Step Production Mode</button>
        ${hasShortages ? `<button class="btn" onclick="switchWorkflowStep('tab-project')">🛒 Open Shopping List</button>` : ""}
      </div>
    `;
  }
}

function startProduction(renderNow = true) {
  const proj = getActiveProject();
  if (!proj || !proj.layout) return;
  if (!proj.layout.boards.length) {
    alert("No in-stock boards are ready to cut yet. Add stock or click 'Bought It' on your Shopping List first.");
    return;
  }

  const built = buildProductionQueue(proj);
  proj.production.steps = built.steps;
  proj.production.deferredSteps = built.deferredSteps;
  proj.production.deferredItems = (proj.layout.unplaced || []).map(u => ({ ...u }));
  proj.production.snapshotLocked = true;
  proj.production.active = true;
  proj.production.paused = false;
  proj.workflow.cutListFinalized = true;
  proj.status = "In Progress";

  const firstOpen = proj.production.steps.findIndex(s => !proj.completedSteps[s.id]);
  proj.production.currentIndex = firstOpen >= 0 ? firstOpen : 0;

  saveState();
  if (renderNow) {
    if (typeof renderAll === "function") renderAll();
    renderProductionTab();
  }
}

function resumeProduction() {
  const proj = getActiveProject();
  if (!proj || !proj.production || !proj.production.steps.length) return startProduction(true);
  proj.production.active = true;
  proj.production.paused = false;
  const nextOpen = proj.production.steps.findIndex((s, i) => i >= proj.production.currentIndex && !proj.completedSteps[s.id]);
  if (nextOpen >= 0) proj.production.currentIndex = nextOpen;
  else {
    const anyOpen = proj.production.steps.findIndex(s => !proj.completedSteps[s.id]);
    if (anyOpen >= 0) proj.production.currentIndex = anyOpen;
  }
  saveState();
  renderProductionTab();
}

function pauseProduction() {
  const proj = getActiveProject();
  if (!proj || !proj.production) return;
  proj.production.active = false;
  proj.production.paused = true;
  releaseWakeLock();
  saveState();
  renderProductionTab();
  if (typeof updateProjectProgressBar === "function") updateProjectProgressBar();
}

function unlockProductionSnapshot() {
  const proj = getActiveProject();
  if (!proj || !proj.production) return;
  if (!confirm("Unlock this project's layout snapshot so you can edit parts, drag diagrams, or re-optimize?")) return;
  proj.production.snapshotLocked = false;
  proj.production.active = false;
  proj.production.paused = false;
  proj.workflow.cutListFinalized = false;
  releaseWakeLock();
  saveState();
  if (typeof renderAll === "function") renderAll();
}

// =========================================================================
// 6. ACTIVE STEP RENDERER (PIECE-IN-HAND + BLADE CHANGE + SAFETY BANNER)
// =========================================================================
function renderActiveProdStep(proj) {
  const prod = proj.production;
  const steps = prod.steps || [];
  if (!steps.length) { pauseProduction(); return; }
  if (prod.currentIndex < 0) prod.currentIndex = 0;
  if (prod.currentIndex >= steps.length) prod.currentIndex = steps.length - 1;

  const step = steps[prod.currentIndex];
  const completed = proj.completedSteps || {};
  const doneCount = steps.filter(s => completed[s.id]).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  document.getElementById("prodProjectNameTitle").textContent = proj.name;
  document.getElementById("prodStepCounter").textContent = `Step ${prod.currentIndex + 1} of ${steps.length}`;
  document.getElementById("prodProgressFill").style.width = `${pct}%`;
  document.getElementById("prodProgressText").textContent = `${doneCount} / ${steps.length} complete (${pct}%)`;
  updateWakeLockBtn();

  const sim = simulateWorkbenchAtStep(proj, prod.currentIndex);

  let displaySetting = step.setting || 0;
  const board = step.boardUid ? proj.layout.boards.find(b => b.instanceUid === step.boardUid) : null;
  const cut = (board && step.cutId) ? board.boardCuts.find(c => c.id === step.cutId) : null;
  if (cut && sim.activePiece) {
    if (cut.type === "rip") displaySetting = snapVal(Math.max(0.1, cut.y1 - sim.activePiece.y));
    else displaySetting = snapVal(Math.max(0.1, cut.x1 - sim.activePiece.x));
  }

  const fenceBadge = document.getElementById("prodFenceLockBadge");
  if (fenceBadge) {
    if (step.sameSetupAsPrev && displaySetting > 0) {
      fenceBadge.style.display = "inline-flex";
      fenceBadge.textContent = `🔒 KEEP FENCE LOCKED AT ${formatFraction(displaySetting)}`;
    } else fenceBadge.style.display = "none";
  }

  const bladeBadge = document.getElementById("prodBladeChangeBadge");
  if (bladeBadge) {
    if (step.bladeSwapRequired) {
      bladeBadge.style.display = "inline-flex";
      bladeBadge.textContent = `🔧 BLADE CHANGE → ${step.bladeName}`;
    } else bladeBadge.style.display = "none";
  }

  const bannerEl = document.getElementById("prodToolBanner");
  bannerEl.className = `prod-tool-banner ${step.bannerCls || "table"}`;
  bannerEl.innerHTML = `
    <div style="flex:1;min-width:240px;">
      <div style="font-size:12px;font-weight:700;opacity:0.9;text-transform:uppercase;letter-spacing:0.4px;">${esc(step.stageLabel)}</div>
      <div style="font-size:20px;font-weight:900;margin:3px 0;">${esc(step.tool)}</div>
      <div style="font-size:14px;opacity:0.95;">${esc(step.instructions)}</div>
      ${step.isCureCheckpoint ? `<div style="margin-top:6px;font-size:12px;font-weight:700;background:rgba(0,0,0,0.22);display:inline-block;padding:3px 9px;border-radius:4px;">⏸ Glue-Cure Checkpoint — Good spot to Pause Production while glue dries</div>` : ""}
    </div>
    ${displaySetting > 0 ? `
      <div style="text-align:center;">
        <div style="font-size:11px;font-weight:700;opacity:0.88;text-transform:uppercase;">${esc(step.settingLabel)}</div>
        <div class="prod-setting-big">${formatFraction(displaySetting)}</div>
      </div>
    ` : ""}
  `;

  // Inline Safety / Rail Placement Callout Banner
  const safetyBanner = document.getElementById("prodSafetyBanner");
  if (safetyBanner) {
    if (step.safetyNotes && step.safetyNotes.length) {
      safetyBanner.style.display = "block";
      safetyBanner.innerHTML = `<strong>⚠ Setup &amp; Safety Reminder:</strong> ${step.safetyNotes.map(n => esc(n)).join(" • ")}`;
    } else {
      safetyBanner.style.display = "none";
    }
  }

  const visualTitle = document.getElementById("prodVisualTitle");
  const stripSub = document.getElementById("prodStripSubtitle");
  const svgWrap = document.getElementById("prodSvgWrap");
  const splitBox = document.getElementById("prodSplitResultBox");
  const originCard = document.getElementById("prodOriginMapCard");
  const originWrap = document.getElementById("prodOriginMapWrap");
  const pihBadge = document.getElementById("prodPieceInHandBadge");

  if (step.kind === "pull" && step.pullItems) {
    if (pihBadge) pihBadge.textContent = "RACK PULL LIST";
    visualTitle.textContent = "Pull Required Stock from Storage Racks";
    stripSub.textContent = `${step.pullItems.length} item(s)`;
    originCard.style.display = "none";
    splitBox.style.display = "none";
    svgWrap.innerHTML = `
      <div style="padding:10px;">
        ${step.pullItems.map(item => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-bottom:1px solid var(--border);gap:10px;flex-wrap:wrap;">
            <div><strong>${esc(item.stockId)}</strong> — ${esc(item.species)} ${esc(item.grade)} (${esc(item.dims)})</div>
            <span class="badge blue">Rack: ${esc(item.location)}</span>
          </div>
        `).join("")}
      </div>
    `;
  } else if (board && sim.activePiece) {
    if (pihBadge) pihBadge.textContent = sim.activePiece.depth > 0 ? `CUT-DOWN PIECE: ${sim.activePiece.pieceId}` : `FULL STOCK: ${sim.activePiece.pieceId}`;
    visualTitle.textContent = `${sim.activePiece.pieceId} — ${formatFraction(sim.activePiece.w)} × ${formatFraction(sim.activePiece.h)} (${board.species} ${board.grade})`;
    stripSub.textContent = sim.activePiece.depth > 0 ? `Cut down from ${board.stockId}` : `Original Stock (${board.surfacing})`;

    svgWrap.innerHTML = buildPieceInHandSVG(sim.activePiece, board, cut, { maxWidth: 780 });
    originCard.style.display = "block";
    originWrap.innerHTML = buildOriginMapSVG(board, sim.activePiece, sim.livePieces);

    if (sim.activeSplit) {
      splitBox.style.display = "block";
      const sA = sim.activeSplit.sideA, sB = sim.activeSplit.sideB;
      const lblA = sim.activeSplit.cutType === "rip" ? "Fence / Keeper Side" : "Stop-Block / Left Side";
      const lblB = sim.activeSplit.cutType === "rip" ? "Drop / Top Side" : "Right / Drop Side";

      splitBox.innerHTML = `
        <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;text-transform:uppercase;">After This Cut — Two Resulting Pieces:</div>
        <div class="split-result-grid">
          <div class="split-outcome">
            <strong>${lblA}: <span class="designator-tag">${esc(sA.piece.pieceId)}</span></strong>
            <div>Size: <strong>${formatFraction(sA.piece.w)} × ${formatFraction(sA.piece.h)}</strong></div>
            <div style="margin-top:3px;color:var(--success);font-weight:600;">→ ${esc(sA.info.summary)}</div>
          </div>
          <div class="split-outcome drop">
            <strong>${lblB}: <span class="designator-tag">${esc(sB.piece.pieceId)}</span></strong>
            <div>Size: <strong>${formatFraction(sB.piece.w)} × ${formatFraction(sB.piece.h)}</strong></div>
            <div style="margin-top:3px;color:var(--accent);font-weight:600;">→ ${esc(sB.info.summary)}</div>
          </div>
        </div>
      `;
    } else splitBox.style.display = "none";
  } else {
    if (pihBadge) pihBadge.textContent = "BENCH STEP";
    visualTitle.textContent = step.title;
    stripSub.textContent = step.tool;
    originCard.style.display = "none";
    splitBox.style.display = "none";
    svgWrap.innerHTML = `
      <div style="padding:26px;text-align:center;">
        <div style="font-size:18px;font-weight:800;margin-bottom:8px;">${esc(step.title)}</div>
        <div style="font-size:14px;color:var(--muted);max-width:560px;margin:0 auto;">${esc(step.instructions)}</div>
      </div>
    `;
  }

  const trayEl = document.getElementById("prodWorkbenchTray");
  const trayCount = document.getElementById("prodWorkbenchCount");
  if (trayCount) trayCount.textContent = `${sim.workbenchPieces.length} piece${sim.workbenchPieces.length === 1 ? "" : "s"}`;
  if (trayEl) {
    if (!sim.workbenchPieces.length) {
      trayEl.innerHTML = `<span class="muted-sm">No cut-down sub-pieces waiting on the bench right now. As you split sheets/boards, labeled pieces waiting for later cuts appear here.</span>`;
    } else {
      trayEl.innerHTML = sim.workbenchPieces.map(wp => `
        <div class="workbench-chip ${wp.isCurrentActive ? 'active-piece' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>${esc(wp.pieceId)}</strong>
            ${wp.isCurrentActive ? '<span class="badge green">IN HAND</span>' : `<span class="badge blue">Step ${wp.nextStepNum}</span>`}
          </div>
          <div style="font-weight:700;margin-top:2px;">${formatFraction(wp.w)} × ${formatFraction(wp.h)}</div>
          <div class="muted-sm">${wp.remainingCuts} cut${wp.remainingCuts > 1 ? "s" : ""} left ${wp.partsInside?.length ? `(${wp.partsInside.join(", ")})` : ""}</div>
        </div>
      `).join("");
    }
  }

  const rulerCard = document.getElementById("prodTapeRulerCard");
  const rulerEl = document.getElementById("prodTapeRuler");
  if (displaySetting > 0) { rulerCard.style.display = "block"; rulerEl.innerHTML = buildTapeMeasureRulerSVG(displaySetting); }
  else rulerCard.style.display = "none";

  const tapeBox = document.getElementById("prodTapeCallout");
  const finishes = step.finishesParts || [];
  const keeperSides = [];
  if (sim.activeSplit) {
    if (sim.activeSplit.sideA.info.status === "keeper") keeperSides.push(sim.activeSplit.sideA);
    if (sim.activeSplit.sideB.info.status === "keeper") keeperSides.push(sim.activeSplit.sideB);
  }

  if (finishes.length || keeperSides.length) {
    tapeBox.style.display = "block";
    const lines = [];
    finishes.forEach(fp => {
      lines.push(`
        <div style="margin-bottom:8px;font-size:13.5px;">
          ✅ <strong>Label Piece (Finished Part):</strong> <span class="designator-tag" style="font-size:15px;padding:2px 9px;">${esc(fp.designator)}</span>
          <strong>${esc(fp.description)}</strong> ${fp.size ? `(${esc(fp.size)})` : ""}
          <div class="muted-sm" style="margin-top:3px;">Mark <strong>${esc(fp.designator)}</strong> lightly on the <strong>back/unseen face</strong> or end grain (pencil, chalk, or removable label) so show faces stay clean. Add a quick arrow toward the front edge if it receives trim or banding.</div>
          ${fp.holdNote ? `<div style="font-size:12px;color:var(--accent);font-weight:700;margin-top:2px;">⏳ ${esc(fp.holdNote)}</div>` : ""}
        </div>
      `);
    });
    keeperSides.forEach((ks, kIdx) => {
      const matchedRem = board && (board.keeperOffcuts || []).find(ko => Math.abs(ko.w - ks.piece.w) < 1 && Math.abs(ko.h - ks.piece.h) < 1);
      const offId = matchedRem ? matchedRem.offcutId : `${board ? board.stockId : "OFF"}-OFF${kIdx + 1}`;
      const offLoc = (matchedRem && matchedRem.location) || "Offcut Bin";
      lines.push(`
        <div style="margin-top:6px;padding-top:6px;border-top:${finishes.length ? '1px solid var(--border)' : 'none'};font-size:13px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              ♻ <strong>Label Piece (Keeper Offcut):</strong> <span class="designator-tag">${esc(offId)}</span>
              (${formatFraction(ks.piece.w)} × ${formatFraction(ks.piece.h)}) → <strong>${esc(offLoc)}</strong>
            </div>
            <button type="button" class="btn btn-sm" onclick="openEditOffcutModal('${board ? board.instanceUid : ''}','${esc(offId)}',${ks.piece.w},${ks.piece.h})">✎ Edit Offcut Info</button>
          </div>
          <div class="muted-sm" style="margin-top:3px;">Mark <strong>${esc(offId)}</strong> on a corner or end grain so it matches Stock Manager. Click <strong>Edit Offcut Info</strong> only if the offcut was damaged, resized, or placed in a different rack.</div>
        </div>
      `);
    });
    tapeBox.innerHTML = lines.join("");
  } else tapeBox.style.display = "none";

  const compBtn = document.getElementById("prodCompleteBtn");
  compBtn.textContent = completed[step.id] ? "✓ Completed — Advance to Next →" : "✓ Mark Step Complete & Next →";

  renderProdFinishedQuickList(proj);
  renderDeferredQueueCard(proj);
}

function renderProdFinishedQuickList(proj) {
  const card = document.getElementById("prodFinishedQuickCard");
  const listEl = document.getElementById("prodFinishedQuickList");
  const cntEl = document.getElementById("prodFinishedQuickCount");
  if (!card || !listEl || typeof collectFinishedPartsStatus !== "function") return;
  const statuses = collectFinishedPartsStatus(proj).filter(x => x.isCut);
  if (!statuses.length) { card.style.display = "none"; return; }
  card.style.display = "block";
  if (cntEl) cntEl.textContent = statuses.length;
  listEl.innerHTML = statuses.map(fp => `
    <div class="finished-part-row">
      <div>
        <span class="designator-tag">${esc(fp.designator)}</span>
        <strong>${esc(fp.description)}</strong>
        <span class="muted-sm">(${formatFraction(fp.length)} × ${formatFraction(fp.width)})</span>
        <span class="badge ${fp.statusBadge}">${esc(fp.stageText)}</span>
      </div>
      <button class="btn btn-sm btn-warn" onclick="openRemakeModal('${esc(fp.designator)}')">↺ Remake / Salvage</button>
    </div>
  `).join("");
}

function renderDeferredQueueCard(proj) {
  const card = document.getElementById("prodDeferredCard");
  const body = document.getElementById("prodDeferredQueue");
  if (!card || !body) return;
  const defItems = proj.production.deferredItems || [], defSteps = proj.production.deferredSteps || [];
  if (!defItems.length && !defSteps.length) { card.style.display = "none"; return; }
  card.style.display = "block";
  const rows = [];
  defItems.forEach(it => rows.push(`<div class="deferred-item"><div><span class="designator-tag">${esc(it.designator)}</span> <strong>${esc(it.description)}</strong> — ${formatFraction(it.length)} × ${formatFraction(it.width)} (${formatFraction(it.thickness)})</div><span class="badge amber">Waiting for ${esc((it.materialKey || "").replace("|", " "))}</span></div>`));
  defSteps.forEach(st => rows.push(`<div class="deferred-item"><div><strong>${esc(st.title)}</strong> <span class="muted-sm">— ${esc(st.waitingReason || "Waiting for stock")}</span></div><span class="badge amber">Deferred Step</span></div>`));
  body.innerHTML = rows.join("");
}

// =========================================================================
// 7. STEP NAVIGATION, DEFER TO STORE, MISTAKE RECOVERY & POST-CUT REMAKE
// =========================================================================
function completeCurrentProdStep() {
  const proj = getActiveProject();
  if (!proj || !proj.production || !proj.production.steps.length) return;
  const prod = proj.production, step = prod.steps[prod.currentIndex];
  if (!step) return;

  proj.completedSteps[step.id] = true;
  if (step.kind === "pull" && step.pullItems) {
    step.pullItems.forEach(p => { proj.completedSteps[p.id] = true; });
  }

  let nextIdx = prod.steps.findIndex((s, i) => i > prod.currentIndex && !proj.completedSteps[s.id]);
  if (nextIdx < 0) nextIdx = prod.steps.findIndex(s => !proj.completedSteps[s.id]);

  if (nextIdx >= 0) {
    prod.currentIndex = nextIdx;
    saveState();
    renderActiveProdStep(proj);
    if (typeof renderFinishedGoodsTab === "function") renderFinishedGoodsTab();
    if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
    if (typeof updateProjectProgressBar === "function") updateProjectProgressBar();
  } else {
    prod.active = false;
    prod.paused = true;
    releaseWakeLock();
    const hasDeferred = (prod.deferredItems || []).length > 0 || (prod.deferredSteps || []).length > 0;
    if (!hasDeferred) { proj.status = "Completed"; proj.completedAt = Date.now(); }
    saveState();
    renderProductionTab();
    if (typeof renderFinishedGoodsTab === "function") renderFinishedGoodsTab();
    if (typeof updateWorkflowBarUI === "function") updateWorkflowBarUI();
    if (typeof updateProjectProgressBar === "function") updateProjectProgressBar();
    alert(hasDeferred
      ? "All in-stock cuts are complete! Production is paused in 'Waiting on Stock' mode."
      : `All steps for "${proj.name}" are complete! You can still remake any finished part if needed, or click 'Commit Used Stock & Archive Build'.`
    );
  }
}

function prevProdStep() {
  const proj = getActiveProject();
  if (!proj || !proj.production) return;
  if (proj.production.currentIndex > 0) { proj.production.currentIndex -= 1; saveState(); renderActiveProdStep(proj); }
}

function skipProdStep() {
  const proj = getActiveProject();
  if (!proj || !proj.production) return;
  const len = proj.production.steps.length;
  if (len <= 1) return;
  proj.production.currentIndex = (proj.production.currentIndex + 1) % len;
  saveState();
  renderActiveProdStep(proj);
}

function deferCurrentStepToStore() {
  const proj = getActiveProject();
  if (!proj || !proj.production || !proj.production.steps.length) return;
  const prod = proj.production, step = prod.steps[prod.currentIndex];
  if (!step) return;
  if (!confirm(`Push "${step.title}" to the Waiting-for-Stock queue at the back so you can keep working on other in-stock cuts now?`)) return;

  step.waitingReason = "Pushed to back — needs replacement stock from store";
  prod.deferredSteps.push(step);
  prod.steps.splice(prod.currentIndex, 1);

  if (step.boardUid && step.parts && step.parts.length) {
    const board = proj.layout.boards.find(b => b.instanceUid === step.boardUid);
    if (board) {
      const pl = board.placements.find(p => p.designator === step.parts[0]);
      if (pl && !prod.deferredItems.some(d => d.designator === pl.designator)) {
        prod.deferredItems.push({ ...pl });
        proj.layout.unplaced = proj.layout.unplaced || [];
        if (!proj.layout.unplaced.some(u => u.designator === pl.designator)) proj.layout.unplaced.push({ ...pl });
        proj.layout.shoppingList = computeShoppingList(proj.layout.unplaced, []);
      }
    }
  }

  if (prod.currentIndex >= prod.steps.length) prod.currentIndex = Math.max(0, prod.steps.length - 1);
  if (!prod.steps.length) { prod.active = false; prod.paused = true; releaseWakeLock(); }

  saveState();
  if (typeof renderAll === "function") renderAll();
  renderProductionTab();
}

// =========================================================================
// MULTI-PIECE SALVAGE ROW MANAGER (SHARED BY OOPS/RECUT & FINISHED REMAKE)
// =========================================================================
let recutSalvageRows = [];
let remakeSalvageRows = [];

function getSalvageListRef(mode) {
  return mode === "remake" ? remakeSalvageRows : recutSalvageRows;
}

function addSalvageRow(mode, preset = null) {
  const arr = getSalvageListRef(mode);
  arr.push({
    id: uid("sv"),
    length: preset ? preset.length : 12,
    width: preset ? preset.width : 6,
    location: preset?.location || "Offcut Bin",
    note: preset?.note || ""
  });
  renderSalvageRows(mode);
}

function removeSalvageRow(mode, idx) {
  const arr = getSalvageListRef(mode);
  arr.splice(idx, 1);
  renderSalvageRows(mode);
}

function renderSalvageRows(mode) {
  const container = document.getElementById(mode === "remake" ? "remakeSalvageList" : "recutSalvageList");
  if (!container) return;
  const arr = getSalvageListRef(mode);
  const locs = (state.locations || []).map(l => l.name);
  if (!locs.includes("Offcut Bin")) locs.unshift("Offcut Bin");

  if (!arr.length) {
    container.innerHTML = `<div class="muted-sm">No salvaged pieces logged (the miscut material will be treated as scrap). Click <strong>+ Add Salvaged Piece</strong> to save 1, 2, or more usable pieces back into Stock Manager.</div>`;
    return;
  }

  const uLbl = typeof getUnitShortLabel === "function" ? getUnitShortLabel() : "in";
  container.innerHTML = `
    <div style="display:grid;grid-template-columns:0.9fr 0.9fr 1.1fr 1.3fr 28px;gap:6px;font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;margin-bottom:4px;">
      <span>Length (${uLbl})</span><span>Width (${uLbl})</span><span>Location</span><span>Notes</span><span></span>
    </div>
  ` + arr.map((row, idx) => `
    <div class="salvage-row">
      <input type="text" class="dim-input" value="${formatFractionPlain(row.length)}" placeholder="Length" onchange="if(validateDimField(this,true)){getSalvageListRef('${mode}')[${idx}].length=parseFraction(this.value);}" />
      <input type="text" class="dim-input" value="${formatFractionPlain(row.width)}" placeholder="Width" onchange="if(validateDimField(this,true)){getSalvageListRef('${mode}')[${idx}].width=parseFraction(this.value);}" />
      <select onchange="getSalvageListRef('${mode}')[${idx}].location=this.value">
        ${locs.map(ln => `<option value="${esc(ln)}" ${row.location === ln ? "selected" : ""}>${esc(ln)}</option>`).join("")}
      </select>
      <input type="text" value="${esc(row.note)}" placeholder="e.g. Left half of miscut" oninput="getSalvageListRef('${mode}')[${idx}].note=this.value" />
      <button type="button" class="btn btn-ghost btn-sm" onclick="removeSalvageRow('${mode}',${idx})">✕</button>
    </div>
  `).join("");
}

function saveSalvageBoardsToInventory(salvageBoardObjs, usedSet = new Set()) {
  let savedCount = 0;
  (salvageBoardObjs || []).forEach(sb => {
    if (usedSet.has(sb)) return;
    if (typeof ensureLocationExists === "function" && sb.location) ensureLocationExists(sb.location);
    state.inventory.unshift({
      uid: uid("st"), stockId: sb.stockId, stockType: sb.stockType,
      species: sb.species, grade: sb.grade, thickness: sb.thickness,
      width: sb.width, length: sb.length, qty: 1, surfacing: sb.surfacing,
      grainLock: sb.grainLock, grainStyle: sb.grainStyle || "wavy", grainAngle: sb.grainAngle || 0,
      status: "Offcut", reservedForProjectId: null,
      location: sb.location || "Offcut Bin", cost: 0,
      notes: sb.notes || "Salvaged offcut",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: []
    });
    savedCount++;
  });
  return savedCount;
}

// --- OOPS / MISTAKE RECOVERY MODAL (PRODUCTION MODE) ---
function openRecutModal() {
  const proj = getActiveProject();
  if (!proj || !proj.production || !proj.production.steps.length) return;
  const step = proj.production.steps[proj.production.currentIndex];
  if (!step) return;

  pendingRecoveryPlan = null;
  document.getElementById("recutPreviewBox").style.display = "none";
  document.getElementById("recutApplyBtn").style.display = "none";

  let targetPart = null, targetBoard = null;
  if (step.boardUid) {
    targetBoard = proj.layout.boards.find(b => b.instanceUid === step.boardUid);
    if (targetBoard && step.parts && step.parts.length) {
      targetPart = targetBoard.placements.find(p => p.designator === step.parts[0]) || targetBoard.placements[0];
    }
  }
  if (!targetPart && step.parentDesignator) {
    for (const b of proj.layout.boards) {
      const found = b.placements.find(p => p.designator === step.parentDesignator);
      if (found) { targetPart = found; targetBoard = b; break; }
    }
  }
  if (!targetPart) {
    alert("Select a cutting step (or use Step 5: Finished Goods) to run Mistake Recovery.");
    return;
  }

  recutTargetDesignator = targetPart.designator;
  document.getElementById("recutContextInfo").innerHTML = `
    <strong>Miscut Part:</strong> <span class="designator-tag">${esc(targetPart.designator)}</span> <strong>${esc(targetPart.description)}</strong>
    (${formatFraction(targetPart.w)} × ${formatFraction(targetPart.h)} × ${formatFraction(targetPart.thickness)} on ${esc(targetBoard.stockId)})<br/>
    <span class="muted-sm">Log 1 or more usable salvaged pieces below (e.g., both halves of a wrong-dimension cut), then choose how to recover.</span>
  `;

  recutSalvageRows = [{
    id: uid("sv"),
    length: Math.max(4, snapVal(targetPart.w * 0.6)),
    width: targetPart.h,
    location: "Offcut Bin",
    note: `Salvaged from miscut [${targetPart.designator}]`
  }];
  renderSalvageRows("recut");
  document.getElementById("recutModal").classList.add("open");
}

function closeRecutModal() { document.getElementById("recutModal").classList.remove("open"); }

function previewRecoveryPlan() {
  const proj = getActiveProject();
  if (!proj || !recutTargetDesignator) return;

  const sim = simulateWorkbenchAtStep(proj, proj.production.currentIndex || 0);
  pendingRecoveryPlan = buildRemainingRecoveryPlan(proj, recutTargetDesignator, recutSalvageRows, sim.workbenchPieces);
  if (!pendingRecoveryPlan) return;

  const box = document.getElementById("recutPreviewBox");
  box.style.display = "block";
  const rp = pendingRecoveryPlan;
  let html = `<div class="sub-panel"><div class="sub-panel-title">Recovery Plan Preview (${rp.remainingCount} Remaining Part${rp.remainingCount > 1 ? "s" : ""})</div>`;

  if (rp.usedSalvageObjs.length) {
    html += `<div class="alert alert-success">♻ <strong>${rp.usedSalvageObjs.length} Salvaged Piece(s) Reused Immediately!</strong> Covers: <strong>${esc(rp.usedSalvageObjs.flatMap(s => s.placements.map(p => `[${p.designator}]`)).join(", "))}</strong></div>`;
  }
  if (rp.unusedSalvageObjs.length) {
    html += `<div class="alert alert-info">♻ <strong>${rp.unusedSalvageObjs.length} Salvaged Piece(s)</strong> will be logged back into <strong>Stock Manager</strong> (${rp.unusedSalvageObjs.map(s => `${esc(s.stockId)}: ${formatFraction(s.length)}×${formatFraction(s.width)}`).join(", ")}).</div>`;
  }
  if (rp.usedRecoveryBoards.length) {
    html += `<div style="margin-bottom:8px;"><strong>Replacement Stock Found:</strong><ul class="help-list" style="margin-top:4px;">${rp.usedRecoveryBoards.map(b => `<li><strong>${esc(b.stockId)}</strong> (${esc(b.species)} ${esc(b.grade)}): ${b.placements.map(p => `<span class="designator-tag">${esc(p.designator)}</span> ${esc(p.description)}`).join(", ")}</li>`).join("")}</ul></div>`;
  }
  if (rp.stillShort.length > 0) {
    html += `<div class="alert alert-error" style="margin-bottom:0;"><strong>🛒 Store Stock Needed:</strong><ul class="help-list" style="margin-top:6px;">${rp.shoppingShortages.map(sh => `<li><strong>${esc(sh.summary)}</strong> — for ${sh.partCodes.join(", ")}</li>`).join("")}</ul></div>`;
    document.getElementById("recutApplyBtn").style.display = "none";
  } else {
    html += `<div class="alert alert-success" style="margin-bottom:0;">✓ <strong>All remaining parts covered by in-shop stock!</strong> Choose <strong>Find Replacement &amp; Resume</strong> or <strong>Regenerate Job Fully</strong>.</div>`;
    document.getElementById("recutApplyBtn").style.display = "inline-flex";
  }
  box.innerHTML = html + `</div>`;
}

function applyRecoveryAction(actionMode) {
  const proj = getActiveProject();
  if (!proj || !recutTargetDesignator) return;

  if (!pendingRecoveryPlan) {
    const sim = simulateWorkbenchAtStep(proj, proj.production.currentIndex || 0);
    pendingRecoveryPlan = buildRemainingRecoveryPlan(proj, recutTargetDesignator, recutSalvageRows, sim.workbenchPieces);
  }
  const rp = pendingRecoveryPlan;
  if (!rp) return;

  proj.remakeLog = proj.remakeLog || [];
  proj.remakeLog.push({ ts: Date.now(), designator: rp.ruinedDesignator, type: `mid_cut_${actionMode}`, salvagedCount: rp.salvageBoardObjs.length });

  if (actionMode === "shopping") {
    saveSalvageBoardsToInventory(rp.salvageBoardObjs);
    const targetItem = rp.remainingItems.find(it => it.designator === rp.ruinedDesignator);
    if (targetItem) {
      proj.layout.unplaced = proj.layout.unplaced || [];
      if (!proj.layout.unplaced.some(u => u.designator === targetItem.designator)) proj.layout.unplaced.push({ ...targetItem });
      proj.layout.shoppingList = computeShoppingList(proj.layout.unplaced, []);
      proj.production.deferredItems = proj.layout.unplaced.map(u => ({ ...u }));
    }
    closeRecutModal();
    saveState();
    if (typeof renderAll === "function") renderAll();
    renderProductionTab();
    alert(`Saved ${rp.salvageBoardObjs.length} salvaged piece(s) to Stock Manager and added [${rp.ruinedDesignator}] to your Shopping List.`);
    return;
  }

  if (actionMode === "regenerate") {
    // Save ALL salvaged pieces into Stock Manager first, unlock snapshot, and open Cut Layout with fresh layout for remaining parts
    saveSalvageBoardsToInventory(rp.salvageBoardObjs);
    const completedIds = new Set(Object.keys(proj.completedSteps || {}).filter(k => proj.completedSteps[k]));
    const keptCompletedBoards = proj.layout.boards.filter(b => (b.boardCuts || []).some(c => completedIds.has(c.id)));

    // Re-pack remaining items using all available stock INCLUDING newly saved salvage
    const freshPlan = buildRemainingRecoveryPlan(proj, rp.ruinedDesignator, [], []);
    proj.layout.boards = [...keptCompletedBoards, ...freshPlan.usedRecoveryBoards];
    proj.layout.unplaced = freshPlan.stillShort.map(u => ({ ...u }));
    proj.layout.shoppingList = freshPlan.shoppingShortages;

    proj.production.snapshotLocked = false;
    proj.production.active = false;
    proj.production.paused = false;
    proj.workflow.layoutGenerated = true;
    proj.workflow.layoutAccepted = false;
    proj.workflow.cutListFinalized = false;
    releaseWakeLock();

    recomputeCutsAndOffcuts();
    closeRecutModal();
    saveState();
    if (typeof renderAll === "function") renderAll();
    if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-diagrams");
    return;
  }

  // actionMode === "replace"
  saveSalvageBoardsToInventory(rp.unusedSalvageObjs);
  const completedIds = new Set(Object.keys(proj.completedSteps || {}).filter(k => proj.completedSteps[k]));
  const keptCompletedBoards = proj.layout.boards.filter(b => (b.boardCuts || []).some(c => completedIds.has(c.id)));
  proj.layout.boards = [...keptCompletedBoards, ...rp.usedRecoveryBoards];
  proj.layout.unplaced = rp.stillShort.map(u => ({ ...u }));
  proj.layout.shoppingList = rp.shoppingShortages;

  recomputeCutsAndOffcuts();
  const built = buildProductionQueue(proj);
  proj.production.steps = built.steps;
  proj.production.deferredSteps = built.deferredSteps;
  proj.production.deferredItems = rp.stillShort.map(u => ({ ...u }));

  const nextOpen = proj.production.steps.findIndex(s => !proj.completedSteps[s.id]);
  if (nextOpen >= 0) { proj.production.currentIndex = nextOpen; proj.production.active = true; proj.production.paused = false; }
  else { proj.production.active = false; proj.production.paused = true; releaseWakeLock(); }

  closeRecutModal();
  saveState();
  if (typeof renderAll === "function") renderAll();
  renderProductionTab();
}

// --- POST-CUT REMAKE MODAL (FROM STEP 5: FINISHED GOODS OR PRODUCTION) ---
function openRemakeModal(designator) {
  const proj = getActiveProject();
  if (!proj || !proj.layout) return;

  let placement = null, sourceBoard = null;
  for (const b of (proj.layout.boards || [])) {
    const found = b.placements.find(p => p.designator === designator);
    if (found) { placement = found; sourceBoard = b; break; }
  }
  const baseDesig = designator.split(".")[0];
  const parentPart = (proj.parts || []).find(p => p.designator === designator || p.designator === baseDesig);
  if (!placement && !parentPart) { alert(`Could not locate finished part [${designator}].`); return; }

  activeRemakeDesignator = designator;
  pendingRemakePlan = null;

  const [sp, gr] = ((placement?.materialKey || parentPart?.materialKey || "Stock|Standard")).split("|");
  activeRemakeSourceMeta = {
    designator, description: placement?.description || parentPart?.description || designator,
    species: sourceBoard?.species || sp, grade: sourceBoard?.grade || gr || "",
    stockType: sourceBoard?.stockType || placement?.stockType || "sheet",
    thickness: sourceBoard?.targetThickness || placement?.thickness || parentPart?.thickness || 0.75,
    length: placement?.w || parentPart?.length || 12, width: placement?.h || parentPart?.width || 12,
    grainLock: sourceBoard ? sourceBoard.grainLock : true, placement, parentPart
  };

  document.getElementById("remakeContextInfo").innerHTML = `
    <strong>Sending Back to Workflow:</strong> <span class="designator-tag">${esc(designator)}</span> <strong>${esc(activeRemakeSourceMeta.description)}</strong>
    (${formatFraction(activeRemakeSourceMeta.length)} × ${formatFraction(activeRemakeSourceMeta.width)} × ${formatFraction(activeRemakeSourceMeta.thickness)} — ${esc(activeRemakeSourceMeta.species)} ${esc(activeRemakeSourceMeta.grade)})
  `;

  const hasSolidTrim = !!(parentPart?.edgeTrim?.enabled && parentPart.edgeTrim.type === "solid");
  const hasSurface = !!(parentPart?.surface?.enabled);
  document.getElementById("remakeCompositeScopeWrap").style.display = (hasSolidTrim || hasSurface) ? "block" : "none";
  document.getElementById("remakeTrimCheckWrap").style.display = hasSolidTrim ? "inline-flex" : "none";
  document.getElementById("remakeSurfaceCheckWrap").style.display = hasSurface ? "inline-flex" : "none";
  document.getElementById("remakeIncludeTrim").checked = hasSolidTrim;
  document.getElementById("remakeIncludeSurface").checked = hasSurface;

  remakeSalvageRows = [{
    id: uid("sv"),
    length: Math.max(4, snapVal(activeRemakeSourceMeta.length * 0.65)),
    width: Math.max(4, snapVal(activeRemakeSourceMeta.width * 0.75)),
    location: "Offcut Bin",
    note: `Salvaged from damaged [${designator}]`
  }];
  renderSalvageRows("remake");

  document.getElementById("remakePreviewBox").style.display = "none";
  document.getElementById("remakeApplyBtn").style.display = "none";
  document.getElementById("remakeModal").classList.add("open");
}

function closeRemakeModal() { document.getElementById("remakeModal").classList.remove("open"); }

function buildRemakeItemsForActive(proj) {
  const remakeItems = [], meta = activeRemakeSourceMeta, p = meta.parentPart, remakeDesig = `${meta.designator}-RM`;
  if (meta.placement) {
    remakeItems.push({ ...meta.placement, designator: remakeDesig, description: `${meta.description} (Remake)`, length: meta.placement.w, width: meta.placement.h });
  } else if (p) {
    const core = computeCoreCutDimensions(p, proj);
    remakeItems.push({ uid: uid("rm"), parentPartUid: p.uid, parentDesignator: remakeDesig, designator: remakeDesig, description: `${p.description} (Remake)`, role: "core", materialKey: p.materialKey, stockType: meta.stockType, thickness: p.thickness, length: core.coreLen, width: core.coreWid });
  }

  const incTrim = document.getElementById("remakeIncludeTrim")?.checked;
  const incSurf = document.getElementById("remakeIncludeSurface")?.checked;
  if (incTrim || incSurf) {
    (proj.layout.boards || []).forEach(b => {
      b.placements.forEach(pl => {
        if (pl.parentDesignator === meta.designator) {
          if (incTrim && pl.role === "edge_trim") remakeItems.push({ ...pl, designator: `${pl.designator}-RM`, description: `${pl.description} (Remake)`, length: pl.w, width: pl.h });
          if (incSurf && pl.role === "surface") remakeItems.push({ ...pl, designator: `${pl.designator}-RM`, description: `${pl.description} (Remake)`, length: pl.w, width: pl.h });
        }
      });
    });
  }
  return remakeItems;
}

function previewRemakePlan() {
  const proj = getActiveProject();
  if (!proj || !activeRemakeSourceMeta) return;
  const remakeItems = buildRemakeItemsForActive(proj);
  const sim = proj.production?.steps?.length ? simulateWorkbenchAtStep(proj, proj.production.currentIndex || 0) : { workbenchPieces: [] };
  pendingRemakePlan = buildPostCutRemakePlan(proj, remakeItems, remakeSalvageRows, activeRemakeSourceMeta, sim.workbenchPieces);

  const box = document.getElementById("remakePreviewBox");
  box.style.display = "block";
  const rp = pendingRemakePlan;
  let html = `<div class="sub-panel"><div class="sub-panel-title">Post-Cut Remake &amp; Multi-Piece Salvage Plan</div>`;

  if (rp.usedSalvageObjs.length) {
    html += `<div class="alert alert-success">♻ <strong>${rp.usedSalvageObjs.length} Salvaged Piece(s) Reused!</strong> Clean section covers part of the remake.</div>`;
  }
  if (rp.unusedSalvageObjs.length) {
    html += `<div class="alert alert-info">♻ <strong>${rp.unusedSalvageObjs.length} Salvaged Piece(s)</strong> will be saved into <strong>Stock Manager</strong> (${rp.unusedSalvageObjs.map(s => `${esc(s.stockId)}: ${formatFraction(s.length)}×${formatFraction(s.width)}`).join(", ")}).</div>`;
  }
  if (rp.usedBoards.length) {
    html += `<div style="margin-bottom:8px;"><strong>Replacement Stock Assigned:</strong><ul class="help-list" style="margin-top:4px;">${rp.usedBoards.map(b => `<li><strong>${esc(b.stockId)}</strong> (${esc(b.species)} ${esc(b.grade)}): ${b.placements.map(pl => `<span class="designator-tag">${esc(pl.designator)}</span> ${esc(pl.description)}`).join(", ")}</li>`).join("")}</ul></div>`;
  }
  if (rp.stillShort.length) {
    html += `<div class="alert alert-error" style="margin-bottom:0;"><strong>🛒 Store Stock Needed for Remake:</strong><ul class="help-list" style="margin-top:6px;">${rp.shoppingShortages.map(sh => `<li><strong>${esc(sh.summary)}</strong> — for ${sh.partCodes.join(", ")}</li>`).join("")}</ul></div>`;
    document.getElementById("remakeApplyBtn").style.display = "none";
  } else {
    html += `<div class="alert alert-success" style="margin-bottom:0;">✓ <strong>Replacement cuts ready!</strong> Queue directly to Production Mode or open Cut Layout to position manually.</div>`;
    document.getElementById("remakeApplyBtn").style.display = "inline-flex";
  }
  box.innerHTML = html + `</div>`;
}

function applyRemakePlan(actionMode = "replace") {
  const proj = getActiveProject();
  if (!proj || !activeRemakeSourceMeta) return;
  if (!pendingRemakePlan) {
    const remakeItems = buildRemakeItemsForActive(proj);
    const sim = proj.production?.steps?.length ? simulateWorkbenchAtStep(proj, proj.production.currentIndex || 0) : { workbenchPieces: [] };
    pendingRemakePlan = buildPostCutRemakePlan(proj, remakeItems, remakeSalvageRows, activeRemakeSourceMeta, sim.workbenchPieces);
  }
  const rp = pendingRemakePlan;

  proj.remakeLog = proj.remakeLog || [];
  proj.remakeLog.push({ ts: Date.now(), designator: activeRemakeDesignator, type: `post_cut_${actionMode}`, salvagedCount: rp.salvageBoardObjs.length });

  if (actionMode === "shopping") {
    saveSalvageBoardsToInventory(rp.salvageBoardObjs);
    proj.layout.unplaced = [...(proj.layout.unplaced || []), ...rp.remakeItems];
    proj.layout.shoppingList = computeShoppingList(proj.layout.unplaced, []);
    proj.production.deferredItems = proj.layout.unplaced.map(u => ({ ...u }));
    closeRemakeModal();
    saveState();
    if (typeof renderAll === "function") renderAll();
    alert(`Saved ${rp.salvageBoardObjs.length} salvaged piece(s) and added remake [${activeRemakeDesignator}] to your Shopping List.`);
    return;
  }

  saveSalvageBoardsToInventory(rp.unusedSalvageObjs);
  if (rp.usedBoards.length) proj.layout.boards.push(...rp.usedBoards);
  if (rp.stillShort.length) {
    proj.layout.unplaced = [...(proj.layout.unplaced || []), ...rp.stillShort];
    proj.layout.shoppingList = computeShoppingList(proj.layout.unplaced, []);
  }

  recomputeCutsAndOffcuts();
  proj.status = "In Progress";

  if (actionMode === "regenerate") {
    proj.production.snapshotLocked = false;
    proj.production.active = false;
    proj.production.paused = false;
    proj.workflow.layoutGenerated = true;
    proj.workflow.layoutAccepted = false;
    proj.workflow.cutListFinalized = false;
    releaseWakeLock();
    closeRemakeModal();
    saveState();
    if (typeof renderAll === "function") renderAll();
    if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-diagrams");
    return;
  }

  // actionMode === "replace": inject straight into Production Mode
  const built = buildProductionQueue(proj);
  proj.production.steps = built.steps;
  proj.production.deferredSteps = built.deferredSteps;
  proj.production.deferredItems = (proj.layout.unplaced || []).map(u => ({ ...u }));
  const firstNew = proj.production.steps.findIndex(s => !proj.completedSteps[s.id]);
  if (firstNew >= 0) { proj.production.currentIndex = firstNew; proj.production.active = true; proj.production.paused = false; }

  closeRemakeModal();
  saveState();
  if (typeof renderAll === "function") renderAll();
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-production");
}

function resumeDeferredPartsWithNewStock(newStockItem) {
  const proj = getActiveProject();
  if (!proj || !proj.layout) return false;
  const deferred = (proj.layout.unplaced || []).length ? proj.layout.unplaced : (proj.production && proj.production.deferredItems) || [];
  if (!deferred.length) return false;

  const newInstances = [];
  for (let i = 1; i <= (newStockItem.qty || 1); i++) newInstances.push(createBoardInstance(newStockItem, i, newStockItem.qty || 1));

  const stillUnplaced = packItemsOntoBoards(deferred.map(d => ({ ...d, pinBoard: "" })), newInstances, { useOffcutsFirst: true });
  const newlyUsed = newInstances.filter(b => b.placements.length > 0);
  if (!newlyUsed.length) return false;

  proj.layout.boards.push(...newlyUsed);
  proj.layout.unplaced = stillUnplaced;
  proj.layout.shoppingList = computeShoppingList(stillUnplaced, []);
  recomputeCutsAndOffcuts();

  if (proj.production && proj.production.snapshotLocked) {
    const built = buildProductionQueue(proj);
    proj.production.steps = built.steps;
    proj.production.deferredSteps = built.deferredSteps;
    proj.production.deferredItems = stillUnplaced.map(u => ({ ...u }));
    const nextOpen = proj.production.steps.findIndex(s => !proj.completedSteps[s.id]);
    if (nextOpen >= 0) proj.production.currentIndex = nextOpen;
    proj.status = "In Progress";
  }

  saveState();
  return true;
}
