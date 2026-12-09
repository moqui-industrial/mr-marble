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
