# Marble ERP — UI review: Setup

Catalog, Party and the hidden Gateway, under `/qapps/marble`. The inventory and activities were checked against mr-marble
`7630ed35` on December 11, 2026. The [guide](ui-review-guide.md) holds the method, instance, criteria and templates; this
file holds Setup's activities, inventory, coverage and findings.

## 1. Scope and setup

[Sell](ui-review-sell.md) owns Customer (its Edit Customer includes Edit Party's boxes and Find Duplicates), Product Store
(where the third kind of direct catalog write, a store party in a role other than staff, is made) and customer
agreements. [Buy](ui-review-buy.md) owns Supplier. [Money](ui-review-money.md) owns a party's Financial Info and a bank's
payment files and lines, which Party › Payment Method also lists. [Work](ui-review-work.md) owns the projects, tasks and
time a party's tabs list.

- **Actor.** `marble.setup` (`MarbleErpSetup`): Catalog and Party; `PRODUCT_CATALOG_VIEW`, `_EDIT`, `_ADMIN`, `PRICE_VIEW`,
  `_EDIT`, `SUPPLIER_PRICE_VIEW`, `_EDIT`, `PRODUCT_COST_VIEW`, `_ESTIMATE`, `_APPROVE`, `SALES_ACCOUNT_EDIT`,
  `CONTACT_ADMIN`, `PARTY_LOCATION_EDIT`; denied a bank's payment files and the gateways
  ([groups](../data/ZmeMarbleErpSetupGroupsData.xml), [permissions](../data/ZmeMarbleErpSetupPermissionData.xml)).
- **Other actors.** `marble.full` for the gateways, a party's masked identifications, payment numbers and rates;
  `marble.sell` and `marble.buy` for the refusals paired with Setup's successes on their own mounts.
- **Records.** Mantle's demo catalog ([40Catalog](../../mr-mantle/data/30-demo/40Catalog.xml)): `DEMO_1_1` (Ziziwork
  Retail, its prices with no seller), the virtual `DEMO_VAR` with color and size features; the categories `DEMO_ONE` to
  `DEMO_THREE` under `PopcBrowseRoot` ([30Store](../../mr-mantle/data/30-demo/30Store.xml)); BOSS's catalog of Ziziwork
  Services ([28Products](../../mr-boss/data/demo/28Products.xml)): `BOSS_PRD_DRAFT` (a draft), `BOSS_PRD_OBSOLETE`,
  `BOSS_PRD_OWN` (its sales price `BOSS_PRICE_SALES`, 15.00, seller Ziziwork Services, on order `BOSS_PRICE_ORDER`) and
  the category `BOSS_PRD_CAT` under two parents, `BOSS_PRD_PARENT_A` (Applications) and `BOSS_PRD_PARENT_B`
  (Industries). Parties: the duplicate pairs `BOSS_DEMO_DUP_A`/`_B` (Pat Quinn, Patricia Quinn) and
  `BOSS_DEMO_DUP_ORG_A`/`_B` (Quinn Consulting, Quinn Consulting LLC) ([18Commons](../../mr-boss/data/demo/18Commons.xml));
  Joe Developer (`ORG_ZIZI_JD`); Ziziwork Retail's bank account `ZIRET_BA` and Joe Public's card `CustJqpCc`
  ([20Organizations](../../mr-mantle/data/30-demo/20Organizations.xml)); the gateway configs `TEST_APPROVE` and
  `TEST_SHIPPING`. Prices, merges, deletes and conversions take disposable records, named in each activity.
- **Fixtures and references.** [CatalogPrices](../test/CatalogPrices.spec.js), [CatalogTierC](../test/CatalogTierC.spec.js),
  [PartyDuplicates](../test/PartyDuplicates.spec.js), [EditPartySecurity](../test/EditPartySecurity.spec.js),
  [MarbleAccess](../test/MarbleAccess.spec.js) (the gateways), [PaymentMethodFiles](../test/PaymentMethodFiles.spec.js).

## 2. Activities

### SET-01 — Change a product's prices with a reason

- **Start.** `marble.setup`; prepare two disposable products of Ziziwork Retail with New Product (SET-03), each with a
  sales price added in Edit Product's entry row; `BOSS_PRD_OWN` for a price an order used; `DEMO_1_1` for prices with no
  seller.
- **Actions.** Edit Product's sales prices: add a second price in the entry row (the cursor returns to the price). On a
  row: Change (a new price from the next midnight, a reason), Correct (a reason), End (a reason). Show ended prices and
  an as-of date. New supplier price (`b`): two in a run, item code, lead time, order increment. Read standard cost and
  margin beside each sales price.
- **Expected result.** A changed row ends at the new row's start; corrected and ended rows keep their reasons in the
  audit log; the supplier dialog keeps its supplier and currency for the next entry.
- **Recovery.** Correct the same row from a second tab opened before the first save: refused as stale.
  `BOSS_PRICE_SALES` offers Change and End but no Correct (order `BOSS_PRICE_ORDER` used it). `DEMO_1_1`'s prices have no
  seller and so no actions. A missing reason refused.
- **Keys.** `pr` and the id in the palette, Tab to the entry row, Enter, `b`, Esc ends the run, `z` Audit log.
- **Terminal.** Edit Product's prices at 132 × 43; the supplier dialog at 80 × 24.

### SET-02 — Change many products' prices at once

- **Start.** `marble.setup`; the two disposable products of SET-01 and a third with no price.
- **Actions.** Catalog › Products (Find Product): queues Goods, Services, Virtual, Kits; filters Lifecycle, Exact
  identifier, Supplier item code. Select the three and Change prices: sales, percent 10, a date, a reason. The review
  (Price Change) lists each row before and after, or why it was left out. Apply (`A`).
- **Expected result.** Nothing changes before Apply; after it each row reports its result and the prices show the new
  amounts from the date.
- **Recovery.** The product with no price is left out with its reason. Submit Change prices twice from the same list:
  the second opens the first review. Leave the review without Apply: no price changed.
- **Keys.** `g r`, Space, the selection bar's Change prices, `A`.
- **Terminal.** Find Product with the selection at 132 × 43; Price Change at 80 × 24.

### SET-03 — Take a product from draft to active and through its lifecycle

- **Start.** `marble.setup`; `BOSS_PRD_DRAFT`; `BOSS_PRD_OBSOLETE`; disposable drafts for Obsolete and Delete draft, one
  of them with an association.
