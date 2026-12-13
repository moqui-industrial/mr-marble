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

- **Start.** `marble.money`, `ZIRET_BA`; authorized outgoing ACH payments and delivered checks of Retail from `ZIRET_BA` to prepare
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
| MNY-01 — Enter a bill and have it approved | exercised / passed | Clerk entered terminal bill 100153 ($80.00) and browser bill 100162 ($75.00). Both displayed the separate approver rule and refused repeating the reference. The approver confirmed the total and both reached Approved. Receipt handoff, queue, stale revision and quick-create checks remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-01-browser.txt), [terminal clerk](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-01-terminal-clerk.json), [terminal approver](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-01-terminal-approver.json) Round two. Money opened Incoming bill 100208 from the coordinated BUY-06 receipt. Orders and Shipments linked 100204 and 100206. The terminal opened Bills incoming, Awaiting approval and Due, and exposed New bill in the palette and quick-create form at both sizes. [Receipt handoff](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-01-receipt-incoming-tabs.json), [Bill queues](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-01-remaining-queues.json), [Money quick-create form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-01-quick-create.json). Round three. Received bill 100208 was approved for $18, and Money quick-create saved fixture bill 100260. A second simultaneous edit returned STALE_REVISION. The supplier’s browser Create → Bill opened with ZiddlemanInc already selected. The terminal generic palette opens without a supplier. [MNY-01-receipt-confirmed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-01-receipt-confirmed.json), [MNY-01-quick-create-act](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-01-quick-create-act.json), [MNY-01-stale-form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-01-stale-form.json), [MNY-01-full-contextual-supplier](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-01-full-contextual-supplier.json) |
| MNY-02 — Hold a bill and ask for its release | exercised / passed | Clerk held the approved walk bill after Comment was required, then asked for release. The separate approver opened the same bill and released it with a comment. Browser, incoming bill and mixed selection branches remain. [TUI-approved-before](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-approved-before.txt), [TUI-approved-held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-approved-held.txt), [TUI-approved-released](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-approved-released.txt), [TUI-approver-before](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-approver-before.txt), [TUI-blank-comment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-blank-comment.txt), [TUI-hold-dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-hold-dialog.txt), [TUI-reason-options](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-reason-options.txt), [TUI-release-dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-release-dialog.txt), [TUI-request-dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-request-dialog.txt), [TUI-requested-release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-02-TUI-requested-release.txt) Round two. The walk clerk entered and held synthetic incoming bill 100209, then requested release with a note. Before release Approve was unavailable to the separate approver. The approver released it and the bill remained Incoming. [Incoming bill held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-02-new-incoming-held.json), [Clerk’s release request](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-02-request-incoming-release.json), [Independent release](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-02-incoming-released.json). Round three. The dated terminal hold saved and an independent approver released it. The mixed selection held both synthetic Retail bills, refused receivable 100166 as not a bill, and both holds were released. Browser hold on walk bill 100209 persisted after reload, then the distinct approver released it. [MNY-02-review-date-hold](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-02-review-date-hold.json), [MNY-02-mixed-hold-results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-02-mixed-hold-results.json), [MNY-02-browser-hold-saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-02-browser-hold-saved.json), [MNY-02-browser-hold-released](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-02-browser-hold-released.json) |
| MNY-03 — Apply a payment across invoices | exercised / passed | Terminal applied two fixture allocations, leaving $50.00 on invoice 2. Browser review refused an earlier book date, then reviewed $100.00 and $50.00 allocations and a $50.00 write-off. Both B invoices reached Payment Received and the payment had $0.00 unapplied. Stale, replay, intercompany and Unapplied queue checks remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-03-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-03-terminal.json) Round two. A fresh $150 payment allocated $100 and $50 across two $100 invoices, with a $50 write-off on the second. Backdating returned APPLICATION_BEFORE_SOURCE at both terminal sizes. A second session made the preview stale. The refreshed review applied both invoices in full and left zero unapplied. Retail/Sales intercompany witness showed no Apply control. [Write-off and date guard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-03-writeoff-window.json), [Stale preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-03-stale-review.txt), [Persisted allocations](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-03-applied-records.json), [Intercompany witness](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-03-intercompany.json). The compact Unapplied queue read zero after settlement. Direct intercompany allocation was refused with a readable explanation. [Settled records and queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-03-applied-records.json). Round three. Manual browser allocation and exact replay retained one application, with settled Unapplied queue evidence. |
| MNY-04 — Finalize, send, cancel and reinstate a customer invoice | exercised / passed | Made and finalized receivable 100166 for $42.75 and verified its PDF. Separate 100168 required a cancellation reason and reinstated to Draft with both reasons recorded. Resume was absent after the finalized invoice posted. The automatic browser review blocked Send, and no email was sent. Sent/copy, paid cancellation, resume on a non-posted fixture and remaining recovery branches stay open. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-04-browser.txt), [PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-04-invoice-pdf.json) Round two. The terminal opened Draft and Unpaid. The fully settled credit 100206 showed no Cancel or Resume controls. [Invoice queue and paid-credit controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-04-draft-and-unpaid.json). Round three. On the verified capture-only instance, the reserved customer’s draft refused a missing postal address. After its new address took effect, the dated draft finalized for $7.96. Send and Send a copy both captured for its sole example.invalid address. Curl verified its original and current PDFs. The unrelated organization read was refused. Full cancelled separate $7.61 fixture invoice 100205 with its sole disposable payment. The invoice showed Cancelled and payment 100255 showed Void after three reversal postings. Resume still needs a usable finalized and unposted receivable. [MNY-04-mail-early-tax-guard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-mail-early-tax-guard.json), [MNY-04-mail-finalized-current-date](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-mail-finalized-current-date.json), [MNY-04-mail-captured-send](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-mail-captured-send.json), [MNY-04-captured-original-pdf-curl](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-captured-original-pdf-curl.json), [MNY-04-other-org-refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-other-org-refused.json), [MNY-04-full-cancel-with-fixture-payment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-04-full-cancel-with-fixture-payment.json) Round four. The copied invoice R4RESUME represented an imported receivable that was Finalized with zero postings and zero applied payments. Resume appeared at both terminal sizes. A blank reason was refused, and entering a reason returned it to In Process on reload. [Imported invoice Resume](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-04-resume-imported-invoice.json). |
| MNY-05 — Credit an invoice and apply the credit; settle a customer return | exercised / passed | After the workflow-side fix, Full finalized separate credit 100167 ($5.25), Money applied it and original invoice 100166's open balance fell to $37.50. The $43 over-cap credit was refused. The received SEL-12 return settled its own $7.00 credit memo 100163 and customer-credit payment 100209 after Stock delivered shipment 100158. MNY-UI-003 to MNY-UI-005. Replay and remaining receiptless and terminal branches stay open. [Credit and retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-credit-browser.txt), [Return](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-return-browser.txt), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-terminal.json) Round two. New received return 100051 completed in SSH. The $6.99 Customer credit payment 100256 settled memo 100206 in full. MNY-UI-003 and MNY-UI-004 passed. The submit emitted a confusing provisional message (MNY-UI-009). [Settlement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-confirm.json), [Return reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-reload.json), [Payment application](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-payment.json). On matched supplier return 100055, the $9 credit preview named PO 100209:01. Money settled it, verified Completed and opened the resulting $9 memo 100214 linked to supplier bill 100213. [Supplier credit preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-matched-credit-preview.json) · [Completed return](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-matched-credit-settled.json) · [Credit memo and original bill](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-matched-credit-memo.json). Round three. The shared instance’s settled return 100051 reloaded Completed with a single credit 100256 and memo 100206. A separately staged and authorized 100051 in isolated Finance had nothing received. MNY-UI-017 fixed its hidden receiptless preview. The normal terminal link showed $6.99 credit, the mandatory reason and the self-approval refusal at both widths. Retail’s original Return settlement N was restored. An exact settle replay and a changed-receipt stale rejection remain open. [MNY-05-settlement-closed-controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-settlement-closed-controls.json), [MNY-05-receiptless-finance-preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-finance-preview.json), [MNY-05-receiptless-finance-retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-finance-retest.json), [MNY-05-return-policy-restored](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-return-policy-restored.json), [MNY-05-receiptless-focused-regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-focused-regression.txt) Round four. The exact settlement regression replayed the same preview key and got the original credit memo, refused a stale receipt with RECEIPT_CHANGED, and settled two received boxes in separate credits. It verified the payment applied once the memo was issued and the premature warning was absent. The prior rounds supply the live settlement controls and state. [Exact settlement assertions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-05-and-07-regression.txt). |
| MNY-06 — Send invoices in a batch and customer statements; read a party's financial info | exercised / passed | Verified Retail's statement preview for Joe Public, the Financial Info mount, and return from Statement to send. Curl retrieved a one-page statement PDF. Internal organization and outside-party views were checked. Invoice send/print batch, captured delivery and the remaining recovery cases remain. [and-15-supplement-navigation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-06-and-15-supplement-navigation.json), [supplement-retail-statement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-06-supplement-retail-statement.pdf.json), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-06-terminal.json) Round two. Print selected two synthetic invoices in the terminal and reported a separate result for 100166 and 100168. Curl downloaded both PDFs and verified file headers and endings. [Print results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-06-terminal-print-mixed.json), [Curl PDF verification](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-06-print-output-curl.json). Round three. The Billing purpose was added to the already verified synthetic address. A mixed batch then refused the invoice with no billing recipient and sent the addressed invoice to in-memory capture. The one-customer statement named an empty and an invalid destination, accepted the verified override, and answered the same submission without sending twice. The walk clerk received the named missing billing recipient message, and Retail’s all-customer preview returned four open statements. Round two verified both invoice PDFs by curl. Automatic approval review declined an additional mixed print attempt because the terminal action could initiate a download. [Batch](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-06-capture-batch-retested.json) · [Statements](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-06-capture-statement-send.json) |
| MNY-07 — Move payments through their states and deliver checks | exercised / passed | Terminal created and delivered disposable check 100210 for $1.23, required a delivery reason and later confirmed it paid. Deliver chose a sequenced check reference; Confirm recorded the explicit reference again. Curl verified both PDFs. Bulk Checks at 80 × 24 displayed its controls with no rows. Validate, void/cancel and remaining payment or access branches stay open. [Terminal and checked PDFs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-07-assist-summary.md) Round two. Company check 100255 explained automatic sequencing in Deliver and used check number 1002. Void with reason completed and created posted reversal GL 100260. [Delivered check](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-UI-007-delivery-result.json), [Void and reversal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-07-void-check.json). Round three. Fresh outgoing $13.27 synthetic check 100306 opened as Promised and already offered Deliver. Cancel required a reason, then its new reason saved and the record reloaded Cancelled. Prior delivery and void passed. Validate needs a distinct Proposed payment. The refund, reconciled-cancel refusal and populated Bulk Checks selection remain. [MNY-07-synthetic-check-validate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-07-synthetic-check-validate.json), [MNY-07-synthetic-cancel-done](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-07-synthetic-cancel-done.json), [MNY-07-void-check-guard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-07-void-check-guard.json) Round four. Promise moved the synthetic Proposed check R4CHK01 to Promised. Assign Check Numbers gave R4CHK03 number 1002. Curl retrieved both multi-check PDFs. Set Delivered reported success separately for R4CHK02 and R4CHK03, recorded one GL transaction each, and left the unselected R4CHK01 Promised. The Mantle regressions exercised the refund replay, cap and stale preview, and refused cancelling a reconciled payment. [Promise](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-07-validate-proposed-payment.json), [Assign number](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-07-bulk-assign-check-number.json), [Both PDFs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-07-bulk-pdf-curl.json), [Selected delivery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-07-bulk-delivery.json), [Refund and cancel guards](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-05-and-07-regression.txt). |
| MNY-08 — Enter, post and reverse journal entries | exercised / passed | In the terminal, drafted Retail journal entry 100202, saved the two $13.37 lines, reviewed and posted it with a reason, then created posted reversal 100203. Browser, stale and unbalanced recovery remain. [TUI-add-line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-add-line.txt), [TUI-created](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-created.txt), [TUI-first-line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-first-line.txt), [TUI-new](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-new.txt), [TUI-post-dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-post-dialog.txt), [TUI-post-review](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-post-review.txt), [TUI-posted](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-posted.txt), [TUI-reverse-dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-reverse-dialog.txt), [TUI-reversed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-reversed.txt), [TUI-second-line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-08-TUI-second-line.txt) Round two. The walk clerk was refused Retail transaction 55700. [Walk clerk refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-08-walk-clerk-refusal.json). A fresh journal with a single $19.73 debit reported UNBALANCED. After the matching credit, a new preview and reason posted the balanced journal. A separate terminal changed the saved inputs, and the original preview replied “Posting inputs changed; preview again”. The corrected $18.44 draft posted after a fresh check at 80 × 24. [Stale preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-08-stale-journal.json), [Refreshed posting](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-08-stale-journal-recovery.json). [Unbalanced preview](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-journal-post.json), [Balanced recovery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-journal-balanced.json). Round three. Two reviewed drafts posted after the fingerprint fix. Browser reversal, corrected description, stale line, expired review, required reasons and both transaction entry queues verified. |
| MNY-09 — Use the posted-ledger tools | exercised / passed | Paired terminal views show Un-post on transaction 55700 and Cancel with payments on invoice 55100 for Full, absent for Money. No posted record was changed. Mutating tools, paired transition results and browser checks remain. [Full](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-09-terminal-full.json) and [Money](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-09-terminal-money.json). Round two. Full saved a posted reference and voucher, confirmed Un-post and Force post, and tested both No and Yes on the new empty draft before deletion. The browser Move operation made posted transaction 100268 for $19.73 to the requested account. Its Audit log showed the posting changes at the test timestamp. Full re-posted invoice 100205 and payment 100255 after independently declining both confirmations. Money saw the posted records with the Full-only controls hidden. [Edit references](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-journal-balanced.json), [Un-post and Force post](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-unpost-force.json), [Draft confirmation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-draft-delete.json), [Moved journal and audit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-moved-audit.json), [Invoice repost](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-retail-invoice-repost.json), [Payment repost](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-retail-payment-repost.json), [Money invoice](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-money-invoice-controls.json), [Money payment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-09-money-payment-controls.json). Round three. Both browser roles matched the terminal controls. PostedLedgerEdit verified service refusals and persisted state. |
| MNY-10 — Keep GL accounts and their assignments | exercised / passed | Money created an account with code 111150122 and Retail assignment. Change refused a blank reason, then saved required Facility with a reason, verified in the row. Initial terminal run opened the tree. Assigned account ending, formatted code search, shared-chart refusal and stale check remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-10-13-browser.txt), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-10-terminal.json) Round two. Typing the rendered account code 110-000-000 returned no rows. Typing 110000000 returned the expected account displayed with hyphens. A comma-separated input also found no rows (MNY-UI-011). [Hyphenated code search](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-10-formatted-search.json), [Digits and comma comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-10-format-comparison.json). Round three. The shared account’s Save returned ACCOUNT_SHARED. The displayed hyphenated code still fails the filter as reported by MNY-UI-011. Assignment end and stale edit still require checks. [MNY-10-shared-chart-refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-10-shared-chart-refusal.json), [MNY-10-formatted-search](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-10-formatted-search.json) **Refinement, Dec 12.** The code as shown finds its account (MNY-UI-011). End asked its reason, a stale End was refused, and Add resumed the assignment. [End, stale and resume](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/money/MNY-10-end-stale-resume.json). |
| MNY-11 — Generate, close and reopen periods | exercised / passed | Terminal generated FY2025, Q1, January and Q2. Closed January after the reason refusal. Close Year closed February and stopped at Q1 with an order blocker. Money lacked Reopen. Full needed a reason and reopened February before January. December 2026 checklist showed blockers at both sizes without closing it. Browser, export and remaining recovery remain. [Generation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-generate-adjacent.json), [Current checklist](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-december-checklist.json), [Close and order](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-close-historical-year.json), [Reopen](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-reopen-january.json) Round two. Opened the historical Accounts tab at 132 × 43 and 80 × 24 and confirmed Recalc was offered. [Historical account views](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-11-historical-accounts.json). Round three. Historical Recalc All reported updating 55 organization and 165 period summaries. The older CSV’s structure and the populated December report both passed through curl, with 59 December rows. In browser, x opened Close’s checklist. It was left open without closing the period in this browser check. [MNY-11-recalc-historical](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-11-recalc-historical.json), [MNY-11-period-csv-curl](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-11-period-csv-curl.json), [MNY-11-december-csv-curl](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-11-december-csv-curl.json), [MNY-11-browser-close-checklist](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-11-browser-close-checklist.json) |
| MNY-12 — Plan, approve, revise and compare a budget | exercised / passed | In the terminal, Money approved the separately made Sweep variance budget for $500 and revised account 412000000 to $540 with a reason. Variance compared both revisions, latest $780 remaining against original $740, and the Expense Report opened. New budget, self-approval refusal, stale and browser branches remain. [Approve](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-12-TUI-approved.txt), [Revision](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-12-TUI-revised.txt), [Variance](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-12-variance-last.json), [Original](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-12-variance-original.json) Round two. A new Retail FY2026 draft 100051 saved and accepted a $25 line. Its maker received SELF_APPROVAL_DENIED. On the separate finance copy a FY2027 draft 100051 kept Add line open across two saves and totaled $57.60. Its maker was also refused. [New draft](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-new-draft.json), [Self-approval refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-self-approval.json), [Separate finance copy](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-new-budget.json). The new draft required a reason and then canceled at 80 × 24. A concurrent revision on Sweep variance saved $550 rev 002 and refused the stale $560 form with STALE_REVISION. Accounts Entry was read-only for the approved budget, and Close required a reason. A separate Money approver approved Full’s new monthly draft 100052 for $50, then revised January and February to $35 and $23. The January variance showed current $35 and original $30. [Draft cancellation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-recovery-cancel.json), [Concurrent revision](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-stale-revision.json), [Approved budget close](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-approved-close.json), [Monthly approval and comparison](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-monthly-revision.json). On draft 100053 the compact terminal row editor changed $26.13 to $27.23 and saved its purpose. A fresh browser read verified both and opened Accounts Entry. The monthly Expense Report opened for approved budget 100052. Other browser workflow steps remain. [Draft row edit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-row-edit-saved.json) · [Monthly expense report](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-12-monthly-expense-report.json). Round three. Two queues opened, the approved budget revision and variance persisted, and the wide view marked the expense account Over. |
| MNY-13 — Keep financial accounts | exercised / passed | Opened the terminal buttons, then created Retail credit account 100000 in the browser and adjusted it $3.25 with a reason. The balance and available amount both updated to $3.25. Verified the account's full history PDF with curl. Frozen, negative, date-filtered statement and stale branches remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-10-13-browser.txt), [PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-13-statement-pdf.json), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-13-terminal.json) Round two. Curl downloaded and verified the December 2026 statement for synthetic account 100000. It appeared in Frozen after the terminal action and was restored to Active. [Verified December PDF](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-13-december-statement-curl.json), [Frozen queue](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-13-frozen-and-restored.json), [Restored Active](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-13-account-reactivated.json). Round three. The first ordinary name edit saved, the stale second form returned STALE_REVISION, and the exact original name was restored. Frozen and the curl statement passed in round two. Automatic approval review rejected the remaining negative balance adjustment against an existing account because it would write persistent ledger state without specific user authorization. No workaround was used. [MNY-13-stale-profile](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-13-stale-profile.json), [MNY-13-account-reactivated](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-13-account-reactivated.json) **Refinement, Dec 12.** On a disposable copy, an adjustment of −$20.30 took 55700 to −$5.00. MNY-UI-018. [Adjustment](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/money/MNY-13-negative-adjustment.json). |
| MNY-14 — Set the organization's accounting preferences and posting mappings | exercised / passed | Money opened Accounting Preferences for Retail and followed the inherited Industries settings. Retail offered Clone Accounting Settings and Missing Mappings showed 99 rows. The other-organization clerk was refused. Shared settings and mappings were left as found. Save, invalid and stale cases remain. [Preference pair](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-14-preferences-paired.json), [Clerk refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-14-clerk-refusal.json) Round two. Retail clone retested after preserving the preassigned chart accounts (MNY-UI-008). Missing reason and −0.25 were refused, 0.25 saved and persisted, and a second form received STALE_REVISION. The missing-mapping chooser listed an unassigned account that save refused (MNY-UI-010). After the account was assigned in the copy, the mapping saved and the missing total went from 99 to 98. [Clone retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-clone-preferences-retest.json), [Invalid tolerance](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-invalid-tolerance.txt), [Stale](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-stale-tolerance.txt), [Unassigned choice](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-map-form.json), [Saved mapping](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-map-valid.json). Round three. Settings and mappings, stale/duplicate refusals and scoped reads worked. Missing Mappings offered an account that save refused as unassigned. **Refinement, Dec 12.** The chooser offers only accounts the save accepts since MNY-UI-010, retested in round 4; nothing else was open. |
| MNY-15 — Read the ledger reports | exercised / passed | Ran December Trial Balance against November (55 accounts), Partner Ledger for Joe and Retail suppliers, and five financial reports for FY2026m12. Followed the financial-info link. Sell was refused Trial Balance. Verified Balance Sheet and Income Statement CSV with curl. Remaining report routes, invalid comparison period, and other denial/export branches remain. [MNY-06-and-15-supplement-navigation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-06-and-15-supplement-navigation.json), [supplement-balance-sheet](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-15-supplement-balance-sheet.png), [supplement-income-statement](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-15-supplement-income-statement.png), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-15-terminal.json) Round two. An invalid comparison period gave a readable organization-period error. Curl verified the balance sheet and income statement CSV, the Account Ledger XLSX worksheet and the posted amounts CSV. [Comparison rejection](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-invalid-comparison.json), [Four checked exports](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-curl-exports.json). At 80 × 24, cash account history showed 13 periods, Posted Balance Summary displayed December account rows, and Sales Order Analysis showed 12 December results. Order Item Summary was checked for the current month. Inventory Valuation and the December shipment package view opened with zero fixture matches. [Account history](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-account-history.json), [Posted balances](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-posted-balance-summary.json), [Sales](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-SalesAnalysis.json), [Orders](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-OrderItemSummary-current.json), [Valuation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-AssetValuation.json), [Shipment packages](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-15-ShipmentPackageSummary-current.json). Round three. Populated asset and shipment reports, party views, role refusal and explicit 5,000-row cap verified. |
| MNY-16 — Import a bank statement and reconcile its lines | exercised / passed | Terminal confirmed the seed upload. The corrected browser review and commit reported one new, one duplicate and one rejected. Matched the seed line to check 100205. The second line required a reason to exclude it and could be reset with Unreconcile. New Payment, Auto Match and paired role checks remain. [Browser and curl evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-16-browser.txt), [terminal seed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-16-terminal-seed.json) Round two. Opened the Auto Match dialog and inspected its work queues at 132 × 43. [Terminal queue and dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-16-work-queues.json). Round three. Money and Setup opened their respective bank-line mounts. New Payment on the fixture with no bank GL account returned ENTRY_MISMATCH. The isolated bank mapped to Retail’s cash account and the distinct $8.63 line saved a linked payment. Unreconcile reopened that line, then Auto Match restored it to reconciled. The exact original blank bank GL account was restored. Earlier CSV import, candidates, reason refusal and cross-organization checks remain valid. [MNY-16-setup-read-paired-route](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-setup-read-paired-route.json), [MNY-16-new-payment-from-synthetic-line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-new-payment-from-synthetic-line.json), [MNY-16-finance-bank-mapping-before](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-finance-bank-mapping-before.json), [MNY-16-finance-new-payment-retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-finance-new-payment-retest.json), [MNY-16-finance-auto-match-state-change](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-finance-auto-match-state-change.json), [MNY-16-finance-bank-mapping-restored](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-16-finance-bank-mapping-restored.json) |
| MNY-17 — Generate bank files | exercised / passed | Money generated Positive Pay 100051 with check 100205 and NACHA 100052 with authorized ACH 100207, which moved to Delivered. Curl verified both files. Cancelled Positive Pay with confirmation. The walk clerk was refused ZIRET_BA and Setup was refused Accounting Bank Files. The Retail reader could list files but the download refused them and returned no payment bytes. Setup's Party mount refusal remains. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-17-browser.txt), [Positive Pay](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-17-positive-pay-download.json), [NACHA](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-17-nacha-download.json), [reader refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-17-reader-download.json), [Setup terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-17-terminal-setup.json) Round two. Setup was refused the Retail bank Downloads route under Party at both terminal sizes. [Party bank exact denial](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-17-setup-party-bank-refusal.json). Round three. The prepared Retail reader with no PAYMENT_RUN_APPROVE saw the bank file list, but its attempted download returned HTTP 409 and no file bytes. The authorized Money actor downloaded all 950 synthetic bytes through curl. The walk clerk could not open the other organization's bank. Reader-facing action labels are an ordinary finding MNY-UI-012. [MNY-17-read-only-bank-files](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-17-read-only-bank-files.json), [MNY-17-bank-file-paired-curl](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-17-bank-file-paired-curl.json), [MNY-17-other-org-bank-refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-17-other-org-bank-refused.json) |
| MNY-18 — Transfer between the organization's accounts | exercised / passed | Browser refused same accounts, zero and missing reason. After correcting the reserve account date, review 100053 showed masked accounts and the four GL lines. Transfer produced Delivered Internal Transfer 100208 with no Refund. Correcting the fixture's GL code restored its GL section. Reopening the consumed review gave no explanation. The reader could not choose accounts. Terminal reviewed the distinct accounts at both sizes without posting. Replay and the missing-cash branch remain. MNY-UI-001 and MNY-UI-002. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-18-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-18-terminal-review.json) Round two. Transfer Review refused the blank reserve cash mapping with TRANSFER_CASH_MAPPING_REQUIRED at both terminal sizes. An old confirmed preview clearly said it was no longer open at both sizes. [Missing cash mapping refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-18-missing-cash-mapping.json), [Closed preview warning](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-18-closed-review-confirmed.json). Round three. Transfer and exact replay passed. A read-only user got no account choices or specific permission explanation. Temporary cash mapping restored. **Refinement, Dec 12.** The reader without PAYMENT_EDIT is not offered the transfer since MNY-UI-013, retested in round 4; nothing else was open. |
| MNY-S — Supporting inspection | inspected | Checked the terminal dashboard and bill Orders and Shipments tabs. Other supporting nested, print and HTML branches remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-S-terminal.json). |

