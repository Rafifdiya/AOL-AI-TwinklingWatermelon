import { useState, useEffect, useRef } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Header from './components/Header'
import Predictor from './components/Predictor'
import MyFields from './components/MyFields'
import ChatBot from './components/ChatBot'
import SignUp from './components/SignUp'
import SignIn from './components/SignIn'

function AppContent() {
  const [activeTab, setActiveTab] = useState('predictor')
  const [authView, setAuthView] = useState('signin') // 'signin' or 'signup'
  const { user, loading } = useAuth()
  const prevUserRef = useRef(user)

  // Reset to Predictor page whenever user signs in or signs up
  useEffect(() => {
    // If user transitions from null to authenticated, reset to predictor
    if (!prevUserRef.current && user) {
      setActiveTab('predictor')
    }
    prevUserRef.current = user
  }, [user])

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-harvest-dark via-harvest-gray to-harvest-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-harvest-green"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-harvest-dark via-harvest-gray to-harvest-dark flex items-center justify-center">
        <div className="w-full flex flex-col items-center">
          <div key={authView} className="w-full flex flex-col items-center animate-fade-in-up">
            {authView === 'signin' ? (
              <SignIn />
            ) : (
              <SignUp />
            )}
          </div>
          <div className="text-center mt-8">
            <button
              onClick={() => setAuthView(authView === 'signin' ? 'signup' : 'signin')}
              className="text-harvest-green hover:text-green-400 text-sm"
            >
              {authView === 'signin' 
                ? "Don't have an account? Sign Up" 
                : "Already have an account? Sign In"}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-harvest-dark via-harvest-gray to-harvest-dark">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="container mx-auto px-4 py-8">
        <div key={activeTab} className="animate-fade-in-up">
          {activeTab === 'predictor' && <Predictor />}
          {activeTab === 'fields' && <MyFields />}
          {activeTab === 'chat' && <ChatBot />}
        </div>
      </main>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}

export default App

