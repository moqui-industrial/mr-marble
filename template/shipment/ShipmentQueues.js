// The queues and the quick filter of Find Shipment (MR-Upgrade §5.3, §6.8 "due columns and an overdue filter"): the saved
// finds of data/ZmeMarbleListPresetsWorkData.xml, and the conditions their find fields cannot say, used by the list's
// find (FindShipment.xml, as an econdition-object) and by the counts alike:
// - parentShipmentType: the shipment types under Incoming or Outgoing (the screen's actions set the same set);
// - onlyOverdue: not yet shipped and its ship-before or estimated ship date passed;
// - arrivingSoon: its estimated arrival within a week, or passed;
// - quickFilter: the text in the shipment id, an order id, their order or a tracking code, or a party's name or id.
// And Stock's purchase orders to receive (Shipment/PurchasesToReceive.xml, plan/impl-d11-paths.md), a queue of its own on Find
// Shipment that lists order parts, not shipments: receiveCondition, receiveFind.
// The queues and the quick filter through template/basic/ListFind.js. Marble's own entity finds, no service. CC0 plus patent grant.

// hemp: mr-marble:outline/FindShipments mr-marble:outline/ReceiveShipment
const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const cf = ec.entity.conditionFactory
const DAY = 24 * 60 * 60 * 1000

// The parts that are given, and-ed; null for none
function and(parts) {
    const given = parts.filter(part => part != null)
    return given.length ? cf.makeCondition(given, "and") : null
}
// A list's queue: its saved find's fields, the list's base (the screen's role or type conditions) and its conditions
const queueFind = (list, id) =>
    listFind.queueFind(list.entity, id, {
        skipFields: list.skipFields,
        keyFields: list.select,
        more: (p, find) => list.base(find, p).condition(list.condition(p))
    })
// The queues that exist, the user's counts kept a minute under the list's cacheName (ListFind.queueLinks)
// (a queue of another list, with its own url, counts itself: countOf)
const queueLinks = (list, activeId) =>
    listFind.queueLinks(
        list.queues,
        activeId,
        id => {
            const queue = list.queues.find(row => row.id === id)
            return queue.countOf ? queue.countOf() : queueFind(list, id).count()
        },
        {cacheName: list.cacheName}
    )

// The shipment types under a parent type (ShpTpIncoming, ShpTpOutgoing), the parent included; null for none
function shipmentTypes(parentShipmentType) {
    if (!parentShipmentType) return null
    const out = [parentShipmentType]
    for (let i = 0; i < out.length; i++) {
        for (const row of ec.entity
            .find("moqui.basic.Enumeration")
            .condition("parentEnumId", out[i])
            .selectField("enumId")
            .useCache(true)
            .list())
            if (!out.includes(row.enumId)) out.push(row.enumId)
    }
    return out
}

// A shipment's direction from its type: "In" (under Incoming), "Out" (under Outgoing), else "" (a transfer, a drop)
function direction(shipmentTypeEnumId) {
    if (!shipmentTypeEnumId) return ""
    if (shipmentTypes("ShpTpIncoming").includes(shipmentTypeEnumId)) return "In"
    if (shipmentTypes("ShpTpOutgoing").includes(shipmentTypeEnumId)) return "Out"
    return ""
}

function shipmentBase(find, p) {
    const types = shipmentTypes(p.parentShipmentType)
    return types ? find.condition("shipmentTypeEnumId", "in", types) : find
}

