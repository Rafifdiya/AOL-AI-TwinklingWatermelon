/**
 * API service for handling AI predictions
 * Uses Gemini API
 */

const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB

/**
 * Convert image file to base64 string
 */
const imageToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const base64String = reader.result.split(',')[1]
      resolve(base64String)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/**
 * Get prediction from Gemini API
 */
const getGeminiPrediction = async (formData, image) => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY
  if (!apiKey) {
    console.error('Gemini API key not found in environment variables')
    throw new Error('Gemini API key not configured. Please add VITE_GEMINI_API_KEY to your .env file and restart the dev server.')
  }

  // Check if image is agriculture-related
  let imageUsed = true
  if (image) {
    imageUsed = await checkImageRelevance(image, apiKey)
    console.log('Image relevance check:', imageUsed ? 'Agriculture-related' : 'Not agriculture-related')
  }

  const parts = [
    {
      text: buildPrompt(formData, image, imageUsed)
    }
  ]

  // Add image only if it's agriculture-related
  if (image && imageUsed) {
    const base64Image = await imageToBase64(image)
    parts.push({
      inlineData: {
        mimeType: image.type || 'image/jpeg',
        data: base64Image
      }
    })
  }

  const body = {
    contents: [
      {
        parts: parts
      }
    ],
    systemInstruction: {
      parts: [
        {
          text: 'You are an agricultural expert AI that analyzes farm data and provides crop yield predictions. You MUST respond with ONLY valid JSON format, no additional text before or after. The JSON must include: expectedYield (with units like "5.2 tons/hectare" - MUST be a realistic number based on the crop type, location, soil, and rainfall provided. NEVER use "N/A", "null", "undefined", or any placeholder. You MUST calculate and provide an actual yield estimate even if conditions are challenging), riskLevel (MUST be one of: "Minimal", "Low", "Medium", "High", or "Critical" based on actual conditions - analyze rainfall, soil type, temperature, and location to determine real risk), riskFactors (array of 2-4 DETAILED and SPECIFIC factors that are context-aware and tailored to the actual farm data - NOT generic templates), and tips (array of exactly 5 DETAILED and ACTIONABLE tips that are specific to the crop, location, and conditions - NOT generic templates). CRITICAL: expectedYield is REQUIRED and must be a valid number with units. If you cannot determine an exact yield, provide a reasonable estimate based on typical yields for that crop type adjusted for the given conditions. The riskLevel MUST be determined as follows: Use "Critical" if ANY of these apply: rainfall <200mm (severe drought), rainfall >1500mm (severe flood risk), extreme temperature (>40°C or <0°C), or catastrophic conditions. Use "High" if: rainfall <300mm (drought) or >1200mm (flood risk), poor soil type for crop, extreme temperature (>35°C or <5°C), or multiple significant risk factors. Use "Low" if ALL conditions are good: rainfall 500-1000mm, good soil type for crop, temperature 15-30°C. Use "Minimal" if ALL conditions are excellent/perfect: rainfall 600-900mm (sweet spot), perfect soil match for crop, temperature 20-28°C, minimal or no risk factors. Use "Medium" ONLY when conditions are truly moderate - not clearly optimal, not clearly high risk. DO NOT default to "Medium" - carefully analyze and choose the appropriate risk level based on the actual conditions provided. IMPORTANT: Make each response unique, detailed, and context-specific. Avoid using the same generic templates - vary your risk factors and tips based on the actual data provided.'
        }
      ]
    },
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 1500
    }
  }

  // Use gemini-2.5-flash for better compatibility, fallback to gemini-2.0-flash if needed
  const modelName = 'gemini-2.5-flash'
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  })

  if (!response.ok) {
    let errorMessage = 'Failed to get prediction from Gemini'
    try {
      const error = await response.json()
      errorMessage = error.error?.message || error.message || errorMessage
      console.error('Gemini API error:', error)
    } catch (e) {
      const text = await response.text()
      errorMessage = text || `HTTP ${response.status}: ${response.statusText}`
      console.error('Gemini API error (non-JSON):', text)
    }
    throw new Error(errorMessage)
  }

  const data = await response.json()
  
  // Check if response has candidates
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
    console.error('Unexpected Gemini response structure:', data)
    throw new Error('Invalid response format from Gemini API')
  }
  
  const content = data.candidates[0].content.parts[0].text
  console.log('Gemini raw response:', content)
  console.log('Form data being used:', formData)

  // Try to parse JSON from response
  try {
    // First, try to find JSON in the response (handle markdown code blocks)
    let jsonText = content.trim()
    
    // Extract JSON from markdown code blocks more carefully
    // Pattern 1: ```json ... ``` (with proper matching)
    const jsonBlockMatch = jsonText.match(/```json\s*([\s\S]*?)```/i)
    if (jsonBlockMatch) {
      jsonText = jsonBlockMatch[1].trim()
    } else {
      // Pattern 2: ``` ... ``` (generic code block - find the last closing ```)
      const codeBlockStart = jsonText.indexOf('```')
      if (codeBlockStart !== -1) {
        // Find the content after the first ```
        let afterStart = jsonText.substring(codeBlockStart + 3)
        // Remove 'json' if it's there
        afterStart = afterStart.replace(/^json\s*/i, '')
        // Find the last closing ```
        const codeBlockEnd = afterStart.lastIndexOf('```')
        if (codeBlockEnd !== -1) {
          jsonText = afterStart.substring(0, codeBlockEnd).trim()
        } else {
          // No closing ```, use everything after the opening
          jsonText = afterStart.trim()
        }
      } else {
        // Pattern 3: Remove markdown markers if they exist at start/end
        jsonText = jsonText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
      }
    }
    
    // Now try to find the JSON object with proper bracket matching
    let jsonMatch = null
    
    // Method 1: Simple regex (works for most cases)
    jsonMatch = jsonText.match(/\{[\s\S]*\}/)
    
    // Method 2: If regex fails or seems incomplete, use bracket matching
    if (!jsonMatch || jsonMatch[0].length < 50) {
      let braceCount = 0
      let startIdx = -1
      let inString = false
      let escapeNext = false
      
      for (let i = 0; i < jsonText.length; i++) {
        const char = jsonText[i]
        
        if (escapeNext) {
          escapeNext = false
          continue
        }
        
        if (char === '\\') {
          escapeNext = true
          continue
        }
        
        if (char === '"' && !escapeNext) {
          inString = !inString
          continue
        }
        
        if (!inString) {
          if (char === '{') {
            if (startIdx === -1) startIdx = i
            braceCount++
          } else if (char === '}') {
            braceCount--
            if (braceCount === 0 && startIdx !== -1) {
              // Found complete JSON object
              const extracted = jsonText.substring(startIdx, i + 1)
              jsonMatch = [extracted]
              break
            }
          }
        }
      }
    }
    
    // Method 3: If still no match, try to find any JSON-like structure
    if (!jsonMatch) {
      const allMatches = jsonText.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g)
      if (allMatches && allMatches.length > 0) {
        // Try the longest match (most likely to be complete)
        jsonMatch = [allMatches.sort((a, b) => b.length - a.length)[0]]
      }
    }
    
    if (jsonMatch && jsonMatch[0]) {
      let parsed
      try {
        // Try to parse the extracted JSON
        const jsonString = jsonMatch[0]
        console.log('Extracted JSON string length:', jsonString.length)
        console.log('Extracted JSON (first 500 chars):', jsonString.substring(0, 500))
        
        parsed = JSON.parse(jsonString)
        console.log('Successfully parsed JSON:', parsed)
      } catch (parseError) {
        console.warn('JSON parse error:', parseError)
        console.warn('Attempted to parse:', jsonMatch[0].substring(0, 500))
        console.warn('Full content length:', content.length)
        console.warn('Full content (first 1000 chars):', content.substring(0, 1000))
        
        // Try to fix common JSON issues
        let fixedJson = jsonMatch[0]
        // Remove trailing commas before closing braces/brackets
        fixedJson = fixedJson.replace(/,(\s*[}\]])/g, '$1')
        
        try {
          parsed = JSON.parse(fixedJson)
          console.log('Successfully parsed after fixing:', parsed)
        } catch (fixError) {
          console.warn('Still failed after fixing:', fixError)
          const fallbackResult = parseUnstructuredResponse(content, formData)
          fallbackResult.imageUsed = imageUsed
          return fallbackResult
        }
      }
      
      // Validate and normalize required fields
      // Check if expectedYield exists and is valid
      const yieldValue = parsed.expectedYield
      if (!yieldValue || 
          yieldValue === 'N/A' || 
          yieldValue === 'null' || 
          yieldValue === 'undefined' ||
          (typeof yieldValue === 'string' && (yieldValue.trim() === '' || yieldValue.toLowerCase().includes('n/a')))) {
        console.warn('Invalid yield in response:', yieldValue, 'Full parsed:', parsed)
        console.warn('Full content:', content)
        // Calculate a yield estimate instead of using fallback that might return N/A
        const calculatedYield = calculateYieldEstimate(formData)
        parsed.expectedYield = calculatedYield
        console.log('Calculated yield estimate:', calculatedYield)
      }
      
      // Ensure expectedYield is a string (normalize if needed)
      if (typeof parsed.expectedYield !== 'string') {
        parsed.expectedYield = String(parsed.expectedYield)
      }
      
      // Normalize risk level format
      if (parsed.riskLevel && typeof parsed.riskLevel === 'string') {
        const risk = parsed.riskLevel.trim()
        if (risk.length > 0) {
          parsed.riskLevel = risk.charAt(0).toUpperCase() + risk.slice(1).toLowerCase()
        }
      }
      
      // Validate and correct risk level based on actual conditions
      parsed.riskLevel = validateRiskLevel(parsed.riskLevel, formData, parsed.riskFactors)
      
      // Clean and validate tips array
      if (parsed.tips && Array.isArray(parsed.tips)) {
        parsed.tips = parsed.tips
          .map(tip => {
            if (typeof tip !== 'string') {
              return String(tip)
            }
            // Remove JSON artifacts and markdown code blocks
            let cleaned = tip.trim()
            
            // Remove markdown code blocks first
            cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/i, '')
            cleaned = cleaned.replace(/```/g, '') // Remove any remaining ```
            
            // Remove JSON object artifacts at the start
            cleaned = cleaned.replace(/^\s*["']?tips?["']?\s*:\s*\[?\s*/i, '')
            cleaned = cleaned.replace(/^\s*\{[\s\S]*?"tips?"\s*:\s*\[/, '')
            
            // Remove JSON structure at the end
            cleaned = cleaned.replace(/\]\s*\}\s*$/, '')
            cleaned = cleaned.replace(/\]\s*$/, '')
            
            // Remove quotes and commas at start/end
            cleaned = cleaned.replace(/^["',\s]+/, '').replace(/["',\s]+$/, '')
            
            // If tip still contains JSON markers, try to extract clean text
            if (cleaned.includes('```json') || cleaned.includes('```')) {
              // Split by ``` and take the longest non-JSON part
              const parts = cleaned.split(/```/)
              const textParts = parts.filter(p => !p.toLowerCase().includes('json') && p.trim().length > 10)
              if (textParts.length > 0) {
                cleaned = textParts.sort((a, b) => b.length - a.length)[0].trim()
              }
            }
            
            // Final cleanup
            cleaned = cleaned.replace(/^["',\s]+/, '').replace(/["',\s]+$/, '')
            return cleaned.trim()
          })
          .filter(tip => {
            // Filter out invalid tips
            if (!tip || tip.length < 10) return false
            
            // Filter out JSON artifacts
            if (tip.startsWith('{') || tip.startsWith('[')) return false
            if (tip.includes('```json') || tip.includes('```')) return false
            
            // Filter out incomplete tips that look like JSON parsing errors
            if (tip.includes('"expectedYield"') || tip.includes('"riskLevel"') || tip.includes('"riskFactors"')) return false
            if (tip.includes('"tips"') && tip.length < 100) return false
            
            // Filter out tips that are just JSON structure
            if (/^["']?\w+["']?\s*:\s*/.test(tip) && tip.length < 50) return false
            
            // Filter out tips that look like incomplete JSON strings
            if (tip.match(/^["'][^"]*$/)) return false
            
            return true
          })
          .slice(0, 5) // Ensure max 5 tips
        
        // If we lost tips due to filtering, generate fallback tips
        if (parsed.tips.length === 0 && formData) {
          parsed.tips = generateFallbackTips(formData)
        }
      } else {
        // If tips is not an array, generate fallback tips
        parsed.tips = generateFallbackTips(formData)
      }
      
      // Clean and validate riskFactors array
      if (parsed.riskFactors && Array.isArray(parsed.riskFactors)) {
        parsed.riskFactors = parsed.riskFactors
          .map(factor => {
            if (typeof factor !== 'string') {
              return String(factor)
            }
            // Remove JSON artifacts
            let cleaned = factor.trim()
            cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/i, '')
            cleaned = cleaned.replace(/^\s*["']/, '').replace(/["']\s*$/, '')
            cleaned = cleaned.replace(/^["',\s]+/, '').replace(/["',\s]+$/, '')
            return cleaned.trim()
          })
          .filter(factor => {
            if (!factor || factor.length < 10) return false
            if (factor.startsWith('{') || factor.startsWith('[') || factor.includes('```json')) return false
            if (factor.includes('"expectedYield"') || factor.includes('"riskLevel"')) return false
            return true
          })
          .slice(0, 4) // Ensure max 4 risk factors
      } else {
        parsed.riskFactors = []
      }
      
      // Add image usage flag
      parsed.imageUsed = imageUsed
      
      // Log final parsed result for debugging
      console.log('Final parsed result (after validation):', parsed)
      
      return parsed
    }
    
    // If no JSON found, log the content and use fallback
    console.warn('No JSON found in response.')
    console.warn('Content length:', content.length)
    console.warn('Content (first 500 chars):', content.substring(0, 500))
    console.warn('Content (last 500 chars):', content.substring(Math.max(0, content.length - 500)))
    const fallbackResult = parseUnstructuredResponse(content, formData)
    fallbackResult.imageUsed = imageUsed
    return fallbackResult
  } catch (e) {
    console.warn('JSON parsing failed, using fallback:', e)
    console.warn('Content that failed:', content.substring(0, 200))
    const fallbackResult = parseUnstructuredResponse(content, formData)
    fallbackResult.imageUsed = imageUsed
    return fallbackResult
  }
}

/**
 * Check if image is related to agriculture/farming
 */
const checkImageRelevance = async (image, apiKey) => {
  try {
    const base64Image = await imageToBase64(image)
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
                  text: 'Analyze this image and determine if it is related to agriculture, farming, crops, fields, soil, or agricultural activities. Respond with ONLY "yes" if it is agriculture-related, or "no" if it is not. Do not provide any other text.'
                },
                {
                  inlineData: {
                    mimeType: image.type || 'image/jpeg',
                    data: base64Image
                  }
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 10
          }
        })
      }
    )

    if (response.ok) {
      const data = await response.json()
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.toLowerCase().trim()
      return text === 'yes' || text?.includes('yes')
    }
  } catch (error) {
    console.error('Error checking image relevance:', error)
  }
  // Default to true if check fails (to not block predictions)
  return true
}

