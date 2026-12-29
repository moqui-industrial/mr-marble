# mr-marble tests

Run from the MR Moqui repository root with a current build. `test/` is the regression suite, of which the specs of what
changed run while working and before a commit, and all of it in `./moq test-apps`, once at the end of a batch or work session; `acceptance/` is the acceptance suite, the screen sweeps, run with `./moq accept`
on a schedule, before a release, when asked, or after adding or changing one of its specs (the two suites:
`docs/Build-Test.md` in MR Moqui). Select both `mr-mantle` and `mr-marble`: the screen specs depend on eight Mantle
flow specs (AccountingActivities, AssetReservationMultipleThreads, OrderProcureToPayBasicFlow, OrderToCashBasicFlow, OrderToCashTime, ReturnToResponseBasicFlow, WorkPlanToCashBasicFlow and RestApiTests), which supply
the pinned orders 55400/55401, invoices 55100/55400/55900, financial accounts and worker credentials the screens
assert. Do not remove a dependency without replacing its fixtures.

```sh
moqui test mr-mantle mr-marble --keep --junit <dir>                       # the regression suite on a fresh fixture
./moq test mr-marble --spec OrderRoleFilters
./moq test mr-marble -D mrss_screen_report=<file.md> --acceptance --spec ScreenReport
./moq accept mr-mantle mr-marble                                          # the acceptance suite: the sweeps
moqui test mr-mantle mr-marble --acceptance --spec SimpleScreensRender    # one sweep and its flow specs
```

**Do not use `--db existing` against valuable data**: specs create orders, payments, messages, tasks, time entries and
authentication factors, and re-running fixture specs in a used database collides on IDs. To test outside the default
runtime, set `MOQUI_RUNTIME` to a directory with `conf/`, a `components/base` link and `component/` links to mr-mantle
and mr-marble.

## Server specs

The acceptance suite (`acceptance/`) holds the screen sweeps, one per app per mode (`docs/Build-Test.md` in MR Moqui,
Rendering screens in tests), and the targeted renders and fixtures beside them:

- `MyAccountScreens`: My Account's sweep: worker renders and real message, event, task and time-entry transitions;
  single-use authentication codes.
- `SimpleScreensRender`: Marble's html sweep, under Marble's own root (`marble.xml`, `/apps/marble`): the dashboard and
  Organization screen, every parameter-free screen but its listed exclusions (each with its reason), then populated
  customer, supplier, party, catalog, store, order, shipment, asset, invoice, payment, financial-account, budget,
  posting-default and financial-report screens; search and autocomplete JSON; SalesSummary over flow data (dated January
  2 of next year so this year's orders count in any time zone); wiki versions; Marble's stored search links. Print
  content is checked through the legacy `renderMode=xsl-fo` alias and the HTML-print replacements. The SimpleScreens
  screens Marble does not mount (Search, QuickLookup) are not rendered. It restores the user's
  active-organization preference.
- `GitScreens`: the git screens of projects and tasks, My Account's Git Access and the tools repository detail (needs
  the `git` feature).
- `MoneyWalkData`: the organization, Money users and records of the money walks below (also the client suite's fixture).
- `ScreenReport`: lists every screen with whether the Marble sweep's discovery reaches it (or excludes it, or Marble does
  not mount it), a targeted spec or the browser smoke, and its companion files; ignored unless `mrss_screen_report` names
  the file. The checklist in `../plan/MIGRATION-STATUS.md` is ticked by hand.

The regression suite (`test/`):

- `ProjectSummarySource`: `Project/ProjectSummary.xml` shows its percents and budgets as numbers.
- `ClientAccess`: the **test-only** grant the client specs' server needs (below).
- `MarbleAccess`: with artifact authorization on, a `MarbleErpFull` user who is not in `ADMIN` holds the group's Mantle
  permissions and opens the app (a user in no Marble group is refused); a `MarbleErpSell` user opens Sell's areas and is
  refused a Money screen; each group's bundle carries exactly its grants, and the posted-ledger tools are Full's, never
  Money's; the deprecated `MarbleErpAdmin`'s grants are exactly Full's, its bundle disabled, and its member passes what
  the Full user passes. The posted-ledger rule is Mantle's own spec (`test/ledger/PostedLedgerEdit` in mr-mantle).
- `OrderRoleFilters`: evaluates `FindOrder.xml`'s two OrgInternal `econdition ignore` expressions for ten `orderType`
  values against Java's case-insensitive sales/purchase behavior.
- `CoEditForms`: each form that names an entity to be filled in together (`co-edit`) is of a watched entity, with its key and a page
  that names a record and shows who has it open, read from the screens.
