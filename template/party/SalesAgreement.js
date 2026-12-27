// A customer agreement on Party › Agreements and Customer › Agreements (plan/MR-Upgrade.md §6.5 C, plan/impl-r3-sell.md),
// through Mantle's SalesAgreementServices: an Agreement of type AgrSales or AgrProduct of a selling organization with its
// customer. Edit Agreement reads it with get#SalesAgreement (its state, what activation still needs, parties, terms, items with
// their negotiated prices, what the user may do) and changes it through the services that carry the rules: the header
// (store#SalesAgreement), a party (store#AgreementParty), a term (store#AgreementTerm), an item and its price (store#AgreementItem),
// Activate, End and Renew, each at the revision the page read. Find Agreement's New makes one through create#SalesAgreement.
// A purchase agreement is Mantle's too (AgreementServices store#PurchaseAgreement, store#AgreementItem): its dates, terms and items
// count its revision, which its approvers approve again. An agreement of any other type keeps the screens' direct edit. The rules
// (SALES_AGREEMENT_EDIT, PURCHASE_ORDER_EDIT, the organization's scope, the revision, the activation checks) are Mantle's. CC0
// plus patent grant.

// hemp: mr-marble:outline/Agreements
const blank = value => value == null || String(value).trim() === ""
const text = value => (blank(value) ? null : String(value).trim())
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const failed = () => ec.message.hasError()
const {given} = ec.resource.script("component://mr-marble/template/basic/Given.js")
const SERVICES = "mantle.party.SalesAgreementServices"
const TYPES = ["AgrSales", "AgrProduct"]

const PURCHASE_TYPE = "AgrPurchase"

const isSalesType = agreementTypeEnumId => TYPES.includes(agreementTypeEnumId)
// Who changes an agreement of another type on the direct forms: a purchase agreement Buy's (PURCHASE_ORDER_EDIT, Purchasing's), any other
// type Setup's party administrator (CONTACT_ADMIN); a customer agreement never (Mantle's services, act)
function mayDirect(agreementTypeEnumId) {
    if (isSalesType(agreementTypeEnumId)) return false
    if (agreementTypeEnumId === PURCHASE_TYPE) return ec.user.hasPermission("PURCHASE_ORDER_EDIT")
    return ec.user.hasPermission("CONTACT_ADMIN")
}
// The types New Agreement offers: under Customer the customer agreements alone; elsewhere each type the user may make (a
// customer agreement with SALES_AGREEMENT_EDIT, Mantle checking it again, another by mayDirect)
function typeOptions(customerOnly) {
    return Array.from(
        ec.entity
            .find("moqui.basic.Enumeration")
            .condition("enumTypeId", "AgreementType")
            .orderBy("sequenceNum,description")
            .useCache(true)
            .list()
    )
        .filter(row =>
            isSalesType(row.enumId) ? ec.user.hasPermission("SALES_AGREEMENT_EDIT") : !customerOnly && mayDirect(row.enumId)
        )
        .map(row => ({key: row.enumId, text: row.description || row.enumId}))
}
// The types a direct edit may give an agreement of a type: those the user may make directly, never a customer agreement's; a
// purchase agreement stays one, and no other becomes one
const directTypes = agreementTypeEnumId =>
    typeOptions(false).filter(
        option =>
            !isSalesType(option.key) &&
            (option.key === PURCHASE_TYPE) === (agreementTypeEnumId === PURCHASE_TYPE)
    )

