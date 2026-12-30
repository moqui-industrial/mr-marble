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
   record screen takes `peek=true`. The peek's key is the first hidden field, else the row-selection `id-field`, and it
   goes as a parameter of its own name, so make the record's id a hidden field (first among the hidden ones) when the
   selection's key is another (Find Order: `orderId` hidden, its column `orderPart` the link, the selection's key
   `orderPartKey`, set in `row-actions`). The id column then sorts by nothing of its own; the list's default order stays.

4. **Queues.** Saved finds in `data/ZmeMarbleListPresetsData.xml` (`FormListFind` with its `fields`, and `userGroups`
   ADMIN, MarbleErpFull, the deprecated `MarbleErpAdmin` and the menu group's), `formLocation` the screen's location and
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
   countOf, {cacheName})` (a queue whose saved find is not in the database is left out; with `cacheName` the user's
   counts are kept 60 seconds, per user and active organization): the queues in the order shown (`{id, label}`, `count: false` for one not counted), and a count by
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

5. **Quick filter.** A `form-single` with `transition="."` and one `text-line` (`quickFilter`, title Find) beside New,
   and no submit: Enter finds, and the form takes one line in the terminal (a submit is a line of its own there).
   `ListFind.quickCondition(text, idFields, partyFields)` makes an `or` over the id fields (`like`, ignore case, its `%`
   and `_` matching themselves) and the party fields in the ids whose name or pseudo id has every word (`PartyDetail`,
   the first 200 parties). With a quick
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
   `keepJson = ec.resource.script('.../ListSelection.js').keepJson()`. The services, and the statuses each starts from,
   are the ones the record screen has for the same action. The record is found as the user (the screen's entity filters
   apply), so another organization's is not found. A confirmation only on what cannot be undone (Close). After the
   action, `ListFind.forgetCounts('<cacheName>')` so the queue counts are counted again.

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
queues To approve, Held, To ship, To invoice, Drafts, PO to approve, PO not sent, PO late and PO to bill (PO received
not billed), with counts but for the two billing ones;
two new find-dialog checks, Late and Delivered not billed; a quick filter on the order id, their ref, the external id
and party names; selection of order parts with Approve, Place, Hold, Send (purchase orders), Complete and Close; peek to
Order Detail; New (Sales Order,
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

- A selection is of order parts (`orderId:orderPartSeqId`), as a row is: an action acts on the selected parts only, so
  Close or Hold on one part leaves the order's other parts alone. Approve too is by part (`approve#Order` takes the
  part, as Order Detail's Approve Part).
- The statuses an action starts from are Order Detail's for a part, so a bulk action never takes an order backwards where
  the status flow would allow it: Approve from Placed, Processing, Held; Place from Open, Proposed, Being Changed, Held;
  Hold from Placed, Processing, Approved; Send from Approved and only a purchase order (Order Detail offers Order Sent
  only when the customer is an internal organization; a sales order's row is refused "not a purchase order"); Complete
  from Approved, Sent; Close (`cancel#OrderPart`, Close Part) from Open, Placed, Processing, Approved, Held. The services
  are Order Detail's (`approve#Order`, `place#Order`, `update#OrderStatus` for Hold and Send, `complete#OrderPart`,
  `cancel#OrderPart`); phase 3 moves them to the rule-bearing ones. There is no Release: `approve#Order` refuses an
  order with an open hold reason (`ORDER_HOLD_OPEN`), which the row's message says; `release#OrderHold` comes with
  phase 3.
- Delivered not billed is found in the database: `entity/MarbleOrderViews.xml` `marble.order.OrderItemDeliveryBilling`,
  a line with its part and the issued, received and billed quantities, each a sub-select sum (as Mantle's
  `OrderItemShipBillSummary`), so a condition on the line compares them; the order parts found are the list's
  condition (`orderPartSeqId` with `orderId in`), the newest 5000 by entry date when there are more, with a warning on the page saying so. It was every order part after approval read into the script, with three IN lists of their ids.
