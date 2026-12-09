// The acceptance client specs of mr-marble (./moq accept mr-marble): the browser sweep of every Find screen in
// Chromium, the order to cash load script walked by two users once each (OrderToCash), and the order lead tasks (hold and
// release, change an order) in the browser and the terminal, against mr-mantle and this component with SimpleScreensRender
// (and the Mantle flows its dependsOn names), ClientAccess of test/ and the walks' OrderLeadTaskFixtures. The default
// conf keeps the demo data's tarpits, which two users' one iteration stays far under (120 hits of one screen in 60
// seconds); a real load run uses conf/MoquiLoadTestConf.xml (tarpits off), which this server does not need.
suite(["FindScreens", "OrderToCash", "OrderHoldWalk", "OrderHoldTerminal", "OrderChangeWalk", "OrderChangeTerminal"], {
    server: {components: ["mr-mantle", "mr-marble"], specs: ["SimpleScreensRender", "ClientAccess", "OrderLeadTaskFixtures"]}
})
