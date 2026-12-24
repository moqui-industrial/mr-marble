// Edit Product's Audit log (Catalog/Product/EditProduct/AuditLog.xml): the product's own changes and its prices', newest
// first. A price's are those of a price the user may read (Mantle's PricePolicy findPrices, so no supplier price without its
// view permission), and only when every scope the row had before is readable too (earlierScopesVisible). A new price is one
// row, its amount; the reason is on each row, so the changeReason field's own rows are left out. CC0 plus patent grant.
// hemp: mr-marble:outline/ProductRecord
const PRODUCT = "mantle.product.Product"
const PRICE = "mantle.product.ProductPrice"
const LIMIT = 200
const CREATION_MILLIS = 1000

const logsOf = (changedEntityName, ids) =>
    ids.length
        ? Array.from(
              ec.entity
                  .find("moqui.entity.EntityAuditLog")
                  .condition("changedEntityName", changedEntityName)
                  .condition("pkPrimaryValue", "in", ids)
                  .condition("changedFieldName", "not-equals", "changeReason")
                  // not the changes of a custom field the user does not see
                  .condition(ec.entity.customFieldAuditCondition(changedEntityName))
                  .orderBy("-changedDate")
                  .limit(LIMIT * 2)
                  .list()
          )
        : []

// The product's prices the user may read, ended ones too, by id; none for a user with no price authority
function readablePrices(productId) {
    const policy = ec.resource.script("component://mr-mantle/service/mantle/product/PricePolicy.js")
    let prices
    try {
        prices = policy.execute("findPrices", {productId, direction: "all", includeHistory: true}).productPriceList
    } catch (error) {
        // no price authority is no price rows; anything else is named in the log and the product's own rows still show
        if (!String(error.message).includes("Price read authority"))
            ec.logger.error("Prices of product " + productId + " were not read for its audit log: " + error.message)
        return new Map()
    }
    return new Map(
        Array.from(prices)
            .filter(row => policy.execute("earlierScopesVisible", {productPriceId: row.productPriceId}).visible)
            .map(row => [row.productPriceId, Object.assign({supplierPrice: policy.direction(row) === "purchase"}, row)])
    )
}

function priceText(price) {
    const type = ec.entity.find("moqui.basic.Enumeration").condition("enumId", price.priceTypeEnumId).useCache(true).one()
    const parts = [
        ec.l10n.localize(price.supplierPrice ? "Supplier price" : "Price"),
        price.productPriceId,
        type?.description,
        price.priceUomId
    ]
    if (toDecimal(price.minQuantity ?? 0).compare(1) > 0)
        parts.push(ec.l10n.localize("from") + " " + ec.l10n.format(price.minQuantity, "#,##0.######"))
    return parts.filter(Boolean).join(" ")
}

// A value as the record shows it: a date and time in the user's zone
function valueText(log, text) {
    if (/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(String(text ?? ""))) return ec.l10n.format(new Date(text), "yyyy-MM-dd HH:mm")
    return ec.entity.formatFieldString(log.changedEntityName, log.changedFieldName, text)
}

function rows(productId) {
    // the audit log itself is no one's: only a product the user finds (the app's entity filter) answers
    if (!ec.entity.find(PRODUCT).condition("productId", productId).one())
        throw Object.assign(new Error("Product not found"), {moquiErrorKind: "NotFound"})
    const prices = readablePrices(productId)
    const priceLogs = logsOf(PRICE, Array.from(prices.keys()))
    // a price's creation writes a row for each field it was given, a moment apart: its amount alone says it
    const createdAt = new Map()
    for (const log of priceLogs)
        if (log.changedFieldName === "price" && log.oldValueText == null)
            createdAt.set(log.pkPrimaryValue, Number(log.changedDate))
    const ofCreation = log =>
        log.changedFieldName !== "price" &&
        log.oldValueText == null &&
        Math.abs(Number(log.changedDate) - (createdAt.get(log.pkPrimaryValue) ?? -Infinity)) < CREATION_MILLIS
    return logsOf(PRODUCT, [productId])
        .concat(priceLogs.filter(log => !ofCreation(log)))
        .sort((a, b) => Number(b.changedDate) - Number(a.changedDate))
        .slice(0, LIMIT)
        .map(log => {
            const price = log.changedEntityName === PRICE ? prices.get(log.pkPrimaryValue) : null
            return Object.assign({}, log.getMap(), {
                changedText: ec.l10n.format(log.changedDate, "yyyy-MM-dd HH:mm:ss"),
                oldText: valueText(log, log.oldValueText),
                newText: valueText(log, log.newValueText),
                recordText: price ? priceText(price) : ec.l10n.localize("Product")
            })
        })
}

;({rows})
