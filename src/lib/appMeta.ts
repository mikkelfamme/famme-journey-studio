export const APP_NAME = 'Journey Studio by Famme';
export const APP_SHORT_NAME = 'Journey Studio';
export const APP_VERSION = '2.0.0-rc.13.1';
export const APP_AUTHOR = 'Mikkel Famme';
export const APP_BRAND = 'BY FAMME';
export const APP_RELEASE_DATE = '2026-12-10';

export const APP_RELEASE_NOTES = [
  {
    version: '2.0.0-rc.13.1',
    title: 'Measurement plan, journey map and a clearer card set',
    items: [
      'A clearer card set: one Channel touchpoint card with a platform (Google Ads, Meta, newsletter, organic search, ChatGPT and more) replaces separate channel cards, and Lead and Booking are kinds of Conversion. Saved journeys are converted automatically, with a backup taken first.',
      'Measurement layer per step: GA4 events with parameters and key events, GTM trigger, Meta Pixel with Conversions API and deduplication key, Google Ads conversion with enhanced conversions, UTM template and consent mode v2 signals, plus a copyable dataLayer example.',
      'New Measurement plan page: platform IDs, domains, cross-domain, payment gateways as unwanted referrals, consent mode, coverage figures and every event across journeys. Export as CSV or Markdown for the person who implements GTM.',
      'Journey health now checks measurement gaps: steps without events, conversions without events (including lead and booking), events without consent signals, invalid GA4 names, CAPI without deduplication and domain changes without cross-domain setup. Several findings can be fixed with one click.',
      'Journey map view with swimlanes (need, emotion, channel, message, measurement, owner) and an emotion curve, a funnel simulation based on expected rates on the connections, personas linked to journeys, and an opportunity backlog with ICE scoring.',
      'A Get started checklist, starter templates on an empty workspace, seven built-in templates with a planned measurement layer, and a full Danish translation of all new screens.',
      'Privacy: images stored as links are only loaded after a click and without a referrer; print never fetches external images.'
    ]
  },
  {
    version: '2.0.0-rc.13',
    title: 'Funnel spectrum design and a leaner workspace',
    items: [
      'New visual identity built on the four funnel stages: stage colours in the brand mark, on the canvas stage bands, on component accents and in exports.',
      'Every journey card shows its stage spectrum: how its components are spread across discovery, consideration, action and lifecycle.',
      'Bundled Bricolage Grotesque and Instrument Sans fonts (cached for offline use), a legible type scale with no text below 11 px outside the canvas, and sentence case instead of all-caps labels.',
      'Built-in templates, the demo and new journeys created from templates no longer overlap cards or place them in the wrong stage column.',
      'Leaner screens: one way to create a journey, fewer duplicate buttons on cards, About moved to the sidebar footer, Master View and Insights guides collapse, and duplicate export cards removed from Share.',
      'Fixed a missing translation key on the Journeys page; the Ready offline notice now closes itself.'
    ]
  },
  {
    version: '2.0.0-rc.12.16',
    title: 'Data safety for local work',
    items: [
      'Unsaved journey and template editor changes are protected: closing or reloading the tab, the command palette, imports and app updates now ask before discarding them.',
      'The template editor shows Unsaved / Saved locally and asks before closing with unsaved changes.',
      'Recovery snapshots are spaced at most every five minutes and 12 are kept, so they cover a real working period instead of the last few seconds.',
      'A recovery point is always written before a workspace import, a restore or clearing local data; crash recovery skips the snapshot of the crashed state.',
      'Journey Studio asks the browser to protect local data from automatic eviction and shows the status in Settings.',
      'A warning appears when another open tab saves the same workspace, so changes are not silently overwritten.'
    ]
  },
  {
    version: '2.0.0-rc.12.15',
    title: 'Editorial diagram design and shared routing',
    items: [
      'Refines the Journey Studio visual identity with numbered stage bands, clearer typography, compact tracking cards and restrained borders.',
      'Uses a common obstacle-aware orthogonal route planner in the journey editor, template editor, viewer and image/print exports.',
      'Adds rounded elbows, crossing bridges where space permits, spaced labels and more consistent arrow entry directions.',
      'Preserves manually selected ports when exporting; Tidy spreads incoming and outgoing endpoints across distinct physical ports where possible.',
      'SVG, PNG and Print/PDF share one localized static diagram renderer; no new dependencies or portable file schema changes.'
    ]
  },
  {
    version: '2.0.0-rc.12.14',
    title: 'Bidirectional connection ports',
    items: [
      'All ten connection points on every component can now both send and receive arrows.',
      'Top, left, bottom and right ports keep their exact physical position even when used in the opposite historical direction.',
      'Tidy and static export can use all ten ports at either end of a connection, improving route choice and reducing congestion.',
      'Existing workspace, journey and template files remain compatible because the historical handle IDs are preserved.'
    ]
  },
  {
    version: '2.0.0-rc.12.13.1',
    title: 'Blank journey build hotfix',
    items: [
      'Restores the createBlankJourney workspace helper expected by the journeys dashboard.',
      'Keeps RC12.13 horizontal / vertical funnel functionality unchanged.',
      'The helper accepts both object-based and positional calls so older dashboard variants remain compatible.'
    ]
  },
  {
    version: '2.0.0-rc.12.13',
    title: 'Switchable horizontal / vertical funnel',
    items: [
      'Each journey can switch between a horizontal funnel (stage columns) and a vertical funnel (stage rows).',
      'Switching orientation reflows the same nodes and connections; it does not create a copy or lose journey data.',
      'Tidy, stage guardrails, View, Presentation Mode, SVG/PNG and Print/PDF all follow the selected funnel orientation.',
      'Templates and portable journey files preserve the selected orientation, while existing workspaces default safely to horizontal.'
    ]
  },
  {
    version: '2.0.0-rc.12.12',
    title: 'Correct arrow entry & collision-aware lanes',
    items: [
      'Compound connection handles now resolve to their real node edge, so top ports receive vertical arrows and left ports receive horizontal arrows directly into the component.',
      'Mixed right-to-top and bottom-to-left routes keep a short approach segment aligned with the target side instead of turning the arrowhead sideways.',
      'Tidy redistributes incoming and outgoing ports geometrically and uses every suitable port before reusing one.',
      'Canvas route lanes are selected against existing routes to reduce parallel overlap while still allowing clean crossings.',
      'SVG/PNG and Print/PDF use the same corrected routing model and automatically spread duplicated ports for clearer static output.'
    ]
  },
  {
    version: '2.0.0-rc.12.11',
    title: 'Clean routing, compact tracking & custom components',
    items: [
      'Tidy now preserves journey order more conservatively, adds more vertical clearance and redistributes connection ports to reduce overlapping routes.',
      'Canvas, SVG/PNG and Print/PDF use shared orthogonal routing with separate lanes for split paths and saved node dimensions for higher export fidelity.',
      'ChatGPT is available as a first-class channel component.',
      'New compact Tracking point components can sit between larger steps to show sales/measurement events without dominating the canvas.',
      'Adjacent components can use a direct attached connection without an arrow; new adjacent connections choose this style automatically and it can be changed in Connection properties.',
      'Component Library now includes a full create/edit workflow for custom reusable components, including type, stage, color, copy, URL, tracking, creatives and notes.'
    ]
  },
  {
    version: '2.0.0-rc.12.10.2',
    title: 'AI-ready data import instructions',
    items: [
      'Insights & Data now states exactly which mapping file and measurement/path data to send to an AI before import.',
      'Performance and Actual Path each include a ready-made copyable AI prompt with the exact Journey Studio snapshot schema and no-invention mapping rules.',
      'The UI clearly distinguishes mapping manifests from the generated snapshot JSON that must be imported back into Journey Studio.'
    ]
  },
  {
    version: '2.0.0-rc.12.10.1',
    title: 'Master View nullability build hotfix',
    items: [
      'Fixes the RC12.10 TypeScript build failure in Master View caused by workspace nullability inside the nested detail renderer.',
      'Keeps the RC12.10 Master View and Insights & Data functionality unchanged.'
    ]
  },
  {
    version: '2.0.0-rc.12.10',
    title: 'Master governance details & Insights data onboarding',
    items: [
      'Master View now explains HEALTH, TODO, HANDOFF and % MAPPED and makes every journey badge clickable for detailed findings.',
      'Health details show the exact validation finding and affected component; TODO, handoff and mapping dialogs expose their underlying records.',
      'Insights & Data now explains the local-first data model, export-map → external mapping → snapshot import workflow, and the purpose of each Insights tab.',
      'Performance-map and actual-path-map exports plus Import Data are available directly from Insights & Data.'
    ]
  },
  {
    version: '2.0.0-rc.12.9',
    title: 'Readable node background colors',
    items: [
      'Each journey node can now use a white, green, yellow, red, blue or gray background from the General inspector.',
      'Color choices use soft tints so node titles, descriptions, icons, stage pills and signal badges remain readable.',
      'Background colors are stored with the node, work in templates and portable journey files, and are preserved in Print / PDF.'
    ]
  },
  {
    version: '2.0.0-rc.12.8',
    title: 'Directional ports, split & merge flows',
    items: [
      'Nodes now use a clear connection grammar: incoming arrows attach only at the top or left, while outgoing arrows leave only from the bottom or right.',
      'Each node has three incoming top ports, two incoming left ports, three outgoing bottom ports and two outgoing right ports.',
      'Ports support multiple connections, so one flow can split into several branches and several branches can merge into one component.',
      'Older journeys and imports are normalized automatically to the new directional ports without changing the workspace or portable-file schemas.'
    ]
  },
  {
    version: '2.0.0-rc.12.7',
    title: 'Clearer component types',
    items: [
      'Node Type is renamed Component type and grouped by Customer, Channels, Experience, Outcomes and Lifecycle.',
      'The inspector explains the selected component type directly below the dropdown.',
      'New Audience / segment, Shop / checkout and Physical visit component types cover common journey states without overloading generic Customer step nodes.'
    ]
  },
  {
    version: '2.0.0-rc.12.6',
    title: 'Real Windows desktop shortcut helper',
    items: [
      'Settings can call a per-user Windows helper that creates a real Journey Studio.lnk desktop shortcut instead of showing browser app-manager instructions.',
      'The one-time helper installs under LocalAppData/HKCU, requires no administrator rights and does not use PowerShell.',
      'The helper copies the already-installed PWA Start-menu shortcut, applies the JS icon and can recreate the desktop shortcut in one click.'
    ]
  },
  {
    version: '2.0.0-rc.12.5',
    title: 'Premium animated journey flow',
    items: [
      'Journey connections are stronger and easier to scan across Editor, Template Editor and View mode.',
      'Subtle directional dash animation restores the sense of movement through the customer journey.',
      'Connection hover, selection, active-path highlighting and edge labels now have clearer premium states.'
    ]
  },
  {
    version: '2.0.0-rc.12.4',
    title: 'Browser-aware desktop shortcuts',
    items: [
      'Create desktop shortcut now detects Chrome, Edge, Brave, Opera, Vivaldi and other browsers instead of assuming Edge.',
      'The shortcut guide copies the matching browser app-manager address and also provides a browser-independent Windows Apps fallback.',
      'No .url or .download Internet Shortcut files are generated.'
    ]
  },
  {
    version: '2.0.0-rc.12.3',
    title: 'Desktop shortcut flow',
    items: [
      'Settings restores an explicit Create desktop shortcut action for installed Journey Studio PWAs.',
      'The shortcut action routes users to the Edge installed-app manager instead of downloading a fake Internet Shortcut file.',
      'The flow copies edge://apps as a fallback and explains the exact Windows shortcut steps.'
    ]
  },
  {
    version: '2.0.0-rc.12.2',
    title: 'PWA identity & install flow',
    items: [
      'Journey Studio now uses a new stable PWA identity and a new manifest filename so Windows and Chromium do not reuse the original F app identity.',
      'All install icons use new versioned JS asset URLs.',
      'Settings now explains and launches the real PWA install flow instead of relying on downloaded Internet Shortcut files.'
    ]
  },
  {
    version: '2.0.0-rc.12.1',
    title: 'Blank templates & JS shortcut icon',
    items: [
      'Every new custom template now starts with zero nodes and zero connections, including template creation from Journey Editor.',
      'PWA icon assets use new Journey Studio JS filenames so browsers do not reuse the old F icon asset cache.',
      'The installed application name remains Journey Studio while in-app branding remains Journey Studio by Famme.'
    ]
  },
  {
    version: '2.0.0-rc.12',
    title: 'Template Studio, sharing & presentation',
    items: [
      'New custom templates start completely blank and open in a dedicated template editor.',
      'System and custom templates can be previewed, edited, versioned, tagged, shared and imported individually.',
      'Single journeys can be shared as .jsjourney files; read-only View can export SVG/PNG and run in fullscreen Presentation Mode.',
      'Command Palette search now indexes journey nodes, tracking signals, creatives and URLs across the workspace.',
      'Stage guardrails warn when a node is visually outside its assigned funnel stage.',
      'The repository includes a community-ready /templates folder and documented portable template format.'
    ]
  },
  {
    version: '2.0.0-rc.11',
    title: 'Brand identity & portable templates',
    items: [
      'Product identity is now Journey Studio by Famme with JS app iconography and Journey Studio as the installed shortcut name.',
      'Custom templates can be created directly from an existing journey.',
      'Any template can be exported individually as a portable .jstemplate file and imported into another workspace.',
      'Template sharing stays separate from workspace sharing, so reusable architecture can move without exposing unrelated work.'
    ]
  },
  {
    version: '2.0.0-rc.10',
    title: 'Zoom-aligned stage backdrop',
    items: [
      'Funnel stage backgrounds track the same horizontal viewport transform as journey nodes, so zooming and panning no longer misaligns Top, Middle, Bottom and Lifecycle.',
      'Stage separators and labels remain readable while following the journey coordinate system.',
      'Creative and TODO signal badges use darker text and stronger contrast for easier scanning.'
    ]
  },
  {
    version: '2.0.0-rc.8',
    title: 'Print fidelity',
    items: [
      "Print / PDF preserves the journey's saved node positions instead of recalculating a separate layout.",
      'Printed connections use orthogonal routing based on the same source/target handle direction used by the editor.',
      'Stage bands remain visible while the journey is scaled as one diagram to fit the printed page.',
      'Selection toolbars, handles and editor state remain excluded from the exported presentation.'
    ]
  },
  {
    version: '2.0.0-rc.7',
    title: 'Locked read-only viewer',
    items: [
      'View mode has a fixed viewport: nodes, connections and the journey canvas cannot be dragged or repositioned.',
      'Stage zones stay visually aligned with their nodes because panning and zoom gestures are disabled in View mode.',
      'Connection handles remain available to the renderer but are visually hidden, restoring arrows without exposing edit affordances.',
      'The details inspector opens as an overlay so selecting a node no longer resizes or shifts the journey.'
    ]
  },
  {
    version: '2.0.0-rc.6',
    title: 'Presentation & read-only view',
    items: [
      'View mode is strictly read-only: nodes cannot be moved, connected or edited.',
      'Journey connections use stronger arrows and optional edge labels in View mode.',
      'Print / Save PDF uses a dedicated page-optimized journey rendering instead of the live editor viewport.',
      'Printed output includes journey details, URLs, tracking definitions and creative references.'
    ]
  },
  {
    version: '2.0.0-rc.5',
    title: 'View mode, media & localization',
    items: [
      'Canvas drag pans by default instead of moving multi-selected journey nodes.',
      'Dedicated View mode with clickable URLs, creative thumbnails and Print / Save as PDF.',
      'Journey cards support View, Edit, Rename and real status controls.',
      'English/Danish UI language switch backed by editable locale JSON files.'
    ]
  },
  {
    version: '2.0.0-rc.4',
    title: 'Editor UX & compact flow',
    items: [
      'Compact stage-aware layout and one-click Fit/Tidy controls.',
      'Subtle funnel stage zones that make the journey easier to scan.',
      'Automatic path highlighting from the selected node and quieter unrelated branches.',
      'Auto-collapsing inspector, simplified Review menu and faster node quick actions.'
    ]
  },
  {
    version: '2.0.0-rc.3',
    title: 'Journey Editor polish',
    items: [
      'Redesigned journey nodes with stronger hierarchy, type icons and quieter connection handles.',
      'Searchable, grouped component palette for faster journey construction.',
      'Collapsible palette and inspector to create more canvas space when needed.',
      'Refined node inspector, toolbar, selection states and editor ergonomics.'
    ]
  },
  {
    version: '2.0.0-rc.2',
    title: 'Polish & updates',
    items: [
      'Premium visual refresh across navigation, cards, editor and onboarding.',
      'In-app update prompt for new PWA versions.',
      'Offline-ready confirmation and clearer local-first status.',
      'Release/update documentation and safer production workflow.'
    ]
  },
  {
    version: '2.0.0-rc.1',
    title: 'Public release candidate',
    items: [
      'Installable PWA and GitHub Pages distribution.',
      'Recovery, import preview, command palette and release hardening.',
      'Public-safe core with no company-specific data bundled.'
    ]
  }
] as const;
