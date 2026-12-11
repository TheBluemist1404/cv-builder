module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace'],
      },
      screens: {
        sm: '480px',
        md: '760px',
        lg: '960px',
        xl: '1300px',
        '2xl': '1536px',
        '3xl': '1872px',
      },
      colors: {
        primary: '#0B2878',
        'primary-light': '#6D7EAE',
        'primary-lighter': '#9AAAD7',
        'primary-darken': '#082060',
        'primary-hover': '#3956A3',
        'primary-white': '#EBF0FD',
        'default-text': '#252641',
        tertiary: '#3D4863',
        disabled: '#6D7EAE',
        ground: '#F6F8FE',
        desk: '#E9EEFB',
        line: '#D5DCEF',
        'line-strong': '#C3CCE6',
        'paper-ring': '#E6EAF6',
        'btn-disabled': '#C9D1E6',
        placeholder: '#6B7591',
        red: { DEFAULT: '#C5372B' },
        green: { DEFAULT: '#0F9D58' },
      },
    },
  },
};
