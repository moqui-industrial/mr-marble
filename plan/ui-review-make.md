# Marble ERP — UI review: Make

Menu entry Manufacturing under `/qapps/marble` (BOMs and production runs). The inventory was checked against mr-marble
`7630ed35` on December 11, 2026. The method, instance and templates are the [guide](ui-review-guide.md)'s.

## 1. Scope and setup

The BOM screens are Marble's own and sit under Manufacturing, not Catalog (decided Dec 9). The stock a run issues and
receives is posted by Mantle's production services; finding and moving that stock is [Stock](ui-review-stock.md)'s, and
a run's cost posting is [Money](ui-review-money.md)'s. Products and their legacy manufacturing associations are kept in
[Setup](ui-review-setup.md)'s Catalog. By D6 a run made from a released BOM is a production order on Mantle's newer
services, and a run without one stays legacy, its issues posting to COGS.

- **Actor.** `marble.make` (MarbleErpMake): PRODUCTION_VIEW, _PLAN, _SCHEDULE, _OPERATE, _SUPERVISE, _COST_REVIEW,
  METHOD_VIEW, METHOD_EDIT, METHOD_APPROVE, STOCK_ISSUE, STOCK_RECEIVE, QUALITY_INSPECT, PRODUCT_CATALOG_VIEW,
  PRODUCT_COST_VIEW; the Manufacturing screens only.
- **Area refusal.** `marble.stock` and `marble.setup` are refused the Manufacturing screens.
- **Second organization.** No Make user of another organization is seeded: as `john.doe`, add ReceivePurchaseWalk's
  `spec_rpw_stock` (an agent of `SPEC_RPW_ORG`, password `moqui`) to MarbleErpMake for the not-found branches, and
  remove the membership after.
