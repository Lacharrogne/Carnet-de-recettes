import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '../context/useAuth'
import { useRecipeVisibility } from '../context/useRecipeVisibility'
import { getFriends, type SocialProfile } from '../services/social'
import type { Recipe } from '../types/recipe'
import { DEFAULT_RECIPE_VISIBILITY, recipeMatchesVisibility } from './recipeVisibility'

/**
 * Les recettes de l'onglet choisi (« Communauté », « Mes recettes », « Amis »).
 * Commun à Recettes et à l'accueil : un compteur annonce ce que son lien montre.
 */
export function useShownRecipes(recipes: Recipe[]) {
  const { user } = useAuth()
  const { visibility: chosen } = useRecipeVisibility()
  const [fetchedFriends, setFetchedFriends] = useState<SocialProfile[]>([])

  // Sans compte, « Mes recettes » et « Amis » n'ont pas de sens.
  const visibility = user ? chosen : DEFAULT_RECIPE_VISIBILITY
  const friends = useMemo(() => (user ? fetchedFriends : []), [user, fetchedFriends])

  useEffect(() => {
    if (!user) return
    let ignore = false
    getFriends(user.id)
      .then((data) => {
        if (!ignore) setFetchedFriends(data)
      })
      .catch((error) => console.error(error))
    return () => {
      ignore = true
    }
  }, [user])

  const shownRecipes = useMemo(() => {
    const friendIds = new Set(friends.map((friend) => friend.user_id))
    return recipes.filter((recipe) => recipeMatchesVisibility(recipe, visibility, user?.id ?? null, friendIds))
  }, [recipes, visibility, user, friends])

  return { shownRecipes, visibility, friends }
}
