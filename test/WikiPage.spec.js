// A wiki page on the Marble wiki screens (screen/SimpleScreens/Wiki/wiki.xml, ViewWikiPage.xml): the page is rendered by
// WikiServices.render#WikiPage, found by its space and path, never by a location rendered as a template
// (plans/archive/Security-Review.md SEC-SCR-81). The qvt render shows the page's HTML by v-html, its markup cleaned and its
// ${} and {{ }} as text; a request's pageLocation is ignored, also where the page is not found; the terminal gets a
// markdown page as one markdown node with its id (it was first source text, then a node with no id, which the terminal
// client refused: "screen model json: missing field `id`"). One render of each screen in each mode it has a template for.
// Move or rename and Restore version (plan/MR-Upgrade.md §6.13) post the framework's move#WikiPage and restore#WikiPageVersion
// as a Marble Work user: a page renamed in its space, an old version's text back as the newest. The rules (who may move a page
// where) are the framework's (WikiServices); here only that the transitions reach them. A blog post of a page likewise.
// Run: ./moq test mr-marble --spec WikiPage
const webroot = "component://webroot/screen/webroot.xml"
const SPACE = "SPECWTUI"
// a Marble Work user
const WORKER = "SPEC_WIKI_WORK"
const PAGE_TEXT = "# Spec heading\n\nSpec *markdown* text with {{ 6 * 7 }} and ${ec.user.username}.\n\n[Next page](Page2)\n\n" +
    "<script>alert('spec script')</script>\n"
