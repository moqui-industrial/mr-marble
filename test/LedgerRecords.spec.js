// The ledger record screens' writes go through Mantle's rule-bearing services with the guard each names (plan/MR-Upgrade.md
// §6.1, §6.11; plan/impl-ledger.md): Edit Transaction's draft lines are store#DraftLine with the line's revision, so a
// stale line is refused, and Post is preview#Entry then post#Entry with the review the Post dialog showed; Edit Budget's
// Revise posts the revision the page showed (lastRevisionSeqId), so a revision since is refused; a period's Close dialog
// shows Mantle's checklist and the close is refused naming the check that blocks; Accounting Preferences saves through
// store#Preferences with the page's revision. The rules are Mantle's and tested there; these check the screens' wiring.
// One html render of Edit Transaction (the review in the Post dialog, no posted-ledger tool without
// ACCOUNTING_POSTED_EDIT) and one of the Close dialog. The Money user works in two organizations with none active, so a
// transition that did not post the record's own organization would be refused ORGANIZATION_REQUIRED; the records are
// made through Mantle's services in setupSpec, and the features post the screens' transitions. One html render of Find
// Journal: New Journal offers no error journal. Recalc All and Recalc Period run as the Money user, authorization on.
// Run: ./moq test mr-marble --spec LedgerRecords
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Accounting/"
let f, ledgerUser, approver, adminUser, entry, budget, period

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post") {
    signIn(username)
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        const result = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .render(base + path, parameters, method)
        const errors = ec.message.getErrorsString ? ec.message.getErrorsString() : String(result.errorMessages ?? "")
        ec.message.clearErrors()
        return {
            output: String(result.output ?? ""),
            errors: String(errors || "") + String(result.errorMessages ?? ""),
            location: String(result.header("Location") ?? "")
        }
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
        signIn("john.doe")
    }
}
const one = (entity, key) => settle().lib.one(entity, key)
const rows = (entity, key) => settle().lib.rows(entity, key)
const stamp = row => String(Number(row.lastUpdatedStamp))
const parameterOf = (location, name) =>
    decodeURIComponent((location.match(new RegExp("[?&]" + name + "=([^&]*)")) ?? [])[1] ?? "")
