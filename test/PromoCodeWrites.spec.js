// Marble's promotion code screens (screen/SimpleScreens/ProductStore/Promotion/PromoCode) write a code through Mantle's
// store#PromoCode, which keeps a code's text unique within its store's organization (the entity's own index is no longer
// unique; plans/archive/Security-Review.md SEC-BAP-108 review), and end one through expire#PromoCode; Edit Promotion saves its
// rule parameters through store#PromotionParameters. Run: ./moq test mr-marble --spec PromoCodeWrites
const root = "component://mr-marble/screen/SimpleScreens.xml"
const path = "ProductStore/Promotion/PromoCode/FindPromoCode/createPromoCode"
function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const post = parameters => post0(path, parameters)
function post0(screenPath, parameters) {
    const out = sys(() => ec.screen.makeTest().rootScreen(root).render(screenPath, parameters, "post"))
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return errors
}
const count = text => sys(() => ec.entity.find("mantle.product.store.ProductStorePromoCode").condition("promoCode", text).count())

feature("a promotion code made on Marble's screen is unique within its store's organization", {
    when() {
        login("john.doe")
        const parameters = {
            productStoreId: "POPC_DEFAULT",
            storePromotionId: "PopcNewCustomer",
            promoCode: "SPECPCWTWICE",
            userEntered: "Y"
        }
        const first = post(parameters)
        const second = post(Object.assign({}, parameters, {promoCode: "specpcwtwice"}))
        return {first, second, made: count("SPECPCWTWICE") + count("specpcwtwice")}
    },
    then({first, second, made}) {
        first == ""
        second.includes("CODE_TAKEN")
        made == 1
    }
})

// Edit Promotion's parameter list posts its rows (parameterName_N, parameterValue_N) as one map to Mantle's
// store#PromotionParameters, which types each value by the rule's in-parameter.
feature("Edit Promotion's parameters are saved through store#PromotionParameters", {
    when() {
        login("john.doe")
        const errors = post0("ProductStore/Promotion/EditPromotion/storePromoParameters", {
            productStoreId: "POPC_DEFAULT",
            storePromotionId: "PopcNewCustomer",
            parameterName_0: "discountPercent",
            parameterValue_0: "15",
            _isMulti: "true"
        })
        const row = sys(() =>
            ec.entity
                .find("mantle.product.store.ProductStorePromoParameter")
                .condition({storePromotionId: "PopcNewCustomer", parameterName: "discountPercent"})
                .useCache(false)
                .one()
        )
        return {errors, value: row?.parameterValue}
    },
    then({errors, value}) {
        errors == ""
        Number(value) == 15
    }
})
