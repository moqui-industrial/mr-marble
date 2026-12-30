// My Account (screen/MyAccount/) acts only on the user's own records (plans/archive/Security-Review.md SEC-RTE-81): a post that
// names another party's contact information, message, time entry, request content or expense invoice changes nothing
// of it, and another party's message does not render. MyAccount.xml set the user's partyId only in pre-actions, which a
// transition does not run, and several screens checked ownership nowhere or only in their render actions. As a user in
// MY_ACCOUNT_USERS only, not ADMIN, with authorization on. Run: ./moq test mr-marble --spec MyAccountRecords
const webroot = "component://webroot/screen/webroot.xml"
const ME = "SPEC_MAR_ME"
const OTHER = "SPEC_MAR_OTHER"
const ids = {
    email: "SPEC_MAR_EMAIL",
    message: "SPEC_MAR_MSG",
    time: "SPEC_MAR_TIME",
    myRequest: "SPEC_MAR_REQ_ME",
    otherRequest: "SPEC_MAR_REQ_OTHER",
    content: "SPEC_MAR_CONTENT",
    invoice: "SPEC_MAR_INV"
}
const SECRET = "spec other party's content"
const STAFF_NOTE = "Spec staff remark: sender not verified"

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const one = (entity, fields) => sys(() => ec.entity.find(entity).condition(fields).useCache(false).one())
const make = (entity, values) => sys(() => {
    if (entity === "mantle.work.effort.WorkEffortParty" || entity === "mantle.work.effort.WorkEffortAssetAssign" ||
            entity === "mantle.request.RequestParty" || entity === "mantle.record.RecordContent")
        return call("create#" + entity, values)
    return ec.entity.makeValue(entity).setAll(values).create()
})
const addContact = values => sys(() => call("create#mantle.party.contact.PartyContactMech", values))
// a request as the signed-in user, authorization on: status, error text and output
function request(path, parameters, method) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, method)
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearErrors()
    return {status: out.status, errors, output: String(out.output || "")}
}
function person(partyId) {
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
    make("mantle.party.Person", {partyId, firstName: "Spec", lastName: partyId})
    make("moqui.security.UserAccount", {
        userId: partyId,
        username: partyId.toLowerCase(),
        partyId,
        userFullName: "Spec " + partyId,
        currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
        passwordHashType: "SHA",
        emailAddress: partyId.toLowerCase() + "@example.com"
    })
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        if (one("mantle.party.Party", {partyId: ME})) return
        person(ME)
        person(OTHER)
        make("moqui.security.UserGroupMember", {userGroupId: "MY_ACCOUNT_USERS", userId: ME, fromDate: 0})
        // the other party's contact information, message, time entry, request with content, and expense invoice
        make("mantle.party.contact.ContactMech", {
            contactMechId: ids.email,
            contactMechTypeEnumId: "CmtEmailAddress",
            infoString: "spec.other@example.com"
        })
        addContact({
            partyContactMechId: "SPEC_MAR_EMAIL_OTHER",
            partyId: OTHER,
            contactMechId: ids.email,
            contactMechPurposeId: "EmailPrimary",
            fromDate: 0
        })
        make("mantle.party.communication.CommunicationEvent", {
            communicationEventId: ids.message,
            communicationEventTypeId: "Message",
            fromPartyId: OTHER,
            toPartyId: OTHER,
            subject: "Spec private subject",
            body: "Spec private body",
            statusId: "CeReceived",
            entryDate: 0
        })
        make("mantle.work.time.TimeEntry", {timeEntryId: ids.time, partyId: OTHER, fromDate: 0, hours: 2, comments: "theirs"})
        for (const [requestId, partyId] of [
            [ids.myRequest, ME],
            [ids.otherRequest, OTHER]
        ]) {
            make("mantle.request.Request", {
                requestId,
                requestTypeEnumId: "RqtSupport",
                statusId: "ReqSubmitted",
                requestName: "Spec " + requestId
            })
            make("mantle.request.RequestParty", {requestId, partyId, roleTypeId: "Customer", fromDate: 0})
        }
        sys(() => ec.resource.getLocationReference("dbresource://SpecMyAccount/content.txt").putText(SECRET))
        make("mantle.record.RecordContent", {
            recordEntityName: "mantle.request.Request",
            recordContentId: ids.content,
            recordId: ids.otherRequest,
            contentLocation: "dbresource://SpecMyAccount/content.txt",
            description: "theirs"
        })
        // Two attachments of the same visible request. Only its customer audience is shared with My Account.
        for (const [contentTypeEnumId, description] of [
            ["RqCntUserDefined", "Spec visible request file"],
            [null, "Spec internal request file"]
        ]) make("mantle.record.RecordContent", {
            recordEntityName: "mantle.request.Request",
            recordId: ids.myRequest,
            contentTypeEnumId,
            description
        })
        make("mantle.account.invoice.Invoice", {
            invoiceId: ids.invoice,
            invoiceTypeEnumId: "InvoiceSales",
            fromPartyId: OTHER,
            toPartyId: OTHER,
            statusId: "InvoiceIncoming",
            currencyUomId: "USD",
            description: "theirs"
        })
        // a staff remark on the user's own request, as a service writes one
        for (const [id, audienceEnumId, body] of [
            ["SPEC_STAFF_NOTE", "RecInternal", STAFF_NOTE],
            ["SPEC_EXT_COMMENT", "RecExternal", "Spec visible response"],
            ["SPEC_EXT_OTHER", "RecExternal", "Spec addressed elsewhere"]
        ]) {
            make("mantle.party.communication.CommunicationEvent", {
                communicationEventId: id,
                communicationEventTypeId: "Comment",
                fromPartyId: OTHER,
                toPartyId: id === "SPEC_EXT_OTHER" ? OTHER : ME,
                statusId: "CeSent",
                entryDate: 0,
                audienceEnumId,
                body
            })
            make("mantle.request.RequestCommEvent", {requestId: ids.myRequest, communicationEventId: id})
        }
    },
    cleanup() {
        signIn("john.doe")
    }
})