/**
 * Build the prompt text for AI
 */
const buildPrompt = (formData, image, imageUsed = true) => {
  if (image && imageUsed) {
    return buildPromptText(formData) + '\n\nAnalyze the provided image along with the data above.'
  }
  return buildPromptText(formData)
}

const buildPromptText = (formData) => {
  const temperatureLine = formData.temperature ? `- Average Temperature: ${formData.temperature}°C\n` : ''
  return `You are an agricultural expert. Analyze the following farm data and provide a detailed crop yield prediction.

Farm Data:
- Location: ${formData.location}
- Expected Rainfall: ${formData.rainfall}mm per year
${temperatureLine}- Soil Type: ${formData.soilType}
- Crop Type: ${formData.cropType}

IMPORTANT: You MUST respond with ONLY valid JSON, no additional text before or after. Use this exact format:

{
  "expectedYield": "X.X tons/hectare",
  "riskLevel": "Low",
  "riskFactors": ["factor1", "factor2", "factor3"],
  "tips": ["tip1", "tip2", "tip3", "tip4", "tip5"]
}

Requirements:
- expectedYield: Provide a REALISTIC yield estimate based on the crop type, location, soil, rainfall, and temperature (if provided). MUST be a number with unit (e.g., "5.2 tons/hectare" or "5200 kg/hectare"). NEVER use "N/A", "null", "undefined", or any placeholder. You MUST provide an actual numeric yield estimate. If conditions are challenging, provide a lower but still realistic estimate. If conditions are optimal, provide a higher estimate. Always provide a real number.
- riskLevel: MUST be one of "Minimal", "Low", "Medium", "High", or "Critical" based on ACTUAL analysis of conditions. Use this EXACT logic:
  * "Critical": Use if ANY of these apply: rainfall <200mm (severe drought), rainfall >1500mm (severe flood risk), extreme temperature (>40°C or <0°C), catastrophic conditions, or 4+ severe risk factors
  * "High": Use if ANY of these apply: rainfall <300mm (drought), rainfall >1200mm (flood risk), poor soil type for crop, extreme temperature (>35°C or <5°C), or 3+ risk factors
  * "Medium": Use when conditions are moderate: rainfall 300-500mm or 1000-1200mm, suboptimal but not extreme conditions, or 1-2 minor risk factors
  * "Low": Use if ALL conditions are good: rainfall 500-1000mm, good soil type for crop, temperature 15-30°C, minimal risk factors (0-2)
  * "Minimal": Use if ALL conditions are excellent/perfect: rainfall 600-900mm (sweet spot), perfect soil match for crop (e.g., Clay/Loam for Rice, Loam for Corn), temperature 20-28°C, no or minimal risk factors (0-1)
- riskFactors: Array of 2-4 DETAILED and SPECIFIC risk factors. Each factor should be:
  * Context-specific to the crop type (${formData.cropType}), location (${formData.location}), soil type (${formData.soilType}), and rainfall (${formData.rainfall}mm)
  * Detailed and informative (not generic like "Weather conditions" or "Soil quality")
  * Specific about what the actual risk is (e.g., "Insufficient rainfall of ${formData.rainfall}mm may cause water stress during critical growth stages for ${formData.cropType}" or "${formData.soilType} soil may require pH adjustment and organic matter amendments for optimal ${formData.cropType} growth")
  * Vary the factors based on actual conditions - don't use the same template every time
- tips: Array of exactly 5 DETAILED and ACTIONABLE tips. Each tip should be:
  * Specific to the crop type (${formData.cropType}), location (${formData.location}), and conditions provided
  * Detailed with actionable steps (not generic like "Monitor soil moisture" - instead be specific like "Install soil moisture sensors and maintain soil moisture at 60-80% field capacity during ${formData.cropType} flowering stage")
  * Context-aware based on the actual risk factors identified
  * Diverse and comprehensive - cover different aspects (irrigation, fertilization, pest management, soil management, planting practices, etc.)
  * Vary the tips based on actual conditions - don't use the same template every time

CRITICAL: 
- Do NOT default to "Medium". Use the 5-level risk scale appropriately:
  * "Critical" for extreme/severe conditions (rainfall <200mm or >1500mm, extreme temps, catastrophic conditions)
  * "High" for very poor conditions (rainfall <300mm or >1200mm, poor soil, extreme temps)
  * "Medium" for moderate conditions (rainfall 300-500mm or 1000-1200mm, suboptimal but not extreme)
  * "Low" for good conditions (rainfall 500-1000mm, good soil, temp 15-30°C)
  * "Minimal" for excellent/perfect conditions (rainfall 600-900mm, perfect soil match, temp 20-28°C, minimal risks)
- Base your risk assessment on the ACTUAL VALUES PROVIDED (rainfall, temperature, soil type) rather than general knowledge about the location. If the provided rainfall is 600-900mm, temperature is 20-28°C, and soil type perfectly matches the crop (e.g., Clay for Rice, Loam for Corn), these are EXCELLENT conditions and risk should be "Minimal".
- Do NOT use generic, template-like responses. Make each response unique, detailed, and tailored to the specific farm data provided.
- Analyze the actual conditions provided and choose the appropriate risk level from the 5-level scale.
- Respond with ONLY the JSON object, nothing else.`
}

