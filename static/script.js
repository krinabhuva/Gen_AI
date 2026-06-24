/* ==========================================
   KriYa AI Interface Logic
   ========================================== */

document.addEventListener("DOMContentLoaded", () => {
    
    // Core Application State
    const state = {
        apiKey: localStorage.getItem("kriya_api_key") || "",
        temperature: parseFloat(localStorage.getItem("kriya_temp")) || 0.7,
        systemInstruction: localStorage.getItem("kriya_system_instruction") || "",
        theme: localStorage.getItem("kriya_theme") || "theme-cyberpunk",
        chatHistory: [],
        currentAgentPlan: []
    };

    // DOM Elements Mapping
    const elements = {
        // Tab Nav
        navItems: document.querySelectorAll(".nav-item[data-target]"),
        panels: document.querySelectorAll(".panel"),
        
        // Settings / Control Panel
        openSettingsBtn: document.getElementById("open-settings"),
        closeSettingsBtn: document.getElementById("close-settings"),
        settingsModal: document.getElementById("settings-modal"),
        apiKeyInput: document.getElementById("settings-api-key"),
        toggleApiKeyVis: document.getElementById("toggle-api-key-vis"),
        tempSlider: document.getElementById("settings-temp"),
        tempValLabel: document.getElementById("temp-val"),
        sysPromptTextarea: document.getElementById("settings-sys-prompt"),
        themeBtns: document.querySelectorAll(".theme-btn"),
        resetSettingsBtn: document.getElementById("reset-settings"),
        saveSettingsBtn: document.getElementById("save-settings"),
        apiStatusDot: document.getElementById("api-status-dot"),
        apiStatusText: document.getElementById("api-status-text"),

        // Chat Interface
        chatBox: document.getElementById("chat-box"),
        chatInput: document.getElementById("chat-input"),
        sendChatBtn: document.getElementById("send-chat-btn"),
        clearChatBtn: document.getElementById("clear-chat"),
        refineChatInputBtn: document.getElementById("refine-chat-input"),

        // Agent Interface
        agentGoalInput: document.getElementById("agent-goal-input"),
        startAgentBtn: document.getElementById("start-agent-btn"),
        resetAgentBtn: document.getElementById("reset-agent-btn"),
        agentBoard: document.getElementById("agent-board"),
        agentSpinner: document.getElementById("agent-spinner"),
        agentStatusLabel: document.getElementById("agent-status-label"),
        planPipelineContainer: document.getElementById("plan-pipeline-container"),
        agentSummaryContainer: document.getElementById("agent-summary-container"),
        agentSummaryText: document.getElementById("agent-summary-text"),
        copySummaryBtn: document.getElementById("copy-summary-btn"),

        // Canvas Interface
        canvasPromptInput: document.getElementById("canvas-prompt-input"),
        generateImageBtn: document.getElementById("generate-image-btn"),
        canvasViewer: document.getElementById("canvas-viewer"),
        viewerPlaceholder: document.getElementById("viewer-placeholder"),
        viewerLoader: document.getElementById("viewer-loader"),
        viewerImgWrap: document.getElementById("viewer-img-wrap"),
        generatedCanvasImg: document.getElementById("generated-canvas-img"),
        canvasActivePrompt: document.getElementById("canvas-active-prompt"),
        downloadCanvasImg: document.getElementById("download-canvas-img"),
        copyCanvasLink: document.getElementById("copy-canvas-link"),
        galleryGrid: document.getElementById("gallery-grid"),
        galleryEmpty: document.getElementById("gallery-empty"),

        // Architect Interface
        architectInput: document.getElementById("architect-input"),
        refinePromptBtn: document.getElementById("refine-prompt-btn"),
        copyRefinedBtn: document.getElementById("copy-refined-btn"),
        architectPlaceholder: document.getElementById("architect-placeholder"),
        architectLoader: document.getElementById("architect-loader"),
        refinedBlock: document.getElementById("refined-block"),
        refinedText: document.getElementById("refined-text")
    };

    /* ==========================================
       1. Setup & Init
       ========================================== */
    function initializeApp() {
        // Apply Theme
        document.body.className = "";
        document.body.classList.add(state.theme);
        elements.themeBtns.forEach(btn => {
            if (btn.getAttribute("data-theme") === state.theme) {
                btn.classList.add("active");
            } else {
                btn.classList.remove("active");
            }
        });

        // Set inputs to match current state
        elements.apiKeyInput.value = state.apiKey;
        elements.tempSlider.value = state.temperature;
        elements.tempValLabel.textContent = state.temperature;
        elements.sysPromptTextarea.value = state.systemInstruction;
        
        // Update connection status
        updateApiStatusUI();
        
        // Configure Marked options
        if (window.marked) {
            marked.setOptions({
                gfm: true,
                breaks: true,
                headerIds: false,
                mangle: false
            });
        }
    }

    function updateApiStatusUI() {
        if (state.apiKey && state.apiKey.trim() !== "") {
            elements.apiStatusDot.className = "pulse-dot green";
            elements.apiStatusText.textContent = "Live Gemini Mode";
        } else {
            elements.apiStatusDot.className = "pulse-dot";
            elements.apiStatusDot.style.backgroundColor = "#5a6e85";
            elements.apiStatusText.textContent = "Simulated Mode";
        }
    }

    // Auto-grow textarea for chat input
    elements.chatInput.addEventListener("input", function() {
        this.style.height = "auto";
        this.style.height = (this.scrollHeight - 4) + "px";
    });

    initializeApp();

    /* ==========================================
       2. Routing / Navigation
       ========================================== */
    elements.navItems.forEach(item => {
        item.addEventListener("click", () => {
            const target = item.getAttribute("data-target");
            
            // Remove active classes
            elements.navItems.forEach(i => i.classList.remove("active"));
            elements.panels.forEach(p => p.classList.remove("active"));
            
            // Add active classes
            item.classList.add("active");
            const activePanel = document.getElementById(target);
            if (activePanel) {
                activePanel.classList.add("active");
            }
        });
    });

    /* ==========================================
       3. Settings Panel Action Handlers
       ========================================== */
    elements.openSettingsBtn.addEventListener("click", () => {
        elements.settingsModal.classList.add("active");
    });

    elements.closeSettingsBtn.addEventListener("click", () => {
        elements.settingsModal.classList.remove("active");
    });

    // Close when clicking overlay backdrop
    elements.settingsModal.addEventListener("click", (e) => {
        if (e.target === elements.settingsModal) {
            elements.settingsModal.classList.remove("active");
        }
    });

    elements.toggleApiKeyVis.addEventListener("click", () => {
        const type = elements.apiKeyInput.type === "password" ? "text" : "password";
        elements.apiKeyInput.type = type;
        const icon = elements.toggleApiKeyVis.querySelector("i");
        if (type === "password") {
            icon.className = "fa-solid fa-eye";
        } else {
            icon.className = "fa-solid fa-eye-slash";
        }
    });

    elements.tempSlider.addEventListener("input", (e) => {
        elements.tempValLabel.textContent = e.target.value;
    });

    elements.themeBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            elements.themeBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
        });
    });

    elements.saveSettingsBtn.addEventListener("click", () => {
        const apiKey = elements.apiKeyInput.value.trim();
        const temperature = parseFloat(elements.tempSlider.value);
        const sysPrompt = elements.sysPromptTextarea.value.trim();
        
        // Find active theme button
        const activeThemeBtn = document.querySelector(".theme-btn.active");
        const theme = activeThemeBtn ? activeThemeBtn.getAttribute("data-theme") : "theme-cyberpunk";

        // Update state
        state.apiKey = apiKey;
        state.temperature = temperature;
        state.systemInstruction = sysPrompt;
        state.theme = theme;

        // Persist
        localStorage.setItem("kriya_api_key", apiKey);
        localStorage.setItem("kriya_temp", temperature.toString());
        localStorage.setItem("kriya_system_instruction", sysPrompt);
        localStorage.setItem("kriya_theme", theme);

        // Apply changes
        document.body.className = "";
        document.body.classList.add(theme);
        updateApiStatusUI();
        elements.settingsModal.classList.remove("active");
    });

    elements.resetSettingsBtn.addEventListener("click", () => {
        elements.apiKeyInput.value = "";
        elements.tempSlider.value = "0.7";
        elements.tempValLabel.textContent = "0.7";
        elements.sysPromptTextarea.value = "";
        
        // Reset theme to Cyberpunk active
        elements.themeBtns.forEach(b => {
            if (b.getAttribute("data-theme") === "theme-cyberpunk") {
                b.classList.add("active");
            } else {
                b.classList.remove("active");
            }
        });
    });

    /* ==========================================
       4. KriYa Chat Controller
       ========================================== */
    // Expose fillChatPrompt globally for Suggestion Chips in HTML
    window.fillChatPrompt = function(promptText) {
        elements.chatInput.value = promptText;
        elements.chatInput.dispatchEvent(new Event("input"));
        elements.chatInput.focus();
    };

    elements.clearChatBtn.addEventListener("click", () => {
        state.chatHistory = [];
        elements.chatBox.innerHTML = `
            <div class="system-welcome-card">
                <div class="welcome-icon"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
                <h2>Welcome to KriYa AI Workspace</h2>
                <p>I am your local active assistant. Ask me questions, generate code templates, or configure settings to connect directly with Gemini model APIs.</p>
                <div class="welcome-suggestions">
                    <button class="suggestion-chip" onclick="fillChatPrompt('Give me a clean Python helper script that parses a log file')">
                        <i class="fa-brands fa-python"></i> Log Parser Script
                    </button>
                    <button class="suggestion-chip" onclick="fillChatPrompt('Explain how recursion works with a visual code example')">
                        <i class="fa-solid fa-code"></i> Explain Recursion
                    </button>
                    <button class="suggestion-chip" onclick="fillChatPrompt('What are the core features of the KriYa AI workspace?')">
                        <i class="fa-solid fa-circle-info"></i> Explore Features
                    </button>
                </div>
            </div>
        `;
    });

    async function sendChatMessage() {
        const text = elements.chatInput.value.trim();
        if (!text) return;

        // Clear welcome card if it's the first message
        const welcome = elements.chatBox.querySelector(".system-welcome-card");
        if (welcome) {
            elements.chatBox.removeChild(welcome);
        }

        // Add User Message bubble
        appendChatBubble("user", text);
        elements.chatInput.value = "";
        elements.chatInput.dispatchEvent(new Event("input")); // reset height

        // Update active history list
        state.chatHistory.push({ role: "user", content: text });

        // Add Assistant bubble framework (empty block with spinner)
        const assistantBubbleId = "msg-" + Date.now();
        const bubbleWrap = appendChatBubble("model", "", assistantBubbleId);
        const bubbleContent = bubbleWrap.querySelector(".bubble-content");
        bubbleContent.innerHTML = `<span class="cursor-typing"><i class="fa-solid fa-circle-notch fa-spin"></i> Synthesizing...</span>`;
        scrollChatToBottom();

        try {
            // Prepare Request body
            const body = {
                prompt: text,
                history: state.chatHistory,
                temperature: state.temperature
            };
            if (state.apiKey) body.api_key = state.apiKey;
            if (state.systemInstruction) body.system_instruction = state.systemInstruction;

            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            // Stream response chunk reader
            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let accumulatedText = "";
            bubbleContent.innerHTML = ""; // clear synthesizer loading text

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                accumulatedText += chunk;

                // Dynamically render Markdown using marked.js
                if (window.marked) {
                    bubbleContent.innerHTML = marked.parse(accumulatedText);
                } else {
                    bubbleContent.innerHTML = accumulatedText;
                }
                
                // Trigger Prism highlight for code elements
                if (window.Prism) {
                    Prism.highlightAllUnder(bubbleContent);
                }
                
                scrollChatToBottom();
            }

            // Push completion response to history state
            state.chatHistory.push({ role: "model", content: accumulatedText });

        } catch (error) {
            console.error("Chat streaming error:", error);
            bubbleContent.innerHTML = `
                <div style="color:var(--error-color);">
                    <i class="fa-solid fa-triangle-exclamation"></i> 
                    Connection error occurred. Please verify server status or settings.
                    <br><small>${error.message}</small>
                </div>
            `;
        }
    }

    function appendChatBubble(role, content, customId = "") {
        const wrap = document.createElement("div");
        wrap.className = `chat-bubble-container ${role}`;
        if (customId) wrap.id = customId;

        const avatar = document.createElement("div");
        avatar.className = "bubble-avatar";
        avatar.innerHTML = role === "user" ? `<i class="fa-solid fa-user"></i>` : `<i class="fa-solid fa-wand-magic-sparkles"></i>`;

        const body = document.createElement("div");
        body.className = "bubble-body";

        const meta = document.createElement("span");
        meta.className = "bubble-meta";
        const now = new Date();
        meta.textContent = `${role === "user" ? "You" : "KriYa AI"} • ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

        const bubble = document.createElement("div");
        bubble.className = "bubble-content";
        if (content) {
            if (window.marked && role === "model") {
                bubble.innerHTML = marked.parse(content);
            } else {
                bubble.textContent = content;
            }
        }

        body.appendChild(meta);
        body.appendChild(bubble);
        wrap.appendChild(avatar);
        wrap.appendChild(body);

        elements.chatBox.appendChild(wrap);
        return wrap;
    }

    function scrollChatToBottom() {
        elements.chatBox.scrollTop = elements.chatBox.scrollHeight;
    }

    // Trigger on Send button or keypress
    elements.sendChatBtn.addEventListener("click", sendChatMessage);
    elements.chatInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendChatMessage();
        }
    });

    // Refine button shortcut to Architect
    elements.refineChatInputBtn.addEventListener("click", () => {
        const prompt = elements.chatInput.value.trim();
        if (prompt) {
            elements.architectInput.value = prompt;
            // switch tabs
            elements.navItems.forEach(i => {
                if (i.getAttribute("data-target") === "architect-panel") {
                    i.click();
                }
            });
        }
    });

    /* ==========================================
       5. KriYa Agent Board
       ========================================== */
    window.fillAgentGoal = function(goalText) {
        elements.agentGoalInput.value = goalText;
        elements.agentGoalInput.focus();
    };

    elements.startAgentBtn.addEventListener("click", async () => {
        const goal = elements.agentGoalInput.value.trim();
        if (!goal) return;

        // Reset and show board panel
        elements.agentBoard.classList.remove("hidden");
        elements.agentSummaryContainer.classList.add("hidden");
        elements.planPipelineContainer.innerHTML = "";
        
        elements.agentSpinner.className = "fa-solid fa-circle-notch fa-spin status-spin";
        elements.agentStatusLabel.textContent = "Status: Initializing Planning Stage...";
        elements.startAgentBtn.disabled = true;

        try {
            const body = { goal: goal };
            if (state.apiKey) body.api_key = state.apiKey;

            const response = await fetch("/api/agent/run", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                // The last element is either empty or an incomplete line
                buffer = lines.pop();

                for (const line of lines) {
                    if (line.trim() === "") continue;
                    try {
                        const packet = JSON.parse(line);
                        handleAgentPacket(packet);
                    } catch (err) {
                        console.error("Failed to parse agent stream line:", line, err);
                    }
                }
            }

        } catch (error) {
            console.error("Agent execution failed:", error);
            elements.agentSpinner.className = "fa-solid fa-circle-exclamation status-spin";
            elements.agentSpinner.style.color = "var(--error-color)";
            elements.agentStatusLabel.textContent = `Status: Execution Pipeline Broken.`;
            elements.planPipelineContainer.insertAdjacentHTML("beforeend", `
                <div class="glass-card" style="border-color:var(--error-color);color:var(--error-color);margin-top:16px;">
                    <h4><i class="fa-solid fa-triangle-exclamation"></i> Execution Pipeline Error</h4>
                    <p style="margin-top:6px;font-size:0.9rem;">${error.message}</p>
                </div>
            `);
        } finally {
            elements.startAgentBtn.disabled = false;
        }
    });

    function handleAgentPacket(packet) {
        switch (packet.status) {
            case "planning":
                elements.agentStatusLabel.textContent = `Status: ${packet.message}`;
                break;
                
            case "planned":
                elements.agentStatusLabel.textContent = `Status: Plan Formulated. Running steps...`;
                state.currentAgentPlan = packet.plan;
                buildPlanPipeline(packet.plan);
                break;
                
            case "running_step":
                elements.agentStatusLabel.textContent = `Status: Running Step ${packet.step_id}...`;
                updateStepUI(packet.step_id, "active", packet.message, packet.details);
                break;
                
            case "step_completed":
                updateStepUI(packet.step_id, "completed", packet.message, "", packet.result);
                break;
                
            case "step_failed":
                elements.agentSpinner.className = "fa-solid fa-circle-xmark status-spin";
                elements.agentSpinner.style.color = "var(--error-color)";
                elements.agentStatusLabel.textContent = `Status: Step failed. Execution halted.`;
                updateStepUI(packet.step_id, "failed", packet.message, packet.error);
                break;
                
            case "finished":
                elements.agentSpinner.className = "fa-solid fa-circle-check status-spin";
                elements.agentSpinner.style.color = "var(--success-color)";
                elements.agentStatusLabel.textContent = `Status: Goal Completed Successfully!`;
                
                // Show Summary Card
                elements.agentSummaryContainer.classList.remove("hidden");
                if (window.marked) {
                    elements.agentSummaryText.innerHTML = marked.parse(packet.summary);
                } else {
                    elements.agentSummaryText.textContent = packet.summary;
                }
                
                // Highlight inside summary
                if (window.Prism) {
                    Prism.highlightAllUnder(elements.agentSummaryText);
                }
                elements.agentSummaryContainer.scrollIntoView({ behavior: 'smooth' });
                break;
        }
    }

    function buildPlanPipeline(plan) {
        elements.planPipelineContainer.innerHTML = "";
        plan.forEach(step => {
            // Render basic shell card for steps
            const card = document.createElement("div");
            card.className = "step-card pending";
            card.id = `agent-step-${step.id}`;
            
            // Format layout content
            const payloadFormatted = step.payload ? escapeHtml(step.payload) : "";
            
            card.innerHTML = `
                <div class="step-card-header" onclick="toggleStepDetails(${step.id})">
                    <div class="step-meta-left">
                        <div class="step-number">${step.id}</div>
                        <span class="step-title">${step.title}</span>
                    </div>
                    <div class="step-status-icon"><i class="fa-solid fa-clock"></i></div>
                </div>
                <div class="step-card-body">
                    <div class="step-body-content">
                        <div>
                            <div class="step-desc-label">Task Description</div>
                            <div class="step-desc-text">${step.description}</div>
                        </div>
                        ${step.type !== 'simulation' ? `
                        <div>
                            <div class="step-desc-label">${step.type === 'write_file' ? 'Write Targets & Contents' : 'Execution Command'}</div>
                            <div class="step-payload-section">
                                <pre class="step-payload-pre"><code>${payloadFormatted}</code></pre>
                            </div>
                        </div>` : ''}
                        <div class="step-console-wrapper hidden">
                            <div class="step-output-label"><i class="fa-solid fa-terminal"></i> Console Logs</div>
                            <pre class="step-output-console"><code>Waiting for execution...</code></pre>
                        </div>
                    </div>
                </div>
            `;
            elements.planPipelineContainer.appendChild(card);
        });
    }

    window.toggleStepDetails = function(stepId) {
        const card = document.getElementById(`agent-step-${stepId}`);
        if (card) {
            card.classList.toggle("expanded");
        }
    };

    function updateStepUI(stepId, stateClass, message, details = "", output = "") {
        const card = document.getElementById(`agent-step-${stepId}`);
        if (!card) return;

        // Reset state classes
        card.className = `step-card ${stateClass} expanded`; // expand active / finished step automatically

        const statusIcon = card.querySelector(".step-status-icon i");
        if (statusIcon) {
            if (stateClass === "active") {
                statusIcon.className = "fa-solid fa-circle-notch fa-spin";
            } else if (stateClass === "completed") {
                statusIcon.className = "fa-solid fa-circle-check";
            } else if (stateClass === "failed") {
                statusIcon.className = "fa-solid fa-circle-xmark";
            }
        }

        // Update output details console wrapper if available
        if (output) {
            const consoleWrapper = card.querySelector(".step-console-wrapper");
            const consoleBlock = card.querySelector(".step-output-console code");
            if (consoleWrapper && consoleBlock) {
                consoleWrapper.classList.remove("hidden");
                consoleBlock.textContent = output;
            }
        }
    }

    elements.resetAgentBtn.addEventListener("click", () => {
        elements.agentBoard.classList.add("hidden");
        elements.planPipelineContainer.innerHTML = "";
        elements.agentSummaryContainer.classList.add("hidden");
        elements.agentGoalInput.value = "";
    });

    elements.copySummaryBtn.addEventListener("click", () => {
        const summaryText = elements.agentSummaryText.textContent;
        navigator.clipboard.writeText(summaryText).then(() => {
            const originalText = elements.copySummaryBtn.innerHTML;
            elements.copySummaryBtn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
            setTimeout(() => {
                elements.copySummaryBtn.innerHTML = originalText;
            }, 1500);
        });
    });

    /* ==========================================
       6. KriYa Canvas (Image Generator)
       ========================================== */
    elements.generateImageBtn.addEventListener("click", async () => {
        const prompt = elements.canvasPromptInput.value.trim();
        if (!prompt) return;

        // Update Loading state
        elements.viewerPlaceholder.classList.add("hidden");
        elements.viewerImgWrap.classList.add("hidden");
        elements.viewerLoader.classList.remove("hidden");
        elements.generateImageBtn.disabled = true;

        try {
            const response = await fetch("/api/generate-image", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: prompt })
            });

            const data = await response.json();
            if (data.status === "success" && data.image_url) {
                // Display generated asset
                elements.viewerLoader.classList.add("hidden");
                elements.viewerImgWrap.classList.remove("hidden");
                
                elements.generatedCanvasImg.src = data.image_url;
                elements.canvasActivePrompt.textContent = `Prompt: "${prompt}"`;
                elements.downloadCanvasImg.href = data.image_url;
                elements.copyCanvasLink.setAttribute("data-link", window.location.origin + data.image_url);

                // Add to Session Gallery
                appendGalleryItem(data.image_url, prompt);
            } else {
                throw new Error(data.detail || "Image generation failed.");
            }
        } catch (error) {
            console.error("Canvas error:", error);
            elements.viewerLoader.classList.add("hidden");
            elements.viewerPlaceholder.classList.remove("hidden");
            alert(`Failed to synthesize image layers: ${error.message}`);
        } finally {
            elements.generateImageBtn.disabled = false;
        }
    });

    function appendGalleryItem(url, prompt) {
        elements.galleryEmpty.classList.add("hidden");
        
        const wrap = document.createElement("div");
        wrap.className = "gallery-item";
        wrap.title = prompt;
        wrap.innerHTML = `<img src="${url}" alt="${prompt}">`;

        wrap.addEventListener("click", () => {
            // Set as active in viewer
            elements.viewerPlaceholder.classList.add("hidden");
            elements.viewerLoader.classList.add("hidden");
            elements.viewerImgWrap.classList.remove("hidden");
            
            elements.generatedCanvasImg.src = url;
            elements.canvasActivePrompt.textContent = `Prompt: "${prompt}"`;
            elements.downloadCanvasImg.href = url;
            elements.copyCanvasLink.setAttribute("data-link", window.location.origin + url);
        });

        // Prepend to gallery grid
        elements.galleryGrid.insertBefore(wrap, elements.galleryGrid.firstChild);
    }

    elements.copyCanvasLink.addEventListener("click", () => {
        const link = elements.copyCanvasLink.getAttribute("data-link");
        if (link) {
            navigator.clipboard.writeText(link).then(() => {
                const originalText = elements.copyCanvasLink.innerHTML;
                elements.copyCanvasLink.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
                setTimeout(() => {
                    elements.copyCanvasLink.innerHTML = originalText;
                }, 1500);
            });
        }
    });

    /* ==========================================
       7. Prompt Architect
       ========================================== */
    elements.refinePromptBtn.addEventListener("click", async () => {
        const prompt = elements.architectInput.value.trim();
        if (!prompt) return;

        elements.architectPlaceholder.classList.add("hidden");
        elements.refinedBlock.classList.add("hidden");
        elements.copyRefinedBtn.classList.add("hidden");
        elements.architectLoader.classList.remove("hidden");
        elements.refinePromptBtn.disabled = true;

        try {
            const body = { prompt: prompt };
            if (state.apiKey) body.api_key = state.apiKey;

            const response = await fetch("/api/refine-prompt", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            const data = await response.json();
            if (data.status === "success" && data.refined_prompt) {
                elements.architectLoader.classList.add("hidden");
                elements.refinedBlock.classList.remove("hidden");
                elements.copyRefinedBtn.classList.remove("hidden");

                elements.refinedText.textContent = data.refined_prompt;
                
                // Run syntax highlighter
                if (window.Prism) {
                    Prism.highlightElement(elements.refinedText);
                }
            } else {
                throw new Error("Prompt refining failed.");
            }
        } catch (error) {
            console.error("Architect error:", error);
            elements.architectLoader.classList.add("hidden");
            elements.architectPlaceholder.classList.remove("hidden");
            alert(`Failed to architecture prompt template: ${error.message}`);
        } finally {
            elements.refinePromptBtn.disabled = false;
        }
    });

    elements.copyRefinedBtn.addEventListener("click", () => {
        const text = elements.refinedText.textContent;
        navigator.clipboard.writeText(text).then(() => {
            const originalText = elements.copyRefinedBtn.innerHTML;
            elements.copyRefinedBtn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
            setTimeout(() => {
                elements.copyRefinedBtn.innerHTML = originalText;
            }, 1500);
        });
    });

    /* ==========================================
       8. Helper Utilities
       ========================================== */
    function escapeHtml(text) {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});
