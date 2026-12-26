# Codes and keys

Marble ERP is made to be used from the keyboard: type a record's code and id anywhere, go to a list with two keys,
act on a record with one, and create a record from any screen. All of it works the same in the browser client
(`/qapps/marble`) and in the terminal (`moqui tui`), in either key scheme (Modern or Classic).

## Record codes

Open the palette (Ctrl+K, or ⌘K on a Mac) and type a two-letter code, then a value:

| Typed | Opens |
| --- | --- |
| `so 100000` | Sales order 100000 (by its id, display id or external id), then the find of sales orders for the text |
| `so` | The find of sales orders |
| `so acme` | The sales orders of each customer whose name has "acme", then the find with the text |
| `100000` | Every record with that id, as Quick Search looks it up (an id has a digit, or is an upper case id with an underscore) |

Enter opens the first row. While Marble is the current app its records come first in the palette; from another app,
start the text with `=` (`= so 100000`) to see Marble's records alone. The last row of a code is always its find, and
"More" opens Quick Search with the value.

| Code | Record | Code | Record | Code | Record |
| --- | --- | --- | --- | --- | --- |
| `so` | Sales order | `pr` | Product | `gl` | GL account |
| `po` | Purchase order | `ct` | Category | `tx` | Accounting transaction |
| `iv` | Invoice | `as` | Asset | `pd` | Time period |
| `py` | Payment | `lo` | Lot | `bg` | Budget |
| `sh` | Shipment | `fa` | Facility | `fn` | Financial account |
| `pk` | Picklist | `rn` | Production run | `pj` | Project |
| `rt` | Return | `cu` | Customer | `tk` | Task |
| | | `su` | Supplier | `rq` | Request |
| | | `pt` | Party | `wk` | Wiki page |

A code with a name finds records by their name too (`pr widget`, `gl cash`, `cu joe`). For orders, invoices and payments
the name is the other party's: `iv acme` lists the invoices of each customer or supplier named like "acme".

You see only what you may open: a code of an area you are not given (Accounting's `iv` for a sales user) answers
nothing, and another organization's records are not shown.

## Go-to keys

Press `g`, then a key. In the browser the keys work anywhere but in a text field; in the terminal `g` waits three
seconds for the next key and lists the choices on the message line (`/`, `g` or Enter opens the path prompt instead).

| Keys | Goes to | Keys | Goes to | Keys | Goes to |
| --- | --- | --- | --- | --- | --- |
| `g o` | Orders | `g r` | Products | `g j` | Projects |
| `g i` | Invoices | `g a` | Assets | `g t` | Tasks |
| `g p` | Payments | `g f` | Facilities | `g q` | Requests |
| `g s` | Shipments | `g n` | Production runs | `g w` | Wiki |
| `g k` | Picklists | `g l` | GL accounts | `g m` | Accounting |
| `g e` | Returns | `g x` | Transactions | `g d` | Marble home |
| `g c` | Customers | `g y` | Parties | `g O` | Active organization |
| `g u` | Suppliers | | | | |

`g O` is `g` and then a capital O: Shift+O in the browser, and in the terminal the O typed (with Shift). While Marble
is the current app its keys come before another app's of the same key: with IronStone BOSS installed, Commons' global
`g c` (Contacts), `g k` (Tasks), `g l` (Calendar), `g f` (Files) and `g n` (Notes) are Marble's here, and its `g h`
and `g v` stay. `?` in the browser and F1 in the terminal list the keys of the screen you are on.

## Record action keys

Every action of a record screen is a button with its key on it. Press the key with the focus anywhere but in a text
field: a link is followed, a dialog opens, and an action that cannot be taken back asks first, as a click would. A
capital is the letter with Shift. Inside an open dialog its own keys act. The browser's `?` lists them under "This
screen"; the terminal shows them on the key line (`h=Hold`), in F1, and first in F10. Plain HTML (`/apps/marble`) gives
them to the browser as access keys. A status bar's buttons have keys too (Order Detail's Place, Approve and Send, Edit
Invoice's Approve and Finalize, Edit Payment's Validate), and ask first where their clicks do.

One letter is one action, the same on every record that has it. These letters mean the same everywhere in Marble:

