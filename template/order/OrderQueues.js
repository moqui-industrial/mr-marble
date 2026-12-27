// Find Order's queues and its quick filter (MR-Upgrade §5.3, §6.2 and §6.3 "Queues"). A queue is a saved find
// (FormListFind, data/ZmeMarbleListPresetsData.xml) shown as a link above the list, with a count where the count is cheap.
// The conditions the find's fields cannot say are here, used by the list's find (FindOrder.xml, as an econdition-object)
// and by the counts alike:
// - onlyLate: still open (the find's statuses) and its ship-by or expected delivery date passed;
// - notBilled: a line delivered (issued for a sale, received for a purchase) in a greater quantity than it is billed;
// - notPlaced: not placed yet (a quote's draft, not an accepted quote under change);
// - onlyRecurring: a recurring order, with a cadence (a base of Sales' recurrence, or an order made recurring in place);
// - notAcknowledged: a purchase order its supplier has not acknowledged at its current revision (record#Acknowledgement sets the
//   part's acknowledgedRevision);
// - waitsApproval: placed or in processing, or on hold with a changed revision asked for and not decided (PurchaseApproval.js);
// - a base of Sales' recurrence (purpose OrpRecurringTemplate) is left out but for onlyRecurring or a Purpose chosen: it is a
//   schedule, never an order to ship, bill or close, and Find Order's selection refuses it;
// - quickFilter: the text in the order id, the other party's order id, the external id, or a party's name or id.
// Marble's own entity finds, no service. CC0 plus patent grant.

// The queues in the order shown, each counted (queueCount)
// hemp: mr-marble:outline/FindOrders
const QUEUES = [
    {id: "MARBLE_ORD_APPROVE", label: "To approve", count: true},
    {id: "MARBLE_ORD_HELD", label: "Held", count: true},
    {id: "MARBLE_ORD_SHIP", label: "To ship", count: true},
    {id: "MARBLE_ORD_INVOICE", label: "To invoice", count: true},
    {id: "MARBLE_ORD_DRAFTS", label: "Drafts", count: true},
    {id: "MARBLE_ORD_RECUR", label: "Recurring", count: true},
    {id: "MARBLE_QUOTE_DRAFTS", label: "Quote drafts", count: true},
    {id: "MARBLE_QUOTE_OUT", label: "Quotes out", count: true},
    {id: "MARBLE_PO_APPROVE", label: "PO to approve", count: true},
    {id: "MARBLE_PO_SEND", label: "PO not sent", count: true},
    {id: "MARBLE_PO_LATE", label: "PO late", count: true},
    {id: "MARBLE_PO_UNACK", label: "PO unacknowledged", count: true},
    {id: "MARBLE_PO_BILL", label: "PO to bill", count: true}
]
// The statuses after which a line may be delivered and billed
const DELIVERY_STATUSES = ["OrderApproved", "OrderSent", "OrderCompleted"]
const SKIP_FIELDS = "vendorRoleTypeId,customerRoleTypeId,customerClassificationId,itemTypeEnumId"
const cf = ec.entity.conditionFactory
const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")

// The organizations of the OrgInternal role, once a request
function internalOrgIds() {
    let ids = ec.context.get("marbleInternalOrgIds")
    if (!ids) {
        ids = ec.entity
            .find("mantle.party.PartyRole")
            .condition("roleTypeId", "OrgInternal")
            .selectField("partyId")
            .useCache(true)
            .list()
            .map(row => row.partyId)
        ec.context.put("marbleInternalOrgIds", ids)
    }
    return ids
}

// The kind of order a find lists when none is chosen: a user who works one side only (Sell: sales, Buy: purchases, by the
// edit and approve permissions of each side, as Order Detail's actions) finds that side's; one who works both, or neither,
// every order. The queues shown are the ones shared with the user's groups (ListFind.sharedWithUser).
function defaultType() {
    const holds = list => list.some(permission => ec.user.hasPermission(permission))
    const sales = holds(["SALES_ORDER_EDIT", "SALES_ORDER_APPROVE"])
    const purchase = holds(["PURCHASE_ORDER_EDIT", "PURCHASE_ORDER_APPROVE"])
    return sales && !purchase ? "Sales" : purchase && !sales ? "Purchase" : "Any"
}