/**
 * Evaluate risk level based on form data and parsed results
 */
const evaluateRiskLevel = (formData, parsed) => {
  if (!formData) return 'Medium'
  
  const rainfall = parseFloat(formData.rainfall) || 0
  
  // High risk conditions - if ANY of these apply, it's High risk
  if (rainfall < 300) return 'High'  // Very low rainfall = drought conditions
  if (rainfall > 1200) return 'High'  // Very high rainfall = flood risk
  
  // Check risk factors for high-risk keywords
  if (parsed && parsed.riskFactors && parsed.riskFactors.length > 0) {
    const highRiskKeywords = ['drought', 'flood', 'extreme', 'severe', 'critical', 'pest', 'disease', 'poor', 'adverse', 'unfavorable', 'insufficient', 'excessive']
    const factorsText = parsed.riskFactors.join(' ').toLowerCase()
    if (highRiskKeywords.some(keyword => factorsText.includes(keyword))) {
      return 'High'
    }
  }
  
  // Multiple risk factors indicate higher risk
  if (parsed && parsed.riskFactors && parsed.riskFactors.length >= 3) {
    return 'High'
  }
  
  // Low risk conditions - optimal rainfall range
  if (rainfall >= 500 && rainfall <= 1000) {
  return 'Low'
  }
  
  // Medium risk - everything else (moderate conditions)
  return 'Medium'
}

