/* =========================================================================
   CutFlow v2.2 — js/help.js
   Inline ? Field Popovers (Hover on Desktop, Tap/Pin on Shop Tablets)
   & Interactive Spotlight Guided Walkthroughs for Separated Background
   Setup (Stock Manager / My Shop) + 4-Step Gated Project Workflow
   ========================================================================= */

const HELP_TOPICS = {
  sourcingMode: {
    title: "Stock Sourcing Mode",
    what: "Controls whether the optimizer pulls from every available board in Stock Manager or only specific boards you check off.",
    effect: "Auto-Source picks the least-waste combination across your active stock (skipping boards reserved for other projects). Specific Mode locks sourcing strictly to your checked boards.",
    example: "Use Specific Mode when color-matching 4 Black Walnut boards from the same stack for a console top."
  },
  keeperMin: {
    title: "Keeper Offcut Minimum (W × L)",
    what: "The smallest leftover rectangle worth saving back into Stock Manager instead of counting as scrap.",
    effect: "Any clean remnant meeting or exceeding these dimensions is shaded green on Cut Layout, given a derived ID (e.g., PLY-01-OFF1), and saved automatically when you commit the build.",
    example: "At 6\" × 12\" (150 × 300 mm), a leftover 14\" × 28\" birch ply drop becomes a Keeper Offcut; a narrow 2\" strip stays scrap."
  },
  millingOversize: {
    title: "Hardwood Milling Oversize",
    what: "Adds extra rough width (+1/4\") and length (+2\") to solid hardwood parts before final sizing.",
    effect: "Lets you rough-break crooked or S3S boards slightly oversized, then clean up edges and square ends to dead-on finished dimensions.",
    example: "Helpful for rough-sawn lumber or boards that tend to move slightly after initial ripping."
  },
  useOffcutsFirst: {
    title: "Prioritize Keeper Offcuts First",
    what: "Tells the auto-optimizer to pack parts onto your saved Offcuts before cutting into full boards or fresh 4×8 sheets.",
    effect: "Sorts stock marked 'Offcut' ahead of full stock of the same species, grade, and thickness.",
    example: "Keeps your offcut bin empty by using leftover plywood drops for dividers and cleats."
  },
  trackRoughMargin: {
    title: "Track Saw Rough Breakdown Margin (+1/4\")",
    what: "Adds a +1/4\" cleanup margin note on oversized track-saw sheet rips.",
    effect: "Use this when you prefer to rough-cut 4×8 sheets slightly wide with your track saw, then finish-rip the final parallel edge against your table saw fence.",
    example: "Rip a 16\" strip at 16 1/4\" on the track saw, then trim cleanly to 16\" on the table saw."
  },
  partDesig: {
    title: "Part Label (Designator)",
    what: "A short code (like T1, R3, A1) that you mark on the back face or end grain of each finished piece (pencil, chalk, or removable tape).",
    effect: "Prints boldly inside every Cut Layout rectangle, in Production Mode tape-label prompts, and as the lookup key on your Master Parts Key.",
    example: "Use T1 for Top Shelf, L1/R1 for Left/Right Sides, and D1 for Dividers."
  },
  partDesc: {
    title: "Part Description",
    what: "A clear, plain-English name explaining where the piece goes in your build.",
    effect: "Shown alongside the short Designator on your Master Parts Key, Finished Parts Tracker, and Production Mode.",
    example: "Designator: T1  |  Description: Top Shelf (Walnut Front + Laminate)."
  },
  partMaterialMode: {
    title: "Material Source (Stock Manager vs. Planned)",
    what: "Pick materials you already own in Stock Manager, or plan ahead using any wood/sheet from the built-in Material Catalog.",
    effect: "Planned Materials automatically route into your Stock Shortage & Shopping List with exact board feet or sheet counts.",
    example: "Design a White Oak cabinet today even before you buy the boards."
  },
  partMaterial: {
    title: "Species & Grade",
    what: "Strictly pairs your part to matching wood species and grade from your Stock Manager.",
    effect: "Prevents a 3/4\" Black Walnut part from ever being placed onto a 3/4\" BCD Plywood sheet.",
    example: "Black Walnut — Rustic stays separate from Cabinet Sanded Ply (BCD) and Laminate."
  },
  partThickness: {
    title: "Finished Thickness",
    what: "The final thickness of the finished part.",
    effect: "Shows exact thicknesses in your stock plus thinner options achievable by running thicker solid stock through your Thickness Planer.",
    example: "Choose 3/4\" (Plane from 1\") to mill 4/4 Black Walnut boards down to 3/4\"."
  },
  partLength: {
    title: "With Grain (Finished Length ⇄)",
    what: "The finished dimension running PARALLEL to the wood grain (along the length of a board or the 96\" length of plywood).",
    effect: "Always enter the grain-direction span here, even if a drawer front is wider than it is tall. When Grain Lock is on, CutFlow never rotates this 90°.",
    example: "A 24\" wide × 8\" tall horizontal-grain drawer front has With Grain = 24\" and Across Grain = 8\"."
  },
  partWidth: {
    title: "Across Grain (Finished Width ⇅)",
    what: "The finished dimension running PERPENDICULAR to the wood grain.",
    effect: "Used to check against your Table Saw rip limit, Planer width limit, and Miter Saw crosscut capacity.",
    example: "A 48\" long × 16\" deep shelf with grain running left-to-right has Across Grain = 16\"."
  },
  partPinBoard: {
    title: "Pin to Specific Board (Optional)",
    what: "Forces this specific part to be cut from one chosen Stock ID.",
    effect: "Overrides auto-packing so a centerpiece part always lands on your favorite slab or partial sheet.",
    example: "Pin your front door panel to BW-02 to showcase its figured grain."
  },
  grainGroup: {
    title: "Grain-Match Group",
    what: "Links multiple parts so they are placed consecutively on the same board or sheet for continuous grain flow.",
    effect: "Choose End-to-End (horizontal waterfall/drawer fronts) or Side-by-Side (matched left/right panels).",
    example: "Assign Left Side (L1) and Right Side (R1) to Grain Group 1 (Side-by-Side)."
  },
  gluedPanel: {
    title: "Glued Multi-Board Panel (Tabletop / Desktop)",
    what: "Automatically splits a wide finished panel (like an 18\" console top) into multiple narrower hardwood boards for gluing up.",
    effect: "Respects your planer width limit (scheduling two sub-panel glue-ups if wider than your planer), adds rough end-trim & width allowance, and builds an interactive Panel Glue-Up Preview.",
    example: "An 18\" × 48\" walnut console top pulls clean strips from BW-01 through BW-04 and finishes with a Track Saw trim."
  },
  panelWidthMode: {
    title: "Strip Width Strategy",
    what: "Chooses how individual board widths are picked for a glued panel.",
    effect: "'Max Available Width' pulls the widest clean strip from each board to minimize glue seams. 'Equal-Width Staves' rips every strip to the same width.",
    example: "Use Max Available Width for random-width S3S walnut; use Equal-Width for butcher-block tops."
  },
  panelJointerRule: {
    title: "Glue-Edge Jointing Rule",
    what: "Controls whether mating glue edges get a Jointer pass before glue-up.",
    effect: "'Auto by Saw' treats Table Saw and Track Saw rips as glue-ready, and only schedules a jointer pass for Bandsaw rips or untouched rough edges.",
    example: "Saves unnecessary jointing passes when your table saw already leaves a clean glue-line rip."
  },
  edgeTrim: {
    title: "Solid Edge Trim & Edge Banding",
    what: "Attaches solid hardwood edging (e.g., 1/2\" walnut front edge on a plywood shelf) or thin iron-on banding to chosen edges.",
    effect: "Automatically deducts solid trim thickness from the plywood core cut size, spawns oversized walnut trim strips (e.g., T1-E1), and schedules a Hand Flush-Cut step.",
    example: "A 16\" deep shelf with 1/2\" Walnut Front Trim cuts plywood to 15 1/2\" and spawns a proud 1/2\" walnut strip."
  },
  edgeTrimType: {
    title: "Solid Wood Trim vs. Edge Banding Roll",
    what: "Distinguishes thick solid hardwood edging from thin peel-and-stick or iron-on veneer tape.",
    effect: "Solid Trim spawns real wood strips packed onto your hardwood boards and deducts thickness from the core. Banding Roll tallies linear length with zero core deduction.",
    example: "Use Solid Wood Trim for durable walnut shelf fronts; use Banding Roll for hidden cabinet edges."
  },
  edgeTrimSequence: {
    title: "When to Apply Edge Trim",
    what: "Sets whether solid trim is glued & hand-trimmed BEFORE or AFTER applying Laminate/Veneer.",
    effect: "'Before Laminate' puts laminate over the top seam of the walnut edge. 'After Laminate' covers the dark laminate edge line.",
    example: "Choose 'Before Laminate' to glue proud walnut front trim, hand flush-cut with your pull saw, then laminate over the full top."
  },
  edgeTrimThick: {
    title: "Finished Trim Depth (Thickness)",
    what: "How wide/thick the solid wood edge strip stands out from the plywood edge after assembly.",
    effect: "Deducted from the substrate core when 'Deduct Trim from Substrate Core' is checked.",
    example: "1/2\" solid walnut front edging on a 16\" finished shelf reduces the plywood core width to 15 1/2\"."
  },
  edgeTrimProud: {
    title: "Proud Overhang (Face Flush-Cut)",
    what: "Extra width added to solid wood edging so it sits slightly proud of the plywood faces before flush-trimming.",
    effect: "Adds this amount to the trim strip width so you can flush-cut/sand dead flat without gouging the plywood veneer.",
    example: "Default 1/16\" proud overhang gives clean hand-trimming with a Flush-Cut Pull Saw or router bit."
  },
  edgeTrimDeduct: {
    title: "Deduct Trim from Substrate Core",
    what: "Automatically subtracts solid wood edging thickness from the plywood core so the assembled piece hits your exact finished size.",
    effect: "Uncheck only if the Length/Width you typed above are already the smaller core dimensions.",
    example: "Checked: 16\" finished shelf with 1/2\" front trim cuts plywood at 15 1/2\"."
  },
  surfaceCovering: {
    title: "Laminate & Veneer Surface Covering",
    what: "Adds oversized Laminate or Veneer sheets to the Top, Bottom, or Both faces of a panel.",
    effect: "Spawns linked surface cut pieces (e.g., T1-TOP) oversized by your overhang on every side, optimizes them onto your laminate/veneer sheets, and schedules a Flush-Trim Router step.",
    example: "A 46 1/2\" × 16\" shelf with 1/2\" overhang per side cuts laminate to 47 1/2\" × 17\"."
  },
  surfaceOverhang: {
    title: "Flush-Trim Overhang PER SIDE",
    what: "Extra material left extending past every edge of the panel before flush-trimming.",
    effect: "Added to ALL FOUR sides (so 1/2\" per side adds +1\" total to both length and width).",
    example: "1/2\" per side gives a router with a 1/4\" flush-trim bit plenty of clean registration margin."
  },
  finishedPartsTracker: {
    title: "Finished Parts Tracker & Post-Cut Remake",
    what: "Tracks every piece that has finished its saw cuts (and composite edge-trim/laminate stages) throughout your build.",
    effect: "If you spot tear-out, a hidden crack, or a finishing mistake even days after cutting, click 'Remake / Salvage' to log usable salvage back into Stock Manager and inject replacement cuts into Production Mode.",
    example: "Router blows out the edge of [T1] Top Shelf → salvage the clean 46\" × 12\" section and immediately queue a replacement cut."
  },
  workbenchTray: {
    title: "On the Workbench — Live Cut-Down Pieces",
    what: "Tracks every physical sub-piece created as you split large sheets or boards during Production Mode.",
    effect: "When you cut a 2'×4' sheet in half into PLY-01A and PLY-01B, the main preview zooms into ONLY the piece currently in your hands, while the waiting piece sits here labeled with its exact dimensions and the future step that needs it.",
    example: "Write PLY-01B on blue tape and set it aside — the tray reminds you it's needed at Step 5."
  },
  shoppingList: {
    title: "Stock Shortage & Shopping List",
    what: "Automatically detects any parts that cannot fit on your currently available shop stock.",
    effect: "Calculates real sheet counts, hardwood board feet (with waste allowance + minimum board length), and banding length. Click 'Bought It' to log new stock into Stock Manager.",
    example: "If you design with planned White Oak or run out of Walnut mid-build, your exact lumberyard list appears here."
  },
  stockLocations: {
    title: "Shop Storage Locations & Location Inspector",
    what: "Named racks, carts, shelves, drawers, or bins where you physically store your lumber, plywood, laminate, and offcuts.",
    effect: "Add your storage locations once in Stock Manager, then pick them from the dropdown when adding stock. Click any location card to inspect everything stored there (count, board feet, sheets) and feed exact rack locations into your Pull-from-Rack checklist.",
    example: "Click 'Hardwood Rack A' to see every 4/4 walnut board on that rack, or click '+ Add Stock Here' to log a new board straight into that rack."
  },
  stockType: {
    title: "Stock Material Type",
    what: "Categorizes each item in Stock Manager so it routes correctly into parts, edge trim, or surface coverings.",
    effect: "Filters the Material Catalog to matching domestic/exotic hardwoods, softwoods, sheet goods (plywood/MDF/OSB), laminate, veneer, or banding rolls.",
    example: "Pick 'Sheet Goods' to see Baltic Birch, BCD Ply, MDF, Melamine, Particle Board, and OSB."
  },
  stockId: {
    title: "Unique Stock ID",
    what: "Short label written on the physical board or sheet in your rack (e.g., BW-01, PLY-01).",
    effect: "Used across Pull-from-Rack checklists, Cut Layouts, Production Mode piece IDs (PLY-01A), and saved keeper offcuts (BW-01-OFF1).",
    example: "Write BW-01 on the end grain of your first Black Walnut board with chalk or painter's tape."
  },
  grainLock: {
    title: "Lock Grain / Pattern Direction",
    what: "Prevents the optimizer and manual rotate from turning parts 90° sideways against wood grain.",
    effect: "Auto-set ON for hardwoods & wood-veneer plywood, and OFF for MDF, OSB, Particle Board, and solid-color Laminate so parts can rotate 90° for better yield.",
    example: "Unlocked MDF or Matte Charcoal Laminate can rotate 90° to squeeze extra shelves out of one sheet."
  },
  grainStyle: {
    title: "Grain Style & Custom Grain Angle (°)",
    what: "Visualizes the lumber's cut figure (Cathedral/Flatsawn, Straight/Quartersawn, Curly/Tiger, Burl, or End-Grain) and lets you tilt the grain angle from -90° to +90°.",
    effect: "Updates the live SVG preview in Edit Stock and carries across Cut Layout, Panel Glue-Up Previews, and Production Mode so you can visually align figured or angled grain.",
    example: "Set a 30° grain angle on a board with diagonal runout so you see how parts align across the figure."
  },
  edgeDesignations: {
    title: "Edge Designations (S3S Straight vs. Rough)",
    what: "Click any of the 4 edges right on the board preview (or use the dropdowns) to set Straight, Jointed, Factory Trim (1/4\"), Rough (1/2\"), Live Edge / Wane (1\"), Heavy Live Edge (1 1/2\"), or End-Trim / End Checks (1/2\" to 2\").",
    effect: "Locks the straight edge of S3S hardwood as your safe table-saw fence reference and excludes rough/wane strips from usable width.",
    example: "S3S Black Walnut defaults to Bottom = Straight (Fence Ref), Top = Rough, and Left/Right = End-Trim."
  },
  inclusions3Tier: {
    title: "3-Tier Inclusion Classification",
    what: "Maps knots, bark pockets, checks, or sapwood visually right on the board preview with three distinct rules.",
    effect: "• Tier 1 (Avoid Completely — Red): No part or saw blade may touch it.\n• Tier 2 (Include OK / Do Not Cut Through — Amber): Allowed safely inside a part, but no saw blade may slice through it.\n• Tier 3 (Include OK & Cut Through OK — Teal): Visual character marker only; parts and blades may pass freely.",
    example: "Pick a tier above the board image, then click & drag directly on the board to place the inclusion."
  },
  tableMaxRip: {
    title: "Table Saw Max Rip Width",
    what: "Maximum distance between your table saw blade and rip fence.",
    effect: "Any rip wider than this limit automatically routes to your Track Saw (or Panel/Circular Saw) instead.",
    example: "Ripping a 48\" sheet down to 28\" routes to the Track Saw; ripping to 16\" routes to the Table Saw."
  },
  tableMinSafeRip: {
    title: "Min Safe Table Saw Rip Width",
    what: "Narrowest strip you feel comfortable ripping between the table saw blade and fence.",
    effect: "Rips narrower than this automatically route to your Bandsaw (or flag a thin-rip jig safety reminder).",
    example: "Prevents tiny trim offcuts from pinching and kicking back on a jobsite table saw."
  },
  tableMaxSafeLen: {
    title: "Max Safe Rip Length (Jobsite Protection)",
    what: "Longest narrow board you want to push across a compact table saw.",
    effect: "Narrow boards longer than this trigger a Stage 0 Miter Saw rough-crosscut reminder before table-saw ripping.",
    example: "An 8-foot (96\") 2×4 gets rough-crosscut on the miter saw before ripping."
  },
  sawBlades: {
    title: "Saw Blade Rack & Auto-Selection",
    what: "Lists the blades you keep for this saw (tooth count, exact kerf, and best material/cut specialty).",
    effect: "CutFlow automatically picks the best blade per material (e.g. 24T Rip for solid walnut, 80T Fine Finish for plywood/laminate), applies that blade's exact kerf to layout math, and batches cuts by blade to minimize swaps. Click any cut # circle on Cut Layout to override.",
    example: "Solid walnut rips batch together on your 24T Rip blade (1/8\" kerf), then CutFlow shows a Blade Change banner before plywood cuts on your 80T Finish blade (3/32\" kerf)."
  },
  trackLength: {
    title: "Track Saw Guide Length",
    what: "Total cut length capacity of your connected guide rails.",
    effect: "Determines the longest rip or crosscut your track saw can make in one continuous pass.",
    example: "A 110\" rail easily clears full 96\" sheets with entry and exit room."
  },
  trackRailWidth: {
    title: "Track Saw Guide Rail Width",
    what: "Width of your track saw guide rail (typically ~7 1/4\" or 185 mm).",
    effect: "CutFlow places the rail on your FINISHED/KEEPER side so the splinter strip protects the cut and kerf falls on the offcut. If the finished piece is narrower than your rail width, CutFlow automatically warns you to flip the rail onto the OFFCUT side and offset by +1 kerf.",
    example: "Ripping a 5\" piece off a 48\" sheet with a 7 1/4\" rail flags an automatic offcut-side +1 kerf rail instruction."
  },
  bandThroat: {
    title: "Bandsaw Throat & Cut Height",
    what: "Max distance from blade to column and max vertical resaw/cut height on your bandsaw.",
    effect: "Picks up stock thicker than your Table Saw's depth limit and powers the Bandsaw Resaw Helper in Stock Manager.",
    example: "Resaw an 8/4 walnut board up to 5\" wide into two bookmatched 3/4\" boards."
  },
  planerWholeBoard: {
    title: "Mill Whole Board Before Cutting",
    what: "Schedules planing the full board to finished thickness in Stage 0 before crosscutting parts.",
    effect: "Eliminates planer snipe on finished parts and logs saved offcuts at the newly planed thickness.",
    example: "Mill full 64\" walnut boards from 1\" down to 3/4\" first, then trim ends and cut parts."
  },
  planerSnipe: {
    title: "Planer Snipe Allowance",
    what: "Sacrificial length kept on board ends during planing so snipe gets trimmed off during final crosscutting.",
    effect: "Shown as a reminder on Stage 0 Planer Batches and factored into hardwood shopping list minimum lengths.",
    example: "A 3\" snipe allowance ensures a 48\" finished top starts from at least 51\" of rough length."
  },
  jointerEdgeAllow: {
    title: "Default Edge-Jointing Allowance",
    what: "Amount of width removed by the Jointer when truing a rough or bandsawn edge.",
    effect: "Automatically deducted from usable width on jointed edges and included in glued-panel seam math.",
    example: "1/8\" (2 light 1/16\" passes) cleans up bandsaw marks for a tight glue line."
  },
  jointerGlueRule: {
    title: "Default Glue-Edge Jointing Policy",
    what: "Shop-wide default for whether multi-board panel glue edges require jointing.",
    effect: "'Auto by Saw' assumes Table Saw and Track Saw edges are glue-ready and only joints Bandsaw or Rough S3S edges.",
    example: "Keeps your cut list streamlined by skipping redundant jointer passes off a tuned table saw."
  },
  handFlushTrim: {
    title: "Optional Router Bit Rack & Hand Finish Tools",
    what: "Your Flush-Cut Pull Saw, Finish Saw, and Flush-Trim Router setup for composite parts.",
    effect: "Kept in Additional Shop Tools (Optional) so they do not clutter your main saw Cut List. Store all your router bits (flush-trim, spiral, roundover, dado, chamfer) in the Router Bit Rack.",
    example: "Trim proud walnut front edging with your Flush-Cut Pull Saw, then flush-trim laminate with a 1/4\" flush-trim bit."
  },
  googleClientId: {
    title: "Google OAuth Client ID",
    what: "A free identifier created in Google Cloud Console that authorizes your hosted Netlify URL to sign into Google Drive.",
    effect: "Uses the restricted 'drive.file' scope—CutFlow can ONLY read/write its own cutflow-shop-db.json file.",
    example: "Ends in .apps.googleusercontent.com."
  }
};

