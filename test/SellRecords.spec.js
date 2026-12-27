// Round 3's sales and buying ports (plan/MR-Upgrade.md §6.2 C, §6.3 C, §6.5 C; plan/impl-r3-sell.md), where the screens' wiring
// is the logic: Order Detail makes an approved sales order recurring through Mantle's store#SalesRecurrence (a copy is the base),
// shows the base's state and pauses, resumes, ends it and makes its due order through change#SalesRecurrence at its revision; a
// purchase order's acknowledgement and a line's promise go through record#Acknowledgement; a customer agreement is made, given
// its signer and price, activated, renewed and ended through SalesAgreementServices, and its direct edit is refused; Find Order's
// Recurring and PO unacknowledged queues find their orders. Each refusal for a reader who may not (SALES_TEAM_VIEW alone), and
// another organization's base unseen. The rules themselves are Mantle's and tested there (SalesRecurrence, PurchaseRevisions,
// SalesAgreements).
// Run: ./moq test mr-marble --spec SellRecords
const webroot = "component://webroot/screen/webroot.xml"
const SELLER = "ORG_ZIZI_RETAIL"
const OTHER_ORG = "SPEC_RSA_ORG"
const CUSTOMER = "SPEC_RSA_CUST"
const SUPPLIER = "SPEC_RSA_SUPP"
const PRODUCT = "SPEC_RSA_PROD"
const SOURCE = "SPEC_RSA_SO"
const PURCHASE = "SPEC_RSA_PO"
const UNACKED = "SPEC_RSA_PO2"
const OTHER_BASE = "SPEC_RSA_OBASE"
const NO_PURPOSE = "SPEC_RSA_NP"
const CONTACT = "SPEC_RSA_CONTACT"
const PURCHASE_AGREEMENT = "SPEC_RSA_PAGR"
// a Sales reader of the seller only, who keeps no recurrence, agreement or purchase order
const VIEWER = "SPEC_RSA_VIEWER"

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
const dateText = date => ec.l10n.format(date, "yyyy-MM-dd HH:mm")
const recurrence = () => ec.resource.script("component://mr-marble/template/order/OrderRecurrence.js")
const screens = () => ec.resource.script("component://mr-marble/template/order/OrderScreens.js")
// as the viewer, with the screens' artifact authorization off (the viewer is in no Marble group): Mantle's rules as the user
function asViewer(run) {
    signIn(VIEWER)
    try {
        return sys(run)
    } finally {
        signIn("john.doe")
    }
}
// a post to a transition (or a render), with its messages and errors
function post(path, parameters, mode = null) {
    let test = ec.screen.makeTest().rootScreen(webroot)
    if (mode) test = test.renderMode(mode)
    const out = test.render(path, parameters, mode ? null : "post")
    const result = {
        output: String(out.output || ""),
        errors: Array.from(out.errorMessages || []).join(" | "),
        messages: Array.from(ec.message.messages || []).join(" | ")
    }
    ec.message.clearAll()
    return result
}
const viewerPost = (path, parameters) => asViewer(() => post(path, parameters))
// an order of one part, of the vendor to the customer, with its lines
function order(orderId, statusId, vendorPartyId, customerPartyId, values = {}, lines = 1) {
    make(
        "mantle.order.OrderHeader",
        Object.assign(
            {orderId, statusId, currencyUomId: "USD", entryDate: ec.user.nowTimestamp, orderRevision: 1, grandTotal: 10},
            values
        )
    )
    make("mantle.order.OrderPart", {orderId, orderPartSeqId: "01", statusId, vendorPartyId, customerPartyId, partTotal: 10})
    for (let line = 1; line <= lines; line++)
        make("mantle.order.OrderItem", {
            orderId,
            orderItemSeqId: "0" + line,
            orderPartSeqId: "01",
            itemTypeEnumId: "ItemProduct",
            productId: PRODUCT,
            itemDescription: "RSASPEC line",
            quantity: 2,
            unitAmount: 5,
            requiredByDate: days(10)
        })
    ec.message.clearErrors()
}
const organization = (partyId, name, roleTypeId) => {
    make("mantle.party.Party", {partyId, pseudoId: partyId, partyTypeEnumId: "PtyOrganization"})
    make("mantle.party.Organization", {partyId, organizationName: name})
    make("mantle.party.PartyRole", {partyId, roleTypeId})
}
const header = orderId => one("mantle.order.OrderHeader", {orderId})
// an order's cadence: its recurrence's (OrderRecurrence, Mantle's extension of the order, K5), or null
const cadenceOf = orderId => one("mantle.order.OrderRecurrence", {orderId})?.recurCronExpression ?? null
const baseOf = () =>
    rows("mantle.order.OrderHeader", {orderPurposeEnumId: "OrpRecurringTemplate"}).find(row =>
        String(row.orderName || "").startsWith("RSASPEC source")
    )

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        organization(CUSTOMER, "Rsaspec Customer", "Customer")
        organization(SUPPLIER, "Rsaspec Supplier", "Supplier")
        organization(OTHER_ORG, "Rsaspec Other Seller", "OrgInternal")
        make("mantle.ledger.config.PartyAcctgPreference", {organizationPartyId: OTHER_ORG, baseCurrencyUomId: "USD"})
        make("mantle.product.Product", {productId: PRODUCT, productName: "Rsaspec service", productTypeEnumId: "PtService"})
        // an approved sales order to repeat, a sent purchase order and another, a base of another seller's
        order(SOURCE, "OrderApproved", SELLER, CUSTOMER, {orderName: "RSASPEC source", placedDate: ec.user.nowTimestamp})
        order(PURCHASE, "OrderSent", SUPPLIER, SELLER, {placedDate: ec.user.nowTimestamp}, 2)
        order(UNACKED, "OrderSent", SUPPLIER, SELLER, {placedDate: ec.user.nowTimestamp})
        order(OTHER_BASE, "OrderApproved", OTHER_ORG, CUSTOMER, {
            orderName: "RSASPEC other base",
            orderPurposeEnumId: "OrpRecurringTemplate"
        })
        make("mantle.order.OrderRecurrence", {orderId: OTHER_BASE, recurCronExpression: "0 0 6 1 * ?", recurRevision: 1})
        // an approved sale with no purpose (as made before D10), a contact of the customer, a purchase agreement
        order(NO_PURPOSE, "OrderApproved", SELLER, CUSTOMER, {placedDate: ec.user.nowTimestamp})
        make("mantle.party.Party", {partyId: CONTACT, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: CONTACT, firstName: "Rsaspec", lastName: "Contact"})
        make("mantle.party.PartyRelationship", {
            fromPartyId: CONTACT,
            toPartyId: CUSTOMER,
            relationshipTypeEnumId: "PrtContact",
            fromDate: 0
        })
        make("mantle.party.agreement.Agreement", {
            agreementId: PURCHASE_AGREEMENT,
            agreementTypeEnumId: "AgrPurchase",
            organizationPartyId: SELLER,
            otherPartyId: CUSTOMER,
            description: "RSASPEC purchase agreement"
        })
        make("moqui.security.UserGroup", {userGroupId: VIEWER, description: "Sell records spec viewer"})
        for (const userPermissionId of ["SALES_VIEW", "SALES_TEAM_VIEW"])
            make("moqui.security.UserGroupPermission", {userGroupId: VIEWER, userPermissionId, fromDate: 0})
        make("mantle.party.Party", {partyId: VIEWER, partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: VIEWER, firstName: "Sell", lastName: "Viewer"})
        make("moqui.security.UserAccount", {
            userId: VIEWER,
            username: VIEWER,
            partyId: VIEWER,
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        make("moqui.security.UserGroupMember", {userId: VIEWER, userGroupId: VIEWER, fromDate: 0})
        make("mantle.party.PartyRelationship", {
            fromPartyId: VIEWER,
            toPartyId: SELLER,
            relationshipTypeEnumId: "PrtAgent",
            toRoleTypeId: "OrgInternal",
            fromDate: 0
        })
    }
})

