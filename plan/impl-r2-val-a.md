# MR Upgrade round 2, batch `r2valA`: terminal validation of Sell, Buy and Stock

Dec 9, 2026. Item 6 of the screen pass ([MR-Upgrade.md](MR-Upgrade.md#7-work-plan)) done as the validation of the user's
decision: every screen but the lead ones is validated in the terminal only. On a runtime with the demo data loaded,
`moqui tui --agent` as `marble.sell`, `marble.buy` and `marble.stock` (no ADMIN), each screen at 132 × 43 and 80 × 24,
its forms, dialogs, row and selection actions and transitions exercised on demo records, and `marble.sell`,
`marble.buy`, `marble.stock` and `marble.money` refused the areas not theirs. The rows that passed read `TUI (Dec 9)` in
[MIGRATION-STATUS](MIGRATION-STATUS.md) (76 rows).

## What was checked

| Area | Screens | Exercised |
| --- | --- | --- |
| Order (Sell) | Find Order, Order Detail and its Details, Reserve, Quick items, Order Items | New sales order and quote; the entry row, a line's Details (price with reason, quantity), Edit row, Calc, Reserve, Unreserve, Delete, Add Other Item; Edit header, Edit Part, Add/Remove Party, notes; Place (warnings), Approve (`a`), Hold with type and reason, Release; shipment, invoice and Return… from the order; a quote's line, Propose, Send, Accept (refused by the store's inventory rule), Decline with its reason; the queues, quick filter and the selection's Hold and Release with per-row results. Sell refused a PO's Send, Un-approve and Complete Part and a new PO (Mantle) |
| Customer (Sell) | Find Customer, Edit Customer, Financial Info, Customer Data | Update Person, a role added (an internal organization's refused) and deleted, classification, a phone, a note, a new person customer |
| Return (Sell) | Find Return, Edit Return, Add From Orders | A line added from an order, Authorize with reason, header update, return label, a supplier return cancelled from the selection |
| Product Store (Sell) | the store and its seven tabs, Promotion, Promo Code | Store update (reason required), shipping option row, promotion update, a promo code with a party, store party added and ended, a setting (value refused, then saved), a store email; another organization's category and facility refused (Mantle) |
| Order (Buy) | Find Order, Order Detail | New PO, a line at an entered price, Place, Approve, Send, a Purchase hold and its release; Buy refused a sales order's Un-approve |
| Supplier (Buy) | Find Supplier, Edit Supplier, Prices, Financial Info | Buying profile (reason required), a new supplier organization, an update; prices read as Mantle allows |
| Shipment (Stock) | Find Shipment, Shipment Detail, Items, Packages, Receive Purchase, Package Tracking | Receive Purchase from the PO, the entry row's receipt and a rejection with reason, Receive all, Finish receipt; pick by scan, Finish pick; an item reserved; a package; Deliver refused on an incoming shipment |
| Shipping (Stock) | Pack Shipment and its tabs, picklists, Bulk Picklist, Pick Location Moves, dashboard | Pack, close a package, Complete Pack, tracking, Ship; picklist update, Approve, Begin, a person refused (another organization's) |
| Asset, Facility (Stock) | Find Asset, Asset Detail, Move, Find Summary, Adjust, containers, physical inventory; Find/Edit Facility, locations, products | Hold with reason and Release, a move to a location, a difference previewed and posted, a container updated and an asset refused (another location), a selection Hold, a count started and submitted for review from Physical Inventory's selection; facility update (reason), a location, a facility product, a new facility |

Not marked, so a later pass knows: the print screens (Print Order, Shipment Pick/Pack/Insert/By Package, the load picks,
Print Box Types: a PDF, the browser's); Order Detail's ReturnItem and Shipment Detail's ReceiveItem and UpdateItemAsset
dialogs (no fitting demo record); Asset Calendar, Maintenance, Meters, Parties, Registrations, Detail History, Physical
Quantity, Move Container and Edit Lots (rendered only); Box Types and Carrier Ship
Methods (direct, §11); Facility Calendar; Vendor, which Marble does not mount.

## Defects found and fixed

| Screen | Defect | Fix | Test |
| --- | --- | --- | --- |
| Find Order New ▸ Sales Order and Quote | With a store and no Vendor Org (the terminal leaves the one choice unchosen) the order took the user's default organization and Mantle refused the store's customer (CUSTOMER_INVALID) | `OrderScreens.js` `sellerOf`: the store's organization | OrderDetailActions, New dialogs |
| Order Detail | The legacy Create Return (`create#ReturnFromOrder`: no ceilings, no permission) beside Return… on a sale part; a created return was nowhere on the order | Create Return on an approved, sent or completed purchase part only; the open returns between the part's parties linked | OrderDetailActions, the html render |
| Shipment Detail, Pack Shipment, Find Shipment | A Stock user's Cancel of a shipped shipment un-shipped it, cancelled its invoice and reversed its ledger entries, past Un-Ship's `SHIPMENT_UNSHIP` | `ShipmentShip.xml` `cancelShipment`: a shipped shipment needs `SHIPMENT_UNSHIP`; the dialogs hidden and the selection refuses it | StockRecords, holder and non-holder |
| Shipment Packages | A package's details a label above each value (eleven lines) | a display form, three a row | StockRecords, one tui render |
| Picklist Add Shipments | The customer's classes a second line under each row | a column of their own | none: layout only |

## After review (Dec 9)

| Item | Done | Test |
| --- | --- | --- |
| Mantle `cancel#Shipment` | a person's call needs a warehouse permission and the shipment's facility (a drop shipment has none: Mantle's services cancel it), `SHIPMENT_PACK` or `SHIPMENT_SHIP` once packed, `SHIPMENT_UNSHIP` once shipped (ShipmentRecords.js `requirePersonCancel`); Marble keeps only the hiding of a shipped one's Cancel | mr-mantle CancelShipmentGuard |
| Mantle `create#ReturnFromOrder` | a person's call needs its side's return permission (customer: `SUPPORT_CASE_EDIT` or `RETURN_AUTHORIZE`; supplier: `RETURN_AUTHORIZE`) in the order's organization, or, for a customer return, `STOCK_RECEIVE` in a receiving facility of the user's organizations that the part shipped from or its vendor owns (BOSS Warehouse's New Return); the order's customer may return its own order, not another's (ReturnHeaders.js `requirePersonFromOrder`) | mr-mantle ReturnFromOrderGuard |
| Asset pools | Find and Edit Asset Pool through `store#AssetPool`, `store#AssetPoolParty`, `store#AssetPoolStore` with a reason; members ended, not deleted; an Add is `addOnly` (Mantle's, new): a party or store already in the pool is refused by name (MEMBER_EXISTS), never changed | mr-mantle WarehouseOperationPolicy, StockRecords (Add, again, Remove) |
| Buy and returns | MarbleErpBuy holds the Return screens (authz and bundle) and, by the user's call, `SUPPLIER_RETURN_AUTHORIZE` in place of `RETURN_AUTHORIZE` (Mantle's new supplier-side permission; BOSS's Purchasing buyer and administrator moved too); Edit Return offers a return's actions to its side's user only | MarbleAccess, PartyReturnRecords; mr-mantle PurchaseReturns, ReturnPolicies, ReturnFromOrderGuard |
| Small | the new PO's organizations and warehouses the user's; Supplier RMA on a supplier return only; the weigh message's unit `lb`; a held asset "none available" | StockRecords, PartyReturnRecords |

Mantle's callers beneath pass both guards; BOSS's Warehouse, Customer Service and Purchasing specs pass (271 features),
and so do Mantle's return, shipment and pool specs (155). A held asset's ATP field is not a Mantle error: Mantle's reservation finds take available stock only.

## Left

- **Small**: an unknown asset pool id opens an empty form; status words are Mantle's StatusItem descriptions (a PO
  "Placed by Customer", kept by decision).
- **Framework** (for mr-moqui): the agent's `set` on a radio is refused and `do` sends it back to `set` (keys work);
  `key S` (a capital screen key) does nothing where `type S` works; a dynamic drop-down with one choice is left empty
  (Vendor Org, Tracking's package); `field-row-big` draws the title of a row whose fields are all ignored and stacks a
  label-plus-input field a part a line (the phone fields); a box toolbar is cut, not wrapped, in a half-width box (Pack
  Shipment's Tracking at 132); an overlay menu over the rows an answer folds as empty loses its lower rows (132 × 80);
  Home does not scroll back to the header lines above the first focusable.

## Tests

`./moq test mr-marble`: every spec passing within its budget (OrderDetailActions, StockRecords, MarbleAccess and
PartyReturnRecords carry this batch's checks, each failing without its fix); mr-mantle CancelShipmentGuard and
ReturnFromOrderGuard with the flows that call the two services; mr-boss PurchasingRecordAccess and
CustomerServiceAccess; `moqui lint --screens`: nothing new in the changed screens.
