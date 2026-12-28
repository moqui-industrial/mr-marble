// The order screens' own logic (MR-Upgrade §5.4, §6.1, §6.2, §6.3, D10; plan/impl-orders.md): Order Detail's header band and the
// kind of an order (SO, PO, a quote), the hold types a user may place, the purpose-bound creates of Find Order's and quick
// create's dialogs (create#SalesOrder, create#Quote, create#PurchaseOrder), the entry row's line, the source of a line's
// price and an operation key for a form; round 2's tier B (plan/impl-r2-tierb.md): a quote's lines and verbs, why an order or a
// quote waits for an approval, and an order's shipments. The rules are Mantle's: each write here is a Mantle service that checks its own
// permission and the order's organization. CC0 plus patent grant.

// hemp: mr-marble:outline/FindOrders mr-marble:outline/OrderLines mr-marble:outline/OrderRecord mr-marble:outline/OrderTerms mr-marble:outline/QuoteRecord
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
    // a quote until it is placed: an accepted quote is a sales order (Mantle's find#Quotes never lists one once placed)
    const quote = purpose === QUOTE_PURPOSE && !orderHeader?.placedDate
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

// What the user may do with an order by its direction, so Order Detail offers only the actions Mantle takes from them: the edit
// of a sales part is SALES_ORDER_EDIT, of a purchase part PURCHASE_ORDER_EDIT, of a part between two internal organizations, or
// neither, either (OrderBatch.js requireEdit); the approval is Mantle's own answer for the part (PurchaseOrders.js mayApprovePart:
// its side and its organization's approval setting, SALES_ORDER_APPROVE in a sales scope that covers the seller, ORDER_APPROVE on
// a purchase part while its buyer's gate is off, as approve#Order takes them). {edit, approve, act: edit or approve, invoice:
// whether Invoice is offered, accounting's edit permission of the side and for a sale what Mantle invoices of it (Payables.js
// saleInvoiceRefusal: create#EntireOrderPartInvoice)}.
// an administrator holds each permission (has)
const access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const payables = () => ec.resource.script("component://mr-mantle/service/mantle/account/Payables.js")
const purchaseOrders = () => ec.resource.script("component://mr-mantle/service/mantle/order/PurchaseOrders.js")
const EDIT_PERMISSIONS = {
    sales: ["SALES_ORDER_EDIT"],
    purchase: ["PURCHASE_ORDER_EDIT"],
    other: ["SALES_ORDER_EDIT", "PURCHASE_ORDER_EDIT"]
}
const holdsAny = list => list.some(permission => ec.user.hasPermission(permission))
function partAccess(part) {
    const vendorInternal = isInternal(part?.vendorPartyId)
    const customerInternal = isInternal(part?.customerPartyId)
    const side = vendorInternal && !customerInternal ? "sales" : customerInternal && !vendorInternal ? "purchase" : "other"
    const edit = holdsAny(EDIT_PERMISSIONS[side])
    const approve = !!part && !!purchaseOrders().mayApprovePart(part)
    const invoice =
        side === "purchase"
            ? access().has("PAYABLE_EDIT")
            : access().has("RECEIVABLE_EDIT") && !(part && payables().saleInvoiceRefusal(part))
    return {side, edit, approve, act: edit || approve, invoice}
}
// The order's: what the user may do on every part, and each part's own by its seq id. An order with no part yet is edited (Add
// Part) by the edit permission of its purpose's side: a sales purpose's SALES_ORDER_EDIT, any other's either side's.
function orderAccess(parts, orderHeader) {
    const list = Array.from(parts || [])
        .map(part => part?.orderPart ?? part)
        .filter(Boolean)
    const byPart = {}
    for (const part of list) byPart[part.orderPartSeqId] = partAccess(part)
    if (!list.length) {
        const sales = String(orderHeader?.orderPurposeEnumId || "").startsWith("OrpSales")
        const edit = holdsAny(EDIT_PERMISSIONS[sales ? "sales" : "other"])
        return {edit, approve: false, act: edit, byPart}
    }
    const all = key => list.every(part => byPart[part.orderPartSeqId][key])
    return {edit: all("edit"), approve: all("approve"), act: all("act"), byPart}
}

