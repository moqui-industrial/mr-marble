/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */

// Marble's record codes (plan/MR-Upgrade.md §5.2, docs/Codes-and-Keys.md): the palette source of marble.xml,
// marble.ShellServices.search#RecordCodes. What is typed is a two-letter code and a value, or a bare id:
//
//   so 100000   the sales order 100000 (by id, display id or external id), then the find for the text
//   so          the find of sales orders
//   so acme     the sales orders of each customer whose name has "acme", then the find by the text
//   100000      every record with that id, through mantle.GeneralServices.lookup#ById (as Quick Search)
//
// Every find runs as the user, under marble.xml with its authorization and entity filters (the organization filters
// of the Marble groups), and a kind is answered only when the user may open its area of the app (Order, Accounting,
// ...): a record of another organization, or of an area the user is not given, is no row.

const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
const BASE = "/qapps/marble/"
const AREA = area => "component://mr-marble/screen/SimpleScreens/" + area + ".xml"
const QUICK_SEARCH = "component://mr-marble/screen/SimpleScreens/QuickSearch.xml"

const CUSTOMER_ROLES = ["Customer", "CustomerBillTo", "CustomerShipTo"]
const SUPPLIER_ROLES = ["Supplier", "Vendor", "VendorBillFrom"]

// Each code: its area (the screen the user must be granted), the record's entity, the fields an id is looked up by,
// the record screen and its id parameter, the find and its own parameters, the find's text parameter (with contains and
// ignore case unless textOp is false, for a find backed by the search index), the name field records match by, and
// partyParams: the find's party parameters that a party found by its name fills (the first whose roles the party has).
const CODES = {
    so: {
        area: "Order",
        label: "Sales order",
        plural: "Sales orders",
        icon: "sym_o_sell",
        entity: "mantle.order.OrderHeader",
        ids: ["orderId", "displayId", "externalId"],
        record: "Order/OrderDetail",
        param: "orderId",
        find: "Order/FindOrder",
        findParams: {orderType: "Sales"},
        text: "orderName",
        partyParams: [{param: "customerPartyId", roles: CUSTOMER_ROLES}],
        visible: "order",
        kindOf: orderKind,
        kind: "sales"
    },
    po: {
        area: "Order",
        label: "Purchase order",
        plural: "Purchase orders",
        icon: "sym_o_shopping_cart",
        entity: "mantle.order.OrderHeader",
        ids: ["orderId", "displayId", "externalId"],
        record: "Order/OrderDetail",
        param: "orderId",
        find: "Order/FindOrder",
        findParams: {orderType: "Purchase"},
        text: "orderName",
        partyParams: [{param: "vendorPartyId", roles: SUPPLIER_ROLES}],
        visible: "order",
        kindOf: orderKind,
        kind: "purchase"
    },
    iv: {
        area: "Accounting",
        label: "Invoice",
        plural: "Invoices",
        icon: "sym_o_request_quote",
        entity: "mantle.account.invoice.Invoice",
        ids: ["invoiceId"],
        record: "Accounting/Invoice/EditInvoice",
        param: "invoiceId",
        find: "Accounting/Invoice/FindInvoice",
        text: "referenceNumber",
        partyParams: [
            {param: "toPartyId", roles: CUSTOMER_ROLES},
            {param: "fromPartyId", roles: SUPPLIER_ROLES}
        ]
    },
    py: {
        area: "Accounting",
        label: "Payment",
        plural: "Payments",
        icon: "sym_o_payments",
        entity: "mantle.account.payment.Payment",
        ids: ["paymentId", "paymentRefNum"],
        record: "Accounting/Payment/EditPayment",
        param: "paymentId",
        find: "Accounting/Payment/FindPayment",
        text: "paymentRefNum",
        partyParams: [
            {param: "fromPartyId", roles: CUSTOMER_ROLES},
            {param: "toPartyId", roles: SUPPLIER_ROLES}
        ]
    },
    sh: {
        area: "Shipment",
        label: "Shipment",
        plural: "Shipments",
        icon: "sym_o_local_shipping",
        entity: "mantle.shipment.Shipment",
        ids: ["shipmentId"],
        record: "Shipment/ShipmentDetail",
        param: "shipmentId",
        find: "Shipment/FindShipment",
        text: "shipmentId"
    },
    pk: {
        area: "Shipping",
        label: "Picklist",
        plural: "Picklists",
        icon: "sym_o_checklist",
        entity: "mantle.work.effort.WorkEffort",
        ids: ["workEffortId"],
        where: {purposeEnumId: "WepShipmentShip"},
        name: "workEffortName",
        record: "Shipping/Picklist/PicklistDetail",
        param: "workEffortId",
        find: "Shipping/Picklist/FindPicklist",
        text: "workEffortId"
    },
    rt: {
        area: "Return",
        label: "Return",
        plural: "Returns",
        icon: "sym_o_assignment_return",
        entity: "mantle.order.return.ReturnHeader",
        ids: ["returnId", "displayId", "externalId"],
        record: "Return/EditReturn",
        param: "returnId",
        find: "Return/FindReturn",
        text: "returnId"
    },
    pr: {
        area: "Catalog",
        label: "Product",
        plural: "Products",
        icon: "sym_o_inventory_2",
        entity: "mantle.product.Product",
        ids: ["productId", "pseudoId"],
        name: "productName",
        record: "Catalog/Product/EditProduct",
        param: "productId",
        find: "Catalog/Product/FindProduct",
        text: "productName"
    },
    ct: {
        area: "Catalog",
        label: "Category",
        plural: "Categories",
        icon: "sym_o_category",
        entity: "mantle.product.category.ProductCategory",
        ids: ["productCategoryId", "pseudoId"],
        name: "categoryName",
        record: "Catalog/Category/EditCategory",
        param: "productCategoryId",
        find: "Catalog/Category/FindCategory",
        text: "categoryName"
    },
    as: {
        area: "Asset",
        label: "Asset",
        plural: "Assets",
        icon: "sym_o_inventory",
        entity: "mantle.product.asset.Asset",
        ids: ["assetId", "serialNumber"],
        name: "assetName",
        record: "Asset/Asset/AssetDetail",
        param: "assetId",
        find: "Asset/Asset/FindAsset",
        text: "assetId"
    },
    lo: {
        area: "Asset",
        label: "Lot",
        plural: "Lots",
        icon: "sym_o_qr_code",
        entity: "mantle.product.asset.Lot",
        visible: "lot",
        ids: ["lotId", "lotNumber"],
        name: "lotNumber",
        // a lot has no screen of its own: the lots list, on that lot
        record: "Asset/EditLots",
        param: "lotId",
        find: "Asset/EditLots",
        text: "lotNumber"
    },
    fa: {
        area: "Facility",
        label: "Facility",
        plural: "Facilities",
        icon: "sym_o_warehouse",
        entity: "mantle.facility.Facility",
        ids: ["facilityId", "pseudoId"],
        name: "facilityName",
        record: "Facility/EditFacility",
        param: "facilityId",
        find: "Facility/FindFacility",
        text: "facilityName"
    },
    rn: {
        area: "Manufacturing",
        label: "Production run",
        plural: "Production runs",
        icon: "sym_o_precision_manufacturing",
        entity: "mantle.work.effort.WorkEffort",
        ids: ["workEffortId"],
        where: {purposeEnumId: "WepProductionRun"},
        name: "workEffortName",
        record: "Manufacturing/Run/EditRun",
        param: "workEffortId",
        find: "Manufacturing/Run/FindRun",
        text: "workEffortId"
    },
    cu: {
        area: "Customer",
        label: "Customer",
        plural: "Customers",
        icon: "sym_o_storefront",
        entity: "mantle.party.PartyDetail",
        ids: ["partyId", "pseudoId"],
        party: true,
        roles: CUSTOMER_ROLES,
        record: "Customer/EditCustomer",
        param: "partyId",
        find: "Customer/FindCustomer",
        text: "combinedName",
        textOp: false
    },
    su: {
        area: "Supplier",
        label: "Supplier",
        plural: "Suppliers",
        icon: "sym_o_factory",
        entity: "mantle.party.PartyDetail",
        ids: ["partyId", "pseudoId"],
        party: true,
        roles: SUPPLIER_ROLES,
        record: "Supplier/EditSupplier",
        param: "partyId",
        find: "Supplier/FindSupplier",
        text: "combinedName",
        textOp: false
    },
    pt: {
        area: "Party",
        label: "Party",
        plural: "Parties",
        icon: "sym_o_group",
        entity: "mantle.party.PartyDetail",
        ids: ["partyId", "pseudoId"],
        party: true,
        record: "Party/EditParty",
        param: "partyId",
        find: "Party/FindParty",
        text: "combinedName",
        textOp: false
    },
    gl: {
        area: "Accounting",
        label: "GL account",
        plural: "GL accounts",
        icon: "sym_o_account_tree",
        entity: "mantle.ledger.account.GlAccount",
        ids: ["glAccountId", "accountCode"],
        plainIds: ["accountCode"],
        name: "accountName",
        record: "Accounting/GlAccount/EditGlAccount",
        param: "glAccountId",
        find: "Accounting/GlAccount/FindGlAccount",
        text: "accountName"
    },
    tx: {
        area: "Accounting",
        label: "Transaction",
        plural: "Transactions",
        icon: "sym_o_receipt",
        entity: "mantle.ledger.transaction.AcctgTrans",
        ids: ["acctgTransId"],
        record: "Accounting/Transaction/EditTransaction",
        param: "acctgTransId",
        find: "Accounting/Transaction/FindTransaction",
        text: "description"
    },
    pd: {
        area: "Accounting",
        label: "Period",
        plural: "Periods",
        icon: "sym_o_date_range",
        entity: "mantle.party.time.TimePeriod",
        ids: ["timePeriodId"],
        name: "periodName",
        record: "Accounting/TimePeriod/EditTimePeriod",
        param: "timePeriodId",
        find: "Accounting/TimePeriod/FindTimePeriod",
        text: "periodName"
    },
    bg: {
        area: "Accounting",
        label: "Budget",
        plural: "Budgets",
        icon: "sym_o_savings",
        entity: "mantle.other.budget.Budget",
        ids: ["budgetId"],
        name: "description",
        record: "Accounting/Budget/EditBudget",
        param: "budgetId",
        find: "Accounting/Budget/FindBudget",
        text: "description"
    },
    fn: {
        area: "Accounting",
        label: "Financial account",
        plural: "Financial accounts",
        icon: "sym_o_account_balance_wallet",
        entity: "mantle.account.financial.FinancialAccount",
        // finAccountCode is encrypted: no find compares it
        ids: ["finAccountId"],
        name: "finAccountName",
        record: "Accounting/FinancialAccount/EditFinancialAccount",
        param: "finAccountId",
        find: "Accounting/FinancialAccount/FindFinancialAccount",
        text: "finAccountName"
    },
    pj: {
        area: "Project",
        label: "Project",
        plural: "Projects",
        icon: "sym_o_assignment",
        entity: "mantle.work.effort.WorkEffort",
        ids: ["workEffortId"],
        where: {workEffortTypeEnumId: "WetProject"},
        name: "workEffortName",
        visible: "project",
        record: "Project/ProjectSummary",
        param: "workEffortId",
        find: "Project/FindProject",
        text: "workEffortName"
    },
    tk: {
        area: "Task",
        label: "Task",
        plural: "Tasks",
        icon: "sym_o_task_alt",
        entity: "mantle.work.effort.WorkEffort",
        ids: ["workEffortId"],
        where: {workEffortTypeEnumId: "WetTask"},
        name: "workEffortName",
        visible: "task",
        record: "Task/TaskSummary",
        param: "workEffortId",
        find: "Task/FindTask",
        text: "workEffortName"
    },
    rq: {
        area: "Request",
        label: "Request",
        plural: "Requests",
        icon: "sym_o_support",
        entity: "mantle.request.Request",
        ids: ["requestId"],
        name: "requestName",
        record: "Request/EditRequest",
        param: "requestId",
        find: "Request/FindRequest",
        text: "requestName"
    },
    wk: {
        area: "Wiki",
        label: "Wiki page",
        plural: "Wiki pages",
        icon: "sym_o_description",
        entity: "moqui.resource.wiki.WikiPage",
        ids: ["wikiPageId"],
        name: "pagePath",
        visible: "wiki",
        find: "Wiki/WikiSpaces",
        text: "description"
    }
}

