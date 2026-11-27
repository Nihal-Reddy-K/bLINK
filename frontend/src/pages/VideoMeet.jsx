import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import { useAuth } from '../contexts/AuthContext';
import api, { getSocketBaseUrl } from '../services/api';
import { getAvatarProps } from '../utils/avatar';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  IconButton,
  Button,
  TextField,
  Avatar,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Badge,
  Tooltip,
  Paper,
  InputAdornment,
  CircularProgress,
  Container,
  Alert,
  Snackbar,
  Chip
} from '@mui/material';
import {
  Mic,
  MicOff,
  Videocam,
  VideocamOff,
  ScreenShare,
  StopScreenShare,
  CallEnd,
  Chat,
  People,
  Send,
  PanTool,
  EmojiEmotions,
  ContentCopy,
  Close,
  Fullscreen,
  FullscreenExit,
  Settings,
  PhotoFilter
} from '@mui/icons-material';

const getIceServersConfig = () => {
  const stunEnv = import.meta.env.VITE_STUN_URLS;
  const stunUrls = stunEnv
    ? stunEnv.split(',').map((u) => u.trim()).filter(Boolean)
    : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'];

  const iceServers = stunUrls.map((urls) => ({ urls }));

  const turnUrl = import.meta.env.VITE_TURN_URL;
  const turnUsername = import.meta.env.VITE_TURN_USERNAME;
  const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL;

  if (turnUrl) {
    const turnEntry = { urls: turnUrl };
    if (turnUsername) turnEntry.username = turnUsername;
    if (turnCredential) turnEntry.credential = turnCredential;
    iceServers.push(turnEntry);
  }

  return { iceServers };
};

const RemoteVideo = ({ stream }) => {
  return (
    <video
      ref={(el) => {
        if (el && stream && el.srcObject !== stream) {
          el.srcObject = stream;
        }
      }}
      autoPlay
      playsInline
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover'
      }}
    />
  );
};

