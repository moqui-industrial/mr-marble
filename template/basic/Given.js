// The parameters a form gave, for a Mantle store service that reads a field given empty as cleared and keeps one it is not
// given (CatalogRecordServices store#CatalogMaster, store#CatalogRow): each name with a value in the context (an empty text
// kept, a field the user cleared), the fixed values added; a name the form did not post is left out. names is a list or a
// comma-separated text. CC0 plus patent grant.
function given(context, names, fixed = {}) {
    const out = {}
    for (const name of Array.isArray(names) ? names : String(names).split(",")) {
        const value = context[name.trim()]
        if (value !== undefined && value !== null) out[name.trim()] = value
    }
    return Object.assign(out, fixed)
}
;({given})
