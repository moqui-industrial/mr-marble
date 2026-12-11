// The mr-marble screen sweeps (./moq accept mr-marble), one per app per mode: My Account's and Marble's html sweep
// (SimpleScreensRender, under marble.xml). Select these specs together with mr-mantle; dependsOn selects the eight
// fixture flows, not the entire Mantle suite.
suite(["MyAccountScreens", "SimpleScreensRender"])
