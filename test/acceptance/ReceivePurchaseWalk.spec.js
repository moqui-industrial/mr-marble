// The lead task "receive a purchase order" walked in the terminal (plan/MR-Upgrade.md §7 phase 3, §8): a MarbleErpStock user,
// not in ADMIN, opens Receive Purchase from an approved order in the tui render mode, starts the receipt, sees Shipment Detail
// with the order's line, its due quantity and the entry row, receives part of it in the entry row, finishes the short receipt
// by backordering the rest with a reason (delivered), and finds the backordered quantity due on the order's next receipt.
// Each screen is rendered in the tui mode as the terminal client draws it; each action posts the screen's own transition.
// It also leaves a second approved order for the browser walk (client/ReceivePurchaseBrowser.spec.js, which this spec serves as a
// fixture for: test/acceptance/client/suite.js). A complete scenario, so an acceptance test.
// Run: ./moq accept mr-marble --spec ReceivePurchaseWalk
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_RPW_ORG",
    SUPPLIER = "SPEC_RPW_SUPP",
    FACILITY = "SPEC_RPW_FAC",
    PRODUCT = "SPEC_RPW_P1",
    STOCK = "SPEC_RPW_STOCK"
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
const serve = (name, values) => system(() => ec.service.sync().name(name).parameters(values).call())
const make = (entity, values) => serve("create#" + entity, values)
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const sum = (list, field) => list.reduce((total, row) => total + Number(String(row[field] ?? 0)), 0)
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
// a screen in the terminal's render mode: its status, errors and the TUI model as text
function terminal(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .renderMode("tui")
        .render("apps/marble/" + path, parameters, null)
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {status: out.status, errors, output: String(out.output || "")}
}
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return errors
}
// an approved purchase order of the quantity, its name the one the browser walk finds it by
function purchaseOrder(quantity, orderName) {
    const created = serve("mantle.order.OrderServices.create#Order", {
        customerPartyId: ORG,
        vendorPartyId: SUPPLIER,
        currencyUomId: "USD",
        facilityId: FACILITY,
        orderName
    })
    serve("mantle.order.OrderServices.add#OrderProductQuantity", {
        orderId: created.orderId,
        orderPartSeqId: created.orderPartSeqId,
        productId: PRODUCT,
        quantity,
        unitAmount: 4,
        itemTypeEnumId: "ItemInventory"
    })
    serve("mantle.order.OrderServices.place#Order", {orderId: created.orderId})
    serve("mantle.order.OrderServices.approve#Order", {orderId: created.orderId})
    return created.orderId
}
const openReceiptOf = (orderId, except) =>
    [...new Set(rows("mantle.shipment.ShipmentItemSource", {orderId}).map(row => row.shipmentId))]
        .filter(id => id !== except)
        .find(id => ["ShipInput", "ShipScheduled"].includes(rows("mantle.shipment.Shipment", {shipmentId: id})[0]?.statusId))

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            for (const [partyId, roleTypeId] of [
                [ORG, "OrgInternal"],
                [SUPPLIER, "Supplier"]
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
            make("mantle.facility.Facility", {
                facilityId: FACILITY,
                facilityName: "Receiving walk warehouse",
                facilityTypeEnumId: "FcTpWarehouse",
                ownerPartyId: ORG
            })
            make("mantle.facility.FacilityLocation", {
                facilityId: FACILITY,
                locationSeqId: "PICK1",
                locationTypeEnumId: "FltPick"
            })
            make("mantle.product.Product", {
                productId: PRODUCT,
                pseudoId: PRODUCT,
                productName: "Receiving walk widget",
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea",
                ownerPartyId: ORG
            })
            make("mantle.party.Party", {partyId: STOCK, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: STOCK, firstName: "Walk", lastName: "Receiver"})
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
            state.orderId = purchaseOrder(5, "SPEC_RPW terminal walk")
            // the browser walk's order (client/ReceivePurchaseBrowser.spec.js)
            purchaseOrder(4, "SPEC_RPW browser walk")
        })
    }
})

feature("a stock user receives a purchase order in the terminal: start, a line, short with a backorder, the rest due again", {
    when() {
        return asStock(() => {
            const start = terminal("Shipment/ReceivePurchase", {orderId: state.orderId, orderPartSeqId: "01"})
            const started = post("Shipment/ReceivePurchase/ensureReceipt", {
                orderId: state.orderId,
                orderPartSeqId: "01",
                facilityId: FACILITY,
                operationKey: "rpw-1"
            })
            const shipmentId = openReceiptOf(state.orderId)
            const receipt = terminal("Shipment/ShipmentDetail", {shipmentId})
            const line = post("Shipment/ShipmentDetail/receiveLine", {
                shipmentId,
                operationKey: "rpw-2",
                receiveProductId: PRODUCT,
                quantityAccepted: "3"
            })
            const short = post("Shipment/ShipmentDetail/finishReceipt", {
                shipmentId,
                operationKey: "rpw-3",
                choice: "backorder",
                reason: "The supplier shipped three"
            })
            const status = rows("mantle.shipment.Shipment", {shipmentId})[0]?.statusId
            const accepted = sum(rows("mantle.product.receipt.AssetReceipt", {shipmentId}), "quantityAccepted")
            const nextId = openReceiptOf(state.orderId, shipmentId)
            const next = nextId ? terminal("Shipment/ShipmentDetail", {shipmentId: nextId}) : null
            return {start, started, shipmentId, receipt, line, short, status, accepted, nextId, next}
        })
    },
    then({start, started, shipmentId, receipt, line, short, status, accepted, nextId, next}) {
        start.status == 200 && start.errors == ""
        start.output.includes("Start receipt")
        start.output.includes("Receiving walk widget")
        started == ""
        !!shipmentId
        receipt.status == 200 && receipt.errors == ""
        receipt.output.includes("Purchase Shipment " + shipmentId)
        receipt.output.includes("ReceiveLineForm")
        receipt.output.includes("Finish receipt")
        line == ""
        short == ""
        status == "ShipDelivered"
        accepted == 3
        !!nextId
        next.errors == ""
        next.output.includes("Receiving walk widget")
    }
})
