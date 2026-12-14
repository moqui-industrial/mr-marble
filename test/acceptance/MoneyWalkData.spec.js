// The data of the money walks (acceptance/client/MoneyBillWalk and MoneySettlementWalk, plan/impl-money.md): an organization
// of its own with Mantle's accounting setup (mr-mantle's settlement fixtures) and two Marble ERP Money users who are its
// agents: walk.money.clerk enters bills and applies payments, walk.money.approver approves the clerk's bills (a bill's maker
// does not approve it). For each walk, the browser's (B) and the terminal's (T), a counterparty of its own (customer and
// supplier, WALK_MNY_PARTY_B and _T) with a bill to start from, and a delivered payment of 150 with two invoices of 100 to
// apply it to.
// The client suite's server runs it (acceptance/client/suite.js); it is also a server acceptance spec of its own.
// Run: ./moq accept mr-marble --spec MoneyWalkData
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const PREFIX = "WALK_MNY"
const USERS = {clerk: "walk.money.clerk", approver: "walk.money.approver"}
let f

function walkUser(username) {
    const id = PREFIX + "_" + username.split(".").pop().toUpperCase()
    const call = settle().call
    call("create#mantle.party.Party", {partyId: id, partyTypeEnumId: "PtyPerson"})
    call("create#mantle.party.Person", {partyId: id, firstName: "Walk", lastName: username.split(".").pop()})
    call("create#moqui.security.UserAccount", {
        userId: id,
        username,
        partyId: id,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA",
        timeZone: "America/Chicago"
    })
    call("create#moqui.security.UserGroupMember", {userId: id, userGroupId: "MarbleErpMoney", fromDate: 0})
    call("create#mantle.party.PartyRelationship", {
        fromPartyId: id,
        toPartyId: f.org,
        relationshipTypeEnumId: "PrtAgent",
        fromDate: 0
    })
    return id
}

// a customer's delivered payment with an ID the walks name: made as Mantle's create#Payment makes it (Promised, then
// Delivered through update#Payment, whose SECA posts it)
function walkPayment(paymentId, partyId, amount) {
    const call = settle().call
    call("create#mantle.account.payment.Payment", {
        paymentId,
        fromPartyId: partyId,
        toPartyId: f.org,
        paymentTypeEnumId: "PtInvoicePayment",
        paymentInstrumentEnumId: "PiCompanyCheck",
        amount,
        amountUomId: "USD",
        statusId: "PmntPromised",
        effectiveDate: f.timestamp
    })
    const payment = ec.entity.fastFindOne("mantle.account.payment.Payment", false, false, paymentId)
    call("update#mantle.account.payment.Payment", {paymentId, lastUpdatedStamp: payment.lastUpdatedStamp, statusId: "PmntDelivered"})
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        f = settle().fixtures(PREFIX)
        walkUser(USERS.clerk)
        walkUser(USERS.approver)
        for (const walk of ["B", "T"]) {
            const party = PREFIX + "_PARTY_" + walk
            const call = settle().call
            call("create#mantle.party.Party", {partyId: party, partyTypeEnumId: "PtyOrganization"})
            call("create#mantle.party.Organization", {partyId: party, organizationName: "Walk " + walk + " Trading"})
            call("create#mantle.party.PartyRole", {partyId: party, roleTypeId: "Customer"})
            call("create#mantle.party.PartyRole", {partyId: party, roleTypeId: "Supplier"})
            const w = Object.assign({}, f, {customer: party})
            settle().invoice(w, "60", "payable", {invoiceId: PREFIX + "_BILL0_" + walk, referenceNumber: "WALK-0-" + walk})
            settle().invoice(w, "100", "receivable", {invoiceId: PREFIX + "_INV1_" + walk})
            settle().invoice(w, "100", "receivable", {invoiceId: PREFIX + "_INV2_" + walk})
            walkPayment(PREFIX + "_PAY_" + walk, party, "150")
        }
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    }
})

feature("the walks' organization, users, bills, invoices and payments are there", {
    when() {
        const lib = settle().lib
        return {
            members: lib
                .rows("moqui.security.UserGroupMember", {userGroupId: "MarbleErpMoney"})
                .filter(row => row.userId.startsWith(PREFIX)).length,
            invoices: ["B", "T"].map(walk => lib.one(lib.invoiceEntity, {invoiceId: PREFIX + "_INV2_" + walk})?.statusId),
            payments: ["B", "T"].map(
                walk => lib.one("mantle.account.payment.Payment", {paymentId: PREFIX + "_PAY_" + walk})?.statusId
            )
        }
    },
    then({members, invoices, payments}) {
        members == 2
        invoices.join() == "InvoiceFinalized,InvoiceFinalized"
        payments.join() == "PmntDelivered,PmntDelivered"
    }
})