function shipmentCondition(parameters) {
    const p = parameters || {}
    const now = ec.user.nowTimestamp
    const parts = []
    if (p.onlyOverdue === "true")
        parts.push(
            cf.makeCondition(
                [cf.makeCondition("shipBeforeDate", "less", now), cf.makeCondition("estimatedShipDate", "less", now)],
                "or"
            )
        )
    if (p.arrivingSoon === "true") parts.push(cf.makeCondition("estimatedArrivalDate", "less", new Date(Number(now) + 7 * DAY)))
    // the default find's window (recentOnly): estimated to ship, or entered, within the last year or later; one with neither
    // date (made by a service or loaded) is kept, as its age is not known
    if (p.recentOnly === "true") {
        const yearAgo = new Date(Number(now) - 365 * DAY)
        parts.push(
            cf.makeCondition(
                [
                    cf.makeCondition("estimatedShipDate", "greater-equals", yearAgo),
                    cf.makeCondition("entryDate", "greater-equals", yearAgo),
                    cf.makeCondition(
                        [cf.makeCondition("estimatedShipDate", "is-null", null), cf.makeCondition("entryDate", "is-null", null)],
                        "and"
                    )
                ],
                "or"
            )
        )
    }
    parts.push(
        listFind.quickCondition(
            p.quickFilter,
            ["shipmentId", "orderId", "otherPartyOrderId", "trackingCode"],
            ["fromPartyId", "toPartyId"]
        )
    )
    return and(parts)
}

// The order statuses a purchase is received in (Mantle's Receiving.purchasePart)
const RECEIVE_STATUSES = ["OrderApproved", "OrderSent"]
// The most lines in another unit than their product's that one find compares with Mantle's factor
const CONVERTED_CAP = 200

// The item types whose lines are received (EngItemsProduct, as Mantle's PurchaseRemainders reads them)
function productItemTypes() {
    return Array.from(
        ec.entity
            .find("moqui.basic.EnumGroupMember")
            .condition("enumGroupEnumId", "EngItemsProduct")
            .useCache(true)
            .disableAuthz()
            .list()
    ).map(row => row.enumId)
}

