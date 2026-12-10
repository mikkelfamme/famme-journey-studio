# Release manifest — 2.0.0-rc.13.1

Source baseline: Journey Studio by Famme 2.0.0-rc.12.15 on GitHub (commit b497a50), plus RC12.16.

RC13.1 changes: consolidated card set with automatic migration, tracking layer and Measurement plan page, measurement health checks, journey map, emotion curve, funnel simulation, personas and opportunity backlog, repository cleanup. See docs/releases/RC13.1-NOTES.md.

RC13 changes: funnel spectrum design layer, bundled fonts, template layout fix, removal of duplicate controls. See docs/releases/RC13-NOTES.md.

RC12.16 changes: protection of unsaved editor drafts; spaced recovery snapshots with safety snapshots before import, restore and reset; serialized saves; persistent-storage request; changed-in-another-tab warning; settings styling fixes. See docs/releases/RC12.16-NOTES.md for validation, limitations and installation.

Schemas preserved (RC13.1 migrates content inside workspace-v2 to modelRevision 2; see the release notes):
- famme-journey-studio-workspace-v2
- journey-studio-journey-v1
- journey-studio-template-v1
- famme-journey-performance-v1
- famme-journey-actual-paths-v1

No ZOO workspace, journey import pack, tracking snapshot, or other private business data is included in this release. The standalone preview uses fictional demo content and is not part of the application bundle.
