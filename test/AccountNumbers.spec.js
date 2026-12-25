// A financial account's number (its code, encrypted) in the five places Marble shows it: Edit Financial Account, the column of
// Find Financial Account that a user may add, and the statement, payment detail and check stub prints. It is whole for the
// account owner's own user and a holder of PAYMENT_NUMBER_VIEW, masked for anyone else who may see the account, for an owner
// the account was given to later, and where there is no user; the check stub has it masked for all. The list neither finds nor sorts by it. The PIN is shown nowhere. The rule is Mantle's (EntityLib.js
// accountCodeText), asked for three users; the edit page (qvt), the list (CSV and qvt) and the three prints are rendered once each, for one.
// Run: ./moq test mr-marble --spec AccountNumbers
const CODE = "GIFT-CODE-7731"
const MASKED = "•••• 7731"
const PIN = "PIN-9942"
const ORG = "SPEC_ACN_ORG"
const OWNER = "SPEC_ACN_OWNER"
const HOLDER = "SPEC_ACN_HOLDER"
const CLERK = "SPEC_ACN_CLERK"
const ACCOUNT = "SPEC_ACN_FA"
const LIST = "component://mr-marble/screen/SimpleScreens/Accounting/FinancialAccount/FindFinancialAccount.xml.form_list$FinancialAccountList"
const make = (name, fields) => ec.entity.makeValue(name).setAll(fields).create()
const account = () => ec.entity.find("mantle.account.financial.FinancialAccount").condition("finAccountId", ACCOUNT).useCache(false).one()
let paymentId

function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
// a screen of Marble's, with the user signed in
function render(path, parameters, mode, method = null) {
    const print = mode === "html-print"
    const test = ec.screen
        .makeTest()
        .rootScreen(print ? "component://mr-marble/screen/SimpleScreens.xml" : "component://webroot/screen/webroot.xml")
        .renderMode(mode)
    // a page's forms with their values
    const result = (mode === "qvt" && method == null ? test.withStaticData() : test).render(
        (print ? "" : "apps/marble/") + "Accounting/" + path,
        parameters,
        method
    )
    const errors = Array.from(result.errorMessages || []).join(" | ") + (ec.message.getErrorsString() || "")
    ec.message.clearAll()
    return {errors, output: String(result.output || "")}
}
// what a page, file or print has of the number
const shows = ({errors, output}) =>
    errors ||
    [output.includes(CODE) && "whole", output.includes(MASKED) && "masked", output.includes(PIN) && "pin"].filter(Boolean).join(" ") ||
    "nothing"
const prints = {
    statement: ["FinancialAccount/FinancialAccountStatement", () => ({finAccountId: ACCOUNT})],
    detail: ["Payment/PaymentDetail", () => ({paymentIds: paymentId})],
    stub: ["Payment/PaymentCheck", () => ({paymentIds: paymentId})]
}
const printed = name => shows(render(prints[name][0], prints[name][1](), "html-print"))

