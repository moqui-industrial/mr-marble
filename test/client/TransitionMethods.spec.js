// OWASP ASVS 3.5.3, asked of a server: a Marble transition that writes takes a POST alone, so a link to it, or a GET another
// site starts, is a 405 and changes nothing, and one that reads for a drop-down takes a GET alone. That every transition
// declares its method is test/TransitionMethods.spec.js's rule.
// Run: moqui test-client mr-marble --serve --spec TransitionMethods
const user = params.user ?? "john.doe"
const password = params.password ?? "moqui"
const order = "/apps/SimpleScreens/Order/OrderDetail"
const orderId = "55400"

feature("v5.0.0-3.5.3: a transition that writes refuses a GET and changes nothing, and the same by POST writes", {
    when() {
        const s = session()
        assert(s.formLogin(user, password).status == 302, "the sign-in did not succeed")
        const stamp = String(Date.now())
        const page = () => s.get(`${order}?orderId=${orderId}`).text
        const note = (how) => ({orderId, noteText: `Method proof ${stamp} by ${how}`})
        const link = (path, values) =>
            `${path}?` + Object.entries(values).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&")
        const before = page()
        const refused = [
            s.get(link(order + "/createNote", note("link"))),
            s.head(link(order + "/createNote", note("link"))),
            s.get(order + "/createNote"),
            s.get(link(order + "/createItem", {orderId, itemDescription: note("link").noteText, quantity: "1", unitAmount: "1"})),
            s.get(link("/apps/SimpleScreens/Party/EditParty/createPartyNote", {partyId: "CustJqp", noteText: note("link").noteText}))
        ].map((res) => `${res.status} ${res.header("allow")}`)
        const after = page() + s.get("/apps/SimpleScreens/Party/EditParty?partyId=CustJqp").text
        const posted = s.post(order + "/createNote", {form: note("post")}).status
        return {stamp, before, refused, after, posted, written: page()}
    },
    then({stamp, before, refused, after, posted, written}) {
        before.includes("55400") && !before.includes(stamp)
        refused.every((line) => line == "405 POST")
        !after.includes(stamp)
        // the control: the same note posted is there
        posted == 302 && written.includes(`Method proof ${stamp} by post`)
    },
})

feature("v5.0.0-3.5.3: a drop-down's read takes a GET and refuses a POST", {
    when() {
        const s = session()
        assert(s.formLogin(user, password).status == 302, "the sign-in did not succeed")
        s.get(`${order}?orderId=${orderId}`)
        const refused = s.post(order + "/searchPartyList", {form: {term: "Joe"}})
        return {read: s.get(order + "/searchPartyList?term=CustJqp"), refused}
    },
    then({read, refused}) {
        read.status == 200 && read.text.includes("CustJqp")
        refused.status == 405 && refused.header("allow").includes("GET")
    },
})
