# Marble ERP — UI review: My Account

My Account, under `/qapps/my`: Notifications, Messages, Calendar, Tasks, Requests, Time Entries, Expenses, Contact Info,
Git Access, Account and the Scheduled Finds kept by URL. The inventory and activities were checked against mr-marble
`7630ed35` on December 11, 2026. The [guide](ui-review-guide.md) holds the method, instance, criteria and templates; this
file holds My Account's activities, inventory, coverage and findings.

## 1. Scope and setup

My Account is left as it is (D5): its defects fixed, My Tasks and time with Marble's task and time ports, expense claims
and notifications of round 3, nothing else upgraded. [Work](ui-review-work.md) owns the project, task and request records
behind My Tasks and My Requests and decides the expense claims (WRK-12). [Setup](ui-review-setup.md) owns Party ›
Messages, which mounts My Account's message screens. [Shell](ui-review-shell.md) owns Reports › Scheduled reports, where
the scheduled finds are also listed.

- **Actors.** Every Marble group opens My Account (`MY_ACCOUNT`, allow). `joe.developer` and `bob.developer` (Mantle's
  demo employees of Ziziwork Services, password `moqui`) are added to `MarbleErpWork` as `john.doe` before any claim is
  submitted, the same preparation as Work's (Bob needs `PEOPLE_REQUEST_APPROVE` when a claim routes to him). Joe is the
  actor with records: BOSS's projects assign him tasks and time on `IRON`, `ACME` and `SUPP`, and he reported
  `BOSS_DEMO_PREQ_TRIAGE`. Bob, his manager (`BOSS_DEMO_MGR_JD`), decides his claims. `marble.work` is the group member
  with no records (the empty states). `worker` (password `moqui1!!`), the contractor of
  [WorkPlanToCashBasicFlow](../../mr-mantle/test/work/WorkPlanToCashBasicFlow.spec.js), assigned to project `TEST` with
  client and vendor rates, is added to `MY_ACCOUNT_USERS` as `john.doe` for MYA-07.
- **Records.** The tasks, time and request above ([30Projects](../../mr-boss/data/demo/30Projects.xml),
  [33ProjectTime](../../mr-boss/data/demo/33ProjectTime.xml), [32ProjectRequests](../../mr-boss/data/demo/32ProjectRequests.xml));
  the worker's received expense invoice of the flow (not editable: a draft is made in MYA-07); the approval notifications
  that Joe's submitted claims send to Bob (topic `PeopleExpenseApproval`). A scheduled find is prepared for MYA-11.
- **Fixtures and references.** [MyAccountRecords](../test/MyAccountRecords.spec.js), [MyAccountUpdate](../test/MyAccountUpdate.spec.js),
  [MyAccountNotifications](../test/MyAccountNotifications.spec.js), [AccountFactors](../test/AccountFactors.spec.js),
  [ScheduledFindEdit](../test/ScheduledFindEdit.spec.js), [TopicSubscriptions](../test/TopicSubscriptions.spec.js),
  [MessageRecipient](../test/MessageRecipient.spec.js); acceptance [MyAccountScreens](../test/acceptance/MyAccountScreens.spec.js)
  (every My Account screen as `worker`) and [GitScreens](../test/acceptance/GitScreens.spec.js) (Git Access).

## 2. Activities

### MYA-01 — Read and answer messages

- **Start.** `joe.developer`; `marble.work` for an empty inbox.
- **Actions.** User › Messages (Find Message): received and sent; Send Message to Bob Developer with a purpose. As Bob,
  open it, the thread, Reply on a single message; Edit Message's Add Purpose.
- **Expected result.** The thread lists both messages in order with sender, recipient and date; each user sees only their
  own messages.
- **Recovery.** Send with no recipient: check what happens (not settled from the source) and record it. A message's URL
  of another party's: not shown. A message with no To party (prepare one, as
  [MessageRecipient](../test/MessageRecipient.spec.js)'s `SPEC_MSG_NO_TO`) names its sender and no recipient.
- **Keys.** List keys, Enter opens a thread, the dialogs' Enter, Back.
- **Terminal.** `moqui tui --user joe.developer --path /apps/my`; Messages at 132 × 43, a thread at 80 × 24.

### MYA-02 — Keep one's calendar

- **Start.** `joe.developer`.
- **Actions.** User › Calendar (My Calendar): month, week and day; New Event with Bob as a party. Event Detail: Edit, Add
  Party, Add Note, the status.
- **Expected result.** The event is on both users' calendars; its detail shows the parties and notes on reload.
- **Recovery.** An event with its end before its start refused. Another party's event opens no Event Detail for Joe.
- **Keys.** The calendar's views, Enter on an event, the dialogs' Enter.
- **Terminal.** My Calendar at 132 × 43 (its terminal text) and 80 × 24.

### MYA-03 — Work one's tasks

- **Start.** `joe.developer`; his `ACME` and `IRON` tasks.
- **Actions.** User › Tasks (My Tasks): New Task. Task Detail of `ACME-2` (one of his): change the status, add Bob as an
  assignee, add himself as a Watcher, start the timer (`t`) and stop it.
- **Expected result.** The status moves through Mantle's task status; the watcher follows the task without a role; one
  timer runs at a time across My Account and Task Summary.
- **Recovery.** `marble.work`'s My Tasks is empty with its message. A confidential issue's task (prepare one, as
  MyAccountRecords does) is in neither My Tasks nor Task Detail for a non-owner. A posted change naming another party's
  task changes nothing.
- **Keys.** List keys, `t`, the dialogs' Enter.
- **Terminal.** My Tasks and Task Detail at 132 × 43; Task Detail at 80 × 24.

### MYA-04 — File and follow a request

- **Start.** `joe.developer`; `BOSS_DEMO_PREQ_TRIAGE` (his report).
- **Actions.** User › Request (My Requests): New Request. Open it and `BOSS_DEMO_PREQ_TRIAGE`: the status, a comment, a reply
  and an edit of his comment.
