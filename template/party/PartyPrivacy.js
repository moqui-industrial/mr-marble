// An employee's private person data in Marble: the birth date and the private contacts (home and mobile phone, home address, and a
// personal email beside a work one) that Mantle's rule keeps for the person themselves and HR
// (mr-mantle service/mantle/party/PersonPrivacy.js). Marble's HR work is its Party area's: Edit Party is where they are entered,
// under a grant of its own (party setup, full access), so a user who may open that area sees them on every Marble record.
// Anyone else, such as a seller or a buyer, sees the party without them: Edit Customer, Edit Supplier, the contact dialogs an
// order and a shipment open too, Find Duplicates' Compare and Customer Data. A customer or supplier who is no employee is as before.
// Mantle's contact services keep the rule themselves, so a screen that reads or stores contacts through them says so first:
// forHrWork() in its always-actions, which run for its transitions too, from the user's own grant and never from a parameter.
// CC0 plus patent grant.
// hemp: mr-marble:outline/Customers mr-marble:outline/PartyRecord mr-marble:outline/Suppliers
const areaAccess = ec.resource.script("component://mr-marble/template/basic/AreaAccess.js")
const personPrivacy = ec.resource.script("component://mr-mantle/service/mantle/party/PersonPrivacy.js")

// Mantle's rule for the rest of the request: a user of the Party area is shown all of it.
function forHrWork() {
    if (areaAccess.area("Party")) personPrivacy.showAll()
    return personPrivacy
}

// Whether the birth date is left out for the user.
const limits = partyId => forHrWork().contactPrivacy([partyId]).limits(partyId)
// The purposes of the party's contacts that are left out for the user, for a find's not-in condition ([] for none).
const leftOut = partyId => forHrWork().contactPrivacy([partyId]).leftOut(partyId)
// The condition that leaves out the people whose private data the user is not shown (Customer Data, whose finds may be by any of
// it), null for none.
const withoutLimitedPeople = () => forHrWork().withoutLimitedPeople()

;({forHrWork, limits, leftOut, withoutLimitedPeople})
