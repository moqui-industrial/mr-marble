# Marble ERP — UI review: Money

Menu entry Accounting under `/qapps/marble` (invoices and bills, payments, the ledger, GL accounts, periods, budgets,
financial accounts, Org Settings, reports, bank lines and bank files), and a party's financial info, mounted under
Accounting for Money since Dec 11. The inventory was checked against mr-marble `7630ed35` on
December 11, 2026. The method, instance and templates are the [guide](ui-review-guide.md)'s.

## 1. Scope and setup

A party's Financial Info screen (`Party/FinancialInfo.xml`) is mounted in [Sell](ui-review-sell.md)'s
(`Customer/FinancialInfo`), [Buy](ui-review-buy.md)'s (`Supplier/FinancialInfo`) and [Setup](ui-review-setup.md)'s
(`Party/FinancialInfo`) inventories, and since Dec 11 under Accounting (`Accounting/PartyFinancialInfo`, this file's),
where Money's own party links (Statements' customer, Partner Ledger's party) lead; MNY-06 reads it as `marble.money`. A bank's lines and files are also
under Setup's Party › Payment Method (one template each); Money's path is Accounting › Payments. The bill a purchase
receipt raises is shared with Buy and [Stock](ui-review-stock.md) (STK-01); Money takes it from the Bills incoming queue
(MNY-01), and drafts the bill of a receipt Mantle did not bill on delivery from Find Invoice (BUY-06). The quick-create New bill is the [Shell](ui-review-shell.md)'s (`QuickCreate`). The order screens' copies of
three Accounting reports are Sell's mounts.

- **Actor.** `marble.money` (MarbleErpMoney): ACCOUNTING_VIEW, ACCOUNTING_GL_POST, ACCOUNTING_ADMIN, RECEIVABLE_VIEW and
  _EDIT, PAYABLE_VIEW, _EDIT and _IMPORT, PAYMENT_VIEW, _EDIT, PAYMENT_RUN_APPROVE, PAYMENT_HOLD_RELEASE,
  INVOICE_APPROVE, INVOICE_HOLD, INVOICE_HOLD_RELEASE, INVOICE_MATCH, BANK_RECONCILE, BUDGET_EDIT, BUDGET_APPROVE,
  BUDGET_OVERRIDE, FISCAL_CLOSE, CUSTOMER_CREDIT_VIEW, CREDIT_HOLD_RELEASE, RETURN_CREDIT_APPROVE, SUPPLIER_TERMS_EDIT,
  TAX_STATEMENT_EDIT, PRODUCT_COST_VIEW, PRODUCTION_COST_POST, SALES_REPORT_VIEW, COMMERCE_VIEW; the Accounting screens,
  and Sell's Return screens to settle returns (MNY-05).
  It holds no ACCOUNTING_POSTED_EDIT, FISCAL_REOPEN or GL_POST_CLOSED.
- **Holder for the paired refusals.** `marble.full`: ACCOUNTING_POSTED_EDIT (the posted-ledger tools, Re-post, Cancel
  with payments of a posted invoice) and FISCAL_REOPEN.
- **The walk organization.** `WALK_MNY_ORG` ("WALK_MNY finance organization", Mantle's accounting setup), made by
  [MoneyWalkData](../test/acceptance/MoneyWalkData.spec.js), with `walk.money.clerk` (enters bills, applies payments)
  and `walk.money.approver` (approves the clerk's bills), both MarbleErpMoney, password `moqui`. For each walk, B for
  the browser and T for the terminal: the customer and supplier `WALK_MNY_PARTY_B` ("Walk B Trading") or `_T`, the bill
  `WALK_MNY_BILL0_B` (60, supplier reference WALK-0-B), the finalized invoices `WALK_MNY_INV1_B` and `WALK_MNY_INV2_B`
  (100 each) and the delivered payment `WALK_MNY_PAY_B` (150). It is the second organization for every not-found branch:
  Ziziwork's records answer the walk users as not found, and the walk's records answer `marble.money` so.
- **Area refusal.** `marble.sell`, `marble.buy`, `marble.stock`, `marble.make`, `marble.work` and `marble.setup` are
  refused the Money screens; Setup is also refused Bank Files and reads a bank's lines under Party without changing
  them.
- **Ziziwork records.** Mantle's flows: invoices 55100 and 55400, payment 55400, financial account 55700 and transaction
  55700; Ziziwork Retail's fiscal periods; GL account 110000000; the bank account `ZIRET_BA` (Demo Bank, with its NACHA
  and Positive Pay settings, [20Organizations.xml](../../mr-mantle/data/30-demo/20Organizations.xml)); Joe Public
  (`CustJqp`) as a customer and Ziddleman (`ZiddlemanInc`) as a supplier; SimpleScreensRender's draft budget "Sweep
  variance" of Retail's fiscal year (one line, 412000000 for 500, made by `john.doe`; its id is sequenced). The demo has
  no checks, statement imports or bank files: the activities say what to prepare.
- **Fixtures and references.** [MoneyBillWalk](../test/acceptance/client/MoneyBillWalk.spec.js) and
  [MoneySettlementWalk](../test/acceptance/client/MoneySettlementWalk.spec.js) are the browser and terminal paths of
  MNY-01 and MNY-03. [MoneyRecords](../test/MoneyRecords.spec.js), [LedgerRecords](../test/LedgerRecords.spec.js),
  [LedgerTierC](../test/LedgerTierC.spec.js) and [PaymentMethodFiles](../test/PaymentMethodFiles.spec.js) name the
  transitions and refusal codes.

## 2. Activities

### MNY-01 — Enter a bill and have it approved

- **Start.** `walk.money.clerk` and `walk.money.approver`, `WALK_MNY_ORG`, `WALK_MNY_BILL0_B` (T in the terminal);
  `marble.money` and the bill Mantle raised for STK-01's receipt (Ziziwork Retail, from Ziddleman).
- **Actions.** As the clerk, Find Invoice's New ▸ New bill (or New bill on Edit Invoice of the starting bill): the
  supplier `WALK_MNY_PARTY_B`, a new supplier reference, the total and due date; Enter. As the approver, the Bills
  incoming queue, open the bill, Approve. As `marble.money`, the Bills incoming queue: the receipt's bill, its Shipments
  and Orders tabs, Approve; the Awaiting approval and Due queues. Once, the quick-create New bill (Shell's
  `QuickCreate`): as `marble.full` from Edit Supplier (`Supplier/EditSupplier`, Buy's), the supplier prefilled; as
  `marble.money`, which has no Supplier screens, from the palette's New bill, the supplier chosen.
- **Expected result.** The new bill opens in Edit Invoice as Incoming; the status bar offers the moves Mantle allows
  this user; Approve's confirmation states the total and the bill moves to Approved; the queues' counts follow; the
  receipt's bill links its shipment and order.
- **Recovery.** The same supplier reference again is refused at entry; the clerk may not approve the bill they entered,
  and the page says another finance approver must; a page changed since it was read is refused (STALE_REVISION). The
  receipt's Draft bill on Shipment Detail is `marble.full`'s (Money has no Shipment screens, Stock no PAYABLE_EDIT);
  Money drafts a receipt's bill from Find Invoice's Received, not billed and Bill a receipt instead (BUY-06). Note: with
  `receiptInvoiceSelfBilledOnly`, a supplier's bill entered (New bill, import#Bill) before any receipt bill is not linked
  to the receipt (`AssetReceipt.invoiceId`), so the receipt stays in Received, not billed and its Bill would make a second
  bill; Mantle's semantics, which Shipment Detail's Draft bill already has.
  `marble.money` does not find `WALK_MNY_BILL0_B`.
- **Keys.** `b` New bill, `iv` and the bill's id, `a` Approve, `g i`, `[` `]` from the queue.
- **Terminal.** MoneyBillWalk's path at 132 × 43 (agent-apps), the New bill dialog at 80 × 24.

### MNY-02 — Hold a bill and ask for its release

- **Start.** `walk.money.clerk` and `walk.money.approver`; `WALK_MNY_BILL0_B` (approved by the fixture) and the incoming
  bill the clerk entered in MNY-01 before its approval (or a second one entered the same way); a new customer invoice of
  the walk organization for the selection.
- **Actions.** As the clerk, Hold the incoming bill: a hold reason, a comment, a review date; hold `WALK_MNY_BILL0_B`
  too. Release is not offered to its holder: Ask for release with a note. As the approver, the Held queue, the bill's
  Holds box (who asked), Release with a comment. Find Invoice's selection: Hold two bills and the customer invoice, a
  reason and a comment.
- **Expected result.** The open hold shows in the danger box and the Held queue; the ask is recorded on the hold and the
  releasers notified; after the release the bill moves on as before; each selected row reports its result.
- **Recovery.** The holder's own release is refused; the held incoming bill is not approved until released (the
  approver's Approve absent or refused while the hold is open); the customer invoice in the selection is refused (only
  bills are held); a hold without a reason is refused.
- **Keys.** `h` Hold, `H` Ask for release, `r` Release, Space and the selection bar.
- **Terminal.** The hold, the ask and the release at 132 × 43.

### MNY-03 — Apply a payment across invoices

- **Start.** `walk.money.clerk`, `WALK_MNY_PAY_B` (150) and the open invoices `WALK_MNY_INV1_B` and `WALK_MNY_INV2_B`
  (100 each); the T set in the terminal. For the intercompany branch, `marble.money` and a payment to prepare from
  Ziziwork Sales (`ORG_ZIZI_SALES`, internal) to Ziziwork Retail, delivered, and an open invoice of Retail to Sales.
- **Actions.** On Edit Payment, Apply: the customer's open invoices with the payment shared out oldest first (100 and
  50); on the last line write off the second invoice's rest (invoice, kind, account, reason) and keep Book on today;
  Review; Apply. Then Find Payment's Unapplied queue.
- **Expected result.** The review shows in the same dialog: the allocations, the adjustment, each balance before and
  after, the booking day, the ledger lines for a ledger reader. Apply settles both invoices in one confirm; both show
  paid and the payment applied.
- **Recovery.** A Book on day before the invoices is refused; a review made stale by a change to an invoice (in another
  tab) is refused and asks for a fresh review; Apply sent twice answers the first; as `marble.money`, Apply on the
  prepared payment from Ziziwork Sales is refused (INTERCOMPANY_EXCLUDED).
- **Keys.** `py WALK_MNY_PAY_B`, `A` Apply, Enter on Review and Apply, `g p`.
- **Terminal.** MoneySettlementWalk's path at 132 × 43, the shared-out amounts applied as they are; 80 × 24 once.

### MNY-04 — Finalize, send, cancel and reinstate a customer invoice

- **Start.** `marble.money` and `marble.full`, Ziziwork Retail; a new receivable for Joe Public (`CustJqp`) made in the
  activity; invoice 55100 or 55400 for a read; a finalized invoice of Retail with a payment applied (Record payment on a
  second new receivable).
- **Actions.** Find Invoice's New ▸ New Receivable; Add line (item type, product or description, amount); Finalize;
  Send: recipients, subject, message, files; the Draft and Unpaid queues; Find Invoice's selection Finalize. Cancel a
  second invoice with a reason; Reinstate it with a reason; Resume a finalized one with a reason. On the invoice with a
  payment, Cancel (refused) and Cancel with payments. Print the invoice (PDF).
- **Expected result.** Finalize's confirmation states the total; Send keeps the PDF as sent and moves it to Sent, a sent
  one going again as a copy; Cancel, Reinstate and Resume move it with their reasons in its history.
- **Recovery.** A line without an item type is refused; a stale page is refused; a reason left empty is refused; Cancel
  with payments of a posted invoice is refused to `marble.money` (ACCOUNTING_POSTED_EDIT) and done by `marble.full`,
  which cancels or voids the payments after; `walk.money.clerk` does not find invoice 55400.
- **Keys.** `L` Add line, `F` Finalize, `S` Send, `x` Cancel, `U` Reinstate, `u` Resume, `X` Cancel with payments, `Y`
  Record payment, `p` PDF, `l` Past due email, `z` Audit log.
- **Terminal.** Finalize and Send at 132 × 43; Edit Invoice's band and lines at 80 × 24.

### MNY-05 — Credit an invoice and apply the credit; settle a customer return

- **Start.** `marble.money`, a finalized receivable of MNY-04 with an amount still open; for the return, SEL-12's customer
  return, authorized by `marble.sell` and received, with `returnSettlementRequired` Y as SEL-12 prepares it.
- **Actions.** Credit memo on it: part of its total, split over its lines; on the new credit, Apply to the original;
  Find Invoice's Credits queue; on another invoice, Adjust. Then Returns › Find Return's To settle queue, the return's
  Edit Return: Settle `A`, its preview (credit, refund and replacement, each line's remedy and amount), Settle as previewed.
  Money settles supplier returns too (decided Dec 11): on BUY-10's supplier return, Settle's supplier credit.
- **Expected result.** The credit is linked to its original and capped at what the earlier credits leave; Apply reduces
  the original's balance by the smaller of the two balances unless less is entered. The settled return's credit memo is in
  the Credits queue, its refund on the original payment, and the return leaves To settle.
- **Recovery.** A credit over the cap is refused; Credit memo is not offered on a draft; Credit memo sent twice answers
  the first. On Edit Return Money is offered Settle and none of the return's side's actions (Authorize, Cancel, Close
  remainder, RMA, Update, the lines' changes); Find Return offers it no New. Settle sent twice answers the first; after a
  change to the return the stale preview is refused (`RECEIPT_CHANGED`). The preview of a credit without receipt needs a
  reason and, where the organization allows no self approval, is refused (`SELF_APPROVAL_DENIED`).
- **Keys.** `R` Credit memo, `W` Apply to the original, `J` Adjust; `A` Settle.
- **Terminal.** The Credit memo dialog at 132 × 43; Edit Return's Settle dialog at 132 × 43.

### MNY-06 — Send invoices in a batch and customer statements; read a party's financial info

- **Start.** `marble.money` (Ziziwork), and `walk.money.clerk`
  (`WALK_MNY_PARTY_B`, no billing address); finalized customer invoices of Retail, one of a customer with no billing
  address.
- **Actions.** Find Invoice: select invoices and Send with a message of the run's own; select others and Print, then
  download the PDFs listed. Accounting › Invoices › Statements: the organization, one customer or every customer with an
  open balance, the currency, the as-of day, zero balances; Preview; a statement's PDF; Send, once with Send to. Find
  Invoice's Aging and Customer Statement PDF. As `marble.money`, follow a statement's customer and Partner Ledger's
  party (MNY-15) to the party's Financial Info (`Accounting/PartyFinancialInfo?partyId=CustJqp`; the same screen as Sell's
  `Customer/FinancialInfo`, Setup's `Party/FinancialInfo` and Buy's `Supplier/FinancialInfo`): its invoices, payments,
  aging by currency, Customer Statement PDF, Statement to send.
- **Expected result.** The batch reports each invoice's result and the message reaches each email; the preview lists one
  line a statement (unpaid, unapplied, balance due, invoices, its billing addresses); Send reports each statement and
  address; Financial Info opens under Accounting from both links, with the party's links to screens Money does not open
  (orders, shipments, requests) left out, and Statement to send opens Statements for the party.
- **Recovery.** An invoice with no billing address is refused in the batch while the others go; a statement with no
  billing recipient, or an invalid Send to, is named; a second Send answers the first; the walk clerk's statement for
  `WALK_MNY_PARTY_B` names its missing address; Financial Info of an internal organization says to use the Accounting
  screens, and of another organization's party shows nothing of it.
- **Keys.** Space and the selection bar, `S` Send (statements). (`p` Statement PDF is on Edit Customer and Edit Party,
  Sell's and Setup's, not here.)
- **Terminal.** Statements' preview and send at 132 × 43 (the PDF opens in the browser); Financial Info at 80 × 24.

### MNY-07 — Move payments through their states and deliver checks

- **Start.** `marble.money`, Ziziwork Retail, `ZIRET_BA`; outgoing check payments to Ziddleman from `ZIRET_BA`, made in
  the activity; payment 55400 for a read; an incoming payment for the refund branch.
- **Actions.** Find Payment's New ▸ New Outgoing Payment; on Edit Payment, Validate, Deliver (reference and reason),
  Confirm (the day it cleared); on a second, Cancel with a reason; on a third, Void. Find Payment's To validate,
  Unapplied and Refunds queues; the selection's Validate. Bulk Checks: select the checks, Set Delivered with a reason,
  Check PDF, the payment detail print. On the incoming payment, Refund.
- **Expected result.** Each move is offered by Mantle's capabilities and recorded with its reference and reason; Bulk
  Checks reports each check's result, its number the reference.
- **Recovery.** A payment made for an invoice, or already applied, is refused delivery (its settlement's); a check
  without the organization's bank account says to review the payment method; Void and Cancel with invoices ask first; a
  reconciled payment is refused cancel (PAYMENT_RECONCILED); the gateway dialogs show only on a gateway payment (none in
  the demo).
- **Keys.** `a` Validate, `S` Deliver, `K` Confirm, `x` Cancel, `V` Void, `X` Cancel with invoices, `R` Refund, `p`
  Check PDF, `A` Apply.
- **Terminal.** Edit Payment on a proposed and a delivered payment at 132 × 43; Bulk Checks at 80 × 24.

### MNY-08 — Enter, post and reverse journal entries

- **Start.** `marble.money`, Ziziwork Retail; transaction 55700 for a posted one.
- **Actions.** Find Transaction's New; on Edit Transaction, the header edited in place; Add line twice in the dialog
  that stays open (cost centre and facility kept); Post: the review (debits, credits, findings), then a reason. Reverse
  a posted entry with a date and a reason; Correct description with a reason. Find Transaction's Not posted queue:
  select two drafts, Review to post, then Post with a reason. Find Transaction Entry's queues. Find Journal: New
  Journal, a row's edit, Post after its review.
- **Expected result.** Each line saves at its stamp; the review shows in the Post dialog and the entry posts with it;
  the reversal is a new posted entry; each selected draft reports its findings, then its result.
- **Recovery.** An entry out of balance is a finding that stops the post; a line changed since the page was read is
  refused; Post and Reverse without a reason are refused; a posted entry in the selection is refused; an expired review
  says so; `walk.money.clerk` does not find transaction 55700.
- **Keys.** `tx 55700`, `g x`, `L` Add line, `P` Post, `R` Reverse, `E` Correct description, `z` Audit log, Space.
- **Terminal.** The keep-open Add line and Post's review at 132 × 43; Edit Transaction at 80 × 24.

### MNY-09 — Use the posted-ledger tools

- **Start.** `marble.money` and `marble.full`; transaction 55700 and a posted line; a draft entry of MNY-08.
- **Actions.** As `marble.money`, open the posted entry, a posted invoice and a payment. As `marble.full`: Un-post, Edit
  references, Move a posted line (Move Entry), Force post, Delete the draft; Re-post on Edit Invoice and Edit Payment.
- **Expected result.** The tools show only to the holder of ACCOUNTING_POSTED_EDIT; Un-post, Force post and Delete ask
  first; Move Entry moves the posted line as asked, with its audit record.
- **Recovery.** For `marble.money` none of the tools shows, and Mantle refuses the transitions when posted by hand.
- **Keys.** `u` Un-post, `z` Audit log.
- **Terminal.** The tools in F10 as `marble.full` at 132 × 43.

### MNY-10 — Keep GL accounts and their assignments

- **Start.** `marble.money`, Ziziwork Retail, GL account 110000000; an account of Retail's own made in the activity.
- **Actions.** Find GL Account by a code typed with the chart's separators; the GL Account Tree; New GL Account with a
  reason. Edit GL Account: its fields with a reason; Assign to organization with a from date and the dimensions its
  lines require; a row's Change. Org Settings › GL Accounts of Retail: Add (from date, dimensions), End with a reason,
  Add it again.
- **Expected result.** Each save is at the account's or the row's stamp; Add offers only the accounts Retail may assign;
  an ended assignment added again resumes with the dimensions it required.
- **Recovery.** An account of a shared chart is refused (ACCOUNT_SHARED); a stale row is refused; a reason left empty is
  refused; another organization's assignments are not listed.
- **Keys.** `gl 110000000`, `g l`, `I` Assign to organization.
- **Terminal.** Edit GL Account and the Add dialog at 132 × 43.

### MNY-11 — Generate, close and reopen periods

- **Start.** `marble.money` and `marble.full`, Ziziwork Retail's fiscal periods; a past year with no periods for Retail.
- **Actions.** Find Time Period's Open and Closed queues; Generate fiscal periods for the past year. Edit Time Period of
  an open month of the current year: Close, reading the checklist. A month of the generated year: Close with a reason;
  Close year on that year. As `marble.full`, Reopen the month with a reason. The Accounts tab: Recalc and the net income
  closing transactions. Create next period on a quarter.
- **Expected result.** The year with its quarters and months is made; the checklist names each check's status and what
  blocks; Close year closes each period month first, a result for each; the close history lists each close and reopen.
- **Recovery.** The current month's close is refused naming what blocks (CLOSE_BLOCKED, its dates or unposted entries);
  Close year stops at the first refusal and reports the periods closed before it; Reopen is refused to `marble.money`
  (FISCAL_REOPEN) and done by `marble.full`; Close and Reopen without a reason are refused.
- **Keys.** `pd` and a period's id, `G` Generate, `x` Close, `C` Close year, `u` Reopen.
- **Terminal.** The Close dialog's checklist at 80 × 24 and 132 × 43 (in the browser the `x` key was seen not to open
  Close, [impl-ledger](impl-ledger.md) Left: check it).

### MNY-12 — Plan, approve, revise and compare a budget

- **Start.** `marble.money`, "Sweep variance" (draft, made by `john.doe`); a new budget of Retail's fiscal year made in
  the activity.
- **Actions.** Find Budget's Draft and Approved queues; New Budget; Add line twice in the dialog that stays open; a
  row's edit; Accounts Entry's matrix of the draft. Approve "Sweep variance"; on it, Revise an account's total and its
  periods with a reason; the Variance tab (sub period, revision); Budget Report; Close with a reason. Cancel the new
  draft.
- **Expected result.** The lines show as of the last revision; Revise makes a revision (its count in the box); Variance
  shows budget, committed, actual, remaining and variance by account, over budget marked.
- **Recovery.** Approving the budget the user made is refused (SELF_APPROVAL_DENIED); a revision made since the page was
  read is refused; an approved budget's rows are not edited in place (Accounts Entry points to Revise); a reason left
  empty is refused.
- **Keys.** `bg` and the budget's id, `L` Add line, `a` Approve, `Q` Revise, `x` Close or Cancel.
- **Terminal.** Revise and Variance at 132 × 43; Edit Budget at 80 × 24.

### MNY-13 — Keep financial accounts

- **Start.** `marble.money`, financial account 55700.
- **Actions.** Find Financial Account's Active, Negative and Frozen queues; New Financial Account. Edit Financial
  Account: the band, a status on the status bar, a field changed. Transactions: Add Adjustment. Statement PDF and the
  full history.
- **Expected result.** The account and its adjustment save at its stamp; the balance and available update; the statement
  opens as PDF.
- **Recovery.** A stale page is refused; the organization stays as it was (Mantle's ORGANIZATION_FIXED);
  `walk.money.clerk` does not find 55700.
- **Keys.** `fn 55700`, `p` Statement PDF.
- **Terminal.** Edit Financial Account at 132 × 43.

### MNY-14 — Set the organization's accounting preferences and posting mappings

- **Start.** `marble.money`, Org Settings of Ziziwork Retail (`Accounting/OrgSettings?partyId=ORG_ZIZI_RETAIL`, from the
  Accounting home's organization summary); `walk.money.clerk`.
- **Actions.** Accounting Preferences: the posting guard, required dimensions, invoice approval, write-off tolerance,
  the payroll periods and tax classification, with a reason. Missing Mappings: Map an account type or item type (account
  and reason); open an error journal entry. The mapping tabs (Item Types, Invoice Types, Payment Types, Payment
  Instruments, Asset Types with their transaction types, Financial Account Types and Reasons, Type Defaults): a row's
  change with a reason, an Add, an Add From Missing.
- **Expected result.** Each save is Mantle's at the revision the page showed; a save that leaves a control out keeps it;
  a mapped row leaves Missing Mappings.
- **Recovery.** A bad tolerance is refused (TOLERANCE_INVALID); a stale page or mapping is refused (STALE_REVISION); an
  Add of a key already mapped says to change it in its row; a reason left empty is refused; the walk clerk is refused
  Retail's Org Settings, and an `organizationPartyId` other than the screen's party is refused.
- **Keys.** Enter in the dialogs; row actions in F10.
- **Terminal.** Preferences and Missing Mappings at 132 × 43; each tab once at 80 × 24.

### MNY-15 — Read the ledger reports

- **Start.** `marble.money`, Ziziwork Retail's periods and posted entries.
- **Actions.** Reports › Report List and its dialogs (Balance Sheet, Income Statement, Cash Flow, Retained Earnings,
  Financial Ratios, Account Ledger, Account Balance History, Posted Amount and Posted Balance Summary). Trial Balance
  over a fiscal month compared with the month before; Partner Ledger of customers and of suppliers, one party and all;
  the AR aging summary and invoice aging detail; the asset, order, sales and shipment reports sampled; the Balance Sheet
  and Income Statement as CSV.
- **Expected result.** The trial balance lists one line an account with debits, credits, the compared ending and the
  change; the partner ledger lists opening, each entry linked to its invoice, payment or journal entry, and closing; its
  party link opens the party's Financial Info under Accounting (MNY-06).
- **Recovery.** A comparison period outside Retail's chain is named and nothing runs; a refused report shows the refusal
  on the page; the partner ledger shows Mantle's notice past 5,000 lines.
- **Keys.** `g m`, Enter in the report dialogs.
- **Terminal.** Trial Balance and Partner Ledger at 132 × 43; the chart screens' terminal texts at 80 × 24.

### MNY-16 — Import a bank statement and reconcile its lines

- **Start.** `marble.money`, `ZIRET_BA`; a small CSV statement of the bank to prepare (three rows: one new, one
  repeating a line, one with a bad date); `marble.setup`; `walk.money.clerk`.
- **Actions.** Accounting › Payments › Bank Lines (from Find Payment's Checks & files menu or the Accounting home's bank
  account link): `ZIRET_BA`'s lines. Import statement: the CSV with its column mapping; the review; Commit. Reconcile a
  line from its candidates; mark one Not reconciled with a reason; Unreconcile it; New Payment from a line; Auto Match.
- **Expected result.** The review lists its counts and each row as new, duplicate or rejected with its error; Commit
  makes the new lines and reports the counts; the imports waiting for review are listed to return to; Reconcile offers
  same-amount candidates near the line's date.
- **Recovery.** Not reconciled without a reason is refused; Commit asks first; `marble.setup` reads the bank's lines
  under Party › Payment Method › Transactions (Setup's route, the same template) and is refused each change, and is
  refused this screen; the walk clerk does not find `ZIRET_BA`. The upload is the browser's: the terminal reviews and
  commits an import already uploaded.
- **Keys.** `A` Commit, row actions in F10.
- **Terminal.** The review and Commit at 132 × 43.

### MNY-17 — Generate bank files

- **Start.** `marble.money`, `ZIRET_BA`; delivered outgoing ACH payments and checks of Retail from `ZIRET_BA` to prepare
  (MNY-07 makes checks); `marble.setup`; `walk.money.clerk`; a user to prepare with the Accounting screens in Ziziwork
  Retail and PAYMENT_VIEW but no PAYMENT_RUN_APPROVE (a group of its own, as PaymentMethodFiles' reader is made), since
  every seeded Accounting user holds it.
- **Actions.** Accounting › Payments › Bank Files (from Find Payment's Checks & files menu, or Edit Payment's In File):
  `ZIRET_BA`; Generate NACHA File; Generate Pos. Pay File; a file's payments; Download; cancel a file.
- **Expected result.** Each file lists its payments and downloads its text; a cancelled file shows Cancelled.
- **Recovery.** `marble.setup` is refused Bank Files and the bank's Files under Party (Setup's route); the walk clerk
  does not find the bank; the prepared user without PAYMENT_RUN_APPROVE is refused the files.
- **Keys.** Enter in the dialogs.
- **Terminal.** Bank Files at 132 × 43 (the download is the browser's).

### MNY-18 — Transfer between the organization's accounts

- **Start.** `marble.money`, Ziziwork Retail with two bank or cash accounts of its own (the demo has `ZIRET_BA` alone, with
  no cash account: prepare a second account and both accounts' cash GL account), the internal transfer transit account
  of the posting defaults; a user to prepare with the Accounting screens and PAYMENT_VIEW but no PAYMENT_EDIT.
- **Actions.** Find Payment's New ▸ Transfer between accounts: the organization, From account, To account (the
  organization's accounts in its base currency), the amount, the date, a reference and a reason; Review transfer; in the
  review, Transfer. On the transfer's Edit Payment, look for Refund.
- **Expected result.** The review opens in its own dialog: the two masked accounts, the amount and day, the reference
  and reason and, for a ledger reader, the transit postings of both sides. Transfer makes the delivered Internal Transfer
  payment from the organization to itself and opens it in Edit Payment, saying what was transferred; Edit Payment offers
  no Refund or Gateway Refund on it (Mantle's create#RefundPayment refuses one, REFUND_UNAVAILABLE).
- **Recovery.** The same account twice (TRANSFER_METHODS_DISTINCT), an amount of zero, a missing reference or reason
  (PAYMENT_EVIDENCE_REQUIRED) and an account with no cash account (TRANSFER_CASH_MAPPING_REQUIRED) are refused at Review
  with nothing made; Transfer sent twice answers the first; a review reopened after it was confirmed or expired says so;
  the prepared user without PAYMENT_EDIT is answered the refusal when the accounts are looked up (PERMISSION_DENIED,
  "Payment edit authority is required for internal transfers"), and at Review.
- **Keys.** Enter in the two dialogs.
- **Terminal.** The entry and the review at 132 × 43 and 80 × 24.

### MNY-S — Supporting inspection

- Edit Invoice's Message history, Past due email, Add Content and Edit Content; the item details, orders and shipments
  tabs' dialogs (Add Detail, Add Asset Details, Add Facility Details, Apply Invoice to Order or Shipment, Apply Item).
- Edit Payment's Audit log, the content dialogs and, on a gateway payment, its gateway dialogs (none in the demo: not
  applicable unless one is prepared).
- The Accounting home and its organization summary; the print documents (invoice, check, payment detail, receivable
  statement, financial account statement) opened as PDF; the report screens' own render templates in each mode;
  `/apps/marble/Accounting/Invoice/FindInvoice` in plain HTML once.

## 3. Screen and mount inventory

### Accounting · MNY-01, MNY-02, MNY-03, MNY-04, MNY-05, MNY-06, MNY-07, MNY-08, MNY-09, MNY-10, MNY-11, MNY-12, MNY-13, MNY-14, MNY-15, MNY-16, MNY-17, MNY-18, MNY-S, BUY-06, SET-11, SHL-03, SHL-04, SHL-09

| Route | Screen source | Inspect within the activity |
| --- | --- | --- |
| `Accounting` | [Accounting.xml](../screen/SimpleScreens/Accounting.xml) | MNY-S, SHL-04 |
| `Accounting/Budget` | [Budget.xml](../screen/SimpleScreens/Accounting/Budget.xml) | MNY-12 |
| `Accounting/Budget/BudgetAccountsEntry` | [BudgetAccountsEntry.xml](../screen/SimpleScreens/Accounting/Budget/BudgetAccountsEntry.xml) | MNY-12 · Requires — budgetId |
| `Accounting/Budget/BudgetReport` | [BudgetReport.xml](../screen/SimpleScreens/Accounting/Budget/BudgetReport.xml) | MNY-12 · Requires — budgetId |
| `Accounting/Budget/BudgetVariance` | [BudgetVariance.xml](../screen/SimpleScreens/Accounting/Budget/BudgetVariance.xml) | MNY-12 · Requires — budgetId |
| `Accounting/Budget/EditBudget` | [EditBudget.xml](../screen/SimpleScreens/Accounting/Budget/EditBudget.xml) | MNY-12 · Dialogs — Cancel or Close, Add line, Revise · Requires — budgetId |
| `Accounting/Budget/FindBudget` | [FindBudget.xml](../screen/SimpleScreens/Accounting/Budget/FindBudget.xml) | MNY-12 · Dialogs — New Budget |
| `Accounting/FinancialAccount` | [FinancialAccount.xml](../screen/SimpleScreens/Accounting/FinancialAccount.xml) | MNY-13 |
| `Accounting/FinancialAccount/EditFinancialAccount` | [EditFinancialAccount.xml](../screen/SimpleScreens/Accounting/FinancialAccount/EditFinancialAccount.xml) | MNY-13 · Dialogs — Statement PDF · Requires — finAccountId |
| `Accounting/FinancialAccount/FinancialAccountStatement` | [FinancialAccountStatement.xml](../screen/SimpleScreens/Accounting/FinancialAccount/FinancialAccountStatement.xml) | MNY-13 · Render modes — html-print (print document) · Requires — finAccountId |
| `Accounting/FinancialAccount/FinancialAccountTrans` | [FinancialAccountTrans.xml](../screen/SimpleScreens/Accounting/FinancialAccount/FinancialAccountTrans.xml) | MNY-13 · Dialogs — Add Adjustment · Requires — finAccountId |
| `Accounting/FinancialAccount/FindFinancialAccount` | [FindFinancialAccount.xml](../screen/SimpleScreens/Accounting/FinancialAccount/FindFinancialAccount.xml) | MNY-13 · Dialogs — New Financial Account |
| `Accounting/FindJournal` | [FindJournal.xml](../screen/SimpleScreens/Accounting/FindJournal.xml) | MNY-08 · Dialogs — New Journal |
| `Accounting/GlAccount` | [GlAccount.xml](../screen/SimpleScreens/Accounting/GlAccount.xml) | MNY-10 |
| `Accounting/GlAccount/EditGlAccount` | [EditGlAccount.xml](../screen/SimpleScreens/Accounting/GlAccount/EditGlAccount.xml) | MNY-10 · Dialogs — Assign to organization, Change · Requires — glAccountId |
| `Accounting/GlAccount/FindGlAccount` | [FindGlAccount.xml](../screen/SimpleScreens/Accounting/GlAccount/FindGlAccount.xml) | MNY-10, SHL-04 · Dialogs — New GL Account |
| `Accounting/GlAccount/GlAccountTree` | [GlAccountTree.xml](../screen/SimpleScreens/Accounting/GlAccount/GlAccountTree.xml) | MNY-10 |
| `Accounting/Invoice` | [Invoice.xml](../screen/SimpleScreens/Accounting/Invoice.xml) | MNY-01 |
| `Accounting/Invoice/Aging` | [Aging.xml](../screen/SimpleScreens/Accounting/Invoice/Aging.xml) | MNY-06 |
| `Accounting/Invoice/EditInvoice` | [EditInvoice.xml](../screen/SimpleScreens/Accounting/Invoice/EditInvoice.xml) | MNY-01, MNY-02, MNY-03, MNY-04, MNY-05, MNY-09, BUY-06, SHL-09 · Dialogs — Cancel, Resume, Cancel with payments, Reinstate, Hold, Release, Ask for release, Send, Past due email, Message history, Credit memo, Apply to the original, Adjust, Record payment, Audit log, Add Content, Edit Content · Templates — BillEntry.xml, Settlement.xml · Requires — invoiceId |
| `Accounting/Invoice/EditInvoiceItemDetails` | [EditInvoiceItemDetails.xml](../screen/SimpleScreens/Accounting/Invoice/EditInvoiceItemDetails.xml) | MNY-S · Dialogs — Add Detail, Add Asset Details, Add Facility Details · Requires — invoiceId |
| `Accounting/Invoice/EditInvoiceItemOrders` | [EditInvoiceItemOrders.xml](../screen/SimpleScreens/Accounting/Invoice/EditInvoiceItemOrders.xml) | MNY-01, MNY-S · Dialogs — Apply Invoice to Order, Apply Item to Order · Requires — invoiceId |
| `Accounting/Invoice/EditInvoiceItemShipments` | [EditInvoiceItemShipments.xml](../screen/SimpleScreens/Accounting/Invoice/EditInvoiceItemShipments.xml) | MNY-01, MNY-S · Dialogs — Apply Invoice to Shipment, Apply Item to Shipment · Requires — invoiceId |
| `Accounting/Invoice/EditInvoiceItems` | [EditInvoiceItems.xml](../screen/SimpleScreens/Accounting/Invoice/EditInvoiceItems.xml) | MNY-04 · Dialogs — Add line · Requires — invoiceId |
| `Accounting/Invoice/FindInvoice` | [FindInvoice.xml](../screen/SimpleScreens/Accounting/Invoice/FindInvoice.xml) | MNY-01, MNY-02, MNY-04, MNY-05, MNY-06, BUY-06, SHL-03, SHL-04 · The Received, not billed queue opens its own list (`Accounting/Invoice/ReceiptsToBill`) · Dialogs — New bill, Bill a receipt, New Payable, New Receivable, Customer Credit Memo, Supplier Credit Memo, Project Client Invoice, Project Worker Invoice, Worker Invoice, Customer Statement PDF · Templates — BillEntry.xml |
| `Accounting/Invoice/PrintInvoice` | [PrintInvoice.xml](../screen/SimpleScreens/Accounting/Invoice/PrintInvoice.xml) | MNY-04 · Render modes — html-print (print document) · Requires — invoiceId |
| `Accounting/Invoice/ReceiptsToBill` | [ReceiptsToBill.xml](../screen/SimpleScreens/Accounting/Invoice/ReceiptsToBill.xml) | BUY-06, MNY-01 · Find Invoice's Received, not billed queue (saved find `MARBLE_BILL_RECEIPTS`); each receipt with Bill · Templates — PartyForms.xml |
| `Accounting/Invoice/ReceivableStatement` | [ReceivableStatement.xml](../screen/SimpleScreens/Accounting/Invoice/ReceivableStatement.xml) | MNY-06 · Render modes — html-print (print document) · Requires — toPartyId |
| `Accounting/Invoice/Statements` | [Statements.xml](../screen/SimpleScreens/Accounting/Invoice/Statements.xml) | MNY-06 · Dialogs — Send |
| `Accounting/OrgSettings` | [OrgSettings.xml](../screen/SimpleScreens/Accounting/OrgSettings.xml) | MNY-14 · Reached with a partyId of one of the user's organizations · Requires — partyId |
| `Accounting/OrgSettings/AcctgPreference` | [AcctgPreference.xml](../screen/SimpleScreens/Accounting/OrgSettings/AcctgPreference.xml) | MNY-14 · Requires — partyId |
| `Accounting/OrgSettings/AssetTypes` | [AssetTypes.xml](../screen/SimpleScreens/Accounting/OrgSettings/AssetTypes.xml) | MNY-14 · Dialogs — Add Asset Type Mapping, Edit · Requires — partyId |
| `Accounting/OrgSettings/FinAcctReasons` | [FinAcctReasons.xml](../screen/SimpleScreens/Accounting/OrgSettings/FinAcctReasons.xml) | MNY-14 · Requires — partyId |
| `Accounting/OrgSettings/FinAcctTypes` | [FinAcctTypes.xml](../screen/SimpleScreens/Accounting/OrgSettings/FinAcctTypes.xml) | MNY-14 · Requires — partyId |
| `Accounting/OrgSettings/GlAccounts` | [GlAccounts.xml](../screen/SimpleScreens/Accounting/OrgSettings/GlAccounts.xml) | MNY-10, MNY-14 · Dialogs — Add GL Account, End · Requires — partyId |
| `Accounting/OrgSettings/InvoiceTypes` | [InvoiceTypes.xml](../screen/SimpleScreens/Accounting/OrgSettings/InvoiceTypes.xml) | MNY-14 · Dialogs — Add Invoice Type Mapping, Add From Missing Invoice Types · Requires — partyId |
| `Accounting/OrgSettings/ItemTypes` | [ItemTypes.xml](../screen/SimpleScreens/Accounting/OrgSettings/ItemTypes.xml) | MNY-14 · Dialogs — Add Item Type Account, Add From Missing Item Types · Requires — partyId |
| `Accounting/OrgSettings/PaymentInstruments` | [PaymentInstruments.xml](../screen/SimpleScreens/Accounting/OrgSettings/PaymentInstruments.xml) | MNY-14 · Requires — partyId |
| `Accounting/OrgSettings/PaymentTypes` | [PaymentTypes.xml](../screen/SimpleScreens/Accounting/OrgSettings/PaymentTypes.xml) | MNY-14 · Dialogs — Add Payment Type Account, Add From Missing Payment Types · Requires — partyId |
| `Accounting/OrgSettings/PostingDefaults` | [PostingDefaults.xml](../screen/SimpleScreens/Accounting/OrgSettings/PostingDefaults.xml) | MNY-14 · Dialogs — Map · Requires — partyId |
| `Accounting/OrgSettings/TypeDefaults` | [TypeDefaults.xml](../screen/SimpleScreens/Accounting/OrgSettings/TypeDefaults.xml) | MNY-14 · Requires — partyId |
| `Accounting/PartyFinancialInfo` | [FinancialInfo.xml](../screen/SimpleScreens/Party/FinancialInfo.xml) | MNY-06, MNY-15 · Mount of `Party/FinancialInfo.xml` (also Sell's `Customer/FinancialInfo`, Buy's `Supplier/FinancialInfo` and [Setup](ui-review-setup.md)'s `Party/FinancialInfo`), where Statements' customer and Partner Ledger's party lead · Requires — partyId |
| `Accounting/Payment` | [Payment.xml](../screen/SimpleScreens/Accounting/Payment.xml) | MNY-07 |
| `Accounting/Payment/BankFiles` | [BankFiles.xml](../screen/SimpleScreens/Accounting/Payment/BankFiles.xml) | MNY-17, SET-11 · Templates — PaymentMethodFiles.xml |
| `Accounting/Payment/BankLines` | [BankLines.xml](../screen/SimpleScreens/Accounting/Payment/BankLines.xml) | MNY-16, SET-11 · Templates — BankLines.xml |
| `Accounting/Payment/BankLines/CreatePayment` | [CreatePayment.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentMethodTrans/CreatePayment.xml) | MNY-16 · Mount of `Party/PaymentMethod/PaymentMethodTrans/CreatePayment.xml` ([Setup](ui-review-setup.md)'s Party file) · Requires — partyId, paymentMethodId, fitId |
| `Accounting/Payment/BulkPaymentCheck` | [BulkPaymentCheck.xml](../screen/SimpleScreens/Accounting/Payment/BulkPaymentCheck.xml) | MNY-07 |
| `Accounting/Payment/EditPayment` | [EditPayment.xml](../screen/SimpleScreens/Accounting/Payment/EditPayment.xml) | MNY-03, MNY-07, MNY-09, MNY-17, SHL-09 · Dialogs — Deliver, Confirm, Cancel, Void, Cancel with invoices, Refund, Audit log, Gateway Authorize, Gateway Capture, Gateway Refund, Set Refund For Payment, Process Gateway Refund, Add Content, Edit Content · Templates — Settlement.xml · Requires — paymentId |
| `Accounting/Payment/FindPayment` | [FindPayment.xml](../screen/SimpleScreens/Accounting/Payment/FindPayment.xml) | MNY-03, MNY-07, MNY-16, MNY-17, MNY-18, SHL-04 · Dialogs — New Incoming Payment, New Outgoing Payment, Transfer between accounts, Review transfer |
| `Accounting/Payment/PaymentCheck` | [PaymentCheck.xml](../screen/SimpleScreens/Accounting/Payment/PaymentCheck.xml) | MNY-07 · Render modes — html-print (print document) · Requires — paymentIds |
| `Accounting/Payment/PaymentDetail` | [PaymentDetail.xml](../screen/SimpleScreens/Accounting/Payment/PaymentDetail.xml) | MNY-07 · Render modes — html-print (print document) · Requires — paymentIds |
| `Accounting/Reports` | [Reports.xml](../screen/SimpleScreens/Accounting/Reports.xml) | MNY-15 |
| `Accounting/Reports/AccountBalance` | [AccountBalance.xml](../screen/SimpleScreens/Accounting/Reports/AccountBalance.xml) | MNY-15 |
| `Accounting/Reports/AccountLedger` | [AccountLedger.xml](../screen/SimpleScreens/Accounting/Reports/AccountLedger.xml) | MNY-15 |
| `Accounting/Reports/ArAgingSummary` | [ArAgingSummary.xml](../screen/SimpleScreens/Accounting/Reports/ArAgingSummary.xml) | MNY-15 |
| `Accounting/Reports/AssetOnHand` | [AssetOnHand.xml](../screen/SimpleScreens/Accounting/Reports/AssetOnHand.xml) | MNY-15 |
| `Accounting/Reports/AssetOnHandSummary` | [AssetOnHandSummary.xml](../screen/SimpleScreens/Accounting/Reports/AssetOnHandSummary.xml) | MNY-15 · Dialogs — Field Descriptions, Show SQL |
| `Accounting/Reports/AssetReceiptTransaction` | [AssetReceiptTransaction.xml](../screen/SimpleScreens/Accounting/Reports/AssetReceiptTransaction.xml) | MNY-15 |
| `Accounting/Reports/AssetStatusByReceipt` | [AssetStatusByReceipt.xml](../screen/SimpleScreens/Accounting/Reports/AssetStatusByReceipt.xml) | MNY-15 · Dialogs — Field Descriptions, Show SQL |
| `Accounting/Reports/AssetValuation` | [AssetValuation.xml](../screen/SimpleScreens/Accounting/Reports/AssetValuation.xml) | MNY-15 |
| `Accounting/Reports/BalanceSheet` | [BalanceSheet.xml](../screen/SimpleScreens/Accounting/Reports/BalanceSheet.xml) | MNY-15 · Render modes — csv, html, qvt, tui, vuet · Requires — organizationPartyId, timePeriodIdList |
| `Accounting/Reports/CashFlowStatement` | [CashFlowStatement.xml](../screen/SimpleScreens/Accounting/Reports/CashFlowStatement.xml) | MNY-15 · Render modes — html, qvt, tui, vuet · Requires — organizationPartyId, timePeriodIdList |
| `Accounting/Reports/FinancialRatios` | [FinancialRatios.xml](../screen/SimpleScreens/Accounting/Reports/FinancialRatios.xml) | MNY-15 · Render modes — html, qvt, tui, vuet · Requires — organizationPartyId, timePeriodIdList |
| `Accounting/Reports/IncomeStatement` | [IncomeStatement.xml](../screen/SimpleScreens/Accounting/Reports/IncomeStatement.xml) | MNY-15 · Render modes — csv, html, qvt, tui, vuet · Requires — organizationPartyId, timePeriodIdList |
| `Accounting/Reports/InvoiceAgingDetail` | [InvoiceAgingDetail.xml](../screen/SimpleScreens/Accounting/Reports/InvoiceAgingDetail.xml) | MNY-15 |
| `Accounting/Reports/InvoiceItemSummary` | [InvoiceItemSummary.xml](../screen/SimpleScreens/Accounting/Reports/InvoiceItemSummary.xml) | MNY-15 |
| `Accounting/Reports/InvoiceReconciliation` | [InvoiceReconciliation.xml](../screen/SimpleScreens/Accounting/Reports/InvoiceReconciliation.xml) | MNY-15 · Dialogs — Show SQL |
| `Accounting/Reports/OrderIssuedInvoiced` | [OrderIssuedInvoiced.xml](../screen/SimpleScreens/Accounting/Reports/OrderIssuedInvoiced.xml) | MNY-15 |
| `Accounting/Reports/OrderItemSummary` | [OrderItemSummary.xml](../screen/SimpleScreens/Accounting/Reports/OrderItemSummary.xml) | MNY-15 |
| `Accounting/Reports/PartnerLedger` | [PartnerLedger.xml](../screen/SimpleScreens/Accounting/Reports/PartnerLedger.xml) | MNY-15 |
| `Accounting/Reports/PostedAmountSummary` | [PostedAmountSummary.xml](../screen/SimpleScreens/Accounting/Reports/PostedAmountSummary.xml) | MNY-15 · Requires — organizationPartyId |
| `Accounting/Reports/PostedBalanceSummary` | [PostedBalanceSummary.xml](../screen/SimpleScreens/Accounting/Reports/PostedBalanceSummary.xml) | MNY-15 · Requires — organizationPartyId |
| `Accounting/Reports/ReportList` | [ReportList.xml](../screen/SimpleScreens/Accounting/Reports/ReportList.xml) | MNY-15 · Dialogs — Balance Sheet, Income Statement, Cash Flow, Retained Earnings, Financial Ratios, Customer Statement PDF, Account Ledger, Account Balance History, Posted Amount Summary, Posted Balance Summary · Templates — LedgerCharts.xml |
| `Accounting/Reports/RetainedEarningsStatement` | [RetainedEarningsStatement.xml](../screen/SimpleScreens/Accounting/Reports/RetainedEarningsStatement.xml) | MNY-15 · Render modes — html, qvt, tui, vuet · Requires — organizationPartyId, timePeriodIdList |
| `Accounting/Reports/SalesAnalysis` | [SalesAnalysis.xml](../screen/SimpleScreens/Accounting/Reports/SalesAnalysis.xml) | MNY-15 · Dialogs — Show SQL |
| `Accounting/Reports/SalesInvoiceAnalysis` | [SalesInvoiceAnalysis.xml](../screen/SimpleScreens/Accounting/Reports/SalesInvoiceAnalysis.xml) | MNY-15 · Dialogs — Show SQL |
| `Accounting/Reports/SalesSummary` | [SalesSummary.xml](../screen/SimpleScreens/Accounting/Reports/SalesSummary.xml) | MNY-15 · Dialogs — Summary Options · Render modes — html, qvt, tui, vuet |
| `Accounting/Reports/ShipmentPackageSummary` | [ShipmentPackageSummary.xml](../screen/SimpleScreens/Accounting/Reports/ShipmentPackageSummary.xml) | MNY-15 · Dialogs — Show SQL |
| `Accounting/Reports/TrialBalance` | [TrialBalance.xml](../screen/SimpleScreens/Accounting/Reports/TrialBalance.xml) | MNY-15 |
| `Accounting/TimePeriod` | [TimePeriod.xml](../screen/SimpleScreens/Accounting/TimePeriod.xml) | MNY-11 |
| `Accounting/TimePeriod/EditTimePeriod` | [EditTimePeriod.xml](../screen/SimpleScreens/Accounting/TimePeriod/EditTimePeriod.xml) | MNY-11 · Dialogs — Close, Close year, Reopen, Create next period, Create previous period, Create first period within · Requires — timePeriodId |
| `Accounting/TimePeriod/EditTimePeriod/ClosePeriod` | [ClosePeriod.xml](../screen/SimpleScreens/Accounting/TimePeriod/EditTimePeriod/ClosePeriod.xml) | MNY-11 · The Close dialog's checklist, read when it opens · Requires — timePeriodId |
| `Accounting/TimePeriod/FindTimePeriod` | [FindTimePeriod.xml](../screen/SimpleScreens/Accounting/TimePeriod/FindTimePeriod.xml) | MNY-11 · Dialogs — Generate fiscal periods, Create First Period |
| `Accounting/TimePeriod/ViewPeriodGlAccounts` | [ViewPeriodGlAccounts.xml](../screen/SimpleScreens/Accounting/TimePeriod/ViewPeriodGlAccounts.xml) | MNY-11 · Dialogs — Net Income Closing Transactions · Requires — timePeriodId |
| `Accounting/Transaction` | [Transaction.xml](../screen/SimpleScreens/Accounting/Transaction.xml) | MNY-08 |
| `Accounting/Transaction/EditTransaction` | [EditTransaction.xml](../screen/SimpleScreens/Accounting/Transaction/EditTransaction.xml) | MNY-08, MNY-09 · Dialogs — Post, Reverse, Correct description, Edit references, Add line, Audit log, Move · Requires — acctgTransId |
| `Accounting/Transaction/EditTransaction/MoveEntry` | [MoveEntry.xml](../screen/SimpleScreens/Accounting/Transaction/EditTransaction/MoveEntry.xml) | MNY-09 · A posted-ledger tool (ACCOUNTING_POSTED_EDIT) · Requires — acctgTransId, acctgTransEntrySeqId |
| `Accounting/Transaction/FindTransaction` | [FindTransaction.xml](../screen/SimpleScreens/Accounting/Transaction/FindTransaction.xml) | MNY-08, SHL-04 · Dialogs — New Transaction |
| `Accounting/Transaction/FindTransactionEntry` | [FindTransactionEntry.xml](../screen/SimpleScreens/Accounting/Transaction/FindTransactionEntry.xml) | MNY-08 |
| `Accounting/dashboard` | [dashboard.xml](../screen/SimpleScreens/Accounting/dashboard.xml) | MNY-16, MNY-S |
| `Accounting/dashboard/OrgInternalSummary` | [OrgInternalSummary.xml](../screen/SimpleScreens/Accounting/dashboard/OrgInternalSummary.xml) | MNY-S |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
| --- | --- |
| [BillEntry.xml](../template/account/BillEntry.xml) | Accounting; also the Shell's QuickCreate |
| [Settlement.xml](../template/account/Settlement.xml) | Accounting |
| [BankLines.xml](../template/account/BankLines.xml) | Accounting; also Setup's Party (Payment Method › Transactions) |
| [PaymentMethodFiles.xml](../template/account/PaymentMethodFiles.xml) | Accounting; also Setup's Party (Payment Method › Files) |
| [AccountTransitions.xml](../template/account/AccountTransitions.xml) | Accounting; also Setup's Party |
| [LedgerCharts.xml](../template/account/LedgerCharts.xml) | Accounting |
| [PartyTransitions.xml](../template/party/PartyTransitions.xml) | Accounting; also Sell's Customer, Buy's Supplier, Setup's Party |
| [WorkTransitions.xml](../template/work/WorkTransitions.xml) | Accounting; also the Shell, Setup, Work and My Account |
| [BasicTransitions.xml](../../../base/webroot/template/screen/BasicTransitions.xml) | Accounting; also Sell's ProductStore |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml), [ProductTransitions.xml](../template/product/ProductTransitions.xml), [PartyForms.xml](../template/party/PartyForms.xml) | Accounting; also Stock and Make |

### Reconciliation

None: every Accounting route is reachable from `marble.xml`, and no `unreached.txt` entry is Money's.

## 4. Verification and design reconciliation

References, not coverage:

- [MoneyBillWalk](../test/acceptance/client/MoneyBillWalk.spec.js) (client acceptance, 1280 px and the terminal at 132 ×
  43): the clerk's New bill, the repeated reference refused, the clerk's approve refused, the approver's Approve with
  its total. Not covered: Receive, the queues, holds, a receipt's bill, 1920 px, dark theme.
- [MoneySettlementWalk](../test/acceptance/client/MoneySettlementWalk.spec.js): one payment across two invoices with a
  write-off (browser) and as shared out (terminal). Not covered: the refusals, the booking day, a stale review.
- [MoneyRecords](../test/MoneyRecords.spec.js): a stale status change, the settlement with a write-off, the payment
  lifecycle and Bulk Checks, a line by another organization's clerk, Edit Invoice rendered once in html, a bill's hold
  and its release asked, a linked credit, the invoice batch, Statements, the Transfer between accounts' review (Find Payment's review section and its confirmTransfer are not
  rendered in regression, for the confirmation's time; a terminal walk confirmed one, [impl-d11-paths](impl-d11-paths.md);
  the Financial Info mount under Accounting is checked in the terminal only). [ReceivePurchase](../test/ReceivePurchase.spec.js): a Money user's Bill of a
  delivered receipt, a second bill and another organization's receipt refused. [LedgerRecords](../test/LedgerRecords.spec.js):
  Edit Transaction's stale line and reviewed post, a stale budget revision, the Close checklist, stale preferences, a
  journal batch, GL assignments and Org Settings scope, the code search. [LedgerTierC](../test/LedgerTierC.spec.js):
  posting controls, Missing Mappings and a stale mapping, trial balance, partner ledger and variance, Find Transaction's
  review, GL Accounts' Add. [PaymentMethodFiles](../test/PaymentMethodFiles.spec.js): bank files and lines by
  organization and group, a CSV statement reviewed and committed. None checks keys, layout or the browser beyond its one
  render.
- mr-mantle's rules beneath: [AccountingPayables](../../mr-mantle/test/account/AccountingPayables.spec.js),
  [AccountingSettlement](../../mr-mantle/test/account/AccountingSettlement.spec.js),
  [MoneyGuards](../../mr-mantle/test/account/MoneyGuards.spec.js),
  [LedgerWriteGuards](../../mr-mantle/test/ledger/LedgerWriteGuards.spec.js),
  [AccountingBankReconciliation](../../mr-mantle/test/account/AccountingBankReconciliation.spec.js).

Design-only candidates:

| Candidate | Disposition |
| --- | --- |
| Money opens no party's Financial Info, where Statements' and Partner Ledger's party links lead (MNY-06) | Decided Dec 11. Built Dec 11 ([impl-d11-paths](impl-d11-paths.md)): `Accounting/PartyFinancialInfo` mounts `Party/FinancialInfo.xml` (its own checks kept: an internal organization refused, the party read through the user's organization filters), and Statements' customer and Partner Ledger's party links open it; MNY-06 and MNY-15 |
| A transfer between the organization's own bank accounts (§6.10 B, `PaymentServices.create#InternalTransfer`): no Marble screen calls it, and §11 does not list it as left | Decided Dec 11. Built Dec 11 ([impl-d11-paths](impl-d11-paths.md)): Find Payment's New ▸ Transfer between accounts (organization, from and to account, amount, date, reference, reason), reviewed by `preview#InternalTransfer` in a dialog of its own and confirmed by `create#InternalTransfer`, then Edit Payment of the transfer; MNY-18 |
| Mantle's payment lifecycle takes a trade payment's own moves only (an invoice's payment, a refund, a gateway payment are refused) | Left (§11); MNY-07 |
| The Statements screen does not list each statement's invoices (the PDF does) | Left ([impl-r3-ledger](impl-r3-ledger.md)); MNY-06 |
| Missing Mappings covers account types and invoice item types; the other mapping kinds have no tab | Left; MNY-14 |
| Edit GL Account lists the assignments of the parties the user may see, Org Settings admits Mantle's finance access: the two may differ | Left ([impl-r2-val-b](impl-r2-val-b.md)); MNY-10 |
| Edit Budget's lines sort by account id, not code | Left ([impl-ledger](impl-ledger.md)); MNY-12 |
| A receipt's Draft bill is offered to all and refused without PAYABLE_EDIT, so only `marble.full` drafts one | Confirmed (Dec 9) on Shipment Detail. Built Dec 11 ([impl-d11-paths](impl-d11-paths.md)): Money drafts the bill from Find Invoice (Bill a receipt, Received, not billed), Mantle keeping the PAYABLE_EDIT check; BUY-06 |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
| --- | --- | --- |
| MNY-01 — Enter a bill and have it approved | pending | |
| MNY-02 — Hold a bill and ask for its release | pending | |
| MNY-03 — Apply a payment across invoices | pending | |
| MNY-04 — Finalize, send, cancel and reinstate a customer invoice | pending | |
| MNY-05 — Credit an invoice and apply the credit; settle a customer return | pending | |
| MNY-06 — Send invoices in a batch and customer statements; read a party's financial info | pending | |
| MNY-07 — Move payments through their states and deliver checks | pending | |
| MNY-08 — Enter, post and reverse journal entries | pending | |
| MNY-09 — Use the posted-ledger tools | pending | |
| MNY-10 — Keep GL accounts and their assignments | pending | |
| MNY-11 — Generate, close and reopen periods | pending | |
| MNY-12 — Plan, approve, revise and compare a budget | pending | |
| MNY-13 — Keep financial accounts | pending | |
| MNY-14 — Set the organization's accounting preferences and posting mappings | pending | |
| MNY-15 — Read the ledger reports | pending | |
| MNY-16 — Import a bank statement and reconcile its lines | pending | |
| MNY-17 — Generate bank files | pending | |
| MNY-18 — Transfer between the organization's accounts | pending | |
| MNY-S — Supporting inspection | pending | |

No findings yet.

## 6. Batch record

No batch yet. Each batch records its date, the revisions (mr-marble, mr-mantle, mr-boss, framework), the runtime and
port, the users, the records prepared (checks, a statement file, ACH payments, the intercompany payment, the user
without PAYMENT_RUN_APPROVE), the activities run, the evidence directory, the findings opened and what is blocked or
left.
