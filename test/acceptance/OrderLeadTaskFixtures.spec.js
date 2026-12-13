// The fixtures of the order lead-task walks (MR-Upgrade §7 phase 3, "change an order" and "hold and release"; plan/impl-orders.md):
// two Sell users and a Buy user of Ziziwork Retail (MarbleErpSell, MarbleErpBuy, each an agent of the organization, password
// moqui), a buyer who edits purchase orders and approves none (ODW_BUY_EDIT, MarbleErpBuy's grants without the approvals:
// no group of Marble's is that, plan/ui-review-buy.md BUY-03), and the orders they work: a placed sale to hold, release and approve, a placed sale to change directly, an approved
// sale to change by a proposal, and a placed purchase order to hold and release; the terminal walks have orders of their own. The rows are made only when missing, so the
// walks may run again on the same server. Run by the client suite's server (test/acceptance/client/suite.js).
// Run: ./moq accept mr-marble --spec OrderLeadTaskFixtures
const ORG = "ORG_ZIZI_RETAIL"
const CUSTOMER = "CustJqp"
const SUPPLIER = "ZiddlemanInc"
const PASSWORD = "16ac58bbfa332c1c55bd98b53e60720bfa90d394"
const USERS = {
    ODW_SELL: {username: "odw.sell", group: "MarbleErpSell", name: "Sell walker"},
    ODW_APPROVER: {username: "odw.approver", group: "MarbleErpSell", name: "Sell approver"},
    ODW_BUY: {username: "odw.buy", group: "MarbleErpBuy", name: "Buy walker"},
    ODW_BUYER: {username: "odw.buyer", group: "ODW_BUY_EDIT", name: "Buy editor"}
}
// MarbleErpBuy's permissions ODW_BUY_EDIT does not have
const APPROVALS = ["PURCHASE_ORDER_APPROVE", "PURCHASE_APPROVE", "PURCHASE_HOLD_RELEASE", "SUPPLIER_RETURN_AUTHORIZE"]
const ORDERS = {
    ODW_HOLD_SO: {statusId: "OrderPlaced"},
    ODW_EDIT_SO: {statusId: "OrderPlaced"},
    ODW_CHANGE_SO: {statusId: "OrderApproved"},
    ODW_HOLD_PO: {statusId: "OrderPlaced", purchase: true},
    // the terminal walks' own
    ODW_TUI_HOLD_SO: {statusId: "OrderPlaced"},
    ODW_TUI_EDIT_SO: {statusId: "OrderPlaced"},
    ODW_TUI_CHANGE_SO: {statusId: "OrderApproved"},
    ODW_TUI_HOLD_PO: {statusId: "OrderPlaced", purchase: true}
}

const call = (name, parameters) => ec.service.sync().name(name).parameters(parameters).disableAuthz().call() || {}
const exists = (entity, conditions) => ec.entity.find(entity).condition(conditions).disableAuthz().one() != null
const store = (entity, values) => call("store#" + entity, values)

const rows = (entity, conditions) => Array.from(ec.entity.find(entity).condition(conditions).disableAuthz().list())
// the Buy editor's group: MarbleErpBuy's authorizations with their filters, and its permissions but the approvals
function buyEditGroup() {
    const userGroupId = "ODW_BUY_EDIT"
    if (exists("moqui.security.UserGroup", {userGroupId})) return
    store("moqui.security.UserGroup", {userGroupId, description: "Walk: buy, with no approval", groupTypeEnumId: "UgtMarbleErp"})
    for (const {userPermissionId, fromDate} of rows("moqui.security.UserGroupPermission", {userGroupId: "MarbleErpBuy"}))
        if (!APPROVALS.includes(userPermissionId))
            store("moqui.security.UserGroupPermission", {userGroupId, userPermissionId, fromDate})
    for (const authz of rows("moqui.security.ArtifactAuthz", {userGroupId: "MarbleErpBuy"})) {
        const artifactAuthzId = authz.artifactAuthzId.replace("MarbleErpBuy", userGroupId)
        store("moqui.security.ArtifactAuthz", Object.assign({}, authz.getMap(), {artifactAuthzId, userGroupId}))
        for (const filter of rows("moqui.security.ArtifactAuthzFilter", {artifactAuthzId: authz.artifactAuthzId}))
            store("moqui.security.ArtifactAuthzFilter", Object.assign({}, filter.getMap(), {artifactAuthzId}))
    }
}

spec({
    setupSpec() {
        login("john.doe")
        buyEditGroup()
        for (const [partyId, user] of Object.entries(USERS)) {
            if (exists("moqui.security.UserAccount", {userId: partyId})) continue
            store("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            store("mantle.party.Person", {partyId, firstName: user.name, lastName: "Spec"})
            store("moqui.security.UserAccount", {
                userId: partyId,
                username: user.username,
                partyId,
                userFullName: user.name,
                currentPassword: PASSWORD,
                passwordHashType: "SHA"
            })
            store("moqui.security.UserGroupMember", {userId: partyId, userGroupId: user.group, fromDate: ec.user.nowTimestamp})
            store("mantle.party.PartyRelationship", {
                partyRelationshipId: partyId + "_ORG",
                fromPartyId: partyId,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: ec.user.nowTimestamp
            })
        }
        // two services of the organization's: the orders' line, and the one the entry row adds
        for (const productId of ["ODW_SERVICE", "ODW_SERVICE_ADD"]) {
            if (exists("mantle.product.Product", {productId})) continue
            store("mantle.product.Product", {
                productId,
                pseudoId: productId,
                productName: "Walk " + productId,
                productTypeEnumId: "PtService",
                ownerPartyId: ORG
            })
        }
        const product = {productId: "ODW_SERVICE"}
        for (const [orderId, order] of Object.entries(ORDERS)) {
            if (exists("mantle.order.OrderHeader", {orderId})) continue
            store("mantle.order.OrderHeader", {
                orderId,
                statusId: order.statusId,
                currencyUomId: "USD",
                entryDate: ec.user.nowTimestamp,
                placedDate: ec.user.nowTimestamp,
                orderRevision: 1,
                orderName: "Walk " + orderId
            })
            store("mantle.order.OrderPart", {
                orderId,
                orderPartSeqId: "01",
                statusId: order.statusId,
                vendorPartyId: order.purchase ? SUPPLIER : ORG,
                customerPartyId: order.purchase ? ORG : CUSTOMER
            })
            store("mantle.order.OrderItem", {
                orderId,
                orderItemSeqId: "01",
                orderPartSeqId: "01",
                itemTypeEnumId: "ItemProduct",
                productId: product.productId,
                itemDescription: "Walk line",
                quantity: 2,
                unitAmount: 50
            })
        }
    }
})

feature("the walk users and orders are there", {
    when() {
        return {
            users: Object.keys(USERS).filter(userId => exists("moqui.security.UserAccount", {userId})).length,
            orders: Object.keys(ORDERS).filter(orderId => exists("mantle.order.OrderHeader", {orderId})).length
        }
    },
    then({users, orders}) {
        users == 4
        orders == 8
    }
})
