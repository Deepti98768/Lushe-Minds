/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFFAF5',
        navy: '#1F2E4A',
        lavender: '#D6C8F2',
        butter: '#FFE8B8',
        mint: '#C8EBD3',
        sky: '#C6DAF2',
        blush: '#F6C8D0',
        coral: '#FFC8A2',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'serif'],
        body: ['Nunito', 'sans-serif'],
      },
      borderRadius: {
        card: '1.25rem',
      },
    },
  },
  plugins: [],
};
