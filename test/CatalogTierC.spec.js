// Catalog and stores, tier C (plan/MR-Upgrade.md §6.6 C, §6.7 C, plan/impl-r3-catalog.md): a MarbleErpSetup user, not in
// ADMIN, sees the category tree (each place of a category, a category under two parents twice) and moves one place with
// the other kept, and deletes an unused category from Edit Category; previews a product's variant combinations and makes
// the chosen one, whose id the builder then shows; generates a product's SKU by its organization's policy and removes it
// and a unit dimension through Mantle, and is refused a legacy dimension of another organization's product. A Sell user
// previews a batch of a promotion's codes and makes it (a second Make answers the first), and reads a store's readiness,
// ship rate simulation and tax preview on its Checkout tab. The rules and their refusals are Mantle's (mr-mantle
// test/product/CategoryTree, ProductVariants, VariantAccess, CatalogRowRemovals); this checks the screens' wiring.
// Artifact authorization is on for the user's requests.
// Run: ./moq test mr-marble --spec CatalogTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_CTC_ORG",
    SETUP = "SPEC_CTC_SETUP",
    SELL = "SPEC_CTC_SELL"
const since = "2000-01-01T00:00:00Z"
const state = {}

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    system(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const one = (entity, conditions) => rows(entity, conditions)[0] || null
// as the setup user (or another) with artifact authorization on
function asSetup(run, user = SETUP) {
    signIn(user.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// a post to a transition under the app: its errors ("" when it succeeds)
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    post.location = String(out.header("Location") ?? "")
    return errors
}
// one render in a mode: its output and errors
function render(path, parameters, mode) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .renderMode(mode)
        .render("apps/marble/" + path, Object.assign({lastStandalone: "true"}, parameters), null)
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return {output: String(out.output || ""), errors}
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        system(() => {
            make("mantle.party.Party", {partyId: ORG, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: ORG, organizationName: "Spec catalog C org"})
            make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
            make("mantle.party.Party", {partyId: SETUP, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: SETUP, firstName: "Spec", lastName: "Setup"})
            make("moqui.security.UserAccount", {
                userId: SETUP,
                username: SETUP.toLowerCase(),
                partyId: SETUP,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSetup", userId: SETUP, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: SETUP,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            // a Sell user of the organization, whose are the stores and promotions
            make("mantle.party.Party", {partyId: SELL, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: SELL, firstName: "Spec", lastName: "Sell"})
            make("moqui.security.UserAccount", {
                userId: SELL,
                username: SELL.toLowerCase(),
                partyId: SELL,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSell", userId: SELL, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: SELL,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            make("mantle.product.store.ProductStore", {
                productStoreId: "SPEC_CTC_STORE",
                storeName: "Spec CTC store",
                organizationPartyId: ORG,
                defaultCurrencyUomId: "USD"
            })
            make("mantle.product.store.ProductStorePromotion", {
                storePromotionId: "SPEC_CTC_PROMO",
                productStoreId: "SPEC_CTC_STORE",
                itemDescription: "Spec CTC promotion",
                serviceRegisterId: "FlatDiscount",
                fromDate: since
            })
            // a tree: TOP over A and B, the child under both with a leaf of its own; an unused category
            for (const id of ["TOP", "A", "B", "CHILD", "LEAF", "UNUSED"])
                make("mantle.product.category.ProductCategory", {
                    productCategoryId: "SPEC_CTC_" + id,
                    categoryName: "Spec CTC " + id,
                    productCategoryTypeEnumId: "PctCatalog",
                    ownerPartyId: ORG
                })
            for (const [child, parent] of [
                ["A", "TOP"],
                ["B", "TOP"],
                ["CHILD", "A"],
                ["CHILD", "B"],
                ["LEAF", "CHILD"]
            ])
                make("mantle.product.category.ProductCategoryRollup", {
                    productCategoryId: "SPEC_CTC_" + child,
                    parentProductCategoryId: "SPEC_CTC_" + parent,
                    fromDate: since
                })
            // a product whose SKUs the organization's policy makes ("SP-" and the id), with a unit dimension
            make("mantle.product.Product", {
                productId: "SPEC_CTC_PART",
                productName: "Spec part",
                productTypeEnumId: "PtAsset",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            make("mantle.product.ProductIdentifierPolicy", {
                productIdentifierPolicyId: "SPEC_CTC_SKU",
                organizationPartyId: ORG,
                productIdTypeEnumId: "PidtSku",
                fromDate: since,
                format: "Code128",
                uniquenessScope: "global",
                generationRule: "internal",
                prefix: "SP-"
            })
            make("mantle.product.ProductUomDimension", {
                productUomDimensionId: "SPEC_CTC_DIM",
                productId: "SPEC_CTC_PART",
                uomDimensionTypeId: "Weight",
                value: 2,
                uomId: "WT_kg"
            })
            // another organization's product
            make("mantle.party.Party", {partyId: "SPEC_CTC_ORG_B", partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.PartyRole", {partyId: "SPEC_CTC_ORG_B", roleTypeId: "OrgInternal"})
            make("mantle.product.Product", {
                productId: "SPEC_CTC_THEIRS",
                productName: "Spec theirs",
                productTypeEnumId: "PtAsset",
                ownerPartyId: "SPEC_CTC_ORG_B"
            })
            // a virtual product with two selectable sizes
            make("mantle.product.Product", {
                productId: "SPEC_CTC_TEE",
                productName: "Spec tee",
                productTypeEnumId: "PtVirtual",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            for (const size of ["S", "L"]) {
                make("mantle.product.feature.ProductFeature", {
                    productFeatureId: "SPEC_CTC_" + size,
                    productFeatureTypeEnumId: "PftSize",
                    description: "Size " + size,
                    abbrev: size,
                    ownerPartyId: ORG
                })
                make("mantle.product.feature.ProductFeatureAppl", {
                    productId: "SPEC_CTC_TEE",
                    productFeatureId: "SPEC_CTC_" + size,
                    applTypeEnumId: "PfatSelectable",
                    fromDate: since
                })
            }
        })
    }
})

feature("the category tree shows each place, a place moves with the other kept, and an unused category is deleted", {
    when() {
        return asSetup(() => {
            const tree = render("Catalog/Category/CategoryTree", {}, "qvt")
            const childPage = render("Catalog/Category/EditCategory", {productCategoryId: "SPEC_CTC_CHILD"}, "qvt")
            const places = ec.resource
                .script("component://mr-marble/template/product/CategoryTree.js")
                .rows({})
                .filter(row => row.productCategoryId.startsWith("SPEC_CTC_"))
            const underA = places.find(
                row => row.productCategoryId === "SPEC_CTC_CHILD" && row.originalParentProductCategoryId === "SPEC_CTC_A"
            )
            // the child's place under A moves to the top category; its place under B stays
            const moved = post("Catalog/Category/CategoryTree/moveToParent", {
                productCategoryId: underA.productCategoryId,
                occurrenceId: underA.occurrenceId,
                originalParentProductCategoryId: underA.originalParentProductCategoryId,
                productCategoryRollupId: underA.productCategoryRollupId,
                newParentProductCategoryId: "SPEC_CTC_TOP"
            })
            const unusedDelete = post("Catalog/Category/EditCategory/deleteCategory", {productCategoryId: "SPEC_CTC_UNUSED"})
            const deletedGoesTo = post.location
            // End of a child in the page's list, with the fields its link has there
            const link = childPage.output.match(/<m-form action="[^"]*endProductCategoryRollup" name="ChildCategoriesForm_[\s\S]*?<\/m-form>/)[0]
            const fields = Object.fromEntries(Array.from(link.matchAll(/name="(\w+)" value="([^"]*)"/g), ([, name, value]) => [name, value]))
            const childEnded = post("Catalog/Category/EditCategory/endProductCategoryRollup", fields)
            const endedGoesTo = post.location
            return {
                tree,
                childPage, underA,
                places,
                moved,
                unusedDelete,
                deletedGoesTo,
                childEnded,
                endedGoesTo,
                edges: rows("mantle.product.category.ProductCategoryRollup", {productCategoryId: "SPEC_CTC_CHILD"}),
                unused: one("mantle.product.category.ProductCategory", {productCategoryId: "SPEC_CTC_UNUSED"})
            }
        })
    },
    then({tree, childPage, underA, places, moved, unusedDelete, deletedGoesTo, childEnded, endedGoesTo, edges, unused}) {
        tree.errors == ""
        !tree.output.includes("Error rendering")
        tree.output.includes("Spec CTC CHILD")
        tree.output.includes("MoveCategoryDialog")
        childPage.errors == ""
        childPage.output.includes("productCategoryRollupId")
        childPage.output.includes(underA.productCategoryRollupId)
        places.filter(row => row.productCategoryId === "SPEC_CTC_CHILD").length == 2
        places.find(row => row.productCategoryId === "SPEC_CTC_TOP").childCount == 2
        moved == ""
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_A" && row.thruDate != null)
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_B" && row.thruDate == null)
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_TOP" && row.thruDate == null)
        unusedDelete == ""
        unused == null
        // to the whole list: with the id of what was deleted it was an empty one
        // the page stays on the category whose child was ended, and does not go to the child
        childEnded == ""
        endedGoesTo.includes("productCategoryId=SPEC_CTC_CHILD")
        deletedGoesTo.includes("/FindCategory") && !deletedGoesTo.includes("SPEC_CTC_UNUSED")
    }
})

feature("the variant builder previews the combinations and makes the chosen one, then shows its id", {
    when() {
        return asSetup(() => {
            const builder = ec.resource.script("component://mr-marble/template/product/VariantBuilder.js")
            const before = system(() => builder.preview({productId: "SPEC_CTC_TEE"}))
            const small = before.rows.find(row => row.comboKey === "SPEC_CTC_S")
            const made = post("Catalog/Product/VariantBuilder/createVariants", {
                keep: JSON.stringify({productId: "SPEC_CTC_TEE"}),
                selectedCombos: small.comboKey,
                previewRevision: before.previewRevision
            })
            const page = render("Catalog/Product/VariantBuilder", {productId: "SPEC_CTC_TEE"}, "qvt")
            return {before, small, made, page, variant: one("mantle.product.Product", {productId: "SPEC_CTC_TEE_S"})}
        })
    },
    then({before, small, made, page, variant}) {
        before.error == null
        before.totalCount == 2
        small.proposedProductId == "SPEC_CTC_TEE_S" && small.existingProductId == null
        made == ""
        variant.statusId == "PrdDraft" && variant.ownerPartyId == ORG
        page.errors == ""
        page.output.includes("Variants of SPEC_CTC_TEE")
        page.output.includes("SPEC_CTC_TEE_S")
        page.output.includes("Make variants")
    }
})

feature("Edit Product generates an identifier by the policy, removes it and a unit dimension, refuses another's product", {
    when() {
        return asSetup(() => {
            const generated = post("Catalog/Product/EditProduct/generateIdentifier", {
                productId: "SPEC_CTC_PART",
                productIdTypeEnumId: "PidtSku"
            })
            const ident = one("mantle.product.ProductIdentification", {
                productId: "SPEC_CTC_PART",
                productIdTypeEnumId: "PidtSku"
            })
            // a type the organization assigns by hand: nothing generated
            const again = post("Catalog/Product/EditProduct/generateIdentifier", {
                productId: "SPEC_CTC_PART",
                productIdTypeEnumId: "PidtUpca"
            })
            const removed = post("Catalog/Product/EditProduct/deleteProductIdentification", {
                productId: "SPEC_CTC_PART",
                productIdTypeEnumId: "PidtSku"
            })
            const dimension = post("Catalog/Product/EditProduct/deleteProductUomDimension", {
                productId: "SPEC_CTC_PART",
                productUomDimensionId: "SPEC_CTC_DIM"
            })
            // a dimension is a ProductUomDimension (the legacy ProductDimension is retired, Data-Model-Review 12 #43), written
            // through the catalog row service, only of a product the user may change
            const depthKey = {productId: "SPEC_CTC_PART", uomDimensionTypeId: "Depth"}
            const ownDepth = post("Catalog/Product/EditProduct/storeProductUomDimension", {
                ...depthKey,
                value: "14.75",
                uomId: "LEN_cm"
            })
            const ownDepthRow = rows("mantle.product.ProductUomDimension", depthKey)[0]
            const depthUpdated = post("Catalog/Product/EditProduct/storeProductUomDimension", {
                ...depthKey,
                productUomDimensionId: ownDepthRow?.productUomDimensionId,
                value: "15.5",
                uomId: "LEN_cm"
            })
            const depthUpdatedRows = rows("mantle.product.ProductUomDimension", depthKey)
            const otherDimension = post("Catalog/Product/EditProduct/storeProductUomDimension", {
                productId: "SPEC_CTC_THEIRS",
                uomDimensionTypeId: "ShippingWeight",
                value: "1",
                uomId: "WT_lb"
            })
            return {
                ownDepth,
                ownDepthRow,
                depthUpdated,
                depthUpdatedRows,
                otherDimension,
                otherDimensionRows: rows("mantle.product.ProductUomDimension", {productId: "SPEC_CTC_THEIRS"}).length,
                generated,
                ident,
                again,
                removed,
                dimension,
                after: one("mantle.product.ProductIdentification", {productId: "SPEC_CTC_PART", productIdTypeEnumId: "PidtSku"}),
                dimensionAfter: one("mantle.product.ProductUomDimension", {productUomDimensionId: "SPEC_CTC_DIM"})
            }
        })
    },
    then({
        generated,
        ident,
        again,
        removed,
        dimension,
        ownDepth,
        ownDepthRow,
        depthUpdated,
        depthUpdatedRows,
        otherDimension,
        otherDimensionRows,
        after,
        dimensionAfter
    }) {
        generated == ""
        ident.idValue == "SP-SPEC_CTC_PART"
        again.includes("No identifier generated") && again.includes("manual")
        removed == "" && dimension == ""
        after == null && dimensionAfter == null
        ownDepth == "" && String(ownDepthRow?.value) == "14.75" && ownDepthRow?.uomId == "LEN_cm"
        depthUpdated == "" && depthUpdatedRows.length == 1 && String(depthUpdatedRows[0].value) == "15.5"
        otherDimension.includes("Product not found") && otherDimensionRows == 0
    }
})

feature("a promotion's codes are previewed and made once; a store's Checkout reads its readiness, a simulation and its tax", {
    when() {
        return asSetup(() => {
            const batch = ec.resource.script("component://mr-marble/template/product/PromoCodeBatch.js")
            const form = {productStoreId: "SPEC_CTC_STORE", storePromotionId: "SPEC_CTC_PROMO", count: "3", prefix: "SPCTC"}
            const previewed = system(() => batch.preview(form))
            const codesBefore = rows("mantle.product.store.ProductStorePromoCode", {storePromotionId: "SPEC_CTC_PROMO"}).length
            const make = () =>
                post(
                    "ProductStore/Promotion/PromoCode/GenerateCodes/makeCodes",
                    Object.assign({operationKey: previewed.operationKey}, form)
                )
            const made = make()
            const again = make()
            const checkout = render(
                "ProductStore/StoreCheckout",
                {productStoreId: "SPEC_CTC_STORE", simAmount: "20", simCountryGeoId: "USA", taxGeoId: "USA", taxAmount: "100"},
                "qvt"
            )
            return {
                previewed,
                codesBefore,
                made,
                again,
                codes: rows("mantle.product.store.ProductStorePromoCode", {storePromotionId: "SPEC_CTC_PROMO"}),
                checkout
            }
        }, SELL)
    },
    then({previewed, codesBefore, made, again, codes, checkout}) {
        previewed.previewed == true && previewed.makeCount == 3 && previewed.codes.length == 3
        codesBefore == 0
        made == "" && again == ""
        codes.length == 3 && codes.every(row => row.promoCode.startsWith("SPCTC"))
        checkout.errors == ""
        !checkout.output.includes("Error rendering")
        checkout.output.includes("ReadinessBox") && checkout.output.includes("to fix before it sells")
        checkout.output.includes("SimulatorBox") && checkout.output.includes("TaxPreviewBox")
    }
})

feature("store party edits use the selected period and cannot reach a staff role by changing the posted role", {
    when() {
        const productStoreId = "SPEC_CTC_STORE", partyId = SETUP
        const entity = "mantle.product.store.ProductStoreParty"
        const scope = {productStoreId, partyId, roleTypeId: "CustomerBillTo"}
        const path = "ProductStore/FindProductStoreParty/"
        const {productStorePartyId} = make(entity, {...scope, fromDate: since})
        const staff = make(entity, {productStoreId, partyId: SELL, roleTypeId: "StoreStaff", fromDate: since})
        return asSetup(() => {
            const staffScope = {productStoreId, partyId: SELL, roleTypeId: "StoreStaff"}
            const missing = post(path + "endProductStoreParty", staffScope)
            const blank = post(path + "endProductStoreParty", {...staffScope, productStorePartyId: ""})
            const saved = post(path + "updateProductStoreParty", {...scope, productStorePartyId, sequenceNum: "3"})
            const refused = post(path + "endProductStoreParty", {...scope, partyId: SELL, productStorePartyId: staff.productStorePartyId})
            const ended = post(path + "endProductStoreParty", {...scope, productStorePartyId})
            return {missing, blank, saved, refused, ended, party: one(entity, {productStorePartyId}),
                staffRow: one(entity, {productStorePartyId: staff.productStorePartyId})}
        }, SELL)
    },
    then(r) {
        r.missing != "" && r.blank != ""
        r.saved == "" && r.ended == ""
        r.party.sequenceNum == 3 && r.party.thruDate != null
        r.refused.includes("RECORD_UNAVAILABLE")
        r.staffRow.thruDate == null
    }
})

feature("a store setting is changed and ended with the version its row posts", {
    when() {
        const productStoreId = "SPEC_CTC_STORE", entity = "mantle.product.store.ProductStoreSetting"
        const path = "ProductStore/FindProductStoreSettings"
        make(entity, {productStoreId, settingTypeEnumId: "PsstShipLabelName", settingValue: "Spec name", fromDate: since})
        return asSetup(() => {
            const page = render(path, {productStoreId}, "qvt")
            const link = page.output.match(/<m-form action="[^"]*endStoreSetting"[\s\S]*?<\/m-form>/)[0]
            const fields = Object.fromEntries(Array.from(link.matchAll(/name="(\w+)" value="([^"]*)"/g), ([, name, value]) => [name, value]))
            const ended = post(path + "/endStoreSetting", fields)
            return {page, fields, ended, row: one(entity, {productStoreId, settingTypeEnumId: "PsstShipLabelName"})}
        }, SELL)
    },
    then({page, fields, ended, row}) {
        page.errors == "" && !page.output.includes("Error rendering")
        // the row's own form posts the same version as its link
        page.output.includes("expectedRevision':'" + fields.expectedRevision + "'") && Number(fields.expectedRevision) > 0
        ended == "" && row.thruDate != null
    }
})

feature("the store category form corrects the selected role and refuses a replacement category", {
    when() {
        const key = {productStoreId: "SPEC_CTC_STORE", productCategoryId: "SPEC_CTC_A", storeCategoryTypeEnumId: "PsctBrowseRoot"}
        const entity = "mantle.product.store.ProductStoreCategory"
        const {productStoreCategoryId} = make(entity, {...key, fromDate: since})
        const path = "ProductStore/FindProductStoreCategory/"
        return asSetup(() => {
            const saved = post(path + "updateStoreCategory", {...key, productStoreCategoryId, sequenceNum: "5"})
            const refused = post(path + "endStoreCategory", {...key, productStoreCategoryId, productCategoryId: "SPEC_CTC_CHILD"})
            const row = one(entity, {productStoreCategoryId})
            const ended = post(path + "endStoreCategory", {...key, productStoreCategoryId})
            return {saved, refused, ended, row, updated: one(entity, {productStoreCategoryId})}
        }, SELL)
    },
    then(r) {
        r.saved == "" && r.ended == ""
        r.refused.includes("RECORD_UNAVAILABLE")
        r.row.sequenceNum == 5 && r.row.thruDate == null
        r.updated.thruDate != null
    }
})
