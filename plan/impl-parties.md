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

## Duplicates side by side (6.5 C, Dec 10)

- **Find Duplicates** (`Party/EditParty/FindDuplicates.xml`, the `D` dialog of Edit Party, Edit Customer and Edit Supplier):
  one row for each party Mantle's `find#PartyDuplicateMatches` matches and the user may see (Marble's record scope applied), with what
  matched (email, phone and name, address and name, birth date, identification masked, a name's likeness) and:
  - Compare;
  - **Merge into this party** only where `check#PartyMerge` allows it, else its refusal message in the row;
  - **Not a duplicate** with a comment (`mark#PartyNotDuplicate`).

  Below, the pairs already marked not duplicates (`get#PartyNotDuplicates`): who decided, when, the comment, Compare and
  **Undo** (`unmark#PartyNotDuplicate`). Not a duplicate and Undo show by `check#PartyMerge`'s `notDuplicateAllowed`. The rows
  are built in `template/party/PartyDuplicates.js`. A party's link opens Edit Party under all three screens (it opened the
  mounting record before, which fails for a party without that role).

  The dialog reads only (Dec 10, through Dev Assist): `find#PartyDuplicateMatches` finds the matches and changes nothing, so
  opening it writes no flag and an agent's read-only screen session can show it. **Check again** (`refreshDuplicateFlags`)
  sets the party's and its matches' duplicate flags (`find#PartyDuplicates`) and returns to the record, whose "Duplicates
  found" warning then follows. Mantle's nightly `check#AllPartyDuplicates` also checks again a party flagged Y, so a stale
  flag clears (the job stays paused by default).
- **Compare** (`FindDuplicates/Compare.xml`, a dialog from a row, so under all three mounts): the two parties side by side,
  read only. It shows kind, id, name, birth date, owner, roles, emails, phones, addresses and identifications, each row marked
  same or differs, and whether the other may be merged into this one. Identifications are Accounting's masked ones
  (`PartyIdentifications.js`), shown only to a receivables or payables editor of the party.
- **The guard, in Mantle** (the user's call: the rule belongs with the service it protects, as §6.14 moves such rules).
  `mark#` and `unmark#PartyNotDuplicate` refuse with `PERMISSION_DENIED` anyone but:
  - a call with no user;
  - a contact administrator (`CONTACT_ADMIN`);
  - a Sales manager or administrator the merge guards admit as `sales` for the pair
    (`mantle/party/PartyMerge.js` `guardNotDuplicate`, `salesDecides`).

  This is BOSS Commons' rule (`ironstone.commons.ContactServices.mark#NotDuplicate`, which keeps its own check). Before, any
  caller of the Mantle services could mark or undo a pair.
- **Also fixed in Mantle**: `find#PostalAddresses` with a `toPartyId` filtered on a trust level its view does not have
  (`PartyContactMechPostalAddressOnly`); it reads `PartyContactMechPostalAddress`, which has it.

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
- Not a duplicate and Undo (6.5 C, Dec 10, the user's calls):
  - The guard is in Mantle's services for every caller, Undo the same as Mark.
  - A call with no user passes, but a person's call with authorization disabled does not: the decision is recorded under the
    user's id. Merge's guard lets both through as the system.
  - A Sales manager passes when either direction of the merge would admit them as Sales; BOSS asks one direction.
  - A Sales manager is judged as the user whether or not authorization is disabled (`salesDecides`). Merge's own check answers
    "system" when authorization is disabled.
- The not-a-duplicate pairs are listed under the party in Find Duplicates, not in a scan of all pairs: Marble has no
  duplicates queue (BOSS Commons' Duplicates is that).

## Left

- Return exceptions are only decided here (`E`); asking for one again (`request#ReturnException`) and the return label
  (`request#ReturnLabel`) and receipt by box (`receive#ReturnItems`) are Warehouse's and not on Edit Return.
- Find Return's Approve of a customer return without a policy is refused (a manual review needs a reason the selection
  cannot ask); Edit Return's Authorize takes one.
- Find Customer's create of a customer is unchanged (§6.5 asks the duplicate check for suppliers only).
- Agreements (6.5 C). Duplicates side by side are done (above).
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

Duplicates (6.5 C, Dec 10):

- mr-marble `test/PartyDuplicates.spec.js` (new, regression, authorization on). 4 features, passed (4 of 4):
  - Find Duplicates under Edit Party, Edit Customer and Edit Supplier lists the matching party. A user without a party
    permission sees the merge refusal and no Not a duplicate; a contact admin sees Merge and Not a duplicate.
  - Compare under Edit Customer, the passport not shown.
  - Not a duplicate refused for the plain user; the contact admin's, with its comment, leaves the pair out of
    `find#PartyDuplicates` and lists it with Undo.
  - Undo refused for the plain user; the contact admin's makes the pair a duplicate again.
- mr-marble `EditPartySecurity`: 6 passed.
- mr-mantle `test/party/Contacts.spec.js` (two new features): 14 of 14 passed.
  - A user who is neither a contact admin nor a Sales merger is refused mark and undo, and `notDuplicateAllowed` is false.
  - A Sales manager marks and undoes a pair of their organization's accounts; another organization's Sales manager is
    refused both. Run with authorization disabled, as the spec runs.
- mr-boss `ContactsDuplicates`: 52 of 52 passed, after the guard change.
- Not run after the guard change: mr-mantle `SalesAccounts`, the merge guards' own spec. `PartyMerge.js` `admits` took an
  option that defaults to its old behavior.
- `moqui lint --screens`: nothing reported for the new screens. Looked at in the browser as John Doe: Find Duplicates on
  JoeDist with Compare and Not a duplicate, no errors in the log.
- Not covered by a spec: a Sales manager's call with authorization on. The terminal render of Find Duplicates was not
  looked at: the assistant's read-only screen tool refuses it, because `find#PartyDuplicates` updates the parties'
  duplicate flags while the page loads.
