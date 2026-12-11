# MR Upgrade, batch `d11rest`: return settlement for Money, the home's links, the conversion warning, the dead screens

Dec 11, 2026. Builds five of the user's decisions of [MR-Upgrade.md](MR-Upgrade.md) §11 "Before the UI review (Dec 11)",
on branch `mru/d11rest` of mr-marble and mr-moqui (one docs line). The receiving path, a receipt's draft bill, Financial Info
under Accounting and Transfer between accounts are batch `d11paths`'.

## What was built

**Return settlement for Money.** `MarbleErpMoney` holds `SimpleScreensReturn` with the three filter sets of its other grants,
in its group and its capability bundle (`data/ZmeMarbleErpSetupGroupsData.xml`), and Find Return's To settle queue is listed
for it (`data/ZmeMarbleListPresetsData.xml`). Both files are seed-initial: an older database loads them
([Upgrading](../docs/Upgrading.md)). On Edit Return, Settle (`A`) is offered by the permission `settle#Return` asks of the
side's credit, `RECEIVABLE_EDIT` for a customer return and `PAYABLE_EDIT` for a supplier return, where it was offered to the
return's side (`RETURN_AUTHORIZE`, `SUPPORT_CASE_EDIT`, `SUPPLIER_RETURN_AUTHORIZE`); Mantle checks the rest (a refund's
`PAYMENT_EDIT`, a credit without receipt's `RETURN_CREDIT_APPROVE` and approval). Sell keeps taking and authorizing returns
and is still never offered Settle (its preview is refused for want of a receivable read).

**What else Money is offered on the Return screens**, checked against Mantle's services:

- Mantle refuses Money every status and policy action: request, authorize and approve, cancel, close remainder, exceptions,
  the RMA, the header's update (`requirePersonStatus`, `ReturnPolicies.js`, `ReturnHeaders.js`), and the return label
  (Money holds no `SHIPMENT_SHIP`). Edit Return already offered none of them to a user outside the return's side; its header
  fields are now text for such a user too (they were editable fields with no Update), and Find Return's selection actions
  (Request, Approve, Cancel) are offered only to a user of either side.
- Mantle's legacy services ask no one: `create#Return` (Find Return's New ▸ Customer Return and Supplier Return),
  `update#`/`delete#ReturnItem` on a supplier return, `add#OrderItemToReturn`, `process#ReturnItemResponses`,
  `receive#ReturnWithoutShipment` and `create#ReturnShipment`. These opened to Money with the grant (and were already open
  to Buy on customer returns and Sell on supplier returns). Marble's transitions now refuse a user outside the return's side
  (`template/order/ReturnRecord.js` `sideRefusal`, as Edit Return's Cancel already did), and the screens offer them only to
  the side: Find Return's New menu by kind, Edit Return's Process item responses, Receive without shipment and Create return
  shipment.
- Edit Return no longer asks `get#ReturnState` for a user Mantle would refuse it (its read permissions), so Money's and
  Buy's renders log no refusal; the band shows them no policy state (expiry, the policy's outcome, decisions).

**The home's links** (`screen/marble/dashboard.xml`): the flow map links Reports (D8) under Accounting, whose reports link is
named Financial Reports, as the palette names it; the hidden Custom Reports and Report Builder links and the Marketing link
(no Marble route) are gone, the left column keeping its spacing. The Accounting separator shows only with Accounting. The
home's area check moved to `template/basic/AreaAccess.js`, shared with the next.

**HR's Employees link** (`screen/SimpleScreens/HumanRes/dashboard.xml`) shows only to a user who may open Party: the user's own
grants, asked of Party's screen as the home asks its areas (`isPermittedOwn` has no stack, so a screen under Party, such as
Find Party, is reached by the grant on `Party.xml` that it inherits), or a whole-app group.

**The conversion warning** (`screen/SimpleScreens/Party/EditParty.xml`): with a user account on the party, Convert To
Organization and Convert To Person say that it has the account and that it stays with it, and ask again with a check
(Convert with its user account); the transitions refuse the conversion without it (`USER_ACCOUNT_CONFIRM`). Mantle's convert
services are unchanged. The existing "Are you sure?" confirmation stays.

