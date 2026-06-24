from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import StreamingResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Optional
import json
import os

from backend.services.ai_service import AIService
from backend.services.image_service import ImageService
from backend.services.kriya_agent import KriyaAgent

app = FastAPI(title="KriYa AI Server")

# Setup CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Backend services
ai_service = AIService()
image_service = ImageService()
kriya_agent = KriyaAgent()

# Ensure required folders exist
os.makedirs("static/generations", exist_ok=True)
os.makedirs("sandbox", exist_ok=True)

# Mount static directory
app.mount("/static", StaticFiles(directory="static"), name="static")

class ChatRequest(BaseModel):
    prompt: str
    history: List[Dict[str, str]]
    api_key: Optional[str] = None
    temperature: Optional[float] = 0.7
    system_instruction: Optional[str] = None

class AgentRequest(BaseModel):
    goal: str
    api_key: Optional[str] = None

class ImageRequest(BaseModel):
    prompt: str

class RefineRequest(BaseModel):
    prompt: str
    api_key: Optional[str] = None

@app.get("/", response_class=HTMLResponse)
async def get_index():
    index_path = os.path.join(os.getcwd(), "static", "index.html")
    if not os.path.exists(index_path):
        # Return basic loading template if file doesn't exist yet
        return """
        <html>
            <head><title>KriYa AI Loading...</title></head>
            <body style="background:#0a0a16;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">
                <h2>Initializing KriYa AI Frontend Assets...</h2>
            </body>
        </html>
        """
    with open(index_path, "r", encoding="utf-8") as f:
        return f.read()

@app.post("/api/chat")
async def chat_endpoint(request: ChatRequest):
    def event_generator():
        for chunk in ai_service.generate_chat_response(
            prompt=request.prompt,
            history=request.history,
            api_key=request.api_key,
            temperature=request.temperature,
            system_instruction=request.system_instruction
        ):
            yield chunk

    return StreamingResponse(event_generator(), media_type="text/plain")

@app.post("/api/agent/run")
async def agent_endpoint(request: AgentRequest):
    def event_generator():
        for progress in kriya_agent.execute_goal(
            goal=request.goal,
            api_key=request.api_key
        ):
            yield json.dumps(progress) + "\n"

    return StreamingResponse(event_generator(), media_type="text/plain")

@app.post("/api/generate-image")
async def generate_image_endpoint(request: ImageRequest):
    try:
        image_url = image_service.generate_image(request.prompt)
        return {"status": "success", "image_url": image_url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/refine-prompt")
async def refine_prompt_endpoint(request: RefineRequest):
    try:
        system_instruction = (
            "You are the Prompt Architect of KriYa AI. Your goal is to transform the user's basic prompt into a highly optimized, "
            "detailed, structured system prompt template. Include sections for: [Context], [Objective], [Instructions/Guidelines], "
            "and [Output Format]. Return ONLY the optimized prompt markdown, with no extra conversational text."
        )
        
        effective_key = request.api_key or os.getenv("GEMINI_API_KEY")
        if effective_key:
            import google.generativeai as genai
            try:
                genai.configure(api_key=effective_key)
                model = genai.GenerativeModel('gemini-1.5-flash', system_instruction=system_instruction)
                response = model.generate_content(f"Refine this prompt: {request.prompt}")
                return {"status": "success", "refined_prompt": response.text}
            except Exception as e:
                print(f"Error refining prompt via API: {e}")
        
        # Offline template expansion fallback
        refined = (
            f"# Optimized Prompt: {request.prompt}\n\n"
            f"## [Role & Context]\n"
            f"Act as a professional subject matter expert specialized in the domain of '{request.prompt}'. "
            f"Provide highly detailed, structurally sound, and context-aware responses.\n\n"
            f"## [Core Objective]\n"
            f"To satisfy the prompt query: \"{request.prompt}\" with maximum clarity, accuracy, and depth.\n\n"
            f"## [Operational Guidelines]\n"
            f"- **Deconstruct Complexity**: Break down the explanation into logical subheadings.\n"
            f"- **Formatting**: Use Markdown code blocks, tables, and lists to make information scannable.\n"
            f"- **Evidence & Reasoning**: Explain the 'why' behind any recommendations or statements.\n"
            f"- **Action Oriented**: Ensure advice translates to actionable steps.\n\n"
            f"## [Target Output Format]\n"
            f"1. Executive Summary (1-2 sentences)\n"
            f"2. Core Concepts Explained\n"
            f"3. Practical Step-by-Step Implementation Guide\n"
            f"4. Potential Edge Cases & Mitigation Strategies"
        )
        return {"status": "success", "refined_prompt": refined}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
