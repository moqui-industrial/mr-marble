// The ledger's tier C ports (plan/MR-Upgrade.md §6.11 C, §11's Ledger items; plan/impl-r3-ledger.md): Accounting
// Preferences saves the posting controls through store#Preferences and leaves one a request does not carry as it is; Org
// Settings' Missing Mappings lists Mantle's missing defaults and maps one through store#PostingDefault with a reason, and a
// mapping tab posts the mapping's revision, so one changed since is refused; the trial balance with a comparison, the
// partner ledger and a budget's variance are Mantle's reports, each rendered once; Find Transaction's selection reviews
// before it posts (preview#Entry, then post#Entry with a reason). The rules are Mantle's and tested there; these check the
// screens' wiring. The user is a member of Marble's Money group, an agent of the spec's organization.
// Run: ./moq test mr-marble --spec LedgerTierC
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Accounting/"
let f, ledgerUser, posted, draft, budgetId, invoiceId

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post", mode = null) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        let test = ec.screen.makeTest().rootScreen(webroot)
        if (mode) test = test.renderMode(mode)
        const result = test.render(base + path, parameters, method)
        const errors = ec.message.getErrorsString ? ec.message.getErrorsString() : ""
        const messages = Array.from(ec.message.messages || []).join(" | ")
        ec.message.clearAll()
        return {
            output: String(result.output ?? ""),
            errors: String(errors || "") + Array.from(result.errorMessages ?? []).join(" | "),
            messages,
            location: String(result.header("Location") ?? "")
        }
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
        signIn("john.doe")
    }
}
const one = (entity, key) => settle().lib.one(entity, key)
const stamp = row => String(Number(row.lastUpdatedStamp))
const parameterOf = (location, name) =>
    decodeURIComponent((location.match(new RegExp("[?&]" + name + "=([^&]*)")) ?? [])[1] ?? "")
const dayText = days => ec.l10n.format(new Date(Date.now() + days * 86400000), "yyyy-MM-dd")
const rendered = page => !page.output.includes("Error rendering") && !page.output.includes("Exception in render")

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
        f = settle().fixtures("SPEC_LTC")
        // a member of Marble's Money group: GL posting, finance administration, budgets
        ledgerUser = settle().user(f, "LEDGER", [])
        call("create#moqui.security.UserGroupMember", {userId: ledgerUser, userGroupId: "MarbleErpMoney", fromDate: 0})
        signIn(ledgerUser)
        const journal = name => p => call("mantle.ledger.JournalServices." + name, Object.assign({organizationPartyId: f.org}, p))
        const entry = description => {
            const acctgTransId = journal("store#DraftEntry")({transactionDate: f.timestamp, description}).acctgTransId
            for (const [flag, glAccountId] of [
                ["D", "111100000"],
                ["C", "412000000"]
            ])
                journal("store#DraftLine")({acctgTransId, glAccountId, debitCreditFlag: flag, amount: "70", description})
            return acctgTransId
        }
        // a posted entry (the trial balance) and a draft (Find Transaction's review)
        posted = entry("Spec posted entry")
        const review = journal("preview#Entry")({acctgTransId: posted})
        journal("post#Entry")({
            acctgTransId: posted,
            previewId: review.previewId,
            inputHash: review.inputHash,
            operationKey: "spec-ltc-post",
            changeReason: "Spec setup"
        })
        draft = entry("Spec draft entry")
        // a budget of the fiscal year with one account (its variance)
        const yearId = call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: f.org,
            filterDate: ec.user.nowTimestamp,
            timePeriodTypeId: "FiscalYear"
        }).timePeriodList[0].timePeriodId
        budgetId = call("mantle.other.BudgetServices.create#Budget", {
            timePeriodId: yearId,
            description: "Spec variance"
        }).budgetId
        call("mantle.other.BudgetServices.store#BudgetItem", {budgetId, glAccountId: "412000000", amount: 500})
        // a customer invoice, posted to receivables (the partner ledger)
        signIn(f.users.ar)
        invoiceId = settle().invoice(f, "30")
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

