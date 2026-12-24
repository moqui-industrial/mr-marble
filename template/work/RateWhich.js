// Which rate a person's time finds, and why (MR-Upgrade §6.12 C, Rates' Which rate; plan/impl-r3-work.md): the client and the
// worker rate that apply to a person's time on a project or a task, of a work type, on a day, as a time entry finds them
// (mantle.work.TimeServices.find#RateAmount), each with what the rate found is scoped to. Behind the checks the Rates screen
// already uses: the client rate for one who manages money (ProjectBillingServices.check#RateAccess client), the worker rate for
// one who manages money or payroll, and an employee's worker rate is their pay, shown only with PAYROLL_VIEW
// (EmploymentServices.get#PayRateAccess) at their employer; with payroll alone (payOnly) only an employee's. A project or a task
// the user does not see (get#VisibleProjectInfo, get#TaskAccess) is not available, nor is a rate the Rates list would not show them
// (Mantle's humanres/RateAccess.js readable). CC0 plus patent grant.

// hemp: mr-marble:outline/ProjectTime
const L = text => ec.l10n.localize(text)
const enumText = enumId =>
    enumId
        ? ec.entity.find("moqui.basic.Enumeration").condition("enumId", enumId).useCache(true).one()?.description || enumId
        : ""
const partyText = partyId =>
    partyId
        ? ec.resource.expand(
              "PartyNameTemplate",
              "",
              ec.entity.find("mantle.party.PartyDetail").condition("partyId", partyId).disableAuthz().one() || {}
          ) || partyId
        : ""

// The rate found and why: its amount, then its scope (the task or project, the person, the work type, the position, the
// organization) and its dates
function describe(rateAmountId, effort, access) {
    if (!rateAmountId) return {found: false, text: L("No rate applies"), why: ""}
    const rate = ec.entity.find("mantle.humanres.rate.RateAmount").condition("rateAmountId", rateAmountId).disableAuthz().one()
    if (rate == null) return {found: false, text: L("No rate applies"), why: ""}
    if (!ec.resource.script("component://mr-mantle/service/mantle/humanres/RateAccess.js").readable([rate], access).length)
        return {found: false, text: L("Not shown to you"), why: ""}
    const scope = []
    if (rate.workEffortId)
        scope.push(
            (effort && rate.workEffortId === effort.workEffortId && effort.workEffortTypeEnumId === "WetTask"
                ? L("the task's rate")
                : L("the project's rate")) +
                " (" +
                rate.workEffortId +
                ")"
        )
    else scope.push(L("a rate of no project"))
    scope.push(rate.partyId ? L("for") + " " + partyText(rate.partyId) : L("for anyone"))
    if (rate.workTypeEnumId) scope.push(L("work type") + " " + enumText(rate.workTypeEnumId))
    if (rate.emplPositionClassId) scope.push(L("position") + " " + rate.emplPositionClassId)
    if (rate.organizationPartyId) scope.push(L("of") + " " + partyText(rate.organizationPartyId))
    scope.push(L("from") + " " + (rate.fromDate ? ec.l10n.format(rate.fromDate, "yyyy-MM-dd") : "-"))
    if (rate.thruDate) scope.push(L("until") + " " + ec.l10n.format(rate.thruDate, "yyyy-MM-dd"))
    return {
        found: true,
        rateAmountId,
        text: ec.l10n.formatCurrency(toDecimal(rate.rateAmount ?? 0), rate.rateCurrencyUomId || "USD") + " / h",
        why: scope.join(" · ")
    }
}

// p: partyId, workEffortId (a project or a task), workTypeEnumId, onDate (yyyy-MM-dd), rateTypeEnumId, rateCurrencyUomId.
// Answers {client, worker, note} or null with an error added.
function which(p) {
    const access =
        ec.service.sync().name("mantle.work.ProjectBillingServices.check#RateAccess").parameters({need: "error"}).call() || {}
    if (ec.message.hasError()) return null
    let effort = null
    if (p.workEffortId) {
        effort = ec.entity.find("mantle.work.effort.WorkEffort").condition("workEffortId", p.workEffortId).disableAuthz().one()
        const projectId = effort
            ? effort.workEffortTypeEnumId === "WetProject"
                ? effort.workEffortId
                : effort.rootWorkEffortId
            : null
        const seen = ec.resource.script("component://mr-marble/template/work/WorkScreens.js").visible()
        const projectSeen = !!projectId && (seen.ids == null || seen.ids.includes(projectId))
        const taskSeen =
            effort?.workEffortTypeEnumId !== "WetTask" ||
            !!ec.resource.script("component://mr-marble/template/work/WorkScreens.js").access(effort.workEffortId).visible
        if (!effort || !projectSeen || !taskSeen) {
            ec.message.addError(ec.resource.expand("${workEffortId} is not available", "", {workEffortId: p.workEffortId}))
            return null
        }
    }
    let on = ec.user.nowTimestamp
    if (p.onDate) {
        const parsed = ec.l10n.parseTimestamp(String(p.onDate).substring(0, 10) + " 12:00:00.000", "yyyy-MM-dd HH:mm:ss.SSS")
        if (parsed != null) on = parsed
    }
    const find = purpose =>
        ec.service
            .sync()
            .name("mantle.work.TimeServices.find#RateAmount")
            .parameters({
                ratePurposeEnumId: purpose,
                rateTypeEnumId: p.rateTypeEnumId || "RatpStandard",
                rateCurrencyUomId: p.rateCurrencyUomId || ec.user.getPreference("CurrencyDefault") || "USD",
                workEffortId: p.workEffortId || null,
                partyId: p.partyId || null,
                workTypeEnumId: p.workTypeEnumId || null,
                fromDate: on,
                thruDate: on
            })
            .disableAuthz()
            .call() || {}
    // an employee's worker rate is their pay, also that of one employed on the day: only with PAYROLL_VIEW; with payroll alone, only
    // an employee's. Of a rate found describe asks again, by the time it is in effect.
    const pay = p.partyId
        ? ec.service
              .sync()
              .name("mantle.humanres.EmploymentServices.get#PayRateAccess")
              .parameters({entryList: [{key: "worker", partyId: p.partyId, date: on}]})
              .call() || {}
        : {}
    const payHidden = Array.from(pay.hiddenKeys || []).length > 0
    const employee = Array.from(pay.employeeKeys || []).length > 0
    const hidden = text => ({found: false, text: L(text), why: ""})
    const worker = !access.worker
        ? hidden("Not shown to you")
        : payHidden
          ? hidden("Set by payroll")
          : access.payOnly && !employee
            ? hidden("Not shown to you")
            : describe(find("RaprVendor").rateAmountId, effort, access)
    return {
        client: access.client ? describe(find("RaprClient").rateAmountId, effort, access) : hidden("Not shown to you"),
        worker,
        note: L(
            "A task's rates come before its project's, and both before rates of no project; of those, a person's own rate is used when it is the greater."
        )
    }
}

;({which, describe})