- **Expected result.** My Requests lists his own requests; Work sees the new request in Find Request's To review (WRK-09).
- **Recovery.** An HR case is not listed. Another party's request content is not shown. Another user's comment offers no
  Edit.
- **Keys.** List keys, Enter, the dialogs' Enter.
- **Terminal.** My Requests and Edit Request at 132 × 43; 80 × 24.

### MYA-05 — Record time and run the timer

- **Start.** `joe.developer`; this week's time on `SUPP`.
- **Actions.** User › Time Entries: Record Time on `SUPP-1`; Edit Time Entry; start the timer (`t`) and stop it.
- **Expected result.** The entry is listed with its hours; no rate is shown to Joe; the timer's entry appears when it
  stops.
- **Recovery.** An entry whose end is before its start refused. An entry already on an invoice is not changed.
- **Keys.** `t`, the dialog's Enter, list keys.
- **Terminal.** Time Entries at 132 × 43; Record Time at 80 × 24.

### MYA-06 — Claim expenses with receipts

- **Start.** `joe.developer`; two receipt files (a PDF and an image).
- **Actions.** Expense (Find Expense Invoice): New Expense Claim (Ziziwork Services, `SUPP`, a purpose). On its lines
  (Edit Expense Invoice Items): Add Invoice Item with a receipt, a second line, then Attach on a line without one and
  Replace on another. Submit (`S`); Withdraw (`u`) while it waits; Submit again. Make and submit three more, B, C and D
  (A and B for WRK-12, C and D for MYA-08). After WRK-12 returns B, correct it and submit; read it refused.
- **Expected result.** The band shows the stage, the decider's reason and "n line(s) without a receipt"; the list words
  each claim's stage; Bob gets one approval notification per claim.
- **Recovery.** Submit a claim with a line with no receipt: submitted, the missing receipts counted in the band, not
  refused. Submit again: answered as repeated. A line dated in the future, with no description or a zero amount: refused
  by name. Cancel (`x`) a draft.
- **Keys.** `S`, `u`, `x`, the dialogs' Enter.
- **Terminal.** The claim at 132 × 43; Attach at 80 × 24.

### MYA-07 — Invoice a contractor's expenses and time

- **Start.** `worker` (the preparation of §1); an hour recorded on a `TEST` task in Time Entries.
- **Actions.** Expense: Create Expense Invoice on `TEST`; Invoice Time adds the hour. On the lines add a travel line and
  Update; Submit (`S`). Make another draft and Cancel (`x`).
- **Expected result.** The time line shows read only with no Delete and Update leaves it out; the travel line saves
  through Mantle; Submit makes it Received.
- **Recovery.** A wrong time line is corrected at the time entry and invoiced again (Cancel, then Invoice Time). Neither
  the invoice nor its lines take a stamp, so a stale edit is not refused (§4). A receipt is a claim line's: none is
  offered here.
- **Keys.** `S`, `x`, the dialogs' Enter.
- **Terminal.** Edit Expense Invoice at 132 × 43; Invoice Time at 80 × 24.

### MYA-08 — Clear notifications and decide approvals

- **Start.** `bob.developer` with Joe's claims C and D waiting (MYA-06); any unread rows of `joe.developer`.
- **Actions.** User opens Notifications: Unread, Approvals and All with counts, each row linking its record. Approve claim
  C (asks first); Refuse claim D with a reason. As Joe, select unread rows and Mark read; Mark all read
  (`M`); Topic Subscriptions.
