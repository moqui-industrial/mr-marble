# MR Upgrade round 2, batch `r2writes`: the remaining direct writes of ledger, parties, catalog, work and stock

Dec 9, 2026. Closes [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Ledger, Returns and parties, Catalog, Work and Stock and
shipping items of direct and legacy writes ([impl-ledger](impl-ledger.md), [impl-parties](impl-parties.md),
[impl-catalog](impl-catalog.md), [impl-projects](impl-projects.md), [impl-stock](impl-stock.md),
[impl-receiving](impl-receiving.md)), on branch `mru/r2writes` of mr-marble and mr-mantle (mr-boss unchanged).

## The rule for a legacy service

As r2money's `legacyEdit`: a check that applies to a person's call (a screen, REST, a script, an app's service), judged by
the artifact stack. Mantle's own `mantle.*` frames beneath the service pass, and so does a call with no user. It is now one
helper, `EntityLib.personCall()`, asked from the service's own actions (a nested check service would see the caller as
Mantle).

## What was built

**Ledger (Mantle)**

- `post#AcctgTrans` (`PostingGuard.requirePersonPost`): a person's post, not a verify, needs GL posting
  (`ACCOUNTING_GL_POST`) in the transaction's organization, whatever the posting guard's state; a source document's
  transaction (one held in the error journal) also passes with the finance administration there. Force post checks
  `ACCOUNTING_POSTED_EDIT` first, as before.
- `create#` and `update#FinancialAccount`: payment edit in the organization (`check#FinancialAccountAccess` edit);
  `update#` takes `lastUpdatedStamp` as its stale guard and keeps the organization (`ORGANIZATION_FIXED`).
- `noReconcile#` and `unreconcile#PaymentMethodTrans`: bank reconciliation in the bank's organization
  (`check#BankAccess` reconcile); `clear#PaymentTrans` (a payment's cancel) passes.
- New `CloseServices.close#Year`: a fiscal year's open periods within it, ordered by end date and deepest first (each
  month before its quarter, the year last), each through `close#Period` in a transaction of its own with the same reason
  and a key per period; the first refusal stops the run and is reported with the periods closed before it.
- `store#Batch` takes the journal type (a `GlJournalType`). Fixed: `post#Batch` never marked a batch posted
  (`update#GlJournal` leaves `isPosted` out); it now updates the entity.

**Ledger (Marble)**: Find Journal's New and row edits are `store#Batch` (the row's stamp and organization); Post is a
review (`validate#Batch`, each entry's findings) then `post#Batch` with a reason and a key of the review, a result per
entry. Edit and Find Financial Account post the account's stamp. The bank lines leave the check to Mantle. Edit Time
Period of a fiscal year has **Close year** (`C`): `close#Year`, a result per period.

**Parties**

- Mantle (`party/PartyNotes.js`): `PartyServices.create#`, `update#`, `delete#PartyNote`, the record notes' rule (a
  note by one who reads the party: not another's private contact, owned by one of the user's organizations or shared;
  changed or removed by its author or `RECORD_NOTE_ADMIN`). `remove#PartyRole`: the permission of the role's kind
  (`SALES_ACCOUNT_EDIT` a customer's or account's, `SUPPLIER_PROFILE_EDIT` a supplier's or vendor's, `CONTACT_ADMIN`
  another) on a party the user reads; an internal organization's roles are a system administrator's (`ROLE_PROTECTED`).
  `find#CustomerDuplicates`: `find#SupplierDuplicates`' matches and scope over customers and sales accounts,
  `SALES_ACCOUNT_EDIT`.
- Marble: Edit Party's notes (with Delete Note) and role removal go through them, included by Edit Customer and Edit
  Supplier; Edit Vendor adds a role through `ensure#PartyRole`. Find Customer's Person Customer and Sales Account are
  refused naming the likely duplicates (`DUPLICATE_POSSIBLE`) unless Create anyway is checked.

**Catalog**

- Mantle `CatalogRecordServices.store#CatalogMaster` (`CatalogRecords.js storeMaster`): categories, features, feature
  groups and their links (rollups, identifications, a category's feature groups, a group's features).
  `PRODUCT_CATALOG_EDIT` over a record of the user's organizations, `PRODUCT_CATALOG_ADMIN` over a shared one; another
  organization's answers as missing; a link on its first record's authority with the other readable; an edit's
  `lastUpdatedStamp` is its stale guard.
- Marble: Find and Edit Category, Category Products, Find and Edit Feature, Find and Edit Feature Group go through it; a
  feature's products through `store#CatalogRow`. `template/basic/Given.js` sends only the fields a form gave (Mantle
  reads an empty field as cleared).

