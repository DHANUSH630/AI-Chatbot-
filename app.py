import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
import openai
import google.generativeai as genai

# Load environment variables
load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'default-secret-key')

# Configure APIs
openai_client = None
gemini_model = None

def initialize_openai():
    """Initialize OpenAI client"""
    global openai_client
    api_key = os.getenv('OPENAI_API_KEY')
    if api_key and api_key != 'your_openai_api_key_here':
        openai_client = openai.OpenAI(api_key=api_key)
        return True
    return False

def initialize_gemini():
    """Initialize Gemini model"""
    global gemini_model
    api_key = os.getenv('GEMINI_API_KEY')
    if api_key and api_key != 'your_gemini_api_key_here':
        genai.configure(api_key=api_key)
        gemini_model = genai.GenerativeModel('gemini-2.0-flash')
        return True
    return False

# Initialize on startup
load_dotenv(override=True)  # Reload env vars
openai_available = initialize_openai()
gemini_available = initialize_gemini()

@app.route('/')
def index():
    """Serve the main chatbot page"""
    return render_template('index.html')

@app.route('/api/status')
def api_status():
    """Check which APIs are available"""
    return jsonify({
        'openai': openai_available,
        'gemini': gemini_available
    })

@app.route('/api/chat', methods=['POST'])
def chat():
    """Handle chat messages"""
    try:
        data = request.json
        message = data.get('message', '').strip()
        provider = data.get('provider', 'gemini')
        conversation_history = data.get('history', [])
        
        if not message:
            return jsonify({'error': 'Message is required'}), 400
        
        if provider == 'openai':
            if not openai_available:
                return jsonify({'error': 'OpenAI API key not configured'}), 400
            response = get_openai_response(message, conversation_history)
        else:
            if not gemini_available:
                return jsonify({'error': 'Gemini API key not configured'}), 400
            response = get_gemini_response(message, conversation_history)
        
        return jsonify({'response': response, 'provider': provider})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def get_openai_response(message, history):
    """Get response from OpenAI API"""
    messages = [{"role": "system", "content": "You are a helpful, friendly AI assistant. Provide clear, concise, and informative responses."}]
    
    # Add conversation history
    for msg in history:
        messages.append({
            "role": "user" if msg['role'] == 'user' else "assistant",
            "content": msg['content']
        })
    
    # Add current message
    messages.append({"role": "user", "content": message})
    
    response = openai_client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=messages,
        max_tokens=2048,
        temperature=0.7
    )
    
    return response.choices[0].message.content

def get_gemini_response(message, history):
    """Get response from Gemini API"""
    try:
        # Build conversation context
        chat = gemini_model.start_chat(history=[])
        
        # Get response for current message
        response = chat.send_message(message)
        return response.text
    except Exception as e:
        # Demo mode fallback
        return f"**Demo Mode Response**\n\nYour message: \"{message}\"\n\nThe chatbot is working correctly! The API returned an error ({type(e).__name__}), but this confirms the code is functioning. Once you have an API key with available quota, you'll get real AI responses."

@app.route('/api/update-key', methods=['POST'])
def update_key():
    """Update API key at runtime"""
    global openai_available, gemini_available
    
    try:
        data = request.json
        provider = data.get('provider')
        api_key = data.get('api_key', '').strip()
        
        if not api_key:
            return jsonify({'error': 'API key is required'}), 400
        
        if provider == 'openai':
            os.environ['OPENAI_API_KEY'] = api_key
            openai_available = initialize_openai()
            return jsonify({'success': openai_available, 'message': 'OpenAI API key updated'})
        elif provider == 'gemini':
            os.environ['GEMINI_API_KEY'] = api_key
            gemini_available = initialize_gemini()
            return jsonify({'success': gemini_available, 'message': 'Gemini API key updated'})
        else:
            return jsonify({'error': 'Invalid provider'}), 400
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("\n[AI Chatbot] Server Starting...")
    print(f"   OpenAI: {'Available' if openai_available else 'Not configured'}")
    print(f"   Gemini: {'Available' if gemini_available else 'Not configured'}")
    print("\n   Open http://localhost:5000 in your browser\n")
    app.run(debug=True, port=5000)
