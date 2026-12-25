// The work screens' wiring to Mantle (MR-Upgrade §6.1, §6.12, plan/impl-projects.md), as MarbleErpWork users with authorization
// on: Find Project lists a Work group project to a Work user of its organization (PROJECT_VIEW_ALL) and not to one of another
// organization, whose posts to the project's and its task's screens are refused (Project.xml's and Task.xml's guards); Find Task's selected-row status goes
// through set#TaskStatus, refused for the other organization's user; Task Summary's timer starts and stops (one running for each
// person); Project Time Entries' bill dialog ticks the approved time with a rate and leaves out the time without one, and its
// invoice is made of the ticked time. The rules themselves are Mantle's, tested there (mr-mantle test/work/WorkTaskAccess.spec.js).
// Run: ./moq test mr-marble --spec WorkProjects
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_WP_ORG",
    OTHER_ORG = "SPEC_WP_ORG2",
    CLIENT = "SPEC_WP_CLIENT",
    WORK = "SPEC_WP_WORK",
    OUTSIDER = "SPEC_WP_OUTSIDER",
    PROJECT = "SPEC_WP_PRJ",
    TASK = "SPEC_WP_PRJ-1",
    SHEET = "SPEC_WP_SHEET",
    RATED = "SPEC_WP_TE_RATED",
    UNRATED = "SPEC_WP_TE_NORATE",
    MEMBER = "SPEC_WP_MEMBER"
const DAY = 24 * 60 * 60 * 1000

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const one = (entity, field, id) => sys(() => ec.entity.find(entity).condition(field, id).one())
// a transition of a screen as posted, and the messages it gave
function act(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    const messages = Array.from(ec.message.messages || [])
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearAll()
    return {errors, messages, text: out.output || ""}
}
function asUser(userId, run) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        for (const [partyId, name, roleTypeId] of [
            [ORG, "Wp Spec Org", "OrgInternal"],
            [OTHER_ORG, "Wp Spec Other Org", "OrgInternal"],
            [CLIENT, "Wp Spec Client", "Customer"]
        ]) {
            make("mantle.party.Party", {partyId, pseudoId: partyId, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId, organizationName: name})
            make("mantle.party.PartyRole", {partyId, roleTypeId})
        }
        // two MarbleErpWork users, an employee of each organization
        for (const [partyId, firstName, orgId] of [
            [WORK, "Work", ORG],
            [OUTSIDER, "Outsider", OTHER_ORG]
        ]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId, firstName, lastName: "Wp Spec"})
            make("moqui.security.UserAccount", {
                userId: partyId,
                username: partyId.toLowerCase(),
                partyId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpWork", userId: partyId, fromDate: 0})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: partyId,
                fromRoleTypeId: "Employee",
                toPartyId: orgId,
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        }
        // a Work group project of ORG, billed to the client, the Work user on no role of it; a task; and two approved hours a
        // month ago, one with a client rate and one without
        make("mantle.work.effort.WorkEffort", {
            workEffortId: PROJECT,
            workEffortTypeEnumId: "WetProject",
            workEffortName: "Wp spec project",
            statusId: "WeInProgress",
            visibilityEnumId: "WevWorkGroup",
            ownerPartyId: ORG
        })
        make("mantle.work.effort.WorkEffortParty", {workEffortId: PROJECT, partyId: CLIENT, roleTypeId: "Customer", fromDate: 0})
        make("mantle.work.effort.WorkEffortParty", {workEffortId: PROJECT, partyId: ORG, roleTypeId: "Vendor", fromDate: 0})
        make("mantle.work.effort.WorkEffort", {
            workEffortId: TASK,
            workEffortTypeEnumId: "WetTask",
            workEffortName: "Wp spec task",
            rootWorkEffortId: PROJECT,
            statusId: "WeInPlanning",
            ownerPartyId: ORG
        })
        const from = new Date(Date.now() - 30 * DAY)
        make("mantle.work.time.Timesheet", {
            timesheetId: SHEET,
            partyId: WORK,
            statusId: "TmshApproved",
            fromDate: from,
            thruDate: new Date(Number(from) + 7 * DAY)
        })
        for (const [timeEntryId, clientHourRate] of [
            [RATED, 120],
            [UNRATED, null]
        ])
            make("mantle.work.time.TimeEntry", {
                timeEntryId,
                timesheetId: SHEET,
                partyId: WORK,
                workEffortId: TASK,
                clientPartyId: CLIENT,
                rateTypeEnumId: "RatpStandard",
                fromDate: from,
                thruDate: new Date(Number(from) + 3600000),
                hours: 1,
                clientHourRate
            })
    },
    cleanupSpec() {
        signIn("john.doe")
    }
})

