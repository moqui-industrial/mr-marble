# mr-marble migration status

Revalidated 2026-10-23 against the local MR-Moqui working tree after the screen migration batches. **772 features in 80 specs: all pass.** 366 of the 371 screen rows are ticked Migrated (exercised through the TUI); none is Validated. The original 2026-10-16/17 validation was 411 features in 45 specs; the growth is Mantle specs added since and three SimpleScreens specs (80 features: `SimpleScreensRender` 54, `MyAccountScreens` 18, `GitScreens` 8). This is a working migration, not a claim of complete browser/authorization/print-layout parity or a released artifact.

The component, repository and directory are `mr-marble` (`git@github.com:moqui/mr-marble.git`); until 2026-10-25 the repository was `MrSimpleScreens` with the component name `SimpleScreens`, and Marble ERP was merged in from `MrMarbleERP` then (the renames are in the MR-Moqui `docs/dev/Moqui-Java-Migration.md`). The screen tree is still `screen/SimpleScreens/`. The unchanged upstream baseline is `5aed7ffba7231babdccfb0bd46cb6db66195487c`. `MIGRATION-INVENTORY.md` is the frozen pre-port inventory (its line numbers and counts describe that upstream source, not the current files). Process: the steps under Screen checklist, below.

## Known failure

None at the last full run. The `EditInvoice` check for invoice 55400 that failed earlier on 2026-10-23 was a stale expectation, not a regression: `ORG_ZIZI_RETAIL` had come only from the GL-account drop-downs in the New Credit Memo / New Payment for Invoice dialogs, which commit `633faeb` correctly hides on a zero unpaid total. The spec now expects `ZIRET: Biziwork Retail`, `Payment Sent` and `Applied Payments $23,830.00`.

Open items found by the migration batches, for the review pass, are in `MIGRATION-REVIEW-NOTES.md`.

## Implemented

