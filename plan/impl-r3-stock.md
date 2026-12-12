# MR Upgrade round 3, batch `r3stock`: stock, shipments and shipping, tier C

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.8's C rows, on branch `mru/r3stock` of mr-marble and mr-mantle. Every
write goes through the rule-bearing Mantle service; each form carries the operation key of its render where the service
posts stock, so a form sent twice answers the first result.

## What was built

**Lots: correct with a reason; expired and near-expiry filters** (WTS `correct#LotMetadata`). Asset ▸ Lots
(`Asset/EditLots.xml`) is one line a lot (id, number, expiry, manufacturer, manufactured) with the Expired and Expiring queues
(seeded saved finds `MARBLE_LOT_EXPIRED`, `MARBLE_LOT_EXPIRING`) and an Expiry filter in the find (expired, expiring within 30
days, no expiry). Each lot has Correct (a reason, and only the fields filled change: number, manufacturer, manufactured, expires,
or the expiry removed; Mantle needs `LOT_EXPIRY_EXTEND` to extend an expiry and `STOCK_ADJUST` for anything else, and refuses a
lot whose stock is not in the user's facilities or is also another organization's) and Scrap stock (below). The inline row
update (`update#Lot`) is gone; New Lot is `AssetRecordServices.create#Lot`. Find Asset has the same Expiry filter, an Only stock
on hand check, an Expires column (the earlier of the asset's end of life and its lot's expiry, as `get#AssetExpiry` reads them)
and the Expired and Expiring queues (`MARBLE_AST_EXPIRED`, `MARBLE_AST_EXPIRING`, stock on hand only). The conditions are
`template/product/StockExpiry.js`, used by the finds and by the queue counts.

**Scrap from an asset or a lot** (WTS `scrap#Asset`): Asset Detail's Scrap (`X`: a scrap, expired or damaged reason, a quantity
or all, a morgue location of the facility when it has one); Find Asset's selection Scrap (each selected asset whole, each in
its own transaction with its own result; another organization's asset "not found"); Lots' Scrap stock (each asset of the lot
with stock on hand that the user finds, scrapped whole, each reported). Mantle refuses quarantined stock (its inspection
disposes it) and reserved stock.

**Facility product policy; close and reopen a location** (`FacilityServices.store#ProductFacilityPolicy`, `close#` and
`reopen#FacilityLocation`). Facility ▸ Products is one line a product (minimum, maximum, reorder quantity, method, days to ship,
ABC class, snoozed until) with Add Product and a row's Edit (every facility-level field, the reorder rule's snooze and its reason,
a change reason; the row's stamp the stale guard), and the Location levels box (a pick face's minimum and move quantity) with Add
Location Level, Edit and Remove with a reason, as Edit Product's Locations has them from the product's side. Facility ▸ Locations
has a Closed column and a row's Close (a reason; Mantle refuses while stock, equipment, containers, open picks, counts or
policies are there, naming each) or Reopen (a reason).

**Refresh tracking; record a delivery for each package** (WTS `track#PackageLabels`, `record#PackageDelivery`). In
`template/shipment/ShipmentShip.xml` (Shipment Detail, Shipment Packages, Pack Shipment's summary): Refresh tracking (`K`, a
shipped shipment with labels; each shipment's result named, one no gateway tracks among them) and Record delivery (`Y`, a
shipped outgoing shipment with packages: one package or every one, who received it or a note, the date). Shipment Packages
has a package's own Record delivery; Package Tracking has the selection's Refresh tracking and a row's Record delivery. The
legacy Track Labels and per-package Track (`CarrierServices.track#ShipmentLabels`) are gone, and Set Delivered is no longer
offered for a shipped outgoing shipment with packages (Record delivery delivers it once every package is).

**Transfers with their send, ship and receive legs** (WTS `create#Transfer`, `issue#TransferStock`, `ship#Transfer`,
`receive#TransferStock`). A transfer showed in Marble as a shipment made by `create#Shipment` with item boxes, picked by the
pick lines, packed on the Pack screen, shipped by Mantle's `ship#Shipment` and received through `receive#TransferStock` (Receive
Entire Shipment and the item dialog). Now Find Shipment's New ▸ New Transfer makes one through `create#Transfer` (from, to, up to
three products and quantities, dates, a reference) and opens it; Shipment Detail of a transfer has the Transfer lines box
(`template/shipment/ShipmentTransfer.xml`): while open, each line's quantity, sent and to send, with a row's Send (from a named
asset or the stock its picks took, a quantity or the rest); then Ship transfer (`d`, with Ship short when a line was not sent in
full); once shipped, each line's sent, received and in transit with a row's Receive (accepted, rejected with a reason, a
location). Receive Entire Shipment stays for the rest.

