---
name: enter-approve-bill
title: Entering and approving a supplier bill
description: Use when the user enters a supplier's bill (invoice received) in Marble, sends it for approval, or approves an incoming bill.
kind: procedure
aliases: [enter a bill, new bill, supplier bill, vendor bill, record a bill, enter a supplier invoice, payable, approve a bill, approve the bill, bill approval, send for approval, accounts payable entry]
screens: [/apps/marble/Accounting/Invoice/FindInvoice, /apps/marble/Accounting/Invoice/EditInvoice]
services: [mantle.account.InvoiceServices.import#Bill, mantle.account.InvoiceServices.request#PayableApproval, mantle.account.InvoiceServices.approve#Payable]
requires: [screen-use]
risk: confirm
---
A supplier's bill is entered in the New bill dialog (key `b`), first in Find Invoice's New menu and on Edit Invoice of a
bill. It makes an Incoming bill through Mantle's `import#Bill`, which refuses a supplier reference already recorded.
The bill is then sent for approval (Received) and approved from the status bar of Edit Invoice. Whoever entered a bill
may not approve it when the organization separates the duties; the page says so.

## Steps
1. `screen go=/apps/marble/Accounting/Invoice/FindInvoice`, `do New`, then the menu's New bill (or `do New bill` on
   Edit Invoice of a bill).
2. `set` Organization (the buying organization; the active one is filled), Supplier (searches by name), Their bill (the
   supplier's bill number), Date, and Amount for a bill of one line; leave Amount empty to enter the lines on the bill
   afterwards (Add line, key `L`). File only when the user gave one.
3. `do Enter bill`: it writes, the user approves. The answer opens the new bill's Edit Invoice
   (`· Incoming · <supplier> →`). "already recorded as" names the bill that has the same supplier reference: tell the
   user, and enter nothing more.
4. Send for approval: the status bar's Received (`do InvoiceStatusBar.InvoiceReceived`), which notifies the approvers.
5. Approve: the status bar's Approved (`do InvoiceStatusBar.InvoiceApproved`), whose confirmation states the bill's
   total; `do Yes` once the user agrees. When the page says another finance approver must approve, stop: the user is
   the maker; name the step to the user and leave it to an approver.
6. Report: the bill's id, supplier, their reference, total and status.

## Do not
- Enter a bill twice because a page was slow: look for it by Their bill on Find Invoice first.
- Approve a bill the user entered in the same session when the page refuses it, or look for another way in.
- Guess a supplier, an amount or a date: ask.
