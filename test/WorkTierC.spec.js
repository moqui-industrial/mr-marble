// Work's tier C wiring (plan/MR-Upgrade.md §6.12 C; plan/impl-r3-work.md), as non-ADMIN users with artifact authorization on, by
// transition posts and records, no render (Find Project's columns are checked on WorkProjects' one html render):
// - Edit Request's Resolve needs a resolution and a note, and completes the request with the note on its conversation; Convert to
//   project makes the project, the request its own and In Progress, for one who manages projects, refused to one who does not;
// - an organization's purchase request on Marble's pages is Purchasing's: its requester adds and changes a line and adds a party,
//   which another user of the organization may not;
// - a Work user's day: Rates' Which rate finds a project's client rate before a rate of no project and says why; Find Project's
//   selected Hold holds the project they manage; Task Summary's Labels make and add a label of the task's organization, Repeat
//   sets the task's rule, Related adds a dependency with its lag; My Account's Update of a contractor's expense invoice saves its
//   expense line and leaves its time line, which it shows read only; a rate they make of no project is their organization's.
// The rules are Mantle's, tested there: who may change a task, its labels and its rule (WorkTaskAccess), who reads a rate
// (WorkTimeAccess), a project's manager (WorkProjects), the expense lines (ExpenseInvoiceSubmit).
// Run: ./moq test mr-marble --spec WorkTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_WT_ORG",
    CLIENT = "SPEC_WT_CLIENT",
    WORK = "SPEC_WT_WORK",
    TRIAGE = "SPEC_WT_TRIAGE",
    PROJECT = "SPEC_WT_PRJ",
    TASK = "SPEC_WT_PRJ-1",
    TASK2 = "SPEC_WT_PRJ-2"
const since = "2000-01-01T00:00:00Z"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const one = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).one())
const count = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).count())
// a transition as posted: its errors and messages
function act(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    const messages = Array.from(ec.message.messages || []).join(" | ")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearAll()
    return {errors, messages}
}
// as a user with authorization on; the user before comes back after, so a call nested in another user's is that user's again
function asUser(userId, run) {
    const before = ec.user.username || "john.doe"
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn(before)
    }
}
function person(partyId, userGroupId, orgId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId, firstName: partyId, lastName: "Wt Spec"})
    make("moqui.security.UserAccount", {
        userId: partyId,
        username: partyId.toLowerCase(),
        partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA"
    })
    make("moqui.security.UserGroupMember", {userGroupId, userId: partyId, fromDate: since})
    make("mantle.party.PartyRelationship", {
        relationshipTypeEnumId: "PrtEmployee",
        fromPartyId: partyId,
        fromRoleTypeId: "Employee",
        toPartyId: orgId,
        toRoleTypeId: "OrgInternal",
        fromDate: since
    })
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        sys(() => {
            for (const [partyId, name, roleTypeId] of [
                [ORG, "Wt Spec Org", "OrgInternal"],
                [CLIENT, "Wt Spec Client", "Customer"]
            ]) {
                make("mantle.party.Party", {partyId, pseudoId: partyId, partyTypeEnumId: "PtyOrganization"})
                make("mantle.party.Organization", {partyId, organizationName: name})
                make("mantle.party.PartyRole", {partyId, roleTypeId})
            }
            make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: ORG, baseCurrencyUomId: "USD"})
            person(WORK, "MarbleErpWork", ORG)
            // one who triages requests but does not manage projects
            make("moqui.security.UserGroup", {userGroupId: "SPEC_WT_TRIAGE_G", description: "Spec: request triage"})
            make("moqui.security.ArtifactAuthz", {
                artifactAuthzId: "SPEC_WT_TRIAGE_ALL",
                userGroupId: "SPEC_WT_TRIAGE_G",
                artifactGroupId: "MarbleErpAll",
                authzTypeEnumId: "AUTHZT_ALWAYS",
                authzActionEnumId: "AUTHZA_ALL"
            })
            person(TRIAGE, "SPEC_WT_TRIAGE_G", ORG)
            make("mantle.work.effort.WorkEffort", {
                workEffortId: PROJECT,
                workEffortTypeEnumId: "WetProject",
                workEffortName: "Wt spec project",
                statusId: "WeInProgress",
                visibilityEnumId: "WevWorkGroup",
                ownerPartyId: ORG
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: PROJECT,
                partyId: ORG,
                roleTypeId: "Vendor",
                fromDate: since
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: PROJECT,
                partyId: CLIENT,
                roleTypeId: "Customer",
                fromDate: since
            })
            for (const [workEffortId, name] of [
                [TASK, "Wt spec task"],
                [TASK2, "Wt spec other task"]
            ])
                make("mantle.work.effort.WorkEffort", {
                    workEffortId,
                    workEffortTypeEnumId: "WetTask",
                    workEffortName: name,
                    rootWorkEffortId: PROJECT,
                    statusId: "WeInPlanning",
                    ownerPartyId: ORG,
                    estimatedCompletionDate: "2030-01-15T17:00:00Z"
                })
            for (const requestId of ["SPEC_WT_REQ1", "SPEC_WT_REQ2"]) {
                make("mantle.request.Request", {
                    requestId,
                    organizationPartyId: ORG,
                    requestTypeEnumId: "RqtSupport",
                    statusId: "ReqSubmitted",
                    requestName: "Wt spec " + requestId,
                    description: "Asked by the client"
                })
                make("mantle.request.RequestParty", {requestId, partyId: CLIENT, roleTypeId: "Customer", fromDate: since})
            }
            // the Work user's own expense invoice to the organization (a contractor's): an expense line and a time line
            make("mantle.account.invoice.Invoice", {
                invoiceId: "SPEC_WT_EXP",
                invoiceTypeEnumId: "InvoiceSales",
                fromPartyId: WORK,
                toPartyId: ORG,
                statusId: "InvoiceIncoming",
                currencyUomId: "USD",
                invoiceDate: since
            })
            for (const [invoiceItemSeqId, itemTypeEnumId, amount] of [
                ["01", "ItemExpTravAir", 10],
                ["02", "ItemTimeEntry", 40]
            ])
                make("mantle.account.invoice.InvoiceItem", {
                    invoiceId: "SPEC_WT_EXP",
                    invoiceItemSeqId,
                    itemTypeEnumId,
                    description: "Wt spec " + itemTypeEnumId,
                    quantity: 1,
                    amount
                })
            // a client rate of the project and one of no project
            for (const [rateAmountId, workEffortId, rateAmount] of [
                ["SPEC_WT_RATE_PRJ", PROJECT, 150],
                ["SPEC_WT_RATE_ANY", null, 100]
            ])
                make("mantle.humanres.rate.RateAmount", {
                    rateAmountId,
                    rateTypeEnumId: "RatpStandard",
                    ratePurposeEnumId: "RaprClient",
                    timePeriodUomId: "TF_hr",
                    rateCurrencyUomId: "USD",
                    workEffortId,
                    rateAmount,
                    fromDate: since
                })
        })
    }
})

