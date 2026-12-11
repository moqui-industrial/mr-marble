# MR Upgrade round 3, batch `r3close`: one acceptance sweep per app per mode

Dec 11, 2026. [MR-Upgrade.md](MR-Upgrade.md) §8 (the sweeps in `test/acceptance/` merged to one per app per mode), on
branch `mru/r3close` of mr-marble (mr-mantle and mr-boss unchanged). No screen, service or data change.

## What was merged

The acceptance suite had two server-side html sweeps of Marble's screens: `MarbleScreens` (Marble's shell and dashboard,
then the SimpleScreens pages under `marble.xml`) and `SimpleScreensRender` (the same SimpleScreens tree under
`SimpleScreens.xml`, PopcAdmin's root, then demo and flow-data renders). They are now one, `SimpleScreensRender`, rendering
under `marble.xml` (`/apps/marble`) as a user reaches the screens. The name stays: mr-moqui's `docs/dev/JS-Test-Client.md`,
`docs/dev/Moqui-Java-Migration.md`, `crates/moqui-host/src/usage.rs` and `scripts/moq/test.sh`, and the acceptance client
suite's server (`test/acceptance/client/suite.js`, `server.specs`) name it. `MarbleScreens.spec.js` is deleted.

- Kept from both: the discovery of the no-required-parameter screens, once, with its exclusions as `EXCLUDED`, each with
  its reason (the wiki screens, rendered by the wiki feature; SalesSummary, rendered over a date range with flow orders);
  Marble's dashboard and Organization screen (both active-organization states); every populated demo and flow-data
  render and the xsl-fo print renders (PrintOrder, PrintInvoice, PaymentCheck, PaymentDetail); the autocomplete, wiki
  version, fiscal-period drop-down, price format and return item features; Marble's stored search-link data checks. The
  spec saves and restores the user's active organization.
- Dropped as duplicates: MarbleScreens' discovery (the same screens rendered again) and its eight populated rows, each
  already a row of SimpleScreensRender (PrintInvoice's "Demo Product" check moved onto its row).
- Not rendered any more: the SimpleScreens screens `marble.xml` does not mount, `Vendor/FindVendor`, `Search` and
  `QuickLookup`. They are not reachable in Marble (the `/apps/SimpleScreens` mount is commented out in `MoquiConf.xml`;
  `test/MoquiConf.xml` mounts it only for the client specs).
- Left as they are: `MyAccountScreens` (My Account, its own app), client `FindScreens` (the browser client's sweep),
  `GitScreens` (targeted renders of git screens with required parameters, html and qvt, not reached by discovery; no
  duplicate). There is no TUI-mode sweep of Marble. No other duplicate sweep was found.

## Round 3's screens

Discovered: Accounting › Invoice › Statements, Reports › TrialBalance and PartnerLedger, Catalog › Category Tree,
HumanRes › Expense Claims (Find). Rendered with a fixture's record, each with text checks: Order Detail's PromiseItem
(55400 line 01), Customer › Agreements (CustJqp), Party › Find Duplicates › Compare (CustJqp and EX_JOHN_DOE), Variant
Builder (DEMO_VAR), the store's Checkout tab and Promo Code Generate Codes (POPC_DEFAULT, PopcNewCustomer), Org Settings ›
Missing Mappings (`PostingDefaults`, Retail), Budget Variance (a budget of Retail's fiscal year the spec makes in
`setupSpec`; the demo data has none). Not rendered, in `NOT_RENDERED` with the reason, and a feature checks each still
resolves under the root: Run › EditRun › BackflushPreview (needs a released run under a backflush policy;
ProductionTierC posts its transition) and HumanRes › EditExpenseClaim (needs an employee's claim; no Marble spec renders
it, mr-mantle's ExpenseClaims and ExpenseInvoiceSubmit test its services). Asset › Lots and the transfer screens were
round 3 changes to screens already covered (EditLots is discovered; Shipment Detail is rendered).

r3reports, after master was merged in: Reports' Dashboards, DashboardEditor, Explore, Compare (`Split`) and Scheduled
reports (`Schedules`) and Wiki's WikiSpaces (with its search) are discovered and render; Reports › Dashboard is a row
over Mantle's shipped `mantle-sales` dashboard (its monthly panel, top products, Picker Bot 2000); Reports ›
ScheduledReportDetail and ReportDelivery (Tools' screens, which need a schedule or a delivery) are in `NOT_RENDERED`.
My Account's Notifications is My Account's app, `MyAccountScreens`' sweep, not this one. mr-boss on master mounts its
record panels `Chatter` and `RecordFiles` on `marble.xml` (its screen-extend); they have no html mode (vue, qvue and tui),
so they are in `EXCLUDED` as BOSS's, tested by BOSS's MarbleRecordPanels. No defect found.

## ScreenReport

Its Discovery column is the merged sweep's: the discovered paths under `marble.xml`, each resolved to its screen file by
`ec.screen.pathLocation` (so `QuickViewReport` and `Customer/PartyAgreements`, mounted away from their directories, are
credited to their files), "excluded" for `EXCLUDED`'s names, and "not mounted" for a SimpleScreens screen under a
top-level directory `marble.xml` does not mount. The smoke column matches `apps/marble/` as well as `apps/SimpleScreens/`;
the targeted text match leaves out the sweep's `NOT_RENDERED` list. Its usage line names the command that runs it
(`./moq test mr-marble -D mrss_screen_report=<file> --acceptance --spec ScreenReport`).

Report before (base) and after: 413 screens; discovery 89 → 101 (Marble's 15 shell, dashboard and quick-create screens
gained; Vendor/FindVendor, Search and QuickLookup "not mounted"), targeted 153 → 152, either 216 → 227, smoke 10 → 12.

## After review

- master merged in (r3reports and the round 3 status), mr-mantle and mr-boss at master; the r3reports screens and BOSS's
  panels above.
- Every feature (and row) of the sweep starts with no active organization (the spec's `setup`), so a row run alone renders
  as in the whole spec.
- ScreenReport's `SKIP` and the sweep's `EXCLUDED` point at each other, as do its `NOT_RENDERED` strip and that block.
  Targeted is mount-aware: each screen path in the specs is resolved under `marble.xml` (cut back past a transition) to its
  file, so `Customer/PartyAgreements` credits `Party/PartyAgreements`; the file-path text match stays beside it.
- `test/README.md` lists ScreenReport with the acceptance specs.
- The sweep on the merged tree: 78 features in 9.55 s (discovery 4.51 s), 162 of 162 with the flows in 39.7 s.
  ScreenReport: 417 screens; discovery 103, targeted 155, either 232, smoke 12.

## Tests

- Both old sweeps on the base, then the merged one, back to back (`./moq accept mr-mantle mr-marble --release --nobuild
  --spec ...`, with the eight Mantle fixture flows): base 77 features of the two sweeps in 11.24 s of feature time
  (SimpleScreensRender 59 in 9.21 s, MarbleScreens 18 in 2.03 s), 161 of 161 with the flows in 49.9 s; merged 77
  features in 10.15 s, 161 of 161 with the flows in 44.0 s. The merged sweep renders the discovered screens once (104
  paths) where the two rendered 195, and adds nine features (eight renders, one check). An earlier run on a loaded
  machine: 12.00 s, 161 of 161.
- `ScreenReport` with its property, before and after (above): 1 of 1.
- The regression suite reads none of these files; not run.
- Files formatted with Prettier 3.3.3 (the merged spec's price-format check names its regular expression first, which
  Prettier could not parse as a bare statement).
