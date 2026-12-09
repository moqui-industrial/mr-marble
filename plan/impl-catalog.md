# MR Upgrade, phase 5, batch `catalog`: catalog and stores

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.1 (Prices), §6.6 tiers A and B, the §6.1 writes of `Catalog/**` and
`ProductStore/**`, §6.14 (the product lifecycle to Mantle) and the §5.4 record pass on Edit Product and Edit Product Store.
Branch `mru/catalog` in mr-marble, mr-mantle and mr-boss.

## What was built

**Prices (6.1, 6.6 A)**: `template/product/ProductPrices.xml` (section `PricesSection`, transitions `storePrice`,
`replacePrice`, `expirePrice`; row actions in `ProductPriceActions.xml`, a second file as a section may not include its own
file). Edit Product shows the prices as its lines; Edit Prices is the same section and is no longer a tab. Sales prices and
supplier prices are two lists read through `PriceServices.find#ProductPrices` (rows the user may not read stay on the server),
current and future as of a date, ended ones on request, each with its state. Each row: **Change** (`replace#ProductPrice`: a
new price from a date, the next midnight by default; the row ends then), **Correct** (`store#ProductPrice`, shown only while no
order line used the row; Mantle refuses a referenced one anyway) and **End** (`expire#ProductPrice`), each with a reason and the
row's `lastUpdatedStamp` as `expectedLastUpdatedStamp`. A row on an agreement says it changes on its agreement; a row with no
seller (every organization's) has no actions, as Mantle leaves it to a system administrator. The entry row under the sales list
(`NewSalesPrice`, `focus-field="price"`, seller defaulting to the product's internal owner) comes back with the cursor on the
price; supplier prices are a keep-open dialog (`b`, F7) with item code and name, lead time, order increment, pack quantity,
preference and drop ship. Standard cost and margin beside each sales price (`CostServices.get#ProductMargin`, nothing without
cost authority). The old direct create, update and delete of `ProductPrice` are gone (no delete: a price ends).

**Bulk price change (6.6 B)**: Find Product's selection has **Change prices** (sales or supplier prices, a percent, an amount or
a fixed price, an optional type and currency, the date, a reason) → `preview#PriceChanges` with a key per list render (a second
submit opens the first review) → `Catalog/Product/PriceChange.xml` lists each row before and after, or why it was left out;
**Apply** (`a`) is `apply#PriceChanges` with the review's token, each row on its own, and the screen then shows each result.

**Find Product (6.6 B)**: a Status column (no status reads Active); filters Lifecycle, Exact identifier (id, pseudo id or a
product or other identification's value) and Supplier item code; a product with no status reads Active, or Discontinued once
its sales discontinuation date has passed, in both the column and the filter, as Mantle's `effectiveStatus` reads it (shown and applied only with `SUPPLIER_PRICE_VIEW`/`_EDIT`)
in `template/product/ProductFind.js`; selected rows **Add to category** and **Add feature** through
`CatalogRecordServices.ensure#CatalogAssignment`, each with its result. New Product is `store#Product` (`createOnly`): a draft
of the active organization (the owner list starts with the organizations, N/A last), opened in Edit Product to activate.

**Lifecycle (6.14)**: `transition#ProductStatus` and `delete#UnusedDraft` moved to `mantle.product.CatalogRecordServices`
(`CatalogRecords.js` `transitionStatus`, `deleteUnusedDraft`, `effectiveStatus`), with BOSS's rules: Draft → Active →
Discontinued → Active or Obsolete, an `expectedStatusId` that moved refused, activation only when `validate#Catalog` (required
fields, identifiers, conversions, kit cycles) finds no error, delete only of an unused draft with no association; the
permission check is Mantle's catalog edit scope (`PRODUCT_CATALOG_EDIT`/`_ADMIN` over the owner), where BOSS read it through
its own `get#CatalogRecord`. BOSS's copies are **removed** (no delegate): `Shared/Product360.xml` calls the Mantle services after
its own access check and its app root's edit gate (`canEdit`, so Purchasing, Warehouse, Manufacturing, Sales and Customer
Service roots still may not change a product's lifecycle), and BOSS's three Products specs call them by their Mantle names (a reader's refusal now reads "Catalog
edit authority is required").

**Edit Product (§5.4)**: header band (kind, id, status, name, type, owner), the lifecycle as a read-only status bar, one action
row: **a** Activate (Draft or Discontinued), **x** Discontinue, **X** Obsolete (confirmed: final), Delete draft (confirmed),
**y** Clone, **z** Audit log, Find Assets. The fields save through `CatalogRecordServices.store#Product` with the page's
`lastUpdatedStamp`; new fields Sell, Buy, Taxable, Returnable, Support Ends; the owner is shown, not edited (Mantle refuses a
change); type and unit change only on an unused draft (Mantle). Mantle's `store#Product` now also keeps
`signatureRequiredEnumId` and `shippingInsuranceReqd`, which Edit Product had and Mantle dropped. Then the prices, then the side
boxes closed with their counts. Identifiers go through `store#ProductIdentifier`, features, unit dimensions, meters and
maintenance through `store#CatalogRow` (a feature's Remove ends it now). Facility locations go through
`FacilityServices.store#ProductFacilityPolicy` (minimum stock, move quantity, Remove with a reason, the row's stamp;
STOCK_POLICY_PLAN or _MANAGE), read-only for a user without either.

**Other catalog writes**: categories of a product and products of a category through `store#CatalogRow` kind `category`
(`ProductTransitions.xml` `storeCategoryMember`, `endCategoryMember`; delete became End). Associations (every type kept, §3): a
substitute or spare part through `store#CatalogRow` kind `association`, a pick assembly's component through kind `kit` (cycle
check), the other types directly.

**Product Store**: Edit Product Store has a header band and actions (**y** Clone, **z** Audit log), and one Save that calls
`StoreAdminServices.store#Store` (the store's fields, the page's stamp, a Reason for policy fields), then, when they changed,
`WarehousePolicyServices.update#StoreReservation` (facility, auto reservation, require inventory; STOCK_POLICY_MANAGE, and
read-only without it) and a
direct update of the label, insurance, profile path, wiki space and remote fields. Shipping options (`store#ShippingOption`),
payment gateways (`store#StorePaymentGateway`), a shipping gateway's removal (`store#StoreShippingGateway`) and search documents
(`store#StoreContentBinding`) go through Mantle; a removal takes its reason in a row dialog. New Store is `store#Store` (an id
is no longer typed). Facilities, emails, settings, store staff (`store#StoreFacility`, `StoreEmail`, `StoreSetting`,
`StoreParty`) and store categories (`StoreMerchandisingServices.store#StoreCategory`) are dated saves, delete became End.
Promotions: `store#Promotion` (create, the list's rows, Edit Promotion with its stamp and a reason), `store#PromotionParameters`,
`store#PromotionProducts`, `store#PromoCodeParty`.

## Left as direct writes (no Mantle service; plain configuration)

Category master data (`ProductCategory`, its rollups, identifications and feature-group links: `FindCategory`, `EditCategory`,
`Category/EditProducts` updateCategory), features and feature groups (`EditFeature`, `EditFeatureGroup`, `FindFeatureGroup`),
legacy `ProductDimension`, the deletes of identifications, unit dimensions, meters and maintenance
rows, associations of types other than substitutes, spare parts and kit components, a store's label/insurance/profile/wiki/remote
fields, and a store party in a role other than StoreStaff (Mantle writes only staff rows). 92 direct writes in Catalog and
ProductStore before, 36 after. A promotion is ended by its Thru Date (`store#Promotion`), never deleted. The category tree's guarded move and unused check (§6.14's second row) are tier C.

## Grants and open points

- Setup holds the catalog grants this batch needs (PRODUCT_CATALOG_*, PRICE_*, SUPPLIER_PRICE_*, PRODUCT_COST_*).
- `COMMERCE_MERCHANDISE` (`store#StoreCategory`) is granted to `MarbleErpSell` and `MarbleErpFull`
  (`data/ZmeMarbleErpSetupGroupsData.xml`, permission and bundle rows; seed-initial, so a database made before needs the file
  loaded by hand). `STOCK_POLICY_MANAGE` stays Stock's and Full's: Edit Product Store shows the reservation settings
  read-only to a Sell user.
- **Decision for the user: rentals.** Mantle's row writer keeps meters and maintenance for equipment products only
  (`AstTpEquipment`). Edit Product shows a rental's (`AstTpRental`) existing meters and maintenance read-only, with no Add.
  If rentals should be maintainable, widen Mantle's check in `CatalogRecords.js` (the meter and maintenance kinds) rather
  than the screen.
- Focus on the entry row scrolls Edit Product to the prices on load (the receiving entry row does the same).
- Shared promotion product removal no longer confirms (it can be added again); a shipping option, gateway or store row End
  takes no confirmation, the reason being its own.

## Tests

- mr-mantle `test/product/ProductLifecycleMoves.spec.js` (new): an editor activates a draft only after the checks pass (named
  failure, skipped move, stale status refused), discontinues it, another organization's is unavailable, a reader is refused; a
  linked draft, a draft an order line names and a moved product are refused deletion, an unused draft is deleted with its unit dimension; `store#Product`
  keeps the signature and insurance fields and refuses an unknown signature value. 3 features.
- mr-marble `test/CatalogPrices.spec.js` (new, regression, a MarbleErpSetup user, authz on): a stale correction refused and a
  price changed from a date with its reason; Change prices reviewed (a product without a price left out, nothing changed) and
  applied; Edit Product rendered once in qvt (band, status bar, Activate and its key, Delete draft, entry row, supplier dialog)
  and a draft activated; a product with no status past its discontinuation date is Discontinued in Find Product's filter and
  column. 4 features. `PromoCodeWrites` gains Edit Promotion's parameter post (`parameterName_N`, `parameterValue_N`) through
  `store#PromotionParameters`.
- mr-boss ProductsChecks, ProductsAccess, ProductsCatalog, ProductsSharedContext: pass with the Mantle names.
- Checked by hand: Edit Product, Find Product, Edit Product Store, Edit Promotion, Edit Associations, Edit Categories in the
  terminal at 132 × 43 (Edit Product also 80 × 24); Edit Product in the browser client as a MarbleErpSetup user: a price
  added in the entry row (cursor back on the price), a price changed from a date through the row dialog.
- `moqui lint --screens`: no new flagged site or warning in the changed screens.
