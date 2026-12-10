# MR Upgrade phase 4, batch `terminal`: the terminal on the merged record passes

[MR-Upgrade.md](MR-Upgrade.md) §5.6 and §7 phase 4 (branch `mru/terminal`), on Order, Accounting, Shipment, Catalog,
ProductStore, Return, Customer, Supplier, Party, Wiki, Survey, Gateway, SimpleReport, QuickSearch and `marble/`. Asset,
Facility, Shipping, Manufacturing, Project, Task, Request, HumanRes and My Account were being changed by other batches
and were left alone (their items are listed below).

## The worklist

`moqui lint --screens`, TUI worklist, Marble's lines (the phase 0 baseline was 29 parts in 15 screens of all apps):

| | Before | After |
| --- | --- | --- |
| Marble | 11 parts in 3 screens | 11 parts in 3 screens |
| In this batch's areas | 0 | 0 |
| Left, all in the excluded areas | | `Asset/Asset/AssetCalendar.xml:61`, `Facility/FacilityCalendar.xml:32`, `Project/ProjectSummary.xml` (9: lines 94, 100, 111, 117, 125, 131, 139, 147, 181) |

Order Detail's EditItem, named in the plan, had no browser-only part left. The lint does not read `template/`, so it
missed the one browser-only part in these areas: the five charts of the Report List (`template/account/LedgerCharts.xml`,
ten html-only texts). They now have terminal texts.

## How the walk was made

Every screen of the areas (198 paths: the 92 that need no parameter and one or more records of each that does, on the
demo data) through `moqui tui --agent` at 132 × 120 and 80 × 120 (a tall terminal shows a page whole; the width class is
what matters), before and after, then by eye and with two checks over the text: a list column with no text in any row,
and a label line with its field under it. The entry loops and F10 were driven with `--agent` at 132 columns.

## Fixed