feature(
    "an approved sales order is made recurring through Mantle; its base is paused, resumed, made now and ended at its revision",
    {
        when() {
            const offers = {
                source: sys(() =>
                    recurrence().of(
                        SOURCE,
                        header(SOURCE),
                        screens().kindOf(header(SOURCE), one("mantle.order.OrderPart", {orderId: SOURCE}))
                    )
                ),
                purchase: sys(() =>
                    recurrence().of(
                        PURCHASE,
                        header(PURCHASE),
                        screens().kindOf(header(PURCHASE), one("mantle.order.OrderPart", {orderId: PURCHASE}))
                    )
                )
            }
            const started = post("apps/marble/Order/OrderDetail/storeRecurrence", {
                orderId: SOURCE,
                frequency: "monthly",
                dayOfMonth: "1",
                hourOfDay: "6",
                recurFromDate: dateText(days(-70))
            })
            const base = baseOf()
            const rowOf = () => sys(() => recurrence().baseRow(base.orderId, header(base.orderId)))
            const first = rowOf()
            // an approved base keeps its lines: a change of them is proposed
            const proposal = sys(() => {
                const parts = rows("mantle.order.OrderPart", {orderId: base.orderId})
                const {sales} = screens().kindOf(header(base.orderId), parts[0])
                const {text, byPart} = screens().approvedOrder(base.orderId, parts)
                const {statusId} = header(base.orderId)
                const offered = screens().offersChange({act: true, sales, statusId, editable: !text, lineLocked: false})
                return {text, close: byPart[parts[0].orderPartSeqId].close, offered}
            })
            const viewerRow = asViewer(() => recurrence().baseRow(base.orderId, header(base.orderId)))
            const otherForViewer = asViewer(() => recurrence().baseRow(OTHER_BASE, header(OTHER_BASE)))
            const otherForAdmin = sys(() => recurrence().baseRow(OTHER_BASE, header(OTHER_BASE)))
            const change = (parameters, viewer = false) =>
                (viewer ? viewerPost : post)(
                    "apps/marble/Order/OrderDetail/changeRecurrence",
                    Object.assign({orderId: base.orderId}, parameters)
                )
            const made = change({operation: "retry", recurRevision: first.recurRevision, operationKey: "RSASPEC-R1"})
            const madeAgain = change({operation: "retry", recurRevision: first.recurRevision, operationKey: "RSASPEC-R1"})
            const children = rows("mantle.order.OrderHeader", {parentOrderId: base.orderId})
            const viewerPause = change({operation: "pause", recurRevision: rowOf().recurRevision, reason: "viewer"}, true)
            const noReason = change({operation: "pause", recurRevision: rowOf().recurRevision})
            const paused = change({operation: "pause", recurRevision: rowOf().recurRevision, reason: "Customer on holiday"})
            const pausedRow = rowOf()
            const stale = change({operation: "resume", recurRevision: first.recurRevision})
            const resumed = change({operation: "resume", recurRevision: rowOf().recurRevision})
            const resumedRow = rowOf()
            const ended = change({operation: "end", recurRevision: rowOf().recurRevision, reason: "Contract over"})
            const endedRow = rowOf()
            // Marble's own schedule is refused on a base of Sales'
            const inPlace = post("apps/marble/Order/OrderDetail/updateOrderRecur", {
                orderId: base.orderId,
                recurCronExpression: "0 0 2 ? * MON"
            })
            // nor on an approved sale with no purpose, which Mantle would read as a base
            const noPurpose = post("apps/marble/Order/OrderDetail/updateOrderRecur", {
                orderId: NO_PURPOSE,
                recurCronExpression: "0 0 2 ? * MON",
                recurAutoInvoice: "Y"
            })
            // Find Order leaves the base out of its list, and its selection refuses to close it
            const listed = sys(() =>
                ec.entity
                    .find("mantle.order.OrderPartFindView")
                    .condition(ec.resource.script("component://mr-marble/template/order/OrderQueues.js").condition({}))
                    .condition("orderId", "in", [base.orderId, SOURCE])
                    .selectField("orderId")
                    .distinct(true)
                    .list()
                    .map(row => row.orderId)
            )
            const closed = post("apps/marble/Order/FindOrder/actOnSelected", {
                selectedOrderParts: base.orderId + ":01",
                selectedAction: "close",
                operationKey: "RSASPEC-C1"
            })
            const queued = sys(() =>
                ec.resource
                    .script("component://mr-marble/template/order/OrderQueues.js")
                    .queueFind("MARBLE_ORD_RECUR")
                    .condition("orderId", "in", [base.orderId, SOURCE, OTHER_BASE])
                    .list()
                    .map(row => row.orderId)
                    .sort()
            )
            return {
                offers,
                started,
                base,
                first,
                proposal,
                viewerRow,
                otherForViewer,
                otherForAdmin,
                made,
                madeAgain,
                children,
                viewerPause,
                noReason,
                paused,
                pausedRow,
                stale,
                resumed,
                resumedRow,
                ended,
                endedRow,
                inPlace,
                noPurpose,
                listed,
                closed,
                queued
            }
        },
        then({
            offers,
            started,
            base,
            first,
            proposal,
            viewerRow,
            otherForViewer,
            otherForAdmin,
            made,
            madeAgain,
            children,
            viewerPause,
            noReason,
            paused,
            pausedRow,
            stale,
            resumed,
            resumedRow,
            ended,
            endedRow,
            inPlace,
            noPurpose,
            listed,
            closed,
            queued
        }) {
            // a sale is made recurring through Mantle, a purchase order keeps Marble's own schedule
            offers.source.repeat && !offers.source.inPlace && offers.source.row == null
            !offers.purchase.repeat && offers.purchase.inPlace
            started.errors == "" && base != null && base.orderId != SOURCE && cadenceOf(SOURCE) == null
            first.state == "active" && first.canPause && first.canRetry
            proposal.text.endsWith("; propose a change of it. Warehouse moves where it ships from")
            proposal.close.includes("; propose a change of it") && proposal.offered == true
            // the reader sees the base and may not change it; another organization's base is not the reader's
            viewerRow != null && !viewerRow.canPause && otherForViewer == null && otherForAdmin != null
            // the due order made once for its occurrence (or its failure recorded on the base), the second click the same
            made.errors == "" && children.length == 1 && made.messages.includes(children[0].orderId)
            madeAgain.errors == ""
            viewerPause.errors.includes("PERMISSION_DENIED")
            noReason.errors.includes("REASON_REQUIRED")
            paused.errors == "" && pausedRow.state == "paused"
            stale.errors.includes("REVISION_CHANGED")
            resumed.errors == "" && resumedRow.state == "active"
            ended.errors == "" && endedRow.state == "ended" && !endedRow.canEnd
            queued.includes(base.orderId) && !queued.includes(SOURCE)
            inPlace.errors.includes("recurring order of Sales") && cadenceOf(base.orderId) == "0 0 6 1 * ?"
            noPurpose.errors.includes("make it recurring with Recurring") && cadenceOf(NO_PURPOSE) == null
            listed == [SOURCE]
            closed.messages.includes("a recurring order") && header(base.orderId).statusId == "OrderApproved"
        }
    }
)