- **Expected result.** The decided claims leave Approvals and show their decision on Expense Claims (Work's) and in
  Joe's claims; each selected row reports its result.
- **Recovery.** Mark read on an approval waiting: refused ("an approval is decided, not read"); Mark all read leaves it.
  Refuse with no reason refused. A private topic is not offered in the subscriptions.
- **Keys.** `M`; the selection and the approval's row buttons have no key (by design).
- **Terminal.** Notifications at 132 × 43; Approvals at 80 × 24.

### MYA-09 — Keep the account secure: sessions, password and factors

- **Start.** `marble.work` signed in twice (the browser and the terminal); a disposable user for the password change.
- **Actions.** User › Account: the Sessions box ("This session" marked); select the other and Sign out; sign in again and
  Sign out other sessions (`W`). Change Password (the disposable user). Add Authenticator App and verify; Add Single Use
  Codes; Add Email Factor and verify the mailed code; Add SMS Factor if a provider is set.
- **Expected result.** The ended session's next request asks for sign-in; the single-use codes are shown once; each factor
  lists without its secret.
- **Recovery.** Sign out on this session: refused ("use Sign out"). A wrong authenticator or email code refused. Without
  captured mail or SMS the factor's verify is blocked: record it.
- **Keys.** `W`, the dialogs' Enter.
- **Terminal.** Account at 132 × 43 (the Sessions box); Change Password at 80 × 24.

### MYA-10 — Keep contact information and git access

- **Start.** `marble.work`.
- **Actions.** User › Contact Info: Add Email, Add Phone, Add Address, Update and Update Address. Git Access: New Access
  Token, Add SSH Key, remove both.
- **Expected result.** The changes are the user's own party's; the token is shown once, then only its name.
- **Recovery.** A post naming another user or party changes only the caller's own account. An SSH key that does not parse
  refused.
- **Keys.** The dialogs' Enter.
- **Terminal.** Contact Info at 132 × 43; Git Access at 80 × 24.

### MYA-11 — Reach a scheduled find kept by URL

- **Start.** `marble.sell`; prepare a scheduled find of Find Order for the user, as
  [ScheduledFindEdit](../test/ScheduledFindEdit.spec.js) does.
- **Actions.** Open `/qapps/my/User/ScheduledFinds` (not in the menu): the list, Update; Edit Scheduled Find: render mode,
  subject, schedule. Find it again in Reports › Scheduled reports under Mine (Shell's).
- **Expected result.** The edit changes only the form's fields; the same schedule is listed in both places.
- **Recovery.** A post naming another user, screen or save location sets none of them. `marble.work`'s list is empty.
- **Keys.** The path prompt in the terminal, Enter.
- **Terminal.** Scheduled Finds at 132 × 43 and 80 × 24.

### MYA-S — Supporting inspection

Inspect within the parent activity: the My Account root and User landing; the factor verify screens (Tools' screens, by
URL from Account's dialogs); Edit Request's comment helpers; Edit Time Entry. Open My Account once as each Marble demo
user to see that each reaches it, and sample `/apps/my` in plain HTML once.

## 3. Screen and mount inventory

Routes are relative to `/qapps/my`. A route whose source is another app's or another entry's file is a mount.

### / · MYA-S

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `/` | [MyAccount.xml](../screen/MyAccount.xml) | MYA-S, SHL-03 · opens User |

### Expense · MYA-06, MYA-07

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Expense` | [Expense.xml](../screen/MyAccount/Expense.xml) | MYA-06 · opens Find Expense Invoice |
| `Expense/EditExpenseInvoice` | [EditExpenseInvoice.xml](../screen/MyAccount/Expense/EditExpenseInvoice.xml) | MYA-06, MYA-07 · Dialogs — Invoice Time · Requires — invoiceId |
| `Expense/EditExpenseInvoiceItems` | [EditExpenseInvoiceItems.xml](../screen/MyAccount/Expense/EditExpenseInvoiceItems.xml) | MYA-06, MYA-07 · Dialogs — Add Invoice Item, Attach or Replace (a line's receipt) · Requires — invoiceId |
| `Expense/FindExpenseInvoice` | [FindExpenseInvoice.xml](../screen/MyAccount/Expense/FindExpenseInvoice.xml) | MYA-06, MYA-07 · Dialogs — New Expense Claim, Create Expense Invoice, Invoice Time |

### User · MYA-01 to MYA-05, MYA-08 to MYA-11

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `User` | [User.xml](../screen/MyAccount/User.xml) | MYA-S · opens Notifications |
| `User/Account` | [Account.xml](../screen/MyAccount/User/Account.xml) | MYA-09 · Dialogs — Change Password, Add Authenticator App, Add Single Use Codes, Add Email Factor, Add SMS Factor, Verify; the Sessions box |
| `User/Account/VerifyEmail` | [VerifyEmail.xml](../../../base/tools/screen/System/Security/UserAccount/UserAccountDetail/VerifyEmail.xml) | MYA-09 · mount of Tools' screen · Requires — userId, factorId |
| `User/Account/VerifySms` | [VerifySms.xml](../../../base/tools/screen/System/Security/UserAccount/UserAccountDetail/VerifySms.xml) | MYA-09 · mount of Tools' screen · Requires — userId, factorId |
| `User/Account/VerifyTotp` | [VerifyTotp.xml](../../../base/tools/screen/System/Security/UserAccount/UserAccountDetail/VerifyTotp.xml) | MYA-09 · mount of Tools' screen · Requires — userId |
| `User/Calendar` | [Calendar.xml](../screen/MyAccount/User/Calendar.xml) | MYA-02 · opens My Calendar |
| `User/Calendar/EventDetail` | [EventDetail.xml](../screen/MyAccount/User/Calendar/EventDetail.xml) | MYA-02 · Dialogs — Add Note, Edit, Add Party, Add · Templates — StatusWidgets.xml, PartyForms.xml · Requires — workEffortId |
| `User/Calendar/MyCalendar` | [MyCalendar.xml](../screen/MyAccount/User/Calendar/MyCalendar.xml) | MYA-02 · Dialogs — New Event · Render modes — html, qvt, tui, vuet |
| `User/ContactInfo` | [ContactInfo.xml](../screen/MyAccount/User/ContactInfo.xml) | MYA-10 · Dialogs — Add Email, Update, Add Phone, Add Address, Update Address |
| `User/ContactInfo/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/MyAccount/User/ContactInfo/UpdateContactInfo.xml) | MYA-10 · Templates — PartyForms.xml · hidden from the menu |
| `User/GitAccess` | [GitAccess.xml](../screen/MyAccount/User/GitAccess.xml) | MYA-10 · Dialogs — New Access Token, Add SSH Key |
| `User/Messages` | [Messages.xml](../screen/MyAccount/User/Messages.xml) | MYA-01 · opens Find Message |
| `User/Messages/EditMessage` | [EditMessage.xml](../screen/MyAccount/User/Messages/EditMessage.xml) | MYA-01 · Dialogs — Reply, Add Purpose · Templates — StatusWidgets.xml · Requires — communicationEventId |
| `User/Messages/FindMessage` | [FindMessage.xml](../screen/MyAccount/User/Messages/FindMessage.xml) | MYA-01 · Dialogs — Send Message · Templates — PartyForms.xml |
| `User/Messages/MessageThread` | [MessageThread.xml](../screen/MyAccount/User/Messages/MessageThread.xml) | MYA-01 · Requires — communicationEventId |
| `User/Messages/MessageThread/SingleMessage` | [SingleMessage.xml](../screen/MyAccount/User/Messages/MessageThread/SingleMessage.xml) | MYA-01 · Dialogs — Reply · Templates — StatusWidgets.xml · Requires — communicationEventId · hidden from the menu |
| `User/Notifications` | [Notifications.xml](../screen/MyAccount/User/Notifications.xml) | MYA-08 · Dialogs — Topic Subscriptions, Refuse; Approve asks first |
| `User/Request` | [Request.xml](../screen/MyAccount/User/Request.xml) | MYA-04 · opens My Requests |
| `User/Request/EditRequest` | [EditRequest.xml](../screen/MyAccount/User/Request/EditRequest.xml) | MYA-04 · Templates — StatusWidgets.xml, PartyForms.xml · Requires — requestId |
| `User/Request/EditRequest/RequestCommentNested` | [RequestCommentNested.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentNested.xml) | MYA-04 · mount of Request's comment screen (Work's) · Dialogs — Reply, Edit |
| `User/Request/EditRequest/RequestCommentReply` | [RequestCommentReply.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentReply.xml) | MYA-S · mount of Request's comment screen |
| `User/Request/EditRequest/RequestCommentUpdate` | [RequestCommentUpdate.xml](../screen/SimpleScreens/Request/EditRequest/RequestCommentUpdate.xml) | MYA-S · mount of Request's comment screen |
| `User/Request/MyRequests` | [MyRequests.xml](../screen/MyAccount/User/Request/MyRequests.xml) | MYA-04 · Dialogs — New Request |
| `User/ScheduledFinds` | [ScheduledFinds.xml](../screen/MyAccount/User/ScheduledFinds.xml) | MYA-11 · Dialogs — Update · out of the menu, kept by URL (D8) |
| `User/ScheduledFinds/EditScheduledFind` | [EditScheduledFind.xml](../screen/MyAccount/User/ScheduledFinds/EditScheduledFind.xml) | MYA-11 · Requires — screenScheduledId · hidden from the menu |
| `User/Task` | [Task.xml](../screen/MyAccount/User/Task.xml) | MYA-03 · opens My Tasks |
| `User/Task/MyTasks` | [MyTasks.xml](../screen/MyAccount/User/Task/MyTasks.xml) | MYA-03 · Dialogs — New Task |
| `User/Task/TaskDetail` | [TaskDetail.xml](../screen/MyAccount/User/Task/TaskDetail.xml) | MYA-03 · Templates — StatusWidgets.xml, PartyForms.xml · Requires — workEffortId |
| `User/TimeEntries` | [TimeEntries.xml](../screen/MyAccount/User/TimeEntries.xml) | MYA-05, MYA-07 · Dialogs — Record Time · Templates — FacilityTransitions.xml, WorkTransitions.xml |
| `User/TimeEntries/EditTimeEntry` | [EditTimeEntry.xml](../screen/SimpleScreens/Party/PartyTimeEntries/EditTimeEntry.xml) | MYA-05 · mount of Party's Edit Time Entry (Setup's) · Templates — FacilityTransitions.xml, WorkTransitions.xml |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
|---|---|
| [StatusWidgets.xml](../template/basic/StatusWidgets.xml) | User (calendar, messages, requests, tasks) |
| [PartyForms.xml](../template/party/PartyForms.xml) | User (calendar, contact info, messages, requests, tasks) |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | User (time entries) |
| [WorkTransitions.xml](../template/work/WorkTransitions.xml) | User (time entries) |

