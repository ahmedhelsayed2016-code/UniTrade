    import { useEffect, useRef, useState } from 'react'
    import { Link, Navigate, useSearchParams } from 'react-router-dom'
    import Brand from '../components/Brand.jsx'
    import './Home.css'

    export default function Messages({ user, onLogout }) {
    const [searchParams, setSearchParams] = useSearchParams()
    const initialConvId = searchParams.get('c') || ''

    const [conversations, setConversations] = useState([])
    const [loadingConvs, setLoadingConvs] = useState(true)
    const [selectedConvId, setSelectedConvId] = useState(initialConvId)

    const [messagesState, setMessagesState] = useState({ convId: '', conversation: null, messages: [] })
    const [messageText, setMessageText] = useState('')
    const [isSending, setIsSending] = useState(false)
    const [error, setError] = useState('')

    const messagesEndRef = useRef(null)
    const activeConvId = selectedConvId || (conversations[0]?.id ?? '')
    const loadingMessages = Boolean(activeConvId) && messagesState.convId !== activeConvId

    useEffect(() => {
        if (!user) return
        const controller = new AbortController()

        async function loadConversations(isInitial = false) {
        try {
            const res = await fetch('/api/chat/conversations', {
            credentials: 'include',
            signal: controller.signal
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.message || 'Could not load conversations.')
            if (!controller.signal.aborted) {
            const list = (data.conversations ?? []).map(c =>
                c.id === activeConvId ? { ...c, unreadCount: 0 } : c
            )
            setConversations(list)
            if (isInitial) setLoadingConvs(false)
            }
        } catch (err) {
            if (!controller.signal.aborted && isInitial) {
            setError(err.message || 'Could not load conversations.')
            setLoadingConvs(false)
            }
        }
        }

        void loadConversations(true)
        const interval = setInterval(() => loadConversations(false), 5000)

        return () => {
        controller.abort()
        clearInterval(interval)
        }
    }, [user, activeConvId])

    useEffect(() => {
        if (!user || !activeConvId) return
        const controller = new AbortController()

        async function loadMessages() {
        try {
            const res = await fetch(`/api/chat/conversations/${activeConvId}/messages`, {
            credentials: 'include',
            signal: controller.signal
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.message || 'Could not load messages.')
            if (!controller.signal.aborted) {
            setMessagesState({
                convId: activeConvId,
                conversation: data.conversation,
                messages: data.messages ?? []
            })

            // تعليم رسائل المحادثة المفتوحة كمقروءة وتصفير العداد
            fetch(`/api/chat/conversations/${activeConvId}/read`, {
                method: 'PATCH',
                credentials: 'include'
            }).catch(() => {})

            setConversations(prev =>
                prev.map(c => (c.id === activeConvId ? { ...c, unreadCount: 0 } : c))
            )
            }
        } catch (err) {
            if (!controller.signal.aborted) {
            setError(err.message || 'Could not load messages.')
            }
        }
        }

        void loadMessages()
        const interval = setInterval(loadMessages, 4000)

        return () => {
        controller.abort()
        clearInterval(interval)
        }
    }, [user, activeConvId])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messagesState.messages.length])

    if (!user) return <Navigate to="/login" replace />

    async function handleSendMessage(event) {
        event.preventDefault()
        const trimmed = messageText.trim()
        if (!trimmed || !activeConvId || isSending) return

        setIsSending(true)
        setError('')
        try {
        const res = await fetch(`/api/chat/conversations/${activeConvId}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ text: trimmed })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Could not send message.')

        setMessagesState(prev => ({
            ...prev,
            messages: [...prev.messages, data.message]
        }))
        setConversations(prev =>
            prev.map(c =>
            c.id === activeConvId
                ? { ...c, lastMessageText: trimmed, lastMessageAt: new Date().toISOString(), unreadCount: 0 }
                : c
            )
        )
        setMessageText('')
        } catch (err) {
        setError(err.message || 'Could not send message.')
        } finally {
        setIsSending(false)
        }
    }

    const currentUserId = String(user.id || user._id || '')
    const activeConversation = messagesState.convId === activeConvId
        ? messagesState.conversation
        : conversations.find(c => c.id === activeConvId)

    const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0)

    return (
        <div className="market-page">
        <header className="market-header">
            <nav className="market-width market-nav" aria-label="Main navigation">
            <Brand className="market-brand" />
            <div className="market-nav-items" data-open={true}>
                <div className="market-links">
                <Link to="/">Home</Link>
                <Link to="/favorites">Favorites</Link>
                <Link to="/cart">Cart</Link>
                <Link to="/messages" aria-current="page">
                    Messages{totalUnread > 0 ? ` (${totalUnread})` : ''}
                </Link>
                </div>
                <div className="market-account">
                <Link to="/sell">+ Sell</Link>
                <Link to="/profile">My profile</Link>
                <button type="button" onClick={onLogout}>Log out</button>
                </div>
            </div>
            </nav>
        </header>

        <main className="market-width market-main">
            <section className="market-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                <h1>Messages 💬{totalUnread > 0 ? ` (${totalUnread} unread)` : ''}</h1>
                <p style={{ opacity: 0.8, marginTop: '0.2rem' }}>Direct chat between buyers and sellers.</p>
                </div>
                <Link to="/" className="market-sell">← Back to marketplace</Link>
            </div>

            {error && <p role="alert" style={{ color: '#b91c1c', marginBottom: '0.75rem' }}>{error}</p>}
            {loadingConvs && <p role="status">Loading conversations…</p>}

            {!loadingConvs && conversations.length === 0 && (
                <div style={{ padding: '2rem 0' }}>
                <p>No conversations yet. Open any item and click &ldquo;Chat with seller&rdquo; to start talking.</p>
                <Link className="market-primary" to="/">Browse items</Link>
                </div>
            )}

            {!loadingConvs && conversations.length > 0 && (
                <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '1rem',
                    alignItems: 'stretch'
                }}
                >
                <aside
                    aria-label="Conversations list"
                    style={{
                    borderRadius: '14px',
                    border: '1px solid rgba(44, 30, 20, 0.15)',
                    background: 'rgba(255, 255, 255, 0.65)',
                    overflow: 'hidden',
                    maxHeight: '540px',
                    overflowY: 'auto'
                    }}
                >
                    {conversations.map(conv => {
                    const isSelected = conv.id === activeConvId
                    const hasUnread = (conv.unreadCount || 0) > 0 && !isSelected
                    const otherName = [conv.otherUser?.firstName, conv.otherUser?.lastName].filter(Boolean).join(' ')
                        || conv.otherUser?.username
                        || 'Student'

                    return (
                        <button
                        key={conv.id}
                        type="button"
                        onClick={() => {
                            setSelectedConvId(conv.id)
                            setSearchParams({ c: conv.id })
                            setConversations(prev =>
                            prev.map(c => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
                            )
                            fetch(`/api/chat/conversations/${conv.id}/read`, {
                            method: 'PATCH',
                            credentials: 'include'
                            }).catch(() => {})
                        }}
                        style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '0.85rem 1rem',
                            border: 'none',
                            borderBottom: '1px solid rgba(44, 30, 20, 0.08)',
                            borderLeft: hasUnread ? '4px solid #2c1e14' : '4px solid transparent',
                            background: isSelected
                            ? 'rgba(44, 30, 20, 0.1)'
                            : hasUnread
                                ? '#fdf6ec'
                                : 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            gap: '0.75rem',
                            alignItems: 'center'
                        }}
                        >
                        {conv.item?.imageUrl ? (
                            <img src={conv.item.imageUrl} alt="" style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
                        ) : (
                            <div style={{ width: '48px', height: '48px', borderRadius: '8px', background: 'rgba(0,0,0,0.06)', display: 'grid', placeItems: 'center', fontSize: '0.7rem', flexShrink: 0 }}>
                            Item
                            </div>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', alignItems: 'center' }}>
                            <strong style={{ fontWeight: hasUnread ? 800 : 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {otherName}
                            </strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                {hasUnread && (
                                <span
                                    aria-label={`${conv.unreadCount} unread messages`}
                                    style={{
                                    minWidth: '20px',
                                    height: '20px',
                                    padding: '0 6px',
                                    borderRadius: '999px',
                                    background: '#2c1e14',
                                    color: '#fcfaf6',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                    }}
                                >
                                    {conv.unreadCount}
                                </span>
                                )}
                                <span style={{ fontSize: '0.72rem', padding: '0.1rem 0.45rem', borderRadius: '999px', background: 'rgba(44, 30, 20, 0.08)' }}>
                                {conv.role === 'buyer' ? 'Seller' : 'Buyer'}
                                </span>
                            </div>
                            </div>
                            <p style={{ margin: '0.15rem 0', fontSize: '0.82rem', fontWeight: hasUnread ? 700 : 600, opacity: hasUnread ? 0.95 : 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {conv.item?.title || 'Item'}
                            </p>
                            <p
                            style={{
                                margin: 0,
                                fontSize: '0.8rem',
                                fontWeight: hasUnread ? 700 : 400,
                                color: hasUnread ? '#2c1e14' : 'inherit',
                                opacity: hasUnread ? 1 : 0.65,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}
                            >
                            {conv.lastMessageText || 'No messages yet'}
                            </p>
                        </div>
                        </button>
                    )
                    })}
                </aside>

                <div
                    style={{
                    gridColumn: 'span 2',
                    minWidth: 0,
                    borderRadius: '14px',
                    border: '1px solid rgba(44, 30, 20, 0.15)',
                    background: '#fcfaf6',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '540px'
                    }}
                >
                    {activeConversation && (
                    <div
                        style={{
                        padding: '0.85rem 1rem',
                        borderBottom: '1px solid rgba(44, 30, 20, 0.12)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                        flexWrap: 'wrap'
                        }}
                    >
                        <div>
                        <strong>
                            {[activeConversation.otherUser?.firstName, activeConversation.otherUser?.lastName].filter(Boolean).join(' ')
                            || activeConversation.otherUser?.username}
                        </strong>
                        {activeConversation.item && (
                            <span style={{ display: 'block', fontSize: '0.84rem', opacity: 0.75 }}>
                            About: {activeConversation.item.title} (EGP {activeConversation.item.price})
                            </span>
                        )}
                        </div>
                        {activeConversation.item?.id && (
                        <Link to={`/items/${activeConversation.item.id}`} className="market-sell" style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}>
                            View item
                        </Link>
                        )}
                    </div>
                    )}

                    <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {loadingMessages && <p role="status">Loading messages…</p>}

                    {!loadingMessages && messagesState.messages.length === 0 && (
                        <p style={{ opacity: 0.7, textAlign: 'center', margin: 'auto 0' }}>
                        Say hello! Ask about availability, condition, or where to meet on campus.
                        </p>
                    )}

                    {!loadingMessages && messagesState.messages.map(msg => {
                        const isMine = currentUserId && msg.sender?.id && String(msg.sender.id) === currentUserId
                        return (
                        <div
                            key={msg.id}
                            style={{
                            alignSelf: isMine ? 'flex-end' : 'flex-start',
                            maxWidth: '75%',
                            padding: '0.6rem 0.9rem',
                            borderRadius: '14px',
                            background: isMine ? '#2c1e14' : 'rgba(44, 30, 20, 0.08)',
                            color: isMine ? '#fcfaf6' : 'inherit'
                            }}
                        >
                            <p style={{ margin: 0, whiteSpace: 'pre-line', lineHeight: 1.45 }}>{msg.text}</p>
                            <span style={{ display: 'block', fontSize: '0.72rem', opacity: 0.7, marginTop: '0.25rem', textAlign: 'right' }}>
                            {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                        </div>
                        )
                    })}
                    <div ref={messagesEndRef} />
                    </div>

                    <form
                    onSubmit={handleSendMessage}
                    style={{
                        padding: '0.75rem',
                        borderTop: '1px solid rgba(44, 30, 20, 0.12)',
                        display: 'flex',
                        gap: '0.5rem'
                    }}
                    >
                    <input
                        type="text"
                        maxLength={1000}
                        placeholder="Write a message..."
                        value={messageText}
                        onChange={e => setMessageText(e.target.value)}
                        style={{
                        flex: 1,
                        padding: '0.55rem 0.85rem',
                        borderRadius: '999px',
                        border: '1px solid rgba(44, 30, 20, 0.22)',
                        background: '#fff'
                        }}
                    />
                    <button type="submit" className="market-primary" disabled={isSending || !messageText.trim()}>
                        {isSending ? 'Sending…' : 'Send'}
                    </button>
                    </form>
                </div>
                </div>
            )}
            </section>
        </main>
        </div>
    )
    }