feature("a purchase order's acknowledgement and a line's promise go through record#Acknowledgement at its revision", {
    when() {
        // the order's revision as the page reads it (its lines counted it)
        const revision = String(header(PURCHASE).orderRevision)
        const ack = parameters =>
            post(
                "apps/marble/Order/OrderDetail/recordAcknowledgement",
                Object.assign({orderId: PURCHASE, orderRevision: revision}, parameters)
            )
        const viewer = viewerPost("apps/marble/Order/OrderDetail/recordAcknowledgement", {
            orderId: PURCHASE,
            orderRevision: revision
        })
        const noReason = ack({acknowledgementEnumId: "PakChanged"})
        const stale = ack({orderRevision: "0", acknowledgementEnumId: "PakAccepted"})
        const before = sys(() =>
            ec.resource
                .script("component://mr-marble/template/order/OrderQueues.js")
                .queueFind("MARBLE_PO_UNACK")
                .condition("orderId", "in", [PURCHASE, UNACKED])
                .list()
                .map(row => row.orderId)
                .sort()
        )
        // a line's promise before the revision is acknowledged: refused (Mantle would record it as accepted)
        const early = post("apps/marble/Order/OrderDetail/PromiseItem/recordPromise", {
            orderId: UNACKED,
            orderItemSeqId: "01",
            orderRevision: String(header(UNACKED).orderRevision),
            promisedQuantity: "1"
        })
        const recorded = ack({
            acknowledgementEnumId: "PakAccepted",
            otherPartyOrderId: "RSA-SO-77",
            promisedDate: "2027-01-15",
            operationKey: "RSASPEC-A1"
        })
        const promise = post("apps/marble/Order/OrderDetail/PromiseItem/recordPromise", {
            orderId: PURCHASE,
            orderItemSeqId: "02",
            orderRevision: revision,
            promisedQuantity: "1"
        })
        const after = sys(() =>
            ec.resource
                .script("component://mr-marble/template/order/OrderQueues.js")
                .queueFind("MARBLE_PO_UNACK")
                .condition("orderId", "in", [PURCHASE, UNACKED])
                .list()
                .map(row => row.orderId)
                .sort()
        )
        const part = one("mantle.order.OrderPart", {orderId: PURCHASE, orderPartSeqId: "01"})
        const state = sys(() =>
            ec.resource
                .script("component://mr-marble/template/order/PurchaseAcknowledgement.js")
                .stateOf(header(PURCHASE), [part], {purchase: true})
        )
        return {
            viewer,
            noReason,
            stale,
            before,
            recorded,
            promise,
            after,
            part,
            state,
            revision,
            early,
            lines: rows("mantle.order.OrderItem", {orderId: PURCHASE})
        }
    },
    then({viewer, noReason, stale, before, recorded, promise, after, part, state, revision, early, lines}) {
        early.errors.includes("acknowledgement of revision") &&
            one("mantle.order.OrderPart", {orderId: UNACKED}).acknowledgedRevision == null
        viewer.errors.includes("PERMISSION_DENIED")
        noReason.errors.includes("REASON_REQUIRED")
        stale.errors.includes("SUPERSEDED_REVISION")
        before == [PURCHASE, UNACKED]
        recorded.errors == "" &&
            String(part.acknowledgedRevision) == revision &&
            part.acknowledgementEnumId == "PakAccepted" &&
            part.otherPartyOrderId == "RSA-SO-77"
        lines.every(line => line.promisedDate != null)
        promise.errors == "" && String(lines.find(line => line.orderItemSeqId == "02").promisedQuantity) == "1"
        state.acknowledged && !state.warning && state.text.includes("Accepted")
        after == [UNACKED]
    }
})

