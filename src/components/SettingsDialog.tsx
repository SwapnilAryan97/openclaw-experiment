import { useState, useCallback } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import SettingsIcon from '@mui/icons-material/Settings';
import type { Settings } from '../types';

interface SettingsDialogProps {
  open: boolean;
  settings: Settings;
  onClose: () => void;
  onSave: (settings: Settings) => void;
}

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

export function SettingsDialog({ open, settings, onClose, onSave }: SettingsDialogProps) {
  const [form, setForm] = useState<Settings>(settings);
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const [testMessage, setTestMessage] = useState('');

  const handleChange = useCallback(
    (field: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
      setTestStatus('idle');
    },
    []
  );

  const handleTest = useCallback(async () => {
    setTestStatus('testing');
    setTestMessage('');
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (form.authToken) headers['Authorization'] = `Bearer ${form.authToken}`;
      if (form.agentId) headers['x-openclaw-agent-id'] = form.agentId;

      const res = await fetch('/api/v1/chat/completions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'openclaw:main',
          messages: [{ role: 'user', content: 'ping' }],
          stream: false,
          max_tokens: 10,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (res.ok) {
        setTestStatus('success');
        setTestMessage('Connected to OpenClaw gateway successfully!');
      } else {
        setTestStatus('error');
        setTestMessage(`HTTP ${res.status}: ${res.statusText}`);
      }
    } catch (err) {
      setTestStatus('error');
      setTestMessage(
        `Connection failed: ${(err as Error).message}. Is OpenClaw running on ${form.gatewayUrl}?`
      );
    }
  }, [form]);

  const handleSave = useCallback(() => {
    onSave(form);
    onClose();
  }, [form, onSave, onClose]);

  const handleClose = useCallback(() => {
    setForm(settings); // Reset on cancel
    setTestStatus('idle');
    onClose();
  }, [settings, onClose]);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          bgcolor: 'background.paper',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 2,
        },
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
        <SettingsIcon sx={{ color: 'primary.main', fontSize: 22 }} />
        <Typography variant="h6">Settings</Typography>
      </DialogTitle>

      <DialogContent sx={{ pt: 0 }}>
        {/* Gateway section */}
        <Box sx={{ mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
              OPENCLAW GATEWAY
            </Typography>
            <Chip
              label="Local"
              size="small"
              sx={{ height: 18, fontSize: '0.65rem', bgcolor: 'rgba(0,229,255,0.08)', color: 'primary.main' }}
            />
          </Box>

          <TextField
            fullWidth
            label="Gateway URL"
            value={form.gatewayUrl}
            onChange={handleChange('gatewayUrl')}
            placeholder="http://localhost:3000"
            helperText="The Vite proxy routes /api to this URL. Restart the dev server after changing."
            sx={{ mb: 2 }}
            size="small"
          />

          <TextField
            fullWidth
            label="Auth Token"
            type="password"
            value={form.authToken}
            onChange={handleChange('authToken')}
            placeholder="Leave empty if no auth configured"
            helperText="Bearer token from gateway.auth.token in your OpenClaw config"
            sx={{ mb: 2 }}
            size="small"
          />

          <TextField
            fullWidth
            label="Agent ID (optional)"
            value={form.agentId}
            onChange={handleChange('agentId')}
            placeholder="e.g. main"
            helperText="Sent as x-openclaw-agent-id header. Leave empty for default agent."
            size="small"
          />
        </Box>

        <Divider sx={{ mb: 3 }} />

        {/* Model section */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" sx={{ color: 'text.secondary', mb: 1.5 }}>
            MODEL
          </Typography>
          <Alert
            severity="info"
            sx={{
              bgcolor: 'rgba(0,229,255,0.05)',
              border: '1px solid rgba(0,229,255,0.15)',
              fontSize: '0.8rem',
            }}
          >
            Using <strong>deepseek-r1:8b</strong> via Ollama. Configure the model in your OpenClaw
            gateway config — the chat interface will use whatever model the gateway routes to.
          </Alert>
        </Box>

        <Divider sx={{ mb: 3 }} />

        {/* System prompt */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" sx={{ color: 'text.secondary', mb: 1.5 }}>
            SYSTEM PROMPT
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="System Prompt"
            value={form.systemPrompt}
            onChange={handleChange('systemPrompt')}
            helperText="Prepended to every conversation to set the AI's persona and context."
            size="small"
          />
        </Box>

        {/* Test result */}
        {testStatus !== 'idle' && (
          <Alert
            severity={
              testStatus === 'testing' ? 'info' : testStatus === 'success' ? 'success' : 'error'
            }
            icon={
              testStatus === 'testing' ? (
                <CircularProgress size={16} />
              ) : testStatus === 'success' ? (
                <CheckCircleIcon />
              ) : (
                <ErrorIcon />
              )
            }
            sx={{ mt: 2, fontSize: '0.8rem' }}
          >
            {testStatus === 'testing' ? 'Testing connection…' : testMessage}
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        <Button
          variant="outlined"
          onClick={handleTest}
          disabled={testStatus === 'testing'}
          sx={{ borderColor: 'divider', color: 'text.secondary' }}
        >
          Test Connection
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button onClick={handleClose} sx={{ color: 'text.secondary' }}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSave} sx={{ bgcolor: 'primary.main', color: 'background.default' }}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
