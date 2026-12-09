# MR Upgrade, round 2: the user's decisions of Dec 9, 2026

Batch r2decide carried out the user's answers to [MR-Upgrade.md](MR-Upgrade.md) §11 "Decided on the way": the queues
seed-initial, `MarbleErpAdmin` retired into `MarbleErpFull`, a demo user per Marble group, and the plan marked.

## Built

- **The queues are seed-initial.** `data/ZmeMarbleListPresetsData.xml` and `data/ZmeMarbleListPresetsWorkData.xml`
  were `seed`, written again by every seed load; now `seed-initial`, as the groups are, so an administrator's edit of a
  `MARBLE_*` saved find survives a later seed load. A new database and every test database get them: `moqui test`
  loads every data type (`--db fresh` and `snapshot`, mr-moqui `docs/Build-Test.md`), and the specs that
  read them (`ListPresets`, `FindOrderQueues`, `FindWorkQueues`, `ListAccess`) pass. An older database loads the two
  files by hand, beside the groups file ([Upgrading](../docs/Upgrading.md)). The notes that said a seed load resets them
  ([impl-lists-a](impl-lists-a.md), [impl-lists-b](impl-lists-b.md), §11) say so no more.
- **`MarbleErpAdmin` retired.** No sanctioned way to move a group's members exists (no upgrade data type, no ServiceJob
  run once, no component version check; [impl-access](impl-access.md) has the search), so it is kept as a deprecated
  group: its grants are exactly Full's, kept in step in the same files (the groups file, and the seed permission file
  for the three Full has there), its old authz ids reused, its description "deprecated: use MarbleErpFull", its bundle
  `disabled` (a new membership is refused `UNREGISTERED_BUNDLE`, ADMIN's too; ending one works), and its group type
  cleared with `groupTypeEnumId=""` (the loader writes an empty attribute as null; loading the file over the old row
  cleared it), so Marble's Add to Group lists leave it out. On an older database both take effect only once the groups
  file is loaded, in the same downtime as the seed load ([Upgrading](../docs/Upgrading.md)). Its registry rows are dropped. Nothing new names it: the 75 queue rows that
  listed it are gone (each already named Full), and `EditPartySecurity` and `MarbleAccess` use Full, `PaymentMethodFiles`
  a spec group of its own with the app root's `ALWAYS` (its reader must lack `PAYMENT_RUN_APPROVE`, which Full holds).
  Nothing of Admin's was missing from Full; the differences kept are Full's on purpose (`MARBLE_USER_ORG` on the app
  authz, My Account `ALLOW`), as impl-access says.
- **Demo users.** `data/ZmeMarbleErpUsersDemoData.xml` (`demo`): `marble.full`, `marble.sell`, `marble.buy`,
  `marble.stock`, `marble.make`, `marble.money`, `marble.work`, `marble.setup`, password `moqui` (the SHA hash
  john.doe's demo account uses), each a person, an agent (`PrtAgent`) of `ORG_ZIZI_CORP`, whose four child
  organizations are theirs too under `MARBLE_USER_ORG`, and a member of its group alone. In the README.
- **The plan.** §11 "Decided on the way" marked: the three changes **Changed (Dec 9)**, every other decision
  **Confirmed (Dec 9)**, as the approved plan has it; §9.5 confirmed. Left untouched: §11 "Left".

## Decided

- The six grants `MarbleErpAdmin` gained after its members' databases were made stay in the seed permission file, so a
  seed load alone keeps those members' tools; the rest of Full's reach an older database by the groups file's hand load.
- That hand load narrows an older database's Admin members to their own organizations (`MARBLE_USER_ORG`), as the
  user's "grants exactly Full's" asks; Upgrading says to relate a member with no organization first.

## Left

- Hits outside mr-marble (not edited): mr-boss `docs/security/Attack-Surface-Apps-BOSS.md` describes `MarbleErpAdmin`'s
  old root authz and lists it beside Full; mr-boss `plan/` notes and mr-moqui `plans/archive/Security-Review-*.md` name
  it in dated records.

## Tests

- `MarbleAccess` (regression): a `MarbleErpAdmin` member holds Full's permissions and renders the dashboard, and finds
  only their organization's order with none active; the group's permissions, authz (type, group and filters) and
  preferences equal Full's and its bundle is disabled. `EditPartySecurity`: only ADMIN adds a user to Full, and no one,
  ADMIN included, to `MarbleErpAdmin`.
- Run (release binary, `--nobuild`, this worktree's runtime): `MarbleAccess`, `EditPartySecurity`, `PaymentMethodFiles`,
  `ListPresets`, `FindOrderQueues`, `FindWorkQueues`, `ListAccess`, `ClientAccess`: 31 of 31. The four specs touched take
  2.86 s of feature time against 2.57 s before. mr-marble's whole server suite: 121 of 121, 13.8 s of 22 s, after the fix below (before it, 119 of 121: see
  RecordContent).
- `RecordContent` failed in the whole suite (`login of spec_rc_full failed`) and passed alone, on the branch's base too:
  `RecordCodes`, which runs first, makes the organizations `SPEC_RC_ORG_A` and `_B` under the same ids, so
  RecordContent's setup stopped at its first party (duplicate key) and never made its user. Its ids are now
  `SPEC_RCT_*`.
- `moqui lint --screens`: no finding in the one screen touched (a comment of `PaymentMethodFiles.xml`).
- The demo users, after `./moq load` into this runtime: each of the eight signs in with `moqui` on the terminal's login
  (a wrong password is refused) and opens `/apps/marble` at the dashboard (`moqui tui --agent`), and `marble.sell`'s
  Find Order lists the demo orders with Sell's queues.
