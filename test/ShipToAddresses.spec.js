// An order's ship-to and a shipment's address on Marble's screens (mr-moqui plans/archive/Big-Reviews1.md 2.1, G:B2-5; the owner's
// Q6), as users of Marble's groups with artifact authorization on: the party screens' contact form (UpdateContactInfo,
// mounted under Party, Customer, Supplier, Order Detail and Shipment Detail) stores the party's contact information and
// changes no order or shipment, whatever the post names, and a party only for a user with the right to it (Stock changes no
// customer and no other user's account); Order Detail's address dialog posts to its own transition, which stores the address
// and sets the part's ship-to through Mantle's store#OrderPartAddress (a Buy user is refused a sales order's, and nothing is
// stored), and Shipment Detail's to its own, which sets the shipment's through store#ShipmentAddress. The rules (the order's edit permission, the part editable, the shipment unshipped, the
// organizations) are Mantle's and tested there (mr-mantle test/party/OrderShipmentAddresses).
// The shipment's packages offer the printers of the user's organizations and the shared ones, and its labels print on no other.
// Run: ./moq test mr-marble --spec ShipToAddresses
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_STA_ORG",
    FACILITY = "SPEC_STA_FAC",
    CUSTOMER = "SPEC_STA_CUST",
    ORDER = "SPEC_STA_SO",
    SHIP = "SPEC_STA_SHIP",
    SETUP = "SPEC_STA_SETUP",
    STOCK = "SPEC_STA_STOCK",
    SELL = "SPEC_STA_SELL",
    BUY = "SPEC_STA_BUY",
    SUPPLIER = "SPEC_STA_SUPP"
const since = "2000-01-01T00:00:00Z"
const ids = {}

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    system(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const one = (entity, conditions) => system(() => ec.entity.find(entity).condition(conditions).useCache(false).one())
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
// as a user with artifact authorization on, the caller signed in again after
function asUser(userId, run) {
    signIn(userId.toLowerCase())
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
// a post to a transition under the app: its errors ("" when it succeeds)
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return errors
}
function render(path, parameters, mode) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .renderMode(mode)
        .render("apps/marble/" + path, Object.assign({lastStandalone: "true"}, parameters), null)
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return {output: String(out.output || ""), errors}
}
function user(partyId, userGroupId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
    make("moqui.security.UserAccount", {
        userId: partyId,
        username: partyId.toLowerCase(),
        partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA"
    })
    make("moqui.security.UserGroupMember", {userGroupId, userId: partyId, fromDate: since})
    make("mantle.party.PartyRelationship", {
        fromPartyId: partyId,
        toPartyId: ORG,
        relationshipTypeEnumId: "PrtAgent",
        toRoleTypeId: "OrgInternal",
        fromDate: since
    })
}
const address = address1 => ({
    partyId: CUSTOMER,
    postalContactMechPurposeId: "PostalShippingDest",
    address1,
    city: "Springfield",
    postalCode: "11111",
    countryGeoId: "USA"
})
const addressCount = address1 =>
    system(() => ec.entity.find("mantle.party.contact.PostalAddress").condition({address1}).useCache(false).count())
const addressLine = contactMechId => one("mantle.party.contact.PostalAddress", {contactMechId})?.address1
const part = () => one("mantle.order.OrderPart", {orderId: ORDER, orderPartSeqId: "01"})
const segment = () => one("mantle.shipment.ShipmentRouteSegment", {shipmentId: SHIP, shipmentRouteSegmentSeqId: "01"})

