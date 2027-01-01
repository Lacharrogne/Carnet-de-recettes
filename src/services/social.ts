import { publicBio, publicName } from '../lib/discover'
import { supabase } from '../lib/supabase'

export type SocialProfile = {
  user_id: string
  username?: string | null
  full_name?: string | null
  avatar_url?: string | null
  bio?: string | null
  created_at?: string | null
}

/** Ceux que la personne suit, ceux qui la suivent, et les deux à la fois. */
export type Relations = Record<'friends' | 'followers' | 'following', SocialProfile[]>

export type FollowStats = {
  followersCount: number
  followingCount: number
  friendsCount: number
}

function uniqueValues(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)))
}

export async function getProfilesByUserIds(userIds: string[]) {
  const uniqueUserIds = uniqueValues(userIds)

  if (uniqueUserIds.length === 0) {
    return []
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('user_id,username,avatar_url,bio,created_at')
    .in('user_id', uniqueUserIds)

  if (error) {
    throw error
  }

  const profiles: SocialProfile[] = (data ?? []).map((profile) => ({
    ...profile,
    username: publicName(profile.username),
    bio: publicBio(profile.bio),
  }))

  return uniqueUserIds
    .map((userId) => profiles.find((profile) => profile.user_id === userId))
    .filter(Boolean) as SocialProfile[]
}

export async function getFollowStats(userId: string): Promise<FollowStats> {
  const [followersCountResponse, followingCountResponse] = await Promise.all([
    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', userId),

    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', userId),
  ])

  if (followersCountResponse.error) {
    throw followersCountResponse.error
  }

  if (followingCountResponse.error) {
    throw followingCountResponse.error
  }

  const [followersResponse, followingResponse] = await Promise.all([
    supabase
      .from('user_follows')
      .select('follower_id')
      .eq('following_id', userId),

    supabase
      .from('user_follows')
      .select('following_id')
      .eq('follower_id', userId),
  ])

  if (followersResponse.error) {
    throw followersResponse.error
  }

  if (followingResponse.error) {
    throw followingResponse.error
  }

  const followersIds = (followersResponse.data ?? []).map(
    (follow) => follow.follower_id,
  )

  const followingIds = (followingResponse.data ?? []).map(
    (follow) => follow.following_id,
  )

  const friendsCount = followersIds.filter((followerId) =>
    followingIds.includes(followerId),
  ).length

  return {
    followersCount: followersCountResponse.count ?? 0,
    followingCount: followingCountResponse.count ?? 0,
    friendsCount,
  }
}

export async function getFollowers(userId: string) {
  const { data, error } = await supabase
    .from('user_follows')
    .select('follower_id, created_at')
    .eq('following_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  const followerIds = (data ?? []).map((follow) => follow.follower_id)

  return getProfilesByUserIds(followerIds)
}

export async function getFollowing(userId: string) {
  const { data, error } = await supabase
    .from('user_follows')
    .select('following_id, created_at')
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  const followingIds = (data ?? []).map((follow) => follow.following_id)

  return getProfilesByUserIds(followingIds)
}

/** Amis : les personnes qu'on suit et qui nous suivent. Même règle que `is_my_friend` en base (0036). */
export async function getFriendIds(userId: string): Promise<string[]> {
  const [followersResponse, followingResponse] = await Promise.all([
    supabase
      .from('user_follows')
      .select('follower_id')
      .eq('following_id', userId),

    supabase
      .from('user_follows')
      .select('following_id')
      .eq('follower_id', userId),
  ])

  if (followersResponse.error) {
    throw followersResponse.error
  }

  if (followingResponse.error) {
    throw followingResponse.error
  }

  const followersIds = (followersResponse.data ?? []).map(
    (follow) => follow.follower_id,
  )

  const followingIds = (followingResponse.data ?? []).map(
    (follow) => follow.following_id,
  )

  return followersIds.filter((followerId) =>
    followingIds.includes(followerId),
  )
}

export async function getFriends(userId: string) {
  return getProfilesByUserIds(await getFriendIds(userId))
}