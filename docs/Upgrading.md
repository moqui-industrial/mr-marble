# Upgrading a database

A database loaded before the MR Upgrade of Marble ([plan/MR-Upgrade.md](../plan/MR-Upgrade.md)) needs three things that
no ordinary load does for it. A new database needs none of them.

## A seed load

With the server stopped, load the seed type: `./moq load seed` in a checkout, `moqui load types=seed` on an installed
server. It brings, from mr-marble: the grants of the record codes, quick create, the Organization screen and Quick
Search, the palette's results page (`data/ZmeMarbleErpShellSeedData.xml`); `MarbleErpAdmin`'s added permissions, Full's
and Work's `PROJECT_VIEW_ALL` and `PROJECT_MANAGE`, Full's `RECORD_NOTE_ADMIN`, Setup's refusal of a bank's payment
files and their registry rows (`data/ZmeMarbleErpSetupPermissionData.xml`); the lists' queues
(`data/ZmeMarbleListPresetsData.xml`, `data/ZmeMarbleListPresetsWorkData.xml`); and the screens' help, whose rows now
name Mantle's reference notes in mr-mantle `docs/screen/` (`data/SimpleScreensDocumentData.xml`: each row of an older
database, which names a `component://mr-marble/document/...` file that is gone, is rewritten by its key). From mr-mantle
it brings the permissions the moved writes check (`ACCOUNTING_POSTED_EDIT`, `SHIPMENT_UNSHIP`, `PROJECT_VIEW_ALL`,
`PROJECT_MANAGE`, `RECORD_NOTE_ADMIN`), each granted to `ADMIN`. Without it a Marble area user has no codes, quick
create, queues or Quick Search, a Setup user still opens a bank's payment files, the screens' help opens nothing, and
`ADMIN` loses the posted-ledger tools and Un-Ship.

The queues are the app's definitions: each seed load writes them again, so a change to a `MARBLE_*` saved find is made
in the data file, and a user's own queue is a saved find of another id.

## The groups, by hand

Marble's groups (`MarbleErpFull` and one per menu group) are seed-initial, so that a seed load does not undo an
administrator's changes to them, and a database made before them, or before a grant was added to them, gets them only
by loading the file:

```sh
./moq load -l runtime/components/addon/mr-marble/data/ZmeMarbleErpSetupGroupsData.xml   # or moqui load location=...
```

This writes the groups' rows as the file has them again: their permissions (among the later ones `SHIPMENT_UNSHIP`,
`COMMERCE_MERCHANDISE`, `SALES_TEAM_VIEW`), their filter sets
(`MARBLE_USER_ORG` with its asset filter) and their compact-density preferences. Redo an administrator's own changes to
those groups afterwards.

## Retired header parts

The Quick Search box and the organization chooser in the header are gone (the palette and the Organization screen
replace them), but the loader does not delete rows. Delete these `moqui.screen.ScreenThemeResource` rows (the System
app's entity data editor, or SQL), of resource type `STRT_HEADER_NAVBAR_COMP`:

| Theme | Sequence | Resource |
| --- | --- | --- |
| `DEFAULT_QUASAR` | 125 | `/ssstatic/lib/QuickSearch.qvue` |
| `DEFAULT_QUASAR` | 130 | `/ssstatic/lib/ActiveOrgNav.qvue` |
| `DEFAULT` | 135 | `/ssstatic/lib/ActiveOrgNav.js` |

Until they are deleted, the three files stay in `screen/ssstatic/lib/` as stubs that draw nothing; once no database
names them, the files can be deleted too.
