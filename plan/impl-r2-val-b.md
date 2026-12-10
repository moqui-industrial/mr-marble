# MR Upgrade round 2, batch `r2valB`: terminal validation of Make, Money, Work and Setup

Dec 9, 2026. Item 6 of the screen pass ([MR-Upgrade.md](MR-Upgrade.md#7-work-plan)) for the areas the browser pass leaves
to the terminal, on branch `mru/r2valB` of mr-marble and mr-mantle. Every screen was driven in `moqui tui --agent` on the
demo data as its group's demo user, at 132 × 43 with its dialogs opened and its writes made, and once at 80 × 24; the
keys, `[` `]`, `g` and the palette codes were tried, and the refusals. Rows that passed are ticked `TUI (Dec 9)` in
[MIGRATION-STATUS](MIGRATION-STATUS.md) (Money 50 with the Bank Files and Bank Lines rows added, Make 10, Work 33,
Setup 29 with the gateways walked again as Full, Catalog 23, My Account 18).

## What was checked

- **Money** (`marble.money`). Invoices: header, Add line, row edit, Finalize, Send, Record payment, Cancel and Reinstate,
  credit memo; a bill entered, received, held (released and approved by `marble.full`: the holder cannot release, the
  drafter cannot approve), Find Invoice's selected Finalize. Payments: new incoming, Deliver (reference and reason),
  settlement across two invoices with its review. Journal entry: lines, Review and Post with a reason, Correct
  description, Reverse; Un-post and Move refused by Mantle (`ACCOUNTING_POSTED_EDIT`). GL account save (refused
  `ACCOUNT_SHARED`), assignment; periods generated, the Close checklist; budget lines, approval by another user
  (`SELF_APPROVAL_DENIED` for the maker), Revise, Close; financial account made, status, selection, transactions; Org
  Settings' tabs and a mapping added; Bank Files. Palette `iv`, `tx`, `gl`; `[` `]` from Find Invoice; `g` lists only
  Money's areas.
- **Make** (`marble.make`). A BOM made, a component added, validated, released; a production order from it released,
  started, its material issued, its output received, completed; a legacy run made, approved, begun, its output produced,
  a consume refused for a product not to consume; Find Run's selected Hold and Resume (a legacy run refused).
- **Work** (`marble.work`). Find Task's row add, Assign to me, Move to project, Begin, comment, timer, time entry;
  request reviewed, taken, made a task, one accepted from the selection; project approved, milestone added; a rate; a
  wiki page made. Palette `pj`, `tk`, `rq`, `wk`; `[` `]` across Find Task's page ("5 of 25").
- **Setup** (`marble.setup`). Party header updated, a phone added, the party tabs; Organization's choice and All
  organizations; the gateways; Bank Files and a bank's Files refused (deny record).
- **Refusals.** `marble.sell`, `marble.setup`, `marble.make` and `marble.work` are refused the Money screens; Sell,
  Setup and Make the Work screens; Sell, Make and Work the Party screens.
- **My Account and the home**, as Work, Money, Full and `john.doe`.

## Fixed

| Where | Defect | Now | Test |
| --- | --- | --- | --- |
| Edit GL Account | the Organizations box listed every organization's assignment, another's with a blank name and its balance | only the parties the user may see | LedgerRecords |
| Org Settings | any organization's mappings read and written by `partyId` (a ZICORP Money user saved BOSS_ACCT_ORG's); two tabs failed to render | refused outside Mantle's finance access (`get#Access`), screens and transitions | LedgerRecords |
| GL account search | a code typed as shown (`111-100`) found nothing | the mask's separators dropped for the code match | LedgerRecords |
| Edit Invoice: Add line, Credit memo, Adjust | a line with no item type (the terminal leaves a drop-down with no empty choice empty), which Finalize then failed on | the type is required | MoneyRecords (the Edit Invoice render) |
| mr-mantle demo data | the demo bank accounts had no currency, so Mantle's lifecycle refused delivering a check (`CURRENCY_MISMATCH`) | USD | the order flows that use them (42 of 42) |
| New BOM, a BOM's component entry | no unit, and store#Bom / store#BomItem refuse a product with none: no BOM for most demo products | an optional Unit | StockRecords |
| Find Run | a product produced or consumed on two lines in the terminal | one link of id, name and quantity | none (Find Run has no terminal template; a tui render was dropped in review) |
| Manufacturing dashboard | no link to the BOMs | Bills of Materials | none (a link) |
| `WorkScreens.js` projectList | every project with `isTemplate` not set left out: no project to choose in Find Task, Find Request, Move to project, Edit Related, Edit Request, the rates | the null is not a template | WorkProjects |
| Edit Request | "Parties ()" | counted before the box | none: its one html render is a refusal |
| Marble home | a group member saw headings and separators of areas they may not open ("Sales" empty, "Content:", lone " - ") | each shown with its area | MarbleAccess (Full keeps them) |

## After the coordinator's follow-ups

- **Bank lines.** Accounting › Payments › Bank Lines (`Accounting/Payment/BankLines.xml`), Bank Files' pattern: the lines,
  their transitions and widgets moved to `template/account/BankLines.xml`, which Party › Payment Method › Transactions and
  the new screen include; the new screen checks `check#BankAccess` read on every request (`PaymentMethodFiles.js
  requireRead`), lists the readable bank accounts with no payment method (`bankAccountChoices`, shared with Bank Files) and
  mounts the line's New Payment dialog. The Accounting home's bank account link and Find Payment's Checks & files menu go
  there. Mantle (`8dfd8489`): a person's `create#`/`update#PaymentMethodTrans`, `upload#`/`import#OfxVersion1` and
  `upload#`/`import#BaiVersion2` need `check#BankAccess` reconcile (EntityLib `personCall`, the `legacyEdit` stack rule).
  Specs: mr-mantle AccountingBankReconciliation (banker adds; a contacts administrator and another organization's banker
  refused a line), mr-marble PaymentMethodFiles (Money adds and reconciles under Accounting; another organization's Money
  user refused the read, Setup the screen). BOSS's AccountingBanking and the Mantle bank specs: 59 of 59.
- **Gateways.** Full's (and ADMIN's): `MarbleGatewayConfig` (Gateway.xml, inherited) denied to Setup at the end of
  `ZmeMarbleErpSetupPermissionData.xml`, with its registry row. MarbleAccess: Setup opens Party, not a gateway, and its
  update is refused; Full's applies.

