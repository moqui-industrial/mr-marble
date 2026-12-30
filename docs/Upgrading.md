# Upgrading a database

A database loaded before the MR Upgrade of Marble ([plan/MR-Upgrade.md](../plan/MR-Upgrade.md)) needs three things that
no ordinary load does for it, and its `MarbleErpAdmin` members a look. A new database needs none of them.

## A seed load

With the server stopped, load the seed type: `./moq load seed` in a checkout, `moqui load types=seed` on an installed
server. It brings, from mr-marble: the grants of the record codes, quick create, the Organization screen and Quick
Search, the palette's results page (`data/ZmeMarbleErpShellSeedData.xml`); the permissions the deprecated
`MarbleErpAdmin` gained, Full's, Work's and `MarbleErpAdmin`'s `PROJECT_VIEW_ALL` and `PROJECT_MANAGE`, Full's and
`MarbleErpAdmin`'s `RECORD_NOTE_ADMIN`, Setup's refusal of a bank's payment files and their registry rows
(`data/ZmeMarbleErpSetupPermissionData.xml`); and the screens' help, whose rows now
name Mantle's reference notes in mr-mantle `docs/screen/` (`data/SimpleScreensDocumentData.xml`: each row of an older
database, which names a `component://mr-marble/document/...` file that is gone, is rewritten by its key). From mr-mantle
it brings the permissions the moved writes check (`ACCOUNTING_POSTED_EDIT`, `SHIPMENT_UNSHIP`, `PROJECT_VIEW_ALL`,
`PROJECT_MANAGE`, `RECORD_NOTE_ADMIN`), each granted to `ADMIN`. Without it a Marble area user has no codes, quick
create or Quick Search, a Setup user still opens a bank's payment files, the screens' help opens nothing, and
`ADMIN` loses the posted-ledger tools and Un-Ship.

## The groups and the queues, by hand

Marble's groups (`MarbleErpFull` and one per menu group) and the lists' queues (the `MARBLE_*` saved finds) are
seed-initial, so that a seed load does not undo an administrator's changes to them, and a database made before them, or
before a grant or a queue was added or changed, gets them only by loading the files:

```sh
./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleErpSetupGroupsData.xml   # or moqui load location=...
./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleListPresetsData.xml
./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleListPresetsWorkData.xml
```

The first writes the groups' rows as the file has them again: their permissions (among the later ones `SHIPMENT_UNSHIP`,
`COMMERCE_MERCHANDISE`, `SALES_TEAM_VIEW`; Money's Return screens, where it settles returns), their filter sets and their
compact-density preferences; the other two the queues, their fields and the groups they are listed for. Redo an
administrator's own changes to those groups and queues afterwards. Without them a Marble area user has no queues. The
last file also corrects Find Financial Account's Negative queue, which found nothing before Dec 12, 2026.

Do the seed load and these loads in the same downtime, the server stopped for both. Between them, a `MarbleErpAdmin`
member would hold the seed load's `PROJECT_VIEW_ALL`, `PROJECT_MANAGE` and `RECORD_NOTE_ADMIN` while the group still
reaches every organization, before the groups file brings its `MARBLE_USER_ORG` filter.

## MarbleErpAdmin, retired

`MarbleErpAdmin`, the group of the older Marble, is deprecated: give `MarbleErpFull`. MR Moqui has no step that runs
once on an upgrade, so the group is kept for the accounts already in it, with grants exactly Full's, its bundle
disabled, so Admin's access screens give it to no one new, and its group type cleared, so Edit Party's Add to Group does
not offer it. Both take effect only once `ZmeMarbleErpSetupGroupsData.xml` is loaded as above; until then an older
database offers and gives it as before. That load also brings it in step with Full: it gains Full's permissions, the handheld app and the compact preferences, and its access to the
app is narrowed to the organizations each member works for (`MARBLE_USER_ORG`), as Full's is, where it was every
organization while none was chosen. A member who works for no organization sees no records afterwards: relate them to
their organizations first. To move the members to Full, add each to `MarbleErpFull` and end their `MarbleErpAdmin`
membership (Edit Party's groups or Admin's access screens end one; they refuse a new one). In a database made before the
queues were shared with it again, its members have no queues until `data/ZmeMarbleListPresetsData.xml` and
`data/ZmeMarbleListPresetsWorkData.xml` are loaded.

## Writes Mantle now checks

