// The queues and selected-row actions of the money, stock and work finds (MR-Upgrade §5.3, plan/impl-lists-b.md): the
// invoice queues (template/account/AccountQueues.js), the shipment queues (template/shipment/ShipmentQueues.js) and the task
// queues (template/work/WorkQueues.js) find the right spec records; an action on the selected shipments, invoices,
// transactions, financial accounts and assets reports
// each one's result and refuses one of a status or kind the record screen does not offer it for; and, as a MarbleErpStock
// user of one organization, another organization's shipment posted by hand is refused and unchanged and is in no queue
// count. The finds run as the screens run them (the module's queueFind, the spec's ids only); one qvt render of Find Invoice.
// Run: ./moq test mr-marble --spec FindWorkQueues
const webroot = "component://webroot/screen/webroot.xml"
// the invoices are of john.doe's organization, the shipments of the spec's, whose agent the Stock user is
const SELLER = "ORG_ZIZI_RETAIL",
    ORG = "SPEC_FWQ_ORG",
    OTHER_ORG = "SPEC_FWQ_ORG2",
    CUSTOMER = "SPEC_FWQ_CUST",
    SUPPLIER = "SPEC_FWQ_SUPP",
    STOCK = "SPEC_FWQ_STOCK",
    WORKER = "SPEC_FWQ_WORKER"
const DAY = 24 * 60 * 60 * 1000
const at = days => new Date(Date.now() + days * DAY)

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(() =>
        ec.service
            .sync()
            .name("create#" + entity)
            .parameters(values)
            .call()
    )
const statusOf = (entity, field, id) => sys(() => ec.entity.find(entity).condition(field, id).one().statusId)
// a selected-row action of a find screen, and the messages it gave
function act(path, parameters) {
    const out = ec.screen.makeTest().rootScreen(webroot).render(path, parameters, "post")
    const messages = Array.from(ec.message.messages || [])
    const errors = Array.from(out.errorMessages || []).join(" | ")
    ec.message.clearAll()
    return {errors, messages}
}
// as the MarbleErpStock user, with artifact authorization on
function asStock(run) {
    login(STOCK.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        login("john.doe")
    }
}
// the spec records a queue finds (makeFind() the queue's find), sorted
const found = (makeFind, field, ids) =>
    sys(() =>
        makeFind()
            .condition(field, "in", ids)
            .list()
            .map(row => row[field])
            .sort()
    )

const INVOICES = {
    draft: ["SPEC_FWQ_INV_DRAFT", SELLER, CUSTOMER, "InvoiceInProcess", 10, 10, 30],
    unpaid: ["SPEC_FWQ_INV_UNPAID", SELLER, CUSTOMER, "InvoiceFinalized", 10, 10, 30],
    overdue: ["SPEC_FWQ_INV_LATE", SELLER, CUSTOMER, "InvoiceSent", 10, 10, -5],
    paid: ["SPEC_FWQ_INV_PAID", SELLER, CUSTOMER, "InvoiceFinalized", 10, 0, -5],
    credit: ["SPEC_FWQ_INV_CREDIT", CUSTOMER, SELLER, "InvoiceApproved", 5, 5, 30, "InvoiceCreditMemo"],
    billIn: ["SPEC_FWQ_BILL_IN", SUPPLIER, SELLER, "InvoiceIncoming", 10, 10, 30],
    billReceived: ["SPEC_FWQ_BILL_RCV", SUPPLIER, SELLER, "InvoiceReceived", 10, 10, 30],
    billHeld: ["SPEC_FWQ_BILL_HELD", SUPPLIER, SELLER, "InvoiceApproved", 10, 10, 30],
    billDue: ["SPEC_FWQ_BILL_DUE", SUPPLIER, SELLER, "InvoiceApproved", 10, 10, 3]
}
const INVOICE_IDS = Object.values(INVOICES).map(row => row[0])
const SHIPMENTS = {
    pick: ["SPEC_FWQ_SHP_PICK", "ShpTpSales", "ShipInput", ORG, CUSTOMER],
    pack: ["SPEC_FWQ_SHP_PACK", "ShpTpSales", "ShipPicked", ORG, CUSTOMER],
    ship: ["SPEC_FWQ_SHP_SHIP", "ShpTpSales", "ShipPacked", ORG, CUSTOMER],
    late: ["SPEC_FWQ_SHP_LATE", "ShpTpSales", "ShipScheduled", ORG, CUSTOMER, {shipBeforeDate: at(-2)}],
    done: ["SPEC_FWQ_SHP_DONE", "ShpTpSales", "ShipDelivered", ORG, CUSTOMER],
    inSoon: ["SPEC_FWQ_SHP_IN_SOON", "ShpTpPurchase", "ShipShipped", SUPPLIER, ORG, {estimatedArrivalDate: at(2)}],
    inLater: ["SPEC_FWQ_SHP_IN_LATER", "ShpTpPurchase", "ShipShipped", SUPPLIER, ORG, {estimatedArrivalDate: at(30)}],
    otherOrg: ["SPEC_FWQ_SHP_OTHER", "ShpTpSales", "ShipInput", OTHER_ORG, CUSTOMER]
}
const SHIPMENT_IDS = Object.values(SHIPMENTS).map(row => row[0])
const TASKS = {
    mine: ["SPEC_FWQ_TSK_MINE", null, "WORKER"],
    none: ["SPEC_FWQ_TSK_NONE", null, null],
    week: ["SPEC_FWQ_TSK_WEEK", 3, "OTHER"],
    late: ["SPEC_FWQ_TSK_LATE", -2, "OTHER"]
}
const TASK_IDS = Object.values(TASKS).map(row => row[0])

