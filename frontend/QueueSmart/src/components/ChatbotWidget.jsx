import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { sendChatMessage } from './chatbotApi.js'
import './ChatbotWidget.css'

const WELCOME = {
    id: 'welcome',
    role: 'assistant',
    content: "Hi! I can answer questions about your queue position, estimated wait times, and available services.",
}

const SUGGESTIONS = [
    "What's my position in line?",
    "How long is my wait?",
    "Which service has the shortest wait?",
]

const MAX_HISTORY = 10 // how many past messages are sent along for context

function ChatbotPanel() {
    const [isOpen, setIsOpen] = useState(false)
    const [messages, setMessages] = useState([WELCOME])
    const [input, setInput] = useState('')
    const [isSending, setIsSending] = useState(false)

    const nextId = useRef(0)
    const listRef = useRef(null)
    const inputRef = useRef(null)

    // keep the newest message in view
    useEffect(() => {
        const list = listRef.current
        if (list) list.scrollTop = list.scrollHeight
    }, [messages, isSending, isOpen])

    // focus the text box whenever the panel opens
    useEffect(() => {
        if (isOpen) inputRef.current?.focus()
    }, [isOpen])

    async function sendMessage(text) {
        const content = text.trim()
        if (!content || isSending) return

        // previous real messages (not the greeting, not errors) give the backend context
        const history = messages
            .filter(m => m.id !== WELCOME.id && !m.isError)
            .slice(-MAX_HISTORY)
            .map(({ role, content: body }) => ({ role, content: body }))

        const userMessage = { id: nextId.current++, role: 'user', content }
        setMessages(current => [...current, userMessage])
        setInput('')
        setIsSending(true)

        try {
            const reply = await sendChatMessage(content, history)
            setMessages(current => [...current, { id: nextId.current++, role: 'assistant', content: reply }])
        } catch (error) {
            setMessages(current => [...current, { id: nextId.current++, role: 'assistant', content: error.message, isError: true }])
        } finally {
            setIsSending(false)
        }
    }

    function handleSubmit(event) {
        event.preventDefault()
        sendMessage(input)
    }

    function handleKeyDown(event) {
        if (event.key === 'Escape') setIsOpen(false)
    }

    function clearChat() {
        setMessages([WELCOME])
        setInput('')
    }

    const showSuggestions = messages.length === 1

    return (
        <div className="qs-chat" onKeyDown={handleKeyDown}>
            {isOpen && (
                <section className="qs-chat-panel" aria-label="Queue assistant">
                    <header className="qs-chat-header">
                        <div>
                            <p className="qs-chat-brand">QueueSmart / Assistant</p>
                            <h2>Queue Assistant</h2>
                        </div>
                        <div className="qs-chat-header-actions">
                            <button type="button" className="qs-chat-link" onClick={clearChat}>Clear</button>
                            <button
                                type="button"
                                className="qs-chat-close"
                                aria-label="Close assistant"
                                onClick={() => setIsOpen(false)}
                            >
                                <i className="fa-solid fa-xmark" aria-hidden="true" />
                            </button>
                        </div>
                    </header>

                    <div className="qs-chat-messages" ref={listRef} role="log" aria-live="polite">
                        {messages.map(message => (
                            <div
                                key={message.id}
                                className={`qs-chat-bubble ${message.role === 'user' ? 'from-user' : 'from-bot'}${message.isError ? ' is-error' : ''}`}
                            >
                                {message.content}
                            </div>
                        ))}

                        {showSuggestions && (
                            <div className="qs-chat-suggestions">
                                {SUGGESTIONS.map(suggestion => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        className="qs-chat-chip"
                                        onClick={() => sendMessage(suggestion)}
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}

                        {isSending && (
                            <div className="qs-chat-bubble from-bot qs-chat-typing" aria-label="Assistant is typing">
                                <span /><span /><span />
                            </div>
                        )}
                    </div>

                    <form className="qs-chat-form" onSubmit={handleSubmit}>
                        <input
                            ref={inputRef}
                            className="qs-chat-input"
                            type="text"
                            value={input}
                            onChange={event => setInput(event.target.value)}
                            placeholder="Ask about your queue..."
                            aria-label="Message"
                            maxLength={500}
                            autoComplete="off"
                        />
                        <button type="submit" className="qs-chat-send" disabled={isSending || !input.trim()}>
                            <i className="fa-solid fa-paper-plane" aria-hidden="true" />
                            <span className="qs-chat-sr">Send</span>
                        </button>
                    </form>
                    <p className="qs-chat-disclaimer">AI-generated answers can be wrong. Check Appointments for live status.</p>
                </section>
            )}

            <button
                type="button"
                className="qs-chat-toggle"
                aria-label={isOpen ? 'Close queue assistant' : 'Open queue assistant'}
                aria-expanded={isOpen}
                onClick={() => setIsOpen(open => !open)}
            >
                <i className={isOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-comments'} aria-hidden="true" />
            </button>
        </div>
    )
}

// Only regular users see the assistant (admins manage queues instead of joining them).
function ChatbotWidget() {
    const { user } = useAuth()
    if (user?.role !== 'user') return null
    return <ChatbotPanel />
}

export default ChatbotWidget
