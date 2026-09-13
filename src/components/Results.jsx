import { CheckCircle2, AlertTriangle, XCircle, AlertOctagon, ShieldCheck, Save, Info } from 'lucide-react'

function Results({ results, onClear, onSave, saving, saveSuccess, fieldSaved }) {
  const getRiskColor = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case 'minimal':
        return 'text-green-500'
      case 'low':
        return 'text-lime-400'
      case 'medium':
        return 'text-yellow-400'
      case 'high':
        return 'text-orange-500'
      case 'critical':
        return 'text-red-500'
      default:
        return 'text-gray-400'
    }
  }

  const getRiskIcon = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case 'minimal':
        return <ShieldCheck className="text-green-500" size={24} />
      case 'low':
        return <CheckCircle2 className="text-lime-400" size={24} />
      case 'medium':
        return <AlertTriangle className="text-yellow-400" size={24} />
      case 'high':
        return <XCircle className="text-orange-500" size={24} />
      case 'critical':
        return <AlertOctagon className="text-red-500" size={24} />
      default:
        return null
    }
  }

  const getRiskBgColor = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case 'minimal':
        return 'bg-green-500/20 border-green-500/50'
      case 'low':
        return 'bg-lime-500/20 border-lime-500/50'
      case 'medium':
        return 'bg-yellow-500/20 border-yellow-500/50'
      case 'high':
        return 'bg-orange-500/20 border-orange-500/50'
      case 'critical':
        return 'bg-red-500/20 border-red-500/50'
      default:
        return 'bg-gray-500/20 border-gray-500/50'
    }
  }

  return (
    <div className="bg-harvest-gray rounded-xl p-4 sm:p-6 md:p-8 border border-harvest-light-gray">
      <div className="mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-white mb-3 sm:mb-4">Prediction Results</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          {onSave && (
            <button
              onClick={onSave}
              disabled={saving || fieldSaved}
              className="flex items-center justify-center gap-2 bg-harvest-green text-white px-3 sm:px-4 py-2 rounded-lg font-medium text-sm sm:text-base hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={16} />
              {saving ? 'Saving...' : fieldSaved ? 'Saved' : 'Save Field'}
            </button>
          )}
          {saveSuccess && (
            <span className="text-green-400 text-xs sm:text-sm font-medium">✓ Saved successfully!</span>
          )}
          <button
            onClick={onClear}
            className="text-harvest-green hover:text-green-400 text-xs sm:text-sm font-medium"
          >
            Clear Results
          </button>
        </div>
      </div>

      {/* Image Usage Note */}
      {results.imageUsed === false && (
        <div className="mb-4 sm:mb-6 bg-yellow-500/20 border border-yellow-500/50 rounded-lg p-3 sm:p-4">
          <div className="flex items-start gap-2 sm:gap-3">
            <Info className="text-yellow-400 flex-shrink-0 mt-0.5" size={18} />
            <div>
              <p className="text-yellow-300 text-xs sm:text-sm font-medium mb-1">Image Not Used</p>
              <p className="text-yellow-200/80 text-xs sm:text-sm">
                The uploaded image was not used in the prediction because it does not appear to be related to agriculture, farming, crops, or fields. The prediction is based solely on the farm data you provided (location, crop type, soil type, and rainfall).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expected Yield - Display exact AI output */}
      <div className="mb-4 sm:mb-6">
        <h3 className="text-gray-400 text-xs sm:text-sm font-medium mb-2">Expected Yield</h3>
        <p className="text-2xl sm:text-3xl md:text-4xl font-bold text-white break-words">{results.expectedYield || 'N/A'}</p>
      </div>

      {/* Risk Level - Display exact AI output */}
      <div className={`mb-4 sm:mb-6 p-3 sm:p-4 rounded-lg border ${getRiskBgColor(results.riskLevel)}`}>
        <div className="flex items-center gap-2 sm:gap-3 mb-2">
          {getRiskIcon(results.riskLevel)}
          <h3 className="text-white font-medium text-sm sm:text-base">Risk Level</h3>
        </div>
        <p className={`text-lg sm:text-xl font-semibold ${getRiskColor(results.riskLevel)}`}>
          {results.riskLevel || 'N/A'}
          {results.riskLevel?.toLowerCase() === 'critical' ? ' ⚠️' : ''}
        </p>
        {results.riskFactors && results.riskFactors.length > 0 && (
          <div className="mt-3">
            <p className="text-gray-300 text-sm mb-1">Risk Factors:</p>
            <ul className="list-disc list-inside text-gray-400 text-sm">
              {results.riskFactors.map((factor, index) => (
                <li key={index}>{factor}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Tips */}
      {results.tips && results.tips.length > 0 && (
        <div>
          <h3 className="text-white font-medium text-sm sm:text-base mb-2 sm:mb-3">Actionable Tips to Improve Yield</h3>
          <ol className="space-y-2">
            {results.tips.map((tip, index) => (
              <li key={index} className="flex gap-2 sm:gap-3">
                <span className="text-harvest-green font-bold text-sm sm:text-base flex-shrink-0">{index + 1}.</span>
                <span className="text-gray-300 text-xs sm:text-sm md:text-base">{tip}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

export default Results

