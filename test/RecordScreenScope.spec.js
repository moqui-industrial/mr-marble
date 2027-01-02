// Marble's request and task screens (screen/SimpleScreens/Request.xml, Task.xml) open a record only when Mantle's rule for
// it inside the user's organizations admits it (SearchScope.js hitHidden, the universal search's per-hit rule; plans/
// Security-Review.md SEC-DAT-98): a reported maintenance problem is not opened, nor changed through its transitions, by a
// user who is not its reporter, on it or in Maintenance; an administrator opens it. One html render of Edit Request.
// Run: ./moq test mr-marble --spec RecordScreenScope
const REQUEST = "SPEC_RSS_MAINT"
const PLAIN = "SPEC_RSS_PLAIN"
const HR_CASE = "SPEC_RSS_HRCASE"
const WORK_ORDER = "SPEC_RSS_WO"
const root = "component://mr-marble/screen/SimpleScreens.xml"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => sys(() => ec.service.sync().name("create#" + entity).parameters(values).call())
const request = () => sys(() => ec.entity.find("mantle.request.Request").condition("requestId", REQUEST).useCache(false).one())

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        make("mantle.party.Party", {partyId: PLAIN, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: PLAIN, firstName: "Spec", lastName: "Plain"})
        make("moqui.security.UserAccount", {userId: PLAIN, username: "spec.rss.plain", partyId: PLAIN,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
        make("mantle.request.Request", {requestId: REQUEST, organizationPartyId: "ORG_ZIZI_RETAIL", requestTypeEnumId: "RqtMaintenance", statusId: "ReqSubmitted",
            requestName: "SPECRSS pump leak"})
        // a confidential HR case of the organization (the finding's own scenario), and a maintenance work order
        make("mantle.request.Request", {requestId: HR_CASE, requestTypeEnumId: "RqtHrCase", statusId: "ReqSubmitted",
            requestName: "SPECRSS harassment complaint"})
        make("mantle.work.effort.WorkEffort", {workEffortId: WORK_ORDER, workEffortTypeEnumId: "WetTask", statusId: "WeApproved",
            workEffortName: "SPECRSS boiler repair"})
        make("mantle.work.maintenance.MaintenanceWorkOrder", {workEffortId: WORK_ORDER})
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("a maintenance request outside the user's Maintenance reach is neither opened nor changed in Marble's request screens (SEC-DAT-98)", {
    when() {
        signIn("spec.rss.plain")
        const rendered = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html").render("Request/EditRequest", {requestId: REQUEST}, null))
        const output = String(rendered.output || "")
        ec.message.clearErrors()
        const posted = sys(() => ec.screen.makeTest().rootScreen(root).render("Request/EditRequest/updateRequest",
            {requestId: REQUEST, requestName: "SPECRSS changed"}, "post"))
        const postErrors = Array.from(posted.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        ec.message.clearErrors()
        signIn("john.doe")
        const admin = sys(() => ec.resource.script("component://mr-mantle/service/mantle/search/SearchScope.js")
            .hitHidden("MantleRequest", request(), ec.user.userAccount?.partyId || null))
        return {output, postErrors, admin, name: request().requestName}
    },
    then({output, postErrors, admin, name}) {
        !output.includes("SPECRSS pump leak")
        output.includes("is not available") || postErrors.includes("is not available")
        postErrors.includes("is not available")
        name == "SPECRSS pump leak"
        admin == false
    }
})

// the finding's own scenario: a confidential HR case is in no request find, is not opened or changed, and no one puts
// themselves on it from the Party screens to read it in My Account; a maintenance work order the same for the Task screens
feature("an HR case is in no request list, is not opened or changed, and no one puts themselves on it; a hidden work order the same (SEC-DAT-98)", {
    when() {
        const asPlain = (path, parameters, method = "post") => {
            signIn("spec.rss.plain")
            try {
                const out = sys(() => ec.screen.makeTest().rootScreen(root).renderMode(method ? null : "html")
                    .render(path, parameters, method))
                const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
                ec.message.clearErrors()
                return {output: String(out.output || ""), errors}
            } finally {
                signIn("john.doe")
            }
        }
        const list = asPlain("Request/FindRequest", {requestName: "SPECRSS", requestName_op: "contains"}, null)
        const opened = asPlain("Request/EditRequest/updateRequest", {requestId: HR_CASE, requestName: "SPECRSS changed"})
        const selfAdded = asPlain("Party/PartyRequests/addUser", {partyId: PLAIN, requestId: HR_CASE, roleTypeId: "Watcher",
            fromDate: ec.user.nowTimestamp})
        const selfAssigned = asPlain("Party/PartyTasks/addUserAssign", {partyId: PLAIN, workEffortId: WORK_ORDER, roleTypeId: "Assignee",
            fromDate: ec.user.nowTimestamp, statusId: "WeptAssigned"})
        const taskChanged = asPlain("Task/EditTask/updateTask", {workEffortId: WORK_ORDER, workEffortName: "SPECRSS changed"})
        const one = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).one())
        const count = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).count())
        return {list, opened, selfAdded, selfAssigned, taskChanged,
            caseName: one("mantle.request.Request", {requestId: HR_CASE}).requestName,
            onCase: count("mantle.request.RequestParty", {requestId: HR_CASE, partyId: PLAIN}),
            onOrder: count("mantle.work.effort.WorkEffortParty", {workEffortId: WORK_ORDER, partyId: PLAIN}),
            orderName: one("mantle.work.effort.WorkEffort", {workEffortId: WORK_ORDER}).workEffortName}
    },
    then({list, opened, selfAdded, selfAssigned, taskChanged, caseName, onCase, onOrder, orderName}) {
        !list.output.includes("SPECRSS harassment complaint")
        !list.output.includes("SPECRSS pump leak")
        opened.errors.includes("is not available")
        caseName == "SPECRSS harassment complaint"
        onCase == 0
        onOrder == 0
        taskChanged.errors.includes("is not available")
        orderName == "SPECRSS boiler repair"
    }
})

