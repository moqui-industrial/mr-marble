// A record screen in a list's Peek pane (MR-Upgrade §5.3, docs/ui/Qvt-Client.md "Peek"): asked with peek=true, Order Detail
// renders without its side boxes (promo codes, status history, notes, attachments, emails) and keeps its header, its lines
// and the customer's notes, a warning box a shipper must not miss,
// and its context line names the order with the other party for the shell (§5.2), and its status bar has the keys of its moves
// (Place P on this open order with nothing to warn of; the Place button it replaced is gone). One qvt render.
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
        // an address, a method and a line of no amount, so Place has no warnings (nothing to pay) and is the status bar's move; no tax
        // calculated (the address has no geo)
        make("mantle.party.contact.ContactMech", {contactMechId: "SPEC_PEEK_ADDR", contactMechTypeEnumId: "CmtPostalAddress"})
        make("mantle.party.contact.PostalAddress", {contactMechId: "SPEC_PEEK_ADDR", address1: "1 Peek St", city: "Peekville"})
        make("mantle.order.OrderPart", {
            orderId: ORDER,
            orderPartSeqId: "01",
            statusId: "OrderOpen",
            vendorPartyId: "ORG_ZIZI_RETAIL",
            customerPartyId: CUSTOMER,
            postalContactMechId: "SPEC_PEEK_ADDR",
            shipmentMethodEnumId: "ShMthGround",
            disableTaxCalc: "Y"
        })
        make("mantle.order.OrderItem", {
            orderId: ORDER,
            orderItemSeqId: "01",
            orderPartSeqId: "01",
            itemTypeEnumId: "ItemProduct",
            itemDescription: "PEEKSPEC line",
            quantity: 2,
            unitAmount: 0
        })
        ec.resource.script("component://mr-mantle/service/mantle/record/RecordNotes.js").create("mantle.order.OrderHeader", ORDER, {body: "PEEKSPEC note", audienceEnumId: "RecInternal"})
        ec.resource.script("component://mr-mantle/service/mantle/record/RecordNotes.js").create("mantle.party.Party", CUSTOMER, {body:"PEEKSPEC hold all orders"})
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
        // round 2: the status bar moves and keys Place, Approve and Sent; no keyed Place button beside it
        output.includes('shortcuts="OrderPlaced:P, OrderApproved:a, OrderSent:S"') && output.includes("/changeOrderStatus")
        !output.includes("/placeOrder")
        // Place does not ask (§5.1: Place Warnings is its guard)
        output.includes(':confirm="false"')
        !output.includes("PEEKSPEC note")
        !output.includes("Order Notes")
        !output.includes("Status History")
        !output.includes("Promo Codes")
        !output.includes("Email Messages")
        !output.includes("Attachments")
    }
})
