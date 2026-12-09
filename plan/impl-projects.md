# MR Upgrade phase 5, batch `projects`: projects, tasks, requests, time

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.1 (Tasks, Rates, Project and time visibility), §6.12 B, §6.14 (the project and
task access checks and the project invoice to Mantle), D5 (My Account's tasks and time), D13 (Find Task's views), the ADMIN-only
branches [impl-access.md](impl-access.md) left to the Work wave, and the §5.4 record pass on Task Summary, Edit Project and Edit
Request, on branch `mru/projects` of mr-marble, mr-mantle and mr-boss.

## What was built

**Mantle** (mr-mantle):

- **Moved from IronStone (§6.14).** `work/TaskServices.get#TaskAccess`, `work/ProjectServices.get#ProjectAccess` and a new
  `work/ProjectBillingServices.xml` with `check#Money`, `check#RateAccess` and `create#ProjectInvoice`, their rules unchanged
  but for two names: BOSS's group check `isInGroup('BOSS_PROJECT_MANAGER')` is the new permission `PROJECT_MANAGE`, and
  `HiddenItems.shown` is Mantle's own `SmithyIssueServices.check#TaskHidden`, which it called.
- **The generic task writes check the user** (`work/WorkAccess.js` `requireChange`): `set#TaskStatus`, `update#Task`,
  `move#Task`, `add#` and `remove#TaskDependency` ask `get#TaskAccess` need update (by the project's rule when the task has
  one), `replace#WorkEffortParty` the same for a task and `get#ProjectAccess` need manage for a project. Only a user's call
  is checked: authorization off, no user, or a Mantle service beneath on the artifact stack (a recurring task, a checklist, a
  closed issue, the timer) passes, as `PostingGuard.requirePostedEdit` does. A rate (`humanres/RateServices` `create#` and
  `update#RateAmount`) for a client or a contractor needs `check#Money` the same way (`requireMoney`); an employee's pay rate
  keeps its `PAYROLL_EDIT` rule.
