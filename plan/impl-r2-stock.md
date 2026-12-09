# MR Upgrade round 2, batch `r2stock`: stock, production, bank files and work

Dec 9, 2026. Closes [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Stock and shipping, Work, and Money group and bank files items
(§6.8, §6.9, §6.12 B), on branch `mru/r2stock` of mr-marble, mr-mantle (after review) and mr-boss (a document).

## What was built

**Selection on three finds** (§5.3), each row in a transaction of its own with a message for each, the find kept:

- Physical Inventory: Start (`start#Count`), Submit for review (`submit#Count`), Review (`review#Count`) and Cancel with a
  reason (`cancel#Count`), Mantle's `InventoryCountServices`. A physical inventory that is not a count (one posted by
  hand) is refused there as not available. Posting a reviewed count stays its own step.
- Find Picklist: Start, Hold, Complete and Cancel through `change#ShipmentLoadStatus`, each load's stamp as read at the
  action (as Find Invoice does).
- Find Run: Release, Start, Hold and Cancel (a reason), Resume, Complete through `batch#ProductionAction`, one operation
  key a render; a legacy run is refused by the screen (its status is changed on its page, D6).

**An outgoing shipment's lines** (§5.4): Shipment Detail lists them one line a product (quantity, picked, packed, in a
package, left, unit), packed in the row (`pack#ShipmentProduct`, into the package chosen or a new one); the product links
to the Items tab filtered by it, where the sources, reservations and issuances stay. While it is picked the pick lines are
its lines. The header form is an Edit dialog (`E`) and its fields are text. At 80 × 24 the band, the action rows and the
lines are on the first screen (`moqui tui --snapshot --size 80x24`, a picked and a packed sales shipment, a purchase one).
The item boxes stay for incoming shipments and transfers.

**Return labels for the whole return**: Mantle supports both. Edit Return's Return label (`t`) is `request#ReturnLabel`,
one package on the approved customer return's shipment, bought through the gateway and recorded before it is sent. Shipment
Detail and Shipment Packages' Return Labels buy every package's at once (`request#PackageLabels` with `returnLabels` Y and
no package, `template/shipment/ShipmentPacking.xml` `ReturnLabelsSection`); the per-package legacy Get Return Label is gone
from Shipment Packages. Pack Shipment's packages (under Shipping, not this batch's) keep their own.

**Production equipment and people** (§6.9), on Edit Run for both kinds of run: Mantle's `get#ProductionResources`,
`store#ProductionEquipment` (assign with dates and comments, release) and `store#ProductionParty` (supervisor or operator,
remove), each with the run's revision and a key of the render; the direct `WorkEffortAssetAssign` and `WorkEffortParty`
writes are gone. A run's equipment goes through Mantle; a legacy run with no owner is scoped by its facility's organization
(after review, below).

**Money's path to a bank's payment files**: Accounting › Payments › Bank Files (`Accounting/Payment/BankFiles.xml`, from
Find Payment's Checks & files menu and Edit Payment's "In File"): with no payment method, the internal organizations' bank
accounts that pass `check#BankAccess` read; with one, its files. The transitions and widgets of Party › Payment Method › Files
moved to `template/account/PaymentMethodFiles.xml`, which both screens include with the same `always-actions`
(`requireRead`, `fileOf`). Setup is denied the new screen too (`MarbleBankFiles`, seed); Money reaches it by its Accounting
grant. mr-boss `docs/security/Attack-Surface-Apps-BOSS.md` (Payment method files, Bank files) updated.

**A cross-project unbilled queue** (§6.12): Find Project's Unbilled and To bill queues (`MARBLE_PRJ_UNBILLED`,
`MARBLE_PRJ_TO_BILL`, seed-initial rows added), counted like the others, with Unbilled and Ready hours and a Bill link to
the project's Time Entries with its Bill project dialog open (`create#ProjectInvoice`). `template/work/WorkQueues.js`
`unbilled`: for one who manages money `get#UnbilledSummary` over the projects the user sees, for anyone else the billable
time not invoiced that `find#TimeEntries` shows, by project.

**Side box ids** on the record screens of this batch (Shipment Detail, Items, Packages; Edit Payment; Edit Payment Method;
Edit Return; Edit Run, Run Products; Edit Physical Inventory, Edit Asset Pool, Edit Container, Edit Asset Maintenance; Task
Summary), short and stable; boxes in a section-iterate (a package, an item, a file diff) have none.

## Decisions

