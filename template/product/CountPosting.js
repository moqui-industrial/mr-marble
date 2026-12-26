// A submitted count on its record, Edit Physical Inventory (plan/MR-Upgrade.md §5.3; plan/ui-review-stock.md STK-11): its lines
// with what the records said, what was counted, what moved since and the variance; its review; and the posting of the variances
// approved, over Mantle's InventoryCountServices (get#Count, review#Count, post#Count), as the user. Mantle decides who may
// read, review (STOCK_COUNT_REVIEW) and post (STOCK_ADJUST) in the facility's organization and in which status; it posts each
// stock bucket in a transaction of its own and names one it could not post. Only a count waiting for review or posting
// (PIInValidation) has lines here: a physical inventory posted by hand is no count, and a completed count shows what it changed.
// CC0 plus patent grant.

// hemp: mr-marble:outline/CountStock
const COUNTS = "mantle.product.InventoryCountServices."
const L = text => ec.l10n.localize(text)
const T = (template, values) => ec.resource.expand(template, "", values)
// a refusal in the user's words, without the code before it
const plain = message => String(message ?? "").replace(/^(Error: )*([A-Z][A-Z_]+: )?/, "")

// A service call as the user in a transaction of its own: {out} or {failure}, never an error of the request
function call(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(COUNTS + name).parameters(parameters).requireNewTransaction(true).call() || {}
        return ec.message.hasError() ? {failure: ec.message.getErrorsString()} : {out}
    } catch (error) {
        return {failure: String(error?.message ?? error)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// The count of a physical inventory in review and a page of its lines, or null: {count, reviewed, lines, page (the list's page
// fields), expectedShown, financialShown, mayReview, mayPost (the user's permissions, which the services check), approved (lines a
// post takes: approved, or failed before), conflicts, posted, operationKey (one a page, so a double submit posts once)}
function reviewOf(physicalInventory, paging = {}) {
    if (physicalInventory?.statusId !== "PIInValidation") return null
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
        posted: totals.PicPosted || 0,
        operationKey: "count-post-" + ec.user.randomString(24),
        lines: Array.from(out.lines || []).map(line =>
            Object.assign({}, line, {
                stockText: [
                    line.extra ? L("Found") : null,
                    line.serialNumber ? L("Serial") + " " + line.serialNumber : null,
                    line.lotId ? L("Lot") + " " + (line.lotNumber || line.lotId) : null,
                    line.containerId ? L("Container") + " " + line.containerId : null
                ]
                    .filter(Boolean)
                    .join(" · "),
                resultText: plain(line.postMessage || line.conflictText || line.skipReasonText)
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
        T("Reviewed: ${approved} lines approved, ${conflict} in conflict, ${skipped} not counted", {
            approved: out.approvedCount,
            conflict: out.conflictCount,
            skipped: out.skippedCount
        }),
        "success"
    )
}

// The stock a result of post#Count is about, by its key: an asset, or stock found (product, location, lot)
function bucketText(key) {
    const [kind, first, locationSeqId, lotId] = String(key ?? "").split(":")
    if (kind === "asset") return T("Asset ${assetId}", {assetId: first})
    return (
        T("Found stock of ${productId}", {productId: first}) +
        (locationSeqId ? " " + L("at") + " " + locationSeqId : "") +
        (lotId ? ", " + L("Lot") + " " + lotId : "")
    )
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
        ec.message.addMessage("Nothing was posted: this count was reviewed again. Check the variances, then post", "warning")
        return
    }
    if (failure) return ec.message.addError(failure)
    const result = out.result
    if (result.postedCount)
        ec.message.addMessage(
            T(result.alreadyApplied ? "Already posted: ${posted} stock lines" : "Posted: ${posted} stock lines", {
                posted: result.postedCount
            }),
            "success"
        )
    else if (!result.failedCount) ec.message.addMessage("There was nothing to post", "warning")
    for (const row of Array.from(result.results || []))
        if (!row.ok) ec.message.addMessage(bucketText(row.key) + " " + L("not posted") + ": " + plain(row.message), "warning")
}

;({reviewOf, review, post})
