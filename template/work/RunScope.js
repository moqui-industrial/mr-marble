// The production runs of the user's organizations, the one rule of Find Run (its rows and queue counts) and of a run's own
// screens (Manufacturing/Run.xml): a run whose owner is one of them, in one of their facilities or in none; an older run with
// no owner takes its facility's organization, as Mantle's production services read it (ProductionOrders.js resourceRunOf).
// Every run for a user whose facility scope is every organization. CC0 plus patent grant.
// hemp: mr-marble:outline/ProductionOrders
const cf = ec.entity.conditionFactory
const WORK = "mantle.work.effort.WorkEffort"

// The condition on owner and facility; null for every run
function condition() {
    const scope = ec.resource.script("component://mr-mantle/service/mantle/facility/FacilityScope.js").scope()
    if (scope.allOrganizations) return null
    const ownFacility = cf.makeCondition("facilityId", "in", Array.from(ec.user.context.filterFacilityIds || []))
    const ownedRun = cf.makeCondition(
        [
            cf.makeCondition("ownerPartyId", "in", Array.from(scope.organizationPartyIds || [])),
            cf.makeCondition([ownFacility, cf.makeCondition("facilityId", "is-null", null)], "or")
        ],
        "and"
    )
    const ownerlessRun = cf.makeCondition([cf.makeCondition("ownerPartyId", "is-null", null), ownFacility], "and")
    return cf.makeCondition([ownedRun, ownerlessRun], "or")
}

// Refuses, as not found, a production run outside the user's organizations
function requireRun(workEffortId) {
    const run = ec.entity.find(WORK).condition("workEffortId", workEffortId).selectField("purposeEnumId").one()
    if (run?.purposeEnumId !== "WepProductionRun") return
    const own = condition()
    if (own && !ec.entity.find(WORK).condition("workEffortId", workEffortId).condition(own).count())
        throw Object.assign(new Error("Production run not found"), {moquiErrorKind: "NotFound"})
}

;({condition, requireRun})
