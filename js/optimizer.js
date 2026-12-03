/* =========================================================================
   CutFlow v2.2 — js/optimizer.js
   Saw-Aware & Blade-Aware Guillotine Packer, Auto Blade Selection + Exact
   Kerf Math, Split Track Saw Stages (Stage 1 Rips / Stage 4B Wide Crosscuts),
   Smart Track Rail Placement (Finished Side vs Narrow-Keeper +1 Kerf Offset),
   Foolproof 4-Part Cut Instructions, Inline Safety Callouts, Pull-from-Rack
   Checklist, Gated Workflow State, Composite/Panel Engine & Remake Recovery
   ========================================================================= */

// =========================================================================
// 1. GEOMETRY & 3-TIER INCLUSION COLLISION HELPERS
// =========================================================================
function rectsOverlap(a, b, tol = 0.001) {
  return !(
    a.x + a.w <= b.x + tol ||
    b.x + b.w <= a.x + tol ||
    a.y + a.h <= b.y + tol ||
    b.y + b.h <= a.y + tol
  );
}

function rectStrictlyInside(inner, outer, margin = 0.25) {
  return (
    inner.x >= outer.x + margin - 0.001 &&
    inner.y >= outer.y + margin - 0.001 &&
    inner.x + inner.w <= outer.x + outer.w - margin + 0.001 &&
    inner.y + inner.h <= outer.y + outer.h - margin + 0.001
  );
}

function cutLineHitsRect(cut, rect, margin = 0.0625) {
  const rx1 = rect.x - margin;
  const rx2 = rect.x + rect.w + margin;
  const ry1 = rect.y - margin;
  const ry2 = rect.y + rect.h + margin;

  if (Math.abs(cut.y1 - cut.y2) < 0.001) {
    const y = cut.y1;
    const minX = Math.min(cut.x1, cut.x2);
    const maxX = Math.max(cut.x1, cut.x2);
    return y > ry1 && y < ry2 && maxX > rx1 && minX < rx2;
  } else {
    const x = cut.x1;
    const minY = Math.min(cut.y1, cut.y2);
    const maxY = Math.max(cut.y1, cut.y2);
    return x > rx1 && x < rx2 && maxY > ry1 && minY < ry2;
  }
}

function placementViolatesInclusions(rect, keepAways) {
  for (const ka of (keepAways || [])) {
    const tier = ka.tier || "avoid";
    if (tier === "ok") continue;
    if (rectsOverlap(rect, ka)) {
      if (tier === "avoid") return { violation: true, reason: `Hits Tier-1 Avoid zone (${ka.label})` };
      if (tier === "nocut" && !rectStrictlyInside(ka, rect, 0.25)) {
        return { violation: true, reason: `Edge cuts through Tier-2 No-Cut zone (${ka.label})` };
      }
    }
  }
  return { violation: false, reason: "" };
}

function detectBoardConflicts(board) {
  const conflicts = [];
  const partConflictSet = new Set();
  const cutConflictSet = new Set();

  board.placements.forEach((p, idx) => {
    if (p.x + p.w > board.length + 0.02 || p.y + p.h > board.width + 0.02 || p.x < -0.01 || p.y < -0.01) {
      partConflictSet.add(p.uid);
      conflicts.push(`[${p.designator}] extends outside ${board.stockId} bounds`);
    }
    const kaCheck = placementViolatesInclusions(p, board.keepAways);
    if (kaCheck.violation) {
      partConflictSet.add(p.uid);
      conflicts.push(`[${p.designator}] on ${board.stockId}: ${kaCheck.reason}`);
    }
    for (let j = idx + 1; j < board.placements.length; j++) {
      if (rectsOverlap(p, board.placements[j])) {
        partConflictSet.add(p.uid);
        partConflictSet.add(board.placements[j].uid);
        conflicts.push(`Overlap on ${board.stockId}: [${p.designator}] overlaps [${board.placements[j].designator}]`);
      }
    }
  });

  (board.boardCuts || []).forEach(c => {
    for (const ka of (board.keepAways || [])) {
      const tier = ka.tier || "avoid";
      if ((tier === "avoid" || tier === "nocut") && cutLineHitsRect(c, ka, 0.05)) {
        cutConflictSet.add(c.id);
        conflicts.push(`Cut #${c.num} on ${board.stockId} slices through ${tier === "avoid" ? "Tier-1 Avoid" : "Tier-2 No-Cut"} zone (${ka.label})`);
      }
    }
    for (const p of board.placements) {
      const interior = { x: p.x + 0.12, y: p.y + 0.12, w: Math.max(0, p.w - 0.24), h: Math.max(0, p.h - 0.24) };
      if (interior.w > 0.1 && interior.h > 0.1 && cutLineHitsRect(c, interior, 0)) {
        cutConflictSet.add(c.id);
        partConflictSet.add(p.uid);
        conflicts.push(`Overcut on ${board.stockId}: Cut #${c.num} cuts through [${p.designator}] (shift part to align straight guillotine cuts)`);
      }
    }
  });

  board.conflicts = conflicts;
  board.partConflictIds = [...partConflictSet];
  board.cutConflictIds = [...cutConflictSet];
  return conflicts;
}

// =========================================================================
// 2. MULTI-BLADE AUTO-SELECTION & SAW ROUTING ENGINE
// =========================================================================
function getSawRackKey(sawKey) {
  if (sawKey === "table") return "tableSaw";
  if (sawKey === "track") return "trackSaw";
  if (sawKey === "miter") return "miterSaw";
  if (sawKey === "band") return "bandSaw";
  return null;
}

function chooseBladeForCut(sawKey, stockType, cutType, overrideBladeId) {
  const rackKey = getSawRackKey(sawKey);
  const sawObj = rackKey && state.shop[rackKey] ? state.shop[rackKey] : null;
  const blades = (sawObj && Array.isArray(sawObj.blades) && sawObj.blades.length) ? sawObj.blades : [];

  if (overrideBladeId) {
    const manual = blades.find(b => b.id === overrideBladeId);
    if (manual) return { ...manual, bladeOverridden: true };
  }

  if (!blades.length) {
    return {
      id: `${sawKey}_default`,
      name: "Standard Blade",
      kerf: (sawObj && sawObj.kerf) || 0.125,
      specialty: "combo",
      bladeOverridden: false
    };
  }

  // Priority order by material & cut type
  let priority = ["combo", "finish", "rip", "laminate", "resaw"];
  if (sawKey === "band") {
    priority = ["resaw", "combo", "finish", "rip"];
  } else if (stockType === "laminate") {
    priority = ["laminate", "finish", "combo", "rip"];
  } else if (stockType === "sheet" || stockType === "veneer") {
    priority = ["finish", "laminate", "combo", "rip"];
  } else if (cutType === "rip") {
    priority = ["rip", "combo", "finish"];
  } else {
    priority = ["finish", "combo", "rip"];
  }

  for (const spec of priority) {
    const match = blades.find(b => b.specialty === spec);
    if (match) return { ...match, bladeOverridden: false };
  }
  return { ...blades[0], bladeOverridden: false };
}

function getSawMeta(sawKey, stockType, cutType, overrideBladeId) {
  const s = state.shop;
  let base = { saw: "table", name: "Manual / Verify Saw", kerf: 0.125 };
  if (sawKey === "track") base = { saw: "track", name: s.trackSaw.name || "Track Saw", kerf: s.trackSaw.kerf || 0.09375 };
  else if (sawKey === "table") base = { saw: "table", name: s.tableSaw.name || "Table Saw", kerf: s.tableSaw.kerf || 0.125 };
  else if (sawKey === "miter") base = { saw: "miter", name: s.miterSaw.name || "Miter Saw", kerf: s.miterSaw.kerf || 0.125 };
  else if (sawKey === "band") base = { saw: "band", name: s.bandSaw.name || "Bandsaw", kerf: s.bandSaw.kerf || 0.03125 };
  else if (sawKey === "circular") base = { saw: "track", name: s.optional.circularSaw.name, kerf: s.optional.circularSaw.kerf };
  else if (sawKey === "panel") base = { saw: "track", name: s.optional.panelSaw.name, kerf: s.optional.panelSaw.kerf };
  else if (sawKey === "sled") base = { saw: "table", name: s.optional.crosscutSled.name, kerf: s.tableSaw.kerf };
  else if (sawKey === "radial") base = { saw: "miter", name: s.optional.radialArmSaw.name, kerf: s.optional.radialArmSaw.kerf };
  else if (sawKey === "custom") base = { saw: "table", name: s.optional.customTool.name, kerf: s.optional.customTool.kerf };

  const blade = chooseBladeForCut(base.saw, stockType, cutType, overrideBladeId);
  return {
    ...base,
    kerf: blade.kerf || base.kerf,
    bladeId: blade.id,
    bladeName: blade.name,
    bladeSpecialty: blade.specialty,
    bladeOverridden: !!blade.bladeOverridden
  };
}

function analyzeTrackRailPlacement(keeperDim, dropDim, kerf) {
  const railW = (state.shop.trackSaw && state.shop.trackSaw.railWidth) || 7.25;
  if (keeperDim >= railW - 0.05) {
    return {
      side: "keeper",
      railWidth: railW,
      narrowWarning: false,
      bothNarrow: false,
      offsetNote: `Place guide rail on the ${formatFraction(keeperDim)} FINISHED/KEEPER side (splinter strip right on your mark; ${formatFraction(kerf, 32)} blade kerf falls on the waste/drop side).`
    };
  }
  if (dropDim >= railW - 0.05) {
    return {
      side: "offcut",
      railWidth: railW,
      narrowWarning: true,
      bothNarrow: false,
      offsetNote: `⚠ Narrow finished side (${formatFraction(keeperDim)} < ${formatFraction(railW)} rail width): Place guide rail on the OFFCUT side and offset +${formatFraction(kerf, 32)} (+1 kerf) so the blade cuts on the waste side of your mark.`
    };
  }
  return {
    side: "offcut",
    railWidth: railW,
    narrowWarning: true,
    bothNarrow: true,
    offsetNote: `⚠ Both sides narrower than ${formatFraction(railW)} rail: Support rail overhang with same-thickness scrap, place rail on waste side, and offset +${formatFraction(kerf, 32)} (+1 kerf) so finished piece stays exact.`
  };
}

