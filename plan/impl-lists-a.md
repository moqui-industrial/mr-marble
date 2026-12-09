# MR Upgrade phase 2, batch `lists-a`: the find screens

[MR-Upgrade.md](MR-Upgrade.md) §5.3 on the find screens of Order, Return, Customer, Supplier, Party, Catalog,
ProductStore and Request (branch `mru/lists-a`). Find Order is the model; its pattern comes first, for the other lists.

## How to do a find (the Find Order pattern)

Read `screen/SimpleScreens/Order/FindOrder.xml` beside this list; `Return/FindReturn.xml` and `Request/FindRequest.xml` are
the same pattern on a plain list with no module of its own, the shorter example.

1. **One line a row.** One field a column in the untyped `<columns>`, by importance: id, kind, status (a word, no
   style), the other party, the amount, the dates; then what still fits at 132 columns. A stacked column is split into
   fields of its own; a label appended to a link (Find Order's customer classification) becomes its own column. Every
   other field stays a field, so the column picker (`select-columns="true"`) offers it. A small flat
   `<columns type="mobile">` (under 600 px) keeps three. Dates `display format="yyyy-MM-dd"`.

   ```xml
   <columns>
       <column><field-ref name="orderId"/></column>
       <column><field-ref name="orderKind"/></column>
       <column><field-ref name="partStatusId"/></column>
       <column><field-ref name="tradePartyId"/></column>
       <column><field-ref name="partTotal"/></column>
       <column><field-ref name="placedDate"/></column>
       ...
   </columns>
   ```

   The entity-find selects only the column fields (and `select-field`): a field the row-actions read but no default
   column shows goes in `select-field`. A computed column (`orderKind`, `tradePartyId`) is set in `row-actions`.

2. **80 terminal columns.** `print-width` on the first five or six fields sizes them in the terminal (and the text and
   PDF exports only; the browser ignores it): characters for ids, amounts and dates, a percent for status and party,
   which grow with the window. Always give `print-width-type`. Without it a long name widens the column to 40.

   ```xml
   <field name="orderId" print-width="12" print-width-type="characters">
   <field name="partStatusId" print-width="15" print-width-type="percent">
   ```

3. **Enter and peek.** `row-open-field="<id field>"` on the form-list, and `peek-url="../<RecordScreen>"` where the
   record screen takes `peek=true`. The peek's key is the first hidden field, else the row-selection `id-field`; name
   the id field so it is the record screen's parameter (Find Order: `orderId`, no hidden fields).

4. **Queues.** Saved finds in `data/ZmeMarbleListPresetsData.xml` (`FormListFind` with its `fields`, and `userGroups`
   ADMIN, MarbleErpFull, MarbleErpAdmin and the menu group's), `formLocation` the screen's location and
   `.form_list$<FormName>`. Each names a status (or another find field), so the list's `default-parameters` do not
   apply. Shown as links above the list, active one primary, with a count where it is cheap:

   ```xml
   <section-iterate name="OrderQueueLinks" list="queueLinks" entry="queue"><widgets>
       <link url="." text="${queue.label}${queue.count == null ? '' : ' ' + queue.count}"
               parameter-map="{formListFindId:queue.id}" btn-type="primary" condition="queue.active"/>
       <link ... btn-type="default" condition="!queue.active"/>
   </widgets></section-iterate>
   ```

   `queueLinks` is set in the screen's actions by `template/basic/ListFind.js` `queueLinks(queues, formListFindId,
   countOf)`: the queues in the order shown (`{id, label}`, `count: false` for one not counted), and a count by
   `ListFind.queueFind(entityName, id, {skipFields, keyFields, more}).count()` (the saved find's fields through
   `searchFormMap`, `more(parameters, find)` adding the list's own conditions, `keyFields` distinct). Find Return's:

   ```xml
   <script><![CDATA[
       const listFind = ec.resource.script('component://mr-marble/template/basic/ListFind.js')
       queueLinks = listFind.queueLinks([{id: 'MARBLE_RTN_AUTHORIZE', label: 'To authorize'}, ...], formListFindId,
           (id) => listFind.queueFind('mantle.order.return.ReturnHeaderDetail', id, {skipFields: 'orderId', keyFields: 'returnId'}).count())
       returnListCondition = listFind.quickCondition(quickFilter, ['returnId', 'orderId', 'orderDisplayId', 'supplierRmaId'],
           ['customerPartyId', 'vendorPartyId'])
       keepJson = ec.resource.script('component://mr-marble/template/basic/ListSelection.js').keepJson()
   ]]></script>
   ```

   A condition the find fields cannot say (late, delivered not billed, overdue) is a header field of the find dialog (a
   `check`) that the screen (or the list's module, `template/order/OrderQueues.js`) turns into a condition with the
   quick filter's, passed to the list's find as `<econdition-object field="returnListCondition"/>`, and to the counts
   by `more`. A rule the list's find has in XML (Find Request's HR case) goes into that condition too, so the counts
   keep it. A script module cannot be kept in the context (its functions do not survive): call `ec.resource.script(...)`
   where it is used, in a `<script>` or a `from`.

5. **Quick filter.** A `form-single` with `transition="."` and one `text-line` (`quickFilter`) and a submit, beside
   New. `ListFind.quickCondition(text, idFields, partyFields)` makes an `or` over the id fields (`like`, ignore case)
   and the party fields in the ids whose name or pseudo id has every word (`PartyDetail`, at most 200). With a quick
   filter the list's default window goes: `default-parameters partStatusId="${quickFilter ? '' : '...'}"`. A list on
   the search index (the party finds) keeps its search field as the quick filter.

6. **Selection.** `row-selection id-field="<id>" parameter="selected<Ids>" list-mode="true"`, after `row-actions`.
   One `action` a status verb, a form-single without a dialog (a button on the selection bar; after the list in the
   terminal), each posting `selectedAction` and `keep` (the find, `keepJson`) to one transition:

   ```xml
   <action><form-single name="ApproveSelected" transition="actOnSelected">
       <field name="selectedAction" from="'approve'"><default-field><hidden/></default-field></field>
       <field name="keep" from="keepJson"><default-field><hidden/></default-field></field>
       <field name="submitButton"><default-field title="Approve"><submit/></default-field></field>
   </form-single></action>
   ```

   The transition builds one item a row (`{label, service, parameters}`, or `{label, refused}` when the row is not in
   a status the action starts from; `ListSelection.byStatus(selected, {entityName, idField, label, from, service,
   parameters, hidden})` builds them for a plain record, as Find Return and Find Request do) and hands them to
   `template/basic/ListSelection.js` `run(items, verb)`: each item in
   its own transaction (`requireNewTransaction`), a success or warning message for each, and an item's
   `check(out)` for a refusal the service answers without an error (credit held). The response keeps the find:
   `<default-response url="." parameter-map="keptParams"/>` with `keptParams = selection.kept(keep)`; screen actions set
   `keepJson = ec.resource.script('.../ListSelection.js').keepJson()`. The services are the ones the record screen calls
   for the same action. A confirmation only on what cannot be undone (Close).

7. **One New button** and the other links: a `button-menu text="New"` holding the create `container-dialog`s (their ids
   and form names unchanged), and reports in a `button-menu` of their own.

8. **Totals**: `show-total="sum"` on amount columns.

9. **Lint**: give a new `container` an `id`, or `moqui lint --screens` counts a new extension anchor.

What the framework does not have: a column set by window width. `columns type` follows `_uiType`, which is `mobile`
under 600 px and nothing else, so there is no narrower set for 600 to 1280 px; the column order and the picker stand
in for it.

## What was built

**Find Order** (`Order/FindOrder.xml`): nine flat columns (Order, Type, Status, Customer / Supplier, Total, Placed,
Their Ref, Ship By, Facility), the rest in the picker (the customer classification split off as its own column); the
queues To approve, Held, To ship, To invoice, Drafts, PO to approve, PO not sent, PO late and PO received not billed,
with counts but for the two billing ones (their find reads every delivery and billing of the orders after approval);
two new find-dialog checks, Late and Delivered not billed; a quick filter on the order id, their ref, the external id
and party names; selection with Approve, Place, Hold, Send, Complete and Close; peek to Order Detail; New (Sales Order,
Purchase Order) and Reports menus. The "apply to everything the filter matches" dialogs (Approve Orders, Close Orders,
`change#OrderPartsStatus` with `pass-through-parameters`) are gone.

**Find Return**: Return, Type (Customer or Supplier), Status, Customer / Supplier, Entered, Orders, Warehouse; queues To
authorize, Awaiting goods, To settle with counts; quick filter on the return id, order id or display id, supplier RMA
and party names; selection with Request, Approve and Cancel (`request#`, `approve#`, `cancel#Return`, Edit Return's);
peek to Edit Return; New (Customer Return, Supplier Return).

**Find Request**: ID, Name, Status, Pri, Customer, Due, Assigned To, Type, Requested (the stacked columns split); queues
To review, In progress, Waiting, Overdue (a new Overdue check in the find dialog), Drafts with counts; quick filter on the
id and name; selection with Submit, Reviewed, Start, Hold, Complete and Cancel (`update#Request` with the status, as Edit
Request sets it), a request hidden from the user (SEC-DAT-98) refused as not found. No peek: Edit Request takes no
`peek`.

**Find Product**: ID, Name, Product Type, Product Class, Owned By, Other IDs, Asset Type; queues by type (Goods,
Services, Virtual, Kits) with counts; quick filter on the id, pseudo id and name; peek to Edit Product (`productId` a
hidden field, the peek's key). One kind of New, so no menu.

**Find Party, Find Customer, Find Supplier** (Customer and Supplier extend Find Party's list): ID, Name, Roles, Class,
Username, the order links, Matches; queues Possible duplicates and Hidden (saved finds on the search's own
`hasDuplicates` and `disabled`), not counted, as each count would be a search; the search field as the quick filter,
beside New; peek to Edit Party, Edit Customer or Edit Supplier (`partyId` a hidden field); the create dialogs in one New
menu (their form names unchanged, so Find Customer's and Find Supplier's forms that extend them still do).

**Find Category, Feature, Feature Group, Product Store, Promo Code, Agreement**: already one field a column, with no
status action; they get the column picker and `row-open-field`.

Not changed: Find Promotion (an editable multi-row list), Catalog Search, and the store's own tabs
(`FindProductStoreCategory` and the like), which are lists on a record.

## Decisions

- A selection is of orders (`id-field="orderId"`), as the peek needs the order id. An action acts on each part of each
  order selected, each part reported on its own (`Order 100000:02 not approved: it is Completed`). Marble makes one
  part an order; a list row that shows a second part is rare.
- The statuses an action starts from are the screen's, so a bulk action never takes an order backwards where the
  status flow would allow it (Approve on a Completed order, Place on an Approved one): Approve from Placed, Processing,
  Held; Place from Open, Proposed, Held; Hold from Open, Placed, Processing, Approved; Send from Approved; Complete from
  Approved, Sent; Close (`cancel#OrderPart`) from any open status. The services are Order Detail's (`approve#Order`,
  `place#Order`, `update#OrderStatus` for Hold and Send, `complete#OrderPart`, `cancel#OrderPart`); phase 3 moves them
  to the rule-bearing ones. There is no Release: `approve#Order` refuses an order with an open hold reason
  (`ORDER_HOLD_OPEN`), which the row's message says; `release#OrderHold` comes with phase 3.
- The queue counts run on each render of Find Order: seven counts of `OrderPartFindView`.

- Each queue is a saved find listed for ADMIN, `MarbleErpFull`, `MarbleErpAdmin` and the menu group of its screen
  (Sell, Buy, Work, Setup), and opened by its id for anyone who may open the screen. Seed-initial, as the groups and
  the other saved finds, after `ZmeMarbleErpSetupGroupsData.xml`; a database made before needs it loaded by hand
  (`moqui load location=component://mr-marble/data/ZmeMarbleListPresetsData.xml`).
- The selection-row actions are buttons, not dialogs, as §5.1 wants every action visible; in the terminal they are the
  list's forms after the list, a line each (six on Find Order and Find Request), until F3 gives the browser list keys and
  the terminal keeps F10.
- `print-width` sizes the first columns in the terminal only; the browser keeps its own widths.

## Left

- The two billing queues of Find Order have no count; their find reads the issuances, receipts and billings of every
  order after approval, fine on demo data and to be measured on a large one.
- Hold with a reason, Release and the purpose-bound sales and purchase verbs are phase 3 (§6.2, §6.3); the selection's
  transitions name their services in one table each, so that change is a line an action.
- No narrower column set under 1280 px (see above).
- The browser at 900 px high was not measured here; the rows are one line each at the compact density, which is what
  gives about 25 rows.

## Checks

- Terminal, `moqui tui --snapshot` on the demo data at 132x43 and 80x24: Find Order shows Order, Type, Status, Customer /
  Supplier, Total and Placed at 80 columns, the rest by Shift+Right; Find Return, Find Request and Find Product their
  first four or five at 80; one line a row on each; the party finds list with the search empty (Find Party needs a search, as
  before).
- `moqui lint --screens` against the baseline (`.claude/worktrees/mru-logs/lint-baseline.txt`): nothing new in
  mr-marble; one extension-anchor finding fewer (Find Order's top row has an id).

## Tests

- `test/FindOrderQueues.spec.js` (new, regression): each of the nine order queues finds exactly its spec orders (sales and
  purchase, late by date, delivered and billed lines); the quick filter by id, their ref and party name; one qvt render
  of Find Order with a quick filter (the queues, the selection forms, the order found and one not); one post of the
  selection's approve (a Placed order approved, a Completed one refused by status). Checked to fail with a wrong
  expectation.
- `test/ListPresets.spec.js` (new, regression): every preset names a list of its screen and only that list's fields, and
  is listed for ADMIN and the full group; an approve over two selected returns and a start over two selected requests,
  one done and one refused by status, each.
- Run on the release binary: `FindOrderQueues`, `ListPresets`, `OrderRoleFilters`, `CreateDialogValues`,
  `LookupDocumentType`, `PromoCodeWrites`, `RecordScreenScope`, `AppRootLinks`, `ScreenDocuments`, `ScheduledFindEdit`,
  `RecordPeek`, `MarbleAccess`: 42 features, 42 passed, 2.4 s of mr-marble's feature time; `./moq test-client mr-marble
  --serve --spec BrowserSmoke` (Find Customer in Chromium): 3 passed.