- **Actions.** New Product (a draft of the active organization). On `BOSS_PRD_DRAFT`'s Edit Product read the band and the
  read-only lifecycle bar; Activate (`a`); after it, Discontinue (`x`) and Activate again. Edit Sell, Buy, Taxable,
  Returnable and Support Ends. Clone (`y`), Audit log (`z`). On a disposable product Obsolete (`X`, confirmed); on an
  unused draft Delete draft (confirmed).
- **Expected result.** Activation runs Mantle's catalog check first; Find Product's Status column and Lifecycle filter
  show each state; `BOSS_PRD_OBSOLETE` offers no lifecycle action; a deleted draft's category memberships go with it.
- **Recovery.** Activate a draft the check fails: refused naming what is missing, still a draft. Delete a draft with an
  association (or on an order line): refused, naming it. Change the owner or, on a used product, the type: refused by
  Mantle. A stale page's save refused.
- **Keys.** `a`, `x`, `X`, `y`, `z`, `[` and `]` from Find Product, the peek at 1280 px.
- **Terminal.** Edit Product at 132 × 43 and 80 × 24 (its key line).

### SET-04 — Check and generate identifiers and keep a product's rows

- **Start.** `marble.setup`; a disposable product; an equipment product (`EQUIP_1`) for meters and maintenance.
- **Actions.** Identification box: Add Identification; Check a typed value (format, the organization's policy, another
  product's use); Generate for a type; Remove one with a reason; Add Other Identification. Add Dimension (the legacy box),
  Add UOM Dimension and remove it; Apply Feature and Apply New Feature; Add Location (read only for Setup); on `EQUIP_1`
  Add Meter and Add Maintenance, then Remove.
- **Expected result.** Check writes nothing; Generate assigns the value the policy makes; removals keep their reasons in
  the audit log; the legacy dimension is written directly after Mantle's check of the product.
- **Recovery.** Generate for a type the policy assigns by hand (or with no policy in the demo): the reason why not. A
  value another product has: named. A meter in use: refused (`ROW_USED`). A product of another organization (prepare one
  owned by WorkPlanToCashBasicFlow's Test Vendor): missing, its legacy dimension refused. Facility locations need a
  stock policy permission Setup lacks: shown read only.
- **Keys.** The box's buttons and dialogs, Enter, Esc.
- **Terminal.** Edit Product's boxes at 132 × 43; Check and Generate at 80 × 24.

### SET-05 — Associate products and build variants

- **Start.** `marble.setup`; `DEMO_VAR` (virtual, colors and sizes); two disposable products.
- **Actions.** Associated (Edit Assocs): Add Assoc as substitute, as cross-sell and as a structural type (packaging).
  Generate variants (`G`) on `DEMO_VAR`: the Variant Builder previews a page of combinations, each with the id it would
  get or the variant that has it; choose the variant type and feature groups; select two and Make. Categories (Edit
  Categories): Add to Category, End.
- **Expected result.** Substitute and cross-sell go through Mantle; the packaging row is written directly after Mantle's
  check of the record; the builder shows the made ids and the variants carry the base's standard features.
- **Recovery.** Make after another tab made one of the same combinations: refused, preview again. A copy field outside the
  organization's policy refused. An association to a product of another organization: missing. The third direct kind,
  a store party in a role other than staff, is under Product Store (Sell's).
- **Keys.** `G`, Space in the builder, the Make button, Esc.
- **Terminal.** Variant Builder at 132 × 43; Edit Assocs at 80 × 24.

### SET-06 — Arrange categories in the tree

- **Start.** `marble.setup`; `BOSS_PRD_CAT` under Applications and Industries; a disposable category for Delete.
- **Actions.** Find Category: New Category, Tree. The Category Tree shows `BOSS_PRD_CAT` twice with its products; Move its
  place under Applications to the top (drag in the browser, confirmed, then the row's Move form). Edit Category (`T` to
  the tree): band, Add Parent, a parent's Move and End, Add Child Category and a child's End, New Category
  Identification, Apply Feature Group; Products: Add Product. Delete the disposable category.
- **Expected result.** The moved place keeps the other parent; ended edges leave the tree; Delete is offered only where
  Mantle's use check finds nothing.
- **Recovery.** Move `BOSS_PRD_PARENT_A` under `BOSS_PRD_CAT`: refused as a cycle. Move from a tree read before another
  tab's move: refused as changed. A category in use offers no Delete. In the terminal the tree draws no row actions:
  Move is in the list view (§4).
- **Keys.** `ct` in the palette, `T`, the Move form's Enter, `[` and `]`.
- **Terminal.** Category Tree in the tree and list views at 132 × 43; Edit Category at 80 × 24.

### SET-07 — Maintain features, feature groups and bulk catalog changes

- **Start.** `marble.setup`; a disposable feature group; `DEMO_VAR`'s size features.
- **Actions.** Find Feature, New Feature; Edit Feature: Add To Feature Group, Add To Product. Find Feature Group, New
  Feature Group; Edit Feature Group: Add Feature, Apply to Category. Catalog › Search: find products, then Add All to
  Category, Add Feature to All, Remove Feature from All, Remove All from Category. Find Product's selection: Add to
  category and Add feature, each row reporting.
- **Expected result.** The masters save through Mantle's catalog record service; links are listed both ways on reload.
- **Recovery.** Edit a feature group from a stale page: refused. A product the user may not edit among the selected:
  that row refused, the rest done.
- **Keys.** The dialogs' Enter, Space and the selection bar.
- **Terminal.** Edit Feature Group at 132 × 43; Search at 80 × 24.

### SET-08 — Find and edit a party, its roles and contact information

- **Start.** `marble.setup`; a disposable person made with Find Party's Person dialog; Ziziwork Retail.
- **Actions.** Party opens Find Party: queues Possible duplicates and Hidden; the New dialogs (Person, Person Customer,
  Employee, Organization, Sales Account, Sales Contact). Edit Party: the band and its warnings; Add Direct Role Customer,
  Add Other Role, remove a role; Set Classification; Add Identification; Phone, Email, URL, Add Address and Update
  Contact Info, View Old (expired); Add Note and Edit Note; Select Setting and Enter Setting; Add to Organization; Create
  User.
- **Expected result.** Boxes closed with counts, open as left; each change listed on reload; the new user has no group.
- **Recovery.** Add or remove a Supplier role: refused (`SUPPLIER_PROFILE_EDIT` is Buy's; `marble.buy` adds it on
  Supplier › Edit Supplier). Remove Ziziwork Retail's internal role: refused (`ROLE_PROTECTED`). Identifications show
  masked and are read only without receivables edit; `marble.full` changes one. Add to Group: refused without
  `ADMIN_ACCESS_MANAGE` (Admin's, not walked). Another user's note offers no Edit.
- **Keys.** `pt` and `g y`, Enter on a row, the peek at 1280 px, the boxes' buttons.
- **Terminal.** Edit Party at 132 × 43 (its tui template); Find Party at 80 × 24.

### SET-09 — Resolve a duplicate pair

- **Start.** `marble.setup` (a contact administrator); the Quinn pairs for Not a duplicate; a disposable pair (two persons
  with the same name and email) for Merge.
- **Actions.** Find Party's Possible duplicates queue. On `BOSS_DEMO_DUP_A`, Find Duplicates (`D`): the row, what matched,
  Compare side by side, Not a duplicate with a comment; the pair listed below with Undo; Undo. On the disposable pair:
  Merge into this party. Check again.
- **Expected result.** The dialog writes nothing on open; the marked pair leaves the queue and comes back after Undo; the
  merged party's records belong to the survivor.
- **Recovery.** Not a duplicate with no comment refused. As `marble.sell` on Customer › Edit Customer › Find Duplicates
  of the same party: the row shows the merge refusal, with no Merge and no Not a duplicate (the merge guards admit Sales
  only with `SALES_ACCOUNT_EDIT` and `SALES_TEAM_MANAGE` or `SALES_CONFIGURE`; Sell has neither). Compare shows
  identifications only to a receivables or payables editor.
- **Keys.** `D`, the row's buttons, Esc.
- **Terminal.** Find Duplicates at 132 × 43 and Compare at 80 × 24.

### SET-10 — Convert a party between person and organization

- **Start.** `marble.setup`; a disposable organization entered as a person by mistake, and the reverse.
- **Actions.** Edit Party: Convert To Organization on the first, Convert To Person on the second.
- **Expected result.** The party keeps its id, roles, contact information and notes; the band shows the new kind.
- **Recovery.** Convert a person with a user account (a disposable person given one beforehand by `john.doe`'s Create User;
  never a demo user's own party) to an organization: the dialog says the party has the user account and that it stays with
  it, and asks again with its check (Convert with its user account); without the check it is refused
  (`USER_ACCOUNT_CONFIRM`) and nothing changes; with it the party converts and keeps the account (Mantle's services are
  unchanged). Cancel the dialog: nothing changed.
- **Keys.** The dialogs' Enter, Esc.
- **Terminal.** Edit Party with each dialog at 80 × 24.

### SET-11 — Keep a party's payment methods

- **Start.** `marble.setup`; the disposable person of SET-08; `CustJqpCc`; `ZIRET_BA`.
- **Actions.** Edit Party: Create Credit Card (a payment provider's published test number), Create Bank Account, Update
  (Update Payment Method Info). Open a method's Edit Payment Method: fields, Add Content; Gateway Responses; Checks. On
  `ZIRET_BA` open Transactions (read only) and try Files.
- **Expected result.** Numbers show masked; the method saves through Mantle's services; the transactions list reads, with
  no change offered.
- **Recovery.** Files: refused to Setup; Money reaches a bank's files and lines at Accounting › Payments › Bank Files and
  Bank Lines (MNY-17, MNY-16, [Money](ui-review-money.md)), and Create Payment from a line is Money's. The whole number
  is shown only to its owner or with `PAYMENT_NUMBER_VIEW` (`marble.full`).
- **Keys.** The box's buttons, Enter, Back to the party.
- **Terminal.** Edit Payment Method and Transactions at 132 × 43; Create Credit Card at 80 × 24.

### SET-12 — Follow a person's work and dealings from the party record

- **Start.** `marble.setup`, then `marble.full`; Joe Developer (`ORG_ZIZI_JD`).
- **Actions.** Joe's Projects (Add Project Assignment), Tasks (Add Task Assignment), Requests (Add to Request), Time
  Entries (lists, Record Time, Edit Time Entry), Calendar, Messages (Send Message, a thread, Reply), Emails, Related (New
  Relationship), Agreements. Repeat Time Entries as `marble.full`.
- **Expected result.** Each tab lists Joe's records of the organizations the user sees; client rates appear only for
  `marble.full` (money), Joe's worker rate only with payroll view.
- **Recovery.** Setup changes no rate and sees none; an agreement's Activate, Renew and End need Sell's agreement
  permission (Setup reads only). A project assignment to a project of another organization (`TEST`): not offered.
- **Keys.** The tabs, the dialogs' Enter.
- **Terminal.** Party Time Entries at 132 × 43; Party Calendar (its tui template) at 80 × 24.

### SET-13 — Configure payment and shipping gateways

- **Start.** `marble.full`; `TEST_APPROVE`, `TEST_SHIPPING`.
- **Actions.** By URL (`Gateway`, out of the menu): Find Payment Gateway, New Payment Gateway (disposable), Edit Payment
  Gateway; Find Shipping Gateway, New Shipping Gateway (disposable), Edit Shipping Gateway.
- **Expected result.** The configs save and list; nothing in Marble's menu leads here.
- **Recovery.** As `marble.setup`: every Gateway screen and its update refused (the denial in the permission data).
- **Keys.** The path prompt (`/` after `g`) in the terminal; Enter in the dialogs.
- **Terminal.** Find and Edit Payment Gateway at 132 × 43 and 80 × 24.

### SET-S — Supporting inspection

Inspect within the parent activity: the Catalog dashboard; a product's and a category's Content (Upload Content, New by
Location, New HTML Content; a version's Diff Prev and Diff Cur; Content Compare in each render mode), where New by
Location of a file outside the record's folder is refused ([ProductContentLocation](../test/ProductContentLocation.spec.js));
Edit Agreement's dialogs as Setup sees them (Sell's activity walks them under Customer); Financial Info as Setup sees it
(Money's activity owns it); the expired contact and address helpers. As a member of BOSS's `BOSS_USERS` added to
`MarbleErpSetup` for it (`marble.setup` has no BOSS group and is not offered the box), open Edit Product's and Edit
Party's Conversation and files box and return (D4). Sample `/apps/marble/Party/FindParty` and an Edit Product in plain
HTML once.

## 3. Screen and mount inventory

Routes are relative to `/qapps/marble`. A route whose source is another menu entry's file is a mount.

### Catalog · SET-01 to SET-07

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Catalog` | [Catalog.xml](../screen/SimpleScreens/Catalog.xml) | SET-S · opens the dashboard |
| `Catalog/Category` | [Category.xml](../screen/SimpleScreens/Catalog/Category.xml) | SET-06 · opens Find Category |
| `Catalog/Category/CategoryTree` | [CategoryTree.xml](../screen/SimpleScreens/Catalog/Category/CategoryTree.xml) | SET-06 · Dialogs — Move · tree and list views · Templates — ProductTransitions.xml · hidden from the menu |
| `Catalog/Category/Content` | [Content.xml](../screen/SimpleScreens/Catalog/Category/Content.xml) | SET-S · Requires — productCategoryId |
| `Catalog/Category/Content/ContentCompare` | [ContentCompare.xml](../screen/SimpleScreens/Catalog/Category/Content/ContentCompare.xml) | SET-S · Render modes — html, qvt, tui, vuet · Requires — productCategoryId, productCategoryContentId · hidden from the menu |
| `Catalog/Category/Content/ContentDetail` | [ContentDetail.xml](../screen/SimpleScreens/Catalog/Category/Content/ContentDetail.xml) | SET-S · Dialogs — a version, Diff Prev, Diff Cur · Requires — productCategoryId, productCategoryContentId |
| `Catalog/Category/Content/ContentList` | [ContentList.xml](../screen/SimpleScreens/Catalog/Category/Content/ContentList.xml) | SET-S · Dialogs — Upload Content, New by Location, New HTML Content · Requires — productCategoryId |
| `Catalog/Category/EditCategory` | [EditCategory.xml](../screen/SimpleScreens/Catalog/Category/EditCategory.xml) | SET-06, SET-07 · Dialogs — Add Child Category, New Category Identification, Add Parent, Move, Apply Feature Group · Templates — ProductTransitions.xml · Requires — productCategoryId |
| `Catalog/Category/EditProducts` | [EditProducts.xml](../screen/SimpleScreens/Catalog/Category/EditProducts.xml) | SET-06 · Dialogs — Add Product · Templates — ProductTransitions.xml · Requires — productCategoryId |
| `Catalog/Category/FindCategory` | [FindCategory.xml](../screen/SimpleScreens/Catalog/Category/FindCategory.xml) | SET-06 · Dialogs — New Category |
| `Catalog/Feature` | [Feature.xml](../screen/SimpleScreens/Catalog/Feature.xml) | SET-07 · opens Find Feature |
| `Catalog/Feature/EditFeature` | [EditFeature.xml](../screen/SimpleScreens/Catalog/Feature/EditFeature.xml) | SET-07 · Dialogs — New Feature, Add To Feature Group, Add To Product · Templates — ProductTransitions.xml · Requires — productFeatureId |
| `Catalog/Feature/FindFeature` | [FindFeature.xml](../screen/SimpleScreens/Catalog/Feature/FindFeature.xml) | SET-07 · Dialogs — New Feature |
| `Catalog/FeatureGroup` | [FeatureGroup.xml](../screen/SimpleScreens/Catalog/FeatureGroup.xml) | SET-07 · opens Find Feature Group |
| `Catalog/FeatureGroup/EditFeatureGroup` | [EditFeatureGroup.xml](../screen/SimpleScreens/Catalog/FeatureGroup/EditFeatureGroup.xml) | SET-07 · Dialogs — Apply to Category, Add Feature · Templates — ProductTransitions.xml · Requires — productFeatureGroupId |
| `Catalog/FeatureGroup/FindFeatureGroup` | [FindFeatureGroup.xml](../screen/SimpleScreens/Catalog/FeatureGroup/FindFeatureGroup.xml) | SET-07 · Dialogs — New Feature Group |
| `Catalog/Product` | [Product.xml](../screen/SimpleScreens/Catalog/Product.xml) | SET-02 · opens Find Product |
| `Catalog/Product/Content` | [Content.xml](../screen/SimpleScreens/Catalog/Product/Content.xml) | SET-S · Requires — productId |
| `Catalog/Product/Content/ContentCompare` | [ContentCompare.xml](../screen/SimpleScreens/Catalog/Product/Content/ContentCompare.xml) | SET-S · Render modes — html, qvt, tui, vuet · Requires — productId, productContentId |
| `Catalog/Product/Content/ContentDetail` | [ContentDetail.xml](../screen/SimpleScreens/Catalog/Product/Content/ContentDetail.xml) | SET-S · Dialogs — a version, Diff Prev, Diff Cur · Requires — productId, productContentId |
| `Catalog/Product/Content/ContentList` | [ContentList.xml](../screen/SimpleScreens/Catalog/Product/Content/ContentList.xml) | SET-S · Dialogs — Upload Content, New by Location, New HTML Content · Requires — productId |
| `Catalog/Product/EditAssocs` | [EditAssocs.xml](../screen/SimpleScreens/Catalog/Product/EditAssocs.xml) | SET-05 · Dialogs — Add Assoc · Templates — ProductTransitions.xml · Requires — productId |
| `Catalog/Product/EditCategories` | [EditCategories.xml](../screen/SimpleScreens/Catalog/Product/EditCategories.xml) | SET-05 · Dialogs — Add to Category · Templates — ProductTransitions.xml · Requires — productId |
| `Catalog/Product/EditPrices` | [EditPrices.xml](../screen/SimpleScreens/Catalog/Product/EditPrices.xml) | SET-01 · Edit Product's price section on its own · Templates — PartyForms.xml, ProductPrices.xml · Requires — productId · hidden from the menu |
| `Catalog/Product/EditProduct` | [EditProduct.xml](../screen/SimpleScreens/Catalog/Product/EditProduct.xml) | SET-01, SET-03, SET-04, SHL-09 · Dialogs — Clone, Audit log, Add Identification, Check, Generate, Add Other Identification, Apply New Feature, Apply Feature, Add Dimension, Add UOM Dimension, Add Location, Remove, Add Meter, Add Maintenance · Templates — FacilityTransitions.xml, PartyForms.xml, ProductPrices.xml, ProductTransitions.xml · Requires — productId |
| `Catalog/Product/FindProduct` | [FindProduct.xml](../screen/SimpleScreens/Catalog/Product/FindProduct.xml) | SET-02, SET-03, SET-07, SHL-03, SHL-04 · Dialogs — New Product · Templates — ProductTransitions.xml |
| `Catalog/Product/PriceChange` | [PriceChange.xml](../screen/SimpleScreens/Catalog/Product/PriceChange.xml) | SET-02 · Requires — operationKey · hidden from the menu |
| `Catalog/Product/VariantBuilder` | [VariantBuilder.xml](../screen/SimpleScreens/Catalog/Product/VariantBuilder.xml) | SET-05 · Requires — productId · hidden from the menu |
| `Catalog/Search` | [Search.xml](../screen/SimpleScreens/Catalog/Search.xml) | SET-07 · Dialogs — Add All to Category, Remove All from Category, Add Feature to All, Remove Feature from All · Templates — ProductTransitions.xml |
| `Catalog/dashboard` | [dashboard.xml](../screen/SimpleScreens/Catalog/dashboard.xml) | SET-S |

### Party · SET-08 to SET-12

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Party` | [Party.xml](../screen/SimpleScreens/Party.xml) | SET-08 · opens Find Party |
| `Party/EditParty` | [EditParty.xml](../screen/SimpleScreens/Party/EditParty.xml) | SET-08, SET-09, SET-10, SET-11, SHL-05, SHL-09 · Dialogs — Create User, Convert To Person, Convert To Organization, Find Duplicates, Add Direct Role, Add Other Role, Set Classification, Add Identification, Select Setting, Enter Setting, Add to Group, Add to Organization, Add to Sales Account, Add Contact, New Contact, Add Parent Account, Add Child Account, Add Note, Edit Note, View Old, Phone, Email, URL, Other, Update, Purpose, Old Addresses, Add Address, Create Credit Card, Create Bank Account, Add Content, Edit Content · Render modes — html, qvt, tui, vuet · Templates — PartyForms.xml, PartyTransitions.xml · Requires — partyId |
| `Party/EditParty/ExpiredContactOther` | [ExpiredContactOther.xml](../screen/SimpleScreens/Party/EditParty/ExpiredContactOther.xml) | SET-08, SET-S · Requires — partyId · hidden from the menu |
| `Party/EditParty/ExpiredPostal` | [ExpiredPostal.xml](../screen/SimpleScreens/Party/EditParty/ExpiredPostal.xml) | SET-08, SET-S · Requires — partyId · hidden from the menu |
| `Party/EditParty/FindDuplicates` | [FindDuplicates.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates.xml) | SET-09 · Dialogs — Compare, Not a duplicate · Requires — partyId · hidden from the menu |
| `Party/EditParty/FindDuplicates/Compare` | [Compare.xml](../screen/SimpleScreens/Party/EditParty/FindDuplicates/Compare.xml) | SET-09 · Requires — partyId, otherPartyId · hidden from the menu |
| `Party/EditParty/UpdateContactInfo` | [UpdateContactInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdateContactInfo.xml) | SET-08, STK-S (Shipment Detail's contact info mount) · Templates — PartyForms.xml · Requires — partyId · hidden from the menu |
| `Party/EditParty/UpdatePaymentMethodInfo` | [UpdatePaymentMethodInfo.xml](../screen/SimpleScreens/Party/EditParty/UpdatePaymentMethodInfo.xml) | SET-11 · Templates — PartyForms.xml · Requires — partyId · hidden from the menu |
| `Party/FinancialInfo` | [FinancialInfo.xml](../screen/SimpleScreens/Party/FinancialInfo.xml) | SET-S for Setup's view (Money's is `Accounting/PartyFinancialInfo`, MNY-06) · Requires — partyId |
| `Party/FindParty` | [FindParty.xml](../screen/SimpleScreens/Party/FindParty.xml) | SET-08, SET-09, WRK-12 (the HR Dashboard's Employees link), SHL-03, SHL-04 · Dialogs — Person, Person Customer, Employee, Organization, Sales Account (Organization Customer), Sales Contact · Templates — PartyForms.xml, PartyTransitions.xml |
| `Party/PartyAgreements` | [PartyAgreements.xml](../screen/SimpleScreens/Party/PartyAgreements.xml) | SET-12 · opens Find Agreement · Requires — partyId |
| `Party/PartyAgreements/EditAgreement` | [EditAgreement.xml](../screen/SimpleScreens/Party/PartyAgreements/EditAgreement.xml) | SET-12, SET-S, SEL-11 · Dialogs — Activate, Renew, Edit, End, Add item, Price, Add party, Add term, Add Settlement Term, Add Other Term, Add Agreement Item, Add Content, Edit Content · Templates — ProductTransitions.xml · Requires — agreementId · hidden from the menu |
| `Party/PartyAgreements/FindAgreement` | [FindAgreement.xml](../screen/SimpleScreens/Party/PartyAgreements/FindAgreement.xml) | SET-12 · Dialogs — New Agreement · Templates — PartyForms.xml · Requires — partyId · hidden from the menu |
| `Party/PartyCalendar` | [PartyCalendar.xml](../screen/SimpleScreens/Party/PartyCalendar.xml) | SET-12 · Render modes — html, qvt, tui, vuet · Requires — partyId |
| `Party/PartyEmails` | [PartyEmails.xml](../screen/SimpleScreens/Party/PartyEmails.xml) | SET-12 · Requires — partyId |
| `Party/PartyMessages` | [PartyMessages.xml](../screen/SimpleScreens/Party/PartyMessages.xml) | SET-12 · opens Find Message · Requires — partyId |
| `Party/PartyMessages/FindMessage` | [FindMessage.xml](../screen/MyAccount/User/Messages/FindMessage.xml) | SET-12 · mount of My Account's Find Message · Dialogs — Send Message · Templates — PartyForms.xml · hidden from the menu |
| `Party/PartyMessages/EditMessage` | [EditMessage.xml](../screen/MyAccount/User/Messages/EditMessage.xml) | SET-12 · mount of My Account's Edit Message · Dialogs — Reply, Add Purpose · Templates — StatusWidgets.xml · Requires — communicationEventId |
| `Party/PartyMessages/MessageThread` | [MessageThread.xml](../screen/MyAccount/User/Messages/MessageThread.xml) | SET-12 · mount of My Account's Message Thread · Requires — communicationEventId |
| `Party/PartyMessages/MessageThread/SingleMessage` | [SingleMessage.xml](../screen/MyAccount/User/Messages/MessageThread/SingleMessage.xml) | SET-12 · mount · Dialogs — Reply · Templates — StatusWidgets.xml · Requires — communicationEventId · hidden from the menu |
| `Party/PartyProjects` | [PartyProjects.xml](../screen/SimpleScreens/Party/PartyProjects.xml) | SET-12 · Dialogs — Add Project Assignment · Requires — partyId |
| `Party/PartyRelated` | [PartyRelated.xml](../screen/SimpleScreens/Party/PartyRelated.xml) | SET-12 · Dialogs — New Relationship · Templates — PartyForms.xml · Requires — partyId |
| `Party/PartyRequests` | [PartyRequests.xml](../screen/SimpleScreens/Party/PartyRequests.xml) | SET-12 · Dialogs — Add to Request · Requires — partyId |
| `Party/PartyTasks` | [PartyTasks.xml](../screen/SimpleScreens/Party/PartyTasks.xml) | SET-12 · Dialogs — Add Task Assignment · Requires — partyId |
| `Party/PartyTimeEntries` | [PartyTimeEntries.xml](../screen/SimpleScreens/Party/PartyTimeEntries.xml) | SET-12 · Dialogs — Clock Out, Clock In, Record Time, Worker Invoice, Edit · Templates — FacilityTransitions.xml, WorkTransitions.xml · Requires — partyId |
| `Party/PartyTimeEntries/EditTimeEntry` | [EditTimeEntry.xml](../screen/SimpleScreens/Party/PartyTimeEntries/EditTimeEntry.xml) | SET-12 · Templates — FacilityTransitions.xml, WorkTransitions.xml · hidden from the menu |
| `Party/PaymentMethod` | [PaymentMethod.xml](../screen/SimpleScreens/Party/PaymentMethod.xml) | SET-11 · opens Edit Payment Method · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/EditPaymentMethod` | [EditPaymentMethod.xml](../screen/SimpleScreens/Party/PaymentMethod/EditPaymentMethod.xml) | SET-11 · Dialogs — Add Content, Edit Content · Templates — AccountTransitions.xml, PartyForms.xml · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/PaymentGatewayResponses` | [PaymentGatewayResponses.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentGatewayResponses.xml) | SET-11 · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/PaymentMethodChecks` | [PaymentMethodChecks.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentMethodChecks.xml) | SET-11 · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/PaymentMethodFiles` | [PaymentMethodFiles.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentMethodFiles.xml) | SET-11 (refused to Setup), MNY-17 · Templates — PaymentMethodFiles.xml · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/PaymentMethodTrans` | [PaymentMethodTrans.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentMethodTrans.xml) | SET-11 (Setup reads only), MNY-16 · Templates — BankLines.xml · Requires — paymentMethodId · hidden from the menu |
| `Party/PaymentMethod/PaymentMethodTrans/CreatePayment` | [CreatePayment.xml](../screen/SimpleScreens/Party/PaymentMethod/PaymentMethodTrans/CreatePayment.xml) | SET-11 (refused to Setup; a bank line's payment is Money's) · Templates — PartyForms.xml · Requires — partyId, paymentMethodId, fitId · hidden from the menu |

### Gateway · SET-13

| Route | Screen source | Inspect within the activity |
|---|---|---|
| `Gateway` | [Gateway.xml](../screen/SimpleScreens/Gateway.xml) | SET-13 · Full's; denied to Setup · hidden from the menu |
| `Gateway/Payment` | [Payment.xml](../screen/SimpleScreens/Gateway/Payment.xml) | SET-13 · hidden from the menu |
| `Gateway/Payment/EditPaymentGateway` | [EditPaymentGateway.xml](../screen/SimpleScreens/Gateway/Payment/EditPaymentGateway.xml) | SET-13 · Requires — paymentGatewayConfigId · hidden from the menu |
| `Gateway/Payment/FindPaymentGateway` | [FindPaymentGateway.xml](../screen/SimpleScreens/Gateway/Payment/FindPaymentGateway.xml) | SET-13 · Dialogs — New Payment Gateway · hidden from the menu |
| `Gateway/Shipping` | [Shipping.xml](../screen/SimpleScreens/Gateway/Shipping.xml) | SET-13 · hidden from the menu |
| `Gateway/Shipping/EditShippingGateway` | [EditShippingGateway.xml](../screen/SimpleScreens/Gateway/Shipping/EditShippingGateway.xml) | SET-13 · Requires — shippingGatewayConfigId · hidden from the menu |
| `Gateway/Shipping/FindShippingGateway` | [FindShippingGateway.xml](../screen/SimpleScreens/Gateway/Shipping/FindShippingGateway.xml) | SET-13 · Dialogs — New Shipping Gateway · hidden from the menu |

### Forms and dialogs supplied by templates

| Source | Consuming menu entries |
|---|---|
| [ProductTransitions.xml](../template/product/ProductTransitions.xml) | Catalog, Party (agreements) |
| [ProductPrices.xml](../template/product/ProductPrices.xml) | Catalog |
| [PartyForms.xml](../template/party/PartyForms.xml) | Catalog, Party |
| [PartyTransitions.xml](../template/party/PartyTransitions.xml) | Party |
| [FacilityTransitions.xml](../template/facility/FacilityTransitions.xml) | Catalog (Edit Product's locations), Party (time) |
| [WorkTransitions.xml](../template/work/WorkTransitions.xml) | Party (time) |
| [StatusWidgets.xml](../template/basic/StatusWidgets.xml) | Party (messages) |
| [AccountTransitions.xml](../template/account/AccountTransitions.xml) | Party (payment method) |
| [PaymentMethodFiles.xml](../template/account/PaymentMethodFiles.xml) | Party (payment method files); Accounting's Bank Files ([Money](ui-review-money.md)) |
| [BankLines.xml](../template/account/BankLines.xml) | Party (payment method transactions); Accounting's Bank Lines ([Money](ui-review-money.md)) |

### Reconciliation

No Setup screen is in `unreached.txt`, and every Setup screen is mounted under `marble.xml` (the Gateway entry out of the
menu, reached by URL by Full).

## 4. Verification and design reconciliation

References, not coverage:

| Spec | Covers | Does not cover |
|---|---|---|
| [CatalogPrices](../test/CatalogPrices.spec.js) | a stale correction refused, a change from a date, the bulk change reviewed and applied, Edit Product in qvt with Activate, a discontinued product in Find Product, the category and feature group writes | supplier prices' run, the margin, the terminal |
| [CatalogTierC](../test/CatalogTierC.spec.js) | the tree (one qvt render) and a move, an unused category deleted, the variant builder and a variant made, Generate by policy, removals, another organization's legacy dimension refused | the drag, the cycle and stale refusals (Mantle's specs) |
| [PartyDuplicates](../test/PartyDuplicates.spec.js) | Find Duplicates under the three mounts, Compare, Not a duplicate and Undo with and without the permission, no flag written on open | Merge's result on the screens |
| [EditPartySecurity](../test/EditPartySecurity.spec.js) | masked identifications and their editor, group membership by Admin's rules, the parent relationship; the conversion's user account warning, refused without its check and taken with it | contact information, roles by kind, Convert To Person |
| [MarbleAccess](../test/MarbleAccess.spec.js), [PaymentMethodFiles](../test/PaymentMethodFiles.spec.js), [PaymentMethodForm](../test/PaymentMethodForm.spec.js) | gateways refused to Setup; bank files refused to Setup and another organization; numbers masked | the screens' layout |
| mr-mantle [ProductLifecycleMoves](../../mr-mantle/test/product/ProductLifecycleMoves.spec.js), [CategoryTree](../../mr-mantle/test/product/CategoryTree.spec.js), [VariantAccess](../../mr-mantle/test/product/VariantAccess.spec.js), [CatalogRowRemovals](../../mr-mantle/test/product/CatalogRowRemovals.spec.js), [CatalogMasters](../../mr-mantle/test/product/CatalogMasters.spec.js), [Contacts](../../mr-mantle/test/party/Contacts.spec.js), [PartyNotes](../../mr-mantle/test/party/PartyNotes.spec.js) | the services' rules and refusals | Marble's screens |

The terminal passes of [impl-catalog](impl-catalog.md), [impl-r3-catalog](impl-r3-catalog.md) and
[impl-parties](impl-parties.md) are references; of the browser, only Edit Product's prices and Find Duplicates were seen.

| Design-only candidate ([MR-Upgrade](MR-Upgrade.md) §11 Left) | Disposition |
|---|---|
| The structural association types moved to their own editors | For the user to decide; today written directly after Mantle's record check (SET-05) |
| Legacy `ProductDimension` and a store party in a role other than staff left direct | Left, behind Mantle's record check ([impl-r3-catalog](impl-r3-catalog.md)) |
| The variant builder makes at most a page's selection (no durable batch) | Left: BOSS's batch is BOSS's |
| The category tree's Move in the terminal's tree view | Deferred: a framework need (`view-tree` row actions); Move is in the list view |
| A rental's meters and maintenance read only | Confirmed (Dec 9) |
| `store#PartySetting` checks the value only | Left by decision ([MR-Upgrade](MR-Upgrade.md) §11, Returns and parties) |
| Converting a party with a user account warned of nothing (SET-10) | Built Dec 11: the dialogs say so and the conversion takes a second yes; Mantle's services unchanged ([impl-d11-rest](impl-d11-rest.md)) |

## 5. Coverage and findings

| Activity | Current status | Result, evidence and finding |
|---|---|---|
| SET-01 — Change a product's prices with a reason | exercised / partial | Added $21 by Enter with focus returned, changed to $23 at the next midnight, saw the original end at the change, and opened the supplier and audit dialogs in the terminal. Correct, End, stale tab, and the supplier entry run still open. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-01-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-01-terminal.txt). |
| SET-02 — Change many products' prices at once | exercised / partial | Applied all four product queues in terminal. In browser, ZIRET scope revealed two ready and the unpriced control excluded. Apply created one, refused the existing successor collision after the preview said ready, and succeeded on retry at a date inside the source interval. Explicit price filters outside ZIRET, duplicate submit and cancellation remain. SET-UI-003, SET-UI-004. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-02-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-02-terminal.txt). |
| SET-03 — Take a product from draft to active and through its lifecycle | exercised / partial | Created disposable Retail draft 100000, activated, discontinued, and reactivated it. Opened by Enter in the 1280 × 800 dark check, with Peek and +6 columns visible. Edit, clone, obsolete, delete and other refusals remain. SET-UI-001, SET-UI-005. [Constrained browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-03-constrained-browser.txt). [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-03-browser.txt). |
| SET-04 — Check and generate identifiers and keep a product's rows | exercised / partial | UPC-A Check refused a bad digit without adding a row. Generate named the manual policy. Added and verified a valid test UPC-A. Removal, dimension and equipment branches remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-04-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-04-terminal.txt). |
| SET-05 — Associate products and build variants | exercised / partial | Browser builder preview listed 12 combinations, all already made in DEMO_VAR. Created the disposable 100001→100002 structural association for Make. New variant creation and existing/stale selection branches still need unused combinations. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-05-browser.txt), [fixture association](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/make/MAK-02-browser.txt). |
| SET-06 — Arrange categories in the tree | exercised / partial | Opened the category tree by keyboard at both widths. Move, cycle/stale rejection and category writes remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-06-terminal.txt). |
| SET-07 — Maintain features, feature groups and bulk catalog changes | exercised / partial | Opened New Feature Group and New Feature, and sampled Catalog Search at 80 × 24. Feature writes and selection branches remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-07-terminal.txt). |
| SET-08 — Find and edit a party, its roles and contact information | exercised / partial | Created Person 100053, added Customer and a review note. Opened the Possible duplicates and Hidden queues in terminal. Other contact and refusal branches remain. SET-UI-002. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-08-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-08-terminal.txt). |
| SET-09 — Resolve a duplicate pair | exercised / partial | Compared the Quinn pair, marked it with a comment and then undid the mark, verifying it was suggested again. The disposable merge and Sales refusal remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-09-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-09-terminal.txt). |
| SET-10 — Convert a party between person and organization | exercised / partial | Converted 100053 Person to Organization and back, retaining ID, Customer role and note count. Existing-user-account confirmation and cancellation branches remain. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-10-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-10-terminal.txt). |
| SET-11 — Keep a party's payment methods | exercised / partial | Setup opened ZIRET_BA’s Transactions and its visible Import statement form, despite the read-only expectation. No import was submitted from Setup. Setup’s Files path was refused by a deny record; Money opened Bank Files for the same method. Create/update and paired card masking remain. [Setup refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-11-files-refusal.txt), [Money access](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-11-files-positive.txt). SET-UI-006. [Browser](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-11-browser.txt), [terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-11-terminal.txt). |
| SET-12 — Follow a person's work and dealings from the party record | exercised / partial | Opened Record Time and the Party Calendar for Joe as Setup in terminal. Other tabs, paired rate checks and writes remain. [Terminal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-12-terminal.txt). |
| SET-13 — Configure payment and shipping gateways | exercised / partial | Full opened Payment and Shipping finds and creation dialogs. Setup was refused Payment’s Find screen in terminal. Config writes and other denied paths remain. [Full](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-13-full.txt), [Setup refusal](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-13-setup-refusal.txt). |
| SET-S — Supporting inspection | exercised / partial | Sampled plain HTML Find Party and Edit Product. Curl uploaded a disposable specification and downloaded identical bytes. The browser Content List showed the saved row. Versions, address helpers and BOSS-enabled supporting context remain. [HTML samples](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/html-samples.txt), [content transfer](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-S-upload-download.txt). |

**SET-UI-001 · P2 · fixed and retested.** At All organizations, New Product defaulted to the unrelated `SPEC_RPW_ORG` in `marble.setup`’s form at 1920 × 1080 light. The form also listed Test Vendor and the Money walk organization. Picked Retail explicitly before submission. The default makes owner selection easy to miss. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-03-browser.txt). Owning layer: Marble’s New Product form and Mantle’s allowed organization list. The selected owner on the submitted record was Retail. **Refinement batch 3 (2cd2bd55):** the owner lists the user's organizations and is chosen when none is active. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: New Product as marble.setup with All organizations lists ZICORP, ZIHR, ZIRET, ZISAL, ZISER and N/A, none chosen.

**SET-UI-002 · P3 · fixed, live retest pending.** `marble.setup` opened Add Direct Role on disposable Party 100053 at 1920 × 1080 light. It defaulted to Bad Actor (Banned). Explicitly selecting Customer and submitting worked. The initial choice makes it easy to apply the wrong role. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-08-browser.txt). Owning layer: Marble direct-role picker. **Refinement batch 3 (2cd2bd55):** both role pickers are chosen, not the first role. Live retest: pending.

