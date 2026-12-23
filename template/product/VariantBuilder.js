// The variant builder of Catalog › Product › Variants (plan/MR-Upgrade.md §6.6 C, screen/SimpleScreens/Catalog/Product/
// VariantBuilder.xml): Mantle's preview#VariantProducts for the page, and create#VariantProducts for the chosen rows, each
// row's result a message. The rules (catalog authority over the owner, the organization's variant policy, the preview's
// revision) are Mantle's. CC0 plus patent grant.

// hemp: mr-marble:outline/ProductRecord
const PS = "mantle.product.ProductServices."
const truthy = value => value === true || value === "true" || value === "Y"
const keys = text => ec.resource.script("component://mr-marble/template/basic/ListSelection.js").keys(text)

// The builder's own parameters: from the action's keep (JSON) when it has one, else the request's
function kept(p) {
    const given = p.keep ? ec.resource.script("component://mr-marble/template/basic/ListSelection.js").kept(p.keep) : p
    const out = {productId: given.productId}
    for (const name of ["productTypeEnumId", "productFeatureGroupIds", "copyCategoryMembers", "pageIndex"]) {
        const value = given[name]
        if (value != null && value !== "") out[name] = Array.isArray(value) ? value.join(",") : String(value)
    }
    return out
}
// What the variants are, as Mantle's services take it
function options(p) {
    const out = {productId: p.productId, productTypeEnumId: p.productTypeEnumId || "PtAsset"}
    const groups = keys(p.productFeatureGroupIds)
    if (groups.length) out.productFeatureGroupIdSet = groups
    if (truthy(p.copyCategoryMembers)) out.copyCategoryMembers = true
    return out
}
// A service's answer, or its refusal as {error}
function attempt(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(name).parameters(parameters).call() || {}
        if (ec.message.hasError()) return {error: ec.message.errors.join(" ")}
        return out
    } catch (err) {
        return {error: String(err?.message ?? err)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// The page of combinations: rows ({comboKey, combination, proposedProductId, existingProductId, featureExtra, reason}),
// totalCount, pageIndex, pageSize, previewRevision, the product's selectable feature groups, whether its policy copies
// categories, and the refusal (error) when Mantle refused the preview
function preview(p) {
    const args = options(p)
    const out = attempt(
        PS + "preview#VariantProducts",
        Object.assign({}, args, {pageIndex: Number(p.pageIndex || 0), pageSize: 50})
    )
    const groups = attempt(PS + "find#ProductFeatureGroups", {productId: p.productId, applTypeEnumId: "PfatSelectable"})
    const owner = ec.entity.find("mantle.product.Product").condition("productId", p.productId).one()?.ownerPartyId
    const policy = owner && owner !== "_NA_" ? attempt(PS + "get#VariantSettings", {organizationPartyId: owner}) : {}
    const rows = Array.from(out.rows || []).map(row => ({
        comboKey: Array.from(row.productFeatureIds || []).join("+"),
        combination: row.combination,
        proposedProductId: row.proposedProductId,
        existingProductId: row.existingProductId || null,
        featureExtra: row.featureExtra ?? null,
        reason: row.reason || ""
    }))
    return {
        rows,
        error: out.error || null,
        totalCount: Number(out.totalCount || 0),
        existingCount: rows.filter(row => row.existingProductId).length,
        pageIndex: Number(out.pageIndex || 0),
        pageSize: Number(out.pageSize || 50),
        previewRevision: out.previewRevision || null,
        productTypeEnumId: args.productTypeEnumId,
        groupIds: Array.from(groups.productFeatureGroupList || []).map(row => row.productFeatureGroupId),
        categoryCopyAllowed: !!policy?.settings?.copyCategoryMembers
    }
}

// Makes the chosen combinations (selectedCombos: "+"-joined feature ids) at the preview's revision; each one's result is a
// message (made, already a variant, or why not), a refusal of the whole an error
function create(p) {
    const sets = keys(p.selectedCombos).map(key => key.split("+").filter(Boolean))
    if (!sets.length) {
        ec.message.addError("Choose the combinations to make")
        return
    }
    // Mantle checks the revision only when given: a post without the preview's is refused here
    if (!p.previewRevision) {
        ec.message.addError("Preview the combinations before making them")
        return
    }
    const out = attempt(
        PS + "create#VariantProducts",
        Object.assign(options(kept(p)), {selectedFeatureSets: sets, previewRevision: p.previewRevision})
    )
    if (out.error) {
        ec.message.addError(out.error)
        return
    }
    for (const row of Array.from(out.results || [])) {
        if (row.result === "created") ec.message.addMessage("Variant " + row.productId + " made", "success")
        else if (row.result === "existing") ec.message.addMessage("Already a variant: " + row.productId, "info")
        else ec.message.addMessage("Not made " + (row.featureKey || "") + ": " + (row.error || "refused"), "warning")
    }
}

;({kept, preview, create})
