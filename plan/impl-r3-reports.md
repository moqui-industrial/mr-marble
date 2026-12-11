# MR Upgrade round 3, batch `r3reports`: the report builder, wiki, notifications, sessions, the conversation and files

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) D8 (the report builder), §6.13 C (wiki, notifications, account sessions) and D4
(the conversation and files), with the user's decisions of Dec 10, on branch `mru/r3reports` of mr-marble and mr-boss.
Mantle is unchanged, and nothing of `ironstone.*` is called by Marble (D1): the report screens, the wiki, notification and
session services are the framework's, and the conversation and files are mr-boss's, extending Marble only where both are
installed.

## What was built

**The report builder (D8)**, `screen/SimpleScreens/Reports.xml` and `Reports/`, `data/ZmeMarbleErpSetupReportsData.xml`:

- Marble's menu has **Reports** (menu group Reports) in place of Custom Reports and Report Builder. It mounts the framework's
  report screens as `docs/tools/Monitoring.md` "Mounting the report screens" and BOSS Insights do: the dashboard list
  (`Reports/Dashboards`, Tools' Home with the type fixed to dashboard), a dashboard (`Reports/Dashboard`) and the definition
  editor (`Reports/DashboardEditor`, dashboards and reports) included in Marble's own screens with the transitions Marble
  offers (never the editor's `import`); Explore, Compare (`Split`, hidden) and Scheduled reports with its detail and delivery
  by location. `Reports.xml`'s always-actions set `reportLinks` (every link to Marble's screens; no panel library, playlist,
  wall display, analysis, alert, log context, import or drill), `reportPolicy` (no alerts; sharing a dashboard of one's own
  with a group one is in; the last 30 days) and `reportHiddenComponents`, computed as every installed component but `mr-mantle`
  and `mr-marble`: of the shipped dashboards only Mantle's and Marble's are listed (the framework takes a list of components
  to leave out, so the allow-list is written as its complement); a definition a user saved belongs to no component and is
  listed by the engine's own rule.
- **Out of the menu, still reachable**: `marble.xml`'s `SimpleReport` and `QuickViewReport` items are `menu-include="false"`,
  and My Account's `User/ScheduledFinds` is `default-menu-include="false"`. A scheduled find made before is also listed in
  Reports › Scheduled reports under Mine (the framework's `find#ScreenSchedules`).
- Palette actions **Dashboards** and **Scheduled reports**. `docs/Upgrading.md` has a paragraph on where the reports went and
  the one file an existing database loads.

**Wiki (§6.13 C)**, `screen/SimpleScreens/Wiki/wiki.xml`, `WikiSpaces.xml`:

- A page's **Move or rename** `M`: another space (the spaces the user may view, `get#UserWikiSpaces`), another parent
  (`getSpacePages` by the chosen space) and a name, with a note; `move#WikiPage` moves it with its children, files and history
  and keeps an alias at the old path. Not offered on a space's root page, which the service refuses.
- **Restore version** `V`, on a page opened at an older version (its history's version links): `restore#WikiPageVersion` writes
  its text back as the newest version.
- **Search pages** on Wiki Spaces: a text and an optional space, `search#WikiPages` (the spaces the user may view, never a
  restricted page they may not; by the search documents where search runs, else by the page paths), each result linking its
  page.

**Notifications (§6.13 C)**, `screen/MyAccount/User/Notifications.xml`:

- The list is the framework's `get#UserNotifications` (both inboxes), unread by default, with **Unread**, **Approvals** (the
  approvals waiting) and **All** as queues, the message linking its record, topic, from, sent and read.
- **Mark read** on the selection, each row on its own with its result (`ListSelection.run`): an approval waiting is refused
  ("an approval is decided, not read", as the framework's mark-all leaves it), a row that is not the user's is not found, one
  read already says so. **Mark all read** (`mark#NotificationsViewed` with no ids) leaves the approvals waiting.
- An approval's row: **Approve** (asks first: the decision is final for the message) and **Refuse** with its reason (no
  default; the topic's `refuseReasonRequired` is the service's check), `approve#` and `refuse#NotificationMessage`.
- Topic subscriptions are as they were. The old `viewed` transition, a direct update of `NotificationMessageUser`, is gone.

**Account sessions (§6.13 C)**, `screen/MyAccount/User/Account.xml`:

- A **Sessions** box: the user's signed-in sessions (`find#Sessions` with `activeOnly`: the visit's key, device, address,
  place, started, last seen, "This session"). **Sign out** on the selection ends each on its own with its result, never this
  one ("use Sign out"), and **Sign out other sessions** ends the rest (`revoke#Sessions` with `allOthers`). Both name the user's
  own account (`userId`), so a session of another account is refused by the service whatever the caller holds (an ADMIN
  holding `ADMIN_IDENTITY_MANAGE` included).

**The conversation and files (D4)**, in mr-boss: `screen-extend/mr-marble/`, `template/marble/RecordPanels.js`,
`data/BossSetupData17MarbleRecordPanels.xml`:

- `screen-extend/mr-marble/screen/marble.xml` mounts `screen/marble/Chatter.xml` and `RecordFiles.xml` under Marble's root
  (hidden), where the framework's `chatter` and `record-files` elements load them (the theme values `STRT_CHATTER_SCREEN` and
  `STRT_RECORD_FILES_SCREEN`, which BOSS's data sets). They are BOSS's panels at locations of their own: every transition
  taken in from `Shared/Chatter.xml` and `Shared/RecordFiles.xml`, the same `.qvue` components and terminal subscreens, so a
  grant of them reaches nothing BOSS's own app roots mount. Each refuses, in its own always-actions, a user whose own grants do
  not open Commons, for every request under it and whatever name it is mounted under.
- One extend a record screen adds a closed **Conversation and files** box with the record's Chatter and RecordFiles, for the
  record its `context` line names: Order Detail, Edit Invoice, Edit Payment, Shipment Detail, Edit Return, Edit Party, Edit
  Customer, Edit Supplier, Edit Product, Edit Project and Task (`TaskSummary`). Each sits beside the screen's side boxes
  (before Notes or Content, or after the last box), anchored by a name the screen already has: no Marble screen was edited.
- Offered (`RecordPanels.offered`) in the browser client only (the terminal and plain HTML draw nothing of the panels), not in
  a peek, and only to a user whose own grants open Commons.

## Decisions

- **Who gets Reports, and what they read.** `MarbleErpFull` (through the root's grant), `MarbleErpSell` and `MarbleErpStock`
  (`MarbleErpReports`: the screen tree and the `/moqui/reports` REST path a dashboard's panels post to), the groups with a
  business dataset of their own; the other four groups have no dataset Marble's reports read, so no menu entry. The report
  engine checks each dataset's own artifact by the member's own grant (`authorize_own`: Full's inheritable ALWAYS on the root
  does not reach it) and the document's `DataDocumentUserGroup` row: Sell reads `mantle-sales-orders` and `mantle-sales-lines`,
  Stock `mantle-inventory`, Full both, `mantle-sales-items` (costs and margins: `PRODUCT_COST_VIEW`, Full's alone of the three)
  and `mantle-business-events`. Every one is filtered by Mantle's organization row filter (`MantleOrganization`,
  `get#OrganizationRowFilter`): the member's own organizations by `get#PartyOrganizationInfo`, the active one when chosen,
  which is what `MARBLE_USER_ORG` filters Marble's lists by; a member of no organization reads no row; no dashboard variable
  widens it. No other dataset (telemetry, BOSS's) is granted, so Explore says so. So a member reads no more through Reports
  than their Marble group's area shows.
- **Marble's readers close the shared documents to BOSS's steward** (the user's decision of Dec 11: Marble's dataset grants
  stay as built, loaded by default, and the conflict is noted). Reading a business dataset needs the document's
  `DataDocumentUserGroup` row, and the engine lets a steward add a field to a document only when every group reading it is
  theirs to widen (SEC-TLS-92). With Marble's report grants loaded, BOSS Insights' steward can no longer add fields to
  `MantleSalesOrderPart` (`mantle-sales-orders`) and `MantleInventoryAsset` (`mantle-inventory`); the instance administrator
  (`ADMIN`, `REPORT_WIDEN_ADMIN`) still can; `MantleSalesOrderLine` and `MantleSalesOrderItem` were already closed to the
  steward by BOSS's own groups. Noted in `docs/Upgrading.md` (Reports), mr-boss `plan/impl-insights.md` (F158) and the
  comment of `BOSS_INS_DATASET_WIDEN`. BOSS's `InsightsDatasets` widens a document the spec makes, which only Insights groups
  read, so the steward's widen is tested whether or not Marble is installed, and keeps the refusal for the sales item lines
  and, where Marble's groups read them, the sales orders.
- **Admission is the administrator's.** A business dataset is read only once admitted (Tools › Datasets, Admit), which needs
  its feed's index built; Marble admits none in its data, as BOSS leaves Mantle's sales and inventory datasets to its steward.
  Until then a panel says "Not available" with the reason (seen: "dataset mantle-sales-lines is not admitted").
- **Scheduling for oneself only.** The delivery screens offer what the member's own grant of each operation opens, so the
  schedule and delivery operations are granted by name (`MarbleErpReportSchedule`: store, list, pause, send, retry, reconcile,
  the screen schedules, the occurrences); no Marble group holds the group delivery artifact, so a member schedules for
  themselves. The engine's administration (import, git sync, annotations, alert evaluation) is no Marble screen's.
- **No alerts, playlists, wall displays, panel library, analysis, drill or CalcGrid** under Marble: each needs a policy or
  grants of its own (an audience, a display account, a steward) and has no Marble use yet.
- **Wiki members and restricted pages are not built**: the framework has no service for them (below, Framework needs).
  Writing `WikiSpaceUser` and `WikiPageUser` rows from Marble's screens would be direct entity writes past the rules BOSS's
  `ironstone.commons.KnowledgeServices` hold (a space keeps an administrator; restricting a page adds its restricter), and
  calling those is refused by D1.
- **Notifications: an approval is not marked read from the selection**, as the framework's Mark all leaves it: it is decided.
  Approve asks first, its decision being final for every recipient; Refuse's reason is its confirmation.
- **D4 access.** Marble's root grant (`MarbleErpFull`'s inheritable ALWAYS) would open BOSS's chatter, messaging and files to a
  user given Marble alone, as the Insights root's would (Insights P12). So the panels are offered, and served under Marble,
  only to a user whose own grants open Commons (`isPermittedOwn` of `Commons.xml`: `BOSS_USERS`, `BOSS_COMMONS_ADMIN`, `ADMIN`;
  never a project client, whom Commons refuses). The answers: a Marble user with no BOSS group is not offered the box, and a
  direct request for the panels is refused with "Notes and files are kept in Commons, which is not available to you", never
  an error of the panel's services; a BOSS user in a Marble area group (whose Marble grant on the root is not inheritable)
  opens the two Marble-only panel screens by `BOSS_MARBLE_RECORD_PANELS`. That grant names `screen/marble/`, never the
  shared locations: an own grant of a screen wins over its root's inherited one and its filters replace the root's
  (`authz.rs`, `filter.rs`), so a grant of `Shared/Chatter.xml` to `BOSS_USERS` (the first build) narrowed the chatter of
  BOSS's Admin and Insights administrators from `MANTLE_ACTIVE_ORG` to `MANTLE_USER_ORG` under their own roots; each panel shows only a record the user may see (Mantle's `get#RecordLinkInfo` under the user's filters,
  `ChatterServices.get#RecordInfo`), so another organization's order answers `visible: false` and the panel shows nothing.
- **Notes not twice where avoidable.** Marble's notes boxes write the same `OrderNote` and `PartyNote` rows the Chatter timeline
  lists. On Order Detail and the three party screens the chatter offers no Log note (`hide="log"`), so notes are written in
  one place, Marble's box with its rules (`RECORD_NOTE_ADMIN`), and the box opens closed. The timeline still lists the notes
  among messages, activities and changes, and RecordFiles lists the record's `*Content` rows Marble's Attachments box lists:
  hiding Marble's own boxes when the panels show would need a condition in Marble's screens, which the extend does not need,
  so it is left (below).
- **One extend a screen, not one for all.** The framework's `screen-extend` targets one screen file, and its `widgets-extend`
  anchors by an element's name or id; the `context` element has neither, and nothing on the server reads a screen's context
  record. So each extend names the record as its screen's context line does. A framework feature would let it be one
  (below).

## After the review

- The panel grant names Marble-only wrapper screens (`screen/marble/`), so nothing changes under BOSS's own roots (above,
  D4 access); the guard moved from Marble's root into those screens' always-actions, so no mount name serves them to a user
  without Commons.
- The eleven anchors are checked by MarbleRecordPanels; the report grants' licence comment is closed (xmllint); the shipped
  dashboards listed are an allow-list (Mantle's and Marble's).
- My Account's keys: `M` Mark all read, `W` Sign out other sessions (docs/Codes-and-Keys.md). Mark read and Sign out are a
  selection's actions and Approve and Refuse a row's, where the framework leaves a key out (`moqui lint` reports a key there
  as never acting), so they have none.
- The two refusals the framework's own specs hold were dropped from WikiPage and AccountFactors (budget).
- The BOSS steward's widen of the shared documents: decided (Decisions); InsightsDatasets widens a document of its own.

## Left

- Wiki: space members and restricted pages (a framework need, below). Wiki Spaces' list still lists every space (as before);
  a space's page tree and search hide what the user may not view.
- Reports: dataset admission in demo data, alerts, playlists, the panel library, analysis and drill, CalcGrid (above).
- D4: Marble's Notes and Attachments boxes are not hidden when the panels show; the panels are on the eleven lead record
  screens only (Edit Request, Facility, Asset and the others have a context line and could take the same extend).
- Not checked in the browser; the terminal was (below), where the panels draw nothing by design.

- Review nits, recorded and not changed:
  - `hide="log"` hides the chatter's Log note tab only: `logNote` is still served under Marble, as Commons allows it.
  - A MarbleErpFull user who is also a BOSS user gets the panels under Marble's filters (Full's inherited ALWAYS wins):
    `MARBLE_USER_ORG` lacks `MANTLE_USER_ORG`'s Facility and PartyRelationship filters, and with an active organization the
    panels show less. A BOSS user in a Marble area group gets Commons' filters (`BOSS_MARBLE_RECORD_PANELS`'s
    `MANTLE_USER_ORG`), which ignore the active organization; that path is reached only by a direct request.
  - `Notifications.xml` is rendered by no regression spec (checked in the terminal); left for the budget.

