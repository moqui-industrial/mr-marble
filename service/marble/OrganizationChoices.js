// Keep picker labels separate from the organization lists used for record defaults. Selecting an outside
// organization changes only an administrative area. Other grants still use membership.
function choices() {
    const info = ec.service.sync().name("mantle.party.PartyServices.get#PartyOrganizationInfo").disableAuthz().call()
    const admin = ec.resource.script("component://mr-mantle/service/mantle/Access.js").areaAdmin()
    const query = ec.entity.find("mantle.party.PartyDetailAndRole").condition("roleTypeId", "OrgInternal")
    if (!admin) query.condition("partyId", "in", Array.from(info.userOrgIds || []))
    const userOrgList = Array.from(query.selectField("partyId,pseudoId,organizationName").orderBy("pseudoId").disableAuthz().list())
    const activeOrg = userOrgList.find(org => org.partyId === info.activeOrgId)
    return {userOrgList, userOrgIds: userOrgList.map(org => org.partyId), activeOrg, activeOrgId: activeOrg?.partyId || null}
}
;({choices})
