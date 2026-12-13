# Architecture Evolution — 3D Academy

Approved direction: improve the structure of 3D Academy before integrating Engine, taking Blind's module ownership and ChatForge AI's application layering as references. Read-only references; do not modify those repositories. Work directly on main, in small verified changes.

## A01 — baseline, 2026-12-13

- Academy baseline: [2762dab](https://github.com/djakuzi/3d-academy/commit/2762dabd202cf4f266795ee3d7eb1b01d71cefcb), 493 tracked blobs in the complete Git tree (not truncated). apps/academy 216, apps/documentation 21, courses 164 (Babylon 159), packages 15, docs 26, scripts 18, .ai-core 16; remaining root/config/CI/plans files outside those counts.
- Academy src: 52 tracked files, 45 JS/TS/JSX/TSX modules; current roots components, curriculum, pages, styles, theme. Generated projections are excluded from tracked counts.
- [ChatForge AI development](https://github.com/djakuzi/ChatForgeAI/tree/5ddb5f48c4d3a6893ea0ab62ce5449dbbd723939): 321 tracked blobs; verified extension app/core/integrations/platform layout and area-specific documentation.
- [Blind main](https://github.com/djakuzi/blind/tree/e0637b12a1c0c6e156130f248f1866cee99ffa58): 849 tracked blobs; independent apps, Engine/Game package export boundaries, scoped agents/skills; Engine/Game implementation is still developing.
- The stable v4.0.0 tag must not move. UI follow-ups use site-only publication and exact-SHA gates. Before structural changes, obtain green verification/public smoke for the UI baseline. Route audit on 75cf5ea (49106079662, job 151056573647) found an inconsistent test setup after the single-toggle scenario: ordinary expansion was 0 while the subsequent filter restoration assertion expected 1. Restore one module before that scenario; retain the original restoration assertion and all existing checks. This is a test setup correction, not a change to user expansion behavior.
- Reviewed the actual source for course registration, composition, context, progress store/hook, version checker, architecture boundary tests, package commands, migration inventory, AGENTS and documentation. Full AST graph of tracked app/MDX/build-tool consumers is not yet complete; do not claim A01 fully accepted until it is.

### Verified structural hotspots

| Area | Finding | Direction |
| --- | --- | --- |
| App ownership | curriculum mixes pure models, React hooks, browser persistence, route adapters, Babylon composition and generated data | Separate ownership and dependencies, not merely file names |
| Course integration | course-registration requires Babylon default docs adapter; courseComposition explicitly imports Babylon; release version checker is Babylon-specific | Preserve compatibility at an explicit adapter; unify registration/version contracts before Engine |
| Progress | useProgress owns React state, window events and storage access; progressStore contains historical Babylon migration | Separate browser adapter, retain scoped v2 keys and legacy fallback semantics |
| UI | education/platform component directories mix page adapters, views, controls, PWA; Root owns installation and offline lifecycle | Split by feature and platform integration, retain Docusaurus entry points |
| Shared packages | pure learning/laboratory contracts exist; direct relative imports are used | Introduce documented public entry points only where real consumers justify them; no npm workspace migration by default |
| AI | 12 skills under a single academy plugin; ownership metadata distinguishes Babylon from platform | Separate scope-specific plugins only with manifest/discovery checks and client validation limits |
| Docs | historical /apps/documentation slug describes Academy; current technical-docs app has independent scope; AGENTS still describes completed PF migration | Organize by owner while preserving public slugs; close historical plan only after link/evidence migration |
| Tooling | existing architecture AST guard, migration inventory, generators, multi-course fixture, independent CI | Extend these rather than introducing competing toolchains |

## Target structure and invariants

Keep apps/academy, apps/documentation, courses/<courseId>, packages/learning-core, packages/laboratory-core, scripts/platform and scripts/release. Within Academy introduce app, core, features, shared, integrations, platform only when a real owner/consumer exists; Docusaurus pages/theme remain framework entry points, generated files remain generated. Course-specific code stays in the course or explicit projection. Keep six levels, 72 current lessons, 25 labs, 2 standalone examples, canonical content IDs, historical redirects, scoped search/progress, PWA id/scope/cache and version evidence. Preserve current lockfiles unless a justified dependency change is reviewed. Do not copy Blind's simulation or ChatForge's automation; do not introduce backend, workspaces, Nx, Turborepo or new dependencies without a concrete need. No import from shared core into an app or engine; no cross-app internal imports; course renderers cannot reach other courses' private modules. Preserve existing fail-closed checks and all current tests.

## Work sequence

| ID | Stage | Acceptance | Status |
| --- | --- | --- | --- |
| A01 | Inventory and baseline | tracked ownership + AST dependency inventory, UI baseline green, documented debt | accepted: published UI 7591b68; inventory and verify on d854f63 |
| A02 | Ownership and public contracts | local rules, explicit boundaries, import tests, no parallel sources | accepted: full Verify and tracked dependency guard on 5ea17ea |
| A03 | Academy internals | move by feature in slices, preserve generated/MDX/theme entry contracts, behavior regressions green | accepted: full route, lab, browser and composition regression on 5ea17ea |
| A04 | Course registration | second isolated course demonstrates version, docs, context, route and renderer adapters with no accidental Babylon loading; legacy retained | accepted for synthetic course: isolated build/browser on 5ea17ea |
| A05 | UI / CSS | token, component and feature ownership; four-mode regression; accessible controls | accepted for architecture: four-mode CI and representative AI review on c7be833; UX follow-ups remain |
| A06 | CLI and generation | deterministic, validated course/level/module/lesson/lab scaffolding; dry-run, no overwrite, planned by default | accepted: full Verify on c7be833 |
| A07 | Test/CI structure | discoverable owner-based suites; same mandatory coverage and artifact lineage | accepted: full unfiltered Verify on c7be833 |
| A08 | Documentation | project/apps/courses/packages ownership, stable slugs, links/index checks | accepted: independent build and composed-browser on c7be833 |
| A09 | Agent tooling | scoped AGENTS, skill sources and manifests, no duplicate skills; report actual activation separately | accepted for repository: structure tests on c7be833; actual client activation not verified |
| A10 | Acceptance | exact-SHA full CI, synthetic second course + six-level budgets, no content or storage regressions, actual publication after explicit intent | technical candidate accepted on c7be833; evidence migration verification pending; publication not requested |

## Execution rules

One logical change at a time; update consumers and tests together. Never weaken a test to hide an actual regression. Ordinary architecture commits verify without publishing; site-only update of already requested UI fixes may proceed through all gates. Before a production deployment require exact current main SHA and all mandatory checks. Preserve immutable release tags and evidence. Record actual verification results and blockers after each step; do not mark stages complete based on written tests. Do not activate real Engine yet; A10 is the gate to the next course. Preserve and reconcile permanent documentation at completion, then retire working plan with its immutable history reference.

## A01 — source graph tooling

At baseline 7591b68, the complete Git tree contained 304 tracked JS/TS/JSX/TSX files (including tests/build tooling) and 72 MDX lessons. Added an observational AST inventory using already locked TypeScript 5.9.3, @mdx-js/mdx 3.1.1 and remark-frontmatter 5.0.0 (Docusaurus toolchain). The report records exact SHA, tracked dirtiness, file ownership, static/dynamic/type-only/require edges, generated and framework specifiers, unresolved/computed references, and cross-owner counts. MDX uses the parser's executable ESM/JS expressions, not fenced examples. Local target resolution is deliberately a tracked-path approximation; report diagnostics, ambiguity and unresolved references for review, not a replacement for existing build and architecture guards. CSS imports, asset URLs, docs links and generated content remain outside module-edge scope and are checked by the existing build/route/tooling checks. CI archives architecture-inventory.json after npm ci. Four fixture tests cover AST/MDX extraction, resolution and deterministic exact-SHA tracked inventory. No lock or content changes. A01 remains open until actual report/test evidence and UI baseline publication are green.

### Согласование действующих инструкций

Корневой AGENTS обновлён на текущий Architecture Evolution, а правила Git/CI описывают уже реализованный `[publish-site]` наравне с ручной публикацией сайта и `[publish-release]`. Это документационная синхронизация, не изменение release gates. Стабильный тег v4.0.0 остаётся неизменным. Исторический план Foundation сохраняется до проверки ссылок и доказательств. Blind и ChatForge AI доступны только для чтения.

## A01 — evidence and acceptance

- UI publication baseline 7591b68: [run 49107100513](https://github.com/djakuzi/3d-academy/actions/runs/49107100513), 17 successful jobs, release skipped as intended. Public-check confirmed exact SHA, 157 learner routes, 27 technical routes, 102 search entries and 60 retired paths. The stable v4.0.0 tag remains unchanged.
- Architecture snapshot d854f63: [run 49110096661](https://github.com/djakuzi/3d-academy/actions/runs/49110096661), [architecture-inventory artifact](https://github.com/djakuzi/3d-academy/actions/runs/49110096661/artifacts/16674461954), clean tracked worktree, 496 tracked paths, 306 code files and 72 MDX files, 1545 edges: 807 tracked, 73 generated, 42 framework, 85 external, 526 Node, 12 computed. No parser diagnostics, skipped source files or unresolved static local/alias imports. The Verify step completed successfully; remaining ordinary CI jobs are separate from acceptance of the inventory. No claim of full green CI on d854f63 yet.
- Reviewed all 12 computed imports against the pinned source: curriculum-routes.cjs (4), lesson-legacy-routes.cjs (2), platform-entry-routes.cjs (3), getting-started-audit.cjs (1), inspector-audit.cjs (1), standalone-checkpoints.cjs (1). Nine load explicit repository modules through pathToFileURL/resolve; three load Vite from standalone project dependency trees. No runtime application dependency is introduced by these paths.
- Packages have no tracked outward cross-owner imports. Course-to-Academy edges are 216 tracked MDX imports (three shared teaching components per lesson), plus 63 generated course demonstration imports. Treat MDX as a presentation integration, not an unrestricted runtime dependency. Academy src has 25 tracked cross-owner edges: 17 learning-core, four course-core, four Babylon data imports. Preserve these known contracts before moving files. The inventory is an observational AST scan with documented limitations, not a full bundler graph.

## A02 — first ownership slice

Keep existing file-level public entry points in both core packages, without package.json, new dependency or barrel index. Add local AGENTS and a source import policy for shared package isolation, independent apps, explicit MDX teaching entry points and no course-to-course source imports. Use the existing inventory as input to a small policy test; do not modify generated or canonical teaching content. Check the actual repository and synthetic violations. Build and runtime guards remain authoritative for generated outputs and nonliteral resolution. Later A02 work must refine the course registry boundary and prepare the internal application layer contracts.

## A02 — client course boundary and application ownership

The four direct client-to-canonical Babylon metadata edges observed at A01 are now explicit per-source/per-target exceptions; the public course directory contract is separate. All other direct Academy src imports of canonical course files are rejected. Build-time consumers and generated projections retain their existing contract. Add synthetic positive and negative checks alongside the tracked inventory test. The existing Babylon-specific versions page remains an explicit compatibility adapter until A04. Document target internal layer responsibilities in apps/academy/AGENTS.md without creating empty folders or moving existing modules in this slice. A02 remains started pending exact-SHA verification; A03 will enforce new internal directions alongside actual moves. No runtime, learning material, dependency or release changes.

## A03 — pure core, first slice

Move the existing dependency-free courseRouteScope and catalogPresentation models verbatim into apps/academy/src/core. Rewire the course context model, registry, navigation model, catalog view and direct catalog test; preserve the route helper re-exports from courseContextModel. Remove the old paths rather than add forwarding implementations. The current core slice is self-contained: the existing AST purity/acyclic graph test now covers the entire core directory and checks absence of the old files. Future core imports of public shared pure contracts must be reviewed with an explicit graph rule rather than relaxing host checks. Generated snapshots, MDX entry points, course composition, UI, storage and dependencies are unchanged. A02 remains pending verification at d20a3ff; this independent move does not assert acceptance of A02 or A03. Confirm exact-SHA CI before marking either accepted.

## A03 — progress platform adapter

Move the existing port-driven progressStore to src/platform and extract browser storage access, storage-event subscription, scoped custom events and cleanup into progressBrowser. useProgress retains React state, course selection and the same read-before-subscribe order. The existing progress.ts model remains in curriculum for the next pure-core migration; this is a temporary explicit dependency. No change to v1/v2 keys, envelope, fallback, migration or lesson identity. Update actual storage-owner inventory, store tests, multi-course isolation imports and AST hook guard. Add event isolation and unsubscribe tests using an injected EventTarget; no browser is accessed at import time. Generated and MDX contracts are untouched. Acceptance depends on exact-SHA CI; do not infer passing tests from the commit.

## A03 — pure progress models

Move progress, sidebarProgress and catalogDisplay unchanged into src/core. The storage adapter, React hook, resume helper, catalogue view, lesson progress and sidebar now consume the new core paths. Update the existing unit and storage-contract tests; extend the core purity and duplicate-path guard. The original source blobs are retained verbatim at their new locations; no forwarding modules, persistence migration changes, UI changes or generated content changes. learningResume still depends on the curriculum context type and public shared types; move it in a separate slice with an explicit type-only boundary. No claim of CI acceptance until exact-SHA checks complete.

## A03 — repair and verification checkpoint

CI evidence: [d20a3ff multi-course run](https://github.com/djakuzi/3d-academy/actions/runs/49111219600) succeeded, but its Documentation / Verify run was cancelled. [140cdad run](https://github.com/djakuzi/3d-academy/actions/runs/49111432662) and [53069f8 run](https://github.com/djakuzi/3d-academy/actions/runs/49111601968) failed during the actual renderer build: Paginator still imported ../../../curriculum/courseRouteScope after that file moved. Fix the missed framework entry point. Promote unresolved-local, unresolved-alias, ambiguous-local and outside-repository inventory resolutions to policy violations (no exceptions in the A01 baseline), with a negative regression fixture matching the failed edge. Computed and generated edges retain their separate checks. No feature or public route change. Keep A02/A03 unaccepted and pause further moves until the repaired head's CI is reviewed; cancelled runs are not passing evidence.

## A03 — learning resume core

Move learningResume to src/core and replace the dependency on the Academy CourseContext type with the minimal structural contract (course ID, catalog levels and lesson route function), using existing public learning-core types. Update the course home, catalog view, course card, roadmap and both test consumers. Permit only explicit declaration-level type imports from the two public shared modules in the core AST graph; validate the real target, reject runtime imports through the exception and retain the pure/acyclic checks. Do not copy shared types or restore compatibility files. Preflight on Node 22.16.0 compared 250 scoped progress combinations and passed nine focused tests; this is not full exact-SHA CI. The repaired 6c9cc9e renderer isolation and Academy Verify step succeeded; standalone/artifact steps require separate evidence. No release or generated content changes.

## A03 — progress feature boundary

Separate the route-bound useProgress adapter from the explicit-course useCourseProgress hook under src/features/progress. The explicit hook needs only course identity and the ready lesson set, does not depend on course composition or routing, and retains the original shared store, event and React state operations. Update all six existing callers, including the sidebar theme entry point; CourseCardProgress consumes the explicit hook. Preserve the MDX LessonProgress component path and existing lazy course-card boundary. Tighten the AST assertions for both hooks and the generic catalog/version views. No change to storage keys, UI, release or generated assets. This change requires separate exact-SHA CI after the preceding learning-resume migration; the staged commit is not acceptance evidence.

## A03 — catalog feature ownership

Move the level catalog route adapter and its prop-driven view into src/features/catalog. Update the Docusaurus curriculum route plugin directly, with no forwarding files. The LevelCatalogView source blob stays byte-identical (same relative depth); the page changes only two import specifiers. All course IDs, generated data, URLs, CSS, search logic, progress state and MDX teaching entry paths are preserved. Update AST ownership tests and assert the actual synthetic two-course route registration uses the same feature page while retaining the legacy redirect. The view consumes only platform core models, approved learning-core entries and framework presentation dependencies. Verify both the existing and new exact-SHA CI before accepting A03; this staged change is not acceptance evidence.

## A03 — navigation feature ownership

Move the dependency-free course navbar selection model (apart from the existing pure route-scope helper) into src/core; move LessonNavigation into src/features/navigation with its original source blob unchanged. Rewire the navbar theme entry, LessonProgress MDX adapter and both unit/multi-course test consumers. Extend the pure-core inventory and feature ownership assertions, preserving Docusaurus theme entry points, generated course-navigation projection, MDX teaching component paths, labels, slugs and pedagogical order. Keep the framework-specific sidebar builder in its current location for a separate platform adapter slice. This candidate follows the catalog migration; neither candidate is acceptance evidence without exact-SHA CI. No release or generated assets change.

## A03 — sidebar platform adapter

Move createCourseSidebar into src/platform at the same relative depth, preserving its exact source blob. Update the canonical sidebars.ts and the synthetic second-course sidebar source emitted by multi-course-build, plus the direct unit and multi-course tests. Extend AST ownership checks to require the exact framework/shared contracts, the new adapter path in both renderer inputs, and absence of the retired source file. Do not modify course registration, generated snapshots, sidebar item labels, course-scoped progress metadata, document IDs or public routes. The sidebar is a framework contract rather than a pure platform model. This staged change follows catalog and navigation ownership; full CI on the integrated SHA remains necessary.

## A03 — composition and integration ownership

Move the production registration composition root to src/app/courseComposition and the Babylon metadata adapter to src/integrations/babylonCourse. Keep the existing route-context facade in curriculum as the integration contract for feature consumers and retain the pure context model/registry there for a later slice. Update the compatibility catalog, facade, explicit client metadata allowlist, AST ownership assertions and disposable two-course composition patch anchors. Keep generated snapshots at their existing curriculum/generated paths. No change to the production registration list, course context semantics, canonical runtime, public URLs or release. The staged migration requires exact-SHA validation after integration.

## A03 — shared course integration contracts

Move courseContextModel, courseContextRegistry and courseRoutes verbatim to src/integrations, next to the explicit course adapter. These factories depend on the public course directory and learning-core contracts, so they are not part of the closed local Academy core graph. Keep the route-aware curriculum/useCourseContext facade as the consumer-facing integration entry for now. Update composition, adapter, view types, unit tests and disposable second-course adapter generation. Add exact dependency and host-free assertions for all three shared integration modules, including absence of old implementation paths. No route, course registry data, snapshot layout, runtime, release or learning behavior change. Full CI is still required on the integrated candidate.

## A03 — shared version presentation

Move the prop-driven LearningVersionView into src/shared; leave the route-aware LearningVersion adapter and all public teaching entry points unchanged. Extract its existing LearningVersionData type into src/core/learningVersion.ts so shared presentation depends only on a pure type rather than the course integration factory. Update the integration model and exact AST dependency assertions. Preserve the markup, copy, verification state, legacy data attributes and CSS. Do not classify feature-specific progress state as shared merely to populate the directory. The prior 6c9cc9e run has all applicable jobs successful; 429face isolation is successful and its main verification is pending. This candidate requires separate CI after integration.

## A03 — route context facade ownership

Move useCourseContext into src/integrations alongside its public course context contract. Update the eleven identified client consumers (including both theme entry points), disposable second-course source generation and exact dependency checks. Keep the application composition import confined to this facade; feature callers consume the integration contract rather than app directly. The original implementation changes only the relative type import. Preserve all generated paths and MDX entry points. Do not remove the legacy catalog until a complete dependency inventory establishes that it has no consumers; GitHub code search returned no matches even for known imports and cannot establish absence. Full exact-SHA CI remains necessary.

## A03 — course-owned roadmap and compatibility audit

Move the Babylon roadmap profile verbatim from Academy curriculum to courses/babylon/roadmap-profile.json; update its course-specific page and canonical six-level profile test. Permit this exact metadata edge only from the Babylon roadmap page, with negative policy tests for generic and cross-course access. Preserve all six project descriptors and their display. Keep the compatibility catalog temporarily and require zero incoming tracked JS/TS/MDX module edges in the existing inventory-backed ownership test. That assertion must pass in real CI before removing the file; file reads and non-module references remain a separate audit. Generated snapshots remain at their established paths. No publication or curriculum content changes.

## A03 — course card progress feature ownership

Move CourseCardProgress, CourseProgressSlot and CourseProgressStatus to src/features/progress. The slot and status retain exact original source blobs; card and directory change only a single import each. The directory continues to use the slot, never the eager course context or storage implementation. Extend AST assertions to preserve the type-only card reference, one dynamic import, and dependency-free status view. Preserve client hydration, error boundary, course identities, markup, styles and all progress storage contracts. The preceding catalog retirement audit is still pending exact-SHA CI; do not delete the compatibility module without evidence. No publication.

## A02/A03 — enforced Academy layer directions

Extend the existing tracked dependency policy rather than introducing a second scanner. Prevent direct entry into app composition except the exact route-context facade; prohibit feature access to private integration implementations, course projections, legacy curriculum and framework entry files. Keep only the actual explicit contracts, including the type-only course context model and existing LearningVersion adapter. Within Academy src, shared may use only shared/core and platform only platform/core. Add positive and negative policy tests and document the enforced directions in Academy AGENTS. Existing pure core graph, public package/course entry checks, unresolved import checks and MDX boundaries remain intact. This is a staged policy change, not an accepted full dependency scan. The compatibility catalog retirement assertion still requires CI evidence.

## A04 — canonical build-time docs descriptor discovery (prepared)
 
Replace the Babylon-only descriptor list in Docusaurus config with a Node-only adapter that reads the existing validated course directory and invokes the unchanged renderer registry. Keep filesystem dependencies out of the browser-imported course-registration module; add a narrow declaration for the configuration adapter. Remove both fixture-specific Docusaurus configuration patches, preserving explicit registration, sidebar and client composition injection in the disposable export. Test production default docs parity, registered fixture discovery, planned exclusion and missing or out-of-scope renderer rejection. This is preparation for A04 while A02/A03 exact-SHA acceptance is pending. No actual Engine registration, publication or change to Babylon's default plugin identity.

## A04 — canonical multi-course route inventory (prepared)

Extract the pure manifest assembly from its production loader; preserve the historical Babylon route IDs, published aliases and entry-page order. Append only course-owned canonical routes from the already validated available platform catalog, excluding overview routes owned by the entry-page plugin. Keep assertImplementedCourseScope at the production loading boundary. Remove the fixture-specific route-manifest patch. Add a test comparing all baseline routes, seven additional fixture routes, unique scoped lesson IDs, unchanged redirects and exclusion of planned courses. Full exact-SHA validation remains required; no new course is activated.

## A03 — retire the unused single-course catalog (prepared)

Exact-SHA evidence: Documentation / Verify run 49115301236 at 968618ba4f2aaa44e217f42a2af467463286cc3d, job 151085158775, passed test 33 (tracked repository respects import ownership policy, including zero inbound edges to curriculum/catalog.ts) and test 32 (layer policy). The run had one independent stale catalog-component test expectation (443/444 passed), corrected in d42b5fa. Retire only the unused compatibility module; do not touch generated snapshots. Update Academy instructions and add a tracked-path and literal source/config reference guard. Targeted review of active navigation, progress, generation, setup, verification and curriculum documentation found no catalog.ts references. The new raw reference guard and full CI still require execution on the candidate SHA. Historical plan references intentionally remain. No release or Engine activation.

## A04 — unified renderer scope and fixture integrity (prepared)

Make route and snapshot generation validate the complete renderer registration through the same createCourseRendererRegistry function used by docs and overview registration, rather than maintaining an independent membership comparison. Preserve explicit registration and failure diagnostics, test planned exclusion, a registered available fixture, duplicate IDs and invalid plugin/sidebar/overview values. In isolated two-course build record SHA-256 hashes for thirteen shared infrastructure files and assert they are unchanged before dependency installation and after build; only explicit registrations/composition and disposable fixture sources are adapted. No production Engine or dependency changes. Full CI on this candidate remains required.

## A04 — explicit release version verification registry (prepared)

Extract build-time dispatch to a pure course-version-registry.mjs. Validate the entire available course and adapter scope before invoking any verifier, reject absent/extra/duplicate adapters, invalid course status, missing version, wrong or non-string result; propagate verification failures. Production release gate registers only the existing Babylon dependency/history verifier and preserves the exact version comparison. Synthetic independent second-course verifier tests exercise dispatch without registering Engine or granting publication. Existing Babylon policy and lock checks remain unchanged. Candidate requires separate exact-SHA validation.

## A04 — shared learning-version evidence selection (prepared)

Extract exact-version evidence selection into the existing pure learningVersion core model. Babylon adapter and versions page use the same selector while retaining canonical history, wording, legacy attributes and links. The isolated renderer fixture reads its own language version and empty history from its descriptor's version-policy file and invokes the same selector; it must never acquire evidence from Babylon. Preserve history order, deduplicate verified level IDs without changing displayed verification status, and add exact-match, no-mutation and independent-history tests. Include the pure model in the fixture's shared infrastructure hash check. This selector consumes already validated course-owned evidence; it does not grant release approval. No actual Engine registration or publication.

## A05 — explicit global cascade entry (prepared)

Extract eleven contiguous sections from custom.css into ordered peer stylesheets: learning-base, sidebar, catalog, lesson, responsive, home, roadmap, interactions, pwa-panel, learning-refinements, installation. Preserve all original characters of every rule, comments, media queries, and declaration order: concatenating the original first three imports and the new section contents exactly reconstructs the previous custom.css (verified before writing). No URL relocation, selector rewriting, CSS layer/specificity changes, font duplication, dependencies, or component changes. Document transitional cross-feature blocks and add a source-level guard for complete one-time global imports, explicit cascade order and token/font ownership. Full CI and four-mode browser regression remain required; no visual acceptance yet.

## A05 — first colocated CSS Module (prepared)

Move LearningVersionView's base container, link and narrow-viewport geometry from learning-base/responsive into shared/LearningVersionView.module.css. Preserve declaration values, one-class specificity, existing DOM compatibility classes and global interaction rules; no change to text, semantics, routes or version evidence. Shared interactions keep focus/hover/active/reduced-motion/forced-colors handling, whose selectors have higher specificity than the local base rules. Extend the architecture contract to the exact colocated stylesheet and semantic token coverage to local source CSS Modules. Source ownership and declaration checks added. Browser/build regression remains required on exact candidate SHA; no publication.

## A02–A04 — acceptance evidence, 2026-12-13

Exact integrated SHA 5ea17ea4b3735ff5297e3a718e4cdc5c1faf557d: Documentation / Verify 49123281025 completed successfully, including Academy Verify, independent Documentation, routes, browser, laboratories, composed preview/browser and security; Platform / Multi-course isolation 49123281001 completed successfully. These accept ownership/public entry guards, the Academy internal migration and the synthetic registration/version/context/renderer contract. Prior six-level production comparison 49116162028 at bc76013 passed; final exact-SHA scalability still belongs to A10. Dedicated four-mode visuals were skipped in this run and A05 remains open. Actual Engine activation and publication remain outside this acceptance.

## A05 — navigation and progress feature CSS Modules (prepared)

Move lesson navigation layout and course progress card styles to colocated CSS Modules with unchanged declarations and retained DOM selectors. Keep global interaction contracts and directory-owned layout/focus rules. Both SSR/loading status and lazily loaded progress share the same local stylesheet; no eager curriculum/runtime import. Preserve responsive thresholds, status attributes and selector specificity. Extend exact module ownership tests and global duplication guards; full exact-SHA CI/browser acceptance required.

## A05 — directory and native install dialog style ownership (prepared)

Colocate directory card layout, responsive rules and card focus/hover behavior in CourseDirectoryCards.module.css; preserve the existing public DOM markers, rule specificity and global button descendant contract via a local root with :global(.button). Preserve separate platform switcher and facts styles. Colocate native install dialog/backdrop/mobile sheet and motion rules with the existing Root entry; keep the persistent navbar installation styles in installation.css. No component state, service worker, course loading or URL changes. Extend source ownership tests; full browser regression still required.

## A05 — offline installation panel and notice ownership (prepared)

Move the installation/download panel and its progress indicator into InstallApplication.module.css, including the formerly mixed learning-refinements rule. Root owns PwaNotice.module.css independently. Split the identical button rule between the two local roots; retain DOM compatibility classes, touch targets, responsive declarations and scope the shared framework button selector. Remove the empty global PWA stylesheet and its ordered import. No changes to state, service worker protocol, content or dependencies. Extend ownership regression checks; exact-SHA browser/CI acceptance remains required.

## A05 — navbar installation and mixed disclosure cleanup (prepared)

Colocate the persistent install action with the Docusaurus NavbarItem adapter. Preserve both framework class sets, original DOM marker, touch target and focus rule; use a local class with one explicitly scoped global menu selector. Delete the obsolete global installation.css and its entry. Move the expanded disclosure corner/track rule out of learning-refinements to the end of interactions.css, preserving its precedence relative to existing disclosure states. Remaining mixed diagram/readout styles are intentionally shared with course-owned illustrations; no changes to installation lifecycle, content or dependencies. Exact-SHA build and browser acceptance remain required.

## A05 — final visual ownership and four-mode PWA regression (prepared)

Rename the remaining learning-refinements stylesheet to learning-visuals.css without changing its bytes or cascade position: it now contains only reusable illustration, legend, readout and geometry comparison rules. Document shared MDX visual contract. Add a dedicated actual Chromium presentation audit to the existing mandatory route suite for desktop/mobile × light/dark, using Safari UA fixtures for manual installation paths, not claiming Safari-engine or native installation verification. Check exact build identity, responsive panel, instruction controls, persistent navbar action, native modal geometry, reduced motion, touch sizes, Escape/close and online/offline notice. Save screenshots and JSON evidence. Request existing four-mode visual inventory workflow via [visual-audit] commit marker (no publication); acceptance pending exact-SHA CI and review.

## A06 — planned course scaffold (prepared)

Introduce `node scripts/platform/scaffold-course.mjs --id <id> --title <title> --description <description> --technology <name> --language <language> --version <version> [--apply]`. Default dry run returns deterministic file contents and exact registry delta; explicit apply creates a new course only, using the existing canonical directory and curriculum validators. Six empty planned registries, version history empty, scoped AGENTS, no fake lessons or runtime adapter. Exclusive directory creation and cooperative lock; reject existing paths/symlinks and validate before writing, register last with atomic rename, rollback new directory on ordinary pre-registration failure. No guarantee against non-cooperating concurrent registry edits or process interruption; inspect Git diff before commit. Tests use temporary repositories, never modify production registry. CLI course creation is the first A06 slice; module/lesson/lab scaffolding and CI remain pending. A05 exact-SHA visual acceptance is still pending; do not activate Engine or publish.

## A06 — planned module and lesson scaffold (prepared)

Add `scripts/platform/scaffold-curriculum.mjs module|lesson` with explicit course, level, module, title and lesson suffix/outcomes/prerequisites. Default dry run; `--apply` only appends metadata. Existing canonical curriculum loader and validator enforce identity, order, prerequisites and status. Missing planned-level registry may be created exclusively; existing registry changes are staged and atomically renamed under the same cooperative scaffold lock. Reject symlinked source paths and conflicting existing MDX, never create a placeholder MDX or change course/level status. Temporary-repository tests cover determinism, missing registry, planned entry, dependencies (including long composite IDs), conflicts, argument parsing and unchanged public route inventory for an available course. Non-cooperating external edits and interruption remain outside the cooperative lock guarantee. No production curriculum changes. A05 evidence and course generator CI pending; do not activate or publish Engine.

## A06 — unified CLI and laboratory planning scaffold (prepared)

One public `scripts/platform/academy.mjs` dispatcher exposes course/module/lesson/lab with the same default dry run and explicit apply. Lab requires an existing canonical lesson ID and explicit objective/observation; generates only non-executable course-owned Markdown in laboratories/planned, with a design/acceptance checklist. No model or runtime stub, registry, generated source or public route is added. Reject unsafe paths, existing plans and standalone lab IDs; use shared cooperative lock and exclusive file publication. Document commands and recovery limits in AGENTS; existing course and curriculum entry points preserved. Tests exercise full temporary-repository CLI flow, model inventory, route isolation and conflicts. A06 acceptance requires actual tests and CI; actual Engine and publication remain untouched.

## A07 — unit suite ownership inventory (prepared)

Classify every Academy unit test into architecture, platform, learning, Babylon, tooling or release. Explicit manifest and completeness/uniqueness regression, including its own test. Ownership is by verification responsibility, not a physical move or a second test implementation. Repository/Documentation tests remain in their current independent suites. Existing npm test glob, pretest generators, mandatory Verify/browser/laboratory/route/security gates and evidence artifacts are unchanged. Next: filtered owner runner with deterministic discovery and same default coverage; full CI required. A05 four-mode automated captures succeeded on 3a7a475, manual image assessment remains open; A06 unified CLI integrated at ee4207e, full CI pending.

## A07 — filtered owner runner (prepared)

Add test:list and test:suite scripts with validated exact selection, no shell or arbitrary test flags. Preserve the existing full npm test command, verify chain, generated pretest and all workflow gates. Filtered runner validates complete file coverage before selection, fails on missing/duplicate/unsafe entries and propagates child process failure. Four local runner contract tests passed in a temporary fixture populated with the exact 85 manifest filenames and a minimal package scripts fixture; these are not the full application unit tests. Verify actual tracked file membership separately. A05 full automated CI on 3a7a475 succeeded (49160308305, including four visual jobs and Inspector/security); independent human scoring still open. Full exact-SHA A06/A07 acceptance remains pending.

## A07 — tracked inventory and partial CI evidence

At exact main SHA a89ddadac418259c9e932b3a04cbb2752ae97870, the complete Git tree (not truncated) contains 85 tracked top-level Academy unit test files, matching the six manifest suites exactly (no missing or extra entries). Platform / Multi-course isolation [49163491955](https://github.com/djakuzi/3d-academy/actions/runs/49163491955) and Foundation / Scalability [49163491869](https://github.com/djakuzi/3d-academy/actions/runs/49163491869) succeeded. Documentation / Verify [49163491989](https://github.com/djakuzi/3d-academy/actions/runs/49163491989) was pending at inspection; A06/A07 remain open.

## A08 — verification and setup documentation (prepared)

Document owner-filtered test commands in Academy's existing verification page; distinguish local iteration from full gates. Correct the obsolete pre-Foundation release statement on the setup page: GitHub latest stable release is v4.0.0, published 2026-12-13. Preserve both document paths, frontmatter slugs and independent Documentation build. No dependency, curriculum, CI gate, publication or tag change. Documentation link/index/build acceptance remains pending.

## A08 — explicit application and package documentation ownership (prepared)

Keep every existing Markdown path, document ID and explicit public slug. Separate applications from platform in the technical sidebar, preserve the existing Babylon group and one-time membership regression, add exact independent application ownership assertion. Technical home links to canonical package READMEs rather than duplicate package contracts. Academy overview documents the observed app/core/features/integrations/platform/shared layers and retained framework/MDX entry points. Documentation rules record owner-specific sources. Static preflight compares all changed frontmatter slugs and sidebar doc IDs, checks new relative Markdown links and referenced package paths against the complete tracked tree. Full Documentation build, rendered anchors/index and CI acceptance remain open. The preceding A07 full Verify 49163491989 was cancelled; not passing evidence. No Engine activation, release, dependency or lesson changes.

## A09 — independent platform and Babylon plugins (prepared)

Keep historical marketplace and common plugin ID babylon-academy to preserve 11 shared command namespaces. Move the single Babylon skill byte-for-byte to .ai-core/babylon/skills under babylon-course, remove the old source, add both client manifests and marketplace entries; update project Claude settings and the explicit course AGENTS path. Keep ownership schema v1 and all 12 skill identities. Extend the existing registered skills test to enforce exact scope-to-directory membership, unique names, both marketplace source paths and project settings. Document the one changed command namespace and cache refresh. No real client activation claimed; full CI pending. No release, course registration or dependency changes.

## A09 — instruction reconciliation and tracked evidence

On 21b266c099b2ff4d37b6976ee658760d89ad54a3 the complete tracked tree contains exactly 12 unique SKILL.md names (11 platform, 1 Babylon). Every file matches skill-ownership.json; the moved Babylon skill retains its original blob SHA. Both marketplaces and client manifests were updated in that commit. Root AGENTS now directs agents to the actual skill owners; Academy instructions no longer describe the completed A03 migration as pending. Client activation remains unverified. Full Verify is not accepted yet.

## A10 — integrated verification candidate (requested)

This commit requests existing [visual-audit] and [scalability-audit] modes without any publication marker. Neither publicationApproved, release request nor stable tag is modified. Candidate identity is the actual HEAD SHA recorded by GitHub Actions, not a mutable branch name. Do not start further speculative source changes while this acceptance is being checked; fix only demonstrated defects, then request the same gates on the new exact SHA.

| Area | Evidence required before acceptance | Status at request |
| --- | --- | --- |
| A05 | Four visual jobs, PWA/route checks; independent review of actual screenshots | Automated evidence on 3a7a475, new candidate pending; independent review open |
| A06 | Full Verify exercises scaffold course/module/lesson/lab tests with dry-run, conflicts and route isolation | Pending exact candidate |
| A07 | Full unfiltered Academy Verify includes inventory/runner contracts; same mandatory jobs | 85 tracked files matched on a89ddad; pending integrated Verify |
| A08 | Independent Documentation verify/build, links, exact routes and index, composed-browser | Static ownership and links checked; rendered acceptance pending |
| A09 | Full skill structure tests plus actual Codex and Claude Code discovery/activation or explicit documented limitation | Tracked structure checked; client activation unverified |
| A10 | All mandatory Verify, technical-documentation, browser, routes, laboratories, composed-preview, composed-browser, security, four visuals, scalability and multi-course jobs | Pending candidate |
| A10 | Exact SHA evidence, unchanged canonical content/IDs/version/storage and immutable stable release | Review integrated diff and reports |
| Publication | Explicit owner intent, release gates, public exact-SHA check only if authorized | Not requested; no deploy or release expected |

Cancelled, skipped mandatory or still-running checks are not success. Expected deploy/public-check/release skips in non-publishing verification do not imply public acceptance. Actual Engine activation remains blocked until architecture acceptance and separate course integration work. Retire this working plan only after evidence reconciliation and permanent knowledge migration; do not erase unresolved limitations.

## A05–A10 — integrated acceptance evidence, 2026-12-13

Tested source: [`c7be8330d66531cf175bd231fd71351580373e1d`](https://github.com/djakuzi/3d-academy/commit/c7be8330d66531cf175bd231fd71351580373e1d). [Documentation / Verify #551](https://github.com/djakuzi/3d-academy/actions/runs/49164771647) completed successfully: 15 successful jobs, deploy/public-check/release skipped by non-publishing intent. [Independent Platform / Multi-course isolation #40](https://github.com/djakuzi/3d-academy/actions/runs/49164771638) also succeeded. The evidence-recording commit is documentation-only; its own verification is separate and must not be reported as already green.

- A05: all four automated visual jobs and route/PWA regression succeeded. Downloaded the four original visual ZIP artifacts, checked visuals.json identity, unique placement IDs and PNG counts. Representative AI screenshot review covered all 74 placements in each mode (296 placement/mode pairs); no critical defect identified in that sample. This is not human rubric scoring or independent review of every captured interactive state.
- A06/A07: unfiltered Academy Verify passed 483/483 tests, including scaffold and test-suite ownership/runner contracts; standalone example builds and architecture inventory succeeded. No real Engine scaffolding was applied to the production registry.
- A08: independent Documentation Verify passed 16 unit and 5 composition tests; 27 technical routes, 26 canonical Markdown documents and search, independent client graph and combined preview/browser passed. Existing slugs retained.
- A09: the registered skill checks passed; 12 unique canonical skills (11 common, 1 Babylon). Actual Codex and Claude Code discovery/activation not observed; direct SKILL.md fallback remains. This explicit limitation satisfies the repository acceptance alternative, not client runtime certification.
- A10: 157 Academy routes, 77 legacy redirects, 72 actual / 572 synthetic lessons, 127 scalability checks, 662 synthetic routes; isolated second-course build/browser and independent platform workflow passed (164 routes, 77 redirects, 72 Babylon / 2 engine-fixture search entries). Browser job confirmed progress persistence/cross-tab/delete/fallback, WebGL/catalog/challenge/reset/restart/mobile overflow; standalone Getting Started and Official Inspector V2 checks succeeded. Laboratories, composed browser and security passed. Production dependency audits found zero vulnerabilities; full dev install reported 30 moderate advisories covered by the existing security policy, not a claim of zero development dependency risk.
- Comparison against v4.0.0: 72 canonical MDX lesson files unchanged; no teaching content or lesson IDs changed; no canonical course curriculum/runtime/laboratory/example/asset, course registry/descriptor, learning version, package lock or release configuration changes. Progress pure model retained original blob, store moved with import adjustment and browser event adapter preserving scoped keys/semantics; actual persistence regression passed. Stable v4.0.0 tag verified unchanged at 95f010834aad73d07c82e78b1036c8b30bc139b1. No public exact-SHA check or real Engine integration was performed.

### Visual evidence and open UX observations

| Mode | Artifact | Placements | PNGs | Overflow / heading-hit failures |
| --- | --- | ---: | ---: | ---: |
| Mobile Light | [16697797089](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697797089) | 74 | 958 | 0 / 0 |
| Mobile Dark | [16697618660](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697618660) | 74 | 958 | 0 / 0 |
| Desktop Light | [16697863109](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697863109) | 74 | 957 | 0 / 0 |
| Desktop Dark | [16697608041](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697608041) | 74 | 957 | 0 / 0 |

Three follow-up observations, provisionally P2 usability improvements, not resolved defects. Confirm severity by interaction before publication; escalate if an action is actually blocked. No CSS change in the evidence commit.

| ID | Observation / evidence | Follow-up acceptance |
| --- | --- | --- |
| UX-A05-01 | Mobile Dark BEG-V006 FirstSceneLab initial viewport, floating back-to-top button overlaps the control area near cube size; mobile samples in both themes show similar proximity. Hit-test obstruction not independently confirmed. | No overlap with active controls or readouts at 320/390 px in either theme; preserve keyboard focus and scroll-to-top access. Reproduce actual hit testing before assigning final severity. |
| UX-A05-02 | Long mobile lab sections increase scroll before observing results; BEG-V071 RelayWorkshop reproduce 4519 CSS px, BEG-V039 CameraSimulator 3437, BEG-V055 MaterialStudio diffuse 3425 in both mobile reports. Section height alone is not proof of a defect. | Keep instructional content and usable touch targets; make primary observation and actions reachable with less unnecessary scrolling, verify representative tasks. |
| UX-A05-03 | Complex desktop lab panels remain tall; BEG-V071 3470 CSS px, BEG-V067 2622, BEG-V069 2592. These are candidates for better grouping, not a mandatory height cap. | Improve grouping without hiding required controls or compromising mathematical/learning semantics; check keyboard and four modes. |

Other evidence: [browser QA](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16698427520), [laboratory audit](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16698365428), [route audit](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16698176234), [scalability metrics](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697309998), [multi-course](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697946153), [security audit](https://github.com/djakuzi/3d-academy/actions/runs/49164771647/artifacts/16697813205).

Architecture implementation is technically accepted on the tested source; preserve separate follow-up work for UX, human scoring, physical devices, client activation and any future authorized publication. The permanent architecture document records the accepted contracts and limits. Retire this working plan only after checking the documentation-only evidence update itself. Do not equate synthetic Engine isolation with a real Engine course.
