# MR Upgrade phase 1, batch `context`: the record context and peek

[MR-Upgrade.md](MR-Upgrade.md) §5.2 "Context" and §5.3 "Peek", on branch `mru/context`. Marble had no `context` line;
it now has 96.

## What was built

**Context.** Each record screen under `screen/SimpleScreens/` and `screen/MyAccount/` declares the record it shows,
`<context record-entity record-id title/>` (docs/ui/Qvt-Client.md, Screen context), as the first widget, after the
actions that load the record. The title is a kind and id, with the record's name where the screen loads it, and the
other party on an order, invoice and payment (`otherPartyDetail`, one PartyDetail find in EditInvoice and EditPayment,
from `firstPartInfo` in OrderDetail): `Order 100000: Portal demo shelving restock · ZiddlemanInc: Ziddleman & Sons
Suppliers Inc.`. No record in Marble has a composite key, so every `record-id` is one id.

Where it goes, from how the client loads a page: each level of the path is its own render, the levels above the page
are rendered again on each navigation (they are not cached), and the root keeps the latest mounted context. So:

- A parent screen that loads the record carries the line in a section on the record (`RecordContext`), and every tab of
  the record has it: `Catalog/Product`, `Party`, `Customer`, `Supplier`, `Facility`, `Task`, `ProductStore`,
  `Asset/Asset`, and without a condition (their id is required) `Party/PaymentMethod` and `Accounting/OrgSettings`.
