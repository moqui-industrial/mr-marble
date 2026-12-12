# Marble ERP — UI review: Work

Project, Task, Request, HumanRes, Wiki and Survey, under `/qapps/marble`. The inventory and activities were checked against
mr-marble `7630ed35` on December 11, 2026. The [guide](ui-review-guide.md) holds the method, instance, criteria and
templates; this file holds Work's activities, inventory, coverage and findings.

## 1. Scope and setup

[Setup](ui-review-setup.md) owns Party, where a person's time, projects, tasks and requests are also listed, and the HR
dashboard's Employees link lands. [My Account](ui-review-my-account.md) owns a person's own tasks, time and expense
claims: MYA-06 makes four claims, WRK-12 decides two on Expense Claims and MYA-08 the other two from the notifications.
[Shell](ui-review-shell.md) owns the quick create and the palette that make and open projects, tasks and requests.

- **Actor.** `marble.work` (`MarbleErpWork`): Work's screens; `TIMESHEET_APPROVE`, `TIME_ENTRY_RATE`,
  `ALLOCATION_APPROVE`, `MILESTONE_APPROVE`, `WORKING_HOURS_EDIT`, `PAYROLL_VIEW`, `PAYROLL_EDIT`, `RECEIVABLE_EDIT`;
  `PROJECT_VIEW_ALL` and `PROJECT_MANAGE` over Ziziwork's organizations; `PEOPLE_SELF_SERVICE`, `PEOPLE_TEAM_VIEW`,
  `PEOPLE_REQUEST_APPROVE`; no Party grant ([groups](../data/ZmeMarbleErpSetupGroupsData.xml),
  [permissions](../data/ZmeMarbleErpSetupPermissionData.xml)).
- **Other actors.** `marble.full` (every claim through `PEOPLE_EXPENSE_MANAGE`, Party). Prepare as `john.doe`, before any
  claim is submitted: add Mantle's demo employees `joe.developer` and `bob.developer` (Ziziwork Services, password
  `moqui`; BOSS's demo makes Bob Joe's manager, `BOSS_DEMO_MGR_JD`) to `MarbleErpWork`, so Bob holds
  `PEOPLE_REQUEST_APPROVE` when Joe's claims route to him (no approval rule covers them, so the step is the manager's). For
  the refusals no demo group shows, prepare two users of Ziziwork Services: one in a group like WorkTierC's
  `SPEC_WT_TRIAGE_G` (`MarbleErpAll` always, no `PROJECT_MANAGE`, [WorkTierC](../test/WorkTierC.spec.js)), and one in a
  group with `SimpleScreensHumanRes` and `TIME_ENTRY_RATE` but no `PAYROLL_VIEW`.
- **Records.** BOSS's demo projects of Ziziwork Services ([30Projects](../../mr-boss/data/demo/30Projects.xml),
  [33ProjectTime](../../mr-boss/data/demo/33ProjectTime.xml), [34ProjectBilling](../../mr-boss/data/demo/34ProjectBilling.xml)):
  `IRON` (IronStone Projects, its tasks `IRON-1` to `IRON-14`, milestones, releases and sprints), `ACME` (Acme customer
  portal, client rates 135 then 150), `ACMEAPP`, `BLUTH`, `HIRE`, the template `TPLWEB` and `SUPP` (the support desk, with
  Joe's approved week on a draft client invoice and the rest of its time unbilled); the requests `BOSS_DEMO_PREQ_ACME1`,
  `_ACME2`, `_IRON1` and `_TRIAGE` ([32ProjectRequests](../../mr-boss/data/demo/32ProjectRequests.xml)); another
  organization's project `TEST` (Test Vendor's, with `TEST-001`) and the completed request "Test Request 1", which Work
  sees, as requests are not scoped by organization
  ([WorkPlanToCashBasicFlow](../../mr-mantle/test/work/WorkPlanToCashBasicFlow.spec.js)); the wiki spaces `ZZW_RETAIL`,
  `ZZWR_TMP` and `PLANS_MANTLE` (update restricted); the survey `BOSS_MKT_FORM_VISIT` with two responses
  ([80Marketing](../../mr-boss/data/demo/80Marketing.xml)). Activities that close, convert or delete take disposable records,
  named in each.
- **Fixtures and references.** [WorkProjects](../test/WorkProjects.spec.js) (a project, time with and without a rate, a
  member without money rights), [WorkTierC](../test/WorkTierC.spec.js), [FindWorkQueues](../test/FindWorkQueues.spec.js),
  [WikiPage](../test/WikiPage.spec.js), [GitScreens](../test/acceptance/GitScreens.spec.js) (project `GITS` with a
  database repository).

## 2. Activities

### WRK-01 — Read the projects' health and hold or close from Find Project

- **Start.** `marble.work`, no active organization; `BLUTH` In Progress; a disposable project made with New Project for
  Close.
- **Actions.** Project opens Find Project. Read the queues Active, On hold, Unbilled and To bill with their counts, and
  each row's Client, Manager, Health, Tasks done and Hours of budget. Quick filter `acme`. Select `BLUTH` and Hold; open On
  hold, then release it from Edit Project's status bar. Move the disposable project to Complete on its status bar, then
  select it and Close.
- **Expected result.** One line a row; the figures read once for the page; each selected row reports its own result;
  `BLUTH` moves to On hold and back, the disposable project to Closed.
- **Recovery.** Close the disposable project while still In Planning: refused ("it is In Planning"; the flow closes only
  from Complete). Hold `BLUTH` again while held: refused ("it is On Hold"). `HIRE` (In Planning, no Hold in its flow):
  refused by name. `pj TEST` and `Project/EditProject?rootWorkEffortId=TEST`: nothing found, "Project TEST is not
  available". The figures are not sortable or filterable (§4).
- **Keys.** `g j`, Up and Down, Space, the selection bar's Hold and Close, Enter opens the row, `[` and `]` across the page.
- **Terminal.** Find Project at 132 × 43: queues, figures, selection buttons after the list; 80 × 24: the first columns
  and Shift+Right.

### WRK-02 — Set up a project from its template and staff it

- **Start.** `marble.work`; template `TPLWEB` (Client web site); `ORG_ACME` as client.
- **Actions.** Find Project's New Project, then on `TPLWEB` Clone Project (`y`). On the copy's Edit Project read the band
  (id, status, vendor and client, due, hours of budget) and move the status bar to In Progress. Edit Users: Add User
  Assignment for Joe Developer. Edit Milestones: Create Milestone, open its Milestone Summary. Edit Wiki Pages: Add Wiki
  Page. Open Project Summary and Progress Report.
- **Expected result.** The copy carries the template's tasks and milestone and is not a template; the assignment, the
  milestone and the page are listed on reload; Project Summary's percents and budgets read as numbers.
- **Recovery.** An assignment with no role refused; a milestone with no name refused; Project Summary of a project with no
  estimates shows no bars, not an error.
