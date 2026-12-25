// A sister company's shipment on Marble's pages (Shipment Items, Pack Items; Mantle's test/shipment/SisterWarehouse has the
// services): a Stock user of the organization whose facility it leaves packs a part of its line, a product of the sister's, from
// the sister's stock, and both pages keep the line, with its product's name, what was issued and its Unpack. Artifact
// authorization is on for the user's requests; each page renders once, in qvt.
// Run: ./moq test mr-marble --spec SisterShipment
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_SS_ORG",
    SISTER = "SPEC_SS_SISTER",
    CUSTOMER = "SPEC_SS_CUST",
    FACILITY = "SPEC_SS_FAC",
    PRODUCT = "SPEC_SS_P1",
    WORKER = "SPEC_SS_STOCK"
const since = "2000-01-01T00:00:00Z"
const PRODUCT_NAME = "Sister shipment widget"

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const serve = (name, values) => ec.service.sync().name(name).parameters(values).call()
const make = (entity, values) => serve("create#" + entity, values)
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
function asWorker(run) {
    signIn(WORKER.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// a request under the app: its errors ("" when it succeeds) and its output
function request(path, parameters, method) {
    const test = ec.screen.makeTest().rootScreen(webroot)
    const out = (method ? test : test.renderMode("qvt")).render("apps/marble/" + path, parameters, method || null)
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return {errors, output: String(out.output || "")}
}

spec({
    setupSpec() {
        signIn("john.doe")
        system(() => {
            for (const [partyId, roleTypeId] of [
                [ORG, "OrgInternal"],
                [SISTER, "OrgInternal"],
                [CUSTOMER, "Customer"]
            ]) {
                make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
                make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
                make("mantle.party.PartyRole", {partyId, roleTypeId})
            }
            make("mantle.facility.Facility", {
                facilityId: FACILITY,
                facilityTypeEnumId: "FcTpWarehouse",
                ownerPartyId: ORG,
                assetAllowOtherOwner: "Y"
            })
            make("mantle.product.Product", {
                productId: PRODUCT,
                productName: PRODUCT_NAME,
                ownerPartyId: SISTER,
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory",
                amountUomId: "OTH_ea"
            })
            make("mantle.party.Party", {partyId: WORKER, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: WORKER, firstName: "Spec", lastName: "Stock"})
            make("moqui.security.UserAccount", {
                userId: WORKER,
                username: WORKER.toLowerCase(),
                partyId: WORKER,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpStock", userId: WORKER, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: WORKER,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            // the sister's stock at our facility
            serve("mantle.product.AssetServices.receive#Asset", {
                productId: PRODUCT,
                quantity: 5,
                facilityId: FACILITY,
                ownerPartyId: SISTER,
                assetTypeEnumId: "AstTpInventory",
                statusId: "AstAvailable"
            })
        })
    }
})

feature("a sister company's line, packed in part, stays on Shipment Items and Pack Items with its issuance", {
    when() {
        const shipmentId = system(() => {
            const {orderId, orderPartSeqId} = serve("mantle.order.OrderServices.create#Order", {
                vendorPartyId: SISTER,
                customerPartyId: CUSTOMER,
                currencyUomId: "USD",
                facilityId: FACILITY
            })
            serve("mantle.order.OrderServices.add#OrderProductQuantity", {
                orderId,
                orderPartSeqId,
                productId: PRODUCT,
                quantity: 2,
                unitAmount: 4
            })
            serve("mantle.order.OrderServices.place#Order", {orderId})
            serve("mantle.order.OrderServices.approve#Order", {orderId})
            return serve("mantle.shipment.ShipmentServices.create#OrderPartShipment", {
                orderId,
                orderPartSeqId,
                originFacilityId: FACILITY,
                createPackage: true
            }).shipmentId
        })
        const [packed, items, pack] = asWorker(() => [
            request("Shipping/PackShipment/PackItems/packShipmentProduct", {shipmentId, productId: PRODUCT, quantity: "1"}, "post"),
            request("Shipment/ShipmentItems", {shipmentId, lastStandalone: "true"}),
            request("Shipping/PackShipment/PackItems", {shipmentId, lastStandalone: "true"})
        ])
        const issuances = rows("mantle.product.issuance.AssetIssuance", {shipmentId})
        return {packed, items, pack, issuances}
    },
    then({packed, items, pack, issuances}) {
        packed.errors == ""
        issuances.length == 1 && issuances[0].organizationPartyId == SISTER
        items.errors == "" && pack.errors == ""
        items.output.includes(PRODUCT_NAME) && pack.output.includes(PRODUCT_NAME)
        items.output.includes("unpackItemIssuance") && items.output.includes(issuances[0].assetIssuanceId)
        pack.output.includes("unpackItemIssuance") && pack.output.includes(issuances[0].assetIssuanceId)
    }
})