feature("a post naming another party's records changes none of them", {
    when() {
        signIn(ME.toLowerCase())
        const removed = request("apps/my/User/ContactInfo/removeContactInfo", {partyId: OTHER, contactMechId: ids.email}, "post")
        const stored = request(
            "apps/my/User/ContactInfo/UpdateContactInfo/storeContactInfo",
            {
                partyId: OTHER,
                emailContactMechId: ids.email,
                emailContactMechPurposeId: "EmailPrimary",
                emailAddress: "spec.stolen@example.com"
            },
            "post"
        )
        const message = request(
            "apps/my/User/Messages/EditMessage/updateMessage",
            {communicationEventId: ids.message, body: "Spec stolen body"},
            "post"
        )
        const timeAsOther = request(
            "apps/my/User/TimeEntries/EditTimeEntry/recordTimeEntry",
            {partyId: OTHER, timeEntryId: ids.time, hours: "9", comments: "stolen"},
            "post"
        )
        const newTime = request(
            "apps/my/User/TimeEntries/recordTimeEntry",
            {partyId: OTHER, fromDate: String(Date.now()), hours: "1", comments: "spec my hour"},
            "post"
        )
        const content = request(
            "apps/my/User/Request/EditRequest/updateContent",
            {requestId: ids.myRequest, requestContentId: ids.content, description: "moved"},
            "post"
        )
        const invoice = request(
            "apps/my/Expense/EditExpenseInvoice/updateInvoice",
            {invoiceId: ids.invoice, description: "stolen"},
            "post"
        )
        return {
            removed,
            stored,
            message,
            timeAsOther,
            newTime,
            content,
            invoice,
            pcm: one("mantle.party.contact.PartyContactMech", {partyId: OTHER, contactMechId: ids.email}),
            mech: one("mantle.party.contact.ContactMech", {contactMechId: ids.email}),
            event: one("mantle.party.communication.CommunicationEvent", {communicationEventId: ids.message}),
            entry: one("mantle.work.time.TimeEntry", {timeEntryId: ids.time}),
            otherNew: sys(() =>
                ec.entity.find("mantle.work.time.TimeEntry").condition({partyId: OTHER, comments: "spec my hour"}).count()
            ),
            myNew: sys(() =>
                ec.entity.find("mantle.work.time.TimeEntry").condition({partyId: ME, comments: "spec my hour"}).count()
            ),
            requestContent: one("mantle.record.RecordContent", {recordContentId: ids.content}),
            theirInvoice: one("mantle.account.invoice.Invoice", {invoiceId: ids.invoice})
        }
    },
    then({pcm, mech, event, entry, otherNew, myNew, requestContent, theirInvoice, newTime}) {
        pcm.thruDate == null
        mech.infoString == "spec.other@example.com"
        event.body == "Spec private body"
        entry.hours == 2
        entry.comments == "theirs"
        otherNew == 0
        newTime.errors == ""
        myNew == 1
        requestContent.recordId == ids.otherRequest
        requestContent.description == "theirs"
        theirInvoice.description == "theirs"
    }
})

feature("a stale or foreign contact period cannot end a current purpose on the same address", {
    when() {
        const entity = "mantle.party.contact.PartyContactMech"
        const scope = {partyId: ME, contactMechId: ids.email, contactMechPurposeId: "EmailPrimary"}
        addContact({...scope, partyContactMechId: "SPEC_MAR_OLD", fromDate: 0, thruDate: 1000})
        addContact({...scope, partyContactMechId: "SPEC_MAR_RETURN", fromDate: 1000})
        signIn(ME.toLowerCase())
        const form = request("apps/my/User/ContactInfo/UpdateContactInfo", {emailContactMechId: ids.email,
            emailContactMechPurposeId: "EmailPrimary", emailPartyContactMechId: "SPEC_MAR_RETURN"}, "get")
        const remove = partyContactMechId => request("apps/my/User/ContactInfo/removeContactInfo",
            {...scope, partyContactMechId}, "post")
        const stale = remove("SPEC_MAR_OLD")
        const foreign = remove("SPEC_MAR_EMAIL_OTHER")
        const before = one(entity, {partyContactMechId: "SPEC_MAR_RETURN"})
        const ended = remove("SPEC_MAR_RETURN")
        return {form, stale, foreign, before, ended, after: one(entity, {partyContactMechId: "SPEC_MAR_RETURN"}),
            historical: one(entity, {partyContactMechId: "SPEC_MAR_OLD"}), other: one(entity, {partyContactMechId: "SPEC_MAR_EMAIL_OTHER"})}
    },
    then(r) {
        r.form.errors == ""
        r.form.output.includes("SPEC_MAR_RETURN")
        r.stale.errors.includes("not yours")
        r.foreign.errors.includes("not yours")
        r.before.thruDate == null
        r.ended.errors == ""
        r.after.thruDate != null
        Number(r.historical.thruDate) == 1000
        r.other.thruDate == null
    }
})

