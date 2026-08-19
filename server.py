import os
import sys
import json
import time
import uuid
import zipfile
import asyncio
import io
import shutil
import tempfile
from typing import Dict, List, Any, Optional, Set
from pydantic import BaseModel
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query, Response
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

# Initialize FastAPI application
app = FastAPI(
    title="CodeSphere Live Collaborative IDE",
    description="Multi-user real-time collaborative coding environment with interactive execution and presence.",
    version="1.0.0"
)

# Enable CORS for open collaboration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Project Templates Preset Library
# ---------------------------------------------------------------------------
PRESET_TEMPLATES = {
    "python_starter": {
        "name": "Python Starter",
        "description": "Standard Python 3 starter with interactive input and functions.",
        "icon": "🐍",
        "language": "python",
        "files": {
            "main.py": """# Welcome to CodeSphere Live Collaborative IDE!
# Invite your friends or team to code together in real-time.

import sys
import time

def greet(name: str) -> str:
    return f"✨ Hello, {name}! Welcome to CodeSphere."

def fibonacci(n: int) -> list[int]:
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence[:n]

if __name__ == "__main__":
    print("=" * 45)
    print("⚡ CodeSphere Multi-User Python Environment")
    print("=" * 45)
    
    print(greet("Collaborator"))
    print("\nComputing Fibonacci sequence (first 10 numbers):")
    fib = fibonacci(10)
    for i, num in enumerate(fib, 1):
        print(f"  Step {i:02d}: {num}")
    
    print("\n✅ Execution completed successfully!")
""",
            "utils.py": """# Utility helper module
def calculate_metrics(numbers: list[float]) -> dict:
    if not numbers:
        return {"total": 0, "avg": 0, "max": 0, "min": 0}
    return {
        "total": sum(numbers),
        "avg": sum(numbers) / len(numbers),
        "max": max(numbers),
        "min": min(numbers)
    }
""",
            "README.md": """# CodeSphere Project
This is a collaborative live coding project.
- Click **Run (Ctrl + Enter)** to execute the active file.
- Changes are instantly synced across all connected team members.
- Open the Whiteboard tab to sketch system architectures.
"""
        }
    },
    "algorithms_dsa": {
        "name": "Algorithms & DSA Lab",
        "description": "Data structures and algorithm problem solver with benchmarks.",
        "icon": "🧠",
        "language": "python",
        "files": {
            "main.py": """# Algorithms & Data Structures Workbench
import time
import random

def quick_sort(arr: list[int]) -> list[int]:
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quick_sort(left) + middle + quick_sort(right)

def binary_search(arr: list[int], target: int) -> int:
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

if __name__ == "__main__":
    data_size = 25
    sample_data = [random.randint(10, 99) for _ in range(data_size)]
    print(f"📊 Original Array ({data_size} items):")
    print(sample_data)
    
    start_time = time.perf_counter()
    sorted_data = quick_sort(sample_data)
    elapsed_ms = (time.perf_counter() - start_time) * 1000
    
    print(f"\n⚡ Sorted in {elapsed_ms:.4f} ms:")
    print(sorted_data)
    
    target = sorted_data[data_size // 2]
    idx = binary_search(sorted_data, target)
    print(f"\n🔍 Binary Search for target {target}: Found at index {idx}")
"""
        }
    },
    "web_sandbox": {
        "name": "Web Live Preview (HTML/CSS/JS)",
        "description": "Interactive HTML5 canvas, styles, and modern JavaScript.",
        "icon": "🌐",
        "language": "html",
        "files": {
            "index.html": """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Live Web Sandbox</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="card">
    <div class="badge">Live Sandbox</div>
    <h1>CodeSphere Web Playground</h1>
    <p>Edit HTML, CSS, and JS to see changes update instantly in the preview tab!</p>
    <div class="interactive-area">
      <button id="counter-btn">Clicks: 0</button>
      <button id="color-btn" class="secondary">Change Theme</button>
    </div>
    <div id="status-text">Interactive elements ready.</div>
  </div>
  <script src="script.js"></script>
</body>
</html>
""",
            "style.css": """body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 16px;
  padding: 32px;
  max-width: 480px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
  text-align: center;
}
.badge {
  display: inline-block;
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 9999px;
  margin-bottom: 16px;
}
h1 {
  margin: 0 0 12px 0;
  font-size: 24px;
}
p {
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 24px;
}
.interactive-area {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-bottom: 16px;
}
button {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.1s, background 0.2s;
}
button:hover {
  background: #2563eb;
  transform: translateY(-2px);
}
button.secondary {
  background: #334155;
}
button.secondary:hover {
  background: #475569;
}
#status-text {
  font-size: 13px;
  color: #64748b;
}
""",
            "script.js": """let count = 0;
const counterBtn = document.getElementById('counter-btn');
const colorBtn = document.getElementById('color-btn');
const statusText = document.getElementById('status-text');

counterBtn.addEventListener('click', () => {
  count++;
  counterBtn.textContent = `Clicks: ${count}`;
  statusText.textContent = `Button clicked at ${new Date().toLocaleTimeString()}`;
});

const colors = ['#0f172a', '#1e1e2e', '#181825', '#111827', '#090d16'];
let colorIndex = 0;

colorBtn.addEventListener('click', () => {
  colorIndex = (colorIndex + 1) % colors.length;
  document.body.style.background = colors[colorIndex];
  statusText.textContent = `Background switched to ${colors[colorIndex]}`;
});
"""
        }
    },
    "javascript_node": {
        "name": "JavaScript (Node.js)",
        "description": "Modern JavaScript engine with async tasks and data processing.",
        "icon": "⚡",
        "language": "javascript",
        "files": {
            "main.js": """// JavaScript / Node.js live collaborative playground
console.log("=========================================");
console.log("🚀 CodeSphere JavaScript Live Runner");
console.log("=========================================");

const users = [
  { id: 1, name: "Alice", role: "Frontend Lead", score: 95 },
  { id: 2, name: "Bob", role: "Backend Architect", score: 88 },
  { id: 3, name: "Charlie", role: "DevOps Engineer", score: 92 },
  { id: 4, name: "Diana", role: "AI Researcher", score: 98 }
];

console.log("\\n👥 Team Members Overview:");
console.table(users);

const topPerformers = users.filter(u => u.score >= 90);
console.log(`\\n⭐ Top Performers (Score >= 90): ${topPerformers.map(u => u.name).join(", ")}`);

const avgScore = users.reduce((acc, u) => acc + u.score, 0) / users.length;
console.log(`📊 Average Team Score: ${avgScore.toFixed(2)}`);

console.log("\\n✅ JavaScript execution finished!");
"""
        }
    }
}


