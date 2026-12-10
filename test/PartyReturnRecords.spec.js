// The return, customer and supplier record screens' writes go through Mantle's rule-bearing services (plan/MR-Upgrade.md §6.4,
// §6.5; plan/impl-parties.md): a return from a sale is submit#CustomerReturn, so more than is left of a line is refused and the
// rest is requested; Edit Customer's Release is release#CreditHold; Find Supplier's create searches find#SupplierDuplicates
// before create#Supplier, so a likely duplicate comes back as candidates and is created only when asked again; Find
// Customer's Sales Account searches find#CustomerDuplicates first, and the party screens' notes and role removal go through
// PartyServices. The rules are Mantle's and tested there (ReturnPolicies, AccountingCredit, PurchasePolicy, PartyNotes);
// these check the screens' wiring. No screen is
// rendered here: the record pages were looked at in the terminal and the browser (plan/impl-parties.md).
// Run: ./moq test mr-marble --spec PartyReturnRecords
const helper = () => ec.resource.script("component://mr-mantle/test/ledger/AccountingReceivablesFixtures.js")
const svc = (name, p) => helper().call(name, p)
const one = (entity, key) => helper().lib.one(entity, key)
const rows = (entity, key) => helper().lib.rows(entity, key)
const webroot = "component://webroot/screen/webroot.xml"
const prefix = "SPEC_PRR"
const facility = prefix + "_WH",
    buyerCustomer = prefix + "_SHOPPER",
    service = prefix + "_SERVICE"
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
        svc("create#mantle.product.Product", {
            productId: service,
            productTypeEnumId: "PtService",
            productName: "Spec return service",
            ownerPartyId: f.org
        })
        user("returns", ["RETURN_AUTHORIZE"])
        // Marble's Buy: a supplier return's authorizer (SUPPLIER_RETURN_AUTHORIZE), refused a customer return's actions
        user("supplierReturns", ["SUPPLIER_RETURN_AUTHORIZE", "PURCHASE_ORDER_EDIT"])
        user("credit", ["CREDIT_HOLD_RELEASE", "CUSTOMER_CREDIT_VIEW"])
        user("buyer", ["SUPPLIER_PROFILE_EDIT"])
        user("sales", ["SALES_ACCOUNT_EDIT", "SALES_VIEW"])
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

