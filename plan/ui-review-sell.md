# Marble ERP — UI review: Sell

Menu entries under `/qapps/marble`: Order (sales orders and quotes; purchase orders are on the same screens, walked by
[Buy](ui-review-buy.md)), Customer, Return and ProductStore. The inventory and activities were checked against mr-marble
`7630ed35` on December 11, 2026.

## 1. Scope and setup

[Buy](ui-review-buy.md) owns the purchase-order branches of the Order screens and supplier returns; its `BUY-` codes are
listed on the rows here. [Stock](ui-review-stock.md) owns shipments and the receipt of returned goods, [Money](ui-review-money.md)
invoices, payments and the accounting reports Order mounts, [Setup](ui-review-setup.md) the Party screens Customer mounts,
and [Shell](ui-review-shell.md) the codes, keys, quick create and BOSS's panels on these records.

- **Actors.** `marble.sell` (`MarbleErpSell`); the fixture users `odw.sell` and `odw.approver` (two Sell users of
  Ziziwork Retail, for the hold and change walks: the proposer may not approve their own proposal); `marble.full`, the one
  demo user who both opens these screens and holds `SALES_CONFIGURE`, `CREDIT_HOLD_RELEASE`, `CONTACT_ADMIN`,
  `STOCK_POLICY_MANAGE` (Stock and Setup hold some of them but open none of Sell's screens); `marble.money`, which opens
  the Return screens and settles returns (MNY-05); `marble.buy` for the side refusals (a customer return's actions, Sell's
  queues).
- **Records.** From [OrderLeadTaskFixtures](../test/acceptance/OrderLeadTaskFixtures.spec.js): `ODW_HOLD_SO` and
  `ODW_EDIT_SO` (placed sales), `ODW_CHANGE_SO` (approved sale), products `ODW_SERVICE` and `ODW_SERVICE_ADD`, and the
  terminal walks' own `ODW_TUI_HOLD_SO`, `ODW_TUI_EDIT_SO`, `ODW_TUI_CHANGE_SO`. A walk run on the review server first changes
  them: then use the terminal walks' orders or prepare new ones. From the Mantle flows: sales order 55500 (Ziziwork Retail
  Store to Joe Public, shipped and invoiced) and return 55700 against it. From Mantle's demo data: customer `CustJqp` (Joe
  Public), store `POPC_DEFAULT` (Ziziwork Retail Store) with promotions `PopcBuyGet` (codes `TEST1`, `TEST2`) and
  `PopcNewCustomer`, product `DEMO_1_1`, warehouse `ZIRET_WH`. From mr-boss's demo data: Ziziwork Industries' accounting
  preference with commercial revisions on, which Retail inherits, and Retail's two quote rules (`BOSS_SAL_APR_RETAIL_DISCOUNT`,
  a discount of 5 % or more, and `BOSS_SAL_APR_RETAIL_FREE`, a free line; each decided by a `BOSS_SALES_APPROVE` member
  other than the quote's author). Activities that change state say what to prepare.
- **References.** The browser walks [OrderHoldWalk](../test/acceptance/client/OrderHoldWalk.spec.js) and
  [OrderChangeWalk](../test/acceptance/client/OrderChangeWalk.spec.js) and their terminal twins
  [OrderHoldTerminal](../test/acceptance/client/OrderHoldTerminal.spec.js) and
  [OrderChangeTerminal](../test/acceptance/client/OrderChangeTerminal.spec.js) walk SEL-03 and SEL-04 and are their
  navigation references.

## 2. Activities

### SEL-01 — Work the order queues and act on a selection

- **Start.** `marble.sell`, no active organization; orders in several states (the fixture orders, 55500, and two
  disposable placed sales of Ziziwork Retail to Joe Public if the queues are thin).
- **Actions.** `g o` opens Find Order on sales orders, Sell's default. Read the queues and counts: To approve, Held, To
  ship, To invoice, Drafts, Recurring, Quote drafts, Quotes out; open each. Use the quick filter with an order id, the
  customer's reference and a party name. Select two placed orders and Approve; select them again and Hold (type and
  reason), then Release (comment); Close one. Export the list as CSV.
- **Expected result.** A queue's count is its list's rows; the status cell carries the hold reason and warnings; each
  selected row reports its own result; the amount column has its total; the peek opens beside the list from 1280 px.
- **Recovery.** A selection of a held and an approved order: each row its own refusal by name. Hold without a reason is
  refused. A second submit of the same Approve answers the first result. A recurring base in a selection is refused ("use
  its End on Order Detail"). As `marble.buy`, Find Order opens on purchase orders, with Held and Drafts but none of Sell's other queues; the quick
  filter finds either kind.
- **Keys.** `g o`, `f`, Up and Down, Space, Enter, `[` and `]` from an opened order.
- **Terminal.** Find Order at 132 × 43: the queues line, one line a row, the selection's buttons after the list and in
  F10, `*` selects all; at 80 × 24 the first columns, Shift+Right for the rest.

### SEL-02 — Enter a sales order with its lines and price reasons

- **Start.** `marble.sell`; Joe Public, store `POPC_DEFAULT`, products `DEMO_1_1` and another of the store.
- **Actions.** Find Order's New ▸ Sales Order (store, customer, facility, priority, delivery date), or `+` from Edit Customer
  ([Shell](ui-review-shell.md) SHL-05). Order Detail opens on the draft. Add two lines on the entry row (product, quantity,
  Enter); one at an entered price with its reason; Calc takes a line back to its calculated price; add more through Quick
  items. Open a line's Details. Edit header; add a shipping address. Place `P` from the status bar (through Place Warnings
  when it warns). Open the PDF.
- **Expected result.** The band reads kind, id, status, seller → customer, total and revision; each Enter adds a line
  and puts the cursor back on the product (in both clients); Price From says where each price came from (an entered one with its reason); Place moves the bar to Placed.
- **Recovery.** An entered price without a reason is refused by name (`PRICE_REASON_REQUIRED`); Place Warnings names what
  is missing; with the order changed in a second tab, a line edit in the first is refused (`REVISION_CHANGED`).
- **Keys.** `q`, `P`, `p`; Tab through the entry row, Enter adds.
- **Terminal.** The entry row and the lines at 132 × 43, the cursor back in the product after Add, the header three
  across; at 80 × 24 stacked label and value.

### SEL-03 — Hold an order and release it

- **Start.** `odw.sell`, `ODW_HOLD_SO` (Placed).
- **Actions.** Order Detail: Hold `h` with a type (Manual or Change) and a reason. The open hold shows in its danger box and
  in Find Order's Held queue. Release `r`: the hold and a comment. Approve `a` from the status bar, past the warnings its
  confirmation lists.
- **Expected result.** The hold lists its type, comment and who placed it; Place and Approve are absent while it is open;
  after Release the order is Placed again, then Approved.
- **Recovery.** A hold without a reason is refused by the screen; Esc in either dialog changes nothing; a Credit hold is
  released only by its holder (SEL-09); a quote offers no Hold.
- **Keys.** `h`, `r`, `a`, Enter in the dialogs.
- **Terminal.** OrderHoldTerminal's steps by hand at 132 × 43 (`h=Hold` on the key line); the action row at 80 × 24.

### SEL-04 — Change an order directly, then by a proposal

- **Start.** `odw.sell` and `odw.approver`; `ODW_EDIT_SO` (Placed: direct edit open) and `ODW_CHANGE_SO` (Approved: direct
  edit closed).
- **Actions.** On `ODW_EDIT_SO`, add `ODW_SERVICE_ADD` on the entry row at an entered price with its reason, and change a
  line's quantity in its row with a reason. On `ODW_CHANGE_SO`, Propose change `m`: a new price for line 01 with a reason.
  As `odw.approver`, open the proposal from the Changes box: lines before and after, conflicts, then Approve. As `odw.sell`,
  Apply from the preview.
- **Expected result.** The line has the new price, the revision moves on, the proposal is applied in the Changes box.
- **Recovery.** The proposer is not offered Approve of their own proposal; Refuse needs a reason; Withdraw a second
  proposal; Apply after the order changed in another tab is refused (`STALE_ORDER`). On an order with shipped lines
  (55500, if offered) the preview names the conflict.
- **Keys.** `m`, Enter.
- **Terminal.** OrderChangeTerminal's steps at 132 × 43; after a proposal is saved its answer reopens the dialog on the
  proposal, as in the browser.

### SEL-05 — Approve an order under the approval rules

- **Start.** `marble.full` for Ziziwork Retail; `marble.sell`; a disposable placed sale of Retail to Joe Public that the
  rule will catch. The rule changes every Retail order's approval: run this alone and undo it after.
