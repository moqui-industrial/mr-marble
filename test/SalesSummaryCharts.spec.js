// The Accounting Sales Summary report's charts load the framework's own Chart.js 4 (webroot libs) with Chart.js 4 options,
// never Chart.js 2.9.3 from a CDN with no integrity (plans/archive/Security-Review.md SEC-BAP-137), and names the currency of
// its amounts, each currency on lines of its own (Big-Reviews1 3.4), with that currency's digits (3.6). One html render, of an order
// in a currency with three digits, in a week of its own years back.
// Run: ./moq test mr-marble --spec SalesSummaryCharts
const DAY = "2003-06-11"
function dinarOrder(orderId) {
    const run = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
    const placedDate = ec.l10n.parseTimestamp(DAY + " 10:00", "yyyy-MM-dd HH:mm")
    const part = {orderId, orderPartSeqId: "01"}
    // written as rows, no service or entity rule run: an approved line would else reserve stock, which other specs may have used up
    const write = (name, fields) => ec.entity.makeValue(name).setAll(fields).create()
    const ecaWasDisabled = ec.artifactExecution.disableEntityEca()
    write("mantle.order.OrderHeader", {
        ...{orderId, statusId: "OrderApproved", currencyUomId: "KWD", grandTotal: 1.125},
        ...{entryDate: placedDate, placedDate}
    })
    write("mantle.order.OrderPart", {
        ...part,
        ...{statusId: "OrderApproved", vendorPartyId: "ORG_ZIZI_RETAIL", customerPartyId: "CustJqp"}
    })
    write("mantle.order.OrderItem", {
        ...part,
        ...{orderItemSeqId: "01", itemTypeEnumId: "ItemProduct", productId: "DEMO_1_1", quantity: 1, unitAmount: 1.125}
    })
    if (!ecaWasDisabled) ec.artifactExecution.enableEntityEca()
    // once the report's index has it
    const found = () =>
        run("org.moqui.search.SearchServices.search#DataDocuments", {
            ...{indexName: "mantle_sales", documentType: "MantleSalesOrderItem", queryString: "orderId:" + orderId}
        }).documentListCount
    const started = Date.now()
    do run("org.moqui.EntityServices.process#DataFeedPending", {})
    while (!(Number(String(found() || 0)) > 0) && Date.now() - started < 10000)
}

feature("Sales Summary renders its charts with the framework's Chart.js and its options", {
    when() {
        login("john.doe")
        const wasDisabled = ec.artifactExecution.disableAuthz()
        try {
            dinarOrder("SPEC_SSC_KWD")
            const rendered = ec.screen
                .makeTest()
                .rootScreen("component://mr-marble/screen/SimpleScreens.xml")
                .renderMode("html")
                .render("Accounting/Reports/SalesSummary", {thruDate: DAY, vendorPartyIds: "ORG_ZIZI_RETAIL"}, null)
            const errors = Array.from(rendered.errorMessages || []).join(" | ")
            ec.message.clearErrors()
            return {status: rendered.status, errors, output: String(rendered.output || "")}
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
        }
    },
    then({status, errors, output}) {
        status == 200
        errors == ""
        output.includes("/libs/chartjs/chart.umd.min.js")
        !output.includes("cdnjs.cloudflare.com")
        !output.includes("yAxes") && !output.includes("xAxes")
        // every currency on lines of its own, the statistics of one (Big-Reviews1 3.4)
        output.includes("Amounts in ") && output.includes("invoices issued or written off")
        // the tables' amounts and the charts'
        output.includes(">1.125<")
        output.search(/[[,]1\.125[\],]/) >= 0
        !output.includes("1.13")
    }
})
