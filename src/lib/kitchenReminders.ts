import type { Reminder } from './reminders'

const WEEK_DAY_KEYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const

type PlannerDays = Record<string, { lunch?: string; dinner?: string } | undefined>

/**
 * Rappels de la cuisine : ce qui est au menu aujourd'hui (le midi seulement
 * avant 14 h) et, pour demain, un mot sur la liste de courses.
 */
export function buildKitchenReminders(
  planner: PlannerDays,
  titleOf: (recipeId: string) => string | null,
  shoppingCount: number,
  now: Date = new Date(),
): Reminder[] {
  const reminders: Reminder[] = []
  const today = planner[WEEK_DAY_KEYS[now.getDay()]] ?? {}
  const tomorrow = planner[WEEK_DAY_KEYS[(now.getDay() + 1) % 7]] ?? {}

  const meal = (id: string | undefined, emoji: string, label: string) => {
    if (!id) return
    const title = titleOf(id)
    if (!title) return
    reminders.push({ id: `${label}-${id}`, emoji, text: `${label} : ${title}`, to: `/recipes/${id}` })
  }

  if (now.getHours() < 14) meal(today.lunch, '🍽️', 'Ce midi')
  meal(today.dinner, '🌙', 'Ce soir')

  const tomorrowId = tomorrow.lunch || tomorrow.dinner
  const tomorrowTitle = tomorrowId ? titleOf(tomorrowId) : null
  if (tomorrowId && tomorrowTitle) {
    reminders.push(
      shoppingCount > 0
        ? {
            id: `tomorrow-${tomorrowId}`,
            emoji: '🛒',
            text: `Demain : ${tomorrowTitle}. ${shoppingCount} article${shoppingCount > 1 ? 's' : ''} sur votre liste de courses`,
            to: '/shopping-list',
          }
        : {
            id: `tomorrow-${tomorrowId}`,
            emoji: '📅',
            text: `Demain : ${tomorrowTitle}`,
            to: `/recipes/${tomorrowId}`,
          },
    )
  }

  return reminders
}
