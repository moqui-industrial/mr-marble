// Port of screen-report.py: a Markdown report of every screen XML under screen/ and the testing that reaches it, for
// the agent or reviewer choosing work. MIGRATION-STATUS.md keeps only the Migrated/Validated checklist, which a person
// or agent ticks by hand. Ignored unless the property mrss_screen_report names the file to write:
//     ./moq test mr-marble -D mrss_screen_report=/tmp/mrss-report.md --acceptance --spec ScreenReport
//
// Columns: Discovery (the screen is reached by one of the no-required-parameter paths SimpleScreensRender, the Marble
// html sweep, renders under marble.xml; "excluded" for a screen it skips; "not mounted" for a SimpleScreens screen
// marble.xml does not mount), Targeted (a screen path in the specs reaches the screen under marble.xml as mounted,
// Customer/PartyAgreements reaching the file Party/PartyAgreements, or the file's own path appears in them; a text
// match, so it can over-credit a screen named inside a longer path), Smoke (in test/client/BrowserSmoke.spec.js), Companion files (the
// .fancy templates beside the screen). The discovery list comes from screens.getNoRequiredParameterPaths, as
// SimpleScreensRender gets it, each path resolved to its screen's file (QuickViewReport and Customer/PartyAgreements
// are mounted away from their directories); the screen files are a listing of the component's screen directory.
const OUT = System.getProperty("mrss_screen_report")
// a copy of the keys of SimpleScreensRender's EXCLUDED, as it skips them: change both
const SKIP = [
    "wiki",
    "ViewWikiPage",
    "EditWikiPage",
    "WikiCommentNested",
    "WikiCommentReply",
    "SalesSummary",
    "Chatter",
    "RecordFiles"
]
const COMPONENT = "component://mr-marble"
const ROOT = `${COMPONENT}/screen/marble.xml`

// Every file under location, as paths relative to the component ("screen/SimpleScreens/Order/FindOrder.xml").
const listFiles = (location, prefix, out) => {
    for (const ref of ec.resource.getLocationReference(location).getDirectoryEntries()) {
        const name = ref.location.substring(ref.location.lastIndexOf("/") + 1)
        if (ref.isDirectory()) listFiles(ref.location, `${prefix}${name}/`, out)
        else out.push(prefix + name)
    }
    return out
}
const textOf = path => String(ec.resource.getLocationText(`${COMPONENT}/${path}`) || "")
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

let screens

spec({
    setupSpec() {
        if (!OUT) return
        login("john.doe")
        screens = ec.screen.makeTest().rootScreen(ROOT)
    }
})