feature(
    "Find Project lists the Work group project to a Work user of its organization, not to another organization's, whose posts to it and its task are refused",
    {
        when() {
            const listed = userId =>
                asUser(userId, () =>
                    // the find's condition as the user (the screen calls it under the screen's authorization)
                    sys(() => {
                        const condition = ec.resource
                            .script("component://mr-marble/template/work/WorkScreens.js")
                            .projectCondition()
                        return ec.entity
                            .find("mantle.work.effort.WorkEffort")
                            .condition("workEffortId", PROJECT)
                            .condition(condition)
                            .count()
                    })
                )
            const refused = asUser(OUTSIDER, () =>
                act("apps/marble/Project/EditProject/updateProject", {
                    workEffortId: PROJECT,
                    workEffortName: "Renamed by the outsider"
                })
            )
            // and its task under Task (Task.xml's guard, get#TaskAccess)
            const taskRefused = asUser(OUTSIDER, () => act("apps/marble/Task/TaskSummary/assignToMe", {workEffortId: TASK}))
            // the projects the screens offer to choose (Find Task's, Find Request's, a task's Move to project), the project's
            // isTemplate not set
            const choices = userId =>
                asUser(userId, () =>
                    sys(() =>
                        ec.resource
                            .script("component://mr-marble/template/work/WorkScreens.js")
                            .projectList()
                            .map(row => row.workEffortId)
                    )
                )
            return {
                work: listed(WORK),
                outsider: listed(OUTSIDER),
                workChoices: choices(WORK),
                outsiderChoices: choices(OUTSIDER),
                refused,
                taskRefused,
                project: one("mantle.work.effort.WorkEffort", "workEffortId", PROJECT),
                assignees: sys(() => ec.entity.find("mantle.work.effort.WorkEffortParty").condition("workEffortId", TASK).count())
            }
        },
        then({work, outsider, workChoices, outsiderChoices, refused, taskRefused, project, assignees}) {
            work == 1
            outsider == 0
            workChoices.includes(PROJECT)
            !outsiderChoices.includes(PROJECT)
            refused.errors.includes(`Project ${PROJECT} is not available`)
            project.workEffortName == "Wp spec project"
            taskRefused.errors.includes(`Task ${TASK} is not available`)
            assignees == 0
        }
    }
)

feature(
    "Find Task's selected status goes through set#TaskStatus: done for the Work user who manages the project, refused for the other organization's; its assignee, who has Marble's tasks alone, is told of a change",
    {
        when() {
            const outsider = asUser(OUTSIDER, () =>
                act("apps/marble/Task/FindTask/actOnSelected", {
                    selectedTaskIds: TASK,
                    selectedAction: "status",
                    statusId: "WeInProgress"
                })
            )
            const afterOutsider = one("mantle.work.effort.WorkEffort", "workEffortId", TASK).statusId
            const work = asUser(WORK, () =>
                act("apps/marble/Task/FindTask/actOnSelected", {
                    selectedTaskIds: TASK,
                    selectedAction: "status",
                    statusId: "WeInProgress"
                })
            )
            make("mantle.work.effort.WorkEffortParty", {workEffortId: TASK, partyId: WORK, roleTypeId: "Assignee", statusId: "WeptAssigned"})
            const due = act("apps/marble/Task/TaskSummary/setDue", {workEffortId: TASK, estimatedCompletionDate: "2031-05-06"})
            if (!ec.factory.waitWorkerPoolEmpty(50)) throw new Error("The notices were not sent")
            const notices = sys(() =>
                Array.from(
                    ec.entity
                        .find("moqui.security.user.NotificationMessageByUser")
                        .condition({userId: WORK, topic: "WorkItemChanged"})
                        .list()
                ).map(row => JSON.parse(row.messageJson))
            )
            return {outsider, afterOutsider, work, due, notices, task: one("mantle.work.effort.WorkEffort", "workEffortId", TASK)}
        },
        then({outsider, afterOutsider, work, due, notices, task}) {
            outsider.messages.some(message => message.startsWith(`Task ${TASK} not changed`))
            afterOutsider == "WeInPlanning"
            work.messages.includes(`Task ${TASK} changed`)
            task.statusId == "WeInProgress"
            due.errors == ""
            notices.map(row => [row.workEffortId, row.changeList.map(change => change.label).join()]) == [[TASK, "Due"]]
        }
    }
)

