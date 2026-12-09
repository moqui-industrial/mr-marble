# MR Upgrade round 2, batch `r2tierb`: the tier B ports of orders and money

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.2 and §6.10 tier B and §11 Left's Orders and Invoices and payments
items, on branch `mru/r2tierb` of mr-marble. Every write is a Mantle service that already carried its permission and
organization rule, so mr-mantle and mr-boss are unchanged (D1: nothing of `ironstone.*`).

## What was built

**Orders**

- **Approval rules** (`Order/ApprovalRules`, a tab for `SALES_CONFIGURE`): an organization's rules one a line
  (`find#SalesApprovalPolicies`), New rule, Edit (the next version) and End with a reason (`store#SalesApprovalPolicy`), and
  Settings (`store#SalesPolicy`: sales orders wait for a Sales approval, an accepted net-terms order, the customer's PO with an
  acceptance; `store#SalesCommercialRevision`: quotes issued at commercial revisions, which Send needs). The organization is the
  one asked for, else the active one, else the user's first.
- **Their effect on Approve**: Order Detail's Approval box lists the rules a sales order waiting for approval meets
  (`get#SalesOrder`'s approval, read only when a seller of the order has an order rule in effect), each with its approver and
  state. Approve's confirmation names the rules it decides (`approve#SalesOrder` records them); Approve is not offered when an
  open rule is not the user's to decide, or the order has no Sales purpose and its seller's gate is on (`approve#Order` refuses
  it), and the box says why.
- **Quotes** (an order of purpose `OrpSalesQuote` until placed: `OrderScreens.kindOf`): Find Order's queues Quote drafts and
  Quotes out (`ZmeMarbleListPresetsData.xml`, a Purpose find field, rows `QT`); on Order Detail the band with its validity and
  issue, and `template/order/QuoteActions.xml`: Propose `P` (`propose#Quote`), Send `S` (`send#Quote`, the organization's mail,
  recipients of `get#QuoteIssues`), Accept `a` (`respond#Quote` accept, their PO: places the order), Decline `X` and Withdraw `x`
  with a reason, Revise `u`, Edit `E` (`update#Quote`: name, their ref, validity); Clone `y` is `clone#Quote`. A quote's lines go
  through `store#QuoteLine` (the entry row, a row's edit, Calc) and `delete#QuoteLine` at the revision the page read; its
  approval in the Approval box (`get#Quote`'s), with Ask for approval (`request#QuoteApproval`) and Decide per rule
  (`decide#Quote`). The generic part edits, Quick items, Add part, Recurring, Close, Invoice, Email and the legacy quote
  statuses are not shown on a quote (the legacy ones stay for an order with no purpose). Each verb shows where Mantle's
  `get#QuoteIssues` or `get#Quote` says the user may now.
- **Resend confirmation** `M` (`resend#OrderConfirmation`: the stored PDF as placed, to an address of the customer or its
  contacts, an operation key of the render), on a placed sales order.
- **Shipments on the order**: a Shipments box (each with its kind, status, lines, tracking, ship and arrival dates, linked),
  counted on the summary line (`OrderScreens.shipmentsOf`, Marble's own find).
- **The billing queues are counted**: To invoice and PO to bill count the order parts their delivered-not-billed find names,
  kept 60 seconds as the others; past 5000 orders the count reads `5000+` (`OrderQueues.queueCount`).

**Money**

- **Bill hold and release** on Edit Invoice: Hold `h` (`hold#Invoice`: a reason of `InvoiceHoldReason`, a comment, a review
  date), Release `r` (`release#InvoiceHold` with a comment, one placed by another user), the open holds in a danger box
  (`get#InvoiceHolds`); Find Invoice's selection holds bills (a reason and comment, each row its result).
- **Credit memo application**: Credit memo `R` makes a credit linked to its issued original and capped at its total
  (`create#InvoiceCreditMemo` linkToOriginal, optionally split over the lines, an operation key); on the credit, Apply to the
  original `W` (`apply#InvoiceCredit`, the smaller balance unless less is entered).
- **The invoice batch**: Find Invoice's selection Send and Print, one `process#InvoiceBatch` for each organization of the
  selection, each invoice its result; a print's PDFs are listed after the list to download (`printedInvoice`, through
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

- **Grants (for the orchestrator, r2writes' files):** no Marble group holds `SALES_CONFIGURE`, so Approval Rules is `ADMIN`'s.
  Proposed rows, in `ZmeMarbleErpSetupPermissionData.xml` (seed) and the groups' file:
  `<moqui.security.UserGroupPermission userGroupId="MarbleErpFull" userPermissionId="SALES_CONFIGURE" fromDate="0"/>`,
  `<moqui.security.CapabilityBundlePermission userGroupId="MarbleErpFull" userPermissionId="SALES_CONFIGURE" capabilityKindEnumId="CpkEdit"/>`,
  and the same two for `MarbleErpAdmin` (kept in step with Full) and, if Sell is to own its rules, `MarbleErpSell`.
- Quote templates, requests for quote, a quote's own address (`update#Quote` postalContactMechId; the part's generic shipping
  box stays) and the issues' history are not ported. Send needs the seller's commercial revisions on.
- The batch sends to the billing addresses with no message of the run's own; a bill's hold release is never asked for
  (`request#HoldRelease`).
- No regression spec renders a quote (Order Detail's html render is the held order's, its qvt render the peek's); the quote
  was looked at in the terminal.

## Tests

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
