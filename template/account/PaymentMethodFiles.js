// Party › Payment Method › Files (screen/SimpleScreens/Party/PaymentMethod/PaymentMethodFiles.xml): a bank file's own
// actions (send to the bank, cancel, download) act only on a file of the payment method on screen, and only for a payment
// run approver of its organization (Mantle's check#BankAccess with runApprove, the authority generating a file needs). A
// file holds the payees' account numbers, and Mantle's produce#PaymentMethodFileSystemMessage and cancel#PaymentMethodFile
// check nothing themselves, so the check is here, before each.
function refused(reason, message) {
    const error = new Error(reason + ": " + message)
    error.reason = reason
    error.moquiRefusal = true
    throw error
}
// The screen's reads, every request: the bank account is an internal organization's the user works in, and the user has
// bank or accounting read authority (check#BankAccess read); else a refusal, thrown so nothing after it runs.
function requireRead(paymentMethodId) {
    if (!paymentMethodId) refused("BANK_UNAVAILABLE", "The bank account is not available")
    ec.service
        .sync()
        .name("mantle.account.ReconciliationServices.check#BankAccess")
        .parameters({paymentMethodId, need: "read"})
        .call()
    if (ec.message.hasError()) refused("PERMISSION_DENIED", "The payment method's files are not available")
}
// The file, when it is the payment method's and the user may act on it; else a refusal naming why.
function fileOf(paymentMethodId, paymentMethodFileId) {
    const file = paymentMethodFileId
        ? ec.entity.find("mantle.account.method.PaymentMethodFile").condition({paymentMethodFileId}).useCache(false).one()
        : null
    if (!file || !paymentMethodId || file.paymentMethodId !== paymentMethodId)
        refused("BANK_FILE_UNAVAILABLE", "The payment file is not available")
    ec.service
        .sync()
        .name("mantle.account.ReconciliationServices.check#BankAccess")
        .parameters({paymentMethodId, need: "runApprove"})
        .call()
    if (ec.message.hasError()) refused("PERMISSION_DENIED", "Payment run approval authority is required for the payment file")
    return file
}

;({requireRead, fileOf})
