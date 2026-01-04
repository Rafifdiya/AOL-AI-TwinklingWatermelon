/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'harvest-green': '#10b981',
        'harvest-dark': '#0f172a',
        'harvest-gray': '#1e293b',
        'harvest-light-gray': '#334155',
      },
    },
  },
  plugins: [],
}






