import { useState, useRef, useCallback, type KeyboardEvent } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import SendIcon from '@mui/icons-material/Send';
import StopIcon from '@mui/icons-material/Stop';
import type { Message } from '../types';

const SUGGESTED_QUERIES = [
  'What is AAPL current stock price?',
  'Show technical analysis for TSLA',
  'Compare NVDA vs AMD this month',
  'Top 5 market movers today',
  "MSFT P/E ratio and fundamentals",
  'Is AMZN a good buy based on RSI?',
  'Explain Bollinger Bands for GOOGL',
  'S&P 500 performance overview',
];

interface InputAreaProps {
  onSend: (message: string) => void;
  isStreaming: boolean;
  messages: Message[];
}

export function InputArea({ onSend, isStreaming, messages }: InputAreaProps) {
  const [value, setValue] = useState('');
  const textFieldRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    const text = value.trim();
    if (!text || isStreaming) return;
    onSend(text);
    setValue('');
    textFieldRef.current?.focus();
  }, [value, isStreaming, onSend]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleChipClick = useCallback(
    (query: string) => {
      if (isStreaming) return;
      onSend(query);
    },
    [isStreaming, onSend]
  );

  const showSuggestions = messages.length === 0;

  return (
    <Box
      sx={{
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        px: { xs: 1, sm: 2, md: 3 },
        pt: 1.5,
        pb: { xs: 2, sm: 2 },
      }}
    >
      {/* Suggested queries — only show on empty chat */}
      {showSuggestions && (
        <>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              mb: 1.5,
              maxWidth: 860,
              mx: 'auto',
            }}
          >
            {SUGGESTED_QUERIES.map((q) => (
              <Chip
                key={q}
                label={q}
                size="small"
                variant="outlined"
                onClick={() => handleChipClick(q)}
                sx={{
                  cursor: 'pointer',
                  borderColor: 'rgba(0,229,255,0.2)',
                  color: 'text.secondary',
                  fontSize: '0.72rem',
                  '&:hover': {
                    borderColor: 'primary.main',
                    color: 'primary.main',
                    bgcolor: 'rgba(0,229,255,0.05)',
                  },
                  transition: 'all 0.15s',
                }}
              />
            ))}
          </Box>
          <Divider sx={{ mb: 1.5, maxWidth: 860, mx: 'auto' }} />
        </>
      )}

      {/* Input row */}
      <Box
        sx={{
          display: 'flex',
          gap: 1,
          alignItems: 'flex-end',
          maxWidth: 860,
          mx: 'auto',
        }}
      >
        <TextField
          fullWidth
          multiline
          maxRows={6}
          placeholder="Ask about stocks, market trends, technical indicators…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isStreaming}
          inputRef={textFieldRef}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: '12px',
              bgcolor: 'rgba(255,255,255,0.03)',
              fontSize: '0.9rem',
            },
            '& .MuiOutlinedInput-input': {
              py: 1.25,
              px: 1.75,
            },
          }}
          InputProps={{
            sx: { alignItems: 'flex-end', pr: 0.5 },
          }}
        />

        <IconButton
          onClick={handleSend}
          disabled={isStreaming || !value.trim()}
          sx={{
            width: 44,
            height: 44,
            flexShrink: 0,
            bgcolor: isStreaming
              ? 'rgba(255,82,82,0.1)'
              : value.trim()
              ? 'primary.main'
              : 'rgba(255,255,255,0.05)',
            color: isStreaming
              ? 'error.main'
              : value.trim()
              ? 'background.default'
              : 'text.secondary',
            '&:hover': {
              bgcolor: isStreaming
                ? 'rgba(255,82,82,0.2)'
                : value.trim()
                ? 'primary.light'
                : 'rgba(255,255,255,0.08)',
            },
            '&.Mui-disabled': {
              bgcolor: 'rgba(255,255,255,0.04)',
              color: 'text.secondary',
            },
            transition: 'all 0.2s',
            borderRadius: '12px',
            mb: 0,
          }}
        >
          {isStreaming ? (
            <CircularProgress size={18} sx={{ color: 'error.main' }} />
          ) : (
            <SendIcon sx={{ fontSize: 18 }} />
          )}
        </IconButton>
      </Box>

      {/* Hint text */}
      <Box sx={{ maxWidth: 860, mx: 'auto', mt: 0.75 }}>
        <Box
          component="span"
          sx={{ fontSize: '0.7rem', color: 'text.secondary', opacity: 0.6 }}
        >
          Press Enter to send · Shift+Enter for new line
        </Box>
      </Box>
    </Box>
  );
}