spec({
    setupSpec() {
        login("john.doe")
        for (const [partyId, name, roleTypeId] of [
            [ORG, "Fwq Spec Org", "OrgInternal"],
            [OTHER_ORG, "Fwq Spec Other Org", "OrgInternal"],
            [CUSTOMER, "Fwq Spec Customer", "Customer"],
            [SUPPLIER, "Fwq Spec Supplier", "Supplier"]
        ]) {
            make("mantle.party.Party", {partyId, pseudoId: partyId, partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId, organizationName: name})
            make("mantle.party.PartyRole", {partyId, roleTypeId})
        }
        // a MarbleErpStock user, an agent of ORG only; and a person whose tasks are "mine"
        for (const [partyId, firstName] of [
            [STOCK, "Stock"],
            [WORKER, "Worker"]
        ]) {
            make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId, firstName, lastName: "Fwq Spec"})
            make("moqui.security.UserAccount", {
                userId: partyId,
                username: partyId.toLowerCase(),
                partyId,
                currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
                passwordHashType: "SHA"
            })
        }
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpStock", userId: STOCK, fromDate: 0})
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: STOCK,
            toPartyId: ORG,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        for (const [invoiceId, fromPartyId, toPartyId, statusId, total, unpaid, dueDays, type] of Object.values(INVOICES)) {
            make("mantle.account.invoice.Invoice", {
                invoiceId,
                invoiceTypeEnumId: type || "InvoiceSales",
                fromPartyId,
                toPartyId,
                statusId,
                invoiceDate: at(-10),
                dueDate: at(dueDays),
                currencyUomId: "USD",
                invoiceTotal: total,
                appliedPaymentsTotal: total - unpaid,
                unpaidTotal: unpaid
            })
        }
        make("mantle.account.invoice.InvoiceHold", {
            invoiceHoldId: "SPEC_FWQ_HOLD",
            invoiceId: INVOICES.billHeld[0],
            holdReasonEnumId: "IhrApReview",
            placedDate: ec.user.nowTimestamp
        })
        for (const [shipmentId, shipmentTypeEnumId, statusId, fromPartyId, toPartyId, dates] of Object.values(SHIPMENTS)) {
            make(
                "mantle.shipment.Shipment",
                Object.assign(
                    {shipmentId, shipmentTypeEnumId, statusId, fromPartyId, toPartyId, entryDate: ec.user.nowTimestamp},
                    dates || {}
                )
            )
            // a route segment, which Find Shipment's view joins
            make("mantle.shipment.ShipmentRouteSegment", {shipmentId, shipmentRouteSegmentSeqId: "01"})
        }
        const johnPartyId = sys(
            () => ec.entity.find("moqui.security.UserAccount").condition("username", "john.doe").one().partyId
        )
        for (const [workEffortId, dueDays, who] of Object.values(TASKS)) {
            make("mantle.work.effort.WorkEffort", {
                workEffortId,
                workEffortTypeEnumId: "WetTask",
                workEffortName: "Fwq spec " + workEffortId,
                statusId: "WeApproved",
                estimatedCompletionDate: dueDays == null ? null : at(dueDays)
            })
            if (who)
                make("mantle.work.effort.WorkEffortParty", {
                    workEffortId,
                    partyId: who === "WORKER" ? WORKER : johnPartyId,
                    roleTypeId: "Assignee",
                    fromDate: at(-1)
                })
        }
        // a posted transaction, financial accounts and assets of the seller, for the other finds' selections
        make("mantle.ledger.transaction.AcctgTrans", {
            acctgTransId: "SPEC_FWQ_TX_POSTED",
            organizationPartyId: SELLER,
            acctgTransTypeEnumId: "AttInternal",
            isPosted: "Y",
            transactionDate: ec.user.nowTimestamp,
            postedDate: ec.user.nowTimestamp
        })
        for (const [finAccountId, statusId] of [
            ["SPEC_FWQ_FA_ACTIVE", "FaActive"],
            ["SPEC_FWQ_FA_CANCELLED", "FaCancelled"]
        ])
            make("mantle.account.financial.FinancialAccount", {
                finAccountId,
                statusId,
                organizationPartyId: SELLER,
                ownerPartyId: CUSTOMER,
                finAccountName: "Fwq spec " + finAccountId,
                currencyUomId: "USD"
            })
        for (const [assetId, statusId] of [
            ["SPEC_FWQ_AST_AVAIL", "AstAvailable"],
            ["SPEC_FWQ_AST_PROMISED", "AstPromised"]
        ])
            make("mantle.product.asset.Asset", {assetId, statusId, assetTypeEnumId: "AstTpInventory", ownerPartyId: SELLER})
    },
    cleanup() {
        login("john.doe")
    }
})