function chooseSawForCut(cutType, thickness, cutDimension, pieceLength, pieceWidth, overrideSaw, stockType, overrideBladeId) {
  const s = state.shop;
  const withBlade = (sawKey, customName, note, extra = {}) => {
    const meta = getSawMeta(sawKey, stockType, cutType, overrideBladeId);
    return { ...meta, name: customName || meta.name, note, ...extra };
  };

  if (overrideSaw) {
    return withBlade(overrideSaw, null, "Manual saw override", { overridden: true });
  }

  // Laminate / Veneer routing
  if (stockType === "laminate" || stockType === "veneer") {
    if (cutDimension > (s.tableSaw.enabled ? s.tableSaw.maxRip : 0) || pieceWidth > 24) {
      if (s.trackSaw.enabled && pieceLength <= s.trackSaw.maxLength) {
        return withBlade("track", null, `${stockTypeLabel(stockType)} sheet breakdown`);
      }
    }
    if (s.tableSaw.enabled && cutDimension <= s.tableSaw.maxRip) {
      return withBlade("table", null, `${stockTypeLabel(stockType)} strip cut`);
    }
    if (s.trackSaw.enabled) {
      return withBlade("track", null, `${stockTypeLabel(stockType)} track cut`);
    }
  }

  // Thick stock > Table Saw depth
  if (s.tableSaw.enabled && thickness > s.tableSaw.maxDepth + 0.001) {
    if (s.bandSaw.enabled && thickness <= s.bandSaw.maxDepth + 0.001 && cutDimension <= s.bandSaw.maxThroat + 0.001) {
      return withBlade("band", null, "Thick stock (> Table Saw depth)");
    }
    if (s.optional.customTool.enabled && thickness <= s.optional.customTool.maxDepth) {
      return withBlade("custom", s.optional.customTool.name, "Custom machine thick cut");
    }
    return withBlade("band", "Exceeds Saw Depth", `⚠ Thickness ${formatFraction(thickness)} exceeds saw depth limits`, { capacityWarning: true });
  }

  if (cutType === "rip") {
    if (s.tableSaw.enabled && cutDimension < s.tableSaw.minSafeRip - 0.001) {
      if (s.bandSaw.enabled && thickness <= s.bandSaw.maxDepth) {
        return withBlade("band", null, "Skinny rip routed to Bandsaw for safety");
      }
      return withBlade("table", null, "Thin rip — use thin-rip jig & push block");
    }

    // Check Track Saw both-sides-narrow edge case (Issue #4): prefer Table Saw if piece fits
    const railW = (s.trackSaw && s.trackSaw.railWidth) || 7.25;
    const dropEst = Math.max(0, pieceWidth - cutDimension);
    const bothTooNarrowForRail = cutDimension < railW && dropEst < railW;

    if (!bothTooNarrowForRail && (cutDimension > (s.tableSaw.enabled ? s.tableSaw.maxRip : 0) + 0.001 || pieceWidth > 30)) {
      if (s.optional.panelSaw.enabled && thickness <= s.optional.panelSaw.maxDepth) {
        return withBlade("panel", s.optional.panelSaw.name, "Panel Saw sheet breakdown");
      }
      if (s.trackSaw.enabled && thickness <= s.trackSaw.maxDepth + 0.001 && pieceLength <= s.trackSaw.maxLength + 0.001) {
        return withBlade("track", null, "Sheet breakdown / wide rip");
      }
      if (s.optional.circularSaw.enabled && thickness <= s.optional.circularSaw.maxDepth) {
        return withBlade("circular", s.optional.circularSaw.name, "Circular Saw + Guide sheet breakdown");
      }
    }

    if (s.tableSaw.enabled && cutDimension <= s.tableSaw.maxRip + 0.001 && thickness <= s.tableSaw.maxDepth + 0.001) {
      return withBlade("table", null, "Table Saw fence rip");
    }
    if (s.trackSaw.enabled && thickness <= s.trackSaw.maxDepth + 0.001) {
      return withBlade("track", null, "Track Saw rip");
    }
    if (s.optional.circularSaw.enabled && thickness <= s.optional.circularSaw.maxDepth + 0.001) {
      return withBlade("circular", s.optional.circularSaw.name, "Circular Saw + Guide rip");
    }
  } else {
    if (s.miterSaw.enabled && pieceWidth <= s.miterSaw.maxWidth + 0.001 && thickness <= s.miterSaw.maxDepth + 0.001) {
      return withBlade("miter", null, "Miter Saw stop-block crosscut");
    }
    if (s.optional.crosscutSled.enabled && pieceWidth <= s.optional.crosscutSled.maxWidth + 0.001 && thickness <= s.optional.crosscutSled.maxDepth + 0.001) {
      return withBlade("sled", s.optional.crosscutSled.name, "Crosscut Sled");
    }
    if (s.optional.radialArmSaw.enabled && pieceWidth <= s.optional.radialArmSaw.maxWidth + 0.001 && thickness <= s.optional.radialArmSaw.maxDepth + 0.001) {
      return withBlade("radial", s.optional.radialArmSaw.name, "Radial Arm Saw crosscut");
    }
    if (s.trackSaw.enabled && thickness <= s.trackSaw.maxDepth + 0.001 && pieceWidth <= s.trackSaw.maxLength + 0.001) {
      return withBlade("track", null, "Wide crosscut (> Miter Saw limit)");
    }
    if (s.optional.circularSaw.enabled && thickness <= s.optional.circularSaw.maxDepth) {
      return withBlade("circular", s.optional.circularSaw.name, "Circular Saw + Guide crosscut");
    }
    if (s.tableSaw.enabled && thickness <= s.tableSaw.maxDepth + 0.001) {
      return withBlade("table", null, "Table Saw miter fence crosscut");
    }
  }

  return withBlade("table", "Manual / Enable Saw in My Shop", "Enable saws in My Shop for automatic routing", { capacityWarning: true });
}

// =========================================================================
// 3. FOOLPROOF 4-PART CUT INSTRUCTIONS & INLINE SAFETY CALLOUTS
// =========================================================================
function buildDetailedCutInstruction(cut, board, pieceL, pieceW, keeperDim, dropDim, railInfo, isRoughTrim = false) {
  const pieceTag = cut.stripName ? `${board.stockId} (${cut.stripName})` : board.stockId;
  const sizeStr = `${formatFraction(pieceW)} × ${formatFraction(pieceL)}`;
  const longLbl = pieceL >= pieceW ? `LONG ${formatFraction(pieceL)} edge` : `grain-direction ${formatFraction(pieceL)} edge`;
  const shortLbl = pieceW <= pieceL ? `SHORT ${formatFraction(pieceW)} width` : `${formatFraction(pieceW)} width`;
  const refEdgeName = board.edges?.bottom === "straight" ? "Bottom Straight edge" : "Bottom reference edge";
  const partStr = (cut.parts && cut.parts.length) ? ` → produces [${cut.parts.join(", ")}]` : "";

  if (cut.type === "rip") {
    if (isRoughTrim) {
      return `Lay ${pieceTag} (${sizeStr}) with the ${refEdgeName} tight against the fence. Trim off the rough edge to true the board cleanly to ${formatFraction(keeperDim)} wide.`;
    }
    if (cut.saw === "track") {
      return `Lay ${pieceTag} (${sizeStr}) flat. Measure ${formatFraction(keeperDim)} in from the ${refEdgeName} (${longLbl}) at both ends. Clamp track along the ${longLbl}. ${railInfo.offsetNote} Drop side leaves ${formatFraction(dropDim)} × ${formatFraction(pieceL)}.`;
    }
    if (cut.saw === "band") {
      return `Set Bandsaw fence to ${formatFraction(keeperDim)} (blade to fence). Feed ${pieceTag} (${sizeStr}) with the ${longLbl} (${refEdgeName}) tight against the fence. Keeper (${formatFraction(keeperDim)}) stays between blade and fence; ${formatFraction(dropDim)} drops left.`;
    }
    return `Set Table Saw fence to ${formatFraction(keeperDim)} (blade to fence). Run ${pieceTag} (${sizeStr}) with the ${longLbl} (${refEdgeName}) tight against the fence. Keeper (${formatFraction(keeperDim)}) stays between blade and fence; ${formatFraction(dropDim)} drops to the left.`;
  } else {
    // Crosscut across the strip width
    if (cut.saw === "miter") {
      return `Set Miter Saw stop block ${formatFraction(keeperDim)} from the blade. Place ${pieceTag} (${sizeStr}) with its ${longLbl} tight against the miter fence and the Left Square end against the stop block. Cut across the ${shortLbl}${partStr}.`;
    }
    if (cut.saw === "track") {
      return `Lay ${pieceTag} (${sizeStr}) flat. Measure ${formatFraction(keeperDim)} in from the Left Square ${shortLbl} end. Clamp track square across the ${shortLbl}. ${railInfo.offsetNote}${partStr}.`;
    }
    return `Set crosscut fence/stop to ${formatFraction(keeperDim)}. Hold ${pieceTag} (${sizeStr}) with its ${longLbl} square to the gauge and Left Square end on the stop. Cut across the ${shortLbl}${partStr}.`;
  }
}

function getCutSafetyNotes(cut, board, keeperDim, dropDim, railInfo) {
  const notes = [];
  if (cut.saw === "table" && cut.type === "rip" && keeperDim < 2.0) {
    notes.push(`Use push block & featherboard (narrow rip < ${formatFraction(2)}).`);
  }
  if (cut.saw === "table" && (board.stockType === "sheet" || board.stockType === "laminate" || board.stockType === "veneer")) {
    notes.push("Use a zero-clearance insert to prevent tear-out on plywood/laminate/veneer.");
  }
  if (cut.saw === "track" && railInfo && railInfo.narrowWarning) {
    notes.push(railInfo.offsetNote);
  }
  if (cut.saw === "band" && board.targetThickness >= 2.0) {
    notes.push("Check bandsaw fence drift and use a slow, steady feed on thick stock.");
  }
  return notes;
}

// =========================================================================
// 4. COMPOSITE CORE DIMENSION CALCULATOR
// =========================================================================
function computeCoreCutDimensions(part, proj) {
  let coreLen = part.length;
  let coreWid = part.width;

  const et = part.edgeTrim;
  if (et && et.enabled && et.type === "solid" && et.deductCore) {
    const t = et.thickness || 0;
    if (et.edges.front) coreWid -= t;
    if (et.edges.back) coreWid -= t;
    if (et.edges.left) coreLen -= t;
    if (et.edges.right) coreLen -= t;
  }

  let roughAdded = false;
  if (proj && proj.millingOversizeEnabled && !part.gluedPanel) {
    const isSolid = part.materialMode === "planned"
      ? part.plannedStockType === "solid"
      : state.inventory.some(b => `${b.species}|${b.grade}` === part.materialKey && b.stockType === "solid");
    if (isSolid) {
      coreLen += 2.0;
      coreWid += 0.25;
      roughAdded = true;
    }
  }

  return {
    coreLen: Math.max(0.5, snapVal(coreLen)),
    coreWid: Math.max(0.5, snapVal(coreWid)),
    roughAdded
  };
}

