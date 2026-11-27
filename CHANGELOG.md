# Changelog

## Unreleased

- **Server change (no new package needed):** actions that always need a human approval, including every Delete operation and Project Archive, now return a 403 from n8n and are not executed. Do them in the Aurentia app. Reads, creates, updates, Schedule, Publish and triggers are unchanged.
- The node needs the Pro plan or above.
- The 403 error now mentions the approval case.

## 0.6.0 — 2026-10-21

- Synchronize generated actions with the application: 90 generated resources and 1,750 operations, including Watch competitor hiring and the updated module autofill guidance.
- No existing action identifier is removed.
- **Migration:** Upload Brand Asset no longer offers the `avatar` and `cover` asset types, which the API stopped accepting. Workflows that used them must pick another asset type.

## 0.5.0 — 2026-10-08

- Synchronize generated actions with the application, including quote decisions, observed competitor/client matches, the shareable score card and versioned forecast horizon changes.
- **Migration:** Get Project Forecast reads the canonical workbook when present (`source: workbook`, `input: null`); use `businessPlan` and `indicators` in downstream expressions. Generate Project Forecast fills empty workbook input cells and returns `workbookId`, `filledCells` and `creditsCharged`, preserving existing data.
- **Migration:** Checkout Native Website Template now pays the published price in Aurentia credits and grants an acquisition directly. Remove downstream steps that expect a new Stripe session URL. Resume checkout remains for older Stripe acquisitions only.
- **Migration:** Draft Booking Page Promo Post requires an Operation ID UUID. Generate it once per requested draft and preserve it across retries; the API already requires this identifier. The operation creates a draft only.
- Press release export supports PDF and editable Word via a JSON download link. Existing action identifiers remain stable; review downstream expressions affected by the API response changes before upgrading.

## 0.4.4 — 2026-09-30

- Regenerate the Aurentia registry surface: 90 generated resources and 1,705 operations, including the owner-authorized Shared Access settings resource.
- Refresh module generation guidance and existing brand, clips and social operations. No existing operation is removed.

## 0.4.3 — 2026-09-17

- Isolate n8n execution stdout from npm diagnostics and parse the execution object even when shutdown logs follow it. Keep failure details visible in CI and use the same registry configuration in CI and publishing. Runtime behavior is unchanged; previous 0.4.x attempts stopped before npm upload.

## 0.4.2 — 2026-09-17

- Pin npm 11.19.0 in CI and publishing. The 0.4.1 CI passed, but its publish job upgraded to npm 12, which blocked the SQLite install script required by the E2E runtime. No 0.4.0 or 0.4.1 package reached npm; 0.4.2 includes their changes below and uses the toolchain validated by CI.

## 0.4.1 — 2026-09-17

- Run CI and provenance publishing on Node.js 24, as required by the n8n 2.39.7 E2E runtime. The 0.4.0 publication stopped before npm upload because its runner used Node.js 22; 0.4.1 includes all 0.4.0 changes below.

## 0.4.0 — 2026-09-17

- Correct optional query aliases and query/body placement across generated operations.
- Parse optional JSON inputs and preserve explicit null/empty values in generated writes.
- Read every page in all five polling triggers; retain an ID ledger, migrate legacy cursors, reset on scope change, and leave state unchanged on incomplete/failed scans.
- Reject malformed or stalled pagination; recognize native n8n HTTP error shapes and preserve validation error types/item indices.
- Add five importable workflows, English/French setup guides, regression tests and real n8n execution tests against a local API simulator.
- Registry sync removes the retired public Feature Requests resource (list/submit/upvote). Replace feature suggestions with Feedback → Send Product Feedback, category `idea`. Other resource/operation identifiers are unchanged.
- Support requests derive the sender from the authenticated profile and work with both the previous and current support API contracts, without repeating an email send.

## 0.3.2 — 2026-09-16

- Synchronize generated operations with the September 16, 2026 Aurentia registry: 90 resources and 1,687 operations.
- Add `calendar.getCalendarEvent`, `import.getAiMemoryImportPrompt`, `messaging.inviteToConversation` and `tasksAdvanced.previewCardDelete`.
- No operation was removed and no input contract changed: upgrading from 0.3.1 is safe for existing workflows.

## 0.3.1 — 2026-09-12

- Pass the official n8n scanner without inline lint suppressions: omit redundant generated option descriptions and keep node metadata in `Aurentia.node.ts`.
- Preserve the previous description-module export and all workflow resource/operation identifiers.
- Lint action-node and credential source with inline rule overrides disabled, matching the scanner.

## 0.3.0 — 2026-09-12

- Synchronize generated operations with the September 12, 2026 Aurentia registry: 90 generated resources and 1,683 operations, plus the curated core.
- Add the missing website, visibility, Reddit, monitoring, messaging and agent actions; update existing input contracts and descriptions.
- Mask generated API key, password, secret and token inputs, including nested optional fields.
- Normalize boolean field descriptions consistently with other generated fields.
- Validate generation, compilation, execution, coverage and lint in the monorepo CI.
- The upstream `projectsAdvanced.validateCategorySynthesis` operation was removed; workflows using it must be revised before upgrading.