feature("a request resolved with a resolution and a note; converted to a project by one who manages projects only", {
    when() {
        return asUser(WORK, () => {
            const noResolution = act("apps/marble/Request/EditRequest/resolveRequest", {
                requestId: "SPEC_WT_REQ1",
                resolutionNote: "Done"
            })
            const resolved = act("apps/marble/Request/EditRequest/resolveRequest", {
                requestId: "SPEC_WT_REQ1",
                requestResolutionEnumId: "RrCompleted",
                resolutionNote: "Fixed on site"
            })
            const notManager = asUser(TRIAGE, () =>
                act("apps/marble/Request/EditRequest/convertToProject", {requestId: "SPEC_WT_REQ2", projectId: "WTSPECX"})
            )
            const converted = act("apps/marble/Request/EditRequest/convertToProject", {
                requestId: "SPEC_WT_REQ2",
                projectId: "WTSPEC2",
                vendorPartyId: ORG
            })
            return {noResolution, resolved, notManager, converted}
        })
    },
    then({noResolution, resolved, notManager, converted}) {
        noResolution.errors.includes("Choose the resolution")
        resolved.errors == ""
        one("mantle.request.Request", {requestId: "SPEC_WT_REQ1"}).statusId == "ReqCompleted"
        one("mantle.request.Request", {requestId: "SPEC_WT_REQ1"}).requestResolutionEnumId == "RrCompleted"
        count("mantle.request.RequestCommEvent", {requestId: "SPEC_WT_REQ1"}) == 1
        notManager.errors.includes("Only one who manages projects")
        one("mantle.work.effort.WorkEffort", {workEffortId: "WTSPECX"}) == null
        converted.errors == ""
        one("mantle.request.Request", {requestId: "SPEC_WT_REQ2"}).rootWorkEffortId == "WTSPEC2"
        one("mantle.request.Request", {requestId: "SPEC_WT_REQ2"}).statusId == "ReqInProgress"
        one("mantle.work.effort.WorkEffort", {workEffortId: "WTSPEC2"}).workEffortName == "Wt spec SPEC_WT_REQ2"
        count("mantle.work.effort.WorkEffortParty", {workEffortId: "WTSPEC2", partyId: CLIENT, roleTypeId: "Customer"}) == 1
    }
})

