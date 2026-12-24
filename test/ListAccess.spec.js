// The find lists' actions and queues as a Marble user, not an administrator (MR-Upgrade §5.3, plan/impl-lists-a.md): a
// MarbleErpSell and MarbleErpWork member of one organization approves its order from Find Order's selection, and another
// organization's order posted by hand answers not found and is unchanged; a request hidden from the user (an HR case,
// SEC-DAT-98) answers not found on Find Request; a queue's count as the user leaves the other organization's order out; and
// a side's user (Sell, Buy) is offered no change of the other side's order on Order Detail (OrderScreens.orderAccess, which its
// action rows, part actions, lines and status bar read), while an administrator is, and a user of ORDER_APPROVE alone may
// approve a purchase order as Mantle lets them (its buyer's gate off); Find Order shows Sell its sales orders and no purchase
// order queue (Order Detail is rendered once a mode elsewhere: OrderDetailActions, RecordPeek).
// Run: ./moq test mr-marble --spec ListAccess
const webroot = "component://webroot/screen/webroot.xml"
// the Order area, under which the list finds (its authorization and entity filters)
const orderArea = "component://mr-marble/screen/SimpleScreens/Order.xml"
const USER = "SPEC_LA_SELL"
const ORG_A = "SPEC_LA_ORG_A"
const ORG_B = "SPEC_LA_ORG_B"
const CUSTOMER = "SPEC_LA_CUST"
const HR_CASE = "SPEC_LA_HR_CASE"
const ORDERS = [ORG_A + "_SO", ORG_B + "_SO"]
const SUPPLIER = "SPEC_LA_SUPP"
const PURCHASE = ORG_A + "_PO"
// a Buy user, and a user of ORDER_APPROVE alone (no Marble group), both agents of ORG_A
const BUYER = "SPEC_LA_BUY"
const ORDER_APPROVER = "SPEC_LA_OAPPR"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const statusOf = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).one().statusId)
// run as the user with artifact authorization on
function asUser(run, userId = USER) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
// a selected-row action posted by the user, and the messages it gave
function act(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    return {errors: Array.from(out.errorMessages || []).join(" | "), messages: Array.from(ec.message.messages || [])}
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        make("mantle.party.Party", {partyId: USER, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: USER, firstName: "Spec", lastName: "Lists"})
        make("moqui.security.UserAccount", {
            userId: USER,
            username: USER.toLowerCase(),
            partyId: USER,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        for (const userGroupId of ["MarbleErpSell", "MarbleErpWork"])
            make("moqui.security.UserGroupMember", {userGroupId, userId: USER, fromDate: 0})
        make("moqui.security.UserGroup", {userGroupId: ORDER_APPROVER, description: "Spec lists order approver"})
        make("moqui.security.UserGroupPermission", {userGroupId: ORDER_APPROVER, userPermissionId: "ORDER_APPROVE", fromDate: 0})
        for (const [userId, userGroupId] of [
            [BUYER, "MarbleErpBuy"],
            [ORDER_APPROVER, ORDER_APPROVER]
        ]) {
            make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: userId})
            make("moqui.security.UserAccount", {
                userId,
                username: userId.toLowerCase(),
                partyId: userId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: 0})
        }
        make("mantle.party.Party", {partyId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Spec lists customer"})
        for (const org of [ORG_A, ORG_B]) {
            make("mantle.party.Party", {partyId: org, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: org, organizationName: "Spec " + org})
            make("mantle.party.PartyRole", {partyId: org, roleTypeId: "OrgInternal"})
            make("mantle.order.OrderHeader", {
                orderId: org + "_SO",
                statusId: "OrderPlaced",
                entryDate: ec.user.nowTimestamp,
                currencyUomId: "USD"
            })
            make("mantle.order.OrderPart", {
                orderId: org + "_SO",
                orderPartSeqId: "01",
                vendorPartyId: org,
                customerPartyId: CUSTOMER,
                statusId: "OrderPlaced"
            })
        }
        // a purchase order of ORG_A's from an outside supplier
        make("mantle.party.Party", {partyId: SUPPLIER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: SUPPLIER, organizationName: "Spec lists supplier"})
        make("mantle.order.OrderHeader", {
            orderId: PURCHASE,
            statusId: "OrderApproved",
            entryDate: ec.user.nowTimestamp,
            currencyUomId: "USD"
        })
        make("mantle.order.OrderPart", {
            orderId: PURCHASE,
            orderPartSeqId: "01",
            vendorPartyId: SUPPLIER,
            customerPartyId: ORG_A,
            statusId: "OrderApproved"
        })
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: USER,
            toPartyId: ORG_A,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        make("mantle.request.Request", {
            requestId: HR_CASE,
            statusId: "ReqSubmitted",
            requestName: "Spec lists HR case",
            requestTypeEnumId: "RqtHrCase",
            requestDate: ec.user.nowTimestamp
        })
    }
})

feature("a Sell user approves their organization's order; another's posted by hand is not found and unchanged", {
    when() {
        const out = asUser(() =>
            act("apps/marble/Order/FindOrder/actOnSelected", {
                selectedAction: "approve",
                keep: "{}",
                selectedOrderParts: ORDERS.map(orderId => orderId + ":01").join(",")
            })
        )
        return Object.assign(out, {
            own: statusOf("mantle.order.OrderPart", {orderId: ORDERS[0], orderPartSeqId: "01"}),
            other: statusOf("mantle.order.OrderPart", {orderId: ORDERS[1], orderPartSeqId: "01"})
        })
    },
    then({errors, messages, own, other}) {
        errors == ""
        messages.includes(`Order ${ORDERS[0]} approved`)
        messages.includes(`Order ${ORDERS[1]} not approved: not found`)
        own == "OrderApproved"
        other == "OrderPlaced"
    }
})

