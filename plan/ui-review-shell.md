# Marble ERP — UI review: Shell

Menu entries under `/qapps/marble`: the root and its dashboard, Organization, QuickCreate, QuickSearch, Reports, the hidden
QuickViewReport and SimpleReport, and mr-boss's Chatter and RecordFiles. The inventory and activities were checked
against mr-marble `7630ed35` on December 11, 2026.

## 1. Scope and setup

The shell is what every area shares: the home, the active organization, record codes and palette actions, go-to keys,
quick create, the palette's full results page, peek and `[`/`]` as the shell provides them, the reports (D8) and BOSS's
record panels (D4). The screens the shell opens belong to their area files: [Sell](ui-review-sell.md),
[Buy](ui-review-buy.md), [Stock](ui-review-stock.md), [Make](ui-review-make.md), [Money](ui-review-money.md),
[Work](ui-review-work.md), [Setup](ui-review-setup.md) and [My Account](ui-review-my-account.md). A finding on a record
screen's own content goes to its file; a finding on how the shell reached it stays here.

- **Actors.** `marble.full` first, then each area's demo user for what its group is offered (`marble.sell`, `marble.buy`,
  `marble.stock`, `marble.make`, `marble.money`, `marble.work`, `marble.setup`). For SHL-09, prepare as `john.doe` two
  disposable users, each a person with a user account (password `moqui`) and an agent of Ziziwork Retail
  (`PrtAgent` to `ORG_ZIZI_RETAIL`): one in `MarbleErpSell` and `BOSS_USERS`, one in `MarbleErpFull` and `BOSS_USERS`. They are
  like mr-boss's [MarbleRecordPanels](../../mr-boss/test/Shared/MarbleRecordPanels.spec.js) user `SPEC_MRP_BOSSY` (an agent of
  that spec's own organization, so not reused); `marble.full`, in no BOSS group, is the refusal. `john.doe` also admits a dataset for SHL-07's admitted branch (Tools › Datasets), never acts.
- **Records.** Sales order 55500 (Ziziwork Retail Store to Joe Public, shipped and invoiced by OrderToCashBasicFlow),
  purchase order 55400 (Ziziwork Retail from Ziddleman & Sons, received by OrderProcureToPayBasicFlow), return 55700
  (ReturnToResponseBasicFlow), the `ODW_*` orders of [OrderLeadTaskFixtures](../test/acceptance/OrderLeadTaskFixtures.spec.js),
  customer `CustJqp`, supplier `ZiddlemanInc`, product `DEMO_1_1`, facility `ZIRET_WH`, and Mantle's shipped `mantle-sales`
  dashboard. Another organization's record: the purchase order named `SPEC_RPW terminal walk` of `SPEC_RPW_ORG`
  ([ReceivePurchaseWalk](../test/acceptance/ReceivePurchaseWalk.spec.js)); look up its id as `john.doe`.
