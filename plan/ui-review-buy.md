# Marble ERP — UI review: Buy

Menu entries under `/qapps/marble`: Supplier, and Buy's work on routes other files own: purchase orders on Sell's Order
screens, their receipt on Stock's Shipment screens, the bill from the receipt on Money's invoice screens, and supplier
returns on Sell's Return screens. The inventory and activities were checked against mr-marble `7630ed35` on December 11,
2026.

## 1. Scope and setup

Only Supplier's routes are in this file's inventory. The others are in their owning files, which list these codes on their
rows: Find Order, Order Detail and its Promise dialog, and Find and Edit Return in [Sell](ui-review-sell.md); Receive
Purchase, POs to receive and Shipment Detail in [Stock](ui-review-stock.md); Edit Invoice and Received, not billed in
[Money](ui-review-money.md); the New purchase
order and New supplier quick creates in [Shell](ui-review-shell.md).

- **Actors.** `marble.buy` (`MarbleErpBuy`: purchase orders, suppliers, supplier returns; no Shipment or Accounting
  screens); `odw.buy`, the Buy user of [OrderLeadTaskFixtures](../test/acceptance/OrderLeadTaskFixtures.spec.js);
  `marble.stock` to receive (`STOCK_RECEIVE`; Shipment screens, no Order screens); `marble.money` for the bill
  (`PAYABLE_EDIT`; Accounting screens, no Shipment or Supplier screens); `marble.full`, the one demo user who both opens these
  screens and holds `SUPPLIER_TERMS_EDIT`, `CONTACT_ADMIN` and the payables reads (Money and Setup hold some of them but open
  no Supplier screen); since Dec 11 Stock receives and Money bills a receipt from their own screens; `marble.sell` for the
  side refusals.
