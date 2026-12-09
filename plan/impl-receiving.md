# MR Upgrade phase 3, batch `receiving`: receiving, stock moves and shipping

[MR-Upgrade.md](MR-Upgrade.md) §6.1 (Receiving, Stock moves and changes, Ship and Un-Ship, Containers), §6.3 A (receive from
the order, a draft bill from the receipt), §6.8 A, and the §5.4 record pass on Shipment Detail and Receive Item. Branch
`mru/receiving` in mr-marble and mr-mantle.

## What was built

**Receive a purchase order (6.3 A, 6.8 A).** `Shipment/ReceivePurchase.xml` takes `orderId` and `orderPartSeqId`: the part's
lines with what was received, its receipts, and Start receipt / Receive (Enter), which posts `ensureReceipt`
(`WarehouseTaskServices.ensure#PurchaseReceipt`) and opens Shipment Detail on the receipt. For Order Detail's Receive button
(the orders worker): `//${appRoot}/Shipment/ReceivePurchase/ensureReceipt?orderId=&orderPartSeqId=` as a `link` with
`link-type="hidden-form"` opens the receipt in one step (the transition makes its own operation key; the service finds the
part's open receipt again, so a repeat opens the same one); `//${appRoot}/Shipment/ReceivePurchase?orderId=&orderPartSeqId=`
(GET) shows the part first.

On Shipment Detail of a purchase receipt (`template/shipment/ShipmentReceive.xml`):

- the lines as the screen: product, expected, accepted, rejected, due, unit; then the **entry row** (`ReceiveLineForm`,
  `focus-field` on the product, answering `url="."`): product (id, pseudo id or identifier, through `find#ProductByIdValue`;
  a pack counts its contents), accepted, rejected with a reason, the unit counted (the lines' stock units, their order units
  and units converting to them), lot, expiry (empty: the policy's shelf life), location (empty: the putaway suggestion, named
  in the answer), serials as a list or counted up from a first serial (`generate#TrackingIdentities`, refused when one is a
  duplicate) → `receive#ShipmentStock`. After Enter the cursor is back on the product (checked in the browser walk).
- **Receive all** (`w`, `receive#ExpectedShipment`, confirmed by the dialog), **Finish receipt** (`W`: with something due,
  backorder or close the rest with a reason through `close#ReceiptRemainder`; with nothing due, Set Delivered), **Draft
  bill** (`i`, `InvoiceServices.create#InvoiceFromSource`, basis `received`; Mantle checks PAYABLE_EDIT, so it is offered to
  everyone and refused there). The delivery itself usually bills the supplier already: Mantle's
  ShipmentIncomingDeliveredCreateInvoices (AccountingInvoice.secas.xml, create#PurchaseShipmentInvoices) runs on Delivered
  unless the organization's `receiptInvoiceSelfBilledOnly` is Y, and create#InvoiceFromSource then refuses
  SOURCE_ALREADY_INVOICED. So Draft bill shows only on a delivered receipt with accepted stock not yet billed
  (`AssetReceipt.invoiceId`, as Mantle reads it); otherwise the receipt's bill is a link (Bill n) in the other row.
- Mantle's refusals (OVER_RECEIPT, LOT_REQUIRED, SERIAL_*, PERIOD_CLOSED, ...) are the screen's error message, code first.

`ShipmentDetail/ReceiveItem.xml` (the per-item dialog) receives a purchase receipt through `receive#ShipmentStock` too, with
the fields the policy decides hidden (status, owner, pool, cost, container, notes). A return or a transfer keeps
`receive#ShipmentProduct` and Receive Entire Shipment (`receive#EntireShipment`, now refused for a purchase receipt): their
receipts are the Returns (`receive#ReturnItems`) and Transfers (`receive#TransferStock`) ports, not this batch's.

**Ship (6.1, 6.8 A)** (`template/shipment/ShipmentShip.xml`, used by Shipment Detail, Shipment Packages and Pack Summary): a
sales or other outgoing shipment ships through `ship#OutgoingShipment`; its dialog lists each blocker of `get#ShipReadiness`
and offers Ship (`d`) only when there is none. **Tracking** (`t`): `record#ManualTracking`, code, cost, currency, one package
or all. An incoming shipment's Set Shipped (the supplier's dispatch) and a transfer's keep `ship#Shipment` (the service
refuses them: SHIPPED_ELSEWHERE). The ScheduledNoItems "Set Shipped" became Set Packed (`pack#Shipment`) then Ship.