// =========================================================================
// 5. STOCK POOL & PHYSICAL BOARD EXPANSION
// =========================================================================
function getActiveSourceStock(proj) {
  const excluded = new Set(proj.excludedStockUids || []);
  const avail = state.inventory.filter(b => {
    if (b.status === "Used" || (b.qty || 0) <= 0) return false;
    if (b.reservedForProjectId && b.reservedForProjectId !== proj.id) return false;
    if (excluded.has(b.uid)) return false;
    return true;
  });
  if (proj.sourcingMode === "specific") {
    return avail.filter(b => (proj.selectedStockUids || []).includes(b.uid));
  }
  return avail;
}

function createBoardInstance(b, copyNum, totalQty) {
  const instId = totalQty > 1 ? `${b.stockId}#${copyNum}` : b.stockId;
  const edges = JSON.parse(JSON.stringify(b.edges || { bottom: "straight", top: "straight", left: "straight", right: "straight" }));
  const tL = getEdgeTrim(edges.left);
  const tR = getEdgeTrim(edges.right);
  const tB = getEdgeTrim(edges.bottom);
  const tT = getEdgeTrim(edges.top);
  const usable = {
    x: tL,
    y: tB,
    w: Math.max(0, b.length - tL - tR),
    h: Math.max(0, b.width - tB - tT)
  };
  return {
    instanceUid: uid("bi"),
    sourceUid: b.uid,
    stockId: instId,
    stockType: b.stockType || "solid",
    species: b.species,
    grade: b.grade,
    materialKey: `${b.species}|${b.grade}`,
    thickness: b.thickness,
    width: b.width,
    length: b.length,
    surfacing: b.surfacing || "S4S",
    grainLock: !!b.grainLock,
    grainStyle: b.grainStyle || "wavy",
    grainAngle: Number(b.grainAngle) || 0,
    status: b.status,
    location: b.location || "",
    cost: b.cost || 0,
    edges,
    keepAways: JSON.parse(JSON.stringify(b.keepAways || [])),
    usable,
    freeRects: [{ x: usable.x, y: usable.y, w: usable.w, h: usable.h }],
    placements: [],
    boardCuts: [],
    remnants: [],
    keeperOffcuts: [],
    strips: [],
    targetThickness: b.thickness,
    needsPlaning: false,
    isSalvage: !!b.isSalvage,
    isWorkbenchPiece: !!b.isWorkbenchPiece,
    conflicts: [],
    partConflictIds: [],
    cutConflictIds: []
  };
}

// =========================================================================
// 6. KERF-AWARE PACKER HELPER (USES AUTO-SELECTED BLADE KERF!)
// =========================================================================
function getPackingKerfForBoard(b) {
  const sawKey = (b.width > (state.shop.tableSaw.enabled ? state.shop.tableSaw.maxRip : 24) && state.shop.trackSaw.enabled)
    ? "track"
    : (state.shop.tableSaw.enabled ? "table" : state.shop.trackSaw.enabled ? "track" : "table");
  const blade = chooseBladeForCut(sawKey, b.stockType, "rip", null);
  return blade.kerf || 0.125;
}

function packItemsOntoBoards(items, boardInstances, options = {}) {
  const unplaced = [];
  const grainGroups = new Map();
  const soloItems = [];

  items.forEach(item => {
    if (item.grainGroup && item.role === "core") {
      const gKey = `${item.grainGroup}|${item.materialKey}|${item.thickness.toFixed(3)}|${item.grainMatchDir || "end"}`;
      if (!grainGroups.has(gKey)) grainGroups.set(gKey, []);
      grainGroups.get(gKey).push(item);
    } else {
      soloItems.push(item);
    }
  });

  const tryPlaceSingle = (item) => {
    const candidates = boardInstances.filter(b => {
      if (b.stockType === "banding") return false;
      if (b.materialKey !== item.materialKey) return false;
      if (item.pinBoard && b.sourceUid !== item.pinBoard) return false;

      const exactT = Math.abs(b.thickness - item.thickness) < 0.02;
      const canPlane = b.stockType === "solid" && state.shop.planer.enabled &&
        b.thickness > item.thickness + 0.01 &&
        b.width <= state.shop.planer.maxWidth + 0.5 &&
        b.thickness <= state.shop.planer.maxThick + 0.01;
      const trimCanShareBoard = item.role === "edge_trim" && b.stockType === "solid" &&
        b.thickness >= Math.min(item.thickness, item.width) - 0.02;

      if (!exactT && !canPlane && !trimCanShareBoard) return false;
      if (b.placements.length > 0 && item.role !== "edge_trim" && Math.abs(b.targetThickness - item.thickness) > 0.02) {
        return false;
      }
      return true;
    });

    candidates.sort((a, b) => {
      if (a.isWorkbenchPiece !== b.isWorkbenchPiece) return a.isWorkbenchPiece ? -1 : 1;
      if (a.isSalvage !== b.isSalvage) return a.isSalvage ? -1 : 1;
      const aStarted = a.placements.length > 0 ? 0 : 1;
      const bStarted = b.placements.length > 0 ? 0 : 1;
      if (aStarted !== bStarted) return aStarted - bStarted;
      const aExact = Math.abs(a.thickness - item.thickness) < 0.02 ? 0 : 1;
      const bExact = Math.abs(b.thickness - item.thickness) < 0.02 ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (options.useOffcutsFirst) {
        if (a.status === "Offcut" && b.status !== "Offcut") return -1;
        if (b.status === "Offcut" && a.status !== "Offcut") return 1;
      }
      return (a.width * a.length) - (b.width * b.length);
    });

    for (const b of candidates) {
      const kerf = getPackingKerfForBoard(b);
      const orientations = b.grainLock
        ? [{ w: item.length, h: item.width, rotated: false }]
        : [{ w: item.length, h: item.width, rotated: false }, { w: item.width, h: item.length, rotated: true }];

      for (let fIdx = 0; fIdx < b.freeRects.length; fIdx++) {
        const fr = b.freeRects[fIdx];
        for (const ori of orientations) {
          if (ori.w <= fr.w + 0.01 && ori.h <= fr.h + 0.01) {
            const testPositions = [{ x: fr.x, y: fr.y }];
            (b.keepAways || []).forEach(ka => {
              if (ka.tier === "ok") return;
              if (ka.x + ka.w + kerf + ori.w <= fr.x + fr.w + 0.01) testPositions.push({ x: ka.x + ka.w + kerf, y: fr.y });
              if (ka.y + ka.h + kerf + ori.h <= fr.y + fr.h + 0.01) testPositions.push({ x: fr.x, y: ka.y + ka.h + kerf });
            });

            for (const pos of testPositions) {
              const candRect = { x: pos.x, y: pos.y, w: ori.w, h: ori.h };
              const kaCheck = placementViolatesInclusions(candRect, b.keepAways);
              const hitsExisting = b.placements.some(pl => rectsOverlap(candRect, pl));
              if (!kaCheck.violation && !hitsExisting) {
                b.placements.push({
                  ...item,
                  x: snapVal(candRect.x),
                  y: snapVal(candRect.y),
                  w: ori.w,
                  h: ori.h,
                  rotated: ori.rotated
                });
                if (item.role !== "edge_trim") {
                  b.targetThickness = item.thickness;
                  if (b.thickness > item.thickness + 0.015) b.needsPlaning = true;
                }
                splitFreeRect(b, fIdx, fr, candRect, kerf);
                return true;
              }
            }
          }
        }
      }
    }
    return false;
  };

  const fallbackSolo = [];
  grainGroups.forEach(groupItems => {
    if (groupItems.length === 1) { fallbackSolo.push(groupItems[0]); return; }
    const dir = groupItems[0].grainMatchDir || "end";
    const sample = groupItems[0];
    const candidates = boardInstances.filter(b =>
      b.stockType !== "banding" &&
      b.materialKey === sample.materialKey &&
      (Math.abs(b.thickness - sample.thickness) < 0.02 ||
        (b.stockType === "solid" && state.shop.planer.enabled && b.thickness > sample.thickness + 0.01 && b.width <= state.shop.planer.maxWidth + 0.5))
    );

    let groupPlaced = false;
    for (const b of candidates) {
      const kerf = getPackingKerfForBoard(b);
      const totalW = dir === "end" ? groupItems.reduce((s, it) => s + it.length, 0) + kerf * (groupItems.length - 1) : Math.max(...groupItems.map(it => it.length));
      const totalH = dir === "side" ? groupItems.reduce((s, it) => s + it.width, 0) + kerf * (groupItems.length - 1) : Math.max(...groupItems.map(it => it.width));

      for (let fIdx = 0; fIdx < b.freeRects.length; fIdx++) {
        const fr = b.freeRects[fIdx];
        if (totalW <= fr.w + 0.01 && totalH <= fr.h + 0.01) {
          const blockRect = { x: fr.x, y: fr.y, w: totalW, h: totalH };
          if (!placementViolatesInclusions(blockRect, b.keepAways).violation && !b.placements.some(pl => rectsOverlap(blockRect, pl))) {
            let curX = fr.x, curY = fr.y;
            groupItems.forEach(it => {
              b.placements.push({ ...it, x: snapVal(curX), y: snapVal(curY), w: it.length, h: it.width, rotated: false });
              if (dir === "end") curX += it.length + kerf;
              else curY += it.width + kerf;
            });
            b.targetThickness = sample.thickness;
            if (b.thickness > sample.thickness + 0.015) b.needsPlaning = true;
            splitFreeRect(b, fIdx, fr, blockRect, kerf);
            groupPlaced = true;
            break;
          }
        }
      }
      if (groupPlaced) break;
    }

    if (!groupPlaced) groupItems.forEach(it => fallbackSolo.push(it));
  });

  const allSolo = [...soloItems, ...fallbackSolo];
  allSolo.sort((a, b) => {
    if (a.pinBoard && !b.pinBoard) return -1;
    if (!a.pinBoard && b.pinBoard) return 1;
    return (b.length * b.width) - (a.length * a.width);
  });

  allSolo.forEach(item => { if (!tryPlaceSingle(item)) unplaced.push(item); });
  return unplaced;
}

function splitFreeRect(b, fIdx, fr, placed, kerf) {
  b.freeRects.splice(fIdx, 1);
  const rightW = (fr.x + fr.w) - (placed.x + placed.w + kerf);
  const topH = (fr.y + fr.h) - (placed.y + placed.h + kerf);
  const leftW = placed.x - fr.x - kerf;
  if (rightW > 0.4) b.freeRects.push({ x: placed.x + placed.w + kerf, y: fr.y, w: rightW, h: placed.h });
  if (topH > 0.4) b.freeRects.push({ x: fr.x, y: placed.y + placed.h + kerf, w: fr.w, h: topH });
  if (leftW > 0.4) b.freeRects.push({ x: fr.x, y: fr.y, w: leftW, h: placed.h });
}

