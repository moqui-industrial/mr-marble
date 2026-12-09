---
name: receive-purchase-goods
title: Receiving purchased goods
description: Use when the user receives goods of a purchase order in Marble: start the receipt, receive lines, accept or reject, finish a short receipt.
kind: procedure
aliases: [receive a purchase order, delivery, arrived, check it in, receive po, receive goods, goods receipt, receiving, receive the shipment, receive the order, check in a delivery, short receipt, backorder the rest, receive all, incoming shipment]
screens: [/apps/marble/Shipment/ReceivePurchase, /apps/marble/Shipment/ShipmentDetail, /apps/marble/Order/OrderDetail]
services: [mantle.shipment.WarehouseTaskServices.ensure#PurchaseReceipt, mantle.shipment.WarehouseTaskServices.receive#ShipmentStock, mantle.shipment.WarehouseTaskServices.receive#ExpectedShipment, mantle.shipment.WarehouseTaskServices.close#ReceiptRemainder]
requires: [screen-use]
risk: confirm
---
A purchase order part is received on its receipt, a purchase shipment. Receive Purchase shows the part's lines with what
was received and starts the receipt (or opens the one already open); Shipment Detail of the receipt is where the goods
are counted, in the entry row under the lines. Mantle's rules apply: over-receipt tolerance, lot and serial tracking,
the putaway location, closed periods; a refusal names its code.

## Steps
1. From the order: `screen go=/apps/marble/Order/OrderDetail?orderId=<id>` and `do Receive` (key `w`), or
   `screen go=/apps/marble/Shipment/ReceivePurchase?orderId=<id>&orderPartSeqId=<part>`. The page lists each line's
   Ordered and Received and the part's receipts.
2. `do Start receipt` (set Facility and Expected first only when the user named them). It opens Shipment Detail of the
   receipt. When the part has an open receipt the button is Receive and opens that one: never start a second.
3. For each product counted, in the entry row (form `ReceiveLineForm`): `set` Product (its id, pseudo id or another
   identifier) and Accepted; Rejected with Reject reason for damaged units; Unit only when counted in another unit; Lot
   and Expires, Location, and the Serials (or a First serial counted up) only when the product needs them or the user
   gave them. `do Receive`. The answer names what was received and what is still due; the cursor is back on Product.
4. Everything arrived as ordered: `do Receive all` (key `w` on the receipt) accepts every unit still due instead of
   line by line; ask first.
5. Finish (key `F`): `do Finish receipt`. With something still due, `set` What did not arrive (Backorder it on the next
   receipt, or Close it on the order) and Reason, then `do Finish short`; with nothing due, `do Set Delivered`.
6. Report: the receipt id, each product accepted and rejected, what is backordered or closed, and the receipt's status.
   A draft bill of the supplier (key `i`) is finance's step; Mantle usually bills the delivery already.

## Do not
- Receive more than the user counted, or a product not on the order without asking.
- Start a second receipt for a part that has one open.
- Retry a refused line unchanged: `OVER_RECEIPT`, `LOT_REQUIRED` and the `SERIAL_*` codes need the user's answer.
