// The parts of a find screen shared by Marble's lists (MR-Upgrade §5.3, plan/impl-lists-a.md): the queues, which are saved
// finds (FormListFind, data/ZmeMarbleListPresetsData.xml) shown as links above the list with their counts, and the quick
// filter, one text over a list's id fields and its parties' names. A list's own module (template/order/OrderQueues.js)
// adds what its find fields cannot say. Marble's own entity finds, no service. CC0 plus patent grant.

// hemp: mr-marble:outline/FindInvoices
const cf = ec.entity.conditionFactory
// how long a user's queue counts are kept (cacheName of queueLinks), and the cache they are kept in
const COUNT_SECONDS = 60
const COUNT_CACHE = "marble.list.queue.counts"
// the most parties the quick filter's name match takes
const PARTY_CAP = 200

const words = text =>
    String(text ?? "")
        .trim()
        .split(/\s+/)
        .filter(word => word)

// The text for a LIKE that finds it anywhere, its % and _ matching themselves (a backslash escapes them, LIKE's default)
const likeAnywhere = text => "%" + String(text).replace(/[\\%_]/g, char => "\\" + char) + "%"

// The saved find of the id, or null. A saved find is configuration, read without the user's authorization, as the
// framework reads it to apply one.
function savedFind(formListFindId) {
    return ec.entity
        .find("moqui.screen.form.FormListFind")
        .condition("formListFindId", formListFindId)
        .useCache(true)
        .disableAuthz()
        .one()
}

// The parameters of a saved find, as the find dialog would give them
function findParameters(formListFindId) {
    const out = {}
    for (const field of ec.entity
        .find("moqui.screen.form.FormListFindField")
        .condition("formListFindId", formListFindId)
        .useCache(true)
        .disableAuthz()
        .list()) {
        if (field.fieldValue == null || field.fieldValue === "") {
            // a period or a range, as the framework applies a saved find's (saved_finds.rs)
            const suffixes = field.fieldPeriod
                ? {_period: field.fieldPeriod, _poffset: field.fieldPerOffset}
                : {_from: field.fieldFrom, _thru: field.fieldThru}
            for (const [suffix, value] of Object.entries(suffixes)) if (value) out[field.fieldName + suffix] = String(value)
            continue
        }
        out[field.fieldName] = field.fieldValue
        if (field.fieldOperator && field.fieldOperator !== "equals") out[field.fieldName + "_op"] = field.fieldOperator
        if (field.fieldNot === "Y") out[field.fieldName + "_not"] = "Y"
    }
    return out
}

// The parties whose name or id has every word of the text, at most PARTY_CAP (200), found as the user
function partyIdsMatching(text) {
    const parts = words(text).map(word =>
        cf.makeCondition(
            ["organizationName", "firstName", "lastName", "pseudoId"].map(field =>
                cf.makeCondition(field, "like", likeAnywhere(word), false, true)
            ),
            "or"
        )
    )
    if (!parts.length) return []
    return ec.entity
        .find("mantle.party.PartyDetail")
        .condition(cf.makeCondition(parts, "and"))
        .selectField("partyId")
        .limit(PARTY_CAP)
        .list()
        .map(row => row.partyId)
}

// A code given as it is shown, with separators (110-000-000), without them (110000000); null when it has none or no digit
function plainCode(text) {
    const given = String(text ?? "").trim()
    return /[0-9]/.test(given) && /[^0-9A-Za-z]/.test(given) ? given.replace(/[^0-9A-Za-z]/g, "") : null
}

