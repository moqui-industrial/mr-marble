// Whether the user may open a part of Marble, for a screen that links another area's screen and shows the link, or a
// heading or separator beside it, only to a user who may follow it (the home's flow map, the HR dashboard's Employees).
// The screens are under the app's grants, which are inheritable for every group, so the area is asked of the user's own
// grants (isPermittedOwn: its artifact group, SimpleScreens<Area>, granted on the area's screen and inherited by the screens
// under it); the whole app is open to the groups granted all of it (MarbleErpAll: full access, its deprecated twin, ADMIN).
const WHOLE_APP = ["ADMIN", "MarbleErpFull", "MarbleErpAdmin"]

function wholeApp() {
    return WHOLE_APP.some(group => ec.user.isInGroup(group))
}
// Whether the user may open the screen at location.
function opens(location) {
    return wholeApp() || ec.artifactExecution.isPermittedOwn(location, "AT_XML_SCREEN", "view")
}
// Whether the user may open the area (Party, HumanRes) and the screens under it.
function area(name) {
    return opens("component://mr-marble/screen/SimpleScreens/" + name + ".xml")
}
// Whether the user may read the sales summaries (Mantle's SalesReportServices, for one with no store named): Accounting's
// readers and the holders of the sales reports (plan/impl-access.md).
function salesReports() {
    const access = ec.resource.script("component://mr-mantle/service/mantle/product/ProductAccess.js")
    return access.has("ACCOUNTING_VIEW") || access.has("SALES_REPORT_VIEW")
}
// Whether the user may read what products cost, and the margins that tell it, for a report whose other columns are for more users.
function productCosts() {
    return ec.resource.script("component://mr-mantle/service/mantle/product/ProductAccess.js").has("PRODUCT_COST_VIEW")
}
// Whether the user may give a cost by hand for stock received (Mantle's rule, StockScope.requireCostRead). An administrator may,
// with no grant of the permission itself: ask it here, never hasPermission alone.
function givesCosts() {
    return ec.resource.script("component://mr-mantle/service/mantle/product/ProductAccess.js").has("ACCOUNTING_VIEW")
}

;({wholeApp, opens, area, salesReports, productCosts, givesCosts})
