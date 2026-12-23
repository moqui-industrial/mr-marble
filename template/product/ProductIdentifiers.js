// Edit Product's identifier Check and Generate (plan/MR-Upgrade.md §6.6 C, screen/SimpleScreens/Catalog/Product/EditProduct.xml):
// Mantle's validate#ProductIdentifier for a value as typed (its format, the organization's identifier policy and whether
// another product has it), or with generate for the value the policy makes, which Generate then assigns through
// store#ProductIdentifier. The answer is a message. CC0 plus patent grant.

// hemp: mr-marble:outline/ProductRecord
const PS = "mantle.product.ProductServices."
function validate(p, generate) {
    return (
        ec.service
            .sync()
            .name(PS + "validate#ProductIdentifier")
            .parameters({
                productId: p.productId,
                productIdTypeEnumId: p.productIdTypeEnumId,
                idValue: generate ? null : p.idValue,
                generate,
                forAssignment: true
            })
            .call() || {}
    )
}
const issuesOf = out => Array.from(out.issues || []).join("; ")

// A value checked, nothing written
function check(p) {
    const out = validate(p, false)
    if (ec.message.hasError()) return
    if (out.valid)
        ec.message.addMessage("Identifier " + out.normalizedValue + " is valid and not used by another product", "success")
    else
        ec.message.addMessage(
            "Identifier " + (out.normalizedValue || p.idValue || "") + " is not valid: " + issuesOf(out),
            "warning"
        )
}
// The policy's value made and assigned, or why not
function generate(p) {
    const out = validate(p, true)
    if (ec.message.hasError()) return
    if (!out.valid) {
        ec.message.addError("No identifier generated: " + issuesOf(out))
        return
    }
    ec.service
        .sync()
        .name(PS + "store#ProductIdentifier")
        .parameters({productId: p.productId, productIdTypeEnumId: p.productIdTypeEnumId, idValue: out.generatedValue})
        .call()
    if (!ec.message.hasError()) ec.message.addMessage("Identifier " + out.generatedValue + " generated and assigned", "success")
}

;({check, generate})
