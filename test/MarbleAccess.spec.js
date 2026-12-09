// Marble ERP's access groups (data/ZmeMarbleErpSetupGroupsData.xml; plan/MR-Upgrade.md D3, D7, D12): a user in MarbleErpFull who
// is not in ADMIN holds the Mantle permissions ADMIN is granted for Marble's work and opens the app; a MarbleErpSell user opens
// Sell's areas and is refused Money's; each group's registered bundle carries exactly its grants, the posted-ledger tools are
// Full's and never Money's, and each group defaults to compact with the drawer closed. Artifact authorization is on for the
// renders and checks. The posted-ledger rule itself is Mantle's (mr-mantle test/ledger/PostedLedgerEdit).
// Run: ./moq test mr-marble --spec MarbleAccess
const FULL = "SPEC_MA_FULL",
    SELL = "SPEC_MA_SELL",
    NONE = "SPEC_MA_NONE"
// two internal organizations, the Full user an agent of the first, and an order of each
const ORG_A = "SPEC_MA_ORG_A",
    ORG_B = "SPEC_MA_ORG_B"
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
// an html render of a path under the app root: its status, errors and output
function render(path, parameters = {}) {
    const result = ec.screen.makeTest().rootScreen(root).renderMode("html").render(path, parameters, null)
    const errors =
        Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {status: result.status, errors, output: String(result.output || "")}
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
        for (const org of [ORG_A, ORG_B]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
            make("mantle.order.OrderHeader", {
                orderId: org + "_SO",
                orderName: "SPECMA order",
                statusId: "OrderPlaced",
                entryDate: ec.user.nowTimestamp,
                currencyUomId: "USD"
            })
            make("mantle.order.OrderPart", {
                orderId: org + "_SO",
                orderPartSeqId: "01",
                vendorPartyId: org,
                customerPartyId: NONE,
                statusId: "OrderPlaced"
            })
        }
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: FULL,
            toPartyId: ORG_A,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
    },
    cleanup() {
        login("john.doe")
    }
})

// ADMIN's grants that Full leaves out on purpose (plan/impl-access.md), each an id, a prefix (X_*) or a suffix (*_X)
const LEFT_OUT = [
    // ADMIN's alone in Mantle's data: every organization (SEC-BOS-02), self approval (SEC-BOS-06), a salary repair
    "*_ALL_ORGANIZATIONS",
    "ACCOUNTING_SELF_APPROVAL",
    "PAYROLL_REPAIR",
    // the instance's administration and tools, and taking over another user's records
    "ADMIN_*",
    "Agent*",
    "MONITOR_*",
    "SSH_*",
    "*_OWNER_CHANGE",
    "AIDE_READ",
    "DEV_AIDE",
    "CHAT_COMMAND",
    "ChatBridgeAdmin",
    "ChatStickerAdmin",
    "DashboardRemote",
    "SearchRemote",
    "PushHealthAdmin",
    "VoiceAdmin",
    "EMAIL_ACCOUNT_HOSTED",
    "ExamplePerm",
    "GIT_CI_ADMIN",
    "REST_SCHEMA",
    "REPORT_SAVE_LOCATION",
    "ORG_CONSTITUTION_EDIT",
    "EDI_ADMIN",
    // domains with no Marble screen (MR-Upgrade §3): storefront, marketing, messaging, maintenance work, people and payroll,
    // insights, resource booking, support cases and warranty, work processes, the sales pipeline
    "COMMERCE_*",
    "MARKETING_*",
    "MESSAGE_*",
    "MAINTENANCE_*",
    "PEOPLE_*",
    "PAYROLL_APPROVE",
    "PAYROLL_CONFIGURE",
    "INSIGHTS_*",
    "RESOURCE_*",
    "SUPPORT_*",
    "WARRANTY_APPROVE",
    "WORK_PROCESS_*",
    "SALES_CONFIGURE",
    "SALES_CUSTOMER_INVITE",
    "SALES_FORECAST_EDIT",
    "SALES_IMPORT",
    "SALES_OPPORTUNITY_EDIT",
    "SALES_TEAM_MANAGE",
    "SALES_TEAM_VIEW",
    // the policy editors and planning BOSS has and Marble does not
    "PRODUCTION_POLICY_EDIT",
    "PURCHASE_POLICY_EDIT",
    "RETURN_POLICY_EDIT",
    "QUALITY_TEMPLATE_EDIT",
    "QUALITY_VERIFY",
    "SUPPLY_PLAN_*"
]
const leftOut = id =>
    LEFT_OUT.some(rule =>
        rule.startsWith("*") ? id.endsWith(rule.slice(1)) : rule.endsWith("*") ? id.startsWith(rule.slice(0, -1)) : id === rule
    )

feature(
    "a MarbleErpFull user, not in ADMIN, holds ADMIN's Marble permissions and opens the app; one in no Marble group is refused",
    {
        when() {
            const fullPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "MarbleErpFull"})
            const adminPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "ADMIN"})
            const full = asUser(FULL, () => ({
                admin: ec.user.isInGroup("ADMIN"),
                notHeld: fullPermissions.filter(id => !ec.user.hasPermission(id)),
                dashboard: render("dashboard")
            }))
            return Object.assign(full, {
                // what ADMIN is granted, but for what is left out on purpose, Full holds
                missing: adminPermissions.filter(id => !fullPermissions.includes(id) && !leftOut(id)),
                outsider: asUser(NONE, () => render("dashboard"))
            })
        },
        then({admin, notHeld, missing, dashboard, outsider}) {
            admin == false
            notHeld.length == 0
            missing.join(",") == ""
            dashboard.status == 200
            dashboard.errors == ""
            outsider.errors.includes(
                "User SPEC_MA_NONE is not authorized for AT_XML_SCREEN [component://mr-marble/screen/marble/dashboard.xml]"
            )
        }
    }
)

feature("a MarbleErpFull user with no active organization finds the orders of their organization, not another's", {
    when() {
        return asUser(FULL, () => ({
            active: ec.user.getPreference("ACTIVE_ORGANIZATION") || null,
            found: render("Order/FindOrder")
        }))
    },
    then({active, found}) {
        active == null
        found.errors == ""
        found.output.includes(ORG_A + "_SO")
        !found.output.includes(ORG_B + "_SO")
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
    "each Marble group's bundle carries exactly its grants and artifacts; the posted-ledger tools are Full's, never Money's; compact by default",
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
            // each bundle's artifact bindings are its group's ArtifactAuthz rows, type and filters alike
            for (const userGroupId of GROUPS.concat(["MarbleErpAdmin"])) {
                const authz = system(() =>
                    Array.from(ec.entity.find("moqui.security.ArtifactAuthz").condition("userGroupId", userGroupId).list()).map(
                        row => {
                            const filters = ids("moqui.security.ArtifactAuthzFilter", "entityFilterSetId", {
                                artifactAuthzId: row.artifactAuthzId
                            })
                            return [row.artifactGroupId, row.authzTypeEnumId, filters.join(",")].join("|")
                        }
                    )
                ).sort()
                const bound = system(() =>
                    Array.from(
                        ec.entity.find("moqui.security.CapabilityBundleArtifact").condition("userGroupId", userGroupId).list()
                    ).map(row =>
                        [
                            row.artifactGroupId,
                            row.authzTypeEnumId,
                            (row.entityFilterSetIds || "")
                                .split(",")
                                .filter(id => id)
                                .sort()
                                .join(",")
                        ].join("|")
                    )
                ).sort()
                if (JSON.stringify(authz) !== JSON.stringify(bound))
                    problems.push(`${userGroupId}: authz ${authz}, bound ${bound}`)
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