| Screen | What the terminal showed | Now |
| --- | --- | --- |
| Report List (`template/account/LedgerCharts.xml`) | five "browser-only part" placeholders | each chart a `chart` component (the periods a row, a dataset a column, a bar for the first); the Get CSV buttons an empty tui text |
| Invoice Budget Details, Orders, Shipments (`EditInvoiceItem*.xml`) | the item's summary a label above each value, at both widths (a `row-col sm` grid the terminal stacks) | a display form, label and value on a line, two rows of three |
| Order Detail, a part's other parties | `X`, `Sales Contact:` and the party on three lines each | a list: Role, Party (to the party), Remove |
| Order Detail, a line's Details (`EditItem.xml`) | the Reservations section an error in every client: its cells (and the Not Available style) read `resInfo.`, a section-iterate's entry, in a form-list | the cells read the row (`existingRes`, `assetLot`); History's By is blank with no user (was `[]`) |
| Shipment Detail | Pick, Pack, Package and Insert a line each (the qz print buttons' empty tui texts between them) | the four downloads on one line, the qz buttons after them |
| 22 lists in 20 screens with stacked columns | two or three lines a row | one field a column: Order Items, Edit Payment's lists, Asset Types, Account Ledger, Asset Receipt Transaction, Invoice Aging Detail, Sales Analysis, Shipment Package Summary, Product Content, Expired Contact/Postal, Find Duplicates, Edit Agreement, Party Projects, Party Tasks, Party Time Entries, Payment Method Transactions and Gateway Responses, Package Tracking, the wiki page's categories |
| Find Promo Code | a blank line under each code | the code link alone (the list posts nothing) |
| The widest of those lists (after review) | twelve to eighteen columns, the secondary ones first | `select-columns`, the default set by importance (id, status, party, amount, date) and the rest in the picker: Order Items (Description, Qty, Price, Total at 80), Invoice Aging Detail (invoice, due date, unpaid first), Payment Method Transactions, Shipment Package Summary, Party Time Entries, Asset Receipt Transaction |
| Gateway responses (Edit Payment, Payment Method) | six Y/N flag columns | one Result field of words (Success, Declined, Error, NSF, Expired, Bad card number); the flags in the picker |
| Asset Types | eleven GL drop-downs side by side in each row | a display list (type, class, asset, receipt and issuance accounts; the rest in the picker), each row changed in its Edit dialog |
| Shipment Detail | Store, Shipping Gateway and Order Ship By as `dt`/`dd` labels, a line each | a display form, label and value on a line |
| Shipment Items | the package drop-down and both quantities with no label | Package, Quantity |
| Status History (`template/basic/StatusWidgets.xml`: Shipment Detail and five screens in the other batches' areas) | three lines an entry (a `row-col` grid in a section-iterate) | a list of Date, Status, By, as Order Detail's |
| Order Detail lines, Edit Invoice lines | Qty Reason between Qty and Price, blank unless the row is edited; Type before the amounts | the reasons after Amount; the invoice line's Qty, Amount and Total before Product and Type |

Click-to-edit status fields: none in these areas (the only `editable` is Task's). Row actions: every line action of
Order Detail (Details, Reserve, Calc, Close, Delete, Edit row) and of the other lists looked at is in F10.

## Entry loops (§5.6), at 132 × 43 in `--agent`

| Loop | Now | Waits on |
| --- | --- | --- |
| Order Detail entry row (Add) | Saved; the cursor on the Add button | the framework's focus-field after a submit (in flight) |
| Product prices (Add price) | Saved; the cursor on Add price | the same |
| Receiving (Shipment Detail, Receive) | Received; the cursor on Receive; the page opens on Receive all, not Product | the same |
| Journal lines (Add line) | the dialog stays open after Saved, the cursor on GL account | works now |

Nothing in Marble works around the first three.

## Waits on the framework

- **A blank text beside a link in a list cell.** `<display text=" "/>` beside a link (the Moqui Java way to post the
  value with the row) is a part of its own in `ScreenTui.js` `$addPart` (`if (!$text) return` keeps a space), so the row
  takes two lines. `if (!$text.trim()) return` would fix every site. A `<hidden/>` beside the link instead draws right in
  the terminal but not in the browser: `ScreenQvt.js` `cellCode` writes a hidden sub-field's widgets without the cell,
  while `ScreenSupport.listFieldHiddenWidget` keeps the column, so the row's cells shift. Sites in these areas: Edit
  Assocs, Edit Product (features), Edit Invoice Items (product), Party Tasks (task), Store Facilities, Store Parties, Store
  Categories, Edit Product Store (shipping gateways, 2), Find Promotion.
- **`field-row-big` titles.** The terminal draws a `field-row-big`'s `title` nowhere, so fields with `title=""` in such a
  row have no label: Edit Payment Method (name on account, card, expiry, address, city, country, phone) and the other
  forms of `template/party/PartyForms.xml` and the contact dialogs (23 rows in Marble).
- **An empty tui text between links.** A `render-mode` whose tui text is `[]` (the qz print buttons of Shipment
  Detail) still ends the terminal's line of links: Pick, Pack, Package and Insert drew a line each until the four links
  were put before the four qz buttons. An empty text could leave the line whole.
- **The lint** reads `screen/` only: a browser-only text in a `template/` file a screen includes is not in the worklist.
- A field with two widgets (a drop-down and a link) shows its label on both lines (Shipment Detail To Party, Edit
  Payment's payment methods). Cosmetic.

## Left in the excluded areas

The worklist items above, and the `<display text=" "/>` cells of My Account Notifications and My Tasks, Asset Detail and
Detail History, Shipping Pack Items and Facility Products. They were not walked.

## Not changed

- The Report List's chart options (organization, period type, periods, date) have no labels (`title=""`) in either
  client; left as the browser has them.
- Priority as nine radio choices (Shipment Detail, New Sales Order) takes nine lines in the terminal.

## Tests

- `test/OrderDetailActions.spec.js`: a line's details list its reservations, and a change with no user has no By (one
  html render of EditItem with an `AssetReservation` and an audit row with no user; each check fails on the old
  expressions). 4 features passed.
- The regression specs that render the changed screens: OrderDetailActions, RecordPeek, PartyReturnRecords, MoneyRecords,
  ProductContentLocation, RecordScreenScope, PromoCodeWrites, ReceivePurchase, WikiPage, PartyEmailBody, RecordCodes: 30
  features passed. Client: BrowserSmoke, 3 passed.
- `./moq test mr-marble`: 108 features passed; the component is over its budget (11.4 s of 5 s), as it was before
  this batch (the new feature takes 0.07 s); `test/budget` is not changed.
- `moqui lint --screens`: no new Marble finding; `moqui check` on the 28 changed files: no error or warning.
- Acceptance, alone: `./moq accept mr-marble --spec SimpleScreensRender`, 143 features passed (59 of the spec, the
  rest its `dependsOn` flows).

## Second pass: the areas the first pass left out

Batch `terminal2` (branch `mru/terminal2`, Dec 9, 2026), after the stock and projects record passes merged: Asset, Facility,
Shipping, Manufacturing, Project, Task, Request, HumanRes and My Account.

### The worklist

| | Before | After |
| --- | --- | --- |
| Marble | 11 parts in 3 screens (`AssetCalendar.xml:61`, `FacilityCalendar.xml:32`, `ProjectSummary.xml` 9) | 0 |
| All apps | 20 parts in 12 screens | 21 parts in 11 screens (mr-boss `ContactRecord.xml` and `MaintenanceEquipment.xml`, new in BOSS meanwhile; mr-pass, basic-comms, the gallery) |

### How the walk was made

`moqui tui --agent` in line mode on the demo data loaded into this runtime, every screen of the areas (101 paths: the
finds, and one or more records of each kind) at 132 × 120 and 80 × 120, before and after; then `--agent` sessions for the
editors, F10 and the entry loops. The two Shipment Load Pick screens are the picklist PDFs (`html-print`): the terminal
shows their placeholder with the browser address, as for any PDF.

### Fixed

| Screen | What the terminal showed | Now |
| --- | --- | --- |
| Asset Calendar, Facility Calendar | the browser-only `mr-calendar` placeholder | the `calendar` component: the month's events that book the record (`events` transition, `template/work/CalendarMonth.js`), each opening its event; My Calendar reads the same script, and its events and tasks now open too |
| Project Summary (and Edit Project, which includes it) | nine placeholders: four progress bars, four icons, the status chart | text bars with their figures (`[######+++++++++++...] 30% done, 57% left`), the icons as words (Within the estimate, Over the cost budget...); the chart's counts are the links beside it (an empty tui text). The Hrs Budget icon read the estimate's flag; it reads the budget's, in every client |
| My Requests | an error in every client: it extended Find Request's list, whose selected-row forms are not on the screen | a list of its own, one field a column, the open statuses by default |
| Task Summary's resolution, Find Task's row priority | click-to-edit with no choices in the terminal (`editable-load` is the browser's) | the choices in the element (`entity-options`, `option`), both clients |
| 16 lists with stacked columns | two or three lines a row | one field a column, the rest in the column picker: Box Types, Project Progress (2), Project and Task Assignments, Project Summary's parties, Asset Detail's depreciation, Pick Location Moves, Picklist Detail's shipments, Add Shipments, Add Orders, Bulk Create Picklists, Pack Items' issuances, My Account Messages, Scheduled Finds and Time. Row forms keep their keys and inputs as columns |
| ID cells with `<display text=""/>` beside a link (wiki pages, related tasks, task requests, request parties, picklist adds) | the id twice (an empty text is the field's value) | `text=" "`, which the framework now leaves out of the cell |
| Find Message, Edit Milestones | Edit/Thread, and the id/Summary link, on two lines | a column each; the milestone id is the summary link |
| Pack Shipment | the shipment's label grid as a label above each value | a display form, label and value on a line |
| Pack Items | the quantity and package fields with no labels (`field-row-big`, `title=""`) | Item quantity, Package, To pack |
| Status change links (My Account request and message, picklist, asset maintenance; `template/basic/StatusWidgets.xml`) | Status, the status and each transition a line | `Status: Submitted` and the transitions on a line |
| Comments with no subject (Task Summary, Edit Request) | `null` | no line |

Also: three Groovy elvis operators in cells (`?:` to `??`). The Task Summary keys follow the keys guide (Reassign `I`,
Clock in `W`).

Blank cells named by the first pass: My Account Notifications and My Tasks, Asset Detail and Detail History, Pack Items
draw whole now (the framework leaves out a blank text; Detail History's second line is the totals row); Facility
Products has no rows in the demo data.

Row actions: F10 lists the row's actions on the lists looked at (Meter Readings' Correct, Find Task's selection actions
and its row, Edit Lots).

### Entry loops

| Loop | Now |
| --- | --- |
| Task time entry (`EditTimeEntries`) | Hours is the form's `focus-field`; after Add Time or Clock Out the screen comes back with the cursor on Hours: two entries in a row typed with `--agent` (`type 0.5\r`). The browser focuses a `focus-field` on each mount, so the same holds there (not walked) |
| Timer (Task Summary `t`, My Account Time `t`) | a link: `t` starts, `t` again stops, the cursor stays on it |
| BOM line entry (Edit BOM's entry row) | `focus-field="productId"` is declared; not walked: the demo data has no BOM (StockRecords makes one) |

The framework's focus-after-submit fix (fw4, `plans/archive/MR-Upgrade-Framework.md` "Fixes from the record passes") was not yet
merged in the main checkout, so this is master's behaviour.

### Left

- Find Run's Produce and Consume cells (a section-iterate of a link and a label per product) take two lines a product,
  as the first pass left them.
- A value wider than its column in a three-column display form runs into the next label (Asset Detail's location at 132,
  `01010102 [01:01:01:02: ] BCost`): the terminal's layout.
- Picklist Detail's Shipments and People boxes are a third of the width; their lists scroll right.
- `ShipmentLoadPick` and `ShipmentLoadPickAndPack` are PDFs; nothing to give them.

### Tests

- No new regression spec: the changes are layout and terminal texts, checked by the walk. The regression specs that
  render the changed screens, alone (release binary, the machine loaded): WorkProjects 4, StockRecords 3,
  MyAccountRecords 4, ScheduledFindEdit 1, ProjectSummarySource 1, PartyReturnRecords 3, FindWorkQueues 8, MyAccountUpdate 1,
  RecordPeek 1: all passed. RecordScreenScope: 2 of 3; its SEC-DAT-98 feature fails the same way with this batch's Project,
  Task and Request files put back to the base (`RECORD_UNAVAILABLE: Project SPEC_RSS_PROJ`, the project guard the projects
  pass added refuses the milestone render to a user who is no party of the project): left for that area's owner.
- `moqui lint --screens`: Marble's TUI worklist empty (11 before); no new finding in Marble's flagged files; no shortcut
  warning. `moqui check` on the 32 changed XML files: no error or warning.
- Acceptance, alone: `./moq accept mr-marble --spec SimpleScreensRender`, 143 features passed (the spec and its `dependsOn` flows).

### After review

- My Requests leaves out confidential HR cases and shows a request Mantle hides as "Not available", as Find Request does
  (SEC-DAT-98); My Account's Edit Request refuses a hidden request to a party of it too. Saved finds, and Type (with Not)
  and Project in the find dialog.
- The asset and facility calendars' `events` transitions find the record as the user first (a transition runs none of the
  screen's actions): another organization's asset or facility answers no events. A multi-day item that began before the month
  is listed from the month's first day.
- Assignments show the organization by default; Pick Location Moves shows its move links (a link a column); Task Summary's
  resolution is label and value on one line in the terminal.
- Tests: `MyAccountRecords` (My Requests: own rows only, no HR case) and `StockRecords` (the asset calendar's events for an
  own and another organization's asset), 5 of 5 and 4 of 4; WorkProjects 4 of 4; RecordScreenScope 3 of 3 after the merge
  of master. Lint: Marble's TUI worklist empty, no new finding.
