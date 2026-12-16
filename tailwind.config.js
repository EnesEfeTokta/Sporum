/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#09090b',
          900: '#111116',
          850: '#18181f',
          800: '#202029',
        },
      },
    },
  },
  plugins: [],
};
