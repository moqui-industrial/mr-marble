# Marble ERP — UI review: My Account

My Account, under `/qapps/my`: Notifications, Messages, Calendar, Tasks, Requests, Time Entries, Expenses, Contact Info,
Git Access, Account and the Scheduled Finds kept by URL. The inventory and activities were checked against mr-marble
`ebf15b23` on December 11, 2026. The [guide](ui-review-guide.md) holds the method, instance, criteria and templates; this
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

| Screen | Disposition |
|---|---|
| [screen/MyAccount/User/Request/EditRequest/RequestCommentNested.xml](../screen/MyAccount/User/Request/EditRequest/RequestCommentNested.xml) | Dead copy: My Account's Edit Request mounts the SimpleScreens version under this name; decided Dec 11 to delete |
| [screen/MyAccount/User/Request/EditRequest/RequestCommentReply.xml](../screen/MyAccount/User/Request/EditRequest/RequestCommentReply.xml) | Dead copy, as above |
| [screen/MyAccount/User/Request/EditRequest/RequestCommentUpdate.xml](../screen/MyAccount/User/Request/EditRequest/RequestCommentUpdate.xml) | Dead copy, as above |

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
| MYA-01 — Read and answer messages | pending | |
| MYA-02 — Keep one's calendar | pending | |
| MYA-03 — Work one's tasks | pending | |
| MYA-04 — File and follow a request | pending | |
| MYA-05 — Record time and run the timer | pending | |
| MYA-06 — Claim expenses with receipts | pending | |
| MYA-07 — Invoice a contractor's expenses and time | pending | |
| MYA-08 — Clear notifications and decide approvals | pending | |
| MYA-09 — Keep the account secure: sessions, password and factors | pending | |
| MYA-10 — Keep contact information and git access | pending | |
| MYA-11 — Reach a scheduled find kept by URL | pending | |
| MYA-S — Supporting inspection | pending | |

No findings yet.

## 6. Batch record

No batch yet. A batch records its date, the revisions of mr-marble, mr-mantle, mr-boss and the framework, the runtime and
its port, the users, the activities run, the evidence directory, the findings opened, and what is blocked or left.
