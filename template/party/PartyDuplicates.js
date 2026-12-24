// Find Duplicates on Marble's Party, Customer and Supplier screens (screen/SimpleScreens/Party/EditParty/FindDuplicates.xml and its
// Compare; plan/MR-Upgrade.md §6.5 C): the parties Mantle's find#PartyDuplicateMatches matched (read only), one row a party with what matched, Merge
// where check#PartyMerge allows it and its refusal otherwise; the pairs marked not duplicates (get#PartyNotDuplicates); and two
// parties side by side. Who may mark a pair or undo it is Mantle's rule (check#PartyMerge notDuplicateAllowed; mark# and
// unmark#PartyNotDuplicate refuse anyone else). A party Marble keeps from the user (RecordScope.js) is left out, and
// identifications are Accounting's masked ones, for their editor only (PartyIdentifications.js). An employee's private person data
// is neither matched on nor compared for a user it is not shown to (PartyPrivacy.js; Mantle's matches by its own rule). CC0 plus patent grant.
// hemp: mr-marble:outline/Customers mr-marble:outline/FindParties mr-marble:outline/Suppliers
const recordScope = ec.resource.script("component://mr-marble/template/party/RecordScope.js")
const identifications = ec.resource.script("component://mr-marble/template/party/PartyIdentifications.js")
const privacy = ec.resource.script("component://mr-marble/template/party/PartyPrivacy.js")
const sync = name => ec.service.sync().name(name)

const matchLabels = {
    identification: "identification",
    email: "email",
    birthDate: "birth date and name",
    phone: "phone and name",
    address: "address and name",
    name: "similar name"
}
const notShown = "(shown to a receivables or payables editor)"
// the rows of Compare, in order; an id differs by nature and is not marked
const compareFields = [
    ["Kind", "kind"],
    ["ID", "id"],
    ["Name", "name"],
    ["Birth date", "birthDate"],
    ["Owned by", "owner"],
    ["Roles", "roles"],
    ["Emails", "emails"],
    ["Phones", "phones"],
    ["Addresses", "addresses"],
    ["Identifications", "identifications"]
]

const day = value => (value ? ec.l10n.format(value, "yyyy-MM-dd") : "")
const present = values => values.filter(value => value)
const distinct = values => Array.from(new Set(present(values))).sort()

// The party as the user may see it: the entity filters, never another user's personal contact, and Marble's record scope.
function partyOf(partyId) {
    if (!partyId || recordScope.partyHidden(partyId)) return null
    const party = ec.entity.find("mantle.party.PartyDetail").condition("partyId", partyId).one()
    if (!party || (party.privateOwnerUserId && party.privateOwnerUserId !== ec.user.userId)) return null
    return party
}
const nameOf = party => (ec.resource.expand("PartyNameTemplate", "", party.getMap()) || "").trim() || party.pseudoId || party.partyId
function enumText(enumId) {
    if (!enumId) return ""
    const row = ec.entity.find("moqui.basic.Enumeration").condition("enumId", enumId).useCache(true).one()
    return row?.description || enumId
}
function roleText(roleTypeId) {
    const row = ec.entity.find("mantle.party.RoleType").condition("roleTypeId", roleTypeId).useCache(true).one()
    return row?.description || roleTypeId
}
function userName(userId) {
    if (!userId) return ""
    const account = ec.entity
        .find("moqui.security.UserAccount")
        .condition("userId", userId)
        .selectField("userId,username,userFullName")
        .disableAuthz()
        .one()
    return account ? account.userFullName || account.username : userId
}
const phoneText = row => present([row.countryCode ? "+" + row.countryCode : null, row.areaCode, row.contactNumber]).join(" ")
function addressText(info) {
    const address = info.postalAddress
    if (!address) return ""
    return present([
        address.address1,
        address.address2,
        address.unitNumber,
        address.city,
        info.postalAddressStateGeo?.geoCodeAlpha2 || address.stateProvinceGeoId,
        address.postalCode,
        info.postalAddressCountryGeo?.geoCodeAlpha3 || address.countryGeoId
    ]).join(", ")
}

// What one match record of find#PartyDuplicates shows (an identification comes masked from Mantle)
function detailOf(match) {
    switch (match.matchType) {
        case "identification":
            return match.idValue ? (enumText(match.partyIdTypeEnumId) + " " + match.idValue).trim() : ""
        case "email":
            return match.infoString || ""
        case "birthDate":
            return match.birthDate ? "born " + day(match.birthDate) : ""
        case "phone":
            return phoneText(match)
        case "address":
            return present([match.address1, match.unitNumber, match.postalCode, match.countryGeoId]).join(", ")
        case "name":
            return match.nameScore != null ? "name " + Math.round(Number(match.nameScore)) + "% alike" : ""
        default:
            return ""
    }
}
// check#PartyMerge for the pair: whether fromPartyId may be merged into toPartyId (else its refusal), whether that asks for a
// recent sign-in (one of them has a bank account), and whether the user may mark the pair not duplicates or undo it
function decisions(toPartyId, fromPartyId) {
    const out = sync("mantle.party.DuplicateServices.check#PartyMerge").parameters({toPartyId, fromPartyId}).call() || {}
    const canMerge = out.allowed === true
    return {
        canMerge,
        recentAuth: out.recentAuth === true,
        mergeMessage: canMerge ? "" : out.message || "Not merged",
        canDecide: out.notDuplicateAllowed === true
    }
}

