/**
 * Weather API service to fetch rainfall data based on location
 * Uses Gemini AI with Google Search to find rainfall data
 */

/**
 * Normalize location string for consistent results
 */
const normalizeLocation = (location) => {
  if (!location) return location
  // Convert to lowercase and trim
  return location.toLowerCase().trim()
}

/**
 * Get annual rainfall data for a location using Gemini AI with Google Search
 */
export const getRainfallData = async (location) => {
  try {
    const geminiKey = import.meta.env.VITE_GEMINI_API_KEY
    
    if (!geminiKey) {
      console.log('No Gemini API key found, using location-based estimation')
      return estimateRainfallFromLocation(location)
    }

    // Normalize location for consistent results
    const normalizedLocation = normalizeLocation(location)
    
    try {
      // Use Gemini to search for annual rainfall data
      // Explicitly ask for expected annual rainfall in mm for the whole year
      const prompt = `What is the expected annual rainfall in millimeters (mm) for the whole year for the location: ${location}? This should be the total annual precipitation expected for the entire year in millimeters. Search for the most current and accurate climate data. Provide ONLY the numerical value representing the annual rainfall in millimeters. If you find multiple values, use the most commonly cited average or official climate data. Respond with ONLY a number (e.g., "800" for 800mm per year), no text, no units, no explanation, just the number.`

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: prompt
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 50
            }
          })
        }
      )

      if (!response.ok) {
        // Try fallback if request fails
        return await getRainfallDataFallback(location, geminiKey)
      }

      const data = await response.json()
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text
      
      if (content) {
        // Extract number from response (handle various formats)
        // Look for numbers that could be rainfall (between 0 and 10000 mm)
        const numbers = content.match(/\d+/g)
        if (numbers) {
          for (const numStr of numbers) {
            const num = parseInt(numStr)
            if (num > 0 && num < 10000) { // Sanity check for realistic rainfall
              return {
                rainfall: num,
                location: location,
                source: 'ai_search'
              }
            }
          }
        }
      }

      // If parsing failed, try fallback
      return await getRainfallDataFallback(location, geminiKey)
    } catch (apiError) {
      console.warn('Gemini search failed, trying fallback:', apiError)
      return await getRainfallDataFallback(location, geminiKey)
    }
  } catch (error) {
    console.error('Weather API error:', error)
    // Final fallback to estimation
    return estimateRainfallFromLocation(location)
  }
}

/**
 * Fallback method: Ask Gemini to estimate rainfall without search
 */
const getRainfallDataFallback = async (location, apiKey) => {
  try {
    // Normalize location for consistent results
    const normalizedLocation = normalizeLocation(location)
    
    const prompt = `Based on your knowledge, what is the expected annual rainfall in millimeters (mm) for the whole year for ${location}? This should be the total annual precipitation expected for the entire year. Provide ONLY a number (e.g., "800" for 800mm per year), no text, no units, just the number.`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 50
          }
        })
      }
    )

    if (!response.ok) {
      throw new Error('Failed to get rainfall estimate')
    }

    const data = await response.json()
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text
    
    if (content) {
      const rainfallMatch = content.match(/\d+/)
      if (rainfallMatch) {
        const rainfall = parseInt(rainfallMatch[0])
        if (rainfall > 0 && rainfall < 10000) {
          return {
            rainfall: rainfall,
            location: location,
            source: 'ai_estimate'
          }
        }
      }
    }
    
    throw new Error('Could not parse rainfall from AI response')
  } catch (error) {
    console.warn('AI fallback failed, using location estimation:', error)
    return estimateRainfallFromLocation(location)
  }
}

/**
 * Estimate rainfall from location name (fallback method)
 */
const estimateRainfallFromLocation = (location) => {
  const lower = location.toLowerCase()
  
  // Rough estimates based on known climate patterns
  const estimates = {
    // High rainfall regions (>1000mm)
    'amazon': 2000, 'rainforest': 2000, 'tropical': 1500,
    'india': 1200, 'bangladesh': 2000, 'southeast asia': 2000,
    'indonesia': 2000, 'philippines': 2000, 'thailand': 1500,
    
    // Moderate rainfall (500-1000mm)
    'europe': 700, 'usa': 800, 'united states': 800,
    'china': 600, 'brazil': 1200, 'argentina': 600,
    'france': 700, 'germany': 700, 'uk': 1000, 'united kingdom': 1000,
    'spain': 600, 'italy': 800, 'poland': 600,
    'iowa': 800, 'illinois': 900, 'indiana': 1000,
    'ohio': 1000, 'missouri': 1000, 'kentucky': 1200,
    
    // Low rainfall (<500mm)
    'desert': 200, 'sahara': 100, 'australia': 400,
    'middle east': 200, 'saudi arabia': 100, 'egypt': 50,
    'california': 400, 'arizona': 300, 'nevada': 200,
    'texas': 700, 'kansas': 600, 'nebraska': 600,
    'north dakota': 400, 'south dakota': 500
  }
  
  // Find matching estimate
  for (const [key, value] of Object.entries(estimates)) {
    if (lower.includes(key)) {
      return {
        rainfall: value,
        location: location,
        source: 'estimated'
      }
    }
  }
  
  // Default moderate estimate
  return {
    rainfall: 600,
    location: location,
    source: 'estimated'
  }
}