/**
 * Validate and correct risk level based on actual conditions
 * Supports 5 risk levels: Minimal, Low, Medium, High, Critical
 */
const validateRiskLevel = (riskLevel, formData, riskFactors = []) => {
  if (!formData) return riskLevel || 'Medium'
  
  const rainfall = parseFloat(formData.rainfall) || 0
  const temperature = formData.temperature ? parseFloat(formData.temperature) : null
  const soilType = (formData.soilType || '').toLowerCase()
  const cropType = (formData.cropType || '').toLowerCase()
  
  // Check risk factors for critical/high-risk indicators
  const criticalKeywords = ['critical', 'catastrophic', 'severe drought', 'severe flood', 'extreme', 'devastating']
  const highRiskKeywords = ['drought', 'flood', 'severe', 'poor', 'adverse', 'unfavorable', 'insufficient', 'excessive']
  let factorsText = ''
  if (riskFactors && riskFactors.length > 0) {
    factorsText = riskFactors.join(' ').toLowerCase()
  }
  
  // CRITICAL RISK: Extreme conditions that pose severe threat
  if (rainfall < 200 || rainfall > 1500) {
    return 'Critical'
  }
  
  // Check for extreme temperatures (Critical risk)
  if (temperature !== null) {
    if (temperature > 40 || temperature < 0) {
      return 'Critical'
    }
  }
  
  // Critical if multiple severe risk factors or critical keywords
  if (riskFactors.length >= 4 || criticalKeywords.some(keyword => factorsText.includes(keyword))) {
    return 'Critical'
  }
  
  // HIGH RISK: Very poor conditions
  if (rainfall < 300 || rainfall > 1200) {
    return 'High'
  }
  
  // Check for very poor temperatures (High risk)
  if (temperature !== null) {
    if (temperature > 35 || temperature < 5) {
      return 'High'
    }
  }
  
  // High risk if multiple risk factors or high-risk keywords
  if (riskFactors.length >= 3 || highRiskKeywords.some(keyword => factorsText.includes(keyword))) {
    return 'High'
  }
  
  // Check if soil type is excellent for the crop
  const isExcellentSoil = (cropType.includes('rice') && soilType === 'clay') ||
                          (cropType.includes('rice') && soilType === 'loam') ||
                          (cropType.includes('corn') && soilType === 'loam') ||
                          (cropType.includes('wheat') && soilType === 'loam') ||
                          (cropType.includes('wheat') && soilType === 'silt') ||
                          (soilType === 'loam' && !cropType.includes('rice') && !cropType.includes('corn') && !cropType.includes('wheat'))
  
  // Check if soil type is good for the crop
  const isGoodSoil = isExcellentSoil ||
                     (cropType.includes('rice') && (soilType === 'silt')) ||
                     (cropType.includes('corn') && (soilType === 'silt')) ||
                     (cropType.includes('wheat') && (soilType === 'clay'))
  
  // Optimal temperature range (20-28°C is perfect, 15-30°C is good)
  const isPerfectTemperature = temperature !== null && temperature >= 20 && temperature <= 28
  const isOptimalTemperature = temperature === null || (temperature >= 15 && temperature <= 30)
  
  // MINIMAL RISK: Perfect/excellent conditions
  // Rainfall 600-900mm (sweet spot), perfect soil match, optimal temperature, no/minimal risk factors
  const isPerfectRainfall = rainfall >= 600 && rainfall <= 900
  if (isPerfectRainfall && isPerfectTemperature && isExcellentSoil) {
    if (riskFactors.length === 0 || (riskFactors.length <= 1 && !highRiskKeywords.some(keyword => factorsText.includes(keyword)))) {
      return 'Minimal'
    }
  }
  
  // LOW RISK: Good/optimal conditions
  // Rainfall 500-1000mm, good soil type, temperature in optimal range (15-30°C)
  const isOptimalRainfall = rainfall >= 500 && rainfall <= 1000
  if (isOptimalRainfall && isOptimalTemperature && isGoodSoil) {
    if (riskFactors.length <= 2 && !highRiskKeywords.some(keyword => factorsText.includes(keyword))) {
      return 'Low'
    }
  }
  
  // MEDIUM RISK: Moderate conditions (default for borderline cases)
  // Rainfall 300-500mm or 1000-1200mm, or suboptimal but not extreme conditions
  if (rainfall >= 300 && rainfall < 500) {
    return 'Medium'
  }
  if (rainfall > 1000 && rainfall <= 1200) {
    return 'Medium'
  }
  
  // If we have some risk factors but not severe, it's Medium
  if (riskFactors.length >= 1 && riskFactors.length <= 2 && !highRiskKeywords.some(keyword => factorsText.includes(keyword))) {
    return 'Medium'
  }
  
  // Default to Medium if we can't determine
  return riskLevel || 'Medium'
}

