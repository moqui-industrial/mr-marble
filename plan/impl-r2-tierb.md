# MR Upgrade round 2, batch `r2tierb`: the tier B ports of orders and money

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.2 and §6.10 tier B and §11 Left's Orders and Invoices and payments
items, on branch `mru/r2tierb` of mr-marble and mr-mantle. Every write is a Mantle service that carries its permission and
organization rule (D1: nothing of `ironstone.*`); after the review Mantle's generic order verbs refuse a quote and `approve#Order`
a status the flow does not approve from. mr-boss is unchanged.

## Mantle (after the review)

- `order/SalesQuoteGuard.js` (new): a sales quote not yet placed (`OrpSalesQuote`, no placed date) moves only by its own verbs.
  `update#OrderStatus` and `place#Order` refuse it (`QUOTE_VERB_REQUIRED`) outside `asQuoteVerb`, which `propose#Quote`,
  `respond#Quote` (staff's and the customer's acceptance, through `respondTo`) and `revise#Quote` run their native step in;
  `withdraw#Quote` and a decline run `cancel#Order` the same way, so its issue ends and the customer's links are revoked.
  `cancel#Order`, `cancel#OrderPart`, `create#`, `update#`, `delete#OrderItem`, `update#OrderPart`, `add#OrderProductQuantity`,
  `add#`/`remove#OrderPromoCode` and `save#OrderChange` refuse it too (`refusalOf`); the Sales quote modules (SalesQuotes,
  SalesQuoteIssues, SalesQuoteRequests, SalesQuoteTemplates, SalesApprovals, SalesPortal) run each operation inside
  `asQuoteModule`, so `store#`/`delete#QuoteLine` and every quote verb pass. `apply#OrderBatchItem` refuses every operation on
  such a quote. BOSS places an accepted quote through `respond#Quote` only, so its acceptance passes.
- `approve#Order` refuses an order (or the part given) in a status the Default flow does not approve from (`STATUS_INVALID`:
  Open, Proposed, Being changed, Cancelled...); Placed, Processing, Hold (with no open hold), Sent, Completed and Approved pass.