- **Actions.** As `marble.full`, Order › Approval Rules (Retail's two BOSS quote rules are listed already): New rule (with its reason) and Settings (sales orders wait for a
  Sales approval). As `marble.sell`, open the order: the Approval box lists each rule, its approver and state; Approve `a`,
  whose confirmation names the rules it decides. As `marble.full`, End the rule with a reason and turn the setting off.
- **Expected result.** Approve records the rules' decisions; where the user may not decide a rule, Approve is absent and
  the box says why.
- **Recovery.** A new rule without a reason is refused; Settings saved unchanged writes no version. `marble.sell` has no
  Approval Rules tab and, through the box's Rules link, reads the rules with no New rule, Settings, Edit or End.
- **Keys.** `a`; Enter submits the dialogs.
- **Terminal.** Approval Rules and the Approval box at 132 × 43; the rules list at 80 × 24.

### SEL-06 — Quote a customer and turn the quote into an order

- **Start.** `marble.sell`; Joe Public. Quotes issued at commercial revisions, which Send needs, are on for Retail by
  inheritance from Ziziwork Industries (mr-boss's demo data). Keep lines at their calculated prices: a discount of 5 % or
  more or a free line meets a BOSS quote rule that only a `BOSS_SALES_APPROVE` member who did not write the quote decides,
  and `marble.sell` is not one.
- **Actions.** Find Order's New ▸ Quote. On Order Detail: the quote's band; lines on the entry row; Edit `E` (name, their
  reference, a validity in the future, which Send needs); Propose `P`; Send `S` to the recipients offered; Accept `a` with
  their PO. Clone `y` a second quote, Propose and Send it, then Decline `X` with a reason. On a third, Propose, Revise `u`
  (back to a draft), Propose again, then Withdraw `x`. Watch Quote drafts and Quotes out.
- **Expected result.** Accept places the order, which leaves the quote queues; the sent quote's PDF is stored.
- **Recovery.** Decline and Withdraw without a reason are refused; Accept and Decline are not offered before a send; a
  stale line edit is refused; a quote shows none of an order's Hold, Close, Invoice, Quick items or Recurring, and the quote
  queues' selection has no Place or Close. A line discounted 5 % or more: the Approval box names the BOSS rule and Send
  waits for its approver. As `marble.full`, Retail's Settings › quotes issued at commercial revisions is refused
  (`PREFERENCE_INHERITED`: it is Ziziwork Industries' preference); with revisions off, Send is not shown.
- **Keys.** `P`, `S`, `a`, `X`, `x`, `u`, `E`, `y`.
- **Terminal.** A quote's Order Detail at 132 × 43 (its keys on the key line) and 80 × 24.

### SEL-07 — Make a sale recurring and run its schedule

- **Start.** `marble.sell`; an approved sale not yet recurring (a disposable one of Retail to Joe Public).
- **Actions.** Recurring (a dialog, no key): monthly on a day, an hour and zone, a from date; the base opens with its
  Recurrence box. Make now `P` opens the order made. Pause `h` with a reason, Resume `r`, Schedule `E`, End `x` with a reason.
  Find Order's Recurring queue lists the base.
- **Expected result.** The source order keeps no cadence and ships and bills as before; the base shows only its schedule's
  actions.
- **Recovery.** A second Make now answers the same order; Pause without a reason is refused; Resume on a stale page is
  refused (`REVISION_CHANGED`); Bill each order is Money's (`RECEIVABLE_EDIT`): note how Sell is told.
- **Keys.** `P`, `h`, `r`, `E`, `x`.
- **Terminal.** A base's Order Detail at 132 × 43 (Pause, Schedule, End on the key line); the Recurring queue.

### SEL-08 — Ship, bill and confirm a sale from its record

- **Start.** `marble.sell`; a disposable approved sale of `DEMO_1_1` from `ZIRET_WH` to Joe Public with an address and a
  shipping method; order 55500 for reading.
- **Actions.** Shipment `d`; the Shipments box (kind, status, tracking) and its link to Shipment Detail (Stock's route,
  which Sell does not open: expect the link disabled or refused with a reason, and note which).
  Invoice `i`. Resend confirmation `M` to one of the customer's addresses; Email `l`; PDF `p`; Audit `z`. Close `x` the rest.
  On 55500, read the summary line and open each side box.
- **Expected result.** The summary line's counts match the boxes; Resend sends the stored PDF as placed; boxes open as the
  user left them.
- **Recovery.** Resend to an address not the customer's is refused; a second Resend of the page answers the first. Close
  asks; so does Approve when it has warnings or decides rules, and the status bar when Send is among its moves; Place
  never asks.
- **Keys.** `d`, `i`, `M`, `l`, `p`, `z`, `x`.
- **Terminal.** The action row and the closed boxes at 132 × 43 and 80 × 24.

### SEL-09 — Set a customer's credit limit and release a credit hold

- **Start.** `marble.full` and `marble.sell`; Joe Public with Ziziwork Retail.
- **Actions.** As `marble.full`, Edit Customer `CustJqp`, organization Retail: Credit limit `T` to 1.00, When over "Hold
  the order" (the default), with a reason. As
  `marble.sell`, approve a disposable placed sale of Joe Public: it is held for credit; Edit Customer's band warns of it and
  of the limit. As `marble.full`, Release credit hold `r` (the order, a reason, an optional expiry); read Financial Info's
  aging. Clear the limit with a reason (Joe Public had no credit policy before).
- **Expected result.** The decision is recorded with its reason and the order leaves Held.
- **Recovery.** `marble.sell` sees the credit with no Credit limit or Release credit hold, and on the order no Release of the
  Credit hold; a limit without a reason is refused. Note who is offered Statement PDF `p`.
- **Keys.** `T`, `r`, `p`.
- **Terminal.** Edit Customer at 132 × 43, the credit band and holds box; 80 × 24.

### SEL-10 — Find and create customers and settle a duplicate

- **Start.** `marble.sell`; `marble.full` (`CONTACT_ADMIN`) for Not a duplicate.
- **Actions.** `g c`: Find Customer with its queues (possible duplicates, hidden) and quick filter. New ▸ Person Customer
  with Joe Public's name and email. On the new customer: contact information, Find Duplicates `D` (what matched), Compare
  with `CustJqp`, Check again. As `marble.full`, Not a duplicate with a comment, then Undo. Open Customer Data.
- **Expected result.** The pair is found and compared side by side; Not a duplicate takes it out of the matches and lists it
  with Undo.
- **Recovery.** `marble.sell` sees the merge refusal in the row, with no Merge and no Not a duplicate: Mantle admits a
  Sales merger only with `SALES_TEAM_MANAGE` or `SALES_CONFIGURE`, which Sell lacks. Find Customer's create has no duplicate check (left). A role of an internal organization is refused.
- **Keys.** `g c`, `D`, Enter.
- **Terminal.** Find Customer and Find Duplicates at 132 × 43.

### SEL-11 — Draft, activate, renew and end a customer agreement

- **Start.** `marble.sell` (`SALES_AGREEMENT_EDIT`), Joe Public, Ziziwork Retail.
- **Actions.** Customer › Agreements for `CustJqp`: New Agreement (Sales). On Edit Agreement read To activate; Add party `H`
  (a signer), Add item `L` with its negotiated price, Add term `T`; Activate `a`; Renew `y` (a draft copy opens); Edit `E`;
  End `x` with a reason.
- **Expected result.** To activate empties as the needs are met; the agreement is Active; the renewal is linked both ways.
- **Recovery.** Activate before a party is refused (`PARTIES_REQUIRED`); End without a reason is refused; a stale page is
  refused; New offers customer agreement types only; a purchase agreement is read only to Sell. `marble.setup` on Party ›
  Agreements reads it as kept by Sales ([Setup](ui-review-setup.md)'s route).
- **Keys.** `a`, `y`, `E`, `x`, `L`, `H`, `T`.
- **Terminal.** Find and Edit Agreement at 132 × 43.

### SEL-12 — Take a return from a sale, authorize it and settle it

- **Start.** `marble.sell`; order 55500 (return 55700 already claims some of its lines); `marble.money` to settle (MNY-05);
  `marble.buy` for the side refusal. For the settlement branch, `john.doe` sets `returnSettlementRequired` Y on Ziziwork
  Industries' accounting preference beforehand and restores it after: it changes every Ziziwork return (approval then only
  makes the return shipment, and credit comes only from Settle).
- **Actions.** Order Detail 55500 › Return…: each line's ordered, shipped, invoiced, on other returns and left; a quantity,
  reason and remedy per line; Request. On Edit Return: the lines on the page; Authorize `a` with a reason; RMA `p`; Email RMA
  `l`; Return label `t`; Close remainder `C`. On a second return, Cancel `x` with a reason. Once Stock has received the goods,
  as `marble.money`, Settle `A`: the preview, then settle (MNY-05). On Find Return: the queues (to authorize, awaiting goods, to settle), the selection's
  Request, Approve and Cancel, New ▸ Customer Return and Customer Return from a Sale, and Add From Orders on an open return.
- **Expected result.** The ceilings bound each line; the RMA is stored on authorization; settlement shows credit, refund and
  replacement with their caps.
- **Recovery.** A quantity over what is left is refused (`QUANTITY_EXCEEDS_ELIGIBLE`) and nothing is made; Request twice
  answers the first; authorized lines are read only; the selection's Approve without a policy points to Edit Return;
  `marble.buy` sees none of a customer return's actions. `marble.sell` is never offered Settle: its preview needs a
  receivable or accounting read Sell does not hold; Money settles, customer and supplier returns alike (the user's call,
  Dec 11). With the preference off, Settle is not shown to anyone
  (`RETURN_SETTLEMENT_OFF`).
- **Keys.** `a`, `p`, `l`, `t`, `C`, `x`, `O` (Decide exception, when one is open), `A`, `z`.
- **Terminal.** Edit Return at 132 × 43, the Settle review inside its dialog; New Return at 80 × 24.

### SEL-13 — Set up a store and check its checkout

- **Start.** `marble.sell` (`COMMERCE_STORE_EDIT`), store `POPC_DEFAULT`; `marble.full` for the reservation settings.
- **Actions.** Palette "Find stores", open `POPC_DEFAULT`. On Edit Product Store change a policy field with a reason and
  Save; Add Shipping Option; Remove an option with its reason; Audit log `z`; Clone `y` to a new store. Walk the tabs:
  Categories, Emails, Facilities, Parties, Settings (Select and Enter Store Setting). On the Checkout tab: the readiness
  findings, Add Rate, End a rate with a reason, the shipping simulator, the tax preview, the history.
- **Expected result.** Each save records its reason; an end dates the row; the previews write nothing.
- **Recovery.** A policy field without a reason and a stale page are refused; `marble.sell` reads the reservation settings,
  which `marble.full` changes; a setting value refused, then saved; another organization's facility or category refused; a
  simulator refusal reads as a refusal, not as nothing found.
- **Keys.** `y`, `z`; Enter in the dialogs.
- **Terminal.** Edit Product Store and the Checkout tab at 132 × 43; the store at 80 × 24.

### SEL-14 — Run a promotion and issue a batch of codes

- **Start.** `marble.sell` (`COMMERCE_PROMOTION_EDIT`); `POPC_DEFAULT`, `PopcBuyGet` with `TEST1` (for Joe Public) and
  `TEST2`.
- **Actions.** Store › Promotion: Find Promotion; Edit Promotion `PopcBuyGet`: a parameter changed with its reason, Add
  Product, the Redemptions box. Promo Code: Edit Promo Code `TEST1` (its parties, Add Promo Code Party, Redemptions).
  Find Promo Code › Generate codes `G`: how many, a prefix, the random part, dates and limits; Preview; Make `A`.
- **Expected result.** The preview shows sample codes and collisions; Make makes the batch and lists it.
- **Recovery.** A second Make answers the same batch; a prefix that collides (`TEST`) is named; a promotion ends by its thru
  date, never deleted; a code's usage is on its own record (left).
- **Keys.** `G`, `A`.
- **Terminal.** Generate Codes with its preview at 132 × 43.

### SEL-S — Supporting inspection

- Order Detail's dialogs not walked above: Add Part, Edit Part, Add Party, Close Part, Add Payment, New Credit Card, Update,
  Gateway Authorize, Gateway History, Update Address, Add Product Item, Add Other Item, Reserve, a line's Return, Add Promo
  Code, Add Note, Edit Note, Add Attachment, Edit Attachment, Add Part to Shipment; its plain HTML and its vuet render.
- Order Items with its EditItem, ItemReserve and ReturnItem (linked when an order has more lines than the page), the Quick
  Items tab route, and Order Detail's ReturnItem (no fitting demo record was found before: say what was prepared).
- The reports in Find Order's Reports menu: Sales Analysis (Show SQL), Sales Summary (Summary Options; its qvt, tui and vuet
  renders) and Issued and Invoiced, each as `marble.sell`.
- Customer's ExpiredContactOther, ExpiredPostal, UpdatePaymentMethodInfo and Financial Info; Edit Agreement's documents (Add
  Content, Edit Content) and, on an agreement of another type, its direct-edit dialogs (read only to Sell); Return's
  EditReturnItems.
- The store tabs' dialogs not walked in SEL-13 (New Store, Add Store Category, New Store Email, New Store Facility, New Store
  Party, Add Shipping Gateway, Add Payment Gateway, Add Store Data Document).

