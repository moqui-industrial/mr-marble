// Who may see a report's rows on Marble's report screens (SimpleReport ViewReport's ViewReportSection, QuickViewReport's
// list): a data document a group of the user reads (DataDocumentUserGroup), never a business dataset's document unless the
// user may use Tools by their own grant (Big-Reviews1 D-1). Those screens list the document's view without the dataset's
// organization scope and row filter; the report engine reads such a document only through its dataset, admitted and
// filtered, and Tools' DocumentExport.json refuses it as here. Any other document lists the rows the user's own find reads
// (their entity filters, on each entity in it), none when it lists records no filter keeps to their organizations.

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
// The documents the user may view: those a group of theirs reads, less the business datasets' for a user without Tools,
// by name, one row each.
function viewable() {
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
    const unique = rows.filter(row => !seen.has(row.dataDocumentId) && seen.add(row.dataDocumentId))
    const tools = toolsUser()
    return unique
        .filter(row => tools || !governed(row.dataDocumentId))
        .map(row => ({dataDocumentId: row.dataDocumentId, documentName: row.documentName}))
}
// Whether the user may view one document's rows here, with the reason (message) when there is more to say than that.
function viewOf(dataDocumentId) {
    const groupIds = Array.from(ec.user.getUserGroupIdSet() || [])
    const grouped =
        groupIds.length > 0 &&
        ec.entity
            .find("moqui.entity.document.DataDocumentUserGroup")
            .condition("dataDocumentId", String(dataDocumentId))
            .condition("userGroupId", "in", groupIds)
            .useCache(false)
            .disableAuthz()
            .count() > 0
    if (!grouped) return {allowed: false}
    if (toolsUser()) return {allowed: true}
    if (governed(dataDocumentId)) return {allowed: false}
    const message = ec.resource
        .script("component://framework/service/org/moqui/impl/DataDocumentChange.js")
        .readProblem(String(dataDocumentId))
    return {allowed: !message, message}
}
;({toolsUser, governed, viewable, viewOf})