- **Catalog**, as `marble.setup`: every Catalog screen at both sizes; a category, feature, feature group and product made, the
  product renamed, given a list price, activated (`a`), put in a category from its tab and from Find Product's selection,
  associated to another; the search through its find; Money, Work and Sell refused Catalog, Setup refused the stores (Sell's).
  No Marble defect; Edit Product opens with the cursor in the New price field (the price entry row's `focus-field`), so the
  record's letter keys act only after Esc or Tab (for the framework: focus-field after the form's own submit).

## After review

- **Org Settings:** the tabs' transitions take `organizationPartyId` from the request, which the screens' `actions` do not
  set for a transition; OrgSettings.xml's always-actions now refuse an `organizationPartyId` other than `partyId` and set it
  from `partyId`, so every tab's transition stores the screen's organization. LedgerRecords posts the mismatch
  (`partyId` the user's, `organizationPartyId` another's) and expects the refusal.
- **Mantle (`582d036d`):** Auto Match (`match#PaymentMethodTransUnmatched`) and a line's New Payment (`create#TransPayment`,
  which reconciles beneath a Mantle frame) need bank reconciliation for a person's call; the imports keep their own check
  only (the person block stays on the uploads). AccountingBankReconciliation: Auto Match refused to a contacts
  administrator and another organization's banker. 60 of 60 with the bank specs and BOSS's AccountingBanking.
- **Budget:** PaymentMethodFiles renders Bank Lines once (the holder's), another organization's Money user is refused the
  read-only candidates request and Setup the screen by `isPermitted` (the lines' refusals are Mantle's spec); StockRecords
  no longer renders Find Run (no terminal template of its own: its one-line products have no regression check); the
  gateway feature checks only Setup's refusal.
- **Setup's gateways:** its grant and bundle no longer name the Gateway screens and their descriptions no longer say
  gateways; the deny stays for a database seeded before.

## Left

- Edit GL Account lists the assignments of the parties the user may see (the MARBLE_USER_ORG party filter, which shows
  `DefaultSettings` and every organization of `filterOrgIds`), while Org Settings admits the organizations of Mantle's
  finance access (`get#Access`): the two may differ for an organization one admits and the other not.

- **BOSS's HTML comments** shown with their tags (§11 Left).
- Project Summary's tabs leave out Milestones, Wiki Pages and Repositories (their `rootWorkEffortId` has no `from`, and
  adding one would put the project id in Create Milestone's id field).
- A payment recorded from an invoice (`forInvoiceId`) cannot be delivered (Mantle's lifecycle, already in §11); a check
  is delivered only with the organization's bank account on the payment, and Mantle says "Review each chosen payment
  method" when none is.
- Milestone id defaults to `<project>-`, saved as is when left.
- Not ticked: print screens (a PDF), Bulk Checks (no checks in the demo), the comment, milestone, commit, blog, compare,
  agreement, time entry, payment and detail dialogs not opened, Produce Asset's row dialog, the contact dialogs.

## For the framework (not fixed here)

- Agent mode: `key L` and `key Shift+L` do not press an upper-case screen key (`type L` does).
- A `drop-down` with no empty choice and no value is empty in the terminal (the browser selects the first option).
- A row editor labels a column's conditional field by its name ("Item Type Enum ID") instead of the column's title.
- `set` on a row editor's drop-down leaves its list open.
- A field-row-big whose fields are hidden still draws its title ("Address 1:" in the Phone dialog), and a row's pieces are
  drawn a line each ("+", "[1]", "-", ...); a row of links in a narrow box runs past its border (a legacy run's status
  links at 132 columns); a label between two links (" - ") is a line of its own.
- A server-search drop-down shows its raw value (`MARBLE_DEMO_WORK`) until searched.

## Tests

- mr-marble, the specs touched: LedgerRecords 7/7, MoneyRecords 9/9, StockRecords 9/9, WorkProjects 7/7, MarbleAccess
  4/4; each new check failed with its fix taken out.
- mr-mantle: OrderToCashBasicFlow and OrderProcureToPayBasicFlow (with their dependencies) 42/42 after the demo data change.
- `moqui lint --screens`: no new flagged site (the report diffed against the main checkout's).