**Un-Ship (§3 Kept)**: new Mantle service `WarehouseTaskServices.unship#Shipment` (Shipped → Packed, Delivered → Shipped by
the status flow, a reason, the facility scope (the origin, else an incoming shipment's destination), an operation key; the
delivery of an incoming shipment, a return either way or a shipment with a billed receipt is final: DELIVERY_FINAL; it touches
no invoice) behind a new permission **`SHIPMENT_UNSHIP`** (mr-mantle
`data/10-seed/InventoryAndQuality.xml`, granted to ADMIN; seed so an existing database gets it). No such permission existed.
The dialog (`D`, the reason its confirmation) shows only to a holder, Un-deliver only on an outgoing shipment, and warns that
shipping again sends the Shipped email and the EDI 856 again. The raw `update#Shipment` transitions are gone.

**Pick (6.8 A)** (`template/shipment/ShipmentPicking.xml`, outgoing shipments and transfers in Input or Scheduled; a
transfer's line has no order and is picked from a scanned location or asset, as pick#ShipmentStock takes it): the order lines with
picked, short and left, each row with its own pick (scan product, quantity, location); a scan row picks the first line of the
scanned product (`focus-field`, the entry loop). A product not on the shipment, or not the row's, is refused
(PRODUCT_MISMATCH, as BOSS's Pick does in its screen); then `pick#ShipmentStock`. **Short pick** (`M`, `record#ShortPick`),
**Put back** (`reverse#Pick`, confirmed by its check box), **Finish pick** (`m`, `finish#Pick` with Backorder). They replace
the raw Set Picked (`update#Shipment`) and the scan pick (`pickMove#ShipmentProduct`).

**Stock moves and changes (6.1)**: Move Asset → `move#Stock` (a scanned location, else a container by id or serial; a reason;
the pool and facility no longer change on a move: another facility is OTHER_FACILITY). Move Container and Edit Container's
location → `move#Container`; Edit Container's add and remove → `attach#AssetToContainer`, `detach#AssetFromContainer`.
Physical Quantity, Physical Difference and Find Summary's Physical Diff → **Adjust Stock** (`Asset/Asset/FindSummary/AdjustStock.xml`):
the dialog's Preview opens the screen with `preview#StockAdjustment` (before, change, after, the assets, the value with
ACCOUNTING_VIEW) and Post (variance reason, comments) sends its fingerprint to `adjust#Stock`, which refuses a stock that moved
since (PREVIEW_CHANGED): the screen then previews again with a warning rather than an error, so the fresh fingerprint is
the one posted next (an error would redraw the form with the request's stale one). Find Summary's Receive Direct and the
handheld's Receive → `receive#AdHocStock` (a reason required). Its form drops the fields receive#AdHocStock does not take:
the container, the pool, the status (the receipt step's location type gives it) and the received date (now); the
manufactured date and notes too (the reason is kept on the receipt). Edit Container moves first and saves its own fields
after, so a refused move leaves nothing changed.

**Record pass (§5.4) on Shipment Detail**: a header band (type, id, status, from → to, facility, the date that matters), a
read-only `status-bar` of the in or out stages, three action rows (status; documents and labels; other and the linked
records), the receipt or pick lines first, the side boxes (Payments, Parties, Content n, Emails n) collapsed; the Customer and
Order Notes danger boxes stay open. The qz print buttons and the return scan have an empty terminal text, so the terminal
draws no browser-only boxes in the action row.

## Keys (F2)

Shared with the other records: `d` Ship, `x` Cancel, `i` Invoice (the draft bill), `p` PDF (the pick list), `z` Audit. A
shipment's own, proposed: `w` Receive all, `W` Finish receipt, `m` Finish pick, `M` Short pick, `b` Pack (the Pack screen),
`t` Tracking, `D` Un-Ship (Shift with Ship's `d`). Receive Purchase: `w` Open receipt. None collides with h r i l u, a, or
`moqui_lib::shortcut::RESERVED`; `lint --screens` reports no shortcut finding.

## Grants

- `SHIPMENT_UNSHIP` is `MarbleErpFull`'s (permission and bundle row, `ZmeMarbleErpSetupGroupsData.xml`, seed-initial: a
  database made before needs that file loaded by hand) and `MarbleErpAdmin`'s (`ZmeMarbleErpSetupPermissionData.xml`, seed),
  never Stock's.
- MarbleErpStock has no PAYABLE_EDIT, so a Stock user's Draft bill is refused by Mantle (Money's or Full's work).

## Mantle: the open receipt

`Receiving.js` `openReceiptStatuses` now counts Shipped (the supplier's dispatch) with Input and Scheduled, as Marble's
Receive Purchase and Shipment Detail do, so `ensure#PurchaseReceipt` opens a dispatched receipt instead of making a second
(mr-mantle WarehouseReceiving's first feature checks it; BOSS's PurchasingReceiving and WarehouseReceiving pass).

## Left

- Returns and transfers still receive through `receive#ShipmentProduct` / `receive#EntireShipment`, and Pick Location Moves,
  Select Asset (both) and Quick Move through `move#Product` / `moveVerify#Product`; Edit Container's Pick & Move to Container
  through `pickMove#ProductToContainer`; Set Scheduled and Deliver through Mantle's status services. Not in §6.1's list.
- The adjustment preview opens a page from the dialog rather than showing in the dialog itself (a dialog's submit navigates in
  both clients); Post returns to Find Summary.
- The lines of an outgoing shipment are still the item boxes below (pack, issue, reserve); only picking got a flat list.
- `m-record-band` and `m-action-row` are style names with no CSS yet.
- Receive Purchase reads the order and its part as finds under the user's organization filters (another organization's
  order is "not found").
- ShipmentDetail is long at 80 × 24 (the header form below the lines); the item boxes and header form are a later pass.

## Tests

- mr-mantle `test/shipment/ShipmentUnship.spec.js` (new, regression): a holder un-ships with a reason (no reason refused, a
  retry answers the first), the shipment's invoice untouched, and it ships again; an incoming shipment un-ships at its
  destination, its delivery is DELIVERY_FINAL, another organization's is RECORD_UNAVAILABLE; a sales delivery goes back to
  Shipped; a packed one is NOT_SHIPPED; a SHIPMENT_SHIP holder is refused. 4 of 4, 1.0 s.
- mr-mantle `WarehouseReceiving`: its first feature also opens a Shipped receipt as EXISTING. With WarehouseReturns,
  WarehouseQuality, PurchaseRevisions, PurchaseReceipts and PurchaseReturns, 40 of 40; mr-boss PurchasingReceiving and
  WarehouseReceiving (ensure#PurchaseReceipt's other callers), 8 of 8.
- mr-marble `test/ReceivePurchase.spec.js` (new, regression, a MarbleErpStock user with authz on): the receipt from the order,
  a line in the entry row, an over-receipt refused by name with nothing posted, Receive all delivering it; Shipment Detail of
  the receipt rendered once in qvt (header band, lines, entry row, the `w` key); a packed sales shipment refused Ship naming
  EMPTY_PACKAGE and TRACKING_REQUIRED; a stale adjustment previews again and the fresh preview posts; Receive Purchase does not
  show another organization's order. 4 of 4, 1.1 s. `MarbleAccess` 4 of 4 with the grants.
- Acceptance, each alone: `test/acceptance/ReceivePurchaseWalk.spec.js` (the terminal walk: tui renders and posts of start,
  a line, short with a backorder, the backorder due on the next receipt) 1 of 1; `test/acceptance/client/ReceivePurchaseBrowser.spec.js`
  (Chromium as the Stock user: Enter starts the receipt, the cursor in the product, two lines received, back on the product
  each time) passed before the merge of master; after it the suite's server does not start, as its fixture
  SimpleScreensRender fails on Task/FindTask (lists-b's: "cannot read property 'map' of null"), not on this batch's screens.
- Not committed: every changed screen rendered in qvt and tui on the test data (no error), Adjust Stock previewed and posted,
  a wrong move location, a wrong pick product and an empty finish refused by name; `moqui tui --snapshot` of Shipment Detail
  (a purchase receipt, a sales shipment to pick) at 132 × 43 and 80 × 24, and of Receive Purchase.
- `moqui lint --screens`: no new finding; the shortcut check is clean; the TUI worklist lost ShipmentDetail's five
  browser-only parts.
