// The work screens' own logic (MR-Upgrade §5.4, §6.1, §6.12, D5, D13; plan/impl-projects.md): which projects and tasks the user
// sees (mantle.work.ProjectServices.get#VisibleProjectInfo, the rule every find of projects, tasks and requests applies), whether
// the user may change a task (mantle.work.TaskServices.get#TaskAccess), a task's header band and its next statuses
// (get#TaskStatusFlow), a day from a posted date, the selected rows' actions and an operation key for a form. The rules are
// Mantle's: each write the screens make is a Mantle service that checks the user itself (set#TaskStatus, update#Task,
// replace#WorkEffortParty, store#TimeEntry, create#ProjectInvoice). CC0 plus patent grant.

const cf = ec.entity.conditionFactory
const DAY = 24 * 60 * 60 * 1000
const RESTRICTED = ["WevRestricted", "WevConfidential"]

// The projects the user sees: {all, ids, managed, restricted, hidden, info}; ids is null when every project is seen (ADMIN)
function visible() {
    const info = ec.service.sync().name("mantle.work.ProjectServices.get#VisibleProjectInfo").call() || {}
    const list = name => Array.from(info[name] || []).map(String)
    return {
        all: !!info.allProjects,
        ids: info.allProjects ? null : list("visibleProjectIds"),
        managed: list("managedProjectIds"),
        restricted: list("restrictedItemIds"),
        hidden: list("hiddenItemIds"),
        itemVisibilityIds: info.itemVisibilityIds == null ? null : list("itemVisibilityIds"),
        info
    }
}

// The projects for a drop-down or a find: the visible ones, by id
function projectList(vis) {
    const seen = vis || visible()
    let find = ec.entity
        .find("mantle.work.effort.WorkEffort")
        .condition("workEffortTypeEnumId", "WetProject")
        // a project that is not a template: isTemplate is "N" or not set (a not-equals alone leaves out the null)
        .condition(cf.makeCondition("isTemplate", "not-equals", "Y", true))
        .selectField("workEffortId,workEffortName,statusId")
        .orderBy("workEffortId")
    if (seen.ids != null) find = find.condition("workEffortId", "in", seen.ids.length ? seen.ids : ["_NA_"])
    return Array.from(find.list()).map(row => row.getMap())
}

// The projects the user may put a task in, a new one or one moved there (get#ProjectAccess canUpdate): the visible ones for a
// holder of PROJECT_MANAGE, else those the user is on; none for a client contact. Ids (null for every project), and as a
// drop-down's list, without the closed ones, which take no work.
function taskProjectIds(vis) {
    const seen = vis || visible()
    if (seen.info.isClient) return []
    if (seen.all || ec.user.hasPermission("PROJECT_MANAGE")) return seen.ids
    return Array.from(new Set(seen.managed.concat(Array.from(seen.info.memberProjectIds || []).map(String))))
}
const taskProjectList = vis => projectList({ids: taskProjectIds(vis)}).filter(project => project.statusId !== "WeClosed")

// The projects whose people the user may change (get#ProjectAccess canManage): every one for ADMIN, the visible ones for a
// holder of PROJECT_MANAGE, else those the user manages
function managedProjectList(vis) {
    const seen = vis || visible()
    if (seen.info.isClient) return []
    const projects = projectList(seen)
    return seen.all || ec.user.hasPermission("PROJECT_MANAGE")
        ? projects
        : projects.filter(project => seen.managed.includes(project.workEffortId))
}

// A find of projects: the visible ones (field: the project's id field)
function projectCondition(vis, field = "workEffortId") {
    const seen = vis || visible()
    return seen.ids == null ? null : cf.makeCondition(field, "in", seen.ids.length ? seen.ids : ["_NA_"])
}

