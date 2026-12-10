## 2.0.0-rc.13.1 - 2026-12-10
- Card set consolidated to 14 types: `meta`/`googleAds`/`chatgpt` become `touchpoint` + platform, `lead`/`booking` become `conversion` + kind, `need` becomes `trigger`, `tracking` becomes `trackingPoint`. Automatic, idempotent migration with migration backup and a "before-migration" recovery snapshot (`modelRevision: 2`). Schema name/version unchanged.
- Tracking layer per row: GA4 parameters and key event, GTM trigger and dataLayer example, Meta CAPI and deduplication key, Google Ads conversion action/role/enhanced conversions, consent mode v2 signals, UTM template on touchpoints.
- New Measurement plan page with setup (IDs, domains, cross-domain, referral exclusions, consent mode), coverage, event table and CSV/Markdown export.
- Journey health: new measurement category (steps without measurement, lead/booking without event, consent signals, GA4 naming and parameter limit, CAPI deduplication, enhanced conversions, cross-domain, referral exclusion, consent mode), one-click fixes and Add to backlog.
- New views: journey map (swimlanes + emotion curve), customer experience panel, funnel simulation, personas, opportunity backlog (ICE).
- Get started checklist, starter templates, seven built-in templates with a planned measurement layer, grouped sidebar with badges, reorganised inspector, full Danish translation and a locale completeness test.
- Fixes: Save as template saved no steps; channel and primary CTA not editable; offline notice could cover the inspector; external images loaded automatically (now click-to-load without referrer; print uses only stored images).
- Repository: release notes moved to docs/releases, upload/patch files and unused root styles.css removed, package-lock.json and .gitignore added.

## 2.0.0-rc.13 - 2026-12-10
- Funnel spectrum design: stage colours as identity (brand mark, canvas bands, component accents, exports), new journey card with stage spectrum, Master View rows with spectrum.
- Bundled Bricolage Grotesque (headings) and Instrument Sans (UI) via Fontsource, precached by the PWA; minimum 11 px text outside the canvas; sentence case labels; sentence case stage names (Discovery, Consideration, Action, Lifecycle / Opdagelse, Overvejelse, Handling, Fastholdelse).
- Built-in templates are laid out with the Tidy algorithm, so the demo and journeys created from templates have no overlapping cards or stage mismatches (new test).
- Removed duplicates: top bar New journey on Journeys, share/duplicate icon buttons on journey cards (still in the card menu), Standard backup and Legacy migration cards on Share. About & Updates moved from the main navigation to the sidebar footer.
- Master View: explainer collapsed, Journeys/Active tiles replaced by one line. Insights: the data guide starts collapsed once data exists.
- Fixed missing journeys.blankOption / journeys.blankName translations; Create button renamed Create journey.
- Ready offline notice closes after six seconds.
- No schema or portable file format changes.

## 2.0.0-rc.12.16 - 2026-12-10
- Protects unsaved journey and template editor drafts against tab close/reload, command palette navigation, workspace import and app update.
- Adds an unsaved-changes indicator and close confirmation to the template editor.
- Spaces recovery snapshots (at most one per five minutes, 12 kept) and always snapshots before import, restore and clearing local data.
- Serializes local saves so autosave and save-on-hide cannot interleave.
- Requests persistent browser storage and shows the protection status in Settings.
- Warns when another tab saved the same workspace.
- No schema or portable file format changes.

## 2.0.0-rc.12.15 - 2026-12-03
- Editorial design refresh based on Diagram Design principles and the existing Journey Studio identity.
- Introduces shared diagram geometry and a unified localized SVG/PNG/Print renderer.
- Preserves manual ports during export; Tidy considers incoming and outgoing occupancy together.
- Uses solid routes at rest, rounded elbows, crossing bridges, and offset labels.
- Keeps the RC12.14 bidirectional ports, component metadata and all file formats.

## 2.0.0-rc.12.14 - 2026-09-30
- Makes all ten connection points on every component bidirectional for both sending and receiving arrows.
- Preserves manual port selection even when a historically target-prefixed port is used as a source, or vice versa.
- Lets Tidy/export routing use all four component sides at either endpoint while retaining old file compatibility.



## 2.0.0-rc.12.13.1 - 2026-09-30

