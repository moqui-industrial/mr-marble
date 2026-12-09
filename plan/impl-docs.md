# MR Upgrade, phase 4 and §8, batch `docs`: keys, skills and documents

Dec 9, 2026. The key audit of §5.4 ("one letter an action, the same on every record"), the skills of §5.6 (Agents),
and the documents of §8, on branch `mru/docs` in mr-marble and mr-boss; then, after the terminal and projects branches
merged, the guard on a bank's payment files.

## Keys

**The audit.** 118 `shortcut` attributes under `screen/` and `template/` on master (the projects branch adds 16 on the
work screens). Inconsistencies found:

| Kind | Found |
| --- | --- |
| One action, two letters | Release: `R` on a BOM, `a` on a production order. Apply: `a` on price changes, `A` on a settlement. Resume after a hold: `u` on a production order, Release `r` on an order and an asset. Unrelease `U` beside Un-approve `u`. Send `S` (invoice) and Sent `t` (order). Finish: `m` a pick, `W` a receipt. Void `V` beside Cancel for good `X`. Reassign `A` beside Assign `I` |
| One letter, two actions in one part of Marble | `P` Place (order) and Record payment (invoice); `m` Propose change and Credit memo; `E` Reverse, Decide exception and Edit; `C` Correct description and Close remainder; `L` Add line, Credit limit and Rates & Labels; `S` Send, Settle and Start; `W` Weigh and Finish receipt; `t` Tracking and TX entries; `M` Short pick and New meter reading; `w` Receive and Preview Picklists |

**The scheme** ([docs/Codes-and-Keys.md](../docs/Codes-and-Keys.md), Record action keys): twenty letters mean one
action on every record (`a u U x X h r p l S i d w A R E L J y z`), each with the record's own name for it (Approve,
Authorize, Activate, Release a BOM or production order are `a`; Reverse, Refund and Credit memo are `R`); the other
letters mean one action within a part of Marble (orders and money, stock and production, catalog and stores, work) and
may mean another in another part. Order Detail's letters, the model, did not change.

**Changed** (commit "Record action keys"): BOM Release `R`→`a`; price change Apply `a`→`A`; production order Start
`S`→`G`, Resume `u`→`r`, Unrelease `U`→`u`; journal entry Post `T`→`P`, Reverse `E`→`R`, Correct description `C`→`E`,
Un-post `O`→`u`; invoice Credit memo `m`→`R`, Record payment `P`→`Y`; return Decide exception `E`→`O`, Settle `S`→`A`;
customer Credit limit `L`→`T` (Terms, as the supplier's); asset TX entries `t`→`T`, New meter reading `M`→`I`; Finish
receipt `W`→`F`, Finish pick `m`→`F`; Rates & Labels `L`→`B`; Bulk Picklists Preview `w`→`V`, Create `W`→`A`. No walk
presses a changed key (the walks press `h`, `r`, `m`).

**After the terminal and projects branches merged**: Order Detail's Sent `t` → `S` (Send, as on invoices) and Edit
Payment's Void payment and invoices `V` → `X` (Cancel for good, as the invoice's Cancel with payments). Pending the
terminal2 batch's merge, which applies them on its branch: Task Summary's Reassign `A` → `I` (`A` is Apply everywhere; `I`
is Assign) and Clock in `w` → `W` (`w` is Receive everywhere); docs/Codes-and-Keys.md already shows them.

**Status-bar keys (fw4).** Edit Invoice's status bar has `shortcuts="InvoiceApproved:a, InvoiceFinalized:F"`, so Approve
and Finalize have their keys. Order Detail's bar is read only (its status actions are keyed buttons), so it has none.

The rest of the projects branch's letters fit: `m` Assign to me, `D` Set due, `M` Move to project, `t` timer, `E`
Edit, `y` Clone, `Q` To request, `T` Make task, `i` Bill project and Time and billing.

## Skills

Beside `skill/place-sales-order.md` (now `create#SalesOrder` from the New menu and the entry row, D10):
`change-placed-order` (direct edit, then the proposal), `hold-release-order`, `apply-payment`, `enter-approve-bill`,
`receive-purchase-goods`, each from the screens and the acceptance walks of its task. Two names have three words so
that a bare "orders" or "purchase orders" does not match them strongly (the retrieval's strong rule counts half of a
two-word name). `test/skill-retrieval.json` has 23 new cases.

## Documents

- `README.md`: the position of §1 beside IronStone BOSS, Simple Screens as Marble's own and still reusable (D14), the
  keys guide; Coming from Moqui Java kept as the migration section; the dated State paragraph gone.
- `docs/Codes-and-Keys.md`: the record action keys (both tables), list row keys (F3), `[` and `]` (F5), dialogs that
  stay open (F7) and entry rows, and the terminal's two schemes (D11). `docs/Upgrading.md`: the seed load, the groups
  file by hand, the three retired `ScreenThemeResource` rows.
