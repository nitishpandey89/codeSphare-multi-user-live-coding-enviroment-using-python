/**
 * CodeSphere Collaborative Whiteboard Engine
 */
class CollaborativeWhiteboard {
  constructor() {
    this.canvas = document.getElementById("whiteboard-canvas");
    this.container = document.getElementById("canvas-wrapper");
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext("2d");
    this.currentTool = "pen";
    this.currentColor = "#3b82f6";
    this.currentSize = 3;
    this.isDrawing = false;
    this.startX = 0;
    this.startY = 0;
    this.currentPoints = [];
    this.elements = [];

    this.initCanvasSize();
    this.initEventListeners();
  }

  initCanvasSize() {
    const resize = () => {
      if (!this.container) return;
      const rect = this.container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        // Save current canvas content
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = this.canvas.width;
        tempCanvas.height = this.canvas.height;
        const tempCtx = tempCanvas.getContext("2d");
        tempCtx.drawImage(this.canvas, 0, 0);

        this.canvas.width = rect.width;
        this.canvas.height = rect.height;

        this.redrawAll();
      }
    };

    window.addEventListener("resize", resize);
    setTimeout(resize, 200);
  }

  initEventListeners() {
    // Tool buttons
    document.querySelectorAll(".wb-tool").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".wb-tool").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.currentTool = btn.dataset.tool;
      });
    });

    // Color Swatches
    document.querySelectorAll(".color-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".color-swatch").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.currentColor = btn.dataset.color;
      });
    });

    // Stroke size slider
    const sizeSlider = document.getElementById("wb-stroke-size");
    if (sizeSlider) {
      sizeSlider.addEventListener("input", (e) => {
        this.currentSize = parseInt(e.target.value, 10);
      });
    }

    // Clear board
    const clearBtn = document.getElementById("wb-clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (confirm("Clear the collaborative whiteboard for everyone?")) {
          this.clearLocal();
          if (window.collabClient) {
            window.collabClient.sendWhiteboardClear();
          }
        }
      });
    }

    // Export board
    const exportBtn = document.getElementById("wb-export-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => this.exportImage());
    }

    // Canvas Pointer Events
    this.canvas.addEventListener("mousedown", (e) => this.onPointerDown(e));
    this.canvas.addEventListener("mousemove", (e) => this.onPointerMove(e));
    this.canvas.addEventListener("mouseup", (e) => this.onPointerUp(e));
    this.canvas.addEventListener("mouseleave", (e) => this.onPointerUp(e));

    // Touch support
    this.canvas.addEventListener("touchstart", (e) => {
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent("mousedown", {
        clientX: touch.clientX,
        clientY: touch.clientY
      });
      this.canvas.dispatchEvent(mouseEvent);
    }, { passive: false });

    this.canvas.addEventListener("touchmove", (e) => {
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent("mousemove", {
        clientX: touch.clientX,
        clientY: touch.clientY
      });
      this.canvas.dispatchEvent(mouseEvent);
      e.preventDefault();
    }, { passive: false });

    this.canvas.addEventListener("touchend", () => {
      const mouseEvent = new MouseEvent("mouseup", {});
      this.canvas.dispatchEvent(mouseEvent);
    });
  }

  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  onPointerDown(e) {
    this.isDrawing = true;
    const { x, y } = this.getCanvasCoords(e);
    this.startX = x;
    this.startY = y;

    if (this.currentTool === "text") {
      const text = prompt("Enter text note:");
      if (text) {
        const elem = {
          type: "text",
          x,
          y,
          text,
          color: this.currentColor,
          size: Math.max(this.currentSize * 4, 14)
        };
        this.addElement(elem, true);
      }
      this.isDrawing = false;
      return;
    }

    this.currentPoints = [{ x, y }];
  }

  onPointerMove(e) {
    if (!this.isDrawing) return;
    const { x, y } = this.getCanvasCoords(e);

    if (this.currentTool === "pen" || this.currentTool === "eraser") {
      this.currentPoints.push({ x, y });
      this.redrawAll();
      this.drawFreehandPath(
        this.currentPoints,
        this.currentTool === "eraser" ? "#121620" : this.currentColor,
        this.currentTool === "eraser" ? this.currentSize * 4 : this.currentSize
      );
    } else {
      this.redrawAll();
      this.drawShapePreview(this.currentTool, this.startX, this.startY, x, y, this.currentColor, this.currentSize);
    }
  }

  onPointerUp(e) {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    const { x, y } = this.getCanvasCoords(e);

    let elem = null;
    if (this.currentTool === "pen" || this.currentTool === "eraser") {
      if (this.currentPoints.length > 1) {
        elem = {
          type: "freehand",
          points: this.currentPoints,
          color: this.currentTool === "eraser" ? "#121620" : this.currentColor,
          size: this.currentTool === "eraser" ? this.currentSize * 4 : this.currentSize
        };
      }
    } else if (["line", "rect", "circle", "arrow"].includes(this.currentTool)) {
      elem = {
        type: this.currentTool,
        x1: this.startX,
        y1: this.startY,
        x2: x,
        y2: y,
        color: this.currentColor,
        size: this.currentSize
      };
    }

    if (elem) {
      this.addElement(elem, true);
    }
  }

  addElement(elem, broadcast = false) {
    this.elements.push(elem);
    this.redrawAll();

    if (broadcast && window.collabClient) {
      window.collabClient.sendWhiteboardDraw(elem);
    }
  }

  redrawAll() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const elem of this.elements) {
      this.renderElement(elem);
    }
  }

  renderElement(elem) {
    this.ctx.save();
    this.ctx.strokeStyle = elem.color;
    this.ctx.fillStyle = elem.color;
    this.ctx.lineWidth = elem.size || 2;
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";

    if (elem.type === "freehand") {
      this.drawFreehandPath(elem.points, elem.color, elem.size);
    } else if (elem.type === "line") {
      this.ctx.beginPath();
      this.ctx.moveTo(elem.x1, elem.y1);
      this.ctx.lineTo(elem.x2, elem.y2);
      this.ctx.stroke();
    } else if (elem.type === "rect") {
      this.ctx.beginPath();
      this.ctx.strokeRect(elem.x1, elem.y1, elem.x2 - elem.x1, elem.y2 - elem.y1);
    } else if (elem.type === "circle") {
      const radius = Math.sqrt(Math.pow(elem.x2 - elem.x1, 2) + Math.pow(elem.y2 - elem.y1, 2));
      this.ctx.beginPath();
      this.ctx.arc(elem.x1, elem.y1, radius, 0, 2 * Math.PI);
      this.ctx.stroke();
    } else if (elem.type === "arrow") {
      this.drawArrow(elem.x1, elem.y1, elem.x2, elem.y2, elem.size);
    } else if (elem.type === "text") {
      this.ctx.font = `${elem.size}px Inter, sans-serif`;
      this.ctx.fillText(elem.text, elem.x, elem.y);
    }

    this.ctx.restore();
  }

  drawFreehandPath(points, color, size) {
    if (!points || points.length < 2) return;
    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = size;
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    this.ctx.stroke();
    this.ctx.restore();
  }

  drawShapePreview(tool, x1, y1, x2, y2, color, size) {
    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = size;
    this.ctx.lineCap = "round";

    if (tool === "line") {
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    } else if (tool === "rect") {
      this.ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    } else if (tool === "circle") {
      const radius = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
      this.ctx.beginPath();
      this.ctx.arc(x1, y1, radius, 0, 2 * Math.PI);
      this.ctx.stroke();
    } else if (tool === "arrow") {
      this.drawArrow(x1, y1, x2, y2, size);
    }

    this.ctx.restore();
  }

  drawArrow(x1, y1, x2, y2, size) {
    const headlen = Math.max(size * 4, 12);
    const angle = Math.atan2(y2 - y1, x2 - x1);

    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.moveTo(x2, y2);
    this.ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI / 6), y2 - headlen * Math.sin(angle - Math.PI / 6));
    this.ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI / 6), y2 - headlen * Math.sin(angle + Math.PI / 6));
    this.ctx.closePath();
    this.ctx.fill();
  }

  clearLocal() {
    this.elements = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  exportImage() {
    const link = document.createElement("a");
    link.download = `codesphere_whiteboard_${Date.now()}.png`;
    link.href = this.canvas.toDataURL("image/png");
    link.click();
  }
}

window.whiteboard = new CollaborativeWhiteboard();
