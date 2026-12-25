// Two organizations with matching stock, sales, shipments and returns. Exercise both the permissive
// Marble filters and (when installed) the strict Mantle filters of BOSS, with authorization enabled.
const ORGS = ["A", "B"]
const id = (name, org) => "SPEC_VFA_" + name + "_" + org
const since = "2000-01-01T00:00:00Z"
const CUSTOMER = "SPEC_VFA_CUST"
const num = value => (value == null ? null : typeof value.toNumber == "function" ? value.toNumber() : Number(value))
const marbleArea = "component://mr-marble/screen/SimpleScreens/Shipping.xml"
const bossArea = "component://mr-boss/screen/Warehouse.xml"
const commerceArea = "component://mr-boss/screen/Commerce.xml"

// Include comparison-only aliases in explicit selects, especially in aggregate views.
const VIEWS = {
    "mantle.facility.FacilityShippingReservationSummary": ["oitmOrganizationPartyId", "oitmBuyerOrganizationPartyId", "astOwnerPartyId", "astFacilityId"],
    "mantle.facility.FacilityShippingSummary": ["oitmOrganizationPartyId", "oitmBuyerOrganizationPartyId", "oitmOrderItemSeqId"],
    "mantle.order.OrderItemAndPartSummary": ["ohdrOrganizationPartyId", "ohdrBuyerOrganizationPartyId", "ohdrOrderId"],
    "mantle.shipment.carrier.CarrierShipmentMethodDetail": ["cptyOwnerPartyId"],
    "mantle.shipment.ShipmentItemSourceOrderItem": ["shmtFromPartyId", "shmtToPartyId"],
    "mantle.product.issuance.AssetIssuanceLotSummary": ["astOwnerPartyId", "astFacilityId"],
    "mantle.order.return.ReturnItemQuantity": ["rtitReturnVendorPartyId", "rtitReturnCustomerPartyId"],
    "mantle.ledger.transaction.AcctgTransEntryReceiptSummary": ["astOwnerPartyId"],
    "mantle.product.asset.AssetPoolStoreDetail": ["pdstProductStoreId"],
    "mantle.product.asset.AssetAndProduct": ["prodOwnerPartyId"],
    "mantle.account.financial.FinancialAccountAndOwner": ["optyOwnerPartyId"],
    "mantle.account.invoice.InvoiceDuePortionOpen": ["dsInvoiceFromPartyId", "dsInvoiceToPartyId", "dsInvoiceOverrideOrgPartyId"],
    "mantle.account.invoice.InvoiceItemOnlySummary": ["ivcFromPartyId", "ivcToPartyId", "ivcOverrideOrgPartyId"],
    "mantle.account.invoice.InvoiceProductSalesSummary": ["prodOwnerPartyId"],
    "mantle.account.invoice.InvoiceItemAndDetail": ["iitmInvoiceFromPartyId", "iitmInvoiceToPartyId", "iitmInvoiceOverrideOrgPartyId"],
    "mantle.facility.FacilityAndPartyDetail": ["ptyOwnerPartyId"],
    "mantle.humanres.employment.TimeEntryRiskClass": ["facOwnerPartyId"],
    "mantle.order.ShipmentCountByItemSource": ["shmtFromPartyId", "shmtToPartyId"],
    "mantle.product.asset.AssetSummaryCategoryFeatureView": ["prodOwnerPartyId"],
    "mantle.product.receipt.AssetReceiptAndOwner": ["astFacilityId"],
    "mantle.product.issuance.AssetIssuanceAndOwner": ["astFacilityId"],
    "mantle.product.feature.ProductAndFeatureAndFeatureAppl": ["pfetOwnerPartyId"],
    "mantle.request.RequestItemAndProduct": ["prodOwnerPartyId"],
    "mantle.request.RequestAndFacilityAndStatus": ["facOwnerPartyId"],
    "mantle.work.effort.WorkEffortDetailAndPartyDetail": ["ptyOwnerPartyId"],
    "mantle.work.effort.WorkEffortAndFacilityAndOwnerDetail": ["facOwnerPartyId"],
    "mantle.work.time.TimeEntryAndWorkEffortPartyDetail": ["ptyOwnerPartyId"],
    "mantle.order.return.StoreReturnItemView": ["rtnhOrganizationPartyId", "rtnhIntercompany", "ritmReturnVendorPartyId", "ritmReturnCustomerPartyId"],
    "mantle.order.return.ReturnableReceiptView": ["shpmFromPartyId", "shpmToPartyId"],
    "mantle.other.budget.BudgetItemAndDetail": ["bidetOrganizationPartyId"],
    "mantle.product.asset.ProductLastCount": ["picOrganizationPartyId"]
}
// a view's field and the value that names each organization's row of the fixture
const PROBES = {
    "mantle.order.OrderPartFindView": ["orderId", org => id("ORD", org)],
    "mantle.order.return.ReturnHeaderDetail": ["returnId", org => id("RTN", org)],
    "mantle.shipment.ShipmentFindView": ["shipmentId", org => id("SHP", org)],
    "mantle.party.FindPartyView": ["partyId", org => id("USER", org)],
    "marble.order.OrderItemReceiving": ["orderId", org => id("ORD", org)],
    "mantle.product.issuance.AssetIssuanceAndOrderPart": ["assetIssuanceId", org => id("ISS", org)],
    "mantle.product.asset.Container": ["containerId", org => id("BOX", org)],
    "mantle.product.asset.ContainerAndAsset": ["containerId", org => id("BOX", org)],
    "mantle.product.asset.LotAndAsset": ["lotId", org => id("LOT", org)],
    // The same shared product on both assets prevents the product filter from masking a missing asset filter.
    "mantle.product.asset.Asset": ["assetId", org => id("SHARED", org)],
    "mantle.product.asset.AssetFindView": ["assetId", org => id("SHARED", org)],
    "mantle.facility.FacilityShippingReservationSummary": ["orderId", org => id("ORD", org)],
    "mantle.facility.FacilityShippingSummary": ["facilityId", org => id("FAC", org)],
    "mantle.order.OrderItemAndPartSummary": ["orderId", org => id("ORD", org)],
    "mantle.shipment.carrier.CarrierShipmentMethodDetail": ["carrierPartyId", org => id("CAR", org)],
    "mantle.shipment.ShipmentItemSourceOrderItem": ["shipmentId", org => id("SHP", org)],
    "mantle.product.issuance.AssetIssuanceLotSummary": ["productId", org => id("PROD", org)],
    "mantle.order.return.ReturnItemQuantity": ["orderId", org => id("ORD", org)],
    "mantle.ledger.transaction.AcctgTransEntryReceiptSummary": ["assetId", org => id("AST", org)],
    "mantle.product.asset.AssetAndProduct": ["assetId", org => id("SHARED", org)],
    "mantle.order.ShipmentCountByItemSource": ["orderId", org => id("ORD", org)],
    "mantle.product.receipt.AssetReceiptAndOwner": ["assetReceiptId", org => id("RCT", org)],
    "mantle.product.issuance.AssetIssuanceAndOwner": ["assetIssuanceId", org => id("ISS", org)],
    "mantle.order.return.StoreReturnItemView": ["returnId", org => id("RTN", org)],
    "mantle.order.return.ReturnableReceiptView": ["assetReceiptId", org => id("RCT", org)]
}
const areas = [marbleArea]
const sharedProduct = "SPEC_VFA_SHARED"
const mixed = "SPEC_VFA_MIXED"
const empty = "SPEC_VFA_EMPTY"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
function make(entity, values) {
    sys(() => call("create#" + entity, values))
}
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
// run as an organization's user with artifact authorization on, under an area (its authorization and entity filters)
function asUser(org, area, run) {
    signIn(id("USER", org).toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        sys(() => call("mantle.party.PartyServices.setup#UserOrganizationInfo", {}))
        return ec.artifactExecution.runAsUser(area, run)
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
const all = view => ec.entity.find(view).useCache(false)
function probe(view, org) {
    const [field, value] = PROBES[view]
    // Just the identity, as a search would select it. Selecting all columns of OrderPartFindView also
    // requires a postal address and excludes a pickup order.
    return all(view).condition(field, value(org)).selectField(field)
}

spec({
    setupSpec() {
        signIn("john.doe")
        const now = ec.user.nowTimestamp
        const groups = ["MarbleErpStock", "MarbleErpSell"]
        if (ec.factory.getComponentBaseLocations()["mr-boss"]) {
            areas.push(bossArea)
            groups.push("BOSS_WAREHOUSE", "BOSS_COMMERCE")
        }
        make("mantle.product.Product", {
            productId: sharedProduct, pseudoId: sharedProduct, productName: "Shared product",
            productTypeEnumId: "PtAsset", assetTypeEnumId: "AstTpInventory"
        })
        for (const lotId of [mixed, empty]) make("mantle.product.asset.Lot", {lotId, lotNumber: lotId})
        make("mantle.product.asset.Container", {containerId: "SPEC_VFA_LOOSE"})
        make("mantle.party.Party", {partyId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Spec view filter customer"})
        make("mantle.party.PartyRole", {partyId: CUSTOMER, roleTypeId: "Customer"})
        for (const org of ORGS) {
            const ORG = id("ORG", org),
                FAC = id("FAC", org),
                PROD = id("PROD", org),
                AST = id("AST", org),
                ORD = id("ORD", org),
                SHP = id("SHP", org),
                USER = id("USER", org)
            make("mantle.party.Party", {partyId: ORG, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: ORG, organizationName: "Spec " + ORG})
            make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
            make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: ORG, baseCurrencyUomId: "USD"})
            make("mantle.facility.Facility", {
                facilityId: FAC,
                facilityName: "Spec " + FAC,
                facilityTypeEnumId: "FcTpWarehouse",
                ownerPartyId: ORG
            })
            make("mantle.facility.FacilityLocation", {facilityId: FAC, locationSeqId: "PICK1", locationTypeEnumId: "FltPick"})
            // the user: a member of the Marble stock and sell groups and of the BOSS warehouse and commerce groups
            make("mantle.party.Party", {partyId: USER, partyTypeEnumId: "PtyPerson", ownerPartyId: ORG})
            make("mantle.party.PartyRole", {partyId: USER, roleTypeId: "Customer"})
            make("mantle.party.Person", {partyId: USER, firstName: "Spec", lastName: USER})
            make("moqui.security.UserAccount", {
                userId: USER,
                username: USER.toLowerCase(),
                partyId: USER,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            for (const userGroupId of groups)
                make("moqui.security.UserGroupMember", {userGroupId, userId: USER, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: USER,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            // a product and stock of the organization
            make("mantle.product.Product", {
                productId: PROD,
                pseudoId: PROD,
                productName: "Spec " + PROD,
                ownerPartyId: ORG,
                productTypeEnumId: "PtAsset",
                assetTypeEnumId: "AstTpInventory"
            })
            make("mantle.product.asset.Container", {containerId: id("BOX", org), facilityId: FAC})
            make("mantle.product.asset.Lot", {lotId: id("LOT", org), lotNumber: id("LOT", org)})
            make("mantle.product.asset.Asset", {
                assetId: id("SHARED", org), lotId: mixed, productId: sharedProduct,
                assetTypeEnumId: "AstTpInventory", statusId: "AstAvailable",
                facilityId: FAC, ownerPartyId: ORG
            })
            make("mantle.product.asset.Asset", {
                assetId: AST,
                lotId: id("LOT", org),
                assetTypeEnumId: "AstTpInventory",
                statusId: "AstAvailable",
                productId: PROD,
                ownerPartyId: ORG,
                facilityId: FAC,
                locationSeqId: "PICK1",
                hasQuantity: "Y",
                quantityOnHandTotal: 5,
                availableToPromiseTotal: 3
            })
            // an approved sales order of the organization at its warehouse, a line reserved against the stock
            make("mantle.order.OrderHeader", {orderId: ORD, statusId: "OrderApproved", currencyUomId: "USD", entryDate: now, placedDate: now})
            make("mantle.order.OrderPart", {
                orderId: ORD,
                orderPartSeqId: "01",
                statusId: "OrderApproved",
                vendorPartyId: ORG,
                customerPartyId: CUSTOMER,
                facilityId: FAC
            })
            make("mantle.order.OrderItem", {
                orderId: ORD,
                orderItemSeqId: "01",
                orderPartSeqId: "01",
                productId: PROD,
                itemTypeEnumId: "ItemProduct",
                quantity: 2,
                unitAmount: 5
            })
            make("mantle.product.issuance.AssetReservation", {
                assetReservationId: id("RES", org),
                assetId: AST,
                productId: PROD,
                orderId: ORD,
                orderItemSeqId: "01",
                quantity: 2,
                quantityNotAvailable: 0,
                quantityNotIssued: 2
            })
            // a shipment of the order, with an issuance
            make("mantle.shipment.Shipment", {shipmentId: SHP, shipmentTypeEnumId: "ShpTpSales", statusId: "ShipInput", fromPartyId: ORG, toPartyId: CUSTOMER})
            make("mantle.shipment.ShipmentRouteSegment", {shipmentId: SHP, shipmentRouteSegmentSeqId: "01"})
            make("mantle.shipment.ShipmentItem", {shipmentId: SHP, productId: PROD, quantity: 2})
            make("mantle.shipment.ShipmentItemSource", {
                shipmentItemSourceId: id("SIS", org),
                shipmentId: SHP,
                productId: PROD,
                orderId: ORD,
                orderItemSeqId: "01",
                statusId: "SisPending",
                quantity: 2,
                quantityNotHandled: 2
            })
            make("mantle.product.issuance.AssetIssuance", {
                assetIssuanceId: id("ISS", org),
                organizationPartyId: ORG,
                assetId: AST,
                orderId: ORD,
                orderItemSeqId: "01",
                shipmentId: SHP,
                productId: PROD,
                issuedDate: now,
                quantity: 1
            })
            // a customer return of the order line
            make("mantle.order.return.ReturnHeader", {
                returnId: id("RTN", org),
                statusId: "ReturnRequested",
                vendorPartyId: ORG,
                customerPartyId: CUSTOMER,
                entryDate: now,
                currencyUomId: "USD"
            })
            make("mantle.order.return.ReturnItem", {
                returnId: id("RTN", org),
                returnItemSeqId: "01",
                productId: PROD,
                orderId: ORD,
                orderItemSeqId: "01",
                statusId: "ReturnRequested",
                returnQuantity: 1
            })
            // a receipt of the stock with a ledger transaction
            make("mantle.product.receipt.AssetReceipt", {
                assetReceiptId: id("RCT", org),
                organizationPartyId: ORG,
                assetId: AST,
                productId: PROD,
                orderId: ORD,
                orderItemSeqId: "01",
                shipmentId: SHP,
                receivedDate: now,
                quantityAccepted: 5
            })
            make("mantle.ledger.transaction.AcctgTrans", {
                acctgTransId: id("ATX", org),
                acctgTransTypeEnumId: "AttInventoryReceipt",
                organizationPartyId: ORG,
                transactionDate: now,
                isPosted: "N",
                amountUomId: "USD",
                assetReceiptId: id("RCT", org)
            })
            make("mantle.ledger.transaction.AcctgTransEntry", {
                acctgTransId: id("ATX", org),
                acctgTransEntrySeqId: "01",
                debitCreditFlag: "D",
                amount: 25,
                assetId: AST
            })
            // a carrier the organization owns, with a shipment method
            make("mantle.party.Party", {partyId: id("CAR", org), partyTypeEnumId: "PtyOrganization", ownerPartyId: ORG})
            make("mantle.party.Organization", {partyId: id("CAR", org), organizationName: "Spec carrier " + org})
            make("mantle.shipment.carrier.CarrierShipmentMethod", {carrierPartyId: id("CAR", org), shipmentMethodEnumId: "ShMthGround"})
            // a store of the organization in an asset pool
            make("mantle.product.store.ProductStore", {productStoreId: id("STORE", org), storeName: "Spec store " + org, organizationPartyId: ORG})
            make("mantle.product.asset.AssetPool", {assetPoolId: id("POOL", org), pseudoId: id("POOL", org), ownerPartyId: ORG})
            make("mantle.product.asset.AssetPoolStore", {
                assetPoolStoreId: id("APS", org),
                assetPoolId: id("POOL", org),
                productStoreId: id("STORE", org),
                fromDate: since
            })
            // a second store of the same organization in the same pool: only the store filter can tell the two apart
            make("mantle.product.store.ProductStore", {productStoreId: id("STORE2", org), storeName: "Spec second store " + org, organizationPartyId: ORG})
            make("mantle.product.store.ProductStoreParty", {
                productStoreId: id("STORE", org), partyId: USER, roleTypeId: "StoreStaff", fromDate: since
            })
            for (const productStoreId of [id("STORE", org), id("STORE2", org)]) {
                make("mantle.product.store.ProductStorePromotion", {
                    productStoreId, storePromotionId: productStoreId + "_PROMO", serviceRegisterId: "FlatDiscount"
                })
                make("mantle.order.StoreCheckout", {
                    productStoreId, storeCheckoutId: productStoreId + "_CHECKOUT", statusId: "ScoPlacementPending", createdDate: now
                })
            }
            make("mantle.product.asset.AssetPoolStore", {
                assetPoolStoreId: id("APS2", org),
                assetPoolId: id("POOL", org),
                productStoreId: id("STORE2", org),
                fromDate: since
            })
        }
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("comparison aliases can be selected, and both areas can read the views", {
    when() {
        const errors = []
        for (const area of areas)
            asUser("A", area, () => {
                for (const [view, aliases] of Object.entries(VIEWS)) {
                    try {
                        all(view).selectField(aliases).limit(1).list()
                        if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
                    } catch (error) {
                        errors.push(area + " " + view + " " + error.message)
                        ec.message.clearErrors()
                    }
                }
            })
        return {errors}
    },
    then({errors}) {
        errors == []
    }
})

feature("only the user's organization is visible, including empty containers and mixed lots", {
    when() {
        const wrong = []
        for (const area of areas)
            for (const org of ORGS) {
                const other = org == "A" ? "B" : "A"
                asUser(org, area, () => {
                    for (const view of Object.keys(PROBES)) {
                        const own = Number(probe(view, org).count())
                        const foreign = Number(probe(view, other).count())
                        if (!(own > 0 && foreign === 0)) wrong.push([area, org, view, own, foreign])
                    }
                    const lots = all("mantle.product.asset.LotAndAsset")
                    const stock = Array.from(lots.condition("lotId", mixed).selectField("assetId").list())
                    if (stock.length !== 1 || stock[0].assetId !== id("SHARED", org)) wrong.push([area, org, "mixed lot"])
                    if (!all("mantle.product.asset.LotAndAsset").condition("lotId", empty).count()) wrong.push([area, org, "empty lot"])
                    if (!all("mantle.product.asset.ContainerAndAsset").condition("containerId", "SPEC_VFA_LOOSE").count())
                        wrong.push([area, org, "unplaced container"])
                })
            }
        return {wrong}
    },
    then({wrong}) {
        wrong == []
    }
})

feature("what was issued for an order line counts whoever owned the stock, and the other organization still finds no line of it", {
    when() {
        // one of the line's two pieces is from the other organization's stock, issued in its books
        make("mantle.product.issuance.AssetIssuance", {
            assetIssuanceId: "SPEC_VFA_ISS_SISTER",
            organizationPartyId: id("ORG", "B"),
            assetId: id("AST", "B"),
            orderId: id("ORD", "A"),
            orderItemSeqId: "01",
            productId: id("PROD", "A"),
            issuedDate: ec.user.nowTimestamp,
            quantity: 1
        })
        const issued = org =>
            asUser(org, marbleArea, () =>
                ["mantle.order.OrderItemShipBillSummary", "marble.order.OrderItemDeliveryBilling"].map(view =>
                    Array.from(all(view).condition("orderId", id("ORD", "A")).selectField("orderId,orderItemSeqId,issuedQuantity").list()).map(row =>
                        num(row.issuedQuantity)
                    )
                )
            )
        return {a: issued("A"), b: issued("B")}
    },
    then({a, b}) {
        a == [[2], [2]]
        b == [[], []]
    }
})

feature("Marble's lot selector and palette admit empty and mixed lots and exclude foreign-only lots", {
    when() {
        return asUser("A", marbleArea, () => {
            const choices = term => {
                const response = ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .render("apps/marble/Asset/Asset/FindAsset/getLotList", {term}, null)
                return JSON.parse(response.output).map(row => row.value).sort()
            }
            const records = ec.resource.script("component://mr-marble/service/marble/RecordCodes.js")
            const links = records.execute("search", {text: "lo SPEC_VFA_"}).rows
            return {
                partial: choices("SPEC_VFA_"),
                exact: choices(id("LOT", "B")),
                lots: links.map(row => row.url.split("lotId=")[1]).filter(Boolean).sort()
            }
        })
    },
    then({partial, exact, lots}) {
        partial == [empty, id("LOT", "A"), mixed]
        exact == []
        lots == partial
    }
})

feature("Marble reads stores of the organization and only Commerce narrows them to the staff assignment", {
    when() {
        const read = area => asUser("A", area, () => {
            try {
                // Even a Commerce context carried over to Marble cannot narrow its own Sell grant.
                if (areas.includes(bossArea)) sys(() => call("ironstone.commerce.ContextServices.setup#StoreScope", {}))
                const visible = (entity, key, keyValue) => !!all(entity).condition(key, keyValue).one()
                return [id("STORE", "A"), id("STORE2", "A"), id("STORE", "B")].map(store => [
                    visible("mantle.product.store.ProductStorePromotion", "storePromotionId", store + "_PROMO"),
                    visible("mantle.order.StoreCheckout", "storeCheckoutId", store + "_CHECKOUT"),
                    !!all("mantle.product.asset.AssetPoolStore").condition("productStoreId", store).count()
                ])
            } finally {
                delete ec.user.context.commerceStoreIds
            }
        })
        return {
            marble: read("component://mr-marble/screen/SimpleScreens/ProductStore.xml"),
            commerce: areas.includes(bossArea) ? read(commerceArea) : null
        }
    },
    then({marble, commerce}) {
        marble == [[true, true, true], [true, true, true], [false, false, false]]
        commerce == null || commerce == [[true, true, true], [false, false, false], [false, false, false]]
    }
})

feature("a store's staff see their own store's asset pools and not another store's", {
    when() {
        if (!areas.includes(bossArea)) skip("BOSS Commerce is not installed")
        const view = "mantle.product.asset.AssetPoolStoreDetail"
        const seen = {}
        for (const org of ORGS)
            seen[org] = asUser(org, commerceArea, () => {
                ec.user.context.commerceStoreIds = [id("STORE", org)]
                try {
                    const stores = [id("STORE", org), id("STORE2", org), id("STORE", org == "A" ? "B" : "A")]
                    return stores.map(store => Number(all(view).condition("productStoreId", store).count()))
                } finally {
                    ec.user.context.commerceStoreIds = null
                }
            })
        return {a: seen.A, b: seen.B}
    },
    then({a, b}) {
        // own store, the organization's other store, the other organization's store
        a == [1, 0, 0]
        b == [1, 0, 0]
    }
})

feature("the Marble shipping dashboard lists the user's organization's reserved order lines", {
    when() {
        // the dashboard's two finds, for the given facilities
        const reservedRows = facilityIds =>
            Array.from(
                ec.entity
                    .find("mantle.facility.FacilityShippingReservationSummary")
                    .condition("partStatusId", "OrderApproved")
                    .condition("facilityId", "in", facilityIds)
                    .selectField("facilityId,quantity,quantityNotAvailable,quantityNotIssued")
                    .useCache(false)
                    .list()
            ).map(row => row.facilityId + " " + num(row.quantity))
        const openRows = facilityIds =>
            Array.from(
                ec.entity
                    .find("mantle.facility.FacilityShippingSummary")
                    .condition("facilityTypeEnumId", "FcTpWarehouse")
                    .condition("partStatusId", "OrderApproved")
                    .condition("vendorRoleTypeId", "OrgInternal")
                    .condition("facilityId", "in", facilityIds)
                    .selectField("facilityId,quantityTotal")
                    .useCache(false)
                    .list()
            ).map(row => row.facilityId + " " + num(row.quantityTotal))
        const both = ORGS.map(of => id("FAC", of))
        const out = {}
        for (const org of ORGS) {
            // what the user sees of both organizations' facilities, and what is there for their own with no filter at all
            out["reserved" + org] = asUser(org, marbleArea, () => reservedRows(both))
            out["open" + org] = asUser(org, marbleArea, () => openRows(both))
            out["reservedOwn" + org] = sys(() => reservedRows([id("FAC", org)]))
            out["openOwn" + org] = sys(() => openRows([id("FAC", org)]))
        }
        return out
    },
    then({reservedA, reservedB, openA, openB, reservedOwnA, reservedOwnB, openOwnA, openOwnB}) {
        reservedOwnA.length == 1
        reservedOwnB.length == 1
        openOwnA.length == 1
        openOwnB.length == 1
        reservedA == reservedOwnA
        reservedB == reservedOwnB
        openA == openOwnA
        openB == openOwnB
    }
})
