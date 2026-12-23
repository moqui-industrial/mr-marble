// Find Project's figures of the projects on the page (MR-Upgrade §6.12 C; plan/impl-r3-work.md): each one's client and manager
// (its current Customer and Manager parties), its health (mantle.work.ProjectServices.get#ProjectStats, given the project and no
// task counts, so it reads nothing), its tasks done of those not cancelled (ProjectTaskCounts) and its hours of the time allowed,
// else of its estimate. Read once for the page's projects (three queries), never for the queues' counts. A figure that cannot be
// read is blank, never a guess; a client contact (PROJECT_CLIENT), whose tasks are counted one by one in Mantle, gets no task
// counts here. CC0 plus patent grant.

// hemp: mr-marble:outline/Projects
const L = text => ec.l10n.localize(text)
const {displayName} = ec.resource.script("component://mr-mantle/service/mantle/party/PartyNames.js")
const nameOf = row => displayName(row) || row.partyId

// {workEffortId: {client, manager, health, progress, hours}} for the ids, as the user (the screen's authorization and filters)
function load(ids) {
    const out = {}
    const list = Array.from(new Set(Array.from(ids || []).map(String))).filter(Boolean)
    if (!list.length) return out
    const projects = Array.from(ec.entity.find("mantle.work.effort.WorkEffort").condition("workEffortId", "in", list).list())
    const parties = Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortAndPartyDetail")
            .condition("workEffortId", "in", list)
            .condition("roleTypeId", "in", ["Customer", "Manager"])
            .conditionDate("fromDate", "thruDate", null)
            .selectField("workEffortId,partyId,roleTypeId,firstName,lastName,organizationName")
            .list()
    )
    const counts = {}
    if (!ec.user.hasPermission("PROJECT_CLIENT"))
        for (const row of ec.entity
            .find("mantle.work.effort.ProjectTaskCounts")
            .condition("rootWorkEffortId", "in", list)
            .selectField("rootWorkEffortId,statusId,taskCount")
            .list()) {
            const byStatus = (counts[row.rootWorkEffortId] = counts[row.rootWorkEffortId] || {})
            byStatus[row.statusId] = Number(row.taskCount ?? 0)
        }
    for (const project of projects) {
        const id = project.workEffortId
        const names = role =>
            parties
                .filter(row => row.workEffortId === id && row.roleTypeId === role)
                .map(nameOf)
                .join(", ")
        let health = ""
        ec.message.pushErrors()
        try {
            const stats =
                ec.service
                    .sync()
                    .name("mantle.work.ProjectServices.get#ProjectStats")
                    .parameters({workEffort: project.getMap(), withTaskCounts: false})
                    .call() || {}
            if (!ec.message.hasError())
                health = stats.projectDanger ? L("Over") : stats.projectWarning ? L("At risk") : L("On track")
        } catch (err) {
            ec.logger.warn("Project " + id + " figures: " + (err?.message ?? err))
        } finally {
            ec.message.clearErrors()
            ec.message.popErrors()
        }
        const byStatus = counts[id]
        let progress = ""
        if (byStatus) {
            const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0) - (byStatus.WeCancelled ?? 0)
            const done = (byStatus.WeComplete ?? 0) + (byStatus.WeClosed ?? 0)
            if (total > 0) progress = done + " / " + total + " (" + Math.round((done * 100) / total) + "%)"
        }
        const budget = project.totalTimeAllowed ?? project.estimatedWorkTime
        const hours =
            ec.l10n.format(project.actualWorkTime ?? 0, "#,##0.#") +
            (budget != null ? " / " + ec.l10n.format(budget, "#,##0.#") : "") +
            " h"
        out[id] = {client: names("Customer"), manager: names("Manager"), health, progress, hours}
    }
    return out
}

// the figures of one row, the page's read on its first row (rows: the list the form shows)
function row(cache, workEffortId, rows) {
    if (!cache.loaded) {
        cache.loaded = true
        Object.assign(cache, load(Array.from(rows || []).map(each => each.workEffortId)))
    }
    if (!cache[workEffortId]) Object.assign(cache, load([workEffortId]))
    return cache[workEffortId] || {}
}

;({load, row})
