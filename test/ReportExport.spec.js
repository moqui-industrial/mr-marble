// Marble's report screens (QuickViewReport, ViewReport) include Tools' DocumentExport.json, whose JSON download of a data
// document's records asks no group, and the document query reads with authorization off: every Marble group holds
// QuickViewReport with update, so any member downloaded any document. The transition now refuses a document no group of the
// user reads (DataDocumentUserGroup, as the screens show the list), unless the user may use Tools' own Export screen (an
// administrator) (Big-Reviews1 NEW-5); and a business dataset's document (each of Marble's report documents is one) even to a
// group that reads it, since the download is the whole document, unfiltered by the dataset's organization scope (Big-Reviews1
// D-1, as the report engine refuses it). The report viewer refuses such a document's rows too, and leaves it out of its list
// (ViewReportSection and QuickViewReport, template/report/ReportAccess.js), and the Report Builder its definition. Artifact authorization is on for the requests.
// Run: ./moq test mr-marble --spec ReportExport
const STOCK = "SPEC_RE_STOCK"
const FULL = "SPEC_RE_FULL"
const root = "component://mr-marble/screen/marble.xml"
// a document the Stock group reads, and one only Sell and Full read (data/ZmeMarbleErpSetupReportsData.xml); both are business
// datasets' documents (mantle-inventory, mantle-sales-orders)
const READ = "MantleInventoryAsset"
const OTHER = "MantleSalesOrderPart"
// a report made for the Full group, no dataset's
const OWN = "SpecReOwnReport"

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
// a report screen as the user, with artifact authorization on: its output and errors
function pageAs(username, path, dataDocumentId) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        const result = ec.screen.makeTest().rootScreen(root).render(path, dataDocumentId ? {dataDocumentId} : {}, null)
        return {
            output: String(result.output || ""),
            errors: Array.from(result.errorMessages || []).join(" | ") + (ec.message.hasError() ? ec.message.getErrorsString() : "")
        }
    } finally {
        ec.message.clearErrors()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
    }
}
function makeMember(userId, username, userGroupId) {
    make("mantle.party.Party", {partyId: userId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId: userId, firstName: "Spec", lastName: "Member"})
    make("moqui.security.UserAccount", {userId, username, partyId: userId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394", passwordHashType: "SHA"})
    make("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: ec.user.nowTimestamp})
}

spec({
    setupSpec() {
        signIn("john.doe")
        makeMember(STOCK, "spec_re_stock", "MarbleErpStock")
        makeMember(FULL, "spec_re_full", "MarbleErpFull")
        make("moqui.entity.document.DataDocument", {dataDocumentId: OWN, documentName: "Spec Own Report",
            primaryEntityName: "mantle.product.Product"})
        make("moqui.entity.document.DataDocumentField", {dataDocumentId: OWN, fieldPath: "productName"})
        make("moqui.entity.document.DataDocumentUserGroup", {dataDocumentId: OWN, userGroupId: "MarbleErpFull"})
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
        const viewer = pageAs("spec_re_stock", "QuickViewReport", READ)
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

// the Report Builder opens and lists a definition as the viewer does its rows (Big-Reviews1 D-1)
feature("the Report Builder lists and opens a member's own report, and refuses a business dataset's document of their group", {
    when() {
        const member = (path, dataDocumentId) => pageAs("spec_re_full", "SimpleReport/" + path, dataDocumentId)
        return {
            list: member("FindReport"),
            own: member("EditReport", OWN),
            ownFields: member("EditReport/FieldList", OWN),
            governed: member("EditReport", READ),
            governedFields: member("EditReport/FieldList", READ),
            admin: pageAs("john.doe", "SimpleReport/EditReport", READ)
        }
    },
    then({list, own, ownFields, governed, governedFields, admin}) {
        list.errors == ""
        list.output.includes(OWN) && !list.output.includes(READ) && !list.output.includes(OTHER)
        own.errors == "" && own.output.includes("Spec Own Report")
        ownFields.errors == "" && ownFields.output.includes("productName")
        governed.output.includes("not available") && !governed.output.includes("EditDataDocument")
        governedFields.output.includes("not available") && !governedFields.output.includes("AddCondition")
        admin.errors == "" && admin.output.includes("EditDataDocument")
    }
})
