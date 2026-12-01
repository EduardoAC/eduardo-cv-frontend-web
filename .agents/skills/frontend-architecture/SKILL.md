---
name: frontend-architecture
description: Design or change component reuse, state ownership, server and client boundaries or rendering architecture when multiple callers or runtime constraints are affected.
---

# Frontend architecture

Trace the affected entry points, data flow, existing conventions and runtime boundaries. Extract a shared interface when actual callers agree on behaviour. Keep feature orchestration local and put variability in explicit data, slots or events. Select a server or static default where the project already supports it. Introduce client state or dependencies only for a demonstrated need.

Map the before-and-after behaviour of each caller. Run outside-in checks on normal and error paths appropriate to the feature. Confirm rendering and dependency changes against the current build. Record any material trade-off with the affected interface and evidence. Keep verification tooling outside the runtime graph.

For local composition, keep editorial selections and layout overrides with the page that owns them. Reuse shared components and tokens. When a shared rule needs to change, trace and check its other callers.
