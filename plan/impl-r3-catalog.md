# MR Upgrade round 3, batch `r3catalog`: catalog and stores, tier C

Dec 10, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.6 C, §6.7 C, §6.14's second row and §11 Left's Catalog, on branch
`mru/r3catalog` of mr-marble, mr-mantle and mr-boss. Every write goes through a rule-bearing Mantle service; nothing of
`ironstone.*` is called (D1).

## What was built

**Category tree with a guarded move (§6.6 C, §6.14 row 2).** The tree's rules moved from BOSS's
`ironstone.products.CategoryServices` to Mantle's `mantle.product.CatalogRecordServices` (`CategoryTree.js`), as the product
lifecycle did in round 1 ([impl-catalog](impl-catalog.md)):

- `store#CategoryParent` (a dated edge: no category its own ancestor while two edges overlap, `CATEGORY_CYCLE`; no two
  overlapping edges of a pair, `EDGE_OVERLAP`; an end after its start), `move#CategoryParent` (one placement, named by its tree
  path, moved to another parent or among its siblings, the category's other parents kept; a path or edge that changed since
  the tree was read refused, `OCCURRENCE_CHANGED`, `EDGE_CHANGED`), `expire#CategoryParent` (an effective edge ends now; only a
  future one is removed, `EDGE_EFFECTIVE`) and `delete#UnusedCategory` (nothing names it, ended rows included; Mantle's list is
  wider than BOSS's: price rules, order lines, GL accounts, tax, putaway, counts, policies, inspections, interests, forecasts and
  needs too; `CATEGORY_USED`). Catalog edit authority over every category an edge touches (a shared one with
  `PRODUCT_CATALOG_ADMIN`); another organization's category answers as missing. A tree path is BOSS's occurrence format (a
  URI-encoded JSON list of `[productCategoryId, the edge's fromDate in millis]`), so both apps' trees move through it.
- `store#CatalogMaster`'s `categoryRollup` kind now goes through the same checks, so the rule is in one place: an effective
  rollup is no longer deleted (it ends).
- BOSS: its four services are removed (no delegate); Categories' tree, Category Detail's Parents and Delete, and
  `store#Category`'s first parent call the Mantle services; `ProductsTaxonomy` calls them by their Mantle names.
- Marble: **Catalog › Categories › Tree** (`Category/CategoryTree.xml`, from Find Category's Tree and Edit Category's `T`):
  each place of a category under its current parents, a category under two parents twice (`template/product/CategoryTree.js`,
  Marble's own read over the user's catalog scope), the current products of each, a drag in the browser (confirmed) or a
  row's Move form (to another parent or the top, from a date). **Edit Category** gets a header band, Add Parent, a parent's
  Move and End, a child's End (Remove before it starts) and Delete for a category nothing uses (confirmed; offered only when
  Mantle's use check finds nothing).

**Variant builder (§6.6 C).** Associated's Generate variants (`G`) opens `Product/VariantBuilder.xml`: Mantle's
`preview#VariantProducts` a page of 50 at a time, each combination with the id it would get, the variant that has it, or why
not; the variant type, the feature groups and, where the organization's policy allows it, category copying above it; the
selected rows made by `create#VariantProducts` at the preview's revision (a change since refused: preview again), each in its
own transaction, each one's result a message, and the page then shows their ids. It replaces the Create All Variants dialog.
Mantle's two services had no check of their own (BOSS's wrapper checked); a person's call now gets BOSS's checks in Mantle
(`Variants.js guard`): catalog read over the base product's owner to preview and edit to create, the owner's variant policy
(copy allowlist `COPY_FIELD_DENIED`, category copying `CATEGORY_COPY_DENIED`, batch limit, now also for an all-combinations
call), only features and categories the user reads, a preview's existing variants only those the user reads, and no feature
extras without `PRICE_VIEW`/`PRICE_EDIT`. BOSS's builder passes the same checks.

**Identifier validate and generate (§6.6 C).** Edit Product's Identification box gets **Check** (`validate#ProductIdentifier`
on a typed value: its format, the organization's identifier policy, whether another product has it; a message, nothing
written) and **Generate** (the same with `generate`: the value the policy makes, then assigned through
`store#ProductIdentifier`; a type the policy assigns by hand answers why not). `template/product/ProductIdentifiers.js`.

**Promotions (§6.7 C).** Edit Promotion and Edit Promo Code get a **Redemptions** box (`find#PromotionUses`: the orders placed
or later that used it, with uses, discount and status; `template/product/PromotionUses.xml`). Find Promo Code's **Generate
codes** (`G`) opens `PromoCode/GenerateCodes.xml`: how many, a prefix, a random or numbered part, dates, limits, customers only;
Preview is `generate#PromoCodes` with `preview` (sample codes, collisions, codes already with the prefix), **Make** (`A`) the same
with the render's operation key, so a second click answers the first result; a taken code is named.

