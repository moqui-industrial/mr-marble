// My Account's topic subscriptions (screen/MyAccount/User/Notifications.xml, topicSubscriptions): the transition stores the
// caller's own receive and email choices only. A posted allNotifications (every message of the topic, other users' too)
// is never stored, and a private topic (ServiceJobError, whose messages carry job parameters) is refused.
// Run: ./moq test mr-marble --spec TopicSubscriptions
const webroot = "component://webroot/screen/webroot.xml"
const PUBLIC = "SPEC_MARBLE_PUBLIC"
const PRIVATE = "ServiceJobError"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const subscription = topic =>
    sys(() => ec.entity.find("moqui.security.user.NotificationTopicUser").condition({topic, userId: ec.user.userId}).useCache(false).one())
const dropSubscriptions = () =>
    sys(() => {
        for (const topic of [PUBLIC, PRIVATE]) subscription(topic)?.delete()
    })
function post(parameters) {
    const out = sys(() => ec.screen.makeTest().rootScreen(webroot).render("apps/my/User/Notifications/topicSubscriptions", parameters, "post"))
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return errors
}

spec({
    setupSpec() {
        login("john.doe")
        sys(() => {
            if (!ec.entity.find("moqui.security.user.NotificationTopic").condition("topic", PUBLIC).one())
                ec.entity.makeValue("moqui.security.user.NotificationTopic")
                    .setAll({topic: PUBLIC, description: "Spec public topic", isPrivate: "N"})
                    .create()
        })
        dropSubscriptions()
    },
    cleanupSpec() {
        dropSubscriptions()
        sys(() => ec.entity.find("moqui.security.user.NotificationTopic").condition("topic", PUBLIC).one()?.delete())
    }
})

feature("a post stores the caller's own choices and never allNotifications", {
    when() {
        const errors = post({topic: PUBLIC, receiveNotifications: "Y", emailNotifications: "N", allNotifications: "Y", userId: "EX_JOHN_DOE_OTHER"})
        return {errors, row: subscription(PUBLIC)}
    },
    then({errors, row}) {
        errors == ""
        row.receiveNotifications == "Y"
        row.emailNotifications == "N"
        row.allNotifications == null
    }
})

feature("the form's rows store each row's choices, and a plain allNotifications reaches none of them", {
    when() {
        const errors = post({_isMulti: "true", topic_0: PUBLIC, receiveNotifications_0: "N", emailNotifications_0: "Y", allNotifications: "Y",
            allNotifications_0: "Y"})
        return {errors, row: subscription(PUBLIC)}
    },
    then({errors, row}) {
        errors == ""
        row.receiveNotifications == "N"
        row.emailNotifications == "Y"
        row.allNotifications == null
    }
})

feature("a private topic is refused", {
    when() {
        const errors = post({topic: PRIVATE, receiveNotifications: "Y", allNotifications: "Y"})
        return {errors, row: subscription(PRIVATE)}
    },
    then({errors, row}) {
        errors.includes(PRIVATE)
        row == null
    }
})
