// Order Detail's writes after the record pass (MR-Upgrade §5.4, §6.1, §6.2, D10; plan/impl-orders.md), where the screen's
// wiring is the logic: the Hold dialog holds through hold#Order with its type and reason (and a hold without a reason is
// refused), the Release dialog releases that hold with its comment and the order is then approved; a row's entered price
// takes its reason and the entry row adds a line at a price with its reason; Find Order's New dialogs make purpose-bound
// orders (create#SalesOrder, create#Quote, create#PurchaseOrder; with a store and no seller, the store's organization), and
// one sent twice opens the first order, while one changed in between makes another (SHL-UI-004). One
// html render of Order Detail (RecordPeek renders it in qvt) carries the header band, the keys of the actions, the open
// hold, the lines' price source and the entry row, no legacy Create Return on a sale part, and for a part approved before the
// hold its reason and Propose change in place of its edits. What an approved order keeps is refused by the transitions of Order
// Detail and Order Items too, and so is Un-approve; its handling is not, nor a purchase order's Un-approve. The rules themselves (the
// hold types' permissions, the organization, the price reason, the batch) are Mantle's and tested there.
// Run: ./moq test mr-marble --spec OrderDetailActions
const webroot = "component://webroot/screen/webroot.xml"
const SELLER = "ORG_ZIZI_RETAIL"
const CUSTOMER = "SPEC_ODA_CUST"
const SUPPLIER = "ZiddlemanInc"
const ORDER = "SPEC_ODA_SO"
const DRAFT = "SPEC_ODA_DRAFT"
const APPROVED = "SPEC_ODA_APPROVED"
// the key of a note as the html render's Delete Note link posts it (the hold feature's render, read by the notes feature)
let renderedNoteId = null
const storedOrderNote = () => sys(() => ec.resource.script("component://mr-mantle/service/mantle/order/OrderNotes.js").list(ORDER)[0])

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
const one = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).one())
// a post to a transition, with its messages and errors and the order it opens
function post(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    const result = {
        errors: Array.from(out.errorMessages || []).join(" | "),
        messages: Array.from(ec.message.messages || []).join(" | "),
        orderId: (/[?&]orderId=([^&]+)/.exec(String(out.header("Location") || "")) || [])[1] || null
    }
    ec.message.clearAll()
    return result
}
// whether a user with no SALES_TEAM_VIEW sets who looks after each part
function withoutSalesTeam(parts) {
    logout()
    try {
        return sys(() => parts.map(ec.resource.script("component://mr-marble/template/order/OrderScreens.js").mayAssign))
    } finally {
        login("john.doe")
    }
}
// two service products of the demo data: the fixture's line, and the entry row's
const products = () =>
    sys(() =>
        Array.from(
            ec.entity
                .find("mantle.product.Product")
                .condition("productTypeEnumId", "PtService")
                .orderBy("productId")
                .limit(2)
                .list()
        )
    )
// an order of one part and one line, a sale of the seller to the spec customer
function order(orderId, statusId) {
    make("mantle.order.OrderHeader", {orderId, statusId, currencyUomId: "USD", entryDate: ec.user.nowTimestamp, orderRevision: 1})
    make("mantle.order.OrderPart", {orderId, orderPartSeqId: "01", statusId, vendorPartyId: SELLER, customerPartyId: CUSTOMER})
    make("mantle.order.OrderItem", {
        orderId,
        orderItemSeqId: "01",
        orderPartSeqId: "01",
        itemTypeEnumId: "ItemProduct",
        productId: products()[0].productId,
        itemDescription: "ODASPEC line",
        quantity: 2,
        unitAmount: 5
    })
}