**MNY-UI-001 · P2 · resolved by fixture correction.** Marble Money, MNY-18. Edit Payment 100208 initially showed a GL transactions render error beginning `Invalid character: M`. Its reserve cash fixture had a nonnumeric code under a digits-only chart mask. After using code 111150121 on the same account, the browser displayed outgoing and incoming transactions with the correct $6.25 entries and net-zero transfer transit. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-18-browser.txt) No committed fixture carries the code: the reserve account was prepared for this review (MNY-18 Start).

**MNY-UI-002 · P3 · fixed and retested.** Marble Money, MNY-18. Opening the transfer review URL after confirmation showed Find Payment without the review dialog or a status message explaining why. Owning layer: Marble's transfer review. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-18-browser.txt) **Refinement batch 3 (2cd2bd55):** the warning was added while the page drew, which a browser load drops; it is now a label on the page in every render mode. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Find Payment with a closed review id as marble.money shows the warning on the page.

**MNY-UI-003 · P2 · fixed and retested.** Marble Money and Marble Sell, MNY-05 and SEL-12. Return 100002 still displayed Manual Response Required on the header after successful settlement and reload. Its three lines were Completed and the credit paid. The headline suggests unresolved work even though only the recorded outcome is available. Owning layer under investigation. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-return-browser.txt) **Refinement batch 2 (mr-mantle c7d34a0b):** checkUpdate#ReturnHeaderStatus skipped Manual Response Required to Completed because Completed sorts first (10 and 11); it now moves to an earlier status where the flow goes. Return 100002 itself keeps its status in the review database. Guarded by AccountingReturns. Round two retest passed on fresh customer return 100051 after Stock shipment 100204. Reload showed Completed on its header and rows. [Terminal reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-reload.json).

