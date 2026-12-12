/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#f1f8f3',
          100: '#dcefe1',
          200: '#badec4',
          300: '#8cc59e',
          400: '#58a673',
          500: '#358954',
          600: '#256d40',
          700: '#1f5735',
          800: '#1b462c',
          900: '#173a26',
        },
        earth: {
          50: '#faf8f5',
          100: '#f3efe8',
          200: '#e5ddd0',
          300: '#d3c5b0',
          500: '#9e8565',
          700: '#6e5a42',
          900: '#3f3326',
        },
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(23, 58, 38, 0.12)',
        card: '0 4px 20px -4px rgba(23, 58, 38, 0.08)',
      },
    },
  },
  plugins: [],
};