/**
 * Generate fallback tips when tips extraction fails
 */
const generateFallbackTips = (formData) => {
  if (!formData) {
    return [
      'Conduct regular soil testing to monitor pH and nutrient levels',
      'Implement integrated pest management (IPM) strategies',
      'Optimize planting density based on crop variety recommendations',
      'Monitor crop growth stages and adjust management practices accordingly',
      'Maintain proper irrigation scheduling based on weather conditions'
    ]
  }

  const cropType = formData.cropType || 'crop'
  const rainfall = parseFloat(formData.rainfall) || 0
  const soilType = formData.soilType || 'soil'
  const tips = []

  if (rainfall < 500) {
    tips.push(`Implement efficient irrigation systems (drip or sprinkler) to supplement the ${rainfall}mm annual rainfall and ensure ${cropType} receives adequate water during critical growth stages`)
  } else if (rainfall > 1000) {
    tips.push(`Install proper drainage systems and raised beds to prevent waterlogging and root rot in ${cropType} fields during heavy rainfall periods`)
  }

  if (soilType.toLowerCase() === 'sandy') {
    tips.push(`Apply organic compost and mulch to improve water retention in ${soilType} soil and reduce irrigation frequency for ${cropType}`)
  } else if (soilType.toLowerCase() === 'clay') {
    tips.push(`Implement deep tillage and add gypsum or organic matter to improve ${soilType} soil structure and drainage for ${cropType} root development`)
  }

  tips.push(`Conduct regular soil testing to monitor pH, nutrient levels, and adjust fertilization program specifically for ${cropType} requirements`)
  tips.push(`Implement integrated pest management (IPM) strategies including crop rotation, beneficial insects, and targeted pesticide application for ${cropType}`)
  tips.push(`Optimize planting density and spacing based on ${cropType} variety recommendations and local growing conditions to maximize yield potential`)

  // Ensure we have exactly 5 tips
  while (tips.length < 5) {
    tips.push(`Monitor ${cropType} growth stages closely and adjust management practices based on plant development and environmental conditions`)
  }

  return tips.slice(0, 5)
}

