# MR Upgrade round 2, batch `r2money`: orders' and money's direct writes and legacy paths

Dec 9, 2026. Closes [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Orders and Invoices and payments items that round 1 left
([impl-orders](impl-orders.md), [impl-money](impl-money.md)), on branch `mru/r2money` of mr-marble and mr-mantle.

## What was built

**Mantle**

- `OrderServices.create#`, `update#`, `delete#OrderNote` and `add#`, `remove#OrderPartParty` (`order/OrderNotes.js`), checked
  as the order verbs are: the order's organization (`PurchaseOrders.js` `holdScopeRefusal`, another organization's order
  answered `ORDER_UNAVAILABLE`) and the edit permission of its direction (`OrderBatch.js` `requireEdit`, now exported:
  `SALES_ORDER_EDIT` on a sales part, `PURCHASE_ORDER_EDIT` on a purchase part). A note is the user's, at the call's time; it
  is changed or removed by its author or `RECORD_NOTE_ADMIN` (`NOTE_UNAVAILABLE` otherwise). A part's party needs an existing
  party and role type and is added once (`alreadyAdded`).
- `update#Invoice`, `update#InvoiceClosed` and `update#InvoiceItem` take `lastUpdatedStamp` as the stale guard
  (`STALE_REVISION`): the invoice's through `InvoiceWorkflowLib.revision`, as `change#InvoiceState`'s, the line's as
  `store#InvoiceDraftItem`'s. It is optional, so the services' other callers (`store#InvoiceDraft*`, REST, Mantle's own) are
  unchanged; BOSS calls none of them directly (its invoice edits are `store#InvoiceDraft*`).
- `PaymentServices.cancel#PaymentWithInvoices` (`InvoiceWorkflow.js` `cancelPaymentWithInvoices`), the guarded form of
  `cancel#PaymentAndInvoices`: payment edit authority in the payment's organization (`paymentScope`), its revision and a
  reason; each invoice it is applied to or made for is cancelled through `change#InvoiceState`'s `cancelWithPayments` at its
  current revision (called as a function, so `requirePostedEdit` sees the user's call), which ends this payment too; a payment
  of no open invoice is cancelled or voided, `ACCOUNTING_POSTED_EDIT` when posted. An operation key answers the first result.
- Intercompany bills: `change#InvoiceState` receives (`receive`) and approves (`approve`) the payable side of an invoice
  between two internal organizations from its seller's Finalized or Sent (the InvoicePayable flow's moves); the approval
  checks the approver (`INVOICE_APPROVE`, not its drafter or a changer) and an open hold and posts nothing more (the seller's
  finalize posted both organizations). `request#PayableApproval` takes such a bill; `get#InvoiceCapabilities` gives
  `canReceive` and `intercompanyBill`, and `canApprove` for it.
- `preview#Settlement` already refused an effective date in a closed period or behind a lock (`validatePolicy`); now tested.

**Marble**

- Order Detail: the notes box and a part's parties call the services above; a note's author (or `RECORD_NOTE_ADMIN`) has
  Edit Note and Delete Note. Approve has its key `a` in every case; with approval warnings its confirmation lists them and
  the button is the warning colour (the Approve Warnings dialog and Approve Order Anyway are gone).
- Edit Invoice: the header form and each line post their `lastUpdatedStamp`. The status bar offers Receive and Approve on
  an intercompany bill (the capabilities above).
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

- An order note is written by a holder of the order's edit permission, not by any reader of the order: a Money user no
  longer adds notes on an order (the rule the brief named, the other order services' check).
- Cancel and Void on Edit Payment are the payment's alone (Mantle's lifecycle, which refuses an applied payment's cancel);
  Cancel with invoices is its own action and key (`X`, as an invoice's Cancel with payments), so `V` is Void.
- Validate, Cancel and Void need no second confirmation beyond their reason; Void and Cancel with invoices, which reverse
  postings, confirm.
- The settlement's date is on the adjustment row of the entry list: a multi form-list posts only its rows.

## Left

- Mantle's payment lifecycle takes a trade payment's own moves only: a payment made for an invoice (`forInvoiceId`) or
  already applied is refused delivery (its settlement's review), and refunds and gateway payments have their own workflows.
  Edit Payment offers only what Mantle allows; Bulk Checks reports Mantle's refusal per row.
- No Marble group permission was changed.

## Tests

- mr-mantle (new, regression): `test/order/OrderNotes.spec.js` (2 features, 1.0 s: a note by a holder, refused empty, for a
  user without the direction's permission and on another organization's order, changed and removed by its author only; a
  part's party added once, refused on the other direction and another organization, removed), `test/account/MoneyGuards.spec.js`
  (3 features, 0.7 s: cancel with invoices by a holder of posted ledger edit, refused for a clerk without it, a user without
  payment edit, another organization's payment, a stale stamp and no reason, its replay; an intercompany bill received and
  approved by the buyer, refused to the seller's clerk and a reader; a settlement in a closed fiscal year refused);
  `InvoicePaymentMisc` gained the header's and a line's stale guard.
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
