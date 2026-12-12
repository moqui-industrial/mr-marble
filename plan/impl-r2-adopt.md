# MR Upgrade round 2, batch `r2adopt`: Marble adopts the round 2 framework features

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Framework bullet, on branch `mru/r2adopt` of mr-marble, over what
mr-moqui's round 2 framework batch built (`plans/archive/MR-Upgrade-Framework.md`, Round 2). No other repository changed.

## Built

- **Order Detail's status bar** moves and keys Place `P`, Approve `a` and Send `S` (`shortcuts`, as Edit Invoice's), posting
  `changeOrderStatus`, which names the verb by the status moved to (`OrderScreens.changeStatus`: the same
  `apply#OrderBatchItem` operations as before, so Mantle checks the organization, permission and status). Its moves are
  `orderStatusMoves`: Place while `mayPlace` and nothing warns (else the Place Warnings dialog, as before), Approve while
  `mayApprove`, Send on an approved purchase order (never a quote). The keyed Place, Approve and Sent buttons
  are gone, and with them `sendOrder`; `placeOrder` and `approveOrder` stay for Place Warnings, Uncomplete and the load script.
- **Text that no longer applies.** "A posting review is waiting" (Edit Transaction) and "A settlement review is waiting"
  (`template/account/Settlement.xml`) are gone: both clients open the dialog the review answers with (`_openDialog`).
  `skill/apply-payment.md` and the terminal feature of `MoneySettlementWalk` now read the review in the dialog.
- **Side box ids** on the record screens (short and stable, `NotesBox`, `PaymentsBox`, ...), so the box memory, keyed by the
  screen holding the box, keeps each: Order Detail (3), Edit Invoice (8) and its three item screens, Edit Budget, Edit Time
  Period, Edit Financial Account, Edit GL Account, Edit Party (17), Financial Info (9), Edit Agreement, Edit Customer, Edit
  Vendor, Edit Category, Edit Product (8), Edit Assocs, Edit Feature, Edit Feature Group, both Content Details, Edit Product
  Store, Edit Promotion, Edit Promo Code, Edit Request, Picklist Detail, the wiki page and Edit Wiki Blog, Edit Survey and
  its Fields, and My Account's Event Detail, Task Detail, Edit Request and Edit Message; `template/basic/StatusWidgets.xml`'s
  two boxes (`StatusHistoryBox`, `StatusChangeBox`; Picklist Detail's own status box is `LoadStatusBox`). A box in an
  iterate takes the row's suffix from the macros.
- **The order header** (`HeaderForm`, display fields in `field-row`s of three) is full width, above the approval, holds and
  customer notes boxes: in the terminal at 132 columns its three cells stand side by side (in a 7/12 column they had 25
  columns each and stacked), and in the browser F1 draws them as label and value in thirds. At 80 columns they stack, label
  beside value.
- **Home.** Marble's `SavedFindsSection` is the framework's `saved-find-pins` (`under` Marble's SimpleScreens, as before)
  and `recent-records` (`app="marble"`, `screen-root` the app root); the flow map stays below them.

## Decisions

- **Un-approve stays a button.** A bar keys a move by the status it moves to, and Un-approve moves to Placed as Place does:
  one key per status. Place keeps `P` on the bar; Un-approve keeps `u` as its own button.
- **The bar's questions follow §5.1** (after review). A bar has one `confirm` and one `title` for its moves, but an order
  offers one move at a time (Place and Approve together only on a hold with none open), so both are the move's, as
  expressions: `confirm="${orderStatusConfirm}"` is true while Send is offered or Approve has approval warnings or rules it
  decides; Place never asks (Place Warnings is its guard). The title names those warnings and rules only while Approve
  asks ("Approve: order X with these warnings: ...?"); Send asks "Send: order X by email to ...?". The qvt and tui renderers expand
  `confirm` (the server-static one does not, and Order Detail is not static). **The XSD does not:** `status-bar@confirm`
  is `boolean`, not `boolean-expandable`, so a schema-validating editor flags it; `lint --screens` does not check it.
  On the hold with none open, a Place beside an Approve that asks asks too.
- **Not done:** Approve's warning colour. A bar's button takes its colour from the status (the color map, `isNext`,
  `isDanger`), not from the screen.
- On a non-quote order at Proposed the move reads "Place from Quote" (Mantle's `transitionName`); its key is `P`, and the
  agent's `do Place` names it (the one label holding "Place"), checked in the terminal.
- **Entry rows.** Order Detail's and the receipt's entry rows are `form-single`s after their lists (as are the prices' and
  picking's), already coming back to their field by the form's `focus-field`; none is a form-list's row, so none takes a
  list's `focus-field` and `transition-last-row`. The receipt's row holds lot, expiry, location and serials, which have no
  column in the lines.
- Boxes left without an id: list and report screens (Quick Lookup, Quick Search, the dashboards and reports, Find Budget,
  Find Supplier, Find Survey, Response Stats, the content lists and compares, Report Builder fields, `LedgerCharts`), the
  Pack screens (a work screen, not a record), and My Account's own Contact Info, Account, Git Access and Single Message.

## Left for the other batch (r2stock's screens, not edited here)

Side boxes with no id: Edit Payment (8), Shipment Detail (9), Shipment Items (3), Shipment Packages (2), Edit Return (2),
Edit Run (3), Run Products (2), Find Run (1), Edit Physical Inventory (1), Edit Asset Maintenance (1), Edit Asset Pool (2),
Edit Container (1), Edit Payment Method (1), Task Summary (11), Project Summary (1), Git Commit (2).

## Checked

- Terminal (`moqui tui --snapshot`, 132x43 and 80x24): Order Detail of an approved PO (`[ Send ]`, `S=Send`, `u` beside it),
  a placed one (`[ Approve ]`; `a` asks with the warnings, Yes approves through `changeOrderStatus`), an open one with
  warnings (Place Warnings); the header three across at 132, stacked at 80. The home as `marble.sell` (not ADMIN): a pin of
  the user's own saved find with its count (1, as its list shows the user), a pin of a list the user may not open left out,
  and the recent records the terminal posted (two orders and a customer opened by the agent). Edit Invoice, Edit Party, Edit
  Product and Edit Transaction draw their boxes.
- `moqui lint --screens`: no finding in the changed files; "Screen action keys that never act: 0" (the cross-file key check
  included).

## Tests

- `RecordPeek`: the peek's order now has an address, a method and a line of no amount, so Place has no warnings and the
  bar's move; its one qvt render checks the bar's `shortcuts` and transition and no `placeOrder` button.
- `MarbleAccess`: its dashboard render as a Full user (not ADMIN) has both widgets and the pin of the user's own saved find
  of Find Order (its link with `formListFindId`).
- `OrderDetailActions` (after review): the approve after the release posts `changeOrderStatus` with `OrderApproved`; a post
  with `OrderCancelled` is refused and the order stays Placed. `RecordPeek` also checks Place's `:confirm="false"`.
- `MoneySettlementWalk` (acceptance, changed, so run alone): the terminal's review is read in the dialog.

Run on the main checkout's release binary with this runtime (demo data loaded): `./moq test mr-marble` 137 features
passed in 40 specs (mr-marble 16.0 s of 22, after review); `./moq test-client mr-marble --serve` 3 passed (9.1 s of 14);
`./moq accept mr-marble --spec MoneySettlementWalk` 2 passed. Not run (acceptance, unchanged): `OrderHoldWalk` and
`OrderHoldTerminal` press Approve's key and confirm, which the bar's key does the same way, and the terminal one looks for
"with these warnings" in the question, which the bar's title keeps.