// A find of tasks (get#VisibleProjectInfo's description): in a visible project or in none; a Restricted or Confidential one
// only for its parties and its project's managers; never a hidden one (a confidential issue's)
function taskCondition(vis) {
    const seen = vis || visible()
    const parts = []
    if (seen.hidden.length) parts.push(cf.makeCondition("workEffortId", "not-in", seen.hidden))
    if (seen.itemVisibilityIds != null)
        parts.push(cf.makeCondition("visibilityEnumId", "in", seen.itemVisibilityIds.length ? seen.itemVisibilityIds : ["_NA_"]))
    if (seen.ids != null) {
        parts.push(cf.makeCondition("rootWorkEffortId", "in", seen.ids.length ? seen.ids : ["_NA_"], true))
        const open = [cf.makeCondition("visibilityEnumId", "not-in", RESTRICTED, true)]
        if (seen.managed.length) open.push(cf.makeCondition("rootWorkEffortId", "in", seen.managed))
        if (seen.restricted.length) open.push(cf.makeCondition("workEffortId", "in", seen.restricted))
        parts.push(cf.makeCondition(open, "or"))
    }
    return parts.length ? cf.makeCondition(parts, "and") : null
}

function projectTaskList(projectId) {
    if (!projectId) return []
    const seen = visible()
    if (!projectList(seen).some(project => project.workEffortId === projectId)) return []
    const filter = taskCondition(seen)
    const find = ec.entity
        .find("mantle.work.effort.WorkEffort")
        .condition({rootWorkEffortId: projectId, workEffortTypeEnumId: "WetTask"})
        .condition("statusId", "not-in", ["WeClosed", "WeCancelled"])
        .selectField("workEffortId,workEffortName")
        .orderBy("workEffortId")
    if (filter) find.condition(filter)
    return Array.from(find.list()).map(row => ({value: row.workEffortId, label: `${row.workEffortId}: ${row.workEffortName}`}))
}

