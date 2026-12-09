# MR Upgrade, phase 3, batch `money`: invoices and payments

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.1 (the invoice status row), §6.10 tier A and the §5.4 record pass on Edit
Invoice and Edit Payment (branch `mru/money` in mr-marble and mr-mantle).

## What was built

- **Invoice status through Mantle.** Edit Invoice's direct `update#Invoice` (`updateStatus`) is gone. One transition,
  `changeInvoiceState`, posts the page's `lastUpdatedStamp` and an operation key (the render's key, the invoice and the
  action hashed as the finds' selections make them, `AccountQueues.rowOperationKey`, prefix `iv:`): a customer invoice's
  Finalize is `change#InvoiceState` (action `approve` when the organization requires approval), a bill's Receive is
  `request#PayableApproval` (which notifies the approvers) and its Approve `approve#Payable` (which clears those notices),
  Cancel and Resume are `change#InvoiceState` with a reason. Two actions are new in Mantle's `change#InvoiceState`
  (`InvoiceWorkflow.js`, spec `InvoiceCancelReinstate`): `cancelWithPayments`, the guarded form of the legacy
  `cancel#InvoiceAndPayments` (a reason, the revision, the period, the side's edit permission, and
  `ACCOUNTING_POSTED_EDIT` when the invoice or a payment has a posting; the payments are cancelled or voided after), offered
  where Cancel is refused (applied or posted); and `reinstate`, the InvoiceSpecial flow's Uncancel (a cancelled invoice back
  to In Process or Received, with a reason). The capabilities say `canCancelWithPayments` and `canReinstate`. The status bar offers the moves Mantle allows this user
  (`get#InvoiceCapabilities`, new in Mantle: the header of `get#InvoiceFinanceDetail` without its lists), states the total
  in its confirmation ("Finalize: invoice 100 for $480.00?"), and says why a maker may not approve.
- **Send** (`S`): `send#Invoice` in one dialog: recipients (the customer's billing addresses and its contacts', PrtContact),
  subject, message, the files that may go (each at the version shown), the store's `PsetInvoiceFinalized` email template
  when it has one, finalizing a draft first; a Sent or Payment Received invoice is sent as a copy (`copyOnly`, its PDF as
  issued, its state unchanged). Confirmed, as sending cannot be taken back. It replaces Send Invoice Email
  (`send#InvoiceStoreEmail`).
- **Bill entry** (`b`): `template/account/BillEntry.xml`, transition `enterBill` (`import#Bill`, an operation key per render)
  and section `EnterBillDialog`; the new bill opens in Edit Invoice. On Edit Invoice of a bill, and first in Find Invoice's
  New menu (a `button-menu` takes no `section-include`, so there the dialog's form `extends` the template's `EnterBill`).
- **Settlement** (`A`): `template/account/Settlement.xml` on Edit Payment (this payment to the customer's or supplier's open
  invoices) and Edit Invoice (payments and credits to this invoice, or this credit to invoices). `find#OpenItems` lists the
  rows with the anchor's remaining shared out oldest first; the last row is a discount or write-off (invoice, kind, account
  from `find#SettlementAdjustmentAccounts`, reason). Review is `preview#Settlement` with the versions the rows were shown
  with; the page comes back with `settlePreviewId` and the dialog open on the review (allocations, adjustments, balances
  before and after, the ledger lines for a ledger reader); Apply is `apply#Settlement` with the review's fingerprint and
  operation key. Marble's one-at-a-time boxes (Applicable payments, Applicable unpaid invoices) and Record payment stay.
- **Record pass (§5.4).** Header band (kind, id, status, parties, total, paid, unpaid), the status bar, actions in one row
  by group with keys, the header fields as compact text (F1), Edit Invoice's lines on its page (`EditInvoiceItems`'s
  section `InvoiceItemsSection`, one line an item, the rest in the column picker; the Items tab is gone, the screen stays),
  the side boxes collapsed (`container-box initial="closed"`) with a count in the title. The framework has no remembered
  collapse state. Re-post (both) and Force Post, Un-post, the posted edit and Move (Edit Transaction) show only with
  `ACCOUNTING_POSTED_EDIT`.