- A screen whose parent loads nothing carries its own line, each tab of the record one (the Invoice, Budget, Project,
  Request, Return, Shipment, Run, Picklist and Survey tabs, Order's three tabs). Its subscreens (OrderDetail's and
  ShipmentDetail's dialogs, PackShipment's steps, EditParty's) have it from it.
- A sub-record opened inside another (EditAssetMaintenance, EditAgreement, EditPromotion, EditPromoCode) has its own,
  which mounts after the parent's and wins.
- The peek targets whose parent holds the line (EditProduct, EditParty, EditCustomer, EditSupplier, TaskSummary) have it
  too: a peek renders the screen alone, and another component may mount them without the parent (D14).

The 96 screens: Accounting (Budget: EditBudget, EditBudgetItems, BudgetAccountsEntry, BudgetReport; FinancialAccount:
EditFinancialAccount, FinancialAccountTrans, FinancialAccountStatement; EditGlAccount; Invoice: EditInvoice,
EditInvoiceItems, EditInvoiceItemDetails, EditInvoiceItemOrders, EditInvoiceItemShipments; OrgSettings; EditPayment;
EditTimePeriod, ViewPeriodGlAccounts; EditTransaction), Asset (Asset, EditAssetMaintenance, EditAssetPool,
EditContainer, EditPhysicalInventory), Catalog (EditCategory, EditProducts, Category/Content, EditFeature,
EditFeatureGroup, Product, EditProduct), Customer, EditCustomer, Supplier, EditSupplier, Party, EditParty, EditAgreement,
PaymentMethod, Vendor (EditVendor, EditUsers), Facility, Gateway (EditPaymentGateway, EditShippingGateway),
ProductStore, EditPromotion, EditPromoCode, Run (EditRun, RunConsumed, RunProduced, RunProducts), Order (OrderDetail,
OrderItems, QuickItems), Project (EditProject, ProjectSummary, EditMilestones, EditUsers, EditWikiPages,
EditRepositories, ProjectTimeEntries, ProjectProgressReport, MilestoneSummary), Task, TaskSummary, Request (EditRequest,
EditRequestItems, EditTasks, EditUsers, EditWikiPages), Return (EditReturn, EditReturnItems, AddOrderItems), Shipment
(ShipmentDetail, ShipmentItems, ShipmentPackages), PackShipment, Picklist (PicklistDetail, AddOrder, AddShipment),
EditReport, Survey (EditSurvey, Fields, Responses, ResponseStats, ResponseDetails), Wiki (EditWikiSpace, EditWikiBlog,
wiki), My Account (EditExpenseInvoice, EditExpenseInvoiceItems, EventDetail, EditMessage, MessageThread, EditRequest,
EditScheduledFind, TaskDetail).

Left out, as not a record screen of their own: the print documents (PrintOrder, PrintInvoice, PaymentCheck,
PaymentDetail, which takes a list of payments, ShipmentPick/Pack/ByPackage/Insert, RunPickDocument, ShipmentLoadPick*),
action dialogs (MoveAsset, MoveContainer, MoveEntry, CreatePayment, Consume/Produce, the comment screens,
EditTimeEntry), GitCommit, the wiki's view and compare screens, ViewReport, and My Account's Account (the user's own
settings).

**Peek.** OrderDetail, EditInvoice, EditPayment, ShipmentDetail, EditProduct, EditParty (and through its sections
EditCustomer and EditSupplier), EditReturn and TaskSummary take `peek`, set `compact = peek === 'true'`, and put
`!compact` on their side-box sections; a side box with no section of its own is wrapped in one. Kept: the header, the
status actions and the lines. Hidden in a peek:

| Screen | Hidden |
| --- | --- |
| OrderDetail | Promo Codes, Status History, Order Notes, Attachments, Email Messages, System Messages, Child Orders |
| EditInvoice | Content, Email Messages, Status History, Promised Order Payments, Applicable Payments, Applicable Unpaid Invoices, GL Transactions |
| EditPayment | Status History, Refund Payments, Applicable Unpaid Invoices, Applicable Payments, GL Transactions, Content, Gateway Responses |
| ShipmentDetail | Status History, Payments, Content, Email Messages |
| EditProduct | Other Identification, Dimensions, UOM Dimensions, Facility Locations, Meters, Scheduled Maintenance |
| EditParty, EditCustomer, EditSupplier | Settings, Security Groups, Sales account contacts, Notes, Payment Methods, Financial Accounts, Content |
| EditReturn | Status History |
| TaskSummary | Status History, Related, Requests, Wiki Pages, Commits, Branches and Tags, Content |

A peek never hides a warning: the danger boxes stay, OrderDetail's Customer Notes and ShipmentDetail's Customer and
Order Notes, so a shipper who peeks a shipment still sees a "hold" or "do not ship" before Pack or Ship (no other peek
screen has one). TaskSummary keeps its Comments in a peek, as BOSS's peek keeps Chatter.

EditProject is a form with no side box and renders as it is; ProjectSummary was not changed. The lists' `peek-url` is
the next wave's.

## Decisions

- EditInvoice and EditPayment hide Applicable Payments, Applicable Unpaid Invoices and Promised Order Payments in a peek:
  applying a payment is work for the full screen, one click away by Open full.
- Category/Content.xml and Party/PaymentMethod.xml were placeholders a server-static qvt render could serve; with their
  context line they render on the server like the other record screens.
- The titles are English literals (`Order ${orderId}`, `Project ...`), as BOSS's are; they go through l10n in the l10n
  pass.
- The title's other party on an invoice and a payment is one PartyDetail find in the actions (`otherPartyDetail`). The
  From and To fields look their party up in the form's own render, after the context line, so there is nothing to reuse.

## Limits

- `peek` is a declared parameter, as in BOSS's WorkItemDetail, so a URL built for the screen carries it: a submit
  inside a peek that redirects the window would open a compact page. The framework is to drop `peek` from the carried
  parameters, as it does `peekId`; the screens keep their declaration.

- The terminal draws nothing of a `context` (ScreenTui.js lists it with the elements it does not draw), so `moqui tui
  --snapshot /apps/marble/Order/OrderDetail?orderId=100000 --size 132x43` looks the same as before; with `&peek=true`
  the right-hand boxes are gone and the part and its lines move up.
- In a peek the record screens keep their two columns (`row-col lg="6"`), so from 1440 px the header takes half of the
  pane. `row-col` takes no expression; a narrower layout comes with the record pass (§5.4).
- A tab whose screen does not load its record has a title of kind and id only (`Project ACME`, `Invoice 100000`).

## Tests

- `test/RecordPeek.spec.js` (new, regression): one qvt render of OrderDetail with `peek=true`, checking the header, the
  line, the customer's note (a danger box, kept), the context line and its title, and that no side box or order note is
  there. Checked to fail with `peek=false`.
- `./moq test mr-marble --release --nobuild`: 61 features, 61 passed (RecordScreenScope, ScreenDocuments,
  MyAccountRecords, EditPartySecurity among them). The component's feature time is over its 5 s budget on this loaded
  machine both with and without this branch (6.4 s and 11.0 s in back-to-back runs); RecordPeek adds 0.3 to 0.45 s.
- `./moq test-client mr-marble --serve --release --nobuild`: BrowserSmoke 3 passed (it opens OrderDetail, EditInvoice
  and EditPayment in Chromium).
- Not committed: each of the 96 screens rendered once in qvt on the test data, the context line and its title read
  back (no expression error; the Financial Account, Run and Picklist screens had no record in the data), and the peek
  targets rendered with and without `peek=true`, the boxes counted.
- `moqui lint --screens`: no new finding against the baseline; only line numbers and site counts moved.