// the first and last day of the month before today's, and noon on its 15th
function lastMonth() {
    const [y, m] = ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd").split("-").map(Number)
    const first = new Date(Date.UTC(y, m - 2, 1)),
        last = new Date(Date.UTC(y, m - 1, 0))
    const text = d =>
        [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")].join("-")
    const mid = text(first).slice(0, 8) + "15"
    return {from: text(first), thru: text(last), noon: ec.l10n.parseTimestamp(mid + " 12:00:00", "yyyy-MM-dd HH:mm:ss")}
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        ec.artifactExecution.disableAuthz()
        const call = settle().call
        f = settle().fixtures("SPEC_LDG")
        // a member of Marble's Money group (GL posting, budgets, the period close; no ACCOUNTING_POSTED_EDIT) who is an agent
        // of a second organization too, a budget approver and a finance administrator
        ledgerUser = settle().user(f, "LEDGER", [])
        call("create#moqui.security.UserGroupMember", {userId: ledgerUser, userGroupId: "MarbleErpMoney", fromDate: 0})
        call("create#mantle.party.Party", {
            partyId: "SPEC_LDG_SECOND",
            partyTypeEnumId: "PtyOrganization",
            ownerPartyId: "SPEC_LDG_SECOND"
        })
        call("create#mantle.party.Organization", {partyId: "SPEC_LDG_SECOND", organizationName: "SPEC_LDG second organization"})
        call("create#mantle.party.PartyRole", {partyId: "SPEC_LDG_SECOND", roleTypeId: "OrgInternal"})
        call("create#mantle.party.PartyRelationship", {
            fromPartyId: ledgerUser,
            toPartyId: "SPEC_LDG_SECOND",
            relationshipTypeEnumId: "PrtAgent",
            fromDate: 0
        })
        // an internal organization the user does not work in, and a chart account assigned to it and to the user's second
        call("create#mantle.party.Party", {
            partyId: "SPEC_LDG_THIRD",
            partyTypeEnumId: "PtyOrganization",
            ownerPartyId: "SPEC_LDG_THIRD"
        })
        call("create#mantle.party.Organization", {partyId: "SPEC_LDG_THIRD", organizationName: "SPEC_LDG third organization"})
        call("create#mantle.party.PartyRole", {partyId: "SPEC_LDG_THIRD", roleTypeId: "OrgInternal"})
        for (const organizationPartyId of ["SPEC_LDG_SECOND", "SPEC_LDG_THIRD"])
            call("create#mantle.ledger.account.GlAccountOrganization", {
                glAccountId: "111100000",
                organizationPartyId,
                fromDate: 0
            })
        approver = settle().user(f, "BAPPROVE", ["ACCOUNTING_VIEW", "BUDGET_APPROVE"])
        adminUser = settle().user(f, "FINADMIN", ["ACCOUNTING_VIEW", "ACCOUNTING_ADMIN"])

        signIn(ledgerUser)
        const journal = name => p => call("mantle.ledger.JournalServices." + name, Object.assign({organizationPartyId: f.org}, p))
        // a draft entry of two lines; its first line changed after the page was shown
        const acctgTransId = journal("store#DraftEntry")({
            transactionDate: f.timestamp,
            description: "Spec ledger entry"
        }).acctgTransId
        const line = (flag, glAccountId) =>
            journal("store#DraftLine")({
                acctgTransId,
                glAccountId,
                debitCreditFlag: flag,
                amount: "100",
                description: "Spec line"
            })
        const first = line("D", "111100000").acctgTransEntrySeqId
        line("C", "412000000")
        const shown = stamp(one("mantle.ledger.transaction.AcctgTransEntry", {acctgTransId, acctgTransEntrySeqId: first}))
        journal("store#DraftLine")({
            acctgTransId,
            acctgTransEntrySeqId: first,
            glAccountId: "111100000",
            debitCreditFlag: "D",
            amount: "100",
            description: "Changed since",
            lastUpdatedStamp: shown
        })
        entry = {acctgTransId, first, shown}

        // a budget approved by another user and revised once since
        const yearId = call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: f.org,
            filterDate: ec.user.nowTimestamp,
            timePeriodTypeId: "FiscalYear"
        }).timePeriodList[0].timePeriodId
        const budgetId = call("mantle.other.BudgetServices.create#Budget", {
            timePeriodId: yearId,
            description: "Spec budget"
        }).budgetId
        call("mantle.other.BudgetServices.store#BudgetItem", {budgetId, glAccountId: "412000000", amount: 1000})
        signIn(approver)
        call("mantle.other.BudgetServices.change#BudgetState", {budgetId, action: "approve", recordRevision: call("mantle.other.BudgetServices.get#BudgetAmounts", {budgetId}).recordRevision})
        signIn(ledgerUser)
        const {approvalId} = call("mantle.other.BudgetServices.revise#Budget", {
            budgetId,
            lastRevisionSeqId: "000",
            glAccountId: "412000000",
            amountMain: 1200,
            changeReason: "Spec revised since"
        })
        signIn(approver)
        call("mantle.other.BudgetServices.decide#BudgetRevision", {budgetId, approvalId, decision: "approve"})
        budget = {budgetId}

        // last month's period with an unposted entry in it
        const month = lastMonth()
        signIn("john.doe")
        const timePeriodId = call("mantle.party.TimeServices.create#TimePeriod", {
            partyId: f.org,
            timePeriodTypeId: "FiscalMonth",
            fromDate: month.from,
            thruDate: month.thru
        }).timePeriodId
        signIn(ledgerUser)
        const draftId = journal("store#DraftEntry")({
            transactionDate: month.noon,
            description: "Spec unposted entry"
        }).acctgTransId
        period = {timePeriodId, draftId}
        signIn("john.doe")
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        signIn("john.doe")
    },
    cleanupSpec() {
        signIn("john.doe")
        settle().base.cleanupLocks(f.org)
    }
})