### Reconciliation

No My Account screen is unreached: the three dead copies of the request comment screens under
`screen/MyAccount/User/Request/EditRequest/`, which Edit Request's mounts of Request's own screens shadowed, were deleted
(Dec 11).

## 4. Verification and design reconciliation

References, not coverage:

| Spec | Covers | Does not cover |
|---|---|---|
| [MyAccountRecords](../test/MyAccountRecords.spec.js) | posts naming another party's records, another party's message and request content, another's event, a confidential task, My Requests without HR cases | the screens' layout and keys |
| [MyAccountUpdate](../test/MyAccountUpdate.spec.js) | the account update changes the caller's own account only | contact information's dialogs |
| [MyAccountNotifications](../test/MyAccountNotifications.spec.js) | Mark read, an approval refused from the selection, Mark all read, Refuse and Approve | the queues' layout; no regression spec renders Notifications |
| [AccountFactors](../test/AccountFactors.spec.js) | no authenticator secret in the list, the verify against the user's own factors, Sign out of the user's other session (one qvt render) | the email and SMS factors' delivery |
| [ScheduledFindEdit](../test/ScheduledFindEdit.spec.js), [TopicSubscriptions](../test/TopicSubscriptions.spec.js), [MessageRecipient](../test/MessageRecipient.spec.js) | the scheduled find's fields, the subscriptions' own rows, a message with no To party | the screens' use |
| [WorkTierC](../test/WorkTierC.spec.js) | a contractor's expense line updated beside a time line | the claim's screens |
| [MyAccountScreens](../test/acceptance/MyAccountScreens.spec.js), [GitScreens](../test/acceptance/GitScreens.spec.js) (acceptance) | every My Account screen rendered as `worker`; Git Access' token shown once | any action beyond the render; run only with the user's permission |
| mr-mantle [ExpenseClaims](../../mr-mantle/test/humanres/ExpenseClaims.spec.js), [ExpenseInvoiceSubmit](../../mr-mantle/test/humanres/ExpenseInvoiceSubmit.spec.js) | the claim and expense invoice services | My Account's screens |