- The queue counts are kept for the user (and active organization) for 60 seconds, so paging, sorting and filtering
  the list do not count again, and each list's selection action forgets them. So a count may be up to 60 seconds old
  after a change made elsewhere (Order Detail, Edit Return, Edit Request, another user, a job); clicking a queue always
  shows a fresh list. The record screens' status transitions do not forget the counts: they are the phase 3 record
  pass's (and another worker's), and a count kept a minute is the trade for not counting on every page. On the demo data (the spec fixture), a qvt
  render of Find Order took 40 ms counting (seven counts of `OrderPartFindView`, about 10 ms) and 30 ms with the counts
  kept; one grouped count would not cover the late and channel conditions.
- A shared helper's change is backward compatible: `ListFind.queueLinks` takes an optional fourth argument
  (`{cacheName}`) and leaves out a queue whose saved find is missing; `forgetCounts` and `savedFind` are
  new; the saved finds are read without the user's authorization (configuration, as the framework reads them); the
  quick filter escapes `%` and `_`. `ListSelection` is unchanged since the first review.
- Each queue is a saved find shared with ADMIN, `MarbleErpFull`, the deprecated `MarbleErpAdmin` and the menu group of its
  screen (Sell, Buy, Work, Setup), and opened by its id for them: for anyone else the list opens as if none were named, as
  the framework does with a find that is not the user's (Dec 30, 2026). Built as seed, so that every seed load wrote them
  again; changed Dec 9, 2026 (the user's call, [impl-r2-decide](impl-r2-decide.md)) to seed-initial, as the groups are:
  an administrator's edit of a `MARBLE_*` saved find (its fields, order or groups) is kept by a later seed load, and a
  database made before them, or before a queue was added or changed in the file, gets it by loading the file by hand
  ([Upgrading](../docs/Upgrading.md)); until then a list shows no queue rather than a count of the whole table. A
  user's or an administrator's own queue is a saved find of another id.
- The selection-row actions are buttons, not dialogs, as §5.1 wants every action visible; in the terminal they are the
  list's forms after the list, a line each (six on Find Order and Find Request), until F3 gives the browser list keys and
  the terminal keeps F10. The header above the list (queues, the quick filter, New) is four lines at 80 columns and two
  at 132.
- `print-width` sizes the first columns in the terminal only; the browser keeps its own widths.

## Left

- The two billing queues of Find Order list the newest 5000 order parts with a warning past that (counted since tier B); the
  view's query is to be measured on a large database.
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
  purchase, late by date, a line issued twice and billed once in all); the quick filter by id (with `_`), their ref and
  party name; one qvt render of Find Order with a quick filter (the queues, the selection forms, a part's key and the
  peek's); the selection's actions on parts: approve (one refused by status), Send (a sales order refused, a purchase
  order sent), Hold on one part of two. Checked to fail with a wrong expectation.
- `test/ListPresets.spec.js` (new, regression): every preset names a list of its screen and only that list's fields, and
  is listed for ADMIN and the full group; an approve over two selected returns and a start over two selected requests,
  one done and one refused by status, each.
- `test/ListAccess.spec.js` (new, regression, authorization on): a `MarbleErpSell` and `MarbleErpWork` member of one
  organization approves its order from the selection and gets "not found" for another organization's posted by hand
  (unchanged); a hidden HR case is not found by Find Request's selection (unchanged); a queue's count as the user is 1
  where an administrator's is 2.
- Run on the release binary: `FindOrderQueues`, `ListPresets`, `ListAccess`, `OrderRoleFilters`, `CreateDialogValues`,
  `LookupDocumentType`, `PromoCodeWrites`, `RecordScreenScope`, `AppRootLinks`, `ScreenDocuments`, `ScheduledFindEdit`,
  `RecordPeek`, `MarbleAccess`, `RecordCodes`: 47 features, 47 passed, 3.0 s of mr-marble's feature time; `moqui test
  mr-marble --skills` recall@3 1.00 (`skill/place-sales-order.md` now opens the New menu); `./moq test-client mr-marble
  --serve --spec BrowserSmoke` (first review): 3 passed.