// =========================================================================
// FLOATING ? FIELD POPOVER ENGINE (HOVER + CLICK/TAP PIN)
// =========================================================================
let helpPopPinned = false;
let helpHideTimer = null;

function showHelpPopover(triggerEl, pin = false) {
  const key = triggerEl.getAttribute("data-help");
  const topic = HELP_TOPICS[key];
  if (!topic) return;

  const pop = document.getElementById("helpPopover");
  const titleEl = document.getElementById("helpPopTitle");
  const bodyEl = document.getElementById("helpPopBody");
  if (!pop || !titleEl || !bodyEl) return;

  clearTimeout(helpHideTimer);
  if (pin) helpPopPinned = true;

  titleEl.textContent = topic.title;
  bodyEl.innerHTML = `
    <div style="margin-bottom:6px;"><strong>What it is:</strong> ${esc(topic.what)}</div>
    <div style="margin-bottom:4px;white-space:pre-line;"><strong>How it works:</strong> ${esc(topic.effect)}</div>
    <div class="help-pop-example"><strong>Shop Example:</strong> ${esc(topic.example)}</div>
  `;

  pop.classList.add("open");
  pop.setAttribute("aria-hidden", "false");

  const rect = triggerEl.getBoundingClientRect();
  const popW = pop.offsetWidth || 330;
  const popH = pop.offsetHeight || 190;
  const pad = 12;

  let left = rect.left + rect.width / 2 - popW / 2;
  left = Math.max(pad, Math.min(window.innerWidth - popW - pad, left));

  let top = rect.bottom + 8;
  if (top + popH > window.innerHeight - pad) top = rect.top - popH - 8;
  top = Math.max(pad, Math.min(window.innerHeight - popH - pad, top));

  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

function closeHelpPopover() {
  const pop = document.getElementById("helpPopover");
  if (pop) {
    pop.classList.remove("open");
    pop.setAttribute("aria-hidden", "true");
  }
  helpPopPinned = false;
}

function initHelpPopovers() {
  document.addEventListener("mouseover", (e) => {
    const q = e.target.closest(".help-q");
    if (q && !helpPopPinned) showHelpPopover(q, false);
  });

  document.addEventListener("mouseout", (e) => {
    const q = e.target.closest(".help-q");
    if (q && !helpPopPinned) {
      clearTimeout(helpHideTimer);
      helpHideTimer = setTimeout(() => {
        const pop = document.getElementById("helpPopover");
        if (pop && !pop.matches(":hover") && !helpPopPinned) closeHelpPopover();
      }, 220);
    }
  });

  const pop = document.getElementById("helpPopover");
  if (pop) {
    pop.addEventListener("mouseleave", () => {
      if (!helpPopPinned) {
        clearTimeout(helpHideTimer);
        helpHideTimer = setTimeout(() => { if (!helpPopPinned) closeHelpPopover(); }, 160);
      }
    });
  }

  document.addEventListener("click", (e) => {
    const q = e.target.closest(".help-q");
    if (q) {
      e.preventDefault();
      e.stopPropagation();
      const isAlreadyOpen = document.getElementById("helpPopover")?.classList.contains("open");
      if (isAlreadyOpen && helpPopPinned && document.getElementById("helpPopTitle").textContent === HELP_TOPICS[q.dataset.help]?.title) {
        closeHelpPopover();
      } else {
        showHelpPopover(q, true);
      }
      return;
    }
    if (!e.target.closest("#helpPopover")) closeHelpPopover();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeHelpPopover();
      endGuidedTour();
    }
  });
}

