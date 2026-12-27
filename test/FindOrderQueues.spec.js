// Find Order as a power user's list (MR-Upgrade §5.3, plan/impl-lists-a.md): its queues, saved finds of
// data/ZmeMarbleListPresetsData.xml with the conditions of template/order/OrderQueues.js, find the right orders; the quick
// filter finds an order by its id, the other party's reference or a party's name (an _ in it is itself); and an action on
// the selected order parts reports each one's result, refusing one whose status the action does not start from and a Send
// of a sales order, and acting on the selected part of an order alone. The queues and the quick filter
// run the list's own find (OrderQueues.queueFind and condition) on spec orders; one qvt render shows the queues, the
// selection and a quick filter; one post of the selected-row action.
// Run: ./moq test mr-marble --spec FindOrderQueues
const webroot = "component://webroot/screen/webroot.xml"
const SELLER = "ORG_ZIZI_RETAIL"
const CUSTOMER = "SPEC_FOQ_CUST"
const SUPPLIER = "SPEC_FOQ_SUPP"
const DAY = 24 * 60 * 60 * 1000

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const queues = () => ec.resource.script("component://mr-marble/template/order/OrderQueues.js")
const status = (orderId, orderPartSeqId = "01") =>
    sys(() => ec.entity.find("mantle.order.OrderPart").condition({orderId, orderPartSeqId}).one().statusId)
// an order of two parts, outside the queues' expectations
const TWO = "SPEC_FOQ_TWO"
// and one whose first part is shipped and not billed, the second not shipped
const HALF = "SPEC_FOQ_HALF"
// delivered and not billed, between two others: no sale of ours, so neither listed nor counted
const OTHERS = "SPEC_FOQ_OTHERS"

// An order of one part and one line: a sale from the seller to the customer, or a purchase from the supplier
function order(
    orderId,
    statusId,
    {
        purchase = false,
        vendorPartyId = purchase ? SUPPLIER : SELLER,
        otherPartyOrderId = null,
        estimatedDeliveryDate = null,
        channel = null,
        currencyUomId = "USD",
        line = {}
    } = {}
) {
    make("mantle.order.OrderHeader", {
        orderId,
        statusId,
        currencyUomId,
        entryDate: ec.user.nowTimestamp,
        placedDate: ec.user.nowTimestamp,
        salesChannelEnumId: channel
    })
    make("mantle.order.OrderPart", {
        orderId,
        orderPartSeqId: "01",
        statusId,
        otherPartyOrderId,
        estimatedDeliveryDate,
        vendorPartyId,
        customerPartyId: purchase ? SELLER : CUSTOMER,
        partTotal: 10
    })
    make(
        "mantle.order.OrderItem",
        Object.assign(
            {
                orderId,
                orderItemSeqId: "01",
                orderPartSeqId: "01",
                itemTypeEnumId: "ItemProduct",
                itemDescription: "FOQSPEC line",
                quantity: 2,
                unitAmount: 5
            },
            line
        )
    )
}
const ORDERS = {
    placed: "SPEC_FOQ_PLACED",
    held: "SPEC_FOQ_HELD",
    toShip: "SPEC_FOQ_SHIP",
    shipped: "SPEC_FOQ_SHIPPED",
    billed: "SPEC_FOQ_BILLED",
    boxBilled: "SPEC_FOQ_BOX_BILL",
    boxOpen: "SPEC_FOQ_BOX_OPEN",
    draft: "SPEC_FOQ_DRAFT",
    cart: "SPEC_FOQ_CART",
    completed: "SPEC_FOQ_DONE",
    poPlaced: "SPEC_FOQ_PO_PLACED",
    poLate: "SPEC_FOQ_PO_LATE",
    poSoon: "SPEC_FOQ_PO_SOON",
    poReceived: "SPEC_FOQ_PO_RCVD",
    // on hold with a changed revision asked for approval, and one its buyer holds
    poRevised: "SPEC_FOQ_PO_REV",
    poHeld: "SPEC_FOQ_PO_HELD"
}
const SPEC_IDS = Object.values(ORDERS)