// What the user may do with a task: get#TaskAccess by the rule of its project when it has one (answers only)
function access(workEffortId, rootWorkEffortId) {
    ec.message.pushErrors()
    try {
        return (
            ec.service
                .sync()
                .name("mantle.work.TaskServices.get#TaskAccess")
                .parameters({workEffortId, need: "check", app: "projects"})
                .call() || {}
        )
    } catch (err) {
        return {}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// That the user may change the task (get#TaskAccess need update, by its project's rule): true, else an error is added and false
// is answered. For the writes Mantle has no rule-bearing service of (a relation other than a dependency, an assignment's own
// fields), checked before them.
function requireUpdate(workEffortId) {
    const task = ec.entity
        .find("mantle.work.effort.WorkEffort")
        .condition("workEffortId", workEffortId)
        .selectField("rootWorkEffortId,workEffortTypeEnumId")
        .one()
    if (task == null) {
        ec.message.addError(ec.resource.expand("Task ${workEffortId} is not available", "", {workEffortId}))
        return false
    }
    ec.service
        .sync()
        .name("mantle.work.TaskServices.get#TaskAccess")
        .parameters({workEffortId, need: "update", app: "projects"})
        .call()
    return !ec.message.hasError()
}

// The next statuses of a task along its flow (get#TaskStatusFlow): [{toStatusId, label}], the flow's stages in order
function statusFlow(workEffortId) {
    const out = ec.service.sync().name("mantle.work.TaskServices.get#TaskStatusFlow").parameters({workEffortId}).call() || {}
    const name = id => ec.entity.find("moqui.basic.StatusItem").condition("statusId", id).useCache(true).one()?.description || id
    return {
        next: Array.from(out.transitionList || []).map(row => ({
            toStatusId: row.toStatusId,
            label: ec.l10n.localize(row.transitionName || name(row.toStatusId))
        })),
        stages: Array.from(out.flowStatusIds || []).filter(id => !["WeCancelled", "WeClosed", "WeOnHold"].includes(id)),
        statusFlowId: out.statusFlowId || "Default"
    }
}

// The header band (§5.4): kind and id, status, project, assignees, due and priority, in one line
function band(task, statusText, project, assignees) {
    const due = task?.estimatedCompletionDate ? ec.l10n.format(task.estimatedCompletionDate, "yyyy-MM-dd") : null
    const parts = [
        "Task " + task.workEffortId,
        statusText || task.statusId,
        project ? project.workEffortId + " " + (project.workEffortName || "") : null,
        assignees || null,
        due ? ec.l10n.localize("due") + " " + due : null,
        task?.priority != null ? "P" + task.priority : null
    ]
    return parts.filter(Boolean).join(" · ")
}

// A day posted by a form, a calendar move (epoch millis or yyyy-MM-dd) or the row's date field, as a Timestamp at the start
// of that day in the user's zone; null for none, undefined for a value that is no date
function day(value) {
    if (value == null || String(value).trim() === "") return null
    const text = String(value).trim()
    if (/^-?\d{9,}$/.test(text))
        return ec.l10n.parseTimestamp(
            ec.l10n.format(new Date(Number(text)), "yyyy-MM-dd") + " 00:00:00.000",
            "yyyy-MM-dd HH:mm:ss.SSS"
        )
    const head = text.substring(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(head)) return undefined
    return ec.l10n.parseTimestamp(head + " 00:00:00.000", "yyyy-MM-dd HH:mm:ss.SSS")
}

// The start of this week (Monday) in the user's zone, and of the next
function thisWeek() {
    const today = day(ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd"))
    const weekday = Number(ec.l10n.format(today, "u")) || 1
    const from = new Date(Number(today) - (weekday - 1) * DAY)
    return {from, thru: new Date(Number(from) + 7 * DAY)}
}

// The label of the task a New Task form starts with (its Parent Task) and of the user as its Assign To, as the forms' transitions
// (getTaskList, getProjectParties) answer them: a drop-down with neither asks its transition, a render of the whole path, each
// time the page with the closed dialog is drawn. Empty for a task the user does not see and for another person.
function taskLabel(workEffortId) {
    if (!workEffortId || ec.resource.script("component://mr-marble/template/party/RecordScope.js").taskHidden(workEffortId)) return ""
    const task = ec.entity.find("mantle.work.effort.WorkEffort").condition("workEffortId", workEffortId).one()
    return task ? ec.resource.expand("WorkEffortNameTemplate", "", task) : ""
}
function ownLabel(partyId) {
    const own = ec.user.userAccount?.partyId
    if (!own || (partyId && partyId !== own)) return ""
    const party = ec.entity.find("mantle.party.PartyDetail").condition("partyId", own).one()
    return party ? ec.resource.expand("PartyNameTemplate", "", party) : ""
}

// An operation key for one render of a form (a double submit answers the first result)
function formKey(prefix = "MW") {
    const user = String(ec.user.userId || "anon").slice(0, 12)
    return (prefix + "-" + user + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36)).slice(0, 36)
}

// A comment's body as HTML to show (the task, request and wiki comment lists): BOSS writes its comments as HTML (contentType
// text/html, or HTML tags and no type, as its Chatter reads them), so such a body is cleaned as a chat message is
// (StringUtilities.cleanChatHtml: the safe set, no remote image, no script, style, event attribute or unsafe URL) with its
// opening braces as character references, so the qvt client's Vue never reads one as an interpolation; null for the plain text
// a Marble comment is, which the screens show as text
const HTML_TAGS = /<\/?(p|br|div|span|strong|em|b|i|u|ul|ol|li|a|blockquote|table|h[1-6]|pre|code)\b/i
function commentHtml(commEvent) {
    const body = commEvent?.body
    if (body == null || String(body).trim() === "") return null
    const type = String(commEvent.contentType || "")
    if (!/html/i.test(type) && (type || !HTML_TAGS.test(String(body)))) return null
    return String(StringUtilities.cleanChatHtml(String(body)) || "").replace(/\{/g, "&#123;")
}
// What the user may do with a task's comment, as update#TaskComment and delete#TaskComment have it: its author edits it, and its
// author or a user with RECORD_NOTE_ADMIN deletes one that has no replies, one the user does not read included. A message among
// the comments stays as it is.
function commentMay(commEvent, replies) {
    if (commEvent?.communicationEventTypeId !== "Comment") return {edit: false, delete: false}
    const own = ec.resource.script("component://mr-mantle/service/mantle/record/RecordNotes.js").author(commEvent)
    const mayDelete = !replies?.length && (own || ec.user.hasPermission("RECORD_NOTE_ADMIN"))
    return {
        edit: own,
        delete:
            mayDelete &&
            !ec.resource.script("component://mr-marble/template/party/RequestThread.js").answered(commEvent.communicationEventId)
    }
}

;({
    visible,
    projectList,
    taskProjectIds,
    taskProjectList,
    managedProjectList,
    projectCondition,
    taskCondition,
    projectTaskList,
    access,
    requireUpdate,
    statusFlow,
    band,
    day,
    thisWeek,
    taskLabel,
    ownLabel,
    formKey,
    commentHtml,
    commentMay
})
