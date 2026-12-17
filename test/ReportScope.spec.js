// Marble's accounting reports list only the user's organizations' records (mr-moqui plans/Security-Review2.md "Check first"
// R:C1-1, -9, -12; plans/big-reviews1/Answers.md R-C1-1, R-C1-9, R-C1-12): as a MarbleErpMoney member who works for one
// organization, with artifact authorization on, the reads of Quick Aging (Invoice/Aging) and Invoice Reconciliation's
// invoice list, of Inventory Valuation (AssetValuation) and of the sales summaries (SalesSummary's Mantle services)
// answer that organization's invoice and stock and not another's, and the aging reports (ArAgingSummary,
// InvoiceAgingDetail) are Mantle's run#Aging, which ages that organization's invoice and payment and refuses another
// (Big-Reviews1 3.2). The screens' entity finds run here under the Accounting area as the screens run them (its
// authorization and entity filters, MARBLE_USER_ORG); the sales summaries and the aging read through Mantle, which takes
// the organization they name. One html render each of Inventory Valuation and AR Aging Summary.
// Run: ./moq test mr-marble --spec ReportScope
const USER = "SPEC_RS_MONEY"
const ORG_A = "SPEC_RS_ORG_A"
const ORG_B = "SPEC_RS_ORG_B"
const CUSTOMER = "SPEC_RS_CUST"
const PRODUCT = "SPEC_RS_PROD"
const webroot = "component://webroot/screen/webroot.xml"
const accountingArea = "component://mr-marble/screen/SimpleScreens/Accounting.xml"
const DAY = 86400000

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
// run as the Money user with artifact authorization on, under the Accounting area (its authorization and entity filters)
function asMoney(run) {
    signIn(USER.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        sys(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
        return ec.artifactExecution.runAsUser(accountingArea, run)
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// the error a call gave, or null
function errorOf(run) {
    try {
        run()
    } catch (e) {
        ec.message.clearErrors()
        return String(e.message)
    }
    const errors = ec.message.hasError() ? ec.message.getErrorsString() : null
    ec.message.clearErrors()
    return errors
}
const ids = (entity, field, values) =>
    Array.from(ec.entity.find(entity).condition(field, "in", values).selectField(field).list())
        .map(row => row[field])
        .sort()

spec({
    setupSpec() {
        signIn("john.doe")
        const past = Number(String(ec.user.nowTimestamp)) - 10 * DAY
        make("mantle.party.Party", {partyId: USER, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: USER, firstName: "Spec", lastName: "Reports"})
        make("moqui.security.UserAccount", {
            userId: USER,
            username: USER.toLowerCase(),
            partyId: USER,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpMoney", userId: USER, fromDate: 0})
        make("mantle.party.Party", {partyId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Spec reports customer"})
        make("mantle.product.Product", {
            productId: PRODUCT,
            pseudoId: PRODUCT,
            productName: "Spec reports widget",
            ownerPartyId: "_NA_",
            productTypeEnumId: "PtAsset",
            assetTypeEnumId: "AstTpInventory"
        })
        for (const org of [ORG_A, ORG_B]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
            // a receivable invoice and a received payment of each organization, open
            make("mantle.account.invoice.Invoice", {
                invoiceId: org + "_INV",
                invoiceTypeEnumId: "InvoiceSales",
                fromPartyId: org,
                toPartyId: CUSTOMER,
                statusId: "InvoiceFinalized",
                invoiceDate: past,
                dueDate: past,
                currencyUomId: "USD"
            })
            make("mantle.account.invoice.InvoiceItem", {
                invoiceId: org + "_INV",
                invoiceItemSeqId: "01",
                itemTypeEnumId: "ItemProduct",
                quantity: 1,
                amount: 100
            })
            make("mantle.account.payment.Payment", {
                paymentId: org + "_PMT",
                paymentTypeEnumId: "PtInvoicePayment",
                fromPartyId: CUSTOMER,
                toPartyId: org,
                statusId: "PmntDelivered",
                amount: 40,
                amountUomId: "USD",
                effectiveDate: past
            })
            // stock of each organization
            make("mantle.product.asset.Asset", {
                assetId: org + "_AST",
                assetTypeEnumId: "AstTpInventory",
                productId: PRODUCT,
                ownerPartyId: org,
                statusId: "AstAvailable",
                acquireCost: 7,
                acquireCostUomId: "USD",
                receivedDate: past
            })
            make("mantle.product.asset.AssetDetail", {
                assetId: org + "_AST",
                productId: PRODUCT,
                effectiveDate: past,
                quantityOnHandDiff: 3,
                availableToPromiseDiff: 3
            })
        }
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: USER,
            toPartyId: ORG_A,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("Quick Aging's and Invoice Reconciliation's reads list the user's organization's invoice; the aging refuses another's", {
    when() {
        const invoiceIds = [ORG_A + "_INV", ORG_B + "_INV"]
        const aging = organizationPartyId =>
            ec.service.sync().name("mantle.ledger.LedgerReportServices.run#Aging").parameters({organizationPartyId}).call()
        const read = () => ({
            // Invoice Reconciliation's open invoices
            summary: ids("mantle.account.invoice.InvoiceOrgPaymentApplicationSummary", "invoiceId", invoiceIds),
            // Invoice/Aging (Quick Aging)
            aging: Array.from(
                ec.entity
                    .find("mantle.account.invoice.InvoiceOrgAgingSummary")
                    .condition("direction", "receivable")
                    .condition("toPartyId", CUSTOMER)
                    .selectField("organizationPartyId")
                    .list()
            )
                .map(row => row.organizationPartyId)
                .sort()
        })
        // ArAgingSummary and InvoiceAgingDetail: the organization's open invoice and its unapplied payment
        const own = asMoney(() => aging(ORG_A).agingRows.find(row => row.partyId == CUSTOMER))
        const other = asMoney(() => errorOf(() => aging(ORG_B)))
        return {admin: sys(read), user: asMoney(read), own, other}
    },
    then({admin, user, own, other}) {
        admin.summary == [ORG_A + "_INV", ORG_B + "_INV"]
        user.summary == [ORG_A + "_INV"]
        user.aging == [ORG_A]
        own.total.eq(100) && own.unappliedTotal.eq(40) && own.balanceDue.eq(60)
        other.includes("ORGANIZATION_DENIED")
    }
})

feature("Inventory Valuation's read lists the user's organization's stock, not another's", {
    when() {
        const read = () =>
            Array.from(
                ec.entity
                    .find("mantle.product.asset.AssetValuationSummary")
                    .condition("productId", PRODUCT)
                    .selectField("assetId")
                    .list()
            )
                .map(row => row.assetId)
                .sort()
        return {admin: sys(read), user: asMoney(read)}
    },
    then({admin, user}) {
        admin == [ORG_A + "_AST", ORG_B + "_AST"]
        user == [ORG_A + "_AST"]
    }
})

feature("the sales summaries read the user's organizations: another organization named is refused", {
    when() {
        const scope = named =>
            ec.resource
                .script("component://mr-mantle/service/mantle/sales/SalesAnalysis.js")
                .execute("organizations", {organizationPartyIds: named})
        return asMoney(() => ({
            none: Array.from(scope([]).organizationPartyIds || []),
            own: Array.from(scope([ORG_A]).organizationPartyIds || []),
            other: errorOf(() => scope([ORG_B]))
        }))
    },
    then({none, own, other}) {
        none == [ORG_A]
        own == [ORG_A]
        other.includes("ORGANIZATION_DENIED")
    }
})

// the screens as the user opens them (marble.xml sets the user's organizations): one html render each
feature("Inventory Valuation and AR Aging Summary rendered by the user show their organization's totals alone", {
    when() {
        const render = (path, parameters) => {
            signIn(USER.toLowerCase())
            const wasDisabled = ec.artifactExecution.authzDisabled()
            ec.artifactExecution.enableAuthz()
            try {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("html")
                    .render("apps/marble/Accounting/Reports/" + path, parameters, null)
                const errors = Array.from(out.errorMessages || []).join(" | ")
                ec.message.clearAll()
                return {output: String(out.output || ""), errors}
            } finally {
                if (wasDisabled) ec.artifactExecution.disableAuthz()
                signIn("john.doe")
            }
        }
        return {valuation: render("AssetValuation", {productId: PRODUCT}), aging: render("ArAgingSummary", {})}
    },
    then({valuation, aging}) {
        valuation.errors == ""
        // ORG_A's 3 at 7; with ORG_B's the total would be 42.00
        valuation.output.includes("21.00") && !valuation.output.includes("42.00")
        aging.errors == ""
        aging.output.includes("Spec reports customer")
        // ORG_A's open 100 and its unapplied 40; with ORG_B's the customer's total would be 200.00
        aging.output.includes("100.00") && !aging.output.includes("200.00")
        aging.output.includes("40.00") && aging.output.includes("60.00")
    }
})
