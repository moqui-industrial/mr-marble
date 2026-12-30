// A record's file downloads (the downloadContent transitions; template/basic/RecordContent.js): the content is found by the
// parent's id and its own together, and the parent as the user. On Edit Party and Edit Invoice, as a MarbleErpFull user of
// one organization with artifact authorization on: another record's content named with the user's own record is refused
// (CONTENT_UNAVAILABLE), another organization's record with its own content is refused (RECORD_UNAVAILABLE), a request with no
// parent id is refused (400, a required parameter), and the user's own record's content downloads. The file of a work
// effort that is no task (an event here; a production run or a project the same) is refused through Task Summary, and
// another organization's bank account documents are refused while the user's own organization's download.
// A purchase order's issued document and its supplier's quote, which show prices, are read by a buyer (MarbleErpBuy) and not by a
// seller (MarbleErpSell), who reads the order's other files.
// Run: ./moq test mr-marble --spec RecordContent
const webroot = "component://webroot/screen/webroot.xml"
const ORG_A = "SPEC_RCT_ORG_A",
    ORG_B = "SPEC_RCT_ORG_B",
    USER = "SPEC_RCT_FULL",
    // a user of the organization by group
    USERS = {MarbleErpFull: USER, MarbleErpBuy: "SPEC_RCT_BUY", MarbleErpSell: "SPEC_RCT_SELL"}
// a file every runtime has, whose text the download answers
const LOCATION = "component://mr-marble/LICENSE.md"
// the files of a purchase order by content id: one a user added has no type
const ORDER_FILES = {SPEC_RCT_ISSUED: "OctPurchaseOrderIssued", SPEC_RCT_QUOTE: "OctSupplierQuote", SPEC_RCT_ADDED: null}

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => system(() => ec.service.sync().name("create#" + entity).parameters(values).call())
function download(path, parameters, userId = USER) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
        const result = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/" + path, parameters, null)
        const errors = Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        return {errors, output: String(result.output || "")}
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
const served = result => result.output.includes("CC0")

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        for (const org of [ORG_A, ORG_B]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
            // a customer of each organization, with a file
            make("mantle.party.Party", {partyId: org + "_CUST", partyTypeEnumId: "PtyOrganization", ownerPartyId: org})
            make("mantle.party.Organization", {partyId: org + "_CUST", organizationName: "Spec customer of " + org})
            make("mantle.party.PartyContent", {partyContentId: org + "_PC", partyId: org + "_CUST", contentLocation: LOCATION})
            // an invoice of each organization, with a file
            make("mantle.account.invoice.Invoice", {
                invoiceId: org + "_INV",
                invoiceTypeEnumId: "InvoiceSales",
                fromPartyId: org,
                toPartyId: org + "_CUST",
                statusId: "InvoiceInProcess",
                currencyUomId: "USD",
                invoiceDate: ec.user.nowTimestamp
            })
            make("mantle.record.RecordContent", {recordContentId: org + "_IC", recordEntityName: "mantle.account.invoice.Invoice",
                recordId: org + "_INV", contentLocation: LOCATION})
            // a bank account of each organization, with a document
            make("mantle.account.method.PaymentMethod", {paymentMethodId: org + "_BANK", paymentMethodTypeEnumId: "PmtBankAccount", ownerPartyId: org})
            const path = "dbresource://mantle/content/paymentMethod/" + org + "_BANK/content_" + org + "_PMC/license.txt"
            system(() => ec.resource.getLocationReference(path).putText("CC0"))
            make("mantle.record.RecordContent", {
                recordEntityName:"mantle.account.method.PaymentMethod",
                recordContentId: org + "_PMC",
                recordId: org + "_BANK",
                contentLocation: path
            })
        }
        // an event (a work effort that is no task, as a production run or a project is not) with a file
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RCT_RUN", workEffortTypeEnumId: "WetEvent", workEffortName: "Spec event"})
        make("mantle.work.effort.WorkEffortContent", {workEffortContentId: "SPEC_RCT_RUN_C", workEffortId: "SPEC_RCT_RUN", contentLocation: LOCATION})
        for (const [userGroupId, userId] of Object.entries(USERS)) {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userGroupId})
            make("moqui.security.UserAccount", {
                userId,
                username: userId.toLowerCase(),
                partyId: userId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: 0})
            make("mantle.party.PartyRelationship", {
                fromPartyId: userId,
                toPartyId: ORG_A,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        }
        // a purchase order of the user's organization with its issued document, the supplier's quote and a file added to it
        make("mantle.order.OrderHeader", {orderId: "SPEC_RCT_PO", statusId: "OrderOpen", currencyUomId: "USD"})
        make("mantle.order.OrderPart", {orderId: "SPEC_RCT_PO", orderPartSeqId: "01", vendorPartyId: ORG_A + "_CUST", customerPartyId: ORG_A})
        for (const [orderContentId, orderContentTypeEnumId] of Object.entries(ORDER_FILES))
            make("mantle.order.OrderContent", {orderContentId, orderId: "SPEC_RCT_PO", orderContentTypeEnumId, contentLocation: LOCATION})
    }
})

