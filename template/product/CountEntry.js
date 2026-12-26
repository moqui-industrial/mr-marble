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
// a quantity as the user writes one, with no separators between the thousands
const numberText = quantity => (quantity == null ? "" : ec.l10n.format(toDecimal(quantity), "0.######"))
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
        recordsText: numberText(line.snapshotQuantity),
        resultText: line.skipReasonText || (line.counted ? numberText(line.quantityOnHand) : "")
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
// The most matches a scan offers, as many as the framework's scan field takes
const mostMatches = 50
const inCount = (physicalInventoryId, field, value) =>
    !!value && rows(COUNT_LINE, {physicalInventoryId, [field]: value}, 1).length > 0
// Whether a code is the asset or the container of a line of the count
const isOwnCode = (physicalInventoryId, code) =>
    inCount(physicalInventoryId, "assetId", code) || inCount(physicalInventoryId, "containerId", code)
// What a code names, by Mantle's get#ScannedIdGeneral as in the handheld screens: in a transaction of its own, so a user who may not
// look products up still finds the count's own lines, and without its messages, which are about its search and not about this page;
// {failed} when it was refused, and says nothing about the code
function named(facilityId, code) {
    const told = Array.from(ec.message.messageInfos || []),
        publicTold = Array.from(ec.message.publicMessages || [])
    ec.message.pushErrors()
    const {out} = attempt(() =>
        ec.service
            .sync()
            .name("mantle.facility.FacilityServices.get#ScannedIdGeneral")
            .parameters({facilityId, scanId: code})
            .requireNewTransaction(true)
            .call()
    )
    ec.message.clearAll()
    ec.message.popErrors()
    for (const {message, typeString} of told)
        if (publicTold.includes(message)) ec.message.addPublic(message, typeString)
        else ec.message.addMessage(message, typeString)
    return out || {failed: true}
}
// What a scanned or typed code is in a count: its lines of that asset (its id or serial number) or container, wherever they are; a
// location of its facility, whose lines are then counted; its lines of that product, at the location chosen before when there is
// one; or, with none of these, the product as stock found. A line still open comes before one that is not, and when there are more
// than a list can show the last entry says how many
const matchesOf = p => lookUp(p).matches
// {matches, failed}: failed when products could not be looked up, so no match does not say that it is no code
function lookUp(p) {
    const code = String(p.scanText ?? "").trim()
    const count = code ? call("get#Count", {physicalInventoryId: p.physicalInventoryId, pageSize: 1}).out?.count : null
    if (!count) return {matches: []}
    const {physicalInventoryId, facilityId} = count
    const found = named(facilityId, code)
    const held = (field, values) => Array.from(new Set(values)).filter(value => inCount(physicalInventoryId, field, value))
    const productIds = Array.from(
        new Set(
            (found.productId ? [found] : Array.from(found.ambiguityList || []))
                .flatMap(row => [row.productId, row.matchedProductId, row.packProductId])
                .filter(Boolean)
        )
    )
    const linesOf = filter =>
        Array.from(call("get#Count", Object.assign({physicalInventoryId, pageNoLimit: true}, filter)).out?.lines || [])
    const openFirst = lines => [
        ...lines.filter(line => line.statusId === "PicOpen"),
        ...lines.filter(line => line.statusId !== "PicOpen")
    ]
    const serials = rows("mantle.product.asset.Asset", {serialNumber: code, facilityId}).map(asset => asset.assetId)
    const own = openFirst([
        ...held("assetId", [code, found.assetId, ...serials]).flatMap(assetId => linesOf({assetId})),
        ...held("containerId", [code, found.containerId]).flatMap(containerId =>
            Array.from(new Set(rows(COUNT_LINE, {physicalInventoryId, containerId}, 500).map(line => line.productId)))
                .flatMap(productId => linesOf({productId}))
                .filter(line => line.containerId === containerId)
        )
    ])
    const ofProduct = openFirst(
        held("productId", [code, ...productIds]).flatMap(productId => linesOf({productId, locationSeqId: p.locationSeqId}))
    )
    const asMatch = line => {
        const {physicalInventoryCountId: id, productName, placeText: detail} = entryLine(line)
        return {identityType: "line", id, label: productName, detail}
    }
    const [location] = rows("mantle.facility.FacilityLocation", {facilityId, locationSeqId: code}, 1)
    const lines = [...new Map([...own, ...ofProduct].map(line => [line.physicalInventoryCountId, line])).values()]
    const room = mostMatches - (location ? 1 : 0)
    const matches = (lines.length > room ? lines.slice(0, room - 1) : lines).map(asMatch)
    if (lines.length > room)
        matches.push({
            identityType: "more",
            id: "more",
            label: T("And ${more} more", {more: lines.length - matches.length}),
            detail: L("Scan the location or the asset to find its line")
        })
    // after the lines of an asset or a container of that code, before those of a product
    if (location)
        matches.splice(new Set(own.map(line => line.physicalInventoryCountId)).size, 0, {
            identityType: "location",
            id: location.locationSeqId,
            label: placeText(location),
            detail: count.facilityName
        })
    if (matches.length) return {matches}
    const stockFound = productIds.slice(0, 1).map(id => ({
        identityType: "found",
        id,
        label: L("Found stock"),
        detail: ec.entity.find("mantle.product.Product").condition("productId", id).useCache(true).one()?.productName || id
    }))
    return {matches: stockFound, failed: !!found.failed}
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
    if (p.scanCode_type === "more") return refuse(L("Scan the location or the asset to find its line"))
    // a client that posts the text alone (no JavaScript, or the terminal's own text)
    const [match] = matchesOf(Object.assign({}, p, {scanText: p.scanCode_scanText || p.scanCode}))
    if (!match || !goTo(match.identityType, match.id)) refuse(L("Nothing in this count has that code"))
}

