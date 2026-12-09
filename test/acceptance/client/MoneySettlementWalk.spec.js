// The lead task "apply a payment across invoices" (plan/MR-Upgrade.md §7 phase 3; plan/impl-money.md), as a Marble ERP Money
// user of the walks' organization (acceptance/MoneyWalkData): on the payment of 150, Apply lists the customer's two open
// invoices of 100 with the payment shared out oldest first (100 and 50), Review shows Mantle's settlement review in the same
// dialog (balances before and after), and Apply confirms it: both invoices are applied in one confirm. In the browser the
// second invoice's rest is written off on the dialog's last line, so both are paid; in the terminal (132 x 43, agent-apps
// over SSH) the shared-out amounts are applied as they are. The rules are mr-mantle's (AccountingSettlement), the screens'
// wiring mr-marble's MoneyRecords.
// Run: ./moq accept mr-marble --spec MoneySettlementWalk
const CLERK = "walk.money.clerk",
    PASSWORD = "moqui"
const PAYMENT = walk => "/apps/marble/Accounting/Payment/EditPayment?paymentId=WALK_MNY_PAY_" + walk
const INVOICE = id => "/apps/marble/Accounting/Invoice/EditInvoice?invoiceId=" + id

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
    page.allowProblems(/userPhoto/)
    // the shell's call poll of Comms, which a Money user is not given
    page.allowProblems(/Comms\/Calls\/activeCalls/)
    return page
}
// a drop-down in the row of the open dialog's entry list, by its field and row: open it and choose the option
function chooseInRow(page, field, row, search, option) {
    const control = ".q-dialog .q-field:has(input[id$='" + field + "_" + row + "'])"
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
const fieldValue = (page, name) =>
    page.evaluate(name => document.querySelector(".q-dialog input[name='" + name + "']")?.value ?? null, name)

feature("in the browser: one payment applied to two invoices with a write-off, reviewed and applied in one confirm", {
    expect() {
        const page = moneyPage(CLERK)
        page.goto(PAYMENT("B").replace("/apps/", "/qapps/")).status == 200
        page.getByRole("button", {name: /^Apply/})
            .first()
            .click()
        page.waitFor(() => document.querySelector(".q-dialog")?.innerText.includes("WALK_MNY_INV2_B"))
        // shared out oldest first: the first invoice whole, the second with what is left
        fieldValue(page, "amount_0") == "100"
        fieldValue(page, "amount_1") == "50"
        // the second invoice's other 50 written off
        chooseInRow(page, "recordId", 2, null, /WALK_MNY_INV2_B/)
        chooseInRow(page, "adjustTypeEnumId", 2, null, "Write-off")
        page.locator(".q-dialog input[name=amount_2]").fill("50")
        chooseInRow(page, "glAccountId", 2, "550", /550/)
        page.locator(".q-dialog input[name=reason_2]").fill("Short paid")
        page.locator(".q-dialog").getByRole("button", {name: "Review", exact: true}).click()
        // the review in the same dialog: before and after for each record
        page.waitForURL(/settlePreviewId=/)
        page.waitFor(() => document.querySelector(".q-dialog")?.innerText.includes("Open after"))
        page.locator(".q-dialog").getByRole("button", {name: "Apply", exact: true}).click()
        page.waitFor(() => document.body.innerText.includes("Applications 2 · applied $150.00 · unapplied $0.00"))
        page.goto(INVOICE("WALK_MNY_INV2_B").replace("/apps/", "/qapps/")).status == 200
        page.waitFor(() => document.body.innerText.includes("Payment Received"))
        page.goto(INVOICE("WALK_MNY_INV1_B").replace("/apps/", "/qapps/")).status == 200
        page.waitFor(() => document.body.innerText.includes("Payment Received"))
    }
})

feature("in the terminal at 132 x 43: one payment applied to two invoices, reviewed and applied in one confirm", {
    expect() {
        const apps = ssh.connect({user: CLERK, password: PASSWORD}).agentApps(PAYMENT("T"), {size: "132x43"})
        const entry = apps.command("do Apply")
        overlayText(entry).includes("Apply")
        screenText(entry).includes("WALK_MNY_INV1_T")
        screenText(entry).includes("WALK_MNY_INV2_T")
        // the review comes back in the same dialog, which the terminal opens as the page comes (_openDialog)
        const reviewed = apps.command("do Review")
        reviewed.ok
        !!reviewed.parameters.settlePreviewId
        overlayText(reviewed).includes("Apply")
        screenText(reviewed).includes("Open after")
        const applied = apps.command("do ApplySettlement.submitButton")
        applied.ok
        applied.message.includes("Applied: 2 application(s)")
        screenText(apps.command("go " + INVOICE("WALK_MNY_INV1_T"))).includes("Payment Received")
        screenText(apps.command("go " + INVOICE("WALK_MNY_INV2_T"))).includes("unpaid $50.00")
        apps.close()
    }
})
