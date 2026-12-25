// Marble's Edit Party screen (screen/SimpleScreens/Party/EditParty.xml, its sections included by EditCustomer and
// EditSupplier): a party's identifications are read and written through Accounting's services, never a tax identification,
// every value masked, changes only by a receivables or payables editor of an organization the party is a customer or
// supplier of (template/party/PartyIdentifications.js; plans/archive/Security-Review.md SEC-BAP-140).
// The account's sign-in form and its enable and disable links show only to ADMIN_IDENTITY_MANAGE (SEC-ADM-89). Converting a
// party with a user account says so and takes a second yes (decided Dec 11). One html
// render of Edit Party, by a user who holds none of these; the transitions posted as each user. Whose account and groups an
// administrator changes is Mantle's rule.
// Run: ./moq test mr-marble --spec EditPartySecurity
const PARTY = "SPEC_EPS_PARTY"
const PLAIN = "SPEC_EPS_PLAIN"
const AR = "SPEC_EPS_AR"
const CONTACTS = "SPEC_EPS_CONTACTS"
const SSN = "123-45-6789"
const PASSPORT = "P98765432"
const root = "component://mr-marble/screen/SimpleScreens.xml"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => sys(() => ec.service.sync().name("create#" + entity).parameters(values).call())
function makeUser(userId, permissions) {
    make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
    make("moqui.security.UserAccount", {userId, username: userId.toLowerCase(), partyId: userId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
    make("moqui.security.UserGroup", {userGroupId: userId, description: "Spec " + userId})
    for (const userPermissionId of permissions)
        make("moqui.security.UserGroupPermission", {userGroupId: userId, userPermissionId, fromDate: 0})
    make("moqui.security.UserGroupMember", {userGroupId: userId, userId, fromDate: 0})
}
const identification = type =>
    sys(() => ec.entity.find("mantle.party.PartyIdentification").condition({partyId: PARTY, partyIdTypeEnumId: type}).useCache(false).one())
const identificationById = partyIdentificationId =>
    sys(() => ec.entity.find("mantle.party.PartyIdentification").condition({partyIdentificationId}).useCache(false).one())
const identificationCount = type =>
    sys(() => ec.entity.find("mantle.party.PartyIdentification").condition({partyId: PARTY, partyIdTypeEnumId: type}).count())
// a transition of Edit Party posted as the user, artifact authorization off (the rules are the transitions' own)
function post(username, transition, parameters) {
    signIn(username)
    try {
        const out = sys(() => ec.screen.makeTest().rootScreen(root).render("Party/EditParty/" + transition, parameters, "post"))
        const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        ec.message.clearErrors()
        return errors
    } finally {
        signIn("john.doe")
    }
}

// a transition of Marble's Edit Party posted as the user with artifact authorization on, the user given Marble's root and
// Party screens (marble.xml)
function postAuthorized(username, transition, parameters) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        const out = ec.screen.makeTest().rootScreen("component://mr-marble/screen/marble.xml").render("Party/EditParty/" + transition, parameters, "post")
        const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        ec.message.clearErrors()
        return {status: out.status, errors}
    } finally {
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
const account = userId => sys(() => ec.entity.find("moqui.security.UserAccount").condition("userId", userId).useCache(false).one())

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
    signedInAgo()
}

spec({
    setupSpec() {
        signIn("john.doe")
        makeUser(PLAIN, [])
        for (const artifactGroupId of ["MarbleErpApp", "SimpleScreensParty"])
            make("moqui.security.ArtifactAuthz", {artifactAuthzId: PLAIN + "_" + artifactGroupId, userGroupId: PLAIN, artifactGroupId,
                authzTypeEnumId: "AUTHZT_ALLOW", authzActionEnumId: "AUTHZA_ALL"})
        makeUser(AR, ["RECEIVABLE_EDIT"])
        makeUser(CONTACTS, ["CONTACT_ADMIN"])
        // the receivables editor works for the retail organization, whose customer the party is (check#CustomerScope)
        make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtAgent", fromPartyId: AR, toPartyId: "ORG_ZIZI_RETAIL",
            toRoleTypeId: "OrgInternal", fromDate: 0})
        make("mantle.party.Party", {partyId: PARTY, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: PARTY, firstName: "Spec", lastName: "Employee"})
        make("moqui.security.UserAccount", {userId: PARTY, username: "spec.eps.party", partyId: PARTY,
            emailAddress: "spec.eps.party@example.com"})
        make("mantle.party.PartyIdentification", {partyId: PARTY, partyIdTypeEnumId: "PtidSsn", idValue: SSN})
        make("mantle.party.PartyIdentification", {partyId: PARTY, partyIdTypeEnumId: "PtidPassport", idValue: PASSPORT})
        make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtCustomer", fromPartyId: PARTY, toPartyId: "ORG_ZIZI_RETAIL",
            fromDate: 0})
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("Edit Party shows identifications masked and no tax one; only a receivables editor of the party's organization changes them, through Accounting's services (SEC-BAP-140)", {
    when() {
        signIn(PLAIN.toLowerCase())
        const rendered = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html").render("Party/EditParty", {partyId: PARTY}, null))
        const output = String(rendered.output || "")
        const renderErrors = Array.from(rendered.errorMessages || []).join(" | ")
        ec.message.clearErrors()
        const plainList = sys(() => ec.resource.script("component://mr-marble/template/party/PartyIdentifications.js").list(PARTY))
        signIn("john.doe")
        // a change names the row by its id (a party may have more than one of a type, K2)
        const passportId = identification("PtidPassport").partyIdentificationId
        const ssnId = identification("PtidSsn").partyIdentificationId
        const plainChange = post(PLAIN.toLowerCase(), "updatePartyIdentification", {partyId: PARTY, partyIdentificationId: passportId,
            partyIdTypeEnumId: "PtidPassport", idValue: "PLAIN1234"})
        const plainSsn = identificationById(ssnId)
        signIn(AR.toLowerCase())
        const arList = sys(() => ec.resource.script("component://mr-marble/template/party/PartyIdentifications.js").list(PARTY))
        signIn("john.doe")
        // the stored row's type decides: the SSN row named with another type is still a tax identification
        const arSsn = post(AR.toLowerCase(), "updatePartyIdentification", {partyId: PARTY, partyIdentificationId: ssnId,
            partyIdTypeEnumId: "PtidPassport", idValue: "999-99-9999"})
        const arSsnRemove = post(AR.toLowerCase(), "deletePartyIdentification", {partyId: PARTY, partyIdentificationId: ssnId})
        const arMasked = post(AR.toLowerCase(), "updatePartyIdentification", {partyId: PARTY, partyIdentificationId: passportId,
            partyIdTypeEnumId: "PtidPassport", idValue: "•••• 5432"})
        // a change carries the stamp the form read: with it the change is taken, and the same stamp again is stale (review)
        const read = arList[0].lastUpdatedStamp
        const arChange = post(AR.toLowerCase(), "updatePartyIdentification", {partyId: PARTY, partyIdentificationId: passportId,
            partyIdTypeEnumId: "PtidPassport", idValue: "P11112222", lastUpdatedStamp: read})
        const arStale = post(AR.toLowerCase(), "updatePartyIdentification", {partyId: PARTY, partyIdentificationId: passportId,
            partyIdTypeEnumId: "PtidPassport", idValue: "P33334444", lastUpdatedStamp: read})
        // K2: a second passport is another row, which the editor then removes by its id
        const arSecond = post(AR.toLowerCase(), "createPartyIdentification", {partyId: PARTY, partyIdTypeEnumId: "PtidPassport",
            idValue: "P55556666"})
        const passportCount = identificationCount("PtidPassport")
        const secondId = sys(() => Array.from(ec.entity.find("mantle.party.PartyIdentification")
            .condition({partyId: PARTY, partyIdTypeEnumId: "PtidPassport"}).useCache(false).list())
            .map(row => row.partyIdentificationId).find(id => id != passportId))
        const arRemove = post(AR.toLowerCase(), "deletePartyIdentification", {partyId: PARTY, partyIdentificationId: secondId})
        return {output, renderErrors, plainList, plainChange, plainSsn, arList, arSsn, arSsnRemove, arMasked, arChange, arStale,
            arSecond, passportCount, arRemove, passports: identificationCount("PtidPassport"),
            passport: identificationById(passportId), ssn: identificationById(ssnId)}
    },
    then({output, renderErrors, plainList, plainChange, plainSsn, arList, arSsn, arSsnRemove, arMasked, arChange, arStale, arSecond,
        passportCount, arRemove, passports, passport, ssn}) {
        renderErrors == ""
        !output.includes(SSN) && !output.includes("6789")
        !output.includes(PASSPORT)
        // a Party screen user who edits neither side sees no identification, masked or not (review)
        !output.includes("5432")
        plainList.length == 0
        // the account's sign-in form and its enable and disable links are an account administrator's (SEC-ADM-89)
        !output.includes("disableUserAccount") && !output.includes("enableUserAccount")
        !output.includes("UpdateUserAccount")
        output.includes("changed by an account administrator")
        // the party has a user account: Convert To Organization says so and asks again (decided Dec 11)
        output.includes("has the user account spec.eps.party, which stays with it") && output.includes("convertUserAccount")
        plainChange.includes("PERMISSION_DENIED")
        plainSsn.idValue == SSN
        arList.map(row => row.partyIdTypeEnumId) == ["PtidPassport"]
        // masked for every reader, an editor too: Accounting's read (CustomerFinance.js identifications)
        arList[0].valueText == "•••• 5432"
        !JSON.stringify(arList).includes(PASSPORT)
        arSsn.includes("IDENTIFICATION_TYPE_RESTRICTED")
        arSsnRemove.includes("IDENTIFICATION_TYPE_RESTRICTED")
        arSecond == ""
        passportCount == 2
        arRemove == ""
        passports == 1
        arMasked.includes("IDENTIFICATION_VALUE_MASKED")
        arChange == ""
        arStale.includes("STALE_REVISION")
        passport.idValue == "P11112222"
        ssn.idValue == SSN
    }
})