// Find Duplicates' rows: one a matched party the user may see, with what matched, best matched first
function duplicateRows(partyId, matchingInfoByPartyId) {
    const rows = []
    for (const [otherPartyId, matches] of Object.entries(matchingInfoByPartyId || {})) {
        const other = partyOf(otherPartyId)
        if (!other) continue
        const list = Array.from(matches || [])
        const types = Array.from(new Set(present(list.map(match => match.matchType))))
        rows.push(
            Object.assign(
                {
                    partyId: otherPartyId,
                    name: nameOf(other),
                    matchCount: types.length,
                    matchText: types.map(type => matchLabels[type] || type).join(", "),
                    detailText: Array.from(new Set(present(list.map(detailOf)))).join("; ")
                },
                decisions(partyId, otherPartyId)
            )
        )
    }
    rows.sort((a, b) => b.matchCount - a.matchCount || a.name.localeCompare(b.name))
    return rows
}

// The pairs marked not duplicates of the party, latest first, each with who decided and when, and whether the user may undo it
function notDuplicateRows(partyId) {
    const out = sync("mantle.party.DuplicateServices.get#PartyNotDuplicates").parameters({partyId}).call() || {}
    const rows = []
    for (const row of Array.from(out.notDuplicateList || [])) {
        const other = partyOf(row.otherPartyId)
        if (!other) continue
        rows.push({
            otherPartyId: row.otherPartyId,
            otherName: nameOf(other),
            decidedText: present([userName(row.decidedByUserId), row.decidedDate ? ec.l10n.format(row.decidedDate, "yyyy-MM-dd HH:mm") : ""]).join(", "),
            comments: row.comments || "",
            canDecide: decisions(partyId, row.otherPartyId).canDecide
        })
    }
    return rows
}

// One side of Compare: its values as text, lists sorted so the same values in another order read the same
function sideOf(party) {
    privacy.forHrWork()
    const info = sync("mantle.party.ContactServices.get#PartyContactInfoList").parameters({partyId: party.partyId, getAll: true}).call() || {}
    const person = privacy.limits(party.partyId)
        ? null
        : ec.entity.find("mantle.party.Person").condition("partyId", party.partyId).selectField("partyId").selectField("birthDate").one()
    const ownerId = party.ownerPartyId && party.ownerPartyId !== "_NA_" ? party.ownerPartyId : null
    const owner = ownerId ? partyOf(ownerId) : null
    const roles = Array.from(ec.entity.find("mantle.party.PartyRole").condition("partyId", party.partyId).list()).map(row => roleText(row.roleTypeId))
    return {
        kind: party.partyTypeEnumId === "PtyOrganization" ? "Organization" : "Person",
        id: party.pseudoId || party.partyId,
        name: nameOf(party),
        birthDate: day(person?.birthDate),
        owner: owner ? nameOf(owner) : ownerId || "",
        roles: distinct(roles).join(", "),
        emails: distinct(Array.from(info.emailAddressList || []).map(row => row.emailAddress)).join(", "),
        phones: distinct(Array.from(info.telecomNumberList || []).map(row => (row.telecomNumber ? phoneText(row.telecomNumber) : ""))).join(", "),
        addresses: distinct(Array.from(info.postalAddressList || []).map(addressText)).join(" | "),
        identifications: identifications.canEdit(party.partyId)
            ? distinct(identifications.list(party.partyId).map(row => (enumText(row.partyIdTypeEnumId) + " " + (row.valueText || "")).trim())).join(", ")
            : notShown
    }
}

// Compare: the two parties side by side, each row marked same or differs, and whether the other may be merged into this one
function compare(partyId, otherPartyId) {
    if (!otherPartyId || partyId === otherPartyId) return {found: false, error: "Choose two different parties"}
    const left = partyOf(partyId)
    const right = partyOf(otherPartyId)
    if (!left || !right) return {found: false, error: "Party " + (left ? otherPartyId : partyId) + " is not available"}
    const a = sideOf(left)
    const b = sideOf(right)
    const rows = []
    for (const [label, key] of compareFields) {
        if (!a[key] && !b[key]) continue
        const marked = key !== "id" && a[key] !== notShown && b[key] !== notShown
        rows.push({label, leftText: a[key] || "-", rightText: b[key] || "-", sameText: !marked ? "" : a[key] === b[key] ? "same" : "differs"})
    }
    const merge = decisions(partyId, otherPartyId)
    return {
        found: true,
        leftTitle: a.name + " (this party)",
        rightTitle: b.name,
        rows,
        mergeAllowed: merge.canMerge,
        mergeText: merge.canMerge ? b.name + " may be merged into this party." : "Not merged: " + merge.mergeMessage
    }
}

;({duplicateRows, notDuplicateRows, compare})
