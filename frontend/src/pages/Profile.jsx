import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Avatar,
  Grid,
  Stack,
  Divider,
  Switch,
  FormControlLabel,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Snackbar,
  Alert,
  CircularProgress,
  Skeleton
} from '@mui/material';
import {
  Save,
  ArrowBack,
  VideoSettings,
  Settings,
  ShowChart
} from '@mui/icons-material';
import { getAvatarProps } from '../utils/avatar';

const Profile = () => {
  const { user, updateProfile, getProfileStats } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [stats, setStats] = useState({ totalMeetings: 0, totalHours: 0, totalMinutes: 0 });
  const [loadingStats, setLoadingStats] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [defaultCameraOn, setDefaultCameraOn] = useState(
    () => user?.preferences?.defaultCameraOn ?? localStorage.getItem('blink_setting_camera') !== 'false'
  );
  const [defaultMicOn, setDefaultMicOn] = useState(
    () => user?.preferences?.defaultMicOn ?? localStorage.getItem('blink_setting_mic') !== 'false'
  );
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(
    () => user?.preferences?.waitingRoomEnabled ?? localStorage.getItem('blink_setting_waitingroom') === 'true'
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => user?.preferences?.notificationsEnabled ?? localStorage.getItem('blink_setting_notifications') !== 'false'
  );
  const [preferredVideoDevice, setPreferredVideoDevice] = useState(
    () => user?.preferences?.preferredVideoDevice || localStorage.getItem('blink_preferred_video') || ''
  );
  const [preferredAudioDevice, setPreferredAudioDevice] = useState(
    () => user?.preferences?.preferredAudioDevice || localStorage.getItem('blink_preferred_audio') || ''
  );

  const [videoDevices, setVideoDevices] = useState([]);
  const [audioDevices, setAudioDevices] = useState([]);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });

  useEffect(() => {
    let active = true;
    getProfileStats()
      .then((data) => {
        if (active && data?.success) {
          setStats(data.stats);
        }
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, [getProfileStats]);

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
        setAudioDevices(devices.filter((d) => d.kind === 'audioinput'));
      })
      .catch(() => {});
  }, []);

  const handleCloseToast = () => {
    setToast((prev) => ({ ...prev, open: false }));
  };

  const persistPreferences = async (nextPrefs, feedbackMessage) => {
    localStorage.setItem('blink_setting_camera', String(nextPrefs.defaultCameraOn));
    localStorage.setItem('blink_setting_mic', String(nextPrefs.defaultMicOn));
    localStorage.setItem('blink_setting_waitingroom', String(nextPrefs.waitingRoomEnabled));
    localStorage.setItem('blink_setting_notifications', String(nextPrefs.notificationsEnabled));
    localStorage.setItem('blink_preferred_video', nextPrefs.preferredVideoDevice || '');
    localStorage.setItem('blink_preferred_audio', nextPrefs.preferredAudioDevice || '');

    const result = await updateProfile(undefined, undefined, nextPrefs);
    if (result.success) {
      setToast({ open: true, message: feedbackMessage, severity: 'success' });
    } else {
      setToast({ open: true, message: result.message || 'Failed to save preferences', severity: 'error' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      setToast({ open: true, message: 'Display name must be at least 2 characters', severity: 'warning' });
      return;
    }

    setIsSaving(true);
    const result = await updateProfile(name.trim(), user?.avatar || 'avatar1', {
      defaultCameraOn,
      defaultMicOn,
      waitingRoomEnabled,
      notificationsEnabled,
      preferredVideoDevice,
      preferredAudioDevice
    });
    setIsSaving(false);

    if (result.success) {
      setToast({ open: true, message: 'Profile and preferences saved', severity: 'success' });
    } else {
      setToast({ open: true, message: result.message || 'Failed to update profile', severity: 'error' });
    }
  };

  const currentPrefs = {
    defaultCameraOn,
    defaultMicOn,
    waitingRoomEnabled,
    notificationsEnabled,
    preferredVideoDevice,
    preferredAudioDevice
  };

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 5 } }}>
      <Box sx={{ mb: 3 }} className="animate-fade-in">
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/dashboard')} sx={{ color: 'var(--text-secondary)' }}>
          Back to Dashboard
        </Button>
      </Box>

      <Grid container spacing={3} className="animate-fade-in">
        <Grid size={{ xs: 12, md: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Settings sx={{ color: 'var(--primary)' }} /> Profile &amp; Account
              </Typography>

              <Box component="form" onSubmit={handleSaveProfile}>
                <Stack spacing={3}>
                  <Stack direction="row" spacing={2.5} alignItems="center">
                    <Avatar
                      {...getAvatarProps(name || user?.username, {
                        width: 68,
                        height: 68,
                        fontSize: '1.8rem'
                      })}
                    />
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        {name || user?.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                        @{user?.username}
                      </Typography>
                    </Box>
                  </Stack>

                  <Divider sx={{ borderColor: 'var(--card-border)' }} />

                  <TextField
                    label="Display Name"
                    fullWidth
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />

                  <TextField
                    label="Username"
                    fullWidth
                    value={user?.username || ''}
                    disabled
                    helperText="Usernames are permanent identifiers."
                  />

                  <FormControl fullWidth size="small">
                    <InputLabel id="pref-camera-label">Preferred Camera</InputLabel>
                    <Select
                      labelId="pref-camera-label"
                      value={videoDevices.some((d) => d.deviceId === preferredVideoDevice) ? preferredVideoDevice : ''}
                      label="Preferred Camera"
                      onChange={(e) => setPreferredVideoDevice(e.target.value)}
                    >
                      <MenuItem value="">System Default</MenuItem>
                      {videoDevices.map((d) => (
                        <MenuItem key={d.deviceId} value={d.deviceId}>
                          {d.label || `Camera (${d.deviceId.slice(0, 6)})`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl fullWidth size="small">
                    <InputLabel id="pref-mic-label">Preferred Microphone</InputLabel>
                    <Select
                      labelId="pref-mic-label"
                      value={audioDevices.some((d) => d.deviceId === preferredAudioDevice) ? preferredAudioDevice : ''}
                      label="Preferred Microphone"
                      onChange={(e) => setPreferredAudioDevice(e.target.value)}
                    >
                      <MenuItem value="">System Default</MenuItem>
                      {audioDevices.map((d) => (
                        <MenuItem key={d.deviceId} value={d.deviceId}>
                          {d.label || `Microphone (${d.deviceId.slice(0, 6)})`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={isSaving ? <CircularProgress size={18} color="inherit" /> : <Save />}
                    disabled={isSaving}
                    sx={{ py: 1.3 }}
                  >
                    Save Changes
                  </Button>
                </Stack>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={3}>
            <Card>
              <CardContent sx={{ p: 3.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ShowChart sx={{ color: 'var(--secondary)' }} /> Activity Summary
                </Typography>

                <Stack spacing={2}>
                  <Box>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Meetings Attended
                    </Typography>
                    {loadingStats ? (
                      <Skeleton variant="text" width="40%" height={32} />
                    ) : (
                      <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        {stats.totalMeetings}
                      </Typography>
                    )}
                  </Box>
                  <Box>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Total Time
                    </Typography>
                    {loadingStats ? (
                      <Skeleton variant="text" width="40%" height={32} />
                    ) : (
                      <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        {stats.totalHours} hrs ({stats.totalMinutes} mins)
                      </Typography>
                    )}
                  </Box>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent sx={{ p: 3.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <VideoSettings sx={{ color: 'var(--primary)' }} /> Meeting Preferences
                </Typography>

                <Stack spacing={1.5}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={defaultCameraOn}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setDefaultCameraOn(val);
                          persistPreferences({ ...currentPrefs, defaultCameraOn: val }, `Default camera ${val ? 'enabled' : 'disabled'}`);
                        }}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Default Camera On</Typography>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>Join calls with video active</Typography>
                      </Box>
                    }
                  />

                  <FormControlLabel
                    control={
                      <Switch
                        checked={defaultMicOn}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setDefaultMicOn(val);
                          persistPreferences({ ...currentPrefs, defaultMicOn: val }, `Default microphone ${val ? 'enabled' : 'disabled'}`);
                        }}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Default Microphone On</Typography>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>Join calls unmuted</Typography>
                      </Box>
                    }
                  />

                  <FormControlLabel
                    control={
                      <Switch
                        checked={waitingRoomEnabled}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setWaitingRoomEnabled(val);
                          persistPreferences({ ...currentPrefs, waitingRoomEnabled: val }, `Waiting room ${val ? 'enabled' : 'disabled'}`);
                        }}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Waiting Room</Typography>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>Require host approval for new rooms</Typography>
                      </Box>
                    }
                  />

                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationsEnabled}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setNotificationsEnabled(val);
                          persistPreferences({ ...currentPrefs, notificationsEnabled: val }, `Notifications ${val ? 'enabled' : 'disabled'}`);
                        }}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Chat Notifications</Typography>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>Show unread message badges</Typography>
                      </Box>
                    }
                  />
                </Stack>
              </CardContent>
            </Card>
          </Stack>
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

export default Profile;