- Mechanical conversion followed by manual ports of screen actions, expressions, transitions and embedded templates. XML layout and Mantle service contracts retained.
- Java collections/classes, closures, map access/copying, decimal operations/truthiness, empty collections and dates converted to the supported JavaScript/host APIs.
- Payment/contact forms flatten nested maps and entity values through `CollectionUtilities.flattenNestedMap`, preserving scalar types. Credit-card year options match Java's ten-year list. Single-use authentication codes use JSON session storage and one-time display.
- All 29 original FreeMarker templates have supported replacements, and the `.ftl` files are removed. Eighteen XSL-FO documents now have HTML-print replacements, with additional fragments for macros/recursive invoice rows. Email and sales-stat/chart templates are ported too. A stored organization or product-store setting that still names a `component://mr-marble/` path ending in `.xsl-fo.ftl` is rewritten to the matching `.print.html.fancy` file. A custom layout outside this component still needs its own port.
- Native browser controls replace jQuery/Bootstrap dependencies: order audit history uses escaped, keyboard-accessible details; report details use dialogs; project status charts use SVG. Nav components use supported request helpers.
- Four calendars use `MrCalendar.js`, a native month/week/day calendar backed by the actual Mantle REST event/task endpoints. Existing create forms and detail links remain. It is a compact agenda/day-column view, not FullCalendar's hourly time-grid.
- Added since the first validation: Git repositories of projects and the commits, branches and tags of tasks (`Project/EditRepositories`, `Project/GitCommit`, `Task/EditSource`, boxes on the project and task summaries, My Account's Git Access, a Content option backed by Git LFS), covered by `GitScreens`; the wiki and product/category content compare screens use the framework's server-side version diff (`ResourceReference.getVersionDiff`) instead of jsdiff from a CDN, with a wiki feature in `SimpleScreensRender`; print headers repeat on every page and the running footer with page number is reproduced; party drop-downs and person lookups leave out another user's personal contact (`Party.privateOwnerUserId`); record-update notification topics go to the automatic Updates inbox; ProjectSummary and the find screens no longer call host decimal `valueOf` or Groovy `take()`; `EditInvoice` payment dialogs hide on a zero unpaid total; `SimpleReport` `FieldList` arrays; `component.xml` dependencies renamed (`mr-mantle`, no component prefixes).
- Supporting host fixes/additions include print query-mode selection and standalone rendering, real Code 128 SVG, flattening, session/form/entity helpers and the APIs described in the tutorial. These host changes must ship with the component.

## Verified results (2026-10-23)

| Check | Result |
| --- | --- |
| Current framework debug build (`cargo build -p moqui`) | Pass |
| All Mantle + mr-marble specs (`moqui test mr-mantle mr-marble`) | **772 passed, 0 failed; 80 specs** |
| Component Groovy lint (`moqui lint --groovy`) | **0 parse failures**, 384 files / 9,929 expression sites; 64 flagged sites (14 `gstring-dollar-name`, 47 `static-class`, 3 `empty-collection-truthiness`) |
| Runtime screen lint (`moqui lint --screens`) | **0 parse failures**, 919 files / 20,546 expression sites (whole runtime, base components included) |
| Component XML syntax | 0 files that do not parse |

Not rerun on 2026-10-23 and carried from the first validation (2026-10-16/17): MR-Moqui core unit tests (939 passed, 0 failed, 1 ignored), host print regressions (18), Code 128 library tests (3), webroot JS tests (27), and the Chromium browser/PDF checks below. The feature count includes 687 Mantle features and 85 screen features; the discovery feature loops over many screens, so feature count is not unique-screen count.

The one Groovy file the lint does not parse is `src/test/groovy/MyAccountScreenTests.groovy`, the retained original test, which the JS runner does not execute. The 14 `$` form-location strings (the `gstring-dollar-name` flags) and the three Boolean `hasNoItems` conditions are false positives and were not changed to hide warnings. Eight print screens still mention `.xsl-fo.ftl` inside the expression that rewrites a stored setting to `.print.html.fancy`. A custom template location outside this component still needs a runtime test.

## Actual browser and PDF checks (2026-10-16/17)

These were run once, before the Git, compare, print-header and privacy changes above; they have not been repeated.

Authenticated Chromium smoke checks passed customer lookup, order detail, invoice, payment and My Account, with **zero uncaught JavaScript exceptions**. The order HTML-print page contained real SVG barcode bars; Chromium generated a PDF and `pdftotext` confirmed the supplier/customer, product descriptions and `$23,795.00` total.

The browser smoke used a temporary SimpleScreens app mount and an explicit **test-only ADMIN authorization grant in an isolated runtime**. SimpleScreens is normally mounted by an application such as MarbleERP/PopCommerce; its own default configuration mounts only My Account. The initial 403 without an app grant was preserved as a useful authorization check, not bypassed globally. No production grant or application mount was added to component data.

Additional scoped Chromium checks exercised all four HTML calendars with successful REST requests, month/week/day navigation, event creation dialog opening, live QVT calendar rendering with three real tasks, Vue/Quasar nav mounting, sales-summary dialog opening/closing and project SVG output. Isolated calendar fixtures checked exclusive-end multi-day events, HTML-looking titles, unsafe link rejection and independent source failures.

The browser smoke is now the client spec `test/client/BrowserSmoke.spec.js` (`moqui test-client mr-marble --serve`), whose server mounts the app in `test/MoquiConf.xml` and makes the test-only grant in `test/ClientAccess.spec.js`, both in test runs only. Defaults are for disposable local demo data only. See `test/README.md`.

## Screen checklist

One row per screen XML under `screen/` (371), sorted by path below `screen/`, case-insensitive. Tick a box by editing `[ ]` to `[x]` in the same commit as the work.

**Migrated** means both: the source is converted (Groovy to JavaScript, Java classes and collections to the supported APIs, FreeMarker/XSL-FO to supported templates, jQuery/CDN libraries to native controls), and the screen has been exercised through the TUI. The TUI pass is the first-pass check because an agent can drive it from a terminal and iterate quickly. **Validated** is a later phase: the screen checked in a browser (rendering, dialogs, AJAX and transitions, print output, authorization as the mounting app configures it). Do not tick Validated during the TUI pass.

366 of the 371 rows are ticked Migrated and none is Validated. The JS specs and Chromium smoke runs from before this definition show some screens render, but they did not go through the TUI, so they do not count. `test/acceptance/ScreenReport.spec.js` writes a report of which screens those specs already reach (`./moq test -D mrss_screen_report=/tmp/mrss-report.md -- mr-mantle mr-marble --acceptance --spec ScreenReport`); use it to choose what to do next, not as a source of ticks.

### Process

A full automated test suite is not a goal of this migration. Agents do the testing themselves, as part of changing a screen, and the screen is only as migrated as that testing showed. For each screen:

1. Find what is left to convert: `moqui lint --groovy runtime/components/addon/mr-marble` and `moqui lint --screens`, with MR Moqui's `plans/` documents and the screens already ticked as examples. Keep XML layout and Mantle service contracts; convert in a mechanical pass first and review its diff, then fix by hand (decimals, empty-collection truthiness, dates, copied service parameters).
2. Drive it in the TUI on a runtime with the demo and flow data loaded, as a user with the access the screen needs: `moqui tui --user john.doe --path /apps/SimpleScreens/<path>` (a dev instance only), or `--snapshot <path>` for one rendering and `--agent` for scripted commands (`docs/ui/TUI.md`, For agents). Mount SimpleScreens as an app in the runtime you test in (it normally relies on an application such as MarbleERP or PopCommerce; its own configuration mounts only My Account), and keep any test-only grant out of component data.
3. Exercise what the screen does, not only that it renders: fill and submit its forms, run its transitions and dialogs, try the empty and error cases, and compare results with the data the services should have changed. Fix what is wrong and repeat until it behaves.
4. Tick Migrated for the screen, and note in the commit what was run and anything left over. Add a JS spec feature only where a regression guard is cheap, such as a screen with real fixture data or a bug that was easy to reintroduce; do not add one per screen.
5. Screens that need fixtures (wiki, shipments ready to receive, organization preferences) get the fixtures created in the test runtime as part of testing them.

Practical notes from the TUI passes (BasicHandheld, MyAccount):

- Use a scratch runtime in a short path under `/tmp` (the embedded Postgres socket path must stay under 108 bytes): a copy of `conf/MoquiDevConf.xml` with `ssh-server@port` 0, symlinks to the repository's `components/base` and each component, and a test-only component for mounts, grants and fixtures. Run `MOQUI_RUNTIME=<scratch> target/debug/moqui tui --agent --user john.doe --size 130x32` with the commands piped on stdin; a run boots in about 5 s and the database persists between runs. Keep test mounts, grants and fixtures out of committed component data, and delete the scratch runtime and throwaway specs when done. A non-admin user (the `worker` of WorkPlanToCashBasicFlow) needs a scratch ALL_USERS grant on the screens to be used; john.doe's ADMIN skips an old-password check, so test those as a plain user.
- Make fixtures with a throwaway spec in the test-only component and `moqui test <thatcomponent> --keep`, then run the TUI on the kept runtime it leaves in `/tmp/mt-*`. `--spec` follows `dependsOn` only inside one component, so a mr-marble spec that depends on Mantle specs cannot be selected alone (the README example fails); copy the spec into the test-only component without its `dependsOn` and name the Mantle flow specs in `--spec`, or run the whole suite. In a repository runtime `mr-marble` sorts before `mr-mantle`, so load order matters for the same reason.
- `moqui load location=<file.xml>` loads a seed file (an `ArtifactAuthz` grant, a `ScreenScheduled` row) into the scratch database between runs; the Tools data grid (`/apps/tools/Data/Grid?selectedEntity=...`) checks what a screen wrote.
- The JavaScript templates under `runtime/components/base/framework/template/screen` are embedded with `include_str!`: rebuild (`cargo build -p moqui`) after editing them, and update the goldens (`UPDATE_GOLDEN=1 cargo test -p moqui-core --lib golden`, `UPDATE_GOLDEN=1 cargo test -p moqui-host --test tui_screens`) when a render changes. Component XML is read at run time and needs no rebuild.
- After a failed form submit the form is dirty and the next `go` shows a "leave with unsaved changes" confirm: `do Discard`, or start a new session. A dialog or row editor takes a command to settle: `set`/`do` by element number (`set #3 ...`, `elements` lists them) is the reliable way to fill a dialog whose fields have no titles.

Validated rows are done later in a browser by the same method, with the print outputs checked as PDF.

Since Dec 5, 2026 a row is ticked Validated when its screen has had the screen pass of [MR-Upgrade.md](MR-Upgrade.md#7-work-plan), which includes that browser check. Since Dec 11 the browser check runs from the UI review files ([ui-review-guide](ui-review-guide.md)): a row is ticked `Browser + TUI (<date>)` when every activity naming its screen in its area file is exercised and passed, with the evidence in that file's ledger.

### The screen pass by area

No row is ticked Validated yet: the batches of the MR Upgrade did items 1 to 4 and 7 of the pass, and items 5 and 6
in part, but none exercised every form, dialog and action of its screens in the browser as a non-ADMIN member of the
area's group. The table says what is done for each area, so that the next person runs item 5 (and 6 where it is
partial) and ticks the rows. The pass's items: **1** writes through Mantle's rule-bearing services with the stale-edit
stamp and an operation key; **2** layout (§5.3 finds, §5.4 records); **3** confirmations only on what cannot be undone;
**4** the area's ports; **5** the browser as a non-ADMIN group member, every form; **6** the terminal at 132 × 43, and
80 × 24 once; **7** `context`, code and keys. The detail is in each `impl-*.md`.

| Area | 1 | 2 | 3 | 4 | 5 browser | 6 terminal | 7 | What is left |
| --- | :-: | :-: | :-: | :-: | --- | --- | :-: | --- |
| Finds (every area's find screen) | done | done | done | n/a | not | snapshots at both sizes | done | lists-a, lists-b; columns fitted to the width since mr-moqui round 3 (Dec 10) |
| Order (Find Order, Order Detail and its dialogs) | done | done | done | A | the hold and change walks as Sell and Buy users | walks at 132 × 43, snapshots at 80 × 24 | done | order notes and part parties direct; tier B (approval rules, quotes, resend) |
| Invoice, Payment | done | done | done | A | the bill and settlement walks as Money users | the same walks | done | payment state and invoice header and line edits through `update#` |
| Ledger (Transaction, GL account, period, budget, financial account, Org Settings, bank lines) | done | done | done | B | journal entry, reverse, keep-open lines and Close as a Money member | snapshots and agent at both sizes | done | financial account and GL journal edits direct (round 3 moved Org Settings' mappings to Mantle and Find Transaction's Post to a reviewed post) |
| Shipment (receiving, ship, pick, Un-Ship), Receive Purchase | done | done | done | A | receiving as a Stock user | the receiving walk, snapshots at both sizes | done | returns' and transfers' receipts legacy; the outgoing item boxes not flat |
| Shipping (pack, picklists, pick faces) | done | partly | done | B | not | snapshots at both sizes | done | box types and carrier methods direct |
| Asset | done | done | done | B | Find Asset's Hold and Asset Detail's Release as a Stock user | snapshots at both sizes | done | Physical Inventory selection; Asset Calendar's browser-only part |
| Facility | done | done | done | n/a | not | snapshots at both sizes | done | Facility Calendar's browser-only part (round 3: products' policy and location close through Mantle) |
| Manufacturing (BOM, production order, legacy run) | done | done | done | B | BOM to production order as a Make user | snapshots at both sizes | done | legacy runs' writes direct by design (D6) |
| Catalog | done | done | done | A, B | Edit Product's prices as a Setup user | 132 × 43 (Edit Product also 80 × 24) | done | feature master data direct; three kinds of write direct behind Mantle's record check (round 3, impl-r3-catalog) |
| Product Store | done | done | done | C (round 3) | not | 132 × 43 | done | the checkout policy and tax settings not edited (round 3 moved the store's fields to Mantle) |
| Return | done | done | done | A, B | Edit Return and the RMA as a Sell user | snapshots at both sizes, Settle in agent | done | exceptions only decided here; labels and receipt by box are Warehouse's |
| Customer, Supplier, Party | done | done | done | A, B | Edit Customer (Sell), Edit Supplier with its dialog and Prices (Buy) | snapshots at both sizes | done | roles' deletes and party notes direct; Edit Party not in the browser |
| Project, Task, Request, HumanRes, My Account | done | done | done | B | not | 132 × 43 and 80 × 24 as john.doe | done | The browser exercise by a non-ADMIN Work user (item 5) |
| Wiki, Survey, Reports, Gateway, Quick Search, `marble/` | n/a | finds only | n/a | C | not | walked at both widths (impl-terminal); round 3's wiki and Reports at both | done | round 3: wiki move, rename, restore and search, the framework's report screens (D8); members and restricted pages need framework services |

Item 6 in the terminal batch's areas (Order, Accounting, Shipment, Catalog, Product Store, Return, Customer,
Supplier, Party, Wiki, Survey, Gateway, Reports, Quick Search, `marble/`) walked every screen at 132 and 80 columns;
in Asset, Facility, Shipping, Manufacturing and the work areas only the screens the batches changed were looked at.

**Round 3 (Dec 10-11).** The tier C ports ([MR-Upgrade](MR-Upgrade.md) §11, phase 6) changed screens in every area and
added the rows marked "added in round 3"; each batch drove its new and changed screens in the terminal at 132 × 43 and
80 × 24 as its group's demo user and ticks them TUI. None had the browser exercise (item 5) but Find Payment's header and
Statements. Each `impl-r3-*.md` names what it checked. On Dec 11 the Vendor screens and My Account's three dead
request-comment copies were deleted (their rows removed), and Shipment's POs to receive and Accounting's Received, not
billed added ([impl-d11-paths](impl-d11-paths.md), [impl-d11-rest](impl-d11-rest.md)).

**Round 2 terminal validation (Make, Money, Work, Setup).** Dec 9, 2026, in `moqui tui --agent` on the demo data, each
area as its group's demo user (`marble.money`, `marble.make`, `marble.work`, `marble.setup`): every screen at 132 × 43
and 80 × 24, its dialogs opened and its writes made on demo records, the keys, `[` `]`, the palette codes and the
refusals (another group's user refused the screen, Money refused the posted-ledger tools, Setup refused bank files). A
row that passed is ticked `TUI (Dec 9)`; the browser check of item 5 is still to do. Money: invoices (lines, Finalize,
Send, Cancel and Reinstate, credit memo, a bill entered, received, held, released and approved by another user),
payments (new, Deliver, settlement across two invoices), journal entries (lines, review and Post, Correct description,
Reverse; Un-post and Move refused by Mantle), GL accounts, periods (generate, the close checklist), budgets (lines,
approval by another user, Revise, Close), financial accounts and Org Settings. Not ticked: the print screens (PDF, a
browser part) and Bulk Checks (no checks in the demo); a bank's lines, which Money could not open, are now Accounting ›
Payments › Bank Lines, a line added and reconciled as Money ([impl-r2-val-b](impl-r2-val-b.md)). Make: a BOM made, given a component, validated and released, a production order
from it released, started, its material issued, its output received and completed; a legacy run made, approved,
begun, its output produced; Find Run's selection (a legacy run refused). The BOM screens have no rows in the table;
Run Pick Document (a PDF) and Produce Asset's row dialog are not ticked. Work: a task added in Find Task's row, assigned,
moved to a project, begun, commented, timed and its time entered; a request reviewed, taken, made a task, and one
accepted from the selection; a project approved, a milestone added; a rate added; a wiki page created. Not ticked: Task
Summary and Edit Request (a comment BOSS wrote shows its HTML tags), Project Summary (its tabs leave out Milestones, Wiki
Pages and Repositories), and the comment, milestone, commit, blog and compare screens not opened. Setup: a party
updated and given a phone, the Organization screen's choice and All organizations, the gateways; Setup is refused a
bank's files. A bank's lines: Setup reads them and is refused a line (Mantle's bank check). The gateways are now
Full's, denied to Setup, and their rows were walked again as `marble.full`. Not ticked: the contact dialogs (their rows' pieces a line each in the terminal), the
agreement, time entry and payment dialogs not opened. Catalog (after the coordinator's follow-up), as Setup: a category, a feature, a feature
group and a product made, the product renamed, priced, activated, put in a category from its tab and from Find Product's
selection, associated; the search by its find; Money, Work and Sell refused. Stores are Sell's (Setup is refused them).
Not ticked: the content detail and compare screens (content is uploaded in the browser). My Account and the
Marble home as Work, Money, Full and an administrator: the account updated, an email added, a task's dialog; the home's
headings and separators now follow the areas the user may open. Not ticked: the event, message, request, scheduled find,
task and expense detail screens not opened.

#### Round 2 browser check of the lead screens

Dec 10, 2026, by the user's decision the lead screens alone were checked in the browser: the qvt client (`/qapps/marble`)
at 1440 × 900 in compact density, as the non-ADMIN demo users (`marble.sell`, `marble.money`, `marble.stock`,
`marble.setup`, `marble.work`, `marble.full`), the screens' main actions taken on demo records (a hold released, an order
approved by its key with its warnings confirmed, a purchase order refused to Sell, a pick, an asset hold released). The
defects it found were fixed and the screens checked again (mr-moqui `plans/archive/MR-Upgrade-Framework.md`, Round 2 browser
check; [impl-r2-browser](impl-r2-browser.md)); a row so checked reads **Browser + TUI (Dec 10)**, Task Summary **Browser
(Dec 10)** (its terminal row waited on the comments' HTML, since fixed). Left: Find Payment's and Find Return's headers
keep the older layout (the New button in a tall box).

#### Round 2 terminal validation (Sell, Buy, Stock)

A row's Validated column reads **TUI (Dec 9)** when its screen had every form, dialog, row and selection action and
transition exercised in the terminal (`moqui tui --agent`, 132 × 43 and 80 × 24) on the demo data as a non-ADMIN member of
its area's group (`marble.sell`, `marble.buy`, `marble.stock`), with another group's user refused it. By the user's
decision the browser check is made only on the lead screens. Rows of these areas left `[ ]` were not fully exercised: the
print screens (a PDF, the browser's), dialogs that need a record the demo data has none of, and the screens with direct
writes still to port ([impl-r2-val-a](impl-r2-val-a.md)).

| Screen | Migrated | Validated |
| --- | :-: | :-: |
| `BasicHandheld/Warehouse` | [x] | [ ] |
| `BasicHandheld/Warehouse/Asset` | [x] | [ ] |
| `BasicHandheld/Warehouse/Asset/ReceiveAsset` | [x] | [ ] |
| `BasicHandheld/Warehouse/Asset/SelectAsset` | [x] | [ ] |
| `BasicHandheld/Warehouse/dashboard` | [x] | [ ] |
| `BasicHandheld/Warehouse/Shipping` | [x] | [ ] |
| `BasicHandheld/Warehouse/Shipping/PickLocationMoves` | [x] | [ ] |
| `email/InvoiceFinalized` | [ ] | [ ] |
| `email/InvoicesPastDue` | [ ] | [ ] |
| `email/OrderPlaced` | [ ] | [ ] |
| `email/ShipmentShipped` | [ ] | [ ] |
| `MyAccount` | [x] | TUI (Dec 9) |
| `MyAccount/Expense` | [x] | TUI (Dec 9) |
| `MyAccount/Expense/EditExpenseInvoice` | [x] | [ ] |
| `MyAccount/Expense/EditExpenseInvoiceItems` | [x] | [ ] |
| `MyAccount/Expense/FindExpenseInvoice` | [x] | TUI (Dec 9) |
| `MyAccount/User` | [x] | TUI (Dec 9) |
| `MyAccount/User/Account` | [x] | TUI (Dec 9) |
| `MyAccount/User/Calendar` | [x] | TUI (Dec 9) |
| `MyAccount/User/Calendar/EventDetail` | [x] | [ ] |
| `MyAccount/User/Calendar/MyCalendar` | [x] | TUI (Dec 9) |
| `MyAccount/User/ContactInfo` | [x] | TUI (Dec 9) |
| `MyAccount/User/ContactInfo/UpdateContactInfo` | [x] | [ ] |
| `MyAccount/User/GitAccess` | [x] | TUI (Dec 9) |
| `MyAccount/User/Messages` | [x] | TUI (Dec 9) |
| `MyAccount/User/Messages/EditMessage` | [x] | [ ] |
| `MyAccount/User/Messages/FindMessage` | [x] | TUI (Dec 9) |
| `MyAccount/User/Messages/MessageThread` | [x] | [ ] |
| `MyAccount/User/Messages/MessageThread/SingleMessage` | [x] | [ ] |
| `MyAccount/User/Notifications` | [x] | TUI (Dec 9) |
| `MyAccount/User/Request` | [x] | TUI (Dec 9) |
| `MyAccount/User/Request/EditRequest` | [x] | [ ] |
| `MyAccount/User/Request/MyRequests` | [x] | TUI (Dec 9) |
| `MyAccount/User/ScheduledFinds` | [x] | TUI (Dec 9) |
| `MyAccount/User/ScheduledFinds/EditScheduledFind` | [x] | [ ] |
| `MyAccount/User/Task` | [x] | TUI (Dec 9) |
| `MyAccount/User/Task/MyTasks` | [x] | TUI (Dec 9) |
| `MyAccount/User/Task/TaskDetail` | [x] | [ ] |
| `MyAccount/User/TimeEntries` | [x] | TUI (Dec 9) |
| `SimpleScreens` | [x] | [ ] |
| `SimpleScreens/Accounting` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Budget` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Budget/BudgetAccountsEntry` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Budget/BudgetReport` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Budget/BudgetVariance` (added in round 3, plan/impl-r3-ledger.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Accounting/Budget/EditBudget` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Budget/EditBudgetItems` (its lines are on `EditBudget` since the MR Upgrade, plan/impl-ledger.md) | [x] | [ ] |
| `SimpleScreens/Accounting/Budget/FindBudget` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/dashboard/OrgInternalSummary` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/FinancialAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/FinancialAccount/EditFinancialAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/FinancialAccount/FinancialAccountStatement` | [x] | [ ] |
| `SimpleScreens/Accounting/FinancialAccount/FinancialAccountTrans` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/FinancialAccount/FindFinancialAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/FindJournal` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/GlAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/GlAccount/EditGlAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/GlAccount/FindGlAccount` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/GlAccount/GlAccountTree` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/Aging` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/EditInvoice` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Accounting/Invoice/EditInvoiceItemDetails` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/EditInvoiceItemOrders` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/EditInvoiceItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/EditInvoiceItemShipments` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Invoice/FindInvoice` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Accounting/Invoice/PrintInvoice` | [x] | [ ] |
| `SimpleScreens/Accounting/Invoice/ReceiptsToBill` (added Dec 11, plan/impl-d11-paths.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Accounting/Invoice/ReceivableStatement` | [x] | [ ] |
| `SimpleScreens/Accounting/Invoice/Statements` (added in round 3, plan/impl-r3-ledger.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Accounting/OrgSettings` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/AcctgPreference` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/AssetTypes` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/FinAcctReasons` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/FinAcctTypes` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/GlAccounts` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/InvoiceTypes` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/ItemTypes` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/PaymentInstruments` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/PaymentTypes` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/OrgSettings/PostingDefaults` (added in round 3, plan/impl-r3-ledger.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Accounting/OrgSettings/TypeDefaults` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Payment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Payment/BankFiles` (added in round 2, plan/impl-r2-stock.md) | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Payment/BankLines` (added in round 2, plan/impl-r2-val-b.md) | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Payment/BulkPaymentCheck` | [x] | [ ] |
| `SimpleScreens/Accounting/Payment/EditPayment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Payment/FindPayment` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Accounting/Payment/PaymentCheck` | [x] | [ ] |
| `SimpleScreens/Accounting/Payment/PaymentDetail` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AccountBalance` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AccountLedger` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/ArAgingSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AssetOnHand` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AssetOnHandSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AssetReceiptTransaction` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AssetStatusByReceipt` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/AssetValuation` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/BalanceSheet` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/CashFlowStatement` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/FinancialRatios` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/IncomeStatement` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/InvoiceAgingDetail` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/InvoiceItemSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/InvoiceReconciliation` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/OrderIssuedInvoiced` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/OrderItemSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/PartnerLedger` (added in round 3, plan/impl-r3-ledger.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Accounting/Reports/PostedAmountSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/PostedBalanceSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/ReportList` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/RetainedEarningsStatement` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/SalesAnalysis` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/SalesInvoiceAnalysis` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/SalesSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/ShipmentPackageSummary` | [x] | [ ] |
| `SimpleScreens/Accounting/Reports/TrialBalance` (added in round 3, plan/impl-r3-ledger.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Accounting/TimePeriod` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/TimePeriod/EditTimePeriod` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/TimePeriod/FindTimePeriod` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/TimePeriod/ViewPeriodGlAccounts` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Transaction` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Transaction/EditTransaction` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Accounting/Transaction/EditTransaction/MoveEntry` | [x] | TUI (Dec 9) |
| `SimpleScreens/Accounting/Transaction/FindTransaction` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Accounting/Transaction/FindTransactionEntry` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Asset` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Asset/AssetCalendar` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetDetail` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Asset/Asset/AssetMaintenance` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetMaintenance/EditAssetMaintenance` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetMaintenance/FindAssetMaintenance` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetMeters` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetParties` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/AssetRegistrations` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/DetailHistory` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/FindAsset` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Asset/Asset/FindSummary` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Asset/FindSummary/PhysicalChange` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Asset/FindSummary/PhysicalQuantity` | [x] | [ ] |
| `SimpleScreens/Asset/Asset/MoveAsset` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Asset/SelectAsset` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/AssetPool` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/AssetPool/EditAssetPool` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/AssetPool/FindAssetPool` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Container` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Container/EditContainer` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Container/FindContainer` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/Container/MoveContainer` | [x] | [ ] |
| `SimpleScreens/Asset/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/EditLots` | [x] | [ ] |
| `SimpleScreens/Asset/PhysicalInventory` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/PhysicalInventory/CountEntry` (added Dec 26, 2026: enter and recount a count's lines) | [x] | [ ] |
| `SimpleScreens/Asset/PhysicalInventory/CountsDue` (added Dec 26, 2026) | [x] | [ ] |
| `SimpleScreens/Asset/PhysicalInventory/EditPhysicalInventory` | [x] | TUI (Dec 9) |
| `SimpleScreens/Asset/PhysicalInventory/FindPhysicalInventory` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category/CategoryTree` (added in round 3, plan/impl-r3-catalog.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Catalog/Category/Content` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category/Content/ContentCompare` | [x] | [ ] |
| `SimpleScreens/Catalog/Category/Content/ContentDetail` | [x] | [ ] |
| `SimpleScreens/Catalog/Category/Content/ContentList` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category/EditCategory` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category/EditProducts` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Category/FindCategory` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Feature` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Feature/EditFeature` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Feature/FindFeature` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/FeatureGroup` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/FeatureGroup/EditFeatureGroup` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/FeatureGroup/FindFeatureGroup` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/Content` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/Content/ContentCompare` | [x] | [ ] |
| `SimpleScreens/Catalog/Product/Content/ContentDetail` | [x] | [ ] |
| `SimpleScreens/Catalog/Product/Content/ContentList` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/EditAssocs` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/EditCategories` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/EditPrices` | [x] | TUI (Dec 9) |
| `SimpleScreens/Catalog/Product/EditProduct` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Catalog/Product/FindProduct` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Catalog/Product/VariantBuilder` (added in round 3, plan/impl-r3-catalog.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Catalog/Search` | [x] | TUI (Dec 9) |
| `SimpleScreens/Customer` | [x] | TUI (Dec 9) |
| `SimpleScreens/Customer/CustomerData` | [x] | TUI (Dec 9) |
| `SimpleScreens/Customer/EditCustomer` | [x] | TUI (Dec 9) |
| `SimpleScreens/Customer/FindCustomer` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility/BoxTypes` | [x] | [ ] |
| `SimpleScreens/Facility/CarrierShipMethods` | [x] | [ ] |
| `SimpleScreens/Facility/EditFacility` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility/EditFacilityLocations` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility/EditFacilityProducts` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility/FacilityCalendar` | [x] | [ ] |
| `SimpleScreens/Facility/FindFacility` | [x] | TUI (Dec 9) |
| `SimpleScreens/Facility/PrintBoxTypes` | [x] | [ ] |
| `SimpleScreens/Gateway` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Payment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Payment/EditPaymentGateway` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Payment/FindPaymentGateway` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Shipping` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Shipping/EditShippingGateway` | [x] | TUI (Dec 9) |
| `SimpleScreens/Gateway/Shipping/FindShippingGateway` | [x] | TUI (Dec 9) |
| `SimpleScreens/HumanRes` | [x] | TUI (Dec 9) |
| `SimpleScreens/HumanRes/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/HumanRes/EditExpenseClaim` (added in round 3, plan/impl-r3-work.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/HumanRes/EditRateAmounts` | [x] | TUI (Dec 9) |
| `SimpleScreens/HumanRes/FindExpenseClaim` (added in round 3, plan/impl-r3-work.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Manufacturing` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/EditRun` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/EditRun/BackflushPreview` (added in round 3, plan/impl-r3-work.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Manufacturing/Run/FindRun` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunConsumed` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunPickDocument` | [x] | [ ] |
| `SimpleScreens/Manufacturing/Run/RunProduced` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunProducts` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunProducts/ConsumeAsset` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunProducts/ConsumeProduct` | [x] | TUI (Dec 9) |
| `SimpleScreens/Manufacturing/Run/RunProducts/ProduceAsset` | [x] | [ ] |
| `SimpleScreens/Order` | [x] | TUI (Dec 9) |
| `SimpleScreens/Order/FindOrder` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Order/OrderDetail` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Order/OrderDetail/EditItem` | [x] | TUI (Dec 9) |
| `SimpleScreens/Order/OrderDetail/ItemReserve` | [x] | TUI (Dec 9) |
| `SimpleScreens/Order/OrderDetail/PromiseItem` (added in round 3, plan/impl-r3-sell.md) | [x] | TUI (Dec 10) |
| `SimpleScreens/Order/OrderDetail/ReturnItem` | [x] | [ ] |
| `SimpleScreens/Order/OrderItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Order/PrintOrder` | [x] | [ ] |
| `SimpleScreens/Order/QuickItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/EditParty` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Party/EditParty/ExpiredContactOther` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/EditParty/ExpiredPostal` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/EditParty/FindDuplicates` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/EditParty/UpdateContactInfo` | [x] | [ ] |
| `SimpleScreens/Party/EditParty/UpdatePaymentMethodInfo` | [x] | [ ] |
| `SimpleScreens/Party/FinancialInfo` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/FindParty` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyAgreements` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyAgreements/EditAgreement` | [x] | [ ] |
| `SimpleScreens/Party/PartyAgreements/FindAgreement` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyCalendar` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyEmails` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyMessages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyProjects` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyRelated` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyRequests` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyTasks` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyTimeEntries` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PartyTimeEntries/EditTimeEntry` | [x] | [ ] |
| `SimpleScreens/Party/PaymentMethod` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PaymentMethod/EditPaymentMethod` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PaymentMethod/PaymentGatewayResponses` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PaymentMethod/PaymentMethodChecks` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PaymentMethod/PaymentMethodFiles` | [x] | [ ] |
| `SimpleScreens/Party/PaymentMethod/PaymentMethodTrans` | [x] | TUI (Dec 9) |
| `SimpleScreens/Party/PaymentMethod/PaymentMethodTrans/CreatePayment` | [x] | [ ] |
| `SimpleScreens/ProductStore` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/EditProductStore` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStore` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStoreCategory` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStoreEmails` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStoreFacility` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStoreParty` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/FindProductStoreSettings` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/EditPromotion` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/FindPromotion` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/PromoCode` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/PromoCode/EditPromoCode` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/PromoCode/FindPromoCode` | [x] | TUI (Dec 9) |
| `SimpleScreens/ProductStore/Promotion/PromoCode/GenerateCodes` (added in round 3, plan/impl-r3-catalog.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/ProductStore/StoreCheckout` (added in round 3, plan/impl-r3-catalog.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Project` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/EditMilestones` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/EditProject` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/EditRepositories` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/EditUsers` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/EditWikiPages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/FindProject` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/GitCommit` | [x] | [ ] |
| `SimpleScreens/Project/MilestoneSummary` | [x] | [ ] |
| `SimpleScreens/Project/ProjectProgressReport` | [x] | TUI (Dec 9) |
| `SimpleScreens/Project/ProjectSummary` | [x] | [ ] |
| `SimpleScreens/Project/ProjectTimeEntries` | [x] | TUI (Dec 9) |
| `SimpleScreens/QuickLookup` | [x] | [ ] |
| `SimpleScreens/QuickSearch` | [x] | [ ] |
| `SimpleScreens/Reports` (added in round 3, plan/impl-r3-reports.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Reports/Dashboard` (added in round 3, plan/impl-r3-reports.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Reports/DashboardEditor` (added in round 3, plan/impl-r3-reports.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Reports/Dashboards` (added in round 3, plan/impl-r3-reports.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Request` | [x] | TUI (Dec 9) |
| `SimpleScreens/Request/EditRequest` | [x] | [ ] |
| `SimpleScreens/Request/EditRequest/RequestCommentNested` | [x] | [ ] |
| `SimpleScreens/Request/EditRequest/RequestCommentReply` | [x] | [ ] |
| `SimpleScreens/Request/EditRequest/RequestCommentUpdate` | [x] | [ ] |
| `SimpleScreens/Request/EditRequestItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Request/EditTasks` | [x] | TUI (Dec 9) |
| `SimpleScreens/Request/EditUsers` | [x] | TUI (Dec 9) |
| `SimpleScreens/Request/EditWikiPages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Request/FindRequest` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Return` | [x] | TUI (Dec 9) |
| `SimpleScreens/Return/AddOrderItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Return/EditReturn` | [x] | TUI (Dec 9) |
| `SimpleScreens/Return/EditReturnItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Return/FindReturn` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Search` | [x] | [ ] |
| `SimpleScreens/Shipment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipment/FindShipment` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Shipment/PackageTracking` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipment/PurchasesToReceive` (added Dec 11, plan/impl-d11-paths.md) | [x] | TUI (Dec 11) |
| `SimpleScreens/Shipment/ShipmentByPackage` | [x] | [ ] |
| `SimpleScreens/Shipment/ShipmentDetail` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Shipment/ShipmentDetail/ItemReserve` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipment/ShipmentDetail/ReceiveItem` | [x] | [ ] |
| `SimpleScreens/Shipment/ShipmentDetail/UpdateItemAsset` | [x] | [ ] |
| `SimpleScreens/Shipment/ShipmentInsert` | [x] | [ ] |
| `SimpleScreens/Shipment/ShipmentItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipment/ShipmentPack` | [x] | [ ] |
| `SimpleScreens/Shipment/ShipmentPackages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipment/ShipmentPick` | [x] | [ ] |
| `SimpleScreens/Shipping` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/dashboard` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PackShipment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PackShipment/PackItems` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PackShipment/PackPackages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PackShipment/PackSummary` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PackShipment/PackSummary/ShipmentRates` (PackCompleted replaced by Complete Pack and Rates & Labels, plan/impl-stock.md) | [x] | [ ] |
| `SimpleScreens/Shipping/Picklist` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/AddOrder` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/AddShipment` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/BulkPicklist` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/FindPicklist` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/PicklistDetail` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/Picklist/ShipmentLoadPick` | [x] | [ ] |
| `SimpleScreens/Shipping/Picklist/ShipmentLoadPickAndPack` | [x] | [ ] |
| `SimpleScreens/Shipping/PickLocationMoves` | [x] | TUI (Dec 9) |
| `SimpleScreens/Shipping/PickLocationMoves/QuickMove` | [x] | [ ] |
| `SimpleScreens/SimpleReport` | [x] | [ ] |
| `SimpleScreens/SimpleReport/EditReport` | [x] | [ ] |
| `SimpleScreens/SimpleReport/EditReport/FieldList` | [x] | [ ] |
| `SimpleScreens/SimpleReport/FindReport` | [x] | [ ] |
| `SimpleScreens/SimpleReport/QuickViewReport` | [x] | [ ] |
| `SimpleScreens/SimpleReport/ViewReport` | [x] | [ ] |
| `SimpleScreens/Supplier` | [x] | TUI (Dec 9) |
| `SimpleScreens/Supplier/EditSupplier` | [x] | TUI (Dec 9) |
| `SimpleScreens/Supplier/FindSupplier` | [x] | TUI (Dec 9) |
| `SimpleScreens/Survey` | [x] | [ ] |
| `SimpleScreens/Survey/EditSurvey` | [x] | [ ] |
| `SimpleScreens/Survey/Fields` | [x] | [ ] |
| `SimpleScreens/Survey/FindSurvey` | [x] | [ ] |
| `SimpleScreens/Survey/ResponseDetails` | [x] | [ ] |
| `SimpleScreens/Survey/Responses` | [x] | [ ] |
| `SimpleScreens/Survey/ResponseStats` | [x] | [ ] |
| `SimpleScreens/Task` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditRelated` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditRequests` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditSource` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditTask` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditTimeEntries` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditUsers` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/EditWikiPages` | [x] | TUI (Dec 9) |
| `SimpleScreens/Task/FindTask` | [x] | Browser + TUI (Dec 10) |
| `SimpleScreens/Task/TaskSummary` | [x] | Browser (Dec 10) |
| `SimpleScreens/Task/TaskSummary/TaskCommentNested` | [x] | [ ] |
| `SimpleScreens/Task/TaskSummary/TaskCommentReply` | [x] | [ ] |
| `SimpleScreens/Task/TaskSummary/TaskCommentUpdate` | [x] | [ ] |
| `SimpleScreens/Wiki` | [x] | TUI (Dec 9) |
| `SimpleScreens/Wiki/EditWikiBlog` | [x] | [ ] |
| `SimpleScreens/Wiki/EditWikiPage` | [x] | TUI (Dec 9) |
| `SimpleScreens/Wiki/EditWikiSpace` | [x] | TUI (Dec 9) |
| `SimpleScreens/Wiki/ViewWikiPage` | [x] | [ ] |
| `SimpleScreens/Wiki/wiki` | [x] | TUI (Dec 9) |
| `SimpleScreens/Wiki/wiki/WikiCommentNested` | [x] | [ ] |
| `SimpleScreens/Wiki/wiki/WikiCommentReply` | [x] | [ ] |
| `SimpleScreens/Wiki/WikiBlogs` | [x] | TUI (Dec 9) |
| `SimpleScreens/Wiki/WikiCompare` | [x] | [ ] |
| `SimpleScreens/Wiki/WikiSpaces` | [x] | TUI (Dec 9) |
| `ssstatic` | [ ] | [ ] |

## Remaining acceptance work / limits

- In-process specs disable authorization around individual features. Neither those specs nor the explicitly granted browser smoke establish a full production role/organization-isolation/CSRF policy.
- The wiki and content compare screens now render the server-side diff and are covered by a wiki feature in `SimpleScreensRender`; the diff display has not been exercised in a browser. No external diff library remains.
- Shipment scan-receive's native dialog integration is syntax/lint checked, not end-to-end scanned/received in-browser; the available shipment fixture was already ineligible.
- Organization preference mutation and every dialog/AJAX/transition/client widget have not been exhaustively exercised.
- HTML-print content and an actual order PDF are verified, **not pixel/FOP pagination parity or physical check-stock alignment**. CSS retains check/card coordinates and table headings; general FO repeated running regions/page citations are not fully equivalent. Private `component://`/`content://` logo/signature URIs may need browser-resolvable/data URLs. Test every deployed custom print layout and printer.
- The migration is committed and pushed (first pass 2026-10-16, then the commits above), but there is no release or tag; reproducibility rests on the component and the MR-Moqui host at matching revisions. The Git screens need the framework's optional git feature.

## Evidence

The first validation's logs were under `/tmp/mrss-*` and are gone. The 2026-10-23 run: `target/debug/moqui test mr-mantle mr-marble` (log `/tmp/mrss-now.log`, not retained), `moqui lint --groovy runtime/components/addon/mr-marble` and `moqui lint --screens`. Reproduction commands and dependency requirements are in `test/README.md`.

# Marble ERP

Merged from the mr-marble repository, as it was there.

## mr-marble migration — 2026-10-17

MR-Moqui port of `moqui/MarbleERP` at `dfbea90`. Repository: https://github.com/moqui/mr-marble (master); upstream remains https://github.com/moqui/MarbleERP. The component name stayed **MarbleERP** until the 2026-10-25 merge into mr-marble, preserving component locations, authorization artifacts and `/apps/marble` mounting. `/qapps/marble` also works.

### Work performed

1. Cloned upstream unchanged and pushed that history first. `MIGRATION-INVENTORY.md` freezes the original component lint: 3 XML files, 47 expression sites, 30 parse failures, 28 flagged sites. Whole-runtime screen lint initially had 29 parse failures. `linkCondition` data attributes are not covered by that lint, so they were inspected and tested separately.
2. Used a disposable runtime under `/tmp` with components/base, mr-mantle, mr-marble and this component. Built the current framework with `cargo build -p moqui`.
3. The pristine load stopped at the Java-only `moqui-fop` dependency. Removing that dependency was necessary before the pre-conversion load could pass. Print content now comes from mr-marble's HTML-print replacements and MR-Moqui's Chromium PDF path, not FOP.
4. Mechanical conversion rewrote 26 parameter maps and one data-link Elvis expression in two files. Parse failures fell from 30 to 3. Converter output is committed separately from the hand port.
5. Hand ported `orgPartyRoles*.partyId` to `map`, the inline FreeMarker organization chooser to the fancy dialect, and the two stored party-link role conditions to JavaScript `some`. Replaced the chooser's jQuery/Bootstrap dropdown/tooltip with native `details` and DOM relocation. Organization names are HTML-escaped and IDs URL-encoded.
6. Added `test/MarbleScreens.spec.js` (since merged into `test/acceptance/SimpleScreensRender.spec.js`, the one Marble html sweep) and the Chromium smoke, now `test/client/BrowserSmoke.spec.js`.

Marble owns only its shell and dashboard; most ERP screens are mounted from SimpleScreens. No Mantle business services were copied into this component. Authorization data and the `MANTLE_ACTIVE_ORG` filters are retained unchanged; no global bypass or new user grant was added.

### Validation

- Component lint: **0 parse failures, 0 flagged sites**; one inline fancy body compiled.
- Whole-runtime screen lint: **0 parse failures**; 31 existing flagged sites in components/base/SimpleScreens, plus eight legacy print-location compatibility adapters. These are not Marble findings.
- `screen-port-scan.py` for Marble: no candidates. All component XML passes `xmllint --noout`.
- Fresh all-data load with entity ECAs enabled: **8,359 records, 571 tables created, zero table/data errors, exit 0**. Marble's setup file loads 26 records. Reloading all demo data onto an already populated database is not an idempotency test: upstream's immutable AssetDetail records can fail on the second load, while the loader continues to other files.
- Final full run: **429 features passed, 0 failed/ignored/skipped, 46 specs** (344 Mantle, 67 SimpleScreens, 18 Marble). Marble includes discovery of parameter-free mounted pages, populated customer/supplier/order/invoice/payment/report pages, order/invoice printing, chooser states, stored role conditions for null/empty/mixed roles, and wiki-link expansion.
- Core unit suite: **940 passed, 0 failed, 1 ignored**.
- Real authenticated Chromium: HTML dashboard/customer/supplier/order/invoice/payment, organization select/clear through the existing preference transition, QVT dashboard/order, SVG barcode and actual order PDF. **Zero uncaught exceptions and zero HTTP failures.** Extracted PDF text contains Biziwork Retail, Demo Product One-One and `$23,795.00`. Dashboard screenshot inspected.

Evidence from this run (local, not portable fixtures): `/tmp/mrmarble-final-tests.log`, `/tmp/mrmarble-final-junit`, `/tmp/mrmarble-clean-load.log`, `/tmp/mrmarble-core-tests.log`, `/tmp/mrmarble-browser-results.json`, `/tmp/mrmarble-dashboard.png`, `/tmp/mrmarble-order.pdf` and `/tmp/mrmarble-order.txt`.

### Required framework support

Use the current MR-Moqui source and the ported mr-marble, not an older release binary or upstream SimpleScreens. This was validated with mr-mantle `14d327b`, mr-mantle `50be8e3`, and the in-progress mr-marble migration based on `2c1ba93` (its migration and supporting framework edits were already present locally).

Chromium found a framework gap that socketless/main-thread tests did not: an OrderDetail shipment include under the full Marble app shell exceeded a nested engine's 256 KiB script budget. Merely increasing the outer script budget did not fix it. Request workers now reserve an 8 MiB native stack, with a shared 4 MiB script budget that nested request engines may use from the remaining allowance. Non-request/service worker budgets are unchanged; minimum remaining stack and script-depth guards remain. A unit regression verifies that request script recursion fails with a script error rather than overflowing the worker. The full suite and authenticated browser smoke were rerun after this fix. See `plans/MarbleERPMigration.md` in MR-Moqui.

### Reproduce

See `test/README.md` for the isolated-runtime setup and commands. Test specs disable authz only around their features and restore it afterward; Chromium used the existing demo administrator with normal authorization enabled. The server is stopped after the smoke; this migration does not leave an app server running.

### Acceptance limits

Passing is not exhaustive role/organization isolation, CSRF, every business transition or every browser interaction. QVT was exercised on dashboard and order, not every mounted screen; organization select/clear was exercised in HTML. Wiki discovery exclusions still require page/space fixtures. Search-link expressions are tested against stored records, not a new exhaustive search-index/browser fixture. The upstream Marketing dashboard item has no mounted screen and remains unavailable. Physical check alignment, all external templates, FOP pagination parity, scanner hardware and production data upgrade behavior are not certified. Existing SimpleScreens acceptance limits still apply.
