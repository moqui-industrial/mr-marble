// Packed shipments for the acceptance walk. The gateway is Mantle's in-process carrier and issues real PDF bytes.
const call = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call()
spec({ setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        try {
            const org = "SPRT_ORG"
            call("create#mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            call("create#mantle.party.Organization", {partyId: org, organizationName: "Printer test"})
            call("create#mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
            call("create#mantle.party.PartySetting", {partyId: org, partySettingTypeId: "ShippingTestGatewayAllowed", settingValue: "Y"})
            call("create#mantle.facility.Facility", {facilityId: "SPRT_WH", facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: org})
            for (const shipmentId of ["SPRT_ONE", "SPRT_TWO"]) {
                call("create#mantle.shipment.Shipment", {shipmentId, shipmentTypeEnumId: "ShpTpSales",
                    statusId: "ShipPacked", fromPartyId: org, toPartyId: "JoeDist", costUomId: "USD"})
                const segment = {shipmentId, shipmentRouteSegmentSeqId: "01"}
                call("create#mantle.shipment.ShipmentRouteSegment", {...segment, originFacilityId: "SPRT_WH",
                    originPostalContactMechId: "ORG_ZIZI_RTL_SA", destPostalContactMechId: "JoeDistAddr",
                    carrierPartyId: "TEST_CARRIER", shipmentMethodEnumId: "ShMthGround", shippingGatewayConfigId: "TEST_SHIPPING"})
                for (const shipmentPackageSeqId of ["01", "02"]) {
                    call("create#mantle.shipment.ShipmentPackage", {shipmentId, shipmentPackageSeqId, weight: 2, weightUomId: "WT_lb"})
                    call("create#mantle.shipment.ShipmentPackageRouteSeg", {...segment, shipmentPackageSeqId})
                }
            }
        } finally { ec.artifactExecution.enableAuthz() }
    }
})
feature("two packed shipments for desk and network print routing", {
    expect() {
        ec.entity.find("mantle.shipment.ShipmentPackage").condition({shipmentId:"SPRT_TWO"}).disableAuthz().count() == 2
    }
})
