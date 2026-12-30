// A record's files and mail as a download (the downloadContent, EmailMessage and label transitions of Marble's record
// screens): the parent record's id is required, the parent must be one the user sees, and the content is found by the
// parent's id and its own together, so another record's content id named with the user's own record is not found. A
// refusal throws: a transition's own actions run after a refusal its screen's always-actions return (and a request that
// leaves the parent's id out skips those), so the check is here, in the transition. The parent is found as the user, so
// the screen's entity filters apply (MARBLE_USER_ORG: invoices, payments, order parts, shipments, parties, agreements,
// products, categories and assets by organization), with Mantle's own rule where the filters have none (a task's access,
// a hidden request or party). A file not everyone who sees its record reads is kept by Mantle's rule for it (withheld).
// CC0 plus patent grant.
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

const isInternal = partyId => {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return ec.entity.find("mantle.party.PartyRole").condition({partyId, roleTypeId: "OrgInternal"}).useCache(true).count() > 0
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
// the user's organizations, as the Marble filters read them (Mantle's setup#UserOrganizationInfo)
function userOrgIds() {
    if (ec.user.context.filterOrgIds === undefined && ec.user.userId)
        ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call()
    return Array.from(ec.user.context.filterOrgIds || []).map(String)
}
// a field's value as compared: a timestamp by its milliseconds (a request's text or number, a row's timestamp), else text
function keyText(value) {
    if (value == null) return ""
    if (typeof value.getTime === "function") return String(value.getTime())
    return String(value)
}
function sameKey(rowValue, asked) {
    if (rowValue != null && typeof rowValue.getTime === "function") {
        const text = String(asked ?? "")
        const parsed = /^\d+$/.test(text) ? Number(text) : ec.l10n.parseTimestamp(text, null)?.getTime()
        return parsed != null && String(parsed) === keyText(rowValue)
    }
    return keyText(rowValue) === keyText(asked)
}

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
        // a task only: WorkEffort has no organization filter, and its content is also a production run's, a project's or
        // a maintenance's, each with its own rule
        if (!task || task.workEffortTypeEnumId !== "WetTask" || scope().taskHidden(workEffortId)) return false
        return !!ec.resource
            .script("component://mr-marble/template/work/WorkScreens.js")
            .access(workEffortId, task.rootWorkEffortId).visible
    },
    request: requestId => !!asUser("mantle.request.Request", {requestId}) && !scope().requestHidden(requestId),
    party: partyId => !!asUser("mantle.party.Party", {partyId}) && !scope().partyHidden(partyId),
    // a payment method by its owner: an internal organization's (a bank account's documents) only when it is one of the
    // user's organizations (filterOrgIds; every one with accounting administrator access); another party's by the party rule
    paymentMethod(paymentMethodId) {
        const method = asUser("mantle.account.method.PaymentMethod", {paymentMethodId})
        if (!method || !method.ownerPartyId) return false
        if (isInternal(method.ownerPartyId))
            return (
                ec.resource.script("component://mr-mantle/service/mantle/Access.js").areaAdmin("ACCOUNTING") ||
                userOrgIds().includes(method.ownerPartyId)
            )
        return parents.party(method.ownerPartyId)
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
const signatureTypes = ["PmctSignaturePrimary", "PmctSignatureSecondary"]
// Whether a content row of a record the user sees is kept from them: a party's payment signatures, employment papers and
// Constitution, a payment method's signatures, a payment's check images, a purchase agreement's approved document and an order's
// issued purchase order and supplier's quote (their prices).
function withheld(kind, row) {
    if (kind === "party" && row.partyContentTypeEnumId)
        return !ec.resource.script("component://mr-mantle/service/mantle/party/PartyContent.js").mayRead(row)
    if (kind === "paymentMethod" && signatureTypes.includes(row.contentTypeEnumId))
        return !ec.resource.script("component://mr-mantle/service/mantle/party/PartyContentReaders.js").readsSignatures()
    if (kind === "payment" && row.contentTypeEnumId === "PctCheckImage")
        return !ec.service
            .sync()
            .name("mantle.account.PaymentServices.get#PaymentAccess")
            .parameters({paymentId: row.recordId})
            .call()?.canReadCheck
    if (kind === "agreement" && row.contentTypeEnumId === "AcntApprovedVersion")
        return !ec.resource.script("component://mr-mantle/service/mantle/party/PurchaseAgreements.js").readsPrices()
    if (kind === "order")
        return ec.resource
            .script("component://mr-mantle/service/mantle/order/OrderFiles.js")
            .withheldTypeIds()
            .includes(row.orderContentTypeEnumId)
    return false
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
    const query = ec.entity.find(entity).condition(conditions).useCache(false)
    if (entity === "mantle.record.RecordContent") query.conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
    const row = Array.from(query.list()).find(found =>
        Object.entries(conditions).every(([field, value]) => sameKey(found[field], value))
    )
    // an imported file is served as observed while unverified; one missing or differing from its original is not
    if (!row || ["missing", "mismatch"].includes(row.importedEvidenceStatus))
        refused("CONTENT_UNAVAILABLE", "The content is not the record's")
    if (withheld(kind, row)) refused("CONTENT_UNAVAILABLE", "The content is not available")
    return row
}

// a wiki blog, when the user may view its page (the framework's get#WikiPageAccess); else a refusal
function wikiBlog(wikiBlogId) {
    const blog = wikiBlogId ? ec.entity.find("moqui.resource.wiki.WikiBlog").condition({wikiBlogId}).useCache(false).one() : null
    if (!blog || !blog.wikiPageId) refused("RECORD_UNAVAILABLE", "The blog is not available")
    ec.message.pushErrors()
    let access
    try {
        access = ec.service.sync().name("org.moqui.resource.WikiServices.get#WikiPageAccess").parameters({wikiPageId: blog.wikiPageId}).call()
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
    if (!access?.canView) refused("RECORD_UNAVAILABLE", "The blog is not available")
    return blog
}

function download(kind, recordEntityName, recordId, recordContentId) {
    const row = content(kind, "mantle.record.RecordContent", "recordId", recordId, {recordEntityName, recordContentId})
    const files = ec.resource.script("component://mr-mantle/service/mantle/record/RecordContent.js")
    // The parent and file were checked as this user. The backing store is private to the application.
    const disabled = ec.artifactExecution.disableAuthz()
    let bytes
    try {
        bytes = files.bytes(recordEntityName, recordId, recordContentId)
    } finally {
        if (!disabled) ec.artifactExecution.enableAuthz()
    }
    ec.web.sendBytesResponse(bytes, null, false, row.contentLocation?.split("/").pop() || "attachment")
}

;({requireParent, content, withheld, download, wikiBlog})