spec({
    setupSpec() {
        login("john.doe")
        make("mantle.party.Party", {partyId: CUSTOMER, pseudoId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Odaspec Buyer"})
        make("mantle.party.PartyRole", {partyId: CUSTOMER, roleTypeId: "Customer"})
        order(ORDER, "OrderPlaced")
        // a second part of the order approved before the first one
        make("mantle.order.OrderPart", {
            orderId: ORDER,
            orderPartSeqId: "02",
            statusId: "OrderApproved",
            vendorPartyId: SELLER,
            customerPartyId: CUSTOMER
        })
        make("mantle.order.OrderItem", {
            orderId: ORDER,
            orderItemSeqId: "02",
            orderPartSeqId: "02",
            itemTypeEnumId: "ItemProduct",
            productId: products()[1].productId,
            itemDescription: "ODASPEC approved line",
            quantity: 2,
            unitAmount: 5
        })
        order(DRAFT, "OrderOpen")
        order(APPROVED, "OrderApproved")
        make("mantle.account.payment.Payment", {orderId: ORDER, orderPartSeqId: "01", fromPartyId: CUSTOMER, toPartyId: SELLER, amount: 10,
            amountUomId: "USD", paymentTypeEnumId: "PtInvoicePayment", paymentInstrumentEnumId: "PiCompanyCheck", statusId: "PmntPromised"})
        // placed, so its confirmation may be resent; one shipment of its line (round 2 tier B, the Shipments box)
        sys(() =>
            ec.service
                .sync()
                .name("update#mantle.order.OrderHeader")
                .parameters({orderId: ORDER, placedDate: ec.user.nowTimestamp})
                .call()
        )
        make("mantle.shipment.Shipment", {
            shipmentId: "SPEC_ODA_SHIP",
            shipmentTypeEnumId: "ShpTpSales",
            statusId: "ShipInput",
            fromPartyId: SELLER,
            toPartyId: CUSTOMER
        })
        make("mantle.shipment.ShipmentItem", {shipmentId: "SPEC_ODA_SHIP", productId: products()[0].productId, quantity: 2})
        make("mantle.shipment.ShipmentItemSource", {
            shipmentItemSourceId: "SPEC_ODA_SHIP",
            shipmentId: "SPEC_ODA_SHIP",
            productId: products()[0].productId,
            orderId: ORDER,
            orderItemSeqId: "01",
            quantity: 2
        })
    }
})

feature("the Hold dialog holds with its type and reason; a release with a comment returns the order, which is then approved", {
    when() {
        const base = "apps/marble/Order/OrderDetail/"
        const noReason = post(base + "holdOrder", {orderId: ORDER, holdTypeEnumId: "OhtManual", holdComment: " "})
        const afterNoReason = one("mantle.order.OrderPart", {orderId: ORDER, orderPartSeqId: "01"}).statusId
        const hold = post(base + "holdOrder", {
            orderId: ORDER,
            holdTypeEnumId: "OhtManual",
            holdComment: "ODASPEC customer asked to wait"
        })
        const reason = one("mantle.order.OrderHoldReason", {orderId: ORDER})
        const held = one("mantle.order.OrderHeader", {orderId: ORDER}).statusId
        // a note of the user's, so the render has its Edit Note and Delete Note
        post(base + "createNote", {orderId: ORDER, noteText: "ODASPEC note"})
        // the Audit dialog has the changes of the custom fields the user sees: specOdaShut is for the members of no group, and for
        // whoever administers custom fields, which the user does not while the page renders
        sys(() => {
            for (const [fieldKey, limitToGroups] of [["specOdaOpen", "N"], ["specOdaShut", "Y"]]) {
                ec.entity.makeValue("moqui.entity.CustomField").setAll({customFieldId: "SPEC_" + fieldKey, entityName: "mantle.order.OrderHeader", fieldKey,
                    label: fieldKey, fieldTypeEnumId: "CftText", limitToGroups}).create()
            }
            ec.entity.find("mantle.order.OrderHeader").condition("orderId", ORDER).one()
                .set("customFields", {specOdaOpen: "ODASPEC for all", specOdaShut: "ODASPEC for few"}).update()
        })
        const administers = sys(() =>
            Array.from(ec.entity.find("moqui.security.UserGroupPermission").condition("userPermissionId", "CUSTOM_FIELD_ADMIN").list())
        )
        const signInAgain = () => {
            logout()
            login("john.doe")
        }
        let page
        try {
            sys(() => administers.forEach(row => row.delete()))
            signInAgain()
            // the record's html render while held: band, keys, the open hold, the lines' price source, the entry row (not while placed)
            const render = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("html")
                .render("apps/marble/Order/OrderDetail", {orderId: ORDER}, null)
            page = {
                status: render.status,
                errors: Array.from(render.errorMessages || []).join(" | "),
                output: String(render.output || "")
            }
        } finally {
            ec.message.clearAll()
            sys(() => administers.forEach(row => ec.entity.makeValue("moqui.security.UserGroupPermission").setAll(row.getMap()).createOrUpdate()))
            signInAgain()
        }
        // the communicationEventId input of the Delete Note link's form
        const deleteForm = (/<form\b[^>]*action="[^"]*\/deleteNote"[^>]*>([\s\S]*?)<\/form>/.exec(page.output) || [])[1] || ""
        const noteInput = (/<input\b[^>]*name="communicationEventId"[^>]*>/.exec(deleteForm) || [])[0] || ""
        renderedNoteId = (/\bvalue="([^"]*)"/.exec(noteInput) || [])[1] || null
        const release = post(base + "releaseHold", {
            orderId: ORDER,
            orderHoldReasonId: reason?.orderHoldReasonId,
            releaseComment: "ODASPEC ready"
        })
        const released = one("mantle.order.OrderHoldReason", {orderId: ORDER})
        const afterRelease = one("mantle.order.OrderHeader", {orderId: ORDER}).statusId
        // the status bar's moves: a status it does not move to is refused, and Approved approves
        const cancel = post(base + "changeOrderStatus", {orderId: ORDER, statusId: "OrderCancelled"})
        const afterCancel = one("mantle.order.OrderHeader", {orderId: ORDER}).statusId
        const approve = post(base + "changeOrderStatus", {
            orderId: ORDER,
            statusId: "OrderApproved",
            orderRevision: one("mantle.order.OrderHeader", {orderId: ORDER}).orderRevision
        })
        return {
            noReason,
            afterNoReason,
            hold,
            reason,
            held,
            page,
            release,
            released,
            afterRelease,
            cancel,
            afterCancel,
            approve,
            approved: one("mantle.order.OrderHeader", {orderId: ORDER}).statusId
        }
    },
    then({
        noReason,
        afterNoReason,
        hold,
        reason,
        held,
        page,
        release,
        released,
        afterRelease,
        cancel,
        afterCancel,
        approve,
        approved
    }) {
        noReason.errors.includes("Give the reason for the hold") && afterNoReason == "OrderPlaced"
        hold.errors == "" && held == "OrderHold"
        reason.holdTypeEnumId == "OhtManual" && reason.holdComment == "ODASPEC customer asked to wait"
        page.status == 200 && page.errors == "" && !/Error rendering|Exception in render/.test(page.output)
        page.output.includes("SO " + ORDER + " · ")
        page.output.includes("Holds (1)") && page.output.includes("ODASPEC customer asked to wait")
        page.output.includes("ODASPEC for all") && !page.output.includes("ODASPEC for few")
        page.output.includes('accesskey="p"') &&
            page.output.includes('id="HoldOrderDialog-button"') &&
            page.output.includes('id="ReleaseHoldDialog-button"')
        page.output.includes("Price From") && page.output.includes("ODASPEC line")
        // the part's payment is updated and authorized in the side of the order's organization
        ;["UpdatePaymentForm", "GatewayAuthorizeForm"].every(form => RegExp("<form[^>]*" + form + '(?:(?!</form>)[^])*name="organizationPartyId"[^>]*value="' +
            SELLER + '"(?:(?!</form>)[^])*name="direction"[^>]*value="receivable"').test(page.output))
        // Re-Calc Prices names the part it is for, which its service asks for
        /<form\b[^>]*action="[^"]*\/recalcOrderPartItemAmounts"(?:(?!<\/form>)[^])*name="orderPartSeqId"/.test(page.output)
        // round 2 tier B: the confirmation resent (M), the shipments in their box
        page.output.includes('id="ResendConfirmationDialog-button"') && page.output.includes('accesskey="M"')
        page.output.includes("Shipments (1)") && page.output.includes("SPEC_ODA_SHIP")
        // the part approved before the hold: why it stays as it is, the way to change it, and the edits of the other part only
        page.output.includes("Part 02 of order " + ORDER + " was approved before its hold; propose a change of it")
        page.output.includes('id="ProposeChangeDialog-button"')
        // Edit Part and the Ship Calc, Tax Calc and Promos switches of the first, how the second is handled; one entry row
        page.output.match(/<form[^>]*action="[^"]*\/updateOrderPart"/g).length == 5
        page.output.match(/<form[^>]*action="[^"]*\/addLine"/g).length == 1
        // a sale part's return is Return… (the customer return policy), never the legacy Create Return of a purchase part
        !page.output.includes("createReturnFromOrder")
        release.errors == "" && released.releaseComment == "ODASPEC ready" && afterRelease == "OrderPlaced"
        cancel.errors.includes("does not move an order to OrderCancelled") && afterCancel == "OrderPlaced"
        approve.errors == "" && approved == "OrderApproved"
    }
})