feature("a request hidden from the user is not found by Find Request's selection and is unchanged", {
    when() {
        const out = asUser(() =>
            act("apps/marble/Request/FindRequest/actOnSelected", {
                selectedAction: "start",
                keep: "{}",
                selectedRequestIds: HR_CASE
            })
        )
        return Object.assign(out, {status: statusOf("mantle.request.Request", {requestId: HR_CASE})})
    },
    then({errors, messages, status}) {
        errors == ""
        messages.includes(`Request ${HR_CASE} not started: not found`)
        status == "ReqSubmitted"
    }
})

feature("a queue's count as the user leaves another organization's order out", {
    when() {
        const heldFind = () =>
            ec.resource.script("component://mr-marble/template/order/OrderQueues.js").queueFind("MARBLE_ORD_HELD")
        // both orders held again, so one queue holds both
        sys(() => ec.entity.find("mantle.order.OrderPart").condition("orderId", "in", ORDERS).updateAll({statusId: "OrderHold"}))
        const asTheUser = asUser(() => {
            sys(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
            return ec.artifactExecution.runAsUser(orderArea, () => heldFind().condition("orderId", "in", ORDERS).count())
        })
        const asAdmin = sys(() => heldFind().condition("orderId", "in", ORDERS).count())
        return {asTheUser, asAdmin}
    },
    then({asTheUser, asAdmin}) {
        asAdmin == 2
        asTheUser == 1
    }
})

feature(
    "Invoice is offered of a placed sale while its seller's approval setting is off, then of an approved one, of a cancelled one never",
    {
        when() {
            const order = sys(() => ec.entity.find("mantle.order.OrderPart").condition("orderId", ORDERS[0]).list()[0].getMap())
            const offered = () =>
                sys(() =>
                    ["OrderPlaced", "OrderApproved", "OrderCancelled"].map(
                        statusId =>
                            ec.resource
                                .script("component://mr-marble/template/order/OrderScreens.js")
                                .partAccess({...order, statusId}).invoice
                    )
                )
            const off = offered()
            const policy = {
                salesPolicyId: "SPEC_LIST_POLICY",
                organizationPartyId: order.vendorPartyId,
                fromDate: "2000-01-01 00:00:00"
            }
            sys(() =>
                ec.service
                    .sync()
                    .name("create#mantle.sales.policy.SalesPolicy")
                    .parameters({...policy, orderApprovalRequired: "Y"})
                    .call()
            )
            try {
                return {off, on: offered()}
            } finally {
                sys(() =>
                    ec.entity.find("mantle.sales.policy.SalesPolicy").condition("salesPolicyId", policy.salesPolicyId).deleteAll()
                )
            }
        },
        then({off, on}) {
            off == [true, true, false]
            on == [false, true, false]
        }
    }
)

feature(
    "each side is offered no change of the other's orders; ORDER_APPROVE approves a purchase order with the gate off; Sell finds sales orders",
    {
        when() {
            const screens = () => ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
            const parts = orderId =>
                sys(() => Array.from(ec.entity.find("mantle.order.OrderPart").condition("orderId", orderId).list()))
            // what a user is offered (the permissions are the user's, the reads the system's)
            const accessAs = (userId, orderId) => {
                signIn(userId.toLowerCase())
                try {
                    return sys(() => screens().orderAccess(parts(orderId)))
                } finally {
                    signIn("john.doe")
                }
            }
            const asTheUser = asUser(() => {
                sys(() => ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call())
                const queues = ec.resource.script("component://mr-marble/template/order/OrderQueues.js")
                // as the order screens run them, under the Order area's authorization
                return ec.artifactExecution.runAsUser(orderArea, () => ({
                    defaultType: queues.defaultType(),
                    queueIds: queues.queueLinks(null).map(queue => queue.id)
                }))
            })
            // Mantle's own answer for the ORDER_APPROVE user (approve#Order's direction check, the buyer's gate off)
            signIn(ORDER_APPROVER.toLowerCase())
            const mantleRefusal = sys(() =>
                ec.resource.script("component://mr-mantle/service/mantle/order/PurchaseOrders.js").approveRefusal(PURCHASE, null)
            )
            signIn("john.doe")
            return Object.assign(asTheUser, {
                sellOnPurchase: accessAs(USER, PURCHASE),
                sellOnSale: accessAs(USER, ORDERS[0]),
                buyOnSale: accessAs(BUYER, ORDERS[0]),
                buyOnPurchase: accessAs(BUYER, PURCHASE),
                approverOnPurchase: accessAs(ORDER_APPROVER, PURCHASE),
                mantleRefusal,
                admin: sys(() => screens().orderAccess(parts(PURCHASE)))
            })
        },
        then(r) {
            !r.sellOnPurchase.act && !r.sellOnPurchase.edit && !r.sellOnPurchase.approve
            r.sellOnSale.edit && r.sellOnSale.approve
            !r.buyOnSale.act && !r.buyOnSale.edit && !r.buyOnSale.approve
            r.buyOnPurchase.edit && r.buyOnPurchase.approve
            // as Mantle: ORDER_APPROVE approves a purchase order while its buyer's approval gate is off (Mantle's default)
            r.approverOnPurchase.approve && !r.approverOnPurchase.edit
            r.mantleRefusal == null
            r.admin.edit && r.admin.approve
            r.defaultType == "Sales"
            r.queueIds.includes("MARBLE_ORD_APPROVE") && r.queueIds.includes("MARBLE_QUOTE_DRAFTS")
            !r.queueIds.some(id => id.startsWith("MARBLE_PO_"))
        }
    }
)