// a party with a user account is converted, by a contact administrator, only when asked again, its account staying with it
// (decided Dec 11): refused without the check, converted with it
feature("Edit Party converts a party with a user account to an organization only when asked again", {
    when() {
        make("mantle.party.Party", {partyId: "SPEC_EPS_CONV", partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: "SPEC_EPS_CONV", firstName: "Spec", lastName: "Converted"})
        make("moqui.security.UserAccount", {userId: "SPEC_EPS_CONV", username: "spec.eps.conv", partyId: "SPEC_EPS_CONV"})
        const type = () =>
            sys(
                () =>
                    ec.entity.find("mantle.party.Party").condition("partyId", "SPEC_EPS_CONV").useCache(false).one()
                        .partyTypeEnumId
            )
        const convert = extra =>
            post(
                CONTACTS.toLowerCase(),
                "convertPartyToOrganization",
                Object.assign({partyId: "SPEC_EPS_CONV", organizationName: "Spec Converted"}, extra)
            )
        const unasked = convert({})
        const afterUnasked = type()
        const asked = convert({convertUserAccount: "Y"})
        return {unasked, afterUnasked, asked, after: type(), account: account("SPEC_EPS_CONV")}
    },
    then({unasked, afterUnasked, asked, after, account}) {
        unasked.includes("USER_ACCOUNT_CONFIRM") && afterUnasked == "PtyPerson"
        asked == "" && after == "PtyOrganization"
        account.partyId == "SPEC_EPS_CONV"
    }
})