// ===== entering =====
// The quantity that a text says, as {quantity}, {match, code} for one that is a scan, or {refusal}. A scanner types
// its code where the cursor is, so what is no number is looked up as a code, and so is a whole number of 8 digits or more (a barcode),
// or of 6 or 7 that is the asset or the container of a line of this count (Mantle's ids start at 100000); written with a decimal it
// is a quantity. A number is read as the user's locale writes one, and never with separators between the thousands: 1,5 is no 15
function quantityOf(p) {
    const text = String(p.quantity ?? "").trim()
    if (!text) return {quantity: ""}
    const sign = ec.l10n.format(toDecimal("1.5"), "0.0").charAt(1)
    const isNumber = /^-?(\d+(\.\d+)?|\.\d+)$/
    // 2.5, as a phone with no comma key writes it, is that number in every locale; 1.234 may be thousands where a comma is the sign
    const plain = isNumber.test(text) && (sign === "." || !/^-?\d{1,3}(\.\d{3})+$/.test(text))
    const local = sign !== "." && !text.includes(".") && isNumber.test(text.replace(sign, ".")) ? text.replace(sign, ".") : null
    const quantity = plain ? text : local
    const mayBeCode =
        quantity == null || /^\d{8,}$/.test(text) || (/^\d{6,7}$/.test(text) && isOwnCode(p.physicalInventoryId, text))
    const {matches, failed} = mayBeCode ? lookUp(Object.assign({}, p, {scanText: text})) : {matches: []}
    const asQuantity = quantity == null ? null : text + sign + "0"
    if (matches.length) return {match: matches[0], code: text, asQuantity}
    if (failed && asQuantity)
        return {
            refusal: T(
                "${code} may be a scan, and its product could not be looked up. To enter it as a quantity, write ${asQuantity}",
                {
                    code: text,
                    asQuantity
                }
            )
        }
    // a decimal, as the text would be read by the locale once more
    if (quantity != null) return {quantity: toDecimal(quantity)}
    return {
        refusal: /^[-\d.,\s]+$/.test(text)
            ? T("Write the quantity without separators between the thousands, and its decimals as in ${example}", {
                  example: "1" + sign + "5"
              })
            : T("${code} is not a number, and nothing in this count has that code", {code: text})
    }
}
const readAsScan = ({code, asQuantity}) =>
    asQuantity
        ? T("${code} was read as a scan: nothing was entered. To enter it as a quantity, write ${asQuantity}", {code, asQuantity})
        : T("${code} was read as a scan: nothing was entered", {code})
