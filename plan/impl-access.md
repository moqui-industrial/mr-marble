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

`data/ZmeMarbleErpSetupGroupsData.xml` (seed-initial, after `ZmeMarbleErpSetupData.xml`). Every group is type
`UgtMarbleErp`, a registered capability bundle (`appName` Marble, its `CapabilityBundlePermission` rows equal to its grants,
its artifact bindings as `CapabilityBundleArtifact`), and has the D7 preferences.

| Group | Opens | Filters |
| --- | --- | --- |
| `MarbleErpFull` | `MarbleErpAll` (the whole app, `AUTHZT_ALWAYS`), `SimpleHhWh` (always), `MY_ACCOUNT` | `MANTLE_ACTIVE_ORG`, as `MarbleErpAdmin` |
| The seven below | `MarbleErpApp` (root, dashboard, Quick Search, lookups, custom reports), their own `SimpleScreens<Area>` groups, `MY_ACCOUNT`; `AUTHZT_ALLOW` | `MANTLE_USER_ORG` and `MANTLE_ACTIVE_ORG` |

`MarbleErpFull` is delegable only by a holder of `ADMIN_IDENTITY_GLOBAL` (as `MarbleErpAdmin`), the seven by any access
administrator. Quick Search (`SimpleScreens/QuickSearch.xml`) was added to `MarbleErpApp` in `ZmeMarbleErpSetupData.xml`:
it is the palette's results page and was in no group.

**The menu mapping** (reused for the menu groups of phase 1). The 23 entries of `screen/marble.xml`:

| Menu group | Entries (artifact group) |
| --- | --- |
| Sell | Order (`SimpleScreensOrder`, shared with Buy), Customer, Return, ProductStore |
| Buy | Order, Supplier |
| Stock | Asset, Facility, Shipment, Shipping; the handheld app (`SimpleHhWh`) |
| Make | Manufacturing |
| Money | Accounting |
| Work | Project, Task, Request, HumanRes, Wiki, Survey |
| Setup | Catalog, Party, Gateway (not in the menu) |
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
  `SUPPLIER_PROFILE_EDIT`, `SUPPLIER_SCORECARD_EDIT`, `SUPPLIER_PRICE_VIEW`, `PAYABLE_IMPORT`, `RETURN_AUTHORIZE`,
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

## Compact by default (D7)

Each of the eight groups has `UserGroupPreference` rows `SHELL_DENSITY` `compact`, `QUASAR_LEFT_OPEN` `false` and
`TUI_DRAWER_OPEN` `false` (the keys of `docs/ui/Qvt-Client.md` Preferences and `docs/ui/TUI.md`; the terminal reads
`true`/`false`). A member's own preference wins, and the value is the user's in every app (open question 5).

## The posted-ledger tools (D12)

`ACCOUNTING_POSTED_EDIT` ("Edit posted ledger: un-post, re-post, force post, edit a posted transaction, move an entry, delete
a transaction") is in mr-mantle `data/10-seed/Accounting.xml`, granted to ADMIN, not in `15-seed-initial/Access.xml` as
first planned: the check lands in Mantle's services, so the grant must reach a database made before it on the next seed
load (as `PAYMENT_NUMBER_VIEW` did), or ADMIN would lose the tools. Granted to `MarbleErpFull` and `MarbleErpAdmin`, never
to `MarbleErpMoney`; no BOSS group holds it.

The check is `PostingGuard.js` `requirePostedEdit(operation)`, called first in `LedgerServices.unpost#AcctgTrans`,
`update#AcctgTransPosted`, `move#AcctgTransEntry`, `delete#AcctgTrans`, `post#AcctgTrans` with `forcePost` (which still
needs `GL_POST_CLOSED` for a closed period), `InvoiceAutoPostServices.repost#Invoice`, `repost#AllInvoices` and
`PaymentAutoPostServices.repost#PaymentAndApplications`. It refuses with `PERMISSION_DENIED: <operation> needs posted ledger
edit authority (ACCOUNTING_POSTED_EDIT)`.

It applies when a person asks for the tool: when no other service frame is under the tool's own on the artifact stack (a
screen transition, a REST call, a script). Mantle's own services call `unpost#` and `delete#AcctgTrans` as part of their
work (`repost#InvoiceAdjustment` from an invoice item's SECA, the asset re-posts, `MaintenanceMaterials.js`,
`JournalServices`, `post#ReverseAcctgTrans` with `deleteIfNotPosted`), and an AR clerk or a maintenance user must not need
the permission for those. A parameter flag would be posted from a screen's context; the stack is not. BOSS calls none of
the tools (its screens, services and specs were grepped), and Mantle's REST resources for `delete#AcctgTrans` and
`move#AcctgTransEntry` are now checked too.

`delete#AcctgTrans` already refuses a posted transaction; guarding it means a Money user no longer deletes a draft
transaction from Edit Transaction. That follows D12's list; a narrower rule (only a transaction of a source document, or one
once posted) is possible if that turns out to be too strict.

## Left for the screen pass

- `Accounting/Transaction/EditTransaction.xml` shows Force Post on `GL_POST_CLOSED` alone, and Un-post, Delete, Move and the
  posted edit to anyone who may open it; `EditInvoice` and `EditPayment` show Re-post to all. The services refuse; the
  buttons should be hidden without `ACCOUNTING_POSTED_EDIT`.
- No change to `screen/marble.xml` or `data/SimpleScreensSetupData.xml`: the groups grant on the existing artifact groups.
  The menu groups of phase 1 can follow the mapping above.

## Tests

- mr-marble `test/MarbleAccess.spec.js` (regression, authz on): a Full user not in ADMIN holds every Full permission
  (ADMIN's `ACCOUNTING_POSTED_EDIT`, `INVOICE_APPROVE`, `ORDER_APPROVE` among them) and renders the dashboard, which a user in
  no Marble group is refused; a Sell user is permitted Order and Customer, not Accounting, and is refused Find Invoice; each
  group's bundle equals its grants, no group holds what Full does not, `ACCOUNTING_POSTED_EDIT` is Full's and Admin's
  alone, and each group has the three preferences. 3 features, 0.4 s.
- mr-mantle `test/ledger/PostedLedgerEdit.spec.js`: each of the eight tool calls refused without the permission, nothing
  changed; a holder edits a posted transaction; a non-holder's `post#ReverseAcctgTrans` with `deleteIfNotPosted` deletes
  the draft (the nested delete is Mantle's). 2 features, 0.4 s.
- mr-mantle `test/ledger/AccountingBookDates.spec.js`: its approver fixture group is granted `ACCOUNTING_POSTED_EDIT`, as
  it is `ACCOUNTING_GL_POST`, for the un-post, posted edit and delete it exercises (it failed on the un-post without it).
- Run (release binary, Dec 9): `./moq test mr-mantle mr-marble`, 3025 features, 3025 passed, 438 specs in 852 s; feature
  time mr-mantle 711.8 s of 745, mr-marble 4.5 s of 5. Before it, the ledger specs with `InvoicePaymentMisc` (255
  features) and mr-marble's `ClientAccess`, `RecordScreenScope`, `AcctgPreferenceSelfApproval` and `EditPartySecurity`
  with `MarbleAccess` (14 features), all passed.
