import { supabase } from '../lib/supabase'

export type AdminStats = {
  profilesCount: number
  recipesCount: number
  reviewsCount: number
}

export async function getAdminStats(): Promise<AdminStats> {
  const [profilesResponse, recipesResponse, reviewsResponse] =
    await Promise.all([
      supabase.from('profiles').select('user_id', {
        count: 'exact',
        head: true,
      }),

      supabase.from('recipes').select('id', {
        count: 'exact',
        head: true,
      }),

      supabase.from('recipe_reviews').select('id', {
        count: 'exact',
        head: true,
      }),
    ])

  if (profilesResponse.error) throw profilesResponse.error
  if (recipesResponse.error) throw recipesResponse.error
  if (reviewsResponse.error) throw reviewsResponse.error

  return {
    profilesCount: profilesResponse.count ?? 0,
    recipesCount: recipesResponse.count ?? 0,
    reviewsCount: reviewsResponse.count ?? 0,
  }
}
