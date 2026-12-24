// The queues and the quick filter of Find Invoice and Find Payment (MR-Upgrade §5.3, §6.10 "Queues and one search field"):
// the saved finds of data/ZmeMarbleListPresetsWorkData.xml, and the conditions their find fields cannot say, used by the
// list's find (FindInvoice.xml and FindPayment.xml, as an econdition-object) and by the counts alike:
// - onlyUnpaid: something left to pay (unpaidTotal above zero); onlyUnapplied: a payment not all applied;
// - onlyRefunds: a refund (of the Refund type, or refunding another payment);
// - onlyOverdue: unpaid and overdue (from the day after its due day, or by an earlier instalment: overdueCondition);
//   dueSoon: unpaid and due within a week, or overdue;
// - onlyCredits: a credit memo or a return's credit (Mantle's InvoiceBalances.js);
// - onlyHeld: a bill with an open hold (InvoiceHold not released);
// - quickFilter: the text in the id, their reference or order, or a party's name or id.
// And Money's receipts not billed, a queue of Find Invoice that opens its own list (receiptCondition, receiptFind).
// The queues and the quick filter through template/basic/ListFind.js. Marble's own entity finds, no service. CC0 plus patent grant.

// hemp: mr-marble:outline/FindInvoices
const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const cf = ec.entity.conditionFactory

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

// A credit retains the book of the original invoice even though its parties are reversed.
function invoiceBase(find, p) {
    const type = String(p.invoiceType ?? "").toLowerCase()
    return ["receivable", "payable"].includes(type) ? find.condition("direction", type) : find
}

// The invoices with an open hold in the book listed, in SQL (INV and IO are InvoiceOrgFindView's invoice and book): a constant
// fragment, nothing from the request
const HELD_SQL =
    "EXISTS (SELECT 1 FROM INVOICE_HOLD IHLD WHERE IHLD.INVOICE_ID = INV.INVOICE_ID AND IHLD.ORGANIZATION_PARTY_ID = " +
    "IO.ORGANIZATION_PARTY_ID AND IHLD.DIRECTION = IO.DIRECTION AND IHLD.RELEASED_DATE IS NULL)"

// Overdue as Mantle has it (Aging.overdue): from the day after the due day in its organization's zone, or by an earlier
// instalment past due or its invoice day, over the internal organizations' open invoices of the list's side (invoiceType)
// and statuses (statusId, the issued ones by default). Read once a render for each side and statuses, so the list and
// its queue counts share it; a read that could not check every invoice is named (overdueIncomplete).
const OVERDUE_STATUSES = ["InvoiceFinalized", "InvoiceSent", "InvoiceAcked", "InvoiceApproved"]
const ids = value =>
    (typeof value === "string" ? [value] : Array.from(value || []))
        .flatMap(item => String(item).split(","))
        .map(id => id.trim())
        .filter(Boolean)
function overdueCondition(p) {
    const type = String(p.invoiceType ?? "").toLowerCase()
    const direction = ["receivable", "payable"].includes(type) ? type : null
    const named = ["in", "equals", undefined, null, ""].includes(p.statusId_op) ? ids(p.statusId) : []
    const chosen = named.filter(id => OVERDUE_STATUSES.includes(id))
    const statuses = chosen.length ? chosen : OVERDUE_STATUSES
    const kept = ec.context.get("marbleOverdue") || {}
    ec.context.put("marbleOverdue", kept)
    const key = JSON.stringify([direction, statuses])
    if (!kept[key]) {
        const organizations = ec.resource.script("component://mr-marble/template/order/OrderQueues.js").internalOrgIds()
        const openFind = () => {
            let find = ec.entity
                .find(invoice.entity)
                .condition("unpaidTotal", "greater", 0)
                .condition("statusId", "in", statuses)
                .condition("organizationPartyId", "in", organizations.length ? organizations : ["_NA_"])
            if (direction) find = find.condition("direction", direction)
            return find
        }
        kept[key] = ec.resource
            .script("component://mr-mantle/service/mantle/ledger/Aging.js")
            .overdue(openFind, organizations, {direction, statuses})
    }
    return kept[key].condition
}
// Whether an overdue read of this render could not check every invoice.
const overdueIncomplete = () => Object.values(ec.context.get("marbleOverdue") || {}).some(read => read.incomplete)

