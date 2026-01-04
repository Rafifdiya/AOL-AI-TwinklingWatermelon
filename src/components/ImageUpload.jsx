import { useState, useRef, useEffect } from 'react'
import { Upload, X } from 'lucide-react'

function ImageUpload({ onImageChange, image }) {
  const [preview, setPreview] = useState(null)
  const fileInputRef = useRef(null)

  // Sync preview with image prop (clear preview when image is cleared externally)
  useEffect(() => {
    if (!image) {
      // Clear preview and file input when image is cleared from parent
      setPreview(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } else if (image instanceof File) {
      // If image is a File object, create preview (in case it was set externally)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result)
      }
      reader.readAsDataURL(image)
    }
  }, [image])

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      // Validate file type
      if (!file.type.match('image/(jpeg|jpg|png)')) {
        alert('Please upload a JPG or PNG image')
        // Clear the input
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        return
      }
      
      // Validate file size (5MB max)
      if (file.size > 5 * 1024 * 1024) {
        alert('Image size must be less than 5MB')
        // Clear the input
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        return
      }

      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result)
        onImageChange(file)
      }
      reader.onerror = () => {
        alert('Error reading image file')
        setPreview(null)
        onImageChange(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      }
      reader.readAsDataURL(file)
    } else {
      // No file selected, clear everything
      setPreview(null)
      onImageChange(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleRemove = () => {
    setPreview(null)
    onImageChange(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="mb-6">
      <label className="block text-white text-sm font-medium mb-2">
        Field/Crop Photo (Optional)
      </label>
      {preview ? (
        <div className="relative">
          <img
            src={preview}
            alt="Preview"
            className="w-full h-48 object-cover rounded-lg border border-harvest-light-gray"
          />
          <button
            onClick={handleRemove}
            className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-harvest-light-gray rounded-lg p-8 text-center cursor-pointer hover:border-harvest-green transition-colors"
        >
          <Upload className="mx-auto mb-2 text-harvest-green" size={32} />
          <p className="text-gray-300 text-sm">Click to upload or drag and drop</p>
          <p className="text-gray-500 text-xs mt-1">JPG, PNG (max 5MB)</p>
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  )
}

export default ImageUpload






