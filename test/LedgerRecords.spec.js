// The ledger record screens' writes go through Mantle's rule-bearing services with the guard each names (plan/MR-Upgrade.md
// §6.1, §6.11; plan/impl-ledger.md): Edit Transaction's draft lines are store#DraftLine with the line's revision, so a
// stale line is refused, and Post is preview#Entry then post#Entry with the review the Post dialog showed; Edit Budget's
// Revise posts the revision the page showed (lastRevisionSeqId), so a revision since is refused; a period's Close dialog
// shows Mantle's checklist and the close is refused naming the check that blocks; Accounting Preferences saves through
// store#Preferences with the page's revision. The rules are Mantle's and tested there; these check the screens' wiring.
// One html render of Edit Transaction (the review in the Post dialog, no posted-ledger tool without
// ACCOUNTING_POSTED_EDIT) and one of the Close dialog.
// Run: ./moq test mr-marble --spec LedgerRecords
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Accounting/"
let f, ledgerUser, approver, adminUser

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post") {
    login(username)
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
        login("john.doe")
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

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        f = settle().fixtures("SPEC_LDG")
        // a member of Marble's Money group (GL posting, budgets, the period close; no ACCOUNTING_POSTED_EDIT), a budget
        // approver and a finance administrator, each an agent of the organization
        ledgerUser = settle().user(f, "LEDGER", [])
        settle().call("create#moqui.security.UserGroupMember", {userId: ledgerUser, userGroupId: "MarbleErpMoney", fromDate: 0})
        approver = settle().user(f, "BAPPROVE", ["ACCOUNTING_VIEW", "BUDGET_APPROVE"])
        adminUser = settle().user(f, "FINADMIN", ["ACCOUNTING_VIEW", "ACCOUNTING_ADMIN"])
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        login("john.doe")
    },
    cleanupSpec() {
        login("john.doe")
        settle().base.cleanupLocks(f.org)
    }
})

feature("Edit Transaction: a draft's lines carry their revision, and Post posts the review the dialog showed", {
    when() {
        const created = render(ledgerUser, "Transaction/FindTransaction/createAcctgTrans", {
            organizationPartyId: f.org,
            acctgTransTypeEnumId: "AttInternal",
            transactionDate: f.timestamp,
            description: "Spec ledger entry"
        })
        const acctgTransId = parameterOf(created.location, "acctgTransId")
        const line = (flag, glAccountId) =>
            render(ledgerUser, "Transaction/EditTransaction/storeDraftLine", {
                acctgTransId,
                glAccountId,
                debitCreditFlag: flag,
                amount: "100",
                description: "Spec line"
            })
        const lines = [line("D", "111100000"), line("C", "412000000")]
        const first = rows("mantle.ledger.transaction.AcctgTransEntry", {acctgTransId}).find(r => r.debitCreditFlag === "D")
        // the line changed after the page was shown: the page's revision is refused
        const shown = stamp(first)
        render(ledgerUser, "Transaction/EditTransaction/storeDraftLine", {
            acctgTransId,
            acctgTransEntrySeqId: first.acctgTransEntrySeqId,
            glAccountId: "111100000",
            debitCreditFlag: "D",
            amount: "100",
            description: "Changed since",
            lastUpdatedStamp: shown
        })
        const stale = render(ledgerUser, "Transaction/EditTransaction/storeDraftLine", {
            acctgTransId,
            acctgTransEntrySeqId: first.acctgTransEntrySeqId,
            glAccountId: "111100000",
            debitCreditFlag: "D",
            amount: "90",
            lastUpdatedStamp: shown
        })
        // Review, then the page with the review in the Post dialog (the one html render of Edit Transaction)
        const reviewed = render(ledgerUser, "Transaction/EditTransaction/previewEntry", {acctgTransId})
        const journalPreviewId = parameterOf(reviewed.location, "journalPreviewId")
        const page = render(ledgerUser, "Transaction/EditTransaction", {acctgTransId, journalPreviewId}, "get")
        const preview = one("mantle.ledger.transaction.JournalPreview", {previewId: journalPreviewId})
        const posted = render(ledgerUser, "Transaction/EditTransaction/postEntry", {
            acctgTransId,
            previewId: journalPreviewId,
            inputFingerprint: preview?.inputFingerprint,
            operationKey: "spec-ldg-post",
            changeReason: "Spec post"
        })
        return {
            created,
            acctgTransId,
            lines,
            stale,
            reviewed,
            journalPreviewId,
            page,
            posted,
            entry: one("mantle.ledger.transaction.AcctgTrans", {acctgTransId}),
            amount: one("mantle.ledger.transaction.AcctgTransEntry", {
                acctgTransId,
                acctgTransEntrySeqId: first.acctgTransEntrySeqId
            }).amount
        }
    },
    then({created, acctgTransId, lines, stale, reviewed, journalPreviewId, page, posted, entry, amount}) {
        created.errors == "" && acctgTransId != ""
        lines.every(r => r.errors == "")
        stale.errors.includes("STALE_REVISION")
        toDecimal(amount).compare(toDecimal("100")) == 0
        reviewed.errors == "" && journalPreviewId != ""
        page.errors == ""
        !page.output.includes("Error rendering") && !page.output.includes("Exception in render")
        page.output.includes("Transaction " + acctgTransId)
        page.output.includes("ready to post")
        page.output.includes("Review again")
        !page.output.includes("Force post") && !page.output.includes("Edit references")
        posted.errors == ""
        entry.isPosted == "Y"
        entry.changeReason == "Spec post"
    }
})

