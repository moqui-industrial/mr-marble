// What a review of My Account's second factors needs beyond the demo data (plan/ui-review-my-account.md MYA-09): a disposable
// user of Marble (acf.user, password moqui, MarbleErpWork, an agent of Ziziwork Retail), and mail and texts that go to the
// review's own sink (test/acceptance/review-sink.py, 127.0.0.1) where their codes can be read: every mail server's SMTP, and
// an SMS bridge with the system's number on it, so Add SMS Factor is offered. For a disposable server only: no mail or text
// of it leaves the machine. Its server runs with moqui_conf__email_client__capture_sends off, which would keep the mail in
// memory. Skipped with no sink listening, as in ./moq accept, whose other specs' mail servers it would change. Run as the
// review's server does (plan/ui-review-guide.md section 2).
const SINK = {host: "127.0.0.1", smsPort: "8191", smtpPort: "8192"}
const USER = "ACF_USER",
    BRIDGE = "ACF_SMS",
    NUMBER = "+15550009301"
const call = (name, parameters) => ec.service.sync().name(name).parameters(parameters).disableAuthz().call() || {}
const store = (entity, values) => call("store#" + entity, values)
const exists = (entity, conditions) => ec.entity.find(entity).condition(conditions).disableAuthz().one() != null

function sinkListens() {
    try {
        return (
            ec.service
                .rest()
                .method("GET")
                .uri("http://" + SINK.host + ":" + SINK.smsPort + "/")
                .call().statusCode === 200
        )
    } catch (noAnswer) {
        return false
    }
}

spec({
    setupSpec() {
        if (!sinkListens()) skip("the review sink is not running: these are a review's fixtures")
        login("john.doe")
        const servers = Array.from(ec.entity.find("moqui.basic.email.EmailServer").disableAuthz().list()).map(
            row => row.emailServerId
        )
        for (const emailServerId of new Set(servers.concat("SYSTEM")))
            store("moqui.basic.email.EmailServer", {
                emailServerId,
                smtpHost: SINK.host,
                smtpPort: SINK.smtpPort,
                smtpStartTls: "N",
                smtpSsl: "N"
            })
        // a template with no From address sends nothing
        for (const {emailTemplateId, fromAddress} of ec.entity.find("moqui.basic.email.EmailTemplate").disableAuthz().list())
            if (!fromAddress) store("moqui.basic.email.EmailTemplate", {emailTemplateId, fromAddress: "review@example.com"})
        store("moqui.chat.ChatBridge", {
            chatBridgeId: BRIDGE,
            typeEnumId: "CbtSms",
            adapterName: "sms",
            name: "Review texts",
            configJson: JSON.stringify({
                apiKey: "review",
                apiBaseUrl: "http://" + SINK.host + ":" + SINK.smsPort,
                allowInternalAddresses: true
            })
        })
        store("moqui.call.PhoneNumber", {phoneNumber: NUMBER, messagingBridgeId: BRIDGE})
        store("moqui.call.VoicePolicy", {voicePolicyId: "DEFAULT", smsSystemNumber: NUMBER})
        if (exists("moqui.security.UserAccount", {userId: USER})) return
        store("mantle.party.Party", {partyId: USER, partyTypeEnumId: "PtyPerson"})
        store("mantle.party.Person", {partyId: USER, firstName: "Factor", lastName: "Spec"})
        store("moqui.security.UserAccount", {
            userId: USER,
            username: "acf.user",
            partyId: USER,
            userFullName: "Factor Spec",
            emailAddress: "acf.user@example.com",
            currentPassword: "16ac58bbfa332c1c55bd98b53e60720bfa90d394",
            passwordHashType: "SHA"
        })
        store("moqui.security.UserGroupMember", {userId: USER, userGroupId: "MarbleErpWork", fromDate: ec.user.nowTimestamp})
        store("mantle.party.PartyRelationship", {
            partyRelationshipId: USER + "_ORG",
            fromPartyId: USER,
            toPartyId: "ORG_ZIZI_RETAIL",
            relationshipTypeEnumId: "PrtAgent",
            toRoleTypeId: "OrgInternal",
            fromDate: ec.user.nowTimestamp
        })
    }
})

feature("the review's user, mail and texting are there", {
    when() {
        const elsewhere = Array.from(ec.entity.find("moqui.basic.email.EmailServer").disableAuthz().list())
            .filter(row => row.smtpHost !== SINK.host)
            .map(row => row.emailServerId)
        return {
            user: exists("moqui.security.UserAccount", {username: "acf.user"}),
            elsewhere,
            canText: call("org.moqui.SmsServices.check#SystemSender", {}).available
        }
    },
    then({user, elsewhere, canText}) {
        user == true
        elsewhere == []
        canText == true
    }
})
