// Prices and the product lifecycle on Marble's catalog screens (plan/MR-Upgrade.md §6.1 Prices, §6.6 A and B;
// template/product/ProductPrices.xml, Catalog/Product/EditProduct, FindProduct and PriceChange): a MarbleErpSetup user, not in
// ADMIN, changes a price from a date (the row ends there, its successor starts, with the reason), is refused a correction
// posted with a stale revision, changes two products' prices by a percent through a review that changes nothing until Apply,
// then each row on its own, and activates a draft from Edit Product, rendered once in qvt with its header band, lifecycle,
// actions and price lines; Find Product reads a product with no status past its sales discontinuation date as Discontinued.
// The Audit log shows the prices' changes with their reasons, a supplier price's only to its readers, and a price's dialogs
// start with no reason. The rules are Mantle's (mr-mantle test/product/ProductPricePolicy, ProductPriceLists,
// ProductLifecycleMoves); this checks the screens' wiring. Artifact authorization is on for the user's requests.
// Run: ./moq test mr-marble --spec CatalogPrices
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_CP_ORG",
    SETUP = "SPEC_CP_SETUP",
    P1 = "SPEC_CP_P1",
    P2 = "SPEC_CP_P2",
    DRAFT = "SPEC_CP_DRAFT",
    OLD = "SPEC_CP_OLD",
    SELLER = "SPEC_CP_SELLER"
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
// as the setup user with artifact authorization on
function asSetup(run) {
    signIn(SETUP.toLowerCase())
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
    return errors
}
const stampOf = productPriceId => String(Number(one("mantle.product.ProductPrice", {productPriceId}).lastUpdatedStamp))
const tomorrow = () => Number(ec.user.nowTimestamp) + 86400000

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
            make("mantle.party.Organization", {partyId: ORG, organizationName: "Spec catalog org"})
            make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
            for (const [productId, statusId] of [
                [P1, "PrdActive"],
                [P2, "PrdActive"],
                [DRAFT, "PrdDraft"]
            ])
                make("mantle.product.Product", {
                    productId,
                    productName: "Catalog spec " + productId,
                    productTypeEnumId: "PtAsset",
                    amountUomId: "OTH_ea",
                    ownerPartyId: ORG,
                    // the draft is stock, so its page lists its locations
                    assetTypeEnumId: productId == DRAFT ? "AstTpInventory" : null,
                    statusId
                })
            for (const [productId, price] of [
                [P1, 10],
                [P2, 20]
            ])
                state[productId] = make("mantle.product.ProductPrice", {
                    productId,
                    vendorPartyId: ORG,
                    priceTypeEnumId: "PptList",
                    pricePurposeEnumId: "PppPurchase",
                    priceUomId: "USD",
                    minQuantity: 1,
                    price,
                    fromDate: since
                }).productPriceId
            // no status and a past sales discontinuation date: Discontinued, as Mantle reads it
            make("mantle.product.Product", {
                productId: OLD,
                productName: "Catalog spec discontinued",
                productTypeEnumId: "PtAsset",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG,
                salesDiscontinuationDate: since
            })
            make("mantle.party.Party", {partyId: "SPEC_CP_SUPP", partyTypeEnumId: "PtyOrganization", ownerPartyId: ORG})
            // the setup user, and one who reads sales prices and no supplier price
            for (const userId of [SETUP, SELLER]) {
                make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
                make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
                make("moqui.security.UserAccount", {
                    userId,
                    username: userId.toLowerCase(),
                    partyId: userId,
                    currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                    passwordHashType: "SHA"
                })
                make("mantle.party.PartyRelationship", {
                    fromPartyId: userId,
                    toPartyId: ORG,
                    relationshipTypeEnumId: "PrtAgent",
                    toRoleTypeId: "OrgInternal",
                    fromDate: since
                })
            }
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSetup", userId: SETUP, fromDate: since})
            make("moqui.security.UserGroup", {userGroupId: "SPEC_CP_PRICES", description: "Spec sales prices"})
            make("moqui.security.UserGroupPermission", {
                userGroupId: "SPEC_CP_PRICES",
                userPermissionId: "PRICE_VIEW",
                fromDate: since
            })
            make("moqui.security.UserGroupMember", {userGroupId: "SPEC_CP_PRICES", userId: SELLER, fromDate: since})
        })
    }
})

