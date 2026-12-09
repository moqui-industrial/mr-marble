/* CC0. Retired (plan/MR-Upgrade.md §5.2): the active organization chip of marble.xml took its place, and
   data/SimpleScreensSetupData.xml no longer names it. It draws nothing, so a database loaded before, whose ScreenThemeResource
   row still names it, loads it without an error; delete that row and then this file. */
define({ template: '<span v-if="false"></span>' });