feature("Edit Transaction posts the entry's organization: a stale line is refused, Post posts the review the dialog showed", {
    when() {
        const {acctgTransId, first, shown} = entry
        const stale = render(ledgerUser, "Transaction/EditTransaction/storeDraftLine", {
            acctgTransId,
            organizationPartyId: f.org,
            acctgTransEntrySeqId: first,
            glAccountId: "111100000",
            debitCreditFlag: "D",
            amount: "90",
            lastUpdatedStamp: shown
        })
        // Review, then the page with the review in the Post dialog (the one html render of Edit Transaction)
        const reviewed = render(ledgerUser, "Transaction/EditTransaction/previewEntry", {
            acctgTransId,
            organizationPartyId: f.org
        })
        const journalPreviewId = parameterOf(reviewed.location, "journalPreviewId")
        const page = render(ledgerUser, "Transaction/EditTransaction", {acctgTransId, journalPreviewId}, "get")
        const preview = one("mantle.ledger.transaction.JournalPreview", {journalPreviewId})
        const posted = render(ledgerUser, "Transaction/EditTransaction/postEntry", {
            acctgTransId,
            organizationPartyId: f.org,
            previewId: journalPreviewId,
            inputHash: preview?.inputHash,
            operationKey: "spec-ldg-post",
            changeReason: "Spec post"
        })
        return {
            acctgTransId,
            stale,
            reviewed,
            journalPreviewId,
            page,
            posted,
            trans: one("mantle.ledger.transaction.AcctgTrans", {acctgTransId}),
            amount: one("mantle.ledger.transaction.AcctgTransEntry", {acctgTransId, acctgTransEntrySeqId: first}).amount
        }
    },
    then({acctgTransId, stale, reviewed, journalPreviewId, page, posted, trans, amount}) {
        stale.errors.includes("STALE_REVISION")
        toDecimal(amount).compare(toDecimal("100")) == 0
        reviewed.errors == "" && journalPreviewId != ""
        page.errors == ""
        !page.output.includes("Error rendering") && !page.output.includes("Exception in render")
        page.output.includes("Transaction " + acctgTransId)
        page.output.includes("ready to post")
        page.output.includes('value="' + f.org + '"')
        !page.output.includes("Force post") && !page.output.includes("Edit references")
        posted.errors == ""
        trans.isPosted == "Y"
        trans.changeReason == "Spec post"
    }
})

feature("Edit Budget's Revise posts the revision the page showed: one made since is refused", {
    when() {
        const stale = render(ledgerUser, "Budget/EditBudget/reviseBudget", {
            budgetId: budget.budgetId,
            glAccountId: "412000000",
            amountMain: "1500",
            changeReason: "Spec from a stale page",
            lastRevisionSeqId: "000"
        })
        return {stale, amount: rows("mantle.other.budget.BudgetItem", {budgetId: budget.budgetId})[0].amount}
    },
    then({stale, amount}) {
        stale.errors.includes("STALE_REVISION")
        toDecimal(amount).compare(toDecimal("1200")) == 0
    }
})

feature("a period's Close dialog shows the checklist, and the close is refused naming the check that blocks", {
    when() {
        const {timePeriodId, draftId} = period
        const dialog = render(ledgerUser, "TimePeriod/EditTimePeriod/ClosePeriod", {timePeriodId}, "get")
        const closed = render(ledgerUser, "TimePeriod/EditTimePeriod/ClosePeriod/closePeriod", {
            timePeriodId,
            organizationPartyId: f.org,
            changeReason: "Spec close",
            operationKey: "spec-ldg-close"
        })
        return {draftId, dialog, closed, state: one("mantle.party.time.TimePeriod", {timePeriodId})}
    },
    then({draftId, dialog, closed, state}) {
        dialog.errors == ""
        !dialog.output.includes("Error rendering") && !dialog.output.includes("Exception in render")
        dialog.output.includes("Unposted transactions")
        dialog.output.includes("Blocks")
        dialog.output.includes(draftId)
        closed.errors.includes("CLOSE_BLOCKED") && closed.errors.includes("Unposted transactions")
        state.isClosed != "Y"
    }
})