// An id as Quick Search looks it up: no space, and a digit or an upper case id with an underscore (BOSS_DEMO_ORDER).
const ID_LIKE = /^(?:\S*\d\S*|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)$/

function localize(text) {
    return ec.l10n.localize(text)
}

function query(parameters) {
    const parts = []
    for (const name of Object.keys(parameters)) {
        const value = parameters[name]
        if (value === null || value === undefined || value === "") continue
        parts.push(encodeURIComponent(name) + "=" + encodeURIComponent(String(value)))
    }
    return parts.length ? "?" + parts.join("&") : ""
}

function link(path, parameters) {
    return BASE + path + query(parameters || {})
}

// Per call: whether the user may open each area, asked once, and a run of a body under an area's screen. The service's own
// frame is not inheritable (data/ZmeMarbleErpSetupData.xml), so an area is permitted by the user's own grants on it, or by
// an inheritable grant on marble.xml (MarbleErpFull, ADMIN); the body then reads under the area's screen, with that grant's
// entity filters, as the area's own screens do. Never asked inside a body, where the area's frame would be inherited.
function forCall() {
    const areas = {}
    const mayOpen = area => {
        if (!(area in areas)) {
            try {
                areas[area] = ec.artifactExecution.isPermitted(AREA(area), "AT_XML_SCREEN", "view") === true
            } catch (err) {
                areas[area] = false
            }
        }
        return areas[area]
    }
    return {
        mayOpen,
        // body() under the area's screen, or null when the user may not open it or it fails
        inArea(area, what, body) {
            if (!mayOpen(area)) return null
            return tolerant(what, () => ec.artifactExecution.runAsUser(AREA(area), body))
        }
    }
}

