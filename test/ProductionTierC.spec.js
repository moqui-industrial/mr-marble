// Production's tier C wiring (plan/MR-Upgrade.md §6.9 C, D6; plan/impl-r3-work.md), as StockRecords' non-ADMIN MarbleErpMake user
// with artifact authorization on, on StockRecords' organization, facility and FIN's released BOM, by transition posts and records
// (Edit BOM and Edit Run are rendered once in qvt by StockRecords):
// - a BOM made from a product's legacy manufacturing associations on Find BOMs (import#LegacyBom, through the run facility's
//   organization as a legacy run's Make BOM sends it): the component of the organization is a change to release, one of another
//   organization is named and left, and Edit BOM's Acknowledge clears them;
// - a released production order of a backflush policy backflushed from Edit Run's Backflush dialog at its preview's key.
// Who may import, acknowledge and backflush, a stale preview and a retry are Mantle's (METHOD_EDIT, STOCK_ISSUE in the run's
// organization; mr-mantle test/work/ProductionMaterials and the BOM specs).
// Run: ./moq test mr-marble --spec ProductionTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_SR_ORG",
    OTHER = "SPEC_SR_OTHER",
    FACILITY = "SPEC_SR_FAC",
    MAKE = "SPEC_SR_MAKE",
    FIN = "SPEC_SR_FIN",
    RM = "SPEC_SR_RM",
    LEGACY = "SPEC_PT_LEG",
    FOREIGN = "SPEC_PT_FOREIGN"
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
const serve = (name, values) => system(() => ec.service.sync().name(name).parameters(values).call() || {})
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const one = (entity, conditions) => rows(entity, conditions)[0] || null
function asUser(userId, run) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// a post to a transition under the app: its errors ("" when it succeeds) and its messages
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    const messages = Array.from(ec.message.messages || []).join(" | ")
    ec.message.clearAll()
    return {errors, messages}
}
function product(productId, ownerPartyId) {
    make("mantle.product.Product", {
        productId,
        productName: "Production spec " + productId,
        productTypeEnumId: "PtAsset",
        assetTypeEnumId: "AstTpInventory",
        amountUomId: "OTH_ea",
        ownerPartyId
    })
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    dependsOn: ["StockRecords"],
    setupSpec() {
        signIn("john.doe")
        system(() => {
            product(LEGACY, ORG)
            product(FOREIGN, OTHER)
            // the legacy associations: one component of the organization, one of another
            for (const [toProductId, sequenceNum] of [
                [RM, 10],
                [FOREIGN, 20]
            ])
                make("mantle.product.ProductAssoc", {
                    productAssocId: "SPEC_PT_ASSOC_" + sequenceNum,
                    productId: LEGACY,
                    toProductId,
                    productAssocTypeEnumId: "PatMfgBom",
                    fromDate: since,
                    quantity: 2,
                    sequenceNum
                })
            make("mantle.product.asset.Asset", {
                assetId: "SPEC_PT_A1",
                assetTypeEnumId: "AstTpInventory",
                statusId: "AstAvailable",
                productId: RM,
                ownerPartyId: ORG,
                facilityId: FACILITY,
                locationSeqId: "PICK1",
                hasQuantity: "Y",
                quantityOnHandTotal: 10,
                availableToPromiseTotal: 10,
                receivedDate: since
            })
            // the organization backflushes its runs' material
            make("mantle.work.production.ProductionPolicy", {
                organizationPartyId: ORG,
                facilityId: "_NA_",
                fromDate: since,
                consumptionMethodEnumId: "PcmBackflush"
            })
        })
        // a released production order of 1 from FIN's BOM (StockRecords'), as the Make user through Mantle
        asUser(MAKE, () => {
            const created = serve("mantle.work.ProductionServices.create#ProductionOrder", {
                operationKey: "spec-pt-create",
                organizationPartyId: ORG,
                productId: FIN,
                quantity: 1,
                facilityId: FACILITY
            })
            state.runId = created.workEffortId
            const run = one("mantle.work.effort.WorkEffort", {workEffortId: state.runId})
            serve("mantle.work.ProductionServices.transition#ProductionOrder", {
                operationKey: "spec-pt-release",
                workEffortId: state.runId,
                action: "release",
                expectedRevision: run?.productionRevision ?? 0
            })
            state.setupErrors = ec.message.hasError() ? ec.message.getErrorsString() : ""
        })
    }
})

feature("a BOM made from a product's legacy components names the one left out, which is acknowledged", {
    when() {
        return asUser(MAKE, () => {
            // through the facility's organization, as a legacy run's Make BOM posts it
            const imported = post("Manufacturing/Bom/FindBom/importLegacyBom", {
                productId: LEGACY,
                facilityId: FACILITY,
                changeReason: "Spec legacy"
            })
            const bom = one("mantle.product.bom.ProductBom", {productId: LEGACY})
            const items = bom ? rows("mantle.product.bom.ProductBomItem", {productBomId: bom.productBomId}) : []
            const acknowledged = post("Manufacturing/Bom/EditBom/acknowledgeImport", {
                productBomId: bom?.productBomId,
                expectedRevision: serve("mantle.product.BomServices.get#BomDetail", {productBomId: bom?.productBomId})
                    .expectedRevision,
                changeReason: "Spec acknowledged"
            })
            const after = one("mantle.product.bom.ProductBom", {productId: LEGACY})
            return {imported, bom, items, acknowledged, after}
        })
    },
    then({imported, bom, items, acknowledged, after}) {
        imported.errors == ""
        imported.messages.includes("1 component(s) imported")
        imported.messages.includes(FOREIGN)
        bom.organizationPartyId == ORG
        bom.legacyImportComplete == "N"
        items.length == 1 && items[0].productId == RM
        items[0].legacyAssocKey === "SPEC_PT_ASSOC_10"
        acknowledged.errors == ""
        after.legacyImportComplete == "Y"
    }
})

feature("a backflush from Edit Run's dialog issues the run's material at its preview's key", {
    when() {
        return asUser(MAKE, () => {
            const preview = serve("mantle.work.ProductionServices.preview#ProductionBackflush", {workEffortId: state.runId})
            const flushed = post("Manufacturing/Run/EditRun/BackflushPreview/backflushMaterials", {
                workEffortId: state.runId,
                previewKey: preview.previewKey,
                operationKey: "spec-pt-flush"
            })
            return {preview, flushed, issued: rows("mantle.product.issuance.AssetIssuance", {workEffortId: state.runId}).length}
        })
    },
    then({preview, flushed, issued}) {
        state.setupErrors == ""
        preview.canConfirm == true
        flushed.errors == ""
        flushed.messages.includes("Backflushed run " + state.runId)
        issued >= 1
    }
})