spec({
    setupSpec() {
        signIn("john.doe")
        make("mantle.party.Party", {partyId: ORG, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: ORG, organizationName: "Spec ship-to seller"})
        make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
        make("mantle.facility.Facility", {facilityId: FACILITY, facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: ORG})
        make("mantle.party.Party", {partyId: CUSTOMER, partyTypeEnumId: "PtyOrganization", ownerPartyId: ORG})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Spec ship-to buyer"})
        make("mantle.party.PartyRole", {partyId: CUSTOMER, roleTypeId: "Customer"})
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtCustomer",
            fromPartyId: CUSTOMER,
            toPartyId: ORG,
            fromDate: 0
        })
        user(SETUP, "MarbleErpSetup")
        user(STOCK, "MarbleErpStock")
        user(SELL, "MarbleErpSell")
        user(BUY, "MarbleErpBuy")
        make("mantle.party.Party", {partyId: SUPPLIER, partyTypeEnumId: "PtyOrganization", ownerPartyId: ORG})
        make("mantle.party.Organization", {partyId: SUPPLIER, organizationName: "Spec ship-to supplier"})
        make("mantle.party.PartyRole", {partyId: SUPPLIER, roleTypeId: "Supplier"})
        ids.old = system(() =>
            ec.service
                .sync()
                .name("mantle.party.ContactServices.create#PostalAddress")
                .parameters({...address("1 Old Street"), contactMechPurposeId: "PostalShippingDest"})
                .call()
        ).contactMechId
        make("mantle.order.OrderHeader", {
            orderId: ORDER,
            statusId: "OrderPlaced",
            currencyUomId: "USD",
            entryDate: ec.user.nowTimestamp
        })
        make("mantle.order.OrderPart", {
            orderId: ORDER,
            orderPartSeqId: "01",
            statusId: "OrderPlaced",
            vendorPartyId: ORG,
            customerPartyId: CUSTOMER,
            postalContactMechId: ids.old
        })
        make("mantle.shipment.Shipment", {
            shipmentId: SHIP,
            shipmentTypeEnumId: "ShpTpSales",
            statusId: "ShipPacked",
            fromPartyId: ORG,
            toPartyId: CUSTOMER
        })
        make("mantle.shipment.ShipmentRouteSegment", {
            shipmentId: SHIP,
            shipmentRouteSegmentSeqId: "01",
            originFacilityId: FACILITY,
            destPostalContactMechId: ids.old
        })
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("the party screens' contact form changes no order's or shipment's address, whatever the post names", {
    when() {
        const bySetup = asUser(SETUP, () =>
            post("Party/EditParty/UpdateContactInfo/storeContactInfo", {
                ...address("2 Setup Street"),
                orderId: ORDER,
                orderPartSeqId: "01"
            })
        )
        const byStock = asUser(STOCK, () =>
            post("Shipment/ShipmentDetail/UpdateContactInfo/storeContactInfo", {
                ...address("3 Stock Street"),
                orderId: ORDER,
                orderPartSeqId: "01",
                shipmentId: SHIP,
                shipmentRouteSegmentSeqId: "01",
                shipmentSetDest: "true"
            })
        )
        // another user's account: its email resets its password
        const accountByStock = asUser(STOCK, () =>
            post("Shipment/ShipmentDetail/UpdateContactInfo/storeContactInfo", {
                partyId: SELL,
                shipmentId: SHIP,
                emailAddress: "spec.sta.stolen@example.com",
                emailContactMechPurposeId: "EmailPrimary"
            })
        )
        const stolen = system(() =>
            ec.entity.find("mantle.party.contact.ContactMech").condition({infoString: "spec.sta.stolen@example.com"}).count()
        )
        return {bySetup, byStock, accountByStock, stolen, part: part(), segment: segment()}
    },
    then({bySetup, byStock, accountByStock, stolen, part, segment}) {
        bySetup == ""
        byStock.includes("PERMISSION_DENIED") && addressCount("3 Stock Street") == 0
        accountByStock.includes("PERMISSION_DENIED") && stolen == 0
        part.postalContactMechId == ids.old
        segment.destPostalContactMechId == ids.old
    }
})

feature("Order Detail's address dialog sets the part's ship-to, and Shipment Detail's the shipment's, through Mantle", {
    when() {
        const form = asUser(SELL, () =>
            render(
                "Order/OrderDetail/UpdateContactInfo",
                {
                    orderId: ORDER,
                    partyId: CUSTOMER,
                    postalContactMechId: ids.old,
                    postalContactMechPurposeId: "PostalShippingDest"
                },
                "html"
            )
        )
        const byBuy = asUser(BUY, () =>
            post("Order/OrderDetail/storeOrderAddress", {
                ...address("6 Buy Street"),
                orderId: ORDER,
                postalContactMechId: ids.old
            })
        )
        const bySell = asUser(SELL, () =>
            post("Order/OrderDetail/storeOrderAddress", {
                ...address("4 Sell Street"),
                orderId: ORDER,
                postalContactMechId: ids.old
            })
        )
        const byStock = asUser(STOCK, () =>
            post("Shipment/ShipmentDetail/storeShipmentAddress", {
                ...address("5 Stock Street"),
                shipmentId: SHIP,
                postalContactMechId: ids.old
            })
        )
        return {form, byBuy, bySell, byStock, part: part(), segment: segment()}
    },
    then({form, byBuy, bySell, byStock, part, segment}) {
        form.errors == "" && form.output.includes("storeOrderAddress")
        byBuy.includes("PERMISSION_DENIED") && addressCount("6 Buy Street") == 0
        bySell == "" && addressLine(part.postalContactMechId) == "4 Sell Street"
        byStock == "" && addressLine(segment.destPostalContactMechId) == "5 Stock Street"
    }
})

// the party screens' other contact transitions (Mantle's create#ContactMechOther, store#, delete#PartyContactMech) still
// work for the group whose party it is (one of the organization's own, or a shared customer or supplier), and Mantle
// refuses another group's
feature("the party screens' contact transitions work for the group whose party it is", {
    when() {
        const other = (partyId, infoString) => ({
            partyId,
            infoString,
            contactMechTypeEnumId: "CmtEmailAddress",
            contactMechPurposeId: "EmailPrimary"
        })
        return {
            customerBySell: asUser(SELL, () =>
                post("Customer/EditCustomer/createContactMechOther", other(CUSTOMER, "sell.sta@example.com"))
            ),
            supplierByBuy: asUser(BUY, () =>
                post("Supplier/EditSupplier/createContactMechOther", other(SUPPLIER, "buy.sta@example.com"))
            ),
            customerByBuy: asUser(BUY, () =>
                post("Supplier/EditSupplier/createContactMechOther", other(CUSTOMER, "buy.customer@example.com"))
            ),
            purposeBySetup: asUser(SETUP, () =>
                post("Party/EditParty/storePartyContactMech", {
                    partyId: CUSTOMER,
                    contactMechId: ids.old,
                    contactMechPurposeId: "PostalBilling"
                })
            ),
            removeBySetup: asUser(SETUP, () =>
                post("Party/EditParty/removeContactInfo", {
                    partyId: CUSTOMER,
                    contactMechId: ids.old,
                    contactMechPurposeId: "PostalBilling"
                })
            )
        }
    },
    then(r) {
        r.customerBySell == ""
        r.supplierByBuy == ""
        r.customerByBuy.includes("PERMISSION_DENIED")
        r.purposeBySetup == ""
        r.removeBySetup == ""
    }
})

// the rates of the two pages' method drop-downs are read by POST (getShippingOptions: the carriers are asked), as the page
// is drawn and again on each change: an address the carrier corrects (test/service's CorrectedRates) stays off the order and
// the shipment, where it was written. Mantle's services keep it for a caller that does not say otherwise, which is the control
feature("the rates of the method drop-downs keep no address a carrier corrects", {
    given() {
        const carrier = {carrierPartyId: "SPEC_STA_CARR", shipmentMethodEnumId: "ShMthGround"}
        const productStoreId = "SPEC_STA_STORE",
            shippingGatewayConfigId = "SPEC_STA_GW"
        make("mantle.party.Party", {partyId: carrier.carrierPartyId, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: carrier.carrierPartyId, organizationName: "Spec ship-to carrier"})
        make("mantle.shipment.carrier.CarrierShipmentMethod", {...carrier, description: "Spec ground"})
        make("mantle.shipment.carrier.ShippingGatewayConfig", {
            shippingGatewayConfigId,
            description: "Spec correcting carrier",
            getShippingRatesBulkName: "marble.ratetest.RateTestServices.get#CorrectedRates"
        })
        make("mantle.product.store.ProductStore", {productStoreId, organizationPartyId: ORG, storeName: "Spec ship-to store"})
        make("mantle.product.store.ProductStoreShipOption", {productStoreId, ...carrier})
        make("mantle.product.store.ProductStoreShippingGateway", {
            productStoreId,
            shippingGatewayConfigId,
            carrierPartyId: carrier.carrierPartyId
        })
        for (const address1 of ["8 Asked Street", "9 Corrected Street"])
            ids[address1] = system(() =>
                ec.service.sync().name("mantle.party.ContactServices.create#PostalAddress").parameters(address(address1)).call()
            ).contactMechId
        make("mantle.facility.FacilityContactMech", {
            facilityId: FACILITY,
            contactMechId: ids.old,
            contactMechPurposeId: "PostalShippingOrigin",
            fromDate: since
        })
        make("mantle.order.OrderHeader", {
            orderId: ORDER + "_RATE",
            statusId: "OrderPlaced",
            productStoreId,
            currencyUomId: "USD",
            entryDate: ec.user.nowTimestamp
        })
        make("mantle.order.OrderPart", {
            orderId: ORDER + "_RATE",
            orderPartSeqId: "01",
            statusId: "OrderPlaced",
            vendorPartyId: ORG,
            customerPartyId: CUSTOMER,
            facilityId: FACILITY,
            postalContactMechId: ids["8 Asked Street"]
        })
        make("mantle.shipment.Shipment", {
            shipmentId: SHIP + "_RATE",
            shipmentTypeEnumId: "ShpTpSales",
            statusId: "ShipPacked",
            productStoreId,
            fromPartyId: ORG,
            toPartyId: CUSTOMER
        })
        make("mantle.shipment.ShipmentRouteSegment", {
            shipmentId: SHIP + "_RATE",
            shipmentRouteSegmentSeqId: "01",
            originFacilityId: FACILITY,
            destPostalContactMechId: ids["8 Asked Street"]
        })
        make("mantle.shipment.ShipmentPackage", {shipmentId: SHIP + "_RATE", shipmentPackageSeqId: "01", weight: "1", weightUomId: "WT_lb"})
    },
    when() {
        const order = {orderId: ORDER + "_RATE", orderPartSeqId: "01"},
            shipment = {shipmentId: SHIP + "_RATE"}
        const read = (path, parameters) => {
            const out = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/" + path, parameters, "post")
            return JSON.parse(String(out.output))
        }
        const kept = () => [
            addressLine(one("mantle.order.OrderPart", order).postalContactMechId),
            addressLine(one("mantle.shipment.ShipmentRouteSegment", {...shipment, shipmentRouteSegmentSeqId: "01"}).destPostalContactMechId)
        ]
        const orderRates = asUser(SELL, () => read("Order/OrderDetail/getShippingOptions", order))
        const shipmentRates = asUser(STOCK, () => read("Shipment/ShipmentDetail/getShippingOptions", shipment))
        const afterReads = kept()
        system(() => {
            const productStoreId = "SPEC_STA_STORE"
            ec.service.sync().name("mantle.product.StoreServices.get#StoreShippingOptions")
                .parameters({productStoreId, ...order, getRates: true}).call()
            ec.service.sync().name("mantle.shipment.ShipmentInfoServices.get#ShipmentShippingOptions")
                .parameters({...shipment, getRates: true}).call()
        })
        return {orderRates, shipmentRates, afterReads, afterServices: kept()}
    },
    then({orderRates, shipmentRates, afterReads, afterServices}) {
        // the carrier was asked: its rate is shown
        orderRates.length == 1 && orderRates[0].label.includes("7.00")
        shipmentRates.length == 1 && shipmentRates[0].label.endsWith(" 7")
        afterReads.join() == "8 Asked Street,8 Asked Street"
        afterServices.join() == "9 Corrected Street,9 Corrected Street"
    }
})

feature("a shipment's packages offer the printers of the user's organizations and the shared ones, and labels print on no other", {
    given() {
        const other = "SPEC_STA_ORG2"
        make("mantle.party.Party", {partyId: other, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.PartyRole", {partyId: other, roleTypeId: "OrgInternal"})
        for (const [networkPrinterId, ownerPartyId] of [
            ["SPEC_STA_PRT_OWN", ORG],
            ["SPEC_STA_PRT_SHARED", null],
            ["SPEC_STA_PRT_OTHER", other]
        ])
            make("moqui.basic.print.NetworkPrinter", {
                networkPrinterId,
                ownerPartyId,
                description: "Printer " + networkPrinterId,
                serverHost: "127.0.0.1",
                serverPort: 1
            })
        make("mantle.shipment.ShipmentPackage", {shipmentId: SHIP, shipmentPackageSeqId: "01"})
        make("mantle.shipment.ShipmentPackageRouteSeg", {
            shipmentId: SHIP,
            shipmentPackageSeqId: "01",
            shipmentRouteSegmentSeqId: "01",
            labelUrl: "https://labels.example.com/1.pdf"
        })
        // a package with no route row that the user sees
        make("mantle.shipment.ShipmentPackage", {shipmentId: SHIP, shipmentPackageSeqId: "02"})
        // their default is a printer that is the other organization's now
        make("moqui.security.UserPreference", {
            userId: STOCK,
            preferenceKey: "Shipment.networkPrinterId.default",
            preferenceValue: "SPEC_STA_PRT_OTHER"
        })
    },
    when() {
        const print = (path, parameters) =>
            post(path + "/printShipmentLabels", Object.assign({shipmentId: SHIP, makeDefaultPrinter: "true"}, parameters))
        return asUser(STOCK, () => ({
            packages: render("Shipment/ShipmentPackages", {shipmentId: SHIP}, "qvt"),
            byDefault: print("Shipment/ShipmentPackages", {}),
            named: print("Shipping/PackShipment/PackSummary", {networkPrinterId: "SPEC_STA_PRT_OTHER"})
        }))
    },
    then({packages, byDefault, named}) {
        packages.errors == ""
        packages.output.includes("Printer SPEC_STA_PRT_OWN") && packages.output.includes("Printer SPEC_STA_PRT_SHARED")
        !packages.output.includes("SPEC_STA_PRT_OTHER")
        // the second package is shown without its route row's values, which its form does not offer to change either
        !packages.output.includes("Error rendering")
        packages.output.includes("Package 01") && packages.output.includes("Package 02")
        packages.output.split('name="returnTrackingCode"').length == 2
        byDefault.includes("choose another printer")
        named.includes("choose another printer")
    }
})