- **Records.** mr-boss's manufacturing demo, [24Manufacturing.xml](../../mr-boss/data/demo/24Manufacturing.xml), which
  the instance loads: the released BOM `BOSS_MFG_BOM_PILOT` ("Line A pilot assembly" of DEMO_1_1 in Ziziwork Retail; one
  DEMO_SA_1, two DEMO_SA_2, four DEMO_RM_1 with 5% scrap, and a routing Marble does not show), the legacy run
  `BOSS_MFG_RUN_A` ("Demo assemblies", In Planning, on line `BOSS_MFG_LINE_A`) and the production order `BOSS_MFG_RUN_Q`
  (In Progress, with run lines and a quality gate); [44Warehouse.xml](../../mr-boss/data/demo/44Warehouse.xml)'s
  `BOSS_WH_RUN` (a work order with lines and no BOM, a production order by Mantle's `get#RunKind`). mr-mantle's demo
  ([40Catalog.xml](../../mr-mantle/data/30-demo/40Catalog.xml)): DEMO_3_1 of Retail with legacy components (DEMO_SA_1,
  DEMO_SA_2, DEMO_RM_1) and no BOM, and the pick kit DEMO_PA. Free stock of the components at the run's facility is
  needed to issue: receive some first ([Stock](ui-review-stock.md) STK-10's Receive Direct, as `marble.stock`). No demo
  production policy backflushes: MAK-05 says what to prepare.
- **References.** [StockRecords](../test/StockRecords.spec.js) (a BOM made, released and made into a production order; a
  legacy issue on it refused; Find Run's selection; a legacy run's resources) and
  [ProductionTierC](../test/ProductionTierC.spec.js) (a BOM from legacy components, a backflush) name the transitions
  and codes; mr-mantle's [ProductionMaterials](../../mr-mantle/test/work/ProductionMaterials.spec.js) shows a backflush
  policy and the stale preview.

## 2. Activities

### MAK-01 — Find, edit and release a BOM

- **Start.** `marble.make`, Ziziwork Retail, `BOSS_MFG_BOM_PILOT`; for New BOM, a Retail product with no BOM, chosen in
  the dialog (DEMO_3_1 is MAK-02's).
- **Actions.** Manufacturing › BOMs: Find BOMs by organization and text; open the pilot BOM. Change the DEMO_RM_1 line's
  quantity with a reason; Remove the DEMO_SA_2 line with a reason; add a line in the entry row (product, quantity, unit,
  role). Validate, then Release with a date now or later. New BOM: product, base quantity and unit, a reason; one
  component; Validate; Release.
- **Expected result.** A released line never changes: the change and the removal are drafts listed under the changes to
  release, which replace or end the lines at the release; the releases box gains the release; Validate lists its
  findings in the dialog.
- **Recovery.** A store without a change reason is refused; a Release at a revision older than Validate's (validate in
  two tabs, release one, then the other) is refused; a component that is the product itself (a cycle) is a finding that
  stops the release; a date before the latest scheduled release is refused; a component with no unit takes the dialog's
  unit. `spec_rpw_stock` (in MarbleErpMake) does not find the pilot BOM.
- **Keys.** `V` Validate, `a` Release, `E` Edit header, `P` New run; Enter in the entry row.
- **Terminal.** Find BOMs and Edit BOM at 132 × 43 (the entry row's loop); Edit BOM's band at 80 × 24.

### MAK-02 — Make a BOM from legacy components and acknowledge its import

- **Start.** `marble.make`, DEMO_3_1 (legacy components, no BOM), the pick kit DEMO_PA, a new legacy run of DEMO_3_1
  (Find Run's New ▸ Legacy run, producing DEMO_3_1): Make BOM shows only on a run that produces a product, and
  `BOSS_MFG_RUN_A` produces none.
- **Actions.** Find BOMs' New ▸ From legacy components for DEMO_3_1. On the new BOM, read what the import left out;
  Acknowledge import with a reason; Validate; Release. From the new legacy run's Edit Run, Make BOM for DEMO_3_1 (after
  the first import, to see it add nothing twice), and once on `BOSS_MFG_RUN_A`.
- **Expected result.** Each active legacy association becomes a draft consumed line once; a component that does not go
  (another organization's product, no unit) is named in a warning and left; after the acknowledgement the BOM releases.
- **Recovery.** Release before the acknowledgement is refused naming the import issues; the import again adds no line
  twice; `BOSS_MFG_RUN_A` offers no Make BOM (it produces nothing); DEMO_PA is refused by name as a pick kit;
  Acknowledge import without a reason is refused.
- **Keys.** `A` Acknowledge import, `V`, `a`; `Q` Make BOM on the legacy run.
- **Terminal.** The New menu and the import's warning at 132 × 43; Make BOM's dialog at 80 × 24.

### MAK-03 — Make a production order and move it through its gates

- **Start.** `marble.make`, the released `BOSS_MFG_BOM_PILOT` (or the BOM of MAK-01), Retail's warehouse `ZIRET_WH`.
- **Actions.** Find Run's New ▸ Production order from a BOM (the product's released BOMs offered), or New run (`P`) on
  Edit BOM; quantity, facility, dates. On Edit Run: the band and stages; Release; Start; Hold with a reason; Resume;
  Unrelease on a second order; Cancel a third with a reason. Add equipment and Add person (a supervisor or operator),
  then release and remove them.
- **Expected result.** The run says it is a production order; each lifecycle action is offered with why the others are
  closed; each move posts at the run's revision and shows in its history; equipment and people list with their dates.
- **Recovery.** A move at a stale revision (two tabs) is refused; Hold and Cancel without a reason are refused; a
  production order is refused by the legacy forms' transitions (PRODUCTION_ORDER) and its legacy tabs are absent;
  `spec_rpw_stock` (in MarbleErpMake) does not find the run.
- **Keys.** `rn` and the run's id, `g n`, `a` Release, `G` Start, `h` Hold, `r` Resume, `u` Unrelease, `x` Cancel, `E`
  Edit.
- **Terminal.** The lifecycle row and its reasons at 132 × 43; the band at 80 × 24.

### MAK-04 — Issue material, return what is unused and receive the output

- **Start.** `marble.make`, the released or running order of MAK-03 with free stock of its components at the facility
  (prepared as §1 says); `BOSS_MFG_RUN_Q` for a run already under way.
- **Actions.** On Edit Run's materials, read free and short stock; Issue a line in part, then the rest; Return unused of
  part of one issue; Receive output at standard cost; Complete. Print the pick document.
- **Expected result.** Each line's issued and short quantities update; the return puts the stock back; the output is
  received and listed under receipts; Complete moves the order to its last stage.
- **Recovery.** An issue beyond free stock is refused naming the short line; Complete asks first and is refused where a
  gate stops it (record what it says on `BOSS_MFG_RUN_Q`, which has a quality gate); a legacy issue on the production
  order is refused with nothing issued.
- **Keys.** `C` Complete, `p` Pick; Issue, Return and Receive are row actions (F10 in the terminal).
- **Terminal.** Materials and output at 132 × 43; the materials' first columns at 80 × 24.

### MAK-05 — Backflush a production order from its preview

- **Start.** `marble.make`; a production policy that backflushes, prepared as `john.doe` with Mantle's
  `ProductionServices.store#ProductionPolicy` for the run's facility (`consumptionMethodEnumId` `PcmBackflush`, as
  mr-mantle's ProductionMaterials makes it); a released order at that facility with stock of its components in two lots.
- **Actions.** On Edit Run, Backflush: the dialog loads the preview (each line's remaining quantity, the lots and assets
  it issues from, what is short, the policy and its issue point, the findings that stop it); Confirm backflush.
- **Expected result.** The lines issue as previewed, from the lots the preview named, and the run's materials show them.
- **Recovery.** Stock that changed after the preview (issue a line in another tab) is refused (PREVIEW_CHANGED) with
  nothing issued; Confirm sent twice answers the first; a run under a manual policy has no Backflush; a preview Mantle
  refuses shows its reason.
- **Keys.** `O` Backflush, Enter to confirm.
- **Terminal.** The dialog with its preview at 80 × 24 and 132 × 43.

### MAK-06 — Run a legacy run beside the production orders

- **Start.** `marble.make`, `BOSS_MFG_RUN_A` (legacy), `BOSS_WH_RUN` and `BOSS_MFG_RUN_Q` (production orders).
- **Actions.** Open the legacy run: its band names that its issues post to COGS; Edit (name, dates, hours) and a status
  link; the legacy tabs Run Products (Add Product, Consume, Produce, Consume Asset, Produce Asset), Assets Consumed
  (Consume by Product), Assets Produced; Add Note; equipment and people. Open `BOSS_WH_RUN` and `BOSS_MFG_RUN_Q`.
- **Expected result.** The legacy run keeps its forms and tabs, and its header and status go through Mantle's legacy-run
  service; its equipment and people go through Mantle in its facility's organization. Both other runs show as production
  orders, without the legacy tabs.
- **Recovery.** A change of the legacy run's facility, owner or BOM is refused (FIELD_FIXED); Mantle's lifecycle refuses
  the legacy run (LEGACY_RUN); a consume of a product the run does not consume is refused; the legacy forms refuse a
  production order.
- **Keys.** `E` Edit, `p` Pick, `Q` Make BOM (MAK-02).
- **Terminal.** The legacy tabs at 132 × 43 (a legacy run's status links run past their box at that width, a framework
  item of [impl-r2-val-b](impl-r2-val-b.md)); the band at 80 × 24.

### MAK-07 — Work the run queues and the selection

- **Start.** `marble.make`, Find Run with the runs of MAK-03 and MAK-06.
- **Actions.** The To start and In progress queues with their counts; the quick filter; select production orders and a
  legacy run and Release, Start, Hold, Resume, Cancel with a reason, Complete. The Manufacturing dashboard and its links
  (Bills of Materials among them, and Inventory Assets and Equipment Assets, which open Stock's screens).
- **Expected result.** Each selected production order reports its result from Mantle's batch (done, blocked or failed);
  the find is kept.
- **Recovery.** The legacy run is refused in the results (its status is changed on its page); Complete asks first;
  Cancel without a reason is refused; the dashboard's Inventory Assets and Equipment Assets links are absent or refused
  for `marble.make`, which holds no Asset screens.
- **Keys.** `g n`, Space, the selection bar, Enter to open, `[` `]` across the page.
- **Terminal.** Find Run at 132 × 43 with the selection; 80 × 24 once.

### MAK-S — Supporting inspection

- Edit Run's Edit and Add Note dialogs on both kinds; the ConsumeAsset, ConsumeProduct and ProduceAsset subscreens of
  the legacy tabs.
- The pick document (RunPickDocument) opened as PDF.
- `/apps/marble/Manufacturing/Run/FindRun` in plain HTML once.

## 3. Screen and mount inventory

### Manufacturing · MAK-01, MAK-02, MAK-03, MAK-04, MAK-05, MAK-06, MAK-07, MAK-S, SHL-03, SHL-04

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Manufacturing` | [Manufacturing.xml](../screen/SimpleScreens/Manufacturing.xml) | MAK-07 |
| `Manufacturing/Bom` | [Bom.xml](../screen/SimpleScreens/Manufacturing/Bom.xml) | MAK-01 |
| `Manufacturing/Bom/EditBom` | [EditBom.xml](../screen/SimpleScreens/Manufacturing/Bom/EditBom.xml) | MAK-01, MAK-02, MAK-03 · Dialogs — Release, Edit, New Run, Acknowledge import, Change, Remove · Templates — ProductionOrder.xml · Requires — productBomId |
| `Manufacturing/Bom/FindBom` | [FindBom.xml](../screen/SimpleScreens/Manufacturing/Bom/FindBom.xml) | MAK-01, MAK-02 · Dialogs — New BOM, From legacy components · Templates — ProductionOrder.xml |
| `Manufacturing/Run` | [Run.xml](../screen/SimpleScreens/Manufacturing/Run.xml) | MAK-07 |
| `Manufacturing/Run/EditRun` | [EditRun.xml](../screen/SimpleScreens/Manufacturing/Run/EditRun.xml) | MAK-02, MAK-03, MAK-04, MAK-05, MAK-06 · A production order shows the ProductionOrder template's band, stages and actions; a legacy run its own forms and tabs · Dialogs — Edit, Make BOM, Add Note, Add equipment, Add person · Templates — ProductionOrder.xml · Requires — workEffortId |
| `Manufacturing/Run/EditRun/BackflushPreview` | [BackflushPreview.xml](../screen/SimpleScreens/Manufacturing/Run/EditRun/BackflushPreview.xml) | MAK-05 · The Backflush dialog's content, read when it opens · Requires — workEffortId |
| `Manufacturing/Run/FindRun` | [FindRun.xml](../screen/SimpleScreens/Manufacturing/Run/FindRun.xml) | MAK-03, MAK-06, MAK-07, MAK-S, SHL-03, SHL-04 · Dialogs — Production order from a BOM, Legacy run · Templates — ProductionOrder.xml |
| `Manufacturing/Run/RunConsumed` | [RunConsumed.xml](../screen/SimpleScreens/Manufacturing/Run/RunConsumed.xml) | MAK-06 · Dialogs — Consume Asset, Consume by Product · Requires — workEffortId |
| `Manufacturing/Run/RunPickDocument` | [RunPickDocument.xml](../screen/SimpleScreens/Manufacturing/Run/RunPickDocument.xml) | MAK-04, MAK-06, MAK-S · Render modes — html-print (print document) · Requires — workEffortId |
| `Manufacturing/Run/RunProduced` | [RunProduced.xml](../screen/SimpleScreens/Manufacturing/Run/RunProduced.xml) | MAK-06 · Dialogs — Produce Asset · Requires — workEffortId |
| `Manufacturing/Run/RunProducts` | [RunProducts.xml](../screen/SimpleScreens/Manufacturing/Run/RunProducts.xml) | MAK-06 · Dialogs — Add Product, Produce Asset, Produce, Consume Asset, Consume Any, Consume · Requires — workEffortId |
| `Manufacturing/Run/RunProducts/ConsumeAsset` | [ConsumeAsset.xml](../screen/SimpleScreens/Manufacturing/Run/RunProducts/ConsumeAsset.xml) | MAK-06 · Requires — workEffortId |
| `Manufacturing/Run/RunProducts/ConsumeProduct` | [ConsumeProduct.xml](../screen/SimpleScreens/Manufacturing/Run/RunProducts/ConsumeProduct.xml) | MAK-06 · Requires — workEffortId, inventoryFacilityId |
| `Manufacturing/Run/RunProducts/ProduceAsset` | [ProduceAsset.xml](../screen/SimpleScreens/Manufacturing/Run/RunProducts/ProduceAsset.xml) | MAK-06 · Requires — workEffortId, productId, inventoryFacilityId |
| `Manufacturing/dashboard` | [dashboard.xml](../screen/SimpleScreens/Manufacturing/dashboard.xml) | MAK-07 |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [ProductionOrder.xml](../template/work/ProductionOrder.xml) | Manufacturing |
| [StatusWidgets.xml](../template/basic/StatusWidgets.xml) | Manufacturing; also Stock, Setup, Work and My Account |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | Manufacturing; also Stock and Money |
| [ProductTransitions.xml](../template/product/ProductTransitions.xml) | Manufacturing; also Stock and Money |
| [PartyForms.xml](../template/party/PartyForms.xml) | Manufacturing; also Stock and Money |

### Reconciliation

None: every Manufacturing route is reachable from `marble.xml`, and no `unreached.txt` entry is Make's.

## 4. Verification and design reconciliation

References, not coverage:

- [StockRecords](../test/StockRecords.spec.js): a BOM made, given a component and released, made into a production order
  shown by Edit Run, a legacy issue on it refused; Edit BOM rendered once in qvt; Find Run's selection with another
  organization's run and a legacy run refused; a legacy run's equipment and people, a stale revision refused; a BOM of
  products with no unit. No browser walk, keys or layout.
- [ProductionTierC](../test/ProductionTierC.spec.js): a BOM from legacy associations, one component left and
  acknowledged; a backflush at its preview's key. No render.
- mr-mantle's rules beneath: [ProductionMaterials](../../mr-mantle/test/work/ProductionMaterials.spec.js) (the stale
  preview, the retry) and [ProductionLegacyRuns](../../mr-mantle/test/work/ProductionLegacyRuns.spec.js).
- No acceptance walk covers Make.

Design-only candidates:

| Candidate | Disposition |
| --- | --- |
| Routings, operations and work centers on the BOM screen | Left by design (§6.9: the BOM screen has none); BOSS's |
| A legacy run's issues post to COGS, not WIP | Left (D6's known limit); MAK-06 checks the band says so |
| Find Run's selection acts on production orders only | Left ([MR-Upgrade](MR-Upgrade.md) §11); MAK-07 |
| Legacy runs keep their direct notes | Left (D6) |
| A production order's quality gates and shop floor (as on `BOSS_MFG_RUN_Q`) | BOSS's, outside Marble's scope; MAK-04 records what Complete says |


## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| MAK-01 — Find, edit and release a BOM | exercised / passed | Validated the released pilot BOM; browser displayed Ready to release. Cross-org role entered the BOM route with no record content; edits to released lines and the stale release pair remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-03-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-01-foreign.txt). Round 2: Created fresh Retail method R2REVIEW on DEMO_1_1 (BOM 100053). Add Component refused a blank reason, then saved one component. Validate and Release gave one live line and one release. [New BOM](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-01-new-disposable-bom.json), [Component and release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-01-new-bom-component-and-release.json). Round 3: Staging a change kept the released quantity at 1. Release refused yesterday, then released the new revision with the quantity change after date reset. The second validated session refused the stale revision. A self-component could not be saved. A replacement component without a default unit staged successfully with explicit Each. [Past-date refusal and new release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-new-bom-revision.json), [Stale release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-stale-release-refusal.json), [Cycle refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-cycle-validation.json), [Explicit component unit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-replacement-add-unit.json). Round 3: Staged removal of DEMO_SA_1 and replacement by DEMO_SA_2, then released, leaving only the new live line. Scheduled a future revision, added one new draft with its default pound unit, and confirmed a date later than today but earlier than that scheduled revision was refused. [Removal and replacement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-remove-staged-and-released.json), [Future ordering and default unit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-01-future-release-ordering.json). |
| MAK-02 — Make a BOM from legacy components and acknowledge its import | exercised / passed | Seed DEMO_3_1 import refused because of missing quantity unit. The equivalent Each/Piece fixture imported one line, added no duplicate on repeat, and released. The seeded acknowledgement remains. MAK-UI-001. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-02-browser.txt). Round 2: Retested the seeded DEMO_3_1 import as Make with the new Each unit choice. BOM 100051 opened with three staged components. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-updated-legacy-import.json). Round 2: A new legacy assembly run 100040 showed Make BOM with a product. BOSS_MFG_RUN_A has no product and did not show it. [With output](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-legacy-run-with-output.json), [Without output](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-legacy-run-has-no-product.json). The legacy run also needed the Unit picker (MAK-UI-002). After the fix, Each imported three lines into Retail BOM 100052, repeat added zero, and Release made all three lines live. [Fixed import](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-fixed-run-import.json), [Repeat](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-fixed-run-repeat.json), [Release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-release-retail-import.json). The legacy import refused DEMO_PA by name as a pick kit. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-pick-kit-refusal.json). Round 3: The dedicated legacy product 100105 imported one valid component into BOM 100102 and named DEMO_SA_1 and DEMO_SA_2 as skipped because they lacked units. Release named the acknowledgement requirement, and a blank acknowledgement reason was refused. A reason cleared the gate and released the one staged component. [Named skips](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-02-import-one-valid.json), [Release refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-02-import-gate-refused.json), [Acknowledgement and release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-02-import-ack-release.json). |
| MAK-03 — Make a production order and move it through its gates | exercised / passed | Created 100022 from the pilot BOM; Released, Started, Held with reason and Resumed, checking the five history entries. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-03-browser.txt). Round 2: Released and Unreleased fresh order 100033. Draft 100034 refused a blank cancellation reason and then reached Cancelled with a reason. [Unrelease](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-03-unrelease.json), [Cancel](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-03-reasoned-cancel.json). Round 3: Run 100047 accepted the Retail forklift and supervisor after refusing an unavailable person. Released the run and ended both assignments. Hold required a reason, then accepted the current form and refused the stale one. The separate organization’s normal Run list and queues initially showed Retail data. After adding the shared organization and facility condition, the same filter returned zero for the paired role and preserved one row for Make. StockRecords passed 12/12, including the scoped list and the ownerless legacy case. MAK-UI-005. [Equipment and unavailable person](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-assign-equipment-and-person.json), [Retail supervisor](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-assign-retail-supervisor.json), [Resource release and removal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-end-equipment-and-person.json), [Stale transition](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-stale-hold-refused.json), [Pre-fix Run list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-paired-role-find-run.json), [Paired organization membership](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-paired-actor-organization-setup.json), [Fixed paired list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-paired-role-find-run-fixed.json), [Authorized holder list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-holder-find-run-fixed.json), [Focused regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-stock-records-regression.log). |
| MAK-04 — Issue material, return what is unused and receive the output | exercised / passed | Issued and returned material, received one output, released its Stock hold and completed run 100022 after resolving unreported operations.  [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-04-browser.txt), [Pick PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-S-Pick.pdf). Round 2: On BOSS_MFG_RUN_Q, Complete with the remainder and unreported operations acknowledged was refused with QUALITY_GATE_OPEN and named the pending Weld inspection BOSS_MFG_INSP. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-04-quality-gate.json). Round 3: Terminal run 100033 refused a two-unit issue on a one-unit line, then issued all three lines at their quantities, received one finished unit, and Completed after closing unreported operations with a reason. [Terminal issue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-04-terminal-materials.json), [Terminal output](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-04-receive-output.json), [Complete](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-04-terminal-complete.json). |
| MAK-05 — Backflush a production order from its preview | exercised / passed | Preview named both East Warehouse lots, stale Confirm refused, and fresh Confirm posted exactly the four new issues with no material left. After posting, sampled the Backflush dialog at both terminal widths.  [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-05-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-05-terminal.txt). Round 2: Under the manual policy, newly released Retail order 100035 offered no Backflush. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-05-manual-policy.json). Round 3: For East order 100046, preview listed one unit from lot 100102, asset 100209, and one from lot 100103, asset 100210. Read the live pre-post dialog at both widths. Confirm posted two issues and fresh preview offered no Confirm. ProductionMaterials passed all five features including same-key replay, stale preview and manual policy. Restored blank inherited settings. [Pre-post preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-05-two-lot-prepost.json), [Confirm](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-05-two-lot-posted.json), [Policy restored](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-05-east-inherited-verified.json). |
| MAK-06 — Run a legacy run beside the production orders | exercised / passed | Opened the legacy run and its Run Products tab at both terminal widths. Legacy note and run-product writes remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-06-terminal.txt). Round 2: Saved the name and eight-hour estimate on BOSS_MFG_RUN_A and opened Notes. The seeded BOSS_WH_RUN showed production-order controls. [Legacy terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-06-edit-legacy-and-notes.json), [Production terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-06-seeded-production.json). Round 3: The disposable legacy run 100040 accepted Add Note through its existing terminal form. Equip/people edits and legacy product/subscreen forms remain. [Legacy Add Note](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-06-legacy-add-note.json). Round 3 remaining: Still open are the legacy run’s status transition, companion BOSS_MFG_RUN_Q production controls, legacy Run Products add/consume/produce and asset subscreens, unassigned-product issue refusal and live resource edits on the legacy order. Existing StockRecords covers fixed field, lifecycle, scope and resource regressions. Round 4: Legacy run 100040 accepted approval, forklift and supervisor. Run Products refused an unassigned asset before adding the material line; adding both input and output succeeded, followed by issue and one produced unit. The legacy receipt posted inventory and named the unvalued output’s skipped accounting posting. BOSS_MFG_RUN_Q showed production controls, and ProductionLegacyRuns verified fixed fields, scope and distinct lifecycle. The legacy notes were covered in round 3. [Approval and resources](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-legacy-status.json), [Unassigned refusal and add](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-legacy-product-writes.json), [Issue and receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-legacy-issue-and-receive.json), [Consumed asset](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-consumed-readback.json), [Produced asset](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-produced-readback.json), [Production companion](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-q-state.json), [Focused regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/stock/focused-regressions.log). |
| MAK-07 — Work the run queues and the selection | exercised / passed | Opened both queues with their counts and focused the in-progress run through the terminal’s find and selection path, including 80 × 24.  [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-07-terminal.txt). Round 2: The Make role dashboard offered Production Runs and Bills of Materials without stock or equipment actions. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-07-dashboard.json). [Mixed Release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-07-batch-release.json) released production run 100033 and refused legacy run 100040 at 132 × 43. At 80 × 24 it started, held and resumed the production run and refused the legacy row. Complete refused QUANTITIES_UNRECONCILED. Cancel required a reason and refused a running run, then cancelled separate unstarted 100035. [Start and Hold](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-07-batch-start-hold.json), [Complete and Cancel](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-07-batch-complete-cancel.json), [Unstarted Cancel](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-07-batch-cancel-unstarted.json). Round 3: After reconciling stock and output, batch Complete on 100033 named both unreported operations. Closing those from the record advanced it to Complete. A no-operation method supplies the positive batch branch. [Unreported operations](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-07-batch-reconciled-order.json). Round 3: Created no-operation Retail order 100045, issued the single component and received its output. At 80 × 24 the confirmed Find Run batch returned Run 100045 completed. [Reconciled fixture](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-07-no-operation-ready.json), [Batch result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-07-batch-completed.json). |
| MAK-S — Supporting inspection | inspected | Downloaded and opened the Pick PDF for 100022, and sampled plain HTML Find Run. Production and legacy dialog coverage is partial. [Pick PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-S-Pick.pdf), [HTML sample](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/html-samples.txt). Round 3: The Pick PDF and plain HTML sample remain inspected. The legacy Add Note was exercised this round. The production order’s Add Note and legacy ConsumeAsset, ConsumeProduct and ProduceAsset form checks remain. [Legacy note](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-06-legacy-add-note.json). |

**MAK-UI-001 · P2 · fixed and retested.** `marble.make` chose seeded DEMO_3_1 in From legacy components and supplied a reason at 1280 × 720 light. It refused Choose a quantity or duration unit. The form contains no unit option. The seed’s amount unit is missing. The same form succeeded on a disposable Each/Piece product and component and did not duplicate its line. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-02-browser.txt). Owning layer: Marble legacy import form and Mantle BOM services. **Refinement batch 3 (2cd2bd55):** From legacy components takes a unit (empty: the product's), passed to import#LegacyBom, for legacy data with none. The demo seed keeps its products without units, as legacy data may. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: DEMO_3_1 with unit Each as marble.make made BOM 100000 with its 3 components.

**MAK-UI-002 · P1 · fixed and live retested.** As `marble.make`, Make BOM on legacy assembly 100040 with seeded output DEMO_3_1 refused “Choose a quantity or duration unit” and provided no Unit control. Edit Run now gives the existing import transition the same optional Unit picker as Find BOMs. At 80 × 24, Each imported exactly three components into Retail BOM 100052. The repeat found the same BOM and added zero. Validate and Release left three live lines and one release. [Before fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-repeat-from-run-result.json), [After fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-fixed-run-import.json), [Repeat](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-fixed-run-repeat.json), [Release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/make/MAK-02-release-retail-import.json).

**MAK-UI-005 · P1 · fixed and retested.** A normal Find Run quick filter listed a Retail production order, including product and facility, to the fixture agent whose only organization was SPEC_RPW_ORG. The list and queue counts now use the same authorized organization and facility condition. The same paired filter and counts returned zero; the authorized Make role retained the row and counts. The focused StockRecords regression passed 12/12. [Fixed live list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/make/MAK-03-paired-role-find-run-fixed.json). **Refinement batch 5 (mr-marble c16f14ce):** a run's record and tabs, which still opened by id, follow the list's rule (template/work/RunScope.js). Guarded by StockRecords.

## 6. Batch record

**2026-12-11 · CST · first batch.** Framework `19c45bbee`, mr-marble `f1aa0173`, mr-mantle `b6ae85af`, mr-boss `2a8ff28e`.
Disposable runtime `target/ui-review/marble-review-uhf1swot`, SSH `127.0.0.1:58659`. Actors `marble.make` and disposable `spec_rpw_stock` with temporary Make membership. Measured browser 1280 × 720 light, terminal 132 × 43 and 80 × 24. MAK-01, MAK-03, MAK-06 and MAK-07 partially exercised. Browser `stock-make.localhost:8190`.
[Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/).

**2026-12-11 · CST · second batch.** Same runtime and revisions. Measured the Make tab at 1280 × 720 light. Legacy import failed for the original seed and succeeded with the equivalent Each/Piece fixtures 100001/100002, yielding released BOM 100000. Completed 100022 after resolving the output hold through Stock and closing its unreported operations. MAK-UI-001 opened. The Pick PDF was a curl transfer and opened locally.

**2026-12-11 · CST · third batch.** Same revisions and runtime. Coordinator prepared the East Warehouse Backflush policy. Stock staged two lots and other materials at E0101. Make’s 100026 was released and started, stale preview refused, and fresh preview posted its material issues. Evidence in MAK-05.

**2026-12-11 · CST · round 2.** Repeated the seeded legacy import with Each, opened the legacy entry from a fresh assembly run, exercised Unrelease and reasoned Cancel, checked the Weld gate and manual policy, and edited a legacy run.

Checked the existing workflow through its legacy Edit Run entry, fixed MAK-UI-002, and verified the repeat and release. The final StockRecords run passed 11 features.

Created and released a new independently named method for MAK-01 without changing the pilot’s method.

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).

**2026-12-11 · CST · round 4.** Approved the legacy run, saved resources, exercised the legacy input/output and their refusal, and read the resulting consumed and produced assets. Verified distinct production controls on BOSS_MFG_RUN_Q. [Legacy round 4 evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-legacy-status.json), [Production companion](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/make/MAK-06-q-state.json).

**2026-12-12 · CST · refinement of round 4.** The production run’s guard was passed by the find screen’s name after a transition; it now reads the screen opened (mr-marble ec088599, MAK-UI-005). Guarded by StockRecords.
