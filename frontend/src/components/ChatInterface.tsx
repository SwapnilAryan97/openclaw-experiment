import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { MessageBubble } from "./MessageBubble";
import type { Message } from "../types";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import BarChartIcon from "@mui/icons-material/BarChart";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";

const WELCOME_FEATURES = [
  {
    icon: <ShowChartIcon sx={{ fontSize: 20, color: "primary.main" }} />,
    title: "Real-time Quotes",
    desc: "Live stock prices, volume, and market cap",
  },
  {
    icon: <BarChartIcon sx={{ fontSize: 20, color: "secondary.main" }} />,
    title: "Technical Analysis",
    desc: "RSI, MACD, Bollinger Bands, VWAP & more",
  },
  {
    icon: <AccountBalanceIcon sx={{ fontSize: 20, color: "#FFD740" }} />,
    title: "Fundamentals",
    desc: "P/E, EPS, dividends, earnings history",
  },
];

interface ChatInterfaceProps {
  messages: Message[];
}

export function ChatInterface({ messages }: ChatInterfaceProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages update
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <Box
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 3,
          px: 3,
          pb: 8,
        }}
      >
        {/* Logo */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
          }}
        >
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              bgcolor: "rgba(0,229,255,0.08)",
              border: "2px solid rgba(0,229,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <TrendingUpIcon sx={{ fontSize: 32, color: "primary.main" }} />
          </Box>
          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "text.primary",
            }}
          >
            OpenClaw Finance
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", textAlign: "center" }}
          >
            Powered by{" "}
            <Box component="span" sx={{ color: "primary.main" }}>
              llama3.1
            </Box>{" "}
            via Ollama &amp; OpenClaw skills
          </Typography>
        </Box>

        {/* Feature cards */}
        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            justifyContent: "center",
            maxWidth: 600,
          }}
        >
          {WELCOME_FEATURES.map((f) => (
            <Box
              key={f.title}
              sx={{
                flex: "1 1 160px",
                bgcolor: "background.paper",
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
                p: 2,
                display: "flex",
                flexDirection: "column",
                gap: 0.75,
              }}
            >
              {f.icon}
              <Typography variant="subtitle2" sx={{ color: "text.primary" }}>
                {f.title}
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: "text.secondary", lineHeight: 1.4 }}
              >
                {f.desc}
              </Typography>
            </Box>
          ))}
        </Box>

        <Typography variant="caption" sx={{ color: "text.secondary", mt: 1 }}>
          Ask a question below to get started ↓
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        height: "100%",
        overflow: "auto",
        px: { xs: 1, sm: 2, md: 3 },
        py: 2,
      }}
    >
      <Box sx={{ maxWidth: 860, mx: "auto" }}>
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        <div ref={bottomRef} />
      </Box>
    </Box>
  );
}