Round 2 moved the last direct writes of the ledger, parties, catalog, work and stock screens onto Mantle's services
([plan/impl-r2-writes.md](../plan/impl-r2-writes.md)), so some actions now need a permission they did not:

- Find Customer's New Person Customer and Sales Account need `SALES_ACCOUNT_EDIT` (Sell's and Full's): they look for a
  likely duplicate first, and a user without it is refused.
- A party's roles are added and removed by the permission of the role's kind: `PEOPLE_HR_EDIT` for Employee, Contractor,
  Applicant and Worker, `SALES_ACCOUNT_EDIT` for a customer's, `SALES_TEAM_MANAGE` for a sales team, `SUPPLIER_PROFILE_EDIT`
  for a supplier's or vendor's, `SHIPPING_CARRIER_EDIT` for a carrier, `CONTACT_ADMIN` for a directory's contact roles;
  the Org* roles, an internal organization's roles and any other role only by `ADMIN`. A party's setting is removed with
  `CONTACT_ADMIN`.
- A party's name and details, its kind and its contact information are changed by who may change the party: a holder of the
  permission of one of its roles, as above, for a party one of their organizations owns, and `CONTACT_ADMIN` for a shared one
  (owned by none). The name, details and contact information (addresses, phone numbers, emails, web addresses), not the rest,
  such as its ID numbers, of a shared customer or supplier are also corrected by Sell
  (`SALES_ACCOUNT_EDIT`) and Buy (`SUPPLIER_PROFILE_EDIT`), as the owner decided in December 2026: only while it has no user
  account, works for none of the organizations and has no role but a customer's or a supplier's, each one the user's
  permission edits. Every organization that trades with the party reads the correction; a changed name is in its audit log.
- On Edit Party and Edit Customer an administrator limited to their organizations changes, enables and disables the accounts of
  their own people and of customers, and gives and ends their groups; for a person who works for another organization on the server
  that needs `ADMIN_IDENTITY_GLOBAL` (`ADMIN` holds it), as in BOSS's Admin (the owner's decision of December 2026).
- A purchase agreement made or changed on a party's Agreements page goes through `store#PurchaseAgreement` and
  `store#AgreementItem`: a new one is a draft with a supplier the organization may buy from, and a change of its dates, terms or
  items counts its revision, so an approved one takes releases again once the change is approved. A term or an item it was
  approved with is ended, not deleted. An agreement of another type is made only for an organization the user works for.
- Catalog categories, features and feature groups need `PRODUCT_CATALOG_EDIT`, and a shared one (owned by none)
  `PRODUCT_CATALOG_ADMIN`.
- Posting a transaction from Find Transaction needs `ACCOUNTING_GL_POST` in its organization; a financial account's
  create and edit need payment edit there; a bank line's Not reconciled and Unreconcile need `BANK_RECONCILE`.

## Supplier returns: SUPPLIER_RETURN_AUTHORIZE (Dec 9, 2026)

`RETURN_AUTHORIZE` was both a customer return's and a supplier return's authorization. It is now a customer return's
alone; a supplier return (`authorize#SupplierReturn`, a person's Create Return from a purchase order, a supplier return's
header and its lines past Requested, a person's `request#`, `approve#` and `cancel#Return` of one) takes
`SUPPLIER_RETURN_AUTHORIZE`; a person's `cancel#Return` of a customer return is refused (`cancel#CustomerReturn` cancels
it). The seed load above brings the permission and `ADMIN`'s grant (mr-mantle `data/10-seed/Accounting.xml`). The groups
that authorize supplier returns are seed-initial and get it only by loading their files, after which they hold both,
since a load adds rows and removes none:

- Marble: loading `ZmeMarbleErpSetupGroupsData.xml` gives `MarbleErpBuy` `SUPPLIER_RETURN_AUTHORIZE`, and `MarbleErpFull`
  and `MarbleErpAdmin` both. Then take `RETURN_AUTHORIZE` from Buy, or Buy still authorizes customer returns:
  - end the grant: give `moqui.security.UserGroupPermission` `userGroupId=MarbleErpBuy`,
    `userPermissionId=RETURN_AUTHORIZE`, `fromDate=0` a `thruDate` of now;
  - delete its bundle row, which has no dates: `moqui.security.CapabilityBundlePermission` `userGroupId=MarbleErpBuy`,
    `userPermissionId=RETURN_AUTHORIZE`.