feature("another party's message and request content are not shown", {
    when() {
        signIn(ME.toLowerCase())
        const message = request("apps/my/User/Messages/EditMessage", {communicationEventId: ids.message}, null)
        const download = request(
            "apps/my/User/Request/EditRequest/downloadContent",
            {requestId: ids.myRequest, requestContentId: ids.content},
            null
        )
        return {message, download}
    },
    then({message, download}) {
        !message.output.includes("Spec private body")
        !message.output.includes("Spec private subject")
        message.errors.includes("is not one of yours") || message.status >= 400
        !download.output.includes(SECRET)
    }
})

// a request's notes are staff's: a party to the request reads its comments, never a service's or staff's remark about
// them (plans/archive/Data-Model-Review.md, fault S2)
feature("the user's own request page shows no staff note", {
    when() {
        signIn(ME.toLowerCase())
        return request("apps/my/User/Request/EditRequest", {requestId: ids.myRequest}, null)
    },
    then(page) {
        page.status < 400
        page.output.includes(ids.myRequest)
        !page.output.includes(STAFF_NOTE)
        page.output.includes("Spec visible request file")
        !page.output.includes("Spec internal request file")
        page.output.includes("Spec visible response")
        !page.output.includes("Spec addressed elsewhere")
    }
})

feature("the signed-in user's calendar loads their events and due tasks", {
    when() {
        const calendar = "apps/my/User/Calendar/MyCalendar"
        const start = Date.UTC(2026, 11, 11, 18)
        const end = Date.UTC(2026, 11, 11, 19)
        for (const [suffix, partyId] of [
            ["ME", ME],
            ["OTHER", OTHER]
        ]) {
            make("mantle.work.effort.WorkEffort", {
                workEffortId: "SPEC_MAR_CAL_E_" + suffix,
                workEffortTypeEnumId: "WetEvent",
                workEffortName: "Calendar event " + suffix,
                statusId: "WeApproved",
                ownerPartyId: partyId,
                estimatedStartDate: start,
                estimatedCompletionDate: end
            })
            const taskId = "SPEC_MAR_CAL_T_" + suffix
            make("mantle.work.effort.WorkEffort", {
                workEffortId: taskId,
                workEffortTypeEnumId: "WetTask",
                workEffortName: "Calendar task " + suffix,
                statusId: "WeInPlanning",
                ownerPartyId: partyId,
                estimatedStartDate: start,
                estimatedCompletionDate: end
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: taskId,
                partyId,
                roleTypeId: "Assignee",
                statusId: "WeptAssigned",
                fromDate: 0
            })
        }
        signIn(ME.toLowerCase())
        // another party asked for in the query is not read: the feeds are the signed-in user's (MYA-UI-003)
        const range = {start: "2026-12-10", end: "2026-12-12", partyId: OTHER}
        return {
            page: request(calendar, {}, "get"),
            events: request(calendar + "/getCalendarEvents", range, "get"),
            tasks: request(calendar + "/getCalendarTasks", range, "get")
        }
    },
    then({page, events, tasks}) {
        page.status == 200 && page.errors == ""
        page.output.includes('data-events-url="/apps/my/User/Calendar/MyCalendar/getCalendarEvents"')
        page.output.includes('data-tasks-url="/apps/my/User/Calendar/MyCalendar/getCalendarTasks"')
        events.status == 200 && events.errors == "" && events.output.includes("SPEC_MAR_CAL_E_ME")
        !events.output.includes("SPEC_MAR_CAL_E_OTHER")
        tasks.status == 200 && tasks.errors == "" && tasks.output.includes("SPEC_MAR_CAL_T_ME")
        !tasks.output.includes("SPEC_MAR_CAL_T_OTHER")
    }
})