**Equipment** (`MaintenanceResourceServices`). Meter readings and their rules (`record#MaintenanceMeter`: a cumulative meter
never goes down but by a reset, a correction with a reason, no reading in the future or over another), the custody change
(`change#MaintenanceCustody`) and registrations (`store#MaintenanceRegistration`) were through Mantle already (tier B). This
round: Find Asset's New Equipment registers equipment through `store#MaintenanceEquipment` (the owner one of the user's
organizations, chosen from them; a facility of theirs; a type that is not stock; in use), where `EquipmentServices.create#Equipment`
wrote any owner and status; and equipment moves to another facility of the user's on the asset's Move tab
(`move#MaintenanceEquipment`; Asset Detail's `m` opens it for stock and equipment alike).

## What Mantle gained

- `record#PackageDelivery` for every package (no package named) records only the packages not delivered yet, so a package
  delivered before keeps its own date, recipient and note; it overwrote them (Shipping.js `packageDelivery`). mr-mantle
  `test/shipment/WarehouseShipping.spec.js`'s manual-carrier feature records the second box as "every package" and checks the
  first box's evidence is kept. BOSS calls the service from `template/WarehouseShipParts.xml` (Warehouse ▸ Package Tracking),
  always with a package; its mr-boss specs were not run (no mr-boss worktree).

- `WarehouseTaskServices.get#TransferLines` (after review): a transfer's lines as its legs count them, for a screen; mr-mantle
  WarehouseTransfers.

## Decided on the way

- Keys (docs/Codes-and-Keys.md): `X` Scrap (asset), as Cancel for good; `d` Ship transfer; in Stock `K` Refresh tracking and
  `Y` Record delivery (shipment), both free there. A lot is a list, so Correct and Scrap stock are row actions with no key.
- Near expiry is 30 days, as BOSS's Lots names it, not a policy's `nearExpiryDays` (a list filter has no one product and
  facility to read it for).
- The lot's correction fields start empty ("only the fields you fill change", as BOSS's Correct): a manufactured date posted
  back as shown would differ by its seconds and count as a change needing `STOCK_ADJUST`.
- A lot's Scrap stock scraps each asset whole; part of an asset is scrapped from its record.
- Equipment moves on the Move tab rather than in a dialog of its own, so Asset Detail has one `m` (the screen lint reports a
  second element with the same key whatever their conditions).
- A transfer packed on the Pack screen before this (Packed) keeps Mantle's Set Shipped: `ship#Transfer` takes a transfer in
  Input, Scheduled or Picked only.

## Left

- Lots: the list of a lot's past corrections (BOSS reads them through `ironstone...get#LotCorrections`); the audit log has them.
- Transfers: a line added to an open transfer is still the Items tab's `create#ShipmentItem` (Mantle has no transfer-line
  service); while a transfer is open its pick lines and its Transfer lines both show. A subcontract dispatch's direct move
  (`dispatch#SubcontractStock`) was added Dec 11, 2026: Move beside Send on its lines.
- Package Tracking: after a row's Record delivery the list comes back with its default find, not the one the user had.
- An incoming shipment's labels (a customer's return labels) keep the legacy Track Labels (`CarrierServices.track#ShipmentLabels`);
  see After review.