## 3. Screen and mount inventory

Routes are relative to `/qapps/marble`. Dialogs are checked for their opening control, focus, validation, cancel and
return.

### Order · SEL-01 to SEL-09, SEL-12, BUY-01 to BUY-06, BUY-10

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Order` | [Order.xml](../screen/SimpleScreens/Order.xml) | SEL-01 (opens Find Order) |
| `Order/ApprovalRules` | [ApprovalRules.xml](../screen/SimpleScreens/Order/ApprovalRules.xml) | SEL-05, SEL-06 (Settings) · Dialogs — New rule, Settings, Edit, End · a tab only for `SALES_CONFIGURE` |
| `Order/FindOrder` | [FindOrder.xml](../screen/SimpleScreens/Order/FindOrder.xml) | SEL-01, SEL-02, SEL-06, SEL-07, BUY-01, BUY-02, BUY-04, BUY-06, SHL-04 · Dialogs — Sales Order, Quote, Purchase Order · Templates — FacilityTransitions.xml, PartyForms.xml, ProductTransitions.xml |
| `Order/OrderDetail` | [OrderDetail.xml](../screen/SimpleScreens/Order/OrderDetail.xml) | SEL-02 to SEL-09, SEL-12, BUY-01 to BUY-05, BUY-10, STK-01, SHL-03, SHL-04, SHL-09, SEL-S · Dialogs — Place Warnings, Hold, Release, Acknowledgement, Close, Email, Resend confirmation, Audit, Propose change, Quick items, Add Part, Recurring, Edit header, Decide, Add Part to Shipment, Edit Part, Add Party, Close Part, Add Payment, New Credit Card, Update, Gateway Authorize, Gateway History, Add Shipping Address, Update Address, Add Product Item, Add Other Item, Details, Promise, Reserve, Return, Add Promo Code, Add Note, Edit Note, Add Attachment, Edit Attachment · Render modes — html, qvt, tui, vuet · Templates — FacilityTransitions.xml, QuoteActions.xml, RecurrenceActions.xml, PartyForms.xml, ProductTransitions.xml · Requires — orderId |
| `Order/OrderDetail/EditItem` | [EditItem.xml](../screen/SimpleScreens/Order/OrderDetail/EditItem.xml) | SEL-02 (a line's Details) · Templates — ProductTransitions.xml · Requires — orderId, orderItemSeqId |
| `Order/OrderDetail/ItemReserve` | [ItemReserve.xml](../screen/SimpleScreens/Order/OrderDetail/ItemReserve.xml) | SEL-S · Templates — ProductTransitions.xml · Requires — orderId, orderItemSeqId |
| `Order/OrderDetail/PromiseItem` | [PromiseItem.xml](../screen/SimpleScreens/Order/OrderDetail/PromiseItem.xml) | BUY-04 · Requires — orderId, orderItemSeqId |
| `Order/OrderDetail/ProposeChange` | [ProposeChange.xml](../screen/SimpleScreens/Order/OrderDetail/ProposeChange.xml) | SEL-04 · Requires — orderId |
| `Order/OrderDetail/ReturnItem` | [ReturnItem.xml](../screen/SimpleScreens/Order/OrderDetail/ReturnItem.xml) | SEL-S · Requires — orderId, orderItemSeqId |
| `Order/OrderDetail/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdateContactInfo.xml) | SEL-02 (shipping address) · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Order/OrderDetail/UpdatePaymentMethodInfo` | [UpdatePaymentMethodInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdatePaymentMethodInfo.xml) | SEL-S · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Order/OrderDetail/QuickItems` | [QuickItems.xml](../screen/SimpleScreens/Order/QuickItems.xml) | SEL-02 (Quick items) · Requires — orderId |
| `Order/OrderItems` | [OrderItems.xml](../screen/SimpleScreens/Order/OrderItems.xml) | SEL-S · Dialogs — Add Product Item, Add Other Item, Reserve Assets, Return, Edit · Templates — ProductTransitions.xml · Requires — orderId |
| `Order/OrderItems/EditItem` | [EditItem.xml](../screen/SimpleScreens/Order/OrderDetail/EditItem.xml) | SEL-S · a mount of Order Detail's file · Requires — orderId, orderItemSeqId |
| `Order/OrderItems/ItemReserve` | [ItemReserve.xml](../screen/SimpleScreens/Order/OrderDetail/ItemReserve.xml) | SEL-S · a mount of Order Detail's file · Requires — orderId, orderItemSeqId |
| `Order/OrderItems/ReturnItem` | [ReturnItem.xml](../screen/SimpleScreens/Order/OrderDetail/ReturnItem.xml) | SEL-S · a mount of Order Detail's file · Requires — orderId, orderItemSeqId |
| `Order/PrintOrder` | [PrintOrder.xml](../screen/SimpleScreens/Order/PrintOrder.xml) | SEL-02, BUY-02 (PDF) · Render modes — html-print · Requires — orderId |
| `Order/QuickItems` | [QuickItems.xml](../screen/SimpleScreens/Order/QuickItems.xml) | SEL-S (the tab, out of the menu) · Requires — orderId |
| `Order/OrderIssuedInvoiced` | [OrderIssuedInvoiced.xml](../screen/SimpleScreens/Accounting/Reports/OrderIssuedInvoiced.xml) | SEL-S · a mount of Accounting's report · Templates — PartyForms.xml, ProductTransitions.xml |
| `Order/SalesAnalysis` | [SalesAnalysis.xml](../screen/SimpleScreens/Accounting/Reports/SalesAnalysis.xml) | SEL-S · a mount of Accounting's report · Dialogs — Show SQL · Templates — PartyForms.xml, ProductTransitions.xml |
| `Order/SalesSummary` | [SalesSummary.xml](../screen/SimpleScreens/Accounting/Reports/SalesSummary.xml) | SEL-S · a mount of Accounting's report · Dialogs — Summary Options · Render modes — html, qvt, tui, vuet · Templates — PartyForms.xml, ProductTransitions.xml |