feature("a purchase agreement is made a draft, and its dates, terms and items count its revision; another type is the organization's", {
    when() {
        const at = "apps/marble/Party/PartyAgreements/"
        const found = description => rows("mantle.party.agreement.Agreement", {description})[0]
        const make = (agreementTypeEnumId, otherPartyId, description) =>
            post(at + "FindAgreement/createAgreement", {
                partyId: otherPartyId,
                otherPartyId,
                agreementTypeEnumId,
                organizationPartyId: SELLER,
                description
            })
        const created = make("AgrPurchase", SUPPLIER, "RSASPEC supply")
        const drafted = found("RSASPEC supply")
        const agreementId = drafted?.agreementId
        const act = (name, parameters) => post(at + "EditAgreement/" + name, Object.assign({agreementId}, parameters))
        const errors = [
            act("createTerm", {termTypeEnumId: "", termText: "Delivered at the dock"}),
            act("createAgreementItem", {productId: PRODUCT, quantity: "10"}),
            act("updateAgreement", {agreementTypeEnumId: "AgrPurchase", description: "RSASPEC supply", textData: "The text"})
        ].map(row => row.errors)
        const term = rows("mantle.party.agreement.AgreementTerm", {agreementId})[0]
        const item = rows("mantle.party.agreement.AgreementItem", {agreementId})[0]
        const counted = one("mantle.party.agreement.Agreement", {agreementId})
        // as its approval leaves it: a change is a new revision, and an approved term is ended
        sys(() =>
            ec.service
                .sync()
                .name("update#mantle.party.agreement.Agreement")
                .parameters({agreementId, statusId: "AgmStActive", approvedRevision: counted.agreementRevision})
                .call()
        )
        errors.push(act("deleteTerm", {agreementTermId: term.agreementTermId}).errors)
        const other = make("AgrOther", SUPPLIER, "RSASPEC other")
        return {
            created,
            drafted,
            errors,
            term,
            item,
            counted,
            ended: one("mantle.party.agreement.AgreementTerm", {agreementTermId: term.agreementTermId}),
            changed: one("mantle.party.agreement.Agreement", {agreementId}),
            other,
            otherRow: found("RSASPEC other")
        }
    },
    then({created, drafted, errors, term, item, counted, ended, changed, other, otherRow}) {
        created.errors == "" && drafted.statusId == "AgmStDraft" && drafted.agreementRevision == 1
        errors.join("") == ""
        term.termText == "Delivered at the dock" && item.productId == PRODUCT
        counted.agreementRevision == 3 && counted.textData == "The text"
        ended.thruDate != null
        changed.agreementRevision == 4 && changed.approvedRevision == 3
        other.errors == "" && otherRow.organizationPartyId == SELLER
    }
})

