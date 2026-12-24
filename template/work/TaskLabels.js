// A task's labels and its repeat rule as Task Summary shows them (MR-Upgrade §6.12 C; plan/impl-r3-work.md): the labels it has
// (WorkEffortCategoryAppl of WcatLabel categories), the labels it may be given (its organization's, the project's owner's when
// the task has none or the user manages the project, and the shared ones of no organization), and the repeat rule of its series
// (WorkEffortRecurrence of the task, or of the series it was made from). The writes are Mantle's (TaskServices add#TaskLabel,
// remove#TaskLabel, create#Label, set#TaskRecurrence). CC0 plus patent grant.

// hemp: mr-marble:outline/Tasks
const cf = ec.entity.conditionFactory
const task = workEffortId =>
    ec.entity.find("mantle.work.effort.WorkEffort").condition("workEffortId", workEffortId).disableAuthz().one()

// the organization whose labels the task takes: its owner, else its project's
function ownerOf(workEffortId) {
    const row = task(workEffortId)
    if (!row) return null
    if (row.ownerPartyId) return row.ownerPartyId
    const root = row.rootWorkEffortId ? task(row.rootWorkEffortId) : null
    return root?.ownerPartyId || null
}

// the project the task is in, null for none
function projectOf(workEffortId) {
    const root = task(task(workEffortId)?.rootWorkEffortId || "")
    return root?.workEffortTypeEnumId === "WetProject" ? root.workEffortId : null
}

// whether the user may name a new label for the task: one of its organization's, or a shared one where they make those
const mayName = workEffortId =>
    !!ownerOf(workEffortId) ||
    ec.resource.script("component://mr-mantle/service/mantle/work/WorkLabels.js").mayChange({ownerPartyId: null})

// the labels a task has: [{workEffortCategoryId, description, colorName}]
function of(workEffortId) {
    const ids = Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortCategoryAppl")
            .condition("workEffortId", workEffortId)
            .selectField("workEffortCategoryId")
            .disableAuthz()
            .list()
    ).map(row => row.workEffortCategoryId)
    if (!ids.length) return []
    return Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortCategory")
            .condition("workEffortCategoryId", "in", ids)
            .condition("categoryTypeEnumId", "WcatLabel")
            .orderBy("description")
            .disableAuthz()
            .list()
    ).map(row => ({workEffortCategoryId: row.workEffortCategoryId, description: row.description, colorName: row.colorName}))
}

// the labels a task may be given: its organization's and the shared ones, and for one who manages its project those of the
// project's owner
function offered(workEffortId) {
    const owner = ownerOf(workEffortId)
    const ownerCondition = owner
        ? cf.makeCondition(
              [cf.makeCondition("ownerPartyId", "equals", owner), cf.makeCondition("ownerPartyId", "is-null", null)],
              "or"
          )
        : cf.makeCondition("ownerPartyId", "is-null", null)
    const rows = Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortCategory")
            .condition("categoryTypeEnumId", "WcatLabel")
            .condition(ownerCondition)
            .orderBy("description")
            .limit(200)
            .disableAuthz()
            .list()
    )
    const ids = new Set(rows.map(row => row.workEffortCategoryId))
    const {ofManaged} = ec.resource.script("component://mr-mantle/service/mantle/work/WorkLabels.js")
    return rows
        .concat(ofManaged(projectOf(workEffortId)).filter(row => !ids.has(row.workEffortCategoryId)))
        .map(row => ({workEffortCategoryId: row.workEffortCategoryId, description: row.description}))
}

// the repeat rule of the task's series: {text, frequency, interval, fromCompletion, seriesWorkEffortId} or null
function repeatOf(workEffortId) {
    let seriesId = workEffortId
    let rule = ec.entity.find("mantle.work.effort.WorkEffortRecurrence").condition("workEffortId", seriesId).disableAuthz().one()
    if (rule == null) {
        const link = ec.entity
            .find("mantle.work.effort.WorkEffortRecurrenceInstance")
            .condition("workEffortId", workEffortId)
            .disableAuthz()
            .one()
        if (link) {
            seriesId = link.seriesWorkEffortId
            rule = ec.entity
                .find("mantle.work.effort.WorkEffortRecurrence")
                .condition("workEffortId", seriesId)
                .disableAuthz()
                .one()
        }
    }
    if (rule == null || !rule.rrule) return null
    const parts = Object.fromEntries(
        String(rule.rrule)
            .split(";")
            .map(part => part.split("="))
            .filter(pair => pair.length === 2)
            .map(([key, value]) => [key.toUpperCase(), value])
    )
    const interval = Number(parts.INTERVAL || 1)
    const unit = {DAILY: "day", WEEKLY: "week", MONTHLY: "month", YEARLY: "year"}[parts.FREQ] || parts.FREQ
    const fromCompletion = rule.recurFromCompletion === "Y"
    const text =
        ec.l10n.localize("Every") +
        " " +
        (interval > 1 ? interval + " " + unit + "s" : unit) +
        (fromCompletion ? " " + ec.l10n.localize("from completion") : "") +
        (seriesId !== workEffortId ? " (" + ec.l10n.localize("series") + " " + seriesId + ")" : "")
    return {text, frequency: parts.FREQ || "", interval, fromCompletion, seriesWorkEffortId: seriesId, rrule: rule.rrule}
}

;({ownerOf, projectOf, mayName, of, offered, repeatOf})
