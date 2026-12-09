# MR Upgrade, phase 1: the shell

Dec 9, 2026. §5.2 of [MR-Upgrade.md](MR-Upgrade.md) (branch `mru/shell`), but for the `context` lines of the record
screens, which another batch of the phase adds. The user guide is [docs/Codes-and-Keys.md](../docs/Codes-and-Keys.md).

## What was built

- **Record codes.** `marble.ShellServices.search#RecordCodes` (`service/marble/ShellServices.xml`, logic in
  `RecordCodes.js`), a `palette-source` of `screen/marble.xml` (group `MarbleRecords`). The 25 codes of §5.2 as listed
  there; `<code> <value>` answers the record by id (and display, external or pseudo id, serial number, account code),
  then records by name (where the kind has one), then, for orders, invoices and payments, the find by each party named
  like the text in the party's role, and last the find with the text (`<field>_op=contains&<field>_ic=Y`, or the party
  search's `combinedName`). `<code>` alone is the find; a bare id (a digit, or `UPPER_CASE`) goes through
  `mantle.GeneralServices.lookup#ById`, each record to its screen. `moreUrl` is Quick Search with the value.
- **Permission.** The service is in `MarbleErpApp` as a non-inheritable grant, so every Marble group may call it but it
  passes no authority on. A kind runs only when `isPermitted` grants its area screen (`SimpleScreens/Order.xml`, ...),
  and its reads run under that screen (`runAsUser`), with that grant's entity filters (`MARBLE_USER_ORG` and the
  others), as the area's own screens read. An order is visible only with a part the filters let the user read (the
  filters are on `OrderPart`, not `OrderHeader`); a project or task only when its project is general or the user's (as
  Find Task); a wiki page only when `get#WikiPageAccess` says `canView`. The bare-id lookup runs under Quick Search.
- **Lead group.** The source has the prefix `=`, which makes it the current app's lead group in the browser palette:
  in Marble its rows come before Screens and Actions without a prefix, so `so 100000` and Enter opens the order; from
  another app `=` narrows to it. The terminal's palette has no prefixes and lists the server's groups after its own
  rows, which a code's text never matches.
- **Palette actions.** 41, the main find and create of each menu entry, in menu-group order, plus "Choose active
  organization" and "Quick search".
- **Quick create.** Twelve kinds (sales and purchase order, invoice, bill, incoming and outgoing payment, customer,
  supplier, product, project, task, request), each a screen under `screen/marble/QuickCreate/` that extends its find
  screen's dialog form (`form-single extends`) and takes the find's choice transitions (`transition-include`); its own
  transition makes the record and opens it. A party on screen (`recordEntity` `mantle.party.Party` or `PartyDetail`)
  fills the customer, supplier or party field; a project or task fills New task's project. Each screen is in its area's
  artifact group (`data/SimpleScreensSetupData.xml`), so only a user given the area is offered it; `QuickCreate.xml`
  is in `MarbleErpApp`, not inheritable.
- **Go-to keys.** A `keymap` scope `marble`, 22 chords (`docs/Codes-and-Keys.md`). `g c` and `g k`, `g l`, `g f`, `g n`
  are also Commons' global chords; in Marble the app's own come first in both clients, and Commons' `g h` and `g v`
  stay. The home's search form now puts the focus on its Search button, so `g` is a chord there in the terminal and not
  a letter in the field.
- **Active organization.** `screen/marble/Organization.xml`: the user's organizations (from `marble.xml`'s
  `setup#UserOrganizationInfo`), Choose (a post to `choose`, `marble.ShellServices.set#ActiveOrganization`, which refuses
  an organization not the user's and pushes `MarbleActiveOrganization` to the user's own shells) and All
  organizations; either returns to the home. `row-open-field="choose"`, so Enter chooses in the terminal. The chip is a
  `shell-indicator` (`get#OrganizationIndicator`): the active organization's pseudo id or "All organizations", read
  again on the push. Reached also by the palette action and `g O`. `OrgChooserSection` is gone from `marble.xml`.
- **Menu groups.** Sell, Buy, Stock, Make, Money, Work, Setup in that order, and Reports for Custom Reports and Report
  Builder, by impl-access's mapping. Order is in Sell only (it is Buy's too). Buy holds Supplier alone.
- **Home.** "My finds" above the flow map: the user's own saved finds of Marble's lists (`FormListFindUserView`), each
  to its list with `formListFindId`.
- **Retired.** The `ScreenThemeResource` rows of `QuickSearch.qvue` (125) and `ActiveOrgNav.qvue` (130) of
  `DEFAULT_QUASAR` and `ActiveOrgNav.js` (135) of `DEFAULT`. The data file is seed-initial and the loader cannot delete,
  so a database loaded before keeps the rows: the three files stay as stubs that draw nothing (a missing file is a 404
  toast on every page), to be deleted with the rows. `MyAccountNav.qvue` hides, and stops polling, when the shell data
  has counts (a theme with `STRT_SHELL_COUNTS_SERVICE`, as BOSS's and basic-comms' set).

