/**
 * API service for authentication
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * Sign up a new user
 */
export const signUp = async (email, password, name) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password, name }),
    })

    const text = await response.text()
    let data = {}
    
    if (text) {
      try {
        data = JSON.parse(text)
      } catch (e) {
        // If not valid JSON, use text as error message
        throw new Error(text || 'Failed to sign up')
      }
    }

    if (!response.ok) {
      throw new Error(data.error || 'Failed to sign up')
    }

    return data
  } catch (error) {
    console.error('Error signing up:', error)
    // Check if it's a network error (backend not running)
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
      throw new Error('Cannot connect to server. Please make sure the backend server is running on port 5001.')
    }
    throw error
  }
}

/**
 * Sign in an existing user
 */
export const signIn = async (email, password) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/signin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    })

    const text = await response.text()
    let data = {}
    
    if (text) {
      try {
        data = JSON.parse(text)
      } catch (e) {
        // If not valid JSON, use text as error message
        throw new Error(text || 'Failed to sign in')
      }
    }

    if (!response.ok) {
      throw new Error(data.error || 'Failed to sign in')
    }

    return data
  } catch (error) {
    console.error('Error signing in:', error)
    // Check if it's a network error (backend not running)
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
      throw new Error('Cannot connect to server. Please make sure the backend server is running on port 5001.')
    }
    throw error
  }
}

