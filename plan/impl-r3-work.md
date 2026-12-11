# MR Upgrade round 3, batch `r3work`: production, projects, tasks, requests, time and expenses, tier C

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.9's and §6.12's C rows and §11's Work and expense leftovers, on branch
`mru/r3work` of mr-marble and mr-mantle. Every write goes through the rule-bearing Mantle service; the production forms carry
the render's operation key.

## What was built

**§6.9 C, backflush with a preview.** A production order whose production policy backflushes (Mantle's `runPolicy`,
`PcmBackflush`) has Backflush (`O`) on Edit Run (`template/work/ProductionOrder.xml`) for one who issues a released or running
run: the dialog is `preview#ProductionBackflush` (each line's remaining quantity, the lots and assets it issues from, what is
short, the policy and issue point, and the findings that stop it, a refused preview's reason too), and Confirm backflush posts
`backflush#ProductionMaterials` at the preview's key and the render's operation key, so a stale preview is refused
(`PREVIEW_CHANGED`) with nothing issued and a second post answers the first.

**§6.9 C, a BOM from legacy associations** (`BomServices.import#LegacyBom`, one transition in `ProductionOrder.xml`): Find BOMs'
New is a menu (New BOM, From legacy components), and a legacy run's Edit Run has Make BOM (`Q`) for the product it makes, in the
run facility's organization (D6: a legacy run's next run can be a production order). Each active `PatMfgBom` association becomes
a draft consumed line once; a component that does not go (another organization's product, no unit) is named in a warning and
left. Edit BOM names what the import left out, and Acknowledge import (`A`, `store#Bom acknowledgeImportIssues` with a reason)
lets the BOM release. A pick kit is refused by name.

**§6.12 C, requests** (Edit Request). Resolve (`C`, while the flow allows Completed): a resolution chosen from the request
resolutions (no preselected value, Unresolved left out) and a note, both required; `update#Request` (the status flow refuses a
move it lacks) and the note on the conversation (`add#RequestComment`). Make task was already there (`T`). Convert to project
(`V`): for one who manages projects (`PROJECT_MANAGE` or ADMIN, checked in the transition), a project id, its name (the request's
by default) and one of the user's organizations as vendor and owner; `create#Project` (the request's customer its client, its
description the project's) then `convert#RequestToProject`, which refuses a closed request, an RFQ and a support case, and the
project rolls back with it. It opens the new project.

**§6.12 C, rates** (Human Resources › Rates). Which rate: a person, a project or a task's id, a work type, a day, the rate type
and currency; the answer above the list gives the client and the worker rate `find#RateAmount` finds, each with why (the task's
or the project's rate, or one of no project; for the person or anyone; the work type, position and organization; its dates) and
the rule of precedence (`template/work/RateWhich.js`). Behind the checks Rates already uses: `check#RateAccess` (the client rate
to one who manages money, the worker rate to money or payroll), an employee's worker rate shown only with `PAYROLL_VIEW`
(`get#PayRateAccess`, "Set by payroll"), and only a project or task the user sees. Ending a rate (End, thru now through
`update#RateAmount`) was built in round 1 and is unchanged.

**§6.12 C, Find Project.** Each listed project's Client and Manager (its current Customer and Manager parties), Health (Over
when `get#ProjectStats` says danger, At risk on its warning, else On track), Tasks done (complete or closed of those not
cancelled) and Hours of budget (actual of the time allowed, else of the estimate), read for the row (one `get#ProjectStats` and
one party find a listed project); the queues still count in one query. The selected rows' Hold and Close (`actOnSelected`, each
in its own transaction with its result): a project the user does not see is not found, one whose status flow has no such move is
refused as Edit Project's status bar would not offer it ("it is On Hold"), one the user does not manage is refused
(`get#ProjectAccess manage`), and `update#Project` moves the rest.

