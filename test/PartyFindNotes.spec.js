// Find Party, Find Customer and Find Supplier say when more contacts' staff notes matched the words than the search took in,
// as Commons Search does: search#Party returns noteMatchesTruncated when its note search (PartyNoteSearch.js) read more than
// its newest 500 notes (Big-Reviews1 small faults, 1). One html render of each screen, as john.doe, with 501 matching notes.
// Run: ./moq test mr-marble --spec PartyFindNotes
const webroot = "component://webroot/screen/webroot.xml"
const term = "Mbfindnotetrunc"

spec({
    setupSpec() {
        login("john.doe")
        const wasDisabled = ec.artifactExecution.disableAuthz()
        try {
            for (let i = 0; i <= 500; i++) {
                const id = "PFN_NOTE_" + i
                ec.entity
                    .makeValue("mantle.party.communication.CommunicationEvent")
                    .setAll({
                        communicationEventId: id,
                        isRecordNote: "Y",
                        audienceEnumId: "RecInternal",
                        communicationEventTypeId: "Comment",
                        statusId: "CeSent",
                        body: term
                    })
                    .create()
                ec.entity
                    .makeValue("mantle.party.communication.CommunicationEventParty")
                    .setAll({communicationEventId: id, partyId: "JoeDist", roleTypeId: "_NA_"})
                    .create()
            }
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
        }
    }
})

feature("the party find screens say more contacts' notes matched than are listed", {
    when() {
        const wasDisabled = ec.artifactExecution.disableAuthz()
        try {
            const screens = ["Party/FindParty", "Customer/FindCustomer", "Supplier/FindSupplier"].map(path => {
                const result = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("html")
                    .render("apps/marble/" + path, {anyField: term, lastStandalone: "true"}, null)
                ec.message.clearErrors()
                const output = String(result.output || "")
                return {
                    path,
                    errors: Array.from(result.errorMessages || []).join(" | "),
                    broken: output.includes("Error rendering") || output.includes("Exception in render"),
                    told:
                        output.includes("More contacts&#39; notes matched than are listed") ||
                        output.includes("More contacts' notes matched than are listed")
                }
            })
            return {
                failed: screens.filter(s => s.errors || s.broken).map(s => s.path + ": " + s.errors),
                untold: screens.filter(s => !s.told).map(s => s.path)
            }
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
        }
    },
    then({failed, untold}) {
        failed == []
        untold == []
    }
})