- Keys added, for docs/Codes-and-Keys.md (r2adopt's): `E` Edit (shipment), `t` Return label (return; Orders and money's
  `t` was free, Stock's is Tracking).
- Shipment Detail is rendered in tui by the new spec (ReceivePurchase renders a receipt's in qvt; the screen has terminal
  texts of its own).
- Find Run's selection takes Mantle's batch (its results, blocked or failed) rather than a call per row.
- The unbilled queues list projects, not entries: a project is what is billed.

## Left

- Pack Shipment's per-package Return Label (Shipping, not owned).
- Physical Inventory has no count detail screen (plan, blind entry, post): a count is posted elsewhere (§6.8 borderline).
- The unbilled queues' presets are seed-initial: a database made before loads `ZmeMarbleListPresetsWorkData.xml` by hand.

## Tests

- mr-marble `test/StockRecords.spec.js` (regression): the selected counts, picklists and runs (own changed, another
  organization's refused, a legacy run refused by the screen); Shipment Detail's outgoing lines in tui; a legacy run's
  equipment and person through Mantle (a stale revision refused). 9 of 9, about 1.9 s of features.
- `test/PaymentMethodFiles.spec.js`: the Money path (a Money user of the bank's organization finds the account, opens its
  files and downloads; another organization's Money user and Setup refused). 3 of 3.
- `test/WorkProjects.spec.js`: Find Project's To bill queue (one html render), counted, with the Bill link; none for
  another organization's user. 6 of 6.
- With ReceivePurchase, ListPresets, MarbleAccess, FindWorkQueues, ListAccess, PartyReturnRecords, MoneyRecords,
  AppRootLinks, RecordCodes, RecordPeek, RecordScreenScope: 42 of 42 (7.7 s of mr-marble's 22 s).
- `moqui lint --screens` against the main checkout: no new flagged site, XSD or shortcut warning; 43 fewer extension
  anchors in mr-marble.
- Looked at: `moqui tui --snapshot` of Shipment Detail (80 × 24, picked, packed and purchase), Edit Return, Shipment
  Packages, Edit Run (legacy), Bank Files, Find Project.

## After review

- **Legacy runs (B1).** A legacy run gets no owner (the Find Run change is reverted). Mantle (`ProductionOrders.js`): a
  legacy run is one with no BOM and no run lines (BOSS's subcontract demo run has lines and no BOM, and stays a work order);
  `transition#ProductionOrder` refuses it (`LEGACY_RUN`), so `batch#ProductionAction` names it failed; the equipment and
  people services and `get#ProductionResources` take a legacy run with no owner in its facility's organization
  (`resourceRunOf`). mr-mantle `test/work/ProductionLegacyRuns.spec.js`.
- **Unbilled queues (S1, S2).** The queues and their counts are one SQL condition on the project find (`WorkQueues.js`
  `unbilledCondition`: an `IN` subquery over `TIME_ENTRY`, with the list's visibility), no service and no id list; a listed
  project's hours are read per row only while a queue is shown (`projectUnbilled`: `get#UnbilledSummary` of the project for
  one who manages money, `find#TimeEntries` totals for anyone else). WorkProjects: a member who does not manage money sees
  only their own hours and gets no Bill link.
- **Bank files (S3).** The list of a request with no payment method finds no file; the comments and the attack-surface
  paragraph say what runs with and without one. PaymentMethodFiles: another organization's Money user does not find the
  bank and is refused `BankFiles/actions/FileList`.
- **In-row pack (S4).** `pack#ShipmentProduct` for a person's call (`EntityLib.personCall`) needs `SHIPMENT_PACK` and a
  shipment of a facility of the user's organizations (`ShipmentRecords.js` `requirePersonPack`); Mantle's own callers pass.
  mr-mantle `test/shipment/PackShipmentProductGuard.spec.js`.
- **Confirmations (S5).** Find Picklist's Complete and Find Run's Complete ask; Find Picklist's Cancel takes a reason, which
  `change#ShipmentLoadStatus` now keeps with the audited status.
- Nits: Shipment Detail's tui render checks the destination address (`ContactInfo.tui.fancy`); a Make user is refused a
  picklist's start.
- Runs: mr-marble StockRecords 9/9, WorkProjects 7/7, PaymentMethodFiles 3/3; mr-mantle and mr-boss, every production,
  packing, shipping, load and order-flow spec of the changed services (56 specs): 449 of 449.
- **One rule for a run's kind.** Marble's Run screens (Edit Run's two kinds, the legacy tabs and their transitions' guard,
  Find Run's selection) ask Mantle's new `ProductionServices.get#RunKind` (`legacyRun`: no BOM and no run lines) through
  `template/work/RunKind.js`, so a released work order with lines and no BOM (BOSS_WH_RUN) shows as a production order and the
  legacy forms refuse it. StockRecords' legacy-run feature checks both kinds and the legacy form's refusal.
- **Second review.** Edit Run's legacy form and status links go through Mantle's new `update#LegacyRun` (name, description,
  dates, hours, status by the flow, in the run's organization or its facility's; a change of its facility, owner or BOM is
  `FIELD_FIXED`); the form shows the facility as text. `pack#ShipmentItemSource` (the Items tab's `packItemSource`) has the
  person check of `pack#ShipmentProduct`, from its source line's shipment. The unbilled queues of one who does not manage
  money find only the projects of their own unbilled time, by an entity query bound to their party (the framework's raw SQL
  condition takes no bound parameter from a script, so the subquery is the money manager's only); bounded by one person's
  projects. Specs: ProductionLegacyRuns 3/3 and PackShipmentProductGuard 2/2 (mr-mantle); StockRecords (another
  organization's update refused, facility and BOM changes refused) and WorkProjects (the member finds only their own
  project, the manager both); the Mantle and BOSS production and packing specs 297/297; mr-marble 143/143 (15.5 s).
- **Third review.** `pack#ShipmentAssemblyComponent`, `unpack#ShipmentItemIssuance` (by the issuance's shipment) and
  `add#ItemToPackage` have the same person check; PackShipmentProductGuard 3/3; the Mantle and BOSS packing, shipping and
  return specs 197/197.
