// ===== State Management =====
const state = {
    currentProvider: 'gemini',
    conversationHistory: [],
    isLoading: false
};

// ===== DOM Elements =====
const elements = {
    chatMessages: document.getElementById('chatMessages'),
    chatContainer: document.getElementById('chatContainer'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
    charCount: document.getElementById('charCount'),
    settingsBtn: document.getElementById('settingsBtn'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettings: document.getElementById('closeSettings'),
    clearChat: document.getElementById('clearChat'),
    providerBtns: document.querySelectorAll('.provider-btn'),
    geminiKey: document.getElementById('geminiKey'),
    openaiKey: document.getElementById('openaiKey'),
    geminiStatus: document.getElementById('geminiStatus'),
    openaiStatus: document.getElementById('openaiStatus')
};

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    checkApiStatus();
    autoResizeTextarea();
});

function initializeEventListeners() {
    // Message input
    elements.messageInput.addEventListener('input', handleInputChange);
    elements.messageInput.addEventListener('keydown', handleKeyDown);
    elements.sendBtn.addEventListener('click', sendMessage);

    // Provider selection
    elements.providerBtns.forEach(btn => {
        btn.addEventListener('click', () => switchProvider(btn.dataset.provider));
    });

    // Settings modal
    elements.settingsBtn.addEventListener('click', () => toggleModal(true));
    elements.closeSettings.addEventListener('click', () => toggleModal(false));
    elements.settingsModal.addEventListener('click', (e) => {
        if (e.target === elements.settingsModal) toggleModal(false);
    });

    // Clear chat
    elements.clearChat.addEventListener('click', clearConversation);

    // API key save buttons
    document.querySelectorAll('.save-key-btn').forEach(btn => {
        btn.addEventListener('click', () => saveApiKey(btn.dataset.provider));
    });

    // Toggle password visibility
    document.querySelectorAll('.toggle-visibility').forEach(btn => {
        btn.addEventListener('click', () => togglePasswordVisibility(btn.dataset.target));
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') toggleModal(false);
    });
}

// ===== Input Handling =====
function handleInputChange() {
    const value = elements.messageInput.value;
    elements.charCount.textContent = value.length;
    elements.sendBtn.disabled = value.trim().length === 0 || state.isLoading;
    autoResizeTextarea();
}

function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!elements.sendBtn.disabled) {
            sendMessage();
        }
    }
}

function autoResizeTextarea() {
    const textarea = elements.messageInput;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

// ===== Provider Switching =====
function switchProvider(provider) {
    state.currentProvider = provider;

    elements.providerBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.provider === provider);
    });

    // Update AI avatar in welcome message
    const aiAvatars = document.querySelectorAll('.ai-avatar');
    aiAvatars.forEach(avatar => {
        avatar.textContent = provider === 'gemini' ? '✦' : '◉';
        avatar.style.background = provider === 'gemini'
            ? 'linear-gradient(135deg, #4285f4 0%, #34a853 50%, #fbbc04 100%)'
            : 'linear-gradient(135deg, #10a37f 0%, #1a7f64 100%)';
        avatar.style.webkitBackgroundClip = 'text';
        avatar.style.webkitTextFillColor = 'transparent';
    });

    showToast(`Switched to ${provider === 'gemini' ? 'Gemini' : 'OpenAI'}`);
}

// ===== Message Handling =====
async function sendMessage() {
    const message = elements.messageInput.value.trim();
    if (!message || state.isLoading) return;

    // Add user message
    addMessage(message, 'user');
    elements.messageInput.value = '';
    handleInputChange();

    // Show typing indicator
    state.isLoading = true;
    elements.sendBtn.disabled = true;
    const typingIndicator = showTypingIndicator();

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                provider: state.currentProvider,
                history: state.conversationHistory
            })
        });

        const data = await response.json();

        // Remove typing indicator
        typingIndicator.remove();

        if (response.ok) {
            addMessage(data.response, 'ai');
            // Update conversation history
            state.conversationHistory.push(
                { role: 'user', content: message },
                { role: 'assistant', content: data.response }
            );
        } else {
            showError(data.error || 'Failed to get response');
        }
    } catch (error) {
        typingIndicator.remove();
        showError('Network error. Please check your connection.');
        console.error('Chat error:', error);
    } finally {
        state.isLoading = false;
        handleInputChange();
    }
}

function addMessage(content, role) {
    const isUser = role === 'user';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user-message' : 'ai-message'}`;

    const avatarContent = isUser ? '👤' : (state.currentProvider === 'gemini' ? '✦' : '◉');

    messageDiv.innerHTML = `
        <div class="message-avatar">
            ${isUser ? '<span>👤</span>' : `<span class="ai-avatar">${avatarContent}</span>`}
        </div>
        <div class="message-content">
            <div class="message-bubble">
                ${formatMessage(content)}
                <button class="copy-btn" onclick="copyMessage(this)">📋 Copy</button>
            </div>
            <div class="message-time">${time}</div>
        </div>
    `;

    elements.chatMessages.appendChild(messageDiv);
    scrollToBottom();
}