/**
 * Calculate a reasonable yield estimate based on crop type and conditions
 */
const calculateYieldEstimate = (formData) => {
  if (!formData || !formData.cropType) {
    return '4.5 tons/hectare' // Default fallback
  }

  const cropType = formData.cropType.toLowerCase()
  const rainfall = parseFloat(formData.rainfall) || 600
  const soilType = formData.soilType?.toLowerCase() || 'loam'

  // Base yields for common crops (tons/hectare under optimal conditions)
  const baseYields = {
    'wheat': 5.5,
    'corn': 8.0,
    'maize': 8.0,
    'rice': 6.5,
    'soybeans': 3.0,
    'barley': 5.0,
    'oats': 4.5,
    'potatoes': 35.0,
    'tomatoes': 50.0,
    'cotton': 1.5,
    'sugar cane': 70.0,
    'sugar beet': 55.0,
    'sunflower': 2.5,
    'rapeseed': 3.5
  }

  // Find matching crop
  let baseYield = 4.5 // Default
  for (const [crop, yield_] of Object.entries(baseYields)) {
    if (cropType.includes(crop)) {
      baseYield = yield_
      break
    }
  }

  // Adjust based on rainfall
  let rainfallMultiplier = 1.0
  if (rainfall < 300) {
    rainfallMultiplier = 0.5 // Very low rainfall
  } else if (rainfall < 500) {
    rainfallMultiplier = 0.7 // Low rainfall
  } else if (rainfall >= 500 && rainfall <= 1000) {
    rainfallMultiplier = 1.0 // Optimal rainfall
  } else if (rainfall > 1200) {
    rainfallMultiplier = 0.8 // Too much rainfall
  }

  // Adjust based on soil type
  let soilMultiplier = 1.0
  if (soilType === 'loam') {
    soilMultiplier = 1.0
  } else if (soilType === 'clay') {
    soilMultiplier = 0.9
  } else if (soilType === 'sandy') {
    soilMultiplier = 0.8
  } else if (soilType === 'silt') {
    soilMultiplier = 0.95
  } else {
    soilMultiplier = 0.85
  }

  const estimatedYield = baseYield * rainfallMultiplier * soilMultiplier
  
  // Format based on crop type (some crops use different units)
  if (cropType.includes('potato') || cropType.includes('tomato') || cropType.includes('sugar cane') || cropType.includes('sugar beet')) {
    return `${Math.round(estimatedYield)} tons/hectare`
  } else {
    return `${estimatedYield.toFixed(1)} tons/hectare`
  }
}

/**
 * Parse unstructured AI response and extract data
 */
