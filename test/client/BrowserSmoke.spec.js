// Pages of the flow data as john.doe in headless Chromium, each with the text it must show, PrintOrder with its SVG
// barcode bars and a PDF, and the organization chip and screen (select Biziwork Retail, then clear it). Page problems (uncaught
// exceptions, console errors, failed responses, render errors) fail each row. The PDF goes to the output
// directory; reading the PDF's text (pdftotext) was a manual step and is not ported.
// Run: moqui test-client mr-marble --serve --spec BrowserSmoke
const user = params.user ?? "john.doe"
const password = params.password ?? "moqui"

// the REST login of the default session: the credentials work before any browser starts
spec({ setupSpec() { login(user, password) } })

// the pages of the flow data, each with the text it must show, on one page in turn
const pages = [
        { path: "/apps/SimpleScreens/Customer/FindCustomer?pseudoId=CustJqp", text: "Joe" },
        { path: "/apps/SimpleScreens/Order/OrderDetail?orderId=55401", text: "Picker Bot 2000" },
        { path: "/apps/SimpleScreens/Accounting/Invoice/EditInvoice?invoiceId=55400", text: "Payment Sent" },
        { path: "/apps/SimpleScreens/Accounting/Payment/EditPayment?paymentId=55400", text: "Delivered" },
        // the sign-in of a moment ago is in its own session list (plan/ui-review-my-account.md MYA-UI-009)
        { path: "/apps/my/User/Account", text: "This session" },
]

feature("the flow data pages show their text", {
    expect() {
        const page = browser.newPage({ user, password })
        // each page that answered otherwise, lacks its text or shows a render error, named
        pages.map(({ path, text }) => {
            const status = page.goto(path).status
            const body = page.text()
            if (status != 200) return `${path}: status ${status}`
            if (!body.includes(text)) return `${path}: no "${text}"`
            if (/Error rendering section|Exception in render/.test(body)) return `${path}: a render error`
            return null
        }).filter((problem) => problem != null).join("; ") == ""
    },
})

// a page that is updated in place keeps its mr-calendar: the new data-drawn of the page makes it read its events again
feature("a calendar reads its events again when its page is drawn again, for the days shown", {
    expect() {
        const page = browser.newPage({ user, password })
        page.goto("/apps/my/User/Account").status == 200
        const read = page.evaluate(async () => {
            const asked = [], fetched = window.fetch
            window.fetch = async (url) => { asked.push(String(url)); return new Response("[]", { headers: { "Content-Type": "application/json" } }) }
            try {
                await new Promise((resolve) => { const script = document.createElement("script"); script.src = "/ssstatic/lib/MrCalendar.js"; script.onload = resolve; document.head.append(script) })
                const calendar = document.createElement("mr-calendar")
                Object.assign(calendar.dataset, { eventsUrl: "/none", drawn: "1" })
                document.body.append(calendar)
                calendar.shadowRoot.querySelectorAll("nav button")[1].click()
                const before = asked.length
                calendar.dataset.drawn = "2"
                return { more: asked.length - before, same: asked[before] === asked[before - 1] }
            } finally { window.fetch = fetched }
        })
        read.more == 1 && read.same
    },
})

// the app bar's chip names the active organization and opens Marble's Organization screen, whose Choose and All
// organizations set and clear it; the chip follows each change (marble.xml shell-indicator)
feature("the organization chip and screen select and clear Biziwork Retail", {
    expect() {
        const page = browser.newPage({ user, password })
        const chipText = () => page.evaluate(() => (document.querySelector(".m-shell-indicator") || {}).innerText || "")
        // the Choose of the organization's row (the widest element around a Choose that holds no other), or All organizations
        const press = (rowText) => page.evaluate((rowText) => {
            const label = rowText ? "Choose" : "All organizations"
            const targets = Array.from(document.querySelectorAll("button, a")).filter((el) => el.innerText.trim() === label)
            const target = targets.find((el) => {
                if (!rowText) return true
                let row = el
                while (row.parentElement && row.parentElement.innerText.split("Choose").length === 2) row = row.parentElement
                return row.innerText.split(/\s+/).includes(rowText)
            })
            if (!target) return false
            target.click()
            return true
        }, rowText)
        // the avatar of the shell's account menu, which the apps of this server do not serve
        page.allowProblems(/userPhoto/)
        page.goto("/qapps/marble/dashboard").status == 200
        page.waitFor(() => !!document.querySelector(".m-shell-indicator"))
        page.click(".m-shell-indicator")
        page.waitForURL(/\/marble\/Organization/)
        page.waitFor(() => document.body.innerText.includes("Biziwork Retail"))
        press("ZIRET") == true
        page.waitForURL(/\/marble\/dashboard/)
        page.waitFor(() => ((document.querySelector(".m-shell-indicator") || {}).innerText || "").includes("ZIRET"))
        page.goto("/qapps/marble/Organization").status == 200
        page.waitFor(() => document.body.innerText.includes("All organizations"))
        press(null) == true
        page.waitForURL(/\/marble\/dashboard/)
        page.waitFor(() => !((document.querySelector(".m-shell-indicator") || {}).innerText || "").includes("ZIRET"))
        !chipText().includes("ZIRET")
    },
})

feature("PrintOrder renders barcodes and prints a PDF", {
    expect() {
        const page = browser.newPage({ user, password })
        page.goto("/apps/SimpleScreens/Order/PrintOrder.html-print?orderId=55400").status == 200
        page.text().includes("23,795.00")
        // real barcode SVG bars
        page.locator("svg rect").count() > 0
        const pdf = page.pdf("PrintOrder-55400")
        pdf.magic == "%PDF"
        pdf.size > 1000
    },
})