// =========================================================================
// 7. MAIN PROJECT OPTIMIZER (UNLOCKS STEP 2 CUT LAYOUT, KEEPS STEP 3 LOCKED)
// =========================================================================
function runOptimizer(switchToLayout = false, skipDomSync = false) {
  const proj = getActiveProject();
  if (proj.production && proj.production.snapshotLocked) {
    alert("Production Mode snapshot is locked so your in-progress cuts stay aligned. Click 'Unlock & Edit Project' first if you want to change the layout.");
    return;
  }

  if (!skipDomSync && typeof updateProjectMeta === "function") updateProjectMeta();
  if (!proj.parts || !proj.parts.length) {
    alert("Add at least one finished part in Project Planner first.");
    return;
  }

  const stockPool = getActiveSourceStock(proj);
  const warnings = [];
  const panelGlueUps = [];
  const compositeSteps = [];
  const bandingUsage = new Map();

  const anySawEnabled = state.shop.tableSaw.enabled || state.shop.trackSaw.enabled || state.shop.miterSaw.enabled || state.shop.bandSaw.enabled || state.shop.optional.circularSaw.enabled || state.shop.optional.panelSaw.enabled;
  if (!anySawEnabled) {
    warnings.push("No saws are enabled in My Shop yet — cuts default to manual routing until you enable your tools or load a generic shop preset.");
  }

  const boardInstances = [];
  stockPool.forEach(b => {
    if (b.stockType === "banding") {
      const k = `${b.species}|${b.grade}`;
      if (!bandingUsage.has(k)) bandingUsage.set(k, { materialKey: k, species: b.species, grade: b.grade, neededIn: 0, availableIn: 0, stockIds: [], locations: [] });
      bandingUsage.get(k).availableIn += (b.length || 0) * (b.qty || 1);
      bandingUsage.get(k).stockIds.push(b.stockId);
      if (b.location) bandingUsage.get(k).locations.push(b.location);
      return;
    }
    for (let i = 1; i <= (b.qty || 1); i++) {
      boardInstances.push(createBoardInstance(b, i, b.qty || 1));
    }
  });

  boardInstances.sort((a, b) => {
    if (proj.useOffcutsFirst) {
      if (a.status === "Offcut" && b.status !== "Offcut") return -1;
      if (b.status === "Offcut" && a.status !== "Offcut") return 1;
    }
    return (a.width * a.length) - (b.width * b.length);
  });

  const expandedItems = [];

  proj.parts.forEach(p => {
    const coreDims = computeCoreCutDimensions(p, proj);

    for (let q = 0; q < (p.qty || 1); q++) {
      const desig = p.qty > 1 ? `${p.designator}.${q + 1}` : p.designator;

      if (p.gluedPanel) {
        const opts = p.panelOptions || { widthMode: "max", jointerRule: "auto", roughLenExtra: 2, trimWidthExtra: 0.5 };
        const roughLen = snapVal(coreDims.coreLen + (opts.roughLenExtra || 0));
        const targetGlueWidth = snapVal(coreDims.coreWid + (opts.trimWidthExtra || 0.5));
        const maxPlanerW = state.shop.planer.enabled ? state.shop.planer.maxWidth : 12.5;
        const jointerAllow = (opts.jointerRule === "always" && state.shop.jointer.enabled) ? (state.shop.jointer.edgeAllowance || 0.125) : 0;

        const matchingBoards = boardInstances.filter(b =>
          b.materialKey === p.materialKey && b.stockType === "solid" && b.length >= roughLen - 0.5 &&
          (Math.abs(b.thickness - p.thickness) < 0.02 || (state.shop.planer.enabled && b.thickness >= p.thickness))
        );

        let stripWidths = [];
        if (opts.widthMode === "max" && matchingBoards.length > 0) {
          let accumW = 0;
          const sortedMatch = [...matchingBoards].sort((a, b) => b.usable.h - a.usable.h);
          for (const mb of sortedMatch) {
            if (accumW >= targetGlueWidth - 0.01) break;
            const cleanW = snapVal(Math.min(maxPlanerW - 0.25, Math.max(2, mb.usable.h - 0.125)));
            const remNeeded = targetGlueWidth - accumW;
            const takeW = remNeeded < cleanW && remNeeded >= 2.25 ? snapVal(remNeeded + jointerAllow) : cleanW;
            stripWidths.push(takeW);
            accumW += Math.max(0.5, takeW - jointerAllow);
          }
          while (accumW < targetGlueWidth - 0.01) {
            const addW = snapVal(Math.min(5.5, Math.max(3, targetGlueWidth - accumW + jointerAllow)));
            stripWidths.push(addW);
            accumW += Math.max(0.5, addW - jointerAllow);
          }
        } else {
          const usableMinW = matchingBoards.length
            ? Math.min(maxPlanerW - 0.25, Math.max(3, Math.min(...matchingBoards.map(b => b.usable.h - 0.125))))
            : Math.min(maxPlanerW - 0.25, 5.5);
          const count = Math.max(2, Math.ceil(targetGlueWidth / Math.max(2.5, usableMinW - jointerAllow)));
          const eqW = snapVal((targetGlueWidth + count * jointerAllow) / count);
          for (let s = 0; s < count; s++) stripWidths.push(eqW);
        }

        const needsSubPanels = state.shop.planer.enabled && targetGlueWidth > maxPlanerW;
        const subPanels = [];
        if (needsSubPanels) {
          let curSub = { idx: 1, strips: [], totalW: 0 };
          stripWidths.forEach((sw, i) => {
            if (curSub.totalW + sw > maxPlanerW - 0.25 && curSub.strips.length > 0) {
              subPanels.push(curSub);
              curSub = { idx: subPanels.length + 1, strips: [], totalW: 0 };
            }
            curSub.strips.push(`${desig}-S${i + 1}`);
            curSub.totalW = snapVal(curSub.totalW + sw);
          });
          if (curSub.strips.length) subPanels.push(curSub);
        }

        const panelMeta = {
          id: uid("pnl"), designator: desig, description: p.description, materialKey: p.materialKey,
          thickness: p.thickness, finalLength: coreDims.coreLen, finalWidth: coreDims.coreWid,
          roughLength: roughLen, widthMode: opts.widthMode, jointerRule: opts.jointerRule,
          needsSubPanels, subPanels,
          strips: stripWidths.map((sw, idx) => ({ stripDesig: `${desig}-S${idx + 1}`, width: sw, length: roughLen, boardId: null, inclusions: [] }))
        };
        panelGlueUps.push(panelMeta);

        stripWidths.forEach((sw, idx) => {
          expandedItems.push({
            uid: uid("it"), parentPartUid: p.uid, parentDesignator: desig,
            designator: `${desig}-S${idx + 1}`, description: `${p.description} — Stave ${idx + 1}/${stripWidths.length}`,
            role: "panel_strip", panelId: panelMeta.id, stripIndex: idx,
            materialKey: p.materialKey, stockType: "solid", thickness: p.thickness,
            length: roughLen, width: sw, pinBoard: p.pinBoard || "", grainGroup: "", grainMatchDir: "end", notes: p.notes || ""
          });
        });
      } else {
        const inferredType = p.materialMode === "planned"
          ? (p.plannedStockType || "solid")
          : (state.inventory.find(b => `${b.species}|${b.grade}` === p.materialKey)?.stockType || "sheet");

        expandedItems.push({
          uid: uid("it"), parentPartUid: p.uid, parentDesignator: desig, designator: desig,
          description: p.description, role: "core", materialKey: p.materialKey, stockType: inferredType,
          thickness: p.thickness, length: coreDims.coreLen, width: coreDims.coreWid,
          finishedLength: p.length, finishedWidth: p.width, pinBoard: p.pinBoard || "",
          grainGroup: p.grainGroup || "", grainMatchDir: p.grainMatchDir || "end",
          notes: p.notes || "", edgeTrim: p.edgeTrim, surface: p.surface
        });
      }

      // Edge trim / banding
      const et = p.edgeTrim;
      if (et && et.enabled) {
        const chosenEdges = [];
        if (et.edges.front) chosenEdges.push({ name: "Front", len: p.length, code: "F" });
        if (et.edges.back) chosenEdges.push({ name: "Back", len: p.length, code: "B" });
        if (et.edges.left) chosenEdges.push({ name: "Left", len: p.width, code: "L" });
        if (et.edges.right) chosenEdges.push({ name: "Right", len: p.width, code: "R" });

        if (chosenEdges.length && et.type === "solid" && et.materialKey) {
          const trimExtraL = et.extraLen || 0.5;
          const proudT = et.proudThick || 0.0625;
          const stripRipW = snapVal(et.thickness || 0.5);
          const stripHeight = snapVal(p.thickness + proudT);

          chosenEdges.forEach((ed, eIdx) => {
            expandedItems.push({
              uid: uid("it"), parentPartUid: p.uid, parentDesignator: desig, designator: `${desig}-E${eIdx + 1}`,
              description: `${p.description} — ${ed.name} Edge Trim (${formatFraction(stripHeight)} proud)`,
              role: "edge_trim", materialKey: et.materialKey, stockType: "solid",
              thickness: stripHeight, length: snapVal(ed.len + trimExtraL), width: stripRipW,
              pinBoard: "", grainGroup: "", grainMatchDir: "end",
              notes: `Glue to ${ed.name} edge of [${desig}], hand flush-cut ends & faces`
            });
          });

          compositeSteps.push({
            id: uid("comp"), stage: "edge_trim", sequence: et.sequence || "before_laminate",
            parentDesignator: desig, description: p.description, edges: chosenEdges.map(e => e.name),
            materialKey: et.materialKey, proudThick: proudT, trimThick: stripRipW,
            tool: state.shop.handTools.pullSawName || "Flush-Cut Pull Saw"
          });
        } else if (chosenEdges.length && et.type === "banding" && et.materialKey) {
          const totalIn = chosenEdges.reduce((s, ed) => s + ed.len + (et.extraLen || 1), 0);
          const [bsp, bgr] = et.materialKey.split("|");
          if (!bandingUsage.has(et.materialKey)) {
            bandingUsage.set(et.materialKey, { materialKey: et.materialKey, species: bsp, grade: bgr || "", neededIn: 0, availableIn: 0, stockIds: [], locations: [] });
          }
          bandingUsage.get(et.materialKey).neededIn += totalIn;

          compositeSteps.push({
            id: uid("comp"), stage: "banding", sequence: "after_crosscut",
            parentDesignator: desig, description: p.description, edges: chosenEdges.map(e => e.name),
            materialKey: et.materialKey, totalIn,
            tool: state.shop.handTools.finishSawName || "Edge Trimmer / Finish Saw"
          });
        }
      }

      // Surface covering (Laminate / Veneer)
      const sf = p.surface;
      if (sf && sf.enabled && sf.materialKey) {
        const overhang = sf.overhangPerSide !== undefined ? sf.overhangPerSide : 0.5;
        const coverBaseL = (et && et.enabled && et.type === "solid" && et.sequence === "after_laminate") ? coreDims.coreLen : p.length;
        const coverBaseW = (et && et.enabled && et.type === "solid" && et.sequence === "after_laminate") ? coreDims.coreWid : p.width;
        const sheetL = snapVal(coverBaseL + overhang * 2);
        const sheetW = snapVal(coverBaseW + overhang * 2);

        const stockSample = state.inventory.find(b => `${b.species}|${b.grade}` === sf.materialKey);
        const surfType = stockSample ? stockSample.stockType : "laminate";
        const surfThick = stockSample ? stockSample.thickness : 0.0625;

        const faceList = sf.faces === "both" ? ["TOP", "BOT"] : sf.faces === "bottom" ? ["BOT"] : ["TOP"];
        if (sf.faces !== "both" && p.length * p.width >= 300) {
          warnings.push(`Balance reminder for [${desig}] ${p.description}: Laminate/Veneer on one face only can cause warping on large panels; consider adding a backer sheet.`);
        }

        faceList.forEach(face => {
          expandedItems.push({
            uid: uid("it"), parentPartUid: p.uid, parentDesignator: desig, designator: `${desig}-${face}`,
            description: `${p.description} — ${face === "TOP" ? "Top" : "Bottom Backer"} ${stockTypeLabel(surfType)} (+${formatFraction(overhang)}/side)`,
            role: "surface", materialKey: sf.materialKey, stockType: surfType, thickness: surfThick,
            length: sheetL, width: sheetW, pinBoard: "", grainGroup: "", grainMatchDir: "end",
            notes: `Adhere to [${desig}] and flush-trim with ${state.shop.handTools.flushTrimBit || 'flush-trim router bit'}`
          });
        });

        compositeSteps.push({
          id: uid("comp"), stage: "surface",
          sequence: (et && et.enabled && et.type === "solid" && et.sequence === "after_laminate") ? "before_trim" : "after_trim",
          parentDesignator: desig, description: p.description, faces: faceList,
          materialKey: sf.materialKey, overhangPerSide: overhang,
          tool: (state.shop.optional?.router?.enabled && state.shop.optional.router.bits?.length) ? `${state.shop.optional.router.name} (${(state.shop.optional.router.bits.find(b => /flush/i.test(b.profile + " " + b.name)) || state.shop.optional.router.bits[0]).name})` : "Flush-Trim Router / Edge Trimmer"
        });
      }
    }
  });

  const unplaced = packItemsOntoBoards(expandedItems, boardInstances, { useOffcutsFirst: proj.useOffcutsFirst });
  const usedBoards = boardInstances.filter(b => b.placements.length > 0);

  panelGlueUps.forEach(pnl => {
    pnl.strips.forEach((st, idx) => {
      for (const b of usedBoards) {
        const pl = b.placements.find(x => x.panelId === pnl.id && x.stripIndex === idx);
        if (pl) {
          st.boardId = b.stockId;
          st.sourceThickness = b.thickness;
          st.inclusions = (b.keepAways || [])
            .filter(ka => rectsOverlap(pl, ka))
            .map(ka => ({ label: ka.label, tier: ka.tier || "avoid", relX: Math.max(0, snapVal(ka.x - pl.x)), relY: Math.max(0, snapVal(ka.y - pl.y)), w: ka.w, h: ka.h }));
          break;
        }
      }
    });
  });

  const bandingShortages = [];
  bandingUsage.forEach(bu => {
    if (bu.neededIn > bu.availableIn + 0.5) {
      bandingShortages.push({
        materialKey: bu.materialKey, species: bu.species, grade: bu.grade,
        shortIn: bu.neededIn - bu.availableIn, neededFt: Math.ceil(((bu.neededIn - bu.availableIn) * 1.15) / 12)
      });
    }
  });

  const shoppingList = computeShoppingList(unplaced, bandingShortages);
  if (shoppingList.length) {
    warnings.push(`Stock shortage detected: ${shoppingList.length} material(s) need to be purchased. See the Shopping List in Project Planner — you can still accept Cut Layout and cut all in-stock parts now.`);
  }

  const costSummary = computeCostAndBFSummary(usedBoards, [...bandingUsage.values()]);

  proj.layout = {
    boards: usedBoards,
    unplaced,
    warnings,
    panelGlueUps,
    compositeSteps,
    millingSteps: [],
    cuts: [],
    pullList: [],
    shoppingList,
    costSummary,
    bandingUsage: [...bandingUsage.values()]
  };

  proj.completedSteps = {};
  proj.workflow = {
    layoutGenerated: true,
    layoutAccepted: false,
    cutListFinalized: false
  };
  proj.production = {
    active: false, paused: false, snapshotLocked: false, currentIndex: 0,
    steps: [], deferredSteps: [], deferredItems: unplaced.map(u => ({ ...u })), salvagedBoards: []
  };

  recomputeCutsAndOffcuts();
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  saveState();
  if (typeof renderAll === "function") renderAll();

  if (switchToLayout && typeof switchWorkflowStep === "function") {
    switchWorkflowStep("tab-diagrams");
  }
}

