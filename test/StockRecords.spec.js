// The stock and production records' wiring (plan/MR-Upgrade.md §6.8 B, §6.9 B, D6; plan/impl-stock.md), each a regression of
// a screen whose logic is the wiring, as a non-ADMIN user of the right Marble group with artifact authorization on:
// - a MarbleErpStock user holds the selected assets on Find Asset: their own organization's is held, another organization's
//   asset posted by hand is "not found" (MARBLE_USER_ORG's asset filter, by owner or facility) and unchanged; another party's
//   stock and owner-less stock in the user's facility are found; the held asset's record renders once in qvt;
// - a MarbleErpStock user lists and makes facilities of their organization, opens their own record, and gets "not found" for another
//   organization's tab; a production run and an asset's tabs open in their own organization only;
// - a MarbleErpMake user makes a BOM on Find BOMs and adds a component on Edit BOM, another releases it, and the first makes a
//   production order from it on Find Run, which Edit Run shows as a production order (rendered once in qvt); a legacy issue on
//   it is refused, and its free material stock is the organization's own available stock;
// - the picklist preview of Bulk Create Picklists names a held order with its reason (ORDER_HELD);
// - Find Picklist lists and counts the user's picklists, one with no shipment yet and one elsewhere with a shipment of theirs
//   among them, and another organization's is not listed, opened, printed or changed (template/shipment/Picklists.js);
// - a pick line's row picks its own line with no scan (the scan row asks for one);
// - Shipment Packages draws a package's details as a display form (label and value on a line), with who received a package
//   whose delivery was recorded by hand, rendered once in tui;
// - Edit Physical Inventory reviews and posts a submitted count (template/product/CountPosting.js): at the version of the review it
//   showed, once, by who may adjust stock, the stock not posted named, rendered once in qvt; and a line in conflict is
//   resolved there, its variance carried for a reason or counted again, one by one or all at once, and left as it is for who comes late;
// - Counts due starts what is due once, and Enter counts takes its lines, blind, with what somebody else entered meanwhile, a scan
//   and stock found, each page rendered once in qvt;
// - Shipment Detail ships issued supplier returns and advances their return and item together;
// - an asset pool and its store are written through Mantle's pool services, a store already in the pool refused by name.
// The rules are Mantle's (mr-mantle test/shipment/StockStatus, test/work/ProductionOrders, the BOM and load specs).
// Run: ./moq test mr-marble --spec StockRecords
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_SR_ORG",
    OTHER = "SPEC_SR_OTHER",
    FACILITY = "SPEC_SR_FAC",
    OTHER_FACILITY = "SPEC_SR_OFAC",
    STOCK = "SPEC_SR_STOCK",
    MAKE = "SPEC_SR_MAKE",
    // who releases MAKE's BOM: its author may not release their own draft (plans/archive/data-model-review/Work.md 3, the method release)
    RELEASER = "SPEC_SR_RELEASER",
    FIN = "SPEC_SR_FIN",
    RM = "SPEC_SR_RM",
    OTHER_MAKE = "SPEC_SR_OMAKE"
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
// as a user with artifact authorization on, the caller signed in again after
function asUser(userId, run) {
    const back = ec.user.username || "john.doe"
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn(back)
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
    make("mantle.facility.Facility", {
        facilityId,
        facilityName: "Stock fixture " + facilityId,
        facilityTypeEnumId: "FcTpWarehouse",
        ownerPartyId: partyId
    })
    make("mantle.facility.FacilityLocation", {facilityId, locationSeqId: "PICK1", locationTypeEnumId: "FltPick"})
}
function user(partyId, userGroupId, organizationPartyId = ORG) {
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
        toPartyId: organizationPartyId,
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
function stock(assetId, ownerPartyId, facilityId, productId = RM, quantity = 5) {
    make("mantle.product.asset.Asset", {
        assetId,
        assetTypeEnumId: "AstTpInventory",
        statusId: "AstAvailable",
        productId,
        ownerPartyId,
        facilityId,
        locationSeqId: "PICK1",
        hasQuantity: "Y",
        quantityOnHandTotal: quantity,
        availableToPromiseTotal: quantity
    })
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
            user(RELEASER, "MarbleErpMake")
            user(OTHER_MAKE, "MarbleErpMake", OTHER)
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
        // held stock is none available, whatever its ATP field keeps (round 2's validation)
        detail.output.includes("5 on hand, none available")
        detail.output.includes("Release Hold")
        detail.output.includes('shortcut="r"') || detail.output.includes('data-shortcut="r"')
        !detail.output.includes("Error rendering")
        // the user's organization's, another party's in the user's facility and the owner-less one there; not another
        // organization's in its own facility
        JSON.stringify(found) == JSON.stringify(["SPEC_SR_A1", "SPEC_SR_C1", "SPEC_SR_N1"])
    }
})

