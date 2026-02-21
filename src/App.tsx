import { useState, useCallback, useMemo } from 'react';
import Box from '@mui/material/Box';
import { Header } from './components/Header';
import { ChatInterface } from './components/ChatInterface';
import { InputArea } from './components/InputArea';
import { AgentStepsPanel } from './components/AgentStepsPanel';
import { SettingsDialog } from './components/SettingsDialog';
import { useChat } from './hooks/useChat';
import { DEFAULT_SETTINGS, type Settings } from './types';

const SETTINGS_KEY = 'openclaw_settings';

function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
  } catch {}
  return DEFAULT_SETTINGS;
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const {
    messages,
    agentSteps,
    isStreaming,
    stepsOpen,
    setStepsOpen,
    sendMessage,
    clearChat,
  } = useChat(settings);

  const handleSaveSettings = useCallback((next: Settings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const toggleSteps = useCallback(() => setStepsOpen((o) => !o), [setStepsOpen]);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const stepCount = useMemo(() => agentSteps.length, [agentSteps]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        bgcolor: 'background.default',
        overflow: 'hidden',
      }}
    >
      {/* Top bar */}
      <Header
        stepsOpen={stepsOpen}
        onToggleSteps={toggleSteps}
        onOpenSettings={openSettings}
        onClearChat={clearChat}
        stepCount={stepCount}
        isStreaming={isStreaming}
      />

      {/* Main content: chat + optional steps panel */}
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Chat area */}
        <Box sx={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ flex: 1, overflow: 'hidden' }}>
            <ChatInterface messages={messages} />
          </Box>
          <InputArea
            onSend={sendMessage}
            isStreaming={isStreaming}
            messages={messages}
          />
        </Box>

        {/* Agent steps panel — slides in from right */}
        <Box
          sx={{
            width: stepsOpen ? 320 : 0,
            overflow: 'hidden',
            transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            flexShrink: 0,
          }}
        >
          {/* Always mount so the panel remembers state */}
          <Box sx={{ width: 320, height: '100%' }}>
            <AgentStepsPanel
              steps={agentSteps}
              isStreaming={isStreaming}
              onClose={() => setStepsOpen(false)}
            />
          </Box>
        </Box>
      </Box>

      {/* Settings dialog */}
      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onClose={closeSettings}
        onSave={handleSaveSettings}
      />
    </Box>
  );
}