feature(
    "a Work user's which rate, Hold of their project, a task's label, rule and lag, and their expense line beside a time line",
    {
        when() {
            return asUser(WORK, () => {
                const which = sys(() => {
                    ec.message.pushErrors()
                    try {
                        return ec.resource
                            .script("component://mr-marble/template/work/RateWhich.js")
                            .which({partyId: WORK, workEffortId: TASK, rateCurrencyUomId: "USD"})
                    } finally {
                        ec.message.clearErrors()
                        ec.message.popErrors()
                    }
                })
                const held = act("apps/marble/Project/FindProject/actOnSelected", {
                    selectedProjectIds: PROJECT,
                    selectedAction: "hold"
                })
                // a held project's work still changes (only a closed one is read only)
                const labelled = act("apps/marble/Task/TaskSummary/addLabel", {workEffortId: TASK, newLabelName: "Wt urgent"})
                const repeated = act("apps/marble/Task/TaskSummary/setRepeat", {
                    workEffortId: TASK,
                    frequency: "WEEKLY",
                    repeatInterval: "2"
                })
                const shown = sys(() => ec.resource.script("component://mr-marble/template/work/TaskLabels.js").repeatOf(TASK))
                const related = act("apps/marble/Task/EditRelated/addRelated", {
                    workEffortId: TASK,
                    fromWorkEffortId: TASK,
                    toWorkEffortId: TASK2,
                    workEffortAssocTypeEnumId: "WeatDependsOn",
                    lagDays: "3"
                })
                const period = sys(() => one("mantle.work.effort.WorkEffortAssoc", {workEffortId: TASK, toWorkEffortId: TASK2}))
                const mismatchedRelation = act("apps/marble/Task/EditRelated/deleteRelated", {
                    workEffortId: TASK,
                    fromWorkEffortId: TASK,
                    toWorkEffortId: PROJECT,
                    workEffortAssocTypeEnumId: "WeatRelatesTo",
                    workEffortAssocId: period.workEffortAssocId
                })
                const ended = act("apps/marble/Task/EditRelated/deleteRelated", {
                    workEffortId: TASK,
                    fromWorkEffortId: TASK,
                    toWorkEffortId: TASK2,
                    workEffortAssocTypeEnumId: "WeatDependsOn",
                    workEffortAssocId: period.workEffortAssocId
                })
                // the multi form's two rows: the expense line saves, the time line is left as it was
                const updated = act("apps/my/Expense/EditExpenseInvoiceItems/updateInvoiceItem", {
                    invoiceId: "SPEC_WT_EXP",
                    _isMulti: "true",
                    invoiceItemSeqId_0: "01",
                    amount_0: "15",
                    invoiceItemSeqId_1: "02",
                    amount_1: "99"
                })
                const nextRule = sys(() => {
                    call("mantle.work.TaskServices.set#TaskStatus", {workEffortId: TASK, statusId: "WeComplete"})
                    const next = one("mantle.work.effort.WorkEffortRecurrenceInstance", {seriesWorkEffortId: TASK})
                    return ec.resource.script("component://mr-marble/template/work/TaskLabels.js").repeatOf(next.workEffortId)
                })
                return {which, held, labelled, repeated, shown, related, mismatchedRelation, ended, updated, nextRule}
            })
        },
        then({which, held, labelled, repeated, shown, related, mismatchedRelation, ended, updated, nextRule}) {
            which.client.rateAmountId == "SPEC_WT_RATE_PRJ"
            which.client.why.includes("the project's rate")
            which.worker.found == false
            held.messages.includes(`Project ${PROJECT} held`)
            one("mantle.work.effort.WorkEffort", {workEffortId: PROJECT}).statusId == "WeOnHold"
            labelled.errors == ""
            one("mantle.work.effort.WorkEffortCategory", {description: "Wt urgent", categoryTypeEnumId: "WcatLabel"})
                .ownerPartyId == ORG
            count("mantle.work.effort.WorkEffortCategoryAppl", {workEffortId: TASK}) == 1
            repeated.errors == ""
            one("mantle.work.effort.WorkEffortRecurrence", {workEffortId: TASK}).rrule == "FREQ=WEEKLY;INTERVAL=2"
            shown.text == "Every 2 weeks"
            nextRule.text == shown.text + " (series " + TASK + ")"
            nextRule.seriesWorkEffortId == TASK
            related.errors == ""
            mismatchedRelation.errors.includes("Reload the task relation")
            ended.errors == ""
            one("mantle.work.effort.WorkEffortAssoc", {workEffortId: TASK, toWorkEffortId: TASK2}).thruDate != null
            Number(String(one("mantle.work.effort.WorkEffortAssoc", {workEffortId: TASK, toWorkEffortId: TASK2}).lagDays)) == 3
            updated.errors == ""
            Number(
                String(one("mantle.account.invoice.InvoiceItem", {invoiceId: "SPEC_WT_EXP", invoiceItemSeqId: "01"}).amount)
            ) == 15
            Number(
                String(one("mantle.account.invoice.InvoiceItem", {invoiceId: "SPEC_WT_EXP", invoiceItemSeqId: "02"}).amount)
            ) == 40
        }
    }
)

