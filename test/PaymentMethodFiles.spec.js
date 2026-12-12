// A bank account's payment files (Party › Payment Method › Files) hold the payees' account numbers: Setup, which has Party, is
// denied the screen (data/ZmeMarbleErpSetupPermissionData.xml, MarbleBankFiles), every request passes Mantle's check#BankAccess
// for the bank account's organization, and a file's download, send and cancel need payment run approval in it and a file of
// the payment method on screen (template/account/PaymentMethodFiles.js). A Setup user of the bank's organization is refused the
// screen and the download; a Money user of another organization reaches no Party screen; a Full user of another organization
// passes the screen's authorization and is refused by the bank check, the download and the cancel alike; the bank's own Full
// user downloads the file but not another payment method's file named with it (BANK_FILE_UNAVAILABLE); a user of the
// bank's organization with accounting read and no payment run approval opens the list and is refused the download; the
// list's own request (actions/FileList) answers another organization's Full user no row. The Money group's path, Accounting ›
// Payments › Bank Files (the same checks, template/account/PaymentMethodFiles.xml): a Money user of the bank's organization
// finds the bank account, opens its files and downloads one; another organization's Money user does not find it and is
// refused the download and the list's own request; Setup is refused there too. A bank's lines, Accounting › Payments › Bank
// Lines (template/account/BankLines.xml): the Money user of the bank's organization adds a line and reconciles it with a
// candidate; another organization's Money user is refused the read and Setup the screen (Mantle refuses their lines,
// tested there). Artifact authorization is on.
// Run: ./moq test mr-marble --spec PaymentMethodFiles
const webroot = "component://webroot/screen/webroot.xml"
const PATH = "apps/marble/Party/PaymentMethod/PaymentMethodFiles"
const MONEY_PATH = "apps/marble/Accounting/Payment/BankFiles"
const LINES_PATH = "apps/marble/Accounting/Payment/BankLines"
const ORG_A = "SPEC_PMF_ORG_A",
    ORG_B = "SPEC_PMF_ORG_B",
    BANK = "SPEC_PMF_BANK",
    FILE = "SPEC_PMF_FILE",
    SECRET = "SPECPMF-PAYEE-000123456789",
    BANK2 = "SPEC_PMF_BANK2",
    FILE2 = "SPEC_PMF_FILE2",
    SECRET2 = "SPECPMF-PAYEE-000987654321"
const USERS = {
    SPEC_PMF_SETUP: ["MarbleErpSetup", ORG_A],
    SPEC_PMF_MONEY_B: ["MarbleErpMoney", ORG_B],
    SPEC_PMF_MONEY_A: ["MarbleErpMoney", ORG_A],
    SPEC_PMF_FULL_B: ["MarbleErpFull", ORG_B],
    SPEC_PMF_FULL_A: ["MarbleErpFull", ORG_A],
    // accounting read and the app (a spec group with ACCOUNTING_VIEW alone and the app root's ALWAYS, as Full has it), no
    // PAYMENT_RUN_APPROVE
    SPEC_PMF_READ: ["SPEC_PMF_READ", ORG_A]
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
    signIn(userId.toLowerCase())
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
        signIn("john.doe")
    }
}
const download = (userId, paymentMethodFileId = FILE) =>
    asUser(userId, PATH + "/downloadFileText", {paymentMethodId: BANK, paymentMethodFileId})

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
        }
        make("mantle.account.method.PaymentMethod", {
            paymentMethodId: BANK,
            paymentMethodTypeEnumId: "PmtBankAccount",
            ownerPartyId: ORG_A,
            currencyUomId: "USD",
            description: "Spec operating account"
        })
        make("mantle.account.method.BankAccount", {paymentMethodId: BANK, bankName: "Spec bank", nachaImmedDest: "111000025"})
        make("mantle.account.method.PaymentMethodFile", {
            paymentMethodFileId: FILE,
            paymentMethodId: BANK,
            fileDate: ec.user.nowTimestamp,
            fileText: "1 " + SECRET
        })
        make("mantle.account.method.PaymentMethod", {
            paymentMethodId: BANK2,
            paymentMethodTypeEnumId: "PmtBankAccount",
            ownerPartyId: ORG_A,
            description: "Spec payroll account"
        })
        make("mantle.account.method.PaymentMethodFile", {
            paymentMethodFileId: FILE2,
            paymentMethodId: BANK2,
            fileDate: ec.user.nowTimestamp,
            fileText: "1 " + SECRET2
        })
        make("moqui.security.UserGroup", {userGroupId: "SPEC_PMF_READ", description: "Spec: accounting read"})
        make("moqui.security.UserGroupPermission", {userGroupId: "SPEC_PMF_READ", userPermissionId: "ACCOUNTING_VIEW", fromDate: 0})
        make("moqui.security.ArtifactAuthz", {
            artifactAuthzId: "SPEC_PMF_READ_ALL",
            userGroupId: "SPEC_PMF_READ",
            artifactGroupId: "MarbleErpAll",
            authzTypeEnumId: "AUTHZT_ALWAYS",
            authzActionEnumId: "AUTHZA_ALL"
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
        // a payment run approver's actions: the generation, and each file's cancel and download
        ownScreen.output.includes("GenerateNachaFileDialog")
        ownScreen.output.includes("cancelFile") && ownScreen.output.includes("downloadFileText")
        ownDownload.errors == "" && ownDownload.output.includes(SECRET)
    }
})

