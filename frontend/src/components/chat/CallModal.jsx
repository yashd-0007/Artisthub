import React, { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, RefreshCw, X } from 'lucide-react';
import { Button } from '../common/Button';
import { useLanguage } from '../../context/LanguageContext';

export const CallModal = ({
  isOpen,
  mode, // 'outgoing' | 'incoming' | 'active'
  callType = 'video', // 'audio' | 'video'
  peerName,
  wsRef,
  peerId,
  incomingOffer,
  iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }],
  onClose,
  onError,
}) => {
  const { t } = useLanguage();
  const [status, setStatus] = useState(mode); // 'outgoing' | 'incoming' | 'active'
  const [currentType, setCurrentType] = useState(callType);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(callType === 'audio');
  const [elapsed, setElapsed] = useState(0);
  const [mediaError, setMediaError] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);

  useEffect(() => {
    setStatus(mode);
    setCurrentType(callType);
    setCamOff(callType === 'audio');
    setElapsed(0);
    setMediaError('');
  }, [isOpen, mode, callType]);

  // Call timer
  useEffect(() => {
    if (!isOpen || status !== 'active') return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isOpen, status]);

  // 30s no-answer timeout for outgoing
  useEffect(() => {
    if (!isOpen || status !== 'outgoing') return;
    const tId = setTimeout(() => {
      onError?.(t('calls.noAnswer', 'No answer. Call ended.'));
      cleanupAndClose('end');
    }, 30000);
    return () => clearTimeout(tId);
  }, [isOpen, status]);

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  const cleanupAndClose = (signalEvent) => {
    if (signalEvent && wsRef?.current?.readyState === WebSocket.OPEN && peerId) {
      wsRef.current.send(JSON.stringify({ event: `call:${signalEvent}`, recipient_id: peerId }));
    }
    cleanup();
    onClose?.();
  };

  const startLocalMedia = async (type) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video',
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      const msg = t('calls.mediaDenied', 'Camera/microphone permission denied or unavailable. Use localhost or HTTPS.');
      setMediaError(msg);
      onError?.(msg);
      return null;
    }
  };

  const createPeerConnection = (stream) => {
    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams?.[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef?.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          event: 'call:ice',
          recipient_id: peerId,
          candidate: event.candidate,
        }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        onError?.(t('calls.networkDropped', 'Call connection dropped.'));
        cleanupAndClose();
      }
    };

    return pc;
  };

  // Start outgoing offer
  useEffect(() => {
    if (!isOpen || mode !== 'outgoing') return;
    let cancelled = false;
    (async () => {
      const stream = await startLocalMedia(callType);
      if (!stream || cancelled) return;
      const pc = createPeerConnection(stream);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (wsRef?.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          event: 'call:offer',
          recipient_id: peerId,
          call_type: callType,
          offer,
        }));
      }
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [isOpen, mode]);

  // Listen for answer / ICE / end on wsRef
  useEffect(() => {
    if (!isOpen || !wsRef?.current) return;
    const ws = wsRef.current;
    const handler = async (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'call:answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.answer));
          setStatus('active');
        } else if (msg.event === 'call:ice' && pcRef.current && msg.candidate) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } else if (msg.event === 'call:decline' || msg.event === 'call:busy' || msg.event === 'call:end') {
          if (msg.event === 'call:decline') onError?.(t('calls.declined', 'Call declined.'));
          if (msg.event === 'call:busy') onError?.(t('calls.busy', 'User is busy on another call.'));
          cleanup();
          onClose?.();
        }
      } catch {
        // ignore malformed
      }
    };
    ws.addEventListener('message', handler);
    return () => ws.removeEventListener('message', handler);
  }, [isOpen, wsRef]);

  const handleAccept = async () => {
    const stream = await startLocalMedia(callType);
    if (!stream) return;
    const pc = createPeerConnection(stream);
    if (incomingOffer) {
      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (wsRef?.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          event: 'call:answer',
          recipient_id: peerId,
          answer,
        }));
      }
    }
    setStatus('active');
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = !next; });
  };

  const toggleCamera = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((tr) => { tr.enabled = !next; });
  };

  const formatDuration = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/80 backdrop-blur-md">
      <div className="w-full max-w-lg bg-surface border border-line rounded-3xl shadow-2xl overflow-hidden p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-xl font-bold text-ink">{peerName}</h3>
            <p className="text-xs text-muted">
              {status === 'outgoing' && t('calls.ringing', 'Ringing...')}
              {status === 'incoming' && t('calls.incomingCall', 'Incoming call...')}
              {status === 'active' && formatDuration(elapsed)}
            </p>
          </div>
          <button onClick={() => cleanupAndClose('end')} aria-label={t('common.close', 'Close')} className="p-2 rounded-xl text-muted hover:text-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mediaError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {mediaError}
          </div>
        )}

        {currentType === 'video' && (
          <div className="relative h-64 rounded-2xl bg-ink/90 overflow-hidden border border-line">
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <video ref={localVideoRef} autoPlay playsInline muted className="absolute bottom-3 right-3 w-28 h-20 rounded-xl object-cover border border-white/40 bg-ink" />
          </div>
        )}

        <div className="flex items-center justify-center gap-3 pt-2">
          {status === 'incoming' ? (
            <>
              <Button variant="primary" onClick={handleAccept}>
                <Phone className="w-4 h-4 mr-1.5" /> {t('calls.accept', 'Accept')}
              </Button>
              <Button variant="danger" onClick={() => cleanupAndClose('decline')}>
                <PhoneOff className="w-4 h-4 mr-1.5" /> {t('calls.decline', 'Decline')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={toggleMute} aria-label={t('calls.toggleMute', 'Toggle Mute')}>
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </Button>
              {currentType === 'video' && (
                <Button variant="secondary" size="sm" onClick={toggleCamera} aria-label={t('calls.toggleCamera', 'Toggle Camera')}>
                  {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentType((ct) => (ct === 'video' ? 'audio' : 'video'))}
                aria-label={t('calls.switchMode', 'Switch Audio/Video')}
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
              <Button variant="danger" onClick={() => cleanupAndClose('end')}>
                <PhoneOff className="w-4 h-4 mr-1.5" /> {t('calls.endCall', 'End Call')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
