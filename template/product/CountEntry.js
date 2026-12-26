// Counting on a count's own page and the counts due (screen/SimpleScreens/Asset/PhysicalInventory/CountEntry.xml and
// CountsDue.xml), over Mantle's InventoryCountServices (find#DueCounts, find#Counts, create#Count, start#Count, get#Count,
// record#CountLine, submit#Count), as the user. Mantle decides who may count (STOCK_COUNT, in the facility's organization), what
// is due, what a line takes and when, and what a blind count keeps from the counter: get#Count answers no expected quantity then,
// and the page shows no more than it answers.
// CC0 plus patent grant.

// hemp: mr-marble:outline/CountStock
const {attempt, call, plain, stockText, L, T} = ec.resource.script("component://mr-marble/template/product/CountPosting.js")
const COUNT_LINE = "mantle.product.asset.PhysicalInventoryCount"
const rows = (entity, condition, limit = 50) =>
    Array.from(ec.entity.find(entity).condition(condition).useCache(false).limit(limit).list())
const mayCount = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js").has("STOCK_COUNT")
const newKey = () => "count-" + ec.user.randomString(24)
// a refusal, at the field it is about when it is about one
const refuse = (failure, field) =>
    field ? ec.message.addValidationError(null, field, null, plain(failure)) : ec.message.addError(plain(failure))
const aboutQuantity = failure => (/QUANTITY_(REQUIRED|INVALID)/.test(failure) ? "quantity" : null)

// ===== a count's lines =====
const placeText = line => (line.locationSeqId ? T("Location ${locationSeqId}", line) : L("No location"))
// a line as somebody saw it: one entered by another user since is told on saving
const stateOf = line => line.statusId + "|" + (line.countDate ? new Date(line.countDate).getTime() : "")
const entryLine = line =>
    line &&
    Object.assign({}, line, {
        placeText: [placeText(line), line.assetId ? T("Asset ${assetId}", line) : null, stockText(line)]
            .filter(Boolean)
            .join(" · "),
        unitText: line.quantityUomId
            ? ec.entity.find("moqui.basic.Uom").condition("uomId", line.quantityUomId).useCache(true).one()?.description
            : null,
        seenState: stateOf(line),
        // sent back by a reviewer: what was counted before is not here to be read
        again: line.recountNumber > 0 && line.statusId === "PicOpen",
        mayEnter: ["PicOpen", "PicCounted", "PicSkipped"].includes(line.statusId),
        resultText: line.skipReasonText || (line.counted ? line.quantityOnHand : "")
    })
// One line of a count, as get#Count answers it, by what that finds lines by
function lineById(physicalInventoryId, physicalInventoryCountId) {
    if (!physicalInventoryCountId) return null
    const [line] = rows(COUNT_LINE, {physicalInventoryId, physicalInventoryCountId})
    if (!line) return null
    const {out} = call("get#Count", {
        physicalInventoryId,
        assetId: line.assetId,
        productId: line.productId,
        locationSeqId: line.locationSeqId,
        pageNoLimit: true
    })
    return Array.from(out?.lines || []).find(row => row.physicalInventoryCountId === physicalInventoryCountId) || null
}

// The page of a count: {count, counting (it is in progress), mayCount, openCount (every line still open), placeOpen (those of the
// location chosen), line (the one to enter: the one asked for, else the open one at lineIndex, the first again after the last),
// lineIndex, saved (the line entered last), lines and page (all of them, for a line entered before), expectedShown, operationKey
// (one a page, so a double submit is one entry)}, or {failure}
function entryOf(p) {
    const {physicalInventoryId, locationSeqId} = p
    const {out, failure} = call("get#Count", {
        physicalInventoryId,
        locationSeqId,
        pageIndex: p.pageIndex,
        pageSize: p.pageSize,
        pageNoLimit: p.pageNoLimit
    })
    if (!out?.count) return {failure: plain(failure)}
    const counting = out.count.statusId === "PIInProgress"
    const openAt = index =>
        call("get#Count", {physicalInventoryId, locationSeqId, remainingOnly: true, pageIndex: index, pageSize: 1}).out
    let lineIndex = Math.max(0, Number(p.lineIndex) || 0),
        open = counting ? openAt(lineIndex) : null
    if (open?.lines?.length && lineIndex > open.linesPageMaxIndex) open = openAt((lineIndex = 0))
    const asked = counting ? lineById(physicalInventoryId, p.lineId) : null
    return {
        count: out.count,
        counting,
        mayCount: mayCount(),
        expectedShown: !!out.expectedShown,
        lineCount: out.lineCount,
        openCount: out.lineTotals?.PicOpen || 0,
        placeOpen: open?.lines?.length ? open.linesPageMaxIndex + 1 : 0,
        line: entryLine(asked || open?.lines?.[0] || null),
        chosen: !!asked,
        lineIndex,
        saved: counting ? entryLine(lineById(physicalInventoryId, p.savedId)) : null,
        operationKey: newKey(),
        lines: Array.from(out.lines || []).map(entryLine),
        page: {
            count: locationSeqId
                ? ec.entity.find(COUNT_LINE).condition({physicalInventoryId, locationSeqId}).count()
                : out.lineCount,
            index: out.linesPageIndex,
            size: out.linesPageSize,
            maxIndex: out.linesPageMaxIndex,
            low: out.linesPageRangeLow,
            high: out.linesPageRangeHigh
        }
    }
}

