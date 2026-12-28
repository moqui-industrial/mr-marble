// My Account › Scheduled Finds' EditScheduledFind (screen/MyAccount/User/ScheduledFinds/EditScheduledFind.xml): the update
// sets only the fields the form edits, so a request cannot set another field of the user's own scheduled find (its
// user, screen or save location). The list's link opens the find for what its page was opened for (pageParameters).
// Run: ./moq test mr-marble --spec ScheduledFindEdit
const webroot = "component://webroot/screen/webroot.xml"
const SCHEDULED = "SPEC_SSF_EDIT"
const OTHER_FIND = "SPEC_SSF_OTHER"
const OTHER_USER = "SPEC_SSF_OWNER"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
function remove() {
    sys(() => {
        for (const screenScheduledId of [SCHEDULED, OTHER_FIND]) {
            ec.entity.find("moqui.screen.ScreenScheduled").condition("screenScheduledId", screenScheduledId).deleteAll()
        }
        ec.entity.find("moqui.screen.form.FormListFind").condition("formListFindId", SCHEDULED).deleteAll()
        ec.entity.find("moqui.security.UserAccount").condition("userId", OTHER_USER).deleteAll()
    })
}
const row = () => sys(() => ec.entity.find("moqui.screen.ScreenScheduled").condition("screenScheduledId", SCHEDULED).one())

spec({
    setupSpec() {
        login("john.doe")
        remove()
        sys(() => {
            ec.service.sync().name("create#moqui.security.UserAccount")
                .parameters({ userId: OTHER_USER, username: OTHER_USER.toLowerCase() }).call()
            for (const [screenScheduledId, userId, emailSubject] of [
                [SCHEDULED, ec.user.userId, "Spec orders"],
                [OTHER_FIND, OTHER_USER, "Other user's scheduled subject"],
            ]) {
                ec.service.sync().name("create#moqui.screen.ScreenScheduled").parameters({ screenScheduledId, userId,
                    screenPath: "marble/Order/FindOrder", renderMode: "csv", cronExpression: "0 0 6 ? * *",
                    emailSubject }).call()
            }
        })
    },
    cleanupSpec() {
        remove()
    },
})

feature("another owner's scheduled find is unavailable in My Account", {
    when() {
        const rendered = ec.screen.makeTest().rootScreen(webroot).render("apps/my/User/ScheduledFinds/EditScheduledFind",
            { screenScheduledId: OTHER_FIND }, null)
        ec.message.clearErrors()
        return { errors: Array.from(rendered.errorMessages || []).join(" "), output: String(rendered.output || "") }
    },
    then({ errors, output }) {
        errors.includes("Scheduled find is not available")
        !output.includes("Other user's scheduled subject")
    },
})

feature("the link of a scheduled find opens it for what its page was opened for", {
    when() {
        sys(() => {
            ec.service.sync().name("create#moqui.screen.form.FormListFind").parameters({ formListFindId: SCHEDULED, description: "Spec find" }).call()
            ec.service.sync().name("update#moqui.screen.ScreenScheduled").parameters({ screenScheduledId: SCHEDULED,
                formListFindId: SCHEDULED, screenPath: "/apps/marble/Order/FindOrder", pageParameters: "specPlaceId=PLACE+B" }).call()
        })
        const { output } = ec.screen.makeTest().rootScreen(webroot).render("apps/my/User/ScheduledFinds", { description: "Spec find" }, null)
        sys(() => ec.service.sync().name("update#moqui.screen.ScreenScheduled").parameters({ screenScheduledId: SCHEDULED,
            screenPath: "marble/Order/FindOrder" }).call())
        return { links: Array.from(String(output || "").matchAll(/href="([^"]*FindOrder[^"]*)"/g), ([, href]) => href.replaceAll("&amp;", "&")) }
    },
    then({ links }) {
        links.length > 0
        links.every(link => link.includes("formListFindId=" + SCHEDULED) && /specPlaceId=PLACE(\+|%20)B/.test(link))
    },
})

feature("an edit of a scheduled find sets the form's fields only", {
    when() {
        const rendered = ec.screen.makeTest().rootScreen(webroot).render("apps/my/User/ScheduledFinds/EditScheduledFind/updateScreenScheduled",
            { screenScheduledId: SCHEDULED, renderMode: "xlsx", emailSubject: "Spec orders weekly", cronExpression: "0 0 6 ? * MON",
                userId: "EX_JOHN_DOE_OTHER", screenPath: "tools/Entity/DataEdit", saveToLocation: "file:///tmp/spec-ssf.csv" }, "post")
        ec.message.clearErrors()
        return { errors: rendered.errorMessages, saved: row(), userId: ec.user.userId }
    },
    then({ errors, saved, userId }) {
        errors.length == 0
        saved.renderMode == "xlsx"
        saved.emailSubject == "Spec orders weekly"
        saved.cronExpression == "0 0 6 ? * MON"
        saved.userId == userId
        saved.screenPath == "marble/Order/FindOrder"
        saved.saveToLocation == null
    },
})
