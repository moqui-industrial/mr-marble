// The invoice and payment record screens' writes go through Mantle's rule-bearing services with the guard each names
// (plan/MR-Upgrade.md §6.1, §6.10; plan/impl-money.md): Edit Invoice's status change posts the page's lastUpdatedStamp to
// change#InvoiceState, so a stale page is refused; the bill dialog's enterBill is import#Bill, so a supplier's reference
// already recorded is refused at entry; Edit Payment's settlement dialog previews one payment across two invoices with a
// write-off and applies the review it showed. The rules are Mantle's and tested there; these check the screens' wiring.
// One html render of Edit Invoice carries the page's checks: the header band, the status bar's move, the actions by
// capability, and no posted-ledger tool for a user without ACCOUNTING_POSTED_EDIT. One of Find Payment, as a payment reader.
// Run: ./moq test mr-marble --spec MoneyRecords
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Accounting/"
let f, arUser, apUser, payUser, payReader, payApprover, otherOrgUser, holdUser, releaseUser

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post", mode = null) {
    signIn(username)
    const wasDisabled = ec.artifactExecution.disableAuthz()
    try {
        let test = ec.screen.makeTest().rootScreen(webroot)
        if (mode) test = test.renderMode(mode)
        const result = test.render(path.startsWith("apps/") ? path : base + path, parameters, method)
        const errors = ec.message.getErrorsString ? ec.message.getErrorsString() : String(result.errorMessages ?? "")
        ec.message.clearErrors()
        return {
            output: String(result.output ?? ""),
            errors: String(errors || "") + String(result.errorMessages ?? ""),
            location: String(result.header("Location") ?? "")
        }
    } finally {
        if (!wasDisabled) ec.artifactExecution.enableAuthz()
        signIn("john.doe")
    }
}
const invoiceRow = invoiceId => settle().lib.one("mantle.account.invoice.InvoiceAndOrganization", {invoiceId})

// a user switch through internalLoginUser: the testkit's login checks the password and writes the login history, 16 ms
// or more a call and much of these features' time; the checks run as the same user, groups and permissions
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("sign-in of " + username + " failed")
}

spec({
    setupSpec() {
        signIn("john.doe")
        ec.artifactExecution.disableAuthz()
        f = settle().fixtures("SPEC_MNY")
        // a receivables clerk who also approves (a write-off is issued as a credit), and an AP clerk who imports bills
        arUser = settle().user(f, "ARAPPROVE", ["RECEIVABLE_EDIT", "RECEIVABLE_VIEW", "INVOICE_APPROVE", "ACCOUNTING_VIEW"])
        // The standalone clerk has no screen grant for the after-commit delivery worker to recheck.
        ec.resource.script("component://mr-mantle/test/ServiceGrants.js")
            .services(arUser, ["mantle.account.InvoiceServices.send#Invoice"])
        apUser = settle().user(f, "APIMPORT", ["PAYABLE_IMPORT", "PAYABLE_EDIT", "PAYABLE_VIEW"])
        // a receivables clerk of another internal organization
        const otherOrg = "SPEC_MNY_OTHER_ORG"
        settle().call("create#mantle.party.Party", {partyId: otherOrg, partyTypeEnumId: "PtyOrganization"})
        settle().call("create#mantle.party.Organization", {partyId: otherOrg, organizationName: "Spec other organization"})
        settle().call("create#mantle.party.PartyRole", {partyId: otherOrg, roleTypeId: "OrgInternal"})
        otherOrgUser = settle().user({org: otherOrg}, "AR", ["RECEIVABLE_EDIT", "RECEIVABLE_VIEW"])
        // a treasury clerk of both sides who may reverse a posting (Cancel with invoices of a posted payment)
        payUser = settle().user(f, "PAYMENTS", [
            "PAYMENT_EDIT",
            "PAYMENT_VIEW",
            "RECEIVABLE_EDIT",
            "RECEIVABLE_VIEW",
            "PAYABLE_EDIT",
            "PAYABLE_VIEW",
            "ACCOUNTING_POSTED_EDIT"
        ])
        payReader = settle().user(f, "PAYREAD", ["PAYMENT_VIEW", "ACCOUNTING_VIEW"])
        payApprover = settle().user(f, "PAYAPPROVE", ["ACCOUNTING_VIEW", "PAYMENT_RUN_APPROVE"])
        // a bill's hold placed by an AP clerk who may release holds but not their own, released by another user (round 2 tier B)
        holdUser = settle().user(f, "HOLD", ["INVOICE_HOLD", "INVOICE_HOLD_RELEASE", "PAYABLE_EDIT", "PAYABLE_VIEW"])
        releaseUser = settle().user(f, "RELEASE", ["INVOICE_HOLD_RELEASE", "PAYABLE_VIEW"])
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        signIn("john.doe")
    },
    cleanupSpec() {
        signIn("john.doe")
        settle().base.cleanupLocks(f.org)
    }
})

feature("Edit Invoice's status change posts the page's revision: a stale page is refused, the current one finalizes", {
    when() {
        signIn(f.users.ar)
        const draft = settle().base.draft(f)
        const shown = String(Number(draft.lastUpdatedStamp))
        // the draft changes after the page was shown
        settle().call("mantle.account.InvoiceServices.store#InvoiceDraft", {
            invoiceId: draft.invoiceId,
            lastUpdatedStamp: draft.lastUpdatedStamp,
            description: "Changed since the page was shown"
        })
        const current = String(Number(invoiceRow(draft.invoiceId).lastUpdatedStamp))
        const post = (stamp, key) =>
            render(f.users.ar, "Invoice/EditInvoice/changeInvoiceState", {
                invoiceId: draft.invoiceId,
                organizationPartyId: f.org,
                statusId: "InvoiceFinalized",
                lastUpdatedStamp: stamp,
                operationKey: key,
                approvalRequired: "false"
            })
        const stale = post(shown, "spec-mny-stale")
        const staleStatus = invoiceRow(draft.invoiceId).statusId
        const fresh = post(current, "spec-mny-fresh")
        return {stale, staleStatus, fresh, status: invoiceRow(draft.invoiceId).statusId}
    },
    then({stale, staleStatus, fresh, status}) {
        stale.errors.includes("STALE_REVISION")
        staleStatus == "InvoiceInProcess"
        fresh.errors == ""
        status == "InvoiceFinalized"
    }
})

