# ⚡ CodeSphere — Multi-User Live Collaborative Coding Environment

**CodeSphere** is a high-performance, real-time multi-user collaborative live coding environment and IDE built with **Python (FastAPI + Async WebSockets)** and **Monaco Editor (VS Code Engine)**.

---

## 🌟 Key Features

1. **👥 Real-Time Multi-User Collaboration**:
   - Instant live code synchronization across all connected peers.
   - Remote cursor indicators and user-labeled presence flags with custom avatar colors.
   - Active file tracking and collaborative multi-file workspaces.

2. **⚡ Interactive Sandboxed Code Execution**:
   - Live streaming standard output (`stdout`) and error diagnostics (`stderr`) over WebSockets.
   - Real-time interactive standard input (`stdin`) prompts.
   - Process execution metrics (elapsed time in milliseconds, exit codes, process termination safety guards, timeout protection).
   - Multi-language support: **Python 3**, **JavaScript (Node.js)**, and **HTML/CSS/JS Live Web Preview**.

3. **🛠️ VS Code-Grade Monaco Editor**:
   - Syntax highlighting, auto-completion, bracket colorization, code folding, mini-map.
   - Format Code (`Ctrl+S` / `Format` button), Run Code shortcut (`Ctrl+Enter`).
   - Multiple bespoke themes: *Dark Modern*, *One Dark Pro*, *Dracula*, *Monokai*, *Cyberpunk 2077*, and *GitHub Light*.

4. **📁 Virtual File Tree & Project Management**:
   - Create, edit, rename, and delete files (`.py`, `.js`, `.html`, `.css`, `.md`, `.json`).
   - One-click **Download Project ZIP** export.
   - Built-in starter templates (Python Starter, Algorithms & DSA, Web Sandbox, Node.js).

5. **🎨 Collaborative Whiteboard**:
   - Shared live drawing canvas for architecture diagrams, flowcharts, and system design sketches.
   - Primitives: Pen/Freehand, Line, Rectangle, Circle, Arrow, Text Notes, Eraser, Color Swatches, and Image Export.

6. **💬 Real-Time Room Chat & Presence**:
   - Integrated room messaging with timestamps and peer color tags.
   - Unread badges, acoustic feedback with custom Web Audio tones.

7. **🤖 Built-in AI Assistant Workbench**:
   - Heuristic code analysis: Code Architecture Explainer, Bug Diagnostics, Big-O Complexity Evaluator, and Unit Test Generator.

---

## 🚀 Quickstart Guide

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Launch CodeSphere
```bash
python main.py
```

CodeSphere will start the FastAPI backend on `http://127.0.0.1:8000` and automatically launch your browser.

### 3. Share & Collaborate
- Copy the room URL from the top bar or click the **Share** button.
- Send the URL to friends or teammates to start live coding together immediately!

---

## 📁 Project Structure

```
.
├── main.py                 # CLI launcher & server starter
├── server.py               # FastAPI backend, WebSockets hub, & execution engine
├── test_server.py          # Automated integration and unit test suite
├── requirements.txt        # Python dependency specifications
├── README.md               # Documentation & usage guide
└── static/                 # Frontend client assets
    ├── index.html          # Semantic HTML5 IDE application layout
    ├── css/
    │   └── style.css       # Bespoke design system & multi-theme styles
    └── js/
        ├── app.js          # Master coordinator, modals, splitters, & preview
        ├── collaboration.js# WebSocket sync client & presence engine
        ├── editor.js       # Monaco Editor & multi-tab buffer manager
        ├── terminal.js     # Interactive output console & stdin stream
        └── whiteboard.js   # Collaborative synchronized drawing canvas
```

---

## 🧪 Testing

Run the automated test suite anytime with:
```bash
python test_server.py
```