- `ScreenDocuments`: Find Order's menu data lists its help documents (Mantle's order references) with their titles,
  and its `screenDoc` renders one as HTML.
- `MessageRecipient`: My Account's message with no To party names no recipient ("to null" before).
- `WikiPage`: a wiki page renders through `render#WikiPage` (its HTML cleaned, not a template, by `v-html` in qvt),
  a request's `pageLocation` is ignored, a comment's text is encoded, and a markdown page reaches the terminal as one
  markdown node with its id.
- `PrintTemplate`: a print screen renders its own template, never a request's `templateLocation`.
- `MyAccountRecords`: as a My Account user who is not ADMIN, a post naming another party's contact information,
  message, time entry, request content or expense invoice changes none of them, and their message does not render.
- `MyAccountUpdate`: My Account's `updateUser` changes only the caller's account, whatever `userId`, `userId_0` or
  `username` the post names.
- `LinkTargets`: every link, form and drop-down of Marble's, My Account's and the handheld's screens names a screen or a
  transition that is there (the framework's `test/LinkReader.js`); one that names nothing would be drawn disabled.
- `CreateDialogValues`: New Request's initial status and New Product's name are not taken from the find's parameters.
- `LookupDocumentType`: the party and product lookups search the app's own party and product documents, whatever
  `documentType` a request names; Quick Search (html) offers no message or wiki page type.
- `ProductContentLocation`: Catalog's New by Location makes a product content row through Mantle's
  `create#ProductContent`, so a description outside the product's content folder is refused; an image by URL is made.
- `RecordCodes`: as a `MarbleErpSell` user with authorization on, the palette's record codes (`so <id>`, `so`, `so <name>`, a
  bare id) answer the order, its find and the filtered find, never another organization's order nor an area the user is
  not given (`iv`); the Organization screen's Choose sets the active organization and refuses another one.
- `RequestCaseNotes`: as `MarbleErpWork` users, the request's and the task's comments of a support case: the whole conversation
  for a member of the queue's service team, what was said with the customer and their own notes for a colleague.
- `FindOrderQueues`: Find Order's queues (the seeded saved finds with `template/order/OrderQueues.js`) each find their spec
  orders, late and delivered-not-billed included; the quick filter by id (an `_` itself), their ref and party name; one qvt
  render (the queues, the part-level selection, the peek key); the selection's actions on order parts (a refused status, a
  Send of a sales order refused, one part of two held alone).
- `CoachHouse`: what the town of mr-three is told of Find Order's queues, as `marble.buy`, `marble.sell` and `marble.stock`
  (each theirs alone), the same numbers as Find Order has, and that what the files of the mod name is there.
