// The picklists (shipment loads) of the user's organizations, the one rule of Find Picklist (its rows and queue counts) and of
// a picklist's own screens (Shipping/Picklist.xml): one in a facility of theirs, or with a shipment from or to one of them, or
// owned by one (New Picklist's Owner Org, as a third party's warehouse may be chosen there).
// The organization filters alone leave out a picklist with no shipment yet, as they are on the view's optional Shipment
// (STK-UI-012), and read nothing of its facility; so these finds run with authorization off and this condition in the
// filters' place, always the two together. Every picklist for a user whose shipment finds have no organization filter (an
// administrator with no active organization). CC0 plus patent grant.
// hemp: mr-marble:outline/Picklists
const cf = ec.entity.conditionFactory
const LOAD_FIND = "mantle.work.effort.WorkEffortShipmentLoadFind"

// The condition on the facility and the shipments' parties; null for every picklist. No facility and no organization match
// nothing: an empty list is in no "in". Called with authorization on, as the filters of the running screen answer it.
function condition() {
    const orgIds = ec.resource
        .script("component://mr-mantle/service/mantle/search/SearchScope.js")
        .findOrganizations("mantle.shipment.Shipment")
    if (orgIds == null) return null
    return cf.makeCondition(
        [
            cf.makeCondition("facilityId", "in", Array.from(ec.user.context.filterFacilityIds || [])),
            cf.makeCondition("shipFromPartyId", "in", orgIds),
            cf.makeCondition("shipToPartyId", "in", orgIds),
            cf.makeCondition("ownerPartyId", "in", orgIds)
        ],
        "or"
    )
}

// Of the ids, the picklists the user sees
function visibleIds(workEffortIds) {
    const ids = Array.from(workEffortIds || [])
    if (!ids.length) return []
    const own = condition()
    let find = ec.entity
        .find(LOAD_FIND)
        .condition("workEffortId", "in", ids)
        .condition("purposeEnumId", "WepShipmentShip")
        .selectField("workEffortId")
        .distinct(true)
        .disableAuthz()
    if (own) find = find.condition(own)
    return Array.from(find.list()).map(row => row.workEffortId)
}

// The picklists a request names: its workEffortId, and each row's of a list posted whole (workEffortId_0, workEffortId_1, ...),
// which the service is called with
function namedIds(workEffortId) {
    const given = ec.web?.requestParameters || {}
    const named = Object.keys(given)
        .filter(name => /^workEffortId(_\d+)?$/.test(name))
        .map(name => given[name])
    return new Set(
        [workEffortId, ...named]
            .flat()
            .filter(id => id != null && id !== "")
            .map(String)
    )
}

// Refuses, as not found, a request that names a picklist the user does not see
function requirePicklists(workEffortId) {
    const ids = namedIds(workEffortId)
    if (visibleIds(ids).length < ids.size) throw Object.assign(new Error("Picklist not found"), {moquiErrorKind: "NotFound"})
}
// The condition of a transition whose Mantle verb checks nothing of its own: who sees a picklist by a shipment on it does not
// complete, close or add to it, only who may change the loads of its facility (Mantle's ShipmentLoads.js requireEdit). A screen
// asks it for its links too, so a refusal answers false
function mayEdit(workEffortId) {
    const loads = ec.resource.script("component://mr-mantle/service/mantle/work/ShipmentLoads.js")
    try {
        for (const id of namedIds(workEffortId)) loads.requireEdit(id)
        return true
    } catch (error) {
        if (ec.message.isFault(error)) throw error
        return false
    }
}

;({condition, visibleIds, requirePicklists, mayEdit})