feature("a customer agreement is made, completed, activated, renewed and ended through SalesAgreementServices", {
    when() {
        const at = "apps/marble/Customer/PartyAgreements/"
        const created = post(at + "FindAgreement/createAgreement", {
            partyId: CUSTOMER,
            otherPartyId: CUSTOMER,
            agreementTypeEnumId: "AgrSales",
            organizationPartyId: SELLER,
            description: "RSASPEC agreement"
        })
        const agreement = rows("mantle.party.agreement.Agreement", {description: "RSASPEC agreement"})[0]
        const agreementId = agreement?.agreementId
        const revision = () => String(one("mantle.party.agreement.Agreement", {agreementId}).agreementRevision ?? 1)
        const act = (name, parameters) =>
            post(at + "EditAgreement/" + name, Object.assign({agreementId, agreementRevision: revision()}, parameters))
        const tooSoon = act("activateAgreement", {acceptanceEvidence: "Signed by phone"})
        const signer = act("storeAgreementParty", {signerPartyId: CUSTOMER, roleTypeId: "AgreementSigner"})
        // the party chosen, and not the page's customer
        const signers = () =>
            rows("mantle.party.agreement.AgreementParty", {agreementId})
                .map(row => row.partyId)
                .sort()
                .join()
        act("storeAgreementParty", {signerPartyId: SELLER, roleTypeId: "AgreementSigner"})
        const both = signers()
        act("storeAgreementParty", {signerPartyId: SELLER, roleTypeId: "AgreementSigner", remove: "true"})
        const left = signers()
        const item = act("storeAgreementItem", {productId: PRODUCT, price: "9.50"})
        // the one html render of Edit Agreement: the draft with its needs (the acceptance) and its actions
        const page = post(at + "EditAgreement", {agreementId, partyId: CUSTOMER}, "html")
        const direct = post(at + "EditAgreement/updateAgreement", {agreementId, description: "RSASPEC direct"})
        const activated = act("activateAgreement", {acceptanceEvidence: "Signed by phone"})
        const active = one("mantle.party.agreement.Agreement", {agreementId})
        const viewerEnd = viewerPost(at + "EditAgreement/endAgreement", {
            agreementId,
            agreementRevision: revision(),
            reason: "viewer"
        })
        const renewed = act("renewAgreement", {description: "RSASPEC renewal"})
        const renewal = rows("mantle.party.agreement.AgreementAssoc", {agreementId, agreementAssocTypeEnumId: "AatRenewal"})[0]
        const endNoReason = act("endAgreement", {})
        const ended = act("endAgreement", {reason: "Replaced"})
        // a purchase agreement is not Sell's (nor the reader's): no direct edit, no New of its type
        const purchaseEdit = viewerPost(at + "EditAgreement/updateAgreement", {
            agreementId: PURCHASE_AGREEMENT,
            description: "RSASPEC changed"
        })
        const purchaseNew = viewerPost(at + "FindAgreement/createAgreement", {
            partyId: CUSTOMER,
            agreementTypeEnumId: "AgrPurchase",
            organizationPartyId: SELLER,
            description: "RSASPEC new purchase"
        })
        return {
            purchaseEdit,
            purchaseNew,
            created,
            agreement,
            tooSoon,
            signer,
            both,
            left,
            item,
            page,
            direct,
            activated,
            active,
            viewerEnd,
            renewed,
            renewal,
            endNoReason,
            ended,
            final: one("mantle.party.agreement.Agreement", {agreementId}),
            successor: renewal ? one("mantle.party.agreement.Agreement", {agreementId: renewal.toAgreementId}) : null
        }
    },
    then({
        purchaseEdit,
        purchaseNew,
        created,
        agreement,
        tooSoon,
        signer,
        both,
        left,
        item,
        page,
        direct,
        activated,
        active,
        viewerEnd,
        renewed,
        renewal,
        endNoReason,
        ended,
        final,
        successor
    }) {
        created.errors == "" && agreement.statusId == "AgmStDraft" && agreement.otherPartyId == CUSTOMER
        tooSoon.errors.includes("PARTIES_REQUIRED")
        signer.errors == "" && item.errors == ""
        both == [CUSTOMER, SELLER].sort().join() && left == CUSTOMER
        page.output.includes("To activate") &&
            page.output.includes("Attach the signed agreement") &&
            page.output.includes("Activate")
        page.output.includes("Rsaspec service") && !page.output.includes("Add Settlement Term")
        // the parties Add party offers: the customer's contact among them
        page.output.includes("Rsaspec Contact")
        purchaseEdit.errors.includes("may not change") &&
            one("mantle.party.agreement.Agreement", {agreementId: PURCHASE_AGREEMENT}).description == "RSASPEC purchase agreement"
        purchaseNew.errors.includes("may not make") &&
            rows("mantle.party.agreement.Agreement", {description: "RSASPEC new purchase"}).length == 0
        direct.errors.includes("customer agreement")
        activated.errors == "" && active.statusId == "AgmStActive"
        viewerEnd.errors.includes("PERMISSION_DENIED")
        renewed.errors == "" && renewal != null && successor.statusId == "AgmStDraft"
        endNoReason.errors.includes("REASON_REQUIRED")
        ended.errors == "" && final.statusId == "AgmStClosed"
    }
})