**Work**

- Mantle (`WorkAccess.js`), the user's decision of Dec 9: a person's `create#Task` passes the projects rule (in a
  project, one who works in it, `get#ProjectAccess` update; of no project, `ADMIN` or `PROJECT_MANAGE` in its owner's
  organization) or BOSS Commons' (a task the user owns or is assigned, in a project the user sees);
  `add#WorkEffortParty` on a task passes `get#TaskAccess`'s projects or commons `canUpdate` or a viewer adding
  themself as a Watcher, and on a project its managers.
- Marble: Party Time lists through `find#TimeEntries` (the filters it takes, its order, page and rates), the other
  columns read for those entries by id.

**Stock**

- Mantle: new `ShipmentWorkServices.change#ShipmentLoadStatus` (the status flow, `SHIPMENT_LOAD_EDIT`, the facility
  scope, the load's stamp); `store#FacilityLocation`, `store#ShipmentBoxType` and `store#CarrierShipmentMethod` take a
  `lastUpdatedStamp` stale guard; `store#ShipmentBoxType` keeps the code, gateway box, gross weight and capacity.
- Marble (`template/shipment/StockMoves.js`): Shipment Detail's line receipt and Receive Entire Shipment take a customer
  return through `receive#ReturnItems` with an operation key (the Warehouse return receipt: quarantine and its
  inspection; the quantity spread over the product's return items) and a transfer through `receive#TransferStock`;
  Quick Move and Select Asset (app and handheld) move a product's quantity through `move#Stock`, an asset at a time,
  under "the form's key/assetId". Box types, carrier methods, facility locations and products and a picklist's status
  go through the Mantle services above and `store#ProductFacilityPolicy` (a reason per row; the list is one row a
  form now).

## Decisions

- A role's removal is checked by its kind's permission; no Mantle party edit permission exists, and `CONTACT_ADMIN`
  (Setup's and Full's) is the party administration of the rest.
- The customer duplicate check is a refusal naming the candidates with a Create anyway box, not Find Supplier's
  candidate page: the Person Customer form carries a card number, which is not kept between requests.
- A person's `post#AcctgTrans` of a manual transaction needs GL posting even with the posting guard off;
  `AccountingCurrency`'s finance administrator posting an error-journal check now posts as `john.doe` (Mantle's own
  posting is the feature's subject).
- `close#Year` runs with no transaction of its own (`transaction="ignore"`): each period commits on its own, so a
  refusal keeps the months closed before it.
- No Marble group grant changed; no `ZmeMarbleErp*.xml` edit.

## Left

- See MR-Upgrade §11 Left (the Ledger, Stock and shipping, Returns and parties, Catalog and Work bullets).
- Seen on the way, framework: `find(entity, {pk, otherField}).one()` ignored the non-key field (an `Enumeration` found by
  `enumId` with a wrong `enumTypeId`); Mantle's `Journals.js` now reads by key and compares.
- Party Time's header filters Mantle does not take (facility, position class, rate type, Mod, comments, invoices) no
  longer narrow the list.

## Tests

- mr-mantle (new, regression): `test/ledger/LedgerWriteGuards` (4 features: a person's post by GL posting in its
  organization and a batch's type and post; a financial account's create, stale update and another organization's;
  no-reconcile and unreconcile; a year closed month first, stopped by a blocked month, then finished), 0.9 s;
  `test/party/PartyNotes` (3), 0.4 s; `test/product/CatalogMasters` (2), 0.3 s; `test/shipment/StockSetupGuards` (2),
  0.4 s; `WorkTaskAccess` gained the create and parties feature. `AccountingCurrency` adjusted (above).
- mr-marble (regression): `LedgerRecords` (Find Journal's batch), `PartyReturnRecords` (customer duplicates, a note,
  a role), `CatalogPrices` (category and feature group), `WorkProjects` (Party Time, one qvt render), `StockRecords`
  (Select Asset's move and its replay).
- Runs (release binary, `--nobuild`, this runtime): the ledger set (26 specs of mr-mantle, mr-boss, mr-marble: 258
  features) passed after the two fixes above; the work, party and catalog set (81 specs: 723 of 723, mr-mantle 60.3 s,
  mr-boss 43.8 s, mr-marble 3.7 s); the stock, maintenance, people, products and other callers' set (62 specs of mr-mantle,
  mr-boss, mr-pass: 545 of 545, mr-mantle 83.6 s, mr-boss 31.0 s); mr-marble's whole regression suite, 129 of 129 in 39
  specs, 13.4 s of its 22 s budget.
- `moqui lint --screens`: no new flagged site, XSD warning, extension anchor or key warning against the main checkout.
