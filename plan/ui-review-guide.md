# Marble ERP — UI review guide

The browser review of Marble ERP runs from one file per area, each the active plan and running record of its screens:
the activities a person does, the screen inventory mapped to them, a coverage ledger, the findings and the batch notes.
This guide holds what the area files share. The method is the framework's
[UI review guide](../../../../../docs/dev/UI-Review.md); the area files follow the shape of mr-boss's
`plan/ui-review-*.md` (for example [Sales](../../mr-boss/plan/ui-review-sales.md)).

| File | Menu entries (routes under `/qapps/marble`) | Actor | Codes |
| --- | --- | --- | --- |
| [Shell](ui-review-shell.md) | the dashboard, Organization, QuickCreate, QuickSearch, Reports, the hidden SimpleReport, BOSS's panels | `marble.full`, then each area's user | SHL |
| [Sell](ui-review-sell.md) | Order, Customer, Return, ProductStore | `marble.sell` | SEL |
| [Buy](ui-review-buy.md) | Supplier, and Buy's branches of Order, receiving, bills and supplier returns | `marble.buy` | BUY |
| [Stock](ui-review-stock.md) | Asset, Facility, Shipment, Shipping, the handheld screens | `marble.stock` | STK |
| [Make](ui-review-make.md) | Manufacturing | `marble.make` | MAK |
| [Money](ui-review-money.md) | Accounting with its bank lines, bank files and statements, and a party's financial info (also under Customer, Supplier and Party) | `marble.money` | MNY |
| [Work](ui-review-work.md) | Project, Task, Request, HumanRes, Wiki, Survey | `marble.work` | WRK |
| [Setup](ui-review-setup.md) | Catalog, Party, Gateway | `marble.setup` | SET |
| [My Account](ui-review-my-account.md) | `/qapps/my` | a group member | MYA |

