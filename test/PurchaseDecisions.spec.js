// The approval of a purchase order on Marble's Order Detail (template/order/PurchaseApproval.js over Mantle's
// preview#PurchaseApproval and decide#PurchaseApproval), as two members of MarbleErpBuy with artifact authorization on: the buyer
// who placed the order is told that another approver decides it, on the page's state and by both ways of approving; the other
// refuses one with its reason, which rejects it and shows on it, and approves another, once, at the revision shown; where the
// buying policy requires no decision, the order's own Approve stays. The approver's notice opens the order in Marble. Who may
// decide a step is Mantle's (mr-mantle test/order/PurchaseApprovals). No screen is rendered.
// Run: ./moq test mr-marble --spec PurchaseDecisions
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_PDEC_ORG",
    OPEN_ORG = "SPEC_PDEC_OPEN",
    SUPPLIER = "SPEC_PDEC_SUPP",
    PRODUCT = "SPEC_PDEC_PROD",
    BUYER = "SPEC_PDEC_BUYER",
    APPROVER = "SPEC_PDEC_APPR",
    BOSS_USER = "SPEC_PDEC_BOSS",
    // decides purchase approvals, but may not approve a purchase order
    CHECKER = "SPEC_PDEC_CHECK"
const TOPIC = "PurchaseOrderApproval",
    ORDER = "mantle.order.OrderHeader"
const since = "2000-01-01T00:00:00Z"
const hasBoss = !!ec.factory.getComponentBaseLocations()?.["mr-boss"]

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const serve = (name, values) => sys(() => ec.service.sync().name(name).parameters(values).call())
const make = (entity, values) => serve("create#" + entity, values)
const rows = (entity, conditions) => sys(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const statusOf = orderId => rows(ORDER, {orderId})[0].statusId
const signIn = username => {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
function asUser(userId, run) {
    signIn(userId.toLowerCase())
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        signIn("john.doe")
    }
}
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/Order/OrderDetail/" + path, parameters, "post")
    const result = {
        errors: Array.from(out.errorMessages || []).join(" | "),
        messages: Array.from(ec.message.messages || []).join(" | ")
    }
    ec.message.clearAll()
    return result
}
const approval = () => ec.resource.script("component://mr-marble/template/order/PurchaseApproval.js")
const revisionOf = orderId => Number(rows(ORDER, {orderId})[0].orderRevision)
// the approval as the page reads it for the signed in user
function stateOf(orderId) {
    const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
    const part = rows("mantle.order.OrderPart", {orderId})[0]
    return sys(() =>
        approval().stateOf(orderId, {purchase: true}, statusOf(orderId), part, screens.orderAccess([part], {}).approve)
    )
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
    for (const toPartyId of [ORG, OPEN_ORG])
        make("mantle.party.PartyRelationship", {
            fromPartyId: partyId,
            toPartyId,
            relationshipTypeEnumId: "PrtAgent",
            toRoleTypeId: "OrgInternal",
            fromDate: since
        })
}
// a purchase order made and placed by the buyer, or placed as they do it on its page
function placed(organizationPartyId = ORG, onPage = false) {
    return asUser(BUYER, () => {
        const {orderId} = serve("mantle.order.PurchaseServices.create#PurchaseOrder", {organizationPartyId, vendorPartyId: SUPPLIER})
        serve("mantle.order.PurchaseServices.store#PurchaseOrderItem", {orderId, productId: PRODUCT, quantity: 4, unitAmount: 7.5})
        if (onPage) post("placeOrder", {orderId, orderRevision: revisionOf(orderId)})
        else serve("mantle.order.PurchaseServices.place#PurchaseOrder", {orderId})
        return orderId
    })
}