# ---------------------------------------------------------------------------
# Room and State Models
# ---------------------------------------------------------------------------
class UserPresence(BaseModel):
    user_id: str
    username: str
    color: str
    cursor: Optional[Dict[str, int]] = None
    active_file: str = "main.py"
    last_seen: float = 0.0

class RoomState:
    def __init__(self, room_id: str):
        self.room_id = room_id
        self.files: Dict[str, str] = {}
        self.active_file: str = "main.py"
        self.users: Dict[str, UserPresence] = {}
        self.chat_history: List[Dict[str, Any]] = []
        self.whiteboard_elements: List[Dict[str, Any]] = []
        self.created_at = time.time()
        self.last_activity = time.time()
        self.execution_process: Optional[asyncio.subprocess.Process] = None
        self.active_execution_id: Optional[str] = None
        
        # Load default starter files
        default_starter = PRESET_TEMPLATES["python_starter"]["files"]
        for filename, content in default_starter.items():
            self.files[filename] = content

    def touch(self):
        self.last_activity = time.time()


class RoomManager:
    def __init__(self):
        self.rooms: Dict[str, RoomState] = {}
        self.active_connections: Dict[str, Dict[str, WebSocket]] = {} # room_id -> {user_id -> websocket}
        self.lock = asyncio.Lock()

    def get_or_create_room(self, room_id: str) -> RoomState:
        if room_id not in self.rooms:
            self.rooms[room_id] = RoomState(room_id)
            self.active_connections[room_id] = {}
        return self.rooms[room_id]

    def get_room(self, room_id: str) -> Optional[RoomState]:
        return self.rooms.get(room_id)

    async def connect_user(self, room_id: str, user_id: str, websocket: WebSocket, username: str, color: str):
        room = self.get_or_create_room(room_id)
        self.active_connections[room_id][user_id] = websocket
        room.users[user_id] = UserPresence(
            user_id=user_id,
            username=username,
            color=color,
            cursor={"line": 1, "column": 1},
            active_file=room.active_file,
            last_seen=time.time()
        )
        room.touch()

    def disconnect_user(self, room_id: str, user_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].pop(user_id, None)
        if room_id in self.rooms:
            self.rooms[room_id].users.pop(user_id, None)
            self.rooms[room_id].touch()

    async def broadcast_to_room(self, room_id: str, message: dict, exclude_user_id: Optional[str] = None):
        if room_id not in self.active_connections:
            return
        
        dead_connections = []
        for uid, ws in list(self.active_connections[room_id].items()):
            if exclude_user_id and uid == exclude_user_id:
                continue
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                dead_connections.append(uid)

        for uid in dead_connections:
            self.disconnect_user(room_id, uid)


