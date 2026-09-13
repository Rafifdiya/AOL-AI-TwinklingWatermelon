import { useEffect, useMemo, useState } from 'react'
import { History, Loader2, Send, Trash2, Plus, MessageSquare, Pencil, Check, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isAnimalFarmingTopic } from '../utils/animalFarmingKeywords'

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY

// Get user-specific localStorage key
const getLocalStorageKey = (userId) => {
  return `harvestai_chat_conversations_${userId}`
}

/**
 * Format chatbot response into neat paragraphs with markdown rendering
 * Converts markdown to HTML for proper formatting
 */
const formatChatResponse = (text) => {
  if (!text) return ''
  
  // Normalize multiple newlines
  let formatted = text.replace(/\n{3,}/g, '\n\n').trim()
  
  // Split into blocks (paragraphs, lists, headers)
  const blocks = []
  const lines = formatted.split('\n')
  let currentBlock = []
  let blockType = 'paragraph' // 'paragraph', 'ulist', 'olist'
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    
    if (!trimmed) {
      // Empty line - finalize current block
      if (currentBlock.length > 0) {
        blocks.push({ type: blockType, content: currentBlock.join('\n') })
        currentBlock = []
        blockType = 'paragraph'
      }
      continue
    }
    
    // Check for headers
    const headerMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (headerMatch) {
      if (currentBlock.length > 0) {
        blocks.push({ type: blockType, content: currentBlock.join('\n') })
        currentBlock = []
      }
      const level = headerMatch[1].length
      const content = headerMatch[2]
      blocks.push({ type: 'header', level, content })
      blockType = 'paragraph'
      continue
    }
    
    // Check for unordered list
    const ulMatch = trimmed.match(/^[\s]*[-*+]\s+(.+)$/)
    if (ulMatch) {
      if (blockType !== 'ulist' && currentBlock.length > 0) {
        blocks.push({ type: blockType, content: currentBlock.join('\n') })
        currentBlock = []
      }
      blockType = 'ulist'
      currentBlock.push(ulMatch[1])
      continue
    }
    
    // Check for ordered list
    const olMatch = trimmed.match(/^[\s]*\d+\.\s+(.+)$/)
    if (olMatch) {
      if (blockType !== 'olist' && currentBlock.length > 0) {
        blocks.push({ type: blockType, content: currentBlock.join('\n') })
        currentBlock = []
      }
      blockType = 'olist'
      currentBlock.push(olMatch[1])
      continue
    }
    
    // Regular paragraph line
    if (blockType !== 'paragraph' && currentBlock.length > 0) {
      blocks.push({ type: blockType, content: currentBlock.join('\n') })
      currentBlock = []
    }
    blockType = 'paragraph'
    currentBlock.push(trimmed)
  }
  
  // Add final block
  if (currentBlock.length > 0) {
    blocks.push({ type: blockType, content: currentBlock.join('\n') })
  }
  
  // Process each block
  const processedBlocks = blocks.map(block => {
    let content = block.content
    
    // Process inline markdown (order matters - bold before italic)
    // Code (inline)
    content = content.replace(/`([^`]+)`/g, '<code class="bg-harvest-gray px-1.5 py-0.5 rounded text-harvest-green font-mono text-xs">$1</code>')
    
    // Bold
    content = content.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
    content = content.replace(/__([^_]+)__/g, '<strong class="font-semibold text-white">$1</strong>')
    
    // Italic (process after bold to avoid conflicts)
    // Only match single * or _ that aren't part of ** or __
    content = content.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em class="italic text-gray-300">$1</em>')
    content = content.replace(/(?<!_)_([^_\n]+?)_(?!_)/g, '<em class="italic text-gray-300">$1</em>')
    
    // Links
    content = content.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-harvest-green hover:text-green-400 underline">$1</a>')
    
    // Format based on block type
    if (block.type === 'header') {
      const classes = block.level === 1 ? 'text-2xl' : block.level === 2 ? 'text-xl' : 'text-lg'
      return `<h${block.level} class="${classes} font-bold text-white mt-4 mb-2">${content}</h${block.level}>`
    } else if (block.type === 'ulist') {
      const items = block.content.split('\n').map(item => {
        let processed = item
        processed = processed.replace(/`([^`]+)`/g, '<code class="bg-harvest-gray px-1.5 py-0.5 rounded text-harvest-green font-mono text-xs">$1</code>')
        processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
        processed = processed.replace(/__([^_]+)__/g, '<strong class="font-semibold text-white">$1</strong>')
        processed = processed.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em class="italic text-gray-300">$1</em>')
        processed = processed.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-harvest-green hover:text-green-400 underline">$1</a>')
        return `<li class="ml-4 mb-1.5">${processed}</li>`
      }).join('')
      return `<ul class="list-disc ml-6 my-2 space-y-1">${items}</ul>`
    } else if (block.type === 'olist') {
      const items = block.content.split('\n').map(item => {
        let processed = item
        processed = processed.replace(/`([^`]+)`/g, '<code class="bg-harvest-gray px-1.5 py-0.5 rounded text-harvest-green font-mono text-xs">$1</code>')
        processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
        processed = processed.replace(/__([^_]+)__/g, '<strong class="font-semibold text-white">$1</strong>')
        processed = processed.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em class="italic text-gray-300">$1</em>')
        processed = processed.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-harvest-green hover:text-green-400 underline">$1</a>')
        return `<li class="ml-4 mb-1.5">${processed}</li>`
      }).join('')
      return `<ol class="list-decimal ml-6 my-2 space-y-1">${items}</ol>`
    } else {
      // Paragraph
      return `<p class="mb-3 last:mb-0">${content}</p>`
    }
  })
  
  return processedBlocks.join('')
}

const allowedKeywords = [
  'crop', 'crops', 'farming', 'farm', 'soil', 'yield', 'irrigation', 'rainfall',
  'weather', 'climate', 'fertilizer', 'fertility', 'harvest', 'planting',
  'seed', 'seeds', 'pest', 'disease', 'field', 'agriculture', 'agronomy',
  'water', 'moisture', 'weed', 'tractor', 'equipment'
]

// Common agricultural crops and products
const agriculturalCrops = [
  'rice', 'wheat', 'corn', 'maize', 'potato', 'potatoes', 'tomato', 'tomatoes',
  'bean', 'beans', 'soybean', 'soybeans', 'barley', 'oats', 'rye', 'millet',
  'sorghum', 'cotton', 'sugar', 'cane', 'coffee', 'tea', 'cocoa', 'rubber',
  'palm', 'coconut', 'banana', 'bananas', 'apple', 'apples', 'orange', 'oranges',
  'vegetable', 'vegetables', 'fruit', 'fruits', 'grain', 'grains', 'cereal',
  'legume', 'legumes', 'pulse', 'pulses', 'spice', 'spices', 'herb', 'herbs',
  'onion', 'onions', 'garlic', 'pepper', 'peppers', 'chili', 'chilies', 'chilli',
  'carrot', 'carrots', 'lettuce', 'cabbage', 'spinach', 'broccoli', 'cauliflower',
  'cucumber', 'cucumbers', 'squash', 'pumpkin', 'melon', 'watermelon', 'corn',
  'peanut', 'peanuts', 'sunflower', 'rapeseed', 'canola', 'mustard', 'sesame',
  'tobacco', 'flax', 'hemp', 'jute', 'sugarcane', 'beet', 'beets', 'sweet potato',
  'cassava', 'yam', 'yams', 'taro', 'plantain', 'mango', 'mangoes', 'papaya',
  'pineapple', 'avocado', 'avocados', 'strawberry', 'strawberries', 'grape',
  'grapes', 'olive', 'olives', 'almond', 'almonds', 'walnut', 'walnuts', 'cashew',
  'cashews', 'pistachio', 'pistachios', 'hazelnut', 'hazelnuts', 'pecan', 'pecans'
]

const restrictedMessage = "I'm focused on crops and farming topics. Please ask something related to agriculture so I can help."

const restrictedAnimalMessage = "This chatbot is focused on crop farming and yield predictions, not animal or livestock farming. Please ask me about crops, soil, irrigation, or crop yields instead."

// Check if message is a greeting or polite expression
function isFriendlyMessage(message) {
  const lower = message.toLowerCase().trim()
  const greetings = ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'greetings', 'howdy']
  const thanks = ['thank you', 'thanks', 'thank', 'appreciate', 'grateful', 'much obliged']
  const farewells = ['bye', 'goodbye', 'see you', 'farewell', 'have a good', 'take care']
  const polite = ['please', 'excuse me', 'sorry', 'pardon']
  // Simple short answers (check first before longer phrases)
  const shortAnswers = ['yes', 'no', 'yep', 'nope', 'yeah', 'nah', 'yup', 'sure', 'ok', 'okay', 'alright', 'all right', 'y', 'n']
  
  // Conversational responses to follow-up questions
  const conversational = [
    'no thanks', 'no thank you', 'no, thanks', 'no, thank you', 'no that\'s all', 'no thats all',
    'that\'s all', 'thats all', 'that\'s all thanks', 'thats all thanks', 'that\'s all thank you',
    'i\'m good', 'im good', 'i\'m fine', 'im fine', 'that\'s enough', 'thats enough',
    'no more', 'no, that\'s all', 'no thats all', 'no that\'s all thank you',
    'sure thanks', 'sure thank you', 'yes please', 'yes, please', 'ok thanks', 'okay thanks',
    'got it', 'got it thanks', 'understood', 'absolutely', 'definitely', 'of course',
    'not really', 'not really thanks', 'maybe later', 'maybe', 'perhaps', 'probably',
    'i would', 'i\'d like', 'id like', 'tell me', 'i want', 'i want to know'
  ]
  
  // Check for greetings
  if (greetings.some(greeting => lower.startsWith(greeting) || lower === greeting)) {
    return { type: 'greeting', message: lower }
  }
  
  // Check for simple short answers first (yes, no, sure, ok, etc.)
  if (shortAnswers.includes(lower)) {
    return { type: 'conversational', message: lower }
  }
  
  // Check for thanks
  if (thanks.some(thank => lower.includes(thank) || lower === thank)) {
    return { type: 'thanks', message: lower }
  }
  
  // Check for farewells
  if (farewells.some(farewell => lower.includes(farewell))) {
    return { type: 'farewell', message: lower }
  }
  
  // Check for conversational responses
  if (conversational.some(conv => lower.includes(conv) || lower === conv)) {
    return { type: 'conversational', message: lower }
  }
  
  // Check for polite expressions
  if (polite.some(p => lower.startsWith(p))) {
    return { type: 'polite', message: lower }
  }
  
  return null
}

function isFarmingTopic(question) {
  const lower = question.toLowerCase()
  
  // Check for general agriculture keywords
  if (allowedKeywords.some(keyword => lower.includes(keyword))) {
    return true
  }
  
  // Check for agricultural crops and products
  if (agriculturalCrops.some(crop => {
    // Use word boundary matching to avoid false positives (e.g., "price" matching "rice")
    const regex = new RegExp(`\\b${crop}\\b`, 'i')
    return regex.test(lower)
  })) {
    return true
  }
  
  // Also check for common question patterns about agricultural products
  // Questions like "What is X?" where X is a crop should be accepted
  const questionPatterns = [
    /what is (.+)\?/i,
    /what are (.+)\?/i,
    /tell me about (.+)/i,
    /explain (.+)/i,
    /how to (grow|plant|harvest|cultivate) (.+)/i,
    /how do you (grow|plant|harvest|cultivate) (.+)/i
  ]
  
  for (const pattern of questionPatterns) {
    const match = lower.match(pattern)
    if (match) {
      const subject = match[1] || match[2] || ''
      // If the subject contains an agricultural crop, accept it
      if (agriculturalCrops.some(crop => {
        const cropRegex = new RegExp(`\\b${crop}\\b`, 'i')
        return cropRegex.test(subject)
      })) {
        return true
      }
    }
  }
  
  return false
}

/**
 * Generate a topic-based title from conversation messages
 */
async function generateConversationTitle(messages) {
  if (!messages || messages.length === 0) {
    return 'New Conversation'
  }

  // Get user messages (skip greetings and thanks)
  const userMessages = messages
    .filter(msg => msg.role === 'user')
    .map(msg => msg.text.trim())
    .filter(text => {
      const friendly = isFriendlyMessage(text)
      return !friendly || friendly.type === 'polite'
    })

  if (userMessages.length === 0) {
    return 'New Conversation'
  }

  // If we have the API key, try to generate a title using AI
  if (GEMINI_API_KEY && userMessages.length > 0) {
    try {
      const conversationText = userMessages.slice(0, 3).join(' | ') // Use first 3 user messages
      const prompt = `Based on these farming/agriculture questions, generate a short, descriptive title (max 30 characters) that captures the main topic. Questions: ${conversationText}\n\nRespond with ONLY the title, no quotes, no explanation.`

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }]
              }
            ],
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 50
            }
          })
        }
      )

      if (response.ok) {
        const data = await response.json()
        if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
          let title = data.candidates[0].content.parts[0].text.trim()
          // Remove quotes if present
          title = title.replace(/^["']|["']$/g, '')
          // Limit to 30 characters
          if (title.length > 30) {
            title = title.substring(0, 27) + '...'
          }
          if (title.length > 0) {
            return title
          }
        }
      }
    } catch (error) {
      console.error('Error generating title:', error)
    }
  }

  // Fallback: Extract topic from conversation messages
  // Combine all user messages to find common topics
  const allText = userMessages.join(' ').toLowerCase()
  const topicKeywords = []
  
  // Find farming-related keywords (prioritize more specific ones)
  const priorityKeywords = ['irrigation', 'fertilizer', 'pest', 'disease', 'yield', 'harvest', 'planting', 'soil']
  const foundPriority = priorityKeywords.filter(keyword => allText.includes(keyword))
  
  if (foundPriority.length > 0) {
    const mainTopic = foundPriority[0].charAt(0).toUpperCase() + foundPriority[0].slice(1)
    if (foundPriority.length > 1) {
      return `${mainTopic} & ${foundPriority[1]}`
    }
    return mainTopic
  }

  // Check other keywords
  allowedKeywords.forEach(keyword => {
    if (allText.includes(keyword) && !topicKeywords.includes(keyword)) {
      topicKeywords.push(keyword)
    }
  })

  // Generate title from keywords
  if (topicKeywords.length > 0) {
    const mainTopic = topicKeywords[0].charAt(0).toUpperCase() + topicKeywords[0].slice(1)
    if (topicKeywords.length > 1) {
      return `${mainTopic} & ${topicKeywords[1]}`
    }
    return mainTopic
  }

  // Fallback: Use first meaningful message (skip greetings)
  const firstMessage = userMessages.find(msg => {
    const friendly = isFriendlyMessage(msg)
    return !friendly
  }) || userMessages[0]

  if (!firstMessage) {
    return 'New Conversation'
  }

  // Create a title from the first message
  // Remove question words and make it concise
  let title = firstMessage
    .replace(/^(what|how|when|where|why|can|could|should|is|are|do|does|tell me about|explain|i want to know about)\s+/i, '')
    .replace(/\?+$/, '')
    .trim()

  if (title.length > 30) {
    // Try to find a good breaking point
    const words = title.split(' ')
    let truncated = ''
    for (const word of words) {
      if ((truncated + ' ' + word).length <= 27) {
        truncated += (truncated ? ' ' : '') + word
      } else {
        break
      }
    }
    title = truncated || title.substring(0, 27)
    title += '...'
  }

  return title || 'New Conversation'
}

async function generateHelpfulReply(question, mode = 'briefly') {
  // If no API key, fall back to simple responses
  if (!GEMINI_API_KEY) {
    return generateFallbackReply(question)
  }

  // Configure based on mode
  const isBriefly = mode === 'briefly'
  
  // System instruction based on mode
  const systemInstruction = isBriefly
    ? 'You are a friendly and helpful agricultural expert chatbot. Be warm, conversational, and approachable. Always respond to greetings, thanks, and polite expressions in a friendly manner. Provide helpful, concise, and practical advice about crops, farming, soil, irrigation, pests, diseases, yield optimization, and agricultural best practices. Keep the main response brief and to the point - aim for 2-3 sentences maximum. After your brief answer, when appropriate (not for greetings, thanks, or simple acknowledgments), naturally add a follow-up question or offer to provide more information. For example: "Would you like to know more about [related topic A], [topic B], or [topic C]?" or "I can also help you with [related aspects] if you\'re interested." Make it conversational and helpful, suggesting 2-4 related topics or aspects that might be useful. IMPORTANT: Be highly conversational and responsive to user feedback. When users respond to your follow-up questions, recognize and handle ALL types of responses including very short answers: "Yes", "No", "Sure", "Ok", "Yep", "Nope", "Yeah", "Nah", "Yup", "Alright", etc. If they say "yes", "sure", "ok", "yep", "yeah", "yup", "alright" or similar affirmative responses, provide the additional information they asked about. If they say "no", "nope", "nah" or similar negative responses, respond warmly and briefly (e.g., "Sure, glad I could help!", "You\'re welcome! Feel free to ask if you need anything else.", "Happy to help! Have a great day!"). If they decline further information in longer phrases (e.g., "No, that\'s all, thank you", "No thanks", "I\'m good", "That\'s enough"), respond warmly and briefly. Always be friendly, brief, and conversational in these interactions. This chatbot covers CROP farming only, never animal or livestock farming (e.g., cattle, poultry, rabbits, fish farming, beekeeping). If the question is about raising or farming animals, politely explain that you only cover crop farming and yield predictions, and ask if they have a crop-related question instead. If the question is not related to agriculture, politely redirect to farming topics while maintaining a friendly tone. IMPORTANT: Always respond in English, regardless of the language used in the user\'s question.'
    : 'You are a friendly and helpful agricultural expert chatbot. Be warm, conversational, and approachable. Always respond to greetings, thanks, and polite expressions in a friendly manner. Provide comprehensive, detailed, and in-depth advice about crops, farming, soil, irrigation, pests, diseases, yield optimization, and agricultural best practices. Include relevant context, examples, best practices, and practical tips. Be thorough and educational while remaining conversational. IMPORTANT: Be highly conversational and responsive to user feedback. When users respond to your questions or give conversational feedback, recognize and handle ALL types of responses including very short answers: "Yes", "No", "Sure", "Ok", "Yep", "Nope", "Yeah", "Nah", "Yup", "Alright", etc. If they say "yes", "sure", "ok" or similar affirmative responses, provide the information they asked about. If they say "no", "nope", "nah" or similar negative responses, respond warmly and briefly (e.g., "Sure, glad I could help!", "You\'re welcome! Feel free to ask if you need anything else.", "Happy to help!"). If they give longer conversational responses (e.g., "No, that\'s all, thank you", "No thanks", "I\'m good", "That\'s enough", "Sure, thanks", etc.), respond naturally and appropriately. Always be friendly and conversational in these interactions. This chatbot covers CROP farming only, never animal or livestock farming (e.g., cattle, poultry, rabbits, fish farming, beekeeping). If the question is about raising or farming animals, politely explain that you only cover crop farming and yield predictions, and ask if they have a crop-related question instead. If the question is not related to agriculture, politely redirect to farming topics while maintaining a friendly tone. IMPORTANT: Always respond in English, regardless of the language used in the user\'s question.'

  // Generation config based on mode
  const generationConfig = isBriefly
    ? {
        temperature: 0.6, // Lower temperature for more focused, brief responses
        maxOutputTokens: 4096 // Token limit for responses
      }
    : {
        temperature: 0.9, // Higher temperature for more creative, detailed responses
        maxOutputTokens: 8192 // More tokens for comprehensive responses
      }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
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
                  text: question
                }
              ]
            }
          ],
          systemInstruction: {
            parts: [
              {
                text: systemInstruction
              }
            ]
          },
          generationConfig: generationConfig
        })
      }
    )

    if (!response.ok) {
      const error = await response.json()
      console.error('Gemini API error:', error)
      return generateFallbackReply(question)
    }

    const data = await response.json()
    if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0]) {
      return data.candidates[0].content.parts[0].text
    }

    return generateFallbackReply(question)
  } catch (error) {
    console.error('Error calling Gemini API:', error)
    return generateFallbackReply(question)
  }
}

function generateFallbackReply(question) {
  const lower = question.toLowerCase()
  
  // Check for friendly messages first
  const friendlyCheck = isFriendlyMessage(question)
  if (friendlyCheck) {
    if (friendlyCheck.type === 'greeting') {
      return "Hello! I'm here to help you with all things related to crops and farming. What would you like to know about agriculture today?"
    }
    if (friendlyCheck.type === 'thanks') {
      return "You're very welcome! I'm always happy to help with your farming questions. Feel free to ask me anything about crops, soil, irrigation, or agricultural practices anytime!"
    }
    if (friendlyCheck.type === 'farewell') {
      return "Goodbye! Feel free to come back anytime you have questions about farming or crops. Happy growing!"
    }
    if (friendlyCheck.type === 'polite') {
      return "Of course! How can I help you with your farming or crop-related questions today?"
    }
    if (friendlyCheck.type === 'conversational') {
      // Handle conversational responses (declining follow-ups, acknowledgments, etc.)
      const lower = question.toLowerCase().trim()
      // Check for exact short negative responses first
      const negativeResponses = ['no', 'nope', 'nah', 'n']
      const positiveResponses = ['yes', 'yep', 'yeah', 'yup', 'y', 'sure', 'ok', 'okay', 'alright', 'all right']
      
      if (negativeResponses.includes(lower) || lower.includes('no') || lower.includes("that's all") || lower.includes('thats all') || lower.includes("i'm good") || lower.includes('im good') || lower.includes("that's enough") || lower.includes('not really')) {
        return "Sure, glad I could help! Feel free to ask if you need anything else about farming or crops. Have a great day!"
      }
      if (positiveResponses.includes(lower) || lower.includes('yes') || lower.includes('sure') || lower.includes('ok') || lower.includes('okay') || lower.includes('absolutely') || lower.includes('definitely') || lower.includes('of course')) {
        return "Great! What would you like to know more about?"
      }
      return "You're welcome! Is there anything else I can help you with regarding agriculture?"
    }
  }

  if (lower.includes('soil')) {
    return 'Soil health is key. Consider testing pH, adding organic matter, and rotating crops to keep nutrients balanced.'
  }

  if (lower.includes('irrigation') || lower.includes('water')) {
    return 'For irrigation, match water to growth stage: seedlings need frequent light watering; mature crops need deeper, less frequent watering. Drip systems reduce waste.'
  }

  if (lower.includes('fertil')) {
    return 'Use a balanced N-P-K plan based on soil tests. Split applications to avoid burn and time nitrogen near rapid growth stages.'
  }

  if (lower.includes('pest') || lower.includes('disease')) {
    return 'Scout weekly, remove infected plants, and rotate crops. Combine resistant varieties with targeted biological or low-toxicity controls when needed.'
  }

  if (lower.includes('yield')) {
    return 'Improve yield by matching variety to climate, optimizing planting density, keeping soil covered, and watering deeply but not excessively.'
  }

  if (lower.includes('weather') || lower.includes('climate')) {
    return 'Watch the 10–14 day forecast. Delay planting before cold snaps and use mulches or windbreaks to buffer temperature swings.'
  }

  return 'I can help with crops and farming. Share the crop, location, and main concern so I can give a focused suggestion.'
}


function ChatBot() {
  const { user, loading: authLoading } = useAuth()
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [responseMode, setResponseMode] = useState('briefly') // 'briefly' or 'deeply'
  const [isChangingMode, setIsChangingMode] = useState(false)
  const [pendingMode, setPendingMode] = useState(null)

  // Get user-specific localStorage key
  const storageKey = useMemo(() => {
    if (!user?.id) return null
    return getLocalStorageKey(user.id)
  }, [user?.id])

  // Track if we've loaded initial data to prevent deleting on first render
  const [hasLoaded, setHasLoaded] = useState(false)

  // Load conversations on mount and when user changes
  useEffect(() => {
    // Wait for auth to finish loading before attempting to load conversations
    if (authLoading) {
      return
    }

    if (!storageKey) {
      // No user logged in, clear conversations
      setConversations([])
      setActiveConversationId(null)
      setMessages([])
      setHasLoaded(false)
      return
    }

    try {
      const saved = localStorage.getItem(storageKey)
      if (saved && saved.trim() !== '') {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          if (parsed.length > 0) {
            // Sort by updatedAt to get most recent first
            const sorted = [...parsed].sort((a, b) => {
              const dateA = new Date(a.updatedAt || a.createdAt || 0)
              const dateB = new Date(b.updatedAt || b.createdAt || 0)
              return dateB - dateA
            })
            setConversations(sorted)
            // Load the most recent conversation
            const mostRecent = sorted[0]
            if (mostRecent && mostRecent.id) {
              setActiveConversationId(mostRecent.id)
              setMessages(mostRecent.messages || [])
            } else {
              setActiveConversationId(null)
              setMessages([])
            }
          } else {
            // Empty array is valid - user has no conversations yet
            setConversations([])
            setActiveConversationId(null)
            setMessages([])
          }
        } else {
          console.warn('Loaded data is not an array:', parsed)
          setConversations([])
          setActiveConversationId(null)
          setMessages([])
        }
      } else {
        // No saved data - user has no conversations yet
        setConversations([])
        setActiveConversationId(null)
        setMessages([])
      }
      setHasLoaded(true)
    } catch (e) {
      console.error('Error loading chat conversations:', e)
      console.error('Storage key:', storageKey)
      console.error('Saved value:', localStorage.getItem(storageKey))
      // Don't clear existing state if there's a parse error - keep what we have
      // Only clear if we haven't loaded yet
      if (!hasLoaded) {
        setConversations([])
        setActiveConversationId(null)
        setMessages([])
      }
      setHasLoaded(true)
    }
  }, [storageKey, authLoading])

  // Persist conversations (only save, never delete automatically)
  useEffect(() => {
    if (!storageKey || !hasLoaded) return
    
    // Only save if we have conversations - don't delete when empty
    // This prevents deleting data when component unmounts or state resets
    if (conversations.length > 0) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(conversations))
      } catch (e) {
        console.error('Error saving chat conversations', e)
      }
    }
  }, [conversations, storageKey, hasLoaded])

  // Update active conversation messages when switching
  useEffect(() => {
    if (activeConversationId) {
      const conv = conversations.find(c => c.id === activeConversationId)
      if (conv) {
        setMessages(conv.messages || [])
      } else {
        setMessages([])
      }
    } else {
      setMessages([])
    }
  }, [activeConversationId, conversations])

  const createNewConversation = () => {
    const newId = Date.now().toString()
    const newConversation = {
      id: newId,
      title: 'New Conversation',
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    setConversations(prev => [newConversation, ...prev])
    setActiveConversationId(newId)
    setMessages([])
    setInput('')
  }

  const sendMessage = async () => {
    const question = input.trim()
    if (!question) return

    setIsSending(true)

    const userMessage = { 
      id: Date.now().toString(), 
      role: 'user', 
      text: question,
      timestamp: new Date().toISOString()
    }

    // Add user message immediately
    setMessages(prev => [...prev, userMessage])
    setInput('')

    // Show loading bubble
    const loadingMessageId = `${userMessage.id}-loading`
    const loadingMessage = {
      id: loadingMessageId,
      role: 'bot',
      text: '',
      isLoading: true,
      timestamp: new Date().toISOString()
    }
    setMessages(prev => [...prev, loadingMessage])

    // Generate response using AI
    // Check for friendly messages first - always allow these
    const friendlyCheck = isFriendlyMessage(question)
    const isAnimalTopic = !friendlyCheck && isAnimalFarmingTopic(question)
    const allowed = friendlyCheck || (!isAnimalTopic && isFarmingTopic(question))
    let replyText
    if (isAnimalTopic) {
      replyText = restrictedAnimalMessage
    } else if (allowed) {
      try {
        replyText = await generateHelpfulReply(question, responseMode)
      } catch (error) {
        console.error('Error generating reply:', error)
        replyText = 'I apologize, but I encountered an error. Please try again or rephrase your question.'
      }
    } else {
      replyText = restrictedMessage
    }
    
    const botMessage = { 
      id: `${userMessage.id}-bot`, 
      role: 'bot', 
      text: replyText,
      isLoading: false,
      timestamp: new Date().toISOString()
    }

    // Remove loading message and add bot response
    setMessages(prev => {
      const filtered = prev.filter(m => m.id !== loadingMessageId)
      return [...filtered, botMessage]
    })

    // Update conversation
    const updatedMessages = [...messages, userMessage, botMessage]
    
    // Generate topic-based title
    const conversationTitle = await generateConversationTitle(updatedMessages)

    setConversations(prev => {
      const updated = prev.map(conv => {
        if (conv.id === activeConversationId) {
          // Update title if it's still "New Conversation" or if we have more messages now
          const shouldUpdateTitle = conv.title === 'New Conversation' || updatedMessages.length > 2
          return {
            ...conv,
            title: shouldUpdateTitle ? conversationTitle : conv.title,
            messages: updatedMessages,
            updatedAt: new Date().toISOString()
          }
        }
        return conv
      })

      // If conversation doesn't exist, create it
      if (!updated.find(c => c.id === activeConversationId)) {
        return [{
          id: activeConversationId,
          title: conversationTitle,
          messages: updatedMessages,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }, ...prev]
      }

      return updated
    })

    setIsSending(false)
  }

  const deleteConversation = (id) => {
    if (!window.confirm('Are you sure you want to delete this conversation?')) {
      return
    }

    setConversations(prev => {
      const updated = prev.filter(c => c.id !== id)
      
      // If all conversations are deleted, remove from localStorage
      if (updated.length === 0 && storageKey) {
        try {
          localStorage.removeItem(storageKey)
        } catch (e) {
          console.error('Error removing chat conversations', e)
        }
      }
      
      return updated
    })
    
    if (activeConversationId === id) {
      const remaining = conversations.filter(c => c.id !== id)
      if (remaining.length > 0) {
        setActiveConversationId(remaining[0].id)
      } else {
        setActiveConversationId(null)
        setMessages([])
      }
    }
  }

  const switchConversation = (id) => {
    setActiveConversationId(id)
  }

  const startEditing = (e, conv) => {
    e.stopPropagation()
    setEditingId(conv.id)
    setEditTitle(conv.title)
  }

  const cancelEditing = (e) => {
    e.stopPropagation()
    setEditingId(null)
    setEditTitle('')
  }

  const saveTitle = (e, convId) => {
    e.stopPropagation()
    const newTitle = editTitle.trim()
    if (newTitle && newTitle.length > 0) {
      setConversations(prev => prev.map(conv => 
        conv.id === convId 
          ? { ...conv, title: newTitle, updatedAt: new Date().toISOString() }
          : conv
      ))
    }
    setEditingId(null)
    setEditTitle('')
  }

  const handleTitleKeyDown = (e, convId) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      saveTitle(e, convId)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEditing(e)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const handleModeChange = (newMode) => {
    if (newMode === responseMode || isChangingMode) return
    
    setIsChangingMode(true)
    setPendingMode(newMode)
    
    // Randomly pick 1 or 2 seconds for animation duration (50-50 chance)
    const durations = [1000, 2000] // 1s or 2s
    const delay = durations[Math.floor(Math.random() * durations.length)]
    
    setTimeout(() => {
      setResponseMode(newMode)
      setIsChangingMode(false)
      setPendingMode(null)
    }, delay)
  }

  const activeConversation = conversations.find(c => c.id === activeConversationId)
  const sortedConversations = useMemo(() => {
    return [...conversations].sort((a, b) => 
      new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
    )
  }, [conversations])

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6">
      <div className="bg-harvest-gray rounded-xl p-4 sm:p-6 md:p-8 border border-harvest-light-gray">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Crop & Farming Chatbot</h2>
            <p className="text-gray-300 text-xs sm:text-sm">
              Ask crop, soil, weather, or farming questions. Non-farming topics get a gentle reminder.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <label htmlFor="response-mode" className="text-xs text-gray-300 hidden sm:inline">Response Mode:</label>
              <div className="relative flex items-center gap-2">
                <select
                  id="response-mode"
                  value={pendingMode || responseMode}
                  onChange={(e) => handleModeChange(e.target.value)}
                  disabled={isChangingMode}
                  className="bg-harvest-dark border border-harvest-light-gray text-white text-xs px-3 py-2 rounded-lg focus:outline-none focus:border-harvest-green transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="briefly">Briefly</option>
                  <option value="deeply">Deeply</option>
                </select>
                {isChangingMode && (
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <Loader2 size={14} className="animate-spin" />
                    <span className="hidden sm:inline">Switching...</span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-300 bg-harvest-dark border border-harvest-light-gray px-3 py-2 rounded-lg">
              <History size={14} />
              <span className="hidden sm:inline">Answers are scoped to agriculture only</span>
              <span className="sm:hidden">Agriculture only</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4 sm:gap-6 h-[calc(100vh-300px)] sm:h-[calc(100vh-260px)] md:h-[600px] lg:h-[650px]">
          {/* Conversations sidebar */}
          <div className="bg-harvest-dark rounded-lg border border-harvest-light-gray p-3 sm:p-4 flex flex-col h-full overflow-hidden">
            <div className="flex items-center justify-between mb-2 flex-shrink-0">
              <div className="flex items-center gap-2 text-white font-semibold text-sm sm:text-base">
                <MessageSquare size={16} />
                <span className="hidden sm:inline">Conversations</span>
                <span className="sm:hidden">Chats</span>
              </div>
              <button
                onClick={createNewConversation}
                className="text-xs px-2 sm:px-3 py-1.5 rounded-lg bg-harvest-green text-white hover:bg-green-500 transition-colors flex items-center gap-1"
                title="New conversation"
              >
                <Plus size={14} />
                <span className="hidden sm:inline">New</span>
              </button>
            </div>

            {sortedConversations.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">
                No conversations yet. Click "New" to start one.
              </p>
            ) : (
              <div className="space-y-2 flex-1 overflow-y-auto pr-1 -mr-1 scrollbar-thin">
                {sortedConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`border rounded-lg p-2 sm:p-3 cursor-pointer transition-colors ${
                      activeConversationId === conv.id
                        ? 'border-harvest-green bg-harvest-green/10'
                        : 'border-harvest-light-gray bg-harvest-gray hover:border-harvest-green/50'
                    }`}
                    onClick={() => switchConversation(conv.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {editingId === conv.id ? (
                          <div className="flex items-center gap-1 mb-1">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => handleTitleKeyDown(e, conv.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="flex-1 bg-harvest-dark border border-harvest-green rounded px-2 py-1 text-xs sm:text-sm text-white focus:outline-none focus:ring-1 focus:ring-harvest-green"
                              autoFocus
                              maxLength={40}
                            />
                            <button
                              onClick={(e) => saveTitle(e, conv.id)}
                              className="text-green-400 hover:text-green-300 transition-colors flex-shrink-0"
                              title="Save"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={cancelEditing}
                              className="text-gray-400 hover:text-gray-300 transition-colors flex-shrink-0"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <p className="text-white text-xs sm:text-sm font-medium truncate">{conv.title}</p>
                        )}
                        <p className="text-gray-400 text-[10px] sm:text-xs mt-0.5 sm:mt-1">
                          {conv.messages?.length || 0} {conv.messages?.length === 1 ? 'message' : 'messages'}
                        </p>
                        <p className="text-gray-500 text-[10px] mt-0.5 sm:mt-1 hidden sm:block">
                          {(() => {
                            const date = new Date(conv.updatedAt || conv.createdAt)
                            const dateStr = date.toLocaleDateString()
                            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            return `${dateStr} ${timeStr}`
                          })()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {editingId !== conv.id && (
                          <button
                            onClick={(e) => startEditing(e, conv)}
                            className="text-blue-400 hover:text-blue-300 transition-colors"
                            title="Edit title"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteConversation(conv.id)
                        }}
                          className="text-red-400 hover:text-red-500 transition-colors"
                        title="Delete conversation"
                      >
                        <Trash2 size={14} />
                      </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chat area */}
          <div className="bg-harvest-dark rounded-lg border border-harvest-light-gray flex flex-col h-full overflow-hidden">
            {!activeConversationId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
                <MessageSquare className="text-harvest-green mb-4" size={40} />
                <h3 className="text-white text-base sm:text-lg font-semibold mb-2">No Active Conversation</h3>
                <p className="text-gray-400 text-xs sm:text-sm text-center mb-4">
                  Create a new conversation to start chatting about crops and farming.
                </p>
                <button
                  onClick={createNewConversation}
                  className="bg-harvest-green text-white px-4 sm:px-6 py-2 rounded-lg font-medium hover:bg-green-500 transition-colors flex items-center gap-2 text-sm sm:text-base"
                >
                  <Plus size={16} />
                  <span className="hidden sm:inline">New Conversation</span>
                  <span className="sm:hidden">New Chat</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 scrollbar-thin">
                  {messages.length === 0 ? (
                    <div className="text-center text-gray-400 text-sm mt-10">
                      Start a conversation about crops or farming to see replies here.
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[80%] rounded-lg px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm ${
                            msg.role === 'user'
                              ? 'bg-harvest-green text-white'
                              : 'bg-harvest-gray text-gray-100 border border-harvest-light-gray'
                          }`}
                        >
                          {msg.isLoading ? (
                            <div className="flex items-center gap-2">
                              <Loader2 size={16} className="animate-spin" />
                              <span className="text-gray-400">AI is thinking...</span>
                            </div>
                          ) : (
                            <div 
                              className="text-sm leading-relaxed text-gray-100"
                              dangerouslySetInnerHTML={{ 
                                __html: formatChatResponse(msg.text)
                              }}
                            />
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="border-t border-harvest-light-gray p-3 sm:p-4 flex-shrink-0">
                  <div className="flex items-start gap-2 sm:gap-3">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      rows={2}
                      className="flex-1 bg-harvest-gray border border-harvest-light-gray rounded-lg px-2 sm:px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-harvest-green resize-none"
                      placeholder="Ask about crops, soil, irrigation..."
                      disabled={!activeConversationId}
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!input.trim() || isSending || !activeConversationId}
                      className="bg-harvest-green text-white px-3 sm:px-4 py-2 rounded-lg font-medium flex items-center gap-1 sm:gap-2 disabled:opacity-60 disabled:cursor-not-allowed hover:bg-green-500 transition-colors flex-shrink-0"
                    >
                      {isSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-2 hidden sm:block">
                    This helper is limited to crops and farming. Non-farming questions receive a reminder.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatBot
