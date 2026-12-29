// Marble ERP's access groups (data/ZmeMarbleErpSetupGroupsData.xml; plan/MR-Upgrade.md D3, D7, D12): a user in MarbleErpFull who
// is not in ADMIN holds the Mantle permissions ADMIN is granted for Marble's work and opens the app; a MarbleErpSell user opens
// Sell's areas and is refused Money's; each group's registered bundle carries exactly its grants, the posted-ledger tools are
// Full's and never Money's, and each group defaults to compact with the drawer closed. The deprecated MarbleErpAdmin's grants
// are exactly Full's and its bundle is disabled, and a member of it passes what the Full user passes (plan/impl-access.md).
// Artifact authorization is on for the renders and checks. The posted-ledger rule itself is Mantle's (mr-mantle
// test/ledger/PostedLedgerEdit).
// Run: ./moq test mr-marble --spec MarbleAccess
const FULL = "SPEC_MA_FULL",
    LEGACY = "SPEC_MA_LEGACY",
    SELL = "SPEC_MA_SELL",
    BUY = "SPEC_MA_BUY",
    STOCK = "SPEC_MA_STOCK",
    SETUP = "SPEC_MA_SETUP",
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
    signIn(userId.toLowerCase())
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
// an html render of a path under the app root: its status, errors and output
function render(path, parameters = {}) {
    const result = ec.screen.makeTest().rootScreen(root).renderMode("html").render(path, parameters, null)
    const errors =
        Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {status: result.status, errors, output: String(result.output || "")}
}
// the ids of the entity's rows among those given, found as the user under the screen at location: its authz's entity filters
// apply, with the user's organizations set as the app root sets them. Only the field is selected, as the screens' finds select
// theirs, so a view joins only the members it needs
function findUnder(location, entityName, field, values) {
    system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
    return ec.artifactExecution.runAsUser(location, () =>
        Array.from(ec.entity.find(entityName).condition(field, "in", values).selectField(field).useCache(false).list())
            .map(row => row[field])
            .sort()
    )
}
const permitted = name => ec.artifactExecution.isPermitted(area(name), "AT_XML_SCREEN", "AUTHZA_VIEW")
// whether a link to the area shows, asked of the user's own grants (template/basic/AreaAccess.js): the HR dashboard's
// Employees is Party's Find Party, for Setup and not for Stock (or Work)
const salesReports = () => ec.resource.script("component://mr-marble/template/basic/AreaAccess.js").salesReports()
const productCosts = () => ec.resource.script("component://mr-marble/template/basic/AreaAccess.js").productCosts()
const linkShown = name => ec.resource.script("component://mr-marble/template/basic/AreaAccess.js").area(name)

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        for (const [userId, userGroupId] of [
            [FULL, "MarbleErpFull"],
            [LEGACY, "MarbleErpAdmin"],
            [SELL, "MarbleErpSell"],
            [BUY, "MarbleErpBuy"],
            [STOCK, "MarbleErpStock"],
            [SETUP, "MarbleErpSetup"],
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
        // a saved find of Find Order of the Full user's own, a pin on the home
        make("moqui.screen.form.FormListFind", {
            formListFindId: "SPEC_MA_FIND",
            description: "SPECMA placed",
            formLocation: "component://mr-marble/screen/SimpleScreens/Order/FindOrder.xml.form_list$OrderList"
        })
        make("moqui.screen.form.FormListFindField", {
            formListFindId: "SPEC_MA_FIND",
            fieldName: "partStatusId",
            fieldValue: "OrderPlaced"
        })
        make("moqui.screen.form.FormListFindUser", {formListFindId: "SPEC_MA_FIND", userId: FULL})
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
        for (const fromPartyId of [FULL, LEGACY, STOCK])
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtAgent",
                fromPartyId,
                toPartyId: ORG_A,
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        // an asset of the first organization's product at a third party's facility, with no origin facility
        make("mantle.facility.Facility", {
            facilityId: "SPEC_MA_FAC",
            facilityTypeEnumId: "FcTpWarehouse",
            ownerPartyId: NONE,
            facilityName: "Spec third-party warehouse"
        })
        make("mantle.product.Product", {
            productId: "SPEC_MA_PROD",
            productTypeEnumId: "PtAsset",
            ownerPartyId: ORG_A,
            productName: "Spec product"
        })
        make("mantle.product.asset.Asset", {
            assetId: "SPEC_MA_ASSET",
            assetTypeEnumId: "AstTpInventory",
            statusId: "AstAvailable",
            productId: "SPEC_MA_PROD",
            facilityId: "SPEC_MA_FAC",
            ownerPartyId: ORG_A,
            quantityOnHandTotal: 1,
            availableToPromiseTotal: 1
        })
    },
    cleanup() {
        signIn("john.doe")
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
    // the custom fields every app shares; an app's own are its settings administrator's
    "CUSTOM_FIELD_ADMIN",
    "EDI_ADMIN",
    // making pictures and videos with the server's GPU or a paid model, which a site grants to whom it wants
    "ImageGenerate",
    "VideoGenerate",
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
    // the private notes of work items, which Marble's screens neither show nor write: a group that is to have them is given them
    "RECORD_NOTE_PRIVATE_*",
    // the policy editors and planning BOSS has and Marble does not
    "PRODUCTION_POLICY_EDIT",
    "PURCHASE_POLICY_EDIT",
    "RETURN_POLICY_EDIT",
    "QUALITY_TEMPLATE_EDIT",
    "QUALITY_VERIFY",
    "SUPPLY_PLAN_*",
    // reading the components' process stories: an app grants it to those it shows stories to (BOSS Insights' flow editors), and Marble
    // shows none
    "HEMP_STORY_VIEW",
    // what is typed in the Maps app going to an address service outside this server, which a site grants to whom it wants
    "MAPS_OUTSIDE_SEARCH",
    // entering the village, which mr-three gives to groups of its own
    "THREE_*"
]
// and the sealed permissions (the effective list: the framework's, Mantle's and the apps' authz sealed-permission), which
// only a holder grants and ADMIN alone holds by seed, as GIT_REPOSITORY_ADMIN, WIKI_ANY_HTML and PUBLIC_SITE_OPERATE
const SEALED = new Set(Array.from(UserSecurityChecks.sealedPermissions() || []))
const leftOut = id =>
    SEALED.has(id) ||
    LEFT_OUT.some(rule =>
        rule.startsWith("*") ? id.endsWith(rule.slice(1)) : rule.endsWith("*") ? id.startsWith(rule.slice(0, -1)) : id === rule
    )

feature(
    "a MarbleErpFull user, not in ADMIN, holds ADMIN's Marble permissions and opens the app, as a MarbleErpAdmin user does; one in no Marble group is refused",
    {
        when() {
            const fullPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "MarbleErpFull"})
            const adminPermissions = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "ADMIN"})
            const as = userId =>
                asUser(userId, () => ({
                    admin: ec.user.isInGroup("ADMIN"),
                    notHeld: fullPermissions.filter(id => !ec.user.hasPermission(id)),
                    dashboard: render("dashboard")
                }))
            return Object.assign(as(FULL), {
                // the deprecated MarbleErpAdmin's member passes the same
                legacy: as(LEGACY),
                // what ADMIN is granted, but for what is left out on purpose, Full holds
                missing: adminPermissions.filter(id => !fullPermissions.includes(id) && !leftOut(id)),
                outsider: asUser(NONE, () => render("dashboard"))
            })
        },
        then({admin, notHeld, missing, dashboard, legacy, outsider}) {
            admin == false
            notHeld.length == 0
            missing.join(",") == ""
            dashboard.status == 200
            dashboard.errors == ""
            // the home's pins and recent records are the framework's widgets, read as this user
            dashboard.output.includes('id="SavedFinds"') && dashboard.output.includes('id="RecentRecords"')
            dashboard.output.search(/Order\/FindOrder\?[^"]*formListFindId=SPEC_MA_FIND/) >= 0
            dashboard.output.includes("SPECMA placed")
            // the whole app's headings and separators (a group member's home in the terminal leaves out those of areas it may not open)
            dashboard.output.includes(">Sales<") && dashboard.output.includes("Content: ")
            // the flow map links Reports (D8) and Accounting's Financial Reports; not the hidden report screens, nor Marketing,
            // which is no Marble route (decided Dec 11)
            dashboard.output.includes('href="/Reports/Dashboards">Reports<') && dashboard.output.includes(">Financial Reports<")
            !dashboard.output.includes("QuickViewReport") && !dashboard.output.includes("SimpleReport")
            !dashboard.output.includes("/Marketing")
            legacy.admin == false
            legacy.notHeld.length == 0
            legacy.dashboard.status == 200
            legacy.dashboard.errors == ""
            outsider.errors.includes(
                "User SPEC_MA_NONE is not authorized for AT_XML_SCREEN [component://mr-marble/screen/marble/dashboard.xml]"
            )
        }
    }
)

