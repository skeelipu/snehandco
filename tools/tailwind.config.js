/** Sneh & Co. design tokens, extracted from the Stitch export. Only needed if you change the design. */
const forms = require('@tailwindcss/forms');
const containerQueries = require('@tailwindcss/container-queries');
const config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'ivory': '#F8F5EF',
        'beige': '#E9DFD2',
        'surface-subtle': '#F3F0EA',
        'terracotta': '#B77B65',
        'on-terracotta': '#1C1A18',
        'charcoal': '#292724',
        'on-charcoal': '#F8F5EF',
        'sage': '#A6AD97',
        'on-sage': '#171E0F',
        'muted': '#5F5E5A',
        'hairline': '#C9C6C1',
        'error': '#BA1A1A',
        'on-error': '#FFFFFF',
      },
      borderRadius: {
        'none': '0px',
        'DEFAULT': '2px',
        'sm': '2px',
        'full': '9999px',
      },
      spacing: {
        'xs': '4px',
        'sm': '8px',
        'md': '16px',
        'lg': '24px',
        'xl': '32px',
        '2xl': '48px',
        '3xl': '64px',
        'section': '96px',
      },
      fontFamily: {
        'display': ['"Cormorant Garamond"', 'sans-serif'],
        'headline': ['"Cormorant Garamond"', 'sans-serif'],
        'body': ['"DM Sans"', 'sans-serif'],
        'label': ['"DM Sans"', 'sans-serif'],
        'annotation': ['"Caveat"', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['72px', { lineHeight: '74px', letterSpacing: '-1.5px', fontWeight: '300' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.5px', fontWeight: '300' }],
        'display-lg': ['56px', { lineHeight: '60px', letterSpacing: '-1px', fontWeight: '300' }],
        'display-lg-mobile': ['30px', { lineHeight: '34px', letterSpacing: '-0.5px', fontWeight: '300' }],
        'headline-lg': ['40px', { lineHeight: '46px', letterSpacing: '-0.5px', fontWeight: '400' }],
        'headline-lg-mobile': ['26px', { lineHeight: '32px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'headline-md': ['28px', { lineHeight: '34px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'headline-sm': ['22px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-lg': ['19px', { lineHeight: '30px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['17px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['12px', { lineHeight: '16px', letterSpacing: '1.5px', fontWeight: '500' }],
        'label-md': ['11px', { lineHeight: '15px', letterSpacing: '1.8px', fontWeight: '500' }],
        'label-sm': ['10px', { lineHeight: '14px', letterSpacing: '1.5px', fontWeight: '500' }],
        'annotation': ['20px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
      },
      transitionDuration: {
        'state-change': '150ms',
        'surface-enter': '250ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
};
config.content = ['../*.html', '../assets/js/*.js'];
config.plugins = [forms, containerQueries];
module.exports = config;
