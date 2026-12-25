// Request intake through the same area grants as Marble's find and edit, and through direct service calls.
// Exercise BOSS admin grants when installed. The client, HR case and support screens have their own rules.
const area = "component://mr-marble/screen/SimpleScreens/Request.xml"
const request = "mantle.request.Request"
const service = "mantle.request.RequestServices."
const prefix = "SPEC_RQV_"
const filer = prefix + "FILER"
const stranger = prefix + "OTHER"
const customerAdmin = prefix + "CS"
const accountingAdmin = prefix + "GL"
const team = prefix + "TEAM"
const category = prefix + "QUEUE"
const org = prefix + "ORG"
const hasBoss = () => !!ec.factory.getComponentBaseLocations()["mr-boss"]

function user(partyId, group = null) {
    call("create#mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    call("create#mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
    call("create#moqui.security.UserAccount", {
        userId: partyId, username: partyId.toLowerCase(), partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"
    })
    for (const userGroupId of ["MarbleErpWork", group].filter(Boolean))
        call("create#moqui.security.UserGroupMember", {userId: partyId, userGroupId, fromDate: 0})
}

function system(run) {
    const disabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!disabled) ec.artifactExecution.enableAuthz()
    }
}

function as(partyId, run, location = area) {
    const disabled = ec.artifactExecution.authzDisabled()
    if (!ec.user.internalLoginUser(partyId.toLowerCase())) throw new Error("Login failed " + partyId)
    try {
        system(() => call("mantle.party.PartyServices.setup#UserOrganizationInfo", {}))
        ec.artifactExecution.enableAuthz()
        return ec.artifactExecution.runAsUser(location, run)
    } finally {
        if (disabled) ec.artifactExecution.disableAuthz()
        ec.user.internalLoginUser("john.doe")
    }
}

function seen(requestId) {
    const listed = ec.entity.find("mantle.request.RequestAndParty").condition("requestId", requestId)
        .selectField("requestId").distinct(true).useCache(false).list()
    const opened = ec.entity.find(request).condition("requestId", requestId).useCache(false).one()
    return [listed.length > 0, !!opened]
}

function change(requestId) {
    try {
        call(service + "update#Request", {requestId, requestName: "Updated by " + ec.user.userId})
        return ""
    } catch (error) {
        ec.message.clearErrors()
        return String(error.message)
    }
}

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            user(filer)
            user(stranger)
            if (hasBoss()) {
                user(customerAdmin, "BOSS_CUSTOMER_SERVICE_ADMIN")
                user(accountingAdmin, "BOSS_ACCOUNTING_ADMIN")
            }
            for (const partyId of [org, team]) call("create#mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
            call("create#mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
        })
    }
})

feature("an intake stays with the filer until the service organization takes it", {
    when() {
        const requestId = as(filer, () => call(service + "create#Request", {
            requestName: "A new support request", requestTypeEnumId: "RqtSupport"
        }).requestId)
        const own = as(filer, () => seen(requestId))
        const other = as(stranger, () => seen(requestId))
        const denial = as(stranger, () => change(requestId))
        const edited = as(filer, () => change(requestId))
        system(() => call("update#" + request, {requestId, organizationPartyId: org}))
        const after = as(filer, () => seen(requestId))
        const deniedAfter = as(filer, () => change(requestId))
        return {own, other, denial, edited, after, deniedAfter}
    },
    then({own, other, denial, edited, after, deniedAfter}) {
        own == [true, true]
        other == [false, false]
        denial.includes("not found")
        edited == ""
        after == [false, false]
        deniedAfter.includes("not found")
    }
})

feature("unassigned support belongs to Customer Service and neither kind of admin opens a confidential case", {
    when() {
        if (!hasBoss()) skip("BOSS area grants are not installed")
        const support = prefix + "SUPPORT"
        const confidential = prefix + "CASE"
        system(() => {
            call("create#" + request, {requestId: support, requestTypeEnumId: "RqtSupport", statusId: "ReqDraft"})
            call("create#" + request, {requestId: confidential, requestTypeEnumId: "RqtHrCase", statusId: "ReqDraft"})
        })
        const read = () => ({support: seen(support), confidential: seen(confidential)})
        return {
            customer: as(customerAdmin, read, "component://mr-boss/screen/CustomerService.xml"),
            accounting: as(accountingAdmin, read, "component://mr-boss/screen/Accounting.xml"),
            marble: as(customerAdmin, read)
        }
    },
    then({customer, accounting, marble}) {
        customer.support == [true, true]
        customer.confidential == [false, false]
        accounting.support == [false, false]
        accounting.confidential == [false, false]
        marble.support == [true, true]
    }
})