// What stays as it is on an approved order (Mantle's ApprovedOrders.js), so that the screens offer only what Mantle takes: by
// part seq id, why its terms, ship-to, facility and lines do not change (terms), why its lines are not closed (close) and why it
// is not closed as one part of several (closePart), each null when it may be; text is the first of the terms' reasons, for the
// page. A sales order's changes are then proposed, but for its facility, which text says Warehouse moves. roles are the roles of
// a part that change all the same (mayAssign); place is why the order does not go back to Placed (a sales order's approval is not
// taken back).
function approvedOrder(orderId, parts) {
    const rules = ec.resource.script("component://mr-mantle/service/mantle/order/ApprovedOrders.js")
    const list = Array.from(parts || [])
    // the order's facts, read once for all of its parts
    const facts = list.length
        ? ec.resource.script("component://mr-mantle/service/mantle/order/OrderFacts.js").factsOf(orderId)
        : null
    const byPart = {}
    let text = null
    for (const {orderPartSeqId} of list) {
        const terms = rules.refusalOf(orderId, orderPartSeqId, "part", facts)?.message || null
        byPart[orderPartSeqId] = {
            terms,
            close: rules.cancelRefusal(orderId, orderPartSeqId, facts)?.message || null,
            closePart: rules.partCancelRefusal(orderId, orderPartSeqId, [], facts)?.message || null
        }
        if (!terms || text) continue
        const facility = rules.refusalOf(orderId, orderPartSeqId, "facility", facts)?.message
        text = terms + (facility === terms ? "" : ". " + ec.l10n.localize("Warehouse moves where it ships from"))
    }
    const place = facts ? rules.statusRefusal(orderId, null, "OrderPlaced", null, facts)?.message || null : null
    return {byPart, text, place, roles: rules.ASSIGNMENT_ROLES}
}
// Whether the user sets who looks after a part, its representative and team: on a sale who sees them there (OrderNotes.js
// requireRoleChange)
const mayAssign = part =>
    holdsAny(["SALES_TEAM_VIEW"]) ||
    ec.resource.script("component://mr-mantle/service/mantle/order/PurchaseOrders.js").isPurchasePart(part)
// Whether Order Detail offers Propose change to one who may act on the order: on a sales order placed, in processing, approved or
// held, the base of a recurring one too, once an edit of it (editable), or of a line of it (lineLocked), is closed.
const changeableStatuses = ["OrderPlaced", "OrderProcessing", "OrderApproved", "OrderHold"]
const offersChange = ({act, sales, statusId, editable, lineLocked}) =>
    !!act &&
    !!sales &&
    changeableStatuses.includes(statusId) &&
    (!editable || !!lineLocked) &&
    (ec.user.hasPermission("ORDER_CHANGE_REQUEST") || ec.user.hasPermission("SALES_ORDER_CHANGE"))

// Whether the user may receive a purchase order part from Order Detail (Receive, the user's call of Dec 11, 2026,
// plan/impl-d11-paths.md): Mantle's ensure#PurchaseReceipt takes STOCK_RECEIVE or PURCHASE_ORDER_EDIT, and Receive opens
// Stock's Receive Purchase, so the user must also open the Shipment screens by their own grants (AreaAccess.area, as the home
// asks of an area: Order Detail runs under the Order screens' inheritable grant, which a plain isPermitted would inherit), or
// hold the whole app (full access, its deprecated twin, ADMIN). A buyer without the Shipment screens is not offered a button
// that leads to a refused screen.
function mayReceivePurchase() {
    if (!holdsAny(["STOCK_RECEIVE", "PURCHASE_ORDER_EDIT"])) return false
    return ec.resource.script("component://mr-marble/template/basic/AreaAccess.js").area("Shipment") === true
}

