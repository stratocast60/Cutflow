# CutFlow

A browser-based, saw-aware woodworking cut-list optimizer, lumber stock manager, and step-by-step shop production runner.

**[▶ Launch CutFlow](https://YOUR-USERNAME.github.io/cutflow/)** *(replace with your GitHub Pages link)*

---

## Features

* **5-Stage Shop Workflow:** `Project Planner` → `Cut Layout` → `Cut List` → `Production Mode` → `Finished Goods`.
* **Saw & Blade Routing:** Configure your actual shop machines (Table Saw, Track Saw, Miter Saw, Bandsaw, Planer, Jointer, plus optional Router Bit Rack and auxiliary tools) with real capacity limits, blade racks, and exact kerf math.
* **Stock Manager & Storage Locations:** Track solid hardwoods (`4/4`–`8/4`), sheet goods, laminate, veneer, and edge banding rolls by physical rack/location, grain style and angle, S3S edge profiles, and 3-tier inclusion zones.
* **Interactive Cut Layouts:** Magnetic part snapping, draggable/editable inclusions, one-click Keeper Offcut ↔ Scrap toggles, in-place Stock Edit/Swap, and conflict checks before generating a Cut List.
* **Shop-Floor Production Mode:** Zoomed Piece-in-Hand diagrams, Workbench Tray tracking, multi-piece salvage recovery, and optional offcut editing.
* **Shopping List & Print Sheets:** Store-ready printable checklists, QR/SMS/Email phone sharing, and ink-saving black-and-white shop sheets.
* **Safe Tutorial Sandbox:** Try 4 staggered sample builds without touching your real shop database.

---

## Privacy & Data Storage

* **Local First:** All shop tools, stock, and projects save locally in your browser by default—no account required.
* **Optional Google Drive Sync:** Sign in under **⚙ Settings** to sync your database to a single file (`cutflow-shop-db.json`) in your own Google Drive. CutFlow uses the restricted `drive.file` scope and cannot see or access any other files in your Drive.

---

## Running Locally

No build step or server is required. Clone or download this repository and open `index.html` in any modern browser *(note: Google Drive sync requires hosting over HTTPS, such as GitHub Pages)*.