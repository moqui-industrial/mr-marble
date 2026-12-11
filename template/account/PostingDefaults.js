// Org Settings' posting mappings (screen/SimpleScreens/Accounting/OrgSettings; plan/MR-Upgrade.md §6.11 C): each tab writes
// through Mantle's SetupServices.store#PostingDefault with a reason and the revision of the mapping the page showed, so a
// mapping changed since is refused. This reads those revisions, by the kind's key, for the tabs' rows to post back.
// CC0 plus patent grant.

// Each kind's entity and key fields (Mantle's AccountingSetup.js mappings, for the kinds Org Settings shows).
const kinds = {
    type: ["GlAccountTypeDefault", ["glAccountTypeEnumId"]],
    item: ["ItemTypeGlAccount", ["itemTypeEnumId", "direction"]],
    invoice: ["InvoiceTypeTransType", ["invoiceTypeEnumId", "isPayable"]],
    payment: ["PaymentTypeGlAccount", ["paymentTypeEnumId", "isPayable", "isApplied"]],
    instrument: ["PaymentInstrumentGlAccount", ["paymentInstrumentEnumId", "isPayable"]],
    asset: ["AssetTypeGlAccount", ["assetTypeGlAccountId"]],
    financialType: ["FinancialAccountTypeGlAccount", ["finAccountTypeId"]],
    financialReason: ["FinancialAccountReasonGlAccount", ["reasonEnumId"]]
}

// The key of a mapping row of a kind: its key fields' values joined.
function keyOf(kind, row) {
    return kinds[kind][1].map(field => (row == null ? "" : (row[field] ?? ""))).join("|")
}

// The organization's mappings of a kind, their revisions (as posted back: milliseconds) by key.
function stamps(kind, organizationPartyId) {
    const [entity, keyFields] = kinds[kind]
    const list = ec.entity
        .find("mantle.ledger.config." + entity)
        .condition("organizationPartyId", organizationPartyId)
        .selectFields([...keyFields, "lastUpdatedStamp"])
        .list()
    return Object.fromEntries(Array.from(list).map(row => [keyOf(kind, row), String(Number(row.lastUpdatedStamp))]))
}

;({kinds, keyOf, stamps})