### Customer · SEL-09, SEL-10, SEL-11

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Customer` | [Customer.xml](../screen/SimpleScreens/Customer.xml) | SEL-10 (opens Find Customer) |
| `Customer/CustomerData` | [CustomerData.xml](../screen/SimpleScreens/Customer/CustomerData.xml) | SEL-10 · Templates — PartyForms.xml |
| `Customer/EditCustomer` | [EditCustomer.xml](../screen/SimpleScreens/Customer/EditCustomer.xml) | SEL-09, SEL-10, SHL-05, SHL-09 · Dialogs — Credit limit, Release credit hold, Find Duplicates · Templates — PartyForms.xml · Requires — partyId |
| `Customer/EditCustomer/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdateContactInfo.xml) | SEL-10 · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Customer/EditCustomer/ExpiredContactOther` | [ExpiredContactOther.xml](../screen/SimpleScreens/Party/EditParty/ExpiredContactOther.xml) | SEL-S · a mount of Party's file · Requires — partyId |
| `Customer/EditCustomer/ExpiredPostal` | [ExpiredPostal.xml](../screen/SimpleScreens/Party/EditParty/ExpiredPostal.xml) | SEL-S · a mount of Party's file · Requires — partyId |
| `Customer/EditCustomer/UpdatePaymentMethodInfo` | [UpdatePaymentMethodInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdatePaymentMethodInfo.xml) | SEL-S · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Customer/EditCustomer/FindDuplicates` | [FindDuplicates.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates.xml) | SEL-10, SET-09 · a mount of Party's file · Dialogs — Compare, Not a duplicate · Requires — partyId |
| `Customer/EditCustomer/FindDuplicates/Compare` | [Compare.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates/Compare.xml) | SEL-10 · a mount of Party's file · Requires — partyId, otherPartyId |
| `Customer/FindCustomer` | [FindCustomer.xml](../screen/SimpleScreens/Customer/FindCustomer.xml) | SEL-10, SHL-04 · Dialogs — Person Customer, Sales Account (Organization Customer), Sales Contact · Templates — PartyForms.xml, PartyTransitions.xml |
| `Customer/FinancialInfo` | [FinancialInfo.xml](../screen/SimpleScreens/Party/FinancialInfo.xml) | SEL-09 (aging, as Full), SEL-S · a mount of Party's file (Money's is `Accounting/PartyFinancialInfo`, MNY-06) · Requires — partyId |
| `Customer/PartyAgreements` | [PartyAgreements.xml](../screen/SimpleScreens/Party/PartyAgreements.xml) | SEL-11 · a mount of Party's file · Requires — partyId |
| `Customer/PartyAgreements/EditAgreement` | [EditAgreement.xml](../screen/SimpleScreens/Party/PartyAgreements/EditAgreement.xml) | SEL-11 · a mount of Party's file · Dialogs — Activate, Renew, Edit, End, Add item, Price, Add party, Add term; SEL-S: Add Settlement Term, Add Other Term, Add Agreement Item (another type's direct edit), Add Content, Edit Content · Templates — ProductTransitions.xml · Requires — agreementId |
| `Customer/PartyAgreements/FindAgreement` | [FindAgreement.xml](../screen/SimpleScreens/Party/PartyAgreements/FindAgreement.xml) | SEL-11 · a mount of Party's file · Dialogs — New Agreement · Templates — PartyForms.xml · Requires — partyId |

