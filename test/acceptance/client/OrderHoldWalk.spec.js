// The lead task "hold and release" in the browser (MR-Upgrade §7 phase 3; plan/impl-orders.md): a MarbleErpSell user opens a placed
// sale, presses h for Hold, gives the reason and holds it; the open hold shows in its box; r for Release, a comment, and the
// order is placed again; it is then approved by its key a, past the warnings its confirmation lists. A MarbleErpBuy user holds and releases a placed purchase order the same way.
// The fixtures are OrderLeadTaskFixtures (the suite's server). An acceptance walk: a complete scenario in Chromium.
// Run: ./moq accept mr-marble --spec OrderHoldWalk
const pages = {}
spec({
    setupSpec() {
        for (const user of ["odw.sell", "odw.buy"]) {
            const page = browser.newPage({user, password: "moqui", timeout: 30})
            // the shell's avatar and call dock, which a Marble user's groups do not open
            page.allowProblems(/userPhoto|Calls\/activeCalls/)
            pages[user] = page
        }
    }
})
// the band of the record (§5.4): kind, id, status, parties, total, revision
const band = page => page.evaluate(() => (document.querySelector("#OrderBand") || {}).innerText || "")
function waitForBand(page, text) {
    page.waitFor(text => ((document.querySelector("#OrderBand") || {}).innerText || "").includes(text), {arg: text, timeout: 30})
}
// a key pressed on the page, once the dialog before it is gone, with the focus out of any field
function key(page, letter) {
    page.waitFor(() => !document.querySelector(".q-dialog"))
    page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur())
    page.keyboard.press(letter)
}
// the open dialog's field by its label, and its button by its text
const dialogField = (page, label) => page.locator(".q-dialog").getByLabel(label).first()
const dialogButton = (page, text) => page.locator(".q-dialog").getByRole("button", {name: text}).last()
// the in-app confirmation (Approve with approval warnings asks before it posts): Confirm each one that opens
function confirmDialogs(page) {
    page.evaluate(() => {
        if (!window.walkConfirmations) {
            window.walkConfirmations = new MutationObserver(() => {
                for (const button of document.querySelectorAll(".q-dialog-plugin button")) {
                    if (!/^(Confirm|OK|Yes)$/.test(button.innerText.trim()) || button.dataset.walkConfirmed) continue
                    button.dataset.walkConfirmed = "Y"
                    button.click()
                }
            })
            window.walkConfirmations.observe(document.body, {childList: true, subtree: true})
        }
        return true
    }) == true
}
// hold with a reason, then release with a comment: the band's status after each
function holdAndRelease(page, orderId) {
    page.goto("/qapps/marble/Order/OrderDetail?orderId=" + orderId).status == 200
    waitForBand(page, orderId)
    key(page, "h")
    dialogField(page, "Reason").fill("Walk: customer asked to wait")
    dialogButton(page, /^Hold/).click()
    waitForBand(page, "Held")
    page.waitFor(() => document.body.innerText.includes("Holds (1)"), {timeout: 30})
    const held = {band: band(page), box: page.text().includes("Walk: customer asked to wait")}
    key(page, "r")
    dialogField(page, "Comment").fill("Walk: customer is ready")
    dialogButton(page, /^Release/).click()
    waitForBand(page, "Placed")
    return {held, released: band(page), holdsLeft: page.text().includes("Holds (1)")}
}

feature("a Sell user holds a placed sale with a reason, releases it with a comment, by their keys, and approves it", {
    when() {
        const page = pages["odw.sell"]
        const walked = holdAndRelease(page, "ODW_HOLD_SO")
        // the order has approval warnings (no payment, no address): Approve (its key) asks with them, and Yes approves
        confirmDialogs(page)
        key(page, "a")
        waitForBand(page, "Approved")
        return Object.assign(walked, {approved: band(page), problems: page.takeProblems().join("; ")})
    },
    then({held, released, holdsLeft, approved, problems}) {
        held.band.includes("SO ODW_HOLD_SO") && held.band.includes("Held") && held.box
        released.includes("Placed") && !holdsLeft
        approved.includes("Approved")
        problems == ""
    }
})

feature("a Buy user holds a placed purchase order and releases it", {
    when() {
        const page = pages["odw.buy"]
        return Object.assign(holdAndRelease(page, "ODW_HOLD_PO"), {problems: page.takeProblems().join("; ")})
    },
    then({held, released, holdsLeft, problems}) {
        held.band.includes("PO ODW_HOLD_PO") && held.box
        released.includes("Placed") && !holdsLeft
        problems == ""
    }
})
