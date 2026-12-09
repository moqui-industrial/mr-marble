// The lead task "change an order" in the terminal (MR-Upgrade §5.6, D2, §7 phase 3; plan/impl-orders.md), at 132x43. Directly where
// Mantle allows it: a MarbleErpSell user adds a line to a placed sale on the entry row, at an entered price with its reason. By a
// proposal where the direct edit is closed: on an approved sale the user proposes a new price of a line (Propose change), a
// second Sell user approves it (the proposer may not), and the first applies it from the previewed proposal; the line has the
// new price. The fixtures are OrderLeadTaskFixtures (the suite's server). An acceptance walk.
// Run: ./moq accept mr-marble --spec OrderChangeTerminal
let seller, approver
spec({
    setupSpec() {
        seller = ssh.connect({user: "odw.sell", password: "moqui"})
        approver = ssh.connect({user: "odw.approver", password: "moqui"})
    }
})
const session = (connection, path) => connection.agentApps(path, {size: "132x43"})
// one command, its answer's screen, path and whether it answered ok
function run(apps, line) {
    const answer = apps.command(line)
    return {
        ok: !!answer.ok,
        screen: String(answer.screen || ""),
        parameters: answer.parameters || {},
        reason: answer.reason || ""
    }
}

feature("a Sell user adds a line to a placed sale on the entry row, at a price with its reason", {
    when() {
        const apps = session(seller, "/apps/marble/Order/OrderDetail?orderId=ODW_TUI_EDIT_SO")
        run(apps, "set AddLineForm.productId ODW_SERVICE_ADD")
        run(apps, "set AddLineForm.quantity 3")
        run(apps, "set AddLineForm.unitAmount 40")
        run(apps, "set AddLineForm.priceOverrideReason Terminal walk quoted")
        const added = run(apps, "do Add")
        apps.close()
        return {added}
    },
    then({added}) {
        // the order's total with the new line of 3 at 40.00 (two at 50.00 before)
        added.ok && added.screen.includes("SO ODW_TUI_EDIT_SO · Placed") && added.screen.includes("$220.00")
        added.screen.includes("ODW_SERVICE_ADD") && added.screen.includes("40.00")
    }
})

feature("an approved sale changes by a proposal: proposed, approved by another Sell user, applied with the new price", {
    when() {
        const path = "/apps/marble/Order/OrderDetail?orderId=ODW_TUI_CHANGE_SO"
        const apps = session(seller, path)
        const proposeOpen = run(apps, "do Propose change")
        run(apps, "set Change Price of a line")
        run(apps, "set Line 01")
        run(apps, "set New price 45")
        run(apps, "set Reason Terminal walk discount")
        const saved = run(apps, "do Propose")
        const changeRequestId = String(saved.parameters.changeRequestId || "")
        const changePath = path + "&changeRequestId=" + changeRequestId
        const other = session(approver, changePath)
        run(other, "do Propose change")
        const approved = run(other, "do Approve change")
        other.close()
        run(apps, "go " + changePath)
        const preview = run(apps, "do Propose change")
        const applied = run(apps, "do Apply change")
        apps.close()
        return {proposeOpen, saved, changeRequestId, approved, preview, applied}
    },
    then({proposeOpen, saved, changeRequestId, approved, preview, applied}) {
        proposeOpen.ok && proposeOpen.screen.includes("Propose change")
        saved.ok && changeRequestId != ""
        approved.ok
        preview.ok && preview.screen.includes("Change " + changeRequestId) && preview.screen.includes("Approved")
        applied.ok && applied.screen.includes("$45.00") && applied.screen.includes("$90.00")
    }
})
