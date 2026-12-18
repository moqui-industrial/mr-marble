// Marble's report screens (QuickViewReport, ViewReport) include Tools' DocumentExport.json, whose JSON download of a data
// document's records asks no group, and the document query reads with authorization off: every Marble group holds
// QuickViewReport with update, so any member downloaded any document. The transition now refuses a document no group of the
// user reads (DataDocumentUserGroup, as the screens show the list), unless the user may use Tools' own Export screen (an
// administrator) (Big-Reviews1 NEW-5); and a business dataset's document (each of Marble's report documents is one) even to a
// group that reads it, since the download is the whole document, unfiltered by the dataset's organization scope (Big-Reviews1
// D-1, as the report engine refuses it). Artifact authorization is on for the requests.
// Run: ./moq test mr-marble --spec ReportExport
const STOCK = "SPEC_RE_STOCK"
const root = "component://mr-marble/screen/marble.xml"
// a document the Stock group reads, and one only Sell and Full read (data/ZmeMarbleErpSetupReportsData.xml); both are business
// datasets' documents (mantle-inventory, mantle-sales-orders)
const READ = "MantleInventoryAsset"
const OTHER = "MantleSalesOrderPart"

function system(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) => system(() => ec.service.sync().name("create#" + entity).parameters(values).call())
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}
// the download as the user, with artifact authorization on: its output and errors
function exportAs(username, dataDocumentId) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        const result = ec.screen.makeTest().rootScreen(root).render("QuickViewReport/DocumentExport.json", {dataDocumentId}, null)
        const errors = Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        return {output: String(result.output || ""), errors}
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}

spec({
    setupSpec() {
        signIn("john.doe")
        make("mantle.party.Party", {partyId: STOCK, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: STOCK, firstName: "Spec", lastName: "Stock"})
        make("moqui.security.UserAccount", {userId: STOCK, username: "spec_re_stock", partyId: STOCK,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpStock", userId: STOCK, fromDate: ec.user.nowTimestamp})
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("a member is refused a business dataset's document, their group's too; an administrator downloads it (NEW-5, D-1)", {
    when() {
        return {read: exportAs("spec_re_stock", READ), other: exportAs("spec_re_stock", OTHER), admin: exportAs("john.doe", OTHER)}
    },
    then({read, other, admin}) {
        read.errors.includes("not available")
        !read.output.trim().startsWith("[")
        other.errors.includes("not available")
        !other.output.trim().startsWith("[")
        admin.errors == ""
        admin.output.trim().startsWith("[")
    }
})