## Decisions

- Codes check the order's kind cheaply (its first part's vendor or customer is an internal organization): `so` on a
  purchase order answers no record, an order of neither kind is kept. A bare id answers it as what it is.
- Party name rows for `so`/`po`/`iv`/`py` are only parties in the role of the find's parameter (customers for
  `customerPartyId`, suppliers for `vendorPartyId`); invoices and payments pick `toPartyId`/`fromPartyId` by role.
- The quick-create transitions repeat their find screen's write (a comment in each says so) because a
  `transition-include` keeps the find's relative response (`../OrderDetail`), which does not resolve from
  `QuickCreate/`. New product calls `mantle.product.CatalogRecordServices.store#Product` (`createOnly`), not the find's
  direct `create#mantle.product.Product`. The order quick creates call `create#Order` as Find Order does: phase 3 (D10,
  `create#SalesOrder`/`create#PurchaseOrder`) changes both.
- `finAccountCode` is encrypted, so `fn` looks up by id and name only.

## Left

- **Prefill needs `context`.** The other batch's `context` lines give the shell its record; until then `+` on a customer
  opens New sales order empty (checked in the browser on Edit Customer). Prefill by the parameters was checked in the
  terminal.
- **Home, what the framework lacks:** no pin on a saved find, no count of a saved find without rendering its list, and
  no server-side list of the records last opened (the palette's Recent is the page's history in the client, and screen
  hits are not persisted by default). A framework `count#FormListFind` and a per-user recent-records store would give
  §5.2's home.
- The terminal draws no shell indicators, so it has no chip; it has the palette action and `g O`. Its quick create
  leaves out `requires-record` kinds (none here).
- Both data files are seed-initial: a database made before needs `data/SimpleScreensSetupData.xml` and
  `data/ZmeMarbleErpSetupData.xml` loaded by hand for the quick create, Organization and shell service grants (an
  `ADMIN` or `MarbleErpFull` user, through `marble.xml`'s inheritable grant, needs neither).
- `fn` was not exercised with a record: the demo data has no financial account.
- Codes and keys are a first list (§9 question 4); the record action letters are §5.4's, not this batch's.
- The 404 of the shell's account avatar (`/apps/Commons/Settings/Account/userPhoto`) on the client suite's server, which
  has no Commons, is allowed in BrowserSmoke's organization feature.
- `./moq test ... --db snapshot` in this worktree's runtime restored a snapshot whose boot then said "component
  mr-mantle is not loaded"; a fresh database (or deleting `runtime/save/test-*`) worked. Not investigated.

## Tests

- New `test/RecordCodes.spec.js` (regression, authorization on, a `MarbleErpSell` agent of one organization): through
  `shellSearch`, `so <id>` is the order then the find, another organization's order and a purchase order are no `so`
  row, `po <id>` is the purchase order, `so` is the find, `so <customer name>` has the find by that customer and ends
  with the find by the text, a bare id is the order and another organization's id nothing, `iv` and the invoice's bare
  id answer nothing (no Accounting), an unknown code nothing; the Organization screen's `choose` sets the preference,
  refuses another organization (the preference stays) and clears it. 2 features, 0.4 s.
- `test/client/BrowserSmoke.spec.js`: the organization feature is now the chip and the screen (choose ZIRET, the chip
  shows it, All organizations, the chip clears).
- `test/acceptance/MarbleScreens.spec.js`: its chooser feature renders the dashboard (no HTML chooser) and the
  Organization screen for no and one active organization; its sweep now reaches the new screens.
- Run (release binary): `./moq test mr-marble`, 66 features passed in 25 specs, 4.7 s of the 5 s budget;
  `./moq test-client mr-marble --serve --spec BrowserSmoke`, 3 passed, 8.5 s of 10 s; `./moq accept mr-marble --spec
  MarbleScreens` (with its Mantle flow specs), 102 passed in 9 specs; `moqui lint --screens`: exit 0, no finding in the changed screens.
- By hand on the demo data (john.doe): in the browser client (headless Chromium through `moqui test-client` against a
  served runtime), Ctrl+K, the code and id, Enter opened the record for each of so po iv py sh rt pr ct as lo fa rn cu su
  pt gl tx pd bg pj tk rq and a bare id; the chip shows "All organizations" and opens Organization; `+` lists Marble's
  kinds and New sales order opens in the dialog. In the terminal (`moqui tui --agent`, 132x43) the same codes plus `pk`
  and `wk` opened their records; `g o` and `g O` go to Orders and Organization; F6 lists Marble's kinds first; New
  sales order and New task created their records and opened them; the menu shows the groups.