- Fixed GitHub Actions build failure caused by a missing `createBlankJourney` export.
- Restored a backward-compatible blank-journey factory in `src/lib/workspace.ts`.
- RC12.13 funnel orientation functionality is otherwise unchanged.

## RC12.13
Switchable horizontal/vertical funnel layout with orientation-aware tidy, stage backgrounds and exports.

## 2.0.0-rc.12.10.1 — Master View build hotfix

- Fixes TypeScript nullability errors in `MasterView.tsx` introduced in RC12.10.
- Narrows the workspace once and uses the non-null `currentWorkspace` reference inside nested detail rendering.
- No behavior, schema, workspace, template or portable-file changes.

## 2.0.0-rc.12.10 — Master governance details & Insights data onboarding

- Master View now explains HEALTH, TODO, HANDOFF and % MAPPED as governance indicators rather than unexplained badges.
- Each Master View badge is clickable and opens its underlying findings, tasks, handoffs or mapping details.
- Insights & Data now explains the local-first data flow from exported stable IDs through external mapping to imported snapshots.
- Performance-map, actual-path-map and Import Data actions are available directly from Insights & Data.
- No workspace or portable-file schema changes.

## 2.0.0-rc.12.9 — Readable node background colors
- Added per-node background color selection: white, green, yellow, red, blue and gray.
- Added soft, high-contrast tint styling so node text, icons, stage pills and badges remain readable.
- Node colors persist in workspaces, templates and `.jsjourney` files and are included in Print/PDF output.
- Existing nodes remain white by default; portable file schemas remain unchanged.

## 2.0.0-rc.12.8

### Directional ports, split & merge flows
- Restricts incoming connections to three top ports and two left ports.
- Restricts outgoing connections to three bottom ports and two right ports.
- Keeps ports multi-connectable so journeys can fan out from one component or merge several branches into one component.
- Automatically migrates legacy/missing handle IDs to the new directional connection grammar.
- Improves Print/PDF anchoring so exported connections follow the same port positions as the editor.

## 2.0.0-rc.12.7

### Clearer component types
- Renames the node inspector field from **Type** to **Component type**.
- Groups component types by Customer, Channels, Experience, Outcomes and Lifecycle.
- Adds contextual help explaining what the selected component type means.
- Adds Audience / segment, Shop / checkout and Physical visit as new backwards-compatible node types.
- Adds icons, palette support, print styling and legacy normalization for the new types.

## 2.0.0-rc.12.6

### Real Windows desktop shortcut helper
- Replaces the browser app-manager guide with a real per-user Windows helper flow.
- Adds a one-time `Install-Journey-Studio-Helper.vbs` installer that uses HKCU/LocalAppData only and requires no administrator rights or PowerShell.
- Registers `journeystudio-helper://create-shortcut`, allowing Settings > Create desktop shortcut to call the helper directly.
- The helper locates the installed Journey Studio PWA shortcut in the Windows Start menu, copies it to the desktop as `Journey Studio.lnk`, and applies the JS icon.
- Includes a ZIP fallback for environments that block direct `.vbs` downloads.

## 2.0.0-rc.12.5

### Premium animated journey flow
- Restored subtle directional animation to journey connections in Editor, Template Editor and View mode.
- Increased line and arrowhead contrast so the journey path remains readable across stage backgrounds.
- Added stronger hover, selected and active-path states plus clearer edge labels.
- Respects the operating system reduced-motion preference.

## 2.0.0-rc.12.4

- Desktop shortcut flow is browser-aware instead of Edge-specific.
- Detects Chrome, Edge, Brave, Opera, Vivaldi, Chromium and generic browser fallbacks.
- Adds a universal Windows `shell:AppsFolder` fallback independent of browser choice.
- Removes the Edge-only launch action and never downloads fake Internet Shortcut files.


## 2.0.0-rc.12.2

- Re-established Journey Studio as a fresh PWA identity to avoid stale F-branded Windows app shortcuts.
- Versioned JS icon assets and a new manifest filename prevent old Chromium icon caches from being reused.
- Added App installation guidance and a real PWA install action in Settings.
- Clarified that downloaded `.url` / `.download` files are Internet Shortcuts, not Journey Studio installations.
## 2.0.0-rc.12.1 — Blank templates & JS shortcut icon