// =========================================================================
// 8. RECOMPUTE CUTS, BLADES, DETAILED INSTRUCTIONS, PULL LIST & OFFCUTS
// =========================================================================
function recomputeCutsAndOffcuts() {
  const proj = getActiveProject();
  if (!proj.layout) return;

  const cuts = [];
  const milling = [];
  const pullList = [];
  let cutCounter = 1;
  const overrides = proj.sawOverrides || {};
  const bladeOverrides = proj.bladeOverrides || {};

  proj.layout.boards.forEach(b => {
    b.boardCuts = [];
    b.keeperOffcuts = [];
    b.strips = [];

    const invMatch = state.inventory.find(x => x.uid === b.sourceUid);
    pullList.push({
      id: `pull_${b.instanceUid}`,
      stockId: b.stockId,
      species: b.species,
      grade: b.grade,
      stockType: b.stockType,
      dims: `${formatFraction(b.thickness)} × ${formatFraction(b.width)} × ${formatFraction(b.length)}`,
      location: (invMatch && invMatch.location) || b.location || "Main Rack",
      surfacing: b.surfacing
    });

    const hasRoughEdge = isRoughLikeEdge(b.edges.top) || isRoughLikeEdge(b.edges.bottom);
    if (hasRoughEdge && b.stockType === "solid") {
      const useJointer = state.shop.jointer.enabled && b.thickness <= state.shop.jointer.maxWidth;
      const toolName = useJointer ? (state.shop.jointer.name || "Jointer") : (state.shop.tableSaw.name || "Table Saw");
      const lenWarn = useJointer && b.length > state.shop.jointer.maxSafeLength
        ? ` (⚠ Board > ${formatFraction(state.shop.jointer.maxSafeLength)} jointer max safe length — use outfeed support)` : "";
      milling.push({
        id: `mill_joint_${b.instanceUid}`, stage: "jointer", tool: toolName, boardId: b.stockId, boardUid: b.instanceUid,
        setting: state.shop.jointer.edgeAllowance || 0.125,
        desc: `Straighten rough S3S edge on ${b.stockId} (${b.species} ${b.grade}) — place the straight Bottom LONG edge against the fence.${lenWarn}`
      });
    }

    if (b.needsPlaning && b.stockType === "solid" && state.shop.planer.enabled) {
      const wholeNote = state.shop.planer.millWholeBoardFirst
        ? "Mill entire board first before crosscutting to eliminate snipe on finished parts."
        : `Allow ${formatFraction(state.shop.planer.snipeMargin)} snipe before final crosscuts.`;
      const minLenWarn = b.length < state.shop.planer.minLength ? ` ⚠ Below ${formatFraction(state.shop.planer.minLength)} planer min length!` : "";
      milling.push({
        id: `mill_plane_${b.instanceUid}`, stage: "planer", tool: state.shop.planer.name || "Thickness Planer",
        targetThickness: b.targetThickness, boardId: b.stockId, boardUid: b.instanceUid, setting: b.targetThickness,
        desc: `Plane full ${b.stockId} (${formatFraction(b.width)} × ${formatFraction(b.length)}) from ${formatFraction(b.thickness)} → ${formatFraction(b.targetThickness)}. ${wholeNote}${minLenWarn}`
      });
    }

    if (b.stockType === "solid" && state.shop.tableSaw.enabled && state.shop.miterSaw.enabled && b.width <= state.shop.miterSaw.maxWidth && b.length > state.shop.tableSaw.maxSafeBoardLen && !b.needsPlaning) {
      milling.push({
        id: `mill_roughcc_${b.instanceUid}`, stage: "roughcc", tool: state.shop.miterSaw.name || "Miter Saw",
        boardId: b.stockId, boardUid: b.instanceUid, setting: state.shop.tableSaw.maxSafeBoardLen,
        desc: `Long-board safety: Rough-crosscut ${b.stockId} (${formatFraction(b.length)} long) on Miter Saw before ripping on Table Saw.`
      });
    }

    // Smart Rip Cuts (Item #10):
    // 1. Suppress unnecessary rough-edge trim rips when a part rip already discards the rough edge.
    // 2. Scope secondary rips to sub-blanks (after Miter Saw crosscut) when two different-width parts sit end-to-end.
    const ripYs = new Set();
    const tB = getEdgeTrim(b.edges.bottom);
    const tT = getEdgeTrim(b.edges.top);

    const anyNearBottomTrim = tB > 0 && b.placements.some(p => p.y <= tB + 0.15);
    const anyNearTopTrim = tT > 0 && b.placements.some(p => (p.y + p.h) >= (b.width - tT) - 0.15);
    if (anyNearBottomTrim) ripYs.add(snapVal(tB));
    if (anyNearTopTrim) ripYs.add(snapVal(b.width - tT));

    b.placements.forEach(p => {
      const topY = snapVal(p.y + p.h);
      if (topY < b.width - 0.08) ripYs.add(topY);
      if (p.y > tB + 0.08) ripYs.add(snapVal(p.y));
    });

    const sortedRipYs = [...ripYs].sort((a, bv) => a - bv);

    let prevY = tB;
    let stripCode = 65;
    const bandEnds = [...sortedRipYs.filter(y => y > tB + 0.05), snapVal(b.width - tT)];
    bandEnds.forEach(endY => {
      if (endY - prevY > 0.25) {
        const bandParts = b.placements.filter(p => p.y >= prevY - 0.15 && p.y + p.h <= endY + 0.15);
        if (bandParts.length > 0) {
          const stripName = `Strip ${String.fromCharCode(stripCode++)}`;
          b.strips.push({ name: stripName, y1: prevY, y2: endY, width: snapVal(endY - prevY), parts: bandParts.map(p => p.designator) });
          bandParts.forEach(p => { p.stripName = stripName; });
        }
      }
      prevY = endY;
    });

    sortedRipYs.forEach(ry => {
      const isRoughTrim = (tT > 0 && Math.abs(ry - (b.width - tT)) < 0.05) || (tB > 0 && Math.abs(ry - tB) < 0.05);
      // Check if a full-length rip at ry slices through the interior of any taller part
      const blockedByParts = b.placements.filter(p => ry > p.y + 0.12 && ry < p.y + p.h - 0.12);

      if (blockedByParts.length === 0) {
        const cutId = `cut_${b.instanceUid}_r_${ry.toFixed(4)}`;
        const relatedParts = b.placements.filter(p => Math.abs((p.y + p.h) - ry) < 0.15 || Math.abs(p.y - ry) < 0.15);
        const ripWidth = ry;
        const sawInfo = chooseSawForCut("rip", b.targetThickness, ripWidth, b.length, b.width, overrides[cutId], b.stockType, bladeOverrides[cutId]);
        const dropW = Math.max(0, snapVal(b.width - ripWidth - sawInfo.kerf));
        const railInfo = sawInfo.saw === "track" ? analyzeTrackRailPlacement(ripWidth, dropW, sawInfo.kerf) : null;

        const c = {
          id: cutId, num: cutCounter++, boardUid: b.instanceUid, boardId: b.stockId,
          stripName: relatedParts[0]?.stripName || "", stockType: b.stockType,
          material: `${b.species} ${b.grade}`, thickness: b.targetThickness,
          type: "rip", saw: sawInfo.saw, sawName: sawInfo.name,
          stageBucket: sawInfo.saw === "track" ? "track_rip" : sawInfo.saw,
          afterCrosscut: false,
          bladeId: sawInfo.bladeId, bladeName: sawInfo.bladeName, bladeSpecialty: sawInfo.bladeSpecialty,
          kerf: sawInfo.kerf || 0.125, overridden: !!sawInfo.overridden, bladeOverridden: !!sawInfo.bladeOverridden,
          setting: ripWidth, x1: 0, y1: ry, x2: b.length, y2: ry,
          parts: relatedParts.map(p => p.designator), finishesParts: [],
          railInfo, safetyNotes: [], desc: ""
        };
        c.desc = buildDetailedCutInstruction(c, b, b.length, b.width, ripWidth, dropW, railInfo, isRoughTrim);
        if (sawInfo.saw === "track" && proj.trackRoughMargin && b.stockType === "sheet") {
          c.desc += ` (Optional +${formatFraction(0.25)} rough breakdown margin).`;
        }
        c.safetyNotes = getCutSafetyNotes(c, b, ripWidth, dropW, railInfo);
        cuts.push(c);
        b.boardCuts.push(c);
      } else {
        // Scope secondary rip strictly to each sub-blank X-span (executed AFTER Miter Saw crosscut!)
        const touchingParts = b.placements
          .filter(p => Math.abs((p.y + p.h) - ry) < 0.15 || Math.abs(p.y - ry) < 0.15)
          .sort((a, bv) => a.x - bv.x);

        // Merge contiguous non-blocked spans
        const spans = [];
        touchingParts.forEach(tp => {
          const sx1 = snapVal(tp.x);
          const sx2 = snapVal(tp.x + tp.w);
          const last = spans[spans.length - 1];
          if (last && sx1 <= last.x2 + 0.5 && !blockedByParts.some(bp => bp.x < sx2 && bp.x + bp.w > last.x1)) {
            last.x2 = Math.max(last.x2, sx2);
            last.parts.push(tp);
          } else {
            spans.push({ x1: sx1, x2: sx2, parts: [tp] });
          }
        });

        spans.forEach((sp, sIdx) => {
          const cutId = `cut_${b.instanceUid}_rs_${ry.toFixed(4)}_${sIdx}`;
          const subLen = snapVal(sp.x2 - sp.x1);
          const ripWidth = ry;
          const sawInfo = chooseSawForCut("rip", b.targetThickness, ripWidth, subLen, b.width, overrides[cutId], b.stockType, bladeOverrides[cutId]);
          const dropW = Math.max(0, snapVal(b.width - ripWidth - sawInfo.kerf));
          const railInfo = sawInfo.saw === "track" ? analyzeTrackRailPlacement(ripWidth, dropW, sawInfo.kerf) : null;
          const desigList = sp.parts.map(p => p.designator);

          const c = {
            id: cutId, num: cutCounter++, boardUid: b.instanceUid, boardId: b.stockId,
            stripName: `Sub-Blank [${desigList.join(", ")}]`, stockType: b.stockType,
            material: `${b.species} ${b.grade}`, thickness: b.targetThickness,
            type: "rip", saw: sawInfo.saw, sawName: sawInfo.name,
            stageBucket: "post_cc_rip",
            afterCrosscut: true,
            bladeId: sawInfo.bladeId, bladeName: sawInfo.bladeName, bladeSpecialty: sawInfo.bladeSpecialty,
            kerf: sawInfo.kerf || 0.125, overridden: !!sawInfo.overridden, bladeOverridden: !!sawInfo.bladeOverridden,
            setting: ripWidth, x1: sp.x1, y1: ry, x2: sp.x2, y2: ry,
            parts: desigList, finishesParts: [],
            railInfo, safetyNotes: [], desc: ""
          };
          c.desc = `After crosscutting sub-blank (${formatFraction(subLen)} long) free from ${b.stockId}, ` +
            buildDetailedCutInstruction(c, b, subLen, b.width, ripWidth, dropW, railInfo, false);
          c.safetyNotes = getCutSafetyNotes(c, b, ripWidth, dropW, railInfo);
          cuts.push(c);
          b.boardCuts.push(c);
        });
      }
    });

    // Crosscuts (Track Saw wide crosscuts get stageBucket="track_crosscut" so they run AFTER Table Saw rips!)
    const crossXs = new Map();
    const tL = getEdgeTrim(b.edges.left);
    b.placements.forEach(p => {
      const leftX = snapVal(p.x);
      const rightX = snapVal(p.x + p.w);
      if (leftX > tL + 0.08) {
        const key = `${leftX.toFixed(4)}_${snapVal(p.y).toFixed(3)}_${snapVal(p.y + p.h).toFixed(3)}`;
        if (!crossXs.has(key)) crossXs.set(key, { x: leftX, y1: p.y, y2: p.y + p.h, stripW: p.h, cutLen: leftX, part: p, finishes: false });
      }
      if (rightX < b.length - 0.08) {
        const key = `${rightX.toFixed(4)}_${snapVal(p.y).toFixed(3)}_${snapVal(p.y + p.h).toFixed(3)}`;
        if (!crossXs.has(key)) crossXs.set(key, { x: rightX, y1: p.y, y2: p.y + p.h, stripW: p.h, cutLen: p.w, part: p, finishes: true });
      }
    });

    [...crossXs.values()].sort((a, bv) => a.x - bv.x).forEach(cc => {
      const cutId = `cut_${b.instanceUid}_c_${cc.x.toFixed(4)}_${cc.y1.toFixed(3)}`;
      const sawInfo = chooseSawForCut("crosscut", b.targetThickness, cc.cutLen, b.length, cc.stripW, overrides[cutId], b.stockType, bladeOverrides[cutId]);
      const dropLen = Math.max(0, snapVal(b.length - cc.x - sawInfo.kerf));
      const railInfo = sawInfo.saw === "track" ? analyzeTrackRailPlacement(cc.cutLen, dropLen, sawInfo.kerf) : null;

      const c = {
        id: cutId, num: cutCounter++, boardUid: b.instanceUid, boardId: b.stockId,
        stripName: cc.part.stripName || "", stockType: b.stockType,
        material: `${b.species} ${b.grade}`, thickness: b.targetThickness,
        type: "crosscut", saw: sawInfo.saw, sawName: sawInfo.name,
        stageBucket: sawInfo.saw === "track" ? "track_crosscut" : sawInfo.saw,
        bladeId: sawInfo.bladeId, bladeName: sawInfo.bladeName, bladeSpecialty: sawInfo.bladeSpecialty,
        kerf: sawInfo.kerf || 0.125, overridden: !!sawInfo.overridden, bladeOverridden: !!sawInfo.bladeOverridden,
        setting: cc.cutLen, x1: cc.x, y1: cc.y1, x2: cc.x, y2: cc.y2,
        parts: [cc.part.designator],
        finishesParts: cc.finishes ? [{ designator: cc.part.designator, description: cc.part.description, size: `${formatFraction(cc.part.w)} × ${formatFraction(cc.part.h)}` }] : [],
        railInfo, safetyNotes: [], desc: ""
      };
      c.desc = buildDetailedCutInstruction(c, b, b.length, cc.stripW, cc.cutLen, dropLen, railInfo, false);
      c.safetyNotes = getCutSafetyNotes(c, b, cc.cutLen, dropLen, railInfo);
      cuts.push(c);
      b.boardCuts.push(c);
    });

    // If a part has a post-crosscut rip, that rip is what finishes the part!
    b.placements.forEach(p => {
      const postRip = b.boardCuts.find(c => c.afterCrosscut && c.parts.includes(p.designator));
      if (postRip) {
        b.boardCuts.forEach(c => {
          if (c !== postRip && c.finishesParts) {
            c.finishesParts = c.finishesParts.filter(fp => fp.designator !== p.designator);
          }
        });
        if (!postRip.finishesParts.some(fp => fp.designator === p.designator)) {
          postRip.finishesParts.push({ designator: p.designator, description: p.description, size: `${formatFraction(p.w)} × ${formatFraction(p.h)}` });
        }
        return;
      }
      const hasCC = b.boardCuts.some(c => c.type === "crosscut" && c.finishesParts.some(fp => fp.designator === p.designator));
      if (!hasCC) {
        const lastRip = [...b.boardCuts].reverse().find(c => c.type === "rip" && c.parts.includes(p.designator));
        if (lastRip) {
          lastRip.finishesParts.push({ designator: p.designator, description: p.description, size: `${formatFraction(p.w)} × ${formatFraction(p.h)}` });
        }
      }
    });

    // Panel glue-edge jointing check
    (proj.layout.panelGlueUps || []).forEach(pnl => {
      if (pnl.jointerRule === "skip") return;
      const panelRipsOnBoard = b.boardCuts.filter(c => c.type === "rip" && c.parts.some(d => d.startsWith(`${pnl.designator}-S`)));
      const usedBandsaw = panelRipsOnBoard.some(c => c.saw === "band");
      if (pnl.jointerRule === "always" || (pnl.jointerRule === "auto" && usedBandsaw)) {
        if (state.shop.jointer.enabled && !milling.some(m => m.id === `mill_pjoint_${pnl.id}_${b.instanceUid}`)) {
          milling.push({
            id: `mill_pjoint_${pnl.id}_${b.instanceUid}`, stage: "jointer", tool: state.shop.jointer.name || "Jointer",
            boardId: b.stockId, boardUid: b.instanceUid, setting: state.shop.jointer.edgeAllowance || 0.125,
            desc: `Joint mating glue edges for [${pnl.designator}] staves from ${b.stockId} (${usedBandsaw ? "Bandsaw rip cleanup" : "Always-joint panel setting"}).`
          });
        }
      }
    });

    // Remnants: Keeper Offcuts vs. Scrap (Item #5 clickable toggle + Item #16 optional edits)
    const minW = proj.keeperMinW || 6;
    const minL = proj.keeperMinL || 12;
    const remOverrides = proj.remnantOverrides || {};
    const offcutEdits = proj.offcutEdits || {};
    const maxPlacedX = b.placements.reduce((m, p) => Math.max(m, p.x + p.w), 0);
    const maxPlacedY = b.placements.reduce((m, p) => Math.max(m, p.y + p.h), 0);
    const usableRight = b.length - getEdgeTrim(b.edges.right);
    const usableTop = b.width - getEdgeTrim(b.edges.top);
    const offcutThickness = (b.needsPlaning && state.shop.planer.millWholeBoardFirst) ? b.targetThickness : b.thickness;
    let offIdx = 1;
    b.remnants = [];

    const registerRemnant = (slotTag, rx, ry, rw, rh) => {
      if (rw < 1.5 || rh < 1.0) return;
      const defaultIsKeeper = (rw >= minL && rh >= minW) || (rw >= minW && rh >= minL);
      const remKey = `${b.instanceUid}_${slotTag}`;
      const offcutId = `${b.stockId}-OFF${offIdx++}`;
      const edit = offcutEdits[offcutId];
      let isKeeper = remOverrides[remKey] !== undefined ? !!remOverrides[remKey] : defaultIsKeeper;
      if (edit && edit.markedScrap) isKeeper = false;

      const remObj = {
        remKey,
        offcutId,
        x: snapVal(rx),
        y: snapVal(ry),
        w: edit && edit.length ? edit.length : snapVal(rw),
        h: edit && edit.width ? edit.width : snapVal(rh),
        thickness: edit && edit.thickness ? edit.thickness : offcutThickness,
        location: (edit && edit.location) || "Offcut Bin",
        notes: (edit && edit.notes) || "",
        customKeepAways: (edit && Array.isArray(edit.keepAways)) ? edit.keepAways : null,
        defaultIsKeeper,
        isKeeper
      };
      b.remnants.push(remObj);
      if (isKeeper) b.keeperOffcuts.push(remObj);
    };

    const remLen = usableRight - maxPlacedX - 0.125;
    const usableH = usableTop - getEdgeTrim(b.edges.bottom);
    registerRemnant("right", maxPlacedX + 0.125, getEdgeTrim(b.edges.bottom), remLen, usableH);

    const remTopH = usableTop - maxPlacedY - 0.125;
    const remTopL = maxPlacedX - getEdgeTrim(b.edges.left);
    registerRemnant("top", getEdgeTrim(b.edges.left), maxPlacedY + 0.125, remTopL, remTopH);

    detectBoardConflicts(b);
  });

  // Add banding rolls used to Pull-from-Rack checklist
  (proj.layout.bandingUsage || []).forEach(bu => {
    if ((bu.neededIn || 0) > 0) {
      pullList.push({
        id: `pull_band_${bu.materialKey}`,
        stockId: (bu.stockIds && bu.stockIds[0]) || "Banding Roll",
        species: bu.species, grade: bu.grade, stockType: "banding",
        dims: `Need ~${formatLinearLength(bu.neededIn)}`,
        location: (bu.locations && bu.locations[0]) || "Hardware / Banding Drawer",
        surfacing: "Roll"
      });
    }
  });

  proj.layout.cuts = cuts;
  proj.layout.millingSteps = milling;
  proj.layout.pullList = pullList;
}

