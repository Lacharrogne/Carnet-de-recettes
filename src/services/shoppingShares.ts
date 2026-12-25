import type { ListShare } from '../lib/listSharing'
import { supabase } from '../lib/supabase'

type ShareRow = {
  owner_id: string
  member_id: string
  owner_email: string | null
  member_email: string | null
}

/** Partages de la liste de courses ; `null` si la base ne les connaît pas (migration 0032). */
export async function fetchListShares(): Promise<ListShare[] | null> {
  const { data, error } = await supabase.rpc('list_shopping_shares')
  if (error?.code === 'PGRST202') return null
  if (error) throw error
  return ((data ?? []) as ShareRow[]).map((row) => ({
    ownerId: row.owner_id,
    memberId: row.member_id,
    ownerEmail: row.owner_email,
    memberEmail: row.member_email,
  }))
}

export async function createListInvite(): Promise<string> {
  const { data, error } = await supabase.rpc('create_shopping_invite')
  if (error) throw error
  return String(data)
}

export async function acceptListInvite(code: string): Promise<void> {
  const { error } = await supabase.rpc('accept_shopping_invite', { invite_code: code })
  if (error) throw error
}

/** Retire une personne de sa liste, ou quitte celle d'une autre. */
export async function removeListShare({ memberId }: ListShare): Promise<void> {
  const { error } = await supabase.from('shopping_members').delete().eq('member_id', memberId)
  if (error) throw error
}

/** Dernier lien encore valable, ou `null`. */
export async function fetchPendingInvite(): Promise<string | null> {
  const { data, error } = await supabase
    .from('shopping_invites')
    .select('code')
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw error
  return (data?.[0]?.code as string | undefined) ?? null
}

/** Annule tous les liens pas encore utilisés : plus personne ne peut entrer avec. */
export async function cancelPendingInvites(userId: string): Promise<void> {
  const { error } = await supabase
    .from('shopping_invites')
    .delete()
    .eq('owner_id', userId)
    .is('used_at', null)
  if (error) throw error
}