- All new custom templates start completely empty: 0 nodes and 0 connections.
- Journey Editor template creation no longer copies the current journey into a template.
- PWA manifest and HTML now reference new JS-branded icon filenames to bypass stale F icon caches.

## 2.0.0-rc.12 — Template Studio, sharing & presentation

- New custom templates start completely blank and are designed in a dedicated Template Editor.
- Adds Edit and Preview actions for both system and custom templates.
- Adds template metadata: semantic version, tags, author, created/updated timestamps.
- Adds a Template Gallery, import preview and repository-level `/templates` contribution folder.
- Adds portable single-journey `.jsjourney` export/import.
- Adds SVG and PNG journey export plus fullscreen Presentation Mode with node-by-node navigation.
- Extends the Command Palette into cross-workspace content search for nodes, tracking, creatives and URLs.
- Adds visual stage guardrails for nodes placed outside their assigned funnel stage.

## 2.0.0-rc.11 — Journey Studio identity & portable templates

- Renames the product to **Journey Studio by Famme** while the installed PWA/shortcut is simply **Journey Studio**.
- Replaces the F app mark with a JS mark across the product and PWA icon assets.
- Adds custom templates created from any existing journey.
- Adds single-template export/share as `.jstemplate` and single-template import into another workspace.
- Keeps template sharing independent from full workspace sharing.

## 2.0.0-rc.10 — Stage backdrop visibility hotfix

- Restores visible Top / Middle / Bottom / Lifecycle stage colours in both Editor and View.
- Keeps the stage backdrop synchronised with the React Flow viewport while zooming and panning.
- Makes React Flow canvas layers transparent so the stage backdrop remains visible behind nodes and edges.
- Darkens creative/TODO/count badges for better readability.
- Fixes the React Flow instance TypeScript build regression introduced in RC9.

## 2.0.0-rc.9 — Zoom-aligned stage backdrop

- Funnel stage colors now follow the same horizontal pan/zoom transform as journey nodes.
- Stage boundaries stay aligned with Top, Middle, Bottom and Lifecycle while zooming.
- Stage labels remain screen-readable while their horizontal position follows the canvas.
- Creative and TODO badges use darker, higher-contrast text.

## 2.0.0-rc.8 — Print fidelity

- Print/PDF preserves the saved journey layout instead of applying a separate compact layout.
- Orthogonal print connections respect saved source/target handles and use subtle arrowheads.
- Stage zones, node positions and relative spacing stay visually faithful to Edit/View.
- Editor-only controls remain excluded from print output.

## 2.0.0-rc.7 — Locked read-only viewer

- View mode is now fully locked: no node dragging, viewport panning, zoom gestures, reconnecting or selection dragging.
- Funnel stage backgrounds remain fixed and nodes can no longer be visually moved between stages in View.
- Read-only connection handles stay in the DOM but are invisible, so arrows render correctly without edit affordances.
- Node details open as an overlay and no longer resize the journey canvas.
- The stray selection/interaction artifact is suppressed in View mode.

## 2.0.0-rc.6 — Presentation & read-only view

- Rebuilt Print / Save PDF around a dedicated, page-optimized journey rendering.
- Print output now includes stage zones, arrows, edge labels and a compact details appendix.
- View mode is strictly read-only and no longer allows node movement or selection-box behavior.
- View connections now show stronger arrowheads and optional labels/conditions/signals.
- View node cards retain tracking/creative badges while the detail panel exposes full definitions and active URLs.

## 2.0.0-rc.5 — View mode, media & localization

- Canvas drag pans by default; Shift is reserved for multi-select.
- Larger journey nodes, tracking forms and creative cards.
- Stronger funnel-stage backgrounds for Top, Middle, Bottom and Lifecycle.
- Journey cards now support View, Edit, Rename, status changes, Duplicate and Delete.
- Dedicated read-only View mode with clickable node URLs and creative previews.
- Print / Save as PDF restored for journey viewing and editor output.
- Landing-page and paid-media nodes can store clickable URLs.
- Creative definitions support image URL or locally resized thumbnail uploads.
- English remains the default UI language; Danish is selectable in Settings.
- Locale JSON files live under `src/i18n/locales` for community editing on GitHub.

# Changelog