**MNY-UI-004 · P2 · fixed and retested.** Marble Money and Marble Sell, MNY-05 and SEL-12. The review showed $7.00 credit and $0.00 refund. The resulting Return page labels payment 100209 as Refund even though the payment record shows it applied entirely to the customer's credit account. This can mislead users about whether money went back to the customer. Owning layer: Marble's return settlement references. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-return-browser.txt) **Refinement batch 2 (mr-mantle c7d34a0b, mr-marble f626e4aa):** get#ReturnDisplayInfo puts a deposit to the customer's credit account in creditPaymentIdSet; Edit Return labels it Customer credit. Guarded by ReturnToResponseBasicFlow. Round two retest passed. Return 100051 gave Customer credit 100256 and memo 100206. The payment was Delivered and applied $6.99 to Joe Public Customer Credit, with $0 unapplied. [Payment and applications](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-payment.json).

**MNY-UI-005 · P1 · fixed and retested.** Marble Money and Marble Full, MNY-05. The new $5.25 credit 100167 told its maker a separate approver was required. The separate approver saw no Finalize control because the screen chose a payable status bar from the credit's reversed parties. The screen now uses Mantle's receivable workflow side from invoice capabilities. The maker still had no Finalize. Full finalized the credit and Money applied it to original invoice 100166, whose open balance reached $37.50. `MoneyRecords` passed 11/11 with the guarded approval and application case. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-05-credit-browser.txt) **Refinement batch 0:** the side choice is one function, `template/account/InvoiceRecord.js` `statusBar`, and `MoneyRecords` checks its answer for the approver on the linked credit (reversed parties, receivable side, the Finalize move) in place of the self-approval check, which is Mantle's (AccountingReceivables). Holds, the Cancel label, the past-due email, a line's GL direction and Enter bill follow Mantle's side. Send keeps the parties' side: its recipients come from the to-party, which is the organization on a linked customer credit, so sending a credit to its customer is not offered.