// The finds of a kind as the user: a kind whose entity the user may not read answers nothing rather than failing the
// whole source.
function tolerant(what, run) {
    try {
        return run()
    } catch (err) {
        ec.logger.info("Record codes: " + what + " left out: " + (err && err.message ? err.message : err))
        return null
    }
}

function statusText(statusId) {
    if (!statusId) return null
    const status = ec.entity.find("moqui.basic.StatusItem").condition("statusId", statusId).useCache(true).one()
    return status ? status.description : statusId
}

function partyName(partyId) {
    if (!partyId) return null
    const party = tolerant("party " + partyId, () =>
        ec.entity.find("mantle.party.PartyDetail").condition("partyId", partyId).one()
    )
    if (!party) return null
    return nameOfParty(party)
}

function nameOfParty(party) {
    const name = party.organizationName || [party.firstName, party.lastName].filter(part => part).join(" ")
    return name || party.pseudoId || party.partyId
}

// "sales", "purchase" or null (unknown) for an order: by its first part, whose vendor or customer is an internal
// organization.
function orderKind(order) {
    const part = ec.entity
        .find("mantle.order.OrderPart")
        .condition("orderId", order.orderId)
        .selectField("vendorPartyId,customerPartyId")
        .orderBy("orderPartSeqId")
        .limit(1)
        .list()[0]
    if (!part) return null
    const internal = partyId =>
        !!partyId &&
        ec.entity.find("mantle.party.PartyRole").condition("partyId", partyId).condition("roleTypeId", "OrgInternal").count() > 0
    const sales = internal(part.vendorPartyId)
    const purchase = internal(part.customerPartyId)
    if (sales && !purchase) return "sales"
    if (purchase && !sales) return "purchase"
    return null
}

