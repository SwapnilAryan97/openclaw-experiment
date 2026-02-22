import { useState } from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Badge from "@mui/material/Badge";
import Tooltip from "@mui/material/Tooltip";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircleIcon from "@mui/icons-material/Circle";

interface HeaderProps {
  stepsOpen: boolean;
  onToggleSteps: () => void;
  onOpenSettings: () => void;
  onClearChat: () => void;
  stepCount: number;
  isStreaming: boolean;
}

export function Header({
  stepsOpen,
  onToggleSteps,
  onOpenSettings,
  onClearChat,
  stepCount,
  isStreaming,
}: HeaderProps) {
  const [clearHover, setClearHover] = useState(false);

  return (
    <AppBar
      position="static"
      elevation={0}
      sx={{
        bgcolor: "background.paper",
        borderBottom: "1px solid",
        borderColor: "divider",
        zIndex: 10,
      }}
    >
      <Toolbar sx={{ gap: 1 }}>
        {/* Logo + Title */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mr: 2 }}>
          <TrendingUpIcon sx={{ color: "primary.main", fontSize: 28 }} />
          <Box>
            <Typography
              variant="h6"
              sx={{
                color: "text.primary",
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
              }}
            >
              OpenClaw{" "}
              <Box component="span" sx={{ color: "primary.main" }}>
                Finance
              </Box>
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "text.secondary", lineHeight: 1 }}
            >
              Stock Intelligence
            </Typography>
          </Box>
        </Box>

        {/* Model badge */}
        <Chip
          icon={
            <CircleIcon
              sx={{
                fontSize: "10px !important",
                color: isStreaming ? "secondary.main" : "text.secondary",
                animation: isStreaming
                  ? "pulse 1.2s ease-in-out infinite"
                  : "none",
                "@keyframes pulse": {
                  "0%, 100%": { opacity: 1 },
                  "50%": { opacity: 0.3 },
                },
              }}
            />
          }
          label="llama3.1 · Ollama"
          size="small"
          variant="outlined"
          sx={{
            color: "text.secondary",
            borderColor: "divider",
            fontSize: "0.7rem",
            height: 24,
          }}
        />

        <Box sx={{ flex: 1 }} />

        {/* Clear chat */}
        <Tooltip title="Clear conversation">
          <IconButton
            onClick={onClearChat}
            onMouseEnter={() => setClearHover(true)}
            onMouseLeave={() => setClearHover(false)}
            size="small"
            sx={{
              color: clearHover ? "error.main" : "text.secondary",
              transition: "color 0.2s",
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        {/* Toggle steps panel */}
        <Tooltip title={stepsOpen ? "Hide agent steps" : "Show agent steps"}>
          <IconButton
            onClick={onToggleSteps}
            size="small"
            sx={{
              color: stepsOpen ? "primary.main" : "text.secondary",
              bgcolor: stepsOpen ? "rgba(0,229,255,0.08)" : "transparent",
              transition: "all 0.2s",
            }}
          >
            <Badge
              badgeContent={stepCount || undefined}
              color="secondary"
              max={9}
            >
              <TimelineIcon fontSize="small" />
            </Badge>
          </IconButton>
        </Tooltip>

        {/* Settings */}
        <Tooltip title="Settings">
          <IconButton
            onClick={onOpenSettings}
            size="small"
            sx={{ color: "text.secondary" }}
          >
            <SettingsIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