room_manager = RoomManager()


# ---------------------------------------------------------------------------
# Real-Time Interactive Code Execution Engine
# ---------------------------------------------------------------------------
class CodeExecutionEngine:
    @staticmethod
    async def execute_code_stream(
        room_id: str,
        filename: str,
        files: Dict[str, str],
        execution_id: str,
        stdin_queue: asyncio.Queue
    ):
        room = room_manager.get_room(room_id)
        if not room:
            return

        # Determine language and executable
        ext = os.path.splitext(filename)[1].lower()
        cmd = []
        is_supported = True

        if ext == ".py":
            cmd = [sys.executable, "-u", filename]
        elif ext == ".js":
            node_path = shutil.which("node")
            if node_path:
                cmd = [node_path, filename]
            else:
                await room_manager.broadcast_to_room(room_id, {
                    "type": "exec_stderr",
                    "execution_id": execution_id,
                    "data": "⚠️ Node.js is not installed on this server. Running in simulated JavaScript evaluation...\n"
                })
                # Simulated basic JS runner if node is missing
                cmd = [sys.executable, "-u", "-c", "import sys; print('Node.js runtime not found on host machine. Please install Node.js or run Python files.')"]
        elif ext in [".html", ".htm"]:
            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_stdout",
                "execution_id": execution_id,
                "data": f"ℹ️ HTML file '{filename}' is ready! Switch to the 'Web Preview' tab to view live rendered output.\n"
            })
            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_completed",
                "execution_id": execution_id,
                "exit_code": 0,
                "elapsed_ms": 1.0
            })
            return
        else:
            is_supported = False

        if not is_supported or not cmd:
            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_stderr",
                "execution_id": execution_id,
                "data": f"❌ Direct execution not supported for file type '{ext}'. Supported: .py, .js, .html\n"
            })
            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_completed",
                "execution_id": execution_id,
                "exit_code": 1,
                "elapsed_ms": 0.0
            })
            return

        # Prepare isolated temporary workspace
        temp_dir = tempfile.mkdtemp(prefix=f"codesphere_{room_id}_")
        
        try:
            # Write all room files to temporary folder to allow multi-file imports
            for fname, content in files.items():
                target_path = os.path.join(temp_dir, fname)
                os.makedirs(os.path.dirname(target_path), exist_ok=True)
                with open(target_path, "w", encoding="utf-8") as f:
                    f.write(content)

            start_time = time.perf_counter()

            # Spawn subprocess
            process = await asyncio.create_subprocess_exec(
                *cmd,
                cwd=temp_dir,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env={**os.environ, "PYTHONUNBUFFERED": "1", "PYTHONDONTWRITEBYTECODE": "1"}
            )

            room.execution_process = process
            room.active_execution_id = execution_id

            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_started",
                "execution_id": execution_id,
                "filename": filename,
                "timestamp": time.time()
            })

            async def stream_reader(stream, msg_type):
                while True:
                    try:
                        line = await stream.readline()
                        if not line:
                            break
                        text = line.decode("utf-8", errors="replace")
                        await room_manager.broadcast_to_room(room_id, {
                            "type": msg_type,
                            "execution_id": execution_id,
                            "data": text
                        })
                    except Exception:
                        break

            async def handle_stdin():
                while process.returncode is None:
                    try:
                        stdin_data = await asyncio.wait_for(stdin_queue.get(), timeout=0.2)
                        if process.stdin and not process.stdin.is_closing():
                            process.stdin.write(stdin_data.encode("utf-8"))
                            await process.stdin.drain()
                    except asyncio.TimeoutError:
                        continue
                    except Exception:
                        break

            # Run reader tasks with safety timeout (max 15 seconds)
            reader_tasks = [
                asyncio.create_task(stream_reader(process.stdout, "exec_stdout")),
                asyncio.create_task(stream_reader(process.stderr, "exec_stderr")),
                asyncio.create_task(handle_stdin())
            ]

            try:
                # Wait for execution with 15s safety limit
                await asyncio.wait_for(process.wait(), timeout=15.0)
            except asyncio.TimeoutError:
                try:
                    process.kill()
                except Exception:
                    pass
                await room_manager.broadcast_to_room(room_id, {
                    "type": "exec_stderr",
                    "execution_id": execution_id,
                    "data": "\n⏱️ [Execution Timeout] Process exceeded maximum allowed runtime (15s) and was terminated.\n"
                })

            for task in reader_tasks:
                task.cancel()

            elapsed_ms = (time.perf_counter() - start_time) * 1000
            exit_code = process.returncode if process.returncode is not None else -1

            await room_manager.broadcast_to_room(room_id, {
                "type": "exec_completed",
                "execution_id": execution_id,
                "exit_code": exit_code,
                "elapsed_ms": round(elapsed_ms, 2)
            })

        finally:
            room.execution_process = None
            room.active_execution_id = None
            # Clean up temp directory
            shutil.rmtree(temp_dir, ignore_errors=True)


