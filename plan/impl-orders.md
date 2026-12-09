# MR Upgrade phase 3, batch `orders`: sales and purchase orders

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.1 (Order hold), §6.2 A, §6.3 A on the order screens, D2, D10, §6.14 (the generic
batch) and the §5.4 record pass on Order Detail, on branch `mru/orders` of mr-marble and mr-mantle. Receiving from the order
(§6.3 A) is the receiving batch's; Order Detail's Shipment action stays the existing Create Shipment.

## What was built

**Mantle** (mr-mantle, `service/mantle/order/`):

- `OrderServices.apply#OrderBatch` and `apply#OrderBatchItem` (`OrderBatch.js`), the generic twin of `apply#SalesOrderBatch`:
  approve, place, hold (type and comment), release (comment; each open reason of the part, a Credit one through
  `release#CreditHold`), send (a purchase order), complete and close, for any order part (`orderId[:part][@revision]`), each in
  its own transaction (`EntityLib.probe`) with `{key, ok, reasonCode, message, outcome, statusId}`; the batch's `operationKey`
  answers the first result. The item checks everything itself: the order's organization (`PurchaseOrders.js`
  `holdScopeRefusal`, answered `ORDER_UNAVAILABLE`), the revision (`REVISION_CHANGED`), the status the operation starts from
  (`STATUS_INVALID: it is Completed`), a purchase order for send (`NOT_PURCHASE`), no open hold on a part to place
  (`ORDER_HOLD_OPEN`: placing a held part past its reasons is refused, which Find Order's Place used to do) and the edit
  permission by direction for place, send, complete and close (`SALES_ORDER_EDIT` on a sales part, `PURCHASE_ORDER_EDIT` on a
  purchase part); approve, hold and release keep their primitives' own checks.
- `update#OrderItem` records where a line's price came from (§6.2): a calculated price sets `priceSource` (the resolver's) and
  `calculatedUnitAmount` and clears an entered price's reason, user and date; an entered price that changes the line's price is
  `manual` with `priceOverrideUserId`, `priceOverrideDate` and `priceOverrideReason` (also the `unitAmount` audit row's change
  reason); an unchanged price keeps its provenance (a row update no longer turns a calculated price into a modified one). New
  parameters: `useCalculatedPrice` (back to the calculated price), `requirePriceReason` (refuses a changed entered price without
  a reason, `PRICE_REASON_REQUIRED`; set by a screen where a person enters prices, as `requireInventory` is a caller's choice)
  and `expectedOrderRevision` (the stale guard, `REVISION_CHANGED`). A missing item is refused by name.

**Marble** (mr-marble):

- **Order Detail, the record pass (§5.4).** A header band (`SO 100000 · Approved · seller → customer · 56.00 USD · rev 3`), the
  stages (`status-bar`, read only), and one row of actions in groups, each with its key: status (Place `P`, Approve `a`,
  Un-approve `u`, Sent `t`, Hold `h`, Release `r`, Close `x`, the quote and Uncomplete links), documents (PDF `p`, Email `l`,
  Audit `z`), make (Invoice `i`, Shipment `d`, and for a purchase part that can be received Receive `w`, the
  receiving batch's `Shipment/ReceivePurchase` with the order and part, the key the receiving batch gives Receive all; one each
  per part, the first part's on the key), other (Propose change `m`,
  Quick items `q`, Add part, Clone `y`, Recurring, Edit header). The header's fields are display fields (F1 draws them as label
  and value under compact), the empty ones left out, with their edit in an Edit header dialog; a part's fields likewise (the
  `dl` became `PartInfoForm`). The lines are one field a column (`#`, type, product, description, quantity with its reason,
  price with its reason, amount, reserved, shipped, billed, price from, then the row's actions); what was stacked in the cells
  (reservations and lots, price and quantity history, returns) is behind the row's Details (`EditItem`, which lists them), and
  Reserve, Unreserve, Return, Close and Delete are at the row's end. The entry row (`AddLineForm`: product, quantity, price, price
  reason) adds a line; it has `focus-field` on the product, but neither client puts the cursor back there after the submit
  (below).
  The side boxes are after the lines, each closed with its count in its title, under one summary line (`Holds 0 · Changes 0 ·
  Notes 2 · Files 1 · Emails 0 · Shipments 0 · Paid 0.00 of 56.00`); the open holds and the customer's notes are danger boxes at
  the top and stay in a peek. Quick Items is a dialog (`QuickItems` mounted under Order Detail, its forms answering with the
  order); Order's Items and Quick Items tabs are out of the menu, so the order is one page (`OrderItems` stays, linked when the
  order has more lines than the page shows).
- **Hold and release (§6.1, §6.2 A).** Hold is a dialog: the hold type (the types `OrderScreens.holdTypes` lets the user place:
  Manual, Change, and Purchase on a purchase order), the part (on an order of several) and the reason, through `hold#Order`; a
  hold with no reason is refused by the screen. The open holds (`OrderHoldReason`) are listed with type, part, comment and who
  placed them; Release takes one of the holds the user may release and a comment, through `release#OrderHold`, or
  `release#CreditHold` for a Credit hold (shown only to a holder of `CREDIT_HOLD_RELEASE`). Place and Approve are offered on a
  held order only when no hold reason is open.