| Design-only candidate | Disposition |
|---|---|
| My Account beyond its defects and the task, time, expense, notification and session ports | Left as it is (D5) |
| Scheduled finds replaced by the framework's report screens | Done for new ones (D8); the old screens out of the menu, kept by URL |
| A contractor's expense invoice and lines take no stamp | Left: Mantle's services take none ([MR-Upgrade](MR-Upgrade.md) §11, Work) |
| The list words the stages of the user's newest 200 claims | Left ([impl-r3-work](impl-r3-work.md)) |
| Notifications rendered by no regression spec | Left for the budget ([impl-r3-reports](impl-r3-reports.md)) |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
|---|---|---|
| MYA-01 — Read and answer messages | exercised / passed | Joe sent internal fixture message 100052 to Bob, who opened it and replied as 100054. The thread linked both messages. Marble Work's list omitted it and opening the same thread said it was not theirs. Add Purpose, sends without a recipient and the terminal reply remain. [Browser notes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-01-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-01-terminal.json) Round two. Bob added Purpose and replied from SSH. Reply 100102 opened the thread at 80 × 24. Joe’s blank-recipient submission saved and appeared in his list as Received Message without a To value. [Purpose and reply](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-01-terminal-purpose-reply.json), [No-recipient outcome](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-01-no-recipient.json). Round three. Joe opened recipientless message 100103. Its thread showed Joe as sender and no recipient at both terminal sizes. The unrelated Work actor was refused fixture message 100052. [MYA-01-no-to-detail](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-01-no-to-detail.json), [MYA-01-unrelated-message](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-01-unrelated-message.json) |
| MYA-02 — Keep one's calendar | exercised / passed | Joe created local event 100025, added Bob and a note, and verified them on reload. After the calendar read fix, Joe and Bob both saw it in Month, Week and Day with no source error. Marble Work's unrelated calendar did not list it. MYA-UI-003 fixed. Invalid end-date validation and the terminal event journey remain. [Browser notes and retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-02-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-02-terminal.json) Round two. Terminal created 100041 for Dec 15 with −1 estimated hour, then cancelled the fixture and verified the status history. New Event offers Start Date and estimated duration. Finding MYA-UI-005 records the negative value accepted. [Negative duration saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-02-negative-duration.json), [Fixture cancelled](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-02-cancel-confirmed.json). Round three. Bob saved a private event 100044. Joe’s normal detail link was refused at both sizes. Start plus duration is the only creation form. The negative duration accepted in the previous round remains MYA-UI-005. [MYA-02-bob-private-event](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-02-bob-private-event.json), [MYA-02-event-refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-02-event-refused.json) Round four. The negative estimate failed with HOURS_NEGATIVE, and the same dialog saved a one-hour event. The terminal error includes entity internals, recorded as MYA-UI-007. [Negative and corrected calendar form](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/my-account/MYA-UI-005-calendar-negative-estimate.json). |
| MYA-03 — Work one's tasks | exercised / passed | Joe created and approved task 100029, assigned Bob, and started and stopped the timer. Marble Work's My Tasks showed its own review task and omitted Joe's. The watcher, concurrent timer handoff, confidential fixture and terminal changes remain. [04-05-07-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-03-04-05-07-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-03-terminal.json) Round two. Joe added himself from Add Party with no Role control. Starting ACME-2 stopped the timer on 100029. Reload showed only ACME-2 running, and it was stopped after verification. [Party add and timer handoff](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-03-timer-handoff.json). Round three. Joe could neither find the confidential assigned task R3CONFTASK in My Tasks nor open its normal detail, which refused him. Prior checks exercised self-assignment and one active timer, including the Work and My Account mounts. [MYA-03-confidential-task](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-03-confidential-task.json), [round-three-fixtures](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/work/round-three-fixtures.json) |
| MYA-04 — File and follow a request | exercised / passed | Joe submitted request 100013, then added a comment. The request appeared in My Requests and in Work's To review. Reply, edit, HR case and another user's content checks remain. [MYA-03-04-05-07-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-03-04-05-07-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-04-terminal.json) Round two. Joe updated his own comment and replied on 100013. The unrelated Marble Work user was refused the request. [Own comment edited](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-04-own-comment-update.json), [Reply saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-04-replied.json), [Unrelated request refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-04-other-claimant.json). Round three. Joe could not list the prepared HR case in My Requests, and the previous unrelated user was refused the request. On the same synthetic request 100013 Joe saw Reply without Edit on the distinct staff comment, and Edit and Reply on his own comment. Previously saved own comment, edit, self-service reply and Work triage were retained. [MYA-04-hr-case-filter](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-04-hr-case-filter.json), [MYA-04-shared-staff-comment-claimant-view](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-04-shared-staff-comment-claimant-view.json), [MYA-04-staff-comment-edit-scope](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-04-staff-comment-edit-scope.json) |
| MYA-05 — Record time and run the timer | exercised / passed | Reversed times were refused. The corrected time saved 0.25 hours on SUPP-1, and inline Update saved the amended comment. No rate was populated in the tested record. Joe's timer starts and stops were observed in MYA-03. The already-invoiced refusal and terminal save remain. [MYA-03-04-05-07-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-03-04-05-07-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-05-terminal.json) Round two. Attempting to change invoiced fixture time MUI1211_SUPP_RATED was refused because the week is submitted. Reload retained the original comment and hours. [Refusal and unchanged reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-05-billed-time-attempt.json). Round three. Joe’s unlocked synthetic SUPP-1 entry saved the new end 16:45 at both sizes, keeping its independently entered 0.5 hours. The worker’s separate time entry linked to invoice 100262 exposed only Comments for edit, so its time and billed hours were locked without relying on the submitted-week guard. The earlier invalid time and timer workflows passed. [MYA-05-edit-owned-saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-05-edit-owned-saved.json), [MYA-05-isolated-invoice-edit-guard](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-05-isolated-invoice-edit-guard.json), [MYA-07-reinvoice-corrected-entry](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-07-reinvoice-corrected-entry.json) |
| MYA-06 — Claim expenses with receipts | exercised / passed | Joe made four separate claims. A (100154) retained its two lines and could submit, withdraw and submit again with one missing receipt counted. Curl attached a PNG and replaced the PDF, with each download matching the fixture. On B (100157), Joe attached the returned claim's PNG and resubmitted, and Bob refused it. Date and zero-value validation, repeat submit and Cancel remain. MYA-UI-002. [Browser notes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-06-browser.txt) and [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-06-terminal-items.json). Round two. Dates well into the future, zero and empty descriptions were refused. A corrected item saved and the independent draft 100205 was cancelled. The next-day boundary is MYA-UI-004. The new claim showed the correct project in both renders. [Validation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-06-negative-items.json), [Cancellation](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-06-cancel-confirmed.json), [Browser claimant project](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-002-claimant-project.json). Round three. Claim 100256 submitted despite the missing receipt and repeat Submit left it waiting with one approval row. Claim 100259 showed the manager’s refusal reason on reload. Prior receipt actions passed. MYA-UI-004 remains because tomorrow’s purchase was saved even though the validation says today or earlier. [MYA-06-repeat-claim-line](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-06-repeat-claim-line.json), [MYA-08-waiting-read-refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-08-waiting-read-refusal.json), [MYA-06-claimant-refusal-reload](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-06-claimant-refusal-reload.json) Round four. The purchase-day boundary now refuses tomorrow and accepts today on the claimant's own claim. The Mantle regression checks both expense claim and contractor invoice writers. Prior curl receipt and submission retests remain the evidence for those paths. [Purchase-day retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/my-account/MYA-UI-004-expense-calendar-date-live.json). |
| MYA-07 — Invoice a contractor's expenses and time | exercised / passed | Worker invoiced the fresh TEST-001 hour on 100164 as a read-only $40.00 line, added $9.50 travel, and submitted the $49.50 invoice to Received. Separate draft 100165 cancelled. Correcting then reinvoicing the time and terminal invoice mutations remain. [MYA-03-04-05-07-browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-03-04-05-07-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-07-terminal.json) Round two. Worker entered one new TEST-001 hour. Draft 100210 added it as a $40 item via Invoice Time at 80 × 24 and cancelled after confirmation at 132 × 43. Worker added the freed hour to 100212, which submitted and showed Received. [New hour and worker draft](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-07-worker-time-saved.json), [Invoiced time and cancelled draft](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-07-time-invoice-and-cancel.json), [Reinvoiced and submitted](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-07-reinvoice-after-cancel.json). Round three. At 80 × 24 the worker added the synthetic TEST time to 100261 and cancelled it. Its released entry’s end saved as 18:15. Invoice 100262 picked up the corrected entry and submitted as Received for $40. The hours field had remained 1, and that was the quantity billed. [MYA-07-third-hour-attached-cancelled](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-07-third-hour-attached-cancelled.json), [MYA-07-released-entry-corrected](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-07-released-entry-corrected.json), [MYA-07-reinvoice-corrected-entry](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-07-reinvoice-corrected-entry.json) |
| MYA-08 — Clear notifications and decide approvals | exercised / passed | Bob approved C (100158) with confirmation and refused D (100159) with a reason. Both left Approvals. In the terminal he opened subscriptions and the Approvals view. Joe's read actions, queue retention and terminal decisions remain. MYA-UI-001. [Browser notes](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-08-browser.txt) and [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-08-terminal-probe.json). Round two. Bob’s new QVT notification opened Marble HR claim 100204, with decision buttons. The revised QVT retains the Commons resolver’s normal browser navigation. Regression MyAccountNotifications passed 2/2. Joe’s terminal Mark all read reported 29 read and reloaded with Unread 0 at both terminal sizes. [Authorized target](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-001-new-target.json), [Exact fixture topic refresh](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-001-fixture-topic-refresh.json), [Joe’s Mark all read](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-08-terminal-read-actions.json). Round three. Bob’s waiting notice refused selected Mark read. Mark all left the waiting approvals. At 80 × 24 Refuse declined an empty reason and then saved a reason. Joe selected only his UIRW1211-3 assignment notice. Mark read named the notice and Unread fell from 3 to 2 at both widths. [MYA-08-waiting-read-refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-08-waiting-read-refusal.json), [MYA-08-terminal-refusal-done](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-08-terminal-refusal-done.json), [MYA-08-selected-final](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-08-selected-final.json) |
| MYA-09 — Keep the account secure: sessions, password and factors | exercised / passed | Opened Account and Change Password in the terminal. On the original browser screen, Row Actions → Sign out removed exactly the selected peer, preserved the primary session and sent the peer's next request to Login. Bulk sign-out, self-refusal, password and factor workflows remain. [Menu](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-09-session-original-row-actions.json), [browser result](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-09-session-original-one-revoked.json), [peer request](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-09-session-peer-original-next-request.json), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-09-terminal.json) Round two. Two independent authenticated sessions of the disposable Sell fixture exposed Sign out other sessions. The action preserved its initiating session and redirected the other to Login. The account’s password form refused mismatched confirmation and the original password still authenticated. [Bulk sign-out outcome](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-09-bulk-sessions.json), [Mismatched password refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-09-password-mismatch.json). Round three. Password changed and a fresh login worked. The authenticator refused the wrong code and verified the actual test authenticator. Backup codes showed once and disappeared on reload. The synthetic email factor saved and showed Verify, but the ordinary app has no way to read the in-memory code. No SMS provider was offered. A selected current-session refusal still needs a current session row that can be selected. [MYA-09-password-changed](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-09-password-changed.json), [MYA-09-factor-results](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-09-factor-results.json), [MYA-09-email-factor-setup](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-09-email-factor-setup.json) **Refinement, Dec 12.** Still blocked: the emailed code is kept in memory by the capture and no SMS provider is set up. **Dec 12, the codes and the provider.** AccountFactorFixtures makes a disposable user and points the server’s mail and texts at a sink on this machine. The emailed and the texted code each verified its factor, a wrong one was refused, and the next sign-in asked for a second factor. Signing out this session from the list is refused: “use Sign out”. [Factors](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-09-factors.json), [this session](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-09-this-session.json), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-09-terminal-factors.json). |
| MYA-10 — Keep contact information and git access | exercised / passed | Terminal checked Contact Info and Git Access. As Marble Setup, added reserved fixture phone +1-202-555-0148, updated its extension to 23 and verified after refresh, then removed it and verified the no-phone state. Email/address updates, git token/key lifecycle and invalid credential cases remain. [Add phone](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-10-assist-add.txt), [Update and remove](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-10-assist-update.txt), [Git Access](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-10-terminal.json) Round two. The terminal rejected a malformed public key. A disposable QVT Git token was displayed once, survived reload as a list row and was revoked. A one-use synthetic Ed25519 public key was added and removed. Evidence keeps verification flags. [Malformed key refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-10-invalid-ssh-key.json), [Token and key removal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-10-credential-lifecycle.json). Round three. Joe added a reserved test email and postal address through his own form. Joe then saved and reloaded the updated fixture email and address. The existing MyAccountRecords defensive regression confirmed that naming another party left that party’s contact intact. Earlier Git credential and phone lifecycles passed. [MYA-10-add-email-address](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-10-add-email-address.json) [Contact update](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-10-updated-contact-reload.json), [Existing ownership regression](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-10-existing-defensive-regression.txt). |
| MYA-11 — Reach a scheduled find kept by URL | exercised / passed | Marble Sell scheduled saved Find Order 100000 and updated hidden Scheduled Finds to XLSX and day 1 at 06:00. Shell confirmed the same saved find under Mine. Marble Work's legacy list was empty at both terminal sizes. Sell terminal and edit-boundary checks remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-11-browser.txt), [Empty list](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-11-terminal-empty.json), [Shell Mine](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/../shell/SHL-07-schedules-mya-handoff.json) Round two. Sell’s saved schedule appeared in the hidden terminal list at both sizes. [Existing Sell schedule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-11-sell-terminal.json). Round three. A Work user could read the Sell user's test schedule on its edit page. MYA-UI-006 fixed the ownership check. Live retest returned Scheduled find is not available at both terminal sizes and the Sell owner still saved and reloaded a subject. ScheduledFindEdit passed both features, including the existing form-fields-only check. [MYA-11-unrelated-schedule](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-unrelated-schedule.json), [MYA-11-unrelated-retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-unrelated-retest.json), [MYA-11-owner-retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-owner-retest.json) |
| MYA-S — Supporting inspection | inspected | Opened the My Account root and User landing as Joe in the terminal. Other Marble actors, hidden helpers and plain HTML remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-S-terminal.json). |

