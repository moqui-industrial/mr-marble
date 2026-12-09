// The order screens' own logic (MR-Upgrade §5.4, §6.1, §6.2, §6.3, D10; plan/impl-orders.md): Order Detail's header band and the
// kind of an order (SO, PO, a quote), the hold types a user may place, the purpose-bound creates of Find Order's and quick
// create's dialogs (create#SalesOrder, create#Quote, create#PurchaseOrder), the entry row's line, the source of a line's
// price and an operation key for a form. The rules are Mantle's: each write here is a Mantle service that checks its own
// permission and the order's organization. CC0 plus patent grant.

const SALES_PURPOSE = "OrpSalesOrder"
const QUOTE_PURPOSE = "OrpSalesQuote"

const blank = value => value == null || String(value).trim() === ""
const text = value => (blank(value) ? null : String(value).trim())
const isInternal = partyId =>
    !!partyId && !!ec.entity.find("mantle.party.PartyRole").condition({partyId, roleTypeId: "OrgInternal"}).useCache(true).one()

// An operation key for one render of a form (a double submit answers the first result): the user and the time, at most 36,
// so a form may add a suffix of its own
function formKey(prefix = "MO") {
    const user = String(ec.user.userId || "anon").slice(0, 12)
    return (prefix + "-" + user + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36)).slice(0, 36)
}

// The kind of an order from its purpose and its first part: SO (a sale of an internal organization), PO (a purchase of one),
// Quote, or Order (between two internal organizations, or neither)
function kindOf(orderHeader, part) {
    const purpose = orderHeader?.orderPurposeEnumId || null
    const vendorInternal = isInternal(part?.vendorPartyId)
    const customerInternal = isInternal(part?.customerPartyId)
    const sales = vendorInternal && !customerInternal
    const purchase = customerInternal && !vendorInternal && !!part?.vendorPartyId
    const quote = purpose === QUOTE_PURPOSE
    return {
        kind: quote ? "Quote" : sales ? "SO" : purchase ? "PO" : "Order",
        purpose,
        sales,
        purchase,
        quote,
        // a direct sales order made through create#SalesOrder (D10): Sales' verbs act on it
        salesPurpose: purpose === SALES_PURPOSE,
        // one made before D10, or by another app: the generic verbs
        noPurpose: !purpose
    }
}

// The header band (§5.4): kind and id, status, the parties, the total and the revision, in one line
function band(orderHeader, firstPartInfo, statusText) {
    const kind = kindOf(orderHeader, firstPartInfo?.orderPart)
    const name = detail => (detail ? ec.resource.expand("PartyNameTemplate", "", detail) : "")
    const parties = [name(firstPartInfo?.vendorDetail), name(firstPartInfo?.customerDetail)].filter(Boolean).join(" → ")
    const total = ec.l10n.formatCurrency(orderHeader?.grandTotal ?? 0, orderHeader?.currencyUomId)
    const parts = [
        kind.kind + " " + orderHeader.orderId,
        statusText || orderHeader.statusId,
        parties,
        total + " " + (orderHeader?.currencyUomId || ""),
        "rev " + (orderHeader?.orderRevision ?? 1)
    ]
    return Object.assign(kind, {text: parts.filter(Boolean).join(" · ")})
}

// The hold types a user may place on the order (hold#Order checks them again): Manual for an order approver, Change for an
// order change operator, Purchase on a purchase order for its buyer or approver. Credit and Payment holds are their owners'.
function holdTypes(kind) {
    const has = permission => ec.user.hasPermission(permission)
    const out = []
    if (has("ORDER_APPROVE")) out.push({key: "OhtManual", text: ec.l10n.localize("Manual")})
    if (
        has("ORDER_CHANGE_HOLD_RELEASE") ||
        has("SALES_ORDER_CHANGE") ||
        has("ORDER_CHANGE_APPLY") ||
        (kind?.purchase && has("PURCHASE_ORDER_EDIT"))
    )
        out.push({key: "OhtChange", text: ec.l10n.localize("Change")})
    if (kind?.purchase && (has("PURCHASE_HOLD_RELEASE") || has("PURCHASE_ORDER_EDIT")))
        out.push({key: "OhtPurchase", text: ec.l10n.localize("Purchase")})
    return out
}

