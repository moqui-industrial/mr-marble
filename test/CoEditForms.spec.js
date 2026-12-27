// The forms of Marble that several people fill in together say whose record they are of, and can: the entity is watched, its key is
// known, and the page names a record. Read from the screens; none is rendered. Run: ./moq test mr-marble --spec CoEditForms
feature("a form filled in together is of a watched record whose key and page are known", {
    when() {
        return ec.resource.script("component://mr-mantle/test/CoEditForms.js").checkAll("mr-marble")
    },
    then({count, left, faults}) {
        count >= 5
        faults.join("\n") == ""
        // the payment's page leaves out a method that its user may not see (PaymentWorkflow.js, mask), and offers the financial
        // accounts of the user's own organizations
        ["EditPayment.paymentMethodId", "EditPayment.toPaymentMethodId", "EditPayment.finAccountId"].filter(field => !left.includes(field)).join() == ""
    }
})