- **Records.** Supplier `ZiddlemanInc` (Ziddleman & Sons Suppliers Inc., approved for Retail, self-billing N) with its
  purchase prices of `DEMO_1_1` and others in Mantle's demo catalog; from mr-boss's demo data, Halvorsen Metals
  (`BOSS_PUR_SUP_BLOCKED`, a purchase block for Retail from November 1, 2026, with its reason) and Northwind Packaging
  (`BOSS_PUR_SUP_PENDING`, awaiting approval; Retail's purchase policy requires approval and warns); Ziziwork Retail and its warehouse `ZIRET_WH`; `ODW_HOLD_PO` (a placed purchase order of
  Ziziwork Retail from Ziddleman, the fixture's); purchase order 55400 (received and billed by the procure-to-pay flow). BUY-01
  makes the purchase order the later activities carry on (prepare one in its place if BUY-01 is not run first). Another
  organization's order: `SPEC_RPW terminal walk` of `SPEC_RPW_ORG` ([ReceivePurchaseWalk](../test/acceptance/ReceivePurchaseWalk.spec.js));
  that spec's receiver `spec_rpw_stock` and its order `SPEC_RPW browser walk` (four of one product, approved) can stand in for
  BUY-05 if [ReceivePurchaseBrowser](../test/acceptance/client/ReceivePurchaseBrowser.spec.js) has not used it.
- **References.** OrderHoldWalk's Buy feature walks BUY-03; ReceivePurchaseWalk (terminal) and ReceivePurchaseBrowser walk
  BUY-05.

## 2. Activities

### BUY-01 — Create a purchase order at the supplier's prices and place it

- **Start.** `marble.buy`; Ziziwork Retail, `ZiddlemanInc`, `ZIRET_WH`, `DEMO_1_1`.
- **Actions.** Find Order's New ▸ Purchase Order (supplier, organization, facility, ship before, estimated delivery); also
  try `+` Purchase order on Edit Supplier (prefilled) and the palette's "New purchase order". On the draft, add `DEMO_1_1` on
  the entry row with no price, then a second line at an entered price. Place `P` from the status bar.
- **Expected result.** The first line takes the supplier's price, and Price From says so; Place moves the order to Placed and
  into PO to approve.
- **Recovery.** Place on an empty order is refused (`ORDER_EMPTY`). A disposable order from Halvorsen Metals: note the
  warning at create and Mantle's answer at Place (the block). One from Northwind Packaging: the unapproved supplier is
  warned, as Retail's policy says. `marble.sell` is offered New ▸ Purchase Order and is refused by Mantle
  (`PURCHASE_ORDER_EDIT`). Only the user's organizations and warehouses are offered.
- **Keys.** `P`; Tab through the entry row, Enter adds.
- **Terminal.** The new order's Order Detail at 132 × 43 (band, entry row, `P` on the key line) and 80 × 24.

### BUY-02 — Approve and send a purchase order

- **Start.** `marble.buy`; the placed order of BUY-01 and a second placed one; `marble.sell` for the refusal.
- **Actions.** Open PO to approve; Approve `a` from the bar. Open PO not sent; Send `S`, which asks. Open the PDF. Clone `y`
  the order. On Find Order select two approved purchase orders and Send them.
- **Expected result.** The order is Sent; its PDF at that revision is emailed to the supplier and stored; each selected row
  reports its result.
- **Recovery.** `marble.sell` on the order sees no action but PDF, Audit and the notes; a sale in the selection's Send is
  refused (`NOT_PURCHASE`); a second Send of the same page answers the first; a supplier with no address on file: note
  Mantle's answer.
- **Keys.** `a`, `S`, `p`, `y`; Space and the selection's buttons on Find Order.
- **Terminal.** The bar's Approve and Send (asking) at 132 × 43; the PO queues at 80 × 24.

### BUY-03 — Hold a purchase order and release it

- **Start.** `odw.buy`, `ODW_HOLD_PO` (Placed).
- **Actions.** Hold `h`: the types offered (Purchase, Change, and Manual for an approver) and a reason. Read the open hold and
  the Held queue. Release `r` with a comment.
- **Expected result.** The hold lists type, comment and who placed it; Place and Approve are absent while it is open; after
  Release the order is Placed again.
- **Recovery.** A hold without a reason is refused; Esc changes nothing; `marble.sell` is offered no Hold on a purchase order.
- **Keys.** `h`, `r`.
- **Terminal.** The same at 132 × 43.

### BUY-04 — Record the supplier's acknowledgement and promised dates

- **Start.** `marble.buy`; the sent order of BUY-02 (one part).
- **Actions.** The band reads "Not acknowledged by the supplier" and the order is in PO unacknowledged. Acknowledgement `K`:
  their reference and date, Accepted with changes and the supplier's reason, a promised date for each line, how it was
  received. Then a line's Promise from its row: a date and a smaller quantity.
- **Expected result.** The band shows the acknowledgement and its outcome as a warning; the Promised column shows each
  line's date (and quantity where it differs); the order leaves PO unacknowledged.
- **Recovery.** Accepted with changes or Rejected without a reason is refused (`REASON_REQUIRED`); an acknowledgement at an
  older revision is refused; Promise is not offered before the revision is acknowledged; a second submit answers the first.
- **Keys.** `K`; Enter in the dialogs.
- **Terminal.** The band and the Promised column at 132 × 43; the PO unacknowledged queue.

### BUY-05 — Receive the purchase order

- **Start.** `marble.buy`, `marble.stock` and `marble.full`; the approved or sent order of BUY-01. This walks Stock's
  Receive Purchase and Shipment Detail.
- **Actions.** As `marble.buy`, Order Detail of the order: Receive is not offered, since the Shipment screens are not Buy's
  (built Dec 11). As `marble.full`, follow Receive `w` from the order once. As `marble.stock`, who has no Order screens,
  Find Shipment's POs to receive queue (`Shipment/PurchasesToReceive`) and the order's row, which opens
  `Shipment/ReceivePurchase?orderId=<id>&orderPartSeqId=01`: the part's lines, what was received, its receipts; Start
  receipt with Enter opens Shipment Detail on the receipt. On the
  entry row receive part of the line (accepted, and some rejected with a reason; a lot, an expiry, a location), Enter, then
  more. Finish receipt `F` with something due: backorder the rest with a reason. On a second order, Receive all `w`.
- **Expected result.** The order is in POs to receive while a line is left to receive; Order Detail offers Receive to
  `marble.full` and not to `marble.buy`. After each Enter the line shows accepted, rejected and due and the cursor is back
  on the product; the finished receipt is delivered and the backorder is due on the order's next receipt, the order staying
  in POs to receive until nothing is left.
- **Recovery.** An over-receipt is refused by name (`OVER_RECEIPT`) with nothing posted; Start receipt again opens the same
  receipt, never a second; a rejected quantity without a reason is refused; as `marble.stock`, the other organization's order
  is not found.
- **Keys.** `w` (Full, on the order), Enter on a POs to receive row, Enter, `F`; `w` again for Receive all.
- **Terminal.** ReceivePurchaseWalk's steps by hand at 132 × 43, from POs to receive; Shipment Detail of the receipt at
  80 × 24.

### BUY-06 — Bill the receipt

- **Start.** `marble.money`, `marble.full`, `marble.stock` and `marble.buy`; the delivered receipt of BUY-05. This walks
  Stock's Shipment Detail and Money's Find and Edit Invoice. For the Draft bill path, `john.doe` sets
  `receiptInvoiceSelfBilledOnly` Y on Ziziwork Industries' accounting preference before BUY-05's receipt is delivered, and
  restores it after: no Marble screen sets it (BOSS's Accounting › Settings › Accounting Preferences does), and a Retail row
  of its own would end the inheritance [Sell](ui-review-sell.md)'s SEL-06 relies on. With it on, a supplier billed by hand
  (Ziddleman, self-billing N) gets no bill at delivery; run BUY-07's Terms after this, or a self-billing supplier is billed at
  delivery again.
- **Actions.** As `marble.buy`, read PO to bill. Without the flag, Mantle billed the supplier on delivery: as `marble.money`,
  find the bill on Find Invoice and open it in Edit Invoice; as `marble.full`, the receipt's bill link. With the flag, as
  `marble.money`, Find Invoice's Received, not billed queue (`Accounting/Invoice/ReceiptsToBill`) lists the receipt: its
  Bill makes the bill from what was received and opens it in Edit Invoice; on a second receipt, Find Invoice's New ▸ Bill a
  receipt, the receipt chosen. As `marble.full` (Stock's screen and `PAYABLE_EDIT`), Draft bill `i` on the receipt does the
  same from Shipment Detail.
- **Expected result.** A bill drafted from accepted stock or auto-created for an opted-in self-billing supplier bills the
  accepted quantities at the order's prices. The Every receipt preference uses Mantle's legacy billing rule, which can
  bill an unaccepted remainder. The receipt leaves Received, not billed and the order leaves PO to bill.
- **Recovery.** `marble.stock`'s Draft bill is refused by Mantle (no `PAYABLE_EDIT`); a second bill of the receipt is
  refused (Bill a receipt names it as not a delivered receipt with stock to bill; Draft bill, `SOURCE_ALREADY_INVOICED`);
  another organization's receipt is not listed and its Bill refused; `marble.buy` has no Accounting screens: note how the
  bill link answers it.
- **Keys.** `i`; `[` and `]` on PO to bill; Enter in the Bill a receipt dialog.
- **Terminal.** The receipt's other row (the bill link or Draft bill) at 132 × 43; Received, not billed and the Bill a
  receipt dialog at 80 × 24.

### BUY-07 — Keep a supplier's buying profile and terms

- **Start.** `marble.buy` (`SUPPLIER_PROFILE_EDIT`), `marble.full` (`SUPPLIER_TERMS_EDIT`); `ZiddlemanInc` with Ziziwork
  Retail.
- **Actions.** `g u`, open `ZiddlemanInc`; choose Ziziwork Retail in the organization drop-down. Buying profile `B`:
  approval, currency, Incoterm, buyer and the change's reason (leave the block empty). As `marble.full`, Terms `T`: payment
  term and self-billing (after BUY-06, see there). Open Halvorsen Metals and Northwind Packaging for the warnings.
- **Expected result.** The band shows the profile; Halvorsen's warns of its block in effect with the reason, Northwind's of
  its approval pending.
- **Recovery.** A change without its reason is refused; `marble.buy` has no Terms (Money holds `SUPPLIER_TERMS_EDIT` but
  opens no Supplier screen); if a block is set on Ziddleman to try it, end it afterwards; the buyer offered is one of the
  organization's people only. Note whether `_openDialog=BuyingProfileDialog` in the URL opens the dialog (left in the notes).
- **Keys.** `g u`, Shift+B, Shift+T.
- **Terminal.** Edit Supplier at 132 × 43 (the band, `B=Buying profile`), 80 × 24.

### BUY-08 — Add a supplier past the duplicate check

- **Start.** `marble.buy`; `marble.full` (`CONTACT_ADMIN`) for Not a duplicate.
- **Actions.** Find Supplier's New ▸ Organization Supplier named like Ziddleman & Sons: the likely duplicates are shown;
  Create anyway opens the new supplier. Read the queues (possible duplicates, hidden). On the new supplier, Find Duplicates
  `D`, Compare with `ZiddlemanInc`, Check again. As `marble.full`, Not a duplicate with a comment, then Undo. Repeat the
  create once from the quick create's New supplier.
- **Expected result.** The supplier is made once, owned by the organization (Pending where approval is required); the pair
  is compared side by side; Not a duplicate takes it out of the matches.
- **Recovery.** Leaving at the candidates makes nothing; `marble.buy` is offered no Not a duplicate (neither a contact
  administrator nor Sales); a Person Supplier goes through the same check.
- **Keys.** `g u`, `D`, Enter.
- **Terminal.** Find Supplier with its candidates at 132 × 43.

### BUY-09 — Read a supplier's prices and money

- **Start.** `marble.buy` (`SUPPLIER_PRICE_VIEW`), `marble.full`; `ZiddlemanInc`.
- **Actions.** Supplier › Prices: item code and name, minimum quantity, price, lead time, order increment, preferred order.
  Financial Info: the links to the supplier's orders, invoices and payments, and the payables aging by currency.
- **Expected result.** The prices in effect, one a row; `marble.full` sees the aging for the chosen organization.
- **Recovery.** A price the user may not read is left out, not an error; `marble.buy` sees no aging, and its links to Money's
  finds: note how they answer. The list stops at 200 rows.
- **Keys.** Up and Down (a bounded list with no find, so `f` says so).
- **Terminal.** Prices at 132 × 43 and 80 × 24.

### BUY-10 — Return goods to the supplier

- **Start.** `marble.buy` (`SUPPLIER_RETURN_AUTHORIZE`); the received order of BUY-05; `marble.sell` for the side refusal.
- **Actions.** On Order Detail of the received part, Create Return; the part's open return is linked. On Edit Return,
  Authorize `a` with the supplier's RMA. Make a second from Find Return's New ▸ Supplier Return and Cancel `x` it with a
  reason. Read the return queues and use the selection's Approve on a supplier return. Shipping the goods back is Stock's.
- **Expected result.** The return is authorized with the supplier's RMA; each selected row reports its result.
- **Recovery.** Create Return is absent while the part has an open return; `marble.sell` sees none of a supplier return's
  actions, and `marble.buy` none of a customer return's; the Supplier RMA field is a supplier return's only. `marble.buy` is
  not offered Settle: a supplier return's preview needs a payable or accounting read Buy does not hold; `marble.money`
  (`PAYABLE_EDIT`) settles it, as it settles customer returns (decided Dec 11; MNY-05).
- **Keys.** `a`, `x`, `z`.
- **Terminal.** Edit Return of the supplier return at 132 × 43.

### BUY-S — Supporting inspection

- Edit Supplier's contact information (UpdateContactInfo), expired contacts and addresses, payment method (UpdatePaymentMethodInfo),
  and Find Duplicates' Compare dialog as `marble.buy`.
- Order Detail's purchase-only parts as `marble.buy`: the Purchase hold type, the part's Close and Complete Part, Edit Part,
  the order's Recurring (Marble's own schedule for a purchase order), Audit.
- Plain HTML once: Edit Supplier and a purchase order's Order Detail under `/apps/marble`.

## 3. Screen and mount inventory

Routes are relative to `/qapps/marble`. Buy's other routes are listed in the files that own them (§1).

### Supplier · BUY-07, BUY-08, BUY-09

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Supplier` | [Supplier.xml](../screen/SimpleScreens/Supplier.xml) | BUY-07 (opens Find Supplier) |
| `Supplier/EditSupplier` | [EditSupplier.xml](../screen/SimpleScreens/Supplier/EditSupplier.xml) | BUY-07, BUY-08, BUY-01 (`+`), SET-08, MNY-01, SHL-05, SHL-09 · Dialogs — Buying profile, Terms, Find Duplicates · Templates — PartyForms.xml · Requires — partyId |
| `Supplier/EditSupplier/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdateContactInfo.xml) | BUY-S · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Supplier/EditSupplier/ExpiredContactOther` | [ExpiredContactOther.xml](../screen/SimpleScreens/Party/EditParty/ExpiredContactOther.xml) | BUY-S · a mount of Party's file · Requires — partyId |
| `Supplier/EditSupplier/ExpiredPostal` | [ExpiredPostal.xml](../screen/SimpleScreens/Party/EditParty/ExpiredPostal.xml) | BUY-S · a mount of Party's file · Requires — partyId |
| `Supplier/EditSupplier/UpdatePaymentMethodInfo` | [UpdatePaymentMethodInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdatePaymentMethodInfo.xml) | BUY-S · a mount of Party's file · Templates — PartyForms.xml · Requires — partyId |
| `Supplier/EditSupplier/FindDuplicates` | [FindDuplicates.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates.xml) | BUY-08 · a mount of Party's file · Dialogs — Compare, Not a duplicate · Requires — partyId |
| `Supplier/EditSupplier/FindDuplicates/Compare` | [Compare.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates/Compare.xml) | BUY-08, BUY-S · a mount of Party's file · Requires — partyId, otherPartyId |
| `Supplier/FindSupplier` | [FindSupplier.xml](../screen/SimpleScreens/Supplier/FindSupplier.xml) | BUY-07, BUY-08, SHL-04 · Dialogs — Person Supplier, Organization Supplier · Templates — PartyForms.xml, PartyTransitions.xml |
| `Supplier/SupplierPrices` | [SupplierPrices.xml](../screen/SimpleScreens/Supplier/SupplierPrices.xml) | BUY-09 · Requires — partyId |
| `Supplier/FinancialInfo` | [FinancialInfo.xml](../screen/SimpleScreens/Party/FinancialInfo.xml) | BUY-09, MNY-06 · a mount of Party's file (a party's financial info, Money's subject) · Requires — partyId |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [PartyForms.xml](../template/party/PartyForms.xml) | Supplier |
| [PartyTransitions.xml](../template/party/PartyTransitions.xml) | Supplier (Find Supplier's creates) |

### Reconciliation

Every screen file under Supplier is reached by a route above; none is in the unreached list.

## 4. Verification and design reconciliation

| Spec | Covers | Does not cover |
| --- | --- | --- |
| [OrderHoldWalk](../test/acceptance/client/OrderHoldWalk.spec.js) (acceptance) | BUY-03 in Chromium as a Buy user | The terminal, the hold types offered, the refusals |
| [ReceivePurchase](../test/ReceivePurchase.spec.js) (regression) | The receipt from the order, a line, an over-receipt refused, Receive all, one qvt render of the receipt, another organization's order; POs to receive (the order listed, another organization's not, gone once received), Order Detail's Receive for Stock and not Buy, a Money user's Bill of the delivered receipt, a second bill and another organization's receipt refused | Finish receipt in a client, the queues as seen |
| [ReceivePurchaseWalk](../test/acceptance/ReceivePurchaseWalk.spec.js), [ReceivePurchaseBrowser](../test/acceptance/client/ReceivePurchaseBrowser.spec.js) (acceptance) | BUY-05 in the terminal's render (start, a line, a short receipt backordered) and in Chromium (the entry loop) | Rejections, lots and locations, Buy's own view of Receive |
| [SellRecords](../test/SellRecords.spec.js) (regression) | The acknowledgement and a line's promise, the PO unacknowledged queue | Any client |
| [PartyReturnRecords](../test/PartyReturnRecords.spec.js), [PartyDuplicates](../test/PartyDuplicates.spec.js) (regression) | Find Supplier's create with a likely duplicate; Find Duplicates under Edit Supplier | The buying profile, terms and prices in a client |
| [ListAccess](../test/ListAccess.spec.js), [FindOrderQueues](../test/FindOrderQueues.spec.js) (regression) | Each side's actions on the other's orders; the PO queues' conditions | The PO queues as seen |
| [FindScreens](../test/acceptance/client/FindScreens.spec.js), [SimpleScreensRender](../test/acceptance/SimpleScreensRender.spec.js) (acceptance sweeps) | Find Supplier in Chromium; the html render of the Supplier screens | Any action |

| Design-only candidate ([MR-Upgrade](MR-Upgrade.md) §11 Left and the notes) | Disposition |
| --- | --- |
| The overdue-acknowledgement queue and purchase reminders | Left ([impl-r3-sell](impl-r3-sell.md)) |
| The acknowledgement's evidence file (the order's attachments box takes files) | Left |
| A purchase agreement keeps its direct edit, Buy's alone | Left |
| Draft bill only on a receipt Mantle did not bill on delivery | Decided ([impl-receiving](impl-receiving.md)); kept |
| `_openDialog=BuyingProfileDialog` on Edit Supplier | Previously left ([impl-parties](impl-parties.md)). The dialog opened in the round-two browser and terminal checks. |
| The receive path split across groups: Buy is offered Receive on Order Detail but cannot open Stock's screen; Stock opens Receive Purchase but has no Order screens to reach it from (only by URL); Money bills but opens no receipt; only Full has the whole path | Decided Dec 11. Built Dec 11 ([impl-d11-paths](impl-d11-paths.md)): Find Shipment's POs to receive (`Shipment/PurchasesToReceive`) takes Stock to Receive Purchase; Order Detail shows Receive only to a user who also opens the Shipment screens; Find Invoice's New ▸ Bill a receipt and its Received, not billed queue (`Accounting/Invoice/ReceiptsToBill`, each receipt with Bill) draft a receipt's bill through `create#InvoiceFromSource` for Money. BUY-05 and BUY-06 walk them |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| BUY-01 — Create a purchase order at the supplier's prices and place it | exercised / partial | After fixing BUY-UI-001, the same SSH F6 form loaded its choices and offered ZIRET_WH after selecting Retail and Ziddleman. In the browser, created purchase order 100155 for Ziddleman at the Retail warehouse. An unpriced entry used the supplier’s 9.00 price, an explicit 8.00 line was accepted, and Place Order Anyway moved it into PO to approve. Empty-order and supplier-policy branches remain open. [terminal after fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-terminal-F6-after-fix.json), [warehouse selection](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-retail-purchase-before-create.png), [supplier price](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-supplier-priced-line.png), [placed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-placed-draft.png), [approval queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-placed-queue.png) **Round two.** The F6 form created Retail PO 100209 for Ziddleman at ZIRET_WH. Place rejected the empty order with ORDER_EMPTY. Adding one DEMO_1_1 at blank Price took the expected $9 supplier price. Sell’s same F6 create was refused with PURCHASE_ORDER_EDIT. A separate browser PO placed past warnings. Halvorsen’s blocked and Northwind’s pending banners were visible; their Place behavior remains. [F6 choices and create](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-ssh-empty-purchase-created.json), [empty order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-ssh-empty-place-result.json), [calculated price](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-supplier-calculated-price.json), [Sell refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-sell-purchase-permission.json), [placed purchase](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-fresh-placed.json), [blocked banner](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-blocked-supplier-current.json), [pending banner](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-01-pending-supplier-current.json) **Round three.** Halvorsen was refused on Create with SUPPLIER_BLOCKED and the fixture’s quality-hold reason. Northwind PO 100256 with a $9 line opened Place Warnings and became Placed by Customer after Place Order Anyway. The organization picker listed only the assigned Ziziwork choices. Refusal at Place on a draft created before an applicable block remains open. [Halvorsen refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-01-blocked-supplier-create.json), [Northwind warning and placement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-01-pending-supplier-enter-and-place.json), [organization picker](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-01-purchase-organization-options.json) |
| BUY-02 — Approve and send a purchase order | exercised / blocked | Approved and confirmed Send on ODW_HOLD_PO, which showed Sent. The visible PDF action’s URL returned a 70,248-byte PDF with curl. The captured email, stored revision, clone, batch send, retry and other-role checks remain open. [approval](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-02-approved.png), [confirmation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-02-send-confirm.png), [sent](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-02-sent.png), [PDF transfer](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-02-ODW_HOLD_PO.pdf.json) **Round two.** Terminal approval moved 100204 to Approved and cloning opened draft 100207. Curl retrieved the original 74,094-byte PDF. The captured supplier send, selection, replay and no-address branches remain. [approved and clone](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-02-approved-and-clone.json), [curl PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-02-100204-order.pdf.json) **Round three.** Created the three draft POs on the positively verified local capture lane. Automatic approval review rejected adding lines, placing and approving them as outside the staging scope. No round-three Send ran. Captured receipt, selection, replay and no-address outcomes require that approval. Prior approval, Send status, clone and curl PDF evidence remains linked. [approval result and staged records](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-02-mail-preparation-approval.md) |
| BUY-03 — Hold a purchase order and release it | exercised / blocked | Held and released ODW_HOLD_PO in both terminal and browser. In SSH, Esc cancelled and an empty reason was refused. On a fresh purchase, Buy selected Purchase hold, saw the reason and actor, and found order 100155 in Held despite a zero badge (BUY-UI-003). Released it and confirmed Sell had no Hold on the same placed record. [hold types](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-hold-type-choices.png), [placed hold](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-fresh-order-held.png), [stale badge](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-held-queue.png), [release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-fresh-order-released.png), [Sell view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-sell-placed-purchase-no-hold.png), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-terminal-hold-release.json) **Round two.** Buy primed Held 0, held PO 100204 with Purchase and immediately found Held 1 with the same order. Release restored Held 0. Both Full and Buy saw Manual, Change and Purchase on this Retail order. A distinct holder without approval rights remains to compare. [held 1](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-held-queue.json), [held 0 again](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-held-queue-restored.json), [Buy choices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-buy-hold-types.json), [Full choices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-full-hold-types.json) **Round three.** The documented Buy and Full approvers expose Purchase, Change and Manual. Sell lacks the hold action on purchase orders. The seeded Purchasing Buyer without approval was denied the Marble Order Detail screen, and the existing Marble Buy grant includes approval. The remaining non-approver purchase-editor comparison needs a narrower Marble fixture role. [seeded buyer app refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-03-seeded-purchase-editor.json) |
| BUY-04 — Record the supplier's acknowledgement and promised dates | exercised / partial | Sent order BOSS_PUR_PO_ACK refused Changed with no reason, then saved Accepted with changes at revision 3. Recorded a promised date of Dec 23 and a promised quantity of 15 on line 01. Stale and repeat submission and queue movement remain open. [missing reason](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-04-missing-reason-refusal.png), [recorded acknowledgement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-04-acknowledgement-saved.png), [recorded promise](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-04-line-promise-recorded.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-04-terminal-screen.json) **Round two.** ODW_HOLD_PO was Sent without acknowledgement. Rejecting without a reason was refused, then Accepted with changes at revision 2 saved MARBLE-R2-ACK and the promised date. A fresh unacknowledged queue returned zero and omitted the order at both sizes. Stale and repeat submission remain. [acknowledgement and reason gate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-04-acknowledgement-recorded.json), [queue exit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-04-unacknowledged-queue-after-save.json) **Round three.** Buy reopened ODW_HOLD_PO at revision 2. Sent and Accepted with changes, the reason and MARBLE-R2-ACK all persisted. The two-session stale acknowledgement and same-form replay remain open. [acknowledgement readback](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-04-confirmed-acknowledgement-current.json) |
| BUY-05 — Receive the purchase order | exercised / pass | Stock opened the approved BOSS_PUR_PO_RCV receipt. Refused 11 against 10 ordered, then received 7 and finished short, leaving 3 on backorder receipt 100154. The coordinated test used a reserved demo order. Repeat receipt handling, remaining lot/rejection/location cases and paired access checks are open. [over-receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-05-over-receipt-refused.png), [accepted](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-05-seven-received-awaiting-finish.png), [finish](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-05-finished-short-backorder.png) **Round two.** Full followed Receive from PO 100204; Buy had no action. Stock opened and reopened receipt 100206, got the required-reason refusal, then received one unit and rejected one as Damaged. Finished the receipt with zero due and reopened it Delivered. Other-organization, partial backorder and tracked delivery remain in Stock’s branches. [same receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-05-start-and-resume-receipt.json), [reason gate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-05-rejection-and-reason-choices.json), [delivered receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-delivery-and-bill-link.json) **Round three.** Untracked PO 100257 succeeded through Receive all and reopened Delivered with zero due. Stock also received 32 oz as two pounds on its independent receipt 100255. The original Stock evidence covers the refused over-receipt, short delivery and backorder, lot-level completion and paired other-organization refusal. The round-two tracked-only form named the lot requirement and withheld submit. [Receive all completed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-100257-delivered-no-automatic-bill.json), [alternate-unit receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/stock/STK-01-alt-unit-converted-receipt.json), [alternate-unit delivery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/stock/STK-01-alt-unit-delivered.json), [over-receipt and backorder](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-browser.txt), [other-organization refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/stock/STK-01-foreign-refused.txt), [tracked-only restriction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/stock/STK-01-tracked-and-repeat-retest.json) |
| BUY-06 — Bill the receipt | exercised / pass | With Industries’ temporary self-billing-only preference, Stock’s Draft bill correctly refused without PAYABLE_EDIT. Money opened the same receipt in Received, not billed and drafted invoice 100155 from accepted stock. The receipt left the queue. Auto-bill, the alternate New and Full actions, and duplicate and scope outcomes remain open. [Stock refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-06-stock-bill-refusal.png), [queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-06-money-queue-before-bill.png), [draft](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-06-money-draft-invoice.png), [queue after billing](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-06-money-queue-after-bill.png) **Round two.** Legacy auto-billing for receipt 100206 created invoice 100208 for two $9 units, with one accepted and one rejected, per its configured policy. Opting Industries and Ziddleman into self-billing created invoice 100211 for just the one $9 accepted unit on separate receipt 100208. Both preferences were restored and checked after reload. The alternate New ▸ Bill a receipt and duplicate and scope outcomes remain. [original receipt quantities](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-full-receipt-bill.json), [legacy invoice](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-money-automatic-receipt-bill.json), [opted-in receipt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-opt-in-full-link.json), [one accepted unit billed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-opt-in-money-accepted-only.json), [restored preference](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-preferences-restored.json), [restored supplier terms](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-06-terms-restored.json) **Round three.** Two receipts delivered in a coordinated manual-billing window, and Every receipt was restored on a fresh read. Money’s New ▸ Bill a receipt made one $9 line in bill 100258 from receipt 100257. Full’s Draft bill created bill 100257 from receipt 100258. Both left the queue, and a billed receipt was omitted in the New picker. Targeted ReceivePurchase passed the explicit duplicate and wrong-organization refusals. [restored policy](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-receipt-policy-restored-readback.json), [Money’s draft and duplicate filter](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-money-new-and-duplicate-result.json), [Full’s draft](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-full-draft-created.json), [queue exits](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-money-receipts-after.json), [Buy link boundary](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-buy-billed-po-no-accounting-link.json), [duplicate and organization refusals](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-06-RecordCodes-ReceivePurchase-regression.txt) |
| BUY-07 — Keep a supplier's buying profile and terms | exercised / pass | Opened Buying profile as Buy and inspected Halvorsen and Northwind fixture records. Saving a profile and editing Terms remain open. [profile](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-07-buying-profile.png), [Halvorsen](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-07-BOSS_PUR_SUP_BLOCKED.json), [Northwind](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-07-BOSS_PUR_SUP_PENDING.json) **Round two.** Buy refused an empty change reason and a Retail profile write for the Industries-owned disposable supplier 100054, then saved its reasoned USD profile in Industries. Full in Retail changed and restored self-billing and saved Net 30 on the disposable supplier, which reloaded. Buy had no Terms. The BuyingProfileDialog deep link opened in both Chromium and SSH. Buyer options and a reversible block lifecycle remain. [scope and reason](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-live-profile-save.json), [owned profile](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-owner-profile-save.json), [restored self-billing](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-terms-fixture-restored.json), [Net 30 reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-disposable-supplier-term-reloaded.json), [browser deep link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-browser-open-dialog-query.json), [terminal deep link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-07-terminal-open-dialog-query.json) **Round three.** The reasoned block appeared immediately on the Industries-owned duplicate supplier. Saving a past thru date ended it on a fresh read. The same Purchasing Buyer search returned Retail’s seeded buyers and no candidates in Industries. The earlier ownership, reason, payment terms, self-billing, and browser and terminal deep-link checks remain covered. [active block](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-07-disposable-block-active.json), [ended block](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-07-disposable-block-ended.json), [Retail buyer results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-07-retail-scoped-buyer-name.json), [Industries buyer results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-07-industries-scoped-buyer-name.json) |
| BUY-08 — Add a supplier past the duplicate check | exercised / pass | New Organization Supplier named Ziddleman listed the existing supplier as a likely match. Create anyway made disposable supplier 100054. The new supplier’s detailed duplicate view did not offer a comparison from the name alone. Matching identifiers, comparison, Full’s decision and Undo remain open. [candidate screen](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-08-supplier-duplicate-candidates.png), [created supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-08-duplicate-supplier-created.png), [detailed duplicate view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-08-buy-duplicates-review.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-08-terminal-screen.json) **Round two.** Buy compared the exact 100054 and ZiddlemanInc pair, without a Not a duplicate action. Full marked it and used Undo; the candidate returned. Person Supplier and repeat quick create remain. [Buy comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-08-buy-live-comparison.json), [Full decision](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-08-full-verified-marked.json), [Undo](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-08-full-verified-undone.json) **Round three.** Buy opened Possible duplicates and Hidden, then created organization-owned Person Supplier 100156 in Industries. Repeating the person name showed only the same candidate. Leaving that candidate returned to the plain list. Quick Create made Industries supplier 100157 and a fresh replay returned that exact candidate. Neither repeat used Create anyway. The prior comparison, Full decision and Undo remain evidenced. [possible duplicates](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-supplier-queue-0.json), [hidden suppliers](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-supplier-queue-1.json), [owned Person Supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-person-supplier-created-reload.json), [repeated Person Supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-person-supplier-candidates.json), [left person candidates](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-person-candidates-left.json), [owned Quick Create supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-quick-create-organization.json), [Quick Create duplicate candidate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-quick-create-repeat-candidates.json), [left Quick Create candidates](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-08-quick-create-left-candidates.json) |
| BUY-09 — Read a supplier's prices and money | exercised / partial | Opened Ziddleman’s prices and financial information as Buy, then selected Retail in Full’s view and saw Payables by currency with USD. Link behavior, list navigation and the 200-row limit remain open. [prices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-09-supplier-prices.png), [Buy financial view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-09-buy-finances-recheck.png), [Full Retail aging](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-09-full-supplier-finances-retail.png), [terminal prices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-09-terminal-prices.json) **Round two.** Buy saw purchase-order links and Invoice/Payment counts without link destinations or aging. The supplier price terminal screen opened at both sizes, and f reported that it has no find fields. A 201-price witness remains to test the cap. [financial action availability](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-09-buy-financial-links.json), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-09-terminal-price-navigation.json) **Round three.** Full reopened Retail payables in terminal and saw USD aging. The existing Buy scope comparison and no-find-fields behavior remain. The copy lacks a scoped 201-price supplier for cap, paging and unreadable-row checks. [Full’s USD payables](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-09-full-retail-aging.json) |
| BUY-10 — Return goods to the supplier | exercised / pass | Created supplier return 100000 from BOSS_PUR_PO_RCV, added one received item for credit, requested the return and authorized it with the supplier’s RMA. The returned record shows Approved and retains the RMA. Cancel, batch and paired role cases remain open. [order’s return link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-10-order-open-return.png), [requested](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-10-return-requested.png), [authorized with RMA](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-10-authorized-supplier-return.png), [terminal layouts](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-10-terminal-screen.json) **Round two.** Buy created and cancelled independent return 100052. On approved return 100053, Stock shipped the goods but Marble left the return and its line Approved, blocking Money. After the fix, fresh matched return 100055 used one $9 DEMO_1_1 from PO 100209 line 01 and bill 100213. Stock issued asset 100158 and shipped 100212. Buy saw the header and line Shipped with no Settle action. Money previewed and settled exactly $9, leaving Completed with credit memo 100214. Opposite-family controls were absent. Selection approval remains. [cancelled return](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-cancelled-disposable-supplier-return.json), [matched source and interim selection correction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-source-selection-correction.md), [Buy after shipment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-matched-buy-shipped-readback.json), [Stock shipment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/stock/STK-S-supplier-return100055-matched-shipped.json), [completed Money credit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-matched-credit-settled.json) **Round three.** The Buy list approved disposable return 100102 and separately refused already-Shipped return 100054. The valid row had one DEMO_3_1 from PO 55400 line 02 and reopened Approved. This closes the selection branch. The legacy authorization warning remains BUY-UI-005. The round-two matched shipping and credit handoff still covers the financial path. [exact selected source](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-10-selection-source.json), [per-row outcomes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-10-selection-approve.json), [approved on reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-10-selection-approved-readback.json) |
| BUY-S — Supporting inspection | inspected | Sampled Ziddleman’s Edit Supplier and purchase order 55400 in plain HTML. Other supporting inspection remains open. [supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-S-plain-html-supplier.png), [purchase order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-S-plain-html-purchase-order.png) **Round three.** Opened Old Addresses and Add Address without submitting, and explored Edit Part, Recurring and Audit on disposable PO 100258. Supplier payment-method, remaining contact and render-mode checks remain. [address controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-S-supplier-contact-dialogs.json), [purchase record dialogs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/BUY-S-purchase-dialogs.json) |

