// A screen's help documents (ScreenDocument rows in data/SimpleScreensDocumentData.xml): Find Order lists Mantle's order
// references in its menu data with their titles, for the header's help button, and its screenDoc transition renders
// one from mr-mantle's docs/screen as HTML. No screen render: the menu data and the transition only.
// Run: ./moq test mr-mantle mr-marble --spec ScreenDocuments
const webroot = "component://webroot/screen/webroot.xml"

function get(path, parameters) {
    const str = ec.screen.makeTest().rootScreen(webroot).render(path, parameters || {}, null)
    ec.message.clearErrors()
    return {status: str.status, output: String(str.output || "")}
}

spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("Find Order's menu data lists its two documents, and screenDoc renders the order statuses as HTML", {
    when() {
        const menu = JSON.parse(get("menuData/apps/marble/Order/FindOrder").output)
        const last = menu[menu.length - 1]
        return {docs: last.screenDocList || [], doc: get("apps/marble/Order/FindOrder/screenDoc", {docIndex: "110"}),
            missing: get("apps/marble/Order/FindOrder/screenDoc", {docIndex: "999"})}
    },
    then({docs, doc, missing}) {
        docs.map((d) => d.title) == ["Order Roles and Parts", "Order Statuses"]
        docs.map((d) => d.index) == [100, 110]
        doc.status == 200
        doc.output.includes("<h2") && doc.output.includes("Order Status Reference") && doc.output.includes("Quote Requested")
        missing.status == 404
    },
})
