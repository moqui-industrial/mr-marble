// CC0 1.0 Universal plus Grant of Patent License. See LICENSE.md.
// Marble's Buy action. A print failure is independent of the completed purchase and of the next package.
// Keep printer names local. The server sees only the destination kind and a configured network printer id.
// hemp: mr-marble:outline/ShipShipment
const {checkedProbe} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const files = () => ec.resource.script("component://mr-mantle/service/mantle/shipment/ShipmentLabels.js")
const check = shipmentId => ec.resource.script("component://mr-marble/template/basic/RecordContent.js").requireParent("shipment", shipmentId)
const warehouse = "mantle.shipment.WarehouseTaskServices."
// the printers of the user's organizations and the shared ones
const printing = () => ec.resource.script("component://mr-mantle/service/mantle/facility/Printing.js")
function options(shipmentId, reprint) {
    check(shipmentId)
    if (reprint) return {items: files().printItems(shipmentId)}
    const rates = checkedProbe(warehouse + "get#ShipmentRates", {shipmentId})
    const returnLabels = Array.from(ec.entity.find("mantle.product.store.ProductStoreSettingLookup")
        .condition({shipmentId, settingTypeEnumId: "PsstGetReturnLabels"}).conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
        .selectField("settingValue").list()).some(row => row.settingValue === "true")
    const available = printing().usablePrinters().filter(row => row.disabled !== "Y")
    const printers = available
        .map(row => ({value: "network:" + row.networkPrinterId, label: (row.description || row.printerName || row.networkPrinterId) +
            (row.serverHost ? " (" + row.serverHost + ")" : "")}))
    const defaultId = printing().defaultPrinterId(available)
    return {
        rates, printers, returnLabels,
        labelKey: "label-" + ec.user.randomString(24),
        destination: defaultId ? "network:" + defaultId : "none"
    }
}
// One call per issued label. The service verifies the original label id, including for a return label.
// An error after starting a submission does not prove the printer rejected it. Leave retries to the operator.
function network(items, networkPrinterId) {
    return items.filter(item => item.role === "label").map(item => {
        const {shipmentId, shipmentPackageLabelId, itemId} = item
        try {
            const sent = checkedProbe("mantle.shipment.ShipmentServices.print#ShipmentLabels",
                {shipmentId, networkPrinterId, shipmentPackageLabelId})
            const jobId = sent.printJobIdList?.[0]
            return {itemId, status: jobId ? "submitted" : "uncertain", jobId}
        } catch (error) {
            ec.logger.error("Network print of " + itemId + " on " + networkPrinterId + ": " + error.message)
            return {itemId, status: "uncertain", message: String(error.message)}
        }
    })
}
function buy(p) {
    const {shipmentId, operationKey} = p
    check(shipmentId)
    const destination = String(p.destination || "none")
    const networkPrinterId = destination.startsWith("network:") ? destination.slice(8) : null
    if (networkPrinterId) {
        const printer = ec.entity.find("moqui.basic.print.NetworkPrinter").condition({networkPrinterId}).one()
        if (!printer || printer.disabled === "Y" || !printing().usable(printer)) throw new Error("Choose an available printer or no automatic printing")
    } else if (!["desktop", "none"].includes(destination)) throw new Error("Unknown print destination")
    const purchases = [], messages = []
    for (const returns of p.returnLabels === "Y" ? [false, true] : [false]) {
        try {
            const {result} = checkedProbe(warehouse + "request#PackageLabels", {
                operationKey: operationKey + (returns ? ":return" : ""), shipmentId,
                carrierPartyId: p.carrierPartyId || null, shipmentMethodEnumId: p.shipmentMethodEnumId || null,
                shippingGatewayConfigId: p.shippingGatewayConfigId || null, returnLabels: returns ? "Y" : null
            })
            purchases.push(result)
            for (const row of result.packages || []) {
                const label = "Package " + row.shipmentPackageSeqId + (returns ? " (return)" : "")
                const message = row.state === "done" ? "Label " + (row.trackingCode || "") :
                    row.state === "skipped" ? "Previously issued" :
                    row.reasonCode === "SEND_AGAIN_REQUIRED" ? "No answer. Check the carrier before using Send Again in Packages." :
                    row.state === "unknown" || row.state === "pending" ? "Waiting for the carrier. Check this package before retrying." :
                    row.message || row.reasonCode || "Label unavailable"
                messages.push(label + " · " + message)
            }
        } catch (error) {
            messages.push(String(error.message))
            break
        }
    }
    const repeated = purchases.some(result => result.alreadyApplied)
    const items = files().printItems(shipmentId, purchases)
    const results = networkPrinterId ? network(items, networkPrinterId) : []
    if (repeated) messages.push("Previous purchase. Check the queue before reprinting.")
    return {destination, messages, items, results}
}
;({options, buy, network})
