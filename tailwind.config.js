/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        'bg-primary': '#1A1B1E',
        'bg-secondary': '#25262B',
        'bg-sidebar': '#1F2023',
        'bg-card': '#2C2E33',
        'bg-hover': '#373A40',
        'bg-input': '#25262B',
        'border': '#373A40',
        'border-light': '#4A4D55',
        'text-primary': '#CED4DA',
        'text-secondary': '#909296',
        'text-muted': '#5C5F66',
        'accent': '#845EF7',
        'accent-hover': '#7950F2',
        'accent-light': '#B197FC',
        'success': '#76C893',
        'success-bg': 'rgba(118, 200, 147, 0.1)',
        'danger': '#FF8787',
        'danger-bg': 'rgba(255, 135, 135, 0.1)',
        'warning': '#FFD43B',
        'warning-bg': 'rgba(255, 212, 59, 0.1)',
        'info': '#339AF0',
        'info-bg': 'rgba(51, 154, 240, 0.1)',
      },
    },
  },
  plugins: [],
}
