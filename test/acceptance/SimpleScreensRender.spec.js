// The Marble ERP html sweep, the acceptance suite's one sweep of the app in that mode (docs/Build-Test.md, Rendering
// screens in tests): its screens under Marble's own root, marble.xml (/apps/marble), as a user reaches them. A port of
// PopCommerce's PopcAdminScreenTests.groovy (PopcAdmin mounts SimpleScreens) with Marble's shell and dashboard: every
// screen with no required parameter but the exclusions below, then demo and flow-data renders, the xsl-fo print renders
// and the transitions and stored data the screens read. The SimpleScreens screens that marble.xml does not mount
// (Search, QuickLookup) are not Marble's and are not rendered. The other sweeps of the suite are other apps or modes:
// MyAccountScreens (My Account) and client/FindScreens (the browser client).
const ROOT = "component://mr-marble/screen/marble.xml"
let screens, periodId, budgetId, oldOrg

// The screens of no required parameter the sweep leaves out, by screen name, each with its reason. ScreenReport's SKIP
// is a copy of these keys: change both.
const EXCLUDED = {
    wiki: "needs a wiki space and page; the wiki feature below makes them and renders it",
    ViewWikiPage: "needs a wiki space and page; rendered by the wiki feature below",
    EditWikiPage: "needs a wiki space and page; rendered by the wiki feature below",
    WikiCommentNested: "needs a wiki page's comment",
    WikiCommentReply: "needs a wiki page's comment",
    SalesSummary: "its default period has no flow orders; rendered below over a date range that has them",
    // mr-boss mounts its record panels on marble.xml (its screen-extend) when it is present: screens of BOSS, not Marble
    Chatter: "mr-boss's record panel (vue, qvue and tui only, no html); BOSS's MarbleRecordPanels tests it",
    RecordFiles: "mr-boss's record panel (vue, qvue and tui only, no html); BOSS's MarbleRecordPanels tests it"
}
// The screens round 3 of MR Upgrade added or mounted that need a parameter no fixture of this sweep has a record for, each with
// where it is tested instead. Round 3's other screens are discovered, or rendered with a fixture's record in "render
// Marble screen" below. ScreenReport leaves this block out of its Targeted match by its shape, from
// "const NOT_RENDERED = {" to the first line that is "}": keep it so.
const NOT_RENDERED = {
    "Manufacturing/Run/EditRun/BackflushPreview":
        "needs a released run under a backflush policy; ProductionTierC posts its transition",
    "HumanRes/EditExpenseClaim":
        "needs an expense claim, which needs an employee's employment; mr-mantle's ExpenseClaims and ExpenseInvoiceSubmit test its services",
    "Reports/ScheduledReportDetail":
        "Tools' screen, needs a scheduled report; the framework's tools_screens test and BOSS's InsightsDelivery render it",
    "Reports/ReportDelivery":
        "Tools' screen, needs a delivery of a scheduled report; BOSS's InsightsDelivery posts its transitions"
}

