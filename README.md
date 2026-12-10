# Journey Studio by Famme

**Visual customer journey architecture, channel planning, measurement design and observed-path analysis.**  
Designed & developed by **Mikkel Famme**.

> Current release: `2.0.0-rc.13.1`

### RC13.1 highlights
- Measurement plan per step and across journeys: GA4, GTM/dataLayer, Meta Pixel + Conversions API, Google Ads incl. enhanced conversions, UTM and consent mode v2, exported as CSV or Markdown
- Journey health finds measurement gaps, consent gaps and cross-domain / referral problems, with one-click fixes and a backlog
- Journey map with swimlanes and emotion curve, funnel simulation, personas linked to journeys
- A clearer card set (one Channel touchpoint card with a platform); saved journeys are migrated automatically with a backup first
- See [RC13.1-NOTES.md](docs/releases/RC13.1-NOTES.md)

### RC13 highlights
- Funnel spectrum design: stage colours as the visual identity, journey cards show their stage spectrum
- Bundled offline fonts, legible type scale and sentence case labels
- Built-in templates and the demo no longer overlap cards or misplace stages
- Leaner screens with duplicate buttons and cards removed
- See [RC13-NOTES.md](docs/releases/RC13-NOTES.md)

### RC12.16 highlights
- Unsaved editor work is protected against tab close, navigation, import and app update
- Recovery snapshots now cover a real working period and are always taken before import, restore and reset
- Persistent-storage request with status in Settings, plus a warning when another tab saves the same workspace
- See [RC12.16-NOTES.md](docs/releases/RC12.16-NOTES.md) for validation and limitations

### RC12.15 highlights
- Editorial stage bands, readable node cards, compact tracking points and consistent visual tokens
- Shared, obstacle-aware route planning for the editor, template editor, viewer and exports
- Rounded right-angle routes, crossing bridges and separated labels where space permits
- SVG, PNG and print use the same static diagram renderer and preserve saved ports
- Existing workspace and portable file schemas are unchanged
- See [RC12.15-NOTES.md](docs/releases/RC12.15-NOTES.md) for validation and limitations

### RC12.14 highlight
- Every connection point on every component can both send and receive arrows
- The existing 3 top, 2 left, 3 bottom and 2 right points remain in the same positions
- Manual port choices are preserved even when a historically incoming point is used for an outgoing arrow, or vice versa
- Tidy and export can use all ten points at both ends of a connection


### RC12.13.1 hotfix
- Restores the blank-journey factory expected by some Journeys dashboard variants
- Fixes the GitHub Actions TypeScript build error without changing funnel orientation behaviour

### RC12.13 highlight
- Switch each journey between horizontal stage columns and vertical stage rows
- The same nodes, connections, tracking, creatives and metadata are preserved when the funnel is rotated
- Tidy, stage guardrails, View, Presentation, SVG/PNG and Print/PDF follow the selected orientation
- Orientation is stored in workspaces, `.jsjourney` files, templates and saved versions

### RC12 highlights
- Blank custom templates with a dedicated Template Editor
- Template Gallery with preview, editable built-in/custom templates and portable `.jstemplate` sharing
- Portable single-journey `.jsjourney` sharing/import
- SVG/PNG export and fullscreen Presentation Mode
- Workspace-wide search across journey nodes, tracking, creatives and URLs
- Stage guardrails plus template version/tags/author metadata
- Community-ready `/templates` folder for GitHub contributions

Journey Studio by Famme is a local-first application for modelling customer journeys as structured data rather than static diagrams. The public core is company-neutral: customer-specific journeys, campaign names, analytics and internal notes live in portable workspace/snapshot files rather than in the repository.

## Release Candidate 1

### Product foundation
- React + TypeScript + Vite
- XYFlow visual journey editor
- IndexedDB local persistence and rolling recovery snapshots
- installable PWA configuration with 192px/512px app icons
- blank workspaces and generic templates
- portable `.fjs` workspaces
- generic synthetic demo workspace
- guided first-run product tour

### Journey authoring
- four-sided node handles and reconnectable annotated edges
- multi-select, alignment, distribution and keyboard shortcuts
- tracking and creative definitions
- reusable Component Library with linked synchronization
- annotations, TODOs, decisions and hypotheses
- cross-journey handoffs
- Journey Health validation
- embedded versions, diff and restore
- generated journey plans
- editor undo/redo and unsaved-change warning