// a component file a request names as the page's location; rendered as a template it would show this text of it
const COMPONENT_FILE = "component://mr-marble/test/README.md"
const COMPONENT_TEXT = "repository root with a current build"
// a comment is text in the qvt template, not a Vue expression or HTML
const COMMENT = "Spec comment {{ 6 * 7 }} with <b>tags</b>"
// a comment BOSS wrote as HTML (contentType text/html) is shown as HTML cleaned to the safe set (WorkScreens.commentHtml): its
// paragraph and emphasis kept, its script and event attribute removed, its {{ }} never a Vue expression
const HTML_COMMENT = "<p onclick=\"alert('spec onclick')\">Spec html comment <em>kept</em> {{ 6 * 7 }}</p><img src=\"https://example.com/spec-remote.png\"><script>alert('spec html')</script>"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
function render(mode, path, parameters) {
    let test = ec.screen.makeTest().rootScreen(webroot).renderMode(mode)
    if (mode === "qvt") test = test.withStaticData()
    const str = test.render(path, parameters, null)
    const errors = Array.from(str.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return {status: str.status, errors, output: String(str.output || ""), json: str.jsonObject}
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        sys(() => {
            if (!ec.entity.find("moqui.resource.wiki.WikiSpace").condition("wikiSpaceId", SPACE).one())
                call("org.moqui.resource.WikiServices.create#WikiSpace", {wikiSpaceId: SPACE, description: "Spec wiki"})
            // a public address whose ${} names are filled as text: a page value, a name with none, an expression
            call("update#moqui.resource.wiki.WikiSpace", {wikiSpaceId: SPACE,
                publicPageUrl: "https://help.example.com/${pagePath}?c=${constructor}&u=${ec.user.username}"})
            call("org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: SPACE, pageName: "Page1", pageText: PAGE_TEXT})
            if (!ec.entity.find("moqui.security.UserAccount").condition("userId", WORKER).one()) {
                call("create#mantle.party.Party", {partyId: WORKER, partyTypeEnumId: "PtyPerson"})
                call("create#mantle.party.Person", {partyId: WORKER, firstName: "Spec", lastName: "Wiki"})
                call("create#moqui.security.UserAccount", {userId: WORKER, username: WORKER.toLowerCase(), partyId: WORKER,
                    currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
                call("create#moqui.security.UserGroupMember", {userGroupId: "MarbleErpWork", userId: WORKER, fromDate: 0})
            }
            const page = ec.entity.find("moqui.resource.wiki.WikiPage").condition({wikiSpaceId: SPACE, pagePath: "Page1"}).one()
            // written as rows: the comment service refuses markup, which a comment that came another way (an import) has
            if (!ec.entity.find("mantle.party.communication.WikiPageCommunicationEvent").condition("wikiPageId", page.wikiPageId).count()) {
                ec.entity.makeValue("mantle.party.communication.CommunicationEvent").setAll({communicationEventId: "SPEC_WIKI_COMMENT",
                    communicationEventTypeId: "Comment", statusId: "CeSent", fromPartyId: "EX_JOHN_DOE", entryDate: ec.user.nowTimestamp,
                    contentType: "text/plain", subject: "Spec comment", body: COMMENT}).create()
                ec.entity.makeValue("mantle.party.communication.WikiPageCommunicationEvent")
                    .setAll({wikiPageId: page.wikiPageId, communicationEventId: "SPEC_WIKI_COMMENT"}).create()
                // by somebody with one name, as who joins a public site has at first
                call("create#mantle.party.Party", {partyId: "SPEC_WIKI_ONE", partyTypeEnumId: "PtyPerson"})
                call("create#mantle.party.Person", {partyId: "SPEC_WIKI_ONE", firstName: "Rosa"})
                ec.entity.makeValue("mantle.party.communication.CommunicationEvent").setAll({communicationEventId: "SPEC_WIKI_HTML",
                    communicationEventTypeId: "Comment", statusId: "CeSent", fromPartyId: "SPEC_WIKI_ONE", entryDate: ec.user.nowTimestamp,
                    contentType: "text/html", subject: "Spec html", body: HTML_COMMENT}).create()
                ec.entity.makeValue("mantle.party.communication.WikiPageCommunicationEvent")
                    .setAll({wikiPageId: page.wikiPageId, communicationEventId: "SPEC_WIKI_HTML"}).create()
            }
        })
    }
})

feature("the wiki screen shows a page through render#WikiPage, its HTML cleaned and not a template, and ignores a request's pageLocation", {
    when() {
        const page = render("qvt", `apps/marble/Wiki/wiki/${SPACE}/Page1`, {lastStandalone: "true", pageLocation: COMPONENT_FILE})
        const NAMED = {quot: '"', lt: "<", gt: ">", amp: "&"}
        const value = (/<div v-html="([^"]*)"><\/div>/.exec(page.output) || [])[1] || '""'
        const shown = JSON.parse(value.replace(/&(\w+|#\d+|#x[0-9a-f]+);/gi, (whole, name) =>
            NAMED[name] || String.fromCharCode(Number(name.replace("#x", "0x").replace("#", "")))))
        return {...page, shown}
    },
    then({status, errors, output, shown}) {
        status == 200
        errors == ""
        !output.includes("Error rendering")
        // the page is a string of v-html and no part of the Vue template: a {{ }} is text, also after a </div> of the page
        shown.startsWith("<h1>Spec heading</h1>")
        shown.includes("{{ 6 * 7 }}")
        !output.includes("{{ 6 * 7 }}")
        shown.includes("${ec.user.username}")
        !shown.includes("spec script") && !output.includes("spec script")
        // Move or rename, on a page that is not the space's root; Restore only on an older version
        output.includes("Move or rename")
        !output.includes("Restore version")
        // a relative link resolves against the wiki screen's path of this server, not a URL with a host
        /href="\/[^"]*\/wiki\/SPECWTUI\/Page2"/.test(shown)
        !output.includes(COMPONENT_TEXT)
        // the comment's text encoded: no tag of it, and no {{ }} of it the browser's Vue would evaluate
        output.includes("Spec comment")
        output.includes("from John Doe") && output.includes("from Rosa") && !output.includes("Rosa null")
        output.includes("&lt;b&gt;tags&lt;/b&gt;")
        !output.includes("<b>tags</b>")
        !output.includes(COMMENT.replace("<b>tags</b>", "&lt;b&gt;tags&lt;/b&gt;"))
        // a BOSS comment's HTML cleaned: its markup kept, no script or event attribute, no tag shown as text, its brace a reference
        /<p>Spec html comment <em>kept<\/em> &#123;&#123; 6 \* 7 \}\}<\/p>/.test(output)
        !output.includes("spec onclick")
        // a remote image is dropped (cleanChatHtml)
        !output.includes("spec-remote.png")
        !output.includes("alert('spec html')")
        !/&lt;p[^&]*&gt;Spec html/.test(output)
        // the public link: Mantle's fill (PublicUrlPattern.js), no value for a name the page has not
        output.includes("https://help.example.com/Page1?c=&amp;u=${ec.user.username}") || output.includes("https://help.example.com/Page1?c=&u=${ec.user.username}")
    }
})

feature("the view screen renders nothing of a request's pageLocation where the page is not found", {
    when() {
        return render("html", "apps/marble/Wiki/ViewWikiPage/NOSPACE/Page1", {pageLocation: COMPONENT_FILE})
    },
    then({errors, output}) {
        errors.includes("Space not found")
        !output.includes(COMPONENT_TEXT)
        !output.includes("Error rendering")
    }
})

feature("a markdown page reaches the terminal as a markdown node with its id and the page's text", {
    when() {
        const {status, errors, json} = render("tui", `apps/marble/Wiki/wiki/${SPACE}/Page1`, {})
        const nodes = []
        const walk = node => {
            if (!node || typeof node !== "object") return
            if (node.t === "markdown") nodes.push(node)
            for (const child of Array.from(node.c || [])) walk(child)
        }
        walk(json)
        return {status, errors, nodes, text: JSON.stringify(json)}
    },
    then({status, errors, nodes, text}) {
        status == 200
        errors == ""
        nodes.length == 1
        nodes[0].id == "WikiPageText"
        // the page's own text, its script element cleaned out
        nodes[0].text == PAGE_TEXT.replace("<script>alert('spec script')</script>", "")
        !nodes[0].text.includes("<script")
        // a BOSS comment's HTML is its text in the terminal
        text.includes("Spec html comment kept")
        !text.includes("<p>Spec html")
        !text.includes("alert('spec html')")
    }
})

feature("creating a page with spaces redirects to its screen path", {
    when() {
        signIn(WORKER.toLowerCase())
        const result = ec.screen.makeTest().rootScreen(webroot).render(
            "apps/marble/Wiki/EditWikiPage/updatePage",
            {wikiSpaceId: SPACE, parentPath: SPACE, isCreate: "true", wikiType: "md",
                pageName: "Spec page with spaces", pageText: "Spec page text"},
            "post"
        )
        const target = String(result.header("Location") || "")
        const errors = Array.from(result.errorMessages || [])
        ec.message.clearErrors()
        return {target, errors}
    },
    then({target, errors}) {
        errors.length == 0
        target.includes(`/wiki/${SPACE}/Spec%20page%20with%20spaces`)
    }
})

feature("Move or rename renames a page, Restore version writes an old text back", {
    when() {
        const versions = sys(() => {
            const first = call("org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: SPACE, pageName: "MoveMe", pageText: "spec first text"})
            call("org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: SPACE, pageName: "MoveMe", pageText: "spec second text"})
            return first
        })
        const wikiPageId = sys(() => ec.entity.find("moqui.resource.wiki.WikiPage").condition({wikiSpaceId: SPACE, pagePath: "MoveMe"}).one().wikiPageId)
        signIn(WORKER.toLowerCase())
        const wasDisabled = ec.artifactExecution.authzDisabled()
        ec.artifactExecution.enableAuthz()
        const post = (transition, parameters) => {
            const out = ec.screen.makeTest().rootScreen(webroot).render(`apps/marble/Wiki/wiki/${transition}`, parameters, "post")
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            return errors
        }
        try {
            const renamed = post("movePage", {wikiPageId, toWikiSpaceId: SPACE, toPageName: "Renamed", versionNote: "spec rename"})
            const afterRename = sys(() => ec.entity.find("moqui.resource.wiki.WikiPage").condition("wikiPageId", wikiPageId).useCache(false).one())
            const restored = post("restoreVersion", {wikiPageId, versionName: versions.versionName})
            const text = sys(() => call("org.moqui.resource.WikiServices.get#WikiPageInfo", {wikiPageId}).pageReference.getText())
            return {renamed,
                afterRename: afterRename.wikiSpaceId + "/" + afterRename.pagePath, restored, text}
        } finally {
            if (wasDisabled) ec.artifactExecution.disableAuthz()
            signIn("john.doe")
        }
    },
    then({renamed, afterRename, restored, text}) {
        renamed == ""
        afterRename == SPACE + "/Renamed"
        restored == ""
        text == "spec first text"
    }
})

// The blog screens (Wiki/WikiBlogs.xml, EditWikiBlog.xml): a post of a page the user may change, its text and its category
feature("a Work user makes a blog post of a page, changes it and gives it a category", {
    when() {
        const wikiPageId = sys(() => {
            if (!ec.entity.find("moqui.resource.wiki.WikiPageCategory").condition("wikiPageCategoryId", "SPEC_WIKI_CAT").one())
                call("create#moqui.resource.wiki.WikiPageCategory", {wikiPageCategoryId: "SPEC_WIKI_CAT", categoryName: "Spec news"})
            return ec.entity.find("moqui.resource.wiki.WikiPage").condition({wikiSpaceId: SPACE, pagePath: "Page1"}).one().wikiPageId
        })
        const post = () => sys(() => ec.entity.find("moqui.resource.wiki.WikiBlog").condition("wikiPageId", wikiPageId).useCache(false).one())
        const categories = wikiBlogId => sys(() => ec.entity.find("moqui.resource.wiki.WikiBlogCategory").condition({wikiBlogId}).count())
        signIn(WORKER.toLowerCase())
        const wasDisabled = ec.artifactExecution.authzDisabled()
        ec.artifactExecution.enableAuthz()
        const send = (path, parameters, method = "post") => {
            const out = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/Wiki/" + path, parameters, method)
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            return {errors, output: String(out.output || "")}
        }
        try {
            const made = send("WikiBlogs/createBlog", {wikiSpaceId: SPACE, wikiPageId, title: "Spec blog", summary: "Spec summary"}).errors
            const {wikiBlogId} = post() || {}
            const list = send("WikiBlogs", {}, "get")
            const changed = send("EditWikiBlog/updateBlog", {wikiBlogId, title: "Spec blog two", wikiPageId}).errors
            const added = send("EditWikiBlog/addCategory", {wikiBlogId, wikiPageCategoryId: "SPEC_WIKI_CAT"}).errors
            const withCategory = categories(wikiBlogId)
            const removed = send("EditWikiBlog/removeCategory", {wikiBlogId, wikiPageCategoryId: "SPEC_WIKI_CAT"}).errors
            return {made, list, changed, title: post()?.title, added, withCategory, removed, without: categories(wikiBlogId)}
        } finally {
            if (wasDisabled) ec.artifactExecution.disableAuthz()
            signIn("john.doe")
        }
    },
    then({made, list, changed, title, added, withCategory, removed, without}) {
        made == ""
        list.errors == ""
        list.output.includes("Spec blog")
        changed == ""
        title == "Spec blog two"
        added == "" && withCategory == 1
        removed == "" && without == 0
    }
})

// a page at the space's root has the space id for its parent: the parent choices answer that key with Root Page, also when
// nothing else matches it, so the edit form's parent is a real choice (plan/ui-review-work.md WRK-UI-001)
feature("the parent choices answer the space's key with Root Page", {
    when() {
        const out = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .render("apps/marble/Wiki/wiki/getSpacePages", {wikiSpaceId: SPACE, term: SPACE, includeRoot: "true", valueUsePath: "true"}, null)
        ec.message.clearErrors()
        return {options: JSON.parse(String(out.output || "{}")).options ?? []}
    },
    then({options}) {
        options.some(option => option.value == SPACE && option.label == "Root Page")
    }
})