spec({
    setupSpec() {
        login("john.doe")
        make("mantle.party.Party", {partyId: CUSTOMER, pseudoId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Foqspec Quickfind Buyer"})
        make("mantle.party.Party", {partyId: SUPPLIER, pseudoId: SUPPLIER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: SUPPLIER, organizationName: "Foqspec Supplier"})
        order(ORDERS.placed, "OrderPlaced", {otherPartyOrderId: "FOQ-REF-7781"})
        order(ORDERS.held, "OrderHold")
        order(ORDERS.toShip, "OrderApproved")
        order(ORDERS.shipped, "OrderCompleted")
        order(ORDERS.billed, "OrderCompleted")
        // two boxes of four pieces
        const box = {productId: "SPEC_FOQ_PIECE", quantityUomId: "SPEC_FOQ_bx4"}
        make("mantle.product.Product", {productId: box.productId, productName: "Foqspec piece", amountUomId: "OTH_ea"})
        make("moqui.basic.Uom", {uomId: box.quantityUomId, abbreviation: "bx4", uomTypeEnumId: "UT_OTHER_MEASURE"})
        make("moqui.basic.UomConversion", {uomId: box.quantityUomId, toUomId: "OTH_ea", conversionFactor: 4})
        order(ORDERS.boxBilled, "OrderCompleted", {line: box})
        order(ORDERS.boxOpen, "OrderCompleted", {line: box})
        order(ORDERS.draft, "OrderOpen")
        order(ORDERS.cart, "OrderOpen", {channel: "ScWeb"})
        order(ORDERS.completed, "OrderCompleted")
        order(ORDERS.poPlaced, "OrderPlaced", {purchase: true})
        order(ORDERS.poLate, "OrderApproved", {purchase: true, estimatedDeliveryDate: new Date(Date.now() - DAY)})
        order(ORDERS.poSoon, "OrderApproved", {purchase: true, estimatedDeliveryDate: new Date(Date.now() + 10 * DAY)})
        order(ORDERS.poReceived, "OrderCompleted", {purchase: true})
        for (const orderId of [ORDERS.poRevised, ORDERS.poHeld]) order(orderId, "OrderHold", {purchase: true})
        make("mantle.order.OrderHoldReason", {
            orderId: ORDERS.poRevised,
            holdTypeEnumId: "OhtChange",
            startedRevision: 1,
            appliedRevision: 2,
            placedDate: ec.user.nowTimestamp
        })
        make("mantle.order.OrderHoldReason", {
            orderId: ORDERS.poHeld,
            holdTypeEnumId: "OhtPurchase",
            placedDate: ec.user.nowTimestamp
        })
        make("mantle.approval.Approval", {
            approvalKindEnumId: "PasOrder",
            recordEntityName: "mantle.order.OrderHeader",
            recordId: ORDERS.poRevised,
            recordRevision: "2",
            organizationPartyId: SELLER,
            statusId: "ApvPending",
            requestedDate: ec.user.nowTimestamp
        })
        order(TWO, "OrderPlaced")
        make("mantle.order.OrderPart", {
            orderId: TWO,
            orderPartSeqId: "02",
            statusId: "OrderPlaced",
            vendorPartyId: SELLER,
            customerPartyId: CUSTOMER
        })
        order(HALF, "OrderCompleted")
        const second = {orderId: HALF, orderPartSeqId: "02"}
        make("mantle.order.OrderPart", {...second, statusId: "OrderCompleted", vendorPartyId: SELLER, customerPartyId: CUSTOMER})
        make("mantle.order.OrderItem", {...second, orderItemSeqId: "02", itemTypeEnumId: "ItemProduct", quantity: 1, unitAmount: 5})
        // delivered: two shipped of the sale (none billed), one and one of the billed sale (two billed), eight pieces of each
        // sale of two boxes (two boxes billed, and one), three received of the purchase
        const asset = sys(() => ec.entity.find("mantle.product.asset.Asset").limit(1).list()[0])
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: "SPEC_FOQ_ISS1",
            assetId: asset.assetId,
            orderId: ORDERS.shipped,
            orderItemSeqId: "01",
            quantity: 2,
            issuedDate: ec.user.nowTimestamp
        })
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: "SPEC_FOQ_ISS2",
            assetId: asset.assetId,
            orderId: ORDERS.billed,
            orderItemSeqId: "01",
            quantity: 1,
            issuedDate: ec.user.nowTimestamp
        })
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: "SPEC_FOQ_ISS3",
            assetId: asset.assetId,
            orderId: ORDERS.billed,
            orderItemSeqId: "01",
            quantity: 1,
            issuedDate: ec.user.nowTimestamp
        })
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: HALF,
            assetId: asset.assetId,
            orderId: HALF,
            orderItemSeqId: "01",
            quantity: 2,
            issuedDate: ec.user.nowTimestamp
        })
        order(OTHERS, "OrderCompleted", {vendorPartyId: SUPPLIER})
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: OTHERS,
            assetId: asset.assetId,
            orderId: OTHERS,
            orderItemSeqId: "01",
            quantity: 2,
            issuedDate: ec.user.nowTimestamp
        })
        const invoiceItem = sys(() => ec.entity.find("mantle.account.invoice.InvoiceItem").limit(1).list()[0])
        const billed = (orderItemBillingId, orderId, quantity) =>
            make("mantle.order.OrderItemBilling", {
                orderItemBillingId,
                orderId,
                orderItemSeqId: "01",
                invoiceId: invoiceItem.invoiceId,
                invoiceItemSeqId: invoiceItem.invoiceItemSeqId,
                quantity,
                amount: 10
            })
        billed("SPEC_FOQ_BIL", ORDERS.billed, 2)
        for (const [orderId, boxes] of [
            [ORDERS.boxBilled, 2],
            [ORDERS.boxOpen, 1]
        ]) {
            make("mantle.product.issuance.AssetIssuance", {
                assetIssuanceId: orderId,
                assetId: asset.assetId,
                orderId,
                orderItemSeqId: "01",
                quantity: 8,
                issuedDate: ec.user.nowTimestamp
            })
            billed(orderId, orderId, boxes)
        }
        make("mantle.product.receipt.AssetReceipt", {
            assetReceiptId: "SPEC_FOQ_RCV",
            assetId: asset.assetId,
            orderId: ORDERS.poReceived,
            orderItemSeqId: "01",
            quantityAccepted: 3,
            receivedDate: ec.user.nowTimestamp
        })
    }
})

