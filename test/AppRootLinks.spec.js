// The //${appRoot}/... links of the Simple Screens resolve under the app's own mount: SimpleScreens.xml sets appRoot to
// SimpleScreens, the mount name MoquiConf.xml suggests and test/MoquiConf.xml uses (it was "simple", which no mount has, so
// every such link was disabled under /apps/SimpleScreens). One html render of the HR dashboard, whose Employees link is
// //${appRoot}/Party/FindParty; authorization is off for it, as the test mount has no artifact group of its own.
// Run: ./moq test mr-marble --spec AppRootLinks
const webroot = "component://webroot/screen/webroot.xml"

spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("a //${appRoot} link on a Simple Screens page under /apps/SimpleScreens is a link to that mount", {
    when() {
        const wasDisabled = ec.artifactExecution.disableAuthz()
        let rendered
        try {
            rendered = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("html")
                .render("apps/SimpleScreens/HumanRes/dashboard", {lastStandalone: "true"}, null)
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
        }
        ec.message.clearErrors()
        const output = String(rendered.output || "")
        const anchor = output.match(/<a\b[^>]*href="([^"]*)"[^>]*>(?:(?!<\/a>)[\s\S])*?Employees/)
        return {
            errors: Array.from(rendered.errorMessages || []).join(" | "),
            href: anchor ? anchor[1].replace(/&amp;/g, "&") : null,
            output
        }
    },
    then({errors, href, output}) {
        errors == ""
        href != null && href.includes("/apps/SimpleScreens/Party/FindParty") && href.includes("roleTypeId=Employee")
        !output.includes("/simple/")
    }
})