- **Purpose-bound verbs (D10).** Find Order's New menu makes a sales order through `create#SalesOrder` (then
  `update#SalesOrderFacility` for a chosen facility and `update#OrderPart` for priority and delivery date), a quote through
  `create#Quote` (a new New item), a purchase order through `create#PurchaseOrder` (then `update#PurchaseOrder` for the delivery
  date; a supplier the buying policy warns of is a warning); quick create's NewSalesOrder and NewPurchaseOrder call the same
  functions (`template/order/OrderScreens.js`). On Order Detail, Place is `place#SalesOrder` for a direct sales order draft (at
  the revision read), `place#PurchaseOrder` for a draft purchase order, `place#Order` otherwise; Approve is `approve#SalesOrder`
  (revision, operation key) for a placed order of Sales' purposes, `approve#Order` otherwise; Clone is `clone#SalesOrder`,
  `clone#PurchaseOrder` or `clone#Order`. An order with no purpose keeps the generic verbs. The entry row of a draft purchase
  order adds through `store#PurchaseOrderItem` (the supplier's price unless one is entered).
- **Price with a reason (§6.2 A).** The row's price and the entry row's take a reason (`requirePriceReason`); Calc takes a line back
  to its calculated price; the Price From column says where a price came from (entered with its reason, price, price list,
  price rule, list, promotion).
- **The order-change fallback (D2).** Propose change (`m`, a sales order placed or later, for `ORDER_CHANGE_REQUEST` or
  `SALES_ORDER_CHANGE`) opens `OrderDetail/ProposeChange`: a new proposal (a line's price, more of a line, its ship date, or
  cancel its open remainder, with a reason, at the order's revision, `save#OrderChange`), then the same dialog on the proposal:
  its lines before and after with reserved, picked, shipped and billed, the conflicts apply would refuse (`preview#OrderChange`),
  its decisions, and the next step Mantle allows the user (Approve or Refuse with `sourceRevision`, Apply with
  `expectedOrderRevision`, `previewVersion` and an operation key, Withdraw), or why not. The order's proposals are in a Changes
  box. Direct edit stays wherever Mantle allows it.
- **Find Order's selection (§6.14).** One call of `apply#OrderBatch` for the selection, its results reported per row as before
  (`ListSelection.report`); Hold and Release are dialogs on the selection (type and reason; comment); the batch's operation key is
  one per render.

## Decisions

- **`hold#Order`, not `hold#SalesOrder`.** The Sales verbs add the Sales scope (`SalesAccess.orderOf`: the order's owner or team,
  the organization's for `SALES_TEAM_VIEW`, or an approver or change operator in some statuses) and allow only Manual and
  Change; `hold#Order` checks the type's permission and the order's organization for every order, a purchase order's included,
  which is Marble's way of working across the organization.
- **The status-bar is read only.** It shows the stages (set to the flow's main line, Open, Placed, Approved, Sent for a
  purchase order, Completed); the status actions are keyed buttons, because a status-bar's buttons take no `shortcut` and each
  status here has its own service by purpose (and Place and Approve their warnings dialogs). No status action confirms but Close
  (and Complete Part, Uncomplete, as before); a reason is the Hold's and Release's confirmation.
- **Make actions per part on the action row**, the first part's on `i` and `d`: the lint checks keys statically, and the
  framework acts on the first element of a key.
- **The reason rule is a parameter, not a refusal for every caller.** Thirteen callers pass `unitAmount` to `update#OrderItem`
  (the shop, sourcing, order changes, imports); refusing them all would break them.
- **Receiving** from the order is the receiving batch's; the Order Detail's Shipment and Receive actions are unchanged.

## Open question §9.2: which `Sales*` verbs accept an order with no purpose

Read from `SalesAccess.js` (`isSalesOrder`, `orderOf`, `requireOrder`) and `SalesOrders.js`:

- An order with no purpose is a Sales order to the Sales verbs once it is placed or later: `isSalesOrder` excludes only the
  recurring and quote templates, an unplaced quote, and an Open order that is not `OrpSalesOrder`. So `approve#SalesOrder`,
  `hold#SalesOrder`, `release#SalesOrderHold`, `cancel#SalesOrderRemainder` and `clone#SalesOrder` accept a placed, approved or
  held order with no purpose, within the Sales scope (its owner or team, `SALES_TEAM_VIEW`, an approver for Placed and Held, a
  change operator for Placed to Held); the order change services' commercial kinds the same.
- `store#SalesOrderLine`, `delete#SalesOrderLine` and `place#SalesOrder` refuse it (`ORDER_NOT_DRAFT`: a direct draft is
  `OrpSalesOrder` and Open); `update#SalesOrderFacility` refuses it (`ORDER_NOT_SALES`) unless it is an occurrence of a Sales
  recurring base; an Open order with no purpose is not seen at all (`RECORD_UNAVAILABLE`).
- The consequence for Marble: a `MarbleErpSell` member who is not the order's owner and does not hold `SALES_TEAM_VIEW` gets
  `RECORD_UNAVAILABLE` or `PERMISSION_DENIED` from the edit verbs (`cancel#SalesOrderRemainder`, `clone#SalesOrder`) on an
  order of a colleague's. Marble's Clone of a direct sales order goes through `clone#SalesOrder` and meets it; the rest of
  Marble's verbs are the generic ones. Whether Sell should hold `SALES_TEAM_VIEW` is the grant question below.

## Left

- **Grants** (not this batch's files, `ZmeMarbleErpSetupGroupsData.xml`): `SALES_TEAM_VIEW` for `MarbleErpSell` if Sell members
  are to clone or approve through Sales' verbs an order they do not own (above); `MarbleErpAdmin`'s members (its four
  permissions) are refused the batch's place, send, complete and close, which now check `SALES_ORDER_EDIT` or
  `PURCHASE_ORDER_EDIT`.
- **Framework**: a `status-bar` transition takes no `shortcut` (F2 on the bar's buttons would let the bar carry the status
  actions); plain html writes no `accesskey` on a `container-dialog`'s button (only on links and submits); the terminal does not
  open a dialog again from `_openDialog`, so after a proposal is saved the user presses `m` again (the browser reopens it).
- **The entry row's cursor.** `focus-field` is applied when a form first draws, not when the page comes back from the form's
  own submit: after Add the browser leaves the focus on the body and the terminal on the Add button. A framework need beside
  F7 (a create dialog that stays open, which Find Order's create dialogs would use): the screen that answers a submit puts the
  cursor in the submitted form's `focus-field`.
- **Approve on a key** only when the order has no approval warnings: with warnings the button is the Approve Warnings dialog
  (no key, as the lint counts a key once per screen statically); the walks approve through Approve Order Anyway.
- `container-box initial="closed"` does not remember how the user left a box (the XSD's `user` value is future).
- Order Notes and Order Part parties stay direct entity writes (`create#`/`update#mantle.order.OrderNote`,
  `create#`/`delete#mantle.order.OrderPartParty`): Mantle has no service for either.
- `apply#SalesOrderBatch`'s `reasonCode` is null for a refusal whose message starts with `Error: ` (as `EntityLib.probe`'s error
  text does); `OrderBatch.js` strips it. `SalesOrders.js` `applyBatch` has the same parse and was not changed.
- Payments, promo codes, shipping address and method, the part's edit dialogs and the recurring schedule are as they were (§3
  Kept); the EmailMessage, content and note boxes are unchanged but closed.

## Tests

- mr-mantle `test/order/OrderBatch.spec.js` (new, regression): per-row results (one approved, one refused by status, another
  organization's as `ORDER_UNAVAILABLE`, a stale revision), the operation key's replay, Send refused on a sale; close by a holder
  of `SALES_ORDER_EDIT` and refused for a user without it; hold with type and comment (and refused without one), place refused
  while held, release, then approve; the price provenance of `update#OrderItem` (reason required, kept on an unchanged price,
  back to the calculated price with its source, the stale revision). 4 features, 0.9 s.
- mr-marble `test/OrderDetailActions.spec.js` (new, regression): the Hold dialog's transition holds through `hold#Order` with type
  and reason (and refuses one without), one html render of Order Detail while held (band, keys, the hold's box, Price From), the
  Release dialog's comment, then Approve; a row's price without a reason refused, with one recorded; the entry row's line with
  its price and reason; Find Order's three creates with their purposes. 3 features, 1.3 s.
- mr-marble `test/FindOrderQueues.spec.js`: its Hold posts a type and a reason.
- Acceptance (new, each run alone, passing): `test/acceptance/client/OrderHoldWalk` (browser, a Sell user and a Buy user, 2
  features), `OrderHoldTerminal` (agent-apps at 132x43, 1), `OrderChangeWalk` (browser: entry row, then propose, approve by a
  second Sell user and apply, 2) and `OrderChangeTerminal` (the same in the terminal, 2), on the fixtures of
  `test/acceptance/OrderLeadTaskFixtures` (the client suite's server). The terminal walks need the served server's SSH:
  `moqui_conf__ssh_server__enabled=true ./moq accept mr-marble --spec OrderHoldTerminal` (the test server keeps SSH closed
  unless it is named). On this worktree runtime a second `./moq accept` restoring the day's database snapshot
  (`runtime/save/test-*`) failed with "component mr-mantle is not loaded"; removing the snapshot (a fresh load) worked each time.
- Terminal at 132x43 and 80x24 (`moqui tui --snapshot`) on the demo orders (a PO, an approved and an open SO): the band, the
  stages, the action row (two or three lines), the header and part fields as label and value (two columns at 80), the lines one
  a row with the line columns sized by `print-width`, the closed boxes under their summary line; the key line lists the screen's
  keys. Browser: the walks above as a Sell and a Buy user; the page's layout read from the DOM (the browser harness's
  screenshots of Order Detail came out blank while the DOM had the page laid out and on top, so no screenshot was looked at).
