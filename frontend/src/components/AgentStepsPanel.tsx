import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Collapse from '@mui/material/Collapse';
import LinearProgress from '@mui/material/LinearProgress';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';
import PsychologyIcon from '@mui/icons-material/Psychology';
import BuildIcon from '@mui/icons-material/Build';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloseIcon from '@mui/icons-material/Close';
import type { AgentStep, StepType } from '../types';

const stepConfig: Record<StepType, { icon: React.ReactNode; color: string; bgColor: string }> = {
  thinking: {
    icon: <PsychologyIcon sx={{ fontSize: 16 }} />,
    color: '#00E5FF',
    bgColor: 'rgba(0,229,255,0.08)',
  },
  tool_call: {
    icon: <BuildIcon sx={{ fontSize: 16 }} />,
    color: '#FFD740',
    bgColor: 'rgba(255,215,64,0.08)',
  },
  tool_result: {
    icon: <CheckCircleOutlineIcon sx={{ fontSize: 16 }} />,
    color: '#69F0AE',
    bgColor: 'rgba(105,240,174,0.08)',
  },
  info: {
    icon: <InfoOutlinedIcon sx={{ fontSize: 16 }} />,
    color: '#82B1FF',
    bgColor: 'rgba(130,177,255,0.08)',
  },
  error: {
    icon: <ErrorOutlineIcon sx={{ fontSize: 16 }} />,
    color: '#FF5252',
    bgColor: 'rgba(255,82,82,0.08)',
  },
};

interface StepItemProps {
  step: AgentStep;
  defaultExpanded?: boolean;
}

function StepItem({ step, defaultExpanded = true }: StepItemProps) {
  // Thinking steps start expanded so users can watch reasoning in real-time
  const [expanded, setExpanded] = useState(defaultExpanded);
  const cfg = stepConfig[step.type];
  const isThinking = step.type === 'thinking';

  return (
    <Box
      sx={{
        mb: 1,
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: isThinking ? 'rgba(0,229,255,0.15)' : 'rgba(255,255,255,0.06)',
        overflow: 'hidden',
        bgcolor: cfg.bgColor,
      }}
    >
      {/* Header row */}
      <Box
        onClick={() => setExpanded((e) => !e)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.5,
          py: 1,
          cursor: 'pointer',
          userSelect: 'none',
          '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' },
        }}
      >
        <Box sx={{ color: cfg.color, display: 'flex', alignItems: 'center' }}>
          {cfg.icon}
        </Box>

        <Typography
          variant="caption"
          sx={{
            flex: 1,
            color: cfg.color,
            fontWeight: 600,
            letterSpacing: '0.02em',
          }}
        >
          {step.label}
        </Typography>

        {step.status === 'running' ? (
          <CircularProgress size={12} thickness={5} sx={{ color: cfg.color }} />
        ) : step.status === 'done' ? (
          <CheckCircleOutlineIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
        ) : null}

        <IconButton
          size="small"
          sx={{
            color: 'text.secondary',
            p: 0.25,
            '& svg': {
              fontSize: 14,
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s',
            },
          }}
        >
          <ExpandMoreIcon />
        </IconButton>
      </Box>

      {/* Expandable content */}
      <Collapse in={expanded}>
        {step.content && (
          <Box
            sx={{
              mx: 1,
              mb: 1,
              px: 1.25,
              py: 1,
              bgcolor: 'rgba(0,0,0,0.25)',
              borderRadius: 1,
              border: '1px solid rgba(255,255,255,0.04)',
              fontFamily: '"JetBrains Mono", "Fira Code", monospace',
              fontSize: '0.72rem',
              lineHeight: 1.6,
              color: 'text.secondary',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              // Thinking content gets more space since reasoning can be long
              maxHeight: isThinking ? 400 : 240,
              overflow: 'auto',
            }}
          >
            {step.content}
            {step.status === 'running' && (
              <Box
                component="span"
                sx={{
                  display: 'inline-block',
                  width: '2px',
                  height: '0.9em',
                  bgcolor: cfg.color,
                  ml: 0.3,
                  verticalAlign: 'text-bottom',
                  animation: 'blink 1s step-end infinite',
                  '@keyframes blink': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0 } },
                }}
              />
            )}
          </Box>
        )}
      </Collapse>
    </Box>
  );
}

interface AgentStepsPanelProps {
  steps: AgentStep[];
  isStreaming: boolean;
  onClose: () => void;
}

export function AgentStepsPanel({ steps, isStreaming, onClose }: AgentStepsPanelProps) {
  return (
    <Box
      sx={{
        width: 320,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderLeft: '1px solid',
        borderColor: 'divider',
        flexShrink: 0,
      }}
    >
      {/* Panel header */}
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <PsychologyIcon sx={{ fontSize: 18, color: 'primary.main' }} />
        <Typography variant="subtitle2" sx={{ flex: 1, color: 'text.primary' }}>
          Agent Activity
        </Typography>
        <Tooltip title="Close panel">
          <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary', p: 0.5 }}>
            <CloseIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Progress bar */}
      {isStreaming && (
        <LinearProgress
          sx={{
            height: 2,
            bgcolor: 'rgba(0,229,255,0.1)',
            '& .MuiLinearProgress-bar': { bgcolor: 'primary.main' },
          }}
        />
      )}

      {/* Steps list */}
      <Box sx={{ flex: 1, overflow: 'auto', p: 1.5 }}>
        {steps.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 1.5,
              pb: 4,
            }}
          >
            <PsychologyIcon sx={{ fontSize: 40, color: 'text.secondary', opacity: 0.3 }} />
            <Typography
              variant="body2"
              align="center"
              sx={{ color: 'text.secondary', maxWidth: 200, lineHeight: 1.5 }}
            >
              Agent steps will appear here as the model thinks and uses tools
            </Typography>
          </Box>
        ) : (
          steps.map((step, i) => (
            <StepItem
              key={step.id}
              step={step}
              defaultExpanded={i === steps.length - 1}
            />
          ))
        )}
      </Box>

      {/* Footer — step count */}
      {steps.length > 0 && (
        <>
          <Divider />
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {steps.length} step{steps.length !== 1 ? 's' : ''} ·{' '}
              {isStreaming ? 'Running…' : 'Complete'}
            </Typography>
          </Box>
        </>
      )}
    </Box>
  );
}
