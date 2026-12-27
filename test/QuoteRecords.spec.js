// The round 2 tier B ports of orders (plan/MR-Upgrade.md §6.2 B, plan/impl-r2-tierb.md), where the screens' wiring is the logic:
// a quote's lines on Order Detail go through store#QuoteLine (an entered price needs Mantle's override reason, not the order's
// price reason) and its Edit through update#Quote; a proposed quote is declined only with a reason and its acceptance places it as
// an order through respond#Quote; Resend confirmation is resend#OrderConfirmation; the approval rules screen saves a rule and the
// settings through SalesApprovalServices, its one html render lists them, and Order Detail's approval reads the rule a placed
// order meets; an order's shipments, the counted billing queues and a quote's row kind. The rules themselves (the permissions,
// the seller's scope, the revision, the recipients) are Mantle's and tested there.
// Run: ./moq test mr-marble --spec QuoteRecords
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Order/"
const SELLER = "ORG_ZIZI_RETAIL"
const CUSTOMER = "SPEC_QTR_CUST"
const OUT = "SPEC_QTR_OUT"
const RULE_ORG = "SPEC_QTR_ORG"
const RULE_ORDER = "SPEC_QTR_SO"
const SHIPPED = "SPEC_QTR_SHIP"
const CHANGING = "SPEC_QTR_CHG"
// a Sales reader of both sellers who may not configure, approve or edit quotes
const VIEWER = "SPEC_QTR_VIEWER"
let draftId = null
let productId = null

function sys(run) {
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        return run()
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
    }
}
const make = (entity, values) =>
    sys(
        () =>
            ec.service
                .sync()
                .name("create#" + entity)
                .parameters(values)
                .call() || {}
    )
