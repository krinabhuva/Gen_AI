import os
import time
import google.generativeai as genai
from typing import Generator, Dict, List

class AIService:
    def __init__(self):
        pass

    def generate_chat_response(
        self, 
        prompt: str, 
        history: List[Dict[str, str]], 
        api_key: str = None, 
        temperature: float = 0.7, 
        system_instruction: str = None
    ) -> Generator[str, None, None]:
        """
        Generates a streaming response for the chat input.
        Falls back to a simulated response if no API key is provided or if the API call fails.
        """
        effective_key = api_key or os.getenv("GEMINI_API_KEY")
        
        if effective_key:
            try:
                genai.configure(api_key=effective_key)
                
                # Format model configuration
                config = {}
                if system_instruction:
                    config["system_instruction"] = system_instruction
                
                generation_config = {}
                if temperature is not None:
                    generation_config["temperature"] = temperature
                
                model = genai.GenerativeModel('gemini-1.5-flash', system_instruction=system_instruction)
                
                # Convert standard chat history structure to Gemini API format
                formatted_history = []
                for msg in history[:-1]:  # exclude latest user prompt
                    role = 'user' if msg.get('role') == 'user' else 'model'
                    formatted_history.append({
                        "role": role,
                        "parts": [msg.get('content', '')]
                    })
                
                chat = model.start_chat(history=formatted_history)
                response = chat.send_message(
                    prompt, 
                    generation_config=genai.types.GenerationConfig(**generation_config), 
                    stream=True
                )
                
                for chunk in response:
                    if chunk.text:
                        yield chunk.text
                return
            except Exception as e:
                yield f"\n\n*[Error connecting to Gemini API: {str(e)}. Switching to simulation mode]*\n\n"
        
        # Local fallback simulation if no key or on failure
        yield from self._simulate_response(prompt)

    def _simulate_response(self, prompt: str) -> Generator[str, None, None]:
        prompt_lower = prompt.lower()
        if "hello" in prompt_lower or "hi" in prompt_lower or "hey" in prompt_lower:
            response = "Greetings! I am **KriYa AI**, your active intelligence assistant. How can I help you accomplish your tasks today?"
        elif "code" in prompt_lower or "python" in prompt_lower or "function" in prompt_lower:
            response = (
                "Here is an example of a clean, modular Python function that reads a file and counts the occurrences of words:\n\n"
                "```python\nimport re\nfrom collections import Counter\n\ndef count_words(file_path: str) -> Counter:\n    \"\"\"Reads a text file and returns a frequency map of words.\"\"\"\n    try:\n        with open(file_path, 'r', encoding='utf-8') as f:\n            text = f.read().lower()\n            words = re.findall(r'\\b\\w+\\b', text)\n            return Counter(words)\n    except FileNotFoundError:\n        print(f\"Error: File {file_path} not found.\")\n        return Counter()\n\n# Usage:\n# word_counts = count_words(\"sandbox/example.txt\")\n# print(word_counts.most_common(5))\n```\n\n"
                "Generators and context managers are excellent for resource-efficient Python programming. What coding tasks can I help you automate?"
            )
        elif "help" in prompt_lower or "features" in prompt_lower:
            response = (
                "I am equipped with the following interactive modules:\n\n"
                "1. **KriYa Chat**: Fully responsive chat assistant. Provide your API key in settings for real-time model access.\n"
                "2. **KriYa Agent (Action Center)**: Provide a goal (e.g., 'Analyze logs', 'Generate a website script'). I will plan and execute it step-by-step, running Python files inside the `sandbox/` directory.\n"
                "3. **KriYa Canvas**: Describe an image, and I will generate a visual output for you.\n"
                "4. **Prompt Architect**: Input simple ideas to get optimized, structural system/user prompts."
            )
        else:
            response = (
                f"I have received your request: '{prompt}'. In standard offline mode, I simulate responses. "
                "To unlock live, real-time Gemini generation, enter your **Gemini API Key** in the **Settings** panel (stored securely on your device).\n\n"
                "Try out the **KriYa Agent** tab above to see task breakdown and execution in our local workspace sandbox!"
            )
        
        # Stream the response word by word
        for word in response.split(" "):
            yield word + " "
            time.sleep(0.03)
