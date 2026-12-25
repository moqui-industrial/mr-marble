// The stock, facility and shipping ports of MR Upgrade round 3 (plan/MR-Upgrade.md §6.8 C, plan/impl-r3-stock.md), each a
// regression of a screen's wiring to Mantle's rule-bearing service, as a non-ADMIN MarbleErpStock user with artifact
// authorization on, another organization's record refused:
// - Lots: Correct a lot's expiry with a reason (correct#LotMetadata), another organization's lot refused, no reason refused;
//   the Expired queue without another organization's lot (one html render of Lots) and Find Asset's expiry filter (one html
//   render); the Expiring filter's first and last day;
// - Scrap: Find Asset's selection scraps the user's asset and finds no other organization's, none without a chosen reason;
//   Asset Detail scraps part of an asset; a lot's stock scrapped from Lots (scrap#Asset);
// - Shipping: a package's delivery recorded by hand from Shipment Packages, then the rest from Shipment Detail, delivering the
//   shipment (record#PackageDelivery), with no evidence refused and another organization's user refused; Package Tracking's
//   selection refreshes tracking (track#PackageLabels), naming a shipment no gateway tracks (one html render); Find Shipment's
//   selected Deliver leaves a shipped shipment with packages to its record;
// - Transfers: New Transfer on Find Shipment (create#Transfer), a line sent from a named asset (issue#TransferStock), another
//   organization's user refused, shipped short of the line not sent (ship#Transfer), then received at the destination
//   (receive#TransferStock), delivering it, each leg's answer checked;
//   a subcontract dispatch's line moved straight to the other facility (dispatch#SubcontractStock), a plain transfer's refused;
// - Equipment: New Equipment on Find Asset registered through store#MaintenanceEquipment (another organization as owner
//   refused) and moved to another facility of the user's from its Move tab (move#MaintenanceEquipment), another
//   organization's user refused.
// The rules are Mantle's (mr-mantle test/shipment: the lot, scrap, policy, transfer and shipping specs).
// Run: ./moq test mr-marble --spec StockTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_ST3_ORG",
    OTHER = "SPEC_ST3_OTHER",
    FACILITY = "SPEC_ST3_FAC",
    OTHER_FACILITY = "SPEC_ST3_OFAC",
    STOCK = "SPEC_ST3_STOCK",
    OTHER_STOCK = "SPEC_ST3_OSTOCK",
    RM = "SPEC_ST3_RM",
    RM2 = "SPEC_ST3_RM2"
