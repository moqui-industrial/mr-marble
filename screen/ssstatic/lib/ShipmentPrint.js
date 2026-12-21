/* CC0 1.0 Universal plus Grant of Patent License. See LICENSE.md.
 * The workstation owns its queues. Send one issued reference at a time, in package order.
 * An automatic job always keeps its id. Only an explicit operator action is a reprint. */
(() => {
    const t = text => moqui.t(text)
    function fileUrl(item) {
        return "/apps/marble/Shipment/ShipmentDetail/printFile?shipmentId=" + encodeURIComponent(item.shipmentId) +
            "&shipmentPackageLabelId=" + encodeURIComponent(item.shipmentPackageLabelId) + (item.role === "main" ? "&invoice=true" : "")
    }
    async function submit(item, automatic) {
        const {itemId, role, format, copies, widthMm, heightMm} = item
        try {
            const reply = await window.moquiDesktop.printing.submit({
                itemId, role, format, copies, widthMm, heightMm, automatic, url: item.url || fileUrl(item)
            })
            return {itemId, status: reply.status, jobId: reply.jobId}
        } catch (error) {
            return {itemId, status: error.uncertain ? "uncertain" : "failed", message: error.message}
        }
    }
    function describe(result) {
        if (result.status === "submitted") return t("Submitted to queue") + (result.jobId ? " · " + result.jobId : "")
        if (result.status === "duplicate") return t("Already submitted")
        if (result.status === "uncertain") return t("Submission uncertain. Check the queue before retrying.")
        return result.message || t("Could not submit this file")
    }
    async function document(shipmentId, name) {
        const result = await submit({
            itemId: name + "-" + shipmentId, role: "main", format: "pdf", copies: 1,
            url: "/fop/apps/marble/Shipment/Shipment" + name + "?shipmentId=" + encodeURIComponent(shipmentId)
        }, false)
        moqui.notifyMessages([{type: result.status === "submitted" ? "success" : "warning", message: describe(result)}])
    }
    moqui.shipmentPrint = {document, fileUrl, submit, describe}
})()