feature("Stock finds and makes its own facilities and cannot open another organization's facility tab", {
    when() {
        make("mantle.shipment.ShipmentBoxType", {shipmentBoxTypeId: "SPEC_SR_BOX", description: "Spec box"})
        return asUser(STOCK, () => {
            // a box type of the facility added and removed
            const boxKey = {facilityId: FACILITY, shipmentBoxTypeId: "SPEC_SR_BOX"}
            const boxCount = () => rows("mantle.facility.FacilityBoxType", boxKey).length
            const boxAdded = post("Facility/EditFacility/createFacilityBoxType", boxKey)
            const boxHeld = boxCount()
            const boxRemoved = post("Facility/EditFacility/deleteFacilityBoxType", boxKey)
            const create = (facilityName, ownerPartyId) =>
                post("Facility/FindFacility/createFacility", {
                    facilityName,
                    ownerPartyId,
                    pseudoId: "SPEC_SR_NEW",
                    facilityTypeEnumId: "FcTpWarehouse"
                })
            return {
                box: {errors: boxAdded + boxRemoved, held: boxHeld, left: boxCount()},
                ownerless: create("Spec made ownerless", ""),
                foreign: create("Spec made foreign", OTHER),
                refusedRows: rows("mantle.facility.Facility", {pseudoId: "SPEC_SR_NEW"}).length,
                created: create("Spec made", ORG),
                createdRow: one("mantle.facility.Facility", {pseudoId: "SPEC_SR_NEW"}),
                list: render("Facility/FindFacility", {quickFilter: "Stock fixture"}, "qvt"),
                own: render("Facility/EditFacility", {facilityId: FACILITY}, "qvt"),
                other: render("Facility/EditFacilityLocations", {facilityId: OTHER_FACILITY}, "qvt")
            }
        })
    },
    then({box, ownerless, foreign, refusedRows, created, createdRow, list, own, other}) {
        box.errors == "" && box.held == 1 && box.left == 0
        ownerless.includes("OWNER_REQUIRED")
        foreign.includes("OWNER_UNAVAILABLE")
        refusedRows == 0
        created == "" && createdRow.ownerPartyId == ORG && createdRow.facilityName == "Spec made"
        list.errors == ""
        list.output.includes("Stock fixture " + FACILITY)
        !list.output.includes("Stock fixture " + OTHER_FACILITY)
        own.errors == ""
        own.output.includes("Stock fixture " + FACILITY)
        other.errors.includes("Facility not found")
        !other.output.includes("PICK1")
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
            // released by another Make user: MAKE wrote the draft, so MAKE's own release is SELF_APPROVAL
            const released = asUser(RELEASER, () =>
                post("Manufacturing/Bom/EditBom/releaseBom", {
                    productBomId,
                    expectedRevision: revision(),
                    changeReason: "Spec release"
                })
            )
            const ordered = post("Manufacturing/Run/FindRun/createProductionOrder", {
                operationKey: "spec-sr-run-1",
                productId: FIN,
                quantity: "3",
                facilityId: FACILITY
            })
            const run = rows("mantle.work.production.WorkEffortAndProduction", {productBomId}).find(
                row => row.purposeEnumId == "WepProductionRun"
            )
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
            // One Run list read includes a local legacy run and excludes an order from a different organization.
            const ownLegacyRunName = "Scoped legacy production run " + run.workEffortId
            make("mantle.work.effort.WorkEffort", {
                workEffortTypeEnumId: "WetTask",
                purposeEnumId: "WepProductionRun",
                statusId: "WeInPlanning",
                facilityId: OTHER_FACILITY,
                workEffortName: ownLegacyRunName
            })
            const [scopedRunList, scopedRun] = asUser(OTHER_MAKE, () => [
                render("Manufacturing/Run/FindRun", {quickFilter: run.workEffortId}, "qvt"),
                render("Manufacturing/Run/EditRun", {workEffortId: run.workEffortId}, "html")
            ])
            // the BOM's record, released, validated again: one qvt render with every check of the screen
            const bom = render("Manufacturing/Bom/EditBom", {productBomId, validateDraft: "Y"}, "qvt")
            return {
                created,
                productBomId,
                added,
                released,
                ordered,
                run,
                lines,
                legacyIssue,
                issuances,
                materials,
                view,
                scopedRunList,
                scopedRun,
                ownLegacyRunName,
                bom
            }
        })
    },
    then({
        created,
        productBomId,
        added,
        released,
        ordered,
        run,
        lines,
        legacyIssue,
        issuances,
        materials,
        view,
        scopedRunList,
        scopedRun,
        ownLegacyRunName,
        bom
    }) {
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
        scopedRunList.errors == ""
        scopedRunList.output.includes(ownLegacyRunName)
        !scopedRunList.output.includes(run.workEffortName)
        // its record by id: not found, its name not shown
        scopedRun.errors.includes("Production run not found") && !scopedRun.output.includes(run.workEffortName)
        bom.errors == ""
        bom.output.includes("BOM " + productBomId)
        bom.output.includes("Ready to release")
        bom.output.includes("Stock spec " + RM)
        !bom.output.includes("Error rendering")
        // the component entry takes a unit (the component's when empty)
        bom.output.includes("AddComponentForm_quantityUomId") || bom.output.includes("AddComponentForm.quantityUomId")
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

feature("the user's own equipment shows its model's meters and maintenance plans, also when another organization has the model", {
    when() {
        const productId = "SPEC_SR_MODEL",
            assetId = "SPEC_SR_PRESS",
            assetMaintenanceId = "SPEC_SR_PRESS_MT"
        system(() => {
            make("mantle.product.Product", {productId, pseudoId: productId, productName: "Spec model", productTypeEnumId: "PtAsset", ownerPartyId: OTHER})
            make("mantle.product.maintenance.ProductMeter", {productMeterId: productId, productId, meterName: "Spec strokes", meterUomId: "OTH_ea"})
            make("mantle.product.maintenance.ProductMaintenance", {
                productMaintenanceId: productId,
                productId,
                description: "Spec press check",
                intervalProductMeterId: productId,
                intervalQuantity: 500
            })
            make("mantle.product.asset.Asset", {
                assetId,
                productId,
                assetName: "Spec stamping press",
                assetTypeEnumId: "AstTpEquipment",
                statusId: "AstInUse",
                ownerPartyId: ORG,
                facilityId: FACILITY
            })
            make("mantle.product.maintenance.AssetMeter", {assetId, productMeterId: productId, readingDate: since, meterValue: 20})
            make("mantle.product.maintenance.AssetMaintenance", {
                assetMaintenanceId,
                assetId,
                productMaintenanceId: productId,
                intervalProductMeterId: productId
            })
        })
        return asUser(STOCK, () => ({
            meters: render("Asset/Asset/AssetMeters", {assetId}, "html"),
            maintenance: render("Asset/Asset/AssetMaintenance/FindAssetMaintenance", {assetId}, "html"),
            edit: render("Asset/Asset/AssetMaintenance/EditAssetMaintenance", {assetId, assetMaintenanceId}, "html")
        }))
    },
    then({meters, maintenance, edit}) {
        meters.errors == "" && meters.output.includes("Spec strokes")
        maintenance.errors == "" && maintenance.output.includes("Spec strokes") && maintenance.output.includes("Spec press check")
        edit.errors == "" && edit.output.includes("Spec strokes") && edit.output.includes("Spec press check")
    }
})

const ownMaintenanceRow = () => one("mantle.product.maintenance.AssetMaintenance", {assetId: "SPEC_SR_A2"})
// the terminal's asset calendar (AssetCalendar.xml events): a transition runs none of the screen's actions, so it finds the
// asset as the user itself; another organization's asset answers no events, the user's own its event
feature("the asset's calendar, tabs and maintenance open for the user's own asset and not another organization's", {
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
        system(() => {
            make("mantle.product.maintenance.AssetMaintenance", {
                assetMaintenanceId: "SPEC_SR_B1_MT",
                assetId: "SPEC_SR_B1",
                comments: "As entered"
            })
        })
        return asUser(STOCK, () => ({
            own: render("Asset/Asset/AssetCalendar/events", {assetId: "SPEC_SR_A2"}, "html"),
            other: render("Asset/Asset/AssetCalendar/events", {assetId: "SPEC_SR_B1"}, "html"),
            // the record's tabs that read by the asset's id: its movements, its holders
            otherTabs: ["DetailHistory", "AssetParties", "MoveAsset"].map(
                tab => render("Asset/Asset/" + tab, {assetId: "SPEC_SR_B1"}, "html").errors
            ),
            // a find screen's name after a transition does not pass for the find screen
            otherExtraPath: post("Asset/Asset/AssetDetail/updateMetadata/FindAsset", {
                assetId: "SPEC_SR_B1",
                assetName: "Renamed by another"
            }),
            ownTab: render("Asset/Asset/MoveAsset", {assetId: "SPEC_SR_A2"}, "html"),
            // a maintenance of the user's own asset, made and changed
            ownMaintenance: post("Asset/Asset/AssetMaintenance/FindAssetMaintenance/createAssetMaintenance", {
                assetId: "SPEC_SR_A2",
                statusId: "AsMntCreated",
                comments: "Oil"
            }),
            ownChange: post("Asset/Asset/AssetMaintenance/EditAssetMaintenance/updateAssetMaintenance", {
                assetId: "SPEC_SR_A2",
                assetMaintenanceId: ownMaintenanceRow().assetMaintenanceId,
                statusId: "AsMntInProcess",
                comments: "Oil and filter"
            }),
            // another asset's maintenance posted under the user's own asset
            otherMaintenance: post("Asset/Asset/AssetMaintenance/EditAssetMaintenance/updateAssetMaintenance", {
                assetId: "SPEC_SR_A2",
                assetMaintenanceId: "SPEC_SR_B1_MT",
                comments: "Changed"
            }),
            // on Find Asset the id is a find field, a part of one too
            find: render("Asset/Asset/FindAsset", {assetId: "SPEC_SR_A", assetId_op: "contains"}, "html")
        }))
    },
    then({own, other, otherTabs, otherExtraPath, ownTab, ownMaintenance, ownChange, otherMaintenance, find}) {
        own.output.includes("Spec booking SPEC_SR_A2")
        other.errors.includes("Asset not found") && !other.output.includes("Spec booking")
        otherTabs.every(errors => errors.includes("Asset not found"))
        otherExtraPath.includes("Asset not found")
        ownTab.errors == "" && ownTab.output.includes("Move Asset SPEC_SR_A2")
        ownMaintenance == "" && ownChange == ""
        ownMaintenanceRow().statusId == "AsMntInProcess" && ownMaintenanceRow().comments == "Oil and filter"
        otherMaintenance.includes("Maintenance not found")
        one("mantle.product.maintenance.AssetMaintenance", {assetMaintenanceId: "SPEC_SR_B1_MT"}).comments == "As entered"
        find.errors == ""
        // what an asset cost is for who reads product costs, which the Stock group does not
        !find.output.includes("Acquire Cost")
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
            const assets = rows("mantle.product.asset.Asset", {productId: "SPEC_SR_MV"})
            // the last one, into a container made at the location for it
            const packed = asUser(STOCK, () =>
                post("Asset/Asset/SelectAsset/moveProduct", {
                    facilityId: FACILITY,
                    locationSeqId: "PICK1",
                    productId: "SPEC_SR_MV",
                    quantity: "1",
                    toScanLocation: "BULK1",
                    createContainerId: "SPEC-SR-PLATE",
                    operationKey: "spec-sr-move-container"
                })
            )
            const container = rows("mantle.product.asset.Container", {serialNumber: "SPEC-SR-PLATE"})[0]
            return {
                first,
                again,
                assets,
                packed,
                inside: rows("mantle.product.asset.Asset", {containerId: container?.containerId || "none"}).length
            }
        },
        then({first, again, assets, packed, inside}) {
            first == "" && again == ""
            packed == "" && inside == 1
            assets
                .filter(a => a.locationSeqId == "BULK1")
                .reduce((sum, a) => sum + toDecimal(a.quantityOnHandTotal ?? 0).toNumber(), 0) == 4
            assets
                .filter(a => a.locationSeqId == "PICK1")
                .reduce((sum, a) => sum + toDecimal(a.quantityOnHandTotal ?? 0).toNumber(), 0) == 1
        }
    }
)

