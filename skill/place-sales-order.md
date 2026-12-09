---
name: place-sales-order
title: Placing a sales order
description: Use when the user enters a new sales order in Marble for a customer: create it, add product items, then place it.
kind: procedure
aliases: [new sales order, create a sales order, create sales order, enter a sales order, take an order, enter an order, order entry, add product item, add items to the order, sales order for]
screens: [/apps/marble/Order/FindOrder, /apps/marble/Order/OrderDetail]
services: [mantle.order.OrderServices.create#Order, mantle.order.OrderServices.add#OrderProductQuantity]
requires: [screen-use]
risk: confirm
---
A sales order is entered on Marble's Order screens, as the signed-in user: Sales Order in Find Order's New menu makes an
Open order for a store, a vendor organization, a facility and a customer, and its Order Detail page adds the product
items. Placing it and approving it are separate steps the user confirms each; this skill stops before them.

## Steps
1. Find the customer first: the Customer drop-down searches by name (two letters or more). One match is the customer;
   several: the user picks; none: ask before creating a customer (that is its own step, on Customer or Party).
2. `screen go=/apps/marble/Order/FindOrder?orderType=Sales`, then `do New`: the menu opens at its first item, Sales
   Order, and `key Enter` opens its dialog.
3. `set` in the dialog: Store first (Vendor Org and Facility follow it and list only what fits), then Vendor Org and
   Facility when the store does not fill them, then Customer. Their Order ID, Ship Before Date and Delivery Date only
   when the user gave them; leave the priority as it is.
4. `do Create`: it writes, the user approves. The answer opens the new order's Order Detail with its `orderId`
   (status Open). Use that id; never create a second order because a page was slow.
5. For each product: `do Add Product Item`, `set` Product (by name or id; the drop-down searches) and Quantity, and
   leave Price empty so the Calc Price (the store's price for the customer) is used. Set Price only when the user named
   a price. `do Add`; one item per write, each approved.
6. Stop. Say the order id, its items with quantities and the total the page shows, and that Place (and, after it,
   Approve) are the next steps, each one the user confirms. Do not press Place in the same turn as the create.

## Place and approve
- Place is the order page's `do Place` (`placeOrder`), once the user asks for it; a Place Warnings dialog lists what
  to check first, and Place Order Anyway is the user's choice.
- Approve (`approveOrder`) follows Place; the `approve-placed-order` skill has its checks (credit holds, permissions).

## Do not
- Use `/rest` or an entity create for any of this: the screens' buttons run the order services with their checks.
- Guess a store, a facility, a product or a quantity: ask.
- Link the user to the order with any path but the one the answer gave (`/qapps/marble/Order/OrderDetail?orderId=`).