feature("each queue finds its orders among the spec's", {
    when() {
        const found = {}
        for (const queue of queues().QUEUES) {
            found[queue.id] = sys(() =>
                queues()
                    .queueFind(queue.id)
                    .condition("orderId", "in", SPEC_IDS)
                    .list()
                    .map(row => row.orderId)
                    .sort()
            )
        }
        return {found}
    },
    then({found}) {
        found.MARBLE_ORD_APPROVE == [ORDERS.placed]
        found.MARBLE_ORD_HELD == [ORDERS.held, ORDERS.poRevised, ORDERS.poHeld].sort()
        found.MARBLE_ORD_SHIP == [ORDERS.toShip]
        found.MARBLE_ORD_INVOICE == [ORDERS.shipped, ORDERS.boxOpen].sort()
        found.MARBLE_ORD_DRAFTS == [ORDERS.draft]
        found.MARBLE_PO_APPROVE == [ORDERS.poPlaced, ORDERS.poRevised].sort()
        found.MARBLE_PO_SEND == [ORDERS.poLate, ORDERS.poSoon].sort()
        found.MARBLE_PO_LATE == [ORDERS.poLate]
        found.MARBLE_PO_BILL == [ORDERS.poReceived]
    }
})

feature("To invoice lists the part of an order that is shipped and not billed, as it is counted", {
    when() {
        return sys(() => ({
            parts: queues()
                .queueFind("MARBLE_ORD_INVOICE")
                .condition("orderId", HALF)
                .list()
                .map(row => row.orderPartSeqId),
            listed: queues().queueFind("MARBLE_ORD_INVOICE").count(),
            counted: queues().queueCount("MARBLE_ORD_INVOICE")
        }))
    },
    then({parts, listed, counted}) {
        parts == ["01"]
        listed == counted
    }
})