feature("Accounting Preferences saves the posting controls with a reason; a save without them leaves them as they are", {
    when() {
        const save = (fields, reason) =>
            render(
                ledgerUser,
                "OrgSettings/AcctgPreference/updatePartyAcctgPreference",
                Object.assign(
                    {
                        partyId: f.org,
                        organizationPartyId: f.org,
                        changeReason: reason,
                        // the page's revision: the preference's and the organization's AccountingPolicy's (R42)
                        lastUpdatedStamp: String(
                            Math.max(
                                Number(stamp(one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}))),
                                ec.resource
                                    .script("component://mr-mantle/service/mantle/ledger/OrganizationPolicies.js")
                                    .revision(f.org) ?? 0
                            )
                        )
                    },
                    fields
                )
            )
        const controls = save(
            {
                postingGuardEnabled: "Y",
                requiredLedgerDimensionsEnabled: "N",
                invoiceApprovalRequired: "Y",
                writeOffToleranceAmount: "25",
                paymentApprovalAmount: "5000"
            },
            "Spec controls"
        )
        const others = save({settlementTermId: "Net15", realTimeGlSummary: "N"}, "Spec terms")
        const invalid = save({writeOffToleranceAmount: "-3"}, "Spec invalid")
        const invalidAmount = save({paymentApprovalAmount: "-3"}, "Spec invalid")
        // an organization without preferences: its setup is copied from a chart template or an organization of the user's
        const newOrg = "SPEC_LTC_NEW",
            hidden = "SPEC_LTC_HIDDEN"
        const call = settle().call
        for (const partyId of [newOrg, hidden]) {
            call("create#mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
            call("create#mantle.party.Organization", {partyId, organizationName: partyId})
            call("create#mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
        }
        call("create#mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: hidden, baseCurrencyUomId: "USD"})
        call("create#mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: one("moqui.security.UserAccount", {userId: ledgerUser}).partyId,
            toPartyId: newOrg,
            fromDate: 0
        })
        const setup = render(ledgerUser, "OrgSettings/AcctgPreference", {partyId: newOrg}, "get", "html").output
        return {
            sources: ["DefaultSettings", f.org, hidden].map(id => setup.includes('value="' + id + '"')),
            controls,
            others,
            invalid,
            invalidAmount,
            preference: one("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: f.org}),
            switches: ec.resource.script("component://mr-mantle/service/mantle/ledger/OrganizationPolicies.js").accounting(f.org)
        }
    },
    then({controls, others, invalid, invalidAmount, preference, switches, sources}) {
        sources == [true, true, false]
        controls.errors == "" && others.errors == ""
        invalid.errors.includes("TOLERANCE_INVALID") && invalidAmount.errors.includes("APPROVAL_AMOUNT_INVALID")
        switches.postingGuardEnabled == "Y"
        preference.invoiceApprovalRequired == "Y"
        toDecimal(switches.writeOffToleranceAmount).compare(toDecimal("25")) == 0
        toDecimal(switches.paymentApprovalAmount).compare(toDecimal("5000")) == 0
        preference.settlementTermId == "Net15"
    }
})

feature("Missing Mappings lists Mantle's missing defaults and maps one with a reason; a mapping tab posts its revision", {
    when() {
        const page = render(ledgerUser, "OrgSettings/PostingDefaults", {partyId: f.org}, "get", "html")
        // the first missing account type, from its Map dialog's hidden key
        const typeId = (page.output.match(/<input[^>]*name="glAccountTypeEnumId"[^>]*value="([^"]+)"/) ??
            page.output.match(/<input[^>]*value="([^"]+)"[^>]*name="glAccountTypeEnumId"/) ??
            [])[1]
        const typeEnum = typeId ? one("moqui.basic.Enumeration", {enumId: typeId}) : null
        const missing = typeEnum ? {mappingKey: typeId, description: typeEnum.description} : null
        const map = reason =>
            render(ledgerUser, "OrgSettings/PostingDefaults/mapDefault", {
                partyId: f.org,
                organizationPartyId: f.org,
                mappingKind: "type",
                glAccountTypeEnumId: missing.mappingKey,
                glAccountId: "111100000",
                changeReason: reason
            })
        const noReason = map("")
        const mapped = map("Spec map")
        const row = () =>
            one("mantle.ledger.config.GlAccountTypeDefault", {
                organizationPartyId: f.org,
                glAccountTypeEnumId: missing.mappingKey
            })
        const shown = stamp(row())
        const store = (lastUpdatedStamp, glAccountId) =>
            render(ledgerUser, "OrgSettings/TypeDefaults/storeConfig", {
                partyId: f.org,
                organizationPartyId: f.org,
                glAccountTypeEnumId: missing.mappingKey,
                glAccountId,
                changeReason: "Spec change",
                lastUpdatedStamp
            })
        const stale = store(String(Number(shown) - 1000), "412000000")
        const current = store(shown, "412000000")
        // an Add of the key now mapped (no revision posted) is sent to its row
        const added = store("", "111100000")
        return {missing, page, noReason, mapped, stale, current, added, mapping: row()}
    },
    then({missing, page, noReason, mapped, stale, current, added, mapping}) {
        added.errors.includes("exists already")
        missing != null
        page.errors == "" && rendered(page)
        page.output.includes(missing.description) && page.output.includes("Map")
        noReason.errors.includes("CHANGE_REASON_REQUIRED")
        mapped.errors == ""
        stale.errors.includes("STALE_REVISION")
        current.errors == ""
        mapping.glAccountId == "412000000"
    }
})