**MYA-UI-001 · P2 · fixed and retested.** Bob Developer, MYA-08, 1920 × 1080 light. The notification link for claim 100158 opened BOSS People and showed `View not permitted`. The same actor could open that claim through Marble HR, and perform the decision from the notification row. The wrong link prevents the reviewer from opening the claim and its receipts through the notification. Owning layer to confirm: notification's claim link in Mantle or the app adapter. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-08-browser.txt). **Refinement batch 4 (decided: BOSS's resolver; mr-boss 1fa1a416):** the claim topic opens through Commons' openRecord: People's claim page for one Expenses opens to, else Marble's HR claim page for a holder of its HumanRes grant. Guarded by PeopleExpenses. Round two retest passed in QVT. Copied round-one notifications retain the stored old link. A targeted admin data load refreshed the exact current PeopleExpenseApproval topic row. A new notice for claim 100204 then used Commons’ resolver, but the shell rewrote its /apps link to an empty /qapps path. QVT now keeps native browser navigation for Commons’ resolver links. Bob clicked the new notice and opened the authorized Marble HR claim with Approve and Refuse. [Old stored link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-001-approver-target.json), [targeted seed load](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-001-fixture-topic-refresh.json) and [fixed browser link](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-001-new-target.json). **Refinement batch 8 (mr-moqui 481d4040a, mr-marble 4a3002bc):** the cause was the shell taking links to transitions, so downloads and toasts failed the same way: it leaves such a path to the browser now, and the Notifications workaround is gone. Guarded by the framework's menu and qvt tests and the WebrootVue.qvt client spec. Live retest: a download kept the page, and a Commons record link opened the order with one Back returning.

