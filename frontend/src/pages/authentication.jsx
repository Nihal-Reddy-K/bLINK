import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  IconButton,
  InputAdornment,
  Alert,
  Snackbar,
  CircularProgress,
  Container,
  Tabs,
  Tab
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  LockOutlined,
  PersonOutlined,
  ArrowBack,
  BadgeOutlined
} from '@mui/icons-material';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;

const Authentication = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const mode = location.pathname === '/register' ? 'signup' : 'signin';

  // Form states
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Feedback states
  const [validationError, setValidationError] = useState('');
  const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });

  const isSignUp = mode === 'signup';

  const handleModeChange = (_event, newMode) => {
    setValidationError('');
    navigate(newMode === 'signup' ? '/register' : '/login', { replace: true });
  };

  const handleCloseToast = () => {
    setToast((prev) => ({ ...prev, open: false }));
  };

  const validateForm = () => {
    if (isSignUp) {
      if (!name.trim() || name.trim().length < 2) {
        return 'Full name must be at least 2 characters.';
      }
      if (!username.trim()) {
        return 'Username is required.';
      }
      if (!USERNAME_REGEX.test(username.trim())) {
        return 'Username must be 3-30 characters using letters, numbers, or underscores.';
      }
    } else {
      if (!username.trim()) {
        return 'Username is required.';
      }
    }

    if (!password) {
      return 'Password is required.';
    }
    if (password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errorMsg = validateForm();
    if (errorMsg) {
      setValidationError(errorMsg);
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    const result = isSignUp
      ? await register(name.trim(), username.trim().toLowerCase(), password, 'avatar1')
      : await login(username.trim().toLowerCase(), password);

    setIsSubmitting(false);

    if (result.success) {
      setToast({
        open: true,
        message: isSignUp ? 'Account created! Redirecting to dashboard...' : 'Signed in successfully!',
        severity: 'success'
      });
      navigate('/dashboard');
    } else {
      setValidationError(result.message || (isSignUp ? 'Registration failed' : 'Login failed'));
    }
  };

  return (
    <Container
      maxWidth="xs"
      sx={{
        minHeight: 'calc(100vh - 68px)',
        display: 'flex',
        alignItems: 'center',
        py: { xs: 4, sm: 6 }
      }}
    >
      <Box sx={{ width: '100%' }} className="animate-fade-in">
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate('/')}
          sx={{ mb: 2.5, color: 'var(--text-secondary)', px: 1 }}
        >
          Back to Home
        </Button>

        <Card sx={{ width: '100%' }}>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.75 }}>
                {isSignUp ? 'Create your account' : 'Welcome back'}
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                {isSignUp
                  ? 'Start hosting secure video meetings with bLINK'
                  : 'Sign in to your bLINK workspace'}
              </Typography>
            </Box>

            <Tabs
              value={mode}
              onChange={handleModeChange}
              variant="fullWidth"
              aria-label="Authentication mode"
              sx={{
                mb: 3,
                borderBottom: '1px solid var(--card-border)',
                '& .MuiTab-root': {
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: '0.95rem'
                }
              }}
            >
              <Tab label="Sign In" value="signin" />
              <Tab label="Sign Up" value="signup" />
            </Tabs>

            {validationError && (
              <Alert severity="error" role="alert" sx={{ mb: 2.5, borderRadius: '10px' }}>
                {validationError}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {isSignUp && (
                  <TextField
                    label="Full Name"
                    name="name"
                    autoComplete="name"
                    fullWidth
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <BadgeOutlined sx={{ color: 'var(--text-muted)', fontSize: 20 }} />
                        </InputAdornment>
                      )
                    }}
                  />
                )}

                <TextField
                  label="Username"
                  name="username"
                  autoComplete="username"
                  fullWidth
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  helperText={isSignUp ? '3–30 characters: letters, numbers, and underscores only' : undefined}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <PersonOutlined sx={{ color: 'var(--text-muted)', fontSize: 20 }} />
                      </InputAdornment>
                    )
                  }}
                />

                <TextField
                  label="Password"
                  name="password"
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  type={showPassword ? 'text' : 'password'}
                  fullWidth
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlined sx={{ color: 'var(--text-muted)', fontSize: 20 }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          edge="end"
                        >
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    )
                  }}
                />

                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={isSubmitting}
                  sx={{ py: 1.4, mt: 1 }}
                >
                  {isSubmitting ? (
                    <CircularProgress size={22} color="inherit" />
                  ) : isSignUp ? (
                    'Create Account'
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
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

export default Authentication;
