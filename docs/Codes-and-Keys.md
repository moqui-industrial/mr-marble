# Codes and keys

Marble ERP is made to be used from the keyboard: type a record's code and id anywhere, go to a list with two keys, and
create a record from any screen. All of it works the same in the browser client (`/qapps/marble`) and in the terminal
(`moqui tui`), in either key scheme (Modern or Classic).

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

The Marble home (`g d`) lists your saved finds of Marble's lists above the flow map; each opens its list with the find.
Save a find from a list's Find Options.
