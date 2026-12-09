// Receiving a purchase order on Marble's screens (plan/MR-Upgrade.md §6.3 A, §6.8 A; template/shipment/ShipmentReceive.xml,
// Shipment/ReceivePurchase.xml): a MarbleErpStock user, not in ADMIN, opens the order part's receipt from the order, receives
// a line in Shipment Detail's entry row, is refused an over-receipt by name (nothing posts), and receives the rest as
// expected, which delivers the receipt; Shipment Detail of the receipt renders once in qvt with its header band, its lines
// and the entry row. A packed sales shipment that is not ready is refused Ship with its blockers named
// (template/shipment/ShipmentShip.xml). The rules are Mantle's (mr-mantle test/shipment/WarehouseReceiving,
// WarehouseShipping); this checks the screens' wiring. Artifact authorization is on for the user's requests.
// Run: ./moq test mr-marble --spec ReceivePurchase
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_RP_ORG",
    SUPPLIER = "SPEC_RP_SUPP",
    CUSTOMER = "SPEC_RP_CUST",
    FACILITY = "SPEC_RP_FAC",
    PRODUCT = "SPEC_RP_P1",
    STOCK = "SPEC_RP_STOCK"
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
const sum = (list, field) => list.reduce((total, row) => total + Number(String(row[field] ?? 0)), 0)
// as the stock user with artifact authorization on
function asStock(run) {
    login(STOCK.toLowerCase())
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

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            for (const [partyId, roleTypeId] of [
                [ORG, "OrgInternal"],
                [SUPPLIER, "Supplier"],
                [CUSTOMER, "Customer"]
            ]) {
                make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
                make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
                make("mantle.party.PartyRole", {partyId, roleTypeId})
            }
            serve("mantle.ledger.LedgerServices.init#PartyAccountingConfiguration", {
                organizationPartyId: ORG,
                sourcePartyId: "DefaultSettings",
                baseCurrencyUomId: "USD"
            })
            serve("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
                organizationPartyId: ORG,
                filterDate: ec.user.nowTimestamp
            })
            make("mantle.facility.Facility", {facilityId: FACILITY, facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: ORG})
            make("mantle.facility.FacilityLocation", {
                facilityId: FACILITY,
                locationSeqId: "PICK1",
                locationTypeEnumId: "FltPick"
            })
            make("mantle.product.Product", {
                productId: PRODUCT,
                productName: "Receive spec widget",
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            make("mantle.party.Party", {partyId: STOCK, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: STOCK, firstName: "Spec", lastName: "Stock"})
            make("moqui.security.UserAccount", {
                userId: STOCK,
                username: STOCK.toLowerCase(),
                partyId: STOCK,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpStock", userId: STOCK, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: STOCK,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            // an approved purchase order of five
            const created = serve("mantle.order.OrderServices.create#Order", {
                customerPartyId: ORG,
                vendorPartyId: SUPPLIER,
                currencyUomId: "USD",
                facilityId: FACILITY
            })
            serve("mantle.order.OrderServices.add#OrderProductQuantity", {
                orderId: created.orderId,
                orderPartSeqId: created.orderPartSeqId,
                productId: PRODUCT,
                quantity: 5,
                unitAmount: 4,
                itemTypeEnumId: "ItemInventory"
            })
            serve("mantle.order.OrderServices.place#Order", {orderId: created.orderId})
            serve("mantle.order.OrderServices.approve#Order", {orderId: created.orderId})
            state.orderId = created.orderId
            // a packed sales shipment with an empty package and no tracking: not ready to ship
            make("mantle.shipment.Shipment", {
                shipmentId: "SPEC_RP_SHIP",
                shipmentTypeEnumId: "ShpTpSales",
                statusId: "ShipPacked",
                fromPartyId: ORG,
                toPartyId: CUSTOMER
            })
            make("mantle.shipment.ShipmentRouteSegment", {
                shipmentId: "SPEC_RP_SHIP",
                shipmentRouteSegmentSeqId: "01",
                originFacilityId: FACILITY,
                carrierPartyId: "_NA_",
                shipmentMethodEnumId: "ShMthGround"
            })
            make("mantle.shipment.ShipmentPackage", {shipmentId: "SPEC_RP_SHIP", shipmentPackageSeqId: "01"})
        })
    }
})

feature(
    "a stock user receives a purchase order: the receipt opened from the order, a line, an over-receipt refused, the rest as expected",
    {
        when() {
            return asStock(() => {
                const opened = post("Shipment/ReceivePurchase/ensureReceipt", {orderId: state.orderId, orderPartSeqId: "01"})
                const shipmentId = rows("mantle.shipment.ShipmentItemSource", {orderId: state.orderId})[0]?.shipmentId
                state.shipmentId = shipmentId
                const line = post("Shipment/ShipmentDetail/receiveLine", {
                    shipmentId,
                    operationKey: "spec-rp-1",
                    receiveProductId: PRODUCT,
                    quantityAccepted: "3"
                })
                const afterLine = sum(rows("mantle.product.receipt.AssetReceipt", {shipmentId}), "quantityAccepted")
                const over = post("Shipment/ShipmentDetail/receiveLine", {
                    shipmentId,
                    operationKey: "spec-rp-2",
                    receiveProductId: PRODUCT,
                    quantityAccepted: "4"
                })
                const afterOver = sum(rows("mantle.product.receipt.AssetReceipt", {shipmentId}), "quantityAccepted")
                // the receipt as the receiver sees it, half received: one qvt render with every check of the screen
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render("apps/marble/Shipment/ShipmentDetail", {shipmentId, lastStandalone: "true"}, null)
                const renderErrors = Array.from(out.errorMessages || []).join(" | ")
                ec.message.clearErrors()
                const all = post("Shipment/ShipmentDetail/receiveAll", {shipmentId, operationKey: "spec-rp-3"})
                const accepted = sum(rows("mantle.product.receipt.AssetReceipt", {shipmentId}), "quantityAccepted")
                const status = rows("mantle.shipment.Shipment", {shipmentId})[0]?.statusId
                return {
                    opened,
                    shipmentId,
                    line,
                    afterLine,
                    over,
                    afterOver,
                    renderErrors,
                    output: String(out.output || ""),
                    all,
                    accepted,
                    status
                }
            })
        },
        then({opened, shipmentId, line, afterLine, over, afterOver, renderErrors, output, all, accepted, status}) {
            opened == ""
            !!shipmentId
            line == ""
            afterLine == 3
            over.includes("OVER_RECEIPT")
            afterOver == 3
            renderErrors == ""
            output.includes("Purchase Shipment " + shipmentId)
            output.includes("ReceiptLines")
            output.includes("ReceiveLineForm")
            output.includes("Receive spec widget")
            output.includes('data-shortcut="w"') || output.includes('shortcut="w"')
            all == ""
            accepted == 5
            status == "ShipDelivered"
        }
    }
)

feature("a sales shipment that is not ready is refused Ship with each blocker named, and stays packed", {
    when() {
        return asStock(() => {
            const shipped = post("Shipment/ShipmentDetail/shipShipment", {shipmentId: "SPEC_RP_SHIP", operationKey: "spec-rp-4"})
            return {shipped, status: rows("mantle.shipment.Shipment", {shipmentId: "SPEC_RP_SHIP"})[0]?.statusId}
        })
    },
    then({shipped, status}) {
        shipped.includes("EMPTY_PACKAGE")
        shipped.includes("TRACKING_REQUIRED")
        status == "ShipPacked"
    }
})