spec({
    // the whole MantleUslSuite ran before PopcAdminScreenTests: orders 55400 and 55401, invoices 55100 and 55400,
    // payment 55400, financial account 55700 and transaction 55700 come from these flows
    dependsOn: [
        "AccountingActivities",
        "AssetReservationMultipleThreads",
        "OrderProcureToPayBasicFlow",
        "OrderToCashBasicFlow",
        "OrderToCashTime",
        "ReturnToResponseBasicFlow",
        "WorkPlanToCashBasicFlow",
        "RestApiTests"
    ],
    tempSequences: {start: 63100, banks: {"mantle.order.OrderHeader": 10, "mantle.work.effort.WorkEffort": 10}},
    setupSpec() {
        login("john.doe")
        oldOrg = ec.user.getPreference("ACTIVE_ORGANIZATION")
        screens = ec.screen.makeTest().rootScreen(ROOT)
        // the fiscal month of AccountingActivities' first transaction (55100): its id is sequenced, from whichever caller
        // first needed Retail's periods (a component's demo data may post for ORG_ZIZI_RETAIL when it loads)
        ec.artifactExecution.disableAuthz()
        const trans = ec.entity.find("mantle.ledger.transaction.AcctgTrans").condition("acctgTransId", "55100").one()
        periodId = call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: "ORG_ZIZI_RETAIL",
            filterDate: trans.transactionDate,
            accountingDate: trans.accountingDate,
            timePeriodTypeId: "FiscalMonth"
        }).timePeriodList[0].timePeriodId
        // a budget of Retail's fiscal year for the budget's Variance tab (the demo data has none)
        const yearId = call("mantle.ledger.LedgerServices.get#OrganizationFiscalTimePeriods", {
            organizationPartyId: "ORG_ZIZI_RETAIL",
            filterDate: trans.transactionDate,
            timePeriodTypeId: "FiscalYear"
        }).timePeriodList[0].timePeriodId
        budgetId = call("mantle.other.BudgetServices.create#Budget", {
            timePeriodId: yearId,
            description: "Sweep variance"
        }).budgetId
        call("mantle.other.BudgetServices.store#BudgetItem", {budgetId, glAccountId: "412000000", amount: 500})
        ec.artifactExecution.enableAuthz()
    },
    cleanupSpec() {
        ec.user.setPreference("ACTIVE_ORGANIZATION", oldOrg)
        log.info(
            `Rendered ${screens.renderCount} screens (${screens.errorCount} errors) in ${(Date.now() - screens.startTime) / 1000}s, output ${Math.round(screens.renderTotalChars / 1000)}k chars`
        )
    },
    setup() {
        ec.artifactExecution.disableAuthz()
        // every feature (and row) starts with no active organization, so one run alone renders as in the whole spec
        ec.user.setPreference("ACTIVE_ORGANIZATION", null)
    },
    cleanup() {
        ec.artifactExecution.enableAuthz()
    }
})

feature("dashboard and the organization screen render (#orgId)", {
    where: [{orgId: null}, {orgId: "ORG_ZIZI_RETAIL"}],
    expect({orgId}) {
        ec.user.setPreference("ACTIVE_ORGANIZATION", orgId)
        const result = screens.render("dashboard", {}, null)
        result.status == 200
        result.errorMessages.length == 0
        result.output.includes("Sales")
        result.output.includes("Requests")
        result.output.includes("Customers")
        // the HTML chooser of the navbar is retired (the shell's chip and the Organization screen took its place)
        !result.output.includes('id="active-org-menu"')
        const chooser = screens.render("Organization", {}, null)
        chooser.status == 200
        chooser.errorMessages.length == 0
        chooser.output.includes("Biziwork Retail")
        chooser.output.includes("Choose")
        chooser.output.includes("All organizations")
    }
})

feature("render Marble screens with no required parameters", {
    expect() {
        const failed = []
        for (const screenPath of screens.getNoRequiredParameterPaths(Object.keys(EXCLUDED))) {
            const str = screens.render(screenPath, {lastStandalone: "-2"}, null)
            log.info(`Rendered ${screenPath} in ${str.renderTime}ms, ${str.output?.length} characters`)
            // boundary comments (MoquiDevConf) make an empty render non-empty; strip them so an empty page fails on every conf
            const content = (str.output || "").replace(/<!-- (?:BEGIN|END) [\s\S]*?-->/g, "").trim()
            if (str.errorMessages.length || str.status != 200 || !content.length)
                failed.push(
                    `${screenPath}: HTTP ${str.status}${content.length ? "" : ", empty"}, ${str.errorMessages.join("; ")}`
                )
        }
        if (failed.length) log.warn(`Screens with errors (${failed.length}):\n${failed.join("\n")}`)

        failed.length == 0
    }
})

