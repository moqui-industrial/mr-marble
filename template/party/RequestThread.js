// The request pages and their standalone reply and edit dialogs use the same visibility check.
// A thread belongs to a request through its root. A hidden ancestor hides its replies too.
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
function list(requestId, rootCommEventId = null) {
    const partyId = external() ? requestParty(requestId) : null
    const query = rootCommEventId
        ? ec.entity.find(EVENT).condition("rootCommEventId", rootCommEventId)
        : ec.entity.find("mantle.request.RequestCommEventDetail").condition("requestId", requestId)
    return Array.from(query.orderBy("entryDate").list()).filter(event => readable(event, partyId))
}
function get(requestId, communicationEventId, editing = false) {
    if (!requestId || !communicationEventId) unavailable()
    const partyId = external() ? requestParty(requestId) : null
    const find = id => ec.entity.find(EVENT).condition("communicationEventId", id).one()
    const event = find(communicationEventId)
    const seen = new Set()
    let parent = event
    while (true) {
        if (!readable(parent, partyId) || seen.has(parent.communicationEventId)) unavailable()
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
;({external, files, file, list, get, post})
