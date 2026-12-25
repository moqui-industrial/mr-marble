// Party › Payment Methods (screen/SimpleScreens/Party/EditParty.xml, its UpdatePaymentMethodInfo dialog with
// template/party/PartyForms.xml#PaymentMethodInfo): the list and the edit form show a bank account's number masked, for a holder of
// PAYMENT_NUMBER_VIEW too (john.doe holds it through ADMIN), and the form's input is for a new one (mr-moqui
// plans/archive/Security-Review-Low.md SEC-BAP-04; ASVS 14.2.6). The whole number is a dialog of its own (PaymentMethodNumber),
// after a recent sign-in; who may open it is Mantle's rule, tested in Mantle PaymentMethodServices.
// Run: ./moq test mr-marble --spec PaymentMethodForm
const webroot = "component://webroot/screen/webroot.xml"
const PARTY = "CustJqp"
let bankId

spec({
    setupSpec() {
        login("john.doe")
        const already = ec.artifactExecution.disableAuthz()
        try {
            bankId = ec.service.sync().name("mantle.account.PaymentMethodServices.create#BankAccount").parameters({ ownerPartyId: PARTY,
                bankName: "Spec Form Bank", routingNumber: "021000021", accountNumber: "000246813579", typeEnumId: "BatChecking" })
                .call().paymentMethodId
        } finally { if (!already) ec.artifactExecution.enableAuthz() }
    },
    cleanupSpec() {
        const already = ec.artifactExecution.disableAuthz()
        try {
            ec.service.sync().name("mantle.account.PaymentMethodServices.delete#PaymentMethod").parameters({ paymentMethodId: bankId }).call()
        } finally { if (!already) ec.artifactExecution.enableAuthz() }
    },
})

feature(
    "the edit form of a bank account and the party's list show its number masked, and a dialog has it whole after a recent sign-in",
    {
        when() {
            const form = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .render("apps/marble/Party/EditParty/UpdatePaymentMethodInfo", {partyId: PARTY, paymentMethodId: bankId}, "get")
            const page = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/Party/EditParty", {partyId: PARTY}, "get")
            const dialog = minutes => {
                signedInAgo(minutes)
                const {errorMessages, output} = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("html")
                    .render(
                        "apps/marble/Party/PaymentMethodNumber",
                        {partyId: PARTY, paymentMethodId: bankId, dialogId: "D"},
                        "get"
                    )
                return [errorMessages.length, output.includes("000246813579"), output.includes("Show the number")]
            }
            return {form, page, stale: dialog(6), recent: dialog(1)}
        },
        then({form, page, stale, recent}) {
            form.errorMessages.length == 0
            form.output.includes("•••• 3579") && !form.output.includes("000246813579")
            page.output.includes("PaymentMethodNumber")
            stale == [0, false, true]
            recent == [0, true, false]
            page.errorMessages.length == 0
            page.output.includes("•••• 3579")
            !page.output.includes("000246813579")
        }
    }
)

// mr-moqui docs/security/Recent-Auth.md, "Money": the rule is Mantle's, on the entity, so the form's own transition meets it
feature("saving a bank account asks for a recent sign-in, and a card's form does not", {
    when() {
        const save = (minutes, parameters) => {
            login("john.doe")
            signedInAgo(minutes)
            const sent = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/Party/EditParty/UpdatePaymentMethodInfo/storePaymentMethodInfo",
                Object.assign({ partyId: PARTY }, parameters), "post")
            ec.message.clearErrors()
            return Array.from(sent.errorMessages || []).join(" ").includes("Confirm it is you")
        }
        const bank = { paymentMethodTypeEnumId: "PmtBankAccount", description: "Asked bank", bankName: "Spec Asked Bank", routingNumber: "021000021",
            accountNumber: "0246813580", typeEnumId: "BatChecking" }
        const rows = () => Array.from(ec.entity.find("mantle.account.method.PaymentMethod").condition({ ownerPartyId: PARTY })
            .disableAuthz().list()).filter(row => String(row.description || "").startsWith("Asked "))
        const asked = save(6, bank), none = rows().length
        const confirmed = save(1, bank), made = rows().length
        const card = save(6, { paymentMethodTypeEnumId: "PmtCreditCard", description: "Asked card", creditCardTypeEnumId: "CctVisa", cardNumber: "4111111111111111",
            expireMonth: "12", expireYear: String(new Date().getUTCFullYear() + 2), firstNameOnAccount: "Joe", lastNameOnAccount: "Public", address1: "1 Card St",
            city: "Orem", stateProvinceGeoId: "USA_UT", postalCode: "84057", countryGeoId: "USA" })
        const all = rows()
        const already = ec.artifactExecution.disableAuthz()
        try {
            for (const { paymentMethodId } of all) ec.service.sync().name("mantle.account.PaymentMethodServices.delete#PaymentMethod").parameters({ paymentMethodId }).call()
        } finally { if (!already) ec.artifactExecution.enableAuthz() }
        const form = type => ec.screen.makeTest().rootScreen(webroot).renderMode("html")
            .render("apps/marble/Party/EditParty/UpdatePaymentMethodInfo", { partyId: PARTY, paymentMethodTypeEnumId: type }, "get").output.includes("data-recent-auth")
        return { asked, none, confirmed, made, card, all: all.length, forms: ["PmtBankAccount", "PmtCreditCard"].map(form) }
    },
    then({ asked, none, confirmed, made, card, all, forms }) {
        asked && none == 0
        !confirmed && made == 1
        !card && all == 2
        forms == [true, false]
    },
})
