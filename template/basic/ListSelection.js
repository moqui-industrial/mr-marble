// The selected rows of a find list (form-list row-selection with list-mode, MR-Upgrade §5.3 "Selection and bulk actions"):
// each row is acted on by itself, in a transaction of its own, so one refusal does not stop or undo the others, and each
// row's result is a message: success for a row done, warning with the reason for a row refused. The find the user was on
// is kept: its parameters go with the action's form as JSON (keepJson) and come back as the response's parameters (kept).
// CC0 plus patent grant.

// The request parameters that are not the find's own
// hemp: mr-marble:outline/FindInvoices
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

// Reports the results of a batch service that acted on each selected row itself (each {label, ok, message}), as run()
// reports its items: a success message for a row done, a warning with the reason for one refused.
// Returns {done, refused, results}.
function report(rows, verb) {
    const results = Array.from(rows || []).map(row => ({
        label: row.label,
        ok: !!row.ok,
        message: row.ok ? "" : row.message || "",
        note: row.ok ? row.note || "" : ""
    }))
    for (const result of results) {
        if (result.ok) ec.message.addMessage(`${result.label} ${verb}${result.note ? " " + result.note : ""}`, "success")
        else ec.message.addMessage(`${result.label} not ${verb}: ${result.message}`, "warning")
    }
    if (!results.length) ec.message.addMessage("Nothing selected", "warning")
    const done = results.filter(result => result.ok).length
    return {done, refused: results.length - done, results}
}

// A status's description, for a refusal
function statusText(statusId) {
    return ec.entity.find("moqui.basic.StatusItem").condition("statusId", statusId).useCache(true).one()?.description || statusId
}

// The items of run() for the selected records of one entity, one a key: refused when the record is not found (or is
// hidden from the user, hidden(key)) or is in a status the action does not start from (from), else a call of service
// with parameters(record). The record is found as the user (the screen's authorization and filters apply).
function byStatus(selected, {entityName, idField, statusField = "statusId", label, from, service, parameters, hidden}) {
    const items = []
    for (const key of keys(selected)) {
        const name = label(key)
        const record = hidden && hidden(key) ? null : ec.entity.find(entityName).condition(idField, key).one()
        if (record == null) items.push({label: name, refused: "not found"})
        else if (!from.includes(record[statusField]))
            items.push({label: name, refused: `it is ${statusText(record[statusField])}`})
        else items.push({label: name, service, parameters: parameters(record)})
    }
    return items
}

;({keys, keepJson, kept, run, report, statusText, byStatus})