// a security group membership is given and ended through Admin's access rules (store#Membership, end#Membership), never a
// write of the row (SEC-ADM-91): a Party screen user adds no account to a group, their own included
feature("Edit Party's group membership goes through Admin's access rules: a user without ADMIN_ACCESS_MANAGE adds no account to a group (SEC-ADM-91)", {
    when() {
        make("moqui.security.UserGroup", {userGroupId: "SPEC_EPS_GROUP", description: "Spec unprivileged group"})
        const own = post(PLAIN.toLowerCase(), "createUserGroupMember", {partyId: PLAIN, userId: PLAIN, userGroupId: "SPEC_EPS_GROUP"})
        const other = post(PLAIN.toLowerCase(), "createUserGroupMember", {partyId: PARTY, userId: PARTY, userGroupId: "SPEC_EPS_GROUP"})
        const members = sys(() => ec.entity.find("moqui.security.UserGroupMember").condition("userGroupId", "SPEC_EPS_GROUP").count())
        return {own, other, members}
    },
    then({own, other, members}) {
        own.includes("ADMIN_ACCESS_MANAGE")
        other.includes("ADMIN_ACCESS_MANAGE")
        members == 0
    }
})

// an account's enabling and disabling is an account administrator's: a Party screen user's post, with authorization on,
// leaves it as it was (SEC-ADM-89; the framework's UserServices ask ADMIN_IDENTITY_MANAGE too once mr-moqui 8c4177a9f is merged)
feature("a Party screen user without ADMIN_IDENTITY_MANAGE disables no account (SEC-ADM-89)", {
    when() {
        const disabled = postAuthorized(PLAIN.toLowerCase(), "disableUserAccount", {userId: PARTY})
        return {disabled, after: account(PARTY)}
    },
    then({disabled, after}) {
        after.disabled != "Y"
    }
})

