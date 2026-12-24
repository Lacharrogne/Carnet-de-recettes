import { useSyncExternalStore } from 'react'

import { getSharing, subscribeSharing } from './shoppingShares'

export const useListSharing = () => useSyncExternalStore(subscribeSharing, getSharing)
