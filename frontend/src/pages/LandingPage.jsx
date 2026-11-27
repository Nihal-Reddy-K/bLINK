import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Box,
  Button,
  Container,
  Grid,
  Typography,
  Card,
  CardContent,
  Avatar,
  Stack,
  Chip
} from '@mui/material';
import {
  Videocam,
  Chat,
  Security,
  ScreenShare,
  PanTool,
  Speed,
  ArrowForward,
  CheckCircleOutlined
} from '@mui/icons-material';

const LandingPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.substring(1);
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const features = [
    {
      icon: <Videocam sx={{ fontSize: 28, color: 'var(--primary)' }} />,
      title: 'Low-Latency WebRTC Video',
      description: 'Peer-to-peer HD audio and video with adaptive grid layouts and device switching.'
    },
    {
      icon: <Chat sx={{ fontSize: 28, color: 'var(--secondary)' }} />,
      title: 'Persistent Room Chat',
      description: 'Real-time messaging with typing indicators, unread counts, and MongoDB history.'
    },
    {
      icon: <Security sx={{ fontSize: 28, color: 'var(--primary)' }} />,
      title: 'Authenticated Rooms & Waiting List',
      description: 'JWT-authenticated signaling, host-controlled admission, and secure room access.'
    },
    {
      icon: <ScreenShare sx={{ fontSize: 28, color: 'var(--success)' }} />,
      title: 'One-Click Screen Sharing',
      description: 'Share your screen or application window seamlessly with automatic track restoration.'
    },
    {
      icon: <PanTool sx={{ fontSize: 28, color: 'var(--warning)' }} />,
      title: 'Participant Controls',
      description: 'Mute/unmute, camera toggle, hand raise, reactions, and live participant status.'
    },
    {
      icon: <Speed sx={{ fontSize: 28, color: 'var(--secondary)' }} />,
      title: 'Meeting History & Analytics',
      description: 'Track meeting durations, participants, and past chat logs from your dashboard.'
    }
  ];

  return (
    <Box component="main">
      {/* HERO SECTION */}
      <Container maxWidth="lg" sx={{ pt: { xs: 7, md: 12 }, pb: { xs: 7, md: 10 } }}>
        <Grid container spacing={6} alignItems="center">
          <Grid size={{ xs: 12, md: 7 }} className="animate-fade-in">
            <Chip
              label="Real-Time Video Conferencing"
              size="small"
              sx={{
                mb: 2.5,
                fontWeight: 600,
                backgroundColor: 'rgba(var(--primary-rgb), 0.12)',
                color: 'var(--primary)',
                border: '1px solid rgba(var(--primary-rgb), 0.25)'
              }}
            />
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: '2.4rem', sm: '3.2rem', md: '3.8rem' },
                lineHeight: 1.12,
                fontWeight: 800,
                mb: 2.5
              }}
            >
              Video meetings built for focused teams.
            </Typography>
            <Typography
              variant="h6"
              sx={{
                color: 'var(--text-secondary)',
                fontWeight: 400,
                lineHeight: 1.6,
                mb: 4,
                maxWidth: '560px',
                fontSize: { xs: '1rem', md: '1.15rem' }
              }}
            >
              Host reliable WebRTC video calls, share screens, collaborate in persistent room chat, and manage meeting history in one clean workspace.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Button
                variant="contained"
                size="large"
                onClick={() => navigate(user ? '/dashboard' : '/register')}
                endIcon={<ArrowForward />}
                sx={{ py: 1.5, px: 3.5 }}
              >
                {user ? 'Open Dashboard' : 'Get Started Free'}
              </Button>
              <Button
                variant="outlined"
                size="large"
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                sx={{
                  py: 1.5,
                  px: 3.5,
                  borderColor: 'var(--card-border)',
                  color: 'var(--text-primary)'
                }}
              >
                Explore Features
              </Button>
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Card sx={{ p: 3, width: '100%' }}>
              <Stack spacing={2.5}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Weekly Product Sync
                  </Typography>
                  <Chip label="Live" size="small" color="success" variant="outlined" />
                </Box>

                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 6 }}>
                    <Box
                      sx={{
                        aspectRatio: '16/10',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-color)',
                        border: '1px solid var(--card-border)',
                        p: 1.5,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1
                      }}
                    >
                      <Avatar sx={{ width: 40, height: 40, bgcolor: 'var(--primary)', fontSize: '1rem' }}>A</Avatar>
                      <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                        Alex (Host)
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <Box
                      sx={{
                        aspectRatio: '16/10',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-color)',
                        border: '1px solid var(--success)',
                        p: 1.5,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1
                      }}
                    >
                      <Avatar sx={{ width: 40, height: 40, bgcolor: 'var(--secondary)', fontSize: '1rem' }}>M</Avatar>
                      <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                        Maya · Speaking
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>

                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 2,
                    pt: 1.5,
                    borderTop: '1px solid var(--card-border)'
                  }}
                >
                  <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                    Room: abc-defg-hij
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'var(--success)', fontWeight: 600 }}>
                    Encrypted WebRTC
                  </Typography>
                </Box>
              </Stack>
            </Card>
          </Grid>
        </Grid>
      </Container>

      {/* FEATURES SECTION */}
      <Box id="features" sx={{ py: { xs: 8, md: 10 }, borderTop: '1px solid var(--card-border)' }}>
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Typography variant="overline" sx={{ color: 'var(--primary)', fontWeight: 700, letterSpacing: '1.5px' }}>
              CAPABILITIES
            </Typography>
            <Typography variant="h2" sx={{ fontWeight: 700, mt: 1, mb: 1.5, fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
              Everything needed for reliable calls
            </Typography>
            <Typography variant="body1" sx={{ color: 'var(--text-secondary)', maxWidth: '560px', mx: 'auto' }}>
              Built on WebRTC, Socket.io, React, and MongoDB for dependable real-time collaboration.
            </Typography>
          </Box>

          <Grid container spacing={3}>
            {features.map((feature, index) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={index}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 3.5 }}>
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: '10px',
                        backgroundColor: 'rgba(var(--primary-rgb), 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mb: 2
                      }}
                    >
                      {feature.icon}
                    </Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, fontSize: '1.05rem' }}>
                      {feature.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                      {feature.description}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* SECURITY & ARCHITECTURE SECTION */}
      <Box id="why" sx={{ py: { xs: 8, md: 10 }, borderTop: '1px solid var(--card-border)' }}>
        <Container maxWidth="lg">
          <Grid container spacing={6} alignItems="center">
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="overline" sx={{ color: 'var(--primary)', fontWeight: 700, letterSpacing: '1.5px' }}>
                SECURITY &amp; RELIABILITY
              </Typography>
              <Typography variant="h2" sx={{ fontWeight: 700, mt: 1, mb: 2, fontSize: { xs: '1.8rem', md: '2.3rem' } }}>
                Designed for production communication
              </Typography>
              <Typography variant="body1" sx={{ color: 'var(--text-secondary)', mb: 3.5, lineHeight: 1.65 }}>
                Every API request and Socket.io signaling event is authenticated with JWT, backed by bcrypt password hashing, rate limiting, and persistent MongoDB storage.
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent sx={{ p: 3.5 }}>
                  <Stack spacing={2}>
                    {[
                      'JWT-authenticated REST APIs and Socket.io rooms',
                      'Bcrypt password hashing and NoSQL injection protection',
                      'Configurable STUN and TURN servers for restrictive NATs',
                      'Persistent meeting history and room chat logs',
                      'Responsive layout across desktop, tablet, and mobile'
                    ].map((item, idx) => (
                      <Stack direction="row" spacing={1.5} alignItems="center" key={idx}>
                        <CheckCircleOutlined sx={{ color: 'var(--success)', fontSize: 20 }} />
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {item}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* ABOUT / CTA SECTION */}
      <Box id="about" sx={{ py: { xs: 8, md: 10 }, borderTop: '1px solid var(--card-border)', textAlign: 'center' }}>
        <Container maxWidth="sm">
          <Typography variant="h3" sx={{ fontWeight: 700, mb: 2, fontSize: { xs: '1.75rem', md: '2.2rem' } }}>
            Ready to start a meeting?
          </Typography>
          <Typography variant="body1" sx={{ color: 'var(--text-secondary)', mb: 4 }}>
            Create an account in seconds and launch your first video room.
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => navigate(user ? '/dashboard' : '/register')}
            sx={{ py: 1.5, px: 4 }}
          >
            {user ? 'Go to Dashboard' : 'Create Free Account'}
          </Button>
        </Container>
      </Box>

      {/* FOOTER */}
      <Box component="footer" sx={{ py: 4, borderTop: '1px solid var(--card-border)' }}>
        <Container maxWidth="lg">
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems="center"
            spacing={2}
          >
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              bLINK
            </Typography>
            <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
              Real-time WebRTC video conferencing &amp; collaboration platform
            </Typography>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
};

export default LandingPage;
