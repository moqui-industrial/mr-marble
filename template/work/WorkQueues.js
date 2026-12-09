// The queues of Find Task (MR-Upgrade §5.3, §6.12 "lists with counts (Assigned to me, Unassigned, Due this week,
// Overdue)"): the saved finds of data/ZmeMarbleListPresetsWorkData.xml, and the conditions their find fields cannot say,
// used by the list's finds (FindTask.xml, as an econdition-object) and by the counts alike:
// - assignedToMe: the user's party is the task's Assignee, in date;
// - unassigned: no party is on the task as Assignee, in date (in SQL; WEFF is PartyTaskSummary's task);
// - dueThisWeek: its due date within the next seven days; onlyOverdue: its due date passed.
// The task's own search (queryString, the search index) stays the quick filter. Marble's own entity finds, no service.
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

// The tasks a queue finds, as the list finds them: tasks only, in the projects the user may see (projectIds) or none
function taskFind(formListFindId, projectIds) {
    return listFind.queueFind("mantle.work.effort.PartyTaskSummary", formListFindId, {
        keyFields: "workEffortId",
        more: (p, find) =>
            find
                .condition("workEffortTypeEnumId", "WetTask")
                .condition(cf.makeCondition("rootWorkEffortId", "in", projectIds?.length ? projectIds : ["_NA_"], true))
                .condition(taskCondition(p))
    })
}

const taskLinks = (activeId, projectIds) =>
    listFind.queueLinks(QUEUES, activeId, id => taskFind(id, projectIds).count(), {cacheName: "FindTask"})

;({QUEUES, taskCondition, taskFind, taskLinks})
