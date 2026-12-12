import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Send,
  RotateCcw,
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { sendChatbotMessage } from '../../services/api';
import Interactive3DRobot, {
  detectRobotMood,
} from '../../components/patient/Interactive3DRobot';

// Render **bold** segments cleanly without showing raw markdown asterisks
function FormattedText({ text = '' }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export default function PatientAssistantPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const firstName = user?.fullName?.split(' ')[0] || 'there';

  const makeWelcomeMsg = () => ({
    role: 'assistant',
    content: `Hi ${firstName}! I'm your personal health assistant. Ask me anything about how you're feeling, wellness advice, your appointments, or finding the right doctor.`,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([makeWelcomeMsg()]);

  // 3D Robot interactive state
  const [actionState, setActionState] = useState('waving'); // 'idle' | 'thinking' | 'speaking' | 'waving' | 'alert'
  const [mood, setMood] = useState('happy');
  const [statusCaption, setStatusCaption] = useState(
    `Hi ${firstName}! How are you feeling today?`
  );

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  // Settle initial greeting wave into calm idle
  useEffect(() => {
    timerRef.current = setTimeout(() => {
      setActionState('idle');
      setMood('calm');
      setStatusCaption('');
    }, 2800);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Derived real-time robot state: responds immediately while patient types
  const isTyping = input.trim().length > 0 && !loading;
  const effectiveRobotState = loading
    ? 'thinking'
    : isTyping
    ? 'listening'
    : actionState;

  const effectiveMood = isTyping ? detectRobotMood(input, false) : mood;

  const triggerWave = () => {
    if (loading) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setActionState('waving');
    setMood('happy');
    setStatusCaption("Hello! I'm right here whenever you need me.");
    timerRef.current = setTimeout(() => {
      setActionState('idle');
      setMood('calm');
      setStatusCaption('');
    }, 2600);
  };

  const handleSend = async (customText) => {
    const text = (customText !== undefined ? customText : input).trim();
    if (!text || loading) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    const queryMood = detectRobotMood(text, false);
    setMood(queryMood);
    setActionState('thinking');
    setStatusCaption('Thinking · Analyzing your query...');

    const userMessage = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const historyPayload = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await sendChatbotMessage({
        message: text,
        history: historyPayload,
      });

      const data = response.data?.data || {};
      const isEmergency = Boolean(data.emergencyAlert || data.isEmergency);
      const replyText =
        data.reply ||
        "I've reviewed your message. Let me know how else I can help.";

      const assistantMsg = {
        role: 'assistant',
        content: replyText,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        recommendedDoctors: data.recommendedDoctors || [],
        emergencyAlert: isEmergency,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Update 3D robot reaction based on query + LLM response
      const responseMood = detectRobotMood(
        `${text} ${data.recommendedSpecialty || ''} ${replyText}`,
        isEmergency
      );
      setMood(responseMood);

      if (isEmergency) {
        setActionState('alert');
        setStatusCaption('Urgent Care Alert · Please seek immediate care');
      } else if (responseMood === 'happy') {
        setActionState('waving');
        setStatusCaption('Glad to help!');
      } else {
        setActionState('speaking');
        setStatusCaption(
          data.recommendedSpecialty
            ? `Guidance Ready · ${data.recommendedSpecialty}`
            : 'Sharing Personal Health Guidance'
        );
      }

      const settleDelay = Math.min(
        5200,
        Math.max(2800, replyText.length * 22)
      );
      timerRef.current = setTimeout(() => {
        setActionState(isEmergency ? 'alert' : 'idle');
        if (!isEmergency) setStatusCaption('');
      }, settleDelay);
    } catch (err) {
      const isNetwork = !err.response || err.code === 'ERR_NETWORK';
      const errText = isNetwork
        ? 'Unable to reach the assistant server right now. Please make sure the backend is running on port 8080.'
        : err.response?.data?.message ||
          'Sorry, something went wrong while processing your message. Please try again.';

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: errText,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setActionState('idle');
      setMood('calm');
      setStatusCaption('');
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleResetChat = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setMessages([makeWelcomeMsg()]);
    setActionState('waving');
    setMood('happy');
    setStatusCaption('Fresh conversation started!');
    timerRef.current = setTimeout(() => {
      setActionState('idle');
      setMood('calm');
      setStatusCaption('');
    }, 2400);
  };

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">AI Health Assistant</div>
          <div className="topbar-subtitle">
            Your personal interactive health companion
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleResetChat}
        >
          <RotateCcw size={14} /> New Chat
        </button>
      </div>

      <div className="pa-workspace">
        {/* Left: Query-Reactive 3D Robotic Companion */}
        <Interactive3DRobot
          robotState={effectiveRobotState}
          mood={effectiveMood}
          statusText={statusCaption}
          onWave={triggerWave}
        />

        {/* Right: Clean Frosted-Glass Personal Chat Window */}
        <div className="pa-chat-panel">
          <div className="pa-chat-stream">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <motion.div
                  key={idx}
                  className={`pa-msg-row ${isUser ? 'user' : 'assistant'}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28 }}
                >
                  <div className={`pa-bubble ${isUser ? 'user' : 'assistant'}`}>
                    {msg.emergencyAlert && (
                      <div className="pa-emergency-banner">
                        <AlertTriangle size={15} />
                        <span>
                          Urgent symptoms detected — please seek immediate
                          emergency medical care.
                        </span>
                      </div>
                    )}

                    <div className="pa-bubble-text">
                      <FormattedText text={msg.content} />
                    </div>

                    {/* Compact inline doctor card only when the patient asks for a doctor recommendation */}
                    {msg.recommendedDoctors &&
                      msg.recommendedDoctors.length > 0 && (
                        <div className="pa-doc-list">
                          {msg.recommendedDoctors.map((doc, dIdx) => (
                            <div key={dIdx} className="pa-doc-card">
                              <div className="pa-doc-info">
                                <div className="pa-doc-name">
                                  Dr. {doc.fullName}
                                  {doc.verified && (
                                    <ShieldCheck
                                      size={13}
                                      style={{ color: '#34d399' }}
                                    />
                                  )}
                                </div>
                                <div className="pa-doc-spec">
                                  {doc.specialization}
                                  {doc.consultationFeeClinic
                                    ? ` · ₹${doc.consultationFeeClinic}`
                                    : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() =>
                                  navigate(
                                    `/patient/doctors?search=${encodeURIComponent(
                                      doc.fullName || doc.specialization
                                    )}`
                                  )
                                }
                              >
                                Book <ChevronRight size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                    <div className="pa-msg-time">{msg.timestamp}</div>
                  </div>
                </motion.div>
              );
            })}

            {loading && (
              <div className="pa-msg-row assistant">
                <div className="pa-bubble assistant pa-typing-bubble">
                  <span className="pa-dot" />
                  <span className="pa-dot" />
                  <span className="pa-dot" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Clean Message Input Bar */}
          <form
            className="pa-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              className="pa-text-input"
              placeholder="Ask me anything about your health, symptoms, or appointments..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="pa-send-btn"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