// a new account's group is given through Admin's access rules too (SEC-ADM-91): a Party screen user makes no account in
// a group, MarbleErpFull among them; MarbleErpFull, a registered bundle, is given on Add to Group only by ADMIN; the
// deprecated MarbleErpAdmin, its bundle disabled, is given to no one, ADMIN included
feature("a new account's group goes through Admin's access rules; only ADMIN adds a user to MarbleErpFull, no one to MarbleErpAdmin (SEC-ADM-91)", {
    when() {
        make("mantle.party.Party", {partyId: "SPEC_EPS_NEW", partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: "SPEC_EPS_NEW", firstName: "Spec", lastName: "New"})
        const madeByPlain = postAuthorized(PLAIN.toLowerCase(), "createUserAccount", {partyId: "SPEC_EPS_NEW", username: "spec.eps.new",
            emailAddress: "spec.eps.new@example.com", newPassword: "Lantern-quartz-41!", newPasswordVerify: "Lantern-quartz-41!",
            userGroupId: "MarbleErpFull"})
        const newAccounts = sys(() => ec.entity.find("moqui.security.UserAccount").condition("username", "spec.eps.new").count())
        // an access administrator of an organization, not ADMIN, does not give full Marble access (review): only ADMIN does
        makeUser("SPEC_EPS_ACCESS", ["ADMIN_ACCESS_MANAGE", "ADMIN_ACCESS_VIEW"])
        const byAccessAdmin = post("spec_eps_access", "createUserGroupMember", {partyId: PARTY, userId: PARTY, userGroupId: "MarbleErpFull"})
        const added = post("john.doe", "createUserGroupMember", {partyId: PARTY, userId: PARTY, userGroupId: "MarbleErpFull"})
        const deprecated = post("john.doe", "createUserGroupMember", {partyId: PARTY, userId: PARTY, userGroupId: "MarbleErpAdmin"})
        const members = groupId => sys(() => ec.entity.find("moqui.security.UserGroupMember")
            .condition({userGroupId: groupId, userId: PARTY}).count())
        return {madeByPlain, newAccounts, byAccessAdmin, added, deprecated, full: members("MarbleErpFull"), admin: members("MarbleErpAdmin")}
    },
    then({madeByPlain, newAccounts, byAccessAdmin, added, deprecated, full, admin}) {
        newAccounts == 0
        byAccessAdmin.includes("NOT_DELEGABLE")
        added == ""
        full == 1
        deprecated.includes("UNREGISTERED_BUNDLE")
        admin == 0
    }
})

