// The lead task "hold and release" in the terminal (MR-Upgrade §5.6, §7 phase 3; plan/impl-orders.md): a MarbleErpSell user's
// agent-apps session at 132x43 on a placed sale: Hold with its reason, the open hold on the screen, Release with a comment, then
// Approve, each a command as a person's keys; and a buyer who may not approve, on a placed purchase order: Hold offers the types
// they may place, the first chosen, and neither Manual nor Approve, and Buy's approver releases their Change hold
// (plan/ui-review-buy.md BUY-03, BUY-UI-010). The fixtures are OrderLeadTaskFixtures (the suite's server). An acceptance walk.
// Run: ./moq accept mr-marble --spec OrderHoldTerminal
const open = (user, orderId) =>
    ssh.connect({user, password: "moqui"}).agentApps("/apps/marble/Order/OrderDetail?orderId=" + orderId, {size: "132x43"})
let apps
spec({
    setupSpec() {
        apps = open("odw.sell", "ODW_TUI_HOLD_SO")
    }
})
// one command, its answer's screen and whether it answered ok
function run(line, session = apps) {
    const answer = session.command(line)
    return {
        ok: !!answer.ok,
        screen: String(answer.screen || ""),
        overlay: JSON.stringify(answer.overlay ?? ""),
        reason: answer.reason || ""
    }
}

feature("a Sell user holds a placed sale with a reason, releases it with a comment and approves it in the terminal", {
    when() {
        const opened = run("look")
        const dialog = run("do Hold")
        run("set Reason Terminal walk: hold for the customer")
        const held = run("do Hold")
        run("do Release")
        run("set Comment Terminal walk: released")
        const released = run("do Release")
        // the order has approval warnings (no payment, no address): Approve asks with them, Yes approves
        const warnings = run("do Approve")
        const approved = run("do Yes")
        return {opened, dialog, held, released, warnings, approved}
    },
    then({opened, dialog, held, released, warnings, approved}) {
        opened.ok && opened.screen.includes("SO ODW_TUI_HOLD_SO · Placed")
        opened.screen.includes("h=Hold") && opened.screen.includes("m=Propose change")
        dialog.ok && dialog.screen.includes("Hold type")
        held.ok && held.screen.includes("SO ODW_TUI_HOLD_SO · Held") && held.screen.includes("Holds (1)")
        held.screen.includes("Terminal walk: hold for the customer")
        released.ok && released.screen.includes("SO ODW_TUI_HOLD_SO · Placed") && released.screen.includes("Holds 0")
        warnings.ok && warnings.overlay.includes("with these warnings")
        approved.ok && approved.screen.includes("SO ODW_TUI_HOLD_SO · Approved")
    }
})

feature("a buyer who may not approve holds a purchase order with a type of their own, and the Buy approver releases it", {
    when() {
        const buyer = open("odw.buyer", "ODW_TUI_HOLD_PO")
        const opened = run("look", buyer)
        const dialog = run("do Hold", buyer)
        run("set Reason Terminal walk: price to confirm", buyer)
        const held = run("do Hold", buyer)
        const approver = open("odw.buy", "ODW_TUI_HOLD_PO")
        run("do Release", approver)
        run("set Comment Terminal walk: price agreed", approver)
        const released = run("do Release", approver)
        return {opened, dialog, held, released}
    },
    then({opened, dialog, held, released}) {
        opened.ok && opened.screen.includes("PO ODW_TUI_HOLD_PO · Placed") && !opened.screen.includes("=Approve")
        dialog.ok && /Hold type.*Change/.test(dialog.screen) && !dialog.screen.includes("OhtManual")
        held.ok && held.screen.includes("PO ODW_TUI_HOLD_PO · Held") && held.screen.includes("price to confirm")
        !held.screen.includes("=Release")
        // the line that counts its holds is below the screen, under the purchase approval
        released.ok && released.screen.includes("PO ODW_TUI_HOLD_PO · Placed") && !released.screen.includes("Holds (")
        released.screen.includes("a=Approve") && !released.screen.includes("=Release")
    }
})
