# MR Upgrade phase 0: the review notes that block a screen pass

The open items of [MIGRATION-REVIEW-NOTES.md](MIGRATION-REVIEW-NOTES.md) that [MR-Upgrade.md](MR-Upgrade.md#7-work-plan)
phase 0 names (branch `mru/notes` in mr-marble and mr-mantle). The notes now carry a status on every item.

## What was done

- **appRoot.** `screen/SimpleScreens.xml` sets `appRoot` to `SimpleScreens`, the mount name `MoquiConf.xml` suggests and
  `test/MoquiConf.xml` uses; it was `simple`, so every `//${appRoot}/...` link under `/apps/SimpleScreens` found no screen
  and was disabled. The name is not derived: `sri.getScreenUrlInfo()` gives the request's path, not which of its names
  mounts this screen, and BOSS names its app roots the same way. Mounted under another name, the links are disabled.
- **Second picklist.** Reproduced in mr-mantle `test/work/ShipmentLoads.spec.js` (one `create#ShipmentLoadsForOrders`
  making two picklists): it passes on the current host with `for-update` kept. The cause was the host's transaction
  cache, which a for-update find read past (fixed in mr-moqui fc2e6d9ea, TX-Cache P1 G1), so Mantle's service and
  `ShipmentLoads.js` are unchanged; the new feature guards it.
- **Nested cells in the terminal.** A section in a list cell is now drawn as its nodes (mr-moqui 20d3bcbf1), so a cell of
  links and labels draws (Find Run's Produce and Consume). A section whose widgets are a `container` still drew blank:
  the client's list cell draws text, links and fields, not a container node. Every such cell in mr-marble now has Find
  Run's shape: the container is gone, the entry's links and labels are the section's widgets, and a
  `<label text="&lt;br&gt;" encode="false"/>` ends each entry's line in the browser (html and qvt write `<span><br></span>`;
  the terminal leaves a blank markup label out, and draws each piece on its own line). Links are kept. FindAssetPool
  (Party, Store), FindContainer (Product), FindPhysicalInventory (Assets), FindReturn (Order IDs, an empty id left out),
  FindOrder (Other Parties, Shipments), FindShipment (Other Parties), FindPicklist (Parties, Assets, Shipments),
  Shipping AddShipment and AddOrder, FindProduct (Assoc From), OrgInternalSummary; FindShipment Tracking and FindParty
  Username, text only, are a `label type="div"` per entry. Seen with `moqui tui --snapshot ... --size 150x45` (and 400
  wide for the right-hand columns) on seed and demo data, and the links checked in an html and a qvt render:

  | Screen, column | Before | After (terminal) |
  | --- | --- | --- |
  | FindAssetPool Party, Store | blank | `CustJqp: Joe Public`, `(Customer)`; `Ziziwork Retail Store` |
  | FindPhysicalInventory Assets | blank | `100000`, `-`, `BOSS_ACCT_SUPPLY: ...`, `ATP -1 QOH -1 at ...` |
  | FindContainer Product | blank | `ATP 100 QOH 100`, `DEMO_SA_1: Demo Sub Assembly One`, then the second product |
  | FindReturn Order IDs | blank | `BOSS_ACCT_SO_RETURN` |
  | FindPicklist, FindProduct | blank | `BOSS_WH_PICK: Warehouse Picking`, `BOSS_MNT_COMP_MODEL: ... (Spare Part)` |
  | FindRun Produce, Consume | drew already | unchanged |

  FindParty's Username and Matches and Search's Link need the search index to have rows, which the review runtime has
  not; they have no container and draw as Find Run's do.
- **EventDetail.** The equipment row's status field set `statusId` from `invoice?.statusId` (a copy-paste, null here),
  which replaced the row's own status, so the drop-down had no current status and offered no moves; its description
  came from the row by the relationship name as a map key (`equipmentList_entry?.['WorkEffortAssetAssign#...']`). It
  now reads the row's status item in `row-actions` and keeps the row's `statusId`, as Manufacturing EditRun does. No
  other screen has the copy-paste.
- **Review notes** brought up to date: F9 (min-length 0) fixed in both clients, the fixed host and Mantle items with
  their commits, and each open item's phase.

## Left open

- Framework F8 (draw a container node's children in a list cell, `moqui-tui` `model.rs` `Cell`) is still worth having
  for new screens; mr-marble no longer needs it.
- The other open notes, by phase, are in the notes.

## Tests

- mr-marble `test/AppRootLinks.spec.js` (new): one standalone html render of the HR dashboard under
  `/apps/SimpleScreens`; its `//${appRoot}/Party/FindParty` link has the mount's href. Fails with `simple`.
- mr-marble `test/MyAccountRecords.spec.js`: the existing EventDetail render now has an equipment row, whose status
  drop-down has Assigned selected and Arrive offered. Fails on the old screen.
- mr-mantle `test/work/ShipmentLoads.spec.js`: two picklists in one call, each order on its own load.
- Run on the release binary: `./moq test mr-marble` 60 features passed, 4.2 s of the 5 s budget on a quiet machine
  (5.6 s while other workers built; 4.3 to 4.6 s without this batch); the new checks add about 0.15 s; `./moq test-client
  mr-marble --serve` 3 passed (7.9 s of 10 s); `./moq test mr-mantle --spec ShipmentLoads` 11 passed;
  `moqui lint --screens` exit 0, nothing new in the changed screens.