feature(
    "the bill dialog enters a bill through import#Bill, a repeated supplier reference is refused, Approve is approve#Payable",
    {
        when() {
            const enter = key =>
                render(apUser, "Invoice/FindInvoice/enterBill", {
                    organizationPartyId: f.org,
                    supplierPartyId: f.customer,
                    referenceNumber: "SPEC-MNY-BILL-1",
                    amount: "75",
                    description: "Spec bill",
                    operationKey: key
                })
            const first = enter("spec-mny-bill-a")
            const repeat = enter("spec-mny-bill-b")
            // the shell's quick create of a bill is the same entry (import#Bill), not a bare draft
            const quick = render(apUser, "apps/marble/QuickCreate/NewBill/enterBill", {
                organizationPartyId: f.org,
                supplierPartyId: f.customer,
                referenceNumber: "SPEC-MNY-BILL-Q",
                amount: "12",
                operationKey: "spec-mny-bill-q"
            })
            const quickBills = settle().lib.rows("mantle.account.invoice.Invoice", {
                fromPartyId: f.customer,
                toPartyId: f.org,
                referenceNumber: "SPEC-MNY-BILL-Q"
            })
            const bills = settle().lib.rows("mantle.account.invoice.Invoice", {
                fromPartyId: f.customer,
                toPartyId: f.org,
                referenceNumber: "SPEC-MNY-BILL-1"
            })
            // the status bar's Approve on a bill is approve#Payable, by another approver than the bill's maker
            const approved = bills.length
                ? render(f.users.approve, "Invoice/EditInvoice/changeInvoiceState", {
                      invoiceId: bills[0].invoiceId,
                      organizationPartyId: f.org,
                      statusId: "InvoiceApproved",
                      lastUpdatedStamp: String(Number(bills[0].lastUpdatedStamp)),
                      operationKey: "spec-mny-approve"
                  })
                : null
            return {
                first,
                repeat,
                quick,
                quickBills,
                bills,
                approved,
                status: bills.length ? invoiceRow(bills[0].invoiceId).statusId : null
            }
        },
        then({first, repeat, quick, quickBills, bills, approved, status}) {
            first.errors == ""
            quick.errors == "" && quickBills.length == 1 && quickBills[0].statusId == "InvoiceIncoming"
            repeat.errors.includes("BILL_DUPLICATE")
            bills.length == 1
            bills[0].statusId == "InvoiceIncoming"
            toDecimal(bills[0].invoiceTotal ?? 0).compare(toDecimal("75")) == 0
            approved.errors == ""
            status == "InvoiceApproved"
        }
    }
)

feature("Edit Payment's settlement applies one payment across two invoices with a write-off in one confirm", {
    when() {
        signIn(arUser)
        const first = settle().invoice(f, "100")
        const second = settle().invoice(f, "100")
        const paymentId = settle().payment(f, "150")
        const k = settle().key
        const open = settle().native(
            "find#OpenItems",
            Object.assign(settle().scope(f), {
                selectedKeyList: [k("payment", paymentId), k("invoice", first), k("invoice", second)]
            })
        ).selectedRows
        const version = key => open.find(row => row.sourceKey == key).version
        const entry = bookDate => ({
            paymentId,
            settleAnchorKey: k("payment", paymentId),
            settleAnchorVersion: version(k("payment", paymentId)),
            settleAnchorRole: "source",
            settleOrganizationPartyId: f.org,
            settlePartyId: f.customer,
            settleDirection: "receivable",
            settleCurrencyUomId: "USD",
            _isMulti: "true",
            rowKind_0: "item",
            itemKey_0: k("invoice", first),
            itemVersion_0: version(k("invoice", first)),
            amount_0: "100",
            rowKind_1: "item",
            itemKey_1: k("invoice", second),
            itemVersion_1: version(k("invoice", second)),
            amount_1: "50",
            rowKind_2: "adjust",
            recordId_2: second,
            adjustTypeEnumId_2: "ItemWriteOff",
            amount_2: "50",
            glAccountId_2: "550000000",
            reason_2: "Small residual",
            bookDate_2: bookDate
        })
        // the day to book it on is Mantle's preview#Settlement's effective date: a day before the invoices is refused
        const yesterday = ec.l10n.format(new Date(Number(f.timestamp) - 86400000), "yyyy-MM-dd")
        const early = render(arUser, "Payment/EditPayment/previewSettlement", entry(yesterday))
        const previewed = render(arUser, "Payment/EditPayment/previewSettlement", entry(f.day))
        // the page comes back on the review: its id in the answer's settlePreviewId, the dialog open
        const previewId = (/[?&]settlePreviewId=([^&]+)/.exec(previewed.location) || [])[1] || null
        const review = settle().lib.one("mantle.account.payment.PaymentReview", {paymentReviewId: previewId})
        const applied = render(arUser, "Payment/EditPayment/applySettlement", {
            paymentId,
            previewId: review?.paymentReviewId,
            inputHash: review?.inputHash,
            operationKey: review?.operationKey
        })
        const credits = settle().lib.rows("mantle.account.invoice.Invoice", {creditForInvoiceId: second})
        return {
            early,
            previewed,
            previewId,
            applied,
            first: invoiceRow(first),
            second: invoiceRow(second),
            credits,
            payment: settle().lib.one("mantle.account.payment.Payment", {paymentId})
        }
    },
    then({early, previewed, previewId, applied, first, second, credits, payment}) {
        early.errors.includes("APPLICATION_BEFORE_SOURCE")
        previewed.errors == ""
        previewId != null
        previewed.location.includes("_openDialog=SettleDialog")
        applied.errors == ""
        first.statusId == "InvoicePmtRecvd"
        second.statusId == "InvoicePmtRecvd"
        credits.length == 1
        toDecimal(payment.appliedTotal ?? 0).compare(toDecimal("150")) == 0
    }
})

