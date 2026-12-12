# MR Upgrade phase 2, batch `lists-b`: the money, stock and work finds

[MR-Upgrade.md](MR-Upgrade.md) §5.3 on the find screens of Accounting, Shipment, Shipping, Asset, Facility,
Manufacturing, Project, Task, HumanRes and Wiki (branch `mru/lists-b`), by the pattern of
[impl-lists-a.md](impl-lists-a.md) and its shared parts (`template/basic/ListFind.js`, `ListSelection.js`).

## What was built

| Find | Columns (first ones) | Queues | Quick filter | Selection | Peek |
| --- | --- | --- | --- | --- | --- |
| Invoice | Invoice, Side (AR/AP), Status, Customer / Supplier, Total, Date, Paid, Unpaid, Due | Draft, Unpaid, Overdue, Credits; Bills incoming, Awaiting approval, Held, Due | id, their invoice and order, external id, parties | Finalize (or approve), Send for Approval, Approve, Cancel (a draft, a required reason) | EditInvoice |
| Payment | Payment, Dir, Status, Customer / Supplier, Amount, Date, Unapplied | To validate, Unapplied, Refunds | id, ref, parties | Validate, Cancel (reason) | EditPayment |
| Shipment | Shipment, Dir, Status, Customer / Supplier, Est. Ship, Est. Arrival | To pick, To pack, To ship, Overdue, Incoming due | id, order, their order, tracking, parties | Ship (confirmed), Deliver, Receive All, Cancel | ShipmentDetail |
| Task | ID, Name, Status, Assigned (one line), Due, Pri | Assigned to me, Unassigned, Due this week, Overdue | the search field, as before | unchanged (Assign, Un-Assign, Update) | TaskSummary |
| Transaction | TX, Date, Type, Posted, Other Party, Total | Not posted | id, description, invoice, payment, shipment, party | Post (confirmed) | |
| Transaction Entry | TX, Entry, Date, GL Account, Debit, Credit | Not posted, Not reconciled | | | |
| Financial Account | Account, Status, Owner, Balance | Active, Negative, Frozen | id, name, code, owner | Freeze, Re-activate | |
| GL Account, Budget, Time Period, Journal | flat columns | Budget: Draft, Approved; Period: Open, Closed; Journal: Not posted | GL account: code, name | | |
| Asset | Asset, Product, Status, Available, On Hand, Facility | Available, Incoming, On hold, Defective or quarantined (not counted) | id, name, serial, lot, product, owner | none (see Left) | |
| Picklist | Picklist, Status, Start, Facility, Shipments | Planned, In progress, On hold | id, name, shipment, parties | | |
| Facility | ID, Name, Type, Owner, Parent | Warehouses, Plants and lines, Retail stores | id, pseudo id, name, owner | | |
| Run | Run, Status, Start, Line, Produce, Consume (one line each) | To start, In progress | id, name | | |
| Project | Project, Name, Status, Due | Active, On hold | id, name | | |
| Physical Inventory, Container, Asset Pool, Asset Summary, Asset Maintenance, Rate Amounts, Wiki Spaces and Blogs | flat columns, column picker, Enter | Physical inventory by status | | | |