// The open hold reasons of an order, each with its type, part, comment, who placed it and when, and whether the user releases
// it here (a Credit hold through release#CreditHold with CREDIT_HOLD_RELEASE; the others with the permission their type names)
function openHolds(orderId) {
    const reasons = ec.entity
        .find("mantle.order.OrderHoldReason")
        .condition("orderId", orderId)
        .condition("releasedDate", null)
        .orderBy("placedDate")
        .disableAuthz()
        .list()
    return Array.from(reasons).map(reason => {
        const type = ec.entity.find("moqui.basic.Enumeration").condition("enumId", reason.holdTypeEnumId).useCache(true).one()
        const placedBy = reason.placedByUserId
            ? ec.entity.find("moqui.security.UserAccount").condition("userId", reason.placedByUserId).disableAuthz().one()
            : null
        return {
            orderHoldReasonId: reason.orderHoldReasonId,
            orderPartSeqId: reason.orderPartSeqId || null,
            holdTypeEnumId: reason.holdTypeEnumId,
            typeText: type?.description || reason.holdTypeEnumId,
            credit: reason.holdTypeEnumId === "OhtCredit",
            comment: reason.holdComment || "",
            placedText:
                (placedBy?.username || reason.placedByUserId || "") +
                (reason.placedDate ? " " + ec.l10n.format(reason.placedDate, "yyyy-MM-dd HH:mm") : ""),
            canRelease: !!type?.enumCode && ec.user.hasPermission(type.enumCode)
        }
    })
}

// Where a line's price came from, in a word: the entered price with its reason, the resolver's source, or the list price
function priceFrom(item) {
    if (!item) return ""
    if (item.isPromo === "Y") return ec.l10n.localize("promotion")
    const source = item.priceSource
    if (source === "manual" || source === "free" || (!source && item.isModifiedPrice === "Y"))
        return (
            ec.l10n.localize(source === "free" ? "free" : "entered") +
            (item.priceOverrideReason ? ": " + item.priceOverrideReason : "")
        )
    if (source === "price-list" || item.priceListId) return ec.l10n.localize("price list")
    if (item.priceRuleId) return ec.l10n.localize("price rule")
    if (source === "list-price-fallback") return ec.l10n.localize("list")
    if (source === "product-price" || item.productPriceId) return ec.l10n.localize("price")
    // a service's own price (store-price, supplier-quote, award, external) by its name
    return source ? ec.l10n.localize(String(source).replace(/-/g, " ")) : ""
}

// ===== the purpose-bound creates (D10) =====
// Each runs the Mantle create service, then the fields it does not take through the services that own them; answers the
// new order's id, or null after an error (the messages say why).
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const failed = () => ec.message.hasError()

