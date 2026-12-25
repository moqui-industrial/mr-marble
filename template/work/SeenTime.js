// The time entries a screen reads by id, by task or as a person's running one, as the user may see them (Mantle's find#TimeEntries;
// no entity filter covers TimeEntry): the stored rows, for the edit form's fields the service does not give. A person's own time is
// theirs to see. An entry on an item kept to its people has itemHidden and no comments, as the service gives it.
// CC0 plus patent grant.

// hemp: mr-marble:outline/Tasks
const ENTRY = "mantle.work.time.TimeEntry"
const own = partyId => !!partyId && partyId === ec.user.userAccount?.partyId

function seen(parameters) {
    const rows = Array.from(
        ec.service.sync().name("mantle.work.TimeServices.find#TimeEntries").parameters(parameters).call()?.rowList || []
    )
    if (!rows.length) return []
    const stored = {}
    for (const entry of ec.entity.find(ENTRY).condition("timeEntryId", "in", rows.map(row => row.timeEntryId)).list())
        stored[entry.timeEntryId] = entry.getMap()
    return rows
        .filter(row => stored[row.timeEntryId])
        .map(row => Object.assign(stored[row.timeEntryId], row.itemHidden && !own(row.partyId) ? {itemHidden: true, comments: null} : {}))
}
// an entry by id, or null when it is not there or the user may not see it
function entry(timeEntryId) {
    if (!timeEntryId) return null
    const row = ec.entity.find(ENTRY).condition("timeEntryId", timeEntryId).one()
    if (!row) return null
    return own(row.partyId) ? row.getMap() : seen({timeEntryIds: [timeEntryId]})[0] || null
}
// a person's running entry, the latest one, or null
function running(partyId) {
    if (!partyId) return null
    if (own(partyId))
        return (
            Array.from(ec.entity.find(ENTRY).condition("partyId", partyId).condition("thruDate", "is-null", null).orderBy("-fromDate").limit(1).list())
                .map(row => row.getMap())[0] || null
        )
    return seen({partyId, running: "Y", pageSize: 1})[0] || null
}
// the entries of a task, in their order in time
const ofTask = workEffortId => (workEffortId ? seen({workEffortId, orderByField: "fromDate", pageNoLimit: true}) : [])

;({entry, running, ofTask})