feature("a Full user sees the shared invoice and payment and only the books and bank leg of their organization", {
    when() {
        const invoiceId = "SPEC_MA_SHARED_INVOICE"
        const paymentId = "SPEC_MA_SHARED_PAYMENT"
        make("mantle.account.invoice.Invoice", {
            invoiceId, fromPartyId: ORG_A, toPartyId: ORG_B, invoiceTypeEnumId: "InvoiceSales",
            statusId: "InvoiceInProcess", invoiceDate: ec.user.nowTimestamp, currencyUomId: "USD"
        })
        make("mantle.account.payment.Payment", {
            paymentId, fromPartyId: ORG_B, toPartyId: ORG_A, paymentTypeEnumId: "PtInvoicePayment",
            statusId: "PmntProposed", paymentInstrumentEnumId: "PiCash", amount: 10, amountUomId: "USD", effectiveDate: ec.user.nowTimestamp
        })
        // the organization's own sale of a product the other organization owns, and the other's sale of it
        const sales = [ORG_A, ORG_B].map(org => org + "_SALE"), productId = "SPEC_MA_SALE_PRODUCT"
        make("mantle.product.Product", {productId, productTypeEnumId: "PtAsset", productName: "Shared", ownerPartyId: ORG_B})
        for (const [i, fromPartyId] of [ORG_A, ORG_B].entries()) {
            make("mantle.account.invoice.Invoice", {
                invoiceId: sales[i], fromPartyId, toPartyId: "JoeDist", invoiceTypeEnumId: "InvoiceSales",
                statusId: "InvoiceInProcess", invoiceDate: ec.user.nowTimestamp, currencyUomId: "USD"
            })
            make("mantle.account.invoice.InvoiceItem", {
                invoiceId: sales[i], invoiceItemSeqId: "01", itemTypeEnumId: "ItemProduct", productId, quantity: 1, amount: 5
            })
        }
        const sold = view => Array.from(
            ec.entity.find("mantle.account.invoice." + view).condition("invoiceId", "in", sales).selectField("invoiceId,productId,quantity").list()
        ).map(row => row.invoiceId).sort()
        const books = (name, field, id) => Array.from(
            ec.entity.find("mantle.account." + name).condition(field, id).selectField("organizationPartyId").list()
        ).map(row => row.organizationPartyId).sort()
        const read = () => ({
            invoice: ec.entity.find("mantle.account.invoice.Invoice").condition("invoiceId", invoiceId).count(),
            payment: ec.entity.find("mantle.account.payment.Payment").condition("paymentId", paymentId).count(),
            invoices: books("invoice.InvoiceOrganization", "invoiceId", invoiceId),
            invoiceList: books("invoice.InvoiceOrgFindView", "invoiceId", invoiceId),
            payments: books("payment.PaymentOrganization", "paymentId", paymentId),
            paymentList: books("payment.PaymentOrgFindView", "paymentId", paymentId),
            legs: books("payment.PaymentLeg", "paymentId", paymentId),
            sales: [sold("InvoiceItemSalesSummary"), sold("InvoiceOrgItemSalesSummary")]
        })
        return {all: system(read), own: asUser(FULL, () => {
            system(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
            return ec.artifactExecution.runAsUser(root, read)
        })}
    },
    then({all, own}) {
        own.invoice == 1 && own.payment == 1
        all.invoices == [ORG_A, ORG_B] && all.payments == [ORG_A, ORG_B] && all.legs == [ORG_A, ORG_B]
        own.invoices == [ORG_A] && own.invoiceList == [ORG_A]
        own.payments == [ORG_A] && own.paymentList == [ORG_A] && own.legs == [ORG_A]
        own.sales == [[ORG_A + "_SALE"], [ORG_A + "_SALE"]]
    }
})

// Find Order's and Find Asset's own views, under the app root as Full and under Asset as Stock: a filter term of an entity a view
// joins without its field is dropped (OrderPartFindView's Product), and a third party's facility is not filtered
feature(
    "with no active organization a Full or MarbleErpAdmin user finds their organization's orders, not another's; Stock finds an asset at a third party's facility",
    {
        when() {
            const orders = [ORG_A + "_SO", ORG_B + "_SO"]
            return {
                full: asUser(FULL, () => ({
                    active: ec.user.getPreference("ACTIVE_ORGANIZATION") || null,
                    orders: findUnder(root, "mantle.order.OrderPartFindView", "orderId", orders)
                })),
                legacy: asUser(LEGACY, () => findUnder(root, "mantle.order.OrderPartFindView", "orderId", orders)),
                assets: asUser(STOCK, () =>
                    findUnder(area("Asset"), "mantle.product.asset.AssetFindView", "assetId", ["SPEC_MA_ASSET"])
                ),
                // the same finds as an administrator, with no filter: the rows are there to be found
                admin: system(() => ({
                    orders: Array.from(
                        ec.entity
                            .find("mantle.order.OrderPartFindView")
                            .condition("orderId", "in", orders)
                            .selectField("orderId")
                            .list()
                    ).length,
                    assets: Array.from(
                        ec.entity
                            .find("mantle.product.asset.AssetFindView")
                            .condition("assetId", "SPEC_MA_ASSET")
                            .selectField("assetId")
                            .list()
                    ).length
                }))
            }
        },
        then({full, legacy, assets, admin}) {
            full.active == null
            JSON.stringify(full.orders) == JSON.stringify([ORG_A + "_SO"])
            JSON.stringify(legacy) == JSON.stringify([ORG_A + "_SO"])
            JSON.stringify(assets) == JSON.stringify(["SPEC_MA_ASSET"])
            admin.orders == 2
            admin.assets == 1
        }
    }
)

feature("the payment gateways' services are Full's: a Setup user opens Party, not a gateway, and its update is refused", {
    when() {
        make("mantle.account.method.PaymentGatewayConfig", {
            paymentGatewayConfigId: "SPEC_MA_GW",
            paymentGatewayTypeEnumId: "PgtTest",
            description: "Spec gateway",
            authorizeServiceName: "mantle.account.PaymentTestServices.alwaysApprove#PaymentAuthorization"
        })
        const update = (userId, authorizeServiceName) =>
            asUser(userId, () => {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(root)
                    .render(
                        "Gateway/Payment/EditPaymentGateway/updatePaymentGatewayConfig",
                        {paymentGatewayConfigId: "SPEC_MA_GW", authorizeServiceName},
                        "post"
                    )
                const errors =
                    Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
                ec.message.clearErrors()
                return errors
            })
        const service = () =>
            system(
                () =>
                    ec.entity
                        .find("mantle.account.method.PaymentGatewayConfig")
                        .condition("paymentGatewayConfigId", "SPEC_MA_GW")
                        .useCache(false)
                        .one().authorizeServiceName
            )
        const setupUpdate = update(SETUP, "spec.Any#Service")
        const afterSetup = service()
        return {
            party: asUser(SETUP, () => permitted("Party") && linkShown("Party")),
            // Find Party's New Employee
            staff: asUser(SETUP, () => ec.user.hasPermission("PEOPLE_HR_EDIT")),
            gateway: asUser(SETUP, () => permitted("Gateway")),
            setupUpdate,
            afterSetup
        }
    },
    then({party, staff, gateway, setupUpdate, afterSetup}) {
        party
        staff
        !gateway
        setupUpdate.includes("not authorized")
        afterSetup == "mantle.account.PaymentTestServices.alwaysApprove#PaymentAuthorization"
    }
})

// its page would else be about it, by the id in the address, with nothing of it shown
feature("a payment gateway that only another organization uses is not found", {
    when() {
        make("mantle.account.method.PaymentGatewayConfig", {
            paymentGatewayConfigId: "SPEC_MA_GWB",
            paymentGatewayTypeEnumId: "PgtTest",
            description: "Spec gateway of the other"
        })
        make("mantle.account.method.PaymentGatewayOrganization", {
            paymentGatewayConfigId: "SPEC_MA_GWB",
            organizationPartyId: ORG_B,
            enabledForBinding: "Y"
        })
        return {
            other: asUser(FULL, () => render("Gateway/Payment/EditPaymentGateway", {paymentGatewayConfigId: "SPEC_MA_GWB"}))
        }
    },
    then({other}) {
        other.errors.includes("Payment gateway SPEC_MA_GWB not found")
        !other.output.includes("Spec gateway of the other")
    }
})

// Buy opens the Return screens for the supplier returns it makes from a purchase order (round 2's validation); what it may
// do to a return is Mantle's, by its side (SUPPLIER_RETURN_AUTHORIZE for a supplier return)
feature("a MarbleErpBuy user opens orders, suppliers and returns, and is refused Sell's customers", {
    when() {
        return asUser(BUY, () => ({
            order: permitted("Order"),
            supplier: permitted("Supplier"),
            returns: permitted("Return"),
            customer: permitted("Customer"),
            salesReports: salesReports()
        }))
    },
    then({order, supplier, returns, customer, salesReports}) {
        order && supplier && returns
        !customer && !salesReports
    }
})

feature("a MarbleErpSell user opens Sell's areas and is refused a Money screen", {
    when() {
        return asUser(SELL, () => ({
            order: permitted("Order"),
            customer: permitted("Customer"),
            accounting: permitted("Accounting"),
            invoices: render("Accounting/Invoice/FindInvoice"),
            postedEdit: ec.user.hasPermission("ACCOUNTING_POSTED_EDIT"),
            // Find Order's Sales Summary Charts, refused to Sell by Mantle: no link (AreaAccess.js), where Full has it
            salesReports: salesReports(),
            // Find Order's Sales Analysis Report: the sales, with the cost and margin columns for a reader of product costs alone
            analysis: render("Order/SalesAnalysis"),
            costs: productCosts(),
            // the last ones: each signs john.doe in again after it
            fullSalesReports: asUser(FULL, salesReports),
            fullCosts: asUser(FULL, productCosts)
        }))
    },
    then({order, customer, accounting, invoices, postedEdit, salesReports, fullSalesReports, analysis, costs, fullCosts}) {
        !salesReports && fullSalesReports
        analysis.status == 200 && !analysis.errors
        // the columns' own headers: the row above them, one cell over all columns, holds the list's options
        const columns = Array.from(analysis.output.matchAll(/<th\b(?![^>]*colspan)[\s\S]*?<\/th>/g), match => match[0]).join(" ")
        columns.includes("Total Sales") && !columns.includes("Total Cost") && !columns.includes("Margin")
        !costs && fullCosts
        order
        customer
        !accounting
        invoices.status != 200 || invoices.errors.includes("not authorized")
        !postedEdit
    }
})

// Reports (D8, data/ZmeMarbleErpSetupReportsData.xml): the framework's report screens under Marble, Sell's and Stock's (and Full's),
// with scheduling for oneself by the member's own grant; what a member reads is each dataset's own grant, which an inherited screen grant does not give: Sell the sales datasets, Stock
// the inventory, neither the other's, the costs, a telemetry dataset or BOSS's. The one render of Reports' dashboard list: its
// links stay under Marble (reportLinks), never Tools' own Dashboards app.
feature("Reports: Sell and Stock open them and read their own datasets by their own grants; Buy has none", {
    when() {
        const dataset = id => ec.artifactExecution.isPermittedOwn("org.moqui.report.dataset." + id, "AT_SERVICE", "view")
        const datasets = () =>
            [
                "mantle-sales-orders",
                "mantle-sales-lines",
                "mantle-inventory",
                "mantle-sales-items",
                "otel_logs",
                "boss-commerce-checkouts"
            ]
                .filter(dataset)
                .join(",")
        // the delivery screens offer scheduling by the member's own grant of the operations
        const schedules = () =>
            ["store#Schedule", "list#Schedules"].every(name =>
                ec.artifactExecution.isPermittedOwn("org.moqui.report.ReportServices." + name, "AT_SERVICE", "view")
            )
        const sharing = ownerId =>
            ec.resource
                .script("component://tools/template/ReportShare.js")
                .state({id: "spec-marble-dashboard", type: "dashboard", ownerId, version: 1}, ["dashboard"])
        return {
            // under the webroot, so the mount's links (//marble/...) resolve as in the app
            sell: asUser(SELL, () => {
                const list = ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .renderMode("html")
                    .render("apps/marble/Reports/Dashboards", {}, null)
                return {
                    reports: permitted("Reports"),
                    datasets: datasets(),
                    shareGroups: sharing(ec.user.userId)
                        .groups.map(group => group.value)
                        .join(","),
                    canShareAnother: sharing(FULL).shareable,
                    list: {
                        status: list.status,
                        errors: Array.from(list.errorMessages || []).join(" | "),
                        output: String(list.output || "")
                    }
                }
            }),
            stock: asUser(STOCK, () => ({
                reports: permitted("Reports"),
                datasets: datasets(),
                schedules: schedules(),
                shareGroups: sharing(ec.user.userId)
                    .groups.map(group => group.value)
                    .join(","),
                party: linkShown("Party")
            })),
            buy: asUser(BUY, () => ({
                reports: permitted("Reports"),
                datasets: datasets(),
                schedules: schedules(),
                mayShare: sharing(ec.user.userId).shareable
            })),
            full: asUser(FULL, () => ({reports: permitted("Reports"), datasets: datasets()}))
        }
    },
    then({sell, stock, buy, full}) {
        sell.reports && stock.reports && full.reports
        !buy.reports
        sell.datasets == "mantle-sales-orders,mantle-sales-lines"
        stock.datasets == "mantle-inventory"
        buy.datasets == ""
        stock.schedules && !buy.schedules
        sell.shareGroups.split(",").includes("MarbleErpSell") && !sell.shareGroups.split(",").includes("MarbleErpStock")
        stock.shareGroups.split(",").includes("MarbleErpStock") && !stock.shareGroups.split(",").includes("MarbleErpSell")
        !sell.canShareAnother && !buy.mayShare
        // the HR dashboard's Employees link is not Stock's (AreaAccess.js; Setup's in the gateway feature)
        !stock.party
        full.datasets == "mantle-sales-orders,mantle-sales-lines,mantle-inventory,mantle-sales-items"
        sell.list.status == 200
        sell.list.errors == ""
        // Mantle's shipped Sales dashboard is listed; New and Explore go to Marble's own screens
        sell.list.output.includes("Sales")
        sell.list.output.includes('href="/apps/marble/Reports/DashboardEditor?definitionType=dashboard"')
        sell.list.output.includes('href="/apps/marble/Reports/Explore"')
        !sell.list.output.includes("/apps/dashboards/")
    }
})

feature(
    "each Marble group's bundle carries exactly its grants and artifacts; the posted-ledger tools are Full's, never Money's; compact by default",
    {
        when() {
            const problems = []
            const full = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: "MarbleErpFull"})
            const preferencesOf = userGroupId =>
                system(() =>
                    Array.from(ec.entity.find("moqui.security.UserGroupPreference").condition("userGroupId", userGroupId).list())
                        .map(row => row.preferenceKey + "=" + row.preferenceValue)
                        .sort()
                        .join(",")
                )
            for (const userGroupId of GROUPS) {
                const granted = ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId})
                const carried = ids("moqui.security.CapabilityBundlePermission", "userPermissionId", {userGroupId})
                if (JSON.stringify(granted) !== JSON.stringify(carried))
                    problems.push(`${userGroupId}: granted ${granted}, carried ${carried}`)
                // making people staff is Setup's alone
                const beyond = granted.filter(id => !full.includes(id) && !(userGroupId === "MarbleErpSetup" && id === "PEOPLE_HR_EDIT"))
                if (beyond.length) problems.push(`${userGroupId} holds what Full does not: ${beyond}`)
                const preferences = preferencesOf(userGroupId)
                if (preferences !== "QUASAR_LEFT_OPEN=false,SHELL_DENSITY=compact,TUI_DRAWER_OPEN=false")
                    problems.push(`${userGroupId} preferences: ${preferences}`)
            }
            // each bundle's artifact bindings are its group's ArtifactAuthz rows, type and filters alike
            const authzOf = userGroupId =>
                system(() =>
                    Array.from(ec.entity.find("moqui.security.ArtifactAuthz").condition("userGroupId", userGroupId).list()).map(
                        row => {
                            const filters = ids("moqui.security.ArtifactAuthzFilter", "entityFilterSetId", {
                                artifactAuthzId: row.artifactAuthzId
                            })
                            return [row.artifactGroupId, row.authzTypeEnumId, filters.join(",")].join("|")
                        }
                    )
                ).sort()
            for (const userGroupId of GROUPS) {
                const authz = authzOf(userGroupId)
                const bound = system(() =>
                    Array.from(
                        ec.entity.find("moqui.security.CapabilityBundleArtifact").condition("userGroupId", userGroupId).list()
                    ).map(row =>
                        [
                            row.artifactGroupId,
                            row.authzTypeEnumId,
                            Array.from(
                                ec.entity
                                    .find("moqui.security.CapabilityBundleArtifactFilter")
                                    .condition({userGroupId: row.userGroupId, artifactGroupId: row.artifactGroupId})
                                    .list()
                            )
                                .map(filter => filter.entityFilterSetId)
                                .sort()
                                .join(",")
                        ].join("|")
                    )
                ).sort()
                if (JSON.stringify(authz) !== JSON.stringify(bound))
                    problems.push(`${userGroupId}: authz ${authz}, bound ${bound}`)
            }
            // the deprecated MarbleErpAdmin: Full's permissions, authz and preferences exactly, its bundle disabled
            const legacy = "MarbleErpAdmin"
            for (const [what, of] of [
                ["permissions", id => ids("moqui.security.UserGroupPermission", "userPermissionId", {userGroupId: id})],
                ["authz", authzOf],
                ["preferences", preferencesOf]
            ])
                if (JSON.stringify(of(legacy)) !== JSON.stringify(of("MarbleErpFull")))
                    problems.push(`${legacy} ${what}: ${of(legacy)}, Full's ${of("MarbleErpFull")}`)
            const legacyBundle = system(() =>
                ec.entity.find("moqui.security.CapabilityBundle").condition("userGroupId", legacy).one()
            )
            if (legacyBundle?.disabled !== "Y") problems.push(`${legacy}'s bundle is not disabled`)
            // Marble holds a user to their organizations as Mantle does: its set is Mantle's, with no filter of its own.
            const marbleSet = system(() =>
                ec.entity.find("moqui.security.EntityFilterSet").condition("entityFilterSetId", "MARBLE_USER_ORG").one()
            )
            if (marbleSet.includeFilterSetId !== "MANTLE_USER_ORG")
                problems.push(`MARBLE_USER_ORG includes ${marbleSet.includeFilterSetId}, not MANTLE_USER_ORG`)
            const ownFilters = ids("moqui.security.EntityFilter", "entityName", {entityFilterSetId: "MARBLE_USER_ORG"})
            if (ownFilters.length) problems.push(`MARBLE_USER_ORG has filters of its own: ${ownFilters}`)
            const postedEdit = ids("moqui.security.UserGroupPermission", "userGroupId", {
                userPermissionId: "ACCOUNTING_POSTED_EDIT"
            }).filter(id => id.startsWith("MarbleErp"))
            // Money opens the Return screens, to settle returns (decided Dec 11)
            const moneyReturn = authzOf("MarbleErpMoney").some(row => row.startsWith("SimpleScreensReturn|AUTHZT_ALLOW|"))
            return {problems, postedEdit, moneyReturn}
        },
        then({problems, postedEdit, moneyReturn}) {
            problems.join("\n") == ""
            JSON.stringify(postedEdit) == JSON.stringify(["MarbleErpAdmin", "MarbleErpFull"])
            moneyReturn
        }
    }
)

