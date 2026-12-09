# MR Upgrade, phase 5, batch `ledger`: ledger, periods, budgets, banking and accounting settings

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.1 (Budgets; Accounting preferences, GL accounts; Posted ledger tools),
§6.11 tier B, D12, §3's Kept for accounting, and the §5.4 record pass on Edit Transaction, Edit GL Account, the time
period, the budget and the financial account (branch `mru/ledger` in mr-marble and mr-mantle).

## What was built

- **Edit Transaction** (journal entry). Header band (id, Posted or Draft, organization → other party, type, date, debits
  and credits, out of balance, a posting failure), actions in one row, the header fields edited in place on a draft and
  text once posted, the lines as the screen, the audit log in a dialog. Every write is a `JournalServices` service:
  the header `store#DraftEntry` (the entry's `lastUpdatedStamp`), the lines `store#DraftLine` and `delete#DraftLine` (each
  line's stamp; cost centre and facility on each line), Delete `delete#DraftEntry`. **Post** (`T`): Review is
  `preview#Entry`; the page comes back with `journalPreviewId` and the Post dialog open on the review (debits, credits,
  the findings); Post is `post#Entry` with the review's fingerprint, a reason and an operation key of the render
  (`tp:`, `AccountQueues.rowOperationKey`). **Reverse** (`E`): `reverse#Entry` with a date, a reason and a key (`tr:`).
  **Correct description** (`C`): `update#PostedMetadata` with a reason and the stamp. **Add line** (`L`): a keep-open
  dialog (F7), the cost centre and facility kept for the next line. Find Transaction's New is `store#DraftEntry` (the
  currency defaults to the organization's, no hard-coded USD).
- **Posted-ledger tools (D12)**, shown only with `ACCOUNTING_POSTED_EDIT` and each refused by Mantle without it
  (`PostingGuard.js requirePostedEdit`): Un-post (`O`, `unpost#AcctgTrans`), Force post (also `GL_POST_CLOSED`,
  `post#AcctgTrans forcePost`), Edit references (`update#AcctgTransPosted`: type, journal, invoice, payment, voucher and
  the other links, the only place they are typed now) and Move on a posted line (`move#AcctgTransEntry`). Delete is
  `delete#DraftEntry` (GL posting, drafts only), as `delete#AcctgTrans` was left unguarded (impl-access). Edit Invoice and
  Edit Payment were checked: Re-post shows only with the permission (money's work).
- **Edit GL Account**: header band, the fields through `AccountServices.store#Account` with a reason and the account's
  stamp, in the active organization when the account is assigned to it, else the first of the user's
  (`AccountingServices.get#Access`); an account of no organization of the user's reads. Its organizations: each dated
  assignment with the dimensions its lines require, changed (row dialog) or added (`I`) through `store#Assignment` with a
  reason and the row's stamp. Find GL Account's New and Org Settings › GL Accounts' Add are `store#Account` and
  `store#Assignment`; GL Accounts' delete is now End (`store#Assignment` with today as the end and a reason).
- **Time period**: header band (name, type, Open or Closed, organization, its days as calendar dates), actions, the fields
  with Within, Previous and Next, and the periods within and the close history (`AccountingCloseRun`) collapsed with
  counts. **Close** (`x`, a fiscal period, FISCAL_CLOSE): a dynamic dialog (`EditTimePeriod/ClosePeriod.xml`) loads
  `CloseServices.get#Checklist`, each row with its status as a word and what blocks it named in one line, and offers the
  close with a reason (and a year's net income account) only when nothing blocks: `close#Period` with an operation key
  (`pc:`). **Reopen** (`u`, FISCAL_REOPEN): `reopen#Period` with a reason. Accounts (ViewPeriodGlAccounts) keeps Recalc,
  Post depreciation and the net income closing transactions; its close and reopen (the legacy
  `close#FinancialTimePeriod`, `reopen#FinancialTimePeriod`) are gone in favor of the record's. **Generate fiscal
  periods** (`G`) on Find Time Period: `AccountServices.ensure#Periods` for an organization as of a date. Single-period
  create (next, previous, first within) is kept (§3).
- **Budget**: Edit Budget is the record and holds the lines (Items List, `EditBudgetItems.xml`, is removed). Header band
  (id, status, type, organization, period, total, revision), the header through **`BudgetServices.update#Budget`** (new
  in Mantle, below) with the stamp, the lines as of the last revision (`get#BudgetAmounts`): a draft's edited in the row
  and added with a keep-open Add line (`L`) through `store#BudgetItem` (an empty amount removes the line); Approve (`a`)
  and Cancel or Close (`x`, one dialog by state, a reason) through `change#BudgetState`; **Revise** (`Q`, approved): an
  account's total and its periods' amounts with a reason through `revise#Budget` with `lastRevisionSeqId`, so a revision
  since is refused. Accounts Entry stays the draft's matrix (`store#BudgetItemsSubPeriods`, which refuses an approved
  budget) and reads for an approved one, pointing to Revise. Revisions collapsed with their count.
- **Accounting Preferences**: `SetupServices.store#Preferences` with a reason and the preference's stamp, the form's
  fields as settings (the error journal choice limited to the organization's error journals). Mantle's preference
  fields gain the payroll periods and the tax classification (below), which this form edits.
- **Bank lines** (Party › Payment Method › Transactions): Reconcile picks the match from
  `ReconciliationServices.find#BankLineCandidates` (same bank, direction and amount, dated near the line) in a
  server-search drop-down and posts `reconcile#BankLine` (which checks under the line's lock that it is open and the
  record still a candidate, and BANK_RECONCILE); Not reconciled takes a required reason; both it and Unreconcile check
  `check#BankAccess` `reconcile` first, as BOSS's bank account screen does. Add Transaction no longer takes typed payment
  and transaction ids. NACHA and Positive Pay (Payment screens) are untouched.
- **Financial account**: header band (id, name, status, owner, balance, available), the status bar over
  `update#FinancialAccount` (as before), Statement PDF (`p`) and the full history, the fields in three columns, the
  status history collapsed with its count.

**Mantle** (mr-mantle):
- `other/BudgetServices.update#Budget` (`Budgets.js update`): description, comments and type, and a draft's period to
  another of its organization's; refuses a closed or cancelled budget, a stale `lastUpdatedStamp`, another
  organization's period and a period change of a budget that is not a draft; BUDGET_EDIT in the budget's organization.
  It also refuses a type that is not a BudgetType and a move of a budget with amounts on its period's sub periods
  (`SUB_PERIOD_ITEMS`). It replaces Edit Budget's direct `update#mantle.other.budget.Budget`.
- `ledger/AccountingSetup.js preferenceFields` gains `hourlyTimePeriodTypeId`, `salaryTimePeriodTypeId`,
  `taxClassificationEnumId`, `taxFormEnumId`, `employerClassEnumId`, `payrollTaxFormEnumId` (so `store#Preferences` saves
  and `get#Preferences` reads them, and a clone copies them); `store#Preferences` refuses a value not of its type
  (`PREFERENCE_VALUE_INVALID`: a payroll period type, the tax enumerations' own types).

## Keys

Shared and money's letters kept (`a` Approve, `u` Reopen as Un-approve/Resume, `x` Close/Cancel, `p` PDF, `z` Audit, `L`
Add line). New for the ledger: **`T` Post** (journal), **`E` Reverse**, **`C` Correct description**, **`O` Un-post**,
**`I` Assign** (GL account to an organization), **`G` Generate fiscal periods**, **`Q` Revise** (budget). None is in
`moqui_lib::shortcut::RESERVED`; `moqui lint --screens` reports none that never acts. Other phase-5 batches assign
letters at the same time, so a collision across batches is for the review.

## Decisions

- Each record transition posts the record's own organization (a hidden `organizationPartyId` from the entry or the
  period, in every form and link), as a transition runs none of the screen's actions: Mantle then scopes the call to it,
  not to the active organization, so a user of several organizations works on any of theirs. A draft line's row posts no
  product or asset (links), so the transition passes them only when the request has them, and a save keeps them.
- Assign on an organization whose assignment ended resumes it (the row's revision posted back, its end cleared); the
  organization's GL account list shows the Ended date. An empty error journal is left out of the preferences' settings,
  so a save never clears it.

- Removed direct and legacy writes: `update#mantle.ledger.account.GlAccount`, `create#`/`delete#…GlAccountOrganization`,
  `update#mantle.other.budget.Budget`, `create#`/`update#`/`delete#…BudgetItem`, `update#…PartyAcctgPreference`,
  `LedgerServices.create#AcctgTrans`/`update#AcctgTrans`/`delete#AcctgTrans`, the entry create/update/delete, the legacy
  post and reverse (`post#AcctgTrans`, `post#ReverseAcctgTrans` including "create reverse, don't post"), the typed-id
  `reconcile#PaymentMethodTrans`, and the legacy period close and reopen on the Accounts tab.
- A reason field is the confirmation: Post, Reverse, Close and Reopen ask nothing more; Delete, Un-post and Force post
  confirm.
- Capabilities shown on the screens come from Mantle's `AccountingServices.get#Access` (glPost, budgetEdit,
  budgetApprove, fiscalClose, fiscalReopen), the posted-ledger tools from `ACCOUNTING_POSTED_EDIT` as Mantle checks it.
- An approved budget changes only by Revise (a matrix row of one account), not by row edits, as a single period's change
  breaks the total (`BUDGET_DISTRIBUTION`).
- The draft's legacy reference fields (invoice, payment, voucher ids) are edited only through Edit references, a
  posted-ledger tool, since Mantle's draft editor does not take them.

## Left

- The terminal does not read `_openDialog`: after Review the page says "A posting review is waiting: open Post to confirm
  it" and `T` opens it (as money's settlement).
- Org Settings' posting mappings (item, payment, invoice, asset and financial account types) still write their config
  entities directly: `get#PostingDefaults`/`store#PostingDefault` is §6.11 tier C.
- `noReconcile#`/`unreconcile#PaymentMethodTrans` check no permission themselves; the screen calls `check#BankAccess`
  first, as BOSS does. A guarded Mantle verb would close that.
- The net income closing transactions dialog on the Accounts tab (`create#PeriodCloseAcctgTrans`, FISCAL_CLOSE) stays; a
  year closed through Close posts its closing entries already.
- `update#FinancialAccount` (financial account edits and status) is unchanged; Find Journal's batches still use
  `create#`/`update#GlJournal` (`store#Batch` is Mantle's guarded one).
- "Close Period + Depends" (close the previous and child periods too) is gone with the legacy close: Mantle's
  `close#Period` closes one period after its checklist, so a year is closed month by month, then its quarters, then the
  year (sixteen dialogs). A bulk close of a year's open periods in order is left for Mantle.
- Edit Budget's lines sort by account id, not code. No Validated tick in MIGRATION-STATUS: the browser check below
  covered the journal entry and the Close dialog, not every dialog of every screen.
- Seen in the browser, the framework's: the `x` key did not open Close (a `dynamic-dialog`'s shortcut; the button
  does), and after a keep-open save the Add line form starts again showing "Required" on its emptied fields.

## Tests

- mr-mantle `test/other/AccountingBudgets.spec.js`: new feature (update#Budget with the stamp read: a stale stamp
  refused, an approved budget's period kept, a reader refused, a draft moved, a draft with month amounts and a wrong type
  refused) and another organization's budget header refused in the budget writers' feature; `test/ledger/AccountingSetup.spec.js`: new feature (the
  payroll period and tax form saved and read back, values of the wrong type refused). Both specs: 22 of 22 passed, mr-mantle feature time 3.8 s.
- mr-marble `test/LedgerRecords.spec.js` (new, regression; a Money group member who is an agent of two organizations with
  none active, the records made through Mantle's services in setupSpec): a draft's stale
  line refused and the entry posted from the review the Post dialog showed, with one html render of Edit Transaction (no
  posted-ledger tool for Money); a budget revision with a stale `lastRevisionSeqId` refused; the Close dialog's checklist
  (one html render) and the close refused CLOSE_BLOCKED naming "Unposted transactions"; preferences saved with the stamp
  and a stale page refused (the error journal kept). 4 of 4 passed, 1.1 s. After merging master, with `MoneyRecords` and
  `MarbleAccess`: 12 of 12 passed, 2.7 s of mr-marble's 5 s. `AcctgPreferenceSelfApproval.spec.js` is removed:
  the transition now goes through `store#Preferences`, whose self-approval rule is Mantle's and tested there
  (AccountingSetup), and the form does not set self approval.
- `moqui lint --screens`: no new flagged site, XSD warning or shortcut warning in the changed screens (the
  `StringUtilities` sites were there before); extension anchors 5955 against 5958.
- Browser (`moqui test mr-mantle mr-marble --spec LedgerRecords,ClientAccess --serve`, the built-in browser at 1280 px
  wide): as the spec's Money group member, Edit Transaction posted (Reverse and Correct description, no posted-ledger
  tool) and reversed with a reason, a draft's header edited in place and a line added in the keep-open dialog, a period's
  Close dialog naming the unposted entry that blocks it. The posted-ledger tools for a holder (john.doe) were checked in
  the terminal (Un-post, Force post, Edit references, Move).
- Terminal: `moqui tui --snapshot` and `--agent` at 132 x 43 and 80 x 24 on the dev data: a journal entry created, two
  lines added in the keep-open dialog, reviewed and posted; a budget revised (revision 002); preferences, a GL account
  and fiscal periods saved; the Close checklist of an open month (blocked by its dates).