**MYA-UI-002 · P3 · fixed and retested.** Joe Developer, MYA-06, 1920 × 1080 light. Claim 100157's Project label had an empty value on the claimant edit page after choosing IronStone support desk. Bob's HR queue showed the same claim with IronStone support desk. This makes the claimant unable to verify the chosen project on their detail page. Owning layer: Marble's claimant expense detail. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-06-browser.txt). **Refinement batch 3 (2cd2bd55):** the page showed the invoice's rootWorkEffortId, which a claim does not set; a claim now shows get#Claim's projectName. Round two retest passed. New claim 100204 showed IronStone support desk to Joe Developer in the terminal and in the reloaded browser detail. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-002-create-claim.json) and [browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-UI-002-claimant-project.json).

**MYA-UI-003 · P1 · fixed and retested.** Joe and Bob Developer, MYA-02, desktop light. My Calendar originally showed 0 events with events and tasks read errors in all views. The browser's calendar reads were refused at Mantle's REST artifact even though both fixture actors held the intended Marble roles. Marble's My Account calendar now serves both feeds through its own read-only transitions, with the signed-in party resolved on the server. On the same runtime at 1280 × 720, both actors saw the saved event 100025 in Month, Day and Week with no source error. Marble Work did not see it. The event link opened the saved note and Bob's assignment. `MyAccountRecords` passed 6/6, including the signed-in event and task feed ownership check. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/MYA-02-browser.txt) **Refinement batch 0:** the same Mantle REST feeds, which only ADMIN may use, were on the Asset, Facility and Party calendars (STK-13, STK-14, SET-12 sampled only their terminal twins). Each now reads its own read-only `getCalendarEvents`/`getCalendarTasks` for a record the user finds, and Party Calendar's terminal month reads `template/work/CalendarMonth.js`. `MyAccountRecords` now also asks for another party in the query and gets only the user's. Browser retest of the three record calendars is in the refinement retest. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed for the shared cause: Party Calendar's feeds as marble.setup answer 200 (another's restricted event as Busy) where Mantle's REST still answers 403; Facility (ZIRET_WH) and Asset calendars as marble.stock answer 200.

**MYA-UI-004 · P3 · fixed and retested.** Joe Developer, MYA-06, 132 × 43 terminal. On Dec 11, claim item 100204/01 accepted a purchase dated Dec 12 and the approval detail showed Dec 12. A Dec 18 date was refused with DATE_FUTURE and a message that only today or earlier is accepted. Mantle’s expense-date check allows a 24-hour tolerance. The user-facing rule and the result differ at the day boundary. Owning layer: Mantle expense validation. [Tomorrow accepted](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-06-validation.json) and [farther future refused](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-06-negative-items.json). **Refinement batch 8 (mr-mantle 9544f124):** the day is compared by the user's calendar; the 24 hours of slack took tomorrow. Guarded by ExpenseInvoiceSubmit. **Round four retest.** The calendar-day boundary passed in the ordinary claimant form and in ExpenseInvoiceSubmit. [Tomorrow refused and today saved](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/my-account/MYA-UI-004-expense-calendar-date-live.json).

