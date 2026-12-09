# MR Upgrade round 2, batch `r2adopt`: Marble adopts the round 2 framework features

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §11 Left's Framework bullet, on branch `mru/r2adopt` of mr-marble, over what
mr-moqui's round 2 framework batch built (`plans/MR-Upgrade-Framework.md`, Round 2). No other repository changed.

## Built

- **Order Detail's status bar** moves and keys Place `P`, Approve `a` and Send `S` (`shortcuts`, as Edit Invoice's), posting
  `changeOrderStatus`, which names the verb by the status moved to (`OrderScreens.changeStatus`: the same
  `apply#OrderBatchItem` operations as before, so Mantle checks the organization, permission and status). Its moves are
  `orderStatusMoves`: Place while `mayPlace` and nothing warns (else the Place Warnings dialog, as before), Approve while
  `mayApprove`, Send on an approved purchase order. The keyed Place, Approve and Sent buttons are gone, and with them
  `sendOrder`; `placeOrder` and `approveOrder` stay for Place Warnings, Uncomplete and the load script.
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
- **The bar confirms its moves**, as Edit Invoice's and Edit Payment's do (`confirm` is a fixed attribute): Place and Send
  now ask, where the buttons did not. Approve's question names the approval warnings and the rules approving decides,
  through the bar's `title` ("Approve: order X with these warnings: ...?"), so nothing it asked before is lost. The skills
  say `do Yes` after each.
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
- `MarbleAccess`: its dashboard render as a Full user (not ADMIN) has both widgets.
- `MoneySettlementWalk` (acceptance, changed, so run alone): the terminal's review is read in the dialog.

Run on the main checkout's release binary with this runtime (demo data loaded): `./moq test mr-marble` 137 features
passed in 40 specs (mr-marble 14.6 s of 22); `./moq test-client mr-marble --serve` 3 passed (9.3 s of 14);
`./moq accept mr-marble --spec MoneySettlementWalk` 2 passed. Not run (acceptance, unchanged): `OrderHoldWalk` and
`OrderHoldTerminal` press Approve's key and confirm, which the bar's key does the same way, and the terminal one looks for
"with these warnings" in the question, which the bar's title keeps.