- BOSS: loading `BossSetupData04WarehouseAndManufacturing.xml` and `BossSetupData08CapabilityRegistry.xml` gives
  `BOSS_PURCHASING_BUYER` and `BOSS_PURCHASING_ADMIN` the permission. Then, for each of the two groups, end its
  `UserGroupPermission` row with `userPermissionId=RETURN_AUTHORIZE` and `fromDate=0` (a `thruDate` of now) and delete its
  `CapabilityBundlePermission` row with `userPermissionId=RETURN_AUTHORIZE`. Customer Service's return authorizer and
  administrator keep `RETURN_AUTHORIZE`.
- Any other group that authorizes supplier returns needs `SUPPLIER_RETURN_AUTHORIZE` given by hand; one that holds
  `RETURN_AUTHORIZE` only for them should lose it.

## Order approval by side: SALES_ORDER_APPROVE and PURCHASE_ORDER_APPROVE (Dec 10, 2026)

`ORDER_APPROVE` approves an order of either side (Mantle's `approve#Order` takes it for a sales part, and for a purchase part
while its buyer's approval gate is off, the default), so a Sell user could approve purchase orders and a Buy user sales
orders. Mantle now takes the side's own permission as well: `SALES_ORDER_APPROVE` approves a sales part and places and
releases its Manual hold, `PURCHASE_ORDER_APPROVE` a purchase part's, and either a part between internal organizations;
`ORDER_APPROVE` keeps every one. Marble's `MarbleErpSell` holds `SALES_ORDER_APPROVE` and `MarbleErpBuy`
`PURCHASE_ORDER_APPROVE`, and neither `ORDER_APPROVE`; `MarbleErpFull` and `MarbleErpAdmin` keep all three. A load of
`ZmeMarbleErpSetupGroupsData.xml` adds rows and removes none, so on a database loaded before, end the two groups'
`ORDER_APPROVE` by hand:

- give `moqui.security.UserGroupPermission` `userGroupId=MarbleErpSell`, `userPermissionId=ORDER_APPROVE`, `fromDate=0` a
  `thruDate` of now, and the same row of `userGroupId=MarbleErpBuy`;
- delete the bundle rows, which have no dates: `moqui.security.CapabilityBundlePermission` `userGroupId=MarbleErpSell`,
  `userPermissionId=ORDER_APPROVE`, and the same of `userGroupId=MarbleErpBuy`.

Until then each still approves the other side's orders where Mantle takes `ORDER_APPROVE`, and Marble offers it.

## Round 3: what changes for a running deployment (Dec 10-11, 2026)

The tier C ports ([plan/MR-Upgrade.md](../plan/MR-Upgrade.md) §11, the `impl-r3-*.md` notes) change some actions a user
already had:

- **Bank statements** are imported through Accounting › Payments › Bank Lines' Import statement, reviewed, then committed;
  the direct OFX and BAI uploads are gone.
- **Find Transaction's** selection reviews each entry, then posts it with a reason, as Edit Transaction does.
- **Org Settings' mapping tabs** save through Mantle with a reason, and an Add of a key already mapped says so.
- **Categories**: a category's parents are moved, ended or removed through Mantle's tree services, which refuse a cycle and
  need catalog edit over every category the edge touches (`PRODUCT_CATALOG_ADMIN` for a shared one); an unused category is
  deleted from Edit Category. Mantle now holds these services, so a component that called BOSS's
  `ironstone.products.CategoryServices` calls `mantle.product.CatalogRecordServices`.
- **Variants** made by a person (Marble's Variant Builder, Mantle's REST `products/{id}/variants`) are checked against the
  catalog authority and the organization's variant policy, its copy list and batch limit.
- **Expense claims**: Work and Full make and approve their own and their team's claims (`PEOPLE_SELF_SERVICE`,
  `PEOPLE_TEAM_VIEW`, `PEOPLE_REQUEST_APPROVE`); only Full holds `PEOPLE_EXPENSE_MANAGE`, every claim of its organizations.
  These are in the seed file `ZmeMarbleErpSetupPermissionData.xml`.
- **A package's delivery** recorded for a whole shipment no longer overwrites a package already delivered.
- **Returns' legacy writes**: making a return (`create#Return`), changing its lines, Process item responses, Receive without
  shipment and Create return shipment take the return's side (`RETURN_AUTHORIZE` or `SUPPORT_CASE_EDIT` for a customer
  return, `SUPPLIER_RETURN_AUTHORIZE` for a supplier return) or a receiver of its facility, for a screen's or REST's call.