feature("the screen report is written", {
    ignore: OUT ? undefined : "set -D mrss_screen_report=<file> to write the screen report",
    when() {
        // the screen files the discovered paths reach ("screen/SimpleScreens/Order/FindOrder.xml")
        const prefix = `${COMPONENT}/`
        const discovery = new Set(
            screens
                .getNoRequiredParameterPaths(SKIP)
                .map(path => String(ec.screen.pathLocation(ROOT, String(path).trim()) || ""))
                .filter(location => location.startsWith(prefix))
                .map(location => location.slice(prefix.length))
        )
        // the top-level SimpleScreens directories marble.xml mounts (Vendor, Search and QuickLookup it does not)
        const tops = new Map()
        const mounted = top => {
            if (!tops.has(top))
                tops.set(top, String(ec.screen.pathLocation(ROOT, top) || "") === `${COMPONENT}/screen/SimpleScreens/${top}.xml`)
            return tops.get(top)
        }
        const files = listFiles(`${COMPONENT}/screen`, "screen/", []).sort()
        // the specs of both suites: the sweeps that reach most screens are acceptance tests
        const specNames = listFiles(`${COMPONENT}/test`, "test/", [])
            .filter(
                path => /^test\/(acceptance\/)?[^/]+\.spec\.js$/.test(path) && path !== "test/acceptance/ScreenReport.spec.js"
            )
            .sort()
        // the sweep's list of screens it does not render names them; it is not a test of them
        const specText = specNames
            .map(textOf)
            .join("")
            // SimpleScreensRender's NOT_RENDERED block, by its shape there (from its first line to the first line "}")
            .replace(/const NOT_RENDERED = \{[\s\S]*?\n\}/, "")
        // the screen files the specs' screen paths reach under Marble, as mounted (Customer/PartyAgreements is the file
        // Party/PartyAgreements); a path ending in a transition or an extra name is cut back to its screen
        const targetedFiles = new Set()
        for (const candidate of new Set(
            specText.match(/(?<![A-Za-z0-9/:.])[A-Z][A-Za-z0-9]*(?:\/[A-Za-z][A-Za-z0-9]*)+/g) || []
        )) {
            let path = candidate
            while (path.includes("/") && ec.screen.pathTarget(ROOT, path) !== "screen")
                path = path.slice(0, path.lastIndexOf("/"))
            const location = ec.screen.pathTarget(ROOT, path) === "screen" ? String(ec.screen.pathLocation(ROOT, path) || "") : ""
            if (location.startsWith(prefix)) targetedFiles.add(location.slice(prefix.length))
        }
        const smoke = textOf("test/client/BrowserSmoke.spec.js")
        const rows = files
            .filter(file => file.endsWith(".xml"))
            .sort((a, b) =>
                a.slice(7, -4).toLowerCase() < b.slice(7, -4).toLowerCase()
                    ? -1
                    : a.slice(7, -4).toLowerCase() > b.slice(7, -4).toLowerCase()
                      ? 1
                      : 0
            )
            .map(file => {
                const path = file.slice(7, -4)
                const under = path.replace(/^(SimpleScreens|marble)\//, "")
                const name = path.split("/").pop()
                const found = discovery.has(file)
                    ? "yes"
                    : SKIP.includes(name)
                      ? "excluded"
                      : path.startsWith("SimpleScreens/") && !mounted(under.split("/")[0])
                        ? "not mounted"
                        : ""
                const targeted =
                    targetedFiles.has(file) || new RegExp(`(?<![A-Za-z0-9/])${escape(under)}(?![A-Za-z0-9])`).test(specText)
                        ? "yes"
                        : ""
                const smoked = new RegExp(`apps/(SimpleScreens|marble)/${escape(under)}(?![A-Za-z0-9])`).test(smoke) ? "yes" : ""
                const base = file.slice(0, -4) + "."
                const companions = Array.from(
                    new Set(
                        files
                            .filter(other => other.startsWith(base) && !other.endsWith(".xml"))
                            .map(other => other.split(".").slice(1).join("."))
                    )
                )
                    .sort()
                    .join(", ")
                return [path, found, targeted, smoked, companions]
            })
        const count = test => rows.filter(test).length
        const summary =
            `${rows.length} screens; discovery ${count(r => r[1] === "yes")}, targeted ${count(r => r[2])}, ` +
            `either ${count(r => r[1] === "yes" || r[2])}, smoke ${count(r => r[3])}.`
        const lines = [
            "# mr-marble screen report",
            "",
            summary,
            "",
            "| Screen | Discovery | Targeted | Smoke | Companion files |",
            "| --- | :-: | :-: | :-: | --- |",
            ...rows.map(
                ([path, found, targeted, smoked, companions]) =>
                    `| \`${path}\` | ${found} | ${targeted} | ${smoked} | ${companions} |`
            )
        ]
        const location = /^[a-z][a-z0-9+.-]*:/i.test(OUT) ? OUT : `file:${OUT}`
        ec.resource.getLocationReference(location).putText(lines.join("\n") + "\n")
        log.warn(`wrote ${OUT}: ${summary}`)
        return {rows, discovery, written: String(ec.resource.getLocationText(location) || "")}
    },
    then({rows, discovery, written}) {
        discovery.size > 0
        rows.length > 0
        written.startsWith("# mr-marble screen report")
    }
})