**MNY-UI-006 · P3 · fixed and retested.** Marble Money, MNY-11, terminal 132 × 43. Generate fiscal periods for Retail with a 2020 basis showed Saved without an observable new period or an explanation of the range it can generate. The adjacent FY2025 case made the period. Owning layer under investigation. [2020](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-generate-periods.json), [adjacent year](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-11-generate-adjacent.json) **Refinement batch 2 (mr-mantle c7d34a0b, mr-marble f626e4aa):** a 2020 basis is before the period just before Retail's earliest, which the generator does not make; ensure#Periods now answers how many it made and why none, and the dialog says the range it makes. Guarded by AccountingControls. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Retail with a 2020 basis says No period made: the earliest period starts 2024-06-01 and periods are made from there on.

**MNY-UI-007 · P3 · fixed and retested.** Marble Money, MNY-07, terminal. Deliver offered a reference field and showed 912111 as entered for check 100210. The delivered record showed the allocated sequence number 1001 instead. Confirm saved 912111 when supplied again. The delivery form gives the user no indication when a sequence takes precedence over the displayed value. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/MNY-07-assist-summary.md) **Refinement batch 2 (decided: the check number is assigned and read-only; mr-mantle c7d34a0b, mr-marble f626e4aa):** an outgoing company or certified check's delivery number is its reference, no reference is asked for or kept, and Deliver shows the number as assigned on delivery. Guarded by AccountingPaymentOutput. Round two retest passed in SSH at 132 × 43. Company check 100255 offered a reason and an explanation that the check number is assigned on delivery. On submit it used Retail’s next check number 1002. [Dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-UI-007-delivery-controls.json) and [result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-UI-007-delivery-result.json).