spec({
    setupSpec() {
        signIn("john.doe")
        for (const [partyId, roleTypeId, ownerPartyId] of [
            [ORG, "OrgInternal", null],
            [OPEN_ORG, "OrgInternal", null],
            [SUPPLIER, "Supplier", "_NA_"]
        ]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization", ownerPartyId})
            make("mantle.party.Organization", {partyId, organizationName: "Spec " + partyId})
            make("mantle.party.PartyRole", {partyId, roleTypeId})
        }
        make("mantle.product.Product", {
            productId: PRODUCT,
            productName: "Spec purchase",
            productTypeEnumId: "PtAsset",
            assetTypeEnumId: "AstTpInventory",
            amountUomId: "OTH_ea"
        })
        make("mantle.order.purchase.PurchasePolicy", {
            organizationPartyId: ORG,
            fromDate: Number(ec.user.nowTimestamp) - 1000,
            approvalGateEnabled: "Y",
            changeReason: "Spec"
        })
        user(BUYER, "MarbleErpBuy")
        user(APPROVER, "MarbleErpBuy")
        user(CHECKER, "MarbleErpSell")
        make("moqui.security.UserGroup", {userGroupId: CHECKER, description: "Purchase decisions spec"})
        make("moqui.security.UserGroupPermission", {userGroupId: CHECKER, userPermissionId: "PURCHASE_APPROVE", fromDate: since})
        make("moqui.security.UserGroupMember", {userGroupId: CHECKER, userId: CHECKER, fromDate: since})
        if (hasBoss) {
            user(BOSS_USER, "BOSS_PURCHASING")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_PURCHASING_APPROVE", userId: BOSS_USER, fromDate: since})
        }
    }
})

feature("the entry row of a draft purchase order keeps the price entered with its reason", {
    when() {
        return asUser(BUYER, () => {
            const {orderId} = serve("mantle.order.PurchaseServices.create#PurchaseOrder", {organizationPartyId: ORG, vendorPartyId: SUPPLIER})
            const line = {orderId, orderPartSeqId: "01", productId: PRODUCT, quantity: "4", unitAmount: "6.5"}
            const added = post("addLine", Object.assign(line, {priceOverrideReason: "Spring offer"}))
            const items = rows("mantle.order.OrderItem", {orderId})
            // the reason stays with the price it was given for
            const reasonAt = unitAmount => {
                const {orderItemSeqId, lastUpdatedStamp} = rows("mantle.order.OrderItem", {orderId})[0]
                serve("mantle.order.PurchaseServices.store#PurchaseOrderItem", {orderId, orderItemSeqId, unitAmount, lastUpdatedStamp})
                return rows("mantle.order.OrderItem", {orderId})[0].priceOverrideReason
            }
            return {added, items, reasons: [reasonAt("6.5"), reasonAt("9")]}
        })
    },
    then({added, items, reasons}) {
        reasons == ["Spring offer", null]
        added.errors == "" && items.length == 1
        items[0].unitAmount == 6.5 && items[0].priceOverrideReason == "Spring offer"
    }
})

feature("who placed a purchase order is told that another approver decides it; the other refuses it with a reason, which rejects it", {
    when() {
        const orderId = placed()
        const orderRevision = revisionOf(orderId)
        const own = asUser(BUYER, () => ({
            state: stateOf(orderId),
            decided: post("decidePurchase", {orderId, orderRevision, decision: "approve", operationKey: "spec-pdec-own"}),
            moved: post("changeOrderStatus", {orderId, orderRevision, statusId: "OrderApproved", operationKey: "spec-pdec-bar"})
        }))
        const before = statusOf(orderId)
        // on hold the approval still waits, which the Holds box says
        const behindHold = () =>
            asUser(APPROVER, () => sys(() => approval().waitsBehindHold(orderId, statusOf(orderId), stateOf(orderId))))
        const placedFirst = behindHold()
        serve("mantle.order.OrderServices.hold#Order", {orderId, holdTypeEnumId: "OhtManual", holdComment: "Ask first"})
        const held = {placedFirst, waits: behindHold()}
        const {orderHoldReasonId} = rows("mantle.order.OrderHoldReason", {orderId})[0]
        serve("mantle.order.OrderServices.release#OrderHold", {orderHoldReasonId, releaseComment: "Asked"})
        const other = asUser(APPROVER, () => {
            const decide = values => post("decidePurchase", Object.assign({orderId, orderRevision, decision: "refuse"}, values))
            return {
                state: stateOf(orderId),
                noReason: decide({operationKey: "spec-pdec-r0"}),
                stale: decide({orderRevision: orderRevision - 1, reason: "Too much", operationKey: "spec-pdec-r1"}),
                waiting: statusOf(orderId),
                refused: decide({reason: "Too much", operationKey: "spec-pdec-r2"}),
                after: stateOf(orderId)
            }
        })
        return {own, before, held, other, statusId: statusOf(orderId)}
    },
    then({own, before, held, other, statusId}) {
        held == {placedFirst: false, waits: true}
        own.state.waiting && own.state.required && !own.state.decide && !own.state.direct
        own.state.whyNot.includes("another approver decides it")
        own.decided.errors.includes("another approver decides it")
        own.moved.errors != ""
        before == "OrderPlaced"
        other.state.decide && other.state.approve && other.state.steps.length == 1
        other.noReason.errors.includes("Give the reason")
        other.stale.errors == "" && other.stale.messages.includes("Nothing was decided")
        other.waiting == "OrderPlaced"
        other.refused.errors == "" && other.refused.messages.includes("is rejected")
        statusId == "OrderRejected"
        !other.after.waiting && other.after.decisions[0].reason == "Too much"
    }
})

