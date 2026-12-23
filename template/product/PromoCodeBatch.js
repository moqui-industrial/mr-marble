// A batch of promotion codes (plan/MR-Upgrade.md §6.7 C, screen/SimpleScreens/ProductStore/Promotion/PromoCode/
// GenerateCodes.xml): Mantle's generate#PromoCodes, previewed (nothing written), then made with the render's operation key,
// each code's refusal a message. CC0 plus patent grant.

// hemp: mr-marble:outline/Promotions
const SERVICE = "mantle.product.StorePromotionServices.generate#PromoCodes"
const blank = value => value == null || String(value).trim() === ""
const truthy = value => value === true || value === "true" || value === "Y"

// The batch as Mantle takes it, from the form's fields
function parameters(p) {
    const out = {storePromotionId: p.storePromotionId, count: Number(p.count), numbered: truthy(p.numbered)}
    for (const name of ["prefix", "fromDate", "thruDate", "useLimitPerCode", "useLimitPerCustomer"])
        if (!blank(p[name])) out[name] = p[name]
    if (!blank(p.suffixLength)) out.suffixLength = Number(p.suffixLength)
    if (!blank(p.startNumber)) out.startNumber = Number(p.startNumber)
    if (truthy(p.requireParty)) out.requireParty = "Y"
    return out
}
function attempt(values) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(SERVICE).parameters(values).call() || {}
        if (ec.message.hasError()) return {error: ec.message.errors.join(" ")}
        return out
    } catch (err) {
        return {error: String(err?.message ?? err)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// The preview of the form's batch, once a count is given: {previewed, codes, makeCount, taken, collisions,
// existingWithPrefix, operationKey (for Make), error}
function preview(p) {
    if (blank(p.count)) return {previewed: false}
    const out = attempt(Object.assign(parameters(p), {preview: true}))
    if (out.error) return {previewed: false, error: out.error}
    return {
        previewed: true,
        codes: Array.from(out.codes || []),
        makeCount: Number(out.makeCount || 0),
        taken: Array.from(out.taken || []),
        collisions: Number(out.collisions || 0),
        existingWithPrefix: Number(out.existingWithPrefix || 0),
        // the render's key: a second Make of this preview answers the first result
        // (Mantle takes at most 40 characters)
        operationKey: "MPCB_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 2176782336).toString(36)
    }
}

// Makes the batch: a message of how many were made, and one for each code refused; a refusal of the whole an error
function make(p) {
    const out = attempt(Object.assign(parameters(p), {preview: false, operationKey: p.operationKey || null}))
    if (out.error) {
        ec.message.addError(out.error)
        return out
    }
    ec.message.addMessage(
        (out.doneCount || 0) + " codes made" + (out.alreadyApplied ? " (this batch was made before)" : ""),
        "success"
    )
    for (const row of Array.from(out.results || []).filter(row => !row.ok))
        ec.message.addMessage("Not made " + (row.promoCode || "") + ": " + (row.message || row.code || "refused"), "warning")
    return out
}

;({preview, make})
