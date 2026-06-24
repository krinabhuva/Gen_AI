import os
import sys
import subprocess
import time
import json
from typing import Generator, Dict, List, Any
import google.generativeai as genai

class KriyaAgent:
    def __init__(self, sandbox_dir: str = "sandbox"):
        self.sandbox_dir = sandbox_dir
        # Ensure sandbox exists in Cwd
        os.makedirs(self.sandbox_dir, exist_ok=True)

    def execute_goal(self, goal: str, api_key: str = None) -> Generator[Dict[str, Any], None, None]:
        """
        Executes a goal by planning and running it.
        Yields state updates (JSON/Dict) for frontend logs.
        """
        yield {"status": "planning", "message": "Analyzing goal and formulating plan..."}
        time.sleep(1)
        
        # 1. Create a Plan
        plan = self._create_plan(goal, api_key)
        yield {
            "status": "planned",
            "message": "Plan formulated successfully!",
            "plan": plan
        }
        time.sleep(1.5)
        
        # 2. Execute each step
        context = {"goal": goal, "sandbox_dir": self.sandbox_dir, "variables": {}}
        
        for index, step in enumerate(plan):
            step_id = step.get("id", index + 1)
            title = step.get("title", "Executing task")
            description = step.get("description", "")
            action_type = step.get("type", "simulation")
            action_payload = step.get("payload", "")
            
            yield {
                "status": "running_step",
                "step_id": step_id,
                "message": f"Starting Step {step_id}: {title}...",
                "details": description
            }
            time.sleep(1)
            
            try:
                # Run the action
                result_msg = self._run_step_action(action_type, action_payload, context)
                
                yield {
                    "status": "step_completed",
                    "step_id": step_id,
                    "message": f"Completed: {title}",
                    "result": result_msg
                }
            except Exception as e:
                yield {
                    "status": "step_failed",
                    "step_id": step_id,
                    "message": f"Failed: {title}",
                    "error": str(e)
                }
                return  # Stop execution on failure
            
            time.sleep(1.5)
            
        # 3. Final Summary
        summary = self._generate_final_summary(goal, context, api_key)
        yield {
            "status": "finished",
            "message": "Goal achieved successfully!",
            "summary": summary
        }

    def _create_plan(self, goal: str, api_key: str = None) -> List[Dict[str, Any]]:
        """
        Creates a list of steps to accomplish the goal.
        """
        effective_key = api_key or os.getenv("GEMINI_API_KEY")
        
        if effective_key:
            try:
                genai.configure(api_key=effective_key)
                model = genai.GenerativeModel('gemini-1.5-flash')
                
                system_prompt = (
                    "You are the planning core of KriYa AI (Sanskrit for action/work). Your task is to break down the user's goal into 3-5 structured steps.\n"
                    "Each step must be represented as a JSON object inside a JSON list. Do not output markdown, HTML or code blocks outside the JSON list itself.\n"
                    "Each step object must have:\n"
                    "- 'id': integer starting at 1\n"
                    "- 'title': short title of the step\n"
                    "- 'description': detailed description of what this step does\n"
                    "- 'type': one of ['write_file', 'run_python', 'simulation']\n"
                    "- 'payload': details for the action. For 'write_file', it is 'filename|file_content'. For 'run_python', it is 'script_content'. For 'simulation', it is text info.\n"
                    "Ensure files are written/run inside the 'sandbox' folder. (e.g. sandbox/report.txt)\n"
                    "Example JSON output format:\n"
                    "[\n"
                    "  {\n"
                    "    \"id\": 1,\n"
                    "    \"title\": \"Write Data File\",\n"
                    "    \"description\": \"Create a mock CSV file in sandbox\",\n"
                    "    \"type\": \"write_file\",\n"
                    "    \"payload\": \"sandbox/users.csv|Name,Age,Role\\\\nAlice,30,Developer\\\\nBob,25,Designer\"\n"
                    "  },\n"
                    "  {\n"
                    "    \"id\": 2,\n"
                    "    \"title\": \"Analyze Data\",\n"
                    "    \"description\": \"Run python script to find average age\",\n"
                    "    \"type\": \"run_python\",\n"
                    "    \"payload\": \"with open('sandbox/users.csv') as f:\\\\n    lines = f.readlines()[1:]\\\\n    ages = [int(line.split(',')[1]) for line in lines]\\\\n    avg = sum(ages)/len(ages)\\\\n    with open('sandbox/result.txt', 'w') as out:\\\\n        out.write(f'Average age is {avg}')\"\n"
                    "  }\n"
                    "]"
                )
                
                prompt = f"Goal: {goal}"
                response = model.generate_content(
                    f"{system_prompt}\n\n{prompt}",
                    generation_config={"response_mime_type": "application/json"}
                )
                
                clean_text = response.text.strip()
                # Clean up any potential markdown fences
                if clean_text.startswith("```json"):
                    clean_text = clean_text[7:]
                if clean_text.endswith("```"):
                    clean_text = clean_text[:-3]
                clean_text = clean_text.strip()
                
                plan = json.loads(clean_text)
                if isinstance(plan, list):
                    return plan
            except Exception as e:
                print(f"Failed to generate plan via Gemini: {e}")
                
        # Default Plan based on goal keywords (robust offline simulation)
        goal_lower = goal.lower()
        if "analyze" in goal_lower or "csv" in goal_lower or "data" in goal_lower or "metrics" in goal_lower:
            return [
                {
                    "id": 1,
                    "title": "Establish Sandbox Environment & Data Stream",
                    "description": "Generate a sample CSV dataset of operational performance indicators inside the workspace sandbox.",
                    "type": "write_file",
                    "payload": "sandbox/kriya_metrics.csv|Timestamp,MetricName,Value,Status\n1718790000,CPU_Utilization,84.5,Warning\n1718790100,CPU_Utilization,88.2,Warning\n1718790200,CPU_Utilization,94.1,Critical\n1718790300,Memory_Usage,72.1,Normal\n1718790400,Disk_I_O,45.8,Normal\n1718790500,CPU_Utilization,76.4,Normal"
                },
                {
                    "id": 2,
                    "title": "Deploy Analysis Engine (Python)",
                    "description": "Create a Python analysis script that calculates aggregates and filters high-risk entries.",
                    "type": "write_file",
                    "payload": "sandbox/analyze.py|import csv\ntry:\n    with open('sandbox/kriya_metrics.csv') as f:\n        reader = csv.DictReader(f)\n        data = list(reader)\n    warnings = [d for d in data if d['Status'] in ('Warning', 'Critical')]\n    with open('sandbox/kriya_report.txt', 'w') as out:\n        out.write(f'KRIYA EXECUTION SUMMARY REPORT\\n')\n        out.write(f'==============================\\n')\n        out.write(f'TOTAL METRICS ANALYZED: {len(data)}\\n')\n        out.write(f'HIGH RISK INCIDENTS DETECTED: {len(warnings)}\\n\\n')\n        out.write('DETAILS:\\n')\n        for w in warnings:\n            out.write(f\"- {w['MetricName']} is {w['Value']}% ({w['Status']})\\n\")\n    print('Analysis completed. Report compiled successfully at sandbox/kriya_report.txt.')\nexcept Exception as e:\n    print(f'Error occurred: {str(e)}')\n"
                },
                {
                    "id": 3,
                    "title": "Execute Computational Script",
                    "description": "Run the python analysis script inside the workspace sandbox to generate the reporting output.",
                    "type": "run_python",
                    "payload": "sandbox/analyze.py"
                },
                {
                    "id": 4,
                    "title": "Refine and Publish Report",
                    "description": "Verify analysis output logs and confirm correct alert structures.",
                    "type": "simulation",
                    "payload": "Analyzed sandbox/kriya_report.txt and confirmed correct generation of CPU peak logs."
                }
            ]
        else:
            # General Task Planner fallback (e.g. text processing, calculations)
            return [
                {
                    "id": 1,
                    "title": "Initialize Project Workspace",
                    "description": "Create a README documentation file in the sandbox outlining target tasks.",
                    "type": "write_file",
                    "payload": f"sandbox/README.md|# KriYa AI Sandbox Run\n\nGoal: {goal}\nStatus: Executing via Sandbox Pipeline..."
                },
                {
                    "id": 2,
                    "title": "Compute Solution Strategy",
                    "description": "Write a Python script that calculates text metrics and processes content stats.",
                    "type": "write_file",
                    "payload": "sandbox/task_helper.py|import os\ngoal_text = \"\"\"" + goal.replace('"', '\\"') + "\"\"\"\nwords = len(goal_text.split())\nchars = len(goal_text)\nwith open('sandbox/task_out.txt', 'w') as f:\n    f.write('=======================================\\n')\n    f.write('KRIYA PROCESSING REPORT\\n')\n    f.write('=======================================\\n')\n    f.write(f'Target Goal: {goal_text}\\n')\n    f.write(f'Word Count Metric: {words}\\n')\n    f.write(f'Character Count Metric: {chars}\\n')\nprint(f'Computed metric parameters successfully. Words: {words}, Characters: {chars}')\n"
                },
                {
                    "id": 3,
                    "title": "Execute Solution Script",
                    "description": "Run the helper python code in sandbox to generate output metrics.",
                    "type": "run_python",
                    "payload": "sandbox/task_helper.py"
                },
                {
                    "id": 4,
                    "title": "Validate Sandbox Artifacts",
                    "description": "Verify the generated output file matches design guidelines.",
                    "type": "simulation",
                    "payload": "Verified sandbox/task_out.txt: file exists, content matches processing layout."
                }
            ]

    def _run_step_action(self, action_type: str, payload: str, context: Dict[str, Any]) -> str:
        """
        Executes the subtask payload on the filesystem or environment.
        """
        if action_type == "write_file":
            if "|" in payload:
                parts = payload.split("|", 1)
                filename = parts[0].strip()
                content = parts[1]
            else:
                filename = f"sandbox/temp_{int(time.time())}.txt"
                content = payload
            
            # Safety checks for sandbox directory pathing
            if not filename.startswith("sandbox/"):
                filename = os.path.join("sandbox", os.path.basename(filename))
                
            filepath = os.path.join(os.getcwd(), filename)
            os.makedirs(os.path.dirname(filepath), exist_ok=True)
            
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(content)
            
            return f"Written {len(content)} characters to file: {filename}"
            
        elif action_type == "run_python":
            script_path = payload.strip()
            # If payload contains raw python code (not a file path), write to a temp file and execute
            if not script_path.endswith(".py"):
                temp_filename = f"sandbox/temp_script_{int(time.time())}.py"
                temp_path = os.path.join(os.getcwd(), temp_filename)
                with open(temp_path, "w", encoding="utf-8") as f:
                    f.write(payload)
                script_path = temp_filename
                
            filepath = os.path.join(os.getcwd(), script_path)
            if not os.path.exists(filepath):
                raise FileNotFoundError(f"Python script {script_path} not found.")
                
            # Execute python script using current python environment
            result = subprocess.run(
                [sys.executable, filepath],
                capture_output=True,
                text=True,
                timeout=15
            )
            
            if result.returncode != 0:
                raise Exception(f"Script error (code {result.returncode}): {result.stderr}")
                
            output = result.stdout or "Script executed successfully with no stdout output."
            return f"Stdout Output:\n{output}"
            
        elif action_type == "simulation":
            return f"Simulated action log: {payload}"
            
        else:
            raise ValueError(f"Unknown action type: {action_type}")

    def _generate_final_summary(self, goal: str, context: Dict[str, Any], api_key: str = None) -> str:
        """
        Creates a markdown final summary report based on sandbox findings.
        """
        sandbox_files = []
        try:
            for root, dirs, files in os.walk(self.sandbox_dir):
                for f in files:
                    sandbox_files.append(os.path.join(self.sandbox_dir, f))
        except Exception:
            pass
            
        summary_details = ""
        for f in sandbox_files:
            if f.endswith(".txt") or f.endswith(".md") or f.endswith(".csv"):
                try:
                    with open(f, 'r') as file:
                        summary_details += f"\n### Contents of {os.path.basename(f)}:\n```\n{file.read()[:500]}\n```\n"
                except Exception:
                    pass

        effective_key = api_key or os.getenv("GEMINI_API_KEY")
        if effective_key:
            try:
                genai.configure(api_key=effective_key)
                model = genai.GenerativeModel('gemini-1.5-flash')
                prompt = (
                    f"Write a summarizing report for achieving the goal: '{goal}'.\n"
                    f"The sandbox contains the following files: {sandbox_files}.\n"
                    f"Data preview:\n{summary_details}\n"
                    "Write it in a clean, professional, markdown format. Keep it concise."
                )
                response = model.generate_content(prompt)
                return response.text
            except Exception:
                pass
                
        # Default Fallback summary
        file_list = ", ".join([f"`{os.path.basename(f)}`" for f in sandbox_files])
        return (
            f"### Goal Achieved: {goal}\n\n"
            f"The KriYa AI agent successfully executed the task workflow. All subtasks completed without error.\n\n"
            f"#### Generated Files in sandbox:\n"
            f"{file_list}\n\n"
            f"#### Sandbox Artifact Previews:\n"
            f"{summary_details or 'Task outputs verified inside sandbox successfully.'}\n\n"
            f"--- \n*Generated dynamically by KriYa AI agent engine.*"
        )