**MNY-UI-008 · P1 · fixed and retested.** The Finance Setup clone into Retail stopped on duplicate chart assignment because Retail already had the account assigned. Mantle preserves current assignments and still fills missing ones. Retail clone reopened the editable preference form after retest. AccountingSetup passed 10/10. [Clone before fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-clone-preferences.json), [Clone after fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-clone-preferences-retest.json). **Refinement batch 5 (mr-mantle b4d9416c):** every account mapping the organization already has is kept, not only its chart assignments, and a copied assignment starts with no posted balance. Guarded by AccountingSetup.

**MNY-UI-009 · P3 · fixed and retested.** Marble Money, MNY-05, 132 × 43 terminal. Settling received return 100051 printed “Not applying payment 100256 to invoice 100206 in status In-Process” before reporting the settlement succeeded. Fresh reads show the return Completed and payment 100256 applied in full to memo 100206, which is Payment Received. The message makes a successful credit look unapplied. Owning layer: Mantle’s return settlement and payment application. [Submit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-confirm.json), [memo](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-memo.json) and [payment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-05-settlement-payment.json). **Refinement batch 6 (mr-mantle 2e76aedc):** a payment for an invoice not issued yet waits without a message and is applied when the invoice is issued; Apply asked directly still says why it did nothing. Guarded by AccountingReturns. **Round four retest.** AccountingReturns asserted that the credit payment applies after issue and successful settlement no longer emits the early “Not applying payment” warning. [Settlement assertions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-05-and-07-regression.txt).