// whose account an administrator changes on Edit Party is Mantle's rule (Identity.js requireAccountChange), as in BOSS's Admin: one
// limited to an organization, the people who work there and customers; one of every organization, a person who works for two as well
feature("Edit Party's account and group changes: an organization's administrator for its own people and customers, ADMIN for a person of two organizations", {
    when() {
        const operator = "SPEC_EPS_OPER"
        makeUser(operator, ["ADMIN_IDENTITY_MANAGE", "ADMIN_ACCESS_MANAGE", "ADMIN_ACCESS_VIEW"])
        for (const artifactGroupId of ["MarbleErpApp", "SimpleScreensParty"]) {
            const artifactAuthzId = operator + "_" + artifactGroupId
            make("moqui.security.ArtifactAuthz", {artifactAuthzId, userGroupId: operator, artifactGroupId,
                authzTypeEnumId: "AUTHZT_ALWAYS", authzActionEnumId: "AUTHZA_ALL"})
            for (const entityFilterSetId of ["MARBLE_USER_ORG", "MANTLE_ACTIVE_ORG"])
                make("moqui.security.ArtifactAuthzFilter", {artifactAuthzId, entityFilterSetId})
        }
        const person = (userId, organizations, relationshipTypeEnumId) => {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
            make("moqui.security.UserAccount", {userId, username: userId.toLowerCase(), partyId: userId})
            for (const toPartyId of organizations)
                make("mantle.party.PartyRelationship", {relationshipTypeEnumId, fromPartyId: userId, toPartyId,
                    toRoleTypeId: "OrgInternal", fromDate: 0})
            return userId
        }
        make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtAgent", fromPartyId: operator, toPartyId: "ORG_ZIZI_RETAIL",
            toRoleTypeId: "OrgInternal", fromDate: 0})
        const own = person("SPEC_EPS_OWN", ["ORG_ZIZI_RETAIL"], "PrtAgent")
        const buyer = person("SPEC_EPS_BUYER", ["ORG_ZIZI_RETAIL"], "PrtCustomer")
        const both = person("SPEC_EPS_BOTH", ["ORG_ZIZI_RETAIL", "ORG_ZIZI_SERVICES"], "PrtAgent")
        const change = (username, userId) => {
            const errors = []
            const run = (transition, parameters) =>
                errors.push(postAuthorized(username, transition, {partyId: userId, userId, ...parameters}).errors)
            run("disableUserAccount", {})
            const disabled = account(userId).disabled
            run("enableUserAccount", {})
            run("updateUserAccount", {username: userId.toLowerCase() + ".new"})
            run("createUserGroupMember", {userGroupId: "MarbleErpSell"})
            const member = () => sys(() => ec.entity.find("moqui.security.UserGroupMember")
                .condition({userGroupId: "MarbleErpSell", userId}).useCache(false).one())
            const given = member()
            run("updateUserGroupMember", {userGroupId: "MarbleErpSell", userGroupMemberId: given?.userGroupMemberId,
                memberRevision: String(Number(given?.lastUpdatedStamp))})
            const after = account(userId)
            return [errors.join(""), disabled, after.disabled, after.username, !!given && !given.thruDate, !!member()?.thruDate].join(",")
        }
        // a reset password is mailed for a person who works at the organization now, not for one who starts there later
        const starts = (userId, toPartyId) =>
            make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtAgent", fromPartyId: userId, toPartyId,
                toRoleTypeId: "OrgInternal", fromDate: Date.now() + 3 * 86400000})
        const leaves = person("SPEC_EPS_LEAVES", ["ORG_ZIZI_RETAIL"], "PrtAgent")
        starts(leaves, "ORG_ZIZI_SERVICES")
        const comes = person("SPEC_EPS_COMES", ["ORG_ZIZI_SERVICES"], "PrtAgent")
        starts(comes, "ORG_ZIZI_RETAIL")
        const resets = [leaves, comes].map(userId =>
            postAuthorized(operator.toLowerCase(), "resetPassword", {partyId: userId, userId}).errors.includes("IDENTITY_GLOBAL"))
        return {own: change(operator.toLowerCase(), own), buyer: change(operator.toLowerCase(), buyer), both: change("john.doe", both), resets}
    },
    then({own, buyer, both, resets}) {
        resets.join() == "false,true"
        own == ",Y,N,spec_eps_own.new,true,true"
        buyer == ",Y,N,spec_eps_buyer.new,true,true"
        both == ",Y,N,spec_eps_both.new,true,true"
    }
})

// Find Duplicates' identification matches are masked and never by a tax identification (Mantle find#PartyDuplicates;
// SEC-BAP-140 review)
feature("a party's duplicates show an identification match masked and none by SSN (SEC-BAP-140)", {
    when() {
        make("mantle.party.Party", {partyId: "SPEC_EPS_TWIN", partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: "SPEC_EPS_TWIN", firstName: "Spec", lastName: "Twin"})
        make("mantle.party.PartyIdentification", {partyId: "SPEC_EPS_TWIN", partyIdTypeEnumId: "PtidSsn", idValue: SSN})
        make("mantle.party.PartyIdentification", {partyId: "SPEC_EPS_TWIN", partyIdTypeEnumId: "PtidPassport",
            idValue: identification("PtidPassport").idValue})
        const found = sys(() => ec.service.sync().name("mantle.party.DuplicateServices.find#PartyDuplicates").parameters({partyId: PARTY}).call())
        return {matches: Array.from(found.matchingInfoByPartyId?.SPEC_EPS_TWIN || []), passport: identification("PtidPassport").idValue}
    },
    then({matches, passport}) {
        matches.some(row => row.matchType == "identification")
        !JSON.stringify(matches).includes(SSN) && !JSON.stringify(matches).includes(passport)
        !matches.some(row => row.partyIdTypeEnumId == "PtidSsn")
    }
})

