// OWASP ASVS 3.5.3 and 4.1.4 for Marble's screens, as mr-boss's InProcessProofs and the framework's spec of this name check
// theirs: a transition names the HTTP method it takes, so any other is a 405 before its actions run, and what a GET reaches (a
// transition of method get or any, and a page as it is loaded) names no service of a writing verb, runs no job and writes no
// record. Which method to name is in the framework's docs/dev/Practices-App-Dev.md. A service whose verb does not say that it
// only reads is in COMPUTES. What Marble makes on a GET is in WRITES_ON_GET with why: a time period that is missing, by the
// budget's pages for the budget that is opened, and by the period drop-downs for the current day.
// The controls: the reader finds an undeclared transition and a GET that writes. What it cannot see is in the framework's
// test/TransitionReader.js; of that, two things are kept as a page loads: the wiki's reads make the row of a page that is only
// a file (get#WikiPageId), and setup#UserOrganizationInfo clears the user's choice of an active organization that is no longer
// one of theirs.
//
// test/client/TransitionMethods.spec.js asks a server, and ShipToAddresses that the carrier's rates, read by GET, keep nothing.
// Run: ./moq test mr-marble --spec TransitionMethods
const {read, found, review} = ec.resource.script("component://framework/test/TransitionReader.js")
const WRITES_ON_GET = {
    // the sub periods a budget is shown by (the months of its year), where they are missing: as many as its period holds, for
    // any budget the user may open
    "mr-marble/screen/SimpleScreens/Accounting/Budget/BudgetAccountsEntry.xml": ["get#BudgetItemsAccountsSubPeriods"],
    "mr-marble/screen/SimpleScreens/Accounting/Budget/BudgetReport.xml": ["run#BudgetExpenseReport"],
    "mr-marble/screen/SimpleScreens/Accounting/Budget/BudgetVariance.xml": ["run#BudgetVariance"],
    "mr-marble/screen/SimpleScreens/Accounting/Budget/EditBudget.xml": ["get#BudgetAmounts"],
    // the organization's fiscal periods of the current day and the next ones, never those of a date in the address (LedgerRecords)
    "mr-marble/template/account/AccountTransitions.xml#getOrganizationFiscalTimePeriods": ["get#OrganizationFiscalTimePeriods"],
    "mr-marble/template/party/PartyTransitions.xml#getOrgFiscalPeriods": ["get#OrganizationFiscalTimePeriods"],
}
const COMPUTES = [
    // Mantle's reports
    "run#Aging", "run#BalanceSheet", "run#CashFlowStatement",
    "run#FinancialRatios", "run#IncomeStatement", "run#InventoryValuation", "run#InvoiceReconciliation", "run#PartnerLedger", "run#PostedAmountSummary",
    "run#RetainedEarningsStatement", "run#TrialBalance",
    // the user's organizations, put in the request's user context; the conditions of a find
    "setup#UserOrganizationInfo", "make#ShipmentLoadOrderConditions",
    // EditPromotion reads the parameters of the services that apply a promotion, and calls none
    "apply#Promotion",
]
feature("v5.0.0-3.5.3 and v5.0.0-4.1.4: each Marble transition declares its method and a GET writes nothing", {
    when() {
        const made = read("x", `<screen><transition name="a"><default-response url="."/></transition>
            <transition name="b" method="get"><service-call name="a.BServices.store#Row"/></transition>
            <transition name="c" method="post"><service-call name="a.BServices.store#Row"/></transition>
            <actions><entity-update value-field="row"/></actions></screen>`)
        return {screens: review(["mr-marble/screen", "mr-marble/template"], WRITES_ON_GET, COMPUTES), made: found(made, COMPUTES)}
    },
    then({screens, made}) {
        screens.count > 2000
        screens.undeclared.join("\n") == ""
        screens.unreviewed.join("\n") == ""
        screens.gone.join("\n") == ""
        // the controls
        made.undeclared.join() == "x#a"
        made.writing.join() == "x#b: store#Row,x: entity-update"
    },
})
