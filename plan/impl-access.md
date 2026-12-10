# MR Upgrade, phase 0: access

Dec 9, 2026. The access part of phase 0 of [MR-Upgrade.md](MR-Upgrade.md): D3 (groups), D7 (compact by default), D12 (the
posted-ledger tools behind a permission of their own).

## What ADMIN can do today

`ec.user.hasPermission` has no ADMIN bypass: it is true only when a group the user is in grants the permission, in date
(`crates/moqui-core/src/user/preference.rs`, `has_permission` and `user_granted`). ADMIN holds the 165 Mantle permissions
Mantle's data grants it. But Mantle's newer domain checks do not all call it: `product/ProductAccess.js` `has()` answers
true for any member of `ADMIN` (`systemAdmin()`), and `ledger/AccountingPolicy.js` `capabilities()` and the services built
on them read through it. So an ADMIN user passes those checks for the 47 permissions no data grants ADMIN
(`ACCOUNTING_VIEW`, `RECEIVABLE_*`, `PAYABLE_*`, `PRICE_*`, `PRODUCT_CATALOG_*`, `STOCK_RECEIVE`, `METHOD_*`, ...), and
fails the services that call `ec.user.hasPermission` directly for them. "What an ADMIN can do today" is therefore taken as
ADMIN's grants plus those 47 wherever Marble's screens or their §6 ports reach them: `MarbleErpFull` is granted them
outright, since a non-ADMIN member gets no bypass.

## Groups

`data/ZmeMarbleErpSetupGroupsData.xml` (seed-initial, after `ZmeMarbleErpSetupData.xml`). Seed-initial, as BOSS's groups,
so an administrator's later changes to them are not undone by a seed load; a database made before it needs it loaded by
hand (`moqui load location=runtime/components/addon/mr-marble/data/ZmeMarbleErpSetupGroupsData.xml`, or a load of the seed-initial
type). Every group is type
`UgtMarbleErp`, a registered capability bundle (`appName` Marble, its `CapabilityBundlePermission` rows equal to its grants,
its artifact bindings as `CapabilityBundleArtifact`), and has the D7 preferences.

| Group | Opens |
| --- | --- |
| `MarbleErpFull` | `MarbleErpAll` (the whole app, `AUTHZT_ALWAYS`), `SimpleHhWh` (always), `MY_ACCOUNT` |
| The seven below | `MarbleErpApp` (root, dashboard, Quick Search, lookups, custom reports), their own `SimpleScreens<Area>` groups, `MY_ACCOUNT`; `AUTHZT_ALLOW` |

**Organization scope.** Every group's authz (My Account's aside) carries three filter sets, as the IronStone users' groups
do: `MARBLE_USER_ORG`, `MANTLE_ACTIVE_ORG` and `MANTLE_PRIVATE_CONTACT`. `MANTLE_ACTIVE_ORG` alone (ADMIN's and
`MarbleErpAdmin`'s) applies only while an active organization is chosen (`applyCond="activeOrgId"`), so a member with none
would see every organization's records. `MANTLE_USER_ORG` cannot be used: it fails closed on a view that joins an entity it
filters without aliasing the field (allowMissingAlias N), and Find Order's `OrderPartFindView` joins Product (for its items)
without Product's `ownerPartyId`, so the find answered nothing. `MARBLE_USER_ORG` (defined in the groups file) is
`MANTLE_USER_ORG`'s filters, each as Mantle has it with its `_NA_` and null allowances (orders, invoices, payments,
returns, shipments, financial accounts, transactions, periods, parties, products, categories, features and feature groups,
stores, user accounts and internal organizations, opportunities, forecasts, agreements, the marketing records, the audit
views, invitations and lifecycle operations), with allowMissingAlias Y as `MANTLE_ACTIVE_ORG` has, so such a view drops that
term instead. Two are left out: Facility, which Mantle leaves unfiltered under `MANTLE_ACTIVE_ORG` too (third-party
facilities; `ownerPartyId` in the user's organizations would also drop Find Asset's rows through `AssetFindView`'s
facility members), and the personal-contact filter, which `MANTLE_PRIVATE_CONTACT` carries. `MarbleAccess` fails when the
two sets drift apart. A member with no active organization sees only their own organizations' records; the active one
narrows that.

`MarbleErpFull` is delegable only by a holder of `ADMIN_IDENTITY_GLOBAL` (as `MarbleErpAdmin`), the seven by any access
administrator. Quick Search (`SimpleScreens/QuickSearch.xml`) was added to `MarbleErpApp` in `ZmeMarbleErpSetupData.xml`:
it is the palette's results page and was in no group.