// so a screen moved or renamed leaves the list above, not a stale reason
feature("the screens left unrendered are still under Marble's root", {
    expect() {
        const missing = Object.keys(NOT_RENDERED).filter(path => !ec.screen.pathLocation(ROOT, path))
        missing.length == 0
    }
})

feature("party autocomplete resolves the requested demo party, not unrelated rows", {
    where: [
        {screenPath: "Customer/FindCustomer/searchPartyList", partyId: "CustJqp", name: "Joe"},
        {screenPath: "Supplier/FindSupplier/searchPartyList", partyId: "ZiddlemanInc", name: "Ziddleman"}
    ],
    expect({screenPath, partyId, name}) {
        const str = screens.render(screenPath, {term: partyId}, null)
        !str.errorMessages.length
        str.status == 200
        const rows = str.jsonObject
        Array.isArray(rows)
        rows.length == 1
        rows[0].value == partyId
        rows[0].label.includes(name)
    }
})

feature("render Marble screen (#screenPath, #containsTextList)", {
    where: [
        // Search screens: use real demo parties, not an injected documentList.
        {screenPath: "Customer/FindCustomer?pseudoId=CustJqp", containsTextList: ["Joe", "Public", "Sales Orders"]},
        {screenPath: "Supplier/FindSupplier?pseudoId=ZiddlemanInc", containsTextList: ["Ziddleman", "Purchase Orders"]},
        // Top products defaults to the previous complete period. January 2 stays in next year even west of UTC.
        {
            screenPath: `Accounting/Reports/SalesSummary?interval=y&intervalCount=2&vendorPartyIds=ORG_ZIZI_RETAIL&thruDate=${new Date().getUTCFullYear() + 1}-01-02`,
            containsTextList: ["Sales Summary", "Biziwork Retail", "Top Products Ordered", "Picker Bot 2000"]
        },
        // Supplier
        {
            screenPath: "Supplier/EditSupplier?partyId=ZiddlemanInc",
            containsTextList: ["Ziddleman &amp; Sons Suppliers", "Supplier", "1-702-987-6543", "1350 E. Flamingo Rd. #9876"]
        },
        // Customer
        {
            screenPath: "Customer/EditCustomer?partyId=CustJqp",
            containsTextList: ["Joe", "joe@public.com", "Visa ************1111", "1-702-234-5678", "1350 E. Flamingo Rd. #2345"]
        },
        {screenPath: "Customer/PartyAgreements?partyId=CustJqp", containsTextList: ["New Agreement", "Joe Public"]},
        // Party
        {screenPath: "Party/EditParty?partyId=EX_JOHN_DOE", containsTextList: ["john.doe@moqui.org", "John"]},
        {
            screenPath: "Party/EditParty/FindDuplicates/Compare?partyId=CustJqp&otherPartyId=EX_JOHN_DOE",
            containsTextList: ["Joe Public", "John Doe", "joe@public.com"]
        },
        {screenPath: "Party/PartyEmails?partyId=CustJqp", containsTextList: ["joe@public.com", "Order Placed"]},
        {
            screenPath: "Party/FinancialInfo?partyId=CustJqp",
            containsTextList: ["ZIRET", "Invoice Payment", "Placed", "Payment Received"]
        },
        {
            screenPath: "Party/PaymentMethod/EditPaymentMethod?partyId=CustJqp&paymentMethodId=CustJqpCc",
            containsTextList: ["1111", "Visa", ...Array.from({length: 10}, (_, i) => `value="${new Date().getFullYear() + i}"`)]
        },
        // Catalog
        {screenPath: "Catalog/Category/EditCategory?productCategoryId=DEMO_ONE", containsTextList: ["Demo Category One"]},
        {
            screenPath: "Catalog/Category/EditProducts?productCategoryId=DEMO_ONE",
            containsTextList: ["Demo Product One-One", "Asset (Good)"]
        },
        {
            screenPath: "Catalog/Product/EditProduct?productId=DEMO_1_1",
            containsTextList: ["Demo Product One-One", "Shipping Weight"]
        },
        {screenPath: "Catalog/Product/EditCategories?productId=DEMO_1_1", containsTextList: ["Demo Category One", "Catalog"]},
        {screenPath: "Catalog/Product/EditAssocs?productId=DEMO_1_1", containsTextList: []},
        {screenPath: "Catalog/Product/EditPrices?productId=DEMO_1_1", containsTextList: ["ZiddlemanInc", "16.99"]},
        {
            screenPath: "Catalog/Product/VariantBuilder?productId=DEMO_VAR",
            containsTextList: ["Demo with Variants", "DEMO_VAR_BL_LG"]
        },
        // Store
        {
            screenPath: "ProductStore/StoreCheckout?productStoreId=POPC_DEFAULT",
            containsTextList: ["Readiness", "Biziwork Retail Store"]
        },
        {
            screenPath:
                "ProductStore/Promotion/PromoCode/GenerateCodes?productStoreId=POPC_DEFAULT&storePromotionId=PopcNewCustomer",
            containsTextList: ["20% Discount for New Customers", "Uses per code"]
        },
        // Order
        {
            screenPath: "Order/OrderDetail?orderId=55400",
            containsTextList: ["$23,795.00", "Shipment 55400", "Demo Product One-One"]
        }, // Purchase Order
        {
            screenPath: "Order/PrintOrder?orderId=55400&renderMode=xsl-fo",
            containsTextList: ["Biziwork Retail", "Demo Product", "$23,795.00"]
        },
        {screenPath: "Order/OrderDetail?orderId=55401", containsTextList: ["$9,000.00", "Shipment 55401", "Picker Bot 2000"]}, // Sales Order
        {
            screenPath: "Order/OrderDetail/PromiseItem?orderId=55400&orderItemSeqId=01",
            containsTextList: ["Demo Product One-One", "Promised date"]
        }, // a purchase line's promise
        // Shipment
        {screenPath: "Shipment/ShipmentDetail?shipmentId=55400", containsTextList: ["Invoice 55400", "Demo Product One-One"]}, // Incoming Shipment
        {screenPath: "Shipment/ShipmentDetail?shipmentId=55401", containsTextList: ["Order 55401", "Picker Bot 2000"]}, // Outgoing Shipment
        // Facility
        {
            screenPath: "Facility/EditFacility?facilityId=ZIRET_WH",
            containsTextList: ["Biziwork Retail Warehouse", "51 W. Center St."]
        },
        {screenPath: "Facility/EditFacilityLocations?facilityId=ZIRET_WH", containsTextList: []},
        {screenPath: "Facility/FacilityCalendar?facilityId=ZIRET_WH", containsTextList: []},
        // Asset
        {screenPath: "Asset/Asset/AssetDetail?assetId=55400", containsTextList: ["DEMO_1_1", "ORG_ZIZI_RETAIL", "Available"]},
        {screenPath: "Asset/Asset/AssetCalendar?assetId=55400", containsTextList: []},
        // Accounting/Invoice
        {
            screenPath:
                "Accounting/Invoice/FindInvoice?statusId_op=in&statusId=InvoiceReceived,InvoiceApproved&toPartyId=ORG_ZIZI_RETAIL",
            containsTextList: ["Ziddleman", "Biziwork Retail", "Sales/Purchase"]
        },
        {
            screenPath: "Accounting/Invoice/EditInvoice?invoiceId=55100",
            containsTextList: ["Approved", "unpaid $1,824.25", "Biziwork Retail"]
        },
        {
            screenPath: "Accounting/Invoice/EditInvoice?invoiceId=55400",
            containsTextList: ["ZIRET: Biziwork Retail", "Payment Sent", "applied $23,830.00"]
        }, // the header band's paid and the Payments box's applied
        {
            screenPath: "Accounting/Invoice/EditInvoiceItems?invoiceId=55400",
            containsTextList: ["Demo Product One-One", "Shipping and Handling"]
        },
        {
            screenPath: "Accounting/Invoice/PrintInvoice?invoiceId=55400&renderMode=xsl-fo",
            containsTextList: ["1350 E. Flamingo Rd. #9876, Las Vegas, NV 89119-5263", "Asset - Inventory", "Demo Product"]
        },
        // Accounting/Payment
        {
            screenPath: "Accounting/Payment/EditPayment?paymentId=55400",
            containsTextList: ["Biziwork Retail", "applied $24,000.00", "Delivered"]
        },
        {
            screenPath: "Accounting/Payment/PaymentCheck?paymentIds=55400&renderMode=xsl-fo",
            containsTextList: ["Ziddleman", "Twenty four thousand and 00/100", "Picker Bot 2000"]
        },
        {
            screenPath: "Accounting/Payment/PaymentDetail?paymentIds=55400&renderMode=xsl-fo",
            containsTextList: ["Ziddleman", "$23,830.00", "Picker Bot 2000"]
        },
        // Accounting Other
        {
            screenPath: "Accounting/FinancialAccount/EditFinancialAccount?finAccountId=55700",
            containsTextList: ["Biziwork Retail", "Joe Public", "Active"]
        },
        {
            screenPath: "Accounting/FinancialAccount/FinancialAccountTrans?finAccountId=55700",
            containsTextList: ["Customer Service Credit", "Biziwork Retail "]
        },
        {
            screenPath: "Accounting/Transaction/EditTransaction?acctgTransId=55700",
            containsTextList: ["Joe Public", "430000000", "Customer Service Credits"]
        },
        {
            screenPath: "Accounting/GlAccount/EditGlAccount?glAccountId=110000000",
            containsTextList: ["Cash and Equivalent Asset", "Biziwork Industries"]
        },
        {
            screenPath: "Accounting/OrgSettings/AcctgPreference?partyId=ORG_ZIZI_RETAIL",
            containsTextList: ["Biziwork Industries", "Clone Accounting Settings"]
        },
        {
            screenPath: "Accounting/OrgSettings/PostingDefaults?partyId=ORG_ZIZI_RETAIL",
            containsTextList: ["Missing mappings", "Inventory revaluation offset"]
        },
        {screenPath: "Accounting/Budget/BudgetVariance?budgetId=BUDGET", containsTextList: ["Sweep variance"]},
        // Reports: Mantle's shipped sales dashboard
        {
            screenPath: "Reports/Dashboard?definitionId=mantle-sales",
            containsTextList: ["Sales by month", "Top products", "Picker Bot 2000"]
        },
        // Accounting/Reports
        // NOTE: these are designed to handle account masks of ###-###-### or even down to the 5 digit ###-##
        {
            screenPath: "Accounting/Reports/BalanceSheet?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodIdList=PERIOD&detail=true",
            containsTextList: ["Finished Good Inventory", "212-00", "saveFilename=BalanceSheet.csv"]
        },
        {
            screenPath:
                "Accounting/Reports/IncomeStatement?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodIdList=PERIOD&detail=true",
            containsTextList: ["Product Sales", "614-20"]
        },
        {
            screenPath:
                "Accounting/Reports/CashFlowStatement?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodIdList=PERIOD&detail=true",
            containsTextList: ["Finished Good Inventory", "111-10"]
        },
        {
            screenPath:
                "Accounting/Reports/RetainedEarningsStatement?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodIdList=PERIOD",
            containsTextList: ["Net Earnings", "ZIRET F"]
        },
        {
            screenPath: "Accounting/Reports/FinancialRatios?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodIdList=PERIOD",
            containsTextList: ["Total Assets", "Accounts Receivable"]
        },
        {
            screenPath:
                "Accounting/Reports/PostedAmountSummary?organizationPartyId=ORG_ZIZI_RETAIL&dateRange_poffset=0&dateRange_period=Year",
            containsTextList: ["Accounts Payable", "Depreciation - Equipment"]
        },
        {
            screenPath: "Accounting/Reports/PostedBalanceSummary?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodId=PERIOD",
            containsTextList: ["Customer Service Credits (Discounts and Write-downs)", "Net Income"]
        },
        // a class and its descendants (a Set of enum ids made a find that failed); a lateral sub-select member needs a selected field
        {
            screenPath:
                "Accounting/Reports/AccountBalance?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodTypeId=FiscalMonth&classAndDescendants=GEN_ADMIN_EXPENSE",
            containsTextList: ["Utilities - Heating", "Utilities Expense"]
        },
        {
            screenPath: "Accounting/Reports/InvoiceReconciliation?organizationPartyId=ORG_ZIZI_RETAIL&timePeriodId=PERIOD",
            containsTextList: [
                "Aging - GL Difference",
                "Receivable Aging Unpaid",
                "Invoices where Unpaid different from GL Amount"
            ]
        },
        // an internal organization
        {
            screenPath: "Party/EditParty?partyId=ORG_ZIZI_RETAIL",
            containsTextList: ["Biziwork Retail", "Internal", "payment.biziwork.retail@test.com"]
        }
    ],
    expect({screenPath, containsTextList}) {
        const str = screens.render(
            screenPath.replace("=PERIOD", "=" + periodId).replace("=BUDGET", "=" + budgetId),
            {lastStandalone: "-2"},
            null
        )
        let containsAll = true
        for (const containsText of containsTextList) {
            if (containsText && !str.assertContains(containsText)) {
                log.info(`In ${screenPath} text [${containsText}] not found:\n${str.output}`)
                containsAll = false
            }
        }

        !str.errorMessages.length
        str.status == 200
        str.output.length > 0
        containsAll
    }
})