feature("a row's entered price takes its reason, and the entry row adds a line at a price with its reason", {
    when() {
        const base = "apps/marble/Order/OrderDetail/"
        const noReason = post(base + "updateItem", {
            orderId: DRAFT,
            orderItemSeqId: "01",
            unitAmount: "4",
            quantity: "2",
            requireInventory: "false"
        })
        const afterNoReason = one("mantle.order.OrderItem", {orderId: DRAFT, orderItemSeqId: "01"})
        const entered = post(base + "updateItem", {
            orderId: DRAFT,
            orderItemSeqId: "01",
            unitAmount: "4",
            quantity: "2",
            priceOverrideReason: "ODASPEC price match",
            requireInventory: "false"
        })
        const item = one("mantle.order.OrderItem", {orderId: DRAFT, orderItemSeqId: "01"})
        const product = products()[1]
        const added = post(base + "addLine", {
            orderId: DRAFT,
            orderPartSeqId: "01",
            productId: product.productId,
            quantity: "3",
            unitAmount: "9",
            priceOverrideReason: "ODASPEC quoted"
        })
        const line = sys(
            () => ec.entity.find("mantle.order.OrderItem").condition({orderId: DRAFT, productId: product.productId}).list()[0]
        )
        return {noReason, afterNoReason, entered, item, added, line}
    },
    then({noReason, afterNoReason, entered, item, added, line}) {
        noReason.errors.includes("PRICE_REASON_REQUIRED") && toDecimal(afterNoReason.unitAmount).toNumber() == 5
        entered.errors == "" && toDecimal(item.unitAmount).toNumber() == 4 && item.priceSource == "manual"
        item.priceOverrideReason == "ODASPEC price match"
        added.errors == "" &&
            line != null &&
            toDecimal(line.quantity).toNumber() == 3 &&
            toDecimal(line.unitAmount).toNumber() == 9
        line.priceOverrideReason == "ODASPEC quoted" && line.priceSource == "manual"
    }
})