- **Receiving and bills (Dec 11)**: Order Detail's Receive shows only to a user who also opens the Shipment screens (a buyer
  without them no longer gets a button to a refused screen); Stock reaches Receive Purchase from Find Shipment's POs to
  receive, and Money bills a delivered receipt from Find Invoice (Bill a receipt, Received, not billed).
- The new queues (recurring orders, unacknowledged purchase orders, expired and expiring lots and stock, POs to receive,
  received and not billed) are seed-initial: load the two presets files as above.

## Retired header parts

The Quick Search box and the organization chooser in the header are gone (the palette and the Organization screen
replace them), but the loader does not delete rows. Delete these `moqui.screen.ScreenThemeResource` rows (the System
app's entity data editor, or SQL), of resource type `STRT_HEADER_NAVBAR_COMP`:

| Theme | Sequence | Resource |
| --- | --- | --- |
| `DEFAULT_QUASAR` | 125 | `/ssstatic/lib/QuickSearch.qvue` |
| `DEFAULT_QUASAR` | 130 | `/ssstatic/lib/ActiveOrgNav.qvue` |
| `DEFAULT` | 135 | `/ssstatic/lib/ActiveOrgNav.js` |

Until they are deleted, the three files stay in `screen/ssstatic/lib/` as stubs that draw nothing; once no database
names them, the files can be deleted too.

## Reports: where the Report Builder went (Dec 10, 2026)

Marble's menu has a Reports entry in place of Custom Reports and Report Builder: the framework's dashboards, Explore and
scheduled reports (`screen/SimpleScreens/Reports.xml`), and My Account's Scheduled Finds leaves its menu. The old screens
stay at their addresses (`/qapps/marble/SimpleReport`, `/qapps/marble/QuickViewReport`, `/qapps/my/User/ScheduledFinds`),
so a saved report and a scheduled find made before keep working (a scheduled find is also listed in Reports › Scheduled
reports, under Mine); new ones are made in Reports. Reports is
`MarbleErpFull`'s, `MarbleErpSell`'s and `MarbleErpStock`'s, with the datasets each reads; on a database loaded before, load
its grants, which are seed-initial data (`./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleErpSetupReportsData.xml`
in a checkout, `moqui load location=<that file>` on an installed server). A business dataset
shows rows only once the instance administrator admits it (Tools › Datasets, Admit); until then its panels say "Not
available".

Where IronStone BOSS is installed too: with Marble's report grants loaded, BOSS Insights' dataset steward can no longer add
fields to the documents of the sales orders (`MantleSalesOrderPart`, dataset `mantle-sales-orders`) and the inventory
(`MantleInventoryAsset`, `mantle-inventory`), since Marble's groups read them too and no steward widens what another app's
groups read (SEC-TLS-92). The instance administrator (`ADMIN`, through `REPORT_WIDEN_ADMIN`) still can. The sales item
documents (`MantleSalesOrderLine`, `MantleSalesOrderItem`) were already closed to the steward by BOSS's own groups.

## The aging reports are Mantle's (Dec 17, 2026)

AR Aging Summary and Invoice Aging Detail now run Mantle's `run#Aging` for one organization (Big-Reviews1 3.2), so the
saved finds and column configurations of the old Invoice Aging Detail list (Receivable Summary and Detail, Payable
Summary and Detail: `AC_REP_INVAGD_RECSUM`, `AC_REP_INVAGD_RECDET`, `AC_REP_INVAGD_PAYSUM`, `AC_REP_INVAGD_PAYDET`) are no
longer in `data/SimpleScreensSetupData.xml`. They name fields the new list does not have; a database loaded before keeps
them (seed-initial rows), offered on the list as four saved finds that no longer fit it, until they are deleted: the
`moqui.screen.form.FormListFind` and `moqui.screen.form.FormConfig` rows of those four ids, with their fields
(`FormListFindField`, `FormConfigField`) and groups (`FormListFindUserGroup`). The summary is AR Aging Summary itself
now, with its AR/AP choice.

## Inventory Valuation and Invoice Reconciliation are Mantle's (Dec 17, 2026)

Inventory Valuation now runs Mantle's `run#InventoryValuation` for one organization as of a day (Big-Reviews1 3.3), so a
past day is valued at that day's cost, not today's. Mantle values by product: the list's Asset ID, Facility (now a
filter only), Manufacturer and Lot Number columns are gone, and Min and Max are one Unit Cost range; Ledger and
Difference columns and the stock and inventory account totals are new, each product's quantity links to its assets. Its
CSV and XLSX hold the first 1,000 products, their last line saying so when there are more. A
user's saved finds and column choices of the old list (`AssetValuationSummary`) name fields it no longer has. Invoice
Reconciliation runs `run#InvoiceReconciliation` for the period's own records (the old one looked back 12 months): each
check lists the record, its description and its document and ledger amounts, without the dates, types and statuses
the old lists showed.