const parseUnstructuredResponse = (text, formData = null) => {
  // Try multiple patterns to extract yield
  let yieldValue = null
  
  // Pattern 1: "yield: 5.2 tons/hectare" or "expected yield: 5.2 tons/hectare"
  const yieldPattern1 = text.match(/(?:expected\s+)?yield[:\s]+([0-9.]+(?:\s*(?:tons?|kg|kilograms?)\s*(?:per\s*)?(?:hectare|ha))?)/i)
  if (yieldPattern1) {
    yieldValue = yieldPattern1[1]
  }
  
  // Pattern 2: Look for numbers with units
  if (!yieldValue) {
    const yieldPattern2 = text.match(/([0-9.]+)\s*(tons?|kg|kilograms?)\s*(?:per\s*)?(?:hectare|ha)/i)
    if (yieldPattern2) {
      yieldValue = `${yieldPattern2[1]} ${yieldPattern2[2]}/hectare`
    }
  }
  
  // Pattern 3: Just a number, assume tons/hectare
  if (!yieldValue) {
    const yieldPattern3 = text.match(/(?:yield|production)[:\s]+([0-9.]+)/i)
    if (yieldPattern3) {
      yieldValue = `${yieldPattern3[1]} tons/hectare`
    }
  }
  
  // Extract risk level with multiple patterns (5 levels: Minimal, Low, Medium, High, Critical)
  let riskLevel = null
  
  // Pattern 1: "risk level: high" or "risk: low" (including all 5 levels)
  const riskMatch1 = text.match(/(?:risk\s*level|risk)[:\s]+(minimal|low|medium|high|critical)/i)
  if (riskMatch1) {
    const matched = riskMatch1[1].toLowerCase()
    riskLevel = matched.charAt(0).toUpperCase() + matched.slice(1)
  }
  
  // Pattern 2: Look for risk indicators in the text
  if (!riskLevel) {
    const lowerText = text.toLowerCase()
    if (lowerText.includes('critical risk') || lowerText.includes('catastrophic') || lowerText.includes('severe drought') || lowerText.includes('severe flood')) {
      riskLevel = 'Critical'
    } else if (lowerText.includes('high risk') || lowerText.includes('significant risk') || lowerText.includes('severe risk')) {
      riskLevel = 'High'
    } else if (lowerText.includes('minimal risk') || lowerText.includes('excellent conditions') || lowerText.includes('perfect conditions')) {
      riskLevel = 'Minimal'
    } else if (lowerText.includes('low risk') || lowerText.includes('low concern') || lowerText.includes('optimal conditions')) {
      riskLevel = 'Low'
    } else if (lowerText.includes('moderate risk') || lowerText.includes('medium risk')) {
      riskLevel = 'Medium'
    }
  }
  
  // If still no risk level found, evaluate based on content
  if (!riskLevel) {
    const lowerText = text.toLowerCase()
    const criticalRiskIndicators = ['catastrophic', 'severe drought', 'severe flood', 'devastating', 'extreme drought', 'extreme flood']
    const highRiskIndicators = ['drought', 'flood', 'extreme', 'severe', 'poor conditions', 'adverse', 'unfavorable']
    const lowRiskIndicators = ['optimal', 'favorable', 'good conditions', 'excellent', 'ideal']
    const minimalRiskIndicators = ['perfect', 'excellent conditions', 'ideal conditions', 'optimal conditions']
    
    const hasCriticalRisk = criticalRiskIndicators.some(indicator => lowerText.includes(indicator))
    const hasHighRisk = highRiskIndicators.some(indicator => lowerText.includes(indicator))
    const hasMinimalRisk = minimalRiskIndicators.some(indicator => lowerText.includes(indicator))
    const hasLowRisk = lowRiskIndicators.some(indicator => lowerText.includes(indicator))
    
    if (hasCriticalRisk) {
      riskLevel = 'Critical'
    } else if (hasHighRisk && !hasLowRisk) {
      riskLevel = 'High'
    } else if (hasMinimalRisk) {
      riskLevel = 'Minimal'
    } else if (hasLowRisk && !hasHighRisk) {
      riskLevel = 'Low'
    } else {
      riskLevel = 'Medium'  // Default only if we truly can't determine
    }
  }
  
  // Extract risk factors
  const riskFactors = []
  const riskFactorPattern = text.match(/(?:risk\s*factors?|concerns?)[:\s]+(.*?)(?:\n\n|tips|recommendations|$)/is)
  if (riskFactorPattern) {
    const factors = riskFactorPattern[1].split(/[,\n•\-]/).map(f => f.trim()).filter(f => f.length > 0)
    riskFactors.push(...factors.slice(0, 4))
  }
  
  // Extract tips/recommendations
  const tips = []
  const tipsPattern = text.match(/(?:tips?|recommendations?|suggestions?|actions?)[:\s]+(.*?)(?:\n\n|$)/is)
  if (tipsPattern) {
    const tipsText = tipsPattern[1]
    // Split by numbered list, bullet points, or new lines
    const tipItems = tipsText.split(/\n|\d+[\.\)]\s*|[-•]\s*/)
      .map(t => {
        let cleaned = t.trim()
        // Remove JSON artifacts
        cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/i, '')
        cleaned = cleaned.replace(/^\s*["']/, '').replace(/["']\s*$/, '')
        cleaned = cleaned.replace(/^["',\s]+/, '').replace(/["',\s]+$/, '')
        // Remove JSON structure artifacts
        cleaned = cleaned.replace(/^\s*\{[\s\S]*?"tips?"\s*:\s*\[/, '')
        cleaned = cleaned.replace(/\]\s*\}\s*$/, '')
        return cleaned.trim()
      })
      .filter(t => {
        // Filter out invalid tips
        if (!t || t.length < 10) return false
        // Filter out JSON artifacts
        if (t.startsWith('{') || t.startsWith('[') || t.includes('```json')) return false
        // Filter out incomplete tips that look like JSON parsing errors
        if (t.includes('"expectedYield"') || t.includes('"riskLevel"') || t.includes('"riskFactors"')) return false
        // Filter out tips that are just JSON structure
        if (/^["']?\w+["']?\s*:\s*/.test(t) && t.length < 50) return false
        return true
      })
    tips.push(...tipItems.slice(0, 5))
  }
  
  // If no tips found, try to extract from general text
  if (tips.length === 0) {
    const sentences = text.split(/[.!?]\s+/)
      .filter(s => {
        if (s.length < 20) return false
        const lower = s.toLowerCase()
        if (lower.includes('should') || lower.includes('recommend') || lower.includes('consider')) {
          // Make sure it's not JSON
          if (!s.includes('"expectedYield"') && !s.includes('"riskLevel"') && !s.includes('```json')) {
            return true
          }
        }
        return false
      })
    tips.push(...sentences.slice(0, 5))
  }
  
  // Clean tips one more time
  const cleanedTips = tips
    .map(tip => {
      if (typeof tip !== 'string') return String(tip)
      let cleaned = tip.trim()
      // Remove any remaining JSON markers
      cleaned = cleaned.replace(/```json\s*/gi, '')
      cleaned = cleaned.replace(/```\s*/g, '')
      // Remove quotes and commas
      cleaned = cleaned.replace(/^["',\s]+/, '').replace(/["',\s]+$/, '')
      return cleaned
    })
    .filter(tip => tip && tip.length >= 10 && !tip.includes('```json') && !tip.includes('"expectedYield"'))
    .slice(0, 5)

  // If risk level wasn't found, evaluate it
  let finalRiskLevel = riskLevel
  if (!finalRiskLevel && formData) {
    // Create a temporary parsed object for evaluation
    const tempParsed = { riskFactors: riskFactors }
    finalRiskLevel = evaluateRiskLevel(formData, tempParsed)
  } else if (!finalRiskLevel) {
    finalRiskLevel = 'Medium'  // Fallback only if no formData available
  } else if (finalRiskLevel && formData) {
    // Validate the risk level even if it was found
    finalRiskLevel = validateRiskLevel(finalRiskLevel, formData, riskFactors)
  }
  
  // If no yield found, calculate an estimate instead of returning "N/A"
  if (!yieldValue && formData) {
    yieldValue = calculateYieldEstimate(formData)
  } else if (!yieldValue) {
    yieldValue = '4.5 tons/hectare' // Final fallback
  }
  
  // Generate context-aware fallback values if extraction failed
  let fallbackRiskFactors = []
  let fallbackTips = []
  
  if (riskFactors.length === 0 && formData) {
    // Generate context-specific fallback risk factors
    const rainfall = parseFloat(formData.rainfall) || 0
    const cropType = formData.cropType || 'crop'
    const soilType = formData.soilType || 'soil'
    const location = formData.location || 'this location'
    
    if (rainfall < 300) {
      fallbackRiskFactors.push(`Severe drought conditions with only ${rainfall}mm annual rainfall may cause significant water stress for ${cropType}`)
    } else if (rainfall > 1200) {
      fallbackRiskFactors.push(`Excessive rainfall of ${rainfall}mm may lead to waterlogging and increased disease pressure for ${cropType}`)
    } else if (rainfall < 500) {
      fallbackRiskFactors.push(`Below-optimal rainfall of ${rainfall}mm may limit ${cropType} growth during critical development stages`)
    }
    
    if (soilType.toLowerCase() === 'sandy') {
      fallbackRiskFactors.push(`${soilType} soil has poor water retention and may require frequent irrigation and organic matter amendments for ${cropType}`)
    } else if (soilType.toLowerCase() === 'clay') {
      fallbackRiskFactors.push(`${soilType} soil may have drainage issues and compaction risks that could affect ${cropType} root development`)
    }
    
    if (formData.temperature) {
      const temp = parseFloat(formData.temperature)
      if (temp > 35) {
        fallbackRiskFactors.push(`High temperature of ${temp}°C may cause heat stress and reduce ${cropType} yield potential`)
      } else if (temp < 5) {
        fallbackRiskFactors.push(`Low temperature of ${temp}°C may delay ${cropType} growth and increase frost risk`)
      }
    }
    
    // If still no factors, add location-based one
    if (fallbackRiskFactors.length === 0) {
      fallbackRiskFactors.push(`Regional climate conditions in ${location} may present seasonal challenges for ${cropType} production`)
      fallbackRiskFactors.push(`${soilType} soil characteristics may require specific management practices for optimal ${cropType} yield`)
    }
  }
  
  if (tips.length === 0 && formData) {
    // Generate context-specific fallback tips
    const cropType = formData.cropType || 'crop'
    const rainfall = parseFloat(formData.rainfall) || 0
    const soilType = formData.soilType || 'soil'
    
    if (rainfall < 500) {
      fallbackTips.push(`Implement efficient irrigation systems (drip or sprinkler) to supplement the ${rainfall}mm annual rainfall and ensure ${cropType} receives adequate water during critical growth stages`)
    } else if (rainfall > 1000) {
      fallbackTips.push(`Install proper drainage systems and raised beds to prevent waterlogging and root rot in ${cropType} fields during heavy rainfall periods`)
    }
    
    if (soilType.toLowerCase() === 'sandy') {
      fallbackTips.push(`Apply organic compost and mulch to improve water retention in ${soilType} soil and reduce irrigation frequency for ${cropType}`)
    } else if (soilType.toLowerCase() === 'clay') {
      fallbackTips.push(`Implement deep tillage and add gypsum or organic matter to improve ${soilType} soil structure and drainage for ${cropType} root development`)
    }
    
    fallbackTips.push(`Conduct regular soil testing to monitor pH, nutrient levels, and adjust fertilization program specifically for ${cropType} requirements`)
    fallbackTips.push(`Implement integrated pest management (IPM) strategies including crop rotation, beneficial insects, and targeted pesticide application for ${cropType}`)
    fallbackTips.push(`Optimize planting density and spacing based on ${cropType} variety recommendations and local growing conditions to maximize yield potential`)
    
    // Ensure we have exactly 5 tips
    while (fallbackTips.length < 5) {
      fallbackTips.push(`Monitor ${cropType} growth stages closely and adjust management practices based on plant development and environmental conditions`)
    }
    fallbackTips = fallbackTips.slice(0, 5)
  }
  
  // If tips are still empty or invalid, use fallback
  const finalTips = cleanedTips.length > 0 ? cleanedTips : (fallbackTips.length > 0 ? fallbackTips : generateFallbackTips(formData))
  
  return {
    expectedYield: yieldValue,
    riskLevel: finalRiskLevel,
    riskFactors: riskFactors.length > 0 ? riskFactors : fallbackRiskFactors,
    tips: finalTips,
    imageUsed: true // Default to true for fallback
  }
}

/**
 * Main function to get prediction
 * Uses Gemini API
 */
export const getPrediction = async (formData, image) => {
  // Validate image if provided
  if (image && image.size > MAX_IMAGE_SIZE) {
    throw new Error('Image size must be less than 5MB')
  }

  // Check if Gemini API key is available
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY

  if (!geminiKey) {
    throw new Error('Please configure VITE_GEMINI_API_KEY in your .env file')
  }

  // Use Gemini API
  return await getGeminiPrediction(formData, image)
}







