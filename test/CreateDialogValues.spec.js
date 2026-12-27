// The create dialogs of two find screens take no value from the find's parameters (TUI review 2026-11-16): FindRequest's New
// Request keeps its Initial Status default (ReqSubmitted) when the find names a status, and FindProduct's New Product has an
// empty name when the find names one (their fields' from="null"). One qvt render of each, as the shell asks for it. And the
// purchase quick create offers its warehouses through the choices transition of the form it extends (getWhFacilitiesByOwner,
// plan/ui-review-buy.md BUY-UI-001; the terminal said "Could not load the choices"): one tui render.
// The quick creates of one record each (template/basic/CreateOnce.js, plan/ui-review-shell.md SHL-UI-004): a form sent twice
// opens the first record and says so, one changed in between makes another, and a post with no form key always makes one
// (what each create service answers is Mantle's, CreateOnce.spec.js). New customer asks for a customer already here first, as
// Find Customer does.
// Run: ./moq test mr-marble --spec CreateDialogValues
const webroot = "component://webroot/screen/webroot.xml"

spec({
    setupSpec() { login("john.doe") },
    // other specs take the first products they find
    cleanupSpec() {
        const products = ["SpecOnce", "SpecOnce changed"]
        ec.entity.find("mantle.product.Product").condition("productName", "in", products).disableAuthz().deleteAll()
    }
})

// the initial values of a form-single in a qvt render, as text
function initialOf(path, parameters, formName) {
    const str = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .renderMode("qvt")
        .withStaticData()
        .render(path, Object.assign({lastStandalone: "true"}, parameters), null)
    ec.message.clearErrors()
    const output = String(str.output || "")
    const found = output.match(new RegExp(`<m-form name="${formName}"[^>]*:fields-initial="([^"]*)"`))
    const assignee = output.slice(found?.index || 0).match(/<m-drop-down[^>]*name="assignToPartyId"[^>]*>/)
    return {status: str.status, errors: str.errorMessages.join(" | "), initial: found ? found[1] : "", assignee: assignee ? assignee[0] : ""}
}

feature("New Request's Initial Status and New Product's name are not the find's", {
    when() {
        return {
            request: initialOf("apps/marble/Request/FindRequest", {statusId: "ReqCompleted"}, "NewRequestForm"),
            product: initialOf("apps/marble/Catalog/Product/FindProduct", {productName: "SpecFindName"}, "NewProductForm")
        }
    },
    then({request, product}) {
        request.status == 200 && request.errors == ""
        request.initial.includes("'statusId':'ReqSubmitted'")
        !request.initial.includes("ReqCompleted")
        // a request may be made without an assignee
        request.assignee.includes(" allow-empty ")
        product.status == 200 && product.errors == ""
        product.initial.includes("'productName':''")
        !product.initial.includes("SpecFindName")
    }
})

feature("Purchase quick create resolves warehouse choices for its customer organization", {
    when() {
        const result = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .renderMode("tui")
            .render("apps/marble/QuickCreate/NewPurchaseOrder", {lastStandalone: "1"}, null)
        ec.message.clearErrors()
        return {status: result.status, errors: result.errorMessages.join(" | "), output: String(result.output || "")}
    },
    then({status, errors, output}) {
        status == 200 && errors == ""
        output.includes('"optionsUrl":"/apps/marble/QuickCreate/NewPurchaseOrder/getWhFacilitiesByOwner"')
        output.includes('"dependsOn":{"customerPartyId":"customerPartyId"}')
        // the key of the form it extends, so one sent twice opens the first order (SHL-UI-004)
        /"name":"createFormKey".{0,80}"value":"[^"]{24}"/.test(output)
    }
})

feature("a quick create sent twice opens the first record; a changed one, or one with no form key, makes another", {
    when() {
        // a post to a quick create: the record it opens, its messages and its errors
        const post = (path, parameters, idField) => {
            const out = ec.screen.makeTest().rootScreen(webroot).render("apps/marble/QuickCreate/" + path, parameters, "post")
            const result = {
                id: (new RegExp("[?&]" + idField + "=([^&]+)").exec(String(out.header("Location") || "")) || [])[1] || null,
                errors: Array.from(out.errorMessages || []).join(" | "),
                messages: Array.from(ec.message.messages || []).join(" | ")
            }
            ec.message.clearAll()
            return result
        }
        const kinds = {
            task: ["NewTask/createTask", {workEffortName: "SpecOnce"}, "workEffortId", "workEffortName"],
            project: ["NewProject/createProject", {workEffortName: "SpecOnce"}, "workEffortId", "workEffortName"],
            request: ["NewRequest/createRequest", {requestName: "SpecOnce"}, "requestId", "requestName"],
            product: ["NewProduct/createProduct", {productName: "SpecOnce", productTypeEnumId: "PtService"}, "productId", "productName"],
            invoice: ["NewInvoice/createInvoice", {fromPartyId: "ORG_ZIZI_RETAIL", toPartyId: "CustJqp"}, "invoiceId", "referenceNumber"],
            payment: [
                "NewIncomingPayment/createPayment",
                {fromPartyId: "CustJqp", toPartyId: "ORG_ZIZI_RETAIL", amount: "5"},
                "paymentId",
                "comments"
            ]
        }
        const made = {}
        for (const [kind, [path, values, idField, changes]] of Object.entries(kinds)) {
            const form = Object.assign({createFormKey: "SPEC_CDV_" + kind}, values)
            made[kind] = {
                first: post(path, form, idField),
                again: post(path, form, idField),
                changed: post(path, Object.assign({}, form, {[changes]: "SpecOnce changed"}), idField),
                noKey: post(path, values, idField)
            }
        }
        // a new request takes the form's fields and no other value posted with them
        const other = post(kinds.request[0], {requestName: "SpecOnce other", filedByPartyId: "CustJqp", requestResolutionEnumId: "RrFixed"}, "requestId")
        const isolated = ec.artifactExecution.disableAuthz()
        const otherRequest = {
            row: ec.entity.find("mantle.request.Request").condition("requestId", other.id).one()?.getMap(),
            reporters: Array.from(
                ec.entity.find("mantle.request.RequestParty").condition({requestId: other.id, roleTypeId: "Reporter"}).list()
            ).map(row => row.partyId)
        }
        if (!isolated) ec.artifactExecution.enableAuthz()
        const customer = values =>
            post("NewCustomer/createAccount", Object.assign({organizationName: "SpecOnce Buyer", organizationPartyId: "ORG_ZIZI_RETAIL"}, values), "partyId")
        const anyway = {createAnyway: "Y", createFormKey: "SPEC_CDV_customer"}
        return {made, otherRequest, customers: [customer({}), customer({}), customer(anyway), customer(anyway)]}
    },
    then({made, otherRequest, customers}) {
        otherRequest.row.requestName == "SpecOnce other" && otherRequest.row.statusId == "ReqDraft"
        otherRequest.row.requestResolutionEnumId == "RrUnresolved" && !otherRequest.reporters.includes("CustJqp")
        Object.values(made).every(({first}) => !!first.id && first.errors == "" && !first.messages.includes("already sent"))
        Object.values(made).every(({first, again}) => again.id == first.id && again.messages.includes("already sent"))
        Object.values(made).every(({first, changed, noKey}) => new Set([first.id, changed.id, noKey.id]).size == 3)
        !!customers[0].id && !customers[1].id && customers[1].errors.includes("DUPLICATE_POSSIBLE")
        !!customers[2].id && customers[2].id != customers[0].id && customers[3].id == customers[2].id
    }
})