function openHelpModal() { document.getElementById("helpModal").classList.add("open"); }
function closeHelpModal() { document.getElementById("helpModal").classList.remove("open"); }

// =========================================================================
// INTERACTIVE NON-BLOCKING GUIDED TOURS (FREE-PLAY + HEADER-AWARE SCROLL)
// =========================================================================
const GUIDED_TOURS = {
  full_tutorial: [
    {
      view: "tab-shop", isBg: true, selector: "#shopCoreToolsGrid .saw-card:first-child",
      title: "1 of 11 — My Shop: Saws, Units & Real Limits",
      text: "Check 'Enabled' only on machines you own. Every dimension shows your active unit (in / mm / cm). Feel free to click around and test inputs before pressing Next — the walkthrough stays out of your way!"
    },
    {
      view: "tab-shop", isBg: true, selector: "#shopCoreToolsGrid .blade-rack-box",
      title: "2 of 11 — My Shop: Blade Racks & Kerf Math",
      text: "Click '+ Add Blade' on any saw to add your blades (e.g. 24T Rip at 1/8\" kerf, 80T Fine Finish at 3/32\"). CutFlow auto-selects the right blade per material, applies its exact kerf, and minimizes blade swaps."
    },
    {
      view: "tab-shop", isBg: true, selector: "#shopOptionalToolsWrap", openOptionalTools: true,
      title: "3 of 11 — Additional Tools & Router Bit Rack",
      text: "Optional machines live here — including your Router (with a multi-bit Router Bit Rack for flush-trim, roundover, dado & chamfer bits), Hand Finish Tools, Crosscut Sled, Circular Saw, and Drum Sander."
    },
    {
      view: "tab-inventory", isBg: true, selector: "#stockLocationsCard",
      title: "4 of 11 — Stock Manager: Storage Locations",
      text: "Add your shop's racks, carts, and bins here. Click any location card anytime to inspect everything stored in that spot (count, BF, sheets) or click '+ Add Stock Here'."
    },
    {
      view: "tab-inventory", isBg: true, selector: "#stCatalogSelect", openStockModalDemo: true,
      title: "5 of 11 — Adding Stock: Catalog, Grain Style & Angle",
      text: "Pick Stock Type first, then choose from the Material Catalog. Length (⇄) is ALWAYS with the grain; Width (⇅) is ACROSS grain. Try switching Grain Style (Cathedral, Quartersawn, Curly) or tilting Grain Angle (°)!"
    },
    {
      view: "tab-inventory", isBg: true, selector: "#stInclusionsWrap", openStockModalDemo: true,
      title: "6 of 11 — Adding Stock: Select vs. Draw Inclusions",
      text: "The board starts in Select/Edit mode so you can click edges (Top/Bottom/Left/Right) to toggle Straight/Rough/Trim or drag existing inclusions. Click '+ Draw Inclusion on Board' only when ready to draw a new one."
    },
    {
      view: "tab-project", isBg: false, projectId: "tut_shelf", selector: "#shoppingListCard",
      title: "7 of 11 — Step 1 (Wall Shelf): Shortage, Print & Phone",
      text: "The Wall Shelf's Laminate top is intentionally missing to demo the Shopping List. Click '🖨 Print List' or '📱 Send to Phone' (QR/Copy/Email/SMS), or click '✓ Bought It' to open the full Add Stock screen!"
    },
    {
      view: "tab-diagrams", isBg: false, projectId: "tut_box", selector: "#acceptLayoutBtn",
      title: "8 of 11 — Step 2 (Hardwood Box): Snap, Edit/Swap & Remnants",
      text: "On the 1/2\" Cherry Box: drag parts with magnetic snapping, drag/click inclusions to edit them, click any green/gray remnant to toggle Keeper ↔ Scrap, or use Edit/Swap Stock on any board. Click 'Accept Cut Layout' to unlock Cut List."
    },
    {
      view: "tab-production", isBg: false, projectId: "tut_cabinet", resumeProdDemo: true, selector: "#prodWorkbenchTrayCard",
      title: "9 of 11 — Steps 3 & 4 (2-Drawer Cabinet): Piece-in-Hand",
      text: "Production Mode zooms into ONLY the Piece-in-Hand, only asks you to Label Finished Pieces & Keeper Offcuts (with optional '✎ Edit Offcut Info'), and supports multi-piece Salvage on 'Oops / Mistake'."
    },
    {
      view: "tab-finished", isBg: false, projectId: "tut_cabinet", selector: "#tab-finished .card",
      title: "10 of 11 — Step 5: Finished Goods & Send Back to Workflow",
      text: "Every cut piece lands in Finished Goods. If you spot damage later during sanding or assembly, click 'Send Back to Workflow' to log multi-piece salvage and either replace from stock, regenerate Cut Layout, or add to your Shopping List!"
    },
    {
      view: "tab-project", isBg: false, selector: "#settingsModal .modal", openSettingsModalDemo: true,
      title: "11 of 11 — ⚙ Settings: Units, Steppers, Display & Cloud Sync",
      text: "Customize Dark Mode, Shop Tablet Mode, Wood Grain Textures, default Keeper Offcut minimums, Direct Local File Auto-Save (no account needed!), Backup/Restore (.json), and optional Google Drive Cloud Sync. Switch Units and Stepper Increments anytime from the top header!"
    }
  ],
  shop: [
    { view: "tab-shop", isBg: true, selector: "#shopCoreToolsGrid .saw-card:first-child", title: "1. Enable Saws & Enter Real Limits", text: "Enable each machine you own and set Max Rip, Min Safe Rip, Track Rail Width, Bandsaw Max Height, and Planer Max Width (all labeled with active units)." },
    { view: "tab-shop", isBg: true, selector: "#shopCoreToolsGrid .blade-rack-box", title: "2. Configure Blade Racks (+ Add Blade)", text: "Add each saw's blades with exact kerf and material specialty. CutFlow auto-picks the best blade per cut and batches cuts to minimize blade swaps." },
    { view: "tab-shop", isBg: true, selector: "#shopOptionalToolsWrap", openOptionalTools: true, title: "3. Optional Tools & Router Bit Rack", text: "Manage your multi-bit Router Rack, Hand Finish tools, Crosscut Sled, Circular Saw, Panel Saw, or Drum Sander here." }
  ],
  lumber: [
    { view: "tab-inventory", isBg: true, selector: "#stockLocationsCard", title: "1. Create & Inspect Storage Locations", text: "Add your shop's racks, carts, and bins here. Click any location card to see everything stored in that location." },
    { view: "tab-inventory", isBg: true, selector: "#stCatalogSelect", openStockModalDemo: true, title: "2. Add Stock, Grain Style & Angle", text: "Pick Stock Type, choose from the catalog, set Grain Style & Angle (°), and enter Length (with grain) × Width (across grain)." },
    { view: "tab-inventory", isBg: true, selector: "#stInclusionsWrap", openStockModalDemo: true, title: "3. Select Edges & Draw 3-Tier Inclusions", text: "Click board edges in Select Mode to toggle Rough/Straight, or click '+ Draw Inclusion on Board' to map Tier 1/2/3 inclusions." }
  ],
  composite: [
    { view: "tab-project", isBg: false, projectId: "tut_shelf", selector: "#addPartCard", title: "1. Project Planner & Composite Parts", text: "Enter Part Labels, Descriptions, Glued Panels, Solid Edge Trim, and Laminate/Veneer. Core deductions and oversized face sheets calculate automatically." },
    { view: "tab-project", isBg: false, projectId: "tut_shelf", selector: "#shoppingListCard", title: "2. Shopping List, Print & Send to Phone", text: "Missing or planned materials calculate exact sheets, board feet, or banding rolls — print them, send to your phone via QR/SMS/Email, or click 'Bought It'." }
  ],
  production: [
    { view: "tab-diagrams", isBg: false, projectId: "tut_box", selector: "#workflowNavBar", title: "1. Gated 5-Step Workflow", text: "Project Planner → Cut Layout (conflict-free & accepted) → Cut List → Production Mode → Finished Goods." },
    { view: "tab-finished", isBg: false, projectId: "tut_cabinet", selector: "#tab-finished .card", title: "2. Finished Goods & Multi-Piece Salvage", text: "Inspect all cut pieces in Step 5 and send any damaged piece back into Cut Layout, Production Mode, or your Shopping List." }
  ]
};

