// Whether Marble's screens show or change a record, by Mantle's rule for it inside the user's organizations (Mantle
// search/SearchScope.js hitHidden, the universal search's per-hit rule; plans/archive/Security-Review.md SEC-DAT-98): a confidential
// HR case, a maintenance request or work order outside the user's Maintenance reach, a protected People task, a confidential
// Smithy issue's task and a person who is only an applicant are kept from the user; so are a request of a members-only project or
// a restricted queue, and a task the user does not see (Mantle work/WorkAccess.js seenWork). Each answer is kept for the request
// (ec.context), as a transition and its screen ask it of the same record. CC0 plus patent grant.
// hemp: mr-marble:outline/FindParties
const scope = ec.resource.script("component://mr-mantle/service/mantle/search/SearchScope.js")
const entities = {MantleRequest: ["mantle.request.Request", "requestId"], MantleTask: ["mantle.work.effort.WorkEffort", "workEffortId"],
    MantleParty: ["mantle.party.Party", "partyId"]}
// kept by user and by whether authorization is on too: both can change within one context (a sign-in, an internal render)
function memoOf(documentId) {
    const memo = ec.context.get("recordScopeMemo") || {}
    if (!ec.context.get("recordScopeMemo")) ec.context.put("recordScopeMemo", memo)
    const prefix = (ec.user.userId || "") + "|" + ec.artifactExecution.authzDisabled() + "|" + documentId + ":"
    return {
        has: id => prefix + id in memo,
        get: id => memo[prefix + id],
        set: (id, answer) => (memo[prefix + id] = answer)
    }
}
function hidden(documentId, id) {
    if (!id) return false
    const memo = memoOf(documentId)
    if (memo.has(id)) return memo.get(id)
    const [entity, field] = entities[documentId]
    const authzOn = !ec.artifactExecution.authzDisabled()
    const row = ec.entity.find(entity).condition(field, id).disableAuthz().one()
    // a members-only project, a restricted task and a restricted queue are the user's by their organizations, which only a
    // call with authorization on has: a task by the work the user sees, a request asked once more
    if (row && authzOn && documentId === "MantleTask") return memo.set(id, !work().seenWork([id]).size)
    const kept = () => !!row && scope.hitHidden(documentId, row, ec.user.userAccount?.partyId || null)
    if (authzOn) ec.artifactExecution.disableAuthz()
    let answer
    try {
        answer = kept()
    } finally {
        if (authzOn) ec.artifactExecution.enableAuthz()
    }
    if (!answer && authzOn && documentId === "MantleRequest" && (row?.rootWorkEffortId || row?.requestCategoryId)) answer = kept()
    return memo.set(id, answer)
}
const work = () => ec.resource.script("component://mr-mantle/service/mantle/work/WorkAccess.js")
// The tasks of a list, of the ids given those kept from the user: what the user sees is asked once for all of them, and kept for
// taskHidden
function hiddenTasks(workEffortIds) {
    const ids = Array.from(new Set(Array.from(workEffortIds || []).filter(id => id)))
    const memo = memoOf("MantleTask")
    if (!ec.artifactExecution.authzDisabled()) {
        const asked = ids.filter(id => !memo.has(id))
        const seen = work().seenWork(asked)
        for (const id of asked) memo.set(id, !seen.has(id))
    }
    return new Set(ids.filter(id => hidden("MantleTask", id)))
}
// The organization can change during intake. Recheck the authorized row on each request and transition,
// before the record-specific rules (which also run for an internal screen render with authz disabled).
const requestHidden = requestId => !!requestId &&
    (!ec.entity.find("mantle.request.Request").condition("requestId", requestId).useCache(false).one() ||
        hidden("MantleRequest", requestId))
const taskHidden = workEffortId => hidden("MantleTask", workEffortId)
const partyHidden = partyId => hidden("MantleParty", partyId)

// My Account's grants have no organization filter, as a customer reads their own requests and orders there; so its look-ups of
// parties and facilities ask here for the user's own organizations. Null elsewhere (the area's filters say) and for one of
// every organization.
function myAccountOrganizations() {
    const frames = Array.from(ec.artifactExecution.getStackArray() || [])
    if (!frames.some(frame => frame.name === "component://mr-marble/screen/MyAccount.xml")) return null
    const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    return access.systemAdmin() ? null : Array.from(access.organizations().filterOrgIds || [])
}
;({requestHidden, taskHidden, hiddenTasks, partyHidden, myAccountOrganizations})
