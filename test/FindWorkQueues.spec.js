// The queues and selected-row actions of the money, stock and work finds (MR-Upgrade §5.3, plan/impl-lists-b.md): the
// invoice queues (template/account/AccountQueues.js), the Negative financial account queue, the shipment queues (template/shipment/ShipmentQueues.js) and the task
// queues (template/work/WorkQueues.js) find the right spec records; an action on the selected invoices, payments,
// shipments, transactions and financial accounts reports each one's result, refuses one of a status or kind the record
// screen does not offer it for, and refuses another organization's record posted by hand as not found (as a
// MarbleErpMoney or MarbleErpStock user of one organization, authorization on); a finalize of an invoice with a long id
// passes its operation key; another organization's shipment is in no queue count; Find Shipment's default find lists the open
// shipments of the last year and later, or of no date. One qvt render of Find Invoice and one
// of Find Shipment, and one html render of Find Task.
// Run: ./moq test mr-marble --spec FindWorkQueues
const webroot = "component://webroot/screen/webroot.xml"
// the invoices are of john.doe's organization, the shipments of the spec's, whose agent the Stock user is
const SELLER = "ORG_ZIZI_RETAIL",
    ORG = "SPEC_FWQ_ORG",
    OTHER_ORG = "SPEC_FWQ_ORG2",
    CUSTOMER = "SPEC_FWQ_CUST",
    SUPPLIER = "SPEC_FWQ_SUPP",
    STOCK = "SPEC_FWQ_STOCK",
    MONEY = "SPEC_FWQ_MONEY",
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
// as a spec user (the MarbleErpStock or MarbleErpMoney one), with artifact authorization on
function asUser(userId, run) {
    signIn(userId.toLowerCase())
    const wasDisabled = ec.artifactExecution.authzDisabled()
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.message.clearAll()
        if (wasDisabled) ec.artifactExecution.disableAuthz()
        signIn("john.doe")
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
    credit: ["SPEC_FWQ_INV_CREDIT", CUSTOMER, SELLER, "InvoiceFinalized", 5, 5, 30, "InvoiceCreditMemo"],
    // a return's credit, on the books of the invoice it credits
    returned: ["SPEC_FWQ_INV_RETURN", CUSTOMER, SELLER, "InvoiceFinalized", 5, 5, -5, "InvoiceReturn", "SPEC_FWQ_INV_UNPAID"],
    billIn: ["SPEC_FWQ_BILL_IN", SUPPLIER, SELLER, "InvoiceIncoming", 10, 10, 30],
    billReceived: ["SPEC_FWQ_BILL_RCV", SUPPLIER, SELLER, "InvoiceReceived", 10, 10, 30],
    billHeld: ["SPEC_FWQ_BILL_HELD", SUPPLIER, SELLER, "InvoiceApproved", 10, 10, 30],
    billDue: ["SPEC_FWQ_BILL_DUE", SUPPLIER, SELLER, "InvoiceApproved", 10, 10, 3],
    // an id longer than the 40 characters an operation key may have with a prefix and a random key
    longDraft: ["SPEC_FWQ_INV_TO_FINALIZE_WITH_A_LONG_ID", SELLER, CUSTOMER, "InvoiceInProcess", 10, 10, 30]
}
// the queues' invoices: the long draft is finalized by a later feature
const INVOICE_IDS = Object.values(INVOICES)
    .map(row => row[0])
    .filter(id => id !== INVOICES.longDraft[0])
