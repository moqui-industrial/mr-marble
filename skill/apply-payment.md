---
name: apply-payment
title: Applying a payment
description: Use when the user applies a received or sent payment, or a credit, to one or more open invoices in Marble, with a discount or write-off for the rest.
kind: procedure
aliases: [apply a payment, apply payment to invoices, settle invoices, match payment to invoices, pay several invoices, apply a credit, short paid, write off the difference, discount the rest, cash application, unapplied payment]
screens: [/apps/marble/Accounting/Payment/EditPayment, /apps/marble/Accounting/Invoice/EditInvoice, /apps/marble/Accounting/Payment/FindPayment]
services: [mantle.account.PaymentServices.find#OpenItems, mantle.account.PaymentServices.preview#Settlement, mantle.account.PaymentServices.apply#Settlement]
requires: [screen-use]
risk: confirm
---
A payment is applied in the Apply dialog (key `A`) of its Edit Payment page: the open invoices of the same customer or
supplier, the payment's remaining amount shared out oldest first, and a last row for a discount or write-off. Review
shows every record before and after; Apply posts it all in one step. On Edit Invoice the same dialog applies payments
and credits to that invoice, or a credit invoice to others.

## Steps
1. Find the payment: `screen go=/apps/marble/Accounting/Payment/FindPayment`, the Unapplied queue lists payments with
   something left; `do <payment id>` opens one. Or go to `/apps/marble/Accounting/Payment/EditPayment?paymentId=<id>`.
2. `do Apply`: the dialog lists the open items, each with its Open amount and an amount to apply. Leave the shared-out
   amounts unless the user named how much goes to which invoice; then `set` those rows' amounts (`amount_0`, `amount_1`,
   ... in the order shown).
3. A difference the user wants closed (short paid, an early payment discount): in the last row `set` Record (the
   invoice), Kind (Discount or Write-off), the amount, Account (the GL account; ask when the user did not say) and
   Reason. Leave the row empty otherwise.
4. `do Review`. The dialog shows the review: each allocation, each adjustment, and each record's Open now and Open
   after (a ledger reader also sees the ledger lines). In the terminal the page says "A settlement review is waiting":
   `do Apply` opens it again. Read it to the user and wait for their yes.
5. Apply: the review's Apply button (`do ApplySettlement.submitButton` in the terminal). The answer says
   `Applied: n application(s)`. A refusal that the records changed since the review means: review again.
6. Report: the payment, each invoice and the amount applied to it, the adjustment if any, and what is left unapplied.

## Do not
- Apply to invoices of another party, or across organizations (an intercompany counterparty is refused).
- Choose a write-off account or reason for the user.
- Use Record payment or the one-at-a-time Applicable boxes for a multi-invoice application; the dialog does it in one
  confirm.