// an event the user made in My Calendar is theirs as its organizer (its owner; New Event makes no party row), another's is not
feature("an event the user organizes opens in EventDetail; another party's event does not", {
    when() {
        sys(() => {
            for (const [workEffortId, ownerPartyId] of [
                ["SPEC_MAR_EVT_ME", ME],
                ["SPEC_MAR_EVT_OTHER", OTHER]
            ])
                if (!one("mantle.work.effort.WorkEffort", {workEffortId}))
                    make("mantle.work.effort.WorkEffort", {
                        workEffortId,
                        workEffortTypeEnumId: "WetEvent",
                        workEffortName: "Spec " + workEffortId,
                        statusId: "WeInPlanning",
                        ownerPartyId
                    })
            // equipment on the user's event, whose row's status drop-down offers the moves from its own status
            if (!one("mantle.product.asset.Asset", {assetId: "SPEC_MAR_EQUIP"})) {
                make("mantle.product.asset.Asset", {
                    assetId: "SPEC_MAR_EQUIP",
                    assetTypeEnumId: "AstTpEquipment",
                    assetName: "Spec projector"
                })
                make("mantle.work.effort.WorkEffortAssetAssign", {
                    workEffortId: "SPEC_MAR_EVT_ME",
                    assetId: "SPEC_MAR_EQUIP",
                    fromDate: 0,
                    statusId: "WeaaAssigned"
                })
            }
        })
        signIn(ME.toLowerCase())
        // its text is kept as written and shown escaped
        const saved = request(
            "apps/my/User/Calendar/EventDetail/updateEvent",
            {workEffortId: "SPEC_MAR_EVT_ME", workEffortName: "Spec SPEC_MAR_EVT_ME", description: "Join at <https://example.com>"},
            "post"
        )
        const mine = request("apps/my/User/Calendar/EventDetail", {workEffortId: "SPEC_MAR_EVT_ME"}, null)
        const theirs = request("apps/my/User/Calendar/EventDetail", {workEffortId: "SPEC_MAR_EVT_OTHER"}, null)
        const renamed = request(
            "apps/my/User/Calendar/EventDetail/updateEvent",
            {workEffortId: "SPEC_MAR_EVT_OTHER", workEffortName: "stolen"},
            "post"
        )
        // the equipment row's status: its own, with the moves from it (it read an invoice's status, so it offered nothing)
        const equipmentStatus =
            (mine.output.match(/<select name="statusId" id="EquipmentList_statusId_0"[^>]*>([\s\S]*?)<\/select>/) || [])[1] || ""
        return {
            saved,
            own: one("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_MAR_EVT_ME"}),
            mine,
            theirs,
            renamed,
            equipmentStatus,
            other: one("mantle.work.effort.WorkEffort", {workEffortId: "SPEC_MAR_EVT_OTHER"})
        }
    },
    then({saved, own, mine, theirs, renamed, equipmentStatus, other}) {
        saved.errors == "" && own.description == "Join at <https://example.com>"
        mine.errors == "" && mine.output.includes("Spec SPEC_MAR_EVT_ME")
        mine.output.includes("AddPartyAssignDialog")
        // its organizer has the form
        mine.output.includes("updateEvent") && mine.output.includes("Join at &lt;https:")
        equipmentStatus.includes('value="WeaaAssigned" selected') && equipmentStatus.includes('value="WeaaArrived"')
        theirs.errors.includes("You are not a party to event SPEC_MAR_EVT_OTHER")
        !theirs.output.includes("Spec SPEC_MAR_EVT_OTHER")
        other.workEffortName == "Spec SPEC_MAR_EVT_OTHER"
    }
})

feature("one on another's event changes and ends their own part in it on EventDetail, and puts nobody on it", {
    when() {
        const workEffortId = "SPEC_MAR_EVT_ON"
        const parties = () =>
            sys(() => Array.from(ec.entity.find("mantle.work.effort.WorkEffortParty").condition({workEffortId}).useCache(false).list()))
        sys(() => {
            if (one("mantle.work.effort.WorkEffort", {workEffortId})) return
            make("mantle.work.effort.WorkEffort", {
                workEffortId,
                workEffortTypeEnumId: "WetEvent",
                workEffortName: "Spec event of another",
                statusId: "WeInPlanning",
                ownerPartyId: OTHER
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId,
                partyId: ME,
                roleTypeId: "Assignee",
                fromDate: 0,
                statusId: "WeptOffered"
            })
        })
        const {workEffortPartyId} = parties()[0]
        signIn(ME.toLowerCase())
        const own = (transition, fields) =>
            request("apps/my/User/Calendar/EventDetail/" + transition, {workEffortId, partyId: ME, ...fields}, "post")
        const added = own("addAssignment", {partyId: OTHER, roleTypeId: "Assignee"})
        const accepted = own("updateAssignment", {workEffortPartyId, statusId: "WeptAssigned"})
        const {statusId} = parties()[0]
        const left = own("updateAssignment", {workEffortPartyId, thruDate: ec.user.nowTimestamp})
        return {added, accepted, statusId, left, after: parties()}
    },
    then({added, accepted, statusId, left, after}) {
        added.errors.includes("PERMISSION_DENIED")
        accepted.errors == "" && statusId == "WeptAssigned"
        left.errors == "" && after.length == 1 && after[0].thruDate != null
    }
})