// =========================================================================
// 9. STOCK SHORTAGE & SHOPPING LIST CALCULATOR + BF/COST SUMMARY
// =========================================================================
function computeShoppingList(unplacedItems, bandingShortages) {
  const list = [];
  const groups = new Map();

  (unplacedItems || []).forEach(it => {
    const key = `${it.materialKey}|${it.thickness.toFixed(3)}|${it.stockType}`;
    if (!groups.has(key)) {
      const [sp, gr] = (it.materialKey || "Stock|Standard").split("|");
      groups.set(key, { id: uid("shop"), materialKey: it.materialKey, species: sp, grade: gr || "", thickness: it.thickness, stockType: it.stockType || "sheet", items: [] });
    }
    groups.get(key).items.push(it);
  });

  groups.forEach(g => {
    const maxLen = Math.max(...g.items.map(i => i.length));
    const maxWid = Math.max(...g.items.map(i => i.width));
    const partCodes = g.items.map(i => `[${i.designator}]`);

    if (g.stockType === "sheet" || g.stockType === "laminate" || g.stockType === "veneer") {
      const stdW = g.stockType === "veneer" ? 24 : 48;
      const stdL = 96;
      const trySizes = g.stockType === "sheet"
        ? [
            { w: 24, l: 48, label: isMetric() ? "610 × 1220 mm Project Panel" : "2'×4' Project Panel" },
            { w: 48, l: 48, label: isMetric() ? "1220 × 1220 mm Half Sheet" : "4'×4' Half Sheet" },
            { w: 48, l: 96, label: isMetric() ? "1220 × 2440 mm Full Sheet" : "4'×8' Full Sheet" }
          ]
        : [{ w: stdW, l: stdL, label: g.stockType === "veneer" ? (isMetric() ? "610 × 2440 mm Veneer" : "2'×8' Veneer Sheet") : (isMetric() ? "1220 × 2440 mm Sheet" : "4'×8' Sheet") }];

      let chosenRec = null;
      for (const sz of trySizes) {
        if (maxLen <= sz.l && maxWid <= sz.w) {
          const virtualBoard = createBoardInstance({
            uid: "virt", stockId: "V1", stockType: g.stockType, species: g.species, grade: g.grade,
            thickness: g.thickness, width: sz.w, length: sz.l, qty: 1, surfacing: "Sheet", grainLock: g.stockType !== "laminate", status: "Available",
            edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: []
          }, 1, 1);
          const rem = packItemsOntoBoards(g.items.map(i => ({ ...i, pinBoard: "" })), [virtualBoard], {});
          if (rem.length === 0) {
            chosenRec = { qty: 1, recW: sz.w, recL: sz.l, summary: `1 × ${sz.label} (${formatFraction(g.thickness)} ${g.species} ${g.grade})` };
            break;
          }
        }
      }

      if (!chosenRec) {
        const vSheets = [];
        let remItems = g.items.map(i => ({ ...i, pinBoard: "" }));
        let safety = 0;
        while (remItems.length > 0 && safety < 25) {
          safety++;
          const vs = createBoardInstance({
            uid: "virt", stockId: `V${safety}`, stockType: g.stockType, species: g.species, grade: g.grade,
            thickness: g.thickness, width: stdW, length: stdL, qty: 1, surfacing: "Sheet", grainLock: g.stockType !== "laminate", status: "Available",
            edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: []
          }, 1, 1);
          vSheets.push(vs);
          const nextRem = packItemsOntoBoards(remItems, [vs], {});
          if (nextRem.length === remItems.length) break;
          remItems = nextRem;
        }
        chosenRec = {
          qty: vSheets.length, recW: stdW, recL: stdL,
          summary: `${vSheets.length} × ${g.stockType === "veneer" ? (isMetric() ? "610×2440 mm" : "2'×8'") : (isMetric() ? "1220×2440 mm" : "4'×8'")} Sheet(s) (${formatFraction(g.thickness)} ${g.species} ${g.grade})`
        };
      }
      list.push({ ...g, ...chosenRec, recThick: g.thickness, surfacing: "Sheet", partCodes });
    } else {
      const snipe = state.shop.planer.enabled ? (state.shop.planer.snipeMargin || 3) : 1;
      const buyThick = g.thickness <= 0.875 ? 1.0 : snapVal(g.thickness + 0.25);
      const rawBF = g.items.reduce((sum, it) => sum + (buyThick * (it.width + 0.5) * (it.length + snipe)) / 144, 0);
      const buyBF = Math.max(1, Math.ceil(rawBF * 1.2 * 10) / 10);
      const minBoardLen = Math.ceil((maxLen + snipe + 1) / 12) * 12;
      const estBoardW = Math.max(6, Math.ceil(maxWid + 1));
      const estQty = Math.max(1, Math.ceil(buyBF / ((buyThick * estBoardW * minBoardLen) / 144)));

      list.push({
        ...g, qty: estQty, buyBF, recThick: buyThick, recW: estBoardW, recL: minBoardLen, surfacing: "S3S",
        summary: `~${buyBF} BF (${estQty} board${estQty > 1 ? "s" : ""}, min ${formatFraction(buyThick)} thick × ${formatFraction(estBoardW)} wide × ${formatFraction(minBoardLen)} long)`,
        partCodes
      });
    }
  });

  (bandingShortages || []).forEach(bs => {
    list.push({
      id: uid("shop"), materialKey: bs.materialKey, species: bs.species, grade: bs.grade,
      thickness: 0.03125, stockType: "banding", qty: 1, recThick: 0.03125, recW: 0.75,
      recL: Math.max(300, bs.neededFt * 12), surfacing: "Roll",
      summary: `Edge Banding Roll — need at least ${formatLinearLength(bs.neededFt * 12)} (${bs.species} ${bs.grade})`,
      partCodes: ["Edge Banding"]
    });
  });

  return list;
}