## Sales Summary lists each currency apart (Dec 17, 2026)

Mantle's sales summaries answer a line for each period (or product, or customer class) and currency, and count a
written-off invoice as invoiced (Big-Reviews1 3.4). Sales Summary gains a Currency choice and column: with none chosen,
every currency is listed on lines of its own, and the statistics and charts are of the currency of most of the orders.
The top products and customer classes are of the vendors chosen, as the order and invoice lists already were.

## What a Marble user may create: requests and posting operations (Dec 23, 2026)

The filters of the Marble groups' grants now hold their users' writes as they hold their lists, as the conf's `write-filters`
says. `MANTLE_USER_ORG_Request` and `MANTLE_USER_ORG_PostingOperation`, which Marble's set includes, say in the new field
`EntityFilter.writeMap` which rows a user may create beside those they see. Load them as Mantle's `docs/Upgrading.md`, Entity
filters hold writes, says: until then a user's new request or posting is refused, as `write-filters` is `refuse` by default. What a
person sees when a write is refused, the log's line and how to set it back are in mr-moqui `docs/Run-Deploy.md`, Upgrading.

## Payroll's records are payroll's in Marble too (Dec 23, 2026)

Every Marble group's grants carry `MANTLE_NO_PAYROLL`: without `PAYROLL_VIEW` a user's lists, searches, record pages and
reports leave out payroll's invoices, payments and ledger transactions, as IronStone Accounting's do, so a total made from
such a list can be less than the ledger's. The Account Ledger shows an account's payroll entries as one "Payroll" line, so
its balance is the account's, and an account's stored balances hold every entry, whoever recalculates them. The filters are
the groups' seed-initial data: a database loaded before gets them only by loading `ZmeMarbleErpSetupGroupsData.xml` as above
(and `ZmeMarbleErpSetupData.xml` for `ADMIN`'s), and until then shows these records as before.

Recalc All and Recalc Period on a period's accounts need `FISCAL_CLOSE` in the period's organization, which the Money and
Full groups have.

A bank file that pays payroll is downloaded and sent with `PAYROLL_VIEW` beside `PAYMENT_RUN_APPROVE`; another approver sees
that it is there, without its entries and totals, and does not search or order the files by them. Match on Bank Lines
leaves a line that only payroll's payment or entry matches for a reader of payroll's.

## Marble's organization filters are Mantle's (Dec 23, 2026)

`MARBLE_USER_ORG` has no filters of its own any more: it includes `MANTLE_USER_ORG` (`EntityFilterSet.includeFilterSetId`), so a
Marble user is held to their organizations as a user of MR BOSS is, also by the filters Mantle adds later. What a Marble user
notices: Find Facility and the facility choices leave out the facilities of another internal organization; those of suppliers,
customers and other third parties stay. With an organization chosen, lists of facilities and stock are that organization's.
A user's own party, contact books, message labels and followed records are found by the same filters.

On a database made before, load Mantle's filters (mr-mantle `docs/Upgrading.md`, Organization filters) and then
`ZmeMarbleErpSetupGroupsData.xml`, as above. The set's rows of before stay in such a database and go on counting in place of
Mantle's on the same entities; delete those the deployment did not write itself (Entity Data in the Tools app,
`moqui.security.EntityFilter` with `entityFilterSetId` `MARBLE_USER_ORG`).

## Costs and amounts are for who may see them (Dec 23, 2026)

The Sales Analysis Report shows Total Cost, Margin Amount and Margin Percent with `PRODUCT_COST_VIEW` only, also in the shared
find By Product Last Month: the Sell and Buy groups, who do not have it, see the report without the three columns. Money and
Full see it as before.