function formatMessage(content) {
    // Convert markdown-style code blocks
    content = content.replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
    // Convert inline code
    content = content.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Convert bold
    content = content.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Convert italic
    content = content.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    // Convert line breaks to paragraphs
    content = content.split('\n\n').map(p => `<p>${p}</p>`).join('');
    content = content.replace(/\n/g, '<br>');

    return content;
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message ai-message typing';
    typingDiv.innerHTML = `
        <div class="message-avatar">
            <span class="ai-avatar">${state.currentProvider === 'gemini' ? '✦' : '◉'}</span>
        </div>
        <div class="message-content">
            <div class="message-bubble typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        </div>
    `;
    elements.chatMessages.appendChild(typingDiv);
    scrollToBottom();
    return typingDiv;
}

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = `⚠️ ${message}`;
    elements.chatMessages.appendChild(errorDiv);
    scrollToBottom();

    // Auto-remove after 5 seconds
    setTimeout(() => errorDiv.remove(), 5000);
}

function scrollToBottom() {
    elements.chatContainer.scrollTo({
        top: elements.chatContainer.scrollHeight,
        behavior: 'smooth'
    });
}

// ===== Copy Function =====
window.copyMessage = function (btn) {
    const bubble = btn.closest('.message-bubble');
    const text = bubble.textContent.replace('📋 Copy', '').trim();

    navigator.clipboard.writeText(text).then(() => {
        const originalText = btn.textContent;
        btn.textContent = '✓ Copied!';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    }).catch(err => {
        console.error('Copy failed:', err);
    });
};

// ===== Settings Modal =====
function toggleModal(show) {
    elements.settingsModal.classList.toggle('active', show);
    if (show) {
        document.body.style.overflow = 'hidden';
    } else {
        document.body.style.overflow = '';
    }
}

function togglePasswordVisibility(targetId) {
    const input = document.getElementById(targetId);
    input.type = input.type === 'password' ? 'text' : 'password';
}

async function saveApiKey(provider) {
    const keyInput = provider === 'gemini' ? elements.geminiKey : elements.openaiKey;
    const statusEl = provider === 'gemini' ? elements.geminiStatus : elements.openaiStatus;
    const apiKey = keyInput.value.trim();

    if (!apiKey) {
        statusEl.textContent = 'Please enter an API key';
        statusEl.className = 'api-status error';
        return;
    }

    statusEl.textContent = 'Saving...';
    statusEl.className = 'api-status';

    try {
        const response = await fetch('/api/update-key', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                provider: provider,
                api_key: apiKey
            })
        });

        const data = await response.json();

        if (data.success) {
            statusEl.textContent = '✓ API key saved successfully!';
            statusEl.className = 'api-status success';
            keyInput.value = '';
            showToast(`${provider === 'gemini' ? 'Gemini' : 'OpenAI'} API key updated!`);
        } else {
            statusEl.textContent = data.error || 'Failed to save API key';
            statusEl.className = 'api-status error';
        }
    } catch (error) {
        statusEl.textContent = 'Network error. Please try again.';
        statusEl.className = 'api-status error';
    }
}

async function checkApiStatus() {
    try {
        const response = await fetch('/api/status');
        const data = await response.json();

        if (data.gemini) {
            elements.geminiStatus.textContent = '✓ API key configured';
            elements.geminiStatus.className = 'api-status success';
        }

        if (data.openai) {
            elements.openaiStatus.textContent = '✓ API key configured';
            elements.openaiStatus.className = 'api-status success';
        }

        // Auto-select first available provider
        if (!data.gemini && data.openai) {
            switchProvider('openai');
        }
    } catch (error) {
        console.error('Failed to check API status:', error);
    }
}

function clearConversation() {
    state.conversationHistory = [];

    // Remove all messages except welcome
    const messages = elements.chatMessages.querySelectorAll('.message:not(.welcome-message)');
    messages.forEach(msg => msg.remove());

    // Remove error messages
    const errors = elements.chatMessages.querySelectorAll('.error-message');
    errors.forEach(err => err.remove());

    showToast('Conversation cleared');
    toggleModal(false);
}

// ===== Toast Notifications =====
function showToast(message) {
    // Remove existing toast
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(139, 92, 246, 0.9);
        color: white;
        padding: 12px 24px;
        border-radius: 30px;
        font-size: 0.9rem;
        font-weight: 500;
        z-index: 1000;
        animation: toastIn 0.3s ease, toastOut 0.3s ease 2.7s forwards;
    `;

    // Add animation keyframes if not exists
    if (!document.querySelector('#toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
            @keyframes toastIn {
                from { opacity: 0; transform: translateX(-50%) translateY(20px); }
                to { opacity: 1; transform: translateX(-50%) translateY(0); }
            }
            @keyframes toastOut {
                from { opacity: 1; transform: translateX(-50%) translateY(0); }
                to { opacity: 0; transform: translateX(-50%) translateY(-20px); }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
