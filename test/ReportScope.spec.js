// Marble's accounting reports list only the user's organizations' records (mr-moqui plans/Security-Review2.md "Check first"
// R:C1-1, -9, -12; plans/archive/big-reviews1/Answers.md R-C1-1, R-C1-9, R-C1-12): as a MarbleErpMoney member who works for one
// organization, with artifact authorization on, the read of Quick Aging (Invoice/Aging) answers that organization's
// invoice and not another's; the aging reports (ArAgingSummary, InvoiceAgingDetail) are Mantle's run#Aging (Big-Reviews1
// 3.2), Inventory Valuation (AssetValuation) Mantle's run#InventoryValuation and Invoice Reconciliation Mantle's
// run#InvoiceReconciliation (Big-Reviews1 3.3), each of which reads that organization and refuses another; and the sales
// summaries (SalesSummary's Mantle services) read only the user's organizations. The entity find runs here under the
// Accounting area as the screen runs it (its authorization and entity filters, MARBLE_USER_ORG); the reports read through
// Mantle, which takes the organization they name. One html render each of Inventory Valuation (on a day before a
// revaluation, so at that day's cost), AR Aging Summary and Invoice Reconciliation.
// Run: ./moq test mr-marble --spec ReportScope
const USER = "SPEC_RS_MONEY"
const ORG_A = "SPEC_RS_ORG_A"
const ORG_B = "SPEC_RS_ORG_B"
const CUSTOMER = "SPEC_RS_CUST"
const PRODUCT = "SPEC_RS_PROD"
const PERIOD = "SPEC_RS_PERIOD"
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
            make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: org, baseCurrencyUomId: "USD"})
            // a receivable invoice and a received payment of each organization, open
            make("mantle.account.invoice.Invoice", {
                invoiceId: org + "_INV",
                invoiceTypeEnumId: "InvoiceSales",
                fromPartyId: org,
                toPartyId: CUSTOMER,
                statusId: "InvoiceFinalized",
                invoiceDate: past,
                dueDate: ec.l10n.format(new Date(past), "yyyy-MM-dd"),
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
        // ORG_A's stock revalued from 7 to 9 five days ago (Big-Reviews1 3.3): a day before it is worth 3 at 7
        sys(() =>
            ec.service
                .sync()
                .name("update#mantle.product.asset.Asset")
                .parameters({assetId: ORG_A + "_AST", acquireCost: 9})
                .call()
        )
        make("mantle.product.asset.AssetBookEvent", {
            assetBookEventId: ORG_A + "_REVAL",
            assetId: ORG_A + "_AST",
            productId: PRODUCT,
            organizationPartyId: ORG_A,
            eventTypeEnumId: "AbeInventoryRevaluation",
            eventDate: Number(String(ec.user.nowTimestamp)) - 5 * DAY,
            quantity: 3,
            previousUnitCost: 7,
            newUnitCost: 9,
            unitCostUomId: "USD"
        })
        // a fiscal month of ORG_A holding the invoices' day, for Invoice Reconciliation
        make("mantle.party.time.TimePeriod", {
            timePeriodId: PERIOD,
            partyId: ORG_A,
            timePeriodTypeId: "FiscalMonth",
            periodName: "Spec month",
            fromDate: ec.l10n.format(new Date(past - 20 * DAY), "yyyy-MM-dd"),
            thruDate: ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")
        })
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

feature("Quick Aging's read lists the user's organization's invoice; the aging and the reconciliation refuse another's", {
    when() {
        const aging = organizationPartyId =>
            ec.service.sync().name("mantle.ledger.LedgerReportServices.run#Aging").parameters({organizationPartyId}).call()
        const reconciliation = (organizationPartyId, timePeriodId) =>
            ec.service
                .sync()
                .name("mantle.ledger.LedgerReportServices.run#InvoiceReconciliation")
                .parameters({organizationPartyId, timePeriodId})
                .call()
        // Invoice/Aging (Quick Aging)
        const read = () =>
            Array.from(
                ec.entity
                    .find("mantle.account.invoice.InvoiceOrgAgingSummary")
                    .condition("direction", "receivable")
                    .condition("toPartyId", CUSTOMER)
                    .selectField("organizationPartyId")
                    .list()
            )
                .map(row => row.organizationPartyId)
                .sort()
        return {
            admin: sys(read),
            user: asMoney(read),
            // ArAgingSummary and InvoiceAgingDetail: the organization's open invoice and its unapplied payment
            own: asMoney(() => aging(ORG_A).agingRows.find(row => row.partyId == CUSTOMER)),
            other: asMoney(() => errorOf(() => aging(ORG_B))),
            // InvoiceReconciliation: the organization's unposted invoice differs from its (empty) ledger
            reconciled: asMoney(() => Array.from(reconciliation(ORG_A, PERIOD).reportRows).map(row => row.sourceId)),
            otherReconciled: asMoney(() => errorOf(() => reconciliation(ORG_B, PERIOD)))
        }
    },
    then({admin, user, own, other, reconciled, otherReconciled}) {
        admin == [ORG_A, ORG_B]
        user == [ORG_A]
        own.total.eq(100) && own.unappliedTotal.eq(40) && own.balanceDue.eq(60)
        other.includes("ORGANIZATION_DENIED")
        reconciled.includes(ORG_A + "_INV") && !reconciled.includes(ORG_B + "_INV")
        otherReconciled.includes("ORGANIZATION_DENIED")
    }
})

feature("Inventory Valuation's run#InventoryValuation values the user's organization's stock and refuses another's", {
    when() {
        const valuation = organizationPartyId =>
            ec.service
                .sync()
                .name("mantle.product.InventoryReportServices.run#InventoryValuation")
                .parameters({organizationPartyId, productId: PRODUCT})
                .call()
        return {
            own: asMoney(() => valuation(ORG_A).valuationRows.find(row => row.productId == PRODUCT)),
            other: asMoney(() => errorOf(() => valuation(ORG_B)))
        }
    },
    then({own, other}) {
        // today at the revalued cost
        own.quantity.eq(3) && own.value.eq(27)
        other.includes("ORGANIZATION_DENIED")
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
feature(
    "Inventory Valuation, AR Aging Summary and Invoice Reconciliation rendered by the user show their organization's figures alone",
    {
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
            const before = ec.l10n.format(new Date(Number(String(ec.user.nowTimestamp)) - 8 * DAY), "yyyy-MM-dd")
            return {
                valuation: render("AssetValuation", {productId: PRODUCT, asOfDate: before}),
                aging: render("ArAgingSummary", {}),
                reconciliation: render("InvoiceReconciliation", {timePeriodId: PERIOD})
            }
        },
        then({valuation, aging, reconciliation}) {
            valuation.errors == ""
            // ORG_A's 3 at 7 on a day before its revaluation; at today's cost 27.00, with ORG_B's 42.00 or more
            valuation.output.includes("21.00") && !valuation.output.includes("27.00") && !valuation.output.includes("42.00")
            aging.errors == ""
            aging.output.includes("Spec reports customer")
            // ORG_A's open 100 and its unapplied 40; with ORG_B's the customer's total would be 200.00
            aging.output.includes("100.00") && !aging.output.includes("200.00")
            aging.output.includes("40.00") && aging.output.includes("60.00")
            reconciliation.errors == ""
            reconciliation.output.includes("Invoices where Unpaid different from GL Amount")
            reconciliation.output.includes(ORG_A + "_INV") && !reconciliation.output.includes(ORG_B + "_INV")
        }
    }
)