feature("a file of another payment method, a reader without payment run approval and the list's own request are refused", {
    when() {
        return {
            otherFile: download("SPEC_PMF_FULL_A", FILE2),
            readerScreen: asUser("SPEC_PMF_READ", PATH, {paymentMethodId: BANK}),
            readerDownload: download("SPEC_PMF_READ"),
            listOther: asUser("SPEC_PMF_FULL_B", PATH + "/actions/FileList", {paymentMethodId: BANK}),
            listOwn: asUser("SPEC_PMF_FULL_A", PATH + "/actions/FileList", {paymentMethodId: BANK})
        }
    },
    then({otherFile, readerScreen, readerDownload, listOther, listOwn}) {
        !otherFile.output.includes(SECRET2) && otherFile.errors.includes("BANK_FILE_UNAVAILABLE")
        readerScreen.errors == "" && readerScreen.output.includes(FILE)
        !readerScreen.output.includes("GenerateNachaFileDialog")
        !readerScreen.output.includes("cancelFile") && !readerScreen.output.includes("downloadFileText")
        !readerDownload.output.includes(SECRET) && readerDownload.errors != ""
        !listOther.output.includes(FILE) && listOther.errors != ""
        listOwn.output.includes(FILE)
    }
})

feature("the Money group's path under Accounting: a Money user of the bank's organization downloads; another organization's and Setup are refused", {
    when() {
        return {
            moneyChoice: asUser("SPEC_PMF_MONEY_A", MONEY_PATH, {}),
            moneyScreen: asUser("SPEC_PMF_MONEY_A", MONEY_PATH, {paymentMethodId: BANK}),
            moneyDownload: asUser("SPEC_PMF_MONEY_A", MONEY_PATH + "/downloadFileText", {paymentMethodId: BANK, paymentMethodFileId: FILE}),
            otherMoney: asUser("SPEC_PMF_MONEY_B", MONEY_PATH + "/downloadFileText", {paymentMethodId: BANK, paymentMethodFileId: FILE}),
            otherChoice: asUser("SPEC_PMF_MONEY_B", MONEY_PATH, {}),
            otherList: asUser("SPEC_PMF_MONEY_B", MONEY_PATH + "/actions/FileList", {paymentMethodId: BANK}),
            setupScreen: asUser("SPEC_PMF_SETUP", MONEY_PATH, {paymentMethodId: BANK}),
            setupDownload: asUser("SPEC_PMF_SETUP", MONEY_PATH + "/downloadFileText", {paymentMethodId: BANK, paymentMethodFileId: FILE})
        }
    },
    then({moneyChoice, moneyScreen, moneyDownload, otherMoney, otherChoice, otherList, setupScreen, setupDownload}) {
        moneyChoice.errors == "" && moneyChoice.output.includes("Spec operating account")
        moneyScreen.errors == "" && moneyScreen.output.includes(FILE)
        moneyDownload.errors == "" && moneyDownload.output.includes(SECRET)
        !otherMoney.output.includes(SECRET) && otherMoney.errors != ""
        otherChoice.errors == "" && !otherChoice.output.includes("Spec operating account")
        !otherList.output.includes(FILE) && otherList.errors != ""
        !setupScreen.output.includes(FILE) && setupScreen.errors.includes("not authorized")
        !setupDownload.output.includes(SECRET) && setupDownload.errors.includes("not authorized")
    }
})

