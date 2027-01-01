# MR Marble Release Notes

## Release 0.1.0 - Not Yet Released

MR Marble 0.1.0 is the first release of Marble ERP and the Simple Screens library it is built from on MR Moqui, released
with [MR Moqui 0.1.0](https://github.com/moqui/mr-moqui/blob/master/ReleaseNotes.md): SimpleScreens and MarbleERP merged
into one component with the history of both, their screens and scripts ported from Moqui Java.

It is for you to customize, with no institution behind it and no assurance that it is fit or safe for your use ([Read
this first](https://github.com/moqui/mr-moqui#read-this-first)).

What this release includes is recorded in these files:

- [README.md](README.md): what Marble ERP is, getting it and trying it, and
  [coming from Moqui Java](README.md#coming-from-moqui-java)
- [docs/README.md](docs/README.md): the index of its guides
- [docs/Upgrading.md](docs/Upgrading.md): a database loaded before the MR upgrade of Marble
- `screen/`, `service/` and `data/`: the screens, the services and the data
- [AUTHORS.md](AUTHORS.md) and [LICENSE.md](LICENSE.md): the contributors' signatures, and CC0 1.0 with a Grant of
  Patent License

### Requests to its transitions

Each transition takes only the HTTP method it is made for, and answers any other 405 with the one it takes in `Allow`:

- What changes something takes a POST alone. A script, a bookmark or a link of another component's screen that opened one
  by its address (`.../OrderDetail/createNote?orderId=...`) sends its parameters in a POST's body, with the session's token.
- A drop-down's read (`searchPartyList`, `getProductList` and the others) and a download or print link take a GET (or HEAD). A
  script that posted to one asks by GET.
- A read that a form or a field asks for (`getProductPrice`, `checkScanInput`, the previews) takes a POST.
- A screen that extends or includes one of these (`transition-include`) keeps its method; one that replaces a transition by its
  name (`screen-extend`) names its own. A test that renders one gives the method: `render(path, parameters, "post")`.

Shipping rates shown on an order or a shipment no longer change the address when the carrier corrects it: Validate does.

### Earlier Releases

MR Marble restarts at 0.1.0. The releases of the Java projects it comes from are in the release notes of
[MarbleERP](https://github.com/moqui/MarbleERP/blob/master/ReleaseNotes.md) (to 1.0.1) and
[SimpleScreens](https://github.com/moqui/SimpleScreens/blob/master/ReleaseNotes.txt) (to 2.2.2).
