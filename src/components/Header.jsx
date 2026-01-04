import { CheckCircle2, LogOut, User, XCircle } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useState, useEffect } from 'react'

// Check if AI API keys are configured
const checkAIAvailability = () => {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY
  return !!geminiKey
}

function Header({ activeTab, setActiveTab }) {
  const { user, logout } = useAuth()
  const [aiAvailable, setAiAvailable] = useState(checkAIAvailability())

  // Re-check AI availability periodically (in case env vars change)
  useEffect(() => {
    setAiAvailable(checkAIAvailability())
    // Check every 30 seconds
    const interval = setInterval(() => {
      setAiAvailable(checkAIAvailability())
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  return (
    <header className="w-full px-3 sm:px-4 md:px-6 py-4 sm:py-6">
      <div className="container mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="flex flex-col">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-0.5 sm:mb-1">Twinkling Watermelon</h1>
            <p className="text-gray-300 text-xs sm:text-sm">Predict crop yields with climate intelligence</p>
        </div>
          <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            onClick={() => setActiveTab('predictor')}
              className={`px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-lg font-medium text-xs sm:text-sm transition-all ${
              activeTab === 'predictor'
                ? 'bg-harvest-green text-white'
                : 'bg-harvest-gray border border-harvest-light-gray text-white hover:bg-harvest-light-gray'
            }`}
          >
            Predictor
          </button>
          <button
            onClick={() => setActiveTab('fields')}
              className={`px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-lg font-medium text-xs sm:text-sm transition-all ${
              activeTab === 'fields'
                ? 'bg-harvest-green text-white'
                : 'bg-harvest-gray border border-harvest-light-gray text-white hover:bg-harvest-light-gray'
            }`}
          >
            My Fields
          </button>
          <button
            onClick={() => setActiveTab('chat')}
              className={`px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-lg font-medium text-xs sm:text-sm transition-all ${
              activeTab === 'chat'
                ? 'bg-harvest-green text-white'
                : 'bg-harvest-gray border border-harvest-light-gray text-white hover:bg-harvest-light-gray'
            }`}
          >
            Chatbot
          </button>
          <button
              className={`px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-lg font-medium flex items-center gap-1 sm:gap-2 text-xs sm:text-sm ${
              aiAvailable
                ? 'bg-harvest-green text-white'
                : 'bg-red-500/20 border border-red-500/50 text-red-400'
            }`}
            title={aiAvailable ? 'AI is ready' : 'AI is offline - No API key configured'}
          >
            {aiAvailable ? (
              <>
                  <CheckCircle2 size={14} className="sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">AI Ready</span>
              </>
            ) : (
              <>
                  <XCircle size={14} className="sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">AI Offline</span>
              </>
            )}
          </button>
            <div className="flex items-center gap-1 sm:gap-2 ml-0 sm:ml-2 pl-0 sm:pl-2 border-l-0 sm:border-l border-harvest-light-gray">
              <User size={14} className="text-gray-400 sm:w-4 sm:h-4" />
              <span className="text-gray-300 text-xs sm:text-sm truncate max-w-[100px] sm:max-w-none">{user?.name || user?.email}</span>
            <button
              onClick={logout}
                className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-medium bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors flex items-center gap-1 sm:gap-2 text-xs sm:text-sm"
              title="Logout"
            >
                <LogOut size={14} className="sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </nav>
        </div>
      </div>
    </header>
  )
}

export default Header

