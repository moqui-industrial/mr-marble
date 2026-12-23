// The category tree of Catalog › Categories › Tree (plan/MR-Upgrade.md §6.6 C, screen/SimpleScreens/Catalog/Category/
// CategoryTree.xml): each place of a category in the tree as a row, a category under two parents twice. Marble's own entity
// reads over the categories of the user's catalog scope (Mantle's get#CatalogOwnerScope: the active organization's and the
// shared ones, every one for an administrator) and their current parent edges; the moves are Mantle's move#CategoryParent,
// which checks again what a row says. An occurrence is the place's path from a root, the format Mantle's move takes: a
// URI-encoded JSON list of [productCategoryId, productCategoryRollupId], the root's with null. CC0 plus patent
// grant.

// hemp: mr-marble:outline/Categories
const R = "mantle.product.category.ProductCategoryRollup"
// the most rows a tree shows, and the deepest a path goes (a cycle Mantle refuses could not loop here either)
const ROW_CAP = 1000
const DEPTH_CAP = 30
const ms = v => (v == null || v === "" ? null : Number(String(v)))
const occurrence = parts => encodeURIComponent(JSON.stringify(parts))

function scope() {
    return ec.service.sync().name("mantle.product.ProductServices.get#CatalogOwnerScope").disableAuthz().call() || {}
}
const readableBy = s => row => s.systemAdmin || Array.from(s.ownerPartyIds || []).includes(row.ownerPartyId || "_NA_")

// The rows of the tree: every place (parentOccurrenceId empty), or the places just under parentOccurrenceId (a level the
// browser asks for). Each row: the category's fields, occurrenceId, parentOccurrenceId, originalParentProductCategoryId and
// fromDate (its edge, none at the top), sequenceNum, childCount and productCount (its current members).
function rows({parentOccurrenceId} = {}) {
    const at = ms(ec.user.nowTimestamp),
        s = scope(),
        readable = readableBy(s)
    const byId = {}
    for (const row of ec.entity.find("mantle.product.category.ProductCategory").disableAuthz().list())
        if (readable(row)) byId[row.productCategoryId] = row
    const current = row =>
        (ms(row.fromDate) == null || ms(row.fromDate) <= at) && (ms(row.thruDate) == null || ms(row.thruDate) > at)
    const edges = Array.from(ec.entity.find(R).disableAuthz().list()).filter(
        edge => current(edge) && byId[edge.productCategoryId] && byId[edge.parentProductCategoryId]
    )
    const childrenOf = {}
    for (const edge of edges)
        (childrenOf[edge.parentProductCategoryId] = childrenOf[edge.parentProductCategoryId] || []).push(edge)
    const name = id => String(byId[id].categoryName || "")
    for (const list of Object.values(childrenOf))
        list.sort(
            (a, b) =>
                Number(a.sequenceNum || 0) - Number(b.sequenceNum || 0) ||
                name(a.productCategoryId).localeCompare(name(b.productCategoryId))
        )
    const members = {}
    for (const member of ec.entity
        .find("mantle.product.category.ProductCategoryMember")
        .condition("productCategoryId", "in", Object.keys(byId))
        .disableAuthz()
        .list())
        if (current(member)) members[member.productCategoryId] = (members[member.productCategoryId] || 0) + 1
    const out = []
    const make = (id, parts, edge) => {
        const row = byId[id]
        return {
            occurrenceId: occurrence(parts),
            parentOccurrenceId: parts.length > 1 ? occurrence(parts.slice(0, -1)) : "",
            productCategoryId: id,
            pseudoId: row.pseudoId || id,
            categoryName: row.categoryName,
            productCategoryTypeEnumId: row.productCategoryTypeEnumId,
            ownerPartyId: row.ownerPartyId,
            originalParentProductCategoryId: edge?.parentProductCategoryId || null,
            parentName: edge ? byId[edge.parentProductCategoryId].categoryName || edge.parentProductCategoryId : "",
            productCategoryRollupId: edge?.productCategoryRollupId || null,
            fromDate: edge?.fromDate ?? null,
            sequenceNum: edge?.sequenceNum ?? null,
            childCount: (childrenOf[id] || []).length,
            productCount: members[id] || 0,
            depth: parts.length - 1
        }
    }
    const walk = (id, parts, edge, all) => {
        if (out.length >= ROW_CAP) return
        out.push(make(id, parts, edge))
        if (!all || parts.length > DEPTH_CAP) return
        for (const child of childrenOf[id] || [])
            if (!parts.some(part => part[0] === child.productCategoryId))
                walk(child.productCategoryId, parts.concat([[child.productCategoryId, child.productCategoryRollupId]]), child, true)
    }
    if (parentOccurrenceId) {
        // one level, under a place whose path is still the tree's
        let parts
        try {
            parts = JSON.parse(decodeURIComponent(parentOccurrenceId))
        } catch (e) {
            return []
        }
        const last = Array.isArray(parts) && parts.length ? parts[parts.length - 1] : null
        if (!last || !byId[last[0]]) return []
        const {matchesStep} = ec.resource.script("component://mr-mantle/service/mantle/product/CategoryTree.js")
        for (let i = 1; i < parts.length; i++) {
            const links = childrenOf[parts[i - 1][0]] || []
            if (!links.some(edge => edge.productCategoryId === parts[i][0] && matchesStep(edge, parts[i][1]))) return []
        }
        for (const child of childrenOf[last[0]] || [])
            walk(child.productCategoryId, parts.concat([[child.productCategoryId, child.productCategoryRollupId]]), child, false)
        return out
    }
    const roots = Object.keys(byId)
        .filter(id => !edges.some(edge => edge.productCategoryId === id))
        .sort((a, b) => name(a).localeCompare(name(b)))
    for (const id of roots) walk(id, [[id, null]], null, true)
    return out
}

// Whether the user may move categories at all (Mantle checks each move's categories)
function mayEdit() {
    const access = ec.resource.script("component://mr-mantle/service/mantle/product/ProductAccess.js")
    return access.has("PRODUCT_CATALOG_EDIT") || access.has("PRODUCT_CATALOG_ADMIN")
}

;({rows, mayEdit})