// A row's kind and other party: a purchase order when the customer is one of ours and the vendor is not
function rowKind(vendorPartyId, customerPartyId, orderPurposeEnumId, placedDate) {
    const internal = internalOrgIds()
    const purchase = internal.includes(customerPartyId) && !internal.includes(vendorPartyId)
    // a quote until it is placed (OrderScreens.kindOf)
    const quote = orderPurposeEnumId === "OrpSalesQuote" && !placedDate
    return {kind: purchase ? "PO" : quote ? "QT" : "SO", otherPartyId: purchase ? vendorPartyId : customerPartyId}
}

// The most order parts the delivered-not-billed condition names (the queue's own size; past it the newest are kept and the
// screen says so)
const NOT_BILLED_CAP = 5000

// The order parts (of orderType, Sales or Purchase, or any) in a status after approval with a line delivered (issued or
// received) beyond what is billed, found in the database (entity/MarbleOrderViews.xml: each sum is its member's sub-select,
// so the comparison is a condition on each line), the newest NOT_BILLED_CAP of them by entry date, with a warning when
// there are more
// The line conditions of the delivered-not-billed view (entity/MarbleOrderViews.xml): the order's kind (a purchase: the customer
// one of ours and the vendor not, as rowKind; a sale: the vendor one of ours, as the list's role filter; null for any) and a
// line delivered (issued or received) beyond what is billed. What is delivered is in the product's stock unit, what is billed
// in the line's own: a line in its product's unit is compared in the database, one in another unit by Mantle's LineUnits, the
// newest CONVERTED_CAP of them (the list warns when there are more)
const CONVERTED_CAP = 1000
function kindCondition(orderType) {
    const type = String(orderType ?? "").toLowerCase()
    const internal = internalOrgIds().length ? internalOrgIds() : ["_NA_"]
    if (type === "purchase")
        return cf.makeCondition(
            [cf.makeCondition("customerPartyId", "in", internal), cf.makeCondition("vendorPartyId", "not-in", internal, true)],
            "and"
        )
    if (type === "sales") return cf.makeCondition("vendorPartyId", "in", internal)
    return null
}
const either = (...parts) => cf.makeCondition(parts, "or")
const sameUnit = () =>
    either(
        cf.makeCondition("quantityUomId", "is-null", null),
        cf.makeCondition("productAmountUomId", "is-null", null),
        cf.makeConditionToField("quantityUomId", "equals", "productAmountUomId")
    )
const otherUnit = () => cf.makeConditionToField("quantityUomId", "not-equals", "productAmountUomId")
const lineCondition = ({orderId, orderItemSeqId}) => cf.makeCondition({orderId, orderItemSeqId})
// the find's lines in another unit than their product's, the newest CONVERTED_CAP by the date field
function convertedLines(find, dateField, kind, warn) {
    const lines = Array.from(
        find
            .orderBy("-" + dateField + ",-orderId")
            .limit(CONVERTED_CAP + 1)
            .list()
    )
    if (warn && lines.length > CONVERTED_CAP)
        ec.message.addMessage(
            `More than ${CONVERTED_CAP} ${kind} order lines are in another unit than their product's stock; the newest ${CONVERTED_CAP} are looked at`,
            "warning"
        )
    return lines.slice(0, CONVERTED_CAP)
}
const unitsOf = line => ec.resource.script("component://mr-mantle/service/mantle/order/LineUnits.js").of(line)

