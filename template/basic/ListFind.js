// The parts of a find screen shared by Marble's lists (MR-Upgrade §5.3, plan/impl-lists-a.md): the queues, which are saved
// finds (FormListFind, data/ZmeMarbleListPresetsData.xml) shown as links above the list with their counts, and the quick
// filter, one text over a list's id fields and its parties' names. A list's own module (template/order/OrderQueues.js)
// adds what its find fields cannot say. Marble's own entity finds, no service. CC0 plus patent grant.

const cf = ec.entity.conditionFactory

const words = text =>
    String(text ?? "")
        .trim()
        .split(/\s+/)
        .filter(word => word)

// The parameters of a saved find, as the find dialog would give them
function findParameters(formListFindId) {
    const out = {}
    for (const field of ec.entity
        .find("moqui.screen.form.FormListFindField")
        .condition("formListFindId", formListFindId)
        .useCache(true)
        .list()) {
        if (field.fieldValue == null || field.fieldValue === "") continue
        out[field.fieldName] = field.fieldValue
        if (field.fieldOperator && field.fieldOperator !== "equals") out[field.fieldName + "_op"] = field.fieldOperator
        if (field.fieldNot === "Y") out[field.fieldName + "_not"] = "Y"
    }
    return out
}

// The parties whose name or id has every word of the text, at most 200
function partyIdsMatching(text) {
    const parts = words(text).map(word => {
        const like = "%" + word + "%"
        return cf.makeCondition(
            ["organizationName", "firstName", "lastName", "pseudoId"].map(field =>
                cf.makeCondition(field, "like", like, false, true)
            ),
            "or"
        )
    })
    if (!parts.length) return []
    return ec.entity
        .find("mantle.party.PartyDetail")
        .condition(cf.makeCondition(parts, "and"))
        .selectField("partyId")
        .limit(200)
        .list()
        .map(row => row.partyId)
}

// The quick filter's condition, null with no text: the text anywhere in one of idFields (ignoring case), or one of
// partyFields a party whose name or id has every word of it
function quickCondition(text, idFields, partyFields) {
    const given = String(text ?? "").trim()
    if (!given) return null
    const like = "%" + given + "%"
    const any = (idFields || []).map(field => cf.makeCondition(field, "like", like, false, true))
    const partyIds = partyFields?.length ? partyIdsMatching(given) : []
    if (partyIds.length) for (const field of partyFields) any.push(cf.makeCondition(field, "in", partyIds))
    return cf.makeCondition(any, "or")
}

// The rows a saved find gives on entityName: its find fields (skipFields left to the caller) and the caller's conditions
// for its parameters (more(parameters, find) returns the find), keyFields distinct
function queueFind(entityName, formListFindId, {skipFields = "", keyFields, more} = {}) {
    const p = findParameters(formListFindId)
    let find = ec.entity.find(entityName).searchFormMap(p, null, skipFields, "", false)
    if (more) find = more(p, find)
    return keyFields ? find.selectField(keyFields).distinct(true) : find
}

// The queues as links, {id, label, count (null when not counted), active}; queues are {id, label, count: false to not
// count}, countOf(id) the count of one
function queueLinks(queues, activeFindId, countOf) {
    return queues.map(queue => ({
        id: queue.id,
        label: queue.label,
        count: queue.count === false ? null : countOf(queue.id),
        active: queue.id === activeFindId
    }))
}

;({words, findParameters, partyIdsMatching, quickCondition, queueFind, queueLinks})