// ===== a scan =====
// What a scanned or typed code is in a count: its lines of that asset (its id or serial number), container or product, at the
// location chosen before when there is one; a location of its facility, whose lines are then counted; or, with none of these, the
// product as stock found. What the code names is Mantle's get#ScannedIdGeneral, as in the handheld screens
function matchesOf(p) {
    const code = String(p.scanText ?? "").trim()
    const count = code ? call("get#Count", {physicalInventoryId: p.physicalInventoryId, pageSize: 1}).out?.count : null
    if (!count) return []
    const {physicalInventoryId, facilityId} = count
    const found =
        attempt(() =>
            ec.service
                .sync()
                .name("mantle.facility.FacilityServices.get#ScannedIdGeneral")
                .parameters({facilityId, scanId: code})
                .call()
        ).out || {}
    const given = values => Array.from(new Set(values.filter(Boolean)))
    const assetIds = given([
        found.assetId,
        ...rows("mantle.product.asset.Asset", {serialNumber: code, facilityId}).map(asset => asset.assetId)
    ])
    const productIds = given(
        (found.productId ? [found] : Array.from(found.ambiguityList || [])).flatMap(row => [
            row.productId,
            row.matchedProductId,
            row.packProductId
        ])
    )
    const at = p.locationSeqId ? {locationSeqId: p.locationSeqId} : {}
    const linesOf = (field, values) =>
        values.flatMap(value => rows(COUNT_LINE, Object.assign({physicalInventoryId, [field]: value}, at)))
    const lines = new Map(
        [
            ...linesOf("assetId", assetIds),
            ...linesOf("containerId", given([found.containerId])),
            ...linesOf("productId", productIds)
        ].map(line => [line.physicalInventoryCountId, line])
    )
    const matches = Array.from(lines.keys()).map(id => {
        const line = entryLine(lineById(physicalInventoryId, id))
        return {identityType: "line", id, label: line.productName, detail: line.placeText}
    })
    if (found.locationSeqId)
        matches.unshift({identityType: "location", id: found.locationSeqId, label: placeText(found), detail: count.facilityName})
    if (matches.length) return matches
    return productIds.slice(0, 1).map(id => ({
        identityType: "found",
        id,
        label: L("Found stock"),
        detail: ec.entity.find("mantle.product.Product").condition("productId", id).useCache(true).one()?.productName || id
    }))
}
// Where the page goes for a scan, by the fields it posts, whose id is looked at again there
function goTo(type, id) {
    const to = {
        line: {lineId: id},
        location: {locationSeqId: id, lineIndex: 0},
        found: {foundProductId: id, _openDialog: "FoundStockDialog"}
    }[type]
    if (!to) return false
    ec.context.putAll(Object.assign({lineId: null, savedId: null}, to))
    return true
}
function scanned(p) {
    if (goTo(p.scanCode_type, p.scanCode)) return
    // a client that posts the text alone (no JavaScript, or the terminal's own text)
    const [match] = matchesOf(Object.assign({}, p, {scanText: p.scanCode_scanText || p.scanCode}))
    if (!match || !goTo(match.identityType, match.id)) refuse(L("Nothing in this count has that code"))
}