// The lines of the report Order Issued and Invoiced (mantle.order.OrderItemShipBillSummary): not issued, or issued in another
// quantity than ordered (filterBy issued), the same of what is billed (billed), or either
function notIssuedOrBilled(filterBy, itemTypeEnumIds) {
    const parts = []
    if (filterBy !== "issued")
        parts.push(
            cf.makeCondition("billedQuantity", "is-null", null),
            cf.makeConditionToField("quantity", "not-equals", "billedQuantity")
        )
    if (filterBy !== "billed") {
        parts.push(
            cf.makeCondition("issuedQuantity", "is-null", null),
            cf.makeCondition([sameUnit(), cf.makeConditionToField("quantity", "not-equals", "issuedQuantity")], "and")
        )
        const find = ec.entity
            .find("mantle.order.OrderItemShipBillSummary")
            .condition("vendorRoleTypeId", "OrgInternal")
            .condition("itemTypeEnumId", "in", itemTypeEnumIds)
            .condition(otherUnit())
            .condition("issuedQuantity", "is-not-null", null)
            .selectField("orderId,orderItemSeqId,productId,quantity,quantityUomId,selectedAmount,issuedQuantity,placedDate")
        for (const line of convertedLines(find, "placedDate", "issued", true)) {
            const units = unitsOf(line)
            if (!units.line(line.issuedQuantity).eq(units.quantity)) parts.push(lineCondition(line))
        }
    }
    return either(...parts)
}
function deliveredCondition(kind, warn = false) {
    const delivered = field =>
        cf.makeCondition(
            [
                cf.makeCondition(
                    [cf.makeCondition("billedQuantity", "is-null", null), cf.makeCondition(field, "greater", 0)],
                    "and"
                ),
                cf.makeConditionToField(field, "greater", "billedQuantity")
            ],
            "or"
        )
    const open = [cf.makeCondition([sameUnit(), either(delivered("issuedQuantity"), delivered("receivedQuantity"))], "and")]
    let find = ec.entity
        .find("marble.order.OrderItemDeliveryBilling")
        .condition("partStatusId", "in", DELIVERY_STATUSES)
        .condition(otherUnit())
        .condition(either(cf.makeCondition("issuedQuantity", "greater", 0), cf.makeCondition("receivedQuantity", "greater", 0)))
    if (kind) find = find.condition(kind)
    for (const line of convertedLines(find, "entryDate", "delivered", warn)) {
        const units = unitsOf(line)
        const beyond = moved => units.exceeds(units.line(moved), line.billedQuantity)
        if (beyond(line.issuedQuantity) || beyond(line.receivedQuantity)) open.push(lineCondition(line))
    }
    return either(...open)
}
function notBilledParts(orderType) {
    let find = ec.entity
        .find("marble.order.OrderItemDeliveryBilling")
        .condition("partStatusId", "in", DELIVERY_STATUSES)
        .selectField("orderId,orderPartSeqId,entryDate")
        .distinct(true)
        .orderBy("-entryDate,-orderId,orderPartSeqId")
        .limit(NOT_BILLED_CAP + 1)
    const kind = kindCondition(orderType)
    if (kind) find = find.condition(kind)
    const parts = Array.from(find.condition(deliveredCondition(kind, true)).list())
    if (parts.length > NOT_BILLED_CAP) {
        ec.message.addMessage(
            `More than ${NOT_BILLED_CAP} order parts are delivered and not billed; the newest ${NOT_BILLED_CAP} by entry date are listed`,
            "warning"
        )
        parts.length = NOT_BILLED_CAP
    }
    return parts
}
// The condition that names order parts, by their place in the order: few orders have more than one or two
function partsCondition(parts) {
    const orderIds = new Map()
    for (const {orderId, orderPartSeqId} of parts)
        if (orderIds.has(orderPartSeqId)) orderIds.get(orderPartSeqId).push(orderId)
        else orderIds.set(orderPartSeqId, [orderId])
    // no part: a condition nothing matches
    if (!orderIds.size) return cf.makeCondition("orderId", "equals", "_NA_")
    return either(
        ...Array.from(orderIds, ([orderPartSeqId, ids]) =>
            cf.makeCondition(
                [cf.makeCondition("orderPartSeqId", "equals", orderPartSeqId), cf.makeCondition("orderId", "in", ids)],
                "and"
            )
        )
    )
}

