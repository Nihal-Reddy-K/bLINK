import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
  Box,
  Container,
  Divider,
  ListItemIcon,
  useMediaQuery,
  Drawer,
  List,
  ListItem,
  ListItemText,
  ListItemButton
} from '@mui/material';
import {
  Menu as MenuIcon,
  Brightness4,
  Brightness7,
  Logout,
  Dashboard as DashboardIcon,
  Person,
  Videocam,
  Close
} from '@mui/icons-material';
import { getAvatarProps } from '../utils/avatar';

const Navbar = () => {
  const { user, logout, themeMode, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width:900px)');

  const [anchorEl, setAnchorEl] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    handleMenuClose();
    await logout();
    navigate('/');
  };

  const handleDrawerToggle = () => {
    setMobileOpen((prev) => !prev);
  };

  const isMenuOpen = Boolean(anchorEl);
  const isLandingPage = location.pathname === '/';

  const links = user
    ? [
        { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon fontSize="small" /> },
        { label: 'Profile Settings', path: '/profile', icon: <Person fontSize="small" /> }
      ]
    : [
        { label: 'Features', path: '/#features' },
        { label: 'Security', path: '/#why' },
        { label: 'About', path: '/#about' }
      ];

  const handleNavClick = (path) => {
    if (path.startsWith('/#')) {
      const id = path.substring(2);
      if (!isLandingPage) {
        navigate('/');
        setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate(path);
    }
    setMobileOpen(false);
  };

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: 'var(--surface-elevated)',
          borderBottom: '1px solid var(--card-border)',
          color: 'var(--text-primary)',
          top: 0,
          zIndex: 1100
        }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', height: '68px' }}>
            <Box
              component="button"
              onClick={() => navigate(user ? '/dashboard' : '/')}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                cursor: 'pointer',
                background: 'none',
                border: 'none',
                p: 0,
                color: 'inherit'
              }}
              aria-label="bLINK Home"
            >
              <Box
                sx={{
                  backgroundColor: 'var(--primary)',
                  borderRadius: '9px',
                  p: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Videocam sx={{ color: '#ffffff', fontSize: 22 }} />
              </Box>
              <Typography variant="h6" noWrap sx={{ fontWeight: 800, fontSize: '1.3rem', letterSpacing: '-0.02em' }}>
                bLINK
              </Typography>
            </Box>

            {!isMobile && (
              <Box component="nav" aria-label="Main navigation" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {links.map((link) => (
                  <Button
                    key={link.label}
                    onClick={() => handleNavClick(link.path)}
                    sx={{
                      color: location.pathname === link.path ? 'var(--primary)' : 'var(--text-secondary)',
                      fontWeight: location.pathname === link.path ? 600 : 500,
                      '&:hover': {
                        color: 'var(--text-primary)',
                        backgroundColor: 'rgba(var(--primary-rgb), 0.06)'
                      }
                    }}
                  >
                    {link.label}
                  </Button>
                ))}
              </Box>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton
                onClick={toggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                sx={{ color: 'var(--text-secondary)' }}
              >
                {themeMode === 'dark' ? <Brightness7 fontSize="small" /> : <Brightness4 fontSize="small" />}
              </IconButton>

              {user ? (
                <>
                  <IconButton
                    onClick={handleProfileMenuOpen}
                    aria-label="Open user menu"
                    sx={{ p: 0.25, border: '1px solid var(--card-border)' }}
                  >
                    <Avatar {...getAvatarProps(user.name || user.username, { width: 34, height: 34, fontSize: '0.9rem' })} />
                  </IconButton>

                  <Menu
                    anchorEl={anchorEl}
                    open={isMenuOpen}
                    onClose={handleMenuClose}
                    transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                    anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                    PaperProps={{
                      sx: {
                        mt: 1,
                        width: 220,
                        backgroundColor: 'var(--surface-elevated)',
                        border: '1px solid var(--card-border)',
                        color: 'var(--text-primary)',
                        boxShadow: 'var(--glass-shadow)',
                        borderRadius: '12px'
                      }
                    }}
                  >
                    <Box sx={{ px: 2, py: 1.25 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                        {user.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                        @{user.username}
                      </Typography>
                    </Box>
                    <Divider sx={{ borderColor: 'var(--card-border)' }} />
                    <MenuItem
                      onClick={() => {
                        handleMenuClose();
                        navigate('/dashboard');
                      }}
                    >
                      <ListItemIcon>
                        <DashboardIcon fontSize="small" sx={{ color: 'var(--text-secondary)' }} />
                      </ListItemIcon>
                      Dashboard
                    </MenuItem>
                    <MenuItem
                      onClick={() => {
                        handleMenuClose();
                        navigate('/profile');
                      }}
                    >
                      <ListItemIcon>
                        <Person fontSize="small" sx={{ color: 'var(--text-secondary)' }} />
                      </ListItemIcon>
                      Profile &amp; Settings
                    </MenuItem>
                    <Divider sx={{ borderColor: 'var(--card-border)' }} />
                    <MenuItem onClick={handleLogout} sx={{ color: 'var(--danger)' }}>
                      <ListItemIcon>
                        <Logout fontSize="small" sx={{ color: 'var(--danger)' }} />
                      </ListItemIcon>
                      Log out
                    </MenuItem>
                  </Menu>
                </>
              ) : (
                !isMobile && (
                  <>
                    <Button onClick={() => navigate('/login')} sx={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                      Sign In
                    </Button>
                    <Button variant="contained" onClick={() => navigate('/register')}>
                      Get Started
                    </Button>
                  </>
                )
              )}

              {isMobile && (
                <IconButton onClick={handleDrawerToggle} aria-label="Open navigation menu" color="inherit">
                  <MenuIcon />
                </IconButton>
              )}
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        PaperProps={{
          sx: {
            width: '280px',
            backgroundColor: 'var(--surface-elevated)',
            borderLeft: '1px solid var(--card-border)',
            color: 'var(--text-primary)',
            p: 2
          }
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            bLINK
          </Typography>
          <IconButton onClick={handleDrawerToggle} aria-label="Close navigation menu">
            <Close />
          </IconButton>
        </Box>
        <List sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {links.map((link) => (
            <ListItem key={link.label} disablePadding>
              <ListItemButton onClick={() => handleNavClick(link.path)} sx={{ borderRadius: '10px' }}>
                {link.icon && <ListItemIcon sx={{ minWidth: '36px' }}>{link.icon}</ListItemIcon>}
                <ListItemText primary={link.label} />
              </ListItemButton>
            </ListItem>
          ))}
          {!user && (
            <>
              <Divider sx={{ my: 2, borderColor: 'var(--card-border)' }} />
              <ListItem disablePadding>
                <ListItemButton
                  onClick={() => handleNavClick('/login')}
                  sx={{ borderRadius: '10px', justifyContent: 'center', border: '1px solid var(--card-border)', mb: 1 }}
                >
                  <ListItemText primary="Sign In" sx={{ textAlign: 'center' }} />
                </ListItemButton>
              </ListItem>
              <ListItem disablePadding>
                <ListItemButton
                  onClick={() => handleNavClick('/register')}
                  sx={{ borderRadius: '10px', justifyContent: 'center', backgroundColor: 'var(--primary)', color: '#fff' }}
                >
                  <ListItemText primary="Get Started" sx={{ textAlign: 'center' }} />
                </ListItemButton>
              </ListItem>
            </>
          )}
        </List>
      </Drawer>
    </>
  );
};

export default Navbar;
