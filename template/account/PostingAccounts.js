// The GL accounts a posting of an organization may use, for the account choosers that say onlyPostingAllowed
// (AccountTransitions.xml getGlAccountListPaginated), by the rule Mantle checks the save with (AccountingPolicy.js account):
// an account that allows posting and whose assignment, the organization's own else its nearest parent's, is in effect on the
// date. CC0 plus patent grant.
// hemp: mr-marble:outline/AccountingSettings
const policy = ec.resource.script("component://mr-mantle/service/mantle/ledger/AccountingPolicy.js")

// The date of a chooser's request, its milliseconds as sent (an entry's own date), else now
const dateOf = text => (/^\d+$/.test(String(text ?? "")) ? new Date(Number(text)) : ec.user.nowTimestamp)

// What the list's find needs: the organizations whose assignments count and the accounts a nearer assignment, ended or not
// yet started, takes back from a parent's
function scope(organizationPartyId, date) {
    const organizationPartyIds = policy.organizationChain(organizationPartyId, date)
    const endedAccountIds = new Set()
    if (organizationPartyIds.length > 1)
        for (const row of policy
            .find("mantle.ledger.account.GlAccountOrganization", {})
            .condition("organizationPartyId", "in", organizationPartyIds)
            .list())
            if (
                !policy.active(row, date) &&
                !policy.active(policy.accountAssignment(organizationPartyId, row.glAccountId, date), date)
            )
                endedAccountIds.add(row.glAccountId)
    return {organizationPartyIds, endedAccountIds: Array.from(endedAccountIds)}
}

// Whether a posting of the organization may use the account (a GlAccount row) on the date
function usable(organizationPartyId, glAccount, date) {
    if (!glAccount || glAccount.disallowPosting === "Y") return false
    const assignment = policy.accountAssignment(organizationPartyId, glAccount.glAccountId, date)
    return !!assignment && policy.active(assignment, date)
}

;({dateOf, scope, usable})