## 2.0.0-rc.3 — Journey Editor polish

- Redesigned journey nodes with clearer hierarchy, type icons, stage pills and subtler handles.
- Searchable and grouped component palette.
- Collapsible component palette and inspector.
- Refined editor toolbar, saved/unsaved state, edge styling and selection UI.
- Upgraded node inspector tabs, field layout and empty state.

## 2.0.0-rc.2 — Polish & updates

- Premium visual refresh across the public PWA and journey editor.
- In-app PWA update prompt with explicit **Update now** action.
- Offline-ready confirmation.
- About & Updates release timeline.
- GitHub tag release workflow and update/rollback documentation.


## 2.0.0-rc.2

### Added
- in-product PWA install prompt when supported by the browser
- offline status indicator
- 192px, 512px and maskable PWA icons
- GitHub publishing and installation documentation
- privacy, security and support policies
- public issue and pull-request templates
- tag-triggered production build artifact workflow
- public release checklist

### Changed
- GitHub Pages actions aligned with current official workflow versions
- release metadata and About page now identify RC2
- public distribution documentation consolidated around GitHub Pages/PWA

### Validation note
RC2 still requires a clean online GitHub Actions run before it should be treated as a production release.

## 2.0.0-beta.2

### Added
- autosave status and manual save-now action
- rolling local recovery snapshots
- crash recovery screen
- import preview for all supported data types
- explicit legacy migration reports
- global command palette
- contextual help drawer
- journey editor undo/redo
- unsaved-change warning when leaving the journey editor
- recovery and quick-start documentation
- Beta 2 integration tests

### Changed
- imports are now parsed and previewed before application
- workspace replacement is explicitly distinguished from additive snapshot imports
- editor selection-only changes no longer create undo history entries
- public product copy now identifies the current release as Beta 2

### Validation note
A dependency-backed `npm install` could not complete in the build environment because registry access timed out. The repository therefore relies on the included GitHub Actions workflow for the clean online dependency/type/test/build gate before public deployment.

## 2.0.0-beta.1
- public distribution layer
- legacy migration
- synthetic demo workspace
- guided onboarding
- share and portfolio exports
- initial automated tests and CI workflow

## 2.0.0-rc.4 — Editor UX & compact flow

- Added compact stage-aware Tidy Layout and Fit Journey controls.
- Added subtle funnel stage zones across the canvas.
- Added selected-node path highlighting with muted unrelated nodes and connections.
- Auto-collapses the properties inspector when nothing is selected.
- Simplified the top toolbar by grouping Plan, Health, Versions, Actual and Performance under Review.
- Enlarged and strengthened node typography while reducing canvas/grid noise.
- Added selected-node quick actions for duplicate and delete.
- Minimap now appears only on larger journeys.

## 2.0.0-rc.12.3
- Restored an explicit Create desktop shortcut action in Settings.
- Removed fake shortcut downloads from the shortcut workflow; Windows/Edge now owns creation of the real installed-app shortcut.
- Added a guided Edge Apps shortcut flow with clipboard fallback.


## 2.0.0-rc.12.10.2
- Added explicit AI-assisted data preparation guidance in Insights & Data.
- Added copyable prompts for Performance and Actual Path snapshot creation.
- Clarified which mapping/raw-data files go to the AI and which generated snapshot file is imported back into Journey Studio.


## 2.0.0-rc.12.11
- Improved Tidy routing and spacing to reduce overlapping connections.
- Unified Editor/View/export/print routing with lane separation and saved node dimensions.
- Added ChatGPT channel nodes.
- Added compact Tracking point nodes for inline journey measurement.
- Added direct attached/no-arrow connections for adjacent components.
- Added full custom Component Library create/edit workflow.

## 2.0.0-rc.12.12
- Fixed compound handle-side resolution (`target-top-left` is a top port, `source-bottom-left` is a bottom port, etc.).
- Corrected mixed orthogonal routing so arrowheads always enter the target perpendicular to its top/left edge.
- Tidy now assigns distinct incoming/outgoing ports geometrically before reusing a port.
- Added collision-aware route lanes that penalise parallel overlap but allow ordinary crossings.
- SVG/PNG and Print/PDF now spread duplicated ports and use the same corrected routing geometry as the canvas.