A route is in exactly one file's inventory: the file of the menu entry it is under. Another area's activities name it
as shared (purchase orders are in Sell's Order inventory, with `BUY-` activities listed on their rows). Coverage starts
**pending** everywhere: the terminal passes of the MR Upgrade ([MIGRATION-STATUS](MIGRATION-STATUS.md)) and the
regression and acceptance specs are evidence for the reviewer, not a reviewed journey.

## 1. Method

- Two passes, as the framework guide says: a **review pass** that runs every planned activity and records outcomes and
  findings without changing anything, then a **refinement pass** that triages all findings together, fixes them in
  bounded batches in their owning layer (Marble, Mantle, BOSS or the framework) and reruns the affected activities.
- Ledger statuses: pending, inspected, exercised (with pass, fail or partial), blocked, deferred. Exercised is not
  passed; blocked and deferred stay open.
- Findings: `<CODE>-UI-nnn`, severity P1 (blocks work or hides essential information), P2 (substantial friction or
  misleading), P3 (localized refinement), with the fields of the template below.
- A review plan does not authorize building missing features, changing decided behavior or running acceptance suites.
  A finding that would change a decision of [MR-Upgrade](MR-Upgrade.md) §4 or §11 is put to the user.
- Before each commit in the refinement pass, only the focused checks of what changed (the testing skill); at the end,
  `./moq test-apps`, and an acceptance run only with the user's permission.

## 2. Instance

- **Runtime and data:** a disposable runtime under the repository's `target/ui-review/`, with each base and dev
  component linked one by one (as the framework guide's bootstrap does), `mr-mantle`, `mr-marble` and `mr-boss` linked
  into `components/addon/`, and `runtime/components/components.xml` copied (it names the sets that load). mr-boss is there
  because some fixtures read its demo data and for BOSS's conversation and files panels on Marble's records (D4); a
  review of Marble without BOSS records the panels' branch as not applicable. It is served by the acceptance client
  suite's fixture runner ([test/acceptance/client/suite.js](../test/acceptance/client/suite.js)): all data types (seed,
  demo) and the fixtures the lead-task walks use. `SimpleScreensRender` names the eight Mantle flows (orders 55400 and
  55401, invoice and payment 55400 and the rest) in its `dependsOn`; `--acceptance` is needed, as most of these specs are
  acceptance specs. Run from the mr-moqui root with the release binary (`./moq build --release` first if Rust changed):

  ```python
  import os, pathlib, shutil, subprocess, tempfile
  repo = pathlib.Path.cwd()
  (repo / "target/ui-review").mkdir(parents=True, exist_ok=True)
  review = pathlib.Path(tempfile.mkdtemp(prefix="marble-review-", dir=repo / "target/ui-review"))
  for group in ("components/base", "components/dev"):
      (review / group).mkdir(parents=True)
      for manifest in subprocess.check_output(["git", "ls-files", f"runtime/{group}/*/component.xml"], text=True).split():
          (review / group / (repo / manifest).parent.name).symlink_to((repo / manifest).parent, target_is_directory=True)
  (review / "components/addon").mkdir()
  for comp in ("mr-mantle", "mr-marble", "mr-boss"):
      (review / "components/addon" / comp).symlink_to(repo / "runtime/components/addon" / comp, target_is_directory=True)
  shutil.copy(repo / "runtime/components/components.xml", review / "components/components.xml")
  shutil.copytree(repo / "runtime/conf", review / "conf")
  for name in ("install", "chromium"):
      if (repo / "runtime" / name).exists():
          (review / name).symlink_to(repo / "runtime" / name, target_is_directory=True)
  env = dict(os.environ, MOQUI_RUNTIME=str(review), MOQUI_FRAMEWORK=str(review / "components/base/framework"),
      MOQUI_CONF="conf/MoquiLoadTestConf.xml", moqui_conf__instance__purpose="dev",
      moqui_conf__email_client__capture_sends="true", moqui_conf__ssh_server__enabled="true")
  subprocess.run([str(repo / "target/release/moqui"), "test", "mr-mantle", "mr-marble", "--spec",
      "SimpleScreensRender,ClientAccess,MoneyWalkData,ReceivePurchaseWalk,OrderLeadTaskFixtures", "--acceptance",
      "--db", "fresh", "--serve", "127.0.0.1:8190", "--ready-file", str(review / "ready"), "--log-level", "warn"],
      env=env, check=True)
  ```

  It is ready in about a minute (166 fixture features, all passing on Dec 11, 2026), when the ready file holds the HTTP
  address and the SSH port. Its log's errors are the fixtures' own refusals and BOSS's commerce demo theme, which
  wants mr-pass's starter and is skipped. A review that must survive a restart keeps the runtime (`--keep`) and serves
  it with `--db existing`, as the framework guide describes; stop the server when the last check is done.
- **Users:** the demo users of [ZmeMarbleErpUsersDemoData.xml](../data/ZmeMarbleErpUsersDemoData.xml), one per group,
  password `moqui`: `marble.full`, `marble.sell`, `marble.buy`, `marble.stock`, `marble.make`, `marble.money`,
  `marble.work`, `marble.setup`, each an agent of Ziziwork Industries and its organizations, none in `ADMIN`; and the
  fixtures' users (`odw.sell`, `odw.approver`, `odw.buy` and `odw.buyer`, who edits purchase orders and approves none, of
  OrderLeadTaskFixtures, the `MoneyWalkData` walk users).
  `john.doe` (ADMIN) is for setup only, never the actor of an activity.