const one = (entity, conditions) => sys(() => ec.entity.find(entity).condition(conditions).useCache(false).one())
const rows = (entity, conditions) => sys(() => Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list()))
const days = count => new Date(Date.now() + count * 86400000)
// a post to a transition (or a render), with its messages and errors; as the viewer with viewer true
function post(path, parameters, mode = null, viewer = false) {
    if (viewer) signIn(VIEWER)
    try {
        // the viewer is in no Marble group: the screen's artifact authorization off, Mantle's rules as the user
        return viewer ? sys(() => postAs(path, parameters, mode)) : postAs(path, parameters, mode)
    } finally {
        if (viewer) signIn("john.doe")
    }
}
function postAs(path, parameters, mode) {
    let test = ec.screen.makeTest().rootScreen(webroot)
    if (mode) test = test.renderMode(mode)
    const out = test.render(path, parameters, mode ? null : "post")
    const result = {
        status: out.status,
        output: String(out.output || ""),
        errors: Array.from(out.errorMessages || []).join(" | "),
        messages: Array.from(ec.message.messages || []).join(" | ")
    }
    ec.message.clearAll()
    return result
}
// an order of one part and one line, of the seller to the customer
function order(orderId, statusId, values = {}, vendorPartyId = SELLER) {
    make(
        "mantle.order.OrderHeader",
        Object.assign({orderId, statusId, currencyUomId: "USD", entryDate: ec.user.nowTimestamp, orderRevision: 1}, values)
    )
    make("mantle.order.OrderPart", {
        orderId,
        orderPartSeqId: "01",
        statusId,
        vendorPartyId,
        customerPartyId: CUSTOMER,
        validThruDate: values.orderPurposeEnumId ? days(10) : null
    })
    make("mantle.order.OrderItem", {
        orderId,
        orderItemSeqId: "01",
        orderPartSeqId: "01",
        itemTypeEnumId: "ItemProduct",
        productId,
        itemDescription: "QTRSPEC line",
        quantity: 2,
        unitAmount: values.unitAmount ?? 5
    })
    // an approved line's reservation finds no facility: not this spec's
    ec.message.clearErrors()
}

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        // a product with a list price of the seller's: the quote's calculated price
        productId = sys(
            () =>
                ec.entity
                    .find("mantle.product.ProductPrice")
                    .condition({pricePurposeEnumId: "PppPurchase", priceTypeEnumId: "PptList", customerPartyId: null})
                    .condition("price", "greater", 0)
                    .orderBy("productId")
                    .limit(1)
                    .list()[0]?.productId
        )
        make("mantle.party.Party", {partyId: CUSTOMER, pseudoId: CUSTOMER, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: CUSTOMER, organizationName: "Qtrspec Buyer"})
        make("mantle.party.PartyRole", {partyId: CUSTOMER, roleTypeId: "Customer"})
        // a draft quote through Mantle; a proposed one with its issue standing, as send#Quote leaves it
        draftId = sys(
            () =>
                ec.service
                    .sync()
                    .name("mantle.order.SalesQuoteServices.create#Quote")
                    .parameters({
                        organizationPartyId: SELLER,
                        customerPartyId: CUSTOMER,
                        orderName: "QTRSPEC draft",
                        validThruDate: days(15)
                    })
                    .call()?.orderId
        )
        order(OUT, "OrderProposed", {orderPurposeEnumId: "OrpSalesQuote"})
        make("mantle.sales.quote.SalesQuoteIssue", {
            salesQuoteIssueId: "SPEC_QTR_ISSUE",
            orderId: OUT,
            orderPartSeqId: "01",
            orderRevision: one("mantle.order.OrderHeader", {orderId: OUT}).orderRevision,
            organizationPartyId: SELLER,
            customerPartyId: CUSTOMER,
            issuedDate: new Date(Date.now() - 60000),
            validFromDate: new Date(Date.now() - 60000),
            validThruDate: days(10),
            issuedByUserId: ec.user.userId
        })
        // an organization of its own for the approval rules, and an order of it placed above the rule's amount
        make("mantle.party.Party", {partyId: RULE_ORG, partyTypeEnumId: "PtyOrganization"})
        make("mantle.party.Organization", {partyId: RULE_ORG, organizationName: "Qtrspec Seller"})
        make("mantle.party.PartyRole", {partyId: RULE_ORG, roleTypeId: "OrgInternal"})
        make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: RULE_ORG, baseCurrencyUomId: "USD"})
        order(RULE_ORDER, "OrderPlaced", {grandTotal: 2000, unitAmount: 1000, placedDate: ec.user.nowTimestamp}, RULE_ORG)
        // an order with a shipment of its line
        order(SHIPPED, "OrderApproved", {placedDate: ec.user.nowTimestamp})
        make("mantle.shipment.Shipment", {
            shipmentId: SHIPPED,
            shipmentTypeEnumId: "ShpTpSales",
            statusId: "ShipShipped",
            fromPartyId: SELLER,
            toPartyId: CUSTOMER,
            estimatedShipDate: ec.user.nowTimestamp
        })
        make("mantle.shipment.ShipmentItem", {shipmentId: SHIPPED, productId, quantity: 2})
        make("mantle.shipment.ShipmentItemSource", {
            shipmentItemSourceId: SHIPPED,
            shipmentId: SHIPPED,
            productId,
            orderId: SHIPPED,
            orderItemSeqId: "01",
            quantity: 2
        })
        make("mantle.shipment.ShipmentPackage", {shipmentId: SHIPPED, shipmentPackageSeqId: "01"})
        make("mantle.shipment.ShipmentRouteSegment", {shipmentId: SHIPPED, shipmentRouteSegmentSeqId: "01"})
        make("mantle.shipment.ShipmentPackageRouteSeg", {
            shipmentId: SHIPPED,
            shipmentPackageSeqId: "01",
            shipmentRouteSegmentSeqId: "01",
            trackingCode: "QTRSPEC-TRACK"
        })
        // an accepted quote under change: placed, so never a quote draft
        order(CHANGING, "OrderBeingChanged", {orderPurposeEnumId: "OrpSalesQuote", placedDate: ec.user.nowTimestamp})
        make("moqui.security.UserGroup", {userGroupId: VIEWER, description: "Quote spec viewer"})
        for (const userPermissionId of ["SALES_VIEW", "SALES_TEAM_VIEW"])
            make("moqui.security.UserGroupPermission", {userGroupId: VIEWER, userPermissionId, fromDate: 0})
        make("mantle.party.Party", {partyId: VIEWER, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: VIEWER, firstName: "Quote", lastName: "Viewer"})
        make("moqui.security.UserAccount", {
            userId: VIEWER,
            username: VIEWER,
            partyId: VIEWER,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userId: VIEWER, userGroupId: VIEWER, fromDate: 0})
        for (const toPartyId of [SELLER, RULE_ORG])
            make("mantle.party.PartyRelationship", {
                fromPartyId: VIEWER,
                toPartyId,
                relationshipTypeEnumId: "PrtAgent",
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
    }
})

