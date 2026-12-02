# Local ecosystem onboarding

## Inventory the application

- Name the application, its repository, its owner surface and its current production state before auditing anything.

- Walk the target engineering structure component by component. The components are frontend, backend, runtime, database, authentication, authorization, api, mcp, sdk, agents, skills, prompts, workflows, integrations, evidence, security, billing, monitoring, recovery, tests, benchmarks, docs and CI workflows.

- Mark each component present, not applicable or missing. Only applicable components are required, and a written reason makes a component not applicable.

- Never count an empty folder or a placeholder file as a present component. Presence means working code or configuration that the application actually uses.

## Wire the application

- Name the skills that serve the application and the connectors that reach its providers. Distinguish a live-verified connection from a document that merely describes one.

- Run one harmless read through each claimed live connection and record the result. A connection that has never answered a read is unverified, whatever its doc says.

- Confirm the application can emit evidence receipts in the shared contract format, and file one test receipt from a real observation.

- Place the application in the operational lifecycle. Name which stages it passes through today and which stages it skips, with the reason for each skip.

## Close the gaps in order

- Fix identity gaps first. An application with no clear repository, owner or production surface cannot be verified at all.

- Fix wiring gaps second. An application that cannot be read through a connector cannot produce runtime evidence.

- Fix evidence gaps third. An application that runs but emits no receipts stays invisible to the lifecycle.

- Leave a written remainder list for anything that needs a founder input, such as a credential, an account or a payment method, and mark those items BLOCKED with the exact missing input named.

## Available connectors

- [GitHub](/opt/hatch/connectors/github/CONNECTOR.md) for the repository inventory and structure reads.

- [Cloudflare](~/workspace/custom-connectors/custom.legacy-cloudflare/CONNECTOR.md) for hosting and routing state on Cloudflare-backed applications.

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Executable enforcement

- Audit instrument: the evidence-contract conformance checker (FCR PR #1245) — `node packages/evidence-contract/src/check.mjs <repo-path> --application <name> --out <receipts.json>` — plus the lifecycle gate definitions in that package's `docs/LIFECYCLE-GATES.md`.
- The checker's structure scan is the component walk this skill prescribes: a component counts only with real implementation (empty dirs and placeholder stubs report ABSENT), and criteria the scan cannot observe come back UNKNOWN, never upgraded.
- Last run (2026-12-02): onboarding audit executed against sync-party-game @ 745b3d309f1c (a customer product outside the original 7 export repos). Result: inventory + tests VERIFIED; structure + deployment INFERRED; auth, evidence, recovery UNKNOWN. Report: ~/workspace/ecosystem-build-20261202/skills-runtime/sync-onboarding-report.md; receipts: sync-onboarding-receipts.json in the same directory.