// SEC-MAR-222: the page moves an event as the calendar does, with its rooms and equipment
feature("EventDetail moves an event and its room to a free time, and refuses all of a save where the room is taken", {
    when() {
        const workEffortId = "SPEC_MAR_EVT_ROOM",
            facilityId = "SPEC_MAR_ROOM"
        // the times by the clock of the user who sends them
        signIn(ME.toLowerCase())
        const at = clock => ec.l10n.parseTimestamp("2027-06-08 " + clock + ":00.000", "yyyy-MM-dd HH:mm:ss.SSS")
        sys(() => {
            if (one("mantle.work.effort.WorkEffort", {workEffortId})) return
            make("mantle.facility.Facility", {facilityId, facilityTypeEnumId: "FcTpRoom", facilityName: "Spec Room"})
            for (const [id, ownerPartyId, from, to] of [
                [workEffortId, ME, "10:00", "11:30"],
                ["SPEC_MAR_EVT_TAKEN", OTHER, "13:00", "14:00"]
            ]) {
                make("mantle.work.effort.WorkEffort", {
                    workEffortId: id,
                    workEffortTypeEnumId: "WetEvent",
                    workEffortName: "Spec " + id,
                    statusId: "WeInPlanning",
                    ownerPartyId,
                    estimatedStartDate: at(from),
                    estimatedCompletionDate: at(to)
                })
                call("create#mantle.work.effort.WorkEffortFacility", {workEffortId: id, facilityId, statusId: "WefAssigned"})
            }
        })
        // its equipment, which can no longer be booked: each new time says so
        const assetId = "SPEC_MAR_BEAMER"
        make("mantle.product.asset.Asset", {assetId, assetTypeEnumId: "AstTpEquipment", assetName: "Spec beamer", bookable: "N"})
        make("mantle.work.effort.WorkEffortAssetAssign", {workEffortId, assetId, fromDate: 0, statusId: "WeaaAssigned"})
        // the event after a save of the page's form: its name, its hours and what the page said
        const save = fields => {
            const out = ec.screen.makeTest().rootScreen(webroot)
                .render("apps/my/User/Calendar/EventDetail/updateEvent", {workEffortId, ...fields}, "post")
            const errors = Array.from(out.errorMessages || []).join(" | ")
            const warned = Array.from(ec.message.messages).filter(text => /no longer available to book/i.test(text)).length
            ec.message.clearAll()
            const row = one("mantle.work.effort.WorkEffort", {workEffortId})
            const clock = value => ec.l10n.format(value, "HH:mm")
            return {
                errors,
                warned,
                now: [row.workEffortName, clock(row.estimatedStartDate), clock(row.estimatedCompletionDate)],
                hours: row.estimatedWorkDuration == null ? null : Number(String(row.estimatedWorkDuration)),
                actual: [row.actualStartDate, row.actualCompletionDate].map(value => (value == null ? null : clock(value)))
            }
        }
        const renamed = save({workEffortName: "Named", estimatedStartDate: "2027-06-08 10:00", estimatedWorkDuration: ""})
        // the hours it lasts anyway
        const typed = save({estimatedStartDate: "2027-06-08 10:00", estimatedWorkDuration: "1.5"})
        const refused = save({workEffortName: "Moved", estimatedStartDate: "2027-06-08 12:30", estimatedWorkDuration: ""})
        const moved = save({workEffortName: "Moved", estimatedStartDate: "2027-06-08 14:00", estimatedWorkDuration: ""})
        const longer = save({workEffortName: "Moved", estimatedStartDate: "2027-06-08 14:00", estimatedWorkDuration: "2"})
        // the form as the page fills it, sent back as it is and with another start
        const {output} = request("apps/my/User/Calendar/EventDetail", {workEffortId}, null)
        const value = name => (output.match(new RegExp(`<input[^>]*name="${name}"[^>]*value="([^"]*)"`)) || [])[1]
        const form = {estimatedStartDate: value("estimatedStartDate"), estimatedWorkDuration: value("estimatedWorkDuration")}
        const same = save(form)
        const later = save({...form, estimatedStartDate: form.estimatedStartDate.replace("14:00", "15:00")})
        const bookings = sys(() =>
            Array.from(ec.entity.find("mantle.work.effort.WorkEffortFacility").condition({workEffortId}).list()).map(row => row.statusId)
        )
        // a meeting that was held: its plan is changed, and the times it had stay
        sys(() =>
            ec.entity
                .find("mantle.work.effort.WorkEffort")
                .condition({workEffortId})
                .one()
                .setAll({statusId: "WeComplete", actualStartDate: at("15:05"), actualCompletionDate: at("16:50")})
                .update()
        )
        const held = save({...form, estimatedStartDate: "2027-06-08 15:30"})
        return {renamed, typed, refused, moved, longer, same, later, held, bookings}
    },
    then({renamed, typed, refused, moved, longer, same, later, held, bookings}) {
        renamed.errors == "" && renamed.now == ["Named", "10:00", "11:30"]
        typed.errors == "" && typed.warned == 0 && typed.hours == 1.5 && typed.now == renamed.now
        refused.errors.split(" is booked then: ").length == 2 && refused.now == ["Named", "10:00", "11:30"]
        moved.errors == "" && moved.now == ["Moved", "14:00", "15:30"]
        longer.errors == "" && longer.now == ["Moved", "14:00", "16:00"]
        same.errors == "" && same.warned == 0 && same.now == longer.now
        later.errors == "" && later.warned == 1 && later.now == ["Moved", "15:00", "17:00"]
        held.errors == "" && held.warned == 0 && held.now == ["Moved", "15:30", "17:30"] && held.actual == ["15:05", "16:50"]
        bookings == ["WefAssigned"]
    }
})