# Keep track of active stdin queues per room
room_stdin_queues: Dict[str, asyncio.Queue] = {}


# ---------------------------------------------------------------------------
# REST Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/health")
async def health_check():
    return {"status": "ok", "timestamp": time.time(), "active_rooms": len(room_manager.rooms)}


@app.get("/api/templates")
async def list_templates():
    """Return available starter templates"""
    return [
        {
            "id": k,
            "name": v["name"],
            "description": v["description"],
            "icon": v["icon"],
            "language": v["language"],
            "file_count": len(v["files"])
        }
        for k, v in PRESET_TEMPLATES.items()
    ]


@app.post("/api/rooms/create")
async def create_new_room(template_id: Optional[str] = Query(None)):
    """Generate a clean unique room ID and initialize with optional template"""
    room_id = f"room-{uuid.uuid4().hex[:8]}"
    room = room_manager.get_or_create_room(room_id)
    
    if template_id and template_id in PRESET_TEMPLATES:
        template = PRESET_TEMPLATES[template_id]
        room.files = dict(template["files"])
        # Set active file to main or first file
        if "main.py" in room.files:
            room.active_file = "main.py"
        elif "index.html" in room.files:
            room.active_file = "index.html"
        elif "main.js" in room.files:
            room.active_file = "main.js"
        else:
            room.active_file = list(room.files.keys())[0]

    return {
        "room_id": room_id,
        "active_file": room.active_file,
        "files": room.files,
        "created_at": room.created_at
    }


@app.get("/api/rooms/{room_id}/export")
async def export_room_zip(room_id: str):
    """Export current workspace files as a downloadable ZIP archive"""
    room = room_manager.get_room(room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        for filename, content in room.files.items():
            zip_file.writestr(filename, content)
    
    zip_buffer.seek(0)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="codesphere_{room_id}.zip"'}
    )