feature(
    "a quote's Edit and lines on Order Detail go through update#Quote and store#QuoteLine, a line deleted by delete#QuoteLine",
    {
        when() {
            const revision = () => String(one("mantle.order.OrderHeader", {orderId: draftId}).orderRevision)
            const edit = post(base + "OrderDetail/actOnQuote", {
                orderId: draftId,
                quoteAction: "update",
                orderRevision: revision(),
                orderName: "QTRSPEC edited",
                validThruDate: days(20)
            })
            const stale = post(base + "OrderDetail/actOnQuote", {
                orderId: draftId,
                quoteAction: "update",
                orderRevision: "0",
                orderName: "QTRSPEC stale"
            })
            const noReason = post(base + "OrderDetail/addLine", {
                orderId: draftId,
                orderPartSeqId: "01",
                orderRevision: revision(),
                productId,
                quantity: "1",
                unitAmount: "0.5"
            })
            const added = post(base + "OrderDetail/addLine", {
                orderId: draftId,
                orderPartSeqId: "01",
                orderRevision: revision(),
                productId,
                quantity: "2"
            })
            const line = rows("mantle.order.OrderItem", {orderId: draftId, itemTypeEnumId: "ItemProduct"})[0]
            const changed = post(base + "OrderDetail/updateItem", {
                orderId: draftId,
                orderItemSeqId: line?.orderItemSeqId,
                expectedOrderRevision: revision(),
                quantity: "3",
                unitAmount: String(line?.unitAmount ?? "")
            })
            const afterChange = one("mantle.order.OrderItem", {orderId: draftId, orderItemSeqId: line?.orderItemSeqId})
            const deleted = post(base + "OrderDetail/deleteItem", {
                orderId: draftId,
                orderItemSeqId: line?.orderItemSeqId,
                expectedOrderRevision: revision()
            })
            return {
                edit,
                stale,
                noReason,
                added,
                changed,
                afterChange,
                deleted,
                header: one("mantle.order.OrderHeader", {orderId: draftId}),
                part: one("mantle.order.OrderPart", {orderId: draftId, orderPartSeqId: "01"}),
                lines: rows("mantle.order.OrderItem", {orderId: draftId, itemTypeEnumId: "ItemProduct"}).length
            }
        },
        then({edit, stale, noReason, added, changed, afterChange, deleted, header, part, lines}) {
            edit.errors == "" && header.orderName == "QTRSPEC edited" && part.validThruDate != null
            stale.errors.includes("REVISION_CHANGED")
            // Mantle's quote reason, not the order's PRICE_REASON_REQUIRED
            noReason.errors.includes("OVERRIDE_REASON_REQUIRED")
            added.errors == "" && changed.errors == ""
            String(afterChange.quantity) == "3"
            deleted.errors == "" && lines == 0
        }
    }
)