feature("the task form, the status button, the board and the selected rows refuse a move that the task's own flow has not", {
    when() {
        const statusId = "WeComplete"
        const ways = {
            form: workEffortId => act("apps/marble/Task/EditTask/updateTask", {workEffortId, workEffortName: "Wp spec flow", statusId}).errors,
            button: workEffortId => act("apps/marble/Task/TaskSummary/setStatus", {workEffortId, statusId}).errors,
            board: workEffortId => {
                const {errors, text} = act("apps/marble/Task/FindTask/moveCard", {workEffortId, statusId})
                return errors || text
            },
            rows: selectedTaskIds => {
                const {errors, messages} = act("apps/marble/Task/FindTask/actOnSelected", {selectedTaskIds, selectedAction: "status", statusId})
                return errors + JSON.stringify(messages)
            }
        }
        return {
            tried: Object.entries(ways).map(([way, move]) => {
                const {workEffortId} = make("mantle.work.effort.WorkEffort", {
                    workEffortTypeEnumId: "WetTask",
                    workEffortName: "Wp spec flow",
                    rootWorkEffortId: PROJECT,
                    statusFlowId: "WorkEffortDevelopment",
                    statusId: "WeInPlanning",
                    ownerPartyId: ORG
                })
                const answer = asUser(WORK, () => move(workEffortId))
                return {way, answer, status: one("mantle.work.effort.WorkEffort", "workEffortId", workEffortId).statusId}
            })
        }
    },
    then({tried}) {
        tried.length == 4
        tried.filter(({answer}) => !answer.includes("Status change not allowed from In Planning to Complete")) == []
        tried.every(({status}) => status == "WeInPlanning")
    }
})

feature("Edit Task shows the day of a due date alone, and a save of the same day keeps its time, as where the date is read only", {
    when() {
        const {workEffortId} = make("mantle.work.effort.WorkEffort", {
            workEffortTypeEnumId: "WetTask",
            workEffortName: "Wp spec due",
            rootWorkEffortId: PROJECT,
            statusId: "WeInPlanning",
            ownerPartyId: ORG,
            estimatedCompletionDate: asUser(WORK, () => ec.l10n.parseTimestamp("2026-06-01 17:30", "yyyy-MM-dd HH:mm"))
        })
        const saved = ["2026-06-01", "2026-06-02", ""].map(estimatedCompletionDate => {
            const {errors} = asUser(WORK, () =>
                act("apps/marble/Task/EditTask/updateTask", {workEffortId, workEffortName: "Wp spec due", estimatedCompletionDate})
            )
            const due = one("mantle.work.effort.WorkEffort", "workEffortId", workEffortId).estimatedCompletionDate
            return errors || (due ? asUser(WORK, () => ec.l10n.format(due, "yyyy-MM-dd HH:mm")) : "none")
        })
        return {saved}
    },
    then({saved}) {
        saved == ["2026-06-01 17:30", "2026-06-02 00:00", "none"]
    }
})

