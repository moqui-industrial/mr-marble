// Which of Mantle's services ships a shipment, by its type, for Shipment Detail (ShipmentShip.xml) and the selected rows of
// Find Shipment: a sales or other outgoing shipment through ship#OutgoingShipment, which ships it only when ready and names
// each blocker; a supplier return through ship#SupplierReturn, which checks what was issued and advances the return for its
// settlement; an incoming shipment (the supplier's dispatch), a drop and a transfer through ship#Shipment, as
// ship#OutgoingShipment refuses them. CC0 plus patent grant.
// hemp: mr-marble:outline/FindShipments mr-marble:outline/ShipShipment
const PLAIN = ["ShpTpPurchase", "ShpTpSalesReturn", "ShpTpDrop", "ShpTpTransfer", "ShpTpIncoming"]
const SERVICES = {
    outgoing: "mantle.shipment.WarehouseTaskServices.ship#OutgoingShipment",
    supplierReturn: "mantle.shipment.WarehouseTaskServices.ship#SupplierReturn",
    plain: "mantle.shipment.ShipmentServices.ship#Shipment"
}

// "outgoing", "supplierReturn" or "plain" for a shipment the user sees; null for one not found, which is not shipped
function route(shipment) {
    if (!shipment) return null
    if (PLAIN.includes(shipment.shipmentTypeEnumId)) return "plain"
    return shipment.shipmentTypeEnumId === "ShpTpPurchaseReturn" ? "supplierReturn" : "outgoing"
}

;({route, service: shipment => SERVICES[route(shipment)]})