// A bank's lines are Money's to reconcile (BANK_RECONCILE), under Accounting › Payments › Bank Lines (the template of Party ›
// Payment Method › Transactions); Mantle refuses a person's line without bank reconciliation in the bank's organization. A
// statement file is imported with a review (§6.11 C): review#StatementImport with its column mapping, the review on the
// screen's one render, then commit#StatementImport
feature(
    "a bank's lines under Accounting: a Money user of the bank's organization adds and reconciles one, imports a statement after its review; another organization's and Setup are refused",
    {
        when() {
            make("mantle.account.payment.Payment", {
                paymentId: "SPEC_PMF_RECEIPT",
                paymentTypeEnumId: "PtInvoicePayment",
                fromPartyId: ORG_B,
                toPartyId: ORG_A,
                toPaymentMethodId: BANK,
                statusId: "PmntDelivered",
                amount: 75,
                amountUomId: "USD",
                effectiveDate: ec.user.nowTimestamp
            })
            const line = (fitId, transAmount) => ({
                paymentMethodId: BANK,
                fitId,
                transType: "PMTT_CREDIT",
                transAmount,
                postedDate: ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd HH:mm")
            })
            const added = asUser("SPEC_PMF_MONEY_A", LINES_PATH + "/createPaymentMethodTrans", line("SPEC-PMF-L1", "75"), "post")
            const candidates = asUser("SPEC_PMF_MONEY_A", LINES_PATH + "/bankLineCandidates", {
                paymentMethodId: BANK,
                fitId: "SPEC-PMF-L1"
            })
            const candidate = (JSON.parse(candidates.output || "[]")[0] || {}).value
            const reconciled = asUser(
                "SPEC_PMF_MONEY_A",
                LINES_PATH + "/reconcileLine",
                {paymentMethodId: BANK, fitId: "SPEC-PMF-L1", candidate},
                "post"
            )
            const bankLine = fitId =>
                system(() =>
                    ec.entity
                        .find("mantle.account.method.PaymentMethodTrans")
                        .condition({paymentMethodId: BANK, fitId})
                        .useCache(false)
                        .one()
                )
            // a CSV statement, its columns named: reviewed (nothing stored as a line), shown, then committed
            const day = ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")
            const reviewed = asUser(
                "SPEC_PMF_MONEY_A",
                LINES_PATH + "/reviewStatementImport",
                {
                    paymentMethodId: BANK,
                    formatEnumId: "SifCsv",
                    statementText: "Posted,Value,Text\n" + day + ",12.50,Spec statement deposit\n" + day + ",oops,Spec bad row\n",
                    dateColumn: "Posted",
                    amountColumn: "Value",
                    descriptionColumn: "Text",
                    hasHeader: "Y"
                },
                "post"
            )
            const statementImport = system(() =>
                ec.entity.find("mantle.account.method.StatementImport").condition("paymentMethodId", BANK).useCache(false).one()
            )
            const statementLines = () =>
                system(() =>
                    ec.entity
                        .find("mantle.account.method.PaymentMethodTrans")
                        .condition({paymentMethodId: BANK, transName: "Spec statement deposit"})
                        .useCache(false)
                        .count()
                )
            const beforeCommit = statementLines()
            const screen = asUser("SPEC_PMF_MONEY_A", LINES_PATH, {
                paymentMethodId: BANK,
                statementImportId: statementImport?.statementImportId
            })
            const committed = asUser(
                "SPEC_PMF_MONEY_A",
                LINES_PATH + "/commitStatementImport",
                {paymentMethodId: BANK, statementImportId: statementImport?.statementImportId},
                "post"
            )
            return {
                screen,
                reviewed,
                statementImport,
                beforeCommit,
                committed,
                afterCommit: statementLines(),
                added,
                candidate,
                reconciled,
                // another organization's Money user: the read-only candidates request (the read check runs on every request)
                otherCandidates: asUser("SPEC_PMF_MONEY_B", LINES_PATH + "/bankLineCandidates", {
                    paymentMethodId: BANK,
                    fitId: "SPEC-PMF-L1"
                }),
                // Setup has no Accounting: the screen is not permitted (Mantle refuses its lines, tested there)
                setupPermitted: (() => {
                    signIn("spec_pmf_setup")
                    const wasDisabled = ec.artifactExecution.authzDisabled()
                    ec.artifactExecution.enableAuthz()
                    try {
                        return ec.artifactExecution.isPermitted(
                            "component://mr-marble/screen/SimpleScreens/Accounting/Payment/BankLines.xml",
                            "AT_XML_SCREEN",
                            "AUTHZA_VIEW"
                        )
                    } finally {
                        if (wasDisabled) ec.artifactExecution.disableAuthz()
                        signIn("john.doe")
                    }
                })(),
                first: bankLine("SPEC-PMF-L1")
            }
        },
        then({screen, reviewed, statementImport, beforeCommit, committed, afterCommit, added, candidate, reconciled, otherCandidates,
            setupPermitted, first}) {
            screen.errors == "" && screen.output.includes("Spec operating account")
            reviewed.errors == "" && statementImport?.newCount == 1 && statementImport?.rejectedCount == 1 && beforeCommit == 0
            screen.output.includes("Statement import " + statementImport?.statementImportId) && screen.output.includes("Commit 1 new lines")
            screen.output.includes("Spec statement deposit") && screen.output.includes("Rejected")
            committed.errors == "" && afterCommit == 1
            added.errors == ""
            !!candidate
            reconciled.errors == ""
            first?.paymentId == "SPEC_PMF_RECEIPT"
            otherCandidates.errors != "" && !otherCandidates.output.includes("SPEC_PMF_RECEIPT")
            !setupPermitted
        }
    }
)
