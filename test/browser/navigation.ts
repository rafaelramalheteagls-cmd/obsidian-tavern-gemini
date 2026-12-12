import {expect,type Page} from '@playwright/test'

// Shared navigation helper for the Phase 3.10.1 Application Shell.
// In Tavern mode the workspace navigation is a retractable drawer; in Studio
// (desktop) it is permanently visible. This helper is idempotent: it opens the
// navigation drawer only when the navigation is not already visible.
// `label` optionally selects the localized toggle name; by default either the
// English ('Open conversations') or Portuguese ('Abrir conversas') toggle matches.
export async function openWorkspaceNavigation(page:Page,label?:string){
  const nav=page.locator('#workspace-navigation')
  if(await nav.isVisible())return
  const toggle=label?
    page.getByRole('button',{name:label,exact:true}):
    page.getByRole('button',{name:/^(Open conversations|Abrir conversas)$/,exact:true})
  await toggle.click()
  await expect(nav).toBeVisible()
}