// the selected rows of Physical Inventory, Picklists and Production Runs (plan/impl-r2-stock.md): each acted on by Mantle with a
// result for each, the user's own record changed and another organization's refused (by Mantle, or not found as the user);
// a legacy run is refused by the screen, its status changed only on its page
function selected(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, Object.assign({keep: "{}"}, parameters), "post")
    const result = {
        errors: Array.from(out.errorMessages || []).join(" | "),
        messages: Array.from(ec.message.messages || []).join(" | ")
    }
    ec.message.clearAll()
    return result
}
feature("the selected counts, picklists and runs: own changed, another organization's and a legacy run refused", {
    when() {
        const ids = system(() => {
            const count = facilityId =>
                serve("mantle.product.InventoryCountServices.create#Count", {
                    facilityId,
                    assetIds: [facilityId == FACILITY ? "SPEC_SR_A2" : "SPEC_SR_B1"]
                }).physicalInventoryId
            const load = (facilityId, ownerPartyId = null) =>
                serve("mantle.work.ShipmentWorkServices.create#ShipmentLoadShip", {
                    facilityId,
                    ownerPartyId,
                    workEffortName: "Spec load",
                    estimatedStartDate: ec.user.nowTimestamp
                }).workEffortId
            const legacy = serve("mantle.work.ManufacturingServices.create#ProductionRun", {
                facilityId: FACILITY,
                ownerPartyId: ORG,
                workEffortName: "Spec legacy run"
            }).workEffortId
            return {
                ownCount: count(FACILITY),
                otherCount: count(OTHER_FACILITY),
                ownLoad: load(FACILITY),
                otherLoad: load(OTHER_FACILITY),
                heldLoad: load(FACILITY),
                // another organization's facility, with a shipment of the user's organization on it
                mixedLoad: load(OTHER_FACILITY),
                // the user's organization's own, at another's facility; and one to close
                ownedLoad: load(OTHER_FACILITY, ORG),
                closeLoad: load(FACILITY),
                legacy
            }
        })
        make("mantle.shipment.Shipment", {
            shipmentId: "SPEC_SR_MIXED",
            shipmentTypeEnumId: "ShpTpSales",
            statusId: "ShipScheduled",
            fromPartyId: ORG,
            toPartyId: "SPEC_SR_CUST",
            shipWorkEffortId: ids.mixedLoad
        })
        make("mantle.shipment.ShipmentRouteSegment", {
            shipmentId: "SPEC_SR_MIXED",
            shipmentRouteSegmentSeqId: "01",
            originFacilityId: FACILITY
        })
        // a picker of the other organization on that load, whom the user does not find
        make("mantle.party.Party", {partyId: "SPEC_SR_PICKER", partyTypeEnumId: "PtyPerson", ownerPartyId: OTHER})
        make("mantle.party.Person", {partyId: "SPEC_SR_PICKER", firstName: "Specpicker", lastName: "Other"})
        make("mantle.work.effort.WorkEffortParty", {
            workEffortId: ids.mixedLoad,
            partyId: "SPEC_SR_PICKER",
            roleTypeId: "Worker",
            fromDate: new Date(Date.now() - 60000)
        })
        // the production order the BOM feature above made from FIN's BOM, not any run with a BOM id (another feature's run names
        // an unreleased SPEC_SR_ANY, which reads as legacy, and in a full run the rows come in another order)
        const finBomId = one("mantle.product.bom.ProductBom", {productId: FIN})?.productBomId
        const order = finBomId
            ? rows("mantle.work.production.WorkEffortAndProduction", {productBomId: finBomId}).find(
                  row => row.purposeEnumId == "WepProductionRun"
              )
            : null
        const counts = asUser(STOCK, () =>
            selected("Asset/PhysicalInventory/FindPhysicalInventory/actOnSelected", {
                selectedPhysicalInventoryIds: ids.ownCount + "," + ids.otherCount,
                selectedAction: "start"
            })
        )
        const loads = asUser(STOCK, () =>
            selected("Shipping/Picklist/FindPicklist/actOnSelected", {
                selectedPicklistIds: ids.ownLoad + "," + ids.otherLoad,
                selectedAction: "start"
            })
        )
        // the picklists the user sees (STK-UI-012, STK-UI-013): the list and its queue counts, a picklist with no shipment among
        // them; and by id, on its screens (the print's too) and their transitions, a row's id of a list posted whole too
        const picklists = asUser(STOCK, () => ({
            find: render("Shipping/Picklist/FindPicklist", {quickFilter: "Spec load"}, "html"),
            mixed: render("Shipping/Picklist/PicklistDetail", {workEffortId: ids.mixedLoad}, "html"),
            other: ["PicklistDetail", "AddShipment", "ShipmentLoadPick"].map(
                name => render("Shipping/Picklist/" + name, {workEffortId: ids.otherLoad}, "html").errors
            ),
            otherClose: post("Shipping/Picklist/PicklistDetail/closeShipmentLoadShip", {workEffortId: ids.otherLoad}),
            // the find screen's name after the transition does not pass for the find screen
            otherExtraPath: post("Shipping/Picklist/PicklistDetail/closeShipmentLoadShip/FindPicklist", {
                workEffortId: ids.otherLoad
            }),
            otherRow: post("Shipping/Picklist/AddShipment/addShipmentToLoad", {
                _isMulti: "true",
                workEffortId: ids.heldLoad,
                workEffortId_0: ids.otherLoad,
                shipmentId_0: "SPEC_SR_MIXED"
            }),
            // seen by its shipment, changed only by who may change its facility's loads
            mixedClose: post("Shipping/Picklist/PicklistDetail/closeShipmentLoadShip", {workEffortId: ids.mixedLoad}),
            ownClose: post("Shipping/Picklist/PicklistDetail/closeShipmentLoadShip", {workEffortId: ids.closeLoad})
        }))
        // a user without SHIPMENT_LOAD_EDIT (Make's) is refused a picklist's start
        const nonHolder = asUser(MAKE, () =>
            selected("Shipping/Picklist/FindPicklist/actOnSelected", {selectedPicklistIds: ids.heldLoad, selectedAction: "start"})
        )
        const runs = asUser(MAKE, () =>
            selected("Manufacturing/Run/FindRun/actOnSelected", {
                selectedRunIds: order?.workEffortId + "," + ids.legacy,
                selectedAction: "cancel",
                reason: "Spec cancel",
                operationKey: "spec-sr-runs"
            })
        )
        const status = (entity, key, id) => one(entity, {[key]: id})?.statusId
        return {
            ids,
            order,
            counts,
            loads,
            picklists,
            closed: [ids.mixedLoad, ids.closeLoad].map(id => status("mantle.work.effort.WorkEffort", "workEffortId", id)),
            listed: [ids.ownLoad, ids.otherLoad, ids.heldLoad, ids.mixedLoad, ids.ownedLoad].filter(id =>
                picklists.find.output.includes("workEffortId=" + id)
            ),
            mixedShipment: one("mantle.shipment.Shipment", {shipmentId: "SPEC_SR_MIXED"}),
            nonHolder,
            runs,
            ownCount: status("mantle.product.asset.PhysicalInventory", "physicalInventoryId", ids.ownCount),
            otherCount: status("mantle.product.asset.PhysicalInventory", "physicalInventoryId", ids.otherCount),
            ownLoad: status("mantle.work.effort.WorkEffort", "workEffortId", ids.ownLoad),
            otherLoad: status("mantle.work.effort.WorkEffort", "workEffortId", ids.otherLoad),
            heldLoad: status("mantle.work.effort.WorkEffort", "workEffortId", ids.heldLoad),
            orderStatus: status("mantle.work.effort.WorkEffort", "workEffortId", order?.workEffortId),
            legacyStatus: status("mantle.work.effort.WorkEffort", "workEffortId", ids.legacy)
        }
    },
    then({
        ids,
        order,
        counts,
        loads,
        picklists,
        listed,
        closed,
        mixedShipment,
        nonHolder,
        runs,
        ownCount,
        otherCount,
        ownLoad,
        otherLoad,
        heldLoad,
        orderStatus,
        legacyStatus
    }) {
        counts.errors == "" && counts.messages.includes(`Count ${ids.ownCount} started`)
        counts.messages.includes(`Count ${ids.otherCount} not started`)
        ownCount == "PIInProgress" && otherCount == "PIInPlanning"
        loads.errors == "" && loads.messages.includes(`Picklist ${ids.ownLoad} started`)
        loads.messages.includes(`Picklist ${ids.otherLoad} not started`)
        ownLoad == "WeInProgress" && otherLoad == "WeInPlanning"
        picklists.find.errors == "" && !picklists.find.output.includes("Error rendering")
        listed.join() == [ids.ownLoad, ids.heldLoad, ids.mixedLoad, ids.ownedLoad].join()
        picklists.find.output.includes("Planned 4") && picklists.find.output.includes("In progress 1")
        picklists.mixed.errors == "" && !picklists.mixed.output.includes("Error rendering")
        picklists.mixed.output.includes("SPEC_SR_MIXED")
        // its people are counted where the user does not find them
        picklists.mixed.output.includes("1 more of the warehouse not shown") && !picklists.mixed.output.includes("Specpicker")
        picklists.other.every(errors => errors.includes("Picklist not found"))
        picklists.otherClose.includes("Picklist not found") && picklists.otherRow.includes("Picklist not found")
        picklists.otherExtraPath.includes("Picklist not found")
        mixedShipment.shipWorkEffortId == ids.mixedLoad
        picklists.mixedClose != "" && picklists.ownClose == ""
        closed.join() == "WeInPlanning,WeCancelled"
        heldLoad == "WeInPlanning" &&
            (nonHolder.errors != "" || nonHolder.messages.includes(`Picklist ${ids.heldLoad} not started`))
        !!order && runs.errors == "" && runs.messages.includes(`Run ${order.workEffortId} cancelled`)
        runs.messages.includes(`Run ${ids.legacy} not cancelled: a legacy run`)
        orderStatus == "WeCancelled" && legacyStatus == "WeInPlanning"
    }
})