feature(
    "a proposed quote is declined only with a reason, accepted as a placed order, and its confirmation resent to a checked address",
    {
        when() {
            const decline = post(base + "OrderDetail/actOnQuote", {
                orderId: OUT,
                quoteAction: "decline",
                reason: " ",
                operationKey: "QTRSPEC-D1"
            })
            const afterDecline = one("mantle.order.OrderHeader", {orderId: OUT}).statusId
            const accept = post(base + "OrderDetail/actOnQuote", {
                orderId: OUT,
                quoteAction: "accept",
                otherPartyOrderId: "QTR-PO-1",
                operationKey: "QTRSPEC-A1"
            })
            const accepted = one("mantle.order.OrderHeader", {orderId: OUT})
            const resend = post(base + "OrderDetail/resendConfirmation", {
                orderId: OUT,
                toAddress: "nobody@qtrspec.example.test",
                operationKey: "QTRSPEC-R1"
            })
            // once placed it is an order: Order Detail's kind
            const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
            const kind = sys(() => screens.kindOf(accepted, one("mantle.order.OrderPart", {orderId: OUT, orderPartSeqId: "01"})))
            return {
                decline,
                afterDecline,
                accept,
                accepted,
                resend,
                kind,
                ref: one("mantle.order.OrderPart", {orderId: OUT, orderPartSeqId: "01"}).otherPartyOrderId
            }
        },
        then({decline, afterDecline, accept, accepted, resend, kind, ref}) {
            decline.errors.includes("REASON_REQUIRED") && afterDecline == "OrderProposed"
            accept.errors == "" && accept.messages.includes("accepted")
            accepted.placedDate != null && ["OrderPlaced", "OrderApproved", "OrderHold"].includes(accepted.statusId)
            ref == "QTR-PO-1"
            !kind.quote && kind.sales
            // the screen's resend is Mantle's: an address that is not the customer's is refused
            resend.errors.includes("RECIPIENT_UNCHECKED")
        }
    }
)

