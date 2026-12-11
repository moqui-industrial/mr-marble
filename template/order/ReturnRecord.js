// Edit Return's helpers (screen/SimpleScreens/Return; plan/MR-Upgrade.md §6.4): which of Mantle's services a return's writes
// go through, the operation keys of its writes, and the RMA mail's recipients and senders. The rules are Mantle's: these only
// choose the service and fill the choices it checks again.
const isInternal = partyId =>
    !!partyId && !!ec.entity.find("mantle.party.PartyRole").condition({partyId, roleTypeId: "OrgInternal"}).useCache(true).one()

// A customer return (Mantle's ReturnPolicyServices): an internal organization's return from a customer that is not one.
function customerReturn(header) {
    return !!header && isInternal(header.vendorPartyId) && !isInternal(header.customerPartyId)
}
// Whether a customer return's lines are entered through save#ReturnItem: while it is open (Created or Requested).
function policyLines(header) {
    return customerReturn(header) && ["ReturnCreated", "ReturnRequested"].includes(header.statusId)
}
// The permissions of the return's side, which its actions and lines are for (Edit Return's sideActor): a customer return's
// RETURN_AUTHORIZE or SUPPORT_CASE_EDIT, any other's SUPPLIER_RETURN_AUTHORIZE. A header may be one not yet made (Find
// Return's New: its vendor and customer).
function sidePermissions(header) {
    return customerReturn(header) ? ["RETURN_AUTHORIZE", "SUPPORT_CASE_EDIT"] : ["SUPPLIER_RETURN_AUTHORIZE"]
}
// The refusal of a write Mantle's legacy return services take from anyone (create#Return, the item services, receive without
// shipment, the return shipment) by a user who is not of the return's side (Money and Buy open customer returns, Sell supplier
// returns), or null for one who is.
function sideRefusal(header, what) {
    const permissions = sidePermissions(header)
    if (permissions.some(permission => ec.user.hasPermission(permission))) return null
    return `PERMISSION_DENIED: ${permissions.join(" or ")} is required to ${what}`
}
// The operation key of one write of a render, at most 40 characters as Mantle's operations take (the finds' and Edit
// Invoice's, AccountQueues.rowOperationKey): a second submit of the same form answers the first result.
function operationKey(prefix, renderKey, returnId, action) {
    return ec.resource
        .script("component://mr-marble/template/account/AccountQueues.js")
        .rowOperationKey(prefix, renderKey, returnId, action)
}
// A status action of Find Return's selection on one return, through the service Edit Return calls for it: a customer return
// is requested through submit#CustomerReturn (its policy evaluated), authorized through authorize#Return (an exception or a
// manual review is refused there, the return named) and cancelled through cancel#CustomerReturn; a supplier return is
// authorized through authorize#SupplierReturn. Null keeps the list's own service.
function selectionCall(action, header, renderKey) {
    const returnId = header.returnId
    if (customerReturn(header)) {
        if (action === "request")
            return {
                service: "mantle.order.ReturnPolicyServices.submit#CustomerReturn",
                parameters: {returnId, operationKey: operationKey("rq:", renderKey, returnId, "request")}
            }
        // a manual review (no return policy) is authorized with a reason, which a selection does not ask for
        if (action === "approve" && header.manualReview === "Y")
            return {refused: "it has no return policy and needs a reason: authorize it on Edit Return"}
        if (action === "approve")
            return {
                service: "mantle.order.ReturnPolicyServices.authorize#Return",
                parameters: {returnId, operationKey: operationKey("ra:", renderKey, returnId, "authorize")}
            }
        if (action === "cancel")
            return {service: "mantle.order.ReturnPolicyServices.cancel#CustomerReturn", parameters: {returnId}}
    } else if (action === "approve" && isInternal(header.customerPartyId) && !isInternal(header.vendorPartyId)) {
        return {service: "mantle.order.ReturnServices.authorize#SupplierReturn", parameters: {returnId}}
    }
    return null
}
// The addresses an RMA may go to (Mantle's check, OrderConfirmations.js allowedRecipients: the customer's and its contacts').
function recipientOptions(customerPartyId) {
    const allowed = ec.resource
        .script("component://mr-mantle/service/mantle/order/OrderConfirmations.js")
        .allowedRecipients([customerPartyId])
    return Array.from(allowed.keys()).map(address => ({value: address, label: address}))
}
// The mail accounts the user may send from.
function senderOptions() {
    try {
        const access = ec.service.sync().name("org.moqui.mail.EmailClientServices.get#EmailAccountAccess").call() || {}
        return Array.from(access.accountList || [])
            .filter(account => account.canSend)
            .map(account => ({value: account.emailAccountId, label: account.accountName || account.emailAddress}))
    } catch (error) {
        ec.logger.warn("Edit Return sender accounts: " + error.message)
        return []
    }
}

;({customerReturn, policyLines, sidePermissions, sideRefusal, operationKey, selectionCall, recipientOptions, senderOptions})