const COUNTS = "mantle.product.InventoryCountServices.",
    COUNT_PAGE = "Asset/PhysicalInventory/EditPhysicalInventory",
    COUNT_LINE = "mantle.product.asset.PhysicalInventoryCount"
const countLine = (physicalInventoryId, assetId) => one(COUNT_LINE, {physicalInventoryId, assetId})
const recordCount = (physicalInventoryId, assetId, quantity) =>
    serve(COUNTS + "record#CountLine", {
        physicalInventoryId,
        physicalInventoryCountId: countLine(physicalInventoryId, assetId).physicalInventoryCountId,
        quantity
    })
// a submitted count of 5 in stock of each asset, with what was counted: {assetId: quantity}
function submittedCount(productId, counted) {
    return system(() => {
        make("mantle.product.Product", {
            productId,
            productName: "Stock spec counted",
            productTypeEnumId: "PtAsset",
            assetTypeEnumId: "AstTpInventory",
            amountUomId: "OTH_ea",
            ownerPartyId: ORG
        })
        for (const assetId of Object.keys(counted)) {
            // by a movement, which the balance at the count's time is made from
            stock(assetId, ORG, FACILITY, productId, 0)
            make("mantle.product.asset.AssetDetail", {
                assetId,
                effectiveDate: since,
                quantityOnHandDiff: 5,
                availableToPromiseDiff: 5
            })
        }
        const {physicalInventoryId} = serve(COUNTS + "create#Count", {facilityId: FACILITY, assetIds: Object.keys(counted)})
        serve(COUNTS + "start#Count", {physicalInventoryId})
        for (const [assetId, quantity] of Object.entries(counted)) recordCount(physicalInventoryId, assetId, quantity)
        serve(COUNTS + "submit#Count", {physicalInventoryId})
        return physicalInventoryId
    })
}
const onHandOf = assetIds =>
    assetIds.map(assetId => toDecimal(one("mantle.product.asset.Asset", {assetId}).quantityOnHandTotal).toNumber()).join()

