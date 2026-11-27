import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Avatar,
  Stack,
  IconButton,
  Divider,
  Snackbar,
  Alert,
  Skeleton,
  InputAdornment,
  Tooltip,
  Chip
} from '@mui/material';
import {
  Add,
  Keyboard,
  Search,
  CalendarToday,
  ContentCopy,
  Replay,
  DeleteOutlined,
  HourglassEmpty,
  ChatBubbleOutlined,
  PersonOutlined,
  AccessTime,
  EventNote,
  SettingsOutlined
} from '@mui/icons-material';
import { getAvatarProps } from '../utils/avatar';

const Dashboard = () => {
  const { user, getProfileStats } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({ totalMeetings: 0, totalHours: 0, totalMinutes: 0 });
  const [history, setHistory] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [newMeetingTitle, setNewMeetingTitle] = useState('');
  const [creatingMeeting, setCreatingMeeting] = useState(false);
  const [joiningMeeting, setJoiningMeeting] = useState(false);

  const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });

  useEffect(() => {
    let active = true;
    getProfileStats().then((data) => {
      if (!active) return;
      if (data?.success) {
        setStats(data.stats);
      }
      setLoadingStats(false);
    });
    return () => {
      active = false;
    };
  }, [getProfileStats]);

  useEffect(() => {
    let active = true;
    const params = [];
    if (searchQuery.trim()) {
      params.push(`search=${encodeURIComponent(searchQuery.trim())}`);
    }
    if (dateFilter) {
      params.push(`date=${encodeURIComponent(dateFilter)}`);
    }
    const url = params.length > 0 ? `/meetings/history?${params.join('&')}` : '/meetings/history';
    api
      .get(url)
      .then((response) => {
        if (active && response.data.success) {
          setHistory(response.data.history);
        }
      })
      .catch((err) => {
        console.error('Error fetching history:', err);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [searchQuery, dateFilter]);

  const handleCloseToast = () => {
    setToast((prev) => ({ ...prev, open: false }));
  };

  const generateRoomId = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    const segment = (len) =>
      Array.from({ length: len }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    return `${segment(3)}-${segment(4)}-${segment(3)}`;
  };

  const handleCreateMeeting = async () => {
    if (creatingMeeting) return;
    setCreatingMeeting(true);
    const roomId = generateRoomId();
    const title = newMeetingTitle.trim() || `Meeting - ${new Date().toLocaleDateString()}`;

    try {
      const response = await api.post('/meetings', { roomId, title });
      if (response.data.success) {
        navigate(`/meet/${roomId}`);
      }
    } catch (err) {
      setToast({
        open: true,
        message: err.response?.data?.message || 'Failed to create meeting',
        severity: 'error'
      });
    } finally {
      setCreatingMeeting(false);
    }
  };

  const handleJoinMeeting = async (e) => {
    e.preventDefault();
    if (!joinRoomId.trim()) {
      setToast({ open: true, message: 'Please enter a Meeting ID or invite link', severity: 'warning' });
      return;
    }

    let cleanedId = joinRoomId.trim().toLowerCase();
    if (cleanedId.includes('/meet/')) {
      cleanedId = cleanedId.split('/meet/')[1].split(/[?#]/)[0];
    }

    if (!/^[a-z0-9_-]{3,64}$/.test(cleanedId)) {
      setToast({ open: true, message: 'Invalid Meeting ID format', severity: 'error' });
      return;
    }

    setJoiningMeeting(true);
    try {
      const response = await api.post(`/meetings/${cleanedId}/join`);
      if (response.data.success) {
        navigate(`/meet/${cleanedId}`);
      }
    } catch (err) {
      setToast({
        open: true,
        message: err.response?.data?.message || 'Meeting not found or unavailable',
        severity: 'error'
      });
    } finally {
      setJoiningMeeting(false);
    }
  };

  const handleDeleteHistory = async (roomId) => {
    try {
      const response = await api.delete(`/meetings/${roomId}`);
      if (response.data.success) {
        setToast({ open: true, message: 'Meeting removed from history', severity: 'success' });
        setHistory((prev) => prev.filter((item) => item.roomId !== roomId));
        getProfileStats().then((data) => {
          if (data?.success) setStats(data.stats);
        });
      }
    } catch (err) {
      setToast({
        open: true,
        message: err.response?.data?.message || 'Failed to delete meeting',
        severity: 'error'
      });
    }
  };

  const handleCopyInviteLink = (roomId) => {
    const inviteLink = `${window.location.origin}/meet/${roomId}`;
    navigator.clipboard.writeText(inviteLink);
    setToast({ open: true, message: 'Invite link copied to clipboard', severity: 'success' });
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    const parts = [];
    if (hrs > 0) parts.push(`${hrs}h`);
    if (mins > 0) parts.push(`${mins}m`);
    if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
    return parts.join(' ');
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Grid container spacing={3} className="animate-fade-in">
        {/* LEFT COLUMN: PROFILE & MEETING ACTIONS */}
        <Grid item xs={12} md={4}>
          <Stack spacing={3}>
            <Card>
              <CardContent sx={{ p: 3.5, textAlign: 'center' }}>
                <Avatar
                  {...getAvatarProps(user?.name || user?.username, {
                    width: 76,
                    height: 76,
                    mx: 'auto',
                    mb: 2,
                    fontSize: '2rem'
                  })}
                />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {user?.name}
                </Typography>
                <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 2 }}>
                  @{user?.username}
                </Typography>

                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<SettingsOutlined fontSize="small" />}
                  onClick={() => navigate('/profile')}
                  sx={{ borderColor: 'var(--card-border)', color: 'var(--text-secondary)', mb: 2.5 }}
                >
                  Profile &amp; Settings
                </Button>

                <Divider sx={{ mb: 2.5, borderColor: 'var(--card-border)' }} />

                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    {loadingStats ? (
                      <Skeleton variant="text" width="50%" sx={{ mx: 'auto' }} />
                    ) : (
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {stats.totalMeetings}
                      </Typography>
                    )}
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Meetings
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    {loadingStats ? (
                      <Skeleton variant="text" width="50%" sx={{ mx: 'auto' }} />
                    ) : (
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--secondary)' }}>
                        {stats.totalHours}h
                      </Typography>
                    )}
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Total Time
                    </Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardContent sx={{ p: 3.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2.5, fontSize: '1.05rem' }}>
                  Meetings
                </Typography>

                <Box sx={{ mb: 3 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, color: 'var(--text-secondary)' }}>
                    Start New Meeting
                  </Typography>
                  <Stack spacing={1.5}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Meeting Title (optional)"
                      value={newMeetingTitle}
                      onChange={(e) => setNewMeetingTitle(e.target.value)}
                    />
                    <Button
                      variant="contained"
                      fullWidth
                      startIcon={<Add />}
                      onClick={handleCreateMeeting}
                      disabled={creatingMeeting}
                    >
                      {creatingMeeting ? 'Creating...' : 'New Meeting'}
                    </Button>
                  </Stack>
                </Box>

                <Divider sx={{ my: 2.5, borderColor: 'var(--card-border)' }} />

                <Box component="form" onSubmit={handleJoinMeeting}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, color: 'var(--text-secondary)' }}>
                    Join with Code or Link
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="abc-defg-hij"
                      aria-label="Meeting code or invite link"
                      value={joinRoomId}
                      onChange={(e) => setJoinRoomId(e.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Keyboard sx={{ color: 'var(--text-muted)', fontSize: 18 }} />
                          </InputAdornment>
                        )
                      }}
                    />
                    <Button
                      type="submit"
                      variant="outlined"
                      disabled={joiningMeeting}
                      sx={{ borderColor: 'var(--card-border)', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}
                    >
                      {joiningMeeting ? '...' : 'Join'}
                    </Button>
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        {/* RIGHT COLUMN: MEETING HISTORY */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2.5, sm: 3.5 }, display: 'flex', flexDirection: 'column', minHeight: '500px' }}>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  justifyContent: 'space-between',
                  alignItems: { xs: 'stretch', sm: 'center' },
                  gap: 2,
                  mb: 3
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Meeting History
                </Typography>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    size="small"
                    placeholder="Search title or ID..."
                    aria-label="Search meetings"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Search sx={{ color: 'var(--text-muted)', fontSize: 18 }} />
                        </InputAdornment>
                      )
                    }}
                  />
                  <TextField
                    type="date"
                    size="small"
                    aria-label="Filter by date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <CalendarToday sx={{ color: 'var(--text-muted)', fontSize: 16 }} />
                        </InputAdornment>
                      )
                    }}
                  />
                  {dateFilter && (
                    <Button size="small" onClick={() => setDateFilter('')} sx={{ color: 'var(--text-secondary)' }}>
                      Clear
                    </Button>
                  )}
                </Stack>
              </Box>

              <Box sx={{ flexGrow: 1 }}>
                {loadingHistory ? (
                  <Stack spacing={2}>
                    {[1, 2, 3].map((n) => (
                      <Card key={n} variant="outlined" sx={{ boxShadow: 'none' }}>
                        <CardContent sx={{ p: 2.5 }}>
                          <Skeleton variant="text" width="45%" height={24} />
                          <Skeleton variant="text" width="75%" />
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                ) : history.length === 0 ? (
                  <Box sx={{ py: 8, textAlign: 'center' }}>
                    <HourglassEmpty sx={{ fontSize: 48, color: 'var(--text-muted)', mb: 1.5 }} />
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
                      No meetings found
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'var(--text-secondary)', maxWidth: '320px', mx: 'auto' }}>
                      {searchQuery || dateFilter
                        ? 'No meetings match your current search or date filter.'
                        : 'Create a new meeting or join an existing one to see your history here.'}
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.75}>
                    {history.map((meeting) => {
                      const isCreator = meeting.creator === user?.username;
                      return (
                        <Card key={meeting.roomId} variant="outlined" sx={{ boxShadow: 'none' }}>
                          <CardContent sx={{ p: 2.5 }}>
                            <Grid container spacing={2} alignItems="center">
                              <Grid item xs={12} sm={8}>
                                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                    {meeting.title}
                                  </Typography>
                                  <Chip
                                    label={meeting.status === 'ended' ? 'Ended' : 'Active'}
                                    size="small"
                                    color={meeting.status === 'ended' ? 'default' : 'success'}
                                    variant="outlined"
                                    sx={{ height: 20, fontSize: '0.7rem' }}
                                  />
                                </Stack>

                                <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ rowGap: 0.5 }}>
                                  <Stack direction="row" alignItems="center" spacing={0.5}>
                                    <EventNote sx={{ fontSize: 14, color: 'var(--text-muted)' }} />
                                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                                      {new Date(meeting.createdAt).toLocaleDateString(undefined, {
                                        month: 'short',
                                        day: 'numeric',
                                        year: 'numeric'
                                      })}
                                    </Typography>
                                  </Stack>

                                  <Stack direction="row" alignItems="center" spacing={0.5}>
                                    <AccessTime sx={{ fontSize: 14, color: 'var(--text-muted)' }} />
                                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                                      {formatDuration(meeting.duration)}
                                    </Typography>
                                  </Stack>

                                  <Stack direction="row" alignItems="center" spacing={0.5}>
                                    <PersonOutlined sx={{ fontSize: 14, color: 'var(--text-muted)' }} />
                                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                                      Host: @{meeting.creator}
                                    </Typography>
                                  </Stack>

                                  {meeting.messageCount > 0 && (
                                    <Stack direction="row" alignItems="center" spacing={0.5}>
                                      <ChatBubbleOutlined sx={{ fontSize: 14, color: 'var(--text-muted)' }} />
                                      <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                                        {meeting.messageCount} messages
                                      </Typography>
                                    </Stack>
                                  )}
                                </Stack>

                                {meeting.lastMessage && (
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      display: 'block',
                                      mt: 1,
                                      color: 'var(--text-secondary)',
                                      fontStyle: 'italic'
                                    }}
                                  >
                                    Last message from @{meeting.lastMessage.sender}: {meeting.lastMessage.text}
                                  </Typography>
                                )}
                              </Grid>

                              <Grid
                                item
                                xs={12}
                                sm={4}
                                sx={{ display: 'flex', justifyContent: { xs: 'flex-start', sm: 'flex-end' }, gap: 0.5 }}
                              >
                                <Tooltip title="Copy Invite Link">
                                  <IconButton
                                    size="small"
                                    aria-label="Copy invite link"
                                    onClick={() => handleCopyInviteLink(meeting.roomId)}
                                    sx={{ color: 'var(--text-secondary)' }}
                                  >
                                    <ContentCopy fontSize="small" />
                                  </IconButton>
                                </Tooltip>

                                <Tooltip title="Join Room">
                                  <IconButton
                                    size="small"
                                    aria-label="Join room"
                                    onClick={() => navigate(`/meet/${meeting.roomId}`)}
                                    sx={{ color: 'var(--primary)' }}
                                  >
                                    <Replay fontSize="small" />
                                  </IconButton>
                                </Tooltip>

                                {isCreator && (
                                  <Tooltip title="Delete Meeting">
                                    <IconButton
                                      size="small"
                                      aria-label="Delete meeting"
                                      onClick={() => handleDeleteHistory(meeting.roomId)}
                                      sx={{ color: 'var(--danger)' }}
                                    >
                                      <DeleteOutlined fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                              </Grid>
                            </Grid>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </Stack>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={handleCloseToast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={handleCloseToast} severity={toast.severity} sx={{ width: '100%', borderRadius: '10px' }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default Dashboard;
