// The ledger reports that are Mantle's (screen/SimpleScreens/Accounting/Reports TrialBalance, PartnerLedger, ArAgingSummary
// and InvoiceAgingDetail, Budget/BudgetVariance; plan/MR-Upgrade.md §6.11 C, Big-Reviews1 3.2): each is run when asked,
// and a refusal (no report read in the
// organization, a period of another one) is shown on the report rather than ending its render. CC0 plus patent grant.

// Run a report service: its out-parameters, or the error it was refused with (the errors are cleared, so the page renders).
// hemp: mr-marble:outline/LedgerReports
function run(serviceName, parameters) {
    const out = ec.service.sync().name(serviceName).parameters(parameters).call()
    if (ec.message.hasError()) {
        const error = ec.message.getErrorsString()
        ec.message.clearErrors()
        return {out: {}, error}
    }
    return {out: out ?? {}, error: null}
}

// A period's days as report dates: from its first day's start to the start of the day after its last, as Mantle's reports
// take a period; null for no period; {error} for one not found or not of the organization's chain (its own or one it rolls
// up to, as Mantle's reports take a period).
function periodDates(timePeriodId, organizationPartyId) {
    if (!timePeriodId) return null
    const period = ec.entity.find("mantle.party.time.TimePeriod").condition("timePeriodId", timePeriodId).one()
    const chain = organizationPartyId
        ? ec.resource
              .script("component://mr-mantle/service/mantle/ledger/AccountingPolicy.js")
              .organizationChain(organizationPartyId)
        : []
    if (period == null || !chain.includes(period.partyId))
        return {error: "The period " + timePeriodId + " is not one of the organization's"}
    const dayText = value => ec.l10n.format(value, "yyyy-MM-dd")
    const dayStart = text => ec.l10n.parseTimestamp(text + " 00:00:00", "yyyy-MM-dd HH:mm:ss")
    const [y, m, d] = dayText(period.thruDate).split("-").map(Number)
    const after = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
    return {fromDate: dayStart(dayText(period.fromDate)), thruDate: dayStart(after), periodName: period.periodName}
}

;({run, periodDates})