**SET-UI-003 · P2 · fixed and retested.** For `marble.setup` with All organizations at 1920 × 1080 light, Change prices sent two visibly priced Retail products to the same no-readable-price result as the unpriced control. Selecting active ZIRET before redoing the preview revealed their prices. The result did not identify the missing organization selection. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-02-browser.txt). Owning layer: Marble’s price preview and Mantle’s price scope. **Refinement batch 2 (decided: refuse; mr-mantle c7d34a0b, mr-marble f626e4aa):** with several organizations and none chosen or active the preview asks for one (ORGANIZATION_REQUIRED), names it in a row's failure, and Change prices offers the choice. Guarded by ProductPricePolicy. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): the Change prices form as marble.setup with All organizations has a required Organization starting empty (qvt); the refusal is ProductPricePolicy's.

**SET-UI-004 · P2 · fixed, live retest pending.** At ZIRET, the review page marked a Retail product ready when its planned change date was exactly the current price’s already scheduled successor date. Apply then reported the source interval violation. A date inside the interval applied on retry. A preview should identify that row before Apply. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-02-browser.txt). Owning layer: Mantle’s price batch preview. **Refinement batch 2 (mr-mantle c7d34a0b):** the preview now makes replace's interval check (PricePolicy successorRefusal) and fails the row on the scheduled price's day. Guarded by ProductPricePolicy. Live retest: pending.

