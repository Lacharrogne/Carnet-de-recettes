import type { SocialProfile } from '../../services/social'

/** Photo du profil, sinon la première lettre du pseudo. Décoratif : le pseudo est écrit à côté. */
export default function ProfileAvatar({ profile }: { profile: SocialProfile }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-xl font-black text-espresso shadow-sm"
    >
      {profile.avatar_url ? (
        <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        (profile.username ?? '?').charAt(0).toUpperCase()
      )}
    </div>
  )
}
