// Edit Customer's and Edit Supplier's organization (screen/SimpleScreens/Customer, Supplier; plan/MR-Upgrade.md §6.5): a
// customer's credit and a supplier's buying profile are each an internal organization's, so the record is read for one of the
// user's organizations: the one chosen on the screen when it is the user's, else the active one or the one the user works for
// (Mantle's FacilityScope.defaultOrganization), else the organization of the party's latest order with the user's
// organizations, else the user's first. Mantle's services check the organization again. And the fields a contact form
// stores (contactInfoIn) and asks for (contactQuery). CC0 plus patent grant.
// hemp: mr-marble:outline/Customers mr-marble:outline/PartyRecord mr-marble:outline/Suppliers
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

// A new customer's likely duplicates (Find Customer's Person Customer and Sales Account): Mantle's find#CustomerDuplicates
// by the form's names and email, unless the form says Create anyway; with candidates an error names them (the form is
// sent again with Create anyway to create it), else nothing.
function refuseCustomerDuplicates(p) {
    if (p.createAnyway === "Y" || p.createAnyway === true) return
    const out = ec.service
        .sync()
        .name("mantle.party.PartyServices.find#CustomerDuplicates")
        .parameters({
            organizationPartyId: p.organizationPartyId || null,
            organizationName: p.organizationName || null,
            firstName: p.firstName || null,
            lastName: p.lastName || null,
            emailAddress: p.emailAddress || null
        })
        .call()
    if (ec.message.hasError()) return
    const rows = Array.from(out?.duplicateRows ?? [])
    if (rows.length)
        ec.message.addError(
            "DUPLICATE_POSSIBLE: It may be a customer already here: " +
                rows
                    .map(row => row.pseudoId + " " + row.supplierName + (row.emailText ? " (" + row.emailText + ")" : ""))
                    .join("; ") +
                ". Open it, or check Create anyway."
        )
}

// The organizations of the user's (userOrgList) a new sales account may be for: those of their Sales scope when they may edit
// accounts (SalesAccess.js, as create#Account checks), else none.
function salesAccountOrganizations(userOrgList) {
    const sales = ec.resource.script("component://mr-mantle/service/mantle/sales/SalesAccess.js")
    const scope = sales.scope()
    if (!scope.capabilities.accountEdit) return []
    return Array.from(userOrgList ?? []).filter(org => sales.covers(scope, org.partyId))
}
// The party's contact information a post of PartyForms.xml's ContactInfo form stores (store#PartyContactInfo; the party
// screens' UpdateContactInfo, Order Detail's and Shipment Detail's address dialogs): the party and the form's own fields,
// never the whole request. An order's ship-to and a shipment's address are their own services' (mr-moqui
// plans/archive/Big-Reviews1.md 2.1).
const CONTACT_INFO_FIELDS = [
    "postalContactMechId",
    "postalPartyContactMechId",
    "postalContactMechPurposeId",
    "toName",
    "attnName",
    "address1",
    "unitNumber",
    "address2",
    "city",
    "countryGeoId",
    "stateProvinceGeoId",
    "postalCode",
    "postalCodeExt",
    "telecomContactMechId",
    "telecomPartyContactMechId",
    "telecomContactMechPurposeId",
    "countryCode",
    "areaCode",
    "contactNumber",
    "telecomExtension",
    "emailContactMechId",
    "emailPartyContactMechId",
    "emailContactMechPurposeId",
    "emailAddress",
    "webContactMechId",
    "webPartyContactMechId",
    "webContactMechPurposeId",
    "webAddress"
]
function contactInfoIn(p) {
    const fields = {partyId: p.partyId}
    // an empty field is sent as it came, so that a cleared line is cleared (update#PartyPostalAddress sets empty values)
    for (const name of CONTACT_INFO_FIELDS) if (p[name] != null) fields[name] = p[name]
    return fields
}

// What a contact dialog asks get#PartyContactInfo for, from its parameters: the id and purpose of each kind for the party, and
// nothing else the request names. contactShown is whether the answer has every contact asked for by its id: Mantle leaves out
// one that is not the party's, or that is an employee's private one (PartyPrivacy.js), and the dialog then has no form, so
// that no update is sent without its values.
const CONTACT_KINDS = ["postal", "telecom", "fax", "email", "web", "other"]
function contactQuery(p) {
    const query = {partyId: p.partyId}
    for (const kind of CONTACT_KINDS)
        for (const name of [kind + "ContactMechId", kind + "ContactMechPurposeId"]) if (p[name]) query[name] = p[name]
    return query
}
const contactShown = (query, info) =>
    CONTACT_KINDS.map(kind => kind + "ContactMechId").every(name => !query[name] || info[name] === query[name])
;({
    organizations,
    organizationFor,
    refuseCustomerDuplicates,
    salesAccountOrganizations,
    contactInfoIn,
    contactQuery,
    contactShown
})