function computeCostAndBFSummary(usedBoards, bandingArr) {
  const bySpecies = {};
  let totalCost = 0, totalBF = 0, sheetCount = 0;

  usedBoards.forEach(b => {
    const k = `${b.species} ${b.grade} (${stockTypeLabel(b.stockType)})`;
    if (!bySpecies[k]) bySpecies[k] = { count: 0, bf: 0, cost: 0, stockType: b.stockType };
    bySpecies[k].count += 1;
    bySpecies[k].cost += (b.cost || 0);
    totalCost += (b.cost || 0);
    if (b.stockType === "solid") {
      const bf = (b.thickness * b.width * b.length) / 144;
      bySpecies[k].bf += bf;
      totalBF += bf;
    } else {
      sheetCount += 1;
    }
  });

  const bandingIn = (bandingArr || []).reduce((s, b) => s + (b.neededIn || 0), 0);
  return { bySpecies, totalCost, totalBF, sheetCount, bandingIn, bandingFt: bandingIn / 12 };
}

// =========================================================================
// 10. MISTAKE RECOVERY & POST-CUT FINISHED PART REMAKE OPTIMIZERS (MULTI-SALVAGE)
// =========================================================================
function normalizeSalvageList(salvageSpecOrArr) {
  if (!salvageSpecOrArr) return [];
  if (Array.isArray(salvageSpecOrArr)) {
    return salvageSpecOrArr.filter(s => s && s.length > 0 && s.width > 0);
  }
  if (salvageSpecOrArr.hasSalvage && salvageSpecOrArr.length > 0 && salvageSpecOrArr.width > 0) {
    return [salvageSpecOrArr];
  }
  return [];
}