feature("a task rate saves only against a task in the chosen project", {
    when() {
        return asUser(WORK, () => {
            const path = "apps/marble/HumanRes/EditRateAmounts/createRateAmount"
            const rate = {
                taskWorkEffortId: TASK,
                ratePurposeEnumId: "RaprClient",
                rateTypeEnumId: "RatpStandard",
                rateAmount: "179.25",
                rateCurrencyUomId: "USD"
            }
            const mismatched = act(path, {...rate, workEffortId: "WTSPEC2"})
            const created = act(path, {...rate, workEffortId: PROJECT})
            return {mismatched, created}
        })
    },
    then({mismatched, created}) {
        mismatched.errors.includes("Choose a task available in the selected project")
        created.errors == ""
        const row = one("mantle.humanres.rate.RateAmount", {workEffortId: TASK, ratePurposeEnumId: "RaprClient"})
        String(row.rateAmount) == "179.25"
        count("mantle.humanres.rate.RateAmount", {workEffortId: TASK, ratePurposeEnumId: "RaprClient"}) == 1
    }
})

feature("a rate of no project is of the user's organization, listed for them and changed by them", {
    when() {
        return asUser(WORK, () => {
            const created = act("apps/marble/HumanRes/EditRateAmounts/createRateAmount", {
                ratePurposeEnumId: "RaprClient",
                rateTypeEnumId: "RatpStandard",
                partyId: TRIAGE,
                rateAmount: "88",
                rateCurrencyUomId: "USD"
            })
            const RATE = {partyId: TRIAGE, ratePurposeEnumId: "RaprClient"}
            const made = one("mantle.humanres.rate.RateAmount", RATE)
            // the screen's own reads, without the screen's grant
            const shown = sys(() => {
                const may = ec.service
                    .sync()
                    .name("mantle.work.ProjectBillingServices.check#RateAccess")
                    .parameters({need: "none"})
                    .call()
                return ec.resource.script("component://mr-mantle/service/mantle/humanres/RateAccess.js").readable([made], may)
            })
            const changed = act("apps/marble/HumanRes/EditRateAmounts/updateRateAmount", {
                rateAmountId: made.rateAmountId,
                rateAmount: "90"
            })
            return {created, made, shown, changed, after: one("mantle.humanres.rate.RateAmount", RATE)}
        })
    },
    then({created, made, shown, changed, after}) {
        created.errors == ""
        made.organizationPartyId == ORG
        shown.length == 1 && shown[0].canChange == true
        changed.errors == ""
        Number(String(after.rateAmount)) == 90
    }
})

feature("a purchase request's lines and parties are its requester's on the request pages, and not another's of the organization", {
    when() {
        const requestId = "SPEC_WT_PUR"
        sys(() => make("mantle.request.Request", {
            requestId,
            organizationPartyId: ORG,
            requestTypeEnumId: "RqtPurchase",
            statusId: "ReqDraft",
            requestName: "Wt spec chairs",
            filedByPartyId: WORK
        }))
        const page = "apps/marble/Request/"
        const line = () => one("mantle.request.RequestItem", {requestId})
        const requester = asUser(WORK, () => {
            const added = act(page + "EditRequestItems/addRequestItem", {requestId, description: "Chairs", quantity: "2", maximumAmount: "80"})
            const changed = act(page + "EditRequestItems/updateRequestItem", {
                requestId, requestItemSeqId: line().requestItemSeqId, description: "Chairs", quantity: "3", maximumAmount: "80"})
            const party = act(page + "EditRequest/addParty", {requestId, partyId: CLIENT, roleTypeId: "Customer"})
            return [added, changed, party].map(out => out.errors)
        })
        const other = asUser(TRIAGE, () => [
            act(page + "EditRequestItems/addRequestItem", {requestId, description: "Desk", quantity: "1"}),
            act(page + "EditRequest/assignToMe", {requestId})
        ].map(out => out.errors))
        return {requester, other, line: line(), lines: count("mantle.request.RequestItem", {requestId}),
            customers: count("mantle.request.RequestParty", {requestId, partyId: CLIENT, roleTypeId: "Customer"}),
            assignees: count("mantle.request.RequestParty", {requestId, roleTypeId: "Assignee"})}
    },
    then({requester, other, line, lines, customers, assignees}) {
        requester == ["", "", ""]
        lines == 1 && toDecimal(line.quantity).toNumber() == 3 && line.statusId == "ReqDraft"
        customers == 1
        other.every(errors => errors.includes("PERMISSION_DENIED")) && assignees == 0
    }
})
