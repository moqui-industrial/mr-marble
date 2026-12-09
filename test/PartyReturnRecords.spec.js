// The return, customer and supplier record screens' writes go through Mantle's rule-bearing services (plan/MR-Upgrade.md §6.4,
// §6.5; plan/impl-parties.md): a return from a sale is submit#CustomerReturn, so more than is left of a line is refused and the
// rest is requested; Edit Customer's Release is release#CreditHold; Find Supplier's create searches find#SupplierDuplicates
// before create#Supplier, so a likely duplicate comes back as candidates and is created only when asked again. The rules are
// Mantle's and tested there (ReturnPolicies, AccountingCredit, PurchasePolicy); these check the screens' wiring. One html
// render each of Edit Return and Edit Customer carries their pages' checks: the header band, the actions the user may take,
// and what needs attention.
// Run: ./moq test mr-marble --spec PartyReturnRecords
const helper = () => ec.resource.script("component://mr-mantle/test/ledger/AccountingReceivablesFixtures.js")
const svc = (name, p) => helper().call(name, p)
const one = (entity, key) => helper().lib.one(entity, key)
const rows = (entity, key) => helper().lib.rows(entity, key)
const webroot = "component://webroot/screen/webroot.xml"
const prefix = "SPEC_PRR"
const facility = prefix + "_WH",
    buyerCustomer = prefix + "_SHOPPER"
let f
const users = {}

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post", mode = null) {
    login(username)
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        let test = ec.screen.makeTest().rootScreen(webroot)
        if (mode) test = test.renderMode(mode)
        const result = test.render("apps/marble/" + path, parameters, method)
        const errors = ec.message.getErrorsString ? ec.message.getErrorsString() : String(result.errorMessages ?? "")
        ec.message.clearErrors()
        return {
            output: String(result.output ?? ""),
            errors: String(errors || "") + String(result.errorMessages ?? ""),
            location: String(result.header("Location") ?? "")
        }
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
        login("john.doe")
    }
}
// a user of the organization in a spec-local group holding the permissions
function user(kind, permissions) {
    const id = prefix + "_" + kind.toUpperCase()
    svc("create#moqui.security.UserGroup", {userGroupId: id, description: "Party records " + kind})
    for (const permission of permissions)
        svc("create#moqui.security.UserGroupPermission", {userGroupId: id, userPermissionId: permission, fromDate: 0})
    svc("create#mantle.party.Party", {partyId: id, partyTypeEnumId: "PtyPerson"})
    svc("create#mantle.party.Person", {partyId: id, firstName: "Records", lastName: kind})
    svc("create#moqui.security.UserAccount", {
        userId: id,
        username: id,
        partyId: id,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA",
        timeZone: ec.user.userAccount?.timeZone || "America/Chicago"
    })
    svc("create#moqui.security.UserGroupMember", {userId: id, userGroupId: id, fromDate: 0})
    svc("create#mantle.party.PartyRelationship", {
        fromPartyId: id,
        toPartyId: f.org,
        relationshipTypeEnumId: "PrtAgent",
        fromDate: 0
    })
    users[kind] = id
}
// a placed sales order of the organization: the lines [productId, quantity, unitAmount]
function order(customerPartyId, lines) {
    login("john.doe")
    const made = svc("mantle.order.OrderServices.create#Order", {
        vendorPartyId: f.org,
        customerPartyId,
        currencyUomId: "USD",
        facilityId: facility
    })
    for (const [productId, quantity, unitAmount] of lines)
        svc("mantle.order.OrderServices.add#OrderProductQuantity", {
            orderId: made.orderId,
            orderPartSeqId: made.orderPartSeqId,
            productId,
            quantity,
            unitAmount,
            itemTypeEnumId: "ItemProduct"
        })
    svc("mantle.order.OrderServices.place#Order", {orderId: made.orderId, requireInventory: false})
    return made
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        f = helper().fixtures(prefix)
        svc("create#mantle.facility.Facility", {facilityId: facility, facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: f.org})
        svc("create#mantle.party.Party", {partyId: buyerCustomer, partyTypeEnumId: "PtyOrganization"})
        svc("create#mantle.party.Organization", {partyId: buyerCustomer, organizationName: prefix + " shopper"})
        svc("create#mantle.party.PartyRole", {partyId: buyerCustomer, roleTypeId: "Customer"})
        user("returns", ["RETURN_AUTHORIZE"])
        user("credit", ["CREDIT_HOLD_RELEASE", "CUSTOMER_CREDIT_VIEW"])
        user("buyer", ["SUPPLIER_PROFILE_EDIT"])
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        login("john.doe")
    },
    cleanupSpec() {
        login("john.doe")
        helper().cleanupLocks(f.org)
    }
})

