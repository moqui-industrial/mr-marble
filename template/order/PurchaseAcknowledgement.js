// The supplier's acknowledgement of a purchase order on Order Detail (plan/MR-Upgrade.md §6.3 C, plan/impl-r3-sell.md), through
// Mantle's OrderServices.record#Acknowledgement: the supplier's reference and date, the outcome (accepted, accepted with changes,
// rejected, the last two with the supplier's reason), its evidence, and each line's promised date and quantity, recorded on behalf
// of the supplier against the order's current revision. The acknowledgement is the part's and lines' own audited fields (no record
// of its own): the part's acknowledgedRevision, acknowledgementEnumId, acknowledgedDate and acknowledgementNote, a line's
// promisedDate and promisedQuantity. Mantle checks PURCHASE_ORDER_EDIT, the buying organization, the order's status (sent or
// approved) and the revision. CC0 plus patent grant.

// hemp: mr-marble:outline/OrderRecord
const blank = value => value == null || String(value).trim() === ""
const text = value => (blank(value) ? null : String(value).trim())
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const failed = () => ec.message.hasError()
// the statuses Mantle records an acknowledgement in (PurchaseRevisions.js acknowledgeStatuses)
const STATUSES = ["OrderApproved", "OrderSent", "OrderProcessing", "OrderHold"]
const OUTCOMES = {PakAccepted: "Accepted", PakChanged: "Accepted with changes", PakRejected: "Rejected"}
const dateText = value => (value == null || value === "" ? "" : ec.l10n.format(value, "yyyy-MM-dd"))

// The acknowledgement of an order of one purchase part, or null for any other order: {revision, acknowledged (at the current
// revision), outcomeText, text (the band's), warning (not acknowledged, or not as ordered), canRecord}
function stateOf(orderHeader, orderParts, kind) {
    const parts = Array.from(orderParts || []).map(part => part?.orderPart ?? part)
    if (!kind?.purchase || parts.length !== 1) return null
    const part = parts[0]
    const revision = Number(orderHeader?.orderRevision ?? 1)
    const ackRevision = part.acknowledgedRevision == null ? null : Number(part.acknowledgedRevision)
    const acknowledged = ackRevision === revision
    const outcomeText = ec.l10n.localize(OUTCOMES[part.acknowledgementEnumId] || "")
    const sent = ["OrderSent", "OrderProcessing"].includes(part.statusId)
    let line
    if (acknowledged)
        line = [
            ec.l10n.localize("Acknowledged"),
            outcomeText,
            dateText(part.acknowledgedDate),
            part.acknowledgementNote || ""
        ].filter(Boolean)
    else if (ackRevision != null)
        line = [ec.l10n.localize("Acknowledged revision") + " " + ackRevision + ", " + ec.l10n.localize("not") + " " + revision]
    else line = sent ? [ec.l10n.localize("Not acknowledged by the supplier")] : []
    return {
        revision,
        acknowledged,
        outcomeText,
        text: line.join(" · "),
        warning: (sent && !acknowledged) || (acknowledged && part.acknowledgementEnumId !== "PakAccepted"),
        canRecord: STATUSES.includes(part.statusId) && ec.user.hasPermission("PURCHASE_ORDER_EDIT")
    }
}

// Record the supplier's acknowledgement (the header dialog): reference, date, outcome, note, evidence, and a promised date for
// every product line when one is given; or one line's promise (orderItemSeqId with its promisedDate and promisedQuantity), which
// keeps the revision's acknowledgement as recorded. A line's promise is taken only once the order's current revision is
// acknowledged: Mantle records a promise alone on an unacknowledged revision as its acceptance, which the supplier never said.
// Answers the service's result, or null after an error.
function record(p) {
    const orderId = text(p.orderId)
    const lines = []
    if (!blank(p.orderItemSeqId)) {
        if (blank(p.promisedDate) && blank(p.promisedQuantity)) {
            ec.message.addError("Enter the promised date or quantity")
            return null
        }
        const order = ec.entity.find("mantle.order.OrderHeader").condition("orderId", orderId).one()
        const part = order ? ec.entity.find("mantle.order.OrderPart").condition("orderId", orderId).list()[0] : null
        if (
            !part ||
            part.acknowledgedRevision == null ||
            Number(part.acknowledgedRevision) !== Number(order.orderRevision ?? 1)
        ) {
            ec.message.addError("Record the supplier's acknowledgement of revision " + (order?.orderRevision ?? 1) + " first")
            return null
        }
        lines.push({
            orderItemSeqId: text(p.orderItemSeqId),
            promisedDate: text(p.promisedDate),
            promisedQuantity: text(p.promisedQuantity)
        })
    } else if (!blank(p.promisedDate)) {
        // the date for every product line of the order, as the supplier confirmed it for the whole order
        const productTypes = ec.entity
            .find("moqui.basic.EnumGroupMember")
            .condition("enumGroupEnumId", "EngItemsProduct")
            .useCache(true)
            .list()
            .map(row => row.enumId)
        for (const item of ec.entity.find("mantle.order.OrderItem").condition("orderId", orderId).list())
            if (productTypes.includes(item.itemTypeEnumId) && !item.parentItemSeqId)
                lines.push({orderItemSeqId: item.orderItemSeqId, promisedDate: text(p.promisedDate)})
    }
    const out = service("mantle.order.OrderServices.record#Acknowledgement", {
        orderId,
        orderRevision: text(p.orderRevision),
        otherPartyOrderId: text(p.otherPartyOrderId),
        otherPartyOrderDate: text(p.otherPartyOrderDate),
        acknowledgementEnumId: text(p.acknowledgementEnumId),
        acknowledgementNote: text(p.acknowledgementNote),
        evidenceText: text(p.evidenceText),
        lineAcknowledgements: lines,
        operationKey: text(p.operationKey)
    })
    if (failed()) return null
    ec.message.addMessage(
        blank(p.orderItemSeqId)
            ? "Acknowledgement of revision " +
                  out.acknowledgedRevision +
                  " recorded: " +
                  (OUTCOMES[out.acknowledgementEnumId] || "")
            : "Line " + p.orderItemSeqId + "'s promise recorded",
        "success"
    )
    return out
}

;({STATUSES, OUTCOMES, stateOf, record})
