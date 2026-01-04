import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import fs from 'fs/promises'

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const app = express()
const PORT = process.env.PORT || 5001
const DATA_FILE = join(__dirname, 'data', 'fields.json')
const USERS_FILE = join(__dirname, 'data', 'users.json')

// Middleware
app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Ensure data directory exists
async function ensureDataDir() {
  const dataDir = join(__dirname, 'data')
  try {
    await fs.access(dataDir)
  } catch {
    await fs.mkdir(dataDir, { recursive: true })
  }
  // Initialize empty arrays if files don't exist
  try {
    await fs.access(DATA_FILE)
  } catch {
    await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2))
  }
  try {
    await fs.access(USERS_FILE)
  } catch {
    await fs.writeFile(USERS_FILE, JSON.stringify([], null, 2))
  }
}

// Read users from file
async function readUsers() {
  try {
    const data = await fs.readFile(USERS_FILE, 'utf-8')
    return JSON.parse(data)
  } catch (error) {
    return []
  }
}

// Write users to file
async function writeUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2))
}

// Read fields from file
async function readFields() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8')
    return JSON.parse(data)
  } catch (error) {
    return []
  }
}

// Write fields to file
async function writeFields(fields) {
  await fs.writeFile(DATA_FILE, JSON.stringify(fields, null, 2))
}

// Middleware to check authentication (simple token check)
const authenticate = async (req, res, next) => {
  const userId = req.headers['x-user-id']
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }
  req.userId = userId
  next()
}

// Routes

// Authentication Routes

// Sign up
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    const users = await readUsers()
    
    // Check if user already exists
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'User with this email already exists' })
    }

    // Simple password storage (in production, use bcrypt)
    const newUser = {
      id: Date.now().toString(),
      email,
      password, // In production, hash this
      name: name || email.split('@')[0],
      createdAt: new Date().toISOString()
    }

    users.push(newUser)
    await writeUsers(users)

    res.status(201).json({ 
      message: 'User created successfully',
      user: { id: newUser.id, email: newUser.email, name: newUser.name }
    })
  } catch (error) {
    console.error('Error creating user:', error)
    res.status(500).json({ error: 'Failed to create user' })
  }
})

// Sign in
app.post('/api/auth/signin', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    const users = await readUsers()
    const user = users.find(u => u.email === email && u.password === password)

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password. Please sign up first.' })
    }

    res.json({ 
      message: 'Sign in successful',
      user: { id: user.id, email: user.email, name: user.name }
    })
  } catch (error) {
    console.error('Error signing in:', error)
    res.status(500).json({ error: 'Failed to sign in' })
  }
})

// Get all fields (filtered by user)
app.get('/api/fields', authenticate, async (req, res) => {
  try {
    const fields = await readFields()
    const userFields = fields.filter(f => f.userId === req.userId)
    res.json(userFields)
  } catch (error) {
    console.error('Error reading fields:', error)
    res.status(500).json({ error: 'Failed to retrieve fields' })
  }
})

// Get a single field by ID
app.get('/api/fields/:id', authenticate, async (req, res) => {
  try {
    const fields = await readFields()
    const field = fields.find(f => f.id === req.params.id && f.userId === req.userId)
    if (!field) {
      return res.status(404).json({ error: 'Field not found' })
    }
    res.json(field)
  } catch (error) {
    console.error('Error reading field:', error)
    res.status(500).json({ error: 'Failed to retrieve field' })
  }
})

// Create a new field
app.post('/api/fields', authenticate, async (req, res) => {
  try {
    const { location, cropType, soilType, rainfall, expectedYield, riskLevel, riskFactors, tips, imageUrl, verified, verificationRequested } = req.body

    // Validate required fields
    if (!location || !cropType || !soilType || !rainfall) {
      return res.status(400).json({ error: 'Missing required fields' })
    }

    const fields = await readFields()
    const newField = {
      id: Date.now().toString(),
      userId: req.userId,
      location,
      cropType,
      soilType,
      rainfall,
      expectedYield: expectedYield || null,
      riskLevel: riskLevel || null,
      riskFactors: riskFactors || [],
      tips: tips || [],
      imageUrl: imageUrl || null,
      verified: verified !== undefined ? verified : (expectedYield ? true : false), // Verified if AI results exist
      verificationRequested: verificationRequested ?? false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    fields.push(newField)
    await writeFields(fields)

    res.status(201).json(newField)
  } catch (error) {
    console.error('Error creating field:', error)
    res.status(500).json({ error: 'Failed to create field' })
  }
})

// Update a field
app.put('/api/fields/:id', authenticate, async (req, res) => {
  try {
    const fields = await readFields()
    const index = fields.findIndex(f => f.id === req.params.id && f.userId === req.userId)

    if (index === -1) {
      return res.status(404).json({ error: 'Field not found' })
    }

    const updatedField = {
      ...fields[index],
      ...req.body,
      id: fields[index].id, // Preserve ID
      userId: fields[index].userId, // Preserve userId
      updatedAt: new Date().toISOString()
    }

    fields[index] = updatedField
    await writeFields(fields)

    res.json(updatedField)
  } catch (error) {
    console.error('Error updating field:', error)
    res.status(500).json({ error: 'Failed to update field' })
  }
})

// Delete all fields for the authenticated user
app.delete('/api/fields', authenticate, async (req, res) => {
  try {
    const fields = await readFields()
    const filteredFields = fields.filter(f => f.userId !== req.userId)
    await writeFields(filteredFields)
    res.json({ message: 'All fields deleted successfully' })
  } catch (error) {
    console.error('Error deleting all fields:', error)
    res.status(500).json({ error: 'Failed to delete all fields' })
  }
})

// Delete a field
app.delete('/api/fields/:id', authenticate, async (req, res) => {
  try {
    const fields = await readFields()
    const field = fields.find(f => f.id === req.params.id && f.userId === req.userId)
    
    if (!field) {
      return res.status(404).json({ error: 'Field not found' })
    }

    const filteredFields = fields.filter(f => f.id !== req.params.id)
    await writeFields(filteredFields)
    res.json({ message: 'Field deleted successfully' })
  } catch (error) {
    console.error('Error deleting field:', error)
    res.status(500).json({ error: 'Failed to delete field' })
  }
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Twinkling Watermelon API is running' })
})

// Initialize data directory and start server
ensureDataDir().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`)
  })
})

