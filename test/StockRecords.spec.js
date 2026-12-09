// The stock and production records' wiring (plan/MR-Upgrade.md §6.8 B, §6.9 B, D6; plan/impl-stock.md), each a regression of
// a screen whose logic is the wiring, as a non-ADMIN user of the right Marble group with artifact authorization on:
// - a MarbleErpStock user holds the selected assets on Find Asset: their own organization's is held, another organization's
//   asset posted by hand is "not found" (MARBLE_USER_ORG's asset filter, by owner or facility) and unchanged; another party's
//   stock and owner-less stock in the user's facility are found; the held asset's record renders once in qvt;
// - a MarbleErpMake user makes a BOM on Find BOMs, adds a component on Edit BOM, releases it, and makes a production order from
//   it on Find Run, which Edit Run shows as a production order (rendered once in qvt); a legacy issue on it is refused, and
//   its free material stock is the organization's own available stock;
// - the picklist preview of Bulk Create Picklists names a held order with its reason (ORDER_HELD).
// The rules are Mantle's (mr-mantle test/shipment/StockStatus, test/work/ProductionOrders, the BOM and load specs).
// Run: ./moq test mr-marble --spec StockRecords
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_SR_ORG",
    OTHER = "SPEC_SR_OTHER",
    FACILITY = "SPEC_SR_FAC",
    OTHER_FACILITY = "SPEC_SR_OFAC",
    STOCK = "SPEC_SR_STOCK",
    MAKE = "SPEC_SR_MAKE",
    FIN = "SPEC_SR_FIN",
    RM = "SPEC_SR_RM"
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
const serve = (name, values) => system(() => ec.service.sync().name(name).parameters(values).call())
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const one = (entity, conditions) => rows(entity, conditions)[0] || null
// as a user with artifact authorization on
function asUser(userId, run) {
    login(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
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
// a render in a mode: its output and errors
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
function organization(partyId, facilityId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
    make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
    make("mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
    make("mantle.facility.Facility", {facilityId, facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: partyId})
    make("mantle.facility.FacilityLocation", {facilityId, locationSeqId: "PICK1", locationTypeEnumId: "FltPick"})
}
function user(partyId, userGroupId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
    make("moqui.security.UserAccount", {
        userId: partyId,
        username: partyId.toLowerCase(),
        partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA"
    })
    make("moqui.security.UserGroupMember", {userGroupId, userId: partyId, fromDate: since})
    make("mantle.party.PartyRelationship", {
        fromPartyId: partyId,
        toPartyId: ORG,
        relationshipTypeEnumId: "PrtAgent",
        toRoleTypeId: "OrgInternal",
        fromDate: since
    })
}
// the assets a user finds under the Asset area (its authorization's filters), as Find Asset finds them
function findAssets(assetIds) {
    system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
    return ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Asset.xml", () =>
        Array.from(
            ec.entity
                .find("mantle.product.asset.AssetFindView")
                .condition("assetId", "in", assetIds)
                .selectField("assetId")
                .useCache(false)
                .list()
        )
            .map(row => row.assetId)
            .sort()
    )
}
function stock(assetId, ownerPartyId, facilityId) {
    make("mantle.product.asset.Asset", {
        assetId,
        assetTypeEnumId: "AstTpInventory",
        statusId: "AstAvailable",
        productId: RM,
        ownerPartyId,
        facilityId,
        locationSeqId: "PICK1",
        hasQuantity: "Y",
        quantityOnHandTotal: 5,
        availableToPromiseTotal: 5
    })
}

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            organization(ORG, FACILITY)
            organization(OTHER, OTHER_FACILITY)
            for (const productId of [FIN, RM])
                make("mantle.product.Product", {
                    productId,
                    productName: "Stock spec " + productId,
                    productTypeEnumId: "PtAsset",
                    assetTypeEnumId: "AstTpInventory",
                    amountUomId: "OTH_ea",
                    ownerPartyId: ORG
                })
            user(STOCK, "MarbleErpStock")
            user(MAKE, "MarbleErpMake")
            stock("SPEC_SR_A1", ORG, FACILITY)
            stock("SPEC_SR_A2", ORG, FACILITY)
            stock("SPEC_SR_B1", OTHER, OTHER_FACILITY)
            // another party's stock, and stock with no owner, in the user's own facility
            stock("SPEC_SR_C1", OTHER, FACILITY)
            stock("SPEC_SR_N1", null, FACILITY)
            // a held sales order part at the facility: a picklist candidate the preview leaves out
            make("mantle.party.Party", {partyId: "SPEC_SR_CUST", partyTypeEnumId: "PtyOrganization"})
            make("mantle.order.OrderHeader", {
                orderId: "SPEC_SR_HELD",
                statusId: "OrderHold",
                currencyUomId: "USD",
                entryDate: ec.user.nowTimestamp
            })
            make("mantle.order.OrderPart", {
                orderId: "SPEC_SR_HELD",
                orderPartSeqId: "01",
                statusId: "OrderHold",
                vendorPartyId: ORG,
                customerPartyId: "SPEC_SR_CUST",
                facilityId: FACILITY
            })
            make("mantle.order.OrderItem", {
                orderId: "SPEC_SR_HELD",
                orderItemSeqId: "01",
                orderPartSeqId: "01",
                productId: FIN,
                itemTypeEnumId: "ItemProduct",
                quantity: 1,
                unitAmount: 5
            })
        })
    }
})

