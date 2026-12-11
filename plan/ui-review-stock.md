# Marble ERP — UI review: Stock

Menu entries Asset, Facility, Shipment and Shipping under `/qapps/marble`, and the handheld screens
(`BasicHandheld/Warehouse`), which no app mounts. The inventory was checked against mr-marble `7630ed35` on December 11,
2026. The method, instance and templates are the [guide](ui-review-guide.md)'s.

## 1. Scope and setup

[Buy](ui-review-buy.md) owns the purchase order up to its Receive button, and [Sell](ui-review-sell.md) the order
screens (`Order/OrderDetail`) and returns; receiving from that button, and from Find Shipment's POs to receive, on is
here (STK-01), with Buy's side of it in Buy's file. [Money](ui-review-money.md) owns the bill a receipt raises and the stock reports under Accounting › Reports.
Production issue and output are [Make](ui-review-make.md)'s. [Setup](ui-review-setup.md) owns the Party screens a
shipment's address dialog mounts.

- **Actor.** `marble.stock` (MarbleErpStock): FACILITY_EDIT, STOCK_RECEIVE, STOCK_MOVE, STOCK_ADJUST, STOCK_ISSUE,
  STOCK_COUNT, STOCK_COUNT_REVIEW, STOCK_POLICY_PLAN, STOCK_POLICY_MANAGE, LOT_EXPIRY_EXTEND, SHIPMENT_PICK,
  SHIPMENT_PACK, SHIPMENT_SHIP, SHIPMENT_LOAD_EDIT, SHIPPING_CARRIER_EDIT, QUALITY_INSPECT, QUALITY_DISPOSE,
  MAINTENANCE_RESOURCE_VIEW and _EDIT, PRODUCT_CATALOG_VIEW; the Asset, Facility, Shipment, Shipping and handheld
  screens. It holds no PAYABLE_EDIT, SHIPMENT_UNSHIP, ACCOUNTING_POSTED_EDIT or ACCOUNTING_VIEW.
- **Holder for the paired refusals.** `marble.full`: SHIPMENT_UNSHIP (Un-Ship, Un-deliver, Cancel of a shipped
  shipment), ACCOUNTING_POSTED_EDIT (an asset's Correct Cost & Owner and Depreciation), PAYABLE_EDIT (a receipt's Draft
  bill).
- **Second organization.** `spec_rpw_stock` (password `moqui`), the MarbleErpStock agent of `SPEC_RPW_ORG` that
  [ReceivePurchaseWalk](../test/acceptance/ReceivePurchaseWalk.spec.js) makes, with its facility `SPEC_RPW_FAC`,
  supplier `SPEC_RPW_SUPP` and product `SPEC_RPW_P1`. Ziziwork's records answer it as not found, and its records answer
  `marble.stock` so.
- **Area refusal.** `marble.sell` and `marble.make` are refused the Stock screens.
- **Records.** Ziziwork Retail's `ZIRET_WH` with mr-mantle's demo and flow data (asset 55400 of DEMO_1_1, incoming
  shipment 55400 with its invoice, outgoing shipment 55401, containers `ZWH_P123` and `ZWH_P199`, asset pools
  `ZIRET_JJD` and `ZIRET_POPC`), and mr-boss's warehouse demo,
  [44Warehouse.xml](../../mr-boss/data/demo/44Warehouse.xml), which the instance loads: the second warehouse
  `BOSS_WH_EAST`, the approved purchase order `BOSS_WH_PO`, the shipments `BOSS_WH_SHIP_PICK` (on picklist
  `BOSS_WH_LOAD`), `BOSS_WH_SHIP_PACK`, `BOSS_WH_SHIP_KIT` and `BOSS_WH_SHIP_SHIP`, lots with stock, held, quarantined
  and morgue assets, box types `BOSS_WH_BOX_S` and `BOSS_WH_BOX_M`, the count `BOSS_WH_COUNT`, the forklift
  `BOSS_WH_FORKLIFT`; and [22MaintenanceAssets.xml](../../mr-boss/data/demo/22MaintenanceAssets.xml)'s equipment of
  Ziziwork Services (`BOSS_MNT_COMPRESSOR` with a motor-hours reading, `BOSS_MNT_VAN` with a registration). The BOSS
  dates are fixed and past: `BOSS_WH_LOT_B` expired 2026-01-31 and `BOSS_WH_LOT_R` 2026-03-31, the other lots expire
  2027-12-31, so nothing expires within 30 days. A step that consumes a record consumes it once: each activity names
  what to prepare for a second run.
- **Fixtures and references.** ReceivePurchaseWalk leaves the approved order "SPEC_RPW browser walk" (four of
  `SPEC_RPW_P1`) unreceived, and its terminal order received short with a backorder;
  [ReceivePurchaseBrowser](../test/acceptance/client/ReceivePurchaseBrowser.spec.js) is the browser path of STK-01.
  [ReceivePurchase](../test/ReceivePurchase.spec.js), [StockRecords](../test/StockRecords.spec.js) and
  [StockTierC](../test/StockTierC.spec.js) name the transitions and refusal codes.
- **Handheld mount.** `BasicHandheld/Warehouse.xml` sets `appRoot` to `hhwh` and no app mounts it. As `john.doe`, mount
  it in the review runtime only (never in mr-marble): a `moqui.screen.SubscreensItem` row loaded into the review
  database (`screenLocation` `component://webroot/screen/webroot/apps.xml`, `subscreenName` `hhwh`, `subscreenLocation`
  `component://mr-marble/screen/BasicHandheld/Warehouse.xml`, `menuInclude` `N`), or the same `subscreens-item` in the
  review runtime's conf. Load the row before the instance serves, or restart it with `--db existing` after: the screen
  definitions and the entity are cached. It then serves at `/qapps/hhwh` and `/apps/hhwh`; MarbleErpStock already holds
  its artifact group (`SimpleHhWh`). Record the mount in the batch and remove it after the review.

## 2. Activities

### STK-01 — Receive a purchase order from the order

- **Start.** `marble.stock`, Ziziwork Retail, `BOSS_WH_PO` (approved, no receipt yet; 20 of the lot-tracked sealant
  `BOSS_WH_LOTTED` and 3 of the serialized scanner `BOSS_WH_SERIAL` into `ZIRET_WH`). For a second run, a disposable
  approved purchase order of Retail with two lines (Buy's activity makes one). `spec_rpw_stock` with "SPEC_RPW browser
  walk"; `marble.buy` and `marble.full` for the path from the order. For the Draft bill branch, as `john.doe`, set
  `receiptInvoiceSelfBilledOnly` to Y on Ziziwork Industries' (`ORG_ZIZI_CORP`) accounting preference before Finish
  receipt, and restore it after: Retail inherits Industries' row (Sell's file relies on that inheritance), so never give
  Retail a row of its own. With it set, Mantle does not bill the delivery from Ziddleman, which is not a self-billing
  supplier.
- **Actions.** Find Shipment's POs to receive queue (`Shipment/PurchasesToReceive`, the approved or sent purchase orders
  with a line still to receive in the user's organizations and facilities, one line an order part), then the
  `BOSS_WH_PO:01` row (Enter, or its Receive), which opens `Shipment/ReceivePurchase?orderId=BOSS_WH_PO&orderPartSeqId=01`.
  With no open receipt the page offers Start receipt: the Facility and an Expected date within the week; Enter. On Shipment Detail of the new receipt, in the entry row: 12 of the sealant with a lot and an
  expiry and 1 rejected with a reason; the 3 scanners with serials counted up from a first serial; one line with the
  location left empty and one in another unit the product converts from. Finish receipt with the rest backordered and a
  reason. On the part's next receipt, Receive all. Then, as `marble.full`, Draft bill on the delivered receipt, and the
  order's Receive (`w`) on Order Detail (`Order/OrderDetail`, Sell's route); as `marble.buy`, Order Detail's Receive.
- **Expected result.** Start receipt opens Shipment Detail of the new receipt, which is in Find Shipment's Incoming due
  queue while open (its Expected date within a week or passed). Each Enter adds the receipt line, updates accepted,
  rejected and due in place, and puts the cursor back on the product; an empty location is the putaway suggestion, named
  in the answer. Finish receipt delivers the receipt and the backordered quantity is due on the next one. The assets
  carry the lot, expiry and serials (Find Asset). With the self-billed preference set, the delivered receipt offers
  Draft bill, and the bill `marble.full` drafts is [Money](ui-review-money.md)'s MNY-01 (`marble.money` drafts it from
  Accounting instead, BUY-06); without it, Mantle bills the delivery and the receipt links its bill (Bill n). Reachability
  (built Dec 11, §4): `marble.stock` reaches Receive Purchase from POs to receive (it still has no Order screens, and
  `po BOSS_WH_PO` answers nothing), and the order leaves the queue once nothing is left to receive; Order Detail offers
  Receive (`w`) to `marble.full` and not to `marble.buy`, who holds no Shipment screens.
