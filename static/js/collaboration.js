/**
 * CodeSphere Real-Time Collaboration & WebSocket Client
 */
class CollaborationClient {
  constructor() {
    this.ws = null;
    this.roomId = null;
    this.userId = null;
    this.username = "Anonymous";
    this.color = "#3b82f6";
    this.connected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectTimer = null;
    this.peers = new Map(); // userId -> UserPresence

    // Throttle cursor messages to avoid network congestion
    this.lastCursorSent = 0;
    this.cursorThrottleMs = 40;
  }

  connect(roomId, userId, username, color) {
    this.roomId = roomId;
    this.userId = userId;
    this.username = username;
    this.color = color;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws/${roomId}/${userId}?username=${encodeURIComponent(username)}&color=${encodeURIComponent(color)}`;

    if (this.ws) {
      this.ws.close();
    }

    try {
      this.ws = new WebSocket(wsUrl);
      this.initSocketEvents();
    } catch (err) {
      console.error("Failed to connect WebSocket:", err);
      this.scheduleReconnect();
    }
  }

  initSocketEvents() {
    this.ws.onopen = () => {
      this.connected = true;
      this.reconnectAttempts = 0;
      console.log(`⚡ Connected to room: ${this.roomId}`);
      this.updateConnectionStatus(true);
      if (window.app) window.app.showToast(`Connected to room: ${this.roomId}`, "success");
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.handleMessage(msg);
      } catch (e) {
        console.error("Error parsing WS message:", e, event.data);
      }
    };

    this.ws.onclose = () => {
      this.connected = false;
      this.updateConnectionStatus(false);
      console.warn("WebSocket disconnected.");
      this.scheduleReconnect();
    };

    this.ws.onerror = (err) => {
      console.error("WebSocket error:", err);
    };
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.updateConnectionStatus(false, "Connection Lost");
      return;
    }
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 10000);
    this.reconnectAttempts++;
    console.log(`Reconnecting in ${Math.round(delay / 1000)}s (attempt ${this.reconnectAttempts})...`);
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connect(this.roomId, this.userId, this.username, this.color);
    }, delay);
  }

  updateConnectionStatus(isConnected, customText = null) {
    const statusConn = document.getElementById("status-connection");
    if (!statusConn) return;

    if (isConnected) {
      statusConn.innerHTML = '<i class="fa-solid fa-signal" style="color: var(--success);"></i> Connected';
    } else {
      statusConn.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color: var(--danger);"></i> ${customText || "Reconnecting..."}`;
    }
  }

  handleMessage(msg) {
    switch (msg.type) {
      case "init_sync":
        this.handleInitSync(msg);
        break;

      case "user_joined":
        this.handleUserJoined(msg);
        break;

      case "user_left":
        this.handleUserLeft(msg);
        break;

      case "code_change":
        if (window.editorController) {
          window.editorController.applyRemoteCodeChange(msg.filename, msg.content);
        }
        break;

      case "cursor_move":
        if (window.editorController) {
          window.editorController.applyRemoteCursor(
            msg.user_id,
            msg.username,
            msg.color,
            msg.filename,
            msg.cursor,
            msg.selection
          );
        }
        break;

      case "file_create":
        if (window.app) {
          window.app.onFileCreated(msg.filename, msg.content);
        }
        break;

      case "file_rename":
        if (window.app) {
          window.app.onFileRenamed(msg.old_filename, msg.new_filename);
        }
        break;

      case "file_delete":
        if (window.app) {
          window.app.onFileDeleted(msg.filename, msg.new_active_file);
        }
        break;

      case "file_select":
        if (window.app) {
          window.app.onPeerFileSelect(msg.user_id, msg.username, msg.filename);
        }
        break;

      case "template_loaded":
        if (window.app) {
          window.app.onTemplateLoaded(msg.template_name, msg.files, msg.active_file);
        }
        break;

      case "exec_started":
        if (window.terminalController) {
          window.terminalController.onExecutionStarted(msg.execution_id, msg.filename);
        }
        break;

      case "exec_stdout":
        if (window.terminalController) {
          window.terminalController.appendStdout(msg.data);
        }
        break;

      case "exec_stderr":
        if (window.terminalController) {
          window.terminalController.appendStderr(msg.data);
        }
        break;

      case "exec_completed":
        if (window.terminalController) {
          window.terminalController.onExecutionCompleted(msg.execution_id, msg.exit_code, msg.elapsed_ms);
        }
        break;

      case "chat_message":
        if (window.app) {
          window.app.onChatMessage(msg.message);
        }
        break;

      case "whiteboard_draw":
        if (window.whiteboard) {
          window.whiteboard.addElement(msg.element, false);
        }
        break;

      case "whiteboard_clear":
        if (window.whiteboard) {
          window.whiteboard.clearLocal();
        }
        if (window.app) {
          window.app.showToast(`${msg.username} cleared the whiteboard`, "info");
        }
        break;
    }
  }

  handleInitSync(data) {
    // 1. Sync files and active file
    if (window.editorController) {
      window.editorController.syncFiles(data.files, data.active_file);
    }
    if (window.app) {
      window.app.renderFileTree(Object.keys(data.files), data.active_file);
      window.app.updateWebPreview();
    }

    // 2. Sync users presence
    this.updateUsersPresence(data.users);

    // 3. Sync chat history
    if (window.app && data.chat_history) {
      window.app.loadChatHistory(data.chat_history);
    }

    // 4. Sync whiteboard
    if (window.whiteboard && data.whiteboard_elements) {
      window.whiteboard.elements = data.whiteboard_elements;
      window.whiteboard.redrawAll();
    }
  }

  handleUserJoined(data) {
    this.updateUsersPresence(data.users);
    if (window.app) {
      window.app.showToast(`✨ ${data.user.username} joined the session`, "info");
      window.app.playTone(440, 0.1);
    }
  }

  handleUserLeft(data) {
    this.updateUsersPresence(data.users);
    if (window.editorController) {
      window.editorController.removeRemoteUser(data.user_id);
    }
    if (window.app) {
      window.app.showToast(`👋 ${data.username} left the session`, "info");
    }
  }

  updateUsersPresence(users) {
    this.peers.clear();
    for (const u of users) {
      this.peers.set(u.user_id, u);
    }
    if (window.app) {
      window.app.renderPresence(users);
    }
  }

  // Emitters
  send(payload) {
    if (this.ws && this.connected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  sendCodeChange(filename, content, cursor) {
    this.send({
      type: "code_change",
      filename,
      content,
      cursor
    });
  }

  sendCursorMove(filename, cursor, selection) {
    const now = Date.now();
    if (now - this.lastCursorSent < this.cursorThrottleMs) return;
    this.lastCursorSent = now;

    this.send({
      type: "cursor_move",
      filename,
      cursor,
      selection
    });
  }

  sendFileCreate(filename, content = "") {
    this.send({
      type: "file_create",
      filename,
      content
    });
  }

  sendFileRename(oldFilename, newFilename) {
    this.send({
      type: "file_rename",
      old_filename: oldFilename,
      new_filename: newFilename
    });
  }

  sendFileDelete(filename) {
    this.send({
      type: "file_delete",
      filename
    });
  }

  sendFileSelect(filename) {
    this.send({
      type: "file_select",
      filename
    });
  }

  sendLoadTemplate(templateId) {
    this.send({
      type: "load_template",
      template_id: templateId
    });
  }

  sendExecuteCode(filename, content) {
    this.send({
      type: "execute_code",
      filename,
      content
    });
  }

  sendStdin(input) {
    this.send({
      type: "stdin_input",
      input
    });
  }

  sendKillExecution() {
    this.send({
      type: "kill_execution"
    });
  }

  sendChatMessage(text) {
    this.send({
      type: "chat_message",
      text
    });
  }

  sendWhiteboardDraw(element) {
    this.send({
      type: "whiteboard_draw",
      element
    });
  }

  sendWhiteboardClear() {
    this.send({
      type: "whiteboard_clear"
    });
  }
}

window.collabClient = new CollaborationClient();