feature("a return from a sale over what is left of a line is refused; within it the return is requested", {
    when() {
        // two of a service sold to the shopper and invoiced, so two are left to return (no stock or shipment needed)
        const sale = order(buyerCustomer, [[service, 2, 20]])
        svc("mantle.order.OrderServices.approve#Order", {orderId: sale.orderId})
        svc("mantle.account.InvoiceServices.create#EntireOrderPartInvoice", {
            orderId: sale.orderId,
            orderPartSeqId: sale.orderPartSeqId
        })
        const orderItemSeqId = rows("mantle.order.OrderItem", {orderId: sale.orderId}).find(
            row => row.productId === service && !row.parentItemSeqId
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
        // Add From Orders chooses save#ReturnItem on the server from the order line, whatever the form posts: one is left
        const added = render(users.returns, "Return/AddOrderItems/addOrderItemToReturn", {
            returnId,
            orderId: sale.orderId,
            orderItemSeqId,
            returnQuantity: "2",
            returnReasonEnumId: "RrsnDefective",
            returnResponseEnumId: "RrspCredit",
            isProductItemType: "false"
        })
        // Buy's permission is refused a customer return's authorization (Mantle's, by side)
        const buyerAuthorize = returnId
            ? render(users.supplierReturns, "Return/EditReturn/authorizeReturn", {returnId, reason: "spec"})
            : {errors: "none"}
        // and its Cancel, which Edit Return's transition refuses itself
        const buyerCancel = returnId
            ? render(users.supplierReturns, "Return/EditReturn/cancelReturn", {returnId, reason: "spec"})
            : {errors: "none"}
        // the customer return's record: no supplier's RMA field (a supplier return's alone; round 2's validation)
        const record = returnId
            ? render(users.returns, "Return/EditReturn", {returnId}, null, "html")
            : {output: "", errors: "none"}
        return {
            over,
            overItems,
            within,
            items,
            added,
            record,
            buyerAuthorize,
            buyerCancel,
            itemsAfter: rows("mantle.order.return.ReturnItem", {orderId: sale.orderId}).length,
            header: returnId ? one("mantle.order.return.ReturnHeader", {returnId}) : null
        }
    },
    then({over, overItems, within, items, added, record, buyerAuthorize, buyerCancel, itemsAfter, header}) {
        buyerAuthorize.errors.includes("PERMISSION_DENIED")
        buyerCancel.errors.includes("is required to cancel return") && header.statusId == "ReturnRequested"
        record.output.includes(header.returnId) && !record.output.includes("Supplier RMA")
        added.errors.includes("QUANTITY_EXCEEDS_ELIGIBLE")
        itemsAfter == 1
        over.errors.includes("QUANTITY_EXCEEDS_ELIGIBLE")
        overItems == 0
        within.errors == ""
        within.location.includes("EditReturn")
        items.length == 1
        toDecimal(items[0].returnQuantity).compare(toDecimal(1)) == 0
        header.statusId == "ReturnRequested"
    }
})

feature("Edit Customer's Release releases an order's credit hold through release#CreditHold", {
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
            released,
            open,
            decisions: rows("mantle.account.billing.CreditHoldDecision", {orderId: held.orderId})
        }
    },
    then({heldStatus, released, open, decisions}) {
        heldStatus == "OrderHold"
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

feature("Find Customer's create names a likely duplicate first; Edit Party's notes and role removal go through Mantle", {
    when() {
        login("john.doe")
        const existing = prefix + "_ACME"
        svc("create#mantle.party.Party", {partyId: existing, partyTypeEnumId: "PtyOrganization", ownerPartyId: f.org})
        svc("create#mantle.party.Organization", {partyId: existing, organizationName: "Spec Acmeline Retail"})
        svc("create#mantle.party.PartyRole", {partyId: existing, roleTypeId: "Customer"})
        svc("create#mantle.party.PartyRole", {partyId: existing, roleTypeId: "Supplier"})
        const named = () => rows("mantle.party.Organization", {organizationName: "Spec Acmeline Retail"}).length
        const create = extra =>
            render(
                users.sales,
                "Customer/FindCustomer/createAccount",
                Object.assign({organizationPartyId: f.org, organizationName: "Spec Acmeline Retail"}, extra)
            )
        const duplicate = create({})
        const afterDuplicate = named()
        const anyway = create({createAnyway: "Y"})
        const note = render(users.sales, "Party/EditParty/createPartyNote", {partyId: existing, noteText: "Spec note"})
        const notes = rows("mantle.party.PartyNote", {partyId: existing})
        const roleRemoved = render(users.sales, "Customer/EditCustomer/deletePartyRole", {
            partyId: existing,
            roleTypeId: "Customer"
        })
        return {
            duplicate,
            afterDuplicate,
            anyway,
            afterAnyway: named(),
            note,
            notes,
            roleRemoved,
            roles: rows("mantle.party.PartyRole", {partyId: existing}).map(row => row.roleTypeId)
        }
    },
    then({duplicate, afterDuplicate, anyway, afterAnyway, note, notes, roleRemoved, roles}) {
        duplicate.errors.includes("DUPLICATE_POSSIBLE") && duplicate.errors.includes("Spec Acmeline Retail")
        afterDuplicate == 1
        anyway.errors == ""
        afterAnyway == 2
        note.errors == "" && notes.length == 1 && notes[0].userId == users.sales
        roleRemoved.errors == ""
        roles.join(",") == "Supplier"
    }
})
