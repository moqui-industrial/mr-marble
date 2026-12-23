// A store's Checkout tab (plan/MR-Upgrade.md §6.7 C, screen/SimpleScreens/ProductStore/StoreCheckout.xml): Mantle's
// StoreAdminServices read for the screen, each refusal kept as the screen's error rather than read as nothing found:
// the readiness findings, the local rates, a simulation and a tax preview when their samples are given, and the history.
// CC0 plus patent grant.

// hemp: mr-marble:outline/StoreCheckout
const A = "mantle.product.StoreAdminServices."
const blank = value => value == null || String(value).trim() === ""
const errors = []
function attempt(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(name).parameters(parameters).call() || {}
        if (ec.message.hasError()) {
            errors.push(ec.message.errors.join(" "))
            return {}
        }
        return out
    } catch (err) {
        errors.push(String(err?.message ?? err))
        return {}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
const stateWords = {ok: "Ready", blocking: "To fix", warning: "Warning"}

function read(p) {
    errors.length = 0
    const productStoreId = p.productStoreId
    const readiness = attempt(A + "check#StoreReadiness", {productStoreId})
    const findings = Array.from(readiness.findings || []).map(row => ({
        area: row.area,
        label: row.label,
        stateText: stateWords[row.severity] || row.severity,
        message: row.message || "",
        fix: row.fix || ""
    }))
    const settings = attempt(A + "get#CheckoutSettings", {productStoreId})
    const rates = Array.from(settings.rates || []).map(row =>
        Object.assign({}, row, {
            datesText: (row.fromDateText || "") + " – " + (row.thruDateText || "") + " · " + (row.stateText || ""),
            ended: !!row.ended
        })
    )
    let quotes = []
    if (!blank(p.simCountryGeoId) || !blank(p.simAmount) || !blank(p.simWeight)) {
        const simulated = attempt(A + "simulate#StoreShipping", {
            productStoreId,
            countryGeoId: p.simCountryGeoId || null,
            stateProvinceGeoId: p.simStateGeoId || null,
            postalCodeGeoId: p.simPostalCodeGeoId || null,
            amount: p.simAmount || null,
            weight: p.simWeight || null,
            weightUomId: p.simWeightUomId || null
        })
        quotes = Array.from(simulated.quotes || []).map(row =>
            Object.assign({}, row, {availableText: row.available ? "Yes" : "No"})
        )
    }
    let taxRows = [],
        taxText = null
    if (!blank(p.taxGeoId)) {
        const tax = attempt(A + "preview#StoreTax", {
            productStoreId,
            destinationGeoId: p.taxGeoId,
            amount: p.taxAmount || null,
            quantity: p.taxQuantity || null,
            shippingAmount: p.taxShipping || null
        })
        taxRows = Array.from(tax.rows || []).map(row => ({
            authorityText: (row.authorityName || "") + " · " + (row.itemText || ""),
            rateText: row.taxPercentage == null ? "" : String(row.taxPercentage) + "%",
            baseText: row.taxableAmount == null ? "" : String(row.taxableAmount),
            taxText: row.taxAmount == null ? row.exemptReason || "" : String(row.taxAmount)
        }))
        taxText = [tax.gatewayName, tax.displayText, tax.message].filter(text => !blank(text)).join(" · ") || null
    }
    const store = attempt(A + "get#Store", {productStoreId, include: ["history"]})
    return {
        findings,
        ready: !!readiness.ready,
        blocking: findings.filter(row => row.stateText === stateWords.blocking).length,
        warnings: findings.filter(row => row.stateText === stateWords.warning).length,
        rates,
        canEdit: !!settings.canEdit,
        quotes,
        taxRows,
        taxText,
        history: Array.from(store.history || []),
        error: errors.length ? errors.join(" · ") : null
    }
}

;({read})
