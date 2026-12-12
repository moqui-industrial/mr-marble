# MR Upgrade: Marble ERP as the power-user app

Dec 5, 2026 — first draft, with the decisions of §4 made the same day. Phases 0 to 5 were built on Dec 9, 2026, and
phase 6 (the **C** ports, D4 and D8) in round 3 on Dec 10-11;
[11 Implementation status](#11-implementation-status) says what was built, what was left and what was decided on the way.

Marble ERP came to MR Moqui as a port of the Moqui Java application. IronStone BOSS has since been built beside it on
the same Mantle data: sixteen apps, each for a role, designed to be easy to learn. This plan gives Marble a purpose of
its own next to BOSS: **the one compact app for people who know the business and the system**, who want every record
within a few keystrokes and would rather have speed than guidance.

Three things change, and one does not:

- **Structure stays.** One app, one menu, a find screen and a record screen for each kind of record, under
  `screen/SimpleScreens/` as today.
- **Features come from BOSS**, where they fit a screen Marble already has. New domains wait for a later effort
  ([3 Scope](#3-scope)).
- **The look is refined, not replaced**: denser, more regular, keyboard first. It moves away from BOSS on purpose,
  toward efficiency over ease of use ([5 UI direction](#5-ui-direction)).
- **The terminal becomes a first-class way to use it.** A streamlined app suits a TUI, and Marble is the app to prove
  it with ([5.6 The terminal](#56-the-terminal)).

Sections: [1 Position](#1-position) · [2 Where Marble is today](#2-where-marble-is-today) · [3 Scope](#3-scope) ·
[4 Decisions](#4-decisions) · [5 UI direction](#5-ui-direction) ·
[6 What to port, by area](#6-what-to-port-by-area) · [7 Work plan](#7-work-plan) ·
[8 Tests and documents](#8-tests-and-documents) · [9 Open questions](#9-open-questions) ·
[10 How this was researched](#10-how-this-was-researched) · [11 Implementation status](#11-implementation-status)

Paths without a component are in this repository. `mr-boss/...` and `mr-mantle/...` are the sibling repositories under
`runtime/components/addon/`, and `docs/...` is mr-moqui's.

---

## 1. Position

| | IronStone BOSS | Marble ERP |
| --- | --- | --- |
| For | A person in a role, who may be new to the system | A person who knows the business, the records and their ids |
| Shape | Sixteen apps, each with a home, queues and guidance | One app with everything in it |
| Starts from | What needs doing next | The record the user already has in mind |
| A record screen | Overview, tabs, one main action, the rest under More | One page, every action a button, lines edited in place |
| Changing a record | Guided and guarded: proposals, previews, confirmations | Direct, with the same rules enforced underneath |
| Where it runs best | Browser, phone for some roles | Browser at a desk, and the terminal |

Both run on the same Mantle data, side by side, and a deployment may have either or both. A change made in one is the
same record in the other. Marble does not depend on BOSS ([D1](#4-decisions)).

The README's line that Marble "is for those who use it on Moqui Java today" gives way to this position once the first
phase lands. Coming from Moqui Java remains true and stays in the README's migration section.

## 2. Where Marble is today

A working port: 371 screens, 842 forms, all converted, each driven once through the TUI
([MIGRATION-STATUS.md](MIGRATION-STATUS.md)). None has had the browser review the migration planned (the Validated
column is empty). What the research for this plan found:

**It runs in the new shell and uses none of it.** `/qapps/marble` gets the framework's header, palette (Ctrl+K), quick
create, tray and Assist. `screen/marble.xml` declares no `shell-providers`, and no screen declares a `context`. So the
palette finds Marble's screens by title and nothing else, `+` offers nothing of Marble's, there are no go-to keys, and
Assist is not told which record a screen shows. BOSS has a provider block on each of its 16 app roots and 179 `context`
lines; Marble has none of either.

**Mantle moved on and Marble's screens did not follow.** While BOSS was built, the rules went into new Mantle
services: holds with reasons, guarded status changes, stale-edit refusal, idempotent postings, organization and
facility scope, a permission for each kind of change. BOSS screens make 3,369 service calls and none is a direct entity
write. Marble's make 993, of which 277 are direct entity writes (`create#mantle.product.ProductPrice`), and many of the
rest call the older primitives. The result is not only missing features:

- An order held for credit cannot be released in Marble. Mantle's `approve#Order` refuses an order with an open hold
  reason (`ORDER_HOLD_OPEN`), and no Marble screen lists or releases one. Marble's own Hold button sets the status with
  no reason.
- Invoice status is changed by a direct entity update (`EditInvoice.xml`, `updateStatus`), past the closed-period,
  approval and separation-of-duty checks of `change#InvoiceState`.
- Prices, rate amounts, budgets, accounting preferences, task status and assignments are written directly, so
  price overlap rules, budget revisions, the closed-project check and the dependency loop check do not run.
- Receiving a whole shipment, moving stock and recording a physical change call the raw services, without the
  over-receipt tolerance, lot and serial tracking, quarantine and closed-period rules.
- Find Project lists every project, and the time and rate screens show client and worker rates to whoever may open
  them. BOSS reads these through Mantle's visibility and pay-rate checks.

[6.1](#61-first-the-writes) lists these by area. They come before any new feature.

**Access is one group with four permissions.** `MarbleErpAdmin` holds `INVOICE_APPROVE`, `ORDER_APPROVE`,
`CARD_NUMBER_EDIT` and `FISCAL_REOPEN`. Mantle now defines 133 permissions, which its newer services check, and its own
data grants them to `ADMIN` alone; BOSS grants them to its role groups. A Marble user who is not in `ADMIN` would be
refused by most of what this plan ports ([D3](#4-decisions)).

**It is less dense than it looks.** Measured on the demo data at 1440 × 900 in the browser client and at 150 columns in
the terminal:

| Screen | Today | Why |
| --- | --- | --- |
| Find Order, browser | 8 orders on a screen | Three fields stacked in each column, so a row is 67 px |
| Find Order, terminal | 11 orders on 45 lines | The same stacking: three lines a row |
| Order Detail header, browser | 10 fields take 330 px | Each read-only field is a 56 px box |
| Order part, terminal | 12 fields take 25 lines | A narrow column puts each label on its own line above its value |
| Find Invoice | 8 buttons on three lines above the list | One button for each of seven kinds of invoice, and the statement |

BOSS's own order list is two lines a row in the terminal, and its record screens spend more room than Marble's on
cards and overview boxes. Marble's strength is already there: its Find Order has over thirty find fields, and its order
screen shows every action as a button with nothing hidden under a menu. The work is to keep that and take the air out.

**The terminal mostly works, with known holes.** Lists, forms and dialogs draw as they are. The holes are in
[MIGRATION-REVIEW-NOTES.md](MIGRATION-REVIEW-NOTES.md): a list cell built from a nested section draws blank (the
party find's Matches, Find Return's order ids, Find Run's products), two screens have browser-only parts with no
terminal text (`Project/ProjectSummary`, `Order/OrderDetail/EditItem`), click-to-edit status fields offer no choices,
some row actions cannot be reached, and the terminal draws no chooser for the active organization (it is an
HTML-only block and a browser header plugin).

## 3. Scope

**In scope: a BOSS feature that fits a screen Marble has.** A feature qualifies when all of these hold:

1. Marble has the record and a screen for it.
2. BOSS has it built, not only designed.
3. It is a field, a column, a filter, a queue, an action, a dialog, a bulk action, a rule, or a tab of a record
   Marble already shows.
4. Its logic is in Mantle, or belongs there ([D1](#4-decisions)).

One exception, by decision: a small bill of materials screen, so that production runs can use Mantle's newer services
without BOSS ([D6](#4-decisions), [6.9](#69-production)).

**Out of scope, for a later effort.** Each is a domain or a workbench with no Marble screen to carry it:

| Area | Left out |
| --- | --- |
| Sales | Leads, opportunities, forecasts, targets, requests for quote, quote templates, the approval policy editor |
| Customer service | Cases, queues, service levels, saved replies, warranty, the return policy editor |
| Commerce and marketing | Carts, storefront authoring, feeds, store groups, reviews, campaigns, audiences, sends |
| Catalog | Price lists and rules, standard cost roll-up, units and packaging, translations, product import, catalog checks |
| Purchasing | Purchase requests, RFQs and awards, purchase agreements, replenishment planning, the approval queue and policies, bill matching, supplier scorecards and portal |
| Warehouse | Putaway rules, quality inspection, repack, traceability, count schedules, stock requests, manifests |
| Manufacturing | Routing editors, work centers, shop floor, quality gates, scheduling, MRP, subcontracting, cost close |
| Maintenance | Work orders, procedures, preventive plans, dispatch, bookings, customer repair |
| Accounting | Fixed assets, tax, collections and dunning, recurring invoices, payment runs, three-way match, reconciliation sessions and bank rules, journal templates, budget controls, the setup wizard |
| Projects and people | Sprints, backlog, timeline, resource planning, code hosting and merge requests, request intake, payroll, attendance, leave, recruiting, reviews |
| Shared | Files and drives, vault, notes, contact books, mail, chat, calls, dashboards and alerts |

When one of these is wanted in Marble later, it gets a find and a record screen in Marble's own style, not a mount of
the BOSS screen.

**Kept: what Marble does that BOSS does not.** These are not to be lost in the pass, and several are why a power user
would choose Marble:

- **Orders:** sales and purchase orders in one list; direct edit of a placed order's lines and terms with price and
  quantity history; several parts on an order; payments, promo codes and reservations on the order; Create Shipment and
  Create Invoice from it; non-product lines; Quick Items; standard cost on lines; Un-approve.
- **Accounting:** record and apply a payment on the invoice in one step; Adjust Invoice; debit and credit by GL account
  on an invoice and a payment; the posted-ledger tools (un-post, re-post, move an entry), which BOSS grants nobody;
  NACHA and Positive Pay files; single-period create and recalc.
- **Catalog:** every association type; clone with prices and associations; an action over a whole search result;
  locations, meters and maintenance on the product page.
- **Warehouse:** shipment header and item edits; manual reservation; pack, label and ship on one screen where BOSS
  splits them; Un-Ship; automatic packages.
- **Projects:** worker invoices from time; clock in for another person; piece counts and rates; request items with
  Create Purchase Order; full-text task search; wiki blogs, categories and compare.
- **Parties:** roles, classifications and identifications edited directly; person and organization conversion.

## 4. Decisions

Made on Dec 5, 2026.

| | Question | Decided |
| --- | --- | --- |
| D1 | **What Marble depends on.** BOSS's screens call 1,556 `ironstone.*` services, which Marble cannot reach without depending on mr-boss. | **Mantle only.** Nearly every BOSS *write* is already a `mantle.*` service; `ironstone.*` is mostly access checks, choice lists and list read models. Marble calls Mantle directly. Where a rule does live in `ironstone.*` and Marble needs it, the service moves to Mantle and BOSS calls it there ([6.14](#614-services-to-move-to-mantle)). List shaping stays in each app: Marble uses its own entity finds. |
| D2 | **Direct edit or guarded change.** BOSS lets a placed order change only through a proposal with a preview and a decision. | **Direct first, the proposal as a fallback.** Marble keeps direct edit wherever Mantle's generic services allow it, now through the services that carry the rules and behind a permission. Where Mantle refuses a direct change (stock picked, already billed), the screen offers the proposal path instead of only an error. |
| D3 | **Access.** One group with four permissions today. | **A full-access group and one group per menu group** (Sell, Buy, Stock, Make, Money, Work, Setup), each holding the Mantle permissions its screens need, registered as capability bundles as `MarbleErpAdmin` is. |
| D4 | **The record conversation and files.** BOSS's Chatter and RecordFiles panels are BOSS screens over `ironstone.*` services. | **Not in the first pass.** Marble keeps its notes, attachments and email boxes. They already share a store with BOSS: Mantle's record timeline reads the same `OrderNote`, `PartyNote` and `WorkEffortNote` rows Marble writes. Revisited after the record pass. |
| D5 | **My Account.** BOSS replaced it with Commons and Comms, which do far more. | **Left as it is.** Its open defects are fixed, My Tasks and time entry get the same ports as Marble's task and time screens, and nothing else is upgraded. |
| D6 | **Production runs.** Marble's runs are the legacy model; Mantle's newer production services need a run made from a released BOM, and Marble has no BOM screen. | **Both models side by side, and a minimal BOM screen in Marble.** A run made from a released BOM uses the newer services; a run without one stays legacy. Marble gets a find and a one-page edit for a product's BOM, with Release, so the newer model works without BOSS ([6.9](#69-production)). |
| D7 | **Density.** Compact is a user preference in the browser client; a screen can force only `handheld`. | **Compact as a default the user can change.** Marble's groups get `SHELL_DENSITY` `compact` as a group preference. No framework change. The preference is the user's in every app, so a Marble user sees BOSS compact too unless they change it. |
| D8 | **The report builder.** `SimpleReport` and My Account's scheduled finds overlap the framework's dataset screens, which Insights mounts. | **The framework's screens are mounted in their place**, in the last phase. It is a mount, not a port. |
| D9 | **The migration files.** They were at the repository root. | **Moved into `plan/` with this plan**: [MIGRATION-STATUS.md](MIGRATION-STATUS.md), [MIGRATION-REVIEW-NOTES.md](MIGRATION-REVIEW-NOTES.md) and `MIGRATION-INVENTORY.md`. The checklist's Validated column now means the screen pass of [7](#7-work-plan). |
| D10 | **Sales orders.** Mantle's `Sales*` services act only on orders that carry a purpose; Marble's `create#Order` sets none, and Marble has one order screen for sales and purchase. | **Purpose-bound services, one screen.** New sales orders and quotes are made through `create#SalesOrder` and `create#Quote`, purchase orders through `create#PurchaseOrder`. Find Order and Order Detail stay single, and an order shows the actions its purpose allows ([6.2](#62-sales-orders)). |
| D11 | **Terminal key scheme.** Modern or Classic (5250 style) is the user's or the theme's choice today, never an app's. | **Left to the user and the theme.** Marble's codes and keys work in both, and its guide shows both. |
| D12 | **Posted-ledger tools.** Un-post, re-post, force post, edit a posted transaction, move an entry, delete a transaction: BOSS grants them to nobody, and Marble to anyone who can open the screen. | **Kept, behind one permission** of their own, held by the full group and granted on its own, not with the Money group. |
| D13 | **Board, calendar and tree views** of a list, which pull against one line a row. | **A second view where it fits, never the default.** Find Task gets all three; another list gets a view only where its records have dates or a hierarchy. The list is what opens. |
| D14 | **Simple Screens as a library.** Other components could include and extend these screens, and this plan changes them substantially. | **Marble's own screens, still reusable.** They are designed for Marble first; another component may mount them and takes the changes as they come. The directory keeps its name, so `component://` locations keep working. |

## 5. UI direction

### 5.1 Efficiency over ease

BOSS's style guide (`mr-boss/plan/style-guide.md`) makes choices that help someone learning. Marble makes the other
choice where the two differ, and keeps the guide's rules where they do not (theme colors by name, XML widgets first,
text through l10n, a status as a word and never a color alone).

| | BOSS's rule | Marble's rule |
| --- | --- | --- |
| Getting to a record | Menu, home queues, palette | Type its id or a code from anywhere; the menu is for browsing |
| List rows | Related fields stacked, six to eight columns | One line a row, one field a column, as many columns as fit |
| Finding | Every find field in a dialog | A quick filter line on the list for the common case, and the full dialog for the rest |
| Row actions | At most two inline; bulk actions appear on selection | Selection always on; every status action available for the selection |
| Record layout | Overview, cards, tabs | One page; a header band, an action row, the lines, then collapsed side boxes |
| Actions | One primary button, the rest under More | Every action a visible button with its key; none hidden |
| Confirmation | Every status change, delete and send | Only what cannot be taken back: post, send, void, delete. A reason field is its own confirmation |
| Dialogs | One primary and Cancel; never a second dialog | Focus in the first field, Enter submits, and a create dialog can stay open for the next one |
| Guidance | Empty states, hints, wizards, getting-started cards | None on the screen; help on F1 or `?` |
| Keys | Palette, go-to keys, `?` | Those, plus keys for each record action, list row keys, and next and previous record |
| Devices | From 1024 px, phone where it matters | A desk: 1280 px and up, and a terminal. No phone layouts; the handheld screens stay for scanners |
| Density | Comfortable, compact by preference | Compact by default; a user may switch back |

### 5.2 The shell

All of this is declaration in `screen/marble.xml` and one small service, on what the framework already has
(`docs/ui/Qvt-Client.md`, Shell data and providers).

- **Record codes.** A palette source of Marble's own reads what is typed as a two-letter code and a value. `so 100000`
  opens that sales order, `so` alone opens the order find, `so acme` opens the find filtered by the text. A bare id
  still looks up by id, as Quick Search does today (`mantle.GeneralServices.lookup#ById`). The palette is the same in
  the browser and the terminal, so the codes work in both. First list, to be settled in the shell phase:

  | Code | Record | Code | Record | Code | Record |
  | --- | --- | --- | --- | --- | --- |
  | `so` `po` | Sales, purchase order | `pr` `ct` | Product, category | `gl` `tx` | GL account, transaction |
  | `iv` | Invoice | `as` `lo` | Asset, lot | `pd` `bg` | Period, budget |
  | `py` | Payment | `fa` | Facility | `fn` | Financial account |
  | `sh` `pk` | Shipment, picklist | `rn` | Production run | `pj` `tk` | Project, task |
  | `rt` | Return | `cu` `su` `pt` | Customer, supplier, party | `rq` `wk` | Request, wiki page |

- **Palette actions.** Every create dialog and every find, by name ("New sales order", "Receive payment").
- **Quick create.** The create dialogs Marble already has, registered as kinds with their own screens, so `+` offers
  them anywhere, prefilled from the record on screen.
- **Go-to keys.** A `keymap`: `g o` orders, `g i` invoices, `g p` payments, `g s` shipments, `g c` customers, and so
  on, following the codes.
- **Context.** Each record screen gets a `context` line naming its entity, id and title. Quick create, Assist and the
  palette's Recent then know the record.
- **Active organization.** One plain screen with the user's organizations as a list, reached from a header chip
  (`shell-indicator`), a palette action and a key. It replaces the `.qvue` header plugin and the raw HTML block in
  `marble.xml`, and gives the terminal the chooser it lacks.
- **Menu.** The 25 entries get `menu-group` headings in the order of the flow: Sell, Buy, Stock, Make, Money, Work,
  Setup. The drawer starts closed for a Marble user (a group preference), since the codes and keys replace it for
  daily use.
- **Home.** The flow map stays. It is already a one-screen map of the whole business, and it reads well in the
  terminal. Above it go the user's pinned saved finds with counts and the last records opened.
- **Retired.** The Quick Search header input (`QuickSearch.qvue`), which the palette replaces; the Quick Search screen
  stays as the palette's full results page. The My Account counters plugin hides when the shell has its own counts.

### 5.3 Find screens

Every find screen gets the same pass. Find Order is the model.

- **One line a row.** The default column set is flat: id first, then status as a word, the party, the amount right
  aligned, the dates. Of Marble's 336 list forms, 67 stack fields in a column (290 such columns), and they are the
  main finds; those columns are split. At 24 px a row, a 900 px window shows about 25 orders where it shows 8 today.
  Fields that do not fit are in the column picker (`select-columns`, on 43 lists today, then on every find), and a
  narrower set covers windows under 1280 px.
- **Queues.** A row of preset finds above the list, each a link with find parameters or a seeded saved find: for
  orders, To approve, Held, To ship, To invoice, Drafts. Marble's own entity finds can express these, so no new service
  is needed.
- **Quick filter.** One text field that takes an id, the other party's reference or a party name, beside the Find
  button. The find dialog keeps all its fields.
- **Selection and bulk actions.** `row-selection` on every list with a status action (3 lists have it today, 55 in
  BOSS), with the result reported for each row. This replaces "apply to everything the filter matches", which is easy to get wrong.
- **Peek.** `peek-url` on the main lists: from 1280 px the record opens beside the list, and Up and Down walk the rows.
  The framework has it; a record screen renders without its side boxes when asked with `peek=true`.
- **One New button.** A `button-menu` in place of a button per kind. Find Invoice's seven create buttons become one,
  and in the terminal they are on F10.
- **Totals.** `show-total` on amount columns.
- **`row-open-field`** names the id column, so Enter opens the record in the terminal.

```
 Orders   [To approve 4] [Held 2] [To ship 9] [To invoice 3] [Drafts 1]      [ id, ref or name      ] [Find…] [New ▾]
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 [ ] Order        Type  Status     Customer / Vendor          Their ref     Total   Placed      Ship by     Shipped
 [ ] 100000       PO    Approved   Ziddleman & Sons                        480.00   12-05                   0 of 4
 [x] CS_SO_HELD   SO    Held       Joe Public                 PO-7781       15.00   12-05       12-09       0 of 1
 [x] CS_SO_PICK   SO    Approved   Joe & Joe's Distributing                 56.00   12-05       12-08       0 of 4
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 2 selected: [Approve] [Hold…] [Release] [Close] [Print] [Export]                              1–50 of 212   Σ 551.00
```

### 5.4 Record screens

Order Detail and Edit Invoice are the models.

- **Header band.** One line with the kind, id, status, parties, total and revision, then the status bar
  (`status-bar`: the stages as chips and the next statuses as buttons).
- **Fields as text.** Read-only fields are label and value rows in two or three columns, not boxes. The order header's
  ten fields take three lines.
- **Actions in one row, grouped, all visible:** status, documents (PDF, email), make (invoice, shipment, return),
  other (clone, audit log). Each shows its key.
- **The lines are the screen.** One line an item, edited in the row: quantity, price, date. The last row is the entry
  row: product by id or search, quantity, price, Enter. It adds the line and puts the cursor back on the product.
  What is stacked in a line's cells today (reservations, history, returns) moves behind the row.
- **Side boxes collapsed** to one summary line with counts (`Notes 2 · Files 1 · Emails 0 · Paid 0.00 of 480.00`),
  each opening in place and remembering how the user left it.
- **Fewer tabs.** The first tab does the common update. Order's three tabs become one page with Quick Items as a
  dialog; Invoice keeps a tab only for what is separate work.
- **Next and previous** record of the find the user came from, on `[` and `]`.
- **Numbers** right aligned in tabular figures, ids in the mono font.

```
 SO CS_SO_PICK · Approved · Ziziwork Retail → Joe & Joe's Distributing · 56.00 USD · rev 3          [ and ] 3 of 212
 Open ✓  Placed ✓  [Approved]  Sent  Completed          [u Un-approve] [h Hold…] [t Sent] [x Close…]
 [p PDF] [l Email…] [i Invoice] [d Shipment] [r Return…] [y Clone] [a Audit]
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Placed   2026-12-05 03:08     Store     Ziziwork Retail Store     Ship to   12 Main St, Springfield
 Entered  2026-12-05 03:08     Facility  Retail Warehouse          Method    Ground
 Their ref                     Priority  5                         Ship by   2026-12-08
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  #   Product        Description              Qty     Price   Amount   Reserved  Shipped  Billed   Price from
  01  CS_FILTER      Service demo air filter    4     14.00    56.00      4         0       0      list
  +   [           ]  [                      ] [   ] [      ]                                       Enter adds
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Holds 0 · Changes 0 · Notes 2 · Files 1 · Emails 0 · Shipments 0 · Paid 0.00 of 56.00
```

The letters are examples. The assignment is settled with F2 of [5.7](#57-framework-needs): one letter an action, the
same on every record where the action exists, and never a key the shell or a list already uses.

### 5.5 HTML and the browser client

The two share the XML, so the layout work above reaches both: flat columns, the header band, grouped actions, the
entry row, collapsed boxes.

- **The browser client (`/qapps/marble`)** is where Marble is used. Keys, the palette, peek, quick create and the tray
  are there.
- **Plain HTML (`/apps/marble`)** is the low-script fallback and the base of the print documents. It gets the same
  layout, and no key handling beyond the browser's own. Nothing is designed for it separately.
- **`.qvue` only where a screen earns it.** Marble has three small ones today and should end with fewer. A custom
  screen costs a terminal twin, and an XML screen draws in all three modes for free.

### 5.6 The terminal

The terminal client draws the same XML (`docs/ui/TUI.md`). It already has what a power user wants from a green
screen: both a modern and a 5250-style key scheme, a palette, row keys on lists (`j` `k`, Enter, `e` edit, `f` find,
Space select), F10 for every action, numbered tabs, and an agent mode that takes commands and answers text. Marble's
part is to give it screens worth using.

- **Sizes.** Usable at 80 × 24. Designed for 132 × 43, the classic wide terminal: at that width a record shows two
  columns of fields and a find shows nine or ten columns. From 146 columns the menu docks beside the screen.
- **One line a row** comes from the flat column sets of 5.3. Columns are ordered by importance, so 80 columns shows
  id, status, party, total and date, and Shift+Right brings the rest.
- **Label and value on one line.** No form sits in a column narrower than 40, which is what pushes labels above their
  values today.
- **No holes.** Every list cell draws: the nested sections in cells become joined labels. The two browser-only parts
  get terminal texts. Click-to-edit status fields become drop-downs. Every row action is reachable from F10. This
  clears the terminal items of the review notes and `moqui lint --screens`' TUI worklist for Marble.
- **Codes and keys.** The record codes of 5.2 work in the terminal's palette as they are. The go-to chords and the
  record action keys need the framework items of 5.7; until then F10 lists every action.
- **Key scheme.** Modern or Classic stays the user's or the theme's choice (D11). Marble's codes and keys work in
  both.
- **Entry loops.** The entry row sets `focus-field`, so after Enter the screen comes back with the cursor on the
  product. Receiving, picking, payment application and journal lines get the same loop.
- **Reports.** Tables draw as they are, and the chart screens already have terminal texts. A PDF opens in the browser
  or is saved to Downloads, as now.
- **Limits that stay.** File upload and rich-text editing are browser work.
- **Agents.** The same screens serve `agent-apps` and Assist. A record that takes six commands to update instead of
  twenty is cheaper for an agent as well as a person. Skills for the lead tasks (change an order, apply a payment,
  receive a purchase order) go beside `skill/place-sales-order.md`.

The same order at 132 columns:

```
 Marble ▸ Orders ▸ SO CS_SO_PICK                                              Today 3  Chat 4  Notif 9   john.doe  Sat 07:31
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 SO CS_SO_PICK  Approved  Ziziwork Retail → Joe & Joe's Distributing  56.00 USD  rev 3                              3 of 212
 Placed . . : 2026-12-05 03:08     Store  . . : Ziziwork Retail Store     Ship to : 12 Main St, Springfield
 Entered  . : 2026-12-05 03:08     Facility . : Retail Warehouse          Method  : Ground
 Their ref  :                      Priority . : 5                         Ship by : 2026-12-08
   #   Product      Description                 Qty    Price   Amount  Reserved  Shipped  Billed  Price from
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
   01  CS_FILTER    Service demo air filter       4    14.00    56.00         4        0       0  list
   +   [[         ]] [                       ] [   ] [      ]
 Holds 0 · Changes 0 · Notes 2 · Files 1 · Emails 0 · Shipments 0 · Paid 0.00 of 56.00

 F1=Help  F3=Back  F9=Menu  F10=Actions  h=Hold  u=Un-approve  i=Invoice  [ ]=Prev/Next  Ctrl+S=Save  Ctrl+K=Go to
```

### 5.7 Framework needs

Marble's part is XML and data. These are the changes it would ask of mr-moqui, each to be checked against the
framework and designed there before it is relied on. The first four carry most of the direction; the plan's early
phases do not wait for them. Density needs none: compact is a group preference (D7).

| | Need | For | Built |
| --- | --- | --- | --- |
| F1 | Read-only fields as label and value text under compact density, no box | Record headers at a third of the height | Built (mr-moqui `plans/archive/MR-Upgrade-Framework.md`, batch fw2) |
| F2 | A key on a link, button or dialog (`shortcut`), registered in the browser's key scope and its `?` list, and shown on the terminal's key line | Record action keys in both clients | Built (fw1); a `status-bar`'s keys (`shortcuts`) in fw4 |
| F3 | Row keys on a browser list: move, open, edit, select, find | The terminal has them; the browser has none for a plain list | Built (fw3) |
| F4 | The terminal reads the apps' `keymap` chords | Go-to keys in the terminal | Built (fw1) |
| F5 | Next and previous record over the last find's result | `[` and `]` on a record, in both clients | Built (fw2), over the page the list showed |
| F6 | `status-bar` without the confirmation, by attribute | Status changes that act at once | Existed: `confirm="false"` (Edit Return's Request) |
| F7 | A dialog that stays open after a successful create | Entering several records in a row | Built (fw3): `keep-open`, `keep-values` |
| F8 | A nested section inside a list cell draws in the terminal | Open in the review notes; Marble can also stop using the pattern | Not needed: Marble's list cells hold links and labels, no container ([impl-notes](impl-notes.md)); still worth having for new screens |
| F9 | A search drop-down with `min-length="0"` lists its choices before typing | Open in the review notes; hurts every GL account and product field | Existed: fixed in both clients before phase 0 |

The record passes asked for more, which mr-moqui built as batch fw4 (`plans/archive/MR-Upgrade-Framework.md`, Fixes from the
record passes): a `status-bar`'s keys (`shortcuts`), a dialog named by `_openDialog` opened in the terminal and in a
server-static browser screen, a form's `focus-field` after its own submit in both clients, a box that remembers how the
user left it, plain HTML's `accesskey` on a dialog's button, no extra terminal line for a blank text in a list cell, and a
`field-row-big`'s title as its row's label in the terminal; the lint now reads `template/` for the TUI worklist.

## 6. What to port, by area

Each table lists ports in the order they are worth, with the Marble screen and the Mantle service. **A** is the lead
use cases (orders, invoices, payments, receiving), **B** the rest of what an everyday user touches, **C** later.
Services are `mantle.*`; the class is given without the package where it is clear.

### 6.1 First, the writes

Before features, each screen's writes move to the Mantle services that carry the rules. A screen keeps its buttons;
what they call changes.

| Area | Today | Moves to |
| --- | --- | --- |
| Order hold | `update#OrderStatus` to Held, no reason; no release | `OrderServices.hold#Order`, `release#OrderHold` |
| Invoice status | Direct entity update | `InvoiceServices.change#InvoiceState` |
| Prices | Direct create, update, delete of `ProductPrice` | `PriceServices.store#`, `replace#`, `expire#ProductPrice` |
| Receiving | `receive#EntireShipment` | `WarehouseTaskServices.receive#ExpectedShipment`, `receive#ShipmentStock` |
| Stock moves and changes | `move#Asset`, `record#PhysicalInventoryChange` | `WarehouseTaskServices.move#Stock`, `adjust#Stock` |
| Ship and Un-Ship | `ship#Shipment`, a raw status update | `WarehouseTaskServices.ship#OutgoingShipment`; Un-Ship kept behind a permission |
| Containers, meters, custody | Direct entity writes | `WarehouseTaskServices.move#Container`, `MaintenanceResourceServices.record#MaintenanceMeter`, `change#MaintenanceCustody` |
| Tasks | Direct writes of status, assignment, association | `TaskServices.set#TaskStatus`, `WorkEffortServices.replace#WorkEffortParty`, `TaskServices.add#TaskDependency` |
| Rates | Direct create and delete, no permission | `humanres.RateServices`, behind `EmploymentServices.get#PayRateAccess` |
| Budgets | Direct writes | `BudgetServices.revise#Budget`, `store#BudgetItem`, `change#BudgetState` |
| Accounting preferences, GL accounts | Direct writes | `ledger.SetupServices.store#Preferences`, `AccountServices.store#Account`, `store#Assignment` |
| Posted ledger tools | Open to anyone who may open the screen | Kept, behind one permission of their own (D12) |
| Project and time visibility | Every project and every rate listed | `ProjectServices.get#VisibleProjectInfo`, `TimeServices.find#TimeEntries` |

Two things come with many of these: the record's `lastUpdatedStamp` is posted so a stale edit is refused, and the
services that post stock or money take an `operationKey` so a double submit answers the first result.

### 6.2 Sales orders

On `Order/FindOrder`, `OrderDetail`, `OrderItems`, `QuickItems`.

| | Port | Service |
| --- | --- | --- |
| A | Hold with a type and reason, the open holds, release with a comment, release of a credit hold | `OrderServices.hold#Order`, `release#OrderHold`; `CreditServices.release#CreditHold` |
| A | An entered price takes a reason; back to the calculated price; each line shows where its price came from | `update#OrderItem` (takes the reason already); fields `priceOverrideReason`, `isModifiedPrice` |
| A | Queues on the find, with the hold reason and warnings in the status cell and shipped and billed columns | Marble's own find, as preset finds |
| A | Select orders, then approve or close remainders, each on its own with its result | `SalesOrderServices.apply#SalesOrderBatch` for sales orders; a generic twin is needed for the rest |
| A | A change the direct edit refuses: propose it, see the impact and the conflicts named, apply | `OrderChangeServices.save#`, `preview#`, `decide#`, `apply#OrderChange` |
| B | Why an order waits: each approval rule, its approver, the credit check | `SalesApprovalServices`, `SalesOrderServices.approve#SalesOrder` |
| B | Quote on the order: validity dates, send with a stored PDF, record acceptance or decline, revise | `SalesQuoteServices` |
| B | Resend the confirmation as it was placed; see each send | `OrderConfirmationServices.resend#OrderConfirmation` |
| B | Shipments with tracking on the order | Marble's own find |
| C | Recurring order: pause, resume, end, make the due order now | `SalesRecurrenceServices`; a different model from Marble's schedule on the order |

The `Sales*` services act on orders with a purpose (`OrpSalesOrder`, `OrpSalesQuote`) and check `SALES_*`
permissions; Marble's `create#Order` sets no purpose. By D10, Marble makes sales orders and quotes through
`create#SalesOrder` and `create#Quote` and purchase orders through `create#PurchaseOrder`, on the one Find Order and
Order Detail. An order shows the actions its purpose allows. An order with no purpose, such as one made before this
change, keeps the generic actions; which `Sales*` verbs accept such an order is to be checked in phase 3.

### 6.3 Purchase orders and receiving

On the same order screens, and `Shipment/ShipmentDetail` with `ReceiveItem`.

| | Port | Service |
| --- | --- | --- |
| A | Create and lines with the rules: supplier price filled in, a blocked or unapproved supplier warned or refused, cost centre on a line | `PurchaseServices.create#PurchaseOrder`, `store#PurchaseOrderItem`, `place#PurchaseOrder` |
| A | Receive from the order: per line accepted and rejected with a reason, lot, expiry, location; receive all as expected; finish a short receipt by closing or backordering the rest | `WarehouseTaskServices.ensure#PurchaseReceipt`, `receive#ShipmentStock`, `receive#ExpectedShipment`, `close#ReceiptRemainder` |
| A | A draft bill from the receipt | `InvoiceServices.create#InvoiceFromSource` |
| A | Ordered, received, billed and balance columns; queues for Awaiting approval, Approved not sent, Late, Received not billed | Marble's own find |
| B | Send the order: the PDF at its revision emailed and stored, status to Sent | `OrderServices.send#PurchaseOrder` |
| B | Close the remainder, cancel with a reason, hold and release | `OrderServices.close#PurchaseRemainders`, `PurchaseServices.cancel#PurchaseOrder` |
| B | Approve or refuse with a reason | `PurchaseServices.decide#PurchaseApproval` |
| C | Supplier acknowledgement and a promised date for each line | `OrderServices.record#Acknowledgement` |

### 6.4 Returns

On `Return/**`.

| | Port | Service |
| --- | --- | --- |
| A | Return from a sale with ceilings: shipped, invoiced, already on other returns, quantity left; reason and remedy for each line | `ReturnPolicyServices.evaluate#ReturnPolicy`, `submit#CustomerReturn`, `save#ReturnItem` |
| B | Authorize with an expiry and a stored RMA document; send and print it; close the remainder; cancel | `ReturnPolicyServices` |
| B | Settlement preview, then settle: credit, refund and replacement totals with their caps | `ReturnServices.preview#ReturnSettlement`, `settle#Return` |
| B | Queues and selection: awaiting authorization, awaiting goods, settlement pending | Marble's own find |

### 6.5 Customers, suppliers and parties

On `Customer/**`, `Supplier/**`, `Party/**`.

| | Port | Service |
| --- | --- | --- |
| A | On the customer: credit limit, exposure, overdue days, orders held for credit with Release | `CreditServices.get#CustomerCreditStatus`, `store#Policy` |
| B | Supplier buying profile: approval status, currency, Incoterm, a dated purchase block with its reason, buyer | `party.SupplierServices.store#SupplierProfile`, `store#SupplierBuyer` |
| B | A supplier's prices as a tab, with item code, lead time and order increment | `PriceServices.find#ProductPrices` |
| B | Create with a duplicate check first | `party.SupplierServices.create#Supplier`; the duplicate find is in `ironstone.*` |
| B | Aging by currency on Financial Info; supplier terms | `party.SupplierServices.store#SupplierProfile` |
| C | Agreement: activate, end, renew, what activation still needs | `SalesAgreementServices` |
| C | Duplicates side by side; mark "not a duplicate" | `DuplicateServices.mark#PartyNotDuplicate`, `check#PartyMerge` |

### 6.6 Catalog

On `Catalog/**`.

| | Port | Service |
| --- | --- | --- |
| A | A price changes from a date, or is corrected if no order used it, or ends, each with a reason | `PriceServices.store#`, `replace#`, `expire#ProductPrice` |
| A | Supplier price with item code and name, lead time, order increment, pack quantity, preferred order | `PriceServices`; fields on `ProductPrice` |
| B | Bulk price change from selected products: fixed, percent or amount, previewed, then applied row by row | `PriceServices.preview#PriceChanges`, `apply#PriceChanges` |
| B | Margin and standard cost beside each price; current, future or ended; as-of filter | `CostServices.get#ProductMargin` |
| B | Product fields: sell and buy allowed, taxable, returnable, support end date | `CatalogRecordServices.store#Product` |
| B | Lifecycle: Draft, Active, Discontinued, Obsolete, with a data check on activation | In `ironstone.*`; moves to Mantle ([6.14](#614-services-to-move-to-mantle)) |
| B | Find filters for lifecycle, supplier item code and exact identifier; selected-row category and feature changes | `CatalogRecordServices.ensure#CatalogAssignment` |
| C | Variant builder: preview the combinations, choose, see the ids | `ProductServices.preview#VariantProducts`, `create#VariantProducts` |
| C | Category tree with a guarded move | In `ironstone.*`; moves to Mantle |
| C | Identifier validate and generate | `ProductServices.validate#ProductIdentifier` |

### 6.7 Stores and promotions

On `ProductStore/**`. All **C**.

| Port | Service |
| --- | --- |
| Promotion redemptions and code usage lists; generate a batch of codes with a preview | `StorePromotionServices` |
| Store readiness findings, change history, local ship rates with a simulator, tax preview | `StoreAdminServices` |

### 6.8 Stock, shipments and shipping

On `Asset/**`, `Facility/**`, `Shipment/**`, `Shipping/**`, `BasicHandheld/**`. Every write here is in
`WarehouseTaskServices` (WTS).

| | Port | Service |
| --- | --- | --- |
| A | Receive a line in the entered unit, many serials at once, lot and expiry by policy, a putaway suggestion | WTS `receive#ShipmentStock`, `generate#TrackingIdentities`, `receive#AdHocStock` |
| A | Ship only when ready, each blocker named; a hand-entered tracking code and cost | WTS `get#ShipReadiness`, `ship#OutgoingShipment`, `record#ManualTracking` |
| A | Pick a line with a wrong-product refusal; record a short pick; put back; finish with a backorder | WTS `pick#ShipmentStock`, `record#ShortPick`, `reverse#Pick`, `finish#Pick` |
| A | Adjust stock: scope, before and after, post with a reason; refused if stock moved since the preview | WTS `preview#StockAdjustment`, `adjust#Stock` |
| B | Move with held-stock rules; relocate selected assets with a result for each | WTS `move#Stock`, `relocate#Assets` |
| B | Compare rates and buy one; labels that survive a timeout without buying twice; refund | WTS `get#ShipmentRates`, `request#PackageLabels`, `refund#PackageLabels` |
| B | Preview picklists: groups, excluded orders with the reason, then create | `ShipmentWorkServices.preview#ShipmentLoadsForOrders` |
| B | Reopen a package with a reason; weigh; complete-pack checks | WTS `reopen#ShipmentPackage`, `complete#Pack` |
| B | Picked, packed, received and due columns and an overdue filter on Find Shipment | Marble's own find |
| B | Pick faces below minimum with a one-step move | WTS `find#PickFaceReplenishment` |
| C | Correct a lot with a reason; expired and near-expiry filter | WTS `correct#LotMetadata` |
| C | Scrap from an asset or lot | WTS `scrap#Asset` |
| C | Facility product policy; close and reopen a location | `FacilityServices.store#ProductFacilityPolicy`, `close#FacilityLocation` |
| C | Refresh tracking; record a delivery for each package | WTS `track#PackageLabels`, `record#PackageDelivery` |
| C | Transfers with send, ship and receive legs | WTS `create#Transfer` and its legs |
| C | Equipment: meter rules, custody change, registration checks | `MaintenanceResourceServices` |

A count workflow (plan, blind entry, review, post) is borderline: it needs new subscreens under Physical Inventory.
Left out unless asked for.

### 6.9 Production

On `Manufacturing/**`. By D6 the Run screens carry both models, and the screen says which kind a run is. A run made
from a released BOM is a production order and uses Mantle's newer services. A run without one stays on the legacy
model, with the fixes of 6.1 and one known limit: its issues post to COGS rather than WIP.

| | Port | Service |
| --- | --- | --- |
| B | **A BOM screen**: a find, and a one-page edit of a product's components with Validate and Release | `product.BomServices.find#Boms`, `get#BomDetail`, `store#Bom`, `store#BomItem`, `validate#BomDraft`, `release#BomDraft` |
| B | New Run from a released BOM | `work.ProductionServices.create#ProductionOrder` |
| B | Materials with free and short stock; issue; return of unused material | `ProductionServices.get#ProductionMaterials`, `issue#ProductionMaterial`, `return#UnusedMaterial` |
| B | Output received at standard cost; a gated release and completion | `ProductionServices.receive#ProductionOutput`, `transition#ProductionOrder` |
| C | Backflush with a preview | `ProductionServices.backflush#ProductionMaterials` |
| C | A BOM made from a product's legacy manufacturing associations | `BomServices.import#LegacyBom` |

The BOM screen is the one new record screen in this plan. It is Marble's own, in the style of 5.3 and 5.4, with no
routings, operations or work centers. Only the names of the BOM services were read; what a released BOM requires is
the first thing to establish when this area starts.

### 6.10 Invoices and payments

On `Accounting/Invoice/**`, `Accounting/Payment/**`, `Party/FinancialInfo`.

| | Port | Service |
| --- | --- | --- |
| A | Queues and one search field on the finds, with a Paid column. Invoices: Draft, Unpaid, Overdue, Credits. Bills: Incoming, Awaiting approval, Held, Due. Payments: To validate, Unapplied, Refunds | `InvoiceServices.find#Receivables`, `find#Payables`; `PaymentServices.find#Payments`; or Marble's own finds |
| A | Enter a supplier bill in one dialog; a repeated supplier reference is refused at entry | `InvoiceServices.import#Bill` |
| A | Approve and Finalize with the total stated; Cancel and Resume with a reason | `InvoiceServices.change#InvoiceState` |
| A | One payment or credit applied across many invoices, with a discount or write-off line, in one confirm | `PaymentServices.find#OpenItems`, `preview#Settlement`, `apply#Settlement` |
| A | Finalize and send in one step: recipients, message, files, the PDF kept as it was sent | `InvoiceServices.send#Invoice` |
| B | On a bill: send for approval, approve with a posting day, hold with a reason and review date, release | `InvoiceServices.request#PayableApproval`, `approve#Payable`, `hold#Invoice`, `release#InvoiceHold` |
| B | A credit memo linked to its original and capped at its total; Apply a credit | `InvoiceServices.create#InvoiceCreditMemo`, `apply#InvoiceCredit` |
| B | Select invoices, then send, print, export or hold | `InvoiceServices.process#InvoiceBatch` |
| B | Payment state actions with a reference, reason and settlement date; transfer between own bank accounts | `PaymentServices.change#PaymentState`, `create#InternalTransfer` |
| C | Customer statements: preview for one or all, then email | `CollectionServices.get#Statements`, `send#Statements` |

Mantle's settlement and payment-state services are two steps by contract: a preview that returns an id, then the
confirm. For Marble the preview is the confirmation, shown in the same dialog.

### 6.11 Ledger, periods, budgets, banking, settings

On `Accounting/Transaction/**`, `GlAccount/**`, `TimePeriod/**`, `Budget/**`, `FinancialAccount/**`, `OrgSettings/**`,
`Party/PaymentMethod/**`.

| | Port | Service |
| --- | --- | --- |
| B | Journal entry: a dated reversal with a reason, post after the findings are shown, correct a posted description, cost centre and facility on lines | `JournalServices.reverse#Entry`, `preview#Entry`, `post#Entry`, `update#PostedMetadata`, `store#DraftLine` |
| B | Generate a fiscal year with its quarters and months | `ledger.AccountServices.ensure#Periods` |
| B | Close checklist naming what blocks; close and reopen with a reason; close history | `CloseServices.get#Checklist`, `close#Period`, `reopen#Period` |
| B | Reconcile a bank line from same-amount candidates near its date, in place of typed ids; mark not reconciled with a reason | `ReconciliationServices.find#BankLineCandidates`, `reconcile#BankLine` |
| C | Statement import with column mapping and a review before commit | `ReconciliationServices.review#StatementImport`, `commit#StatementImport` |
| C | Budget revisions with a reason; approve, close, cancel; variance with committed and remaining | `BudgetServices.revise#Budget`, `change#BudgetState`; `BudgetReportServices.run#BudgetVariance` |
| C | Preferences: posting guard, approval required, write-off tolerance; one list of missing mappings with a Map action; the error journal with each failure | `ledger.SetupServices.store#Preferences`, `get#PostingDefaults`, `store#PostingDefault` |
| C | GL account: edit with a reason, dated organization assignment, required dimensions | `ledger.AccountServices.store#Account`, `store#Assignment` |
| C | Trial balance with a comparison period; partner ledger | `FinanceReportServices.run#TrialBalance`, `LedgerReportServices.run#PartnerLedger` |

### 6.12 Projects, tasks, requests, time

On `Project/**`, `Task/**`, `Request/**`, `HumanRes/**`, `Party/PartyTimeEntries`, and My Account's tasks and time.

| | Port | Service |
| --- | --- | --- |
| B | Find Task: lists with counts (Assigned to me, Unassigned, Due this week, Overdue), a quick-add row, due and priority edited in the row | `TaskServices.create#Task`, `update#Task` |
| B | Task: status bar, Assign to me, Reassign, Set due, Move to project, Clone, Convert to request | `TaskServices.set#TaskStatus`, `WorkEffortServices.replace#WorkEffortParty`, `clone#WorkEffort` |
| B | Start and stop a timer on a task, one running for each person | `TimesheetServices.start#Timer`, `stop#Timer` |
| B | Bill a project: the unbilled queue, an invoice dialog with each time entry ticked, entries with no rate left out | `ProjectServices.get#UnbilledSummary`, `InvoiceServices.create#ProjectInvoiceItems` |
| B | Time entries: lists (This week, Unbilled, Not on a task), selected-row move, billable flag, rate update | `TimeServices.find#TimeEntries`, `store#TimeEntry` |
| B | Find Request: triage lists; selected-row assign, priority, accept, cancel with a reason, make a task from each | `RequestServices.update#Request`, `replace#RequestParty`, `make#RequestWorkItem` |
| C | Request: Resolve with a note, Make task, Convert to project | `RequestServices.make#RequestWorkItem`, `convert#RequestToProject` |
| C | Rates: which rate a person's time on a project finds, and why; end a rate | `TimeServices.find#RateAmount`, `humanres.RateServices` |
| C | Find Project: client, manager, health, progress, hours against budget; selected-row hold and close | `ProjectServices.get#ProjectStats` |
| C | Task labels, dependencies with lag, a repeat rule | `TaskServices.add#TaskLabel`, `add#TaskDependency`, `set#TaskRecurrence` |
| C | Expenses: submit, approve, return, refuse, a receipt on each line | `humanres.ExpenseServices` |
| C | Find Task as a board, a calendar or a tree | `views` on the list, a framework feature |

Board, calendar and tree views are the one BOSS list feature that pulls against "one line a row". They are offered
where they are a second view of the same find, never the default (D13).

### 6.13 Wiki, reports, My Account

All **C**.

| Port | Service |
| --- | --- |
| Wiki: move and rename, restore a version, search; space members and restricted pages | Framework `WikiServices.move#WikiPage`, `restore#WikiPageVersion`, `search#WikiPages` |
| The report builder and scheduled finds replaced by the framework's dataset screens (D8) | A mount (`docs/tools/Monitoring.md`, Mounting the report screens) |
| Notifications: mark selected or all read, approve and refuse | Framework `NotificationServices` |
| Account: sessions with sign-out | Framework `IdentityServices.find#Sessions`, `revoke#Sessions` |

### 6.14 Services to move to Mantle

Under D1, these are in `ironstone.*` today and hold a rule or a check Marble needs. Each moves to Mantle when the
port that needs it is built, and BOSS then calls the Mantle service.

| From | Service | What it holds |
| --- | --- | --- |
| `ironstone.products.CatalogServices` | `transition#ProductStatus`, `delete#UnusedDraft` | The product lifecycle rules |
| `ironstone.products.CategoryServices` | `move#CategoryParent`, `delete#UnusedCategory` | The cycle check and the unused check |
| `ironstone.commons.TaskServices`, `ironstone.projects.ProjectServices` | `get#TaskAccess`, `get#ProjectAccess` | Who may change a task or a project |
| `ironstone.projects.BillingServices` | `check#Money`, `check#RateAccess`, `create#ProjectInvoice` | Who may see rates; the project invoice draft |
| `ironstone.purchasing.SupplierServices` | `find#SupplierDuplicates` | The duplicate match |
| A generic twin of `apply#SalesOrderBatch` | New | A batch status change for any order, with a result for each |

The list read models (`find#Products`, `find#PurchaseOrders`, `find#WorkItems` and their like) and the row decoration
services stay in BOSS. Marble's finds are entity finds with preset filters.

## 7. Work plan

Phases are in order. Within 3 and 5 each area is a batch that can run beside the others.

| Phase | Work | Done when |
| --- | --- | --- |
| **0 Ground** | Access groups (D3). The open items of the review notes that block a screen pass: the `appRoot` mount name, the second-picklist failure, the nested-cell blanks, the `EventDetail` status line. Framework needs F1 to F4 written up for mr-moqui. | A non-ADMIN user in the full Marble group can use what an ADMIN can today |
| **1 Shell** | §5.2: providers, record codes, palette actions, quick create, go-to keys, the organization chooser, menu groups, home. `context` on every record screen. Compact as the groups' default (D7). | A record of each coded kind opens from the palette by code and id, in the browser and the terminal |
| **2 Lists** | §5.3 on every find screen: flat columns, queues, quick filter, selection, one New button, `row-open-field`, totals, peek on the main ones. | Every find is one line a row in both clients, and each list with a status action has it for a selection |
| **3 Orders and money** | The record pass (§5.4) with the writes of 6.1 and the **A** ports, for: sales orders, purchase orders and receiving, invoices, payments. | The lead tasks run end to end in the browser and at 132 × 43 in the terminal: change an order, hold and release, receive a purchase order, enter and approve a bill, apply a payment across invoices |
| **4 Terminal** | §5.6 across what phases 1 to 3 touched, then the rest: no blank cells, no browser-only parts, every action reachable. The key work lands as F2 and F4 arrive. Skills for the lead tasks. | `moqui lint --screens` lists nothing of Marble's in its TUI worklist |
| **5 The other areas** | The record pass, the writes and the **A** and **B** ports for: returns, customers and suppliers, catalog, stock and shipping, ledger and periods, projects and tasks, and production with both run models and the BOM screen (D6). | Each area's screens pass the checklist below |
| **6 Later** | The **C** ports, the report builder mount (D8), the conversation and files decision (D4). | By choice, one at a time |

**The screen pass.** Each screen goes through this once, and is then ticked Validated in the checklist of
[MIGRATION-STATUS.md](MIGRATION-STATUS.md):

1. Writes call the rule-bearing Mantle services, with the stale-edit stamp and, where it posts, an operation key.
2. The layout follows §5.3 or §5.4.
3. Confirmations are only on what cannot be taken back.
4. The ports of its area and tier are in.
5. Exercised in the browser client as a non-ADMIN user of the right group: every form, dialog and action.
6. Exercised in the terminal at 132 × 43 and looked at once at 80 × 24.
7. Its `context`, its code and its keys are declared.

The phases are sized for the way the BOSS apps were built: a batch per area, an agent per batch, a fresh reviewer per
batch.

## 8. Tests and documents

- **Regression specs** follow the work: a spec for each rule a screen now enforces through its service (a held order
  is released, a stale invoice edit is refused, a non-member does not see a project). A screen is rendered at most once
  in each mode, with all of its checks on that render. No screen sweep is added to the regression suite; the existing
  sweeps in `test/acceptance/` are merged to one per app per mode when they next change, as the framework's open work
  already asks.
- **The lead tasks** each get one client spec in the browser and one terminal walk, as acceptance tests.
- **Budgets** stay as they are.
- **Documents.** The README takes the new position, and says that Simple Screens is Marble's own and still open to
  reuse (D14). `plan/` holds this file, then a short record per phase of what
  was built and what was left, as BOSS's `impl-<app>.md` files do. A user guide for the codes and keys goes in `docs/`
  when the shell phase lands. The security map of the apps
  (`mr-boss/docs/security/Attack-Surface-Apps-BOSS.md` covers Mantle's services staff reach) needs a Marble section
  once the writes move.

## 9. Open questions

The questions of the first draft are decided in [4](#4-decisions). What is left, with what the implementation answered
(Dec 9, 2026) under each:

1. **Limits of direct edit.** D2 keeps it. Is there any change Marble should stop allowing directly, because BOSS
   users may be working the same order through a proposal at the same time?
   *Answered by the revision guard, nothing stopped:* a line's row edit, its Calc and the proposal's Apply post the
   order's revision (`expectedOrderRevision`), so an edit made against an order a proposal changed since, or the
   reverse, is refused `REVISION_CHANGED` rather than lost ([impl-orders](impl-orders.md)).
2. **Orders with no purpose.** Which `Sales*` services accept an order that Marble's old `create#Order` made
   (D10). To check in phase 3, not to decide.
   *Checked:* once placed, such an order is a sales order to `approve#`, `hold#`, `clone#SalesOrder`,
   `release#SalesOrderHold`, `cancel#SalesOrderRemainder` and the order change services, within the Sales scope; the
   draft line services, `place#SalesOrder` and `update#SalesOrderFacility` refuse it, and an Open one is not seen. Marble
   keeps the generic verbs for it ([impl-orders](impl-orders.md), Open question §9.2).
3. **The ledger permission.** Its name, and whether it is in Mantle's permission data or Marble's (D12).
   *Answered:* `ACCOUNTING_POSTED_EDIT`, in Mantle's seed data (`data/10-seed/Accounting.xml`), since the check is in
   Mantle's services (`PostingGuard.js` `requirePostedEdit`) ([impl-access](impl-access.md)).
4. **The record codes.** The list in [5.2](#52-the-shell) is a first proposal.
   *Built as proposed*, the 25 codes ([impl-shell](impl-shell.md)); still open to change after use.
5. **Compact across apps.** D7 makes compact a group preference, which applies to the user everywhere. If that turns
   out to be unwelcome in BOSS, the app-level setting (a `compact` value for a screen's `density`) is the fallback.
   *Built as decided*, with the drawer closed by the same kind of preference (`QUASAR_LEFT_OPEN`, `TUI_DRAWER_OPEN`),
   which also applies everywhere. **Confirmed (Dec 9)** by the user: compact everywhere, no app-level fallback.
6. **The conversation and files.** D4 is revisited after the record pass. The likely answer is that mr-boss adds its
   panels to Marble's root by a `screen-extend` when both are installed.
   *Answered (Dec 10, the user's decision), built in round 3*: mr-boss extends eleven of Marble's record screens with a
   closed Conversation and files box (BOSS's Chatter and RecordFiles) when both are installed, offered only to a user whose
   own grants open Commons; Marble keeps its notes and attachments and does not depend on BOSS
   ([impl-r3-reports](impl-r3-reports.md)).

## 10. How this was researched

- **Marble today:** the screen tree, `marble.xml`, the setup data, the migration status and review notes; the Find
  Order, Order Detail, Find Invoice, Edit Invoice and dashboard screens rendered in the terminal client (`moqui tui
  --snapshot` at 150 columns) and in the browser client and plain HTML at 1440 × 900, on the demo data. The densities
  in §2 are measured from those.
- **BOSS:** `mr-boss/plan/ss-inventory.md`, which maps each Marble form to the BOSS screen built for it, then the
  screen XML and templates of each app, by area. A feature is listed as built only where its screen, form and
  transition were found.
- **The framework:** `docs/ui/TUI.md`, `docs/ui/Qvt-Client.md`, the screen and form schemas, and the terminal
  client's source for what it reads of the shell.
- **Counts** (service calls, direct entity writes, provider blocks, stacked columns) are greps of the screen trees on
  this date.

What was not done:

- Nothing was run to test a rule. That Marble bypasses a check is read from which service a transition calls and from
  the Mantle service's description. The hold rule, the invoice status write, the price writes, the project find and
  the permission grants were each checked in the source.
- The Mantle services are named from their definitions; their script bodies were mostly not read.
- BOSS's Admin screens (organizations, gateway connections) and several `.qvue` components were not opened.
- The framework needs of §5.7 are candidates. Each was checked only as far as "the framework does not do this today".

## 11. Implementation status

Dec 9, 2026, with round 3 (phase 6) on Dec 10-11. Each batch's note in this folder has what it built, decided and left,
with its tests; round 3's are the `impl-r3-*.md` notes, each batch reviewed by a fresh agent and its findings fixed before
it was merged.

### Built

| Phase | What was built | Notes |
| --- | --- | --- |
| 0 Ground | `MarbleErpFull` and one group per menu group with `MARBLE_USER_ORG`, compact by default (D3, D7); `ACCOUNTING_POSTED_EDIT` checked in Mantle (D12); the review notes' blockers (`appRoot`, the second picklist, the nested cells, `EventDetail`); F1 to F5 and F7 built in mr-moqui | [impl-access](impl-access.md), [impl-notes](impl-notes.md), mr-moqui `plans/archive/MR-Upgrade-Framework.md` |
| 1 Shell | Record codes, palette actions, twelve quick-create kinds, 22 go-to keys, the Organization screen and chip, menu groups, saved finds on the home; a `context` line on 96 record screens and `peek` on eight | [impl-shell](impl-shell.md), [impl-context](impl-context.md) |
| 2 Lists | Every find one line a row, with queues (seeded saved finds), a quick filter, selection with per-row results, one New menu, `row-open-field`, totals and peek | [impl-lists-a](impl-lists-a.md), [impl-lists-b](impl-lists-b.md) |
| 3 Orders and money | Order Detail and Edit Invoice/Payment as one-page records; holds with reasons and release; purpose-bound order verbs (D10) and `apply#OrderBatch`; price reasons and provenance; the order-change proposal (D2); invoice status through `change#InvoiceState`, bill entry, settlement across invoices; receiving from the order with the entry row, ship with readiness, pick, Un-Ship (`SHIPMENT_UNSHIP`), stock moves and adjustments through WTS | [impl-orders](impl-orders.md), [impl-money](impl-money.md), [impl-receiving](impl-receiving.md) |
| 4 Terminal | The worklist cleared in the merged areas, stacked list columns flattened, entry loops checked; one key scheme across the records; skills for the lead tasks | [impl-terminal](impl-terminal.md), [impl-docs](impl-docs.md) |
| 5 The other areas | Returns with ceilings and settlement, customer credit, the supplier profile, prices, terms and duplicate find; prices through `PriceServices`, the bulk price change and the product lifecycle; journal entries, GL accounts, period close, budgets, preferences and bank lines through Mantle; assets scoped and their status actions, shipping tier B, BOMs and production orders beside legacy runs (D6); projects, tasks, requests, time and My Account through Mantle's access rules, Find Task's views (D13) | [impl-parties](impl-parties.md), [impl-catalog](impl-catalog.md), [impl-ledger](impl-ledger.md), [impl-stock](impl-stock.md), [impl-projects](impl-projects.md) |
| 6 Later | §6.5 C duplicates (Dec 10). Round 3 (Dec 10-11): recurring sales orders, the supplier's acknowledgement and promised dates, customer agreements, Find Return's header; lots corrected and filtered by expiry, scrap, facility policy and location close, delivery by hand, transfer legs, equipment through Mantle; customer statements, ledger preferences and every posting mapping through Mantle with Missing Mappings, trial balance with a comparison, partner ledger, budget variance, statement import with a review, Find Transaction's reviewed post, Find Payment's header; the category tree (moved to Mantle), the variant builder, identifiers, promotion redemptions and code batches, the store's Checkout tab; backflush, a BOM from legacy components, request Resolve and Convert, Which rate, Find Project's figures and selection, task labels, lag and repeat, expense claims; the framework's report screens (D8), wiki move, rename and restore, notifications and sessions; BOSS's conversation and files on Marble's records (D4); one acceptance sweep per app per mode | [impl-parties](impl-parties.md), [impl-r3-sell](impl-r3-sell.md), [impl-r3-stock](impl-r3-stock.md), [impl-r3-ledger](impl-r3-ledger.md), [impl-r3-catalog](impl-r3-catalog.md), [impl-r3-work](impl-r3-work.md), [impl-r3-reports](impl-r3-reports.md), [impl-r3-close](impl-r3-close.md) |

Moved to Mantle under 6.14: the product lifecycle, the supplier duplicate find, the task and project access checks and
the project billing services, and the generic order batch (new). Added in Mantle on the way: `unship#Shipment`,
`change#StockStatus(es)`, `update#Budget`, `update#ReturnHeader`, `update#Container`, `submit#ExpenseInvoice`,
`get#InvoiceCapabilities`, and `change#InvoiceState`'s `cancelWithPayments` and `reinstate`. With §6.5 C (Dec 10): who may
mark two parties not duplicates or undo it, BOSS Commons' rule, is now checked in Mantle's `mark#`/`unmark#PartyNotDuplicate`
(`PartyMerge.js` `guardNotDuplicate`), and `check#PartyMerge` reports it (`notDuplicateAllowed`).

Round 3 finished §6.14: the category tree's `store#`, `move#`, `expire#CategoryParent` and `delete#UnusedCategory` are in
Mantle's `CatalogRecordServices` (`CategoryTree.js`, with the cycle and unused checks and Mantle's stricter authority over a
shared parent), and BOSS's four `ironstone` services are gone. Mantle also gained: `get#TransferLines`; `record#PackageDelivery`
for every package records only those not delivered; `store#PostingDefault`'s asset mapping keeps its transaction types; a
person's `preview#`/`create#VariantProducts` and `find#VariantProduct`'s creation checked within the catalog authority and
the variant policy (`Variants.js`, by the artifact stack); `store#CatalogRow` removals and merchandising associations;
`store#Store`'s remaining fields, each checked when changed; `store#ExpenseInvoice` and `store#ExpenseInvoiceItem`;
`add#`/`remove#TaskLabel` and `set#TaskRecurrence` checking the user; `get#ProjectStats`' `withTaskCounts`.

### Left

- **Validation.** Round 2 (Dec 9-10, by the user's decision): every screen in the terminal as its group's non-ADMIN demo
  user, and the lead screens in the browser too ([MIGRATION-STATUS](MIGRATION-STATUS.md), The screen pass by area). Left:
  the rows the passes did not tick (print screens, whose PDF is the browser's; dialogs the demo data reaches no record
  for; the screens named in [impl-r2-val-a](impl-r2-val-a.md) and [impl-r2-val-b](impl-r2-val-b.md)), and the browser
  check of the screens other than the lead ones. Round 3's screens were checked in the terminal as their groups' demo
  users; of them only Find Payment's header and Statements were seen in the browser. The browser review runs from the
  UI review files, one per menu group with the shell and My Account ([ui-review-guide](ui-review-guide.md)): activities,
  the screen inventory mapped to them and a coverage ledger, all pending (Dec 11).
- **Framework.** Done and archived (mr-moqui `plans/archive/MR-Upgrade-Framework.md`, Dec 10): round 3 added a
  list's columns fitted to its width by priority (links and the first text column kept by default, a filtered column
  never hidden, `+n` shows the rest), list text wrapping where it was cut, the palette's Recent from the server and
  `m-form-list`'s grid roles; its leftovers are in mr-moqui's `plans/Future-Plans.md` (The qvt web client, The terminal
  client) and its known limits (Caps Lock in the terminal, a button menu's item keys) in its status. Round 2's framework batch built the rest, and Marble uses it ([impl-r2-adopt](impl-r2-adopt.md)): Order Detail's status
  bar moves and keys Place `P`, Approve `a` and Send `S`; the "a review is waiting" texts are gone; the record screens'
  side boxes have ids, so a box opens as the user left it; the order header is three columns of label and value; the home
  has the framework's pins with counts and recent records. The screens the other batch held have their ids too ([impl-r2-stock](impl-r2-stock.md)), but for
  boxes repeated in a section-iterate. The browser check's framework fixes (content-versioned assets, focus without
  scrolling and only for the submitted form, compact fields and one-line list cells) are in mr-moqui's plan, Round 2
  browser check. No entry row is a form-list (Order Detail's and the receipt's are forms after their lists), so none takes a list's
  `focus-field`.
- **Orders.** Of round 3 ([impl-r3-sell](impl-r3-sell.md)): Sales' recurrence list and subscriptions are not ported (the
  Recurring queue is the list) and a base's lines are not edited in Marble; the overdue-acknowledgement queue (BOSS computes
  it in `ironstone` from the revision's send) and reminders are not ported; agreement templates, the print and history are
  not shown, and a purchase agreement keeps the direct edit, Buy's alone. Of tier B ([impl-r2-tierb](impl-r2-tierb.md)): `SALES_CONFIGURE`, which the
  Approval Rules screen needs, is Full's alone (not Sell's); a quote's Send needs the seller's commercial
  revisions on (its Settings); quote templates, requests for quote and a quote's own address are not ported (its part's
  generic shipping box stays); a quote is not rendered by a regression spec (Order Detail's html and qvt renders are the
  held order's and the peek's).
- **Invoices and payments.** Mantle's payment lifecycle takes a trade payment's own moves only: Edit Payment and Bulk
  Checks offer or report Mantle's refusal for a payment made for an invoice or already applied (its settlement's), a
  refund or a gateway payment. The invoice batch's message and a bill's Ask for release are built (round 3); the Statements
  screen does not list each statement's invoices (the PDF does) ([impl-r3-ledger](impl-r3-ledger.md)).
- **Ledger.** Round 3 moved every Org Settings mapping to `store#PostingDefault` and Find Transaction's selected Post to
  a reviewed `preview#`/`post#Entry`. Missing Mappings covers what `get#PostingDefaults` reports (account and invoice item
  types); the other mapping kinds have no Marble tab, as before ([impl-r3-ledger](impl-r3-ledger.md)).
- **Stock and shipping.** Legacy runs keep their direct notes (D6), their header and status go through
  `update#LegacyRun`, and Mantle's work order lifecycle refuses them (`LEGACY_RUN`); their equipment and people go
  through Mantle in their facility's organization ([impl-r2-stock](impl-r2-stock.md)). Find Run's selection acts on
  production orders only. An outgoing shipment's line packs a quantity in the row (`pack#ShipmentProduct`); it and the
  Items tab's packing services (`pack#ShipmentItemSource`, `pack#ShipmentAssemblyComponent`,
  `unpack#ShipmentItemIssuance`, `add#ItemToPackage`) now need `SHIPMENT_PACK` and the shipment's facility for a
  person's call; its sources, reservations and issuances stay on the Items tab, and a transfer keeps the item boxes.
  Receive Entire Shipment of a return or a transfer takes no lot or serial (a tracked line is received in its dialog);
  Edit Container's Pick & Move and a load's equipment statuses keep the legacy services; Pack Shipment's packages keep a
  return label each beside the whole shipment's. Of round 3 ([impl-r3-stock](impl-r3-stock.md)): a lot's correction history,
  a subcontract dispatch and an equipment model's latest readings are not shown; a line added to an open transfer is still
  `create#ShipmentItem` (Mantle has no transfer-line service); an incoming shipment's labels keep the legacy Track Labels,
  since Mantle's tracking would close an incoming receipt on a carrier's delivered.
- **Returns and parties.** Return exceptions are only decided here; Find Return's Approve without a policy is refused.
  Customer agreements are built (round 3). Duplicates side by side are done ([impl-parties](impl-parties.md), §6.5 C). `store#PartySetting` checks the value only, though its removal is
  `CONTACT_ADMIN`'s: BOSS Insights stores an organization's analytics settings through it for holders of
  `INSIGHTS_SETTINGS_EDIT`, who need not hold a party permission, so a person check by party permission would refuse
  them, and one by setting type would put Insights' permission in Mantle.
- **Catalog.** Round 3 built the tree and moved all but three kinds of direct write to Mantle; those three (legacy
  `ProductDimension`, the structural association types, a store party in a role other than staff) now run Mantle's check
  of their record first, and moving the structural types to their own editors is for the user to decide. The variant
  builder makes at most a page's selection (BOSS's durable batch is BOSS's); the store's checkout policy and tax settings
  are not edited; a promo code's usage is on its own record, not a column of the find ([impl-r3-catalog](impl-r3-catalog.md)).
- **Work.** Round 3 built the C ports ([impl-r3-work](impl-r3-work.md)). Left: a claim's approval steps, advances and Read
  receipt, and HR acting for an employee; a contractor's expense invoice and lines take no stamp (Mantle's services take
  none); Find Project's new figures are not sortable or filterable (read once a page); an organization's labels have no
  screen of their own. Find Project's Unbilled and To bill queues count projects (one query).
  (Marble's TUI worklist is empty: the calendars and Project Summary's bars have terminal texts, [impl-terminal](impl-terminal.md).)
- **Reports and wiki.** The framework's report screens are mounted for Full, Sell and Stock; a business dataset is read
  only once an administrator admits it (Marble admits none). Wiki space members and restricted pages are not built: the
  framework has no service for them, and BOSS's are `ironstone` ([impl-r3-reports](impl-r3-reports.md)).
- **Framework needs from round 3** (not made): wiki member and page-restriction services in `WikiServices`; record panels
  driven by a screen's `context` line (today one mr-boss extend a Marble screen, as `screen-extend` anchors only by name or
  id); the terminal's `view-tree` drawing a row's actions (the category tree's Move is reached in its list view there).
- **Money group and bank files.** Done: Accounting › Payments › Bank Files is Money's path to a bank's payment files,
  with the checks of Party › Payment Method › Files (one template), and Setup is denied both
  ([impl-r2-stock](impl-r2-stock.md)).
- **Bank lines.** Done after the round 2 terminal validation: Accounting › Payments › Bank Lines is Money's path to a bank's
  lines (one template with Party › Payment Method › Transactions, behind `check#BankAccess` read), and the Accounting
  home's bank account links there; Mantle's `create#`/`update#PaymentMethodTrans` and the OFX and BAI uploads and imports
  need bank reconciliation in the bank's organization for a person's call, so Setup reads the lines and changes none
  ([impl-r2-val-b](impl-r2-val-b.md)).

### Decided on the way

Each note gives the reason. The user answered on Dec 9, 2026: every decision below is **Confirmed (Dec 9)** (kept as
built) but the three marked **Changed (Dec 9)**.

- **Before the UI review (Dec 11).** The questions the UI review files raised, decided by the user and built the same day
  ([impl-d11-paths](impl-d11-paths.md), [impl-d11-rest](impl-d11-rest.md)): Stock reaches
  Receive Purchase from its own Shipment screens and Order Detail shows Receive only to a user who may open it; Money drafts a
  receipt's bill from Accounting (Find Invoice's New menu, a Received, not billed queue); Money is granted the Return screens
  and settles customer returns there; Financial Info is mounted under Accounting for Money, and Statements' and Partner
  Ledger's party links point there; the home links Reports and drops the hidden report screens, the flow map drops its
  Marketing link, and HR's Employees link shows only to a user who may open Party; converting a party with a user account
  warns on the screen and asks again (the services unchanged); Transfer between accounts is ported (§6.10 B,
  `create#InternalTransfer`); the Vendor screens and My Account's three dead request-comment copies are deleted. Built on
  the way: Money settles supplier returns as well (the user's call), Edit Return's actions are the return's side's, and
  Mantle's legacy return services (`create#Return`, the item writes, responses, receipt and return shipment) now take the
  side or a receiver of the facility for a person's call; `create#RefundPayment` refuses an internal transfer; Order
  Detail's Receive and the home's and HR's links ask one area check (`template/basic/AreaAccess.js`).
- **Round 3 (Dec 10-11).** The user's calls: **D4** built as mr-boss extends of Marble's record screens, offered only to a
  user whose own grants open Commons ([9.6](#9-open-questions)); **D8** the framework's report screens mounted, SimpleReport
  and My Account's Scheduled Finds out of the menu but kept by URL; Marble's dataset grants (Sell, Stock, Full) **loaded by
  default**, though with them loaded BOSS Insights' steward can no longer add fields to `MantleSalesOrderPart` and
  `MantleInventoryAsset` (SEC-TLS-92; the instance administrator still can), noted in [Upgrading](../docs/Upgrading.md);
  `PEOPLE_EXPENSE_MANAGE` is **Full's alone** (Work had it in the first build; it is HR's and payables' over every claim),
  not Money's; mr-marble's server budget **raised to 24 s**. The batches' own, each in its note: Mantle's recurrence makes a
  sale recurring and Marble's in-place schedule stays only for what Sales' recurrence does not take; a line's promise only
  after the supplier's acknowledgement; the statement import replaces the direct OFX and BAI uploads; near expiry is a fixed
  30 days; an incoming shipment's labels keep the legacy tracking; the variant checks are a person's call's, in Mantle's own
  services; the moved tree services keep Mantle's stricter authority; Convert to project needs `PROJECT_MANAGE`.
- **Order approval by side (Dec 10, round 2's browser batch, [impl-r2-browser](impl-r2-browser.md)).** The user's call:
  Sell holds `SALES_ORDER_APPROVE` and Buy `PURCHASE_ORDER_APPROVE`, neither `ORDER_APPROVE`. Mantle's `approve#Order` takes
  `SALES_ORDER_APPROVE` on an ungated sales part only in a sales scope that covers its seller (as `approve#SalesOrder`), and
  the Manual hold likewise; `ORDER_APPROVE` is unchanged. Parts are sorted for approval as for edit (an internal seller with no
  customer yet is a sales part), and a part between two internal organizations, or neither, now takes any of the three
  approve permissions, where before it took only `ORDER_APPROVE`.
- **Density.** **Confirmed (Dec 9):** compact everywhere, a group preference that applies to the user in every app
  ([9.5](#9-open-questions)).
- **Access.** **Confirmed (Dec 9)**, but for the two changes under it. `MarbleErpFull` holds the 47 permissions an
  `ADMIN` member passes only by Mantle's bypass, and the `*_ALL_ORGANIZATIONS` scopes and `ACCOUNTING_SELF_APPROVAL`
  stay `ADMIN`'s. `MARBLE_USER_ORG` is Marble's own filter set (`MANTLE_USER_ORG` with missing aliases allowed,
  Facility left out), with an asset filter by owner or facility. Sell holds both the edit and the approve permissions
  of orders (Mantle's maker-checker only where an approval policy is on), and `SALES_TEAM_VIEW`;
  `COMMERCE_MERCHANDISE` is Sell's; `CREDIT_HOLD_RELEASE` is Money's. Full and Work see every project of their
  organizations (`PROJECT_VIEW_ALL`), not `ADMIN`'s every project, and manage those they see (`PROJECT_MANAGE`); these
  and Full's `RECORD_NOTE_ADMIN` are in the seed file `ZmeMarbleErpSetupPermissionData.xml`. A bank's payment files
  are Full's, not Setup's. ([impl-access](impl-access.md), [impl-orders](impl-orders.md),
  [impl-catalog](impl-catalog.md), [impl-projects](impl-projects.md))
  - **Changed (Dec 9): `MarbleErpAdmin` is retired** into `MarbleErpFull`, where it had been kept and given
    `ACCOUNTING_POSTED_EDIT`, `SALES_VIEW`, `SALES_ORDER_EDIT`, `PURCHASE_ORDER_EDIT` and `SHIPMENT_UNSHIP`. MR Moqui has
    no step that runs once on an upgrade to move its members, so it stays as a deprecated group for the accounts in it,
    its grants exactly Full's, its bundle disabled; nothing new names it ([impl-r2-decide](impl-r2-decide.md),
    [impl-access](impl-access.md)).
  - **Changed (Dec 9): a task's create and its people.** A task of no project is changed by `ADMIN` and by a holder of
    `PROJECT_MANAGE` in its organization (Mantle's projects rule, which Marble and the REST root ask); BOSS Commons
    keeps its own rule, the owner and the assignees. `create#Task` and `add#WorkEffortParty` are to be checked in Mantle
    by either rule, the projects rule or BOSS's owner or assignee; another batch builds it.
- **The posted-ledger tools.** **Confirmed (Dec 9).** The permission is Mantle's seed, so an existing database gets it;
  it applies to a person's or an app's call, judged by the artifact stack, not a flag; deleting a draft transaction is
  not guarded.
- **Orders.** **Confirmed (Dec 9).** `hold#Order`, not `hold#SalesOrder` (every order, purchase orders included, by
  the type's permission); the status bar is read only and the statuses are keyed buttons; the price reason is a
  caller's parameter, not a rule for every caller.
  - **Changed (Dec 9, round 2): the status bar moves Place, Approve and Send** with their keys (`P`, `a`, `S`), in place of
    the keyed buttons, since a bar's buttons now take keys (fw4) and the bar is where a record's stages are; Un-approve
    (also a move to Placed, and a bar keys one move per status) and the dialogs stay buttons. The questions follow §5.1:
    Send asks, Approve only with approval warnings or rules it decides, Place never ([impl-r2-adopt](impl-r2-adopt.md)).
  - **Decided (Dec 12, UI review BUY-UI-007): Send emails the purchase order's PDF to its supplier**
    (`OrderServices.send#PurchaseOrder`, as §6.3 says), on the record and on Find Order's selection, which asks too; before, it
    only marked the order Sent. A supplier with no order or primary email address is refused and the order stays Approved, and the
    buying organization needs an address to send from.
- **Money.** **Confirmed (Dec 9):** Uncancel is Reinstate (`change#InvoiceState` `reinstate`, with a reason); cancel
  with payments is a new guarded action; a selection's stale guard is read when it runs; Draft bill is offered to all
  and refused by Mantle without `PAYABLE_EDIT`. **Changed (Dec 9):** a payment's status goes through Mantle's lifecycle
  (`preview#`/`change#PaymentState`) and its cancel with invoices through `cancel#PaymentWithInvoices`, and Bulk
  Checks' Set Authorized is gone (an Authorized status is the gateway's); an intercompany bill is approved from its
  seller's Finalized or Sent, never received, the buyer's approval in its own fields (`payableApprovedByUserId`, date,
  self-approved) ([impl-r2-money](impl-r2-money.md)).
- **Lists.** **Confirmed (Dec 9):** queue counts are kept 60 s per user. **Changed (Dec 9):** the queues, seeded saved finds, are seed-initial
  rather than seed, so an administrator's edit of one survives a later seed load; a database made before loads the
  files by hand ([Upgrading](../docs/Upgrading.md), [impl-r2-decide](impl-r2-decide.md)).
- **Stock.** **Confirmed (Dec 9).** Un-Ship has a permission of its own, Full's alone; quarantine is released only by
  its inspection; Ship is confirmed on a list; the BOM screens are under Manufacturing.
- **Catalog.** **Confirmed (Dec 9).** A rental's meters and maintenance are read-only (Mantle keeps them for
  equipment).
- **Returns.** **Confirmed (Dec 9).** An authorized customer return's lines are read-only.
  - **Changed (Dec 9, round 2): a supplier return has its own permission.** `RETURN_AUTHORIZE` was both sides'; a buyer
    who authorized supplier returns could authorize and close customer returns. Mantle now checks
    `SUPPLIER_RETURN_AUTHORIZE` for a supplier return and `RETURN_AUTHORIZE` for a customer return alone. Buy holds the
    first and opens the Return screens for its supplier returns; Edit Return offers a return's actions to its side's user
    only. BOSS's Purchasing buyer and administrator moved to it; Customer Service keeps `RETURN_AUTHORIZE`
    ([impl-r2-val-a](impl-r2-val-a.md), [Upgrading](../docs/Upgrading.md)).
- **Ledger.** **Confirmed (Dec 9).** A reason field is the confirmation of Post, Reverse, Close and Reopen; an
  approved budget changes only by Revise.
- **Keys.** **Confirmed (Dec 9).** One scheme: twenty letters fixed for every record, the rest one action within a
  part of Marble ([Codes and keys](../docs/Codes-and-Keys.md)).
