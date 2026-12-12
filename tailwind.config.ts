import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0F5FD',
          100: '#E1EDFB',
          200: '#C3DCF7',
          300: '#95C1F1',
          400: '#619FE9',
          500: '#2A78DD',
          600: '#1B5EBF',
          700: '#164B9B',
          800: '#0F2C59',
          900: '#0B1E3D',
          950: '#061124'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
};

export default config;