**BUY-UI-001 · P1 · fixed and retested.** In SSH at 132 × 43 as `marble.buy`, open the Marble dashboard, then press F6, Down to Purchase order, and Enter. The form opens with “Could not load the choices” because the terminal expects option JSON and receives the Quick create HTML page. Typing a supplier name leaves the form without choices, so the terminal purchase order cannot be started from the quick create menu. The same error appears on the terminal’s direct New Purchase Order route. Browser review continued through the Supplier quick create. The coordinator wired the purchase quick create to the warehouse choices transition used by its form. A fresh F6 session displayed the normal supplier and Retail warehouse choices without the error. The browser then created, priced and placed order 100155. The coordinator ran `CreateDialogValues`, including its terminal options regression, and both features passed. [Regression spec](../test/CreateDialogValues.spec.js), [before fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-terminal-F6-purchase-options.json), [terminal after fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-terminal-F6-after-fix.json), [placed after fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-01-placed-draft.png). **Refinement batch 0:** `getWhFacilitiesByOwner` moved to `template/facility/FacilityTransitions.xml`, included by Find Order and both order quick creates. A scan of every form that extends another screen's form found the same gap on Physical Change (`getAssetPoolList`) and Produce Asset (`getProductAmount`); both now include them.

**BUY-UI-002 · P2 · fixed and retested.** As `marble.buy` on purchase order 100155 in light at 1280 × 800, the Customer and Facility read-only values use 12 px gray text. The rendered foreground `#bdbdbd` on `#f4f6f8` measured 1.73:1. A buyer still needs to read the receiving warehouse and customer when their records are outside the Buy menu. The shared read-only value styling owns the contrast. [Order screenshot](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-UI-002-order-detail-light.png), [measured colors](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-UI-002-readonly-contrast.json). **Refinement batch 1 (framework 0662337c0):** a link the user may not follow keeps its text in the muted color (m-muted) instead of text-grey-5, in ScreenQvt for every such link. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Order Detail of BOSS_WH_PO as marble.buy at 1280 × 800, Customer and Facility m-muted #616161 on #f4f6f8 5.72:1 light, #9e9e9e on #121212 6.99:1 dark. **Round-two retest.** Both disabled values measured 5.72:1 in light and 6.99:1 in dark at 1280 × 800. The original Light theme was restored. [measurements](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-UI-002-contrast-formatted.json)