- mr-boss `docs/security/Attack-Surface-Apps-BOSS.md`: a Marble ERP section (groups, filters, permissions, D12,
  `SHIPMENT_UNSHIP`, the Mantle guards of the upgrade, the services per area, the direct writes left), and the older
  lines that named only `ADMIN` and `MarbleErpAdmin` corrected.
- `MIGRATION-STATUS.md`: the screen pass by area (no row ticked Validated). `MR-Upgrade.md`: §5.7's Built column, §9's
  answers, §11 Implementation status.

## Bank payment files (a fix)

`Party/PaymentMethod/PaymentMethodFiles.xml` was under Party, so `MarbleErpSetup` reached `downloadFileText` (the text of
any payment method file, payees' account numbers) and the send and cancel of a file, which Mantle's
`produce#PaymentMethodFileSystemMessage` and `cancel#PaymentMethodFile` do not check; neither entity is in
`MARBLE_USER_ORG`. Now:

- Setup is denied the screen: artifact group `MarbleBankFiles` with an `AUTHZT_DENY` row and its bundle row
  (`data/ZmeMarbleErpSetupPermissionData.xml`, seed, so an existing database gets it). Full, `MarbleErpAdmin` and
  `ADMIN` keep it through the root's ALWAYS.
- Every request, the screen's, each transition's and the list's own `actions/FileList`, passes `check#BankAccess` read
  for the payment method first (the screen's `always-actions`, `PaymentMethodFiles.js` `requireRead`, which throws, as a
  `<return error>` there would not stop the implicit `actions` transition). The file types the rows read are found there
  too, as `actions/FileList` runs the row-actions without the screen's actions (it failed on them before).
- Send, cancel and download act only on a file of that payment method, for a payment run approver of its organization
  (`template/account/PaymentMethodFiles.js` `fileOf`: `BANK_FILE_UNAVAILABLE`, `check#BankAccess` runApprove), as
  generating a file needs.
- A Money ALWAYS grant on the screen was tried and dropped: the Party screens above it read the payment method in their
  always-actions, which a Money member has no grant for, so Money still cannot open the files. A Money path under
  Accounting is left (MR-Upgrade §11).

## Seed rather than seed-initial

Quick Search's grant in `MarbleErpApp` moved from `ZmeMarbleErpSetupData.xml` (seed-initial) to the seed file
`ZmeMarbleErpShellSeedData.xml`, and the screens' help rows (`ScreenDocument`, which name mr-mantle `docs/screen/` since
Dec 5) from `SimpleScreensSetupData.xml` to the new seed file `SimpleScreensDocumentData.xml`, so a database made before
gets both on its next seed load (docs/Upgrading.md).

## Record content downloads (a fix, branch `mru/content`)

A reviewer found that the record screens' `downloadContent` transitions streamed the file of a content row found by its
own id alone (`entity-find-one`), with no check that it belonged to the record on screen; the parent screens' refusal in
`always-actions` does not stop a transition's own actions, a request that left the parent id out skipped it, and no
entity filter covers the content entities. Now `template/basic/RecordContent.js`:

