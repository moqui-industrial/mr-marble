// The request pages and their standalone reply and edit dialogs use the same visibility check.
// A thread belongs to a request through its root. A hidden ancestor hides its replies too.
// What Mantle keeps from the user stays out, on the task page's comments too: the messages of a People case (PeopleCases.js) and
// the internal ones of a support case, which who may open or handles the case reads (CaseNotes.js).
// hemp: mr-marble:outline/Requests
const notes = ec.resource.script("component://mr-mantle/service/mantle/record/RecordNotes.js")
const cases = ec.resource.script("component://mr-mantle/service/mantle/request/CaseAudience.js")
const EVENT = "mantle.party.communication.CommunicationEvent"
function unavailable() {
    throw new Error("RECORD_UNAVAILABLE: The request message is not available")
}
function external() {
    return (
        !!ec.context.get("externalRequestFiles") ||
        ec.user.hasPermission("EXTERNAL_USER") ||
        ec.user.hasPermission("PROJECT_CLIENT")
    )
}
// A client uses its grant's attachment filter. My Account and staff have already checked the parent,
// including for intake without an organization and cross-organization project members. These paths
// cannot use an organization stamp to decide which files belong to the request.
function files(requestId) {
    if (!requestId) unavailable()
    const query = ec.user.hasPermission("PROJECT_CLIENT")
        ? ec.entity.find("mantle.record.RecordContent")
              .condition({recordEntityName: "mantle.request.Request", recordId: requestId})
              .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
        : ec.resource.script("component://mr-mantle/service/mantle/record/RecordContent.js")
              .find("mantle.request.Request", requestId)
    if (external()) query.condition("audienceEnumId", "RecExternal")
    return query
}
function file(requestId, recordContentId) {
    const row = recordContentId && files(requestId).condition("recordContentId", recordContentId).limit(1).list()[0]
    if (!row) throw new Error("CONTENT_UNAVAILABLE: Content is not on this request")
    return row
}
function requestParty(requestId) {
    const partyId = ec.user.userAccount?.partyId
    if (
        !partyId ||
        !requestId ||
        !ec.entity
            .find("mantle.request.RequestParty")
            .condition({requestId, partyId})
            .conditionDate("fromDate", "thruDate", null)
            .count()
    )
        unavailable()
    return partyId
}
function readable(event, partyId) {
    if (!event) return false
    if (!partyId) return true
    if (!cases.allows(event, partyId) || ["CeCancelled", "CeBounced", "CeInProgress", "CeReady"].includes(event.statusId)) return false
    if (event.fromPartyId === partyId) return true
    if (event.toPartyId !== partyId) return false
    if (!event.emailMessageId) return true
    const mail = ec.entity.find("moqui.basic.email.EmailMessage").condition("emailMessageId", event.emailMessageId).one()
    return mail?.statusId === "ES_SENT"
}
const hiddenEventIds = ids =>
    ["PeopleCases.js", "CaseNotes.js"].flatMap(name =>
        Array.from(ec.resource.script("component://mr-mantle/service/mantle/request/" + name).hiddenEventIds(ids))
    )
// The messages of a page's list that the user reads. The replies of one thread (nested) are drawn below what they answer, so one
// below a hidden reply is left out with it, and the page draws no empty place for it.
function shown(events, nested = false) {
    const all = Array.from(events || [])
    const hidden = new Set(all.length ? hiddenEventIds(all.map(event => event.communicationEventId)) : [])
    if (!hidden.size) return all
    if (!nested) return all.filter(event => !hidden.has(event.communicationEventId))
    const byId = new Map(all.map(event => [event.communicationEventId, event]))
    const below = (event, seen = new Set()) => {
        if (!event || seen.has(event)) return false
        return hidden.has(event.communicationEventId) || below(byId.get(event.parentCommEventId), seen.add(event))
    }
    return all.filter(event => !below(event))
}
// Whether a message has replies, those the user does not read among them: Mantle deletes only one without any.
function answered(communicationEventId) {
    const cf = ec.entity.conditionFactory
    return ec.entity.find(EVENT)
        .condition(cf.makeCondition([
            cf.makeCondition("parentCommEventId", "equals", communicationEventId),
            cf.makeCondition("rootCommEventId", "equals", communicationEventId)
        ], "or"))
        .condition("communicationEventId", "not-equals", communicationEventId)
        .disableAuthz().count() > 0
}
function list(requestId, rootCommEventId = null) {
    const partyId = external() ? requestParty(requestId) : null
    const query = rootCommEventId
        ? ec.entity.find(EVENT).condition("rootCommEventId", rootCommEventId)
        : ec.entity.find("mantle.request.RequestCommEventDetail").condition("requestId", requestId)
    return shown(query.orderBy("entryDate").list(), !!rootCommEventId).filter(event => readable(event, partyId))
}
function get(requestId, communicationEventId, editing = false) {
    if (!requestId || !communicationEventId) unavailable()
    const partyId = external() ? requestParty(requestId) : null
    const find = id => ec.entity.find(EVENT).condition("communicationEventId", id).one()
    const event = find(communicationEventId)
    const seen = new Set()
    let parent = event
    while (true) {
        if (!readable(parent, partyId) || hiddenEventIds([parent.communicationEventId]).length || seen.has(parent.communicationEventId))
            unavailable()
        if (
            ec.entity
                .find("mantle.request.RequestCommEvent")
                .condition({requestId, communicationEventId: parent.communicationEventId})
                .count()
        )
            break
        seen.add(parent.communicationEventId)
        if (!parent.parentCommEventId || editing) unavailable()
        parent = find(parent.parentCommEventId)
    }
    if (
        editing &&
        (!event.fromPartyId || event.fromPartyId !== ec.user.userAccount?.partyId || event.communicationEventTypeId !== "Comment")
    )
        unavailable()
    return event
}
// A My Account comment belongs to the signed-in party. The caller cannot choose a sender or audience.
function post(requestId, subject, body) {
    const fromPartyId = requestParty(requestId)
    return notes.create("mantle.request.Request", requestId, {subject, body, fromPartyId, audienceEnumId: "RecExternal"})
}
;({external, files, file, shown, answered, list, get, post})
