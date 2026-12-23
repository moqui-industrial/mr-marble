// A recurring sales order on Order Detail (plan/MR-Upgrade.md §6.2 C, plan/impl-r3-sell.md), through Mantle's
// SalesRecurrenceServices. Two models of a recurring order run on the same worker (OrderServices.create#RecurringOrders, which
// orders every approved order with a cadence):
// - Mantle's: a base, an approved copy of a sales order marked OrpRecurringTemplate (or one made recurring before Sales, with no
//   purpose), with its zone, dates, pause, agreement and revision; Mantle's find#RecurringSalesOrders reads it and
//   change#SalesRecurrence pauses, resumes, ends it or makes its due order now. Order Detail shows it in a Recurrence box with
//   those actions (template/order/RecurrenceActions.xml).
// - Marble's own: the order itself made the template in place (update#OrderRecur on the order: a cadence and auto-invoice),
//   kept for the orders Sales' recurrence does not take (a purchase order, an order between internal organizations, a sales
//   order already scheduled in place with a purpose Sales does not read as a base).
// A sales order not yet recurring is made recurring through Mantle (store#SalesRecurrence: a copy becomes the base, so the order
// itself is fulfilled and billed as before). The rules (SALES_RECURRENCE_MANAGE, the seller's scope, the revision, auto-invoice's
// finance right) are Mantle's. CC0 plus patent grant.

// hemp: mr-marble:outline/RecurringOrder
const blank = value => value == null || String(value).trim() === ""
const text = value => (blank(value) ? null : String(value).trim())
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const failed = () => ec.message.hasError()
const SERVICES = "mantle.order.SalesRecurrenceServices"
// An order's cadence: its recurrence's (OrderRecurrence, Mantle's extension of the order, K5), read through the order's
// filtered view (OrderHeaderAndRecurrence), or null
function cadenceOf(orderHeader) {
    if (!orderHeader?.orderId) return null
    const recurrence = ec.entity
        .find("mantle.order.OrderHeaderAndRecurrence")
        .condition("orderId", String(orderHeader.orderId))
        .one()
    return recurrence?.recurCronExpression || null
}
const BASE_PURPOSE = "OrpRecurringTemplate"

// Whether the user reads Sales' recurring orders (Mantle's recurrenceReader with a Sales read)
const reader = () => ec.user.hasPermission("SALES_RECURRENCE_MANAGE") || ec.user.hasPermission("SALES_TEAM_VIEW")