feature("Accounting Preferences saves through store#Preferences with the page's revision: a stale page is refused", {
    when() {
        // the page's revision: the preference's and the organization's AccountingPolicy's (R42), as the page shows it
        const shown = String(
            Math.max(
                Number(stamp(one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}))),
                ec.resource.script("component://mr-mantle/service/mantle/ledger/OrganizationPolicies.js").revision(f.org) ?? 0
            )
        )
        const save = (settlementTermId, reason) =>
            render(adminUser, "OrgSettings/AcctgPreference/updatePartyAcctgPreference", {
                partyId: f.org,
                organizationPartyId: f.org,
                settlementTermId,
                realTimeGlSummary: "N",
                changeReason: reason,
                lastUpdatedStamp: shown
            })
        const before = one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}).errorGlJournalId
        const current = save("Net15", "Spec terms")
        const stale = save("Net30", "Spec from a stale page")
        return {
            current,
            stale,
            before,
            preference: one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org})
        }
    },
    then({current, stale, before, preference}) {
        current.errors == ""
        stale.errors.includes("STALE_REVISION")
        preference.settlementTermId == "Net15"
        preference.errorGlJournalId == before
    }
})

feature("Find Journal's batch goes through store#Batch at its revision and posts after its review, a result for each entry", {
    when() {
        const made = render(ledgerUser, "FindJournal/createGlJournal", {
            organizationPartyId: f.org,
            glJournalName: "Spec batch",
            glJournalTypeEnumId: "GLJRNL_MANUAL"
        })
        const journal = rows("mantle.ledger.transaction.GlJournal", {organizationPartyId: f.org, glJournalName: "Spec batch"})[0]
        const glJournalId = journal.glJournalId
        const stale = render(ledgerUser, "FindJournal/updateGlJournal", {
            organizationPartyId: f.org,
            glJournalId,
            glJournalName: "Spec stale",
            lastUpdatedStamp: String(Number(journal.lastUpdatedStamp) - 1000)
        })
        signIn(ledgerUser)
        const call = (name, p) =>
            settle().call("mantle.ledger.JournalServices." + name, Object.assign({organizationPartyId: f.org}, p))
        const acctgTransId = call("store#DraftEntry", {
            transactionDate: f.timestamp,
            glJournalId,
            description: "Spec batch entry"
        }).acctgTransId
        for (const [flag, glAccountId] of [
            ["D", "111100000"],
            ["C", "412000000"]
        ])
            call("store#DraftLine", {
                acctgTransId,
                glAccountId,
                debitCreditFlag: flag,
                amount: "30",
                description: "Spec batch line"
            })
        signIn("john.doe")
        const reviewed = render(ledgerUser, "FindJournal/reviewGlJournal", {glJournalId, organizationPartyId: f.org})
        const previewId = parameterOf(reviewed.location, "batchPreviewId")
        const posted = render(ledgerUser, "FindJournal/postGlJournal", {
            glJournalId,
            organizationPartyId: f.org,
            previewId,
            changeReason: "Spec batch post"
        })
        // the organization's own error journal is not a type to make: not offered by New Journal, refused when posted
        const errorType = render(ledgerUser, "FindJournal/createGlJournal", {
            organizationPartyId: f.org,
            glJournalName: "Spec error batch",
            glJournalTypeEnumId: "GLJRNL_ERROR"
        })
        const page = render(ledgerUser, "FindJournal", {organizationPartyId: f.org}, "get").output
        return {
            errorType,
            newForm: (/<form name="CreateGlJournal"[\s\S]*?<\/form>/.exec(page) || [""])[0],
            made,
            stale,
            reviewed,
            previewId,
            posted,
            journal: one("mantle.ledger.transaction.GlJournal", {glJournalId}),
            trans: one("mantle.ledger.transaction.AcctgTrans", {acctgTransId})
        }
    },
    then({errorType, newForm, made, stale, reviewed, previewId, posted, journal, trans}) {
        errorType.errors.includes("JOURNAL_TYPE_INVALID")
        newForm.includes("GLJRNL_MANUAL")
        !newForm.includes("GLJRNL_ERROR")
        made.errors == ""
        stale.errors.includes("STALE_REVISION")
        reviewed.errors == "" && previewId != ""
        posted.errors == ""
        journal.glJournalTypeEnumId == "GLJRNL_MANUAL" && journal.glJournalName == "Spec batch"
        trans.isPosted == "Y"
        journal.isPosted == "Y"
    }
})

// as the user with artifact authorization on, so the user's organizations filter what the screens read
function asUser(username, run) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}

