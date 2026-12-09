// The lead task "hold and release" in the terminal (MR-Upgrade §5.6, §7 phase 3; plan/impl-orders.md): a MarbleErpSell user's
// agent-apps session at 132x43 on a placed sale: Hold with its reason, the open hold on the screen, Release with a comment, then
// Approve, each a command as a person's keys. The fixtures are OrderLeadTaskFixtures (the suite's server). An acceptance walk.
// Run: ./moq accept mr-marble --spec OrderHoldTerminal
let apps
spec({
    setupSpec() {
        apps = ssh
            .connect({user: "odw.sell", password: "moqui"})
            .agentApps("/apps/marble/Order/OrderDetail?orderId=ODW_TUI_HOLD_SO", {size: "132x43"})
    }
})
// one command, its answer's screen and whether it answered ok
function run(line) {
    const answer = apps.command(line)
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
