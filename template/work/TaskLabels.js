// A task's labels and its repeat rule as Task Summary shows them (MR-Upgrade §6.12 C; plan/impl-r3-work.md): the labels it has
// (WorkEffortCategoryAppl of WcatLabel categories), the labels it may be given (its organization's, the project's owner's when
// the task has none, and the shared ones of no organization), and the repeat rule of its series (WorkEffortRecurrence of the task,
// or of the series it was made from). The writes are Mantle's (TaskServices add#TaskLabel, remove#TaskLabel, create#Label,
// set#TaskRecurrence). CC0 plus patent grant.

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

// the labels a task may be given: its organization's and the shared ones
function offered(workEffortId) {
    const owner = ownerOf(workEffortId)
    const ownerCondition = owner
        ? cf.makeCondition(
              [cf.makeCondition("ownerPartyId", "equals", owner), cf.makeCondition("ownerPartyId", "is-null", null)],
              "or"
          )
        : cf.makeCondition("ownerPartyId", "is-null", null)
    return Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortCategory")
            .condition("categoryTypeEnumId", "WcatLabel")
            .condition(ownerCondition)
            .orderBy("description")
            .limit(200)
            .disableAuthz()
            .list()
    ).map(row => ({workEffortCategoryId: row.workEffortCategoryId, description: row.description}))
}

// the repeat rule of the task's series: {text, frequency, interval, fromCompletion, seriesWorkEffortId} or null
function repeatOf(workEffortId) {
    let seriesId = workEffortId
    let rule = ec.entity.find("mantle.work.effort.WorkEffortRecurrence").condition("workEffortId", seriesId).disableAuthz().one()
    if (rule == null) {
        const link = Array.from(
            ec.entity
                .find("mantle.work.effort.WorkEffortAssoc")
                .condition("toWorkEffortId", workEffortId)
                .condition("workEffortAssocTypeEnumId", "WeatRecurrenceInstance")
                .disableAuthz()
                .list()
        )[0]
        if (link) {
            seriesId = link.workEffortId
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

;({ownerOf, of, offered, repeatOf})
