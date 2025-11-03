import { treaty } from '@elysiajs/eden'
import type { App } from '../../../back/src/index'

const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export const api = treaty<App>(apiUrl, {
  fetch: {
    credentials: 'include',
    mode: 'cors'
  }
})

export const checkBackendConnection = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${apiUrl}/`, {
      method: 'GET',
      credentials: 'include'
    })
    return response.ok
  } catch {
    return false
  }
}

