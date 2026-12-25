// Regression of one Buy action. Substitute the carrier and print queues only, so no external calls run.
spec({database: false})
function purchase() {
    const sent = []
    const purchases = []
    const files = ["outgoing", "return"].map((direction, index) => ({
        itemId: "shipment-label-" + index, shipmentId: "S", shipmentPackageLabelId: String(index), direction, role: "label"
    }))
    const service = {
        checkedProbe(name, parameters) {
            if (name.endsWith("request#PackageLabels")) {
                purchases.push(parameters)
                return {result: {packages: [{shipmentPackageSeqId: "1", state: "done"}]}}
            }
            if (!name.endsWith("print#ShipmentLabels")) throw new Error(name)
            sent.push(parameters)
            if (sent.length === 1) throw new Error("Queue reply lost")
            return {printJobIdList: ["queue-job-2"]}
        }
    }
    const sandbox = {ec: {
        resource: {script(path) {
            if (path.endsWith("/ScriptLib.js")) return service
            if (path.endsWith("/RecordContent.js")) return {requireParent(kind, id) { if (id !== "S") throw new Error("Denied") }}
            if (path.endsWith("/Printing.js")) return {usable: printer => printer.disabled === "N"}
            return {printItems: () => [...files, {...files[0], role: "main", itemId: "invoice"}]}
        }},
        entity: {find() { return {condition() { return {one: () => ({disabled: "N"})} }} }},
        logger: {error() {}}
    }}
    const {buy} = runInContext(ec.resource.getLocationText("component://mr-marble/template/shipment/ShipmentPrinting.js", false), sandbox)
    return {sent, purchases, run: (operationKey, destination) => buy({shipmentId: "S", returnLabels: "Y", destination, operationKey})}
}
feature("one network override sends both directions once, continues an uncertain file, and cannot change the next purchase", {
    when() {
        const {run, sent, purchases} = purchase()
        const override = run("first", "network:WH")
        const local = run("next", "desktop")
        const off = run("last", "none")
        return {override, local, off, sent, purchases}
    },
    then({override, local, off, sent, purchases}) {
        purchases.length === 6
        purchases[1].operationKey === "first:return" && purchases[1].returnLabels === "Y"
        sent.length === 2 && sent.every(row => row.networkPrinterId === "WH")
        sent[0].shipmentPackageLabelId === "0" && sent[1].shipmentPackageLabelId === "1"
        override.results[0].status === "uncertain" && override.results[1].jobId === "queue-job-2"
        local.destination === "desktop" && !local.results.length
        off.destination === "none" && !off.results.length
    }
})
