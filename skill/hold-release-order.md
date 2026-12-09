---
name: hold-release-order
title: Holding and releasing an order
description: Use when the user puts an order on hold with a reason, or releases a held order (a manual, change, purchase or credit hold) so it can be approved.
kind: procedure
aliases: [hold an order, put the order on hold, hold order, release the hold, release an order, unhold, credit hold, release credit hold, order is held, why is the order held, held orders]
screens: [/apps/marble/Order/OrderDetail, /apps/marble/Order/FindOrder]
services: [mantle.order.OrderServices.hold#Order, mantle.order.OrderServices.release#OrderHold, mantle.account.CreditServices.release#CreditHold, mantle.order.OrderServices.apply#OrderBatch]
requires: [screen-use]
risk: confirm
---
An order is held and released on its Order Detail page. A hold has a type and a reason; each open hold is listed in the
Holds box at the top of the page, and an order with an open hold cannot be placed or approved until it is released. A
credit hold is released only by a holder of the credit hold release permission, through the same Release dialog.

## Steps
1. Find the order: `screen go=/apps/marble/Order/FindOrder`, the Held queue lists the held ones; `do <order id>` opens
   one. Or `screen go=/apps/marble/Order/OrderDetail?orderId=<id>`.
2. **Hold** (key `h`): `do Hold`, then `set` Hold type (Manual, Change, and Purchase on a purchase order; credit and
   payment holds are placed by their own rules, not here), Part only on an order of several parts, and Reason (a hold
   without a reason is refused); `do Hold` in the dialog. The answer shows `· Held` in the header band and the hold in
   the Holds box.
3. **Release** (key `r`): `do Release`, then `set` Hold (the open hold to release; the user's choice when there are
   several) and Comment; for a credit hold the dialog also takes Credit decision until, which is optional. `do Release`
   in the dialog. The header band goes back to the status before the hold and the box shows `Holds 0` when none is
   left.
4. After a release the order may be approved: that is its own step (`do Approve`, key `a`; with warnings the button is
   Approve Warnings and the user chooses Approve Order Anyway). Ask before approving.
5. Several orders: on Find Order, select the rows and use Hold or Release on the selection; each row reports its own
   result (one refused does not stop the others).
6. Report: the order, the hold's type and reason (or the release comment), and its status now.

## Do not
- Invent a hold reason or a release comment: ask the user for it.
- Release a hold the user did not name when the order has several.
- Approve in the same turn as the release unless the user asked for both.
