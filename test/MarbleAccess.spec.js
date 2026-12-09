// Marble ERP's access groups (data/ZmeMarbleErpSetupGroupsData.xml; plan/MR-Upgrade.md D3, D7, D12): a user in MarbleErpFull who
// is not in ADMIN holds the Mantle permissions ADMIN is granted for Marble's work and opens the app; a MarbleErpSell user opens
// Sell's areas and is refused Money's; each group's registered bundle carries exactly its grants, the posted-ledger tools are
// Full's and never Money's, and each group defaults to compact with the drawer closed. Artifact authorization is on for the
// renders and checks. The posted-ledger rule itself is Mantle's (mr-mantle test/ledger/PostedLedgerEdit).
// Run: ./moq test mr-marble --spec MarbleAccess
const FULL = "SPEC_MA_FULL",
    SELL = "SPEC_MA_SELL",
    NONE = "SPEC_MA_NONE"
const root = "component://mr-marble/screen/marble.xml"
const area = name => "component://mr-marble/screen/SimpleScreens/" + name + ".xml"
const GROUPS = [
    "MarbleErpFull",
    "MarbleErpSell",
    "MarbleErpBuy",
    "MarbleErpStock",
    "MarbleErpMake",
    "MarbleErpMoney",
    "MarbleErpWork",
    "MarbleErpSetup"
]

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
const ids = (entity, field, conditions) =>
    system(() =>
        Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list())
            .map(row => row[field])
            .sort()
    )
// run as the user with artifact authorization on
function asUser(userId, run) {
    login(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
    }
}
// an html render of a path under the app root: its status and errors
function render(path) {
    const result = ec.screen.makeTest().rootScreen(root).renderMode("html").render(path, {}, null)
    const errors =
        Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {status: result.status, errors}
}
const permitted = name => ec.artifactExecution.isPermitted(area(name), "AT_XML_SCREEN", "AUTHZA_VIEW")

spec({
    setupSpec() {
        login("john.doe")
        for (const [userId, userGroupId] of [
            [FULL, "MarbleErpFull"],
            [SELL, "MarbleErpSell"],
            [NONE, null]
        ]) {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userGroupId || "None"})
            make("moqui.security.UserAccount", {
                userId,
                username: userId.toLowerCase(),
                partyId: userId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            if (userGroupId) make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: 0})
        }
    },
    cleanup() {
        login("john.doe")
    }
})

feature("a MarbleErpFull user, not in ADMIN, holds ADMIN's Marble permissions and opens the app", {
    when() {
        const fullPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "MarbleErpFull"})
        const adminPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "ADMIN"})
        const full = asUser(FULL, () => ({
            admin: ec.user.isInGroup("ADMIN"),
            notHeld: fullPermissions.filter(id => !ec.user.hasPermission(id)),
            // ADMIN's own grants that Full holds too, the posted-ledger tools among them
            shared: fullPermissions.filter(id => adminPermissions.includes(id)),
            dashboard: render("dashboard")
        }))
        // a user in no Marble group is refused the same render
        return Object.assign(full, {outsider: asUser(NONE, () => render("dashboard"))})
    },
    then({admin, notHeld, shared, dashboard, outsider}) {
        admin == false
        notHeld.length == 0
        shared.includes("ACCOUNTING_POSTED_EDIT")
        shared.includes("INVOICE_APPROVE")
        shared.includes("ORDER_APPROVE")
        dashboard.status == 200
        dashboard.errors == ""
        outsider.status != 200 || outsider.errors.includes("not authorized")
    }
})

feature("a MarbleErpSell user opens Sell's areas and is refused a Money screen", {
    when() {
        return asUser(SELL, () => ({
            order: permitted("Order"),
            customer: permitted("Customer"),
            accounting: permitted("Accounting"),
            invoices: render("Accounting/Invoice/FindInvoice"),
            postedEdit: ec.user.hasPermission("ACCOUNTING_POSTED_EDIT")
        }))
    },
    then({order, customer, accounting, invoices, postedEdit}) {
        order
        customer
        !accounting
        invoices.status != 200 || invoices.errors.includes("not authorized")
        !postedEdit
    }
})

feature(
    "each Marble group's bundle carries exactly its grants; the posted-ledger tools are Full's, never Money's; compact by default",
    {
        when() {
            const problems = []
            const full = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "MarbleErpFull"})
            for (const userGroupId of GROUPS) {
                const granted = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId})
                const carried = ids("moqui.security.CapabilityBundlePermission", "userPermissionId", {userGroupId})
                if (JSON.stringify(granted) !== JSON.stringify(carried))
                    problems.push(`${userGroupId}: granted ${granted}, carried ${carried}`)
                const beyond = granted.filter(id => !full.includes(id))
                if (beyond.length) problems.push(`${userGroupId} holds what Full does not: ${beyond}`)
                const preferences = system(() =>
                    Array.from(ec.entity.find("moqui.security.UserGroupPreference").condition("userGroupId", userGroupId).list())
                        .map(row => row.preferenceKey + "=" + row.preferenceValue)
                        .sort()
                        .join(",")
                )
                if (preferences !== "QUASAR_LEFT_OPEN=false,SHELL_DENSITY=compact,TUI_DRAWER_OPEN=false")
                    problems.push(`${userGroupId} preferences: ${preferences}`)
            }
            const postedEdit = ids("moqui.security.UserGroupPermission", "userGroupId", {
                userPermissionId: "ACCOUNTING_POSTED_EDIT"
            }).filter(id => id.startsWith("MarbleErp"))
            return {problems, postedEdit}
        },
        then({problems, postedEdit}) {
            problems.join("\n") == ""
            JSON.stringify(postedEdit) == JSON.stringify(["MarbleErpAdmin", "MarbleErpFull"])
        }
    }
)
