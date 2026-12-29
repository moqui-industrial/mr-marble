// The coach house, Marble's building in the town of mr-three (mod/coach-house): what it says is Find Order's own queues, each to who has it there and to
// nobody else, and what its files name is there. Nothing of it asks for mr-three, which this component does not depend on.
const MOD = "component://mr-marble/mod/coach-house/"
const json = path => JSON.parse(ec.resource.getLocationReference(MOD + path).getText())
const call = (name, parameters) =>
    ec.service
        .sync()
        .name("org.moqui.ui.ShellServices." + name)
        .parameters({hook: "world-source", ...parameters})
        .disableAuthz()
        .call()
const sources = () =>
    Array.from(call("get#Providers", {})?.providerList || [], ({sourceId}) => sourceId).filter(id => id.startsWith("marble."))
const readingsOf = sourceId => Array.from(call("call#Providers", {sourceId})?.results?.[0]?.readings || [])

/** What somebody is told: at the door, in the room, and what the room as mr-three makes it would name to them. */
function toldTo(username) {
    login(username)
    try {
        const {sources: rooms} = ec.resource.script(MOD + "rooms/marble.js"),
            inRoom = sources().filter(id => id.includes(".room."))
        return {
            door: readingsOf("marble.door.orders").map(({key}) => key),
            room: inRoom.flatMap(readingsOf).map(({key}) => key),
            named: inRoom.filter(id => rooms[id].isFor()).flatMap(id => rooms[id].readings.map(({key}) => key))
        }
    } finally {
        login("john.doe")
    }
}

spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("who only buys is told of no sale, who only sells of no purchase, and who does neither of nothing", {
    when() {
        return {buys: toldTo("marble.buy"), sells: toldTo("marble.sell"), stocks: toldTo("marble.stock")}
    },
    then({buys, sells, stocks}) {
        const bought = ["purchasesToApprove", "purchasesLate"],
            sold = ["salesToApprove", "salesToShip"]
        assert.deepEqual(buys, {door: bought, room: [...bought, "held"], named: [...bought, "held"]})
        assert.deepEqual(sells, {door: ["salesToApprove"], room: [...sold, "held"], named: [...sold, "held"]})
        assert.deepEqual(stocks, {door: [], room: [], named: []})
    }
})

feature("a reading has the number that Find Order has at the queue it leads to", {
    expect() {
        const {queueLinks} = ec.resource.script("component://mr-marble/template/order/OrderQueues.js"),
            // as Marble's own page asks for them
            links = ec.artifactExecution.runAsUser("component://mr-marble/screen/marble.xml", () => queueLinks(null)),
            counts = Object.fromEntries(links.map(({id, count}) => [id, count])),
            readings = readingsOf("marble.door.orders")
        assert.equal(readings.length, 3)
        for (const {value, state, screen, parameters} of readings) {
            assert.equal(value, counts[parameters.formListFindId])
            assert.equal(state, value ? "ok" : "zero")
            assert.equal(ec.screen.pathTarget("", "apps/" + screen), "screen")
        }
    }
})

feature("what the files of the mod name is there", {
    expect() {
        const {houses, app} = json("mod.json"),
            room = json("world/coachhouse.json"),
            {sources: rooms, words} = ec.resource.script(MOD + "rooms/marble.js"),
            keys = Object.values(rooms).flatMap(({readings}) => readings.map(({key}) => key))
        assert.deepEqual([room.space, room.of, app], [houses[0].id, "marble", "marble"])
        assert.deepEqual(
            Object.keys(rooms),
            sources().filter(id => id.includes(".room."))
        )
        assert.deepEqual(room.decorations.map(({reading}) => reading).sort(), keys.slice().sort())
        assert.deepEqual(Object.keys(words).sort(), keys.slice().sort())
        assert.deepEqual(room.stations.flatMap(({screens}) => screens).filter(path => ec.screen.pathTarget("", `apps/marble/${path}`) !== "screen"), []) // prettier-ignore
    }
})