feature("each invoice queue finds its invoices among the spec's", {
    when() {
        const queues = ec.resource.script("component://mr-marble/template/account/AccountQueues.js")
        const out = {}
        for (const queue of queues.invoice.queues)
            out[queue.id] = found(() => queues.invoiceFind(queue.id), "invoiceId", INVOICE_IDS)
        return {out}
    },
    then({out}) {
        out.MARBLE_INV_DRAFT == [INVOICES.draft[0]]
        out.MARBLE_INV_UNPAID == [INVOICES.unpaid[0], INVOICES.overdue[0]].sort()
        out.MARBLE_INV_OVERDUE == [INVOICES.overdue[0]]
        out.MARBLE_INV_CREDITS == [INVOICES.credit[0]]
        out.MARBLE_BILL_INCOMING == [INVOICES.billIn[0]]
        out.MARBLE_BILL_APPROVE == [INVOICES.billReceived[0]]
        out.MARBLE_BILL_HELD == [INVOICES.billHeld[0]]
        out.MARBLE_BILL_DUE == [INVOICES.billDue[0]]
    }
})

feature("each shipment queue finds its shipments, and each task queue its tasks, among the spec's", {
    when() {
        const shipments = ec.resource.script("component://mr-marble/template/shipment/ShipmentQueues.js")
        const tasks = ec.resource.script("component://mr-marble/template/work/WorkQueues.js")
        const shipped = {}
        for (const queue of shipments.shipment.queues)
            shipped[queue.id] = found(() => shipments.shipmentFind(queue.id), "shipmentId", SHIPMENT_IDS)
        // as the worker, whose task is "mine"
        login(WORKER.toLowerCase())
        const tasked = {}
        try {
            for (const queue of tasks.QUEUES)
                tasked[queue.id] = found(() => tasks.taskFind(queue.id, []), "workEffortId", TASK_IDS)
        } finally {
            login("john.doe")
        }
        return {shipped, tasked}
    },
    then({shipped, tasked}) {
        shipped.MARBLE_SHP_PICK == [SHIPMENTS.pick[0], SHIPMENTS.late[0], SHIPMENTS.otherOrg[0]].sort()
        shipped.MARBLE_SHP_PACK == [SHIPMENTS.pack[0]]
        shipped.MARBLE_SHP_SHIP == [SHIPMENTS.ship[0]]
        shipped.MARBLE_SHP_OVERDUE == [SHIPMENTS.late[0]]
        shipped.MARBLE_SHP_INCOMING == [SHIPMENTS.inSoon[0]]
        tasked.MARBLE_TSK_MINE == [TASKS.mine[0]]
        tasked.MARBLE_TSK_UNASSIGNED == [TASKS.none[0]]
        tasked.MARBLE_TSK_WEEK == [TASKS.week[0]]
        tasked.MARBLE_TSK_OVERDUE == [TASKS.late[0]]
    }
})

feature("an action on the selected invoices refuses one of another side or status before any service", {
    when() {
        return act("apps/marble/Accounting/Invoice/FindInvoice/actOnSelected", {
            selectedInvoiceIds: [INVOICES.billIn[0], INVOICES.unpaid[0]].join(","),
            selectedAction: "finalize",
            keep: JSON.stringify({formListFindId: "MARBLE_INV_DRAFT"})
        })
    },
    then({errors, messages}) {
        errors == ""
        messages.includes(`Invoice ${INVOICES.billIn[0]} not finalized: it is not a customer invoice`)
        messages.includes(`Invoice ${INVOICES.unpaid[0]} not finalized: it is Finalized`)
    }
})