function hasRole(partyId, roles) {
    return ec.entity.find("mantle.party.PartyRole").condition("partyId", partyId).condition("roleTypeId", "in", roles).count() > 0
}

// The projects the user may see, as Find Task reads them: general and all-users ones and those the user is a party of.
function visibleProjectIds(state) {
    if (state.projectIds) return state.projectIds
    const cf = ec.entity.conditionFactory
    const general = cf.makeCondition("visibilityEnumId", "in", ["WevGeneral", "WevAllUsers"])
    const mine = cf.makeCondition([
        cf.makeConditionDate("fromDate", "thruDate", null),
        cf.makeCondition("partyId", "equals", ec.user.userAccount ? ec.user.userAccount.partyId : "_NA_")
    ])
    state.projectIds = Array.from(
        ec.entity
            .find("mantle.work.effort.WorkEffortAndParty")
            .condition(cf.makeCondition(general, "or", mine))
            .condition("workEffortTypeEnumId", "WetProject")
            .selectField("workEffortId")
            .distinct(true)
            .list()
    ).map(row => row.workEffortId)
    return state.projectIds
}

// Whether the user may see the record, beyond the entity filters on its own entity: an order with a part the filters let
// the user read; a project or task of a project they may see; a wiki page the wiki lets them view.
function visible(code, row, state) {
    // an order's organizations are on its parts (the Marble groups' filters are on OrderPart, not OrderHeader)
    if (code.visible === "order") return ec.entity.find("mantle.order.OrderPart").condition("orderId", row.orderId).count() > 0
    if (code.visible === "lot") return ec.entity.find("mantle.product.asset.LotAndAsset").condition("lotId", row.lotId).count() > 0
    if (code.visible === "project") return visibleProjectIds(state).includes(row.workEffortId)
    if (code.visible === "task") return !row.rootWorkEffortId || visibleProjectIds(state).includes(row.rootWorkEffortId)
    // the wiki's own rule (restrictView through the space's and page's users; ADMIN sees all)
    if (code.visible === "wiki")
        return (
            ec.service
                .sync()
                .name("org.moqui.resource.WikiServices.get#WikiPageAccess")
                .parameters({wikiPageId: row.wikiPageId})
                .call()?.canView === true
        )
    return true
}