feature("the Money user recalculates an organization and a period: an account's stored balances are its ledger's", {
    when() {
        const call = settle().call
        const timePeriodId = call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: f.org,
            filterDate: f.timestamp,
            timePeriodTypeId: "FiscalMonth"
        }).timePeriodList[0].timePeriodId
        const errors = asUser(ledgerUser, () => {
            ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").disableAuthz().throwOnError(true).call()
            return ["recalculateAllAmounts", "recalculateAmounts"].map(name => {
                const result = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render(base + "TimePeriod/ViewPeriodGlAccounts/" + name, {timePeriodId, organizationPartyId: f.org}, "post")
                return Array.from(result.errorMessages || []).join(" | ")
            })
        })
        const key = {glAccountId: "111100000", organizationPartyId: f.org}
        // posted entries of the account, all of this month in the fixture's organization
        const posted = rows("mantle.ledger.transaction.AcctgTransAndEntry", {...key, isPosted: "Y"})
        signIn(ledgerUser)
        const lines = call("mantle.ledger.LedgerReportServices.get#AccountLedgerInfo", {
            glAccountIdList: ["111100000"],
            timePeriodId,
            organizationPartyId: f.org
        }).entryInfoList
        signIn("john.doe")
        return {
            errors,
            ledger: posted.reduce(
                (total, row) => total.add(toDecimal(row.amount).multiply(row.debitCreditFlag === "D" ? 1 : -1)),
                toDecimal(0)
            ),
            account: one("mantle.ledger.account.GlAccountOrganization", key),
            month: one("mantle.ledger.account.GlAccountOrgTimePeriod", {...key, timePeriodId}),
            shown: lines[lines.length - 1].balance
        }
    },
    then({errors, ledger, account, month, shown}) {
        errors.join("") == ""
        ledger.compare(toDecimal(0)) > 0
        toDecimal(account.postedBalance).compare(ledger) == 0
        toDecimal(month.endingBalance).compare(ledger) == 0
        toDecimal(shown).compare(ledger) == 0
    }
})

feature("Edit GL Account lists only the user's organizations' assignments; Org Settings refuses another organization's", {
    when() {
        const page = asUser(ledgerUser, () =>
            String(
                ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("html")
                    .render(base + "GlAccount/EditGlAccount", {glAccountId: "111100000"}, "get").output ?? ""
            )
        )
        const store = (partyId, organizationPartyId = partyId) =>
            asUser(ledgerUser, () => {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render(
                        base + "OrgSettings/TypeDefaults/storeConfig",
                        {
                            partyId,
                            organizationPartyId,
                            glAccountTypeEnumId: "GatCurrentAsset",
                            glAccountId: "111100000",
                            changeReason: "Spec mapping"
                        },
                        "post"
                    )
                return (
                    Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
                )
            })
        const typeDefault = organizationPartyId =>
            one("mantle.ledger.config.GlAccountTypeDefault", {organizationPartyId, glAccountTypeEnumId: "GatCurrentAsset"})
        // another organization's posted under the user's own (the tab's form takes organizationPartyId from the request)
        const mismatched = store("SPEC_LDG_SECOND", "SPEC_LDG_THIRD")
        const own = store("SPEC_LDG_SECOND"),
            other = store("SPEC_LDG_THIRD")
        return {page, own, other, mismatched, ownRow: typeDefault("SPEC_LDG_SECOND"), otherRow: typeDefault("SPEC_LDG_THIRD")}
    },
    then({page, own, other, mismatched, ownRow, otherRow}) {
        mismatched.includes("not available")
        !page.includes("Error rendering")
        page.includes("SPEC_LDG second organization")
        !page.includes("SPEC_LDG third organization")
        own == ""
        ownRow?.glAccountId == "111100000"
        other.includes("not available")
        otherRow == null
    }
})