feature(
    "as a Stock user of one organization, an action on the selected shipments reports each, and another organization's is refused",
    {
        when() {
            return asStock(() => {
                // the list's first render counts its queues: the user sees only the organization's shipments
                const page = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .renderMode("qvt")
                    .render("apps/marble/Shipment/FindShipment", {lastStandalone: "true"}, null)
                const output = String(page.output || "")
                ec.message.clearErrors()
                const cancel = act("apps/marble/Shipment/FindShipment/actOnSelected", {
                    selectedShipmentIds: [SHIPMENTS.pick[0], SHIPMENTS.done[0], SHIPMENTS.otherOrg[0]].join(","),
                    selectedAction: "cancel"
                })
                const deliver = act("apps/marble/Shipment/FindShipment/actOnSelected", {
                    selectedShipmentIds: SHIPMENTS.inSoon[0],
                    selectedAction: "deliver"
                })
                return {output, cancel, deliver}
            })
        },
        then({output, cancel, deliver}) {
            // the organization's two to pick, not the other organization's; its shipment in the list, not the other's
            output.includes("To pick 2")
            output.includes(SHIPMENTS.pick[0]) && !output.includes(SHIPMENTS.otherOrg[0])
            cancel.errors == ""
            cancel.messages.includes(`Shipment ${SHIPMENTS.pick[0]} cancelled`)
            cancel.messages.includes(`Shipment ${SHIPMENTS.done[0]} not cancelled: it is Delivered`)
            cancel.messages.includes(`Shipment ${SHIPMENTS.otherOrg[0]} not cancelled: not found`)
            statusOf("mantle.shipment.Shipment", "shipmentId", SHIPMENTS.pick[0]) == "ShipCancelled"
            statusOf("mantle.shipment.Shipment", "shipmentId", SHIPMENTS.otherOrg[0]) == "ShipInput"
            deliver.messages.includes(`Shipment ${SHIPMENTS.inSoon[0]} not delivered: it is not an outgoing shipment`)
        }
    }
)

feature("Find Invoice shows the queues, the selection and a quick filter's invoices", {
    when() {
        const out = ec.screen
            .makeTest()
            .rootScreen(webroot)
            .renderMode("qvt")
            .render("apps/marble/Accounting/Invoice/FindInvoice", {quickFilter: "spec_fwq_bill_h", lastStandalone: "true"}, null)
        const errors = Array.from(out.errorMessages || []).join(" | ")
        ec.message.clearErrors()
        return {status: out.status, errors, output: String(out.output || "")}
    },
    then({status, errors, output}) {
        status == 200 && errors == ""
        output.includes("formListFindId=MARBLE_BILL_HELD") && output.includes("Awaiting approval")
        output.includes(INVOICES.billHeld[0]) && !output.includes(INVOICES.billIn[0])
        output.includes("FinalizeSelected") && output.includes("ApproveSelected") && output.includes("CancelSelected")
    }
})

feature("the selections of Find Transaction, Find Financial Account and Find Asset act from the record screen's statuses only", {
    when() {
        const post = act("apps/marble/Accounting/Transaction/FindTransaction/actOnSelected", {
            selectedAcctgTransIds: "SPEC_FWQ_TX_POSTED",
            selectedAction: "post"
        })
        const freeze = act("apps/marble/Accounting/FinancialAccount/FindFinancialAccount/actOnSelected", {
            selectedFinAccountIds: "SPEC_FWQ_FA_ACTIVE,SPEC_FWQ_FA_CANCELLED",
            selectedAction: "freeze"
        })
        const hold = act("apps/marble/Asset/Asset/FindAsset/actOnSelected", {
            selectedAssetIds: "SPEC_FWQ_AST_AVAIL,SPEC_FWQ_AST_PROMISED",
            selectedAction: "hold"
        })
        return {post, freeze, hold}
    },
    then({post, freeze, hold}) {
        post.messages.includes("Transaction SPEC_FWQ_TX_POSTED not posted: it is posted")
        freeze.messages.includes("Financial account SPEC_FWQ_FA_ACTIVE frozen")
        freeze.messages.includes("Financial account SPEC_FWQ_FA_CANCELLED not frozen: it is Cancelled")
        statusOf("mantle.account.financial.FinancialAccount", "finAccountId", "SPEC_FWQ_FA_ACTIVE") == "FaManFrozen"
        hold.messages.includes("Asset SPEC_FWQ_AST_AVAIL held")
        hold.messages.includes("Asset SPEC_FWQ_AST_PROMISED not held: it is Promised")
        statusOf("mantle.product.asset.Asset", "assetId", "SPEC_FWQ_AST_AVAIL") == "AstOnHold"
    }
})
