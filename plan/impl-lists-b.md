# MR Upgrade phase 2, batch `lists-b`: the money, stock and work finds

[MR-Upgrade.md](MR-Upgrade.md) §5.3 on the find screens of Accounting, Shipment, Shipping, Asset, Facility,
Manufacturing, Project, Task, HumanRes and Wiki (branch `mru/lists-b`), by the pattern of
[impl-lists-a.md](impl-lists-a.md) and its shared parts (`template/basic/ListFind.js`, `ListSelection.js`).

## What was built

| Find | Columns (first ones) | Queues | Quick filter | Selection | Peek |
| --- | --- | --- | --- | --- | --- |
| Invoice | Invoice, Side (AR/AP), Status, Customer / Supplier, Total, Date, Paid, Unpaid, Due | Draft, Unpaid, Overdue, Credits; Bills incoming, Awaiting approval, Held, Due | id, their invoice and order, external id, parties | Finalize, Send for Approval, Approve, Cancel (reason) | EditInvoice |
| Payment | Payment, Dir, Status, Customer / Supplier, Amount, Date, Unapplied | To validate, Unapplied, Refunds | id, ref, parties | Validate, Cancel (reason) | EditPayment |
| Shipment | Shipment, Dir, Status, Customer / Supplier, Est. Ship, Est. Arrival | To pick, To pack, To ship, Overdue, Incoming due | id, order, their order, tracking, parties | Ship, Deliver, Receive All, Cancel | ShipmentDetail |
| Task | ID, Name, Status, Assigned (one line), Due, Pri | Assigned to me, Unassigned, Due this week, Overdue | the search field, as before | unchanged (Assign, Un-Assign, Update) | TaskSummary |
| Transaction | TX, Date, Type, Posted, Other Party, Total | Not posted | id, description, invoice, payment, shipment, party | Post (confirmed) | |
| Transaction Entry | TX, Entry, Date, GL Account, Debit, Credit | Not posted, Not reconciled | | | |
| Financial Account | Account, Status, Owner, Balance | Active, Negative, Frozen | id, name, code, owner | Freeze, Re-activate | |
| GL Account, Budget, Time Period, Journal | flat columns | Budget: Draft, Approved; Period: Open, Closed; Journal: Not posted | GL account: code, name | | |
| Asset | Asset, Product, Status, Available, On Hand, Facility | Available, Incoming, On hold, Defective or quarantined | id, name, serial, lot, product, owner | Hold, Make Available, Quarantine | |
| Picklist | Picklist, Status, Start, Facility, Shipments | Planned, In progress, On hold | id, name, shipment, parties | | |
| Facility | ID, Name, Type, Owner, Parent | Warehouses, Plants and lines, Retail stores | id, pseudo id, name, owner | | |
| Run | Run, Status, Start, Line, Produce, Consume (one line each) | To start, In progress | id, name | | |
| Project | Project, Name, Status, Due | Active, On hold | id, name | | |
| Physical Inventory, Container, Asset Pool, Asset Summary, Asset Maintenance, Rate Amounts, Wiki Spaces and Blogs | flat columns, column picker, Enter | Physical inventory by status | | | |

Every list: one field a column (stacked columns split; a cell of several linked entries is a one-line summary, the linked
one in the picker), `select-columns`, `row-open-field`, `print-width` on the first columns, a three-column mobile set,
`show-total="sum"` on amounts, one New `button-menu` where there was more than one create (Find Invoice's seven), the
reports and other links in a menu of their own. Queues are the saved finds of `data/ZmeMarbleListPresetsWorkData.xml`
(seed, so a database made before gets them; ADMIN, the full groups and the menu group's), counted through
`ListFind.queueLinks` with each list's `cacheName`, forgotten by its selection action. The conditions the find fields
cannot say are find-dialog checks turned into one condition by each area's module (`template/account/AccountQueues.js`,
`template/shipment/ShipmentQueues.js`, `template/work/WorkQueues.js`) or the screen's script, used by the list and the
counts alike. Held bills and unassigned tasks are `EXISTS` subqueries (constant SQL), not id lists.

## Decisions

- **Invoices go through Mantle's invoice workflow**, not Edit Invoice's `update#Invoice` status form (a direct entity
  write): Finalize is `change#InvoiceState` (receivables, from In Process), Send for Approval `request#PayableApproval`
  (bills, from Incoming), Approve `approve#Payable` (bills, from Incoming or Received), Cancel `change#InvoiceState`
  with the reason (the statuses the status flow cancels from). Each gets the invoice's lastUpdatedStamp as read in the
  transition (a selection carries ids only, so the guard is against a change during the action, not since the render)
  and finalize and approve an operationKey per list render and invoice. Hold is left out: Edit Invoice does not offer
  it yet (§6.10 B).
- **Payments** use Mantle's two-step lifecycle per row: `preview#PaymentState` then `change#PaymentState`, each in its
  own transaction, with an operationKey per render and payment. A payment of a later workflow (a refund, a gateway
  payment) is refused with the review's reason.
- **Shipments**: an action starts only from the statuses and for the kinds Shipment Detail offers it for (Ship an
  incoming one not yet shipped or an outgoing one packed; Deliver outgoing; Receive All incoming). Pack is not offered on
  the list: Shipment Detail offers it only once items are packed, and it reduces unpacked items.
- No selection on Run, Project, Picklist, Budget, Physical Inventory and Asset Maintenance: their record screens change
  status by a direct `update#` of the entity, which phase 3 and 5 move to Mantle; the lists say so in a comment.
- Records are found as the user in each action, so another organization's record posted by hand is "not found".
- Find Invoice's project invoice section, which Project Time Entries included, is now inline in Project Time Entries;
  Find Invoice has the same two dialogs in its New menu (a `button-menu` holds no section).
- No peek on lists whose record screen takes no `peek` (Transaction, Financial Account, Asset, Run, Project and the rest).

## Left

- Find Task's own selection actions (Assign, Update) do not forget the queue counts (up to a minute old).
- The invoice and payment selections' successful paths (posting, the payment review) are Mantle's and tested there;
  here only their refusals and the shipment, financial account and asset actions run.
- No browser check was made; the terminal was checked with `moqui tui --snapshot` at 132x43 and 80x24 on the demo data.

## Tests

- `test/FindWorkQueues.spec.js` (new, regression, 6 features, 0.8 s): each invoice, shipment and task queue finds exactly
  its spec records; an invoice action refuses a bill for Finalize and a finalized invoice by status; as a MarbleErpStock
  user agent of one organization, Find Shipment's queue count and list leave out another organization's shipment, a
  cancel over three reports one cancelled, one refused by status and the other organization's as not found (unchanged),
  and Deliver refuses an incoming shipment; one qvt render of Find Invoice (queues, selection forms, a quick filter);
  the Transaction, Financial Account and Asset selections each act on one record and refuse one by status.
- Run with `FindWorkQueues, ListPresets, ListAccess, FindOrderQueues, AccountFactors, SalesSummaryCharts,
  ProjectSummarySource, WikiPage, RecordPeek, RecordCodes, MarbleAccess, AppRootLinks, ScreenDocuments,
  ScheduledFindEdit`: 33 features passed, 2.8 s of mr-marble's feature time.
- `moqui lint --screens` against the baseline: nothing new in the changed screens; three extension anchors fewer.