spec({
    setupSpec() {
        signIn("john.doe")
        ec.artifactExecution.disableAuthz()
        make("mantle.party.Party", {partyId: ORG, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: ORG, organizationName: "Account number spec"})
        make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
        make("moqui.screen.form.FormConfig", {formConfigId: "SPEC_ACN", description: "With Account #", formLocation: LIST})
        for (const [positionIndex, fieldName] of ["finAccountId", "finAccountCode"].entries())
            make("moqui.screen.form.FormConfigField", {formConfigId: "SPEC_ACN", fieldName, positionIndex, positionSequence: 0})
        // all three may see the organization's accounts and payments
        for (const [id, permissions] of [
            [OWNER, []],
            [HOLDER, ["PAYMENT_NUMBER_VIEW"]],
            [CLERK, []]
        ]) {
            make("mantle.party.Party", {partyId: id, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: id, firstName: "Spec", lastName: id})
            make("moqui.security.UserAccount", {userId: id, username: id, partyId: id})
            make("moqui.security.UserGroup", {userGroupId: id, description: id})
            make("moqui.security.UserGroupMember", {userGroupId: id, userId: id, fromDate: 0})
            for (const userPermissionId of ["PAYMENT_VIEW", "PAYMENT_EDIT", "ACCOUNTING_VIEW", ...permissions])
                make("moqui.security.UserGroupPermission", {userGroupId: id, userPermissionId, fromDate: 0})
            make("mantle.party.PartyRelationship", {
                partyRelationshipId: id,
                fromPartyId: id,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                fromDate: 0
            })
            make("moqui.screen.form.FormConfigUser", {formLocation: LIST, userId: id, formConfigId: "SPEC_ACN"})
        }
        make("mantle.account.financial.FinancialAccount", {
            finAccountId: ACCOUNT,
            finAccountTypeId: "GiftCard",
            statusId: "FaActive",
            finAccountName: "Spec gift",
            ownerPartyId: OWNER,
            organizationPartyId: ORG,
            currencyUomId: "USD",
            actualBalance: 45,
            finAccountCode: CODE,
            finAccountPin: PIN
        })
        paymentId = "SPEC_ACN_PMT"
        make("mantle.account.payment.Payment", {
            paymentId,
            paymentTypeEnumId: "PtInvoicePayment",
            paymentInstrumentEnumId: "PiCompanyCheck",
            statusId: "PmntPromised",
            fromPartyId: ORG,
            toPartyId: OWNER,
            amount: 5,
            amountUomId: "USD",
            effectiveDate: ec.user.nowTimestamp
        })
        make("mantle.account.financial.FinancialAccountTrans", {
            finAccountTransId: "SPEC_ACN_TX",
            finAccountId: ACCOUNT,
            finAccountTransTypeEnumId: "FattWithdraw",
            paymentId,
            amount: 5,
            transactionDate: ec.user.nowTimestamp
        })
        ec.entity.find("mantle.account.payment.Payment").condition("paymentId", paymentId).one().set("finAccountTransId", "SPEC_ACN_TX").update()
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("an account's number is whole for its owner and a holder of the permission, and masked for anyone else", {
    when() {
        const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
        const texts = [OWNER, HOLDER, CLERK].map(who => {
            signIn(who)
            return [lib.accountCodeText(account()), lib.accountCodeMasked(account())]
        })
        // the clerk's pages show what the rule gives them
        const shown = {
            edit: shows(render("FinancialAccount/EditFinancialAccount", {finAccountId: ACCOUNT, lastStandalone: "true"}, "qvt")),
            list: shows(render("FinancialAccount/FindFinancialAccount", {quickFilter: ACCOUNT, lastStandalone: "true"}, "csv")),
            ...Object.fromEntries(Object.keys(prints).map(name => [name, printed(name)]))
        }
        ec.user.logoutUser()
        return {texts, shown, noUser: lib.accountCodeText(ACCOUNT)}
    },
    then({texts, shown, noUser}) {
        texts == [[CODE, MASKED], [CODE, MASKED], [MASKED, MASKED]]
        shown == {edit: "masked", list: "masked", statement: "masked", detail: "masked", stub: "masked"}
        noUser == MASKED
    }
})

// a wrong number in the address leaves the account in the list, so the list tells nobody that a guess is right
feature("the list shows the masked number and neither finds nor sorts by a number asked for", {
    when() {
        signIn(CLERK)
        const page = render(
            "FinancialAccount/FindFinancialAccount",
            {finAccountId: ACCOUNT, finAccountCode: "NOT-THE-CODE", orderByField: "finAccountCode", lastStandalone: "true"},
            "qvt"
        )
        return {shown: shows(page)}
    },
    then({shown}) {
        shown == "masked"
    }
})

feature("saving the page as someone who sees the number masked keeps the number", {
    when() {
        signIn(CLERK)
        const saved = render(
            "FinancialAccount/EditFinancialAccount/updateFinancialAccount",
            {finAccountId: ACCOUNT, lastUpdatedStamp: String(Number(account().lastUpdatedStamp)), finAccountName: "Spec gift 2"},
            "qvt",
            "post"
        )
        const {finAccountName, finAccountCode} = account()
        return {errors: saved.errors, stored: [finAccountName, finAccountCode]}
    },
    then({errors, stored}) {
        errors == ""
        stored == ["Spec gift 2", CODE]
    }
})

feature("an owner the account is given to needs the permission to see its number, and anyone who edits the account may give it", {
    when() {
        const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
        const give = ownerPartyId => {
            signIn(CLERK)
            const {errors} = render(
                "FinancialAccount/EditFinancialAccount/updateFinancialAccount",
                {finAccountId: ACCOUNT, lastUpdatedStamp: String(Number(account().lastUpdatedStamp)), ownerPartyId},
                "qvt",
                "post"
            )
            return [
                errors,
                ...[OWNER, HOLDER, CLERK].map(who => {
                    signIn(who)
                    return lib.accountCodeText(account())
                })
            ]
        }
        return {same: give(OWNER), given: give(CLERK), back: give(OWNER)}
    },
    then({same, given, back}) {
        same == ["", CODE, CODE, MASKED]
        given == ["", MASKED, CODE, MASKED]
        back == ["", MASKED, CODE, MASKED]
    }
})
