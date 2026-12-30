// The queues and selected-row actions of Marble's find screens other than Find Order (MR-Upgrade §5.3, plan/impl-lists-a.md;
// FindOrderQueues has Find Order's): every preset of data/ZmeMarbleListPresetsData.xml names a list of its screen and only
// that list's fields, and is listed for ADMIN and the full group; an action on the selected returns and on the selected
// requests reports each one's result, refusing one whose status the action does not start from. No render.
// Run: ./moq test mr-marble --spec ListPresets
const webroot = "component://webroot/screen/webroot.xml"
const SELLER = "ORG_ZIZI_RETAIL"
const CUSTOMER = "SPEC_LP_CUST"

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
const statusOf = (entity, field, id) => sys(() => ec.entity.find(entity).condition(field, id).one().statusId)
// a selected-row action of a find screen, and the messages it gave
function act(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    const messages = Array.from(ec.message.messages || [])
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearAll()
    return {errors, messages}
}

spec({
    setupSpec() {
        login("john.doe")
        make("mantle.party.Party", {partyId: CUSTOMER, pseudoId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "List Presets Spec Buyer"})
        for (const [returnId, statusId] of [
            ["SPEC_LP_RTN_NEW", "ReturnCreated"],
            ["SPEC_LP_RTN_DONE", "ReturnCompleted"]
        ]) {
            make("mantle.order.return.ReturnHeader", {
                returnId,
                statusId,
                vendorPartyId: SELLER,
                customerPartyId: CUSTOMER,
                entryDate: ec.user.nowTimestamp,
                currencyUomId: "USD"
            })
        }
        for (const [requestId, statusId] of [
            ["SPEC_LP_REQ_SUB", "ReqSubmitted"],
            ["SPEC_LP_REQ_DONE", "ReqCompleted"]
        ]) {
            make("mantle.request.Request", {
                requestId,
                statusId,
                requestName: "List presets spec " + requestId,
                requestTypeEnumId: "RqtSupport",
                requestDate: ec.user.nowTimestamp
            })
        }
    }
})

feature("each preset names a list of its screen, only that list's fields, and is listed for ADMIN and the full group", {
    when() {
        const finds = sys(() =>
            ec.entity.find("moqui.screen.form.FormListFind").condition("formListFindId", "like", "MARBLE\\_%").list()
        )
        const problems = []
        for (const find of finds) {
            const [screen, form] = String(find.formLocation).split(".form_list$")
            const text = String(ec.resource.getLocationText(screen) || "")
            // a list that extends another (Find Customer's) has its parent's fields too
            const parent = (text.match(new RegExp(`<form-list name="${form}"[^>]*extends="([^"#]+)#`)) || [])[1]
            const fields = text + (parent ? String(ec.resource.getLocationText(parent) || "") : "")
            if (!text.includes(`<form-list name="${form}"`)) problems.push(`${find.formListFindId}: no list ${form}`)
            for (const field of sys(() =>
                ec.entity.find("moqui.screen.form.FormListFindField").condition("formListFindId", find.formListFindId).list()
            )) {
                if (!new RegExp(`<field name="${field.fieldName}"`).test(fields))
                    problems.push(`${find.formListFindId}: no field ${field.fieldName}`)
            }
            const groups = sys(() =>
                ec.entity
                    .find("moqui.screen.form.FormListFindUserGroup")
                    .condition("formListFindId", find.formListFindId)
                    .list()
                    .map(row => row.userGroupId)
            )
            if (!["ADMIN", "MarbleErpFull", "MarbleErpAdmin"].every(group => groups.includes(group)))
                problems.push(`${find.formListFindId}: groups ${groups}`)
        }
        return {count: finds.length, problems}
    },
    then({count, problems}) {
        count >= 27
        problems == []
    }
})

// a customer return is authorized through Mantle's authorize#Return (Edit Return's), which refuses one with no lines
feature("an action on the selected returns reports each one's result, a customer return's through Mantle's authorize#Return", {
    when() {
        const out = act("apps/marble/Return/FindReturn/actOnSelected", {
            selectedReturnIds: "SPEC_LP_RTN_NEW,SPEC_LP_RTN_DONE",
            selectedAction: "approve",
            keep: "{}"
        })
        return Object.assign(out, {
            approved: statusOf("mantle.order.return.ReturnHeader", "returnId", "SPEC_LP_RTN_NEW"),
            done: statusOf("mantle.order.return.ReturnHeader", "returnId", "SPEC_LP_RTN_DONE")
        })
    },
    then({errors, messages, approved, done}) {
        errors == ""
        messages.some(
            message =>
                String(message).startsWith("Return SPEC_LP_RTN_NEW not approved") && String(message).includes("RETURN_EMPTY")
        )
        messages.includes("Return SPEC_LP_RTN_DONE not approved: it is Completed")
        approved == "ReturnCreated"
        done == "ReturnCompleted"
    }
})

feature("an action on the selected requests reports each one's result", {
    when() {
        const out = act("apps/marble/Request/FindRequest/actOnSelected", {
            selectedRequestIds: "SPEC_LP_REQ_SUB,SPEC_LP_REQ_DONE",
            selectedAction: "start",
            keep: "{}"
        })
        return Object.assign(out, {
            started: statusOf("mantle.request.Request", "requestId", "SPEC_LP_REQ_SUB"),
            done: statusOf("mantle.request.Request", "requestId", "SPEC_LP_REQ_DONE")
        })
    },
    then({errors, messages, started, done}) {
        errors == ""
        messages.includes("Request SPEC_LP_REQ_SUB started")
        messages.includes("Request SPEC_LP_REQ_DONE not started: it is Completed")
        started == "ReqInProgress"
        done == "ReqCompleted"
    }
})