// The approval of a payment above the organization's amount for a second person is asked for and given on Edit Payment (Mantle's
// PaymentApprovals.js, whose rules AccountingPaymentApprovals tests).
feature("Edit Payment asks for a second person's approval, says when no one else may give it, and gives it, and the payment may then be delivered", {
    when() {
        const amount = paymentApprovalAmount =>
            settle().call("mantle.ledger.LedgerServices.store#OrganizationSwitches", {
                organizationPartyId: f.org,
                settings: {paymentApprovalAmount},
                changeReason: "Spec amount"
            })
        const access = paymentId =>
            settle().call("mantle.account.PaymentServices.get#PaymentFinanceDetail", {paymentId, organizationPartyId: f.org})
        const post = (user, name, parameters) => render(user, "Payment/EditPayment/" + name, {organizationPartyId: f.org, ...parameters})
        amount("100")
        signIn(payUser)
        const paymentId = settle().payment(f, "120", "payable", {statusId: "PmntPromised", paymentInstrumentEnumId: "PiOther"})
        const before = access(paymentId).capabilities.canDeliver
        const asked = post(payUser, "requestPaymentApproval", {paymentId})
        // one made by the only approver: there is no one else to tell
        signIn(payApprover)
        const own = settle().payment(f, "130", "payable", {statusId: "PmntPromised", paymentInstrumentEnumId: "PiOther"})
        ec.message.clearAll()
        const untold = post(payUser, "requestPaymentApproval", {paymentId: own})
        const warned = Array.from(ec.message.messageInfos || []).map(info => `${info.typeString}: ${info.message}`)
        const approved = post(payApprover, "approvePayment", {
            paymentId,
            approvalVersion: access(paymentId).paymentApproval.approvalVersion
        })
        signIn(payUser)
        const after = access(paymentId)
        signIn("john.doe")
        amount(null)
        return {before, asked, untold, warned, approved, after}
    },
    then({before, asked, untold, warned, approved, after}) {
        before == false && asked.errors == "" && approved.errors == "" && untold.errors == ""
        warned.length == 1 && warned[0].startsWith("warning: No one was told: nobody else who works for this organization may approve payment")
        after.capabilities.canDeliver == true && after.paymentApproval.text.startsWith("Approved by")
    }
})

// Edit Payment's status and Bulk Checks' delivery go through Mantle's payment lifecycle (preview#PaymentState then
// change#PaymentState), and its Cancel with invoices through cancel#PaymentWithInvoices (MR-Upgrade §11, round 2): a stale
// page is refused, a proposed payment is cancelled with a reason, a check made for an invoice is refused delivery by
// Mantle's rule (no longer written Delivered), and a posted payment is voided with the invoice it pays. Mantle's rules are
// tested there (AccountingPaymentLifecycle, MoneyGuards).
feature("Edit Payment and Bulk Checks change a payment's status through Mantle's payment lifecycle and guarded cancel", {
    when() {
        signIn(payUser)
        const proposed = settle().payment(f, "30", "receivable", {statusId: "PmntProposed"})
        const version = paymentId =>
            String(Number(settle().lib.one("mantle.account.payment.Payment", {paymentId}).lastUpdatedStamp))
        const cancel = sourceVersion =>
            render(payUser, "Payment/EditPayment/changePaymentState", {
                paymentId: proposed,
                organizationPartyId: f.org,
                sourceVersion,
                action: "cancel",
                reason: "Entered twice",
                operationKey: "spec-mny-pay"
            })
        const stale = cancel(String(Number(version(proposed)) - 1000))
        const cancelled = cancel(version(proposed))
        // a check made for an invoice is delivered by the settlement's review, not by Set Delivered
        const invoiceId = settle().invoice(f, "50", "payable")
        const check = settle().payment(f, "50", "payable", {
            statusId: "PmntPromised",
            forInvoiceId: invoiceId,
            paymentRefNum: "5001"
        })
        const delivered = render(payUser, "Payment/BulkPaymentCheck/handleSubmit", {
            paymentId_0: check,
            _rowSubmit_0: "true",
            _useRowSubmit: "true",
            setDelivered: "Set Delivered",
            operationKey: "spec-mny-bulk"
        })
        const messages = Array.from(ec.message.messages || []).join(" | ")
        ec.message.clearAll()
        // off its invoice, so that Deliver and then Apply take it
        const takenOff = render(payUser, "Payment/EditPayment/takeOffInvoice", {paymentId: check})
        const forInvoiceId = settle().lib.one("mantle.account.payment.Payment", {paymentId: check}).forInvoiceId
        ec.message.clearAll()
        // a posted payment with the invoice it was made for
        const paid = settle().invoice(f, "60")
        const posted = settle().payment(f, "60", "receivable", {forInvoiceId: paid})
        const withInvoices = render(payUser, "Payment/EditPayment/cancelPaymentWithInvoices", {
            paymentId: posted,
            organizationPartyId: f.org,
            lastUpdatedStamp: version(posted),
            changeReason: "Billed and paid in error",
            operationKey: "spec-mny-pci"
        })
        const statusOf = paymentId => settle().lib.one("mantle.account.payment.Payment", {paymentId}).statusId
        return {
            stale,
            cancelled,
            proposed: statusOf(proposed),
            delivered,
            messages,
            takenOff,
            forInvoiceId,
            check: statusOf(check),
            withInvoices,
            posted: statusOf(posted),
            paid: invoiceRow(paid).statusId
        }
    },
    then({stale, cancelled, proposed, delivered, messages, takenOff, forInvoiceId, check, withInvoices, posted, paid}) {
        stale.errors.includes("STALE_REVISION")
        cancelled.errors == "" && proposed == "PmntCancelled"
        check == "PmntPromised" && (messages + delivered.errors).includes("not delivered")
        takenOff.errors == "" && forInvoiceId == null
        withInvoices.errors == "" && posted == "PmntVoid" && paid == "InvoiceCancelled"
    }
})