| Key | Action | Its name on a record |
| --- | --- | --- |
| `a` | Approve | Approve (order, budget, bill), Accept (quote, placed as an order), Validate (payment), Authorize (return), Activate (product, agreement), Release (BOM, production order), Approve (expense claim) |
| `u` | Undo the last step | Un-approve (purchase order), Revise (quote, back to a draft), Resume (invoice, back to In Process), Reopen (period), Unrelease (production order), Un-post (transaction), Return (expense claim, to its claimant), Withdraw (expense claim, its claimant's), Recount (a submitted count, back to counting) |
| `U` | Reinstate | Reinstate (a cancelled invoice) |
| `x` | Cancel or close | Close (order, budget, period), Withdraw (quote), Cancel (invoice, payment, return, shipment, production order, budget draft, expense invoice), Discontinue (product), End (recurring order, agreement), End credit limit (customer) |
| `X` | Cancel for good | Cancel with payments (invoice), Cancel with invoices (payment), Decline (quote, the customer's), Obsolete (product), Scrap (asset), Refuse (expense claim, a purchase order that waits for approval) |
| `h` | Hold | Hold (order, bill, asset, production order), Pause (recurring order) |
| `r` | Release a hold | Release (order, bill), Release hold (asset), Release credit hold (customer), Resume (production order, recurring order) |
| `p` | PDF or print | PDF (order, invoice), Statement PDF, Check PDF, RMA, Pick |
| `l` | Email | Email (order), Past due email (invoice), Email RMA (return) |
| `S` | Send | Send (invoice, quote, a purchase order to its supplier, customer statements), Deliver (payment), Submit (expense invoice or claim, a count for its review) |
| `i` | Invoice from it | Invoice (order), Draft bill (receipt), Bill project |
| `d` | Ship | Shipment (order), Ship (shipment), Ship transfer (transfer) |
| `w` | Receive | Receive (order), Receive all (receipt), Open receipt (Receive Purchase) |
| `A` | Apply a review | Apply (settlement on an invoice or payment, price changes), Settle (return), Create Picklists (after the preview), Commit (a bank statement import), Acknowledge import (BOM), Make (a previewed batch of promotion codes), Review (a submitted count) |
| `R` | Reverse | Reverse (transaction), Refund (payment), Credit memo (invoice) |
| `E` | Edit | Edit (quote, asset, facility, BOM, run, task, shipment header, agreement, wiki page), Schedule (recurring order), Correct description (posted transaction), Enter counts (a count in progress) |
| `L` | Add line | Add line (invoice, transaction, budget), Add item (agreement), Found stock (a count) |
| `J` | Adjust | Adjust (invoice), Adjust stock (asset) |
| `y` | Clone | Clone (order, product, store, task, project), Renew (agreement: a dated copy) |
| `z` | Audit log | Audit log |

The other letters mean one action within a part of Marble, and may mean another in another part:

| Key | Orders and money | Stock and production | Catalog and stores | Work |
| --- | --- | --- | --- | --- |
| `b` | New bill | Pack (the Pack screen) | New supplier price | Labels (task) |
| `m` | Propose change (order) | Move (asset) | | Assign to me |
| `q` | Quick items (order) | Quarantine (asset) | | |
| `t` | Return label (return) | Tracking (shipment) | | Timer |
| `B` | Buying profile (supplier) | Rates & Labels (pack) | | |
| `C` | Close remainder (return), Close year (period) | Complete (pack, production order) | | Resolve (request) |
| `D` | Find duplicates (party) | Un-ship, Un-deliver (shipment) | | Set due |
| `F` | Finalize (invoice) | Finish (pick, receipt) | | |
| `G` | Generate fiscal periods | Start (production order, a planned count) | Generate variants (a product's variant builder), Generate codes (promotion) | |
| `H` | Add party (agreement), Ask for release (a held bill) | Change holder (asset) | | |
| `I` | Assign to organization (GL account) | New meter reading (asset) | | Reassign (task) |
| `K` | Confirm (payment cleared), Acknowledgement (purchase order, the supplier's) | Refresh tracking (shipment) | | |
| `M` | Resend confirmation (order) | Short pick (shipment) | | Move to project (task), Move or rename (wiki page) |
| `O` | Decide exception (return) | Backflush (production order) | | |
| `P` | Place (order), Propose (quote), Post (transaction), Make now (recurring order: the due order, where Place never shows) | New run (BOM), Post (a reviewed count) | | Convert to project (request) |
| `Q` | Revise (budget) | Make BOM (legacy run) | | To request (task) |
| `T` | Terms (supplier), Credit limit (customer), Add term (agreement) | TX entries (asset) | Tree (category) | Make task (request) |
| `V` | Void (payment) | Validate (BOM), Preview Picklists | | Restore version (wiki page) |
| `W` | Apply to an invoice (credit memo) | Weigh (pack) | | Clock in (task) |
| `Y` | Record payment (invoice) | Record delivery (shipment) | | Repeat (task) |

My Account has its own: `M` Mark all read (notifications), `W` Sign out other sessions. Mark read and Sign out act on a
selection and Approve and Refuse on an approval's row, where a key is left out (every row would have it).

The keys a client keeps for itself are never an action's: `c`, `e`, `f`, `g`, `j`, `k`, `n`, `N`, `o`, `s`, `v`, `?`,
`[`, `]`, the digits and the terminal's symbols. `moqui lint --screens` reports a key on a screen that would never act.

## Lists

A list opens one line a row, with its queues above it (To approve, Held, Unpaid, Overdue, ...) and a quick filter
beside New that takes an id, a reference or a party's name. A queue may open a list of its own: Find Shipment's POs to
receive lists the purchase orders still to receive, and Find Invoice's Received, not billed the receipts to bill.

| Keys | On a focused row (browser and terminal) |
| --- | --- |
| Up, Down (`k`, `j`) | The row before and after; Home and End the first and last |
| Enter | Open the row's record; in the terminal's Classic scheme Enter edits a row with fields, and Right opens it |
| `e` | Edit the row |
| Space | Select the row; `*` in the terminal selects all |
| `f` | The list's find |

In the browser, Tab or a click on a row starts the row keys; they never act while a field in the row has the focus.
The selected rows' actions (Approve, Hold, Close, ...) are buttons on the selection bar, each row reporting its own
result; in the terminal they are buttons after the list, and in F10. From 1280 px the main lists (orders, invoices, payments,
shipments, products, parties, returns, tasks) open a record beside the list in a peek, and Up and Down walk it.

## Next and previous record

A record opened from a list keeps the list's page: `[` and `]` open the record before and after it, on the same tab,
and the header (browser) or title line (terminal) says where it is (`5 of 212`). Past the page's first or last row a
message says so. Another screen, or the list found, sorted or paged again, ends the walk.

## Dialogs and entry rows

A dialog's first field has the focus and Enter submits it. Some dialogs stay open after a save, for a run of entries:
Add line on a journal entry and a budget, and New supplier price on a product, which keeps its supplier, customer and
currency for the next one. The list behind shows the new row; Esc ends the run.

The lines of an order, a receipt and a product's prices end with an entry row: type the product (or price), the
quantity, Enter, and the line is added. Where Marble reviews before it posts (Post on a journal entry, Apply on a
settlement, Settle on a return, Preview Picklists), the review comes back in the same dialog, in the browser and the
terminal alike.

## In the terminal

The keys above work in both terminal key schemes, Modern and Classic (5250 style), which are the user's choice or the
theme's, never Marble's. What differs between them is the terminal's own: Back is Backspace in Modern and F3 in
Classic, Esc with nothing open is the palette in Modern, PgUp and PgDn are also F7 and F8 in Classic, and on a list row
Classic's Enter edits a row with fields. F10 lists every action of the screen, the selected rows' and the focused row's
included, so an action is reachable even where its key is taken. Designed for 132 × 43; usable at 80 × 24, where a
list shows its first columns and Shift+Right brings the rest. F9 shows the menu; it starts closed for a Marble user.

## Palette actions

Type `>` in the palette for the actions alone, or a few letters of one: "New sales order", "Find invoices", "Receive
payment", "Send payment", "New task", "Choose active organization". There is an action for the main find and the create
of each menu entry.

## Quick create

`+` in the browser's header (and `c`, its first kind in the current app), or F6 and the palette's actions in the
terminal, creates a record in a dialog without leaving the screen: sales order, purchase order, invoice, bill, incoming
and outgoing payment, customer, supplier, product, project, task and request. Create opens the new record.

In the browser the dialog starts from the record on screen: on a customer, supplier or party screen (Edit Customer,
Edit Supplier, Edit Party and their tabs) the party is the customer of a new sales order, invoice, incoming payment or
request, the supplier of a new purchase order or bill, the payee of an outgoing payment and the client of a new
project; on a project or a task of a project, a new task is in that project. The terminal's F6 opens the same dialogs
without the record, so they start empty.

## The active organization

The chip in the browser's header shows the active organization, or "All organizations". Choosing it, the palette's
"Choose active organization" or `g O` opens the Organization screen: your organizations, each with Choose, and All
organizations to clear it. Marble's lists then show the records of the active organization alone; with none, those of
all of your organizations. In the terminal, Enter on a row chooses it.

## Home

The Marble home (`g d`) lists your saved finds of Marble's lists, each with the count of rows it finds for you, and the
records you last opened in Marble, in the browser or the terminal, above the flow map. A pin opens its list with the find,
a record its screen; a record you may no longer see is left out. Save a find from a list's Find Options.
