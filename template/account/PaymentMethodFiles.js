// Party › Payment Method › Files (screen/SimpleScreens/Party/PaymentMethod/PaymentMethodFiles.xml): a bank file's own
// actions (send to the bank, cancel, download) act only on a file of the payment method on screen, and only for a payment
// run approver of its organization (Mantle's check#BankAccess with runApprove, the authority generating a file needs). A
// file holds the payees' account numbers. Mantle's produce#PaymentMethodFileSystemMessage and cancel#PaymentMethodFile check
// the same authority themselves (Big-Reviews1 C1-10); the check here also holds the file to the payment method on screen.
// hemp: mr-marble:outline/BankAccounts
function refused(reason, message) {
    const error = new Error(reason + ": " + message)
    error.reason = reason
    error.moquiRefusal = true
    throw error
}
// The screen's reads, every request: the bank account is an internal organization's the user works in, and the user has
// bank or accounting read authority (check#BankAccess read); else a refusal, thrown so nothing after it runs. Returns what
// the user may do with the bank account (canRunApprove: a file's own actions).
function requireRead(paymentMethodId) {
    if (!paymentMethodId) refused("BANK_UNAVAILABLE", "The bank account is not available")
    const access = ec.service
        .sync()
        .name("mantle.account.ReconciliationServices.check#BankAccess")
        .parameters({paymentMethodId, need: "read"})
        .call()
    if (ec.message.hasError()) refused("PERMISSION_DENIED", "The payment method's files are not available")
    return access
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

// The bank accounts of internal organizations the user may read the bank lines of (check#BankAccess read), for Bank Files'
// and Bank Lines' choice of an account: each with its organization's name and its count of the entity given (its files,
// its lines).
function bankAccountChoices(countEntity) {
    const choices = []
    const methods = ec.entity
        .find("mantle.account.method.PaymentMethod")
        .condition("paymentMethodTypeEnumId", "PmtBankAccount")
        .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
        .orderBy("ownerPartyId,description")
        .list()
    const internal = new Set(
        Array.from(
            ec.entity
                .find("mantle.party.PartyRole")
                .condition("roleTypeId", "OrgInternal")
                .selectField("partyId")
                .useCache(true)
                .list()
        ).map(row => row.partyId)
    )
    for (const method of Array.from(methods)) {
        if (!method.ownerPartyId || !internal.has(method.ownerPartyId)) continue
        ec.message.pushErrors()
        let allowed = false
        try {
            ec.service
                .sync()
                .name("mantle.account.ReconciliationServices.check#BankAccess")
                .parameters({paymentMethodId: method.paymentMethodId, need: "read"})
                .call()
            allowed = !ec.message.hasError()
        } catch (err) {
            allowed = false
        } finally {
            ec.message.clearErrors()
            ec.message.popErrors()
        }
        if (!allowed) continue
        const owner = ec.entity.find("mantle.party.PartyDetail").condition("partyId", method.ownerPartyId).useCache(true).one()
        choices.push({
            paymentMethodId: method.paymentMethodId,
            description: method.description || method.paymentMethodId,
            ownerText: owner ? ec.resource.expand("PartyNameTemplate", "", owner) : method.ownerPartyId,
            count: ec.entity.find(countEntity).condition("paymentMethodId", method.paymentMethodId).count()
        })
    }
    return choices
}

;({requireRead, fileOf, bankAccountChoices})