feature("a party's and an invoice's files: only the content of a record the user sees, named with that record", {
    when() {
        const party = "Party/EditParty/downloadContent",
            invoice = "Accounting/Invoice/EditInvoice/downloadContent"
        return {
            partyOwn: download(party, {partyId: ORG_A + "_CUST", partyContentId: ORG_A + "_PC"}),
            partyOtherContent: download(party, {partyId: ORG_A + "_CUST", partyContentId: ORG_B + "_PC"}),
            partyOtherRecord: download(party, {partyId: ORG_B + "_CUST", partyContentId: ORG_B + "_PC"}),
            partyNoParent: download(party, {partyContentId: ORG_B + "_PC"}),
            invoiceOwn: download(invoice, {invoiceId: ORG_A + "_INV", invoiceContentId: ORG_A + "_IC"}),
            invoiceOtherContent: download(invoice, {invoiceId: ORG_A + "_INV", invoiceContentId: ORG_B + "_IC"}),
            invoiceOtherRecord: download(invoice, {invoiceId: ORG_B + "_INV", invoiceContentId: ORG_B + "_IC"})
        }
    },
    then(r) {
        served(r.partyOwn) && r.partyOwn.errors == ""
        !served(r.partyOtherContent) && r.partyOtherContent.errors.includes("CONTENT_UNAVAILABLE")
        !served(r.partyOtherRecord) && r.partyOtherRecord.errors.includes("Party not found")
        // the parent id is a required parameter: the transition answers 400 before its actions
        !served(r.partyNoParent) && r.partyNoParent.output.includes("Missing required parameter partyId")
        served(r.invoiceOwn) && r.invoiceOwn.errors == ""
        !served(r.invoiceOtherContent) && r.invoiceOtherContent.errors.includes("CONTENT_UNAVAILABLE")
        !served(r.invoiceOtherRecord) && r.invoiceOtherRecord.errors.includes("Invoice not found")
    }
})

feature("a purchase order's issued document and its supplier's quote are read by who sees their prices", {
    when() {
        const read = userId => Object.keys(ORDER_FILES).map(orderContentId => {
            const answer = download("Order/OrderDetail/downloadContent", {orderId: "SPEC_RCT_PO", orderContentId}, userId)
            return served(answer) ? "read" : /CONTENT_UNAVAILABLE/.test(answer.errors) ? "not available" : answer.errors
        })
        return {buyer: read(USERS.MarbleErpBuy), seller: read(USERS.MarbleErpSell)}
    },
    then({buyer, seller}) {
        buyer == ["read", "read", "read"]
        seller == ["not available", "not available", "read"]
    }
})

feature("a task's files are a task's only; a bank account's documents are its own organization's", {
    when() {
        const bank = "Party/PaymentMethod/EditPaymentMethod/downloadContent"
        return {
            runAsTask: download("Task/TaskSummary/downloadContent", {workEffortId: "SPEC_RCT_RUN", workEffortContentId: "SPEC_RCT_RUN_C"}),
            bankOwn: download(bank, {paymentMethodId: ORG_A + "_BANK", paymentMethodContentId: ORG_A + "_PMC"}),
            bankOther: download(bank, {paymentMethodId: ORG_B + "_BANK", paymentMethodContentId: ORG_B + "_PMC"})
        }
    },
    then(r) {
        !served(r.runAsTask) && r.runAsTask.errors.includes("RECORD_UNAVAILABLE")
        served(r.bankOwn) && r.bankOwn.errors == ""
        !served(r.bankOther) && r.bankOther.errors.includes("RECORD_UNAVAILABLE")
    }
})