feature("the trial balance with a comparison, the partner ledger and a budget's variance are Mantle's reports", {
    when() {
        const trial = render(
            ledgerUser,
            "Reports/TrialBalance",
            {
                runReport: "Y",
                organizationPartyId: f.org,
                fromDate: dayText(-2),
                thruDate: dayText(2),
                compareFromDate: "2001-01-01",
                compareThruDate: "2001-02-01"
            },
            "get",
            "html"
        )
        const partner = render(
            ledgerUser,
            "Reports/PartnerLedger",
            {runReport: "Y", organizationPartyId: f.org, invoiceType: "receivable", fromDate: dayText(-2), thruDate: dayText(2)},
            "get",
            "html"
        )
        const variance = render(ledgerUser, "Budget/BudgetVariance", {budgetId}, "get", "html")
        return {trial, partner, variance}
    },
    then({trial, partner, variance}) {
        trial.errors == "" && rendered(trial)
        trial.output.includes("Compared ending") && trial.output.includes("Change")
        trial.output.includes("111100000")
        partner.errors == "" && rendered(partner)
        partner.output.includes("SPEC_LTC customer") && partner.output.includes(invoiceId)
        partner.output.includes("Opening balance") && partner.output.includes("Closing balance")
        variance.errors == "" && rendered(variance)
        variance.output.includes("412000000") && variance.output.includes("Remaining")
    }
})

feature("Find Transaction's selection reviews each entry, shows its findings, then posts the reviewed ones with a reason", {
    when() {
        const reviewed = render(ledgerUser, "Transaction/FindTransaction/actOnSelected", {
            selectedAcctgTransIds: [draft, posted].join(","),
            selectedAction: "review"
        })
        const postReviewIds = parameterOf(reviewed.location, "postReviewIds")
        const page = render(ledgerUser, "Transaction/FindTransaction", {postReviewIds, quickFilter: draft}, "get", "html")
        const post = reason =>
            render(ledgerUser, "Transaction/FindTransaction/postReviewed", {
                postReviewIds,
                operationKey: "spec-ltc-review",
                changeReason: reason
            })
        const noReason = post("")
        const done = post("Spec post from the list")
        return {
            reviewed,
            postReviewIds,
            page,
            noReason,
            done,
            trans: one("mantle.ledger.transaction.AcctgTrans", {acctgTransId: draft})
        }
    },
    then({reviewed, postReviewIds, page, noReason, done, trans}) {
        reviewed.messages.includes("Transaction " + draft + " reviewed")
        reviewed.messages.includes("Transaction " + posted + " not reviewed: it is posted")
        postReviewIds != "" && !postReviewIds.includes(",")
        page.errors == "" && rendered(page)
        page.output.includes("Posting review") && page.output.includes("Ready") && page.output.includes("Post 1 entry")
        noReason.messages.includes("not posted") && noReason.messages.includes("CHANGE_REASON_REQUIRED")
        done.messages.includes("Transaction " + draft + " posted")
        trans.isPosted == "Y" && trans.changeReason == "Spec post from the list"
    }
})

