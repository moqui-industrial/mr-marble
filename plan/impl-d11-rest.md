# MR Upgrade, batch `d11rest`: return settlement for Money, the home's links, the conversion warning, the dead screens

Dec 11, 2026. Builds five of the user's decisions of [MR-Upgrade.md](MR-Upgrade.md) §11 "Before the UI review (Dec 11)",
on branch `mru/d11rest` of mr-marble, mr-mantle (the legacy return writes' side rule) and mr-moqui (one docs line). The receiving path, a receipt's draft bill, Financial Info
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
- Mantle's legacy services asked no one: `create#Return` (Find Return's New ▸ Customer Return and Supplier Return),
  `update#`/`delete#ReturnItem`, `add#OrderItemToReturn`, `process#ReturnItemResponses`, `receive#ReturnWithoutShipment`
  and `create#ReturnShipment`. These opened to Money with the grant (and were already open to Buy on customer returns, Sell
  on supplier returns, and any REST caller). **Mantle gained** `ReturnHeaders.js` `requirePersonWrite`, asked by each of them
  for a person's call (`EntityLib.personCall`), as `requirePersonStatus` reads the side: a customer return takes
  `SUPPORT_CASE_EDIT` or `RETURN_AUTHORIZE` in its vendor organization (or, for a new return and its lines while it is open,
  Created or Requested, is its customer's own, the legacy self-service); any other takes `SUPPLIER_RETURN_AUTHORIZE`, or while
  open `PURCHASE_ORDER_EDIT`, in its organization; either takes a receiver's or quality disposer's (`STOCK_RECEIVE`,
  `QUALITY_DISPOSE`) in the return's facility of the user's organizations, which BOSS Warehouse's new return, items and return
  shipment need; a new return made so must be the facility's own organization's (a customer return's vendor, a supplier
  return's customer), so a receiver makes none for another organization. Another organization's return is not found. Mantle's own callers (the approval and receipt rules, `save#ReturnItem`, `returnAndResell#Shipment`)
  and calls with no user are unchanged. Marble's own refusal of these is gone, as Mantle's reaches the user; the screens
  offer them only to the side (`ReturnRecord.js` `sideActor`): Find Return's New menu by kind, the Add From Orders tab (left
  out of the menu for a user of neither side) and its add form, and the lines' changes and Process item responses, Receive
  without shipment and Create return shipment on Edit Return and on Edit Return Items alone.
- Edit Return no longer asks `get#ReturnState` for a user Mantle would refuse it (its read permissions), so Money's and
  Buy's renders log no refusal; the band shows them no policy state (expiry, the policy's outcome, decisions). Add From Orders
  no longer evaluates the policy for a user off the side either.
- Edit Return's Customer, Vendor and Warehouse are links for a user who opens Party or Facility (`AreaAccess.js`), else
  text: a link the user may not follow was left out with its row, so Money, and Sell for the parties, saw none of them.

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

- **Money settles supplier returns too**, the user's call (Dec 11): Settle follows Mantle's permission of the side's credit,
  so Money (`PAYABLE_EDIT`) is offered it on a supplier return as well; before, only Full could settle one (Buy holds no
  payables read).
- **The legacy writes' side rule is Mantle's** (after review): first built in Marble's transitions, moved into Mantle's
  services for every person's call, with the receiver's branch BOSS Warehouse needs; its spec is mr-mantle's ReturnPolicies.
- **"Asks again" is a check field with the transition's refusal**, the Find Supplier pattern of a second yes, enforced on the
  server; a confirmation alone would not be.
- **Financial Reports** for Accounting's reports link, the palette's name, rather than keeping a second "Reports" beside the
  report screens' own.

## Left

- The Settle dialog was not drawn in the terminal on a settleable return as Money: the demo has none (its customer return has
  no lines); the html render of the spec checks it.

## Tests