feature("an area administrator can pick another internal organization without widening Marble", {
    when() {
        const group = "SPEC_MA_PICKER"
        make("moqui.security.UserGroup", {userGroupId: group})
        system(() => ec.resource.script("component://mr-mantle/test/AreaGrants.js").grantArea(group, "ACCOUNTING"))
        const choose = partyId => system(() => ec.service.sync().name("marble.ShellServices.set#ActiveOrganization")
            .parameters({partyId}).call())
        const options = () => ec.resource.script("component://mr-marble/service/marble/OrganizationChoices.js").choices().userOrgIds
        const own = asUser(FULL, options)
        make("moqui.security.UserGroupMember", {userId: FULL, userGroupId: group, fromDate: 0})
        try {
            return asUser(FULL, () => {
                const all = options()
                const selection = choose(ORG_B).activeOrgId
                const orders = findUnder(root, "mantle.order.OrderPartFindView", "orderId", [ORG_A + "_SO", ORG_B + "_SO"])
                const cleared = choose(null).activeOrgId || null
                return {own, all, selection, orders, cleared}
            })
        } finally {
            system(() => ec.entity.find("moqui.security.UserGroupMember").condition({userId: FULL, userGroupId: group}).deleteAll())
        }
    },
    then({own, all, selection, orders, cleared}) {
        own.includes(ORG_A) && !own.includes(ORG_B)
        all.includes(ORG_A) && all.includes(ORG_B) && !all.includes(FULL)
        selection == ORG_B
        orders == [ORG_A + "_SO"]
        cleared == null
    }
})