Every list: one field a column (stacked columns split; a cell of several linked entries is a one-line summary, the linked
one in the picker), `select-columns`, `row-open-field`, `print-width` on the first columns, a three-column mobile set,
`show-total="sum"` on amounts, one New `button-menu` where there was more than one create (Find Invoice's seven), the
reports and other links in a menu of their own. Queues are the saved finds of `data/ZmeMarbleListPresetsWorkData.xml`
(seed-initial since Dec 9, 2026, as [impl-lists-a](impl-lists-a.md) says: an administrator's edit of one is kept, and a
database made before loads the file; ADMIN, the full group and the menu group's), counted through
`ListFind.queueLinks` with each list's `cacheName`, forgotten by its selection action. The conditions the find fields
cannot say are find-dialog checks turned into one condition by each area's module (`template/account/AccountQueues.js`,
`template/shipment/ShipmentQueues.js`, `template/work/WorkQueues.js`) or the screen's script, used by the list and the
counts alike. Held bills and unassigned tasks are `EXISTS` subqueries (constant SQL), not id lists.

## Decisions

- **Invoices go through Mantle's invoice workflow**, not Edit Invoice's `update#Invoice` status form (a direct entity
  write). Bills: Send for Approval is `request#PayableApproval` (from Incoming; notifies the approvers) and Approve
  `approve#Payable` (from Incoming or Received; clears the approval notices), as Edit Invoice is to do too. Receivables:
  Finalize (from In Process) is `change#InvoiceState` with `finalize`, or with `approve` where the organization requires
  approval and the user may approve (the invoice's capabilities from `get#InvoiceFinanceDetail`), else refused with the
  reason. Cancel is `change#InvoiceState` with a required reason, from a draft only (a posted invoice is corrected by a
  credit). Hold is left out: Edit Invoice does not offer it yet (§6.10 B).
- **The stale-edit stamp is read when the action runs**: a selection carries ids only, so each service gets the
  invoice's lastUpdatedStamp as the transition reads it. The guard is against a change during the action, not since the
  list was shown, and Finalize and Approve post the invoice's total as it is then, which the user may not have seen.
- **Operation keys** are at most 40 characters, as Mantle's operations require: a prefix (`mi:`, `mp:`) and Mantle's
  own hash (`ledger/EntityLib.js` `hash`, as its invoice batch makes `ib:` keys) of the list render's random key, the
  row's id and the action, so Validate and Cancel on one payment never share a key and a double submit of one gives the
  first result (`AccountQueues.rowOperationKey`).
- **Payments** use Mantle's two-step lifecycle per row: `preview#PaymentState` then `change#PaymentState`, each in its
  own transaction, with an operationKey per render and payment. A payment of a later workflow (a refund, a gateway
  payment) is refused with the review's reason.
- **Shipments**: an action starts only from the statuses and for the kinds Shipment Detail offers it for (Ship an
  incoming one not yet shipped or an outgoing one packed; Deliver outgoing; Receive All incoming). Pack is not offered on
  the list: Shipment Detail offers it only once items are packed, and it reduces unpacked items.
- **Ship is confirmed** on the list: it emails customers and is not undone there; the confirmation cannot name the
  number selected (the selection bar shows it).
- No selection on Run, Project, Picklist, Budget, Physical Inventory and Asset Maintenance: their record screens change
  status by a direct `update#` of the entity, which phase 3 and 5 move to Mantle; the lists say so in a comment.
- Records are found as the user in each action, so another organization's record posted by hand is "not found".
- Find Invoice's project invoice section, which Project Time Entries included, is gone (a `button-menu` holds no
  section): Project Time Entries' two dialogs extend Find Invoice's `ProjectInvoice` and `ProjectWorkerInvoice` forms.
- No peek on lists whose record screen takes no `peek` (Transaction, Financial Account, Asset, Run, Project and the rest).

## Left

- **Assets need organization scoping first**: there is no filter on `mantle.product.asset.Asset` in `MARBLE_USER_ORG` or
  `MANTLE_ACTIVE_ORG`, and `update#Asset` checks no Mantle permission, so a Stock user could change another
  organization's asset by posting its id. Find Asset has no selection actions and its queues no counts until the Stock
  record batch adds the scoping.
- Done Dec 11, 2026: Ship and Receive All on Find Shipment use the record screen's services, by the shipment's type
  (`template/shipment/ShipRoute.js`; `receive#ExpectedShipment` for a purchase receipt; a customer return on its page).
- Find Task's own selection actions (Assign, Update) do not forget the queue counts (up to a minute old).
- A payment's validate succeeds only with its payment methods reviewed (the lifecycle's rule); the spec's draft is
  reported either way. The posting paths are Mantle's and tested there.
- No browser check was made; the terminal was checked with `moqui tui --snapshot` at 132x43 and 80x24 on the demo data.

## Tests

- `test/FindWorkQueues.spec.js` (new, regression, 7 features, about 1 s): each invoice, shipment and task queue finds
  exactly its spec records; as a MarbleErpMoney user of one organization (authorization on), Finalize over three
  invoices finalizes one with a 39-character id (a keyed success: its operation key fits) and refuses a bill and a
  finalized one, Validate over three payments refuses a delivered one by status, reports the draft, and refuses another
  organization's as not found (unchanged), Post refuses a posted transaction and Freeze freezes one financial account and
  refuses a cancelled one; as a MarbleErpStock user, Find Shipment's queue count and list leave out another
  organization's shipment, a cancel over three reports each (another organization's not found and unchanged), and
  Deliver refuses an incoming shipment; one qvt render of Find Invoice (as the Money user) and one of Find Shipment.
- Run with `FindWorkQueues, ListPresets, ListAccess, FindOrderQueues, AccountFactors, SalesSummaryCharts,
  ProjectSummarySource, WikiPage, RecordPeek, RecordCodes, MarbleAccess, AppRootLinks, ScreenDocuments,
  ScheduledFindEdit`: all passed (see the commit's report for the run's time; mr-marble's feature time varies with the
  machine's load, 2.8 s quiet and 6.7 s at a load of 16).
- `moqui lint --screens` against the baseline: nothing new in the changed screens; three extension anchors fewer.
