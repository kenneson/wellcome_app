/** Same tokens as Palette in src/shared/constants/theme.ts, so the panel follows the app. */
/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      colors: {
        orange: { DEFAULT: '#FF8C42', deep: '#BD4812', darker: '#9A3A0E', soft: '#FFEFE3' },
        ink: { DEFAULT: '#281914', soft: '#5E4A41' },
        muted: '#7A655B',
        paper: '#FFF8F3',
        surface: '#FFFFFF',
        track: '#F3E7DE',
        line: { DEFAULT: '#EFE3DA', soft: '#F5ECE5' },
        blue: { DEFAULT: '#315E9E', soft: '#EAF0F9' },
        green: { DEFAULT: '#1F6D5D', soft: '#E6F2EF' },
        danger: { DEFAULT: '#B42318', soft: '#FDF0EE', line: '#F3D0CC' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { sheet: '28px' },
      boxShadow: { card: '0 6px 16px rgba(69, 35, 20, 0.08)' },
    },
  },
};
