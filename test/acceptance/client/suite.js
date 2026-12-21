// The acceptance client specs of mr-marble (./moq accept mr-marble): the browser sweep of every Find screen in
// Chromium, the order to cash load script walked by two users once each (OrderToCash), the money lead tasks in the
// browser and the terminal (MoneyBillWalk, MoneySettlementWalk, on acceptance/MoneyWalkData's organization and users), a
// purchase order received in the browser (ReceivePurchaseBrowser, on ReceivePurchaseWalk's user and order), and the order
// lead tasks (hold and release, change an order) in the browser and the terminal (on OrderLeadTaskFixtures' users and
// orders), against mr-mantle and this component with SimpleScreensRender (and the Mantle flows its dependsOn names) and
// ClientAccess of test/. The default conf keeps the demo data's tarpits, which two users' one iteration stays far under
// (120 hits of one screen in 60 seconds); a real load run uses conf/MoquiLoadTestConf.xml (tarpits off), which this server
// does not need.
suite(
    [
        "FindScreens",
        "OrderToCash",
        "MoneyBillWalk",
        "MoneySettlementWalk",
        "ReceivePurchaseBrowser",
        "OrderHoldWalk",
        "OrderHoldTerminal",
        "OrderChangeWalk",
        "OrderChangeTerminal",
        "ShipmentPrintRouting"
    ],
    {
        // the SSH listener for the terminal walks (agent-apps), on a free port
        server: {
            components: ["mr-mantle", "mr-marble"],
            specs: ["SimpleScreensRender", "ClientAccess", "MoneyWalkData", "ReceivePurchaseWalk", "OrderLeadTaskFixtures", "ShipmentPrintData"],
            properties: {moqui_conf__ssh_server__enabled: "true"}
        }
    }
)