feature("Find Order's New dialogs make a sales order, a quote and a purchase order through their purpose's services", {
    when() {
        const base = "apps/marble/Order/FindOrder/"
        const created = (path, name = path, fields = null) => {
            const parameters = fields
                ? Object.assign({customerPartyId: CUSTOMER, orderName: "ODASPEC " + name}, fields)
                : {
                      createFormKey: "ODASPEC" + path,
                      vendorPartyId: path == "createPurchaseOrder" ? SUPPLIER : SELLER,
                      customerPartyId: path == "createPurchaseOrder" ? SELLER : CUSTOMER,
                      orderName: "ODASPEC " + name,
                      priority: "2"
                  }
            const out = post(base + path, parameters)
            // the same rendered form sent again, and the sales order's changed after going Back
            const again = fields ? null : post(base + path, parameters)
            const edited =
                path == "createSalesOrder" && !fields ? post(base + path, Object.assign({}, parameters, {priority: "3"})) : null
            const order = out.orderId ? one("mantle.order.OrderHeader", {orderId: out.orderId}) : null
            const part = order ? one("mantle.order.OrderPart", {orderId: order.orderId, orderPartSeqId: "01"}) : null
            const made = sys(() =>
                ec.entity
                    .find("mantle.order.OrderHeader")
                    .condition("orderName", "ODASPEC " + name)
                    .count()
            )
            return {
                out,
                again,
                edited,
                made,
                purpose: order?.orderPurposeEnumId ?? null,
                status: order?.statusId ?? null,
                part
            }
        }
        return {
            sales: created("createSalesOrder"),
            quote: created("createQuote"),
            purchase: created("createPurchaseOrder"),
            // a store with Vendor Org left empty sells as the store's organization (the terminal leaves the one choice unchosen)
            storeOnly: created("createSalesOrder", "store only", {productStoreId: "POPC_DEFAULT"})
        }
    },
    then({sales, quote, purchase, storeOnly}) {
        storeOnly.out.errors == "" && storeOnly.part.vendorPartyId == SELLER
        sales.out.errors == "" && sales.purpose == "OrpSalesOrder" && sales.status == "OrderOpen" && sales.part.priority == 2
        quote.out.errors == "" && quote.purpose == "OrpSalesQuote"
        purchase.out.errors == "" && purchase.status == "OrderOpen" && purchase.part.customerPartyId == SELLER
        purchase.part.vendorPartyId == SUPPLIER
        // the form sent twice opens the first order; changed, it makes another
        sales.again.errors == "" && sales.again.orderId == sales.out.orderId
        quote.again.errors == "" && quote.again.orderId == quote.out.orderId && quote.made == 1
        purchase.again.errors == "" && purchase.again.orderId == purchase.out.orderId && purchase.made == 1
        sales.edited.errors == "" && sales.edited.orderId != null && sales.edited.orderId != sales.out.orderId && sales.made == 2
    }
})

