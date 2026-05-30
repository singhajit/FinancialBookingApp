import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, Minimize2, Maximize2, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const faqs: Record<string, string> = {
  'how do i book an appointment': 'To book an appointment, go to the "Book Appointment" section from the dashboard. You can browse financial advisors by expertise, rating, or price. Select an advisor, choose your preferred date and time, and complete the booking with payment.',
  'what payment methods do you accept': 'We accept all major credit and debit cards (Visa, Mastercard, American Express) through our secure Stripe payment system. All transactions are encrypted and protected.',
  'how do i become an advisor': 'To become a financial advisor, register with an "Advisor" account. You will need to provide your certifications, areas of expertise, and complete our verification process. Once verified, you can set your availability and start accepting clients.',
  'what is the cancellation policy': 'Appointments can be cancelled up to 24 hours before the scheduled time for a full refund. Cancellations within 24 hours may be subject to a partial refund. Please review our terms of service for complete details.',
  'how do i contact support': 'You can reach our support team by email at support@finadvisorpro.com or by phone at 1-800-FINANCE. Our team is available Monday-Friday, 9 AM - 6 PM EST.',
  'is my data secure': 'Yes, we take data security seriously. All personal and financial information is encrypted using industry-standard AES-256 encryption. We are GDPR compliant and follow OWASP security guidelines.',
  'how do advisors get paid': 'Advisors receive payments directly to their connected Stripe account. Payments are processed automatically after each completed session. Our platform fee is 15% of the session price.',
  'can i reschedule an appointment': 'Yes, you can reschedule appointments up to 24 hours before the scheduled time. Go to "My Appointments", find your booking, and select "Reschedule". Both parties will receive confirmation of the new time.',
  'what topics do advisors cover': 'Our advisors specialize in various financial topics including: Investment Planning, Retirement Planning, Tax Planning, Estate Planning, Budget Management, Debt Management, Insurance Planning, and Small Business Finances.',
  'how does the rating system work': 'After each completed session, clients can rate their advisor from 1-5 stars and leave a review. Ratings are averaged and displayed on the advisor profile. Higher-rated advisors appear first in search results.'
};

const defaultResponses = [
  "I can help you with questions about booking appointments, payments, advisor profiles, and general platform usage. What would you like to know?",
  "I'm here to assist you! You can ask me about our financial advisory services, how to book sessions, payment options, or account management.",
  "Welcome to FinAdvisor Pro! How can I assist you today? I can answer questions about finding advisors, pricing, scheduling, and more."
];

function generateResponse(input: string): string {
  const lowercaseInput = input.toLowerCase().trim();

  // Check FAQs
  for (const [question, answer] of Object.entries(faqs)) {
    if (lowercaseInput.includes(question) || question.split(' ').some(word => word.length > 4 && lowercaseInput.includes(word))) {
      return answer;
    }
  }

  // Keyword-based responses
  if (lowercaseInput.includes('price') || lowercaseInput.includes('cost') || lowercaseInput.includes('fee')) {
    return 'Advisor rates vary based on their expertise and experience. Rates typically range from $50 to $500 per hour. Each advisor displays their hourly rate on their profile. You can filter by price range when searching for advisors.';
  }

  if (lowercaseInput.includes('refund')) {
    return 'Refunds are processed within 5-7 business days. For appointments cancelled more than 24 hours in advance, you will receive a full refund. Please contact support if you have questions about a specific refund.';
  }

  if (lowercaseInput.includes('video') || lowercaseInput.includes('meeting') || lowercaseInput.includes('call')) {
    return 'Sessions can be conducted via video call, phone call, or in-person (depending on advisor availability). Video calls use our built-in conferencing system - no additional software needed. You will receive a meeting link before your session.';
  }

  if (lowercaseInput.includes('advisor') && (lowercaseInput.includes('find') || lowercaseInput.includes('search'))) {
    return 'Use our search and filter features to find advisors by expertise area, rating, price, or availability. Click "Book Appointment" from the dashboard to browse all available advisors and read their profiles and reviews.';
  }

  // Default response for unrecognized queries
  return `I understand you're asking about "${input.substring(0, 50)}${input.length > 50 ? '...' : ''}". For detailed assistance with this query, please contact our support team at support@finadvisorpro.com or browse our help center. Is there anything else I can help you with regarding appointments, payments, or advisor information?`;
}

export function AIChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: defaultResponses[Math.floor(Math.random() * defaultResponses.length)],
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isMinimized]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Simulate AI thinking
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

    const response = generateResponse(input);

    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: response,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, assistantMessage]);
    setIsTyping(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickActions = [
    'How do I book an appointment?',
    'What are the payment options?',
    'How do I find an advisor?'
  ];

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center group"
      >
        <MessageCircle className="w-6 h-6 group-hover:scale-110 transition-transform" />
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-xs flex items-center justify-center">
          1
        </span>
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 bg-white rounded-2xl shadow-2xl border border-slate-200 transition-all duration-300 ${
        isMinimized ? 'w-72 h-14' : 'w-96 h-[32rem]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-t-2xl text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5" />
          <span className="font-medium">Financial AI Assistant</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
          >
            {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 h-[calc(100%-8rem)]">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    message.role === 'assistant'
                      ? 'bg-emerald-100'
                      : 'bg-slate-700'
                  }`}
                >
                  {message.role === 'assistant' ? (
                    <Bot className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <User className="w-4 h-4 text-white" />
                  )}
                </div>
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                    message.role === 'assistant'
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-emerald-500 text-white'
                  }`}
                >
                  <p className="text-sm leading-relaxed">{message.content}</p>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="bg-slate-100 rounded-2xl px-4 py-2.5">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Actions */}
          {messages.length <= 2 && (
            <div className="px-4 pb-2">
              <div className="flex flex-wrap gap-2">
                {quickActions.map((action, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setInput(action);
                      inputRef.current?.focus();
                    }}
                    className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-full text-slate-600 transition-colors"
                  >
                    {action}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="p-4 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask me anything..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all text-sm"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
