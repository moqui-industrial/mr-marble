// The invoice and payment record screens' writes go through Mantle's rule-bearing services with the guard each names
// (plan/MR-Upgrade.md §6.1, §6.10; plan/impl-money.md): Edit Invoice's status change posts the page's lastUpdatedStamp to
// change#InvoiceState, so a stale page is refused; the bill dialog's enterBill is import#Bill, so a supplier's reference
// already recorded is refused at entry; Edit Payment's settlement dialog previews one payment across two invoices with a
// write-off and applies the review it showed. The rules are Mantle's and tested there; these check the screens' wiring.
// One html render of Edit Invoice carries the page's checks: the header band, the status bar's move, the actions by
// capability, and no posted-ledger tool for a user without ACCOUNTING_POSTED_EDIT.
// Run: ./moq test mr-marble --spec MoneyRecords
const settle = () => ec.resource.script("component://mr-mantle/test/account/AccountingSettlementFixtures.js")
const webroot = "component://webroot/screen/webroot.xml"
const base = "apps/marble/Accounting/"
let f, arUser, apUser, payUser, otherOrgUser

// a transition or screen of Marble's as the user, artifact authorization off (the rules are Mantle's, by permission)
function render(username, path, parameters, method = "post", mode = null) {
    login(username)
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
        login("john.doe")
    }
}
const invoiceRow = invoiceId => settle().lib.one("mantle.account.invoice.Invoice", {invoiceId})

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        f = settle().fixtures("SPEC_MNY")
        // a receivables clerk who also approves (a write-off is issued as a credit), and an AP clerk who imports bills
        arUser = settle().user(f, "ARAPPROVE", ["RECEIVABLE_EDIT", "RECEIVABLE_VIEW", "INVOICE_APPROVE", "ACCOUNTING_VIEW"])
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
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanup() {
        login("john.doe")
    },
    cleanupSpec() {
        login("john.doe")
        settle().base.cleanupLocks(f.org)
    }
})

feature("Edit Invoice's status change posts the page's revision: a stale page is refused, the current one finalizes", {
    when() {
        login(f.users.ar)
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
                render(apUser, "Invoice/EditInvoice/enterBill", {
                    invoiceId: "none",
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
        login(arUser)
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
        const review = settle().lib.one("mantle.account.payment.PaymentReview", {previewId})
        const applied = render(arUser, "Payment/EditPayment/applySettlement", {
            paymentId,
            previewId: review?.previewId,
            inputFingerprint: review?.inputFingerprint,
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

// Edit Payment's status and Bulk Checks' delivery go through Mantle's payment lifecycle (preview#PaymentState then
// change#PaymentState), and its Cancel with invoices through cancel#PaymentWithInvoices (MR-Upgrade §11, round 2): a stale
// page is refused, a proposed payment is cancelled with a reason, a check made for an invoice is refused delivery by
// Mantle's rule (no longer written Delivered), and a posted payment is voided with the invoice it pays. Mantle's rules are
// tested there (AccountingPaymentLifecycle, MoneyGuards).
feature("Edit Payment and Bulk Checks change a payment's status through Mantle's payment lifecycle and guarded cancel", {
    when() {
        login(payUser)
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
            check: statusOf(check),
            withInvoices,
            posted: statusOf(posted),
            paid: invoiceRow(paid).statusId
        }
    },
    then({stale, cancelled, proposed, delivered, messages, check, withInvoices, posted, paid}) {
        stale.errors.includes("STALE_REVISION")
        cancelled.errors == "" && proposed == "PmntCancelled"
        check == "PmntPromised" && (messages + delivered.errors).includes("not delivered")
        withInvoices.errors == "" && posted == "PmntVoid" && paid == "InvoiceCancelled"
    }
})

// Edit Invoice's issued line edit (updateInvoiceItemClosed) is Mantle's update#InvoiceItemClosed, which checks the side's
// edit permission in the user's organization (MoneyGuards tests the rule)
feature("an issued invoice's line is changed by the organization's clerk and refused to another organization's", {
    when() {
        login(arUser)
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

feature("Edit Invoice shows the header band, the status bar's move and the actions the user may take, no posted-ledger tool", {
    when() {
        login(arUser)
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
        output.includes("PDF")
        !output.includes("Re-post Invoice")
        output.includes("Files 0")
        // the invoice's posting, in its collapsed box
        output.includes("GL transactions 1")
    }
})
