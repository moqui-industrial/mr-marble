# MR Upgrade round 3, batch `r3work`: production, projects, tasks, requests, time and expenses, tier C

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.9's and §6.12's C rows and §11's Work and expense leftovers, on branch
`mru/r3work` of mr-marble and mr-mantle. Every write goes through the rule-bearing Mantle service; the production forms carry
the render's operation key.

## What was built

**§6.9 C, backflush with a preview.** A production order whose production policy backflushes (Mantle's `runPolicy`,
`PcmBackflush`) has Backflush (`O`) on Edit Run (`template/work/ProductionOrder.xml`) for one who issues a released or running
run: the dialog (`Run/EditRun/BackflushPreview.xml`, a `dynamic-dialog`, so the preview is read when it opens, not on every
render) is `preview#ProductionBackflush` (each line's remaining quantity, the lots and assets it issues from, what is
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
(`P`): for one who manages projects (`PROJECT_MANAGE` or ADMIN, checked in the transition), a project id, its name (the request's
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
when `get#ProjectStats` says danger, At risk on its warning, else On track; blank when it cannot be read), Tasks done (complete or
closed of those not cancelled; blank for a client contact) and Hours of budget (actual of the time allowed, else of the
estimate), read once for the page's projects (`template/work/ProjectFigures.js`: the projects, their parties and their task
counts in three queries, and `get#ProjectStats` given each project and `withTaskCounts` false, which reads nothing); the queues
still count in one query. The selected rows' Hold and Close (`actOnSelected`, each
in its own transaction with its result): a project the user does not see is not found, one whose status flow has no such move is
refused as Edit Project's status bar would not offer it ("it is On Hold"), one the user does not manage is refused
(`get#ProjectAccess manage`), and `update#Project` moves the rest.

