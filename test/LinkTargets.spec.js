// A link of a Marble screen names a screen or a transition that is there, in Marble's own mount, in My Account and in the handheld
// warehouse, which an organization that uses handhelds mounts itself (README.md). One that names nothing is drawn disabled, and a
// drop-down of it has no choices. The reader is the framework's, test/LinkReader.js there; the control is a mount without the
// screens it links to.
// Run: ./moq test mr-marble --spec LinkTargets
const {unresolved} = ec.resource.script("component://framework/test/LinkReader.js")
const SCREEN = "component://mr-marble/screen/"
const MOUNTS = {
    marble: SCREEN + "marble.xml",
    my: SCREEN + "MyAccount.xml",
    hhwh: SCREEN + "BasicHandheld/Warehouse.xml",
    system: "component://tools/screen/System.xml"
}
const KNOWN = {
    // shown inside the page of the request or the task (include-screen), whose subscreens and transitions these are
    [SCREEN + "SimpleScreens/Request/EditRequest/RequestCommentNested.xml"]: ["RequestCommentReply", "RequestCommentUpdate"],
    [SCREEN + "SimpleScreens/Task/TaskSummary/TaskCommentNested.xml"]: ["TaskCommentReply", "TaskCommentUpdate", "deleteComment"],
    // drawn disabled on purpose, with why as its tooltip
    [SCREEN + "SimpleScreens/Accounting/Payment/BulkPaymentCheck.xml"]: ["invalid"]
}
// the screens of the desk that the handheld takes in link to the desk's records, which it does not have
const DESK_ONLY = ["SimpleScreens/Asset/Asset/MoveAsset.xml", "SimpleScreens/Asset/Container/MoveContainer.xml", "SimpleScreens/Shipping/PackShipment/"]

feature("every link of Marble's screens names a screen or a transition, and every form sends the record its page is of", {
    when() {
        const {count, unresolved: marble, unsent} = unresolved(MOUNTS, SCREEN, KNOWN)
        const alone = unresolved({hhwh: MOUNTS.hhwh}, SCREEN, KNOWN).unresolved
        return {
            count,
            marble,
            unsent,
            handheld: alone.filter(line => !DESK_ONLY.some(desk => line.startsWith(SCREEN + desk))),
            desk: alone.filter(line => line.includes("PackSummary.xml: //${appRoot}/Order/OrderDetail")).length
        }
    },
    then({count, marble, unsent, handheld, desk}) {
        count > 2500
        marble.join("\n") == ""
        unsent.join("\n") == ""
        handheld.join("\n") == ""
        // the control
        desk == 1
    }
})

feature("every link that Marble adds to a notice names a page, and a parameter that the page takes", {
    when() {
        const names = ["orderId", "invoiceId", "paymentId", "returnId", "requestId", "workEffortId", "supplierPartyId", "organizationPartyId", "facilityId", "shipmentId"]
        const message = Object.assign(Object.fromEntries(names.map(name => [name, "X 1"])), {
            sourceEntityName: "mantle.order.OrderHeader",
            sourceId: "X 1"
        })
        const wrong = []
        const links = Array.from(ec.entity.find("moqui.security.user.NotificationTopicLink").disableAuthz().list()).filter(row =>
            row.topicLinkId.startsWith("MARBLE")
        )
        for (const {topic, linkTemplate} of links) {
            const link = ec.resource.expandNoL10n(linkTemplate, "", message)
            const [, app, path, query] = /^\/qapps\/(marble|my)\/([^?]+)(?:\?(.+))?$/.exec(link) || []
            const page = SCREEN + (app === "my" ? "MyAccount/" : "SimpleScreens/") + path + ".xml"
            const text = path && ec.resource.getLocationReference(page).getExists() ? ec.resource.getLocationText(page, false) : ""
            // a notice about the user's own sign-in opens their account page, which takes nothing
            if (topic.startsWith("Account")) {
                if (link !== "/qapps/my/User/Account" || !text) wrong.push(`${topic}: ${link}`)
                continue
            }
            const taken = (query || "").split("&").map(pair => pair.split("="))
            if (!taken.every(([name, value]) => text.includes(`<parameter name="${name}"`) && value === "X%201")) wrong.push(`${topic}: ${link}`)
        }
        // a payment that a gateway has and that was never saved has no page
        const foundLate = links.find(row => row.topic === "PaymentFoundLate").linkTemplate
        const unsaved = ec.resource.expandNoL10n(foundLate, "", Object.assign({unsaved: true}, message))
        return {count: links.length, wrong, unsaved}
    },
    then({count, wrong, unsaved}) {
        count > 40
        wrong.join("\n") == ""
        unsaved == ""
    }
})
