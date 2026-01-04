# Demo Datasets for 5 Risk Levels - Indonesia

Use these example datasets to demonstrate all 5 risk levels in your application.

## 🌟 1. MINIMAL RISK (Excellent/Perfect Conditions)

**Perfect conditions with minimal risk factors**

```
Location: Jakarta, Indonesia
Crop Type: Rice
Soil Type: Clay
Expected Rainfall: 750mm
Temperature: 24°C
```

**Why Minimal Risk:**
- Rainfall: 750mm (within 600-900mm sweet spot)
- Temperature: 24°C (optimal 20-28°C range)
- Soil: Clay (perfect match for Rice)
- All conditions are excellent

---

## ✅ 2. LOW RISK (Good/Optimal Conditions)

**Good conditions with minimal risk factors**

```
Location: Bandung, Indonesia
Crop Type: Rice
Soil Type: Loam
Expected Rainfall: 850mm
Temperature: 22°C
```

**Why Low Risk:**
- Rainfall: 850mm (within 500-1000mm optimal range)
- Temperature: 22°C (within 15-30°C good range)
- Soil: Loam (good for Rice)
- Conditions are good but not perfect

---

## ⚠️ 3. MEDIUM RISK (Moderate Conditions)

**Moderate conditions with some risk factors**

```
Location: Surabaya, Indonesia
Crop Type: Corn
Soil Type: Sandy
Expected Rainfall: 1100mm
Temperature: 28°C
```

**Why Medium Risk:**
- Rainfall: 1100mm (borderline high, within 1000-1200mm moderate range)
- Temperature: 28°C (acceptable but near upper limit)
- Soil: Sandy (suboptimal for Corn, but manageable)
- Conditions are moderate - not clearly optimal, not clearly high risk

**Alternative Medium Risk Example:**
```
Location: Yogyakarta, Indonesia
Crop Type: Rice
Soil Type: Silt
Expected Rainfall: 450mm
Temperature: 25°C
```

**Why Medium Risk:**
- Rainfall: 450mm (within 300-500mm moderate range, below optimal)
- Temperature: 25°C (good)
- Soil: Silt (acceptable for Rice)
- Conditions are moderate - below optimal but not extreme

---

## 🔴 4. HIGH RISK (Very Poor Conditions)

**Very poor conditions with significant risk factors**

```
Location: Sumatra, Indonesia
Crop Type: Rice
Soil Type: Sandy
Expected Rainfall: 250mm
Temperature: 32°C
```

**Why High Risk:**
- Rainfall: 250mm (<300mm = drought conditions)
- Temperature: 32°C (high, but not extreme)
- Soil: Sandy (poor for Rice)
- Multiple risk factors present

**Alternative High Risk Example:**
```
Location: Kalimantan, Indonesia
Crop Type: Corn
Soil Type: Peat
Expected Rainfall: 1800mm
Temperature: 26°C
```

**Why High Risk:**
- Rainfall: 1800mm (>1200mm = flood risk)
- Temperature: 26°C (acceptable)
- Soil: Peat (challenging for Corn)
- Excessive rainfall poses flood risk

---

## 🚨 5. CRITICAL RISK (Extreme/Catastrophic Conditions)

**Extreme conditions that pose severe threat**

```
Location: East Java, Indonesia
Crop Type: Rice
Soil Type: Sandy
Expected Rainfall: 150mm
Temperature: 38°C
```

**Why Critical Risk:**
- Rainfall: 150mm (<200mm = severe drought)
- Temperature: 38°C (>35°C = extreme heat)
- Soil: Sandy (poor for Rice)
- Multiple extreme conditions = catastrophic

**Alternative Critical Risk Example:**
```
Location: Papua, Indonesia
Crop Type: Corn
Soil Type: Chalky
Expected Rainfall: 2500mm
Temperature: 22°C
```

**Why Critical Risk:**
- Rainfall: 2500mm (>1500mm = severe flood risk)
- Temperature: 22°C (acceptable)
- Soil: Chalky (very poor for Corn)
- Excessive rainfall = severe flood risk

**Another Critical Risk Example:**
```
Location: Aceh, Indonesia
Crop Type: Rice
Soil Type: Sandy
Expected Rainfall: 180mm
Temperature: -2°C
```

**Why Critical Risk:**
- Rainfall: 180mm (<200mm = severe drought)
- Temperature: -2°C (<0°C = extreme cold, unlikely in Indonesia but for demo)
- Soil: Sandy (poor for Rice)
- Extreme temperature = critical condition

---

## 📊 Quick Reference Table

| Risk Level | Rainfall Range | Temperature Range | Soil Type | Example Location |
|------------|---------------|-------------------|-----------|------------------|
| **Minimal** | 600-900mm | 20-28°C | Perfect match (Clay for Rice) | Jakarta |
| **Low** | 500-1000mm | 15-30°C | Good match (Loam) | Bandung |
| **Medium** | 300-500mm or 1000-1200mm | 15-30°C | Acceptable | Surabaya/Yogyakarta |
| **High** | <300mm or >1200mm | >35°C or <5°C | Poor match | Sumatra/Kalimantan |
| **Critical** | <200mm or >1500mm | >40°C or <0°C | Very poor | East Java/Papua |

---

## 🎯 Tips for Demo

1. **Start with Minimal Risk** - Show the best-case scenario first
2. **Progress through levels** - Go from Minimal → Low → Medium → High → Critical
3. **Explain the differences** - Point out what makes each level different
4. **Show risk factors** - Each level will have different risk factors and tips
5. **Highlight validation** - The system automatically validates and corrects risk levels based on actual conditions

---

## 🔧 Testing Notes

- The system will automatically validate and correct risk levels based on the input values
- If you enter optimal conditions but AI returns Medium, the system will upgrade it to Low/Minimal
- If you enter extreme conditions but AI returns High, the system will upgrade it to Critical
- The validation function ensures consistency regardless of AI interpretation







