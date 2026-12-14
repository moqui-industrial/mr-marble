// The authority of the catalog and store writes Mantle has no service for (plan/impl-r3-catalog.md, Left as direct
// writes): a list's filters narrow what a screen finds, not what a transition writes, so each such transition asks Mantle's
// own checks first and refuses another organization's record as missing. CC0 plus patent grant.

const catalog = () => ec.resource.script("component://mr-mantle/service/mantle/product/CatalogPolicy.js")
const stores = () => ec.resource.script("component://mr-mantle/service/mantle/product/StoreAdmin.js")

// A product the user changes: catalog edit authority over its owner (a shared one a system administrator's); toProductId,
// when given, a product the user reads
function product(productId, toProductId) {
    const policy = catalog()
    policy.product(productId, policy.scope({}, "edit"), true)
    if (toProductId) policy.product(toProductId, policy.scope({}, "read"), false)
}
// A store the user changes: store editing access (COMMERCE_STORE_EDIT) in the store's organization
function store(productStoreId) {
    const admin = stores()
    admin.storeOf(admin.scope("edit"), productStoreId)
}

// The generic party editor cannot change staff or move a period to another store, party or role.
function changeParty(p, end) {
    const {productStoreId, productStorePartyId, partyId, roleTypeId} = p
    store(productStoreId)
    const entity = "mantle.product.store.ProductStoreParty"
    const row = productStorePartyId && ec.entity.find(entity).condition({productStorePartyId}).one()
    if (!row || row.productStoreId !== productStoreId || row.partyId !== partyId ||
        row.roleTypeId !== roleTypeId || row.roleTypeId === "StoreStaff")
        throw new Error("RECORD_UNAVAILABLE: Select a party on this store")
    const values = {productStorePartyId}
    if (end) {
        if (row.thruDate != null) throw new Error("STALE_REVISION: Reload the store")
        values.thruDate = Number(row.fromDate) > Number(ec.user.nowTimestamp) ? row.fromDate : ec.user.nowTimestamp
    } else {
        values.thruDate = p.thruDate || null
        values.sequenceNum = p.sequenceNum
    }
    ec.service.sync().name("update#" + entity).parameters(values).call()
}

;({product, store, changeParty})
