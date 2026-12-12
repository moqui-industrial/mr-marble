// The picklists (shipment loads) of the user's organizations, the one rule of Find Picklist (its rows and queue counts) and of
// a picklist's own screens (Shipping/Picklist.xml): one in a facility of theirs, or with a shipment from or to one of them.
// The organization filters alone leave out a picklist with no shipment yet, as they are on the view's optional Shipment
// (STK-UI-012), and read nothing of its facility; so these finds run with authorization off and this condition in the
// filters' place, always the two together. Every picklist for a user whose shipment finds have no organization filter (an
// administrator with no active organization). CC0 plus patent grant.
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
            cf.makeCondition("shipToPartyId", "in", orgIds)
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

// Refuses, as not found, a request that names a picklist the user does not see: its workEffortId, and each row's of a list
// posted whole (workEffortId_0, workEffortId_1, ...), which the service is called with
function requirePicklists(workEffortId) {
    const given = ec.web?.requestParameters || {}
    const named = Object.keys(given)
        .filter(name => /^workEffortId(_\d+)?$/.test(name))
        .map(name => given[name])
    const ids = new Set(
        [workEffortId, ...named]
            .flat()
            .filter(id => id != null && id !== "")
            .map(String)
    )
    if (visibleIds(ids).length < ids.size) throw Object.assign(new Error("Picklist not found"), {moquiErrorKind: "NotFound"})
}

;({condition, visibleIds, requirePicklists})