- **Recovery.** Back on Receive Purchase, Open receipt opens the same receipt, and Start receipt again finds it too. An
  over-receipt is refused by name (OVER_RECEIPT) with nothing posted; the sealant without a lot where its policy asks
  one (LOT_REQUIRED); a serial already used (`SCN-1001`); a rejected quantity without a reason. Draft bill is refused to
  `marble.stock` by Mantle (PAYABLE_EDIT). `spec_rpw_stock` does not find `BOSS_WH_PO`, and `marble.stock` does not find
  "SPEC_RPW browser walk".
- **Keys.** Enter on a POs to receive row; Enter on Start receipt; `w` Open receipt on a later visit; the entry row's fields and Enter; `w` Receive
  all; `F` Finish receipt; `i` Draft bill; `z` Audit log; `w` Receive on the order (`marble.full`); `sh` and the
  receipt's id.
- **Terminal.** The same at 132 × 43 (ReceivePurchaseWalk's path), the entry loop included, from the POs to receive queue;
  at 80 × 24 the band, action rows and lines on the first screen, and POs to receive's first columns.

### STK-02 — Pick a shipment from the To pick queue

- **Start.** `marble.stock`, `BOSS_WH_SHIP_PICK` (Scheduled; 3 of `BOSS_WH_PICKED` for order `BOSS_WH_SO`, on picklist
  `BOSS_WH_LOAD`; the stock `BOSS_WH_PICK_STOCK` at location 01020201). For a second run, a disposable scheduled sales
  shipment of Retail with two lines.
- **Actions.** Find Shipment's To pick queue; open the shipment with Enter; print Pick (`p`, the ShipmentPick document).
  In the pick lines scan the product and location and pick 2; record a short pick of 1 with its reason; put one back;
  pick it again; Finish pick with the rest backordered. Open the picklist (`pk BOSS_WH_LOAD`).
- **Expected result.** Each line shows picked, short and left, and the scan row returns to the product after each Enter;
  Finish pick moves the shipment to Picked and names the backorder; the To pick count falls and To pack rises.
- **Recovery.** A product not on the shipment, or not the row's, is refused (PRODUCT_MISMATCH) with nothing picked; a
  location without the stock is refused; Finish pick with nothing picked is refused by name; Put back asks its check
  box.
- **Keys.** `sh BOSS_WH_SHIP_PICK`, `g s`, the queue, Enter, `p`, the scan row, `M` Short pick, `F` Finish pick, `[`
  `]`.
- **Terminal.** The scan loop at 132 × 43; the pick lines' first columns at 80 × 24.

### STK-03 — Pack in the row and complete the pack

- **Start.** `marble.stock`, `BOSS_WH_SHIP_PACK` (Picked; 4 of `BOSS_WH_PACKED`, to Joe Public's address), the box types
  `BOSS_WH_BOX_S` and `BOSS_WH_BOX_M`; `BOSS_WH_SHIP_KIT` (Picked, a kit at `BOSS_WH_EAST`) for the assembly branch. For
  a second run, the shipment picked in STK-02.
- **Actions.** Find Shipment's To pack queue. On Shipment Detail's lines pack 2 in the row into a new package and 2 into
  the same one; follow a product to the Items tab filtered by it. Pack (`b`) opens Pack Shipment: the active package's
  box type and weight, Weigh, close the package, Complete Pack. On Pack Shipment's Packages tab reopen a package with a
  reason: the shipment goes back to Picked, so close the package and Complete Pack again before STK-04. On the kit, the
  Items tab's Pack/Issue Assembly Components.
- **Expected result.** Each line shows packed, in a package and left; Complete Pack moves the shipment to Packed (and
  again after the reopen); the packages carry their box and weight; the kit's components are issued.
- **Recovery.** Packing more than the line has left is refused; Complete Pack with a line left asks to acknowledge it; a
  reopen without a reason is refused.
- **Keys.** `b` Pack, `W` Weigh, `C` Complete, `E` Edit header, Enter in the row's quantity.
- **Terminal.** Shipment Detail's lines and Pack Shipment's tabs at 132 × 43 (Pack Shipment's Tracking box is cut at
  that width, a framework item of [impl-r2-val-a](impl-r2-val-a.md) Left); 80 × 24 once.

### STK-04 — Ship when ready: rates, labels, tracking and the selection

- **Start.** `marble.stock`, the shipment packed in STK-03 and `BOSS_WH_SHIP_SHIP` (Packed; two packages of
  `BOSS_WH_SHIPPED`, Ground with `TEST_CARRIER` through Mantle's test gateway `TEST_SHIPPING`). No real carrier is
  reached.
- **Actions.** Ship (`d`) on Shipment Detail first, to read its blockers. On Pack Shipment, Rates & Labels: the rates
  per provider, Buy one; Refund Labels on a second package. On `BOSS_WH_SHIP_SHIP`, Tracking: a code and cost for all
  packages; then Ship. On Shipment Packages, Return Labels (every package's at once). Find Shipment's To ship queue:
  select two packed shipments and Ship.
- **Expected result.** The Ship dialog lists each blocker of the readiness and offers Ship only when there is none; the
  shipment moves to Shipped on the status bar with its labels or tracking codes per package; the selection asks once and
  reports each shipment's result.
- **Recovery.** A shipment not ready stays Packed with each blocker named (EMPTY_PACKAGE, TRACKING_REQUIRED, as
  ReceivePurchase checks); in the selection an unready shipment reports its blocker while the other ships; a second Buy
  of the same labels answers the first.
- **Keys.** `d` Ship, `B` Rates & Labels, `t` Tracking, Space and the selection bar.
- **Terminal.** The Ship dialog's blockers and Tracking at 132 × 43; the selection's per-row results.

### STK-05 — Record delivery by hand, refresh tracking and un-ship

- **Start.** `marble.stock` and `marble.full`, the two-package shipment shipped in STK-04, a second shipped shipment for
  Un-Ship, and the incoming shipment 55400 (its receipt billed).
- **Actions.** On Shipment Detail, Record delivery for one package (who received it, the date), then for every package;
  Shipment Packages' own Record delivery on another shipment. Package Tracking: select shipped shipments and Refresh
  tracking; a row's Record delivery. As `marble.full`, Un-Ship a shipped shipment with a reason, ship it again, and
  Un-deliver a delivered outgoing one.
- **Expected result.** "Every package" leaves the first package's date, recipient and note as recorded; the shipment is
  Delivered once every package is, and Set Delivered is not offered while it has packages. Un-Ship returns it to Packed,
  warns that shipping again sends the Shipped email and the EDI 856 again, and leaves its invoice untouched.
- **Recovery.** A delivery with neither recipient nor note is refused; Refresh tracking names a shipment no gateway
  tracks (NO_GATEWAY); Find Shipment's selected Deliver refuses a shipped shipment with packages. `marble.stock` has no
  Un-Ship, Un-deliver or Cancel on a shipped shipment (SHIPMENT_UNSHIP), `marble.full` has them; Un-Ship without a
  reason is refused; shipment 55400's delivery is final (DELIVERY_FINAL). After a row's Record delivery Package Tracking
  comes back with its default find (§4).
- **Keys.** `Y` Record delivery, `K` Refresh tracking, `D` Un-Ship and Un-deliver.
- **Terminal.** Record delivery and Un-Ship's reason at 132 × 43; Package Tracking at 80 × 24.

### STK-06 — Build picklists from a preview and work them

- **Start.** `marble.stock`, the planned picklist `BOSS_WH_LOAD`; two approved sales orders of Retail with stock to
  prepare, one of them then held (Sell's hold).
- **Actions.** Shipping › Bulk Picklist: the filters, Preview Picklists, then Create Picklists. Find Picklist's Planned,
  In progress and On hold queues; select picklists and Start, Hold, Complete and Cancel with a reason. Picklist Detail:
  header, Add Shipment, Add Order, Add Person, Add Equipment; print the load's Pick and Pick and Pack documents.
- **Expected result.** The preview shows the groups and each order part left out with its reason and shortfall, and the
  create makes those groups with the preview's pick-location option; each selected picklist reports its result.
- **Recovery.** The held order is left out as ORDER_HELD; Complete asks first; Cancel without a reason is refused; a
  picklist changed since the list was read is refused; a person of another organization is refused; `marble.sell` is
  refused Shipping.
- **Keys.** `pk BOSS_WH_LOAD`, `g k`, `V` Preview Picklists, `A` Create Picklists, Space and the selection bar.
- **Terminal.** The preview and create at 132 × 43; Find Picklist at 80 × 24.

### STK-07 — Transfer stock between warehouses by its legs

- **Start.** `marble.stock`, `BOSS_WH_TRF_STOCK` (`BOSS_WH_TRF` at `ZIRET_WH`), the destination `BOSS_WH_EAST`;
  `spec_rpw_stock`; the transfers made before the port, `BOSS_WH_SHIP_TRANSFER` and the subcontract dispatch
  `BOSS_WH_SHIP_SUB`.
- **Actions.** Find Shipment's New ▸ New Transfer: from `ZIRET_WH` to `BOSS_WH_EAST`, two products and quantities, dates
  and a reference; it opens. In the Transfer lines box Send 3 of 4 of one line from the named asset and the other in
  full; Ship transfer short. Once shipped, Receive each line at the destination: accepted, 1 rejected with a reason, a
  location. Open `BOSS_WH_SHIP_TRANSFER` and `BOSS_WH_SHIP_SUB`.
- **Expected result.** Each line shows its quantity, sent and to send, then sent, received and in transit; the transfer
  is delivered once received, each leg's message naming what moved.
- **Recovery.** Ship transfer with a line not sent in full is refused unless Ship short is chosen (OUTSTANDING);
  `spec_rpw_stock` does not find the transfer; a rejection without a reason is refused. The older transfer keeps its
  item boxes and pick lines; a line added to an open transfer goes through the Items tab (§4); the subcontract dispatch
  shows no false To send.
- **Keys.** `d` Ship transfer; a line's Send and Receive are row actions (F10 in the terminal).
- **Terminal.** The legs at 132 × 43; the Transfer lines box at 80 × 24.

### STK-08 — Hold, quarantine, release and scrap stock

- **Start.** `marble.stock` and `marble.full`; Find Asset; `BOSS_WH_LOT_AVAIL` (available, lot `BOSS_WH_LOT_A`),
  `BOSS_WH_LOT_QUARANTINE` (quarantined), `BOSS_WH_SER_2` (on hold), asset 55400.
- **Actions.** Find Asset's Available, On hold and Defective or quarantined queues and the quick filter; select two
  available assets and Hold with a reason, then Make Available, Quarantine one, Move one, Scrap one whole. Asset Detail
  of another: Hold, Release hold, Quarantine, Scrap part with a reason, a quantity and the facility's morgue location;
  the status history with its reasons; the peek beside the list.
- **Expected result.** Each selected asset reports its result; the band's status changes; the scrapped quantity is at
  the morgue location; reservations on stock no longer available are re-checked.
- **Recovery.** A hold or quarantine without a reason is refused; a quarantined asset has no Release (its inspection's
  disposition releases it) and its Scrap is refused; reserved stock is refused scrap; the scrap reason is never
  preselected (REASON_REQUIRED). `spec_rpw_stock` finds no Ziziwork asset, and an asset id it posts by hand answers "not
  found". Correct Cost & Owner and Depreciation are absent for `marble.stock` and shown to `marble.full`, whose
  correction re-posts the ledger and asks first.
- **Keys.** `as 55400`, `g a`, `h` Hold, `r` Release hold, `q` Quarantine, `X` Scrap, `m` Move, `E` Edit, `T` TX
  entries, `z` Audit log, Space, `[` `]`.
- **Terminal.** Find Asset's selection and Asset Detail at 132 × 43; Asset Detail's band at 80 × 24.

### STK-09 — Correct lots and work the expiry queues

- **Start.** `marble.stock`, Asset › Lots; the expired lots `BOSS_WH_LOT_B` and `BOSS_WH_LOT_R`; a lot expiring within
  30 days to prepare (New Lot, then stock received into it with STK-10's Receive Direct), since the demo has none.
- **Actions.** Lots' Expired and Expiring queues and the Expiry filter (expired, within 30 days, none). Correct a lot:
  extend its expiry with a reason, then change only its manufacturer. Scrap stock of the prepared lot once it is expired
  or as the expiring one; then of `BOSS_WH_LOT_B`, whose stock is all quarantined or in the morgue. Find Asset's Expired
  and Expiring queues, Only stock on hand and the Expires column.
- **Expected result.** Only the fields filled change; Scrap stock scraps each asset of the lot with stock on hand that
  the user finds, whole, each with its result; the queues count lots with stock on hand.
- **Recovery.** A correction without a reason is refused; `BOSS_WH_LOT_B`'s Scrap stock refuses each of its assets with
  the reason (quarantined or morgue stock), so the success is the prepared lot's; the Expiring filter takes today and
  the 30th day, not the 31st; `spec_rpw_stock`'s Lots list shows no Ziziwork lot.
- **Keys.** `lo BOSS_WH_LOT_B`; Correct and Scrap stock are row actions with no key (a lot is a list row).
- **Terminal.** Lots and its Correct dialog at 132 × 43 and 80 × 24.

### STK-10 — Move, receive directly and adjust stock

- **Start.** `marble.stock`, `BOSS_WH_CASES` (lot `BOSS_WH_LOT_C` at 01020201), a product with stock at `ZIRET_WH` for
  Find Summary (DEMO_1_1), container `ZWH_P123`.
- **Actions.** Asset Detail's Move: a scanned location and a reason; then into a container by its serial. Find Summary
  for the product and facility: Physical Diff opens Adjust Stock with the preview (before, change, after, the assets);
  Post with a variance reason and comments. Receive Direct with a reason. Select Asset: move a product's quantity.
  Detail History of the moved asset.
- **Expected result.** The move posts and the asset shows its new place; Post returns to Find Summary with the quantity
  changed; Detail History lists each change. The value line of the preview is absent (no ACCOUNTING_VIEW).
- **Recovery.** A location of another facility is refused (OTHER_FACILITY); stock that moved since the preview (post the
  same adjustment from two tabs) previews again with a warning, and the fresh preview posts (PREVIEW_CHANGED); Receive
  Direct without a reason is refused; Select Asset's move sent twice answers the first.
- **Keys.** `m` Move, `J` Adjust stock, Enter in the dialogs.
- **Terminal.** Move and Adjust Stock at 132 × 43 (the preview opens a page, not the dialog, §4).

### STK-11 — Count stock

- **Start.** `marble.stock`, `BOSS_WH_COUNT` (in planning; a blind cycle count of location 01020301 at `ZIRET_WH`),
  `BOSS_WH_SHEET_SCRAP` (a physical inventory posted by hand, not a count); a second count to prepare through Mantle's
  `InventoryCountServices` as `john.doe`, since Marble plans none.
- **Actions.** Physical Inventory's In planning, In progress and To validate queues; select `BOSS_WH_COUNT` and Start,
  then Submit for review, then Review; select the second count and Cancel with a reason. Post the counted difference
  from Find Summary's PhI Qty and PhI Diff (Physical Quantity, then Adjust Stock). Open Edit Physical Inventory.
- **Expected result.** Each count moves through its statuses with its own result; the difference posts through Adjust
  Stock as in STK-10.
- **Recovery.** `BOSS_WH_SHEET_SCRAP` in the selection is refused as not available; Cancel without a reason is refused.
  There is no count detail screen for blind entry (§4).
- **Keys.** Space and the selection bar; `J` on the adjustment.
- **Terminal.** The selection at 132 × 43; Find Physical Inventory at 80 × 24.

### STK-12 — Keep containers and asset pools

- **Start.** `marble.stock`, containers `ZWH_P123`, `ZWH_P199` and `BOSS_WH_TOTE_E1`, pools `ZIRET_JJD`, `ZIRET_POPC`
  and `BOSS_WH_POOL`.
- **Actions.** Find Container, Create Container. Edit Container: its fields, its location, Add Asset, remove an asset,
  Pick & Move to Container; Move Container. Find Asset Pool, Create Pool with a reason; Edit Asset Pool: Add Party, Add
  Store, Remove.
- **Expected result.** A container's fields and place save in one step (it moves first); a pool's members are ended, not
  deleted.
- **Recovery.** An asset of another location is refused when added; a refused move leaves the fields unchanged; a party
  or store already in the pool is refused by name (MEMBER_EXISTS); an unknown pool id opens an empty form (§4).
- **Keys.** Enter in the dialogs; `[` `]` from the finds.
- **Terminal.** Edit Container and Edit Asset Pool at 132 × 43.

### STK-13 — Register and keep equipment

- **Start.** `marble.stock`, `BOSS_WH_FORKLIFT` (Retail, in use at `ZIRET_WH`), `BOSS_MNT_COMPRESSOR` (Ziziwork
  Services; meter `BOSS_MNT_COMP_HOURS`: 1200 on 2026-09-01, 1310 on 2026-10-01, 1420 on 2026-11-01), `BOSS_MNT_VAN`
  (registration IL SVC 4471 through 2026-12-31); `spec_rpw_stock`.
- **Actions.** Find Asset's New Equipment (owner, facility, type, in use). Asset Detail's Edit of the forklift. Meters:
  New Meter Reading on the compressor, then Correct one with a reason. Assignments: Change Holder. Registrations: New
  Registration on the van. Move (the Move tab) the forklift to `BOSS_WH_EAST`. Maintenance: Add Planned Maintenance, Add
  Other Maintenance, an attachment on its edit. Calendar: New Event.
- **Expected result.** The equipment is registered for one of the user's organizations; each reading, holder change,
  registration and move is saved and listed.
- **Recovery.** A reading below the last (under 1420), or in the future, is refused; a correction without a reason is
  refused; New Equipment offers only the user's organizations as owner; `spec_rpw_stock` is refused the move. The
  model's meters with their latest readings and a registration's expiry are not shown (§4).
- **Keys.** `E` Edit, `I` New meter reading, `H` Change holder, `m` Move.
- **Terminal.** Meters and the Move tab at 132 × 43; the calendar's terminal text once.

### STK-14 — Keep facility locations, product policy and calendar

- **Start.** `marble.stock`, `ZIRET_WH` and `BOSS_WH_EAST`, `BOSS_WH_PICKED` (stock at `ZIRET_WH`); `spec_rpw_stock`
  with `SPEC_RPW_FAC`.
- **Actions.** Find Facility's Warehouses, Plants and lines and Retail stores queues; New Facility. Edit Facility: Edit
  with a reason, a note, a box type and a location type. Locations: New Location, Close it with a reason, Reopen it.
  Products: Add Product, a row's Edit (minimum, maximum, reorder quantity, snooze with its reason, a change reason), the
  Location levels box's Add Location Level, Edit and Remove with a reason. Calendar.
- **Expected result.** Each change saves through its policy service; a closed location shows in the Closed column.
- **Recovery.** Close of location 01020201, which holds stock, is refused naming what is there; a row changed since the
  page was read is refused (its stamp); a new owner without a reason is refused; each organization's user does not find
  the other's facility.
- **Keys.** `fa ZIRET_WH`, `g f`, `E` Edit; row actions in F10.
- **Terminal.** Locations and Products at 132 × 43; the calendar's terminal text at 80 × 24.

### STK-15 — Keep box types and carriers; replenish pick faces

- **Start.** `marble.stock`, `BOSS_WH_BOX_S`, `TEST_CARRIER`; a pick face below its minimum to prepare (STK-14's
  location level with a minimum above the location's stock).
- **Actions.** Facility › Box Types: Add Box Type, a row's edit; Print Box Types. Carrier Ship Methods: Add Carrier
  Shipment Method, a row's edit. Shipping › Pick Location Moves: the pick faces below minimum, a row's one-step Move;
  Quick Move.
- **Expected result.** Box types and methods save with their stamps; the move fills the pick face and the row leaves the
  list.
- **Recovery.** A row changed since the page was read is refused; a move from stock that moved since is refused
  (SOURCE_MOVED).
- **Keys.** Enter in the dialogs; row actions in F10.
- **Terminal.** Pick Location Moves at 132 × 43 and 80 × 24.

### STK-16 — Work a scanner on the handheld screens

- **Start.** The handheld mount of §1; `marble.stock` at a scanner's width (360 to 480 px); `ZIRET_WH`; a picked sales
  shipment (STK-02's, or a copy).
- **Actions.** `/qapps/hhwh`: the dashboard and its facility; Asset › Receive (a product, quantity, location, reason);
  Select Asset by a scan, then Move; Shipping › Pick Location Moves; Pack Shipment of the picked shipment and its tabs.
- **Expected result.** One column, the scan field focused after each step, each step's result stated; the same rules as
  the desktop screens.
- **Recovery.** A receipt without a reason is refused; a location of another facility is refused; a product the user's
  organizations do not stock is not found.
- **Keys.** The scanner's Enter, Tab between fields.
- **Terminal.** `moqui tui --user marble.stock --path /apps/hhwh` at 80 × 24.

### STK-S — Supporting inspection

- Shipment Detail's other dialogs: Edit, Audit Log, Add Item, Add Dest. Address, Update Address (the Party mount
  `Shipment/ShipmentDetail/UpdateContactInfo`), Add Origin Address, Add Party, Add Content, Edit Attachment, Send Email,
  Produce, Cancel Shipment on an unshipped one.
- The Items tab of an incoming shipment and a transfer: Reserve (ItemReserve), Update Item Asset, Receive Item; a
  customer return's receipt on Shipment Detail of its shipment (`BOSS_WH_RMA_SHIP` of return `BOSS_WH_RMA`, or the
  return of [Sell](ui-review-sell.md)'s SEL-12): the line receipt and its Receive Item dialog
  (`Shipment/ShipmentDetail/ReceiveItem`) take it through `receive#ReturnItems` into quarantine for its inspection; the
  return itself is Sell's (`Return/EditReturn`).
- The print documents, opened as PDF: Shipment Pick, Pack, Insert and By Package (also mounted under Shipping and the
  handheld), the load picks, Print Box Types.
- The own render templates (Shipment Detail, Pack Summary, the asset and facility calendars) in each mode; the Asset and
  Shipping dashboards; `/apps/marble/Shipment/FindShipment` in plain HTML once.

## 3. Screen and mount inventory

### Asset · STK-08, STK-09, STK-10, STK-11, STK-12, STK-13, STK-S, SHL-04

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Asset` | [Asset.xml](../screen/SimpleScreens/Asset.xml) | STK-08 |
| `Asset/Asset` | [Asset.xml](../screen/SimpleScreens/Asset/Asset.xml) | STK-08 |
| `Asset/Asset/AssetCalendar` | [AssetCalendar.xml](../screen/SimpleScreens/Asset/Asset/AssetCalendar.xml) | STK-13 · Dialogs — New Event · Render modes — html, qvt, tui, vuet · Requires — assetId |
| `Asset/Asset/AssetDetail` | [AssetDetail.xml](../screen/SimpleScreens/Asset/Asset/AssetDetail.xml) | STK-08, STK-10, STK-13 · Dialogs — Hold, Quarantine, Scrap, Edit, Depreciation, Correct Cost & Owner, Audit Log · Requires — assetId |
| `Asset/Asset/AssetMaintenance` | [AssetMaintenance.xml](../screen/SimpleScreens/Asset/Asset/AssetMaintenance.xml) | STK-13 · Requires — assetId |
| `Asset/Asset/AssetMaintenance/EditAssetMaintenance` | [EditAssetMaintenance.xml](../screen/SimpleScreens/Asset/Asset/AssetMaintenance/EditAssetMaintenance.xml) | STK-13 · Dialogs — Add Attachment, Edit Attachment · Requires — assetId, assetMaintenanceId |
| `Asset/Asset/AssetMaintenance/FindAssetMaintenance` | [FindAssetMaintenance.xml](../screen/SimpleScreens/Asset/Asset/AssetMaintenance/FindAssetMaintenance.xml) | STK-13 · Dialogs — Add Planned Maintenance, Add Other Maintenance |
| `Asset/Asset/AssetMeters` | [AssetMeters.xml](../screen/SimpleScreens/Asset/Asset/AssetMeters.xml) | STK-13 · Dialogs — New Meter Reading, Correct · Requires — assetId |
| `Asset/Asset/AssetParties` | [AssetParties.xml](../screen/SimpleScreens/Asset/Asset/AssetParties.xml) | STK-13 · Dialogs — Change Holder · Requires — assetId |
| `Asset/Asset/AssetRegistrations` | [AssetRegistrations.xml](../screen/SimpleScreens/Asset/Asset/AssetRegistrations.xml) | STK-13 · Dialogs — New Registration · Requires — assetId |
| `Asset/Asset/DetailHistory` | [DetailHistory.xml](../screen/SimpleScreens/Asset/Asset/DetailHistory.xml) | STK-10 · Requires — assetId |
| `Asset/Asset/FindAsset` | [FindAsset.xml](../screen/SimpleScreens/Asset/Asset/FindAsset.xml) | STK-08, STK-09, STK-13, SHL-04 · Dialogs — New Equipment, Bulk Cost Update |
| `Asset/Asset/FindSummary` | [FindSummary.xml](../screen/SimpleScreens/Asset/Asset/FindSummary.xml) | STK-10, STK-11 · Dialogs — Receive Direct, Physical Diff, PhI Qty, PhI Diff |
| `Asset/Asset/FindSummary/AdjustStock` | [AdjustStock.xml](../screen/SimpleScreens/Asset/Asset/FindSummary/AdjustStock.xml) | STK-10, STK-11 · Opened by Find Summary's Physical Diff and PhI dialogs with the preview · Requires — productId, facilityId |
| `Asset/Asset/FindSummary/PhysicalChange` | [PhysicalChange.xml](../screen/SimpleScreens/Asset/Asset/FindSummary/PhysicalChange.xml) | STK-10 · Requires — productId, facilityId |
| `Asset/Asset/FindSummary/PhysicalQuantity` | [PhysicalQuantity.xml](../screen/SimpleScreens/Asset/Asset/FindSummary/PhysicalQuantity.xml) | STK-11 · Requires — productId, facilityId |
| `Asset/Asset/MoveAsset` | [MoveAsset.xml](../screen/SimpleScreens/Asset/Asset/MoveAsset.xml) | STK-10, STK-13 · Requires — assetId |
| `Asset/Asset/SelectAsset` | [SelectAsset.xml](../screen/SimpleScreens/Asset/Asset/SelectAsset.xml) | STK-10 |
| `Asset/AssetPool` | [AssetPool.xml](../screen/SimpleScreens/Asset/AssetPool.xml) | STK-12 |
| `Asset/AssetPool/EditAssetPool` | [EditAssetPool.xml](../screen/SimpleScreens/Asset/AssetPool/EditAssetPool.xml) | STK-12 · Dialogs — Add Party, Remove, Add Store · Requires — assetPoolId |
| `Asset/AssetPool/FindAssetPool` | [FindAssetPool.xml](../screen/SimpleScreens/Asset/AssetPool/FindAssetPool.xml) | STK-12 · Dialogs — Create Pool |
| `Asset/Container` | [Container.xml](../screen/SimpleScreens/Asset/Container.xml) | STK-12 |
| `Asset/Container/EditContainer` | [EditContainer.xml](../screen/SimpleScreens/Asset/Container/EditContainer.xml) | STK-12 · Dialogs — Pick & Move to Container, Add Asset · Requires — containerId |
| `Asset/Container/FindContainer` | [FindContainer.xml](../screen/SimpleScreens/Asset/Container/FindContainer.xml) | STK-12 · Dialogs — Create Container |
| `Asset/Container/MoveContainer` | [MoveContainer.xml](../screen/SimpleScreens/Asset/Container/MoveContainer.xml) | STK-12 · Requires — containerId |
| `Asset/EditLots` | [EditLots.xml](../screen/SimpleScreens/Asset/EditLots.xml) | STK-09 · Dialogs — New Lot, Correct, Scrap stock |
| `Asset/PhysicalInventory` | [PhysicalInventory.xml](../screen/SimpleScreens/Asset/PhysicalInventory.xml) | STK-11 |
| `Asset/PhysicalInventory/EditPhysicalInventory` | [EditPhysicalInventory.xml](../screen/SimpleScreens/Asset/PhysicalInventory/EditPhysicalInventory.xml) | STK-11 · Requires — physicalInventoryId |
| `Asset/PhysicalInventory/FindPhysicalInventory` | [FindPhysicalInventory.xml](../screen/SimpleScreens/Asset/PhysicalInventory/FindPhysicalInventory.xml) | STK-11 |
| `Asset/dashboard` | [dashboard.xml](../screen/SimpleScreens/Asset/dashboard.xml) | STK-S |

### Facility · STK-14, STK-15, SHL-03, SHL-04

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Facility` | [Facility.xml](../screen/SimpleScreens/Facility.xml) | STK-14 |
| `Facility/BoxTypes` | [BoxTypes.xml](../screen/SimpleScreens/Facility/BoxTypes.xml) | STK-15 · Dialogs — Add Box Type |
| `Facility/CarrierShipMethods` | [CarrierShipMethods.xml](../screen/SimpleScreens/Facility/CarrierShipMethods.xml) | STK-15 · Dialogs — Add Carrier Shipment Method |
| `Facility/EditFacility` | [EditFacility.xml](../screen/SimpleScreens/Facility/EditFacility.xml) | STK-14 · Dialogs — Edit, Add Note, Edit Note, Add Box Type, Add Location Type · Requires — facilityId |
| `Facility/EditFacilityLocations` | [EditFacilityLocations.xml](../screen/SimpleScreens/Facility/EditFacilityLocations.xml) | STK-14 · Dialogs — New Location, Close, Reopen · Requires — facilityId |
| `Facility/EditFacilityProducts` | [EditFacilityProducts.xml](../screen/SimpleScreens/Facility/EditFacilityProducts.xml) | STK-14, STK-15 · Dialogs — Add Product, Add Location Level, Edit, Remove · Requires — facilityId |
| `Facility/FacilityCalendar` | [FacilityCalendar.xml](../screen/SimpleScreens/Facility/FacilityCalendar.xml) | STK-14 · Render modes — html, qvt, tui, vuet · Requires — facilityId |
| `Facility/FindFacility` | [FindFacility.xml](../screen/SimpleScreens/Facility/FindFacility.xml) | STK-14, SHL-03, SHL-04 · Dialogs — New Facility |
| `Facility/PrintBoxTypes` | [PrintBoxTypes.xml](../screen/SimpleScreens/Facility/PrintBoxTypes.xml) | STK-15 · Render modes — html-print (print document) |

### Shipment · STK-01, STK-02, STK-03, STK-04, STK-05, STK-07, STK-S, BUY-05, BUY-06, SEL-08, SEL-12, SHL-04, SHL-09

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Shipment` | [Shipment.xml](../screen/SimpleScreens/Shipment.xml) | STK-02 |
| `Shipment/FindShipment` | [FindShipment.xml](../screen/SimpleScreens/Shipment/FindShipment.xml) | STK-01, STK-02, STK-03, STK-04, STK-05, STK-07, SHL-04 · The POs to receive queue opens its own list (`Shipment/PurchasesToReceive`) · Dialogs — New Outgoing Shipment, New Incoming Shipment, New Transfer |
| `Shipment/PackageTracking` | [PackageTracking.xml](../screen/SimpleScreens/Shipment/PackageTracking.xml) | STK-05 · Dialogs — Record delivery, Show SQL · Templates — ShipmentShip.xml |
| `Shipment/PurchasesToReceive` | [PurchasesToReceive.xml](../screen/SimpleScreens/Shipment/PurchasesToReceive.xml) | STK-01, BUY-05 · Find Shipment's POs to receive queue (saved find `MARBLE_SHP_RECEIVE`); each row opens Receive Purchase for its order part · Templates — FacilityTransitions.xml, PartyForms.xml |
| `Shipment/ReceivePurchase` | [ReceivePurchase.xml](../screen/SimpleScreens/Shipment/ReceivePurchase.xml) | STK-01, BUY-05 · Requires — orderId |
| `Shipment/ShipmentByPackage` | [ShipmentByPackage.xml](../screen/SimpleScreens/Shipment/ShipmentByPackage.xml) | STK-S · Render modes — html-print (print document) · Requires — shipmentId |
| `Shipment/ShipmentDetail` | [ShipmentDetail.xml](../screen/SimpleScreens/Shipment/ShipmentDetail.xml) | STK-01, STK-02, STK-03, STK-04, STK-05, STK-07, STK-S, BUY-05, BUY-06, SEL-08, SEL-12, SHL-04, SHL-09 · Its Items and Packages tabs are separate routes; the shipment's kind decides the lines shown (receipt entry row, pick lines, outgoing lines, transfer lines) · Dialogs — Cancel Shipment, Edit, Audit Log, Add Item, Add Dest. Address, Update Address, Add Origin Address, Add Party, Add Content, Edit Attachment, Send Email, Produce · Render modes — html, qvt, tui, vuet · Templates — ShipmentPacking.xml, ShipmentPicking.xml, ShipmentReceive.xml, ShipmentShip.xml, ShipmentTransfer.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `Shipment/ShipmentDetail/ItemReserve` | [ItemReserve.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/ItemReserve.xml) | STK-S · Requires — shipmentId, orderId, orderItemSeqId |
| `Shipment/ShipmentDetail/ReceiveItem` | [ReceiveItem.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/ReceiveItem.xml) | STK-01, STK-S, SEL-12 · Requires — shipmentId |
| `Shipment/ShipmentDetail/UpdateItemAsset` | [UpdateItemAsset.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/UpdateItemAsset.xml) | STK-S · Requires — shipmentId, productId, assetId |
| `Shipment/ShipmentDetail/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdateContactInfo.xml) | STK-S · Mount of `Party/EditParty/UpdateContactInfo.xml` ([Setup](ui-review-setup.md)'s Party file) · Requires — partyId |
| `Shipment/ShipmentInsert` | [ShipmentInsert.xml](../screen/SimpleScreens/Shipment/ShipmentInsert.xml) | STK-S · Render modes — html-print (print document) · Requires — shipmentId |
| `Shipment/ShipmentItems` | [ShipmentItems.xml](../screen/SimpleScreens/Shipment/ShipmentItems.xml) | STK-03, STK-07, STK-S · Dialogs — Set Packed, Set Delivered, Add Item, Pack/Issue Item, Pack/Issue Assembly Components, Receive Product, Reserve, Update, Receive · Requires — shipmentId |
| `Shipment/ShipmentItems/ReceiveItem` | [ReceiveItem.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/ReceiveItem.xml) | STK-S · Mount of `Shipment/ShipmentDetail/ReceiveItem.xml` · Requires — shipmentId |
| `Shipment/ShipmentItems/UpdateItemAsset` | [UpdateItemAsset.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/UpdateItemAsset.xml) | STK-S · Mount of `Shipment/ShipmentDetail/UpdateItemAsset.xml` · Requires — shipmentId, productId, assetId |
| `Shipment/ShipmentItems/ItemReserve` | [ItemReserve.xml](../screen/SimpleScreens/Shipment/ShipmentDetail/ItemReserve.xml) | STK-S · Mount of `Shipment/ShipmentDetail/ItemReserve.xml` · Requires — shipmentId, orderId, orderItemSeqId |
| `Shipment/ShipmentPack` | [ShipmentPack.xml](../screen/SimpleScreens/Shipment/ShipmentPack.xml) | STK-S · Render modes — html-print (print document) · Requires — shipmentId |
| `Shipment/ShipmentPackages` | [ShipmentPackages.xml](../screen/SimpleScreens/Shipment/ShipmentPackages.xml) | STK-04, STK-05 · Dialogs — Get Labels, Net Print Labels, Update Package, Get Label, Record delivery, Net Print · Render modes — vuet · Templates — ShipmentPacking.xml, ShipmentShip.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `Shipment/ShipmentPick` | [ShipmentPick.xml](../screen/SimpleScreens/Shipment/ShipmentPick.xml) | STK-02 · Render modes — html-print (print document) · Requires — shipmentId |

### Shipping · STK-02, STK-03, STK-04, STK-06, STK-15, STK-S, SHL-04

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Shipping` | [Shipping.xml](../screen/SimpleScreens/Shipping.xml) | STK-06 |
| `Shipping/PackShipment` | [PackShipment.xml](../screen/SimpleScreens/Shipping/PackShipment.xml) | STK-03 · Requires — shipmentId |
| `Shipping/PackShipment/PackItems` | [PackItems.xml](../screen/SimpleScreens/Shipping/PackShipment/PackItems.xml) | STK-03 · Dialogs — Pack/Issue Item · Templates — ShipmentTransitions.xml · Requires — shipmentId |
| `Shipping/PackShipment/PackPackages` | [PackPackages.xml](../screen/SimpleScreens/Shipping/PackShipment/PackPackages.xml) | STK-03 · Dialogs — Update, Reopen, Net Print · Render modes — vuet · Templates — ShipmentPacking.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `Shipping/PackShipment/PackSummary` | [PackSummary.xml](../screen/SimpleScreens/Shipping/PackShipment/PackSummary.xml) | STK-03, STK-04 · Dialogs — Cancel, Net Print · Render modes — html, qvt, tui, vuet · Templates — ShipmentPacking.xml, ShipmentShip.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `Shipping/PackShipment/PackSummary/ShipmentRates` | [ShipmentRates.xml](../screen/SimpleScreens/Shipping/PackShipment/PackSummary/ShipmentRates.xml) | STK-04 · The Rates & Labels dialog's content · Requires — shipmentId |
| `Shipping/PickLocationMoves` | [PickLocationMoves.xml](../screen/SimpleScreens/Shipping/PickLocationMoves.xml) | STK-15 · Dialogs — Move |
| `Shipping/PickLocationMoves/QuickMove` | [QuickMove.xml](../screen/SimpleScreens/Shipping/PickLocationMoves/QuickMove.xml) | STK-15 · Requires — productId, facilityId |
| `Shipping/Picklist` | [Picklist.xml](../screen/SimpleScreens/Shipping/Picklist.xml) | STK-06 |
| `Shipping/Picklist/AddOrder` | [AddOrder.xml](../screen/SimpleScreens/Shipping/Picklist/AddOrder.xml) | STK-06 · Requires — workEffortId |
| `Shipping/Picklist/AddShipment` | [AddShipment.xml](../screen/SimpleScreens/Shipping/Picklist/AddShipment.xml) | STK-06 · Requires — workEffortId |
| `Shipping/Picklist/BulkPicklist` | [BulkPicklist.xml](../screen/SimpleScreens/Shipping/Picklist/BulkPicklist.xml) | STK-06 · Dialogs — Show SQL |
| `Shipping/Picklist/FindPicklist` | [FindPicklist.xml](../screen/SimpleScreens/Shipping/Picklist/FindPicklist.xml) | STK-06, SHL-04 · Dialogs — New Picklist |
| `Shipping/Picklist/PicklistDetail` | [PicklistDetail.xml](../screen/SimpleScreens/Shipping/Picklist/PicklistDetail.xml) | STK-02, STK-06 · Dialogs — Add Person, Add Equipment · Requires — workEffortId |
| `Shipping/Picklist/ShipmentLoadPick` | [ShipmentLoadPick.xml](../screen/SimpleScreens/Shipping/Picklist/ShipmentLoadPick.xml) | STK-06 · Render modes — html-print (print document) · Requires — workEffortId |
| `Shipping/Picklist/ShipmentLoadPickAndPack` | [ShipmentLoadPickAndPack.xml](../screen/SimpleScreens/Shipping/Picklist/ShipmentLoadPickAndPack.xml) | STK-06 · Render modes — html-print (print document) · Requires — workEffortId |
| `Shipping/dashboard` | [dashboard.xml](../screen/SimpleScreens/Shipping/dashboard.xml) | STK-S |
| `Shipping/ShipmentPack` | [ShipmentPack.xml](../screen/SimpleScreens/Shipment/ShipmentPack.xml) | STK-S · Mount of `Shipment/ShipmentPack.xml` · Render modes — html-print (print document) · Requires — shipmentId |
| `Shipping/ShipmentByPackage` | [ShipmentByPackage.xml](../screen/SimpleScreens/Shipment/ShipmentByPackage.xml) | STK-S · Mount of `Shipment/ShipmentByPackage.xml` · Render modes — html-print (print document) · Requires — shipmentId |
| `Shipping/ShipmentInsert` | [ShipmentInsert.xml](../screen/SimpleScreens/Shipment/ShipmentInsert.xml) | STK-S · Mount of `Shipment/ShipmentInsert.xml` · Render modes — html-print (print document) · Requires — shipmentId |

### Handheld screens (`BasicHandheld/Warehouse`, mounted by no app) · STK-16

Routes relative to the review's mount (`/qapps/hhwh`, §1).

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `BasicHandheld/Warehouse` | [Warehouse.xml](../screen/BasicHandheld/Warehouse.xml) | STK-16 |
| `BasicHandheld/Warehouse/Asset` | [Asset.xml](../screen/BasicHandheld/Warehouse/Asset.xml) | STK-16 |
| `BasicHandheld/Warehouse/Asset/ReceiveAsset` | [ReceiveAsset.xml](../screen/BasicHandheld/Warehouse/Asset/ReceiveAsset.xml) | STK-16 |
| `BasicHandheld/Warehouse/Asset/SelectAsset` | [SelectAsset.xml](../screen/BasicHandheld/Warehouse/Asset/SelectAsset.xml) | STK-16 |
| `BasicHandheld/Warehouse/Asset/MoveAsset` | [MoveAsset.xml](../screen/SimpleScreens/Asset/Asset/MoveAsset.xml) | STK-16 · Mount of `Asset/Asset/MoveAsset.xml` · Requires — assetId |
| `BasicHandheld/Warehouse/Shipping` | [Shipping.xml](../screen/BasicHandheld/Warehouse/Shipping.xml) | STK-16 |
| `BasicHandheld/Warehouse/Shipping/PickLocationMoves` | [PickLocationMoves.xml](../screen/BasicHandheld/Warehouse/Shipping/PickLocationMoves.xml) | STK-16 |
| `BasicHandheld/Warehouse/Shipping/PackShipment` | [PackShipment.xml](../screen/SimpleScreens/Shipping/PackShipment.xml) | STK-16 · Mount of `Shipping/PackShipment.xml` · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/PackShipment/PackItems` | [PackItems.xml](../screen/SimpleScreens/Shipping/PackShipment/PackItems.xml) | STK-16 · Mount of `Shipping/PackShipment/PackItems.xml` · Dialogs — Pack/Issue Item · Templates — ShipmentTransitions.xml · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/PackShipment/PackPackages` | [PackPackages.xml](../screen/SimpleScreens/Shipping/PackShipment/PackPackages.xml) | STK-16 · Mount of `Shipping/PackShipment/PackPackages.xml` · Dialogs — Update, Reopen, Net Print · Render modes — vuet · Templates — ShipmentPacking.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/PackShipment/PackSummary` | [PackSummary.xml](../screen/SimpleScreens/Shipping/PackShipment/PackSummary.xml) | STK-16 · Mount of `Shipping/PackShipment/PackSummary.xml` · Dialogs — Cancel, Net Print · Render modes — html, qvt, tui, vuet · Templates — ShipmentPacking.xml, ShipmentShip.xml, ShipmentTransitions.xml · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/PackShipment/PackSummary/ShipmentRates` | [ShipmentRates.xml](../screen/SimpleScreens/Shipping/PackShipment/PackSummary/ShipmentRates.xml) | STK-16 · Mount of `Shipping/PackShipment/PackSummary/ShipmentRates.xml` · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/ShipmentPack` | [ShipmentPack.xml](../screen/SimpleScreens/Shipment/ShipmentPack.xml) | STK-16 · Mount of `Shipment/ShipmentPack.xml` · Render modes — html-print (print document) · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/ShipmentByPackage` | [ShipmentByPackage.xml](../screen/SimpleScreens/Shipment/ShipmentByPackage.xml) | STK-16 · Mount of `Shipment/ShipmentByPackage.xml` · Render modes — html-print (print document) · Requires — shipmentId |
| `BasicHandheld/Warehouse/Shipping/ShipmentInsert` | [ShipmentInsert.xml](../screen/SimpleScreens/Shipment/ShipmentInsert.xml) | STK-16 · Mount of `Shipment/ShipmentInsert.xml` · Render modes — html-print (print document) · Requires — shipmentId |
| `BasicHandheld/Warehouse/dashboard` | [dashboard.xml](../screen/BasicHandheld/Warehouse/dashboard.xml) | STK-16 |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [ShipmentReceive.xml](../template/shipment/ShipmentReceive.xml) | Shipment |
| [ShipmentPicking.xml](../template/shipment/ShipmentPicking.xml) | Shipment |
| [ShipmentTransfer.xml](../template/shipment/ShipmentTransfer.xml) | Shipment |
| [ShipmentPacking.xml](../template/shipment/ShipmentPacking.xml) | Shipment, Shipping, handheld Shipping |
| [ShipmentShip.xml](../template/shipment/ShipmentShip.xml) | Shipment, Shipping, handheld Shipping |
| [ShipmentTransitions.xml](../template/shipment/ShipmentTransitions.xml) | Shipment, Shipping, handheld Shipping |
| [StatusWidgets.xml](../template/basic/StatusWidgets.xml) | Asset, Shipment, Shipping; also Make, Setup, Work and My Account |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | Asset, Facility, Shipment, Shipping, the handheld screens; also Make and Money |
| [ProductTransitions.xml](../template/product/ProductTransitions.xml) | Asset, Facility, Shipment, Shipping, the handheld screens; also Make and Money |
| [PartyForms.xml](../template/party/PartyForms.xml) | Asset, Facility, Shipment, Shipping, handheld Asset; also Make and Money |

### Reconciliation

No `unreached.txt` entry is Stock's. The handheld screens are reached only through the review's mount (§1).

| Route | Disposition |
| --- | --- |
| `BasicHandheld/Warehouse` and its subscreens | The handheld table above; mounted for the review only (§1); STK-16, its print documents STK-S |

## 4. Verification and design reconciliation

References, not coverage:

- [ReceivePurchaseWalk](../test/acceptance/ReceivePurchaseWalk.spec.js) (acceptance, tui renders and posts): start a
  receipt, a line in the entry row, finish short with a backorder, the backorder due next. Not covered: lots, serials,
  rejection, Receive all, the browser.
- [ReceivePurchaseBrowser](../test/acceptance/client/ReceivePurchaseBrowser.spec.js) (client acceptance, 1280 px as
  `spec_rpw_stock`): Enter starts the receipt, two lines with the cursor back on the product. Not covered: refusals,
  1920 px, dark theme, keys beyond Enter.
- [ReceivePurchase](../test/ReceivePurchase.spec.js): receipt from the order, over-receipt refused, Receive all,
  Shipment Detail in qvt once, Ship refused with its blockers, a stale adjustment, another organization's order.
  [StockRecords](../test/StockRecords.spec.js): Find Asset's hold across organizations, the picklist preview's
  ORDER_HELD, the asset calendar, the selected counts and picklists, Shipment Detail's outgoing lines in tui, a pool's
  members. [StockTierC](../test/StockTierC.spec.js): lots, expiry filters and scrap, facility product levels, location
  close and reopen, package delivery and NO_GATEWAY, transfer legs, new equipment and its move. None walks a screen in a
  browser or checks keys, layout or the terminal's look.
- mr-mantle's rules beneath: [ShipmentUnship](../../mr-mantle/test/shipment/ShipmentUnship.spec.js),
  [CancelShipmentGuard](../../mr-mantle/test/shipment/CancelShipmentGuard.spec.js),
  [StockStatus](../../mr-mantle/test/shipment/StockStatus.spec.js),
  [WarehouseShipping](../../mr-mantle/test/shipment/WarehouseShipping.spec.js),
  [WarehouseTransfers](../../mr-mantle/test/shipment/WarehouseTransfers.spec.js),
  [PackShipmentProductGuard](../../mr-mantle/test/shipment/PackShipmentProductGuard.spec.js).

Design-only candidates (MR-Upgrade §11 Left and the batches' notes):

| Candidate | Disposition |
| --- | --- |
| A count workflow (plan, blind entry, review, post): no count detail screen ([impl-r2-stock](impl-r2-stock.md)) | Left (§6.8 borderline, out unless asked); STK-11 records the gap |
| A lot's correction history (the audit log has it) | Left ([impl-r3-stock](impl-r3-stock.md)) |
| A subcontract dispatch (`dispatch#SubcontractStock`) | Left |
| A line added to an open transfer through the Items tab (Mantle has no transfer-line service) | Left; STK-07 |
| An incoming shipment's labels keep the legacy Track Labels | Left (a rule for the user to decide, [impl-r3-stock](impl-r3-stock.md) After review 3) |
| An equipment model's meters with their latest readings; a registration's expiry | Left; STK-13 |
| Receive Entire Shipment of a return or a transfer takes no lot or serial | Left; STK-S |
| Edit Container's Pick & Move and a load's equipment statuses on the legacy services | Left; STK-12, STK-06 |
| Pack Shipment's per-package return label beside the whole shipment's | Left; STK-04 |
| The adjustment preview opens a page rather than the dialog | Left (a dialog's submit navigates in both clients); STK-10 |
| Package Tracking comes back with its default find after a row's delivery | Left; STK-05 |
| An unknown asset pool id opens an empty form | Left ([impl-r2-val-a](impl-r2-val-a.md)); STK-12 |
| `m-record-band` and `m-action-row` have no CSS | For the user to decide with the first findings on the bands |
| Receive Purchase from an order: Stock has no Order screens and opens it only by URL; Buy is offered Receive and refused the screen; only Full has the whole path | Decided Dec 11. Built Dec 11 ([impl-d11-paths](impl-d11-paths.md)): Find Shipment's POs to receive queue opens `Shipment/PurchasesToReceive`, the approved or sent purchase order parts with a line to receive in the user's organizations and facilities, each opening Receive Purchase; Order Detail's Receive shows only to a user who also opens the Shipment screens by their own grants (and holds STOCK_RECEIVE or PURCHASE_ORDER_EDIT). STK-01 walks the path |
| The handheld screens mounted by no app | For the user to decide whether an app mounts them; reviewed by the mount of §1 |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| STK-01 — Receive a purchase order from the order | exercised / partial | Queued and started 100153, entered lot, expiry, rejection and serials; over-receipt refused. Delivered short, finished backorder 100155 by lot, and verified the queue cleared. Full drafted 100156, Stock refused. Paired role checks found valid order 100102 only as foreign Stock and BOSS_WH_PO was hidden from that role. Open receipt repeat and alternate unit remain. [Paired foreign positive](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-foreign-positive.txt), [paired local refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-foreign-refused.txt). STK-UI-001. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-terminal.txt). |
| STK-02 — Pick a shipment from the To pick queue | exercised / partial | Picked two and backordered one; wrong product and missing short-pick location refused; position returned to Scan. Put back, recount and empty-pick branches remain. STK-UI-002. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-02-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-02-terminal.txt), [Pick PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-02-Pick.pdf). |
| STK-03 — Pack in the row and complete the pack | exercised / partial | Packed all four, verified box/carton and 2 lb, and completed the pack. The requested overpack did not give an explicit refusal. Kit, reopen and incomplete-pack branches remain. STK-UI-003. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-03-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-03-terminal.txt). |
| STK-04 — Ship when ready: rates, labels, tracking and the selection | exercised / partial | Ship refused both missing tracking numbers. Test Ground generated two test labels and shipment moved to Shipped. Manual tracking refused on this gateway; refund, return labels and mixed batch remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-04-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-04-terminal.txt). |
| STK-05 — Record delivery by hand, refresh tracking and un-ship | exercised / partial | One package recorded while Shipped, Every package then recorded only the second; both displayed Delivered (Recorded by hand). Recipient and note values, refresh, Un-Ship and Un-deliver remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-05-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-05-terminal.txt). |
| STK-06 — Build picklists from a preview and work them | exercised / partial | With ZIRET_WH selected, Preview ran and reported zero eligible groups and four excluded parts, naming ORDER_HELD for one. Group create, held-order staging, picklist lifecycle and prints remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-06-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-06-terminal.txt). |
| STK-07 — Transfer stock between warehouses by its legs | exercised / partial | Created transfer 100157; sent 3 of 4 and 2 of 2, verified OUTSTANDING without short confirmation, then shipped short. Receive rejected a missing reason; the two destination receipts delivered it. Foreign Stock received Shipment not found for 100157 in terminal. The subcontract fixture displayed two To send despite the documented expectation. STK-UI-004. [Subcontract terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-07-subcontract-terminal.txt). [Foreign terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-07-foreign-terminal.txt). [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-07-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-07-terminal.txt). |
| STK-08 — Hold, quarantine, release and scrap stock | exercised / partial | Terminal asset 100110 refused blank Hold reason, then Held, Released and entered Quarantine without a Release action. Released production output 100109 and verified Available. Batch and scrap remain. [Hold and quarantine](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-08-hold-terminal.txt). [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-08-terminal.txt), [Output release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-04-browser.txt). |
| STK-09 — Correct lots and work the expiry queues | exercised / partial | Applied terminal Expired and Expiring finds. Expiring picked up the lot received in STK-01. Correct refused an empty reason, then extended the review lot from January 5 to January 10. Manufacturer-only and scrap remain. [Correction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-09-correct-terminal.txt). [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-09-terminal.txt). |
| STK-10 — Move, receive directly and adjust stock | exercised / partial | Received ten DEMO_SA_1 into 0801 at ZIRET_WH with a reason for Make. Move, adjustment, detail history and recovery remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-10-receive-direct-browser.txt). |
| STK-11 — Count stock | exercised / partial | Selected BOSS_WH_COUNT in three successive terminal queues and verified confirmations for Start, Submit for review and Review. Cancel and posted adjustment remain. [Terminal lifecycle](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-11-lifecycle-terminal.txt). |
| STK-12 — Keep containers and asset pools | exercised / partial | Created disposable tote C100000 and pool 100000 with a reason in terminal; found ZWH_P123 and entered Edit Container. Added CustJqp and verified MEMBER_EXISTS on the repeat. Store, removal and moves remain. [Members](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-12-members-terminal.txt). [Tote](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-12-create-container.txt), [pool](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-12-create-pool.txt). [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-12-terminal.txt). |
| STK-13 — Register and keep equipment | exercised / partial | New meter reading refused 1400 below the previous 1420; saved and listed 1450. Sampled the forklift calendar at 80 × 24. Equipment create, correction, assignment, maintenance and movement remain. [Meter](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-13-reading-terminal.txt), [calendar](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-13-terminal.txt). |
| STK-14 — Keep facility locations, product policy and calendar | exercised / partial | Opened Warehouses, ZIRET_WH, New Location and Add Product by keyboard; sampled its calendar at 80 × 24. Created and found an unused review location UIR1211. Closed UIR1211 with a reason and opened Reopen. Policy writes and paired refusals remain. [Close/Reopen](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-14-close-location.txt). [Create location](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-14-create-location.txt). [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-14-terminal.txt). |
| STK-15 — Keep box types and carriers; replenish pick faces | exercised / partial | Opened both box and carrier creation dialogs and sampled Pick Location Moves at 80 × 24. Box Types print transferred with curl and opened in PDFKit. Created and found disposable carton UIR_STK_BOX in terminal. Carrier writes and replenishment remain. [Create carton](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-15-create-box.txt). [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-15-terminal.txt), [Box Types PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-15-BoxTypes.pdf). |
| STK-16 — Work a scanner on the handheld screens | exercised / partial | Measured 390 × 844 without initial document overflow; rejected missing reason, received two via Enter, then moved them with a location scan. Handheld Pack and foreign location remain. Mounted route verified at terminal 80 × 24. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-16-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-16-terminal.txt). |
| STK-S — Supporting inspection | exercised / partial | Downloaded and checked three shipping PDFs and sampled the plain HTML find. In the Sell-to-Finance handoff, brought authorized return shipment 100158 to Scheduled, line-received one DEMO_3_1 into Quarantine and verified Delivered. Supporting dialogs and document variants remain. [Return receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-S-return-receive.txt), [Pack PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-S-Pack.pdf), [Packages PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-S-ByPackage.pdf), [Insert PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-S-Insert.pdf), [HTML sample](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/html-samples.txt). |

