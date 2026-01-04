/**
 * API service for managing fields (saved predictions)
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * Get auth headers with user ID
 */
const getAuthHeaders = () => {
  const headers = {
    'Content-Type': 'application/json',
  }
  
  try {
    const userStr = localStorage.getItem('harvestai_user')
    if (userStr) {
      const user = JSON.parse(userStr)
      if (user?.id) {
        headers['x-user-id'] = user.id
      }
    }
  } catch (e) {
    console.error('Error parsing user from localStorage:', e)
  }
  
  return headers
}

/**
 * Get all saved fields
 */
export const getFields = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields`, {
      headers: getAuthHeaders()
    })
    if (!response.ok) {
      let errorMessage = 'Failed to fetch fields'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        // If response is not JSON, use status text
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }
    const text = await response.text()
    return text ? JSON.parse(text) : []
  } catch (error) {
    console.error('Error fetching fields:', error)
    throw error
  }
}

/**
 * Get a single field by ID
 */
export const getField = async (id) => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields/${id}`, {
      headers: getAuthHeaders()
    })
    if (!response.ok) {
      let errorMessage = 'Failed to fetch field'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }
    const text = await response.text()
    return text ? JSON.parse(text) : null
  } catch (error) {
    console.error('Error fetching field:', error)
    throw error
  }
}

/**
 * Save a new field
 */
export const saveField = async (fieldData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(fieldData),
    })

    if (!response.ok) {
      let errorMessage = 'Failed to save field'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }

    const text = await response.text()
    return text ? JSON.parse(text) : null
  } catch (error) {
    console.error('Error saving field:', error)
    throw error
  }
}

/**
 * Update an existing field
 */
export const updateField = async (id, fieldData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(fieldData),
    })

    if (!response.ok) {
      let errorMessage = 'Failed to update field'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }

    const text = await response.text()
    return text ? JSON.parse(text) : null
  } catch (error) {
    console.error('Error updating field:', error)
    throw error
  }
}

/**
 * Delete all fields for the current user
 */
export const deleteAllFields = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      let errorMessage = 'Failed to delete all fields'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }

    const text = await response.text()
    return text ? JSON.parse(text) : { message: 'All fields deleted successfully' }
  } catch (error) {
    console.error('Error deleting all fields:', error)
    throw error
  }
}

/**
 * Delete a field
 */
export const deleteField = async (id) => {
  try {
    const response = await fetch(`${API_BASE_URL}/fields/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      let errorMessage = 'Failed to delete field'
      try {
        const errorData = await response.json()
        errorMessage = errorData.error || errorMessage
      } catch (e) {
        errorMessage = response.statusText || errorMessage
      }
      throw new Error(errorMessage)
    }

    const text = await response.text()
    return text ? JSON.parse(text) : { message: 'Field deleted successfully' }
  } catch (error) {
    console.error('Error deleting field:', error)
    throw error
  }
}

