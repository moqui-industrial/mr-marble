# MR Upgrade round 2, batch `r2money`: orders' and money's direct writes and legacy paths

Dec 9, 2026. Closes [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Orders and Invoices and payments items that round 1 left
([impl-orders](impl-orders.md), [impl-money](impl-money.md)), on branch `mru/r2money` of mr-marble and mr-mantle.

## What was built

**Mantle**

- `OrderServices.create#`, `update#`, `delete#OrderNote` and `add#`, `remove#OrderPartParty` (`order/OrderNotes.js`): each
  checks the order's organization (`PurchaseOrders.js` `holdScopeRefusal`, another organization's order answered
  `ORDER_UNAVAILABLE`). A note follows the other record notes (`add#StoreOrderNote`, party and request notes, BOSS's
  `log#Note`): written by anyone of the order's organization, at the call's time, changed or removed by its author or
  `RECORD_NOTE_ADMIN` (`NOTE_UNAVAILABLE` otherwise). A part's parties also need the edit permission of its direction
  (`OrderBatch.js` `requireEdit`, now exported: `SALES_ORDER_EDIT` on a sales part, `PURCHASE_ORDER_EDIT` on a purchase
  part); a party needs an existing party and role type and is added once (`alreadyAdded`).
- `update#Invoice`, `update#InvoiceClosed`, `update#InvoiceItem`, `update#InvoiceItemClosed`,
  `update#InvoiceItemAdjustment`, `create#InvoiceItem`, `delete#InvoiceItem` and an unlinked `create#InvoiceCreditMemo`
  (its original's organization) (`InvoiceWorkflow.js` `legacyEdit`): called by a person (a screen, REST) they need the side's edit permission in an
  organization the user works in (`lib.writeInvoice`, as `store#InvoiceDraft*`); a Mantle service calling them checks its
  own (the stack, as `PostingGuard.requirePostedEdit` reads it), and so does a call with no user (a data load, a job,
  `holdScopeRefusal`'s rule). A person's `create#` or `delete#InvoiceItem` is refused on an invoice with a posting that
  stands; Mantle's own calls of them pass as before (both already took only a draft). BOSS's `ironstone` services that call
  `create#InvoiceItem` (the accounting demo, as the data load's user) are a person's call by this rule. `update#Invoice` and a draft's line in `update#InvoiceItem` refuse an invoice with a posting that stands
  (`INVOICE_POSTED`); `update#InvoiceClosed` takes only the fields an issued invoice may change. `lastUpdatedStamp` is the
  stale guard (`STALE_REVISION`, `InvoiceWorkflowLib.revision` for the header and the line): optional in Mantle, so the
  other callers are unchanged, and always posted by Marble. `get#InvoiceBasicInfo`'s `invoiceEditable` is a draft with no
  posting that stands. BOSS calls none of them directly (its invoice edits are `store#InvoiceDraft*`).
- `PaymentServices.cancel#PaymentWithInvoices` (`InvoiceWorkflow.js` `cancelPaymentWithInvoices`), the guarded form of
  `cancel#PaymentAndInvoices`: payment edit authority in the payment's organization (`paymentScope`), its revision and a
  reason; each invoice it is applied to or made for is cancelled through `change#InvoiceState`'s `cancelWithPayments` at its
  current revision (called as a function, so `requirePostedEdit` sees the user's call), which ends this payment too; a payment
  of no open invoice is cancelled or voided, `ACCOUNTING_POSTED_EDIT` when posted. It refuses what the lifecycle's void
  refuses: a refund, a transfer or another workflow's payment, one with a gateway's instruction, a reconciled one
  (`PAYMENT_RECONCILED`). An operation key answers the first result.
- Intercompany bills: `change#InvoiceState` (and so `approve#Payable`) approves the payable side of an invoice between two
  internal organizations straight from its seller's Finalized or Sent (the InvoicePayable flow's Approve): the buying
  organization's posting made at the seller's issue (`INTERCOMPANY_NOT_POSTED` up front when its accounting setup is
  missing), no open hold, the approver (`INVOICE_APPROVE`, not its drafter or a changer). It is never received: Receive would
  put an issued, posted invoice back in a draft status and clear the seller's due schedule (`InvoiceResumedDueSchedule`).
  The one Invoice row keeps the seller's approval fields; the buyer's approval has its own (new Invoice fields
  `payableApprovedByUserId`, `payableApprovedDate`, `payableIsSelfApproved`, audit-logged), and a read of the payable side
  (`InvoiceWorkflow.scope`, so `get#InvoiceFinanceDetail` and `get#InvoiceCapabilities`) shows them as its approval;
  `approve#Payable` answers the buyer's `isSelfApproved`. BOSS's bill Overview shows the approver by name. `get#InvoiceCapabilities` gives `intercompanyBill`, `canApprove` for it, and `canReceive` (an incoming
  bill only).
- `preview#Settlement` already refused an effective date in a closed period or behind a lock (`validatePolicy`); now tested.

**Marble**

- Order Detail: the notes box and a part's parties call the services above; a note's author (or `RECORD_NOTE_ADMIN`) has
  Edit Note and Delete Note. Approve has its key `a` in every case; with approval warnings its confirmation lists them and
  the button is the warning colour (the Approve Warnings dialog and Approve Order Anyway are gone).
- Edit Invoice: the header form and each line post their `lastUpdatedStamp` and the organization, as Add line and Delete
  line post the organization; the header and lines are
  editable only where Mantle's `canDraftEdit` says so. The status bar offers Approve on an intercompany bill.
- Edit Payment: the status through Mantle's lifecycle, the review and its confirmation in one request
  (`changePaymentState`: `preview#PaymentState` at the version shown, then `change#PaymentState` with an operation key of
  the render, the payment and the action): Validate on the status bar (`a`), Deliver (`S`, reference and reason), Confirm
  (`K`, the day it cleared, reference and reason), Cancel (`x`) and Void (`V`) with a reason, each shown by Mantle's
  capabilities (`get#PaymentFinanceDetail`); Cancel with invoices (`X`) is `cancel#PaymentWithInvoices`. The direct
  `update#Payment` status write and `cancel#PaymentAndInvoices` are gone.
- Bulk Checks: Set Delivered delivers each selected check through the lifecycle (`AccountQueues.paymentStateItems`, its check
  number the reference, a reason field, "Check sent" when empty), each row with its own result; Set Authorized is removed
  (an Authorized status is the gateway's).
- The quick-create New bill is the bill entry (`BillEntry.xml`'s `EnterBill`, `import#Bill`, an operation key per render),
  with the party on screen as the supplier.
- Settlement: the adjustment row takes the day to book the settlement on (Book on, today by default), passed to
  `preview#Settlement` as its effective date; the review shows it ("booked ...").
- [Codes and keys](../docs/Codes-and-Keys.md): `a` Validate, `S` Deliver, `K` Confirm, `V` Void, `X` Cancel with invoices on a
  payment.

## Decisions

- An order note is written by anyone of the order's organization (the record notes' precedent), its part's parties by a
  holder of the direction's edit permission.
- Cancel and Void on Edit Payment are the payment's alone (Mantle's lifecycle, which refuses an applied payment's cancel);
  Cancel with invoices is its own action and key (`X`, as an invoice's Cancel with payments), so `V` is Void.
- Validate, Cancel and Void need no second confirmation beyond their reason; Void and Cancel with invoices, which reverse
  postings, confirm.
- The settlement's date is on the adjustment row of the entry list: a multi form-list posts only its rows.

## Left

- The stack rule of the legacy edits trusts every `mantle.*` service frame beneath the call: a Mantle service that calls
  them without checking the user is trusted as if it had (found by the review; `create#InvoiceCreditMemo` without
  `linkToOriginal` was such a service, and now checks the original's organization for a person's call).

- Mantle's payment lifecycle takes a trade payment's own moves only: a payment made for an invoice (`forInvoiceId`) or
  already applied is refused delivery (its settlement's review), and refunds and gateway payments have their own workflows.
  Edit Payment offers only what Mantle allows; Bulk Checks reports Mantle's refusal per row.
- My Account's expense invoice: its status already goes through `submit#ExpenseInvoice` (the My Account batch); only its
  description is a direct write.
- No Marble group permission was changed.

## Tests

- mr-mantle (new, regression): `test/order/OrderNotes.spec.js` (2 features: a note by anyone of the organization, refused
  empty, on another organization's order and to another organization's user, changed by a `RECORD_NOTE_ADMIN` holder,
  changed and removed by its author only; a part's party added once, refused on the other direction and another
  organization, removed), `test/account/MoneyGuards.spec.js` (5 features: cancel with invoices by a holder of posted ledger
  edit, refused for a clerk without it, a user without payment edit, another organization's payment, a stale stamp and no
  reason, its replay; a payment of no open invoice cancelled alone, another organization's invoice and a reconciled payment
  refused; an intercompany bill approved from Finalized by the buyer, its seller's approval kept and the audit record
  written, refused to the seller's approver, a third organization's, a user without `INVOICE_APPROVE`, its drafter
  (self-approval) and Receive, and `INTERCOMPANY_NOT_POSTED` for an organization with no accounting setup; the legacy edits
  (the header, and a line added and removed) refused to a non-holder and another organization's clerk, a posted invoice in a
  draft status refused a line's change and a new line and not editable, an issued line's edit and an unlinked credit refused
  to another organization's clerk and a non-holder; the buyer's approval in its own fields and read by its side, a
  self-approval the organization allows recorded as one; a settlement in a closed fiscal year refused); `InvoicePaymentMisc` gained the header's and a line's stale
  guard. The Marble note test edits and deletes by the `noteDate` its rendered Delete Note link posts.
- mr-mantle, the specs of what changed: OrderBatch, OrderNotes, OrderBulk, PurchaseOrders, DropShip, InvoicePaymentMisc,
  MoneyGuards, InvoiceCancelReinstate, InvoiceCapabilities, AccountingPayables, AccountingReceivables, AccountingMatching,
  AccountingSettlement, AccountingPaymentLifecycle, AccountingPeriodClose, AccountingBookDates, ExpenseClaims, PurchaseBills,
  AccountingBudgets, AccountingCustomerFinance: 169 of 169, 28.8 s feature time.
- mr-boss, the invoice and payable callers: AccountingPayrollOrigin, AccountingAccessChoices, AccountingPayables,
  AccountingAccessWrites, AccountingIssuedFiles: 22 of 22, 10.0 s.
- mr-marble (regression): `OrderDetailActions` gained the notes and parties through Mantle; `MoneyRecords` gained the
  settlement's day (a day before the invoices refused), the quick-create bill through `import#Bill`, and Edit Payment's and
  Bulk Checks' lifecycle and Cancel with invoices. With FindOrderQueues, FindWorkQueues, RecordPeek, ListAccess, MarbleAccess
  and ListPresets: 33 of 33, 4.8 s. Client `BrowserSmoke`: 3 of 3, 8.6 s of 14.
- Acceptance (changed, each run alone): `OrderHoldWalk` 2 of 2 (Approve by its key through the warnings' confirmation),
  `OrderHoldTerminal` 1 of 1 (`do Approve`, then `do Yes`; with `moqui_conf__ssh_server__enabled=true`).
- `moqui lint --screens`: no new flagged site, XSD warning or key warning (keys that never act: 0).
- Terminal snapshots (132x43) of Edit Payment on a proposed (Promise on the bar, Deliver, Cancel) and a delivered payment
  (Confirm, Void, Apply).