// New payments by hand are PAYMENT_EDIT's (Mantle's create#Payment, which orders and returns call too, does not ask it): a
// reader is offered no New menu and refused the write, of Find Payment and the quick create alike (one transition)
feature("a payment is made by hand by a holder of payment edit only, and a reader is not offered it", {
    when() {
        const made = () =>
            settle().lib.rows("mantle.account.payment.Payment", {fromPartyId: f.customer, comments: "Spec by hand"})
        const create = (username, path) =>
            render(username, path + "/createPayment", {
                fromPartyId: f.customer,
                toPartyId: f.org,
                amount: "12.50",
                paymentInstrumentEnumId: "PiCompanyCheck",
                paymentTypeEnumId: "PtInvoicePayment",
                comments: "Spec by hand"
            })
        const refused = create(payReader, "Payment/FindPayment")
        const refusedQuick = create(payReader, "apps/marble/QuickCreate/NewIncomingPayment")
        const refusedRows = made().length
        const created = create(payUser, "Payment/FindPayment")
        return {
            refused,
            refusedQuick,
            refusedRows,
            created,
            rows: made(),
            list: render(payReader, "Payment/FindPayment", {quickFilter: "SPEC_MNY_NONE"}, "get", "html"),
            // a system administrator holds it without the permission's own grant
            byAdmin: create("john.doe", "Payment/FindPayment").errors
        }
    },
    then({refused, refusedQuick, refusedRows, created, rows, list, byAdmin}) {
        byAdmin == ""
        refused.errors.includes("Payment edit authority is required")
        refusedQuick.errors.includes("Payment edit authority is required")
        refusedRows == 0
        created.errors == "" && rows.length == 1
        toDecimal(rows[0].amount).compare(toDecimal("12.5")) == 0
        created.location.includes("/Accounting/Payment/EditPayment") && created.location.includes(rows[0].paymentId)
        list.errors == "" && list.output.includes("PaymentQueues")
        !list.output.includes("NewInPaymentDialog") && !list.output.includes("TransferDialog")
    }
})

// §6.10 B (Dec 11, plan/impl-d11-paths.md): Find Payment's Transfer between accounts reviews the transfer between two of the
// organization's own accounts (preview#InternalTransfer in its base currency) and answers the page with the review open, the
// review retained for the user to confirm. The confirmation (create#InternalTransfer, the delivered internal transfer and its
// issued detail) is left out for its time, about 0.8 s; Mantle's rules are tested there (AccountingInternalTransfers).
feature("Find Payment's transfer between two of the organization's accounts is reviewed, the review opened to confirm", {
    when() {
        signIn("john.doe")
        const call = settle().call
        // the organization's operating account and a reserve account with its own cash account
        call("create#mantle.ledger.account.GlAccount", {
            glAccountId: "SPEC_MNY_RSV_CASH",
            accountName: "Reserve cash",
            glAccountClassEnumId: "CASH_EQUIVALENT"
        })
        call("create#mantle.ledger.account.GlAccountOrganization", {organizationPartyId: f.org, glAccountId: "SPEC_MNY_RSV_CASH"})
        for (const [paymentMethodId, glAccountId, accountNumber] of [
            ["SPEC_MNY_OPER", "111100000", "123456789"],
            ["SPEC_MNY_RSV", "SPEC_MNY_RSV_CASH", "123123456"]
        ]) {
            call("create#mantle.account.method.PaymentMethod", {
                paymentMethodId,
                ownerPartyId: f.org,
                paymentMethodTypeEnumId: "PmtBankAccount",
                currencyUomId: "USD",
                fromDate: 0,
                description: paymentMethodId,
                glAccountId
            })
            call("create#mantle.account.method.BankAccount", {
                paymentMethodId,
                bankName: "Spec bank",
                typeEnumId: "BatChecking",
                accountNumber,
                routingNumber: "111000025",
                lastCheckNumber: 1
            })
        }
        const previewed = render(payUser, "Payment/FindPayment/previewTransfer", {
            organizationPartyId: f.org,
            fromPaymentMethodId: "SPEC_MNY_OPER",
            toPaymentMethodId: "SPEC_MNY_RSV",
            amount: "50",
            effectiveDate: f.day,
            referenceNumber: "XFER-1",
            reason: "Move cash to the reserve"
        })
        const previewId = decodeURIComponent((previewed.location.match(/transferPreviewId=([^&]+)/) || [])[1] || "")
        const review = previewId ? settle().lib.one("mantle.account.payment.PaymentReview", {paymentReviewId: previewId}) : null
        return {previewed, previewId, review}
    },
    then({previewed, previewId, review}) {
        previewed.errors == "" && !!previewId && previewed.location.includes("TransferReviewDialog")
        review.previewKindEnumId == "PrkTransfer" && review.organizationPartyId == f.org
    }
})

// Edit Invoice's issued line edit (updateInvoiceItemClosed) is Mantle's update#InvoiceItemClosed, which checks the side's
// edit permission in the user's organization (MoneyGuards tests the rule)
feature("an issued invoice's line is changed by the organization's clerk and refused to another organization's", {
    when() {
        signIn(arUser)
        const invoiceId = settle().invoice(f, "45")
        const line = settle().lib.rows("mantle.account.invoice.InvoiceItem", {invoiceId})[0]
        const edit = (user, description) =>
            render(user, "Invoice/EditInvoice/updateInvoiceItemClosed", {
                invoiceId,
                invoiceItemSeqId: line.invoiceItemSeqId,
                organizationPartyId: f.org,
                description
            })
        const other = edit(otherOrgUser, "Another organization's")
        const own = edit(arUser, "Renamed by the clerk")
        const after = settle().lib.one("mantle.account.invoice.InvoiceItem", {invoiceId, invoiceItemSeqId: line.invoiceItemSeqId})
        return {other, own, after}
    },
    then({other, own, after}) {
        other.errors.includes("ORGANIZATION_DENIED")
        own.errors == "" && after.description == "Renamed by the clerk"
    }
})

