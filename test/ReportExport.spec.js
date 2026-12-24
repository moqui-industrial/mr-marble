// Marble's report screens (QuickViewReport, ViewReport) include Tools' DocumentExport.json, whose JSON download of a data
// document's records asks no group, and the document query reads with authorization off: every Marble group holds
// QuickViewReport with update, so any member downloaded any document. The transition now refuses a document no group of the
// user reads (DataDocumentUserGroup, as the screens show the list), unless the user may use Tools' own Export screen (an
// administrator) (Big-Reviews1 NEW-5); and a business dataset's document (each of Marble's report documents is one) even to a
// group that reads it, since the download is the whole document, unfiltered by the dataset's organization scope (Big-Reviews1
// D-1, as the report engine refuses it). The report viewer refuses such a document's rows too, and leaves it out of its list
// (ViewReportSection and QuickViewReport, template/report/ReportAccess.js). Artifact authorization is on for the requests.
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
    signedInAgo()
}
// the download as the user, with artifact authorization on: its output and errors
function exportAs(username, dataDocumentId) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        const result = ec.screen.makeTest().rootScreen(root).render("QuickViewReport/DocumentExport.json", {dataDocumentId}, "post")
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

// Big-Reviews1 D-1: the report viewer shows a document's view whole, as the download does: QuickViewReport refuses the member
// their group's business dataset's document and lists none of them; an administrator's list has them
feature("the report viewer refuses a member a business dataset's document and leaves it out of the list; an administrator's list has it", {
    when() {
        signIn("spec_re_stock")
        const wasDisabled = ec.artifactExecution.authzDisabled()
        ec.artifactExecution.enableAuthz()
        let viewer
        try {
            const result = ec.screen.makeTest().rootScreen(root).render("QuickViewReport", {dataDocumentId: READ}, null)
            viewer = {
                output: String(result.output || ""),
                errors: Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
            }
        } finally {
            ec.message.clearErrors()
            if (wasDisabled) ec.artifactExecution.disableAuthz()
            signIn("john.doe")
        }
        const adminList = Array.from(ec.resource.script("component://mr-marble/template/report/ReportAccess.js").viewable()).map(
            row => row.dataDocumentId
        )
        return {viewer, adminList}
    },
    then({viewer, adminList}) {
        viewer.errors.includes("not available") || viewer.output.includes("not available")
        // no link of the document in the list (its id is in the refusal's text)
        !/>\s*InventoryAsset\s*</.test(viewer.output)
        !viewer.output.includes("DataViewList")
        adminList.includes(READ) && adminList.includes(OTHER)
    }
})
