// The lead task "receive a purchase order" in the browser client (plan/MR-Upgrade.md §7 phase 3, §8): the MarbleErpStock user
// of ReceivePurchaseWalk (its fixture, which leaves the approved order "SPEC_RPW browser walk" of four) opens Receive Purchase,
// starts the receipt with Enter, lands on Shipment Detail with the cursor in the entry row's product, receives two, finds the
// cursor back on the product (the entry loop), receives the other two, and receives nothing more: the line shows none due.
// Page problems (uncaught exceptions, console errors, failed responses) fail it. A browser walk, so an acceptance test.
// Run: ./moq accept mr-marble --spec ReceivePurchaseBrowser
const user = params.user ?? "john.doe"
const password = params.password ?? "moqui"
const STOCK = "spec_rpw_stock"
const PRODUCT = "SPEC_RPW_P1"

spec({
    setupSpec() {
        login(user, password)
    }
})

// the walk's order, read over Mantle's REST API as the suite's user
const orderOf = name =>
    http
        .get("/rest/s1/mantle/orders", {params: {customerPartyId: "SPEC_RPW_ORG", pageSize: 20}, accept: "json", expect: [200]})
        .json()
        .find(order => order.orderName === name)

feature("a stock user receives a purchase order in the browser: Enter starts the receipt, each line returns to the product", {
    expect() {
        const order = orderOf("SPEC_RPW browser walk")
        order != null
        const page = browser.newPage({user: STOCK, password})
        // the shell's calls and avatar, BOSS's screens, which a Marble user is not granted
        page.allowProblems(/activeCalls|userPhoto/)
        page.goto(`/qapps/marble/Shipment/ReceivePurchase?orderId=${order.orderId}&orderPartSeqId=01`).status == 200
        page.getByText("Receiving walk widget").first().waitFor()
        page.getByRole("button", {name: "Start receipt"}).first().click()
        page.waitForURL(/\/Shipment\/ShipmentDetail/)
        // the entry row has the focus: type the product, the quantity, Enter
        page.waitFor(() => document.activeElement?.name === "receiveProductId")
        page.keyboard.type(PRODUCT)
        page.fill('input[name="quantityAccepted"]', "2")
        page.locator('input[name="quantityAccepted"]').press("Enter")
        page.getByText(/Received 2 of SPEC_RPW_P1/)
            .first()
            .waitFor()
        // the loop: the cursor is back on the product for the next line
        page.waitFor(() => document.activeElement?.name === "receiveProductId" && !document.activeElement.value)
        page.keyboard.type(PRODUCT)
        page.fill('input[name="quantityAccepted"]', "2")
        page.locator('input[name="quantityAccepted"]').press("Enter")
        page.getByText(/Received 2 of SPEC_RPW_P1.*0 still due/)
            .first()
            .waitFor()
        page.problems().length == 0
    }
})