feature("Budget Details divides a draft's line: the rows given a quantity are added, one is changed and one removed", {
    when() {
        const {invoiceId} = settle().base.draft(f)
        const line = settle().lib.rows("mantle.account.invoice.InvoiceItem", {invoiceId})[0]
        const facilities = ["A", "B", "C"].map(letter => "SPEC_MNY_SPLIT_" + letter)
        for (const facilityId of facilities)
            settle().call("create#mantle.facility.Facility", {facilityId, facilityName: facilityId, ownerPartyId: f.org})
        const parts = () => settle().lib.rows("mantle.account.invoice.InvoiceItemDetail", {invoiceId})
        const partOf = facilityId => parts().find(part => part.facilityId == facilityId)
        const side = {invoiceId, organizationPartyId: f.org}
        // the facility list's multi form: its last row is left empty
        const rows = Object.assign({_isMulti: "true"}, side)
        facilities.forEach((facilityId, i) =>
            Object.assign(rows, {
                ["invoiceItemSeqId_" + i]: line.invoiceItemSeqId,
                ["createNoQuantity_" + i]: "false",
                ["facilityId_" + i]: facilityId,
                ["quantity_" + i]: ["0.5", "0.25", ""][i]
            })
        )
        const page = "Invoice/EditInvoiceItemDetails/"
        const added = render(arUser, page + "createInvoiceItemDetail", rows).errors
        const addedIds = parts().map(part => part.facilityId).sort()
        const changed = render(arUser, page + "updateInvoiceItemDetail", Object.assign({_isMulti: "true",
            invoiceItemDetailId_0: partOf(facilities[0]).invoiceItemDetailId, quantity_0: "0.75"}, side)).errors
        // the line's account is for facility C and an asset, which the page then offers to add
        const {glAccountId} = settle().lib.rows("mantle.ledger.account.GlAccountOrganization", {organizationPartyId: f.org})[0]
        settle().call("create#mantle.facility.FacilityGlAppl", {facilityId: facilities[2], glAccountId})
        const productId = settle().call("create#mantle.product.Product", {productName: "Spec machine", productTypeEnumId: "PtAsset", ownerPartyId: f.org}).productId
        settle().call("create#mantle.product.asset.Asset", {assetId: "SPEC_MNY_SPLIT_D", assetTypeEnumId: "AstTpEquipment", productId, ownerPartyId: f.org})
        settle().call("create#mantle.product.asset.AssetGlAppl", {assetId: "SPEC_MNY_SPLIT_D", glAccountId})
        settle().call("update#mantle.account.invoice.InvoiceItem", {invoiceId, invoiceItemSeqId: line.invoiceItemSeqId, overrideGlAccountId: glAccountId})
        const shown = render(arUser, "Invoice/EditInvoiceItemDetails", side, "get", "html")
        // the lines' other two pages (Shipments lists product lines), with the share of each line's quantity as this one has it
        settle().call("mantle.account.InvoiceServices.create#InvoiceItem",
            {invoiceId, itemTypeEnumId: "ItemProduct", quantity: "2", amount: "5", description: "Spec goods"})
        const others = ["Orders", "Shipments"].map(name => render(arUser, "Invoice/EditInvoiceItem" + name, side, "get", "html"))
        const removed = render(arUser, page + "deleteInvoiceItemDetail",
            Object.assign({invoiceItemDetailId: partOf(facilities[1]).invoiceItemDetailId}, side)).errors
        return {facilities, added, addedIds, changed, shown, others, removed, left: parts()}
    },
    then({facilities, added, addedIds, changed, shown, others, removed, left}) {
        shown.errors == "" && !shown.output.includes("Error rendering")
        ["Add Detail", "Update Details", "Remove budget detail?", facilities[0]].every(text => shown.output.includes(text))
        // their forms say once which facility and which asset each row is
        /<input[^>]*name="facilityId_0"[^>]*value="SPEC_MNY_SPLIT_C"/.test(shown.output)
        shown.output.match(/<input[^>]*name="assetId_0"[^>]*value="SPEC_MNY_SPLIT_D"/g)?.length == 1
        others[0].output.includes("Apply Invoice to Order") && others[1].output.includes("Apply Invoice to Shipment")
        others.every(page => page.errors == "" && page.output.includes("Spec goods") && !page.output.includes("Error rendering"))
        added == "" && changed == "" && removed == ""
        addedIds.join() == facilities.slice(0, 2).join()
        left.length == 1 && left[0].facilityId == facilities[0] && toDecimal(left[0].quantity).toNumber() == 0.75
    }
})

feature("a stored-value account's page adds an adjustment and lists the account's movements", {
    when() {
        const {finAccountId} = settle().call("mantle.account.FinancialAccountServices.create#FinancialAccount", {
            finAccountTypeId: "CustomerCredit",
            finAccountName: "Spec store credit",
            organizationPartyId: f.org,
            ownerPartyId: f.customer,
            currencyUomId: "USD"
        })
        const page = "FinancialAccount/FinancialAccountTrans"
        const added = render(payUser, page + "/adjustFinancialAccount", {finAccountId, amount: "25", comments: "Goodwill for a late order"})
        return {added, shown: render(payUser, page, {finAccountId}, "get", "html")}
    },
    then({added, shown}) {
        added.errors == "" && shown.errors == ""
        ["Add Adjustment", "Goodwill for a late order"].every(text => shown.output.includes(text))
    }
})

feature("Edit Invoice shows the header band, the status bar's move and the actions the user may take, no posted-ledger tool", {
    when() {
        signIn(arUser)
        const invoiceId = settle().invoice(f, "40")
        return render(arUser, "Invoice/EditInvoice", {invoiceId}, "get", "html")
    },
    then({output, errors}) {
        errors == ""
        !output.includes("Error rendering")
        output.includes("Finalized")
        output.includes("SendInvoiceDialog")
        output.includes("SettleDialog")
        !output.includes("CancelInvoiceDialog")
        // an issued invoice's linked credit; a bill's hold is not a customer invoice's
        output.includes("NewCreditMemoDialog") && !output.includes("HoldInvoiceDialog")
        // the credit's and the adjustment's line need a type (posting refuses a line without one)
        RegExp("<select[^>]*NewCreditMemoForm_itemTypeEnumId[^>]*required").test(output)
        RegExp("<select[^>]*AdjustInvoice_itemTypeEnumId[^>]*required").test(output)
        output.includes("PDF")
        !output.includes("Re-post Invoice")
        output.includes("Files 0")
        // the invoice's posting, in its collapsed box
        output.includes("GL transactions 1")
        // no date shows as milliseconds
        !RegExp(">\\s*1[0-9]{12}\\s*<").test(output)
        // a payment recorded here names the side it is made in
        RegExp('<form[^>]*RecordPaymentForm(?:(?!</form>)[^])*name="direction"[^>]*value="receivable"').test(output)
    }
})