### Intelligence layer
- performance snapshots linked to stable journey/node IDs
- KPI Dictionary and metric semantics
- direct / proxy / unmapped mapping governance
- performance overlays on journey nodes
- active/comparison periods and freshness monitoring
- rule-based Opportunity & Gap Detection
- observed-path snapshots
- Planned vs Actual comparison
- performance and actual-path mapping exports

### Reliability and portability
- autosave state and manual save-now
- local recovery snapshots and render-crash recovery mode
- non-destructive import preview
- automatic migration from the previous single-file workspace format
- global command palette and contextual help
- full share and portfolio-safe exports
- public-safe onboarding and demo data

### Public distribution
- GitHub Actions CI gate
- GitHub Pages PWA deployment workflow
- tag-based production build artifact workflow
- native PWA install prompt surfaced inside the app when supported
- offline status indicator
- privacy, security, support and publishing documentation
- public issue and pull-request templates

## Run locally

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run typecheck
npm test
npm run build
npm run check:release
```

## Production PWA

```bash
npm run build
npm run preview
```

The production application is generated in `dist/`. The repository includes a GitHub Pages workflow that runs typecheck, tests and build before deployment.

## Publish on GitHub Pages

See [`docs/PUBLISHING.md`](docs/PUBLISHING.md). The repository uses relative Vite asset paths and does not require a hardcoded GitHub username or repository path.

## Install as an app

After a successful production deployment, supported browsers may offer Journey Studio by Famme as an installable PWA. When available, the app surfaces an **Install app** button in the top bar. See [`docs/INSTALLATION.md`](docs/INSTALLATION.md).

Installation can still be restricted by browser, operating-system or organization policy. Browser use remains the baseline distribution method.

## Workspace and data formats

```text
famme-journey-studio-workspace-v2
famme-journey-performance-v1
famme-journey-actual-paths-v1
```

The importer also recognizes the previous single-file Journey Studio workspace structure and migrates it to the 2.0 model.

Documentation:
- [`docs/QUICKSTART.md`](docs/QUICKSTART.md)
- [`docs/DATA-FORMATS.md`](docs/DATA-FORMATS.md)
- [`docs/MIGRATION.md`](docs/MIGRATION.md)
- [`docs/SHARING.md`](docs/SHARING.md)
- [`docs/RECOVERY.md`](docs/RECOVERY.md)
- [`docs/PUBLISHING.md`](docs/PUBLISHING.md)
- [`docs/INSTALLATION.md`](docs/INSTALLATION.md)

## Data-model principle

```text
PLANNED JOURNEY
      |
      +-- tracking / creatives / governance
      +-- reusable components
      +-- performance snapshots
      +-- KPI semantics
      +-- observed paths
      +-- Planned vs Actual
```

The journey architecture remains canonical. Imported performance and observed behavior are linked layers and never overwrite the plan.

## Distribution strategy

1. **Web / PWA** — primary public distribution.
2. **GitHub Pages** — hosted application and public demo.
3. **Portable `.fjs` files** — collaboration without a server account.
4. **Tauri desktop** — later Windows/macOS packaging around the same React core.

## Privacy

The public core has no backend, account system or telemetry. The active workspace is stored in the browser's IndexedDB. Nothing is uploaded by Journey Studio by Famme itself. Sharing happens only when the user explicitly exports or sends a workspace/data file. See [`PRIVACY.md`](PRIVACY.md).

## Security

Do not upload confidential workspaces, credentials or company-sensitive data to public issues. See [`SECURITY.md`](SECURITY.md).

## License

MIT © 2026 Mikkel Famme

## RC5 usability additions

- Separate **View** and **Edit** modes for journeys.
- Clickable journey/creative URLs and lightweight creative thumbnails in View mode.
- **Print / Save as PDF** from journey presentation.
- English/Danish interface selection in Settings.
- Translation dictionaries are plain JSON under `src/i18n/locales/` so wording can be improved through GitHub contributions.


## RC7 viewer lock

View mode is now fully presentation-safe: the viewport and nodes are locked, while nodes remain clickable for read-only URL, tracking and creative inspection.

## RC6 presentation additions

- Strict read-only journey View mode with visible connection arrows and edge labels.
- Click nodes in View mode to inspect active URLs, tracking definitions and creative thumbnails without editing the journey.
- Print / Save PDF uses a dedicated page-optimized renderer instead of printing the live React Flow viewport.
- PDF output includes a compact journey diagram plus URL, tracking and creative details.