- **Keys.** `y`, the status bar's keys, `i` to Time and billing, each dialog's first field and Enter, Esc.
- **Terminal.** Edit Project and Project Summary at 132 × 43 (the bars' terminal text); the clone dialog at 80 × 24.

### WRK-03 — Bill a project from its time

- **Start.** `marble.work`; `SUPP`: Joe's approved week already on BOSS's draft client invoice, his last week waiting,
  Bob's returned, this week open. For a new bill, prepare an approved timesheet on `SUPP` with one rated entry and one
  without a rate, as [WorkProjects](../test/WorkProjects.spec.js)' fixture does.
- **Actions.** Find Project's Unbilled and To bill queues, Unbilled and Ready hours, the row's Bill link. On Project Time
  Entries read This week, Unbilled, Not on a task and All; select an entry and Move it to a task, Billable No, Rate type.
  Bill project (`i`): the ticked approved time, the entry without a rate not offered but counted ("1 without a rate, left
  out"); choose BOSS's open draft in Add to draft; Create invoice. Open the Worker invoice dialog and close it.
- **Expected result.** BOSS's draft client invoice gains the ticked entries (with no draft chosen, a new draft is made);
  the entry without a rate keeps no invoice; the queue counts drop on reload.
- **Recovery.** Create invoice a second time from the same dialog: refused, "Not approved time to invoice: <ids>", nothing
  added (the wording, for time already invoiced, is a P3 candidate). The "have no client rate" refusal comes only from a
  hand-made post naming the unrated entry. The invoice itself is Money's.
- **Keys.** `g j`, the queue links, `i`, Space and the selection bar, Esc.
- **Terminal.** Project Time Entries at 132 × 43 with the bill dialog; the lists at 80 × 24.

### WRK-04 — Keep a project's code: repositories, commits and a task's source

- **Start.** `marble.work`; `git` on the review machine; `IRON`.
- **Actions.** Edit Repositories: New Repository (a database repository), then Add Repository on another project. Commit a
  change whose message names `IRON-8`, as [GitScreens](../test/acceptance/GitScreens.spec.js) does; open the commit (Git
  Commit). On `IRON-8`'s Source: Add Commit, Add Branch or Tag.
- **Expected result.** The commit links its task both ways and Project Summary lists it; Git Commit shows the diff in
  each render mode.
- **Recovery.** A repository name already used refused; a commit id that does not exist answers not found. Without
  `git` the activity is blocked: record it.
- **Keys.** The dialogs' first field and Enter; Back to the project.
- **Terminal.** Git Commit at 132 × 43 (its tui template); Edit Repositories at 80 × 24.

### WRK-05 — Work the task queues and add tasks quickly

- **Start.** `marble.work`; `ACME` and `IRON` tasks.
- **Actions.** Task opens Find Task: Assigned to me, Unassigned, Due this week, Overdue with counts. The quick-add row:
  three tasks in `ACME` with due and priority, Enter after each. Change a due date and a priority in the row. Select two
  and Assign to Joe Developer, Status, Update. Open a task in the peek at 1280 px and walk Up and Down. New Task
  dialog stays open for a second task.
- **Expected result.** The cursor returns to the name after each add; in-row edits save; each selected row reports its
  result; the totals row adds the hours.
- **Recovery.** A quick-add with no name refused; `TEST-001`'s Task Summary: "Task TEST-001 is not available"; a selected
  status the flow does not allow refused for that row only.
- **Keys.** `g t`, Tab into the entry row, Enter, `e` on a row, Space, `f`, `[` and `]`.
- **Terminal.** Find Task at 132 × 43 with the quick-add row and selection; 80 × 24.

### WRK-06 — Plan tasks on the board, calendar and tree

- **Start.** `marble.work`; the tasks of WRK-05.
- **Actions.** Find Task opens as the list. Switch to the board (by status) and move a card to In Progress; the calendar
  (by due date) and move a task to another day; the tree (by parent) and move `IRON-10` under `IRON-8`. Back to the list.
- **Expected result.** Each move is the task's status, due date or parent, the same as Task Summary shows after reload;
  the list is what opens next time (D13).
- **Recovery.** A board move the flow refuses snaps back with the reason; a tree move under its own child refused.
- **Keys.** The view switch, list keys in the list view; drags are mouse-only, record what the keyboard offers.
- **Terminal.** The views at 132 × 43 (the calendar's terminal text, the tree's rows); the board at 80 × 24.

### WRK-07 — Take a task through its status, people and timer

- **Start.** `marble.work`; a quick-added `ACME` task.
- **Actions.** Task Summary: read the band (id, status, project, assignees, due, priority). Assign to me (`m`), Reassign
  (`I`) to Joe Developer, Set due (`D`), Move to project (`M`) `BLUTH`, start the timer (`t`) and stop it, Clock in
  (`W`), Edit (`E`, Edit Task), Clone (`y`), New Child Task, a comment with a reply and an edit. Edit Users: Add Person and
  Add Team. Edit Time Entries: Clock In and Edit an entry. Move the status bar to In Progress and Complete.
- **Expected result.** Every action is a keyed button; status moves ask nothing; one timer runs per person; side boxes
  open as left.
- **Recovery.** Start a timer on a second task: the first stops (one for each person). Another user's comment offers no
  Edit. `TEST-001` (another organization's) answers "not available" on every tab. Every Work member manages the projects
  of their organizations, so the task rule's refusal ([impl-r2-writes](impl-r2-writes.md)) takes the prepared user without
  `PROJECT_MANAGE` (§1): on this task, now in `BLUTH`, where they hold no role, the changing actions are refused.
- **Keys.** `m`, `I`, `D`, `M`, `t`, `W`, `E`, `y`, the status bar's keys, `[` and `]` from Find Task.
- **Terminal.** Task Summary at 132 × 43 with its key line; Reassign at 80 × 24.

### WRK-08 — Label, repeat and link a task, and hand it over as a request

- **Start.** `marble.work`; `IRON-8` for labels and repeat; `IRON-10` and `IRON-9`, not yet linked (`IRON-8` already
  depends on `IRON-7`); a disposable task for To request.
- **Actions.** Labels (`b`): add a shared label, make a new one in the task's organization, remove one. Repeat (`Y`):
  weekly from completion, then stop it with no frequency. Related on `IRON-10`: add `IRON-9` as a dependency with a lag of
  2 working days, add it again with 3. On the disposable task To request (`Q`); its Requests tab lists the new request;
  Wiki Pages: Add Wiki Page.
- **Expected result.** The fields show Labels and Repeats; both related lists show the lag; the request opens linked.
- **Recovery.** A label already on the task is not added twice; the same dependency again changes its lag, not a second
  row; an organization's labels have no screen of their own (§4).
- **Keys.** `b`, `Y`, `Q`, the dialogs' Enter.
- **Terminal.** Labels and Repeat at 80 × 24; Related at 132 × 43 (the lag columns).

### WRK-09 — Triage the request queues

- **Start.** `marble.work`; four disposable requests made with New Request (the demo requests are WRK-10's and MYA-04's).
- **Actions.** Request opens Find Request: To review, In progress, Waiting, Overdue, Drafts with counts; quick filter.
  Select the first: Submit, Accept, Assign, Priority 2, Make task into `ACME`. Start, Hold and Complete the second; Hold
  the third; Cancel the fourth with a reason.
- **Expected result.** Each row reports its result; the task opens from the request's Tasks tab; the cancel's reason is a
  comment.
- **Recovery.** Cancel with no reason and Priority 0 or 10: refused before anything runs. A move the status flow lacks
  refused for that row only.
- **Keys.** `g q`, Space, the selection bar's actions, Enter.
- **Terminal.** Find Request at 132 × 43 with the selection after the list; 80 × 24.

### WRK-10 — Resolve a request, make its task, or convert it to a project

- **Start.** `marble.work`; `BOSS_DEMO_PREQ_IRON1` (In Progress), `_ACME2` (customer Acme), "Test Request 1" (completed).
- **Actions.** Edit Request on `_IRON1`: the band and status bar, Assign to me (`m`), Make task (`T`), Resolve (`C`) with a
  resolution and a note. On `_ACME2` Convert to project (`P`): an id, the name, a Ziziwork organization. Items: New Request
  Item. Tasks: Add Task, New Task for Request. Users: Add Party. Wiki Pages: Add Wiki Page. A comment, a reply, a note.
- **Expected result.** `_IRON1` Completed with its resolution and the note in the conversation; the new project opens
  with Acme as client and the request's description.
- **Recovery.** Resolve with no resolution or no note: refused. Convert "Test Request 1" (Work sees it: requests are not
  scoped by organization): "This request is closed", and the project made first rolls back. As the prepared user without
  `PROJECT_MANAGE` (§1): "Only one who manages projects makes a project of a request".
- **Keys.** `m`, `T`, `C`, `P`, the status bar's keys.
- **Terminal.** Edit Request at 132 × 43; Resolve and Convert at 80 × 24.

### WRK-11 — Find which rate applies and end a rate

- **Start.** `marble.work`; Joe Developer on `ACME` (client 135 to October 1, 150 since; his worker rate 70).
- **Actions.** Human Resources › Labor Rates. Which rate: Joe, `ACME`, September 20, then November 2. Add Rate Amount for a
  task of `ACME`; ask again for that task. End the new rate.
- **Expected result.** The answer above the list names the client and worker rate, each with why (the task's, the
  project's or none; person or anyone; dates) and the precedence; the ended rate's thru date is now.
- **Recovery.** A day before any rate: none found, said so. `TEST` is not offered. As `marble.full`, the same answer.
  As the prepared user without `PAYROLL_VIEW` (§1): Joe's worker rate reads "Set by payroll", the client rate shown.
- **Keys.** The dialog's Enter; End on the row.
- **Terminal.** Labor Rates with the answer at 132 × 43; Which rate at 80 × 24.

### WRK-12 — Decide an employee's expense claim

- **Start.** The preparation of §1; Joe's submitted claim with a receipt on each line and a second one for Refuse
  (MYA-06's claims A and B; C and D are MYA-08's); `bob.developer` their approver as Joe's manager.
- **Actions.** As `bob.developer`, Human Resources › Expense Claims: To decide, Waiting, Returned, Approved, All with
  counts. Select claim A and Approve. Open claim B: band, lines with receipts; Return (`u`) with what to
  correct; after Joe resubmits, Refuse (`X`) with a reason. HR Dashboard: Employees, Labor Rates, Expense Claims.
- **Expected result.** Approved and Refused claims move queues; the claimant's band shows the decider's reason (MYA-06).
- **Recovery.** As `marble.work` (not the approver, not Joe's manager): the claims are not listed and a claim's URL is
  "not available". Refuse with no reason refused. As `marble.full`: every claim listed, no Approve unless an approver.
  The HR Dashboard shows `marble.work` no Employees link (Party › Find Party, which Work's group does not open); it shows
  to a user who may open Party (`marble.full`).
- **Keys.** Space and Approve on the selection; `a`, `u`, `X` on the claim.
- **Terminal.** Expense Claims and a claim at 132 × 43; Refuse at 80 × 24.

### WRK-13 — Keep the wiki: pages, move or rename, restore a version, search

- **Start.** `marble.work`; `ZZW_RETAIL` (open to update) and `PLANS_MANTLE` (update restricted).
- **Actions.** Wiki opens Wiki Spaces. New Space, then Clone Space. In `ZZW_RETAIL` Add Page `review-notes`, edit it twice,
  upload a file, comment and reply. Move or rename (`M`) it under `about` with a note. Open its first version from the
  history, Compare it with the newest, Restore version (`V`). Search pages for its text, in all spaces and in one. Blogs:
  Blog Post from Page.
- **Expected result.** The moved page keeps its history and files, the old path answers through its alias; the restored
  text is the newest version; search lists only pages the user may view.
- **Recovery.** A space's root page offers no Move or rename. `PLANS_MANTLE`'s pages offer no edit or move. A name taken
  under the new parent refused. Space members and restricted pages are not built (§4).
- **Keys.** `g w`, `wk` in the palette, `E` Edit, `M`, `V`.
- **Terminal.** A page at 132 × 43 (markdown node), an older version at 80 × 24 with Restore version.

### WRK-14 — Build a survey and read its responses

- **Start.** `marble.work`; `BOSS_MKT_FORM_VISIT` (Garden centre visit, two responses).
- **Actions.** Survey opens Find Survey. New Survey; Edit Survey: Add User Group. Fields: Add Survey Field (a choice), Add
  Option, Survey Form Preview. On `BOSS_MKT_FORM_VISIT` open Responses, a response's details and Response Stats.
- **Expected result.** The preview shows the fields in order; the stats count the two responses. Good (ended November 5)
  and Very good share the key `good` and both responses are `good`: the stats should count them once under the current
  option, Very good; two rows or a count under the ended Good is a finding candidate.
- **Recovery.** A field with no name refused; Response Stats of a survey with no responses shows none, not an error.
- **Keys.** The dialogs' Enter, Back.
- **Terminal.** Fields and Response Stats at 132 × 43; Find Survey at 80 × 24.

### WRK-S — Supporting inspection

Inspect within the parent activity the dialogs, hidden helpers and render variants the numbered activities do not walk:
the comment helpers of Task Summary, Edit Request and the wiki (nested, reply, update); Edit Time Entry under a task;
Wiki's Edit Wiki Blog (Add Category) and View Wiki Page in each render mode. As `joe.developer` (a member of BOSS's
`BOSS_USERS` and, by the preparation, `MarbleErpWork`), open the closed Conversation and files box on Edit Project and Task
Summary and return (D4); `marble.work`, with no BOSS group, is not offered it. Sample `/apps/marble/Task/FindTask` and
a Task Summary in plain HTML once.

## 3. Screen and mount inventory

Routes are relative to `/qapps/marble`. A route whose source is another menu entry's file is a mount.

### Project · WRK-01, WRK-02, WRK-03, WRK-04

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Project` | [Project.xml](../screen/SimpleScreens/Project.xml) | WRK-01 · opens Find Project; refuses a project the user does not see under it |
| `Project/EditMilestones` | [EditMilestones.xml](../screen/SimpleScreens/Project/EditMilestones.xml) | WRK-02 · Dialogs — Create Milestone · Requires — rootWorkEffortId |
| `Project/EditProject` | [EditProject.xml](../screen/SimpleScreens/Project/EditProject.xml) | WRK-02, WRK-01, SHL-09 · Dialogs — Clone Project · Templates — PartyForms.xml · Requires — rootWorkEffortId |
| `Project/EditRepositories` | [EditRepositories.xml](../screen/SimpleScreens/Project/EditRepositories.xml) | WRK-04 · Dialogs — Add Repository, New Repository · Requires — rootWorkEffortId |
| `Project/EditUsers` | [EditUsers.xml](../screen/SimpleScreens/Project/EditUsers.xml) | WRK-02 · Dialogs — Add User Assignment · Templates — PartyForms.xml · Requires — rootWorkEffortId |
| `Project/EditWikiPages` | [EditWikiPages.xml](../screen/SimpleScreens/Project/EditWikiPages.xml) | WRK-02 · Dialogs — Add Wiki Page · Requires — rootWorkEffortId |
| `Project/FindProject` | [FindProject.xml](../screen/SimpleScreens/Project/FindProject.xml) | WRK-01, WRK-03, SHL-03, SHL-04 · Dialogs — New Project · Templates — PartyForms.xml |
| `Project/GitCommit` | [GitCommit.xml](../screen/SimpleScreens/Project/GitCommit.xml) | WRK-04 · Render modes — html, qvt, tui, vuet · Requires — repositoryId, commitId · hidden from the menu |
| `Project/MilestoneSummary` | [MilestoneSummary.xml](../screen/SimpleScreens/Project/MilestoneSummary.xml) | WRK-02 · Requires — milestoneWorkEffortId · hidden from the menu |
| `Project/ProjectProgressReport` | [ProjectProgressReport.xml](../screen/SimpleScreens/Project/ProjectProgressReport.xml) | WRK-02 · Requires — rootWorkEffortId |
| `Project/ProjectSummary` | [ProjectSummary.xml](../screen/SimpleScreens/Project/ProjectSummary.xml) | WRK-02, WRK-04, SHL-05 · Render modes — html, qvt, tui, vuet · Requires — workEffortId |
| `Project/ProjectTimeEntries` | [ProjectTimeEntries.xml](../screen/SimpleScreens/Project/ProjectTimeEntries.xml) | WRK-03 · Dialogs — Bill project, Worker invoice · Templates — WorkTransitions.xml · Requires — rootWorkEffortId |

### Task · WRK-05, WRK-06, WRK-07, WRK-08

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Task` | [Task.xml](../screen/SimpleScreens/Task.xml) | WRK-05 · opens Find Task; refuses a task the user may not see |
| `Task/EditRelated` | [EditRelated.xml](../screen/SimpleScreens/Task/EditRelated.xml) | WRK-08 · Dialogs — Add Related To, Add Related From · Requires — workEffortId |
| `Task/EditRequests` | [EditRequests.xml](../screen/SimpleScreens/Task/EditRequests.xml) | WRK-08 · Dialogs — Add Request · Templates — RequestTransitions.xml · Requires — workEffortId |
| `Task/EditSource` | [EditSource.xml](../screen/SimpleScreens/Task/EditSource.xml) | WRK-04 · Dialogs — Add Commit, Add Branch or Tag · Requires — workEffortId |
| `Task/EditTask` | [EditTask.xml](../screen/SimpleScreens/Task/EditTask.xml) | WRK-07 · Templates — WorkTransitions.xml · Requires — workEffortId |
| `Task/EditTimeEntries` | [EditTimeEntries.xml](../screen/SimpleScreens/Task/EditTimeEntries.xml) | WRK-07 · Dialogs — Clock In, Edit · Requires — workEffortId |
| `Task/EditTimeEntries/EditTimeEntry` | [EditTimeEntry.xml](../screen/SimpleScreens/Party/PartyTimeEntries/EditTimeEntry.xml) | WRK-S · mount of Party's Edit Time Entry · Templates — FacilityTransitions.xml, WorkTransitions.xml |
| `Task/EditUsers` | [EditUsers.xml](../screen/SimpleScreens/Task/EditUsers.xml) | WRK-07 · Dialogs — Add Person, Add Team · Requires — workEffortId |
| `Task/EditWikiPages` | [EditWikiPages.xml](../screen/SimpleScreens/Task/EditWikiPages.xml) | WRK-08 · Dialogs — Add Wiki Page · Requires — workEffortId |
| `Task/FindTask` | [FindTask.xml](../screen/SimpleScreens/Task/FindTask.xml) | WRK-05, WRK-06, SHL-04 · Dialogs — New Task · board, calendar and tree views · Templates — PartyForms.xml, WorkTransitions.xml |
| `Task/TaskSummary` | [TaskSummary.xml](../screen/SimpleScreens/Task/TaskSummary.xml) | WRK-07, WRK-08, SHL-09 · Dialogs — Reassign, Set due, Move to project, Clock in, Labels, Repeat, To request, Add Comment, Reply, Edit, New Child Task, Add Content, Edit Content · Templates — PartyForms.xml, WorkTransitions.xml · Requires — workEffortId |
| `Task/TaskSummary/TaskCommentNested` | [TaskCommentNested.xml](../screen/SimpleScreens/Task/TaskSummary/TaskCommentNested.xml) | WRK-07, WRK-S · Dialogs — Reply, Edit · hidden from the menu |
| `Task/TaskSummary/TaskCommentReply` | [TaskCommentReply.xml](../screen/SimpleScreens/Task/TaskSummary/TaskCommentReply.xml) | WRK-S · hidden from the menu |
| `Task/TaskSummary/TaskCommentUpdate` | [TaskCommentUpdate.xml](../screen/SimpleScreens/Task/TaskSummary/TaskCommentUpdate.xml) | WRK-S · hidden from the menu |

### Request · WRK-09, WRK-10

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Request` | [Request.xml](../screen/SimpleScreens/Request.xml) | WRK-09 · opens Find Request |
| `Request/EditRequest` | [EditRequest.xml](../screen/SimpleScreens/Request/EditRequest.xml) | WRK-10 · Dialogs — Make task, Resolve, Convert to project, Add Comment, Reply, Edit, Add Party, Add Note, Edit Note, Add Content, Edit Content · Templates — StatusWidgets.xml, PartyForms.xml · Requires — requestId |
| `Request/EditRequest/RequestCommentNested` | [RequestCommentNested.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentNested.xml) | WRK-10, WRK-S · Dialogs — Reply, Edit · hidden from the menu |
| `Request/EditRequest/RequestCommentReply` | [RequestCommentReply.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentReply.xml) | WRK-S · hidden from the menu |
| `Request/EditRequest/RequestCommentUpdate` | [RequestCommentUpdate.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentUpdate.xml) | WRK-S · hidden from the menu |
| `Request/EditRequestItems` | [EditRequestItems.xml](../screen/SimpleScreens/Request/EditRequestItems.xml) | WRK-10 · Dialogs — New Request Item · Templates — PartyForms.xml, ProductTransitions.xml · Requires — requestId |
| `Request/EditTasks` | [EditTasks.xml](../screen/SimpleScreens/Request/EditTasks.xml) | WRK-10, WRK-09 · Dialogs — Add Task, New Task for Request · Requires — requestId |
| `Request/EditUsers` | [EditUsers.xml](../screen/SimpleScreens/Request/EditUsers.xml) | WRK-10 · Dialogs — Add Party · Templates — PartyForms.xml · Requires — requestId |
| `Request/EditWikiPages` | [EditWikiPages.xml](../screen/SimpleScreens/Request/EditWikiPages.xml) | WRK-10 · Dialogs — Add Wiki Page · Requires — requestId |
| `Request/FindRequest` | [FindRequest.xml](../screen/SimpleScreens/Request/FindRequest.xml) | WRK-09, SHL-03, SHL-04 · Dialogs — New Request · Templates — PartyForms.xml |

### HumanRes · WRK-11, WRK-12

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `HumanRes` | [HumanRes.xml](../screen/SimpleScreens/HumanRes.xml) | WRK-12 · opens the HR Dashboard |
| `HumanRes/EditExpenseClaim` | [EditExpenseClaim.xml](../screen/SimpleScreens/HumanRes/EditExpenseClaim.xml) | WRK-12 · Dialogs — Return, Refuse · Requires — invoiceId · hidden from the menu |
| `HumanRes/EditRateAmounts` | [EditRateAmounts.xml](../screen/SimpleScreens/HumanRes/EditRateAmounts.xml) | WRK-11 · Dialogs — Add Rate Amount, Which rate |
| `HumanRes/FindExpenseClaim` | [FindExpenseClaim.xml](../screen/SimpleScreens/HumanRes/FindExpenseClaim.xml) | WRK-12 |
| `HumanRes/dashboard` | [dashboard.xml](../screen/SimpleScreens/HumanRes/dashboard.xml) | WRK-12 · its Employees link goes to Party › Find Party ([Setup](ui-review-setup.md)), shown only to a user who may open Party |

### Wiki · WRK-13

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Wiki` | [Wiki.xml](../screen/SimpleScreens/Wiki.xml) | WRK-13, SHL-03, SHL-04 · opens Wiki Spaces |
| `Wiki/EditWikiBlog` | [EditWikiBlog.xml](../screen/SimpleScreens/Wiki/EditWikiBlog.xml) | WRK-S · Dialogs — Add Category · Requires — wikiBlogId |
| `Wiki/EditWikiPage` | [EditWikiPage.xml](../screen/SimpleScreens/Wiki/EditWikiPage.xml) | WRK-13 · hidden from the menu |
| `Wiki/EditWikiSpace` | [EditWikiSpace.xml](../screen/SimpleScreens/Wiki/EditWikiSpace.xml) | WRK-13 · Dialogs — Clone Space · Requires — wikiSpaceId |
| `Wiki/ViewWikiPage` | [ViewWikiPage.xml](../screen/SimpleScreens/Wiki/ViewWikiPage.xml) | WRK-S · Render modes — html, qvt, tui, vuet · hidden from the menu |
| `Wiki/WikiBlogs` | [WikiBlogs.xml](../screen/SimpleScreens/Wiki/WikiBlogs.xml) | WRK-13 · Dialogs — Blog Post from Page, Blog Post with Text · hidden from the menu |
| `Wiki/WikiCompare` | [WikiCompare.xml](../screen/SimpleScreens/Wiki/WikiCompare.xml) | WRK-13 · Render modes — html, qvt, tui, vuet · Requires — wikiSpaceId, versionNameLhs, versionNameRhs · hidden from the menu |
| `Wiki/WikiSpaces` | [WikiSpaces.xml](../screen/SimpleScreens/Wiki/WikiSpaces.xml) | WRK-13 · Dialogs — New Space; Search pages |
| `Wiki/wiki` | [wiki.xml](../screen/SimpleScreens/Wiki/wiki.xml) | WRK-13 · Dialogs — Move or rename, Add Page, Copy, Add Comment, Reply, Upload, Add · Render modes — html, qvt, tui, vuet · hidden from the menu |
| `Wiki/wiki/WikiCommentNested` | [WikiCommentNested.xml](../screen/SimpleScreens/Wiki/wiki/WikiCommentNested.xml) | WRK-13, WRK-S · Dialogs — Reply · hidden from the menu |
| `Wiki/wiki/WikiCommentReply` | [WikiCommentReply.xml](../screen/SimpleScreens/Wiki/wiki/WikiCommentReply.xml) | WRK-S · hidden from the menu |

### Survey · WRK-14

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Survey` | [Survey.xml](../screen/SimpleScreens/Survey.xml) | WRK-14 · opens Find Survey |
| `Survey/EditSurvey` | [EditSurvey.xml](../screen/SimpleScreens/Survey/EditSurvey.xml) | WRK-14 · Dialogs — Add User Group · Requires — formId |
| `Survey/Fields` | [Fields.xml](../screen/SimpleScreens/Survey/Fields.xml) | WRK-14 · Dialogs — Add Survey Field, Survey Form Preview, Add Option · Requires — formId |
| `Survey/FindSurvey` | [FindSurvey.xml](../screen/SimpleScreens/Survey/FindSurvey.xml) | WRK-14 · Dialogs — New Survey |
| `Survey/ResponseDetails` | [ResponseDetails.xml](../screen/SimpleScreens/Survey/ResponseDetails.xml) | WRK-14 · Requires — formResponseId, formId |
| `Survey/ResponseStats` | [ResponseStats.xml](../screen/SimpleScreens/Survey/ResponseStats.xml) | WRK-14 · Requires — formId |
| `Survey/Responses` | [Responses.xml](../screen/SimpleScreens/Survey/Responses.xml) | WRK-14 · Requires — formId |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
|---|---|
| [PartyForms.xml](../template/party/PartyForms.xml) | Project, Task, Request |
| [WorkTransitions.xml](../template/work/WorkTransitions.xml) | Project, Task |
| [RequestTransitions.xml](../template/request/RequestTransitions.xml) | Task |
| [StatusWidgets.xml](../template/basic/StatusWidgets.xml) | Request |
| [ProductTransitions.xml](../template/product/ProductTransitions.xml) | Request |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | Task (Edit Time Entry) |

### Reconciliation

No Work screen is in `unreached.txt`, and every Work screen is mounted under `marble.xml`. The unbuilt wiki members and
restricted pages are design-only (§4).

## 4. Verification and design reconciliation

References, not coverage:

| Spec | Covers | Does not cover |
|---|---|---|
| [WorkProjects](../test/WorkProjects.spec.js) | Find Project's visibility and To bill queue (one html render), the project guard, Find Task's selected status, the timer, Party Time's filters, the bill dialog and its invoice, a member without money rights | the figures' layout, Hold and Close, the views, any terminal |
| [FindWorkQueues](../test/FindWorkQueues.spec.js) | each task queue's tasks, Find Task's list and totals | the counts' refresh after a change |
| [WorkTierC](../test/WorkTierC.spec.js) | Resolve, Convert to project with and without `PROJECT_MANAGE`, Which rate, Hold, a label, a repeat rule, a lag, a contractor's expense line | the dialogs, keys and render |
| [WikiPage](../test/WikiPage.spec.js) | the page render, a markdown page in the terminal, Move or rename, Restore version | search, the restricted space, blogs |
| [ProjectSummarySource](../test/ProjectSummarySource.spec.js) | Project Summary's numbers | its bars and terminal text |
| [GitScreens](../test/acceptance/GitScreens.spec.js) (acceptance) | a project's repository, its commit naming a task, the git screens' renders | the dialogs' use; run only with the user's permission |
| mr-mantle [WorkTaskAccess](../../mr-mantle/test/work/WorkTaskAccess.spec.js), [ExpenseClaims](../../mr-mantle/test/humanres/ExpenseClaims.spec.js), [ExpenseInvoiceSubmit](../../mr-mantle/test/humanres/ExpenseInvoiceSubmit.spec.js) | the task and project rules, the claim services | Marble's screens |

The terminal passes of [impl-projects](impl-projects.md) and [impl-r3-work](impl-r3-work.md) looked at the screens as
`john.doe` and `marble.work`; the browser was not checked.

| Design-only candidate ([MR-Upgrade](MR-Upgrade.md) §11 Left) | Disposition |
|---|---|
| Wiki space members and restricted pages | Deferred: a framework need (`WikiServices`); not built ([impl-r3-reports](impl-r3-reports.md)) |
| Wiki Spaces lists every space | Left: a space's tree and search hide what the user may not view |
| A claim's approval steps, advances, Read receipt; HR acting for an employee | Left ([impl-r3-work](impl-r3-work.md)) |
| `PEOPLE_EXPENSE_MANAGE` for Money (payables) | Decided Dec 11: Full's alone, not Money's |
| The HR Dashboard's Employees link offered to Work, which does not open Party | Built Dec 11: shown only to a user whose own grants open Party (`template/basic/AreaAccess.js`, as the home's flow map asks; [impl-d11-rest](impl-d11-rest.md)) |
| A contractor's expense invoice and lines take no stamp | Left: Mantle's services take none (MYA-07) |
| Find Project's Health, Tasks done and Hours of budget not sortable or filterable | Left |
| An organization's labels have no screen of their own | Left |
| BOSS's conversation and files on Edit Request | Left: the panels are on Edit Project and Task Summary only |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
|---|---|---|
| WRK-01 — Read the projects' health and hold or close from Find Project | exercised / passed | Browser showed queue counts, health and one line per project. New Project rejected an invalid ID and created disposable UIRW1211 with a valid ID. Its selected Close reported that the project was In Planning. Terminal list opened at both sizes. Hold and Close success, the other-organization refusal, and list keys remain. [Browser notes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-01-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-01-terminal-probe.json) Round two. Navigated the terminal Find Project table to the synthetic UIRCLONE summary. [Table and project navigation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-01-list-navigation.json). Round three. BLUTH became On Hold and refused a second Hold; Resume restored In Progress. R3CLONE refused Close while Planning and then closed after being set Complete. HIRE refused Hold while Planning. TEST was unavailable at both sizes. [WRK-01-hold-batch](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-01-hold-batch.json), [WRK-01-close-recovery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-01-close-recovery.json), [WRK-01-resume-and-close](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-01-resume-and-close.json), [WRK-01-other-org](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-01-other-org.json) |
| WRK-02 — Set up a project from its template and staff it | exercised / passed | Browser cloned TPLWEB to UIRCLONE and verified 4 tasks, inherited milestone and 80-hour budget. Approved and began the project, assigned Joe, refused a blank milestone name, created a named milestone, linked a wiki page and opened both summary and progress. Assignment without a role and terminal clone and recovery remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-02-browser.txt), [Terminal form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-02-terminal.json) Round two. Bob assignment saved with the form’s default Assignee role after clearing the selector. [Assignment default](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-02-assignment-recovery.json). Round three. The terminal clone confirmed at 80 × 24 and reopened R3CLONE. The browser role control starts on Assignee and has no way to submit blank. The first-round browser already refused a blank milestone name. Mantle requires the role on an assignment. The normal form defaults to a valid Assignee. No-estimate RV1211 opened with an empty bar and “Within the estimate” despite having no estimate. TPLWEB showed 66 estimated hours and 80 budgeted hours. WRK-UI-007 records the display mismatch. [WRK-02-terminal-clone](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-02-terminal-clone.json), [WRK-02-role-selector](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-02-role-selector.json), [WRK-02-progress-summary](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-02-progress-summary.json) [No-estimate and populated summaries](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-02-no-estimate-summary.json). **Refinement, Dec 12.** No estimate, no estimate bar since WRK-UI-007, retested live in round 4; nothing else was open. |
| WRK-03 — Bill a project from its time | exercised / passed | Terminal billed one eligible $140 SUPP hour into existing draft 100000 and left one no-rate hour out. A second opened dialog refused reinvoicing the consumed entry. Reload showed the remaining $0 hour. Worker Invoice dialog opened without committing. Browser and remaining Worker Invoice workflow remain. [Billing](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-03-bill-success.txt), [Prevented duplicate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-03-bill-stale.txt), [Reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-03-billing-reload.json) Round two. Visited Not on a task, All and Unbilled in SSH and inspected the Worker Invoice dialog. [Time queues and dialog](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-03-work-queues.json). Round three. SUPP’s Worker invoice opened and dismissed at full width, and Unbilled reloaded at 80 × 24. Prior review established rates, exclusions and adding to a draft. Browser Row Actions opened Move, Billable and Rate. All three saved on the exact staged time entry before it was restored to SUPP-1 and Standard. Find Project showed Unbilled and To bill, and the ready SUPP list named an approved hour without a rate. Existing WorkProjects verified the new-draft and no-rate refusal branches. [WRK-03-worker-invoice-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-worker-invoice-view.json), [WRK-03-all-time-controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-all-time-controls.json) [Browser dialogs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-browser-row-actions.json), [Selected changes and restoration](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-selected-time-actions-and-restore.json), [Ready queues](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-finance-billing-ready.json), [New draft regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-03-new-draft-existing-regression.txt). |
| WRK-04 — Keep a project's code: repositories, commits and a task's source | exercised / passed | Created database repo uirw1211 on a disposable project, pushed authored fixture commit ea11ef107e only to the review loopback remote, and linked it to UIRCLONE. Task Source linked the commit; browser and terminal rendered the changed file and task back-link. Remaining explicit Add Commit/Branch, duplicate and invalid ID checks stay open. [Browser and git](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-04-browser.txt), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-04-terminal-commit.json) Round two. Opened Add Commit and Add Branch or Tag on the fixture task. [Source dialogs](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-04-add-source-controls.json). Round three. The original local push verified the task↔commit links and the actual diff in both render modes. It also attached the database repository to a second project and verified the same head. Round three added the exact commit and main explicitly to a separate task, left one row after a duplicate, refused a nonexistent commit and rejected New Repository with the existing ID. [WRK-04-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-04-browser.txt), [WRK-04-terminal-commit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-04-terminal-commit.json), [WRK-04-source-links](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-04-source-links.json), [WRK-04-duplicate-repo-refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-04-duplicate-repo-refused.json) |
| WRK-05 — Work the task queues and add tasks quickly | exercised / passed | Browser quick-added UIRW1211-1, restored focus to New task and confirmed the four queue counts. Terminal showed TEST-001 as unavailable. In-row edits, batch outcomes, blank-name recovery and remaining keyboard checks remain. [06-07-08-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-05-06-07-08-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-05-terminal.json) Round two. Terminal rejected a blank quick-add, then created UIRW1211-3 and returned focus. [Quick-add recovery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-05-quick-add-negative.json). Round three. Browser committed and reloaded both priority and due date. Terminal selected Update and Assign saved for each of two synthetic tasks. The mixed status selection refused only the Cancelled task and advanced the other to In Progress. Terminal e on the actual focused editable row still says This row has nothing to edit. WRK-UI-008. [WRK-05-browser-priority-saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-browser-priority-saved.json), [WRK-05-browser-due-date-saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-browser-due-date-saved.json), [WRK-05-task-batch-assign-updated](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-task-batch-assign-updated.json), [WRK-05-task-batch-mixed-status](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-task-batch-mixed-status.json), [WRK-05-task-inline-list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-task-inline-list.json) Round four. The terminal row editor opened for IRON-1, saved a date into its empty field, and returned the date on reload. [Round four inline save](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-008-inline-task-saved.json) |
| WRK-06 — Plan tasks on the board, calendar and tree | exercised / passed | Switched the browser between Board, Calendar (December 2026), Tree and List on project UIRW1211. The board card and tree level 1 row still named UIRW1211-1. Drag and rejection cases, default reopening and terminal view support remain. [WRK-05-06-07-08-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-05-06-07-08-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-06-terminal.json) Round two. Real browser drag moved approved task UIRW1211-1 to In Progress and Task Summary confirmed that status on reload. A reverse drag warned the move was unavailable and kept In Progress. Switching back to List made it reopen as List. Calendar drag moved the due date from Dec 12 to Dec 15 and a fresh task read agreed. Tree drag made synthetic task UIRW1211-4 a child of UIRW1211-1 and dropping the parent on its child left the hierarchy intact. [Board move and fresh task read](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-board-drag-result.json), [Refused reverse move and reopened List](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-board-drag-refused.json), [Calendar date change](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-calendar-drag.json), [Tree child move](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-tree-move.json), [Refused descendant drop](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-tree-descendant-refusal.json), [Available IRON rows](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-tree-fixture.json). Round three. Board, Calendar and Tree were selected through QVT and rendered as those same views at both terminal sizes. Returned the preference to List. The prior browser drag, snap-back, calendar due-date and tree descendant proofs used synthetic task pair UIRW1211-1 and UIRW1211-4 in place of the named IRON pair, which did not appear in its tree. [WRK-06-terminal-board-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-06-terminal-board-view.json), [WRK-06-terminal-calendar-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-06-terminal-calendar-view.json), [WRK-06-terminal-tree-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-06-terminal-tree-view.json), [WRK-06-terminal-list-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-06-terminal-list-view.json), [WRK-06-tree-descendant-refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-06-tree-descendant-refusal.json) |
| WRK-07 — Take a task through its status, people and timer | exercised / passed | On UIRW1211-1, assigned self, approved, changed the due date to December 12, started and stopped the timer, and added comment 100057. Reassign, moves, side-box memory and timer handoff to a second task remain. [WRK-05-06-07-08-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-05-06-07-08-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-07-terminal.json) Round two. The disposable task UIRW1211-3 moved to UIRCLONE and the detail showed the new project. The attempted Bob reassignment was not offered in this project, and Assign to me saved. Starting the second timer in My Account stopped the one in Marble Work. The second timer was stopped at the end of the check. [Persisted project move](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-07-moved-task.json), [Reassignment attempt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-07-reassign-after-move.json), [Timer handoff](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-07-cross-mount-timer.json). Round three. Joe became the assignee on UIRW1211-3 and the compact terminal showed the saved task. Child Tasks remained expanded after moving to another task and back. A narrow triage actor could read that task with its management actions hidden. TEST-001 remained unavailable to Work on Summary, Task and Source. The prior project move and cross-mount timer handoff completed the planned branches. [WRK-07-reassign-to-joe](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-07-reassign-to-joe.json), [WRK-07-side-box-memory](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-07-side-box-memory.json), [WRK-07-other-org-task-boundary](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-07-other-org-task-boundary.json), [WRK-07-triage-task-readonly](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-07-triage-task-readonly.json) |
| WRK-08 — Label, repeat and link a task, and hand it over as a request | exercised / passed | Added a new label on UIRW1211-1 and verified it in the task definition. Terminal opened Labels and Repeat on IRON-8. Label removal and repeat, dependencies, request handoff and rejection branches remain. [WRK-05-06-07-08-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-05-06-07-08-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-08-terminal.json) Round two. Saved every two weeks on UIRW1211-1 in SSH. QVT clearing persisted a blank frequency. To request created 100022, and the request showed the original task in its Tasks box. [Repeat and request](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-08-repeat-and-handoff.json), [Repeat removed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-08-repeat-removed.json), [Request source task](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-10-request-tabs.json). Round three. The task label was removed. A dependency between parent and child was refused, then a separate task’s valid dependency saved with lag two. Adding it again left one row with lag three, shown from both tasks. Previous review verified repeat set and cleared and the linked request. [WRK-08-label-removal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-08-label-removal.json), [WRK-08-add-change-lag](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-08-add-change-lag.json), [WRK-08-new-lag-and-replace](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-08-new-lag-and-replace.json) |
| WRK-09 — Triage the request queues | exercised / passed | Terminal triaged four disposable requests. Invalid priorities and a blank cancellation reason were refused, a task was made, and valid start, hold, complete and cancel actions took effect. Work also saw Joe's new MYA-04 request in To review. Browser selection and remaining workflow variants stay open. [Triage](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-09-assist-triage.txt), [Priority and task](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-09-assist-priority-task.txt), [Other rows](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-09-assist-other-rows.txt) Round two. Browser To review, In progress, Waiting, Overdue and Draft counts loaded. Tick selected synthetic request 100022 in the browser, and Row Actions offered the planned operations. Priority 2 saved and the browser reported the updated record and row. [Browser queue and request selection](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-09-browser-selection.json), [Browser Row Actions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-09-browser-row-actions.json), [Persisted priority 2](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-09-browser-priority-after.json). Round three. Browser selected synthetic request 100022 and moved it through Accept, Start and Hold. A second Hold said it was already On hold. Cancel with a blank reason was refused. Round one had already exercised the remaining selected actions and both invalid priorities, and round two verified the browser Priority change. [WRK-09-browser-accept-fixture](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-09-browser-accept-fixture.json), [WRK-09-browser-fixture-started](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-09-browser-fixture-started.json), [WRK-09-browser-fixture-held](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-09-browser-fixture-held.json), [WRK-09-browser-fixture-refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-09-browser-fixture-refused.json), [WRK-09-browser-reason-required](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-09-browser-reason-required.json) |
| WRK-10 — Resolve a request, make its task, or convert it to a project | exercised / passed | Terminal resolution required both resolution and note before it completed 100014. Converted separate 100018 to project UIRWRKE with the ACME client and request description. Browser modes, comments and other negative branches remain. [Resolve](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-10-assist-resolve.txt), [Convert](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-10-assist-convert.txt) Round two. Browser opened linked request 100022 and saved a new comment. The terminal Items, Wiki Pages and Tasks views worked, Tasks displayed source UIRW1211-1, and the terminal reloaded the saved browser comment. [Browser request](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-10-browser-request.json), [Tabs and source task](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-10-request-tabs.json), [Saved browser comment](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-10-browser-comment.json). Round three. The browser saved and reloaded a reply. Narrow triage opened the request with Convert hidden, and WorkTierC guarded the missing permission in the service. The planned Test Request 1 is 55900 and rendered Completed without Convert. No normal UI entry could trigger the exact closed-service error and rollback check. [WRK-10-reply-saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-10-reply-saved.json), [WRK-10-triage-no-project-controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-10-triage-no-project-controls.json), [WRK-10-browser-closed-request-controls](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-10-browser-closed-request-controls.json) Round four. One terminal held the ordinary Convert Project form while another completed the same request. The stale submission returned “This request is closed” and a fresh search found zero projects under the proposed ID. [Two-view stale conversion](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-10-open-two-views.json). |
| WRK-11 — Find which rate applies and end a rate | exercised / passed | The dated lookup showed $135 client/$70 worker on September 20, $150/$70 on November 2 and no applicable rates on January 1, 2025. Full also saw $150/$70. A disposable $169.47 rate affected the December 12 lookup, then End restored $150. TEST exclusion, task-specific rate and payroll-masked holder remain. [Date lookups](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-11-rate-lookups.json), [Full](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-11-full-rate.json), [End](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-11-ended-lookup.json) Round two. Work rate lookup excluded TEST from the project selector and showed TEST-001 as unavailable. [Project and task exclusions](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-11-which-rate-negative.json). Round three. A role with client-rate authority and no payroll authority read $150 and Set by payroll for Joe’s ACME task scope. The task-rate selector and membership check were added to Marble. Live task rate UIRW1211-5 saved, lookup gave $179.25 as the task’s rate, and End closed only that rate. WorkTierC passed 3/3 including refusal for a mismatched project. WRK-UI-006. [WRK-11-task-rate-chooser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-task-rate-chooser.json), [WRK-11-payroll-masked-joe](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-payroll-masked-joe.json), [WRK-11-task-rate-create-retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-task-rate-create-retest.json), [WRK-11-ended-fixture-rate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-ended-fixture-rate.json) |
| WRK-12 — Decide an employee's expense claim | exercised / passed | Bob saw four claims, returned B (100157) and refused it after Joe corrected it and resubmitted. Bob approved A (100154) through selection and reopened both attached receipts. Marble Work could not open the same claim. Full saw Employees and Work did not. The terminal decision, full role comparison and empty-reason branch remain. [browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-12-browser.txt), [terminal-bob](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-12-terminal-bob.json), [terminal-work](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-12-terminal-work.json) Round two. Bob’s terminal refused a blank reason for 100204 and approved the claim. Marble Work saw the claim as unavailable and its HR Dashboard lacked Employees. Full saw the decided claim and had the Employees link. [Blank reason and approval](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-12-terminal-approval.json), [Work refusal and dashboard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-12-role-comparison.json), [Full read and Employees link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-12-full-role.json). Round three. Full could read Joe’s pending claim 100256 and no decision controls appeared. Bob’s separate compact terminal refused another claim 100259 and showed the typed reason. Prior terminal approval and unrelated Work role denial were confirmed. [WRK-12-full-pending-no-approve](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-12-full-pending-no-approve.json), [WRK-12-manager-refuses-compact](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-12-manager-refuses-compact.json) |
| WRK-13 — Keep the wiki: pages, move or rename, restore a version, search | exercised / passed | Reviewer created wiki page 100102, edited, moved under about while preserving the alias, compared versions, restored 01 to 04 and found the page through search. Terminal sampled original and restored versions. WRK-UI-001 and WRK-UI-002. New/Clone Space, upload, blog and remaining restrictions stay open. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-13-assist-browser.txt), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-13-assist-terminal.txt) Round two. Browser accepted the initial Root Page. The terminal redirect for page names with spaces passed at both sizes after the WRK-UI-004 fix. Terminal rejected a nine-character space ID and accepted eight-character R2REVIEW. Cloning produced R2RVCLON and its settings reopened. Curl uploaded a 37-byte text fixture to the named Markdown page and downloaded identical bytes. [Default Root Page](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-001-browser-created.json), [Terminal redirect fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-004-terminal-retest.json), [Valid new space](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-13-new-space-valid.json), [Cloned space](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-13-cloned-space.json), [Curl file round trip](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-13-curl-attachment.json). Round three. Blog Post from Page saved post 100000. Retail’s root exposed no Move. Retail Work’s PLANS_MANTLE root showed Copy and View/Print, with Edit, Add Page and Move absent. Earlier upload, alias, history, restore and search passed. Moving into an existing name under the target parent, and restricted child controls, remain open. [WRK-13-blog-from-page](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-13-blog-from-page.json), [WRK-13-root-no-move](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-13-root-no-move.json), [WRK-13-restricted-wiki](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-13-restricted-wiki.json) Round four. Moving a disposable page onto an occupied destination refused the duplicate name. Fresh reads preserved both page bodies. The restricted Plans child rendered with no Edit, Move or Add controls. Round four also saved a wiki page with spaces, and its encoded link opened directly at 80 × 24. [Duplicate move](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-13-duplicate-move.json), [Restricted child](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-13-create-duplicate-probe.json), [Spaced path](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-004-wiki-space-reopen.json). |
| WRK-14 — Build a survey and read its responses | exercised / passed | Created survey 100051. Add Survey Field accepted an empty title; after correcting the row, added a radio option and verified the question and option in Preview. Opened the new survey's stats and confirmed two responses in Garden centre visit. WRK-UI-003. User group, date-filtered options and response detail remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-14-browser.txt), [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-14-terminal.json) Round two. Survey 100102’s blank title was refused. A named field appeared in preview at both sizes. The Garden centre visit responses list showed two entries. Its dated stats displayed just Very good with count 2 at both terminal sizes. [Blank title](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-003-survey-field.json), [Field recovery](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-003-survey-recovery.json), [Dated choice and responses](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-14-dated-response-stats.json), [Opened response details](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-14-response-detail.json). Round three. Add User Group lists only UgtPopcAdmin. The group type is absent from the reviewed source and the normal admin create form rejected the attempted type. The plan does not define a supported replacement. Other form, preview and response branches passed in the prior review. WRK-UI-005. [WRK-14-survey-group-choices](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-14-survey-group-choices.json), [WRK-14-added-group](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-14-added-group.json) Round four. The decided removal of User Groups was visible at both widths on the Garden centre visit survey. The earlier title, field, preview, date and response checks cover the remaining supported flow. [Current Survey form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-005-survey-groups-removed.json). |
| WRK-S — Supporting inspection | inspected | Opened an IRON project and task as Joe. Conversation and files interactions, hidden helpers, render variants and plain HTML remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-S-terminal.json). |

**WRK-UI-001 · P3 · fixed and retested.** Marble Work, WRK-13. The wiki form displayed Root Page for the initial parent choice, then said Please select an option on submit. Choosing the same Root Page explicitly allowed the form to save. Owning layer: wiki parent selection. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-13-assist-browser.txt) **Refinement batch 3 (2cd2bd55):** a root page's parent was empty while Root Page's key is the space id, and the choices offered Root Page only beside other matches; the form now starts at the space id and the choices answer it. Guarded by WikiPage. Round two retest passed. The QVT form opened with Root Page already selected and created the named top-level page without touching the selector. [Initial parent](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-001-browser-root.json) and [save outcome](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-001-browser-created.json).

**WRK-UI-002 · P3 · fixed and retested.** Marble Work, WRK-13. PLANS_MANTLE is configured to restrict updates, but its page exposed Edit and Add Page to the review actor and Edit opened an Update form. The reviewer made no write on that space. The intended grant and hiding or explanation of the controls need checking. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-13-assist-browser.txt) **Refinement batch 3 (2cd2bd55):** update#WikiPage already refused the write; the page's write actions and Edit Page now show only to a user get#WikiPageAccess lets change it. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: PLANS_MANTLE as marble.work has no Edit or Add Page and Edit Page says the user may not change the page; john.doe (setup only) keeps both.

**WRK-UI-003 · P2 · fixed and retested.** Marble Work, WRK-14. Add Survey Field accepted a blank Title on the disposable survey 100051, created an unnamed question and displayed Options for null. The reviewer restored a useful title before continuing. Owning layer: Marble's survey field form and validation. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/WRK-14-browser.txt) **Refinement batch 1 (framework 0662337c0, mr-marble f626e4aa):** create#DbFormField names a field from its title and refuses one that names nothing or a field the form has, as update#DbFormField now does; the title is required on the form. Guarded by DbForms. Round two retest passed in SSH at 132 × 43 on fresh survey 100102. The title was marked required, the blank submit stayed open and a named field appeared in Preview. [Required title](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-003-survey-field.json) and [corrected field](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-003-survey-recovery.json).

**WRK-UI-004 · P1 · fixed and retested.** Marble Work, WRK-13, 132 × 43 terminal. Creating a page whose name contains spaces saved the page, then displayed a screen model JSON EOF error and stayed on an empty Create Page form. The wiki edit redirect encoded path spaces as plus signs. The corrected redirect uses path-segment encoding. A fresh named page opened directly after Save at 132 × 43 and 80 × 24. `WikiPage` passed 6/6. [Before fix](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-001-root-save.json) and [live retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/WRK-UI-004-terminal-retest.json). **Refinement batch 8 (mr-moqui 481d4040a, mr-marble 4a3002bc):** WikiServices encodes a path's space as %20, so the page tree's links work too and Marble's own replacements are gone. **Round four retest.** Saving a database-backed page with a space in its name opened the saved page. The encoded path also reopened at 80 × 24. [Save](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-004-wiki-space-path.json) and [encoded open](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-004-wiki-space-reopen.json).

**WRK-UI-005 · P2 · fixed and retested.** Add User Group on Survey 100102 had no eligible choices. The picker requires UgtPopcAdmin, which has no definition in the reviewed component set. The admin form could not create a group of that type. DbFormUserGroup association is form configuration. The intended eligible group type for Marble’s Survey screen needs a product decision. [Empty selector](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-14-survey-group-choices.json) and [group attempt](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-14-added-group.json). **Refinement batch 8 (decided: removed; mr-marble 4a3002bc):** the User Groups box is gone: the association changes a screen form's fields for a group, does nothing for a survey and grants nothing. **Round four retest.** The seeded survey reopened at both terminal widths with description and comments and no User Groups box. [Survey form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-005-survey-groups-removed.json).

**WRK-UI-006 · P2 · fixed and retested.** Labor Rates’ Add Rate Amount could choose a project but offered no task. The form now lists eligible tasks for the selected Work project, and the save verifies that same membership before calling Mantle with the existing rate gates. On a disposable task the $179.25 rate saved, Which rate showed the task’s rate, and End closed it. WorkTierC passed 3/3, including the mismatched-project refusal. [Task chooser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-task-rate-chooser.json), [created task rate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-task-rate-create-retest.json) and [ended fixture rate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-11-ended-fixture-rate.json).

**WRK-UI-007 · P3 · fixed and retested.** Project Summary for RV1211 showed “Within the estimate” and a zero-percent progress bar, with its estimate field empty. The review expects this graph to be absent until there is an estimate. [No-estimate and populated summaries](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-02-no-estimate-summary.json). **Refinement batch 8 (mr-marble 4a3002bc):** the estimate bar and gap show only with an estimate. Guarded by WorkProjects. **Round four retest.** RV1211 showed no estimate graphic and TPLWEB still showed “Within the estimate.” [Paired live summaries](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-007-estimate-visibility.json).

**WRK-UI-008 · P3 · fixed and retested.** With the actual task row focused on terminal Find Task, e said “This row has nothing to edit.” The browser edited and reloaded priority and due date on the same fixture. Terminal selected Update still changes due dates, and individual bulk results are preserved. [Terminal shortcut](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-task-inline-list.json), [browser priority](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-browser-priority-saved.json) and [browser due date](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/WRK-05-browser-due-date-saved.json). **Refinement batch 8 (mr-moqui 481d4040a, mr-marble 4a3002bc):** e edits a row's click-to-edit values in a list that posts nowhere, and a task with no due date or priority can be given one. Guarded by moqui-tui's dynamic tests. Live retest (Dec 11, fresh instance target/ui-review/marble-review-c5823wha): passed: IRON-1, which had none, got a due date over SSH at 132 × 43. **Round four retest.** On the copied IRON-1 task, e exposed a blank Due Date and existing priority. Enter opened the date editor, the new date saved, and a fresh task search retained it. [Round four inline save](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/work/WRK-UI-008-inline-task-saved.json).

## 6. Batch record

### 2026-12-11 · Browser and terminal review

Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. Browser actor sessions used separate `*.localhost` hostnames. Review clock: CST. Revisions: Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`, framework `19c45bbee`. The approved fixture bootstrap passed 166 features.

The terminal batch used `marble.work`, `joe.developer` and `bob.developer`. The browser batch created UIRW1211 and checked the claim handoff and refusal reason. The coordinator added Joe and Bob to MarbleErpWork for the review. Evidence is [staged in the framework checkout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/work/).

### 2026-12-11 · Round two branch review

Used the copied disposable review instance `target/ui-review/marble-round2-cvPIYWYk` and HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. Initial revisions Marble `cc85ffba`, Mantle `0596ebec`, BOSS `47ea0a39` and framework `5381eaf3b`. Review clock CST. The round-two notes and evidence are in [the branch checklist](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/work/branches.md).

### 2026-12-11 · Round three branch review

The shared review ran in a disposable copy on HTTP 127.0.0.1:8192 and SSH 127.0.0.1:58661. The finance copy used 8193 and 58662. [Activity outcomes and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).

**2026-12-12 · CST · refinement of round 4.** The uncommitted fixes were reviewed, corrected and committed, the open findings fixed, and the steps the earlier rounds’ tool refused run with the user’s permission, all over SSH and curl on disposable runtimes (`target/ui-review/marble-r4refine-*`, loopback, mail kept in memory, stopped after). mr-moqui 170def6c2, mr-mantle 55ad56bb, mr-marble f6e45444; the commits are in each finding.
