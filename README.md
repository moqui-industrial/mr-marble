# MR Marble - Marble ERP and Simple Screens for MR Moqui

> **Read this first.** Marble ERP is an application for you to customize, not a finished product. There is no company
> behind it, and no assurance that it is fit or safe for your use: whether to run it is your decision and your
> responsibility. More on that, and on security, is in [MR Moqui's
> README](https://github.com/moqui/mr-moqui#read-this-first). Until 0.1.0 the data model and stored data change
> without migrations: use development machines and demo data only, off the public internet.

Marble ERP is the ERP application of Moqui on [MR Moqui](https://github.com/moqui/mr-moqui), the Moqui framework in
Rust: **the one compact app for people who know the business and the system**, who want every record within a few
keystrokes and would rather have speed than guidance. It plans and manages businesses that produce goods and services
and sell to individuals and organizations, on [Mantle](https://github.com/moqui/mr-mantle)'s data, from procure to pay
and order to cash. It is a working ERP to start from and change.

| | [IronStone BOSS](https://github.com/moqui/mr-boss) | Marble ERP |
| --- | --- | --- |
| For | A person in a role, who may be new to the system | A person who knows the business, the records and their ids |
| Shape | Sixteen apps, each with a home, queues and guidance | One app with everything in it, one menu |
| A record | Overview, tabs, one main action, the rest under More | One page, every action a button with its key, lines edited in place |
| Changing a record | Guided: proposals, previews, confirmations | Direct, with the same Mantle rules enforced underneath |
| Runs best | Browser, phone for some roles | Browser at a desk, and the terminal |

Both run on the same Mantle data, side by side, and a deployment may have either or both: a change made in one is the
same record in the other. Marble does not depend on BOSS. This repository has it in one component, `mr-marble`:

- **Marble ERP**: the application's shell and dashboard, at `/qapps/marble` (the browser client), `/apps/marble`
  (plain HTML) and in the terminal (`moqui tui`). Its screens are Simple Screens.
- **Simple Screens**: the find and record screens under `screen/SimpleScreens/`, with their forms, sections and
  transitions. They are Marble's own and designed for it first; another component may still mount, include or extend
  them (`component://mr-marble/screen/SimpleScreens/...`), and takes their changes as they come.
- **My Account**: a person's own messages, calendar, tasks, requests, time entries, expenses and account settings,
  at `/qapps/my`.

![The Marble ERP dashboard: customer, internal and supplier activities side by side.](docs/images/marble-dashboard.png)

The plan Marble follows, and what was built of it, is [plan/MR-Upgrade.md](plan/MR-Upgrade.md); the screen checklist is
[plan/MIGRATION-STATUS.md](plan/MIGRATION-STATUS.md), and the browser review runs from the UI review files
([plan/ui-review-guide.md](plan/ui-review-guide.md)). The print documents are HTML, sent as PDF.

## Get it and try it

In an [mr-moqui](https://github.com/moqui/mr-moqui#quick-start) checkout:

```sh
./moq component-get mr-marble   # With mr-mantle, which it depends on
./moq load                      # Seed and demo data
./moq run
```

Open `https://localhost:8443`, sign in as `john.doe` with the password `moqui`, and choose Marble ERP in the app
list. The demo data is Mantle's: a company, Biziwork Industries, with customers, suppliers, products and orders.

To work from the keyboard (record codes such as `so 100000` in the palette, `g` keys, a key for each record action,
list row keys, `[` and `]`, quick create, the active organization), see [Codes and keys](docs/Codes-and-Keys.md).

An administrator limited to some of the organizations on a server changes the accounts and groups of the people who work there;
those of a person who works for another one too need `ADMIN_IDENTITY_GLOBAL`.

A user who is not in `ADMIN` gets Marble through its groups, given in Admin's access screens: `MarbleErpFull` for
everything, or one group per menu group (`MarbleErpSell`, `MarbleErpBuy`, `MarbleErpStock`, `MarbleErpMake`,
`MarbleErpMoney`, `MarbleErpWork`, `MarbleErpSetup`). They are in `data/ZmeMarbleErpSetupGroupsData.xml`. The older
`MarbleErpAdmin` is deprecated: kept for the accounts in it with Full's grants, and given to no one new. A database
loaded before Marble's upgrade needs the steps of [Upgrading a database](docs/Upgrading.md).

**The handheld warehouse** is a small application for the width of a scanner (`screen/BasicHandheld/Warehouse.xml`): choose
the warehouse, then scan an asset, a container, a location or a product to move it, scan a shipment to pack it, see which
picking locations need stock, and receive stock that has no purchase order. It is mounted nowhere by default: an
organization that uses handhelds adds it to the applications, in the `MoquiConf.xml` of its own component or in the runtime
conf, and starts the server again. The name must be `hhwh`, which its links use:

```xml
<screen-facade><screen location="component://webroot/screen/webroot/apps.xml">
    <subscreens-item name="hhwh" menu-title="HH Warehouse" menu-index="20"
            location="component://mr-marble/screen/BasicHandheld/Warehouse.xml"/>
</screen></screen-facade>
```

In a conf that has a `screen-facade` element already, as `MoquiDevConf.xml` has, put only the `screen` element inside that one: a
second `screen-facade` in the same file is not read.

It is then in the app list and at `/qapps/hhwh`. A user needs to be in `MarbleErpStock`, `MarbleErpFull` or `ADMIN`: they hold
its artifact group `SimpleHhWh`, which any other user is refused without, and the stock permissions its services ask for
(Mantle's `STOCK_RECEIVE`, `STOCK_MOVE`, `SHIPMENT_PACK` and others). A link there to a record that only the desk shows, such
as an order in Pack Shipment, is drawn without its target.

An employee's birth date, home and mobile phone and home address are shown to a user who may open the Party screens (Full
and Setup), where they are entered, and to the employee and HR; the customer, supplier, order and shipment screens leave
them out for anyone else (`template/party/PartyPrivacy.js`, over Mantle's rule).

The demo data has a user in each group, to see the app as that group does: `marble.full`, `marble.sell`, `marble.buy`,
`marble.stock`, `marble.make`, `marble.money`, `marble.work` and `marble.setup`, each with the password `moqui`, an
agent of Biziwork Industries and its organizations, not in `ADMIN` (`data/ZmeMarbleErpUsersDemoData.xml`). In the
terminal: `moqui tui --user marble.sell --path /apps/marble`.

**The coach house** is Marble's building in the town of [IronStone THREE](https://github.com/moqui/mr-three), where that is
installed: its queues to approve, to ship, late and held as piles that open Find Order at that queue, and Marble's menus around
the room. An administrator turns it on there (`mod/coach-house/`, the sources in `screen/marble.xml` and
`service/marble/WorldServices.xml`). Each person sees the queues that Find Order has for them, and somebody without Marble sees
an empty lot. Marble needs nothing of THREE.

To have this component load before yours, depend on it in your `component.xml`:

```xml
<depends-on name="mr-marble"/>
```

## Moq it

To *moq* is to make by customizing or extending, and most ERP work is that. Your fields, columns, screens and rules go in
a component of your own beside this one: a `screen-extend` for a screen of Marble's, or a screen of yours that includes
its forms. [Moq your apps](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Customizing.md) has the ways from a setting to an app of your own, with an example.

## Developing

Read mr-moqui's [AGENTS.md](https://github.com/moqui/mr-moqui/blob/master/AGENTS.md) and
[application practices](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Practices-App-Dev.md) first.

```sh
./moq test mr-mantle mr-marble --spec NAME   # The specs you touched, while working and before a commit
./moq test-apps                              # Every app component's regression suite, once at the end of a batch or work session
./moq accept mr-mantle mr-marble             # The acceptance suite (the screen sweeps), when asked
```

Every transition names the HTTP method it takes: `post` when it changes something, `get` for a link or a drop-down's read
([which to name](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Practices-App-Dev.md)). `TransitionMethods` refuses one
that names none, and a GET that writes.

The suites and their specs are in [test/README.md](test/README.md). The help on the order, invoice, payment,
shipment and GL account screens is Mantle's reference notes, in mr-mantle's
[docs/screen/](https://github.com/moqui/mr-mantle/tree/master/docs/screen), attached to the screens in
`data/SimpleScreensDocumentData.xml`. The skills an agent uses on Marble's screens are in `skill/`, checked by
`moqui test mr-marble --skills` against `test/skill-retrieval.json`.

`hemp/` has the designs of Marble's screens as a [HEMP set](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Dev-AIDE.md), linked to the business
stories in mr-mantle's `hemp/`; check it with `moqui check --hemp runtime/components/addon/mr-marble`.

## Coming from Moqui Java

Marble began as the port of the Java Moqui components [SimpleScreens](https://github.com/moqui/SimpleScreens) and
[MarbleERP](https://github.com/moqui/MarbleERP). Someone who uses them on Moqui Java today finds the same records and
screens here, made denser and keyboard first. The two were ported in forks (Groovy and FreeMarker to JavaScript, XSL-FO
to HTML print), then merged into this repository with the commit history of both. A component that depended on either
now depends on `mr-marble`, and its `component://SimpleScreens/` locations become `component://mr-marble/`; the screen
tree keeps its name, `screen/SimpleScreens/`. The renames are in mr-moqui's [Moqui Java migration
notes](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Moqui-Java-Migration.md). Questions are welcome on the
[Moqui forum](https://forum.moqui.org).

## License and Contributing

[CC0 1.0 Universal with a Grant of Patent License](LICENSE.md). To contribute code, sign
[AUTHORS.md](AUTHORS.md) in a commit from the account that submits the pull request; its Contributing
section has the details.
