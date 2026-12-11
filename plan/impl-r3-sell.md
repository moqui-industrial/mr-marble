# MR Upgrade round 3, batch `r3sell`: recurring orders, the supplier's acknowledgement, agreements, Find Return

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.2 C (recurring orders), §6.3 C (supplier acknowledgement), §6.5 C
(agreements) and §11's Find Return header, on branch `mru/r3sell` of mr-marble. Mantle and BOSS are unchanged: every rule
these screens need was already in Mantle (`SalesRecurrenceServices`, `OrderServices.record#Acknowledgement`,
`SalesAgreementServices`), and nothing of `ironstone.*` is called (D1).

## What was built

**Recurring sales orders (§6.2 C)**, `template/order/OrderRecurrence.js`, `template/order/RecurrenceActions.xml`:

- On an approved sales order that is not recurring, **Recurring** (a dialog, no key, as before) makes it recurring through
  `store#SalesRecurrence` with `orderId`: a copy becomes the base (`OrpRecurringTemplate`), the order itself is shipped and
  billed as before, and the base opens. The schedule is Mantle's editor's: every month on a day (1-28 or L), week, year or a
  cron expression, an hour, a zone, from and until dates, an agreement (the seller's active customer agreements with the
  customer, `find#SalesAgreements`) and Bill each order (`recurAutoInvoice`, which Mantle lets only `RECEIVABLE_EDIT` turn on).
- On a base Sales reads (`find#RecurringSalesOrders`, its row), a **Recurrence** box beside the holds (state, schedule and
  zone, dates, next order, last order made with a link, agreement, Bill each order, last failure; kept in a peek), and the
  actions **Pause** `h` and **End** `x` with a reason (End with an optional later date), **Resume** `r`, **Make now** `P` (the
  due occurrence ordered now, keyed by the render, so a second click answers the same order; opens the order made, or says why
  not) and **Schedule** `E`, each where the row says the user may, at the base's revision (`change#`, `store#SalesRecurrence`).
  A base shows none of an order's Hold, Release, Un-approve, Close, Clone, Return, Propose change, Close Part and Complete Part:
  it is only the schedule. A base made recurring before Sales (no purpose) is a base Mantle reads too, and shows the box.
