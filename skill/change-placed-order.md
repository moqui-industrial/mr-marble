---
name: change-placed-order
title: Changing an order
description: Use when the user changes a placed or approved order in Marble: a line's price or quantity, a new line, or a change proposed for approval.
kind: procedure
aliases: [change an order, edit an order, change the price on the order, change the quantity, add a line to the order, amend an order, order change, propose a change, change request, reprice a line, cancel the rest of a line]
screens: [/apps/marble/Order/OrderDetail, /apps/marble/Order/OrderDetail/ProposeChange]
services: [mantle.order.OrderServices.update#OrderItem, mantle.order.OrderServices.add#OrderProductQuantity, mantle.order.OrderChangeServices.save#OrderChange, mantle.order.OrderChangeServices.decide#OrderChange, mantle.order.OrderChangeServices.apply#OrderChange]
requires: [screen-use]
risk: confirm
---
An order changes on its Order Detail page (`/apps/marble/Order/OrderDetail?orderId=`). Marble edits directly wherever
Mantle allows it: the lines of an order that is still editable (Open or Placed, nothing shipped or billed on the line)
are fields in their rows, and the entry row under the lines adds one. Where Mantle closes the direct edit (an approved
or sent sale, on hold too, a line shipped or billed) the page offers Propose change (key `m`) instead: a proposal with a
reason, decided by another user, then applied. An approved sale's lines, ship-to, shipping method, facility and terms are
refused everywhere else too (`ORDER_APPROVED`), and the page says so in one line under the header band; its priority,
dates and instructions stay in Edit Part, and Close on a line or a part comes back once some of the order has shipped. Each
write is the user's to approve.

## Steps
1. `screen go=/apps/marble/Order/OrderDetail?orderId=<id>` and read the header band (`SO <id> · <status> · ...`) and
   the lines. Say what the order is before changing it.
2. **Directly**, when the line's Qty and Price are fields in its row:
   - a price: `set` the row's Price and Price Reason (an entered price without a reason is refused), then the row's
     `do Update`. Calc in the row's actions takes the line back to its calculated price.
   - a quantity: `set` the row's Qty and Qty Reason, then `do Update`.
   - a new line: in the entry row (form `AddLineForm`) `set` Product, the quantity, and Price with Price Reason only when
     the user named a price; `do Add`.
   The answer is the page with the new total. A refusal names its reason (`REVISION_CHANGED`: the order moved since the
   page was read; look again before a second try).
3. **By a proposal**, when the rows are not editable and the action row has Propose change:
   - `do Propose change`, then `set` Change (the kind: price of a line, more of a line, ship date, or cancel the open
     remainder), Line, and the new value (New price, Quantity or Ship date), and Reason; `do Propose`. The answer's
     parameters carry the `changeRequestId`; the Changes box lists it.
   - The proposer may not approve their own proposal, unless the organization or the rule it meets allows it. Tell the user who must: another user with the order change
     approval opens the order with `&changeRequestId=<id>`, `do Propose change` and `do Approve change` (or Refuse with a
     reason). A change that meets one of the seller's approval rules for sales orders (a discount, a price floor, a free
     line, a total) is decided by who that rule names; a refusal of `do Approve change` says so.
   - Once approved, `do Propose change` on the proposal shows its lines before and after, with reserved, picked,
     shipped and billed, and any conflict that would refuse it; `do Apply change` applies it at the order's revision. When
     the shipping and tax then take the total over an approval rule, nothing changes and the answer names the total and who
     approves it.
     Withdraw (with a reason) drops a proposal not yet applied.
4. Stop and report: the order id, what changed (line, before and after), the new total, or the proposal's id and the
   step it waits on.

## Do not
- Change a line the user did not name, or guess a price, a quantity or a reason: ask.
- Retry a refused write unchanged; read the reason and the page again.
- Use `/rest`, an entity update or the proposal path where the direct edit is open (and the reverse).