- `content(kind, entity, parentField, parentId, childKeys)`: the parent id is required (also a required transition
  parameter, so a request without it is a 400); the parent is found as the user, with the Marble filters (invoice,
  payment, order part, shipment, party, agreement, product, category, asset) and Mantle's rule where the filters have
  none: a task only a `WetTask` (WorkEffort has no organization filter and its content is also runs', projects' and
  maintenance's), by `get#TaskAccess` and `RecordScope.taskHidden`; a request and a party by `RecordScope`; a payment
  method of an internal organization (a bank account's documents) only when the owner is one of the user's organizations
  (`filterOrgIds`; the ADMIN group, every one), another party's by the party rule; an asset maintenance by its asset.
  Then the content row by the parent's id and its own, each field compared again (a find whose conditions hold the whole
  primary key answers by the key alone: the first spec run served another party's file that way), a timestamp key by its
  milliseconds. Every refusal throws (`RECORD_UNAVAILABLE`, `CONTENT_UNAVAILABLE`).
- `requireParent(kind, id)` for the mail and label transitions, which were scoped by the parent's id but did not check
  the parent itself; `wikiBlog(id)`, a blog's image only for a user who may view its page (`get#WikiPageAccess`).
- An order is seen through its parts (the filters are on `OrderPart`), so an order with no part is refused to everyone,
  ADMIN too; no screen makes one (Mantle's order services always make a part). `PartyEmailBody`'s fixture order had none
  and now has one.

Changed: `downloadContent` of Task Summary, Edit Request, Edit Party, Edit Payment Method, Edit Agreement, Edit Payment,
Edit Invoice, Order Detail, Shipment Detail, Edit Asset Maintenance and the product and category Content List and Content
Detail; the Content Detail and Content Compare screens' own reads (they show a content's text); `EmailMessage` and
`sendEmailMessage` of Edit Invoice, Order Detail, Shipment Detail and Party Emails; `getShipmentLabel`
(`template/shipment/ShipmentTransitions.xml`); Edit Wiki Blog's `downloadSmallImage`; My Account's request download
(`requestId` now required, the request compared again; it already threw for a request not the user's).

Checked and left: Payment Method Files (the earlier fix); the wiki attachment (`get#WikiPageAttachment` asks
`get#WikiPageAccess`); the RMA print (`get#ReturnAuthorizationPrint`: `RETURN_POLICY_EDIT` and the return's
organization); the `*.pdf` transitions, which render print screens that read their record under the screen's filters;
the `sendTextResponse`/`sendJsonResponse` transitions of `template/`, which answer choice lists and computed values
(prices, weights, GL accounts), not stored content.

Tests: `test/RecordContent.spec.js` (new, as a MarbleErpFull user of one organization: on Edit Party and Edit Invoice
another record's content with the user's own parent refused `CONTENT_UNAVAILABLE`, another organization's record refused
`RECORD_UNAVAILABLE`, no parent id a 400, the own record's content served; through Task Summary a work effort that is no
task refused; another organization's bank account document refused and the own one served). With PartyEmailBody,
WorkProjects, MyAccountRecords and the specs of the changed screens (EditPartySecurity, PartyReturnRecords,
MyAccountUpdate, MoneyRecords, OrderDetailActions, ReceivePurchase, ProductContentLocation, CatalogPrices, StockRecords,
RecordPeek, FindOrderQueues, ListAccess, WikiPage): all passed. `lint --screens`: exit 0, no key that never acts.

**For the security map** (mr-boss `docs/security/Attack-Surface-Apps-BOSS.md`, Marble ERP section, after "Payment method
files"; to be forwarded):

> **Record files and mail.** A Marble record screen's file download (`downloadContent` of Task Summary, Edit Request,
> Edit Party, Edit Payment Method, Edit Agreement, Edit Payment, Edit Invoice, Order Detail, Shipment Detail, Edit Asset
> Maintenance and the catalog's content screens, and the Content Detail and Compare reads), its mail (`EmailMessage`,
> `sendEmailMessage` of Edit Invoice, Order Detail, Shipment Detail and Party Emails), a shipment's label
> (`getShipmentLabel`) and a wiki blog's image go through `mr-marble/template/basic/RecordContent.js`: the parent's id is
> a required parameter; the parent is found as the user (the `MARBLE_USER_ORG` filters), or by Mantle's rule where no
> filter covers it (a task, only a `WetTask`, by `get#TaskAccess` and the hidden rule; a request and a party by
> `RecordScope`; an internal organization's payment method only for a user of that organization, another party's by the
> party rule; a maintenance by its asset; a blog by `get#WikiPageAccess`); the content row is found by the parent's id
> and its own, each field compared again, since a find holding the whole primary key answers by the key alone; each
> refusal throws, as an `always-actions` refusal does not stop an explicit transition's actions and a request without
> the parent's id skipped it. The content entities are in no filter set. mr-marble `test/RecordContent.spec.js`.

## Tests

- `moqui lint --screens`: the shortcut check reports 0 keys that never act.
- `moqui test mr-marble --skills`: recall@3 1.00 (28 of 28), 0 strong false matches, 33 cases.
- `./moq test mr-marble --spec StockRecords,MoneyRecords,LedgerRecords,CatalogPrices,ReceivePurchase,PartyReturnRecords`
  (the specs that render the screens whose keys changed): 22 of 22 passed.
- No acceptance run: no walk presses a changed key.
- After the merge of master: `test/PaymentMethodFiles.spec.js` (new: a Setup user refused the screen and the download, a
  Money user reaching no Party screen, a Full user of another organization refused the screen, the download and the
  cancel, the bank's own Full user downloading; checked to fail on the old screen and data), with `MarbleAccess`,
  `OrderDetailActions`, `RecordPeek`, `MoneyRecords` and `FindWorkQueues`: 22 of 22. `lint --screens`: 0 keys that never
  act. No skill names the changed letters.
- After the review: `PaymentMethodFiles` 2 of 2 (a new feature: another payment method's file named with the bank's own
  refused `BANK_FILE_UNAVAILABLE`, a reader without `PAYMENT_RUN_APPROVE` refused the download, `actions/FileList`
  refused to another organization's Full user and answering the bank's own). The `actions/FileList` case passes with
  the old `<return error>` too under the test renderer, so it guards the answer, not the difference.