function buildRemainingRecoveryPlan(proj, ruinedDesignator, salvageSpecOrArr, liveWorkbenchPieces = []) {
  const layout = proj.layout;
  if (!layout) return null;

  const completedDesignators = new Set();
  (proj.production.steps || []).forEach(st => {
    if (proj.completedSteps[st.id] && st.finishesParts) {
      st.finishesParts.forEach(fp => { if (fp.designator !== ruinedDesignator) completedDesignators.add(fp.designator); });
    }
  });

  const remainingItems = [];
  const seenDesigs = new Set();

  layout.boards.forEach(b => {
    b.placements.forEach(p => {
      if (p.designator === ruinedDesignator || !completedDesignators.has(p.designator)) {
        if (!seenDesigs.has(p.designator)) { seenDesigs.add(p.designator); remainingItems.push({ ...p, pinBoard: "" }); }
      }
    });
  });
  (layout.unplaced || []).forEach(u => {
    if (!seenDesigs.has(u.designator)) { seenDesigs.add(u.designator); remainingItems.push({ ...u, pinBoard: "" }); }
  });

  const recoveryBoards = [];
  const usedSourceUids = new Set(layout.boards.map(b => b.sourceUid));

  let ruinedBoard = null;
  for (const b of layout.boards) {
    if (b.placements.some(p => p.designator === ruinedDesignator)) { ruinedBoard = b; break; }
  }

  (liveWorkbenchPieces || []).forEach(wp => {
    if (wp.w >= 1 && wp.h >= 1) {
      recoveryBoards.push(createBoardInstance({
        uid: wp.sourceUid || uid("wb"), stockId: `${wp.pieceId} (On Bench)`, stockType: wp.stockType || "sheet",
        species: wp.species, grade: wp.grade, thickness: wp.thickness, width: wp.h, length: wp.w, qty: 1,
        surfacing: wp.stockType === "solid" ? "S4S" : "Sheet", grainLock: wp.grainLock, status: "Offcut",
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: [], isWorkbenchPiece: true
      }, 1, 1));
    }
  });

  const salvageList = normalizeSalvageList(salvageSpecOrArr);
  const salvageBoardObjs = [];
  if (ruinedBoard) {
    salvageList.forEach((sv, idx) => {
      const sb = createBoardInstance({
        uid: uid("salv"), stockId: `${ruinedBoard.stockId}-SALV${idx + 1}`, stockType: ruinedBoard.stockType,
        species: ruinedBoard.species, grade: ruinedBoard.grade, thickness: ruinedBoard.targetThickness,
        width: sv.width, length: sv.length, qty: 1,
        surfacing: ruinedBoard.stockType === "sheet" ? "Sheet" : "S4S", grainLock: ruinedBoard.grainLock,
        grainStyle: ruinedBoard.grainStyle || "wavy", grainAngle: ruinedBoard.grainAngle || 0,
        status: "Offcut", location: sv.location || "Offcut Bin", cost: 0,
        notes: sv.note || `Salvaged piece ${idx + 1} from miscut [${ruinedDesignator}]`,
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: [], isSalvage: true
      }, 1, 1);
      salvageBoardObjs.push(sb);
      recoveryBoards.push(sb);
    });
  }

  layout.boards.forEach(b => {
    const hasCompletedCut = (b.boardCuts || []).some(c => proj.completedSteps[c.id]);
    if (!hasCompletedCut && b !== ruinedBoard) {
      const clone = createBoardInstance({ ...b, uid: b.sourceUid, qty: 1 }, 1, 1);
      clone.stockId = b.stockId;
      recoveryBoards.push(clone);
    } else {
      (b.keeperOffcuts || []).forEach(ko => {
        recoveryBoards.push(createBoardInstance({
          uid: b.sourceUid, stockId: `${ko.offcutId} (Remnant)`, stockType: b.stockType,
          species: b.species, grade: b.grade, thickness: ko.thickness || b.targetThickness, width: ko.h, length: ko.w, qty: 1,
          surfacing: b.stockType === "sheet" ? "Sheet" : "S4S", grainLock: b.grainLock, status: "Offcut",
          edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: []
        }, 1, 1));
      });
    }
  });

  const extraStock = state.inventory.filter(b =>
    b.status !== "Used" && b.stockType !== "banding" && (b.qty || 0) > 0 &&
    (!b.reservedForProjectId || b.reservedForProjectId === proj.id) && !usedSourceUids.has(b.uid)
  );
  extraStock.sort((a, b) => (a.status === "Offcut" ? -1 : 1) - (b.status === "Offcut" ? -1 : 1));
  extraStock.forEach(b => { for (let i = 1; i <= (b.qty || 1); i++) recoveryBoards.push(createBoardInstance(b, i, b.qty || 1)); });

  const stillShort = packItemsOntoBoards(remainingItems, recoveryBoards, { useOffcutsFirst: true });
  const usedRecoveryBoards = recoveryBoards.filter(b => b.placements.length > 0);
  const usedSalvageObjs = salvageBoardObjs.filter(sb => sb.placements.length > 0);
  const unusedSalvageObjs = salvageBoardObjs.filter(sb => sb.placements.length === 0);
  const shoppingShortages = computeShoppingList(stillShort, []);

  return {
    ruinedDesignator,
    ruinedBoardId: ruinedBoard ? ruinedBoard.stockId : "",
    remainingCount: remainingItems.length,
    remainingItems,
    salvageBoardObjs,
    usedSalvageObjs,
    unusedSalvageObjs,
    salvageBoardObj: salvageBoardObjs[0] || null,
    salvageUsed: usedSalvageObjs.length > 0,
    usedRecoveryBoards,
    stillShort,
    shoppingShortages
  };
}

function buildPostCutRemakePlan(proj, remakeItems, salvageSpecOrArr, sourceMeta, liveWorkbenchPieces = []) {
  const layout = proj.layout || { boards: [] };
  const candidateBoards = [];

  (liveWorkbenchPieces || []).forEach(wp => {
    if (wp.w >= 1 && wp.h >= 1) {
      candidateBoards.push(createBoardInstance({
        uid: wp.sourceUid || uid("wb"), stockId: `${wp.pieceId} (On Bench)`, stockType: wp.stockType || "sheet",
        species: wp.species, grade: wp.grade, thickness: wp.thickness, width: wp.h, length: wp.w, qty: 1,
        surfacing: wp.stockType === "solid" ? "S4S" : "Sheet", grainLock: wp.grainLock, status: "Offcut",
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: [], isWorkbenchPiece: true
      }, 1, 1));
    }
  });

  const salvageList = normalizeSalvageList(salvageSpecOrArr);
  const salvageBoardObjs = [];
  if (sourceMeta) {
    salvageList.forEach((sv, idx) => {
      const sb = createBoardInstance({
        uid: uid("salv"), stockId: `${sourceMeta.designator}-SALV${idx + 1}`, stockType: sourceMeta.stockType || "sheet",
        species: sourceMeta.species, grade: sourceMeta.grade, thickness: sourceMeta.thickness,
        width: sv.width, length: sv.length, qty: 1,
        surfacing: sourceMeta.stockType === "solid" ? "S4S" : "Sheet", grainLock: sourceMeta.grainLock !== false,
        status: "Offcut", location: sv.location || "Offcut Bin", cost: 0,
        notes: sv.note || `Salvaged piece ${idx + 1} from damaged [${sourceMeta.designator}]`,
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: [], isSalvage: true
      }, 1, 1);
      salvageBoardObjs.push(sb);
      candidateBoards.push(sb);
    });
  }

  (layout.boards || []).forEach(b => {
    (b.keeperOffcuts || []).forEach(ko => {
      candidateBoards.push(createBoardInstance({
        uid: b.sourceUid, stockId: `${ko.offcutId} (Remnant)`, stockType: b.stockType,
        species: b.species, grade: b.grade, thickness: ko.thickness || b.targetThickness, width: ko.h, length: ko.w, qty: 1,
        surfacing: b.stockType === "solid" ? "S4S" : "Sheet", grainLock: b.grainLock, status: "Offcut",
        edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" }, keepAways: []
      }, 1, 1));
    });
  });

  const usedSourceUids = new Set((layout.boards || []).map(b => b.sourceUid));
  const dbPool = state.inventory.filter(b =>
    b.status !== "Used" && b.stockType !== "banding" && (b.qty || 0) > 0 &&
    (!b.reservedForProjectId || b.reservedForProjectId === proj.id) && (!usedSourceUids.has(b.uid) || (b.qty || 1) > 1)
  );
  dbPool.sort((a, b) => (a.status === "Offcut" ? -1 : 1) - (b.status === "Offcut" ? -1 : 1));
  dbPool.forEach(b => {
    const availQty = usedSourceUids.has(b.uid) ? Math.max(0, (b.qty || 1) - 1) : (b.qty || 1);
    for (let i = 1; i <= availQty; i++) candidateBoards.push(createBoardInstance(b, i, availQty));
  });

  const stillShort = packItemsOntoBoards(remakeItems.map(it => ({ ...it, uid: uid("rm"), pinBoard: "" })), candidateBoards, { useOffcutsFirst: true });
  const usedBoards = candidateBoards.filter(b => b.placements.length > 0);
  const usedSalvageObjs = salvageBoardObjs.filter(sb => sb.placements.length > 0);
  const unusedSalvageObjs = salvageBoardObjs.filter(sb => sb.placements.length === 0);
  const shoppingShortages = computeShoppingList(stillShort, []);

  return {
    remakeItems,
    salvageBoardObjs,
    usedSalvageObjs,
    unusedSalvageObjs,
    salvageBoardObj: salvageBoardObjs[0] || null,
    salvageUsed: usedSalvageObjs.length > 0,
    usedBoards,
    stillShort,
    shoppingShortages
  };
}