feature("an approved sales order's address, facility, terms and lines are refused by Marble's transitions, its handling is not", {
    when() {
        const part = {orderId: APPROVED, orderPartSeqId: "01"}
        const line = {orderId: APPROVED, orderItemSeqId: "01"}
        const detail = "apps/marble/Order/OrderDetail/"
        const items = "apps/marble/Order/OrderItems/"
        const contact = {address1: "1 Odaspec Street", city: "Springfield", postalCode: "11111", countryGeoId: "USA"}
        return {
            refused: {
                facility: post(detail + "updateOrderPart", {...part, facilityId: "ZIRET_WH", priority: "2"}),
                taxCalc: post(items + "updateOrderPart", {...part, disableTaxCalc: "Y"}),
                method: post(detail + "setOrderBillingShippingInfo", {...part, carrierAndShipmentMethod: "_NA_:ShMthGround"}),
                address: post(detail + "storeOrderAddress", {...part, ...contact}),
                close: post(detail + "cancelOrderItem", line),
                closeOnItems: post(items + "cancelOrderItem", line),
                unapprove: post(detail + "unapproveOrder", {orderId: APPROVED}),
                unapprovePart: post(detail + "unapproveOrder", part),
                place: post(detail + "placeOrder", {orderId: APPROVED})
            },
            handling: post(detail + "updateOrderPart", {...part, priority: "3", customerPartyId: CUSTOMER}),
            // what the line's and the part's Close are offered by
            offered: sys(() =>
                ec.resource.script("component://mr-marble/template/order/OrderScreens.js").approvedOrder(APPROVED, [part])
            ),
            // what Un-approve and Place are offered by: not on an approved sales order, and on a purchase order as ever
            places: sys(() => {
                const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
                make("mantle.order.OrderHeader", {
                    orderId: "SPEC_ODA_PO",
                    statusId: "OrderApproved",
                    currencyUomId: "USD",
                    orderRevision: 1
                })
                make("mantle.order.OrderPart", {
                    ...part,
                    orderId: "SPEC_ODA_PO",
                    statusId: "OrderApproved",
                    vendorPartyId: SUPPLIER,
                    customerPartyId: SELLER
                })
                return [APPROVED, DRAFT, "SPEC_ODA_PO"].map(orderId => screens.approvedOrder(orderId, [part]).place)
            }),
            purchase: post(detail + "unapproveOrder", {orderId: "SPEC_ODA_PO"}),
            purchaseStatus: one("mantle.order.OrderHeader", {orderId: "SPEC_ODA_PO"}).statusId,
            part: one("mantle.order.OrderPart", part),
            quantity: one("mantle.order.OrderItem", line).quantity,
            assigns: withoutSalesTeam([APPROVED, "SPEC_ODA_PO"].map(orderId => one("mantle.order.OrderPart", {...part, orderId})))
        }
    },
    then({refused, handling, offered, places, purchase, purchaseStatus, part, quantity, assigns}) {
        // who looks after a sale is set by who sees them there, and after a purchase by who edits it
        assigns == [false, true]
        const {place, ...approved} = refused
        Object.keys(approved).filter(name => !approved[name].errors.includes("ORDER_APPROVED")) == []
        // Place starts from no approved order
        place.errors.includes("STATUS_INVALID") && part.statusId == "OrderApproved"
        places[0].includes("is Approved; propose a change of it") && places[1] == null && places[2] == null
        purchase.errors == "" && purchaseStatus == "OrderPlaced"
        refused.close.errors.includes("propose a change of it") && refused.address.errors.includes("propose a change of it")
        handling.errors == "" && toDecimal(part.priority).toNumber() == 3
        part.facilityId == null && part.disableTaxCalc == null && part.postalContactMechId == null
        toDecimal(quantity).toNumber() == 2
        // the order's one part is closed as the whole order is, which goes on
        offered.byPart["01"].close.includes("propose a change of it") && offered.byPart["01"].closePart == null
    }
})