const SHIPMENTS = {
    pick: ["SPEC_FWQ_SHP_PICK", "ShpTpSales", "ShipInput", ORG, CUSTOMER],
    pack: ["SPEC_FWQ_SHP_PACK", "ShpTpSales", "ShipPicked", ORG, CUSTOMER],
    // packed and with no entry date (one made by a service or loaded): open, so in Find Shipment's default find
    ship: ["SPEC_FWQ_SHP_SHIP", "ShpTpSales", "ShipPacked", ORG, CUSTOMER, {entryDate: null}],
    late: ["SPEC_FWQ_SHP_LATE", "ShpTpSales", "ShipScheduled", ORG, CUSTOMER, {shipBeforeDate: at(-2)}],
    done: ["SPEC_FWQ_SHP_DONE", "ShpTpSales", "ShipDelivered", ORG, CUSTOMER],
    // open but entered over two years ago: to pick, and out of the default find's window
    old: ["SPEC_FWQ_SHP_OLD", "ShpTpSales", "ShipInput", ORG, CUSTOMER, {entryDate: at(-800)}],
    inSoon: ["SPEC_FWQ_SHP_IN_SOON", "ShpTpPurchase", "ShipShipped", SUPPLIER, ORG, {estimatedArrivalDate: at(2)}],
    inLater: ["SPEC_FWQ_SHP_IN_LATER", "ShpTpPurchase", "ShipShipped", SUPPLIER, ORG, {estimatedArrivalDate: at(30)}],
    returned: ["SPEC_FWQ_SHP_RETURN", "ShpTpSalesReturn", "ShipShipped", CUSTOMER, ORG],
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

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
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
            [MONEY, "Money"],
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
        // a MarbleErpMoney user, an agent of the seller only
        make("moqui.security.UserGroupMember", {userGroupId: "MarbleErpMoney", userId: MONEY, fromDate: 0})
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: MONEY,
            toPartyId: SELLER,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtAgent",
            fromPartyId: STOCK,
            toPartyId: ORG,
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
        for (const [invoiceId, fromPartyId, toPartyId, statusId, total, unpaid, dueDays, type, creditForInvoiceId] of Object.values(INVOICES)) {
            const received = ["InvoiceReceived", "InvoiceApproved"].includes(statusId)
            make("mantle.account.invoice.Invoice", {
                invoiceId,
                invoiceTypeEnumId: type || "InvoiceSales",
                creditForInvoiceId: creditForInvoiceId || null,
                fromPartyId,
                toPartyId,
                statusId: received ? "InvoiceFinalized" : statusId,
                invoiceDate: at(-10),
                dueDate: ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js").daysAgo(-dueDays, ORG),
                currencyUomId: "USD",
                invoiceTotal: total,
                appliedPaymentsTotal: total - unpaid,
                unpaidTotal: unpaid
            })
            if (received) sys(() => ec.resource.script("component://mr-mantle/service/mantle/account/InvoiceOrganizations.js")
                .restore({invoiceId, direction: "payable", statusId}))
        }
        make("mantle.account.invoice.InvoiceItem", {
            invoiceId: INVOICES.longDraft[0],
            invoiceItemSeqId: "01",
            itemTypeEnumId: "ItemProduct",
            description: "Fwq spec line",
            // not taxed: the spec customer has no address
            taxableFlag: "N",
            quantity: 1,
            amount: 10
        })
        for (const [paymentId, statusId, fromPartyId, toPartyId] of [
            ["SPEC_FWQ_PMT_DELIVERED", "PmntDelivered", CUSTOMER, SELLER],
            ["SPEC_FWQ_PMT_DRAFT", "PmntProposed", CUSTOMER, SELLER],
            ["SPEC_FWQ_PMT_OTHER", "PmntProposed", CUSTOMER, OTHER_ORG]
        ])
            make("mantle.account.payment.Payment", {
                paymentId,
                statusId,
                fromPartyId,
                toPartyId,
                paymentTypeEnumId: "PtInvoicePayment",
                paymentInstrumentEnumId: "PiCash",
                amount: 10,
                amountUomId: "USD",
                effectiveDate: ec.user.nowTimestamp
            })
        make("mantle.account.invoice.InvoiceHold", {
            invoiceHoldId: "SPEC_FWQ_HOLD",
            invoiceId: INVOICES.billHeld[0],
            holdReasonEnumId: "IhrApReview",
            placedDate: ec.user.nowTimestamp
        })
        // a warehouse of each organization, a shipment's origin (out) or destination (in): Mantle's cancel#Shipment finds a
        // person's shipment by its facility
        for (const ownerPartyId of [ORG, OTHER_ORG])
            make("mantle.facility.Facility", {
                facilityId: ownerPartyId + "_WH",
                facilityTypeEnumId: "FcTpWarehouse",
                ownerPartyId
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
            const incoming = ["ShpTpPurchase", "ShpTpSalesReturn"].includes(shipmentTypeEnumId)
            make("mantle.shipment.ShipmentRouteSegment", {
                shipmentId,
                shipmentRouteSegmentSeqId: "01",
                [incoming ? "destinationFacilityId" : "originFacilityId"]: (incoming ? toPartyId : fromPartyId) + "_WH"
            })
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
        // a posted transaction and financial accounts of the seller, for the other finds' selections
        make("mantle.ledger.transaction.AcctgTrans", {
            acctgTransId: "SPEC_FWQ_TX_POSTED",
            organizationPartyId: SELLER,
            acctgTransTypeEnumId: "AttInternal",
            isPosted: "Y",
            transactionDate: ec.user.nowTimestamp,
            postedDate: ec.user.nowTimestamp
        })
        for (const [finAccountId, statusId, actualBalance] of [
            ["SPEC_FWQ_FA_ACTIVE", "FaActive", 0],
            ["SPEC_FWQ_FA_CANCELLED", "FaCancelled", 5],
            ["SPEC_FWQ_FA_BELOW", "FaActive", -5]
        ])
            make("mantle.account.financial.FinancialAccount", {
                finAccountId,
                statusId,
                actualBalance,
                organizationPartyId: SELLER,
                ownerPartyId: CUSTOMER,
                finAccountName: "Fwq spec " + finAccountId,
                currencyUomId: "USD"
            })
    },
    cleanup() {
        signIn("john.doe")
    }
})