// A sales order (create#SalesOrder, purpose OrpSalesOrder), its facility when one is chosen (update#SalesOrderFacility) and its
// priority and delivery date (update#OrderPart)
function salesOrder(p) {
    const created = service("mantle.order.SalesOrderServices.create#SalesOrder", {
        organizationPartyId: text(p.vendorPartyId),
        customerPartyId: text(p.customerPartyId),
        productStoreId: text(p.productStoreId),
        otherPartyOrderId: text(p.otherPartyOrderId),
        orderName: text(p.orderName),
        shipBeforeDate: p.shipBeforeDate || null
    })
    if (failed() || !created.orderId) return null
    const part = ec.entity
        .find("mantle.order.OrderPart")
        .condition({orderId: created.orderId, orderPartSeqId: created.orderPartSeqId})
        .disableAuthz()
        .one()
    if (text(p.facilityId) && part?.facilityId !== text(p.facilityId)) {
        service("mantle.order.SalesOrderServices.update#SalesOrderFacility", {
            orderId: created.orderId,
            orderRevision: created.orderRevision,
            facilityId: text(p.facilityId)
        })
        if (failed()) return null
    }
    partFields(created.orderId, created.orderPartSeqId, {priority: p.priority, estimatedDeliveryDate: p.estimatedDeliveryDate})
    return failed() ? null : created.orderId
}
// A quote (create#Quote, purpose OrpSalesQuote) for a customer, valid through the date given (else the seller's validity)
function quote(p) {
    const created = service("mantle.order.SalesQuoteServices.create#Quote", {
        organizationPartyId: text(p.vendorPartyId),
        customerPartyId: text(p.customerPartyId),
        productStoreId: text(p.productStoreId),
        otherPartyOrderId: text(p.otherPartyOrderId),
        orderName: text(p.orderName),
        validThruDate: p.validThruDate || null
    })
    return failed() || !created.orderId ? null : created.orderId
}
// A purchase order (create#PurchaseOrder: the supplier check, its currency and the receiving facility), its delivery date
// (update#PurchaseOrder) and ship-before date (update#OrderPart); a supplier the buying policy warns of is a warning
function purchaseOrder(p) {
    const created = service("mantle.order.PurchaseServices.create#PurchaseOrder", {
        organizationPartyId: text(p.customerPartyId),
        vendorPartyId: text(p.vendorPartyId),
        facilityId: text(p.facilityId),
        orderName: text(p.orderName)
    })
    if (failed() || !created.orderId) return null
    if (created.supplierResult === "Warn" && created.supplierMessage) ec.message.addMessage(created.supplierMessage, "warning")
    if (p.estimatedDeliveryDate) {
        service("mantle.order.PurchaseServices.update#PurchaseOrder", {
            orderId: created.orderId,
            estimatedDeliveryDate: p.estimatedDeliveryDate
        })
        if (failed()) return null
    }
    partFields(created.orderId, created.orderPartSeqId, {shipBeforeDate: p.shipBeforeDate})
    return failed() ? null : created.orderId
}
// The part's fields a create service does not take (priority, dates), through update#OrderPart
function partFields(orderId, orderPartSeqId, p) {
    const fields = {}
    if (!blank(p.priority) && String(p.priority) !== "5") fields.priority = Number(p.priority)
    if (p.shipBeforeDate) fields.shipBeforeDate = p.shipBeforeDate
    if (p.estimatedDeliveryDate) fields.estimatedDeliveryDate = p.estimatedDeliveryDate
    if (Object.keys(fields).length)
        service("mantle.order.OrderServices.update#OrderPart", Object.assign({orderId, orderPartSeqId}, fields))
}

// ===== the entry row (§5.4): a line added and its entered price with its reason =====
// A draft purchase order's line through store#PurchaseOrderItem (the supplier's price unless one is entered, the cost centre),
// any other order's through add#OrderProductQuantity; an entered price then through update#OrderItem with its reason
// (requirePriceReason). Answers the new line's id, or null after an error.
function addLine(p, kind, orderPart) {
    const orderId = text(p.orderId)
    if (kind?.purchase && orderPart?.statusId === "OrderOpen") {
        const stored = service("mantle.order.PurchaseServices.store#PurchaseOrderItem", {
            orderId,
            productId: text(p.productId),
            quantity: p.quantity,
            unitAmount: blank(p.unitAmount) ? null : p.unitAmount,
            costCenterId: text(p.costCenterId)
        })
        return failed() ? null : stored.orderItemSeqId
    }
    const added = service("mantle.order.OrderServices.add#OrderProductQuantity", {
        orderId,
        orderPartSeqId: text(p.orderPartSeqId),
        productId: text(p.productId),
        quantity: p.quantity,
        updateExisting: false,
        requireInventory: false
    })
    if (failed() || !added.orderItemSeqId) return null
    if (!blank(p.unitAmount)) {
        service("mantle.order.OrderServices.update#OrderItem", {
            orderId,
            orderItemSeqId: added.orderItemSeqId,
            unitAmount: p.unitAmount,
            priceOverrideReason: text(p.priceOverrideReason),
            requirePriceReason: true,
            requireInventory: false
        })
        if (failed()) return null
    }
    return added.orderItemSeqId
}

