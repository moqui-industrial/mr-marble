# Before the UI review, batch `d11paths`: the receive and bill paths, Financial Info for Money, the internal transfer

Dec 11, 2026. Four of the user's decisions of Dec 11 ([MR-Upgrade.md](MR-Upgrade.md) §11, "Before the UI review"), from the
UI review files ([Stock](ui-review-stock.md) STK-01, [Buy](ui-review-buy.md) BUY-05 and BUY-06, [Money](ui-review-money.md)
MNY-01, MNY-06, MNY-15 and §6.10 B), on branch `mru/d11paths` of mr-marble and mr-mantle (one refusal added after review).
Every write is a Mantle service; no grant changed.

## What was built

**1. Receiving path.**
- **POs to receive** (`Shipment/PurchasesToReceive.xml`): the approved or sent purchase order parts with a line still to
  receive as Mantle's PurchaseRemainders counts it (below, After review), one line an order part (order, supplier, facility, status, expected, placed,
  the buying organization), each opening Receive Purchase for its part (the order link, Enter, or Receive). It is Find
  Shipment's queue "POs to receive" (seed-initial saved find `MARBLE_SHP_RECEIVE`, Stock's, Full's and ADMIN's), a queue of
  its own list: the queue's link opens the other screen and counts its rows. The rows are a Marble view
  (`marble.order.OrderItemReceiving`, what the line's receipts handled summed in a sub-select) found with the screen's
  entity filters and `ShipmentQueues.receiveCondition`: a purchase (the customer one of our organizations, the vendor not), in the
  user's scope as Mantle's `ensure#PurchaseReceipt` reads it (`FacilityScope.scope`, the active organization when chosen),
  its facility one of the user's (`filterFacilityIds`) or none, and the quick filter (order id, supplier).
- **Order Detail's Receive** (`w`) shows only to a user who opens the Shipment screens by their own grants
  (`OrderScreens.mayReceivePurchase`: `isPermittedOwn` on `Shipment.xml`, as the home asks of an area, or the whole app:
  Full, its deprecated twin, ADMIN) and holds STOCK_RECEIVE or PURCHASE_ORDER_EDIT (Mantle's). It is now a button.

**2. A receipt's draft bill from Accounting.**
- **Find Invoice's New ▸ Bill a receipt**: a delivered purchase receipt of the organization's suppliers with accepted
  stock not yet billed (the choices: the receipts, supplier and order), then `InvoiceServices.create#InvoiceFromSource` of
  the receipt's order part, basis received, as Shipment Detail's Draft bill calls it, with an operation key of the render;
  Edit Invoice of the bill. Mantle keeps the PAYABLE_EDIT check.
- **Received, not billed** (`Accounting/Invoice/ReceiptsToBill.xml`): Find Invoice's queue (seed-initial `MARBLE_BILL_RECEIPTS`,
  Money's, Full's, ADMIN's), a list of those receipts (receipt, supplier, order, last received day, organization), each
  with Bill (an operation key of the render and the row). The rows are `marble.order.ReceiptNotBilled` (a ShpTpPurchase
  shipment's AssetReceipt with quantity accepted and no invoice, joined to its order line), Delivered, of our organization
  from another party (`AccountQueues.receiptCondition`), through the screen's organization filters. The bill transition
  finds the receipt as the user, so another organization's receipt is "not a delivered receipt with stock to bill", and so
  is one already billed.

**3. Financial Info under Accounting.** `Accounting/PartyFinancialInfo` mounts `Party/FinancialInfo.xml` (menu-include
false); Statements' customer link and Partner Ledger's party link open it. The screen is unchanged, so its checks stay: an
internal organization is refused with its message, and the party and its records are read through the user's
organization filters. Its links to screens Money does not open (orders, shipments, requests) are left out by their
authorization.

**4. Transfer between accounts (§6.10 B).** Find Payment's New ▸ Transfer between accounts: the organization, from and to
account (the organization's bank or cash accounts active today, `find#InternalTransferMethods`, masked), amount, date, a
reference (Mantle requires one, at most 60 characters) and a reason. Review transfer is `preview#InternalTransfer` in the
organization's base currency (the account choices are in that currency too, and a refusal of them, such as no
PAYMENT_EDIT, is the choices' answer, not an empty list); the page comes back with the review in a dialog of its own (the two accounts, amount and day,
reference and reason, and for a ledger reader the postings with the accounts' names); Transfer confirms it with
`create#InternalTransfer` and an operation key of the review's render, then opens the payment in Edit Payment. A review that
is no longer open says so. No fee (the contract takes one; not asked for).

## Decided on the way

- **Separate list screens for the two queues**, not queues of Find Shipment's and Find Invoice's own lists: those list
  shipments and invoices, and these list order parts and receipts. Each is still a seed-initial saved find shown in the
  queue row with its count (`ListFind.queueLinks` passes a queue's `url`; a queue with its own `countOf` counts itself).
- **The receipts view has no aggregate alias**: a count of a grouped view counted one row, and a count keyed by the receipt
  alone left out the order line join (a receipt line with no order line was counted). The count is keyed by receipt and
  order part, and the last received day is read per row.
- **The transfer's review is its own dialog** outside the New menu (opened by `_openDialog`), as the Settlement review is
  the confirmation in its dialog.
- **Receive's check is `isPermittedOwn` on the area**, since Order Detail runs under the Order screens' inheritable grant,
  which a plain `isPermitted` would inherit (a buyer would pass).

## Left

- Receive on Order Detail stays hidden once a part's lines are all on a receipt (`quantityNotShippedByPart`), as before:
  the receipt is then reached from Find Shipment (Incoming due) or POs to receive.
- Financial Info chooses its aging organization as before; for a supplier of Retail viewed with Industries chosen, Mantle's
  supplier read refuses (SUPPLIER_SCOPE_INVALID, in the log) and the payables aging is empty until Retail is chosen. As
  under Customer and Supplier.
- The demo has one bank account for Retail and no cash account on it, so MNY-18 prepares a second.
- With `receiptInvoiceSelfBilledOnly`, a supplier's bill entered (New bill, import#Bill) before any receipt bill is not
  linked to the receipt (`AssetReceipt.invoiceId`), so the receipt stays in Received, not billed and its Bill would make a
  second bill. Mantle's semantics, which Shipment Detail's Draft bill already exposes; noted in MNY-01.
- Not rendered in regression: Find Payment's transfer review section and `confirmTransfer` (the confirmation is about
  0.8 s); the Financial Info mount under Accounting is checked in the terminal only.

## Tests

- [ReceivePurchase](../test/ReceivePurchase.spec.js) (regression), on its fixture (the organization bills receipts by hand,
  `receiptInvoiceSelfBilledOnly`; a buy and a money user added): Stock's POs to receive lists the order and not another
  organization's, Stock may Receive and a buyer may not (no render); after receiving, the order is gone from the list and a
  Money user's Bill a receipt bills the delivered receipt and opens the bill, a second bill and another organization's
  receipt are refused. [MoneyRecords](../test/MoneyRecords.spec.js): the transfer's review is made and the page answered
  with it open; the confirmation is left out for its time (about 0.8 s, the transfer's issued detail), and was confirmed in
  a terminal walk instead.
- Terminal (`moqui tui`, the worktree's demo data, a second Retail account loaded for the transfer): as `marble.stock`, Find
  Shipment's POs to receive 3 → the list → `BOSS_WH_PO:01` → Receive Purchase (132 × 43, 80 × 24); Order Detail of
  `BOSS_WH_PO` with Receive for `marble.full` and without for `marble.buy`; as `marble.money`, Find Invoice's queue row and
  New menu, Bill a receipt and Received, not billed (80 × 24), Partner Ledger's party → Financial Info under Accounting
  (132 × 43, 80 × 24), and a transfer reviewed and confirmed (payment 100051, Delivered, from Retail to itself, 132 × 43
  and 80 × 24).
- `moqui lint --screens`: no new finding against the branch's base (only line shifts in Order Detail's extension anchors).

## After review

The reviewer's findings, each checked before it was changed:

1. **POs to receive counted what is left unlike Mantle** (accepted only, no unit factor, any line with a product), where
   Mantle's PurchaseRemainders counts the ordered quantity less accepted and rejected over the line's stock-unit factor, on
   `EngItemsProduct` item types. Fixed in Marble's view and condition rather than with a Mantle read service: Mantle's
   openLines evaluates each line in script (a product read, a factor service call and a receipts read), so a paged list and a
   queue count over every open purchase order of the scope would run it for all of them on each Find Shipment render. Now
   the view sums accepted and rejected (`handledQuantity`) and carries the line's and the product's units and the item
   type; a line in its product's unit (or with no unit) is compared in the query, and a line in another unit is compared
   with Mantle's own exported `PurchaseRemainders.lineFactor` and `receivedOf` (one Mantle cannot convert is kept listed,
   so stock still due is never hidden). ReceivePurchase adds an order with a rejection (2 ordered, 1 accepted, 1 rejected:
   not listed) and one in cases (1 case of 6, 5 each accepted: listed); the old rule failed both.
2. **Refund on an internal transfer**: Edit Payment's Refund and Gateway Refund are hidden on a `PtInternalTransfer`, and
   Mantle's `create#RefundPayment` refuses one (`REFUND_UNAVAILABLE`, the code `get#PaymentRefundSummary` already gives a
   transfer), with mr-mantle AccountingPaymentRefunds' "an internal transfer is not refunded". BOSS calls no
   `create#RefundPayment` (its refunds go through `refund#ReviewedPayment`, whose plan already refuses a transfer); its
   AccountingPaymentRefunds passes.
3. **`getTransferMethods`**: no `ignore-error`, so a refusal is the choices' answer (checked: a user without PAYMENT_EDIT
   gets "PERMISSION_DENIED: Payment edit authority is required for internal transfers"), and the accounts are found in the
   organization's base currency.
4. **Received, not billed's count** is keyed by receipt, order and order part, as the list's rows are.
5. Noted (Left): an imported bill under `receiptInvoiceSelfBilledOnly`, and the test gaps.

Found on the way: the ReceivePurchase fixture's receipt rows written through `create#AssetReceipt` ran its posting SECA,
which failed for a row without an asset and left the rest of the setup unmade, so the other organization's receipt never
existed and its refusal passed without it. They are written as rows now, and the check asserts the receipt is there.