// ===== entering =====
// Enter a line: the number counted, or why it is not counted. The page then goes to the next open line, and shows this one as
// entered last, to be corrected. An entry of somebody else's since the page was read is replaced, as Mantle takes it, and told
function enter(p, values) {
    const before = rows(COUNT_LINE, {
        physicalInventoryId: p.physicalInventoryId,
        physicalInventoryCountId: p.physicalInventoryCountId
    })[0]
    const {out, failure} = call(
        "record#CountLine",
        Object.assign(
            {
                physicalInventoryId: p.physicalInventoryId,
                physicalInventoryCountId: p.physicalInventoryCountId,
                operationKey: p.operationKey
            },
            values
        )
    )
    if (failure) return refuse(failure, aboutQuantity(failure))
    if (p.seenState && stateOf(before) !== p.seenState && before.countedByUserId && before.countedByUserId !== ec.user.userId)
        ec.message.addMessage("Somebody else had entered this line meanwhile: your entry replaces theirs", "warning")
    ec.context.putAll({lineId: null, savedId: out.physicalInventoryCountId})
}
function record(p) {
    const quantity = String(p.quantity ?? "").trim()
    // a scanner types its code where the cursor is: a barcode in the number's field finds its line, and is not a count
    if (/^\d{8,}$/.test(quantity)) {
        const [match] = matchesOf(Object.assign({}, p, {scanText: quantity}))
        if (match && goTo(match.identityType, match.id))
            return ec.message.addMessage("That was read as a scan, not as a quantity: nothing was entered", "warning")
    }
    if (quantity && !Number.isFinite(Number(quantity))) return refuse(L("Enter the quantity counted as a number"), "quantity")
    enter(p, {quantity})
}
function skip(p) {
    if (!p.skipReasonEnumId) return refuse(L("Give the reason why it is not counted"), "skipReasonEnumId")
    enter(p, {skipReasonEnumId: p.skipReasonEnumId, comments: p.comments || null})
}
// Stock found that is no line of the count. Stock that is one is entered on its line: the page goes there
function addFound(p) {
    const values = {
        physicalInventoryId: p.physicalInventoryId,
        productId: p.productId,
        locationSeqId: p.foundLocationSeqId || null,
        lotId: p.lotId || null
    }
    const {out, failure} = call(
        "record#CountLine",
        Object.assign({quantity: p.quantity, comments: p.comments || null, operationKey: p.operationKey}, values)
    )
    if (failure?.includes("LINE_EXISTS")) {
        const line = rows(COUNT_LINE, values).find(row => row.isExtra !== "Y")
        if (line && goTo("line", line.physicalInventoryCountId))
            return ec.message.addMessage("This stock is a line of the count: enter it here", "warning")
    }
    if (failure) return refuse(failure, aboutQuantity(failure))
    ec.context.putAll({lineId: null, savedId: out.physicalInventoryCountId})
}
function submit(p) {
    const {failure} = call("submit#Count", {physicalInventoryId: p.physicalInventoryId})
    if (failure) return refuse(failure)
    ec.message.addMessage(T("Count ${physicalInventoryId} is submitted for review", p), "success")
}
function start(p) {
    const {failure} = call("start#Count", {physicalInventoryId: p.physicalInventoryId})
    if (failure) refuse(failure)
}

// ===== the counts due =====
const kinds = {
    periodic: "Count every few days",
    annual: "Annual count",
    zero: "Stock reached zero",
    request: "Count requested",
    shortPick: "Short pick recount"
}
const itemText = row =>
    [
        row.locationSeqId ? placeText(row) : null,
        row.productName,
        row.locationSeqId || row.productId ? null : T("Count ${physicalInventoryId}", row)
    ]
        .filter(Boolean)
        .join(" · ")