**STK-UI-001 · P3 · fixed, live retest pending.** On the tracked-only follow-on receipt 100155, `marble.stock` can open and submit Receive all. The dialog explains the restriction but still offers a submit that can only return TRACKING_REQUIRED on that receipt. The named-line receipt and Finish succeeded. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-browser.txt). Owning layer: Marble’s receive action. The planned path should use the individual entry for a lot-tracked backorder. **Refinement batch 3 (2cd2bd55):** Receive all names the lot or serial-tracked lines still due and offers no submit (Mantle refuses the whole receipt while one is due). Live retest: pending.

**STK-UI-002 · P3 · fixed and retested.** `marble.stock` entered a short pick for `BOSS_WH_SHIP_PICK` at 1280 × 720 light. The form showed Location without a required indicator or prefill, and saving named LOCATION_REQUIRED. Picking location 01020201 allowed the save. The extra stop interrupts the scan path. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-02-browser.txt). Owning layer: Marble Short pick form. **Refinement batch 3 (2cd2bd55):** Location is required and starts at the first open line's reserved stock. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Short pick on BOSS_WH_SHIP_PICK as marble.stock starts at line BOSS_WH_SIS_PICK and location 01020201, with no empty choice.

**STK-UI-003 · P2 · fixed and retested.** `marble.stock` entered five in the Pack qty row for `BOSS_WH_SHIP_PACK`, with four left, and pressed Enter. The refreshed row and package showed four packed and none left, without an explicit overpack refusal. Review did not distinguish whether the amount was normalized by the field or service. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-03-browser.txt). Owning layer: Marble row packing form and Mantle packing service. **Refinement batch 2 (mr-mantle c7d34a0b, mr-marble f626e4aa):** pack#ShipmentProduct packed what was left and returned the rest; the typed-quantity transitions now pass refuseExcess, refused with QUANTITY_EXCEEDS_UNPACKED (a scan keeps its fall-through). Guarded by OrderToCashBasicFlow. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: packing 99 of BOSS_WH_PACKED on BOSS_WH_SHIP_PACK as marble.stock says Only 4 of Pack demo hinge left to pack.