- mr-mantle regression: ReturnPolicies' new feature, the legacy writes by side: a receivables and payables editor refused
  `create#Return`, `create#ReturnShipment` and `process#ReturnItemResponses`, Buy refused a customer return's
  `create#Return`, the customer return's authorizer and the supplier return's buyer each making their own, another
  organization's refused as not found; and, after the recheck, a receiver as BOSS Warehouse calls it (a new return of the
  facility's organization, `add#OrderItemToReturn` and `create#ReturnShipment` on it), a new return for another organization
  through the receiver's own facility and another organization's return both not found, the customer's own change of a line
  of an approved return refused.
- mr-marble regression: MarbleAccess (the Full home's Reports and Financial Reports links and no hidden report screen or
  Marketing link; Money's Return grant, its bundle equal to its grants; the Party link shown to Setup and not Stock, folded
  into existing features), PartyReturnRecords (Money's one html render of Edit Return, authorized, offers Settle, no side
  action and a read-only header with no Update; the refusals of the side's writes and Buy's authorization are Mantle's,
  ReturnPolicies), EditPartySecurity (the warning on its existing Edit Party render; a conversion refused without the check
  and taken with it). AppRootLinks' HR dashboard render (as ADMIN) still finds Employees. Money's render replaces Sell's render
  of Edit Return in the regression suite; the acceptance html sweep (SimpleScreensRender) still renders it as an
  administrator.
- After review, the touched specs together passed: 190 features in 25 specs (mr-marble MarbleAccess, PartyReturnRecords,
  EditPartySecurity, AppRootLinks, ListPresets; mr-mantle ReturnPolicies, ReturnToResponseBasicFlow, AccountingReturns,
  PurchaseReturns, ShipmentReturnMisc, WarehouseShipping, WarehouseReturns; mr-boss AccountingAccessWrites,
  AccountingAccessChoices, PurchasingRecordAccess, PurchasingReturns, CustomerServiceReturns, CustomerServiceRecordAccess,
  WarehouseReturns, MarbleRecordPanels). mr-marble's whole suite: 186 features passed in 48 specs, feature time 22.6 s of
  the 24 s budget (load average 2.8; the first run, before the trim and under 3.3, measured 24.1 s). This batch's share is
  about 0.15 s: the conversion feature 0.10 s and PartyReturnRecords' return feature at its old time (0.52 s warm, the
  authorization set on the rows, as `authorize#Return` with its stored RMA alone cost 0.75 s), MarbleAccess's checks
  folded into its features.
- After the recheck of mr-mantle: ReturnPolicies 12 features, and the return specs together, 173 features in 21 specs
  (mr-mantle ReturnPolicies, ReturnToResponseBasicFlow, AccountingReturns, PurchaseReturns, ShipmentReturnMisc,
  WarehouseShipping, WarehouseReturns; mr-marble PartyReturnRecords; mr-boss AccountingAccessWrites, AccountingAccessChoices,
  PurchasingRecordAccess, PurchasingReturns, CustomerServiceReturns, CustomerServiceRecordAccess, WarehouseReturns,
  MarbleRecordPanels), all passed.
- Before review: the acceptance specs whose comments changed, each alone: SimpleScreensRender 162 features passed (9 specs
  with its `dependsOn`), ScreenReport 1 passed (its report names no Vendor screen).
- `moqui lint --screens`: no new finding; the deleted screens' and the home's findings are gone (172 flagged sites of 174),
  and the TUI worklist lists nothing of Marble's.
- `ui-review-check.py` against an inventory regenerated for the worktree: passing, 467 routes, 4 unreached (from 11: the
  seven deleted files).
- Terminal (`moqui tui`, the worktree's demo data): the home as `marble.full` at 132 × 43 (Financial Reports, Reports, no
  Marketing); the HR Dashboard at 80 × 24 as `marble.work` (no Employees) and `marble.full`; Edit Party's Convert To
  Organization as `marble.setup` at 80 × 24 (the warning and the check); Find Return as `marble.money` at 80 × 24 (To settle,
  no New, no selection actions); Edit Return as `marble.money` at 80 × 24 (Customer, Vendor and Warehouse as text, no Add From
  Orders tab) and `marble.sell` at 132 × 43.
