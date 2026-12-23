// A month of calendar entries for the terminal's calendar component (docs/ui/TUI.md, Components): {month, events}, each
// event {id, title, kind, start, end, _open}. The browser's calendars (MrCalendar.js) read the same Mantle services through
// their screens' getCalendarEvents and getCalendarTasks transitions; this is their terminal twin (MR-Upgrade §5.6). The services check what the user may see: get#FullCalendarData answers
// an event the user may not open as Busy, with no url, and that one gets no _open. CC0 plus patent grant.

// hemp: mr-marble:outline/Equipment mr-marble:outline/Facilities mr-marble:outline/MyWork
const pad = n => String(n).padStart(2, "0")
const asText = value =>
    String(value || "")
        .replace("T", " ")
        .slice(0, 16)

// The month asked for (yyyy-MM), else this month in the user's zone
function monthOf(month) {
    if (month && /^\d{4}-\d{2}$/.test(String(month))) return String(month)
    return ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM")
}

// month: yyyy-MM or empty; parameters: get#FullCalendarData's (partyId, assetId, facilityId); sources: [{service, kind, open}],
// open a screen path the entry's work effort id is added to (workEffortId=...)
function read(month, parameters, sources) {
    const monthText = monthOf(month)
    const year = Number(monthText.slice(0, 4)),
        monthNum = Number(monthText.slice(5, 7))
    const lastDay = new Date(year, monthNum, 0).getDate()
    const events = []
    for (const source of sources) {
        try {
            const out = ec.service
                .sync()
                .name(source.service)
                .parameters(Object.assign({start: `${monthText}-01`, end: `${monthText}-${pad(lastDay)}`}, parameters))
                .call()
            for (const e of Array.from(out?.eventList || [])) {
                // an item that began before the month (a multi-day event) is listed from the month's first day
                const begun = asText(e.start) || asText(e.end)
                const start = begun && begun.slice(0, 10) < `${monthText}-01` ? `${monthText}-01` : begun
                const event = {
                    id: source.kind + "-" + e.id + "-" + start,
                    title: e.title,
                    kind: source.kind,
                    start: start,
                    end: asText(e.end) || start
                }
                const workEffortId = e.workEffortId || e.id
                if (source.open && workEffortId && !e.freeBusyOnly)
                    event._open = source.open + "?workEffortId=" + encodeURIComponent(workEffortId)
                events.push(event)
            }
        } catch (err) {
            ec.logger.warn(`Calendar ${source.kind} not shown for ${monthText}: ${err.message}`)
        }
    }
    return {month: monthText, events: events}
}

// The events booking an asset or a facility, or a party's events and tasks, as the browser's calendar of that record shows them
const EVENTS = {
    service: "mantle.work.EventServices.get#FullCalendarData",
    kind: "meeting",
    open: "/apps/my/User/Calendar/EventDetail"
}
const TASKS = {service: "mantle.work.TaskServices.get#FullCalendarData", kind: "deadline", open: "/apps/my/User/Task/TaskDetail"}

;({read, EVENTS, TASKS})