**The dead screens.** The four Vendor screens and My Account's three request-comment copies are deleted. No artifact group,
data, menu or spec named them; the comments of the html sweep, ScreenReport and the test README that listed Vendor among the
screens Marble does not mount no longer do. mr-moqui's `docs/dev/Moqui-Java-Migration.md` says Marble has no Vendor screens.

**The UI review files**: SEL-12 and BUY-10 (Money settles), MNY-05 (settle a customer return, its recovery), SHL-01 and SHL-08, WRK-12,
SET-10, their §4 rows marked Built Dec 11, the Vendor row out of the shell's reconciliation and the dead copies out of My
Account's.

## Decided on the way

- **Money settles supplier returns too.** Settle follows Mantle's permission of the side's credit, so Money (`PAYABLE_EDIT`)
  is offered it on a supplier return as well; before, only Full could settle one (Buy holds no payables read).
- **The legacy writes are the side's, in Marble's transitions**, not in Mantle: Mantle's `create#Return` and item services are
  also BOSS's and its own callers', and the rule is which of Marble's groups acts on which side, as Edit Return's Cancel
  already checked. Moving the check into Mantle is left (below).
- **"Asks again" is a check field with the transition's refusal**, the Find Supplier pattern of a second yes, enforced on the
  server; a confirmation alone would not be.
- **Financial Reports** for Accounting's reports link, the palette's name, rather than keeping a second "Reports" beside the
  report screens' own.

## Left

- Mantle's legacy return services (`create#Return`, `update#`/`delete#ReturnItem`, `add#OrderItemToReturn` on an open return,
  `process#ReturnItemResponses`, `receive#ReturnWithoutShipment`, `create#ReturnShipment`) check no person's permission; a
  REST or another app's caller is not refused. For a Mantle change with its BOSS callers.
- Edit Return's Warehouse is a link to Facility, which Money cannot open, so Money's band shows no warehouse.
- The Settle dialog was not drawn in the terminal on a settleable return as Money: the demo has none (its customer return has
  no lines); the html render of the spec checks it.

## Tests

- mr-marble regression: MarbleAccess (the Full home's Reports and Financial Reports links and no hidden report screen or
  Marketing link; Money's Return grant, its bundle equal to its grants; the Party link shown to Setup and not Stock, folded
  into existing features), PartyReturnRecords (Money refused Find Return's New and a legacy write, the side's user making one;
  Money's one html render of Edit Return, authorized, offers Settle and no side action; it replaces Sell's render of the same
  screen), EditPartySecurity (the warning on its existing Edit Party render; a conversion refused without the check and taken
  with it). AppRootLinks' HR dashboard render (as ADMIN) still finds Employees.
- Runs: the touched specs alone, passing (MarbleAccess 7, PartyReturnRecords 4, EditPartySecurity 8, AppRootLinks 1);
  mr-marble's whole regression suite, 186 features passed in 48 specs, feature time 24.1 s of the 24 s budget at a load
  average of 3.3 with batch d11paths running beside it (the brief's base was about 23.5 s). This batch's share is about
  0.2 s: the conversion feature 0.10 s, PartyReturnRecords' return feature 0.08 s more (Money's render replaces Sell's; the
  authorization is set on the rows, as `authorize#Return` with its stored RMA alone cost 0.75 s), MarbleAccess's checks
  folded into its features. mr-boss MarbleRecordPanels (Edit Return is one of its anchors): 2 passed. The acceptance specs
  whose comments changed, each alone: SimpleScreensRender 162 features passed (9 specs with its `dependsOn`), ScreenReport 1
  passed (its report names no Vendor screen).
- `moqui lint --screens`: no new finding; the deleted screens' and the home's findings are gone (172 flagged sites of 174),
  and the TUI worklist lists nothing of Marble's.
- `ui-review-check.py` against an inventory regenerated for the worktree: passing, 467 routes, 4 unreached (from 11: the
  seven deleted files).
- Terminal (`moqui tui`, the worktree's demo data): the home as `marble.full` at 132 × 43 (Financial Reports, Reports, no
  Marketing); the HR Dashboard at 80 × 24 as `marble.work` (no Employees) and `marble.full`; Edit Party's Convert To
  Organization as `marble.setup` on `MARBLE_DEMO_SELL` at 80 × 24 (the warning and the check); Find Return as `marble.money` at
  80 × 24 (To settle, no New, no selection actions) and Edit Return as `marble.money` and `marble.sell` at 132 × 43.
