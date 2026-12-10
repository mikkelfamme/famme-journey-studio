# Data formats

Journey Studio by Famme keeps the visual architecture and imported measurement data separate. External analytics processes can use exported mapping files to obtain stable journey and node IDs.

## Performance snapshot

```json
{
  "schema": "famme-journey-performance-v1",
  "generatedAt": "2026-09-01T08:00:00Z",
  "period": "2026-08-01 to 2026-08-31",
  "sources": [
    { "name": "Web analytics", "note": "Production property" },
    { "name": "Ad platform" }
  ],
  "nodeMetrics": [
    {
      "journeyId": "journey_example",
      "nodeId": "node_example",
      "source": "Ad platform",
      "quality": "direct",
      "mappingNote": "Campaign is dedicated to this journey step.",
      "metrics": {
        "impressions": 120000,
        "clicks": 8400,
        "cost": 12500,
        "conversions": 420
      }
    }
  ],
  "journeyMetrics": []
}
```

Unknown numeric metric keys are automatically added to the KPI Dictionary with inferred defaults and can then be edited.

## Actual-path snapshot

```json
{
  "schema": "famme-journey-actual-paths-v1",
  "generatedAt": "2026-09-01T08:00:00Z",
  "period": "2026-08-01 to 2026-08-31",
  "source": "Warehouse path model",
  "journeyPaths": [
    {
      "journeyId": "journey_example",
      "paths": [
        {
          "label": "Search to purchase",
          "users": 380,
          "sharePct": 28.4,
          "steps": [
            { "nodeId": "node_search" },
            { "nodeId": "node_landing" },
            { "label": "Unmodelled checkout step" },
            { "nodeId": "node_purchase" }
          ]
        }
      ]
    }
  ]
}
```

A label-only step is valid and deliberately represents observed behavior that has not yet been mapped to a planned node.

## Mapping exports

Settings and Insights & Data can export:

- `famme-journey-performance-map-v1`
- `famme-journey-actual-path-map-v1`

These are read-only mapping manifests for external data preparation. They are not imported back as snapshots.


## Local-first data connection workflow (RC12.10+)

Journey Studio does not maintain a live backend connection to analytics or CRM systems. The intended workflow is:

1. Export the performance map and/or actual-path map to obtain stable `journeyId` and `nodeId` values.
2. Use those IDs in an external analytics process such as BigQuery, a script, a BI pipeline or another connector layer.
3. Map source measurements to journey nodes and mark each mapping as `direct`, `proxy` or `unmapped`.
4. Produce a `famme-journey-performance-v1` and/or `famme-journey-actual-paths-v1` snapshot.
5. Import the snapshot through **Import Data**. Journey Studio previews the file before storing it locally.

Typical external sources may include GA4, Google Ads, Meta, a ticket shop, CRM/booking data or warehouse tables. The source-system integration happens outside Journey Studio; Journey Studio receives the prepared snapshot.

## Portable single journey — `.jsjourney`

Schema: `journey-studio-journey-v1`.

A `.jsjourney` contains one journey only. Import assigns a new journey id and new node/edge ids, resets status to Draft, and deliberately drops cross-journey links and saved versions so the imported journey is independent of its source workspace.

## Portable template — `.jstemplate`

Schema: `journey-studio-template-v1`.

Template metadata includes:

- name and description;
- category and scope;
- semantic template version;
- tags;
- author;
- created/updated timestamps;
- reusable nodes, connections and plan inputs.

Templates may be empty. This is the default for user-created templates: metadata is created first, then the journey architecture is built in the Template Editor.

## Bidirectional connection handles (RC12.14+)

Journey edges may store XYFlow `sourceHandle` and `targetHandle` ids. The physical port layout remains stable for backwards compatibility:

**Top — 3 ports**
- `target-top-left`
- `target-top`
- `target-top-right`

**Left — 2 ports**
- `target-left-top`
- `target-left-bottom`

**Bottom — 3 ports**
- `source-bottom-left`
- `source-bottom`
- `source-bottom-right`

**Right — 2 ports**
- `source-right-top`
- `source-right-bottom`

The `target-` / `source-` prefixes are historical IDs only. From RC12.14, **every one of the ten physical ports can both send and receive arrows**. This means, for example, that a top port may be used as an outgoing connection and a bottom port may be used as an incoming connection.

A physical port can be referenced by multiple edges. Split and merge flows therefore continue to work without additional junction nodes. Tidy may redistribute edges across any of the ten ports to reduce congestion. From RC12.15, static exports preserve the saved ports and positions; only missing or legacy handles are normalized. The shared renderer computes route geometry at runtime.

