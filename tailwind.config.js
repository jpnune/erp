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
        'bg-primary': '#0F0F14',
        'bg-secondary': '#1A1A24',
        'bg-sidebar': '#13131C',
        'bg-card': '#1E1E2E',
        'bg-hover': '#252535',
        'bg-input': '#16161F',
        'border': '#2D2D3D',
        'border-light': '#3D3D50',
        'text-primary': '#F1F1F5',
        'text-secondary': '#8B8BA7',
        'text-muted': '#5C5C72',
        'accent': '#7C3AED',
        'accent-hover': '#6D28D9',
        'accent-light': '#A78BFA',
        'success': '#10B981',
        'success-bg': 'rgba(16, 185, 129, 0.1)',
        'danger': '#EF4444',
        'danger-bg': 'rgba(239, 68, 68, 0.1)',
        'warning': '#F59E0B',
        'warning-bg': 'rgba(245, 158, 11, 0.1)',
        'info': '#3B82F6',
        'info-bg': 'rgba(59, 130, 246, 0.1)',
      },
    },
  },
  plugins: [],
}
