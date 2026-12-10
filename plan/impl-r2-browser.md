# MR Upgrade round 2, batch `r2bmar`: Marble defects from the browser check

Dec 9, 2026. The orchestrator checked Marble's lead screens in the browser client (`/qapps/marble`, 1440 × 900) as
`marble.sell`, `marble.money`, `marble.stock` and `marble.work`; these are the Marble defects it found. The framework batch
of the same round has the compact field overlap, the status bar's keys and focus-field scrolling.

## What was fixed

| # | Screen | Defect | Fix |
| --- | --- | --- | --- |
| 1 | Order Detail | Sell was offered a purchase order's changes (Un-approve, Hold, Close, Email, Invoice, Clone, Recurring, Edit Part, Add Party, Create Return, Close and Complete Part), which Mantle refuses | `OrderScreens.orderAccess`/`partAccess`: by each part's direction, the edit (`SALES_ORDER_EDIT`, `PURCHASE_ORDER_EDIT`) and approve (`SALES_ORDER_APPROVE` or `ORDER_APPROVE`; `PURCHASE_ORDER_APPROVE`) permissions; either side's on a part between internal organizations. The action row, the status bar's moves, the make actions, the part's actions and status links, the lines (row edit, entry row, Reserve, Return, Close, Delete, Details' Update), payments, addresses and promo codes read them; `orderEditable` and each part's `partEditable` are off without the edit permission. PDF, Audit, notes and attachments stay |
| 1 | Find Order | Sell saw the PO queues and found purchase orders by default | A queue shows only to the groups its saved find is shared with (`ListFind.sharedWithUser`; the deprecated `MarbleErpAdmin` gets Full's), for every Marble list; a user of one side finds that side's orders by default (`OrderQueues.defaultType`: Sell sales, Buy purchases; both or neither: any), the queue counts too; the quick filter and a chosen Order Type find any. A purchase order stays readable where the screen's authorization allows |
| 2 | Order Detail | Close's dialog read "Facility null" | The facility only when the part has one |
| 3 | Order Detail | The line row's inputs were too narrow at 1440 | The row edits what changes on a line (§5.4: quantity and price, with their reasons), wider; product and description are text in the row, changed in the line's Details, whose Update now goes through `OrderScreens.updateLine` (a quote's line by `store#QuoteLine`) |
| 4 | Shipment Detail | A pick line's row with a quantity and no scan answered `find#ProductByIdValue`'s raw "Field cannot be empty" | The row's line knows its product: a scan is looked up only when given, and only checks the line. The scan row without a scan says "Scan the product to pick". The two entry rows are intended (a pick per line, and a scan row that picks the line of whatever is scanned) and now read "Check scan" and "Scan any line" |
| 4 | Shipment Detail | The Pack Item form's Product turned red "Required" after a pick | Not a submit of the pack form: after a form's post returns the same screen, every other form with a `focus-field` focuses as it is drawn, the last one (Pack Item's Product) wins, and Quasar validates its required field when it is left. Reported as a framework defect (the framework batch fixes it); here the pack-by-scan form has no `focus-field` while the shipment is being picked |
| 5 | Find Shipment | The default find showed nothing while the queues counted 4, 2 and 2 | The default find is the open shipments (Input, Scheduled, Picked, Packed) estimated to ship or entered in the last year or later, or with neither date (a shipment made by a service or loaded has none), so years-old Input shipments do not flood it (`ShipmentQueues` `recentOnly`) |
| 5 | Find Shipment | Type and Origin Facility wrapped | Type is the kind's word ("Sales", not "Sales Shipment"); the facilities show their ids |
| 6 | Find Order, Find Shipment, Find Invoice | The header took three rows | The tools are one line (`row items-center no-wrap`): the quick filter takes the rest of the line beside New and Reports, which keep their own height. Find Order's quick filter is a big row, so plain html keeps its label whole; the quick filters' labels are short with the detail in the tooltip. Peek is the framework's list views bar (`m-list-views`), above the list: reported |
| 7 | Edit Transaction | An empty display field's label stood alone | A posted transaction's header leaves out the fields with no value (journal, other party, description, posted date, the references), as Order Detail's header does |
| 8 | Asset Detail | Release Hold left BOSS_WH_LOT_HOLD at 0 available | Not Mantle: a hold never takes available-to-promise away (mr-mantle `WarehouseStockChecks` checks that), and Asset Detail reads a held asset as none available. The demo data seeds the held lot with 10 on hand and 0 available to promise, a state a hold never makes: mr-boss `data/demo/44Warehouse.xml` (BOSS_WH_LOT_HOLD and BOSS_WH_LOT_QUARANTINE). Reported, as mr-boss is not this batch's |
| 9 | Task, request and wiki comments | A BOSS comment's HTML showed its tags | `WorkScreens.commentHtml`: a body of an HTML type, or with tags and no type, cleaned by the framework's `StringUtilities.cleanChatHtml` (the safe set, no remote image) with its braces as references for the qvt client; a plain comment stays text. §11's item is closed |
| 10 | Task Summary | A stray "Project" in the action row | The Project and Parent links left the action row; they are links in the record's fields |

## After the review

- **Approve by side.** Mantle's `approve#Order` took `ORDER_APPROVE` for either side (a purchase part with its buyer's gate
  off, the default), and Sell and Buy both held it. Mantle now also takes the side's own permission
  (`PurchaseOrders.js approvePermissions`, `manualHoldAllowed`): `SALES_ORDER_APPROVE` approves an ungated sales part (as
  `approve#SalesOrder` does) and places and releases its Manual hold, `PURCHASE_ORDER_APPROVE` a purchase part's, either an
  internal part's; Resend confirmation, Customer Service's map reads and a return's replacement approval take
  `SALES_ORDER_APPROVE` beside `ORDER_APPROVE`. Sell holds `SALES_ORDER_APPROVE` and Buy `PURCHASE_ORDER_APPROVE`, neither
  `ORDER_APPROVE` (Full and the deprecated Admin keep all three); [Upgrading](../docs/Upgrading.md) ends the older rows.
  Marble's `partAccess` asks Mantle's `approvePermissions`, so an `ORDER_APPROVE` holder is offered a purchase order's Approve
  exactly where Mantle takes it, and the Manual hold and its release as Mantle allows them.
- A quote's lines are keyed on the quote's edit (`quoteEditable`, `SALES_QUOTE_EDIT`), not `SALES_ORDER_EDIT`.
- Receive is offered by `ensure#PurchaseReceipt`'s own permissions (`STOCK_RECEIVE` or `PURCHASE_ORDER_EDIT`), a sale's
  Return… by `SUPPORT_CASE_EDIT` or `RETURN_AUTHORIZE`, a purchase part's Create Return by `SUPPLIER_RETURN_AUTHORIZE`. An
  order with no part yet is offered Add Part by the edit permission of its purpose's side.
- `ListFind.sharedWithUser` reads the user's groups once a request (`getUserGroupIdSet`).

## Tests

- `ListAccess`: Sell on a purchase order and Buy on a sales order are offered no action, each its own side's edit and approve,
  an administrator both, and a user of `ORDER_APPROVE` alone a purchase order's Approve where Mantle's `approveRefusal` takes
  it (the gate off); Sell's Find Order defaults to sales orders and shows no PO queue.
- mr-mantle `PurchaseOrders`: `SALES_ORDER_APPROVE` approves a sales order and is refused a purchase order and its Manual
  hold, `PURCHASE_ORDER_APPROVE` places and releases a purchase order's Manual hold, and `approvePermissions` takes
  `ORDER_APPROVE` for a purchase part with the gate off and not on; `SalesOrderApproval` now admits `SALES_ORDER_APPROVE` on a
  seller with the setting off. Order Detail is not
  rendered again: it is rendered once a mode already (`OrderDetailActions` html, `RecordPeek` qvt), so the rule is checked on
  the function its conditions read.
- `StockRecords`: a pick line's row with a quantity and no scan is not refused for the lookup; the scan row without a scan
  asks for one.
- `FindWorkQueues`: Find Shipment's default find (on its existing qvt render) lists a packed shipment with no entry date, and
  not a delivered one nor one entered over two years ago.
- `WikiPage`: a BOSS comment's HTML cleaned in qvt (kept tags, no script or event attribute, braces encoded) and plain text
  in the terminal, on its existing renders.
- `./moq test mr-marble`: 151 of 151 features passed, 18.8 s of 22 s; `./moq test-client mr-marble --serve`: 3 of 3, 9.9 s of
  14 s; mr-mantle's specs of the changed services (20 specs): 189 of 189, 49.1 s.
  `moqui lint --screens`: no new findings.