// its status Negative Pending Replenishment is set by nothing (plan/ui-review-money.md MNY-UI-018)
feature("the Negative queue of financial accounts finds those below zero, whatever their status", {
    when() {
        const listFind = ec.resource.script("component://mr-marble/template/basic/ListFind.js")
        const ids = ["SPEC_FWQ_FA_ACTIVE", "SPEC_FWQ_FA_CANCELLED", "SPEC_FWQ_FA_BELOW"]
        const account = "mantle.account.financial.FinancialAccount"
        return {out: found(() => listFind.queueFind(account, "MARBLE_FA_NEGATIVE"), "finAccountId", ids)}
    },
    then({out}) {
        out == ["SPEC_FWQ_FA_BELOW"]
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
        out.MARBLE_INV_CREDITS == [INVOICES.credit[0], INVOICES.returned[0]].sort()
        out.MARBLE_BILL_INCOMING == [INVOICES.billIn[0]]
        out.MARBLE_BILL_APPROVE == [INVOICES.billReceived[0]]
        out.MARBLE_BILL_HELD == [INVOICES.billHeld[0]]
        out.MARBLE_BILL_DUE == [INVOICES.billDue[0]]
    }
})

feature("Find Payment's not reconciled filter leaves out a payment matched with its bank line", {
    when() {
        const ids = ["SPEC_FWQ_PMT_NOT", "SPEC_FWQ_PMT_REC"], Payment = "mantle.account.payment.Payment"
        const queues = ec.resource.script("component://mr-marble/template/account/AccountQueues.js")
        for (const paymentId of ids)
            make(Payment, {paymentId, paymentTypeEnumId: "PtInvoicePayment", statusId: "PmntPromised", fromPartyId: CUSTOMER, toPartyId: SELLER,
                amount: 10, amountUomId: "USD", effectiveDate: at(0)})
        sys(() => {
            const books = ec.resource.script("component://mr-mantle/service/mantle/account/PaymentOrganizations.js")
            books.setLeg({paymentLegId: books.legs(ids[1])[0].paymentLegId, reconcileStatusId: "PmtrRec"})
        })
        const list = parameters => {
            const find = () => ec.entity.find("mantle.account.payment.PaymentOrgFindView").condition("organizationPartyId", SELLER)
                .condition("paymentId", "in", ids).condition(queues.paymentCondition(parameters))
            return sys(() => [find().count(), Array.from(find().orderBy("reconcileStatusId").list()).map(row => row.paymentId + ":" + row.reconcileStatusId)])
        }
        return {ids, open: list({onlyNotRec: "Y"}), all: list({onlyNotRec: "N"})}
    },
    then({ids, open, all}) {
        open[0] == 1 && open[1].join() == ids[0] + ":PmtrNot"
        all[0] == 2 && all[1].join() == ids[0] + ":PmtrNot," + ids[1] + ":PmtrRec"
    }
})