// the lists of a party's requests and tasks, the Add to Request choices, a milestone's tasks and the task autocomplete leave
// out a record kept from the user, as Find Request and Find Task do (review); the project's task tree by its nodes' read
feature("an HR case and a hidden work order are in no Party tab, Add to Request choice, project or milestone list or task autocomplete (SEC-DAT-98)", {
    when() {
        const now = ec.user.nowTimestamp
        // a General project of the user's organization, so the user sees it (get#VisibleProjectInfo; Project.xml refuses a
        // project the user does not see) without being a party to it or to the hidden work order under it
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RSS_PROJ", workEffortTypeEnumId: "WetProject", statusId: "WeInProgress",
            workEffortName: "SPECRSS project", visibilityEnumId: "WevGeneral", ownerPartyId: "ORG_ZIZI_RETAIL"})
        make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtEmployee", fromPartyId: PLAIN, fromRoleTypeId: "Employee",
            toPartyId: "ORG_ZIZI_RETAIL", toRoleTypeId: "OrgInternal", fromDate: now})
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RSS_MS", workEffortTypeEnumId: "WetMilestone", statusId: "WeInProgress",
            rootWorkEffortId: "SPEC_RSS_PROJ", workEffortName: "SPECRSS milestone"})
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RSS_WO2", workEffortTypeEnumId: "WetTask", statusId: "WeApproved",
            rootWorkEffortId: "SPEC_RSS_PROJ", purposeEnumId: "WepGoal", workEffortName: "SPECRSS furnace repair"})
        // a task is a maintenance work order's by its root (MaintenanceAccess.js workHidden)
        make("mantle.work.maintenance.MaintenanceWorkOrder", {workEffortId: "SPEC_RSS_PROJ"})
        make("mantle.work.effort.WorkEffortAssoc", {workEffortId: "SPEC_RSS_MS", toWorkEffortId: "SPEC_RSS_WO2",
            workEffortAssocTypeEnumId: "WeatMilestone", fromDate: now})
        // another person on both: the user looking at that person's tabs sees neither
        make("mantle.party.Party", {partyId: "SPEC_RSS_OTHER", partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: "SPEC_RSS_OTHER", firstName: "Spec", lastName: "Other"})
        make("mantle.request.RequestParty", {requestId: HR_CASE, partyId: "SPEC_RSS_OTHER", roleTypeId: "Watcher", fromDate: now})
        make("mantle.work.effort.WorkEffortParty", {workEffortId: "SPEC_RSS_WO2", partyId: "SPEC_RSS_OTHER", roleTypeId: "Assignee",
            statusId: "WeptAssigned", fromDate: now})
        const render = (path, parameters) => {
            signIn("spec.rss.plain")
            try {
                const out = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html").render(path, parameters, null))
                const errors = Array.from(out.errorMessages || []).join(" | ")
                ec.message.clearErrors()
                return {output: String(out.output || ""), errors}
            } finally {
                signIn("john.doe")
            }
        }
        return {
            requests: render("Party/PartyRequests", {partyId: "SPEC_RSS_OTHER"}),
            tasks: render("Party/PartyTasks", {partyId: "SPEC_RSS_OTHER"}),
            project: render("Project/ProjectSummary/actions/TaskTree", {rootWorkEffortId: "SPEC_RSS_PROJ", treeNodeId: "#"}),
            milestone: render("Project/MilestoneSummary", {milestoneWorkEffortId: "SPEC_RSS_MS"}),
            autocomplete: render("Task/FindTask/getTaskList", {term: "SPEC_RSS_WO2"})
        }
    },
    then({requests, tasks, project, milestone, autocomplete}) {
        requests.errors == "" && tasks.errors == "" && milestone.errors == "" && project.errors == ""
        !requests.output.includes("SPECRSS harassment complaint")
        !requests.output.includes("SPECRSS pump leak")
        !tasks.output.includes("SPECRSS furnace repair")
        !project.output.includes("SPECRSS furnace repair")
        milestone.output.includes("SPECRSS milestone")
        !milestone.output.includes("SPECRSS furnace repair")
        !autocomplete.output.includes("SPECRSS furnace repair")
    }
})