feature("another approver approves a purchase order at the revision shown, once", {
    when() {
        const orderId = placed()
        const values = {orderId, orderRevision: revisionOf(orderId), decision: "approve", reason: "Needed", operationKey: "spec-pdec-a1"}
        const approved = asUser(APPROVER, () => post("decidePurchase", values))
        const again = asUser(APPROVER, () => post("decidePurchase", values))
        return {
            orderId,
            approved,
            again,
            statusId: statusOf(orderId),
            approvals: rows("mantle.approval.Approval", {approvalKindEnumId: "PasOrder", recordId: orderId})
        }
    },
    then({orderId, approved, again, statusId, approvals}) {
        approved.errors == "" && approved.messages.includes(`Order ${orderId} approved`)
        again.errors == ""
        statusId == "OrderApproved"
        approvals.length == 1 && approvals[0].statusId == "ApvApproved"
    }
})

feature("the notice of an order to approve opens on a page its reader may open, in the list and in the mail", {
    given() {
        const readers = hasBoss ? [APPROVER, BOSS_USER] : [APPROVER]
        for (const userId of readers) {
            serve("update#moqui.security.UserAccount", {userId, emailAddress: userId.toLowerCase() + "@example.com"})
            make("moqui.security.user.NotificationTopicUser", {topic: TOPIC, userId, emailNotifications: "Y"})
        }
        serve("update#moqui.security.user.NotificationTopic", {topic: TOPIC, emailMessageSave: "Y"})
        serve("update#moqui.basic.email.EmailTemplate", {emailTemplateId: "NOTIFICATION", fromAddress: "spec@example.com"})
        return {readers}
    },
    when({readers}) {
        const orderId = placed(ORG, true)
        const listed = userId =>
            asUser(userId, () =>
                serve("org.moqui.ui.NotificationServices.get#UserNotifications", {approvals: true})
            ).notificationList.find(row => row.recordId === orderId)
        const mailed = userId => {
            const {notificationMessageId} = rows("moqui.security.user.NotificationMessage", {topic: TOPIC, recordId: orderId})[0]
            const {emailMessageId} = rows("moqui.security.user.NotificationMessageUser", {notificationMessageId, userId})[0]
            return String(rows("moqui.basic.email.EmailMessage", {emailMessageId})[0].body)
        }
        return {orderId, notices: readers.map(userId => ({userId, link: listed(userId).linkText, mail: mailed(userId)}))}
    },
    then({orderId, notices}) {
        const [inMarble, inBoss] = [
            "/qapps/marble/Order/OrderDetail?orderId=" + orderId,
            "/qapps/Purchasing/Orders/OrderDetail?orderId=" + orderId
        ]
        notices[0].link == inMarble
        notices[0].mail.includes(inMarble) && !notices[0].mail.includes(inBoss)
        notices.slice(1).every(notice => notice.link == inBoss && notice.mail.includes(inBoss))
    },
    cleanup({readers}) {
        for (const userId of readers) serve("delete#moqui.security.user.NotificationTopicUser", {topic: TOPIC, userId})
    }
})

feature("the changed revision of an approved order waits on its hold: refused it goes back to its buyer, still held", {
    when() {
        const orderId = placed()
        asUser(APPROVER, () =>
            post("decidePurchase", {orderId, orderRevision: revisionOf(orderId), decision: "approve", operationKey: "spec-pdec-c1"})
        )
        const approved = statusOf(orderId)
        const change = (name, values) =>
            asUser(BUYER, () => serve(`mantle.order.OrderServices.${name}#PurchaseRevision`, Object.assign({orderId}, values)))
        change("start", {orderRevision: revisionOf(orderId), reason: "More of it"})
        // held for a change of which nothing is applied: nobody is asked
        const started = asUser(APPROVER, () => stateOf(orderId))
        const applied = change("apply", {
            orderRevision: revisionOf(orderId),
            itemChanges: [{orderItemSeqId: "01", quantity: 6}],
            reason: "More of it",
            operationKey: "spec-pdec-c2"
        })
        const shown = asUser(APPROVER, () => stateOf(orderId))
        const refused = asUser(APPROVER, () =>
            post("decidePurchase", {
                orderId,
                orderRevision: revisionOf(orderId),
                decision: "refuse",
                reason: "Four is enough",
                operationKey: "spec-pdec-c3"
            })
        )
        return {approved, started, applied, shown, refused, statusId: statusOf(orderId), after: asUser(BUYER, () => stateOf(orderId))}
    },
    then({approved, started, shown, refused, statusId, after}) {
        approved == "OrderApproved"
        !started.waiting
        shown.waiting && shown.required && shown.approve
        refused.errors == "" && refused.messages.includes("stays on hold for its buyer to change")
        statusId == "OrderHold"
        !after.waiting && after.decisions[0].reason == "Four is enough"
    }
})

