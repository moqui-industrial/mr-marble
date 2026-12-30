// Marble's record codes in the palette (marble.ShellServices.search#RecordCodes, a palette-source of marble.xml, through the
// webroot shellSearch transition; plan/MR-Upgrade.md §5.2) and the active organization's choice (marble/Organization), as a
// MarbleErpSell user who is an agent of two organizations, with artifact authorization on: "so <id>" opens the sales order,
// "so" the order find, "so <name>" the find by the customer of that name and by the text, a bare id its record; another
// organization's order is no row (nor its id), a purchase order is no "so" row, a code of an area the user is not given
// (iv, Accounting) and an unknown code answer nothing. Choosing an organization sets ACTIVE_ORGANIZATION; one that is not
// the user's, or a choice by GET, is refused.
// Run: ./moq test mr-marble --spec RecordCodes
const SELL = "SPEC_RC_SELL"
const ORG_A = "SPEC_RC_ORG_A",
    ORG_B = "SPEC_RC_ORG_B",
    ORG_C = "SPEC_RC_ORG_C"
const CUSTOMER = "SPEC_RC_CUST",
    SUPPLIER = "SPEC_RC_SUPP"
const webroot = "component://webroot/screen/webroot.xml"
const marble = "component://mr-marble/screen/marble.xml"

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    system(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
function asSell(run) {
    signIn(SELL.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// the urls of Marble's palette group for the text, or null when the group is not in the answer
function codeUrls(text) {
    const result = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("shellSearch", {text, groups: "MarbleRecords", limit: "10"}, null)
    let json = null
    try {
        json = JSON.parse(result.output)
    } catch (err) {
        json = null
    }
    ec.message.clearErrors()
    const group = ((json && json.groups) || []).find(one => one.group === "MarbleRecords")
    return group ? group.rows.map(row => row.url) : null
}
const order = (orderId, vendorPartyId, customerPartyId) => {
    make("mantle.order.OrderHeader", {orderId, statusId: "OrderPlaced", entryDate: ec.user.nowTimestamp, currencyUomId: "USD"})
    make("mantle.order.OrderPart", {orderId, orderPartSeqId: "01", vendorPartyId, customerPartyId, statusId: "OrderPlaced"})
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        make("mantle.party.Party", {partyId: SELL, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: SELL, firstName: "Spec", lastName: "Seller"})
        make("moqui.security.UserAccount", {
            userId: SELL,
            username: SELL.toLowerCase(),
            partyId: SELL,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSell", userId: SELL, fromDate: 0})
        // the user is an agent of A and C, not of B
        for (const org of [ORG_A, ORG_B, ORG_C]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
        }
        for (const org of [ORG_A, ORG_C])
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtAgent",
                fromPartyId: SELL,
                toPartyId: org,
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        make("mantle.party.Party", {partyId: CUSTOMER, partyTypeEnumId: "PtyOrganization", ownerPartyId: "_NA_"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Spec Zyxacme Customer"})
        make("mantle.party.PartyRole", {partyId: CUSTOMER, roleTypeId: "Customer"})
        make("mantle.party.Party", {partyId: SUPPLIER, partyTypeEnumId: "PtyOrganization", ownerPartyId: "_NA_"})
        make("mantle.party.Organization", {partyId: SUPPLIER, organizationName: "Spec Supplier"})
        make("mantle.party.PartyRole", {partyId: SUPPLIER, roleTypeId: "Supplier"})
        // a sales order of each organization, and a purchase order of the first
        order("SPEC_RC_A_SO", ORG_A, CUSTOMER)
        order("SPEC_RC_B_SO", ORG_B, CUSTOMER)
        order("SPEC_RC_A_PO", SUPPLIER, ORG_A)
        make("mantle.account.invoice.Invoice", {
            invoiceId: "SPEC_RC_A_INV",
            invoiceTypeEnumId: "InvoiceSales",
            fromPartyId: ORG_A,
            toPartyId: CUSTOMER,
            statusId: "InvoiceInProcess",
            invoiceDate: ec.user.nowTimestamp,
            currencyUomId: "USD"
        })
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature(
    "a code and an id open the record, a code alone its find, a code and a name the find; another organization's order is none",
    {
        when() {
            return asSell(() => ({
                sales: codeUrls("so SPEC_RC_A_SO"),
                otherOrg: codeUrls("so SPEC_RC_B_SO"),
                purchaseAsSales: codeUrls("so SPEC_RC_A_PO"),
                purchase: codeUrls("po SPEC_RC_A_PO"),
                find: codeUrls("so"),
                byName: codeUrls("so zyxacme"),
                // an _ is itself, not any character
                underscore: codeUrls("so zyx_cme"),
                bareId: codeUrls("SPEC_RC_A_SO"),
                bareOtherOrg: codeUrls("SPEC_RC_B_SO"),
                invoice: codeUrls("iv SPEC_RC_A_INV"),
                bareInvoice: codeUrls("SPEC_RC_A_INV"),
                unknown: codeUrls("zz SPEC_RC_A_SO")
            }))
        },
        then({
            sales,
            otherOrg,
            purchaseAsSales,
            purchase,
            find,
            byName,
            underscore,
            bareId,
            bareOtherOrg,
            invoice,
            bareInvoice,
            unknown
        }) {
            sales[0] == "/qapps/marble/Order/OrderDetail?orderId=SPEC_RC_A_SO"
            // the find for the text comes after the record
            sales[sales.length - 1].startsWith("/qapps/marble/Order/FindOrder?orderType=Sales&orderName=SPEC_RC_A_SO")
            // another organization's order: the find for the text alone, no record
            !otherOrg.some(url => url.includes("OrderDetail"))
            !purchaseAsSales.some(url => url.includes("OrderDetail"))
            purchase[0] == "/qapps/marble/Order/OrderDetail?orderId=SPEC_RC_A_PO"
            find == ["/qapps/marble/Order/FindOrder?orderType=Sales"]
            byName.includes("/qapps/marble/Order/FindOrder?orderType=Sales&customerPartyId=" + CUSTOMER)
            byName[byName.length - 1] ==
                "/qapps/marble/Order/FindOrder?orderType=Sales&orderName=zyxacme&orderName_op=contains&orderName_ic=Y"
            !underscore.some(url => url.includes("customerPartyId"))
            bareId == ["/qapps/marble/Order/OrderDetail?orderId=SPEC_RC_A_SO"]
            bareOtherOrg == null
            // Accounting is not the Sell user's: no invoice by code or by id
            invoice == null
            bareInvoice == null
            unknown == null
        }
    }
)

feature("choosing an organization sets the active organization; another organization, or a GET, is refused", {
    when() {
        return asSell(() => {
            const choose = (partyId, method = "post") => {
                const result = ec.screen.makeTest().rootScreen(marble).render("Organization/choose", {partyId}, method)
                ec.message.clearErrors()
                return {status: result.status, active: ec.user.getPreference("ACTIVE_ORGANIZATION") || null}
            }
            // a link followed from elsewhere (a GET) changes nothing (SEC-RTE-08)
            return {own: choose(ORG_A), other: choose(ORG_B), byGet: choose(ORG_C, "get"), cleared: choose("")}
        })
    },
    then({own, other, byGet, cleared}) {
        own.active == ORG_A
        // refused: the preference stays
        other.active == ORG_A
        byGet.active == ORG_A
        cleared.active == null
    }
})

feature("a facility, a production run, a picklist and a project's task open for one who sees them", {
    when() {
        for (const userGroupId of ["MarbleErpStock", "MarbleErpMake", "MarbleErpWork"])
            make("moqui.security.UserGroupMember", {userGroupId, userId: SELL, fromDate: 0})
        const work = values => make("mantle.work.effort.WorkEffort", Object.assign({statusId: "WeInPlanning"}, values))
        for (const [key, ownerPartyId] of [
            ["A", ORG_A],
            ["B", ORG_B],
            ["S", SUPPLIER]
        ])
            make("mantle.facility.Facility", {facilityId: "SPEC_RC_FA_" + key, facilityTypeEnumId: "FcTpWarehouse", facilityName: "Spec store " + key, ownerPartyId})
        for (const [key, ownerPartyId] of [
            ["A", ORG_A],
            ["B", ORG_B]
        ]) {
            const facilityId = "SPEC_RC_FA_" + key
            work({workEffortId: "SPEC_RC_RN_" + key, workEffortTypeEnumId: "WetProject", purposeEnumId: "WepProductionRun", workEffortName: "Spec run", ownerPartyId, facilityId})
            work({workEffortId: "SPEC_RC_PK_" + key, workEffortTypeEnumId: "WetTask", purposeEnumId: "WepShipmentShip", workEffortName: "Spec load", ownerPartyId, facilityId})
            work({workEffortId: "SPEC_RC_PJ_" + key, workEffortTypeEnumId: "WetProject", workEffortName: "Spec project", ownerPartyId, visibilityEnumId: "WevWorkGroup"})
            work({workEffortId: "SPEC_RC_TK_" + key, workEffortTypeEnumId: "WetTask", purposeEnumId: "WepTask", rootWorkEffortId: "SPEC_RC_PJ_" + key, workEffortName: "Spec task"})
        }
        make("mantle.work.effort.WorkEffortParty", {workEffortId: "SPEC_RC_PJ_A", partyId: SELL, roleTypeId: "Worker", fromDate: 0})
        const opened = id => (codeUrls(id) || []).some(url => url.includes(id))
        return asSell(() => ({
            facilities: ["A", "B", "S"].filter(key => opened("SPEC_RC_FA_" + key)),
            runs: ["A", "B"].filter(key => opened("SPEC_RC_RN_" + key)),
            picklists: ["A", "B"].filter(key => opened("SPEC_RC_PK_" + key)),
            projects: ["A", "B"].filter(key => opened("SPEC_RC_PJ_" + key)),
            tasks: ["A", "B"].filter(key => opened("SPEC_RC_TK_" + key))
        }))
    },
    then({facilities, runs, picklists, projects, tasks}) {
        // the user's organization's, and a supplier's facility
        facilities == ["A", "S"]
        runs == ["A"]
        picklists == ["A"]
        projects == ["A"]
        tasks == ["A"]
    }
})

feature("the runs a user finds are those of their organizations; an administrator of Manufacturing finds every one", {
    when() {
        const condition = username => {
            signIn(username)
            try {
                return ec.resource.script("component://mr-marble/template/work/RunScope.js").condition()
            } finally {
                signIn("john.doe")
            }
        }
        const administrator = (userId, area) => {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: area})
            make("moqui.security.UserAccount", {userId, username: userId.toLowerCase(), partyId: userId})
            make("moqui.security.UserGroup", {userGroupId: userId, description: "Spec administrator of " + area})
            for (const userGroupId of [userId, "MarbleErpMake"])
                make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: 0})
            system(() => ec.resource.script("component://mr-mantle/test/AreaGrants.js").grantArea(userId, area))
            return userId.toLowerCase()
        }
        const manufacturing = administrator("SPEC_RC_MFG", "MANUFACTURING")
        const warehouse = administrator("SPEC_RC_WH", "WAREHOUSE")
        const every = username => condition(username) == null
        return {maker: every(SELL.toLowerCase()), system: every("john.doe"), manufacturing: every(manufacturing), warehouse: every(warehouse)}
    },
    then({maker, system, manufacturing, warehouse}) {
        maker == false
        system == true
        manufacturing == true
        warehouse == false
    }
})