feature("a return from a sale over what is left of a line is refused; within it the return is requested and shows Authorize", {
    when() {
        // two shipped, and so invoiced, of a sale to the shopper
        svc("mantle.product.AssetServices.receive#Asset", {
            productId: "DEMO_1_1",
            facilityId: facility,
            ownerPartyId: f.org,
            quantity: 5,
            acquireCost: 5
        })
        const sale = order(buyerCustomer, [["DEMO_1_1", 2, 20]])
        svc("mantle.order.OrderServices.approve#Order", {orderId: sale.orderId})
        svc("mantle.shipment.ShipmentServices.ship#OrderPart", {orderId: sale.orderId, orderPartSeqId: sale.orderPartSeqId})
        const orderItemSeqId = rows("mantle.order.OrderItem", {orderId: sale.orderId}).find(
            row => row.productId === "DEMO_1_1" && !row.parentItemSeqId
        ).orderItemSeqId
        const submit = (quantity, key) =>
            render(users.returns, "Return/NewReturn/submitReturn", {
                orderId: sale.orderId,
                operationKey: key,
                _isMulti: "true",
                orderItemSeqId_0: orderItemSeqId,
                returnQuantity_0: quantity,
                returnReasonEnumId_0: "RrsnDefective",
                returnResponseEnumId_0: "RrspCredit"
            })
        const over = submit("3", "spec-prr-over")
        const overItems = rows("mantle.order.return.ReturnItem", {orderId: sale.orderId}).length
        const within = submit("1", "spec-prr-within")
        const items = rows("mantle.order.return.ReturnItem", {orderId: sale.orderId})
        const returnId = items[0]?.returnId
        const page = returnId
            ? render(users.returns, "Return/EditReturn", {returnId}, "get", "html")
            : {output: "", errors: "none"}
        return {
            over,
            overItems,
            within,
            items,
            header: returnId ? one("mantle.order.return.ReturnHeader", {returnId}) : null,
            page
        }
    },
    then({over, overItems, within, items, header, page}) {
        over.errors.includes("QUANTITY_EXCEEDS_ELIGIBLE")
        overItems == 0
        within.errors == ""
        within.location.includes("EditReturn")
        items.length == 1
        toDecimal(items[0].returnQuantity).compare(toDecimal(1)) == 0
        header.statusId == "ReturnRequested"
        page.errors == ""
        !page.output.includes("Error rendering")
        page.output.includes("Customer return " + header.returnId)
        page.output.includes("Authorize")
    }
})

feature("Edit Customer shows an order held for credit and its Release releases the hold through release#CreditHold", {
    when() {
        login(users.credit)
        svc("mantle.account.CreditServices.store#Policy", {
            organizationPartyId: f.org,
            customerPartyId: f.customer,
            creditLimit: 1,
            changeReason: "Spec credit review"
        })
        const held = order(f.customer, [["DEMO_1_2", 5, 10]])
        svc("mantle.order.OrderServices.approve#Order", {orderId: held.orderId})
        const heldStatus = one("mantle.order.OrderHeader", {orderId: held.orderId}).statusId
        const page = render(
            users.credit,
            "Customer/EditCustomer",
            {partyId: f.customer, organizationPartyId: f.org},
            "get",
            "html"
        )
        // the dialog's choice: the order and the part its hold is on (none when the order is held as a whole)
        const hold = rows("mantle.order.OrderHoldReason", {orderId: held.orderId}).find(row => !row.releasedDate)
        const released = render(users.credit, "Customer/EditCustomer/releaseCreditHold", {
            partyId: f.customer,
            organizationPartyId: f.org,
            heldOrder: held.orderId + ":" + (hold?.orderPartSeqId ?? ""),
            reason: "Paid by wire today"
        })
        const open = rows("mantle.order.OrderHoldReason", {orderId: held.orderId}).filter(row => !row.releasedDate)
        return {
            heldStatus,
            page,
            released,
            open,
            decisions: rows("mantle.account.billing.CreditHoldDecision", {orderId: held.orderId})
        }
    },
    then({heldStatus, page, released, open, decisions}) {
        heldStatus == "OrderHold"
        page.errors == ""
        !page.output.includes("Error rendering")
        page.output.includes("held for credit")
        page.output.includes("Release credit hold")
        page.output.includes("Over the credit limit")
        released.errors == ""
        open.length == 0
        decisions.length == 1
        decisions[0].reason == "Paid by wire today"
    }
})

feature("Find Supplier's create shows a likely duplicate and creates the supplier only when asked again", {
    when() {
        login("john.doe")
        const existing = prefix + "_BRIGHT"
        svc("create#mantle.party.Party", {partyId: existing, partyTypeEnumId: "PtyOrganization", ownerPartyId: f.org})
        svc("create#mantle.party.Organization", {partyId: existing, organizationName: "Spec Brightline Supply"})
        svc("create#mantle.party.PartyRole", {partyId: existing, roleTypeId: "Supplier"})
        const named = () => rows("mantle.party.Organization", {organizationName: "Spec Brightline Supply"}).length
        const create = extra =>
            render(
                users.buyer,
                "Supplier/FindSupplier/createSupplier",
                Object.assign({organizationPartyId: f.org, organizationName: "Spec Brightline Supply"}, extra)
            )
        const duplicate = create({})
        const afterDuplicate = named()
        const anyway = create({createAnyway: "Y"})
        return {existing, duplicate, afterDuplicate, anyway, afterAnyway: named()}
    },
    then({duplicate, afterDuplicate, anyway, afterAnyway}) {
        duplicate.errors == ""
        duplicate.location.includes("FindSupplier")
        duplicate.location.includes("newOrganizationName=")
        afterDuplicate == 1
        anyway.errors == ""
        anyway.location.includes("EditSupplier")
        afterAnyway == 2
    }
})