// Org Settings › GL Accounts' Add: its choices listed no account (an empty partyId, refused by Org Settings) and then every
// chart account; now the accounts the organization may assign itself (its chain's and the standard chart's), never another
// organization's own. An ended assignment added again keeps the dimensions it required when the dialog leaves them empty.
// A posting mapping's choices (getGlAccountListPaginated with onlyPostingAllowed) are the accounts the mapping may take.
feature("GL Accounts' Add lists the assignable accounts and resumes an ended one; a mapping's choices are what it may take", {
    when() {
        const call = settle().call
        call("create#mantle.ledger.account.GlAccount", {
            glAccountId: "SPEC_LTC_OWN",
            accountCode: "999777000",
            accountName: "Spec other chart",
            glAccountClassEnumId: "OFFICE_EXPENSE"
        })
        // an account of another organization's own chart
        call("create#mantle.party.Party", {partyId: "SPEC_LTC_OTHER", partyTypeEnumId: "PtyOrganization"})
        call("create#mantle.ledger.account.GlAccountOrganization", {
            glAccountId: "SPEC_LTC_OWN",
            organizationPartyId: "SPEC_LTC_OTHER",
            fromDate: 0
        })
        const choices = term => render(ledgerUser, "OrgSettings/GlAccounts/assignableGlAccounts", {partyId: f.org, term}, "get")
        // 412000000's assignment requires a facility, then ends
        const key = {glAccountId: "412000000", organizationPartyId: f.org}
        signIn(ledgerUser)
        call(
            "mantle.ledger.AccountServices.store#Assignment",
            Object.assign({}, key, {
                facilityRequired: "Y",
                thruDate: ec.user.nowTimestamp,
                changeReason: "Spec end",
                lastUpdatedStamp: stamp(one("mantle.ledger.account.GlAccountOrganization", key))
            })
        )
        signIn("john.doe")
        // Missing Mappings' choices by an account's id, with one ended, one unassigned: what the save accepts
        const posting = (term, more) =>
            render(
                ledgerUser,
                "OrgSettings/PostingDefaults/getGlAccountListPaginated",
                Object.assign({partyId: f.org, organizationPartyId: f.org, onlyPostingAllowed: "true", term}, more),
                "get"
            ).output
        const offered = {
            assigned: posting("111100000"),
            listed: posting("1111"),
            unassigned: posting("SPEC_LTC_OWN"),
            unassignedListed: posting("Spec other chart"),
            ended: posting("412000000"),
            endedListed: posting("412"),
            // the value a row holds keeps its label; an entry dated before the end may still use the account
            endedCurrent: posting("412000000", {currentGlAccountId: "412000000"}),
            endedBefore: posting("412000000", {asOfDate: String(Number(ec.user.nowTimestamp) - 60000)})
        }
        const unassignedMap = render(ledgerUser, "OrgSettings/PostingDefaults/mapDefault", {
            partyId: f.org,
            organizationPartyId: f.org,
            mappingKind: "type",
            glAccountTypeEnumId: "GatCash",
            glAccountId: "SPEC_LTC_OWN",
            changeReason: "Spec map unassigned"
        })
        const resumed = render(ledgerUser, "OrgSettings/GlAccounts/createGlAccountOrganization", {
            partyId: f.org,
            organizationPartyId: f.org,
            glAccountId: "412000000",
            changeReason: "Spec resume"
        })
        // the tab as the app loads it, without OrgSettings around it
        const tab = render(ledgerUser, "OrgSettings/GlAccounts", {partyId: f.org, lastStandalone: "true"}, "get", "qvt")
        return {
            tab,
            own: choices("412-000"),
            other: choices("Spec other chart"),
            offered,
            unassignedMap,
            resumed,
            assignment: one("mantle.ledger.account.GlAccountOrganization", key)
        }
    },
    then({own, other, offered, unassignedMap, resumed, assignment, tab}) {
        rendered(tab) && tab.errors == "" && tab.output.includes("NewGlAccountOrgForm")
        own.errors == "" && own.output.includes('"412000000"')
        other.errors == "" && !other.output.includes("SPEC_LTC_OWN")
        offered.assigned.includes('"111100000"') && offered.listed.includes('"111100000"')
        !offered.unassigned.includes("SPEC_LTC_OWN") && !offered.unassignedListed.includes("SPEC_LTC_OWN")
        !offered.ended.includes('"412000000"') && !offered.endedListed.includes('"412000000"')
        offered.endedCurrent.includes('"412000000"') && offered.endedBefore.includes('"412000000"')
        unassignedMap.errors.includes("ACCOUNT_UNAVAILABLE")
        resumed.errors == ""
        assignment.thruDate == null && assignment.facilityRequired == "Y"
    }
})
