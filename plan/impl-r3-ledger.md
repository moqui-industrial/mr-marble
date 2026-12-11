# MR Upgrade round 3, batch `r3ledger`: statements, ledger settings, reports, statement import and the tier B gaps

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.10 C (customer statements), §6.11 C (preferences and posting defaults, GL
account, reports, statement import), §11 Left's Ledger and Invoices and payments items, and Find Payment's header, on
branch `mru/r3ledger` of mr-marble and mr-mantle (mr-boss unchanged). Every write is a Mantle service (D1).

## What was built

**§6.10 C, customer statements.** Accounting › Invoices › Statements (`Invoice/Statements.xml`, from Find Invoice's Reports
and a party's Financial Info, "Statement to send"): an organization of the user's (asked, else the active one, else the
first), one customer or every customer with an open balance, a currency, an as-of day and zero balances. Preview is
`CollectionServices.get#Statements`, one line a statement (customer, currency, unpaid, unapplied, balance due, invoices,
the billing addresses it goes to, its PDF). Send (`S`) is `send#Statements` with an optional "Send to" in place of the
billing addresses and an operation key of the render; each statement and address is its result (sent, queued, or the
reason: no billing recipient, an invalid address), and a second submit answers the first send. Both need
`RECEIVABLE_EDIT` in the organization (Mantle's check; Money and Full hold it).

**§6.11 C, preferences and posting defaults.**
- Accounting Preferences edits the posting guard, required dimensions, invoice approval and the write-off tolerance
  through `store#Preferences` (with the reason and stamp as before). A posting control the request does not carry is
  left as it is, so a partial form never clears one; an empty tolerance clears it; a bad one is Mantle's
  `TOLERANCE_INVALID`.
- Org Settings › Missing Mappings (`OrgSettings/PostingDefaults.xml`): `get#PostingDefaults`' account types and invoice
  item types with no default account in one list, each with Map (an account and a reason, `store#PostingDefault`), and the
  error journal's entries, each with why it failed to post, opening Edit Transaction.
- The mapping tabs (Account Types, Item Types, Invoice Types, Payment Types, Payment Instruments, Asset Types, Financial
  Account Types and Reasons) no longer write their config entities: each Add, row update and edit dialog is
  `store#PostingDefault` with a reason and the revision of the mapping the page showed (`template/account/PostingDefaults.js`
  reads the revisions by key), so a mapping changed since is refused (`STALE_REVISION`), and an account the organization
  may not post to is Mantle's refusal. This closes §11's "Org Settings' posting mappings write their config entities
  directly".

**§6.11 C, GL account.** Already built in phase 5 ([impl-ledger](impl-ledger.md)): Edit GL Account's fields through
`store#Account` with a reason and the stamp, the dated assignments with their required dimensions through
`store#Assignment`. Added: Org Settings › GL Accounts' Add takes the from date and the required dimensions, and its list
shows the from date and them. Fixed on the way: Add's account choices failed to load (they posted an empty `partyId`,
which Org Settings' organization check refuses); Add has its own choices now (`assignableGlAccounts`, after review the
accounts Mantle lets the organization assign).

**§6.11 C, reports.**
- Reports › Trial Balance (`Reports/TrialBalance.xml`): `FinanceReportServices.run#TrialBalance` over a fiscal period or
  days, compared with another period or days (each account's compared ending and change), a currency; one line an
  account with the debit and credit totals.
- Reports › Partner Ledger (`Reports/PartnerLedger.xml`): `LedgerReportServices.run#PartnerLedger`, customers
  (receivable) or suppliers (payable), one party or all, a period or days: opening, each entry with its invoice, payment
  or journal entry linked, closing; Mantle's over-5,000-lines notice shown.
- A budget's Variance tab (`Budget/BudgetVariance.xml`): `BudgetReportServices.run#BudgetVariance` in the budget's own
  organization, a sub period and a revision: budget, committed, actual, remaining, variance and its percent by account,
  over budget marked.
- A refusal (no report read, another organization's period) shows on the report (`template/account/LedgerReports.js`).
- Budget revise, approve, close and cancel were checked: Edit Budget's are already `BudgetServices.revise#Budget` and
  `change#BudgetState` (phase 5); nothing changed.

**§6.11 C, statement import** (Accounting › Payments › Bank Lines and Party › Payment Method › Transactions, one template).
Import statement: BAI2, OFX or CSV with its column mapping (date, amount or debit and credit, description, memo,
reference by name or number, date format, header row, delimiter) is `ReconciliationServices.review#StatementImport`; the
page comes back with the review (`get#StatementImport`: its counts, warnings, each row new, duplicate or rejected with
its error), and Commit (`A`, confirmed) is `commit#StatementImport`, each new row a line, the counts reported. The bank's
imports waiting for review are listed to return to. It replaces the direct OFX and BAI uploads (no review). The upload
is the browser's; the review and the commit work in the terminal (checked with a review posted through the agent).

**§11 tier B gaps.**
- Find Transaction's selection is "Review to post": `preview#Entry` for each selected draft (each its result), the page
  showing each entry's debits, credits and findings, then Post of the ready ones with a reason (`post#Entry` with the
  reviewed fingerprint and an operation key of the render, each its result). The direct `post#AcctgTrans` is gone from
  the list.
- Find Invoice's selected Send takes a message of the run's own (`process#InvoiceBatch` `note`, in each email).
- A held bill the user may not release (placed by them, or no `INVOICE_HOLD_RELEASE`) has Ask for release (`H`,
  `request#HoldRelease` with a note: recorded on the hold, the releasers notified); the Holds box then says who asked.

**Find Payment's header** is one line as Find Invoice's (`row items-center no-wrap`, the short quick filter label with
its detail in the tooltip).

**Mantle** (mr-mantle): `store#PostingDefault`'s asset kind keeps `receiptTransTypeEnumId` and `issuanceTransTypeEnumId`
(the asset postings read them; Org Settings' Asset Types edits them), refusing a value that is not an `AcctgTransType`
(`PREFERENCE_VALUE_INVALID`). BOSS calls `store#PostingDefault` (Accounting › Settings › Posting defaults,
`template/AccountingInventory.xml`) with other kinds or without these fields: unchanged for it.

## Keys

New in [Codes and keys](../docs/Codes-and-Keys.md): `S` Send (statements, the fixed Send), `A` Commit (a statement
import, the fixed Apply a review), `H` Ask for release (a held bill, Orders and money). `moqui lint --screens` reports no key
that never acts.

## Decisions

- Statements are their own screen under Invoices, not a dialog on Find Invoice: a preview of every customer is a list to
  read before sending. The send keeps the confirmation (§5.1: a send).
- The posting mapping tabs keep their row forms; each row has a Reason field (Mantle requires one) and posts its
  revision. An Add of a key already mapped is refused as stale (the page did not show that mapping), not merged.
- The statement import replaces the two direct uploads rather than standing beside them: a file goes to the bank's lines
  only after its review. The review's address carries only its id, never the file's text or mapping.
- Find Transaction's selection posts only after its review, as Edit Transaction does; the reason is the confirmation.

## Left

- The Statements screen does not show each statement's invoices and receipts (the PDF does); a customer's statements are
  previewed and sent from it, not from Financial Info itself.
- Missing Mappings covers what `get#PostingDefaults` reports missing (account types and invoice item types); the other
  kinds (products, categories, party defaults, maintenance expense, variance reasons) have no Marble tab, as before.
- The mapping tabs read their rows directly (Marble's own finds, D1) and are not paged by `get#PostingDefaults`.

## After review

- GL Accounts' Add: an ended assignment added again keeps the dimensions it required unless the dialog chooses others
  (the dimension drop-downs may be left empty); before, it wrote No over them.
- GL Accounts' Add lists only the accounts `store#Assignment` takes (`requireAssignableAccount`): those assigned to the
  organization's chain or the standard chart (`DefaultSettings`), never another organization's own chart, with the codes
  as the chart's mask shows them.
- Statements' preview shows Mantle's refusal (no `RECEIVABLE_EDIT`, over 500 statements) instead of "no open balance"
  (`LedgerReports.run`).
- Trial Balance's comparison period must be of the organization's chain (its own or one it rolls up to); another's is named
  as not the organization's and nothing runs.
- A mapping tab's Add (and Add From Missing) of a key mapped already says so ("change it in its row") instead of a stale
  revision.
- The statement review passes no header choice when the form gives none, so Mantle's default (a header row) applies.
- Find Transaction's review: its texts through l10n, "Post 1 entry" or "Post n entries" with the key `P` (as Edit
  Transaction's Post), and a review that expired or whose entry changed says so in Findings.
- Tests: Statements' one html render is now the reader's refusal (the send's results name the statement); LedgerTierC's
  GL Accounts feature checks the assignable choices (another organization's account left out) and the resumed
  dimension, and the mappings feature an Add of a mapped key; the missing type is read from the one render (one Mantle
  call less).

## Tests

- mr-marble `test/LedgerTierC.spec.js` (new, regression, 5 features, 1.6 s): preferences' posting controls saved and kept
  by a partial save, a bad tolerance refused; Missing Mappings' html render and Map (refused without a reason), a mapping
  tab's stale revision refused and the current one saved; the trial balance with a comparison, the partner ledger and
  a budget's variance (one html render each); Find Transaction's review (a posted entry refused), its html render with
  the review, Post refused without a reason, then posted; GL Accounts' Add choices.
- `MoneyRecords`: Statements' html render (a customer's statement, no billing address), Send with no recipient and an
  invalid one each named, a reader refused (`PERMISSION_DENIED`); the hold feature asks for the release; the batch's
  message reaches the email.
- `PaymentMethodFiles`: the bank lines feature reviews a CSV statement (one new, one rejected), shows the review on its
  one render, commits (the line made).
- `LedgerRecords` (the mapping tab posts a reason) and `FindWorkQueues` (the selection's action is Review) adjusted.
- mr-mantle `AccountingControls`: an asset mapping keeps its transaction types and refuses another kind of value; 37 of 37.
- mr-marble's whole regression suite on this worktree, with a detached mr-boss worktree for BOSS's demo data that
  `FindOrderQueues` and `OrderDetailActions` read (without it they fail in setup): 162 of 162, feature time 20.8 s of 22
  at a load average near 5, after review.
- `moqui lint --screens`: mr-marble's lines as the base but one: GL Accounts' Add choices format the codes with
  `StringUtilities.masker` (a static-class site, as `getGlAccountListPaginated` and the screen's own actions have); no
  extension anchor added, no key that never acts, nothing of Marble's in the TUI worklist.
- Terminal (`moqui tui`, as `marble.money` on the worktree's demo data, 132 × 43 and 80 × 24): Statements (a zero
  statement), Missing Mappings, Accounting Preferences, each mapping tab, Trial Balance with a comparison, Partner Ledger,
  a budget's Variance, Bank Lines with a CSV statement reviewed and committed (`A`, confirmed), Find Transaction's
  review and post of a draft, a held bill's Ask for release (`H`), GL Accounts' Add with a dimension.
- Browser (the qvt client at 1440 × 900 as `marble.money`, the worktree served on its own port): Find Payment's header
  is laid out as Find Invoice's (queues, then the quick filter, New and the menu on the same row); Statements' preview of
  a customer.
