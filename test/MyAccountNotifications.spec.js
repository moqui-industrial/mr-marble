// My Account's notifications (screen/MyAccount/User/Notifications.xml; plan/MR-Upgrade.md §6.13) act through the framework's
// NotificationServices only, on the user's own rows: the selection marks read the user's unread rows and refuses an approval
// waiting (decided, not read) and another user's row; Mark all read leaves the approval waiting; Refuse with a reason and
// Approve decide it. As a user in MY_ACCOUNT_USERS only, authorization on. The decisions' rules are the framework's.
// Run: ./moq test mr-marble --spec MyAccountNotifications
const webroot = "component://webroot/screen/webroot.xml"
const ME = "SPEC_MN_ME"
const OTHER = "SPEC_MN_OTHER"
const PLAIN = "SPEC_MN_PLAIN"
const APPROVAL = "SPEC_MN_APPROVAL"
const NOOP = "org.moqui.impl.BasicServices.noop"
// id: [topic, recipient]
const MESSAGES = {
    SPEC_MN_1: [PLAIN, ME],
    SPEC_MN_2: [PLAIN, ME],
    SPEC_MN_3: [APPROVAL, ME],
    SPEC_MN_4: [APPROVAL, ME],
    SPEC_MN_5: [PLAIN, OTHER]
}

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => sys(() => ec.entity.makeValue(entity).setAll(values).create())
const viewed = id =>
    sys(
        () =>
            ec.entity
                .find("moqui.security.user.NotificationMessageUser")
                .condition({notificationMessageId: id, userId: MESSAGES[id][1]})
                .useCache(false)
                .one()?.viewedDate != null
    )

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        if (sys(() => ec.entity.find("moqui.security.UserAccount").condition("userId", ME).one())) return
        for (const userId of [ME, OTHER]) {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
            make("moqui.security.UserAccount", {
                userId,
                username: userId.toLowerCase(),
                partyId: userId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MY_ACCOUNT_USERS", userId, fromDate: 0})
        }
        make("moqui.security.user.NotificationTopic", {topic: PLAIN, description: "Spec plain", isPrivate: "N"})
        make("moqui.security.user.NotificationTopic", {
            topic: APPROVAL,
            description: "Spec approval",
            isPrivate: "N",
            approveServiceName: NOOP,
            refuseServiceName: NOOP
        })
        for (const [id, [topic, userId]] of Object.entries(MESSAGES)) {
            make("moqui.security.user.NotificationMessage", {
                notificationMessageId: id,
                topic,
                sentDate: ec.user.nowTimestamp,
                titleText: "Spec " + id
            })
            make("moqui.security.user.NotificationMessageUser", {notificationMessageId: id, userId})
        }
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("update notifications link to the installed My Account and Marble screens", {
    when() {
        const topics = ["MantleTask", "MantleEvent", "MantleCommunicationEvent", "MantleRequest", "MantleWikiPage"]
        const links = sys(() =>
            topics.map(topic => ec.entity.find("moqui.security.user.NotificationTopic").condition({topic}).one().linkTemplate)
        )
        return {links}
    },
    then({links}) {
        links.slice(0, 4).every(link => link.startsWith("/qapps/my/User/"))
        links[4].startsWith("/qapps/marble/Wiki/wiki/")
    }
})

feature("the approvals queue shows its range, links out of the filter, and its topics are in the reader's language", {
    when() {
        const words = {"Spec approval": "xx approval", "Spec plain": "xx plain"}
        try {
            for (const [original, localized] of Object.entries(words)) make("moqui.basic.LocalizedMessage", {original, locale: "xx", localized})
            signIn(ME.toLowerCase())
            ec.user.setLocale("xx")
            const result = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("qvt")
                .withStaticData()
                .render("apps/my/User/Notifications", {approvals: "true", lastStandalone: "true"}, null)
            const output = String(result.output)
            const queues = output.match(/Notifications\?[^"]*approvals=false[^"]*/g) || []
            return {status: result.status, output, queues}
        } finally {
            ec.user.setLocale(null)
            for (const original of Object.keys(words))
                sys(() => ec.entity.find("moqui.basic.LocalizedMessage").condition({original, locale: "xx"}).deleteAll())
        }
    },
    then({status, output, queues}) {
        status == 200
        // the row's topic, and that of a topic in the subscriptions
        output.includes("xx approval")
        output.includes("xx plain")
        queues.some(url => url.includes("showViewed=false"))
        queues.some(url => url.includes("showViewed=true"))
        output.includes("pageRangeLow:1")
        output.includes("pageRangeHigh:2")
    }
})

feature("Approve of a topic whose approval asks for a recent sign-in asks for it, row by row, in a browser before it is sent and in a terminal by a form; a page review is approved on its page only", {
    when() {
        const topic = "SPEC_MN_ASKS", notificationMessageId = "SPEC_MN_6"
        // an approve service that asks and does nothing else
        const approveServiceName = "org.moqui.sso.RecentAuthServices.require#RecentAuth"
        make("moqui.security.user.NotificationTopic", {topic, description: "Spec asks", isPrivate: "N", approveServiceName, approveRecentAuth: "Y"})
        make("moqui.security.user.NotificationMessage", {notificationMessageId, topic, sentDate: ec.user.nowTimestamp, titleText: "Spec asks"})
        make("moqui.security.user.NotificationMessageUser", {notificationMessageId, userId: ME})
        // page reviews, which no list approves: the page of one shows what the version changes, and one has no page here
        const reviews = ["SPEC_MN_7", "SPEC_MN_8"]
        for (const id of reviews) {
            make("moqui.security.user.NotificationMessage", {notificationMessageId: id, topic: "WikiPageReview", sentDate: ec.user.nowTimestamp,
                titleText: "Spec review " + id, linkText: id === "SPEC_MN_7" ? "/qapps/Commons/Knowledge?wikiPageId=SPEC&review=open" : null})
            make("moqui.security.user.NotificationMessageUser", {notificationMessageId: id, userId: ME})
        }
        const page = mode =>
            String(
                ec.screen.makeTest().rootScreen(webroot).renderMode(mode).render("apps/my/User/Notifications", {approvals: "true", lastStandalone: "true"}, null).output
            )
        const approve = () => {
            const out = ec.screen.makeTest().rootScreen(webroot).render("apps/my/User/Notifications/approve", {notificationMessageId}, "post")
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearAll()
            return errors
        }
        const waiting = () =>
            sys(() => ec.entity.find("moqui.security.user.NotificationMessageUser").condition({notificationMessageId, userId: ME}).useCache(false).one().viewedDate == null)
        try {
            signIn(ME.toLowerCase())
            const browser = page("qvt"), standard = page("html"), terminal = page("tui")
            const refused = approve(), kept = waiting()
            signedInAgo(0)
            const approved = approve()
            return {browser, standard, terminal, refused, kept, approved, left: waiting()}
        } finally {
            signIn("john.doe")
            sys(() => {
                for (const name of ["NotificationMessageUser", "NotificationMessage"])
                    for (const id of [notificationMessageId, ...reviews])
                        ec.entity.find("moqui.security.user." + name).condition({notificationMessageId: id}).deleteAll()
                ec.entity.find("moqui.security.user.NotificationTopic").condition({topic}).deleteAll()
            })
        }
    },
    then({browser, standard, terminal, refused, kept, approved, left}) {
        // this row's Approve and no other row's
        (browser.match(/<m-form action="[^"]*Notifications\/approve"[^>]* recent-auth/g) || []).length == 1
        (standard.match(/<form[^>]*Notifications\/approve"[^>]* data-recent-auth/g) || []).length == 1
        terminal.includes("needs a sign-in of the last five minutes")
        // each row's Approve but the page reviews'
        (standard.match(/<form[^>]*Notifications\/approve"/g) || []).length == 3
        (browser.match(/<m-form action="[^"]*Notifications\/approve"/g) || []).length == 3
        terminal.includes("Spec review SPEC_MN_8") && (terminal.match(/Notifications\/approve\?/g) || []).length == 3
        // one has the way to its page in its place, the other says that there is none
        [browser, standard, terminal].map(output => (output.match(/See the change/g) || []).length) == [1, 1, 1]
        [browser, standard, terminal].every(output => output.includes("It is approved beside its change, and no page here shows that"))
        refused.includes("Confirm it is you") && kept
        approved == "" && !left
    }
})

feature("the selection marks the user's own rows read, Mark all read leaves an approval waiting, Refuse and Approve decide it", {
    when() {
        signIn(ME.toLowerCase())
        const wasDisabled = ec.artifactExecution.authzDisabled()
        ec.artifactExecution.enableAuthz()
        const post = (transition, parameters) => {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .render("apps/my/User/Notifications/" + transition, parameters, "post")
            const messages = Array.from(ec.message.messages || []).join(" | ")
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearAll()
            return {errors, messages}
        }
        try {
            const selected = post("markViewed", {selectedIds: "SPEC_MN_1,SPEC_MN_3,SPEC_MN_5"})
            const afterSelected = ["SPEC_MN_1", "SPEC_MN_3", "SPEC_MN_5"].map(viewed)
            const all = post("markAllViewed", {})
            const afterAll = ["SPEC_MN_2", "SPEC_MN_3"].map(viewed)
            const refused = post("refuse", {notificationMessageId: "SPEC_MN_4", reason: "spec not now"})
            const approved = post("approve", {notificationMessageId: "SPEC_MN_3"})
            return {selected, afterSelected, all, afterAll, refused, approved, decided: ["SPEC_MN_3", "SPEC_MN_4"].map(viewed)}
        } finally {
            if (wasDisabled) ec.artifactExecution.disableAuthz()
            signIn("john.doe")
        }
    },
    then({selected, afterSelected, all, afterAll, refused, approved, decided}) {
        selected.errors == ""
        JSON.stringify(afterSelected) == "[true,false,false]"
        selected.messages.includes('"Spec SPEC_MN_1" marked read')
        selected.messages.includes("an approval is decided, not read")
        selected.messages.includes("Notification SPEC_MN_5 not marked read: not found")
        all.errors == ""
        JSON.stringify(afterAll) == "[true,false]"
        refused.errors == ""
        approved.errors == ""
        JSON.stringify(decided) == "[true,true]"
    }
})
