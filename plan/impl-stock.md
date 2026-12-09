# MR Upgrade phase 5, batch `stock`: stock, shipping and production

[MR-Upgrade.md](MR-Upgrade.md) §6.8 B, §6.9 B (D6), the §6.1 rows of Asset, Facility, Shipping and Manufacturing
(containers, meters, custody), asset organization scoping, and the §5.4 record pass on Asset Detail, Edit Facility, Edit Run
and the new BOM screen. Branch `mru/stock` in mr-marble and mr-mantle.

## What was built

**Assets by organization.** `MARBLE_USER_ORG` gains Marble's own asset filter (`MARBLE_USER_ORG_AST`; Mantle filters no
asset): its owner is one of the user's organizations, or its facility is one of theirs, as Mantle's `StockScope.js`
`assetAllowed` reads it, so another party's stock and owner-less stock in the user's own warehouse are seen. The facilities
are a new `filterFacilityIds` of Mantle's `setup#UserOrganizationInfo` (the organizations' facilities and the owner-less ones
below them). Every view that joins Asset either aliases both fields (the asset views) or joins it as an optional member
without them (return, party, container, lot views), which `allowMissingAlias` drops, so no view breaks as the Facility filter
would have. `MarbleAccess` keeps the filter apart from `MANTLE_USER_ORG`'s terms. Find Asset's queues are counted again.

**Stock status (Mantle).** `WarehouseTaskServices.change#StockStatus`: hold available stock, release a hold, quarantine
available or held stock, by its status flow, the reason on the audited status (required to hold or quarantine), STOCK_ADJUST,
the user's facilities, an operation key and the record's stamp; a quarantined asset is released only by its inspection's
disposition (HELD_STOCK), and reservations on stock no longer available are re-checked. `change#StockStatuses` runs it per
asset in its own transaction. `AssetRecordServices.update#Container`: a container's own fields and the first place of an
unplaced one (a placed one moves only through `move#Container`).

**Find Asset** selection: Hold and Quarantine (a reason), Make Available, Move (`relocate#Assets`); each asset is found as
the user first, so another organization's posted by hand is "not found", then one Warehouse batch with a result per asset.

**Asset Detail** (§5.4): band (kind, id, status, product, place, quantities, owner); `h` Hold, `r` Release hold, `q`
Quarantine, `m` Move, `J` Adjust, `E` Edit (stock: `update#AssetMetadata`; equipment: `store#MaintenanceEquipment`), `t` TX
entries, `z` Audit; fields as text; status history (with reasons), reservations and detail history collapsed. Correct Cost
& Owner re-posts the ledger, so it shows and runs only with ACCOUNTING_POSTED_EDIT. Meters through `record#MaintenanceMeter`
(Correct posts a correction with a reason; `M` new reading), custody through `change#MaintenanceCustody` (`H`),
registrations through `store#MaintenanceRegistration`, containers through `create#Container` / `update#Container`.

**Shipping (6.8 B).** Pack Shipment: `C` Complete Pack (`complete#Pack`, acknowledging what is left), the active package's box
and weight and `W` Weigh (`edit#ShipmentPackage`), `L` Rates & Labels (a dialog, `PackSummary/ShipmentRates.xml`:
`get#ShipmentRates` per provider, Buy through `request#PackageLabels`), Refund Labels (`refund#PackageLabels`). Shipment
Packages: Get Label, Return Label, Refund Label and Reopen with a reason (`reopen#ShipmentPackage`) per package. Shared
transitions: `template/shipment/ShipmentPacking.xml`. The old Pack Completed dialog (`complete#ShipmentPack` with labels) is
removed. Bulk Create Picklists previews first (`preview#ShipmentLoadsForOrders`: the groups and each order part left out
with its reason and shortfall), then creates those groups through the guarded `create#ShipmentLoadsForOrders`. Pick
Location Moves lists the pick faces below minimum (`find#PickFaceReplenishment`) with a one-step Move (`move#Stock`).
Picklist Detail's shipments, header and people go through `edit#ShipmentLoadMember`, `store#ShipmentLoad` and
`store#ShipmentLoadAssignment`.

**Edit Facility** (§5.4): band, `E` Edit dialog, fields as text, the boxes collapsed. The core fields through
`store#Facility` (FACILITY_EDIT, scope, a reason for a new owner), then the contact details and flags through
`update#Facility`; location types through `store#FacilityLocationType`.

**Production (6.9 B, D6).** What a released BOM requires (`product/Boms.js`, `MethodPolicy.js`): a method organization that is
an internal organization of the user's (`get#CatalogOwnerScope`), METHOD_* to read, METHOD_EDIT to store, METHOD_APPROVE to
release; a product of that organization that is not a pick kit; a positive base quantity in a quantity unit; at least one
consumed component; each line a product of the organization in a unit that converts to its own, consume or by-product, a
positive quantity, scrap 0 to 1, an allocation share only on a by-product and their sum at most one, a known substitution
rule, at most 32 owned features; no cycle at the release date or a later one; legacy import issues acknowledged. Every store
needs a change reason (1 to 255); a release needs the revision `get#BomDetail` or `validate#BomDraft` gave and a date now or
later, after the latest scheduled release. A released line never changes: a change or a removal is a draft that replaces or
ends it at the release; a release writes a MethodReleaseDecision.