// an organization's parent (PrtOrgRollup), which printers, ledgers and party reach read as one family, is set only through
// Mantle's store#OrganizationParent, never written as a plain relationship (mantle/party/Relationships.js; SEC-BAP-103
// review); another relationship is written as before
feature("Edit Party sets no organization's parent outside Admin's organization rules; another relationship is made as before (SEC-BAP-103)", {
    when() {
        for (const partyId of ["SPEC_EPS_ORGA", "SPEC_EPS_ORGB"]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
            make("mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
        }
        const rollups = () => sys(() => ec.entity.find("mantle.party.PartyRelationship")
            .condition({fromPartyId: "SPEC_EPS_ORGA", relationshipTypeEnumId: "PrtOrgRollup"}).count())
        const rollup = post(PLAIN.toLowerCase(), "createPartyRelationship", {partyId: "SPEC_EPS_ORGA", relationshipTypeEnumId: "PrtOrgRollup",
            fromPartyId: "SPEC_EPS_ORGA", fromRoleTypeId: "OrgInternal", toPartyId: "SPEC_EPS_ORGB", toRoleTypeId: "OrgInternal",
            fromDate: ec.user.nowTimestamp})
        const afterPlain = rollups()
        // a contact relationship, made as before; then turned into a rollup by its change, refused
        const contact = post(PLAIN.toLowerCase(), "createPartyRelationship", {partyId: "SPEC_EPS_ORGA", relationshipTypeEnumId: "PrtContact",
            fromPartyId: PARTY, fromRoleTypeId: "Contact", toPartyId: "SPEC_EPS_ORGA", toRoleTypeId: "_NA_", fromDate: ec.user.nowTimestamp})
        const contactRow = sys(() => ec.entity.find("mantle.party.PartyRelationship")
            .condition({fromPartyId: PARTY, toPartyId: "SPEC_EPS_ORGA", relationshipTypeEnumId: "PrtContact"}).useCache(false).one())
        const turned = post(PLAIN.toLowerCase(), "updatePartyRelationship", {partyId: "SPEC_EPS_ORGA",
            partyRelationshipId: contactRow?.partyRelationshipId, relationshipTypeEnumId: "PrtOrgRollup"})
        return {rollup, afterPlain, contact, contactRow: !!contactRow, turned, after: rollups(),
            contactType: sys(() => ec.entity.find("mantle.party.PartyRelationship")
                .condition("partyRelationshipId", contactRow?.partyRelationshipId).useCache(false).one())?.relationshipTypeEnumId}
    },
    then({rollup, afterPlain, contact, contactRow, turned, after, contactType}) {
        rollup.includes("PERMISSION_DENIED")
        afterPlain == 0
        contact == ""
        contactRow
        turned.includes("RELATIONSHIP_RESTRICTED")
        contactType == "PrtContact"
        after == 0
    }
})

// removing a membership checks the revision the form showed, so one changed since the page loaded is not ended
feature("Edit Party removes a group membership only at the revision the form showed", {
    when() {
        make("moqui.security.UserGroup", {userGroupId: "SPEC_EPS_STALE", description: "Spec stale removal group"})
        make("moqui.security.UserGroupMember", {userGroupId: "SPEC_EPS_STALE", userId: PARTY, fromDate: 0})
        const row = sys(() => ec.entity.find("moqui.security.UserGroupMember")
            .condition({userGroupId: "SPEC_EPS_STALE", userId: PARTY}).useCache(false).one())
        const key = {partyId: PARTY, userId: PARTY, userGroupId: "SPEC_EPS_STALE", userGroupMemberId: row.userGroupMemberId}
        const missing = post("john.doe", "updateUserGroupMember", key)
        const stale = post("john.doe", "updateUserGroupMember", {...key, memberRevision: String(Number(row.lastUpdatedStamp) - 1000)})
        const open = sys(() => ec.entity.find("moqui.security.UserGroupMember")
            .condition({userGroupMemberId: row.userGroupMemberId}).useCache(false).one()).thruDate
        const removed = post("john.doe", "updateUserGroupMember", {...key, memberRevision: String(Number(row.lastUpdatedStamp))})
        return {missing, stale, open, removed}
    },
    then({missing, stale, open, removed}) {
        missing.includes("STALE_REVISION") && stale.includes("REVISION_CHANGED")
        open == null
        removed == ""
    }
})