**Keys**, the same letter for the same action as Order Detail (`a` Approve, `u` Un-approve/Resume, `h` Hold, `r` Release,
`x` Cancel/Close, `p` PDF, `l` Email, `i` Invoice, `d` Shipment, `y` Clone, `z` Audit): `x` Cancel, `X` Cancel with payments,
`u` Resume, `U` Reinstate, `S` Send, `V`
Void, `p` PDF (Check PDF on a payment), `l` Past due email, `m` Credit memo, `J` Adjust, `P` Record payment, `A` Apply, `b`
New bill, `L` Add line, `R` Refund, `z` Audit log. A capital where the lower case is reserved or taken (`f`, `s`, `v` are
the terminal's). `a` Approve and `F` Finalize wait for a key on a status bar's transition (below).

## Decisions

- Uncancel is Reinstate (`change#InvoiceState` action `reinstate`), the InvoiceSpecial flow's move, with a reason.
- The status bar posts statuses Mantle's services take; Payment Received, Write Off, Acknowledged, Unpay and Payment
  Already Sent (the likeliest one missed: a bill marked paid outside the system) are set by payments and settlements, no
  longer by hand.
- Cancel invoice and payments is `change#InvoiceState` `cancelWithPayments`; `cancel#InvoiceAndPayments` is no longer
  called from Edit Invoice (Edit Payment's `cancel#PaymentAndInvoices` is unchanged).
- Payment status stays the existing status bar over `update#Payment` (the same write as before): Mantle's
  `preview#`/`change#PaymentState` refuses most legacy moves (undeliver, a payment with applications) and needs a reference
  and reason that a bar cannot ask; it is §6.10's tier B, with the finds' convention (`sourceVersion` the stamp in ms,
  key prefix `mp:`).

## Left

- A key on a status bar's transitions (framework, an F2 follow-up) for Approve and Finalize.
- Payment state through `preview#`/`change#PaymentState` (tier B); the invoice header and line edits still go through
  `update#Invoice` and `update#InvoiceItem`, not `store#InvoiceDraft`/`store#InvoiceDraftItem` (no stale guard).
- F7 (a dialog that stays open): after Review the page reloads with the dialog open; the terminal does not read
  `_openDialog`, so it shows "A settlement review is waiting" and `A` opens it.
- The quick-create "New bill" (shell) still makes a draft through Find Invoice's create; it could take `EnterBill`.
- The settlement's effective date is today.
- Intercompany bills (the payable side of an invoice between two of the organizations, Finalized or Sent): the
  InvoicePayable flow has Receive and Approve from those statuses, but Mantle's guarded services do not take them
  (`change#InvoiceState` issues only a draft, `request#PayableApproval` only an Incoming bill), so Edit Invoice offers no
  move there; an intercompany action in Mantle is needed (and the settlement refuses internal counterparties,
  `INTERCOMPANY_EXCLUDED`).
- My Account's Edit Expense Invoice (`screen/MyAccount/Expense/EditExpenseInvoice.xml`) still writes the invoice status
  directly: for the My Account batch.
- Edit Payment's Cancel/Void payment and invoices (`cancel#PaymentAndInvoices`) is the legacy service, unguarded.

## Tests

- mr-mantle `test/account/InvoiceCapabilities.spec.js` (new): 1 feature, 0.2 s, passed;
  `test/account/InvoiceCancelReinstate.spec.js` (new): 1 feature, 0.4 s, passed.
- mr-marble `test/MoneyRecords.spec.js` (new, regression): 4 features, 1.6 s, passed (the settlement's review id read
  from the answer's `settlePreviewId`, the GL box with its transaction): a stale status change refused and the
  current one finalized; a repeated bill reference refused and Approve through `approve#Payable`; one payment across two
  invoices with a write-off; one html render of Edit Invoice (no other regression spec renders it).
- `./moq test-client mr-marble --serve --spec BrowserSmoke`: 3 passed; 14.6 s of the 10 s client budget on the loaded
  machine (its first feature, five pages with Edit Invoice and Edit Payment, 11.2 s).
- Acceptance (new, each run alone): `MoneyBillWalk` 2 passed, `MoneySettlementWalk` 2 passed (each in the browser and the
  terminal at 132 x 43), on `acceptance/MoneyWalkData` (1 passed); their server runs `SimpleScreensRender`, whose Edit
  Invoice and Edit Payment texts were updated to the header band. After the review's fixes (and the merge of lists-b) the
  four features passed again with the suite's server running only ClientAccess and MoneyWalkData: SimpleScreensRender
  now fails on master's Task/FindTask ("cannot read property 'map' of null", not this batch's screen), which stops the
  server from serving.
- `FindWorkQueues` (lists-b's, Find Invoice changed): 7 passed.
- `moqui lint --screens`: no new flagged site, XSD warning or shortcut warning in the changed screens.
- Looked at with `moqui tui --snapshot` at 132 x 43 and 80 x 24 on the demo data, and the dialogs in `--agent`.

## Round 2 (batch `r2money`)

Closed the Left items above (My Account's expense invoice status had already moved to `submit#ExpenseInvoice`) ([impl-r2-money](impl-r2-money.md)): the invoice header and
lines post their `lastUpdatedStamp` to `update#Invoice`, `update#InvoiceClosed` and `update#InvoiceItem`, which now refuse a
stale one, a posted invoice's draft edit, and a person without the side's edit permission in the organization (as
`create#` and `delete#InvoiceItem` now do for a person); Edit Payment's status and Bulk Checks' Set Delivered go through `preview#`/`change#PaymentState`, and its cancel
with invoices through the new `cancel#PaymentWithInvoices`; the quick-create New bill is the bill entry (`import#Bill`);
an intercompany bill is approved straight from its seller's Finalized or Sent through `approve#Payable`; the settlement takes
the day to book it on.
