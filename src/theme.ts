import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#00E5FF',   // Cyan — financial terminal feel
      light: '#6EFFFF',
      dark: '#00B2CC',
    },
    secondary: {
      main: '#69F0AE',   // Green — bullish / positive
      light: '#B9F6CA',
      dark: '#00C853',
    },
    error: {
      main: '#FF5252',   // Red — bearish / negative
    },
    warning: {
      main: '#FFD740',
    },
    background: {
      default: '#090E1A',
      paper: '#0F1924',
    },
    divider: 'rgba(255, 255, 255, 0.07)',
    text: {
      primary: '#E0E6F0',
      secondary: '#7A8FA8',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica Neue", sans-serif',
    h6: { fontWeight: 600 },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 500 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '*': { boxSizing: 'border-box' },
        html: { height: '100%' },
        body: { height: '100%', margin: 0 },
        '#root': { height: '100%' },
        '::-webkit-scrollbar': { width: '6px', height: '6px' },
        '::-webkit-scrollbar-track': { background: 'transparent' },
        '::-webkit-scrollbar-thumb': {
          background: 'rgba(255,255,255,0.12)',
          borderRadius: '3px',
        },
        '::-webkit-scrollbar-thumb:hover': {
          background: 'rgba(255,255,255,0.2)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 500 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' },
            '&:hover fieldset': { borderColor: 'rgba(0,229,255,0.4)' },
            '&.Mui-focused fieldset': { borderColor: '#00E5FF' },
          },
        },
      },
    },
  },
});
