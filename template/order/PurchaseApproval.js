// The approval of a purchase order on Order Detail, and its notice (plan/MR-Upgrade.md §6.3; plan/impl-access.md: Buy and Full hold
// PURCHASE_APPROVE): which step of the buying organization's approval policy waits at the order's revision, who may decide it and
// what was decided, from Mantle's preview#PurchaseApproval, and the decision itself, decide#PurchaseApproval, which the topic
// PurchaseOrderApproval's own Approve and Refuse call too. Mantle decides who may (PURCHASE_APPROVE, the step's approver or group, no
// order of one's own unless the policy allows it, each step once), at the revision the page showed, and what follows: the next
// step, the budget, the order approved or rejected. CC0 plus patent grant.

// hemp: mr-marble:outline/OrderRecord
const PURCHASES = "mantle.order.PurchaseServices."
const mantleOrder = name => ec.resource.script("component://mr-mantle/service/mantle/order/" + name + ".js")
const L = text => ec.l10n.localize(text)
const T = (template, values) => ec.resource.expand(template, "", values)
const blank = value => value == null || String(value).trim() === ""
const text = value => (blank(value) ? null : String(value).trim())
const plain = message => String(message ?? "").replace(/^(Error: )*([A-Z][A-Z_]+: )?/, "")

// A service call as the user in a transaction of its own: {out} or {failure}, never an error of the request
function call(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(PURCHASES + name).parameters(parameters).requireNewTransaction(true).call() || {}
        return ec.message.hasError() ? {failure: ec.message.getErrorsString()} : {out}
    } catch (error) {
        return {failure: String(error?.message ?? error)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

const BUDGET_TEXTS = {
    OK: "Within budget",
    WARN: "Over budget: the approval warns",
    STOP: "Over budget: the approval needs a budget overrider's reason",
    WITHHELD: "The budget is shown to approvers"
}
// Who reads an order's approval (preview#PurchaseApproval's own permissions)
const readers = ["PURCHASE_APPROVE", "PURCHASE_ORDER_EDIT", "PURCHASE_POLICY_EDIT"]

// The approval of a purchase order as Order Detail shows it, or null for another order, or for a user who does not read it:
// {waiting: a decision is waited for, at the order's revision (placed, or held with a changed revision),
//  required: Mantle approves the order by it only (the buying policy's approval gate, or a changed revision),
//  decide, approve: the user may decide it, and may give this approval (the last one of a placed order approves it, which needs
//  that permission: mayApprove), whyNot: why not, in words,
//  direct: Approve stays the order's own (approve#Order), as where nothing waits, or the policy requires no decision and the
//  user has none to give, stateText, steps, budget..., decisions (newest first, with a refusal's reason)}
function stateOf(orderId, kind, statusId, part, mayApprove) {
    const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    if (!kind?.purchase || !readers.some(permission => access.has(permission))) return null
    const decisions = mantleOrder("PurchaseApprovals")
        .historyRows("PasOrder", orderId)
        .map(row => Object.assign({}, row, {decidedText: [row.byText, row.dateText].filter(Boolean).join(" · ")}))
    const none = {waiting: false, required: false, decide: false, approve: false, direct: true, steps: [], budgetRows: [], decisions}
    const order = ["OrderPlaced", "OrderHold"].includes(statusId)
        ? ec.entity.find("mantle.order.OrderHeader").condition("orderId", orderId).one()
        : null
    const hold = statusId === "OrderHold" && order ? mantleOrder("PurchaseRevisions").awaitingApproval({order}) : null
    const revised = !!hold
    if (statusId !== "OrderPlaced" && !revised) return decisions.length ? none : null
    const preview = call("preview#PurchaseApproval", {orderId}).out?.preview
    // an order of several parts has no approval of its own, and one approved at this revision waits for none
    if (!preview || preview.complete || preview.refused) return decisions.length ? none : null
    const steps = Array.from(preview.stepRows || []).map(row =>
        Object.assign({}, row, {
            approverText: L(row.approverText || ""),
            stateText: L(row.state) + (row.approvedByText ? ": " + row.approvedByText : ""),
            eligibleText: row.state === "Done" ? "" : row.eligibleText || ""
        })
    )
    const open = steps.filter(row => row.state !== "Done")
    // one decision counts for every step of the same sequence that the user may decide (Mantle's decide), so it is the last one
    // when each open step is such a step and needs no other approver
    const last =
        open.length > 0 &&
        open.every(
            row =>
                row.sequenceNum === open[0].sequenceNum &&
                row.callerDecides &&
                Number(row.approvedCount || 0) + 1 >= Number(row.quorum || 1)
        )
    const required = revised || mantleOrder("PurchaseOrders").gatedParts([part]).length > 0
    const decide = !!preview.canDecide
    // a revision's approval lets go of its hold, and only an order that is then placed is approved by approve#Order
    const approves = !hold || mantleOrder("PurchaseRevisions").statusAfterApproval(hold) === "OrderPlaced"
    const approve = decide && (!last || !approves || !!mayApprove)
    return {
        waiting: true,
        required,
        decide,
        approve,
        direct: !required && !decide,
        whyNot: approve
            ? ""
            : decide
              ? L("This is the last approval: it is given by who may also approve purchase orders")
              : preview.missingMessage || preview.refusalText || L("It waits for a purchase approver"),
        stateText: preview.missing
            ? preview.missingMessage
            : T("Waiting for ${step} of revision ${revision}", {step: preview.currentStepText, revision: preview.sourceRevision}),
        steps,
        budgetText: BUDGET_TEXTS[preview.budgetResult] ? L(BUDGET_TEXTS[preview.budgetResult]) : "",
        budgetStop: preview.budgetResult === "STOP",
        // an account with no budget has nothing to compare
        budgetRows: Array.from(preview.budgetRows || []).filter(row => row.budgetId),
        decisions
    }
}

// Approve or refuse the step waiting (p.decision), at the revision the page showed. An order changed since is not an error of the
// form, which would keep the old revision in it: the page comes back with the order as it is and says so.
function decide(p) {
    const refuse = p.decision === "refuse"
    const {out, failure} = call("decide#PurchaseApproval", {
        orderId: text(p.orderId),
        orderRevision: text(p.orderRevision),
        decision: refuse ? "refuse" : "approve",
        reason: text(p.reason),
        budgetOverrideReason: refuse ? null : text(p.budgetOverrideReason),
        operationKey: text(p.operationKey)
    })
    if (failure?.includes("STALE_REVISION")) {
        ec.message.addMessage(L("Nothing was decided") + ": " + plain(failure), "warning")
        return
    }
    if (failure) return ec.message.addError(failure)
    if (refuse)
        ec.message.addMessage(
            out.statusId === "OrderRejected"
                ? T("Refused: order ${orderId} is rejected", {orderId: p.orderId})
                : T("Refused: order ${orderId} stays on hold for its buyer to change", {orderId: p.orderId}),
            "success"
        )
    else if (out.pendingStepText)
        ec.message.addMessage(T("Approved; it now waits for ${step}", {step: out.pendingStepText}), "success")
    else if (out.creditHeld) ec.message.addMessage("Approved, and held for credit", "warning")
    else ec.message.addMessage(T("Order ${orderId} approved", {orderId: p.orderId}), "success")
}

// Where a notice opens (My Account's Notifications): a purchase order's approval in Marble for a user whom BOSS's Purchasing, whose
// screen the topic's one link names, does not open to, or where there is no BOSS and so no link; any other notice, and an
// order in Marble for one who does not open Marble's orders, by its own link
const PURCHASING = "component://mr-boss/screen/Purchasing.xml"
function noticeLink(row) {
    if (row.topic !== "PurchaseOrderApproval" || row.recordEntityName !== "mantle.order.OrderHeader" || !row.recordId)
        return row.linkText
    const boss =
        !!row.linkText &&
        !!ec.factory.getComponentBaseLocations()?.["mr-boss"] &&
        ec.artifactExecution.isPermittedOwn(PURCHASING, "AT_XML_SCREEN", "view")
    if (boss || !ec.resource.script("component://mr-marble/template/basic/AreaAccess.js").area("Order")) return row.linkText
    return "/qapps/marble/Order/OrderDetail?orderId=" + encodeURIComponent(row.recordId)
}

// The orders on hold whose changed revision waits for an approval, for Find Order's PO to approve: the few with an applied change
// not released, of those the ones asked for and not decided
function heldForApproval() {
    const ids = Array.from(
        ec.entity
            .find("mantle.order.OrderHoldReason")
            .condition("holdTypeEnumId", "OhtChange")
            .condition("appliedRevision", "is-not-null", null)
            .condition("releasedDate", "is-null", null)
            .selectField("orderId")
            .distinct(true)
            .disableAuthz()
            .list()
    ).map(row => row.orderId)
    if (!ids.length) return []
    return Array.from(
        ec.entity
            .find("mantle.approval.Approval")
            .condition("approvalKindEnumId", "PasOrder")
            .condition("recordEntityName", "mantle.order.OrderHeader")
            .condition("recordId", "in", ids)
            .condition("statusId", "ApvPending")
            .selectField("recordId")
            .distinct(true)
            .disableAuthz()
            .list()
    ).map(row => row.recordId)
}

;({stateOf, decide, noticeLink, heldForApproval})
