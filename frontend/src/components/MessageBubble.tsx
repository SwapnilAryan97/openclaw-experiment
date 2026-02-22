import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import PersonIcon from '@mui/icons-material/Person';
import type { Message } from '../types';
import type { Components } from 'react-markdown';

interface Props {
  message: Message;
}

const markdownComponents: Components = {
  p: ({ children }) => (
    <Typography
      component="p"
      sx={{ m: 0, mb: 1, lineHeight: 1.65, '&:last-child': { mb: 0 } }}
    >
      {children}
    </Typography>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock = !!className;
    if (!isBlock) {
      return (
        <Box
          component="code"
          sx={{
            px: 0.6,
            py: 0.1,
            bgcolor: 'rgba(0,229,255,0.08)',
            borderRadius: '4px',
            fontFamily: 'monospace',
            fontSize: '0.82em',
            color: 'primary.light',
            ...props,
          }}
        >
          {children}
        </Box>
      );
    }
    return (
      <Box
        component="pre"
        sx={{
          bgcolor: 'rgba(0,0,0,0.4)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 1,
          p: 1.5,
          overflow: 'auto',
          my: 1,
        }}
      >
        <Box component="code" sx={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>
          {children}
        </Box>
      </Box>
    );
  },
  table: ({ children }) => (
    <Box sx={{ overflow: 'auto', my: 1.5 }}>
      <Box
        component="table"
        sx={{
          borderCollapse: 'collapse',
          width: '100%',
          'th, td': {
            border: '1px solid rgba(255,255,255,0.1)',
            px: 1.5,
            py: 0.75,
            textAlign: 'left',
            fontSize: '0.88rem',
          },
          th: { bgcolor: 'rgba(0,229,255,0.06)', fontWeight: 600 },
          'tr:nth-of-type(even)': { bgcolor: 'rgba(255,255,255,0.02)' },
        }}
      >
        {children}
      </Box>
    </Box>
  ),
  a: ({ href, children }) => (
    <Box
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      sx={{ color: 'primary.main', textDecoration: 'underline' }}
    >
      {children}
    </Box>
  ),
  ul: ({ children }) => (
    <Box component="ul" sx={{ pl: 2.5, my: 0.5 }}>
      {children}
    </Box>
  ),
  ol: ({ children }) => (
    <Box component="ol" sx={{ pl: 2.5, my: 0.5 }}>
      {children}
    </Box>
  ),
  li: ({ children }) => (
    <Box component="li" sx={{ mb: 0.25 }}>
      {children}
    </Box>
  ),
  h1: ({ children }) => (
    <Typography variant="h5" sx={{ mt: 1.5, mb: 0.5, fontWeight: 700, color: 'primary.main' }}>
      {children}
    </Typography>
  ),
  h2: ({ children }) => (
    <Typography variant="h6" sx={{ mt: 1.5, mb: 0.5, fontWeight: 600 }}>
      {children}
    </Typography>
  ),
  h3: ({ children }) => (
    <Typography variant="subtitle1" sx={{ mt: 1, mb: 0.5, fontWeight: 600, color: 'primary.light' }}>
      {children}
    </Typography>
  ),
  blockquote: ({ children }) => (
    <Box
      component="blockquote"
      sx={{
        borderLeft: '3px solid',
        borderColor: 'primary.dark',
        pl: 1.5,
        my: 1,
        color: 'text.secondary',
      }}
    >
      {children}
    </Box>
  ),
  strong: ({ children }) => (
    <Box component="strong" sx={{ fontWeight: 700, color: 'text.primary' }}>
      {children}
    </Box>
  ),
  hr: () => (
    <Box component="hr" sx={{ border: 'none', borderTop: '1px solid', borderColor: 'divider', my: 1.5 }} />
  ),
};

export function MessageBubble({ message }: Props) {
  const isUser = message.role === 'user';

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.5,
        flexDirection: isUser ? 'row-reverse' : 'row',
        alignItems: 'flex-start',
        mb: 2.5,
        px: 0.5,
      }}
    >
      {/* Avatar */}
      <Avatar
        sx={{
          width: 32,
          height: 32,
          flexShrink: 0,
          bgcolor: isUser ? 'primary.dark' : 'rgba(105, 240, 174, 0.15)',
          border: '1px solid',
          borderColor: isUser ? 'primary.main' : 'secondary.dark',
        }}
      >
        {isUser ? (
          <PersonIcon sx={{ fontSize: 18, color: 'primary.main' }} />
        ) : (
          <SmartToyIcon sx={{ fontSize: 18, color: 'secondary.main' }} />
        )}
      </Avatar>

      {/* Bubble */}
      <Box sx={{ maxWidth: '80%', minWidth: '60px' }}>
        <Box
          sx={{
            bgcolor: isUser ? 'rgba(0,229,255,0.1)' : 'background.paper',
            border: '1px solid',
            borderColor: isUser ? 'rgba(0,229,255,0.25)' : 'divider',
            borderRadius: isUser ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
            px: 2,
            py: 1.5,
            position: 'relative',
          }}
        >
          {message.content ? (
            <Box sx={{ fontSize: '0.9rem', color: 'text.primary' }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {message.content}
              </ReactMarkdown>
            </Box>
          ) : message.isStreaming ? (
            // Loading dots when waiting for first content
            <Box sx={{ display: 'flex', gap: 0.5, py: 0.5, alignItems: 'center' }}>
              {[0, 1, 2].map((i) => (
                <Box
                  key={i}
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: 'text.secondary',
                    animation: 'bounce 1.2s ease-in-out infinite',
                    animationDelay: `${i * 0.2}s`,
                    '@keyframes bounce': {
                      '0%, 80%, 100%': { transform: 'scale(0.6)', opacity: 0.4 },
                      '40%': { transform: 'scale(1)', opacity: 1 },
                    },
                  }}
                />
              ))}
            </Box>
          ) : null}

          {/* Streaming cursor */}
          {message.isStreaming && message.content && (
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                width: '2px',
                height: '1em',
                bgcolor: 'primary.main',
                ml: 0.3,
                verticalAlign: 'text-bottom',
                animation: 'blink 1s step-end infinite',
                '@keyframes blink': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0 } },
              }}
            />
          )}
        </Box>

        {/* Timestamp */}
        <Typography
          variant="caption"
          sx={{
            color: 'text.secondary',
            mt: 0.5,
            px: 1,
            display: 'block',
            textAlign: isUser ? 'right' : 'left',
          }}
        >
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Typography>
      </Box>
    </Box>
  );
}