// The purchase order lines still to receive, as Mantle's PurchaseRemainders openLines counts a line's remainder: the ordered
// quantity less what its receipts handled (accepted and rejected, in stock units) over the line's stock-unit factor, on a
// product item type (EngItemsProduct), of an approved or sent part bought by one of our organizations from another party
// (marble.order.OrderItemReceiving, entity/MarbleOrderViews.xml). A line in its product's own unit, or with either unit
// unset, is compared in the query; a line in another unit is compared here with Mantle's own lineFactor and receivedOf, and
// one Mantle cannot convert is kept listed, so stock still due is never hidden. Within the user's scope as Mantle's
// ensure#PurchaseReceipt reads it (FacilityScope.scope: the buying organization one of the user's, the active one when chosen)
// and its facility one of theirs or none (filterFacilityIds, the facilities of the same organizations); every organization for
// a user whose scope is all of them. The list's entity filters (the order part's parties among the user's organizations) apply
// too. quickFilter: the text in the order id or the supplier's name or id.
function receiveCondition(parameters) {
    const p = parameters || {}
    const internal = ec.resource.script("component://mr-marble/template/order/OrderQueues.js").internalOrgIds()
    const ours = internal.length ? internal : ["_NA_"]
    const types = productItemTypes()
    const base = [
        cf.makeCondition("partStatusId", "in", RECEIVE_STATUSES),
        cf.makeCondition("productId", "is-not-null", null),
        cf.makeCondition("itemTypeEnumId", "in", types.length ? types : ["_NA_"]),
        cf.makeCondition("customerPartyId", "in", ours),
        cf.makeCondition("vendorPartyId", "not-in", ours, true)
    ]
    const scope = ec.resource.script("component://mr-mantle/service/mantle/facility/FacilityScope.js").scope()
    if (scope.organizationPartyIds) {
        const orgIds = Array.from(scope.organizationPartyIds)
        base.push(cf.makeCondition("customerPartyId", "in", orgIds.length ? orgIds : ["_NA_"]))
        const facilityIds = ec.user.context.filterFacilityIds
        if (facilityIds != null) {
            const ids = Array.from(facilityIds)
            base.push(
                cf.makeCondition(
                    [
                        cf.makeCondition("facilityId", "is-null", null),
                        cf.makeCondition("facilityId", "in", ids.length ? ids : ["_NA_"])
                    ],
                    "or"
                )
            )
        }
    }
    const quick = listFind.quickCondition(p.quickFilter, ["orderId"], ["vendorPartyId"])
    if (quick) base.push(quick)
    // in the product's unit (or no unit): the ordered quantity beyond what was handled
    const sameUnit = cf.makeCondition(
        [
            cf.makeCondition("quantityUomId", "is-null", null),
            cf.makeCondition("productAmountUomId", "is-null", null),
            cf.makeConditionToField("quantityUomId", "equals", "productAmountUomId")
        ],
        "or"
    )
    const open = cf.makeCondition(
        [
            sameUnit,
            cf.makeCondition(
                [
                    cf.makeCondition(
                        [cf.makeCondition("handledQuantity", "is-null", null), cf.makeCondition("quantity", "greater", 0)],
                        "and"
                    ),
                    cf.makeConditionToField("quantity", "greater", "handledQuantity")
                ],
                "or"
            )
        ],
        "and"
    )
    const either = [open]
    // in another unit: the order parts with such a line still open by Mantle's factor
    const converted = ec.entity
        .find("marble.order.OrderItemReceiving")
        .condition(cf.makeCondition(base, "and"))
        .condition("quantityUomId", "is-not-null", null)
        .condition("productAmountUomId", "is-not-null", null)
        .condition(cf.makeConditionToField("quantityUomId", "not-equals", "productAmountUomId"))
        .selectField("orderId,orderPartSeqId,orderItemSeqId")
        .limit(CONVERTED_CAP)
        .list()
    if (converted.length) {
        const remainders = ec.resource.script("component://mr-mantle/service/mantle/order/PurchaseRemainders.js")
        const parts = new Map()
        for (const row of Array.from(converted)) {
            const key = row.orderId + ":" + row.orderPartSeqId
            if (parts.has(key)) continue
            const item = ec.entity
                .find("mantle.order.OrderItem")
                .condition({orderId: row.orderId, orderItemSeqId: row.orderItemSeqId})
                .disableAuthz()
                .one()
            const product = item
                ? ec.entity.find("mantle.product.Product").condition("productId", item.productId).disableAuthz().one()
                : null
            let stillOpen = true
            try {
                const factor = remainders.lineFactor(item, product)
                const handled = remainders.receivedOf(row.orderId, row.orderItemSeqId).total.divide(factor, 6, "HALF_UP")
                stillOpen = toDecimal(item.quantity ?? 0).compare(handled) > 0
            } catch (err) {
                // no conversion Mantle knows (UNIT_CONVERSION): kept listed
                stillOpen = true
            }
            if (stillOpen) parts.set(key, row)
        }
        for (const row of parts.values())
            either.push(
                cf.makeCondition(
                    [
                        cf.makeCondition("orderId", "equals", row.orderId),
                        cf.makeCondition("orderPartSeqId", "equals", row.orderPartSeqId)
                    ],
                    "and"
                )
            )
    }
    return cf.makeCondition(base.concat([cf.makeCondition(either, "or")]), "and")
}
// The order parts to receive, as the list finds them (its saved find's fields and receiveCondition)
const receiveFind = () =>
    listFind.queueFind("marble.order.OrderItemReceiving", "MARBLE_SHP_RECEIVE", {
        keyFields: "orderId,orderPartSeqId",
        more: (p, find) => find.condition(receiveCondition(p))
    })

const shipment = {
    entity: "mantle.shipment.ShipmentFindView",
    cacheName: "FindShipment",
    skipFields: "",
    select: "shipmentId",
    base: shipmentBase,
    condition: shipmentCondition,
    queues: [
        {id: "MARBLE_SHP_PICK", label: "To pick"},
        {id: "MARBLE_SHP_PACK", label: "To pack"},
        {id: "MARBLE_SHP_SHIP", label: "To ship"},
        {id: "MARBLE_SHP_OVERDUE", label: "Overdue"},
        {id: "MARBLE_SHP_INCOMING", label: "Incoming due"},
        {id: "MARBLE_SHP_RECEIVE", label: "POs to receive", url: "purchasesToReceive", countOf: () => receiveFind().count()}
    ]
}

;({
    shipment,
    shipmentTypes,
    direction,
    shipmentLinks: activeId => queueLinks(shipment, activeId),
    shipmentCondition,
    shipmentFind: id => queueFind(shipment, id),
    receiveCondition,
    receiveFind
})