**Store admin (§6.7 C).** A store's new **Checkout** tab (`ProductStore/StoreCheckout.xml`, `template/product/StoreCheckout.js`):
the readiness findings (`check#StoreReadiness`, each Ready, To fix or Warning with where it is fixed, the band's count of what
blocks), the local ship rates (`get#CheckoutSettings`; Add Rate and a rate's End with its reason through
`store#StoreShippingRate`), the simulator (`simulate#StoreShipping` on a sample cart and address), the tax preview
(`preview#StoreTax` on a sample sale) and the history of the store's fields and bindings (`get#Store` history). The previews
write nothing; a refusal is shown, never read as nothing found.

**§11 Left, Catalog.**

- Removing a product's identification, other identification, unit dimension, meter or maintenance default now goes through
  `store#CatalogRow` `operation: delete` (Mantle, new): the product's catalog edit authority, the row on that product, the
  reason in the audit log; a meter or maintenance default only of equipment and only while nothing uses it (`ROW_USED`: a
  maintenance default's interval, asset meters and maintenance, schedules, measurements).
- Associations: `store#CatalogRow`'s association kind (Mantle) now also keeps the merchandising relations (accessory, add-on,
  also bought, cross-, up- and down-sell, incompatible, requires, refurbished, repair service, revision); Associated writes them
  through it.
- Store fields: `store#Store` (Mantle) keeps the label markups, any-carrier flag, insurance threshold, profile path, wiki space
  and message remote, each value checked; Edit Product Store's direct update is gone.
- Direct writes in Catalog and ProductStore: 36 after round 1 ([impl-catalog](impl-catalog.md)), 13 at this batch's start, 7
  now (below).

## Left as direct writes, and why

Each is written after Mantle's own check of its record (`template/product/CatalogAuthority.js`): a list's filters narrow
what a screen finds, not what a transition writes, so before the review a Setup user could post another organization's
product or store id and write its row. A legacy dimension and a structural association need catalog edit authority over
the product (the other product readable), a store party store editing access in the store's organization; another
organization's record answers as missing.

- **Legacy `ProductDimension`** (Edit Product's Dimensions box, create, update, delete): Mantle's dimensions are
  `ProductUomDimension`, which go through Mantle; the legacy entity has no rule to carry and is kept for old data.
- **The structural association types** (variant, manufacturing and engineering BOM of a non-kit, component, packaging,
  alternative packaging, configuration instance, manufactured as, used to produce, auto reorder, unique item): each has an
  editor of its own in Mantle (the variant builder, the BOM services behind Manufacturing's screens, packaging), whose rules a
  generic association write would bypass or duplicate; Associated keeps every type (§3) and still writes these directly.
  Moving them means sending each to its editor, a decision for the user.
- **A store party in a role other than store staff** (Store › Parties): Mantle's `store#StoreParty` writes only staff rows (a
  staff row limits a person to their stores) and never a customer's; no Mantle rule covers a store's other roles yet.

## Decided on the way

- **Mantle's stricter tree authority.** BOSS read a new parent with catalog read; Mantle's rollups already needed catalog edit
  over both categories (a shared parent's tree with `PRODUCT_CATALOG_ADMIN`, round 2), and the moved services keep Mantle's.
  BOSS's specs pass with it (its categories are its organization's).
- **The variant checks in Mantle's own services** rather than new ones: Marble calls `preview#`/`create#VariantProducts` as
  the plan names them, and only a person's call is checked (`EntityLib.personCall`), so Mantle's and the system's callers are
  unchanged and BOSS's wrapper (durable batches, options) stays BOSS's. The virtual-product requirement stays BOSS's (a UI
  rule of its builder): Marble's builder works on any product with selectable features, as its dialog did.
- **The tree's terminal moves are forms.** The terminal's tree draws no row actions and no moves (mr-moqui, below); the
  tree's list view (`v`) shows each place with its parent (Under) and its Move.
- **Keys** ([Codes and keys](../docs/Codes-and-Keys.md)): `G` Generate variants (Associated) and Generate codes (Find Promo Code), one
  meaning, generate; `T` Tree (Edit Category); `A` Make (a previewed code batch, an applied review).

## Left

- Variant builder: BOSS's durable batch (an operation a worker resumes) for more than the policy's batch limit; Marble makes
  at most a page's selection at once.
- Store checkout: the shipping options and payment gateways stay on Edit Product Store; the checkout policy (guest or
  account, destinations, stock disclosure, terms) and the tax settings (display, origin) are not edited here
  (`store#CheckoutPolicy`, `store#StoreTax`).
- Promotions: a code's usage on Find Promo Code (a column per code) is not shown; each code's own Redemptions box has it.
- Not checked in the browser; the terminal was (below).
- **Framework (mr-moqui):** the terminal's `view-tree` draws a row's field cells but not its row actions (a dialog button in a
  row), so the tree's Move is reached in the list view.

## After review

