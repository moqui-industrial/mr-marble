// My Account's second factors: the list shows each factor's type, dates and email or phone destination, and never the
// secret of an authenticator app (the factor's factorOption), not even in the page's data.
// My Account's sessions (plan/MR-Upgrade.md §6.13): the Sessions box on the same render, and its Sign out ends the user's own
// sessions through IdentityServices.revoke#Sessions, never another account's, whatever the caller holds (john.doe is ADMIN).

const webroot = "component://webroot/screen/webroot.xml"
const USER = "EX_JOHN_DOE"
let factorId = null

spec({ setupSpec() { login("john.doe") } })

feature("the factor list of My Account carries no authenticator secret", {
    when() {
        const sys = (run) => {
            const disabled = ec.artifactExecution.disableAuthz()
            try { return run() } finally { if (!disabled) ec.artifactExecution.enableAuthz() }
        }
        const factor = sys(() => ec.service.sync().name("org.moqui.impl.UserServices.create#UserAuthcFactorTotp").parameters({ userId: USER }).call())
        factorId = factor.factorId
        const str = ec.screen.makeTest().rootScreen(webroot).renderMode("qvt").withStaticData()
            .render("apps/my/User/Account", { lastStandalone: "true" }, null)
        const output = String(str.output || "")
        const errors = str.errorMessages.join(" | ")
        ec.message.clearErrors()
        // Only booleans leave the test: a failure must not print the disposable secret either.
        return { status: str.status, errors, created: !!factor.factorOption, listed: output.includes("Factor Type") && output.includes(factor.factorId),
            secretAbsent: !!factor.factorOption && !output.includes(factor.factorOption), sessionsBox: output.includes("SessionsBox"),
            broken: /Error rendering|Exception in render/.test(output) }
    },
    then({ status, errors, created, listed, secretAbsent, broken, sessionsBox }) {
        errors == ""
        sessionsBox == true
        status == 200
        !broken
        created == true
        listed == true
        secretAbsent == true
    },
    cleanup() {
        const disabled = ec.artifactExecution.disableAuthz()
        try { if (factorId) ec.entity.find("moqui.security.UserAuthcFactor").condition("factorId", factorId).deleteAll() }
        finally { if (!disabled) ec.artifactExecution.enableAuthz() }
        factorId = null
    },
})

// verifyUserAuthcFactorTotp calls the framework's code check (validate#UserAuthcFactorCode; it named a service that does not
// exist): a wrong code is refused and leaves the authenticator unverified
feature("My Account's authenticator verify checks the code against the user's own factors", {
    when() {
        const sys = (run) => {
            const disabled = ec.artifactExecution.disableAuthz()
            try { return run() } finally { if (!disabled) ec.artifactExecution.enableAuthz() }
        }
        factorId = sys(() => ec.service.sync().name("org.moqui.impl.UserServices.create#UserAuthcFactorTotp").parameters({ userId: USER }).call()).factorId
        const rendered = ec.screen.makeTest().rootScreen(webroot)
            .render("apps/my/User/Account/verifyUserAuthcFactorTotp", { code: "000000x" }, "post")
        const errors = rendered.errorMessages.join(" | ")
        ec.message.clearErrors()
        const factor = sys(() => ec.entity.find("moqui.security.UserAuthcFactor").condition("factorId", factorId).one())
        return { errors, needsValidation: factor.needsValidation }
    },
    then({ errors, needsValidation }) {
        errors.includes("Authentication code is not valid")
        !/not found|does not exist|No service/i.test(errors)
        needsValidation == "Y"
    },
    cleanup() {
        const disabled = ec.artifactExecution.disableAuthz()
        try { if (factorId) ec.entity.find("moqui.security.UserAuthcFactor").condition("factorId", factorId).deleteAll() }
        finally { if (!disabled) ec.artifactExecution.enableAuthz() }
        factorId = null
    },
})

feature("Sign out ends the user's own other session and refuses another account's", {
    when() {
        const sys = (run) => {
            const disabled = ec.artifactExecution.disableAuthz()
            try { return run() } finally { if (!disabled) ec.artifactExecution.enableAuthz() }
        }
        sys(() => {
            for (const [visitId, userId] of [["SPEC_AF_VISIT_MINE", USER], ["SPEC_AF_VISIT_THEIRS", "EX_JOE_DEVELOPER"]])
                if (!ec.entity.find("moqui.server.Visit").condition("visitId", visitId).one())
                    ec.entity.makeValue("moqui.server.Visit").setAll({ visitId, userId, fromDate: ec.user.nowTimestamp }).create()
        })
        const rendered = ec.screen.makeTest().rootScreen(webroot)
            .render("apps/my/User/Account/signOutSessions", { selectedSessionKeys: "SPEC_AF_VISIT_MINE,SPEC_AF_VISIT_THEIRS" }, "post")
        const messages = Array.from(ec.message.messages || []).join(" | ")
        const errors = rendered.errorMessages.join(" | ")
        ec.message.clearAll()
        return { errors, messages }
    },
    then({ errors, messages }) {
        errors == ""
        messages.includes("Session SPEC_AF_VISIT_MINE signed out")
        messages.includes("Session SPEC_AF_VISIT_THEIRS not signed out: not one of yours")
    },
    cleanup() {
        const disabled = ec.artifactExecution.disableAuthz()
        try { ec.entity.find("moqui.server.Visit").condition("visitId", "in", ["SPEC_AF_VISIT_MINE", "SPEC_AF_VISIT_THEIRS"]).deleteAll() }
        finally { if (!disabled) ec.artifactExecution.enableAuthz() }
    },
})