feature("Edit Payment's gateway capture of an internal sale names the side of the page, and one naming none is refused", {
    when() {
        const other = "SPEC_MNY_OTHER_ORG", paymentMethodId = "SPEC_MNY_INTERNAL"
        const invoiceId = settle().invoice(f, "30", "receivable", {toPartyId: other})
        settle().call("create#mantle.account.method.PaymentMethod", {paymentMethodId, ownerPartyId: other, paymentMethodTypeEnumId: "PmtOther"})
        const paymentId = settle().payment(f, "30", "receivable", {fromPartyId: other, forInvoiceId: invoiceId, paymentMethodId,
            statusId: "PmntAuthorized", paymentRefNum: "REF", paymentGatewayConfigId: "TEST_APPROVE"})
        // approved by the gateway once more, after that was recorded as not done
        settle().call("create#mantle.account.method.PaymentGatewayResponse", {paymentId, paymentGatewayConfigId: "TEST_APPROVE",
            paymentOperationEnumId: "PgoAuthorize", amount: "30", amountUomId: "USD", referenceNum: "SPEC-LATE",
            transactionDate: ec.user.nowTimestamp, outcomeResolvedDate: ec.user.nowTimestamp, outcomeFound: "N", outcomeByHand: "Y",
            approvedLaterDate: ec.user.nowTimestamp})
        // the payer's page, which has the card
        const shown = render("john.doe", "Payment/EditPayment",
            {paymentId, paymentOrganizationId: other, paymentDirection: "payable"}, "get", "html")
        const capture = side => render(payUser, "Payment/EditPayment/gatewayCapture", {paymentId, amount: "30", ...side}).errors
        const unnamed = capture({})
        const captured = capture({organizationPartyId: f.org, direction: "receivable"})
        return {shown, unnamed, captured, status: settle().lib.one("mantle.account.payment.Payment", {paymentId}).statusId}
    },
    then({shown, unnamed, captured, status}) {
        shown.errors == ""
        RegExp('<form[^>]*GatewayCaptureForm(?:(?!</form>)[^])*name="direction"[^>]*value="payable"').test(shown.output)
        shown.output.includes("after it was recorded as not done: $30.00 SPEC-LATE")
        // a gateway's payment is not cancelled with its invoice
        !shown.output.includes("CancelWithInvoices")
        // settled in Accounting, where it is installed
        const linked = shown.output.includes("/qapps/Accounting/Payments/PaymentDetail/Gateway")
        linked == !!ec.factory.getComponentBaseLocations()["mr-boss"]
        unnamed.includes("ORGANIZATION_REQUIRED")
        captured == "" && status == "PmntDelivered"
    }
})

feature("a line's default account is the mapping of the date it posts on, or of the invoice's", {
    when() {
        const productId = "SPEC_MNY_DATED", productCategoryId = "SPEC_MNY_DATED_CAT"
        const at = days => Number(ec.user.nowTimestamp) + days * 86400000
        const make = (entity, values) => ec.entity.makeValue("mantle." + entity).setAll(values).createOrUpdate()
        make("product.Product", {productId, productTypeEnumId: "PtAsset", productName: "Spec dated"})
        make("product.category.ProductCategory", {productCategoryId, categoryName: "Spec dated"})
        make("product.category.ProductCategoryMember", {productCategoryId, productId, fromDate: new Date(at(-2))})
        make("ledger.config.ItemTypeGlAccount", {itemTypeGlAccountId: "SPEC_MNY_ITEM_O", itemTypeEnumId: "ItemProduct",
            organizationPartyId: f.org, direction: "O",
            glAccountId: "411000000"})
        make("ledger.config.ProductCategoryGlAccount", {productCategoryId, organizationPartyId: f.org,
            glAccountTypeEnumId: "GatSales", glAccountId: "412000000"})
        const shown = dates => render(arUser, "Invoice/EditInvoice/getItemTypeGlAccount",
            {itemTypeEnumId: "ItemProduct", productId, organizationPartyId: f.org, direction: "O", ...dates}).output
        const names = Object.fromEntries(["411000000", "412000000"].map(glAccountId => [glAccountId,
            settle().lib.one("mantle.ledger.account.GlAccount", {glAccountId}).accountName]))
        return {names, invoice: shown({defaultDate: String(at(-5))}), line: shown({defaultDate: String(at(-5)), asOfDate: String(at(-1))}),
            typed: shown({asOfDate: ec.l10n.format(new Date(at(-5)), null)}), unreadable: shown({defaultDate: String(at(-1)), asOfDate: "soon"})}
    },
    then({names, invoice, line, typed, unreadable}) {
        invoice.includes(names["411000000"])
        line.includes(names["412000000"])
        // a date field sends the text it shows
        typed.includes(names["411000000"])
        unreadable.includes(names["412000000"])
    }
})

// round 2 tier B (plan/impl-r2-tierb.md): a bill's hold and release, a linked credit applied to its original, the invoice batch

