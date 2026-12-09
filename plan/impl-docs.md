# MR Upgrade, phase 4 and §8, batch `docs`: keys, skills and documents

Dec 9, 2026. The key audit of §5.4 ("one letter an action, the same on every record"), the skills of §5.6 (Agents),
and the documents of §8, on branch `mru/docs` in mr-marble and mr-boss.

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

**For the branches in review** (not changed here, as the brief kept their screens out):

| Screen (branch) | Change |
| --- | --- |
| `Order/OrderDetail.xml` (terminal) | Sent `t` → `S` (Send, as on invoices) |
| `Accounting/Payment/EditPayment.xml` (terminal) | Void payment and invoices `V` → `X` (Cancel for good, as the invoice's Cancel with payments) |
| `Task/TaskSummary.xml` (projects) | Reassign `A` → `I` (`A` is Apply everywhere; `I` is Assign); Clock in `w` → `W` (`w` is Receive everywhere) |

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

## Found

`Party/PaymentMethod/PaymentMethodFiles.xml` is under Party, so `MarbleErpSetup` reaches `downloadFileText` (the text of
any payment method file, payees' account numbers) and the unchecked send and cancel of a file; neither entity is in
`MARBLE_USER_ORG`. Not fixed: a guard (`check#BankAccess`, or the screen moved under Accounting's group) is for a
follow-up.

## Tests

- `moqui lint --screens`: the shortcut check reports 0 keys that never act.
- `moqui test mr-marble --skills`: recall@3 1.00 (28 of 28), 0 strong false matches, 33 cases.
- `./moq test mr-marble --spec StockRecords,MoneyRecords,LedgerRecords,CatalogPrices,ReceivePurchase,PartyReturnRecords`
  (the specs that render the screens whose keys changed): 22 of 22 passed.
- No acceptance run: no walk presses a changed key.