Screens (Manufacturing ▸ BOMs, the Make group's): Find BOMs (`find#Boms` by organization and text; New BOM) and Edit BOM
(band; `V` Validate with the findings, `R` Release, `E` Edit header, `P` New Run; the released lines with Change and Remove,
the entry row, the changes to release, the releases collapsed). Mantle reads a field given empty as cleared, so the screens
send only the fields a form gave. Find Run's New is a menu: a production order from a released BOM (`create#ProductionOrder`,
the facility's owner as the organization) or a legacy run. Edit Run says which kind it is: a production order
(`template/work/ProductionOrder.xml`) shows its band and stages, its lifecycle actions with why each is closed
(`get#ProductionLifecycle`, `transition#ProductionOrder` at the run's revision: `a` Release, `S` Start, `h` Hold, `u` Resume,
`C` Complete, `U` Unrelease, `x` Cancel), materials with free and short stock and Issue (`issue#ProductionMaterial`), output
with Receive (`receive#ProductionOutput`), issued material with Return (`return#UnusedMaterial`), receipts and history
collapsed; a legacy run keeps its forms and tabs, its band naming that its issues post to COGS.

## Decisions

- Asset scoping is a filter by owner plus Mantle's own facility-scoped checks in the write services; the screens find a
  record as the user before a write by key (a write by key is not filtered).
- Quarantine release is never a status action: Mantle keeps it to the inspection's disposition.
- Keys follow the shared set and impl-receiving's (`h` `r` `x` `p` `z`, `C` Complete, `W` Weigh/Finish receipt); capitals
  where the lower case is reserved (`V`, `S`, `E`) or taken (`J` Adjust as on invoices).
- The BOM screens sit under Manufacturing (the Make group), not Catalog (Setup).
- A fixed asset's depreciation settings stay on Mantle's `update#Asset` (no Mantle service; fixed assets are Accounting's).

## Left

- Physical Inventory, Find Run, Find Picklist selection: not added. Picklist status links and the load's equipment statuses
  stay on `update#WorkEffort` / `update#WorkEffortAssetAssign` (guarded by `check#ShipmentLoadStatusChange`).
- Box types, carrier methods, facility products and locations (6.8 C) keep their direct writes; Shipment Packages' Update
  dialog keeps `update#ShipmentPackageAndRouteSeg`; return labels are not offered in Rates & Labels (they are per package).
- Legacy runs keep their direct writes (header, notes, equipment, parties, status); production orders' equipment and
  parties are not ported (`store#ProductionEquipment`, `store#ProductionParty`).
- Framework, seen in the browser: a disabled link in a qvt list row (Find Asset's Product for a user without Catalog) shows
  the first row's text on every row.
- `m-record-band`, `m-action-row` still have no CSS.

## After review

- A production order is refused by the legacy run transitions (Run Products, Assets Consumed, Assets Produced, Consume and
  Produce dialogs, and Edit Run's `updateRun`: PRODUCTION_ORDER), whose tabs are left out of its menu: Mantle's legacy issue
  would post to COGS and skip the run's lines, lifecycle and revision.
- The asset filter takes the facility (above). Depreciation settings need ACCOUNTING_POSTED_EDIT and post the stamp; the cost
  correction's new owner is one of the user's organizations.
- Buy in Rates & Labels buys the return labels when the order's store asks (PsstGetReturnLabels) and prints to the user's
  default network printer and locally through QZ, as Pack Completed did.
- New Run's BOM is a choice of the product's released BOMs; Bulk Create Picklists carries the preview's pick-location option
  into the create; Edit Facility removes the parent only when asked; `change#StockStatus` leaves the reservations to Mantle's
  SECA.

## Tests

- mr-mantle `test/shipment/StockStatus.spec.js` (new): hold with a reason and release, a retry, a key conflict, a stale
  stamp, HELD_STOCK, PERMISSION_DENIED for a mover, another organization's asset, the batch. 3 of 3, 0.46 s.
  `test/product/WarehouseTraceability.spec.js`: a feature for `update#Container` (another organization's refused, a field
  left out kept). `test/party/UserOrganizationFacilities.spec.js` (new): `filterFacilityIds`. 16 of 16.
- mr-marble `test/StockRecords.spec.js` (new, regression, as MarbleErpStock and MarbleErpMake with authz on): Find Asset's
  hold of an own and another organization's asset, another party's and owner-less stock in the user's facility found,
  Asset Detail rendered once in qvt; a BOM made, a component added, released, made into a production order shown by Edit
  Run, a legacy issue on it refused with nothing issued, its free material stock the organization's own, Edit BOM rendered
  once in qvt; the picklist preview's ORDER_HELD. 3 of 3, about 0.9 s.
- With MarbleAccess, ListAccess, FindWorkQueues, ReceivePurchase after the merge of master: 22 of 22 (mr-marble feature
  time 3.6 s of 5).
- `moqui lint --screens`: no new flagged site, XSD warning or shortcut warning against master.
- Looked at: `moqui tui --snapshot` at 132×43 and 80×24 of Asset Detail, Find Asset, Meter Readings, Assignments, Edit
  Facility, Find BOMs, Edit BOM, Find Run, Edit Run (legacy), Pick Location Moves, Pack Shipment, Shipment Packages, Picklist
  Detail, Bulk Create Picklists. In the browser client as a MarbleErpStock user: Find Asset's Hold on a selection, Asset
  Detail's `r`; as a MarbleErpMake user: Find BOMs, a line changed and released on Edit BOM, New Run from it, the run
  released, a material issued and part of it returned.