feature(
    "the approval rules screen stores a rule and the settings through Mantle, and a placed order's approval reads the rule it meets",
    {
        when() {
            const noReason = post(base + "ApprovalRules/storeRule", {
                organizationPartyId: RULE_ORG,
                purposeEnumId: "SapOrder",
                ruleTypeEnumId: "SarAmount",
                thresholdAmount: "1000",
                currencyUomId: "USD"
            })
            const stored = post(base + "ApprovalRules/storeRule", {
                organizationPartyId: RULE_ORG,
                purposeEnumId: "SapOrder",
                ruleTypeEnumId: "SarAmount",
                thresholdAmount: "1000",
                currencyUomId: "USD",
                description: "QTRSPEC big orders",
                changeReason: "Spec rule"
            })
            const settings = post(base + "ApprovalRules/storeSettings", {
                organizationPartyId: RULE_ORG,
                orderApprovalRequired: "Y",
                approveNetTermsOrders: "N",
                responsePoRequired: "N",
                changeReason: "Spec settings"
            })
            const settingsAgain = post(base + "ApprovalRules/storeSettings", {
                organizationPartyId: RULE_ORG,
                revision: String(
                    Number(rows("mantle.sales.policy.SalesPolicy", {organizationPartyId: RULE_ORG})[0]?.lastUpdatedStamp ?? "")
                ),
                orderApprovalRequired: "Y",
                approveNetTermsOrders: "N",
                responsePoRequired: "N",
                changeReason: "Spec settings again"
            })
            // the one render, as a reader: the rules, and neither New rule nor Settings
            const page = post(base + "ApprovalRules", {organizationPartyId: RULE_ORG}, "html", true)
            const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
            const header = one("mantle.order.OrderHeader", {orderId: RULE_ORDER})
            const kind = sys(() =>
                screens.kindOf(header, one("mantle.order.OrderPart", {orderId: RULE_ORDER, orderPartSeqId: "01"}))
            )
            const approval = sys(() => screens.approvalOf(RULE_ORDER, kind, "OrderPlaced"))
            // the reader may not decide the rule: Approve is not offered on its order
            signIn(VIEWER)
            const viewerApproval = sys(() => screens.approvalOf(RULE_ORDER, kind, "OrderPlaced"))
            signIn("john.doe")
            const open = [{state: "required", canDecide: false, ruleText: "R"}]
            const rules = rows("mantle.approval.ApprovalPolicy", {organizationPartyId: RULE_ORG})
            // a quote rule with a group of approvers, then edited with none: any sales approver of the organization
            const quoteRule = () =>
                Array.from(
                    ec.service
                        .sync()
                        .name("mantle.order.SalesApprovalServices.find#SalesApprovalPolicies")
                        .parameters({organizationPartyId: RULE_ORG})
                        .disableAuthz()
                        .call().ruleList
                ).find(rule => rule.purposeEnumId === "SapQuote")
            const discount = {organizationPartyId: RULE_ORG, discountPercent: "5", changeReason: "Spec approvers"}
            const grouped = post(base + "ApprovalRules/storeRule", {
                ...discount,
                purposeEnumId: "SapQuote",
                ruleTypeEnumId: "SarDiscount",
                approverUserGroupId: "ADMIN"
            })
            const before = quoteRule()
            const emptied = post(base + "ApprovalRules/storeRule", {
                ...discount,
                approvalPolicyId: before?.approvalPolicyId,
                revision: before?.revision,
                approverUserGroupId: ""
            })
            const after = quoteRule()
            ec.message.clearAll()
            return {
                approvers: {errors: grouped.errors + emptied.errors, before: before?.approverUserGroupId, after: after?.approverUserGroupId},
                noReason,
                stored,
                settings,
                settingsAgain,
                page,
                approval,
                viewerApproval,
                viewerState: screens.approveState(viewerApproval, kind),
                // as Mantle decides it: no purpose, approve#Order, which refuses open rules only with the gate on
                noPurposeOff: screens.approveState({gateOn: false, rows: open}, {noPurpose: true}),
                noPurposeOn: screens.approveState({gateOn: true, rows: open}, {noPurpose: true}),
                rules,
                policies: rows("mantle.sales.policy.SalesPolicy", {organizationPartyId: RULE_ORG})
            }
        },
        then({
            noReason,
            stored,
            settings,
            settingsAgain,
            page,
            approval,
            viewerApproval,
            viewerState,
            noPurposeOff,
            noPurposeOn,
            rules,
            policies,
            approvers
        }) {
            approvers.errors == "" && approvers.before == "ADMIN" && approvers.after == null
            noReason.errors.includes("REASON_REQUIRED")
            stored.errors == "" && settings.errors == "" && rules.length == 1
            // the same settings again write no new version
            settingsAgain.errors == "" && policies.length == 1 && policies[0].orderApprovalRequired == "Y"
            page.status == 200 && page.errors == ""
            page.output.includes("Total at or above") && page.output.includes("QTRSPEC big orders")
            !page.output.includes("NewRuleDialog") && !page.output.includes("SettingsDialog")
            approval != null && approval.gateOn && approval.rows.length == 1 && approval.rows[0].state != "approved"
            approval.rows[0].ruleText.includes("Total at or above")
            viewerApproval != null && viewerApproval.rows[0].canDecide == false
            viewerState.blocked == true
            noPurposeOff.blocked == false && noPurposeOn.blocked == true
        }
    }
)