**§6.12 C, tasks.** Task Summary: Labels (`b`) lists the task's labels with Remove and adds one of its organization's labels or
the shared ones, or makes a new one in the task's organization (`create#Label`, then `add#TaskLabel`; `remove#TaskLabel`);
Repeat (`Y`) sets a frequency and interval, from the due date or from completion, or stops it with no frequency
(`set#TaskRecurrence`); the fields show Labels and Repeats (`template/work/TaskLabels.js`, a series' rule for its instances
too). Who may change the task is `get#TaskAccess`'s, asked in the transitions (`WorkScreens.js requireUpdate`), since Mantle's
label and recurrence services check no user. Related: a dependency is added with its lag in working days (`add#TaskDependency
lagDays`; adding it again sets the lag), and both lists show the lag.

**§6.12 C, expenses.** My Account's expense invoices (`MyAccount/Expense/**`): the description and every line go through Mantle
(`store#ExpenseInvoice`, `store#ExpenseInvoiceItem`, new): §11's direct description write and the direct line writes are gone.
An employee with a current employment and `PEOPLE_SELF_SERVICE` gets New Expense Claim (`create#ProjectExpenseInvoice
expenseClaim`, the employer chosen, a project they work on, the purpose); a claim's lines keep a receipt each (a file on the add,
Attach or Replace on a line, the receipt read through `get#ClaimReceipt`), its band shows its stage, the decider's reason and the
lines without a receipt, and it has Submit (`S`), Withdraw (`u`, while it waits) and Cancel (`x`) as Mantle's `get#Claim`
allows. Human Resources › Expense Claims (new): `find#Claims` with the queues To decide, Waiting, Returned, Approved and All,
each counted, and the selection's Approve (`decide#Claim`, each with its result); a claim's record, Expense Claim (new, a
`context` line): the band, Approve (`a`), Return (`u`, what to correct) and Refuse (`X`, a reason) for an approver of the step
waiting at the claim's revision, its fields, and its lines with their receipts. A claim the user does not read is "not
available".

**§11, a task's create and its people.** Built in round 2: mr-mantle `1655b3d1` ("create#Task and add#WorkEffortParty checked in
Mantle by either rule", Dec 9): `WorkAccess.js requireCreate` and `requirePartyAdd`, called by `create#Task`, `create#SimpleTask`
and `add#WorkEffortParty`, with the feature "a new task and a task's parties by either rule" in `test/work/WorkTaskAccess.spec.js`.
Nothing was built for it here; WorkTaskAccess was run on this branch (8 of 8).

## What Mantle gained

- `humanres.ExpenseServices.store#ExpenseInvoice` and `store#ExpenseInvoiceItem` (`Expense.js`): an expense claim through
  `store#Claim` and `store#ClaimItem` (their rules and the receipt); a project expense invoice of no claim changed by the person
  it is from while a draft, its expense lines only (`LINE_NOT_EXPENSE` for a worker's time line, `EXPENSE_TYPE_INVALID`,
  `DESCRIPTION_REQUIRED`, `QUANTITY_INVALID`, `AMOUNT_INVALID`, `DATE_FUTURE`, `RECEIPT_CLAIM_ONLY`); another's is
  `RECORD_UNAVAILABLE`, one sent `INVOICE_LOCKED`. BOSS calls neither.

## Decided on the way

- Keys (docs/Codes-and-Keys.md): Stock and production `O` Backflush (production order), `Q` Make BOM (legacy run); `A` Acknowledge
  import (BOM, a review applied); Work `C` Resolve (request), `V` Convert to project (request), `b` Labels (task), `Y` Repeat
  (task); the fixed letters for the expense actions (`S` Submit, `u` Withdraw and Return, `x` Cancel, `a` Approve, `X` Refuse).
- Backflush is offered only where the policy backflushes (as BOSS); a manual policy's run issues line by line.
- Convert to project needs `PROJECT_MANAGE` in the transition (BOSS asks its project managers); Marble's New Project asks none, as
  before.
- Which rate is Marble's read (`RateWhich.js`) over Mantle's `find#RateAmount` and its access services, not a port of BOSS's
  `get#WhichRate`, which reads IronStone's rate rows.