- **Mail and texts whose content a step needs** (MYA-09's codes): start
  [review-sink.py](../test/acceptance/review-sink.py) first, which keeps them in a file on this machine, add
  `AccountFactorFixtures` to the specs and leave `moqui_conf__email_client__capture_sends` out of the environment. The
  fixture points every mail server and the texting at the sink and makes `acf.user`; it is skipped with no sink.
- **Browser:** sign in at `/Login` (the address in the ready file) as the activity's user; Marble is at `/qapps/marble`.
- **Terminal:** over SSH to the served instance, on the port in the ready file: `ssh -p <port> <user>@127.0.0.1` for the
  terminal apps, or `... agent-apps` for an agent's commands (`docs/ui/TUI.md`, For agents); the password is asked for
  (an agent can give it through `SSH_ASKPASS`). Both key schemes (Modern, Classic) as the user's preference.
- **Evidence:** mr-moqui-info `ui-review/<date>-marble-<area>/`, linked from the area file's ledger and batch notes.
- Record in the first batch of each area: the runtime path, the components and their revisions, the ports and
  hostnames, the users used, the review machine's zone and date.

## 3. What Marble is judged by

The framework guide's "Judge the result" applies. Marble adds its own choices, efficiency over ease
([MR-Upgrade](MR-Upgrade.md) §5.1), which the review checks rather than questions:

- **Finds (§5.3):** one line a row; queues with counts above the list; a quick filter beside Find; selection always on,
  each row's result reported; one New menu; totals on amount columns; Enter opens the row's record (`row-open-field`);
  peek beside the list from 1280 px, Up and Down walking the rows; columns fitted to the width, `+n` for the rest.
- **Records (§5.4):** a header band (kind, id, status, parties, total, revision) and the status bar; read-only fields as
  label and value text; every action a visible button with its key, none under a menu; confirmations only for what
  cannot be taken back (post, send, void, delete), a reason field being its own confirmation; lines edited in the row
  with an entry row that returns focus to its first field; side boxes closed to a summary line, remembering how the
  user left them; `[` and `]` to the previous and next record of the find.
- **Keys:** the record codes, go-to keys, action letters and list keys of [Codes and keys](../docs/Codes-and-Keys.md):
  a letter means one action within a part of Marble, never a key the shell or a list keeps.
- **Density and type:** compact by default (a group preference the user may change); numbers right aligned in tabular
  figures; ids in the mono font.
- **Access:** an action a group may not take is absent or refused with the reason; each refusal paired with a holder's
  success; another organization's record answers as not found.

## 4. Review contexts

- **Desktop:** 1920 × 1080 and 1280 × 800 (Marble is designed for a desk from 1280 px), light and dark themes, and
  keyboard only for each activity's Keys line. No phone layouts; the handheld screens at a scanner's width (360 to
  480 px), mounted for the review since no app mounts them by default.
- **Terminal:** each activity's Terminal line at 132 × 43, and its first screen at 80 × 24.
- **Plain HTML:** `/apps/marble` sampled once in each area (the low-script fallback and the base of the print
  documents); print documents opened as PDF.
- Measure the actual viewport or terminal size and record it with the evidence.

## 5. Templates

**An activity** (§2 of an area file):

```
### SEL-03 — Hold an order for credit and release it

- **Start.** marble.sell, Ziziwork Retail, order <id> (the fixture or the record to prepare), the grants it relies on.
- **Actions.** The route and the visible steps.
- **Expected result.** What the screen confirms and what the data then holds.
- **Recovery.** The empty, invalid, cancelled, stale, refused or failing branch that matters here.
- **Keys.** The same steps without the mouse: codes, g keys, the action letters, list keys, [ and ].
- **Terminal.** The steps at 132 × 43, and the first screen at 80 × 24.
```

**An inventory row** (§3): `| Route | Screen source | Inspect within the activity |`, the third column naming the
activities, the dialogs, the render modes (a screen's own qvt or tui template), the shared templates and what the
route needs (`Requires — orderId`). A route reached under more than one menu entry is listed under the entry whose
file owns it, and the other entries name it as a mount.

**A ledger row** (§5): `| Activity | Current status | Result, evidence and finding |`.

**A finding:**

```
**SEL-UI-001 · P2 · open.** Actor and activity step, route, theme and viewport (or terminal size). What was done, what
was seen, why it matters. Evidence links. Owning layer (Marble screen, Marble template, Mantle service, BOSS, framework).
Correction and retest, once made.
```

**A batch note** (§6): the date, the revisions (mr-marble, mr-mantle, mr-boss, framework), the runtime and its port,
the users, the activities run, the evidence directory, the findings opened, and what is blocked or left.

## 6. Results back to the plans

- A screen is ticked **Validated** in [MIGRATION-STATUS](MIGRATION-STATUS.md) (`Browser + TUI (<date>)`) when every
  activity that names it in its area file is exercised and passed, with the evidence linked from the area file's
  ledger. A screen only inspected keeps its terminal tick.
- A fixed finding names its commit and the regression spec that now guards it, if one does (rules only: the testing
  skill's limits on renders and sweeps hold).
- A finding that changes decided behavior is linked from the [MR-Upgrade](MR-Upgrade.md) section or the `impl-*.md`
  note whose decision it changes.