**STK-UI-004 · P2 · open.** `marble.stock` opened subcontract dispatch `BOSS_WH_SHIP_SUB` at 132 × 43. The older subcontract fixture showed both picking and Transfer lines, including two To send and an enabled Send row. The activity expects no To send for this dispatch. No subcontract stock was sent during the review. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-07-subcontract-terminal.txt). Owning layer: Marble Shipment Detail’s transfer lines. **Refinement:** the fixture does have 2 to send and Marble offers the issue-and-ship route; the decision to point to the custody move waits on where it goes (BOSS's dispatch screen is absent in a Marble-only install; Mantle's dispatch#SubcontractStock checks its own access).

## 6. Batch record

**2026-12-11 · CST · first batch.** Framework `19c45bbee`, mr-marble `f1aa0173`, mr-mantle `b6ae85af`, mr-boss `2a8ff28e`.
Disposable runtime `target/ui-review/marble-review-uhf1swot`, SSH `127.0.0.1:58659`. Actors `marble.stock` and `marble.full`. Measured 1280 × 720 light, terminal 132 × 43 and 80 × 24. STK-01 and STK-10 partially exercised. Browser `stock-warehouse.localhost:8190` and `stock-full.localhost:8190`. Handheld mount in disposable conf; scanner check pending. STK-UI-001 opened.
[Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/).

**2026-12-11 · CST · second batch.** Same runtime and revisions. Measured 1280 × 720 light on the warehouse browser tab and 390 × 844 on the temporary handheld tab. Exercised the pick, pack and delivery chain, lot/stock queues, dialogs and a handheld receive/move. The receipt preference was restored by the coordinator. Stock test labels used the deterministic gateway. PDF downloads were curl HTTP 200 and opened in PDFKit. STK-UI-002 and STK-UI-003 opened.

**2026-12-11 · CST · third batch.** Same runtime and revisions. Scoped bulk-pick preview named a held order, delivered transfer 100157 after testing two refusals, reviewed count BOSS_WH_COUNT, and verified the meter’s downward refusal and valid reading.

**2026-12-11 · CST · return handoff.** Same runtime and revisions. Sell authorized return 100002; Stock scheduled and received 100158 and handed the accepted unit to Finance for settlement.

**2026-12-11 · CST · fourth batch.** Same runtime and revisions. Terminal created and confirmed a disposable tote, pool, location and box type. Foreign Stock was refused the completed transfer.

**2026-12-11 · CST · fifth batch.** Same runtime and revisions. Verified paired receipt isolation, reviewed the subcontract dispatch display, exercised hold/release/quarantine, corrected the seeded review lot date, added a pool member and verified its duplicate refusal, and closed the test location. STK-UI-004 opened.
