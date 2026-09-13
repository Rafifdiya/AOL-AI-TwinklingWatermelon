// Keywords indicating animal/livestock farming, which this app does not support (crop yields only)
export const animalFarmingKeywords = [
  'livestock', 'cattle', 'cow', 'cows', 'calf', 'calves', 'bull', 'bulls',
  'pig', 'pigs', 'hog', 'hogs', 'swine', 'goat', 'goats', 'sheep', 'lamb', 'lambs',
  'chicken', 'chickens', 'poultry', 'hen', 'hens', 'rooster', 'roosters',
  'duck', 'ducks', 'turkey', 'turkeys', 'goose', 'geese', 'rabbit', 'rabbits',
  'horse', 'horses', 'buffalo', 'bison', 'llama', 'llamas', 'alpaca', 'alpacas',
  'bee', 'bees', 'beekeeping', 'apiary', 'fish farming', 'aquaculture',
  'shrimp farming', 'dairy', 'beef', 'pork', 'poultry farming',
  'animal husbandry', 'livestock farming', 'animal farming'
]

export function isAnimalFarmingTopic(text) {
  if (!text) return false
  const lower = text.toLowerCase()
  return animalFarmingKeywords.some(keyword => {
    const regex = new RegExp(`\\b${keyword}\\b`, 'i')
    return regex.test(lower)
  })
}
