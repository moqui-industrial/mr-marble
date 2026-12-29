// Find Order's queues as readings of the town of mr-three (service/marble/WorldServices.xml): each is counted as its link above the list counts it, by the
// same saved find and with the user's rights, and only where the saved find is shared with the user. CC0 plus patent grant.
const {QUEUES, queueCount} = ec.resource.script("component://mr-marble/template/order/OrderQueues.js"),
    {queueLinks} = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const PAGE = "marble/Order/FindOrder"
// what a queue is called at the door of a house, where no list is around it that says which orders these are
const LABELS = {
    MARBLE_ORD_APPROVE: "Sales to approve",
    MARBLE_ORD_SHIP: "Sales to ship",
    MARBLE_ORD_HELD: "Orders held",
    MARBLE_PO_APPROVE: "Purchases to approve",
    MARBLE_PO_LATE: "Purchases late"
}

/** A queue as a reading, in none or one: none where it is not the user's. The key is the room's (mod/coach-house/rooms/marble.js). A queue that cannot be
 *  counted is a reading that failed, and the others are there. */
function readingOf({id, key}) {
    const reading = {
        key,
        kind: "stack",
        label: ec.l10n.localize(LABELS[id]),
        unit: "count",
        screen: PAGE,
        path: PAGE,
        parameters: {formListFindId: id}
    }
    try {
        const [link] = queueLinks(
            QUEUES.filter(queue => queue.id === id),
            null,
            queueCount,
            {cacheName: "World." + id}
        )
        return link ? [{...reading, state: link.count ? "ok" : "zero", value: link.count}] : []
    } catch (error) {
        ec.logger.error(`The queue ${id} was not counted for the town: ${error.message}`)
        ec.message.clearErrors()
        return [{...reading, state: "failed", value: null}]
    }
}
/** What a source answers; queues are {id, key}. */
function read(queues) {
    // whose orders the user sees is by their organizations, as Marble's root screen sets them up before any of its pages
    ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call()
    return {readings: queues.flatMap(readingOf), refreshSeconds: 60}
}

;({read})