- Equipment: the model's meters with each one's latest reading (BOSS's Meters tab) and a registration's expiry are not shown.
- The new queues are seed-initial (ZmeMarbleListPresetsWorkData.xml): a database made before loads the file by hand
  ([Upgrading](../docs/Upgrading.md)).

## Tests

- mr-marble `test/StockTierC.spec.js` (new, regression), as non-ADMIN MarbleErpStock users of two organizations with
  authorization on: Lots' Correct (and its refusals: no reason, another organization's lot), the Expired queue (one html render of
  Lots); Find Asset's expiry filter (one html render), the selection's Scrap (another organization's asset not found), Asset
  Detail's partial scrap, a lot's Scrap stock; a facility's product levels (another organization's user refused, a stale stamp
  refused) and a location level added and removed (one html render of Products); a location's close (in use refused, another
  organization's user refused) and reopen; a package's delivery then the rest delivering the shipment (no evidence refused,
  another organization's user refused), Package Tracking's refresh naming NO_GATEWAY (one html render); a transfer made, sent
  (another organization's user refused), shipped short (OUTSTANDING without it) and received, delivering it, each leg's
  message checked; New Equipment registered (another organization as owner refused) and moved (another organization's user
  refused); after review also the Expiring filter's days, Lots' scope, a scrap with no reason and Find Shipment's Deliver. 8 of 8.
- mr-mantle `test/shipment/WarehouseShipping.spec.js` 12 of 12; `test/shipment/WarehouseTransfers.spec.js` 8 of 8.
- The whole mr-marble regression suite (`./moq test mr-marble`, after review, with an mr-boss worktree so the order specs
  have their fixtures): 164 of 164, 21.0 s of the 22 s budget. Before the mr-boss worktree, FindOrderQueues and
  OrderDetailActions failed their setup for want of those fixtures.
- `moqui lint --screens` against the branch's base, mr-marble's lines compared: no change but sites counts (no new flagged
  site, XSD or shortcut warning; nothing of Marble's in the TUI worklist).
- Looked at in `moqui tui` as `marble.stock` at 132 × 43 and 80 × 24, on the demo data and a few records added for it: Lots
  (Correct done, Scrap stock opened), Find Asset's Expired queue, Asset Detail's Scrap, an equipment's Move tab (moved), Facility
  Products (Edit opened) and Locations (Reopen in F10), Shipment Detail and Shipment Packages of a shipped sale (Record delivery),
  Package Tracking (a row's delivery recorded), a transfer's Shipment Detail (a line sent, shipped short, then received), Find
  Shipment's New Transfer.

## After review

1. **One render per mode.** StockTierC no longer renders Shipment Detail in qvt (ReceivePurchase does): the transfer's legs are
   checked by their records and each transition's answer (sent, shipped short, received and delivered).
2. **Find Shipment's selected Deliver** refuses a shipped shipment with packages ("it has packages: record their delivery on
   the shipment"): it would have set it Delivered with no evidence and no package marked delivered.
3. **Tracking an incoming shipment's labels:** the legacy Track Labels is back on Shipment Detail and Shipment Packages for an
   incoming shipment with a gateway's labels. Mantle's `track#PackageLabels` was not extended to incoming shipments: a carrier's
   delivered report marks the packages delivered, and Mantle's ShipmentPackageDeliveredCheckShipment then runs
   `deliver#Shipment`, which for an incoming shipment closes its receipt (and bills a purchase receipt) without anything
   received; that is a rule to decide, not to slip into a tracking refresh. The legacy link only restores what was there.
4. **Lots by the user's stock** (`StockExpiry.js` `lotScope`, as Mantle's lotScope reads a lot): the list shows the lots with
   stock the user finds (MARBLE_USER_ORG's asset filter) and the lots with no stock yet; the Expired and Expiring queues, their
   counts and the expiry filter only lots with stock on hand the user finds. Another organization's lot is in neither.
5. **The scrap reason is chosen, never preselected** (Asset Detail, Find Asset's selection, Lots' Scrap stock): the reason is the
   confirmation; a scrap without one is refused before anything runs (REASON_REQUIRED).
6. **A transfer's lines are Mantle's figures:** Shipment Detail reads them through a new
   `WarehouseTaskServices.get#TransferLines` (Transfers.js `linesOf`: what a subcontract dispatch moved counts as sent, so a BOSS
   subcontract transfer shows no false To send), STOCK_MOVE, STOCK_ISSUE, STOCK_RECEIVE or SHIPMENT_SHIP and either end among
   the user's facilities; mr-mantle WarehouseTransfers checks it on a dispatch moved in part, with an outsider and a planner
   refused.
7. **Nits:** a regression of the Expiring filter's first and last day; Ship short in the spec; Record delivery's package list
   leaves out delivered packages (and Record delivery is not offered once every package is delivered); Find Asset's Only stock
   on hand finds by itself.