What an asset cost is for the same readers, on Find Asset, Asset Summary, the asset's page, a shipment's receipt and asset
forms and the Asset Receipt report, in their exports, searches and sorting: the Stock group and any other without
`PRODUCT_COST_VIEW` no longer see it, nor an equipment's depreciation and salvage value. They still receive stock: with no
cost entered it takes the order's, else that of the newest stock. A warehouse that works with costs is given the permission.
Correcting an asset's cost on its page needs it beside `ACCOUNTING_POSTED_EDIT`.

Search and Quick Search show an order's total to who reads the amounts of that order's side, and find an order, an invoice or a
product by an amount only for them, as Catalog Search finds a product by a price (mr-mantle `docs/Upgrading.md`, Searches and
amounts).

## An account's end date is an administrator's (December 2026)

Edit Party and Edit Customer show the end date and Require Password Change of an account, one's own too, and change them with
`ADMIN_IDENTITY_MANAGE` only.

## Orders, shipments and gateways: permissions the services ask (Dec 23, 2026)

Mantle's older order, shipment, invoice and payment services ask the caller's permission themselves (mr-mantle
`docs/Upgrading.md`, its last section), so a group that opens a page without it is refused there:

- Order Detail's Invoice needs `RECEIVABLE_EDIT` or `PAYABLE_EDIT`, which the Money and Full groups have and Sell and Buy do not. A
  cancelled sale has none, and where the seller's approval setting is on a sale has it once it is approved.
- A customer credit memo that names no invoice is finalized or applied with `INVOICE_APPROVE`, which the Money and Full groups
  have.
- A request's Create Purchase Order needs `PURCHASE_ORDER_EDIT`, which the Work group does not have: its users do not see the
  button.
- A shipment is changed with a warehouse permission (`SHIPMENT_PACK`, `SHIPMENT_SHIP`, `STOCK_RECEIVE`), which the Stock and
  Full groups have, and Make the last.
- Payment and Shipping Gateway pages start and name a gateway with `ADMIN_CONNECTION_MANAGE`, which no Marble group has; `ADMIN`
  does. Everyone else reads them.

## MarbleErpWork is given by an access administrator (December 2026)

`MarbleErpWork` approves time, allocations and milestones and sees and sets rates, so its bundle now names
`ADMIN_ACCESS_MANAGE`: Admin's access screens give it, and change the sign-in of who holds it, only for somebody with the
access management permission, no longer for an identity operator. The memberships people have stay. Load
`ZmeMarbleErpSetupGroupsData.xml` as above for it.

## MarbleErpSetup makes people staff (December 2026)

The Setup group has `PEOPLE_HR_EDIT`: its users see Find Party's New Employee, and give and take the staff roles (Employee,
Contractor, Applicant, Worker). They also open and file a person's identity and work authorization papers, and change who
manages whom. With People approvals (`PEOPLE_REQUEST_APPROVE`) from another group they decide as HR officers. The bundle
therefore names `ADMIN_ACCESS_MANAGE`, as `MarbleErpWork`'s does. `MarbleErpFull` does not have the permission: put a Full
user who sets up staff in Setup too. On a database loaded before, look at who is in Setup, then load
`ZmeMarbleErpSetupGroupsData.xml` as above.

## Changing one's own password (Dec 23, 2026)

Nothing to load. My Account's Change Password offers, ticked, to end the person's login keys, app passwords, connected AI
clients and mesh radios too: whoever wants to keep them unticks it. SSH keys and desk phones stay either way.

## A task's project is one the user works on (Dec 23, 2026)

The project lists of a new task, of Edit Task and of Find Task's Move to Project name the open projects the user is on the
team of or manages, as Mantle now asks when a task moves (mr-mantle `docs/Upgrading.md`). Someone who moves tasks between
projects joins both teams.

## A record page opens only for a record its user finds (Dec 23, 2026)

A page of one record (an invoice, a payment, a financial account, an order, a product and so on), with its tabs, dialogs and
transitions, now answers "not found" as a whole when the user's organization filters leave the record out. Before, some of
these pages left out the record's header and still listed parts of it, such as a financial account's transactions. The areas
and their find screens are in `template/party/RecordScope.js` (`recordPages`): a component that adds a page below one of these
areas whose parameter is only a find field adds its name there. Nobody loses a page of a record they can find.

## A project's managers label its tasks as its owner does (Dec 23, 2026)

Task Summary's Labels offers one who manages the task's project the labels of the project's owner, and makes a new one for
that owner, whichever organization it is (mr-mantle `docs/Upgrading.md`). For anyone else it is as before.