const since = "2000-01-01T00:00:00Z"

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
const quantity = value => Number(String(value ?? 0))
// a date field's calendar day, as Mantle reads it
const day = value => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js").calendarDateText(value)
// as a user with artifact authorization on
function asUser(userId, run) {
    signIn(userId.toLowerCase())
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
// a post to a transition under the app: its errors ("" when it succeeds) and its messages
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return errors
}
// a post's messages (the per-row results of a selection)
function postMessages(path, parameters) {
    ec.message.clearAll()
    const errors = post(path, parameters)
    const messages = Array.from(ec.message.messageInfos || []).map(info => String(info.message ?? info))
    ec.message.clearAll()
    return {errors, messages: messages.join(" | ")}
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
function user(partyId, userGroupId, organizationPartyId) {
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
// 5 of the product received into an asset of the id (receive#Asset, so its details and totals are Mantle's)
function stock(assetId, ownerPartyId, facilityId, more = {}) {
    const values = Object.assign(
        {
            assetId,
            assetTypeEnumId: "AstTpInventory",
            statusId: "AstAvailable",
            productId: RM,
            ownerPartyId,
            facilityId,
            locationSeqId: "PICK1",
            hasQuantity: "Y",
            quantityOnHandTotal: 0,
            availableToPromiseTotal: 0,
            acquireCost: 2,
            acquireCostUomId: "USD"
        },
        more
    )
    make("mantle.product.asset.Asset", values)
    system(() =>
        ec.service
            .sync()
            .name("mantle.product.AssetServices.receive#Asset")
            .parameters({
                assetId,
                productId: values.productId,
                quantity: 5,
                facilityId,
                locationSeqId: values.locationSeqId,
                ownerPartyId,
                acquireCost: 2,
                acquireCostUomId: "USD"
            })
            .call()
    )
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
            make("mantle.product.Product", {
                productId: RM,
                productName: "Stock C spec",
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            make("mantle.product.Product", {
                productId: RM2,
                productName: "Stock C spec 2",
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            user(STOCK, "MarbleErpStock", ORG)
            user(OTHER_STOCK, "MarbleErpStock", OTHER)
            // an expired lot and a lot good for years, each with stock in the user's facility; another organization's lot
            make("mantle.product.asset.Lot", {lotId: "SPEC_ST3_LOT_X", lotNumber: "ST3-EXPIRED", expirationDate: "2001-01-31"})
            make("mantle.product.asset.Lot", {lotId: "SPEC_ST3_LOT_G", lotNumber: "ST3-GOOD", expirationDate: "2099-12-31"})
            make("mantle.product.asset.Lot", {lotId: "SPEC_ST3_LOT_O", lotNumber: "ST3-OTHER", expirationDate: "2001-01-31"})
            stock("SPEC_ST3_X1", ORG, FACILITY, {lotId: "SPEC_ST3_LOT_X"})
            stock("SPEC_ST3_X2", ORG, FACILITY, {lotId: "SPEC_ST3_LOT_X"})
            stock("SPEC_ST3_G1", ORG, FACILITY, {lotId: "SPEC_ST3_LOT_G"})
            stock("SPEC_ST3_O1", OTHER, OTHER_FACILITY, {lotId: "SPEC_ST3_LOT_O"})
            stock("SPEC_ST3_S1", ORG, FACILITY)
            stock("SPEC_ST3_S2", ORG, FACILITY)
            // a second warehouse of the organization, and stock to transfer
            make("mantle.facility.Facility", {
                facilityId: "SPEC_ST3_FAC2",
                facilityTypeEnumId: "FcTpWarehouse",
                ownerPartyId: ORG
            })
            make("mantle.facility.FacilityLocation", {
                facilityId: "SPEC_ST3_FAC2",
                locationSeqId: "PICK1",
                locationTypeEnumId: "FltPick"
            })
            stock("SPEC_ST3_T1", ORG, FACILITY)
            // a shipped sales shipment of two packages in transit
            make("mantle.party.Party", {partyId: "SPEC_ST3_CUST", partyTypeEnumId: "PtyOrganization"})
            make("mantle.shipment.Shipment", {
                shipmentId: "SPEC_ST3_SHP",
                shipmentTypeEnumId: "ShpTpSales",
                statusId: "ShipShipped",
                fromPartyId: ORG,
                toPartyId: "SPEC_ST3_CUST"
            })
            make("mantle.shipment.ShipmentRouteSegment", {
                shipmentId: "SPEC_ST3_SHP",
                shipmentRouteSegmentSeqId: "01",
                originFacilityId: FACILITY,
                actualStartDate: "2026-01-02T10:00:00Z"
            })
            for (const seq of ["01", "02"]) {
                make("mantle.shipment.ShipmentPackage", {shipmentId: "SPEC_ST3_SHP", shipmentPackageSeqId: seq})
                make("mantle.shipment.ShipmentPackageRouteSeg", {
                    shipmentId: "SPEC_ST3_SHP",
                    shipmentPackageSeqId: seq,
                    shipmentRouteSegmentSeqId: "01",
                    trackingCode: "ST3-" + seq,
                    trackingStatusEnumId: "ShTsTransit"
                })
            }
        })
    }
})

feature("Lots corrects a lot's expiry with a reason; another organization's lot and a correction without a reason are refused", {
    when() {
        return asUser(STOCK, () => {
            const corrected = post("Asset/EditLots/correctLot", {
                lotId: "SPEC_ST3_LOT_G",
                operationKey: "spec-st3-lot-1",
                newExpirationDate: "2098-06-30",
                changeReason: "Supplier's certificate"
            })
            const noReason = post("Asset/EditLots/correctLot", {
                lotId: "SPEC_ST3_LOT_G",
                operationKey: "spec-st3-lot-2",
                newExpirationDate: "2097-06-30"
            })
            const other = post("Asset/EditLots/correctLot", {
                lotId: "SPEC_ST3_LOT_O",
                operationKey: "spec-st3-lot-3",
                newExpirationDate: "2002-06-30",
                changeReason: "Spec"
            })
            // the Expired queue: one html render of Lots with every check of the screen
            const lots = render("Asset/EditLots", {formListFindId: "MARBLE_LOT_EXPIRED"}, "html")
            return {corrected, noReason, other, lots, lot: one("mantle.product.asset.Lot", {lotId: "SPEC_ST3_LOT_G"})}
        })
    },
    then({corrected, noReason, other, lots, lot}) {
        corrected == ""
        day(lot.expirationDate) == "2098-06-30"
        noReason.includes("REASON_REQUIRED")
        other.includes("RECORD_UNAVAILABLE")
        lots.errors == ""
        !lots.output.includes("Error rendering")
        lots.output.includes("ST3-EXPIRED")
        // another organization's expired lot is not the user's
        !lots.output.includes("ST3-OTHER")
        lots.output.includes("2001-01-31 expired")
        !lots.output.includes("ST3-GOOD")
        lots.output.includes("Expiring")
        lots.output.includes("Scrap stock")
    }
})

feature("Find Asset finds expired stock and scraps the selection; another organization's asset is not found", {
    when() {
        return asUser(STOCK, () => {
            // the expiry filter: one html render of Find Asset; a condition and an order on the cost are not taken from a user
            // who reads no product costs
            const expired = render("Asset/Asset/FindAsset", {expiry: "expired", onlyOnHand: "true", acquireCost_from: "1000",
                orderByField: "acquireCost"}, "html")
            // no reason chosen: nothing scrapped
            const noReason = post("Asset/Asset/FindAsset/actOnSelected", {
                selectedAssetIds: "SPEC_ST3_S1",
                selectedAction: "scrap",
                operationKey: "spec-st3-scrap-0"
            })
            const scrapped = postMessages("Asset/Asset/FindAsset/actOnSelected", {
                selectedAssetIds: "SPEC_ST3_S1,SPEC_ST3_O1",
                selectedAction: "scrap",
                varianceReasonEnumId: "InVrScrap",
                operationKey: "spec-st3-scrap-1"
            })
            // part of an asset from its record
            const part = post("Asset/Asset/AssetDetail/scrapAsset", {
                assetId: "SPEC_ST3_S2",
                quantity: "2",
                varianceReasonEnumId: "InVrDamaged",
                operationKey: "spec-st3-scrap-2"
            })
            // a lot's stock from Lots: both of its assets, each its own result
            const lot = postMessages("Asset/EditLots/scrapLotStock", {
                lotId: "SPEC_ST3_LOT_X",
                varianceReasonEnumId: "InVrExpired",
                operationKey: "spec-st3-scrap-3"
            })
            const onHand = assetId => quantity(one("mantle.product.asset.Asset", {assetId}).quantityOnHandTotal)
            return {
                noReason,
                expired,
                scrapped,
                part,
                lot,
                s1: onHand("SPEC_ST3_S1"),
                s2: onHand("SPEC_ST3_S2"),
                o1: onHand("SPEC_ST3_O1"),
                x1: onHand("SPEC_ST3_X1"),
                x2: onHand("SPEC_ST3_X2")
            }
        })
    },
    then({noReason, expired, scrapped, part, lot, s1, s2, o1, x1, x2}) {
        noReason.includes("REASON_REQUIRED")
        expired.errors == ""
        !expired.output.includes("Error rendering")
        expired.output.includes("SPEC_ST3_X1")
        !expired.output.includes("SPEC_ST3_G1")
        !expired.output.includes("SPEC_ST3_O1")
        scrapped.errors == ""
        scrapped.messages.includes("Asset SPEC_ST3_S1 scrapped")
        scrapped.messages.includes("Asset SPEC_ST3_O1 not scrapped: not found")
        s1 == 0
        o1 == 5
        part == ""
        s2 == 3
        lot.messages.includes("Asset SPEC_ST3_X1 scrapped")
        lot.messages.includes("Asset SPEC_ST3_X2 scrapped")
        x1 == 0
        x2 == 0
    }
})

feature("a facility's product levels and a location level go through the policy service; another organization's are refused", {
    when() {
        // the same levels by a Stock user of another organization
        const outsider = asUser(OTHER_STOCK, () =>
            post("Facility/EditFacilityProducts/createProductFacility", {
                facilityId: FACILITY,
                productId: RM,
                minimumStock: "4",
                changeReason: "Spec levels"
            })
        )
        return asUser(STOCK, () => {
            const added = post("Facility/EditFacilityProducts/createProductFacility", {
                facilityId: FACILITY,
                productId: RM,
                minimumStock: "4",
                maximumStock: "20",
                reorderMethodEnumId: "RdmUpToMaximum",
                abcClassEnumId: "AbcA",
                changeReason: "Spec levels"
            })
            const stamp = one("mantle.facility.ProductFacility", {productId: RM, facilityId: FACILITY})?.lastUpdatedStamp
            const edited = post("Facility/EditFacilityProducts/updateProductFacility", {
                facilityId: FACILITY,
                productId: RM,
                lastUpdatedStamp: stamp,
                maximumStock: "30",
                reason: "Spec more room"
            })
            // the stamp read before the edit is stale now
            const stale = post("Facility/EditFacilityProducts/updateProductFacility", {
                facilityId: FACILITY,
                productId: RM,
                lastUpdatedStamp: stamp,
                maximumStock: "40",
                reason: "Spec stale"
            })
            const located = post("Facility/EditFacilityProducts/storeProductLocation", {
                facilityId: FACILITY,
                productId: RM,
                locationSeqId: "PICK1",
                minimumStock: "2",
                moveQuantity: "5",
                changeReason: "Spec pick face"
            })
            // one html render of the facility's products with every check of the screen
            const products = render("Facility/EditFacilityProducts", {facilityId: FACILITY}, "html")
            const removed = post("Facility/EditFacilityProducts/storeProductLocation", {
                facilityId: FACILITY,
                productId: RM,
                locationSeqId: "PICK1",
                removeLocation: "true",
                reason: "Spec no pick face"
            })
            return {
                outsider,
                added,
                edited,
                stale,
                located,
                products,
                removed,
                level: one("mantle.facility.ProductFacility", {productId: RM, facilityId: FACILITY}),
                locationLevel: one("mantle.facility.ProductFacilityLocation", {productId: RM, facilityId: FACILITY})
            }
        })
    },
    then({outsider, added, edited, stale, located, products, removed, level, locationLevel}) {
        outsider != ""
        added == ""
        edited == ""
        stale != ""
        located == ""
        removed == ""
        quantity(level.maximumStock) == 30
        quantity(level.minimumStock) == 4
        level.reorderMethodEnumId == "RdmUpToMaximum"
        level.abcClassEnumId == "AbcA"
        locationLevel == null
        products.errors == ""
        !products.output.includes("Error rendering")
        products.output.includes("Up to maximum")
        products.output.includes("Location levels")
        products.output.includes("Remove")
        const stampInputs = Array.from(
            products.output.matchAll(
                /<input[^>]*id="(?:EditProductFacility|EditLocationLevel|RemoveLocationLevel)_lastUpdatedStamp(?:_\d+)?"[^>]*>/g
            )
        )
        stampInputs.length === 3
        stampInputs.every(([input]) => /value="[^"]+"/.test(input))
    }
})

feature("a facility location closes only when empty, with a reason, and reopens; another organization's user is refused", {
    when() {
        system(() =>
            make("mantle.facility.FacilityLocation", {
                facilityId: FACILITY,
                locationSeqId: "EMPTY1",
                locationTypeEnumId: "FltBulk"
            })
        )
        const outsider = asUser(OTHER_STOCK, () =>
            post("Facility/EditFacilityLocations/closeLocation", {facilityId: FACILITY, locationSeqId: "EMPTY1", reason: "Spec"})
        )
        return asUser(STOCK, () => {
            const inUse = post("Facility/EditFacilityLocations/closeLocation", {
                facilityId: FACILITY,
                locationSeqId: "PICK1",
                reason: "Spec in use"
            })
            const closed = post("Facility/EditFacilityLocations/closeLocation", {
                facilityId: FACILITY,
                locationSeqId: "EMPTY1",
                reason: "Spec closing"
            })
            const closedRow = one("mantle.facility.FacilityLocation", {facilityId: FACILITY, locationSeqId: "EMPTY1"})
            const reopened = post("Facility/EditFacilityLocations/reopenLocation", {
                facilityId: FACILITY,
                locationSeqId: "EMPTY1",
                reason: "Spec reopening"
            })
            return {
                outsider,
                inUse,
                closed,
                closedThru: closedRow.thruDate,
                reopened,
                reopenedThru: one("mantle.facility.FacilityLocation", {facilityId: FACILITY, locationSeqId: "EMPTY1"}).thruDate
            }
        })
    },
    then({outsider, inUse, closed, closedThru, reopened, reopenedThru}) {
        outsider != ""
        inUse.includes("LOCATION_IN_USE")
        closed == ""
        closedThru != null
        reopened == ""
        reopenedThru == null
    }
})

feature(
    "a package's delivery is recorded by hand, then the rest, delivering the shipment; tracking names a shipment with no gateway",
    {
        when() {
            const outsider = asUser(OTHER_STOCK, () =>
                post("Shipment/ShipmentPackages/recordDelivery", {
                    shipmentId: "SPEC_ST3_SHP",
                    shipmentPackageSeqId: "01",
                    operationKey: "spec-st3-dlv-0",
                    recipientName: "Dock clerk"
                })
            )
            return asUser(STOCK, () => {
                // one html render of Package Tracking with every check of the screen
                // Find Shipment's selected Deliver leaves a shipped shipment with packages to its delivery record
                const listDeliver = postMessages("Shipment/FindShipment/actOnSelected", {
                    selectedShipmentIds: "SPEC_ST3_SHP",
                    selectedAction: "deliver"
                })
                const tracking = render(
                    "Shipment/PackageTracking",
                    {shipmentId: "SPEC_ST3_SHP", hoursPastEta: "0", daysSincePacked: "0", trackingStatusEnumId: "ShTsTransit"},
                    "html"
                )
                const refreshed = postMessages("Shipment/PackageTracking/trackPackages", {selectedShipmentIds: "SPEC_ST3_SHP"})
                const noEvidence = post("Shipment/ShipmentPackages/recordDelivery", {
                    shipmentId: "SPEC_ST3_SHP",
                    shipmentPackageSeqId: "01",
                    operationKey: "spec-st3-dlv-1"
                })
                const first = post("Shipment/ShipmentPackages/recordDelivery", {
                    shipmentId: "SPEC_ST3_SHP",
                    shipmentPackageSeqId: "01",
                    operationKey: "spec-st3-dlv-2",
                    recipientName: "Dock clerk"
                })
                const afterFirst = one("mantle.shipment.Shipment", {shipmentId: "SPEC_ST3_SHP"}).statusId
                const rest = post("Shipment/ShipmentDetail/recordDelivery", {
                    shipmentId: "SPEC_ST3_SHP",
                    operationKey: "spec-st3-dlv-3",
                    note: "Signed slip on file"
                })
                return {
                    outsider,
                    listDeliver,
                    tracking,
                    refreshed,
                    noEvidence,
                    first,
                    afterFirst,
                    rest,
                    status: one("mantle.shipment.Shipment", {shipmentId: "SPEC_ST3_SHP"}).statusId,
                    routeSeg: one("mantle.shipment.ShipmentPackageRouteSeg", {
                        shipmentId: "SPEC_ST3_SHP",
                        shipmentPackageSeqId: "01"
                    })
                }
            })
        },
        then({outsider, listDeliver, tracking, refreshed, noEvidence, first, afterFirst, rest, status, routeSeg}) {
            outsider.includes("Shipment not found")
            listDeliver.messages.includes("Shipment SPEC_ST3_SHP not delivered: it has packages")
            tracking.errors == ""
            !tracking.output.includes("Error rendering")
            tracking.output.includes("ST3-01")
            tracking.output.includes("Record delivery")
            refreshed.messages.includes("Shipment SPEC_ST3_SHP not tracking refreshed: NO_GATEWAY")
            noEvidence.includes("EVIDENCE_REQUIRED")
            first == ""
            afterFirst == "ShipShipped"
            routeSeg.trackingStatusEnumId == "ShTsDelivered"
            routeSeg.deliveryRecipientName == "Dock clerk"
            rest == ""
            status == "ShipDelivered"
        }
    }
)

feature("a transfer is made, a line sent and shipped short, then received; another organization's user is refused", {
    when() {
        return asUser(STOCK, () => {
            const created = post("Shipment/FindShipment/createTransfer", {
                operationKey: "spec-st3-tr-1",
                originFacilityId: FACILITY,
                destinationFacilityId: "SPEC_ST3_FAC2",
                productId1: RM,
                quantity1: "3",
                productId2: RM2,
                quantity2: "2"
            })
            const transfer = rows("mantle.shipment.ShipmentRouteSegment", {originFacilityId: FACILITY})
                .map(row => one("mantle.shipment.Shipment", {shipmentId: row.shipmentId}))
                .find(row => row?.shipmentTypeEnumId == "ShpTpTransfer")
            const shipmentId = transfer?.shipmentId
            const line = one("mantle.shipment.ShipmentItemSource", {shipmentId, productId: RM})
            const send = {
                shipmentId,
                shipmentItemSourceId: line?.shipmentItemSourceId,
                assetId: "SPEC_ST3_T1",
                sendQuantity: "3",
                operationKey: "spec-st3-tr-2"
            }
            const outsider = asUser(OTHER_STOCK, () => post("Shipment/ShipmentDetail/sendTransferLine", send))
            signIn(STOCK.toLowerCase())
            const sent = postMessages("Shipment/ShipmentDetail/sendTransferLine", send)
            // the second line was not sent: shipping needs Ship short
            const outstanding = post("Shipment/ShipmentDetail/shipTransfer", {shipmentId, operationKey: "spec-st3-tr-3"})
            const shipped = postMessages("Shipment/ShipmentDetail/shipTransfer", {
                shipmentId,
                shipShort: "true",
                operationKey: "spec-st3-tr-4"
            })
            const received = postMessages("Shipment/ShipmentDetail/receiveTransferLine", {
                shipmentId,
                shipmentItemSourceId: line?.shipmentItemSourceId,
                quantityAccepted: "3",
                locationSeqId: "PICK1",
                operationKey: "spec-st3-tr-5"
            })
            return {
                created,
                shipmentId,
                outsider,
                sent,
                outstanding,
                shipped,
                received,
                status: one("mantle.shipment.Shipment", {shipmentId})?.statusId,
                shortLine: one("mantle.shipment.ShipmentItemSource", {shipmentId, productId: RM2}),
                origin: quantity(one("mantle.product.asset.Asset", {assetId: "SPEC_ST3_T1"}).quantityOnHandTotal),
                arrived: rows("mantle.product.asset.Asset", {facilityId: "SPEC_ST3_FAC2", productId: RM}).reduce(
                    (sum, row) => sum + quantity(row.quantityOnHandTotal),
                    0
                )
            }
        })
    },
    then({created, shipmentId, outsider, sent, outstanding, shipped, received, status, shortLine, origin, arrived}) {
        created == ""
        !!shipmentId
        outsider.includes("Shipment not found")
        sent.errors == ""
        sent.messages.includes("Sent 3 of " + RM + "; 0 left to send")
        origin == 2
        outstanding.includes("OUTSTANDING")
        shipped.errors == ""
        shipped.messages.includes("Shipped transfer " + shipmentId + ", short: " + RM2 + " 0 of 2")
        shortLine.statusId == "SisCancelled"
        received.errors == ""
        received.messages.includes("Received 3 of " + RM + " at PICK1; 0 still in transit; the transfer is delivered")
        status == "ShipDelivered"
        arrived == 3
    }
})

feature("a subcontract dispatch's line moves straight to the other facility, with nothing in transit", {
    when() {
        // the dispatch as its production order's work makes it (create#Transfer's subcontract keys are Mantle's to check)
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_ST3_SUB", workEffortTypeEnumId: "WetTask"})
        stock("SPEC_ST3_T2", ORG, FACILITY)
        return asUser(STOCK, () => {
            const created = post("Shipment/FindShipment/createTransfer", {
                operationKey: "spec-st3-sub-1",
                originFacilityId: FACILITY,
                destinationFacilityId: "SPEC_ST3_FAC2",
                productId1: RM,
                quantity1: "2"
            })
            const line = rows("mantle.shipment.ShipmentItemSource", {productId: RM, quantity: 2}).find(
                row => one("mantle.shipment.Shipment", {shipmentId: row.shipmentId}).shipmentTypeEnumId == "ShpTpTransfer"
            )
            const shipmentId = line.shipmentId
            const move = {
                shipmentId,
                shipmentItemSourceId: line.shipmentItemSourceId,
                moveAssetId: "SPEC_ST3_T2",
                moveToLocationSeqId: "PICK1",
                operationKey: "spec-st3-sub-2"
            }
            const plain = post("Shipment/ShipmentDetail/moveTransferLine", move)
            system(() =>
                ec.entity
                    .find("mantle.shipment.Shipment")
                    .condition({shipmentId})
                    .one()
                    .set("subcontractWorkEffortId", "SPEC_ST3_SUB")
                    .update()
            )
            const page = render("Shipment/ShipmentDetail", {shipmentId}, "qvt")
            const moved = postMessages("Shipment/ShipmentDetail/moveTransferLine", move)
            return {
                created,
                plain,
                page,
                moved,
                status: one("mantle.shipment.Shipment", {shipmentId}).statusId,
                issued: rows("mantle.product.issuance.AssetIssuance", {shipmentId}).length,
                left: quantity(one("mantle.product.asset.Asset", {assetId: "SPEC_ST3_T2"}).quantityOnHandTotal)
            }
        })
    },
    then({created, plain, page, moved, status, issued, left}) {
        created == ""
        plain.includes("NOT_SUBCONTRACT")
        page.errors == "" &&
            page.output.includes("MoveTransferLine_") &&
            page.output.includes("Send") &&
            // the lines of Shipment Items, which the page includes, with what was issued and received for each
            page.output.includes("ItemAssetIssuanceList") &&
            page.output.includes("ItemAssetReceiptList") &&
            !page.output.includes("Error rendering")
        moved.errors == ""
        moved.messages.includes("Moved 2 of " + RM + " to SPEC_ST3_FAC2 PICK1; the dispatch is delivered")
        status == "ShipDelivered" && issued == 0 && left == 3
    }
})

feature("New Equipment is registered for the user's organization only, and moved to another of its facilities", {
    when() {
        return asUser(STOCK, () => {
            const foreign = post("Asset/Asset/FindAsset/createEquipment", {
                assetName: "Spec ST3 lift",
                ownerPartyId: OTHER,
                facilityId: FACILITY
            })
            const registered = post("Asset/Asset/FindAsset/createEquipment", {
                assetName: "Spec ST3 lift",
                ownerPartyId: ORG,
                facilityId: FACILITY,
                serialNumber: "ST3-LIFT-1"
            })
            const equipment = one("mantle.product.asset.Asset", {serialNumber: "ST3-LIFT-1"})
            const move = {assetId: equipment?.assetId, toFacilityId: "SPEC_ST3_FAC2", toLocationSeqId: "PICK1"}
            const outsider = asUser(OTHER_STOCK, () => post("Asset/Asset/MoveAsset/moveEquipment", move))
            signIn(STOCK.toLowerCase())
            const moved = post("Asset/Asset/MoveAsset/moveEquipment", move)
            return {
                foreign,
                registered,
                equipment,
                outsider,
                moved,
                after: equipment ? one("mantle.product.asset.Asset", {assetId: equipment.assetId}) : null,
                count: rows("mantle.product.asset.Asset", {assetName: "Spec ST3 lift"}).length
            }
        })
    },
    then({foreign, registered, equipment, outsider, moved, after, count}) {
        foreign.includes("OWNER_UNAVAILABLE")
        registered == ""
        count == 1
        equipment.ownerPartyId == ORG
        equipment.statusId == "AstInUse"
        equipment.assetTypeEnumId == "AstTpEquipment"
        outsider.includes("Asset not found")
        moved == ""
        after.facilityId == "SPEC_ST3_FAC2"
        after.locationSeqId == "PICK1"
    }
})

feature("the Expiring filter takes today and the 30th day, not yesterday nor the 31st; Lots lists the user's lots", {
    when() {
        const expiry = ec.resource.script("component://mr-marble/template/product/StockExpiry.js")
        const today = ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")
        const plus = days => day(Date.parse(today + "T00:00:00Z") + days * 24 * 60 * 60 * 1000)
        const dates = {SPEC_ST3_D_M1: plus(-1), SPEC_ST3_D_0: today, SPEC_ST3_D_30: plus(30), SPEC_ST3_D_31: plus(31)}
        for (const lotId of Object.keys(dates))
            make("mantle.product.asset.Lot", {lotId, lotNumber: lotId, expirationDate: dates[lotId]})
        const found = filter =>
            rows("mantle.product.asset.Lot", expiry.condition(filter, ["expirationDate"]))
                .map(row => row.lotId)
                .filter(lotId => Object.keys(dates).includes(lotId))
                .sort()
        // the list's lots for a Stock user (Lots' asset filter): one with the user's stock, one with no stock yet, not another
        // organization's
        const listed = asUser(STOCK, () => {
            system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
            return ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Asset.xml", () =>
                Array.from(ec.entity.find("mantle.product.asset.Lot").condition(expiry.lotCondition(null)).list())
                    .map(row => row.lotId)
                    .filter(lotId => ["SPEC_ST3_LOT_G", "SPEC_ST3_D_0", "SPEC_ST3_LOT_O"].includes(lotId))
                    .sort()
            )
        })
        return {near: found("near"), expired: found("expired"), listed}
    },
    then({near, expired, listed}) {
        JSON.stringify(listed) == JSON.stringify(["SPEC_ST3_D_0", "SPEC_ST3_LOT_G"])
        JSON.stringify(near) == JSON.stringify(["SPEC_ST3_D_0", "SPEC_ST3_D_30"])
        JSON.stringify(expired) == JSON.stringify(["SPEC_ST3_D_M1"])
    }
})
