/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Varela Round"', 'system-ui', 'sans-serif'],
        sans: ['"Nunito Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        clinic: {
          bg: '#F4FAF9',
          surface: '#FFFFFF',
          tint: '#F0FDFA',
          border: '#D3EAE6',
          borderStrong: '#99D5CB',
          primary: '#0F766E',
          primaryHover: '#115E59',
          ring: '#0D9488',
          ink: '#134E4A',
          muted: '#475569',
          accent: '#C2410C',
          danger: '#B91C1C',
        },
      },
    },
  },
  plugins: [],
};