1. **A variant copies the base's standard features again.** The person's guard limited `allowedFeatureIds` to the
   selectable features, and `schema` keeps only standard rows in it, so a person's creation (Marble's builder, REST) dropped
   the base's standard features (a brand) that `copyStandardFeatures` copies. The guard now allows the base's effective
   standard features the user reads too (VariantAccess: the variant carries the base's brand). A person's default copy list
   is the organization's policy (`defaultCopyFields`, 9 fields) rather than the 14 safe fields, as BOSS's builder had it:
   intended, the policy is the organization's choice.
2. **A store's profile path takes an http(s) address** (the email layout links one as it is), and `store#Store` checks only
   the fields that change, so a store holding a value an earlier check would refuse still saves its other fields (Edit
   Product Store posts every field). StoreAdmin: a `javascript:` path refused, an https one saved, a store with a bad
   threshold saving another field.
3. **The direct writes left check their record** (above), with CatalogTierC's refusal of another organization's product's
   legacy dimension.
4. **`find#VariantProduct` with `createIfMissing`** (REST GET `products/{id}/variants`) now takes the person's guard and
   passes its copy fields and the features and categories the user reads to `create#VariantProduct` (VariantAccess: a viewer
   refused). No BOSS caller.
5. **A drop at the tree's top level** no longer sends a sibling (`moveCategory`), so Mantle moves it there instead of
   refusing `ROOT_ORDER`.
6. Nits: Edit Category's child End and Remove need edit authority as the parents' do; GenerateCodes reads its promotion
   through Mantle's `get#Promotion` (the user's stores; a refusal shown) and has no unused field; the dead rollup link
   entry and `otherWrite` are gone from `CatalogRecords.js`; `store#CatalogMaster` and `store#CatalogRow` describe the
   rollup's authority and `operation: delete`; the builder refuses a Make without the preview's revision (Mantle skips the
   stale check when none is given); Associated's key is **Generate variants** (`G` means generate in Catalog and stores);
   BOSS's plan files name the moved services by their Mantle names. CatalogTierC no longer posts what Mantle's specs refuse
   (the cycle, the used category, the stale revision).

## Tests

- mr-mantle `test/product/CategoryTree.spec.js` (new): a placement moved with the other parent kept, a stale path refused, a
  cycle by a move and by an edge, an edge ended and a future one removed (an effective one refused), a used category refused
  and an unused one deleted, a viewer and another organization's editor refused. `CatalogMasters` now checks a rollup's cycle
  and that an effective rollup is not deleted. `VariantAccess.spec.js` (new): a viewer previews (no extras) and is refused
  creation, another organization is refused, a copy field outside the policy refused, an editor makes the chosen variant.
  `CatalogRowRemovals.spec.js` (new): an identification, a dimension, a maintenance default and its meter removed (the meter
  refused while used), another product's row and another organization refused, a cross-sell stored and a variant link left to
  its editor, the audit log's reason. `StoreAdmin` (a feature added): the new store fields saved and checked, a reader refused.
- mr-marble `test/CatalogTierC.spec.js` (new, regression; a non-ADMIN MarbleErpSetup and a MarbleErpSell user, authorization
  on), 4 features, 0.38 s of feature time: the tree (one qvt render: each place, Move's dialog), a place moved with its other
  parent kept, an unused category deleted; the variant builder (one qvt render) and the chosen variant made; Edit Product's
  Generate by the policy (a hand-assigned type refused), the identification and dimension removed, another organization's
  product's legacy dimension refused; a code batch previewed, made and made again (one batch), and the Checkout tab (one qvt
  render) with readiness, a simulation and a tax preview.
- Mantle and BOSS specs of the changed services: CategoryTree, CatalogMasters, VariantAccess, ProductVariants,
  ProductCatalogServices, CatalogRowRemovals, StoreAdmin, StoreCheckout, StoreShippingRates, ProductLabels, ProductPackaging,
  ProductCatalogImport, ProductLifecycleMoves, ProductCatalogChecks, MaintenanceResources; mr-boss ProductsAccess,
  ProductsCatalog, ProductsTaxonomy, ProductsVariants, ProductsDocuments, ProductsFinish, MaintenanceProcedures,
  CommerceSitePages: 162 of 162.
- The whole mr-marble regression suite (`./moq test mr-marble`, with this batch's mr-boss worktree): 177 of 177, 21.4 s of the
  22 s budget; after the review 177 of 177, 23.1 s (the same specs, other batches' suites running beside it; CatalogTierC
  0.38 s).
- After the review: VariantAccess, ProductVariants, StoreAdmin, CategoryTree, CatalogMasters, CatalogRowRemovals,
  ProductCatalogServices, StoreCheckout, ProductLifecycleMoves and mr-boss ProductsVariants, ProductsTaxonomy,
  ProductsCatalog, ProductsAccess: 79 of 79.
- `moqui lint --screens` against the branch's base, compared without line numbers: no new flagged site, XSD or shortcut
  warning (keys that never act: 0); nothing of Marble's in the TUI worklist.
- `moqui tui --snapshot` at 132 × 43 and 80 × 24: Category Tree (tree and list views) and Edit Category as `marble.setup`;
  Variants of the demo's virtual product as `marble.setup`; a store's Checkout, Generate Codes with a preview and Edit
  Promotion's Redemptions as `marble.sell`.
