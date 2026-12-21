module.exports = {
      content: ["./career-guidance/index.html","./assets/js/guidance-kit.js"],
      theme: {
        extend: {
          colors: {
            scholyn: {
              bg: '#F3F7FC',
              ink: '#10244A',
              navy: '#0F2147',
              royal: '#1D4ED8',
              royalDark: '#1E40AF',
              soft: '#DFEAFF',
              border: '#D7E3F2',
              muted: '#475E82'
            }
          },
          fontFamily: {
            sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
            serif: ['Fraunces', 'Georgia', 'serif']
          },
          boxShadow: {
            card: '0 4px 20px -4px rgba(16, 36, 74, 0.05), 0 1px 3px rgba(16, 36, 74, 0.03)',
            cardHover: '0 14px 32px -8px rgba(29, 78, 216, 0.12), 0 2px 6px rgba(16, 36, 74, 0.04)'
          }
        }
      }
    };