// Receive Item offers the cost, started at the order's for one piece, to who reads product costs and the accounting (Full, Money)
// and to an administrator, as whom it renders here. Stock and Make receive with no cost field, and Mantle takes the order's cost
// for a piece by itself (mr-mantle test/shipment/WarehouseReceiving)
feature("stock issued on a line sold by the box is shown and priced in boxes, and a receipt starts at the cost of a piece", {
    when() {
        const shipmentId = "SPEC_FOQ_IN",
            productId = "SPEC_FOQ_PIECE"
        const key = {shipmentId, productId}
        // two orders of two equal lines: three at 0.125 in dollars, one at 0.5 in yen
        for (const [currencyUomId, quantity, unitAmount] of [
            ["USD", 3, 0.125],
            ["JPY", 1, 0.5]
        ]) {
            const line = {orderId: "SPEC_FOQ_BOX_" + currencyUomId, quantity, unitAmount, productId}
            order(line.orderId, "OrderApproved", {currencyUomId, line})
            make("mantle.order.OrderItem", {
                ...line,
                ...{orderItemSeqId: "02", orderPartSeqId: "01", itemTypeEnumId: "ItemProduct"}
            })
        }
        make("mantle.shipment.Shipment", {
            shipmentId,
            shipmentTypeEnumId: "ShpTpIncoming",
            statusId: "ShipScheduled",
            fromPartyId: SELLER,
            toPartyId: CUSTOMER
        })
        make("mantle.shipment.ShipmentRouteSegment", {shipmentId, shipmentRouteSegmentSeqId: "01"})
        make("mantle.shipment.ShipmentItem", {...key, quantity: 8})
        make("mantle.shipment.ShipmentItemSource", {...key, orderId: ORDERS.boxOpen, orderItemSeqId: "01", quantity: 8})
        const render = (path, parameters) =>
            sys(() =>
                ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render("apps/marble/" + path, Object.assign({lastStandalone: "true"}, parameters), null)
            ).output
        const costOffered = username => {
            ec.user.internalLoginUser(username)
            try {
                const access = ec.resource.script("component://mr-marble/template/basic/AreaAccess.js")
                return access.productCosts() && access.givesCosts()
            } finally {
                ec.user.internalLoginUser("john.doe")
            }
        }
        return {
            report: render("Accounting/Reports/OrderIssuedInvoiced", {orderId: "SPEC_FOQ_BOX", orderId_op: "begins", filterBy: "both"}),
            receipt: render("Shipment/ShipmentDetail/ReceiveItem", key),
            offered: ["john.doe", "marble.full", "marble.money", "marble.stock", "marble.make"].filter(costOffered)
        }
    },
    then({report, receipt, offered}) {
        offered == ["john.doe", "marble.full", "marble.money"]
        // all of the other's two boxes are issued, as eight pieces, and billed
        report.includes(ORDERS.boxOpen) && !report.includes(ORDERS.boxBilled)
        // two boxes at 5.00, not eight
        !report.includes("40.00")
        // and two lines of 0.38 and two of 1 yen: each rounded to its order's currency, then totalled (Big-Reviews1 3.6)
        report.includes("12.76")
        receipt.includes("1.25")
    }
})

feature("the quick filter finds an order by its id, the other party's reference or a party's name", {
    when() {
        const find = text =>
            sys(() =>
                ec.entity
                    .find("mantle.order.OrderPartFindView")
                    .condition(queues().condition({quickFilter: text}))
                    .condition("orderId", "in", SPEC_IDS)
                    .selectField("orderId")
                    .distinct(true)
                    .list()
                    .map(row => row.orderId)
                    .sort()
            )
        return {
            byId: find("spec_foq_po_l"),
            byRef: find("foq-ref-7781"),
            byName: find("quickfind buyer"),
            byNone: find("nothing like this")
        }
    },
    then({byId, byRef, byName, byNone}) {
        byId == [ORDERS.poLate]
        byRef == [ORDERS.placed]
        // every sale is to the spec customer, none of the purchases
        byName.length == 10 && byName.includes(ORDERS.placed) && !byName.includes(ORDERS.poLate)
        byNone.length == 0
    }
})