feature("a system administrator on Marble's root sees ordinary requests but needs a role on a confidential case", {
    when() {
        const support = prefix + "ASSIGNED"
        const confidential = prefix + "PRIVATE"
        system(() => {
            call("create#" + request, {requestId: support, organizationPartyId: org, requestTypeEnumId: "RqtSupport", statusId: "ReqDraft"})
            call("create#" + request, {requestId: confidential, requestTypeEnumId: "RqtHrCase", statusId: "ReqDraft"})
        })
        return as("john.doe", () => ({support: seen(support), confidential: seen(confidential)}),
            "component://mr-marble/screen/marble.xml")
    },
    then({support, confidential}) {
        support == [true, true]
        confidential == [false, false]
    }
})

feature("a restricted queue follows current service team membership, and once it has ended the assignee", {
    when() {
        const requestId = prefix + "RESTRICTED"
        const agent = prefix + "AGENT"
        const other = prefix + "NONMEMBER"
        system(() => {
            for (const id of [agent, other]) {
                user(id)
                call("create#mantle.party.PartyRelationship", {
                    fromPartyId: id, toPartyId: org, toRoleTypeId: "OrgInternal", relationshipTypeEnumId: "PrtAgent", fromDate: 0
                })
            }
            call("update#mantle.party.Party", {partyId: team, ownerPartyId: org})
            call("create#mantle.request.RequestCategory", {requestCategoryId: category, ownerPartyId: org})
            call("create#mantle.request.support.ServiceQueue", {
                serviceQueueId: category, requestCategoryId: category, responsibleTeamPartyId: team,
                visibilityEnumId: "SqvRestricted", fromDate: 0
            })
            call("create#" + request, {
                requestId, requestTypeEnumId: "RqtSupport", requestCategoryId: category, statusId: "ReqDraft"
            })
            call("create#mantle.party.PartyRelationship", {
                fromPartyId: agent, toPartyId: team, relationshipTypeEnumId: "PrtServiceTeam", fromDate: 0
            })
        })
        const both = () => ({
            member: as(agent, () => seen(requestId)),
            outside: as(other, () => seen(requestId))
        })
        const current = both()
        system(() => {
            call("update#mantle.request.support.ServiceQueue", {serviceQueueId: category, thruDate: 1})
            call("create#mantle.request.RequestParty", {requestId, partyId: other, roleTypeId: "Assignee", fromDate: 0})
        })
        return {current, ended: both()}
    },
    then({current, ended}) {
        current.member == [true, true]
        current.outside == [false, false]
        ended.member == [false, false]
        ended.outside == [true, true]
    }
})

feature("a project member can see its request across organizations and an unrelated user cannot", {
    when() {
        const requestId = prefix + "PROJECT_REQ"
        const workEffortId = prefix + "PROJECT"
        system(() => {
            call("create#mantle.work.effort.WorkEffort", {
                workEffortId, workEffortTypeEnumId: "WetProject", ownerPartyId: org, visibilityEnumId: "WevRestricted"
            })
            call("create#mantle.work.effort.WorkEffortParty", {
                workEffortId, partyId: filer, roleTypeId: "Worker", fromDate: 0
            })
            call("create#" + request, {
                requestId, requestTypeEnumId: "RqtBugFix", rootWorkEffortId: workEffortId, statusId: "ReqDraft"
            })
        })
        return {member: as(filer, () => seen(requestId)), other: as(stranger, () => seen(requestId))}
    },
    then({member, other}) {
        member == [true, true]
        other == [false, false]
    }
})

feature("request policies and work labels stay inside their organizations, with shared labels available", {
    when() {
        const userId = prefix + "CONFIG"
        const policy = "mantle.request.support.ServiceLevelPolicy"
        const label = "mantle.work.effort.WorkEffortCategory"
        const visible = (name, field, key) => !!ec.entity.find(name).condition(field, key).one()
        system(() => {
            user(userId)
            call("create#mantle.party.PartyRelationship", {
                fromPartyId: userId, toPartyId: org, toRoleTypeId: "OrgInternal", relationshipTypeEnumId: "PrtAgent", fromDate: 0
            })
            for (const owner of [org, team]) {
                call("create#" + policy, {serviceLevelPolicyId: owner, organizationPartyId: owner})
                call("create#" + label, {workEffortCategoryId: owner, ownerPartyId: owner})
            }
            call("create#" + label, {workEffortCategoryId: userId})
        })
        return as(userId, () => ({
            policies: [org, team].map(key => visible(policy, "serviceLevelPolicyId", key)),
            labels: [org, team, userId].map(key => visible(label, "workEffortCategoryId", key))
        }))
    },
    then({policies, labels}) {
        policies == [true, false]
        labels == [true, false, true]
    }
})
