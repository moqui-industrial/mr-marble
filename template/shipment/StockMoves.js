// Stock moves and receipts of Marble's warehouse screens through Mantle's Warehouse services (mr-marble plan/MR-Upgrade.md
// §11 Stock and shipping), each with its operation key so a form sent twice answers the first result.
//
// moveProduct: a quantity of a product moved from a location (or a container, or no location) of a facility to a scanned
// location or container (Pick Location Moves' Quick Move, Select Asset in the app and the handheld), through move#Stock
// (STOCK_MOVE, the facility scope, the asset's own facility): the product's assets there with stock on hand, the ones with
// most available first, each moved for what is left of the quantity under the key "<form key>/<assetId>".
//
// receiveReturn and receiveTransfer: a return's or a transfer's line received on Shipment Detail through receive#ReturnItems
// (the Warehouse return receipt: quarantine and its inspection) and receive#TransferStock; receiveAll the whole shipment.
// CC0 plus patent grant.
const blank = value => value == null || String(value).trim() === ""
const dec = value => toDecimal(blank(value) ? 0 : value)
const key = (formKey, part) => String(formKey || "").slice(0, 150) + "/" + part

function call(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(name).parameters(parameters).requireNewTransaction(true).call() || {}
        if (ec.message.hasError()) return {refused: ec.message.errors.join(" ")}
        return {out}
    } catch (error) {
        return {refused: String(error?.message ?? error)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// the destination of a scan: a location of the facility, else a container by id or serial number
function destination(p) {
    if (!blank(p.toLocationSeqId) || !blank(p.toContainerId))
        return {toLocationSeqId: p.toLocationSeqId || null, toContainerId: p.toContainerId || null}
    const scan = String(p.toScanLocation || "").trim()
    if (!scan) return null
    const location = ec.entity
        .find("mantle.facility.FacilityLocation")
        .condition({facilityId: p.facilityId, locationSeqId: scan})
        .one()
    if (location) return {toLocationSeqId: scan, toContainerId: null}
    const container =
        ec.entity.find("mantle.product.asset.Container").condition("containerId", scan).one() ||
        Array.from(ec.entity.find("mantle.product.asset.Container").condition("serialNumber", scan).limit(1).list())[0]
    return container ? {toLocationSeqId: null, toContainerId: container.containerId} : null
}

function moveProduct(p) {
    if (blank(p.operationKey)) return ec.message.addError("Open the form again: it has no operation key")
    if (blank(p.productId)) return ec.message.addError("Choose the product to move")
    const quantity = dec(p.quantity)
    if (quantity.compare(0) <= 0) return ec.message.addError("Give the quantity to move")
    if (!blank(p.verifyLocationSeqId) && p.verifyLocationSeqId !== p.locationSeqId)
        return ec.message.addError(
            `The location scanned, ${p.verifyLocationSeqId}, is not the location moved from, ${p.locationSeqId || "none"}`
        )
    const to = destination(p)
    if (!to) return ec.message.addError("Scan the location or container to move to")
    // the product's assets there as the user (the screen's filters apply), with most available first
    let query = ec.entity
        .find("mantle.product.asset.Asset")
        .condition({productId: p.productId, facilityId: p.facilityId})
        .condition("quantityOnHandTotal", "greater", 0)
        .orderBy("-availableToPromiseTotal,assetId")
    if (!blank(p.containerId)) query = query.condition("containerId", p.containerId)
    else query = query.condition("locationSeqId", blank(p.locationSeqId) ? null : p.locationSeqId)
    if (!blank(p.assetPoolId)) query = query.condition("assetPoolId", p.assetPoolId)
    if (!blank(p.lotId)) query = query.condition("lotId", p.lotId)
    let left = quantity
    let moved = 0
    for (const asset of Array.from(query.list())) {
        if (left.compare(0) <= 0) break
        const take = left.compare(asset.quantityOnHandTotal) < 0 ? left : toDecimal(asset.quantityOnHandTotal)
        const done = call(
            "mantle.shipment.WarehouseTaskServices.move#Stock",
            Object.assign({operationKey: key(p.operationKey, asset.assetId), assetId: asset.assetId, quantity: take}, to)
        )
        if (done.refused) {
            ec.message.addMessage(`Asset ${asset.assetId} not moved: ${done.refused}`, "warning")
            continue
        }
        left = left.subtract(take)
        moved++
        ec.message.addMessage(`Moved ${ec.l10n.format(take, "#,##0.##")} of asset ${asset.assetId}`, "success")
    }
    if (left.compare(0) > 0)
        ec.message.addMessage(
            `${ec.l10n.format(left, "#,##0.##")} of ${p.productId} not moved: no more stock there to move`,
            moved ? "warning" : "danger"
        )
    return {moved}
}

// a return's line: the product's quantity spread over its return items on the shipment, in order, up to what each has
// authorized and not yet received
function receiveReturn(p) {
    const sources = Array.from(
        ec.entity.find("mantle.shipment.ShipmentItemSource").condition({shipmentId: p.shipmentId, productId: p.productId}).list()
    ).filter(source => source.returnId && source.returnItemSeqId)
    if (!sources.length) return ec.message.addError(`Product ${p.productId} is on no return of shipment ${p.shipmentId}`)
    let accepted = dec(p.quantityAccepted),
        rejected = dec(p.quantityRejected)
    const itemList = []
    sources.forEach((source, index) => {
        const item = ec.entity
            .find("mantle.order.return.ReturnItem")
            .condition({returnId: source.returnId, returnItemSeqId: source.returnItemSeqId})
            .one()
        const room =
            index === sources.length - 1
                ? accepted.add(rejected)
                : dec(item?.returnQuantity).subtract(dec(item?.receivedQuantity))
        const takeAccepted = accepted.compare(room) < 0 ? accepted : room.compare(0) > 0 ? room : toDecimal(0)
        const takeRejected = rejected.compare(room.subtract(takeAccepted)) < 0 ? rejected : room.subtract(takeAccepted)
        accepted = accepted.subtract(takeAccepted)
        rejected = rejected.subtract(takeRejected.compare(0) > 0 ? takeRejected : toDecimal(0))
        if (takeAccepted.compare(0) > 0 || takeRejected.compare(0) > 0)
            itemList.push({
                returnId: source.returnId,
                returnItemSeqId: source.returnItemSeqId,
                quantityAccepted: takeAccepted,
                quantityRejected: takeRejected.compare(0) > 0 ? takeRejected : toDecimal(0),
                rejectionReasonEnumId: p.rejectionReasonEnumId || null,
                lotNumber: p.lotNumber || null,
                expirationDate: p.expirationDate || null,
                serialNumbers: p.serialNumbers || null
            })
    })
    if (!itemList.length) return ec.message.addError("Give the quantity received")
    const out = ec.service
        .sync()
        .name("mantle.shipment.WarehouseTaskServices.receive#ReturnItems")
        .parameters({operationKey: p.operationKey, shipmentId: p.shipmentId, itemList, locationSeqId: p.locationSeqId || null})
        .call()
    if (!ec.message.hasError())
        ec.message.addMessage(
            `${out?.result?.alreadyApplied ? "Already received" : "Received"} ${p.productId} into quarantine for its inspection`,
            "success"
        )
    return out
}

function receiveTransfer(p) {
    const out = ec.service
        .sync()
        .name("mantle.shipment.WarehouseTaskServices.receive#TransferStock")
        .parameters({
            operationKey: p.operationKey,
            shipmentId: p.shipmentId,
            productId: p.productId,
            quantityAccepted: p.quantityAccepted || 0,
            quantityRejected: p.quantityRejected || 0,
            rejectionReasonEnumId: p.rejectionReasonEnumId || null,
            locationSeqId: p.locationSeqId || null
        })
        .call()
    if (!ec.message.hasError())
        ec.message.addMessage(
            `${out?.result?.alreadyApplied ? "Already received" : "Received"} ${out?.result?.quantityAccepted ?? ""} of ${p.productId}; ` +
                `${out?.result?.inTransitQuantity ?? 0} still in transit`,
            "success"
        )
    return out
}

// Receive Entire Shipment of a return or a transfer: each product's quantity left, each its own receipt under the key
// "<form key>/<productId>", each reported
function receiveAll(shipment, formKey) {
    const shipmentId = shipment.shipmentId
    const transfer = shipment.shipmentTypeEnumId === "ShpTpTransfer"
    const sum = (rows, field) => rows.reduce((total, row) => total.add(dec(row[field])), toDecimal(0))
    const products = [
        ...new Set(
            Array.from(ec.entity.find("mantle.shipment.ShipmentItem").condition("shipmentId", shipmentId).list()).map(
                row => row.productId
            )
        )
    ]
    let done = 0
    for (const productId of products) {
        const receipts = Array.from(
            ec.entity.find("mantle.product.receipt.AssetReceipt").condition({shipmentId, productId}).list()
        )
        const received = sum(receipts, "quantityAccepted").add(sum(receipts, "quantityRejected"))
        let expected
        if (transfer)
            expected = sum(
                Array.from(ec.entity.find("mantle.product.issuance.AssetIssuance").condition({shipmentId, productId}).list()),
                "quantity"
            )
        else
            expected = Array.from(ec.entity.find("mantle.shipment.ShipmentItemSource").condition({shipmentId, productId}).list())
                .filter(source => source.returnId && source.returnItemSeqId)
                .reduce((total, source) => {
                    const item = ec.entity
                        .find("mantle.order.return.ReturnItem")
                        .condition({returnId: source.returnId, returnItemSeqId: source.returnItemSeqId})
                        .one()
                    return total.add(dec(item?.returnQuantity))
                }, toDecimal(0))
        const left = expected.subtract(received)
        if (left.compare(0) <= 0) continue
        const p = {operationKey: key(formKey, productId), shipmentId, productId, quantityAccepted: left}
        ec.message.pushErrors()
        try {
            if (transfer) receiveTransfer(p)
            else receiveReturn(p)
            if (ec.message.hasError())
                ec.message.addMessage(`${productId} not received: ${ec.message.errors.join(" ")}`, "warning")
            else done++
        } finally {
            ec.message.clearErrors()
            ec.message.popErrors()
        }
    }
    if (!done) ec.message.addMessage("Nothing received", "warning")
    return {done}
}
;({moveProduct, receiveReturn, receiveTransfer, receiveAll})