feature("Find Order shows the queues with counts, the selection and a quick filter's orders", {
    when() {
        const out = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .renderMode("qvt")
            .render("apps/marble/Order/FindOrder", {quickFilter: "FOQ-REF-7781", lastStandalone: "true"}, null)
        const errors = Array.from(out.errorMessages || []).join(" | ")
        ec.message.clearErrors()
        return {status: out.status, errors, output: String(out.output || "")}
    },
    then({status, errors, output}) {
        status == 200 && errors == ""
        output.includes("formListFindId=MARBLE_ORD_HELD") && output.includes("To approve") && output.includes("PO to bill")
        output.includes(ORDERS.placed) && !output.includes(ORDERS.held)
        output.includes("ApproveSelected") && output.includes("CloseSelected")
        // a row is selected as its order part; the peek's key is the order
        output.includes(`'${ORDERS.placed}:01'`) && output.includes("'keyField':'orderId'")
        // each New form carries a key of its own render (SHL-UI-004)
        new Set(output.match(/'createFormKey':'[^']{24}'/g)).size == 3
    }
})

// a user's write anywhere in Marble starts new queue counts, so a hold made on Order Detail shows in Find Order's Held at
// once, not after the 60 seconds the counts are kept (plan/ui-review-buy.md BUY-UI-003): kept between two reads, and
// counted again after a POST to one of Marble's transitions
feature("queue counts are kept between reads and counted again after the user's write", {
    when() {
        const lists = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
        let counted = 0
        const read = () =>
            lists.queueLinks([{id: "MARBLE_ORD_HELD", label: "Held"}], null, () => ++counted, {cacheName: "SpecCounts"})[0].count
        const first = read()
        const kept = read()
        ec.screen
            .makeTest()
            .rootScreen(webroot)
            .render("apps/marble/Order/FindOrder/actOnSelected", {selectedAction: "close"}, "post")
        ec.message.clearAll()
        const afterWrite = read()
        return {first, kept, afterWrite}
    },
    then({first, kept, afterWrite}) {
        first == 1 && kept == 1
        afterWrite == 2
    }
})

// one selected-row action of Find Order, and the messages it gave
function act(selectedAction, parts, extra = {}) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render(
            "apps/marble/Order/FindOrder/actOnSelected",
            Object.assign(
                {
                    selectedOrderParts: parts.join(","),
                    selectedAction,
                    keep: JSON.stringify({formListFindId: "MARBLE_ORD_APPROVE"})
                },
                extra
            ),
            "post"
        )
    const messages = Array.from(ec.message.messages || [])
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearAll()
    return {errors, messages}
}

feature("an action on the selected order parts reports each one's result, Send only a purchase order's, a part alone", {
    when() {
        const capture = ec.factory.getTool("MailCapture")
        // the supplier's order address; Retail, which buys, has its own in the demo data
        make("mantle.party.contact.ContactMech", {
            contactMechId: "SPEC_FOQ_EM",
            contactMechTypeEnumId: "CmtEmailAddress",
            infoString: "orders@foqspec.example.com"
        })
        make("mantle.party.contact.PartyContactMech", {
            partyId: SUPPLIER,
            contactMechId: "SPEC_FOQ_EM",
            contactMechPurposeId: "EmailOrder",
            fromDate: 0
        })
        capture.enable()
        capture.clear()
        const done = {
            approve: act("approve", [ORDERS.placed + ":01", ORDERS.completed + ":01"]),
            send: act("send", [ORDERS.toShip + ":01", ORDERS.poSoon + ":01"]),
            hold: act("hold", [TWO + ":01"], {holdTypeEnumId: "OhtManual", holdComment: "Spec hold of one part"}),
            placed: status(ORDERS.placed),
            completed: status(ORDERS.completed),
            toShip: status(ORDERS.toShip),
            poSoon: status(ORDERS.poSoon),
            twoFirst: status(TWO, "01"),
            twoSecond: status(TWO, "02"),
            mails: capture.count()
        }
        capture.reset()
        return done
    },
    then({mails, approve, send, hold, placed, completed, toShip, poSoon, twoFirst, twoSecond}) {
        approve.errors == "" && send.errors == "" && hold.errors == ""
        approve.messages.includes(`Order ${ORDERS.placed} approved`)
        approve.messages.includes(`Order ${ORDERS.completed} not approved: it is Completed`)
        placed == "OrderApproved"
        completed == "OrderCompleted"
        send.messages.includes(`Order ${ORDERS.toShip} not sent: not a purchase order`)
        // emailed to the supplier, which the result names (BUY-UI-007)
        send.messages.includes(`Order ${ORDERS.poSoon} sent to orders@foqspec.example.com`) && mails == 1
        toShip == "OrderApproved"
        poSoon == "OrderSent"
        hold.messages.includes(`Order ${TWO} held`)
        twoFirst == "OrderHold"
        twoSecond == "OrderPlaced"
    }
})
