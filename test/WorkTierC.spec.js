// Work's tier C wiring (plan/MR-Upgrade.md §6.12 C; plan/impl-r3-work.md), as non-ADMIN users with artifact authorization on, by
// transition posts and records, no render (Find Project's columns are checked on WorkProjects' one html render):
// - Edit Request's Resolve needs a resolution and a note, and completes the request with the note on its conversation; Convert to
//   project makes the project, the request its own and In Progress, for one who manages projects, refused to one who does not;
// - Rates' Which rate finds a project's client rate before a rate of no project and says why, for one who manages money, refused to
//   one who does not;
// - Find Project's selected Hold holds a project its manager manages and refuses another organization's (not found);
// - Task Summary's Labels make and add a label of the task's organization, Repeat sets the task's rule, and Related adds a
//   dependency with its lag; another organization's user is refused;
// - My Account's expense claim made, its description and line written through Mantle, submitted; Human Resources' Expense
//   Claims' Approve of it by an expense manager of the employer is refused by Mantle as not theirs to decide.
// The rules are Mantle's (mr-mantle test/work/WorkTaskAccess, test/humanres/ExpenseInvoiceSubmit and the People expense specs).
// Run: ./moq test mr-marble --spec WorkTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_WT_ORG",
    OTHER_ORG = "SPEC_WT_ORG2",
    CLIENT = "SPEC_WT_CLIENT",
    WORK = "SPEC_WT_WORK",
    OUTSIDER = "SPEC_WT_OUTSIDER",
    TRIAGE = "SPEC_WT_TRIAGE",
    CLAIMANT = "SPEC_WT_CLAIMANT",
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
    login(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login(before)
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

spec({
    setupSpec() {
        login("john.doe")
        sys(() => {
            for (const [partyId, name, roleTypeId] of [
                [ORG, "Wt Spec Org", "OrgInternal"],
                [OTHER_ORG, "Wt Spec Other Org", "OrgInternal"],
                [CLIENT, "Wt Spec Client", "Customer"]
            ]) {
                make("mantle.party.Party", {partyId, pseudoId: partyId, partyTypeEnumId: "PtyOrganization"})
                make("mantle.party.Organization", {partyId, organizationName: name})
                make("mantle.party.PartyRole", {partyId, roleTypeId})
            }
            make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: ORG, baseCurrencyUomId: "USD"})
            person(WORK, "MarbleErpWork", ORG)
            person(OUTSIDER, "MarbleErpWork", OTHER_ORG)
            person(CLAIMANT, "MarbleErpWork", ORG)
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
                    requestTypeEnumId: "RqtSupport",
                    statusId: "ReqSubmitted",
                    requestName: "Wt spec " + requestId,
                    description: "Asked by the client"
                })
                make("mantle.request.RequestParty", {requestId, partyId: CLIENT, roleTypeId: "Customer", fromDate: since})
            }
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

feature("Which rate finds the project's client rate and why, for one who manages money only", {
    when() {
        const which = userId =>
            asUser(userId, () =>
                sys(() => {
                    ec.message.pushErrors()
                    try {
                        const answer = ec.resource
                            .script("component://mr-marble/template/work/RateWhich.js")
                            .which({partyId: WORK, workEffortId: TASK, rateCurrencyUomId: "USD"})
                        return {answer, errors: ec.message.hasError() ? ec.message.getErrorsString() : ""}
                    } finally {
                        ec.message.clearErrors()
                        ec.message.popErrors()
                    }
                })
            )
        const manager = which(WORK)
        const triage = which(TRIAGE)
        return {manager, triage}
    },
    then({manager, triage}) {
        manager.errors == ""
        manager.answer.client.rateAmountId == "SPEC_WT_RATE_PRJ"
        manager.answer.client.why.includes("the project's rate")
        manager.answer.worker.found == false
        triage.answer == null
        triage.errors.includes("Rates are for those who manage money or payroll")
    }
})

feature("Find Project's selected Hold: the manager's project held, another organization's not found", {
    when() {
        const hold = (userId, ids) =>
            asUser(userId, () =>
                act("apps/marble/Project/FindProject/actOnSelected", {selectedProjectIds: ids, selectedAction: "hold"})
            )
        const outsider = hold(OUTSIDER, PROJECT)
        const afterOutsider = one("mantle.work.effort.WorkEffort", {workEffortId: PROJECT}).statusId
        const work = hold(WORK, PROJECT)
        return {outsider, afterOutsider, work}
    },
    then({outsider, afterOutsider, work}) {
        outsider.messages.includes(`Project ${PROJECT} not held: not found`)
        afterOutsider == "WeInProgress"
        work.messages.includes(`Project ${PROJECT} held`)
        one("mantle.work.effort.WorkEffort", {workEffortId: PROJECT}).statusId == "WeOnHold"
    }
})

feature("a task's label made and added, its repeat rule set, a dependency with a lag; another organization's user refused", {
    when() {
        return asUser(WORK, () => {
            // the project is held by the feature above: a held project's work still changes (only a closed one is read only)
            const outsider = asUser(OUTSIDER, () =>
                act("apps/marble/Task/TaskSummary/addLabel", {workEffortId: TASK, newLabelName: "Wt urgent"})
            )
            const labelled = act("apps/marble/Task/TaskSummary/addLabel", {workEffortId: TASK, newLabelName: "Wt urgent"})
            const label = one("mantle.work.effort.WorkEffortCategory", {
                description: "Wt urgent",
                categoryTypeEnumId: "WcatLabel"
            })
            const applied = count("mantle.work.effort.WorkEffortCategoryAppl", {workEffortId: TASK})
            const repeated = act("apps/marble/Task/TaskSummary/setRepeat", {
                workEffortId: TASK,
                frequency: "WEEKLY",
                repeatInterval: "2"
            })
            const rule = one("mantle.work.effort.WorkEffortRecurrence", {workEffortId: TASK})
            const shown = sys(() => ec.resource.script("component://mr-marble/template/work/TaskLabels.js").repeatOf(TASK))
            const related = act("apps/marble/Task/EditRelated/addRelated", {
                workEffortId: TASK,
                fromWorkEffortId: TASK,
                toWorkEffortId: TASK2,
                workEffortAssocTypeEnumId: "WeatDependsOn",
                lagDays: "3"
            })
            return {outsider, labelled, label, applied, repeated, rule, shown, related}
        })
    },
    then({outsider, labelled, label, applied, repeated, rule, shown, related}) {
        outsider.errors != ""
        labelled.errors == ""
        label.ownerPartyId == ORG
        applied == 1
        repeated.errors == ""
        rule.rrule == "FREQ=WEEKLY;INTERVAL=2"
        shown.text == "Every 2 weeks"
        related.errors == ""
        Number(String(one("mantle.work.effort.WorkEffortAssoc", {workEffortId: TASK, toWorkEffortId: TASK2}).lagDays)) == 3
    }
})

feature("an expense claim made and submitted in My Account through Mantle; Expense Claims' Approve of it not the manager's", {
    when() {
        const claim = asUser(CLAIMANT, () => {
            const made = act("apps/my/Expense/FindExpenseInvoice/createClaim", {
                partyRelationshipId: one("mantle.party.PartyRelationship", {
                    fromPartyId: CLAIMANT,
                    relationshipTypeEnumId: "PrtEmployee"
                }).partyRelationshipId,
                purpose: "Wt spec trip",
                operationKey: "spec-wt-claim"
            })
            const invoiceId = one("mantle.humanres.expense.ExpenseClaim", {partyId: CLAIMANT})?.invoiceId
            const described = act("apps/my/Expense/EditExpenseInvoice/updateInvoice", {
                invoiceId,
                description: "Wt spec visit"
            })
            const line = act("apps/my/Expense/EditExpenseInvoiceItems/createInvoiceItem", {
                invoiceId,
                itemTypeEnumId: "ItemExpTravAir",
                description: "Fare",
                amount: "40"
            })
            const submitted = act("apps/my/Expense/EditExpenseInvoice/submitInvoice", {invoiceId})
            return {made, invoiceId, described, line, submitted}
        })
        const approve = asUser(WORK, () =>
            act("apps/marble/HumanRes/FindExpenseClaim/actOnSelected", {selectedInvoiceIds: claim.invoiceId})
        )
        return {claim, approve}
    },
    then({claim, approve}) {
        claim.made.errors == ""
        !!claim.invoiceId
        claim.described.errors == ""
        one("mantle.account.invoice.Invoice", {invoiceId: claim.invoiceId}).description == "Wt spec visit"
        claim.line.errors == ""
        claim.submitted.errors == ""
        one("mantle.humanres.expense.ExpenseClaim", {invoiceId: claim.invoiceId}).statusEnumId == "EcsSubmitted"
        approve.messages.includes(`Claim ${claim.invoiceId} not approved`)
        one("mantle.humanres.expense.ExpenseClaim", {invoiceId: claim.invoiceId}).statusEnumId == "EcsSubmitted"
    }
})