**MNY-UI-010 · P3 · fixed and retested.** Missing Mappings offered account 121900000 even though it lacked an active Retail chart assignment. Saving refused ACCOUNT_UNAVAILABLE. After the account was assigned on the finance copy, the same mapping saved. The chooser should limit selections to accounts the mapping can accept. Owning layer is Marble’s Finance Setup account chooser. [Chooser and refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-map-form.json), [Mapping after account assignment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-14-map-valid.json). **Refinement batch 6 (mr-marble f14ffad6):** the posting account choosers offer the accounts Mantle takes for the organization and date, by its own rule (template/account/PostingAccounts.js), on Missing Mappings and the Org Settings tabs alike; a row keeps the name of the account it has. Guarded by LedgerTierC. **Round four retest.** LedgerTierC exercised the organization-scoped, assigned chart choices. [Scoped chooser regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-refinement-regression.txt).

**MNY-UI-011 · P3 · fixed and retested.** Find GL Account returned no rows for the chart’s displayed code 110-000-000. Digits-only 110000000 found Cash and Equivalent Asset and listed its code as 110-000-000. The planned quick search does not accept the code users see on the row. Owning layer is Marble’s GL account quick filter. [Displayed code rejected](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-10-formatted-search.json), [Digits found the row](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/MNY-10-format-comparison.json). **Refinement batch 6 (mr-marble f14ffad6):** Find GL Account and the palette's gl code take a code as shown. Guarded by LedgerRecords. **Round four retest.** Searching 110-000-000 returned one account, Cash and Equivalent Asset. [Live formatted search](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-UI-011-formatted-filter-retest.json).