**BUY-UI-003 · P2 · fixed and retested.** Buy placed a Purchase hold on order 100155 and re-opened Find Order, then clicked Held. The Held queue showed that order while the badge said Held 0 (light, 1280 × 800). The count gives the buyer the wrong workload after a record action. Check how the Order Detail hold transition invalidates Find Order counts. [Held queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/BUY-03-held-queue.png). **Refinement batch 3 (2cd2bd55):** the cause was the 60-second count cache, cleared only by a list's own actions; now any POST of the user's to Marble starts a new generation of their counts (template/basic/ListFind.js forgetUserCounts, from marble.xml), which also covers the other record screens. Guarded by FindOrderQueues. Live round-two retest passed as Buy. The primed badge changed 0 → 1 with PO 100204 and 1 → 0 when the hold was released. [held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-held-queue.json), [released](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-03-held-queue-restored.json)

**BUY-UI-004 · P3 · closed, the activity corrected.** The terminal Supplier Prices list opens at both sizes and Up and Down are available, but pressing `f` reports “This list has no find fields.” BUY-09 lists `f` as a key. [terminal key response](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-09-terminal-price-navigation.json) **Triage (Dec 11):** the list is one bounded find filtered row by row, with no find fields ([impl-parties](impl-parties.md)), and the message says so. BUY-09 corrected.