feature("a bill is held, its release asked by its holder and made by another user; the selection holds only bills", {
    when() {
        signIn("john.doe")
        const bill = settle().invoice(f, "40", "payable")
        const second = settle().invoice(f, "45", "payable")
        const receivable = settle().invoice(f, "50")
        const hold = render(holdUser, "Invoice/EditInvoice/holdInvoice", {
            invoiceId: bill,
            organizationPartyId: f.org,
            holdReasonEnumId: "IhrApReview",
            holdComment: "Spec review"
        })
        const held = settle().lib.rows("mantle.account.invoice.InvoiceHold", {invoiceId: bill})
        const releaseOwn = render(holdUser, "Invoice/EditInvoice/releaseInvoiceHold", {
            invoiceId: bill,
            organizationPartyId: f.org,
            invoiceHoldId: held[0]?.invoiceHoldId,
            releaseComment: "Mine"
        })
        // the holder may not release it: the release is asked for (request#HoldRelease), recorded on the hold
        const ask = render(holdUser, "Invoice/EditInvoice/requestHoldRelease", {
            invoiceId: bill,
            organizationPartyId: f.org,
            invoiceHoldId: held[0]?.invoiceHoldId,
            releaseRequestNote: "Supplier corrected the price"
        })
        const asked = settle().lib.one("mantle.account.invoice.InvoiceHold", {invoiceHoldId: held[0]?.invoiceHoldId})
        const release = render(releaseUser, "Invoice/EditInvoice/releaseInvoiceHold", {
            invoiceId: bill,
            organizationPartyId: f.org,
            invoiceHoldId: held[0]?.invoiceHoldId,
            releaseComment: "Reviewed"
        })
        signIn(holdUser)
        const wasDisabled = ec.artifactExecution.disableAuthz()
        let selection
        try {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .render(
                    base + "Invoice/FindInvoice/actOnSelected",
                    {
                        selectedInvoiceIds: second + "," + receivable,
                        selectedAction: "hold",
                        holdReasonEnumId: "IhrSupplierDispute",
                        holdComment: "Spec dispute",
                        keep: "{}"
                    },
                    "post"
                )
            selection = {
                errors: Array.from(out.errorMessages || []).join(" | "),
                messages: Array.from(ec.message.messages || []).join(" | ")
            }
            ec.message.clearAll()
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
            signIn("john.doe")
        }
        return {
            bill,
            second,
            receivable,
            hold,
            held,
            releaseOwn,
            ask,
            asked,
            release,
            selection,
            after: settle().lib.one("mantle.account.invoice.InvoiceHold", {invoiceHoldId: held[0]?.invoiceHoldId}),
            secondHolds: settle().lib.rows("mantle.account.invoice.InvoiceHold", {invoiceId: second}).length
        }
    },
    then({bill, second, receivable, hold, held, releaseOwn, ask, asked, release, selection, after, secondHolds}) {
        hold.errors == "" && held.length == 1 && held[0].holdComment == "Spec review"
        releaseOwn.errors.includes("HOLD_RELEASE_SELF")
        ask.errors == "" &&
            asked.releaseRequestedByUserId == holdUser &&
            asked.releaseRequestNote == "Supplier corrected the price"
        asked.releasedDate == null
        release.errors == "" && after.releasedDate != null && after.releaseComment == "Reviewed"
        selection.errors == "" && secondHolds == 1
        selection.messages.includes(`Invoice ${second} held`)
        selection.messages.includes(`Invoice ${receivable} not held: it is not a bill`)
    }
})

feature("a credit memo is linked, finalized by a separate approver, and applied to its original", {
    when() {
        signIn("john.doe")
        const original = settle().invoice(f, "100")
        const made = render(arUser, "Invoice/EditInvoice/createCreditMemo", {
            originalInvoiceId: original,
            organizationPartyId: f.org,
            amount: "30",
            description: "Spec credit",
            allocateToLines: "Y",
            operationKey: "spec-mny-cm"
        })
        const credit = settle().lib.rows("mantle.account.invoice.Invoice", {creditForInvoiceId: original})[0]
        // who drafted it may not approve it, and sends it to those who may
        ec.message.clearAll()
        const asked = render(arUser, "Invoice/EditInvoice/requestApproval", {
            organizationPartyId: f.org,
            invoiceId: credit?.invoiceId,
            lastUpdatedStamp: String(Number(credit?.lastUpdatedStamp))
        })
        const told = Array.from(ec.message.messageInfos || []).map(info => `${info.typeString}: ${info.message}`)
        // a linked customer credit is issued by an approver who did not draft it
        const finalize = username =>
            render(username, "Invoice/EditInvoice/changeInvoiceState", {
                organizationPartyId: f.org,
                invoiceId: credit?.invoiceId,
                statusId: "InvoiceFinalized",
                approvalRequired: "true",
                lastUpdatedStamp: String(Number(credit?.lastUpdatedStamp)),
                operationKey: "spec-mny-cm-final"
            })
        // the approver's status bar on the credit: its parties are reversed (the organization is its to-party), its side is
        // Mantle's receivable one, so the bar offers Finalize (MNY-UI-005, template/account/InvoiceRecord.js)
        signIn(f.users.approve)
        const access = settle().call("mantle.account.InvoiceServices.get#InvoiceCapabilities", {
            invoiceId: credit?.invoiceId,
            organizationPartyId: f.org
        })
        const display = settle().call("mantle.account.InvoiceServices.get#InvoiceDisplayInfo", {invoiceId: credit?.invoiceId})
        const bar = ec.resource.script("component://mr-marble/template/account/InvoiceRecord.js").statusBar({
            receivable: access?.receivable,
            isPayableInvoice: display?.isPayableInvoice,
            statusFlowId: display?.statusFlowId,
            statusId: credit?.statusId,
            capabilities: access?.capabilities
        })
        const independentApproval = finalize(f.users.approve)
        const finalized = invoiceRow(credit?.invoiceId).statusId
        const applied = render(arUser, "Invoice/EditInvoice/applyCredit", {
            invoiceId: credit?.invoiceId,
            toInvoiceId: original,
            organizationPartyId: f.org,
            operationKey: "spec-mny-ac"
        })
        return {
            made,
            asked,
            told,
            credit,
            reversedParties: display?.invoice?.toPartyId === f.org && display.isPayableInvoice === false,
            bar,
            independentApproval,
            finalized,
            applied,
            applications: settle().lib.rows("mantle.account.payment.PaymentApplication", {
                invoiceId: credit?.invoiceId,
                toInvoiceId: original
            })
        }
    },
    then({made, asked, told, credit, reversedParties, bar, independentApproval, finalized, applied, applications}) {
        made.errors == "" && credit != null && credit.invoiceTypeEnumId == "InvoiceCreditMemo"
        asked.errors == "" && told.length == 1 && told[0] == `success: Invoice ${credit.invoiceId} sent for approval`
        reversedParties && !bar.payable && bar.flowId == "InvoiceReceivable"
        bar.stages.includes("InvoiceFinalized") && bar.moves.includes("InvoiceFinalized")
        independentApproval.errors == "" && finalized == "InvoiceFinalized"
        applied.errors == ""
        applications.length == 1 && String(applications[0].amountApplied) == "30"
    }
})

