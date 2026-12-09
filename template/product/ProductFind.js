// Find Product's conditions beyond its find fields (plan/MR-Upgrade.md §6.6 B, screen/SimpleScreens/Catalog/Product/FindProduct.xml):
// the quick filter, the lifecycle (a product with no status counts as Active, as Mantle reads it), a supplier's item code
// (for a user who may read supplier prices) and an exact identifier (the id, the pseudo id, or a product or other
// identification's value). Marble's own entity finds, no service. CC0 plus patent grant.

const cf = ec.entity.conditionFactory
// the most products a supplier item code or an identifier brings into the find
const MATCH_CAP = 500
const LIFECYCLE = ["PrdDraft", "PrdActive", "PrdDiscontinued", "PrdObsolete"]

// The product ids of an entity's rows matching field by a condition, at most MATCH_CAP
function productIds(entityName, condition) {
    return Array.from(
        ec.entity.find(entityName).condition(condition).selectField("productId").distinct(true).limit(MATCH_CAP).list()
    ).map(row => row.productId)
}

const mayReadSupplierPrices = () => {
    const access = ec.resource.script("component://mr-mantle/service/mantle/product/ProductAccess.js")
    return access.has("SUPPLIER_PRICE_VIEW") || access.has("SUPPLIER_PRICE_EDIT")
}

// The list's condition, or null: each given filter narrows it
function productCondition({quickFilter, lifecycle, supplierItemCode, identifierExact}) {
    const all = []
    const quick = ec.resource
        .script("component://mr-marble/template/basic/ListFind.js")
        .quickCondition(quickFilter, ["productId", "pseudoId", "productName"], [])
    if (quick) all.push(quick)
    const status = String(lifecycle ?? "").trim()
    if (LIFECYCLE.includes(status)) {
        // no status is Active, or Discontinued once its sales discontinuation date has passed (Mantle's effectiveStatus)
        const now = ec.user.nowTimestamp,
            noStatus = cf.makeCondition("statusId", "is-null", null),
            ended = cf.makeCondition("salesDiscontinuationDate", "less-equals", now),
            notEnded = cf.makeCondition(
                [
                    cf.makeCondition("salesDiscontinuationDate", "is-null", null),
                    cf.makeCondition("salesDiscontinuationDate", "greater", now)
                ],
                "or"
            )
        const byStatus = cf.makeCondition("statusId", "equals", status)
        all.push(
            status === "PrdActive"
                ? cf.makeCondition([byStatus, cf.makeCondition([noStatus, notEnded], "and")], "or")
                : status === "PrdDiscontinued"
                  ? cf.makeCondition([byStatus, cf.makeCondition([noStatus, ended], "and")], "or")
                  : byStatus
        )
    }
    const code = String(supplierItemCode ?? "").trim()
    if (code && mayReadSupplierPrices()) {
        const ids = productIds(
            "mantle.product.ProductPrice",
            cf.makeCondition("otherPartyItemId", "like", code + "%").ignoreCase()
        )
        all.push(cf.makeCondition("productId", "in", ids.length ? ids : ["_NONE_"]))
    }
    const exact = String(identifierExact ?? "").trim()
    if (exact) {
        const ids = new Set([
            ...productIds(
                "mantle.product.Product",
                cf.makeCondition(
                    [cf.makeCondition("productId", "equals", exact), cf.makeCondition("pseudoId", "equals", exact)],
                    "or"
                )
            ),
            ...productIds("mantle.product.ProductIdentification", cf.makeCondition("idValue", "equals", exact)),
            ...productIds("mantle.product.ProductOtherIdentification", cf.makeCondition("idValue", "equals", exact))
        ])
        all.push(cf.makeCondition("productId", "in", ids.size ? Array.from(ids) : ["_NONE_"]))
    }
    return all.length ? cf.makeCondition(all, "and") : null
}

// The lifecycle of a product row as Mantle reads it, and its word
function statusText(statusId, salesDiscontinuationDate) {
    const ended = salesDiscontinuationDate != null && Number(salesDiscontinuationDate) <= Number(ec.user.nowTimestamp)
    const effective = statusId || (ended ? "PrdDiscontinued" : "PrdActive")
    return (
        ec.entity.find("moqui.basic.StatusItem").condition("statusId", effective).useCache(true).one()?.description || effective
    )
}

;({productCondition, mayReadSupplierPrices, statusText})