feature("a GL account is found by its code as shown, with the mask's separators, in the choosers, the find and the palette", {
    when() {
        const search = term =>
            render(
                ledgerUser,
                "GlAccount/FindGlAccount/getGlAccountListPaginated",
                {term, organizationPartyId: "SPEC_LDG_SECOND"},
                "get"
            )
        // Find GL Account's quick filter, as its list's condition
        const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
        const quick = text =>
            Array.from(
                ec.entity
                    .find("mantle.ledger.account.GlAccount")
                    .condition(listFind.quickCondition(text, ["accountCode", "accountName"], [], ["accountCode"]))
                    .list()
            ).map(row => row.glAccountId)
        const palette = asUser(ledgerUser, () =>
            ec.artifactExecution.runAsUser("component://mr-marble/screen/marble.xml", () =>
                ec.service.sync().name("marble.ShellServices.search#RecordCodes").parameters({text: "gl 111-100-000"}).call()
            )
        )
        return {
            masked: search("111-100"),
            plain: search("111100"),
            quickMasked: quick("111-100-000"),
            quickNone: quick("999-999-999-9"),
            palette: JSON.stringify(palette)
        }
    },
    then({masked, plain, quickMasked, quickNone, palette}) {
        masked.output.includes('"111100000"')
        plain.output.includes('"111100000"')
        quickMasked == ["111100000"]
        quickNone == []
        palette.includes("EditGlAccount?glAccountId=111100000")
    }
})

feature("a child may choose a parent's chart account without reading the parent's balance", {
    when() {
        const child = "SPEC_LDG_SECOND"
        const parent = "SPEC_LDG_THIRD"
        const glAccountId = "SPEC_LDG_PARENT"
        const call = settle().call
        call("create#mantle.party.PartyRelationship", {
            fromPartyId: child,
            toPartyId: parent,
            relationshipTypeEnumId: "PrtOrgRollup",
            fromDate: 0
        })
        call("create#mantle.ledger.account.GlAccount", {
            glAccountId,
            glAccountClassEnumId: one("mantle.ledger.account.GlAccount", {glAccountId: "111100000"}).glAccountClassEnumId,
            accountCode: "998877665",
            accountName: "Parent chart"
        })
        call("create#mantle.ledger.account.GlAccountOrganization", {organizationPartyId: parent, glAccountId})
        return asUser(ledgerUser, () => {
            ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").disableAuthz().throwOnError(true).call()
            const visible = ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Accounting.xml", () =>
                Array.from(ec.entity.find("mantle.ledger.account.GlAccountOrganization")
                    .condition("organizationPartyId", "in", [child, parent, "DefaultSettings"])
                    .condition("glAccountId", "111100000").orderBy("organizationPartyId").list()).map(row => row.organizationPartyId)
            )
            const options = ec.screen.makeTest().rootScreen(webroot)
                .render(base + "OrgSettings/GlAccounts/assignableGlAccounts", {partyId: child, term: glAccountId}, "get")
            return {visible, choices: JSON.parse(options.output).options.map(row => row.value)}
        })
    },
    then({visible, choices}) {
        visible == ["DefaultSettings", "SPEC_LDG_SECOND"]
        choices == ["SPEC_LDG_PARENT"]
    }
})

// The budget screens' period drop-down is read by GET, and Mantle's service makes the missing periods of the day it is asked
// about: a date in the address, which a link on any site can hold, is not passed to it. That the service would make them is
// the control.
feature("the period drop-down makes no period for a date in its address", {
    when() {
        const periodCount = () => rows("mantle.party.time.TimePeriod", {partyId: f.org}).length
        const asked = {organizationPartyId: f.org, timePeriodTypeId: "FiscalYear"}
        const read = parameters =>
            JSON.parse(render(ledgerUser, "Budget/FindBudget/getOrgFiscalPeriods", {...asked, ...parameters}, "get").output)
        const shown = read({})
        const before = periodCount()
        const dated = read({accountingDate: "2035-05-01"})
        const stamped = read({filterDate: String(Date.UTC(2035, 4, 1))})
        const after = periodCount()
        const termed = read({term: shown[0]?.timePeriodId, accountingDate: "2035-05-01"})
        settle().call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {...asked, accountingDate: "2035-05-01"})
        return {shown, dated, stamped, termed, before, after, byService: periodCount()}
    },
    then({shown, dated, stamped, termed, before, after, byService}) {
        after == before
        // the drop-down answers its periods all the same, and the current value alone for its label
        shown.length > 0 && shown.every(row => row.timePeriodId && row.periodName)
        JSON.stringify(dated) == JSON.stringify(shown) && JSON.stringify(stamped) == JSON.stringify(shown)
        termed.length == 1 && termed[0].timePeriodId == shown[0].timePeriodId
        byService > before
    }
})
