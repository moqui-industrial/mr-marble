// Production's tier C wiring (plan/MR-Upgrade.md §6.9 C, D6; plan/impl-r3-work.md), as non-ADMIN MarbleErpMake users of two
// organizations with artifact authorization on, by transition posts and records (Edit BOM and Edit Run are rendered once in qvt
// by StockRecords):
// - a BOM made from a product's legacy manufacturing associations on Find BOMs (import#LegacyBom, through the run facility's
//   organization as a legacy run's Make BOM sends it): the component of the organization is a change to release, one of another
//   organization is named and left, and Edit BOM's Acknowledge needs a reason; another organization's user is refused;
// - a released production order of a backflush policy backflushed on Edit Run at its preview's key: a stale key is refused with
//   nothing issued, the preview's key issues each line once, a retry issues nothing more, and another organization's user is
//   refused.
// The rules are Mantle's (mr-mantle test/work/ProductionMaterials, the BOM specs).
// Run: ./moq test mr-marble --spec ProductionTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_PT_ORG",
    OTHER = "SPEC_PT_OTHER",
    FACILITY = "SPEC_PT_FAC",
    OTHER_FACILITY = "SPEC_PT_OFAC",
    MAKE = "SPEC_PT_MAKE",
    OTHER_MAKE = "SPEC_PT_OMAKE",
    FIN = "SPEC_PT_FIN",
    RM = "SPEC_PT_RM",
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
    login(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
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
function organization(partyId, facilityId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
    make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
    make("mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
    make("mantle.facility.Facility", {facilityId, facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: partyId})
    make("mantle.facility.FacilityLocation", {facilityId, locationSeqId: "PICK1", locationTypeEnumId: "FltPick"})
}
function user(partyId, organizationPartyId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
    make("moqui.security.UserAccount", {
        userId: partyId,
        username: partyId.toLowerCase(),
        partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA"
    })
    make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpMake", userId: partyId, fromDate: since})
    make("mantle.party.PartyRelationship", {
        fromPartyId: partyId,
        toPartyId: organizationPartyId,
        relationshipTypeEnumId: "PrtAgent",
        toRoleTypeId: "OrgInternal",
        fromDate: since
    })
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

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            organization(ORG, FACILITY)
            organization(OTHER, OTHER_FACILITY)
            for (const productId of [FIN, RM, LEGACY]) product(productId, ORG)
            product(FOREIGN, OTHER)
            user(MAKE, ORG)
            user(OTHER_MAKE, OTHER)
            // the legacy associations: one component of the organization, one of another
            for (const [toProductId, sequenceNum] of [
                [RM, 10],
                [FOREIGN, 20]
            ])
                make("mantle.product.ProductAssoc", {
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
        // FIN's released BOM and a released production order of 2 from it, made as the Make user through Mantle
        asUser(MAKE, () => {
            const bom = serve("mantle.product.BomServices.store#Bom", {productId: FIN, changeReason: "Spec method"})
            const productBomId = bom.productBom?.productBomId
            const revision = () => serve("mantle.product.BomServices.get#BomDetail", {productBomId}).expectedRevision
            serve("mantle.product.BomServices.store#BomItem", {
                productBomId,
                productId: RM,
                quantity: 2,
                expectedRevision: revision(),
                changeReason: "Spec component"
            })
            serve("mantle.product.BomServices.release#BomDraft", {
                productBomId,
                expectedRevision: revision(),
                changeReason: "Spec release"
            })
            const created = serve("mantle.work.ProductionServices.create#ProductionOrder", {
                operationKey: "spec-pt-create",
                organizationPartyId: ORG,
                productId: FIN,
                quantity: 2,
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

feature("a BOM made from a product's legacy components names the one left out, and is acknowledged with a reason", {
    when() {
        const refused = asUser(OTHER_MAKE, () =>
            post("Manufacturing/Bom/FindBom/importLegacyBom", {productId: LEGACY, changeReason: "Spec legacy"})
        )
        return asUser(MAKE, () => {
            // through the facility's organization, as a legacy run's Make BOM posts it
            const imported = post("Manufacturing/Bom/FindBom/importLegacyBom", {
                productId: LEGACY,
                facilityId: FACILITY,
                changeReason: "Spec legacy"
            })
            const bom = one("mantle.product.bom.ProductBom", {productId: LEGACY})
            const items = bom ? rows("mantle.product.bom.ProductBomItem", {productBomId: bom.productBomId}) : []
            const revision = () =>
                serve("mantle.product.BomServices.get#BomDetail", {productBomId: bom?.productBomId}).expectedRevision
            const noReason = post("Manufacturing/Bom/EditBom/acknowledgeImport", {
                productBomId: bom?.productBomId,
                expectedRevision: revision()
            })
            const acknowledged = post("Manufacturing/Bom/EditBom/acknowledgeImport", {
                productBomId: bom?.productBomId,
                expectedRevision: revision(),
                changeReason: "Spec acknowledged"
            })
            const after = one("mantle.product.bom.ProductBom", {productId: LEGACY})
            return {refused, imported, bom, items, noReason, acknowledged, after}
        })
    },
    then({refused, imported, bom, items, noReason, acknowledged, after}) {
        refused.errors != ""
        imported.errors == ""
        imported.messages.includes("1 component(s) imported")
        imported.messages.includes(FOREIGN)
        bom.organizationPartyId == ORG
        bom.legacyImportComplete == "N"
        items.length == 1 && items[0].productId == RM
        noReason.errors != ""
        acknowledged.errors == ""
        after.legacyImportComplete == "Y"
    }
})

feature("a backflush issues at its preview's key once; a stale key and another organization's user are refused", {
    when() {
        const issued = () => rows("mantle.product.issuance.AssetIssuance", {workEffortId: state.runId}).length
        const outsider = asUser(OTHER_MAKE, () =>
            post("Manufacturing/Run/EditRun/backflushMaterials", {
                workEffortId: state.runId,
                previewKey: "stale",
                operationKey: "spec-pt-outsider"
            })
        )
        return asUser(MAKE, () => {
            const preview = serve("mantle.work.ProductionServices.preview#ProductionBackflush", {workEffortId: state.runId})
            const stale = post("Manufacturing/Run/EditRun/backflushMaterials", {
                workEffortId: state.runId,
                previewKey: "stale",
                operationKey: "spec-pt-stale"
            })
            const afterStale = issued()
            const confirm = {workEffortId: state.runId, previewKey: preview.previewKey, operationKey: "spec-pt-flush"}
            const flushed = post("Manufacturing/Run/EditRun/backflushMaterials", confirm)
            const once = issued()
            const again = post("Manufacturing/Run/EditRun/backflushMaterials", confirm)
            return {preview, outsider, stale, afterStale, flushed, once, again, twice: issued()}
        })
    },
    then({preview, outsider, stale, afterStale, flushed, once, again, twice}) {
        state.setupErrors == ""
        preview.canConfirm == true
        outsider.errors != ""
        stale.errors.includes("PREVIEW_CHANGED")
        afterStale == 0
        flushed.errors == ""
        flushed.messages.includes("Backflushed run " + state.runId)
        once == 1
        again.errors == ""
        twice == 1
    }
})