// an event of a project: who may change the project's work changes the parts in it, one's own too
feature("on a project's event EventDetail offers one on it their own part only where they may change the project's work", {
    when() {
        const project = "SPEC_MAR_EVT_PRJ",
            workEffortId = "SPEC_MAR_EVT_PRJ_EV"
        const part = (id, roleTypeId) =>
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: id,
                partyId: ME,
                roleTypeId,
                fromDate: 0,
                statusId: "WeptOffered"
            })
        sys(() => {
            if (one("mantle.work.effort.WorkEffort", {workEffortId})) return
            make("mantle.work.effort.WorkEffort", {
                workEffortId: project,
                workEffortTypeEnumId: "WetProject",
                workEffortName: "Spec event project",
                statusId: "WeInProgress",
                ownerPartyId: OTHER
            })
            make("mantle.work.effort.WorkEffort", {
                workEffortId,
                workEffortTypeEnumId: "WetEvent",
                rootWorkEffortId: project,
                workEffortName: "Spec project event",
                statusId: "WeInPlanning",
                ownerPartyId: OTHER
            })
            part(workEffortId, "Assignee")
        })
        signIn(ME.toLowerCase())
        const {workEffortPartyId} = sys(() => one("mantle.work.effort.WorkEffortParty", {workEffortId, partyId: ME}))
        // whether the page offers the row's buttons, and whether the change is taken
        const own = statusId => {
            const page = request("apps/my/User/Calendar/EventDetail", {workEffortId}, null)
            const row = page.output.slice(page.output.indexOf('id="PartiesBox"'), page.output.indexOf('id="EquipmentBox"'))
            const saved = request(
                "apps/my/User/Calendar/EventDetail/updateAssignment",
                {workEffortId, partyId: ME, workEffortPartyId, statusId},
                "post"
            )
            return {
                errors: page.errors,
                named: row.includes(ME),
                update: /<button[^>]*name="submitButton"/.test(row),
                leave: />\s*X\s*</.test(row),
                saved: saved.errors
            }
        }
        const without = own("WeptAssigned")
        part(project, "Manager")
        const manager = own("WeptAssigned")
        const moved = request(
            "apps/my/User/Calendar/EventDetail/updateEvent",
            {workEffortId, estimatedStartDate: "2027-06-09 10:00", estimatedWorkDuration: "1.5"},
            "post"
        )
        const {estimatedStartDate, estimatedCompletionDate} = one("mantle.work.effort.WorkEffort", {workEffortId})
        const clock = value => ec.l10n.format(value, "yyyy-MM-dd HH:mm")
        return {without, manager, moved: moved.errors, time: [estimatedStartDate, estimatedCompletionDate].map(clock)}
    },
    then({without, manager, moved, time}) {
        without.errors == "" && without.named && !without.update && !without.leave
        without.saved.includes("PERMISSION_DENIED")
        manager.errors == "" && manager.update && manager.leave
        manager.saved == ""
        // the project's event is moved by who may change the project's work
        moved == "" && time == ["2027-06-09 10:00", "2027-06-09 11:30"]
    }
})

// a confidential Smithy issue's task is its repository's Owners' alone (mr-pass design-smithy §8.3): a party row (a stale or
// wrongly given assignment) shows it to nobody else; adding a non-Owner (check#TaskParty) is Mantle's SmithyConfidential spec
feature("a confidential issue's task is not in My Tasks or Task Detail for a non-Owner on it", {
    when() {
        const project = "SPEC_MAR_CONF_PRJ",
            task = "SPEC_MAR_CONF_TASK",
            repositoryId = "SPEC_MAR_CONF_REPO"
        sys(() => {
            if (one("mantle.work.effort.WorkEffort", {workEffortId: task})) return
            make("mantle.work.effort.WorkEffort", {
                workEffortId: project,
                workEffortTypeEnumId: "WetProject",
                workEffortName: "Spec confidential project",
                statusId: "WeInProgress"
            })
            make("mantle.work.effort.WorkEffort", {
                workEffortId: task,
                workEffortTypeEnumId: "WetTask",
                rootWorkEffortId: project,
                workEffortName: "Spec confidential task",
                statusId: "WeInProgress"
            })
            make("moqui.resource.GitRepository", {repositoryId, repositoryPath: "specmar/conf"})
            // OTHER owns the repository; ME holds an assignment on its confidential issue's task and is no Owner
            make("mantle.smithy.SmithyRepository", {
                repositoryId,
                ownerPartyId: OTHER,
                repositoryPath: "specmar/conf",
                issuesEnabled: "Y",
                confidentialWorkEffortId: project
            })
            make("mantle.smithy.SmithyIssue", {
                repositoryId,
                issueNumber: 1,
                workEffortId: task,
                confidential: "Y",
                reporterPartyId: OTHER
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: task,
                partyId: ME,
                roleTypeId: "Assignee",
                statusId: "WeptAssigned",
                fromDate: 0
            })
        })
        signIn(ME.toLowerCase())
        const list = request("apps/my/User/Task/MyTasks", {}, null)
        const detail = request("apps/my/User/Task/TaskDetail", {workEffortId: task}, null)
        signIn("john.doe")
        return {list, detail}
    },
    then({list, detail}) {
        list.errors == ""
        !list.output.includes("Spec confidential task")
        detail.errors.includes("You are not a party to task")
        !detail.output.includes("Spec confidential task")
    }
})

