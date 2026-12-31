// The lead task "change an order" in the browser (MR-Upgrade D2, §5.4, §7 phase 3; plan/impl-orders.md). Directly where Mantle allows
// it: a MarbleErpSell user adds a line to a placed sale on the entry row, at an entered price with its reason. (The cursor is not
// put back on the product after the page comes back: neither client applies focus-field after a submit; plan/impl-orders.md.) By a proposal where the direct edit is closed: on an approved sale the user presses m (Propose change),
// proposes a new price of a line, a second Sell user approves it in the same dialog, and the first applies it from the preview;
// the line has the new price. The fixtures are OrderLeadTaskFixtures (the suite's server). An acceptance walk in Chromium.
// Run: ./moq accept mr-marble --spec OrderChangeWalk
const pages = {}
spec({
    setupSpec() {
        for (const user of ["odw.sell", "odw.approver"]) {
            const page = browser.newPage({user, password: "moqui", timeout: 30})
            // the shell's avatar and call dock, which a Marble user's groups do not open
            page.allowProblems(/userPhoto|Calls\/activeCalls/)
            pages[user] = page
        }
    }
})
const bodyText = page => page.evaluate(() => document.body.innerText)
function waitForText(page, text) {
    page.waitFor(text => document.body.innerText.includes(text), {arg: text, timeout: 30})
}
function key(page, letter) {
    page.waitFor(() => !document.querySelector(".q-dialog"))
    page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur())
    page.keyboard.press(letter)
}
// a drop-down's choice by its text: the field opened (the last of its label in the scope: the entry row is after the lines),
// the text typed when it searches, the option clicked once the menu lists it
function choose(scope, page, label, text, search) {
    page.settle()
    scope.getByLabel(label).last().click()
    if (search) page.keyboard.type(search)
    page.waitFor(text => Array.from(document.querySelectorAll(".q-menu .q-item")).some(item => item.innerText.includes(text)), {
        arg: text,
        timeout: 30
    })
    page.locator(".q-menu .q-item").getByText(text).first().click()
    page.settle()
}
const dialog = page => page.locator(".q-dialog")

feature("a Sell user adds a line to a placed sale on the entry row, at a price with its reason", {
    when() {
        const page = pages["odw.sell"]
        page.goto("/qapps/marble/Order/OrderDetail?orderId=ODW_EDIT_SO").status == 200
        waitForText(page, "Order ODW_EDIT_SO")
        choose(page, page, "Product", "ODW_SERVICE_ADD", "ODW_SERVICE_ADD")
        page.getByLabel("Quantity").last().fill("3")
        page.getByLabel("Price", {exact: true}).last().fill("40")
        page.getByLabel("Price Reason").last().fill("Browser walk quoted")
        page.getByRole("button", {name: /^Add$/}).last().click()
        // the line's price source is in a column the lines' list leaves out at this width: its +n control shows it
        page.waitFor(() => document.body.innerHTML.includes("Browser walk quoted"), {timeout: 30})
        page.settle()
        if (page.locator(".m-cols-more").count() > 0) page.locator(".m-cols-more").first().click()
        waitForText(page, "entered: Browser walk quoted")
        return {text: bodyText(page), problems: page.takeProblems().join("; ")}
    },
    then({text, problems}) {
        text.includes("$120.00") && text.includes("entered: Browser walk quoted")
        problems == ""
    }
})

feature("an approved sale changes by a proposal: proposed, approved by another Sell user, applied with the new price", {
    when() {
        const seller = pages["odw.sell"]
        seller.goto("/qapps/marble/Order/OrderDetail?orderId=ODW_CHANGE_SO").status == 200
        waitForText(seller, "Order ODW_CHANGE_SO")
        key(seller, "m")
        waitForText(seller, "Propose")
        choose(dialog(seller), seller, "Change", "Price of a line")
        choose(dialog(seller), seller, "Line", "01:")
        dialog(seller).getByLabel("New price").first().fill("45")
        dialog(seller).getByLabel("Reason").first().fill("Browser walk discount")
        dialog(seller)
            .getByRole("button", {name: /^Propose$/})
            .click()
        waitForText(seller, "Another approver decides")
        const changeRequestId = (/Change (\w+) · Price/.exec(bodyText(seller)) || [])[1] || ""
        const changePath = "/qapps/marble/Order/OrderDetail?orderId=ODW_CHANGE_SO&changeRequestId=" + changeRequestId
        const approver = pages["odw.approver"]
        approver.goto(changePath).status == 200
        waitForText(approver, "Order ODW_CHANGE_SO")
        key(approver, "m")
        waitForText(approver, "Approve change")
        dialog(approver)
            .getByRole("button", {name: /^Approve change$/})
            .click()
        approver.settle()
        seller.goto(changePath).status == 200
        waitForText(seller, "Order ODW_CHANGE_SO")
        key(seller, "m")
        waitForText(seller, "Apply change")
        dialog(seller)
            .getByRole("button", {name: /^Apply change$/})
            .click()
        waitForText(seller, "$90.00")
        return {
            changeRequestId,
            text: bodyText(seller),
            problems: seller.takeProblems().join("; ") + approver.takeProblems().join("; ")
        }
    },
    then({changeRequestId, text, problems}) {
        changeRequestId != ""
        text.includes("$45.00") && text.includes("$90.00")
        problems == ""
    }
})