## Framework needs

- **Wiki members and page restriction services** in `framework/service/org/moqui/resource/WikiServices.xml`: the equivalents of
  BOSS's `ironstone.commons.KnowledgeServices` `store#SpaceMember`, `remove#SpaceMember` (a space keeps one administrator),
  `set#PageRestriction` (restricting a page adds its restricter as a page member), `store#PageMember` and `remove#PageMember`
  (an administrator of the space), each checking `get#WikiPageAccess` `canAdmin`. With them Marble's Edit Wiki Space gets
  Members and a page Restrict, and BOSS calls them there.
- **Record panels from the context line.** A way for an app to add its record panels to every screen whose `context` names a
  record, without one `screen-extend` each: for example a `chatter` and `record-files` element with no `record-entity` and
  `record-id` taking the screen's context record, placed by an app root's provider (or a `screen-extend` that targets the
  screens of a directory and anchors on the `context` element).

## Tests

- mr-marble `test/MarbleAccess.spec.js` (one feature added, ~0.3 s): Sell and Stock open Reports and Buy does not; each
  group's own grant opens exactly its datasets (Sell the sales orders and lines, Stock the inventory, Full both and the costs,
  none a telemetry or BOSS dataset); Stock's own grant opens scheduling and Buy's does not; the one html render of Reports ›
  Dashboards as Sell lists Mantle's Sales dashboard with New and Explore going to Marble's screens, never Tools'. The bundle
  feature checks the new bundle rows match the grants.
