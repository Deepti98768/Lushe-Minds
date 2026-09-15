/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#3D3B4B',
        mist: '#8C8A9A',
        cream: { base: '#FFF5E1', deep: '#F7E7C0', wash: '#FFFAEC', border: '#F0DFB7' },
        mint: { base: '#CDEAC0', deep: '#A8D89A', wash: '#E8F5E2', border: '#B7DEA9' },
        blush: { base: '#FADADD', deep: '#F4BEC3', wash: '#FCECEE', border: '#F1C7CC' },
        lavender: { base: '#E6E0F8', deep: '#CBBFF0', wash: '#F1ECFB', border: '#D6CDF3' },
        peach: { base: '#FFDAB9', deep: '#FFC493', wash: '#FFEBD8', border: '#F7C7A0' },
        sky: { base: '#CDE7F0', deep: '#A7D3E1', wash: '#E4F1F6', border: '#B7DBE6' },
        butter: { base: '#FFF3B0', deep: '#FCE682', wash: '#FFFAD8', border: '#F5DE84' },
        rose: { base: '#F7CAC9', deep: '#EDA9A7', wash: '#FBE1E0', border: '#EDB4B2' },
        sage: { base: '#C7E3C0', deep: '#A6CF9C', wash: '#E3F1DF', border: '#B0D3A6' },
        lilac: { base: '#D6C6E1', deep: '#B9A4CB', wash: '#EBE2F1', border: '#C2B0D2' },
        apricot: { base: '#FCD5B4', deep: '#F5B98A', wash: '#FDE7D3', border: '#EEBF97' },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'serif'],
        body: ['Nunito', 'sans-serif'],
      },
      borderRadius: { card: '22px', pill: '999px' },
    },
  },
  plugins: [],
};
