// The queues of Find Task (MR-Upgrade §5.3, §6.12 "lists with counts (Assigned to me, Unassigned, Due this week,
// Overdue)"): the saved finds of data/ZmeMarbleListPresetsWorkData.xml, and the conditions their find fields cannot say,
// used by the list's finds (FindTask.xml, as an econdition-object) and by the counts alike:
// - assignedToMe: the user's party is the task's Assignee, in date;
// - unassigned: no party is on the task as Assignee, in date (in SQL; WEFF is PartyTaskSummary's task);
// - dueThisWeek: its due date within the next seven days; onlyOverdue: its due date passed.
// The task's own search (queryString, the search index) stays the quick filter. Marble's own entity finds, no service; the
// projects' unbilled queues (unbilled) read Mantle's billing and time services.
// CC0 plus patent grant.

const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const cf = ec.entity.conditionFactory
const DAY = 24 * 60 * 60 * 1000

// A constant fragment, nothing from the request
const UNASSIGNED_SQL =
    "NOT EXISTS (SELECT 1 FROM WORK_EFFORT_PARTY UWEP WHERE UWEP.WORK_EFFORT_ID = WEFF.WORK_EFFORT_ID" +
    " AND UWEP.ROLE_TYPE_ID = 'Assignee' AND UWEP.THRU_DATE IS NULL)"

const QUEUES = [
    {id: "MARBLE_TSK_MINE", label: "Assigned to me"},
    {id: "MARBLE_TSK_UNASSIGNED", label: "Unassigned"},
    {id: "MARBLE_TSK_WEEK", label: "Due this week"},
    {id: "MARBLE_TSK_OVERDUE", label: "Overdue"}
]

function taskCondition(parameters) {
    const p = parameters || {}
    const now = ec.user.nowTimestamp
    const parts = []
    if (p.assignedToMe === "true") {
        parts.push(cf.makeCondition("partyId", "equals", ec.user.userAccount?.partyId || "_NA_"))
        parts.push(cf.makeCondition("roleTypeId", "equals", "Assignee"))
        parts.push(cf.makeConditionDate("fromDate", "thruDate", now))
    }
    if (p.unassigned === "true") parts.push(cf.makeConditionWhere(UNASSIGNED_SQL))
    if (p.dueThisWeek === "true") {
        parts.push(cf.makeCondition("estimatedCompletionDate", "greater-equals", now))
        parts.push(cf.makeCondition("estimatedCompletionDate", "less", new Date(Number(now) + 7 * DAY)))
    }
    if (p.onlyOverdue === "true") parts.push(cf.makeCondition("estimatedCompletionDate", "less", now))
    const given = parts.filter(part => part != null)
    return given.length ? cf.makeCondition(given, "and") : null
}

// The tasks a queue finds, as the list finds them: tasks only, those the user sees (visibleCondition: WorkScreens.js
// taskCondition, by get#VisibleProjectInfo)
function taskFind(formListFindId, visibleCondition) {
    return listFind.queueFind("mantle.work.effort.PartyTaskSummary", formListFindId, {
        keyFields: "workEffortId",
        more: (p, find) =>
            find.condition("workEffortTypeEnumId", "WetTask").condition(visibleCondition).condition(taskCondition(p))
    })
}

const taskLinks = (activeId, visibleCondition) =>
    listFind.queueLinks(QUEUES, activeId, id => taskFind(id, visibleCondition).count(), {cacheName: "FindTask"})

// The projects with time to bill, across projects (MR-Upgrade §6.12 "the unbilled queue"; Find Project's Unbilled and To bill
// queues): for one who manages money (check#Money) Mantle's get#UnbilledSummary over the projects the user sees (billable time
// ended and on no client invoice; ready when its week is approved, what create#ProjectInvoice bills); for anyone else the
// billable time not invoiced that find#TimeEntries lets the user see, by its project. The caller keeps it for its render.
// Returns {managesMoney, byProject: {projectId: {hours, readyHours, amount, currencyUomId}}}.
// a number, of a decimal or a number
const num = value =>
    value == null || value === ""
        ? 0
        : typeof value === "number"
          ? value
          : value.toNumber
            ? value.toNumber()
            : Number(String(value))
function unbilled() {
    const byProject = {}
    const managesMoney = !!ec.service
        .sync()
        .name("mantle.work.ProjectBillingServices.check#Money")
        .parameters({need: "none"})
        .call()?.managesMoney
    ec.message.pushErrors()
    try {
        if (managesMoney) {
            const out = ec.service.sync().name("mantle.work.ProjectServices.get#UnbilledSummary").call() || {}
            for (const row of Array.from(out.projectList || [])) {
                if (!num(row.entryCount)) continue
                byProject[row.workEffortId] = {
                    hours: num(row.hours),
                    readyHours: num(row.readyHours),
                    amount: row.amount == null ? null : num(row.amount),
                    currencyUomId: row.currencyUomId || null
                }
            }
        } else {
            const out =
                ec.service
                    .sync()
                    .name("mantle.work.TimeServices.find#TimeEntries")
                    .parameters({billable: "Y", clientInvoiced: "N", pageNoLimit: true})
                    .call() || {}
            for (const row of Array.from(out.rowList || [])) {
                const projectId = row.rootWorkEffortId || row.workEffortId
                if (!projectId || row.running || row.thruDate == null) continue
                const kept =
                    byProject[projectId] || (byProject[projectId] = {hours: 0, readyHours: 0, amount: null, currencyUomId: null})
                kept.hours += num(row.hours)
                if (row.sheetStatusId === "TmshApproved") kept.readyHours += num(row.hours)
            }
        }
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
    return {managesMoney, byProject}
}
// The condition of the unbilled queues on a project find (null when neither is asked): unbilledTime, a project with unbilled
// time; readyToBill, one with time ready to bill. found is unbilled()'s answer, or a function giving it.
function unbilledCondition(parameters, found, field = "workEffortId") {
    const p = parameters || {}
    if (p.unbilledTime !== "true" && p.readyToBill !== "true") return null
    const rows = (typeof found === "function" ? found() : found).byProject
    const ids = Object.keys(rows).filter(id => p.readyToBill !== "true" || rows[id].readyHours > 0)
    return cf.makeCondition(field, "in", ids.length ? ids : ["_NA_"])
}

;({QUEUES, taskCondition, taskFind, taskLinks, unbilled, unbilledCondition})