// The open count of each due row, or null: the one Mantle names, or the one of its product, which find#DueCounts does not mark
function openCountsOf(facilityIds) {
    const open = facilityIds.length
        ? Array.from(
              ec.entity
                  .find("mantle.product.asset.PhysicalInventoryAndCount")
                  .condition("facilityId", "in", facilityIds)
                  .condition("statusId", "in", ["PIInPlanning", "PIInProgress", "PIInValidation"])
                  .useCache(false)
                  .limit(500)
                  .list()
          )
        : []
    return row =>
        open.find(count =>
            row.openPhysicalInventoryId
                ? count.physicalInventoryId === row.openPhysicalInventoryId
                : row.itemType === "product" && count.facilityId === row.facilityId && count.scopeProductId === row.productId
        ) || null
}
// A page of the counts due in a facility, or in the user's facilities, each with its open count when there is one, and the counts
// in progress there: {due, dueCount, truncated, page, inProgress, mayCount}, or {failure}
function dueOf(p) {
    const {out, failure} = call("find#DueCounts", {facilityId: p.facilityId, pageIndex: p.pageIndex, pageSize: p.pageSize || 20})
    if (!out) return {failure: plain(failure)}
    const progress = call("find#Counts", {facilityId: p.facilityId, statusId: "PIInProgress", pageSize: 100}).out || {}
    const due = Array.from(out.dueRows || [])
    const openOf = openCountsOf(Array.from(new Set(due.map(row => row.facilityId))))
    return {
        mayCount: mayCount(),
        dueCount: out.dueCount,
        truncated: !!out.truncated,
        due: due.map(row => {
            const open = openOf(row)
            return Object.assign({}, row, {
                itemText: itemText(row),
                kindText: L(kinds[row.kind] || row.kind),
                dueText: row.nextDate + (row.overdue ? " " + L("overdue") : ""),
                openId: open?.physicalInventoryId || null,
                openStatusId: open?.statusId || null
            })
        }),
        page: {
            count: out.dueCount,
            index: out.dueRowsPageIndex,
            size: out.dueRowsPageSize,
            maxIndex: out.dueRowsPageMaxIndex,
            low: out.dueRowsPageRangeLow,
            high: out.dueRowsPageRangeHigh
        },
        inProgress: Array.from(progress.counts || []).map(count =>
            Object.assign({}, count, {
                progressText: T("${countedCount} of ${lineCount}", count),
                placeText: [
                    count.scope?.scopeLocationSeqId ? placeText({locationSeqId: count.scope.scopeLocationSeqId}) : null,
                    count.scope?.scopeProductId
                        ? ec.entity
                              .find("mantle.product.Product")
                              .condition("productId", count.scope.scopeProductId)
                              .useCache(true)
                              .one()?.productName
                        : null
                ]
                    .filter(Boolean)
                    .join(" · ")
            })
        )
    }
}
// Start what is due: a planned count is started; for a location or a product a count is made as find#DueCounts says it is due (its
// mode, blind or not, for whom), read again here, and started with it. One already open there is gone on with
function startDue(p) {
    const read = pageIndex => call("find#DueCounts", {facilityId: p.facilityId, pageIndex, pageSize: 100}).out
    const same = row =>
        ["itemType", "locationSeqId", "productId", "countScheduleId"].every(name => (row[name] || "") === (p[name] || "")) &&
        (row.itemType !== "count" || row.physicalInventoryId === p.physicalInventoryId)
    let row = null
    for (let pageIndex = 0, page = null; !row && (!page || pageIndex <= page.dueRowsPageMaxIndex); pageIndex++) {
        page = read(pageIndex)
        if (!page) break
        row = Array.from(page.dueRows || []).find(same)
    }
    if (!row) return refuse(L("This count is no longer due"))
    // the whole count, not the location the row named
    const opened = ({physicalInventoryId}) => ec.context.putAll({physicalInventoryId, locationSeqId: null})
    const open = openCountsOf([row.facilityId])(row)
    if (open) {
        if (open.statusId === "PIInPlanning") start(open)
        return opened(open)
    }
    // both or none: a count that cannot start is not left in planning
    const {out, failure} = attempt(() =>
        ec.transaction.runRequireNew(null, "Error starting a count", () => {
            const run = (name, parameters) => {
                const answer = ec.service
                    .sync()
                    .name("mantle.product.InventoryCountServices." + name)
                    .parameters(parameters)
                    .call()
                if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
                return answer
            }
            const {physicalInventoryId} = run("create#Count", {
                facilityId: row.facilityId,
                scopeLocationSeqId: row.locationSeqId,
                scopeProductId: row.productId,
                countModeEnumId: row.countModeEnumId,
                blindIndicator: row.blindIndicator,
                assigneePartyId: row.assigneePartyId,
                countScheduleId: row.countScheduleId,
                plannedDate: ec.user.nowTimestamp
            })
            run("start#Count", {physicalInventoryId})
            return {physicalInventoryId}
        })
    )
    if (failure) return refuse(failure)
    opened(out)
}

;({entryOf, matchesOf, scanned, record, skip, addFound, submit, start, dueOf, startDue})