- `OrderDetailActions`: Order Detail's Hold dialog holds through `hold#Order` with its type and reason (none refused), one html
  render while held (band, keys, the hold's box, Price From), Release with a comment then Approve; a row's entered price needs
  its reason, the entry row's line keeps it; Find Order's New dialogs make a purpose-bound sales order, quote and purchase order.
- `ListPresets`: every Marble preset names a list of its screen and that list's fields, listed for ADMIN and the full
  group; the selected-row actions of Find Return and Find Request, one done and one refused by status each.
- `ListAccess`: as a `MarbleErpSell` and `MarbleErpWork` user with authorization on, Find Order's selection approves the
  user's organization's order and answers another organization's not found; Find Request's answers a hidden HR case not
  found; a queue's count leaves the other organization's order out.
- `MoneyRecords`: Edit Invoice's status change posts the page's `lastUpdatedStamp` (a stale one refused), the bill
  dialog is `import#Bill` (a repeated supplier reference refused) and a bill's Approve `approve#Payable`, Edit Payment's
  settlement previews and applies one payment across two invoices with a write-off; one html render of Edit Invoice.
- `ReportScope`: as a `MarbleErpMoney` user of one organization with authorization on, Quick Aging's read, the aging,
  inventory valuation and invoice reconciliation reports (Mantle's) and the sales summaries' organizations answer that
  organization's invoice, payment and stock, never another's (Marble's `MARBLE_USER_ORG` filters; Mantle's report
  scope); one html render each of Inventory Valuation (a day before a revaluation, at that day's cost), AR Aging Summary
  and Invoice Reconciliation.
- `CatalogPrices`: as a `MarbleErpSetup` user with authorization on, a price changes from a date with its reason through
  `replace#ProductPrice`, a correction with a stale revision is refused, Find Product's Change prices is reviewed with
  nothing changed and applied row by row on Price Change, a draft is activated from Edit Product (one qvt render), and a
  product with no status past its discontinuation date is Discontinued in Find Product.

Tests disable authz around features, but for `MarbleAccess`, `RecordCodes`, `ListAccess` and `ReportScope`, which check it. Passing does not establish production
authorization, organization isolation, CSRF enforcement, every browser interaction or physical printing.

A spec that switches users does it with its own `signIn` (`ec.user.internalLoginUser`), not the testkit's `login`, which
checks the password and writes the login history on each call (16 ms or more). The internal login skips what only a
password sign-in does: no recent sign-in mark (so `require#RecentAuth` refuses it with authorization on), no second
factor, lock window or `ipAllowed` check, no login history, no clearing of a lock or `hasLoggedOut`. A spec that checks
any of these signs in with `login`.

## Client specs

`test/client/` holds specs that run outside the server against a running one, in headless Chromium
(`docs/dev/JS-Test-Client.md` in MR Moqui). `--serve` starts the server `test/client/suite.js` declares, runs the specs
and stops it:

```sh
moqui test-client mr-marble --serve                     # the regression suite: BrowserSmoke
moqui test-client mr-marble --serve --acceptance --spec FindScreens --param screen=Order/FindOrder --headed
```

The server is a child `moqui test mr-mantle mr-marble --spec <the eight Mantle flows>,ClientAccess --db snapshot
--serve` on a scratch runtime (the acceptance suite's adds SimpleScreensRender). `ClientAccess.spec.js` grants john.doe's ADMIN group the app, and `test/MoquiConf.xml` mounts it at
`/apps/SimpleScreens`; both merge into `moqui test` runs only, never into `data/` or the component's conf. Against a
server of your own with disposable data, load that grant there (`moqui test mr-marble --spec ClientAccess --db
existing`) and pass `--server <url>`; `--param user=` and `--param password=` override the local demo credentials.

- `BrowserSmoke` (the regression suite's one walk): customer, order, invoice, payment and My Account pages; the
  organization chip and screen (select Biziwork Retail, then clear it); PrintOrder 55400 with its SVG barcode and a PDF. It changes
  the demo user's active organization, so use disposable data.
- `MoneyBillWalk`, `MoneySettlementWalk` (in `acceptance/client/`): the lead tasks "enter and approve a bill" and "apply a
  payment across invoices", each in the browser and in the terminal at 132 x 43 (`agent-apps` over the server's SSH
  listener, which the suite turns on), as the Money users of `acceptance/MoneyWalkData`.
- `FindScreens` (in `acceptance/client/`): a row for every `Find*.xml` with a list, Find Options and no required
  parameter (or the one `--param screen=` names), checking the page, the list and overflow. It is a layout smoke, not a
  check of rows.
- `OrderHoldWalk`, `OrderChangeWalk`, `OrderHoldTerminal`, `OrderChangeTerminal` (in `acceptance/client/`): the order lead
  tasks, hold and release, change an order (the entry row; propose, approve by another user, apply), as `MarbleErpSell` and
  `MarbleErpBuy` users of `acceptance/OrderLeadTaskFixtures`, in Chromium and over SSH's `agent-apps` at 132x43 (the suite's
  server turns its SSH on).

Every row fails on page problems (uncaught exceptions, console errors, HTTP 400 and up, render errors), leaving
`failed-<feature>-<n>.png` and `.txt`. Output goes to `runtime/tmp/test-client/<time>-<pid>/` or `--out <dir>`. With no
Chromium found the browser features skip; `--fail-on-skip` makes that a failure for CI.

## Load script

`test/load/OrderToCash.load.js` walks a sales order through the Marble ERP screens (create, place, approve, print, ship,
pick, pack, pay), the same walk on MR Moqui and on a Java MarbleERP so the results compare (`docs/tools/Load-Runner.md` in MR
Moqui; the walk is section 11 of its `plans/archive/LoadRunner.md`). Run it against a server on `conf/MoquiLoadTestConf.xml` with the demo data:

```sh
./moq run -c conf/MoquiLoadTestConf.xml -p 8090                         # in another terminal
./moq test-load mr-marble --script OrderToCash -p 8090 [--param pdf=false] [--users 10 --iterations 5]
moqui test-load --compare <java>/result.json <mr>/result.json
```

The acceptance spec `acceptance/client/OrderToCash.spec.js` runs it with two users once each and checks the orders,
shipments and invoices it made.

## Lint

```sh
moqui lint --groovy runtime/components/addon/mr-marble
moqui lint --screens <report.txt>
```