// ===== Order Detail's verbs by the order's purpose (D10) =====
// The order, its first part and its kind, read as the user (the screen's entity filters apply: another organization's is missing)
function orderOf(orderId) {
    const order = blank(orderId) ? null : ec.entity.find("mantle.order.OrderHeader").condition("orderId", String(orderId)).one()
    if (!order) {
        ec.message.addError("Order " + (orderId || "") + " not found")
        return null
    }
    // the organization filters are on the order's parts (MARBLE_USER_ORG): an order with no part the user may read is missing
    const part = ec.entity.find("mantle.order.OrderPart").condition("orderId", order.orderId).orderBy("orderPartSeqId").list()[0]
    if (!part) {
        ec.message.addError("Order " + orderId + " not found")
        return null
    }
    return {order, part, kind: kindOf(order, part)}
}
// Order Detail's status verbs, through the same Mantle item as Find Order's selection (OrderServices.apply#OrderBatchItem):
// the order's organization, the operation's permission and status, and the purpose's verb (place#SalesOrder,
// place#PurchaseOrder, approve#SalesOrder) are checked there, so the record and the list agree. A hold's type is one of
// holdTypes()' (a Credit or Payment hold is its owner service's). Answers the item's result, or null after an error; an
// approval the credit check turned into a hold, and a supplier's warning, are warnings.
function act(operation, p) {
    const orderId = text(p.orderId)
    if (operation === "hold") {
        const found = orderOf(orderId)
        if (!found) return null
        if (!holdTypes(found.kind).some(option => option.key === text(p.holdTypeEnumId))) {
            ec.message.addError("Choose a hold type you may place")
            return null
        }
    }
    const out = service("mantle.order.OrderServices.apply#OrderBatchItem", {
        operation,
        orderId,
        orderPartSeqId: text(p.orderPartSeqId),
        orderRevision: text(p.orderRevision),
        holdTypeEnumId: text(p.holdTypeEnumId),
        holdComment: text(p.holdComment),
        releaseComment: text(p.releaseComment),
        operationKey: text(p.operationKey)
    })
    if (failed()) return null
    if (operation === "approve" && out.outcome === "held")
        ec.message.addMessage(
            "Order " + orderId + " is held for credit, not approved" + (out.message ? ": " + out.message : ""),
            "warning"
        )
    else if (out.message) ec.message.addMessage(out.message, "warning")
    return out
}
const place = p => act("place", p)
const approve = p => act(p.uncomplete === "true" || p.uncomplete === true ? "uncomplete" : "approve", p)
// Release one hold reason with its comment: a Credit hold through release#CreditHold (CREDIT_HOLD_RELEASE), another through
// release#OrderHold (the permission its type names)
function release(p) {
    const comment = text(p.releaseComment)
    if (!comment) {
        ec.message.addError("Give the reason for the release")
        return null
    }
    // the order as the user may read it (the screen's entity filters: another organization's is missing), then its reason
    if (!orderOf(p.orderId)) return null
    const reason = blank(p.orderHoldReasonId)
        ? null
        : ec.entity
              .find("mantle.order.OrderHoldReason")
              .condition("orderHoldReasonId", String(p.orderHoldReasonId))
              .disableAuthz()
              .one()
    if (!reason || reason.orderId !== text(p.orderId)) {
        ec.message.addError("The hold is not available")
        return null
    }
    if (reason.holdTypeEnumId === "OhtCredit")
        return service("mantle.account.CreditServices.release#CreditHold", {
            orderId: reason.orderId,
            orderPartSeqId: reason.orderPartSeqId || null,
            reason: comment,
            expireDate: p.expireDate || null
        })
    return service("mantle.order.OrderServices.release#OrderHold", {
        orderHoldReasonId: reason.orderHoldReasonId,
        releaseComment: comment
    })
}
// Clone: a direct sales order as a new draft of the user's (clone#SalesOrder), a purchase order as a new draft for the same
// supplier (clone#PurchaseOrder), any other through clone#Order; answers the new order's id
function clone(p) {
    const found = orderOf(p.orderId)
    if (!found) return null
    const {order, kind} = found
    const out = kind.salesPurpose
        ? service("mantle.order.SalesOrderServices.clone#SalesOrder", {orderId: order.orderId})
        : kind.purchase && kind.noPurpose
          ? service("mantle.order.PurchaseServices.clone#PurchaseOrder", {orderId: order.orderId})
          : service("mantle.order.OrderServices.clone#Order", {baseOrderId: order.orderId})
    return failed() ? null : out.orderId
}

;({
    SALES_PURPOSE,
    QUOTE_PURPOSE,
    formKey,
    kindOf,
    band,
    holdTypes,
    openHolds,
    priceFrom,
    salesOrder,
    quote,
    purchaseOrder,
    addLine,
    act,
    place,
    approve,
    release,
    clone
})