feature("a price changes from a date with its reason, and a correction posted with a stale revision is refused", {
    when() {
        return asSetup(() => {
            const productPriceId = state[P1],
                at = tomorrow()
            const stale = post("Catalog/Product/EditProduct/storePrice", {
                productId: P1,
                productPriceId,
                price: "11",
                changeReason: "Typo",
                expectedLastUpdatedStamp: String(Number(stampOf(productPriceId)) - 1000)
            })
            const afterStale = String(one("mantle.product.ProductPrice", {productPriceId}).price)
            const changed = post("Catalog/Product/EditProduct/replacePrice", {
                productId: P1,
                productPriceId,
                price: "12",
                effectiveDate: String(at),
                changeReason: "Supplier increase",
                expectedLastUpdatedStamp: stampOf(productPriceId)
            })
            const old = one("mantle.product.ProductPrice", {productPriceId})
            const successor = rows("mantle.product.ProductPrice", {productId: P1}).find(
                row => row.productPriceId !== productPriceId
            )
            // the product's Audit log: its prices' changes with their reasons, a supplier price's only with its view permission
            system(() => {
                make("mantle.product.ProductPrice", {
                    productId: P1,
                    vendorPartyId: "SPEC_CP_SUPP",
                    customerPartyId: ORG,
                    priceTypeEnumId: "PptList",
                    pricePurposeEnumId: "PppPurchase",
                    priceUomId: "USD",
                    minQuantity: 1,
                    price: 7,
                    fromDate: since
                })
            })
            const audit = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("html")
                .render("apps/marble/Catalog/Product/EditProduct/AuditLog", {productId: P1, lastStandalone: "true"}, null)
            const auditErrors = Array.from(audit.errorMessages || []).join(" | ")
            const auditRecords = () =>
                system(() => ec.resource.script("component://mr-marble/template/product/ProductAudit.js").rows(P1)).map(
                    row => row.recordText
                )
            const withSupplier = auditRecords()
            // the new price is one row, its amount, dated in the user's zone
            const successorLogs = system(() =>
                ec.resource.script("component://mr-marble/template/product/ProductAudit.js").rows(P1)
            ).filter(row => row.pkPrimaryValue === successor.productPriceId)
            make("mantle.product.Product", {
                productId: "SPEC_CP_OTHER",
                productTypeEnumId: "PtAsset",
                ownerPartyId: "ORG_ZIZI_RETAIL"
            })
            const otherAudit = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("html")
                .render(
                    "apps/marble/Catalog/Product/EditProduct/AuditLog",
                    {productId: "SPEC_CP_OTHER", lastStandalone: "true"},
                    null
                )
            const otherAuditErrors = Array.from(otherAudit.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            signIn(SELLER.toLowerCase())
            const withoutSupplier = auditRecords()
            signIn(SETUP.toLowerCase())
            return {
                stale,
                afterStale,
                changed,
                old,
                successor,
                at,
                auditErrors,
                otherAuditErrors,
                auditOutput: String(audit.output || ""),
                withSupplier,
                withoutSupplier,
                successorLogs
            }
        })
    },
    then({
        stale,
        afterStale,
        changed,
        old,
        successor,
        at,
        auditErrors,
        otherAuditErrors,
        auditOutput,
        withSupplier,
        withoutSupplier,
        successorLogs
    }) {
        stale.includes("Price changed; reload")
        afterStale == "10"
        changed == ""
        Number(old.thruDate) == at
        String(old.price) == "10"
        Number(successor.fromDate) == at
        String(successor.price) == "12"
        successor.changeReason == "Supplier increase"
        auditErrors == "" && auditOutput.includes("Supplier increase")
        otherAuditErrors.includes("Product not found")
        successorLogs.map(row => [row.changedFieldName, row.newText]) == [["price", "12"]]
        successorLogs[0].changedText.match(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/) != null
        withSupplier.some(text => text.startsWith("Supplier price"))
        withoutSupplier.some(text => text.startsWith("Price")) && !withoutSupplier.some(text => text.startsWith("Supplier price"))
    }
})

feature("a bulk price change is reviewed with nothing changed, then applied to each row", {
    when() {
        return asSetup(() => {
            const operationKey = "spec-cp-pc-1"
            const previewed = post("Catalog/Product/FindProduct/previewPriceChanges", {
                selectedProductIds: P2 + "," + DRAFT,
                direction: "sales",
                changeKind: "percent",
                changeValue: "10",
                effectiveDate: String(tomorrow()),
                changeReason: "Annual increase",
                operationKey
            })
            // the review's handle is the key of the receipt it extends (M6, #45), made of the form's key
            const handle = one("moqui.service.OperationReceipt", {receiptKind: "catalog", callerKey: operationKey}).operationKey
            const reviewed = one("mantle.product.ProductCatalogOperation", {operationKey: handle})
            const beforeApply = rows("mantle.product.ProductPrice", {productId: P2}).length
            const applied = post("Catalog/Product/PriceChange/applyPriceChanges", {
                operationKey: handle,
                previewToken: JSON.parse(reviewed.requestJson).previewToken
            })
            const items = rows("mantle.product.ProductCatalogOperationItem", {operationKey: handle})
            const successor = rows("mantle.product.ProductPrice", {productId: P2}).find(row => row.productPriceId !== state[P2])
            return {previewed, reviewed, beforeApply, applied, items, successor}
        })
    },
    then({previewed, reviewed, beforeApply, applied, items, successor}) {
        previewed == ""
        reviewed.operationType == "price-change"
        // the draft has no price: named as left out in the review, not an error
        JSON.parse(reviewed.requestJson).previewFailures.length == 1
        beforeApply == 1
        applied == ""
        items.length == 1
        items[0].result == "created"
        String(successor.price) == "22.00" || String(successor.price) == "22"
    }
})

feature("Edit Product shows the header band, lifecycle, actions and price lines, and activates a draft", {
    when() {
        // a price whose last change kept a reason, for the row's dialogs
        make("mantle.product.ProductPrice", {
            productId: DRAFT,
            vendorPartyId: ORG,
            priceTypeEnumId: "PptList",
            pricePurposeEnumId: "PppPurchase",
            priceUomId: "USD",
            minQuantity: 1,
            price: 30,
            fromDate: since,
            changeReason: "Spec stored reason"
        })
        const facilityId = "SPEC_CP_WH", locationSeqId = "PICK1"
        make("mantle.facility.Facility", {facilityId, facilityTypeEnumId: "FcTpWarehouse", facilityName: "Spec warehouse", ownerPartyId: ORG})
        make("mantle.facility.FacilityLocation", {facilityId, locationSeqId, locationTypeEnumId: "FltPick"})
        make("mantle.facility.ProductFacilityLocation", {productId: DRAFT, facilityId, locationSeqId})
        return asSetup(() => {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("qvt")
                .render("apps/marble/Catalog/Product/EditProduct", {productId: DRAFT, lastStandalone: "true"}, null)
            const renderErrors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            const activated = post("Catalog/Product/EditProduct/transitionStatus", {
                productId: DRAFT,
                statusId: "PrdActive",
                expectedStatusId: "PrdDraft"
            })
            return {
                renderErrors,
                output: String(out.output || ""),
                activated,
                status: one("mantle.product.Product", {productId: DRAFT}).statusId
            }
        })
    },
    then({renderErrors, output, activated, status}) {
        renderErrors == ""
        !output.includes("Error rendering")
        output.includes("Product " + DRAFT + " · Draft · Catalog spec " + DRAFT)
        output.includes("ProductStatusBar")
        // the row of its location posts the version it has, not 0
        output.includes("ProductLocationList_0") && /expectedLastUpdatedStamp':'[1-9]/.test(output) && !output.includes("expectedLastUpdatedStamp':'0'")
        output.includes("Activate")
        output.includes("Delete draft")
        output.includes('data-shortcut="a"') || output.includes('shortcut="a"')
        output.includes("NewSalesPrice")
        output.includes("NewSupplierPriceDialog")
        // the stored reason of the price's last change is not offered as the next change's
        output.includes("ChangePrice_") && output.includes("EndPrice_") && !output.includes("Spec stored reason")
        activated == ""
        status == "PrdActive"
    }
})

feature("Find Product reads a product with no status and a past sales discontinuation date as Discontinued", {
    when() {
        return asSetup(() => {
            const productFind = ec.resource.script("component://mr-marble/template/product/ProductFind.js")
            // the condition as the list makes it, counted outside a screen with authorization off
            const matches = lifecycle => {
                const condition = productFind.productCondition({lifecycle})
                return system(() =>
                    ec.entity.find("mantle.product.Product").condition(condition).condition("productId", OLD).count()
                )
            }
            const old = one("mantle.product.Product", {productId: OLD})
            return {
                active: matches("PrdActive"),
                discontinued: matches("PrdDiscontinued"),
                text: system(() => productFind.statusText(old.statusId, old.salesDiscontinuationDate))
            }
        })
    },
    then({active, discontinued, text}) {
        active == 0
        discontinued == 1
        text == "Discontinued"
    }
})

feature("Catalog's category and feature group writes go through store#CatalogMaster, a stale category edit refused", {
    when() {
        return asSetup(() => {
            const made = post("Catalog/Category/FindCategory/createCategory", {categoryName: "Spec CP tools", ownerPartyId: ORG})
            const category = rows("mantle.product.category.ProductCategory", {categoryName: "Spec CP tools"})[0]
            const productCategoryId = category.productCategoryId
            const stale = post("Catalog/Category/EditCategory/updateCategory", {
                productCategoryId,
                categoryName: "Stale",
                lastUpdatedStamp: String(Number(category.lastUpdatedStamp) - 1000)
            })
            const renamed = post("Catalog/Category/EditCategory/updateCategory", {
                productCategoryId,
                categoryName: "Spec CP hand tools",
                lastUpdatedStamp: String(Number(category.lastUpdatedStamp))
            })
            const group = post("Catalog/FeatureGroup/FindFeatureGroup/createFeatureGroup", {
                description: "Spec CP sizes",
                ownerPartyId: ORG
            })
            const productFeatureGroupId = rows("mantle.product.feature.ProductFeatureGroup", {description: "Spec CP sizes"})[0]
                .productFeatureGroupId
            const linked = post("Catalog/Category/EditCategory/createProductCategoryFeatGrpAppl", {
                productCategoryId,
                productFeatureGroupId
            })
            const {productCategoryFeatGrpApplId} = rows("mantle.product.feature.ProductCategoryFeatGrpAppl", {productCategoryId})[0]
            const corrected = post("Catalog/Category/EditCategory/updateProductCategoryFeatGrpAppl", {
                productCategoryId, productFeatureGroupId, productCategoryFeatGrpApplId, applTypeEnumId: "PfatSelectable"
            })
            return {
                made,
                stale,
                renamed,
                group,
                linked, corrected, productCategoryFeatGrpApplId,
                after: one("mantle.product.category.ProductCategory", {productCategoryId}),
                links: rows("mantle.product.feature.ProductCategoryFeatGrpAppl", {productCategoryId})
            }
        })
    },
    then({made, stale, renamed, group, linked, corrected, productCategoryFeatGrpApplId, after, links}) {
        made == "" && group == "" && linked == ""
        stale.includes("STALE_REVISION")
        renamed == ""
        after.categoryName == "Spec CP hand tools" && after.ownerPartyId == ORG
        corrected == ""
        links[0].productCategoryFeatGrpApplId == productCategoryFeatGrpApplId && links[0].applTypeEnumId == "PfatSelectable"
        links.length == 1
    }
})

feature("the two sides of category membership edit and end the selected period", {
    when() {
        return asSetup(() => {
            const key = {productId: P1, productCategoryId: "SPEC_CP_MEMBERS"}
            make("mantle.product.category.ProductCategory", {
                productCategoryId: key.productCategoryId,
                categoryName: "Spec CP products",
                ownerPartyId: ORG
            })
            const entity = "mantle.product.category.ProductCategoryMember"
            const created = post("Catalog/Product/EditCategories/storeCategoryMember", {...key, fromDate: since})
            const {productCategoryMemberId} = rows(entity, key)[0]
            const fromDate = "2001-01-01T00:00:00Z"
            const edited = post("Catalog/Category/EditProducts/storeCategoryMember", {...key, productCategoryMemberId, fromDate})
            const ended = post("Catalog/Product/EditCategories/endCategoryMember", {...key, productCategoryMemberId})
            return {created, edited, ended, productCategoryMemberId, fromDate, periods: rows(entity, key)}
        })
    },
    then(r) {
        r.created == "" && r.edited == "" && r.ended == ""
        r.periods.length == 1
        r.periods[0].productCategoryMemberId == r.productCategoryMemberId
        Number(r.periods[0].fromDate) == Date.parse(r.fromDate)
        r.periods[0].thruDate != null
    }
})

feature("both sides of a feature application correct the selected period and end it by ID", {
    when() {
        return asSetup(() => {
            const key = {productId: P1, productFeatureId: "SPEC_CP_FEATURE"}
            make("mantle.product.feature.ProductFeature", {
                productFeatureId: key.productFeatureId,
                description: "Spec CP feature",
                productFeatureTypeEnumId: "PftColor",
                ownerPartyId: ORG
            })
            const entity = "mantle.product.feature.ProductFeatureAppl"
            const missing = post("Catalog/Product/EditProduct/updateProductFeatureAppl", {...key, fromDate: since})
            const blank = post("Catalog/Feature/EditFeature/updateProductFeatureAppl", {...key, productFeatureApplId: ""})
            const empty = rows(entity, key).length
            const created = post("Catalog/Feature/EditFeature/createProductFeatureAppl", {...key, fromDate: since})
            const {productFeatureApplId} = rows(entity, key)[0]
            const fromDate = "2001-01-01T00:00:00Z"
            const changed = post("Catalog/Feature/EditFeature/updateProductFeatureAppl", {...key, productFeatureApplId, fromDate})
            const edited = post("Catalog/Product/EditProduct/updateProductFeatureAppl", {...key, productFeatureApplId, amount: 4})
            const noEnd = post("Catalog/Product/EditProduct/endProductFeatureAppl", {...key, fromDate})
            const ended = post("Catalog/Product/EditProduct/endProductFeatureAppl", {...key, productFeatureApplId})
            return {missing, blank, empty, noEnd, created, changed, edited, ended, productFeatureApplId, fromDate, periods: rows(entity, key)}
        })
    },
    then(r) {
        r.missing.includes("RECORD_UNAVAILABLE") && r.blank.includes("RECORD_UNAVAILABLE")
        r.empty === 0 && r.noEnd !== ""
        r.created == "" && r.edited == "" && r.changed == "" && r.ended == ""
        r.periods.length == 1
        r.periods[0].productFeatureApplId == r.productFeatureApplId
        r.periods[0].amount.toNumber() == 4
        Number(r.periods[0].fromDate) == Date.parse(r.fromDate)
        r.periods[0].thruDate != null
    }
})

feature("product association edits scope legacy and catalog links to both products, the type and the ID", {
    when() {
        return asSetup(() => {
            const path = "Catalog/Product/EditAssocs/"
            const entity = "mantle.product.ProductAssoc"
            const fromDate = "2001-01-01T00:00:00Z"
            const results = ["PatEquivalent", "PatMfgBom"].map(productAssocTypeEnumId => {
                const key = {productId: P1, toProductId: P2, productAssocTypeEnumId}
                const missing = post(path + "updateProductAssoc", {...key, fromDate: since})
                const created = post(path + "storeProductAssoc", {...key, fromDate: since, quantity: 1})
                const {productAssocId} = rows(entity, key)[0]
                const p = {...key, productAssocId}
                const wrong = post(path + "updateProductAssoc", {...p, toProductId: DRAFT, endNow: "Y"})
                const changed = post(path + "updateProductAssoc", {...p, fromDate, quantity: 3})
                const ended = post(path + "updateProductAssoc", {...p, endNow: "Y"})
                return {missing, created, wrong, changed, ended, productAssocId, periods: rows(entity, key)}
            })
            const guarded = ["PatPackagingFor", "PatVariant"].map(productAssocTypeEnumId => {
                const p = {productId: P2, toProductId: P1, productAssocTypeEnumId}
                const {productAssocId} = make(entity, {...p, quantity: 1, fromDate: since})
                const create = post(path + "storeProductAssoc", {...p, quantity: 0, fromDate: since})
                const edit = post(path + "updateProductAssoc", {...p, quantity: 0, productAssocId})
                const end = post(path + "updateProductAssoc", {...p, productAssocId, endNow: "Y"})
                return {create, edit, end, stored: one(entity, {productAssocId})}
            })
            return {results, fromDate, guarded}
        })
    },
    then({results, fromDate, guarded}) {
        guarded.every(r => r.create !== "" && r.edit !== "" && r.end !== "")
        guarded.every(r => r.stored.quantity.toNumber() === 1 && r.stored.thruDate == null)
        results.every(r => r.missing !== "" && r.wrong !== "")
        results.every(r => r.created === "" && r.changed === "" && r.ended === "")
        results.every(r => r.periods.length === 1 && r.periods[0].productAssocId === r.productAssocId)
        results.every(r => Number(r.periods[0].fromDate) === Date.parse(fromDate) && r.periods[0].thruDate != null)
        results.every(r => r.periods[0].quantity.toNumber() === 3)
    }
})
