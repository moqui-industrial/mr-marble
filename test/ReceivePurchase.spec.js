// Receiving a purchase order on Marble's screens (plan/MR-Upgrade.md §6.3 A, §6.8 A; template/shipment/ShipmentReceive.xml,
// Shipment/ReceivePurchase.xml): a MarbleErpStock user, not in ADMIN, opens the order part's receipt from the order, receives
// a line in Shipment Detail's entry row, is refused an over-receipt by name (nothing posts), and receives the rest as
// expected, which delivers the receipt; Shipment Detail of the receipt renders once in qvt with its header band, its lines
// and the entry row. A packed sales shipment that is not ready is refused Ship with its blockers named
// (template/shipment/ShipmentShip.xml). The rules are Mantle's (mr-mantle test/shipment/WarehouseReceiving,
// WarehouseShipping); this checks the screens' wiring. Adjust Stock previews again after a stale post, and Receive Purchase
// does not show another organization's order. Artifact authorization is on for the user's requests.
// The receive and bill paths (Dec 11, plan/impl-d11-paths.md): Stock lists the order among its purchase orders to receive (the
// POs to receive queue of Find Shipment, what is left counted as Mantle counts it, a rejection handled and a line in cases
// compared in each, another organization's left out) and may Receive from Order Detail, a buyer without the Shipment
// screens may not; once received, the order leaves the list, and a Money user bills the delivered receipt from
// Accounting (Find Invoice's Bill a receipt), which then leaves Received, not billed; another organization's receipt is not
// found. The organization bills receipts by hand (receiptInvoiceSelfBilledOnly), so the delivery does not bill it.
// Run: ./moq test mr-marble --spec ReceivePurchase
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_RP_ORG",
    SUPPLIER = "SPEC_RP_SUPP",
    CUSTOMER = "SPEC_RP_CUST",
    FACILITY = "SPEC_RP_FAC",
    PRODUCT = "SPEC_RP_P1",
    STOCK = "SPEC_RP_STOCK",
    BUY = "SPEC_RP_BUY",
    MONEY = "SPEC_RP_MONEY"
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
const asStock = run => asUser(STOCK, run)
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

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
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
            // a stock, a buy and a money user of the organization, each in its group alone
            for (const [userId, userGroupId] of [
                [STOCK, "MarbleErpStock"],
                [BUY, "MarbleErpBuy"],
                [MONEY, "MarbleErpMoney"]
            ]) {
                if (userId !== STOCK) {
                    make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
                    make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
                }
                make("moqui.security.UserAccount", {
                    userId,
                    username: userId.toLowerCase(),
                    partyId: userId,
                    currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                    passwordHashType: "SHA"
                })
                make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: since})
                make("mantle.party.PartyRelationship", {
                    fromPartyId: userId,
                    toPartyId: ORG,
                    relationshipTypeEnumId: "PrtAgent",
                    toRoleTypeId: "OrgInternal",
                    fromDate: since
                })
            }
            // the organization bills its receipts by hand: the delivery leaves the receipt to bill
            make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: ORG, baseCurrencyUomId: "USD"})
            // its AccountingPolicy's (R42)
            serve("mantle.ledger.LedgerServices.store#OrganizationSwitches", {
                organizationPartyId: ORG,
                settings: {receiptInvoiceSelfBilledOnly: "Y"},
                changeReason: "Spec receipt bills"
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
            // two approved purchase orders of the organization, as Mantle's PurchaseRemainders counts what is left: two
            // ordered, one accepted and one rejected (nothing left); one case of six ordered, five each accepted (still due)
            make("moqui.basic.Uom", {uomId: "SPEC_RP_CASE", uomTypeEnumId: "UT_OTHER_MEASURE", description: "Case of six"})
            make("moqui.basic.UomConversion", {
                uomConversionId: "SPEC_RP_CASE",
                uomId: "SPEC_RP_CASE",
                toUomId: "OTH_ea",
                conversionFactor: 6
            })
            for (const [orderId, quantity, quantityUomId, accepted, rejected] of [
                ["SPEC_RP_REJ_PO", 2, null, 1, 1],
                ["SPEC_RP_UNIT_PO", 1, "SPEC_RP_CASE", 5, 0]
            ]) {
                make("mantle.order.OrderHeader", {
                    orderId,
                    statusId: "OrderApproved",
                    currencyUomId: "USD",
                    entryDate: ec.user.nowTimestamp
                })
                make("mantle.order.OrderPart", {
                    orderId,
                    orderPartSeqId: "01",
                    statusId: "OrderApproved",
                    vendorPartyId: SUPPLIER,
                    customerPartyId: ORG,
                    facilityId: FACILITY
                })
                make("mantle.order.OrderItem", {
                    orderId,
                    orderItemSeqId: "01",
                    orderPartSeqId: "01",
                    itemTypeEnumId: "ItemInventory",
                    productId: PRODUCT,
                    quantity,
                    quantityUomId,
                    unitAmount: 4
                })
                // a receipt row as the count reads it, written as a row: without its asset and posting, so with the
                // entity rules off (the stock owner rule wants an asset or a shipment) and its organization given
                const ecaWasDisabled = ec.artifactExecution.disableEntityEca()
                try {
                    ec.entity
                        .makeValue("mantle.product.receipt.AssetReceipt")
                        .setAll({
                            assetReceiptId: orderId,
                            orderId,
                            orderItemSeqId: "01",
                            productId: PRODUCT,
                            organizationPartyId: ORG,
                            quantityAccepted: accepted,
                            quantityRejected: rejected,
                            receivedDate: ec.user.nowTimestamp
                        })
                        .create()
                } finally {
                    if (!ecaWasDisabled) ec.artifactExecution.enableEntityEca()
                }
            }
            // another internal organization's purchase order
            make("mantle.party.Party", {partyId: "SPEC_RP_OTHER", partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: "SPEC_RP_OTHER", organizationName: "Spec other org"})
            make("mantle.party.PartyRole", {partyId: "SPEC_RP_OTHER", roleTypeId: "OrgInternal"})
            make("mantle.order.OrderHeader", {
                orderId: "SPEC_RP_OTHER_PO",
                statusId: "OrderApproved",
                currencyUomId: "USD",
                entryDate: ec.user.nowTimestamp
            })
            make("mantle.order.OrderPart", {
                orderId: "SPEC_RP_OTHER_PO",
                orderPartSeqId: "01",
                statusId: "OrderApproved",
                vendorPartyId: SUPPLIER,
                customerPartyId: "SPEC_RP_OTHER"
            })
            // with a line of two, one received on a delivered receipt not billed
            make("mantle.order.OrderItem", {
                orderId: "SPEC_RP_OTHER_PO",
                orderItemSeqId: "01",
                orderPartSeqId: "01",
                itemTypeEnumId: "ItemInventory",
                productId: PRODUCT,
                quantity: 2,
                unitAmount: 4
            })
            make("mantle.shipment.Shipment", {
                shipmentId: "SPEC_RP_OTHER_RCPT",
                shipmentTypeEnumId: "ShpTpPurchase",
                statusId: "ShipDelivered",
                fromPartyId: SUPPLIER,
                toPartyId: "SPEC_RP_OTHER"
            })
            // written as a row: without its asset and posting, so with the entity rules off and its organization given
            const ecaWasDisabled = ec.artifactExecution.disableEntityEca()
            try {
                ec.entity
                    .makeValue("mantle.product.receipt.AssetReceipt")
                    .setAll({
                        assetReceiptId: "SPEC_RP_OTHER_AR",
                        shipmentId: "SPEC_RP_OTHER_RCPT",
                        orderId: "SPEC_RP_OTHER_PO",
                        orderItemSeqId: "01",
                        productId: PRODUCT,
                        organizationPartyId: "SPEC_RP_OTHER",
                        quantityAccepted: 1,
                        receivedDate: ec.user.nowTimestamp
                    })
                    .create()
            } finally {
                if (!ecaWasDisabled) ec.artifactExecution.enableEntityEca()
            }
        })
    }
})

