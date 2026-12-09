// Edit Customer's and Edit Supplier's organization (screen/SimpleScreens/Customer, Supplier; plan/MR-Upgrade.md §6.5): a
// customer's credit and a supplier's buying profile are each an internal organization's, so the record is read for one of the
// user's organizations: the one chosen on the screen when it is the user's, else the active one or the one the user works for
// (Mantle's FacilityScope.defaultOrganization), else the organization of the party's latest order with the user's
// organizations, else the user's first. Mantle's services check the organization again. CC0 plus patent grant.
const facilityScope = ec.resource.script("component://mr-mantle/service/mantle/facility/FacilityScope.js")
const isInternal = partyId =>
    !!partyId &&
    !!ec.entity.find("mantle.party.PartyRole").condition({partyId, roleTypeId: "OrgInternal"}).useCache(true).disableAuthz().one()

// The user's organizations: their ids (null for every one) and choices ({partyId, name}).
function organizations() {
    const scope = facilityScope.requestScope()
    const ids = scope.organizationPartyIds
        ? Array.from(scope.organizationPartyIds)
        : Array.from(
              ec.entity
                  .find("mantle.party.PartyRole")
                  .condition("roleTypeId", "OrgInternal")
                  .selectField("partyId")
                  .disableAuthz()
                  .list()
          ).map(row => row.partyId)
    const options = ids
        .map(partyId => {
            const detail = ec.entity.find("mantle.party.PartyDetail").condition("partyId", partyId).disableAuthz().one()
            return {partyId, name: detail ? ec.resource.expand("PartyNameTemplate", "", detail) : partyId}
        })
        .sort((a, b) => a.name.localeCompare(b.name))
    return {scope, ids: scope.organizationPartyIds ? ids : null, options}
}
// The organization a customer's (side customer) or supplier's (side supplier) record is read for.
function organizationFor(partyId, asked, side) {
    const {scope, ids, options} = organizations()
    const mine = id => !!id && isInternal(id) && (!ids || ids.includes(id))
    if (mine(asked)) return asked
    const chosen = facilityScope.defaultOrganization(scope)
    if (mine(chosen)) return chosen
    const partyField = side === "supplier" ? "vendorPartyId" : "customerPartyId"
    const organizationField = side === "supplier" ? "customerPartyId" : "vendorPartyId"
    const parts = ec.entity
        .find("mantle.order.OrderPart")
        .condition(partyField, partyId)
        .selectField(organizationField)
        .orderBy("-lastUpdatedStamp")
        .limit(20)
        .disableAuthz()
        .list()
    for (const part of parts) if (mine(part[organizationField])) return part[organizationField]
    return options[0]?.partyId ?? null
}

;({organizations, organizationFor})