feature("Edit Party's Projects offers and changes only the projects the user manages", {
    when() {
        const SETUP = "SPEC_WP_SETUP"
        make("mantle.party.Party", {partyId: SETUP, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: SETUP, firstName: "Setup", lastName: "Wp Spec"})
        make("moqui.security.UserAccount", {
            userId: SETUP,
            username: SETUP.toLowerCase(),
            partyId: SETUP,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSetup", userId: SETUP, fromDate: 0})
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtEmployee",
            fromPartyId: SETUP,
            fromRoleTypeId: "Employee",
            toPartyId: ORG,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        const roles = () =>
            sys(() =>
                ec.entity
                    .find("mantle.work.effort.WorkEffortParty")
                    .condition({workEffortId: PROJECT, partyId: CLIENT, roleTypeId: "Worker"})
                    .count()
            )
        const assign = () =>
            asUser(SETUP, () => ({
                ...act("apps/marble/Party/PartyProjects/addUserAssign", {
                    partyId: CLIENT,
                    workEffortId: PROJECT,
                    roleTypeId: "Worker"
                }),
                offered: sys(() =>
                    ec.resource.script("component://mr-marble/template/work/WorkScreens.js").managedProjectList()
                ).map(project => project.workEffortId)
            }))
        const before = assign()
        const afterBefore = roles()
        make("mantle.work.effort.WorkEffortParty", {
            workEffortId: PROJECT,
            partyId: SETUP,
            roleTypeId: "ProjectManager",
            fromDate: 0
        })
        const managing = assign()
        const assignment = roleTypeId => sys(() => ec.entity.find("mantle.work.effort.WorkEffortParty")
            .condition({workEffortId: PROJECT, partyId: CLIENT, roleTypeId}).one())
        const edit = workEffortPartyId => asUser(SETUP, () => act("apps/marble/Party/PartyProjects/updateUserAssign",
            {workEffortPartyId, workEffortId: PROJECT, partyId: CLIENT, roleTypeId: "Worker", comments: "edit worker"}))
        const wrong = edit(assignment("Customer").workEffortPartyId)
        const saved = edit(assignment("Worker").workEffortPartyId)
        return {before, afterBefore, managing, afterManaging: roles(), wrong, saved,
            changed: assignment("Worker").comments, customer: assignment("Customer").comments}
    },
    then({before, afterBefore, managing, afterManaging, wrong, saved, changed, customer}) {
        before.errors != "" && afterBefore == 0
        !before.offered.includes(PROJECT)
        managing.errors == "" && afterManaging == 1
        managing.offered.join(",") == PROJECT
        wrong.errors != ""
        saved.errors == ""
        changed == "edit worker"
        customer == null
    }
})

feature("Project Summary draws the bar of an hours budget, and none for an estimate there is not", {
    when() {
        make("mantle.work.effort.WorkEffort", {
            workEffortId: "SPEC_WP_BUDGET",
            workEffortTypeEnumId: "WetProject",
            workEffortName: "Wp spec budget",
            statusId: "WeInProgress",
            visibilityEnumId: "WevGeneral",
            ownerPartyId: ORG,
            totalTimeAllowed: 10,
            totalClientCostAllowed: 5000
        })
        return asUser(WORK, () => {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("tui")
                .render("apps/marble/Project/ProjectSummary", {workEffortId: "SPEC_WP_BUDGET", lastStandalone: "true"}, null)
            return {output: String(out.output || ""), errors: Array.from(out.errorMessages || []).join(" | ")}
        })
    },
    then({output, errors}) {
        errors == ""
        output.includes("Hrs Budget") && output.includes("Within the hours budget")
        !output.includes("Hrs Est") && !output.includes("Within the estimate")
        // the Work group manages money (TIME_ENTRY_RATE)
        output.includes("Within the cost budget") && output.includes("Provider Cost") && output.includes("Profit")
    }
})

feature("Task Summary's timer: the Work user starts it on the task and stops it; one runs for each person", {
    when() {
        return asUser(WORK, () => {
            const started = act("apps/marble/Task/TaskSummary/startTimer", {workEffortId: TASK})
            const timer = sys(() => ec.service.sync().name("mantle.work.TimesheetServices.get#Timer").call()?.timer)
            const again = act("apps/marble/Task/TaskSummary/startTimer", {workEffortId: TASK})
            const running = sys(() =>
                ec.entity
                    .find("mantle.work.time.TimeEntry")
                    .condition("partyId", WORK)
                    .condition("thruDate", "is-null", null)
                    .condition("fromDate", "is-not-null", null)
                    .count()
            )
            const stopped = act("apps/marble/Task/TaskSummary/stopTimer", {workEffortId: TASK, timeEntryId: timer?.timeEntryId})
            const after = sys(() => ec.service.sync().name("mantle.work.TimesheetServices.get#Timer").call()?.timer)
            return {started, timer, again, running, stopped, after}
        })
    },
    then({started, timer, again, running, stopped, after}) {
        started.errors == ""
        timer.workEffortId == TASK
        again.errors == ""
        running == 1
        stopped.errors == ""
        after == null
    }
})

feature(
    "the bill dialog ticks the approved time with a rate and leaves out the time without one; the invoice is of the ticked time",
    {
        when() {
            return asUser(WORK, () => {
                const page = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render("apps/marble/Project/ProjectTimeEntries", {rootWorkEffortId: PROJECT}, null)
                const text = page.output || ""
                const noRate = act("apps/marble/Project/ProjectTimeEntries/createProjectInvoice", {
                    rootWorkEffortId: PROJECT,
                    timeEntryIds: UNRATED
                })
                const made = act("apps/marble/Project/ProjectTimeEntries/createProjectInvoice", {
                    rootWorkEffortId: PROJECT,
                    timeEntryIds: RATED
                })
                return {pageErrors: Array.from(page.errorMessages || []).join(" | "), text, noRate, made}
            })
        },
        then({pageErrors, text, noRate, made}) {
            pageErrors == ""
            // the entries are a month old, so not on the This week list: only the dialog names them
            text.includes(RATED)
            !text.includes(UNRATED)
            text.includes("1 without a rate, left out")
            noRate.errors.includes("have no client rate")
            made.errors == ""
            one("mantle.work.time.TimeEntry", "timeEntryId", RATED).invoiceId != null
            one("mantle.work.time.TimeEntry", "timeEntryId", UNRATED).invoiceId == null
        }
    }
)

feature("Party Time lists a person's time through find#TimeEntries with its header filters applied and an item's name by its rule", {
    when() {
        make("mantle.work.time.TimeEntry", {
            timeEntryId: "SPEC_WP_TE_NOCLIENT",
            partyId: WORK,
            rateTypeEnumId: "RatpStandard",
            fromDate: new Date(Date.now() - DAY),
            thruDate: new Date(Date.now() - DAY + 3600000),
            hours: 1,
            comments: "Wp spec hour of no client"
        })
        // an hour on an item that is kept from the person since: its name is not on the page
        make("mantle.work.effort.WorkEffort", {
            workEffortId: "SPEC_WP_KEPT",
            workEffortTypeEnumId: "WetTask",
            workEffortName: "Wp spec kept item",
            visibilityEnumId: "WevRestricted",
            statusId: "WeInPlanning"
        })
        make("mantle.work.time.TimeEntry", {
            timeEntryId: "SPEC_WP_TE_KEPT",
            partyId: WORK,
            workEffortId: "SPEC_WP_KEPT",
            clientPartyId: CLIENT,
            rateTypeEnumId: "RatpStandard",
            fromDate: new Date(Date.now() - DAY),
            thruDate: new Date(Date.now() - DAY + 3600000),
            hours: 1
        })
        signIn(WORK.toLowerCase())
        try {
            // the one render: the employer filter leaves the entry of no client out
            const page = sys(() =>
                String(
                    ec.screen
                        .makeTest()
                        .rootScreen(webroot)
                        .render("apps/marble/Party/PartyTimeEntries", {partyId: WORK, clientPartyId: CLIENT}, "get").output || ""
                )
            )
            return {page}
        } finally {
            ec.message.clearAll()
            signIn("john.doe")
        }
    },
    then({page}) {
        !page.includes("Error rendering") && !page.includes("Exception in render")
        page.includes(TASK + ": Wp spec task")
        page.includes("SPEC_WP_KEPT") && !page.includes("Wp spec kept item")
        !page.includes("Wp spec hour of no client")
    }
})

feature(
    "Task Summary offers Edit and Delete of a comment and of a reply to those who may; a task with a < in its description becomes a request",
    {
        when() {
            const COMM = "mantle.party.communication.CommunicationEvent"
            const comment = (body, parentCommEventId) =>
                parentCommEventId
                    ? act("apps/marble/Task/TaskSummary/TaskCommentReply/replyComment", {workEffortId: TASK, body, parentCommEventId})
                    : act("apps/marble/Task/TaskSummary/addComment", {workEffortId: TASK, body})
            const idOf = body => sys(() => ec.entity.find(COMM).condition("body", body).one()).communicationEventId
            comment("Wp john alone")
            comment("Wp john answered")
            asUser(WORK, () => {
                comment("Wp work alone")
                comment("Wp work reply", idOf("Wp john answered"))
            })
            comment("Wp john reply", idOf("Wp work reply"))
            comment("Wp john last", idOf("Wp work alone"))
            asUser(WORK, () => comment("Wp work last", idOf("Wp john alone")))
            const bodies = ["john alone", "john answered", "work alone", "work reply", "john reply", "john last", "work last"]
            const ids = Object.fromEntries(bodies.map(name => [name, idOf("Wp " + name)]))
            const screens = ec.resource.script("component://mr-marble/template/work/WorkScreens.js")
            const row = name => one(COMM, "communicationEventId", ids[name])
            // John, who administers notes: another's comment without replies, and none with them
            const admin = [screens.commentMay(row("work last"), []), screens.commentMay(row("work reply"), [row("john reply")])]
            // of two related tasks, the page names the one the user sees (the other is the kept item above)
            sys(() => {
                make("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_WP_REL", workEffortTypeEnumId: "WetTask",
                    rootWorkEffortId: PROJECT, workEffortName: "Wp spec related item", statusId: "WeInPlanning"})
                for (const toWorkEffortId of ["SPEC_WP_REL", "SPEC_WP_KEPT"])
                    make("mantle.work.effort.WorkEffortAssoc", {workEffortAssocId: toWorkEffortId, workEffortId: TASK, toWorkEffortId,
                        workEffortAssocTypeEnumId: "WeatRelatesTo", fromDate: new Date(Date.now() - DAY)})
            })
            const page = asUser(WORK, () => {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render("apps/marble/Task/TaskSummary", {workEffortId: TASK, lastStandalone: "true"}, null)
                return {errors: Array.from(out.errorMessages || []).join(" | "), text: String(out.output || "")}
            })
            const offered = part =>
                bodies.filter(name => page.text.split(part).slice(1).some(text => text.slice(0, 400).includes(ids[name])))
            sys(() =>
                ec.service
                    .sync()
                    .name("update#mantle.work.effort.WorkEffort")
                    .parameters({workEffortId: TASK, description: "shown when a < b & c > d"})
                    .call()
            )
            const converted = act("apps/marble/Task/TaskSummary/convertToRequest", {workEffortId: TASK})
            const request = one("mantle.request.Request", "requestName", "Wp spec task")
            return {page, admin, edits: offered("TaskCommentUpdate"), deletes: offered("deleteComment"), converted, request}
        },
        then({page, admin, edits, deletes, converted, request}) {
            admin == [{edit: false, delete: true}, {edit: false, delete: false}]
            page.errors == ""
            // a reply without a subject shows none
            !page.text.includes(">null<")
            page.text.includes("Wp spec related item") && !page.text.includes("Wp spec kept item")
            edits == ["work alone", "work reply", "work last"]
            deletes == ["work last"]
            converted.errors == ""
            request.description == "shown when a < b & c > d"
        }
    }
)

// the cross-project unbilled queues of Find Project (template/work/WorkQueues.js, plan/impl-r2-stock.md): To bill finds the project
// whose approved billable time is on no client invoice (the entry without a rate is left after the bill above), counted on its
// link, with its ready hours and the Bill link, its client and health (§6.12 C); another organization's user finds none. One html render.
feature(
    "Find Project's To bill queue finds the project with approved time not invoiced, and not for another organization's user",
    {
        when() {
            const page = asUser(WORK, () => {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render(
                        "apps/marble/Project/FindProject",
                        {formListFindId: "MARBLE_PRJ_TO_BILL", lastStandalone: "true"},
                        null
                    )
                return {errors: Array.from(out.errorMessages || []).join(" | "), text: String(out.output || "")}
            })
            // the queue's condition with the list's visibility, as the outsider, under the screen's authorization as the screen calls it
            const outsider = asUser(OUTSIDER, () =>
                ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Project.xml", () => {
                    const queues = ec.resource.script("component://mr-marble/template/work/WorkQueues.js")
                    const visible = ec.resource.script("component://mr-marble/template/work/WorkScreens.js").projectCondition()
                    return sys(() =>
                        ec.entity
                            .find("mantle.work.effort.WorkEffort")
                            .condition("workEffortId", PROJECT)
                            .condition(visible)
                            .condition(queues.unbilledCondition({readyToBill: "true"}))
                            .count()
                    )
                })
            )
            return {page, outsider}
        },
        then({page, outsider}) {
            page.errors == ""
            page.text.includes("Wp spec project")
            page.text.includes("To bill 1")
            page.text.includes("BillProjectDialog")
            // each listed project's client and health (get#ProjectStats, MR-Upgrade §6.12 C)
            page.text.includes("Wp Spec Client")
            page.text.includes("On track")
            outsider == 0
        }
    }
)

