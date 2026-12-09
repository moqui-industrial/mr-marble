# MR Upgrade phase 2, batch `lists-a`: the find screens

[MR-Upgrade.md](MR-Upgrade.md) §5.3 on the find screens of Order, Return, Customer, Supplier, Party, Catalog,
ProductStore and Request (branch `mru/lists-a`). Find Order is the model; its pattern comes first, for the other lists.

## How to do a find (the Find Order pattern)

Read `screen/SimpleScreens/Order/FindOrder.xml` beside this list.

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

   `queueLinks` comes from the list's JS module (`template/order/OrderQueues.js` `queueLinks`): the queue ids and
   labels in order, the count by `queueFind(id).count()` (the saved find's fields through `searchFormMap`, the list's
   own conditions). A condition the find fields cannot say (late, delivered not billed) is a header field of the find
   dialog (a `check`) that the module turns into a condition, passed to the list's find as
   `<econdition-object field="orderListCondition"/>`. A script module cannot be kept in the context (its functions do
   not survive): call `ec.resource.script(...)` where it is used, in a `<script>` or a `from`.

5. **Quick filter.** A `form-single` with `transition="."` and one `text-line` (`quickFilter`) and a submit, beside
   New. The module's `condition` makes an `or` over the id fields (`like`, ignore case) and the party ids whose name or
   pseudo id has every word (`PartyDetail`, at most 200). With a quick filter the list's default window goes:
   `default-parameters partStatusId="${quickFilter ? '' : '...'}"`.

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
   a status the action starts from) and hands them to `template/basic/ListSelection.js` `run(items, verb)`: each item in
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

## Left

- The two billing queues have no count; their find reads the issuances, receipts and billings of every order after
  approval, fine on demo data and to be measured on a large one.
