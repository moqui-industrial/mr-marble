// A real purchase using the in-process carrier. Only the desktop spooler is simulated.
spec({timeout: 90})
feature("one-purchase override, automatic PDF labels, uncertain result and explicit reprint", {
    expect() {
        const page = browser.newPage({user: params.user ?? "john.doe", password: params.password ?? "moqui"})
        page.allowProblems(/activeCalls|userPhoto/)
        const rates = id => {
            page.goto("/qapps/marble/Shipping/PackShipment/PackSummary?shipmentId=" + id).status == 200
            page.getByText("Rates & Labels").first().waitFor()
            page.evaluate(() => {
                window.jobs = []
                window.moquiDesktop = {printing: {
                    settings: async () => ({main: "Office", label: "Zebra", automatic: true, destination: "desktop"}),
                    submit: async job => {
                        const response = await fetch(job.url)
                        const magic = String.fromCharCode(...new Uint8Array(await response.arrayBuffer()).slice(0,4))
                        window.jobs.push({...job, magic})
                        return window.jobs.length === 1 ? {status: "uncertain"} : {status: "submitted", jobId: "job" + window.jobs.length}
                    }
                }}
            })
            page.getByText("Rates & Labels").first().click()
            page.getByText(/This workstation.*Zebra/).first().waitFor()
        }
        rates("SPRT_ONE")
        page.locator(".q-dialog .q-select").first().click()
        page.getByText("No automatic printing").first().click()
        page.getByRole("button", {name: "Buy"}).first().click()
        page.getByText("Print all files").first().waitFor()
        page.evaluate(() => window.jobs.length) == 0
        rates("SPRT_TWO")
        page.getByRole("button", {name: "Buy"}).first().click()
        page.getByText(/Submission uncertain/).first().waitFor()
        page.getByText(/Submitted to queue.*job2/).first().waitFor()
        page.evaluate(() => window.jobs.length === 2 && window.jobs.every(job =>
            job.magic === "%PDF" && job.role === "label" && job.automatic && job.url.includes("SPRT_TWO")))
        page.getByText("Print again").first().click()
        page.getByText(/Submitted to queue.*job3/).first().waitFor()
        page.evaluate(() => window.jobs.length === 3 && !window.jobs[2].automatic && window.jobs[2].itemId === window.jobs[0].itemId)
        page.getByText("Done").first().click()
        page.getByText("Print files").first().click()
        page.getByText("Print all files").first().waitFor()
        page.evaluate(() => window.jobs.length) == 3
        page.getByText("Done").first().click()
        page.evaluate(() => { moqui.webrootVue.setUrl("/apps/marble/Shipment/ShipmentDetail?shipmentId=SPRT_TWO"); return true })
        page.locator("button[data-shipment]").first().waitFor()
        page.waitFor(() => document.querySelectorAll("button[data-shipment]").length === 4)
        page.locator("button[data-shipment]").first().click()
        page.waitFor(() => window.jobs.length === 4)
        page.evaluate(() => window.jobs[3].role === "main" && window.jobs[3].magic === "%PDF" && !window.jobs[3].automatic)
        page.close()
    }
})
