// A record's files and mail as a download (the downloadContent, EmailMessage and label transitions of Marble's record
// screens): the parent record's id is required, the parent must be one the user sees, and the content is found by the
// parent's id and its own together, so another record's content id named with the user's own record is not found. A
// refusal throws: a transition's own actions run after a refusal its screen's always-actions return (and a request that
// leaves the parent's id out skips those), so the check is here, in the transition. The parent is found as the user, so
// the screen's entity filters apply (MARBLE_USER_ORG: invoices, payments, order parts, shipments, parties, agreements,
// products, categories and assets by organization), with Mantle's own rule where the filters have none (a task's access,
// a hidden request or party). CC0 plus patent grant.
const scope = () => ec.resource.script("component://mr-marble/template/party/RecordScope.js")

function refused(reason, message) {
    const error = new Error(reason + ": " + message)
    error.reason = reason
    error.moquiRefusal = true
    throw error
}
// one row as the user (the screen's entity filters apply)
const asUser = (entity, conditions) => ec.entity.find(entity).condition(conditions).useCache(false).one()
const exists = (entity, conditions) => ec.entity.find(entity).condition(conditions).useCache(false).count() > 0

// whether the user sees the parent record, by its kind
const parents = {
    task(workEffortId) {
        const wasDisabled = ec.artifactExecution.disableAuthz()
        let task
        try {
            task = ec.entity.find("mantle.work.effort.WorkEffort").condition({workEffortId}).useCache(false).one()
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
        }
        if (!task || scope().taskHidden(workEffortId)) return false
        if (task.workEffortTypeEnumId !== "WetTask") return true
        return !!ec.resource
            .script("component://mr-marble/template/work/WorkScreens.js")
            .access(workEffortId, task.rootWorkEffortId).visible
    },
    request: requestId => !!asUser("mantle.request.Request", {requestId}) && !scope().requestHidden(requestId),
    party: partyId => !!asUser("mantle.party.Party", {partyId}) && !scope().partyHidden(partyId),
    paymentMethod(paymentMethodId) {
        const method = asUser("mantle.account.method.PaymentMethod", {paymentMethodId})
        return !!method && !!method.ownerPartyId && parents.party(method.ownerPartyId)
    },
    agreement: agreementId => !!asUser("mantle.party.agreement.Agreement", {agreementId}),
    invoice: invoiceId => !!asUser("mantle.account.invoice.Invoice", {invoiceId}),
    payment: paymentId => !!asUser("mantle.account.payment.Payment", {paymentId}),
    shipment: shipmentId => !!asUser("mantle.shipment.Shipment", {shipmentId}),
    // an order is the user's when one of its parts is (the filters are on OrderPart)
    order: orderId => exists("mantle.order.OrderPart", {orderId}),
    assetMaintenance(assetMaintenanceId) {
        const maintenance = asUser("mantle.product.maintenance.AssetMaintenance", {assetMaintenanceId})
        return !!maintenance && !!maintenance.assetId && !!asUser("mantle.product.asset.Asset", {assetId: maintenance.assetId})
    },
    product: productId => !!asUser("mantle.product.Product", {productId}),
    category: productCategoryId => !!asUser("mantle.product.category.ProductCategory", {productCategoryId})
}

// the parent record, when the user sees it; else a refusal
function requireParent(kind, id) {
    if (id == null || String(id) === "" || !parents[kind](String(id)))
        refused("RECORD_UNAVAILABLE", "The record is not available")
}
// the content row of entity that is the parent's (parentField = parentId) and has the child's keys, after requireParent
function content(kind, entity, parentField, parentId, childKeys) {
    requireParent(kind, parentId)
    const keys = Object.entries(childKeys || {})
    if (!keys.length || keys.some(([, value]) => value == null || String(value) === ""))
        refused("CONTENT_UNAVAILABLE", "The content is not available")
    const conditions = {[parentField]: String(parentId)}
    for (const [field, value] of keys) conditions[field] = value
    // a list, and each field compared again: a find whose conditions hold the whole primary key answers the row by its key
    // alone, so the parent's field would not be checked
    const row = Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()).find(found =>
        Object.entries(conditions).every(([field, value]) => String(found[field] ?? "") === String(value))
    )
    if (!row) refused("CONTENT_UNAVAILABLE", "The content is not the record's")
    return row
}

;({requireParent, content})
