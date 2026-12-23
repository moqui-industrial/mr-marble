// Edit Invoice's status bar (MR-Upgrade §5.4): the stages of the invoice's finance side and the moves Mantle lets the user
// make from its status. The side is Mantle's (get#InvoiceCapabilities' receivable), not the parties': a linked credit
// reverses its original's parties and keeps its finance side, so a customer credit is on the receivable side though the
// organization is its to-party (plan/ui-review-money.md MNY-UI-005). The parties' side (get#InvoiceDisplayInfo's
// isPayableInvoice) stands in when Mantle gave no answer (the user may not read the invoice). CC0 plus patent grant.

// hemp: mr-marble:outline/InvoiceRecord
const PAYABLE_STAGES = ["InvoiceIncoming", "InvoiceReceived", "InvoiceApproved", "InvoicePmtSent"]
const RECEIVABLE_STAGES = ["InvoiceInProcess", "InvoiceFinalized", "InvoiceSent", "InvoicePmtRecvd"]

// p: receivable (Mantle's side, or null), isPayableInvoice, statusFlowId (null when the flow has no transitions), statusId,
// capabilities (get#InvoiceCapabilities'). Answers {payable, flowId, stages, moves}.
function statusBar(p) {
    const payable = p.receivable == null ? !!p.isPayableInvoice : !p.receivable
    const can = p.capabilities ?? {}
    const statusId = p.statusId
    const moves = payable
        ? [
              can.canReceive ? "InvoiceReceived" : null,
              (["InvoiceIncoming", "InvoiceReceived"].includes(statusId) || can.intercompanyBill) && can.canApprove
                  ? "InvoiceApproved"
                  : null
          ]
        : [
              statusId == "InvoiceInProcess" && (can.canFinalize || (can.approvalRequired && can.canApprove))
                  ? "InvoiceFinalized"
                  : null
          ]
    return {
        payable,
        flowId: p.statusFlowId ? (payable ? "InvoicePayable" : "InvoiceReceivable") : null,
        stages: payable ? PAYABLE_STAGES : RECEIVABLE_STAGES,
        moves: moves.filter(id => id)
    }
}

;({statusBar})