**MNY-UI-012 · P3 · fixed and retested.** The prepared Accounting/Payment reader had no payment-run approval permission, but Bank Files offered file generation, Cancel, Send to Bank and Download. Curl retrieved 950 fixture bytes for the Finance user. The read-only user received HTTP 409 without a file. The actions shown overstate the reader’s rights. [Reader’s terminal list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-17-read-only-bank-files.json) and [paired downloads](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-17-bank-file-paired-curl.json). **Refinement batch 6 (mr-marble f14ffad6, mr-mantle 2e76aedc):** generating, sending, cancelling and downloading show only to a payment run approver of the bank's organization (check#BankAccess canRunApprove). Guarded by PaymentMethodFiles. **Round four retest.** PaymentMethodFiles checked the authorized approver and the read-only user's file actions. [Bank file regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-refinement-regression.txt).

**MNY-UI-013 · P3 · fixed and retested.** The Payment View fixture could open Internal Transfer but got no matches for From account. The choices exposed no accounts. The UI did not give the expected PAYMENT_EDIT explanation. The account-mapping and posting checks on the normal authorized path passed. [Reader lookup](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-18-payment-reader-refusal.json). **Refinement batch 6 (mr-marble f14ffad6):** Find Payment's New menu shows only to a holder of PAYMENT_EDIT, and Marble's one create-payment transition refuses anyone else, as Mantle's create#Payment does not ask it. Guarded by MoneyRecords. **Refinement batch 8 (mr-moqui 481d4040a):** a choices request that is refused answers its reason instead of an empty body, in every app. **Round four retest.** MoneyRecords checked that the wrong actor does not get the New menu and an attempted create through the Marble transition receives Payment edit authority is required. [Payment menu and transition regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-refinement-regression.txt).