feature("Find Asset holds the user's own asset and not another organization's; stock in the user's facility is found", {
    when() {
        return asUser(STOCK, () => {
            const held = post("Asset/Asset/FindAsset/actOnSelected", {
                selectedAssetIds: "SPEC_SR_A1,SPEC_SR_B1",
                selectedAction: "hold",
                reason: "Spec damage",
                operationKey: "spec-sr-1"
            })
            // the record of the held asset: one qvt render with every check of the screen
            const detail = render("Asset/Asset/AssetDetail", {assetId: "SPEC_SR_A1"}, "qvt")
            return {
                held,
                ownStatus: one("mantle.product.asset.Asset", {assetId: "SPEC_SR_A1"}).statusId,
                otherStatus: one("mantle.product.asset.Asset", {assetId: "SPEC_SR_B1"}).statusId,
                detail,
                found: findAssets(["SPEC_SR_A1", "SPEC_SR_B1", "SPEC_SR_C1", "SPEC_SR_N1"])
            }
        })
    },
    then({held, ownStatus, otherStatus, detail, found}) {
        held == ""
        ownStatus == "AstOnHold"
        otherStatus == "AstAvailable"
        detail.errors == ""
        detail.output.includes("Stock SPEC_SR_A1")
        detail.output.includes("Release Hold")
        detail.output.includes('shortcut="r"') || detail.output.includes('data-shortcut="r"')
        !detail.output.includes("Error rendering")
        // the user's organization's, another party's in the user's facility and the owner-less one there; not another
        // organization's in its own facility
        JSON.stringify(found) == JSON.stringify(["SPEC_SR_A1", "SPEC_SR_C1", "SPEC_SR_N1"])
    }
})

feature("a BOM made, given a component and released becomes a production order on Find Run", {
    when() {
        return asUser(MAKE, () => {
            const created = post("Manufacturing/Bom/FindBom/createBom", {productId: FIN, changeReason: "Spec method"})
            const productBomId = one("mantle.product.bom.ProductBom", {productId: FIN})?.productBomId
            const revision = () =>
                system(() => serve("mantle.product.BomServices.get#BomDetail", {productBomId}).expectedRevision)
            const added = post("Manufacturing/Bom/EditBom/storeItem", {
                productBomId,
                productId: RM,
                quantity: "2",
                expectedRevision: revision(),
                changeReason: "Spec component"
            })
            const released = post("Manufacturing/Bom/EditBom/releaseBom", {
                productBomId,
                expectedRevision: revision(),
                changeReason: "Spec release"
            })
            const ordered = post("Manufacturing/Run/FindRun/createProductionOrder", {
                operationKey: "spec-sr-run-1",
                productId: FIN,
                quantity: "3",
                facilityId: FACILITY
            })
            const run = rows("mantle.work.effort.WorkEffort", {productBomId}).find(row => row.purposeEnumId == "WepProductionRun")
            const lines = run ? rows("mantle.work.production.ProductionRunLine", {workEffortId: run.workEffortId}) : []
            // a legacy issue on a production order is refused, nothing issued (its issues are issue#ProductionMaterial's)
            const legacyIssue = run
                ? post("Manufacturing/Run/RunConsumed/issueAssetToWorkEffort", {
                      workEffortId: run.workEffortId,
                      assetId: "SPEC_SR_A2",
                      quantity: "1"
                  })
                : ""
            const issuances = run ? rows("mantle.product.issuance.AssetIssuance", {workEffortId: run.workEffortId}).length : -1
            // the free stock for the run's material is the organization's own available stock: not another party's in the
            // facility, nor held stock
            const materials = run
                ? ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Manufacturing.xml", () =>
                      ec.service
                          .sync()
                          .name("mantle.work.ProductionServices.get#ProductionMaterials")
                          .parameters({workEffortId: run.workEffortId})
                          .call()
                  )
                : null
            const view = run
                ? render("Manufacturing/Run/EditRun", {workEffortId: run.workEffortId}, "qvt")
                : {output: "", errors: ""}
            // the BOM's record, released, validated again: one qvt render with every check of the screen
            const bom = render("Manufacturing/Bom/EditBom", {productBomId, validateDraft: "Y"}, "qvt")
            return {created, productBomId, added, released, ordered, run, lines, legacyIssue, issuances, materials, view, bom}
        })
    },
    then({created, productBomId, added, released, ordered, run, lines, legacyIssue, issuances, materials, view, bom}) {
        created == ""
        !!productBomId
        added == ""
        released == ""
        ordered == ""
        run?.statusId == "WeInPlanning"
        lines.some(line => line.productId == RM && Number(String(line.stockQuantity)) == 6)
        legacyIssue.includes("PRODUCTION_ORDER")
        issuances == 0
        Number(String(Array.from(materials?.materialRows || []).find(row => row.productId == RM)?.available)) == 5
        view.errors == ""
        view.output.includes("Production order " + run?.workEffortId)
        view.output.includes("Stock spec " + RM)
        !view.output.includes("Error rendering")
        bom.errors == ""
        bom.output.includes("BOM " + productBomId)
        bom.output.includes("Ready to release")
        bom.output.includes("Stock spec " + RM)
        !bom.output.includes("Error rendering")
    }
})

