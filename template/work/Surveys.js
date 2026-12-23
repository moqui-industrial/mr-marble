// The surveys Marble's Survey screens work on: database forms (moqui.screen.form.DbForm) of the purpose DbfpSurvey. A form of
// another purpose (a case template, a tax form, a change to a screen's form) is made and changed in its own app, so every
// Survey screen asks refusal() of the form it names before it reads or writes anything. CC0 plus patent grant.
// hemp: mr-marble:outline/Surveys
const PURPOSE = "DbfpSurvey"
const OPTION_FIELDS = ["formId", "fieldName", "sequenceNum", "keyValue", "text"]
const one = (entity, field, id) => ec.entity.find("moqui.screen.form." + entity).condition(field, id).disableAuthz().one()
// The rows the Fields screen's multi form posts (formId_0, fieldName_0, ...): what each answer to choose from is and is called,
// nothing else of its record.
function optionRows(p) {
    const out = {}
    for (let i = 0; OPTION_FIELDS.some(name => p[name + "_" + i] != null); i++)
        for (const name of OPTION_FIELDS) if (p[name + "_" + i] != null) out[name + "_" + i] = p[name + "_" + i]
    return out
}
// Why the screen does not open or change what the request names, or null: the form (formId, or a row's) is not a survey, or the
// response (formResponseId) is not one to that survey.
function refusal(p) {
    const rowFormIds = Object.entries(optionRows(p)).filter(([name]) => name.startsWith("formId_")).map(([, formId]) => formId)
    for (const formId of new Set([p.formId, ...rowFormIds].filter(Boolean).map(String)))
        if (one("DbForm", "formId", formId)?.purposeEnumId !== PURPOSE) return "RECORD_UNAVAILABLE: Survey " + formId + " is not available"
    if (p.formResponseId && one("FormResponse", "formResponseId", p.formResponseId)?.formId !== p.formId)
        return "RECORD_UNAVAILABLE: Survey response " + p.formResponseId + " is not available"
    return null
}
;({refusal, optionRows})
