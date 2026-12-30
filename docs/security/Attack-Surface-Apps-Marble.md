# Attack surface: Marble ERP (mr-marble and Mantle)

Marble ERP is a staff application: the mr-marble screens and the Mantle (mr-mantle) services they call. It does not depend on mr-boss. This file covers how a user gets into Marble, what each area lets them read and change, and which rule holds each write. The other staff applications are in [Attack-Surface-Apps-BOSS.md](https://github.com/moqui/mr-boss/blob/master/docs/security/Attack-Surface-Apps-BOSS.md), which also has the Mantle services in more detail and the Mantle REST root. This is one file of the attack surface map. The index, how to read a row, the defaults and the lock-down advice are in [Attack-Surface.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface.md).

Paths: a screen is named below `screen/SimpleScreens/`, a template below `template/`, both in mr-marble. A rule file is named below mr-mantle's `service/mantle/`. A service without a package has the one named in its row.

## Getting into Marble

### Mounts

`MoquiConf.xml` adds three screens to the framework's screen tree.

| Path | Screen | Who |
| --- | --- | --- |
| `/qapps/marble`, `/apps/marble`, and `marble` in the terminal | `screen/marble.xml` | A signed-in user with one of the grants below |
| `/qapps/my`, `/apps/my` | `screen/MyAccount.xml` | A signed-in user with a grant on the artifact group `MY_ACCOUNT` |
| `/ssstatic` | `screen/ssstatic.xml` | Anyone (`anonymous-view`): images and script libraries, no data |

The handheld warehouse root, `screen/BasicHandheld/Warehouse.xml`, is in the component with an artifact group of its own (`SimpleHhWh`). The shipped conf does not mount it; a deployment that wants it mounts it itself.

Marble adds no servlet, socket, token route or public page. Sign-in, sessions, lockout and headers are the framework's ([Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md)).

### The root screen and the shell

The always-actions of `marble.xml` run on every page and before every transition. They call `mantle.party.PartyServices.setup#UserOrganizationInfo`, which puts the user's organizations, the facilities of those organizations and the active organization in the user context. The row filters read them from there, never from a request. An active organization that is not one of the user's is cleared, except for a system administrator (`Access.js`).

The shell is granted to every Marble group:

| Piece | What it answers | Rule |
| --- | --- | --- |
| Organization (`Organization.xml`, `marble.ShellServices.set#ActiveOrganization`) | Selects the active organization | Only one the user is offered: their own, or every internal organization for an area administrator (`service/marble/OrganizationChoices.js`) |
| Record codes (`marble.ShellServices.search#RecordCodes`) | Records by their code in the command palette | A kind of record only for a user who may open its area. Rows come through the user's filters; projects, tasks, runs, picklists, facilities and wiki pages by their own rule (`service/marble/RecordCodes.js`) |
| Quick create (`screen/marble/QuickCreate/`) | Twelve create dialogs | Each is in the artifact group of its area, and posts to the services of that area |
| Quick Search and Search (`QuickSearch.xml`, `QuickLookup.xml`, `Search.xml`) | Records by id, and the `mantle` search index | `mantle.GeneralServices.search#MantleFiltered` keeps each hit to the user's organizations and to what Mantle shows them. An amount, such as an order's total or a price, is found by and answered for who may see it (`SearchScope.js`). Messages and wiki pages are searched on their own screens |

### Groups and bundles

Access is by user group. Eight groups of the type `UgtMarbleErp` are in `data/ZmeMarbleErpSetupGroupsData.xml`, with some permissions and two refusals in `data/ZmeMarbleErpSetupPermissionData.xml`. Each group is a registered capability bundle, so Admin's access screens list what it holds. mr-marble's `test/MarbleAccess.spec.js` keeps the bundle rows equal to the grants.

| Group | Areas it opens | What its permissions let it do (selection) |
| --- | --- | --- |
| `MarbleErpSell` | Order, Customer, Return, ProductStore, Reports | Edit and approve sales orders and quotes, authorize returns, edit accounts, sales agreements, stores and promotions |
| `MarbleErpBuy` | Order, Supplier, Return | Edit and approve purchase orders, edit supplier profiles, authorize supplier returns, import bills |
| `MarbleErpStock` | Asset, Facility, Shipment, Shipping, Reports, the handheld | Receive, move, count, adjust, issue and ship stock, edit facilities and equipment |
| `MarbleErpMake` | Manufacturing | Plan, run and cost production, edit and approve methods |
| `MarbleErpMoney` | Accounting, Return | Edit and approve invoices and payments, reconcile banks, post and close the books, budgets |
| `MarbleErpWork` | Project, Task, Request, HumanRes, Wiki, Survey | Manage projects, approve time and leave, payroll view and edit, rates |
| `MarbleErpSetup` | Catalog, Party | Edit products, prices and costs, administer contacts, make people staff (`PEOPLE_HR_EDIT`) |
| `MarbleErpFull` | Every area | All of the above but `PEOPLE_HR_EDIT`, and `ACCOUNTING_POSTED_EDIT`, `CARD_NUMBER_EDIT`, `EVIDENCE_ADMIN`, `EVIDENCE_VERIFY`, `FISCAL_REOPEN`, `GL_POST_CLOSED`, `ORDER_APPROVE`, `PAYMENT_NUMBER_VIEW`, `PEOPLE_EXPENSE_MANAGE`, `RECORD_NOTE_ADMIN`, `SALES_CONFIGURE`, `SHIPMENT_UNSHIP` |

- `MarbleErpAdmin` is an older name of Full. It is kept for existing members with the same grants. Its bundle is disabled, so no one is added to it.
- `MY_ACCOUNT_USERS` opens My Account alone. All eight groups open My Account too.
- The framework's `ADMIN` has every area through `MarbleErpAll`, with the active organization, private contact and payroll filters: with no organization selected it reads every organization's records.
- No Marble group holds `ADMIN_IDENTITY_MANAGE`, `ADMIN_ACCESS_MANAGE`, `ADMIN_CONNECTION_MANAGE`, `ADMIN_SETTINGS_MANAGE` or `PEOPLE_HR_VIEW`, and only Setup holds `PEOPLE_HR_EDIT`. The parts of Marble that need one are read only, or left out, for its members.

**Who gives them.** A membership is added and ended by `org.moqui.admin.AccessServices.store#Membership` and `end#Membership`, from Admin or from Edit Party's groups. Full is given only by a holder of `ADMIN_IDENTITY_GLOBAL`. Work, which approves time and sees rates, and Setup, which makes people staff, are given by a holder of `ADMIN_ACCESS_MANAGE`, who alone changes the sign-in of their members. The others are given by an identity operator too. The groups of a person who works for another organization on the server as well are changed only with `ADMIN_IDENTITY_GLOBAL` (`party/Identity.js` `requireAccountChange`).

### Artifact groups

| Artifact group | Holds | Defined in |
| --- | --- | --- |
| `MarbleErpAll` | The root screen with everything under it | `data/ZmeMarbleErpSetupData.xml` |
| `MarbleErpApp` | The root alone, the home dashboard, the searches, the report viewer, the Organization screen, the record codes | The same, and `data/ZmeMarbleErpShellSeedData.xml` |
| `SimpleScreens<Area>` | An area's root screen with everything under it, and its quick create dialogs | `data/SimpleScreensSetupData.xml` |
| `MarbleErpReports`, `MarbleErpReportSchedule`, `MarbleErp…Datasets` | Reports, schedules, business datasets | `data/ZmeMarbleErpSetupReportsData.xml` |
| `MarbleBankFiles`, `MarbleGatewayConfig` | The bank file screens and the Gateway screens. Both are denied to Setup | `data/ZmeMarbleErpSetupPermissionData.xml` |
| `MY_ACCOUNT`, `SimpleHhWh` | My Account, the handheld | `data/SimpleScreensSetupData.xml` |

An area's grant is inheritable. It opens every screen and transition below the area's root, the services a transition calls, and the entities those services read. So a grant says which area a user works in. What they may change there is decided by the permission and the scope that the Mantle service asks.

### Row filters

Every grant to a Marble group on the app, an area or the reports carries these entity filter sets. They narrow each find and each view, and so what a page lists, looks up and shows.

| Filter set | Keeps |
| --- | --- |
| `MARBLE_USER_ORG` | Records of the user's organizations. It has no filters of its own: it includes Mantle's `MANTLE_USER_ORG`, so a Marble user is held as a user of any application on Mantle |
| `MANTLE_ACTIVE_ORG` | The active organization, when one is selected and is one of the user's |
| `MANTLE_PRIVATE_CONTACT` | Leaves out other people's private contacts, the private notes of work items, confidential requests, and a party's payment signatures, employment papers and tax and government numbers for who may not read them |
| `MANTLE_NO_PAYROLL` | Leaves out payroll's invoices, payments and ledger transactions without `PAYROLL_VIEW` |
| `MANTLE_HR_ORG` | On the Work group's HumanRes and on Full: People's reviews, goals and training of the user's organizations |

What `MANTLE_USER_ORG` finds (mr-mantle `data/15-seed-initial/OrganizationFilters.xml`):

- **Records with an organization**: money, the ledger, budgets, orders, returns, stock, products, stores, agreements, requests, production, settings, marketing and messages of the user's organizations. A record between two organizations is found by both, and what one keeps for itself by that one.
- **Work and weeks**: the work of the user's organizations, and what they are on, own or manage elsewhere (`work/WorkScope.js`).
- **Facilities and shipments**: facilities of the user's organizations and of third parties, not those of another internal organization. A shipment is found by its parties, and by the organization of the facility it leaves from or goes to: a warehouse ships and receives for a sister company, whose orders and amounts it does not see.
- **People's records**: with a right to read them, of the employers the user works for, and what a person is paid with `PAYROLL_VIEW` alone (`humanres/PeopleRecords.js`).
- **Parts of a record** (its lines, people, files, links and history): as the record itself, by the mark `filter-through` on the entity's relationship.
- **Shared records**: parties, products and settings that belong to no organization are found by all. Who changes one is said by its service.

Wiki pages and survey forms are the framework's records, which no such filter covers. They have rules of their own, named below.

The same filters hold a write: one of a record outside them is refused, as is a new one that would be outside them (`write-filters`, [Attack-Surface-Data.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Data.md#entity-authorization-and-row-filters)). A service that has to read or write past them does so after its own check of the record. The permission is still the service's to ask.

### A person's call

Mantle's older services are called by screens, by REST and by other Mantle services. `EntityLib.personCall()` (`ledger/EntityLib.js`) tells them apart. It is a person's call when a user is signed in and no Mantle service is beneath on the call stack. A person's call is asked for the permission and the organization. A Mantle service beneath has asked its own, and a call with no user passes. The scope is always read from the user's own relationships, never from an `organizationPartyId` in the request.

## Rules every area shares

**Screens that keep a record to its page.** Where a tab or a dialog names a parent record, the parent screen's always-actions find it as the user and refuse a request that names another. They run for the pages and the transitions below. These are:

| Screen | What its always-actions hold |
| --- | --- |
| The areas' roots with a page for one record: `Accounting/` (Invoice, Payment, FinancialAccount, Transaction, Budget, TimePeriod), Order, Return, Shipment, Shipping, Catalog, ProductStore, Asset's Container, AssetPool and PhysicalInventory, Party, Customer, Supplier, agreements | The record the page names is one the user finds, or the page with its tabs, dialogs and transitions answers "not found" (`template/party/RecordScope.js` `recordPages`, `requireRecord`) |
| `Accounting/OrgSettings.xml` | An organization whose accounting the user reads (`mantle.ledger.AccountingServices.get#Access`) |
| `Accounting/Payment/BankFiles.xml`, `BankLines.xml`, `Party/PaymentMethod/PaymentMethodFiles.xml` | A bank account the user may read (`mantle.account.ReconciliationServices.check#BankAccess`) |
| `Asset/Asset.xml`, `EditAssetMaintenance.xml` | An asset the user finds, and a maintenance of that asset; a file is added to it by who sees it and changed with `MAINTENANCE_RESOURCE_EDIT` |
| `Facility.xml` | A facility of the user's organizations (`facility/FacilityScope.js`) |
| `Manufacturing/Run.xml` | A production run of the user's organizations or facilities (`template/work/RunScope.js`) |
| `Shipping/Picklist.xml` | Picklists the user may see (`template/shipment/Picklists.js`) |
| `ProductStore/Promotion.xml`, `PromoCode/EditPromoCode.xml` | A promotion of the store, and a code of the promotion |
| `EditParty.xml`, `EditCustomer.xml`, `EditSupplier.xml` | A party Mantle shows the user (`template/party/RecordScope.js`) |
| `Request.xml`, `Project.xml`, `Task.xml` | A request, a project or a task the user sees |
| `Survey/*.xml` | A form that is a survey, and a response to that survey (`template/work/Surveys.js`) |

**Files, mail and labels.** Every file download of a record page goes through `template/basic/RecordContent.js`. The parent's id is required and the parent is found as the user, by its filter or by Mantle's rule for its kind. The file must be a row of that parent. The answer is an attachment. The same script guards a record's stored mail and a shipment's label. It withholds a file whose own rule is narrower: a payment signature, a check image, an employment paper, and, for a user who does not read supplier prices, the approved version of a purchase agreement, an issued purchase order and a supplier's quote. Order Detail does not list those two for such a user. Uploads go to the owning record's Mantle content service, which names the folder and the file itself.

**Lists.** About fifty screens offer a list as CSV or XLSX. An export runs the same find as the page, with the same filters and columns. A bulk action on selected rows runs each row by itself, in a transaction of its own, through the same service as the record's page (`template/basic/ListSelection.js`).

**Notes.** Notes of a record are Mantle's (`party/CommunicationServices`, `record/RecordNotes.js`, `order/OrderNotes.js`, `party/PartyNotes.js`). A note is changed by its author or a holder of `RECORD_NOTE_ADMIN`, on a record the user sees. A task's comment is edited by its author alone, and one with no replies is deleted by its author or a holder of `RECORD_NOTE_ADMIN` (`mantle.work.TaskServices` `update#`, `delete#TaskComment`).

**Internal notes of a support case.** The request page, My Account's request page and Task Summary show them to who may open the case, to the service team of its queue and to its assignee; in a restricted queue the assignment alone is not enough. Others read what was said with the customer, their own notes and the messages they take part in (`template/party/RequestThread.js`). A comment that has replies is not deleted.

**Private notes.** A work item can have private notes (audience `RecPrivate`). Its author and a holder of `RECORD_NOTE_PRIVATE_VIEW` read one, and a holder of `RECORD_NOTE_PRIVATE_ADD` writes one; a client contact does neither (`work/PrivateNotes.js`). No Marble group holds either permission. No list or search shows one, its author's own included: the filter in the table above leaves them out, and a service that takes a note's id answers it as missing.

**CSRF.** The framework asks for the session token on a transition that runs actions and refuses a cross-site request ([CSRF](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md#csrf)). Transitions that only answer a list or a file are `read-only`.

## Accounting

Opened by Money and Full. Screens: `Accounting/` with Invoice, Payment, FinancialAccount, Transaction, GlAccount, TimePeriod, Budget, OrgSettings, FindJournal, Reports and the dashboard. `Gateway/` is a root of its own, which only Full and `ADMIN` open.

| Screens | What they write | Mantle services | Rule for a person's call |
| --- | --- | --- | --- |
| `Invoice/EditInvoice`, `EditInvoiceItems` | Header, lines, files, status, holds, approval, credit memos | `account.InvoiceServices` `create#`, `update#Invoice`, the item services, `change#InvoiceState`, `request#PayableApproval`, `approve#Payable`, `hold#Invoice`, `release#InvoiceHold`, `create#InvoiceCreditMemo`, `adjust#Invoice` | `RECEIVABLE_EDIT` for a sales invoice and `PAYABLE_EDIT` for a bill, in the invoice's organization (`account/InvoiceWorkflow.js`). Who wrote a draft does not approve it unless the organization allows self-approval. The same permission splits a line, reverses a draft and links lines to an order or a shipment. Fields that posting, discounts and payroll keep are not edited (`FIELD_NOT_EDITABLE`) |
| Bill import, invoice from order, shipment or time | New invoices | `import#Bill`, `create#InvoiceFromSource`, `create#ProjectInvoiceItems`, `create#WorkerInvoiceItems` | The side's edit permission; a source of the user's organizations (`account/Payables.js`). Time is billed for a project the user sees or bills for (`account/TimeBillingAccess.js`) |
| `Invoice/FindInvoice`, `Statements`, `EditInvoice` | Sends invoices, statements and past due notices | `send#Invoice`, `account.CollectionServices.send#Statements`, `account.InvoiceServices.send#CustomerPastDueEmail` | The side's edit permission; a past due notice goes only to an address of the customer or of its contacts. An organization's own print layout must be a component's file (`record/TemplateLocation.js`) |
| `Payment/EditPayment`, `FindPayment`, `BulkPaymentCheck` | Payments, their status, applications, refunds, gateway actions | `account.PaymentServices` `create#`, `update#Payment`, `preview#`/`change#PaymentState`, `create#RefundPayment`, `authorize#SinglePayment`, `preview#`/`apply#Settlement` | `PAYMENT_EDIT` in the payment's organization, also to apply, un-apply, link, number, capture, release or refund; the invoice's side may apply a payment to it. An order's payment also goes by the order's edit permission, a payroll payment by `PAYROLL_VIEW`. Both parties, the payment method and the account must fit it (`account/PaymentRuns.js`). The parties and the fields services keep stay fixed. Where the organization has set an amount for it, a single outgoing payment above it is delivered only once another person with `PAYMENT_RUN_APPROVE` approved it (`account/PaymentApprovals.js`); raising or removing the amount needs `ACCOUNTING_SELF_APPROVAL`. A status follows its flow (`account/PaymentLifecycle.js`). Only an instance administrator names another gateway |
| Internal transfer | A transfer between the organization's own accounts | `preview#`/`create#InternalTransfer` | `PAYMENT_EDIT` with payment view in the organization; the transfer is the one the user previewed |
| `Payment/BankLines` | Bank statement import, matching, deposits | `account.ReconciliationServices` | `check#BankAccess` with `BANK_RECONCILE` in the organization that owns the bank account. A statement file is at most 10 MB |
| `Payment/BankFiles` | ACH and positive pay files: make, send, cancel, download | `ext.account.NachaServices.generate#NachaFile`, `PositivePayServices.generate#PositivePayFile`, `PaymentMethodServices` | `PAYMENT_RUN_APPROVE` in the organization, for a file of the bank account on the page. A file that pays payroll also needs `PAYROLL_VIEW` |
| `FinancialAccount/` | Stored-value and other financial accounts, and their movements | `account.FinancialAccountServices` `create#`, `update#`, `adjust#FinancialAccount` | Payment edit in the account's organization (`check#FinancialAccountAccess`), which the list of an account's transactions asks for reading |
| `Transaction/`, `FindJournal` | Journal drafts, posting, reversal | `ledger.JournalServices`, `ledger.LedgerServices` | `ACCOUNTING_GL_POST` in an organization the user works for (`ledger/PostingGuard.js`, `ledger/AccountingPolicy.js`); it also posts depreciation. An invoice or a payment is posted by hand with this or with its own edit permission |
| The posted-ledger tools: un-post, force post, move an entry, re-post | A posted transaction | `LedgerServices`, `InvoiceAutoPostServices.repost#Invoice`, `PaymentAutoPostServices.repost#PaymentAndApplications` | `ACCOUNTING_POSTED_EDIT`, which of the Marble groups only Full holds. A closed period also needs `GL_POST_CLOSED` |
| `GlAccount/`, `OrgSettings/` | Accounts, assignments, posting defaults, preferences, payment terms | `ledger.AccountServices`, `ledger.SetupServices` | GL posting or finance administration in the organization. A term that another organization uses is changed by the administration of all of them (`account/PaymentTerms.js`) |
| `TimePeriod/` | Periods, closing, balances | `ledger.CloseServices`, `party.TimeServices`, the recalculations | `FISCAL_CLOSE`, to reopen `FISCAL_REOPEN`; a new period needs GL posting (`ledger/FiscalPeriods.js`) |
| `Budget/` | Budgets | `other.BudgetServices` | `BUDGET_EDIT` in the organization on a draft, `BUDGET_APPROVE` to approve it, and a revision that raises its approved total, not by an author (`other/Budgets.js`) |
| `Gateway/` | Names of payment and shipping gateways | `org.moqui.admin.ConfigurationServices.store#Connection` | `ADMIN_CONNECTION_MANAGE`, which no Marble group holds, so Full reads them. Credentials are edited in System, not here |

**Masked or left out.** A bank account or card number, and the number of a financial account, shows its last characters only, on prints too. The list of financial accounts neither finds nor sorts by the number. The whole number is in a dialog of its own ("Show number": `PaymentMethodNumber`, `FinancialAccountNumber`), for the owner's own user and a holder of `PAYMENT_NUMBER_VIEW`, after a sign-in of the last five minutes; the framework's `SecretAccessLog` has who asked; a new number on a stored card needs `CARD_NUMBER_EDIT`. Payroll documents are absent without `PAYROLL_VIEW`, and the Account Ledger shows an account's payroll entries as one line, so its balance is still right. A bank file that pays payroll is listed for other approvers without its entries and totals.

**Files and prints.** Uploads: invoice files, payment files, bank statements. Prints are PDFs of `PrintInvoice`, `ReceivableStatement`, `PaymentCheck`, `PaymentDetail` and `FinancialAccountStatement`, rendered as the user by the framework's `/fop` route. A check carries the signature images only for a user with treasury authority in the paying organization (`account/PaymentWorkflow.js`).

**In a review.** The report screens under `Accounting/Reports` run Mantle's report services, and five screens can mail their result through `emailScreenAsync` ([Attack-Surface-Mail.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Mail.md)). A new transition that writes an invoice or a payment should name its parameters and call a service of the table, not the entity.

## Orders, returns, shipments, catalog and stores

Order opens for Sell and Buy, Return for Sell, Buy and Money, Shipment for Stock, Catalog for Setup, ProductStore for Sell. Full has all.

| Screens | What they write | Mantle services | Rule for a person's call |
| --- | --- | --- | --- |
| `Order/OrderDetail`, `OrderItems`, `QuickItems` | Header, parts, lines, codes, status, files, notes | `order.OrderServices`, `SalesOrderServices`, `PurchaseServices`, `PromotionServices` | An order of the user's organizations, and `SALES_ORDER_EDIT` where it sells or `PURCHASE_ORDER_EDIT` where it buys (`order/OrderNotes.js`) |
| The same, once approved | Lines, parties and terms | The same | Refused where the organization has orders approved (`ORDER_APPROVED`); it changes by a revision or an order change (`order/ApprovedOrders.js`, `order.OrderChangeServices`) |
| `Order/OrderDetail` on a purchase order that waits | Its approval or refusal | `order.PurchaseServices.decide#PurchaseApproval` | `PURCHASE_APPROVE` (Buy and Full) and the step of the approval policy: its approver or group, not who entered, placed or changed the order unless the policy allows it, at the current revision (`order/PurchaseApprovals.js`). With the buying policy's approval gate off, `PURCHASE_ORDER_APPROVE` or `ORDER_APPROVE` approves it too |
| Quotes | Lines, approval, sending, revision | `order.SalesQuoteServices`, `SalesQuoteIssueServices`, `SalesApprovalServices` | Sales edit, and the approval rules for a discount or an entered price (`order/SalesApprovals.js`). The calculated price is always the server's |
| `Order/FindOrder` | Status of selected orders, holds, new orders | `OrderServices.apply#OrderBatch` | Each order by itself: its organization, its revision, the permission of its direction (`order/OrderBatch.js`) |
| `Order/ApprovalRules` | Approval rules and sales settings | `SalesApprovalServices` | `SALES_CONFIGURE`: Full |
| Order payments | Payment method, authorization | `add#OrderPartPayment`, `authorize#SinglePayment` | Payment edit or the order's edit permission, with a payment method of the payer |
| Invoice of an order part | An invoice | `create#EntireOrderPartInvoice` | `RECEIVABLE_EDIT` or `PAYABLE_EDIT`, so Money's and Full's |
| `Return/` | Returns, items, authorization, receipt, settlement | `order.ReturnServices`, `ReturnPolicyServices` | `RETURN_AUTHORIZE` for a customer return, `SUPPLIER_RETURN_AUTHORIZE` for a supplier's, `RETURN_CREDIT_APPROVE` for the credit; at most the price billed (`order/ReturnHeaders.js`, `ReturnPolicies.js`, `ReturnSettlement.js`) |
| `Shipment/ShipmentDetail`, `ShipmentItems`, `ShipmentPackages` | Shipment, items, packages, tracking, files | `shipment.ShipmentServices`, `CarrierServices` | A shipment of the user's facilities, also one for a sister company, or for a drop shipment of their order. `SHIPMENT_PACK` packs, `SHIPMENT_SHIP` ships, `STOCK_RECEIVE` receives; items stay once shipped (`shipment/ShipmentRecords.js`). A receipt is corrected in the books of the user's organizations and, of a sister company's stock, by who received it, in what they counted alone; a row that is not the user's to change has no Update or Unpack, and the quantity on hand only of stock they find (`product/StockScope.js`) |
| `Shipping/PackShipment`, `Shipment/ShipmentPackages` | Labels bought, refunded, printed | `shipment.WarehouseTaskServices.request#PackageLabels`, `refund#PackageLabels` | `SHIPMENT_SHIP`; the amounts and the gateway are the server's |
| Cancel Shipment | A shipment not delivered, its stock back as it was | `ShipmentServices.cancel#Shipment` | A warehouse permission, `SHIPMENT_PACK` or `SHIPMENT_SHIP` once packed, `SHIPMENT_UNSHIP` once shipped. Refused while a bill or a credit holds what it received (`DELIVERY_FINAL`): that is cancelled first |
| Un-Ship | A shipped shipment taken back | `WarehouseTaskServices.unship#Shipment` | `SHIPMENT_UNSHIP` (Full), a reason, no delivery and no billed receipt |
| `Shipping/Picklist` | Picklists, equipment, status, picks | `work.ShipmentWorkServices`, `WarehouseTaskServices` | `SHIPMENT_LOAD_EDIT` or `SHIPMENT_PICK` in the facility's organization (`work/ShipmentLoads.js`) |
| `Catalog/Product`, `Category`, `Feature`, `FeatureGroup` | Products, categories, features, variants, content, identifiers | `product.CatalogRecordServices`, `ProductServices` | `PRODUCT_CATALOG_EDIT` over the owner of the record; a shared category with `PRODUCT_CATALOG_ADMIN`; a shared product by a system administrator (`product/CatalogPolicy.js`, `Content.js`) |
| Prices | Product and supplier prices | `product.PriceServices` | `PRICE_EDIT` or `SUPPLIER_PRICE_EDIT` in the price's organization |
| `ProductStore/` | Store, checkout, settings, emails, staff, promotions, codes | `product.StoreAdminServices`, `StorePromotionServices`, `StoreMerchandisingServices` | `COMMERCE_STORE_EDIT`, `COMMERCE_PROMOTION_EDIT` or `COMMERCE_MERCHANDISE` in the store's organization; a user who is a store's staff has those stores only (`product/StoreAdmin.js`) |

**Two parties, one permission.** An order's direction decides the permission. Sell cannot change a purchase order and Buy cannot change a sales order, though both open the same screens.

**Holds, parts and payments.** A hold takes no approval away and is no way round one: an order or a part that was approved before its hold counts as approved (`order/OrderFacts.js` `standingStatus`). The parts of an order can be approved one by one, and an order with an approved part goes by the rule for approved orders. When an order is placed, approved or released, none of its payments is sent to a gateway that would bring them above the order's total. A payment that was sent and has no answer yet keeps its amount and method, and is not cancelled or sent again (`account/GatewaySends.js`). Where the gateway cannot tell, a person who may edit the payment enters its outcome, with a reason that stays in the payment's history (`account.PaymentServices.record#PaymentGatewayOutcome`); Marble has no page for that.

**Mail.** Order and shipment pages send the store's messages (`order.OrderInfoServices.send#OrderStoreEmail`, `ShipmentServices.send#ShipmentStoreEmail`). They go only to an address of the customer, of the customer's contacts or of the checkout (`order/OrderConfirmations.js`, `RECIPIENT_UNCHECKED`). A stored mail is opened or sent again only from its own order or shipment.

**Files and prints.** Uploads: order, shipment, product and category files. A product's text or image is opened only below the record's own content folder. Prints: `PrintOrder`, the pick, pack, package and insert sheets, box types. A label is served from the address the carrier's gateway gave, after Mantle checks the address (`GatewayConnectionServices.check#LabelUrl`).

**Left out.** Supplier prices are for `SUPPLIER_PRICE_VIEW`. Product cost and margin columns are for `PRODUCT_COST_VIEW`, and so is what an asset cost on a shipment's receipt and asset forms. A list is not sorted or searched by them without it (`template/basic/AreaAccess.js`).

**In a review.** Two screens keep associations that have no Mantle service of their own: `Catalog/Product/EditAssocs.xml` and the non-staff rows of `ProductStore/FindProductStoreParty.xml`. Both ask the catalog's or the store's edit scope first (`template/product/CatalogAuthority.js`). Keep that call first.

## People, customers, suppliers, projects, tasks, requests, wiki, surveys

Party opens for Setup, Customer for Sell, Supplier for Buy, the others for Work. Full has all.

### Parties

| Screens | What they write | Mantle services | Rule for a person's call |
| --- | --- | --- | --- |
| `Party/EditParty`, `Customer/EditCustomer`, `Supplier/EditSupplier` | Names, kind, description | `party.PartyServices.update#PartyDetail`, the two conversions | The right to change the party: the permission of one of its roles where the user's organization owns it, `CONTACT_ADMIN` for a shared one. Sell and Buy also correct the name, details and contact information of a shared customer or supplier that has no account and no other role. Ownership, visibility and merge fields are refused (`party/PartyDetails.js`, `PartyNotes.js`) |
| The same | Hiding a party, its owner organization | `set#PartyVisibility` | A contact administrator in the organization; an internal organization or a party with an account by a system administrator |
| New party, employee or customer | A party and its first records | `create#Person`, `create#Organization`, `create#PersonCustomer`, `create#PersonEmployee`, `sales.AccountServices`, `party.SupplierServices` | Each role by its own rule: `PEOPLE_HR_EDIT` for an employee, `SALES_ACCOUNT_EDIT` for an account, `SUPPLIER_PROFILE_EDIT` for a supplier |
| Roles, classifications, settings | Dated rows of the party | `ensure#`, `remove#PartyRole`, `store#`, `remove#PartySetting` | The permission of the role's kind. An internal organization's settings are its settings manager's. A print template's location is set by a system administrator |
| `PartyRelated` | Relationships | `create#`, `update#PartyRelationship` | Employment and membership of an internal organization are made by the identity services alone; a reporting line needs `PEOPLE_HR_EDIT`; others need both parties in the user's sight (`party/Relationships.js`) |
| Contact information | Addresses, phones, emails | `party.ContactServices` | The right to change the party, and a contact that party has or had (`party/PartyContacts.js`) |
| `PaymentMethod/` | Bank accounts, cards | `account.PaymentMethodServices` | A bank account with `PAYMENT_EDIT` and `BANK_RECONCILE`, a card with a sales or finance permission (`account/PaymentMethodAccess.js`). An internal organization's method opens only for a user of it |
| User account | A sign-in, its groups, disable, reset | `create#PartyUserAccount`, `org.moqui.impl.UserServices`, `org.moqui.admin.AccessServices` | `ADMIN_IDENTITY_MANAGE` for the account, its end date and a password change asked for, one's own too; the access permissions for a group. For a person who works for another organization too, `ADMIN_IDENTITY_GLOBAL`. A new account has no password; a mailed reset gives the first (`party/Identity.js`) |
| Find Duplicates | Merges two parties | `party.DuplicateServices.merge#Parties` | A contact administrator, or a sales manager for two accounts of their organization; never the user's own party. Where one has a sign-in, `ADMIN_IDENTITY_MANAGE` too, and it gains nothing the user does not hold (`party/PartyMerge.js`) |
| `PartyAgreements/` | Agreements, terms, prices | `party.SalesAgreementServices` for a customer's, `store#PurchaseAgreement` and `store#AgreementItem` for a supplier's | `SALES_AGREEMENT_EDIT`; a purchase agreement `PURCHASE_ORDER_EDIT`, as a draft whose changes are approved again; another type `CONTACT_ADMIN`, for an organization the user works for (`template/party/SalesAgreement.js`) |
| `FinancialInfo`, credit | Credit policy, holds | `account.CreditServices` | `ACCOUNTING_ADMIN` or `CREDIT_HOLD_RELEASE` in the organization (`account/Credit.js`) |

**Masked or left out.** An employee's birth date, home and mobile phone, home address and private email are shown only to the person, to HR, and to a user who may open Party (`template/party/PartyPrivacy.js`). Identifications are shown to the finance editors of a customer or supplier, with the last four characters; tax identification numbers are never shown (`template/party/PartyIdentifications.js`). A party's payment signatures and employment papers have readers of their own (`party/PartyContentReaders.js`). A person who is only an applicant, and a confidential HR case, are hidden from users who do not work with them.

**Mail and messages.** Party › Emails lists the party's mail and leaves out a mailbox the user does not reach (`org.moqui.mail.EmailClientServices.get#EmailMessageAccess`). A mail's HTML is sent sandboxed. Party › Messages shares My Account's message screens, which open a message only to who takes part in it (`party/MessageAccess.js`).

### Projects, tasks and time

`Project/`, `Task/` and `HumanRes/` write through `work.ProjectServices`, `TaskServices`, `WorkEffortServices`, `TimeServices`, `ProjectBillingServices`, `GitServices` and `humanres.RateServices`. The rules are in `work/WorkAccess.js`.

- A project is changed by its managers, a holder of `PROJECT_MANAGE` in its organization or an administrator of Projects. Its milestones and plan are its team's.
- A task is changed by who may update it under its project's policy. A restricted task shows only to its people and the project's managers.
- A task moves only into a project the user works on or manages.
- `PROJECT_VIEW_ALL`, which Work holds, shows projects of the user's own organizations.
- A person joins a project only when the user reaches them and they do not work for an unrelated internal organization (`work/ProjectPeople.js`).
- A git repository is linked to a project by one who manages both (`GitServices.add#ProjectRepository`).
- A work item is not completed while a sub-item or an item that blocks it is open, nor cancelled while a sub-item is (`work/WorkClosing.js`). The refusal, the history and the notices name another item only to a user who may open it; staff are told the number of the others.
- Whether a user may open an item is asked under the first screen of `mantle.record.RecordLinkScreen` whose grant they hold. Marble's rows there are the task screens and the whole app, whose grants filter by organization. My Account is not one, since its grant filters nothing.
- Time is entered on work the user sees. Client and worker rates need the money permission, an employee's pay rate `PAYROLL_EDIT` at the person's employer and never one's own (`humanres/RateAccess.js`).
- A project invoice needs the right to manage the project and to bill it.
- Expense claims list the user's own, their reports' and those waiting for their decision. The claimant never decides their own (`humanres/Expense.js`).

### Requests

`Request/` writes through `request.RequestServices`. `Request.xml` first finds the request as one Mantle shows the user, so a confidential case or a restricted queue is not opened, and a record named by a tab is that request's. The items and the parties of a request are written by the screen behind that check. The lines and the parties of an organization's purchase request go by Purchasing's rule instead: its requester or a buyer, until it is approved (`request/PurchaseRequests.js`). Files need sight of the request, and an account from outside changes only the files it added, where staff change any (`request/RequestContent.js`). Making a project or a work item asks the project's rule, and making a purchase order asks `PURCHASE_ORDER_EDIT`.

### Wiki

`Wiki/` calls the framework's `org.moqui.resource.WikiServices`. Every read, change, file and version asks `get#WikiPageAccess`, which goes by the wiki space's own permissions and not by Marble's organizations. Changing a page's categories, a space or a blog asks the same service first. Pages show stored markup and can hold uploaded files.

### Surveys

`Survey/` makes and changes database forms of the purpose `DbfpSurvey`, their fields and options, and lists the responses. A form of another purpose is refused. What a field shows is literal text; an expression in a field needs `DATABASE_ADMIN` ([Scripts, templates and parsers](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Scripts.md)).

**In a review.** Look at any new look-up that lists people, work or facilities. Existing ones keep to what Mantle shows (`template/party/RecordScope.js`, `WorkAccess.js` `seenWork`), and a drop-down that skips it would name records their pages refuse.

## Assets, facilities, manufacturing, the handheld

Opened by Stock (Asset, Facility, the handheld), Make (Manufacturing) and Full.

| Screens | What they write | Mantle services | Rule for a person's call |
| --- | --- | --- | --- |
| `Asset/Asset/FindSummary`, `MoveAsset`, `SelectAsset` | Receipts, moves, adjustments | `shipment.WarehouseTaskServices` `receive#AdHocStock`, `move#Stock`, `move#ProductStock`, `preview#StockAdjustment`, `adjust#Stock` | `STOCK_RECEIVE`, `STOCK_MOVE`, `STOCK_ADJUST` in a facility of the user's organizations, with an operation key that makes a retry answer the first result (`shipment/StockPosting.js`) |
| `AssetDetail` | Status, scrap, lot and equipment data | `change#StockStatus`, `scrap#Asset`, `product.AssetRecordServices`, `MaintenanceResourceServices`, `EquipmentServices` | `STOCK_ADJUST` with a reason, for equipment and its maintenance `MAINTENANCE_RESOURCE_EDIT`; stock held by quality is released by its inspection only |
| `AssetDetail`, `FindAsset`: cost, owner, depreciation | Posted stock value | `product.AssetServices.update#AssetAcquireCost`, `update#ProductAcquireCost`, `update#Asset` | `ACCOUNTING_POSTED_EDIT` (Full), on the asset's page with `PRODUCT_COST_VIEW`; a new owner is one of the user's organizations (`product/StockScope.js`) |
| `Container/`, `EditLots`, `AssetPool/` | Containers, lots, pools | `AssetRecordServices`, `WarehouseTaskServices.correct#LotMetadata`, `AssetPoolServices` | `STOCK_MOVE`, `STOCK_RECEIVE`, `STOCK_POLICY_MANAGE`; a later expiry needs `LOT_EXPIRY_EXTEND` |
| `PhysicalInventory/` | Counts: those due, start, enter, submit, review, resolve and recount lines, post, cancel, date | `InventoryCountServices`, `AssetServices.update#PhysicalInventoryDate` | `STOCK_COUNT`, to review, resolve and recount `STOCK_COUNT_REVIEW`, to post `STOCK_ADJUST`, in the facility's organization. A blind count's lines come without what the records say (`get#Count`), on the page and in its scan (`marble.CountServices.find#CountScan`). The date of a count that changed stock needs `ACCOUNTING_POSTED_EDIT` |
| `Facility/` | Facilities, locations, product policy, box types, carrier methods | `facility.FacilityServices`, `shipment.PackagingServices`, `carrier.CarrierSetupServices` | `FACILITY_EDIT` or `SHIPPING_CARRIER_EDIT`, with a facility of the user's organizations (`facility/FacilitySetup.js`) |
| `Manufacturing/Bom` | Bills of materials, release | `product.BomServices` | `METHOD_EDIT` to draft, `METHOD_APPROVE` to release, not by the draft's author (`product/Boms.js`) |
| `Manufacturing/Run` | Production orders: make, plan, issue, output, cost | `work.ProductionServices` | The `PRODUCTION_…` permission of the step, `STOCK_ISSUE` and `STOCK_RECEIVE` for material, in the run's organization or facility |
| The same, older runs | Runs with no released method | `work.ManufacturingServices.create#ProductionRun`, `ProductionServices.update#LegacyRun`, `AssetServices.issue#AssetToWorkEffort`, `receive#Asset` | `PRODUCTION_PLAN`, `STOCK_ISSUE`, `STOCK_RECEIVE`; the work, stock and facility of the user's organizations. A cost typed by hand needs financial read (`COST_NOT_PERMITTED`) |

**Scope.** A facility is the user's when its owner, or the nearest facility above it with an owner, is one of their organizations. An outside company's facility can be chosen too, for stock kept there; the stock shown in it is what the user's organizations own.

**The handheld.** `Warehouse.xml` has its own always-actions with the same organization setup. Its Asset and Shipping pages receive and move stock through the services of the table, and look up a scanned id with `FacilityServices.get#ScannedIdGeneral`. The facility worked in is a user preference, which selects and grants nothing.

**Left out, uploads and prints.** What an asset cost, and an equipment's depreciation and salvage value, show with `PRODUCT_COST_VIEW` on every page, export and search; a production order's costs with financial read. Stock is received without it: the receipt takes the order's cost, or the newest stock's. Files are uploaded on a maintenance; a run prints its pick document.

**In a review.** A move or a receipt should go through `WarehouseTaskServices`, which locks the stock, checks the location and keeps the operation key. The older `AssetServices` are for runs and corrections.

## My Account

`/qapps/my` serves every member of a Marble group and `MY_ACCOUNT_USERS`. Its grant carries no row filter, because its pages are about the user's own records. Each page takes the party from the signed-in user, not from the request, and says so in its pre-actions or always-actions.

| Screens (`screen/MyAccount/`) | What they write | Rule |
| --- | --- | --- |
| `User/Account` | Own name and email, password, second factors, sessions | `party.PartyServices.update#Account`, `org.moqui.impl.UserServices`, `org.moqui.admin.IdentityServices.revoke#Sessions`, for the user's own account. A password change offers, ticked, to end the login keys, app passwords, connected AI clients and mesh radios too |
| `User/GitAccess` | Own access tokens and SSH keys | `UserServices`; a token's text is shown once |
| `User/ContactInfo` | Own addresses, phones, emails | A contact of the user's own party |
| `User/Messages` | Messages, replies, status | Who takes part in the message (`party/MessageAccess.js`) |
| `User/Notifications` | Read marks, topics, answers to an approval asked by notification | The user's own notifications |
| `User/Calendar` | Events, attendees, rooms, notes | An event the user is on; changed, and its people too, by its organizer or an editor of its calendar (`work.EventServices.check#EventAccess`, `work/WorkAccess.js`), while one on it answers for themselves and may leave; on a project's event only who may change the project's work does either; a new time is refused when a room or equipment of the event is taken then (`check#ResourceBookings`) |
| `User/Task`, `User/TimeEntries` | Tasks, time, timers | A task the user is on and Mantle shows them; their own time |
| `User/Request` | Requests, comments, files | A request the user is a party to; of its files, a change of the user's own |
| `User/ScheduledFinds` | Mailed finds | The user's own |
| `Expense/` | Own expense claims and receipts | The claimant's own claim, while it is a draft or returned; a submitted one follows the approval |

Look-ups of people, facilities and tasks keep to the user's organizations. Uploads are request files and receipts; a receipt is read by whoever may read its claim (`humanres/Expense.js`).

**In a review.** A new page here has no filter behind it. It must take the party from the session, or check the record in its always-actions.

## Reports and dashboards

`Reports.xml` mounts the framework's report screens for Full, Sell and Stock, with their REST paths under `/rest/s1/moqui/reports`. A business dataset is read only when an instance administrator has admitted it, the group is granted it, and the group reads its document. Mantle then adds the organization filter to every query (`party.PartyServices.get#OrganizationRowFilter`). Members explore, build dashboards, schedule a report for themselves and share a definition with a group they are in. They do not deliver to a group, set alerts or import.

The Report Builder (`SimpleReport/`) lists the rows of a data document. A document is shown only to a group it is given to. A business dataset's document is refused there, and so is one with entities that no filter keeps to the user's organizations (`template/report/ReportAccess.js`). The builder's own list and edit pages (`FindReport.xml`, `EditReport.xml` and its `FieldList.xml`) show a definition by the same group and dataset checks; only a user of Tools opens a business dataset's document there. Who changes a definition is the framework's rule ([Attack-Surface-Tools.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Tools.md)). The viewers export CSV and XLSX of what they list, and a document's JSON under the same check.

## What Marble leaves to others

| Topic | Where it is held |
| --- | --- |
| Mantle's REST root, `/rest/s1/mantle` | `ADMIN` only, except `/mantle/my` for a user's own records and `/mantle/gitRepositories`, a repository's issues by its rights ([Attack-Surface-Apps-BOSS.md](https://github.com/moqui/mr-boss/blob/master/docs/security/Attack-Surface-Apps-BOSS.md)). No Marble group has a grant on it. The services behind it ask the same rules as here |
| The permission and the organization of a write | The Mantle service. A Marble screen hides a button its user may not use, but the refusal is the service's |
| Direct writes | Where a screen writes a record itself, it does so behind the check of the parent it is under: request items and parties, a store's parties who are not staff, a message's status, an event's room, a survey's form and options, the rows of a wiki space or blog |
| Request size, upload limits, CSRF, headers, sign-in, lockout | The framework ([Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md)) |
| Rendering and escaping | The framework's templates. Marble's pages show stored names, notes, wiki pages and mail |
| Requests to carriers and payment providers | Mantle's gateway services with the connections an administrator set. A Marble screen cannot name an address |
| Outbound mail | The framework's mail services and templates ([Attack-Surface-Mail.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Mail.md)) |

With mr-boss installed too, eleven Marble record pages show BOSS's Conversation and files box. Only a user whose own grants open Commons sees it, and it has BOSS's rules. There a note can take files and reactions, from who may read the note.

## For an operator

- Give the menu groups, and Full to few people. Full holds the tools that change posted books.
- An organization's isolation depends on people's relationships to organizations. Review memberships in Admin before adding a second organization.
- The groups and their filters are `seed-initial` data. A database made with an earlier version gets new filters only when Mantle's and Marble's files are loaded again ([Upgrading a database](../Upgrading.md)). A record that should have an organization and has none is found by nobody held to organizations: look for these at the upgrade.
- The demo users (`marble.full`, `marble.sell` and the others in `data/ZmeMarbleErpUsersDemoData.xml`) come with demo data only. Do not load it in production.
- A group made by hand needs the filter sets of the shipped ones on each of its grants. Copy a shipped group's rows.

## Tests

In mr-marble `test/`: `MarbleAccess.spec.js` (groups, bundles and what each opens), `RecordScreenScope.spec.js`, `RecordContent.spec.js` and `RecordCodes.spec.js` (records of another organization), `MoneyRecords.spec.js`, `SellRecords.spec.js`, `StockRecords.spec.js` and `LedgerRecords.spec.js` (writes by area), `PaymentMethodFiles.spec.js`, `EditPartySecurity.spec.js`, `RequestVisibility.spec.js`, `MyAccountRecords.spec.js`, `ReportScope.spec.js`, `ReportExport.spec.js`, `PrintTemplate.spec.js`, `ProductContentLocation.spec.js`, `SisterShipment.spec.js`, `RequestCaseNotes.spec.js` and `AccountNumbers.spec.js`. The filters have theirs in mr-mantle `test/`: `OrganizationRules.spec.js` (every entity has a rule, or a reason for none) and `FilteredGrantWrites.spec.js`, with a spec for each area.

## Open questions

These are gaps in this pass.

- Accounting's report screens were read at their entry services; each Mantle report service's own scope was not read line by line.
- The framework's rules behind the wiki, mail, notification and report services are taken from the framework's files of this map.
- The terminal shows the same screens under the same grants. Its rendering of each Marble page was not read.