function invoiceCondition(parameters) {
    const p = parameters || {}
    const now = ec.user.nowTimestamp
    const entityLib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
    const unpaid = cf.makeCondition("unpaidTotal", "greater", 0)
    const parts = []
    if (p.onlyUnpaid === "true") parts.push(unpaid)
    const {creditCondition} = ec.resource.script("component://mr-mantle/service/mantle/ledger/InvoiceBalances.js")
    const creditsAsked = p.onlyCredits === "true" || ["InvoiceCreditMemo", "InvoiceReturn"].includes(p.invoiceTypeEnumId)
    if (p.onlyCredits === "true") parts.push(creditCondition())
    // a credit is no unpaid invoice, unless credits are asked for
    if ((p.onlyUnpaid === "true" || p.onlyOverdue === "true") && !creditsAsked) parts.push(creditCondition(false))
    if (p.onlyOverdue === "true") parts.push(unpaid, overdueCondition(p))
    if (p.dueSoon === "true")
        parts.push(
            unpaid,
            cf.makeCondition([cf.makeCondition("dueDate", "less-equals", entityLib.addDays(entityLib.rangeDay(now), 7)), overdueCondition(p)], "or")
        )
    // the condition on the book's organization keeps the book in the query
    if (p.onlyHeld === "true")
        parts.push(cf.makeConditionWhere(HELD_SQL), cf.makeCondition("organizationPartyId", "is-not-null", null))
    parts.push(
        listFind.quickCondition(
            p.quickFilter,
            ["invoiceId", "referenceNumber", "otherPartyOrderId", "externalId"],
            ["fromPartyId", "toPartyId"]
        )
    )
    return and(parts)
}

// Money's receipts not billed (Accounting/Invoice/ReceiptsToBill.xml and Find Invoice's Bill a receipt, the user's call of
// Dec 11, 2026, plan/impl-d11-paths.md): a delivered purchase receipt of one of our organizations from another party with
// accepted stock not yet billed (marble.order.ReceiptNotBilled, entity/MarbleOrderViews.xml), as Shipment Detail offers its
// Draft bill; the list's entity filters (the receipt's parties among the user's organizations) apply. quickFilter: the
// text in the receipt or order id, or the supplier's name or id. The bill is Mantle's create#InvoiceFromSource, which checks
// PAYABLE_EDIT in the organization.
function receiptCondition(parameters) {
    const p = parameters || {}
    const internal = ec.resource.script("component://mr-marble/template/order/OrderQueues.js").internalOrgIds()
    const ours = internal.length ? internal : ["_NA_"]
    return and([
        cf.makeCondition("statusId", "equals", "ShipDelivered"),
        cf.makeCondition("toPartyId", "in", ours),
        cf.makeCondition("fromPartyId", "not-in", ours, true),
        listFind.quickCondition(p.quickFilter, ["shipmentId", "orderId"], ["fromPartyId"])
    ])
}
// The receipts not billed, as the list finds them (its saved find's fields and receiptCondition); keyed as the list's rows
// are, by the receipt, its order and order part, so a count joins the order line as the list does (a receipt line with no
// order line is not billed from its order)
const receiptFind = () =>
    listFind.queueFind("marble.order.ReceiptNotBilled", "MARBLE_BILL_RECEIPTS", {
        keyFields: "shipmentId,orderId,orderPartSeqId",
        more: (p, find) => find.condition(receiptCondition(p))
    })

const invoice = {
    entity: "mantle.account.invoice.InvoiceOrgFindView",
    cacheName: "FindInvoice",
    skipFields: "fromRoleTypeId,toRoleTypeId",
    select: "invoiceId",
    base: invoiceBase,
    condition: invoiceCondition,
    queues: [
        {id: "MARBLE_INV_DRAFT", label: "Draft"},
        {id: "MARBLE_INV_UNPAID", label: "Unpaid"},
        {id: "MARBLE_INV_OVERDUE", label: "Overdue"},
        {id: "MARBLE_INV_CREDITS", label: "Credits"},
        {id: "MARBLE_BILL_INCOMING", label: "Bills incoming"},
        {id: "MARBLE_BILL_APPROVE", label: "Awaiting approval"},
        {id: "MARBLE_BILL_HELD", label: "Held"},
        {id: "MARBLE_BILL_DUE", label: "Due"},
        {id: "MARBLE_BILL_RECEIPTS", label: "Received, not billed", url: "receiptsToBill", countOf: () => receiptFind().count()}
    ]
}

// Cash direction follows the book's money. A customer refund remains receivable but the money leaves our bank.
function paymentBase(find, p) {
    const type = String(p.paymentType ?? "").toLowerCase()
    return ["incoming", "outgoing"].includes(type) ? find.condition("legRole", type) : find
}

