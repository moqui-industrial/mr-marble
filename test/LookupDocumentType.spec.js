// Marble's party and product lookups (template/party/PartyForms.xml searchPartyList, template/product/ProductTransitions.xml
// getProductList) search the app's own party and product documents, never a document type a request names
// (plans/archive/Security-Review-Medium.md SEC-DAT-81: a request's documentType searched any store, each answer a yes or no):
// a party lookup asked for products answers parties, a product lookup asked for parties answers products. As john.doe,
// after the data feed has indexed the demo data. And as a MarbleErpStock user with artifact authorization on, each finds
// the records of the user's organization and shared ones (_NA_), not another organization's (SET-UI-015). Run: ./moq test mr-marble --spec LookupDocumentType
const webroot = "component://webroot/screen/webroot.xml"
const STOCK = "SPEC_LDT_STOCK"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const exists = (entity, fields) => sys(() => !!ec.entity.find(entity).condition(fields).useCache(false).one())
// the lookup's JSON answer: [{value, label}]
function lookup(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "get")
    ec.message.clearErrors()
    const text = String(out.output || "").trim()
    try {
        const json = JSON.parse(text)
        return Array.isArray(json) ? json : json.options || []
    } catch (error) {
        return [{value: "unparsed", label: text.substring(0, 200)}]
    }
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        // a stock user of one organization, and a party and a product of it, of another and shared
        for (const partyId of ["SPEC_LDT_ORG", "SPEC_LDT_OTHER"]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId, organizationName: partyId})
            make("mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
        }
        make("mantle.party.Party", {partyId: STOCK, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: STOCK, firstName: "Spec", lastName: "Stock"})
        make("moqui.security.UserAccount", {
            userId: STOCK,
            username: STOCK.toLowerCase(),
            partyId: STOCK,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpStock", userId: STOCK, fromDate: 0})
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: STOCK,
            toPartyId: "SPEC_LDT_ORG",
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        for (const [key, ownerPartyId] of [
            ["OWN", "SPEC_LDT_ORG"],
            ["SHARED", "_NA_"],
            ["FOREIGN", "SPEC_LDT_OTHER"]
        ]) {
            make("mantle.party.Party", {partyId: "SPEC_LDT_PTY_" + key, partyTypeEnumId: "PtyOrganization", ownerPartyId})
            make("mantle.party.Organization", {partyId: "SPEC_LDT_PTY_" + key, organizationName: "Zlookscope " + key})
            make("mantle.product.Product", {
                productId: "SPEC_LDT_PRD_" + key,
                productName: "Zlookscope " + key,
                productTypeEnumId: "PtAsset",
                ownerPartyId
            })
        }
        make("mantle.product.Product", {
            productId: "SPEC_LDT_PRD_NONE",
            productName: "Zlookscope NONE",
            productTypeEnumId: "PtAsset"
        })
        // a task and a request, for their lookups
        make("mantle.work.effort.WorkEffort", {
            workEffortId: "SPEC_LDT_TASK",
            workEffortTypeEnumId: "WetTask",
            statusId: "WeInProgress",
            workEffortName: "Zlooktask"
        })
        make("mantle.request.Request", {
            requestId: "SPEC_LDT_REQ",
            requestTypeEnumId: "RqtSupport",
            statusId: "ReqSubmitted",
            organizationPartyId: "ORG_ZIZI_SERVICES",
            requestName: "Zlookrequest"
        })
        sys(() => ec.service.sync().name("org.moqui.EntityServices.process#DataFeedPending").call())
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("a party lookup answers parties and a product lookup products, whatever documentType the request names", {
    when() {
        signIn("john.doe")
        const products = lookup("apps/marble/Asset/Asset/FindSummary/getProductList", {term: "Demo"})
        const parties = lookup("apps/marble/Asset/Asset/FindSummary/searchPartyList", {term: "Biziwork"})
        const partiesAsProducts = lookup("apps/marble/Asset/Asset/FindSummary/searchPartyList", {term: "Demo", documentType: "MantleProduct"})
        const productsAsParties = lookup("apps/marble/Asset/Asset/FindSummary/getProductList", {term: "Biziwork", documentType: "MantleParty"})
        return {products, parties, partiesAsProducts, productsAsParties}
    },
    then({products, parties, partiesAsProducts, productsAsParties}) {
        // what each lookup finds when asked plainly
        products.some(option => exists("mantle.product.Product", {productId: option.value}))
        parties.some(option => exists("mantle.party.Party", {partyId: option.value}))
        // and asked for another type, still only its own
        partiesAsProducts.every(option => exists("mantle.party.Party", {partyId: option.value}))
        productsAsParties.every(option => exists("mantle.product.Product", {productId: option.value}))
    }
})

// the searches' organization filter is what the user's organization filters read, not a filter set's id (SearchScope.js
// findOrganizations): Marble's own set went unseen, and its members' lookups found every organization's records
feature("a Marble user's lookups find their organization's and shared records, not another's; an id match is listed once", {
    when() {
        signIn(STOCK.toLowerCase())
        const wasDisabled = ec.artifactExecution.authzDisabled()
        ec.artifactExecution.enableAuthz()
        try {
            const found = (transition, term) =>
                lookup("apps/marble/Asset/Asset/FindSummary/" + transition, {term})
                    .map(option => option.value)
                    .sort()
                    .join()
            return {
                products: found("getProductList", "Zlookscope"),
                parties: found("searchPartyList", "Zlookscope"),
                exact: found("getProductList", "SPEC_LDT_PRD_OWN"),
                foreign: found("getProductList", "SPEC_LDT_PRD_FOREIGN")
            }
        } finally {
            if (wasDisabled) ec.artifactExecution.disableAuthz()
        }
    },
    then({products, parties, exact, foreign}) {
        products == "SPEC_LDT_PRD_NONE,SPEC_LDT_PRD_OWN,SPEC_LDT_PRD_SHARED"
        parties == "SPEC_LDT_PTY_OWN,SPEC_LDT_PTY_SHARED"
        exact.split(",").filter(productId => productId == "SPEC_LDT_PRD_OWN").length == 1
        !foreign.includes("SPEC_LDT_PRD_FOREIGN")
    }
})

feature("a task lookup answers tasks and a request lookup requests, by name and by id", {
    when() {
        signIn("john.doe")
        const values = (path, term) => lookup("apps/marble/Task/" + path, {term}).map(option => option.value)
        return {
            tasks: values("EditTask/getTaskList", "Zlooktask"),
            task: values("EditTask/getTaskList", "SPEC_LDT_TASK"),
            requests: values("EditRequests/getRequestList", "Zlookrequest"),
            request: values("EditRequests/getRequestList", "SPEC_LDT_REQ")
        }
    },
    then({tasks, task, requests, request}) {
        tasks.join() == "SPEC_LDT_TASK"
        task.join() == "SPEC_LDT_TASK"
        requests.join() == "SPEC_LDT_REQ"
        request.includes("SPEC_LDT_REQ")
    }
})

// Quick Search's type choice is the types the general search takes (SEC-DAT-81): no messages or wiki pages. Its one
// render in the regression suite, html.
feature("Quick Search offers the general search's types, not messages or wiki pages", {
    when() {
        signIn("john.doe")
        const out = ec.screen.makeTest().rootScreen(webroot).renderMode("html").render("apps/marble/QuickSearch", {}, "get")
        ec.message.clearErrors()
        return {status: out.status, output: String(out.output || "")}
    },
    then({output}) {
        !output.includes("Error rendering") && !output.includes("Exception in render")
        output.includes('value="MantleParty"')
        !output.includes('value="MantleCommunicationEvent"')
        !output.includes('value="MantleWikiPage"')
    }
})
