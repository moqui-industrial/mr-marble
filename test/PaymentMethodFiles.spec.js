// A bank account's payment files (Party › Payment Method › Files) hold the payees' account numbers: Setup, which has Party, is
// denied the screen (data/ZmeMarbleErpSetupPermissionData.xml, MarbleBankFiles), every request passes Mantle's check#BankAccess
// for the bank account's organization, and a file's download, send and cancel need payment run approval in it and a file of
// the payment method on screen (template/account/PaymentMethodFiles.js). A Setup user of the bank's organization is refused the
// screen and the download; a Money user of another organization reaches no Party screen; a Full user of another organization
// passes the screen's authorization and is refused by the bank check, the download and the cancel alike; the bank's own Full
// user downloads the file. Artifact authorization is on.
// Run: ./moq test mr-marble --spec PaymentMethodFiles
const webroot = "component://webroot/screen/webroot.xml"
const PATH = "apps/marble/Party/PaymentMethod/PaymentMethodFiles"
const ORG_A = "SPEC_PMF_ORG_A",
    ORG_B = "SPEC_PMF_ORG_B",
    BANK = "SPEC_PMF_BANK",
    FILE = "SPEC_PMF_FILE",
    SECRET = "SPECPMF-PAYEE-000123456789"
const USERS = {
    SPEC_PMF_SETUP: ["MarbleErpSetup", ORG_A],
    SPEC_PMF_MONEY_B: ["MarbleErpMoney", ORG_B],
    SPEC_PMF_FULL_B: ["MarbleErpFull", ORG_B],
    SPEC_PMF_FULL_A: ["MarbleErpFull", ORG_A]
}

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => system(() => ec.service.sync().name("create#" + entity).parameters(values).call())
// the screen or one of its transitions as the user, with artifact authorization on
function asUser(userId, path, parameters, method = null) {
    login(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
        const result = ec.screen.makeTest().rootScreen(webroot).renderMode("html").render(path, parameters, method)
        const errors = Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        return {status: result.status, errors, output: String(result.output || "")}
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
    }
}
const download = userId => asUser(userId, PATH + "/downloadFileText", {paymentMethodId: BANK, paymentMethodFileId: FILE})

spec({
    setupSpec() {
        login("john.doe")
        for (const org of [ORG_A, ORG_B]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
        }
        make("mantle.account.method.PaymentMethod", {
            paymentMethodId: BANK,
            paymentMethodTypeEnumId: "PmtBankAccount",
            ownerPartyId: ORG_A,
            description: "Spec operating account"
        })
        make("mantle.account.method.PaymentMethodFile", {
            paymentMethodFileId: FILE,
            paymentMethodId: BANK,
            fileDate: ec.user.nowTimestamp,
            fileText: "1 " + SECRET
        })
        for (const [userId, [userGroupId, org]] of Object.entries(USERS)) {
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
                toPartyId: org,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        }
    }
})

feature("a bank's payment files: Setup and another organization's users are refused, the bank's own Full user downloads", {
    when() {
        return {
            setupScreen: asUser("SPEC_PMF_SETUP", PATH, {paymentMethodId: BANK}),
            setupDownload: download("SPEC_PMF_SETUP"),
            moneyDownload: download("SPEC_PMF_MONEY_B"),
            otherScreen: asUser("SPEC_PMF_FULL_B", PATH, {paymentMethodId: BANK}),
            otherDownload: download("SPEC_PMF_FULL_B"),
            otherCancel: asUser("SPEC_PMF_FULL_B", PATH + "/cancelFile", {paymentMethodId: BANK, paymentMethodFileId: FILE}, "post"),
            ownScreen: asUser("SPEC_PMF_FULL_A", PATH, {paymentMethodId: BANK}),
            ownDownload: download("SPEC_PMF_FULL_A"),
            cancelled: system(() => ec.entity.find("mantle.account.method.PaymentMethodFile").condition("paymentMethodFileId", FILE).one())
                ?.isCancelled
        }
    },
    then({setupScreen, setupDownload, moneyDownload, otherScreen, otherDownload, otherCancel, ownScreen, ownDownload, cancelled}) {
        !setupScreen.output.includes(FILE) && setupScreen.errors.includes("not authorized")
        !setupDownload.output.includes(SECRET) && setupDownload.errors.includes("not authorized")
        !moneyDownload.output.includes(SECRET) && moneyDownload.errors.includes("not authorized")
        !otherScreen.output.includes(FILE) && otherScreen.errors != ""
        !otherDownload.output.includes(SECRET) && otherDownload.errors != ""
        otherCancel.errors != "" && cancelled != "Y"
        ownScreen.errors == "" && ownScreen.output.includes(FILE)
        ownDownload.errors == "" && ownDownload.output.includes(SECRET)
    }
})
