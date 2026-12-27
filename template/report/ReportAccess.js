// Who may see a report's rows on Marble's report screens (SimpleReport ViewReport's ViewReportSection, QuickViewReport's
// list): a data document a group of the user reads (DataDocumentUserGroup), never a business dataset's document unless the
// user may use Tools by their own grant (Big-Reviews1 D-1). Those screens list the document's view without the dataset's
// organization scope and row filter; the report engine reads such a document only through its dataset, admitted and
// filtered, and Tools' DocumentExport.json refuses it as here. Any other document lists the rows the user's own find reads
// (their entity filters, on each entity in it), none when it lists records no filter keeps to their organizations. The Report
// Builder (FindReport, EditReport and its FieldList) lists and opens a document's definition by the same two rules, without the
// last one, so that who made such a report can still correct it.

// The user may use Tools (its root or its Export screen) by their own grant: an administrator, who reads any document.
// hemp: mr-marble:outline/DashboardsAndCustomReports
function toolsUser() {
    return ["component://tools/screen/Tools.xml", "component://tools/screen/Tools/Data/Export.xml"].some(location =>
        ec.artifactExecution.isPermittedOwn(location, "AT_XML_SCREEN", "view")
    )
}
// Whether a business dataset reads the document; when the check fails or answers nothing, it is taken to be one (fail
// closed), with the failure logged.
function governed(dataDocumentId) {
    ec.message.pushErrors()
    try {
        const out = ec.service
            .sync()
            .name("org.moqui.report.ReportServices.check#DocumentGoverned")
            .parameters({dataDocumentId: String(dataDocumentId)})
            .disableAuthz()
            .call()
        if (ec.message.hasError() || out?.governed == null) {
            ec.logger.error("Report " + dataDocumentId + ": check#DocumentGoverned gave no answer, taken as governed")
            return true
        }
        return out.governed !== false
    } catch (error) {
        ec.logger.error("Report " + dataDocumentId + ": check#DocumentGoverned failed, taken as governed: " + error.message)
        return true
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
// The documents a group of the user reads, by name, one row each.
function grouped() {
    const groupIds = Array.from(ec.user.getUserGroupIdSet() || [])
    if (!groupIds.length) return []
    const rows = Array.from(
        ec.entity
            .find("moqui.entity.document.DataDocumentAndUserGroup")
            .condition("userGroupId", "in", groupIds)
            .selectFields(["dataDocumentId", "documentName"])
            .orderBy("documentName")
            .disableAuthz()
            .list()
    )
    const seen = new Set()
    return rows.filter(row => !seen.has(row.dataDocumentId) && seen.add(row.dataDocumentId))
}
// The documents the user may view: theirs, less the business datasets' for a user without Tools.
function viewable() {
    const tools = toolsUser()
    return grouped()
        .filter(row => tools || !governed(row.dataDocumentId))
        .map(row => ({dataDocumentId: row.dataDocumentId, documentName: row.documentName}))
}
// Of the user's documents those only a user of Tools opens here, for a list to leave out.
function withheld() {
    if (toolsUser()) return []
    return grouped().map(row => row.dataDocumentId).filter(governed)
}
// Whether the user may open one document's definition here: a group of theirs reads it, and it is no business dataset's or
// they may use Tools.
function mayOpen(dataDocumentId) {
    const groupIds = Array.from(ec.user.getUserGroupIdSet() || [])
    const inGroup =
        groupIds.length > 0 &&
        ec.entity
            .find("moqui.entity.document.DataDocumentUserGroup")
            .condition("dataDocumentId", String(dataDocumentId))
            .condition("userGroupId", "in", groupIds)
            .useCache(false)
            .disableAuthz()
            .count() > 0
    return inGroup && (toolsUser() || !governed(dataDocumentId))
}
// Whether the user may view one document's rows here, with the reason (message) when there is more to say than that.
function viewOf(dataDocumentId) {
    if (!mayOpen(dataDocumentId)) return {allowed: false}
    if (toolsUser()) return {allowed: true}
    const message = ec.resource
        .script("component://framework/service/org/moqui/impl/DataDocumentChange.js")
        .readProblem(String(dataDocumentId))
    return {allowed: !message, message}
}
;({toolsUser, governed, viewable, withheld, mayOpen, viewOf})
