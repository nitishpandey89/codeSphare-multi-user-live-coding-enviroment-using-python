/**
 * CodeSphere Interactive Terminal Controller
 */
class TerminalController {
  constructor() {
    this.outputElem = document.getElementById("terminal-output");
    this.stdinInput = document.getElementById("terminal-stdin-input");
    this.sendStdinBtn = document.getElementById("send-stdin-btn");
    this.clearBtn = document.getElementById("clear-terminal-btn");
    this.metricsElem = document.getElementById("exec-metrics");
    this.timeMetricElem = document.getElementById("metric-time");
    this.statusMetricElem = document.getElementById("metric-status");
    this.statusIndicator = document.getElementById("terminal-status-indicator");

    this.activeExecutionId = null;
    this.initEvents();
  }

  initEvents() {
    if (this.clearBtn) {
      this.clearBtn.addEventListener("click", () => this.clear());
    }

    if (this.sendStdinBtn) {
      this.sendStdinBtn.addEventListener("click", () => this.sendStdin());
    }

    if (this.stdinInput) {
      this.stdinInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.sendStdin();
        }
      });
    }
  }

  sendStdin() {
    const text = this.stdinInput.value;
    if (!text && text !== "") return;

    this.appendStdout(text + "\n", "term-stdin");
    if (window.collabClient) {
      window.collabClient.sendStdin(text);
    }
    this.stdinInput.value = "";
  }

  clear() {
    if (this.outputElem) {
      this.outputElem.innerHTML = `
        <div class="terminal-banner">
          <span class="banner-highlight">CodeSphere Interactive Terminal</span> — Console cleared.
        </div>
      `;
    }
    if (this.metricsElem) {
      this.metricsElem.classList.add("hidden");
    }
  }

  onExecutionStarted(executionId, filename) {
    this.activeExecutionId = executionId;
    this.appendInfo(`\n🚀 [Running ${filename}...]`);
    if (this.metricsElem) {
      this.metricsElem.classList.remove("hidden");
      this.timeMetricElem.textContent = "Running...";
      this.statusMetricElem.textContent = "Active";
      this.statusMetricElem.style.color = "var(--accent-primary)";
    }
    if (this.statusIndicator) {
      this.statusIndicator.className = "dock-indicator running";
    }

    const runBtn = document.getElementById("run-code-btn");
    const killBtn = document.getElementById("kill-code-btn");
    if (runBtn) runBtn.classList.add("hidden");
    if (killBtn) killBtn.classList.remove("hidden");
  }

  appendStdout(text, customClass = "term-stdout") {
    if (!this.outputElem) return;
    const span = document.createElement("span");
    span.className = customClass;
    span.textContent = text;
    this.outputElem.appendChild(span);
    this.scrollToBottom();
  }

  appendStderr(text) {
    if (!this.outputElem) return;
    const span = document.createElement("span");
    span.className = "term-stderr";
    span.textContent = text;
    this.outputElem.appendChild(span);
    this.scrollToBottom();
  }

  appendInfo(text) {
    if (!this.outputElem) return;
    const span = document.createElement("span");
    span.className = "term-info";
    span.textContent = text + "\n";
    this.outputElem.appendChild(span);
    this.scrollToBottom();
  }

  onExecutionCompleted(executionId, exitCode, elapsedMs) {
    if (this.activeExecutionId && this.activeExecutionId !== executionId) return;

    const isSuccess = exitCode === 0;
    const icon = isSuccess ? "✅" : "⚠️";
    const statusText = isSuccess ? "Success" : `Exit code ${exitCode}`;

    if (this.metricsElem) {
      this.metricsElem.classList.remove("hidden");
      this.timeMetricElem.textContent = `${elapsedMs} ms`;
      this.statusMetricElem.textContent = statusText;
      this.statusMetricElem.style.color = isSuccess ? "var(--success)" : "var(--danger)";
    }

    const span = document.createElement("span");
    span.className = isSuccess ? "term-success" : "term-stderr";
    span.textContent = `\n${icon} [Process exited in ${elapsedMs} ms with code ${exitCode}]\n`;
    this.outputElem.appendChild(span);
    this.scrollToBottom();

    if (this.statusIndicator) {
      this.statusIndicator.className = isSuccess ? "dock-indicator success" : "dock-indicator error";
    }

    const runBtn = document.getElementById("run-code-btn");
    const killBtn = document.getElementById("kill-code-btn");
    if (runBtn) runBtn.classList.remove("hidden");
    if (killBtn) killBtn.classList.add("hidden");

    this.activeExecutionId = null;
  }

  scrollToBottom() {
    if (this.outputElem) {
      this.outputElem.scrollTop = this.outputElem.scrollHeight;
    }
  }
}

window.terminalController = new TerminalController();
