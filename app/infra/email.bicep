// Email from compicasa.com through Azure Communication Services (B-105). Deployed to rg-compicasa-prod by
// deploy.ps1 -Infra, separately from main.bicep. Data stays in Europe. Cost is per email sent; the resources are free.
// The domain is checked through DNS records in Cloudflare (deploy.ps1 prints them); until it's verified, nothing sends.
// The web app and its test slot send with their managed identities: no keys or connection strings.

@description('The domain mail is sent from.')
param domainName string = 'compicasa.com'

@description('Link the domain to the ACS resource: only once Azure has verified it (deploy.ps1 checks first).')
param linkDomain bool = false

@description('The web app whose identities may send (production and the test slot).')
param webAppName string = 'compicasa'

var dataLocation = 'Europe'

resource emailService 'Microsoft.Communication/emailServices@2023-04-01' = {
  name: 'ecs-compicasa-prod'
  location: 'global'
  properties: { dataLocation: dataLocation }
}

resource domain 'Microsoft.Communication/emailServices/domains@2023-04-01' = {
  parent: emailService
  name: domainName
  location: 'global'
  properties: {
    domainManagement: 'CustomerManaged'
    // Engagement tracking off: no tracking pixels or rewritten links (no tracking, strategy item 9).
    userEngagementTracking: 'Disabled'
  }
}

resource sender 'Microsoft.Communication/emailServices/domains/senderUsernames@2023-04-01' = {
  parent: domain
  name: 'no-reply'
  properties: {
    username: 'no-reply'
    displayName: 'Compicasa'
  }
}

resource acs 'Microsoft.Communication/communicationServices@2023-04-01' = {
  name: 'acs-compicasa-prod'
  location: 'global'
  properties: {
    dataLocation: dataLocation
    // A domain can be linked only once it's verified.
    linkedDomains: linkDomain ? [ domain.id ] : []
  }
}

resource web 'Microsoft.Web/sites@2023-12-01' existing = {
  name: webAppName
}

resource testSlot 'Microsoft.Web/sites/slots@2023-12-01' existing = {
  parent: web
  name: 'test'
}

// "Communication and Email Service Owner", on this one resource only.
var roleId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '09976791-48a7-449e-bb21-39d1a415f350')

resource sendProd 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: acs
  name: guid(acs.id, web.id, roleId)
  properties: { roleDefinitionId: roleId, principalId: web.identity.principalId, principalType: 'ServicePrincipal' }
}

resource sendTest 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: acs
  name: guid(acs.id, testSlot.id, roleId)
  properties: { roleDefinitionId: roleId, principalId: testSlot.identity.principalId, principalType: 'ServicePrincipal' }
}

output acsName string = acs.name
output endpoint string = 'https://${acs.properties.hostName}'
output domainId string = domain.id
output sender string = '${sender.properties.username}@${domainName}'