function recordUrl(code, row) {
    if (code.visible === "wiki") {
        return (
            BASE +
            "Wiki/wiki/" +
            encodeURIComponent(row.wikiSpaceId) +
            "/" +
            String(row.pagePath || "")
                .split("/")
                .map(encodeURIComponent)
                .join("/")
        )
    }
    return link(code.record, {[code.param]: row[code.param]})
}

function recordTitle(code, row) {
    const id = code.party
        ? row.pseudoId || row.partyId
        : code.visible === "wiki"
          ? row.pagePath
          : row.displayId || row.pseudoId || row[code.ids[0]]
    return localize(code.label) + " " + id
}

function recordSubtitle(code, row) {
    const parts = []
    if (code.party) parts.push(nameOfParty(row))
    else if (code.name && row[code.name] && code.name !== "pagePath" && code.name !== "lotNumber") parts.push(row[code.name])
    else if (code.visible === "wiki") parts.push(row.wikiSpaceId)
    if (code.entity === "mantle.order.OrderHeader") {
        if (row.orderName) parts.push(row.orderName)
        if (row.grandTotal != null) parts.push(String(row.grandTotal) + (row.currencyUomId ? " " + row.currencyUomId : ""))
    }
    if (code.entity === "mantle.account.invoice.Invoice" || code.entity === "mantle.account.payment.Payment") {
        const names = [partyName(row.fromPartyId), partyName(row.toPartyId)].filter(name => name)
        if (names.length) parts.push(names.join(" → "))
        if (row.amount != null) parts.push(String(row.amount) + (row.amountUomId ? " " + row.amountUomId : ""))
    }
    if (code.entity === "mantle.shipment.Shipment") {
        const names = [partyName(row.fromPartyId), partyName(row.toPartyId)].filter(name => name)
        if (names.length) parts.push(names.join(" → "))
    }
    if (code.entity === "mantle.ledger.transaction.AcctgTrans" && row.description) parts.push(row.description)
    if (row.statusId) parts.push(statusText(row.statusId))
    return parts.filter(part => part).join(" · ")
}

function recordRow(code, row) {
    return {title: recordTitle(code, row), subtitle: recordSubtitle(code, row), icon: code.icon, url: recordUrl(code, row)}
}

