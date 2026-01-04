import { useState, useEffect } from 'react'
import { Trash2, Eye, X } from 'lucide-react'
import { getFields, deleteField, deleteAllFields, updateField } from '../services/fieldsApi'
import { getPrediction } from '../services/api'

function MyFields() {
  const [fields, setFields] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [verificationLoadingId, setVerificationLoadingId] = useState(null)
  const [selectedField, setSelectedField] = useState(null)

  useEffect(() => {
    loadFields()
  }, [])

  const loadFields = async () => {
    try {
      setLoading(true)
      const data = await getFields()
      setFields(data)
      setError(null)
    } catch (err) {
      setError('Failed to load fields. Make sure the backend server is running.')
      console.error('Error loading fields:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this field?')) {
      return
    }

    try {
      await deleteField(id)
      setFields(fields.filter(f => f.id !== id))
    } catch (err) {
      setError('Failed to delete field')
      console.error('Error deleting field:', err)
    }
  }

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to delete all fields? This action cannot be undone.')) {
      return
    }

    try {
      await deleteAllFields()
      setFields([])
      setError(null)
    } catch (err) {
      setError('Failed to clear all fields')
      console.error('Error clearing all fields:', err)
    }
  }

  const verifyWithAI = async (field) => {
    try {
      setVerificationLoadingId(field.id)
      setError(null)
      
      // Prepare form data from the field
      const formData = {
        location: field.location,
        cropType: field.cropType,
        soilType: field.soilType,
        rainfall: field.rainfall,
        temperature: field.temperature || ''
      }
      
      // Handle image if it exists (base64 data URL)
      let image = null
      if (field.imageUrl && field.imageUrl.startsWith('data:')) {
        // Convert data URL to File object
        try {
          const base64Data = field.imageUrl.split(',')[1]
          const mimeType = field.imageUrl.match(/data:([^;]+);/)?.[1] || 'image/jpeg'
          const byteCharacters = atob(base64Data)
          const byteNumbers = new Array(byteCharacters.length)
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i)
          }
          const byteArray = new Uint8Array(byteNumbers)
          const blob = new Blob([byteArray], { type: mimeType })
          const fileName = 'field-image.' + (mimeType.includes('png') ? 'png' : 'jpg')
          image = new File([blob], fileName, { type: mimeType })
        } catch (e) {
          console.warn('Could not convert image for verification:', e)
        }
      }
      
      // Call AI prediction
      const prediction = await getPrediction(formData, image)
      
      // Update field with AI results
      const updated = await updateField(field.id, {
        expectedYield: prediction.expectedYield,
        riskLevel: prediction.riskLevel,
        riskFactors: prediction.riskFactors || [],
        tips: prediction.tips || [],
        verified: true,
        verificationRequested: false
      })
      
      setFields(fields.map(f => f.id === field.id ? updated : f))
      setError(null)
    } catch (err) {
      setError(`Failed to verify with AI: ${err.message}`)
      console.error('Error verifying field:', err)
    } finally {
      setVerificationLoadingId(null)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-harvest-gray rounded-xl p-12 border border-harvest-light-gray min-h-[500px] flex flex-col items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-harvest-green mb-4"></div>
          <p className="text-gray-300">Loading fields...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-6">
      {/* Detail Modal */}
      {selectedField && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-harvest-gray rounded-xl border border-harvest-light-gray max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-harvest-gray border-b border-harvest-light-gray p-3 sm:p-4 flex items-center justify-between">
              <h3 className="text-lg sm:text-xl font-bold text-white">Field Details</h3>
              <button
                onClick={() => setSelectedField(null)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
              <div>
                <h4 className="text-gray-400 text-sm font-medium mb-2">Location</h4>
                <p className="text-white">{selectedField.location}</p>
              </div>
              <div>
                <h4 className="text-gray-400 text-sm font-medium mb-2">Crop Type</h4>
                <p className="text-white">{selectedField.cropType}</p>
              </div>
              <div>
                <h4 className="text-gray-400 text-sm font-medium mb-2">Soil Type</h4>
                <p className="text-white">{selectedField.soilType}</p>
              </div>
              <div>
                <h4 className="text-gray-400 text-sm font-medium mb-2">Expected Rainfall</h4>
                <p className="text-white">{selectedField.rainfall}mm</p>
              </div>
              {selectedField.temperature && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Average Temperature</h4>
                  <p className="text-white">{selectedField.temperature}°C</p>
                </div>
              )}
              {selectedField.expectedYield && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Expected Yield</h4>
                  <p className="text-2xl font-bold text-harvest-green">{selectedField.expectedYield}</p>
                </div>
              )}
              {selectedField.riskLevel && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Risk Level</h4>
                  <p className={`text-lg font-semibold ${
                    selectedField.riskLevel.toLowerCase() === 'minimal' ? 'text-green-500' :
                    selectedField.riskLevel.toLowerCase() === 'low' ? 'text-lime-400' :
                    selectedField.riskLevel.toLowerCase() === 'medium' ? 'text-yellow-400' :
                    selectedField.riskLevel.toLowerCase() === 'high' ? 'text-orange-500' :
                    selectedField.riskLevel.toLowerCase() === 'critical' ? 'text-red-500' :
                    'text-gray-400'
                  }`}>
                    {selectedField.riskLevel}
                    {selectedField.riskLevel.toLowerCase() === 'critical' ? ' ⚠️' : ''}
                  </p>
                </div>
              )}
              {selectedField.riskFactors && selectedField.riskFactors.length > 0 && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Risk Factors</h4>
                  <ul className="list-disc list-inside text-white space-y-1">
                    {selectedField.riskFactors.map((factor, index) => (
                      <li key={index}>{factor}</li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedField.tips && selectedField.tips.length > 0 && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Actionable Tips</h4>
                  <ol className="list-decimal list-inside text-white space-y-2">
                    {selectedField.tips.map((tip, index) => (
                      <li key={index}>{tip}</li>
                    ))}
                  </ol>
                </div>
              )}
              {selectedField.imageUrl && (
                <div>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">Field Image</h4>
                  <img src={selectedField.imageUrl} alt="Field" className="rounded-lg max-w-full" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <div className="bg-harvest-gray rounded-xl p-4 sm:p-6 md:p-8 lg:p-12 border border-harvest-light-gray min-h-[400px] sm:min-h-[500px]">
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
            <p className="text-red-400 text-xs sm:text-sm">{error}</p>
          </div>
        )}
        {fields.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] sm:min-h-[400px]">
            <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 bg-harvest-green/20 rounded-full flex items-center justify-center mb-4 sm:mb-6">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-harvest-green rounded-full flex items-center justify-center">
                <span className="text-white text-xl sm:text-2xl md:text-3xl font-bold">!</span>
              </div>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 sm:mb-3">No Fields Yet</h2>
            <p className="text-gray-300 text-center text-sm sm:text-base max-w-md px-2">
              Run predictions in the Predictor and save them to track your fields over time.
            </p>
          </div>
        ) : (
          <div className="w-full">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0 mb-4 sm:mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white">My Saved Fields</h2>
              <div className="flex gap-2 sm:gap-3">
                <button
                  onClick={handleClearAll}
                  className="text-red-400 hover:text-red-500 text-sm font-medium px-3 py-1.5 border border-red-400/50 hover:border-red-500 rounded-lg transition-colors"
                >
                  Clear All
                </button>
                <button
                  onClick={loadFields}
                  className="text-harvest-green hover:text-green-400 text-sm font-medium"
                >
                  Refresh
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {fields.map((field) => (
                <div key={field.id} className="bg-harvest-dark rounded-lg p-3 sm:p-4 border border-harvest-light-gray relative">
                  <button
                    onClick={() => handleDelete(field.id)}
                    className="absolute top-2 right-2 text-red-400 hover:text-red-500 transition-colors"
                    title="Delete field"
                  >
                    <Trash2 size={18} />
                  </button>
                  {/* Verification Status & Action */}
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <div className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      field.verified
                        ? 'bg-green-500/20 border border-green-500/50 text-green-400'
                        : field.verificationRequested
                          ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-300'
                          : 'bg-red-500/20 border border-red-500/50 text-red-400'
                    }`}>
                      {field.verified
                        ? '✓ Verified by AI'
                        : field.verificationRequested
                          ? '⏳ Waiting for AI verification'
                          : '⚠ Not verified by AI yet'}
                    </div>

                    {!field.verified && (
                      <button
                        onClick={() => verifyWithAI(field)}
                        disabled={verificationLoadingId === field.id}
                        className={`text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
                          verificationLoadingId === field.id
                            ? 'border-harvest-light-gray text-gray-400 cursor-not-allowed'
                            : 'border-harvest-green text-harvest-green hover:text-green-400 hover:border-green-400'
                        }`}
                        title="Verify this field with AI now"
                      >
                        {verificationLoadingId === field.id ? 'Verifying...' : 'Verify with AI'}
                      </button>
                    )}
                    {field.verified && (
                      <button
                        onClick={() => setSelectedField(field)}
                        className="text-xs font-semibold px-3 py-2 rounded-lg border border-harvest-green text-harvest-green hover:text-green-400 hover:border-green-400 transition-colors flex items-center gap-1"
                        title="View detailed results"
                      >
                        <Eye size={14} />
                        View Details
                      </button>
                    )}
                  </div>

                  <h3 className="text-white font-medium mb-2 pr-8">{field.cropType} - {field.location}</h3>
                  <p className="text-gray-400 text-sm mb-1">Soil: {field.soilType}</p>
                  <p className="text-gray-400 text-sm mb-1">Rainfall: {field.rainfall}mm</p>
                  {field.temperature && (
                    <p className="text-gray-400 text-sm mb-1">Temp: {field.temperature}°C</p>
                  )}
                  {field.expectedYield ? (
                    <p className="text-harvest-green font-semibold mt-2">Yield: {field.expectedYield}</p>
                  ) : (
                    <p className="text-gray-500 text-sm mt-2 italic">No yield prediction yet</p>
                  )}
                  {field.riskLevel && (
                    <p className={`text-sm mt-2 font-medium ${
                      field.riskLevel.toLowerCase() === 'minimal' ? 'text-green-500' :
                      field.riskLevel.toLowerCase() === 'low' ? 'text-lime-400' :
                      field.riskLevel.toLowerCase() === 'medium' ? 'text-yellow-400' :
                      field.riskLevel.toLowerCase() === 'high' ? 'text-orange-500' :
                      field.riskLevel.toLowerCase() === 'critical' ? 'text-red-500' :
                      'text-gray-400'
                    }`}>
                      Risk: {field.riskLevel}
                      {field.riskLevel.toLowerCase() === 'critical' ? ' ⚠️' : ''}
                    </p>
                  )}
                  {field.createdAt && (
                    <p className="text-gray-500 text-xs mt-2">
                      Saved: {new Date(field.createdAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default MyFields