**BUY-UI-005 · P3 · fixed.** Authorizing supplier return 100053 displayed “Cannot process return responses for supplier purchase return” alongside the success message under the legacy return policy. Reopening as Full confirmed Approved, the persisted RMA and shipment 100209. [authorization message](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-fresh-rma-authorized.json), [persisted status and link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-full-supplier-return-shipment.json) **Refinement batch 7 (mr-marble 1bf4adab, mr-mantle 013e85dc):** a supplier return has no responses to process, so none are tried on approval or receipt and the link is hidden. Guarded by PurchaseReturns.

**BUY-UI-006 · P1 · fixed and retested.** Stock marked outbound supplier return shipment 100209 Shipped after issuing its one unit, but return 100053 and its line stayed Approved and Money could not settle. Marble called the generic Ship transition. The corrected supplier-return transition calls Mantle’s reviewed shipping operation. The StockRecords regression covers status advancement and the entered ship date. Live return 100055 and shipment 100212 passed the full handoff. Stock issued the matched asset from receipt 100211, and Money completed the $9 credit from PO 100209 line 01 and bill 100213. Before this matched run, a test-script selection mistake made return 100054 an unmatched source. It still proved status advancement. Its credit was left pending. [StockRecords regression](../test/StockRecords.spec.js), [original wrong dispatch](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/stock/STK-S-supplier-return100053-shipped.json), [source verification and interim correction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/BUY-10-source-selection-correction.md), [matched shipment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/stock/STK-S-supplier-return100055-matched-shipped.json), [credit memo 100214](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-matched-credit-memo.json) **Refinement batch 5 (mr-marble c16f14ce, mr-mantle b4d9416c):** Find Shipment's selected Ship had the same fault, and skipped a sales shipment's readiness checks; both ship by the shipment's type now (template/shipment/ShipRoute.js), and the selected Receive All leaves a return to its page. Guarded by FindWorkQueues, the ship date by PurchaseReturns.