// a submitted count on its page (template/product/CountPosting.js over review#Count and post#Count): reviewed, then posted at
// the version of the review the page showed, by who may adjust stock; stock moved since is named and stays in conflict
feature("a count is posted from its page: not at an older review, stock moved since is named, the rest is corrected once", {
    when() {
        const PRODUCT = "SPEC_SR_CNT",
            ASSETS = ["SPEC_SR_K1", "SPEC_SR_K2", "SPEC_SR_K3", "SPEC_SR_K4"]
        // one less than the records, two more, and twice as they say
        const physicalInventoryId = submittedCount(PRODUCT, {SPEC_SR_K1: 4, SPEC_SR_K2: 7, SPEC_SR_K3: 5, SPEC_SR_K4: 5})
        const count = () => one("mantle.product.asset.PhysicalInventoryAndCount", {physicalInventoryId})
        const receive = assetId =>
            serve("mantle.product.AssetServices.change#AssetQuantity", {assetId, quantityDiff: 1, productId: PRODUCT})
        const postAs = (userId, operationKey, reviewVersion) =>
            asUser(userId, () => selected(COUNT_PAGE + "/postCount", {physicalInventoryId, operationKey, reviewVersion}))

        const early = postAs(STOCK, "spec-sr-count-0", count().reviewVersion || 0)
        const reviewed = asUser(STOCK, () => selected(COUNT_PAGE + "/reviewCount", {physicalInventoryId}))
        const shown = count().reviewVersion
        // one is received at the fourth place before the second review
        receive("SPEC_SR_K4")
        const again = asUser(STOCK, () => selected(COUNT_PAGE + "/reviewCount", {physicalInventoryId}))
        const stale = postAs(STOCK, "spec-sr-count-1", shown)
        const notAllowed = postAs(MAKE, "spec-sr-count-2", count().reviewVersion)
        const before = onHandOf(ASSETS)
        const screen = asUser(STOCK, () => render(COUNT_PAGE, {physicalInventoryId}, "qvt"))
        // one is received at the second place after the review
        receive("SPEC_SR_K2")
        const version = count().reviewVersion
        const posted = postAs(STOCK, "spec-sr-count-3", version)
        const twice = postAs(STOCK, "spec-sr-count-3", version)
        return {
            early,
            reviewed,
            again,
            stale,
            notAllowed,
            before,
            screen,
            posted,
            twice,
            after: onHandOf(ASSETS),
            statusId: count().statusId,
            lines: rows(COUNT_LINE, {physicalInventoryId})
                .sort((a, b) => (a.assetId < b.assetId ? -1 : 1))
                .map(line => line.statusId)
                .join()
        }
    },
    then({early, reviewed, again, stale, notAllowed, before, screen, posted, twice, after, statusId, lines}) {
        early.errors.includes("COUNT_NOT_REVIEWED")
        reviewed.errors == "" && reviewed.messages.includes("Lines approved: 4")
        again.errors == ""
        stale.errors == "" && stale.messages.includes("Nothing was posted: this count was reviewed again")
        notAllowed.errors != ""
        before == "5,5,5,6"
        screen.errors == "" && !screen.output.includes("Error rendering")
        screen.output.includes("Stock spec counted") && screen.output.includes("Approved lines, which correct the stock once each: 3")
        // what the reviewer checks: the variance of the line counted one short
        screen.output.search(/>\s*-1\s*</) >= 0
        // and what moved at the fourth place, with the way to resolve it
        screen.output.includes("ResolveLine") && screen.output.includes("Count it again")
        screen.output.search(/Moved since the snapshot: [^<"]*\+1 /) >= 0
        posted.errors == "" && posted.messages.includes("Stock lines posted: 2")
        posted.messages.includes("Asset SPEC_SR_K2 not posted")
        !posted.messages.includes("STOCK_MOVED")
        twice.errors == "" && twice.messages.includes("Stock lines posted already: 2")
        after == "4,6,5,6"
        lines == "PicPosted,PicConflict,PicPosted,PicConflict"
        // the lines in conflict keep the count open
        statusId == "PIInValidation"
    }
})

// the lines in conflict on that page (resolve#CountConflict and recount#Count): one of a lot, whose variance is carried on top of
// what moved; one in a container put elsewhere, which can only be counted again; one counted again with every other
feature("a count's lines in conflict are carried for a reason or counted again, and who comes late changes nothing", {
    when() {
        const [LOT, BIN, OPEN] = ["SPEC_SR_Q1", "SPEC_SR_Q2", "SPEC_SR_Q3"],
            ASSETS = [LOT, BIN, OPEN]
        make("mantle.product.asset.Lot", {lotId: "SPEC_SR_QLOT", lotNumber: "Q-1"})
        make("mantle.product.asset.Container", {
            containerId: "SPEC_SR_QBIN",
            containerTypeEnumId: "CtBinShelf",
            facilityId: FACILITY,
            locationSeqId: "PICK1"
        })
        const physicalInventoryId = submittedCount("SPEC_SR_CNQ", {[LOT]: 7, [BIN]: 5, [OPEN]: 4})
        const moved = assetId =>
            serve("mantle.product.AssetServices.change#AssetQuantity", {assetId, quantityDiff: 1, productId: "SPEC_SR_CNQ"})
        const status = () => one("mantle.product.asset.PhysicalInventoryAndCount", {physicalInventoryId}).statusId
        const statuses = () => ASSETS.map(assetId => countLine(physicalInventoryId, assetId).statusId).join()
        const submit = (userId, transition, values) =>
            asUser(userId, () => selected(COUNT_PAGE + "/" + transition, Object.assign({physicalInventoryId}, values)))
        const resolve = (userId, assetId, values) =>
            submit(userId, "resolveLine", {
                physicalInventoryCountId: countLine(physicalInventoryId, assetId).physicalInventoryCountId,
                ...values
            })
        const carry = {resolution: "carry", varianceReasonEnumId: "InVrFound"}
        const reviewAndPost = operationKey => {
            const review = submit(STOCK, "reviewCount")
            const {reviewVersion} = one("mantle.product.asset.PhysicalInventoryAndCount", {physicalInventoryId})
            return {review, post: submit(STOCK, "postCount", {operationKey, reviewVersion})}
        }

        system(() => {
            serve("update#mantle.product.asset.Asset", {assetId: LOT, lotId: "SPEC_SR_QLOT"})
            serve("update#mantle.product.asset.Asset", {assetId: BIN, containerId: "SPEC_SR_QBIN"})
        })
        moved(LOT)
        moved(OPEN)
        submit(STOCK, "reviewCount")
        const reviewed = statuses()
        const noReason = resolve(STOCK, LOT, {resolution: "carry"})
        const notAllowed = resolve(MAKE, LOT, carry)
        const binCarried = resolve(STOCK, BIN, carry)
        const refused = statuses()
        const carried = resolve(STOCK, LOT, carry)
        const lateLine = resolve(STOCK, LOT, {resolution: "recount"})
        const resolved = statuses()
        // posted first, so the line sent back below leaves a posted one as it is
        const first = submit(STOCK, "postCount", {
            operationKey: "spec-sr-resolve-1",
            reviewVersion: one("mantle.product.asset.PhysicalInventoryAndCount", {physicalInventoryId}).reviewVersion
        })
        const binAgain = resolve(STOCK, BIN, {resolution: "recount"})
        const counting = {status: status(), lines: statuses(), containerId: countLine(physicalInventoryId, BIN).containerId}
        const lateCount = resolve(STOCK, OPEN, carry)
        const recountWhileCounting = submit(STOCK, "recountLines")
        // somebody else counts it where it is now
        system(() => {
            recordCount(physicalInventoryId, BIN, 5)
            serve(COUNTS + "submit#Count", {physicalInventoryId})
        })
        const recounted = submit(STOCK, "recountLines")
        const sentBack = {status: status(), lines: statuses()}
        system(() => {
            recordCount(physicalInventoryId, OPEN, 6)
            serve(COUNTS + "submit#Count", {physicalInventoryId})
        })
        const last = reviewAndPost("spec-sr-resolve-2")
        const complete = {status: status(), lines: statuses(), onHand: onHandOf(ASSETS)}
        const lateComplete = resolve(STOCK, OPEN, carry)
        // the lines of the finished count stay to read, with nothing to do on them
        const finished = asUser(STOCK, () => {
            const count = one("mantle.product.asset.PhysicalInventoryAndCount", {physicalInventoryId})
            const {lines, toResolve} = system(() =>
                ec.resource.script("component://mr-marble/template/product/CountPosting.js").finishedOf(count)
            )
            return {counted: lines.map(line => Number(line.quantityOnHand)).join(), toDo: lines.some(line => line.mayResolve) || toResolve}
        })
        return {
            reviewed,
            noReason,
            notAllowed,
            binCarried,
            refused,
            carried,
            lateLine,
            resolved,
            first,
            binAgain,
            counting,
            lateCount,
            recountWhileCounting,
            recounted,
            sentBack,
            last,
            complete,
            lateComplete,
            finished
        }
    },
    then(r) {
        r.reviewed == "PicConflict,PicConflict,PicConflict"
        r.noReason.errors == "Give the reason for carrying the variance"
        r.notAllowed.errors != ""
        r.binCarried.errors.includes("MOVED_RECOUNT")
        r.refused == r.reviewed
        r.carried.errors == "" && r.carried.messages.includes("Variance carried forward")
        r.lateLine.errors == "" && r.lateLine.messages.includes("this line was resolved meanwhile")
        r.resolved == "PicApproved,PicConflict,PicConflict"
        r.first.errors == "" && r.first.messages.includes("Stock lines posted: 1")
        r.binAgain.errors == "" && r.binAgain.messages.includes("goes back to be counted again")
        r.counting.status == "PIInProgress" && r.counting.lines == "PicPosted,PicOpen,PicConflict"
        r.counting.containerId == "SPEC_SR_QBIN"
        r.lateCount.errors == "" && r.lateCount.messages.includes("this count is no longer in review")
        r.recountWhileCounting.errors == "" && r.recountWhileCounting.messages.includes("this count is no longer in review")
        r.recounted.errors == "" && r.recounted.messages.includes("Lines that go back to be counted again: 1")
        r.sentBack.status == "PIInProgress" && r.sentBack.lines == "PicPosted,PicCounted,PicOpen"
        r.last.review.errors == "" && r.last.post.errors == ""
        // the lot's variance of two on top of the one received; the last counted as the records say now
        r.complete.status == "PIComplete" && r.complete.onHand == "8,5,6"
        r.complete.lines == "PicPosted,PicPosted,PicPosted"
        r.lateComplete.errors == "" && r.lateComplete.messages.includes("this count is no longer in review")
        r.finished.counted.split(",").length == 3 && !r.finished.toDo
    }
})

// what was counted, entered on the count's own page (template/product/CountEntry.js over record#CountLine), from the list of the
// counts due that the notice opens (CountsDue)
feature("a count that is due is started once, entered line by line, blind, and submitted with what is still open", {
    when() {
        const PAGE = "Asset/PhysicalInventory/CountEntry",
            PLACE = "COUNT1",
            PRODUCT = "SPEC_SR_CNE",
            // the last by an id of digits alone, as Mantle's own are
            ASSETS = ["SPEC_SR_E1", "SPEC_SR_E2", "SPEC_SR_E3", "SPEC_SR_E4", "947361"]
        const {countScheduleId} = system(() => {
            make("mantle.product.Product", {
                productId: PRODUCT,
                productName: "Stock spec entered",
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            make("mantle.facility.FacilityLocation", {facilityId: FACILITY, locationSeqId: PLACE, locationTypeEnumId: "FltPick"})
            for (const assetId of ASSETS) {
                stock(assetId, ORG, FACILITY, PRODUCT, 4321)
                serve("update#mantle.product.asset.Asset", {assetId, locationSeqId: PLACE})
            }
            return make("mantle.facility.CountSchedule", {
                organizationPartyId: ORG,
                facilityId: FACILITY,
                locationSeqId: PLACE,
                scheduleKindEnumId: "CskPeriodic",
                frequencyDays: 30,
                countModeEnumId: "CntModeCycle",
                isBlind: "Y",
                fromDate: since
            })
        })
        const due = asUser(STOCK, () => render("Asset/PhysicalInventory/CountsDue", {facilityId: FACILITY}, "qvt"))
        const start = () =>
            asUser(STOCK, () =>
                selected("Asset/PhysicalInventory/CountsDue/startDue", {
                    facilityId: FACILITY,
                    itemType: "location",
                    locationSeqId: PLACE,
                    countScheduleId
                })
            )
        const started = [start(), start()]
        const counts = rows("mantle.product.asset.PhysicalInventoryAndCount", {facilityId: FACILITY, scopeLocationSeqId: PLACE})
        const {physicalInventoryId} = counts[0]
        const line = assetId => countLine(physicalInventoryId, assetId)
        const act = (transition, values) =>
            asUser(STOCK, () => selected(PAGE + "/" + transition, Object.assign({physicalInventoryId}, values)))
        const enter = (transition, assetId, values) =>
            act(
                transition,
                Object.assign({physicalInventoryCountId: line(assetId).physicalInventoryCountId, seenState: "PicOpen|"}, values)
            )
        const page = asUser(STOCK, () => render(PAGE, {physicalInventoryId}, "qvt"))

        const [ONE, TWO, THREE, FOUR, FIVE] = ASSETS
        const blank = enter("recordLine", ONE, {quantity: ""})
        // what is typed or scanned where the number goes: a comma where a point is the sign, codes, an id of digits, and nothing known
        const typed = ["1,5", ONE, FIVE, "SPEC_SR_NOTHING"].map(quantity => enter("recordLine", FOUR, {quantity}))
        const notANumber = line(FOUR).statusId
        // as many digits as a barcode has, which nothing is known by, and the same said to be a quantity
        const digits = ["12345678", "12345678.0"].map(quantity => enter("recordLine", FIVE, {quantity}))
        const localized = asUser(STOCK, () => {
            ec.user.setLocale("de-DE")
            try {
                return ["1.234", "2,125"].map(quantity =>
                    selected(PAGE + "/recordLine", {
                        physicalInventoryId,
                        physicalInventoryCountId: line(ONE).physicalInventoryCountId,
                        quantity
                    })
                )
            } finally {
                ec.user.setLocale("en-US")
            }
        })
        const zero = enter("recordLine", TWO, {quantity: "0"})
        const noReason = enter("skipLine", THREE, {})
        const skipped = enter("skipLine", THREE, {skipReasonEnumId: "CntSkNoAccess"})
        // entered by somebody else since the page was read
        system(() => recordCount(physicalInventoryId, TWO, 9))
        const meanwhile = enter("recordLine", TWO, {quantity: "7"})
        // and one of somebody else's that the page showed, corrected
        system(() => recordCount(physicalInventoryId, TWO, 9))
        const module = "component://mr-marble/template/product/CountEntry.js"
        const inAsset = run =>
            asUser(STOCK, () => ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Asset.xml", run))
        const {seenState} = inAsset(
            () => ec.resource.script(module).entryOf({physicalInventoryId, lineId: line(TWO).physicalInventoryCountId}).line
        )
        const corrected = enter("recordLine", TWO, {quantity: "8", seenState})
        // counted again by them since the page showed it: counted then and now, at another time
        system(() => recordCount(physicalInventoryId, TWO, 9))
        const again = enter("recordLine", TWO, {quantity: "8", seenState})
        // found by somebody else before
        serve(COUNTS + "record#CountLine", {physicalInventoryId, productId: RM, locationSeqId: PLACE, quantity: 4})
        const found = act("addFoundStock", {productId: RM, foundLocationSeqId: PLACE, quantity: "3"})
        const onTheList = act("addFoundStock", {productId: PRODUCT, foundLocationSeqId: PLACE, quantity: "3"})
        // a scan: a line by its asset, the lines of a location, stock that is no line of the count
        const scan = scanText =>
            inAsset(() =>
                ec.resource
                    .script(module)
                    .matchesOf({physicalInventoryId, scanText})
                    .map(match => match.identityType + ":" + match.id)
                    .join()
            )
        const scans = [ONE, PLACE, FIN, "SPEC_SR_NOTHING"].map(scan)
        const entered = rows(COUNT_LINE, {physicalInventoryId})
            .map(row =>
                [row.assetId || "found " + row.productId, row.statusId, toDecimal(row.quantityOnHand ?? -1).toNumber()].join(" ")
            )
            .sort()
        const submitted = act("submitCount")
        // a planned count is started from its own page
        const planned = serve(COUNTS + "create#Count", {facilityId: FACILITY, assetIds: ["SPEC_SR_A1"]}).physicalInventoryId
        const plannedStart = asUser(STOCK, () => selected(PAGE + "/startCount", {physicalInventoryId: planned}))
        return {
            due,
            started,
            counts,
            page,
            blank,
            typed,
            notANumber,
            digits,
            localized,
            zero,
            noReason,
            skipped,
            meanwhile,
            corrected,
            again,
            found,
            onTheList,
            scans,
            lineId: line(ONE).physicalInventoryCountId,
            entered,
            submitted,
            plannedStart:
                plannedStart.errors + one("mantle.product.asset.PhysicalInventory", {physicalInventoryId: planned}).statusId,
            statusId: one("mantle.product.asset.PhysicalInventory", {physicalInventoryId}).statusId
        }
    },
    then(r) {
        r.due.errors == "" && !r.due.output.includes("Error rendering")
        r.due.output.includes("Location COUNT1") && r.due.output.includes("Count every few days")
        r.started.every(({errors}) => errors == "")
        r.counts.length == 1 && r.counts[0].isBlind == "Y"
        r.page.errors == "" && !r.page.output.includes("Error rendering")
        r.page.output.includes("5 of 5 lines still open") && r.page.output.includes("Stock spec entered")
        // a blind count: nothing of what the records say
        !/4,?321/.test(r.page.output)
        r.blank.errors.includes("Enter the quantity counted")
        r.typed[0].errors.includes("its decimals as in 1.5")
        r.typed[1].errors == "" && r.typed[1].messages.includes("SPEC_SR_E1 was read as a scan: nothing was entered")
        r.typed[2].errors == "" && r.typed[2].messages.includes("To enter it as a quantity, write 947361.0")
        r.typed[3].errors.includes("nothing in this count has that code")
        r.notANumber == "PicOpen"
        r.digits[0].errors.includes("may be a scan") && r.digits[0].errors.includes("write 12345678.0")
        r.digits[1].errors == "" && r.digits[1].messages == ""
        r.localized[0].errors.includes("1,5") && r.localized[1].errors == ""
        r.zero.errors == "" && r.zero.messages == ""
        r.noReason.errors.includes("Give the reason") && r.skipped.errors == ""
        r.meanwhile.errors == "" && r.meanwhile.messages.includes("your entry replaces theirs")
        r.corrected.errors == "" && r.corrected.messages == ""
        r.again.errors == "" && r.again.messages.includes("your entry replaces theirs")
        r.found.errors == "" && r.found.messages.includes("your entry replaces theirs")
        r.onTheList.errors == "" && r.onTheList.messages.includes("This stock is a line of the count")
        r.scans.join(" | ") == `line:${r.lineId} | location:COUNT1 | found:${FIN} | `
        r.entered.join("; ") ==
            `947361 PicCounted 12345678; SPEC_SR_E1 PicCounted 2.125; SPEC_SR_E2 PicCounted 8; SPEC_SR_E3 PicSkipped -1; SPEC_SR_E4 PicOpen -1; found ${RM} PicCounted 3`
        r.submitted.errors == "" && r.submitted.messages.includes("submitted for review")
        r.statusId == "PIInValidation"
        r.plannedStart == "PIInProgress"
    }
})

feature("Set Shipped advances a supplier return after its stock was issued and keeps the entered date", {
    when() {
        const returnId = "SPEC_SR_RETURN",
            shipmentId = "SPEC_SR_RETURN_SHIP",
            shipmentItemSourceId = "SPEC_SR_RETURN_SRC"
        const returnItemSeqId = "01",
            actualStartDate = "2025-01-15T12:00:00Z"
        make("mantle.order.return.ReturnHeader", {
            returnId,
            statusId: "ReturnApproved",
            customerPartyId: ORG,
            vendorPartyId: "SPEC_SR_CUST",
            facilityId: FACILITY,
            currencyUomId: "USD"
        })
        make("mantle.order.return.ReturnItem", {
            returnId,
            returnItemSeqId,
            statusId: "ReturnApproved",
            productId: RM,
            returnQuantity: 1
        })
        make("mantle.shipment.Shipment", {
            shipmentId,
            shipmentTypeEnumId: "ShpTpPurchaseReturn",
            statusId: "ShipPacked",
            fromPartyId: ORG,
            toPartyId: "SPEC_SR_CUST"
        })
        make("mantle.shipment.ShipmentRouteSegment", {shipmentId, shipmentRouteSegmentSeqId: "01", originFacilityId: FACILITY})
        make("mantle.shipment.ShipmentItem", {shipmentId, productId: RM, quantity: 1})
        make("mantle.shipment.ShipmentItemSource", {
            shipmentItemSourceId,
            shipmentId,
            productId: RM,
            returnId,
            returnItemSeqId,
            quantity: 1
        })
        const ship = () =>
            asUser(STOCK, () =>
                post("Shipment/ShipmentDetail/shipShipment", {
                    shipmentId,
                    actualStartDate,
                    operationKey: "spec-sr-ship-return"
                })
            )
        const beforeIssue = ship()
        const beforeShipment = one("mantle.shipment.Shipment", {shipmentId})
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: "SPEC_SR_RETURN_ISS",
            assetId: "SPEC_SR_A2",
            productId: RM,
            shipmentId,
            shipmentItemSourceId,
            returnId,
            returnItemSeqId,
            facilityId: FACILITY,
            quantity: 1
        })
        const shipped = ship(),
            repeat = ship()
        return {
            beforeIssue,
            beforeStatus: beforeShipment.statusId,
            shipped,
            repeat,
            shipment: one("mantle.shipment.Shipment", {shipmentId}),
            header: one("mantle.order.return.ReturnHeader", {returnId}),
            line: one("mantle.order.return.ReturnItem", {returnId, returnItemSeqId}),
            route: one("mantle.shipment.ShipmentRouteSegment", {shipmentId, shipmentRouteSegmentSeqId: "01"})
        }
    },
    then({beforeIssue, beforeStatus, shipped, repeat, shipment, header, line, route}) {
        beforeIssue.includes("OUTSTANDING") && beforeStatus == "ShipPacked"
        shipped == "" && repeat == ""
        shipment.statusId == "ShipShipped" && header.statusId == "ReturnShipped" && line.statusId == "ReturnShipped"
        ec.l10n.format(route.actualStartDate, "yyyy-MM-dd HH:mm:ss", null, "UTC") == "2025-01-15 12:00:00"
    }
})

// an outgoing shipment's lines on Shipment Detail (plan/impl-r2-stock.md): one line a product with what is packed and left, the
// header's fields as text with Edit; rendered once in tui (ReceivePurchase renders a receipt's in qvt; the screen has terminal
// texts of its own)
feature("Shipment Detail lists an outgoing shipment's lines with what is packed and left", {
    when() {
        system(() => {
            make("mantle.shipment.Shipment", {
                shipmentId: "SPEC_SR_OUT",
                shipmentTypeEnumId: "ShpTpSales",
                statusId: "ShipPicked",
                fromPartyId: ORG,
                toPartyId: "SPEC_SR_CUST",
                otherPartyOrderId: "SPEC-PO-77"
            })
            // the customer's shipping address, drawn by the screen's terminal text (ContactInfo.tui.fancy)
            make("mantle.party.contact.ContactMech", {contactMechId: "SPEC_SR_ADDR", contactMechTypeEnumId: "CmtPostalAddress"})
            make("mantle.party.contact.PostalAddress", {
                contactMechId: "SPEC_SR_ADDR",
                toName: "Spec Receiving Dock",
                address1: "12 Spec Street",
                city: "Springfield",
                postalCode: "12345"
            })
            make("mantle.party.contact.PartyContactMech", {
                partyId: "SPEC_SR_CUST",
                contactMechId: "SPEC_SR_ADDR",
                contactMechPurposeId: "PostalShippingDest",
                fromDate: since
            })
            make("mantle.shipment.ShipmentRouteSegment", {
                shipmentId: "SPEC_SR_OUT",
                shipmentRouteSegmentSeqId: "01",
                originFacilityId: FACILITY,
                destPostalContactMechId: "SPEC_SR_ADDR"
            })
            make("mantle.shipment.ShipmentItem", {shipmentId: "SPEC_SR_OUT", productId: FIN, quantity: 3})
            make("mantle.shipment.ShipmentItemSource", {
                shipmentItemSourceId: "SPEC_SR_OUT_S1",
                shipmentId: "SPEC_SR_OUT",
                productId: FIN,
                quantity: 3
            })
            make("mantle.shipment.ShipmentPackage", {shipmentId: "SPEC_SR_OUT", shipmentPackageSeqId: "01"})
            make("mantle.shipment.ShipmentPackageRouteSeg", {
                shipmentId: "SPEC_SR_OUT",
                shipmentPackageSeqId: "01",
                shipmentRouteSegmentSeqId: "01",
                trackingCode: "SPECTRACK1",
                // as record#PackageDelivery keeps a delivery recorded by hand (StockTierC)
                trackingStatusEnumId: "ShTsDelivered",
                trackingStatusDate: "2025-01-15T12:00:00Z",
                deliveryRecipientName: "Spec dock clerk",
                deliveryNote: "Signed slip on file"
            })
            // a label it had before, refunded
            make("mantle.shipment.ShipmentPackageLabel", {
                shipmentPackageLabelId: "SPEC_SR_LABEL",
                shipmentId: "SPEC_SR_OUT",
                shipmentPackageSeqId: "01",
                shipmentRouteSegmentSeqId: "01",
                isReturnLabel: "N",
                statusId: "SplRefunded",
                trackingCode: "SPECTRACK0",
                issuedDate: "2025-01-10T12:00:00Z",
                removedDate: "2025-01-11T12:00:00Z"
            })
            // a package with no delivery recorded
            make("mantle.shipment.ShipmentPackage", {shipmentId: "SPEC_SR_OUT", shipmentPackageSeqId: "02"})
            make("mantle.shipment.ShipmentPackageRouteSeg", {
                shipmentId: "SPEC_SR_OUT",
                shipmentPackageSeqId: "02",
                shipmentRouteSegmentSeqId: "01",
                trackingCode: "SPECTRACK2"
            })
        })
        return asUser(STOCK, () => {
            // the package weighed on Pack Shipment: its message names the unit (lb), not its id (WT_lb)
            ec.screen.makeTest().rootScreen(webroot).render(
                "apps/marble/Shipping/PackShipment/PackSummary/editPackage",
                {
                    shipmentId: "SPEC_SR_OUT",
                    shipmentPackageSeqId: "01",
                    packageAction: "update",
                    operationKey: "spec-sr-weigh",
                    weight: "3",
                    weightUomId: "WT_lb"
                },
                "post"
            )
            const weighed = Array.from(ec.message.messages || []).join(" | ")
            ec.message.clearAll()
            // with no box there is no weight to calculate: the page is told the one entered
            const told = ec.screen.makeTest().rootScreen(webroot).render(
                "apps/marble/Shipping/PackShipment/PackSummary/getPackageWeight",
                {shipmentId: "SPEC_SR_OUT", shipmentPackageSeqId: "01"},
                "post"
            ).output
            ec.message.clearAll()
            // a pick line's row knows its product: no scan is looked up (Mantle's pick then answers for the shipment, picked
            // already); the scan row without a scan asks for one
            const rowPick = post("Shipment/ShipmentDetail/pickLine", {
                shipmentId: "SPEC_SR_OUT",
                shipmentItemSourceId: "SPEC_SR_OUT_S1",
                quantity: "3",
                operationKey: "spec-sr-pick-row"
            })
            const scanPick = post("Shipment/ShipmentDetail/pickLine", {
                shipmentId: "SPEC_SR_OUT",
                operationKey: "spec-sr-pick-scan"
            })
            ec.message.clearAll()
            return Object.assign(render("Shipment/ShipmentDetail", {shipmentId: "SPEC_SR_OUT"}, "tui"), {
                weighed,
                told,
                rowPick,
                scanPick,
                packages: render("Shipment/ShipmentPackages", {shipmentId: "SPEC_SR_OUT"}, "tui")
            })
        })
    },
    then({output, errors, weighed, told, packages, rowPick, scanPick}) {
        weighed.includes("Package 01: 3 lb")
        told == "3.0"
        !rowPick.includes("ID Value") && !rowPick.includes("cannot be empty")
        scanPick.includes("Scan the product to pick")
        // the Packages tab's package details: label and value on a line, three a row (round 2's validation)
        packages.errors == "" && packages.output.includes("PackageInfo") && packages.output.includes("SPECTRACK1")
        // who received the package whose delivery was recorded by hand, when and the note; nothing on the other package
        packages.output.includes("Spec dock clerk") && packages.output.includes("Signed slip on file")
        packages.output.includes("2025-01-15")
        // the label the first package had before, on that package alone
        packages.output.split("SPECTRACK0").length == 2 && packages.output.includes("Refunded")
        packages.output.includes("SPECTRACK2") && packages.output.split("Received by").length == 2
        errors == ""
        output.includes("Lines 1")
        output.includes("Stock spec " + FIN)
        output.includes("SPEC-PO-77")
        // the destination address, the screen's own terminal text
        output.includes("12 Spec Street") && output.includes("To: Spec Receiving Dock")
        output.includes("Edit")
        !output.includes("Shipment Items")
        !output.includes("Error rendering")
    }
})

// Asset pools through Mantle's store#AssetPool and store#AssetPoolStore (STOCK_POLICY_MANAGE, a reason; round 2's
// validation): Find Asset Pool's Create makes the pool, Edit Asset Pool adds a store, the same store again is refused by
// name (an Add is addOnly: MEMBER_EXISTS), and Remove ends the membership
feature("a pool is created and given a store through Mantle; the store again is refused by name; Remove ends it", {
    when() {
        make("mantle.product.store.ProductStore", {
            productStoreId: "SPEC_SR_STORE",
            storeName: "Spec store",
            organizationPartyId: ORG
        })
        return asUser(STOCK, () => {
            const created = post("Asset/AssetPool/FindAssetPool/createAssetPool", {
                pseudoId: "SPEC-SR-POOL",
                description: "Spec pool",
                ownerPartyId: ORG,
                changeReason: "spec"
            })
            const pool = one("mantle.product.asset.AssetPool", {pseudoId: "SPEC-SR-POOL"})
            const store = {assetPoolId: pool?.assetPoolId, productStoreId: "SPEC_SR_STORE", changeReason: "spec"}
            const added = post("Asset/AssetPool/EditAssetPool/createAssetPoolStore", store)
            const again = post("Asset/AssetPool/EditAssetPool/createAssetPoolStore", store)
            const stores = rows("mantle.product.asset.AssetPoolStore", {assetPoolId: pool?.assetPoolId})
            // Remove ends the membership with its reason (endNow), the row kept for the history
            const removed = post(
                "Asset/AssetPool/EditAssetPool/deleteAssetPoolStore",
                Object.assign({}, store, {assetPoolStoreId: stores[0].assetPoolStoreId, changeReason: "closed"})
            )
            const ended = rows("mantle.product.asset.AssetPoolStore", {assetPoolId: pool?.assetPoolId})
            return {created, pool, added, again, stores, removed, ended}
        })
    },
    then({created, pool, added, again, stores, removed, ended}) {
        created == "" && pool.ownerPartyId == ORG
        added == "" && stores.length == 1
        again.includes("MEMBER_EXISTS")
        removed == "" && ended.length == 1 && ended[0].thruDate != null
    }
})

// a run's equipment and people through Mantle's production services (store#ProductionEquipment, store#ProductionParty), on a
// legacy run made on Find Run, which takes its facility's organization so Mantle finds it
// a legacy run made on Find Run has no organization: Mantle scopes its equipment and people by its facility's (MR-Upgrade D6), and
// refuses its lifecycle (LEGACY_RUN) to a direct post of Edit Run's transition. The kind is Mantle's (get#RunKind): a run with
// run lines and no BOM (a subcontract's work order) is a work order, refused the legacy forms
feature("a legacy run's equipment and people go through Mantle in its facility's organization; its lifecycle is refused", {
    when() {
        system(() => {
            make("mantle.product.asset.Asset", {
                assetId: "SPEC_SR_EQ1",
                assetTypeEnumId: "AstTpEquipment",
                statusId: "AstAvailable",
                assetName: "Spec press",
                ownerPartyId: ORG,
                facilityId: FACILITY
            })
            make("mantle.work.effort.WorkEffort", {
                workEffortId: "SPEC_SR_LINED",
                workEffortTypeEnumId: "WetTask",
                purposeEnumId: "WepProductionRun",
                statusId: "WeApproved",
                facilityId: FACILITY,
                ownerPartyId: ORG,
                workEffortName: "Spec lined work order"
            })
            make("mantle.work.production.ProductionRun", {workEffortId: "SPEC_SR_LINED", revision: 1})
            make("mantle.work.production.ProductionRunLine", {
                productionRunLineId: "SPEC_SR_LINED_OUT",
                workEffortId: "SPEC_SR_LINED",
                lineRoleEnumId: "PrlrOutput",
                lineSeqNum: 10,
                productId: FIN,
                quantity: 1,
                quantityUomId: "OTH_ea",
                stockQuantity: 1,
                stockUomId: "OTH_ea",
                conversionFactor: 1
            })
        })
        return asUser(MAKE, () => {
            const created = post("Manufacturing/Run/FindRun/createProductionRun", {
                workEffortName: "Spec legacy line run",
                facilityId: FACILITY
            })
            const run = rows("mantle.work.production.WorkEffortAndProduction", {workEffortName: "Spec legacy line run"})[0]
            const revision = () =>
                Number(
                    one("mantle.work.production.WorkEffortAndProduction", {workEffortId: run.workEffortId}).productionRevision ||
                        0
                )
            const assigned = post("Manufacturing/Run/EditRun/storeEquipment", {
                workEffortId: run.workEffortId,
                operationKey: "spec-sr-eq",
                expectedRevision: revision(),
                assetId: "SPEC_SR_EQ1"
            })
            const person = post("Manufacturing/Run/EditRun/storeParty", {
                workEffortId: run.workEffortId,
                operationKey: "spec-sr-pp",
                expectedRevision: revision(),
                partyId: MAKE,
                roleTypeId: "Assignee"
            })
            const stale = post("Manufacturing/Run/EditRun/storeEquipment", {
                workEffortId: run.workEffortId,
                operationKey: "spec-sr-eq-stale",
                workEffortAssetAssignId: one("mantle.work.effort.WorkEffortAssetAssign", {
                    workEffortId: run.workEffortId,
                    assetId: "SPEC_SR_EQ1"
                }).workEffortAssetAssignId,
                expectedRevision: 0,
                assetId: "SPEC_SR_EQ1",
                end: "true"
            })
            const released = post("Manufacturing/Run/EditRun/storeEquipment", {
                workEffortId: run.workEffortId,
                operationKey: "spec-sr-eq-end",
                workEffortAssetAssignId: one("mantle.work.effort.WorkEffortAssetAssign", {
                    workEffortId: run.workEffortId,
                    assetId: "SPEC_SR_EQ1"
                }).workEffortAssetAssignId,
                expectedRevision: revision(),
                assetId: "SPEC_SR_EQ1",
                end: "true"
            })
            // a planned product of the legacy run: added, its quantity changed, ended (update#WorkEffortProduct)
            const planOf = () => rows("mantle.work.effort.WorkEffortProduct", {workEffortId: run.workEffortId, productId: RM})[0]
            const planned = post("Manufacturing/Run/RunProducts/addRunProduct", {
                workEffortId: run.workEffortId,
                productId: RM,
                typeEnumId: "WeptConsume",
                estimatedQuantity: "3"
            })
            const planKey = {workEffortId: run.workEffortId, productId: RM, workEffortProductId: planOf()?.workEffortProductId}
            const replanned = post("Manufacturing/Run/RunProducts/updateRunProduct", {...planKey, estimatedQuantity: "4"})
            const plan = planOf()
            const planEnded = post("Manufacturing/Run/RunProducts/updateRunProduct", {...planKey, endLine: "Y"})
            const planLines = {errors: planned + replanned + planEnded, plan, ended: planOf()}
            const started = post("Manufacturing/Run/EditRun/transitionRun", {
                workEffortId: run.workEffortId,
                operationKey: "spec-sr-legacy-start",
                expectedRevision: revision(),
                runAction: "start"
            })
            // the kind as the screens ask it (RunKind.js, Mantle's get#RunKind), under their authorization
            const kindOf = workEffortId =>
                ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Manufacturing.xml", () =>
                    ec.resource.script("component://mr-marble/template/work/RunKind.js").productionOrder(workEffortId)
                )
            const legacyKind = kindOf(run.workEffortId)
            const linedKind = kindOf("SPEC_SR_LINED")
            const linedLegacyEdit = post("Manufacturing/Run/EditRun/updateRun", {
                workEffortId: "SPEC_SR_LINED",
                workEffortName: "Renamed by the legacy form"
            })
            // the legacy form (update#LegacyRun): its name changes, its facility and BOM never
            const renamed = post("Manufacturing/Run/EditRun/updateRun", {
                workEffortId: run.workEffortId,
                workEffortName: "Spec legacy line run renamed"
            })
            const moved = post("Manufacturing/Run/EditRun/updateRun", {
                workEffortId: run.workEffortId,
                facilityId: OTHER_FACILITY
            })
            const bomSet = post("Manufacturing/Run/EditRun/updateRun", {
                workEffortId: run.workEffortId,
                productBomId: "SPEC_SR_ANY"
            })
            const outsider = asUser(OTHER_MAKE, () => ({
                equipment: post("Manufacturing/Run/EditRun/storeEquipment", {
                    workEffortId: run.workEffortId,
                    operationKey: "spec-sr-eq-other",
                    expectedRevision: revision(),
                    assetId: "SPEC_SR_EQ1"
                }),
                update: post("Manufacturing/Run/EditRun/updateRun", {
                    workEffortId: run.workEffortId,
                    workEffortName: "Renamed elsewhere"
                }),
                extraPath: post("Manufacturing/Run/EditRun/updateRun/FindRun", {
                    workEffortId: run.workEffortId,
                    workEffortName: "Renamed elsewhere"
                })
            }))
            return {
                planLines,
                created,
                run,
                assigned,
                person,
                stale,
                released,
                started,
                outsider,
                renamed,
                moved,
                bomSet,
                after: one("mantle.work.production.WorkEffortAndProduction", {workEffortId: run.workEffortId}),
                legacyKind,
                linedKind,
                linedLegacyEdit,
                linedName: one("mantle.work.production.WorkEffortAndProduction", {workEffortId: "SPEC_SR_LINED"}).workEffortName,
                statusId: one("mantle.work.production.WorkEffortAndProduction", {workEffortId: run.workEffortId}).statusId,
                assigns: rows("mantle.work.effort.WorkEffortAssetAssign", {workEffortId: run.workEffortId}),
                parties: rows("mantle.work.effort.WorkEffortParty", {workEffortId: run.workEffortId, roleTypeId: "Assignee"})
            }
        })
    },
    then({
        planLines,
        created,
        run,
        assigned,
        person,
        stale,
        released,
        started,
        outsider,
        renamed,
        moved,
        bomSet,
        after,
        legacyKind,
        linedKind,
        linedLegacyEdit,
        linedName,
        statusId,
        assigns,
        parties
    }) {
        created == "" && run?.ownerPartyId == null && !run?.productBomId
        planLines.errors == ""
        Number(String(planLines.plan.estimatedQuantity)) == 4 && planLines.plan.thruDate == null
        planLines.ended.workEffortProductId == planLines.plan.workEffortProductId && planLines.ended.thruDate != null
        assigned == "" && person == ""
        stale.includes("REVISION_CHANGED")
        released == ""
        assigns.length == 1 && assigns[0].thruDate != null
        parties.some(row => row.partyId == MAKE)
        started.includes("LEGACY_RUN") && statusId == run.statusId
        legacyKind == false && linedKind == true
        linedLegacyEdit.includes("PRODUCTION_ORDER") && linedName == "Spec lined work order"
        outsider.equipment.includes("Production run not found") && outsider.update.includes("Production run not found")
        outsider.extraPath.includes("Production run not found")
        renamed == "" && moved.includes("FIELD_FIXED") && bomSet.includes("FIELD_FIXED")
        after.workEffortName == "Spec legacy line run renamed" && after.facilityId == FACILITY && after.productBomId == null
    }
})

feature("a BOM and its component of products with no unit are made with the unit the dialogs give", {
    when() {
        for (const productId of ["SPEC_SR_NOUNIT", "SPEC_SR_NOUNIT_RM"])
            make("mantle.product.Product", {
                productId,
                productName: "Stock spec " + productId,
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                ownerPartyId: ORG
            })
        return asUser(MAKE, () => {
            const created = post("Manufacturing/Bom/FindBom/createBom", {
                productId: "SPEC_SR_NOUNIT",
                quantityUomId: "OTH_ea",
                changeReason: "Spec unit"
            })
            const bom = one("mantle.product.bom.ProductBom", {productId: "SPEC_SR_NOUNIT"})
            const added = bom
                ? post("Manufacturing/Bom/EditBom/storeItem", {
                      productBomId: bom.productBomId,
                      productId: "SPEC_SR_NOUNIT_RM",
                      quantity: "2",
                      quantityUomId: "OTH_ea",
                      expectedRevision: system(
                          () =>
                              serve("mantle.product.BomServices.get#BomDetail", {productBomId: bom.productBomId}).expectedRevision
                      ),
                      changeReason: "Spec unit component"
                  })
                : "no BOM"
            return {created, bom, added}
        })
    },
    then({created, bom, added}) {
        created == ""
        bom?.quantityUomId == "OTH_ea"
        added == ""
    }
})