- mr-marble `test/WikiPage.spec.js` (one feature added, 0.08 s; the qvt render's checks gained Move or rename present and
  Restore absent): as a Work user, a rename through Move, and Restore version writing the first text back (who may move a page
  where is the framework's rule, left to its specs).
- mr-marble `test/MyAccountNotifications.spec.js` (new, 1 feature, 0.11 s): as a My Account user, the selection marks their
  own row read, refuses an approval waiting and another user's row; Mark all read leaves the approval; Refuse with a reason
  and Approve decide it.
- mr-marble `test/AccountFactors.spec.js` (the qvt render's checks gained the Sessions box; one feature added, 0.01 s): Sign
  out ends the user's own other session (another account's refused is the framework's AdminSessions).
- mr-boss `test/Insights/InsightsDatasets.spec.js` (changed): the steward's widen of `MantleSalesOrderPart` asserted refused
  where groups outside Insights read it (Marble's), taken where only Insights groups do. mr-boss's Insights, Shared and Commons
  specs: 414 of 414 features (52.3 s of feature time); mr-boss's security proofs (`test-client --proofs`): 8 passed, 1 skipped;
  `SalesAccess`, `ProjectsAccess`, `ManufacturingAccess`: passed.
- mr-boss `test/Shared/MarbleRecordPanels.spec.js` (new, 2 features, 0.7 s, skipped without mr-marble): each of the eleven
  extends names an anchor its Marble screen has by that name or id and adds the panels' section (read as text: a
  widgets-extend that finds no anchor adds nothing and logs nothing, and the framework has no script API for a merged screen
  definition); a Sell user who is a
  BOSS user is offered the panels, the one qvt render of Edit Customer (no other spec renders it in qvt) with the box carries
  the chatter (`hide="log"`) and the files for the customer, the chatter and files data of their organization's order are visible and another organization's is
  not; a Full user with no BOSS group is not offered them and a direct request is refused with the plain word. Each of the
  eleven extended screens was rendered once in qvt as john.doe by a throwaway spec (not committed): 200, no error, the
  chatter and files for the screen's record.
- `./moq test mr-marble` (with this batch's mr-boss worktree, while the other two batches ran theirs): 177 of 177 features,
  23.3 s of 22 s in the first run, 21.5 s in the second; after the review 21.2 s of 22 s. This batch's new feature time after
  the review is 0.35 s (Reports 0.17, Notifications 0.09, Move or rename 0.08, Sign out 0.01).
- After the review: mr-boss's Insights, Shared and Commons specs and AdminUsers (which reads chatter under Admin): 418 of 418
  (49.7 s); MarbleRecordPanels, Chatter, RecordFiles, InsightsDatasets: passed.
- `moqui lint --screens` against the branch's base (both with mr-boss): no new finding (one site of `wiki.xml` moved lines);
  nothing of Marble's or of the panel screens in the TUI worklist; keys that never act: 0. `moqui check --extensions` over
  mr-boss and mr-marble: nothing in this batch's files (one error elsewhere, `Catalog/FeatureGroup/EditFeatureGroup.xml`,
  not changed here).
- Terminal, `moqui tui --snapshot` on the worktree's demo data: Reports › Dashboards as `marble.sell` (132 × 43: Mantle's
  Sales dashboard), its Dashboard (the panels "Not available": not admitted), Explore as `marble.stock` ("No dataset is
  available to you yet"), Scheduled reports as `marble.stock` at 80 × 24 and 132 × 43 (Mine, New schedule), Reports refused to
  `marble.money`; Wiki Spaces' search as `marble.work`; a wiki page as `marble.work` (Move or rename on the key line, `M`) and
  an older version at 80 × 24 (Restore version 01); Notifications as `john.doe` (the queues, Approve and Refuse on the
  approval's row) and its Approvals queue at 80 × 24; Account as `marble.sell` (the Sessions box).
