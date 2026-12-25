// Marble's Find Duplicates (screen/SimpleScreens/Party/EditParty/FindDuplicates.xml and FindDuplicates/Compare.xml, mounted by Edit
// Party, Edit Customer and Edit Supplier; plan/MR-Upgrade.md §6.5 C): each likely duplicate with Merge only where Mantle's
// check#PartyMerge allows it, else its refusal; Not a duplicate with a comment, and Undo, through Mantle's mark# and
// unmark#PartyNotDuplicate, which refuse anyone but a contact administrator or a Sales merger of the pair (PartyMerge.js
// guardNotDuplicate, whose own rule test is mr-mantle's test/party/Contacts.spec.js); and the two parties side by side, an
// identification never shown to a user who does not edit it. Rendered and posted with artifact authorization on, as a browser
// request: a user with Marble's Party screens and no party permission, and a contact administrator (CONTACT_ADMIN).
// Run: ./moq test mr-marble --spec PartyDuplicates
const PA = "SPEC_PDUP_A"
const PB = "SPEC_PDUP_B"
const PLAIN = "SPEC_PDUP_PLAIN"
const ADMIN = "SPEC_PDUP_ADMIN"
const EMAIL = "spec.pdup.twin@example.com"
const PASSPORT = "P55512345"
const marble = "component://mr-marble/screen/marble.xml"
const mounts = ["Party/EditParty", "Customer/EditCustomer", "Supplier/EditSupplier"]

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => sys(() => ec.service.sync().name("create#" + entity).parameters(values).call())
function makeUser(userId, permissions, artifactGroups) {
    make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
    make("moqui.security.UserAccount", {userId, username: userId.toLowerCase(), partyId: userId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
    make("moqui.security.UserGroup", {userGroupId: userId, description: "Spec " + userId})
    for (const userPermissionId of permissions)
        make("moqui.security.UserGroupPermission", {userGroupId: userId, userPermissionId, fromDate: 0})
    make("moqui.security.UserGroupMember", {userGroupId: userId, userId, fromDate: 0})
    for (const artifactGroupId of artifactGroups)
        make("moqui.security.ArtifactAuthz", {artifactAuthzId: userId + "_" + artifactGroupId, userGroupId: userId, artifactGroupId,
            authzTypeEnumId: "AUTHZT_ALLOW", authzActionEnumId: "AUTHZA_ALL"})
}
// run as the user with artifact authorization on, as a browser request is
function as(userId, run) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
function render(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(marble).renderMode("html").render(path, parameters, null)
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {output: String(out.output || ""), errors}
}
function post(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(marble).render(path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {status: out.status, errors}
}
function decision() {
    const [lowId, highId] = [PA, PB].sort()
    return sys(() => ec.entity.find("mantle.party.PartyNotDuplicate").condition({partyId: lowId, otherPartyId: highId}).useCache(false).one())
}
const duplicatesOf = partyId =>
    Object.keys(sys(() => ec.service.sync().name("mantle.party.DuplicateServices.find#PartyDuplicates").parameters({partyId}).call()).matchingInfoByPartyId || {})

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    stepwise: true,
    setupSpec() {
        signIn("john.doe")
        makeUser(PLAIN, [], ["MarbleErpApp", "SimpleScreensParty"])
        makeUser(ADMIN, ["CONTACT_ADMIN"], ["MarbleErpApp", "SimpleScreensParty", "SimpleScreensCustomer", "SimpleScreensSupplier"])
        // two people of one name and one email, so find#PartyDuplicates matches them; the first has a passport
        for (const partyId of [PA, PB]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId, firstName: "Quillon", lastName: "Spectwin"})
            sys(() => ec.service.sync().name("mantle.party.ContactServices.create#EmailAddress")
                .parameters({partyId, emailAddress: EMAIL, contactMechPurposeId: "EmailPrimary"}).call())
        }
        make("mantle.party.PartyIdentification", {partyId: PA, partyIdTypeEnumId: "PtidPassport", idValue: PASSPORT})
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("Find Duplicates, under Edit Party, Edit Customer and Edit Supplier, lists the twin; without the contact admin permission its row shows the merge refusal and no Not a duplicate, a contact admin's Merge and Not a duplicate", {
    when() {
        const plain = as(PLAIN, () => render("Party/EditParty/FindDuplicates", {partyId: PA}))
        const admin = as(ADMIN, () => mounts.map(mount => render(mount + "/FindDuplicates", {partyId: PA})))
        return {plain, admin}
    },
    then({plain, admin}) {
        plain.errors == ""
        plain.output.includes(PB)
        plain.output.includes(EMAIL)
        plain.output.includes("You may not merge these parties")
        !plain.output.includes("mergeParties")
        !plain.output.includes("Not a duplicate")
        admin.map(page => page.errors) == ["", "", ""]
        admin.every(page => page.output.includes(PB) && page.output.includes("mergeParties") && page.output.includes("Not a duplicate"))
    }
})

feature("Compare shows the two side by side, under Edit Customer too; the passport is shown only to its editor", {
    when() {
        return as(ADMIN, () => render("Customer/EditCustomer/FindDuplicates/Compare", {partyId: PA, otherPartyId: PB}))
    },
    then({output, errors}) {
        errors == ""
        output.includes("Quillon Spectwin (this party)")
        output.includes(EMAIL)
        output.includes("same")
        output.includes("may be merged into this party")
        output.includes("(shown to a receivables or payables editor)")
        !output.includes(PASSPORT)
    }
})

feature("Merge asks for a recent sign-in when one of the two has a bank account: refused without one, and a terminal has its form for it", {
    when() {
        const asks = page => /<form[^>]*mergeParties[^>]*data-recent-auth/.test(page.output)
        const page = () => as(ADMIN, () => render("Party/EditParty/FindDuplicates", {partyId: PA}))
        const before = asks(page())
        signedInAgo(0)
        const paymentMethodId = sys(() => ec.service.sync().name("mantle.account.PaymentMethodServices.create#BankAccount").parameters({ownerPartyId: PB,
            bankName: "Twin Bank", routingNumber: "021000021", accountNumber: "0700800900", typeEnumId: "BatChecking"}).call()).paymentMethodId
        const after = asks(page())
        const merged = as(ADMIN, () => post("Party/EditParty/FindDuplicates/mergeParties", {partyId: PA, toPartyId: PA, fromPartyId: PB}))
        const terminal = as(ADMIN, () => String(ec.screen.makeTest().rootScreen(marble).renderMode("tui").render("Party/EditParty/FindDuplicates", {partyId: PA}, null).output))
        const owner = sys(() => ec.entity.find("mantle.account.method.PaymentMethod").condition({paymentMethodId}).one().ownerPartyId)
        sys(() => { for (const name of ["BankAccount", "PaymentMethod"]) ec.entity.find("mantle.account.method." + name).condition({paymentMethodId}).deleteAll() })
        return {before, after, merged, terminal, owner}
    },
    then({before, after, merged, terminal, owner}) {
        !before && after
        merged.errors.includes("Confirm it is you") && owner == PB
        terminal.includes("needs a sign-in of the last five minutes")
    }
})

feature("Not a duplicate: refused without the contact admin permission; a contact admin's, with its comment, takes the pair out of find#PartyDuplicates and lists it with Undo", {
    when() {
        const plain = as(PLAIN, () => post("Party/EditParty/FindDuplicates/markNotDuplicate", {partyId: PA, otherPartyId: PB, comments: "Not mine to say"}))
        const afterPlain = decision()
        const admin = as(ADMIN, () => post("Party/EditParty/FindDuplicates/markNotDuplicate", {partyId: PA, otherPartyId: PB, comments: "Twins, two people"}))
        const row = decision()
        const listed = as(ADMIN, () => render("Supplier/EditSupplier/FindDuplicates", {partyId: PA}))
        return {plain, afterPlain, admin, row, dups: duplicatesOf(PA), listed}
    },
    then({plain, afterPlain, admin, row, dups, listed}) {
        plain.errors.includes("PERMISSION_DENIED")
        afterPlain == null
        admin.errors == ""
        row.comments == "Twins, two people"
        row.decidedByUserId == ADMIN
        !dups.includes(PB)
        listed.errors == ""
        listed.output.includes("No likely duplicates of this party.")
        listed.output.includes("Marked not duplicates")
        listed.output.includes("Twins, two people")
        listed.output.includes("unmarkNotDuplicate")
        !listed.output.includes("mergeParties")
    }
})

feature("Undo: refused without the contact admin permission; a contact admin's makes the pair a duplicate again", {
    when() {
        const plain = as(PLAIN, () => post("Party/EditParty/FindDuplicates/unmarkNotDuplicate", {partyId: PA, otherPartyId: PB}))
        const kept = decision() != null
        const admin = as(ADMIN, () => post("Customer/EditCustomer/FindDuplicates/unmarkNotDuplicate", {partyId: PA, otherPartyId: PB}))
        return {plain, kept, admin, row: decision(), dups: duplicatesOf(PA)}
    },
    then({plain, kept, admin, row, dups}) {
        plain.errors.includes("PERMISSION_DENIED")
        kept == true
        admin.errors == ""
        row == null
        dups.includes(PB)
    }
})

// the render is read only: Find Duplicates lists the twin and leaves the party's duplicate flags as they were; Check again
// (refreshDuplicateFlags, Mantle's find#PartyDuplicates) sets them again
feature("Find Duplicates renders without writing the duplicate flags; Check again sets them", {
    when() {
        const OLD = "2020-01-01 00:00:00"
        sys(() => ec.service.sync().name("update#mantle.party.Party").parameters({partyId: PA, hasDuplicates: "N", lastDupCheckDate: OLD}).call())
        const flags = () => {
            const party = sys(() => ec.entity.find("mantle.party.Party").condition("partyId", PA).useCache(false).one())
            return {has: party.hasDuplicates, date: String(party.lastDupCheckDate)}
        }
        const before = flags()
        const page = as(PLAIN, () => render("Party/EditParty/FindDuplicates", {partyId: PA}))
        const rendered = flags()
        const refresh = as(PLAIN, () => post("Party/EditParty/FindDuplicates/refreshDuplicateFlags", {partyId: PA}))
        return {before, page, rendered, refresh, refreshed: flags()}
    },
    then({before, page, rendered, refresh, refreshed}) {
        page.errors == ""
        page.output.includes(PB)
        page.output.includes("refreshDuplicateFlags")
        rendered.has == "N"
        rendered.date == before.date
        refresh.errors == ""
        refreshed.has == "Y"
        refreshed.date != before.date
    }
})