// My Account shows its own records whatever the user's rights, so what it may read is no measure of what they may know
feature("a task of one's own that cannot be completed yet names none of the work that holds it open", {
    when() {
        const task = "SPEC_MAR_OWN_TASK"
        sys(() => {
            const work = (workEffortId, workEffortName, more) =>
                make("mantle.work.effort.WorkEffort", {
                    workEffortId,
                    workEffortTypeEnumId: "WetTask",
                    workEffortName,
                    statusId: "WeInProgress",
                    ownerPartyId: OTHER,
                    ...more
                })
            work(task, "Spec own task", {})
            work("SPEC_MAR_HOLD_1", "Spec hidden part", {parentWorkEffortId: task, visibilityEnumId: "WevRestricted"})
            work("SPEC_MAR_HOLD_2", "Spec hidden blocker", {visibilityEnumId: "WevRestricted"})
            call("create#mantle.work.effort.WorkEffortAssoc", {
                workEffortId: task,
                toWorkEffortId: "SPEC_MAR_HOLD_2",
                workEffortAssocTypeEnumId: "WeatDependsOn"
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: task,
                partyId: ME,
                roleTypeId: "Assignee",
                statusId: "WeptAssigned",
                fromDate: 0
            })
        })
        signIn(ME.toLowerCase())
        const done = request("apps/my/User/Task/TaskDetail/setTaskStatus", {workEffortId: task, statusId: "WeComplete"}, "post")
        signIn("john.doe")
        return {done, statusId: one("mantle.work.effort.WorkEffort", {workEffortId: task}).statusId}
    },
    then({done, statusId}) {
        done.errors.includes("It cannot be completed yet: other work on it is still open")
        !/SPEC_MAR_HOLD|hidden|\d you may not see/.test(done.errors)
        statusId == "WeInProgress"
    }
})

// My Requests is its own list (it extended Find Request's, whose selection forms are not on the screen, and failed): the
// user's own requests, no other party's, and never a confidential HR case, even one the user is a party to (SEC-DAT-98)
feature("My Requests lists the user's own requests and no HR case", {
    when() {
        if (!one("mantle.request.Request", {requestId: "SPEC_MAR_REQ_HR"})) {
            make("mantle.request.Request", {
                requestId: "SPEC_MAR_REQ_HR",
                requestTypeEnumId: "RqtHrCase",
                statusId: "ReqSubmitted",
                requestName: "Spec HR case"
            })
            make("mantle.request.RequestParty", {requestId: "SPEC_MAR_REQ_HR", partyId: ME, roleTypeId: "Customer", fromDate: 0})
        }
        signIn(ME.toLowerCase())
        try {
            return request("apps/my/User/Request/MyRequests", {}, null)
        } finally {
            signIn("john.doe")
        }
    },
    then({errors, output}) {
        errors == ""
        output.includes(ids.myRequest)
        !output.includes(ids.otherRequest)
        !output.includes("Spec HR case")
    }
})

feature("a customer's upload takes a type the customer's side of the request sees", {
    when() {
        signIn(ME.toLowerCase())
        const path = "apps/my/User/Request/EditRequest/createContent"
        const untyped = request(path, {requestId: ids.myRequest, description: "spec untyped upload"}, "post")
        const internal = request(path, {requestId: ids.myRequest, contentTypeEnumId: "RqCntInternal",
            description: "spec internal upload"}, "post")
        const rows = sys(() => Array.from(ec.entity.find("mantle.record.RecordContent")
            .condition({recordEntityName: "mantle.request.Request", recordId: ids.myRequest})
            .condition("description", "like", "spec % upload").list()))
        return {untyped, internal, rows}
    },
    then({untyped, internal, rows}) {
        untyped.errors == ""
        internal.errors.includes("Choose a content type to share")
        rows.length == 1 && rows[0].contentTypeEnumId == "RqCntUserDefined" && rows[0].audienceEnumId == "RecExternal"
    }
})

