// The queues of Find Task (MR-Upgrade §5.3, §6.12 "lists with counts (Assigned to me, Unassigned, Due this week,
// Overdue)"): the saved finds of data/ZmeMarbleListPresetsWorkData.xml, and the conditions their find fields cannot say,
// used by the list's finds (FindTask.xml, as an econdition-object) and by the counts alike:
// - assignedToMe: the user's party is the task's Assignee, in date;
// - unassigned: no party is on the task as Assignee, in date (in SQL; WEFF is PartyTaskSummary's task);
// - dueThisWeek: its due date within the next seven days; onlyOverdue: its due date passed.
// The task's own search (queryString, the search index) stays the quick filter. Marble's own entity finds, no service; a
// listed project's unbilled hours (projectUnbilled) read Mantle's billing and time services.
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
// queues): a condition on the project find, in SQL, so the list and its count are one query over the projects the user sees
// (the find's visibility condition): a project with billable time (a rate type other than no charge) ended and on no client
// invoice, on it or one of its items; for To bill, on an approved timesheet, what create#ProjectInvoice bills. Constant
// fragments, nothing from the request.
const UNBILLED_FROM =
    "SELECT COALESCE(UWE.ROOT_WORK_EFFORT_ID, UWE.WORK_EFFORT_ID) FROM TIME_ENTRY UTE" +
    " INNER JOIN WORK_EFFORT UWE ON UTE.WORK_EFFORT_ID = UWE.WORK_EFFORT_ID"
const UNBILLED_WHERE =
    " WHERE UTE.INVOICE_ID IS NULL AND UTE.THRU_DATE IS NOT NULL" +
    " AND (UTE.RATE_TYPE_ENUM_ID IS NULL OR UTE.RATE_TYPE_ENUM_ID <> 'RatpNoCharge')"
const UNBILLED_SQL = "WORK_EFFORT_ID IN (" + UNBILLED_FROM + UNBILLED_WHERE + ")"
const READY_SQL =
    "WORK_EFFORT_ID IN (" +
    UNBILLED_FROM +
    " INNER JOIN TIMESHEET UTS ON UTE.TIMESHEET_ID = UTS.TIMESHEET_ID" +
    UNBILLED_WHERE +
    " AND UTS.STATUS_ID = 'TmshApproved')"

// The condition of the unbilled queues (null when neither is asked): unbilledTime, a project with unbilled time; readyToBill,
// one with time ready to bill
function unbilledCondition(parameters) {
    const p = parameters || {}
    if (p.readyToBill === "true") return cf.makeConditionWhere(READY_SQL)
    if (p.unbilledTime === "true") return cf.makeConditionWhere(UNBILLED_SQL)
    return null
}

// a number, of a decimal or a number
const num = value =>
    value == null || value === ""
        ? 0
        : typeof value === "number"
          ? value
          : value.toNumber
            ? value.toNumber()
            : Number(String(value))
// Whether the user manages money (check#Money), so sees the time's rates and bills a project
const managesMoney = () =>
    !!ec.service.sync().name("mantle.work.ProjectBillingServices.check#Money").parameters({need: "none"}).call()?.managesMoney
// One listed project's unbilled and ready hours, as the user may see them: Mantle's get#UnbilledSummary of the project for one
// who manages money (with its amount), else the billable time not invoiced find#TimeEntries shows the user (theirs, or what
// they manage or approve). {hours, readyHours, amount, currencyUomId}
function projectUnbilled(workEffortId, money) {
    const out = {hours: 0, readyHours: 0, amount: null, currencyUomId: null}
    ec.message.pushErrors()
    try {
        if (money) {
            const found = ec.service
                .sync()
                .name("mantle.work.ProjectServices.get#UnbilledSummary")
                .parameters({workEffortId})
                .call()
            const row = Array.from(found?.projectList || [])[0]
            if (row) {
                out.hours = num(row.hours)
                out.readyHours = num(row.readyHours)
                out.amount = row.amount == null ? null : num(row.amount)
                out.currencyUomId = row.currencyUomId || null
            }
        } else {
            const hoursOf = sheetStatus =>
                num(
                    ec.service
                        .sync()
                        .name("mantle.work.TimeServices.find#TimeEntries")
                        .parameters(
                            Object.assign(
                                {
                                    rootWorkEffortId: workEffortId,
                                    billable: "Y",
                                    clientInvoiced: "N",
                                    withTotals: true,
                                    pageSize: 1
                                },
                                sheetStatus ? {sheetStatus} : {}
                            )
                        )
                        .call()?.totals?.hours
                )
            out.hours = hoursOf(null)
            out.readyHours = hoursOf("approved")
        }
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
    return out
}

;({QUEUES, taskCondition, taskFind, taskLinks, unbilledCondition, managesMoney, projectUnbilled})
