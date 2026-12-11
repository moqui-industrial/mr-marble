// Catalog and stores, tier C (plan/MR-Upgrade.md §6.6 C, §6.7 C, plan/impl-r3-catalog.md): a MarbleErpSetup user, not in
// ADMIN, sees the category tree (each place of a category, a category under two parents twice) and moves one place with
// the other kept, is refused a move that makes a cycle, ends an edge, and deletes an unused category from Edit Category
// while a used one is refused. The rules are Mantle's (mr-mantle test/product/CategoryTree); this checks the screens'
// wiring. Artifact authorization is on for the user's requests.
// Run: ./moq test mr-marble --spec CatalogTierC
const webroot = "component://webroot/screen/webroot.xml"
const ORG = "SPEC_CTC_ORG",
    SETUP = "SPEC_CTC_SETUP"
const since = "2000-01-01T00:00:00Z"
const state = {}

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    system(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const rows = (entity, conditions) => system(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const one = (entity, conditions) => rows(entity, conditions)[0] || null
// as the setup user with artifact authorization on
function asSetup(run) {
    login(SETUP.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
    }
}
// a post to a transition under the app: its errors ("" when it succeeds)
function post(path, parameters) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .render("apps/marble/" + path, parameters, "post")
    const errors = Array.from(out.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
    ec.message.clearErrors()
    return errors
}
// one render in a mode: its output and errors
function render(path, parameters, mode) {
    const out = ec.screen
        .makeTest()
        .rootScreen(webroot)
        .renderMode(mode)
        .render("apps/marble/" + path, Object.assign({lastStandalone: "true"}, parameters), null)
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return {output: String(out.output || ""), errors}
}

spec({
    setupSpec() {
        login("john.doe")
        system(() => {
            make("mantle.party.Party", {partyId: ORG, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: ORG, organizationName: "Spec catalog C org"})
            make("mantle.party.PartyRole", {partyId: ORG, roleTypeId: "OrgInternal"})
            make("mantle.party.Party", {partyId: SETUP, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: SETUP, firstName: "Spec", lastName: "Setup"})
            make("moqui.security.UserAccount", {
                userId: SETUP,
                username: SETUP.toLowerCase(),
                partyId: SETUP,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
            make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpSetup", userId: SETUP, fromDate: since})
            make("mantle.party.PartyRelationship", {
                fromPartyId: SETUP,
                toPartyId: ORG,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: since
            })
            // a tree: TOP over A and B, the child under both; an unused category
            for (const id of ["TOP", "A", "B", "CHILD", "UNUSED"])
                make("mantle.product.category.ProductCategory", {
                    productCategoryId: "SPEC_CTC_" + id,
                    categoryName: "Spec CTC " + id,
                    productCategoryTypeEnumId: "PctCatalog",
                    ownerPartyId: ORG
                })
            for (const [child, parent] of [
                ["A", "TOP"],
                ["B", "TOP"],
                ["CHILD", "A"],
                ["CHILD", "B"]
            ])
                make("mantle.product.category.ProductCategoryRollup", {
                    productCategoryId: "SPEC_CTC_" + child,
                    parentProductCategoryId: "SPEC_CTC_" + parent,
                    fromDate: since
                })
        })
    }
})

feature("the category tree shows each place, a place moves with the other kept, a cycle and a used delete are refused", {
    when() {
        return asSetup(() => {
            const tree = render("Catalog/Category/CategoryTree", {}, "qvt")
            const places = ec.resource
                .script("component://mr-marble/template/product/CategoryTree.js")
                .rows({})
                .filter(row => row.productCategoryId.startsWith("SPEC_CTC_"))
            const underA = places.find(
                row => row.productCategoryId === "SPEC_CTC_CHILD" && row.originalParentProductCategoryId === "SPEC_CTC_A"
            )
            // the child's place under A moves to the top category; its place under B stays
            const moved = post("Catalog/Category/CategoryTree/moveToParent", {
                productCategoryId: underA.productCategoryId,
                occurrenceId: underA.occurrenceId,
                originalParentProductCategoryId: underA.originalParentProductCategoryId,
                fromDate: String(Number(underA.fromDate)),
                newParentProductCategoryId: "SPEC_CTC_TOP"
            })
            // TOP under its own descendant: refused
            const cycle = post("Catalog/Category/EditCategory/addParent", {
                productCategoryId: "SPEC_CTC_TOP",
                newParentProductCategoryId: "SPEC_CTC_CHILD"
            })
            const usedDelete = post("Catalog/Category/EditCategory/deleteCategory", {productCategoryId: "SPEC_CTC_B"})
            const unusedDelete = post("Catalog/Category/EditCategory/deleteCategory", {productCategoryId: "SPEC_CTC_UNUSED"})
            return {
                tree,
                places,
                moved,
                cycle,
                usedDelete,
                unusedDelete,
                edges: rows("mantle.product.category.ProductCategoryRollup", {productCategoryId: "SPEC_CTC_CHILD"}),
                unused: one("mantle.product.category.ProductCategory", {productCategoryId: "SPEC_CTC_UNUSED"})
            }
        })
    },
    then({tree, places, moved, cycle, usedDelete, unusedDelete, edges, unused}) {
        tree.errors == ""
        !tree.output.includes("Error rendering")
        tree.output.includes("Spec CTC CHILD")
        tree.output.includes("MoveCategoryDialog")
        places.filter(row => row.productCategoryId === "SPEC_CTC_CHILD").length == 2
        places.find(row => row.productCategoryId === "SPEC_CTC_TOP").childCount == 2
        moved == ""
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_A" && row.thruDate != null)
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_B" && row.thruDate == null)
        edges.some(row => row.parentProductCategoryId === "SPEC_CTC_TOP" && row.thruDate == null)
        cycle.includes("CATEGORY_CYCLE")
        usedDelete.includes("CATEGORY_USED")
        unusedDelete == ""
        unused == null
    }
})