feature("My Account changes a file the user added to their request, and offers and takes no change of another's", {
    when() {
        // one the customer added, and one of staff they see
        const add = (recordContentId, userId) =>
            make("mantle.record.RecordContent", {recordContentId, recordEntityName: "mantle.request.Request", recordId: ids.myRequest,
                contentTypeEnumId: "RqCntUserDefined", audienceEnumId: "RecExternal", description: recordContentId, userId,
                contentDate: ec.user.nowTimestamp})
        signIn("john.doe")
        const staffUserId = ec.user.userId
        add("SPEC_MAR_FILE_ME", ME)
        add("SPEC_MAR_FILE_STAFF", staffUserId)
        signIn(ME.toLowerCase())
        const path = "apps/my/User/Request/EditRequest"
        const change = requestContentId =>
            request(path + "/updateContent", {requestId: ids.myRequest, requestContentId, description: "Changed by the customer"}, "post")
        const [own, staffs] = ["SPEC_MAR_FILE_ME", "SPEC_MAR_FILE_STAFF"].map(change)
        const described = ["SPEC_MAR_FILE_ME", "SPEC_MAR_FILE_STAFF"].map(recordContentId =>
            one("mantle.record.RecordContent", {recordContentId}).description)
        const page = request(path, {requestId: ids.myRequest}, null)
        signIn("john.doe")
        return {own, staffs, described, page}
    },
    then({own, staffs, described, page}) {
        own.errors == ""
        staffs.errors.includes("You may change only your own files")
        described.join() == "Changed by the customer,SPEC_MAR_FILE_STAFF"
        page.errors == ""
        page.output.includes("SPEC_MAR_FILE_STAFF")
        // the form of a change is there for the user's own file alone
        page.output.includes('value="SPEC_MAR_FILE_ME"')
        !page.output.includes('value="SPEC_MAR_FILE_STAFF"')
    }
})

feature("My Account saves the request's own fields and its status, each from its form", {
    when() {
        signIn(ME.toLowerCase())
        const path = "apps/my/User/Request/EditRequest/"
        const saved = request(path + "updateRequest", {requestId: ids.myRequest, requestName: "Spec request, renamed", priority: "3"}, "post")
        const stored = () =>
            sys(() => ec.entity.find("mantle.request.Request").condition("requestId", ids.myRequest).useCache(false).one())
        const afterSave = stored()
        const cancelled = request(path + "updateStatus", {requestId: ids.myRequest, statusId: "ReqCancelled"}, "post")
        return {saved, afterSave, cancelled, after: stored()}
    },
    then({saved, afterSave, cancelled, after}) {
        saved.errors == ""
        afterSave.requestName == "Spec request, renamed"
        afterSave.priority == 3
        cancelled.errors == ""
        after.statusId == "ReqCancelled"
        after.requestName == "Spec request, renamed"
    }
})

feature("My Account's look-ups find the people, facilities and tasks of the user's own organizations", {
    when() {
        signIn("john.doe")
        const work = values => make("mantle.work.effort.WorkEffort", Object.assign({statusId: "WeInPlanning"}, values))
        for (const key of ["A", "B"]) {
            const partyId = "SPEC_MAR_ORG_" + key
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId, organizationName: "Spec organization " + key})
            make("mantle.party.PartyRole", {partyId, roleTypeId: "OrgInternal"})
            make("mantle.party.Party", {partyId: "SPEC_MAR_P_" + key, partyTypeEnumId: "PtyPerson", ownerPartyId: partyId})
            make("mantle.party.Person", {partyId: "SPEC_MAR_P_" + key, firstName: "Spec", lastName: "Colleague " + key})
            make("mantle.facility.Facility", {facilityId: "SPEC_MAR_FA_" + key, facilityTypeEnumId: "FcTpOffice", facilityName: "Spec office " + key, ownerPartyId: partyId})
            work({workEffortId: "SPEC_MAR_PJ_" + key, workEffortTypeEnumId: "WetProject", workEffortName: "Spec project " + key, ownerPartyId: partyId, visibilityEnumId: "WevWorkGroup"})
            work({workEffortId: "SPEC_MAR_TK_" + key, workEffortTypeEnumId: "WetTask", purposeEnumId: "WepTask", rootWorkEffortId: "SPEC_MAR_PJ_" + key, workEffortName: "Spec task " + key})
        }
        sys(() => call("create#mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtEmployee", fromPartyId: ME, fromRoleTypeId: "Employee",
            toPartyId: "SPEC_MAR_ORG_A", toRoleTypeId: "OrgInternal", fromDate: 0}))
        make("mantle.work.effort.WorkEffortParty", {workEffortId: "SPEC_MAR_PJ_A", partyId: ME, roleTypeId: "Worker", fromDate: 0})
        signIn(ME.toLowerCase())
        // each is asked by its own id: the choices it answers
        const found = (path, id) => JSON.parse(request("apps/my/User/" + path, {term: id}).output || "[]").some(row => (row.value ?? row.partyId) === id)
        const both = (path, prefix) => ["A", "B"].filter(key => found(path, prefix + key))
        return {
            people: both("Messages/FindMessage/searchPartyList", "SPEC_MAR_P_"),
            facilities: both("TimeEntries/getFacilityList", "SPEC_MAR_FA_"),
            tasks: both("TimeEntries/getTaskList", "SPEC_MAR_TK_"),
            self: found("Messages/FindMessage/searchPartyList", ME)
        }
    },
    then({people, facilities, tasks, self}) {
        people == ["A"]
        facilities == ["A"]
        tasks == ["A"]
        self == true
    }
})
