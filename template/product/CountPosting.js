// A submitted count on its record, Edit Physical Inventory (plan/MR-Upgrade.md §5.3; plan/ui-review-stock.md STK-11): its lines
// with what the records said, what was counted, what moved since and the variance; its review; its lines in conflict, resolved
// one by one or sent back together; and the posting of the variances approved, over Mantle's InventoryCountServices (get#Count,
// review#Count, resolve#CountConflict, recount#Count, post#Count), as the user. Mantle decides who may read, review and resolve
// (STOCK_COUNT_REVIEW) and post (STOCK_ADJUST) in the facility's organization and in which status; it posts each stock bucket in
// a transaction of its own and names one it could not post. Only a count waiting for review or posting (PIInValidation) has
// lines here: a physical inventory posted by hand is no count, one sent back is being counted, and a completed one shows what it
// changed.
// CC0 plus patent grant.

// hemp: mr-marble:outline/CountStock
const COUNTS = "mantle.product.InventoryCountServices."
const L = text => ec.l10n.localize(text)
const T = (template, values) => ec.resource.expand(template, "", values)
// a refusal in the user's words, without the code before it
const plain = message => String(message ?? "").replace(/^(Error: )*([A-Z][A-Z_]+: )?/, "")

// Work as the user that may be refused: {out} or {failure}, never an error of the request
function attempt(body) {
    ec.message.pushErrors()
    try {
        const out = body() || {}
        return ec.message.hasError() ? {failure: ec.message.getErrorsString()} : {out}
    } catch (error) {
        return {failure: String(error?.message ?? error)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
// A service call in a transaction of its own
const call = (name, parameters) =>
    attempt(() =>
        ec.service
            .sync()
            .name(COUNTS + name)
            .parameters(parameters)
            .requireNewTransaction(true)
            .call()
    )

// What a line's stock is known by: found stock, its serial number, lot and container
const stockText = line =>
    [
        line.extra ? L("Found") : null,
        line.serialNumber ? L("Serial") + " " + line.serialNumber : null,
        line.lotId ? L("Lot") + " " + (line.lotNumber || line.lotId) : null,
        line.containerId ? L("Container") + " " + line.containerId : null
    ]
        .filter(Boolean)
        .join(" · ")

// The count of a physical inventory in review and a page of its lines, or null: {count, reviewed, lines, page (the list's page
// fields), expectedShown, financialShown, mayReview, mayPost (the user's permissions, which the services check), approved (lines a
// post takes: approved, or failed before), conflicts, toResolve (in conflict, or failed), posted, operationKey (one a page, so a
// double submit posts once)}. A line to resolve has mayResolve and movedText, the movements since its snapshot
function reviewOf(physicalInventory, paging = {}) {
    return physicalInventory?.statusId === "PIInValidation" ? countOf(physicalInventory, paging) : null
}
// The lines of a finished count as they were counted and posted, with nothing left to do on them; null for a physical inventory
// posted by hand, which has none
function finishedOf(physicalInventory, paging = {}) {
    const count = physicalInventory?.statusId === "PIComplete" ? countOf(physicalInventory, paging) : null
    if (!count?.page.count) return null
    return Object.assign(count, {mayReview: false, toResolve: 0, lines: count.lines.map(line => Object.assign(line, {mayResolve: false}))})
}
function countOf(physicalInventory, paging) {
    const {out} = call("get#Count", {
        physicalInventoryId: physicalInventory.physicalInventoryId,
        pageIndex: paging.pageIndex,
        pageSize: paging.pageSize,
        pageNoLimit: paging.pageNoLimit
    })
    if (!out?.count) return null
    const totals = out.lineTotals || {}
    const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    return {
        count: out.count,
        reviewed: !!out.count.reviewedDateText,
        expectedShown: !!out.expectedShown,
        financialShown: !!out.financialShown,
        mayReview: access.has("STOCK_COUNT_REVIEW"),
        mayPost: access.has("STOCK_ADJUST"),
        approved: (totals.PicApproved || 0) + (totals.PicFailed || 0),
        conflicts: totals.PicConflict || 0,
        toResolve: (totals.PicConflict || 0) + (totals.PicFailed || 0),
        posted: totals.PicPosted || 0,
        operationKey: "count-post-" + ec.user.randomString(24),
        lines: Array.from(out.lines || []).map(line =>
            Object.assign({}, line, {
                stockText: stockText(line),
                resultText: plain(line.postMessage || line.conflictText || line.skipReasonText),
                mayResolve: ["PicConflict", "PicFailed"].includes(line.statusId),
                movedText: Array.from(line.movements || [])
                    .map(row => row.effectiveDateText + " " + (row.quantity > 0 ? "+" : "") + row.quantity + " " + row.source)
                    .join("; ")
            })
        ),
        page: {
            count: out.lineCount,
            index: out.linesPageIndex,
            size: out.linesPageSize,
            maxIndex: out.linesPageMaxIndex,
            low: out.linesPageRangeLow,
            high: out.linesPageRangeHigh
        }
    }
}

// Review a submitted count, again too: its lines compared with the stock as it is now
function review(p) {
    const {out, failure} = call("review#Count", {physicalInventoryId: p.physicalInventoryId})
    if (failure) return ec.message.addError(failure)
    ec.message.addMessage(
        T("Reviewed. Lines approved: ${approved}, in conflict: ${conflict}, not counted: ${skipped}", {
            approved: out.approvedCount,
            conflict: out.conflictCount,
            skipped: out.skippedCount
        }),
        "success"
    )
}

// Who comes late is told so on the page as it is now, and nothing is changed: the line was resolved, or the count sent back or
// posted, since the page was read. An error of the form would keep the old page beside it
function late(failure) {
    const why = failure?.includes("NO_CONFLICT")
        ? L("Nothing was changed: this line was resolved meanwhile")
        : failure?.includes("COUNT_NOT_IN_REVIEW") || failure?.includes("NOTHING_TO_RECOUNT")
          ? L("Nothing was changed: this count is no longer in review")
          : null
    if (why) ec.message.addMessage(why, "warning")
    return !!why
}
// Resolve a line in conflict: counted again, which sends the count back to be counted, or its counted variance carried forward
// for a reason, which Post then takes
function resolve(p) {
    if (p.resolution === "carry" && !p.varianceReasonEnumId)
        return ec.message.addValidationError(null, "varianceReasonEnumId", null, L("Give the reason for carrying the variance"))
    const {out, failure} = call("resolve#CountConflict", {
        physicalInventoryId: p.physicalInventoryId,
        physicalInventoryCountId: p.physicalInventoryCountId,
        resolution: p.resolution || "recount",
        varianceReasonEnumId: p.varianceReasonEnumId || null,
        comments: p.comments || null
    })
    if (late(failure)) return
    if (failure) return ec.message.addError(failure)
    ec.message.addMessage(
        out.resolution === "carry"
            ? L("Variance carried forward: Post corrects the stock by it")
            : L("The line goes back to be counted again: the count is in progress until it is submitted again"),
        "success"
    )
}
// Send every line in conflict back to be counted again
function recount(p) {
    const {out, failure} = call("recount#Count", {physicalInventoryId: p.physicalInventoryId})
    if (late(failure)) return
    if (failure) return ec.message.addError(failure)
    ec.message.addMessage(
        T("Lines that go back to be counted again: ${recounted}. The count is in progress until it is submitted again", {
            recounted: out.recountCount
        }),
        "success"
    )
}

// The stock a result of post#Count is about, by its key: an asset, or stock found (product, location, lot)
function bucketText(key) {
    const [kind, first, locationSeqId, lotId] = String(key ?? "").split(":")
    if (kind === "asset") return T("Asset ${assetId}", {assetId: first})
    const found = locationSeqId
        ? T("Found stock of ${productId} at ${locationSeqId}", {productId: first, locationSeqId})
        : T("Found stock of ${productId}", {productId: first})
    return found + (lotId ? ", " + L("Lot") + " " + lotId : "")
}
// Post the approved variances of the review the page showed (reviewVersion). A count reviewed again since is not an error of the
// form, which would keep the old version in it: the page comes back with the new review and says so. Each bucket Mantle could
// not post is named with its reason, and stays on the page.
function post(p) {
    const {out, failure} = call("post#Count", {
        operationKey: p.operationKey,
        physicalInventoryId: p.physicalInventoryId,
        reviewVersion: p.reviewVersion,
        effectiveDate: p.effectiveDate || null
    })
    if (failure?.includes("REVIEW_CHANGED")) {
        ec.message.addMessage(L("Nothing was posted: this count was reviewed again. Check the variances, then post"), "warning")
        return
    }
    if (failure) return ec.message.addError(failure)
    const result = out.result
    if (result.postedCount)
        ec.message.addMessage(
            T(result.alreadyApplied ? "Stock lines posted already: ${posted}" : "Stock lines posted: ${posted}", {
                posted: result.postedCount
            }),
            "success"
        )
    else if (!result.failedCount) ec.message.addMessage(L("There was nothing to post"), "warning")
    for (const row of Array.from(result.results || []))
        if (!row.ok) ec.message.addMessage(bucketText(row.key) + " " + L("not posted") + ": " + plain(row.message), "warning")
}

;({reviewOf, finishedOf, review, resolve, recount, post, attempt, call, plain, stockText, L, T})
