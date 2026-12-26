// The lead task "enter and approve a bill" (plan/MR-Upgrade.md §7 phase 3; plan/impl-money.md), as Marble ERP Money users of
// the walks' organization (acceptance/MoneyWalkData): the clerk enters the supplier's bill in Edit Invoice's New bill dialog
// (Mantle's import#Bill), lands on the new bill, is refused the same supplier reference again and may not approve the bill
// they entered; the approver approves it from the status bar, whose confirmation states the total. Once in the browser at
// 1280 px and once in the terminal at 132 x 43 (agent-apps over SSH). The rules are mr-mantle's (AccountingPayables), the
// screens' wiring mr-marble's MoneyRecords.
// Run: ./moq accept mr-marble --spec MoneyBillWalk
const CLERK = "walk.money.clerk",
    APPROVER = "walk.money.approver",
    PASSWORD = "moqui"
const START = walk => "/apps/marble/Accounting/Invoice/EditInvoice?invoiceId=WALK_MNY_BILL0_" + walk

// closes a drop-down's menu that stays open (one that searches), never the dialog under it
function closeMenus(page) {
    page.settle()
    const shown = () =>
        Array.from(document.querySelectorAll(".q-menu")).some(
            menu => menu.getClientRects().length && getComputedStyle(menu).visibility !== "hidden"
        )
    // Tab moves on and closes it; Escape would close the dialog too
    if (page.evaluate(shown)) page.keyboard.press("Tab")
    page.waitFor(
        () =>
            !Array.from(document.querySelectorAll(".q-menu")).some(
                menu => menu.getClientRects().length && getComputedStyle(menu).visibility !== "hidden"
            )
    )
    page.settle()
}
// an agent-apps answer's screen as one text (its rows)
const screenText = answer => [].concat(answer.screen ?? []).join("\n")
const overlayText = answer => JSON.stringify(answer.overlay ?? "")
function moneyPage(user) {
    const page = browser.newPage({user, password: PASSWORD, viewport: {width: 1280, height: 1000}, timeout: 30})
    // the shell's account avatar, which this server's apps do not serve
    page.allowProblems(/userPhoto/)
    // the shell's call poll of Comms, which a Money user is not given
    page.allowProblems(/Comms\/Calls\/activeCalls/)
    return page
}
// the in-app confirmation (a status bar's button asks before it posts): Confirm each one that opens, until the page reloads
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
// a drop-down of the bill dialog by its field: open it by its control (a chosen value may spill over the field's label)
function choose(page, field, search, option) {
    const control = ".q-dialog .q-field:has(input[id$='EnterBill_" + field + "'])"
    page.locator(control + " .q-field__control")
        .first()
        .click()
    if (search)
        page.locator(control + " input")
            .first()
            .fill(search)
    page.getByRole("option", {name: option}).first().click()
    closeMenus(page)
}
function enterBill(page, reference, amount) {
    page.getByRole("button", {name: /^New bill/})
        .first()
        .click()
    const dialog = page.getByRole("dialog")
    choose(page, "organizationPartyId", null, /WALK_MNY finance organization/)
    choose(page, "supplierPartyId", "WALK_MNY_PARTY_B", /Walk B Trading/)
    dialog.locator("input[name=referenceNumber]").fill(reference)
    dialog.locator("input[name=amount]").fill(amount)
    dialog.getByRole("button", {name: "Enter bill", exact: true}).click()
}

feature("in the browser: the clerk enters a bill, a repeated reference is refused, the approver approves it", {
    expect() {
        const clerk = moneyPage(CLERK)
        clerk.goto(START("B").replace("/apps/", "/qapps/")).status == 200
        enterBill(clerk, "WALK-B-1", "75")
        clerk.waitForURL(url => /EditInvoice\?invoiceId=/.test(url) && !url.includes("WALK_MNY_BILL0"))
        const billUrl = clerk.url()
        clerk.waitFor(() => document.body.innerText.includes("Incoming"))
        // the maker may not approve: no Approve in the bar, and why
        clerk.text().includes("another finance approver must approve")
        clerk.getByRole("button", {name: "Approve", exact: true}).count() == 0
        // the same supplier reference again names the first bill
        clerk.allowProblems(/is already recorded as|enterBill/)
        enterBill(clerk, "WALK-B-1", "75")
        clerk.waitFor(() => document.body.innerText.includes("already recorded as"))
        clerk.url() == billUrl

        const approver = moneyPage(APPROVER)
        approver.goto(billUrl).status == 200
        confirmDialogs(approver)
        approver.getByRole("button", {name: "Approve", exact: true}).click()
        approver.waitFor(() => document.querySelector(".m-status-bar [data-state=current]")?.innerText.includes("Approved"))
        approver.text().includes("Bill")
    }
})

feature("in the terminal at 132 x 43: the clerk enters a bill, a repeated reference is refused, the approver approves it", {
    expect() {
        const clerk = ssh.connect({user: CLERK, password: PASSWORD}).agentApps(START("T"), {size: "132x43"})
        overlayText(clerk.command("do New bill")).includes("New bill")
        clerk.command("set Organization WALK_MNY finance organization").ok
        clerk.command("set Supplier WALK_MNY_PARTY_T").ok
        clerk.command("set Their bill WALK-T-1").ok
        clerk.command("set Amount 80").ok
        const entered = clerk.command("do Enter bill")
        entered.ok
        entered.path.endsWith("/EditInvoice")
        entered.parameters.invoiceId != "WALK_MNY_BILL0_T"
        screenText(entered).includes("· Incoming · WALK_MNY_PARTY_T: Walk T Trading →")
        screenText(entered).includes("another finance approver must approve")
        const billPath = entered.path + "?invoiceId=" + entered.parameters.invoiceId
        clerk.command("do New bill").ok
        clerk.command("set Organization WALK_MNY finance organization").ok
        clerk.command("set Supplier WALK_MNY_PARTY_T").ok
        clerk.command("set Their bill WALK-T-1").ok
        clerk.command("do Enter bill").message.includes("already recorded as")
        clerk.close()

        const approver = ssh.connect({user: APPROVER, password: PASSWORD}).agentApps(billPath, {size: "132x43"})
        const opened = approver.answer
        // the bar's Approve, then the confirmation it asks (with the total)
        const asked = approver.command("do InvoiceStatusBar.InvoiceApproved")
        const approved = approver.command("do Yes")
        opened.elements.some(element => element.id == "InvoiceStatusBar.InvoiceApproved")
        overlayText(asked).includes("$80.00")
        approved.ok
        screenText(approved).includes("● Approved")
        approver.close()
    }
})