// The list's conditions beyond its find fields (null for none), from the request's or a saved find's parameters
function condition(parameters) {
    const p = parameters || {}
    const parts = []
    if (p.onlyLate === "true") {
        const now = ec.user.nowTimestamp
        parts.push(
            cf.makeCondition(
                [cf.makeCondition("shipBeforeDate", "less", now), cf.makeCondition("estimatedDeliveryDate", "less", now)],
                "or"
            )
        )
    }
    // not placed yet: a quote's draft, never an accepted quote under change
    if (p.notPlaced === "true") parts.push(cf.makeCondition("placedDate", "is-null", null))
    if (p.onlyRecurring === "true") {
        // a cadence is on the order's recurrence (OrderRecurrence, Mantle's extension of the order, K5), read through the
        // order's filtered view, so the user's organizations bound it
        const recurringIds = Array.from(
            ec.entity
                .find("mantle.order.OrderHeaderAndRecurrence")
                .condition("recurCronExpression", "is-not-null", null)
                .selectField("orderId")
                .orderBy("-entryDate")
                .limit(2000)
                .list()
        ).map(row => row.orderId)
        parts.push(cf.makeCondition("orderId", "in", recurringIds.length ? recurringIds : ["_NA_"]))
    }
    if (p.onlyRecurring !== "true" && !p.orderPurposeEnumId)
        parts.push(cf.makeCondition("orderPurposeEnumId", "not-equals", "OrpRecurringTemplate", true))
    // not acknowledged at the order's current revision (none yet, or an older one's)
    if (p.notAcknowledged === "true")
        parts.push(
            cf.makeCondition(
                [
                    cf.makeCondition("acknowledgedRevision", "is-null", null),
                    cf.makeConditionToField("acknowledgedRevision", "not-equals", "orderRevision")
                ],
                "or"
            )
        )
    // a purchase order that waits for an approval: placed, or held for a changed revision not decided yet
    if (p.waitsApproval === "true") {
        const held = ec.resource.script("component://mr-marble/template/order/PurchaseApproval.js").heldForApproval()
        const placed = cf.makeCondition("partStatusId", "in", ["OrderPlaced", "OrderProcessing"])
        parts.push(held.length ? either(placed, cf.makeCondition("orderId", "in", held)) : placed)
    }
    if (p.notBilled === "true") parts.push(partsCondition(notBilledParts(p.orderType)))
    const quick = listFind.quickCondition(
        p.quickFilter,
        ["orderId", "otherPartyOrderId", "externalId"],
        ["customerPartyId", "vendorPartyId"]
    )
    if (quick) parts.push(quick)
    return parts.length ? cf.makeCondition(parts, "and") : null
}

// The order parts a queue finds, as the list finds them (its find fields, the role filters and the conditions above)
function queueFind(formListFindId) {
    return listFind.queueFind("mantle.order.OrderPartFindView", formListFindId, {
        skipFields: SKIP_FIELDS,
        keyFields: "orderId,orderPartSeqId",
        more(p, find) {
            const type = String(p.orderType || defaultType()).toLowerCase()
            if (type === "sales") find = find.condition("vendorRoleTypeId", "OrgInternal")
            if (type === "purchase") find = find.condition("customerRoleTypeId", "OrgInternal")
            return find.condition(condition(p))
        }
    })
}

// A queue's count: the order parts its find names. A billing queue (notBilled) is counted on the delivered-not-billed view
// itself, its distinct order parts in one query with the saved find's fields the view has (the part's status) and its kind:
// exact, with no list of ids (the list itself names the newest NOT_BILLED_CAP parts)
function queueCount(formListFindId) {
    const p = listFind.findParameters(formListFindId)
    if (p.notBilled !== "true") return queueFind(formListFindId).count()
    return listFind
        .queueFind("marble.order.OrderItemDeliveryBilling", formListFindId, {
            skipFields: SKIP_FIELDS,
            keyFields: "orderId,orderPartSeqId",
            more(parameters, find) {
                const kind = kindCondition(parameters.orderType || defaultType())
                const delivered = find.condition("partStatusId", "in", DELIVERY_STATUSES).condition(deliveredCondition(kind))
                return kind ? delivered.condition(kind) : delivered
            }
        })
        .count()
}

// The queues as links: {id, label, count (null when not counted), active}
function queueLinks(activeFindId) {
    return listFind.queueLinks(QUEUES, activeFindId, queueCount, {cacheName: "FindOrder"})
}

;({
    QUEUES,
    defaultType,
    internalOrgIds,
    rowKind,
    notBilledParts,
    notIssuedOrBilled,
    condition,
    queueFind,
    queueCount,
    queueLinks
})