feature("the Shipment Package Summary's product filter leaves out packages of other products", {
    when() {
        const ids = ["SPEC_FWQ_PKG_A", "SPEC_FWQ_PKG_B"], S = "mantle.shipment."
        for (const id of ids) {
            make("mantle.product.Product", {productId: id, productTypeEnumId: "PtAsset", productName: id})
            make(S + "Shipment", {shipmentId: id, shipmentTypeEnumId: "ShpTpSales", statusId: "ShipPacked", fromPartyId: ORG, toPartyId: CUSTOMER})
            make(S + "ShipmentItem", {shipmentId: id, productId: id, quantity: 2})
            make(S + "ShipmentPackage", {shipmentId: id, shipmentPackageSeqId: "01"})
            make(S + "ShipmentPackageContent", {shipmentId: id, shipmentPackageSeqId: "01", productId: id, quantity: 2})
            make(S + "ShipmentRouteSegment", {shipmentId: id, shipmentRouteSegmentSeqId: "01"})
            make(S + "ShipmentPackageRouteSeg", {shipmentId: id, shipmentPackageSeqId: "01", shipmentRouteSegmentSeqId: "01"})
        }
        const find = productId => {
            const query = ec.entity.find(S + "ShipmentPackageSummary").condition("shipmentId", "in", ids).selectField("shipmentId,productId,quantityTotal")
            if (productId) query.condition("productId", productId)
            return sys(() => Array.from(query.list()).map(row => row.shipmentId + ":" + String(row.quantityTotal)).sort())
        }
        return {one: find(ids[0]), all: find(null)}
    },
    then({one, all}) {
        one.join() == "SPEC_FWQ_PKG_A:2" && all.join() == "SPEC_FWQ_PKG_A:2,SPEC_FWQ_PKG_B:2"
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
        signIn(WORKER.toLowerCase())
        const tasked = {}
        try {
            for (const queue of tasks.QUEUES)
                tasked[queue.id] = found(() => tasks.taskFind(queue.id, null), "workEffortId", TASK_IDS)
        } finally {
            signIn("john.doe")
        }
        return {shipped, tasked}
    },
    then({shipped, tasked}) {
        shipped.MARBLE_SHP_PICK == [SHIPMENTS.pick[0], SHIPMENTS.late[0], SHIPMENTS.otherOrg[0], SHIPMENTS.old[0]].sort()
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

feature("as a Money user, an action on the selected invoices finalizes one and refuses another side or status", {
    when() {
        return asUser(MONEY, () =>
            act("apps/marble/Accounting/Invoice/FindInvoice/actOnSelected", {
                selectedInvoiceIds: [INVOICES.billIn[0], INVOICES.unpaid[0], INVOICES.longDraft[0]].join(","),
                selectedAction: "finalize",
                operationKey: "abcdefghijklmnopqrstuvwx",
                keep: JSON.stringify({formListFindId: "MARBLE_INV_DRAFT"})
            })
        )
    },
    then({errors, messages}) {
        errors == ""
        messages.includes(`Invoice ${INVOICES.billIn[0]} not finalized: it is not a customer invoice`)
        messages.includes(`Invoice ${INVOICES.unpaid[0]} not finalized: it is Finalized`)
        // a keyed success on an id too long for a key made by concatenation
        messages.includes(`Invoice ${INVOICES.longDraft[0]} finalized`)
        statusOf("mantle.account.invoice.Invoice", "invoiceId", INVOICES.longDraft[0]) == "InvoiceFinalized"
    }
})

feature("as a Money user, an action on the selected payments reports each, another organization's not found", {
    when() {
        return asUser(MONEY, () =>
            act("apps/marble/Accounting/Payment/FindPayment/actOnSelected", {
                selectedPaymentIds: "SPEC_FWQ_PMT_DELIVERED,SPEC_FWQ_PMT_DRAFT,SPEC_FWQ_PMT_OTHER",
                selectedAction: "validate",
                operationKey: "abcdefghijklmnopqrstuvwx"
            })
        )
    },
    then({errors, messages}) {
        errors == ""
        messages.includes("Payment SPEC_FWQ_PMT_DELIVERED not validated: it is Delivered")
        // validated, or refused with the payment review's reason: a message for it either way
        messages.some(message => message.startsWith("Payment SPEC_FWQ_PMT_DRAFT "))
        messages.includes("Payment SPEC_FWQ_PMT_OTHER not validated: not found")
        statusOf("mantle.account.payment.Payment", "paymentId", "SPEC_FWQ_PMT_OTHER") == "PmntProposed"
    }
})

feature(
    "as a Stock user of one organization, an action on the selected shipments reports each, and another organization's is refused",
    {
        when() {
            return asUser(STOCK, () => {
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
                // by the record screen's services: a packed sales shipment only when ready, a return received on its page
                const ship = act("apps/marble/Shipment/FindShipment/actOnSelected", {
                    selectedShipmentIds: SHIPMENTS.ship[0],
                    selectedAction: "ship"
                })
                const receive = act("apps/marble/Shipment/FindShipment/actOnSelected", {
                    selectedShipmentIds: SHIPMENTS.returned[0],
                    selectedAction: "receive"
                })
                return {output, cancel, deliver, ship, receive}
            })
        },
        then({output, cancel, deliver, ship, receive}) {
            // the organization's three to pick, not the other organization's; its shipment in the list, not the other's
            // the count alone, not the start of a larger one
            ;/To pick 3(?!\d)/.test(output)
            output.includes(SHIPMENTS.pick[0]) && !output.includes(SHIPMENTS.otherOrg[0])
            // the default find is the open shipments of the last year and later, a packed one with no entry date among them;
            // not a delivered one, nor one entered over two years ago
            output.includes(SHIPMENTS.ship[0]) && !output.includes(SHIPMENTS.done[0]) && !output.includes(SHIPMENTS.old[0])
            cancel.errors == ""
            cancel.messages.includes(`Shipment ${SHIPMENTS.pick[0]} cancelled`)
            cancel.messages.includes(`Shipment ${SHIPMENTS.done[0]} not cancelled: it is Delivered`)
            cancel.messages.includes(`Shipment ${SHIPMENTS.otherOrg[0]} not cancelled: not found`)
            statusOf("mantle.shipment.Shipment", "shipmentId", SHIPMENTS.pick[0]) == "ShipCancelled"
            statusOf("mantle.shipment.Shipment", "shipmentId", SHIPMENTS.otherOrg[0]) == "ShipInput"
            deliver.messages.includes(`Shipment ${SHIPMENTS.inSoon[0]} not delivered: it is not an outgoing shipment`)
            ship.messages.some(message => message.includes(SHIPMENTS.ship[0]) && message.includes("NO_PACKAGES"))
            statusOf("mantle.shipment.Shipment", "shipmentId", SHIPMENTS.ship[0]) == "ShipPacked"
            receive.messages.includes(`Shipment ${SHIPMENTS.returned[0]} not received: it is a return: receive it on its page`)
        }
    }
)

feature("Find Invoice shows the queues, the selection and a quick filter's invoices", {
    when() {
        return asUser(MONEY, () => {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .renderMode("qvt")
                .render(
                    "apps/marble/Accounting/Invoice/FindInvoice",
                    {quickFilter: "spec_fwq_bill_h", lastStandalone: "true"},
                    null
                )
            const errors = Array.from(out.errorMessages || []).join(" | ")
            return {status: out.status, errors, output: String(out.output || "")}
        })
    },
    then({status, errors, output}) {
        status == 200 && errors == ""
        output.includes("formListFindId=MARBLE_BILL_HELD") && output.includes("Awaiting approval")
        output.includes(INVOICES.billHeld[0]) && !output.includes(INVOICES.billIn[0])
        output.includes("FinalizeSelected") && output.includes("ApproveSelected") && output.includes("CancelSelected")
    }
})

feature(
    "as a Money user, the selections of Find Transaction and Find Financial Account act from the record screen's statuses only",
    {
        when() {
            return asUser(MONEY, () => ({
                post: act("apps/marble/Accounting/Transaction/FindTransaction/actOnSelected", {
                    selectedAcctgTransIds: "SPEC_FWQ_TX_POSTED",
                    selectedAction: "review"
                }),
                freeze: act("apps/marble/Accounting/FinancialAccount/FindFinancialAccount/actOnSelected", {
                    selectedFinAccountIds: "SPEC_FWQ_FA_ACTIVE,SPEC_FWQ_FA_CANCELLED",
                    selectedAction: "freeze"
                })
            }))
        },
        then({post, freeze}) {
            post.messages.includes("Transaction SPEC_FWQ_TX_POSTED not reviewed: it is posted")
            freeze.messages.includes("Financial account SPEC_FWQ_FA_ACTIVE frozen")
            freeze.messages.includes("Financial account SPEC_FWQ_FA_CANCELLED not frozen: it is Cancelled")
            statusOf("mantle.account.financial.FinancialAccount", "finAccountId", "SPEC_FWQ_FA_ACTIVE") == "FaManFrozen"
        }
    }
)

// a record page and its transitions are of the one record its parameter names (template/party/RecordScope.js requireRecord)
feature("a Money user reads their organization's financial account's transactions; an account that is not found has no page and no adjustment", {
    when() {
        sys(() =>
            ec.entity
                .makeValue("mantle.account.financial.FinancialAccountTrans")
                .setAll({
                    finAccountTransId: "SPEC_FWQ_FAT",
                    finAccountId: "SPEC_FWQ_FA_ACTIVE",
                    finAccountTransTypeEnumId: "FattAdjustment",
                    transactionDate: ec.user.nowTimestamp,
                    amount: 7.25,
                    comments: "Fwq counted again"
                })
                .create()
        )
        const page = "apps/marble/Accounting/FinancialAccount/FinancialAccountTrans"
        const show = parameters => {
            const out = ec.screen.makeTest().rootScreen(webroot).renderMode("html").render(page, parameters, null)
            const errors = Array.from(out.errorMessages || []).join(" | ")
            ec.message.clearAll()
            return {errors, output: String(out.output || "")}
        }
        return asUser(MONEY, () => ({
            // a payment's link may name the transaction alone
            shown: show({finAccountTransId: "SPEC_FWQ_FAT"}),
            missing: show({finAccountId: "SPEC_FWQ_FA_NONE"}),
            adjusted: act(page + "/adjustFinancialAccount", {finAccountId: "SPEC_FWQ_FA_NONE", amount: "7.25"})
        }))
    },
    then({shown, missing, adjusted}) {
        shown.errors == ""
        shown.output.includes("Fwq counted again")
        missing.errors.includes("Financial account not found") || missing.output.includes("Financial account not found")
        !missing.output.includes("Add Adjustment")
        adjusted.errors.includes("Financial account not found")
    }
})

feature("every record area asks for its record by its own key, and not on its find screens", {
    when() {
        const {recordPages, requireRecord} = ec.resource.script("component://mr-marble/template/party/RecordScope.js")
        const ask = (area, screen) => {
            const field = recordPages[area][1]
            ec.context.push({[field]: "SPEC_FWQ_NONE"})
            try {
                requireRecord(area, {getScreenUrlInfo: () => ({fullPathNameList: ["apps", "marble", area, screen]})})
                return ""
            } catch (error) {
                return String(error.message)
            } finally {
                ec.context.pop()
            }
        }
        const areas = Object.entries(recordPages)
        return sys(() => ({
            asked: areas.filter(([area, [, , title]]) => ask(area, "SpecRecordPage") !== title + " not found").map(([area]) => area),
            finds: areas.flatMap(([area, [, , , others]]) => others.map(screen => ask(area, screen))).filter(Boolean)
        }))
    },
    then({asked, finds}) {
        asked == []
        finds == []
    }
})

// Find Task's list ends with a totals row (show-total), which runs no row-actions, so the Assigned cell has no list of its
// own there (it failed with "cannot read property 'map' of null"). One html render of Find Task, on the demo tasks.
feature("Find Task renders its list and its totals row", {
    when() {
        const out = sys(() =>
            ec.screen.makeTest().rootScreen(webroot).renderMode("html").render("apps/marble/Task/FindTask", {}, null)
        )
        const errors = Array.from(out.errorMessages || []).join(" | ")
        return {status: out.status, errors, output: String(out.output || "")}
    },
    then({status, errors, output}) {
        status == 200
        errors == ""
        !output.includes("Exception in render") && !output.includes("Error rendering")
    }
})