- **Find Order**: a **Recurring** queue (`MARBLE_ORD_RECUR`: sales, approved, with a cadence; Sell's), its condition moved from
  the list's XML into `OrderQueues.condition` (`onlyRecurring`) so the count agrees with the list.

**The supplier's acknowledgement (§6.3 C)**, `template/order/PurchaseAcknowledgement.js`:

- On a purchase order of one part in a status Mantle acknowledges (approved, sent, processing, held), **Acknowledgement** `K`:
  their reference and date, the outcome (accepted, accepted with changes, rejected; the last two with the supplier's reason,
  Mantle's `REASON_REQUIRED`), a promised date for every product line, how it was received (`evidenceText`), at the revision
  the page read and an operation key of the render.
- Each line's **Promise** (`OrderDetail/PromiseItem`, a dialog from the row: the line, ordered, asked for, then the promised
  date and quantity), the same service for the line alone; the revision's acknowledgement stays as recorded.
- The band shows the state (`Acknowledged · Accepted with changes · 2026-12-04 · <the reason>`, a warning when not accepted, or
  `Not acknowledged by the supplier` on a sent order, or the older revision acknowledged); the lines of a purchase order have
  a **Promised** column (the date, and the quantity when it differs; a warning colour when later than asked).
- **Find Order**: a **PO unacknowledged** queue (`MARBLE_PO_UNACK`: purchase, Sent or Processing, `acknowledgedRevision` empty
  or not the order's `orderRevision`; Buy's), a find-dialog check of its own (`notAcknowledged`).

**Agreements (§6.5 C)**, `template/party/SalesAgreement.js`, on Party › Agreements (Setup's) and now Customer › Agreements
(the same screens mounted under Customer, so Sell, which holds `SALES_AGREEMENT_EDIT`, reaches them):

- **New Agreement** of type Sales or Product makes a draft through `create#SalesAgreement` with the party as its customer (any
  other type as before); Find Agreement shows each one's status.
- **Edit Agreement** of a customer agreement reads `get#SalesAgreement`: a band (id and name, type, status, the parties, the
  dates, currency, revision; the agreement it renews or its renewal), **To activate** (each of Mantle's `activationIssues` of a
  draft, as it words them), the actions **Activate** `a` (the customer's acceptance when no signed document is attached, a start,
  a comment), **Renew** `y` (a dated draft copy, which opens), **Edit** `E` (name, text, the dates and currency of a draft, a
  later end of an active one, a reason) and **End** `x` (a reason; a draft is cancelled, an active one closed now or at a date),
  the header as label and value, then **Items and prices** (add an item with its negotiated price, a row's Price, Remove),
  **Parties** (add the customer's signer or another, Remove) and **Terms** (add, Remove), each through
  `store#SalesAgreement`, `store#AgreementParty`, `store#AgreementItem`, `store#AgreementTerm` at the revision read, so an
  agreement made in Marble can now be completed and activated.
- Any other agreement keeps the direct edit. A customer agreement's direct edit (header, terms, items) is refused by the
  screen's transitions (`SalesAgreement.direct`); its documents are added or changed only by one Mantle lets change it
  (`SalesAgreement.content`: a signed document is its acceptance evidence). A user Mantle does not show it to (no Sales read of its
  organization, as Setup) gets "a customer agreement, kept by Sales" and no edit.

**Find Return's header (§11)**: the queues and the tools as Find Order's (`row items-center no-wrap`, the quick filter a big
row, its tooltip naming the RMA); its queues, quick filter, selection and New menu were already the §5.3 pattern.

**Keys** ([Codes and keys](../docs/Codes-and-Keys.md)): `h` Pause, `r` Resume, `x` End, `E` Schedule (recurring order), `P` Make
now; `K` Acknowledgement; `a` Activate, `x` End, `y` Renew, `E` Edit (agreement). The recurrence's keys are in their own file
(`RecurrenceActions.xml`), as a quote's are, since a base never shows the order's Hold, Release, Close and Place.

## Decisions

- **Two recurring-order models side by side.** Mantle's Sales recurrence (a base that is a copy, with its zone, dates, pause,
  agreement and revision, read by `recurrenceOf`) and Marble's own (the order itself made the template by `update#OrderRecur`)
  run on the same worker (`create#RecurringOrders` orders every approved order with a cadence). Order Detail shows the
  Recurrence box for a base Mantle reads, and makes a sales order recurring only through Mantle, because Mantle's model keeps the
  source order an ordinary order (shipped and billed) and carries the rules Marble's dialog lacked: the revision, a reason for a
  pause or an end, the agreement guard, auto-invoice behind the finance right, `SALES_RECURRENCE_MANAGE` and the seller's scope.
  Marble's own schedule stays for the orders Sales' recurrence does not take: a purchase order, an order between internal
  organizations, and a sales order already scheduled in place with a purpose Sales does not read as a base (`OrpSalesOrder`, as
  D10 sets). It is refused on a base of Sales' (`OrderRecurrence.inPlace`).
- **A base shows only its schedule's actions.** Un-approve, Close, Clone and the after-sale actions are hidden on a base: Mantle
  lists only an approved base, so an un-approved one would fall out of the Recurrence box and look like an order.
- **Overdue acknowledgements are not a queue.** Overdue means unacknowledged past the buying policy's reminder days since the
  revision was first emailed (BOSS's `ironstone` `find#Acknowledgements` reads the order emails per order); Marble's entity find
  cannot say "first sent" without a list of ids per order, so the queue is the unacknowledged ones, oldest placed first. Mantle's
  `find#OverdueAcknowledgments` is EDI's (997s), not a supplier's acknowledgement.
- **A line's promise is a dialog screen** (`PromiseItem`), not a form in the line's row: the row is already a form (its edit),
  and a form inside it would nest.
- **Agreements under Customer.** Party › Agreements is Setup's group; customer agreements are Sell's work (Sell holds
  `SALES_AGREEMENT_EDIT`), so the same screens are mounted as Customer › Agreements rather than granting Sell the Party screens.
- **Renew takes `y`**, Clone's letter: a renewal is a dated copy.

## Left

- Recurring orders: Sales' recurrence list as a screen of its own (`find#RecurringSalesOrders` by state and customer) and
  subscriptions (`find#SalesSubscriptions`, `add#SubscriptionFollowUp`) are not ported; the Recurring queue is the list. A base's
  lines are not edited in Marble (Un-approve is hidden on it); a failing base's retry is Make now.
- Acknowledgements: the overdue queue (above) and reminders (`send#PurchaseReminder`) are not ported; the evidence file
  (`contentFile`) is not offered (the order's attachments box takes files).
- Agreements: templates (`isTemplate`, start from a template), the agreement print (`get#SalesAgreementPrint`), its connections
  (the order lines priced from it) and history are not shown. A purchase agreement keeps the direct edit, Buy's alone
  (Purchasing's services are not in this batch's scope).
- Not checked in the browser; the terminal was (below).

## After the review

- **Add party had no choices** (its drop-down named the party search, which Edit Agreement does not have). It now lists the
  parties Mantle admits (`SalesAgreement.partyOptions`): the customer and its current contacts, the organization and its
  people; the role is Agreement signer by default, also under Customer, whose pre-actions put `roleTypeId` in the context.
  The html render checks a contact is offered.
- **A base left Find Order.** `OrderQueues.condition` leaves out a base (`OrpRecurringTemplate`) but for the Recurring queue or a
  Purpose chosen, so no queue (To ship, To invoice) lists it; Find Order's selection refuses a base
  (`OrderRecurrence.isBase`: a cadence on a marked order, or on a sale with no purpose) with "a recurring order: use its End
  on Order Detail", as Mantle's batch would close or complete it past End and its reason.
- **Marble's own schedule by rule, not only by hiding.** `OrderRecurrence.inPlace` (the transition) reads the order and its part
  and refuses unless Order Detail offers it (`of().inPlace`): never on a base, marked or a no-purpose sale with a cadence, nor on
  a sale not yet recurring, so a post by hand makes no base past `SALES_RECURRENCE_MANAGE` and auto-invoice's
  `RECEIVABLE_EDIT`, and changes none past its revision. Marble's own stays for an order that is not a sale and a direct sale
  (`OrpSalesOrder`) already scheduled in place. A user Mantle answers nothing for sees no in-place dialog on a base either.
- **Agreements by type.** New Agreement offers the types the user may make, under Customer the customer agreements alone; an
  agreement of another type is changed directly (header, terms, items, documents) only by Buy's `PURCHASE_ORDER_EDIT` for a
  purchase agreement and Setup's `CONTACT_ADMIN` for any other (`SalesAgreement.mayDirect`), and shown read only otherwise. Sell
  no longer edits a purchase agreement through Customer › Agreements.
- **A promise only after an acknowledgement.** Mantle records a line's promise on an unacknowledged revision as that revision's
  acceptance, today; so the row's Promise is offered, and taken, only once the order's current revision is acknowledged
  (Acknowledgement's promised date covers every line before that).
- Edit agreement posts a draft's currency (now a drop-down) and start only; an active agreement's are not posted, so a zone
  difference cannot look like a change (`DATE_LOCKED`). Keys `L` Add item, `H` Add party, `T` Add term. On a base Order Detail
  also leaves out Email, the part's edits and parties, the payment shortfall, Reserve and the band's second recurring label.
  Find Agreement's unused `editParty` transition is gone.

## Tests

- mr-marble `test/SellRecords.spec.js` (new, regression, 3 features, 0.55 s of feature time; after the review also: an approved
  no-purpose sale refused Marble's own schedule, the base left out of Find Order's list and refused by its selection's Close, a
  promise before the acknowledgement refused, the contact offered by Add party, a purchase agreement's direct edit and New
  refused to a Sales reader):
  - recurring: an approved sale is offered Recurring through Mantle and a purchase order Marble's own; Recurring makes a base (the
    source keeps no cadence); Make now makes one order for the due occurrence and a second click with the key answers it; a
    Sales reader sees the base and is refused Pause (`PERMISSION_DENIED`), and does not see another seller's base; Pause
    without a reason refused, Pause, a stale Resume refused (`REVISION_CHANGED`), Resume, End; Marble's own schedule refused on
    the base; the Recurring queue finds the base and not its source.
  - acknowledgement: refused to the reader, without the supplier's reason and at an older revision; recorded with their
    reference and a date for every line; a line's promised quantity; the PO unacknowledged queue lists the other order only.
  - agreements: New makes a draft through Mantle; Activate refused for its needs (`PARTIES_REQUIRED`); the signer and a priced
    item added; the one html render of Edit Agreement (To activate, the needs, Activate, the item, no direct-edit form); the
    direct edit refused; activated; End refused to the reader; renewed (a draft linked as the renewal); End without a reason
    refused, then closed.
- `./moq test mr-marble` (with a detached mr-boss worktree in this batch's tree for BOSS's demo data, which FindOrderQueues and
  OrderDetailActions read; without it their setups fail on the base commit too): 159 of 159 features, 19.7 s of 22 s; after
  the review 159 of 159, 18.3 s.
- `moqui lint --screens` against the branch's base, mr-marble's lines alone (the base run had no mr-boss): no new finding (line
  numbers moved only); no Marble screen in the TUI worklist; keys that never act: 0. Again after the review: the same.
- Terminal, `moqui tui --snapshot` at 132 x 43 and 80 x 24 on records loaded for it: a base's Order Detail as `marble.sell`
  (the Recurrence box, Pause, Schedule, End on the key line); an approved sale's (Recurring); a sent purchase order's as
  `marble.buy` (the acknowledgement in the band, `K`, the Promised column); Find Order's Recurring and PO unacknowledged queues;
  Customer › Agreements' Find and Edit Agreement as `marble.sell` (To activate, the actions, items, parties and terms); Party ›
  Agreements as `marble.setup` ("kept by Sales"); Find Return.