### Return · SEL-12, BUY-10, MNY-05

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Return` | [Return.xml](../screen/SimpleScreens/Return.xml) | SEL-12 (opens Find Return) |
| `Return/AddOrderItems` | [AddOrderItems.xml](../screen/SimpleScreens/Return/AddOrderItems.xml) | SEL-12 (Add From Orders) · Requires — returnId |
| `Return/EditReturn` | [EditReturn.xml](../screen/SimpleScreens/Return/EditReturn.xml) | SEL-12, BUY-10, MNY-05 (Settle), STK-S, SHL-09 · Dialogs — Authorize, Decide exception, Cancel, Close remainder, Email RMA, Return label, Settle, Audit log · Requires — returnId |
| `Return/EditReturnItems` | [EditReturnItems.xml](../screen/SimpleScreens/Return/EditReturnItems.xml) | SEL-12 (its lines, on Edit Return), SEL-S · Requires — returnId |
| `Return/FindReturn` | [FindReturn.xml](../screen/SimpleScreens/Return/FindReturn.xml) | SEL-12, BUY-10, MNY-05 (To settle), SHL-04 · Dialogs — Customer Return, Customer Return from a Sale, Supplier Return · Templates — FacilityTransitions.xml, PartyForms.xml |
| `Return/NewReturn` | [NewReturn.xml](../screen/SimpleScreens/Return/NewReturn.xml) | SEL-12 · Requires — orderId |

### ProductStore · SEL-13, SEL-14

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `ProductStore` | [ProductStore.xml](../screen/SimpleScreens/ProductStore.xml) | SEL-13 (opens Find Product Store) |
| `ProductStore/EditProductStore` | [EditProductStore.xml](../screen/SimpleScreens/ProductStore/EditProductStore.xml) | SEL-13 · Dialogs — Clone, Audit log, Add Shipping Option, Remove, Add Shipping Gateway, Add Payment Gateway, Add Store Data Document · Templates — FacilityTransitions.xml · Requires — productStoreId |
| `ProductStore/FindProductStore` | [FindProductStore.xml](../screen/SimpleScreens/ProductStore/FindProductStore.xml) | SEL-13, SEL-S · Dialogs — New Store |
| `ProductStore/FindProductStoreCategory` | [FindProductStoreCategory.xml](../screen/SimpleScreens/ProductStore/FindProductStoreCategory.xml) | SEL-13 · Dialogs — Add Store Category · Templates — ProductTransitions.xml · Requires — productStoreId |
| `ProductStore/FindProductStoreEmails` | [FindProductStoreEmails.xml](../screen/SimpleScreens/ProductStore/FindProductStoreEmails.xml) | SEL-13 · Dialogs — New Store Email · Requires — productStoreId |
| `ProductStore/FindProductStoreFacility` | [FindProductStoreFacility.xml](../screen/SimpleScreens/ProductStore/FindProductStoreFacility.xml) | SEL-13 · Dialogs — New Store Facility · Requires — productStoreId |
| `ProductStore/FindProductStoreParty` | [FindProductStoreParty.xml](../screen/SimpleScreens/ProductStore/FindProductStoreParty.xml) | SEL-13 · Dialogs — New Store Party · Templates — PartyForms.xml · Requires — productStoreId |
| `ProductStore/FindProductStoreSettings` | [FindProductStoreSettings.xml](../screen/SimpleScreens/ProductStore/FindProductStoreSettings.xml) | SEL-13 · Dialogs — Select Store Setting, Enter Store Setting · Templates — BasicTransitions.xml · Requires — productStoreId |
| `ProductStore/Promotion` | [Promotion.xml](../screen/SimpleScreens/ProductStore/Promotion.xml) | SEL-14 · Requires — productStoreId |
| `ProductStore/Promotion/EditPromotion` | [EditPromotion.xml](../screen/SimpleScreens/ProductStore/Promotion/EditPromotion.xml) | SEL-14 · Dialogs — Add Product · Templates — ProductTransitions.xml, PromotionUses.xml · Requires — productStoreId, storePromotionId |
| `ProductStore/Promotion/FindPromotion` | [FindPromotion.xml](../screen/SimpleScreens/ProductStore/Promotion/FindPromotion.xml) | SEL-14 · Dialogs — New Store Promotion · Requires — productStoreId |
| `ProductStore/Promotion/PromoCode` | [PromoCode.xml](../screen/SimpleScreens/ProductStore/Promotion/PromoCode.xml) | SEL-14 · Requires — productStoreId, storePromotionId |
| `ProductStore/Promotion/PromoCode/EditPromoCode` | [EditPromoCode.xml](../screen/SimpleScreens/ProductStore/Promotion/PromoCode/EditPromoCode.xml) | SEL-14 · Dialogs — Add Promo Code Party · Templates — PartyForms.xml, PromotionUses.xml · Requires — productStoreId, storePromotionId, promoCodeId |
| `ProductStore/Promotion/PromoCode/FindPromoCode` | [FindPromoCode.xml](../screen/SimpleScreens/ProductStore/Promotion/PromoCode/FindPromoCode.xml) | SEL-14 · Dialogs — New Promo Code · Requires — productStoreId, storePromotionId |
| `ProductStore/Promotion/PromoCode/GenerateCodes` | [GenerateCodes.xml](../screen/SimpleScreens/ProductStore/Promotion/PromoCode/GenerateCodes.xml) | SEL-14 · Requires — productStoreId, storePromotionId |
| `ProductStore/StoreCheckout` | [StoreCheckout.xml](../screen/SimpleScreens/ProductStore/StoreCheckout.xml) | SEL-13 · Dialogs — Add Rate, End · Requires — productStoreId |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | Order, Return, ProductStore |
| [PartyForms.xml](../template/party/PartyForms.xml) | Order, Customer, Return, ProductStore |
| [ProductTransitions.xml](../template/product/ProductTransitions.xml) | Order, Customer (agreements), ProductStore |
| [QuoteActions.xml](../template/order/QuoteActions.xml) | Order (a quote's actions) |
| [RecurrenceActions.xml](../template/order/RecurrenceActions.xml) | Order (a recurring base's actions) |
| [PartyTransitions.xml](../template/party/PartyTransitions.xml) | Customer |
| [PromotionUses.xml](../template/product/PromotionUses.xml) | ProductStore (Redemptions) |
| [BasicTransitions.xml](../../../base/webroot/template/screen/BasicTransitions.xml) | ProductStore (settings) |

### Reconciliation

Every screen file under Order, Customer, Return and ProductStore is reached by a route above; none is in the unreached
list.

## 4. Verification and design reconciliation

| Spec | Covers | Does not cover |
| --- | --- | --- |
| [OrderDetailActions](../test/OrderDetailActions.spec.js) (regression) | Hold with type and reason, Release, Approve through the bar; a price without a reason refused; the entry row's line; the three creates' purposes; one html render of a held order | The dialogs in a client, keys, the proposal |
| [FindOrderQueues](../test/FindOrderQueues.spec.js), [ListAccess](../test/ListAccess.spec.js) (regression) | The queues' conditions and counts, the quick filter, Hold's post; each side's actions and Sell's default find | The selection's per-row results as seen, peek |
| [QuoteRecords](../test/QuoteRecords.spec.js), [SellRecords](../test/SellRecords.spec.js) (regression) | A quote's lines and verbs, the rule screen as a reader; recurring bases, the acknowledgement, customer agreements | No regression spec renders a quote; any client |
| [PartyReturnRecords](../test/PartyReturnRecords.spec.js), [PartyDuplicates](../test/PartyDuplicates.spec.js) (regression) | Return ceilings, a credit hold's release; Money offered Settle on an authorized customer return and no side action or header update (mr-mantle ReturnPolicies has the side rule of the legacy writes); duplicates under Edit Customer, Not a duplicate and Undo | Edit Return's dialogs in a client, settling, the RMA; Sell's render of Edit Return (the html sweep's) |
| [PromoCodeWrites](../test/PromoCodeWrites.spec.js), [CatalogTierC](../test/CatalogTierC.spec.js) (regression) | Promotion code writes; a code batch made once; one qvt render of the Checkout tab | Edit Product Store's saves and tabs in a client |
| [OrderHoldWalk](../test/acceptance/client/OrderHoldWalk.spec.js), [OrderHoldTerminal](../test/acceptance/client/OrderHoldTerminal.spec.js) (acceptance) | SEL-03 in Chromium and at 132 × 43 | The recovery branches, 80 × 24, the Held queue |
| [OrderChangeWalk](../test/acceptance/client/OrderChangeWalk.spec.js), [OrderChangeTerminal](../test/acceptance/client/OrderChangeTerminal.spec.js) (acceptance) | SEL-04's line, proposal, second approver and apply | Refuse, Withdraw, the stale branch, conflicts |
| [OrderToCash](../test/acceptance/client/OrderToCash.spec.js) (acceptance) | The order-to-cash load script, as `john.doe` | A Sell user's view; the record layout |
| [FindScreens](../test/acceptance/client/FindScreens.spec.js), [SimpleScreensRender](../test/acceptance/SimpleScreensRender.spec.js) (acceptance sweeps) | Every find in Chromium; the html render of these screens, PromiseItem, Customer › Agreements, the Checkout tab, Generate Codes | Any action |

| Design-only candidate ([MR-Upgrade](MR-Upgrade.md) §11 Left and the notes) | Disposition |
| --- | --- |
| Sales' recurrence list and subscriptions; a base's lines edited in Marble | Left ([impl-r3-sell](impl-r3-sell.md)) |
| Agreement templates, print, connections and history | Left |
| Quote templates, requests for quote, a quote's own address, the issues' history | Left ([impl-r2-tierb](impl-r2-tierb.md)) |
| A quote's Send needs the seller's commercial revisions on; `SALES_CONFIGURE` Full's alone | Decided; kept. Retail inherits the setting from Ziziwork Industries, so its own Settings refuse it (SEL-06) |
| A return's settlement needs a receivable or accounting read, so no Sell user settles, and Money, which may, cannot open Return | Built Dec 11: Money is granted the Return screens and settles there, customer and supplier returns alike (decided Dec 11; MNY-05); Sell keeps taking and authorizing returns. Mantle's legacy writes (create#Return, the item services, the return shipment) now take a person's call only from the return's side or a receiver of its facility, and the screens offer them to the side alone ([impl-d11-rest](impl-d11-rest.md)) |
| The entry row's cursor after its own submit and the terminal reopening a dialog after a proposal is saved | Built by the framework since [impl-orders](impl-orders.md)' Left note (focus after a submit in both clients; `_openDialog` in an answer): SEL-02 and SEL-04 expect both. impl-orders' note and OrderChangeWalk's header comment are stale |
| Approve's warning color on the status bar; `status-bar@confirm` typed boolean in the XSD | Left; framework ([impl-r2-adopt](impl-r2-adopt.md)) |
| Return exceptions asked again, the return label request and receipt by box | Left; Warehouse's ([impl-parties](impl-parties.md)) |
| Find Return's Approve without a policy refused; an authorized customer return's lines read only | Decided; kept |
| A duplicate check on Find Customer's create | Left (§6.5 asks it for suppliers) |
| `_openDialog` links (Settle's credit-without-receipt preview) not checked in the browser | Left; SEL-12 records it |
| The store's checkout policy and tax settings not edited; a code's usage not a column of Find Promo Code; a store party in a role other than staff a direct write after Mantle's check | Left ([impl-r3-catalog](impl-r3-catalog.md)) |
| Find Order's list names the newest 5000 orders by id | Left ([impl-r2-tierb](impl-r2-tierb.md)) |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| SEL-01 — Work the order queues and act on a selection | exercised / blocked | As Sell, keyboard g o reached Find Order; To approve and its fast filter were exercised. The main queue controls were also inspected as Buy. Selection actions, repeat confirmation and CSV remain open. [Sell queues](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-01-order-queues.png), [filtered queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-01-to-approve-fast-filter.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-01-terminal-screen.json) [Dark at 1280 × 800](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-01-order-queues-1280-dark.png). **Round two.** Reopened Held in SSH with one matching row, BOSS_CS_SO_HELD. Curl retrieved the same row and total in a 199-byte CSV. The selection controls appeared in SSH, while two-order selection and replay remain. [Held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-01-held-queue-recheck.json), [curl receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-01-held-order-export.csv.json), [CSV](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-01-held-order-export.csv), [selection controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-01-terminal-selection-controls.json) **Round three.** Batch approval succeeded on 100260 and 100261. An empty batch hold reason was refused. Reasoned Hold and Release returned per-row results, and Close selected opened confirmation. Confirmed Close, mixed eligible and ineligible rows, action replay and reconciliation of the remaining queues are open. [batch approval](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-01-batch-approve.json), [batch hold and reason](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-01-batch-hold.json), [batch release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-01-batch-release.json), [Close confirmation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-01-batch-closed.json) **Round four.** Sell opened all eight terminal queues and the displayed totals agreed with the results. Buy defaulted to Purchase and showed Held, Drafts and PO queues. The queue regressions checked the three filter fields, totals and per-order results. OrderBatch passed the mixed-ineligibility and Close permission branches. Automatic approval review rejected the attempted live Close sequence and it did not run. [To approve](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-01-queue-approve.json), [Recurring](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-01-queue-recur.json), [Quotes out](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-01-queue-quote_out.json), [Buy queues](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-01-buy-queue-default.json), [order regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/order-regressions.log), [queue, returns and checkout regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/remaining-branch-regressions.log), [automatic approval review](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/approval-blockers.md) |
| SEL-02 — Enter a sales order with its lines and price reasons | exercised / pass | Quick Create from Joe Public prefilled the customer and created Retail sales order 100153. Added two DEMO_1_1 at 42.00 each with a price reason, then placed it through Place Warnings. The second entry, shipping details and remaining recovery cases are open. [customer prefill](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-02-sales-joe-prefill.png), [priced line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-02-sale-with-price-reason.png), [placed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-02-placed-sale.png) **Round two.** Curl retrieved the placed order PDF. On disposable draft 100210, a $99 line without its reason returned PRICE_REASON_REQUIRED. Adding the reason saved the line and returned focus to Product. Saved the draft header name and opened Add Shipping Address. Quick items opened and its quantity form returned Saved. Calc, confirming the added Quick items line and saving a separate shipping address remain. [curl metadata](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-02-100153-order.pdf.json), [reason and focus](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-02-reason-gate-and-kept-focus.json), [header save](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-02-reasoned-draft-header-and-quick-items.json), [address form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-02-draft-header-and-address-controls.json), [quick items form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-02-quick-items-added.json) **Round three.** Draft 100210 retained three lines, including Quick items product DEMO_UNIT at $1. On line 02, Calc replaced the $99 manual price for DEMO_2_1 with $12.12. Line Details displayed the calculated price, and the $98.07 total persisted on reload. A separate fictional shipping address was saved, selected and retained after reload. The draft displayed in both terminal sizes. Earlier placed status and PDF, the named missing-reason error, and SEL-04’s two-session stale line refusal cover the other paths. [saved Quick items](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-02-draft-lines-current.json), [calculated line Details](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-02-calculated-line-details.json), [persisted separate address](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-02-synthetic-shipping-address-reload.json), [both terminal sizes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-02-final-compact-draft.json) |
| SEL-03 — Hold an order and release it | exercised / pass | Held, released and approved ODW_HOLD_SO in the browser as odw.sell. In SSH, Esc cancelled Hold and an empty reason was refused before repeating the hold-to-approval journey on the separate terminal order. Held queue and credit/quote boundaries remain open. [browser held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-03-browser-held.png), [browser approved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-03-browser-approved.png), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-03-terminal-hold-release-approve.json) **Round two.** The live Held queue returned one held sale. The existing draft quote exposed neither Hold nor its fulfillment actions at either terminal size. Credit remains covered by SEL-09. [Held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-01-held-queue-recheck.json), [draft quote](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-06-draft-quote-recovery.json) **Round three.** The isolated over-limit attempt put sale 100259 in Held and disclosed the credit reason. Sell had no Release action for this credit hold. Full’s release removed it from Held. The ordinary browser and SSH hold/release and Draft Quote refusal from the prior rounds remain covered. [credit hold and Sell boundary](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-credit-held-with-sell-gate.json), [order in Held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-held-queue-before-expiry-decision.json), [removed after Full release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-held-queue-after-expiry-decision.json) |
| SEL-04 — Change an order directly, then by a proposal | exercised / pass | In browser and SSH, added a priced line with a reason on the placed fixture, proposed a new 45.00 price on an approved order, approved as a separate user, then applied as the proposer. The browser named the separate-approver requirement and showed 90.00 after applying. Quantity edits, stale revision, refusal and withdrawal remain open. [browser direct edit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-04-browser-direct-line.png), [separate approver required](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-04-browser-proposed.png), [browser applied](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-04-browser-applied.png), [terminal proposal and apply](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-04-terminal-propose-approve-apply.json) **Round two.** Two SSH sessions opened ODW_EDIT_SO at the same revision. The first changed the quantity 3 → 4 with a reason. The second’s 3 → 5 was refused with REVISION_CHANGED. The first restored 3 with a reason. Proposal refusal and withdrawal remain. [two terminal sessions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-04-two-terminal-revisions.json) **Round three.** An independent approver refused proposal 100033 and the proposer withdrew 100034, each after the missing-reason refusal. A second session applied another approved proposal, raising the order revision from 5 to 8. The older preview refused Apply with STALE_ORDER. The final restore returned the original $45 line and $90 total. Completed shipment order 55500 did not offer Propose change. [independent refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-04-independent-refusal.json), [proposer withdrawal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-04-proposer-withdrawal.json), [stale Apply refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-04-old-preview-refusal.json), [restored price](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-04-restore-price-applied.json), [shipped fixture action gate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-04-completed-shipped-order-control.json) |
| SEL-05 — Approve an order under the approval rules | exercised / pass | Created a reasoned Retail sales order approval rule at $84.95 after a blank reason was refused. With approval required, the author of order 100157 saw why another approver was needed and had no Approve action. Sell opened the read-only Rules view, then approved as a different user. The confirmation named the amount rule and the order became Approved. Ended only the review rule and verified the original Retail settings on reload. A separate unchanged save kept the same settings revision. Reviewed the terminal rule and approval views at the planned sizes. [missing reason refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-new-rule-missing-reason.png), [author refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-order-author-cannot-approve.png), [Sell read-only rules](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-sell-read-only-rule.png), [confirmation names the rule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-approval-confirmation.png), [approved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-approval-completed.png), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-terminal-live-policy.json), [ended rule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-synthetic-rule-ended-history.png), [restored baseline](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-retail-settings-restored.png), [unchanged revision](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-05-settings-unchanged-revision.json) |
| SEL-06 — Quote a customer and turn the quote into an order | exercised / blocked | Created Retail quote 100154 for Joe Public, added a priced line, saved future validity and proposed. Confirmed Send in the local capture runtime, then recorded acceptance with the customer PO. The record became a placed sale. Decline, revise, withdraw, stored PDF and the approval-rule recovery branches remain open. [priced line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-quote-with-line.png), [send confirmation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-captured-send-confirmation.png), [after Send](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-quote-after-send.png), [accepted sale](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-quote-accepted.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-terminal-screen.json) [Placed order in dark at 1280 × 800](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-06-converted-order-1280-dark.png). **Round two.** Checked the draft quote actions in both terminal sizes. Propose, Edit, PDF, Clone and approval Rules were available. Fulfillment, Hold, Accept and Decline were absent in Draft. Independent decline and conversion paths remain. [draft recovery and role actions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-06-draft-quote-recovery.json) **Round three.** Created a quote draft for the reviewed synthetic recipient on the capture lane. The automatic approval review rejected the command that included entering its line and proposing it. The proposal and downstream send, accept and decline did not run. The earlier draft action gate still applies. [staged synthetic quote](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-06-capture-quote-draft.json), [approval result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-02-mail-preparation-approval.md) |
| SEL-07 — Make a sale recurring and run its schedule | exercised / pass | Started a monthly recurrence from approved sale ODW_HOLD_SO. Base 100156 showed Dec 21 at 07:00 as its next occurrence. A blank pause reason was refused; Pause, Resume and End then succeeded. A due occurrence is still needed for Make now and repeat protection. Schedule changes and queue checks are open. [created base](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-created-recurring-base.png), [blank reason](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-pause-without-reason.png), [pause](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-paused-base.png), [resume](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-resumed-base.png), [end](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-ended-base.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-07-terminal-screen.json) **Round two.** Scheduled disposable sale 100157 created base order 100206. Make now at its due occurrence created sale 100208. Changed the schedule with a reason and ended it. Replaying its form and the approval scope remain. [due schedule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-07-due-recurrence.json), [Make now result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-07-live-make-now.json), [changed and ended](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-07-schedule-change-and-end.json) **Round three.** Order 100206 reopened with recurrence Ended. Make now’s prior order 100208 stayed linked to its source and occurrence. Same-due replay, stale Resume while paused, and the Sell restriction on Bill each order remain open. [ended schedule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-07-ended-schedule-base.json), [retained occurrence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-07-created-occurrence-current.json) **Round four.** Sell received RECEIVABLE_EDIT when it turned on Bill each order, then made disposable schedule 100307 without billing. Two simultaneous terminal pages confirmed that Resume on the older paused page returned REVISION_CHANGED after the other saved a schedule edit. The temporary schedule was ended. SellRecords and SalesRecurrence verified one child from the same due occurrence and repeated submission. [billing refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-07-bill-each-order-denial.json), [two terminal sessions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-07-two-session-stale-resume.json), [order regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/order-regressions.log), [form and scope regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/form-and-scope-regressions.log) |
| SEL-08 — Ship, bill and confirm a sale from its record | exercised / blocked | On sale 55500, Sales saw shipment history with a disabled shipment link. Resend refused an unrelated address and initially required a sendable mailbox. After the coordinator added a local capture mailbox, the checked recipient’s stored confirmation produced Sent message 100056 and the email history rose from 2 to 3. Fresh shipment creation, invoice, retry and Close remain open. [shipment history](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-08-sale-shipment-box-open.png), [unrelated recipient](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-08-unrelated-address-refusal.png), [mailbox prerequisite](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-08-confirmation-missing-mailbox.png), [captured delivery history](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-08-confirmation-delivery-history.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-08-terminal-screen.json) **Round two.** The Sell role used Create shipment and Invoice on disposable approved sale 100157. Each action returned Done and the Shipments box showed one result after reopening. Carrier refusal and invoice handoff remain open. [the two actions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-08-fresh-order-shipment-invoice.json), [shipment box](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-08-shipment-box-links.json) **Round three.** Stock opened sale 100157’s shipment 100207. Sell’s shipment view refused access, and Money opened its $84.95 invoice 100207. Curl followed the approved sale PDF redirect and verified a 75,918-byte PDF. The automatic approval reviewer rejected the proposed Audit, Close and Email control sequence before it ran. The confirmation, permitted capture-only resend, test label/carrier and remaining box persistence checks are open. [Stock shipment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-08-stock-outbound-100207.json), [Sell route refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-08-sell-outbound-denial.json), [Money invoice](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-08-money-open-invoice.json), [curl PDF result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-08-approved-sale-document.pdf.json), [automatic review refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-08-controls-approval.md) **Round four.** On 55500 Sell opened all six boxes. The band and lists agreed on 1 shipment, 1 note, 2 attachments and 3 emails. All six open states survived a browser reload. OrderConfirmations passed recipient refusal, stored confirmation and retry under capture. The live Audit, Close and Email sequence remains subject to the automatic approval rejection. [terminal box contents](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-08-open-side-boxes.json), [browser reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-and-SEL-08-browser-follow-ups.json), [form and scope regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/form-and-scope-regressions.log), [automatic approval review](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/approval-blockers.md) |
| SEL-09 — Set a customer's credit limit and release a credit hold | exercised / pass | Full set a temporary $1 limit for Joe Public and released the resulting credit hold on Retail sale 100153. Sell saw the hold without the manager actions. After the fix for SEL-UI-001, Full ended a fresh temporary policy with a reason, and a fresh read confirmed No limit. Sell lacked the End control. Aging, optional expiry and Statement PDF remain open. [Sell held order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-sale-held-for-credit-sell.png), [Full release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-credit-released.png), [End reason required](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-end-reason-required.png), [Sell without End](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-sell-no-end-policy.png), [No limit after reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-no-limit-after-end-reload.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-terminal-screen.json) **Round two.** Full saw Retail receivable aging in USD, and curl returned a 115,817-byte PDF. The same route refused Sell with HTTP 403. On disposable customer 100103, Full set a $1.23 limit, got the blank-reason refusal, then ended it with a reason. A fresh session showed no limit and Sell had no credit-policy controls. Optional expiry remains. [Retail aging](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-full-financial-info-retail.json), [curl PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-receivable-statement.pdf.json), [Sell refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-sell-statement-refusal.pdf.json), [reason gate and end](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-current-credit-end-retest.json), [no limit on reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-credit-ended-fresh-read.json) **Round three.** Sale 100259 entered Held under a temporary $1 limit on disposable customer 100103. Full released it with an entered reason and 2026-12-12 expiry, and a fresh browser view showed the exact saved date. The order left Held. Full ended the temporary policy and reloaded No limit. Prior Statement and aging coverage remains linked. [held and Sell controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-credit-held-with-sell-gate.json), [Full release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-optional-expiry-release.json), [saved expiry](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-browser-expiry-visible.json), [restored no limit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-09-credit-policy-clean-readback.json) |
| SEL-10 — Find and create customers and settle a duplicate | exercised / pass | Submitting Joe Public in New Person Customer returned DUPLICATE_POSSIBLE and showed CustJqp plus Create anyway. Creating past the warning and deciding the pair remain open. [duplicate warning](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-10-joe-public-duplicate-probe.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-10-terminal-screen.json) **Round two.** A fresh exact email matched CustJqp and warned before allowing disposable duplicate customer 100103. Sell compared the pair without duplicate decision controls. Full marked the exact pair and used Undo; the candidate returned. Cancel at candidates and quick-create replay remain. [exact email](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-10-exact-email-duplicate-warning.json), [Sell comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-10-sell-live-comparison.json), [Full decision](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-10-full-verified-marked.json), [Undo](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-10-full-verified-undone.json) **Round three.** Check again showed CustJqp on disposable 100103, and Customer Data opened from Find Customer. Resubmitting Joe Public in Person Customer named 100103 and CustJqp in DUPLICATE_POSSIBLE. Escape dismissed the form at Find Customer. A separate Quick Create created Sales Account 100158, which reopened owned by Industries. It offered no internal-role field. Existing PartyNotes passed the explicit OrgInternal refusal without changing a live role. The prior Sell comparison and Full Not a duplicate and Undo remain evidenced. [repeat comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-check-again.json), [Customer Data](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-customer-data.json), [fresh duplicate refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-fresh-person-customer-candidates.json), [Escape cancelled](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-person-candidate-cancelled.json), [owned Quick Create account](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-quick-created-account-reloaded.json), [protected-role regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-10-PartyNotes-role-regression.txt) |
| SEL-11 — Draft, activate, renew and end a customer agreement | exercised / pass | Created Sales agreement 100000 for Joe Public. Activation first named a missing signer and item. Added both, recorded the fixture acceptance and activated it. Renewal opened linked draft 100001 and the original ended with a reason. The term, edit and other-role branches remain open. [readiness refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-11-agreement-missing-parties.png), [activated](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-11-activated-agreement.png), [renewal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-11-renewed-agreement-draft.png), [ended original](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-11-ended-original-agreement.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-11-terminal-screen.json) **Round two.** On the draft renewal 100001, chose Payment (net days), saved Net 30 with term number 30 and saved a reasoned description edit. A missing term type refused the earlier attempt. Agreement document controls remain supporting inspection. [renewal term and edit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-11-renewal-edited-with-term.json) **Round three.** The renewal reopened with its original agreement link. On the same revision in two SSH sessions, the first save won and the second returned REVISION_CHANGED. Restored the original description. Customer New offered Product and Sales, and the seeded Purchase agreement had no Sell edit actions. Setup listed both Sales versions. End without a reason refused. The earlier activation, signer, term and reasoned End evidence remains linked. [stale save refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-stale-agreement-two-sessions.json), [restored description](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-round-three-description-restored.json), [customer agreement choices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-customer-agreement-type-options.json), [purchase agreement read-only](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-purchase-agreement-readonly.json), [Setup view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-setup-sales-attribution.json), [reason gate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-11-end-without-reason-refused.json) |
| SEL-12 — Take a return from a sale, authorize it and settle it | exercised / pass | Sell refused quantity 3 against line 02’s remaining 2, requested and authorized return 100002 for one defective item. Stock received shipment 100158 and Money settled $7 on credit memo 100163 via payment 100209 ([MNY-05](ui-review-money.md#5-coverage-and-findings)). Sell saw the resulting credit and payment but the header showed Manual Response Required and called the payment Refund. The other return actions remain open. [quantity refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-12-quantity-overage-refused.png), [authorized](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-12-authorized-customer-return.png), [settled Sell readout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-12-settled-selling-view.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-12-terminal-screen.json) **Round two.** Sell requested and authorized fresh customer return 100051 for one defective DEMO_3_1 with Credit. Stock received shipment 100204 and Money settled it. Sell reopened Completed with Customer credit 100256 and Credit memo 100206. Curl retrieved the RMA as printable HTML. Buy lacked customer-return actions. Cancel, close remainder and carrier outcomes remain. [authorization](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-12-second-round-authorized.json), [completed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-12-completed-sell-readback.json), [curl RMA](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-12-RMA-100051.html.json), [Buy role](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-12-customer-return-buy-gate.json) **Round three.** Sell reopened 100051 as Completed. The three settled lines, shipment 100204, Customer credit 100256 and Credit memo 100206 were visible. Customer-return cancellation, closing a remainder, label/carrier behavior, capture-only RMA mail and selection remain open. [settlement readback](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-12-completed-return-current.json) **Round four.** Sell made draft 100153 through the New menu and confirmed Cancel with a reason. Buy read customer return 100051 without its authorized actions. Curl retrieved its stored RMA print HTML. The capture mailbox queued its RMA to marble-round4-rma@example.invalid and the local capture runtime reported message 100204 Sent. Find Return’s selection approved the eligible fixture return 100255. Closing the unreceived remainder of approved return 100204 initially failed (SEL-UI-003). After the fix the same return was Cancelled. ReturnPolicies and WarehouseReturns covered manual authorization rules and idempotent fixture-label preparation. [reasoned cancel](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-cancel-disposable-customer-return.json), [Buy record scope](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-customer-return-buy-denial.json), [curl print](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-stored-rma.html.json), [capture-only RMA](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-captured-rma-send.json), [per-row approval](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-selection-approved.json), [closed remainder](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-successful-close-remainder.json), [return regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-return-remainder-regressions.log), [capture and return policies](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/remaining-branch-regressions.log) |
| SEL-13 — Set up a store and check its checkout | exercised / pass | Opened Retail store’s Checkout tab and observed one readiness issue and two warnings. Submitted the shipping simulator with its initial empty values. Meaningful destination/rate scenarios, tax preview and store changes remain open. [readiness](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-13-checkout-readiness.png), [simulator response](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-13-checkout-simulated.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-13-terminal-screen.json) **Round two.** Cloned POPC_DEFAULT to disposable MARBLER2 with emails excluded. A $125, two-pound Utah simulation reported the local shipping fallback without rates. Utah tax for two $125 items and $10 shipping was $15.25 plus $0.61. Rate changes and stale handling remain. [clone](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-13-clone-store.json), [shipping](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-13-shipping-usa-utah.json), [tax](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-13-tax-utah.json) **Round three.** The disposable MARBLER2 checkout and its store Settings list reopened. The shipping-rate form could be opened without saving. Rate and option lifecycle, policy writes, stale refusal and reservation edits remain open. [disposable checkout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-13-cloned-checkout-current.json), [store Settings](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-13-disposable-store-settings.json) **Round four.** On MARBLER2 Sell received REASON_REQUIRED for a locale change without a reason, saved it with a reason and saw the reason in Audit. A second page returned STALE_REVISION. The clone’s original settings were restored. Focused regressions passed manager and cross-organization authority, settings validation, shipping rate lifecycle and reservation scope. [store edits and stale save](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-13-store-policy-stale.json), [restored settings](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-13-restore-clone-settings.json), [queue, returns and checkout regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/remaining-branch-regressions.log), [form and scope regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/form-and-scope-regressions.log) |
| SEL-14 — Run a promotion and issue a batch of codes | exercised / pass | Previewed three promotion codes under prefix MARBLEREVIEWDEC11- with zero collisions. Made the batch and Find Promo Code reported three created. Colliding and repeat requests, promotion edits, redemptions and terminal preview remain open. [preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-14-generate-preview.png), [created batch](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-14-generated-batch.png) **Round two.** Numbered TEST preview for numbers 1–3 named TEST1 and TEST2 as collisions and proposed only TEST3. The random prefix preview also reported the two existing codes. Repeat submit, promotion edits and redemption remain. [exact collisions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-14-exact-numbered-collisions.json), [random preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-14-test-prefix-preview.json) **Round three.** The promotion list, existing PopcBuyGet promotion and Redemptions box opened. A new issued-code batch, replay and actual scoped redemption remain open, as do promotion parameter and product edits. [promotion list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-14-promotion-and-codes-index.json), [promotion detail and Redemptions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-14-edit-promotion-and-redemptions.json) **Round four.** A curl submission of Generate Codes made two numbered fixture codes. Submitting the same rendered Make form answered the original batch. A later preview found both collisions and offered zero new codes. StorePromotions passed rule parameters, store product restrictions, expiration, redemption limits and organization scope. [promotion controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-14-promotion-actions.json), [same-form code replay](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-14-curl-identical-batch.json), [order regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/order-regressions.log) |
| SEL-S — Supporting inspection | inspected | Sampled order 55500 in plain HTML. The remaining supporting screens and dialogs are open. [plain HTML order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-S-plain-html-order.png) **Round three.** Sell opened Sales Analysis and Issued and Invoiced in SSH. Find Order’s Reports menu also offered Sales Summary Charts to Sell, but the destination returned the Accounting access refusal in Chromium and SSH (SEL-UI-002). Contact, agreement and additional store helper checks still remain. [Sales Analysis](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-sales-analysis-terminal.json), [Issued and Invoiced](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-issued-invoiced-terminal.json), [offered link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-visible-reports-menu.json), [Accounting denial](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-offered-sales-summary-result.json) |

**SEL-UI-001 · P1 · fixed and retested.** Full can set and release credit on a Retail customer, but the Credit limit form cannot clear the last limit. Submitting empty limit and overdue days returns `POLICY_EMPTY`; Joe Public’s temporary $1.00 limit still appeared after a fresh read. Mantle’s credit policy service already accepts an explicit end with a reason. Marble’s form has no such action and its transition never passes it. The coordinator restored the fixture using Mantle’s supported End operation, then added Marble’s reasoned End credit policy action for authorized holders. Live retest preserved the limit with a blank reason, hid the action for Sell and restored No limit after Full ended the policy. The coordinator ran the credit regression in PartyReturnRecords and all four features passed. [Regression spec](../test/PartyReturnRecords.spec.js). [Limit after blank submission](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-credit-clear-still-limited.png), [local service result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-credit-clear-refusal.txt), [live End retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/SEL-09-no-limit-after-end-reload.png). **Refinement batch 0:** the action is End credit limit with key `x` (End, [Codes and Keys](../docs/Codes-and-Keys.md)), its dialog says the organization's default limit applies, or none. `PartyReturnRecords` keeps the wiring (the policy's end date); the permission and reason rules are Mantle's, tested in AccountingCredit. **Round-two retest.** Full ended the reasoned temporary limit in SSH after the empty reason refused. A fresh session showed no limit. [fresh read](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/SEL-09-credit-ended-fresh-read.json)

**SEL-UI-002 · P3 · fixed and retested.** Sell sees Sales Summary Charts under Find Order’s Reports menu. Opening it returns `ACCESS_DENIED: Accounting access is required`. The role can still open Sales Analysis and Issued and Invoiced. [visible Reports action](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-visible-reports-menu.json) and [destination denial](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/SEL-S-offered-sales-summary-result.json). **Refinement batch 6 (mr-marble f14ffad6):** the link shows only to accounting readers and holders of the sales reports, as [impl-access](impl-access.md) grants them. Guarded by MarbleAccess. **Round four.** Sell’s browser menu omitted Sales Summary Charts while keeping Sales Analysis and Issued and Invoiced. Its direct route returned ACCESS_DENIED. Full’s browser menu included it and the terminal rendered four charts. [browser role comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/shell/SHL-07-and-SEL-UI-002-browser-results.json), [Full terminal charts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-UI-002-full-chart.json).

**SEL-UI-003 · P2 · fixed and retested.** Close remainder on approved customer return 100204 with zero received units failed because shipment 100306 reported that its items had already been handled. The return stayed Approved after the attempted save. Mantle now closes the unhandled quantity while preserving the quantity actually handled. Zero-handled sources are cancelled. The same return reached Cancelled in SSH after the fix. [failure and rollback](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-close-remainder-before-fix.json), [live retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-successful-close-remainder.json), [zero and partial receipt regressions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/sell/SEL-12-return-remainder-regressions.log)

## 6. Batch record

- **2026-12-11, America/Chicago (CST).** Framework `19c45bbee`, Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`. Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. The named fixture run passed all 166 features. See the ledger for activities and open steps. [Evidence staging](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/sell/).
- **Round two, 2026-12-11, America/Chicago (CST).** Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39` at this copy’s startup. Used the retained fixture data in the disposable runtime `target/ui-review/marble-round2-cvPIYWYk`, HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. File transfers used curl. [Round-two evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/) and [open branches](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/sell/branches.md).

- **Round three, 2026-12-11, America/Chicago (CST).** Used `target/ui-review/marble-round3-shared-mTQeAad1` at `127.0.0.1:8192` and SSH `58661`. The copied data and source baseline were Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39`, with the current round’s patches. Reused the round-two business data. Kept the Chrome and terminal captures on the disposable paths, used curl for the approved sale PDF and left the staged mail fixtures in draft after the preparation refusal. [Branch checklist and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/sell/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).
