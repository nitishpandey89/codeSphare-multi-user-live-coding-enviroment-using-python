/**
 * CodeSphere Monaco Editor Controller & Multi-File Buffer Manager
 */
class EditorController {
  constructor() {
    this.editor = null;
    this.models = new Map(); // filename -> monaco.editor.ITextModel
    this.activeFilename = null;
    this.remoteDecorations = new Map(); // userId -> array of decoration IDs
    this.isApplyingRemoteChange = false;
    this.tabBar = document.getElementById("tab-bar");
    this.openTabs = new Set();

    this.initMonaco();
    this.initControls();
  }

  initMonaco() {
    // Configure Monaco AMD require loader
    require.config({
      paths: {
        vs: "https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.46.0/min/vs"
      }
    });

    require(["vs/editor/editor.main"], () => {
      // Define custom themes
      monaco.editor.defineTheme("codesphere-dark", {
        base: "vs-dark",
        inherit: true,
        rules: [
          { token: "comment", foreground: "64748b", fontStyle: "italic" },
          { token: "keyword", foreground: "38bdf8", fontStyle: "bold" },
          { token: "string", foreground: "4ade80" },
          { token: "number", foreground: "f59e0b" },
          { token: "type", foreground: "a855f7" }
        ],
        colors: {
          "editor.background": "#0b0f19",
          "editor.foreground": "#f8fafc",
          "editorCursor.foreground": "#3b82f6",
          "editor.lineHighlightBackground": "#161f3080",
          "editorLineNumber.foreground": "#475569",
          "editorLineNumber.activeForeground": "#94a3b8",
          "editor.selectionBackground": "#3b82f640",
          "editor.inactiveSelectionBackground": "#3b82f620"
        }
      });

      this.editor = monaco.editor.create(document.getElementById("monaco-container"), {
        theme: "codesphere-dark",
        fontSize: 14,
        fontFamily: "'Fira Code', 'JetBrains Mono', Consolas, monospace",
        fontLigatures: true,
        minimap: { enabled: true, maxColumn: 80 },
        automaticLayout: true,
        smoothScrolling: true,
        cursorBlinking: "smooth",
        cursorSmoothCaretAnimation: "on",
        renderLineHighlight: "all",
        scrollBeyondLastLine: false,
        bracketPairColorization: { enabled: true },
        tabSize: 4,
        wordWrap: "on"
      });

      const loadingOverlay = document.getElementById("editor-loading");
      if (loadingOverlay) loadingOverlay.classList.add("hidden");

      // Editor change listener for real-time delta broadcasts
      this.editor.onDidChangeModelContent((e) => {
        if (this.isApplyingRemoteChange) return;

        const content = this.editor.getValue();
        const cursor = this.editor.getPosition();

        if (window.collabClient && this.activeFilename) {
          window.collabClient.sendCodeChange(this.activeFilename, content, {
            line: cursor ? cursor.lineNumber : 1,
            column: cursor ? cursor.column : 1
          });
        }

        // Live update web preview if modifying HTML/CSS/JS
        if (["html", "css", "js"].some((ext) => this.activeFilename?.endsWith(ext))) {
          if (window.app) window.app.updateWebPreview();
        }
      });

      // Cursor position and selection listener
      this.editor.onDidChangeCursorPosition((e) => {
        const cursor = e.position;
        const selection = this.editor.getSelection();

        // Update status bar
        const statusCursor = document.getElementById("status-cursor-pos");
        if (statusCursor) {
          statusCursor.textContent = `Ln ${cursor.lineNumber}, Col ${cursor.column}`;
        }

        if (window.collabClient && this.activeFilename) {
          window.collabClient.sendCursorMove(this.activeFilename, {
            line: cursor.lineNumber,
            column: cursor.column
          }, selection ? {
            startLine: selection.startLineNumber,
            startColumn: selection.startColumn,
            endLine: selection.endLineNumber,
            endColumn: selection.endColumn
          } : null);
        }
      });

      // Keybinding: Ctrl + Enter to run code
      this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        if (window.app) window.app.runActiveCode();
      });

      // Keybinding: Ctrl + S to format & trigger save
      this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        this.formatDocument();
      });

      // If initial files were loaded before Monaco finished initialization
      if (this.pendingFiles) {
        this.syncFiles(this.pendingFiles, this.pendingActiveFile);
        this.pendingFiles = null;
      }
    });
  }

  initControls() {
    const formatBtn = document.getElementById("format-code-btn");
    if (formatBtn) {
      formatBtn.addEventListener("click", () => this.formatDocument());
    }
  }

  getLanguageFromFilename(filename) {
    const ext = filename.split(".").pop().toLowerCase();
    switch (ext) {
      case "py": return "python";
      case "js": return "javascript";
      case "html": case "htm": return "html";
      case "css": return "css";
      case "json": return "json";
      case "md": return "markdown";
      case "cpp": case "cc": return "cpp";
      case "c": return "c";
      case "java": return "java";
      case "sql": return "sql";
      case "sh": return "shell";
      default: return "plaintext";
    }
  }

  syncFiles(files, activeFile) {
    if (!this.editor) {
      this.pendingFiles = files;
      this.pendingActiveFile = activeFile;
      return;
    }

    for (const [filename, content] of Object.entries(files)) {
      if (!this.models.has(filename)) {
        const lang = this.getLanguageFromFilename(filename);
        const model = monaco.editor.createModel(content, lang);
        this.models.set(filename, model);
        this.openTabs.add(filename);
      } else {
        const model = this.models.get(filename);
        if (model.getValue() !== content) {
          this.isApplyingRemoteChange = true;
          model.setValue(content);
          this.isApplyingRemoteChange = false;
        }
      }
    }

    this.renderTabBar();
    if (activeFile && this.models.has(activeFile)) {
      this.switchToFile(activeFile, false);
    } else if (Object.keys(files).length > 0) {
      this.switchToFile(Object.keys(files)[0], false);
    }
  }

  switchToFile(filename, broadcast = true) {
    if (!this.models.has(filename)) return;

    this.activeFilename = filename;
    this.openTabs.add(filename);
    const model = this.models.get(filename);
    this.editor.setModel(model);

    // Update language badge and status bar
    const lang = this.getLanguageFromFilename(filename);
    const langNameElem = document.getElementById("language-name");
    const langBadgeElem = document.getElementById("language-badge");
    const statusFileInfo = document.getElementById("status-file-info");

    if (langNameElem) langNameElem.textContent = lang.toUpperCase();
    if (statusFileInfo) statusFileInfo.textContent = `${filename} (${lang.toUpperCase()})`;

    // Update language badge icon
    if (langBadgeElem) {
      let iconClass = "fa-file-code";
      if (lang === "python") iconClass = "fa-brands fa-python";
      else if (lang === "javascript") iconClass = "fa-brands fa-js";
      else if (lang === "html") iconClass = "fa-brands fa-html5";
      else if (lang === "css") iconClass = "fa-brands fa-css3-alt";
      else if (lang === "markdown") iconClass = "fa-brands fa-markdown";
      langBadgeElem.querySelector("i").className = iconClass;
    }

    this.renderTabBar();

    if (broadcast && window.collabClient) {
      window.collabClient.sendFileSelect(filename);
    }

    // Refresh remote cursor decorations for this file
    this.refreshRemoteDecorations();
  }

  closeTab(filename) {
    this.openTabs.delete(filename);
    if (this.activeFilename === filename) {
      const remaining = Array.from(this.openTabs);
      if (remaining.length > 0) {
        this.switchToFile(remaining[0]);
      }
    }
    this.renderTabBar();
  }

  renderTabBar() {
    if (!this.tabBar) return;
    this.tabBar.innerHTML = "";

    for (const filename of this.openTabs) {
      const tab = document.createElement("div");
      tab.className = `tab-item ${filename === this.activeFilename ? "active" : ""}`;
      
      const lang = this.getLanguageFromFilename(filename);
      let icon = "fa-file";
      if (lang === "python") icon = "fa-brands fa-python";
      else if (lang === "javascript") icon = "fa-brands fa-js";
      else if (lang === "html") icon = "fa-brands fa-html5";
      else if (lang === "css") icon = "fa-brands fa-css3-alt";

      tab.innerHTML = `
        <i class="${icon}"></i>
        <span>${filename}</span>
        <span class="tab-close-btn" title="Close Tab">✕</span>
      `;

      tab.addEventListener("click", (e) => {
        if (e.target.classList.contains("tab-close-btn")) {
          e.stopPropagation();
          this.closeTab(filename);
        } else {
          this.switchToFile(filename);
        }
      });

      this.tabBar.appendChild(tab);
    }
  }

  applyRemoteCodeChange(filename, content) {
    if (!this.models.has(filename)) {
      const lang = this.getLanguageFromFilename(filename);
      const model = monaco.editor.createModel(content, lang);
      this.models.set(filename, model);
      this.openTabs.add(filename);
      this.renderTabBar();
      return;
    }

    const model = this.models.get(filename);
    if (model.getValue() === content) return;

    this.isApplyingRemoteChange = true;
    const currentPos = this.editor ? this.editor.getPosition() : null;
    model.setValue(content);
    if (currentPos && this.activeFilename === filename) {
      this.editor.setPosition(currentPos);
    }
    this.isApplyingRemoteChange = false;

    // Refresh web sandbox if live
    if (["html", "css", "js"].some((ext) => filename.endsWith(ext))) {
      if (window.app) window.app.updateWebPreview();
    }
  }

  applyRemoteCursor(userId, username, color, filename, cursor, selection) {
    if (!this.editor || filename !== this.activeFilename) {
      // Clear decorations if user is in another file
      if (this.remoteDecorations.has(userId)) {
        this.editor.deltaDecorations(this.remoteDecorations.get(userId), []);
        this.remoteDecorations.delete(userId);
      }
      return;
    }

    const oldDecs = this.remoteDecorations.get(userId) || [];
    const newDecs = [];

    // Cursor line indicator decoration
    if (cursor) {
      newDecs.push({
        range: new monaco.Range(cursor.line, cursor.column, cursor.line, cursor.column),
        options: {
          className: `remote-cursor-line user-${userId}`,
          beforeContentClassName: `remote-cursor-badge user-badge-${userId}`,
          hoverMessage: { value: `**${username}** is editing here` }
        }
      });
    }

    // Remote selection decoration
    if (selection) {
      newDecs.push({
        range: new monaco.Range(
          selection.startLine,
          selection.startColumn,
          selection.endLine,
          selection.endColumn
        ),
        options: {
          className: `remote-selection user-sel-${userId}`,
          isWholeLine: false
        }
      });
    }

    // Dynamic style insertion for user colors
    this.injectUserCursorCSS(userId, username, color);

    const appliedIds = this.editor.deltaDecorations(oldDecs, newDecs);
    this.remoteDecorations.set(userId, appliedIds);
  }

  injectUserCursorCSS(userId, username, color) {
    const styleId = `user-cursor-style-${userId}`;
    let styleElem = document.getElementById(styleId);
    if (!styleElem) {
      styleElem = document.createElement("style");
      styleElem.id = styleId;
      document.head.appendChild(styleElem);
    }

    styleElem.textContent = `
      .remote-cursor-line.user-${userId} {
        border-left: 2px solid ${color} !important;
      }
      .remote-cursor-badge.user-badge-${userId}::before {
        content: "${username}";
        background: ${color};
        color: #fff;
        font-size: 10px;
        font-weight: 600;
        padding: 1px 5px;
        border-radius: 3px;
        position: absolute;
        top: -18px;
        left: 0;
        white-space: nowrap;
        pointer-events: none;
      }
      .remote-selection.user-sel-${userId} {
        background-color: ${color}33 !important;
      }
    `;
  }

  refreshRemoteDecorations() {
    if (!this.editor) return;
    for (const [userId, decIds] of this.remoteDecorations.entries()) {
      this.editor.deltaDecorations(decIds, []);
    }
    this.remoteDecorations.clear();
  }

  removeRemoteUser(userId) {
    if (this.remoteDecorations.has(userId)) {
      this.editor.deltaDecorations(this.remoteDecorations.get(userId), []);
      this.remoteDecorations.delete(userId);
    }
    const styleElem = document.getElementById(`user-cursor-style-${userId}`);
    if (styleElem) styleElem.remove();
  }

  formatDocument() {
    if (this.editor) {
      this.editor.getAction("editor.action.formatDocument").run();
    }
  }

  getActiveContent() {
    if (this.editor && this.activeFilename && this.models.has(this.activeFilename)) {
      return this.models.get(this.activeFilename).getValue();
    }
    return "";
  }

  getAllFiles() {
    const files = {};
    for (const [fname, model] of this.models.entries()) {
      files[fname] = model.getValue();
    }
    return files;
  }
}

window.editorController = new EditorController();