// The quick filter's condition, null with no text: the text anywhere in one of idFields (ignoring case, its % and _ as
// themselves), or one of partyFields a party whose name or id has every word of it (the first 200 such parties), or, for a
// code given with separators, one of codeFields, stored without them, with the plain code anywhere in it
function quickCondition(text, idFields, partyFields, codeFields) {
    const given = String(text ?? "").trim()
    if (!given) return null
    const like = likeAnywhere(given)
    const any = (idFields || []).map(field => cf.makeCondition(field, "like", like, false, true))
    const code = codeFields?.length ? plainCode(given) : null
    if (code) for (const field of codeFields) any.push(cf.makeCondition(field, "like", likeAnywhere(code), false, true))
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

// The user's groups, read once a request (sharedWithUser), with the deprecated MarbleErpAdmin holding Full's grants
// (data/ZmeMarbleErpSetupGroupsData.xml), so Full's queues too
function userGroupIds() {
    const kept = ec.context.get("marbleUserGroupIds")
    if (kept && kept.userId === ec.user.userId) return kept.ids
    const ids = new Set(Array.from(ec.user.getUserGroupIdSet() || []).map(String))
    if (ids.has("MarbleErpAdmin")) ids.add("MarbleErpFull")
    ec.context.put("marbleUserGroupIds", {userId: ec.user.userId, ids})
    return ids
}
// Whether the saved find is the user's: shared with a group the user is in, or with the user; one shared with nobody is
// everyone's. A queue of another group's work (Buy's purchase order queues for Sell) is not shown.
function sharedWithUser(formListFindId) {
    const groups = ec.entity
        .find("moqui.screen.form.FormListFindUserGroup")
        .condition("formListFindId", formListFindId)
        .useCache(true)
        .disableAuthz()
        .list()
        .map(row => row.userGroupId)
    const users = ec.entity
        .find("moqui.screen.form.FormListFindUser")
        .condition("formListFindId", formListFindId)
        .useCache(true)
        .disableAuthz()
        .list()
        .map(row => row.userId)
    if (!groups.length && !users.length) return true
    const mine = userGroupIds()
    return users.includes(ec.user.userId) || groups.some(userGroupId => mine.has(userGroupId))
}

// The key of the user's counts of a list, in the active organization
// a user's kept counts are of a generation: any write of the user's starts a new one (forgetUserCounts), so a list counts
// again after an action on a record screen too (Order Detail's hold left Find Order's Held at 0, plan/ui-review-buy.md
// BUY-UI-003), not only after its own row actions
const generationKey = () => "generation|" + (ec.user.userId || "")
const countKey = cacheName =>
    [
        cacheName,
        ec.user.userId || "",
        ec.user.getPreference("ACTIVE_ORGANIZATION") || "",
        ec.cache.getCache(COUNT_CACHE).get(generationKey()) ?? ""
    ].join("|")

// The queues as links, {id, label, count (null when not counted), active, url}; queues are {id, label, count: false to not
// count, url: the transition of another screen's list the queue opens, "." when none}, countOf(id) the count of one. A queue whose saved find is not in the database (one made before its data was
// loaded), or not shared with the user (sharedWithUser), is left out, never counted as the whole list. With options.cacheName the user's counts are kept for 60 seconds
// (per user and active organization), so paging, sorting and filtering the list do not count again; the list's own
// actions forget them (forgetCounts).
function queueLinks(queues, activeFindId, countOf, options = {}) {
    const present = queues.filter(queue => savedFind(queue.id) != null && sharedWithUser(queue.id))
    let counts = null
    const cache = options.cacheName ? ec.cache.getCache(COUNT_CACHE) : null
    if (cache) {
        const kept = cache.get(countKey(options.cacheName))
        if (kept && Date.now() - kept.at < COUNT_SECONDS * 1000) counts = kept.counts
    }
    if (counts == null) {
        counts = {}
        for (const queue of present) if (queue.count !== false) counts[queue.id] = countOf(queue.id)
        if (cache) cache.put(countKey(options.cacheName), {at: Date.now(), counts})
    }
    return present.map(queue => ({
        id: queue.id,
        label: queue.label,
        count: queue.count === false ? null : (counts[queue.id] ?? null),
        active: queue.id === activeFindId,
        url: queue.url || "."
    }))
}

// Forgets the user's kept counts of every list: a write of the user's (Marble's root screen, on each POST)
function forgetUserCounts() {
    if (ec.user.userId) ec.cache.getCache(COUNT_CACHE).put(generationKey(), String(Date.now()) + "." + ec.user.randomString(4))
}

// Forgets the user's kept counts of the list (after an action on its rows)
function forgetCounts(cacheName) {
    ec.cache.getCache(COUNT_CACHE).remove(countKey(cacheName))
}

;({
    words,
    likeAnywhere,
    savedFind,
    sharedWithUser,
    findParameters,
    partyIdsMatching,
    plainCode,
    quickCondition,
    queueFind,
    queueLinks,
    forgetCounts,
    forgetUserCounts
})
