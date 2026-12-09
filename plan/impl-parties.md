# MR Upgrade, phase 5, batch `parties`: returns, customers, suppliers and parties

Dec 9, 2026. [MR-Upgrade.md](MR-Upgrade.md) §6.4 (A, B), §6.5 (A, B), the §6.1 writes of these areas, §6.14 (the supplier
duplicate search into Mantle) and the §5.4 record pass on Edit Return, Edit Customer, Edit Supplier and Edit Party (branch
`mru/parties` in mr-marble, mr-mantle and mr-boss).

## What was built

- **Returns (6.4 A, B).** A customer return goes through Mantle's `ReturnPolicyServices`; a supplier return keeps the legacy
  services but for its approval (`authorize#SupplierReturn`, with the supplier's RMA).
  - **From a sale with ceilings**: `Return/NewReturn` (menu-excluded; Find Return's New menu "Customer Return from a Sale",
    and Order Detail's Return… on a sale part): each product line with ordered, shipped, invoiced, on other
    returns and left (`evaluate#ReturnPolicy`), a quantity, reason and remedy per line, Request = `submit#CustomerReturn`
    with an operation key per render. Add From Orders on an open customer return shows the same ceilings and adds through
    `save#ReturnItem`, chosen on the server from the order line's item type; only a charge line and a supplier return's
    line still `add#OrderItemToReturn`, and an authorized customer return takes no line (`RETURN_NOT_OPEN`).
  - **Edit Return**: the lines are on the page (EditReturnItems' section `ReturnItemsSection`, one line an item, the rest
    in the column picker; the Items tab is gone, the screen stays). A customer return's lines change only while it is open,
    through `save#ReturnItem` (0 removes); once authorized they are read-only and a posted change is refused (`RETURN_NOT_OPEN`). Request (the status bar, F6 `confirm="false"`)
    is `submit#CustomerReturn`; Authorize (`a`) `authorize#Return` at the return's revision with a reason and immediate,
    which stores the RMA; Decide exception (`E`) `decide#ReturnException`; Cancel (`x`) `cancel#CustomerReturn` with its
    reason, hidden once the return has an effect; Close remainder (`C`) `close#ReturnRemainder`; RMA (`p`, Mantle's print
    as html) and Email RMA (`l`, `send#ReturnAuthorization` to the customer's or its contacts' addresses from an account
    the user sends from); Settle (`S`): `preview#ReturnSettlement` shown in the dialog (credit, refund, replacement, the
    lines, the refusal reason), with a credit-without-receipt preview for `RETURN_CREDIT_APPROVE`, then `settle#Return`
    with the preview's version. Process item responses and Receive without shipment show only where the organization does
    not settle returns separately (Mantle refuses them there).
  - **Header writes**: the direct `update#ReturnHeader` is replaced by Mantle's new `ReturnServices.update#ReturnHeader`
    (`ReturnHeaders.js`) with the page's `lastUpdatedStamp`.
  - **Find Return's selection** (lists-a's): Request, Approve and Cancel of a customer return now call the same Mantle
    services (`ReturnRecord.js` `selectionCall`), Approve of a supplier return `authorize#SupplierReturn`; ListPresets'
    feature updated (an empty customer return is refused, `RETURN_EMPTY`); a manual review (no policy) is refused there
    pointing to Edit Return's Authorize, which takes the reason.
- **Customers (6.5 A, B).** Edit Customer's header band has the customer's credit with the organization (`get#CustomerCreditStatus`:
  limit, exposure, available, oldest overdue days) and warns of orders held for credit and of being over the limit; Credit
  limit (`L`, `store#Policy` with a reason) and Release credit hold (`r`, `release#CreditHold`, an order chosen among the
  held ones, a reason and an optional expiry) show by the service's `canEditPolicy` and `canRelease`; a collapsed box lists
  the holds and decisions. Financial Info shows receivable aging by currency (`get#CustomerFinance` summary rows) and
  payables by currency (`get#SupplierFinance`), each for a finance reader. The organization is chosen on the screen
  (`template/party/PartyRecord.js`: the one asked if the user's, else the active one, else the one the user works for, else
  the party's latest order's).
- **Suppliers (6.5 B).** Edit Supplier's header band has the organization's buying profile (approval, currency, Incoterm,
  payment term, buyer) and warns of a purchase block in effect or scheduled and of an approval pending or refused. Buying
  profile (`B`): approval, currency, Incoterm, buyer, a dated purchase block with its reason and the change's reason
  (`store#SupplierProfile`, then `store#SupplierBuyer` when the buyer changes); Terms (`T`): payment term and self-billing
  (`store#SupplierProfile`'s finance fields, `SUPPLIER_TERMS_EDIT`). A Prices tab (`Supplier/SupplierPrices`) lists the
  supplier's purchase prices with item code and name, minimum quantity, price, lead time, order increment and preferred
  order, one find of the supplier's prices in effect (first 200), each row kept only when Mantle's
  price access (`PricePolicy.js` `access`, the check of `find#ProductPrices`) lets the user read it, a refused row left out. Find Supplier's New and the quick create's New
  supplier go through `createSupplier`: Mantle's `find#SupplierDuplicates` first, the candidates shown on Find Supplier with
  Create anyway, then `create#Supplier` (owned by the organization, Pending where approval is required).
- **§6.14**: `find#SupplierDuplicates` moved to `mantle.party.SupplierServices` (`SupplierProfile.js` `duplicates`): the same
  parameters and matches, an optional `organizationPartyId`, Mantle's scope (the user's organizations' and shared suppliers),
  `SUPPLIER_PROFILE_EDIT` in place of BOSS's Purchasing screen grant. BOSS's SupplierList calls it; the IronStone service and
  `Suppliers.js` `duplicates` are deleted (no other caller); its spec feature moved to mr-mantle's PurchasePolicy.
- **Parties.** Roles, classifications and identifications stay edited directly (§3). A role is added through Mantle's
  `ensure#PartyRole`; Mantle has no service for deleting a role or for a `PartyNote`, so those stay entity writes. Person and
  organization conversion was already `convert#PartyTo*`.
- **Record pass (§5.4)** on the four screens: a header band (kind, id, status or roles, parties) with what needs attention
  as warnings (visible in a peek), the status bar on Edit Return, the actions in one row with their keys, the header
  fields as label and value where read-only (F1), the side boxes collapsed with a count in the title (Edit Party's settings,
  security groups, organization relationships, sales account boxes, notes, payment methods, financial accounts, files, which
  Edit Customer and Edit Supplier include; Edit Return's decisions and status history). Roles, classifications,
  identification, the user account and contact information stay open.

**Keys** (F2), with impl-money's set: `a` Authorize, `x` Cancel, `p` RMA / Statement PDF, `l` Email RMA, `S` Settle, `z`
Audit log as on invoices; new: `E` Decide exception, `C` Close remainder, `L` Credit limit, `r` Release credit hold (as
Order Detail's Release), `B` Buying profile, `T` Terms, `D` Find duplicates.

## Decisions

- A customer return's lines are read-only once it is authorized (Mantle's `save#ReturnItem` takes open returns only); before,
  Marble let the quantity and price of an approved line change through `update#ReturnItem`.
- The RMA print is Mantle's html (printed from the browser); the stored PDF is in the return's content.
- The organization of a customer's credit, a supplier's profile and Financial Info's aging is chosen per screen with a
  drop-down when the user has more than one.
- The supplier's prices are one entity find filtered row by row through Mantle's `PricePolicy.js` `access`, so a row the
  user may not read never reaches the list; an error on one row leaves the others.
- Edit Supplier's buyer is the organization's: a current Buyer-to-Supplier relationship of one of its people (agents,
  employees, members), as `store#SupplierBuyer` filters.

## Left

- Return exceptions are only decided here (`E`); asking for one again (`request#ReturnException`) and the return label
  (`request#ReturnLabel`) and receipt by box (`receive#ReturnItems`) are Warehouse's and not on Edit Return.
- Find Return's Approve of a customer return without a policy is refused (a manual review needs a reason the selection
  cannot ask); Edit Return's Authorize takes one.
- Find Customer's create of a customer is unchanged (§6.5 asks the duplicate check for suppliers only).
- Agreements and duplicates side by side (6.5 C).
- `B` opens Buying profile with Shift+B (`moqui.keymap.screenBindings()` lists `Shift+b`); the first try had sent a lowercase
  `b`. `_openDialog=BuyingProfileDialog` in the URL did not open the dialog in the browser client; Settle's
  credit-without-receipt preview link relies on `_openDialog` and was not checked there. The screens were not ticked Validated: the browser check covered Edit Return, Edit Customer, Edit Supplier with
  its dialog and the Prices tab, not every form.

## Tests

- mr-marble `test/PartyReturnRecords.spec.js` (new, regression; no screen render, the pages were looked at as below): a
  return from an invoiced service sale over what is left refused (`QUANTITY_EXCEEDS_ELIGIBLE`, no item made) and within it
  requested, and Add From Orders' post of that product line claiming a charge still refused through `save#ReturnItem`; an
  order's credit hold released through Edit Customer's Release; Find Supplier's create coming back with a likely duplicate,
  then creating it on Create anyway. 3 features, 0.7 to 1.1 s. Passed.
- mr-marble `ListPresets` (changed feature): 3 passed. `EditPartySecurity`, `PaymentMethodForm`, `RecordScreenScope`,
  `AppRootLinks`, `RecordCodes`, `ListAccess`, `PartyEmailBody`: 19 features, all passed.
- mr-mantle `PurchasePolicy` (new feature: the duplicate find's matches, another organization's supplier left out, a
  non-holder and another organization refused, a hidden, a private and an internal supplier never one): 6 passed. `ReturnPolicies` (new feature: `update#ReturnHeader` at its
  revision, a non-holder, a stale page, another organization's warehouse, another party's address and a closed return
  refused, an ended address beside a changed field accepted, another organization's return RECORD_UNAVAILABLE to holder
  and non-holder): 10 passed.
- mr-boss `PurchasingSuppliers`: 3 passed; acceptance `PurchasingSuppliersWalk` (the SupplierList create with a duplicate,
  the only spec of the moved call), run alone: 5 passed.
- `moqui lint --screens`: no new flagged site, TUI worklist entry, XSD warning or shortcut warning in the changed screens.
- Looked at with `moqui tui --snapshot` at 132 x 43 and 80 x 24 (Edit Return, New Return, Add From Orders, Edit Customer,
  Edit Supplier, Supplier Prices, Find Supplier with candidates, Financial Info), the Settle dialog in `--agent`; in the
  browser client as a `MarbleErpSell` user (Edit Return, the RMA print, Edit Customer: credit shown, no Credit limit) and a
  `MarbleErpBuy` user (Edit Supplier, the Buying profile dialog saved, Prices).