// The agreement as get#SalesAgreement answers it for the user ({agreement, activationIssues, parties, terms, items, ...}), or
// null: not a customer agreement, or one the user may not see (another organization's, no Sales read). A refusal is not the
// page's error.
function of(agreement) {
    if (!agreement || !isSalesType(agreement.agreementTypeEnumId)) return null
    ec.message.pushErrors()
    try {
        const found = service(SERVICES + ".get#SalesAgreement", {agreementId: agreement.agreementId})
        if (ec.message.hasError() || !found.agreementFound) return null
        return found
    } catch (error) {
        ec.logger.warn("Agreement " + agreement.agreementId + " not read: " + error.message)
        return null
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}

// The header band: id and name, type, status, the parties, the dates and the revision, in one line
function band(found) {
    const a = found?.agreement
    if (!a) return ""
    return [
        a.agreementId + (a.description && a.description !== a.agreementId ? ": " + a.description : ""),
        a.typeText,
        a.statusText,
        [a.organizationName, a.customerName].filter(Boolean).join(" → "),
        a.intervalText,
        a.currencyUomId,
        "rev " + a.agreementRevision
    ]
        .filter(Boolean)
        .join(" · ")
}

// The parties an agreement takes, as Mantle admits them (SalesAgreements.js partyAdmitted): the customer and its current
// contacts (the customer's side, a signer), the organization and the people working for it; each {key, text}, the customer's
// side first
function partyOptions(found) {
    const a = found?.agreement
    if (!a) return []
    const current = (condition, types) =>
        Array.from(
            ec.entity
                .find("mantle.party.PartyRelationship")
                .condition(condition)
                .condition("relationshipTypeEnumId", "in", types)
                .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
                .limit(100)
                .list()
        ).map(row => row.fromPartyId)
    const ids = []
    const add = (partyId, side) => {
        if (partyId && !ids.some(entry => entry.partyId === partyId)) ids.push({partyId, side})
    }
    if (a.customerPartyId) {
        add(a.customerPartyId, "Customer")
        for (const partyId of current({toPartyId: a.customerPartyId}, ["PrtContact"])) add(partyId, "Customer")
    }
    add(a.organizationPartyId, "Seller")
    for (const partyId of current({toPartyId: a.organizationPartyId}, ["PrtEmployee", "PrtAgent"])) add(partyId, "Seller")
    return ids.map(({partyId, side}) => {
        const detail = ec.entity.find("mantle.party.PartyDetail").condition("partyId", partyId).useCache(true).one()
        return {
            key: partyId,
            text: (detail ? ec.resource.expand("PartyNameTemplate", "", detail) : partyId) + " · " + ec.l10n.localize(side)
        }
    })
}

// What New Agreement's form posts for a type other than a customer agreement's
const NEW_FIELDS = [
    "agreementTypeEnumId",
    "description",
    "otherPartyId",
    "otherRoleTypeId",
    "organizationPartyId",
    "agreementDate",
    "fromDate",
    "thruDate"
]
// Whether an agreement of the organization is the user's to make: one they work for, any for a system administrator
const ownOrganization = organizationPartyId => {
    const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    return access.systemAdmin() || Array.from(access.organizations().userOrgIds || []).includes(organizationPartyId)
}
// New agreement (Find Agreement): a customer agreement through create#SalesAgreement, as a draft of the organization with the
// party as its customer; a purchase agreement through store#PurchaseAgreement, as a draft with the party as its supplier; any
// other type through the entity's create, for an organization of the user's. Answers the new id, or null after an error.
function create(p) {
    if (!isSalesType(text(p.agreementTypeEnumId))) {
        if (!mayDirect(text(p.agreementTypeEnumId))) {
            ec.message.addError("You may not make an agreement of type " + (p.agreementTypeEnumId || "none"))
            return null
        }
        if (text(p.agreementTypeEnumId) === PURCHASE_TYPE) {
            const drafted = service(PURCHASE + "store#PurchaseAgreement", {
                organizationPartyId: text(p.organizationPartyId),
                otherPartyId: text(p.otherPartyId) || text(p.partyId),
                description: text(p.description),
                agreementDate: text(p.agreementDate),
                fromDate: text(p.fromDate),
                thruDate: text(p.thruDate)
            })
            return failed() ? null : drafted.agreementId
        }
        if (!blank(p.organizationPartyId) && !ownOrganization(text(p.organizationPartyId))) {
            ec.message.addError("Organization " + text(p.organizationPartyId) + " is not available")
            return null
        }
        const out = service("create#mantle.party.agreement.Agreement", given(p, NEW_FIELDS))
        return failed() ? null : out.agreementId
    }
    const out = service(SERVICES + ".create#SalesAgreement", {
        organizationPartyId: text(p.organizationPartyId),
        customerPartyId: text(p.otherPartyId) || text(p.partyId),
        agreementTypeEnumId: text(p.agreementTypeEnumId),
        description: text(p.description),
        fromDate: text(p.fromDate),
        thruDate: text(p.thruDate)
    })
    return failed() ? null : out.agreementId
}

// The direct edits of Edit Agreement, each with its service and the fields its form posts (the parties and the organization
// are shown there, not edited)
const DIRECT = {
    header: {
        service: "update#mantle.party.agreement.Agreement",
        fields: ["agreementTypeEnumId", "description", "otherRoleTypeId", "agreementDate", "fromDate", "thruDate", "textData"]
    },
    addTerm: {
        service: "create#mantle.party.agreement.AgreementTerm",
        fields: ["settlementTermId", "termTypeEnumId", "termNumber", "termText"]
    },
    deleteTerm: {service: "delete#mantle.party.agreement.AgreementTerm", fields: ["agreementTermId"]},
    addItem: {
        service: "create#mantle.party.agreement.AgreementItem",
        fields: ["agreementItemTypeEnumId", "productId", "quantity", "fromDate", "thruDate", "itemText"]
    },
    deleteItem: {service: "delete#mantle.party.agreement.AgreementItem", fields: ["agreementItemSeqId"]}
}
// The same forms on a purchase agreement, through Mantle's services, which count the revision: a term or an item it was approved
// with is ended now, as they remove only one never approved. One with no status, from before Marble made it a draft, takes no
// release and has no approval to renew: it keeps the direct edit.
const PURCHASE = "mantle.party.AgreementServices."
function purchase(verb, agreement, p) {
    const fields = given(p, DIRECT[verb].fields)
    const {agreementId} = agreement
    const removal = agreement.approvedRevision == null ? {remove: true} : {thruDate: ec.user.nowTimestamp}
    delete fields.agreementTypeEnumId
    delete fields.otherRoleTypeId
    delete fields.agreementItemTypeEnumId
    if (verb === "addItem" || verb === "deleteItem")
        return service(PURCHASE + "store#AgreementItem", Object.assign({agreementId}, fields, verb === "deleteItem" ? removal : {}))
    return service(
        PURCHASE + "store#PurchaseAgreement",
        verb === "header"
            ? Object.assign({agreementId}, fields)
            : {agreementId, terms: [Object.assign(fields, verb === "deleteTerm" ? removal : {})]}
    )
}
// A direct edit (DIRECT) of an agreement that is not a customer agreement; a customer agreement is refused, as it changes only
// through Mantle's services (act), and no other becomes one. The agreement is read as the user; a term is one of its own.
function direct(verb, p) {
    const definition = DIRECT[verb]
    if (!definition) {
        ec.message.addError("No agreement action " + verb)
        return null
    }
    const agreement = blank(p.agreementId)
        ? null
        : ec.entity.find("mantle.party.agreement.Agreement").condition("agreementId", String(p.agreementId)).one()
    if (!agreement) {
        ec.message.addError("Agreement " + (p.agreementId || "") + " not found")
        return null
    }
    if (isSalesType(agreement.agreementTypeEnumId)) {
        ec.message.addError("Agreement " + agreement.agreementId + " is a customer agreement: change it with its own actions")
        return null
    }
    if (!mayDirect(agreement.agreementTypeEnumId)) {
        ec.message.addError("You may not change agreement " + agreement.agreementId)
        return null
    }
    const parameters = given(p, definition.fields, {agreementId: agreement.agreementId})
    const typeId = parameters.agreementTypeEnumId
    if (
        verb === "header" &&
        !blank(typeId) &&
        typeId !== agreement.agreementTypeEnumId &&
        !directTypes(agreement.agreementTypeEnumId).some(option => option.key === typeId)
    ) {
        ec.message.addError("You may not make agreement " + agreement.agreementId + " one of type " + typeId)
        return null
    }
    if (verb === "deleteTerm") {
        const term = blank(p.agreementTermId)
            ? null
            : ec.entity.find("mantle.party.agreement.AgreementTerm").condition("agreementTermId", String(p.agreementTermId)).one()
        if (term?.agreementId !== agreement.agreementId) {
            ec.message.addError("Term " + (p.agreementTermId || "") + " is not on agreement " + agreement.agreementId)
            return null
        }
    }
    if (agreement.agreementTypeEnumId === PURCHASE_TYPE && agreement.statusId) return purchase(verb, agreement, p)
    return service(definition.service, parameters)
}

// A document added to or changed on an agreement (Edit Agreement's Content): on a customer agreement only by one Mantle lets
// change it (get#SalesAgreement's canEdit: SALES_AGREEMENT_EDIT in its organization, a draft or active one), as a signed
// document is its acceptance evidence
function content(serviceName, p) {
    const agreement = blank(p.agreementId)
        ? null
        : ec.entity.find("mantle.party.agreement.Agreement").condition("agreementId", String(p.agreementId)).one()
    if (!agreement) {
        ec.message.addError("Agreement " + (p.agreementId || "") + " not found")
        return null
    }
    if (
        isSalesType(agreement.agreementTypeEnumId)
            ? !of(agreement)?.agreement?.canEdit
            : !mayDirect(agreement.agreementTypeEnumId)
    ) {
        ec.message.addError("You may not change agreement " + agreement.agreementId)
        return null
    }
    return service(serviceName, Object.assign({}, p))
}

// A request's text fields for a service, each present only when posted (an empty date clears it; an absent one keeps it)
function posted(p, fields) {
    const out = {}
    for (const field of fields) if (p[field] !== undefined && p[field] !== null) out[field] = String(p[field]).trim()
    return out
}
// The verbs of Edit Agreement on a customer agreement, each at the revision the page read: header, party, term, item, activate,
// end, renew. Answers the service's result, or null after an error; renew answers the new draft's id as agreementId.
const VERBS = {
    header: {
        service: "store#SalesAgreement",
        fields: ["description", "textData", "currencyUomId", "fromDate", "thruDate", "changeReason"],
        done: "Agreement saved"
    },
    // its party is posted as signerPartyId: the page's own partyId is the customer (EditAgreement.xml, always-actions)
    party: {service: "store#AgreementParty", fields: ["roleTypeId", "remove", "changeReason"], done: "Parties saved"},
    term: {
        service: "store#AgreementTerm",
        fields: [
            "agreementTermId",
            "termTypeEnumId",
            "settlementTermId",
            "termText",
            "termNumber",
            "agreementItemSeqId",
            "fromDate",
            "thruDate",
            "remove",
            "changeReason"
        ],
        done: "Terms saved"
    },
    item: {
        service: "store#AgreementItem",
        fields: [
            "agreementItemSeqId",
            "agreementItemTypeEnumId",
            "productId",
            "price",
            "minQuantity",
            "quantity",
            "itemText",
            "fromDate",
            "thruDate",
            "remove",
            "changeReason"
        ],
        done: "Items saved"
    },
    activate: {
        service: "activate#SalesAgreement",
        fields: ["fromDate", "acceptanceEvidence", "changeReason"],
        done: "Agreement activated"
    },
    end: {service: "end#SalesAgreement", fields: ["endDate", "reason"], done: "Agreement ended"},
    renew: {service: "renew#SalesAgreement", fields: ["description", "fromDate", "thruDate"], done: "Renewal drafted"}
}
function act(verb, p) {
    const definition = VERBS[verb]
    if (!definition) {
        ec.message.addError("No agreement action " + verb)
        return null
    }
    const parameters = Object.assign(posted(p, definition.fields), {
        agreementId: text(p.agreementId),
        agreementRevision: text(p.agreementRevision)
    })
    // an empty choice is not a value: a term's or an item's own id, its type
    for (const field of [
        "agreementTermId",
        "agreementItemSeqId",
        "termTypeEnumId",
        "settlementTermId",
        "agreementItemTypeEnumId",
        "productId",
        "remove"
    ])
        if (parameters[field] === "") delete parameters[field]
    if (verb === "party") parameters.partyId = text(p.signerPartyId)
    // the customer's change (a draft's) only when chosen: an empty one is not a clearing of it
    if (verb === "header" && !blank(p.customerPartyId)) parameters.customerPartyId = text(p.customerPartyId)
    const out = service(SERVICES + "." + definition.service, parameters)
    if (failed()) return null
    ec.message.addMessage(
        verb === "renew"
            ? "Agreement " + out.agreementId + " drafted to renew " + out.predecessorAgreementId
            : definition.done + (out.predecessorEnded ? "; agreement " + out.predecessorEnded + " it renews ended" : ""),
        "success"
    )
    return out
}

;({TYPES, isSalesType, mayDirect, typeOptions, directTypes, partyOptions, of, band, create, direct, content, act})