let activeTourKey = null;
let activeTourIdx = 0;
let tourOpenedStockModal = false;
let tourOpenedSettingsModal = false;

function startGuidedTour(tourKey) {
  closeHelpModal();
  const steps = GUIDED_TOURS[tourKey];
  if (!steps || !steps.length) return;
  activeTourKey = tourKey;
  activeTourIdx = 0;
  document.getElementById("tourCard").style.display = "block";
  renderTourStep();
}

function scrollElementBelowStickyHeader(targetEl) {
  if (!targetEl) return;
  // If inside an open modal, scroll inside the modal smoothly
  const insideModal = targetEl.closest(".modal");
  if (insideModal) {
    targetEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }
  const sticky = document.querySelector(".top-sticky-shell");
  const offset = (sticky ? sticky.getBoundingClientRect().height : 120) + 18;
  const rect = targetEl.getBoundingClientRect();
  const targetTop = window.scrollY + rect.top - offset;
  window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
}

function renderTourStep() {
  clearTourHighlights();
  const steps = GUIDED_TOURS[activeTourKey];
  if (!steps) return endGuidedTour();
  const step = steps[activeTourIdx];

  // Auto-switch tutorial project if this step showcases a specific sample build
  if (step.projectId && state.projects && state.projects.some(p => p.id === step.projectId)) {
    if (state.activeProjectId !== step.projectId) {
      state.activeProjectId = step.projectId;
      if (typeof renderAll === "function") renderAll();
    }
  }

  // Close demo stock/settings modals if leaving a modal step
  if (!step.openStockModalDemo && tourOpenedStockModal) {
    if (typeof closeStockModal === "function") closeStockModal();
    tourOpenedStockModal = false;
  }
  if (!step.openSettingsModalDemo && tourOpenedSettingsModal) {
    if (typeof closeSettingsModal === "function") closeSettingsModal();
    tourOpenedSettingsModal = false;
  }

  // Navigate to the right background view or workflow step
  if (step.isBg && typeof openBackgroundView === "function") {
    openBackgroundView(step.view);
  } else if (step.view && typeof switchWorkflowStep === "function") {
    switchWorkflowStep(step.view, true);
  }

  if (step.openOptionalTools) {
    const optWrap = document.getElementById("shopOptionalToolsWrap");
    if (optWrap) optWrap.style.display = "block";
  }

  if (step.openStockModalDemo) {
    const modal = document.getElementById("stockModal");
    if (modal && !modal.classList.contains("open") && typeof openStockModal === "function") {
      openStockModal();
      tourOpenedStockModal = true;
    }
  }

  if (step.openSettingsModalDemo) {
    const modal = document.getElementById("settingsModal");
    if (modal && !modal.classList.contains("open") && typeof openSettingsModal === "function") {
      openSettingsModal();
      tourOpenedSettingsModal = true;
    }
  }

  if (step.resumeProdDemo && typeof resumeProduction === "function") {
    const proj = getActiveProject();
    if (proj && proj.workflow?.cutListFinalized && !proj.production?.active) {
      resumeProduction();
    }
  }

  document.getElementById("tourTitle").textContent = step.title;
  document.getElementById("tourText").textContent = step.text;
  document.getElementById("tourStepBadge").textContent = `${activeTourIdx + 1} / ${steps.length}`;
  document.getElementById("tourPrevBtn").disabled = activeTourIdx === 0;
  document.getElementById("tourNextBtn").textContent = activeTourIdx === steps.length - 1 ? "Finish ✓" : "Next →";

  // Non-blocking free-play: backdrop stays hidden so user can click & test the page freely!
  const bd = document.getElementById("tourBackdrop");
  if (bd) bd.style.display = "none";

  setTimeout(() => {
    const target = step.selector ? document.querySelector(step.selector) : null;
    if (target) {
      target.classList.add("tour-highlight");
      scrollElementBelowStickyHeader(target);
    }
  }, 85);
}

function stepGuidedTour(delta) {
  const steps = GUIDED_TOURS[activeTourKey];
  if (!steps) return endGuidedTour();
  const next = activeTourIdx + delta;
  if (next < 0) return;
  if (next >= steps.length) { endGuidedTour(); return; }
  activeTourIdx = next;
  renderTourStep();
}

function clearTourHighlights() {
  document.querySelectorAll(".tour-highlight").forEach(el => el.classList.remove("tour-highlight"));
}

function endGuidedTour() {
  clearTourHighlights();
  if (tourOpenedStockModal && typeof closeStockModal === "function") {
    closeStockModal();
    tourOpenedStockModal = false;
  }
  if (tourOpenedSettingsModal && typeof closeSettingsModal === "function") {
    closeSettingsModal();
    tourOpenedSettingsModal = false;
  }
  activeTourKey = null;
  const bd = document.getElementById("tourBackdrop");
  const card = document.getElementById("tourCard");
  if (bd) bd.style.display = "none";
  if (card) card.style.display = "none";
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initHelpPopovers);
else initHelpPopovers();