// the non-manager's path of the unbilled queue: a member of the project's organization with every project of it in view but no
// money rights (no TIME_ENTRY_RATE) sees only the hours find#TimeEntries shows them (their own entry, not the Work user's
// entry without a rate), finds only the projects of their own unbilled time, and gets no Bill link (check#Money)
feature("the unbilled queue for a member who does not manage money: only the hours find#TimeEntries shows, no Bill link", {
    when() {
        sys(() => {
            make("moqui.security.UserGroup", {userGroupId: "SPEC_WP_MEMBER_G", description: "Spec: project member"})
            make("moqui.security.UserGroupPermission", {
                userGroupId: "SPEC_WP_MEMBER_G",
                userPermissionId: "PROJECT_VIEW_ALL",
                fromDate: 0
            })
            make("moqui.security.ArtifactAuthz", {
                artifactAuthzId: "SPEC_WP_MEMBER_ALL",
                userGroupId: "SPEC_WP_MEMBER_G",
                artifactGroupId: "MarbleErpAll",
                authzTypeEnumId: "AUTHZT_ALWAYS",
                authzActionEnumId: "AUTHZA_ALL"
            })
            make("moqui.security.ArtifactAuthz", {
                artifactAuthzId: "SPEC_WP_MEMBER_PRJ",
                userGroupId: "SPEC_WP_MEMBER_G",
                artifactGroupId: "SimpleScreensProject",
                authzTypeEnumId: "AUTHZT_ALLOW",
                authzActionEnumId: "AUTHZA_ALL"
            })
            make("mantle.party.Party", {partyId: MEMBER, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: MEMBER, firstName: "Member", lastName: "Wp Spec"})
            make("moqui.security.UserAccount", {
                userId: MEMBER,
                username: MEMBER.toLowerCase(),
                partyId: MEMBER,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "SPEC_WP_MEMBER_G", userId: MEMBER, fromDate: 0})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: MEMBER,
                fromRoleTypeId: "Employee",
                toPartyId: ORG,
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            const from = new Date(Date.now() - 20 * DAY)
            make("mantle.work.time.Timesheet", {
                timesheetId: "SPEC_WP_MSHEET",
                partyId: MEMBER,
                statusId: "TmshApproved",
                fromDate: from,
                thruDate: new Date(Number(from) + 7 * DAY)
            })
            make("mantle.work.time.TimeEntry", {
                timeEntryId: "SPEC_WP_TE_MEMBER",
                timesheetId: "SPEC_WP_MSHEET",
                partyId: MEMBER,
                workEffortId: TASK,
                clientPartyId: CLIENT,
                rateTypeEnumId: "RatpStandard",
                fromDate: from,
                thruDate: new Date(Number(from) + 2 * 3600000),
                hours: 2
            })
            // a second project of the organization with only the Work user's approved, unbilled time
            make("mantle.work.effort.WorkEffort", {
                workEffortId: "SPEC_WP_PRJ2",
                workEffortTypeEnumId: "WetProject",
                workEffortName: "Wp spec second project",
                statusId: "WeInProgress",
                visibilityEnumId: "WevWorkGroup",
                ownerPartyId: ORG
            })
            const sheetFrom = new Date(Date.now() - 30 * DAY)
            make("mantle.work.time.TimeEntry", {
                timeEntryId: "SPEC_WP_TE_PRJ2",
                timesheetId: SHEET,
                partyId: WORK,
                workEffortId: "SPEC_WP_PRJ2",
                clientPartyId: CLIENT,
                rateTypeEnumId: "RatpStandard",
                fromDate: sheetFrom,
                thruDate: new Date(Number(sheetFrom) + 3600000),
                hours: 1,
                clientHourRate: 100
            })
        })
        // as the screen calls them, under its authorization
        const asScreen = (userId, run) =>
            asUser(userId, () => ec.artifactExecution.runAsUser("component://mr-marble/screen/SimpleScreens/Project.xml", run))
        const queues = () => ec.resource.script("component://mr-marble/template/work/WorkQueues.js")
        // the project's hours, without its costs, its cost budget and its profit
        const summary = asUser(MEMBER, () =>
            String(
                ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render("apps/marble/Project/ProjectSummary", {workEffortId: "SPEC_WP_BUDGET", lastStandalone: "true"}, null).output || ""
            )
        )
        // the projects the To bill queue finds: the member's own time only, the manager's everyone's
        const toBill = money =>
            sys(() =>
                Array.from(
                    ec.entity
                        .find("mantle.work.effort.WorkEffort")
                        .condition("workEffortId", "in", [PROJECT, "SPEC_WP_PRJ2"])
                        .condition(queues().unbilledCondition({readyToBill: "true"}, money))
                        .list()
                )
                    .map(row => row.workEffortId)
                    .sort()
            )
        const member = asScreen(MEMBER, () => {
            const money = queues().managesMoney()
            return {money, row: queues().projectUnbilled(PROJECT, money), found: toBill(money)}
        })
        const manager = asScreen(WORK, () => {
            const money = queues().managesMoney()
            return {money, row: queues().projectUnbilled(PROJECT, money), found: toBill(money)}
        })
        // the entries the edit pages read by id, by task and as a person's running one: those find#TimeEntries shows
        make("mantle.work.time.TimeEntry", {
            timeEntryId: "SPEC_WP_TE_OPEN",
            partyId: MEMBER,
            workEffortId: TASK,
            rateTypeEnumId: "RatpStandard",
            fromDate: Date.now() - 3600000
        })
        const seenAs = userId =>
            asUser(userId, () =>
                sys(() => {
                    const time = ec.resource.script("component://mr-marble/template/work/SeenTime.js")
                    return {
                        entry: time.entry("SPEC_WP_TE_PRJ2")?.timeEntryId ?? null,
                        running: time.running(MEMBER)?.timeEntryId ?? null,
                        task: time.ofTask(TASK).map(row => row.timeEntryId).sort()
                    }
                })
            )
        const seen = {member: seenAs(MEMBER), manager: seenAs(WORK), outsider: seenAs(OUTSIDER)}
        const taskTime = asUser(WORK, () =>
            String(
                ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render("apps/marble/Task/EditTimeEntries", {workEffortId: TASK, partyId: MEMBER, lastStandalone: "true"}, null).output || ""
            )
        )
        sys(() => ec.entity.find("mantle.work.time.TimeEntry").condition("timeEntryId", "SPEC_WP_TE_OPEN").deleteAll())
        return {member, manager, summary, seen, taskTime}
    },
    then({member, manager, summary, seen, taskTime}) {
        seen.member == {entry: null, running: "SPEC_WP_TE_OPEN", task: ["SPEC_WP_TE_MEMBER", "SPEC_WP_TE_OPEN"]}
        seen.manager.entry == "SPEC_WP_TE_PRJ2" && seen.manager.running == "SPEC_WP_TE_OPEN"
        seen.manager.task.includes("SPEC_WP_TE_MEMBER") && seen.manager.task.includes(RATED)
        seen.outsider == {entry: null, running: null, task: []}
        taskTime.includes("EditTimeEntryDialog") && taskTime.includes("Clock Out")
        member.money == false
        summary.includes("Hrs Budget") && summary.includes("Worked")
        !summary.includes("Cost Budget") && !summary.includes("Provider Cost") && !summary.includes("Profit") && !summary.includes("Avg Rate")
        member.row.hours == 2 && member.row.readyHours == 2
        manager.money == true
        manager.row.hours == 3 && manager.row.readyHours == 3
        JSON.stringify(member.found) == JSON.stringify([PROJECT])
        JSON.stringify(manager.found) == JSON.stringify([PROJECT, "SPEC_WP_PRJ2"])
    }
})