// The notes box and a part's parties write through Mantle's services (create#, update#, delete#OrderNote, add# and
// remove#OrderPartParty; MR-Upgrade §11, round 2), whose rules (the organization, the edit permission, the author) are
// tested in Mantle (OrderNotes)
feature("a note is added, changed and deleted, and a part's party added and removed, through Mantle's order services", {
    when() {
        const base = "apps/marble/Order/OrderDetail/"
        // the note the hold feature added, by the key its rendered Delete Note link posts
        const note = storedOrderNote()
        const communicationEventId = renderedNoteId
        const empty = post(base + "createNote", {orderId: ORDER, noteText: " "})
        const changed = post(base + "updateNote", {orderId: ORDER, communicationEventId, noteText: "ODASPEC note changed"})
        const afterChange = storedOrderNote()?.noteText
        const deleted = post(base + "deleteNote", {orderId: ORDER, communicationEventId})
        const key = {orderId: DRAFT, orderPartSeqId: "01", partyId: SUPPLIER, roleTypeId: "CustomerShipFrom"}
        const partyAdded = post(base + "createOrderPartParty", key)
        const partyRow = one("mantle.order.OrderPartParty", key)
        const partyRemoved = post(base + "deleteOrderPartParty", key)
        return {communicationEventId, note, empty, changed, afterChange, deleted, partyAdded, partyRow, partyRemoved}
    },
    then({communicationEventId, note, empty, changed, afterChange, deleted, partyAdded, partyRow, partyRemoved}) {
        communicationEventId != null && note.noteText == "ODASPEC note" && note.userId == ec.user.userId
        empty.errors.includes("NOTE_REQUIRED")
        changed.errors == "" && afterChange == "ODASPEC note changed"
        deleted.errors == "" && storedOrderNote() == null
        partyAdded.errors == "" && partyRow != null
        partyRemoved.errors == "" &&
            one("mantle.order.OrderPartParty", {orderId: DRAFT, orderPartSeqId: "01", partyId: SUPPLIER}) == null
    }
})