function paymentCondition(parameters) {
    const p = parameters || {}
    const parts = []
    if (p.onlyNotRec === "Y") parts.push(cf.makeCondition("reconcileStatusId", "equals", "PmtrNot"))
    // the payments of a bank file, which each movement of them names
    if (p.paymentMethodFileId) {
        const legs = ec.entity
            .find("mantle.account.payment.PaymentLeg")
            .condition("paymentMethodFileId", p.paymentMethodFileId)
            .selectField("paymentId")
            .list()
        parts.push(cf.makeCondition("paymentId", "in", Array.from(legs, row => row.paymentId)))
    }
    if (p.eitherPaymentMethodId) parts.push(cf.makeCondition("legPaymentMethodId", "equals", p.eitherPaymentMethodId))
    if (p.onlyUnapplied === "true") parts.push(cf.makeCondition("unappliedTotal", "greater", 0))
    if (p.onlyRefunds === "true")
        parts.push(
            cf.makeCondition(
                [
                    cf.makeCondition("paymentTypeEnumId", "equals", "PtRefund"),
                    cf.makeCondition("refundForPaymentId", "is-not-null", null)
                ],
                "or"
            )
        )
    parts.push(listFind.quickCondition(p.quickFilter, ["paymentId", "paymentRefNum"], ["fromPartyId", "toPartyId"]))
    return and(parts)
}

const payment = {
    entity: "mantle.account.payment.PaymentOrgFindView",
    cacheName: "FindPayment",
    skipFields: "fromRoleTypeId,toRoleTypeId",
    select: "paymentId",
    base: paymentBase,
    condition: paymentCondition,
    queues: [
        {id: "MARBLE_PMT_VALIDATE", label: "To validate"},
        {id: "MARBLE_PMT_UNAPPLIED", label: "Unapplied"},
        {id: "MARBLE_PMT_REFUND", label: "Refunds"}
    ]
}

// The operation key of one row of a selection action, at most 40 characters as Mantle's operations take (as its own
// invoice batch makes them): the prefix and a hash of the list render's key, the row and the action, so two actions on
// one row never share a key and a double submit of one gives the first result
function rowOperationKey(prefix, renderKey, id, action) {
    const entityLib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
    return prefix + entityLib.hash([renderKey || ec.user.randomString(24), id, action]).slice(0, 40 - prefix.length)
}

// The items of ListSelection.run for a payment lifecycle action on selected payments (Mantle's preview#PaymentState then
// change#PaymentState): each payment reviewed in its own transaction at its current version, a refusal of the review
// reported for its row, else a call of the confirmation with the review's fingerprint and an operation key of the render,
// the payment and the action. from: the statuses the action starts from (others refused here); extra(payment): the
// action's own parameters (referenceNumber, reason).
function paymentStateItems(paymentIds, action, from, renderKey, extra = () => ({})) {
    const selection = ec.resource.script("component://mr-marble/template/basic/ListSelection.js")
    const review = parameters => {
        ec.message.pushErrors()
        try {
            const out = ec.service
                .sync()
                .name("mantle.account.PaymentServices.preview#PaymentState")
                .parameters(parameters)
                .requireNewTransaction(true)
                .call()
            if (ec.message.hasError()) return {refused: ec.message.errors.join(" ")}
            return {previewId: out?.previewId, inputHash: out?.inputHash}
        } catch (err) {
            return {refused: String(err?.message ?? err)}
        } finally {
            ec.message.clearErrors()
            ec.message.popErrors()
        }
    }
    const items = []
    for (const paymentId of paymentIds) {
        const label = `Payment ${paymentId}`
        const books = Array.from(ec.entity
            .find("mantle.account.payment.PaymentAndOrganization")
            .condition("paymentId", paymentId)
            .selectField("paymentId,statusId,organizationPartyId,paymentRefNum,lastUpdatedStamp")
            .list())
        // A transfer's two legs in one organization have one shared lifecycle.
        if (new Set(books.map(row => row.organizationPartyId)).size !== 1) {
            items.push({label, refused: books.length ? "select one organization first" : "not found"})
            continue
        }
        const found = books[0]
        if (!from.includes(found.statusId)) {
            items.push({label, refused: `it is ${selection.statusText(found.statusId)}`})
            continue
        }
        const reviewed = review(
            Object.assign(
                {
                    organizationPartyId: found.organizationPartyId,
                    paymentId,
                    sourceVersion: String(Number(found.lastUpdatedStamp)),
                    action
                },
                extra(found)
            )
        )
        if (reviewed.refused) {
            items.push({label, refused: reviewed.refused})
            continue
        }
        items.push({
            label,
            service: "mantle.account.PaymentServices.change#PaymentState",
            parameters: {
                previewId: reviewed.previewId,
                inputHash: reviewed.inputHash,
                operationKey: rowOperationKey("mp:", renderKey, paymentId, action)
            }
        })
    }
    return items
}

;({
    invoice,
    payment,
    rowOperationKey,
    paymentStateItems,
    invoiceLinks: activeId => queueLinks(invoice, activeId),
    invoiceCondition,
    overdueIncomplete,
    invoiceFind: id => queueFind(invoice, id),
    receiptCondition,
    receiptFind,
    paymentLinks: activeId => queueLinks(payment, activeId),
    paymentCondition,
    paymentFind: id => queueFind(payment, id)
})
