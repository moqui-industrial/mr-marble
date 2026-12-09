// A record screen in a list's Peek pane (MR-Upgrade §5.3, docs/ui/Qvt-Client.md "Peek"): asked with peek=true, Order Detail
// renders without its side boxes (promo codes, status history, notes, attachments, emails) and keeps its header, its lines
// and the customer's notes, a warning box a shipper must not miss,
// and its context line names the order with the other party for the shell (§5.2). One qvt render.
// Run: ./moq test mr-marble --spec RecordPeek
const webroot = "component://webroot/screen/webroot.xml"
const ORDER = "SPEC_PEEK_SO"
const CUSTOMER = "SPEC_PEEK_CUST"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )

spec({
    setupSpec() {
        login("john.doe")
        make("mantle.party.Party", {partyId: CUSTOMER, pseudoId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Peek Spec Buyer"})
        make("mantle.order.OrderHeader", {
            orderId: ORDER,
            orderName: "Peek spec order",
            statusId: "OrderOpen",
            currencyUomId: "USD",
            entryDate: ec.user.nowTimestamp
        })
        make("mantle.order.OrderPart", {
            orderId: ORDER,
            orderPartSeqId: "01",
            statusId: "OrderOpen",
            vendorPartyId: "ORG_ZIZI_RETAIL",
            customerPartyId: CUSTOMER
        })
        make("mantle.order.OrderItem", {
            orderId: ORDER,
            orderItemSeqId: "01",
            orderPartSeqId: "01",
            itemTypeEnumId: "ItemProduct",
            itemDescription: "PEEKSPEC line",
            quantity: 2,
            unitAmount: 3
        })
        make("mantle.order.OrderNote", {orderId: ORDER, noteDate: ec.user.nowTimestamp, noteText: "PEEKSPEC note"})
        make("mantle.party.PartyNote", {partyId: CUSTOMER, noteDate: ec.user.nowTimestamp, noteText: "PEEKSPEC hold all orders"})
    }
})

feature("Order Detail with peek=true has its header, lines, customer notes and context, and none of its side boxes", {
    when() {
        const out = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .renderMode("qvt")
            .render("apps/marble/Order/OrderDetail", {orderId: ORDER, peek: "true", lastStandalone: "true"}, null)
        const errors = Array.from(out.errorMessages || []).join(" | ")
        ec.message.clearErrors()
        return {status: out.status, errors, output: String(out.output || "")}
    },
    then({status, errors, output}) {
        status == 200 && errors == ""
        output.includes("PEEKSPEC line")
        output.includes("HeaderForm")
        output.includes('<m-screen-context record-entity="mantle.order.OrderHeader" record-id="' + ORDER + '"')
        output.includes("Order " + ORDER + ": Peek spec order · " + CUSTOMER + ": Peek Spec Buyer")
        output.includes("PEEKSPEC hold all orders")
        !output.includes("PEEKSPEC note")
        !output.includes("Order Notes")
        !output.includes("Status History")
        !output.includes("Promo Codes")
        !output.includes("Email Messages")
        !output.includes("Attachments")
    }
})