// The records of the code whose id (or another id field of it) is the value, that the user may see; one of its plainIds is
// also found by the value as it is shown, with separators (a GL account's 110-000-000).
function recordsById(code, value, state) {
    const found = []
    const seen = new Set()
    for (const field of code.ids) {
        const plain = code.plainIds?.includes(field) ? listFind.plainCode(value) : null
        const rows = tolerant(code.label + " by " + field, () => {
            const find = ec.entity
                .find(code.entity)
                .condition(field, "in", plain ? [value, plain] : [value])
                .limit(5)
            if (code.where) find.condition(code.where)
            return Array.from(find.list())
        })
        for (const row of rows || []) {
            const key = row[code.ids[0]]
            if (seen.has(key)) continue
            seen.add(key)
            if (!fits(code, row, state)) continue
            found.push(row)
        }
    }
    return found
}

// A record of the right kind for the code: an order of the code's kind (or of no known kind), a party in the code's
// roles, a record the user may see.
function fits(code, row, state) {
    return (
        tolerant(code.label + " check", () => {
            if (code.kindOf) {
                const kind = code.kindOf(row)
                if (kind && kind !== code.kind) return false
            }
            if (code.roles && !hasRole(row.partyId, code.roles)) return false
            return visible(code, row, state)
        }) === true
    )
}

// The records whose name has the text, ignoring case.
function recordsByName(code, text, limit, state) {
    const cf = ec.entity.conditionFactory
    // the text as typed: its % and _ match themselves (a backslash escapes them, the default escape of LIKE)
    const like = "%" + String(text).replace(/[\\%_]/g, char => "\\" + char) + "%"
    const rows = tolerant(code.label + " by name", () => {
        let condition
        if (code.party) {
            condition = cf.makeCondition(
                cf.makeCondition(
                    cf.makeCondition("organizationName", "like", like).ignoreCase(),
                    "or",
                    cf.makeCondition("firstName", "like", like).ignoreCase()
                ),
                "or",
                cf.makeCondition("lastName", "like", like).ignoreCase()
            )
        } else if (code.name) {
            condition = cf.makeCondition(code.name, "like", like).ignoreCase()
        } else {
            return []
        }
        const find = ec.entity
            .find(code.entity)
            .condition(condition)
            .orderBy(code.party ? "^organizationName,^lastName,^firstName" : "^" + code.name)
            // a few more than wanted, for the rows fits() leaves out
            .limit(Math.min(limit * 4, 40))
        if (code.where) find.condition(code.where)
        return Array.from(find.list())
    })
    return (rows || []).filter(row => fits(code, row, state)).slice(0, limit)
}

// Parties with the text in their name, for the find's party parameters: each in a role of one of them, by the first
// such parameter.
function partyFinds(code, text, limit) {
    if (!code.partyParams || !code.partyParams.length) return []
    // more parties than rows wanted, as some are in neither role
    const rows = recordsByName(CODES.pt, text, Math.min(limit * 3, 15), {}) || []
    const out = []
    for (const row of rows) {
        if (out.length >= limit) break
        // a customer for a sales order's customer, a supplier for a purchase order's
        const chosen = code.partyParams.find(option => hasRole(row.partyId, option.roles))
        if (!chosen) continue
        out.push({
            title: localize(code.plural) + ": " + nameOfParty(row),
            subtitle: localize("Find") + " · " + (row.pseudoId || row.partyId),
            icon: code.icon,
            url: link(code.find, Object.assign({}, code.findParams || {}, {[chosen.param]: row.partyId}))
        })
    }
    return out
}

function findRow(code, text) {
    const parameters = Object.assign({}, code.findParams || {})
    if (text) {
        parameters[code.text] = text
        if (code.textOp !== false) {
            parameters[code.text + "_op"] = "contains"
            parameters[code.text + "_ic"] = "Y"
        }
    }
    // "Find sales orders", but "Find GL accounts"
    const plural = localize(code.plural).replace(/^[A-Z][a-z]/, start => start.toLowerCase())
    return {
        title: localize("Find") + " " + plural + (text ? ": " + text : ""),
        subtitle: localize(code.area),
        icon: "sym_o_search",
        url: link(code.find, parameters)
    }
}

