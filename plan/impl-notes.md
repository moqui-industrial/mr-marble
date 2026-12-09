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
  links and labels draws (Find Run's Produce and Consume). A section whose widgets are a `container` still draws blank:
  the client's list cell draws text, links and fields, not a container node. Those cells of the screens the notes name
  are now a `label type="div"` per entry, the same text and lines in the browser without the links: FindAssetPool
  (Party, Store), FindContainer (Product), FindPhysicalInventory (Assets), FindReturn (Order IDs, empty ids left out),
  FindParty (Username). Seen with `moqui tui --snapshot ... --size 150x45` (and 400 wide for the right-hand columns) on
  seed and demo data, before and after:

  | Screen, column | Before | After |
  | --- | --- | --- |
  | FindAssetPool Party, Store | blank | `CustJqp: Joe Public (Customer)`, `Ziziwork Retail Store` |
  | FindPhysicalInventory Assets | blank | `100000 - BOSS_ACCT_SUPPLY: ... ATP -1 QOH -1 at ...` |
  | FindContainer Product | blank | `ATP 1,000 QOH 1,000 DEMO_UNIT: Demo Product One Unit` (two lines on P199) |
  | FindReturn Order IDs | blank | `BOSS_ACCT_SO_RETURN` |
  | FindRun Produce, Consume | drew already | unchanged |

  FindParty's Username and Matches and Search's Link need the search index to have rows, which the review runtime has
  not; Matches and Link have no container and draw as Find Run's do.
- **EventDetail.** The equipment row's status drop-down read an invoice's `statusId` (null) and a relationship the view
  has not, so it offered no moves and showed no status. It now reads the row's status item as Manufacturing EditRun
  does. No other screen has the copy-paste.
- **Review notes** brought up to date: F9 (min-length 0) fixed in both clients, the fixed host and Mantle items with
  their commits, and each open item's phase.

## Left open

- A `container` in a list cell, still blank in the terminal: FindOrder (Other Parties, Shipments), FindShipment (Other
  Parties, Tracking), FindPicklist (Parties, Assets, Shipments), Shipping AddShipment and AddOrder, FindProduct (Assoc
  From), OrgInternalSummary. Phase 2 reworks these lists; framework F8 (draw a container node's children in a cell,
  `moqui-tui` `model.rs` `Cell`) would fix them all and let the phase 0 cells be links again.
- The other open notes, by phase, are in the notes.

## Tests

- mr-marble `test/AppRootLinks.spec.js` (new): one standalone html render of the HR dashboard under
  `/apps/SimpleScreens`; its `//${appRoot}/Party/FindParty` link has the mount's href. Fails with `simple`.
- mr-marble `test/MyAccountRecords.spec.js`: the existing EventDetail render now has an equipment row, whose status
  drop-down has Assigned selected and Arrive offered. Fails on the old screen.
- mr-mantle `test/work/ShipmentLoads.spec.js`: two picklists in one call, each order on its own load.
- Run on the release binary: `./moq test mr-marble` 60 features passed, 4.2 s of the 5 s budget on a quiet machine
  (5.6 s while other workers built; 4.3 to 4.6 s without this batch); the new checks add about 0.15 s; `./moq test-client mr-marble --serve` 3 passed (7.9 s of 10 s); `./moq test mr-mantle --spec
  ShipmentLoads` 11 passed; `moqui lint --screens` exit 0, nothing new in the changed screens.
