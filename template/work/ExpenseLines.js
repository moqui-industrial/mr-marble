// The expense line types (ItemExpense and its family), which My Account's expense invoice lines change through Mantle's
// store#ExpenseInvoiceItem; a line of another kind (a worker's time) is read only there (MR-Upgrade §6.12 C). CC0 plus patent grant.
// hemp: mr-marble:outline/MyTimeAndExpenses
function expenseTypeIds() {
    return ["ItemExpense"].concat(
        Array.from(
            ec.entity
                .find("moqui.basic.Enumeration")
                .condition({enumTypeId: "ItemType", parentEnumId: "ItemExpense"})
                .selectField("enumId")
                .useCache(true)
                .list()
        ).map(row => row.enumId)
    )
}
;({expenseTypeIds})