feature("a task's requests are those that the user may open", {
    when() {
        const TASK = "SPEC_RSS_TASK"
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RSS_OPEN", workEffortTypeEnumId: "WetProject", statusId: "WeInProgress",
            workEffortName: "SPECRSS open project", visibilityEnumId: "WevGeneral", ownerPartyId: "ORG_ZIZI_RETAIL"})
        make("mantle.work.effort.WorkEffort", {workEffortId: TASK, workEffortTypeEnumId: "WetTask", statusId: "WeInProgress",
            rootWorkEffortId: "SPEC_RSS_OPEN", workEffortName: "SPECRSS task"})
        make("mantle.request.Request", {requestId: "SPEC_RSS_FILED", organizationPartyId: "ORG_ZIZI_RETAIL", requestTypeEnumId: "RqtBugFix",
            statusId: "ReqSubmitted", requestName: "SPECRSS door sticks", filedByPartyId: PLAIN})
        for (const requestId of ["SPEC_RSS_FILED", REQUEST]) make("mantle.request.RequestWorkEffort", {requestId, workEffortId: TASK})
        signIn("spec.rss.plain")
        try {
            const page = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html").render("Task/EditRequests", {workEffortId: TASK}, null))
            const errors = Array.from(page.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            return {output: String(page.output || ""), errors}
        } finally {
            signIn("john.doe")
        }
    },
    then({output, errors}) {
        errors == ""
        output.includes("SPECRSS door sticks")
        !output.includes("SPECRSS pump leak")
    }
})

feature("request role forms update by the displayed ID and reject an ID belonging to a hidden request", {
    when() {
        const party = "mantle.request.RequestParty"
        const key = {requestId: REQUEST, partyId: PLAIN, roleTypeId: "Watcher"}
        const hiddenKey = {requestId: HR_CASE, partyId: PLAIN, roleTypeId: "Watcher"}
        const visible = make(party, {...key, fromDate: 0}).requestPartyId
        const hidden = make(party, {...hiddenKey, fromDate: 0}).requestPartyId
        const read = requestPartyId => sys(() => ec.entity.find(party).condition({requestPartyId}).one())
        const post = (path, params) => {
            const result = sys(() => ec.screen.makeTest().rootScreen(root).render(path, params, "post"))
            const errors = Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
            ec.message.clearErrors()
            return errors
        }
        const form = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html").render("Request/EditUsers", {requestId: REQUEST}, null))
        const edit = post("Request/EditUsers/updateUser", {...key, requestPartyId: visible, receiveNotifications: "Y"})
        const wrong = post("Party/PartyRequests/updateUser", {...key, requestPartyId: hidden, receiveNotifications: "Y"})
        const missing = post("Request/EditRequest/updateParty", key)
        const open = read(visible)
        const ended = post("Request/EditRequest/updateParty", {...key, requestPartyId: visible})
        return {output: String(form.output || ""), edit, wrong, missing, open, ended, closed: read(visible), untouched: read(hidden)}
    },
    then(r) {
        r.output.includes("requestPartyId") && r.output.includes(r.open.requestPartyId)
        r.edit === "" && r.open.receiveNotifications === "Y"
        !!r.wrong && !!r.missing && r.open.thruDate == null
        r.ended === "" && r.closed.thruDate != null
        r.untouched.receiveNotifications == null && r.untouched.thruDate == null
    }
})

// Project.xml's always-actions refuse a project the user does not see; EditRepositories' own actions clear the errors
// after each clone-URL lookup, which took the refusal back when the tab was asked for by itself (lastStandalone, as the
// qvt client asks between tabs): the framework keeps the path's refusal and runs no actions (Big-Reviews1 NEW-1)
feature("a hidden project's repositories tab asked for by itself shows the refusal, not the repositories (NEW-1)", {
    when() {
        make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_RSS_HIDDEN", workEffortTypeEnumId: "WetProject", statusId: "WeInProgress",
            workEffortName: "SPECRSS hidden project", visibilityEnumId: "WevRestricted"})
        make("moqui.resource.GitRepository", {repositoryId: "SPECRSSREPO", description: "SPECRSS hidden repository", repositoryKind: "db"})
        make("mantle.work.effort.WorkEffortGitRepository", {workEffortId: "SPEC_RSS_HIDDEN", repositoryId: "SPECRSSREPO"})
        signIn("spec.rss.plain")
        try {
            const out = sys(() => ec.screen.makeTest().rootScreen(root).renderMode("html")
                .render("Project/EditRepositories", {rootWorkEffortId: "SPEC_RSS_HIDDEN", lastStandalone: "true"}, null))
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            return {output: String(out.output || ""), errors}
        } finally {
            signIn("john.doe")
        }
    },
    then({output, errors}) {
        !output.includes("SPECRSSREPO")
        output.includes("is not available") || errors.includes("is not available")
    }
})
