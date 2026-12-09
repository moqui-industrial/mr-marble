// The selected rows of a find list (form-list row-selection with list-mode, MR-Upgrade §5.3 "Selection and bulk actions"):
// each row is acted on by itself, in a transaction of its own, so one refusal does not stop or undo the others, and each
// row's result is a message: success for a row done, warning with the reason for a row refused. The find the user was on
// is kept: its parameters go with the action's form as JSON (keepJson) and come back as the response's parameters (kept).
// CC0 plus patent grant.

// The request parameters that are not the find's own
const NOT_FIND = ["moquiSessionToken", "moquiFormName", "lastStandalone", "renderMode", "_isMulti", "pageIndex", "peekId", "keep"]

// The ids of a list-mode selection: a comma list (or a list), each once, in the order given
function keys(selected) {
    const list = Array.isArray(selected) ? selected : String(selected ?? "").split(",")
    const out = []
    for (const one of list) {
        const key = String(one ?? "").trim()
        if (key && !out.includes(key)) out.push(key)
    }
    return out
}

// The find's parameters as JSON, for a hidden field of each action's form
function keepJson(parameters) {
    const out = {}
    const given = parameters || ec.web?.requestParameters || {}
    for (const name of Object.keys(given)) {
        const value = given[name]
        if (NOT_FIND.includes(name) || name.endsWith("_isMulti") || value == null || value === "") continue
        out[name] = Array.isArray(value) ? value.join(",") : String(value)
    }
    return JSON.stringify(out)
}

// The find's parameters back from keepJson, for the action's response
function kept(keep) {
    try {
        const out = JSON.parse(keep || "{}")
        return out && typeof out === "object" && !Array.isArray(out) ? out : {}
    } catch (err) {
        return {}
    }
}

// Runs each item ({label, service, parameters}, or {label, refused} for a row the screen refuses itself) and reports it.
// An item's check(results), when given, names a refusal the service answered without an error (an order held for credit
// rather than approved).
// verb is the past participle ("approved"). Returns {done, refused, results: [{label, ok, message}]}.
function run(items, verb) {
    const results = []
    for (const item of items) {
        let refusal = item.refused || null
        if (!refusal) {
            ec.message.pushErrors()
            try {
                const out = ec.service.sync().name(item.service).parameters(item.parameters).requireNewTransaction(true).call()
                if (ec.message.hasError()) refusal = ec.message.errors.join(" ")
                else if (item.check) refusal = item.check(out || {}) || null
            } catch (err) {
                refusal = String(err?.message ?? err)
            } finally {
                ec.message.clearErrors()
                ec.message.popErrors()
            }
        }
        results.push({label: item.label, ok: !refusal, message: refusal || ""})
        if (refusal) ec.message.addMessage(`${item.label} not ${verb}: ${refusal}`, "warning")
        else ec.message.addMessage(`${item.label} ${verb}`, "success")
    }
    const done = results.filter(result => result.ok).length
    if (!items.length) ec.message.addMessage("Nothing selected", "warning")
    return {done, refused: results.length - done, results}
}

;({keys, keepJson, kept, run})