// Send rather than Print: the batch and its results are the same, and a PDF's render is the slowest part (the list of a print's
// PDFs reads get#InvoiceBatchResult, Mantle's)
feature("the selection sends customer invoices through process#InvoiceBatch, one call an organization, each its result", {
    when() {
        signIn("john.doe")
        // the customer's billing address, so its invoice is sent; one with none is refused by Mantle for itself
        const billingCustomer = "SPEC_MNY_BILLTO"
        settle().call("create#mantle.party.Party", {partyId: billingCustomer, partyTypeEnumId: "PtyOrganization"})
        settle().call("create#mantle.party.Organization", {partyId: billingCustomer, organizationName: "Spec billed customer"})
        settle().call("create#mantle.party.PartyRole", {partyId: billingCustomer, roleTypeId: "Customer"})
        settle().call("mantle.party.ContactServices.create#EmailAddress", {
            partyId: billingCustomer,
            emailAddress: "billing@spec-mny.example.test",
            contactMechPurposeId: "EmailBilling"
        })
        const sent = settle().invoice(Object.assign({}, f, {customer: billingCustomer}), "55")
        const unaddressed = settle().invoice(f, "60")
        const bill = settle().invoice(f, "65", "payable")
        // a customer invoice of another of the organizations, which the clerk does not work in: its own batch, refused
        const other = settle().call("create#mantle.account.invoice.Invoice", {
            invoiceTypeEnumId: "InvoiceSales",
            fromPartyId: "SPEC_MNY_OTHER_ORG",
            toPartyId: billingCustomer,
            statusId: "InvoiceFinalized",
            invoiceDate: f.timestamp,
            currencyUomId: "USD"
        }).invoiceId
        signIn(arUser)
        const wasDisabled = ec.artifactExecution.disableAuthz()
        let printed
        try {
            const out = ec.screen
                .makeTest()
                .rootScreen(webroot)
                .render(
                    base + "Invoice/FindInvoice/actOnSelected",
                    {
                        selectedInvoiceIds: [sent, unaddressed, bill, other].join(","),
                        selectedAction: "send",
                        operationKey: "spec-mny-send",
                        note: "Spec run message",
                        keep: "{}"
                    },
                    "post"
                )
            printed = {
                errors: Array.from(out.errorMessages || []).join(" | "),
                messages: Array.from(ec.message.messages || []).join(" | "),
                location: String(out.header("Location") ?? "")
            }
            ec.message.clearAll()
        } finally {
            if (!wasDisabled) ec.artifactExecution.enableAuthz()
            signIn("john.doe")
        }
        const batches = settle().lib.rows("mantle.ledger.transaction.PostingOperation", {
            operationType: "InvoiceBatch",
            userId: arUser
        })
        // the run's own message, in the email sent (MR-Upgrade §11, the batch's message): the invoice's delivery is attempted
        // once the send commits (Mantle's outbound ledger, plans/archive/Data-Model-Review.md M7)
        assert(ec.factory.waitWorkerPoolEmpty(50), "Invoice mail worker pool did not drain")
        const emails = settle().lib.rows("moqui.basic.email.EmailMessage", {toAddresses: "billing@spec-mny.example.test"})
        return {sent, unaddressed, bill, other, printed, batches, sentStatus: invoiceRow(sent).statusId, emails}
    },
    then({sent, unaddressed, bill, other, printed, batches, sentStatus, emails}) {
        emails.length == 1 && String(emails[0].bodyText ?? "").includes("Spec run message")
        printed.errors == ""
        // the reviewed stamp is the invoice's: it is sent
        printed.messages.includes(`Invoice ${sent} sent`) && sentStatus == "InvoiceSent"
        // the spec's first customer has no billing address: Mantle's refusal for that invoice, named without its code
        printed.messages.includes(`Invoice ${unaddressed} not sent: Choose at least one invoice recipient`)
        printed.messages.includes(`Invoice ${bill} not sent: it is not a customer invoice`)
        printed.messages.includes(`Invoice ${other} not sent`)
        // one batch for the clerk's organization (the other organization's is refused before it starts)
        batches.length == 1 && batches[0].organizationPartyId == f.org
        // nothing printed, so no list of PDFs
        !printed.location.includes("printedBatches")
    }
})

// §6.10 C: an organization's customer statements, emailed (send#Statements) each statement and address its result; the
// preview (get#Statements) shows Mantle's refusal of a user without RECEIVABLE_EDIT, not an empty list. One html render of
// Statements, the reader's.
feature("Statements sends a customer's statement, each its result; a reader's preview shows the refusal", {
    when() {
        signIn("john.doe")
        settle().invoice(f, "35")
        const selection = {organizationPartyId: f.org, customerPartyId: f.customer}
        const page = render(f.users.read, "Invoice/Statements", Object.assign({showStatements: "Y"}, selection), "get", "html")
        const send = (userId, operationKey, toAddresses) => {
            signIn(userId)
            const wasDisabled = ec.artifactExecution.disableAuthz()
            try {
                const out = ec.screen
                    .makeTest()
                    .rootScreen(webroot)
                    .render(
                        base + "Invoice/Statements/sendStatements",
                        Object.assign({operationKey, toAddresses}, selection),
                        "post"
                    )
                const result = {
                    errors: Array.from(out.errorMessages || []).join(" | "),
                    messages: Array.from(ec.message.messages || []).join(" | ")
                }
                ec.message.clearAll()
                return result
            } finally {
                if (!wasDisabled) ec.artifactExecution.enableAuthz()
                signIn("john.doe")
            }
        }
        return {
            page,
            unaddressed: send(arUser, "spec-mny-stmt-1", ""),
            invalid: send(arUser, "spec-mny-stmt-2", "not-an-address")
        }
    },
    then({page, unaddressed, invalid}) {
        page.errors == ""
        !page.output.includes("Error rendering") && !page.output.includes("Exception in render")
        page.output.includes("PERMISSION_DENIED") && !page.output.includes("No customer has an open balance")
        unaddressed.errors == "" && unaddressed.messages.includes(f.customer + " · USD: No billing recipient")
        invalid.errors == "" && invalid.messages.includes("not-an-address: Invalid recipient address")
    }
})