feature("who decides purchase approvals and may not approve orders is offered what Mantle takes from them: a changed revision, no placed order", {
    when() {
        const orderId = placed()
        const decide = operationKey =>
            post("decidePurchase", {orderId, orderRevision: revisionOf(orderId), decision: "approve", operationKey})
        const onPlaced = asUser(CHECKER, () => ({state: stateOf(orderId), decided: decide("spec-pdec-k1"), statusId: statusOf(orderId)}))
        asUser(APPROVER, () => decide("spec-pdec-k2"))
        asUser(BUYER, () => {
            const change = (name, values) =>
                serve(`mantle.order.OrderServices.${name}#PurchaseRevision`, Object.assign({orderId, reason: "More of it"}, values))
            change("start", {})
            change("apply", {itemChanges: [{orderItemSeqId: "01", quantity: 6}]})
        })
        const onRevised = asUser(CHECKER, () => ({state: stateOf(orderId), decided: decide("spec-pdec-k3")}))
        return {onPlaced, onRevised, statusId: statusOf(orderId)}
    },
    then({onPlaced, onRevised, statusId}) {
        onPlaced.state.decide && !onPlaced.state.approve
        onPlaced.state.whyNot.includes("who may also approve purchase orders")
        onPlaced.decided.errors.includes("PURCHASE_ORDER_APPROVE") && onPlaced.statusId == "OrderPlaced"
        onRevised.state.decide && onRevised.state.approve && !onRevised.state.whyNot
        onRevised.decided.errors == "" && statusId == "OrderApproved"
    }
})

feature("one approval that takes both steps of a sequence is the last one, given by who may also approve purchase orders", {
    when() {
        // a step for each of two categories the product is in, both first
        const categories = ["SPEC_PDEC_CAT_A", "SPEC_PDEC_CAT_B"]
        const rule = values =>
            serve("mantle.order.PurchaseServices.store#PurchaseApprovalPolicy", {
                organizationPartyId: ORG,
                sourceTypeEnumId: "PasOrder",
                changeReason: "Spec",
                ...values
            }).approvalPolicyId
        for (const productCategoryId of categories) {
            make("mantle.product.category.ProductCategory", {
                productCategoryId,
                categoryName: productCategoryId,
                productCategoryTypeEnumId: "PctCatalog",
                ownerPartyId: ORG
            })
            make("mantle.product.category.ProductCategoryMember", {productCategoryId, productId: PRODUCT, fromDate: since})
        }
        const policyIds = categories.map(productCategoryId =>
            rule({sequenceNum: 1, productCategoryId, description: productCategoryId})
        )
        const orderId = placed()
        const shown = {checker: asUser(CHECKER, () => stateOf(orderId)), approver: asUser(APPROVER, () => stateOf(orderId))}
        for (const approvalPolicyId of policyIds) rule({approvalPolicyId, endPolicy: "Y"})
        return shown
    },
    then({checker, approver}) {
        checker.steps.length == 2 && checker.decide && !checker.approve
        checker.whyNot.includes("who may also approve purchase orders")
        approver.approve && approver.whyNot == ""
    }
})

feature("where the buying policy requires no decision, the order's own Approve stays for who has none to give", {
    when() {
        const orderId = placed(OPEN_ORG)
        return {
            own: asUser(BUYER, () => stateOf(orderId)),
            other: asUser(APPROVER, () => stateOf(orderId)),
            moved: asUser(BUYER, () =>
                post("changeOrderStatus", {
                    orderId,
                    orderRevision: revisionOf(orderId),
                    statusId: "OrderApproved",
                    operationKey: "spec-pdec-o1"
                })
            ),
            statusId: statusOf(orderId)
        }
    },
    then({own, other, moved, statusId}) {
        own.waiting && !own.required && own.direct
        other.decide && !other.direct
        moved.errors == "" && statusId == "OrderApproved"
    }
})