**§6.12 C, tasks.** Task Summary: Labels (`b`) lists the task's labels with Remove and adds one of its organization's labels or
the shared ones, or makes a new one in the task's organization (`create#Label`, then `add#TaskLabel`; `remove#TaskLabel`);
Repeat (`Y`) sets a frequency and interval, from the due date or from completion, or stops it with no frequency
(`set#TaskRecurrence`); the fields show Labels and Repeats (`template/work/TaskLabels.js`, a series' rule for its instances
too). Who may change the task is Mantle's: `add#`/`remove#TaskLabel` and `set#TaskRecurrence` now ask `WorkAccess.js
requireChange` as the dependency services do; a label made for a refused task goes back with the refusal. Related: a dependency is added with its lag in working days (`add#TaskDependency
lagDays`; adding it again sets the lag), and both lists show the lag.

**§6.12 C, expenses.** My Account's expense invoices (`MyAccount/Expense/**`): the description and every expense line go through
Mantle (`store#ExpenseInvoice`, `store#ExpenseInvoiceItem`, new): §11's direct description write and the direct line writes are
gone. A line of another kind (the time Invoice Time bills) is shown read only with no Delete, and Update leaves it out
(`template/work/ExpenseLines.js`); a contractor with a wrong time line corrects the time entry and makes the invoice again (Cancel
the draft, then Invoice Time), as the time is billed from its entries.
An employee with a current employment and `PEOPLE_SELF_SERVICE` gets New Expense Claim (`create#ProjectExpenseInvoice
expenseClaim`, the employer chosen, a project they work on, the purpose); a claim's lines keep a receipt each (a file on the add,
Attach or Replace on a line, the receipt read through `get#ClaimReceipt`), its band shows its stage, the decider's reason and the
lines without a receipt, the list each claim's stage as `find#Claims` words it, and it has Submit (`S`), Withdraw (`u`, while it waits) and Cancel (`x`) as Mantle's `get#Claim`
allows. Human Resources › Expense Claims (new): `find#Claims` with the queues To decide, Waiting, Returned, Approved and All,
each counted (no count when the find is refused, and the refusal shown), and the selection's Approve (`decide#Claim`, each with its result); a claim's record, Expense Claim (new, a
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
  `RECORD_UNAVAILABLE`, one sent `INVOICE_LOCKED`. A claim line keeps its tax through it (My Account shows none); store#ClaimItem's
  own empty tax still clears it, as BOSS's line form sends it. BOSS calls neither.
- `TaskServices.add#TaskLabel`, `remove#TaskLabel` and `set#TaskRecurrence` check the user (`WorkAccess.js requireChange`: one who
  may update the task, a Mantle service beneath passes). BOSS's callers (`ironstone.projects.WorkItemServices`, Commons'
  stop-repeating) ask `get#TaskAccess` first; their specs pass.
- `ProjectServices.get#ProjectStats` takes `withTaskCounts` (default true): false counts no tasks, for a list that counts its page's.

## Decided on the way

- Keys (docs/Codes-and-Keys.md): Stock and production `O` Backflush (production order), `Q` Make BOM (legacy run); `A` Acknowledge
  import (BOM, a review applied); Work `C` Resolve (request), `P` Convert to project (request; `V` is r3reports' Restore version), `b` Labels (task), `Y` Repeat
  (task); the fixed letters for the expense actions (`S` Submit, `u` Withdraw and Return, `x` Cancel, `a` Approve, `X` Refuse).
- Backflush is offered only where the policy backflushes (as BOSS); a manual policy's run issues line by line.
- Convert to project needs `PROJECT_MANAGE` in the transition (BOSS asks its project managers); Marble's New Project asks none, as
  before.
- Which rate is Marble's read (`RateWhich.js`) over Mantle's `find#RateAmount` and its access services, not a port of BOSS's
  `get#WhichRate`, which reads IronStone's rate rows.
- A receipt is a claim line's: Mantle's `ExpenseClaimItem` keeps it; a contractor's project expense invoice (no claim) has none.
- The People expense permissions: `PEOPLE_SELF_SERVICE`, `PEOPLE_TEAM_VIEW` and `PEOPLE_REQUEST_APPROVE` to Full and Work,
  `PEOPLE_EXPENSE_MANAGE` (every claim of the employers, their receipts, others' drafts; HR's and payables' in BOSS) to Full alone
  (the orchestrator's call), the deprecated Admin in step with Full, in the seed file `ZmeMarbleErpSetupPermissionData.xml`. A Work
  user's Expense Claims are their own, their reports' and those waiting for them. The other groups' users make no claims in My
  Account.
- A claim line's tax is kept in `store#ExpenseInvoiceItem`, not in `store#ClaimItem`: a parameter not sent reaches the service as
  null, the same as BOSS's empty tax field, which clears the tax.

## Left

- `PEOPLE_EXPENSE_MANAGE` for Money (payables), for the user to decide.
- Neither a contractor's expense invoice nor its lines take a stamp, so a stale edit of them is not refused (Mantle's
  services take none).
- My Account's list words the stages of the user's newest 200 claims.
- Expense claims: a claim's approval steps and its approvers are not shown (Mantle's `approval` summary), nor advances, the
  evidence bundle and Read receipt (`read#Receipt`); HR's acting for an employee (a claim made for them) is not offered.
- Find Project: Health, Tasks done and Hours of budget are not sortable or filterable (read for the row).
- Labels: the organization's labels are not managed on a screen of their own (rename, color, merge).
- Edit BOM's Acknowledge import was checked by its transition, not in the terminal (no demo BOM has import issues).

## Tests

- mr-marble `test/ProductionTierC.spec.js` (regression, StockRecords' MarbleErpMake user, organization and FIN's released BOM through
  `dependsOn`, no render): a BOM from legacy associations through the facility's organization (the organization's component a
  change, another organization's named and left, then acknowledged); a backflush from Edit Run's dialog at its preview's key. The
  stale preview and the retry are mr-mantle ProductionMaterials'. 2 of 2.
- mr-marble `test/WorkTierC.spec.js` (regression, no render): Resolve (no resolution refused, then completed with its note),
  Convert to project (refused without `PROJECT_MANAGE`, made with it); a Work user's Which rate (the project's client rate and why),
  Hold of their project, a task's label made in its organization, its repeat rule and a dependency's lag, and My Account's Update of
  a contractor's expense line beside a time line (the line saved, the time line left). 2 of 2.
- mr-marble `test/WorkProjects.spec.js`: its one html render of Find Project also checks a project's client and health.
- mr-mantle: `test/humanres/ExpenseInvoiceSubmit.spec.js` 3 of 3 (the claim branch: a stale revision, another's description and
  line, a page as receipt refused through the delegation, the tax kept, and a contractor's receipt refused, `RECEIPT_CLAIM_ONLY`);
  `test/work/WorkTaskAccess.spec.js` 9 of 9 (a task's labels and rule refused to one who may not change it); `WorkProjectServices`
  (`withTaskCounts`), `WorkProjectReports`, `ExpenseClaims`: with the two, 37 of 37.
- mr-boss (worktree detached at master): Tasks, WorkItems, WorkItemDetail, ProjectsSettings (the label and repeat callers) 47 of 47;
  Reports (`get#ProjectStats`) 7 of 7.
- The whole mr-marble regression suite (`./moq test mr-marble --release --nobuild`, the machine loaded by the other batches): 177 of
  177, 23.2 s of feature time against the 22 s budget, as before the cuts. This batch's specs: WorkTierC 0.30 s, ProductionTierC
  0.11 s (0.41 s); WorkProjects 1.00 s and StockRecords 1.50 s as before.
- `moqui lint --screens` against the branch's base: nothing of Marble's in the TUI worklist, the XSD or the shortcut warnings;
  one more unnamed container among the extension anchors (5752 of 5751), the rest line numbers.
- Looked at in `moqui tui --snapshot` (this worktree's demo data, with a backflush policy, a legacy run and a contractor's expense
  invoice added for it): as `marble.work`, Find Project at 132 × 43 (Client, Manager, Health; Hold and Close; one read for the
  page's 7 projects), Edit Request (Resolve and Convert to project dialogs, 80 × 24), Task Summary (Labels and Repeat dialogs,
  80 × 24), Related (the lag columns), Rates' Which rate answered, Expense Claims, a refused Expense Claim, My Account's expense
  lines (the time line read only, no Delete); as `marble.make`, Find BOMs' New menu, Edit Run's Backflush dialog loaded with its
  preview at 80 × 24, and a legacy run's Make BOM dialog.

## After review

1. My Account's Update skips a line that is not an expense, which shows read only with no Delete (WorkTierC's contractor row).
2. `PEOPLE_EXPENSE_MANAGE` is Full's (and Admin's) alone; Work keeps self-service, team view and request approval.
3. A claim line's tax is kept when My Account sends none (in `store#ExpenseInvoiceItem`; see Decided).
4. The claim branch of the two Mantle services and `RECEIPT_CLAIM_ONLY` are specified in Mantle; WorkTierC's claim posts are gone.
5. The label and repeat services check the user in Mantle; Marble's `requireUpdate` calls are gone and the refusal is WorkTaskAccess'.
6. Find Project's figures are read once a page, a failure blank (`ProjectFigures.js`, `get#ProjectStats withTaskCounts`).
7. Convert to project is `P`.
- The budget cuts: WorkTierC and ProductionTierC from 0.85 s to 0.41 s; ProductionTierC reuses StockRecords' chain.
- Nits: Expense Claims' counts are blank when the find is refused (they were: a refusal has no count); My Account takes the stage
  words from `find#Claims`; the backflush preview loads with its dialog.