// Whether the user places a Manual hold: on an order, as hold#Order decides it (PurchaseOrders.js manualHoldAllowed:
// ORDER_APPROVE, or the approver of each part's side); with none (a list's selection, kind.any), any approver, Mantle checking
// each order
function manualHolder(kind, orderId) {
    if (ec.user.hasPermission("ORDER_APPROVE")) return true
    if (orderId) return !!purchaseOrders().manualHoldAllowed(String(orderId), null)
    if (kind?.any) return holdsAny(["SALES_ORDER_APPROVE", "PURCHASE_ORDER_APPROVE"])
    if (kind?.purchase) return ec.user.hasPermission("PURCHASE_ORDER_APPROVE")
    if (kind?.sales) return ec.user.hasPermission("SALES_ORDER_APPROVE")
    return holdsAny(["SALES_ORDER_APPROVE", "PURCHASE_ORDER_APPROVE"])
}
// The hold types a user may place on the order (hold#Order checks them again): Manual for the order's approver (manualHolder),
// Change for an order change operator, Purchase on a purchase order for its buyer or approver. Credit and Payment holds are their
// owners'.
function holdTypes(kind, orderId) {
    const has = permission => ec.user.hasPermission(permission)
    const out = []
    if (manualHolder(kind, orderId)) out.push({key: "OhtManual", text: ec.l10n.localize("Manual")})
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
// it here (a Credit hold through release#CreditHold with CREDIT_HOLD_RELEASE; the others as release#OrderHold takes them,
// PurchaseOrders.js releaseAllowed)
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
            canRelease: purchaseOrders().releaseAllowed(reason)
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
    if (source === "price-list" || item.productPriceListId) return ec.l10n.localize("price list")
    if (item.productPriceRuleId) return ec.l10n.localize("price rule")
    if (source === "list-price-fallback") return ec.l10n.localize("list##Price")
    if (source === "product-price" || item.productPriceId) return ec.l10n.localize("price")
    // a service's own price (store-price, supplier-quote, award, external, replacement) by its name
    return source ? ec.l10n.localize(String(source).replace(/-/g, " ")) : ""
}

// ===== the purpose-bound creates (D10) =====
// Each runs the Mantle create service, then the fields it does not take through the services that own them; answers the
// new order's id, or null after an error (the messages say why).
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const failed = () => ec.message.hasError()
// The selling organization of a sales order or quote: the one chosen, else the store's (a Vendor Org left empty with a store
// chosen is the store's, not the user's default organization, which may not be the customer's)
function sellerOf(p) {
    const chosen = text(p.vendorPartyId)
    if (chosen || !text(p.productStoreId)) return chosen
    const store = ec.entity.find("mantle.product.store.ProductStore").condition("productStoreId", text(p.productStoreId)).one()
    return store?.organizationPartyId || null
}

// The operation key of a create: the form's key (createFormKey, one for each render) with the values posted, so the same form
// sent again answers the first order, while one changed after going Back makes another; null with no form key (a script, an
// old page), which always makes one
function createKey(p, kind, fields) {
    const renderKey = text(p.createFormKey)
    if (!renderKey) return null
    return ec.resource
        .script("component://mr-marble/template/account/AccountQueues.js")
        .rowOperationKey("oc:", renderKey, JSON.stringify(fields.map(field => text(p[field]))), kind)
}