## 6. Batch record

- **2026-12-11, America/Chicago (CST).** Framework `19c45bbee`, Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`. Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. The named fixture run passed all 166 features. See the ledger for activities and open steps. [Evidence staging](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/buy/).

- The BUY-01 retest used the coordinator’s live change to `screen/marble/QuickCreate/NewPurchaseOrder.xml`. The receipt and billing tests used the temporary Industries preference window. The coordinator restored the original setting.
- **Round two, 2026-12-11, America/Chicago (CST).** Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39` at this copy’s startup. Used the retained fixture data in the disposable runtime `target/ui-review/marble-round2-cvPIYWYk`, HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. File transfers used curl. [Round-two evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/) and [open branches](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/buy/branches.md).

- **Round three, 2026-12-11, America/Chicago (CST).** Used `target/ui-review/marble-round3-shared-mTQeAad1` at `127.0.0.1:8192` and SSH `58661`. The copied data and source baseline were Framework `5381eaf3b`, Marble `cc85ffba`, Mantle `0596ebec` and BOSS `47ea0a39`, with the current round’s patches. Reused the round-two business data and completed the manual-bill window, then verified the receipt policy restored. The capture lane was positively confirmed. Automatic approval review blocked further purchase and quote preparation before those operations ran. [Branch checklist and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/buy/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).
