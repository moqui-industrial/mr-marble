// The operation key of a form that makes a record (the finds' New dialogs and the quick creates): the form's key
// (createFormKey, a hidden field, one for each render) with the values posted. The same form sent again, by a double click or a
// page sent anew, then answers the first record (Mantle's creates take an operationKey), while one changed after going Back
// makes another. Null with no form key (a script, an old page), which always makes one. A repeat leaves a message, since
// nothing is made where a New dialog stays open.
const keys = ec.resource.script("component://mr-marble/template/account/AccountQueues.js")
// posted with the form and no value of it
const NOT_VALUES = ["createFormKey", "moquiSessionToken"]

function key(kind, parameters = ec.web?.requestParameters) {
    const given = Object.assign({}, parameters)
    const formKey = String(given.createFormKey || "").trim()
    if (!formKey) return null
    const values = Object.keys(given)
        .filter(name => !NOT_VALUES.includes(name))
        .sort()
        .map(name => [name, String(given[name] ?? "")])
    const operationKey = keys.rowOperationKey("cr:", formKey, JSON.stringify(values), kind)
    const sent = ec.entity
        .find("mantle.ledger.transaction.PostingOperation")
        .condition({operationKey, userId: ec.user.userId})
        .disableAuthz()
        .count()
    if (sent) ec.message.addMessage(ec.l10n.localize("This form was already sent; nothing more was created"), "warning")
    return operationKey
}

;({key})