// A sales order (create#SalesOrder, purpose OrpSalesOrder), its facility when one is chosen (update#SalesOrderFacility) and its
// priority and delivery date (update#OrderPart)
function salesOrder(p) {
    const created = service("mantle.order.SalesOrderServices.create#SalesOrder", {
        organizationPartyId: sellerOf(p),
        customerPartyId: text(p.customerPartyId),
        productStoreId: text(p.productStoreId),
        otherPartyOrderId: text(p.otherPartyOrderId),
        orderName: text(p.orderName),
        shipBeforeDate: p.shipBeforeDate || null,
        operationKey: createKey(p, "salesOrder", [
            "productStoreId",
            "vendorPartyId",
            "facilityId",
            "customerPartyId",
            "otherPartyOrderId",
            "orderName",
            "priority",
            "shipBeforeDate",
            "estimatedDeliveryDate"
        ])
    })
    if (failed() || !created.orderId) return null
    // the same form sent again: the first order as it is now, its facility and part fields written by the first
    if (created.alreadyApplied) return created.orderId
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
        organizationPartyId: sellerOf(p),
        customerPartyId: text(p.customerPartyId),
        productStoreId: text(p.productStoreId),
        otherPartyOrderId: text(p.otherPartyOrderId),
        orderName: text(p.orderName),
        validThruDate: p.validThruDate || null,
        operationKey: createKey(p, "quote", [
            "productStoreId",
            "vendorPartyId",
            "customerPartyId",
            "otherPartyOrderId",
            "orderName",
            "validThruDate"
        ])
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
        orderName: text(p.orderName),
        operationKey: createKey(p, "purchaseOrder", [
            "vendorPartyId",
            "customerPartyId",
            "facilityId",
            "orderName",
            "shipBeforeDate",
            "estimatedDeliveryDate"
        ])
    })
    if (failed() || !created.orderId) return null
    // the same form sent again: the first order as it is now, its dates written and its supplier warned of by the first
    if (created.alreadyApplied) return created.orderId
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
// A draft purchase order's line through store#PurchaseOrderItem (the supplier's price unless one is entered, with its reason; the
// cost centre), any other order's through add#OrderProductQuantity; an entered price then through update#OrderItem with its reason
// (requirePriceReason). Answers the new line's id, or null after an error.
function addLine(p, kind, orderPart) {
    const orderId = text(p.orderId)
    // a quote's line through store#QuoteLine at the revision the page read (the seller's price unless one is entered, with
    // its reason)
    if (kind?.quote) {
        const stored = service("mantle.order.SalesQuoteServices.store#QuoteLine", {
            orderId,
            orderRevision: text(p.orderRevision),
            productId: text(p.productId),
            quantity: blank(p.quantity) ? null : p.quantity,
            unitAmount: blank(p.unitAmount) ? null : p.unitAmount,
            overrideReason: blank(p.unitAmount) ? null : text(p.priceOverrideReason)
        })
        return failed() ? null : stored.orderItemSeqId
    }
    if (kind?.purchase && orderPart?.statusId === "OrderOpen") {
        const stored = service("mantle.order.PurchaseServices.store#PurchaseOrderItem", {
            orderId,
            productId: text(p.productId),
            quantity: p.quantity,
            unitAmount: blank(p.unitAmount) ? null : p.unitAmount,
            priceOverrideReason: text(p.priceOverrideReason),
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
    const found = orderOf(orderId)
    if (!found || refuseQuote(found)) return null
    if (operation === "hold") {
        if (!holdTypes(found.kind, found.order.orderId).some(option => option.key === text(p.holdTypeEnumId))) {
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
    else if (operation === "send") ec.message.addMessage("Order " + orderId + " sent " + out.message, "success")
    else if (out.message) ec.message.addMessage(out.message, "warning")
    return out
}
// Whom Send emails a purchase order to: the supplier's order addresses, else its primary ones, as send#PurchaseOrder does
function sendRecipients(supplierPartyId) {
    return ec.resource
        .script("component://mr-mantle/service/mantle/order/PurchaseOrderDocuments.js")
        .recipientsOf(supplierPartyId)
}
const place = p => act("place", p)
const approve = p => act(p.uncomplete === "true" || p.uncomplete === true ? "uncomplete" : "approve", p)
// Order Detail's status bar: the status it moves to names the verb (Un-approve, also to Placed, is a button of its own)
const STATUS_VERBS = {OrderPlaced: "place", OrderApproved: "approve", OrderSent: "send"}
function changeStatus(p) {
    const operation = STATUS_VERBS[text(p.statusId)]
    if (!operation) {
        ec.message.addError("Order Detail does not move an order to " + (text(p.statusId) || "no status"))
        return null
    }
    return act(operation, p)
}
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
// Clone: a direct sales order as a new draft of the user's (clone#SalesOrder), a quote as a new draft quote (clone#Quote), a
// purchase order as a new draft for the same supplier (clone#PurchaseOrder), any other through clone#Order; answers the new
// order's id
function clone(p) {
    const found = orderOf(p.orderId)
    if (!found) return null
    const {order, kind} = found
    const out = kind.salesPurpose
        ? service("mantle.order.SalesOrderServices.clone#SalesOrder", {orderId: order.orderId})
        : kind.quote
          ? service("mantle.order.SalesQuoteIssueServices.clone#Quote", {orderId: order.orderId})
          : kind.purchase && kind.noPurpose
            ? service("mantle.order.PurchaseServices.clone#PurchaseOrder", {orderId: order.orderId})
            : service("mantle.order.OrderServices.clone#Order", {baseOrderId: order.orderId})
    if (failed()) return null
    // clone#Order says it itself when it is called from here
    if (kind.salesPurpose || kind.quote || (kind.purchase && kind.noPurpose))
        ec.message.addMessage("Created Order " + out.orderId + " as a clone of Order " + order.orderId, "success")
    return out.orderId
}

// ===== a quote is its own verbs' (round 2 tier B, plan/impl-r2-tierb.md) =====
// The one guard of Order Detail's generic transitions (place, close, the old quote statuses, the part's and header's edits, lines
// added outside the entry row): a quote not yet placed is refused with the quote's verbs named, as Mantle's own generic verbs
// refuse it (SalesQuoteGuard.js). Answers true when refused.
function refuseQuote(found) {
    if (!found?.kind?.quote) return false
    ec.message.addError(
        "Order " + found.order.orderId + " is a quote: use its own actions (Propose, Send, Accept, Withdraw, Revise, Edit)"
    )
    return true
}
// A generic order service of Order Detail's for any order but a quote, with the request's parameters
function generic(serviceName, p) {
    const found = orderOf(p.orderId)
    if (!found || refuseQuote(found)) return null
    return service(serviceName, Object.assign({}, p))
}

// ===== the lines by the order's kind (round 2 tier B, plan/impl-r2-tierb.md) =====
// A quote's lines are SalesQuoteServices' (store#QuoteLine, delete#QuoteLine: SALES_QUOTE_EDIT, the seller's scope, a draft, the
// revision), every other order's the generic services with the price reason. Each answers null after an error.

// A line changed in its row: a quote's through store#QuoteLine (an entered price only when it differs from the line's, with its
// reason), any other's through update#OrderItem (the price reason required, the revision the page read)
function updateLine(p) {
    const found = orderOf(p.orderId)
    if (!found) return null
    if (!found.kind.quote)
        return service(
            "mantle.order.OrderServices.update#OrderItem",
            Object.assign({}, p, {requirePriceReason: true, priceSource: null})
        )
    const item = ec.entity
        .find("mantle.order.OrderItem")
        .condition({orderId: found.order.orderId, orderItemSeqId: text(p.orderItemSeqId)})
        .one()
    if (!item) {
        ec.message.addError("Line " + (p.orderItemSeqId || "") + " is not on quote " + found.order.orderId)
        return null
    }
    const priceChanged = !blank(p.unitAmount) && toDecimal(p.unitAmount).compare(toDecimal(item.unitAmount ?? 0)) !== 0
    const out = service("mantle.order.SalesQuoteServices.store#QuoteLine", {
        orderId: found.order.orderId,
        orderRevision: text(p.expectedOrderRevision),
        orderItemSeqId: item.orderItemSeqId,
        productId: text(p.productId) || item.productId,
        quantity: blank(p.quantity) ? null : p.quantity,
        unitAmount: priceChanged ? p.unitAmount : null,
        overrideReason: priceChanged ? text(p.priceOverrideReason) : null,
        itemDescription: p.itemDescription ?? item.itemDescription
    })
    return failed() ? null : out
}
// Back to the calculated price: a quote's line through store#QuoteLine, any other's through update#OrderItem
function calcLine(p) {
    const found = orderOf(p.orderId)
    if (!found) return null
    return found.kind.quote
        ? service("mantle.order.SalesQuoteServices.store#QuoteLine", {
              orderId: found.order.orderId,
              orderRevision: text(p.expectedOrderRevision),
              orderItemSeqId: text(p.orderItemSeqId),
              useCalculatedPrice: "Y"
          })
        : service("mantle.order.OrderServices.update#OrderItem", {
              orderId: found.order.orderId,
              orderItemSeqId: text(p.orderItemSeqId),
              useCalculatedPrice: true,
              requireInventory: false,
              expectedOrderRevision: text(p.expectedOrderRevision)
          })
}
// A line deleted: a quote's through delete#QuoteLine at the revision the page read, any other's through delete#OrderItem
function deleteLine(p) {
    const found = orderOf(p.orderId)
    if (!found) return null
    return found.kind.quote
        ? service("mantle.order.SalesQuoteServices.delete#QuoteLine", {
              orderId: found.order.orderId,
              orderRevision: text(p.expectedOrderRevision),
              orderItemSeqId: text(p.orderItemSeqId)
          })
        : service("mantle.order.OrderServices.delete#OrderItem", {
              orderId: found.order.orderId,
              orderItemSeqId: text(p.orderItemSeqId)
          })
}

// ===== a quote's verbs (MR-Upgrade §6.2 B; SalesQuoteServices, SalesQuoteIssueServices, SalesApprovalServices) =====
// Each at the revision the page read (orderRevision), each checked in Mantle (SALES_QUOTE_EDIT, SALES_QUOTE_SEND, SALES_APPROVE,
// the seller's scope, the status and the revision). Answers the service's result, or null after an error; Accept answers the
// order it placed. A reason is the confirmation of Withdraw, Revise and Decline.
const QUOTE_VERBS = {
    update: {
        service: "mantle.order.SalesQuoteServices.update#Quote",
        fields: ["orderName", "validFromDate", "validThruDate", "otherPartyOrderId"]
    },
    propose: {service: "mantle.order.SalesQuoteServices.propose#Quote", fields: []},
    requestApproval: {service: "mantle.order.SalesApprovalServices.request#QuoteApproval", fields: ["note"]},
    decide: {
        service: "mantle.order.SalesApprovalServices.decide#Quote",
        fields: ["approvalPolicyId", "decision", "reason", "operationKey"]
    },
    send: {service: "mantle.order.SalesQuoteIssueServices.send#Quote", fields: ["note", "operationKey"]},
    withdraw: {service: "mantle.order.SalesQuoteIssueServices.withdraw#Quote", fields: ["reason"]},
    revise: {service: "mantle.order.SalesQuoteIssueServices.revise#Quote", fields: ["reason"]},
    accept: {
        service: "mantle.order.SalesQuoteIssueServices.respond#Quote",
        fields: ["otherPartyOrderId", "contactPartyId", "respondedDate", "operationKey"],
        revisionless: true
    },
    decline: {
        service: "mantle.order.SalesQuoteIssueServices.respond#Quote",
        fields: ["reason", "contactPartyId", "respondedDate", "operationKey"],
        revisionless: true
    }
}
function quoteAct(action, p) {
    const verb = QUOTE_VERBS[action]
    if (!verb) {
        ec.message.addError("No action " + action + " on a quote")
        return null
    }
    const found = orderOf(p.orderId)
    if (!found) return null
    if (!found.kind.quote) {
        ec.message.addError("Order " + found.order.orderId + " is not a quote")
        return null
    }
    const parameters = {orderId: found.order.orderId}
    if (!verb.revisionless) parameters.orderRevision = text(p.orderRevision)
    for (const field of verb.fields) parameters[field] = blank(p[field]) ? null : p[field]
    if (action === "accept" || action === "decline") parameters.responseType = action
    if (action === "send") {
        parameters.sendMode = "organization"
        const recipients = p.recipientPartyIds
        parameters.recipientPartyIds = blank(recipients)
            ? []
            : typeof recipients === "string"
              ? recipients
                    .split(",")
                    .map(id => id.trim())
                    .filter(Boolean)
              : Array.from(recipients).map(String)
    }
    const out = service(verb.service, parameters)
    if (failed()) return null
    if (action === "accept")
        ec.message.addMessage("Quote " + found.order.orderId + " accepted: the order is " + (out.outcome || out.statusId || ""))
    if (action === "send" && out.failedCount)
        ec.message.addMessage(out.failedCount + " of the recipients could not be sent to", "warning")
    return out
}

// ===== the order's approval and its shipments (§6.2 B) =====
// Why an order or a quote waits: each approval rule it meets at its revision, with its approver and state, and whether the
// user may decide it (Mantle's get#Quote approval for a quote, get#SalesOrder's for a sales order placed or held); null when
// nothing waits or the user may not read it in Sales. Read only; Approve decides a sales order's rules, a quote's are decided
// here (decide#Quote).
// Whether a seller of the order has a sales order rule in effect: without one nothing waits for a rule, and the order's Sales
// read (get#SalesOrder, its lines, history and payments) is not made
function orderRulesInEffect(orderId) {
    const sellers = Array.from(
        ec.entity.find("mantle.order.OrderPart").condition("orderId", orderId).selectField("vendorPartyId").disableAuthz().list()
    )
        .map(part => part.vendorPartyId)
        .filter(Boolean)
    if (!sellers.length) return false
    return (
        ec.entity
            .find("mantle.approval.ApprovalPolicy")
            .condition("organizationPartyId", "in", Array.from(new Set(sellers)))
            .condition("approvalKindEnumId", "SapOrder")
            .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
            .disableAuthz()
            .count() > 0
    )
}
function approvalOf(orderId, kind, statusId) {
    let approval = null
    let quote = null
    ec.message.pushErrors()
    try {
        if (kind?.quote) {
            const found = ec.service.sync().name("mantle.order.SalesQuoteServices.get#Quote").parameters({orderId}).call()
            approval = found?.approval || null
            quote = found?.quoteFound ? found.quote : null
        } else if (
            kind?.sales &&
            ["OrderPlaced", "OrderProcessing", "OrderHold"].includes(statusId) &&
            orderRulesInEffect(orderId)
        ) {
            approval = ec.service
                .sync()
                .name("mantle.order.SalesOrderServices.get#SalesOrder")
                .parameters({orderId})
                .call()?.approval
        }
    } catch (error) {
        approval = null
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
    if (!approval) return quote ? {quote, rows: [], open: 0} : null
    const rows = Array.from(approval.requirements || []).map(row => ({
        approvalPolicyId: row.approvalPolicyId || (kind?.quote ? "default" : null),
        ruleText: row.ruleText || "",
        inputsText: row.inputsText || "",
        approverText: row.approverText || "",
        state: row.state,
        stateText: row.stateText || row.state,
        decidedText: [row.decidedByName, row.decidedText, row.reason].filter(Boolean).join(" · "),
        canDecide: !!row.canDecide,
        decideRefusal: row.decideRefusal || ""
    }))
    return {
        quote,
        gateOn: !!approval.gateOn,
        canRequest: !!approval.canRequest,
        rows,
        open: rows.filter(row => row.state !== "approved").length
    }
}
// What the user may do with a quote now, as Mantle says it (get#QuoteIssues: canPropose, canSend, canRespond, canWithdraw,
// canRevise, the recipients, the standing issue), or {} for an order that is not a quote or one the user does not see in Sales
function quoteCanOf(orderId, kind) {
    if (!kind?.quote) return {}
    let out = null
    ec.message.pushErrors()
    try {
        out = ec.service.sync().name("mantle.order.SalesQuoteIssueServices.get#QuoteIssues").parameters({orderId}).call()
    } catch (error) {
        out = null
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
    return out?.quoteFound ? out : {}
}
// What Approve does with the approval rules (approvalOf's), as Mantle decides it: an order of a Sales purpose (a direct sales
// order, an accepted quote) is approved through approve#SalesOrder, which decides each open rule and refuses one the user may not
// decide; any other through approve#Order, which refuses open rules only where its seller's approval setting is on (the gate).
// {blocked: Approve is not offered, decides: the rules Approve decides, named in its confirmation}
function approveState(approval, kind) {
    const open = Array.from(approval?.rows || []).filter(row => row.state !== "approved")
    if (!open.length || kind?.quote) return {blocked: false, decides: []}
    if (kind?.noPurpose) return {blocked: !!approval.gateOn, decides: []}
    return {blocked: open.some(row => !row.canDecide), decides: open.map(row => row.ruleText)}
}
// The shipments of an order (Marble's own find): each with its status, the parts it carries, its tracking numbers and its dates
function shipmentsOf(orderId) {
    const items = ec.entity
        .find("mantle.shipment.ShipmentItemSource")
        .condition("orderId", orderId)
        .selectField("shipmentId,orderItemSeqId")
        .list()
    const ids = Array.from(new Set(Array.from(items).map(row => row.shipmentId))).filter(Boolean)
    if (!ids.length) return []
    return Array.from(
        ec.entity.find("mantle.shipment.Shipment").condition("shipmentId", "in", ids).orderBy("-shipmentId").list()
    ).map(shipment => {
        const status = shipment.statusId
            ? ec.entity.find("moqui.basic.StatusItem").condition("statusId", shipment.statusId).useCache(true).one()
            : null
        const type = shipment.shipmentTypeEnumId
            ? ec.entity.find("moqui.basic.Enumeration").condition("enumId", shipment.shipmentTypeEnumId).useCache(true).one()
            : null
        const tracking = Array.from(
            ec.entity
                .find("mantle.shipment.ShipmentPackageRouteSeg")
                .condition("shipmentId", shipment.shipmentId)
                .selectField("trackingCode")
                .list()
        )
            .map(row => row.trackingCode)
            .filter(Boolean)
        return {
            shipmentId: shipment.shipmentId,
            typeText: type?.description || shipment.shipmentTypeEnumId || "",
            statusText: status?.description || shipment.statusId || "",
            lineCount: Array.from(items).filter(row => row.shipmentId === shipment.shipmentId).length,
            trackingText: Array.from(new Set(tracking)).join(", "),
            shipDate: shipment.shipAfterDate || shipment.estimatedShipDate || null,
            arrivalDate: shipment.estimatedArrivalDate || null
        }
    })
}

;({
    SALES_PURPOSE,
    QUOTE_PURPOSE,
    formKey,
    sendRecipients,
    kindOf,
    band,
    partAccess,
    orderAccess,
    approvedOrder,
    mayAssign,
    offersChange,
    mayReceivePurchase,
    holdTypes,
    openHolds,
    priceFrom,
    salesOrder,
    quote,
    purchaseOrder,
    addLine,
    act,
    refuseQuote,
    generic,
    approveState,
    quoteCanOf,
    place,
    approve,
    changeStatus,
    release,
    clone,
    updateLine,
    calcLine,
    deleteLine,
    quoteAct,
    approvalOf,
    shipmentsOf
})