# ---------------------------------------------------------------------------
# WebSocket Endpoint for Real-Time Collaboration
# ---------------------------------------------------------------------------
@app.websocket("/ws/{room_id}/{user_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    room_id: str,
    user_id: str,
    username: str = Query("Anonymous"),
    color: str = Query("#3b82f6")
):
    await websocket.accept()
    room = room_manager.get_or_create_room(room_id)
    await room_manager.connect_user(room_id, user_id, websocket, username, color)

    if room_id not in room_stdin_queues:
        room_stdin_queues[room_id] = asyncio.Queue()

    # Send initial full synchronization payload to the connecting user
    initial_sync = {
        "type": "init_sync",
        "room_id": room_id,
        "user_id": user_id,
        "files": room.files,
        "active_file": room.active_file,
        "users": [u.dict() for u in room.users.values()],
        "chat_history": room.chat_history[-50:],
        "whiteboard_elements": room.whiteboard_elements
    }
    await websocket.send_text(json.dumps(initial_sync))

    # Announce new user joined to other room peers
    await room_manager.broadcast_to_room(
        room_id,
        {
            "type": "user_joined",
            "user": room.users[user_id].dict(),
            "users": [u.dict() for u in room.users.values()]
        },
        exclude_user_id=user_id
    )

    try:
        while True:
            raw_data = await websocket.receive_text()
            if not raw_data:
                continue
            
            data = json.loads(raw_data)
            msg_type = data.get("type")
            room.touch()

            # 1. Code Change (Editor typing / delta sync)
            if msg_type == "code_change":
                filename = data.get("filename", room.active_file)
                content = data.get("content", "")
                room.files[filename] = content
                
                # Broadcast delta to all other room members
                await room_manager.broadcast_to_room(
                    room_id,
                    {
                        "type": "code_change",
                        "user_id": user_id,
                        "filename": filename,
                        "content": content,
                        "cursor": data.get("cursor")
                    },
                    exclude_user_id=user_id
                )

            # 2. Remote Cursor Movement & Selection
            elif msg_type == "cursor_move":
                cursor_pos = data.get("cursor")
                selection = data.get("selection")
                filename = data.get("filename", room.active_file)
                if user_id in room.users:
                    room.users[user_id].cursor = cursor_pos
                    room.users[user_id].active_file = filename
                
                await room_manager.broadcast_to_room(
                    room_id,
                    {
                        "type": "cursor_move",
                        "user_id": user_id,
                        "username": username,
                        "color": color,
                        "filename": filename,
                        "cursor": cursor_pos,
                        "selection": selection
                    },
                    exclude_user_id=user_id
                )

            # 3. File Operations (Create, Rename, Delete, Switch active tab)
            elif msg_type == "file_create":
                filename = data.get("filename")
                content = data.get("content", "")
                if filename:
                    room.files[filename] = content
                    await room_manager.broadcast_to_room(room_id, {
                        "type": "file_create",
                        "user_id": user_id,
                        "username": username,
                        "filename": filename,
                        "content": content,
                        "files": list(room.files.keys())
                    })

            elif msg_type == "file_rename":
                old_name = data.get("old_filename")
                new_name = data.get("new_filename")
                if old_name in room.files and new_name:
                    content = room.files.pop(old_name)
                    room.files[new_name] = content
                    if room.active_file == old_name:
                        room.active_file = new_name
                    await room_manager.broadcast_to_room(room_id, {
                        "type": "file_rename",
                        "user_id": user_id,
                        "old_filename": old_name,
                        "new_filename": new_name,
                        "files": list(room.files.keys())
                    })

            elif msg_type == "file_delete":
                filename = data.get("filename")
                if filename in room.files and len(room.files) > 1:
                    room.files.pop(filename, None)
                    if room.active_file == filename:
                        room.active_file = list(room.files.keys())[0]
                    await room_manager.broadcast_to_room(room_id, {
                        "type": "file_delete",
                        "user_id": user_id,
                        "filename": filename,
                        "new_active_file": room.active_file,
                        "files": list(room.files.keys())
                    })

            elif msg_type == "file_select":
                filename = data.get("filename")
                if filename in room.files:
                    room.active_file = filename
                    if user_id in room.users:
                        room.users[user_id].active_file = filename
                    await room_manager.broadcast_to_room(
                        room_id,
                        {
                            "type": "file_select",
                            "user_id": user_id,
                            "username": username,
                            "filename": filename
                        },
                        exclude_user_id=user_id
                    )

            # 4. Load Template Preset
            elif msg_type == "load_template":
                template_id = data.get("template_id")
                if template_id in PRESET_TEMPLATES:
                    template = PRESET_TEMPLATES[template_id]
                    room.files = dict(template["files"])
                    if "main.py" in room.files:
                        room.active_file = "main.py"
                    elif "index.html" in room.files:
                        room.active_file = "index.html"
                    elif "main.js" in room.files:
                        room.active_file = "main.js"
                    else:
                        room.active_file = list(room.files.keys())[0]

                    await room_manager.broadcast_to_room(room_id, {
                        "type": "template_loaded",
                        "user_id": user_id,
                        "username": username,
                        "template_name": template["name"],
                        "files": room.files,
                        "active_file": room.active_file
                    })

            # 5. Interactive Code Execution
            elif msg_type == "execute_code":
                filename = data.get("filename", room.active_file)
                execution_id = f"exec_{uuid.uuid4().hex[:6]}"
                
                # Update file content if sent with execute payload
                if "content" in data and filename:
                    room.files[filename] = data["content"]

                # Start asynchronous stream execution
                asyncio.create_task(
                    CodeExecutionEngine.execute_code_stream(
                        room_id=room_id,
                        filename=filename,
                        files=room.files,
                        execution_id=execution_id,
                        stdin_queue=room_stdin_queues[room_id]
                    )
                )

            elif msg_type == "stdin_input":
                user_input = data.get("input", "")
                if not user_input.endswith("\n"):
                    user_input += "\n"
                await room_stdin_queues[room_id].put(user_input)

            elif msg_type == "kill_execution":
                if room.execution_process and room.execution_process.returncode is None:
                    try:
                        room.execution_process.kill()
                        await room_manager.broadcast_to_room(room_id, {
                            "type": "exec_stderr",
                            "execution_id": room.active_execution_id,
                            "data": "\n🛑 Execution terminated by user.\n"
                        })
                    except Exception:
                        pass

            # 6. Real-Time Chat Message
            elif msg_type == "chat_message":
                text = data.get("text", "").strip()
                if text:
                    msg_obj = {
                        "id": f"msg_{uuid.uuid4().hex[:6]}",
                        "user_id": user_id,
                        "username": username,
                        "color": color,
                        "text": text,
                        "timestamp": time.time()
                    }
                    room.chat_history.append(msg_obj)
                    if len(room.chat_history) > 100:
                        room.chat_history.pop(0)
                    
                    await room_manager.broadcast_to_room(room_id, {
                        "type": "chat_message",
                        "message": msg_obj
                    })

            # 7. Collaborative Whiteboard Drawing Events
            elif msg_type == "whiteboard_draw":
                element = data.get("element")
                if element:
                    room.whiteboard_elements.append(element)
                    if len(room.whiteboard_elements) > 2000:
                        room.whiteboard_elements.pop(0)
                    
                    await room_manager.broadcast_to_room(
                        room_id,
                        {
                            "type": "whiteboard_draw",
                            "user_id": user_id,
                            "element": element
                        },
                        exclude_user_id=user_id
                    )

            elif msg_type == "whiteboard_clear":
                room.whiteboard_elements = []
                await room_manager.broadcast_to_room(room_id, {
                    "type": "whiteboard_clear",
                    "user_id": user_id,
                    "username": username
                })

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"WebSocket error in room {room_id}: {e}")
    finally:
        room_manager.disconnect_user(room_id, user_id)
        # Notify remaining peers that user has left
        if room_id in room_manager.rooms:
            await room_manager.broadcast_to_room(room_id, {
                "type": "user_left",
                "user_id": user_id,
                "username": username,
                "users": [u.dict() for u in room_manager.rooms[room_id].users.values()]
            })


# ---------------------------------------------------------------------------
# Mount Static Frontend
# ---------------------------------------------------------------------------
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(STATIC_DIR, exist_ok=True)
os.makedirs(os.path.join(STATIC_DIR, "css"), exist_ok=True)
os.makedirs(os.path.join(STATIC_DIR, "js"), exist_ok=True)

app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