const VideoMeet = () => {
  const { roomId } = useParams();
  const cleanRoomId = (roomId || '').trim().toLowerCase();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Socket & WebRTC references
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const pcs = useRef({});
  const remoteStreams = useRef({});
  const candidateQueues = useRef({});
  const audioContextRef = useRef(null);
  const micVolumeInterval = useRef(null);
  const typingTimeoutRef = useRef(null);
  const chatBottomRef = useRef(null);
  const sidebarTabRef = useRef('');

  // Meeting & layout states
  const [meetingLoading, setMeetingLoading] = useState(true);
  const [meetingError, setMeetingError] = useState('');
  const [meetingJoined, setMeetingJoined] = useState(false);
  const [showDeviceSetup, setShowDeviceSetup] = useState(true);
  const [waitingRoomStatus, setWaitingRoomStatus] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('Meeting Room');
  const [meetingCreator, setMeetingCreator] = useState('');
  const [meetingWaitingRoomEnabled, setMeetingWaitingRoomEnabled] = useState(false);

  // Media & device states
  const [mediaWarning, setMediaWarning] = useState('');
  const [videoDevices, setVideoDevices] = useState([]);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedVideoDevice, setSelectedVideoDevice] = useState(
    () => user?.preferences?.preferredVideoDevice || localStorage.getItem('blink_preferred_video') || ''
  );
  const [selectedAudioDevice, setSelectedAudioDevice] = useState(
    () => user?.preferences?.preferredAudioDevice || localStorage.getItem('blink_preferred_audio') || ''
  );

  const [videoEnabled, setVideoEnabled] = useState(
    () => user?.preferences?.defaultCameraOn ?? localStorage.getItem('blink_setting_camera') !== 'false'
  );
  const [audioEnabled, setAudioEnabled] = useState(
    () => user?.preferences?.defaultMicOn ?? localStorage.getItem('blink_setting_mic') !== 'false'
  );
  const [screenSharing, setScreenSharing] = useState(false);
  const [backgroundBlur, setBackgroundBlur] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [localStream, setLocalStream] = useState(null);

  // Sidebars & participants
  const [sidebarTab, setSidebarTab] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [participants, setParticipants] = useState([]);
  const [waitingParticipants, setWaitingParticipants] = useState([]);
  const [peerStreams, setPeerStreams] = useState({});
  const [peerConnectionStates, setPeerConnectionStates] = useState({});

  // Chat & reactions
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [typingPeers, setTypingPeers] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const [activeReactions, setActiveReactions] = useState([]);

  // Timer, fullscreen, dialogs & toast
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });

  // Remote video handling – ontrack event added to each peer connection
    const handleOnTrack = (socketId) => (event) => {
      const remoteStream = event.streams?.[0];
      if (!remoteStream) return;
      remoteStreams.current[socketId] = remoteStream;
      // Create or reuse a video element for this remote participant
      let videoEl = document.getElementById(`remote-video-${socketId}`);
      if (!videoEl) {
        // Dynamically create a video container if missing (fallback)
        const container = document.createElement('div');
        container.id = `remote-container-${socketId}`;
        container.style = 'position:relative;width:100%;height:100%';
        videoEl = document.createElement('video');
        videoEl.id = `remote-video-${socketId}`;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.style = 'width:100%;height:100%;object-fit:cover';
        container.appendChild(videoEl);
        document.getElementById('remote-videos-root').appendChild(container);
      }
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
    };

    // Register ontrack for existing connections
    Object.keys(pcs.current).forEach((sid) => {
      const pc = pcs.current[sid];
      if (pc) pc.ontrack = handleOnTrack(sid);
    });

    // Register on new peer join
    socketRef.current?.on('peer-joined', ({ socketId }) => {
      const pc = pcs.current[socketId];
      if (pc) pc.ontrack = handleOnTrack(socketId);
    });
    sidebarTabRef.current = sidebarTab;
  }, [sidebarTab]);

  // Keep local video element synced with active stream
  // Remote video handling – ontrack event added to each peer connection
    const handleOnTrack = (socketId) => (event) => {
      const remoteStream = event.streams?.[0];
      if (!remoteStream) return;
      remoteStreams.current[socketId] = remoteStream;
      // Create or reuse a video element for this remote participant
      let videoEl = document.getElementById(`remote-video-${socketId}`);
      if (!videoEl) {
        // Dynamically create a video container if missing (fallback)
        const container = document.createElement('div');
        container.id = `remote-container-${socketId}`;
        container.style = 'position:relative;width:100%;height:100%';
        videoEl = document.createElement('video');
        videoEl.id = `remote-video-${socketId}`;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.style = 'width:100%;height:100%;object-fit:cover';
        container.appendChild(videoEl);
        document.getElementById('remote-videos-root').appendChild(container);
      }
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
    };

    // Register ontrack for existing connections
    Object.keys(pcs.current).forEach((sid) => {
      const pc = pcs.current[sid];
      if (pc) pc.ontrack = handleOnTrack(sid);
    });

    // Register on new peer join
    socketRef.current?.on('peer-joined', ({ socketId }) => {
      const pc = pcs.current[socketId];
      if (pc) pc.ontrack = handleOnTrack(socketId);
    });
    const el = localVideoRef.current;
    if (!el) return;
    const activeStream = screenSharing && screenStreamRef.current ? screenStreamRef.current : localStream;
    if (activeStream && el.srcObject !== activeStream) {
      el.srcObject = activeStream;
    }
  }, [localStream, screenSharing, showDeviceSetup, meetingJoined]);

  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }

    setScreenSharing(false);

    const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
    if (cameraTrack) {
      for (const socketId of Object.keys(pcs.current)) {
        const senders = pcs.current[socketId].getSenders();
        const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(cameraTrack).catch(() => {});
        }
      }
    }

    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }

    if (socketRef.current) {
      socketRef.current.emit('toggle-media', {
        roomId: cleanRoomId,
        type: 'screenShare',
        status: false
      });
    }
  }, [cleanRoomId]);

  const cleanupResources = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('leave-room', { roomId: cleanRoomId });
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }

    if (micVolumeInterval.current) {
      clearInterval(micVolumeInterval.current);
      micVolumeInterval.current = null;
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    for (const socketId of Object.keys(pcs.current)) {
      pcs.current[socketId].close();
    }
    pcs.current = {};
    remoteStreams.current = {};
    candidateQueues.current = {};
    setPeerStreams({});
    setPeerConnectionStates({});
    setLocalStream(null);
  }, [cleanRoomId]);

  const startLocalPreview = useCallback(
    async (videoDeviceId, audioDeviceId) => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaWarning('Your browser does not support camera/microphone capture.');
        return null;
      }

      const videoConstraint = videoDeviceId ? { deviceId: { exact: videoDeviceId } } : true;
      const audioConstraint = audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: audioConstraint });
        setMediaWarning('');
      } catch {
        // Fallback to audio-only if camera is unavailable or denied
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: audioConstraint });
          setVideoEnabled(false);
          setMediaWarning('Camera unavailable or permission denied. Joined with audio only.');
        } catch {
          // Fallback to video-only if mic is unavailable or denied
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
            setAudioEnabled(false);
            setMediaWarning('Microphone unavailable or permission denied. Joined with video only.');
          } catch {
            setVideoEnabled(false);
            setAudioEnabled(false);
            setMediaWarning('Camera and microphone access denied or unavailable. You can still use chat.');
            return null;
          }
        }
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      stream.getVideoTracks().forEach((track) => {
        track.enabled = videoEnabled;
      });
      stream.getAudioTracks().forEach((track) => {
        track.enabled = audioEnabled;
      });

      // Replace tracks on any active peer connections (live device switch)
      const newVideoTrack = stream.getVideoTracks()[0];
      const newAudioTrack = stream.getAudioTracks()[0];
      for (const socketId of Object.keys(pcs.current)) {
        const senders = pcs.current[socketId].getSenders();
        if (newVideoTrack) {
          const vs = senders.find((s) => s.track?.kind === 'video');
          if (vs) vs.replaceTrack(newVideoTrack).catch(() => {});
        }
        if (newAudioTrack) {
          const as = senders.find((s) => s.track?.kind === 'audio');
          if (as) as.replaceTrack(newAudioTrack).catch(() => {});
        }
      }

      return stream;
    },
    [audioEnabled, videoEnabled]
  );

  const enumerateDevices = useCallback(async () => {
    try {
      await startLocalPreview(selectedVideoDevice, selectedAudioDevice);
      if (navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        const audioInputs = devices.filter((d) => d.kind === 'audioinput');
        setVideoDevices(videoInputs);
        setAudioDevices(audioInputs);

        if (!selectedVideoDevice && videoInputs.length > 0) {
          setSelectedVideoDevice(videoInputs[0].deviceId);
        }
        if (!selectedAudioDevice && audioInputs.length > 0) {
          setSelectedAudioDevice(audioInputs[0].deviceId);
        }
      }
    } catch (err) {
      console.error('Error enumerating devices:', err);
    }
  }, [selectedAudioDevice, selectedVideoDevice, startLocalPreview]);

  // Remote video handling – ontrack event added to each peer connection
    const handleOnTrack = (socketId) => (event) => {
      const remoteStream = event.streams?.[0];
      if (!remoteStream) return;
      remoteStreams.current[socketId] = remoteStream;
      // Create or reuse a video element for this remote participant
      let videoEl = document.getElementById(`remote-video-${socketId}`);
      if (!videoEl) {
        // Dynamically create a video container if missing (fallback)
        const container = document.createElement('div');
        container.id = `remote-container-${socketId}`;
        container.style = 'position:relative;width:100%;height:100%';
        videoEl = document.createElement('video');
        videoEl.id = `remote-video-${socketId}`;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.style = 'width:100%;height:100%;object-fit:cover';
        container.appendChild(videoEl);
        document.getElementById('remote-videos-root').appendChild(container);
      }
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
    };

    // Register ontrack for existing connections
    Object.keys(pcs.current).forEach((sid) => {
      const pc = pcs.current[sid];
      if (pc) pc.ontrack = handleOnTrack(sid);
    });

    // Register on new peer join
    socketRef.current?.on('peer-joined', ({ socketId }) => {
      const pc = pcs.current[socketId];
      if (pc) pc.ontrack = handleOnTrack(socketId);
    });
    let active = true;
    api
      .get(`/meetings/${cleanRoomId}`)
      .then((response) => {
        if (!active) return;
        if (response.data.success) {
          setMeetingTitle(response.data.meeting.title);
          setMeetingCreator(response.data.meeting.creator);
          setMeetingWaitingRoomEnabled(Boolean(response.data.meeting.waitingRoomEnabled));
          setMessages(response.data.messages || []);
          setMeetingError('');
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err.response?.data?.message || 'Meeting room not found or unavailable.';
        setMeetingError(msg);
      })
      .finally(() => {
        if (active) setMeetingLoading(false);
      });

    Promise.resolve().then(() => {
      if (active) enumerateDevices();
    });
    return () => {
      active = false;
      cleanupResources();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanRoomId]);

  // Remote video handling – ontrack event added to each peer connection
    const handleOnTrack = (socketId) => (event) => {
      const remoteStream = event.streams?.[0];
      if (!remoteStream) return;
      remoteStreams.current[socketId] = remoteStream;
      // Create or reuse a video element for this remote participant
      let videoEl = document.getElementById(`remote-video-${socketId}`);
      if (!videoEl) {
        // Dynamically create a video container if missing (fallback)
        const container = document.createElement('div');
        container.id = `remote-container-${socketId}`;
        container.style = 'position:relative;width:100%;height:100%';
        videoEl = document.createElement('video');
        videoEl.id = `remote-video-${socketId}`;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.style = 'width:100%;height:100%;object-fit:cover';
        container.appendChild(videoEl);
        document.getElementById('remote-videos-root').appendChild(container);
      }
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
    };

    // Register ontrack for existing connections
    Object.keys(pcs.current).forEach((sid) => {
      const pc = pcs.current[sid];
      if (pc) pc.ontrack = handleOnTrack(sid);
    });

    // Register on new peer join
    socketRef.current?.on('peer-joined', ({ socketId }) => {
      const pc = pcs.current[socketId];
      if (pc) pc.ontrack = handleOnTrack(socketId);
    });
    if (!meetingJoined) return;
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [meetingJoined]);

  // Remote video handling – ontrack event added to each peer connection
    const handleOnTrack = (socketId) => (event) => {
      const remoteStream = event.streams?.[0];
      if (!remoteStream) return;
      remoteStreams.current[socketId] = remoteStream;
      // Create or reuse a video element for this remote participant
      let videoEl = document.getElementById(`remote-video-${socketId}`);
      if (!videoEl) {
        // Dynamically create a video container if missing (fallback)
        const container = document.createElement('div');
        container.id = `remote-container-${socketId}`;
        container.style = 'position:relative;width:100%;height:100%';
        videoEl = document.createElement('video');
        videoEl.id = `remote-video-${socketId}`;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.style = 'width:100%;height:100%;object-fit:cover';
        container.appendChild(videoEl);
        document.getElementById('remote-videos-root').appendChild(container);
      }
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
    };

    // Register ontrack for existing connections
    Object.keys(pcs.current).forEach((sid) => {
      const pc = pcs.current[sid];
      if (pc) pc.ontrack = handleOnTrack(sid);
    });

    // Register on new peer join
    socketRef.current?.on('peer-joined', ({ socketId }) => {
      const pc = pcs.current[socketId];
      if (pc) pc.ontrack = handleOnTrack(socketId);
    });
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sidebarTab]);

  const handleCreateMissingRoom = async () => {
    setMeetingLoading(true);
    try {
      const res = await api.post('/meetings', {
        roomId: cleanRoomId,
        title: `Meeting - ${cleanRoomId}`
      });
      if (res.data.success) {
        setMeetingError('');
        setMeetingTitle(res.data.meeting.title);
        setMeetingCreator(res.data.meeting.creator);
        setMeetingWaitingRoomEnabled(Boolean(res.data.meeting.waitingRoomEnabled));
      }
    } catch (err) {
      setMeetingError(err.response?.data?.message || 'Failed to create meeting room.');
    } finally {
      setMeetingLoading(false);
    }
  };

  const processQueuedCandidates = async (socketId) => {
    const pc = pcs.current[socketId];
    const queue = candidateQueues.current[socketId];
    if (pc && queue && queue.length > 0) {
      for (const candidate of queue) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('Error adding queued ICE candidate:', err);
        }
      }
      candidateQueues.current[socketId] = [];
    }
  };

  const createPeerConnection = (peerSocketId) => {
    const pc = new RTCPeerConnection(getIceServersConfig());
    candidateQueues.current[peerSocketId] = [];

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('send-ice-candidate', {
          roomId: cleanRoomId,
          targetSocketId: peerSocketId,
          candidate: event.candidate
        });
      }
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0];
      if (!stream) return;
      remoteStreams.current[peerSocketId] = stream;
      setPeerStreams((prev) => ({
        ...prev,
        [peerSocketId]: stream
      }));
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      setPeerConnectionStates((prev) => ({ ...prev, [peerSocketId]: state }));
    };

    return pc;
  };

  const initiateCallOffer = async (pc, peerSocketId) => {
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('send-offer', {
        roomId: cleanRoomId,
        targetSocketId: peerSocketId,
        offer
      });
    } catch (err) {
      console.error('Failed to create call offer:', err);
    }
  };

  const startMicVolumeDetection = () => {
    try {
      const stream = localStreamRef.current;
      if (!stream || stream.getAudioTracks().length === 0) return;

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      const audioCtx = new AudioContextClass();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      let speakingState = false;

      micVolumeInterval.current = setInterval(() => {
        if (!socketRef.current) return;
        const trackEnabled = localStreamRef.current?.getAudioTracks().some((t) => t.enabled);

        if (!trackEnabled) {
          if (speakingState) {
            speakingState = false;
            socketRef.current.emit('active-speaker', { roomId: cleanRoomId, isSpeaking: false });
            setLocalSpeaking(false);
          }
          return;
        }

        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        const isSpeaking = average > 25;

        if (isSpeaking !== speakingState) {
          speakingState = isSpeaking;
          socketRef.current.emit('active-speaker', { roomId: cleanRoomId, isSpeaking });
          setLocalSpeaking(isSpeaking);
        }
      }, 400);
    } catch (err) {
      console.warn('Audio speaker analyser not started:', err.message);
    }
  };

  const joinCallDirectly = () => {
    setMeetingJoined(true);
    socketRef.current?.emit('join-room', { roomId: cleanRoomId });
    startMicVolumeDetection();

    if (user?.username === meetingCreator) {
      socketRef.current?.emit('get-waiting-list', { roomId: cleanRoomId });
    }
  };

  const initSocketAndJoin = async () => {
    // Record participant in meeting via REST API first
    try {
      const joinRes = await api.post(`/meetings/${cleanRoomId}/join`);
      if (joinRes.data.success && joinRes.data.meeting) {
        setMeetingTitle(joinRes.data.meeting.title);
        setMeetingCreator(joinRes.data.meeting.creator);
        setMeetingWaitingRoomEnabled(Boolean(joinRes.data.meeting.waitingRoomEnabled));
      }
      // Refresh chat history now that user is authorized participant
      const detailsRes = await api.get(`/meetings/${cleanRoomId}`);
      if (detailsRes.data.success) {
        setMessages(detailsRes.data.messages || []);
      }
    } catch (err) {
      setToast({
        open: true,
        message: err.response?.data?.message || 'Unable to join meeting',
        severity: 'error'
      });
      return;
    }

    setShowDeviceSetup(false);

    const token = localStorage.getItem('blink_token');
    socketRef.current = io(getSocketBaseUrl(), {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    socketRef.current.on('connect_error', (err) => {
      setToast({
        open: true,
        message: `Connection error: ${err.message}`,
        severity: 'error'
      });
    });

    socketRef.current.on('room-error', ({ message }) => {
      setToast({ open: true, message: message || 'Room error', severity: 'error' });
    });

    socketRef.current.on('waiting-room-status', ({ status }) => {
      setWaitingRoomStatus(status);
      if (status === 'approved') {
        joinCallDirectly();
      } else if (status === 'denied') {
        socketRef.current?.disconnect();
      }
    });

    socketRef.current.on('waiting-room-update', ({ waitingList }) => {
      setWaitingParticipants(waitingList || []);
    });

    socketRef.current.on('all-peers', (peersList) => {
      peersList.forEach((peer) => {
        if (pcs.current[peer.socketId]) {
          pcs.current[peer.socketId].close();
        }
        const pc = createPeerConnection(peer.socketId);
        pcs.current[peer.socketId] = pc;

        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((track) => {
            pc.addTrack(track, localStreamRef.current);
          });
        }

        initiateCallOffer(pc, peer.socketId);
      });
    });

    socketRef.current.on('peer-joined', (peerInfo) => {
      setParticipants((prev) => {
        if (prev.find((p) => p.socketId === peerInfo.socketId)) return prev;
        return [...prev, peerInfo];
      });
    });

    socketRef.current.on('receive-offer', async ({ senderSocketId, offer }) => {
      let pc = pcs.current[senderSocketId];
      if (!pc) {
        pc = createPeerConnection(senderSocketId);
        pcs.current[senderSocketId] = pc;

        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((track) => {
            pc.addTrack(track, localStreamRef.current);
          });
        }
      }

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socketRef.current?.emit('send-answer', {
          roomId: cleanRoomId,
          targetSocketId: senderSocketId,
          answer
        });

        await processQueuedCandidates(senderSocketId);
      } catch (err) {
        console.error('Error handling SDP offer:', err);
      }
    });

    socketRef.current.on('receive-answer', async ({ senderSocketId, answer }) => {
      const pc = pcs.current[senderSocketId];
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          await processQueuedCandidates(senderSocketId);
        } catch (err) {
          console.error('Error handling SDP answer:', err);
        }
      }
    });

    socketRef.current.on('receive-ice-candidate', async ({ senderSocketId, candidate }) => {
      const pc = pcs.current[senderSocketId];
      if (pc && candidate) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (err) {
            console.error('Error adding ICE candidate:', err);
          }
        } else {
          if (!candidateQueues.current[senderSocketId]) {
            candidateQueues.current[senderSocketId] = [];
          }
          candidateQueues.current[senderSocketId].push(candidate);
        }
      }
    });

    socketRef.current.on('room-info', ({ participants: roomPeers }) => {
      const myId = socketRef.current?.id;
      const filteredPeers = (roomPeers || []).filter((p) => p.socketId !== myId);
      setParticipants(filteredPeers);
    });

    socketRef.current.on('peer-media-toggled', ({ socketId, type, status }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, [type]: status } : p))
      );
    });

    socketRef.current.on('peer-speaking', ({ socketId, isSpeaking }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, speaking: isSpeaking } : p))
      );
    });

    socketRef.current.on('peer-network-updated', ({ socketId, quality }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, networkQuality: quality } : p))
      );
    });

    socketRef.current.on('receive-reaction', ({ senderName, emoji }) => {
      const reactionId = Math.random().toString(36).substring(2, 9);
      setActiveReactions((prev) => [...prev, { id: reactionId, emoji, senderName }]);
      setTimeout(() => {
        setActiveReactions((prev) => prev.filter((r) => r.id !== reactionId));
      }, 3000);
    });

    socketRef.current.on('receive-chat-message', (message) => {
      setMessages((prev) => [...prev, message]);
      const notificationsEnabled = localStorage.getItem('blink_setting_notifications') !== 'false';
      if (sidebarTabRef.current !== 'chat' && notificationsEnabled) {
        setUnreadCount((prev) => prev + 1);
      }
    });

    socketRef.current.on('peer-typing', ({ socketId, name, isTyping: peerIsTyping }) => {
      setTypingPeers((prev) => {
        const next = { ...prev };
        if (peerIsTyping) {
          next[socketId] = { name, timestamp: Date.now() };
        } else {
          delete next[socketId];
        }
        return next;
      });
    });

    socketRef.current.on('peer-left', ({ socketId }) => {
      if (pcs.current[socketId]) {
        pcs.current[socketId].close();
        delete pcs.current[socketId];
      }
      if (remoteStreams.current[socketId]) {
        delete remoteStreams.current[socketId];
      }
      setPeerStreams((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      setPeerConnectionStates((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      delete candidateQueues.current[socketId];
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      setTypingPeers((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
    });

    const isHost = user?.username === meetingCreator;
    const localWrPref = localStorage.getItem('blink_setting_waitingroom') === 'true';
    const waitingRoomActive = (meetingWaitingRoomEnabled || localWrPref) && !isHost;

    if (waitingRoomActive) {
      setWaitingRoomStatus('waiting');
      socketRef.current.emit('join-waiting-room', { roomId: cleanRoomId });
    } else {
      joinCallDirectly();
    }
  };

  const toggleVideo = () => {
    const nextVal = !videoEnabled;
    setVideoEnabled(nextVal);

    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = nextVal;
      });
    }

    socketRef.current?.emit('toggle-media', {
      roomId: cleanRoomId,
      type: 'video',
      status: nextVal
    });
  };

  const toggleAudio = () => {
    const nextVal = !audioEnabled;
    setAudioEnabled(nextVal);

    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = nextVal;
      });
    }

    socketRef.current?.emit('toggle-media', {
      roomId: cleanRoomId,
      type: 'audio',
      status: nextVal
    });
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      stopScreenShare();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      setScreenSharing(true);

      const screenTrack = stream.getVideoTracks()[0];

      for (const socketId of Object.keys(pcs.current)) {
        const senders = pcs.current[socketId].getSenders();
        const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(screenTrack);
        }
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      socketRef.current?.emit('toggle-media', {
        roomId: cleanRoomId,
        type: 'screenShare',
        status: true
      });

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      if (err.name !== 'AbortError') {
        setToast({ open: true, message: 'Screen sharing cancelled or unavailable', severity: 'info' });
      }
    }
  };

  const toggleHandRaise = () => {
    const nextVal = !handRaised;
    setHandRaised(nextVal);
    socketRef.current?.emit('toggle-media', {
      roomId: cleanRoomId,
      type: 'handRaised',
      status: nextVal
    });
  };

  const handleTyping = (typingStatus) => {
    if (!socketRef.current) return;

    if (typingStatus) {
      if (!isTyping) {
        setIsTyping(true);
        socketRef.current.emit('typing', { roomId: cleanRoomId, isTyping: true });
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        socketRef.current?.emit('typing', { roomId: cleanRoomId, isTyping: false });
      }, 2000);
    } else {
      setIsTyping(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      socketRef.current.emit('typing', { roomId: cleanRoomId, isTyping: false });
    }
  };

  const handleSendChatMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socketRef.current) return;
    socketRef.current.emit('send-chat-message', {
      roomId: cleanRoomId,
      text: chatInput.trim()
    });
    setChatInput('');
    handleTyping(false);
  };

  const handleReaction = (emoji) => {
    socketRef.current?.emit('send-reaction', { roomId: cleanRoomId, emoji });
  };

  const handleWaitingRoomAction = (targetSocketId, action) => {
    socketRef.current?.emit('waiting-room-action', {
      roomId: cleanRoomId,
      targetSocketId,
      action
    });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleDeviceSettingSave = async () => {
    setShowSettingsDialog(false);
    localStorage.setItem('blink_preferred_video', selectedVideoDevice);
    localStorage.setItem('blink_preferred_audio', selectedAudioDevice);
    await startLocalPreview(selectedVideoDevice, selectedAudioDevice);
    setToast({ open: true, message: 'Audio/video devices updated', severity: 'success' });
  };

  const handleCopyLink = () => {
    const inviteLink = `${window.location.origin}/meet/${cleanRoomId}`;
    navigator.clipboard.writeText(inviteLink);
    setToast({ open: true, message: 'Invite link copied to clipboard', severity: 'success' });
  };

  const leaveMeeting = () => {
    cleanupResources();
    navigate('/dashboard');
  };

  const formatTimer = (totalSecs) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs > 0 ? `${hrs}:` : ''}${mins < 10 ? `0${mins}` : mins}:${secs < 10 ? `0${secs}` : secs}`;
  };

  const getLayoutGridSize = (count) => {
    if (count <= 1) return { xs: 12 };
    if (count === 2) return { xs: 12, sm: 6 };
    if (count <= 4) return { xs: 12, sm: 6 };
    return { xs: 12, sm: 6, md: 4 };
  };

  if (!user || meetingLoading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-color)' }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  if (meetingError) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, backgroundColor: 'var(--bg-color)' }}>
        <Card sx={{ maxWidth: 440, width: '100%', textAlign: 'center', p: 2 }}>
          <CardContent>
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Meeting Unavailable
            </Typography>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 3 }}>
              {meetingError}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Button variant="outlined" fullWidth onClick={() => navigate('/dashboard')}>
                Dashboard
              </Button>
              <Button variant="contained" fullWidth onClick={handleCreateMissingRoom}>
                Create This Room
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    );
  }

  if (waitingRoomStatus === 'waiting') {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, backgroundColor: 'var(--bg-color)' }}>
        <Card sx={{ maxWidth: 400, width: '100%', textAlign: 'center', p: 2 }}>
          <CardContent>
            <CircularProgress color="primary" sx={{ mb: 2.5 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              Waiting Room
            </Typography>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 3 }}>
              Please wait while the host admits you to <strong>{meetingTitle}</strong>.
            </Typography>
            <Button variant="outlined" color="error" fullWidth onClick={leaveMeeting}>
              Leave Meeting
            </Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  if (waitingRoomStatus === 'denied') {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, backgroundColor: 'var(--bg-color)' }}>
        <Card sx={{ maxWidth: 400, width: '100%', textAlign: 'center', p: 2 }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: 'var(--danger)' }}>
              Entry Denied
            </Typography>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 3 }}>
              The meeting host has declined your request to join this session.
            </Typography>
            <Button variant="contained" fullWidth onClick={leaveMeeting}>
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  // --- PRE-JOIN DEVICE SETUP ---
  if (showDeviceSetup) {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 4, md: 8 }, minHeight: '100vh', display: 'flex', alignItems: 'center' }}>
        <Box sx={{ width: '100%' }}>
          {mediaWarning && (
            <Alert severity="warning" sx={{ mb: 3, borderRadius: '10px' }}>
              {mediaWarning}
            </Alert>
          )}
          <Grid container spacing={4} alignItems="center" className="animate-fade-in">
            <Grid size={{ xs: 12, md: 7 }}>
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16/9',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  backgroundColor: '#0B0F19',
                  border: '1px solid var(--card-border)'
                }}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: 'scaleX(-1)',
                    filter: backgroundBlur ? 'blur(12px)' : 'none'
                  }}
                />
                {(!videoEnabled || !localStream) && (
                  <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0F19' }}>
                    <Avatar {...getAvatarProps(user?.name || user?.username, { width: 76, height: 76, fontSize: '1.8rem' })} />
                  </Box>
                )}

                <Stack direction="row" spacing={1.5} sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 2 }}>
                  <IconButton
                    aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
                    onClick={toggleAudio}
                    sx={{ backgroundColor: audioEnabled ? 'rgba(17, 24, 39, 0.8)' : 'var(--danger)', color: '#fff' }}
                  >
                    {audioEnabled ? <Mic /> : <MicOff />}
                  </IconButton>
                  <IconButton
                    aria-label={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
                    onClick={toggleVideo}
                    sx={{ backgroundColor: videoEnabled ? 'rgba(17, 24, 39, 0.8)' : 'var(--danger)', color: '#fff' }}
                  >
                    {videoEnabled ? <Videocam /> : <VideocamOff />}
                  </IconButton>
                  <IconButton
                    aria-label="Toggle video blur"
                    onClick={() => setBackgroundBlur((prev) => !prev)}
                    sx={{ backgroundColor: backgroundBlur ? 'var(--primary)' : 'rgba(17, 24, 39, 0.8)', color: '#fff' }}
                  >
                    <PhotoFilter />
                  </IconButton>
                </Stack>
              </Box>
            </Grid>

            <Grid size={{ xs: 12, md: 5 }}>
              <Card>
                <CardContent sx={{ p: 3.5 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.75 }}>
                    Ready to join?
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 3 }}>
                    Room: <strong>{meetingTitle}</strong>
                  </Typography>

                  <Stack spacing={2.5} sx={{ mb: 3 }}>
                    <FormControl fullWidth size="small">
                      <InputLabel id="setup-camera-label">Camera</InputLabel>
                      <Select
                        labelId="setup-camera-label"
                        value={videoDevices.some((d) => d.deviceId === selectedVideoDevice) ? selectedVideoDevice : ''}
                        label="Camera"
                        onChange={(e) => {
                          setSelectedVideoDevice(e.target.value);
                          startLocalPreview(e.target.value, selectedAudioDevice);
                        }}
                      >
                        {videoDevices.length === 0 && <MenuItem value="">No camera detected</MenuItem>}
                        {videoDevices.map((d) => (
                          <MenuItem key={d.deviceId} value={d.deviceId}>
                            {d.label || `Camera ${d.deviceId.slice(0, 5)}`}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl fullWidth size="small">
                      <InputLabel id="setup-mic-label">Microphone</InputLabel>
                      <Select
                        labelId="setup-mic-label"
                        value={audioDevices.some((d) => d.deviceId === selectedAudioDevice) ? selectedAudioDevice : ''}
                        label="Microphone"
                        onChange={(e) => {
                          setSelectedAudioDevice(e.target.value);
                          startLocalPreview(selectedVideoDevice, e.target.value);
                        }}
                      >
                        {audioDevices.length === 0 && <MenuItem value="">No microphone detected</MenuItem>}
                        {audioDevices.map((d) => (
                          <MenuItem key={d.deviceId} value={d.deviceId}>
                            {d.label || `Microphone ${d.deviceId.slice(0, 5)}`}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Stack>

                  <Stack direction="row" spacing={1.5}>
                    <Button variant="outlined" fullWidth onClick={() => navigate('/dashboard')}>
                      Cancel
                    </Button>
                    <Button variant="contained" fullWidth onClick={initSocketAndJoin}>
                      Join Meeting
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      </Container>
    );
  }

  const participantCount = participants.length + 1;
  const gridSizes = getLayoutGridSize(participantCount);

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#0B0F19', overflow: 'hidden' }}>
      {/* TOP BAR */}
      <Box
        sx={{
          height: '60px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 2, sm: 3 },
          backgroundColor: '#111827',
          zIndex: 10
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)', flexShrink: 0 }} />
          <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700, color: '#F9FAFB' }}>
            {meetingTitle}
          </Typography>
          <Chip
            label={formatTimer(secondsElapsed)}
            size="small"
            sx={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#D1D5DB', fontWeight: 600, fontSize: '0.75rem' }}
          />
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopy fontSize="small" />}
            onClick={handleCopyLink}
            sx={{
              borderColor: 'rgba(255,255,255,0.14)',
              color: '#F9FAFB',
              fontSize: '0.75rem',
              display: { xs: 'none', sm: 'inline-flex' }
            }}
          >
            Copy Invite
          </Button>
          <IconButton
            aria-label="Copy invite link"
            onClick={handleCopyLink}
            sx={{ color: '#F9FAFB', display: { xs: 'inline-flex', sm: 'none' } }}
          >
            <ContentCopy fontSize="small" />
          </IconButton>

          {user?.username === meetingCreator && waitingParticipants.length > 0 && (
            <Badge badgeContent={waitingParticipants.length} color="error">
              <Button
                size="small"
                variant="contained"
                onClick={() => setSidebarTab('participants')}
                sx={{ fontSize: '0.75rem' }}
              >
                Waiting ({waitingParticipants.length})
              </Button>
            </Badge>
          )}
        </Stack>
      </Box>

      {/* MAIN VIDEO + SIDEBAR AREA */}
      <Box sx={{ flexGrow: 1, display: 'flex', position: 'relative', overflow: 'hidden' }}>
        {activeReactions.length > 0 && (
          <Box sx={{ position: 'absolute', bottom: 24, left: 24, zIndex: 100, display: 'flex', flexDirection: 'column', gap: 1, pointerEvents: 'none' }}>
            {activeReactions.map((r) => (
              <Box
                key={r.id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  backgroundColor: 'rgba(17, 24, 39, 0.85)',
                  borderRadius: '20px',
                  px: 1.5,
                  py: 0.5,
                  border: '1px solid rgba(255,255,255,0.1)',
                  animation: 'float-up 3s ease-out forwards'
                }}
              >
                <Typography sx={{ fontSize: '1.25rem' }}>{r.emoji}</Typography>
                <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
                  {r.senderName}
                </Typography>
              </Box>
            ))}
          </Box>
        )}

        <Box sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2.5 }, display: 'flex', alignItems: 'center', justifyContent: 'center', overflowY: 'auto' }}>
          <Grid container spacing={2} sx={{ width: '100%', height: '100%', alignContent: 'center', justifyContent: 'center' }}>
            {/* Local Video Tile */}
            <Grid size={gridSizes} sx={{ display: 'flex', justifyContent: 'center', height: participantCount <= 2 ? { xs: '45%', sm: '78%' } : 'auto', maxHeight: '480px' }}>
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  minHeight: '180px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  backgroundColor: '#111827',
                  border: `2px solid ${localSpeaking ? 'var(--success)' : 'rgba(255,255,255,0.08)'}`
                }}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: screenSharing ? 'contain' : 'cover',
                    transform: screenSharing ? 'none' : 'scaleX(-1)',
                    filter: backgroundBlur && !screenSharing ? 'blur(12px)' : 'none'
                  }}
                />

                {!videoEnabled && !screenSharing && (
                  <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#111827' }}>
                    <Avatar {...getAvatarProps(user?.name || user?.username, { width: 68, height: 68, fontSize: '1.6rem' })} />
                  </Box>
                )}

                <Box sx={{ position: 'absolute', bottom: 10, left: 10, display: 'flex', alignItems: 'center', gap: 0.75, backgroundColor: 'rgba(11,15,25,0.75)', px: 1.25, py: 0.5, borderRadius: '6px' }}>
                  <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
                    {user?.name || user?.username} (You)
                  </Typography>
                  {handRaised && <PanTool sx={{ color: 'var(--warning)', fontSize: 14 }} />}
                  {!audioEnabled ? <MicOff sx={{ color: 'var(--danger)', fontSize: 14 }} /> : <Mic sx={{ color: 'var(--success)', fontSize: 14 }} />}
                </Box>

                {screenSharing && (
                  <Chip label="Presenting" size="small" color="primary" sx={{ position: 'absolute', top: 10, left: 10, height: 22, fontSize: '0.7rem' }} />
                )}
              </Box>
            </Grid>

            {/* Remote Peer Video Tiles */}
            {participants.map((peer) => {
              const connState = peerConnectionStates[peer.socketId];
              return (
                <Grid size={gridSizes} key={peer.socketId} sx={{ display: 'flex', justifyContent: 'center', height: participantCount <= 2 ? { xs: '45%', sm: '78%' } : 'auto', maxHeight: '480px' }}>
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      minHeight: '180px',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      backgroundColor: '#111827',
                      border: `2px solid ${peer.speaking ? 'var(--success)' : 'rgba(255,255,255,0.08)'}`
                    }}
                  >
                    <RemoteVideo stream={peerStreams[peer.socketId]} />

                    {!peer.video && !peer.screenShare && (
                      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#111827' }}>
                        <Avatar {...getAvatarProps(peer.name, { width: 68, height: 68, fontSize: '1.6rem' })} />
                      </Box>
                    )}

                    <Box sx={{ position: 'absolute', bottom: 10, left: 10, display: 'flex', alignItems: 'center', gap: 0.75, backgroundColor: 'rgba(11,15,25,0.75)', px: 1.25, py: 0.5, borderRadius: '6px' }}>
                      <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
                        {peer.name}
                      </Typography>
                      {peer.handRaised && <PanTool sx={{ color: 'var(--warning)', fontSize: 14 }} />}
                      {!peer.audio ? <MicOff sx={{ color: 'var(--danger)', fontSize: 14 }} /> : <Mic sx={{ color: 'var(--success)', fontSize: 14 }} />}
                    </Box>

                    {connState && connState !== 'connected' && (
                      <Chip
                        label={connState}
                        size="small"
                        color={connState === 'failed' || connState === 'disconnected' ? 'error' : 'warning'}
                        sx={{ position: 'absolute', top: 10, right: 10, height: 22, fontSize: '0.68rem', textTransform: 'capitalize' }}
                      />
                    )}
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Box>

        {/* SIDEBAR: CHAT / PARTICIPANTS */}
        {sidebarTab && (
          <Paper
            square
            sx={{
              width: { xs: '100%', sm: '340px' },
              position: { xs: 'absolute', sm: 'relative' },
              inset: { xs: 0, sm: 'auto' },
              borderLeft: { sm: '1px solid rgba(255,255,255,0.08)' },
              backgroundColor: '#111827',
              display: 'flex',
              flexDirection: 'column',
              zIndex: 20
            }}
          >
            <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F9FAFB' }}>
                {sidebarTab === 'chat' ? 'Meeting Chat' : `Participants (${participantCount})`}
              </Typography>
              <IconButton size="small" aria-label="Close panel" onClick={() => setSidebarTab('')} sx={{ color: '#9CA3AF' }}>
                <Close fontSize="small" />
              </IconButton>
            </Box>

            <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 2 }}>
              {sidebarTab === 'chat' ? (
                <Stack spacing={1.5}>
                  {messages.length === 0 && (
                    <Typography variant="body2" sx={{ color: '#9CA3AF', textAlign: 'center', py: 6 }}>
                      No messages yet. Start the conversation!
                    </Typography>
                  )}
                  {messages.map((msg, index) => {
                    const isSelf = msg.sender === user.username;
                    return (
                      <Box key={msg._id || index} sx={{ alignSelf: isSelf ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                        <Typography variant="caption" sx={{ color: '#9CA3AF', display: 'block', mb: 0.3, textAlign: isSelf ? 'right' : 'left' }}>
                          {isSelf ? 'You' : msg.senderName || `@${msg.sender}`}
                        </Typography>
                        <Box
                          sx={{
                            px: 1.5,
                            py: 1,
                            borderRadius: '10px',
                            backgroundColor: isSelf ? 'var(--primary)' : 'rgba(255,255,255,0.06)'
                          }}
                        >
                          <Typography variant="body2" sx={{ color: '#fff', wordBreak: 'break-word' }}>
                            {msg.text}
                          </Typography>
                        </Box>
                        <Typography variant="caption" sx={{ color: '#6B7280', fontSize: '0.65rem', display: 'block', mt: 0.3, textAlign: isSelf ? 'right' : 'left' }}>
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Typography>
                      </Box>
                    );
                  })}

                  {Object.values(typingPeers).map((tp, idx) => (
                    <Typography key={idx} variant="caption" sx={{ fontStyle: 'italic', color: '#9CA3AF' }}>
                      {tp.name} is typing...
                    </Typography>
                  ))}

                  <div ref={chatBottomRef} />
                </Stack>
              ) : (
                <Stack spacing={2.5}>
                  {user.username === meetingCreator && waitingParticipants.length > 0 && (
                    <Box sx={{ p: 1.5, borderRadius: '10px', border: '1px solid var(--primary)', backgroundColor: 'rgba(99, 102, 241, 0.08)' }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#F9FAFB' }}>
                        Waiting Room ({waitingParticipants.length})
                      </Typography>
                      <Stack spacing={1.25}>
                        {waitingParticipants.map((wp) => (
                          <Stack direction="row" justifyContent="space-between" alignItems="center" key={wp.socketId}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Avatar {...getAvatarProps(wp.name, { width: 28, height: 28, fontSize: '0.8rem' })} />
                              <Typography variant="body2" sx={{ fontWeight: 600, color: '#F9FAFB' }}>{wp.name}</Typography>
                            </Stack>
                            <Stack direction="row" spacing={0.75}>
                              <Button size="small" variant="contained" color="success" onClick={() => handleWaitingRoomAction(wp.socketId, 'approve')} sx={{ py: 0.3, px: 1, minWidth: 'auto', fontSize: '0.72rem' }}>
                                Admit
                              </Button>
                              <Button size="small" variant="outlined" color="error" onClick={() => handleWaitingRoomAction(wp.socketId, 'deny')} sx={{ py: 0.3, px: 1, minWidth: 'auto', fontSize: '0.72rem' }}>
                                Deny
                              </Button>
                            </Stack>
                          </Stack>
                        ))}
                      </Stack>
                    </Box>
                  )}

                  <Stack spacing={1.5}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Stack direction="row" spacing={1.2} alignItems="center">
                        <Avatar {...getAvatarProps(user?.name || user?.username, { width: 32, height: 32, fontSize: '0.85rem' })} />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, color: '#F9FAFB' }}>
                            {user?.name} (You)
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'var(--success)' }}>
                            Connected
                          </Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={0.75}>
                        {!audioEnabled ? <MicOff sx={{ color: 'var(--danger)', fontSize: 16 }} /> : <Mic sx={{ color: 'var(--success)', fontSize: 16 }} />}
                        {!videoEnabled ? <VideocamOff sx={{ color: 'var(--danger)', fontSize: 16 }} /> : <Videocam sx={{ color: 'var(--success)', fontSize: 16 }} />}
                      </Stack>
                    </Stack>

                    {participants.map((peer) => (
                      <Stack direction="row" justifyContent="space-between" alignItems="center" key={peer.socketId}>
                        <Stack direction="row" spacing={1.2} alignItems="center">
                          <Avatar {...getAvatarProps(peer.name, { width: 32, height: 32, fontSize: '0.85rem' })} />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, color: '#F9FAFB' }}>
                              {peer.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#9CA3AF', textTransform: 'capitalize' }}>
                              {peerConnectionStates[peer.socketId] || peer.networkQuality || 'Connected'}
                            </Typography>
                          </Box>
                        </Stack>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          {peer.handRaised && <PanTool sx={{ color: 'var(--warning)', fontSize: 14 }} />}
                          {!peer.audio ? <MicOff sx={{ color: 'var(--danger)', fontSize: 16 }} /> : <Mic sx={{ color: 'var(--success)', fontSize: 16 }} />}
                          {!peer.video ? <VideocamOff sx={{ color: 'var(--danger)', fontSize: 16 }} /> : <Videocam sx={{ color: 'var(--success)', fontSize: 16 }} />}
                        </Stack>
                      </Stack>
                    ))}
                  </Stack>
                </Stack>
              )}
            </Box>

            {sidebarTab === 'chat' && (
              <Box sx={{ p: 1.5, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <Box component="form" onSubmit={handleSendChatMessage}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Type a message..."
                    aria-label="Chat message"
                    value={chatInput}
                    onChange={(e) => {
                      setChatInput(e.target.value);
                      handleTyping(true);
                    }}
                    onBlur={() => handleTyping(false)}
                    InputProps={{
                      sx: { color: '#F9FAFB' },
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton type="submit" size="small" aria-label="Send message" sx={{ color: 'var(--primary)' }}>
                            <Send fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      )
                    }}
                  />
                </Box>
              </Box>
            )}
          </Paper>
        )}
      </Box>

      {/* BOTTOM CONTROLS BAR */}
      <Box
        sx={{
          minHeight: '72px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: { xs: 1.5, sm: 3 },
          py: 1,
          backgroundColor: '#111827',
          zIndex: 10
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ display: { xs: 'none', md: 'flex' } }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
          <Typography variant="caption" sx={{ color: '#9CA3AF', fontWeight: 500 }}>
            WebRTC Connected
          </Typography>
        </Stack>

        <Stack direction="row" spacing={{ xs: 1, sm: 1.5 }} alignItems="center" sx={{ mx: { xs: 'auto', md: 0 } }}>
          <Tooltip title={audioEnabled ? 'Mute' : 'Unmute'}>
            <IconButton
              aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
              onClick={toggleAudio}
              sx={{ backgroundColor: audioEnabled ? 'rgba(255,255,255,0.08)' : 'var(--danger)', color: '#fff' }}
            >
              {audioEnabled ? <Mic /> : <MicOff />}
            </IconButton>
          </Tooltip>

          <Tooltip title={videoEnabled ? 'Stop Camera' : 'Start Camera'}>
            <IconButton
              aria-label={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
              onClick={toggleVideo}
              sx={{ backgroundColor: videoEnabled ? 'rgba(255,255,255,0.08)' : 'var(--danger)', color: '#fff' }}
            >
              {videoEnabled ? <Videocam /> : <VideocamOff />}
            </IconButton>
          </Tooltip>

          <Tooltip title={screenSharing ? 'Stop Sharing' : 'Share Screen'}>
            <IconButton
              aria-label={screenSharing ? 'Stop screen share' : 'Share screen'}
              onClick={toggleScreenShare}
              sx={{ backgroundColor: screenSharing ? 'var(--primary)' : 'rgba(255,255,255,0.08)', color: '#fff' }}
            >
              {screenSharing ? <StopScreenShare /> : <ScreenShare />}
            </IconButton>
          </Tooltip>

          <Tooltip title={handRaised ? 'Lower Hand' : 'Raise Hand'}>
            <IconButton
              aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
              onClick={toggleHandRaise}
              sx={{ backgroundColor: handRaised ? 'var(--warning)' : 'rgba(255,255,255,0.08)', color: '#fff' }}
            >
              <PanTool />
            </IconButton>
          </Tooltip>

          <Tooltip title="Send Reaction">
            <IconButton
              aria-label="Send thumbs up reaction"
              onClick={() => handleReaction('👍')}
              sx={{ backgroundColor: 'rgba(255,255,255,0.08)', color: '#fff', display: { xs: 'none', sm: 'inline-flex' } }}
            >
              <EmojiEmotions />
            </IconButton>
          </Tooltip>

          <Button
            variant="contained"
            color="error"
            startIcon={<CallEnd />}
            onClick={leaveMeeting}
            sx={{ px: { xs: 2, sm: 2.5 }, backgroundColor: 'var(--danger)' }}
          >
            Leave
          </Button>
        </Stack>

        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Participants">
            <IconButton
              aria-label="Toggle participants panel"
              onClick={() => setSidebarTab((prev) => (prev === 'participants' ? '' : 'participants'))}
              sx={{ color: sidebarTab === 'participants' ? 'var(--primary)' : '#9CA3AF' }}
            >
              <People />
            </IconButton>
          </Tooltip>

          <Tooltip title="Chat">
            <IconButton
              aria-label="Toggle chat panel"
              onClick={() => {
                setSidebarTab((prev) => (prev === 'chat' ? '' : 'chat'));
                setUnreadCount(0);
              }}
              sx={{ color: sidebarTab === 'chat' ? 'var(--primary)' : '#9CA3AF' }}
            >
              <Badge badgeContent={unreadCount} color="primary">
                <Chat />
              </Badge>
            </IconButton>
          </Tooltip>

          <Tooltip title="Device Settings">
            <IconButton aria-label="Open device settings" onClick={() => setShowSettingsDialog(true)} sx={{ color: '#9CA3AF' }}>
              <Settings />
            </IconButton>
          </Tooltip>

          <Tooltip title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}>
            <IconButton
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              onClick={toggleFullscreen}
              sx={{ color: '#9CA3AF', display: { xs: 'none', sm: 'inline-flex' } }}
            >
              {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* DEVICE SETTINGS DIALOG */}
      <Dialog open={showSettingsDialog} onClose={() => setShowSettingsDialog(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Device Settings</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="dialog-camera-label">Camera Input</InputLabel>
              <Select
                labelId="dialog-camera-label"
                value={videoDevices.some((d) => d.deviceId === selectedVideoDevice) ? selectedVideoDevice : ''}
                label="Camera Input"
                onChange={(e) => setSelectedVideoDevice(e.target.value)}
              >
                {videoDevices.map((d) => (
                  <MenuItem key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${d.deviceId.slice(0, 5)}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel id="dialog-mic-label">Microphone Input</InputLabel>
              <Select
                labelId="dialog-mic-label"
                value={audioDevices.some((d) => d.deviceId === selectedAudioDevice) ? selectedAudioDevice : ''}
                label="Microphone Input"
                onChange={(e) => setSelectedAudioDevice(e.target.value)}
              >
                {audioDevices.map((d) => (
                  <MenuItem key={d.deviceId} value={d.deviceId}>
                    {d.label || `Microphone ${d.deviceId.slice(0, 5)}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setShowSettingsDialog(false)} sx={{ color: 'var(--text-secondary)' }}>
            Cancel
          </Button>
          <Button onClick={handleDeviceSettingSave} variant="contained">
            Apply
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((prev) => ({ ...prev, open: false }))} sx={{ borderRadius: '10px' }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default VideoMeet;