Portable files from older releases may omit handle ids or contain legacy generic side handles. Journey Studio normalizes those values automatically on load/import; the portable schemas themselves are unchanged.


## AI-assisted snapshot preparation (RC12.10.2+)

Insights & Data now exposes the complete handoff explicitly:

1. Download `Journey-Studio-performance-map.json` or `Journey-Studio-actual-path-map.json`.
2. Give that mapping file to an AI together with the raw/aggregated data for the same period, or instruct the AI to use connected sources it can actually read.
3. Use the copyable prompt shown in Journey Studio. The prompt requires exact `journeyId`/`nodeId` preservation and prohibits invented metrics or mappings.
4. The AI returns a new snapshot file using `famme-journey-performance-v1` or `famme-journey-actual-paths-v1`.
5. Import the generated snapshot JSON through **Import Data**.

The mapping manifests themselves are never imported back into Journey Studio. They are reference files for the external/AI preparation step.

For performance snapshots, components without a defensible measurement should be omitted from `nodeMetrics`; Journey Studio treats absent components as unmapped. For actual paths, an observed step that cannot be confidently matched to a planned node should use a label-only step rather than an invented `nodeId`.

## RC12.11 additive journey fields

RC12.11 does not change the portable file schemas. It adds optional values that older RC12 workspaces can ignore safely:

- node type `chatgpt` for ChatGPT as a journey channel
- node type `trackingPoint` for compact inline tracking markers
- edge data `connectionStyle: "arrow" | "attached"`; `attached` renders a direct connection without an arrowhead
- edge data `routeLane` is runtime-only routing metadata and does not need to be supplied by imported files

Existing node and edge IDs, workspace schemas and portable journey/template schemas remain unchanged.


## Funnel orientation (RC12.13+)

Journeys and templates may contain the optional field `layoutOrientation` with the value `horizontal` or `vertical`.
Older workspaces and portable files without the field continue to load as `horizontal`. The field changes only the visual stage layout; node IDs, edge IDs, tracking, creatives, annotations and mapping semantics are unchanged.


## Shared diagram rendering (RC12.15)

`runtimeRoute` is derived in memory by the diagram renderer and is not part of the portable format. It is not required in `.fjs`, `.jsjourney` or `.jstemplate` files. Store the existing `sourceHandle` and `targetHandle` identifiers, node positions and orientation. Tidy is the explicit action that may reassign endpoints. Exporting does not modify the source journey.


## Card set, measurement layer and planning data (RC13.1)

Schema names and versions are unchanged. Workspaces carry `modelRevision: 2`; anything without it is migrated on load or import.

Node types: `trigger`, `audienceSegment`, `customerStep`, `decision`, `touchpoint`, `landingPage`, `shopCheckout`, `physicalVisit`, `cta`, `trackingPoint`, `conversion`, `exclusion`, `crm`, `note`.
Legacy types are converted: `meta`/`googleAds`/`chatgpt` → `touchpoint` with `platform`; `lead`/`booking` → `conversion` with `conversionKind`; `need` → `trigger` with `triggerKind: "need"`; `tracking` → `trackingPoint`; unknown → `note`.

Optional node fields: `triggerKind`, `platform`, `mediaType` (`paid|owned|earned|shared`), `contentKind`, `conversionKind`, `conversionValue`, `conversionPrimary`, `owner`, `kpi`, `kpiTarget`, `emotion` (-2…2), `painPoints`, `contentAsset`, `utm` (`source`, `medium`, `campaign`, `content`, `term`), `measurementNotNeeded`.

Optional tracking fields: `params` (`[{ key, value }]`), `keyEvent`, `gtmTrigger`, `capi`, `dedupKey`, `conversionAction`, `conversionRole` (`primary|secondary`), `enhancedConversions`, `consent` (subset of `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`). Rows with platform `CAPI` are merged into the matching `Meta Pixel` row with `capi: true`.

Edges: optional `expectedRatePct` (0–100). Journeys: optional `personaIds` and `simulation` (`entryVolume`, `periodLabel`, `averageValue`, `currency`).

Workspace: `personas`, `backlog` (ICE fields `impact`, `confidence`, `ease` 1–5, `status`, `source`, `sourceId`) and `measurement` (`ga4MeasurementId`, `gtmContainerId`, `metaPixelId`, `googleAdsId`, `consentPlatform`, `consentMode`, `domains[{ id, host, role }]`, `crossDomainConfigured`, `referralExclusions`, `notes`). `runtimeSimulatedVolume` is runtime-only and never stored.

Measurement plan export (`measurement-plan-*.csv` / `.md`) is a one-way hand-over file and is not imported back.