// A line's Details dialog (EditItem) lists its reservations: the cells read the row (existingRes, assetLot), not a
// section-iterate's entry, which threw before; and a change in its History with no user has a blank By, not "[]" (MR
// Upgrade phase 4, plan/impl-terminal.md). The order was approved before its hold, so no field of the line is open.
feature("a line's details list its reservations, a change with no user has no By, and an approved order's line is not edited", {
    when() {
        const orderId = "SPEC_ODA_RES"
        make("mantle.product.Product", {
            productId: "SPEC_ODA_GOOD",
            productName: "ODASPEC good",
            productTypeEnumId: "PtAsset",
            assetTypeEnumId: "AstTpInventory",
            ownerPartyId: SELLER
        })
        make("mantle.order.OrderHeader", {
            orderId,
            statusId: "OrderOpen",
            currencyUomId: "USD",
            entryDate: ec.user.nowTimestamp,
            orderRevision: 1
        })
        make("mantle.order.OrderPart", {
            orderId,
            orderPartSeqId: "01",
            statusId: "OrderOpen",
            vendorPartyId: SELLER,
            customerPartyId: CUSTOMER
        })
        make("mantle.order.OrderItem", {
            orderId,
            orderItemSeqId: "01",
            orderPartSeqId: "01",
            itemTypeEnumId: "ItemProduct",
            productId: "SPEC_ODA_GOOD",
            itemDescription: "ODASPEC good",
            quantity: 2,
            unitAmount: 5
        })
        make("mantle.product.asset.Asset", {
            assetId: "SPEC_ODA_ASSET",
            assetTypeEnumId: "AstTpInventory",
            productId: "SPEC_ODA_GOOD",
            statusId: "AstAvailable",
            ownerPartyId: SELLER,
            quantityOnHandTotal: 5,
            availableToPromiseTotal: 3
        })
        make("mantle.product.issuance.AssetReservation", {
            assetReservationId: "SPEC_ODA_RES",
            assetId: "SPEC_ODA_ASSET",
            productId: "SPEC_ODA_GOOD",
            orderId,
            orderItemSeqId: "01",
            quantity: 2,
            quantityNotAvailable: 0,
            quantityNotIssued: 2
        })
        // a quantity change loaded with the data: no user
        make("moqui.entity.EntityAuditLog", {
            auditHistorySeqId: "SPEC_ODA_AUDIT",
            changedEntityName: "mantle.order.OrderItem",
            changedFieldName: "quantity",
            pkPrimaryValue: orderId,
            pkSecondaryValue: "01",
            newValueText: "2",
            changedDate: ec.user.nowTimestamp
        })
        const held = {statusId: "OrderHold", holdReturnStatusId: "OrderApproved"}
        sys(() => ec.entity.find("mantle.order.OrderHeader").condition({orderId}).updateAll(held))
        sys(() => ec.entity.find("mantle.order.OrderPart").condition({orderId}).updateAll(held))
        const out = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .renderMode("html")
            .render("apps/marble/Order/OrderDetail/EditItem", {orderId, orderItemSeqId: "01"}, null)
        const errors = Array.from(out.errorMessages || []).join(" | ")
        ec.message.clearAll()
        return {errors, output: String(out.output || "")}
    },
    then({errors, output}) {
        errors == ""
        output.includes("SPEC_ODA_ASSET") && !output.includes("Error rendering")
        output.includes("History") && !output.includes("[]")
        !/<input[^>]*type="text"[^>]*name="(unitAmount|quantity)"/.test(output)
    }
})