// A code and a value: the record by id first, then records and parties by name, then the find by the text.
function byCode(code, value, limit, state) {
    if (!value) return [findRow(code, null)]
    // the last row is always the find for the text
    const room = Math.max(limit - 1, 0)
    const rows = []
    for (const row of recordsById(code, value, state)) rows.push(recordRow(code, row))
    if (rows.length < room) {
        const named = code.party || code.name ? recordsByName(code, value, room - rows.length, state) : []
        const ids = new Set(rows.map(row => row.url))
        for (const row of named) {
            const shown = recordRow(code, row)
            if (!ids.has(shown.url)) rows.push(shown)
        }
    }
    if (rows.length < room) rows.push(...partyFinds(code, value, room - rows.length))
    return rows.slice(0, room).concat([findRow(code, value)])
}

// A bare id through mantle.GeneralServices.lookup#ById, each record found to its screen when the user may open its area.
function byId(text, limit, state) {
    // Quick Search's own lookup, under Quick Search (every Marble group's, with its entity filters)
    const found =
        tolerant("lookup by id", () =>
            ec.artifactExecution.runAsUser(QUICK_SEARCH, () =>
                ec.service.sync().name("mantle.GeneralServices.lookup#ById").parameters({lookupId: text}).call()
            )
        ) || {}
    const rows = []
    const add = (code, row) => {
        if (!row) return
        const shown = state.inArea(code.area, code.label + " " + row[code.ids[0]], () =>
            fits(code, row, state) ? recordRow(code, row) : null
        )
        if (shown) rows.push(shown)
    }
    if (found.orderHeader) {
        const kind = state.inArea("Order", "order kind", () => orderKind(found.orderHeader))
        add(kind === "purchase" ? CODES.po : CODES.so, found.orderHeader)
    }
    add(CODES.iv, found.invoice)
    add(CODES.py, found.payment)
    add(CODES.sh, found.shipment)
    add(CODES.rt, found.returnHeader)
    for (const product of found.productList || (found.product ? [found.product] : [])) add(CODES.pr, product)
    add(CODES.as, found.asset)
    add(CODES.fa, found.facility)
    if (found.party) {
        // its Party screen, else its Customer or Supplier screen by its roles
        const party = [CODES.pt, CODES.cu, CODES.su].find(
            code => state.inArea(code.area, "party roles", () => !code.roles || hasRole(found.party.partyId, code.roles)) === true
        )
        if (party) add(party, found.party)
    }
    add(CODES.rq, found.request)
    add(CODES.tx, found.acctgTrans)
    const effort = found.workEffort
    if (effort) {
        const code =
            effort.workEffortTypeEnumId === "WetProject"
                ? CODES.pj
                : effort.workEffortTypeEnumId === "WetTask"
                  ? CODES.tk
                  : effort.purposeEnumId === "WepShipmentShip"
                    ? CODES.pk
                    : effort.purposeEnumId === "WepProductionRun"
                      ? CODES.rn
                      : null
        if (code) add(code, effort)
    }
    return rows.slice(0, limit)
}

function search(parameters) {
    const text = String(parameters.text || "").trim()
    const limit = Math.max(1, Math.min(Number(parameters.limit) || 5, 50))
    const result = {rows: [], moreUrl: null}
    if (!text) return result
    // the organizations the Marble groups' entity filters read, as marble.xml's always-actions set them for a screen
    ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call()
    const state = forCall()
    const match = /^([A-Za-z]{2})(?:\s+(.*))?$/.exec(text)
    const code = match ? CODES[match[1].toLowerCase()] : null
    if (code) {
        const value = (match[2] || "").trim()
        result.rows = state.inArea(code.area, "code " + match[1], () => byCode(code, value, limit, state)) || []
        if (result.rows.length && value) result.moreUrl = link("QuickSearch", {queryString: value})
        return result
    }
    if (ID_LIKE.test(text)) {
        result.rows = byId(text, limit, state)
        if (result.rows.length) result.moreUrl = link("QuickSearch", {queryString: text})
    }
    return result
}

// The codes as the user guide and the service description list them: code, record kind and area.
function codes() {
    return {
        codeList: Object.keys(CODES).map(key => ({
            code: key,
            label: CODES[key].label,
            plural: CODES[key].plural,
            area: CODES[key].area,
            find: BASE + CODES[key].find
        }))
    }
}

const operations = {search, codes}

;({
    execute(op, parameters) {
        if (!operations[op]) throw new Error("Unknown record codes operation " + op)
        return operations[op](parameters)
    }
})
