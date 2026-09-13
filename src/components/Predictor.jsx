import { useState } from 'react'
import { MapPin, Leaf, CloudRain, Save, Thermometer, ChevronDown } from 'lucide-react'
import ImageUpload from './ImageUpload'
import Results from './Results'
import { getPrediction } from '../services/api'
import { saveField } from '../services/fieldsApi'
import { isAnimalFarmingTopic } from '../utils/animalFarmingKeywords'

const SOIL_TYPES = ['Clay', 'Sandy', 'Loam', 'Silt', 'Peat', 'Chalky']
const COMMON_CROPS = [
  'Wheat', 'Corn', 'Rice', 'Soybeans', 'Barley', 'Oats', 'Potatoes',
  'Tomatoes', 'Cotton', 'Sugar Cane', 'Sugar Beet', 'Sunflower', 'Rapeseed'
]

function Predictor() {
  const [formData, setFormData] = useState({
    location: '',
    cropType: '',
    soilType: '',
    rainfall: '',
    temperature: ''
  })
  const [image, setImage] = useState(null)
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [fieldSaved, setFieldSaved] = useState(false)
  const [queued, setQueued] = useState(false)
  const [showCustomCropInput, setShowCustomCropInput] = useState(false)

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
    setError(null)
    setFieldSaved(false)
  }

  const validateForm = () => {
    if (!formData.location.trim()) {
      setError('Please enter a farm location')
      return false
    }
    if (!formData.cropType.trim()) {
      setError('Please select or enter a crop type')
      return false
    }
    if (isAnimalFarmingTopic(formData.cropType)) {
      setError('This app only supports crop farming, not animal or livestock farming. Please enter a crop type (e.g., Wheat, Rice, Corn).')
      return false
    }
    if (!formData.soilType) {
      setError('Please select a soil type')
      return false
    }
    if (!formData.rainfall.trim() || isNaN(parseFloat(formData.rainfall))) {
      setError('Please enter a valid expected rainfall value')
      return false
    }
    if (formData.temperature.trim() && isNaN(parseFloat(formData.temperature))) {
      setError('Please enter a valid temperature value')
      return false
    }
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setResults(null)
    setFieldSaved(false)

    if (!validateForm()) {
      return
    }

    setLoading(true)
    try {
      const prediction = await getPrediction(formData, image)
      setResults(prediction)
      setError(null)
    } catch (err) {
      // Log the full error for debugging
      console.error('AI prediction failed:', err)
      
      // Show the actual error message to the user
      const errorMessage = err.message || 'AI is currently unavailable. Please check your API key configuration.'
      setError(errorMessage)
      
      // Optionally queue the data if it's a temporary API issue
      if (errorMessage.includes('API key') || errorMessage.includes('configured')) {
        // Don't queue if it's a configuration issue
        return
      }
      
      try {
        // Convert image to base64 if present
        let imageUrl = null
        if (image) {
          imageUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result)
            reader.onerror = reject
            reader.readAsDataURL(image)
          })
        }

        // Save field with verificationRequested flag
        await saveField({
          location: formData.location,
          cropType: formData.cropType,
          soilType: formData.soilType,
          rainfall: formData.rainfall,
          temperature: formData.temperature || null,
          expectedYield: null,
          riskLevel: null,
          riskFactors: [],
          tips: [],
          imageUrl: imageUrl,
          verified: false,
          verificationRequested: true
        })

        // Show queue notification
        setQueued(true)
        setTimeout(() => {
          setQueued(false)
        }, 5000)
      } catch (saveErr) {
        console.error('Failed to queue field:', saveErr)
        // Don't override the main error message
      }
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    setFormData({
      location: '',
      cropType: '',
      soilType: '',
      rainfall: '',
      temperature: ''
    })
    setImage(null)
    setResults(null)
    setError(null)
    setQueued(false)
    setSaveSuccess(false)
    setFieldSaved(false)
    setShowCustomCropInput(false)
  }

  const loadExample = () => {
    setFormData({
      location: 'Iowa, USA',
      cropType: 'Corn',
      soilType: 'Loam',
      rainfall: '600',
      temperature: '22'
    })
    setError(null)
  }

  const handleSaveField = async () => {
    if (fieldSaved) {
      return
    }

    // Validate form data
    if (!validateForm()) {
      setError('Please fill in all required fields before saving')
      return
    }

    setSaving(true)
    setSaveSuccess(false)
    setError(null)

    try {
      // Convert image to base64 if present
      let imageUrl = null
      if (image) {
        imageUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(image)
        })
      }

      // Save field - verified if AI results exist, unverified otherwise
      const isVerified = !!results && results.expectedYield
      
      await saveField({
        location: formData.location,
        cropType: formData.cropType,
        soilType: formData.soilType,
        rainfall: formData.rainfall,
        temperature: formData.temperature || null,
        expectedYield: results?.expectedYield || null,
        riskLevel: results?.riskLevel || null,
        riskFactors: results?.riskFactors || [],
        tips: results?.tips || [],
        imageUrl: imageUrl,
        verified: isVerified
      })
      setSaveSuccess(true)
      setFieldSaved(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (err) {
      setError(err.message || 'Failed to save field')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 md:px-6">
      <div className="text-center mb-4 sm:mb-6 md:mb-8">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-2 sm:mb-3">Crop Yield Prediction</h1>
        <p className="text-gray-300 text-sm sm:text-base md:text-lg px-2">
          Enter your farm details and weather conditions to get AI-powered insights on expected yield and risk factors.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Left Panel - Input Form */}
        <div className="bg-harvest-gray rounded-xl p-4 sm:p-5 md:p-6 border border-harvest-light-gray">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Farm Location */}
            <div>
              <label className="flex items-center gap-2 text-white font-medium mb-2 text-sm sm:text-base">
                <MapPin className="text-harvest-green w-4 h-4 sm:w-[18px] sm:h-[18px]" size={16} />
                Farm Location
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                placeholder="e.g., Iowa, USA or enter coordinates"
                className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base placeholder-gray-500 focus:outline-none focus:border-harvest-green transition-colors"
              />
              <p className="text-gray-500 text-xs mt-1">City/region or latitude/longitude format</p>
            </div>

            {/* Crop Type */}
            <div>
              <label className="flex items-center gap-2 text-white font-medium mb-2 text-sm sm:text-base">
                <Leaf className="text-harvest-green w-4 h-4 sm:w-[18px] sm:h-[18px]" size={16} />
                Crop Type
              </label>
              <div className="relative">
                <select
                  name="cropType"
                  value={COMMON_CROPS.includes(formData.cropType) ? formData.cropType : (showCustomCropInput ? 'Other' : (formData.cropType ? 'Other' : ''))}
                  onChange={(e) => {
                    if (e.target.value === 'Other') {
                      setFormData(prev => ({ ...prev, cropType: '' }))
                      setShowCustomCropInput(true)
                    } else {
                      setFormData(prev => ({ ...prev, cropType: e.target.value }))
                      setShowCustomCropInput(false)
                    }
                  }}
                  className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base focus:outline-none focus:border-harvest-green transition-colors appearance-none pr-10"
                  style={{ color: (formData.cropType || showCustomCropInput) ? 'white' : '#9CA3AF' }}
                >
                  <option value="" disabled style={{ color: '#9CA3AF' }}>e.g., Wheat</option>
                  {COMMON_CROPS.map(crop => (
                    <option key={crop} value={crop}>{crop}</option>
                  ))}
                  <option value="Other">Other.. (input manually)</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <div className="border border-harvest-light-gray rounded p-1 bg-harvest-dark">
                    <ChevronDown className="text-white w-4 h-4" size={16} />
                  </div>
                </div>
              </div>
              {showCustomCropInput && (
                <input
                  type="text"
                  name="cropType"
                  value={formData.cropType}
                  onChange={(e) => {
                    handleInputChange(e)
                    if (e.target.value && COMMON_CROPS.includes(e.target.value)) {
                      setShowCustomCropInput(false)
                    }
                  }}
                  placeholder="Enter custom crop type"
                  className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base placeholder-gray-500 focus:outline-none focus:border-harvest-green transition-colors mt-2"
                />
              )}
            </div>

            {/* Soil Type */}
            <div>
              <label className="flex items-center gap-2 text-white font-medium mb-2 text-sm sm:text-base">
                <Leaf className="text-harvest-green w-4 h-4 sm:w-[18px] sm:h-[18px]" size={16} />
                Soil Type
              </label>
              <div className="relative">
                <select
                  name="soilType"
                  value={formData.soilType}
                  onChange={handleInputChange}
                  className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base focus:outline-none focus:border-harvest-green transition-colors appearance-none pr-10"
                  style={{ color: formData.soilType ? 'white' : '#9CA3AF' }}
                >
                  <option value="" disabled style={{ color: '#9CA3AF' }}>e.g., Loam</option>
                  {SOIL_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <div className="border border-harvest-light-gray rounded p-1 bg-harvest-dark">
                    <ChevronDown className="text-white w-4 h-4" size={16} />
                  </div>
                </div>
              </div>
            </div>

            {/* Expected Rainfall */}
            <div>
              <label className="flex items-center gap-2 text-white font-medium mb-2 text-sm sm:text-base">
                <CloudRain className="text-harvest-green w-4 h-4 sm:w-[18px] sm:h-[18px]" size={16} />
                Expected Rainfall (mm)
              </label>
              <input
                type="number"
                name="rainfall"
                value={formData.rainfall}
                onChange={handleInputChange}
                placeholder="e.g., 600"
                className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base placeholder-gray-500 focus:outline-none focus:border-harvest-green transition-colors"
              />
              <p className="text-gray-500 text-xs mt-1">Annual expected rainfall in millimeters</p>
            </div>

            {/* Temperature */}
            <div>
              <label className="flex items-center gap-2 text-white font-medium mb-2 text-sm sm:text-base">
                <Thermometer className="text-harvest-green w-4 h-4 sm:w-[18px] sm:h-[18px]" size={16} />
                Temperature (°C)
              </label>
              <input
                type="number"
                name="temperature"
                value={formData.temperature}
                onChange={handleInputChange}
                placeholder="e.g., 22"
                className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-harvest-dark border border-harvest-light-gray rounded-lg text-white text-sm sm:text-base placeholder-gray-500 focus:outline-none focus:border-harvest-green transition-colors"
              />
              <p className="text-gray-500 text-xs mt-1">Average temperature in Celsius</p>
            </div>

            {/* Image Upload */}
            <ImageUpload onImageChange={setImage} image={image} />

            {/* Error Message */}
            {error && (
              <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {/* Queue Success Notification */}
            {queued && (
              <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg p-4">
                <p className="text-yellow-400 text-sm font-medium">
                  ⚠️ AI is currently unavailable. Your data has been automatically queued in "My Fields" for verification when AI is back online.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2 sm:gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-harvest-green text-white py-2 sm:py-3 px-4 sm:px-6 rounded-lg font-medium text-sm sm:text-base hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Processing...' : 'Get Prediction'}
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-4 sm:px-6 py-2 sm:py-3 bg-harvest-light-gray text-white rounded-lg font-medium text-sm sm:text-base hover:bg-harvest-gray transition-colors"
              >
                Clear
              </button>
            </div>

            {/* Save Field Button (even without results) */}
            <button
              type="button"
              onClick={handleSaveField}
              disabled={saving || loading || fieldSaved}
              className="w-full flex items-center justify-center gap-2 bg-harvest-green/80 text-white py-2 sm:py-3 px-4 sm:px-6 rounded-lg font-medium text-sm sm:text-base hover:bg-harvest-green transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={16} />
              {saving
                ? 'Saving...'
                : fieldSaved
                  ? 'Field Saved'
                  : results?.expectedYield
                    ? 'Save Field (Verified)'
                    : 'Save Field (Unverified)'}
            </button>
            {saveSuccess && !error && (
              <div className="bg-green-500/20 border border-green-500/50 rounded-lg p-3">
                <p className="text-green-400 text-sm text-center">✓ Field saved successfully!</p>
              </div>
            )}

            {/* Example Button */}
            <button
              type="button"
              onClick={loadExample}
              className="w-full text-harvest-green hover:text-green-400 text-sm font-medium"
            >
              Load Example Data
            </button>
          </form>
        </div>

        {/* Right Panel - Results or Placeholder */}
        <div>
          {loading ? (
            <div className="bg-harvest-gray rounded-xl p-8 border border-harvest-light-gray flex flex-col items-center justify-center min-h-[400px]">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-harvest-green mb-4"></div>
              <p className="text-gray-300">Analyzing your data...</p>
            </div>
          ) : results ? (
            <Results
              results={results}
              onClear={handleClear}
              onSave={handleSaveField}
              saving={saving}
              saveSuccess={saveSuccess}
              fieldSaved={fieldSaved}
            />
          ) : (
            <div className="bg-harvest-gray rounded-xl p-4 sm:p-6 md:p-8 border border-harvest-light-gray flex flex-col items-center justify-center min-h-[300px] sm:min-h-[400px]">
              <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 bg-harvest-green/20 rounded-full flex items-center justify-center mb-4 sm:mb-6">
                <Leaf className="text-harvest-green w-8 h-8 sm:w-12 sm:h-12 md:w-[48px] md:h-[48px]" size={32} />
              </div>
              <p className="text-white text-sm sm:text-base md:text-lg text-center px-2">
                Fill in your farm details and submit to see predictions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Predictor