**MYA-UI-005 · P3 · fixed and retested.** My Calendar’s New Event accepted −1 for Est. Hours. Event 100041 saved and reloaded with the negative estimate. Joe cancelled the synthetic event afterward. Owning layer is the calendar event form and Work Effort validation. [Negative estimate](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-02-negative-duration.json), [Cancelled fixture](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/MYA-02-cancel-confirmed.json). **Refinement batch 8 (mr-mantle 9544f124):** negative estimates, durations, hours left and hours allowed are refused on every write of a work effort. Guarded by WorkProjectServices. **Round four retest.** Joe’s New Event refused −1 with HOURS_NEGATIVE and saved the same event after he changed it to one hour. [Live correction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/my-account/MYA-UI-005-calendar-negative-estimate.json).

**MYA-UI-007 · P3 · fixed and retested.** New Event’s validation exposes the entity name and WorkEffortHoursNotNegative hook before the message about duration. At 132 × 43 the status line truncates the explanation after the internal details. The dialog stays open and a corrected duration saves. [Terminal refusal and correction](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-4/my-account/MYA-UI-005-calendar-negative-estimate.json). **Refinement, Dec 12 (mr-moqui 170def6c2, mr-mantle 6f7c4eb2).** A refusal thrown by an entity ECA rule reaches the person as thrown, in every app; the rule is named in the log only. Guarded by the framework’s eca_tests and WorkProjectServices. The line now reads “HOURS_NEGATIVE: The estimated duration cannot be negative”. [Refusal](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-UI-007-negative-duration.json).

**MYA-UI-008 · P2 · fixed and retested.** Add SMS Factor was never offered, whatever the server’s texting: the screen asked where the SMS service’s file is, which has no answer in MR Moqui. The same test was in BOSS’s and the Tools’ account screens. **Dec 12 (mr-moqui fad2ac64e, mr-marble 0eb96cab, mr-boss 83ba51b9).** It is offered when the system has a number to text from. Guarded by the framework’s SmsJmp. [Factors](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-09-factors.json).

**MYA-UI-009 · P3 · fixed and retested.** For up to a minute after signing in, the Sessions box did not list the session itself, so it could be empty: web sessions are written in the background. **Dec 12 (mr-moqui fad2ac64e).** The current session is always listed; another sign-in may still take that minute. Guarded by BrowserSmoke. [This session](../../../../../plans/ui-refinement-evidence/2026-12-12-marble-refinement/my-account/MYA-09-this-session.json).

**MYA-UI-006 · P1 · fixed and retested.** Marble Work’s Scheduled Finds list was empty, but opening the known Sell fixture’s edit page returned the screen path, schedule, format and subject. The self-service screen now checks ownership before rendering or updating. Work received “Scheduled find is not available” at 132 × 43 and 80 × 24. Sell saved and reloaded its own fixture. ScheduledFindEdit passed both focused regressions. [Before](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-unrelated-schedule.json), [unrelated retest](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-unrelated-retest.json) and [owner edit](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/MYA-11-owner-retest.json).

## 6. Batch record

### 2026-12-11 · Browser and terminal review

Disposable runtime `target/ui-review/marble-review-uhf1swot`, HTTP `127.0.0.1:8190`, SSH `127.0.0.1:58659`. Browser actor sessions used separate `*.localhost` hostnames. Review clock: CST. Revisions: Marble `f1aa0173`, Mantle `b6ae85af`, BOSS `2a8ff28e`, framework `19c45bbee`. The approved fixture bootstrap passed 166 features.

The terminal batch used `marble.work`, `joe.developer`, `bob.developer` and `worker`. Browser checks used Joe, Bob and `marble.sell`. The coordinator added Joe and Bob to MarbleErpWork and worker to MY_ACCOUNT_USERS. Synthetic receipts and the shared scheduled-find check are linked above. Evidence is [staged in the framework checkout](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/my-account/).

### 2026-12-11 · Round two branch review

Used the copied disposable review instance `target/ui-review/marble-round2-cvPIYWYk` and HTTP `127.0.0.1:8192` and SSH `127.0.0.1:58661`. Initial revisions Marble `cc85ffba`, Mantle `0596ebec`, BOSS `47ea0a39` and framework `5381eaf3b`. Review clock CST. The round-two notes and evidence are in [the branch checklist](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-2/my-account/branches.md).

### 2026-12-11 · Round three branch review

The shared review ran in a disposable copy on HTTP 127.0.0.1:8192 and SSH 127.0.0.1:58661. The finance copy used 8193 and 58662. [Activity outcomes and evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble-round-3/my-account/branches.md).

**2026-12-11 · CST · refinement of rounds 2 and 3.** Batch 5 corrected the uncommitted fixes and the same causes beside them;
batches 6 to 8 took the open findings (Money and Sell; Setup, Stock and Buy; Work, My Account, Shell and the framework). The
commits are in each finding. Live retests ran on `target/ui-review/marble-review-c5823wha` (HTTP 8190, stopped after).

**2026-12-12 · CST · refinement of round 4.** The uncommitted fixes were reviewed, corrected and committed, the open findings fixed, and the steps the earlier rounds’ tool refused run with the user’s permission, all over SSH and curl on disposable runtimes (`target/ui-review/marble-r4refine-*`, loopback, mail kept in memory, stopped after). mr-moqui 170def6c2, mr-mantle 55ad56bb, mr-marble f6e45444; the commits are in each finding.

**2026-12-12 · CST · the items left open.** Retested on `target/ui-review/marble-r4open-*` (loopback, stopped after), with the mail and texts of the server kept by review-sink.py. The commits are in each finding.