**SET-UI-005 · P3 · fixed and retested.** At 1280 × 800 in dark compact mode with the menu open, `marble.setup` enabled Peek on Find Product. Document width grew to 1300 and a horizontal scrollbar appeared. The list kept ID and Name and exposed +6 omitted columns. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-03-constrained-browser.txt). Owning layer: framework peek layout. **Refinement batch 1 (framework 0662337c0):** the pane gives way down to its 320px when the list's 480px would not fit beside it. Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Find Order with Peek at 1280 × 800 light, menu open: list 480 px, pane 524 px, document 1280 wide, no horizontal scroll (dark compact not repeated).

**SET-UI-006 · P2 · fixed and retested.** `marble.setup` opened Party › Payment Method › Transactions on ZIRET_BA at 1920 × 1080 light. The shared Bank Lines view offered Import statement and opened its upload form, although the plan calls this view read-only for Setup. No import was submitted through this role. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/SET-11-browser.txt). Owning layer: shared Marble Bank Lines action visibility. **Refinement batch 3 (2cd2bd55):** Bank Lines' write actions show only with BANK_RECONCILE in the bank's organization (check#BankAccess). Live retest (Dec 11, fresh instance target/ui-review/marble-refine-obgql7u3, revisions of this batch): passed: Party › Payment Method › Transactions on ZIRET_BA as marble.setup shows no Import statement, Add Transaction or Auto Match; Money's Bank Lines on ZIRET_BA keeps all three.

## 6. Batch record

**2026-12-11 · CST · first batch.** Framework `19c45bbee`, mr-marble `f1aa0173`, mr-mantle `b6ae85af`, mr-boss `2a8ff28e`.
Disposable runtime `target/ui-review/marble-review-uhf1swot`, browser `stock-setup.localhost:8190`, SSH `127.0.0.1:58659`.
Actor `marble.setup`. Measured browser 1920 × 1080 light and terminal 132 × 43 and 80 × 24. SET-01 and SET-03 partially exercised with disposable product 100000. SET-UI-001 opened. [Evidence](../../../../../plans/ui-refinement-evidence/2026-12-11-marble/setup/).

**2026-12-11 · CST · second batch.** Same runtime and revisions. Measured 1920 × 1080 light and terminal sizes as in the first batch. Created disposable party 100053, converted it twice, and matched, compared, marked and undid the Quinn pair. Setup’s new products 100001/100002 and their association unblocked Make’s import. Opened SET-UI-002. Full and Setup paired terminal checks covered access to Payment Gateway.

**2026-12-11 · CST · third batch.** Same runtime and revisions. Batch price preview/apply checked with all organizations and active ZIRET, with one valid and one interval-aware retry. SET-UI-003 and SET-UI-004 opened.

**2026-12-11 · CST · fourth batch.** Same runtime and revisions. Tested identifier validation, sampled the fully populated variant builder, verified the bank form affordance, and checked 1280 × 800 dark Peek. Restored the original light theme and All organizations. Product content transfer used curl and the saved row was checked in browser. SET-UI-005 and SET-UI-006 opened.
