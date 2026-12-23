// A production run's kind on Marble's Run screens (MR-Upgrade D6): a work order (Mantle's production services: lifecycle,
// materials, output) or a legacy run (its own forms and tabs), by Mantle's one rule (ProductionServices.get#RunKind: a legacy
// run has no BOM and no run lines; a subcontract's work order with lines and no BOM is a work order). CC0 plus patent grant.

// true for a work order, false for a legacy run or a record that is not a production run
// hemp: mr-marble:outline/ProductionOrders
function productionOrder(workEffortId) {
    if (!workEffortId) return false
    const out = ec.service.sync().name("mantle.work.ProductionServices.get#RunKind").parameters({workEffortId}).call()
    return out?.legacyRun === false
}

;({productionOrder})
