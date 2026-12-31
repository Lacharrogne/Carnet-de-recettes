import { describe, expect, it } from 'vitest'

import app from '../App.tsx?raw'
import { accountReason, askAccount } from './accountReasons'
import { readReturnPath } from './returnPath'

describe('pourquoi un compte', () => {
  it('chaque page réservée dit pourquoi', () => {
    const reserved = [...app.matchAll(/path="([^"]+)"\s+element=\{\s*<(?:Premium|Protected)Route>/g)].map(([, path]) => path)
    expect(reserved).toContain('/planning')
    const silent = reserved.filter((path) => accountReason(path.replace(':id', '12')) === 'Cette page demande un compte')
    // L'administration n'est pas une raison de créer un compte.
    expect(silent).toEqual(['/admin'])
  })

  it('un geste garde sa raison et la page où revenir', () => {
    const { search, searchParams } = new URL(askAccount('/favorites', '/recipes/12?portions=4'), 'https://a.fr')
    expect(accountReason(searchParams.get('pour') ?? '')).toMatch(/favorites/)
    expect(readReturnPath(search)).toBe('/recipes/12?portions=4')
  })
})
