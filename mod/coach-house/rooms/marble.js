// What the coach house says, Marble's building in the town of mr-three (mod.json beside this). mr-three alone reads this file, by the name of the app, so nothing
// here or in service/marble/WorldServices.xml asks for mr-three (its docs/Mods.md has the format). A queue is there only for who has it in Find Order too:
// somebody who only buys is not told that there are sales to approve, not even that such a pile exists.
const {sharedWithUser} = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const LIST = "marble/Order/FindOrder"
const pile = (key, formListFindId) => ({
    screen: LIST,
    isFor: () => sharedWithUser(formListFindId),
    readings: [{key, kind: "stack"}]
})

const sources = {
    "marble.room.salesToApprove": pile("salesToApprove", "MARBLE_ORD_APPROVE"),
    "marble.room.salesToShip": pile("salesToShip", "MARBLE_ORD_SHIP"),
    "marble.room.purchasesToApprove": pile("purchasesToApprove", "MARBLE_PO_APPROVE"),
    "marble.room.purchasesLate": pile("purchasesLate", "MARBLE_PO_LATE"),
    "marble.room.held": pile("held", "MARBLE_ORD_HELD")
}
const words = {
    salesToApprove: [
        "Sales to approve",
        "No sales order waits for approval",
        "1 sales order waits for approval",
        "${count} sales orders wait for approval"
    ],
    salesToShip: [
        "To ship",
        "No sales order waits to be shipped",
        "1 sales order waits to be shipped",
        "${count} sales orders wait to be shipped"
    ],
    purchasesToApprove: [
        "Purchases to approve",
        "No purchase order waits for approval",
        "1 purchase order waits for approval",
        "${count} purchase orders wait for approval"
    ],
    purchasesLate: [
        "Late deliveries",
        "No purchase order is late",
        "1 purchase order is late",
        "${count} purchase orders are late"
    ],
    held: ["Held", "No order is held", "1 order is held", "${count} orders are held"]
}

;({sources, words})
