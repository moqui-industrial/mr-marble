// The internal notes of a support case on Marble's request and task pages (template/party/RequestThread.js, by Mantle's
// request/CaseNotes.js, whose rule is tested in mr-mantle test/request/CaseNotes.spec.js): a member of the queue's service team reads the
// whole conversation, replies and answers it; a colleague reads what was said with the customer and their own notes, and a comment is not
// offered for deletion while it has a reply. A request that is no case shows its notes. MarbleErpWork users with authorization on.
// Run: ./moq test mr-marble --spec RequestCaseNotes
const webroot = "component://webroot/screen/webroot.xml"
const prefix = "SPEC_RCN_"
const ORG = prefix + "ORG",
    TEAM = prefix + "TEAM",
    QUEUE = prefix + "QUEUE",
    MEMBER = prefix + "MEMBER",
    COLLEAGUE = prefix + "COLLEAGUE",
    CASE = prefix + "CASE",
    PLAIN = prefix + "PLAIN",
    PROJECT = prefix + "PROJECT",
    TASK = prefix + "TASK"
const REQUEST = "mantle.request.Request",
    EVENT = "mantle.party.communication.CommunicationEvent"
const events = {}

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => sys(() => call("create#" + entity, values))
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
function asUser(userId, run) {
    signIn(userId.toLowerCase())
    // the organizations the filters hold to, as marble.xml sets them for each page
    sys(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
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
const thread = () => ec.resource.script("component://mr-marble/template/party/RequestThread.js")
const onPage = (userId, run) =>
    asUser(userId, () => ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Request.xml", run))
const idsOf = list => Array.from(list, event => event.communicationEventId).sort()
const write = (userId, requestId, body, audienceEnumId) =>
    asUser(userId, () =>
        sys(() =>
            ec.resource
                .script("component://mr-mantle/service/mantle/record/RecordNotes.js")
                .create(REQUEST, requestId, {body, audienceEnumId})
        )
    )

spec({
    setupSpec() {
        signIn("john.doe")
        for (const [partyId, ownerPartyId] of [[ORG], [TEAM, ORG]]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization", ownerPartyId})
            make("mantle.party.Organization", {partyId, organizationName: partyId})
        }
        make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
        for (const partyId of [MEMBER, COLLEAGUE]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
            make("moqui.security.UserAccount", {
                userId: partyId,
                username: partyId.toLowerCase(),
                partyId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpWork", userId: partyId, fromDate: 0})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: partyId,
                fromRoleTypeId: "Employee",
                toPartyId: ORG,
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        }
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtServiceTeam",
            fromPartyId: MEMBER,
            toPartyId: TEAM,
            fromDate: 0
        })
        make("mantle.request.RequestCategory", {requestCategoryId: QUEUE, ownerPartyId: ORG, description: "Spec queue"})
        make("mantle.request.support.ServiceQueue", {
            serviceQueueId: QUEUE,
            requestCategoryId: QUEUE,
            responsibleTeamPartyId: TEAM,
            visibilityEnumId: "SqvOrganization",
            fromDate: 0
        })
        for (const requestId of [CASE, PLAIN])
            make(REQUEST, {
                requestId,
                requestName: "Spec " + requestId,
                requestTypeEnumId: "RqtSupport",
                statusId: "ReqSubmitted",
                organizationPartyId: ORG,
                requestCategoryId: requestId === CASE ? QUEUE : null
            })
        if (!sys(() => ec.entity.find("mantle.request.support.CaseProfile").condition("requestId", CASE).count()))
            make("mantle.request.support.CaseProfile", {requestId: CASE, intakeCategoryId: QUEUE})
        events.shared = write(MEMBER, CASE, "Said with the customer", "RecExternal")
        events.internal = write(MEMBER, CASE, "For the team", "RecInternal")
        events.own = write(COLLEAGUE, CASE, "A colleague's note", "RecInternal")
        events.plain = write(MEMBER, PLAIN, "A request's note", "RecInternal")
        // the team's replies: one to the colleague's note, and one to that
        events.reply = prefix + "REPLY"
        events.nested = prefix + "NESTED"
        for (const [communicationEventId, parentCommEventId] of [
            [events.reply, events.own],
            [events.nested, events.reply]
        ])
            make(EVENT, {
                communicationEventId,
                communicationEventTypeId: "Comment",
                fromPartyId: MEMBER,
                parentCommEventId,
                rootCommEventId: events.own,
                body: "Reply",
                statusId: "CeReceived",
                entryDate: ec.user.nowTimestamp
            })
        make("mantle.work.effort.WorkEffort", {
            workEffortId: PROJECT,
            workEffortTypeEnumId: "WetProject",
            workEffortName: "Spec case project",
            statusId: "WeInProgress",
            visibilityEnumId: "WevWorkGroup",
            ownerPartyId: ORG
        })
        make("mantle.work.effort.WorkEffort", {
            workEffortId: TASK,
            workEffortTypeEnumId: "WetTask",
            workEffortName: "Spec case task",
            rootWorkEffortId: PROJECT,
            statusId: "WeInPlanning",
            ownerPartyId: ORG
        })
        for (const communicationEventId of [events.shared, events.internal, events.plain])
            make("mantle.work.effort.WorkEffortCommEvent", {workEffortId: TASK, communicationEventId})
    },
    cleanupSpec() {
        signIn("john.doe")
    }
})

feature("the request page lists the whole conversation for the service team, and the customer's side and their own notes for a colleague", {
    when() {
        const listed = userId => onPage(userId, () => idsOf(thread().list(CASE)))
        return {
            member: listed(MEMBER),
            colleague: listed(COLLEAGUE),
            plain: onPage(COLLEAGUE, () => idsOf(thread().list(PLAIN)))
        }
    },
    then({member, colleague, plain}) {
        member == [events.shared, events.internal, events.own].sort()
        colleague == [events.shared, events.own].sort()
        plain == [events.plain]
    }
})

feature("a comment's replies are the team's to read, and a comment with replies is not offered for deletion", {
    when() {
        const replies = userId => onPage(userId, () => idsOf(thread().list(CASE, events.own)))
        const own = sys(() => ec.entity.find(EVENT).condition("communicationEventId", events.own).one())
        const screens = () => ec.resource.script("component://mr-marble/template/work/WorkScreens.js")
        return {
            member: replies(MEMBER),
            colleague: replies(COLLEAGUE),
            answered: onPage(COLLEAGUE, () => [events.own, events.shared].map(id => thread().answered(id))),
            may: onPage(COLLEAGUE, () => screens().commentMay(own, thread().list(CASE, events.own)))
        }
    },
    then({member, colleague, answered, may}) {
        member == [events.reply, events.nested].sort()
        colleague == []
        answered == [true, false]
        may == {edit: true, delete: false}
    }
})

feature("a message of the case is opened, to answer or change it, by who reads it", {
    when() {
        const opens = (userId, communicationEventId, editing = false) =>
            onPage(userId, () => {
                try {
                    return thread().get(CASE, communicationEventId, editing).communicationEventId === communicationEventId
                } catch (error) {
                    ec.message.clearErrors()
                    if (!String(error.message).includes("RECORD_UNAVAILABLE")) throw error
                    return false
                }
            })
        return {
            member: [events.internal, events.reply].map(id => opens(MEMBER, id)),
            colleague: [events.shared, events.internal].map(id => opens(COLLEAGUE, id)),
            ownEdit: opens(COLLEAGUE, events.own, true)
        }
    },
    then({member, colleague, ownEdit}) {
        member == [true, true]
        colleague == [true, false]
        ownEdit == true
    }
})

feature("a task's comments that are also a case's follow the same rule", {
    when() {
        const listed = userId =>
            asUser(userId, () =>
                ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Task.xml", () =>
                    idsOf(
                        thread().shown(
                            ec.entity.find("mantle.work.effort.WorkEffortCommEventDetail").condition("workEffortId", TASK).list()
                        )
                    )
                )
            )
        return {member: listed(MEMBER), colleague: listed(COLLEAGUE)}
    },
    then({member, colleague}) {
        member == [events.shared, events.internal, events.plain].sort()
        colleague == [events.shared, events.plain].sort()
    }
})