feature("the picklist preview names a held order with its reason", {
    when() {
        return asUser(STOCK, () =>
            render("Shipping/Picklist/BulkPicklist", {facilityId: FACILITY, previewPicklists: "true"}, "html")
        )
    },
    then({output, errors}) {
        errors == ""
        output.includes("SPEC_SR_HELD")
        output.includes("ORDER_HELD")
        !output.includes("Error rendering")
    }
})

// the terminal's asset calendar (AssetCalendar.xml events): a transition runs none of the screen's actions, so it finds the
// asset as the user itself; another organization's asset answers no events, the user's own its event
feature("the asset calendar's events answer the user's own asset and not another organization's", {
    when() {
        system(() => {
            for (const assetId of ["SPEC_SR_A2", "SPEC_SR_B1"]) {
                const workEffortId = assetId + "_EV"
                make("mantle.work.effort.WorkEffort", {
                    workEffortId,
                    workEffortTypeEnumId: "WetEvent",
                    statusId: "WeApproved",
                    workEffortName: "Spec booking " + assetId,
                    estimatedStartDate: ec.user.nowTimestamp,
                    estimatedWorkTime: 1
                })
                make("mantle.work.effort.WorkEffortAssetAssign", {workEffortId, assetId, fromDate: since})
            }
        })
        return asUser(STOCK, () => ({
            own: render("Asset/Asset/AssetCalendar/events", {assetId: "SPEC_SR_A2"}, "html"),
            other: render("Asset/Asset/AssetCalendar/events", {assetId: "SPEC_SR_B1"}, "html")
        }))
    },
    then({own, other}) {
        own.output.includes("Spec booking SPEC_SR_A2")
        JSON.parse(other.output).events.length == 0
    }
})

feature(
    "Select Asset's move of a product quantity over two assets goes through move#ProductStock, and the form sent again moves it once",
    {
        when() {
            system(() => {
                make("mantle.facility.FacilityLocation", {
                    facilityId: FACILITY,
                    locationSeqId: "BULK1",
                    locationTypeEnumId: "FltBulk"
                })
                make("mantle.product.Product", {
                    productId: "SPEC_SR_MV",
                    productName: "Stock spec move",
                    productTypeEnumId: "PtAsset",
                    assetTypeEnumId: "AstTpInventory",
                    amountUomId: "OTH_ea",
                    ownerPartyId: ORG
                })
                for (const [assetId, quantity] of [
                    ["SPEC_SR_MV1", 3],
                    ["SPEC_SR_MV2", 2]
                ])
                    make("mantle.product.asset.Asset", {
                        assetId,
                        assetTypeEnumId: "AstTpInventory",
                        statusId: "AstAvailable",
                        productId: "SPEC_SR_MV",
                        ownerPartyId: ORG,
                        facilityId: FACILITY,
                        locationSeqId: "PICK1",
                        hasQuantity: "Y",
                        quantityOnHandTotal: quantity,
                        availableToPromiseTotal: quantity
                    })
            })
            const move = () =>
                asUser(STOCK, () =>
                    post("Asset/Asset/SelectAsset/moveProduct", {
                        facilityId: FACILITY,
                        locationSeqId: "PICK1",
                        productId: "SPEC_SR_MV",
                        quantity: "4",
                        toScanLocation: "BULK1",
                        operationKey: "spec-sr-move"
                    })
                )
            const first = move()
            const again = move()
            return {first, again, assets: rows("mantle.product.asset.Asset", {productId: "SPEC_SR_MV"})}
        },
        then({first, again, assets}) {
            first == "" && again == ""
            assets
                .filter(a => a.locationSeqId == "BULK1")
                .reduce((sum, a) => sum + toDecimal(a.quantityOnHandTotal ?? 0).toNumber(), 0) == 4
            assets
                .filter(a => a.locationSeqId == "PICK1")
                .reduce((sum, a) => sum + toDecimal(a.quantityOnHandTotal ?? 0).toNumber(), 0) == 1
        }
    }
)