// An entry of somebody else's since the page was read is replaced, as Mantle takes it, and told
const tellReplaced = before => {
    if (before?.countedByUserId && before.countedByUserId !== ec.user.userId)
        ec.message.addMessage("Somebody else had entered this line meanwhile: your entry replaces theirs", "warning")
}
// Enter a line: the number counted, or why it is not counted. The page then goes to the next open line, and shows this one as
// entered last, to be corrected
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
    if (p.seenState && stateOf(before) !== p.seenState) tellReplaced(before)
    ec.context.putAll({lineId: null, savedId: out.physicalInventoryCountId})
}
function record(p) {
    const read = quantityOf(p)
    if (read.refusal) return refuse(read.refusal, "quantity")
    if (read.match && goTo(read.match.identityType, read.match.id)) return ec.message.addMessage(readAsScan(read), "warning")
    enter(p, {quantity: read.quantity})
}
function skip(p) {
    if (!p.skipReasonEnumId) return refuse(L("Give the reason why it is not counted"), "skipReasonEnumId")
    enter(p, {skipReasonEnumId: p.skipReasonEnumId, comments: p.comments || null})
}
// Stock found that is no line of the count. Stock that is one is entered on its line: the page goes there. Mantle keeps one line for
// what was found of a product, location and lot, so an entry of somebody else's is replaced here too
function addFound(p) {
    const values = {
        physicalInventoryId: p.physicalInventoryId,
        productId: p.productId,
        locationSeqId: p.foundLocationSeqId || null,
        lotId: p.lotId || null
    }
    const read = quantityOf(p)
    if (read.refusal || read.match) return refuse(read.refusal || readAsScan(read), "quantity")
    const lines = p.productId ? rows(COUNT_LINE, values) : []
    const {out, failure} = call(
        "record#CountLine",
        Object.assign({quantity: read.quantity, comments: p.comments || null, operationKey: p.operationKey}, values)
    )
    if (failure?.includes("LINE_EXISTS")) {
        const line = lines.find(row => row.isExtra !== "Y")
        if (line && goTo("line", line.physicalInventoryCountId))
            return ec.message.addMessage("This stock is a line of the count: enter it here", "warning")
    }
    if (failure) return refuse(failure, aboutQuantity(failure))
    tellReplaced(lines.find(row => row.isExtra === "Y"))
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
// The open count that Mantle names for each due row, or null
function openCountsOf(dueRows) {
    const ids = [...new Set(dueRows.map(row => row.openPhysicalInventoryId).filter(Boolean))]
    const open = ids.length
        ? Array.from(
              ec.entity
                  .find("mantle.product.asset.PhysicalInventoryAndCount")
                  .condition("physicalInventoryId", "in", ids)
                  .useCache(false)
                  .list()
          )
        : []
    return row => open.find(count => count.physicalInventoryId === row.openPhysicalInventoryId) || null
}
// A page of the counts due in a facility, or in the user's facilities, each with its open count when there is one, and the counts
// in progress there: {due, dueCount, truncated, page, inProgress, mayCount}, or {failure}
function dueOf(p) {
    const {out, failure} = call("find#DueCounts", {facilityId: p.facilityId, pageIndex: p.pageIndex, pageSize: p.pageSize || 20})
    if (!out) return {failure: plain(failure)}
    const progress = call("find#Counts", {facilityId: p.facilityId, statusId: "PIInProgress", pageSize: 100}).out || {}
    const due = Array.from(out.dueRows || [])
    const openOf = openCountsOf(due)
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
    const {out: dueNow} = call("find#DueCounts", {
        facilityId: p.facilityId,
        locationSeqId: p.locationSeqId,
        productId: p.productId,
        physicalInventoryId: p.physicalInventoryId,
        pageSize: 100
    })
    const row = Array.from(dueNow?.dueRows || []).find(
        found =>
            ["itemType", "locationSeqId", "productId", "countScheduleId"].every(name => (found[name] || "") === (p[name] || "")) &&
            (found.itemType !== "count" || found.physicalInventoryId === p.physicalInventoryId)
    )
    if (!row) return refuse(L("This count is no longer due"))
    // the whole count, not the location the row named
    const opened = ({physicalInventoryId}) => ec.context.putAll({physicalInventoryId, locationSeqId: null})
    const open = openCountsOf([row])(row)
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
            const {physicalInventoryId, existing} = run("create#Count", {
                facilityId: row.facilityId,
                scopeLocationSeqId: row.locationSeqId,
                scopeProductId: row.productId,
                countModeEnumId: row.countModeEnumId,
                blindIndicator: row.blindIndicator,
                assigneePartyId: row.assigneePartyId,
                countScheduleId: row.countScheduleId,
                plannedDate: ec.user.nowTimestamp,
                unlessOpen: true
            })
            if (!existing) run("start#Count", {physicalInventoryId})
            return {physicalInventoryId}
        })
    )
    if (failure) return refuse(failure)
    opened(out)
}

;({entryOf, matchesOf, scanned, record, skip, addFound, submit, start, dueOf, startDue})