// The base's row as Mantle's find#RecurringSalesOrders gives it (state, cadence, dates, next and last order, agreement, failure,
// revision and what the user may do), or null: not a base Sales reads, or one the user may not see. A refusal is not the page's
// error.
function baseRow(orderId, orderHeader) {
    if (blank(orderId) || !cadenceOf(orderHeader) || orderHeader.statusId !== "OrderApproved" || !reader()) return null
    if (orderHeader.orderPurposeEnumId && orderHeader.orderPurposeEnumId !== BASE_PURPOSE) return null
    ec.message.pushErrors()
    try {
        const found = service(SERVICES + ".find#RecurringSalesOrders", {state: "all", text: String(orderId), pageSize: 20})
        if (ec.message.hasError()) return null
        return Array.from(found.recurrenceList || []).find(row => row.baseOrderId === String(orderId)) || null
    } catch (error) {
        ec.logger.warn("Recurring order " + orderId + " not read: " + error.message)
        return null
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// Whether an order is a base of Sales' recurrence, as Mantle reads one (SalesAccess.js recurrenceOf): a cadence on an order marked
// OrpRecurringTemplate, or on a sale with no purpose (made recurring before Sales). Its schedule, pause and end are Mantle's
// alone: Marble's own schedule and Find Order's selection refuse it, whether or not the user reads it.
function isBase(orderHeader, kind) {
    if (!cadenceOf(orderHeader)) return false
    const purpose = orderHeader.orderPurposeEnumId || null
    return purpose === BASE_PURPOSE || (!purpose && !!kind?.sales)
}

// What Order Detail offers for an order: {row: the base's row or null, repeat: a sales order the user may make recurring through
// Mantle, inPlace: Marble's own schedule on the order (the Recurring dialog)}. Marble's own is for an order Sales' recurrence does
// not take: one that is not a sale (a purchase, an order between internal organizations), or a sale already scheduled in place
// with a purpose Sales does not read as a base (OrpSalesOrder); never a base, and never a sale not yet recurring (Recurring
// through Mantle is its way).
function of(orderId, orderHeader, kind) {
    const row = baseRow(orderId, orderHeader)
    const scheduled = !!cadenceOf(orderHeader)
    const sale = !!kind?.sales && !kind?.quote
    const purpose = orderHeader?.orderPurposeEnumId || null
    return {
        row,
        repeat:
            !row &&
            !scheduled &&
            sale &&
            orderHeader?.statusId === "OrderApproved" &&
            ec.user.hasPermission("SALES_RECURRENCE_MANAGE"),
        inPlace: !row && !kind?.quote && !isBase(orderHeader, kind) && (sale ? scheduled && !!purpose : purpose !== BASE_PURPOSE)
    }
}

// The schedule's fields of a request, as store#SalesRecurrence takes them
function scheduleOf(p) {
    const out = {}
    for (const field of ["frequency", "dayOfMonth", "dayOfWeek", "month", "hourOfDay", "recurCronExpression", "recurTimeZone"])
        out[field] = text(p[field])
    out.recurFromDate = text(p.recurFromDate)
    out.recurThruDate = text(p.recurThruDate)
    // an empty agreement clears it on a base's change; a new base names one only when chosen
    out.recurAgreementId = p.recurAgreementId == null ? null : String(p.recurAgreementId).trim()
    out.recurAutoInvoice = p.recurAutoInvoice === "Y" || p.recurAutoInvoice === true ? "Y" : "N"
    out.reason = text(p.reason)
    return out
}

// Repeat: an approved sales order made the source of a new base (store#SalesRecurrence with orderId). Answers the base's id, or
// null after an error.
function repeat(p) {
    const out = service(SERVICES + ".store#SalesRecurrence", Object.assign(scheduleOf(p), {orderId: text(p.orderId)}))
    if (failed()) return null
    ec.message.addMessage(
        "Recurring order " +
            out.baseOrderId +
            " started from order " +
            p.orderId +
            (out.nextText ? "; next order " + out.nextText : ""),
        "success"
    )
    return out.baseOrderId
}

// Schedule: a base's schedule changed at the revision the page read (store#SalesRecurrence with baseOrderId)
function schedule(p) {
    const out = service(
        SERVICES + ".store#SalesRecurrence",
        Object.assign(scheduleOf(p), {baseOrderId: text(p.orderId), recurRevision: text(p.recurRevision)})
    )
    if (failed()) return null
    ec.message.addMessage("Recurrence saved" + (out.nextText ? "; next order " + out.nextText : ""), "success")
    return out
}

// Pause (a reason), Resume, End (a reason, now or a later date) or Make now (the due occurrence ordered now, keyed by the
// render's operation key), at the revision the page read (change#SalesRecurrence). Answers the order made by Make now, or null.
const OPERATIONS = {pause: "paused", resume: "resumed", end: "ended", retry: null}
function change(p) {
    const operation = text(p.operation)
    if (!Object.hasOwn(OPERATIONS, operation)) {
        ec.message.addError("Choose pause, resume, end or make the due order now")
        return null
    }
    const out = service(SERVICES + ".change#SalesRecurrence", {
        baseOrderId: text(p.orderId),
        recurRevision: text(p.recurRevision),
        operation,
        reason: text(p.reason),
        endDate: text(p.endDate),
        operationKey: operation === "retry" ? text(p.operationKey) : null
    })
    if (failed()) return null
    if (operation !== "retry") {
        ec.message.addMessage("Recurrence " + OPERATIONS[operation], "success")
        return null
    }
    if (out.failure) {
        ec.message.addMessage("The due order was not made: " + out.failure, "warning")
        return null
    }
    ec.message.addMessage("Order " + out.orderId + " made for the due occurrence", "success")
    return out.orderId
}

// The agreements a base may be kept under: the seller's active customer agreements with the order's customer, as
// find#SalesAgreements lists them for the user (empty when the user reads no Sales)
function agreementOptions(organizationPartyId, customerPartyId) {
    if (blank(organizationPartyId) || blank(customerPartyId)) return []
    ec.message.pushErrors()
    try {
        const found = service("mantle.party.SalesAgreementServices.find#SalesAgreements", {
            organizationPartyId,
            customerPartyId,
            state: "active",
            pageSize: 50
        })
        if (ec.message.hasError()) return []
        return Array.from(found.agreementList || []).map(row => ({
            key: row.agreementId,
            text: row.agreementId + ": " + row.description
        }))
    } catch (error) {
        return []
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// Marble's own schedule on the order (update#OrderRecur, its OrderRecurrence), only where Order Detail offers it (of().inPlace): refused on a base of
// Sales' recurrence (its schedule, pause and end are store#/change#SalesRecurrence's, at its revision) and on a sale not yet
// recurring, which becomes recurring through Mantle (Recurring), so a post by hand neither makes a base past
// SALES_RECURRENCE_MANAGE and auto-invoice's RECEIVABLE_EDIT nor changes one past its revision. The order as the user reads it.
function inPlace(p) {
    const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
    const order = blank(p.orderId)
        ? null
        : ec.entity.find("mantle.order.OrderHeader").condition("orderId", String(p.orderId)).one()
    const part = order
        ? ec.entity.find("mantle.order.OrderPart").condition("orderId", order.orderId).orderBy("orderPartSeqId").list()[0]
        : null
    if (!order || !part) {
        ec.message.addError("Order " + (p.orderId || "") + " not found")
        return null
    }
    const kind = screens.kindOf(order, part)
    if (isBase(order, kind)) {
        ec.message.addError("Order " + order.orderId + " is a recurring order of Sales: use its Schedule, Pause and End")
        return null
    }
    if (!of(order.orderId, order, kind).inPlace) {
        ec.message.addError("Order " + order.orderId + " is a sale: make it recurring with Recurring, through Sales")
        return null
    }
    return screens.generic("mantle.order.OrderServices.update#OrderRecur", p)
}

;({baseRow, isBase, of, repeat, schedule, change, inPlace, agreementOptions})