- **Permissions** (`data/10-seed/Collaboration.xml`, seed, granted to ADMIN): `PROJECT_VIEW_ALL` (every project of the user's
  organizations whatever its visibility, `get#VisibleProjectInfo`; ADMIN's `allProjects` stays across all organizations, as
  impl-access keeps the `*_ALL_ORGANIZATIONS` scopes ADMIN's), `PROJECT_MANAGE` (manages the projects the user sees, in
  `get#ProjectAccess`, `get#TaskAccess` and `find#TimeEntries`' managed time), `RECORD_NOTE_ADMIN` (another user's note
  changed, comment deleted: `RequestServices.check#RequestComment` and Marble's note boxes).
- **Another person's timer** (`TimesheetServices.get#TimerAccess`, asked by `get#Timer` and `stop#Timer` in place of ADMIN):
  ADMIN, an approver of the person's week (`get#TimesheetAccess`), or a holder of `TIMESHEET_APPROVE` who works for the
  organization whose policy is the person's (`get#AnyApproverScope`, whatever the policy).
- **`humanres/ExpenseServices.submit#ExpenseInvoice`**: a person's own expense invoice submitted or cancelled. A claim goes
  through `submit#Claim` or `decide#Claim` cancel; a project expense invoice of no claim (what My Account makes) by the person
  it is from while a draft, Incoming to Received (total above zero) or Cancelled. An employee has no `PAYABLE_EDIT` for
  `request#PayableApproval`; finance takes it from Received.

**BOSS** (mr-boss): every caller of the five moved services (screens, service files, `HiddenItems.js`, specs) names Mantle's;
the IronStone copies are removed, no delegates. `BOSS_PROJECT_MANAGER` is granted `PROJECT_MANAGE` with its registry row in a
new seed file (`BossSetupData16ProjectsMantleAccess.xml`), so a database made before keeps its managers' reach. The security
map's line on project access names the move.

**Marble** (mr-marble):

- **Visibility (§6.1).** `template/work/WorkScreens.js` reads `get#VisibleProjectInfo` once a render: Find Project lists and
  counts only the visible projects, Find Task applies the task rule (a visible project or none, a Restricted item only for its
  parties and the project's managers, never a hidden one) to its list and queue counts (`WorkQueues.taskFind` takes the
  condition), and every project drop-down of the task, request, rate and time screens lists the visible ones. `Project.xml`
  refuses a project the user does not see on every screen and transition under it (`RECORD_UNAVAILABLE`).
- **Find Task (§6.12, D13).** A quick-add row (name, project, due, priority, mine; `create#Task`, the cursor back on the name);
  due and priority edited in the row (`update#Task`); the selected rows' Assign (`replace#WorkEffortParty`), Status
  (`set#TaskStatus`) and Update (`update#Task`), each with its result; the New Task dialog stays open (F7). Board by status
  (a move is `set#TaskStatus`), calendar by due date (`update#Task`) and tree by parent (`move#Task`) as `views`; the list opens.
- **Task Summary (§5.4).** Header band (id, status, project, assignees, due, priority), the flow's `status-bar` with its next
  statuses (`set#TaskStatus`, no confirmation), one action row with keys: Assign to me `m`, Reassign `A`, Set due `D`, Move to
  project `M`, timer `t` (start here or stop, one running for each person), Clock in `w`, Edit `E`, Clone `y`
  (`clone#WorkEffort`), To request `Q` (`create#Request`, `link#RequestRecord`). Fields as text; name, description and
  resolution edited in place through `update#Task` for one who may change the task (read only otherwise); Comments stay in a
  peek; the side boxes closed under one summary line. Assignments and relations go through `add#WorkEffortParty` and
  `add#`/`remove#TaskDependency`; a relation of another type, and an assignment's own fields, after `get#TaskAccess`.
- **Projects.** Edit Project: band (id, status, vendor → client, due, hours of budget), `status-bar` (`update#Project`),
  Tasks and Time and billing `i`, Clone `y`; its writes and its parties' (`add#WorkEffortParty`) need `get#ProjectAccess`
  manage. Project Time Entries: lists This week, Unbilled, Not on a task, All through `find#TimeEntries` (rates only for those
  who manage money, an employee's pay only with `PAYROLL_VIEW`), selected-row Move to a task, Billable, Rate type
  (`store#TimeEntry`), and Bill project `i`: the approved billable time ticked, the time with no rate left out and counted,
  the milestone shares due, an open draft to add to, through `create#ProjectInvoice`. The worker invoice dialog is kept.
- **Rates and time.** Rates: `RateServices.create#`/`update#RateAmount`; Delete is End (thru now); only the purposes
  `check#RateAccess` gives and no employee's pay rate without `PAYROLL_VIEW`. Party Time and Edit Time Entry show the client
  rates to one who manages money and an employee's worker rate only with `PAYROLL_VIEW`.
- **Requests.** Find Request's triage: Accept, Assign (`replace#RequestParty`), Priority (`update#Request`), Make task
  (`make#RequestWorkItem`, into a project the user works in), Cancel with a reason (the reason a comment). Edit Request:
  band, `status-bar` (`update#Request`), Assign to me `m`, Make task `T`; Assignee and Customer through `replace#RequestParty`;
  side boxes closed with counts.
- **ADMIN-only branches.** `get#VisibleProjectInfo` (`PROJECT_VIEW_ALL`), the timers (`get#TimerAccess`), Edit Party's and Edit
  Request's notes (`RECORD_NOTE_ADMIN`, the transitions now check it too; a comment's Edit is its author's, as
  `update#RequestComment` always was). Full and Work hold `PROJECT_VIEW_ALL` and
  `PROJECT_MANAGE`, Full `RECORD_NOTE_ADMIN` (in the seed file `ZmeMarbleErpSetupPermissionData.xml`, so a database made before gets them).
- **My Account (D5).** Task Detail: `update#Task`, the status through `set#TaskStatus`, assignments through
  `add#WorkEffortParty` after `get#TaskAccess`, the timer `t`. Time: the timer `t`. Expense invoice: Submit and Cancel through
  `submit#ExpenseInvoice` in place of the status write.

**After review** (same day): a task of no project is changed by ADMIN and by a holder of `PROJECT_MANAGE` of its organization
too, by `get#TaskAccess`'s projects rule, which Mantle's own checks (`WorkAccess.js`) and Marble now always ask; IronStone
Commons' own rule (`app` commons: a person's own tasks, owner and assignees) is unchanged; `Task.xml` refuses a task the user may not see
(`get#TaskAccess` view) and `Project.xml` a milestone of a project the user does not see; another's timer by
`TIMESHEET_APPROVE` only under the policy any (SEC-BOS-97); the Marble grants are in the seed file
`ZmeMarbleErpSetupPermissionData.xml`; BOSS's "blocks" link keeps Mantle's stricter rule (the other item's schedule changes)
with its own refusal; `submit#ExpenseInvoice` applies `change#InvoiceState`'s closed-period and accounting-lock checks; Find
Task's unused unassign transition is gone; Edit Time Entry's client rates follow `check#Money`; Task Detail lets a user add
themself as a Watcher with view rights only; BOSS's new-project Add rate shows only to one who manages money.

## Decisions

- **Org-scoped "all projects".** Full and Work get every project of their organizations, not ADMIN's every project, for the
  same reason impl-access leaves the `*_ALL_ORGANIZATIONS` scopes to ADMIN.
- **The check is at the service, by the stack.** A caller-supplied flag would be posted from a screen; the stack is not.
- **No delegates in BOSS**: all callers were rewritten, so nothing calls the IronStone names.
- **`update#Task` is checked too** (the brief named three verbs): Marble's in-row edits, Edit Task and the calendar call it.
- **Stale guards**: `update#Task`, `set#TaskStatus` and `store#TimeEntry` take none in Mantle; none was added. No service of
  this batch posts stock or money (the project invoice is a draft), so no operation key.

## Left

- `create#Task` and `add#WorkEffortParty` check no access in Mantle (a watcher adds themself; BOSS's `check#Project` guards its
  creates); Marble's quick-add takes a visible project only.
- Party Time lists a person's entries by an entity find, not `find#TimeEntries`; only its rates are guarded.
- Project Summary keeps its browser-only bars; no cross-project unbilled queue (the per-project Unbilled list and the bill line).
- Request Resolve and Convert to project (C), rates' which-rate (C), task labels and repeat (C).
- Checked in the terminal at 132x43 and 80x24 as john.doe (Find Task, Task Summary, Edit Project, Project Time Entries, Find
  and Edit Request, Rates); not in the browser, nor as a MarbleErpWork user beyond the spec.

## Tests

- mr-mantle `test/work/WorkTaskAccess.spec.js` (new, 6 features, about 1.9 s): `PROJECT_VIEW_ALL` holder and non-holder and
  another organization's; `set#TaskStatus` and `update#Task` by a member, a `PROJECT_MANAGE` holder and refused to others;
  `replace#WorkEffortParty` on a project by its manager only; `add#TaskDependency` refused to a non-member; another's timer
  stopped by an approver of the organization, refused to a colleague and another organization's approver; `check#Money`,
  `check#RateAccess` and `create#ProjectInvoice` holder and non-holder.
- mr-marble `test/WorkProjects.spec.js` (new, 4 features, about 0.85 s): Find Project's condition and the project guard; Find
  Task's selected status; Task Summary's timer; the bill dialog (one html render) and its invoice. `FindWorkQueues` takes the
  task condition.
- mr-mantle `test/humanres/ExpenseInvoiceSubmit.spec.js` (new, 1 feature, 0.5 s): `submit#ExpenseInvoice`.
- Runs (release binary, Dec 9, the machine loaded): mr-marble `WorkProjects`, `FindWorkQueues`, `MarbleAccess`,
  `ProjectSummarySource`, `RecordPeek`, `MyAccountRecords`, `MyAccountUpdate`, `EditPartySecurity`, `ClientAccess`,
  `ListAccess`, `RecordCodes`, `AppRootLinks`, `RecordScreenScope`, `ListPresets`, `CreateDialogValues`: 43 of 43 (6.9 s of
  features, over the 5 s budget under load); mr-mantle, the work, people, smithy, request and order specs that call the
  changed services with `WorkTaskAccess`: 205 of 205; `ExpenseInvoiceSubmit` 1 of 1; mr-boss, the Projects, Commons,
  Manufacturing, Maintenance and People specs: 192 of 192; the changed acceptance fixture `CommonsClientFixtures` alone, 6 of 6.
- `moqui lint --screens` against the branch's base: no new finding (fewer extension anchors; the timer's two keys were made one).