**The menu mapping** (reused for the menu groups of phase 1). The 23 entries of `screen/marble.xml`:

| Menu group | Entries (artifact group) |
| --- | --- |
| Sell | Order (`SimpleScreensOrder`, shared with Buy), Customer, Return, ProductStore |
| Buy | Order, Supplier, Return (the supplier returns it makes; round 2) |
| Stock | Asset, Facility, Shipment, Shipping; the handheld app (`SimpleHhWh`) |
| Make | Manufacturing |
| Money | Accounting |
| Work | Project, Task, Request, HumanRes, Wiki, Survey |
| Setup | Catalog, Party (the gateways, not in the menu, are Full's since round 2: impl-r2-val-b) |
| Reports (a menu group of phase 1, plan/impl-shell.md) | QuickViewReport (Custom Reports, every group's) and SimpleReport (Report Builder, Full only), below |
| Every group (`MarbleErpApp`) | dashboard, QuickSearch, QuickViewReport (Custom Reports) |
| Full only | SimpleReport (Report Builder): it reads any entity, so no menu group opens it |

Catalog is Setup's: a Sell or Buy user reads products through the order screens' lookups, and is given Setup as well to edit
them. Request is Work's (§6.12 puts it with projects and tasks).

**Permissions**, from the Mantle services behind each area's screens (a grep of the services Marble's screens call for the
permissions they name) and the services MR-Upgrade §6 names for its area, with BOSS's area administrator groups as the model:

- Sell: `ORDER_APPROVE`, `SALES_VIEW`, `SALES_ORDER_EDIT`, `SALES_ORDER_APPROVE`, `SALES_ORDER_CHANGE`, `SALES_APPROVE`,
  `SALES_QUOTE_EDIT`, `SALES_QUOTE_SEND`, `SALES_RECURRENCE_MANAGE`, `SALES_AGREEMENT_EDIT`, `SALES_ACCOUNT_EDIT`,
  `ORDER_CHANGE_REQUEST`, `_APPROVE`, `_APPLY`, `_HOLD_RELEASE`, `CUSTOMER_CREDIT_VIEW`, `RETURN_AUTHORIZE`,
  `RETURN_EXCEPTION_APPROVE`, `PRICE_VIEW`, `PRODUCT_CATALOG_VIEW`, `COMMERCE_VIEW`, `COMMERCE_STORE_EDIT`,
  `COMMERCE_PROMOTION_EDIT`.
- Buy: `ORDER_APPROVE`, `PURCHASE_ORDER_EDIT`, `PURCHASE_ORDER_APPROVE`, `PURCHASE_APPROVE`, `PURCHASE_HOLD_RELEASE`,
  `SUPPLIER_PROFILE_EDIT`, `SUPPLIER_SCORECARD_EDIT`, `SUPPLIER_PRICE_VIEW`, `PAYABLE_IMPORT`, `SUPPLIER_RETURN_AUTHORIZE` (`RETURN_AUTHORIZE` until Dec 9, round 2),
  `PRICE_VIEW`, `PRODUCT_CATALOG_VIEW`.
- Stock: `FACILITY_EDIT`, `STOCK_RECEIVE`, `_MOVE`, `_ADJUST`, `_ISSUE`, `_COUNT`, `_COUNT_REVIEW`, `_POLICY_MANAGE`,
  `_POLICY_PLAN`, `LOT_EXPIRY_EXTEND`, `SHIPMENT_PICK`, `_PACK`, `_SHIP`, `_LOAD_EDIT`, `SHIPPING_CARRIER_EDIT`,
  `QUALITY_INSPECT`, `QUALITY_DISPOSE`, `MAINTENANCE_RESOURCE_VIEW`, `_EDIT` (meters and custody, §6.1),
  `PRODUCT_CATALOG_VIEW`.
- Make: `PRODUCTION_VIEW`, `_PLAN`, `_SCHEDULE`, `_OPERATE`, `_SUPERVISE`, `_COST_REVIEW`, `METHOD_VIEW`, `_EDIT`,
  `_APPROVE` (the BOM screen, D6), `STOCK_ISSUE`, `STOCK_RECEIVE`, `QUALITY_INSPECT`, `PRODUCT_CATALOG_VIEW`,
  `PRODUCT_COST_VIEW`.
- Money: `ACCOUNTING_VIEW`, `_GL_POST`, `_ADMIN`, `RECEIVABLE_VIEW`, `_EDIT`, `PAYABLE_VIEW`, `_EDIT`, `_IMPORT`,
  `PAYMENT_VIEW`, `_EDIT`, `_RUN_APPROVE` (NACHA, Positive Pay), `_HOLD_RELEASE`, `INVOICE_APPROVE`, `_HOLD`,
  `_HOLD_RELEASE`, `_MATCH`, `BANK_RECONCILE`, `BUDGET_EDIT`, `_APPROVE`, `_OVERRIDE`, `FISCAL_CLOSE`,
  `CUSTOMER_CREDIT_VIEW`, `CREDIT_HOLD_RELEASE` (a finance control, so Money's rather than Sell's), `RETURN_CREDIT_APPROVE`,
  `SUPPLIER_TERMS_EDIT`, `TAX_STATEMENT_EDIT`, `PRODUCT_COST_VIEW`, `PRODUCTION_COST_POST`, `SALES_REPORT_VIEW` and
  `COMMERCE_VIEW` (the sales reports under Accounting).
- Work: `TIMESHEET_APPROVE`, `TIME_ENTRY_RATE`, `ALLOCATION_APPROVE`, `MILESTONE_APPROVE`, `WORKING_HOURS_EDIT`,
  `PAYROLL_VIEW`, `PAYROLL_EDIT` (rates and time entries: `get#PayRateAccess`, `store#TimeEntry`), `RECEIVABLE_EDIT`
  (billing a project, §6.12).
- Setup: `PRODUCT_CATALOG_VIEW`, `_EDIT`, `_ADMIN`, `PRICE_VIEW`, `_EDIT`, `SUPPLIER_PRICE_VIEW`, `_EDIT`,
  `PRODUCT_COST_VIEW`, `_ESTIMATE`, `_APPROVE`, `SALES_ACCOUNT_EDIT` (Party's customer creation), `CONTACT_ADMIN` (merge),
  `PARTY_LOCATION_EDIT`.
- Full: all of the above, and only with full access `ACCOUNTING_POSTED_EDIT`, `GL_POST_CLOSED`, `FISCAL_REOPEN`,
  `CARD_NUMBER_EDIT` and `PAYMENT_NUMBER_VIEW` (106 in all). Left ADMIN's alone, as Mantle's data says they are: the
  `*_ALL_ORGANIZATIONS` scopes (SEC-BOS-02; a Full member works in their own organizations, where ADMIN works in every one)
  and `ACCOUNTING_SELF_APPROVAL` (SEC-BOS-06). Left out as no Marble screen reaches them: Marketing, Commerce's storefront,
  Maintenance work, Support cases, People and Payroll administration, EDI.

**`MarbleErpAdmin`** stays as it was, for the accounts in it: its four permissions, `PAYMENT_NUMBER_VIEW`, its root authz
and its bundle. It gains `ACCOUNTING_POSTED_EDIT` (so its members keep the posted-ledger tools) and the registry rows that
describe it (`CapabilityBundlePermission`, `CapabilityBundleArtifact`), all in the seed file
`ZmeMarbleErpSetupPermissionData.xml` so a database made before gets them. It is not made an alias of Full (the framework
has no group inheritance, so an alias would be a second copy of 106 rows) and gets no D7 preferences (its members' display
does not change under them). `MarbleErpFull` is the group to give; retiring `MarbleErpAdmin` is left to the user.
The user retired it on Dec 9, 2026: below.

## MarbleErpAdmin retired (Dec 9, 2026)

The user's call: fold `MarbleErpAdmin` into `MarbleErpFull`, and move its members if MR Moqui has a sanctioned way to.

**No upgrade hook.** A grep of mr-moqui `crates/`, `docs/Run-Deploy.md` and `docs/dev/Practices-App-Dev.md` finds no
step that runs data or a service once on an upgrade: the data types are `seed`, `seed-initial`, `install`, `demo` and a
component's own (Run-Deploy's table), none of them an upgrade type; a seed load writes rows again on every load and
deletes none; no ServiceJob is run once by version, and no component version is checked against the database. A move
written as seed data would add the members to Full on every seed load, and could not end their `MarbleErpAdmin`
rows (the loader does not delete), and a service run on start is not a mechanism the framework has. So the members are
not moved.

**Kept as a deprecated group.** `MarbleErpAdmin` moves to `ZmeMarbleErpSetupGroupsData.xml`, below Full, with
grants exactly Full's in the same files: Full's 109 permissions there and its three in the seed file
`ZmeMarbleErpSetupPermissionData.xml` (`PROJECT_VIEW_ALL`, `PROJECT_MANAGE`, `RECORD_NOTE_ADMIN`), Full's authz
(`MarbleErpAll` and `SimpleHhWh` always, `MY_ACCOUNT` allow, the three filter sets on each) and its preferences. Its
authz keep their old ids (`MARBLE_ERP_MERP_ADMIN`, `MarbleAdminMyAccount`), so a load of the groups file brings an
older database's rows in step rather than adding beside them. Its description says to use `MarbleErpFull`; its bundle
is `disabled`, so `store#Membership` refuses a new member (`UNREGISTERED_BUNDLE`), ADMIN included, while ending a
membership still works; its group type is cleared (`groupTypeEnumId=""`, which the loader writes as null, so a load
of the file clears an older database's `UgtMarbleErp`; checked by loading the old row and then the file), so Marble's
Add to Group and new-account lists do not offer it; its
registry rows (`CapabilityBundlePermission`, `CapabilityBundleArtifact`) are dropped from the data, as a disabled bundle
describes nothing. The six grants it gained after its members' databases were made stay in the seed file, so a seed
load alone keeps their tools. Nothing new names it: the queues list Full and no longer it, and the specs that used it
use Full or a spec group.

Two differences from the old group, both Full's on purpose: its app authz now carries `MARBLE_USER_ORG` and
`MANTLE_PRIVATE_CONTACT` (it had `MANTLE_ACTIVE_ORG` alone, so a member with no active organization saw every
organization's records; SEC-BOS-02's rule that a member works in their own organizations); and My Account is `ALLOW`,
not `ALWAYS` (no group denies My Account, so the two answer the same). Nothing `MarbleErpAdmin` had and Full lacked
was left to fold: its four permissions and its later six were Full's already, and it had no preferences. An older
database's members are narrowed to their organizations only once the groups file is loaded by hand
([Upgrading](../docs/Upgrading.md)).

## Compact by default (D7)

Each of the eight groups has `UserGroupPreference` rows `SHELL_DENSITY` `compact`, `QUASAR_LEFT_OPEN` `false` and
`TUI_DRAWER_OPEN` `false` (the keys of `docs/ui/Qvt-Client.md` Preferences and `docs/ui/TUI.md`; the terminal reads
`true`/`false`). A member's own preference wins. Like the density, the two drawer preferences are the user's in every app,
BOSS's included, not Marble's alone (MR-Upgrade open question 5; the app-level fallback named there covers the density
only).

## The posted-ledger tools (D12)

`ACCOUNTING_POSTED_EDIT` ("Edit posted ledger: un-post, re-post, force post, edit a posted transaction, move an entry, delete
a transaction") is in mr-mantle `data/10-seed/Accounting.xml`, granted to ADMIN, not in `15-seed-initial/Access.xml` as
first planned: the check lands in Mantle's services, so the grant must reach a database made before it on the next seed
load (as `PAYMENT_NUMBER_VIEW` did), or ADMIN would lose the tools. Granted to `MarbleErpFull` and `MarbleErpAdmin`, never
to `MarbleErpMoney`; no BOSS group holds it.

The check is `PostingGuard.js` `requirePostedEdit(operation)`, called first in `LedgerServices.unpost#AcctgTrans`,
`update#AcctgTransPosted`, `move#AcctgTransEntry`, `post#AcctgTrans` with `forcePost` (which still
needs `GL_POST_CLOSED` for a closed period), `InvoiceAutoPostServices.repost#Invoice`, `repost#AllInvoices` and
`PaymentAutoPostServices.repost#PaymentAndApplications`. It refuses with `PERMISSION_DENIED: <operation> needs posted ledger
edit authority (ACCOUNTING_POSTED_EDIT)`.

It applies when a person asks for the tool, or a service of an app or an agent that wraps it: only a Mantle service
(`mantle.*`) beneath the tool's own frame on the artifact stack makes the call Mantle's own work. Mantle's own services
un-post as part of their work (`repost#InvoiceAdjustment` from an invoice item's SECA, the asset re-posts,
`MaintenanceMaterials.js`), and an AR clerk or a maintenance user must not need the permission for those. A parameter flag
would be posted from a screen's context; the stack is not. BOSS calls none of the tools (its screens, services and specs
were grepped), and Mantle's REST resource for `move#AcctgTransEntry` is now checked too.

`delete#AcctgTrans` is not guarded (the orchestrator's decision after review): it already refuses a posted transaction, so
deleting a draft, or one a holder un-posted, is not a posted-ledger tool. The permission's description still names it, for
the screens that offer Delete after an un-post.

## Left for the screen pass

- `Accounting/Transaction/EditTransaction.xml` shows Force Post on `GL_POST_CLOSED` alone, and Un-post, Delete, Move and the
  posted edit to anyone who may open it; `EditInvoice` and `EditPayment` show Re-post to all. The services refuse; the
  buttons should be hidden without `ACCOUNTING_POSTED_EDIT`.
- Branches that answer only for a member of `ADMIN`, which Full therefore still cannot pass; the Work wave gives each a
  permission: `ProjectServices.xml:467` (`allProjects`, every project in the visible-project find),
  `TimesheetServices.xml:1400` and `:1477` (another person's timer, start and stop), and on Marble's screens
  `Party/EditParty.xml:913` (editing another user's party note) and `Request/EditRequest.xml:174` and `:262` (editing
  another user's comment and note).
- Sell holds both the edit and the approve permissions of orders (`SALES_ORDER_EDIT` with `SALES_ORDER_APPROVE` and
  `ORDER_APPROVE`), as Buy does for purchase orders, relying on Mantle's maker-checker. Mantle enforces it only where an
  approval rule is on: a seller's SalesPolicy with `orderApprovalRequired` (`SalesApprovals.js`, `SELF_APPROVAL`: another
  approver decides an order you own, entered or placed) and a buying organization's purchase approval gate
  (`PurchaseApprovals.js`, `PurchaseOrders.js`). With neither, the default, `approve#Order` with `ORDER_APPROVE` has no
  maker-checker, so a Sell member may approve an order they entered, as ADMIN and `MarbleErpAdmin` may today. An
  organization that wants the separation turns its approval policy on.
- No change to `screen/marble.xml` or `data/SimpleScreensSetupData.xml`: the groups grant on the existing artifact groups.
  The menu groups of phase 1 can follow the mapping above.

## Tests

- mr-marble `test/MarbleAccess.spec.js` (regression, authz on): a Full user not in ADMIN holds every permission ADMIN is
  granted but for the ones left out on purpose (the spec's `LEFT_OUT`, the list above: ADMIN-alone, instance
  administration, domains with no Marble screen) and renders the dashboard, which a user in no Marble group is refused by
  name; with no active organization, under the app root a Full user finds their organization's order and not another's
  through Find Order's own view (`OrderPartFindView`, the field selected as the screen selects it) and, under Asset, a
  Stock user finds an asset at a third party's facility with no origin facility through `AssetFindView`; a Sell
  user is permitted Order and Customer, not Accounting, and is refused Find Invoice; each group's bundle equals its grants
  and its artifact bindings equal its ArtifactAuthz rows (`MarbleErpAdmin`'s too, until it was retired), no group holds what Full does not,
  `ACCOUNTING_POSTED_EDIT` is Full's and Admin's alone, `MARBLE_USER_ORG` matches `MANTLE_USER_ORG` but for its two
  exclusions, and each group has the three preferences. 4 features, 0.9 s (the organization feature 0.13 s, by entity finds
  under the screen with `runAsUser` in place of a Find Order render).
- mr-mantle `test/ledger/PostedLedgerEdit.spec.js`: the seven tool calls refused without the permission, nothing changed;
  through the REST resource (`gl/trans/{id}/entry/{seq}/move`) a non-holder is refused with `PERMISSION_DENIED` and a
  holder moves the entry; a holder edits a posted transaction, a non-holder deletes a draft, and a non-holder's
  `repost#InvoiceAdjustment` un-posts, deletes and posts the adjustment again (the nested un-post is Mantle's). 3 features,
  0.5 s.
- mr-mantle `test/ledger/AccountingBookDates.spec.js`: its approver fixture group is granted `ACCOUNTING_POSTED_EDIT`, as
  it is `ACCOUNTING_GL_POST`, for the un-post, posted edit and delete it exercises (it failed on the un-post without it).
- Run (release binary, Dec 9, before the review's fixes): `./moq test mr-mantle mr-marble`, 3025 features, 3025 passed, 438 specs in 852 s; feature
  time mr-mantle 711.8 s of 745, mr-marble 4.5 s of 5. Before it, the ledger specs with `InvoicePaymentMisc` (255
  features) and mr-marble's `ClientAccess`, `RecordScreenScope`, `AcctgPreferenceSelfApproval` and `EditPartySecurity`
  with `MarbleAccess` (14 features), all passed.
- After the review's fixes: mr-marble `MarbleAccess` with `EditPartySecurity` (the `MarbleErpAdmin` registry rows), 10 of
  10; mr-mantle `PostedLedgerEdit` with `AccountingBookDates`, 11 of 11. After the second review's: `MarbleAccess` 4 of 4,
  `PostedLedgerEdit` 3 of 3.