feature("Edit Budget's Revise posts the revision the page showed: one made since is refused", {
    when() {
        login(ledgerUser)
        const yearId = settle().call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: f.org,
            filterDate: ec.user.nowTimestamp,
            timePeriodTypeId: "FiscalYear"
        }).timePeriodList[0].timePeriodId
        const budgetId = settle().call("mantle.other.BudgetServices.create#Budget", {
            timePeriodId: yearId,
            description: "Spec ledger budget"
        }).budgetId
        settle().call("mantle.other.BudgetServices.store#BudgetItem", {budgetId, glAccountId: "412000000", amount: 1000})
        login("john.doe")
        const approved = render(approver, "Budget/EditBudget/changeBudgetState", {budgetId, action: "approve"})
        const revise = (amountMain, reason) =>
            render(ledgerUser, "Budget/EditBudget/reviseBudget", {
                budgetId,
                glAccountId: "412000000",
                amountMain,
                changeReason: reason,
                lastRevisionSeqId: "000"
            })
        const current = revise("1200", "Spec more")
        const stale = revise("1500", "Spec from a stale page")
        return {
            approved,
            current,
            stale,
            budget: one("mantle.other.budget.Budget", {budgetId}),
            revisions: rows("mantle.other.budget.BudgetRevision", {budgetId}).length,
            amount: rows("mantle.other.budget.BudgetItem", {budgetId})[0].amount
        }
    },
    then({approved, current, stale, budget, revisions, amount}) {
        approved.errors == ""
        budget.statusId == "BudgetApproved"
        current.errors == ""
        stale.errors.includes("STALE_REVISION")
        revisions == 2
        toDecimal(amount).compare(toDecimal("1200")) == 0
    }
})

feature("a period's Close dialog shows the checklist, and the close is refused naming the check that blocks", {
    when() {
        const month = lastMonth()
        const timePeriodId = settle().call("mantle.party.TimeServices.create#TimePeriod", {
            partyId: f.org,
            timePeriodTypeId: "FiscalMonth",
            fromDate: month.from,
            thruDate: month.thru
        }).timePeriodId
        login(ledgerUser)
        const draftId = settle().call("mantle.ledger.JournalServices.store#DraftEntry", {
            organizationPartyId: f.org,
            transactionDate: month.noon,
            description: "Spec unposted entry"
        }).acctgTransId
        login("john.doe")
        const dialog = render(ledgerUser, "TimePeriod/EditTimePeriod/ClosePeriod", {timePeriodId}, "get")
        const closed = render(ledgerUser, "TimePeriod/EditTimePeriod/ClosePeriod/closePeriod", {
            timePeriodId,
            changeReason: "Spec close",
            operationKey: "spec-ldg-close"
        })
        return {draftId, dialog, closed, period: one("mantle.party.time.TimePeriod", {timePeriodId})}
    },
    then({draftId, dialog, closed, period}) {
        dialog.errors == ""
        !dialog.output.includes("Error rendering") && !dialog.output.includes("Exception in render")
        dialog.output.includes("Unposted transactions")
        dialog.output.includes("Blocks")
        dialog.output.includes(draftId)
        !dialog.output.includes("Spec close")
        closed.errors.includes("CLOSE_BLOCKED") && closed.errors.includes("Unposted transactions")
        period.isClosed != "Y"
    }
})

feature("Accounting Preferences saves through store#Preferences with the page's revision: a stale page is refused", {
    when() {
        const shown = stamp(one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}))
        const save = (settlementTermId, reason) =>
            render(adminUser, "OrgSettings/AcctgPreference/updatePartyAcctgPreference", {
                partyId: f.org,
                organizationPartyId: f.org,
                settlementTermId,
                errorGlJournalId: one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}).errorGlJournalId,
                realTimeGlSummary: "N",
                changeReason: reason,
                lastUpdatedStamp: shown
            })
        const current = save("Net15", "Spec terms")
        const stale = save("Net30", "Spec from a stale page")
        return {current, stale, preference: one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org})}
    },
    then({current, stale, preference}) {
        current.errors == ""
        stale.errors.includes("STALE_REVISION")
        preference.settlementTermId == "Net15"
    }
})
