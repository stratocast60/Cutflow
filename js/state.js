/* =========================================================================
   CutFlow v2.2 — js/state.js
   Built-In Wood & Material Catalog (Domestic, Softwood, Exotic, Sheet Goods,
   Laminate/Veneer/Banding + Custom), Imperial/Metric Unit Engine + Validation,
   Multi-Blade Generic Shop Presets, Blank First-Start State, Isolated
   Tutorial/Test Mode Sandbox, Settings Modal & Google Drive Auto-Sync
   ========================================================================= */

const DEFAULT_GOOGLE_CLIENT_ID = "243362077609-9jd1is9utf1i2k0k4dfcbhkb3cimdadf.apps.googleusercontent.com";
const STORAGE_KEY = "cutflow_v2_2_db";
const DRIVE_FILENAME = "cutflow-shop-db.json";

const MM_PER_INCH = 25.4;
const CM_PER_INCH = 2.54;

window.isTestMode = false;
let realStateBackup = null;

// =========================================================================
// 1. BUILT-IN WOOD & MATERIAL CATALOG (SPECIES TINTS, TEXTURES & DEFAULTS)
// =========================================================================
const BUILTIN_MATERIAL_CATALOG = [
  // --- Domestic Hardwoods ---
  { name: "Black Walnut", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#cbb094", colorDark: "#4a3321", defaultThick: 1.0, defaultW: 6.5, defaultL: 64, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select", "Rustic", "#1 Common"] },
  { name: "White Oak", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e3cfa9", colorDark: "#5c4a2e", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Rift Sawn", "Quarter Sawn", "#1 Common"] },
  { name: "Red Oak", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e5bfa3", colorDark: "#633e2c", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select", "#1 Common"] },
  { name: "Cherry", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e2b290", colorDark: "#663723", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select", "Rustic"] },
  { name: "Hard Maple", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#f4e7cf", colorDark: "#685842", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select", "Curly / Birdseye"] },
  { name: "Soft Maple", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#efe0c8", colorDark: "#62523f", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Ambrosia", "#1 Common"] },
  { name: "Ash", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#ede1c6", colorDark: "#61533b", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select", "#1 Common"] },
  { name: "Hickory", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e1c49d", colorDark: "#5e462d", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Calico", "Rustic"] },
  { name: "Poplar", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#dfe0c2", colorDark: "#4c5138", defaultThick: 1.0, defaultW: 6.5, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["FAS", "Paint Grade"] },
  { name: "Yellow Birch", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#f0dfb9", colorDark: "#66563b", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select"] },
  { name: "Alder", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e8c8a8", colorDark: "#5e4430", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["Superior", "Knotty"] },
  { name: "Beech", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#edd4b5", colorDark: "#634c38", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Steamed"] },
  { name: "Basswood", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#f6ebd4", colorDark: "#665c47", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S4S", defaultGrades: ["Carving", "Select"] },
  { name: "Butternut", category: "Domestic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#dfcaa8", colorDark: "#594833", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select"] },

  // --- Domestic Softwoods ---
  { name: "Eastern White Pine", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#f8ecd0", colorDark: "#6a5c3c", defaultThick: 0.75, defaultW: 7.25, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["Select", "C-Select", "#2 Common"] },
  { name: "Douglas Fir", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#ecc59b", colorDark: "#664328", defaultThick: 1.5, defaultW: 5.5, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["Vertical Grain", "#1 Structural"] },
  { name: "Western Red Cedar", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#dfb292", colorDark: "#5e3824", defaultThick: 0.75, defaultW: 5.5, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["Clear", "STK (Tight Knot)"] },
  { name: "Aromatic Red Cedar", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d99d8e", colorDark: "#5d2e28", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["Closet", "#1 Common"] },
  { name: "Cypress", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#ebd7b0", colorDark: "#5e4e32", defaultThick: 1.0, defaultW: 6.0, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["Select", "Pecky"] },
  { name: "SPF (Construction)", category: "Domestic Softwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#f5ebd6", colorDark: "#645a46", defaultThick: 1.5, defaultW: 3.5, defaultL: 96, defaultSurfacing: "S4S", defaultGrades: ["Construction", "Kiln Dried"] },

  // --- Exotic Hardwoods ---
  { name: "Sapele", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#cf9878", colorDark: "#5b2e1e", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Ribbon Stripe"] },
  { name: "African Mahogany", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d6a07e", colorDark: "#5e3320", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select"] },
  { name: "Genuine Mahogany", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#cf9370", colorDark: "#592c1a", defaultThick: 1.0, defaultW: 6.5, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Honduran"] },
  { name: "Purpleheart", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#caa6c9", colorDark: "#4e284e", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Select"] },
  { name: "Padauk", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e39476", colorDark: "#6b2a19", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "African"] },
  { name: "Wenge", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#9c8b7e", colorDark: "#2d231c", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Quarter Sawn"] },
  { name: "Zebrawood", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#e5c896", colorDark: "#5e4726", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Quarter Sawn"] },
  { name: "Bloodwood", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d68c8c", colorDark: "#5f1f1f", defaultThick: 1.0, defaultW: 5.5, defaultL: 60, defaultSurfacing: "S3S", defaultGrades: ["FAS"] },
  { name: "Canarywood", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#ebd199", colorDark: "#664e24", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS"] },
  { name: "Teak", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d4b483", colorDark: "#574122", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S4S", defaultGrades: ["FEQ", "Burmese"] },
  { name: "Jatoba (Brazilian Cherry)", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d1987a", colorDark: "#5c2e1c", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS"] },
  { name: "Bubinga", category: "Exotic Hardwoods", stockType: "solid", grainLock: true, texture: "wood", colorLight: "#d49c96", colorDark: "#5e2b27", defaultThick: 1.0, defaultW: 6.0, defaultL: 72, defaultSurfacing: "S3S", defaultGrades: ["FAS", "Waterfall"] },

  // --- Sheet Goods ---
  { name: "Baltic Birch Plywood", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#f6ebd4", colorDark: "#5d503a", defaultThick: 0.75, defaultW: 60, defaultL: 60, defaultSurfacing: "Sheet", defaultGrades: ["BB/BB", "B/BB", "CP/CP"] },
  { name: "Cabinet Sanded Ply (BCD)", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#f2e2c4", colorDark: "#5a4a33", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["BCD", "BCX", "ACX"] },
  { name: "Birch Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#f3e5c8", colorDark: "#5e5039", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["A-1", "B-2", "C-2"] },
  { name: "Maple Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#f5e9d2", colorDark: "#60533d", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["A-1", "B-2", "Pre-Finished"] },
  { name: "Walnut Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#cbb094", colorDark: "#4a3321", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["A-1", "Plain Sliced"] },
  { name: "White Oak Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#e3cfa9", colorDark: "#5c4a2e", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Rift Cut A-1", "Plain Sliced"] },
  { name: "Red Oak Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#e5bfa3", colorDark: "#633e2c", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["A-1", "B-2"] },
  { name: "Cherry Veneer Ply", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#e2b290", colorDark: "#663723", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["A-1", "Plain Sliced"] },
  { name: "Construction Ply (CDX)", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#ebd6ad", colorDark: "#57482d", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["CDX", "Sheathing"] },
  { name: "Marine Plywood", category: "Sheet Goods", stockType: "sheet", grainLock: true, texture: "wood", colorLight: "#e9cfa2", colorDark: "#59452a", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["AB Marine", "Okoume"] },
  { name: "MDF", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "mdf", colorLight: "#dfd2bd", colorDark: "#524637", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Standard", "Ultralight"] },
  { name: "Moisture-Resistant MDF", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "mdf", colorLight: "#cfe0cf", colorDark: "#364b39", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["MR-MDF (Green Core)"] },
  { name: "Melamine", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "laminate", colorLight: "#f1f5f9", colorDark: "#334155", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["White 2-Sided", "Black", "Almond"] },
  { name: "Particle Board", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "mdf", colorLight: "#e2d4b7", colorDark: "#544732", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Industrial", "Underlayment"] },
  { name: "OSB", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "osb", colorLight: "#e3c994", colorDark: "#574627", defaultThick: 0.75, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["7/16 Sheathing", "3/4 T&G"] },
  { name: "Hardboard (Masonite)", category: "Sheet Goods", stockType: "sheet", grainLock: false, texture: "mdf", colorLight: "#c9b399", colorDark: "#453729", defaultThick: 0.25, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Tempered", "Standard"] },

  // --- Laminate, Veneer & Banding ---
  { name: "High-Pressure Laminate (HPL)", category: "Laminate & Veneer", stockType: "laminate", grainLock: false, texture: "laminate", colorLight: "#cbd5e1", colorDark: "#334155", defaultThick: 0.0625, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Matte Charcoal", "Matte White", "Woodgrain"] },
  { name: "Walnut Veneer", category: "Laminate & Veneer", stockType: "veneer", grainLock: true, texture: "wood", colorLight: "#cbb094", colorDark: "#4a3321", defaultThick: 0.03125, defaultW: 24, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Paper-Backed", "2-Ply", "Raw Flitch"] },
  { name: "White Oak Veneer", category: "Laminate & Veneer", stockType: "veneer", grainLock: true, texture: "wood", colorLight: "#e3cfa9", colorDark: "#5c4a2e", defaultThick: 0.03125, defaultW: 24, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Rift Cut", "Paper-Backed"] },
  { name: "Cherry Veneer", category: "Laminate & Veneer", stockType: "veneer", grainLock: true, texture: "wood", colorLight: "#e2b290", colorDark: "#663723", defaultThick: 0.03125, defaultW: 24, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Flat-Cut", "Paper-Backed"] },
  { name: "Maple Veneer", category: "Laminate & Veneer", stockType: "veneer", grainLock: true, texture: "wood", colorLight: "#f4e7cf", colorDark: "#685842", defaultThick: 0.03125, defaultW: 24, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Flat-Cut", "Paper-Backed"] },

  { name: "Black Walnut Banding", category: "Edge Banding Rolls", stockType: "banding", grainLock: true, texture: "wood", colorLight: "#cbb094", colorDark: "#4a3321", defaultThick: 0.03125, defaultW: 0.75, defaultL: 600, defaultSurfacing: "Roll", defaultGrades: ['Pre-Glued 3/4"', 'Pre-Glued 13/16"'] },
  { name: "White Oak Banding", category: "Edge Banding Rolls", stockType: "banding", grainLock: true, texture: "wood", colorLight: "#e3cfa9", colorDark: "#5c4a2e", defaultThick: 0.03125, defaultW: 0.75, defaultL: 600, defaultSurfacing: "Roll", defaultGrades: ['Pre-Glued 3/4"'] },
  { name: "Birch Banding", category: "Edge Banding Rolls", stockType: "banding", grainLock: true, texture: "wood", colorLight: "#f3e5c8", colorDark: "#5e5039", defaultThick: 0.03125, defaultW: 0.75, defaultL: 600, defaultSurfacing: "Roll", defaultGrades: ['Pre-Glued 3/4"'] },
  { name: "Maple Banding", category: "Edge Banding Rolls", stockType: "banding", grainLock: true, texture: "wood", colorLight: "#f4e7cf", colorDark: "#685842", defaultThick: 0.03125, defaultW: 0.75, defaultL: 600, defaultSurfacing: "Roll", defaultGrades: ['Pre-Glued 3/4"'] },
  { name: "Melamine / PVC Banding", category: "Edge Banding Rolls", stockType: "banding", grainLock: false, texture: "laminate", colorLight: "#e2e8f0", colorDark: "#334155", defaultThick: 0.03125, defaultW: 0.75, defaultL: 600, defaultSurfacing: "Roll", defaultGrades: ['White 3/4"', 'Black 3/4"'] }
];

function getFullMaterialCatalog() {
  const custom = (window.state && Array.isArray(state.customMaterials)) ? state.customMaterials : [];
  return [...BUILTIN_MATERIAL_CATALOG, ...custom];
}

function getMaterialMeta(speciesName, stockType = "solid") {
  const lower = String(speciesName || "").trim().toLowerCase();
  const cat = getFullMaterialCatalog();
  let found = cat.find(m => m.name.toLowerCase() === lower);
  if (!found && lower) {
    found = cat.find(m => lower.includes(m.name.toLowerCase()) || m.name.toLowerCase().includes(lower));
  }
  if (found) return found;
  if (stockType === "laminate") {
    return { name: speciesName || "Laminate", category: "Custom", stockType: "laminate", grainLock: false, texture: "laminate", colorLight: "#cbd5e1", colorDark: "#334155", defaultThick: 0.0625, defaultW: 48, defaultL: 96, defaultSurfacing: "Sheet", defaultGrades: ["Standard"] };
  }
  return { name: speciesName || "Wood", category: "Custom", stockType: stockType || "solid", grainLock: true, texture: "wood", colorLight: "#fdf6e3", colorDark: "#3d2e1e", defaultThick: 1.0, defaultW: 6.5, defaultL: 60, defaultSurfacing: "S3S", defaultGrades: ["Standard"] };
}

function registerCustomMaterial(name, stockType, grainLock) {
  if (!name || !window.state) return;
  const clean = name.trim();
  if (!clean) return;
  const exists = getFullMaterialCatalog().some(m => m.name.toLowerCase() === clean.toLowerCase());
  if (exists) return;
  state.customMaterials = state.customMaterials || [];
  state.customMaterials.push({
    name: clean,
    category: "Custom Materials",
    stockType: stockType || "solid",
    grainLock: !!grainLock,
    texture: stockType === "laminate" ? "laminate" : "wood",
    colorLight: stockType === "laminate" ? "#cbd5e1" : "#ebd8bc",
    colorDark: stockType === "laminate" ? "#334155" : "#4b3926",
    defaultThick: stockType === "solid" ? 1.0 : 0.75,
    defaultW: stockType === "solid" ? 6.0 : 48,
    defaultL: stockType === "solid" ? 60 : 96,
    defaultSurfacing: stockType === "solid" ? "S3S" : "Sheet",
    defaultGrades: ["Standard"]
  });
}

// =========================================================================
// 2. UNIT SYSTEM (IMPERIAL 1/16", 1/32" & METRIC mm / cm) + VALIDATION
// =========================================================================
function getUnitSystem() {
  return (window.state && state.settings && state.settings.unitSystem) || "imperial_16";
}

function isMetric() {
  const u = getUnitSystem();
  return u === "metric_mm" || u === "metric_cm";
}

function getUnitShortLabel() {
  const u = getUnitSystem();
  if (u === "metric_mm") return "mm";
  if (u === "metric_cm") return "cm";
  return "in";
}

function getImperialDenom(denomOverride) {
  if (denomOverride) return denomOverride;
  const u = getUnitSystem();
  if (u === "imperial_32") return 32;
  return (window.state && state.settings && state.settings.precision) || 16;
}

function isValidDimensionText(raw, allowZero = false) {
  if (raw === null || raw === undefined) return false;
  const s = String(raw).trim();
  if (!s) return false;
  const clean = s.replace(/\s*(?:mm|cm|in|"|''|\u2033)\s*$/i, "").trim();
  if (!clean) return false;

  const isDec = /^\d*\.?\d+$/.test(clean);
  const isFrac = /^\d+\s*\/\s*[1-9]\d*$/.test(clean);
  const isMixed = /^\d+\s*[-\s]\s*\d+\s*\/\s*[1-9]\d*$/.test(clean);
  if (!isDec && !isFrac && !isMixed) return false;

  const val = parseFraction(s);
  if (isNaN(val) || !isFinite(val)) return false;
  return allowZero ? val >= 0 : val > 0;
}

function parseFraction(val) {
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  if (val === null || val === undefined) return 0;
  let s = String(val).trim();
  if (!s) return 0;

  let explicitUnit = null;
  if (/mm\s*$/i.test(s)) {
    explicitUnit = "metric_mm";
    s = s.replace(/mm\s*$/i, "").trim();
  } else if (/cm\s*$/i.test(s)) {
    explicitUnit = "metric_cm";
    s = s.replace(/cm\s*$/i, "").trim();
  } else if (/(?:in|"|''|\u2033)\s*$/i.test(s)) {
    explicitUnit = "imperial";
    s = s.replace(/(?:in|"|''|\u2033)\s*$/i, "").trim();
  }

  let numeric = 0;
  const mixed = s.match(/^(-?\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const whole = parseInt(mixed[1], 10);
    const num = parseInt(mixed[2], 10);
    const den = parseInt(mixed[3], 10);
    numeric = den === 0 ? whole : (whole < 0 ? whole - num / den : whole + num / den);
  } else {
    const frac = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (frac) {
      const den = parseInt(frac[2], 10);
      numeric = den === 0 ? 0 : parseInt(frac[1], 10) / den;
    } else {
      const n = parseFloat(s);
      numeric = isNaN(n) ? 0 : n;
    }
  }

  const unit = explicitUnit || getUnitSystem();
  if (unit === "metric_mm") return numeric / MM_PER_INCH;
  if (unit === "metric_cm") return numeric / CM_PER_INCH;
  return numeric;
}

function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b !== 0) { const t = b; b = a % b; a = t; }
  return a || 1;
}

function formatFraction(val, denomOverride) {
  if (val === null || val === undefined || isNaN(val)) return isMetric() ? "0 mm" : '0"';
  const u = getUnitSystem();
  if (u === "metric_mm") {
    const mm = val * MM_PER_INCH;
    const fine = Math.abs(mm) < 25 && Math.abs(mm - Math.round(mm)) > 0.05;
    return `${fine ? mm.toFixed(1) : Math.round(mm)} mm`;
  }
  if (u === "metric_cm") {
    const cm = val * CM_PER_INCH;
    const fine = Math.abs(cm) < 3;
    return `${fine ? cm.toFixed(2) : cm.toFixed(1)} cm`;
  }
  const denom = getImperialDenom(denomOverride);
  const neg = val < -0.0001;
  const absVal = Math.abs(val);
  const totalTicks = Math.round(absVal * denom);
  const whole = Math.floor(totalTicks / denom);
  let rem = totalTicks % denom;
  if (rem === 0) return (neg ? "-" : "") + whole + '"';
  const d = gcd(rem, denom);
  rem /= d;
  const reducedDen = denom / d;
  if (whole === 0) return (neg ? "-" : "") + `${rem}/${reducedDen}"`;
  return (neg ? "-" : "") + `${whole} ${rem}/${reducedDen}"`;
}

function formatFractionPlain(val, denomOverride) {
  if (val === null || val === undefined || isNaN(val)) return "0";
  const u = getUnitSystem();
  if (u === "metric_mm") {
    const mm = val * MM_PER_INCH;
    return Math.abs(mm) < 25 && Math.abs(mm - Math.round(mm)) > 0.05 ? mm.toFixed(1) : String(Math.round(mm));
  }
  if (u === "metric_cm") {
    const cm = val * CM_PER_INCH;
    return Math.abs(cm) < 3 ? cm.toFixed(2) : cm.toFixed(1);
  }
  return formatFraction(val, denomOverride).replace(/"/g, "");
}

function formatLinearLength(inchesVal) {
  if (isMetric()) return `${((inchesVal * MM_PER_INCH) / 1000).toFixed(2)} m`;
  return `${(inchesVal / 12).toFixed(1)} ft`;
}

function snapVal(val, denomOverride) {
  if (isMetric()) {
    const mm = Math.round((val * MM_PER_INCH) * 2) / 2;
    return mm / MM_PER_INCH;
  }
  const denom = getImperialDenom(denomOverride);
  return Math.round(val * denom) / denom;
}

function validateDimField(el, showAlert = false) {
  if (!el) return true;
  const raw = el.value.trim();
  const allowZero = el.dataset.allowZero === "true";
  if (raw === "") {
    el.classList.remove("input-invalid");
    el.title = "";
    return false;
  }
  const ok = isValidDimensionText(raw, allowZero);
  el.classList.toggle("input-invalid", !ok);
  el.title = ok ? "" : (isMetric() ? "Enter a valid positive number (e.g. 450 or 18.5)" : "Enter a valid number or fraction (e.g. 18 3/16 or 3/4)");
  if (!ok && showAlert) {
    alert(`Invalid measurement "${raw}". ${el.title}.`);
    el.focus();
  }
  return ok;
}

function initDimInputValidation() {
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains("dim-input")) return;
    const cleaned = el.value.replace(/[^0-9.\s/\-cmniCMNI"]/g, "");
    if (cleaned !== el.value) el.value = cleaned;
    if (el.value.trim() === "") el.classList.remove("input-invalid");
    else validateDimField(el, false);
  });
  document.addEventListener("blur", (e) => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains("dim-input")) return;
    if (el.value.trim() !== "") validateDimField(el, false);
  }, true);
}

// =========================================================================
// DIMENSION STEPPER ARROWS (▲ / ▼) & CONFIGURABLE INCREMENT
// =========================================================================
function getDimStepOptionsForUnit() {
  const u = getUnitSystem();
  if (u === "metric_mm") {
    return [
      { val: "1", label: "± 1 mm" },
      { val: "5", label: "± 5 mm" },
      { val: "10", label: "± 10 mm" },
      { val: "25", label: "± 25 mm" }
    ];
  }
  if (u === "metric_cm") {
    return [
      { val: "0.1", label: "± 0.1 cm" },
      { val: "0.5", label: "± 0.5 cm" },
      { val: "1", label: "± 1 cm" },
      { val: "5", label: "± 5 cm" }
    ];
  }
  return [
    { val: "0.0625", label: '± 1/16"' },
    { val: "0.125", label: '± 1/8"' },
    { val: "0.25", label: '± 1/4"' },
    { val: "0.5", label: '± 1/2"' },
    { val: "1", label: '± 1"' }
  ];
}

function getActiveDimStepRawValue() {
  const u = getUnitSystem();
  const s = (window.state && state.settings) || {};
  if (u === "metric_mm") return String(s.dimStepMetricMm || 5);
  if (u === "metric_cm") return String(s.dimStepMetricCm || 0.5);
  return String(s.dimStepImperial || 0.125);
}

function getActiveDimStepInches() {
  const u = getUnitSystem();
  const s = (window.state && state.settings) || {};
  if (u === "metric_mm") return (Number(s.dimStepMetricMm) || 5) / MM_PER_INCH;
  if (u === "metric_cm") return (Number(s.dimStepMetricCm) || 0.5) / CM_PER_INCH;
  return Number(s.dimStepImperial) || 0.125;
}

function syncUnitAndStepControls() {
  const u = getUnitSystem();
  const opts = getDimStepOptionsForUnit();
  const curStep = getActiveDimStepRawValue();
  const optsHtml = opts.map(o => `<option value="${o.val}" ${o.val === curStep ? "selected" : ""}>${o.label}</option>`).join("");

  ["headerUnitSelect", "unitSystemSelect"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = u;
  });
  ["headerStepSelect", "settingsDimStepSelect"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = optsHtml;
      el.value = curStep;
    }
  });
}

function changeDimStepIncrement(valStr) {
  const num = parseFloat(valStr);
  if (isNaN(num) || num <= 0) return;
  const u = getUnitSystem();
  if (u === "metric_mm") state.settings.dimStepMetricMm = num;
  else if (u === "metric_cm") state.settings.dimStepMetricCm = num;
  else state.settings.dimStepImperial = num;
  syncUnitAndStepControls();
  saveState();
}

function stepDimInput(inputEl, dir) {
  if (!inputEl || inputEl.disabled || inputEl.readOnly) return;
  const allowZero = inputEl.dataset.allowZero === "true";
  const stepIn = getActiveDimStepInches();
  const curVal = inputEl.value.trim() === "" ? 0 : parseFraction(inputEl.value);
  let nextVal = curVal + dir * stepIn;
  const minVal = allowZero ? 0 : Math.min(stepIn, 0.03125);
  if (nextVal < minVal) nextVal = minVal;
  nextVal = snapVal(nextVal);
  inputEl.value = formatFractionPlain(nextVal);
  inputEl.dataset.userEdited = "true";
  inputEl.classList.remove("input-invalid");
  inputEl.dispatchEvent(new Event("input", { bubbles: true }));
  inputEl.dispatchEvent(new Event("change", { bubbles: true }));
}

function enhanceDimSteppers(root = document) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll("input.dim-input").forEach(inp => {
    if (inp.closest(".dim-stepper-wrap")) return;
    const wrap = document.createElement("span");
    wrap.className = "dim-stepper-wrap";
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);

    const btns = document.createElement("span");
    btns.className = "dim-stepper-btns";

    const up = document.createElement("button");
    up.type = "button";
    up.className = "dim-step-btn";
    up.tabIndex = -1;
    up.title = "Increase by active step increment";
    up.textContent = "▲";
    up.addEventListener("mousedown", e => e.preventDefault());
    up.addEventListener("click", (e) => { e.preventDefault(); stepDimInput(inp, 1); });

    const dn = document.createElement("button");
    dn.type = "button";
    dn.className = "dim-step-btn";
    dn.tabIndex = -1;
    dn.title = "Decrease by active step increment";
    dn.textContent = "▼";
    dn.addEventListener("mousedown", e => e.preventDefault());
    dn.addEventListener("click", (e) => { e.preventDefault(); stepDimInput(inp, -1); });

    btns.appendChild(up);
    btns.appendChild(dn);
    wrap.appendChild(btns);
  });
}

function initDimSteppersObserver() {
  enhanceDimSteppers(document);
  document.addEventListener("keydown", (e) => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains("dim-input")) return;
    if (e.key === "ArrowUp") { e.preventDefault(); stepDimInput(el, 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); stepDimInput(el, -1); }
  });
  if (typeof MutationObserver !== "undefined" && document.body) {
    const obs = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.addedNodes && m.addedNodes.length) {
          m.addedNodes.forEach(n => {
            if (n.nodeType === 1) {
              if (n.matches && n.matches("input.dim-input")) enhanceDimSteppers(n.parentNode);
              else enhanceDimSteppers(n);
            }
          });
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => { initDimInputValidation(); initDimSteppersObserver(); });
} else {
  initDimInputValidation();
  initDimSteppersObserver();
}

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function getEdgeTrim(edgeType) {
  if (edgeType === "trim") return 0.25;
  if (edgeType === "rough") return 0.5;
  if (edgeType === "live") return 1.0;
  if (edgeType === "live_heavy") return 1.5;
  if (edgeType === "endtrim") return 0.5;
  if (edgeType === "checked") return 1.0;
  if (edgeType === "checked_heavy") return 2.0;
  return 0;
}

function isRoughLikeEdge(edgeType) {
  return edgeType === "rough" || edgeType === "live" || edgeType === "live_heavy";
}

function getEdgeProfileLabel(edgeType) {
  const map = {
    straight: "STRAIGHT",
    jointed: "JOINTED",
    trim: 'TRIM (1/4")',
    rough: 'ROUGH (1/2")',
    live: 'LIVE EDGE (1")',
    live_heavy: 'HEAVY LIVE (1 1/2")',
    endtrim: 'END-TRIM (1/2")',
    checked: 'CHECKED END (1")',
    checked_heavy: 'HEAVY CHECKS (2")'
  };
  return map[edgeType] || "STRAIGHT";
}

function stockTypeLabel(type) {
  const map = { solid: "Solid Wood", sheet: "Sheet Good", laminate: "Laminate", veneer: "Veneer", banding: "Banding Roll" };
  return map[type] || "Stock";
}

function inclusionTierMeta(tier) {
  if (tier === "nocut") return { code: "nocut", short: "Tier 2: OK Inside / No Cut", color: "#d97706", badge: "amber" };
  if (tier === "ok") return { code: "ok", short: "Tier 3: OK & Cut OK", color: "#0d9488", badge: "teal" };
  return { code: "avoid", short: "Tier 1: Avoid Completely", color: "#dc2626", badge: "red" };
}

function bladeSpecialtyLabel(spec) {
  const map = {
    rip: "Solid Wood Rip",
    combo: "General / Combo",
    finish: "Fine Finish / Plywood",
    laminate: "Laminate / Melamine",
    resaw: "Bandsaw Resaw / Curve"
  };
  return map[spec] || "General";
}

// =========================================================================
// 3. GENERIC MULTI-BLADE SHOP PRESETS (BLANK + FULL GENERIC + BASIC)
// =========================================================================
function getDefaultBladesForSaw(sawKey) {
  if (sawKey === "tableSaw") {
    return [
      { id: "ts_rip24", name: "24T Rip Blade", kerf: 0.125, specialty: "rip" },
      { id: "ts_combo40", name: "40T Combination Blade", kerf: 0.125, specialty: "combo" },
      { id: "ts_fin80", name: "80T Fine Finish / Plywood", kerf: 0.09375, specialty: "finish" },
      { id: "ts_lam", name: "80T Laminate / Melamine TCG", kerf: 0.09375, specialty: "laminate" }
    ];
  }
  if (sawKey === "trackSaw") {
    return [
      { id: "tr_fin48", name: "48T Fine Finish / Ply Blade", kerf: 0.09375, specialty: "finish" },
      { id: "tr_rip28", name: "28T Solid Rip Blade", kerf: 0.09375, specialty: "rip" }
    ];
  }
  if (sawKey === "miterSaw") {
    return [
      { id: "ms_fin80", name: "80T Fine Crosscut Blade", kerf: 0.125, specialty: "finish" },
      { id: "ms_gen40", name: "40T General Crosscut Blade", kerf: 0.125, specialty: "combo" }
    ];
  }
  if (sawKey === "bandSaw") {
    return [
      { id: "bs_resaw3", name: "3 TPI Resaw Blade", kerf: 0.03125, specialty: "resaw" },
      { id: "bs_fin6", name: "6 TPI General / Trim Blade", kerf: 0.03125, specialty: "combo" }
    ];
  }
  return [];
}

function getBlankShopPreset() {
  return {
    tableSaw: { enabled: false, name: '10" Table Saw', maxRip: 24, maxDepth: 3.125, kerf: 0.125, minSafeRip: 0.5, maxSafeBoardLen: 60, blades: getDefaultBladesForSaw("tableSaw") },
    trackSaw: { enabled: false, name: "Plunge Track Saw", maxLength: 110, maxDepth: 2.375, kerf: 0.09375, railWidth: 7.25, blades: getDefaultBladesForSaw("trackSaw") },
    miterSaw: { enabled: false, name: '10" Sliding Miter Saw', maxWidth: 12, maxDepth: 3.5, kerf: 0.125, blades: getDefaultBladesForSaw("miterSaw") },
    bandSaw: { enabled: false, name: '10" Bandsaw', maxThroat: 9.625, maxDepth: 5.0, kerf: 0.03125, blades: getDefaultBladesForSaw("bandSaw") },
    planer: { enabled: false, name: '12-1/2" Thickness Planer', maxWidth: 12.5, minThick: 0.125, maxThick: 6.0, minLength: 15, maxPass: 0.09375, snipeMargin: 3, millWholeBoardFirst: true },
    jointer: { enabled: false, name: '4" Jointer', maxWidth: 4.0, maxPass: 0.125, minLength: 12, maxSafeLength: 60, edgeAllowance: 0.125, defaultGlueEdgeRule: "auto" },
    handTools: { enabled: false, pullSawName: "Flush-Cut Pull Saw", pullSawKerf: 0.03125, finishSawName: "Finish Saw", routerFlushTrim: false, flushTrimBit: '1/4" Flush-Trim Bit' },
    optional: {
      router: {
        enabled: false,
        name: "Router / Router Table",
        colletSize: '1/4" & 1/2"',
        bits: [
          { id: "rb_ft25", name: '1/4" Flush-Trim Bit', diameter: 0.25, profile: "Flush-Trim" },
          { id: "rb_ft50", name: '1/2" Spiral Flush-Trim Bit', diameter: 0.5, profile: "Flush-Trim" },
          { id: "rb_ro25", name: '1/4" Roundover Bit', diameter: 0.25, profile: "Edge Profile" },
          { id: "rb_st75", name: '3/4" Straight / Dado Bit', diameter: 0.75, profile: "Dado / Groove" },
          { id: "rb_ch45", name: '45° Chamfer Bit', diameter: 0.5, profile: "Chamfer" }
        ]
      },
      crosscutSled: { enabled: false, name: "Table Saw Crosscut Sled", maxWidth: 20, maxDepth: 3.0 },
      circularSaw: { enabled: false, name: "Handheld Circular Saw + Guide", maxLength: 96, maxDepth: 2.25, kerf: 0.09375 },
      panelSaw: { enabled: false, name: "Vertical Panel Saw", maxWidth: 60, maxLength: 120, maxDepth: 1.75, kerf: 0.125 },
      radialArmSaw: { enabled: false, name: "Radial Arm Saw", maxWidth: 16, maxDepth: 3.0, kerf: 0.125 },
      drumSander: { enabled: false, name: "Drum / Wide-Belt Sander", maxWidth: 18, minThick: 0.0625 },
      routerSled: { enabled: false, name: "Router Flattening Sled", maxWidth: 36, maxLength: 84 },
      customTool: { enabled: false, name: "Custom Saw / Machine", cutType: "both", maxWidth: 24, maxLength: 96, maxDepth: 3.5, kerf: 0.125 }
    }
  };
}

function getFullGenericShopPreset() {
  const s = getBlankShopPreset();
  s.tableSaw.enabled = true;
  s.trackSaw.enabled = true;
  s.miterSaw.enabled = true;
  s.bandSaw.enabled = true;
  s.planer.enabled = true;
  s.jointer.enabled = true;
  return s;
}

function getBasicGenericShopPreset() {
  const s = getBlankShopPreset();
  s.tableSaw.enabled = true;
  s.miterSaw.enabled = true;
  s.optional.circularSaw.enabled = true;
  return s;
}

// =========================================================================
// 4. SAMPLE DATA (USED ONLY INSIDE ISOLATED TUTORIAL / TEST MODE SANDBOX)
// =========================================================================
function getSampleLocations() {
  return [
    { id: "loc_hrA", name: "Hardwood Rack A", notes: "East Wall — 4/4 & 8/4 Lumber" },
    { id: "loc_thin", name: "Thin-Stock Shelf", notes: "Above Bench — 1/2\" Stock" },
    { id: "loc_cart", name: "Sheet Cart", notes: "Rolling Plywood & Panel Cart" },
    { id: "loc_drw2", name: "Drawer 2", notes: "Edge Banding & Trim Supplies" },
    { id: "loc_off", name: "Offcut Bin", notes: "Keeper Offcuts & Salvage" }
  ];
}

function getSampleInventory() {
  // NOTE: Intentionally omits High-Pressure Laminate (HPL) so the Wall Shelf
  // demonstrates the Stock Shortage & Shopping List -> "Bought It" workflow!
  return [
    {
      uid: "st_ch01", stockId: "CH-01", grainStyle: "straight", grainAngle: 0, stockType: "solid", species: "Cherry", grade: "Select",
      thickness: 0.5, width: 5.5, length: 48, qty: 1, surfacing: "S4S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Thin-Stock Shelf", cost: 22, notes: "1/2\" thin stock for box sides — bark pocket near end (Tier 1 Avoid)",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: [{ id: uid("ka"), label: "Bark Pocket", tier: "avoid", x: 40, y: 1.5, w: 3.5, h: 1.75 }]
    },
    {
      uid: "st_ch02", stockId: "CH-02", stockType: "solid", species: "Cherry", grade: "Select",
      thickness: 0.5, width: 5.5, length: 48, qty: 1, surfacing: "S4S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Thin-Stock Shelf", cost: 22, notes: "1/2\" thin stock — small epoxy knot (Tier 2: OK inside, no cut)",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: [{ id: uid("ka"), label: "Epoxy Knot", tier: "nocut", x: 18, y: 2.0, w: 1.5, h: 1.0 }]
    },
    {
      uid: "st_bw01", stockId: "BW-01", grainStyle: "cathedral", grainAngle: 0, stockType: "solid", species: "Black Walnut", grade: "Rustic",
      thickness: 1.0, width: 6.5, length: 64, qty: 1, surfacing: "S3S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Hardwood Rack A", cost: 44, notes: "4/4 S3S walnut — bark inclusion near end (Tier 1 Avoid)",
      edges: { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" },
      keepAways: [{ id: uid("ka"), label: "Bark Pocket", tier: "avoid", x: 54, y: 1.25, w: 4, h: 2 }]
    },
    {
      uid: "st_bw02", stockId: "BW-02", grainStyle: "cathedral", grainAngle: 5, stockType: "solid", species: "Black Walnut", grade: "Rustic",
      thickness: 1.0, width: 6.25, length: 64, qty: 1, surfacing: "S3S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Hardwood Rack A", cost: 42, notes: "4/4 S3S walnut — sapwood streak (Tier 3: OK & Cut OK)",
      edges: { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" },
      keepAways: [{ id: uid("ka"), label: "Sapwood Streak", tier: "ok", x: 14, y: 0.75, w: 10, h: 1.25 }]
    },
    {
      uid: "st_bw03", stockId: "BW-03", stockType: "solid", species: "Black Walnut", grade: "Rustic",
      thickness: 1.0, width: 6.25, length: 64, qty: 1, surfacing: "S3S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Hardwood Rack A", cost: 42, notes: "4/4 S3S walnut — clean board for cabinet top & fronts",
      edges: { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" },
      keepAways: []
    },
    {
      uid: "st_bw04", stockId: "BW-04", stockType: "solid", species: "Black Walnut", grade: "Rustic",
      thickness: 1.0, width: 6.0, length: 64, qty: 1, surfacing: "S3S",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Hardwood Rack A", cost: 40, notes: "4/4 S3S walnut — clean board for shelf trim & staves",
      edges: { bottom: "straight", top: "rough", left: "endtrim", right: "endtrim" },
      keepAways: []
    },
    {
      uid: "st_ply01", stockId: "PLY-01", stockType: "sheet", species: "Cabinet Sanded Ply (BCD)", grade: "BCD",
      thickness: 0.75, width: 48, length: 96, qty: 2, surfacing: "Sheet",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Sheet Cart", cost: 68, notes: "4x8 3/4\" cabinet plywood sheets",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: []
    },
    {
      uid: "st_bb01", stockId: "BB-01", stockType: "sheet", species: "Baltic Birch Plywood", grade: "BB/BB",
      thickness: 0.5, width: 60, length: 60, qty: 1, surfacing: "Sheet",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Sheet Cart", cost: 58, notes: "5x5 1/2\" Baltic Birch for drawer boxes",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: []
    },
    {
      uid: "st_bp01", stockId: "BP-01", stockType: "sheet", species: "Birch Veneer Ply", grade: "A-1",
      thickness: 0.25, width: 48, length: 96, qty: 1, surfacing: "Sheet",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Sheet Cart", cost: 42, notes: "4x8 1/4\" birch ply for box & drawer bottoms",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: []
    },
    {
      uid: "st_bnd01", stockId: "BND-01", stockType: "banding", species: "Black Walnut Banding", grade: 'Pre-Glued 3/4"',
      thickness: 0.03125, width: 0.75, length: 600, qty: 1, surfacing: "Roll",
      grainLock: true, status: "Available", reservedForProjectId: null,
      location: "Drawer 2", cost: 22, notes: "50 ft roll iron-on walnut edge banding",
      edges: { bottom: "straight", top: "straight", left: "straight", right: "straight" },
      keepAways: []
    }
  ];
}

function createEmptyProject(name) {
  const defW = (window.state && state.settings && state.settings.defaultKeeperMinW) || 6;
  const defL = (window.state && state.settings && state.settings.defaultKeeperMinL) || 12;
  return {
    id: uid("proj"),
    name: name || "My First Project",
    status: "Planning",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    completedAt: null,
    sourcingMode: "all",
    selectedStockUids: [],
    useOffcutsFirst: true,
    trackRoughMargin: false,
    millingOversizeEnabled: false,
    keeperMinW: defW,
    keeperMinL: defL,
    parts: [],
    layout: null,
    excludedStockUids: [],
    remnantOverrides: {},
    offcutEdits: {},
    sawOverrides: {},
    bladeOverrides: {},
    completedSteps: {},
    remakeLog: [],
    workflow: {
      layoutGenerated: false,
      layoutAccepted: false,
      cutListFinalized: false
    },
    production: {
      active: false,
      paused: false,
      snapshotLocked: false,
      currentIndex: 0,
      steps: [],
      deferredSteps: [],
      deferredItems: [],
      salvagedBoards: []
    }
  };
}

function defaultPartExtras() {
  return {
    gluedPanel: false,
    panelOptions: { widthMode: "max", jointerRule: "auto", roughLenExtra: 2, trimWidthExtra: 0.5 },
    edgeTrim: { enabled: false, edges: { front: false, back: false, left: false, right: false }, type: "solid", materialKey: "", sequence: "before_laminate", thickness: 0.5, proudThick: 0.0625, extraLen: 0.5, deductCore: true },
    surface: { enabled: false, faces: "top", materialKey: "", overhangPerSide: 0.5 }
  };
}

function buildTutorialSandboxProjects() {
  // 1. Wall Shelf w/ Solid Trim (Starts at Step 1: Project Planner — intentional Laminate shortage!)
  const shelf = createEmptyProject("1. Wall Shelf w/ Solid Trim (Shortage Demo)");
  shelf.id = "tut_shelf";
  shelf.parts = [
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "S1", description: "Wall Shelf (Walnut Front + Laminate Top)",
      materialMode: "inventory", materialKey: "Cabinet Sanded Ply (BCD)|BCD", plannedStockType: "sheet",
      thickness: 0.75, length: 36, width: 10, qty: 1, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "1/2\" solid walnut front trim deducted from core; laminate top intentionally missing to demo Shopping List",
      edgeTrim: { enabled: true, edges: { front: true, back: false, left: false, right: false }, type: "solid", materialKey: "Black Walnut|Rustic", sequence: "before_laminate", thickness: 0.5, proudThick: 0.0625, extraLen: 0.5, deductCore: true },
      surface: { enabled: true, faces: "top", materialKey: "High-Pressure Laminate (HPL)|Matte Charcoal", overhangPerSide: 0.5 }
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "B1", description: "Hidden Wall Cleat",
      materialMode: "inventory", materialKey: "Cabinet Sanded Ply (BCD)|BCD", plannedStockType: "sheet",
      thickness: 0.75, length: 34, width: 3.5, qty: 1, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "French cleat mount behind shelf"
    }
  ];

  // 2. Simple Hardwood Box (Starts at Step 2: Cut Layout — 1/2" S4S Cherry, zero planing waste!)
  const box = createEmptyProject("2. Simple Hardwood Box (Cut Layout Demo)");
  box.id = "tut_box";
  box.parts = [
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "FB1", description: "Box Front & Back Sides",
      materialMode: "inventory", materialKey: "Cherry|Select", plannedStockType: "solid",
      thickness: 0.5, length: 12, width: 4, qty: 2, pinBoard: "", grainGroup: "G1", grainMatchDir: "end",
      notes: "Continuous grain wrap around corners using 1/2\" S4S Cherry thin stock"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "LR1", description: "Box Left & Right Ends",
      materialMode: "inventory", materialKey: "Cherry|Select", plannedStockType: "solid",
      thickness: 0.5, length: 8, width: 4, qty: 2, pinBoard: "", grainGroup: "G1", grainMatchDir: "end",
      notes: "Matched end-to-end with FB1"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "BT1", description: "Floating Box Bottom",
      materialMode: "inventory", materialKey: "Birch Veneer Ply|A-1", plannedStockType: "sheet",
      thickness: 0.25, length: 11.5, width: 7.5, qty: 1, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "1/4\" birch ply floating in dado groove"
    }
  ];

  // 3. 2-Drawer Base Cabinet (Starts at Step 4: Production Mode — paused mid-build w/ Piece-in-Hand live!)
  const cab = createEmptyProject("3. 2-Drawer Base Cabinet (Production Demo)");
  cab.id = "tut_cabinet";
  cab.parts = [
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "CT1", description: "Glued Walnut Cabinet Top",
      materialMode: "inventory", materialKey: "Black Walnut|Rustic", plannedStockType: "solid",
      thickness: 0.75, length: 30, width: 20, qty: 1, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Plane 4/4 walnut to 3/4\", glue up & track-saw trim to 30\" × 20\"",
      gluedPanel: true,
      panelOptions: { widthMode: "max", jointerRule: "auto", roughLenExtra: 2, trimWidthExtra: 0.5 }
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "CS1", description: "Cabinet Side Panels (L & R)",
      materialMode: "inventory", materialKey: "Cabinet Sanded Ply (BCD)|BCD", plannedStockType: "sheet",
      thickness: 0.75, length: 30, width: 19, qty: 2, pinBoard: "", grainGroup: "G1", grainMatchDir: "side",
      notes: "Grain-matched carcass sides with iron-on walnut front banding",
      edgeTrim: { enabled: true, edges: { front: true, back: false, left: false, right: false }, type: "banding", materialKey: 'Black Walnut Banding|Pre-Glued 3/4"', sequence: "after_crosscut", thickness: 0.03125, proudThick: 0, extraLen: 1, deductCore: false }
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "CB1", description: "Cabinet Bottom Deck",
      materialMode: "inventory", materialKey: "Cabinet Sanded Ply (BCD)|BCD", plannedStockType: "sheet",
      thickness: 0.75, length: 28.5, width: 19, qty: 1, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "28 1/2\" interior carcass width (30\" total minus two 3/4\" sides)",
      edgeTrim: { enabled: true, edges: { front: true, back: false, left: false, right: false }, type: "banding", materialKey: 'Black Walnut Banding|Pre-Glued 3/4"', sequence: "after_crosscut", thickness: 0.03125, proudThick: 0, extraLen: 1, deductCore: false }
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "ST1", description: "Top Mounting Stretchers",
      materialMode: "inventory", materialKey: "Cabinet Sanded Ply (BCD)|BCD", plannedStockType: "sheet",
      thickness: 0.75, length: 28.5, width: 4, qty: 2, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Front & rear top stretchers for attaching walnut top"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "DS1", description: "Drawer Box Sides (2 Drawers)",
      materialMode: "inventory", materialKey: "Baltic Birch Plywood|BB/BB", plannedStockType: "sheet",
      thickness: 0.5, length: 17, width: 6, qty: 4, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Sized for 18\" side-mount drawer slides (17\" box depth)"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "DFB1", description: "Drawer Box Fronts & Backs (2 Drawers)",
      materialMode: "inventory", materialKey: "Baltic Birch Plywood|BB/BB", plannedStockType: "sheet",
      thickness: 0.5, length: 26.5, width: 6, qty: 4, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Deducts 1\" total width for 1/2\" side-mount slides + 1\" for 1/2\" drawer sides"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "DB1", description: "Drawer Bottoms (2 Drawers)",
      materialMode: "inventory", materialKey: "Birch Veneer Ply|A-1", plannedStockType: "sheet",
      thickness: 0.25, length: 27, width: 16.5, qty: 2, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "1/4\" birch ply captured in 1/4\" drawer dado grooves"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "DF1", description: "Drawer Fronts (Upper & Lower)",
      materialMode: "inventory", materialKey: "Black Walnut|Rustic", plannedStockType: "solid",
      thickness: 0.75, length: 28.25, width: 5, qty: 2, pinBoard: "", grainGroup: "G2", grainMatchDir: "side",
      notes: "Grain-matched solid walnut drawer fronts with 1/8\" reveal"
    }
  ];

  // 4. Hardwood Cutting Board (Pre-Archived Completed Build for Projects Archive)
  const board = createEmptyProject("4. Hardwood Cutting Board (Completed)");
  board.id = "tut_board";
  board.status = "Completed";
  board.completedAt = Date.now() - 3 * 24 * 60 * 60 * 1000;
  board.parts = [
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "M1", description: "Hard Maple Strips",
      materialMode: "planned", materialKey: "Hard Maple|FAS", plannedStockType: "solid",
      thickness: 1.5, length: 18, width: 2, qty: 4, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Edge-grain maple strips"
    },
    {
      ...defaultPartExtras(),
      uid: uid("pt"), designator: "W1", description: "Black Walnut Accent Strips",
      materialMode: "planned", materialKey: "Black Walnut|FAS", plannedStockType: "solid",
      thickness: 1.5, length: 18, width: 1.5, qty: 3, pinBoard: "", grainGroup: "", grainMatchDir: "end",
      notes: "Alternating walnut accents"
    }
  ];
  board.layout = {
    boards: [], unplaced: [], warnings: [], panelGlueUps: [], compositeSteps: [],
    millingSteps: [], cuts: [], pullList: [], shoppingList: [], bandingUsage: [],
    costSummary: { bySpecies: {}, totalCost: 48, totalBF: 4.5, sheetCount: 0, bandingIn: 0, bandingFt: 0 }
  };

  return [shelf, box, cab, board];
}

// =========================================================================
// 5. GLOBAL STATE (STARTS COMPLETELY EMPTY ON FIRST LAUNCH)
// =========================================================================
function detectPreferredTheme() {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
  } catch (e) {}
  return "light";
}

function buildDefaultState() {
  const blankProj = createEmptyProject("My First Project");
  return {
    schemaVersion: 2.2,
    lastModified: Date.now(),
    settings: {
      unitSystem: "imperial_16",
      precision: 16,
      dimStepImperial: 0.125,
      dimStepMetricMm: 5,
      dimStepMetricCm: 0.5,
      theme: detectPreferredTheme(),
      tabletMode: false,
      woodTextures: true,
      defaultKeeperMinW: 6,
      defaultKeeperMinL: 12,
      googleClientId: DEFAULT_GOOGLE_CLIENT_ID
    },
    customMaterials: [],
    locations: [],
    shop: getBlankShopPreset(),
    inventory: [],
    projects: [blankProj],
    activeProjectId: blankProj.id
  };
}

window.state = buildDefaultState();

function ensureProjectShape(proj) {
  if (!proj.workflow) {
    proj.workflow = {
      layoutGenerated: !!(proj.layout && proj.layout.boards && proj.layout.boards.length),
      layoutAccepted: !!(proj.production && proj.production.snapshotLocked),
      cutListFinalized: !!(proj.production && proj.production.snapshotLocked)
    };
  }
  if (!proj.production) {
    proj.production = { active: false, paused: false, snapshotLocked: false, currentIndex: 0, steps: [], deferredSteps: [], deferredItems: [], salvagedBoards: [] };
  }
  if (!proj.completedSteps) proj.completedSteps = {};
  if (!proj.sawOverrides) proj.sawOverrides = {};
  if (!proj.bladeOverrides) proj.bladeOverrides = {};
  if (!proj.remakeLog) proj.remakeLog = [];
  if (!Array.isArray(proj.excludedStockUids)) proj.excludedStockUids = [];
  if (!proj.remnantOverrides) proj.remnantOverrides = {};
  if (!proj.offcutEdits) proj.offcutEdits = {};
  return proj;
}

function getActiveProject() {
  if (!state.projects || !state.projects.length) {
    const p = createEmptyProject("My First Project");
    state.projects = [p];
    state.activeProjectId = p.id;
  }
  let proj = state.projects.find(p => p.id === state.activeProjectId);
  if (!proj) {
    proj = state.projects[0];
    state.activeProjectId = proj.id;
  }
  return ensureProjectShape(proj);
}

function ensureShopBlades(shopObj) {
  const def = getBlankShopPreset();
  ["tableSaw", "trackSaw", "miterSaw", "bandSaw"].forEach(k => {
    shopObj[k] = { ...def[k], ...(shopObj[k] || {}) };
    if (!Array.isArray(shopObj[k].blades) || !shopObj[k].blades.length) {
      shopObj[k].blades = getDefaultBladesForSaw(k);
    }
  });
  shopObj.planer = { ...def.planer, ...(shopObj.planer || {}) };
  shopObj.jointer = { ...def.jointer, ...(shopObj.jointer || {}) };
  shopObj.handTools = { ...def.handTools, ...(shopObj.handTools || {}) };
  shopObj.optional = { ...def.optional, ...(shopObj.optional || {}) };
  shopObj.optional.router = { ...def.optional.router, ...(shopObj.optional.router || {}) };
  if (!Array.isArray(shopObj.optional.router.bits) || !shopObj.optional.router.bits.length) {
    shopObj.optional.router.bits = JSON.parse(JSON.stringify(def.optional.router.bits));
  }
  return shopObj;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.shop && Array.isArray(parsed.inventory) && parsed.projects && parsed.projects.length) {
        const def = buildDefaultState();
        parsed.shop = ensureShopBlades(parsed.shop);
        parsed.settings = { ...def.settings, ...(parsed.settings || {}) };
        parsed.customMaterials = Array.isArray(parsed.customMaterials) ? parsed.customMaterials : [];
        parsed.locations = Array.isArray(parsed.locations) ? parsed.locations : [];
        // Auto-sync any stock locations referenced on existing inventory items
        (parsed.inventory || []).forEach(b => {
          const loc = (b.location || "").trim();
          if (loc && !parsed.locations.some(l => l.name.toLowerCase() === loc.toLowerCase())) {
            parsed.locations.push({ id: uid("loc"), name: loc, notes: "" });
          }
        });
        parsed.projects = parsed.projects.map(ensureProjectShape);
        state = { ...def, ...parsed };
      }
    }
  } catch (e) {
    console.error("Failed to load CutFlow state:", e);
  }
  applyThemeAndModes();
  initLocalFileHandle();
}

let driveSyncTimer = null;

function saveState(skipDriveSync = false) {
  if (window.isTestMode) return;
  state.lastModified = Date.now();
  const proj = getActiveProject();
  if (proj) proj.updatedAt = state.lastModified;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to save state:", e);
  }

  if (!skipDriveSync && localFileHandle && localFilePermissionGranted) {
    clearTimeout(localFileSaveTimer);
    localFileSaveTimer = setTimeout(() => writeStateToLocalFile(), 650);
  }

  if (!skipDriveSync && googleAccessToken) {
    if (Date.now() >= googleTokenExpiresAt - 30000) {
      setSyncStatus("error", "Session Expired — Reconnect");
      return;
    }
    clearTimeout(driveSyncTimer);
    setSyncStatus("syncing", "Syncing to Drive...");
    driveSyncTimer = setTimeout(() => syncToGoogleDrive(), 1100);
  }
}

// =========================================================================
// 6. SETTINGS MODAL & DISPLAY CONTROLS
// =========================================================================
function updateDriveUI() {
  const isFileProto = window.location.protocol === "file:";
  const connected = !!(googleAccessToken && Date.now() < googleTokenExpiresAt - 15000);
  const notice = document.getElementById("driveFileProtoNotice");
  const signInBtn = document.getElementById("driveSignInBtn");
  const syncBtn = document.getElementById("driveSyncNowBtn");
  const signOutBtn = document.getElementById("driveSignOutBtn");
  const adv = document.getElementById("driveAdvancedDetails");

  if (notice) notice.style.display = isFileProto ? "block" : "none";
  if (signInBtn) {
    signInBtn.style.display = connected ? "none" : "inline-flex";
    signInBtn.disabled = isFileProto;
  }
  if (syncBtn) syncBtn.style.display = connected ? "inline-flex" : "none";
  if (signOutBtn) signOutBtn.style.display = connected ? "inline-flex" : "none";
  if (adv && DEFAULT_GOOGLE_CLIENT_ID) adv.open = false;
}

function openSettingsModal() {
  syncUnitAndStepControls();
  document.getElementById("settingsDarkModeCb").checked = (state.settings.theme === "dark");
  document.getElementById("settingsTabletModeCb").checked = !!state.settings.tabletMode;
  document.getElementById("settingsWoodTexturesCb").checked = state.settings.woodTextures !== false;
  document.getElementById("settingsDefaultMinW").value = formatFractionPlain(state.settings.defaultKeeperMinW || 6);
  document.getElementById("settingsDefaultMinL").value = formatFractionPlain(state.settings.defaultKeeperMinL || 12);
  const cidEl = document.getElementById("googleClientIdInput");
  if (cidEl) cidEl.value = state.settings.googleClientId || DEFAULT_GOOGLE_CLIENT_ID || "";
  updateLocalFileUI();
  updateDriveUI();
  document.getElementById("settingsModal").classList.add("open");
}

function closeSettingsModal() {
  document.getElementById("settingsModal").classList.remove("open");
}

function changeUnitSystem(newSystem) {
  state.settings.unitSystem = newSystem || "imperial_16";
  state.settings.precision = newSystem === "imperial_32" ? 32 : 16;
  const hint = document.getElementById("partUnitsHint");
  if (hint) {
    hint.innerHTML = isMetric()
      ? `Metric mode active (<strong>${newSystem === "metric_mm" ? "mm" : "cm"}</strong>). Enter numeric measurements (e.g. <code>${newSystem === "metric_mm" ? "1200" : "120"}</code>). Change units in <strong>⚙ Settings</strong>.`
      : `Imperial mode active (<strong>1/${state.settings.precision}"</strong>). Enter fractions (<code>18 3/16</code>, <code>3/4</code>) or decimals. Change units in <strong>⚙ Settings</strong>.`;
  }
  syncUnitAndStepControls();
  saveState();
  if (typeof renderAll === "function") renderAll();
}

function applyThemeAndModes() {
  const theme = (state.settings && state.settings.theme) || "light";
  document.documentElement.setAttribute("data-theme", theme);
  document.body.classList.toggle("tablet-mode", !!(state.settings && state.settings.tabletMode));
  syncUnitAndStepControls();
  updateTestModeUI();
}

function toggleDarkMode(forceVal) {
  if (typeof forceVal === "boolean") state.settings.theme = forceVal ? "dark" : "light";
  else state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
  applyThemeAndModes();
  saveState();
  if (typeof renderDiagrams === "function" && document.getElementById("tab-diagrams")?.classList.contains("active")) renderDiagrams();
  if (typeof renderProductionTab === "function" && document.getElementById("tab-production")?.classList.contains("active")) renderProductionTab();
}

function toggleTabletMode(forceVal) {
  if (typeof forceVal === "boolean") state.settings.tabletMode = forceVal;
  else state.settings.tabletMode = !state.settings.tabletMode;
  applyThemeAndModes();
  saveState();
}

function toggleWoodTextures(on) {
  state.settings.woodTextures = !!on;
  saveState();
  if (typeof renderAll === "function") renderAll();
}

function updateDefaultKeeperSettings() {
  const wEl = document.getElementById("settingsDefaultMinW");
  const lEl = document.getElementById("settingsDefaultMinL");
  if (!validateDimField(wEl, true) || !validateDimField(lEl, true)) return;
  state.settings.defaultKeeperMinW = parseFraction(wEl.value) || 6;
  state.settings.defaultKeeperMinL = parseFraction(lEl.value) || 12;
  saveState();
}

function resetAllLocalData() {
  if (!confirm("Reset ALL local CutFlow data (all projects, Stock Manager items, and My Shop settings)? This cannot be undone unless you saved a backup.")) return;
  if (window.isTestMode) exitTestMode();
  localStorage.removeItem(STORAGE_KEY);
  state = buildDefaultState();
  applyThemeAndModes();
  saveState(true);
  closeSettingsModal();
  if (typeof renderAll === "function") renderAll();
}

// =========================================================================
// 7. ISOLATED TUTORIAL / TEST MODE SANDBOX (GENERIC TOOLS & BLADES)
// =========================================================================
function setupStaggeredTutorialSandbox() {
  const projs = buildTutorialSandboxProjects();
  state = {
    schemaVersion: 2.2,
    lastModified: Date.now(),
    settings: realStateBackup ? { ...realStateBackup.settings } : buildDefaultState().settings,
    customMaterials: [],
    locations: getSampleLocations(),
    shop: getFullGenericShopPreset(),
    inventory: getSampleInventory(),
    projects: projs,
    activeProjectId: "tut_cabinet"
  };

  // Pre-build staggered workflow states so each tutorial project showcases a different stage!
  if (typeof runOptimizer === "function") {
    // 1. 2-Drawer Base Cabinet -> Optimize, Accept Layout, Push to Production, & pre-advance 3 steps
    state.activeProjectId = "tut_cabinet";
    runOptimizer(false, true);
    const cab = getActiveProject();
    if (cab && cab.layout && cab.layout.boards.length) {
      cab.workflow.layoutGenerated = true;
      cab.workflow.layoutAccepted = true;
      cab.workflow.cutListFinalized = true;
      if (typeof buildProductionQueue === "function") {
        const built = buildProductionQueue(cab);
        cab.production.steps = built.steps;
        cab.production.deferredSteps = built.deferredSteps;
        cab.production.deferredItems = (cab.layout.unplaced || []).map(u => ({ ...u }));
        cab.production.snapshotLocked = true;
        cab.production.active = false;
        cab.production.paused = true;
        cab.status = "In Progress";

        // Mark Pull-from-Rack + first 2 cut steps complete so Piece-in-Hand & Workbench Tray are immediately populated!
        let markedCuts = 0;
        let nextIdx = 0;
        for (let i = 0; i < cab.production.steps.length; i++) {
          const st = cab.production.steps[i];
          if (st.kind === "pull") {
            cab.completedSteps[st.id] = true;
            (st.pullItems || []).forEach(pi => { cab.completedSteps[pi.id] = true; });
            nextIdx = i + 1;
          } else if (st.kind === "cut" && markedCuts < 2) {
            cab.completedSteps[st.id] = true;
            markedCuts++;
            nextIdx = i + 1;
          } else if (markedCuts >= 2) {
            nextIdx = i;
            break;
          }
        }
        cab.production.currentIndex = Math.min(nextIdx, Math.max(0, cab.production.steps.length - 1));
      }
    }

    // 2. Simple Hardwood Box -> Optimize so Step 2 (Cut Layout) is unlocked & ready to inspect/accept
    state.activeProjectId = "tut_box";
    runOptimizer(false, true);

    // 3. Wall Shelf w/ Solid Trim -> Optimize so Step 1 (Project Planner) displays the intentional Laminate shortage!
    state.activeProjectId = "tut_shelf";
    runOptimizer(false, true);
  }
}

function enterTestMode(launchTour = false) {
  if (!window.isTestMode) {
    realStateBackup = JSON.parse(JSON.stringify(state));
    window.isTestMode = true;
  }
  setupStaggeredTutorialSandbox();
  updateTestModeUI();
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-project");
  if (typeof renderAll === "function") renderAll();
  if (launchTour && typeof startGuidedTour === "function") {
    setTimeout(() => startGuidedTour("full_tutorial"), 120);
  }
}

function resetTestModeSandbox() {
  if (!window.isTestMode) return;
  if (typeof endGuidedTour === "function") endGuidedTour();
  if (typeof releaseWakeLock === "function") releaseWakeLock();
  setupStaggeredTutorialSandbox();
  updateTestModeUI();
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-project");
  if (typeof renderAll === "function") renderAll();
}

function exitTestMode() {
  if (!window.isTestMode) return;
  if (typeof endGuidedTour === "function") endGuidedTour();
  if (typeof releaseWakeLock === "function") releaseWakeLock();

  if (realStateBackup) {
    const keepSettings = {
      ...realStateBackup.settings,
      theme: state.settings.theme,
      tabletMode: state.settings.tabletMode
    };
    state = realStateBackup;
    state.settings = keepSettings;
    realStateBackup = null;
  }
  window.isTestMode = false;
  updateTestModeUI();
  applyThemeAndModes();
  if (typeof clearUndoHistory === "function") clearUndoHistory();
  if (typeof switchWorkflowStep === "function") switchWorkflowStep("tab-project");
  if (typeof renderAll === "function") renderAll();
}

function toggleTestMode() {
  if (window.isTestMode) exitTestMode();
  else enterTestMode(false);
}

function updateTestModeUI() {
  const banner = document.getElementById("testModeBanner");
  const btn = document.getElementById("testModeBtn");
  if (banner) banner.style.display = window.isTestMode ? "flex" : "none";
  if (btn) {
    btn.textContent = window.isTestMode ? "Exit Test Mode" : "Tutorial Mode";
    btn.classList.toggle("btn-warn", !!window.isTestMode);
    btn.classList.toggle("btn-dark", !window.isTestMode);
  }
}

// =========================================================================
// 8. BACKUP / RESTORE / EXPORT & SHARE PROJECT (BUNDLES CUSTOM MATERIALS)
// =========================================================================
function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportFullDB() {
  downloadJSON(state, `cutflow-db-${new Date().toISOString().slice(0, 10)}.json`);
}

function importFullDB(evt) {
  const file = evt.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.shop || !Array.isArray(parsed.inventory)) throw new Error("Missing shop or inventory fields.");
      if (window.isTestMode) exitTestMode();
      parsed.shop = ensureShopBlades(parsed.shop);
      parsed.projects = (parsed.projects || []).map(ensureProjectShape);
      state = { ...buildDefaultState(), ...parsed };
      applyThemeAndModes();
      saveState();
      if (typeof renderAll === "function") renderAll();
      alert("CutFlow database restored successfully!");
    } catch (e) {
      alert("Could not restore database: " + e.message);
    }
  };
  reader.readAsText(file);
  evt.target.value = "";
}

function buildProjectSharePayload(proj) {
  // Collect any custom materials referenced by this project so friends get zero broken dropdowns
  const usedNames = new Set();
  (proj.parts || []).forEach(p => {
    if (p.materialKey) usedNames.add(p.materialKey.split("|")[0]);
    if (p.edgeTrim?.materialKey) usedNames.add(p.edgeTrim.materialKey.split("|")[0]);
    if (p.surface?.materialKey) usedNames.add(p.surface.materialKey.split("|")[0]);
  });
  const bundledCustom = (state.customMaterials || []).filter(m => usedNames.has(m.name));
  return { type: "cutflow-project-v2", project: proj, customMaterials: bundledCustom };
}

function exportProjectById(projId) {
  const proj = state.projects.find(p => p.id === projId) || getActiveProject();
  const slug = (proj.name || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  downloadJSON(buildProjectSharePayload(proj), `cutflow-project-${slug}.json`);
}

function exportProjectOnly() {
  exportProjectById(getActiveProject().id);
}

async function shareProjectById(projId) {
  const proj = state.projects.find(p => p.id === projId) || getActiveProject();
  const slug = (proj.name || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const payloadStr = JSON.stringify(buildProjectSharePayload(proj), null, 2);
  const filename = `cutflow-project-${slug}.json`;

  if (navigator.share && navigator.canShare) {
    try {
      const file = new File([payloadStr], filename, { type: "application/json" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `CutFlow Project: ${proj.name}`, text: "Open this project in CutFlow.", files: [file] });
        return;
      }
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  exportProjectById(proj.id);
}

function importProjectOnly(evt) {
  const file = evt.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const imported = parsed.project;
      if (!imported || !Array.isArray(imported.parts)) throw new Error("Invalid CutFlow project file.");
      if (Array.isArray(parsed.customMaterials)) {
        parsed.customMaterials.forEach(cm => registerCustomMaterial(cm.name, cm.stockType, cm.grainLock));
      }
      const copy = ensureProjectShape({
        ...createEmptyProject(imported.name || "Imported Project"),
        ...imported,
        id: uid("proj"),
        layout: null,
        completedSteps: {},
        workflow: { layoutGenerated: false, layoutAccepted: false, cutListFinalized: false },
        production: { active: false, paused: false, snapshotLocked: false, currentIndex: 0, steps: [], deferredSteps: [], deferredItems: [], salvagedBoards: [] }
      });
      state.projects.unshift(copy);
      state.activeProjectId = copy.id;
      saveState();
      if (typeof renderAll === "function") renderAll();
      if (typeof closeProjectsModal === "function") closeProjectsModal();
      alert(`Imported project "${copy.name}" into CutFlow!`);
    } catch (e) {
      alert("Could not import project: " + e.message);
    }
  };
  reader.readAsText(file);
  evt.target.value = "";
}

// =========================================================================
// 9. GOOGLE DRIVE AUTO-SYNC
// =========================================================================
let googleAccessToken = null;
let googleTokenExpiresAt = 0;
let googleTokenClient = null;
let driveFileId = null;

function setSyncStatus(mode, text) {
  const dot = document.getElementById("syncDot");
  const txt = document.getElementById("syncStatusText");
  if (dot) dot.className = "sync-dot" + (mode ? " " + mode : "");
  if (txt) txt.textContent = text;
}

function loadGoogleIdentityScript() {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.defer = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Google Sign-In script. Check internet connection."));
    document.head.appendChild(s);
  });
}

async function connectGoogleDrive() {
  if (window.isTestMode) {
    alert("Exit Tutorial / Test Mode first so you sync your real CutFlow database to Google Drive.");
    return;
  }
  const inpVal = document.getElementById("googleClientIdInput")?.value.trim() || "";
  const clientId = inpVal || DEFAULT_GOOGLE_CLIENT_ID || (state.settings && state.settings.googleClientId) || "";
  const logEl = document.getElementById("driveLog");
  if (!clientId) {
    const adv = document.getElementById("driveAdvancedDetails");
    if (adv) adv.open = true;
    if (logEl) {
      logEl.className = "alert alert-warn";
      logEl.textContent = "No Google OAuth Client ID configured yet — expand Advanced above to paste one.";
    }
    return;
  }
  state.settings.googleClientId = clientId;
  saveState(true);

  try {
    logEl.className = "alert alert-info";
    logEl.textContent = "Loading Google Sign-In...";
    await loadGoogleIdentityScript();

    googleTokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/drive.file",
      callback: async (resp) => {
        if (resp.error) {
          setSyncStatus("error", "Auth Error");
          logEl.className = "alert alert-error";
          logEl.textContent = "Google Sign-In failed: " + resp.error;
          return;
        }
        googleAccessToken = resp.access_token;
        googleTokenExpiresAt = Date.now() + (parseInt(resp.expires_in, 10) || 3500) * 1000;
        setSyncStatus("syncing", "Checking Drive...");
        updateDriveUI();
        logEl.className = "alert alert-success";
        logEl.textContent = "Signed in! Checking Google Drive for existing CutFlow database...";
        await loadOrInitFromDrive();
      }
    });
    googleTokenClient.requestAccessToken({ prompt: "consent" });
  } catch (e) {
    logEl.className = "alert alert-error";
    logEl.textContent = e.message;
  }
}

async function loadOrInitFromDrive() {
  const logEl = document.getElementById("driveLog");
  try {
    const q = encodeURIComponent(`name='${DRIVE_FILENAME}' and trashed=false`);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)`, {
      headers: { Authorization: `Bearer ${googleAccessToken}` }
    });
    if (res.status === 401) { setSyncStatus("error", "Session Expired — Reconnect"); return; }
    const data = await res.json();
    if (data.files && data.files.length > 0) {
      driveFileId = data.files[0].id;
      const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`, {
        headers: { Authorization: `Bearer ${googleAccessToken}` }
      });
      const remoteDB = await fileRes.json();
      if (remoteDB && Array.isArray(remoteDB.inventory)) {
        const remoteTs = remoteDB.lastModified || 0;
        const localTs = state.lastModified || 0;
        const useRemote = confirm(
          `Found ${DRIVE_FILENAME} in your Google Drive.\n\n` +
          `• Drive saved: ${remoteTs ? new Date(remoteTs).toLocaleString() : "Unknown"}\n` +
          `• This device: ${localTs ? new Date(localTs).toLocaleString() : "Unknown"}\n\n` +
          `Click OK to LOAD from Google Drive, or Cancel to upload this device's data.`
        );
        if (useRemote) {
          remoteDB.shop = ensureShopBlades(remoteDB.shop);
          remoteDB.projects = (remoteDB.projects || []).map(ensureProjectShape);
          state = { ...buildDefaultState(), ...remoteDB };
          applyThemeAndModes();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          if (typeof renderAll === "function") renderAll();
        } else {
          await syncToGoogleDrive();
        }
      }
      setSyncStatus("synced", "Synced to Drive");
      logEl.className = "alert alert-success";
      logEl.textContent = `Connected! Auto-syncing to ${DRIVE_FILENAME} in Google Drive.`;
    } else {
      await syncToGoogleDrive();
      setSyncStatus("synced", "Synced to Drive");
      logEl.className = "alert alert-success";
      logEl.textContent = `Created ${DRIVE_FILENAME} in your Google Drive. Edits now auto-sync.`;
    }
  } catch (e) {
    setSyncStatus("error", "Drive Sync Error");
    logEl.className = "alert alert-error";
    logEl.textContent = "Drive sync error: " + e.message;
  }
}

async function syncToGoogleDrive() {
  if (!googleAccessToken || window.isTestMode) return;
  if (Date.now() >= googleTokenExpiresAt - 15000) { setSyncStatus("error", "Session Expired — Reconnect"); return; }
  try {
    const content = JSON.stringify(state);
    let res;
    if (!driveFileId) {
      const metadata = { name: DRIVE_FILENAME, mimeType: "application/json" };
      const form = new FormData();
      form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
      form.append("file", new Blob([content], { type: "application/json" }));
      res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
        method: "POST", headers: { Authorization: `Bearer ${googleAccessToken}` }, body: form
      });
      if (res.status === 401) { setSyncStatus("error", "Session Expired — Reconnect"); return; }
      const created = await res.json();
      driveFileId = created.id;
    } else {
      res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${driveFileId}?uploadType=media`, {
        method: "PATCH", headers: { Authorization: `Bearer ${googleAccessToken}`, "Content-Type": "application/json" }, body: content
      });
      if (res.status === 401) { setSyncStatus("error", "Session Expired — Reconnect"); return; }
    }
    setSyncStatus("synced", "Synced to Drive");
  } catch (e) {
    setSyncStatus("error", "Sync Failed (Saved Locally)");
  }
}

function manualDriveSync() {
  if (!googleAccessToken || Date.now() >= googleTokenExpiresAt - 15000) { connectGoogleDrive(); return; }
  setSyncStatus("syncing", "Syncing...");
  syncToGoogleDrive();
}

function disconnectGoogleDrive() {
  googleAccessToken = null;
  googleTokenExpiresAt = 0;
  driveFileId = null;
  setSyncStatus("", "Local Storage");
  updateDriveUI();
  const logEl = document.getElementById("driveLog");
  if (logEl) {
    logEl.className = "alert alert-info";
    logEl.textContent = "Signed out of Google Drive. Changes continue saving to local browser storage.";
  }
}


// =========================================================================
// 10. DIRECT LOCAL FILE AUTO-SAVE (NO ACCOUNT REQUIRED)
// =========================================================================
const LOCAL_HANDLE_DB = "cutflow_local_handles_db";
const LOCAL_HANDLE_STORE = "handles";
const LOCAL_HANDLE_KEY = "primary_db_file";

let localFileHandle = null;
let localFilePermissionGranted = false;
let localFileSaveTimer = null;
let localFileLastSavedAt = 0;

function isLocalFileApiSupported() {
  return typeof window.showSaveFilePicker === "function" && typeof window.showOpenFilePicker === "function";
}

function openHandleIDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(LOCAL_HANDLE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOCAL_HANDLE_STORE)) {
        db.createObjectStore(LOCAL_HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function storeLocalHandleInIDB(handle) {
  try {
    const db = await openHandleIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(LOCAL_HANDLE_STORE, "readwrite");
      tx.objectStore(LOCAL_HANDLE_STORE).put(handle, LOCAL_HANDLE_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    console.warn("Could not store local file handle:", e);
  }
}

async function loadLocalHandleFromIDB() {
  try {
    const db = await openHandleIDB();
    const handle = await new Promise((resolve, reject) => {
      const tx = db.transaction(LOCAL_HANDLE_STORE, "readonly");
      const req = tx.objectStore(LOCAL_HANDLE_STORE).get(LOCAL_HANDLE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle;
  } catch (e) {
    return null;
  }
}

async function clearLocalHandleFromIDB() {
  try {
    const db = await openHandleIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(LOCAL_HANDLE_STORE, "readwrite");
      tx.objectStore(LOCAL_HANDLE_STORE).delete(LOCAL_HANDLE_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {}
}

function refreshHeaderSyncDot() {
  const dot = document.getElementById("syncDot");
  if (!dot) return;
  if (googleAccessToken && Date.now() < googleTokenExpiresAt - 15000) {
    dot.className = "sync-dot synced";
  } else if (localFileHandle && localFilePermissionGranted) {
    dot.className = "sync-dot synced";
  } else if (localFileHandle && !localFilePermissionGranted) {
    dot.className = "sync-dot syncing";
  } else {
    dot.className = "sync-dot synced"; // Browser localStorage auto-save is always active
  }
}

function updateLocalFileUI(customMsg = "") {
  const supported = isLocalFileApiSupported();
  const badge = document.getElementById("localFileStatusBadge");
  const createBtn = document.getElementById("localFileCreateBtn");
  const openBtn = document.getElementById("localFileOpenBtn");
  const reconnectBtn = document.getElementById("localFileReconnectBtn");
  const saveNowBtn = document.getElementById("localFileSaveNowBtn");
  const unlinkBtn = document.getElementById("localFileUnlinkBtn");
  const logEl = document.getElementById("localFileLog");

  if (!supported) {
    if (badge) { badge.textContent = "Browser Auto-Save"; badge.className = "badge green"; }
    if (createBtn) createBtn.style.display = "none";
    if (openBtn) openBtn.style.display = "none";
    if (reconnectBtn) reconnectBtn.style.display = "none";
    if (saveNowBtn) saveNowBtn.style.display = "none";
    if (unlinkBtn) unlinkBtn.style.display = "none";
    if (logEl) {
      logEl.textContent = "Browser auto-save is active. Direct disk file linking requires desktop Chrome, Edge, or Brave — use Backup / Restore (.json) above on this browser.";
    }
    refreshHeaderSyncDot();
    return;
  }

  const hasHandle = !!localFileHandle;
  const active = hasHandle && localFilePermissionGranted;

  if (createBtn) createBtn.style.display = hasHandle ? "none" : "inline-flex";
  if (openBtn) openBtn.style.display = hasHandle ? "none" : "inline-flex";
  if (reconnectBtn) reconnectBtn.style.display = (hasHandle && !active) ? "inline-flex" : "none";
  if (saveNowBtn) saveNowBtn.style.display = active ? "inline-flex" : "none";
  if (unlinkBtn) unlinkBtn.style.display = hasHandle ? "inline-flex" : "none";

  if (badge) {
    if (active) {
      badge.textContent = `Auto-Saving: ${localFileHandle.name}`;
      badge.className = "badge green";
    } else if (hasHandle) {
      badge.textContent = `Paused: ${localFileHandle.name}`;
      badge.className = "badge amber";
    } else {
      badge.textContent = "Browser Auto-Save";
      badge.className = "badge green";
    }
  }

  if (logEl) {
    if (customMsg) {
      logEl.textContent = customMsg;
    } else if (active) {
      const ts = localFileLastSavedAt ? ` Last saved at ${new Date(localFileLastSavedAt).toLocaleTimeString()}.` : "";
      logEl.textContent = `Connected to "${localFileHandle.name}". Every edit auto-saves directly to this file and browser storage.${ts}`;
    } else if (hasHandle) {
      logEl.textContent = `Previously linked to "${localFileHandle.name}". Click "Reconnect Linked File" to resume direct auto-saving in this session (browser storage is still active).`;
    } else {
      logEl.textContent = "All changes are auto-saving to browser storage. Link a local file above if you want an automatic copy on disk.";
    }
  }
  refreshHeaderSyncDot();
}

async function initLocalFileHandle() {
  if (!isLocalFileApiSupported()) {
    updateLocalFileUI();
    return;
  }
  const saved = await loadLocalHandleFromIDB();
  if (saved) {
    localFileHandle = saved;
    try {
      const perm = await saved.queryPermission({ mode: "readwrite" });
      localFilePermissionGranted = (perm === "granted");
    } catch (e) {
      localFilePermissionGranted = false;
    }
  }
  updateLocalFileUI();
}

async function createLocalDatabaseFile() {
  if (window.isTestMode) {
    alert("Exit Tutorial / Test Mode first so you save your real CutFlow database.");
    return;
  }
  if (!isLocalFileApiSupported()) {
    exportFullDB();
    return;
  }
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: DRIVE_FILENAME,
      types: [{ description: "CutFlow Database (.json)", accept: { "application/json": [".json"] } }]
    });
    localFileHandle = handle;
    localFilePermissionGranted = true;
    await storeLocalHandleInIDB(handle);
    await writeStateToLocalFile();
  } catch (e) {
    if (e.name !== "AbortError") {
      updateLocalFileUI("Could not create local file: " + e.message);
    }
  }
}

async function openLocalDatabaseFile() {
  if (window.isTestMode) {
    alert("Exit Tutorial / Test Mode first so you open into your real CutFlow workspace.");
    return;
  }
  if (!isLocalFileApiSupported()) {
    document.getElementById("importDbInput")?.click();
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: "CutFlow Database (.json)", accept: { "application/json": [".json"] } }]
    });
    const perm = await handle.requestPermission({ mode: "readwrite" });
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || !parsed.shop || !Array.isArray(parsed.inventory)) {
      throw new Error("That file is not a valid CutFlow database (.json).");
    }

    const fileTs = parsed.lastModified ? new Date(parsed.lastModified).toLocaleString() : "Unknown";
    if (!confirm(`Load "${handle.name}" (saved ${fileTs}) and auto-save future changes directly to this file?`)) {
      return;
    }

    parsed.shop = ensureShopBlades(parsed.shop);
    parsed.projects = (parsed.projects || []).map(ensureProjectShape);
    state = { ...buildDefaultState(), ...parsed };
    applyThemeAndModes();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    localFileHandle = handle;
    localFilePermissionGranted = (perm === "granted");
    localFileLastSavedAt = Date.now();
    await storeLocalHandleInIDB(handle);

    if (typeof renderAll === "function") renderAll();
    updateLocalFileUI(`Loaded "${handle.name}". Future edits will auto-save directly to this file.`);
  } catch (e) {
    if (e.name !== "AbortError") {
      alert("Could not open local file: " + e.message);
    }
  }
}

async function reconnectLocalDatabaseFile() {
  if (!localFileHandle) return;
  try {
    const perm = await localFileHandle.requestPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      updateLocalFileUI("Permission was not granted. Browser auto-save remains active.");
      return;
    }
    localFilePermissionGranted = true;
    // Check if the file on disk is newer than this browser's localStorage
    try {
      const file = await localFileHandle.getFile();
      const text = await file.text();
      const diskDB = JSON.parse(text);
      if (diskDB && Array.isArray(diskDB.inventory) && (diskDB.lastModified || 0) > (state.lastModified || 0) + 2000) {
        const useDisk = confirm(
          `"${localFileHandle.name}" on disk is newer than this browser's copy.\n\n` +
          `• File on disk: ${new Date(diskDB.lastModified).toLocaleString()}\n` +
          `• This browser: ${new Date(state.lastModified).toLocaleString()}\n\n` +
          `Click OK to LOAD the newer file from disk, or Cancel to overwrite the file with this browser's data.`
        );
        if (useDisk) {
          diskDB.shop = ensureShopBlades(diskDB.shop);
          diskDB.projects = (diskDB.projects || []).map(ensureProjectShape);
          state = { ...buildDefaultState(), ...diskDB };
          applyThemeAndModes();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          if (typeof renderAll === "function") renderAll();
          localFileLastSavedAt = Date.now();
          updateLocalFileUI(`Reconnected and loaded newer data from "${localFileHandle.name}".`);
          return;
        }
      }
    } catch (e) {}

    await writeStateToLocalFile();
  } catch (e) {
    if (e.name !== "AbortError") {
      updateLocalFileUI("Could not reconnect file: " + e.message);
    }
  }
}

async function writeStateToLocalFile() {
  if (!localFileHandle || !localFilePermissionGranted || window.isTestMode) return;
  try {
    const writable = await localFileHandle.createWritable();
    await writable.write(JSON.stringify(state, null, 2));
    await writable.close();
    localFileLastSavedAt = Date.now();
    updateLocalFileUI();
  } catch (e) {
    localFilePermissionGranted = false;
    updateLocalFileUI(`Auto-save paused for "${localFileHandle.name}" (${e.message}). Click Reconnect or use Browser Auto-Save.`);
  }
}

function manualLocalFileSave() {
  if (localFileHandle && localFilePermissionGranted) {
    writeStateToLocalFile();
  } else if (localFileHandle) {
    reconnectLocalDatabaseFile();
  } else {
    createLocalDatabaseFile();
  }
}

async function unlinkLocalDatabaseFile() {
  localFileHandle = null;
  localFilePermissionGranted = false;
  localFileLastSavedAt = 0;
  await clearLocalHandleFromIDB();
  updateLocalFileUI("Unlinked local file. CutFlow continues auto-saving to browser storage.");
}