// The wiki screens over a space made here: a page with two versions, viewed by version and compared. The compare is
// the server-side diff (ResourceReference.getVersionDiff), a moqui-diff table, where the Java screen ran jsdiff.
feature("wiki page versions render: #screenPath", {
    given() {
        if (!ec.entity.find("moqui.resource.wiki.WikiSpace").condition("wikiSpaceId", "SSWT").one()) {
            call("org.moqui.resource.WikiServices.create#WikiSpace", {wikiSpaceId: "SSWT", description: "Screen test space"})
            for (const pageText of ["first text of the page\n", "second text of the page\n"])
                call("org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: "SSWT", pageName: "Page1", pageText})
        }
    },
    where: [
        {screenPath: "Wiki/wiki/SSWT/Page1", containsText: "second text"},
        {screenPath: "Wiki/wiki/SSWT/Page1?versionName=01", containsText: "first text"},
        {screenPath: "Wiki/ViewWikiPage?wikiSpaceId=SSWT&pagePath=Page1&versionName=01", containsText: "first text"},
        {
            screenPath: "Wiki/WikiCompare?wikiSpaceId=SSWT&pagePath=Page1&versionNameLhs=01&versionNameRhs=02",
            containsText: "moqui-diff"
        },
        {screenPath: "Wiki/EditWikiPage?wikiSpaceId=SSWT&pagePath=Page1", containsText: "second text"}
    ],
    expect({screenPath, containsText}) {
        const str = screens.render(screenPath, {lastStandalone: "-2"}, null)
        if (!str.output?.includes(containsText)) log.info(`In ${screenPath} text [${containsText}] not found:\n${str.output}`)
        !str.errorMessages.length
        str.status == 200
        str.output.includes(containsText)
    }
})

// getOrgFiscalPeriods feeds the time period drop-downs (Budget, FindBudget): plain maps with the value and label fields (entity
// values did not serialize, a label read "<object>"), and the drop-down's current value as term gives that period alone.
feature("fiscal period drop-down options are plain maps, a term picks its period", {
    expect() {
        const all = screens.render(
            "Accounting/Budget/FindBudget/getOrgFiscalPeriods",
            {organizationPartyId: "ORG_ZIZI_RETAIL", timePeriodTypeId: "FiscalMonth", lastStandalone: "-2"},
            null
        )
        !all.errorMessages.length
        const rows = all.jsonObject
        Array.isArray(rows)
        rows.length > 1
        rows.every(row => typeof row == "object" && row.timePeriodId && row.periodName)
        const one = screens.render(
            "Accounting/Budget/FindBudget/getOrgFiscalPeriods",
            {organizationPartyId: "ORG_ZIZI_RETAIL", timePeriodTypeId: "FiscalMonth", term: periodId, lastStandalone: "-2"},
            null
        )
        one.jsonObject.length == 1
        one.jsonObject[0].timePeriodId == periodId
        one.jsonObject[0].periodName == rows.find(row => row.timePeriodId == periodId).periodName
    }
})

// A set value with ## and no ${} went through the l10n comment strip: the price format "#,##0.000" read "#,".
feature("getProductPrice formats the price to three decimals by default", {
    expect() {
        const str = screens.render(
            "Order/OrderItems/getProductPrice",
            {productId: "DEMO_1_1", quantity: "1", pricePurposeEnumId: "PppPurchase", lastStandalone: "-2"},
            "post"
        )
        const threeDecimals = /^\d[\d,]*\.\d{3}$/
        !str.errorMessages.length
        threeDecimals.test(String(str.output).trim())
    }
})

// The return item list posts the hidden "" of a replacement product it does not change; an id field set to "" failed its foreign key.
feature("a return item update with a blank replacement product clears it, not a foreign key error", {
    expect() {
        const out = ec.service
            .sync()
            .name("mantle.order.ReturnServices.update#ReturnItem")
            .parameters({returnId: "55700", returnItemSeqId: "01", replacementProductId: "", description: "blank replacement"})
            .call()
        !ec.message.hasError()
        ec.entity.find("mantle.order.return.ReturnItem").condition("returnId", "55700").condition("returnItemSeqId", "01").one()
            .replacementProductId == null
    }
})

// The stored search links of Marble's party documents (data/), as the quick search applies them.
feature("stored party search links test role membership (#roles)", {
    where: [
        {roles: null, customer: false, supplier: false},
        {roles: [], customer: false, supplier: false},
        {roles: [{roleTypeId: "Customer"}], customer: true, supplier: false},
        {roles: [{roleTypeId: "Supplier"}], customer: false, supplier: true},
        {roles: [{roleTypeId: "Customer"}, {roleTypeId: "Supplier"}], customer: true, supplier: true}
    ],
    expect({roles, customer, supplier}) {
        const links = ec.entity
            .find("moqui.entity.document.DataDocumentLink")
            .condition({dataDocumentId: "MantleParty", linkSet: "marble"})
            .list()
        links.length == 3
        const customerLink = links.find(link => link.linkSeqId == "42")
        const supplierLink = links.find(link => link.linkSeqId == "43")
        ec.resource.condition(customerLink.linkCondition, "", {roles}) == customer
        ec.resource.condition(supplierLink.linkCondition, "", {roles}) == supplier
    }
})

feature("stored wiki link expands with or without a page path (#pagePath)", {
    where: [
        {pagePath: null, suffix: "/"},
        {pagePath: "Home", suffix: "/Home"}
    ],
    expect({pagePath, suffix}) {
        const link = ec.entity
            .find("moqui.entity.document.DataDocumentLink")
            .condition({dataDocumentId: "MantleWikiPage", linkSeqId: "41"})
            .one()
        ec.resource.expand(link.linkUrl, "", {wikiSpaceId: "DEMO", pagePath}) == "/apps/marble/Wiki/wiki/DEMO" + suffix
    }
})