- **References.** [RecordCodes](../test/RecordCodes.spec.js) (codes and the Organization screen's `choose`),
  [MarbleAccess](../test/MarbleAccess.spec.js) (the home's pins, Reports by group), [RecordPeek](../test/RecordPeek.spec.js),
  the client [BrowserSmoke](../test/client/BrowserSmoke.spec.js) (the chip), and the user guide
  [Codes and keys](../docs/Codes-and-Keys.md), which the Keys lines follow.

## 2. Activities

### SHL-01 — Start the day from the home

- **Start.** `marble.full`, no active organization, with a saved find of their own (save Find Order's Held queue from Find
  Options) and a few records opened (two orders and `CustJqp`); then `marble.sell` and `marble.make` the same way.
- **Actions.** Open `/qapps/marble` (the root opens `dashboard`). Read My finds (each pin with its count), Recent, the
  counts beside the search (Sales placed, approved, held; Requests) and the flow map. Follow a pin, a recent record, a count
  and a flow-map link, then return with `g d`. Search from the home's search box (it goes to QuickSearch). Open the menu,
  which starts closed, and read its groups: Sell, Buy, Stock, Make, Money, Work, Setup, Reports.
- **Expected result.** A pin's count is the rows its list shows the same user; a recent record opens its screen; a count
  matches Find Order with the same statuses. `marble.sell`'s home and menu show only Sell's areas and Reports, with no
  heading or separator left alone; `marble.make`'s only Make's.
- **Recovery.** A pin of a list the user may not open is left out. With an active organization that excludes a recent
  record (choose Ziziwork Sales after opening a Retail order), the record is left out. The flow map links Reports (the
  report screens, D8) under Accounting – Financial Reports (Accounting's reports): Reports shows for `marble.sell` and not
  for `marble.make`, Financial Reports for neither; the flow map has no Custom Reports, Report Builder or Marketing link
  (SHL-08). A user with no saved find and no recent record sees the flow map alone.
- **Keys.** `g d`; Tab to a pin or recent record and Enter; F1 or `?` for the screen's keys.
- **Terminal.** `moqui tui --user marble.full --path /apps/marble`: pins, recent records and the flow map at 132 × 43, F9 for
  the menu; the first screen at 80 × 24.

### SHL-02 — Work in one organization, then all of them

- **Start.** `marble.sell` (Ziziwork Industries and its child organizations), no active organization; a second browser tab
  of the same user on Find Order.
- **Actions.** The header chip reads "All organizations"; open it, Choose Ziziwork Retail. The chip shows ZIRET; Find Order,
  its queue counts and `so ODW_HOLD_SO` show Retail's records. Choose Ziziwork Sales: `so ODW_HOLD_SO` answers nothing and
  Find Order lacks it. All organizations clears the chip. Reach the screen again from the palette's "Choose active
  organization" and from `g O`.
- **Expected result.** The choice reaches the second tab (the chip is pushed to the user's shells); Marble's lists, queue
  counts and record codes follow it.
- **Recovery.** A GET of `Organization/choose` naming another of the user's organizations leaves the choice unchanged; an
  organization not the user's (`SPEC_RPW_ORG`, posted by hand) is refused; All organizations is disabled while none is
  chosen.
- **Keys.** `g O`, Up and Down to a row, Enter chooses.
- **Terminal.** No chip in the terminal: `g O` or the palette action, Enter on a row chooses; check the lists follow at
  132 × 43, the screen at 80 × 24.

### SHL-03 — Open records by code and id from the palette

- **Start.** `marble.sell`, then `marble.buy`, `marble.money`, `marble.stock`, `marble.setup`, `marble.work` and
  `marble.make`, each with the kinds of their own areas.
- **Actions.** Ctrl+K (⌘K), then: `so 55500` and Enter; `so` (the find); `so joe` (Joe Public's sales orders, then the find
  with the text); `rt 55700`; `cu joe`; a bare `55500`; `po 55400`; More on a code's last row (Quick Search with the value).
  As `marble.buy`: `po 55400`, `su zidd`. As each other user, a code of their own areas from the
  [table](../docs/Codes-and-Keys.md#record-codes) (`pr DEMO_1_1` and `pt joe` as `marble.setup`, `fa ZIRET_WH` as
  `marble.stock`, `iv joe` as `marble.money`, `pj` and `tk` as `marble.work`, `rn` as `marble.make`). Type `>` for the
  palette actions alone and run "Find suppliers" and "Dashboards".
- **Expected result.** Marble's rows come first while Marble is the current app; Enter opens the first row; a code's last row
  is its find; the record opens on its own screen.
- **Recovery.** `so 55400` (a purchase order) gives no `so` row while `po 55400` does; `iv joe` as `marble.sell` answers
  nothing (no Accounting); the `SPEC_RPW terminal walk` order's id, by `po` and bare, answers nothing; an unknown code
  (`zz 1`) answers nothing; `fn` has no demo record. From My Account (`/qapps/my`), `= so 55500` narrows to Marble's rows.
- **Keys.** Ctrl+K or ⌘K, the text, Down, Enter, Esc.
- **Terminal.** The palette (Esc in Modern): the same codes, the server's groups after the terminal's own rows; at 80 × 24
  the rows are readable.

### SHL-04 — Go to a list by keys and walk its records

- **Start.** `marble.full` at 1920 × 1080 and 1280 × 800; `marble.sell` for a key of an area it lacks.
- **Actions.** Press each go-to key of the [table](../docs/Codes-and-Keys.md#go-to-keys) in turn (`g o`, `g i`, `g p`,
  `g s`, `g k`, `g e`, `g c`, `g u`, `g r`, `g a`, `g f`, `g n`, `g l`, `g x`, `g y`, `g j`, `g t`, `g q`, `g w`, `g m`,
  `g d`, `g O`); `?` lists them. On Find Order focus a row: the peek opens beside the list, Up and Down walk it; Enter opens
  the record; `[` and `]` go to the previous and next of the page, the header saying where (`3 of 50`); go past the page's
  last row; sort the list again. Repeat the peek on the other peek lists: Find Invoice, Find Payment, Find Shipment, Find
  Product, Find Party, Find Customer, Find Supplier, Find Return, Find Task.
- **Expected result.** Each key opens its list. A peek shows the header band, status actions and lines without side boxes,
  and keeps the danger boxes (an order's customer note, a shipment's hold note). Past the last row a message says so; a
  new sort ends the walk.
- **Recovery.** `g i` as `marble.sell`: note whether it is absent or refused with a reason. A `g` typed in a text field is a
  letter. Under 1280 px no peek. With mr-boss installed, `g c` is Marble's Customers here and Commons' `g h` and `g v` still
  work.
- **Keys.** As above, plus Space to select and `f` for the list's find.
- **Terminal.** `g` waits three seconds and lists the choices on the message line; `/` opens the path prompt; Enter opens a
  row (Right in Classic); `[` and `]` with the title line saying where; note whether a peek is drawn.

### SHL-05 — Create a record from any screen

- **Start.** `marble.full` on Edit Customer `CustJqp`, Edit Supplier `ZiddlemanInc`, Edit Party of a client and the Project
  Summary of a project; then `marble.sell`, `marble.buy`, `marble.money` and `marble.work` on any screen.
- **Actions.** `+` in the header (or `c`): the kinds offered. On Edit Customer, New sales order is prefilled with Joe Public:
  create it. On Edit Supplier, Purchase order, Bill and Outgoing payment are prefilled with Ziddleman & Sons. On Edit Party,
  Project's client; on Project Summary, Task's project. Run the same dialogs from the palette actions ("New sales order",
  "Receive payment").
- **Expected result.** Each group is offered its areas' kinds (the Order group holds both order kinds; Accounting's four
  are Money's and Full's). Create opens the new record.
- **Recovery.** A kind Mantle refuses to the group (`marble.sell`'s Purchase order: `create#PurchaseOrder` needs
  `PURCHASE_ORDER_EDIT`; `marble.buy`'s Sales order: the sales create needs Sales' order edit): the refusal shows in the
  dialog with its reason and nothing is made. An empty required field is refused; Esc makes nothing; note what
  a second click of Create does.
- **Keys.** `+` or `c`, the first field focused, Enter creates, Esc.
- **Terminal.** F6 lists Marble's kinds first; its dialogs start empty (no prefill, as built); create opens the record.

### SHL-06 — Search everything from the full results page

- **Start.** `marble.sell`, then `marble.full`.
- **Actions.** Reach `QuickSearch` from a code's More, the home's search and the palette's "Quick search". Search for
  `Joe`, then for the id `55500`; follow a result of each section to its record.
- **Expected result.** The search results by document type, then Lookup by ID's sections (asset, facility, invoice, order,
  return, party, payment, product, shipment, work effort, transaction); each link opens the record under Marble.
- **Recovery.** An empty search shows the form alone; the other organization's id answers nothing. As `marble.sell`, note
  whether a section of an area Sell lacks (invoices, payments) lists rows or links that are refused. The text search needs
  the runtime's search index: without it note which part answers.
- **Keys.** The search field focused, Enter searches, Tab to a result, Enter opens.
- **Terminal.** The same page at 132 × 43 and 80 × 24.

### SHL-07 — Read and schedule reports (D8)

- **Start.** `marble.sell`, `marble.stock` and `marble.full`; `marble.money` and `marble.buy` for the refusal. For the
  admitted branch, `john.doe` admits `mantle-sales-orders` in Tools › Datasets beforehand (its feed's index built).
- **Actions.** Reports (its own menu group) opens Dashboards: Mantle's Sales dashboard is listed; open it. New dashboard
  (DashboardEditor): make one of your own and share it with a group you are in. Explore; from it Compare (`Split`).
  Scheduled reports: New schedule for yourself, then open its detail and the delivery after a send. Check that the personal
  schedule leaves out Change recipients. Reconcile appears for an uncertain delivery. As `marble.stock`, Explore the inventory.
- **Expected result.** Every link stays under `/qapps/marble/Reports`, never Tools'. A panel reads only the user's
  organizations (the active one when chosen); the costs dataset only for Full.
- **Recovery.** Before admission each panel says "Not available" with the reason, and Explore says no dataset is
  available. `marble.money` and `marble.buy` have no Reports entry and are refused its URL. A scheduled find made before in
  My Account is listed under Mine.
- **Keys.** The palette's "Dashboards" and "Scheduled reports"; note which report actions carry keys.
- **Terminal.** Dashboards and a dashboard as `marble.sell` at 132 × 43; Scheduled reports as `marble.stock` at 80 × 24.

### SHL-08 — Reach the old report builder by its URL

- **Start.** `marble.full`; `marble.sell` for the refusal.
- **Actions.** Open `/qapps/marble/SimpleReport` (Find Report): Create Report on a data document, edit its fields (Add
  Condition), view it and Download JSON. Open `QuickViewReport` and Select a Report.
- **Expected result.** Both stay reachable and out of the menu; a report made there runs as before.
- **Recovery.** `marble.sell` is refused SimpleReport, which only the whole-app groups open; QuickViewReport is in every
  group's `MarbleErpApp`, so it opens by its URL: note what it lists for Sell. Neither is linked from the menu or the home,
  whose flow map links Reports (SHL-01).
- **Keys.** None declared: Tab and Enter.
- **Terminal.** Find Report and View Report at 132 × 43.

### SHL-09 — Converse and attach files on a record (D4)

- **Start.** The two disposable BOSS users of §1, `marble.full` (no BOSS group), mr-boss installed. Order 55500, `CustJqp`,
  `ZiddlemanInc`, return 55700.
- **Actions.** As the Sell and BOSS user, open Order Detail 55500 and its closed Conversation and files box: post a message
  in Chatter (no Log note tab there), add a file in RecordFiles and download it; add a note in Marble's Notes box and find it
  in the timeline. Repeat on Edit Return. On Edit Customer post a message and a note; the Files panel there lists files with
  no upload, as a party's files are a contact administrator's (BOSS `check#ContactAccess`, decided Nov 13, 2026), and a
  customer file is attached in Marble's Content box. As the Full and BOSS user, open the box on the other eight
  extended screens: Edit Supplier (Sell has no Supplier screens), Edit Invoice, Edit Payment, Shipment Detail, Edit Party,
  Edit Product, Edit Project, Task Summary.
- **Expected result.** Each panel is the record's; the downloaded file has the same bytes; Marble's note shows once in the
  timeline; note whether the box opens again as the user left it.
- **Recovery.** `marble.full` is not offered the box, and a direct request for `Chatter` or `RecordFiles` under Marble's root
  answers "Notes and files are kept in Commons, which is not available to you". The other organization's order shows
  nothing in the panels. A peek has no box. Without mr-boss, record the branch as not applicable.
- **Keys.** Note whether the box and the panels' actions can be reached and used from the keyboard.
- **Terminal.** The panels draw nothing in the terminal and in plain HTML by design: check each screen still draws whole at
  132 × 43.

### SHL-S — Supporting inspection

- `QuickCreate` itself and the kinds not created in SHL-05 (New invoice, New bill, New incoming payment as `marble.money`;
  New product as `marble.setup`; New project, New task, New request as `marble.work`): open each, check focus, validation,
  Esc and the opened record.
- Organization with no organization (SimpleScreensRender renders it so): the empty state's text.
- Reports' hidden helpers: Dashboard by its `definitionId`, ScheduledReportDetail and ReportDelivery by their ids, Explore's
  dialogs (Save search / add to dashboard, Full message, Exception, View document) and its print and text modes.
- SimpleReport's helpers: EditReport, FieldList and ViewReport by `dataDocumentId`.
- The panels' terminal subscreens (ChatterTui, RecordFilesTui): note what a direct terminal request draws.
- Plain HTML once: `/apps/marble` (the dashboard) and Organization.

## 3. Screen and mount inventory

Routes are relative to `/qapps/marble`. Dialogs are checked for their opening control, focus, validation, cancel and
return.

### Root and dashboard · SHL-01

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `/` | [marble.xml](../screen/marble.xml) | SHL-01 (opens `dashboard`), SHL-03, SHL-04, SHL-05: the palette source, palette actions, quick-create kinds, keymap and the organization chip are declared here. Plain HTML in SHL-S |
| `dashboard` | [dashboard.xml](../screen/marble/dashboard.xml) | SHL-01 (pins, recent records, counts, flow map), SHL-06 (its search) |

### Organization · SHL-02

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Organization` | [Organization.xml](../screen/marble/Organization.xml) | SHL-02, SHL-S (no organization) · hidden from the menu |

### QuickCreate · SHL-05

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `QuickCreate` | [QuickCreate.xml](../screen/marble/QuickCreate.xml) | SHL-S · hidden from the menu |
| `QuickCreate/NewBill` | [NewBill.xml](../screen/marble/QuickCreate/NewBill.xml) | SHL-05, MNY-01, SHL-S · Templates — BillEntry.xml, PartyForms.xml |
| `QuickCreate/NewCustomer` | [NewCustomer.xml](../screen/marble/QuickCreate/NewCustomer.xml) | SHL-05, SEL-10 · Templates — PartyForms.xml |
| `QuickCreate/NewIncomingPayment` | [NewIncomingPayment.xml](../screen/marble/QuickCreate/NewIncomingPayment.xml) | SHL-05, SHL-S · Templates — PartyForms.xml |
| `QuickCreate/NewInvoice` | [NewInvoice.xml](../screen/marble/QuickCreate/NewInvoice.xml) | SHL-S · Templates — PartyForms.xml |
| `QuickCreate/NewOutgoingPayment` | [NewOutgoingPayment.xml](../screen/marble/QuickCreate/NewOutgoingPayment.xml) | SHL-05 · Templates — PartyForms.xml |
| `QuickCreate/NewProduct` | [NewProduct.xml](../screen/marble/QuickCreate/NewProduct.xml) | SHL-S |
| `QuickCreate/NewProject` | [NewProject.xml](../screen/marble/QuickCreate/NewProject.xml) | SHL-05, SHL-S · Templates — PartyForms.xml |
| `QuickCreate/NewPurchaseOrder` | [NewPurchaseOrder.xml](../screen/marble/QuickCreate/NewPurchaseOrder.xml) | SHL-05, BUY-01 · Templates — FacilityTransitions.xml, PartyForms.xml |
| `QuickCreate/NewRequest` | [NewRequest.xml](../screen/marble/QuickCreate/NewRequest.xml) | SHL-S · Templates — PartyForms.xml |
| `QuickCreate/NewSalesOrder` | [NewSalesOrder.xml](../screen/marble/QuickCreate/NewSalesOrder.xml) | SHL-05, SEL-02 · Templates — PartyForms.xml |
| `QuickCreate/NewSupplier` | [NewSupplier.xml](../screen/marble/QuickCreate/NewSupplier.xml) | SHL-05, BUY-08 |
| `QuickCreate/NewTask` | [NewTask.xml](../screen/marble/QuickCreate/NewTask.xml) | SHL-05, SHL-S · Templates — PartyForms.xml, WorkTransitions.xml |

### QuickSearch · SHL-06

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `QuickSearch` | [QuickSearch.xml](../screen/SimpleScreens/QuickSearch.xml) | SHL-03 (More), SHL-06; extends Search's SearchOptions and SearchResults forms and includes QuickLookup's sections (reconciliation below) |

### Reports · SHL-07

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Reports` | [Reports.xml](../screen/SimpleScreens/Reports.xml) | SHL-07 (opens `Reports/Dashboards`; Sell, Stock and Full only) |
| `Reports/Dashboard` | [Dashboard.xml](../screen/SimpleScreens/Reports/Dashboard.xml) | SHL-07, SHL-S · Requires — definitionId |
| `Reports/DashboardEditor` | [DashboardEditor.xml](../screen/SimpleScreens/Reports/DashboardEditor.xml) | SHL-07 |
| `Reports/Dashboards` | [Dashboards.xml](../screen/SimpleScreens/Reports/Dashboards.xml) | SHL-07 |
| `Reports/Explore` | [Explore.xml](../../../base/tools/screen/Dashboards/Explore.xml) | SHL-07, SHL-S · a mount of Tools' screen · Dialogs — Save search / add to dashboard, Full message, Exception, View document · Render modes — html, html-print, qvt, text, tui |
| `Reports/Split` | [Split.xml](../../../base/tools/screen/Dashboards/Split.xml) | SHL-07 (Compare) · a mount of Tools' screen · hidden from the menu |
| `Reports/Schedules` | [Schedules.xml](../../../base/tools/screen/Dashboards/Schedules.xml) | SHL-07, MYA-11 (Mine lists the old scheduled finds) · a mount of Tools' screen · Dialogs — New schedule · Render modes — html, qvt, tui |
| `Reports/ScheduledReportDetail` | [ScheduledReportDetail.xml](../../../base/tools/screen/Dashboards/ScheduledReportDetail.xml) | SHL-07, SHL-S · a mount of Tools' screen · Dialogs — Change recipients · Render modes — html, qvt, tui · Requires — screenScheduledId |
| `Reports/ReportDelivery` | [ReportDelivery.xml](../../../base/tools/screen/Dashboards/ReportDelivery.xml) | SHL-07, SHL-S · a mount of Tools' screen · Dialogs — Reconcile · Render modes — html, qvt, tui · Requires — occurrenceId |

### QuickViewReport and SimpleReport · SHL-08

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `QuickViewReport` | [QuickViewReport.xml](../screen/SimpleScreens/SimpleReport/QuickViewReport.xml) | SHL-08 · a mount of SimpleReport's file · Dialogs — Select a Report · hidden from the menu |
| `SimpleReport` | [SimpleReport.xml](../screen/SimpleScreens/SimpleReport.xml) | SHL-08 · hidden from the menu |
| `SimpleReport/EditReport` | [EditReport.xml](../screen/SimpleScreens/SimpleReport/EditReport.xml) | SHL-08, SHL-S · Requires — dataDocumentId |
| `SimpleReport/EditReport/FieldList` | [FieldList.xml](../screen/SimpleScreens/SimpleReport/EditReport/FieldList.xml) | SHL-08, SHL-S · Dialogs — Add Condition · Requires — dataDocumentId |
| `SimpleReport/FindReport` | [FindReport.xml](../screen/SimpleScreens/SimpleReport/FindReport.xml) | SHL-08 · Dialogs — Create Report |
| `SimpleReport/QuickViewReport` | [QuickViewReport.xml](../screen/SimpleScreens/SimpleReport/QuickViewReport.xml) | SHL-08 · Dialogs — Select a Report |
| `SimpleReport/ViewReport` | [ViewReport.xml](../screen/SimpleScreens/SimpleReport/ViewReport.xml) | SHL-08, SHL-S · Dialogs — Download JSON · Requires — dataDocumentId |

### Chatter and RecordFiles · SHL-09

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Chatter` | [Chatter.xml](../../mr-boss/screen/marble/Chatter.xml) | SHL-09 · mr-boss's mount (`screen-extend/mr-marble`), only with mr-boss · Render modes — vue, qvue ([Chatter.qvue](../../mr-boss/screen/Shared/Chatter.qvue)) and tui; html and qvt draw only a note that it is a panel · hidden from the menu |
| `Chatter/ChatterTui` | [ChatterTui.xml](../../mr-boss/screen/Shared/ChatterTui.xml) | SHL-S · a mount of BOSS's shared screen · hidden from the menu |
| `RecordFiles` | [RecordFiles.xml](../../mr-boss/screen/marble/RecordFiles.xml) | SHL-09 · mr-boss's mount, only with mr-boss · Render modes — vue, qvue ([RecordFiles.qvue](../../mr-boss/screen/Shared/RecordFiles.qvue)) and tui; html and qvt draw only a note that it is a panel · Templates — FilePickerTransitions.xml · hidden from the menu |
| `RecordFiles/RecordFilesTui` | [RecordFilesTui.xml](../../mr-boss/screen/Shared/RecordFilesTui.xml) | SHL-S · a mount of BOSS's shared screen · hidden from the menu |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [BillEntry.xml](../template/account/BillEntry.xml) | QuickCreate (New bill) |
| [PartyForms.xml](../template/party/PartyForms.xml) | QuickCreate (every kind with a party) |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | QuickCreate (New purchase order) |
| [WorkTransitions.xml](../template/work/WorkTransitions.xml) | QuickCreate (New task) |
| [FilePickerTransitions.xml](../../mr-boss/template/FilePickerTransitions.xml) | RecordFiles |

### Reconciliation: screens no Marble route reaches

From the inventory's unreached list and [impl-r3-close](impl-r3-close.md). None is reviewed as a screen of its own.

| Screen | Why it is not reached | Disposition |
| --- | --- | --- |
| [SimpleScreens.xml](../screen/SimpleScreens.xml) | The PopcAdmin-style root; its `/apps/SimpleScreens` mount is commented out in `MoquiConf.xml`, and only [test/MoquiConf.xml](../test/MoquiConf.xml) mounts it, for the client specs | Not reviewed: not Marble's (D14 keeps the directory a library) |
| [Search.xml](../screen/SimpleScreens/Search.xml) | Commented out in `marble.xml` | Its `SearchOptions` form is extended by the home's search and QuickSearch, and its `SearchResults` by QuickSearch: reviewed through SHL-01 and SHL-06 |
| [QuickLookup.xml](../screen/SimpleScreens/QuickLookup.xml) | Commented out in `marble.xml` | Its sections (asset, facility, invoice, order, return, party, payment, product, shipment, work effort, transaction) are included by QuickSearch: reviewed through SHL-06 |
| [ssstatic.xml](../screen/ssstatic.xml) | Static files, mounted at `/ssstatic` beside the apps by `MoquiConf.xml`, not a screen route | Not a review surface; a 404 of one of its files is noted under the activity that met it (the three retired header stubs stay until their theme rows are deleted, [impl-shell](impl-shell.md)) |

## 4. Verification and design reconciliation

| Spec | Covers | Does not cover |
| --- | --- | --- |
| [RecordCodes](../test/RecordCodes.spec.js) (regression) | `so`, `po`, a bare id, another organization, a code of an area not given, the Organization screen's `choose` and its GET refusal, through the palette service | The palette in either client, Enter, ordering, the other kinds |
| [MarbleAccess](../test/MarbleAccess.spec.js) (regression) | The home's widgets, a pin and the flow map's Reports and Financial Reports links (no hidden report screen or Marketing) for a Full user; Reports for Sell and Stock and not Buy; each group's datasets | Pin counts against their lists, recent records, admission, scheduling in a client |
| [RecordPeek](../test/RecordPeek.spec.js) (regression) | One qvt render of Order Detail with `peek=true` | The peek in a list, Up and Down, `[` and `]` |
| [BrowserSmoke](../test/client/BrowserSmoke.spec.js) (client regression) | The chip and the Organization screen in Chromium | Lists following the choice, the palette action, `g O` |
| [SimpleScreensRender](../test/acceptance/SimpleScreensRender.spec.js) (acceptance html sweep) | The dashboard, Organization with and without an active organization, Reports' screens, Dashboard over `mantle-sales`; Chatter and RecordFiles excluded | Any interaction; the qvt and terminal clients |
| mr-boss [MarbleRecordPanels](../../mr-boss/test/Shared/MarbleRecordPanels.spec.js) (regression) | The eleven anchors, the offer to a BOSS user, the refusal to Full, another organization's record | The panels in a browser, posting, files |

| Design-only candidate ([MR-Upgrade](MR-Upgrade.md) §11 Left and the notes) | Disposition |
| --- | --- |
| The terminal's quick create carries no record (no prefill) | Left ([impl-shell](impl-shell.md)) |
| The terminal draws no shell indicator, so no chip | Left; framework |
| `fn` never exercised with a record (no demo financial account) | Left |
| The three retired header rows and their stub files, deleted only by an upgrade step | Left ([impl-shell](impl-shell.md), Upgrading) |
| A URL built for a peek screen carries `peek` | Left; framework ([impl-context](impl-context.md)) |
| Reports: dataset admission in demo data, alerts, playlists, wall displays, panel library, analysis, drill, CalcGrid | Deferred ([impl-r3-reports](impl-r3-reports.md)) |
| Scheduling for oneself only; Marble's dataset grants close two shared documents to BOSS's steward | Decided Dec 10-11; kept |
| D4: Marble's Notes and Attachments boxes stay beside the panels; panels on the eleven lead record screens only | Left; for the user to decide with the framework need below |
| Record panels driven by a screen's `context` line instead of one extend a screen | Framework need, not made |
| The record codes and go-to keys as a first list (§9) | Left; findings may propose changes for the user |
| D8 on the home: its Custom Reports and Report Builder links have no condition (Custom Reports opens for every group, Report Builder only for the whole-app groups, so it is disabled for the others); nothing on the home links Reports, and its "Reports" goes to Accounting's reports | Built Dec 11: the home links Reports and drops the hidden two; Accounting's is named Financial Reports, as the palette names it; the flow map's Marketing link is removed ([impl-d11-rest](impl-d11-rest.md)) |
| Both order kinds offered to both sides: the two quick creates are in the Order screens group and Find Order's New ▸ Purchase Order has no condition; Mantle refuses the other side (`create#PurchaseOrder` needs `PURCHASE_ORDER_EDIT`, the sales create Sales' order edit) | For the user to decide (SHL-05, BUY-01 record it) |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| SHL-01 — Start the day from the home | exercised / pass | Full’s Held tile showed 1 and opened a matching queue. Sell and Make home views and the two terminal sizes were recorded. Saved finds, recent records and the remaining flow links need exercise. [Full home](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-full-home-1920.png), [Held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-held-count.json), [Sell](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-sell-home.png), [Make](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-make-home.png), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-terminal-menu-and-size.json) [Sell home in dark at 1280 × 800](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-01-sell-home-1280-dark.png). **Round two.** Full opened a recent Retail order from the dashboard and observed distinct Reports and Financial Reports links. Saved a personal Held find with the explicit order filter. My finds displayed count 1, and following the pin reopened the one held row. Other-organization Recent and remaining role links are open. [recent link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-01-recent-order-followed.json), [My finds](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-01-saved-held-personal-pin.json), [pin count and matching row](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-01-personal-pin-result.json) **Round three.** Retail Recent showed sale 55500. Selecting Sales in SSH filtered it out and changed the saved Held pin to 0. All organizations was restored. Fresh Make exposed Manufacturing without either Reports link. [Retail Recent](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-01-full-verified-retail-recent.json), [Sales Recent](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-01-full-sales-recent-filtered.json), [restored organization](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-01-full-org-restored.json), [fresh Make](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-01-make-fresh-menu-scope.json) |
| SHL-02 — Work in one organization, then all of them | exercised / pass | Sell chose Retail and Sales from the header chooser. Find Order showed ZIRET and ZISAL respectively. Cleared the preference and independently verified All organizations after reload. Cross-tab updates, recovery and terminal checks remain open. [Retail](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-02-retail-order-list.png), [Sales](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-02-sales-order-list.png), [restored](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-02-cold-reload-after-clear.json) [Terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-02-terminal-screen.json). **Round two.** A same-session tab received ZIRET, ZISAL and All organizations without reload. In SSH, Enter selected Retail, Find Order inherited ZIRET, then All organizations cleared the preference and a fresh 80 × 24 session verified the reset. Denied organization and GET choice recovery remain. [two tabs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/round-2-shell-interactive.json), [SSH Retail](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-02-terminal-filtered-orders.json), [fresh reset](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-02-terminal-all-after-new-session.json) **Round three.** Terminal g O and the browser palette both opened Organization. The prior live peer-tab and filtered-list checks remain linked. The focused RecordCodes regression confirmed that an unassigned organization and a GET cannot change the active preference. [terminal Go chooser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-02-real-terminal-go-organization.json), [palette chooser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-palette-round3-result.json), [scope and GET regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-RecordCodes-ReceivePurchase-regression.txt) |
| SHL-03 — Open records by code and id from the palette | exercised / pass | Sell’s palette opened order 55500 with Enter. Exercised representative codes under all seven area roles. Money got invoice results for iv joe while Sell got none. The alternate app scope, terminal action list and some recovery cases remain open. [Sell order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-03-sell-code-lookup.png), [Money invoice results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-03-marble-money-iv-joe.observed.json), [Sell invoice empty](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-03-marble-sell-iv-joe.observed.json), [all observations](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/shortcut-transcript.txt), [terminal layout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-03-terminal-screen.json) **Round two.** From My Account, = so 55500 produced Marble’s sale and its find, zz 1 produced no Marble match, and > Dashboards listed the action. The remaining ID and terminal palette branches are open. [palette replies](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/round-2-shell-interactive.json) **Round three.** Browser More opened Quick Search; actions opened Dashboards and Full’s Find suppliers. Sell’s sale code had no purchase record for 55400, while Buy’s purchase code found it. For John’s confirmed outside-organization order 100102, both coded and bare palette queries omitted the order. The compact terminal preserved normal results including the separate records that happen to share 100102. [browser actions and order families](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-palette-round3-result.json), [outside organization and Find suppliers](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-06-allowed-and-foreign-results.json), [terminal positive](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-buy-terminal-palette-normal-po.json), [terminal purchase scope](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-buy-terminal-palette-foreign-po.json), [terminal bare scope](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-sell-terminal-palette-foreign-id.json) |
| SHL-04 — Go to a list by keys and walk its records | exercised / passed | All 22 go-to keys reached their intended Marble destinations at both 1920 × 1080 and 1280 × 800. The Order Peek control and panel appeared at 1280 and were visually absent below the breakpoint at 1200. Row traversal, edge-of-page behavior and the other peek lists remain open. [44 responses](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-04-full-key-matrix.json), [1280](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-04-peek-open-1280.png), [1200](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-04-peek-below-1280.png), [terminal layout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-04-terminal-screen.json) **Round two.** Opened Peek on nine other lists and entered an order from the grid. SSH previous and next stepped between two orders. In Chromium, both arrows and bracket keys advanced 2 → 3 → 2 after focus left Product. The last-row shortcut stayed on 20 of 20, and sorting changed the list and subsequent walk. The boundary notification and filled danger notes on other Peek lists remain to verify. [nine other Peeks](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/round-2-shell-interactive.json), [SSH](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-04-terminal-record-walk.json), [Chromium walk](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-04-browser-walk-controls-and-focus.json), [boundary and sort](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-04-browser-edge-and-sort.json) Round three. The last row stayed at 19 of 19, and Notify History showed “This is the list’s last record.” Populated Payment and Party completed the Peek matrix. Order Peek retained the customer warning, and Shipment Peek retained the internal hold note. Marble Full’s g c opened Marble Customers. The documented Commons fixture verified g h to Home and g v to Vault. [Boundary and Party Peek](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-04-coordinator-focused.json), [Payment and order notes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-04-coordinator-walk.json), [Shipment hold note](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-04-shipment-warning-peek.json), [Commons keys](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-04-commons-go-to.json). |
| SHL-05 — Create a record from any screen | exercised / pass | Inspected Full’s quick create kinds and used the supplier/customer actions under the Buy and Sell holders to create the prefilled records in BUY-01 and SEL-02. The terminal purchase options blocker was fixed and retested (BUY-UI-001). Remaining prefills, role refusals and repeat behavior are open. [Full quick create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-05-full-quick-create.png), [terminal menu](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-05-terminal-screen.json) **Round two.** Full opened Bill and Outgoing payment from Ziddleman and each prefilled the supplier. Work’s own project UIRW1211 prefilled Task. Full could view RV1211, but the private project was unavailable to its task picker. The empty-field, opposite order kind, project client and repeat submit remain. [Bill prefill](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-05-qvt-bill.json), [payment prefill](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-05-qvt-outgoing-payment.json), [owned project](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-05-qvt-owned-task.json), [private project](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-05-qvt-task.json) **Round three.** Full opened Project from a Party, verified the CustJqp client prefill and cancelled with Escape. Sell’s New sales order and Money’s Receive payment palette actions opened their dialogs. Required-field refusal, Sell’s opposite purchase result from round two paired with Buy’s sales refusal, and replay remain open. [prefilled project](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-05-www-party-project-prefill.json), [sales action](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-05-palette-sales-order.json), [payment action](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-05-palette-receive-payment.json) **Round four.** Buy selected a customer, organization and facility in F6 Sales order and received PERMISSION_DENIED without creating a sale. A blank form stayed open with its required-field error. Two identical submitted Sell forms created separate drafts 100357 and 100358 (SHL-UI-004). [Buy refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-05-buy-sales-create-denied.json), [required field](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-05-buy-blank-sales-form.json), [identical form replay](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-05-curl-identical-create.json) |
| SHL-06 — Search everything from the full results page | exercised / pass | The home search returned 13 results for Joe and ID lookup opened for 55500. Sell’s ID cards display Accounting details even though the corresponding Invoice and Payment screens refuse access (SHL-UI-001). The other-organization case, result links and remaining entry paths are open. [text search](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-joe-from-home.png), [ID lookup](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-sell-id-lookup.png), [Sell Invoice refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-sell-invoice-view-refused.json), [Money Invoice opened](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-money-invoice-view.json), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-terminal-screen.json) **Round two.** Quick Search was reached from the palette with an empty query. Sell saw order 55500 without invoice, payment or GL transaction cards. Money saw all three Accounting cards. Reviewed both terminal sizes for Sell. Other-organization and follow-through links remain. [Sell](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-06-reader-sell.json), [Money](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-06-reader-money.json), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-06-terminal-filtered.json) **Round three.** Followed the visible Party, Customer and Request results for Joe, and six permitted ID-card links for order 55500. The newly corrected shared lookup retains Buy order 55400 and Sell order 55500 while omitting the out-of-scope fixture card and link on the restarted copy. John still sees that fixture. Text, palette, empty, browser and terminal entry points are covered across the three rounds. [linked text results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-06-text-and-SEL-09-expiry-readback.json), [permitted ID links](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-03-06-allowed-and-foreign-results.json), [fixed scope on live restart](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-06-fixed-scope-live-results.json) |
| SHL-07 — Read and schedule reports (D8) | exercised / pass | Sell verified MYA-11’s existing schedule and created a personal orders dashboard. The shipped Sales PDF schedule first required both datasets to be admitted; its first run rendered but lacked a From address. After the coordinator staged a disposable recipient and sender, a second run rendered once and captured one sent PDF delivery. Paused the one-off review schedule. Compare, recipient changes, sharing and remaining role checks are open. [MYA handoff](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-schedules-mya-handoff.png), [personal dashboard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-personal-orders-dashboard-view.png), [source gate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-refused-before-lines-admission.png), [sender failure](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-delivery-detail.png), [capture receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-delivery-receipt-after-from-fix.png), [paused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-paused-after-capture.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-07-terminal-screen.json) **Round two.** Sell followed Compare from an admitted Sales lines query. Buy and Money were refused the Reports route, and Stock opened Schedules at 80 × 24. John verified the readiness checks and admitted the physical inventory dataset in the disposable copy for Stock; the default-range query showed zero rows. Changing recipients and sharing remain. [Compare](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-07-compare-sales.json), [dataset admission](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-07-stock-steward-admission.json), [inventory query](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-07-stock-inventory-unfiltered.json), [Schedules at 80 × 24](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-07-terminal-compact-scheduling.json) **Round three.** The shipped Sales dashboard reopened in SSH. Stock’s Inventory Explore document grid contained 29 rows on the page, including item 100214 in a one-day range. The separate field-values pane was empty. The retained delivery showed one recipient outcome. Group dashboard sharing, recipient amendment and matched delivery, active-organization and cost scope, and the palette scheduling route remain open. [Sales dashboard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-07-shipped-sales-dashboard-terminal.json), [populated Stock inventory grid](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-07-inventory-short-range.json), [schedules](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-07-schedule-list-and-records.json), [retained delivery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-captured-report-delivery-terminal.json) **Round four.** The browser palette opened Scheduled reports under Marble. The personal schedule omitted Change recipients and its completed run showed one sent. The owner’s dashboard initially omitted Share (SHL-UI-005). After the grant fix, Sell shared it with MarbleErpSell. A second Sell member gained read access without a Share action, and Stock stayed outside its audience. Sell was refused the Sales items with costs dataset, Full opened it and the organization row filter passed its active-organization checks. [palette route](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-and-SEL-08-browser-follow-ups.json), [personal schedule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-personal-schedule-no-group-controls.json), [owner share](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-share-as-owner.json), [group and non-owner readback](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-shared-dashboard-readback.json), [dataset grants](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-and-SEL-UI-002-browser-results.json), [organization scope](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/form-and-scope-regressions.log) |
| SHL-08 — Reach the old report builder by its URL | exercised / pass | Full created a legacy Product report with Product ID and Product Name, added a condition for DEMO_1_1, then viewed the single matching product. The visible export control stayed inactive in the browser. Curl returned a 220-byte JSON export for the same report. Sell was refused at Report Builder and could open QuickViewReport; selection in Quick View remains open. [created report](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-created-hidden-report.png), [condition](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-report-product-condition.png), [report result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-legacy-report-result.png), [curl transfer](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-legacy-product-report.json.json), [Sell refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-sell-builder-refusal.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-08-terminal-screen.json) **Round two.** Sell selected Sales Order Line from QuickViewReport in Chromium. SSH rendered its populated view at 132 × 43 and 80 × 24. Full opened the retained legacy report editor in SSH. The first round’s Full curl JSON remains the positive transfer evidence. [browser selection](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-08-sell-sales-line-selected.json), [terminal rows](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-08-terminal-sales-line-open.json), [legacy editor](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-terminal-legacy-report.json) **Round three.** Full’s Find Report and View Report opened in SSH at 132 × 43. The prepared Product report returned only DEMO_1_1 and its name. Full’s home offered Financial Reports and Reports and both legacy paths stayed hidden. Curl also reproduced the product-only JSON export. [terminal Find Report](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-08-full-terminal-find.json), [terminal Product report](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-08-full-terminal-view.json), [normal menu](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-08-full-hidden-routes-absent.json), [curl export result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-08-legacy-product-export.json.json) |
| SHL-09 — Converse and attach files on a record (D4) | exercised / passed | The prepared Sell + BOSS holder posted on order 55500, the customer and return 55700. Curl verified the order and return attachment bytes. The Customer files pane allowed reads and refused the attempted upload. The Full + BOSS holder opened the other eight mounts, including assigned Retail Project RV1211 and Task RV1211-1 with both panels expanded. Full without BOSS saw no panel on the order. Some key and recovery cases remain open. [coordinator observations](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-coordinator-browser.md), [curl order attachment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-curl-attachment.json), [project panels](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-prepared-project-panels-open.png), [task panels](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-prepared-task-panels-open.png), [no BOSS group](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-full-order-no-boss.json) **Round two.** Curl as Sell + BOSS reopened the original order 55500 attachment. HTTP 200 text/plain returned the same 63 bytes as the original. Curl under Full without BOSS returned HTTP 403 for the same panel, and the direct terminal mounts agreed. Keyboard traversal and an identified out-of-scope order remain. [file bytes and role refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-09-curl-file-recheck.json), [Chatter refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-direct-chatter-terminal.json), [Files refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-direct-files-terminal.json) **Round three.** Sell + BOSS reached Order 55500’s file and conversation controls with Tab. Enter opened and closed the overall box and both subpanels. Plain HTML preserved Order, Customer and Return detail and omitted the embedded box by design. The existing MarbleRecordPanels, Chatter and RecordFiles regressions passed 52/52, including other-organization filtering and non-holder refusal. The instructed customer attachment step remains a failed branch for the same scoped Sell + BOSS actor. The customer Files panel opened, and the prior curl capability response reported visible true and canUpload false. Order and Return attachment bytes previously matched. No grant was widened. [keyboard and plain HTML](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-09-keyboard-and-plain-result.json), [both subpanel keys](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-09-chatter-files-key-toggles.json), [customer files panel](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-09-customer-files-capability.json), [52 focused regression checks](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-09-existing-record-panels-regressions.txt) **Refinement, Dec 12.** The customer upload that was marked failed is the decided behavior, as the activity says: a party’s files are a contact administrator’s (decided Nov 13, 2026). |
| SHL-S — Supporting inspection | inspected | Sampled Shell’s plain HTML Dashboard and browser Quick Create support route. The full inventory of shell helpers and Reports dialogs remains open. [HTML Dashboard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-S-html-dashboard.png), [Quick Create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-S-quick-create-support.png) **Round two.** Full opened the retained legacy Product report editor at both terminal sizes. Direct Chatter and RecordFiles terminal mounts returned the Commons-unavailable message to Full without BOSS. Work’s Quick Create menu was limited to Project, Task and Request. Empty organization, positive direct panels and the remaining Reports helpers remain. [report editor](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-terminal-legacy-report.json), [Chatter mount](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-direct-chatter-terminal.json), [Files mount](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-S-direct-files-terminal.json), [Work quick-create kinds](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-05-work-owned-prefill.json) **Round three.** Checked the Work, Setup and Money terminal Quick Create menu, Full’s legacy field list, the shipped Sales dashboard and a retained recipient delivery. Remaining Quick Create kinds, chooser with no eligible organization, direct panels and report render-mode variants still need checks. [Work Quick Create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-work-create-kinds.json), [Setup Quick Create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-setup-create-kinds.json), [Money Quick Create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-money-create-kinds.json), [legacy fields](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-legacy-field-list-reached.json), [delivery view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-S-captured-report-delivery-terminal.json) |

**SHL-UI-001 · P2 · fixed and retested.** ID lookup in Sell’s Quick Search displays the invoice description and status, payment instrument, reference and status, and posted ledger metadata for fixture 55500 (light, 1280 × 800). The full Invoice and Payment views reject Sell and open for the Money holder. The link restriction still leaves those fields visible in the lookup cards. Review access to each card and its values in the shared QuickLookup screen before aligning the lookup with the record screens. [Sell ID lookup](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-sell-id-lookup.json), [Sell Payment refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-sell-payment-view-refused.json), [Money Payment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-06-money-payment-view.json). **Refinement batch 2 (mr-mantle c7d34a0b):** lookup#ById keeps an invoice, payment or ledger transaction only for a user AccountingPolicy's record rule lets read it, so its values never reach the lookup cards of a user who may not; guarded by AccountingReceivables. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Quick Search 55500 as marble.sell shows no invoice, payment or ledger card; marble.money gets all three. **Round-two retest.** Sell saw order 55500 without the Accounting cards. Money saw invoice, payment and GL transaction. [Sell](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-06-reader-sell.json), [Money](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/SHL-06-reader-money.json)

**SHL-UI-002 · P2 · fixed and retested.** The ordinary ID search displayed the status and total of a fixture order outside the Buy and Sell users’ organizations. The palette already applied the OrderPart scope. Mantle’s ID lookup now requires a visible part when an OrderPart filter applies. The shared Order Display Info service also refuses an order when that filter leaves no visible part. The regression verifies a local empty-item draft still opens. On the restarted loopback fixture, Buy and Sell retained permitted order cards and omitted the restricted card and link. John retained the positive restricted-fixture control. [Focused UniversalSearch](../../mr-mantle/test/search/UniversalSearch.spec.js), [10 regression features passed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-06-universal-search-regression-retest.txt), [live browser role comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-06-fixed-scope-live-results.json)

**SHL-UI-003 · P3 · closed, the activity corrected.** On Edit Customer for CustJqp, the same Sell + BOSS fixture actor who can upload to order 55500 and return 55700 sees Customer Files, but cannot upload. The prior capability response returned `visible: true` and `canUpload: false`, and the round-three view still offered no upload control. SHL-09 requires exercising a customer upload under this actor. [Prior curl capability and return download](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/SHL-09-curl-customer-and-return.json), [current customer view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/SHL-09-customer-files-capability.json). **Triage (Dec 11):** intended. A party's files in BOSS's panel are a contact administrator's (check#ContactAccess, the decision of Nov 13, 2026); the upload service refuses others too, so the panel is right. SHL-09 corrected.

**SHL-UI-004 · P3 · fixed and retested.** Sending the same rendered Sell quick-create form twice with the same customer and external reference created drafts 100357 and 100358. Both submissions redirected to a successful Order Detail page. [identical form submission](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-05-curl-identical-create.json) **Refinement, Dec 12 (mr-mantle cf62a8c4, mr-marble 032e87ec).** The New Sales Order, Quote and Purchase Order forms carry a key for each render and Mantle’s three creates an operation key: the same form sent again opens the first order, an edited one makes another. Guarded by SalesOrderApproval, SalesQuoteDrafts, PurchaseOrders and OrderDetailActions. Live: 100153 twice, then 100154 edited. [Form sent twice](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/shell/SHL-UI-004-form-sent-twice.json). Not covered: two posts at the very same moment (the second is refused with an error, not answered), and the other quick creates with no key (customer, payments, invoice, product, project, request, task), for the user to decide. **The other creates, Dec 12 (mr-mantle d8a012af, mr-marble 68be3320).** Payments, invoices, requests, tasks, projects, products and customers made two as well; their New forms, on the finds and in quick create, now carry the key, and a repeat opens the first record and says the form was already sent. The New customer quick create also skipped the search for a customer already here that Find Customer makes; it asks first now. Guarded by CreateOnce and CreateDialogValues. [Each sent twice](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/shell/SHL-UI-004-other-quick-creates.json).

**SHL-UI-005 · P2 · fixed and retested.** A Sell-owned dashboard showed Edit without Share. The Marble report group lacked the explicit share-menu and save grants that the framework checks. The fix grants the two report operations to existing Marble Reports roles and leaves share ownership and group membership with the engine. The owner shared with MarbleErpSell, a second Sell user gained read access without a Share action, and Stock stayed outside the audience. [before fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-share-dialog-inspection.json), [Marble access regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-share-grant-regression.log), [owner and reader retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-shared-dashboard-readback.json), [shared report engine regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-dashboard-and-delivery-regressions.log)

**SHL-UI-006 · P3 · fixed and retested.** In the terminal a record that is not the user’s answers “Error: Picklist not found at requirePicklists (component://mr-marble/…)”: the script’s location follows the message, as on an asset. Seen on a development-purpose server; a production one was not checked. Owning layer: the framework’s terminal error line. [Refused picklist](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/stock/STK-UI-012-refused-spec_rpw_stock.json). **Dec 12 (mr-moqui f836a1f6f).** The terminal shows the message alone, as a web answer does; the script’s lines go to the log. Guarded by the host’s tui tests. [Refusal](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/shell/SHL-UI-006-terminal.json).

## 6. Batch record

- **2026-12-11, America/Chicago (CST).** Framework `19c45bbee`, Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`. Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. The named fixture run passed all 166 features. See the ledger for activities and open steps. [Evidence staging](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/shell/).
- **Round two, 2026-12-11, America/Chicago (CST).** Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39` at this copy’s startup. Used the retained fixture data in the disposable runtime `target/ui-review/marble-round2-cvPIYWYk`, HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. File transfers used curl. [Round-two evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/) and [open branches](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/shell/branches.md).

- **Round three, 2026-12-11, America/Chicago (CST).** Used `target/ui-review/marble-round3-shared-mTQeAad1` at `127.0.0.1:8192` and SSH `58661`. The copied data and source baseline were Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39`, with the current round’s patches. Reused the round-two business data and retested Quick Search on a separately restarted copy after the scope fix. The focused UniversalSearch regression passed 10/10. Transfers used curl. The browser and terminal review ran independently of the capture-only process. [Branch checklist and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/shell/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).

**2026-12-12 · CST · refinement of round 4.** The uncommitted fixes were reviewed, corrected and committed, the open findings fixed, and the steps the earlier rounds’ tool refused run with the user’s permission, all over SSH and curl on disposable runtimes (`target/ui-review/marble-r4refine-*`, loopback, mail kept in memory, stopped after). mr-moqui 170def6c2, mr-mantle 55ad56bb, mr-marble f6e45444; the commits are in each finding.

**2026-12-12 · CST · the items left open.** Retested on `target/ui-review/marble-r4open-*` (loopback, stopped after), with the mail and texts of the server kept by review-sink.py. The commits are in each finding.
