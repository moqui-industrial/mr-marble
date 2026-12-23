// The expiry filters of Find Asset and Lots (plan/MR-Upgrade.md §6.8 C, plan/impl-r3-stock.md), as conditions on their finds
// and on the counts of their queues (data/ZmeMarbleListPresetsWorkData.xml MARBLE_AST_EXPIRED, MARBLE_LOT_EXPIRED and their
// Expiring twins):
// - expired: a date before today in the user's zone;
// - near: none expired and one within the next NEAR_DAYS days (30, as Mantle's lot screens in BOSS name it);
// - none: no date at all.
// A lot's date is its expiration date; an asset's are its own expected end of life and its lot's expiration date
// (AssetFindView's expirationDate), the earlier counting, as Mantle's get#AssetExpiry reads them. An asset's queues count only
// stock on hand. Marble's own entity finds, no service. CC0 plus patent grant.

// hemp: mr-marble:outline/FindStock mr-marble:outline/LotsAndPools
const cf = ec.entity.conditionFactory
// a date field's calendar day, as Mantle reads it (EntityLib.calendarDateText)
const calendarDay = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js").calendarDateText
const NEAR_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

// today and the last day of the near window, as calendar days in the user's zone
function days() {
    const today = ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")
    const horizon = calendarDay(Date.parse(today + "T00:00:00Z") + NEAR_DAYS * DAY)
    return {today, horizon}
}
const before = (field, day) => cf.makeCondition(field, "less", day)
const notBefore = (field, day) =>
    cf.makeCondition([cf.makeCondition(field, "is-null", null), cf.makeCondition(field, "greater-equals", day)], "or")
const within = (field, day) => cf.makeCondition(field, "less-equals", day)
const none = field => cf.makeCondition(field, "is-null", null)

// The condition of an expiry filter over the date fields, or null for no filter
function condition(expiry, fields) {
    const filter = String(expiry ?? "").trim()
    if (!filter) return null
    const {today, horizon} = days()
    if (filter === "expired")
        return cf.makeCondition(
            fields.map(field => before(field, today)),
            "or"
        )
    if (filter === "near")
        return cf.makeCondition(
            [
                cf.makeCondition(
                    fields.map(field => notBefore(field, today)),
                    "and"
                ),
                cf.makeCondition(
                    fields.map(field => within(field, horizon)),
                    "or"
                )
            ],
            "and"
        )
    if (filter === "none") return cf.makeCondition(fields.map(none), "and")
    throw new Error("Unknown expiry filter " + filter)
}

// The lots a user may correct and scrap, as Mantle's lotScope reads them: a lot with stock the user finds (the screen's
// asset filter, MARBLE_USER_ORG: their organizations' stock or stock in their facilities), or with no stock at all yet. With
// onlyOnHand (the queues) only lots with stock on hand the user finds. The lots of the user's stock are read as the user.
const NO_ASSET_SQL = "NOT EXISTS (SELECT 1 FROM ASSET LOT_ASSET WHERE LOT_ASSET.LOT_ID = LOT.LOT_ID)"
function lotScope(onlyOnHand) {
    let assets = ec.entity.find("mantle.product.asset.Asset").condition("lotId", "is-not-null", null)
    if (onlyOnHand) assets = assets.condition("quantityOnHandTotal", "greater", 0)
    const lotIds = Array.from(assets.selectField("lotId").distinct(true).list()).map(row => row.lotId)
    const mine = lotIds.length ? cf.makeCondition("lotId", "in", lotIds) : null
    if (onlyOnHand) return mine || cf.makeCondition("lotId", "is-null", null)
    const none = cf.makeConditionWhere(NO_ASSET_SQL)
    return mine ? cf.makeCondition([mine, none], "or") : none
}
// a lot list's condition: the user's lots, and the expiry filter; an expiry filter (the queues) only lots with stock on hand
function lotCondition(expiry) {
    const filter = condition(expiry, ["expirationDate"])
    return filter ? cf.makeCondition([filter, lotScope(true)], "and") : lotScope(false)
}
// an asset's: its own end of life and its lot's expiry; the queues (onlyOnHand) only stock on hand
function assetCondition(expiry, onlyOnHand) {
    const parts = [condition(expiry, ["expectedEndOfLife", "expirationDate"])]
    if (onlyOnHand === "true" || onlyOnHand === true) parts.push(cf.makeCondition("quantityOnHandTotal", "greater", 0))
    const given = parts.filter(part => part != null)
    return given.length ? cf.makeCondition(given, "and") : null
}

// The expiry of one row for a list cell: {text, state} with state expired, near or ok; none without a date
function label(dates) {
    const given = dates
        .filter(day => day != null && day !== "")
        .map(day => calendarDay(day))
        .sort()
    if (!given.length) return {text: "", state: "none"}
    const {today, horizon} = days()
    const first = given[0]
    const state = first < today ? "expired" : first <= horizon ? "near" : "ok"
    return {text: first + (state === "expired" ? " expired" : state === "near" ? " soon" : ""), state}
}

;({NEAR_DAYS, condition, lotScope, lotCondition, assetCondition, label})