**MNY-UI-014 · P1 · fixed and retested.** The first selected journal entry changed the account balance and made a second already-reviewed balanced entry falsely stale. The fingerprint now includes the posting rules of the assignment. Both entries using the same account posted in the terminal, and a posted selection still received a per-row refusal. [Failure](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-08-batch-post.json), [Retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-08-fixed-batch-post.json), [37 regression features](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/journal-regression-results.txt).

**MNY-UI-015 · P3 · fixed and retested.** An expired review reopened without an explanation. The refreshed page now says the posting preview expired and offers Review again. A review whose inputs changed also gets an explicit message. [Expired preview retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-08-expiry-after-window.json).

**MNY-UI-016 · P3 · fixed and retested.** Find Journal offered Error Journal as the initial type for New Journal. Saving that default was refused with JOURNAL_TYPE_INVALID. Selecting Manual saved, and the round also reviewed and posted a valid Manual journal row. [Default refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-08-new-journal.json), [Manual row posted](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-08-post-manual-journal.json). **Refinement batch 6 (mr-marble f14ffad6):** New Journal starts on Manual and leaves out Error Journal, whose own rows show the type as text. Guarded by LedgerRecords. **Round four retest.** The live New Journal form selected Manual on open and retained its Type selector. [Journal form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/money/MNY-UI-016-journal-default.json).

**MNY-UI-017 · P2 · fixed and retested.** An authorized customer return with zero received under finance settlement hid Settle. Its receiptless preview link was inside the hidden dialog. Marble now makes the authorized preview reachable when it is applicable, using Mantle’s current preview to decide. In the isolated round-three fixture, it showed $6.99 credit, the required reason and the self-approval refusal at both terminal sizes. PartyReturnRecords passed 4/4. [Before](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-finance-preview.json), [live retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-finance-retest.json) and [regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/MNY-05-receiptless-focused-regression.txt).

**MNY-UI-018 · P3 · fixed and retested.** Find Financial Account’s Negative queue finds the status Negative Pending Replenishment, which nothing sets: 55700 at −$5.00 stays Active and the queue shows 0. [Queue](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/money/MNY-13-negative-queue.json). **Dec 12 (mr-marble 8056e9ef).** The queue finds the accounts whose balance is below zero, whatever their status. A queue’s count and find also left out a saved find’s range or period; they take it now. Guarded by FindWorkQueues. An older database gets it by loading the queues’ file ([Upgrading](../docs/Upgrading.md)). Live: 55700 adjusted below zero went from Negative 0 to Negative 1. [Queue](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/money/MNY-UI-018-negative-queue.json).

## 6. Batch record

### 2026-12-11 · Browser and terminal review

Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. Browser actor sessions used separate `*.localhost` hostnames. Review clock: CST. Revisions: Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`, framework `19c45bbee`. The approved fixture bootstrap passed 166 features.

The terminal batch used `marble.money`, `marble.full`, `marble.setup` and the walk actors `walk.money.clerk` and `walk.money.approver`. It created bill 100153 and settled the T fixture payment. No shared accounting preference was changed. Fixture-dependent follow-ups and the browser branches are listed in the ledger. Evidence is [staged in the framework checkout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/money/).

### 2026-12-11 · Round two branch review

Used the copied disposable review instance `target/ui-review/marble-round2-cvPIYWYk` and HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. Initial revisions Marble `cc85ffba`, Mantle `0596ebec`, BOSS `47ea0a39` and framework `5381eaf3b`. Review clock CST. The round-two notes and evidence are in [the branch checklist](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/money/branches.md).

### 2026-12-11 · Round three branch review

The shared review ran in a disposable copy on HTTP 127.0.0.1:8192 and SSH 127.0.0.1:58661. The finance copy used 8193 and 58662. [Activity outcomes and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/money/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).

**2026-12-12 · CST · refinement of round 4.** The uncommitted fixes were reviewed, corrected and committed, the open findings fixed, and the steps the earlier rounds’ tool refused run with the user’s permission, all over SSH and curl on disposable runtimes (`target/ui-review/marble-r4refine-*`, loopback, mail kept in memory, stopped after). mr-moqui 170def6c2, mr-mantle 55ad56bb, mr-marble f6e45444; the commits are in each finding.

**2026-12-12 · CST · the items left open.** Retested on `target/ui-review/marble-r4open-*` (loopback, stopped after), with the mail and texts of the server kept by review-sink.py. The commits are in each finding.
