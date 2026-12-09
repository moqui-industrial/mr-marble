// Find Order's queues and its quick filter (MR-Upgrade §5.3, §6.2 and §6.3 "Queues"). A queue is a saved find
// (FormListFind, data/ZmeMarbleListPresetsData.xml) shown as a link above the list, with a count where the count is cheap.
// The conditions the find's fields cannot say are here, used by the list's find (FindOrder.xml, as an econdition-object)
// and by the counts alike:
// - onlyLate: still open (the find's statuses) and its ship-by or expected delivery date passed;
// - notBilled: a line delivered (issued for a sale, received for a purchase) in a greater quantity than it is billed;
// - quickFilter: the text in the order id, the other party's order id, the external id, or a party's name or id.
// Marble's own entity finds, no service. CC0 plus patent grant.

// The queues in the order shown; those without count show none (their find reads every delivery and billing)
const QUEUES = [
    {id: "MARBLE_ORD_APPROVE", label: "To approve", count: true},
    {id: "MARBLE_ORD_HELD", label: "Held", count: true},
    {id: "MARBLE_ORD_SHIP", label: "To ship", count: true},
    {id: "MARBLE_ORD_INVOICE", label: "To invoice", count: false},
    {id: "MARBLE_ORD_DRAFTS", label: "Drafts", count: true},
    {id: "MARBLE_PO_APPROVE", label: "PO to approve", count: true},
    {id: "MARBLE_PO_SEND", label: "PO not sent", count: true},
    {id: "MARBLE_PO_LATE", label: "PO late", count: true},
    {id: "MARBLE_PO_BILL", label: "PO received not billed", count: false}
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

// A row's kind and other party: a purchase order when the customer is one of ours and the vendor is not
function rowKind(vendorPartyId, customerPartyId) {
    const internal = internalOrgIds()
    const purchase = internal.includes(customerPartyId) && !internal.includes(vendorPartyId)
    return {kind: purchase ? "PO" : "SO", otherPartyId: purchase ? vendorPartyId : customerPartyId}
}

// The orders (of orderType, Sales or Purchase, or any) with a line delivered beyond what is billed
function notBilledOrderIds(orderType) {
    const type = String(orderType ?? "").toLowerCase()
    let parts = ec.entity
        .find("mantle.order.OrderPart")
        .condition("statusId", "in", DELIVERY_STATUSES)
        .selectField("orderId,vendorPartyId,customerPartyId")
        .list()
    if (type === "sales" || type === "purchase") {
        parts = parts.filter(part => (rowKind(part.vendorPartyId, part.customerPartyId).kind === "PO") === (type === "purchase"))
    }
    const orderIds = Array.from(new Set(parts.map(part => part.orderId)))
    if (!orderIds.length) return []
    const delivered = {}
    const add = (map, row, quantity) => {
        const key = row.orderId + ":" + row.orderItemSeqId
        map[key] = toDecimal(map[key] ?? 0).add(quantity ?? 0)
    }
    for (const row of ec.entity
        .find("mantle.product.issuance.AssetIssuance")
        .condition("orderId", "in", orderIds)
        .selectField("orderId,orderItemSeqId,quantity")
        .list())
        add(delivered, row, row.quantity)
    for (const row of ec.entity
        .find("mantle.product.receipt.AssetReceipt")
        .condition("orderId", "in", orderIds)
        .selectField("orderId,orderItemSeqId,quantityAccepted")
        .list())
        add(delivered, row, row.quantityAccepted)
    const billed = {}
    for (const row of ec.entity
        .find("mantle.order.OrderItemBilling")
        .condition("orderId", "in", orderIds)
        .selectField("orderId,orderItemSeqId,quantity")
        .list())
        add(billed, row, row.quantity)
    const out = new Set()
    for (const key of Object.keys(delivered)) {
        if (delivered[key].compare(0) > 0 && delivered[key].compare(billed[key] ?? 0) > 0) out.add(key.split(":")[0])
    }
    return Array.from(out)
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
    if (p.notBilled === "true") {
        const ids = notBilledOrderIds(p.orderType)
        // no order: a condition nothing matches
        parts.push(cf.makeCondition("orderId", "in", ids.length ? ids : ["_NA_"]))
    }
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
            const type = String(p.orderType ?? "").toLowerCase()
            if (type === "sales") find = find.condition("vendorRoleTypeId", "OrgInternal")
            if (type === "purchase") find = find.condition("customerRoleTypeId", "OrgInternal")
            return find.condition(condition(p))
        }
    })
}

// The queues as links: {id, label, count (null when not counted), active}
function queueLinks(activeFindId) {
    return listFind.queueLinks(QUEUES, activeFindId, id => queueFind(id).count())
}

;({QUEUES, internalOrgIds, rowKind, notBilledOrderIds, condition, queueFind, queueLinks})