## A support case's internal notes on the request and task pages (December 2026)

Nothing to load. Where Customer Service is set up, the request page, My Account's request page and Task Summary show the internal notes
and messages of a support case only to the people who may open the case, the members of its queue's service team and the person it is
assigned to (the owner's decisions of December 2026; the rule is Mantle's, mr-mantle `docs/Upgrading.md`). Anybody else who sees the
request reads what was said with the customer, their own notes and the messages they take part in. In a restricted queue the assignment
alone is not enough. A request that is no support case shows its notes as before.

No Marble group has a support permission, so a Marble user who works cases reads the notes as a member of the team or as the
assignee: make them a member of the queue's service team in Customer Service, which needs `SUPPORT_POLICY_EDIT`. The messages of a confidential People
case stay with its people on these pages too.

A comment on a request is offered for deletion only while it has no replies, as on a task; before, the page offered it and
the deletion was refused.

## A public site belongs to an organization (December 2026)

Marble's organization filter finds a public site by its owner organization, by the rule of Mantle's set, which it includes
(mr-mantle `docs/Upgrading.md`, A public site belongs to an organization, with the file to load,
`data/15-seed-initial/OrganizationFilters.xml`). Marble has no rows of its own for it.

## Another person approves a raise of a budget (December 2026)

Nothing to load in Marble. Edit Budget's Revise answers that a revision which raises the approved total waits; another approver
decides it on the same page. A payment is posted once it is delivered or confirmed (mr-mantle `docs/Upgrading.md`, What waits for
another person now).

## A submitted count is reviewed, resolved and posted on its page (December 2026)

Edit Physical Inventory of a submitted count shows its lines. Who may review counts (`STOCK_COUNT_REVIEW`) resolves a line whose
stock moved, by counting it again or by carrying its variance forward for a reason, and sends all of them back with Recount; who may
adjust stock (`STOCK_ADJUST`) posts it. Stock and Full hold both, as before: no grant and no data changes.

## Counts are started and entered in Marble (December 2026)

Physical Inventory has two more pages, for who may count (`STOCK_COUNT`, held by Stock and Full as before; no grant changes).
**Counts due**, from Find Physical Inventory's Due, lists what is due in a facility by its count schedules or was asked for, with
Start, and the counts in progress. **Enter counts**, from there or from the count's own page, takes one open line after the other on
a phone or at a desk: the number and Enter. A line sent back to be counted again is entered there too. On a blind count neither page
shows what the records say. Marble has no screen for the count schedules: they are made in BOSS's Warehouse, or loaded as data.

The notice of the counts due opens Counts due for who may not open it in BOSS's Warehouse. The seed load below brings its link.

## Purchase orders are approved and refused in Marble (December 2026)

Order Detail of a purchase order that waits for approval has Approve and Refuse, with a reason, for who may decide its step
(`PURCHASE_APPROVE`, held by Buy and Full as before; no grant changes). PO to approve also lists the orders on hold whose changed
revision waits: load the presets again for it.

```sh
./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleListPresetsData.xml
```

The notice of such an order opens it in BOSS's Purchasing for who may open that, and in Marble for everybody else, the same in the
toast, the email, the push, the digest and My Account's Notifications. The seed load above brings Marble's link
(`data/ZmeMarbleErpShellSeedData.xml`, a `NotificationTopicLink` row). The link is decided when the notice is sent: one sent
before keeps the topic's own link, so an order that waited for approval meanwhile opens from Marble's Find Order, PO to approve.

The other notices about a record that Marble has a page of open there in the same way: late receipts, supplier responses, quotes,
order changes, credit holds and high priority orders on Order Detail; bills and invoices on Edit Invoice; payments on Edit Payment;
returns, suppliers, production runs, requests and cases, and work items assigned and changed (in My Account for who has no task
screens); short picks and receipt exceptions on Shipment Detail; and counts due on Counts due. A notice about the user's own sign-in opens My Account's Account page. The rows are in the same file.

A notice goes to who holds its permission, and opens in Marble only for who may also open the page. With Marble's own groups, three
open it for Full, or for who has a second group: a credit hold to release is told to Money, which has no Order screens; a bill's
match exception to Buy, which has no Accounting; and a production run's cost to review to Money, which has no Manufacturing. The
others keep the topic's own link, as before.