feature("an order lists its shipments with tracking, the billing queues are counted and a quote's row is a quote", {
    when() {
        const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
        const queues = ec.resource.script("component://mr-marble/template/order/OrderQueues.js")
        return {
            shipments: sys(() => screens.shipmentsOf(SHIPPED)),
            invoiceCount: sys(() => queues.queueCount("MARBLE_ORD_INVOICE")),
            billCount: sys(() => queues.queueCount("MARBLE_PO_BILL")),
            // the list's own find of each (its ids): the same parts
            invoiceListed: sys(() => queues.queueFind("MARBLE_ORD_INVOICE").count()),
            billListed: sys(() => queues.queueFind("MARBLE_PO_BILL").count()),
            draftCount: sys(() => queues.queueCount("MARBLE_QUOTE_DRAFTS")),
            draftListed: sys(() => queues.queueFind("MARBLE_QUOTE_DRAFTS").count()),
            changing: sys(() => queues.queueFind("MARBLE_QUOTE_DRAFTS").condition("orderId", CHANGING).list().length),
            counted: queues.QUEUES.filter(queue => queue.count === false).length,
            quoteRow: queues.rowKind(SELLER, CUSTOMER, "OrpSalesQuote", null).kind,
            placedRow: queues.rowKind(SELLER, CUSTOMER, "OrpSalesQuote", ec.user.nowTimestamp).kind,
            drafts: sys(() => queues.queueFind("MARBLE_QUOTE_DRAFTS").condition("orderId", draftId).list().length)
        }
    },
    then({
        shipments,
        invoiceCount,
        billCount,
        invoiceListed,
        billListed,
        draftCount,
        draftListed,
        changing,
        counted,
        quoteRow,
        placedRow,
        drafts
    }) {
        shipments.length == 1
        shipments[0].shipmentId == SHIPPED
        shipments[0].trackingText == "QTRSPEC-TRACK"
        shipments[0].lineCount == 1 && shipments[0].statusText != ""
        invoiceCount == invoiceListed && billCount == billListed && counted == 0
        draftCount == draftListed && draftCount >= 1 && changing == 0
        quoteRow == "QT" && placedRow == "SO"
        drafts == 1
    }
})

feature("a quote is refused by the order's generic verbs, its own verbs refuse an order, and what a reader may do with it", {
    when() {
        const screens = ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
        const kindOf = orderId =>
            sys(() =>
                screens.kindOf(
                    one("mantle.order.OrderHeader", {orderId}),
                    one("mantle.order.OrderPart", {orderId, orderPartSeqId: "01"})
                )
            )
        const propose = post(base + "OrderDetail/proposeOrder", {orderId: draftId})
        const header = post(base + "OrderDetail/updateOrderHeader", {orderId: draftId, orderName: "QTRSPEC generic"})
        const selection = post(base + "FindOrder/actOnSelected", {
            selectedOrderParts: draftId + ":01",
            selectedAction: "place",
            keep: "{}"
        })
        const notQuote = post(base + "OrderDetail/actOnQuote", {orderId: RULE_ORDER, quoteAction: "withdraw", reason: "Spec"})
        const adminCan = sys(() => screens.quoteCanOf(draftId, kindOf(draftId)))
        signIn(VIEWER)
        const viewerCan = sys(() => screens.quoteCanOf(draftId, kindOf(draftId)))
        signIn("john.doe")
        return {
            propose,
            header,
            selection,
            notQuote,
            adminCan,
            viewerCan,
            orderCan: screens.quoteCanOf(RULE_ORDER, kindOf(RULE_ORDER)),
            draft: one("mantle.order.OrderHeader", {orderId: draftId})
        }
    },
    then({propose, header, selection, notQuote, adminCan, viewerCan, orderCan, draft}) {
        propose.errors.includes("is a quote") && header.errors.includes("is a quote")
        draft.statusId == "OrderOpen" && draft.orderName != "QTRSPEC generic"
        selection.messages.includes("not placed") && selection.messages.includes("it is a quote")
        notQuote.errors.includes("is not a quote")
        adminCan.quoteFound == true && adminCan.canWithdraw == false
        // a reader sees the quote and may not change it
        viewerCan.quoteFound == true && !viewerCan.canPropose && !viewerCan.canSend && !viewerCan.canRevise
        Object.keys(orderCan).length == 0
    }
})