- Not changed, as asked to stop if unsafe: `approve#Order` does not decide or enforce the order rules of an order whatever its
  purpose. Mantle's design (impl-sales P11, the user's call of Nov 11) and its specs say the opposite: with the seller's approval
  setting off, a Sales order rule stops `autoApprove#Order` but not a person's `approve#Order` (`SalesQuoteApprovals` "with
  the approval setting off a Sales order rule stops autoApprove#Order and not a person's approve#Order"); with it on,
  `approve#Order` refuses an open rule and sends the approver to Sales (`SalesOrderApproval`, `SALES_APPROVAL_REQUIRED`).
  Deciding there made both fail (and `SELF_APPROVAL` refused the administrator's own order). Marble's Approve now follows that
  design exactly instead (`OrderScreens.approveState`): an order of a Sales purpose is approved through `approve#SalesOrder`,
  which decides each open rule and refuses one the user may not, so Approve is hidden then; an order with no purpose through
  `approve#Order`, hidden only when its seller's gate is on and a rule is open. No screen-only guard is left.

## What was built

**Orders**

- **Approval rules** (`Order/ApprovalRules`, a tab for `SALES_CONFIGURE`): an organization's rules one a line
  (`find#SalesApprovalPolicies`), New rule, Edit (the next version) and End with a reason (`store#SalesApprovalPolicy`), and
  Settings (`store#SalesPolicy`: sales orders wait for a Sales approval, an accepted net-terms order, the customer's PO with an
  acceptance; `store#SalesCommercialRevision`: quotes issued at commercial revisions, which Send needs). The organization is the
  one asked for, else the active one, else the user's first.
- **Their effect on Approve**: Order Detail's Approval box lists the rules a sales order waiting for approval meets
  (`get#SalesOrder`'s approval, read only when a seller of the order has an order rule in effect), each with its approver and
  state. Approve's confirmation names the rules it decides (`approve#SalesOrder` records them); Approve is not offered where
  Mantle would refuse it (`OrderScreens.approveState`, above), and the box says why; never on a quote.
- **Quotes** (an order of purpose `OrpSalesQuote` until placed: `OrderScreens.kindOf`): Find Order's queues Quote drafts and
  Quotes out (`ZmeMarbleListPresetsData.xml`, a Purpose find field, rows `QT`); on Order Detail the band with its validity and
  issue, and `template/order/QuoteActions.xml`: Propose `P` (`propose#Quote`), Send `S` (`send#Quote`, the organization's mail,
  recipients of `get#QuoteIssues`), Accept `a` (`respond#Quote` accept, their PO: places the order), Decline `X` and Withdraw `x`
  with a reason, Revise `u`, Edit `E` (`update#Quote`: name, their ref, validity); Clone `y` is `clone#Quote`. A quote's lines go
  through `store#QuoteLine` (the entry row, a row's edit, Calc) and `delete#QuoteLine` at the revision the page read; its
  approval in the Approval box (`get#Quote`'s), with Ask for approval (`request#QuoteApproval`) and Decide per rule
  (`decide#Quote`). The generic part edits, Quick items, Add part, Recurring, Close, Invoice, Email and the legacy quote
  statuses are not shown on a quote (the legacy ones stay for an order with no purpose), and Order Detail's generic transitions
  (place, close, the legacy statuses, header and part edits, lines added or closed outside the entry row, promotion codes,
  billing and shipping info, part parties, invoice, shipment) refuse one
  (`OrderScreens.refuseQuote`, `generic`), as Mantle does. Find Order's selection has no Place or Close on a quote list. Each
  verb shows where Mantle's `get#QuoteIssues` (`OrderScreens.quoteCanOf`) or `get#Quote` says the user may now. Quote drafts
  are the quotes not placed yet (a Not placed find check), never an accepted quote under change.
- **Resend confirmation** `M` (`resend#OrderConfirmation`: the stored PDF as placed, to an address of the customer or its
  contacts, an operation key of the render), on a placed sales order.
- **Shipments on the order**: a Shipments box (each with its kind, status, lines, tracking, ship and arrival dates, linked),
  counted on the summary line (`OrderScreens.shipmentsOf`, Marble's own find).
- **The billing queues are counted**: To invoice and PO to bill count, exactly and in one query, the distinct order parts of
  the delivered-not-billed view (`marble.order.OrderItemDeliveryBilling`, with the saved find's part statuses and its kind),
  kept 60 seconds as the others (`OrderQueues.queueCount`). The list itself still names the newest 5000 orders by id (round 1's
  `IN` list, past Oracle's 1000 binds: left).

**Money**

- **Bill hold and release** on Edit Invoice: Hold `h` (`hold#Invoice`: a reason of `InvoiceHoldReason`, a comment, a review
  date), Release `r` (`release#InvoiceHold` with a comment, one placed by another user), the open holds in a danger box
  (`get#InvoiceHolds`); Find Invoice's selection holds bills (a reason and comment, each row its result).
- **Credit memo application**: Credit memo `R` makes a credit linked to its issued original and capped at its total
  (`create#InvoiceCreditMemo` linkToOriginal, optionally split over the lines, an operation key; its amount what the earlier
  credits leave of the total); on the credit, Apply to the
  original `W` (`apply#InvoiceCredit`, the smaller balance unless less is entered).
- **The invoice batch**: Find Invoice's selection Send and Print, one `process#InvoiceBatch` for each organization of the
  selection, each in a transaction of its own (an organization refused leaves the others'), each invoice its result; a print's PDFs are listed after the list to download (`printedInvoice`, through
  `get#InvoiceBatchResult`).
- [Codes and keys](../docs/Codes-and-Keys.md): the keys above.

## Decisions

- A quote's verbs take the letters of the order verbs they stand in for (`P`, `S`, `a`, `x`, `X`, `u`), in a file of their
  own so the lint's static scope does not count them twice; a quote never shows the order's.
- An accepted quote is a sales order (its placed date), as Mantle's quote finds say.
- Order Detail's Credit memo is the linked credit only (on an issued invoice the user may credit); the unlinked legacy credit is
  no longer offered.
- The Sales read behind the Approval box (`get#SalesOrder`) is made only when a seller has an order rule in effect.

## Left

- **Grants:** `SALES_CONFIGURE` goes to `MarbleErpFull` (and the deprecated `MarbleErpAdmin`), added at the merge
  (`ZmeMarbleErpSetupPermissionData.xml`, seed); not Sell's, since a rule changes how every order is approved. The rule screen and its settings save only a change (an unchanged Settings
  writes no new version); its organization is one of the user's.
- Quote templates, requests for quote, a quote's own address (`update#Quote` postalContactMechId; the part's generic shipping
  box stays) and the issues' history are not ported. Send needs the seller's commercial revisions on.
- The batch sends to the billing addresses with no message of the run's own; a bill's hold release is never asked for
  (`request#HoldRelease`).
- No regression spec renders a quote (Order Detail's html render is the held order's, its qvt render the peek's); its
  conditions are tested as functions (`quoteCanOf`, `approveState`), and the quote was looked at in the terminal.

## Tests

After the reviews: mr-mantle `test/order/SalesQuoteGuard.spec.js` (new, 2 features: `place#Order`, `propose#Order` and the
batch refuse a quote, `approve#Order` refuses a draft; `cancel#Order`, `cancel#OrderPart`, a line, the part, a product, a
promotion code and an order change refused on a quote, withdraw and decline still cancelling it and ending its issue); after
the second review the Mantle set again with SalesQuoteRequests, StorelessOrderTax, CartRecovery, StoreOperations and
ShopOperations: 254 of 254; every BOSS Sales spec with PurchasingRevisions and WarehouseReceiving: 69 of 69; Marble's set
with PromoCodeWrites: 46 of 46. Before it: with the order and sales specs (OrderBatch, OrderLifecycle,
SalesOrderApproval, SalesQuoteIssue, SalesQuoteResponse, SalesQuoteDrafts, SalesQuoteApprovals, SalesPortal, SalesRecurrence,
SalesQuoteTemplates, the basic flows, purchases, returns, drop ship, the shop, sourcing, confirmations, credit and
subscriptions): 234 of 234. mr-boss SalesQuotes, SalesQuoteSend, SalesOrders, SalesApprovals, SalesSettings,
SalesOrderChanges, SalesRecurrence, SalesQuoteTemplates, PurchasingRevisions, WarehouseReceiving: 24 of 24. mr-marble
`QuoteRecords` gained a feature (a draft quote's `proposeOrder` and header edit refused, the selection's Place refused,
`quoteAct` refusing an order, `quoteCanOf` for the administrator, a reader and an order) and its checks (a reader's approval
with `canDecide` false and Approve blocked, `approveState` with and without the gate for an order of no purpose, the rule
screen's one render as a reader with no New rule or Settings, Settings saved again writing no version, the billing and quote
queues' counts equal to their lists' finds, an accepted quote under change not a draft); `MoneyRecords`' batch now sends one
invoice successfully (a billing address, the reviewed stamp), refuses one without an address and another organization's (one
batch recorded), and a bill. 44 of 44 Marble specs, 13.3 s on a machine at load 13 (7.0 s before at a quiet time); client
`BrowserSmoke` 3 of 3, 9.0 s. Lint as below.

Before the review:

- mr-marble `test/QuoteRecords.spec.js` (new, regression, 4 features, 0.3 s): a quote's Edit and a stale revision, its lines
  through `store#QuoteLine` (`OVERRIDE_REASON_REQUIRED`, not the order's reason) and `delete#QuoteLine`; Decline refused without
  a reason, Accept placing the order with its PO, Resend refused to an unchecked address; the Approval Rules screen's rule
  (refused without a reason) and settings, one html render, and a placed order's approval reading the rule; an order's
  shipments with tracking, the billing queues counted, a quote's row kind.
- `MoneyRecords` (3 features added, 0.6 s): a bill held, refused to its own holder's release, released by another with a
  comment, the selection holding a bill and refusing a customer invoice; a linked credit made and applied; the selection's Send
  through `process#InvoiceBatch`, each invoice its result. Its Edit Invoice render checks the linked credit and no Hold on a
  customer invoice. `OrderDetailActions`' html render checks Resend `M` and the Shipments box.
- With FindOrderQueues, FindWorkQueues, ListPresets, ListAccess, RecordPeek, MarbleAccess, RecordCodes: 43 of 43, 7.0 s of
  feature time. Client `BrowserSmoke`: 3 of 3, 9.2 s of 14.
- `moqui lint --screens`: no new flagged site, anchor, XSD warning or key warning (keys that never act: 0).
- Terminal snapshots at 132 x 43 and 80 x 24: Approval Rules, Find Order's quote queues, a demo quote's Order Detail, a bill's
  Edit Invoice.