// Stock's purchase orders to receive (ShipmentQueues.receiveFind, the list's find and Find Shipment's queue alike) and Order
// Detail's Receive (OrderScreens.mayReceivePurchase): read as each user under the area's screen (its grant and entity
// filters), no render
const shipmentQueues = () => ec.resource.script("component://mr-marble/template/shipment/ShipmentQueues.js")
const underArea = (area, run) =>
    ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/" + area + ".xml", run)
const toReceive = () =>
    underArea("Shipment", () =>
        Array.from(shipmentQueues().receiveFind().list()).map(row => row.orderId + ":" + row.orderPartSeqId)
    )
feature(
    "a stock user lists the order to receive (not another organization's) and receives it: the receipt opened from the order, a line, an over-receipt refused, the rest as expected, the order no longer listed",
    {
        when() {
            return asStock(() => {
                const opened = post("Shipment/ReceivePurchase/ensureReceipt", {orderId: state.orderId, orderPartSeqId: "01"})
                // Stock's purchase orders to receive (the request set the user's organizations and facilities) and Order
                // Detail's Receive, before anything is received
                const listed = toReceive()
                const mayReceive = ec.resource.script("component://mr-marble/template/order/OrderScreens.js").mayReceivePurchase()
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
                const listedAfter = toReceive()
                const accepted = sum(rows("mantle.product.receipt.AssetReceipt", {shipmentId}), "quantityAccepted")
                const status = rows("mantle.shipment.Shipment", {shipmentId})[0]?.statusId
                return {
                    listed,
                    listedAfter,
                    mayReceive,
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
        then({
            listed,
            listedAfter,
            mayReceive,
            opened,
            shipmentId,
            line,
            afterLine,
            over,
            afterOver,
            renderErrors,
            output,
            all,
            accepted,
            status
        }) {
            listed.includes(state.orderId + ":01")
            !listed.includes("SPEC_RP_OTHER_PO:01")
            // Mantle's remainder: a rejection counts as handled, a line in cases is compared in its product's units
            !listed.includes("SPEC_RP_REJ_PO:01")
            listed.includes("SPEC_RP_UNIT_PO:01")
            mayReceive == true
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
            !listedAfter.includes(state.orderId + ":01")
        }
    }
)

// The receipt the first feature delivered: a buyer is not offered Receive, and a Money user bills the receipt from Find
// Invoice (billReceipt, create#InvoiceFromSource of the receipt), opening the bill; a second bill (the receipt no longer
// listed) and another organization's receipt are refused
const accountQueues = () => ec.resource.script("component://mr-marble/template/account/AccountQueues.js")
const toBill = () => underArea("Accounting", () => Array.from(accountQueues().receiptFind().list()).map(row => row.shipmentId))
feature("a buyer may not Receive, and Money bills the delivered receipt from Accounting, once, its own only", {
    when() {
        const buyMayReceive = asUser(BUY, () =>
            ec.resource.script("component://mr-marble/template/order/OrderScreens.js").mayReceivePurchase()
        )
        return asUser(MONEY, () => {
            const before = toBill()
            const bill = parameters =>
                ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render("apps/marble/Accounting/Invoice/FindInvoice/billReceipt", parameters, "post")
            const out = bill({shipmentId: state.shipmentId, operationKey: "spec-rp-bill-1"})
            const billed = {
                errors:
                    Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : ""),
                location: String(out.header("Location") ?? "")
            }
            ec.message.clearErrors()
            const invoiceIds = [
                ...new Set(rows("mantle.product.receipt.AssetReceipt", {shipmentId: state.shipmentId}).map(row => row.invoiceId))
            ]
            const invoice = invoiceIds[0] ? rows("mantle.account.invoice.Invoice", {invoiceId: invoiceIds[0]})[0] : null
            const again = post("Accounting/Invoice/FindInvoice/billReceipt", {
                shipmentId: state.shipmentId,
                operationKey: "spec-rp-bill-2"
            })
            const other = post("Accounting/Invoice/FindInvoice/billReceipt", {
                shipmentId: "SPEC_RP_OTHER_RCPT",
                operationKey: "spec-rp-bill-3"
            })
            const otherReceipt = rows("mantle.product.receipt.AssetReceipt", {assetReceiptId: "SPEC_RP_OTHER_AR"})[0]
            const otherAfter = otherReceipt ? (otherReceipt.invoiceId ?? null) : "missing"
            return {buyMayReceive, before, billed, invoiceIds, invoice, again, other, otherAfter}
        })
    },
    then({buyMayReceive, before, billed, invoiceIds, invoice, again, other, otherAfter}) {
        buyMayReceive == false
        before.includes(state.shipmentId)
        billed.errors == ""
        invoiceIds.length == 1 && !!invoiceIds[0]
        invoice.fromPartyId == SUPPLIER && invoice.toPartyId == ORG
        billed.location.includes("EditInvoice") && billed.location.includes(invoiceIds[0])
        again.includes("not a delivered receipt with stock to bill")
        other.includes("not a delivered receipt with stock to bill")
        otherAfter == null
    }
})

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

// Adjust Stock (Asset/Asset/FindSummary/AdjustStock.xml): a post whose preview is stale (PREVIEW_CHANGED) previews again with a
// warning, not an error, so the fresh fingerprint is the one posted next; it then posts. On the stock the first feature
// received (five at PICK1).
feature("a stale adjustment previews again and the fresh preview posts", {
    when() {
        return asStock(() => {
            const bucket = {
                productId: PRODUCT,
                facilityId: FACILITY,
                locationSeqId: "PICK1",
                ownerPartyId: ORG,
                statusId: "AstAvailable",
                mode: "delta",
                quantity: "1"
            }
            const preview = () => {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render(
                        "apps/marble/Asset/Asset/FindSummary/AdjustStock",
                        Object.assign({lastStandalone: "true"}, bucket),
                        null
                    )
                ec.message.clearErrors()
                return (String(out.output || "").match(/previewFingerprint':'([^']+)'/) || [])[1] || null
            }
            const reason = system(
                () =>
                    Array.from(
                        ec.entity.find("moqui.basic.Enumeration").condition("enumTypeId", "InventoryVarianceReason").list()
                    ).find(row => row.enumCode != "scrap")?.enumId
            )
            const postWith = (operationKey, previewFingerprint) =>
                post(
                    "Asset/Asset/FindSummary/AdjustStock/postAdjustment",
                    Object.assign({operationKey, previewFingerprint, varianceReasonEnumId: reason}, bucket)
                )
            const onHand = () =>
                sum(rows("mantle.product.asset.Asset", {productId: PRODUCT, facilityId: FACILITY}), "quantityOnHandTotal")
            const before = onHand()
            const stale = postWith("spec-rp-adj-1", "stale-fingerprint")
            const afterStale = onHand()
            const fresh = preview()
            const posted = postWith("spec-rp-adj-2", fresh)
            return {before, stale, afterStale, fresh, posted, after: onHand()}
        })
    },
    then({before, stale, afterStale, fresh, posted, after}) {
        stale == ""
        afterStale == before
        !!fresh && fresh != "stale-fingerprint"
        posted == ""
        after == before + 1
    }
})

// Receive Purchase reads the order through the user's organization filters: another organization's purchase order is not
// shown to a member of the first.
feature("Receive Purchase does not show another organization's order", {
    when() {
        return asStock(() => {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("qvt")
                .render(
                    "apps/marble/Shipment/ReceivePurchase",
                    {orderId: "SPEC_RP_OTHER_PO", orderPartSeqId: "01", lastStandalone: "true"},
                    null
                )
            const errors =
                Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
            ec.message.clearErrors()
            return {errors, output: String(out.output || "")}
        })
    },
    then({errors, output}) {
        errors.includes("not found")
        !output.includes("Receive PO SPEC_RP_OTHER_PO")
    }
})