- A receipt is a claim line's: Mantle's `ExpenseClaimItem` keeps it; a contractor's project expense invoice (no claim) has none.
- The People expense permissions (`PEOPLE_SELF_SERVICE`, `PEOPLE_TEAM_VIEW`, `PEOPLE_REQUEST_APPROVE`, `PEOPLE_EXPENSE_MANAGE`) are
  granted to Full and Work (and the deprecated Admin, in step), in the seed file `ZmeMarbleErpSetupPermissionData.xml`; the
  other groups' users make no claims in My Account. A decision to confirm.

## Left

- Expense claims: a claim's approval steps and its approvers are not shown (Mantle's `approval` summary), nor advances, the
  evidence bundle and Read receipt (`read#Receipt`); HR's acting for an employee (a claim made for them) is not offered.
- Find Project: Health, Tasks done and Hours of budget are not sortable or filterable (read for the row).
- Labels: the organization's labels are not managed on a screen of their own (rename, color, merge).
- Edit BOM's Acknowledge import was checked by its transition, not in the terminal (no demo BOM has import issues).

## Tests

- mr-marble `test/ProductionTierC.spec.js` (new, regression, as a non-ADMIN MarbleErpMake user with authorization on, no render):
  a BOM from legacy associations through the facility's organization (the organization's component a change, another
  organization's named and left, then acknowledged); a backflush at its preview's key (a stale key refused with nothing issued,
  issued once, a retry nothing more). 2 of 2, 0.23 s.
- mr-marble `test/WorkTierC.spec.js` (new, regression, non-ADMIN users, no render): Resolve (no resolution refused, then
  completed with its note), Convert to project (refused without `PROJECT_MANAGE`, made with it); Which rate (the project's
  client rate and why for one who manages money, refused to one who does not); Find Project's selected Hold (another
  organization's not found, the manager's held); a task's label made in its organization and added (another organization's user
  refused), its repeat rule, a dependency's lag; My Account's claim made, described, given a line and submitted through Mantle,
  and Human Resources' Approve of it refused by Mantle to an expense manager who is not its approver. 5 of 5, 0.72 s.
- mr-marble `test/WorkProjects.spec.js`: its one html render of Find Project also checks a project's client and health.
- mr-mantle `test/humanres/ExpenseInvoiceSubmit.spec.js`: a feature for `store#ExpenseInvoice` and `store#ExpenseInvoiceItem`.
  2 of 2. `test/work/WorkTaskAccess.spec.js` (row 7): 8 of 8.
- The whole mr-marble regression suite (`./moq test mr-marble --release --nobuild`, with the mr-boss worktree, the machine loaded by
  the other batches): 180 of 180, 23.2 s of feature time against the 22 s budget, over it (it was 20.8 s after wave 1). In that
  run WorkTierC took 0.62 s and ProductionTierC about 0.23 s, over the 0.4 s this batch was given. Rerun after the last fixes:
  StockRecords, ProductionTierC, WorkTierC, WorkProjects, MarbleAccess, MyAccountRecords, 35 of 35. mr-mantle ExpenseClaims,
  PayObligations, WorkPlanToCashBasicFlow, ExpenseInvoiceSubmit: 81 of 81.
- `moqui lint --screens` against the branch's base: nothing of Marble's in the TUI worklist, the XSD or the shortcut warnings;
  the extension anchors differ by line numbers and a few new unnamed containers.
- Looked at in `moqui tui --snapshot` (this worktree's demo data, a backflush policy and a legacy run added for it): as
  `marble.work`, Find Project at 132 × 43 (Client, Manager, Health; Hold and Close), Edit Request (Resolve and Convert to project
  dialogs, 80 × 24), Task Summary (Labels and Repeat dialogs, 80 × 24; the Labels and Repeats fields), Related (the lag columns),
  Rates' Which rate answered, Expense Claims (queues, Approve), Expense Claim refused as not available, My Account's expenses; as
  `marble.make`, Find BOMs' New menu, Edit Run of a production order with Backflush and its preview at 80 × 24, and a legacy
  run's Make BOM dialog.
